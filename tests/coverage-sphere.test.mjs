import {smoothSphereValues,sphereCountContours,sphereVertexKey} from '../src/turrets/coverage-sphere-display.js';
import test from 'node:test';import assert from 'node:assert/strict';import {sampleTargets,COVERAGE_DEFAULTS,classifySample,filterResult} from '../src/turrets/coverage-sampling.js';import {refineSphere} from '../src/turrets/coverage-sphere.js';import {globeSurface} from '../src/turrets/coverage-surface.js';
const evaluate=point=>{const clear=point[0]+.3*point[1]>1,contributors=[{id:clear?'a':'b',clear:true}],s={point,valid:true,contributors,unresolved:[],clear:1,potential:1,obstructed:0};s.classification=classifySample(s);return s;};
async function run(quality='high',budget=60000){const sampling=sampleTargets({...COVERAGE_DEFAULTS,mode:'sphere',quality,radius:10},[0,0,0],1),initial=sampling.cells.map(c=>evaluate(c.point)),r=await refineSphere(sampling,initial,{quality,budget,evaluateMany:async points=>points.map(evaluate)});return {...sampling,...r,turrets:[{id:'a'},{id:'b'}]};}
test('sphere refines changing contributors even when their combined count stays constant',async()=>{const r=await run();assert.ok(r.refinement.sphere);assert.ok(r.cells.length>1280);assert.ok(!r.refinement.limited);assert.ok(r.refinement.evaluations<60000);for(const c of r.cells)for(let j=0;j<3;j++){const p=c.vertices[j];assert.ok(Math.abs(Math.hypot(...p)-10)<1e-8);assert.deepEqual(c.vertexSamples[j].contributors,evaluate(p).contributors);}});
test('adaptive sphere covers 4pi with conforming shared edges and finite display geometry',async()=>{const r=await run(),edges=new Map(),key=p=>p.map(x=>Math.round(x*1e8)).join(',');assert.ok(Math.abs(r.cells.reduce((n,c)=>n+c.weight,0)-Math.PI*4)<1e-8);for(const c of r.cells)for(let j=0;j<3;j++){const k=[key(c.vertices[j]),key(c.vertices[(j+1)%3])].sort().join('|');edges.set(k,(edges.get(k)||0)+1);}assert.ok([...edges.values()].every(n=>n===2),'no T-junctions or open seams');const data=globeSurface(r,'clear',2);assert.ok(data.positions.every(Number.isFinite));assert.equal(data.sampleMap.length,data.positions.length/9);});
test('filtering sphere contributors updates exact vertex counts without changing geometry',async()=>{const r=await run('medium'),f=filterResult(r,['a']);assert.equal(f.cells.length,r.cells.length);for(let i=0;i<f.cells.length;i++){assert.equal(f.cells[i].vertices,r.cells[i].vertices);for(const s of f.cells[i].vertexSamples)assert.equal(s.clear,s.contributors.length);}assert.ok(f.cells.some(c=>c.vertexSamples.some(s=>s.clear===0)));});
test('limited sphere refinement preserves a complete sphere instead of partially applying a level',async()=>{const r=await run('high',2200);assert.equal(r.refinement.limited,true);assert.ok(r.refinement.evaluations<=2200);assert.ok(Math.abs(r.cells.reduce((n,c)=>n+c.weight,0)-Math.PI*4)<1e-8);});


test('display smoothing preserves zero coverage and leaves analyzed samples untouched',()=>{
 const vertices=[[0,0,10],[.1,0,Math.sqrt(99.99)],[0,.1,Math.sqrt(99.99)]],vertexSamples=[0,2,4].map(clear=>({valid:true,clear,unresolved:[]})),r={center:[0,0,0],radius:10,cells:[{vertices,vertexSamples}]},before=JSON.stringify(r);
 const soft=smoothSphereValues(r,'clear',4);assert.equal(soft.get(sphereVertexKey(r,vertices[0])),0,'blind sample stays zero');assert.notEqual(soft.get(sphereVertexKey(r,vertices[2])),4);assert.ok([...soft.values()].every(v=>v>=0&&v<=4));assert.equal(JSON.stringify(r),before);
 const contours=sphereCountContours(r,'clear');assert.equal(contours.length,24,'four half-count contours use actual counts');for(let i=0;i<contours.length;i+=3)assert.ok(Math.abs(Math.hypot(...contours.slice(i,i+3))-10.002)<1e-8);
});


test('adjustable falloff broadens presentation while zero falloff preserves direct transitions',()=>{
 const vertices=[[0,0,10],[.1,0,Math.sqrt(99.99)],[0,.1,Math.sqrt(99.99)]],vertexSamples=[0,2,4].map(clear=>({valid:true,clear,unresolved:[]})),r={center:[0,0,0],radius:10,cells:[{vertices,vertexSamples}]},key=sphereVertexKey(r,vertices[2]),before=JSON.stringify(r);
 assert.equal(smoothSphereValues(r,'clear',4,0).get(key),4);assert.equal(smoothSphereValues(r,'clear',4,.1).get(key),4);assert.ok(smoothSphereValues(r,'clear',4,2).get(key)<4);assert.equal(smoothSphereValues(r,'clear',4,5).get(sphereVertexKey(r,vertices[0])),0);assert.equal(JSON.stringify(r),before);
});


test('falloff stays local at generated display points instead of stretching softened corner values',()=>{
 const vertices=[[0,0,10],[.1,0,Math.sqrt(99.99)],[0,.1,Math.sqrt(99.99)]],r={center:[0,0,0],radius:10,cells:[{vertices,vertexSamples:[0,2,4].map(clear=>({valid:true,clear,unresolved:[]}))}]},soft=smoothSphereValues(r,'clear',4,2);
 const far=[10*Math.sin(.2),0,10*Math.cos(.2)];assert.equal(soft.at(far,2),2);assert.equal(soft.at([0,.02,Math.sqrt(100-.02**2)],0),0);
});
