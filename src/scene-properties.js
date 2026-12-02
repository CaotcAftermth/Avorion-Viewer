import {THRUSTER_DIRECTIONS,THRUSTER_DIRECTION_DESCRIPTION} from './thruster-settings.js';
import {t} from './i18n.js';
import {propertyDataRow,propertyPanel} from './property-ui.js';
import {FIELDS} from './preferences.js';
import {attachRestoreDefault} from './restore-default.js';
// Scene controls edit preferences; restore uses each preference's factory default.
const restorePreference=(input,preferences,key,label)=>attachRestoreDefault(input,{label,defaultValue:FIELDS[key].default,read:()=>preferences.value[key],parent:input.closest('label'),
 restore:value=>{preferences.set(key,value);if(input.type==='checkbox')input.checked=preferences.value[key];else input.value=preferences.value[key];}});
import {liveBlocks,viewportHiddenIds,isThinBlock,thinBlockThreshold} from './ship-structure.js';
export function modelSummary(scene,view){
 const blocks=liveBlocks(scene),hidden=viewportHiddenIds(scene,view||{}),threshold=thinBlockThreshold(scene);
 const min={x:Infinity,y:Infinity,z:Infinity},max={x:-Infinity,y:-Infinity,z:-Infinity};
 for(const b of blocks)for(const axis of ['x','y','z']){min[axis]=Math.min(min[axis],b.position[axis]-Math.abs(b.size[axis])/2);max[axis]=Math.max(max[axis],b.position[axis]+Math.abs(b.size[axis])/2);}
 return {name:scene.loaded?(scene.model?.fileName||scene.model?.doc?.documentElement.getAttribute('name')||'Ship'):'No model loaded',total:blocks.length,visible:scene.visible?blocks.filter(b=>!hidden.has(b.id)).length:0,engines:blocks.filter(b=>b.typeIndex===3).length,thin:blocks.filter(b=>isThinBlock(b,threshold)).length,dimensions:['x','y','z'].map(a=>blocks.length?max[a]-min[a]:0)};
}
export function mountEngineState(host,view,preferences){
 const panel=propertyPanel(host,'Engine State',true);
 const row=document.createElement('label');row.className='field-row';row.textContent='Engine State';
 const select=document.createElement('select');select.dataset.engineState='';
 for(const [value,label] of [[0,'Idle'],[1,'Cruise'],[2,'Boost']])select.add(new Option(label,value));
 select.value=preferences.value.shaderEngineState;
 select.onchange=()=>preferences.set('shaderEngineState',Number(select.value));
 row.append(select);restorePreference(select,preferences,'shaderEngineState','Engine State');panel.append(row);
 if(view.display?.shading!=='RENDERED'){
  const note=document.createElement('p');note.className='panel-note';note.textContent='Plumes require Rendered shading.';panel.append(note);
 }
}
export function mountThrusterState(host,preferences){
 const panel=propertyPanel(host,t('Thruster Preview'),true);
 const row=document.createElement('label');row.className='field-row';row.textContent=t('Thruster Preview');
 const select=document.createElement('select');select.dataset.thrusterState='';select.setAttribute('aria-label','Scene thruster state');
 for(const [value,label] of [[0,'Inactive'],[1,'Active']])select.add(new Option(t(label),value));
 select.value=preferences.value.shaderThrust;select.onchange=()=>preferences.set('shaderThrust',Number(select.value));row.append(select);restorePreference(select,preferences,'shaderThrust',t('Thruster Preview'));panel.append(row);
 for(const {name,key} of THRUSTER_DIRECTIONS){
  const row=document.createElement('label');row.className='field-row';row.textContent=t(`Thruster ${name}`);
  const input=document.createElement('input');input.type='checkbox';input.dataset.thrusterDirection=key;input.setAttribute('aria-label',`Scene thruster ${name.toLowerCase()}`);
  input.checked=preferences.value[key];input.disabled=!preferences.value.shaderThrust;input.onchange=()=>preferences.set(key,input.checked);row.append(input);restorePreference(input,preferences,key,t(`Thruster ${name}`));panel.append(row);
 }
 const note=document.createElement('p');note.className='panel-note';note.textContent=t(THRUSTER_DIRECTION_DESCRIPTION);panel.append(note);
}
export function mountSceneProperties(host,scene,{getView,capture}){
 host.classList.add('scene-properties');
 const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
 const panel=title=>{const p=el('details');p.className='panel';p.open=true;p.append(el('summary',title));host.append(p);return p;};
 const crumb=el('div','Scene');crumb.className='property-breadcrumb';host.append(crumb);
 const summary=panel('Model Summary'),values={};
 for(const [key,label] of [['name','Ship'],['total','Total blocks'],['visible','Visible blocks'],['engines','Engine blocks'],['thin',['Thin /','zero-thickness','blocks']],['blocks',['Dimensions','(blocks)']],['meters',['Dimensions','(meters)']]]){values[key]=propertyDataRow(summary,label,'');values[key].dataset.summary=key;}
 const cap=panel('Capture'),buttons=[];
 for(const [label,type] of [['Image Export','viewport'],['Turntable GIF','turntable']]){const b=el('button',label);b.type='button';b.className='setting-button';b.onclick=()=>capture(type);cap.append(b);buttons.push(b);}
 const explanation=el('p','Capture uses the last active 3D viewport and current scene settings.');explanation.className='panel-note';cap.append(explanation);
 host.refresh=()=>{const view=getView(),s=modelSummary(scene,view),format=v=>Number(v.toFixed(2)).toLocaleString();
 for(const key of ['name','total','visible','engines','thin'])values[key].textContent=s[key];
 values.blocks.textContent=s.dimensions.map(format).join(' x ');values.meters.textContent=s.dimensions.map(v=>format(v*10)).join(' x ');
 for(const b of buttons)b.disabled=!scene.loaded||!s.total||!view;
 };host.refresh();
}
