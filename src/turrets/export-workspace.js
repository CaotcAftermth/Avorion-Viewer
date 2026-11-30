import * as THREE from '../vendor/three.module.js';
import {makeModel} from '../block-model.js';
import {blockSurfaceGeometry} from '../avorion/lib/geometry/blockSurface.js';
import {defaultOrientationProfile} from '../avorion/lib/avorion/orientationProfile.js';
import {partMatrices} from './core.js';
import {previewSocket} from './preview-mount.js';
import {muzzleFrames} from './tracking.js';
import {captureExport} from '../export/snapshot.js';
import {captureImage} from '../export/image-options.js';
import {openExportDialog} from '../export/dialog.js';
import {mountShowcaseExport} from './showcase-export-ui.js';
import {mountTurretXmlExport} from './xml-export-ui.js';

export function turretExportScene(runtime,options={},pose=runtime.pose){
 const scene=runtime.context().scene,asset=structuredClone(runtime.asset),hidden=new Set(scene.hiddenIds),component=options.components||'all';
 for(const block of asset.blocks)if(component!=='visible')hidden.delete(block.id);
 if(!['all','visible'].includes(component))for(const block of asset.blocks)if(asset.parts[block.id]!==component)hidden.add(block.id);
 const posed={...pose,...(options.pose==='neutral'?{yaw:0,pitch:0}:{})},matrices=partMatrices(asset,previewSocket(runtime.settings),posed),transforms=new Map(asset.blocks.map(b=>[b.id,matrices[asset.parts[b.id]||'base']]));
 const baked=asset.blocks.map(block=>{
  const vertices=blockSurfaceGeometry(block,defaultOrientationProfile()).positions,points=[];for(let i=0;i<vertices.length;i+=3)points.push(new THREE.Vector3().fromArray(vertices,i).applyMatrix4(transforms.get(block.id)));
  const bounds=new THREE.Box3().setFromPoints(points),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
  return {...block,position:{x:center.x,y:center.y,z:center.z},size:{x:size.x,y:size.y,z:size.z},exportPositions:Float32Array.from(points.flatMap(p=>p.sub(center).toArray()))};
 });
 asset.editorGuides={...runtime.settings.export?.guides};asset.simulation.mount={...asset.simulation.mount,exportReference:!!options.mountReference};
 return {...scene,model:makeModel(asset.blocks,asset.name),hiddenIds:hidden,blockTransforms:transforms,turretExportFrameBlocks:baked,turretEditorAsset:asset,turretExportGuides:true,turretStudio:{asset,settings:asset.simulation,pose:posed,muzzles:muzzleFrames(asset,previewSocket(runtime.settings),posed),target:runtime.target,sequenceTargetVisible:false},selected:false,selectedIds:new Set(scene.selectedIds)};
}
export function captureTurretMesh(runtime,view,options,contextOptions,pose){
 const scene=turretExportScene(runtime,contextOptions,pose),snapshot=captureExport(scene,view,options),baked=new Map(scene.turretExportFrameBlocks.map(b=>[b.id,b]));
 snapshot.blocks=snapshot.blocks.filter(b=>!scene.hiddenIds.has(b.id)).map(b=>({...b,position:{...baked.get(b.id).position},size:{...baked.get(b.id).size},exportPositions:baked.get(b.id).exportPositions.slice()}));
 if(!snapshot.blocks.length)throw Error('No turret components are included.');return snapshot;
}
export function openTurretExport(runtime,{imageType}={}){
 if(document.querySelector('dialog.export-dialog[open]'))return;
 const wasPlaying=runtime.clock.playing;runtime.pause();const pose={...runtime.pose},context=runtime.context(),settings=runtime.settings.exportContext??={pose:'current',components:'all',mountReference:false};
 runtime.exportConfig??=runtime.settings.export||{format:'webm',width:1280,height:720,fps:30,duration:2,start:0,transparent:false,quality:runtime.settings.quality||'standard',loop:true};runtime.settings.export=runtime.exportConfig;
 const download=(blob,name)=>{const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
 const adapter={...context,title:'Export Turret',entityName:'turret',imageType,imageOptions:{studioEffects:true},
  captureExport:(scene,view,options)=>captureTurretMesh(runtime,view,options,settings,pose),
  captureImage:(scene,view,preferences,size)=>{const source=turretExportScene(runtime,settings,pose),snapshot=captureImage(source,view,preferences,size);Object.assign(snapshot.scene,{blockTransforms:source.blockTransforms,turretExportFrameBlocks:source.turretExportFrameBlocks,turretEditorAsset:source.turretEditorAsset,turretExportGuides:true,turretStudio:source.turretStudio});return snapshot;},
  mountControls:tabs=>{
   const host=document.createElement('div');host.className='turret-export-context';host.style.cssText='padding:12px 20px;border-bottom:1px solid #555';tabs.after(host);
   const field=(label,choices,value,change)=>{const row=document.createElement('label');row.className='export-field';row.append(label);const input=document.createElement(choices?'select':'input');if(choices)for(const [id,name] of choices)input.add(new Option(name,id));else input.type='checkbox';input.setAttribute('aria-label',label);if(choices)input.value=value;else input.checked=!!value;input.onchange=()=>{change(choices?input.value:input.checked);adapter.onSettingsChange();};row.append(input);host.append(row);return row;};
   const poseRow=field('Turret pose',[['current','Current pose'],['neutral','Neutral pose']],settings.pose,v=>settings.pose=v);
   field('Turret components',[['all','Entire turret'],['visible','Visible components'],['base','Base only'],['body','Body only'],['barrel','Barrel only']],settings.components,v=>settings.components=v);
   const visualRows=[];for(const [key,label] of [['axes','Include rotation axes'],['muzzles','Include muzzle positions'],['attachment','Include attachment point']])visualRows.push(field(label,null,runtime.exportConfig.guides?.[key],v=>{runtime.exportConfig.guides={...runtime.exportConfig.guides,[key]:v};}));
   visualRows.push(field('Include mount reference in visual exports',null,settings.mountReference,v=>settings.mountReference=v));
   const note=document.createElement('p');note.textContent='Pose applies to models and static images. Animation uses the Simulation Editor. Guides and mount references apply to visual exports; Avorion XML retains its authored components and pose.';host.append(note);
   adapter.onCategoryChange=category=>{host.hidden=category==='Avorion XML';poseRow.hidden=category==='Animation';for(const row of visualRows)row.hidden=category==='model';note.textContent=category==='Animation'?'Animation follows the Simulation Editor’s camera, motion and playback interval.':category==='model'?'Export the chosen pose and components. Mesh dimensions and print settings are configured below.':'Export the chosen pose and components with optional guides and mount reference.';};
  },
  sections:[{label:'Animation',mount:host=>{const proxy={...runtime,context:()=>({...runtime.context(),scene:turretExportScene(runtime,settings,pose)})};const cleanup=mountShowcaseExport(host,proxy,download,{includeXml:false,animationOnly:true});return {dispose:cleanup,get busy(){return cleanup.busy;}};}},{label:'Avorion XML',mount:host=>({dispose:mountTurretXmlExport(host,runtime,download)})}],
  onClose:()=>{runtime.present();if(wasPlaying)runtime.play();}
 };
 openExportDialog(context.scene,context.view,()=>{},adapter);
}
