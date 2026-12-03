import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.js';
import {coplanarEdges,COPLANAR_DEFAULTS} from '../src/export/coplanar-edges.js';
import {blueprintSurfacePositions} from '../src/export/blueprint-lines.js';
import {THRUSTER_SEPARATION_CLEARANCE} from '../src/avorion/lib/geometry/portObstruction.js';
import {makeBlock,makeModel} from '../src/block-model.js';
import {area} from '../src/layout.js';
import {imageDefaults,validateImageOptions} from '../src/export/image-options.js';
import {imageView} from '../src/export/image-pipeline.js';
import {blockSockets} from '../src/turrets/sockets.js';
import {placeTurret} from '../src/turrets/mounts.js';
import {demoProject} from '../src/turrets/core.js';
const quad=(x0,x1,y0=-1,y1=1,z=0)=>[x0,y0,z,x1,y0,z,x1,y1,z,x0,y0,z,x1,y1,z,x0,y1,z];
const segments=edges=>Array.from({length:edges.length/6},(_,i)=>Array.from(edges.slice(i*6,i*6+6)));
const total=edges=>segments(edges).reduce((n,e)=>n+Math.hypot(e[3]-e[0],e[4]-e[1],e[5]-e[2]),0);
test('coplanar drawing removes triangulation and adjacent block seams but preserves the perimeter',()=>{
 assert.equal(COPLANAR_DEFAULTS.gap,THRUSTER_SEPARATION_CLEARANCE);
 const source=[...quad(-1,0),...quad(0,1)],before=source.slice(),edges=coplanarEdges(source);
 assert.ok(Math.abs(total(edges)-8)<1e-5);
 assert.equal(segments(edges).some(e=>Math.abs(e[0])<1e-6&&Math.abs(e[3])<1e-6),false);
 assert.deepEqual(source,before);
});
test('T junctions suppress only the covered portion of a longer boundary',()=>{
 const edges=segments(coplanarEdges([...quad(-1,0),...quad(0,1,-.5,.5)]));
 const seam=edges.filter(e=>Math.abs(e[0])<1e-6&&Math.abs(e[3])<1e-6);
 assert.equal(seam.length,2);
 for(const e of seam)assert.ok(Math.max(e[1],e[4])<=-.5+1e-5||Math.min(e[1],e[4])>=.5-1e-5);
});
test('gap setting bridges tiny separations without merging disconnected decks or distant surfaces',()=>{
 for(const separation of [0,.005,.006]){
  const flat=[...quad(-1,0),...quad(separation,1+separation)];
  assert.ok(Math.abs(total(coplanarEdges(flat))-(separation<=.00541?8:12))<1e-4);
  if(separation)assert.ok(Math.abs(total(coplanarEdges(flat,{gap:0}))-12)<1e-5);
 }
 assert.ok(Math.abs(total(coplanarEdges([...quad(-1,0),...quad(0,1,-1,1,.1)]))-12)<1e-5);
});
test('angle tolerance removes shallow creases while keeping sharp corners',()=>{
 const hinge=degrees=>{const positions=quad(0,1),r=degrees*Math.PI/180;return positions.map((v,i)=>i%3===0?v*Math.cos(r):i%3===2?positions[i-2]*Math.sin(r):v);};
 assert.ok(total(coplanarEdges([...quad(-1,0),...hinge(2)],{angle:3,gap:0}))<8.001);
 assert.ok(total(coplanarEdges([...quad(-1,0),...hinge(2)],{angle:1,gap:0}))>9.99);
 assert.ok(total(coplanarEdges([...quad(-1,0),...hinge(90)],{angle:20}))>9.99);
 const silhouettes=[];coplanarEdges([...quad(-1,0),...hinge(2)],{angle:3,gap:0,silhouettes});
 assert.ok(silhouettes.length>0);
 const eye=new THREE.Vector3(1,0,.01);
 assert.ok(silhouettes.some(e=>new THREE.Vector3(...e.normalA).dot(eye)*new THREE.Vector3(...e.normalB).dot(eye)<0));
});
test('adjacent slopes within the distance tolerance read as coplanar even above the angle tolerance',()=>{
 const slope=degrees=>{const p=quad(0,.1,-.1,.1),r=degrees*Math.PI/180;return p.map((v,i)=>i%3===0?v*Math.cos(r):i%3===2?p[i-2]*Math.sin(r):v);};
 const source=[...quad(-.1,0,-.1,.1),...slope(2)];
 const hasSeam=gap=>segments(coplanarEdges(source,{angle:0,gap})).some(e=>Math.abs(e[0])<1e-6&&Math.abs(e[3])<1e-6&&Math.abs(e[4]-e[1])>.1);
 assert.equal(hasSeam(.00541),false);assert.equal(hasSeam(.001),true);assert.equal(hasSeam(0),true);
});
test('tiny steps between parallel slopes leave no connector stubs, while larger steps retain creases',()=>{
 for(const separation of [.003,.02]){
  const blocks=[makeBlock({id:'a',position:{x:-.5,y:0,z:0},size:{x:1,y:1,z:1}}),makeBlock({id:'b',position:{x:.5,y:0,z:separation},size:{x:1,y:1,z:1}})];
  const positions=blueprintSurfacePositions({loaded:true,visible:true,model:makeModel(blocks)},{});
  for(let i=0;i<positions.length;i+=3)positions[i+2]+=.4*positions[i]+.2*positions[i+1];
  const seams=segments(coplanarEdges(positions)).filter(e=>Math.abs(e[0])<1e-6&&Math.abs(e[3])<1e-6);
  assert.equal(seams.length===0,separation<.00541);
 }
});
test('gap tolerance preserves short isolated outlines and full-size right-angle corners',()=>{
 const small=quad(0,.002,0,.002);assert.ok(Math.abs(total(coplanarEdges(small))-.008)<1e-6);
 const right=quad(0,1);for(let i=0;i<right.length;i+=3){right[i+2]=right[i];right[i]=0;}
 assert.ok(total(coplanarEdges([...quad(-1,0),...right],{angle:0,gap:.00541}))>9.99);
});
test('buried contact faces cannot redraw a seam removed from the exterior of connected boxes',()=>{
 const blocks=[-.5,.5].map((x,i)=>makeBlock({id:String(i),position:{x,y:0,z:0},size:{x:1,y:1,z:1}}));
 const positions=blueprintSurfacePositions({loaded:true,visible:true,model:makeModel(blocks)},area().view);
 const edges=segments(coplanarEdges(positions));assert.ok(edges.length>0);
 assert.equal(edges.some(e=>Math.abs(e[0])<1e-6&&Math.abs(e[3])<1e-6),false);
 assert.ok(Math.abs(total(coplanarEdges(positions))-16)<1e-4);
});
test('collection respects hidden blocks and bakes articulated poses into drawing geometry',()=>{
 const block=makeBlock({id:'posed'}),scene={loaded:true,visible:true,model:makeModel([block,makeBlock({id:'hidden'})]),hiddenIds:new Set(['hidden']),blockTransforms:new Map([['posed',new THREE.Matrix4().makeTranslation(10,0,0)]])};
 const positions=blueprintSurfacePositions(scene,area().view);
 assert.ok(positions.length>0);for(let i=0;i<positions.length;i+=3)assert.ok(positions[i]>=9&&positions[i]<=11);
});
test('mounted turret surfaces participate in seam reduction and respect attachment visibility',()=>{
 const block=makeBlock({typeIndex:20,size:{x:4,y:1,z:4}}),scene={loaded:true,visible:true,model:makeModel([block]),hiddenIds:new Set()},view=area().view;
 const before=blueprintSurfacePositions(scene,view),socket=blockSockets(block).find(s=>s.normal[1]>.9),asset=demoProject().assets[0];
 placeTurret(scene,asset,socket,1,1);
 const mounted=blueprintSurfacePositions(scene,view);assert.ok(mounted.length>before.length);assert.ok(coplanarEdges(mounted).length>0);
 scene.model.turretMounts[0].hidden=true;assert.deepEqual(blueprintSurfacePositions(scene,view),before);
});
test('coplanar appearance and tolerances reach preview/export with legacy defaults and validation',()=>{
 const view=area().view,options={...imageDefaults(view,600,400,'blueprint'),blueprintStyle:'coplanar'},snap={view,size:{width:600,height:400},preferences:{},scene:{loaded:true,visible:true,model:makeModel([makeBlock()]),hiddenIds:new Set()}};
 assert.doesNotThrow(()=>validateImageOptions(options));
 const d=imageView(snap,options).view.display;assert.equal(d.blueprint,true);assert.deepEqual(d.blueprintCoplanar,COPLANAR_DEFAULTS);
 assert.equal(imageView(snap,{...options,blueprintStyle:'lines'}).view.display.blueprintCoplanar,null);
 for(const patch of [{blueprintCoplanarAngle:90},{blueprintCoplanarAngle:-1},{blueprintCoplanarAngle:NaN},{blueprintCoplanarGap:-1},{blueprintCoplanarGap:Infinity}])assert.throws(()=>validateImageOptions({...options,...patch}));
});
