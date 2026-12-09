import {mountImageExport} from '../export/image-dialog.js';
import {imageDefaults} from '../export/image-options.js';
import {captureFleetExport,FLEET_EXPORT_DEFAULTS} from './export-layout.js';
import {createFleetExportRenderer,validateFleetImageOptions} from './export-renderer.js';
import {exportFleetAnimation,validateFleetAnimation} from './export-animation.js';
import {FACTORY_PREFERENCES} from '../preferences.js';

const STORE='avorion-viewer.fleet-export-content.v1';
function loadSettings(defaults){try{const stored=JSON.parse(localStorage.getItem(STORE)||'{}');return {...defaults,...Object.fromEntries(Object.entries(stored).filter(([k,v])=>k in defaults&&typeof v===typeof defaults[k]))};}catch{return defaults;}}
function field(host,label,type,value,choices,change){
 const row=document.createElement('label');row.className='export-field';const text=document.createElement('span');text.textContent=label;row.append(text);
 const input=document.createElement(choices?'select':'input');input.setAttribute('aria-label',label);
 if(choices)for(const [id,name] of choices)input.add(new Option(name,id));else input.type=type;
 if(type==='checkbox')input.checked=!!value;else input.value=value;
 input.onchange=()=>change(type==='checkbox'?input.checked:type==='number'?Number(input.value):input.value);row.append(input);host.append(row);return input;
}
export function openFleetExport({fleet,view,preferences=FACTORY_PREFERENCES,canvas}){
 if(document.querySelector('dialog.fleet-export-dialog[open]'))return;
 const sourceView=structuredClone({...view,...view.fleetCamera,display:view.display,interactionMode:'object'}),size={width:canvas?.clientWidth||1200,height:canvas?.clientHeight||800};
 const content=loadSettings({...FLEET_EXPORT_DEFAULTS,sideAlignment:fleet.settings.horizontal,profileGap:fleet.settings.gap});
 const capture=()=>captureFleetExport(fleet,view,preferences,size,content);
 // Validate the initial selection before allocating a graphics context/dialog.
 if(!fleet.instances.some(i=>!i.hidden))throw Error('Place a visible model in the Fleet scene before exporting.');
 const renderer=createFleetExportRenderer(),d=document.createElement('dialog');d.className='export-dialog turret-export-dialog fleet-export-dialog';d.setAttribute('aria-label','Fleet Advanced Export');
 d.innerHTML='<form method="dialog" class="export-heading"><h2>Fleet Advanced Export</h2><button aria-label="Close Fleet export">×</button></form><nav class="export-tabs" aria-label="Fleet export category"></nav>';
 const imageHost=document.createElement('section'),animationHost=document.createElement('section');animationHost.hidden=true;d.append(imageHost,animationHost);
 let imageController,animationController,profileRows=[],active='image';
 const saveContent=()=>{try{localStorage.setItem(STORE,JSON.stringify(content));}catch{}imageController?.invalidate();animationController?.invalidate();};
 const proxy={model:{fileName:fleet.document?.name||'Fleet',blocks:[]}};
 imageController=mountImageExport(imageHost,proxy,sourceView,{entityName:'fleet',storeKey:'avorion-viewer.fleet-image-export-settings.v1',preferences,canvas,captureImage:capture,renderImage:renderer.render,validateOptions:options=>validateFleetImageOptions(capture(),options),onImageSync(options,fields){
  for(const key of ['gizmos','selection','dimensionCage'])fields[key].closest('label').hidden=true;
  fields.framing.querySelector('option[value=fit]').textContent='Frame included models';fields.dimensions.closest('label').querySelector('span').textContent='Model dimensions';fields.dimensions.setAttribute('aria-label','Model dimensions');
  for(const row of profileRows)row.hidden=options.type!=='blueprint';
 }});
 const settings=document.createElement('details');settings.className='export-group fleet-export-content';settings.open=true;const summary=document.createElement('summary');summary.textContent='Fleet composition';settings.append(summary);imageController.controls.prepend(settings);
 field(settings,'Fleet export scope','select',content.scope,[['visible','All visible models'],['selected','Selected models'],['viewport','Current viewport']],v=>{content.scope=v;saveContent();});
 for(const [key,label] of [['names','Model names'],['numbers','Snap-point numbering'],['scaleBar','Scale reference'],['snapPoints','Include snap points']])field(settings,label,'checkbox',content[key],null,v=>{content[key]=v;saveContent();});
 field(settings,'Side-profile alignment','select',content.sideAlignment,[['bow','Bow'],['center','Center']],v=>{content.sideAlignment=v;saveContent();});
 const gap=field(settings,'Minimum profile separation','number',content.profileGap,null,v=>{content.profileGap=v;saveContent();});gap.min=0;gap.max=1000000;gap.step='any';
 field(settings,'Front-profile showcase','select',content.frontShowcase,[['horizontal','Horizontal'],['vertical','Vertical']],v=>{content.frontShowcase=v;saveContent();});
 profileRows=[...settings.querySelectorAll('.export-field')].slice(-3);for(const row of profileRows)row.hidden=imageController.options.type!=='blueprint';
 const note=document.createElement('p');note.className='panel-note';note.textContent='Profiles use a common model heading. Side profiles stack vertically, ordered by snap-point number. Model scale is consistent; combined blueprint views share one scale. These arrangements apply only to the export.';settings.append(note);profileRows.push(note);note.hidden=imageController.options.type!=='blueprint';
 animationController=mountFleetAnimation(animationHost,{fleet,sourceView,size,renderer,capture,preferences});
 for(const [id,label,host,controller] of [['image','Image & Blueprint',imageHost,imageController],['animation','Animation',animationHost,animationController]]){
  const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.fleetExportTab=id;button.disabled=id==='animation';if(button.disabled)button.title='Animation is unavailable in this beta release.';button.setAttribute('aria-pressed',String(id===active));
  button.onclick=()=>{if(button.disabled||imageController.busy||animationController.busy)return;active=id;imageHost.hidden=id!=='image';animationHost.hidden=id!=='animation';imageController.setActive(id==='image');animationController.setActive(id==='animation');for(const b of d.querySelectorAll('[data-fleet-export-tab]'))b.setAttribute('aria-pressed',String(b===button));};d.querySelector('nav').append(button);
 }
 d.addEventListener('close',()=>{imageController.dispose();animationController.dispose();renderer.dispose();d.remove();},{once:true});document.body.append(d);d.showModal();imageController.setActive(true);return d;
}
function mountFleetAnimation(host,{fleet,sourceView,size,renderer,capture,preferences}){
 host.className='image-export fleet-animation-export';host.innerHTML='<div class="export-body"><div class="image-export-controls"></div><div class="image-export-preview"><h3>Fleet animation preview</h3><p>Preview uses reduced resolution and frame rate. The exported scene remains unchanged.</p><img alt="Fleet animation preview" hidden><video aria-label="Fleet MP4 preview" controls hidden></video></div></div><p class="export-status" role="status"></p><progress max="100" hidden></progress><div class="dialog-actions"><button type="button" data-preview>Preview</button><button type="button" data-export>Export animation</button><button type="button" data-cancel hidden>Cancel</button></div>';
 const controls=host.querySelector('.image-export-controls'),status=host.querySelector('[role=status]'),progress=host.querySelector('progress'),image=host.querySelector('img'),video=host.querySelector('video'),preview=host.querySelector('[data-preview]'),download=host.querySelector('[data-export]'),cancel=host.querySelector('[data-cancel]');
 const key='avorion-viewer.fleet-animation-export.v1',defaults={format:'mp4',motion:'orbit',width:1280,height:720,fps:30,duration:4,direction:'clockwise',loop:true,background:'viewport',backgroundColor:'#191d23',grid:false,overlays:false};let options={...defaults};
 try{const saved=JSON.parse(localStorage.getItem(key)||'{}');Object.assign(options,Object.fromEntries(Object.entries(saved).filter(([k,v])=>k in defaults&&typeof defaults[k]===typeof v)));}catch{}
 let active=false,busy=false,previewing=false,controller,disposed=false,timer,url,pending=false;const inputs={};
 const changed=()=>{try{localStorage.setItem(key,JSON.stringify(options));}catch{}sync();invalidate();};
 const add=(name,label,type,choices)=>inputs[name]=field(controls,label,type,options[name],choices,v=>{options[name]=v;changed();});
 add('format','Animation format','select',[['mp4','MP4'],['gif','GIF']]);add('motion','Fleet animation motion','select',[['orbit','Orbit camera around fleet'],['formation','Rotate entire formation'],['fixed','Fixed camera']]);
 for(const [name,label,min,max] of [['width','Animation width (pixels)',16,4096],['height','Animation height (pixels)',16,4096],['duration','Animation duration (seconds)',1,60],['fps','Animation frames per second',5,60]]){const input=add(name,label,'number');input.min=min;input.max=max;input.step=1;}
 add('direction','Animation rotation direction','select',[['clockwise','Clockwise'],['counterclockwise','Counterclockwise']]);add('loop','Loop GIF / preview','checkbox');
 add('background','Animation background','select',[['viewport','Viewport background'],['solid','Solid color'],['transparent','Transparent (GIF)']]);add('backgroundColor','Animation background color','color');add('grid','Animation world grid','checkbox');add('overlays','Animation axes','checkbox');
 const hint=document.createElement('p');hint.className='panel-note';hint.textContent='GIF: up to 2048 pixels per side and 160 million frame-pixels. MP4: H.264 support is required, dimensions must be even, and transparency is unavailable. MP4 looping is controlled by the video player. Content scope and labels follow Fleet composition in Image & Blueprint.';controls.append(hint);
 function sync(){for(const input of Object.values(inputs))input.disabled=busy&&!previewing;inputs.backgroundColor.closest('label').hidden=options.background!=='solid';inputs.direction.closest('label').hidden=options.motion==='fixed';download.textContent='Export '+options.format.toUpperCase();preview.disabled=download.disabled=busy&&!previewing;cancel.hidden=!busy;progress.hidden=!busy;}
 function invalidate(){clearTimeout(timer);pending=true;if(previewing)controller?.abort();if(active&&!busy&&!disposed)timer=setTimeout(()=>run(true),350);}
 async function run(previewOnly){
  clearTimeout(timer);if(disposed||busy||!active)return;pending=false;busy=true;previewing=previewOnly;controller=new AbortController();sync();
  try{
   const snapshot=capture(),base={...imageDefaults(sourceView,size.width,size.height),...options,type:'viewport',supersampling:1,projection:'current',camera:'current',framing:'contain',margin:.12,budget:1025};
   validateFleetAnimation(base);
   const factor=previewOnly?Math.min(1,360/base.width,300/base.height):1,o={...base,width:Math.max(16,Math.round(base.width*factor/2)*2),height:Math.max(16,Math.round(base.height*factor/2)*2)};
   const result=await exportFleetAnimation(renderer,snapshot,o,{signal:controller.signal,preview:previewOnly,onProgress:(n,text)=>{progress.value=n;status.textContent=text;}});
   if(disposed||controller.signal.aborted)return;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(result.blob);result.canvas.width=result.canvas.height=1;
   video.pause();video.hidden=previewOnly||options.format!=='mp4';image.hidden=!video.hidden;
   if(video.hidden)image.src=url;else{video.src=url;video.loop=options.loop;}
   if(!previewOnly){const link=document.createElement('a');link.href=url;link.download=result.name;link.click();}
   status.textContent=(previewOnly?'Preview ready':'Export ready')+` · ${result.width} × ${result.height} · ${(result.blob.size/1024**2).toFixed(2)} MiB`;
  }catch(error){if(!disposed)status.textContent=error.name==='AbortError'?'Cancelled. Fleet scene preserved.':error.message;}
  finally{busy=false;previewing=false;if(!disposed){sync();if(pending&&active)invalidate();}}
 }
 preview.onclick=()=>{if(previewing){pending=true;controller.abort();}else run(true);};download.onclick=()=>{if(previewing){pending=false;controller.abort();const wait=()=>{if(disposed)return;if(busy)setTimeout(wait,20);else run(false);};wait();}else run(false);};cancel.onclick=()=>{pending=false;clearTimeout(timer);controller?.abort();};sync();
 return {invalidate,setActive(value){active=value;if(value)invalidate();else{clearTimeout(timer);pending=false;if(previewing)controller?.abort();video.pause();}},dispose(){disposed=true;clearTimeout(timer);controller?.abort();video.pause();video.removeAttribute('src');if(url)URL.revokeObjectURL(url);},get busy(){return busy&&!previewing;}};
}
