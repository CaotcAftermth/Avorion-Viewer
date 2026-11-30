import {cameraPreset} from './showcase.js';
import {timelineSettings} from './simulation.js';

export function previewCameraOptions(show={}){
 const defaults={fov:45,distance:1,angle:'elevated',pushIn:false,orbitStart:40,orbitSweep:360};
 return Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,show[key]??value]));
}

// Old assets infer their active workflow. Choosing a source makes ownership explicit,
// while retaining the authored camera, phases, keys and events in showcase.
export function customPreview(settings){
 if(settings.preview?.source)return settings.preview.source==='sequence';
 const show=settings.showcase;return !!(show?.camera==='keyed'||show?.sequence&&show.camera&&show.camera!=='manual');
}
export function activeShowcase(settings){
 const show=settings.showcase||{};
 if(customPreview(settings))return show;
 return {...show,...settings.preview?.cameraOptions,camera:cameraPreset(settings.preview?.camera??(show.camera==='keyed'?'manual':show.camera||'manual')),sequence:false,keys:[],events:[],duration:settings.timeline?(settings.timeline.end-settings.timeline.start)/settings.timeline.fps:10};
}
export function choosePreviewSource(settings,source){
 if(!['preview','sequence'].includes(source))throw Error('Unknown preview source.');
 const previous=customPreview(settings)?'sequence':'preview',p=settings.preview??={},t=timelineSettings(settings);
 if(previous===source){p.source=source;return;}
 p[previous+'Timeline']=structuredClone(t);
 if(previous==='preview'){const show=activeShowcase(settings);p.camera=show.camera;p.cameraOptions??=previewCameraOptions(show);}
 if(source==='sequence'){
  const show=settings.showcase??={duration:18};
  if(!show.camera||show.camera==='manual')show.camera=show.keys?.length?'keyed':'orbit';
  if(show.camera!=='keyed')show.sequence=true;
 }
 const next=p[source+'Timeline']||{fps:t.fps,start:0,end:10*t.fps,loop:true,followSequence:source==='sequence'};
 Object.assign(t,next);p.source=source;
}
