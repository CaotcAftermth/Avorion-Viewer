import test from 'node:test';
import assert from 'node:assert/strict';
import {fleetAsset,FLEET_DEFAULTS} from '../src/fleet/core.js';
import {captureFleetScene,restoreFleetScene} from '../src/fleet/files.js';
import {makeBlock,makeModel} from '../src/block-model.js';
function fixture(){
 const a=fleetAsset(makeModel([makeBlock({color:'ff123456',secondaryColor:'ffabcdef'})],'Ship.xml'));
 a.renderCache={large:'never portable'};a.parts=[{asset:fleetAsset(makeModel([makeBlock({typeIndex:21})],'Turret.xml')),matrix:[1,0,0,0,0,1,0,0,0,0,1,0,4,5,6,1]}];
 return {assets:[a],sources:[a],settings:{...FLEET_DEFAULTS,layout:'turntable',facing:'outward',showSnapPoints:false},instances:[0,1].map(slot=>({id:'i'+slot,assetId:a.id,slot,offset:[slot,2,3],rotation:[.1,.2,.3],hidden:slot===1}))};
}
test('Fleet documents preserve shared sources, parts, paint, transforms, settings and cameras',()=>{
 const source=fixture(),view={yaw:1,pitch:.5,zoom:1,target:[1,2,3],projection:'orthographic',fleetCamera:{yaw:.4,pitch:.5,zoom:2,target:[0,0,0]},display:{background:'THEME'}};
 const record=captureFleetScene(source,view,'Task Force'),restored=restoreFleetScene(JSON.parse(JSON.stringify(record)));
 assert.equal(record.assets.length,1);assert.equal(record.assets[0].renderCache,undefined);assert.ok(Array.isArray(record.assets[0].records));assert.equal(restored.sources.length,1);assert.ok(restored.sources[0].records instanceof Float64Array);
 assert.notEqual(restored.sources[0].id,source.sources[0].id);assert.equal(restored.instances[0].assetId,restored.instances[1].assetId);assert.equal(restored.instances[0].assetId,restored.sources[0].id);
 assert.deepEqual(restored.sources[0].records,source.sources[0].records);assert.deepEqual(restored.sources[0].parts[0].matrix,source.sources[0].parts[0].matrix);assert.equal(restored.instances[1].hidden,true);assert.deepEqual(restored.instances[0].rotation,[.1,.2,.3]);assert.deepEqual(restored.settings,source.settings);assert.deepEqual(restored.view,view);
 assert.ok(source.sources[0].renderCache);assert.equal(source.instances[0].id,'i0');
});
test('Fleet files reject malformed data before installation',()=>{
 const source=captureFleetScene(fixture(),null);
 for(const mutate of [r=>r.version=2,r=>r.settings.count=1,r=>r.settings.layout='invalid',r=>r.instances[1].slot=0,r=>r.instances[0].assetId='missing',r=>r.assets[0].records.pop(),r=>r.assets[0].records[3]=-1,r=>r.assets[0].parts[0].matrix=[1],r=>r.view={zoom:NaN}]){
  const copy=structuredClone(source);mutate(copy);assert.throws(()=>restoreFleetScene(copy),/Invalid Fleet/);
 }
});
