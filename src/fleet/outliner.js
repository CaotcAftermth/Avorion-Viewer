import {icon} from '../icons.js';
import {fleet,loadFleet,subscribeFleet,selectFleet,changeFleet,removeFleetInstance} from './state.js';

export function mountFleetOutliner(host,node){
 host.classList.add('fleet-outliner');
 const draw=()=>{
  host.replaceChildren();const query=(node.search||'').toLowerCase();
  for(const instance of fleet.instances){
   const asset=fleet.sources.find(a=>a.id===instance.assetId),name=instance.name||asset?.name||'Ship';if(!name.toLowerCase().includes(query))continue;
   const row=document.createElement('div');row.className='fleet-outliner-row ship-row';row.dataset.fleetInstance=instance.id;
   const arrow=document.createElement('button');arrow.type='button';arrow.className='ship-expand';arrow.textContent='▸';arrow.disabled=true;arrow.tabIndex=-1;arrow.setAttribute('aria-hidden','true');
   const select=document.createElement('button');select.type='button';select.className='ship-name';select.textContent=name+' · Slot '+(instance.slot+1);select.setAttribute('aria-label','Select '+name+' in slot '+(instance.slot+1));select.setAttribute('aria-pressed',String(fleet.selectedId===instance.id));select.onclick=()=>selectFleet(instance.id);
   select.ondblclick=()=>{selectFleet(instance.id);window.dispatchEvent(new Event('fleet-frame-selected'));};
   const eye=document.createElement('button');eye.type='button';eye.className='ship-eye';eye.innerHTML=icon(instance.hidden?'eyeClosed':'eye');eye.title=instance.hidden?'Show':'Hide';eye.setAttribute('aria-label',(instance.hidden?'Show ':'Hide ')+name+' in slot '+(instance.slot+1));eye.setAttribute('aria-pressed',String(!instance.hidden));eye.onclick=()=>changeFleet(f=>{f.instances=f.instances.map(i=>i.id===instance.id?{...i,hidden:!i.hidden}:i);});
   const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove '+name+' in slot '+(instance.slot+1));remove.onclick=()=>{selectFleet(instance.id);removeFleetInstance();};
   const isolated=!instance.hidden&&fleet.instances.every(i=>i.id===instance.id||i.hidden);
   const isolate=document.createElement('button');isolate.type='button';isolate.className='ship-isolate';isolate.innerHTML=icon(isolated?'showAll':'isolate');isolate.title=isolated?'Show all':'Isolate';isolate.setAttribute('aria-label',(isolated?'Show all models':'Isolate '+name+' in slot '+(instance.slot+1)));isolate.setAttribute('aria-pressed',String(isolated));isolate.onclick=()=>changeFleet(f=>{f.instances=f.instances.map(i=>({...i,hidden:isolated?false:i.id!==instance.id}));});
   row.append(arrow,select,eye,isolate,remove);host.append(row);
  }
  if(!host.children.length){const note=document.createElement('p');note.className='panel-note';note.textContent=fleet.instances.length?'No ships match.':'Drag Fleet assets onto slots to add ships.';host.append(note);}
 };
 const stop=subscribeFleet(draw);draw();void loadFleet();return {outlinerId:node.id,search:draw,sync:draw,dispose:stop};
}
