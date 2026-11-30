import {previewSocket} from './preview-mount.js';
import * as THREE from '../vendor/three.module.js';
import {nativeToView,viewToNative} from '../block-model.js';
import {basis,metrics} from '../navigation.js';
import {createInstance,partMatrices} from './core.js';
import {muzzleFrames} from './tracking.js';

const socket={position:[0,0,0],rotation:[0,0,0]},rad=THREE.MathUtils.degToRad,deg=THREE.MathUtils.radToDeg;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export const presetAttachment=preset=>['barrel-sight','barrel-detail','firing-side'].includes(preset)?'barrel':'base';
export function presetAdjustment(value={}){
 const vector=v=>[0,1,2].map(i=>Number.isFinite(v?.[i])?v[i]:0);
 return {attachment:['base','body','barrel'].includes(value?.attachment)?value.attachment:'preset',position:vector(value?.position),rotation:vector(value?.rotation),frameShift:[0,1].map(i=>Number.isFinite(value?.frameShift?.[i])?value.frameShift[i]:0),distanceScale:Number.isFinite(value?.distanceScale)?clamp(value.distanceScale,.1,10):1,...(Number.isFinite(value?.fov)?{fov:clamp(value.fov,5,175)}:{})};
}
function matrices(asset,runtime){const pose={...createInstance(asset.id,'origin','camera'),...asset.editorPose,...runtime?.pose,turretSize:asset.sourceSize||1};return partMatrices(asset,runtime?.socket||previewSocket(runtime?.settings),pose);}
export function presetReference(asset,runtime,attachment){
 if(!['base','body','barrel'].includes(attachment))return runtime;
 // Build the shot in a neutral frame. Mounting and articulation only move its
 // anchor; they never bank or turn the camera with the component.
 const pose={...createInstance(asset.id,'origin','camera'),...runtime.pose,turretSize:asset.sourceSize||1,yaw:0,pitch:0};
 return {...runtime,socket,pose,muzzles:muzzleFrames(asset,socket,pose)};
}
export function cameraVectors(camera,size={width:1280,height:720},bakePan=false){
 const b=basis(camera),distance=10/camera.zoom,scale=metrics({...camera,display:camera.display||{focalLength:camera.focalLength||50}},size.width,size.height).scale;
 const target=new THREE.Vector3(...viewToNative(camera.target)),back=new THREE.Vector3(...viewToNative(b.back)),up=new THREE.Vector3(...viewToNative(b.up)),right=new THREE.Vector3(...viewToNative(b.right));
 if(bakePan)target.addScaledVector(right,-(camera.panX||0)/scale).addScaledVector(up,(camera.panY||0)/scale);
 return {eye:target.clone().addScaledVector(back,distance),target,up};
}
export function cameraFromVectors({eye,target,up},fov,status=''){
 const back=new THREE.Vector3(...nativeToView(eye.clone().sub(target).toArray())).normalize(),desiredUp=new THREE.Vector3(...nativeToView(up.toArray()));
 const yaw=Math.atan2(back.x,-back.y),pitch=Math.asin(clamp(back.z,-1,1)),right=new THREE.Vector3(Math.cos(yaw),Math.sin(yaw),0),screenUp=new THREE.Vector3(-Math.sin(yaw)*Math.sin(pitch),Math.cos(yaw)*Math.sin(pitch),Math.cos(pitch));
 const roll=Math.atan2(-desiredUp.dot(right),desiredUp.dot(screenUp));
 return {target:nativeToView(target.toArray()),yaw,pitch,roll,zoom:10/Math.max(.0001,eye.distanceTo(target)),panX:0,panY:0,projection:'perspective',focalLength:18/Math.tan(fov*Math.PI/360),cameraStatus:status};
}
function anchor(asset,runtime,part){
 if(part==='base')return new THREE.Vector3(...(runtime.socket||previewSocket(runtime.settings)).position);
 const point=part==='body'?asset.yaw.position:asset.pitch.position;
 return new THREE.Vector3(...point).applyMatrix4(matrices(asset,runtime)[part==='body'?'base':'body']);
}
export function attachPresetCamera(camera,asset,runtime,reference,attachment){
 const pose=cameraVectors(camera),offset=anchor(asset,runtime,attachment).sub(anchor(asset,reference,attachment));
 pose.eye.add(offset);pose.target.add(offset);return pose;
}
export function adjustPresetCamera(camera,asset,runtime,reference,preset,value){
 const cfg=presetAdjustment(value),part=cfg.attachment==='preset'?presetAttachment(preset):cfg.attachment;
 const directed={...camera,yaw:camera.yaw+rad(cfg.rotation[0]),pitch:clamp(camera.pitch+rad(cfg.rotation[1]),-Math.PI/2,Math.PI/2),roll:0};
 const pose=attachPresetCamera(directed,asset,runtime,reference,part);
 pose.eye.copy(pose.target.clone().add(pose.eye.clone().sub(pose.target).multiplyScalar(cfg.distanceScale)));
 const offset=new THREE.Vector3(...cfg.position);pose.eye.add(offset);pose.target.add(offset);
 const status=({base:'Attached to base position · level horizon.',body:'Attached to body position · level horizon.',barrel:'Attached to barrel position · level horizon.'})[cfg.attachment]||camera.cameraStatus;
 const result=cameraFromVectors(pose,cfg.fov??2*Math.atan(18/camera.focalLength)*180/Math.PI,status),size=runtime.context?.().size||runtime.cameraViewportSize||{width:1280,height:720},short=Math.min(size.width,size.height);
 result.yaw=directed.yaw;result.pitch=directed.pitch;result.roll=0;result.panX=cfg.frameShift[0]*short;result.panY=cfg.frameShift[1]*short;return result;
}
// Capture position and aim in world space. Component motion only translates the
// anchor; the camera retains its own aim and always uses a level horizon.
export function capturePresetAdjustment(camera,view,size,asset,runtime,reference,preset,value={}){
 const cfg=presetAdjustment(value),part=cfg.attachment==='preset'?presetAttachment(preset):cfg.attachment;
 const rotation=[deg(view.yaw-camera.yaw),deg(view.pitch-camera.pitch),0];
 const base=attachPresetCamera({...camera,yaw:view.yaw,pitch:view.pitch,roll:0},asset,runtime,reference,part),desired=cameraVectors({...view,roll:0},size);
 const position=desired.eye.clone().sub(base.eye);
 return {attachment:cfg.attachment,position:position.toArray(),rotation,distanceScale:1,frameShift:[(view.panX||0)/Math.min(size.width,size.height),(view.panY||0)/Math.min(size.width,size.height)],fov:2*Math.atan(18/(view.display?.focalLength||view.focalLength||50))*180/Math.PI};
}
