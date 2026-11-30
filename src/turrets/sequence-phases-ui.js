import {sequencePhases,CAMERA_PRESETS,CAMERA_LABELS} from './showcase.js';
import {KEYED_CAMERA} from './camera-keys.js';
import {authoringFps,authoringTime,authoringButton as button,authoringField as field,frameField,authoringNote as note,rebuildAtPlayhead,selectAuthoring,observeAuthoring} from './authoring-ui.js';
export function mountSequencePhases(host,runtime){
 const show=runtime.settings.showcase,panel=document.createElement('details');panel.className='panel sequence-phases';panel.innerHTML='<summary>Sequence Phases</summary>';panel.dataset.authoringHistory='';panel.authoringRuntime=runtime;host.append(panel);
 note(panel,'Select a phase to inspect it and jump to its start. Frames are inclusive; times mark phase boundaries.');
 const list=document.createElement('div');list.className='authoring-list phase-list';const inspector=document.createElement('div');inspector.className='authoring-inspector';panel.append(list,inspector);
 const message=note(panel,'');message.setAttribute('role','status');
 function render(){
  const phases=sequencePhases(show,runtime.effects.profile.kind),duration=show.duration||18,fps=authoringFps(runtime),selection=runtime.timelineSelection;
  const selected=phases.find(p=>selection?.kind==='phase'&&selection.id===p.name)||phases.find(p=>p.name===runtime.selectedPhaseName)||phases[0];runtime.selectedPhaseName=selected.name;
  list.replaceChildren();phases.forEach((p,i)=>{const end=(phases[i+1]?.at??1)*duration,frames=`F${Math.ceil(p.at*duration*fps-1e-8)}–${Math.max(Math.ceil(p.at*duration*fps-1e-8),Math.ceil(end*fps-1e-8)-1)}`,times=`${(p.at*duration).toFixed(2)}–${end.toFixed(2)} s`,label=`${p.name} · ${frames} · ${times}`;const row=button(list,label,()=>selectAuthoring(runtime,'phase',p.name,p.at*duration),{selected:p.name===selected.name});row.setAttribute('aria-label',label);row.title=label;row.replaceChildren();for(const [className,text] of [['phase-name',p.name],['phase-frame-range',frames],['phase-time-range',times]]){const span=document.createElement('span');span.className=className;span.textContent=text;row.append(span);}});
  inspector.replaceChildren();const title=document.createElement('h3');title.textContent=selected.name;inspector.append(title);const index=phases.indexOf(selected),start=selected.at*duration,end=(phases[index+1]?.at??1)*duration;
  const change=(key,value)=>{show.phases??={};show.phases[selected.name]??={};show.phases[selected.name][key]=value;rebuildAtPlayhead(runtime);};
  const startFrame=frameField(inspector,'Phase start frame',start,runtime,time=>{const lower=(phases[index-1]?.at??0)*duration+1/fps,upper=end-1/fps;if(time<lower-1e-8||time>upper+1e-8){message.textContent='Keep this phase between its neighboring phases.';render();return;}change('at',time/duration);},{min:index?Math.ceil((phases[index-1].at*duration)*fps)+1:0,max:Math.ceil(end*fps)-1});startFrame.disabled=!index;
  note(inspector,`${authoringTime(runtime,start)} → ${authoringTime(runtime,end)} · ${(end-start).toFixed(2)} s`);
  field(inspector,'Phase camera','select',selected.camera,v=>change('camera',v),CAMERA_PRESETS.filter(p=>p!=='manual').map(v=>[v,CAMERA_LABELS[v]]));
  if(selected.camera==='overview')field(inspector,'Overview angle','select',selected.angle||show.angle||'elevated',v=>change('angle',v),[['elevated','Elevated'],['low','Low angle']]);
  if(['overview','orbit','barrel-detail'].includes(selected.camera))field(inspector,'Push-in motion','checkbox',!!selected.pushIn,v=>change('pushIn',v));
  if(selected.camera==='orbit')for(const [key,label,value] of [['orbitStart','Orbit start angle',selected.orbitStart??40],['orbitSweep','Orbit rotation (degrees)',selected.orbitSweep??360]]){const input=field(inspector,label,'number',value,v=>change(key,v));input.step='any';input.min=-720;input.max=720;}
  if(index){field(inspector,'Transition into phase','select',selected.transitionMode,v=>change('transitionMode',v),[['smooth','Smooth blend'],['cut','Cut immediately']]);if(selected.transitionMode==='smooth'){const input=field(inspector,'Blend duration (seconds)','number',Math.min(selected.transitionDuration,end-start),v=>change('transitionDuration',v));input.min=0;input.max=Math.min(10,end-start);input.step='any';input.dataset.stepper='';}note(inspector,'Cut switches immediately. Smooth blends from the outgoing camera; duration is limited to this phase.');}
  for(const [key,label] of [['fire','Enable firing'],['track','Track target'],['target','Show target marker']])field(inspector,label,'checkbox',selected[key],v=>change(key,v));
  button(inspector,'Jump to phase',()=>selectAuthoring(runtime,'phase',selected.name,start));button(inspector,'Reset this phase',()=>{delete show.phases?.[selected.name];rebuildAtPlayhead(runtime);message.textContent=selected.name+' defaults restored.';});
 }
 const state=observeAuthoring(runtime,()=>[show.phases,show.duration,authoringFps(runtime),runtime.timelineSelection],render);
 const unsubscribe=runtime.subscribe(event=>{if(event.type==='timelineSelection'&&event.kind==='phase'){panel.open=true;state.refresh();inspector.scrollIntoView({block:'nearest'});}});
 return {panel,render:state.refresh,dispose(){state.dispose();unsubscribe();}};
}
