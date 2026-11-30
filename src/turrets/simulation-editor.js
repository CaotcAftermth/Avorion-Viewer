import {icon} from '../icons.js';
import {transportIcon,keyEventIcon} from './transport-icons.js';
import {sequencePhases} from './showcase.js';
import {KEYED_CAMERA} from './camera-keys.js';
import {timelineSettings} from './simulation.js';

export function mountSimulationEditor(host,runtime,header){
 if(!runtime)return {dispose(){}};
 const t=timelineSettings(runtime.settings),events=new AbortController();
 host.classList.add('simulation-editor');
 const toolbar=document.createElement('div');toolbar.className='simulation-toolbar';toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label','Simulation playback');if(header)header.insertBefore(toolbar,header.querySelector('.spacer'));else host.append(toolbar);
 let controls=toolbar;
 const settings=document.createElement('div');settings.className='simulation-settings';settings.setAttribute('popover','auto');settings.setAttribute('role','dialog');settings.setAttribute('aria-label','Simulation settings');host.append(settings);
 const gear=document.createElement('button');gear.type='button';gear.className='icon-button simulation-settings-toggle';gear.title='Simulation settings';gear.setAttribute('aria-label','Simulation settings');gear.setAttribute('aria-haspopup','dialog');gear.setAttribute('aria-expanded','false');gear.innerHTML=icon('infoSettings');header?.insertBefore(gear,header.querySelector('.area-options'));
 gear.onclick=()=>{if(settings.matches(':popover-open')){settings.hidePopover();return;}settings.showPopover();const rect=gear.getBoundingClientRect();settings.style.left=Math.max(6,Math.min(innerWidth-settings.offsetWidth-6,rect.right-settings.offsetWidth))+'px';settings.style.top=(rect.bottom+4+settings.offsetHeight>innerHeight-6?Math.max(6,rect.top-settings.offsetHeight-4):rect.bottom+4)+'px';settings.querySelector('select')?.focus();};
 settings.addEventListener('toggle',()=>gear.setAttribute('aria-expanded',String(settings.matches(':popover-open'))),{signal:events.signal});
 settings.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();settings.hidePopover();gear.focus();}},{signal:events.signal});
 const button=(label,text,action)=>{const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.innerHTML=text;b.onclick=action;toolbar.append(b);return b;};
 const range=()=>runtime.playbackRange(),at=()=>Math.round(runtime.clock.time*t.fps);
 const seek=frame=>runtime.seek(Math.max(0,Math.min(300,frame/t.fps)));
 const keys=()=>[...(runtime.showcase()?.keys||[]),...(runtime.showcase()?.events||[])].map(k=>k.time*t.fps).sort((a,b)=>a-b);
 button('Jump to start',transportIcon('start'),()=>runtime.seek(range().start));
 const previousKey=button('Previous key or event',keyEventIcon(),()=>seek(keys().filter(f=>f<at()-.01).at(-1)??range().start*t.fps));
 button('Step backward',transportIcon('left'),()=>seek(at()-1));
 const play=button('Play simulation',transportIcon('play'),()=>runtime.clock.playing?runtime.pause():runtime.play());play.classList.add('simulation-play-toggle');
 button('Step forward',transportIcon('right'),()=>seek(at()+1));
 const nextKey=button('Next key or event',keyEventIcon(true),()=>seek(keys().find(f=>f>at()+.01)??range().end*t.fps));
 button('Jump to end',transportIcon('end'),()=>runtime.seek(range().end));
 button('Restart simulation',transportIcon('restart'),()=>{runtime.restart();if(range().start)runtime.seek(range().start);}).classList.add('simulation-restart');
 const timing=document.createElement('div');timing.className='simulation-timing';controls=timing;
 if(header){const left=document.createElement('div'),right=document.createElement('div');left.className='simulation-header-identity';right.className='simulation-header-options';const options=header.querySelector('.area-options');for(const child of [...header.children])if(child!==toolbar&&child!==gear&&child!==options&&!child.classList.contains('spacer'))left.append(child);right.append(timing,gear);if(options)right.append(options);header.replaceChildren(left,toolbar,right);}else host.append(timing);
 function input(label,type,value,action,attrs={}){
  const row=document.createElement('label');row.append(label);const field=document.createElement('input');Object.assign(field,{type,value,...attrs});field.setAttribute('aria-label',label);field.onchange=()=>{if(field.checkValidity()&&field.value!==''){action(field.valueAsNumber);runtime.present();}else sync();};row.append(field);controls.append(row);return field;
 }
 const time=input('Time','number',runtime.clock.time,v=>runtime.seek(v),{min:0,max:300,step:'any'});time.title='Current time in seconds';
 const duration=input('Duration','number',range().end-range().start,v=>{t.end=Math.min(300*t.fps,t.start+Math.max(1,Math.round(v*t.fps)));t.followSequence=false;},{min:1/t.fps,max:300,step:'any'});duration.title='Preview interval in seconds';
 controls=settings;
 const current=input('Frame','number',at(),seek,{min:0,max:300*t.fps,step:1});
 const start=input('Start','number',t.start,v=>{t.start=Math.min(t.end-1,v);t.followSequence=false;},{min:0,max:300*t.fps-1,step:1});
 const end=input('End','number',t.end,v=>{t.end=Math.max(t.start+1,v);t.followSequence=false;},{min:1,max:300*t.fps,step:1});
 controls=settings;
 const fps=document.createElement('select');fps.setAttribute('aria-label','Timeline frame rate');for(const rate of [24,30,60])fps.add(new Option(rate+' fps',rate));fps.value=t.fps;fps.onchange=()=>{const old=t.fps;t.fps=Number(fps.value);t.start=Math.round(t.start*t.fps/old);t.end=Math.round(t.end*t.fps/old);timelineSettings(runtime.settings);runtime.present();};const rateRow=document.createElement('label');rateRow.append('Frame rate',fps);settings.append(rateRow);
 const speed=input('Speed','number',runtime.settings.speed,v=>runtime.settings.speed=v,{min:.1,max:8,step:.1});speed.title='Playback speed multiplier';
 function checkbox(label,checked,action){const row=document.createElement('label');const field=document.createElement('input');field.type='checkbox';field.checked=checked;field.setAttribute('aria-label',label);field.onchange=()=>{action(field.checked);runtime.present();};row.append(field,label);controls.append(row);return field;}
 const loop=checkbox('Loop',t.loop,v=>{if(t.followSequence&&runtime.settings.preview?.source!=='preview'){runtime.settings.showcase??={};runtime.settings.showcase.loop=v;}else t.loop=v;});
 const follow=checkbox('Use showcase range',t.followSequence,v=>t.followSequence=v);
 const track=document.createElement('div');track.className='simulation-track';track.tabIndex=0;track.setAttribute('role','slider');track.setAttribute('aria-label','Simulation timeline');track.setAttribute('aria-orientation','horizontal');host.append(track);
 const context=document.createElement('div');context.className='simulation-context';host.insertBefore(context,track);
 const ruler=document.createElement('div');ruler.className='simulation-ruler';
 const lanes=document.createElement('div');lanes.className='simulation-markers';
 const head=document.createElement('div');head.className='simulation-playhead';const badge=document.createElement('span');head.append(badge);track.append(ruler,lanes,head);
 const status=document.createElement('div');status.className='simulation-status';status.dataset.studioStatus='';host.append(status);
 const legend=document.createElement('span');legend.className='simulation-legend';legend.textContent='│ Phases · ◆ Camera keys · ● Timed events · Drag to scrub · ← / → Step · Space Play / Pause';host.append(legend);
 let signature='',drag=null,pending=null,scrubRaf=null;
 function sync(){
  const r=range(),first=r.start*t.fps,last=r.end*t.fps,frame=at(),total=last-first||1;
  const custom=runtime.customPreview(),followed=t.followSequence&&runtime.settings.preview?.source!=='preview';
  const hasKeys=custom&&runtime.showcase().camera===KEYED_CAMERA&&keys().length>0;previousKey.hidden=nextKey.hidden=!hasKeys;
  if(document.activeElement!==time)time.value=Number(runtime.clock.time.toFixed(3));if(document.activeElement!==duration)duration.value=Number((r.end-r.start).toFixed(3));duration.disabled=followed||!!runtime.previewRange;duration.min=1/t.fps;fps.value=t.fps;
  follow.closest('label').hidden=!custom&&!followed;
  status.textContent=runtime.statusText();status.title=runtime.diagnosticText?.()||'';context.textContent=`${runtime.controlSummary?.()||'Simulation'} · ${runtime.previewRange?'Temporary export preview':followed?'Custom sequence interval':'Preview interval'} · ${t.fps} fps`;context.title=runtime.previewLabel?.()||'';
  const playing=runtime.clock.playing;if(play.dataset.playing!==String(playing)){play.innerHTML=transportIcon(playing?'pause':'play');play.dataset.playing=String(playing);}play.title=playing?'Pause simulation':'Play simulation';play.setAttribute('aria-label',play.title);play.setAttribute('aria-pressed',String(playing));
  if(document.activeElement!==current)current.value=frame;
  if(document.activeElement!==speed)speed.value=runtime.settings.speed;
  if(document.activeElement!==start)start.value=Math.round(first);
  if(document.activeElement!==end)end.value=Math.round(last);
  start.disabled=end.disabled=followed||!!runtime.previewRange;loop.disabled=follow.disabled=!!runtime.previewRange;
  current.max=end.max=300*t.fps;start.max=300*t.fps-1;loop.checked=r.loop;follow.checked=t.followSequence;
  track.setAttribute('aria-valuemin',String(Math.round(first)));track.setAttribute('aria-valuemax',String(Math.round(last)));track.setAttribute('aria-valuenow',String(Math.max(Math.round(first),Math.min(Math.round(last),frame))));track.setAttribute('aria-valuetext',`Frame ${frame}, ${runtime.clock.time.toFixed(2)} seconds`);
  head.style.left=Math.max(0,Math.min(100,(frame-first)/total*100))+'%';badge.textContent=custom?frame:runtime.clock.time.toFixed(1)+'s';head.hidden=frame<first||frame>last;
  const show=runtime.showcase()||{},automatic=show.sequence&&show.camera&&show.camera!=='manual'&&show.camera!==KEYED_CAMERA;
  const markers=[...(automatic?sequencePhases(show,runtime.effects.profile.kind).map(p=>({id:p.name,time:p.at*(show.duration||18),kind:'phase',active:true})):[]),...(show.keys||[]).map(k=>({...k,kind:'key',active:show.camera===KEYED_CAMERA})),...(show.events||[]).map(k=>({...k,kind:'event',active:show.camera===KEYED_CAMERA&&!!show.keys?.length}))];
  legend.textContent=(custom?(automatic?'│ Phases · ':'◆ Camera keys · ● Timed events · '):'')+'Drag to scrub · ← / → Step · Space Play / Pause';
  const next=JSON.stringify([custom,first,last,t.fps,track.clientWidth,markers,runtime.timelineSelection]);if(next===signature)return;signature=next;ruler.replaceChildren();lanes.replaceChildren();
  const unit=custom?1:t.fps,ideal=total/unit/Math.max(2,Math.floor(track.clientWidth/75)),power=10**Math.floor(Math.log10(ideal)),step=([1,2,5,10].find(n=>n*power>=ideal)||10)*power*unit;
  track.style.setProperty('--tick-spacing',`${step/total*100}%`);
  for(let f=Math.ceil(first/step)*step;f<=last+1e-6;f+=step){const tick=document.createElement('span');tick.style.left=(f-first)/total*100+'%';tick.textContent=custom?Math.round(f):Number((f/t.fps).toFixed(2))+'s';ruler.append(tick);}
  for(const marker of markers){const f=marker.time*t.fps;if(f<first||f>last)continue;const b=document.createElement('button');b.type='button';b.className='simulation-marker '+marker.kind;b.style.left=(f-first)/total*100+'%';b.textContent=marker.kind==='phase'?'│':marker.kind==='key'?'◆':'●';const selected=runtime.timelineSelection?.kind===marker.kind&&runtime.timelineSelection.id===marker.id;b.classList.toggle('selected',selected);b.classList.toggle('inactive',!marker.active);b.setAttribute('aria-pressed',String(selected));b.title=`${marker.kind==='phase'?marker.id+' phase':marker.kind==='key'?'Camera key':'Timed event'} at frame ${Math.round(f)} (${marker.time.toFixed(2)} s)${marker.active?'':' · inactive'}`;b.setAttribute('aria-label',b.title);b.onclick=e=>{e.stopPropagation();runtime.selectTimelineItem(marker.kind,marker.id);runtime.seek(marker.time);};lanes.append(b);}
 }
 const scrub=e=>{const rect=track.getBoundingClientRect(),r=range();seek(Math.round((r.start+Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))*(r.end-r.start))*t.fps));};
 track.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button'))return;e.preventDefault();runtime.pause();drag=e.pointerId;track.setPointerCapture(drag);track.focus();scrub(e);},{signal:events.signal});
 track.addEventListener('pointermove',e=>{if(e.pointerId!==drag)return;e.preventDefault();pending=e;if(scrubRaf===null)scrubRaf=requestAnimationFrame(()=>{scrubRaf=null;if(pending)scrub(pending);pending=null;});},{signal:events.signal});
 track.addEventListener('pointerup',e=>{if(e.pointerId!==drag)return;cancelAnimationFrame(scrubRaf);scrubRaf=null;pending=null;scrub(e);track.releasePointerCapture(drag);drag=null;},{signal:events.signal});
 track.addEventListener('lostpointercapture',()=>{drag=null;pending=null;cancelAnimationFrame(scrubRaf);scrubRaf=null;},{signal:events.signal});
 track.addEventListener('keydown',e=>{if(e.target!==track)return;let action;if(e.code==='Space')action=()=>runtime.clock.playing?runtime.pause():runtime.play();else if(e.key==='ArrowLeft'||e.key==='ArrowRight')action=()=>seek(at()+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:1));else if(e.key==='Home'||e.key==='End')action=()=>runtime.seek(e.key==='Home'?range().start:range().end);if(action){e.preventDefault();e.stopPropagation();action();}},{signal:events.signal});
 track.addEventListener('selectstart',e=>e.preventDefault(),{signal:events.signal});
 const unsubscribe=runtime.observe(sync),observer=new ResizeObserver(sync);observer.observe(track);runtime.present();
 return {draw:sync,sync,dispose(){toolbar.remove();timing.remove();gear.remove();settings.remove();events.abort();unsubscribe();observer.disconnect();cancelAnimationFrame(scrubRaf);}};
}
