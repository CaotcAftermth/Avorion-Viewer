import {previewSocket} from './preview-mount.js';
import {cameraFromVectors,presetReference,adjustPresetCamera} from './camera-adjustments.js';
import {nativeToView} from '../block-model.js';
import * as THREE from '../vendor/three.module.js';
import {createInstance,partMatrices} from './core.js';
import {KEYED_CAMERA,evaluateKeyedCamera,eventState} from './camera-keys.js';
export const CAMERA_PRESETS=['manual','overview','orbit','barrel-detail','firing-side','barrel-sight','rear-right'];
export const CAMERA_LABELS={manual:'FreeCam',overview:'Overview',orbit:'Orbit','barrel-detail':'Barrel Detail','firing-side':'Firing Side View','barrel-sight':'Barrel Sight','rear-right':'Rear Right'};
const aliases={'close-up':'overview','tracking-view':'overview','hero-shot':'overview','barrel-focus':'barrel-detail','firing-profile':'firing-side','beam-showcase':'rear-right','projectile-follow':'barrel-sight','beam-overview':'rear-right'};
export const cameraPreset=name=>aliases[name]||name;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function normalizeShowcaseCameras(show){
 const migrate=o=>{const old=o.camera;o.camera=cameraPreset(old);if(old==='hero-shot')o.angle??='low';if(old==='close-up')o.pushIn??=true;};
 if(show.camera)migrate(show);if(show.presetCamera)show.presetCamera=cameraPreset(show.presetCamera);for(const phase of Object.values(show.phases||{}))if(phase.camera)migrate(phase);return show;
}
export function sequencePhases(options={},kind='projectile'){
 const phases=[{at:0,name:'Inspection',camera:'orbit',track:false,fire:false,target:false},{at:.15,name:'Acquisition',camera:'overview',track:true,fire:false,target:true},{at:.3,name:'Tracking',camera:'overview',track:true,fire:false,target:true},{at:.42,name:'Firing',camera:'rear-right',track:true,fire:true,target:true},{at:.65,name:'Detail',camera:'barrel-sight',track:true,fire:true,target:true},{at:.86,name:'Closing',camera:'overview',angle:'low',track:false,fire:false,target:false}];
 for(const p of phases){p.transitionMode=['Inspection','Detail','Closing'].includes(p.name)?'cut':'smooth';p.transitionDuration=clamp(Number.isFinite(options.transition)?options.transition:.8,0,10);const o=options.phases?.[p.name];if(!o)continue;const camera=cameraPreset(o.camera);if(CAMERA_PRESETS.includes(camera)&&camera!=='manual')p.camera=camera;if(o.camera==='hero-shot')p.angle='low';if(o.camera==='close-up')p.pushIn=true;for(const key of ['fire','track','target','pushIn'])if(typeof o[key]==='boolean')p[key]=o[key];if(['low','elevated'].includes(o.angle))p.angle=o.angle;for(const key of ['orbitStart','orbitSweep'])if(Number.isFinite(o[key]))p[key]=o[key];if(['smooth','cut'].includes(o.transitionMode))p.transitionMode=o.transitionMode;if(Number.isFinite(o.transitionDuration))p.transitionDuration=clamp(o.transitionDuration,0,10);if(Number.isFinite(o.at)&&o.at>=0&&o.at<1&&p.name!=='Inspection')p.at=o.at;}
 return phases.sort((a,b)=>a.at-b.at);
}
export function showcaseAt(time,options={},kind='projectile'){
 const duration=options.duration||18,u=clamp(time/duration,0,1),phases=sequencePhases(options,kind),index=Math.max(0,phases.findLastIndex(p=>u>=p.at)),p=phases[index],start=p.at*duration,end=(phases[index+1]?.at??1)*duration,transitionDuration=Math.min(p.transitionDuration,Math.max(0,end-start));
 return {...p,index,start,end,transitionDuration,camera:options.sequence===false?cameraPreset(options.camera||'overview'):p.camera,previous:phases[Math.max(0,index-1)].camera,blend:p.transitionMode==='cut'||transitionDuration===0?1:smooth(clamp((time-start)/transitionDuration,0,1)),progress:u};
}
const boundsCache=new WeakMap();
function componentCorners(asset,runtime){
 const hidden=runtime?.scene?.hiddenIds,revision=runtime?.scene?.revision,old=boundsCache.get(asset);if(old?.blocks===asset.blocks&&old.hidden===hidden&&old.revision===revision&&old.parts===asset.parts)return old.corners;
 const boxes={};for(const b of asset.blocks){if(b.deleted||hidden?.has(b.id))continue;const part=asset.parts?.[b.id]||'base';const box=boxes[part]??=new THREE.Box3();for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5])box.expandByPoint(new THREE.Vector3(b.position.x+x*b.size.x,b.position.y+y*b.size.y,b.position.z+z*b.size.z));}
 const corners={};for(const [part,box] of Object.entries(boxes)){corners[part]=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])corners[part].push(new THREE.Vector3(x,y,z));}
 boundsCache.set(asset,{blocks:asset.blocks,hidden,revision,parts:asset.parts,corners});return corners;
}
export function cameraFramePoints(asset,runtime,part=null){
 const pose={...createInstance(asset.id,'origin','camera'),...asset.editorPose,...runtime?.pose,turretSize:asset.sourceSize||1},matrices=partMatrices(asset,runtime.socket||previewSocket(runtime.settings),pose),corners=componentCorners(asset,runtime),parts=part&&corners[part]?[part]:Object.keys(corners);
 return parts.flatMap(p=>corners[p].map(v=>v.clone().applyMatrix4(matrices[p]).toArray()));
}
function envelope(points){if(!points.length)return {center:[0,0,0],radius:.01};const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const p of points)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}const center=min.map((v,i)=>(v+max[i])/2);return {center,radius:Math.max(.0001,...points.map(p=>Math.hypot(...p.map((v,i)=>v-center[i]))))};}
export function modelEnvelope(asset,runtime){return envelope(cameraFramePoints(asset,runtime));}
const avg=(frames,key,fallback)=>{if(!frames?.length)return fallback;const v=frames.reduce((sum,f)=>sum.map((n,i)=>n+(f[key]?.[i]||0)),[0,0,0]);const length=Math.hypot(...v);return length?v.map(n=>n/length):fallback;};
function sideAngles(runtime,front=false){const right=avg(runtime.muzzles,'right',[1,0,0]),forward=avg(runtime.muzzles,'direction',[0,0,-1]),native=right.map((v,i)=>v+(front?forward[i]*.7:0)),back=nativeToView(native);back[2]+=.2;return {yaw:Math.atan2(back[0],-back[1]),pitch:Math.atan2(back[2],Math.hypot(back[0],back[1]))};}
function mountedCamera(eye,target,up,fov,scale,status=''){
 eye=target.clone().add(eye.clone().sub(target).multiplyScalar(scale||1));
 return cameraFromVectors({eye,target,up},fov,status);
}
function barrelSight(asset,runtime,fov,options){
 const corners=componentCorners(asset,runtime);if(!corners.barrel)return null;
 const pose={...createInstance(asset.id,'origin','camera'),...asset.editorPose,...runtime.pose,turretSize:asset.sourceSize||1},matrices=partMatrices(asset,runtime.socket||previewSocket(runtime.settings),pose);
 const origin=new THREE.Vector3(...asset.pitch.position).applyMatrix4(matrices.body),forward=new THREE.Vector3(0,0,asset.native?1:-1).transformDirection(matrices.barrel),up=new THREE.Vector3(0,1,0).transformDirection(matrices.barrel);
 const points=cameraFramePoints(asset,runtime,'barrel').map(p=>new THREE.Vector3(...p).sub(origin));
 const rear=Math.min(...points.map(p=>p.dot(forward))),front=Math.max(...points.map(p=>p.dot(forward))),length=Math.max(.01,front-rear),clearance=Math.max(.02,length*.07),eyeForward=rear+clearance*.4;
 // Clear the housing ahead of the eye. Geometry behind the sight must not lift
 // the camera away from an elevated barrel and push it below the frame.
 let top=-Infinity;
 for(const [part,vertices] of Object.entries(corners)){
  const box=vertices.map(p=>p.clone().applyMatrix4(matrices[part]).sub(origin));
  for(let i=0;i<box.length;i++){
   const a=box[i],af=a.dot(forward);if(af>=eyeForward)top=Math.max(top,a.dot(up));
   for(const bit of [1,2,4]){const j=i^bit;if(j<=i)continue;const b=box[j],bf=b.dot(forward);if((af<eyeForward)===(bf<eyeForward))continue;const point=a.clone().lerp(b,(eyeForward-af)/(bf-af));top=Math.max(top,point.dot(up));}
  }
 }
 if(!Number.isFinite(top))top=Math.max(...points.map(p=>p.dot(up)));
 const eye=origin.clone().addScaledVector(forward,eyeForward).addScaledVector(up,top+clearance);
 const target=eye.clone().addScaledVector(forward,length*1.6).addScaledVector(up,-clearance*.4);
 return mountedCamera(eye,target,up,fov,options.distance,'Above the barrel base · follows position · level horizon.');
}
function rearRight(asset,runtime,fov,options){
 // A mount-relative view with a conservative articulation envelope stays still
 // while the turret yaws and elevates, rather than chasing its moving bounds.
 const pose={...createInstance(asset.id,'origin','camera'),...runtime.pose,turretSize:asset.sourceSize||1,yaw:0,pitch:0},rest={...runtime,pose},matrices=partMatrices(asset,runtime.socket||previewSocket(runtime.settings),pose);
 const up=new THREE.Vector3(0,1,0),right=new THREE.Vector3(1,0,0),forward=new THREE.Vector3(0,0,asset.native?1:-1);
 const target=new THREE.Vector3(...asset.yaw.position).applyMatrix4(matrices.base),pitch=new THREE.Vector3(...asset.pitch.position).applyMatrix4(matrices.body),corners=componentCorners(asset,rest);
 let radius=.01;for(const [part,points] of Object.entries(corners))for(const point of points){const p=point.clone().applyMatrix4(matrices[part]);radius=Math.max(radius,part==='barrel'?p.distanceTo(pitch)+pitch.distanceTo(target):p.distanceTo(target));}
 const distance=radius/Math.sin(fov*Math.PI/360)*1.15,offset=right.multiplyScalar(1.35).addScaledVector(forward,-1).addScaledVector(up,.85).normalize().multiplyScalar(distance);
 return mountedCamera(target.clone().add(offset),target,up,fov,options.distance,'Above and behind the turret’s right side · level horizon.');
}
function baseCinematicCamera(preset,time,asset,runtime,options={}){
 const original=preset;preset=cameraPreset(preset);const whole=cameraFramePoints(asset,runtime),full=envelope(whole),fov=clamp(options.fov||45,15,90),duration=options.localDuration??options.duration??18,progress=clamp((options.localTime??time)/Math.max(1/120,duration),0,1);
 let points=whole,yaw=.8,pitch=(options.angle==='low'||original==='hero-shot')?.14:.48,status=whole.length?'':'No visible turret components.';
 if(preset==='orbit')yaw=(options.orbitStart??40)*Math.PI/180+progress*(options.orbitSweep??360)*Math.PI/180;
 if(preset==='barrel-detail'){points=cameraFramePoints(asset,runtime,'barrel');if(componentCorners(asset,runtime).barrel)points.push(...runtime.muzzles.map(m=>m.position));else status='No visible barrel geometry; showing the turret.';({yaw,pitch}=sideAngles(runtime,true));}
 if(preset==='firing-side'){({yaw,pitch}=sideAngles(runtime));points=[...whole,...runtime.muzzles.flatMap(m=>[m.position,m.position.map((v,i)=>v+m.direction[i]*full.radius*.8)])];}
 if(preset==='barrel-sight'){const camera=barrelSight(asset,runtime,fov,options);if(camera)return camera;status='No visible barrel geometry; showing the turret.';}
 if(preset==='rear-right')return rearRight(asset,runtime,fov,options);
 const bounds=envelope(points),push=options.pushIn||original==='close-up',distance=bounds.radius/Math.sin(fov*Math.PI/360)*1.15*(options.distance||1)*(push?mix(1.35,1,smooth(progress)):1);
 return {target:nativeToView(bounds.center),yaw,pitch,roll:0,zoom:10/Math.max(.0001,distance),panX:0,panY:0,projection:'perspective',focalLength:18/Math.tan(fov*Math.PI/360),cameraStatus:status};
}
export function defaultPresetCamera(preset,time,asset,runtime,options={},attachment='preset'){
 const reference=presetReference(asset,runtime,attachment);
 return {camera:baseCinematicCamera(preset,time,asset,reference,options),reference};
}
export function cinematicCamera(preset,time,asset,runtime,options={}){
 const id=cameraPreset(preset),cfg=runtime.settings?.cameraPresets?.[id]||{};
 const {camera,reference}=defaultPresetCamera(preset,time,asset,runtime,options,cfg.attachment);
 return adjustPresetCamera(camera,asset,runtime,reference,id,cfg);
}
export function blendCamera(from,to,t,continuous=false){const result={...to};for(const key of ['yaw','roll'])result[key]=(from[key]||0)+(continuous?(to[key]||0)-(from[key]||0):wrap((to[key]||0)-(from[key]||0)))*t;for(const key of ['pitch','focalLength'])result[key]=mix(from[key],to[key],t);result.zoom=Math.exp(mix(Math.log(from.zoom),Math.log(to.zoom),t));result.target=from.target.map((v,i)=>mix(v,to.target[i],t));return result;}
const signature=(options,runtime)=>JSON.stringify([runtime?.settings?.mount,runtime?.settings?.cameraPresets,runtime?.settings?.cameraPresets?(runtime.context?.().size||runtime.cameraViewportSize):undefined,options.camera,options.sequence,options.duration,options.fov,options.distance,options.angle,options.pushIn,options.orbitStart,options.orbitSweep,options.transition,options.phases]);
function phaseOptions(time,options,runtime){if(options.sequence===false)return {...options,localTime:time,localDuration:options.duration||18};const phase=showcaseAt(time,options,runtime.effects.profile?.kind);return {...options,...phase,pushIn:phase.pushIn??false,localTime:time-phase.start,localDuration:phase.end-phase.start};}
// Updated by fixed simulation steps, so phase-entry views and effect identities replay on seek/export.
export function createCameraDirector(){
 let lastRuntime=null,state=null,from=null,start=0,duration=0,phaseId=null,sig=null,lastRaw=null,unwrapped=null;
 return {get state(){return state;},isCurrent(time,options){return !!state&&Math.abs(state.time-time)<1e-8&&state.signature===signature(options,lastRuntime);},update(time,asset,runtime,options){
  lastRuntime=runtime;
  if(!options?.camera||options.camera==='manual'||options.camera===KEYED_CAMERA){state=null;return;}
  const nextSig=signature(options,runtime),phase=phaseOptions(time,options,runtime),id=(options.sequence===false?'single':phase.name)+':'+cameraPreset(phase.camera),changed=nextSig!==sig||id!==phaseId;
  if(changed){from=state?.camera||null;start=options.sequence===false?time:phase.start;duration=phase.transitionMode==='cut'||options.sequence===false?0:phase.transitionDuration;phaseId=id;sig=nextSig;lastRaw=null;unwrapped=null;}
  const raw=cinematicCamera(phase.camera,time,asset,runtime,phase);
  if(!unwrapped)unwrapped={yaw:from?from.yaw+wrap(raw.yaw-from.yaw):raw.yaw,roll:from?(from.roll||0)+wrap((raw.roll||0)-(from.roll||0)):raw.roll||0};else{unwrapped.yaw+=wrap(raw.yaw-lastRaw.yaw);unwrapped.roll+=wrap((raw.roll||0)-(lastRaw.roll||0));}lastRaw={yaw:raw.yaw,roll:raw.roll};raw.yaw=unwrapped.yaw;raw.roll=unwrapped.roll;
  const fraction=duration>0?smooth(clamp((time-start)/duration,0,1)):1,camera=from&&fraction<1?blendCamera(from,raw,fraction,true):raw;
  state={time,signature:nextSig,camera};
 }};
}
export function evaluateCamera(time,asset,runtime,options={}){
 if(options.camera===KEYED_CAMERA){const camera=evaluateKeyedCamera(time,options.keys,runtime);if(camera)return camera;}
 const recorded=runtime.cameraDirector?.state;if(recorded&&Math.abs(recorded.time-time)<1e-8&&recorded.signature===signature(options,runtime))return structuredClone(recorded.camera);
 const p=phaseOptions(time,options,runtime),camera=cinematicCamera(p.camera,time,asset,runtime,p);
 if(options.sequence!==false&&p.index>0&&p.blend<1){const previous=sequencePhases(options,runtime.effects.profile?.kind)[p.index-1],from=cinematicCamera(previous.camera,p.start,asset,runtime,{...options,...previous,localTime:p.start-previous.at*(options.duration||18),localDuration:(p.at-previous.at)*(options.duration||18)});return blendCamera(from,camera,p.blend);}
 return camera;
}
export function applyCamera(view,camera){const {focalLength,cameraStatus,...pose}=camera;Object.assign(view,pose);if(view.display)view.display.focalLength=focalLength;}
export function presentation(view,preferences,options={}){const v=structuredClone(view),p={...preferences};if(options.background&&options.background!=='viewer'){v.display.background='VIEWPORT';v.display.backgroundColor=options.background==='neutral'?'#686868':options.background==='solid'?(options.color||'#202020'):'#080d16';}if(options.lighting&&options.lighting!=='existing'){v.display.shading='RENDERED';const values={neutral:[.7,.6,35],contrast:[1.3,.15,65],cinematic:[1,.3,110]}[options.lighting]||[.7,.6,35];Object.assign(p,{shaderLight:values[0],shaderAmbient:values[1],shaderAzimuth:values[2]});}return {view:v,preferences:p};}
/** Fire/track/target flags for the active sequence at time t, or null when no sequence drives them. */
export function sequenceFlags(time,showcase,kind){if(!showcase?.camera||showcase.camera==='manual')return null;if(showcase.camera===KEYED_CAMERA)return eventState(time,showcase.events);return showcase.sequence?showcaseAt(time,showcase,kind):null;}
