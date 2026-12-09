import {syncNavigationChrome} from '../viewport-navigation-chrome.js';
import {viewportPreferences} from '../viewport-options.js';
import {editorTheme} from '../preferences.js';
import {viewportContrast} from '../viewport-contrast.js';
import {createWorldGuides} from '../world-guides.js';
import {createSkybox} from '../skybox.js';
import * as THREE from '../vendor/three.module.js';
import {buildFleetRender} from './render-cache.js';
import {defaultOrientationProfile} from '../avorion/lib/avorion/orientation.js';
import {textureLibrary,gameParams,configureDepth} from '../game-renderer.js';
import {ensureCamera,basis,metrics,orbit,pan,zoom,frameBounds,projectPoint,dragMode} from '../navigation.js';
import {instancePosition,fleetLayout} from './core.js';
import {fleet,loadFleet,subscribeFleet,currentLayout,placeFleet,selectFleet,changeFleet,removeFleetInstance,fleetHistory} from './state.js';

let renderer,releaseTimer,stopTextures,skybox;
const fleetDepth={value:0};
const cache=new Map(),clients=new Set();
function releaseCache(){for(const item of cache.values())item.model.dispose();cache.clear();renderer?.renderLists.dispose();}
function prepared(asset,preferences){
 let item=cache.get(asset.id);
 if(!item){
  const model=buildFleetRender(asset,defaultOrientationProfile(),{...gameParams(preferences,asset.textureAssignment),shipName:asset.shipName,displayOnly:true,simplified:true});
  for(const material of model.materials)configureDepth(material,true,fleetDepth);
  item={model,asset};cache.set(asset.id,item);
 }
 item.model.setParams(gameParams(preferences,asset.textureAssignment));return item;
}
function appendAsset(parent,asset,preferences){
 const item=prepared(asset,preferences);
 for(const mesh of item.model.group.children){const clone=new THREE.Mesh(mesh.geometry,mesh.material);clone.renderOrder=mesh.renderOrder;clone.raycast=()=>{};parent.add(clone);}
 for(const part of asset.parts||[]){const group=new THREE.Group();group.matrixAutoUpdate=false;group.matrix.fromArray(part.matrix);parent.add(group);appendAsset(group,part.asset,preferences);}
}
const dummy=new THREE.Vector3();
export function mountFleetViewport(body,node,{preferences,changed,contextMenu}){
 clearTimeout(releaseTimer);clients.add(node.id);body.classList.add('viewport','fleet-viewport');
 stopTextures??=textureLibrary.subscribe(()=>{releaseCache();window.dispatchEvent(new Event('fleet-rebuild'));});
 const canvas=body.querySelector('canvas');canvas.setAttribute('aria-label','3D Fleet viewport');
 const fleetCamera=node.view.fleetCamera??={yaw:node.view.yaw,pitch:node.view.pitch,zoom:1,panX:0,panY:0,target:[0,0,0],roll:0,projection:node.view.projection};
 const ctx=canvas.getContext('2d'),view=ensureCamera(fleetCamera),world=new THREE.Scene(),cameraP=new THREE.PerspectiveCamera(),cameraO=new THREE.OrthographicCamera();
 const overlay=document.createElement('div');overlay.className='fleet-overlay';body.append(overlay);
 const status=body.querySelector('[data-render-status]');status.className='fleet-status';status.hidden=false;status.setAttribute('role','status');
 const abort=new AbortController(),listen=(target,name,fn,options={})=>target.addEventListener(name,fn,{...options,signal:abort.signal});
 const guides=createWorldGuides();const guideRoot=new THREE.Group();guideRoot.rotation.x=Math.PI/2;guideRoot.add(guides.grid,...guides.axes);world.add(guideRoot);
 let frame=0,disposed=false,width=1,height=1,drag=null,hoverSlot=null,moveAxis=null,suppressContext=false,layout,objects=[],camera,needsFit=!view.fleetFramed;
 const gizmo=document.createElement('div');gizmo.className='fleet-transform-gizmo';gizmo.setAttribute('role','toolbar');gizmo.setAttribute('aria-label','Fleet model movement');gizmo.hidden=true;
 const lines=document.createElementNS('http://www.w3.org/2000/svg','svg');lines.setAttribute('viewBox','0 0 160 160');lines.setAttribute('aria-hidden','true');gizmo.append(lines);body.append(gizmo);
 const handles=[0,1,2,null].map(axis=>{
  const button=document.createElement('button');button.type='button';button.textContent=axis===null?'●':['X','Y','Z'][axis];button.dataset.fleetMoveAxis=axis===null?'free':['x','y','z'][axis];button.setAttribute('aria-label',axis===null?'Move Fleet model':'Move Fleet model along '+['X','Y','Z'][axis]);button.title=button.getAttribute('aria-label');gizmo.append(button);
  const line=axis===null?null:document.createElementNS('http://www.w3.org/2000/svg','line');if(line){line.setAttribute('x1','80');line.setAttribute('y1','80');line.dataset.fleetAxis=['x','y','z'][axis];lines.append(line);}
  listen(button,'pointerdown',e=>{if(e.button!==0)return;e.stopPropagation();const hit=objects.find(o=>o.instance.id===fleet.selectedId);if(hit)beginDrag(e,'move',hit,false,axis===null?moveAxis:axis);});
  return {axis,button,line};
 });
 function drawGizmo(){
  const item=objects.find(o=>o.instance.id===fleet.selectedId),p=item&&projectPoint(item.root.position.toArray(),view,width,height);
  gizmo.hidden=!item||!p||node.view.display?.showOverlays===false;if(gizmo.hidden)return;
  gizmo.style.left=p[0]+'px';gizmo.style.top=p[1]+'px';const b=basis(view);
  for(const {axis,button,line} of handles){
   const vx=axis===null?0:b.right[axis],vy=axis===null?0:-b.up[axis],length=Math.hypot(vx,vy),x=80+(length?vx/length*62:0),y=80+(length?vy/length*62:0);
   button.hidden=axis!==null&&length<.05;button.style.left=x+'px';button.style.top=y+'px';button.setAttribute('aria-pressed',String((drag?.mode==='move'?drag.axis:moveAxis)===axis));
   if(line){line.style.display=button.hidden?'none':'';line.setAttribute('x2',x);line.setAttribute('y2',y);}
  }
 }
 const raycaster=new THREE.Raycaster(),selection=new THREE.Box3Helper(new THREE.Box3(),0x72cafa);configureDepth(selection.material,false,fleetDepth);selection.visible=false;world.add(selection);
 function invalidate(){if(!disposed&&!frame)frame=requestAnimationFrame(draw);}
 function point(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
 function cameraFor(){
  const b=basis(view),m=metrics(view,width,height);camera=view.projection==='perspective'?cameraP:cameraO;
  camera.position.set(...view.target).addScaledVector(new THREE.Vector3(...b.back),m.distance);camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...b.right),new THREE.Vector3(...b.up),new THREE.Vector3(...b.back)));
  let nearest=Infinity,farthest=0;
  for(const slot of layout.slots){
   const instance=fleet.instances.find(i=>i.slot===slot.index),position=instance?instancePosition(instance,layout):slot.position;
   const depth=m.distance-position.reduce((sum,v,a)=>sum+(v-view.target[a])*b.back[a],0),radius=slot.size.reduce((sum,v,a)=>sum+Math.abs(b.back[a])*v/2,0);
   nearest=Math.min(nearest,depth-radius);farthest=Math.max(farthest,depth+radius);
  }
  camera.near=Math.max(.001,nearest>0?nearest*.5:.001);camera.far=Math.max(camera.near+1,farthest*1.5,m.distance+1);
  if(camera===cameraP){camera.fov=2*Math.atan(height/(2*m.focal))*180/Math.PI;camera.aspect=width/height;}else{camera.left=-width/(2*m.scale);camera.right=-camera.left;camera.top=height/(2*m.scale);camera.bottom=-camera.top;}
  camera.updateProjectionMatrix();if(camera===cameraP){camera.projectionMatrix.elements[8]=-2*view.panX/width;camera.projectionMatrix.elements[9]=2*view.panY/height;}else{camera.projectionMatrix.elements[12]=2*view.panX/width;camera.projectionMatrix.elements[13]=-2*view.panY/height;}
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
 }
 function fit(selectedOnly=false){
  layout=currentLayout();const points=[];
  for(const slot of layout.slots){if(selectedOnly&&!fleet.instances.some(i=>i.id===fleet.selectedId&&i.slot===slot.index&&!i.hidden))continue;const i=fleet.instances.find(i=>i.slot===slot.index),p=i?instancePosition(i,layout):slot.position;for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5])points.push([p[0]+slot.size[0]*x,p[1]+slot.size[1]*y,p[2]+slot.size[2]*z]);}
  frameBounds(view,points,width,height,.65);view.fleetFramed=true;needsFit=false;changed();invalidate();
 }
 function rebuild(){
  for(const item of objects)world.remove(item.root);objects=[];layout=currentLayout();
  const activeIds=new Set();const retain=asset=>{activeIds.add(asset.id);for(const part of asset.parts||[])retain(part.asset);};fleet.sources.forEach(retain);
  for(const [id,item] of cache)if(!activeIds.has(id)){item.model.dispose();cache.delete(id);}
  try{
   for(const instance of fleet.instances){
    const asset=fleet.sources.find(a=>a.id===instance.assetId);if(!asset||instance.hidden||!layout.slots[instance.slot])continue;
    const root=new THREE.Group(),native=new THREE.Group();native.rotation.x=Math.PI/2;
    // Mesh clones share GPU buffers/materials; no block selection or raycast trees.
    appendAsset(native,asset,preferences());
    root.add(native);root.position.fromArray(instancePosition(instance,layout));root.rotation.set(...layout.slots[instance.slot].rotation);world.add(root);
    objects.push({instance,root,asset,box:new THREE.Box3().setFromCenterAndSize(root.position,new THREE.Vector3(...layout.slots[instance.slot].size))});
   }
   status.textContent=fleet.error||`${fleet.instances.length} ships · Drag Fleet assets onto empty slots · Drag a ship to move · MMB orbit · Shift+MMB pan`;
  }catch(e){status.textContent='Fleet render failed: '+e.message;}
  const collection=body.querySelector('.viewport-meta>div:nth-child(2)');if(collection)collection.textContent=`Fleet | ${fleet.instances.length} ships`;
  invalidate();
 }
 function draw(){
  frame=0;if(disposed)return;view.display=node.view.display;view.grid=node.view.grid;view.tool=node.view.tool;syncNavigationChrome(body,view);const r=canvas.getBoundingClientRect();width=Math.max(1,r.width);height=Math.max(1,r.height);const dpr=Math.min(devicePixelRatio||1,preferences().pixelRatio||2);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(needsFit&&fleet.ready)fit();cameraFor();
  fleetDepth.value=camera.isPerspectiveCamera&&camera.far/camera.near>100?1:0;
  try{
   renderer??=new THREE.WebGLRenderer({antialias:true,alpha:false,logarithmicDepthBuffer:true});renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.setClearColor(new THREE.Color().setRGB(25/255,29/255,35/255));renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);
   const selected=objects.find(o=>o.instance.id===fleet.selectedId);selection.visible=!!selected;if(selected)selection.box.copy(selected.box);
   const d=node.view.display||{},p=viewportPreferences(preferences(),node.view);
   body.querySelector('.navigation').hidden=d.showGizmo===false;body.querySelector('.viewport-meta').hidden=d.showOverlays===false||d.showText===false;overlay.hidden=!fleet.dragged&&!(drag?.mode==='move'&&Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>2)&&(d.showOverlays===false||fleet.settings.showSnapPoints===false);selection.visible=selection.visible&&d.showOverlays!==false;
   for(const item of cache.values()){item.model.setParams(gameParams(p,item.asset.textureAssignment));for(const material of item.model.materials){const u=material.uniforms;u.uDisplayMode.value=d.shading==='SOLID'?1:d.shading==='WIREFRAME'?2:0;u.uWireOverlay.value=d.showOverlays&&d.wireOverlay?1:0;u.uWireThreshold.value=d.wireThreshold??1;u.uWireOpacity.value=d.wireOpacity??1;u.uAmbientOnly.value=d.ambientOnly?1:0;u.uAmbientDetail.value=d.ambientDetail??.35;u.uMatcap.value=d.lighting==='MATCAP'?1:0;u.uCull.value=d.backfaceCulling===false?0:1;}}
   const nativeCamera=camera.clone();nativeCamera.position.applyAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);nativeCamera.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2));nativeCamera.updateMatrixWorld();guides.update(nativeCamera,node.view,width,height,viewportContrast(preferences(),node.view),dpr,fleetDepth.value);
   const background=d.background==='VIEWPORT'?d.backgroundColor:d.background==='THEME'?editorTheme(preferences(),'viewport').background:preferences().worldColor||'#191d23';renderer.setClearColor(new THREE.Color().setStyle(background,THREE.LinearSRGBColorSpace));
   world.background=null;
   if(d.background==='WORLD'&&p.worldEnabled){skybox??=createSkybox(()=>window.dispatchEvent(new Event('fleet-rebuild')));world.background=skybox.texture(renderer,p);world.backgroundRotation.set(0,(p.worldRotation||0)*Math.PI/180,0);if(camera.isOrthographicCamera&&world.background?.isCubeTexture)world.background=skybox.orthographicBackground(renderer,world.background,camera,Math.round(width*dpr),Math.round(height*dpr),metrics(view,width,height).focal*dpr,(p.worldRotation||0)*Math.PI/180);}
   renderer.render(world,camera);ctx.drawImage(renderer.domElement,0,0,width,height);
  }catch(e){ctx.fillStyle='#191d23';ctx.fillRect(0,0,width,height);status.textContent='Fleet render failed: '+e.message;}
  drawGizmo();overlay.replaceChildren();
  if(overlay.hidden)return;
  for(const slot of layout.slots){
   const moving=drag?.mode==='move'?drag.before.id:null,occupied=fleet.instances.some(i=>i.slot===slot.index&&i.id!==moving);if((fleet.dragged||moving)&&occupied)continue;
   const p=projectPoint(slot.anchor,view,width,height);if(!p)continue;const marker=document.createElement('span');marker.className='fleet-slot'+(occupied?' occupied':'')+(slot.index===hoverSlot?' hovered':'');marker.style.left=p[0]+'px';marker.style.top=p[1]+'px';marker.textContent=String(slot.index+1);marker.dataset.fleetSlot=slot.index;marker.setAttribute('aria-label',`Fleet slot ${slot.index+1}${occupied?' occupied':''}`);overlay.append(marker);
  }
 }
 function pick(e){
  if(!camera)return null;const [x,y]=point(e);raycaster.setFromCamera(new THREE.Vector2(x/width*2-1,1-y/height*2),camera);
  let hit=null,distance=Infinity;for(const item of objects){const p=raycaster.ray.intersectBox(item.box,dummy);if(p){const d=p.distanceTo(raycaster.ray.origin);if(d<distance){distance=d;hit=item;}}}return hit;
 }
 function nearestSlot(e,moving=null,axis=null){
  const [x,y]=point(e);if(x<0||x>width||y<0||y>height)return null;let best=null,distance=moving?28:64;
  const original=moving&&fleet.instances.find(i=>i.id===moving),position=original&&instancePosition(original,layout);
  for(const slot of layout.slots){
   if(fleet.instances.some(i=>i.slot===slot.index&&i.id!==moving))continue;
   // A constrained drag must not jump along a locked axis when snapping.
   if(axis!==null&&position&&slot.position.some((v,a)=>a!==axis&&Math.abs(v-position[a])>1e-6))continue;
   const p=projectPoint(slot.anchor,view,width,height);if(!p||p[0]<0||p[0]>width||p[1]<0||p[1]>height)continue;
   const d=Math.hypot(p[0]-x,p[1]-y);if(d<distance){
    if(axis!==null&&original){const candidate=fleetLayout(fleet.settings,fleet.instances.map(i=>i.id===moving?{...i,slot:slot.index,offset:[0,0,0]}:i),fleet.sources);if(candidate.slots[slot.index].position.some((v,a)=>a!==axis&&Math.abs(v-position[a])>1e-6))continue;}
    distance=d;best=slot.index;
   }
  }return best;
 }
 listen(canvas,'dragover',e=>{if(!fleet.dragged)return;e.preventDefault();hoverSlot=nearestSlot(e);e.dataTransfer.dropEffect=hoverSlot===null?'none':'copy';invalidate();});
 listen(canvas,'dragleave',()=>{hoverSlot=null;invalidate();});
 listen(canvas,'drop',e=>{if(!fleet.dragged)return;e.preventDefault();e.stopPropagation();const slot=nearestSlot(e),asset=fleet.dragged;fleet.dragged=null;if(slot!==null&&placeFleet(asset,slot)){fit();window.dispatchEvent(new Event('attachment-placed'));}hoverSlot=null;invalidate();});
 listen(window,'fleet-drag-start',invalidate);
 listen(window,'fleet-drag-end',()=>{hoverSlot=null;invalidate();});
 listen(window,'fleet-frame-selected',()=>fit(true));
 listen(window,'fleet-frame',e=>{if(!e.detail||e.detail===node.id)fit();});
 function openContext(e){
  e.preventDefault();e.stopPropagation();if(drag){finish(true);return;}if(suppressContext){suppressContext=false;return;}
  const hit=gizmo.contains(e.target)?objects.find(o=>o.instance.id===fleet.selectedId):pick(e);if(hit)selectFleet(hit.instance.id);const id=hit?.instance.id;
  const update=patch=>changeFleet(f=>{f.instances=f.instances.map(i=>i.id===id?{...i,...patch}:i);});
  const items=hit?[
   {label:'Focus model',action:()=>{selectFleet(id);fit(true);}},
   {label:'Free move',action:()=>{moveAxis=null;invalidate();}},
   ...[0,1,2].map(axis=>({label:'Restrict to '+['X','Y','Z'][axis],action:()=>{moveAxis=axis;invalidate();}})),
   null,{label:'Snap to assigned point',action:()=>update({offset:[0,0,0]})},
   {label:'Reset rotation',action:()=>update({rotation:[0,0,0]})},
   {label:'Hide model',action:()=>update({hidden:true})},
   {label:'Detach model',action:()=>{selectFleet(id);removeFleetInstance();}},null
  ]:[];
  items.push({label:'Frame fleet',action:()=>fit()},{label:fleet.settings.showSnapPoints===false?'Show snap points':'Hide snap points',action:()=>changeFleet(f=>{f.settings={...f.settings,showSnapPoints:f.settings.showSnapPoints===false};})},{label:'Undo',action:()=>fleetHistory()},{label:'Redo',action:()=>fleetHistory(true)});
  contextMenu?.(e,hit?.asset.name||'Fleet',items);
 }
 listen(canvas,'contextmenu',openContext);listen(gizmo,'contextmenu',openContext);
 function beginDrag(e,mode,hit,forced=false,axis=moveAxis){
  canvas.focus({preventScroll:true});const [x,y]=point(e);hoverSlot=null;drag={x,y,startX:x,startY:y,mode,hit,axis,button:e.button,before:hit?structuredClone(hit.instance):null,view:structuredClone(view),forced};
  if(!forced){canvas.setPointerCapture(e.pointerId);e.preventDefault();}
 }
 function down(e,forced){
  if(e.button>2||drag)return;canvas.focus();if(e.button===2)suppressContext=false;
  let mode=forced||dragMode(e,node.view.tool,preferences());if(!mode)return;
  let hit=mode==='select'?pick(e):null;
  if(mode==='select'){const id=hit?.instance.id||null;selectFleet(id);hit=objects.find(o=>o.instance.id===id)||null;if(hit)mode='move';}
  // Leave navigation clicks on cube faces uncaptured until movement begins.
  beginDrag(e,mode,hit,forced);
 }
 listen(canvas,'pointerdown',e=>down(e));
 for(const control of body.querySelectorAll('[data-nav-drag]'))listen(control,'pointerdown',e=>{if(e.target.closest('button')&&e.target.closest('button')!==control)return;down(e,control.dataset.navDrag);});
 listen(window,'pointermove',e=>{
  if(!drag)return;const [x,y]=point(e),dx=x-drag.x,dy=y-drag.y;drag.x=x;drag.y=y;
  if(drag.forced){if(Math.hypot(x-drag.startX,y-drag.startY)<3)return;canvas.setPointerCapture(e.pointerId);}
  if(drag.mode==='move'){
   const b=basis(view),scale=metrics(view,width,height).scale,position=instancePosition(drag.before,layout);
   let delta=b.right.map((v,a)=>(v*(x-drag.startX)-b.up[a]*(y-drag.startY))/scale);
   if(drag.axis!==null){
    const p=projectPoint(position,view,width,height),q=projectPoint(position.map((v,a)=>v+(a===drag.axis?1:0)),view,width,height),vx=q&&p?q[0]-p[0]:0,vy=q&&p?q[1]-p[1]:0,length=vx*vx+vy*vy;
    const amount=length>1e-8?((x-drag.startX)*vx+(y-drag.startY)*vy)/length:-(y-drag.startY)/scale;
    delta=[0,0,0];delta[drag.axis]=amount;
   }
   hoverSlot=nearestSlot(e,drag.before.id,drag.axis);
   drag.hit.root.position.fromArray(position.map((v,a)=>v+delta[a]));drag.hit.box.setFromCenterAndSize(drag.hit.root.position,new THREE.Vector3(...layout.slots[drag.before.slot].size));
  }else if(drag.mode==='pan')pan(view,dx,dy,width,height);else if(drag.mode==='zoom'||drag.mode==='dolly')zoom(view,Math.exp(-dy*.01));else if(drag.mode==='orbit')orbit(view,dx,dy,preferences());invalidate();
 });
 function finish(cancel=false,event){
  if(!drag)return;const d=drag,target=!cancel&&d.mode==='move'?(event?nearestSlot(event,d.before.id,d.axis):hoverSlot):null;drag=null;hoverSlot=null;
  if(d.button===2&&Math.hypot(d.x-d.startX,d.y-d.startY)>2)suppressContext=true;
  if(cancel){Object.assign(view,d.view);rebuild();return;}
  if(d.mode==='move'&&Math.hypot(d.x-d.startX,d.y-d.startY)>2){const position=d.hit.root.position.toArray();changeFleet(f=>{f.instances=f.instances.map(i=>i.id===d.before.id?(target!==null?{...i,slot:target,offset:[0,0,0]}:{...i,offset:position.map((v,a)=>v-layout.slots[i.slot].position[a])}):i);});}else{changed();invalidate();}
 }
 listen(window,'pointerup',e=>finish(false,e));listen(window,'pointercancel',()=>finish(true));listen(canvas,'lostpointercapture',()=>{if(drag)finish(true);});listen(window,'blur',()=>finish(true));
 listen(canvas,'wheel',e=>{e.preventDefault();zoom(view,Math.exp(-e.deltaY*.001));changed();invalidate();},{passive:false});
 listen(canvas,'keydown',e=>{
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();removeFleetInstance();}
  if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();finish(true);}
  if(e.key==='Home'||e.key==='f'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();e.stopPropagation();fit();}
 });
 const observer=new ResizeObserver(invalidate);observer.observe(body);const stop=subscribeFleet(rebuild);
 listen(window,'fleet-rebuild',rebuild);
 rebuild();void loadFleet();
 return {id:node.id,draw:invalidate,frame:()=>fit(),frameSelected:()=>fit(true),cancel:()=>finish(true),get navigating(){return !!drag;},key(e,match){if(match('undoPaint')||match('redoPaint')){fleetHistory(match('redoPaint'));return true;}return false;},dispose(){disposed=true;gizmo.remove();clients.delete(node.id);abort.abort();stop();observer.disconnect();cancelAnimationFrame(frame);selection.geometry.dispose();selection.material.dispose();for(const mesh of [guides.grid,...guides.axes]){mesh.geometry.dispose();mesh.material.dispose();}if(!clients.size){stopTextures?.();stopTextures=null;releaseTimer=setTimeout(()=>{releaseCache();skybox?.dispose();skybox=null;},0);}}};
}
