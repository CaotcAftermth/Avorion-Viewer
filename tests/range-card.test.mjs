import {coverageTypes} from '../src/turrets/coverage-types.js';
import {polarSampling,polarSlice} from '../src/turrets/coverage-polar.js';
import {coverageOutline} from '../src/turrets/coverage-outline.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.js';
import {polarSurface,selectedTurretField} from '../src/turrets/coverage-surface.js';
import {syncCoverage,pickCoverage,releaseCoverage,clearCoverageFocus} from '../src/turrets/coverage-render.js';
import {ensureCoverage} from '../src/turrets/coverage-state.js';
import {makeModel,makeBlock} from '../src/block-model.js';
export function fixture(){
 const sample=(classification,contributors=[])=>({valid:true,classification,clear:contributors.filter(t=>t.clear).length,potential:contributors.length,obstructed:contributors.filter(t=>!t.clear).length,contributors,unresolved:[],point:[10,0,0],polar:{bearing:0,infinite:true}});
 return {mode:'slice',polar:{},center:[0,0,0],origin:[0,0,0],axes:[0,2,1],extent:10,turrets:[{id:'t',position:[2,0,1]}],warnings:[],cells:[{kind:'field',bearingIndex:0,from:0,to:.4,r0:0,r1:10},{kind:'field',bearingIndex:1,from:.4,to:.8,r0:0,r1:10},{kind:'arc',from:0,to:.4},{kind:'arc',from:.4,to:.8}],samples:[sample('uncovered'),sample('structurally-obstructed',[{id:'t',clear:false}]),sample('covered',[{id:'t',clear:true}]),sample('structurally-obstructed',[{id:'t',clear:false}])]};
}
test('Range-card geometry classifies hatching and maps ring triangles to the source turret',()=>{const result=fixture(),data=polarSurface(result,{metric:'clear',showObstructions:true},5,()=> '#e9aa44');assert.equal(data.patterns.length,data.positions.length/3);assert.equal(data.turretMap.length,data.sampleMap.length);assert.ok(data.patterns.includes(1));assert.ok(data.patterns.includes(2));assert.ok(data.turretMap.includes('t'));assert.ok(data.turretMap.includes(null));});
test('Selected field uses finite targets in ship coordinates instead of a translated infinity fan',()=>{
 const result=fixture(),before=JSON.stringify(result),field=selectedTurretField(result,'t',()=>'#88bbdd');
 assert.ok(field.sampleMap.some(i=>result.cells[i].kind==='field'));assert.equal(JSON.stringify(result),before);
 const moved={...result,turrets:[{...result.turrets[0],position:[200,0,100]}]};assert.deepEqual(selectedTurretField(moved,'t',()=>'#88bbdd').positions,field.positions,'moving the visual mount does not translate sampled coverage');
 assert.equal(selectedTurretField(result,'missing',()=>'#fff').positions.length,0);
});

test('Ring picking works with inspection off and selected envelope refreshes after recoloring',()=>{
 const Previous=globalThis.Worker;globalThis.Worker=class{postMessage(){}terminate(){}};
 try{const model=makeModel([makeBlock()]);model.turretMounts=[{id:'t'}];const scene={model,loaded:true,visible:true,revision:0,showFireCoverage:true,selectedIds:new Set(),hiddenIds:new Set(),weaponCoverage:{mode:'slice',inspect:false}},state=ensureCoverage(scene);state.result=fixture();scene.coverageTypeKey=coverageTypes(scene,state.result)[0].key;ensureCoverage(scene);state.result=fixture();state.final=true;const world=new THREE.Scene(),group=syncCoverage(world,scene,{},()=>{});group.updateMatrixWorld(true);
 const ray=new THREE.Raycaster(new THREE.Vector3(11.35*Math.cos(.2),10,11.35*Math.sin(.2)),new THREE.Vector3(0,-1,0));const hit=pickCoverage(ray,scene);assert.equal(hit.turretId,'t');scene.coverageInspection=hit;syncCoverage(world,scene,{},()=>{});assert.ok(group.children.some(o=>o.userData.result?.cells===state.result.cells));scene.weaponCoverage.colors={t:'#ff0000'};syncCoverage(world,scene,{},()=>{});assert.ok(group.children.some(o=>o.userData.result?.cells===state.result.cells));
 assert.equal(group.children.find(o=>o.isMesh).visible,false);assert.equal(pickCoverage(ray,scene)?.turretId,'t');assert.equal(clearCoverageFocus(scene),true);syncCoverage(world,scene,{},()=>{});assert.ok(group.children.every(o=>o.visible));assert.equal(clearCoverageFocus(scene),false);
 const shader={vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader};group.children.find(o=>o.isMesh).material.onBeforeCompile(shader);assert.match(shader.fragmentShader,/fwidth\(coordinate\)/);assert.match(shader.fragmentShader,/sRGBTransferOETF/);
 }finally{releaseCoverage();globalThis.Worker=Previous;}
});

test('Interior contains only total dead space and no aggregate count band',()=>{
 const result=fixture();result.cells.push({kind:'field',bearingIndex:2,from:.8,to:1.2,r0:0,r1:10});result.samples.push({...result.samples[2],classification:'partially-obstructed',clear:1,obstructed:1});
 const surface=polarSurface(result,{metric:'potential',overlapOnly:true,showObstructions:false},5,()=>'#ff0000');
 for(let face=0;face<surface.sampleMap.length;face++){
  const cell=result.cells[surface.sampleMap[face]],sample=result.samples[surface.sampleMap[face]];
  if(cell.kind==='arc')assert.equal(surface.turretMap[face],'t','no anonymous aggregate ring triangles');
  else assert.equal(sample.clear,0,'a location covered by even one turret is left open');
 }
 assert.ok(!surface.sampleMap.includes(4));
 for(let face=0;face<surface.sampleMap.length;face++)for(let v=0;v<3;v++){const index=(face*3+v)*3,radius=Math.hypot(surface.positions[index],surface.positions[index+2]);assert.ok(radius<=10.00001||radius>=11.19999,'the former aggregate band is empty');}
});
test('Unresolved field samples are not presented as confirmed dead space',()=>{const result=fixture();result.samples[0].unresolved=['t'];result.samples[1].classification='unresolved';const surface=polarSurface(result,{metric:'clear'},5,()=>'#ff0000');assert.ok(surface.sampleMap.every(i=>result.cells[i].kind==='arc'));});

test('Dead-space backing is black and matching contours join across different contributor runs',()=>{
 const result=fixture(),dead={...result.samples[1]},clear={...result.samples[2]};
 result.cells=[{kind:'field',bearingIndex:0,from:0,to:.1,r0:0,r1:5},{kind:'field',bearingIndex:0,from:0,to:.1,r0:5,r1:10},{kind:'field',bearingIndex:1,from:.1,to:.2,r0:0,r1:3},{kind:'field',bearingIndex:1,from:.1,to:.2,r0:3,r1:5.2},{kind:'field',bearingIndex:1,from:.1,to:.2,r0:5.2,r1:10}];
 result.samples=[dead,clear,dead,{...dead,contributors:[{id:'another',clear:false}]},clear];result.turrets=[];
 const data=polarSurface(result,{},5,()=>'#ff0000');assert.ok(data.colors.every(c=>c===0));
 const left=[],right=[];for(let i=0;i<data.positions.length;i+=3){const x=data.positions[i],z=data.positions[i+2];if(Math.abs(Math.atan2(z,x)-.1)<1e-8)(data.sampleMap[Math.floor(i/9)]===0?left:right).push(Math.hypot(x,z));}
 assert.ok(left.some(r=>Math.abs(r-5.1)<1e-7));assert.ok(right.some(r=>Math.abs(r-5.1)<1e-7));
 assert.ok(data.sampleMap.every(i=>result.samples[i].clear===0));
});

test('Dead-space contours use antialiased screen-space ribbons rather than native GL lines',()=>{const outline=coverageOutline([0,0,0,1,0,1],[1,1,1,1,1,1]);try{assert.equal(outline.isMesh,true);assert.equal(outline.geometry.instanceCount,1);assert.match(outline.material.fragmentShader,/fwidth\(lateral\)/);assert.match(outline.material.fragmentShader,/opacity\*alpha/);outline.onBeforeRender({getCurrentViewport:v=>v.set(0,0,1920,1080)});assert.deepEqual(outline.material.uniforms.resolution.value.toArray(),[1920,1080]);}finally{outline.geometry.dispose();outline.material.dispose();}});

test('A straight obstruction boundary stays straight despite changing blocked contributors',async()=>{
 const sampling=polarSampling({plane:'top',extent:10},[0,0,0],1);
 const evaluate=point=>{const r=Math.hypot(point[0],point[2]),angle=Math.atan2(point[2],point[0]),clear=point[0]>=5,contributors=[{id:'t',clear}];if(!clear&&r<3+Math.sin(angle*9))contributors.push({id:'extra',clear:false});return {point,valid:true,classification:clear?'covered':'structurally-obstructed',clear:clear?1:0,potential:contributors.length,obstructed:clear?0:contributors.length,contributors,unresolved:[]};};
 const result=await polarSlice(sampling,{quality:'medium',evaluate});result.turrets=[{id:'t',position:[0,0,0]}];
 const data=polarSurface(result,{metric:'clear'},5,()=>'#88bbdd'),errors=[];for(let i=0;i<data.edges.length;i+=3)if(Math.abs(data.edges[i+2])<4)errors.push(Math.abs(data.edges[i]-5));
 assert.ok(errors.length>20);assert.ok(Math.max(...errors)<.025,`straight-edge deviation ${Math.max(...errors)}`);
});

test('Smoothing never inverts narrow contributor subdivisions near a dead-space edge',()=>{
 const result=fixture(),dead=result.samples[1],clear=result.samples[2];result.turrets=[];
 result.cells=[{kind:'field',bearingIndex:0,from:0,to:.1,r0:0,r1:4.99},{kind:'field',bearingIndex:0,from:0,to:.1,r0:4.99,r1:5.02},{kind:'field',bearingIndex:0,from:0,to:.1,r0:5.02,r1:10},{kind:'field',bearingIndex:1,from:.1,to:.2,r0:0,r1:4.9},{kind:'field',bearingIndex:1,from:.1,to:.2,r0:4.9,r1:10}];result.samples=[dead,dead,clear,dead,clear];
 const data=polarSurface(result,{},5,()=>'#fff');for(let i=0;i<data.positions.length;i+=9){const p=data.positions,area=(p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+5]-p[i+2])*(p[i+6]-p[i]);assert.ok(area>=-1e-9,'triangles maintain their radial winding');}
});

test('Focused field preserves near-field blockage even when the distant bearing is clear',()=>{
 const result=fixture();result.samples[0]={...result.samples[0],classification:'covered',clear:1,potential:1,contributors:[{id:'other',clear:true,paths:[]}]};
 const data=selectedTurretField(result,'t',()=>'#88bbdd');
 const near=data.sampleMap.findIndex(i=>i===0),blocked=data.sampleMap.findIndex(i=>i===1),far=data.sampleMap.findIndex(i=>i===2);
 assert.ok(near>=0,"a no-aim pocket inside this turret's perimeter sector remains visible");assert.equal(data.patterns[near*3],1);assert.ok(blocked>=0&&far>=0);assert.equal(data.patterns[blocked*3],2,'finite obstruction remains blocked');assert.equal(data.patterns[far*3],0,'distant clear bearing remains clear on its ring');
});


test('unequal contributor subdivisions share a conforming mesh edge without T-junctions',()=>{
 const result=fixture(),clear=result.samples[2];
 result.cells=[{kind:'field',bearingIndex:0,from:0,to:.02,r0:1,r1:10},...[[1,3],[3,7],[7,10]].map(([r0,r1])=>({kind:'field',bearingIndex:1,from:.02,to:.04,r0,r1}))];result.samples=result.cells.map(()=>clear);
 const data=selectedTurretField(result,'t',()=>'#edae42'),sides=[[],[]];
 for(let face=0;face<data.sampleMap.length;face++)for(let edge=0;edge<3;edge++){
  const points=[edge,(edge+1)%3].map(v=>data.positions.slice(face*9+v*3,face*9+v*3+3));
  if(points.every(p=>Math.abs(Math.atan2(p[2],p[0])-.02)<1e-10))sides[result.cells[data.sampleMap[face]].bearingIndex].push(points.map(p=>Math.round(Math.hypot(p[0],p[2])*1e7)/1e7).sort((a,b)=>a-b));
 }
 for(const side of sides)side.sort((a,b)=>a[0]-b[0]);
 assert.deepEqual(sides[0],[[1,3],[3,7],[7,10]]);assert.deepEqual(sides[1],sides[0],'each shared edge segment has an identical opposite segment');
 assert.equal(data.sampleMap.length,data.positions.length/9);assert.equal(data.turretMap.length,data.sampleMap.length);
});


test('Focused no-aim pockets inside its perimeter sector retain dead-space hatching',()=>{
 const result=fixture();result.cells=[{kind:'field',bearingIndex:0,from:0,to:.4,r0:0,r1:5},{kind:'field',bearingIndex:0,from:0,to:.4,r0:5,r1:10},{kind:'arc',from:0,to:.4},{kind:'field',bearingIndex:1,from:.4,to:.8,r0:0,r1:10},{kind:'arc',from:.4,to:.8}];
 const uncovered=result.samples[0],clear=result.samples[2];result.samples=[uncovered,clear,clear,uncovered,uncovered];
 const data=selectedTurretField(result,'t',()=>'#88bbdd'),face=data.sampleMap.indexOf(0);
 assert.ok(face>=0,'a finite no-aim pocket inside the surrounding turret ring is drawn');assert.equal(data.patterns[face*3],1,'no-aim dead space has hatch-only shading');
 assert.ok(!data.sampleMap.includes(3),'outside the surrounding sector remains blank');
});

test('Focused hidden outside-arc regions do not mask blocked-space boundary joins',()=>{
 const result=fixture(),dead=result.samples[1],clear=result.samples[2],outside=result.samples[0];
 result.cells=[{kind:'field',bearingIndex:0,from:0,to:.1,r0:0,r1:5},{kind:'field',bearingIndex:0,from:0,to:.1,r0:5,r1:10},{kind:'field',bearingIndex:1,from:.1,to:.2,r0:0,r1:4.9},{kind:'field',bearingIndex:1,from:.1,to:.2,r0:4.9,r1:5.02},{kind:'field',bearingIndex:1,from:.1,to:.2,r0:5.02,r1:10}];result.samples=[outside,dead,outside,dead,clear];
 const data=selectedTurretField(result,'t',()=>'#88bbdd'),joined=[];
 for(let i=0;i<data.positions.length;i+=3)if(Math.abs(Math.atan2(data.positions[i+2],data.positions[i])-.1)<1e-8&&data.sampleMap[Math.floor(i/9)]===1)joined.push(Math.hypot(data.positions[i],data.positions[i+2]));
 assert.ok(joined.some(r=>Math.abs(r-4.95)<1e-7),'visible blocked boundaries join across hidden outside-arc space');
});


test('Compatible steep boundaries join rather than retain a radial stair step',()=>{
 const result=fixture(),dead=result.samples[1],clear=result.samples[2];result.turrets=[];
 result.cells=[{kind:'field',bearingIndex:0,from:0,to:.03,r0:0,r1:5},{kind:'field',bearingIndex:0,from:0,to:.03,r0:5,r1:10},{kind:'field',bearingIndex:1,from:.03,to:.06,r0:0,r1:5.6},{kind:'field',bearingIndex:1,from:.03,to:.06,r0:5.6,r1:10}];result.samples=[dead,clear,dead,clear];
 const data=polarSurface(result,{},1,()=>'#fff'),radii=[];
 for(let i=0;i<data.edges.length;i+=6){const a=data.edges.slice(i,i+3),b=data.edges.slice(i+3,i+6);if([a,b].every(p=>Math.abs(Math.atan2(p[2],p[0])-.03)<1e-9))radii.push(...[a,b].map(p=>Math.hypot(p[0],p[2])));}
 assert.equal(radii.length,0,'no radial stair segment remains at the shared wedge edge');
});


test('Focused hatching spans a narrow no-aim gap that reaches the perimeter',()=>{
 const result=fixture(),clear=result.samples[2],uncovered=result.samples[0];result.cells=[];result.samples=[];
 const angles=[0,.7,.75,.8,3.5,2*Math.PI];
 for(let i=0;i<angles.length-1;i++){const sample=i===1||i===2||i===4?uncovered:clear;
  result.cells.push({kind:'arc',from:angles[i],to:angles[i+1]});result.samples.push(sample);
  for(const [r0,r1] of [[0,5],[5,10]]){result.cells.push({kind:'field',bearingIndex:i,from:angles[i],to:angles[i+1],r0,r1});result.samples.push(sample);}
 }
 const data=selectedTurretField(result,'t',()=>'#88bbdd');
 for(let i=0;i<result.cells.length;i++){const cell=result.cells[i];if(cell.kind!=='field')continue;
  if(cell.bearingIndex===1||cell.bearingIndex===2){const face=data.sampleMap.indexOf(i);assert.ok(face>=0,'every radial portion of the narrow gap is filled');assert.equal(data.patterns[face*3],1);}
  if(cell.bearingIndex===4)assert.ok(!data.sampleMap.includes(i),'the broad outside-arc region stays open even when shorter than 180 degrees');
 }
});
