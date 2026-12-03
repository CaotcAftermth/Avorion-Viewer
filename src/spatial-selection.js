import * as THREE from './vendor/three.module.js';
import {liveBlocks,viewportHiddenIds} from './ship-structure.js';
const modelBoundsCache=new WeakMap();

export function spatialOptions(view){
 const value=view.spatialSelection||{};
 const vector=(v,fallback)=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v.slice():fallback;
 const a=vector(value.min,[-1,-1,-1]),b=vector(value.max,[1,1,1]);
 return {visible:value.visible===true,rule:value.rule==='contained'?'contained':'intersect',min:a.map((v,i)=>Math.min(v,b[i])),max:a.map((v,i)=>Math.max(v,b[i]))};
}
export function blockWorldBounds(block,transforms){
 const bounds=new THREE.Box3(),matrix=transforms?.get(block.id);
 for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
  const point=new THREE.Vector3(block.position.x+x*block.size.x,block.position.y+y*block.size.y,block.position.z+z*block.size.z);
  if(matrix)point.applyMatrix4(matrix);bounds.expandByPoint(point);
 }
 return bounds;
}
export function spatialModelBounds(scene){
 const key=[scene.model,scene.revision,scene.blockTransforms],cached=modelBoundsCache.get(scene);
 if(cached&&key.every((value,i)=>value===cached.key[i]))return cached.bounds;
 const bounds=new THREE.Box3();for(const block of liveBlocks(scene))bounds.union(blockWorldBounds(block,scene.blockTransforms));
 if(bounds.isEmpty())bounds.set(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1));
 modelBoundsCache.set(scene,{key,bounds});return bounds;
}
export function fitSpatialVolume(scene,view){
 const bounds=spatialModelBounds(scene);view.spatialSelection={...spatialOptions(view),visible:true,min:bounds.min.toArray(),max:bounds.max.toArray()};
 return view.spatialSelection;
}
export function spatialSelectionIds(scene,view){
 const s=spatialOptions(view),volume=new THREE.Box3(new THREE.Vector3(...s.min),new THREE.Vector3(...s.max)),hidden=viewportHiddenIds(scene,view);
 if(!scene.visible)return [];
 return liveBlocks(scene).filter(block=>{
  if(hidden.has(block.id))return false;
  const bounds=blockWorldBounds(block,scene.blockTransforms);
  return s.rule==='contained'?volume.containsBox(bounds):volume.intersectsBox(bounds);
 }).map(block=>block.id);
}
