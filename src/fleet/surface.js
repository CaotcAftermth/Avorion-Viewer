// Fleet exterior surfaces preserve native shader attributes while reducing draw calls.
import {buildTexturedModel} from '../avorion/lib/geometry/texturedModel.js';
import {blockSurfaceGeometry} from '../avorion/lib/geometry/blockSurface.js';
import {boundaryTriangles} from '../avorion/lib/geometry/contactCoverage.js';
import {getShadingSpec} from '../avorion/lib/textures/shadingMap.js';
import {blockOpacity,supportsOpacity} from '../block-opacity.js';

const axes=['x','y','z'];
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const area=p=>Math.abs(p.slice(1,-1).reduce((sum,v,i)=>sum+cross(p[0],v,p[i+2]),0))/2;
function subtract(subject,triangle){
 const winding=cross(triangle[0],triangle[1],triangle[2])<0?-1:1,result=[];let inside=subject;
 for(let i=0;i<3&&inside.length>=3;i++){
  const a=triangle[i],b=triangle[(i+1)%3],next=[],outside=[];
  for(let j=0;j<inside.length;j++){
   const p=inside[j],q=inside[(j+1)%inside.length],dp=winding*cross(a,b,p),dq=winding*cross(a,b,q);
   (dp>=0?next:outside).push(p);
   if((dp>=0)!==(dq>=0)){const t=dp/(dp-dq),v=[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])];next.push(v);outside.push(v);}
  }
  if(outside.length>=3)result.push(outside);inside=next;
 }
 return result;
}
function fullyCovered(faces,neighbors){
 const total=faces.reduce((n,f)=>n+area(f),0);if(!total)return false;let pieces=faces;
 for(const triangle of neighbors){pieces=pieces.flatMap(piece=>subtract(piece,triangle));if(!pieces.length)return true;if(pieces.length>256)return false;}
 return pieces.reduce((n,p)=>n+area(p),0)<=total*1e-12;
}
export function strictContactMasks(blocks,profile){
 const planes=Array.from({length:6},()=>new Map()),faces=new Map(),result=new Map();
 const covers=b=>{const spec=getShadingSpec(b.typeIndex);return b.typeIndex!==10&&!spec.translucent&&!spec.cutout&&!(supportsOpacity(b)&&blockOpacity(b)<1);};
 const bounds=b=>axes.map(a=>[Math.fround(b.position[a]-b.size[a]/2),Math.fround(b.position[a]+b.size[a]/2)]);
 const boxes=blocks.map(bounds);
 blocks.forEach((b,i)=>{if(!covers(b))return;for(let side=0;side<6;side++){const key=boxes[i][side>>1][side%2];let list=planes[side].get(key);if(!list)planes[side].set(key,list=[]);list.push(i);}});
 const facesOf=i=>{let value=faces.get(i);if(!value){value=boundaryTriangles(blocks[i],blockSurfaceGeometry(blocks[i],profile).positions);faces.set(i,value);}return value;};
 blocks.forEach((b,i)=>{
  let mask=0;if(b.typeIndex===10){result.set(b.id,0);return;}
  for(let side=0;side<6;side++){
   const axis=side>>1,u=(axis+1)%3,v=(axis+2)%3,neighbors=(planes[side^1].get(boxes[i][axis][side%2])||[]).filter(j=>j!==i&&Math.min(boxes[i][u][1],boxes[j][u][1])>Math.max(boxes[i][u][0],boxes[j][u][0])&&Math.min(boxes[i][v][1],boxes[j][v][1])>Math.max(boxes[i][v][0],boxes[j][v][0]));
   if(neighbors.length&&fullyCovered(facesOf(i)[side],neighbors.flatMap(j=>facesOf(j)[side^1])))mask|=1<<side;
  }
  result.set(b.id,mask);
 });return result;
}
export function buildFleetMergedProxy(source,profile,params){
 const start=performance.now(),masks=strictContactMasks(source.blocks,profile),expanded=buildTexturedModel(source,profile,{...params,instancing:false,displayOnly:true,retainRanges:true}),batches=[];
 let removedTriangles=0;
 try{
  for(const mesh of expanded.group.children.filter(m=>m.userData.textured)){
   const g=mesh.geometry,attributes=g.attributes,vertices=[];
   if(!g.boundingBox)g.computeBoundingBox();
   const strict=new Uint8Array(attributes.position.count);
   for(const [id,ranges] of mesh.userData.ranges)for(const [start,count] of ranges)strict.fill(masks.get(id)||0,start,start+count);
   for(let v=0;v<attributes.position.count;v+=3){
    const nx=attributes.normal.getX(v),ny=attributes.normal.getY(v),nz=attributes.normal.getZ(v),side=Math.abs(nx)>.999?(nx>0?1:0):Math.abs(ny)>.999?(ny>0?3:2):Math.abs(nz)>.999?(nz>0?5:4):-1;
    if(!mesh.material.transparent&&mesh.material.userData.hardwareCull&&side>=0&&(strict[v]&(1<<side))&&[0,1,2].every(k=>attributes.position.array[v*3+(side>>1)]===attributes.position.array[(v+k)*3+(side>>1)])){removedTriangles++;continue;}vertices.push(v,v+1,v+2);
   }
   if(!vertices.length)continue;
   const packed=Object.fromEntries(Object.entries(attributes).map(([name,a])=>{const array=new a.array.constructor(vertices.length*a.itemSize);vertices.forEach((old,i)=>array.set(a.array.subarray(old*a.itemSize,(old+1)*a.itemSize),i*a.itemSize));return [name,{array,size:a.itemSize,instanced:false}];}));
   batches.push({attributes:packed,instanced:false,isT:mesh.material.transparent,doubleSided:!mesh.material.userData.hardwareCull,ranges:[],min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()});
  }
  const model=buildTexturedModel(source,profile,{...params,prepared:batches});model.proxyInfo={preparationMs:performance.now()-start,removedTriangles};return model;
 }finally{expanded.dispose();}
}
