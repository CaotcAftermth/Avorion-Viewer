import * as THREE from '../vendor/three.module.js';
import {buildFleetRender} from './render-cache.js';
import {defaultOrientationProfile} from '../avorion/lib/avorion/orientation.js';
import {gameParams,configureDepth,textureLibrary} from '../game-renderer.js';
import {imageView} from '../export/image-pipeline.js';
import {IMAGE_FORMATS,validateImageOptions,imageTiles,imageFilename,blueprintPanels,blueprintSettings} from '../export/image-options.js';
import {drawBlueprintPage} from '../export/image-overlays.js';
import {drawBlueprintAnnotations} from '../export/blueprint-annotations.js';
import {fleetExportLayout} from './export-layout.js';
import {basis,metrics,projectPoint} from '../navigation.js';
import {editorTheme} from '../preferences.js';
import {createSkybox} from '../skybox.js';
import {coplanarEdges,coplanarSettings} from '../export/coplanar-edges.js';
import {viewportPreferences} from '../viewport-options.js';

export const checkFleetExport=signal=>{if(signal?.aborted)throw new DOMException('Fleet export cancelled.','AbortError');};
const yieldUI=()=>new Promise(resolve=>setTimeout(resolve,0));
function geometryEstimate(snapshot){
 const seen=new Set();let bytes=0;
 const count=a=>{if(seen.has(a.id))return;seen.add(a.id);bytes+=a.records.byteLength*10;for(const p of a.parts||[])count(p.asset);};snapshot.fleet.sources.forEach(count);return bytes;
}
export function validateFleetImageOptions(snapshot,o,limits){
 const plan=validateImageOptions(o,limits,0),estimatedBytes=plan.estimatedBytes+geometryEstimate(snapshot);
 if(estimatedBytes>o.budget*1024**2)throw Error('Fleet geometry exceeds the export memory budget. Increase the budget or export fewer models.');
 return {...plan,estimatedBytes};
}
function cameraFor(view,width,height,entries,tile){
 const b=basis(view),m=metrics(view,width,height),perspective=view.projection==='perspective';
 const camera=perspective?new THREE.PerspectiveCamera(2*Math.atan(height/(2*m.focal))*180/Math.PI,width/height):new THREE.OrthographicCamera(-width/(2*m.scale),width/(2*m.scale),height/(2*m.scale),-height/(2*m.scale));
 camera.position.set(...view.target).addScaledVector(new THREE.Vector3(...b.back),m.distance);
 camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...b.right),new THREE.Vector3(...b.up),new THREE.Vector3(...b.back)));
 let nearest=Infinity,farthest=0;
 for(const e of entries){const depth=m.distance-e.position.reduce((sum,v,a)=>sum+(v-view.target[a])*b.back[a],0),radius=e.size.reduce((sum,v,a)=>sum+Math.abs(b.back[a])*v/2,0);nearest=Math.min(nearest,depth-radius);farthest=Math.max(farthest,depth+radius);}
 camera.near=Math.max(.00001,nearest>0?nearest*.5:.00001);camera.far=Math.max(camera.near+1,farthest*1.5,m.distance+1);
 camera.setViewOffset(width,height,tile.x,tile.y,tile.width,tile.height);
 if(perspective){camera.projectionMatrix.elements[8]-=2*view.panX/tile.width;camera.projectionMatrix.elements[9]+=2*view.panY/tile.height;}
 else{camera.projectionMatrix.elements[12]+=2*view.panX/tile.width;camera.projectionMatrix.elements[13]-=2*view.panY/tile.height;}
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();return camera;
}
export function createFleetExportRenderer(){
 let renderer,skybox,disposed=false;const models=new Map(),depth={value:0},lineGeometries=new Map();
 const world=new THREE.Scene(),content=new THREE.Group();world.add(content);
 const grid=new THREE.GridHelper(2000,100,0x677581,0x414b55);grid.rotation.x=Math.PI/2;world.add(grid);
 const axes=new THREE.AxesHelper(100);world.add(axes);
 function prepared(asset,preferences){
  let item=models.get(asset.id);
  if(!item){const model=buildFleetRender(asset,defaultOrientationProfile(),{...gameParams(preferences,asset.textureAssignment),shipName:asset.shipName,displayOnly:true,simplified:true});for(const m of model.materials)configureDepth(m,true,depth);item={asset,model};models.set(asset.id,item);}
  item.model.setParams(gameParams(preferences,asset.textureAssignment));return item.model;
 }
 function append(parent,asset,preferences,blueprint,style,display={}){
  const model=prepared(asset,preferences);
  for(const material of model.materials){
   material.userData.fleetTransparent??=material.transparent;
   material.transparent=blueprint?false:material.userData.fleetTransparent;material.depthWrite=!material.transparent;
   const u=material.uniforms;u.uBlueprint.value=blueprint?(style==='coplanar'?2:1):0;u.uDisplayMode.value=display.shading==='SOLID'?1:display.shading==='WIREFRAME'?2:0;u.uCull.value=display.backfaceCulling===false?0:1;u.uAmbientOnly.value=display.ambientOnly?1:0;u.uAmbientDetail.value=display.ambientDetail??.35;u.uMatcap.value=display.lighting==='MATCAP'?1:0;u.uWireOverlay.value=display.showOverlays&&display.wireOverlay?1:0;u.uWireThreshold.value=display.wireThreshold??1;u.uWireOpacity.value=display.wireOpacity??1;
  }
  for(const mesh of model.group.children)if(mesh.isMesh){
   const clone=new THREE.Mesh(mesh.geometry,mesh.material);clone.renderOrder=mesh.renderOrder;parent.add(clone);
  }
  for(const part of asset.parts||[]){const group=new THREE.Group();group.matrixAutoUpdate=false;group.matrix.fromArray(part.matrix);parent.add(group);append(group,part.asset,preferences,blueprint,style,display);}
 }
 const lineMaterial=new THREE.LineBasicMaterial({color:0xb8e0ff,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 function contours(asset,preferences,o){
  const settings=coplanarSettings(o),key=asset.id+'|'+settings.angle+'|'+settings.gap;let geometry=lineGeometries.get(key);if(geometry)return geometry;
  const positions=[],point=new THREE.Vector3();
  const collect=(source,matrix)=>{
   const model=prepared(source,preferences);
   for(const mesh of model.group.children)if(mesh.isMesh){const g=mesh.geometry,p=g.getAttribute('position'),indices=g.index;for(let i=0;i<(indices?.count||p.count);i++){point.fromBufferAttribute(p,indices?indices.getX(i):i).applyMatrix4(matrix);positions.push(point.x,point.y,point.z);}}
   for(const part of source.parts||[])collect(part.asset,matrix.clone().multiply(new THREE.Matrix4().fromArray(part.matrix)));
  };
  collect(asset,new THREE.Matrix4());geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(coplanarEdges(positions,settings),3));lineGeometries.set(key,geometry);return geometry;
 }
 function build(entries,snapshot,o,view){
  content.clear();grid.visible=!!o.grid&&o.type!=='blueprint';axes.visible=!!o.overlays;
  const blueprint=o.type==='blueprint'&&o.blueprintStyle!=='shaded';
  const preferences=viewportPreferences(snapshot.preferences,view);
  for(const e of entries){const root=new THREE.Group(),native=new THREE.Group();native.rotation.x=Math.PI/2;root.position.fromArray(e.position);root.rotation.set(...e.rotation);root.add(native);content.add(root);append(native,e.asset,preferences,blueprint,o.blueprintStyle,view.display);if(blueprint&&o.blueprintStyle==='coplanar'){const lines=new THREE.LineSegments(contours(e.asset,preferences,o),lineMaterial);lines.renderOrder=20;native.add(lines);}}
  world.updateMatrixWorld(true);
 }
 function overlays(ctx,entries,snapshot,o,view){
  const color=o.type==='blueprint'?'#b8e0ff':'#e8edf2',size=Math.max(10,Math.min(o.width,o.height)/65);ctx.save();ctx.font=`${size}px sans-serif`;ctx.fillStyle=color;ctx.strokeStyle='#191d23';ctx.lineWidth=3;ctx.textAlign='center';
  for(const e of entries){
   const p=projectPoint([e.position[0],e.position[1],e.position[2]-e.size[2]/2],view,o.width,o.height);if(!p)continue;
   const label=[snapshot.fleetOptions.numbers?String(e.instance.slot+1):'',snapshot.fleetOptions.names?e.asset.name:''].filter(Boolean).join(' · ');
   if(label){ctx.strokeText(label,p[0],p[1]+size*1.5);ctx.fillText(label,p[0],p[1]+size*1.5);}
   if(o.dimensions){const text=`${e.asset.size.map(v=>v.toFixed(1)).join(' × ')} units`;ctx.save();if(o.dimensionFontSize)ctx.font=`${o.dimensionFontSize*Math.min(o.width,o.height)/800}px sans-serif`;ctx.fillText(text,p[0],p[1]+size*(label?3:1.5));ctx.restore();}
  }
  if(snapshot.fleetOptions.snapPoints){for(const slot of snapshot.snapSlots||[]){const p=projectPoint(slot.anchor,view,o.width,o.height);if(!p)continue;ctx.strokeStyle='#f3a453';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p[0],p[1],size*.8,0,2*Math.PI);ctx.stroke();ctx.fillText(String(slot.index+1),p[0],p[1]+size*.35);}}
  if(snapshot.fleetOptions.scaleBar){
   const scale=metrics(view,o.width,o.height).scale,raw=100/scale,power=10**Math.floor(Math.log10(raw)),units=[1,2,5,10].map(n=>n*power).find(n=>n>=raw)||power*10,pixels=units*scale;
   ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(24,o.height-32);ctx.lineTo(24+pixels,o.height-32);ctx.stroke();ctx.textAlign='left';ctx.fillText(`${units.toPrecision(2).replace(/\.0$/,'')} model units`,24,o.height-42);
  }
  ctx.restore();
 }
 async function render(snapshot,options,{signal,encode=true,onProgress=()=>{},tileLimit}={}){
  checkFleetExport(signal);if(disposed)throw Error('Fleet export is closed.');
  await Promise.all([textureLibrary.queue,textureLibrary.scanPromise]);checkFleetExport(signal);
  renderer??=new THREE.WebGLRenderer({alpha:true,antialias:true});renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
  const o={...options},limits={maxTextureSize:renderer.capabilities.maxTextureSize,maxRenderbufferSize:renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE)},plan=validateFleetImageOptions(snapshot,o,limits);
  const canvas=document.createElement('canvas');canvas.width=o.width;canvas.height=o.height;const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Unable to allocate the export image.');
  const multi=o.type==='blueprint'&&o.blueprintLayout==='multi',panels=multi?blueprintPanels(o):[{x:0,y:0,width:o.width,height:o.height}];
  if(o.type==='blueprint'){if(o.background!=='transparent'){ctx.fillStyle=o.backgroundColor;ctx.fillRect(0,0,o.width,o.height);}drawBlueprintPage(ctx,o,snapshot,o.width,o.height);}
  const preparedPanels=panels.map(panel=>{
   const settings=multi?panel:blueprintSettings(o).single;
   let config=multi?{...o,width:panel.width,height:panel.height,camera:panel.camera,blueprintView:panel,projection:'orthographic',framing:'fit',titleBlock:false,pageGrid:false}:o;
   if(o.type==='blueprint')config={...config,dimensions:settings.dimensions??config.dimensions,dimensionFontSize:settings.dimensionFontSize};
   if(snapshot.fleetOptions.scope==='viewport'&&o.type!=='blueprint')config={...config,camera:'current',framing:'contain',projection:'current'};
   const arranged={...snapshot,...fleetExportLayout(snapshot,config)},camera=imageView(arranged,config);
   return {panel,settings,config,arranged,...camera};
  });
  if(multi){
   // Share the fitted baseline, before each panel's editable scale. Normalizing
   // the final scales cancels those edits and can resize unrelated panels.
   const scale=p=>p.config.blueprintScale??p.settings.scale;
   const common=Math.min(...preparedPanels.map(p=>metrics(p.view,p.config.width,p.config.height).scale/scale(p)));
   for(const p of preparedPanels)p.view.zoom*=common*scale(p)/metrics(p.view,p.config.width,p.config.height).scale;
  }
  try{
   for(const [index,p] of preparedPanels.entries()){
    checkFleetExport(signal);const {panel,settings,config,arranged,view}=p,ss=config.supersampling,w=config.width*ss,h=config.height*ss;
    build(arranged.entries,snapshot,config,view);
    const renderView=structuredClone(view);renderView.panX*=ss;renderView.panY*=ss;
    const tiles=imageTiles(w,h,Math.min(2048,plan.tileLimit,tileLimit||Infinity),0);ctx.save();ctx.translate(panel.x,panel.y);ctx.beginPath();ctx.rect(0,0,config.width,config.height);ctx.clip();
    for(const tile of tiles){
     checkFleetExport(signal);renderer.setSize(tile.width,tile.height,false);renderer.setClearColor(0,0);world.background=null;
     const camera=cameraFor(renderView,w,h,arranged.entries,tile),transparent=config.background==='transparent'||config.type==='blueprint';
     if(!transparent){
      const d=view.display,background=config.background==='solid'?config.backgroundColor:d.background==='VIEWPORT'?d.backgroundColor:d.background==='THEME'?editorTheme(snapshot.preferences,'viewport').background:snapshot.preferences.worldColor||'#191d23';renderer.setClearColor(new THREE.Color().setStyle(background,THREE.LinearSRGBColorSpace),1);
      if(config.background==='viewport'&&d.background==='WORLD'&&snapshot.preferences.worldEnabled){skybox??=createSkybox(()=>{});world.background=skybox.texture(renderer,snapshot.preferences);world.backgroundRotation.set(0,(snapshot.preferences.worldRotation||0)*Math.PI/180,0);if(camera.isOrthographicCamera)world.background=skybox.orthographicBackground(renderer,world.background,camera,w,h,metrics(renderView,w,h).focal,(snapshot.preferences.worldRotation||0)*Math.PI/180,tile);}
     }
     renderer.render(world,camera);ctx.drawImage(renderer.domElement,tile.x/ss,tile.y/ss,tile.width/ss,tile.height/ss);await yieldUI();
    }
    overlays(ctx,arranged.entries,snapshot,config,view);
    if(o.type==='blueprint'&&!multi&&settings.name){ctx.fillStyle='#b8e0ff';ctx.textAlign='left';ctx.font=`${14*Math.min(o.width,o.height)/800}px monospace`;ctx.fillText(settings.name,20,24);}
    if(o.type==='blueprint'&&!o.blueprintEditing)drawBlueprintAnnotations(ctx,settings,config.width,config.height);
    ctx.restore();
    if(multi){ctx.font=`${Math.max(10,panel.label*.55)}px monospace`;ctx.fillStyle='#b8e0ff';ctx.textAlign='center';ctx.fillText(panel.name||panel.camera.toUpperCase(),panel.x+panel.width/2,panel.y+panel.height+panel.label*.75);ctx.textAlign='start';}
    onProgress(Math.round((index+1)/panels.length*85),'Rendering Fleet composition…');
   }
   if(o.type==='blueprint')drawBlueprintPage(ctx,o,snapshot,o.width,o.height,true);
   checkFleetExport(signal);if(!encode)return {canvas,width:o.width,height:o.height};
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Fleet image encoding failed.')),IMAGE_FORMATS[o.format],o.quality));
   checkFleetExport(signal);if(blob.type!==IMAGE_FORMATS[o.format])throw Error('This image format is unavailable in this browser. Choose PNG.');onProgress(100,'Fleet image ready.');
   return {blob,canvas,width:o.width,height:o.height,name:imageFilename(snapshot.shipName,o.type==='blueprint'?'fleet-blueprint':'fleet',o.format)};
  }catch(error){canvas.width=canvas.height=1;throw error;}
 }
 return {render,dispose(){disposed=true;content.clear();for(const {model} of models.values())model.dispose();models.clear();for(const g of lineGeometries.values())g.dispose();lineGeometries.clear();lineMaterial.dispose();grid.geometry.dispose();grid.material.dispose();axes.geometry.dispose();axes.material.dispose();skybox?.dispose();renderer?.dispose();renderer?.forceContextLoss();}};
}
