import * as THREE from '../vendor/three.module.js';
import {turntableCamera} from '../export/turntable.js';
import {GifEncoder} from '../export/gif-encoder.js';
import {mp4Config,mp4Mux} from '../export/mp4.js';
import {validateImageOptions,imageFilename} from '../export/image-options.js';
import {fleetExportLayout} from './export-layout.js';
import {checkFleetExport} from './export-renderer.js';
import {imageView} from '../export/image-pipeline.js';

export function validateFleetAnimation(o){
 if(!['gif','mp4'].includes(o.format)||!['orbit','formation','fixed'].includes(o.motion)||!['clockwise','counterclockwise'].includes(o.direction))throw Error('Choose a supported Fleet animation format and motion.');
 for(const key of ['width','height'])if(!Number.isInteger(o[key])||o[key]<16||o[key]>4096||o.format==='mp4'&&o[key]%2)throw Error('Animation dimensions must be 16–4096 pixels; MP4 requires even dimensions.');
 if(!Number.isFinite(o.duration)||o.duration<1||o.duration>60||!Number.isInteger(o.fps)||o.fps<5||o.fps>60)throw Error('Animation duration must be 1–60 seconds at 5–60 fps.');
 const frames=Math.round(o.duration*o.fps);
 if(o.format==='gif'&&(o.width>2048||o.height>2048||o.width*o.height*frames>160000000))throw Error('GIF exceeds 2048 pixels per side or 160 million frame-pixels. Reduce size/duration or choose MP4.');
 if(o.format==='mp4'&&o.background==='transparent')throw Error('MP4 needs a solid or viewport background. Use GIF for transparent animation.');
 validateImageOptions({...o,type:'viewport',format:'png',supersampling:1},undefined,0);return {frames};
}
export function fleetAnimationFrame(snapshot,baseView,o,frame,frames){
 const angle=(o.direction==='clockwise'?1:-1)*2*Math.PI*frame/frames,view=structuredClone(baseView);
 if(o.motion==='orbit')view.yaw+=angle;
 if(o.motion!=='formation')return {...snapshot,view,size:{width:o.width,height:o.height}};
 const rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),angle),center=new THREE.Vector3(...baseView.target);
 const layout=fleetExportLayout(snapshot,{type:'viewport'}),placements=new Map(layout.entries.map(e=>{
  const position=new THREE.Vector3(...e.position).sub(center).applyQuaternion(rotation).add(center),q=rotation.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...e.rotation))),euler=new THREE.Euler().setFromQuaternion(q);
  return [e.instance.id,{position:position.toArray(),rotation:[euler.x,euler.y,euler.z]}];
 }));
 const snapSlots=snapshot.snapSlots?.map(slot=>({...slot,anchor:new THREE.Vector3(...slot.anchor).sub(center).applyQuaternion(rotation).add(center).toArray()}));
 return {...snapshot,placements,snapSlots,view,size:{width:o.width,height:o.height}};
}
export async function exportFleetAnimation(renderer,snapshot,options,{signal,onProgress=()=>{},preview=false}={}){
 const o={...options},plan=validateFleetAnimation(o),frames=preview?Math.min(plan.frames,60):plan.frames;
 const config=o.format==='mp4'&&!preview?await mp4Config(o.width,o.height,o.fps):null;
 if(o.format==='mp4'&&!preview&&!config)throw Error('H.264 MP4 export is unavailable in this browser. Try current Chrome or Edge, or choose GIF.');
 const base=o.motion==='fixed'?imageView(snapshot,{...o,type:'viewport',format:'png',camera:'current',projection:'current',framing:'contain'}).view:turntableCamera(snapshot,{...o,type:'viewport',format:'png',camera:'current',projection:'current',elevation:snapshot.view.pitch*180/Math.PI,margin:o.margin??.12});
 const gif=preview||o.format==='gif'?new GifEncoder(o.width,o.height,o.background==='solid'?o.backgroundColor:null,o.background==='transparent',o.loop!==false):null;
 const chunks=[];let encoder,error,description,bytes=0,lastCanvas;
 const check=()=>{checkFleetExport(signal);if(error)throw error;};
 try{
  if(config){encoder=new VideoEncoder({output(chunk,metadata){const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);bytes+=data.length;chunks.push({data,key:chunk.type==='key',timestamp:chunk.timestamp});if(metadata?.decoderConfig?.description)description=metadata.decoderConfig.description.slice(0);if(bytes>256*1024**2)error=Error('Animation exceeds the 256 MiB output limit.');},error:e=>error=e});encoder.configure(config);}
  for(let i=0;i<frames;i++){
   check();const frame=fleetAnimationFrame(snapshot,base,o,i,frames),frameOptions={...o,type:'viewport',format:'png',camera:'current',projection:'current',framing:'contain',supersampling:1};
   lastCanvas=(await renderer.render(frame,frameOptions,{signal,encode:false})).canvas;
   if(gif){gif.addFrame(lastCanvas.getContext('2d').getImageData(0,0,o.width,o.height).data,Math.round((i+1)*100/(preview?frames/o.duration:o.fps))-Math.round(i*100/(preview?frames/o.duration:o.fps)));if(gif.bytes>Math.min(256*1024**2,o.budget*1024**2/3))throw Error('GIF output exceeds the memory budget.');}
   else{const videoFrame=new VideoFrame(lastCanvas,{timestamp:Math.round(i*1000000/o.fps),duration:Math.round((i+1)*1000000/o.fps)-Math.round(i*1000000/o.fps)});try{encoder.encode(videoFrame,{keyFrame:i%Math.max(1,o.fps*2)===0});}finally{videoFrame.close();}if(encoder.encodeQueueSize>4)await encoder.flush();}
   if(i<frames-1){lastCanvas.width=lastCanvas.height=1;lastCanvas=null;}onProgress(Math.round((i+1)/frames*95),`Rendering Fleet frame ${i+1} / ${frames}…`);await new Promise(r=>setTimeout(r,0));
  }
  if(encoder)await encoder.flush();check();const blob=gif?gif.finish():mp4Mux(chunks,o.width,o.height,o.fps,description);onProgress(100,'Fleet animation ready.');
  return {blob,canvas:lastCanvas,width:o.width,height:o.height,name:imageFilename(snapshot.shipName,'fleet-'+o.motion,preview?'gif':o.format)};
 }catch(e){if(lastCanvas)lastCanvas.width=lastCanvas.height=1;throw e;}
 finally{if(encoder&&encoder.state!=='closed')encoder.close();}
}
