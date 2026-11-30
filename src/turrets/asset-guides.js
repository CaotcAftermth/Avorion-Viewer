import {previewSocket} from './preview-mount.js';
import * as THREE from '../vendor/three.module.js';
import {createInstance,partMatrices,frame} from './core.js';

// Distinct from the world axis colors (red X, green Y, blue Z) and the cyan muzzles.
export const ROTATION_AXIS_COLORS={yaw:0xff40f5,pitch:0xffd500};
export const ATTACHMENT_COLOR=0xa6ff32;
function outlinedGuide(points,radius,color){
 const group=new THREE.Group(),curve=points.length===2?new THREE.LineCurve3(points[0],points[1]):new THREE.CatmullRomCurve3(points);
 for(const [shade,width,layer] of [[0x100b13,radius*1.8,20],[color,radius,21]]){const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(1,points.length*2),width,6,false),new THREE.MeshBasicMaterial({color:shade,depthTest:false,depthWrite:false}));mesh.userData.guideLayer=layer;group.add(mesh);}
 return group;
}
function rotationRing(name,origin,direction,radius,color){
 const u=new THREE.Vector3().crossVectors(direction,Math.abs(direction.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0)).normalize(),v=new THREE.Vector3().crossVectors(direction,u);
 // A 300 degree arc with an arrowhead shows the positive rotation direction.
 const points=[];for(let i=0;i<=40;i++){const a=i/40*Math.PI*5/3;points.push(origin.clone().addScaledVector(u,Math.cos(a)*radius).addScaledVector(v,Math.sin(a)*radius));}
 const ring=new THREE.Group();ring.name=name+'-ring';
 ring.add(outlinedGuide(points,radius*.045,color));
 const end=points.at(-1),tangent=end.clone().sub(points.at(-2)).normalize(),head=radius*.35,side=new THREE.Vector3().crossVectors(direction,tangent).normalize();
 const tip=end.clone().addScaledVector(tangent,head*.6);
 ring.add(outlinedGuide([end.clone().addScaledVector(side,head*.45),tip,end.clone().addScaledVector(side,-head*.45)],radius*.045,color));
 return ring;
}

export function createAssetGuides(asset){
 const group=new THREE.Group(),instance=createInstance(asset.id,'origin','guides');
 Object.assign(instance,asset.editorPose||{});instance.turretSize=asset.sourceSize||1;
 const matrices=partMatrices(asset,previewSocket(asset.simulation),instance);
 const size=Math.max(.5,asset.sourceSize||2);
 if(asset.editorGuides?.attachment){
  const marker=new THREE.Group();marker.name='attachment-point';
  marker.applyMatrix4(matrices.base.clone().multiply(frame(asset.attachment.position,asset.attachment.rotation)));
  // Real geometry supplies a visible dark outline even where WebGL lines are 1 px.
  for(const [color,thickness,layer] of [[0x101510,.012,20],[ATTACHMENT_COLOR,.006,21]]){
   const material=new THREE.MeshBasicMaterial({color,depthTest:false,depthWrite:false});
   for(let axis=0;axis<3;axis++){const cross=new THREE.Mesh(new THREE.CylinderGeometry(size*thickness,size*thickness,size*.48,8),material);if(axis===0)cross.rotation.z=Math.PI/2;if(axis===2)cross.rotation.x=Math.PI/2;cross.userData.guideLayer=layer;marker.add(cross);}
   const ring=new THREE.Mesh(new THREE.TorusGeometry(size*.18,size*thickness,8,48),material);ring.rotation.x=Math.PI/2;ring.userData.guideLayer=layer;marker.add(ring);
   const center=new THREE.Mesh(new THREE.SphereGeometry(size*thickness*3,12,8),material);center.userData.guideLayer=layer;marker.add(center);
  }
  group.add(marker);
 }
 if(asset.editorGuides?.axes)for(const [name,pivot,matrix,color] of [['yaw',asset.yaw,matrices.base,ROTATION_AXIS_COLORS.yaw],['pitch',asset.pitch,matrices.body,ROTATION_AXIS_COLORS.pitch]]){
  const origin=new THREE.Vector3(...pivot.position).applyMatrix4(matrix),direction=new THREE.Vector3(...pivot.axis).transformDirection(matrix);
  // Dashed shaft plus a ring around it: reads as "rotates about this line",
  // unlike the solid red/green/blue world axes.
  const shaft=new THREE.Group();shaft.name=name+'-axis';
  for(let start=-.6;start<.6;start+=.12)shaft.add(outlinedGuide([origin.clone().addScaledVector(direction,size*start),origin.clone().addScaledVector(direction,size*Math.min(.6,start+.075))],size*.01,color));group.add(shaft);
  const arrow=new THREE.Group();arrow.name=name+'-direction';
  for(const [shade,radius,height,layer] of [[0x100b13,size*.045,size*.14,20],[color,size*.025,size*.11,21]]){const cone=new THREE.Mesh(new THREE.ConeGeometry(radius,height,12),new THREE.MeshBasicMaterial({color:shade,depthTest:false,depthWrite:false}));cone.position.copy(origin).addScaledVector(direction,size*.6);cone.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);cone.userData.guideLayer=layer;arrow.add(cone);}group.add(arrow);
  group.add(rotationRing(name,origin,direction,size*.22,color));
 }
 if(asset.editorGuides?.muzzles){
  const positions=(asset.muzzlePositions||[]).map(p=>p.map((v,i)=>v+(asset.native?.offsets?.barrel?.[i]||0)));
  for(const id of asset.muzzles||[]){const b=asset.blocks.find(b=>b.id===id);if(b)positions.push([b.position.x,b.position.y,b.position.z]);}
  for(const p of positions){const marker=new THREE.Mesh(new THREE.SphereGeometry(size*.025,12,8),new THREE.MeshBasicMaterial({color:0x66ffff,depthTest:false,depthWrite:false}));marker.position.copy(new THREE.Vector3(...p).applyMatrix4(matrices.barrel));marker.name='muzzle-position';group.add(marker);}
 }
 group.traverse(o=>{o.renderOrder=o.userData.guideLayer??20;if(o.material){o.material.depthTest=false;o.material.depthWrite=false;}});
 group.userData.initial=matrices;for(const child of group.children){child.updateMatrix();child.userData.initialMatrix=child.matrix.clone();}
 return group;
}

let current,key;
export function releaseAssetGuides(){if(current){current.removeFromParent();current.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}current=null;key=null;}
export function syncAssetGuides(world,scene,visible){
 const asset=scene.turretEditorAsset;
 const next=asset?JSON.stringify([asset.editorGuides,asset.attachment,asset.yaw,asset.pitch,asset.muzzlePositions,asset.muzzles,asset.sourceSize]):null;
 if(next!==key){releaseAssetGuides();key=next;if(asset){current=createAssetGuides(asset);world.add(current);}}
 if(current&&asset){const pose={...createInstance(asset.id,'origin','guides'),...(scene.turretStudio?.pose||asset.editorPose),turretSize:asset.sourceSize||1};const matrices=partMatrices(asset,previewSocket(asset.simulation),pose);for(const child of current.children){const part=(child.name.startsWith('yaw')||child.name==='attachment-point')?'base':child.name.startsWith('pitch')?'body':'barrel';child.matrixAutoUpdate=false;child.matrix.copy(matrices[part]).multiply(current.userData.initial[part].clone().invert()).multiply(child.userData.initialMatrix);}}
 if(current)current.visible=!!visible&&scene.visible&&scene.loaded;
}
