import {resizeFleetSlots} from './core.js';
import {fleet,loadFleet,subscribeFleet,changeFleet,currentLayout,fleetHistory,removeFleetInstance} from './state.js';

export function mountFleetProperties(host,areaId,{onExport}={}){
 const controls=document.createElement('div');controls.className='fleet-property-controls';host.append(controls);
 const fields={},drafts=new Set(),errors=new Map(),feedbackId='fleet-setting-feedback-'+crypto.randomUUID();
 const updateFeedback=()=>{feedback.textContent=[...errors.values()].join(' ');feedback.hidden=!errors.size;};
 const clearError=(key,input)=>{errors.delete(key);input.setAttribute('aria-invalid','false');updateFeedback();};
 const reject=(key,input,message)=>{drafts.add(key);errors.set(key,message);input.setAttribute('aria-invalid','true');updateFeedback();};
 const trackDraft=(key,input)=>{
  input.setAttribute('aria-describedby',feedbackId);
  input.oninput=()=>{drafts.add(key);clearError(key,input);};
  input.onkeydown=e=>{if(e.key==='Escape'&&drafts.has(key)){e.preventDefault();e.stopPropagation();drafts.delete(key);clearError(key,input);sync();}};
 };
 const slotError=count=>count<fleet.instances.length?`At least ${fleet.instances.length} slots are required for ${fleet.instances.length} placed models.`:'Use a whole slot count from 1 to 1,000.';
 const resize=(f,count)=>{f.instances=resizeFleetSlots(f.instances,count);f.settings={...f.settings,count};};
 const group=title=>{const section=document.createElement('section');section.className='fleet-property-group';const heading=document.createElement('h3');heading.textContent=title;section.append(heading);controls.append(section);return section;};
 const layoutGroup=group('Layout'),spacingGroup=group('Spacing'),alignmentGroup=group('Alignment'),displayGroup=group('Display'),actionsGroup=group('Scene'),exportGroup=group('Export');
 actionsGroup.classList.add('fleet-property-actions');exportGroup.classList.add('fleet-property-export');
 const groups={layout:layoutGroup,count:layoutGroup,columns:layoutGroup,radius:layoutGroup,facing:layoutGroup,spacing:spacingGroup,gap:spacingGroup,horizontal:alignmentGroup,vertical:alignmentGroup};
 const field=(key,label,options)=>{
  const wrap=document.createElement('label'),caption=document.createElement('span');caption.textContent=label;wrap.append(caption);
  const input=document.createElement(options?'select':'input');input.setAttribute('aria-label','Fleet '+label);input.dataset.fleetSetting=key;
  if(options)for(const [value,title] of options)input.add(new Option(title,value));
  else{input.type='number';input.min=['count','columns'].includes(key)?1:0;input.max=['count','columns'].includes(key)?1000:1000000;input.step=['count','columns'].includes(key)?1:'any';}
  if(!options)trackDraft(key,input);
  input.onchange=()=>{
   const value=options?input.value:Number(input.value);
   if(!options&&(input.value===''||!Number.isFinite(value)||!input.validity.valid)){
    reject(key,input,key==='count'?slotError(value):`Enter a valid ${label.toLowerCase()} between ${input.min} and ${input.max}.`);return;
   }
   const count=key==='count'?value:key==='columns'&&fleet.settings.layout==='formation'?value*Math.ceil(fleet.settings.count/Math.min(fleet.settings.count,fleet.settings.columns)):null;
   if(count!==null&&(count>1000||count<fleet.instances.length)){reject(key,input,slotError(count));return;}
   drafts.delete(key);clearError(key,input);
   if(value===fleet.settings[key]&&(count===null||count===fleet.settings.count)){sync();return;}
   changeFleet(f=>{f.settings={...f.settings,[key]:value};if(count!==null)resize(f,count);});
  };
  wrap.append(input);groups[key].append(wrap);fields[key]={input,wrap,caption};
 };
 field('layout','Layout',[['linear','Linear'],['grid','Grid'],['formation','Formation'],['turntable','Turntable']]);field('count','Slots');field('columns','Columns');field('radius','Radius');
 field('facing','Facing',[['parallel','Parallel'],['outward','Outward from center']]);
 field('spacing','Spacing',[['bounds','Model bounds'],['centers','Center to center']]);field('gap','Distance');
 field('horizontal','Horizontal',[['bow','Bow'],['center','Center']]);field('vertical','Vertical',[['floor','Floor'],['center','Center']]);
 fields.layout.caption.textContent='Type';fields.spacing.caption.textContent='Measure';
 fields.gap.input.title='Model bounds: minimum exterior gap. Center to center: distance between ship centers. Native model units.';
 const snapLabel=document.createElement('label');snapLabel.textContent='Show snap points ';
 const snapToggle=document.createElement('input');snapToggle.type='checkbox';snapToggle.setAttribute('aria-label','Fleet Show snap points');snapToggle.dataset.fleetSetting='showSnapPoints';
 snapToggle.title='Available snap points appear automatically while dragging a Fleet asset, even when hidden.';
 snapToggle.onchange=()=>changeFleet(f=>{f.settings={...f.settings,showSnapPoints:snapToggle.checked};});
 snapLabel.append(snapToggle);displayGroup.append(snapLabel);fields.showSnapPoints={input:snapToggle,wrap:snapLabel};
 const button=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;actionsGroup.append(b);return b;};
 button('Reapply layout',()=>changeFleet(f=>{f.instances=f.instances.map(i=>({...i,offset:[0,0,0],rotation:[0,0,0]}));}));
 button('Frame fleet',()=>window.dispatchEvent(new CustomEvent('fleet-frame',{detail:areaId})));
 button('Undo',()=>fleetHistory());button('Redo',()=>fleetHistory(true));
 const exportButton=button('Advanced Export…',()=>onExport?.());exportButton.setAttribute('aria-label','Fleet Advanced Export');
 exportGroup.append(exportButton);
 const depthWrap=document.createElement('label'),depthCaption=document.createElement('span'),depth=document.createElement('input');depthCaption.textContent='Depth';depth.type='number';depth.min=1;depth.max=1000;depth.step=1;depth.setAttribute('aria-label','Fleet Depth');depthWrap.append(depthCaption,depth);fields.columns.wrap.after(depthWrap);
 trackDraft('depth',depth);
 depth.onchange=()=>{const count=Number(depth.value)*Math.min(fleet.settings.count,fleet.settings.columns);if(!depth.validity.valid||depth.value===''||count>1000||count<fleet.instances.length){reject('depth',depth,slotError(count));return;}drafts.delete('depth');clearError('depth',depth);if(count===fleet.settings.count){sync();return;}changeFleet(f=>resize(f,count));};
 const feedback=document.createElement('p');feedback.id=feedbackId;feedback.className='panel-note';feedback.setAttribute('role','alert');feedback.hidden=true;layoutGroup.append(feedback);
 const effective=document.createElement('p');effective.className='panel-note';layoutGroup.append(effective);
 const spacingNote=document.createElement('p');spacingNote.className='panel-note';spacingGroup.append(spacingNote);
 function sync(){
  const settings=fleet.settings,formation=settings.layout==='formation',turntable=settings.layout==='turntable',layout=currentLayout();
  for(const [key,{input}] of Object.entries(fields)){if(input.type==='checkbox')input.checked=settings[key]!==false;else if(!drafts.has(key))input.value=settings[key];input.disabled=!fleet.ready;}
  exportButton.disabled=!onExport||!fleet.instances.some(i=>!i.hidden);
  fields.columns.wrap.hidden=!['grid','formation'].includes(settings.layout);
  fields.columns.caption.textContent=formation?'Width':'Columns';fields.columns.input.setAttribute('aria-label',formation?'Fleet Width':'Fleet Columns');
  depthWrap.hidden=!formation;depth.min=Math.max(1,Math.ceil(fleet.instances.length/Math.min(settings.count,settings.columns)));if(!drafts.has('depth'))depth.value=Math.ceil(settings.count/Math.min(settings.count,settings.columns));depth.disabled=!fleet.ready;
  fields.count.wrap.hidden=formation;fields.radius.wrap.hidden=fields.facing.wrap.hidden=!turntable;
  fields.count.input.min=Math.max(1,fleet.instances.length);fields.count.input.title=`At least ${Math.max(1,fleet.instances.length)} slots. Ships in removed slots move to available slots; no models are deleted.`;
  fields.radius.input.min=0;fields.radius.input.step='any';fields.radius.input.title='Requested radius. The effective radius expands when needed to maintain the minimum spacing.';
  effective.textContent=formation?`${settings.count} snap points · ${Math.min(settings.count,settings.columns)} × ${Math.ceil(settings.count/settings.columns)}`:turntable?`Effective radius: ${layout.radius.toFixed(1)} · minimum for spacing: ${layout.minimumRadius.toFixed(1)}`:'';
  spacingNote.textContent=settings.spacing==='bounds'?'Distance sets the minimum gap between model bounds.':'Distance sets horizontal snap spacing; on a turntable, the minimum distance between centers.';
 }
 const stop=subscribeFleet(sync);sync();void loadFleet();return {dispose:stop};
}

export function mountFleetTransform(host){
 const panel=document.createElement('section');panel.className='fleet-item-transform';panel.setAttribute('aria-label','Fleet ship transform');host.append(panel);
 function syncPanel(){
  const instance=fleet.instances.find(i=>i.id===fleet.selectedId);panel.hidden=!instance;
  if(instance&&panel.dataset.instance===instance.id){
   for(const input of panel.querySelectorAll('input'))if(input!==document.activeElement)input.value=(instance[input.dataset.key][Number(input.dataset.axis)]*(input.dataset.key==='rotation'?180/Math.PI:1)).toFixed(2);
   return;
  }
  panel.replaceChildren();panel.dataset.instance=instance?.id||'';if(!instance)return;
  const title=document.createElement('strong');title.textContent=fleet.sources.find(a=>a.id===instance.assetId)?.name||'Ship';panel.append(title);
  for(const [key,label] of [['offset','Position offset'],['rotation','Rotation']]){
   const row=document.createElement('div');row.className='fleet-transform-row';const heading=document.createElement('span');heading.textContent=label;row.append(heading);
   for(let a=0;a<3;a++){
    const field=document.createElement('label');field.textContent=['X','Y','Z'][a];
    const input=document.createElement('input');input.type='number';input.step='any';input.dataset.key=key;input.dataset.axis=a;input.setAttribute('aria-label','Fleet '+label+' '+['X','Y','Z'][a]);input.value=(instance[key][a]*(key==='rotation'?180/Math.PI:1)).toFixed(2);
    input.onchange=()=>{
     if(!input.validity.valid||input.value===''||!Number.isFinite(Number(input.value)))return;
     const value=Number(input.value)*(key==='rotation'?Math.PI/180:1);
     if(fleet.instances.find(i=>i.id===instance.id)?.[key][a]===value)return;
     changeFleet(f=>{f.instances=f.instances.map(i=>{if(i.id!==instance.id)return i;const next=[...i[key]];next[a]=value;return {...i,[key]:next};});});
    };
    field.append(input);row.append(field);
   }panel.append(row);
  }
  const actions=document.createElement('div');for(const [label,action] of [['Reset alignment',()=>changeFleet(f=>{f.instances=f.instances.map(i=>i.id===instance.id?{...i,offset:[0,0,0],rotation:[0,0,0]}:i);})],['Remove ship',removeFleetInstance]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;actions.append(b);}panel.append(actions);
 }
 const stop=subscribeFleet(syncPanel);syncPanel();return {dispose:stop};
}
