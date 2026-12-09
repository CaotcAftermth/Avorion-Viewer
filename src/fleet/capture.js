import * as THREE from '../vendor/three.module.js';
import {makeModel,parseAvorionXml} from '../block-model.js';
import {componentEntries} from '../components/core.js';
import {mounts} from '../turrets/mounts.js';
import {sceneSockets} from '../turrets/sockets.js';
import {partMatrices} from '../turrets/core.js';
import {restoreEmbeddedTurrets} from '../turrets/embedded.js';
import {fleetAsset} from './core.js';
import {isThinBlock} from '../ship-structure.js';

// Capture mounted components and posed turret parts as static display geometry.
// Their library/editing metadata never enters the Fleet asset.
export function captureFleetModel(scene,{excludeThinBlocks=false,thinBlockThreshold=scene.thinBlockThreshold??.01}={}){
 const keep=block=>!excludeThinBlocks||!isThinBlock(block,thinBlockThreshold),hidden=new Set(scene.hiddenIds);
 for(const block of scene.model.blocks)if(!keep(block))hidden.add(block.id);
 const asset=fleetAsset(scene.model,{hidden,textureAssignment:scene.textureAssignment}),parts=[];
 const box=a=>new THREE.Box3(new THREE.Vector3(-a.size[0]/2,-a.size[2]/2,-a.size[1]/2),new THREE.Vector3(a.size[0]/2,a.size[2]/2,a.size[1]/2));
 const combined=box(asset).translate(new THREE.Vector3(...asset.origin));
 const add=(blocks,matrix,name)=>{
  blocks=blocks.filter(keep);
  if(!blocks.length)return;const part=fleetAsset(makeModel(blocks,name),{textureAssignment:scene.textureAssignment});
  const transform=matrix.clone().multiply(new THREE.Matrix4().makeTranslation(...part.origin));
  combined.union(box(part).applyMatrix4(transform));parts.push({asset:part,matrix:transform});asset.blockCount+=part.blockCount;
 };
 for(const entry of componentEntries(scene)){
  if(entry.instance.hidden||entry.socket.ancestorHidden||scene.hiddenIds?.has(entry.socket.blockId))continue;
  add(entry.asset.blocks.filter(b=>!b.deleted),entry.matrix,entry.asset.name);
 }
 if(mounts(scene).length){const sockets=sceneSockets(scene);
  for(const mount of mounts(scene)){
   const socket=sockets.find(s=>s.id===mount.socketId);if(!socket||mount.hidden||socket.ancestorHidden||scene.hiddenIds?.has(socket.blockId))continue;
   const matrices=partMatrices(mount.asset,socket,mount),groups=new Map();
   for(const b of mount.asset.blocks){if(b.deleted)continue;const key=mount.asset.parts?.[b.id]||'base';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(b);}
   for(const [key,blocks] of groups)add(blocks,matrices[key],mount.asset.name);
  }
 }
 if(parts.length){
  const center=combined.getCenter(new THREE.Vector3()),delta=new THREE.Vector3(...asset.origin).sub(center),records=asset.records;
  for(let j=0;j<records.length;j+=15){records[j]+=delta.x;records[j+1]+=delta.y;records[j+2]+=delta.z;}
  const size=combined.getSize(new THREE.Vector3());asset.size=[size.x,size.z,size.y];asset.origin=center.toArray();
  const shift=new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z);
  asset.parts=parts.map(p=>({asset:p.asset,matrix:shift.clone().multiply(p.matrix).toArray()}));
 }
 return asset;
}
export async function importFleetXml(file,options){
 const model=parseAvorionXml(await file.text(),file.name,file.size);
 await restoreEmbeddedTurrets(model,{load:async()=>[],add:async asset=>asset});
 return captureFleetModel({model,loaded:true,visible:true,hiddenIds:new Set()},options);
}
