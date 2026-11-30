import {solidAngle} from './coverage-sampling.js';
import * as THREE from '../vendor/three.module.js';
// Refine coverage transitions on the sphere; neighboring leaves share exact
// samples and edge vertices even when they finish at different depths.
export async function refineSphere(sampling,initial,{quality='high',evaluateMany,budget=60000,checkpoint=async()=>{},seeds=[]}={}){
 const center=new THREE.Vector3(...sampling.center),radius=sampling.radius,cache=new Map(),splits=new Map();let count=initial.length,limited=false;
 const key=p=>p.map((v,i)=>Math.round((v-sampling.center[i])/radius*1e10)).join(','),edgeKey=(a,b)=>[key(a),key(b)].sort().join('|');
 const surface=p=>new THREE.Vector3(...p).sub(center).normalize().multiplyScalar(radius).add(center).toArray();
 const mid=(a,b)=>surface(a.map((v,i)=>(v+b[i])/2)),middle=vs=>surface(vs[0].map((_,i)=>vs.reduce((n,v)=>n+v[i],0)/3));
 const state=s=>JSON.stringify([s.valid,[...s.unresolved].sort(),s.contributors.map(t=>[t.id,t.clear]).sort()]);
 initial.forEach(s=>cache.set(key(s.point),s));
 async function probes(points){const missing=new Map();for(const p of points)if(!cache.has(key(p)))missing.set(key(p),p);
  if(count+missing.size>budget){limited=true;return false;}
  const rows=[...missing.entries()];for(let i=0;i<rows.length;i+=512){const chunk=rows.slice(i,i+512),samples=await evaluateMany(chunk.map(r=>r[1]),chunk.map(()=>0));chunk.forEach(([k],j)=>cache.set(k,samples[j]));count+=chunk.length;await checkpoint(count);}
  return true;
 }
 const depth=quality==='high'?4:quality==='medium'?2:0;
 let leaves=sampling.cells.map((cell,i)=>({vertices:cell.vertices.map(surface),point:initial[i].point}));
 if(!await probes(leaves.flatMap(c=>c.vertices)))return {cells:sampling.cells,samples:initial,refinement:{sphere:false,evaluations:count,limited:true,depth,budget}};
 const hasSeed=vs=>seeds.some(d=>{const v=vs.map(p=>new THREE.Vector3(...p).sub(center).normalize()),s=new THREE.Vector3(...d);return v.every((a,i)=>{const normal=a.clone().cross(v[(i+1)%3]),inside=normal.dot(v[(i+2)%3]);return normal.dot(s)*inside>=-1e-12;});});
 for(let level=0;level<depth&&!limited;level++){
  const candidates=leaves.filter(c=>{const samples=[...c.vertices,c.point].map(p=>cache.get(key(p)));return samples.some(s=>state(s)!==state(samples[0]))||hasSeed(c.vertices);});
  if(!candidates.length)break;
  const children=new Map();
  for(const c of candidates){const [a,b,d]=c.vertices,ab=mid(a,b),bd=mid(b,d),da=mid(d,a);children.set(c,[[a,ab,da],[ab,b,bd],[da,bd,d],[ab,bd,da]].map(vertices=>({vertices,point:middle(vertices)})));}
  const next=[...children.values()].flat();if(!await probes(next.flatMap(c=>[...c.vertices,c.point])))break;
  for(const c of candidates)for(let j=0;j<3;j++)splits.set(edgeKey(c.vertices[j],c.vertices[(j+1)%3]),mid(c.vertices[j],c.vertices[(j+1)%3]));
  leaves=leaves.flatMap(c=>children.get(c)||[c]);await checkpoint(count);
 }
 const edge=(a,b)=>{const m=splits.get(edgeKey(a,b));return m?[...edge(a,m).slice(0,-1),...edge(m,b)]:[a,b];};
 const cells=[],samples=[];
 for(const c of leaves){const polygon=c.vertices.flatMap((p,i)=>edge(p,c.vertices[(i+1)%3]).slice(0,-1)),sample=cache.get(key(c.point));
  for(let i=0;i<polygon.length;i++){const vertices=[c.point,polygon[i],polygon[(i+1)%polygon.length]];cells.push({point:c.point,vertices,weight:solidAngle(sampling.center,...vertices),footprint:0,vertexSamples:vertices.map(p=>{const s=cache.get(key(p));return {valid:s.valid,clear:s.clear,potential:s.potential,obstructed:s.obstructed,unresolved:s.unresolved,contributors:s.contributors.map(t=>({id:t.id,clear:t.clear}))};})});samples.push(sample);}
 }
 return {cells,samples,refinement:{sphere:true,evaluations:count,limited,depth,budget}};
}
