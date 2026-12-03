import * as THREE from '../vendor/three.module.js';
import {previewSocket} from './preview-mount.js';
import {withAuthoringEdit} from './authoring-ui.js';
import {activeShowcase,customPreview,choosePreviewSource} from './preview.js';
import {numericEditing} from '../numeric-field.js';
import {regroupProperties} from '../property-ui.js';
import {sequenceFlags,evaluateCamera,applyCamera,presentation,createCameraDirector,CAMERA_LABELS} from './showcase.js';
import {KEYED_CAMERA,sequenceDuration} from './camera-keys.js';
import {mountShowcase} from './showcase-ui.js';
import {createEffectCollision} from './effect-collision.js';
import {WeaponEffectsSimulation} from './effect-simulation.js';
import {UNIT_MAPPING,MATERIAL_BEAMS,resolveFiring} from './effect-profiles.js';
import {FiringResource} from './firing-resource.js';
import {SimulationClock,FiringScheduler,targetAt,timelineSettings,neutralPoseAt} from './simulation.js';
import {track,muzzleFrames} from './tracking.js';
import {WEAPON_PROFILES,resolveProfile} from './weapon-profiles.js';
import {createInstance,partMatrices,frame as socketFrame} from './core.js';
import {attachRestoreDefault} from '../restore-default.js';
// Factory preview settings shown in Turret Studio (createStudio applies the same values to new turrets).
const PREVIEW_DEFAULTS={family:'ChainGun',mode:'both',target:'orbit',pattern:'generated',guidance:'generated',repairMode:'generated',turnSpeed:45,period:8,radius:15,shots:0,seed:1,beamLifetime:.14,materialColor:'#999999'};

export function createStudio(asset,scene,redraw){
 const fresh=!asset.simulation;
 asset.simulation={family:'ChainGun',mode:'both',target:'orbit',speed:1,turnSpeed:45,coaxial:['true','1'].includes(asset.native?.coaxial),points:[[0,5,20],[15,10,20]],period:8,radius:15,pattern:'generated',shots:0,seed:1,repairMode:'generated',guidance:'generated',materialColor:[.6,.6,.6],...asset.simulation};
 if(fresh)asset.simulation.timeline={fps:30,start:0,end:300,loop:true,followSequence:false};
 const settings=asset.simulation,clock=new SimulationClock(),socket=previewSocket(settings),effects=new WeaponEffectsSimulation(settings.family),collision=createEffectCollision(asset),listeners=new Set(),observers=new Set();
 let scheduler,raf,last=null,disposed=false,stepPose=null,stepTime=0,stepDuration=0,reconstructing=false,poseRaf=null,showcaseBackground=null,backgroundView=null;
 const runtime={get disposed(){return disposed;},asset,scene,exportConfig:settings.export,effects,clock,settings,socket,pose:null,target:null,count:0,lastEvent:null,profile:null,muzzles:[],subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},observe(listener){observers.add(listener);return()=>observers.delete(listener);}};
 runtime.showcase=()=>activeShowcase(settings);runtime.customPreview=()=>customPreview(settings);
 runtime.choosePreviewSource=source=>{choosePreviewSource(settings,source);runtime.freeView=false;runtime.restart();};
 runtime.setPreviewCamera=camera=>{settings.preview??={};settings.preview.camera=camera;settings.preview.source='preview';runtime.freeView=false;runtime.present();};
 const emit=event=>{if(!reconstructing)for(const listener of listeners)listener(event);};effects.emit=emit;
 function target(t){const point=targetAt(t,{mode:settings.target,points:settings.points,period:settings.period,radius:settings.radius});return new THREE.Vector3(...point).applyMatrix4(socketFrame(socket.position,socket.rotation)).toArray();}
 function reset(){
  Object.assign(socket,previewSocket(settings));
  runtime.cameraDirector=createCameraDirector();clock.restart();effects.reset(settings.family,settings.seed,{...settings,turretSize:asset.sourceSize});runtime.count=0;runtime.lastEvent=null;runtime.profile=resolveProfile(settings.family);runtime.pose={...createInstance(asset.id,'origin','studio'),...asset.editorPose,turretSize:asset.sourceSize||1};runtime.target=target(0);runtime.muzzles=muzzleFrames(asset,socket,runtime.pose);stepPose=null;
  runtime.firing=resolveFiring(effects.profile,runtime.muzzles.length,settings);runtime.resource=new FiringResource(runtime.firing.resource);
  scheduler=new FiringScheduler([{id:'main',...runtime.firing}],event=>{
   let frames=runtime.muzzles;if(stepPose&&event.type==='shot'){const f=Math.max(0,Math.min(1,(event.time-stepTime)/stepDuration)),pose={...runtime.pose,yaw:stepPose.yaw+(runtime.pose.yaw-stepPose.yaw)*f,pitch:stepPose.pitch+(runtime.pose.pitch-stepPose.pitch)*f};frames=muzzleFrames(asset,socket,pose);}
   runtime.count++;runtime.lastEvent={...event,muzzleFrame:frames[event.muzzle]};runtime.resource.consume(event);effects.consume(runtime.lastEvent);emit(runtime.lastEvent);
  });runtime.cameraDirector.update(0,asset,runtime,runtime.showcase());publish();
 }
 function publish(){if(reconstructing)return;const show=runtime.showcase();if(!show?.camera||show.camera==='manual')runtime.cameraStatus='';const view=runtime.context?.().view;if(view&&show?.camera!=='manual'&&show?.camera&&!runtime.freeView){if(!runtime.cameraDirector.isCurrent(clock.time,show))runtime.cameraDirector.update(clock.time,asset,runtime,show);const camera=evaluateCamera(clock.time,asset,runtime,show);runtime.cameraStatus=camera.cameraStatus||'';applyCamera(view,camera);}if(view?.display&&show?.background){if(show.background==='viewer'){if(showcaseBackground&&backgroundView===view)Object.assign(view.display,showcaseBackground);showcaseBackground=null;}else{if(!showcaseBackground||backgroundView!==view){showcaseBackground={background:view.display.background,backgroundColor:view.display.backgroundColor};backgroundView=view;}const shown=presentation(view,{},show);view.display.background=shown.view.display.background;view.display.backgroundColor=shown.view.display.backgroundColor;}}const matrices=partMatrices(asset,socket,runtime.pose);scene.blockTransforms=new Map(asset.blocks.map(b=>[b.id,matrices[asset.parts[b.id]||'base']]));redraw();}
 function step(t,dt){const previousTarget=runtime.target;stepPose={...runtime.pose};stepTime=t-dt;stepDuration=dt;runtime.target=target(t);const sequence=sequenceFlags(t,runtime.showcase(),effects.profile.kind);if(sequence?.track??(settings.mode!=='firing'))track(asset,socket,runtime.pose,runtime.target,dt,settings.turnSpeed*effects.profile.turnFactor,settings.coaxial);runtime.muzzles=muzzleFrames(asset,socket,runtime.pose);const recovering=runtime.resource.recovering;runtime.resource.advance(dt);if(recovering&&!runtime.resource.recovering)emit({type:'weaponRecovered',time:t});scheduler.update(t,(sequence?.fire??(settings.mode!=='tracking'))&&settings.firing!==false,()=>runtime.resource.ready);if(!recovering&&runtime.resource.recovering)emit({type:'weaponOverheated',time:t});runtime.sequenceTargetVisible=sequence?.target;collision.update(partMatrices(asset,socket,runtime.pose));effects.update(t,runtime.muzzles,runtime.target,previousTarget,dt,collision.hit);runtime.cameraDirector.update(t,asset,runtime,runtime.showcase());stepPose=null;}
 function stopPoseAnimation(){cancelAnimationFrame(poseRaf);poseRaf=null;}
 runtime.playbackRange=()=>{
  if(runtime.previewRange)return {...runtime.previewRange,loop:false};
  const t=settings.timeline?timelineSettings(settings):null;
  if(t?.followSequence&&settings.preview?.source!=='preview')return {start:0,end:sequenceDuration(settings.showcase),loop:!!settings.showcase?.loop};
  if(t)return {start:t.start/t.fps,end:t.end/t.fps,loop:t.loop};
  if(runtime.customPreview()&&settings.showcase?.camera&&settings.showcase.camera!=='manual')return {start:0,end:sequenceDuration(settings.showcase),loop:!!settings.showcase.loop};
  return null;
 };
 function frame(now){
  if(disposed)return;
  const range=runtime.playbackRange();
  if(last!==null){clock.speed=settings.speed;const seconds=Math.max(0,(now-last)/1000);clock.advance(range?Math.min(seconds,Math.max(0,range.end-clock.time-clock.remainder)/clock.speed):seconds,step);}
  last=now;
  if(range&&clock.time+clock.step>range.end+1e-9){if(range.loop){runtime.seek(range.start);runtime.play();return;}else runtime.pause();}
  publish();updateStatus();if(clock.playing)raf=requestAnimationFrame(frame);else last=null;
 }
 runtime.controlSummary=()=>{const show=runtime.showcase();if(runtime.customPreview()&&show?.camera==='keyed')return settings.coaxial?'Custom sequence · Fixed aim + timed events':'Custom sequence · Camera keys + timed events';if(show?.camera&&show.camera!=='manual'&&show.sequence)return settings.coaxial?'Custom sequence · Fixed aim + scheduled firing':'Custom sequence controls firing & tracking';if(settings.coaxial)return settings.mode==='tracking'?'Fixed aim · Firing off':'Fixed aim & firing';return ({tracking:'Tracking only',firing:'Firing only',both:'Tracking & firing'})[settings.mode]||'Simulation';};
 runtime.previewLabel=()=>{const show=runtime.showcase();return `${show.camera&&show.camera!=='manual'?(CAMERA_LABELS[show.camera]||'Camera path'):CAMERA_LABELS.manual} · ${runtime.controlSummary()}${runtime.cameraStatus?' · '+runtime.cameraStatus:''}`;};
 runtime.diagnosticText=()=>`${runtime.count} events / ${effects.projectiles.length} projectiles / ${effects.beams.length} beams / ${effects.terminations.hit} hits · ${runtime.resource.status} · ${runtime.muzzles.some(m=>m.estimated)?'Estimated muzzle fallback':'Authored muzzle positions'}${runtime.visualOverflow?` · ${runtime.visualOverflow} visuals over pool limit`:''}`;
 runtime.statusText=()=>`${clock.time.toFixed(2)} s · ${clock.playing?'Playing':clock.time?'Paused':'Ready'}${runtime.resource.recovering?' · Weapon recovering':''}${runtime.visualOverflow?' · Visual limit reached (details on hover)':''}`;
 function updateStatus(){if(!numericEditing())document.querySelectorAll('[data-studio-time]').forEach(input=>input.value=Number(clock.time.toFixed(3)));const text=runtime.statusText();document.querySelectorAll('[data-studio-status]').forEach(e=>e.textContent=text);document.querySelectorAll('[data-turret-preview-state]').forEach(e=>e.textContent=runtime.previewLabel());for(const observer of observers)observer();}

 runtime.selectTimelineItem=(kind,id)=>{runtime.timelineSelection={kind,id};if(kind==='key')runtime.selectedCameraKeyId=id;emit({type:'timelineSelection',kind,id});runtime.present();};
 runtime.advance=seconds=>{runtime.pause();const speed=clock.speed;clock.speed=1;clock.playing=true;try{clock.advance(seconds,step);}finally{clock.playing=false;clock.speed=speed;}publish();updateStatus();};
 runtime.seek=time=>{if(!Number.isFinite(time)||time<0||time>300)throw Error('Timeline time must be 0–300 seconds.');runtime.freeView=false;runtime.pause();reconstructing=true;try{if(time<clock.time)reset();const remaining=Math.max(0,time-clock.time);clock.remainder=0;clock.speed=1;clock.playing=true;clock.advance(remaining,step);}finally{clock.playing=false;reconstructing=false;}publish();updateStatus();emit({type:'timelineSeek',time:clock.time});};
 runtime.setCamera=mode=>{settings.showcase??={duration:18,sequence:false};settings.showcase.camera=mode;runtime.freeView=false;runtime.present();};runtime.cameraInputLocked=()=>!!settings.lockPresetCamera&&runtime.showcase().camera!=='manual';runtime.manualCamera=()=>{if(runtime.cameraInputLocked())return false;if(runtime.customPreview()){runtime.pause();runtime.freeView=true;return true;}if(runtime.showcase().camera!=='manual'){settings.preview??={};settings.preview.source='preview';settings.preview.camera='manual';runtime.present();}return true;};runtime.followKeys=()=>{runtime.freeView=false;runtime.present();};
 runtime.present=()=>{publish();updateStatus();};runtime.release=()=>{scheduler.update(clock.time,false);runtime.present();};
 runtime.play=()=>{if(clock.playing||disposed)return;stopPoseAnimation();const range=runtime.playbackRange();if(range&&(clock.time<range.start||clock.time+clock.step>range.end+1e-9))runtime.seek(range.start);runtime.freeView=false;clock.playing=true;last=null;updateStatus();raf=requestAnimationFrame(frame);};
 runtime.pause=()=>{runtime.previewRange=null;clock.playing=false;cancelAnimationFrame(raf);stopPoseAnimation();last=null;updateStatus();};
 runtime.preview=range=>{if(!Number.isFinite(range.start)||!Number.isFinite(range.end)||range.start<0||range.end<=range.start||range.end>300)throw Error('Choose a preview range within 0–300 seconds.');runtime.seek(range.start);runtime.previewRange={start:clock.time,end:range.end,loop:false};runtime.play();};
 runtime.restart=()=>{runtime.pause();reset();emit({type:'timelineReset',time:0});updateStatus();};
 runtime.neutralPose=(complete=()=>{})=>{
  const from={...runtime.pose};runtime.restart();asset.editorPose={yaw:0,pitch:0};runtime.freeView=true;
  let began=null;
  const animate=now=>{if(disposed)return;began??=now;const fraction=Math.min(1,(now-began)/450);Object.assign(runtime.pose,neutralPoseAt(from,fraction));runtime.muzzles=muzzleFrames(asset,socket,runtime.pose);publish();updateStatus();if(fraction<1)poseRaf=requestAnimationFrame(animate);else{poseRaf=null;complete();}};
  Object.assign(runtime.pose,neutralPoseAt(from,0));publish();poseRaf=requestAnimationFrame(animate);
 };
 runtime.changed=runtime.restart;runtime.dispose=()=>{if(disposed)return;runtime.pause();disposed=true;try{runtime.cleanup?.();}finally{listeners.clear();observers.clear();effects.reset(null);}};
 scene.turretStudio=runtime;reset();return runtime;
}
export function mountStudio(host,runtime,category=null){
 if(!runtime||runtime.disposed)return;if(category&&category!=='studio'){return mountShowcase(host,runtime,category);}const s=runtime.settings,d=document.createElement('details');d.className='panel';d.open=true;d.innerHTML='<summary>Turret Studio</summary>';host.append(d);
 const note=document.createElement('p');note.className='panel-note';note.textContent='Choose a behavior and press Play below. Choose a view in Showcase, then export your preview.';d.append(note);
 const ownership=document.createElement('p');ownership.className='panel-note studio-ownership';d.append(ownership);const stopOwnership=runtime.observe(()=>{ownership.textContent=runtime.controlSummary()+(runtime.customPreview()?' · Scheduled behavior is active. Use simple preview to control behavior here.':' · Weapon choices here affect the preview simulation.');});ownership.textContent=runtime.controlSummary()+(runtime.customPreview()?' · Scheduled behavior is active. Use simple preview to control behavior here.':' · Weapon choices here affect the preview simulation.');
 const studioStops=[];
 if(runtime.customPreview()){const simple=document.createElement('button');simple.className='setting-button';simple.textContent='Use simple preview';simple.onclick=()=>withAuthoringEdit(runtime,()=>runtime.choosePreviewSource('preview'));const stop=runtime.observe(()=>simple.hidden=!runtime.customPreview());studioStops.push(stop);d.append(simple);}
 const conditional=[];let refresh=()=>{};
 function row(label,key,when){const r=document.createElement('label');r.className='field-row';r.append(label==='Weapon family'?'Preview weapon':label==='Behavior'?'Behavior':label);d.append(r);if(when)conditional.push([r,when]);return r;}
 function select(label,key,entries,when,presentation=false){const r=row(label,key,when),input=document.createElement('select');input.setAttribute('aria-label',label);for(const [value,name] of entries)input.add(new Option(name,value));input.value=String(s[key]??entries[0][0]);input.onchange=()=>{if(key==='mode')s.firing=true;s[key]=key==='coaxial'?input.value==='true':input.value;presentation?runtime.present():runtime.changed();refresh();};r.append(input);attachRestoreDefault(input,{label,defaultValue:()=>key==='coaxial'?String(['true','1'].includes(runtime.asset.native?.coaxial)):PREVIEW_DEFAULTS[key]??entries[0][0],read:()=>String(s[key]??entries[0][0]),events:['change'],parent:r});if(key==='mode'){input.disabled=runtime.customPreview();const stop=runtime.observe(()=>input.disabled=runtime.customPreview());studioStops.push(stop);}}
 select('Preview weapon','family',[...WEAPON_PROFILES].sort((a,b)=>a.name.localeCompare(b.name,'en')).map(p=>[p.id,p.name]));
 select('Behavior','mode',[['tracking','Tracking only'],['firing','Firing only'],['both','Tracking and firing']]);
 select('Target motion','target',['stationary','linear','orbit','custom'].map(x=>[x,x]));select('Turret behavior','coaxial',[['false','Normal tracking'],['true','Coaxial · fixed aim']]);
 const coaxialNote=document.createElement('p');coaxialNote.className='panel-note';d.append(coaxialNote);
 const explainCoaxial=()=>{const native=runtime.asset.native?.coaxial,authored=['true','1'].includes(native);coaxialNote.textContent=(s.coaxial?'Coaxial preview: automatic rotation and elevation are disabled. Set its fixed aim in Pose & Mechanics. Firing still uses the authored muzzle positions.':'Normal preview: the turret can rotate and elevate toward its target.')+(native!=null?` Imported XML: ${authored?'coaxial':'normal tracking'}. This selector changes the preview only; XML export preserves that flag.`:' This selector changes the preview only.');};explainCoaxial();studioStops.push(runtime.observe(explainCoaxial));
 select('Firing pattern','pattern',[['generated','Generated preset'],['alternating','Custom alternating'],['simultaneous','Custom simultaneous'],['burst','Custom burst specialty']]);
 select('Profile statistics','variation',[['midpoint','Source midpoints'],['seeded','Seeded source ranges']]);
 select('Rocket variant','guidance',[['generated','Generated seeker flag'],['guided','Representative seeker'],['unguided','Representative unguided']],()=>s.family==='RocketLauncher');
 select('Repair mode','repairMode',[['generated','Generated repair variant'],['shield','Shield repair'],['hull','Hull repair'],['dual','Dual repair']],()=>s.family==='RepairBeam');
 select('Lightning detail','lightningDetail',[['standard','Standard arc detail'],['low','Low arc detail']],()=>['LightningGun','TeslaGun'].includes(s.family),true);
 for(const [key,label,min,max,when] of [['turnSpeed','Base turning speed (degrees/s)',1,360],['period','Target period (seconds)',.1,120,()=>s.target!=='stationary'],['radius','Orbit radius',.1,1000,()=>s.target==='orbit'],['shots','Custom shots per event (0 = preset)',0,16],['seed','Profile seed',1,4294967295],['beamLifetime','Approximate beam lifetime (seconds)',.02,1,()=>['RailGun','LightningGun'].includes(s.family)]]){
  const r=row(label,key,when),input=document.createElement('input');Object.assign(input,{type:'number',min,max,step:['shots','seed'].includes(key)?1:.01,value:s[key]??.14});input.setAttribute('aria-label',label);input.dataset.default=PREVIEW_DEFAULTS[key];input.onchange=()=>{if(input.checkValidity()&&input.value){s[key]=Number(input.value);runtime.changed();refresh();}};r.append(input);attachRestoreDefault(input,{label,defaultValue:PREVIEW_DEFAULTS[key],events:['change'],parent:r});
 }
 const materialRow=row('Demo material color','materialColor',()=>MATERIAL_BEAMS.includes(s.family)),material=document.createElement('input');material.type='color';material.setAttribute('aria-label','Demo material color');material.value='#'+s.materialColor.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');material.onchange=()=>{s.materialColor=[1,3,5].map(i=>parseInt(material.value.slice(i,i+2),16)/255);runtime.changed();refresh();};materialRow.append(material);attachRestoreDefault(material,{defaultValue:PREVIEW_DEFAULTS.materialColor,events:['change'],parent:materialRow});
 for(const [key,label,when] of [['effects','Show weapon effects'],['flashes','Show muzzle flashes',()=>runtime.effects.profile?.kind==='projectile'],['trails','Show projectile trails',()=>runtime.effects.profile?.kind==='projectile'],['impacts','Show impact effects'],['targetVisible','Show target marker'],['firing','Enable firing'],['forcePrimary','Show primary straight beam',()=>s.family==='ForceGun'],['forceSecondary','Show secondary swirling layer',()=>s.family==='ForceGun']]){const r=row('',key,when),input=document.createElement('input');input.type='checkbox';input.checked=s[key]!==false;input.setAttribute('aria-label',label);input.onchange=()=>{s[key]=input.checked;if(key==='firing'&&!input.checked)runtime.release();else runtime.present();};r.append(input,label);attachRestoreDefault(input,{defaultValue:true,events:['change'],parent:r});}
 select('Effects quality','quality',[['standard','Standard effects quality'],['low','Low effects quality']],null,true);
 const path=document.createElement('textarea');path.setAttribute('aria-label','Target positions');path.className='property-code property-path';path.rows=3;path.value=JSON.stringify(s.points);path.title='Array of [x,y,z] positions in native world coordinates';path.onchange=()=>{try{const points=JSON.parse(path.value);if(!Array.isArray(points)||!points.length||points.length>100||!points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error();s.points=points;path.setCustomValidity('');runtime.changed();}catch{path.setCustomValidity('Enter an array of finite [x,y,z] positions.');path.reportValidity();}};d.append(path);
 const profile=document.createElement('p');profile.className='panel-note';refresh=()=>{if(runtime.disposed)return;for(const [r,when] of conditional)r.hidden=!when();const p=runtime.effects.profile;if(!p){profile.textContent='Preview is not active.';return;}const f=runtime.firing;if(!f){profile.textContent='Preview is not active.';return;}profile.textContent=`${p.name} · seed ${p.seed} · ${f.interval.toFixed(3)} s ${p.continuous?'damage':'firing'} interval · ${f.simultaneous?'simultaneous':'alternating'} · ${f.shotsFired} shots. `+(p.kind==='beam'?`${p.shape}; reach ${p.range.toFixed(1)}; width ${p.width}; aura ${p.aura}. `:`${p.shape}; speed ${p.velocity.toFixed(1)}; size ${p.size.toFixed(3)}; reach ${p.range.toFixed(1)}. `)+`Tracking factor ${p.turnFactor}. ${p.id==='RocketLauncher'?`Delay-count draw ${p.delayWeaponCount}; native position-count draw ${p.generatedPositionCount}; using ${runtime.muzzles.length} authored/fallback muzzles. `:''}${UNIT_MAPPING.status}. ${p.source}. Guidance, glow, fade, particles and restart thresholds are approximate.`;};refresh();d.append(profile);
 regroupProperties(d,host,[
 ['Preview',true,(label,node)=>node===note||['Preview weapon','Rocket variant','Repair mode','Lightning detail'].includes(label)],
 ['Behavior',true,(label,node)=>node===ownership||node===coaxialNote||label==='Use simple preview'||['Behavior','Turret behavior'].includes(label)],
 ['Target',false,label=>label==='Target motion'],
 ['Effects',false,label=>/^(Show |Demo material|Effects quality)/.test(label)],
 ['Advanced preview settings',false,()=>true]
 ]);
 if(!category){const cleanup=mountShowcase(host,runtime);return()=>{stopOwnership();studioStops.forEach(stop=>stop());cleanup?.();};}return()=>{stopOwnership();studioStops.forEach(stop=>stop());};
}
