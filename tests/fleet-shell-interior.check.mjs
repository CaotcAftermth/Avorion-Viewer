// Known interiors, rather than exterior renders or aggregate triangle counts.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {makeBlock,makeModel} from '../src/block-model.js';
import {fleetAsset} from '../src/fleet/core.js';
import {buildFleetRender} from '../src/fleet/render-cache.js';
import {defaultOrientationProfile} from '../src/avorion/lib/avorion/orientation.js';
import {DEFAULT_GAME_SHADER} from '../src/avorion/types/index.js';
import {prepareExport} from '../src/export/pipeline.js';
const cube=(center,size)=>makeBlock({position:{x:center[0],y:center[1],z:center[2]},size:{x:size[0],y:size[1],z:size[2]}});
const inBox=(point,center,size)=>point.every((v,a)=>Math.abs(v-center[a])<size[a]/2-1e-8);
const outer={center:[0,0,0],size:[10,10,10]};
const walls=[-1,1].flatMap(sign=>[cube([sign*4.5,0,0],[1,10,10]),cube([0,sign*4.5,0],[8,1,10]),cube([0,0,sign*4.5],[8,8,1])]);
const cases=[
 {name:'Block fully enclosed in a solid block',blocks:[cube([0,0,0],[10,10,10]),cube([0,0,0],[2,2,2])],inside:p=>inBox(p,outer.center,outer.size)},
 {name:'Overlapping blocks',blocks:[cube([0,0,0],[4,4,4]),cube([1,0,0],[4,4,4])],inside:p=>inBox(p,[0,0,0],[4,4,4])||inBox(p,[1,0,0],[4,4,4])},
 {name:'Partially covered contact face',blocks:[cube([0,0,0],[4,4,4]),cube([4,0,0],[4,2,2])],inside:p=>inBox(p,[0,0,0],[4,4,4])||inBox(p,[4,0,0],[4,2,2])},
 {name:'Sealed room with a floating block inside',blocks:[...walls,cube([0,0,0],[1,1,1])],inside:p=>inBox(p,outer.center,outer.size)}
];
function inspect(triangles,inside){
 let fullyInternal=0,partlyInternal=0,degenerate=0;
 for(const triangle of triangles){
  const [a,b,c]=triangle,u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...normal);
  if(length<1e-10){degenerate++;continue;}let buried=0,samples=0;
  for(let i=1;i<8;i++)for(let j=1;j<8-i;j++){
   const p=a.map((v,k)=>v*(1-(i+j)/8)+b[k]*i/8+c[k]*j/8),delta=normal.map(v=>v/length*1e-5);samples++;
   if(inside(p.map((v,k)=>v+delta[k]))&&inside(p.map((v,k)=>v-delta[k])))buried++;
  }
  if(buried===samples)fullyInternal++;else if(buried)partlyInternal++;
 }
 return {triangles:triangles.length,fullyInternalTriangles:fullyInternal,partlyInternalTriangles:partlyInternal,degenerate};
}
const reports=[];
for(const fixture of cases){
 const source=makeModel(fixture.blocks,fixture.name),asset=fleetAsset(source),model=buildFleetRender(asset,defaultOrientationProfile(),{...DEFAULT_GAME_SHADER,displayOnly:true,simplified:true}),triangles=[];
 try{
  for(const mesh of model.group.children.filter(m=>m.isMesh)){const g=mesh.geometry,p=g.attributes.position,index=g.index;for(let i=0;i<(index?.count||p.count);i+=3)triangles.push([0,1,2].map(j=>{const n=index?index.getX(i+j):i+j;return [p.getX(n),p.getY(n),p.getZ(n)].map((v,a)=>v+asset.origin[a]);}));}
  const shell=await prepareExport({version:1,fileName:fixture.name,placement:'displayed',blocks:source.blocks,warnings:[]},{format:'stl',mode:'shell',longest:100,budget:128,unitScale:1,cleanup:true,includeTransparent:true,tolerance:0,fillCavities:true});
  const shellTriangles=[];for(const object of shell.objects){const g=shell.geometries[object.geometry];for(let i=0;i<g.indices.length;i+=3)shellTriangles.push([0,1,2].map(j=>[0,1,2].map(a=>g.positions[g.indices[i+j]*3+a]+object.translation[a])));}
  const result={fixture:fixture.name,fleet:inspect(triangles,fixture.inside),shell:inspect(shellTriangles,fixture.inside),shellDownloadable:shell.downloadable};reports.push(result);
  assert.ok(result.fleet.fullyInternalTriangles+result.fleet.partlyInternalTriangles>0);assert.equal(result.shell.fullyInternalTriangles+result.shell.partlyInternalTriangles,0);console.log(JSON.stringify(result));
 }finally{model.dispose();}
}
await mkdir('test-results',{recursive:true});await writeFile('test-results/fleet-shell-interiors.json',JSON.stringify({method:'Production Fleet mesh and production printable shell, fill cavities enabled, no simplification. Fixtures have analytically known solid interiors. Each triangle is tested at 21 interior barycentric samples, offset 0.00001 native units to both sides of its plane. Both offsets inside the desired filled solid marks an internal surface. Fully internal means all sampled points are internal; partly internal means at least one. This proves concrete retained interiors on these fixtures; it does not certify arbitrary Tachi export meshes free of remnants.',reports},null,2));
