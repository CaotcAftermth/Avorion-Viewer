import * as THREE from '../vendor/three.module.js';
import {frame} from './core.js';
import {previewMount,previewSocket,mountReferenceDimensions} from './preview-mount.js';

export function createMountReference(asset,settings){
 const group=new THREE.Group(),mount=previewMount(settings),{width,depth,thickness}=mountReferenceDimensions(asset);group.name='preview-mount-reference';
 if(mount.reference==='plate'){
  const geometry=new THREE.BoxGeometry(width,thickness,depth),materials=[0x555f6b,0x555f6b,0x747e8a,0x414a55,0x606a76,0x606a76].map(color=>new THREE.MeshBasicMaterial({color})),mesh=new THREE.Mesh(geometry,materials);mesh.position.y=-thickness/2;group.add(mesh);
  const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),new THREE.LineBasicMaterial({color:0xa8b2be}));edges.position.copy(mesh.position);group.add(edges);
 }else if(mount.reference==='plane'){
  const geometry=new THREE.PlaneGeometry(width*1.65,depth*1.65);geometry.rotateX(-Math.PI/2);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0x8196ad,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}));group.add(mesh);
  const points=[],w=width*1.65/2,d=depth*1.65/2;
  for(let i=0;i<=8;i++){const x=-w+i*w/4,z=-d+i*d/4;points.push(new THREE.Vector3(x,0,-d),new THREE.Vector3(x,0,d),new THREE.Vector3(-w,0,z),new THREE.Vector3(w,0,z));}
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x91a3b8,transparent:true,opacity:.6})));
 }
 group.applyMatrix4(frame(previewSocket(settings).position,previewSocket(settings).rotation));return group;
}
let current,key;
export function releaseMountReference(){if(current){current.removeFromParent();current.traverse(o=>{o.geometry?.dispose();for(const material of [].concat(o.material||[]))material.dispose();});}current=null;key=null;}
export function syncMountReference(world,scene,output,configureDepth){
 const runtime=scene.turretStudio,asset=runtime?.asset,mount=previewMount(runtime?.settings),next=asset?JSON.stringify([asset.id,scene.revision,asset.attachment,mount]):null;
 if(next!==key){releaseMountReference();key=next;if(asset&&mount.reference!=='none'){current=createMountReference(asset,runtime.settings);current.traverse(o=>{for(const material of [].concat(o.material||[]))configureDepth(material);});world.add(current);}}
 if(current)current.visible=!!(scene.visible&&scene.loaded&&(!output||output.studioEffects&&mount.exportReference));
 return current;
}
