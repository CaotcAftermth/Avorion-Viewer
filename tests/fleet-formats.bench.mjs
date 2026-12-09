// Investigation only: compare Fleet storage candidates without changing product code.
import {performance} from 'node:perf_hooks';
import {serialize} from 'node:v8';
import {gzipSync} from 'node:zlib';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.js';
import {makeBlock,makeModel} from '../src/block-model.js';
import {fleetAsset,assetModel} from '../src/fleet/core.js';
import {buildTexturedModel} from '../src/avorion/lib/geometry/texturedModel.js';
import {defaultOrientationProfile} from '../src/avorion/lib/avorion/orientation.js';
import {DEFAULT_GAME_SHADER} from '../src/avorion/types/index.js';
import {decodeSeams} from '../src/avorion/lib/geometry/wedgeInstances.js';
import {unionSolids} from '../src/export/solid.js';
import {surfaceBatches} from './fleet-surface-prototype.js';

const profile=defaultOrientationProfile(),params={...DEFAULT_GAME_SHADER,displayOnly:true,simplified:true,canonicalBoxes:true,canonicalWedges:true,canonicalEndpointBoxes:true,canonicalDiscrete:true};
function fixture(mixed){return makeModel(Array.from({length:20000},(_,i)=>{
 const row=Math.floor(i/200),taper=mixed?.65+.35*Math.sin((row+.5)/100*Math.PI):1,kind=i%10;
 return makeBlock({id:'b'+i,typeIndex:mixed?(kind===0?123:kind===1?124:2):2,materialIndex:i%97===0?3:0,position:{x:((i%20)-9.5)*2*taper,y:(Math.floor(i/20)%10-4.5)*2,z:(row-49.5)*2},size:{x:2*taper,y:2,z:2},color:'ff'+[0x64788f,0x99a0aa,0x34485f,0xd6b767][i%4].toString(16).padStart(6,'0')});
}),'20k '+(mixed?'mixed':'solid')+' fixture');}
function snapshot(model){return model.group.children.filter(m=>m.userData.textured).map(mesh=>{
 const g=mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();
 return {attributes:Object.fromEntries(Object.entries(g.attributes).map(([name,a])=>[name,{array:a.array,size:a.itemSize,instanced:!!a.isInstancedBufferAttribute}])),canonicalLayout:g.userData.canonicalLayout,index:g.index?.array,count:g.instanceCount,instanced:!!mesh.userData.instanced,isT:mesh.material.transparent,doubleSided:!mesh.material.userData.hardwareCull,ranges:[],min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()};
});}
function stats(batches){return {drawBatches:batches.length,triangles:batches.reduce((n,b)=>n+(b.index?.length||b.attributes.position.array.length/3)/3*(b.instanced?b.count:1),0),geometryBytes:batches.reduce((n,b)=>n+(b.index?.byteLength||0)+Object.values(b.attributes).reduce((s,a)=>s+a.array.byteLength,0),0)};}
function storage(value){const packed=serialize(value);return {binaryBytes:packed.byteLength,gzipBytes:gzipSync(packed).byteLength};}
function filterInstances(batches){
 let removed=0;
 const result=batches.flatMap(b=>{
  if(!b.instanced||!['box','endpointBox','discreteBox'].includes(b.canonicalLayout))return [b];
  const emission=b.attributes.aEmission,kept=[];
  for(let i=0;i<b.count;i++){const packed=emission.array[i*emission.size+3],mask=b.canonicalLayout==='discreteBox'?decodeSeams(packed):packed;if(mask===63)removed++;else kept.push(i);}
  if(!kept.length)return [];
  const attributes=Object.fromEntries(Object.entries(b.attributes).map(([name,a])=>{
   if(!a.instanced)return [name,a];const array=new a.array.constructor(kept.length*a.size);kept.forEach((old,i)=>array.set(a.array.subarray(old*a.size,(old+1)*a.size),i*a.size));return [name,{...a,array}];
  }));return [{...b,attributes,count:kept.length}];
 });return {batches:result,removedBoxes:removed};
}
function filterFaces(batches){
 let removed=0,kept=0;
 const result=batches.flatMap(b=>{
  assert.equal(b.instanced,false);const count=b.attributes.position.array.length/3,vertices=[],normal=b.attributes.normal.array,emission=b.attributes.aEmission.array;
  for(let start=0;start<count;start+=3){
   const n=normal.subarray(start*3,start*3+3),axis=Math.abs(n[0])>.999?0:Math.abs(n[1])>.999?1:Math.abs(n[2])>.999?2:-1,side=axis<0?-1:axis*2+(n[axis]>0?1:0),mask=emission[start*4+3];
   const hidden=!b.isT&&!b.doubleSided&&side>=0&&(mask&(1<<side));
   if(hidden){removed++;continue;}kept++;vertices.push(start,start+1,start+2);
  }
  if(!vertices.length)return [];
  const attributes=Object.fromEntries(Object.entries(b.attributes).map(([name,a])=>{const array=new a.array.constructor(vertices.length*a.size);vertices.forEach((old,i)=>array.set(a.array.subarray(old*a.size,(old+1)*a.size),i*a.size));return [name,{...a,array}];}));
  return [{...b,attributes,index:undefined}];
 });return {batches:result,removedTriangles:removed,keptTriangles:kept};
}
const reports=[];
for(const mixed of [false,true]){
 const source=fixture(mixed),asset=fleetAsset(source),palette=[...new Map(source.blocks.map(b=>[b.typeIndex+'|'+b.materialIndex,b])).values()].map(b=>({typeIndex:b.typeIndex,materialIndex:b.materialIndex})),paletteModel={fileName:source.fileName,blocks:palette,bounds:source.bounds},report={fixture:source.fileName,blocks:source.blocks.length,candidates:[]};reports.push(report);
 const row=(name,batches,extra={})=>{const value={version:2,palette,batches,shipName:source.fileName};let restored;const t=performance.now();restored=buildTexturedModel(paletteModel,profile,{...params,prepared:batches});const hydrationMs=performance.now()-t;
  assert.deepEqual(stats(snapshot(restored)),stats(batches));restored.dispose();const result={name,...stats(batches),...storage(value),hydrationMs,...extra};report.candidates.push(result);console.log(source.fileName,JSON.stringify(result));
 };
 const start=performance.now(),current=buildTexturedModel(assetModel(asset),profile,params),buildMs=performance.now()-start,original=snapshot(current);
 report.current={...stats(original),...storage(asset),rebuildMs:buildMs,recordBytes:asset.records.byteLength};console.log(source.fileName,'current',JSON.stringify(report.current));
 row('cached instanced geometry',original,{visual:'Exact original attributes; texture-name manifest/remapping still required for production.'});
 const pruneStart=performance.now(),pruned=filterInstances(original);row('cached instances without enclosed boxes',pruned.batches,{pruneMs:performance.now()-pruneStart,removedBoxes:pruned.removedBoxes});
 const hybridStart=performance.now(),hybrid=surfaceBatches(original);row('cached instanced exterior surfaces',hybrid,{pruneMs:performance.now()-hybridStart,visual:'Conservative fully covered face removal with exact shader attributes and shared exposed-face templates; transparent/cutout batches untouched.'});current.dispose();
 const flatStart=performance.now(),flat=buildTexturedModel(source,profile,{...params,instancing:false}),expanded=snapshot(flat),expandedMs=performance.now()-flatStart;
 const surfaceStart=performance.now(),surface=filterFaces(expanded);row('cached exterior surface mesh',surface.batches,{expandedBuildMs:expandedMs,pruneMs:performance.now()-surfaceStart,removedTriangles:surface.removedTriangles,visual:'Retains every original shader attribute on surviving triangles. Conservative full-contact culling only; sloped/partial/overlapping contacts may remain.'});flat.dispose();
 if(process.argv.includes('--boolean')){
  const t=performance.now();try{const mesh=await unionSolids(source.blocks.map(block=>({block,id:block.id,center:[block.position.x,block.position.y,block.position.z]})),()=>{},0,true,{fillCavities:false,scale:1,maxTriangles:2000000});report.boolean={preparationMs:performance.now()-t,triangles:mesh.indices.length/3,geometryBytes:mesh.positions.byteLength+mesh.indices.byteLength,...storage(mesh),visual:'Existing printable union loses material boundaries, UVs, secondary paint, textures, transparency and shader effects; unsuitable as-is.'};}catch(e){report.boolean={preparationMs:performance.now()-t,error:e.message};}console.log(source.fileName,'boolean',JSON.stringify(report.boolean));
 }
 globalThis.gc?.();
 await mkdir('test-results',{recursive:true});await writeFile('test-results/fleet-format-comparison.json',JSON.stringify({method:'Node CPU/storage prototype on two 20,000-block synthetic fixtures. Geometry bytes include typed vertex/index arrays, not texture pixels or GPU/JS overhead. Binary bytes use an experimental V8 envelope; gzip is a comparison metric, not a proposed format. Hydration uses existing prepared-batch support with a texture type/material palette, not block reconstruction. No product code modified.',reports},null,2));
}
