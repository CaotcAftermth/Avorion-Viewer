import {previewCameraOptions} from './preview.js';
import {attachRestoreDefault} from '../restore-default.js';
// Factory showcase settings (previewCameraOptions and the viewer presentation).
const SHOWCASE_DEFAULTS={'Lock preset camera':false,'Overview angle':'elevated','Push-in motion':false,'Orbit start angle':40,'Orbit rotation (degrees)':360,
 'Camera field of view':45,'Camera distance scale':1,'Sequence duration (seconds)':18,'Background':'viewer','Showcase background':'viewer','Background color':'#202020','Lighting':'existing','Showcase lighting':'existing'};
import {regroupProperties,propertyPanel,propertyAction,propertyNote} from '../property-ui.js';
import {CAMERA_PRESETS,CAMERA_LABELS,normalizeShowcaseCameras} from './showcase.js';
import {KEYED_CAMERA,sequenceDuration} from './camera-keys.js';
import {mountSequencePhases} from './sequence-phases-ui.js';
import {rebuildAtPlayhead,withAuthoringEdit} from './authoring-ui.js';
import {mountCameraKeys} from './camera-keys-ui.js';
import {mountCalibration} from './comparison.js';
const download=(blob,name)=>{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
export function mountShowcase(host,runtime,category=null){
 if(category!=='showcase')return mountShowcaseControls(host,runtime,category);
 let owned=[],stopDetails=()=>{},previous=null,rendering=false;
 function render(){
  const custom=runtime.customPreview();if(custom===previous||rendering)return;previous=custom;rendering=true;
  stopDetails();owned.forEach(node=>node.remove());const existing=new Set(host.children);
  const source=propertyPanel(host,custom?'Custom sequence':'Preview',true);
  propertyNote(source,custom?'This sequence controls the camera and any scheduled behavior. Your ordinary preview and authored sequence are kept separately.':'Play and scrub below. Camera choices change the view; behavior stays controlled in Turret Studio.');
  propertyAction(source,custom?'Use simple preview':'Customize sequence…',()=>withAuthoringEdit(runtime,()=>runtime.choosePreviewSource(custom?'preview':'sequence')));
  stopDetails=custom?mountShowcaseControls(host,runtime,'showcase'):mountPreviewCamera(host,runtime);
  owned=[...host.children].filter(node=>!existing.has(node));rendering=false;
 }
 const stop=runtime.observe(render);render();return()=>{stop();stopDetails();};
}
function mountPreviewCamera(host,runtime){
 const s=runtime.settings;s.showcase??={};s.preview??={};const show=normalizeShowcaseCameras(s.showcase);s.preview.cameraOptions??=previewCameraOptions(show);const options=s.preview.cameraOptions,camera=propertyPanel(host,'Camera',true),appearance=propertyPanel(host,'Presentation',true),stops=[];
 function field(parent,label,type,value,action,options=[],limits={}){
  const row=document.createElement('label');row.className='field-row';const input=document.createElement(type==='select'?'select':'input');
  if(type==='select')for(const [id,name] of options)input.add(new Option(name,id));else input.type=type;
  Object.assign(input,limits);input.setAttribute('aria-label',label);if(type==='checkbox')input.checked=!!value;else input.value=value;
  input.onchange=()=>{if(type==='number'&&(!input.value||!input.checkValidity()))return;withAuthoringEdit(runtime,()=>{action(type==='checkbox'?input.checked:type==='number'?input.valueAsNumber:input.value);runtime.present();});};
  row.append(label,input);
  if(Object.hasOwn(SHOWCASE_DEFAULTS,label))attachRestoreDefault(input,{label,defaultValue:SHOWCASE_DEFAULTS[label],events:['change'],parent:row});
  parent.append(row);return input;
 }
 const chosen=field(camera,'Camera','select',runtime.showcase().camera,v=>runtime.setPreviewCamera(v),CAMERA_PRESETS.map(id=>[id,CAMERA_LABELS[id]]));
 const lock=field(camera,'Lock preset camera','checkbox',!!s.lockPresetCamera,v=>s.lockPresetCamera=v);
 const lockHelp=propertyNote(camera,'');
 const feedback=propertyNote(camera,'');
 const fine=propertyPanel(host,'Camera adjustments',false);
 const angle=field(fine,'Overview angle','select',options.angle||'elevated',v=>options.angle=v,[['elevated','Elevated'],['low','Low angle']]);
 const push=field(fine,'Push-in motion','checkbox',options.pushIn,v=>{options.pushIn=v;rebuildAtPlayhead(runtime);});
 const orbitStart=field(fine,'Orbit start angle','number',options.orbitStart??40,v=>{options.orbitStart=v;rebuildAtPlayhead(runtime);},[],{step:'any'});
 const orbitSweep=field(fine,'Orbit rotation (degrees)','number',options.orbitSweep??360,v=>{options.orbitSweep=v;rebuildAtPlayhead(runtime);},[],{step:'any'});
 propertyNote(camera,'Preset position, attachment, lens and distance are in Camera Settings in the viewport header.');
 const background=field(appearance,'Background','select',show.background||'viewer',v=>show.background=v,[['viewer','Viewport background'],['dark','Dark'],['neutral','Neutral'],['solid','Solid color']]);
 const color=field(appearance,'Background color','color',show.color||'#202020',v=>show.color=v);
 field(appearance,'Lighting','select',show.lighting||'existing',v=>show.lighting=v,[['existing','Viewport lighting'],['neutral','Neutral'],['contrast','Contrast'],['cinematic','Cinematic']]);
 const sync=()=>{const active=runtime.showcase().camera;chosen.value=active;lock.checked=!!s.lockPresetCamera;lock.disabled=active==='manual';lockHelp.textContent=active==='manual'?'FreeCam stays under your control. Preset camera locking applies when a preset is selected.':'Lock prevents mouse navigation from replacing the preset camera. Object selection stays available.';feedback.textContent=active==='manual'?'Use the viewport’s orbit, pan and zoom controls. Playback continues while you move; exports use this view.':runtime.cameraStatus||'';fine.hidden=active==='manual';fine.dataset.contextHidden=String(fine.hidden);angle.closest('label').hidden=active!=='overview';push.closest('label').hidden=!['overview','orbit','barrel-detail'].includes(active);for(const input of [orbitStart,orbitSweep])input.closest('label').hidden=active!=='orbit';color.closest('label').hidden=show.background!=='solid';background.value=show.background||'viewer';};
 stops.push(runtime.observe(sync));sync();return()=>stops.forEach(stop=>stop());
}
function mountShowcaseControls(host,runtime,category=null){const s=runtime.settings;s.showcase??={};for(const [key,value] of Object.entries({camera:'manual',duration:18,sequence:false,loop:false,background:'viewer',lighting:'existing',fov:45,distance:1}))s.showcase[key]??=value;const show=normalizeShowcaseCameras(s.showcase);
 let keysPanel,phaseController,closeExport,closeCalibration,stopCameraFeedback;
 const button=(parent,name,action)=>{const b=document.createElement('button');b.className='setting-button';b.textContent=name;b.onclick=()=>withAuthoringEdit(runtime,action);parent.append(b);return b;};
 const status=document.createElement('p');status.className='panel-note';status.setAttribute('role','status');
 const d=document.createElement('details');d.className='panel';d.open=true;d.innerHTML='<summary>Showcase and timeline</summary>';host.append(d);
 const field=(parent,label,type,value,change,options)=>{const row=document.createElement('label');row.className='field-row';row.append(label);const input=document.createElement(type==='select'?'select':'input');if(type==='select')for(const v of options)input.add(new Option(v===KEYED_CAMERA?'camera keys':CAMERA_LABELS[v]||v.replaceAll('-',' '),v));else input.type=type;input.setAttribute('aria-label',label);if(type==='number'){const limits={'Sequence duration (seconds)':[1,60,'any'],'Camera field of view':[15,90,'any'],'Camera distance scale':[1,5,'any'],'Export width':[16,4096,1],'Export height':[16,4096,1],'Export duration':[Number.MIN_VALUE,60,'any'],'Export start time':[0,300,'any']};const range=limits[label]||(label.endsWith('start fraction')?[0,1-Number.EPSILON,'any']:null);if(range)[input.min,input.max,input.step]=range;else if(label.endsWith('starts at (seconds)')){input.min=0;input.max=show.duration-1/120;input.step='any';}else input.step='any';input.dataset.sensitivity=/width|height/.test(label)?'1':label==='Camera field of view'?'0.1':'0.01';const defaults={'Sequence duration (seconds)':18,'Camera field of view':45,'Camera distance scale':1,'Export width':640,'Export height':360,'Export duration':2,'Export start time':0};if(label in defaults)input.dataset.default=defaults[label];}if(type==='checkbox')input.checked=value;else input.value=value;input.onchange=()=>withAuthoringEdit(runtime,()=>change(type==='checkbox'?input.checked:type==='number'?+input.value:input.value));row.append(input);parent.append(row);return input;};
 if(!category||category==='showcase'){
 const movement=()=>show.camera===KEYED_CAMERA?'keys':show.camera==='manual'?(runtime.customPreview()?'keys':'manual'):show.sequence?'sequence':'preset';
 const mode=field(d,'Showcase mode','select',movement(),v=>{if(v==='keys'&&!show.keys?.length){mode.value=movement();status.textContent='Add a key below to begin a camera path.';return;}show.sequence=v==='sequence';const camera=v==='manual'?'manual':v==='keys'?KEYED_CAMERA:(show.presetCamera&&show.presetCamera!=='manual'?show.presetCamera:'orbit');runtime.setCamera(camera);runtime.restart();refreshCamera();},runtime.customPreview()?['sequence','keys']:['manual','preset','sequence','keys']);
 const names={manual:CAMERA_LABELS.manual,preset:'Single camera preset',sequence:'Automatic showcase',keys:'Camera keyframes'};for(const option of mode.options)option.textContent=names[option.value];
 const lock=field(d,'Lock preset camera','checkbox',!!s.lockPresetCamera,v=>{s.lockPresetCamera=v;runtime.present();});
 const cameraSelect=field(d,'Camera preset','select',show.camera,v=>{show.presetCamera=v;runtime.setCamera(v);refreshCamera();},CAMERA_PRESETS.filter(v=>v!=='manual'));
 const angle=field(d,'Overview angle','select',show.angle||'elevated',v=>{show.angle=v;runtime.present();},['elevated','low']);
 for(const option of angle.options)option.textContent=option.value==='low'?'Low angle':'Elevated';
 const push=field(d,'Push-in motion','checkbox',!!show.pushIn,v=>{show.pushIn=v;rebuildAtPlayhead(runtime);});
 const orbitStart=field(d,'Orbit start angle','number',show.orbitStart??40,v=>{show.orbitStart=v;rebuildAtPlayhead(runtime);});
 const orbitSweep=field(d,'Orbit rotation (degrees)','number',show.orbitSweep??360,v=>{show.orbitSweep=v;rebuildAtPlayhead(runtime);});
 const cameraFeedback=document.createElement('p');cameraFeedback.className='panel-note';cameraFeedback.dataset.cameraFeedback='';d.append(cameraFeedback);stopCameraFeedback=runtime.observe(()=>{cameraFeedback.textContent=runtime.cameraStatus||'';lock.checked=!!s.lockPresetCamera;});
 const duration=field(d,'Sequence duration (seconds)','number',show.duration,v=>{if(v>=1&&v<=60){show.duration=v;rebuildAtPlayhead(runtime);phaseController?.render();}});
 const fov=field(d,'Camera field of view','number',show.fov,v=>{if(v>=15&&v<=90){show.fov=v;runtime.present();}});
 const distance=field(d,'Camera distance scale','number',show.distance,v=>{if(v>=1&&v<=5){show.distance=v;runtime.present();}});
 function refreshCamera(){const active=movement();mode.value=active;cameraSelect.value=show.camera;cameraSelect.closest('label').hidden=active!=='preset';duration.closest('label').hidden=active!=='sequence';for(const input of [fov,distance])input.closest('label').hidden=!['preset','sequence'].includes(active);phases.hidden=active!=='sequence';if(phasePanel){phasePanel.hidden=active!=='sequence';phasePanel.dataset.contextHidden=String(active!=='sequence');}angle.closest('label').hidden=active!=='preset'||show.camera!=='overview';push.closest('label').hidden=active!=='preset'||!['overview','orbit','barrel-detail'].includes(show.camera);for(const input of [orbitStart,orbitSweep])input.closest('label').hidden=active!=='preset'||show.camera!=='orbit';runtime.present();}
 let phasePanel;
 field(d,'Showcase background','select',show.background,v=>{show.background=v;runtime.present();},['viewer','dark','neutral','solid']);const color=field(d,'Background color','color',show.color||'#202020',v=>{show.color=v;runtime.present();});const background=d.querySelector('[aria-label="Showcase background"]');const refreshBackground=()=>color.closest('label').hidden=show.background!=='solid';background.addEventListener('change',refreshBackground);refreshBackground();field(d,'Showcase lighting','select',show.lighting,v=>{show.lighting=v;runtime.present();},['existing','neutral','contrast','cinematic']);
 const phases=document.createElement('div');phaseController=mountSequencePhases(phases,runtime);
 keysPanel=mountCameraKeys(d,runtime,{onModeChange:()=>refreshCamera()});
 if(!category){
 const timeline=field(d,'Seek time (seconds)','number',0,v=>{try{runtime.seek(v);}catch(e){status.textContent=e.message;}});timeline.dataset.studioTime='';timeline.value=runtime.clock.time;timeline.step=1/30;timeline.min=0;timeline.max=300;button(d,'Step backward',()=>runtime.seek(Math.max(0,runtime.clock.time-1/30)));button(d,'Step forward',()=>runtime.seek(Math.min(300,runtime.clock.time+1/30)));
 status.dataset.studioStatus='';d.append(status);
 for(const label of ['Play / Resume','Pause','Restart'])propertyAction(d,label,label==='Play / Resume'?runtime.play:label==='Pause'?runtime.pause:runtime.restart);
 }else{status.textContent='Preview your camera setup, then play and scrub in the Simulation Editor. Loop and speed are in its Settings menu.';d.append(status);button(d,'Preview showcase',()=>{if(runtime.settings.timeline)runtime.settings.timeline.followSequence=show.camera!=='manual';runtime.restart();runtime.play();});}
 regroupProperties(d,host,[
 ['Camera & Sequence',true,(label,node)=>node===cameraFeedback||['Lock preset camera','Showcase mode','Sequence duration (seconds)','Camera preset','Camera field of view','Camera distance scale','Overview angle','Push-in motion','Orbit start angle','Orbit rotation (degrees)'].includes(label)],
 ['Presentation',true,label=>['Showcase background','Background color','Showcase lighting'].includes(label)],
 [category?'Timeline & Camera Keys':'Timeline Playback',true,()=>true]
 ]);
 phasePanel=phaseController.panel;host.append(phasePanel);
 // Keyframes and events retain their own controllers and subscriptions.
 const keys=host.querySelector('.camera-keys');if(keys){host.append(keys);const events=host.querySelector('[data-timed-events]');if(events)host.append(events);}
 const playbackNote=[...host.children].find(p=>p.querySelector(':scope>summary')?.textContent==='Timeline & Camera Keys');if(playbackNote){playbackNote.querySelector(':scope>summary').remove();const cameraPanel=[...host.children].find(p=>p.querySelector(':scope>summary')?.textContent==='Camera & Sequence');cameraPanel.append(...playbackNote.children);playbackNote.remove();}refreshCamera();
 }else d.remove();
 if(!category||category==='export'){
 const panel=propertyPanel(host,'Export Turret',true);const summary=propertyNote(panel,'');const sync=()=>summary.textContent=runtime.previewLabel()+' · '+runtime.clock.time.toFixed(2)+' s';const stop=runtime.observe(sync);sync();propertyNote(panel,'Export models, images, blueprints, animations or resized Avorion XML using the shared exporter.');propertyAction(panel,'Export Turret…',()=>runtime.openExport());closeExport=stop;
 }
 if(!category||category==='calibration')closeCalibration=mountCalibration(host,runtime,download);
 if(!runtime.propertyCleanups){runtime.propertyCleanups=new Set();const previous=runtime.cleanup;runtime.cleanup=()=>{for(const cleanup of [...runtime.propertyCleanups])cleanup();previous?.();};}
 let disposed=false;const cleanup=()=>{if(disposed)return;disposed=true;stopCameraFeedback?.();closeExport?.();phaseController?.dispose();keysPanel?.dispose();closeCalibration?.();runtime.propertyCleanups.delete(cleanup);};runtime.propertyCleanups.add(cleanup);return cleanup;
}
