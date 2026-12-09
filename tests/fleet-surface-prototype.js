// Read-only format investigation prototype. Not imported by the application.
import * as THREE from '../src/vendor/three.module.js';
import {DEFAULT_AXIS_MAP} from '../src/avorion/lib/avorion/orientationProfile.js';
import {decodeOrientation,decodeSeams} from '../src/avorion/lib/geometry/wedgeInstances.js';

const rotations=DEFAULT_AXIS_MAP.flatMap(look=>DEFAULT_AXIS_MAP.map(up=>{
 const x=new THREE.Vector3(...look),y=new THREE.Vector3(...up);return new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeBasis(x,y,x.clone().cross(y)));
}));
const sideOf=n=>Math.abs(n.x)>.999?(n.x>0?1:0):Math.abs(n.y)>.999?(n.y>0?3:2):Math.abs(n.z)>.999?(n.z>0?5:4):-1;
function copyVertices(attributes,vertices){return Object.fromEntries(Object.entries(attributes).map(([name,a])=>{
 if(a.instanced)return [name,a];const array=new a.array.constructor(vertices.length*a.size);vertices.forEach((old,i)=>array.set(a.array.subarray(old*a.size,(old+1)*a.size),i*a.size));return [name,{...a,array}];
}));}
export function surfaceBatches(batches){
 const groups=new Map(),output=[],normal=new THREE.Vector3();
 for(const batch of batches){
  // Cutouts and translucent surfaces must not lose their interior/background geometry.
  if(batch.isT||batch.doubleSided||batch.index){output.push(batch);continue;}
  const attributes=batch.attributes,vertexCount=attributes.position.array.length/3;
  if(!batch.instanced){
   const vertices=[];
   for(let v=0;v<vertexCount;v+=3){normal.fromArray(attributes.normal.array,v*3);const side=sideOf(normal),mask=attributes.aEmission.array[v*4+3];if(side>=0&&(mask&(1<<side)))continue;vertices.push(v,v+1,v+2);}
   if(vertices.length)output.push({...batch,attributes:copyVertices(attributes,vertices)});continue;
  }
  // Match exact template attributes, then merge identical exposed-face templates
  // across the original spatial batches. Paint remains per instance.
  const templateKey=JSON.stringify([batch.canonicalLayout,batch.isT,batch.doubleSided,Object.entries(attributes).map(([name,a])=>[name,a.size,a.array.constructor.name,a.instanced?null:Array.from(a.array)])]);
  const localGroups=new Map();
  for(let i=0;i<batch.count;i++){
   const packed=attributes.aEmission.array[i*attributes.aEmission.size+3],discrete=batch.canonicalLayout?.startsWith('discrete'),mask=discrete?decodeSeams(packed):packed,rotation=discrete?rotations[decodeOrientation(packed)]:null,vertices=[];
   for(let v=0;v<vertexCount;v+=3){normal.fromArray(attributes.normal.array,v*3);if(rotation)normal.applyMatrix3(rotation);const side=sideOf(normal);if(side>=0&&(mask&(1<<side)))continue;vertices.push(v,v+1,v+2);}
   if(!vertices.length)continue;const signature=vertices.join(',');let local=localGroups.get(signature);if(!local)localGroups.set(signature,local={vertices,instances:[]});local.instances.push(i);
  }
  for(const [signature,local] of localGroups){
   const key=templateKey+'|'+signature;let group=groups.get(key);if(!group)groups.set(key,group={batch,vertices:local.vertices,pieces:[],count:0,min:[...batch.min],max:[...batch.max]});
   group.pieces.push({batch,instances:local.instances});group.count+=local.instances.length;for(let a=0;a<3;a++){group.min[a]=Math.min(group.min[a],batch.min[a]);group.max[a]=Math.max(group.max[a],batch.max[a]);}
  }
 }
 for(const group of groups.values()){
  const attributes=copyVertices(group.batch.attributes,group.vertices);
  for(const [name,a] of Object.entries(attributes)){
   if(!a.instanced)continue;const array=new a.array.constructor(group.count*a.size);let written=0;
   for(const {batch,instances} of group.pieces){const source=batch.attributes[name].array;for(const i of instances){array.set(source.subarray(i*a.size,(i+1)*a.size),written*a.size);written++;}}
   attributes[name]={...a,array};
  }
  output.push({...group.batch,attributes,count:group.count,min:group.min,max:group.max});
 }
 return output;
}
