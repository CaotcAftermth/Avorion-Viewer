import test from 'node:test';
import assert from 'node:assert/strict';
import {fleetAsset,assetModel,fleetLayout,FLEET_DEFAULTS,instancePosition,rotatedSize,fleetRotation,resizeFleetSlots} from '../src/fleet/core.js';
import {makeBlock,makeModel} from '../src/block-model.js';
import {buildTexturedModel} from '../src/avorion/lib/geometry/texturedModel.js';
import {defaultOrientationProfile} from '../src/avorion/lib/avorion/orientation.js';
import {DEFAULT_GAME_SHADER} from '../src/avorion/types/index.js';
import {captureFleetModel} from '../src/fleet/capture.js';
import {demoProject} from '../src/turrets/core.js';
import {visibleTurretBlocks} from '../src/turrets/posed-blocks.js';
import {blockSurfaceGeometry} from '../src/avorion/lib/geometry/blockSurface.js';
import {blockSockets} from '../src/turrets/sockets.js';
import {placeTurret} from '../src/turrets/mounts.js';
import * as THREE from '../src/vendor/three.module.js';

test('display records preserve paint, geometry and opacity without DOM or editing metadata',()=>{
 const b=makeBlock({id:'original-id',position:{x:123,y:456,z:789},size:{x:4,y:6,z:10},secondaryColor:'00112233',color:'ff445566',look:4,up:2});b.opacity=.6;
 const original=makeModel([b,makeBlock({id:'hidden'})],'Test.xml');original.sourceXml='private source';
 const asset=fleetAsset(original,{hidden:new Set(['hidden'])});assert.deepEqual(asset.size,[4,10,6]);assert.equal(asset.blockCount,1);
 assert.equal(asset.sourceXml,undefined);assert.equal(asset.blocks,undefined);assert.ok(asset.records instanceof Float64Array);
 const restored=assetModel(structuredClone(asset));assert.equal(restored.blocks[0].secondaryColor,'00112233');assert.equal(restored.blocks[0].color,'ff445566');assert.equal(restored.blocks[0].opacity,.6);assert.deepEqual(restored.blocks[0].position,{x:0,y:0,z:0});assert.deepEqual(b.position,{x:123,y:456,z:789});
 assert.throws(()=>fleetAsset(makeModel([])),/no visible blocks/);
});
test('Fleet import optionally excludes thin blocks using the configured threshold without changing the source',()=>{
 const blocks=[makeBlock({id:'hull',size:{x:2,y:2,z:2}}),makeBlock({id:'zero',size:{x:4,y:0,z:4}}),makeBlock({id:'thin',size:{x:4,y:.007,z:4}}),makeBlock({id:'boundary',size:{x:4,y:.01,z:4}})];
 const scene={model:makeModel(blocks),thinBlockThreshold:.01,hiddenIds:new Set()};
 assert.equal(captureFleetModel(scene).blockCount,4);
 assert.equal(captureFleetModel(scene,{excludeThinBlocks:true}).blockCount,2);
 assert.equal(captureFleetModel(scene,{excludeThinBlocks:true,thinBlockThreshold:.005}).blockCount,3);
 assert.equal(scene.model.blocks.length,4);assert.equal(scene.hiddenIds.size,0);
 const turret=demoProject().assets[0];turret.blocks=[makeBlock({size:{x:2,y:2,z:2}}),makeBlock({size:{x:2,y:.001,z:2}})];turret.sourceSize=1;
 const socketBlock=makeBlock({typeIndex:24,size:{x:4,y:.1,z:4}}),mounted={model:makeModel([socketBlock]),loaded:true,visible:true,hiddenIds:new Set()};
 placeTurret(mounted,turret,blockSockets(socketBlock).find(s=>s.normal[1]>.99),3);
 assert.equal(captureFleetModel(mounted,{excludeThinBlocks:true}).blockCount,2);
 assert.equal(captureFleetModel(mounted).blockCount,3);
});
const assets=[{id:'a',size:[20,40,10]},{id:'b',size:[60,10,20]}];
const instances=[{id:'one',assetId:'a',slot:0,offset:[2,3,4],rotation:[0,0,0]},{id:'two',assetId:'b',slot:1,offset:[0,0,0],rotation:[0,0,0]}];
test('bounds spacing measures exterior gaps; centers spacing allows overlap',()=>{
 const settings={...FLEET_DEFAULTS,count:2,gap:5};let l=fleetLayout(settings,instances,assets);
 assert.equal(l.slots[1].position[0]-30-(l.slots[0].position[0]+10),5);
 l=fleetLayout({...settings,spacing:'centers'},instances,assets);assert.equal(l.slots[1].position[0]-l.slots[0].position[0],5);
 assert.deepEqual(instancePosition(instances[0],l),l.slots[0].position.map((v,a)=>v+[2,3,4][a]));
});
test('grid supports incomplete rows, bow and floor alignment, and rotations',()=>{
 const l=fleetLayout({...FLEET_DEFAULTS,layout:'grid',count:9,columns:3,horizontal:'bow'},instances,assets);assert.equal(l.slots.length,9);
 for(const s of l.slots){assert.equal(s.position[1]-s.size[1]/2,s.anchor[1]);assert.equal(s.position[2]-s.size[2]/2,0);}
 assert.equal(l.slots[0].anchor[1],l.slots[2].anchor[1]);assert.ok(l.slots[3].anchor[1]>l.slots[0].anchor[1]);
 assert.equal(fleetLayout({...FLEET_DEFAULTS,layout:'grid',count:10,columns:3},instances,assets).slots.length,10);
 const rotated=rotatedSize([20,40,10],[0,0,Math.PI/2]);assert.ok(Math.abs(rotated[0]-40)<1e-8);assert.ok(Math.abs(rotated[1]-20)<1e-8);
});
test('turntable expands its radius to meet minimum bounds separation for 24 ships',()=>{
 const copies=Array.from({length:24},(_,slot)=>({...instances[0],slot,offset:[0,0,0]})),l=fleetLayout({...FLEET_DEFAULTS,layout:'turntable',count:24,radius:1,gap:7},copies,assets);
 assert.ok(l.radius>1);for(const a of l.slots)for(const b of l.slots){if(a.index>=b.index)continue;assert.ok([0,1].some(axis=>Math.abs(a.position[axis]-b.position[axis])-(a.size[axis]+b.size[axis])/2>=7-1e-8));}
 const wider=fleetLayout({...FLEET_DEFAULTS,layout:'turntable',count:24,radius:1,gap:17},copies,assets);assert.ok(wider.radius>l.radius);
 const expanded=fleetLayout({...FLEET_DEFAULTS,layout:'turntable',count:24,radius:l.radius+20,gap:7},copies,assets);assert.equal(expanded.radius,l.radius+20);
 const centers=fleetLayout({...FLEET_DEFAULTS,layout:'turntable',spacing:'centers',count:24,radius:1,gap:7},copies,assets);assert.ok(centers.radius<l.radius);
});
test('turntable bounds clear every pair for mixed sizes, bow alignment and outward headings',()=>{
 for(const count of [3,8,24])for(const horizontal of ['center','bow'])for(const facing of ['parallel','outward']){
  const copies=Array.from({length:count},(_,slot)=>({...instances[slot%2],slot,rotation:[0,0,slot%3*.1]}));
  const l=fleetLayout({...FLEET_DEFAULTS,layout:'turntable',count,radius:0,gap:13,horizontal,facing},copies,assets);
  for(const a of l.slots)for(const b of l.slots)if(a.index<b.index)assert.ok([0,1].some(axis=>Math.abs(a.position[axis]-b.position[axis])-(a.size[axis]+b.size[axis])/2>=13-1e-7),`${count} ${horizontal} ${facing} ${a.index}/${b.index}`);
 }
});

test('Formation repeats square diamonds in horizontal rows, matching the reference pattern',()=>{
 const settings={...FLEET_DEFAULTS,layout:'formation',count:9,columns:3,spacing:'centers',gap:12,horizontal:'center'},l=fleetLayout(settings,[],[]),p=l.slots.map(s=>s.anchor);
 assert.deepEqual(p.map(v=>v[1]),[-6,-6,-6,0,0,0,6,6,6]);
 for(let row=0;row<3;row++){assert.equal(p[row*3+1][0]-p[row*3][0],12);assert.equal(p[row*3+2][0]-p[row*3+1][0],12);}
 assert.equal(p[3][0]-p[0][0],6);assert.equal(p[6][0],p[0][0]);
 // Each diamond has equal horizontal and vertical diagonals.
 assert.equal(p[4][0]-p[3][0],p[7][1]-p[1][1]);
 const bounds=fleetLayout({...settings,spacing:'bounds'},instances,assets);
 for(const a of bounds.slots.slice(0,2))for(const b of bounds.slots.slice(0,2))if(a.index<b.index)assert.ok([0,1].some(axis=>Math.abs(a.position[axis]-b.position[axis])-(a.size[axis]+b.size[axis])/2>=12-1e-8));
 assert.equal(fleetLayout({...settings,count:8},[],[]).slots.length,8);
});

test('Formation bounds spacing fits placed neighbors without reserving the largest length at empty slots',()=>{
 const sources=[{id:'small',size:[8,30,4]},{id:'large',size:[40,300,20]}],copies=Array.from({length:5},(_,slot)=>({slot,assetId:slot===4?'large':'small',rotation:[0,0,0]}));
 for(const horizontal of ['center','bow'])for(const gap of [0,7]){
  const settings={...FLEET_DEFAULTS,layout:'formation',count:25,columns:5,spacing:'bounds',gap,horizontal},l=fleetLayout(settings,copies,sources),pitch=l.slots[1].anchor[0]-l.slots[0].anchor[0];
  assert.equal(pitch,24+gap,'Only the widest neighboring pair determines this occupied row');
  const a=l.slots[3],b=l.slots[4];assert.equal(b.position[0]-b.size[0]/2-(a.position[0]+a.size[0]/2),gap);
  assert.equal(l.slots[5].anchor[0]-l.slots[0].anchor[0],pitch/2);assert.equal(l.slots[5].anchor[1]-l.slots[0].anchor[1],pitch/2);
  const smallerGrid=fleetLayout({...settings,count:5},copies,sources);assert.equal(smallerGrid.slots[1].anchor[0]-smallerGrid.slots[0].anchor[0],pitch,'Empty rows must not increase occupied spacing');
 }
});

test('Formation bounds spacing clears occupied rows with mixed sizes and alignment',()=>{
 for(const horizontal of ['center','bow'])for(const gap of [0,9]){
  const sources=[{id:'small',size:[8,30,4]},{id:'large',size:[40,300,20]}],copies=[0,1,4,5,7,12,18,24].map((slot,i)=>({slot,assetId:i%3?'small':'large',rotation:[0,0,i%2*.2]}));
  const l=fleetLayout({...FLEET_DEFAULTS,layout:'formation',count:25,columns:5,spacing:'bounds',gap,horizontal},copies,sources);
  for(const a of copies)for(const b of copies)if(a.slot<b.slot){const x=l.slots[a.slot],y=l.slots[b.slot];assert.ok([0,1].some(axis=>Math.abs(x.position[axis]-y.position[axis])-(x.size[axis]+y.size[axis])/2>=gap-1e-7));}
 }
});

test('outward Turntable headings rotate native bows radially and compose with manual rotation',()=>{
 const settings={...FLEET_DEFAULTS,layout:'turntable',count:8,facing:'outward',horizontal:'center'},copies=Array.from({length:8},(_,slot)=>({...instances[0],slot,rotation:[0,0,0]})),l=fleetLayout(settings,copies,assets);
 for(const slot of l.slots){
  const bow=new THREE.Vector3(0,-1,0).applyEuler(new THREE.Euler(...slot.rotation)),radial=new THREE.Vector3(...slot.anchor).normalize();
  assert.ok(bow.distanceTo(radial)<1e-8);assert.deepEqual(slot.size,rotatedSize(assets[0].size,slot.rotation));
 }
 const manual=[.2,.3,.4],instance={slot:2,rotation:manual},actual=new THREE.Quaternion().setFromEuler(new THREE.Euler(...fleetRotation(instance,settings))),expected=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...manual)));
 assert.ok(actual.angleTo(expected)<1e-7);assert.deepEqual(instance.rotation,manual);
 assert.deepEqual(fleetRotation(instance,{...settings,facing:'parallel'}),manual);
 assert.deepEqual(fleetRotation(instance,{...settings,layout:'grid'}),manual);
});
test('display-only renderer keeps batched geometry without block picking or selection maps',()=>{
 const asset=fleetAsset(makeModel(Array.from({length:40},(_,i)=>makeBlock({id:'b'+i,position:{x:i*3,y:0,z:0}}))));
 const model=buildTexturedModel(assetModel(asset),defaultOrientationProfile(),{...DEFAULT_GAME_SHADER,displayOnly:true,simplified:true});
 try{const hull=model.group.children.filter(m=>m.userData.textured);assert.ok(hull.length);assert.equal(model.ranges.size,0);for(const mesh of hull){assert.equal(mesh.userData.ranges.size,0);assert.equal(mesh.userData.pickTree,undefined);assert.equal(mesh.userData.pose,undefined);const hits=[];mesh.raycast({},hits);assert.deepEqual(hits,[]);}}finally{model.dispose();}
});

test('capture freezes visible mounted turret poses and includes their bounds',()=>{
 const block=makeBlock({typeIndex:24,size:{x:4,y:.1,z:4}}),scene={model:makeModel([block]),loaded:true,visible:true,hiddenIds:new Set()},turret=demoProject().assets[0];turret.sourceSize=1;
 const socket=blockSockets(block).find(s=>s.normal[1]>.99);placeTurret(scene,turret,socket,3);Object.assign(scene.model.turretMounts[0],{yaw:35,pitch:50,twist:20});
 const asset=captureFleetModel(scene);assert.ok(asset.parts.length);assert.equal(asset.blockCount,1+turret.blocks.length);assert.ok(asset.size[2]>.1);
 const expected=visibleTurretBlocks(scene).flatMap(b=>Array.from({length:b.exportPositions.length/3},(_,i)=>new THREE.Vector3(b.exportPositions[i*3]+b.position.x,b.exportPositions[i*3+1]+b.position.y,b.exportPositions[i*3+2]+b.position.z)));
 for(const part of asset.parts){
  const matrix=new THREE.Matrix4().fromArray(part.matrix);
  for(const block of assetModel(part.asset).blocks){const positions=blockSurfaceGeometry(block,defaultOrientationProfile()).positions;
   for(let i=0;i<positions.length;i+=3){const actual=new THREE.Vector3().fromArray(positions,i).applyMatrix4(matrix).add(new THREE.Vector3(...asset.origin));assert.ok(expected.some(p=>p.distanceTo(actual)<1e-5),'static part retains the mounted pose');}
  }
  const size=part.asset.size;
  for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
   const v=new THREE.Vector3(size[0]*x,size[2]*y,size[1]*z).applyMatrix4(new THREE.Matrix4().fromArray(part.matrix));
   assert.ok(Math.abs(v.x)<=asset.size[0]/2+1e-8);assert.ok(Math.abs(v.y)<=asset.size[2]/2+1e-8);assert.ok(Math.abs(v.z)<=asset.size[1]/2+1e-8);
  }
 }
 scene.model.turretMounts[0].hidden=true;assert.equal(captureFleetModel(scene).parts,undefined);
});

test('shrinking Fleet slots reassigns only out-of-range ships and preserves model data',()=>{
 const ships=[{id:'last',slot:49,assetId:'a',offset:[1,2,3],rotation:[.1,.2,.3],hidden:true},{id:'middle',slot:43,assetId:'b',offset:[4,5,6],rotation:[0,0,0]},{id:'first',slot:0,assetId:'a',offset:[0,0,0],rotation:[0,0,0]}],before=structuredClone(ships);
 const resized=resizeFleetSlots(ships,3);assert.deepEqual(resized.map(i=>i.slot),[2,1,0]);assert.deepEqual(resized.map(({slot,...rest})=>rest),ships.map(({slot,...rest})=>rest));assert.deepEqual(ships,before);
 assert.equal(resizeFleetSlots(ships,50),ships);assert.equal(resizeFleetSlots(ships,100),ships);
 assert.throws(()=>resizeFleetSlots(ships,2),/every placed model/);for(const n of [0,1001,NaN,3.5])assert.throws(()=>resizeFleetSlots(ships,n));
});
