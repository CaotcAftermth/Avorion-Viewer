import * as THREE from '../vendor/three.module.js';
import {frame} from './core.js';

export const MOUNT_ORIENTATIONS=[['top','Top'],['underside','Underside'],['left','Left'],['right','Right'],['front','Front'],['rear','Rear']];
const rotations={top:[0,0,0],underside:[180,0,0],left:[0,0,90],right:[0,0,-90],front:[90,0,0],rear:[-90,0,0]};
export function previewMount(settings={}){
 const value=settings.mount||{};
 return {orientation:Object.hasOwn(rotations,value.orientation)?value.orientation:'top',reference:['plate','plane'].includes(value.reference)?value.reference:'none',exportReference:value.exportReference===true};
}
export function previewSocket(settings={}){return {position:[0,0,0],rotation:rotations[previewMount(settings).orientation].slice()};}
export function mountReferenceDimensions(asset){
 const inverse=frame(asset.attachment.position,asset.attachment.rotation).invert(),bounds=new THREE.Box3();
 for(const block of asset.blocks)if(!block.deleted&&(asset.parts[block.id]||'base')==='base')for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5])bounds.expandByPoint(new THREE.Vector3(block.position.x+x*block.size.x,block.position.y+y*block.size.y,block.position.z+z*block.size.z).applyMatrix4(inverse));
 const size=bounds.isEmpty()?new THREE.Vector3(1,1,1):bounds.getSize(new THREE.Vector3()),width=Math.max(1,size.x*1.3),depth=Math.max(1,size.z*1.3);
 return {width,depth,thickness:Math.max(width,depth)*.055};
}
