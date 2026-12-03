import * as THREE from '../vendor/three.module.js';
import {THRUSTER_SEPARATION_CLEARANCE} from '../avorion/lib/geometry/portObstruction.js';

export const COPLANAR_DEFAULTS={angle:1,gap:THRUSTER_SEPARATION_CLEARANCE};
export function coplanarSettings(options={}){
 return {angle:options.blueprintCoplanarAngle??COPLANAR_DEFAULTS.angle,gap:options.blueprintCoplanarGap??COPLANAR_DEFAULTS.gap};
}
export function validateCoplanarSettings(options){
 const {angle,gap}=coplanarSettings(options);
 if(!Number.isFinite(angle)||angle<0||angle>=90)throw Error('Coplanar angle tolerance must be from 0 to less than 90 degrees.');
 if(!Number.isFinite(gap)||gap<0)throw Error('Coplanar acceptable gap must be a finite, nonnegative distance in model units.');
}
const EPS=1e-6;
const overlaps=(a,b)=>a.min.every((v,i)=>v<=b.max[i]&&a.max[i]>=b.min[i]);
function tree(items){
 const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity);
 for(const item of items)for(let i=0;i<3;i++){min[i]=Math.min(min[i],item.min[i]);max[i]=Math.max(max[i],item.max[i]);}
 if(items.length<=12)return {min,max,items};
 const extent=max.map((v,i)=>v-min[i]),axis=extent.indexOf(Math.max(...extent));
 items.sort((a,b)=>(a.min[axis]+a.max[axis])-(b.min[axis]+b.max[axis]));
 const middle=Math.floor(items.length/2);
 return {min,max,left:tree(items.slice(0,middle)),right:tree(items.slice(middle))};
}
function query(node,box,visit){
 if(!overlaps(node,box))return;
 if(node.items){for(const item of node.items)if(overlaps(item,box))visit(item);}
 else{query(node.left,box,visit);query(node.right,box,visit);}
}
function clip(polygon,axis,bound,sign){
 const result=[];
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],da=(a[axis]-bound)*sign,db=(b[axis]-bound)*sign;
  if(da>=0)result.push(a);
  if((da<0)!==(db<0)){const t=da/(da-db);result.push(a.map((v,k)=>v+(b[k]-v)*t));}
 }
 return result;
}
// Subtract only the portions covered on the OUTSIDE of each triangle edge.
// This handles unequal block sizes, T junctions and overlaps without moving any
// source vertices or joining disconnected surfaces merely sharing a plane.
export function coplanarEdges(positions,{angle=COPLANAR_DEFAULTS.angle,gap=COPLANAR_DEFAULTS.gap,silhouettes}={}){
 validateCoplanarSettings({blueprintCoplanarAngle:angle,blueprintCoplanarGap:gap});
 const triangles=[],a=new THREE.Vector3(),b=new THREE.Vector3();
 for(let i=0;i<positions.length;i+=9){
  const points=[0,3,6].map(k=>new THREE.Vector3().fromArray(positions,i+k));
  const normal=a.subVectors(points[1],points[0]).cross(b.subVectors(points[2],points[0])).clone();
  if(normal.lengthSq()<1e-24)continue;normal.normalize();
  triangles.push({points,normal,min:[0,1,2].map(k=>Math.min(...points.map(p=>p.getComponent(k)))),max:[0,1,2].map(k=>Math.max(...points.map(p=>p.getComponent(k))))});
 }
 if(!triangles.length)return new Float32Array();
 const index=tree(triangles.slice()),cos=Math.cos(angle*Math.PI/180),out=[],seen=new Set();
 for(const triangle of triangles)for(let edge=0;edge<3;edge++){
  const start=triangle.points[edge],end=triangle.points[(edge+1)%3],direction=end.clone().sub(start),length=direction.length();
  if(length<EPS)continue;direction.divideScalar(length);
  const outside=direction.clone().cross(triangle.normal),padding=gap+EPS*4;
  const box={min:start.toArray().map((v,i)=>Math.min(v,end.getComponent(i))-padding),max:start.toArray().map((v,i)=>Math.max(v,end.getComponent(i))+padding)},covered=[];
  query(index,box,other=>{
   const alignment=triangle.normal.dot(other.normal);
   if(other===triangle)return;
   if(Math.abs(alignment)<cos-1e-12){
    // A small slope can exceed the angle setting yet differ by less than the
    // accepted physical gap. Check both entire triangles against the opposite
    // plane, rather than just their shared edge (every sharp corner shares one).
    if(gap<=0||alignment<=1e-8||
     !other.points.every(p=>Math.abs(a.subVectors(p,triangle.points[0]).dot(triangle.normal))<=gap+EPS)||
     !triangle.points.every(p=>Math.abs(a.subVectors(p,other.points[0]).dot(other.normal))<=gap+EPS))return;
   }
   let polygon=other.points.map(p=>{const delta=p.clone().sub(start);return [delta.dot(direction),delta.dot(outside),delta.dot(triangle.normal)];});
   // Opposing faces at a block connection are buried surfaces. Suppress their
   // edges too, otherwise their creases would redraw the seam just removed
   // from the exterior faces. They cover the inside rather than outside strip.
   if(alignment<0)polygon=polygon.map(([x,y,z])=>[x,-y,z]);
   // A narrow strip beyond the edge admits exact contact and the chosen gap.
   // The plane-distance bounds also prevent a parallel, distant deck hiding it.
   for(const [axis,bound,sign] of [[1,EPS*.25,1],[1,gap+EPS,-1],[2,-gap-EPS,1],[2,gap+EPS,-1]]){
    polygon=clip(polygon,axis,bound,sign);if(!polygon.length)return;
   }
   const low=Math.max(0,Math.min(...polygon.map(p=>p[0]))-EPS*2),high=Math.min(length,Math.max(...polygon.map(p=>p[0]))+EPS*2);
   if(high>low){
    covered.push([low,high]);
    // Even a smoothed crease remains a contour when its faces straddle the
    // viewing direction. Keep these separately for camera-dependent GPU culling.
    if(silhouettes&&alignment>0&&alignment<1-1e-10)silhouettes.push({start:start.clone().addScaledVector(direction,low).toArray(),end:start.clone().addScaledVector(direction,high).toArray(),normalA:triangle.normal.toArray(),normalB:other.normal.toArray()});
   }
  });
  covered.sort((a,b)=>a[0]-b[0]);let cursor=0;
  const emit=(low,high)=>{
   // A tolerated step can leave tiny pieces of its connecting face behind.
   // Trim those remnants only on joined edges; isolated short outlines survive.
   if(high-low<EPS*4||covered.length&&high-low<=gap+EPS)return;
   const p=start.clone().addScaledVector(direction,low).toArray(),q=start.clone().addScaledVector(direction,high).toArray();
   const key=[p,q].map(v=>v.map(n=>Math.round(n/EPS)).join(',')).sort().join('|');
   if(!seen.has(key)){seen.add(key);out.push(...p,...q);}
  };
  for(const [low,high] of covered){if(low>cursor)emit(cursor,low);cursor=Math.max(cursor,high);}
  emit(cursor,length);
 }
 return new Float32Array(out);
}
