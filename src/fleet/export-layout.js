import {makeBlock,makeModel} from '../block-model.js';
import {fleetLayout,instancePosition,rotatedSize} from './core.js';
import {blueprintSettings} from '../export/image-options.js';

export const FLEET_EXPORT_DEFAULTS={scope:'visible',names:false,numbers:false,scaleBar:false,snapPoints:false,sideAlignment:'center',profileGap:10,frontShowcase:'horizontal'};
export function captureFleetExport(fleet,view,preferences,size,options={}){
 const settings={...FLEET_EXPORT_DEFAULTS,...options};
 const instances=fleet.instances.filter(i=>!i.hidden&&(settings.scope!=='selected'||i.id===fleet.selectedId||fleet.selectedIds?.has(i.id))).map(i=>structuredClone(i));
 if(!instances.length)throw Error(settings.scope==='selected'?'Select a visible Fleet model before exporting.':'Place at least one visible model in the Fleet scene.');
 const sources=fleet.sources.filter(a=>instances.some(i=>i.assetId===a.id));
 const sourceLayout=fleetLayout(fleet.settings,fleet.instances,fleet.sources),placements=new Map(instances.map(i=>[i.id,{position:instancePosition(i,sourceLayout),rotation:sourceLayout.slots[i.slot].rotation.slice()}]));
 const snapshot={fleet:{instances,sources,settings:structuredClone(fleet.settings)},placements,snapSlots:sourceLayout.slots,fleetOptions:settings,view:structuredClone({...view,...view.fleetCamera,display:view.display,interactionMode:'object',showThinBlocks:true}),preferences:{...preferences},size:{...size},shipName:fleet.document?.name||'Fleet'};
 return {...snapshot,...fleetExportLayout(snapshot,{type:'viewport'})};
}
export function fleetExportLayout(snapshot,options){
 const {fleet}=snapshot,s={...snapshot.fleetOptions},layout=fleetLayout(fleet.settings,fleet.instances,fleet.sources);let camera=options.camera;
 if(options.type==='blueprint'){
  const orientation=(options.blueprintView||blueprintSettings(options).single).orientation;
  if(orientation){camera='current';if(Math.abs(orientation.pitch)<1e-7){if(Math.abs(Math.cos(orientation.yaw))<1e-7)camera=Math.sin(orientation.yaw)>0?'right':'left';else if(Math.abs(Math.sin(orientation.yaw))<1e-7)camera=Math.cos(orientation.yaw)>0?'front':'back';}}
 }
 const side=options.type==='blueprint'&&['left','right'].includes(camera),front=options.type==='blueprint'&&['front','back'].includes(camera);
 const entries=fleet.instances.slice().sort((a,b)=>a.slot-b.slot).map(instance=>{
  const asset=fleet.sources.find(a=>a.id===instance.assetId),slot=layout.slots[instance.slot];
  // Profile comparisons use a common ship heading; the source scene and manual
  // rotations remain untouched. Captured turret/component poses stay baked in.
  const captured=snapshot.placements?.get(instance.id),rotation=side||front?[0,0,0]:(captured?.rotation||slot.rotation).slice();
  return {instance,asset,rotation,position:captured?captured.position.slice():instancePosition(instance,layout),size:rotatedSize(asset.size,rotation)};
 });
 if(side||front){
  const vertical=side||s.frontShowcase==='vertical',axis=vertical?2:0,gap=Number(s.profileGap);
  if(!Number.isFinite(gap)||gap<0||gap>1000000)throw Error('Profile separation must be 0–1,000,000 model units.');
  const total=entries.reduce((sum,e)=>sum+e.size[axis],0)+gap*Math.max(0,entries.length-1);let cursor=-total/2;
  for(const e of entries){
   e.position=[0,side&&s.sideAlignment==='bow'?e.size[1]/2:0,!vertical&&fleet.settings.vertical==='floor'?e.size[2]/2:0];
   e.position[axis]=vertical?-cursor-e.size[axis]/2:cursor+e.size[axis]/2;cursor+=e.size[axis]+gap;
  }
 }
 const blocks=entries.map(e=>makeBlock({id:e.instance.id,position:{x:e.position[0],y:e.position[2],z:-e.position[1]},size:{x:e.size[0],y:e.size[2],z:e.size[1]}}));
 const scene={model:makeModel(blocks,snapshot.shipName||'Fleet'),loaded:true,visible:true,revision:0,hiddenIds:new Set(),selectedIds:new Set(),selected:false};
 return {entries,scene};
}
