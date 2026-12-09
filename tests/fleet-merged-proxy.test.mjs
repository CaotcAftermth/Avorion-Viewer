import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBlock,makeModel} from '../src/block-model.js';
import {defaultOrientationProfile} from '../src/avorion/lib/avorion/orientation.js';
import {DEFAULT_GAME_SHADER} from '../src/avorion/types/index.js';
import {buildFleetMergedProxy,strictContactMasks} from './fleet-merged-proxy.js';
const profile=defaultOrientationProfile();
test('surface extraction preserves real gaps and partially exposed faces',()=>{
 const a=makeBlock({id:'a',position:{x:0,y:0,z:0}}),b=makeBlock({id:'b',position:{x:0,y:0,z:2}});
 let masks=strictContactMasks([a,b],profile);assert.ok(masks.get('a')&(1<<5));assert.ok(masks.get('b')&(1<<4));
 b.position.z=2.0005;masks=strictContactMasks([a,b],profile);assert.equal(masks.get('a'),0);assert.equal(masks.get('b'),0);
 b.position.z=2;b.size.x=1;masks=strictContactMasks([a,b],profile);assert.equal(masks.get('a')&(1<<5),0);assert.ok(masks.get('b')&(1<<4));
});
test('merged surface removes only shared opaque faces and keeps original colors',()=>{
 const source=makeModel([makeBlock({id:'a',position:{x:0,y:0,z:0},color:'ff112233',secondaryColor:'80445566'}),makeBlock({id:'b',position:{x:0,y:0,z:2},color:'ffabcdef'})]);
 const model=buildFleetMergedProxy(source,profile,{...DEFAULT_GAME_SHADER,displayOnly:true,simplified:true});
 try{const meshes=model.group.children.filter(m=>m.userData.textured);assert.equal(meshes.length,1);assert.equal(meshes[0].geometry.attributes.position.count/3,20);assert.equal(model.proxyInfo.removedTriangles,4);assert.equal(model.ranges.size,0);const color=meshes[0].geometry.attributes.aColor,secondary=meshes[0].geometry.attributes.aSecondary;assert.ok(Math.abs(color.getX(0)-17/255)<1e-6);assert.ok(Math.abs(secondary.getW(0)-128/255)<1e-6);}finally{model.dispose();}
});
