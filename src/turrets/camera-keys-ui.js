import {authoringFps,authoringTime,sameFrame,authoringButton,authoringField as field,frameField,authoringNote as note,rebuildAtPlayhead,selectAuthoring,observeAuthoring} from './authoring-ui.js';
// "Camera keys" panel: capture viewport poses at timeline times and edit the resulting path.
import {KEYED_CAMERA,KEY_ANCHORS,KEY_EASES,EVENT_FLAGS,eventState,captureKey,poseFromView,upsertKey,normalizeKeys,normalizeEvents,reanchorKey,sequenceDuration,newKeyId,fovFromFocal,validateKey,MAX_KEY_TIME} from './camera-keys.js';
import {evaluateCamera,showcaseAt,sequencePhases} from './showcase.js';

const fmt=t=>t.toFixed(2)+' s';

/** Bakes the current preset sequence into editable world-anchored keys and events. */
export function keysFromPreset(runtime,show){
 const duration=show.duration||18,kind=runtime.effects.profile?.kind,transition=show.transition??.8,times=new Set([0,duration]);
 const preset={...show,camera:show.presetCamera&&show.presetCamera!=='manual'&&show.presetCamera!==KEYED_CAMERA?show.presetCamera:'orbit',sequence:true};
 const starts=sequencePhases(preset,kind).map(phase=>({time:Math.ceil(phase.at*duration*120-1e-8)/120,phase}));
 for(const [i,{time}] of starts.entries()){const end=starts[i+1]?.time??duration;times.add(time);if(time>0)times.add(Math.max(0,time-1/120));times.add(Math.min(end,time+(starts[i].phase.transitionMode==='cut'?0:starts[i].phase.transitionDuration??transition)));times.add((time+end)/2);}
 // Orbit phases need extra samples or the arc collapses to a chord.
 for(const [i,{time,phase}] of starts.entries())if(phase.camera==='orbit'){const end=starts[i+1]?.time??duration;for(let t=time;t<end;t+=Math.max(.5,(end-time)/8))times.add(t);}
 const keys=[],events=[],saved={camera:show.camera,sequence:show.sequence};
 // Simulate under the preset's own fire/track/target flags so follow cameras see the right projectiles.
 show.camera=preset.camera;show.sequence=true;
 try{for(const time of [...new Set([...times].map(t=>Math.round(t*120)/120))].filter(t=>t>=0&&t<=Math.min(duration,MAX_KEY_TIME)).sort((a,b)=>a-b)){runtime.seek(time);const c=evaluateCamera(time,runtime.asset,runtime,preset);keys.push(validateKey({id:newKeyId(),time,anchor:'world',ease:'linear',target:c.target,yaw:c.yaw,pitch:c.pitch,roll:c.roll||0,distance:10/c.zoom,fov:fovFromFocal(c.focalLength),panX:c.panX||0,panY:c.panY||0}));}}finally{show.camera=saved.camera;show.sequence=saved.sequence;}
 for(const {time,phase} of starts)events.push({id:newKeyId(),time:Math.round(time*120)/120,fire:phase.fire,track:phase.track,target:phase.target});
 const cutTimes=starts.filter(s=>s.phase.transitionMode==='cut').map(s=>Math.round(s.time*120)/120);for(let i=1;i<keys.length;i++)if(cutTimes.some(time=>Math.abs(time-keys[i].time)<1e-8))keys[i-1].ease='hold';
 return {keys:normalizeKeys(keys),events:normalizeEvents(events)};
}

export function mountCameraKeys(parent,runtime,{onModeChange=()=>{}}={}){
 const show=runtime.settings.showcase;show.keys=normalizeKeys(show.keys||[]);show.events=normalizeEvents(show.events||[]);show.keysVersion=1;
 const d=document.createElement('details');d.className='panel camera-keys';d.innerHTML='<summary>Camera Keyframes</summary>';d.dataset.authoringHistory='';d.authoringRuntime=runtime;parent.append(d);
 note(d,'Frame the viewport, position the Simulation Editor playhead, then add a camera key.');
 const status=note(d,'');status.setAttribute('role','status');
 const button=(host,text,action,options)=>authoringButton(host,text,()=>{try{action();}catch(e){status.textContent=e.message;}},options);
 const view=()=>runtime.context?.().view;
 const useKeys=()=>{if(!show.keys.length)return;if(show.camera!==KEYED_CAMERA){if(show.camera!=='manual')show.presetCamera=show.camera;runtime.setCamera(KEYED_CAMERA);onModeChange(KEYED_CAMERA);}};
 const modeNote=note(d,'');
 button(d,'Add camera key',()=>{
  const time=Math.round(runtime.clock.time*authoringFps(runtime))/authoringFps(runtime),existing=show.keys.find(k=>sameFrame(runtime,k.time,time));
  if(existing){selectAuthoring(runtime,'key',existing.id,existing.time);status.textContent='This frame already has a camera key. Use Update selected key to replace its view.';return;}
  if(!view())throw Error('Open a 3D viewport first.');const framed=structuredClone(view());runtime.seek(time);const key=captureKey(framed,time,runtime,{anchor:'world',ease:'smooth'});show.keys=upsertKey(show.keys,key);useKeys();selectAuthoring(runtime,'key',key.id,time);status.textContent='Camera key added at '+authoringTime(runtime,time)+'.';
 });
 const follow=button(d,'Preview camera path',()=>{useKeys();runtime.followKeys();});
 const list=document.createElement('div');list.className='authoring-list camera-key-list';const inspector=document.createElement('div');inspector.className='authoring-inspector selected-key-details';d.append(list,inspector);
 const advanced=document.createElement('details');advanced.className='authoring-advanced';advanced.innerHTML='<summary>Generate & clear camera keys</summary>';d.append(advanced);
 const bake=()=>{const at=runtime.clock.time,playing=runtime.clock.playing;try{return keysFromPreset(runtime,show);}finally{runtime.restart();runtime.seek(at);if(playing)runtime.play();}};
 button(advanced,'Generate camera keys from sequence',()=>{if(show.keys.length&&!confirm('Replace camera keys with generated sequence keys? Timed events will be kept.'))return;show.keys=bake().keys;useKeys();runtime.present();status.textContent='Camera keys generated. Timed events were kept.';});
 button(advanced,'Clear camera keys',()=>{if(!show.keys.length)return;if(!confirm('Delete all camera keys? Timed events will be kept but are inactive without a camera path.'))return;show.keys=[];if(show.camera===KEYED_CAMERA){runtime.setCamera('manual');onModeChange('manual');}rebuildAtPlayhead(runtime);status.textContent='Camera keys cleared. Timed events were kept.';});
 const eventsBox=document.createElement('details');eventsBox.className='panel timed-events';eventsBox.dataset.timedEvents='';eventsBox.innerHTML='<summary>Timed Events</summary>';eventsBox.dataset.authoringHistory='';eventsBox.authoringRuntime=runtime;parent.append(eventsBox);
 const inactive=note(eventsBox,''),activate=button(eventsBox,'Activate camera path',()=>{useKeys();rebuildAtPlayhead(runtime);});
 const eventActions=document.createElement('div');eventActions.className='authoring-inspector';eventsBox.append(eventActions);
 const behavior=field(eventActions,'Event behavior','select','fire',()=>{},[['fire','Firing'],['track','Target tracking'],['target','Target marker']]);
 const action=field(eventActions,'Event action','select','on',()=>{},[['on','Enable'],['off','Disable']]);
 const addEvent=button(eventActions,'Add event at playhead',()=>{
  if(show.camera!==KEYED_CAMERA||!show.keys.length)return;
  const time=Math.round(runtime.clock.time*authoringFps(runtime))/authoringFps(runtime),existing=show.events.find(e=>sameFrame(runtime,e.time,time));
  if(existing){selectAuthoring(runtime,'event',existing.id,existing.time);eventStatus.textContent='This frame already has an event. Edit the selected event below.';return;}
  const event={id:newKeyId(),time,[behavior.value]:action.value==='on'};show.events=normalizeEvents([...show.events,event]);runtime.selectTimelineItem('event',event.id);rebuildAtPlayhead(runtime);runtime.seek(time);eventStatus.textContent='Event added at '+authoringTime(runtime,time)+'.';
 });
 const eventList=document.createElement('div');eventList.className='authoring-list event-list';const eventInspector=document.createElement('div');eventInspector.className='authoring-inspector event-inspector';eventsBox.append(eventList,eventInspector);
 const eventStatus=note(eventsBox,'');eventStatus.setAttribute('role','status');
 const eventAdvanced=document.createElement('details');eventAdvanced.className='authoring-advanced';eventAdvanced.innerHTML='<summary>Generate & clear timed events</summary>';eventsBox.append(eventAdvanced);
 button(eventAdvanced,'Generate events from sequence',()=>{if(show.events.length&&!confirm('Replace timed events with sequence events? Camera keys will be kept.'))return;show.events=bake().events;rebuildAtPlayhead(runtime);eventStatus.textContent='Sequence events generated. Camera keys were kept.';});
 button(eventAdvanced,'Clear timed events',()=>{if(!show.events.length)return;if(!confirm('Delete all timed events? Camera keys will be kept.'))return;show.events=[];rebuildAtPlayhead(runtime);eventStatus.textContent='Timed events cleared. Camera keys were kept.';});
 const names={fire:'Firing',track:'Tracking',target:'Target marker'};
 const summary=event=>EVENT_FLAGS.filter(flag=>flag in event).map(flag=>`${names[flag]} ${event[flag]?'on':'off'}`).join(' · ')||'Keep previous state';
 function render(){
  const active=show.camera===KEYED_CAMERA&&!!show.keys.length,selection=runtime.timelineSelection;
  follow.disabled=!show.keys.length;modeNote.textContent=active?'Camera path active. Move the viewport to compose a shot; Update selected key saves it.':'Camera path inactive. Adding a key or Preview camera path activates it.';
  list.replaceChildren();if(!show.keys.length)note(list,'No camera keys. Add the first view, move to another frame, and add a second view to create camera movement.');
  const key=show.keys.find(k=>selection?.kind==='key'&&k.id===selection.id)||show.keys.find(k=>k.id===runtime.selectedCameraKeyId)||show.keys[0];
  for(const [i,k] of show.keys.entries())button(list,`Camera ${i+1} · ${authoringTime(runtime,k.time)}`,()=>selectAuthoring(runtime,'key',k.id,k.time),{selected:k.id===key?.id});
  inspector.replaceChildren();inspector.hidden=!key;
  if(key){
   const title=document.createElement('h3');title.textContent='Selected camera key';inspector.append(title);
   frameField(inspector,'Camera key frame',key.time,runtime,time=>{if(show.keys.some(k=>k.id!==key.id&&sameFrame(runtime,k.time,time))){status.textContent='A camera key already occupies that frame.';state.refresh();render();return;}show.keys=upsertKey(show.keys,{...key,time});rebuildAtPlayhead(runtime);});
   note(inspector,authoringTime(runtime,key.time));
   field(inspector,'Camera follows','select',key.anchor,anchor=>{const at=runtime.clock.time;runtime.seek(key.time);show.keys=upsertKey(show.keys,reanchorKey(key,anchor,runtime));runtime.seek(at);},[['world','World · fixed scene'],['turret','Follow turret position'],['target','Follow target position']]);
   field(inspector,'Transition to next key','select',key.ease,ease=>{show.keys=upsertKey(show.keys,{...key,ease});runtime.present();},[['smooth','Smooth movement'],['linear','Linear movement'],['hold','Hold, then cut']]);
   button(inspector,'Jump to camera key',()=>selectAuthoring(runtime,'key',key.id,key.time));
   button(inspector,'Update selected key',()=>{if(!view())return;const at=runtime.clock.time,framed=structuredClone(view());runtime.seek(key.time);show.keys=upsertKey(show.keys,captureKey(framed,key.time,runtime,{anchor:key.anchor,ease:key.ease,id:key.id}));runtime.seek(at);status.textContent='Selected camera key updated from the viewport.';});
   button(inspector,'Delete selected key',()=>{show.keys=show.keys.filter(k=>k.id!==key.id);if(!show.keys.length&&active){runtime.setCamera('manual');onModeChange('manual');}rebuildAtPlayhead(runtime);});
  }
  inactive.textContent=active?'Events change state from their frame onward. Keep previous retains the last event’s value; before any override, Studio settings apply.':'Inactive: timed events require the Camera keyframes workflow. Add a camera key or activate your existing path.';
  activate.hidden=active;activate.disabled=!show.keys.length;behavior.disabled=action.disabled=addEvent.disabled=!active;
  eventList.replaceChildren();if(!show.events.length)note(eventList,'No timed events. Choose a behavior and Enable or Disable, then add it at the playhead.');
  const event=show.events.find(e=>selection?.kind==='event'&&e.id===selection.id)||show.events.find(e=>e.id===runtime.selectedEventId)||show.events[0];if(event)runtime.selectedEventId=event.id;
  for(const e of show.events)button(eventList,`${authoringTime(runtime,e.time)} · ${summary(e)}`,()=>selectAuthoring(runtime,'event',e.id,e.time),{selected:e.id===event?.id});
  eventInspector.replaceChildren();eventInspector.hidden=!event;
  if(event){
   const title=document.createElement('h3');title.textContent='Selected timed event';eventInspector.append(title);
   const time=frameField(eventInspector,'Event frame',event.time,runtime,value=>{if(show.events.some(e=>e.id!==event.id&&sameFrame(runtime,e.time,value))){eventStatus.textContent='An event already occupies that frame.';render();return;}show.events=normalizeEvents(show.events.map(e=>e.id===event.id?{...e,time:value}:e));rebuildAtPlayhead(runtime);});time.disabled=!active;
   note(eventInspector,authoringTime(runtime,event.time));
   for(const flag of EVENT_FLAGS){const control=field(eventInspector,names[flag],'select',flag in event?(event[flag]?'on':'off'):'previous',value=>{show.events=normalizeEvents(show.events.map(e=>{if(e.id!==event.id)return e;const next={...e};if(value==='previous')delete next[flag];else next[flag]=value==='on';return next;}));rebuildAtPlayhead(runtime);},[['previous','Keep previous'],['on','On'],['off','Off']]);control.disabled=!active;}
   const effective=eventState(event.time,show.events);note(eventInspector,'State after event: '+EVENT_FLAGS.map(flag=>`${names[flag]}: ${effective[flag]===undefined?'Studio setting':effective[flag]?'On':'Off'}`).join(' · '));
   button(eventInspector,'Jump to event',()=>selectAuthoring(runtime,'event',event.id,event.time));button(eventInspector,'Delete selected event',()=>{show.events=show.events.filter(e=>e.id!==event.id);rebuildAtPlayhead(runtime);});
  }
 }
 const state=observeAuthoring(runtime,()=>[show.keys,show.events,show.camera,authoringFps(runtime),runtime.timelineSelection,runtime.selectedCameraKeyId],render);
 const unsubscribe=runtime.subscribe(event=>{if(event.type==='timelineSelection'){if(event.kind==='key')d.open=true;if(event.kind==='event')eventsBox.open=true;state.refresh();if(event.kind==='key')inspector.scrollIntoView({block:'nearest'});if(event.kind==='event')eventInspector.scrollIntoView({block:'nearest'});}});
 return {render:state.refresh,dispose(){state.dispose();unsubscribe();}};
}
