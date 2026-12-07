import * as THREE from './vendor/three.module.js';
import {blockSurfaceGeometry} from './avorion/lib/geometry/blockSurface.js';
import {defaultOrientationProfile} from './avorion/lib/avorion/orientation.js';
import {liveBlocks,viewportHiddenIds} from './ship-structure.js';
import {visibleTurretBlocks,visibleComponentBlocks} from './turrets/posed-blocks.js';
import {sectionPlanes,sectionOptions} from './section-view.js';
import {textureLibrary} from './avorion/lib/textures/textureLibrary.js';
import {resolveTextureNames} from './avorion/lib/textures/shadingMap.js';
import {blockWorldBounds} from './spatial-selection.js';

// Build a section from the actual triangles. Separate loops preserve openings in
// hollow blocks, while each overlapping block retains its own section contour.
export function sectionLoops(positions,plane,tolerance=1e-6){
 const nodes=new Map(),segments=new Set();
 const key=point=>point.toArray().map(value=>Math.round(value/tolerance)).join(',');
 function connect(a,b){
  const ka=key(a),kb=key(b);
  if(ka===kb)return;
  const id=[ka,kb].sort().join('|');
  if(segments.has(id))return;
  segments.add(id);
  for(const [nodeKey,point,next] of [[ka,a,kb],[kb,b,ka]]){
   if(!nodes.has(nodeKey))nodes.set(nodeKey,{point,links:new Set()});
   nodes.get(nodeKey).links.add(next);
  }
 }
 for(let i=0;i<positions.length;i+=9){
  const triangle=[0,3,6].map(offset=>new THREE.Vector3().fromArray(positions,i+offset));
  const distances=triangle.map(point=>plane.distanceToPoint(point));
  if(!distances.some(d=>d>tolerance)||!distances.some(d=>d < -tolerance))continue;
  const hits=[];
  for(let j=0;j<3;j++){
   const k=(j+1)%3,a=distances[j],b=distances[k];
   if(Math.abs(a)<=tolerance)hits.push(triangle[j]);
   else if(a*b<0)hits.push(triangle[j].clone().lerp(triangle[k],a/(a-b)));
  }
  const unique=[...new Map(hits.map(point=>[key(point),point])).values()];
  if(unique.length===2)connect(...unique);
 }
 const loops=[];
 while(segments.size){
  const edge=segments.values().next().value,[first,second]=edge.split('|');
  const loop=[nodes.get(first).point];
  let previous=first,current=second;
  segments.delete(edge);
  while(current!==first){
   loop.push(nodes.get(current).point);
   const next=[...nodes.get(current).links].find(k=>k!==previous&&segments.has([current,k].sort().join('|')));
   if(!next)break;
   segments.delete([current,next].sort().join('|'));
   previous=current;
   current=next;
  }
  if(current===first&&loop.length>=3)loops.push(loop);
 }
 return loops;
}
export function createSectionGeometry(){
 const group=new THREE.Group(),profile=defaultOrientationProfile();
 let previous=[];
 const textures=new Map();
 function surfaceMaterial(name,options){
  let map=textures.get(name);const image=textureLibrary.images.get(name);
  if(!map&&image){
   map=image.data?new THREE.DataTexture(image.data,image.width,image.height):new THREE.Texture(image);
   map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.needsUpdate=true;textures.set(name,map);
  }
  const material=new THREE.MeshBasicMaterial({map:map||null,vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  material.onBeforeCompile=shader=>{
   shader.uniforms.sectionHatchStrength={value:options.hatch?options.hatchStrength:0};
   shader.uniforms.sectionHatchSpacing={value:options.hatchSpacing};
   shader.fragmentShader='uniform float sectionHatchStrength;\nuniform float sectionHatchSpacing;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float stripe=mod(gl_FragCoord.x+gl_FragCoord.y,sectionHatchSpacing);
    float hatch=1.-smoothstep(1.,2.,stripe);
    diffuseColor.rgb*=.88*(1.-hatch*sectionHatchStrength);`);
  };
  return material;
 }
 function clear(){
  for(const child of group.children){child.geometry.dispose();child.material.dispose();}
  group.clear();
  for(const texture of textures.values())texture.dispose();textures.clear();
 }
 return {group,dispose:clear,update(scene,view,configure){
  const options=sectionOptions(view),planes=sectionPlanes(view);
  group.visible=!!planes.length&&scene.visible;
  if(!group.visible)return;
  const pose=JSON.stringify([...new Set(scene.blockTransforms?.values()||[])].map(m=>m.elements));
  const hidden=viewportHiddenIds(scene,view),signature=[scene.model,scene.revision,scene.appearanceRevision,pose,JSON.stringify(options),textureLibrary.revision,JSON.stringify(scene.textureAssignment),[...hidden].join(','),!!view.display?.blueprint];
  if(signature.every((value,i)=>value===previous[i]))return;
  previous=signature;
  clear();
  const blocks=[...liveBlocks(scene).filter(b=>!hidden.has(b.id)),...visibleTurretBlocks(scene),...visibleComponentBlocks(scene)];
  for(const plane of planes){
   const axis=plane.normal.toArray().findIndex(value=>Math.abs(value)>.5);
   const axes=[0,1,2].filter(i=>i!==axis),edges=[],batches=new Map();
   for(const block of blocks){
    const name=resolveTextureNames(block.typeIndex,block.materialIndex,scene.textureAssignment).albedo||'';
    if(!batches.has(name))batches.set(name,{vertices:[],colors:[],uvs:[],triangleIds:[]});
    const {vertices,colors,uvs,triangleIds}=batches.get(name);
    const color=new THREE.Color(/^([a-f0-9]{8})$/i.test(block.color)?'#'+block.color.slice(2):'#a0a0a0');
    const bounds=blockWorldBounds(block,scene.blockTransforms);
    const distance=plane.distanceToPoint(bounds.getCenter(new THREE.Vector3()));
    const radius=bounds.getSize(new THREE.Vector3()).getComponent(axis)/2;
    if(Math.abs(distance)>=radius)continue;
    const source=block.exportPositions?Float32Array.from(block.exportPositions,(v,i)=>v+block.position[['x','y','z'][i%3]]):blockSurfaceGeometry(block,profile).positions;
    const transform=scene.blockTransforms?.get(block.id),positions=Array.from(source);
    if(transform)for(let i=0;i<positions.length;i+=3)new THREE.Vector3().fromArray(positions,i).applyMatrix4(transform).toArray(positions,i);
    const loops=sectionLoops(positions,plane),flat=loops.map(loop=>loop.map(p=>new THREE.Vector2(p.getComponent(axes[0]),p.getComponent(axes[1]))));
    // Nesting depth identifies holes without assuming input winding.
    const inside=(point,polygon)=>{
     let hit=false;
     for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[i],b=polygon[j];
      if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
     }
     return hit;
    };
    const parents=flat.map((polygon,i)=>flat.map((other,j)=>j!==i&&inside(polygon[0],other)?j:-1).filter(j=>j>=0));
    loops.forEach((loop,i)=>{
     for(let j=0;j<loop.length;j++)edges.push(...loop[j].toArray(),...loop[(j+1)%loop.length].toArray());
     if(parents[i].length%2)return;
     const holes=flat.filter((_,j)=>parents[j].length===parents[i].length+1&&parents[j].includes(i));
     const contour=flat[i].slice(),holesCopy=holes.map(h=>h.slice());
     const points=[...contour,...holesCopy.flat()];
     for(const triangle of THREE.ShapeUtils.triangulateShape(contour,holesCopy)){
      triangleIds.push(block.id);
      for(const index of triangle){
       const point=new THREE.Vector3();
       point.setComponent(axis,-plane.constant/plane.normal.getComponent(axis));
       point.setComponent(axes[0],points[index].x);
       point.setComponent(axes[1],points[index].y);
       vertices.push(...point.toArray());
       colors.push(color.r,color.g,color.b);
       uvs.push(points[index].x/2,points[index].y/2);
      }
     }
    });
   }
   const others=planes.filter(p=>p!==plane);
   const add=(positions,material,line,batch)=>{
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    if(batch){geometry.setAttribute('color',new THREE.Float32BufferAttribute(batch.colors,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uvs,2));}
    material.clippingPlanes=others;
    configure(material);
    const object=line?new THREE.LineSegments(geometry,material):new THREE.Mesh(geometry,material);
    if(!line)object.userData.sectionIds=batch.triangleIds;
    object.renderOrder=line?3:1;
    group.add(object);
   };
   if(options.fill&&!view.display?.blueprint)for(const [name,batch] of batches)if(batch.vertices.length)add(batch.vertices,surfaceMaterial(name,options),false,batch);
   add(edges,new THREE.LineBasicMaterial({color:options.color}),true);
  }
 }};
}
