import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.js';
import {demoProject,createInstance,partMatrices} from '../src/turrets/core.js';
import {muzzleFrames} from '../src/turrets/tracking.js';
import {cinematicCamera,defaultPresetCamera,createCameraDirector,evaluateCamera} from '../src/turrets/showcase.js';
import {cameraVectors,capturePresetAdjustment,presetAdjustment} from '../src/turrets/camera-adjustments.js';
import {createAssetGuides,ROTATION_AXIS_COLORS} from '../src/turrets/asset-guides.js';
import {nativeToView} from '../src/block-model.js';
import {projectPoint} from '../src/navigation.js';
const socket={position:[0,0,0],rotation:[0,0,0]},size={width:1280,height:720};
function fixture(){const asset=demoProject().assets[0],pose={...createInstance(asset.id,'origin','test'),yaw:35,pitch:20,turretSize:asset.sourceSize},runtime={asset,pose,scene:{hiddenIds:new Set()},settings:{cameraPresets:{}},effects:{profile:{kind:'projectile'},projectiles:[],beams:[]},context:()=>({size})};runtime.muzzles=muzzleFrames(asset,socket,pose);return {asset,runtime};}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`),vectorNear=(a,b)=>a.toArray().forEach((v,i)=>near(v,b.toArray()[i]));
test('camera offsets and lens are specific to one preset',()=>{
 const {asset,runtime:r}=fixture(),options={sequence:false},before=cameraVectors(cinematicCamera('rear-right',0,asset,r,options)),orbit=cinematicCamera('orbit',0,asset,r,options);
 r.settings.cameraPresets['rear-right']={position:[2,3,-1],fov:65};const c=cinematicCamera('rear-right',0,asset,r,options),after=cameraVectors(c);vectorNear(after.eye,before.eye.clone().add(new THREE.Vector3(2,3,-1)));vectorNear(after.target,before.target.clone().add(new THREE.Vector3(2,3,-1)));near(c.focalLength,18/Math.tan(65*Math.PI/360));assert.deepEqual(cinematicCamera('orbit',0,asset,r,options),orbit);
});
test('camera attachments follow component position without inheriting rotation',()=>{
 for(const attachment of ['base','body','barrel']){
  const {asset,runtime:r}=fixture();asset.attachment.rotation=[15,20,35];r.pose.yaw=0;r.pose.pitch=0;r.muzzles=muzzleFrames(asset,socket,r.pose);r.settings.cameraPresets['rear-right']={attachment};
  const anchor=()=>attachment==='base'?new THREE.Vector3():new THREE.Vector3(...(attachment==='body'?asset.yaw.position:asset.pitch.position)).applyMatrix4(partMatrices(asset,socket,r.pose)[attachment==='body'?'base':'body']);
  const initial=cameraVectors(cinematicCamera('rear-right',0,asset,r,{sequence:false})),origin=anchor();
  r.pose.yaw=95;r.pose.pitch=55;r.muzzles=muzzleFrames(asset,socket,r.pose);const delta=anchor().sub(origin),camera=cinematicCamera('rear-right',0,asset,r,{sequence:false}),actual=cameraVectors(camera);
  vectorNear(actual.eye,initial.eye.clone().add(delta));vectorNear(actual.target,initial.target.clone().add(delta));near(camera.roll,0);vectorNear(actual.up,initial.up);
  r.pose.pitch=75;const pitched=cameraVectors(cinematicCamera('rear-right',0,asset,r,{sequence:false}));vectorNear(pitched.eye,actual.eye);
 }
});
test('attached Orbit keeps its animated camera movement',()=>{const {asset,runtime:r}=fixture();r.settings.cameraPresets.orbit={attachment:'body',position:[1,0,0]};const a=cameraVectors(cinematicCamera('orbit',0,asset,r,{sequence:false,duration:10})),b=cameraVectors(cinematicCamera('orbit',5,asset,r,{sequence:false,duration:10}));assert.ok(a.eye.distanceTo(b.eye)>1);});
test('captured views preserve level perspective framing, lens and pan with each attachment',()=>{
 for(const attachment of ['preset','base','body','barrel']){
  const {asset,runtime:r}=fixture(),opt={sequence:false,duration:10},view={...cinematicCamera('orbit',2,asset,r,opt),panX:80,panY:-35};view.yaw+=.3;view.pitch-=.1;view.roll=0;view.zoom*=.8;view.target=view.target.map(v=>v+.4);view.display={focalLength:32};
  const base=defaultPresetCamera('rear-right',2,asset,r,opt,attachment);r.settings.cameraPresets['rear-right']=capturePresetAdjustment(base.camera,view,size,asset,r,base.reference,'rear-right',{attachment});const captured=cinematicCamera('rear-right',2,asset,r,opt),v={...captured,display:{focalLength:captured.focalLength}};
  for(const p of [[0,0,0],[2,1,-3],[-1,3,1]]){const a=projectPoint(nativeToView(p),view,size.width,size.height),b=projectPoint(nativeToView(p),v,size.width,size.height);if(a&&b){near(a[0],b[0]);near(a[1],b[1]);}}
  vectorNear(cameraVectors(captured).eye,cameraVectors(view).eye);r.settings=structuredClone(r.settings);assert.deepEqual(cinematicCamera('rear-right',2,asset,r,opt),captured);
 }
});
test('camera director invalidates its cached shot when preset settings change',()=>{const {asset,runtime:r}=fixture(),opt={camera:'overview',sequence:false};r.cameraDirector=createCameraDirector();r.cameraDirector.update(2,asset,r,opt);assert.equal(r.cameraDirector.isCurrent(2,opt),true);const before=evaluateCamera(2,asset,r,opt);r.settings.cameraPresets.overview={position:[2,0,0]};assert.equal(r.cameraDirector.isCurrent(2,opt),false);const after=evaluateCamera(2,asset,r,opt);assert.ok(cameraVectors(before).eye.distanceTo(cameraVectors(after).eye)>1);});
test('malformed preset settings normalize to finite offsets and supported attachments',()=>{const cfg=presetAdjustment({attachment:'unknown',position:[Infinity,'2',3],rotation:null,distanceScale:Infinity,frameShift:[NaN,0]});assert.deepEqual(cfg.position,[0,0,3]);assert.deepEqual(cfg.rotation,[0,0,0]);assert.equal(cfg.attachment,'preset');assert.equal(cfg.distanceScale,1);assert.deepEqual(cfg.frameShift,[0,0]);});
test('rotation guides use outlined geometry and high contrast magenta/gold',()=>{const asset=demoProject().assets[0];asset.editorGuides={axes:true};const g=createAssetGuides(asset);for(const name of ['yaw','pitch']){const colors=new Set(),layers=new Set();g.getObjectByName(name+'-ring').traverse(o=>{if(o.isMesh){colors.add(o.material.color.getHex());layers.add(o.renderOrder);assert.equal(o.material.depthTest,false);}});assert.ok(colors.has(ROTATION_AXIS_COLORS[name]));assert.ok(layers.has(20)&&layers.has(21));}g.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});});

test('first offline frame respects the live viewport size for captured framing',()=>{const {asset,runtime:r}=fixture(),opt={camera:'overview',sequence:false};delete r.context;r.settings.cameraPresets.overview={frameShift:[.1,-.05]};r.cameraDirector=createCameraDirector();r.cameraDirector.update(0,asset,r,opt);r.cameraViewportSize={width:1000,height:500};assert.equal(r.cameraDirector.isCurrent(0,opt),false);const c=evaluateCamera(0,asset,r,opt);near(c.panX,50);near(c.panY,-25);});
