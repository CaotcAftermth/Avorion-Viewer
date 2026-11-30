import {smoothSphereValues,sphereVertexKey} from './coverage-sphere-display.js';
import * as THREE from '../vendor/three.module.js';
import {heatColor,CLASS_COLORS,filterSample} from './coverage-sampling.js';
import {polarPoint} from './coverage-polar.js';

// Share values at geodesic vertices, then tessellate only the display surface.
// Picking retains the original analyzed target; interpolation never changes counts.
export function globeSurface(result,metric,limit,{overlapOnly=false,showObstructions=true,smoothHeatmap=true,sphereFalloff=3.5}={}){
 const positions=[],uv=[],sampleMap=[],shared=new Map(),center=new THREE.Vector3(...result.center);
 const key=p=>p.map((n,i)=>Math.round((n-result.center[i])/result.radius*1e7)).join(',');
 // Inside-geometry targets have no count; they must not darken their neighbors.
 for(let i=0;i<result.cells.length;i++)for(const p of result.cells[i].vertices){
  const k=key(p),v=shared.get(k)||{total:0,n:0},s=result.samples[i];if(s.valid){v.total+=s[metric]||0;v.n++;}shared.set(k,v);
 }
 const softened=result.refinement?.sphere&&smoothHeatmap&&sphereFalloff>0?smoothSphereValues(result,metric,limit,sphereFalloff):null;
 const midpoint=(a,b)=>({p:a.p.clone().add(b.p).multiplyScalar(.5).sub(center).normalize().multiplyScalar(result.radius).add(center),value:(a.value+b.value)/2});
 function triangle(a,b,c,index,depth){
  if(depth){const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);triangle(a,ab,ca,index,depth-1);triangle(ab,b,bc,index,depth-1);triangle(ca,bc,c,index,depth-1);triangle(ab,bc,ca,index,depth-1);return;}
  const sample=result.samples[index],row=!sample.valid?5/6:!sample.clear&&sample.unresolved?.length ? .5 : 1/6;
  for(const v of [a,b,c]){positions.push(...v.p);uv.push(Math.max(0,Math.min(1,(softened?.at(v.p.toArray(),v.value)??v.value)/Math.max(1,limit))),row);}sampleMap.push(index);
 }
 for(let i=0;i<result.cells.length;i++){
  const s=result.samples[i];if(overlapOnly&&s.clear<2||!showObstructions&&s.classification==='structurally-obstructed')continue;
  const vertices=result.cells[i].vertices.map((p,j)=>{const v=shared.get(key(p)),actual=result.refinement?.sphere?result.cells[i].vertexSamples?.[j]:null;return {p:new THREE.Vector3(...p).sub(center).normalize().multiplyScalar(result.radius).add(center),value:actual?(actual.valid?actual[metric]||0:0):v.n?v.total/v.n:0};});
  triangle(...vertices,i,result.refinement?.sphere?1:2);
 }
 return {positions,uv,sampleMap};
}

// Boundary-only outlines: adjacent sectors belonging to the same turret do not
// expose the sampling lattice. Each contributor owns its complete sampled field.
export function fanSurface(result,options){
 if(result.refinement)return refinedFanSurface(result,options);
 const positions=[],turretIndices=[],sampleMap=[],edges=[],edgeTurrets=[];
 const fields=result.samples.map(s=>new Set(s.valid&&!(options.overlapOnly&&s.clear<2)?s.contributors.filter(t=>options.metric==='obstructed'?!t.clear:options.metric==='potential'||t.clear).map(t=>t.id):[]));
 const key=p=>p.map((n,i)=>Math.round((n-result.center[i])/result.extent*1e7)).join(','),nodes=new Map();
 for(let i=0;i<result.cells.length;i++)for(const p of result.cells[i].vertices){const k=key(p),node=nodes.get(k)||{n:0,fields:new Map()};node.n++;for(const id of fields[i])node.fields.set(id,(node.fields.get(id)||0)+1);nodes.set(k,node);}
 for(const [index,turret] of result.turrets.entries()){
  const boundary=new Map();
  const addEdge=(a,b)=>{const ka=key(a),kb=key(b);if(ka===kb)return;const k=[ka,kb].sort().join('|');if(boundary.has(k))boundary.delete(k);else boundary.set(k,[a,b]);};
  for(let i=0;i<result.cells.length;i++){
   const cell=result.cells[i],vertices=cell.vertices.map(p=>{const node=nodes.get(key(p));return {p,value:(node.fields.get(turret.id)||0)/node.n};});
   for(const tri of [[0,1,2],[0,2,3]]){
    const input=tri.map(v=>vertices[v]),polygon=[];
    for(let j=0;j<3;j++){
     const a=input[j],b=input[(j+1)%3],inside=a.value>=.5;
     if(inside)polygon.push(a.p);
     if(inside!==(b.value>=.5)){const f=(.5-a.value)/(b.value-a.value);polygon.push(a.p.map((v,k)=>v+(b.p[k]-v)*f));}
    }
    for(let j=1;j<polygon.length-1;j++){for(const p of [polygon[0],polygon[j],polygon[j+1]]){positions.push(...p);turretIndices.push(index);}sampleMap.push(i);}
    if(polygon.length>=3)for(let j=0;j<polygon.length;j++)addEdge(polygon[j],polygon[(j+1)%polygon.length]);
   }
  }
  for(const [a,b] of boundary.values()){edges.push(...a,...b);edgeTurrets.push(index,index);}
 }
 return {positions,turretIndices,sampleMap,edges,edgeTurrets};
}

// Actual sampled classifications replace averaged vertex votes. Transition
// locations use the last tested inside endpoint, not a smoothed midpoint.
function refinedFanSurface(result,options){
 const positions=[],turretIndices=[],sampleMap=[],edges=[],edgeTurrets=[];
 // Only this turret's own unresolved aiming hides its field; other turrets'
 // unresolved targets never blank it.
 const inside=(s,id)=>s.valid&&!s.unresolved?.includes(id)&&!(options.overlapOnly&&s.clear<2)&&s.contributors.some(t=>t.id===id&&(options.metric==='potential'||(options.metric==='obstructed'?!t.clear:t.clear)));
 const edge=(a,b,index)=>{edges.push(...a,...b);edgeTurrets.push(index,index);};
 for(const [index,t] of result.turrets.entries())for(const [i,cell] of result.cells.entries()){
  // At the refinement limit, do not bridge a detected hole merely because
  // all three corners are clear. Small unresolved features stay conservative.
  if(cell.vertexSamples.every(s=>inside(s,t.id))&&cell.probeSamples.some(s=>!inside(s,t.id)))continue;
  const polygon=[];
  for(let j=0;j<3;j++){
   const probes=cell.edgeSamples[j];
   for(let n=0;n<probes.length-1;n++){
    const a=probes[n],b=probes[n+1],ia=inside(a,t.id),ib=inside(b,t.id);
    if(ia)polygon.push({point:a.point,boundary:false});
    if(ia!==ib)polygon.push({point:ia?a.point:b.point,boundary:true});
    if(cell.outer[j]&&ia&&ib)edge(a.point,b.point,index);
   }
  }
  // Remove coincident points while retaining transition flags.
  const clean=[];for(const v of polygon){const last=clean.at(-1);if(last&&last.point.every((n,k)=>n===v.point[k]))last.boundary||=v.boundary;else clean.push(v);}
  if(clean.length>1&&clean[0].point.every((n,k)=>n===clean.at(-1).point[k])){clean[0].boundary||=clean.at(-1).boundary;clean.pop();}
  for(let j=1;j<clean.length-1;j++){for(const v of [clean[0],clean[j],clean[j+1]]){positions.push(...v.point);turretIndices.push(index);}sampleMap.push(i);}
  for(let j=0;j<clean.length;j++){const a=clean[j],b=clean[(j+1)%clean.length];if(a.boundary&&b.boundary)edge(a.point,b.point,index);}
 }
 return {positions,turretIndices,sampleMap,edges,edgeTurrets};
}

// Polar slice display: the total dead-space field (or one focused turret),
// followed by one bearing ring per turret.
export function polarSurface(result,options,limit,turretColor){
 const positions=[],colors=[],sampleMap=[],turretMap=[],patterns=[],edges=[],edgeColors=[],color=new THREE.Color(),extent=result.extent;
 function sector(from,to,r0,r1,hex,index,pattern=0,turretId=null,bounds=null,joins=null){
  const n=Math.max(1,Math.ceil((to-from)/(Math.PI/90)));color.set(hex);
  for(let k=0;k<n;k++){
   const a=from+(to-from)*k/n,b=from+(to-from)*(k+1)/n,radius=(edge,t)=>bounds?bounds[edge][0]*(1-t)+bounds[edge][1]*t:edge?r1:r0,q=[polarPoint(result,a,radius(0,k/n)),polarPoint(result,a,radius(1,k/n)),polarPoint(result,b,radius(1,(k+1)/n)),polarPoint(result,b,radius(0,(k+1)/n))];
   const left=k===0?joins?.[0]?.filter(r=>r>radius(0,0)+1e-10&&r<radius(1,0)-1e-10):[],right=k===n-1?joins?.[1]?.filter(r=>r>radius(0,1)+1e-10&&r<radius(1,1)-1e-10):[];
   const emit=points=>{for(const p of points){positions.push(...p);colors.push(color.r,color.g,color.b);patterns.push(pattern);}sampleMap.push(index);turretMap.push(turretId);};
   if(left?.length||right?.length){
    // Both sides of a shared radial edge use the same vertices. A long edge
    // opposite several short ones otherwise develops rasterization cracks.
    const polygon=[q[0],...(left||[]).map(r=>polarPoint(result,a,r)),q[1],q[2],...(right||[]).slice().reverse().map(r=>polarPoint(result,b,r)),q[3]],center=polarPoint(result,(a+b)/2,(radius(0,(k+.5)/n)+radius(1,(k+.5)/n))/2);
    for(let j=0;j<polygon.length;j++)emit([center,polygon[j],polygon[(j+1)%polygon.length]]);
   }else for(const tri of [[0,1,2],[0,2,3]])emit(tri.map(v=>q[v]));
  }
 }
 function line(points,hex){color.set(hex);for(let i=0;i+1<points.length;i++){edges.push(...points[i],...points[i+1]);edgeColors.push(color.r,color.g,color.b,color.r,color.g,color.b);}}
 const pattern=s=>s.classification==='uncovered'?1:s.classification==='structurally-obstructed'||s.classification==='partially-obstructed'?2:0;
 const dead=s=>s.valid&&s.clear===0&&s.classification!=='unresolved'&&!s.unresolved?.length;
 // Field: radial runs per bearing wedge; the hull (inside geometry) is left open.
 const wedges=new Map();
 result.cells.forEach((c,i)=>{
  if(c.kind==='arc')return;const s=result.samples[i];
  if(!wedges.has(c.bearingIndex))wedges.set(c.bearingIndex,[]);wedges.get(c.bearingIndex).push(i);
 });
 // Match individual state boundaries, not entire contributor/run lists.
 // A change in which turret blocks a region must not break the continuous
 // outer dead-space contour. Unresolved and large discontinuities stay separate.
 const profileKeys=[...wedges.keys()].sort((a,b)=>a-b),displayBounds=new Map(),focused=!!options.focusTurretId;
 // A finite no-aim pocket can lie inside an otherwise eligible sector (for
 // example below the minimum elevation). Keep it hatched without filling the
 // entire outside-arc half of the viewport.
 const eligiblePerimeter=s=>s.potential>0||s.unresolved?.includes(options.focusTurretId);
 const perimeter=result.cells.map((cell,i)=>({cell,sample:result.samples[i],inSector:eligiblePerimeter(result.samples[i])})).filter(x=>x.cell.kind==='arc').sort((a,b)=>a.cell.from-b.cell.from),sectorBearings=new Set(),tau=2*Math.PI;
 // Eligibility at the perimeter is not a sector mask: a thin finite
 // no-aim slit can reach that circle too. Include gaps bounded by the turret's
 // sector on both sides, while leaving its outside-arc hemisphere open.
 if(focused&&Math.abs(perimeter.reduce((n,x)=>n+x.cell.to-x.cell.from,0)-tau)<1e-7){
  const supported=perimeter.map(x=>x.inSector);
  for(let i=0;i<perimeter.length;i++)if(!supported[i]&&supported[(i+perimeter.length-1)%perimeter.length]){
   const gap=[];let width=0,j=i;
   while(!supported[j]){const x=perimeter[j];gap.push(x);width+=x.cell.to-x.cell.from;j=(j+1)%perimeter.length;}
   if(width<Math.PI/2-1e-7&&gap.every(x=>x.sample.valid&&x.sample.classification==='uncovered'&&!x.sample.unresolved?.length))for(const x of gap)x.inSector=true;
  }
 }
 if(focused)for(const [key,list] of wedges){const cell=result.cells[list[0]],angle=(cell.from+cell.to)/2;
  if(perimeter.some(({cell:c,inSector})=>inSector&&((angle-c.from)%tau+tau)%tau<c.to-c.from+1e-9))sectorBearings.add(key);
 }
 const eligible=s=>s.potential>0||s.unresolved?.includes(options.focusTurretId);
 const state=i=>{const sample=result.samples[i];return !sample.valid?'inside':sample.classification==='unresolved'||sample.unresolved?.length?'unknown':sample.clear>0?'covered':!focused?'dead':eligible(sample)?'blocked':sectorBearings.has(result.cells[i].bearingIndex)?'dead':'outside';};
 const transitions=new Map();
 for(const key of profileKeys){
  const list=wedges.get(key),events=[];
  list.forEach(id=>{const cell=result.cells[id];displayBounds.set(id,[[cell.r0,cell.r0],[cell.r1,cell.r1]]);});
  for(let j=1;j<list.length;j++){const before=list[j-1],after=list[j],a=state(before),b=state(after);if(a!==b&&a!=='unknown'&&b!=='unknown')events.push({before,after,r:result.cells[after].r0,signature:a+'>'+b});}
  transitions.set(key,events);
 }
 const touching=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<1e-7;
 // Steep compatible contours can move more than 4% radially between nearby
 // bearings. Join mutually nearest transitions; retain large discontinuities.
 const closest=(event,list)=>{let best=null,distance=Infinity;for(const other of list){const delta=Math.abs(event.r-other.r);if(event.signature!==other.signature||delta>extent*.25)continue;if(delta<distance-1e-9){best=other;distance=delta;}else if(Math.abs(delta-distance)<1e-9)best=null;}return best;};
 for(let k=0;k<profileKeys.length;k++){
  const leftKey=profileKeys[k],rightKey=profileKeys[(k+1)%profileKeys.length],left=wedges.get(leftKey),right=wedges.get(rightKey);
  if(left===right||!touching(result.cells[left[0]].to,result.cells[right[0]].from))continue;
  const a=transitions.get(leftKey),b=transitions.get(rightKey);
  for(const edge of a){const match=closest(edge,b);if(!match||closest(match,a)!==edge)continue;
   const radius=(edge.r+match.r)/2;
   displayBounds.get(edge.before)[1][1]=radius;displayBounds.get(edge.after)[0][1]=radius;
   displayBounds.get(match.before)[1][0]=radius;displayBounds.get(match.after)[0][0]=radius;
  }
 }
 // Contributor changes inside one state are display subdivisions, not new
 // boundaries. Redistribute them inside the joined interval to avoid inverted
 // slivers when a smoothed endpoint moves past an old internal subdivision.
 for(const list of wedges.values()){
  for(let first=0;first<list.length;){let last=first;while(last+1<list.length&&state(list[last+1])===state(list[first]))last++;
   const low=result.cells[list[first]].r0,high=result.cells[list[last]].r1,start=[...displayBounds.get(list[first])[0]],end=[...displayBounds.get(list[last])[1]];
   for(let j=first;j<=last;j++){const cell=result.cells[list[j]],bounds=displayBounds.get(list[j]);for(let side=0;side<2;side++){const a=end[side]>=start[side]?start[side]:low,b=end[side]>=start[side]?end[side]:high;bounds[0][side]=a+(b-a)*(cell.r0-low)/Math.max(1e-12,high-low);bounds[1][side]=a+(b-a)*(cell.r1-low)/Math.max(1e-12,high-low);}}
   first=last+1;
  }
 }
 // Conform neighboring wedge edges even when different contributor lists
 // subdivide an otherwise uniform covered area at different distances.
 const joins=new Map(profileKeys.map(key=>[key,[[],[]]]));
 for(let k=0;k<profileKeys.length;k++){
  const a=profileKeys[k],b=profileKeys[(k+1)%profileKeys.length],left=wedges.get(a),right=wedges.get(b);
  if(left===right||!touching(result.cells[left[0]].to,result.cells[right[0]].from))continue;
  const radii=[...new Set([...left.flatMap(i=>displayBounds.get(i).map(edge=>edge[1])),...right.flatMap(i=>displayBounds.get(i).map(edge=>edge[0]))])].sort((a,b)=>a-b);
  joins.get(a)[1]=radii;joins.get(b)[0]=radii;
 }
 result.cells.forEach((cell,id)=>{if(cell.kind!=='arc'){const sample=result.samples[id];if(focused?sample.valid&&(eligible(sample)||sectorBearings.has(cell.bearingIndex)):dead(sample)){const hex=focused&&sample.clear>0?turretColor(result.turrets.findIndex(t=>t.id===options.focusTurretId)):sample.classification==='unresolved'?CLASS_COLORS.unresolved:'#000000';sector(cell.from,cell.to,cell.r0,cell.r1,hex,id,pattern(sample),null,displayBounds.get(id),joins.get(cell.bearingIndex));}}});
 const boundary=(cell,fromRadius,toRadius,hex)=>{const count=Math.max(1,Math.ceil((cell.to-cell.from)/(Math.PI/180)));line([...Array(count+1)].map((_,k)=>polarPoint(result,cell.from+(cell.to-cell.from)*k/count,fromRadius+(toRadius-fromRadius)*k/count)),hex);};
 // Dead-zone contours: where the clear count crosses k between neighbors.
 const levels=[[1,'#ffffff']],keys=[...wedges.keys()].sort((a,b)=>a-b);
 for(const [k,hex] of levels){
  const differs=(a,b)=>a.valid&&b.valid&&a.classification!=='unresolved'&&b.classification!=='unresolved'&&!a.unresolved?.length&&!b.unresolved?.length&&(a.clear>=k)!==(b.clear>=k);
  for(const [n,list] of keys.map(key=>[key,wedges.get(key)])){
   for(let j=0;j+1<list.length;j++){const a=list[j],b=list[j+1];if(differs(result.samples[a],result.samples[b]))boundary(result.cells[b],...displayBounds.get(b)[0],hex);}
   const next=wedges.get(keys[(keys.indexOf(n)+1)%keys.length]);if(!next||next===list)continue;
   const angle=result.cells[list[0]].to;
   for(const a of list)for(const b of next){const ca=result.cells[a],cb=result.cells[b],r0=Math.max(displayBounds.get(a)[0][1],displayBounds.get(b)[0][0]),r1=Math.min(displayBounds.get(a)[1][1],displayBounds.get(b)[1][0]);if(r1>r0&&differs(result.samples[a],result.samples[b]))line([polarPoint(result,angle,r0),polarPoint(result,angle,r1)],hex);}
  }
 }
 // Individual turret rings retain their identity; there is no aggregate band.
 const step=Math.min(extent*.055,extent*.6/Math.max(1,result.ringCount??result.turrets.length));
 result.cells.forEach((c,i)=>{
  if(c.kind!=='arc'||options.hideRings)return;const s=result.samples[i];
  result.turrets.forEach((t,j)=>{
   if(options.focusTurretId&&t.id!==options.focusTurretId)return;
   const r0=extent*1.12+step*(t.colorIndex??j),r1=r0+step*.72,hit=s.contributors.find(x=>x.id===t.id);
   const hex=hit?(hit.clear?turretColor(j):new THREE.Color(turretColor(j)).multiplyScalar(.45).getStyle()):s.unresolved.includes(t.id)?CLASS_COLORS.unresolved:null;
   if(hex)sector(c.from,c.to,r0,r1,hex,i,hit&&!hit.clear?2:0,t.id);
  });
 });
 return {positions,colors,sampleMap,turretMap,patterns,edges,edgeColors};
}

// Selected coverage is evaluated at the same finite target samples as the
// combined map. Filtering changes contributors, never coordinates or origins.
export function selectedTurretField(result,turretId,turretColor){
 if(!result.polar||!result.turrets.some(t=>t.id===turretId))return {positions:[],colors:[],patterns:[],sampleMap:[],turretMap:[],edges:[],edgeColors:[]};
 const selected={...result,samples:result.samples.map(s=>filterSample(s,[turretId]))};
 return polarSurface(selected,{metric:'clear',focusTurretId:turretId},1,turretColor);
}
