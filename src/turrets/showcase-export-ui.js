import {mountTurretXmlExport} from './xml-export-ui.js';
import {attachRestoreDefault} from '../restore-default.js';
// Factory animation-export settings (runtime.exportConfig defaults).
const EXPORT_DEFAULTS={'Include target marker':'preview','Effects quality':'standard','Loop GIF':true,'Download settings JSON':false};
import {propertyPanel,propertyNote} from '../property-ui.js';
import {sequenceDuration} from './camera-keys.js';
import {validateShowcaseExport,exportShowcase} from './showcase-export.js';

export function showcaseExportOptions(runtime,config){
 const fps=config.frameRate||runtime.settings.timeline?.fps||config.fps||30,speed=runtime.settings.speed??1;
 if(config.format==='png')return {...config,start:runtime.clock.time,duration:1/fps,fps,speed:1};
 if(config.rangeSource==='custom')return {...config,fps:config.frameRate||config.fps,speed};
 const range=config.rangeSource==='showcase'?{start:0,end:sequenceDuration(runtime.settings.showcase)}:runtime.playbackRange?.()||{start:0,end:sequenceDuration(runtime.settings.showcase)};
 return {...config,start:range.start,duration:range.end-range.start,fps,speed};
}

export function mountShowcaseExport(host,runtime,download,{includeXml=true,animationOnly=false}={}){
 const stopXmlExport=includeXml?mountTurretXmlExport(host,runtime,download):()=>{};
 const config=runtime.exportConfig??={format:'webm',width:1280,height:720,fps:30,duration:2,start:0,transparent:false,quality:runtime.settings.quality||'standard',loop:true};
 if(animationOnly&&config.format==='png'){config.format='webm';config.transparent=false;}runtime.settings.export=config;config.rangeSource??='simulation';
 let controller=null,disposed=false,frameUrl=null,frameSignature=null;
 let controlsHost=host,previewHost=null;
 if(animationOnly){const body=document.createElement('div');body.className='animation-export-body';controlsHost=document.createElement('div');controlsHost.className='animation-export-controls';previewHost=document.createElement('aside');previewHost.className='animation-export-preview';const heading=document.createElement('h3');heading.textContent='Output preview';const help=document.createElement('p');help.textContent='Preview the first frame of the selected export range.';previewHost.append(heading,help);body.append(controlsHost,previewHost);host.append(body);}
 const output=propertyPanel(controlsHost,'Output',true),timing=propertyPanel(controlsHost,'Export Range',true),rendering=propertyPanel(controlsHost,'Appearance',false),advanced=propertyPanel(controlsHost,'Advanced export settings',false);
 const note=propertyNote(output,''),summary=propertyNote(timing,'');summary.classList.add('showcase-export-summary');summary.setAttribute('aria-live','polite');
 const controls=[];
 function field(parent,label,type,value,action,options=[],limits={}){
  const row=document.createElement('label');row.className='field-row';row.append(label);
  const input=document.createElement(type==='select'?'select':'input');if(type==='select')for(const [id,name] of options)input.add(new Option(name,id));else input.type=type;
  Object.assign(input,limits);input.setAttribute('aria-label',label);if(type==='checkbox')input.checked=!!value;else input.value=value;
  input.onchange=()=>{if(type==='number'&&(!input.value||!input.checkValidity())){refresh();return;}action(type==='checkbox'?input.checked:type==='number'?input.valueAsNumber:input.value);refresh();};row.append(input);if(Object.hasOwn(EXPORT_DEFAULTS,label))attachRestoreDefault(input,{label,defaultValue:EXPORT_DEFAULTS[label],events:['change'],parent:row});parent.append(row);controls.push(input);return input;
 }
 const inputs={};
 const kind=field(output,'Export','select',config.format==='png'?'image':'video',v=>{config.format=v==='image'?'png':'webm';if(v==='video')config.transparent=false;syncInputs();},animationOnly?[['video','Video · preview interval']]:[['image','Image · current frame'],['video','Video · preview interval']]);
 if(animationOnly)kind.closest('label').hidden=true;
 const sizes={preview:[1280,720],showcase:[1920,1080],still:[3840,2160]};
 const inferredPreset=Object.entries(sizes).find(([,size])=>size[0]===config.width&&size[1]===config.height)?.[0]||'custom';
 const preset=field(output,'Resolution','select',inferredPreset,v=>{if(v==='custom'){if(!animationOnly)advanced.open=true;return;}[config.width,config.height]=sizes[v];syncInputs();},[['preview','720p'],['showcase','1080p'],['still','4K'],['custom','Custom dimensions…']]);
 inputs.format=field(animationOnly?output:advanced,'Export format','select',config.format,v=>{config.format=v;if(v==='webm')config.transparent=false;syncInputs();},[['webm','WebM video'],['gif','Animated GIF'],['sequence','PNG image sequence (.zip)'],...(!animationOnly?[['png','PNG still · current frame']]:[])]);
 for(const [key,label] of [['width','Export width'],['height','Export height']])inputs[key]=field(animationOnly?output:advanced,label,'number',config[key],v=>{config[key]=v;preset.value='custom';},[],{min:16,max:4096,step:1});
 if(animationOnly)output.insertBefore(inputs.format.closest('label'),preset.closest('label'));
 const source=field(animationOnly?timing:advanced,'Range source','select',config.rangeSource,v=>{if(v==='custom'){const options=showcaseExportOptions(runtime,config);Object.assign(config,{start:options.start,duration:options.duration,fps:options.fps});syncInputs();}config.rangeSource=v;},[['simulation','Simulation Editor · live range'],['showcase','Full showcase sequence'],['custom','Custom seconds']]);
 const rangeNote=propertyNote(timing,'Uses the interval and speed shown in the Simulation Editor. Change them there to change your video.');
 for(const [key,label,limits] of [['start','Export start time',{min:0,max:300,step:'any'}],['duration','Export duration',{min:1/60,max:300,step:'any'}]])inputs[key]=field(animationOnly?timing:advanced,label,'number',config[key],v=>config[key]=v,[],limits);
 inputs.fps=field(animationOnly?output:advanced,'Export FPS','select',config.frameRate||'interval',v=>{if(v==='interval')delete config.frameRate;else config.frameRate=Number(v);},[['interval','Match interval'],...[24,30,60].map(v=>[v,v+' fps'])]);
 const preview=button(advanced,'Preview export range',()=>{try{const o=showcaseExportOptions(runtime,config);validateShowcaseExport(o);if(o.format==='png')runtime.seek(o.start);else runtime.preview({start:o.start,end:o.start+o.duration});status.textContent='Previewing in the Simulation Editor.';}catch(e){status.textContent=e.message;}});
 inputs.transparent=field(animationOnly?rendering:output,'Transparent background','checkbox',config.transparent,v=>config.transparent=v);
 const target=field(rendering,'Include target marker','select',config.targetVisible===undefined?'preview':String(config.targetVisible),v=>{if(v==='preview')delete config.targetVisible;else config.targetVisible=v==='true';},[['preview','Same as preview'],['true','Include'],['false','Hide']]);
 if(!animationOnly)for(const [key,label] of [['axes','Include rotation axes'],['muzzles','Include muzzle positions'],['attachment','Include attachment point']])field(rendering,label,'checkbox',!!config.guides?.[key],value=>{config.guides={...config.guides,[key]:value};});
 propertyNote(rendering,'Export guides are independent of viewport guide visibility.');
 const quality=field(advanced,'Effects quality','select',config.quality,v=>config.quality=v,[['standard','Standard'],['low','Low']]);
 const gif=field(advanced,'Loop GIF','checkbox',config.loop,v=>config.loop=v);
 const metadata=field(advanced,'Download settings JSON','checkbox',config.metadata,v=>config.metadata=v);
 propertyNote(advanced,'Export uses the selected camera path, visible components, background and lighting. Playback speed changes the exported video duration. Only the selected turret guides are included; other editor overlays are excluded. Animation exports are silent and limited to 60 seconds.');
 const outputFrame=document.createElement('figure');outputFrame.className='showcase-output-frame';outputFrame.hidden=true;const frameImage=document.createElement('img');frameImage.alt=animationOnly?'First exported animation frame':'Output preview at the current playhead';const frameCaption=document.createElement('figcaption');outputFrame.append(frameImage,frameCaption);(previewHost||output).append(outputFrame);
 const outputPreview=button(previewHost||output,'Preview output frame',async()=>{
  if(controller)return;controller=new AbortController();refresh();status.textContent='Rendering output preview…';
  try{const o=showcaseExportOptions(runtime,config),previewTime=animationOnly?o.start:runtime.clock.time,result=await exportShowcase(runtime,{...o,format:'png',start:previewTime,duration:1/o.fps,speed:1},{signal:controller.signal});if(disposed)return;if(frameUrl)URL.revokeObjectURL(frameUrl);frameUrl=URL.createObjectURL(result.blob);frameImage.src=frameUrl;frameCaption.textContent=`${o.width} × ${o.height} · ${previewTime.toFixed(2)} s`;frameSignature=outputSignature();outputFrame.hidden=false;status.textContent=animationOnly?'Output preview ready.':'Output preview ready. Only the selected turret guides are included; other editor overlays are excluded.';}
  catch(e){if(!disposed)status.textContent=e.name==='AbortError'?'Preview cancelled.':e.message;}
  finally{controller=null;if(!disposed)refresh();}
 });
 const outputSignature=()=>JSON.stringify([config,runtime.clock.time,runtime.showcase?.(),runtime.settings,runtime.asset.editorPose,runtime.scene.appearanceRevision,runtime.scene.revision,runtime.context?.().view,[...(runtime.scene.hiddenIds||[])]]);
 const footer=document.createElement('div');footer.className='showcase-export-footer';host.append(footer);
 const progress=document.createElement('progress');progress.max=1;progress.value=0;progress.hidden=true;progress.setAttribute('aria-label','Showcase export progress');footer.append(progress);
 const status=propertyNote(footer,'');status.setAttribute('role','status');
 const start=button(footer,'Export animation',async()=>{
  if(controller)return;let options;try{options=showcaseExportOptions(runtime,config);validateShowcaseExport(options);}catch(e){status.textContent=e.message;return;}
  controller=new AbortController();refresh();progress.hidden=false;progress.value=0;status.textContent='Preparing export…';
  try{const result=await exportShowcase(runtime,options,{signal:controller.signal,onProgress:(v,message)=>{if(!disposed){progress.value=v;status.textContent=message;}}});if(!disposed){download(result.blob,result.name);if(config.metadata)download(new Blob([JSON.stringify(result.metadata,null,2)],{type:'application/json'}),'showcase-metadata.json');progress.value=1;status.textContent='Export complete.';}}
  catch(e){if(!disposed)status.textContent=e.name==='AbortError'?'Export cancelled.':e.message;}
  finally{controller=null;if(!disposed){progress.hidden=true;refresh();}}
 });
 const cancel=button(footer,'Cancel export',()=>controller?.abort());
 function button(parent,text,action){const b=document.createElement('button');b.type='button';b.className='setting-button';b.textContent=text;b.onclick=action;parent.append(b);return b;}
 function syncInputs(){for(const [key,input] of Object.entries(inputs)){if(key==='fps'){input.value=config.frameRate||'interval';continue;}if(key in config){if(input.type==='checkbox')input.checked=!!config[key];else input.value=config[key];}}}
 function refresh(){
  if(disposed)return;const still=config.format==='png',custom=config.rangeSource==='custom';kind.value=still?'image':'video';
  if(animationOnly)for(const key of ['width','height'])inputs[key].closest('label').hidden=preset.value!=='custom';
  note.textContent=({webm:'Video for sharing. Transparency is unavailable; use PNG for a transparent background.',gif:'Short, compact previews. Up to 1280 px per side; limited colors and transparency.',sequence:'A ZIP of PNG frames with full transparency support.',png:'One image at the current Simulation Editor playhead.'})[config.format];
  timing.querySelector(':scope>summary').textContent=animationOnly?'Timing':still?'Current Frame':'Export Range';preview.hidden=still||!custom;source.closest('label').hidden=still;rangeNote.hidden=still;inputs.fps.closest('label').hidden=still;for(const key of ['start','duration'])inputs[key].closest('label').hidden=still||!custom;
  inputs.transparent.closest('label').hidden=config.format==='webm';gif.closest('label').hidden=config.format!=='gif';
  for(const input of controls)input.disabled=!!controller;cancel.disabled=!controller;cancel.hidden=!controller;preview.disabled=outputPreview.disabled=!!controller;start.disabled=!!controller;start.textContent=({png:'Export image',webm:'Export video',gif:'Export GIF',sequence:'Export PNG sequence'})[config.format];if(kind.options[1])kind.options[1].textContent=({webm:'Video · preview interval',gif:'Animation · GIF',sequence:'Frames · PNG sequence'})[config.format]||'Video · preview interval';preview.textContent=still?'Show current frame':'Preview export range';
  try{const o=showcaseExportOptions(runtime,config),{frames,duration}=validateShowcaseExport(o);summary.textContent=still?`Current frame ${Math.round(o.start*o.fps)} · ${o.start.toFixed(2)} s · ${o.width} × ${o.height}`:`${duration.toFixed(2)} s video · ${o.speed}× speed · ${frames} frames at ${o.fps} fps · ${o.width} × ${o.height}${config.rangeSource==='simulation'?'':' · Custom export interval'}`;summary.classList.remove('export-invalid');}
  catch(e){summary.textContent=e.message;summary.classList.add('export-invalid');start.disabled=true;preview.disabled=true;}
  if(frameSignature&&frameSignature!==outputSignature())frameCaption.textContent='Preview changed — refresh the output frame.';
 }
 const unsubscribe=runtime.observe?.(refresh)||(()=>{});refresh();const cleanup=()=>{disposed=true;controller?.abort();if(frameUrl)URL.revokeObjectURL(frameUrl);unsubscribe();stopXmlExport();};Object.defineProperty(cleanup,'busy',{get:()=>!!controller});return cleanup;
}
