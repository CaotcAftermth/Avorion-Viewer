import {CAMERA_PRESETS,CAMERA_LABELS,cameraPreset,cinematicCamera,defaultPresetCamera,showcaseAt} from './showcase.js';
import {presetAdjustment,capturePresetAdjustment} from './camera-adjustments.js';
import {withAuthoringEdit,rebuildAtPlayhead} from './authoring-ui.js';
import {enhanceNumericFields,numericEditing,cancelNumericEdit} from '../numeric-field.js';
import {beginPropertyEdit,endPropertyEdit,mountHistory,canMountHistory} from './mounts.js';
import {attachRestoreDefault} from '../restore-default.js';

export function mountCameraSettings(header,runtime,{view,size}){
 const button=document.createElement('button');button.type='button';button.textContent='Camera Settings';button.setAttribute('aria-label','Camera Settings');button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');header.append(button);
 let popup=null,stop=null,events=null,selected='overview',sync=()=>{};
 const active=()=>{const show=runtime.showcase();return cameraPreset(show.sequence&&show.camera!=='manual'&&show.camera!=='keyed'?showcaseAt(runtime.clock.time,show,runtime.effects.profile.kind).camera:show.camera);};
 const options=()=>({...runtime.showcase(),camera:selected,sequence:false});
 const config=()=>presetAdjustment(runtime.settings.cameraPresets?.[selected]);
 const edit=action=>withAuthoringEdit(runtime,()=>{action();rebuildAtPlayhead(runtime);});
 const write=value=>{runtime.settings.cameraPresets??={};runtime.settings.cameraPresets[selected]=value;};
 function close(){if(popup?.contains(document.activeElement)&&numericEditing())cancelNumericEdit();events?.abort();events=null;stop?.();stop=null;popup?.remove();popup=null;button.setAttribute('aria-expanded','false');sync=()=>{};}
 function open(){
  if(popup){close();return;}
  selected=CAMERA_PRESETS.includes(active())&&active()!=='manual'?active():selected;
  popup=document.createElement('div');popup.className='turret-camera-settings property-content';popup.setAttribute('popover','manual');popup.setAttribute('role','dialog');popup.setAttribute('aria-label','Camera Settings');
  const title=document.createElement('h3');title.textContent='Camera Settings';popup.append(title);
  const fields=[],actions=document.createElement('div');actions.className='camera-settings-actions';
  function action(parent,label,run){const b=document.createElement('button');b.type='button';b.className='setting-button';b.textContent=label;b.onclick=run;parent.append(b);return b;}
  const undo=action(actions,'Undo',()=>{mountHistory(runtime.scene);runtime.present();}),redo=action(actions,'Redo',()=>{mountHistory(runtime.scene,true);runtime.present();});popup.append(actions);
  function field(parent,label,type,value,change,entries=[],limits={}){
   const row=document.createElement('label'),name=document.createElement('span');row.className='field-row';name.textContent=label;const input=document.createElement(type==='select'?'select':'input');
   if(type==='select')for(const [id,text] of entries)input.add(new Option(text,id));else input.type=type;
   Object.assign(input,limits);input.value=value;input.setAttribute('aria-label',label);input.onchange=()=>{if(type==='number'&&(!input.value||!input.checkValidity()))return;change(type==='number'?input.valueAsNumber:input.value);};row.append(name,input);parent.append(row);return input;
  }
  const choose=field(popup,'Edit preset','select',selected,value=>{selected=value;sync();},CAMERA_PRESETS.filter(id=>id!=='manual').map(id=>[id,CAMERA_LABELS[id]]));
  const note=document.createElement('p');note.className='panel-note';popup.append(note);
  action(popup,'Preview preset',()=>withAuthoringEdit(runtime,()=>{const at=runtime.clock.time,playing=runtime.clock.playing;if(runtime.customPreview())runtime.choosePreviewSource('preview');runtime.setPreviewCamera(selected);runtime.seek(at);if(playing)runtime.play();}));
  const withDefault=(input,fallback,read,restore)=>{attachRestoreDefault(input,{defaultValue:fallback,read,events:['change'],...(restore?{restore}:{}),parent:input.closest('label')});return input;};
  const attachment=field(popup,'Attach camera to','select',config().attachment,value=>edit(()=>{
   const opt=options(),camera=cinematicCamera(selected,runtime.clock.time,runtime.asset,runtime,opt),base=defaultPresetCamera(selected,runtime.clock.time,runtime.asset,runtime,opt,value);
   write(capturePresetAdjustment(base.camera,camera,size(),runtime.asset,runtime,base.reference,selected,{attachment:value}));
  }),[['preset','Preset behavior'],['base','Base position'],['body','Body position'],['barrel','Barrel position']]);
  withDefault(attachment,'preset',()=>config().attachment);
  function section(label,open){const details=document.createElement('details'),summary=document.createElement('summary');details.open=open;summary.textContent=label;details.append(summary);popup.append(details);return details;}
  const position=section('Position offsets',true),rotation=section('Rotation offsets',false),lens=section('Lens & distance',false);
  for(const [key,labels,parent,step] of [['position',['Position X','Position Y','Position Z'],position,.01],['rotation',['Camera yaw offset','Camera pitch offset'],rotation,.1]])for(const [index,label] of labels.entries()){
   const input=field(parent,label,'number',config()[key][index],value=>edit(()=>{const cfg=config();cfg[key][index]=value;write(cfg);}),[],{step:'any'});input.dataset.sensitivity=step;fields.push([input,()=>config()[key][index]]);withDefault(input,0,()=>config()[key][index]);
  }
  const fov=field(lens,'Preset field of view','number',config().fov??options().fov??45,value=>edit(()=>write({...config(),fov:value})),[],{min:5,max:175,step:'any'});fov.dataset.sensitivity='.1';fields.push([fov,()=>config().fov??options().fov??45]);withDefault(fov,()=>options().fov??45,()=>config().fov??options().fov??45,()=>edit(()=>{const cfg=config();delete cfg.fov;write(cfg);}));
  const distance=field(lens,'Preset distance scale','number',config().distanceScale,value=>edit(()=>write({...config(),distanceScale:value})),[],{min:.1,max:10,step:'any'});distance.dataset.sensitivity='.01';fields.push([distance,()=>config().distanceScale]);withDefault(distance,1,()=>config().distanceScale);
  for(const [index,label] of ['Frame shift X (%)','Frame shift Y (%)'].entries()){const input=field(lens,label,'number',config().frameShift[index]*100,value=>edit(()=>{const cfg=config();cfg.frameShift[index]=value/100;write(cfg);}),[],{min:-100,max:100,step:'any'});input.dataset.sensitivity='.1';fields.push([input,()=>config().frameShift[index]*100]);withDefault(input,0,()=>config().frameShift[index]*100);}
  const help=document.createElement('p');help.className='panel-note';help.textContent='Attachments follow component position without inheriting its rotation. Offsets use world X/Y/Z axes; the horizon stays level. Settings are shared across turrets and saved automatically. Playback and export use the same settings. Keyframed cameras stay independent.';popup.append(help);
  const capture=action(popup,'Use current view',()=>edit(()=>{const cfg=config(),base=defaultPresetCamera(selected,runtime.clock.time,runtime.asset,runtime,options(),cfg.attachment);write(capturePresetAdjustment(base.camera,view,size(),runtime.asset,runtime,base.reference,selected,cfg));if(!runtime.customPreview())runtime.setPreviewCamera(selected);}));
  action(popup,'Reset this preset',()=>edit(()=>{if(runtime.settings.cameraPresets)delete runtime.settings.cameraPresets[selected];}));
  sync=()=>{if(!popup)return;if(document.activeElement!==choose)choose.value=selected;const cfg=config();if(document.activeElement!==attachment)attachment.value=cfg.attachment;undo.disabled=!canMountHistory(runtime.scene);redo.disabled=!canMountHistory(runtime.scene,true);capture.disabled=view.projection!=='perspective';capture.title=capture.disabled?'Switch the viewport to Perspective to capture it.':'Save this perspective view to the selected preset.';note.textContent=`Editing ${CAMERA_LABELS[selected]} · Active: ${CAMERA_LABELS[active()]||'Camera keyframes'}${runtime.customPreview()?' · Custom sequence':''}`;if(!numericEditing())for(const [input,value] of fields)if(document.activeElement!==input)input.value=Number(value().toFixed(4));};
  popup.addEventListener('property-history',e=>{e.stopPropagation();mountHistory(runtime.scene,e.detail.redo);runtime.present();});
  popup.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&!numericEditing()){e.preventDefault();close();button.focus();}});
  popup.addEventListener('toggle',e=>{if(e.newState==='closed'&&e.target===popup)close();});
  events=new AbortController();document.addEventListener('pointerdown',e=>{if(popup&&!popup.contains(e.target)&&!button.contains(e.target))close();},{signal:events.signal});window.addEventListener('resize',close,{signal:events.signal});
  document.body.append(popup);popup.showPopover();button.setAttribute('aria-expanded','true');
  const b=button.getBoundingClientRect();popup.style.maxHeight=Math.max(100,innerHeight-b.bottom-10)+'px';popup.style.left=Math.max(6,Math.min(innerWidth-popup.offsetWidth-6,b.left))+'px';popup.style.top=Math.max(6,Math.min(innerHeight-popup.offsetHeight-6,b.bottom+4))+'px';
  enhanceNumericFields(popup,{typingOnClick:true,begin:()=>beginPropertyEdit(runtime.scene,runtime.asset,{runtime,view}),end:(cancel,changed)=>endPropertyEdit(runtime.scene,cancel,changed),refresh:()=>runtime.present()});
  stop=runtime.observe(sync);sync();
 }
 button.onclick=open;
 return {draw:()=>sync(),dispose(){close();button.remove();}};
}
