import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.js';
import {demoProject,createInstance,partMatrices,frame} from '../src/turrets/core.js';
import {previewMount,previewSocket,MOUNT_ORIENTATIONS,mountReferenceDimensions} from '../src/turrets/preview-mount.js';
import {createMountReference,syncMountReference,releaseMountReference} from '../src/turrets/mount-reference.js';
import {createStudio} from '../src/turrets/studio.js';
import {muzzleFrames} from '../src/turrets/tracking.js';
import {cinematicCamera,CAMERA_PRESETS} from '../src/turrets/showcase.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('fixed mounting orientations point outward with safe defaults',()=>{
 const normals={top:[0,1,0],underside:[0,-1,0],left:[-1,0,0],right:[1,0,0],front:[0,0,1],rear:[0,0,-1]};
 assert.equal(MOUNT_ORIENTATIONS.length,6);
 for(const [orientation] of MOUNT_ORIENTATIONS){const socket=previewSocket({mount:{orientation}}),normal=new THREE.Vector3(0,1,0).transformDirection(frame(socket.position,socket.rotation));normal.toArray().forEach((v,i)=>near(v,normals[orientation][i]));}
 assert.deepEqual(previewMount({mount:{orientation:'custom',reference:'bad',exportReference:1}}),{orientation:'top',reference:'none',exportReference:false});
});
test('studio mounting transforms geometry, targets and muzzles consistently without editing source blocks',()=>{
 const saved={document:globalThis.document,cancelAnimationFrame:globalThis.cancelAnimationFrame};globalThis.document={querySelectorAll:()=>[]};globalThis.cancelAnimationFrame=()=>{};
 try{
  const asset=demoProject().assets[0],source=JSON.stringify(asset.blocks);asset.simulation={mode:'firing',target:'stationary',mount:{orientation:'right'}};const scene={},runtime=createStudio(asset,scene,()=>{});
  try{runtime.seek(.5);const socket=previewSocket(runtime.settings),matrices=partMatrices(asset,socket,runtime.pose),expected=muzzleFrames(asset,socket,runtime.pose);assert.deepEqual(runtime.muzzles,expected);assert.deepEqual(runtime.socket,socket);for(const b of asset.blocks)assert.deepEqual(scene.blockTransforms.get(b.id).elements,matrices[asset.parts[b.id]].elements);assert.equal(JSON.stringify(asset.blocks),source);const before=runtime.target;runtime.settings.mount.orientation='top';runtime.restart();runtime.seek(.5);const rotated=new THREE.Vector3(...runtime.target).applyMatrix4(frame(socket.position,socket.rotation));rotated.toArray().forEach((v,i)=>near(v,before[i]));}finally{runtime.dispose();}
 }finally{for(const [key,value] of Object.entries(saved)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});
test('preset cameras retain a level horizon for every mount and attachment',()=>{
 const asset=demoProject().assets[0],pose={...createInstance(asset.id,'origin','test'),turretSize:asset.sourceSize,yaw:95,pitch:55};
 for(const [orientation] of MOUNT_ORIENTATIONS)for(const attachment of ['preset','base','body','barrel']){
  const settings={mount:{orientation},cameraPresets:{}},socket=previewSocket(settings),runtime={pose,settings,socket,scene:{hiddenIds:new Set()},muzzles:muzzleFrames(asset,socket,pose)};
  for(const preset of CAMERA_PRESETS.filter(p=>p!=='manual')){settings.cameraPresets[preset]={attachment,rotation:[8,-3,35]};const c=cinematicCamera(preset,1,asset,runtime,{duration:10});assert.equal(c.roll,0);assert.ok([c.yaw,c.pitch,c.zoom,...c.target].every(Number.isFinite));}
 }
});
test('plate and plane sit on the attachment surface, rotate with it and respect output inclusion',()=>{
 const asset=demoProject().assets[0],world=new THREE.Scene(),settings={mount:{orientation:'right',reference:'plate'}},scene={visible:true,loaded:true,turretStudio:{asset,settings}};
 const dimensions=mountReferenceDimensions(asset);assert.ok(dimensions.width>2.6&&dimensions.depth>2.6);
 const plate=createMountReference(asset,settings);plate.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(plate);near(bounds.max.x,0);near(bounds.min.x,-dimensions.thickness);
 const first=syncMountReference(world,scene,null,()=>{});assert.equal(first.visible,true);syncMountReference(world,scene,{studioEffects:true},()=>{});assert.equal(first.visible,false);settings.mount.exportReference=true;const exported=syncMountReference(world,scene,{studioEffects:true},()=>{});assert.equal(exported.visible,true);
 settings.mount.reference='plane';const plane=syncMountReference(world,scene,null,()=>{});plane.updateMatrixWorld(true);const planeBounds=new THREE.Box3().setFromObject(plane);near(planeBounds.max.x-planeBounds.min.x,0);assert.equal(plane.children[0].material.side,THREE.DoubleSide);settings.mount.reference='none';assert.equal(syncMountReference(world,scene,null,()=>{}),null);assert.equal(world.children.length,0);releaseMountReference();plate.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[]))m.dispose();});
});
