import {mountImageExport} from '../export/image-dialog.js';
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
 if(!['all','visible','selected','custom'].includes(component))for(const block of asset.blocks)if(asset.parts[block.id]!==component)hidden.add(block.id);
 if(component==='selected')for(const block of asset.blocks)if(!scene.selectedIds.has(block.id))hidden.add(block.id);
 if(component==='custom')for(const block of asset.blocks)if(!(options.parts||['base','body','barrel']).includes(asset.parts[block.id]))hidden.add(block.id);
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
 const scene=turretExportScene(runtime,contextOptions,pose),snapshot=captureExport(scene,view,{...options,scope:'all',regionId:''}),baked=new Map(scene.turretExportFrameBlocks.map(b=>[b.id,b]));
 snapshot.blocks=snapshot.blocks.filter(b=>!scene.hiddenIds.has(b.id)).map(b=>({...b,position:{...baked.get(b.id).position},size:{...baked.get(b.id).size},exportPositions:baked.get(b.id).exportPositions.slice()}));
 if(!snapshot.blocks.length)throw Error('No turret components are included.');return snapshot;
}
export function captureTurretEffects(runtime){return JSON.parse(JSON.stringify(Object.fromEntries(['profile','time','projectiles','flashes','beams','impacts'].map(key=>[key,runtime.effects[key]]))));}
export function openTurretExport(runtime,{imageType}={}){
 if(document.querySelector('dialog.export-dialog[open]'))return;
 const wasPlaying=runtime.clock.playing;runtime.pause();const pose={...runtime.pose},capturedTime=runtime.clock.time,context=runtime.context(),settings=runtime.settings.exportContext??={pose:'current',components:'all',mountReference:false};
 const capturedEffects=captureTurretEffects(runtime);
 settings.poses??={model:settings.pose||'current',image:settings.pose||'current',turntable:settings.pose||'current'};
 let category='model',animationTarget=null,motion=settings.motion||'simulation',refreshContent=()=>{};
 if(settings.category==='Avorion XML')settings.category='Rescale/Export Turret';
 const initialCategory=imageType==='turntable'?'Animation':imageType?'image':settings.category||'image';if(imageType==='turntable')motion='turntable';
 const options=()=>({...settings,pose:settings.poses[category==='Animation'?'turntable':category]||'current'});
 runtime.exportConfig??=runtime.settings.export||{format:'webm',width:1280,height:720,fps:30,duration:2,start:0,transparent:false,quality:runtime.settings.quality||'standard',loop:true};runtime.settings.export=runtime.exportConfig;
 const download=(blob,name)=>{const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
 const adapter={...context,canvas:document.querySelector('.area[data-editor=viewport] canvas'),title:'Export Turret',entityName:'turret',initialCategory,imageType:imageType==='turntable'?undefined:imageType,imageOptions:{studioEffects:true},
  captureExport:(scene,view,meshOptions)=>captureTurretMesh(runtime,view,meshOptions,options(),pose),
  captureImage:(scene,view,preferences,size)=>{const chosen=options(),source=turretExportScene(runtime,chosen,pose);if(chosen.pose==='current'&&settings.includeEffects!==false)source.turretStudio.effects=capturedEffects;const snapshot=captureImage(source,view,preferences,size);snapshot.time=capturedTime;Object.assign(snapshot.scene,{blockTransforms:source.blockTransforms,turretExportFrameBlocks:source.turretExportFrameBlocks,turretEditorAsset:source.turretEditorAsset,turretExportGuides:true,turretStudio:source.turretStudio});return snapshot;},
  mountControls:tabs=>{
   const content=document.createElement('details');content.className='export-group turret-content';content.open=true;content.innerHTML='<summary>Content</summary>';
   const appearance=document.createElement('details');appearance.className='export-group turret-appearance';appearance.innerHTML='<summary>Appearance</summary>';const guides=document.createElement('div');appearance.append(guides);
   const field=(host,label,choices,value,change)=>{const row=document.createElement('label');row.className='export-field';row.append(label);const input=document.createElement(choices?'select':'input');if(choices)for(const [id,name] of choices)input.add(new Option(name,id));else input.type='checkbox';input.setAttribute('aria-label',label);if(choices)input.value=value;else input.checked=!!value;input.onchange=()=>{change(choices?input.value:input.checked);refreshContent();adapter.onSettingsChange();};row.append(input);host.append(row);return input;};
   const capture=document.createElement('p');capture.textContent=`Captured frame ${Math.round(capturedTime*(runtime.settings.timeline?.fps||30))} · ${capturedTime.toFixed(2)} s · Playback paused`;content.append(capture);
   const poseInput=field(content,'Turret pose',[['current','Pose at opening'],['neutral','Neutral pose']],options().pose,v=>settings.poses[category==='Animation'?'turntable':category]=v);
   const includes=field(content,'Include',[['all','Entire turret'],['visible','Visible components'],['selected','Selected blocks'],['custom','Choose components…']],['base','body','barrel'].includes(settings.components)?'custom':settings.components,v=>settings.components=v);
   if(['base','body','barrel'].includes(settings.components)){settings.parts=[settings.components];settings.components='custom';}
   const parts=document.createElement('div');content.append(parts);for(const part of ['base','body','barrel'])field(parts,'Include '+part,null,(settings.parts||['base','body','barrel']).includes(part),v=>{const set=new Set(settings.parts||['base','body','barrel']);v?set.add(part):set.delete(part);settings.parts=[...set];});
   for(const [key,label] of [['axes','Include rotation axes'],['muzzles','Include muzzle positions'],['attachment','Include attachment point']])field(guides,label,null,runtime.exportConfig.guides?.[key],v=>{runtime.exportConfig.guides={...runtime.exportConfig.guides,[key]:v};});
   field(guides,'Include mount reference',null,settings.mountReference,v=>settings.mountReference=v);
   const effects=field(guides,'Include captured weapon effects',null,settings.includeEffects!==false,v=>settings.includeEffects=v);
   refreshContent=()=>{poseInput.value=options().pose;includes.value=settings.components||'all';parts.hidden=settings.components!=='custom';const simulation=category==='Animation'&&motion==='simulation';poseInput.closest('label').hidden=simulation;capture.hidden=simulation;effects.closest('label').hidden=simulation;effects.disabled=options().pose!=='current';effects.title=effects.disabled?'Captured weapon effects are available with Pose at opening.':'Include firing effects from the captured frame.';};
   adapter.onMeshGoal=id=>{settings.components=id==='share'?'visible':'all';refreshContent();};
   adapter.onCategoryChange=(next,target)=>{category=next;settings.category=next;refreshContent();if(next==='Rescale/Export Turret'){content.remove();appearance.remove();guides.remove();return;}const owner=next==='Animation'?animationTarget:target;if(!owner)return;const output=owner.querySelector('.export-group,.panel');if(output)output.after(content);else owner.prepend(content);const shared=owner.querySelector('.image-appearance')||[...owner.querySelectorAll('.panel')].find(p=>p.querySelector('summary')?.textContent==='Appearance');if(next==='model'){appearance.remove();guides.remove();}else if(shared){shared.append(guides);appearance.remove();}else{appearance.append(guides);content.after(appearance);}};
  },
  sections:[{label:'Animation',mount:host=>{
   host.classList.add('animation-export-page');
   const row=document.createElement('label');row.className='export-field animation-motion';row.append('Motion');const select=document.createElement('select');select.setAttribute('aria-label','Motion');select.add(new Option('Simulation · tracking and firing','simulation'));select.add(new Option('Turntable · rotate a captured pose','turntable'));select.value=motion;row.append(select);host.append(row);
   const simulation=document.createElement('section'),turntable=document.createElement('section');simulation.className='simulation-export';host.append(simulation,turntable);let simCleanup=null,turnController=null;
   const busy=()=>!!simCleanup?.busy||!!turnController?.busy;
   const show=()=>{if(busy()){select.value=motion;return;}motion=select.value;settings.motion=motion;simulation.hidden=motion!=='simulation';turntable.hidden=motion!=='turntable';if(motion==='simulation'){turnController?.setActive(false);if(!simCleanup){const proxy={...runtime,context:()=>({...runtime.context(),scene:turretExportScene(runtime,settings,pose)})};simCleanup=mountShowcaseExport(simulation,proxy,download,{includeXml:false,animationOnly:true});}animationTarget=simulation;}else{turnController??=mountImageExport(turntable,context.scene,context.view,{...adapter,imageType:'turntable',turntableOnly:true});turnController.setActive(true);animationTarget=turnController.controls;}adapter.onCategoryChange('Animation',host);};
   select.onchange=show;show();return {activate:show,dispose(){simCleanup?.();turnController?.dispose();},deactivate(){turnController?.setActive(false);},get busy(){return busy();}};
  }},{label:'Rescale/Export Turret',mount:host=>({dispose:mountTurretXmlExport(host,runtime,download)})}],
  onClose:()=>{runtime.present();if(wasPlaying)runtime.play();}
 };
 openExportDialog(context.scene,context.view,()=>{},adapter);
}
