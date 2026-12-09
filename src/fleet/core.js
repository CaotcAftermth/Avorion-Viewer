import * as THREE from '../vendor/three.module.js';
import {makeBlock,makeModel} from '../block-model.js';
import {secondaryColor} from '../block-colors.js';

export const FLEET_DEFAULTS={layout:'linear',count:3,columns:3,radius:100,facing:'parallel',gap:10,spacing:'bounds',horizontal:'center',vertical:'floor',showSnapPoints:true};
const axes=['x','y','z'];
// A fixed numeric record replaces DOM elements, block IDs, XML and edit history.
export function fleetAsset(model,{hidden=new Set(),textureAssignment}={}){
 const blocks=model.blocks.filter(b=>!b.deleted&&(!b.el||b.el.isConnected)&&!hidden.has(b.id));
 if(!blocks.length)throw Error('The model has no visible blocks.');
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const b of blocks)axes.forEach((a,i)=>{min[i]=Math.min(min[i],b.position[a]-b.size[a]/2);max[i]=Math.max(max[i],b.position[a]+b.size[a]/2);});
 const center=min.map((v,i)=>(v+max[i])/2),records=new Float64Array(blocks.length*15);
 blocks.forEach((b,i)=>{const second=secondaryColor(b);records.set([...axes.map((a,j)=>b.position[a]-center[j]),...axes.map(a=>b.size[a]),b.typeIndex,b.materialIndex,b.look,b.up,parseInt(b.color,16),second===undefined?0:parseInt(second,16),second===undefined?0:1,Number.isFinite(b.opacity)?b.opacity:-1,0],i*15);});
 return {version:1,id:crypto.randomUUID(),name:model.fileName.replace(/\.xml$/i,''),records,origin:center,size:[max[0]-min[0],max[2]-min[2],max[1]-min[1]],blockCount:blocks.length,textureAssignment:structuredClone(textureAssignment),shipName:model.doc?.documentElement.getAttribute('name')||model.fileName.replace(/\.xml$/i,'')};
}
export function assetModel(asset){
 const r=asset.records,blocks=[];
 for(let j=0;j<r.length;j+=15){const b=makeBlock({id:'f'+j,position:{x:r[j],y:r[j+1],z:r[j+2]},size:{x:r[j+3],y:r[j+4],z:r[j+5]},typeIndex:r[j+6],materialIndex:r[j+7],look:r[j+8],up:r[j+9],color:r[j+10].toString(16).padStart(8,'0'),secondaryColor:r[j+12]?r[j+11].toString(16).padStart(8,'0'):undefined});if(r[j+13]>=0)b.opacity=r[j+13];blocks.push(b);}
 return makeModel(blocks,asset.name);
}
export function rotatedSize(size,rotation=[0,0,0]){
 const matrix=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)),box=new THREE.Box3(new THREE.Vector3(...size.map(v=>-v/2)),new THREE.Vector3(...size.map(v=>v/2))).applyMatrix4(matrix);
 return box.getSize(new THREE.Vector3()).toArray();
}
export function fleetRotation(instance,settings){
 const rotation=instance?.rotation||[0,0,0];
 if(settings.layout!=='turntable'||settings.facing!=='outward')return rotation;
 const angle=(instance?.slot||0)*2*Math.PI/Math.max(1,Math.floor(settings.count))+Math.PI/2;
 const base=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),angle);
 base.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)));
 const euler=new THREE.Euler().setFromQuaternion(base);return [euler.x,euler.y,euler.z];
}
export function fleetLayout(settings,instances,assets){
 const s={...FLEET_DEFAULTS,...settings},count=Math.max(1,Math.min(1000,Math.floor(s.count))),columns=Math.max(1,Math.min(count,Math.floor(s.columns)));
 const bySlot=new Map(instances.map(i=>[i.slot,i])),rotations=Array.from({length:count},(_,slot)=>fleetRotation(bySlot.get(slot)||{slot},s)),sizes=Array.from({length:count},(_,slot)=>{const i=bySlot.get(slot),asset=assets.find(a=>a.id===i?.assetId);return asset?rotatedSize(asset.size,rotations[slot]):null;});
 const fallback=[0,1,2].map(a=>Math.max(10,...sizes.filter(Boolean).map(v=>v[a]))),dimensions=sizes.map(v=>v||fallback),gap=Math.max(0,s.gap);
 const widths=Array.from({length:s.layout==='grid'?columns:count},(_,c)=>Math.max(...dimensions.filter((_,i)=>s.layout!=='grid'?i===c:i%columns===c).map(v=>v[0])));
 const rows=Math.ceil(count/columns),depths=Array.from({length:rows},(_,r)=>Math.max(...dimensions.slice(r*columns,(r+1)*columns).map(v=>v[1])));
 const offsets=values=>{const out=[0];for(let i=1;i<values.length;i++)out.push(out[i-1]+(s.spacing==='bounds'?(values[i-1]+values[i])/2:0)+gap);const mid=(out[0]+out.at(-1))/2;return out.map(v=>v-mid);};
 const xs=offsets(widths),ys=offsets(depths);
 if(s.spacing==='bounds'&&s.horizontal==='bow')for(let r=1;r<rows;r++)ys[r]=ys[r-1]+depths[r-1]+gap;
 // Solve bounds clearance along a shared layout pitch, including bow offsets.
 // Formation uses occupied slots: empty snap points reserve no ship footprint.
 const forbidden=[];
 const bowOffset=i=>{const angle=s.layout==='turntable'&&s.facing==='outward'?i*2*Math.PI/count+Math.PI/2:0,bow=s.horizontal==='bow'?dimensions[i][1]/2:0;return [-Math.sin(angle)*bow,Math.cos(angle)*bow];};
 const spacingIndices=s.layout==='formation'?sizes.flatMap((v,i)=>v?[i]:[]):Array.from({length:count},(_,i)=>i);
 const spacingPoint=i=>s.layout==='formation'?[i%columns+(Math.floor(i/columns)%2)*.5,Math.floor(i/columns)/2]:[Math.cos(i*2*Math.PI/count),Math.sin(i*2*Math.PI/count)];
 if(['formation','turntable'].includes(s.layout)&&s.spacing==='bounds')for(let a=0;a<spacingIndices.length;a++)for(let b=a+1;b<spacingIndices.length;b++){
  const i=spacingIndices[a],j=spacingIndices[b],pi=spacingPoint(i),pj=spacingPoint(j),oi=bowOffset(i),oj=bowOffset(j);let low=0,high=Infinity;
  for(let axis=0;axis<2;axis++){
   const d=pi[axis]-pj[axis],offset=oi[axis]-oj[axis],extent=(dimensions[i][axis]+dimensions[j][axis])/2+gap;
   if(Math.abs(d)<1e-12){if(Math.abs(offset)>=extent){high=-1;break;}}
   else{const ends=[(-extent-offset)/d,(extent-offset)/d].sort((a,b)=>a-b);low=Math.max(low,ends[0]);high=Math.min(high,ends[1]);}
  }
  if(high>low)forbidden.push([low,high]);
 }
 forbidden.sort((a,b)=>a[0]-b[0]);
 const clearSpacing=requested=>{let r=Math.max(0,requested);for(const [low,high] of forbidden)if(r>=low-1e-9&&r<high)r=high;return r;};
 const minimumRadius=s.layout==='turntable'&&count>1?(s.spacing==='bounds'?clearSpacing(0):gap/(2*Math.sin(Math.PI/count))):0;
 const radius=s.layout==='turntable'?Math.max(minimumRadius,clearSpacing(s.radius)):s.radius;
 // Alternate rows are offset by half a pitch. Equal X/Y half-steps form
 // square diamonds throughout the grid, without a rotated outer envelope.
 const formationStep=s.spacing==='bounds'?(spacingIndices.length>1?clearSpacing(0):(sizes.find(Boolean)?.[0]??10)+gap):gap;
 const slots=dimensions.map((size,i)=>{
  let x=xs[s.layout==='grid'?i%columns:i],y=s.layout==='grid'?ys[Math.floor(i/columns)]:0;
  if(s.layout==='turntable'){x=Math.cos(i*2*Math.PI/count)*radius;y=Math.sin(i*2*Math.PI/count)*radius;}
  if(s.layout==='formation'){
   const row=Math.floor(i/columns),stagger=rows>1?.25:0;
   x=(i%columns-(columns-1)/2+(row%2)*.5-stagger)*formationStep;
   y=(row-(rows-1)/2)*formationStep/2;
  }
  // Bow is native +Z, which is -Y in the viewport. Floor is viewport Z.
  const angle=s.layout==='turntable'&&s.facing==='outward'?i*2*Math.PI/count+Math.PI/2:0,bow=s.horizontal==='bow'?size[1]/2:0;
  const anchor=[x,y,0],position=[x-Math.sin(angle)*bow,y+Math.cos(angle)*bow,s.vertical==='floor'?size[2]/2:0];
  return {index:i,anchor,position,size,rotation:rotations[i]};
 });
 return {slots,radius,minimumRadius};
}
export function instancePosition(instance,layout){return layout.slots[instance.slot].position.map((v,a)=>v+(instance.offset?.[a]||0));}

// Keep existing valid placements; move only ships whose slots were removed.
export function resizeFleetSlots(instances,count){
 if(!Number.isInteger(count)||count<1||count>1000||count<instances.length)throw Error('Slot count must accommodate every placed model.');
 const occupied=new Set(instances.filter(i=>i.slot<count).map(i=>i.slot)),moves=new Map();let next=0;
 for(const instance of instances.filter(i=>i.slot>=count).sort((a,b)=>a.slot-b.slot)){
  while(occupied.has(next))next++;moves.set(instance.id,next);occupied.add(next);
 }
 return moves.size?instances.map(i=>moves.has(i.id)?{...i,slot:moves.get(i.id)}:i):instances;
}
