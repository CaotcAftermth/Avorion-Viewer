import {propertyPanel,propertyDataRow,propertyNote,propertyAction} from '../property-ui.js';
import {withAuthoringEdit} from './authoring-ui.js';
import {exportTurretXml,turretExportScale} from './xml-export.js';
import {isTurretSize} from './core.js';

export function mountTurretXmlExport(host,runtime,download){
 const asset=runtime.asset,panel=propertyPanel(host,'Avorion turret size',true);
 propertyNote(panel,'Export a resized turret design for Avorion.');
 propertyDataRow(panel,'Source turret size',isTurretSize(asset.sourceSize)?asset.sourceSize:'Unavailable');
 const row=document.createElement('label'),input=document.createElement('input');row.className='field-row';row.append('Avorion turret size');
 Object.assign(input,{type:'number',min:.5,max:10,step:.5});input.dataset.stepper='';input.dataset.unit='';input.setAttribute('aria-label','Output turret size');row.append(input);panel.append(row);
 const summary=propertyNote(panel,''),note=propertyNote(panel,'Only the downloaded XML is resized. Geometry, component offsets and muzzle positions scale together; preview pose, mounting and camera settings are excluded.');
 const status=propertyNote(panel,'');status.setAttribute('role','status');
 const size=()=>runtime.settings.turretExport?.size??asset.sourceSize;
 input.onchange=()=>{if(!input.value||!input.checkValidity()){input.value=size()??'';return;}withAuthoringEdit(runtime,()=>{runtime.settings.turretExport??={};runtime.settings.turretExport.size=input.valueAsNumber;});status.textContent='';sync();};
 const actions=document.createElement('div');actions.className='dialog-actions turret-xml-actions';panel.append(actions);
 const reset=propertyAction(actions,'Use source size',()=>{withAuthoringEdit(runtime,()=>{delete runtime.settings.turretExport;});sync();});
 const exportButton=propertyAction(actions,'Export turret XML',()=>{try{const result=exportTurretXml(asset,size());download(new Blob([result.xml],{type:'application/xml'}),result.name);status.textContent=`Downloaded size ${result.size} turret XML (${Number(result.factor.toFixed(4))}× linear scale).`;}catch(error){status.textContent=error.message;}});
 function sync(){
  if(document.activeElement!==input)input.value=size()??'';
  try{const factor=turretExportScale(asset,size());summary.textContent=`Size ${asset.sourceSize} → ${size()} · ${Number(factor.toFixed(4))}× linear scale`;input.disabled=exportButton.disabled=false;reset.disabled=size()===asset.sourceSize;note.hidden=false;}
  catch(error){summary.textContent=error.message;input.disabled=!asset.native||!isTurretSize(asset.sourceSize)||!asset.sourceXml;exportButton.disabled=true;reset.disabled=input.disabled;note.hidden=true;}
 }
 const stop=runtime.observe(sync);sync();return stop;
}
