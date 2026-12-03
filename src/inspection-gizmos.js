import * as THREE from './vendor/three.module.js';
import {nativeToView,viewToNative} from './block-model.js';
import {basis,metrics,cameraPoint,projectCamera} from './navigation.js';
import {spatialOptions,spatialModelBounds} from './spatial-selection.js';
import {sectionOptions,sectionPlanes} from './section-view.js';

export function createInspectionGizmos(scene,view){
 let handles=[],editing=null;
 const project=(point,w,h)=>projectCamera(cameraPoint(nativeToView(point),view,basis(view)),view,w,h);
 function draw(ctx,w,h){
  handles=[];if(!scene.loaded||!scene.visible||view.display?.showOverlays===false)return;
  const section=sectionOptions(view),s=spatialOptions(view);
  if(!(section.enabled&&section.guides)&&!s.visible)return;
  function polygon(points,color){const screen=points.map(p=>project(p,w,h));if(screen.some(p=>!p||p[2]<=0))return;
   ctx.beginPath();screen.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();
  }
  function handle(point,axis,target,side,color){
   const p=project(point,w,h),next=point.slice();next[axis]+=1;const q=project(next,w,h);if(!p||!q||p[2]<=0)return;
   const vector=[q[0]-p[0],q[1]-p[1]];if(Math.hypot(...vector)<.001)return;
   ctx.fillStyle=color;ctx.strokeStyle='#111';ctx.lineWidth=2;ctx.fillRect(p[0]-5,p[1]-5,10,10);ctx.strokeRect(p[0]-5,p[1]-5,10,10);
   handles.push({point:p,vector,axis,target,side});
  }
  const bounds=spatialModelBounds(scene);
  if(section.enabled&&section.guides){
   const axis=['x','y','z'].indexOf(section.axis),other=[0,1,2].filter(i=>i!==axis);
   for(const plane of sectionPlanes(view)){
    const position=-plane.constant/plane.normal.getComponent(axis),points=[[0,0],[1,0],[1,1],[0,1]].map(c=>{
     const p=bounds.getCenter(new THREE.Vector3()).toArray();p[axis]=position;other.forEach((a,i)=>p[a]=c[i]?bounds.max.getComponent(a):bounds.min.getComponent(a));return p;
    });polygon(points,section.color);
   }
   const center=bounds.getCenter(new THREE.Vector3()).toArray();center[axis]=section.position;handle(center,axis,'section',null,section.color);
  }
  if(s.visible){
   for(const axis of [0,1,2])for(const side of ['min','max']){
    const other=[0,1,2].filter(i=>i!==axis),points=[[0,0],[1,0],[1,1],[0,1]].map(c=>{
     const p=s.min.map((v,i)=>(v+s.max[i])/2);p[axis]=s[side][axis];other.forEach((a,i)=>p[a]=c[i]?s.max[a]:s.min[a]);return p;
    });polygon(points,'#80c6ff');
    const center=s.min.map((v,i)=>(v+s.max[i])/2);center[axis]=s[side][axis];handle(center,axis,'spatial',side,'#80c6ff');
   }
  }
 }
 return {draw,hit(x,y){return handles.find(h=>Math.hypot(h.point[0]-x,h.point[1]-y)<=9);},
  begin(handle,x,y,translate=false){editing={handle,x,y,translate,section:structuredClone(view.sectionView),spatial:structuredClone(view.spatialSelection)};},
  move(x,y){if(!editing)return;const {handle,x:startX,y:startY}=editing,{vector,axis,target,side}=handle;
   const delta=((x-startX)*vector[0]+(y-startY)*vector[1])/(vector[0]**2+vector[1]**2);
   if(target==='section')view.sectionView={...sectionOptions(view),position:(editing.section?.position||0)+delta};
   else{const s=spatialOptions({spatialSelection:editing.spatial});
    if(editing.translate){s.min[axis]+=delta;s.max[axis]+=delta;view.spatialSelection=s;}
    else{const next=s[side].slice();next[axis]+=delta;next[axis]=side==='min'?Math.min(next[axis],s.max[axis]):Math.max(next[axis],s.min[axis]);view.spatialSelection={...s,[side]:next};}
   }
  },end(){const target=editing?.handle.target;editing=null;return target;},cancel(){if(editing){view.sectionView=editing.section;view.spatialSelection=editing.spatial;}editing=null;},
  drawVolume(rect,w,h){
   const camera=basis(view),m=metrics(view,w,h),back=viewToNative(camera.back),axis=back.map(Math.abs).indexOf(Math.max(...back.map(Math.abs))),bounds=spatialModelBounds(scene),points=[];
   for(const x of [rect.x,rect.x+rect.width])for(const y of [rect.y,rect.y+rect.height])for(const depth of [bounds.min.getComponent(axis),bounds.max.getComponent(axis)]){
    const origin=new THREE.Vector3(...viewToNative(view.target)).addScaledVector(new THREE.Vector3(...back),m.distance),right=new THREE.Vector3(...viewToNative(camera.right)),up=new THREE.Vector3(...viewToNative(camera.up));
    const dx=x-w/2-view.panX,dy=h/2-y+view.panY;let direction;
    if(view.projection==='orthographic'){origin.addScaledVector(right,dx/m.scale).addScaledVector(up,dy/m.scale);direction=new THREE.Vector3(...back).negate();}
    else direction=new THREE.Vector3(...back).negate().addScaledVector(right,dx/m.focal).addScaledVector(up,dy/m.focal).normalize();
    const distance=(depth-origin.getComponent(axis))/direction.getComponent(axis);points.push(origin.addScaledVector(direction,distance));
   }
   const box=new THREE.Box3().setFromPoints(points);view.spatialSelection={...spatialOptions(view),visible:true,min:box.min.toArray(),max:box.max.toArray()};
  }
 };
}
