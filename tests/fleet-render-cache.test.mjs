import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBlock,makeModel} from '../src/block-model.js';
import {fleetAsset} from '../src/fleet/core.js';
import {buildFleetRender} from '../src/fleet/render-cache.js';
import {textureLibrary} from '../src/avorion/lib/textures/textureLibrary.js';
import {defaultOrientationProfile} from '../src/avorion/lib/avorion/orientation.js';
import {DEFAULT_GAME_SHADER} from '../src/avorion/types/index.js';
const profile=defaultOrientationProfile(),params={...DEFAULT_GAME_SHADER,displayOnly:true,simplified:true};
const asset=()=>fleetAsset(makeModel(Array.from({length:20},(_,i)=>makeBlock({id:'b'+i,position:{x:i*2,y:0,z:0},color:'ff123456'}))));
test('Fleet caches merged meshes and reopens them without reconstructing blocks',()=>{
 const a=asset(),first=buildFleetRender(a,profile,params),records=a.records;
 try{
  assert.equal(a.records,records);assert.equal(a.renderCache.batches.length,1);assert.equal(a.renderCache.palette.length,1);
  Object.defineProperty(a,'records',{get(){throw Error('Cached render must not read block records');},configurable:true});
  const next=buildFleetRender(a,profile,params);
  try{assert.equal(next.ranges.size,0);const mesh=next.group.children.find(m=>m.userData.textured);assert.equal(mesh.geometry.attributes.position.array,a.renderCache.batches[0].attributes.position.array);assert.ok(mesh.geometry.attributes.position.count/3<20*12);}finally{next.dispose();}
 }finally{first.dispose();}
});
test('texture availability invalidates geometry layer indices without changing source records',()=>{
 const a=asset(),records=a.records,first=buildFleetRender(a,profile,params),old=a.renderCache;first.dispose();
 textureLibrary.images.set('__fleet_unused_test_map',{width:1,height:1,data:new Uint8Array([255,255,255,255])});
 try{const rebuilt=buildFleetRender(a,profile,params);try{assert.notEqual(a.renderCache,old);assert.notEqual(a.renderCache.textureKey,old.textureKey);assert.equal(a.records,records);}finally{rebuilt.dispose();}}finally{textureLibrary.images.delete('__fleet_unused_test_map');}
});
