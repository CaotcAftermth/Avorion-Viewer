import {turretPlacementCapacity} from './sockets.js';
import {diagnosticDownload} from '../performance-diagnostics.js';
import {propertyPanel} from '../property-ui.js';
import {attachRestoreDefault} from '../restore-default.js';
import {mounts,editTurrets,selectTurrets} from './mounts.js';
import {aimingConstraints} from './coverage-engine.js';
import {coverageOptions,switchCoverageVisualization,defaultSphereRadius,automaticSphereCount,COVERAGE_DEFAULTS,TURRET_COLORS} from './coverage-sampling.js';
import {currentCoverage,coverageViewResult} from './coverage-state.js';
import {coverageDescription} from './coverage-render.js';
import {coverageStats,describeStats,makeBaseline,baselineCompatible,compareStats,exportCoverage} from './coverage-stats.js';
import {polarSummary,describePolar} from './coverage-polar.js';

function download(name,text,type){
 const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return blob;
}
// Statistics follow the worker's progressive results without rebuilding the
// whole Properties panel; the listener detaches once the panel is replaced.
function liveNotes(panel,lines,controls=[]){
 const box=document.createElement('div');panel.append(box);
 const draw=()=>{if(!box.isConnected&&box.dataset.mounted){window.removeEventListener('avorion-model-ready',draw);return;}box.dataset.mounted='1';box.replaceChildren(...lines().map(text=>{const p=document.createElement('p');p.className='panel-note';p.textContent=text;return p;}));for(const [control,disabled,hide=false] of controls){const unavailable=disabled();control.disabled=unavailable;if(hide)control.hidden=unavailable;}};
 queueMicrotask(draw);window.addEventListener('avorion-model-ready',draw);return box;
}
export function mountCoverageControls(host,scene,changed,showView=()=>{},onEnable=()=>{}){
 const o=coverageOptions(scene),list=mounts(scene),sliceDirection=o.plane==='side'?'left':o.plane,polar=o.mode==='slice'&&o.sliceStyle!=='legacy';let panel;const panels=new Map();
 const use=(name,open=false,parent=host)=>{if(!panels.has(name))panels.set(name,propertyPanel(parent,name,open));panel=panels.get(name);return panel;};
 const coverage=use('Coverage',true),turrets=use('Turret Settings'),results=use('Results'),advanced=use('Advanced');use('Coverage');
 const update=(key,value)=>{scene.weaponCoverage={...coverageOptions(scene),[key]:value};changed();};
 const note=text=>{const p=document.createElement('p');p.className='panel-note';p.textContent=text;panel.append(p);};
 function field(label,type,value,action,values=null,limits={}){
  const row=document.createElement('label');row.className='field-row';row.textContent=label;const input=document.createElement(type==='select'?'select':'input');input.setAttribute('aria-label',label);
  if(type==='select')for(const [v,text] of values)input.add(new Option(text,v));else input.type=type;
  Object.assign(input,limits);if(type==='checkbox')input.checked=value;else input.value=type==='number'&&Number.isFinite(value)?Number(value.toPrecision(6)):value??'';
  input.onchange=()=>{if(input.checkValidity()&&(type!=='number'||input.value!=='')){const value=type==='checkbox'?input.checked:type==='number'?Number(input.value):input.value;input.onchange=null;action(value);}};row.append(input);panel.append(row);return input;
 }
 // Restore through the field's own change handler; automatic (null) defaults clear the override.
 const withDefault=(input,key,fallback=COVERAGE_DEFAULTS[key])=>{
  if(fallback===undefined)return input;
  const automatic=fallback===null;
  attachRestoreDefault(input,{defaultValue:fallback,read:()=>coverageOptions(scene)[key]??(automatic?null:fallback),events:['change'],
   ...(automatic?{restore:()=>update(key,null)}:{}),parent:input.closest('label')});
  return input;
 };
 const check=(key,label)=>withDefault(field(label,'checkbox',o[key],v=>update(key,v)),key);
 const select=(key,label,values)=>withDefault(field(label,'select',o[key],v=>update(key,v),values),key);
 const number=(key,label,defaultValue,limits={})=>{const input=field(label,'number',o[key]??defaultValue,v=>update(key,v),null,{step:'any',...limits});input.dataset.default=defaultValue;return withDefault(input,key,COVERAGE_DEFAULTS[key]===null?null:defaultValue);};
 const button=(label,action,disabled=false)=>{const b=document.createElement('button');b.textContent=label;b.className='setting-button';b.disabled=disabled;b.onclick=action;panel.append(b);return b;};
 const section=(title,build)=>{const parent=panel;panel=propertyPanel(parent,title);build();panel=parent;};
 field('Show Weapon Coverage','checkbox',!!scene.showFireCoverage,v=>{scene.showFireCoverage=v;if(v)onEnable();changed();if(v){if(o.mode==='slice')showView(sliceDirection);frameAnalysis();}});
 if(!list.length)note('Attach a turret from the Asset Library to begin.');
 withDefault(field('Visualization','select',o.mode,v=>{switchCoverageVisualization(scene,v);scene.showFireCoverage=true;changed();if(v==='slice')showView(sliceDirection);frameAnalysis(v);},[['slice','Directional Slices'],['sphere','Spherical Heatmap']]),'mode');
 if(!polar)select('metric','Coverage Display',[['clear','Clear Coverage'],['potential','Potential Coverage'],['obstructed','Obstructed Coverage'],['blind','Blind Spots'],['difference','Change vs Baseline']]);
 select('selection','Turret Selection',[['all','All Turrets'],['selected','Selected Turrets'],['group','Turret Group']]);
 note(`${list.filter(m=>o.selection==='all'||o.selection==='selected'&&(scene.selectedTurretIds?.has(m.id)||m.id===scene.selectedTurretId)||o.selection==='group'&&m.coverage?.group===o.group).length} of ${list.length} turrets displayed. All enabled turrets are analyzed.`);
 if(o.selection==='selected'&&!scene.selectedTurretId)note('Select a turret in the viewport or Outliner.');
 if(o.selection==='group'){
  const groups=[...new Set(list.map(m=>m.coverage?.group).filter(Boolean))];
  field('Coverage group','select',o.group||'',v=>update('group',v),[['','Choose group'],...groups.map(g=>[g,g])]);if(!groups.length)note('Assign a group below with a turret selected.');
 }
 use('Turret Settings');
 field('Selected turret','select',scene.selectedTurretId||'',v=>{selectTurrets(scene,v||null);changed();},[['','Choose turret'],...list.map((m,i)=>[m.id,`${i+1} · ${m.name==='Mounted turret'?m.asset.name:m.name}`])]);
 if(list.some(m=>m.id===scene.selectedTurretId))mountAimingControls(panel,scene,changed);
 else note('Choose a mounted turret to edit its coverage assumptions.');
 const state=currentCoverage(scene),result=state?.result,minimum=result?.minimumRadius||Math.max(1,Math.hypot(...Object.values(scene.model?.bounds?.size||{x:2,y:2,z:2}))/2*1.15),defaultExtent=minimum*1.5;
 function frameAnalysis(mode=o.mode){if(scene.model)showView('coverage',{center:result?.center||['x','y','z'].map(k=>(scene.model.bounds.min[k]+scene.model.bounds.max[k])/2),radius:Math.max(mode==='sphere'?minimum:.1,Number(o[mode==='sphere'?'radius':'extent'])||(mode==='sphere'?defaultSphereRadius(scene):defaultExtent))});}
 if(o.mode==='slice'){
  use('Slice Settings',true,coverage);
  const directions=document.createElement('div');directions.style.cssText='display:flex;flex-wrap:wrap;gap:4px';panel.append(directions);
  for(const [direction,label,plane] of [['top','Top','top'],['front','Front','front'],['left','Port (Left)','side']]){
   const b=document.createElement('button');b.textContent=label;b.className='setting-button';b.setAttribute('aria-label',label+' firing view');b.setAttribute('aria-pressed',String(sliceDirection===direction));b.onclick=()=>{scene.fireDirection=direction;scene.showFireCoverage=true;scene.weaponCoverage={...coverageOptions(scene),plane,offset:plane===o.plane?o.offset:0};scene.coverageInspection=null;scene.coverageHover=null;changed();showView(direction);frameAnalysis();};directions.append(b);
  }
  number('offset',`Slice position (${o.plane==='top'?'Y':o.plane==='side'?'X':'Z'})`,0);
  number('extent',o.sliceStyle==='legacy'?'Slice extent':'Dead-zone analysis radius',defaultExtent,{min:.1});button('Reset slice',()=>update('offset',0));
 }else {use('Coverage');const radius=number('radius','Sphere radius',Math.max(minimum,defaultSphereRadius(scene)),{min:minimum});radius.value=Math.max(minimum,o.radius??defaultSphereRadius(scene));}
 use('Coverage');
 select('quality','Sampling Quality',[['low','Low · preview'],['medium','Medium'],['high','High']]);
 button('Frame coverage',()=>frameAnalysis(),!scene.model);
 liveNotes(panel,()=>{const state=currentCoverage(scene);return [state?.final?'Up to date':state?.status||'Enable coverage to run analysis.'];});
 use('Display Options',false,coverage);
 number('opacity','Coverage opacity',.8,{min:.05,max:1,step:.05});
 check('showShip','Show Ship');check('showGrid','Show Grid');
 if(!polar){
 check('showObstructions','Show Structural Obstructions');
 if(o.metric==='clear')check('overlapOnly','Show only overlapping clear coverage');
 if(o.mode==='slice'&&o.sliceStyle==='legacy')check('individual','Individual turret colors');
 if(o.mode==='sphere'){
  if(!['blind','difference'].includes(o.metric)){check('smoothHeatmap','Smooth heatmap shading');if(o.smoothHeatmap){number('sphereFalloff','Color zone falloff (°)',3.5,{min:0,max:5,step:.05});note('0 keeps direct transitions; larger values blend color zones more broadly. Coverage calculations remain unchanged.');}check('sphereBoundaries','Show precise boundaries');}
  const capacity=turretPlacementCapacity(scene);
  withDefault(field('Automatic count color scale','checkbox',o.autoScale,v=>{scene.weaponCoverage={...o,autoScale:v,...(!v?{scaleMax:Math.min(capacity,Math.max(0,o.scaleMax))}:{})};changed();}),'autoScale');
  if(o.autoScale)note(`Automatic upper bound: ${automaticSphereCount(scene)} (two-thirds of ${list.length} mounted turrets, rounded up).`);
  else number('scaleMax','Count scale upper bound',automaticSphereCount(scene),{min:0,max:capacity,step:1});
 }else{check('autoScale','Automatic count color scale');if(!o.autoScale)number('scaleMax','Count scale upper bound',5,{min:1,max:500,step:1});}
 select('palette','Heatmap Color Scheme',o.mode==='sphere'?[['vivid','Vivid spectrum'],['soft','Soft spectrum'],['accessible','Blue / Orange']]:[['classic','Classic'],['accessible','Blue / Orange']]);
 }
 use('Turret Settings');
 const selected=list.find(m=>m.id===scene.selectedTurretId);
 if(selected)field('Turret field color','color',o.colors?.[selected.id]||TURRET_COLORS[list.indexOf(selected)%TURRET_COLORS.length],v=>update('colors',{...o.colors,[selected.id]:v}));
 use('Advanced');
 check('technicalInspection','Show technical inspection details');
 button('Recalculate Coverage',()=>update('recalculate',(o.recalculate||0)+1));
 button('Reset coverage defaults',()=>{scene.weaponCoverage={...COVERAGE_DEFAULTS};scene.coverageInspection=null;changed();});
 use('Results');check('inspect','Inspect coverage points');
 liveNotes(panel,()=>currentCoverage(scene)?.result?[]:['Enable coverage and wait for analysis to see results.']);
 use('Statistics',false,results);
 {
  const live=[];
  liveNotes(panel,()=>{
   const r=coverageViewResult(scene);if(!r)return [];
   const lines=r.polar?describePolar(polarSummary(r)):[],b=scene.coverageBaseline;lines.push(...describeStats(coverageStats(r)));
   lines.push(r.mode==='sphere'?'Weighted by solid angle; each cell uses its analyzed center.':r.polar?`Weighted by bearing angle at the sector perimeter; ${r.polar.evaluations} evaluations, target angular tolerance ${(r.polar.arcTolerance*180/Math.PI).toFixed(3)}°${r.polar.limited?' (budget limited; displayed precision is lower)':''}.`:'Weighted by slice area; each cell uses its analyzed center.');
   if(b){lines.push(`Baseline “${b.label}” (${b.mode}, ${b.quality})${baselineCompatible(b,r)?' · per-direction change available':' · statistics comparison only (per-cell change needs the same spherical radius and quality)'}`,...compareStats(b,r));}
   if(!polar&&o.metric==='difference'&&!baselineCompatible(b,r))lines.push('Change vs Baseline needs a compatible spherical baseline; showing Clear Coverage.');
   return lines;
  },live);
  use('Comparison & Export',false,results);
  liveNotes(panel,()=>{const b=scene.coverageBaseline;return [b?`Baseline: ${b.label||'Untitled'} · ${b.mode} · ${b.quality}`:'No comparison baseline saved.'];});
  const latest=()=>coverageViewResult(scene);
  live.push([panels.get('Statistics'),()=>!latest(),true],[panels.get('Comparison & Export'),()=>!latest()&&!scene.coverageBaseline,true]);
  live.push([button('Save as comparison baseline',()=>{const r=latest();if(!r)return;scene.coverageBaseline=makeBaseline(r,window.prompt?.('Baseline name','')||'');changed();}),()=>!latest()||!currentCoverage(scene)?.final,true]);
  if(scene.coverageBaseline)button('Clear baseline',()=>{scene.coverageBaseline=null;if(o.metric==='difference')update('metric','clear');else changed();});
  const name=(scene.model?.fileName||'ship').replace(/\.[^.]+$/,'').replace(/[^\w.-]+/g,'_');
  live.push([button('Export coverage CSV',()=>{const r=latest();if(r)diagnosticDownload('coverage csv',scene.model?.blocks.length,()=>download(`${name}-coverage-${r.mode}.csv`,exportCoverage(r,'csv'),'text/csv'));}),()=>!latest(),true]);
  live.push([button('Export coverage JSON',()=>{const r=latest();if(r)diagnosticDownload('coverage json',scene.model?.blocks.length,()=>download(`${name}-coverage-${r.mode}.json`,exportCoverage(r,'json'),'application/json'));}),()=>!latest(),true]);
 }
 use('Advanced');
 {
  section('Obstacles',()=>{check('includeHidden','Include hidden hull blocks as obstacles');check('includeTransparent','Include transparent blocks, glass and holograms');check('includeDecorative','Include solid decorative blocks');});
  section('Experimental & Legacy',()=>{
   check('gpu','GPU hull rays (experimental)');
   if(o.gpu&&result)note(result.gpu?'GPU hull rays active.':'GPU unavailable; using CPU analysis.');
   if(o.mode==='slice')select('sliceStyle','Slice style',[['polar','Arcs and dead zone'],['legacy','Legacy field view']]);
  });
  note('Approximate geometric coverage, not damage or weapon range. Sampling can miss narrow gaps.');
  const help=document.createElement('a');help.textContent='Coverage guide and assumptions ↗';help.href=new URL('docs/coverage/',document.baseURI).href;help.target='_blank';help.rel='noopener noreferrer';panel.append(help);
 }
 use('Results');
 if(scene.coverageInspection){
  for(const line of coverageDescription(scene.coverageInspection,{technical:o.technicalInspection,turrets:result?.turrets}))note(line);
  button('Select contributing turrets',()=>{const ids=scene.coverageInspection.sample.contributors.map(t=>t.id);selectTurrets(scene,null);for(const id of ids)selectTurrets(scene,id,true);changed();});
  button('Open slice through inspected point',()=>{const p=scene.coverageInspection.sample.point,c=scene.coverageInspection.center;scene.weaponCoverage={...o,mode:'slice',plane:'side',offset:p[0]-c[0]};scene.fireDirection='left';scene.coverageInspection=null;scene.coverageHover=null;changed();showView('left');frameAnalysis('slice');});
 }
 // Stable navigation order, independent of visualization mode.
 for(const name of ['Coverage','Turret Settings','Results','Advanced'])host.append(panels.get(name));
}

export function mountAimingControls(host,scene,changed){
 const list=mounts(scene),panel=host;
 function field(label,type,value,action,limits={}){
  const row=document.createElement('label');row.className='field-row';row.textContent=label;const input=document.createElement('input');input.setAttribute('aria-label',label);
  input.type=type;
  Object.assign(input,limits);if(type==='checkbox')input.checked=value;else input.value=type==='number'&&Number.isFinite(value)?Number(value.toPrecision(6)):value??'';
  input.onchange=()=>{if(input.checkValidity()&&(type!=='number'||input.value!=='')){const value=type==='checkbox'?input.checked:type==='number'?Number(input.value):input.value;input.onchange=null;action(value);}};row.append(input);panel.append(row);return input;
 }
 const selected=list.find(m=>m.id===scene.selectedTurretId);
 if(selected){
  const c=aimingConstraints(selected),edit=patch=>{const {yawMin,yawMax,...rest}=selected.coverage||{};editTurrets(scene,[selected.id],{coverage:{...rest,yawCenter:c.yawCenter,yawHalf:c.yawHalf,...patch}});changed();};
   field('Enabled for coverage','checkbox',c.enabled,v=>edit({enabled:v}));field('Fixed aiming (coaxial assumption)','checkbox',c.fixed,v=>edit({fixed:v}));
   if(c.fixed){const spread=field('Fixed weapon spread (half-angle °)','number',c.spread,v=>edit({spread:v}),{min:0,max:45,step:.1});spread.dataset.default=aimingConstraints({...selected,coverage:{}}).spread;}
   field('Turret coverage group','text',selected.coverage?.group||'',v=>edit({group:v.trim().slice(0,60)}));

 }
}
