import test from 'node:test';
import assert from 'node:assert/strict';
import {demoProject,createInstance} from '../src/turrets/core.js';
import {captureTurretMesh,turretExportScene,captureTurretEffects} from '../src/turrets/export-workspace.js';
import {makeModel} from '../src/block-model.js';
import {prepareExport} from '../src/export/pipeline.js';
import {encodeExport} from '../src/export/formats.js';
const fixture=()=>{const asset=demoProject().assets[0];asset.simulation={export:{guides:{axes:true}},mount:{orientation:'right'}};const scene={loaded:true,visible:true,model:makeModel(asset.blocks),hiddenIds:new Set(['b0']),selectedIds:new Set(),revision:1};const runtime={asset,settings:asset.simulation,pose:{...createInstance(asset.id,'s','i'),turretSize:asset.sourceSize,yaw:75,pitch:40},target:[0,0,20],context:()=>({scene})};return runtime;};
test('turret mesh snapshots bake articulation and mounting while preserving source and component IDs',async()=>{
 const r=fixture(),before=JSON.stringify(r.asset),view={},current=captureTurretMesh(r,view,{scope:'all'},{}),neutral=captureTurretMesh(r,view,{scope:'all'},{pose:'neutral'});
 assert.equal(current.blocks.length,4);assert.ok(current.blocks.every(b=>b.exportPositions?.length));assert.deepEqual(current.blocks.map(b=>b.id),r.asset.blocks.map(b=>b.id));assert.notDeepEqual(current.blocks[2].exportPositions,neutral.blocks[2].exportPositions);assert.deepEqual(current.blocks[0].exportPositions,neutral.blocks[0].exportPositions);assert.equal(JSON.stringify(r.asset),before);
 for(const format of ['glb','obj','stl','3mf']){const data=await prepareExport(current,{format,mode:'detailed',longest:100,budget:512,cleanup:true,includeTransparent:true});assert.ok(encodeExport(data).bytes.length>80);}
});
test('shared turret exports filter visible/single components and retain independent visual guides',()=>{
 const r=fixture();assert.equal(captureTurretMesh(r,{}, {scope:'all'},{components:'visible'}).blocks.length,3);const barrel=captureTurretMesh(r,{}, {scope:'all'},{components:'barrel'});assert.deepEqual(barrel.blocks.map(b=>b.id),['b2','b3']);const scene=turretExportScene(r,{pose:'neutral',mountReference:true});assert.equal(scene.turretStudio.pose.yaw,0);assert.equal(scene.turretStudio.pose.pitch,0);assert.equal(scene.turretStudio.settings.mount.exportReference,true);assert.equal(scene.turretEditorAsset.editorGuides.axes,true);assert.equal(r.asset.editorGuides,undefined);assert.deepEqual([...r.context().scene.hiddenIds],['b0']);
});


test('chosen components combine freely, selected blocks stay isolated, and captured effects are frozen',()=>{
 const r=fixture();assert.deepEqual(captureTurretMesh(r,{}, {scope:'all'},{components:'custom',parts:['body','barrel']}).blocks.map(b=>b.id),['b1','b2','b3']);r.context().scene.selectedIds.add('b2');assert.deepEqual(captureTurretMesh(r,{}, {scope:'all'},{components:'selected'}).blocks.map(b=>b.id),['b2']);r.effects={profile:{color:[1,0,0]},time:1,projectiles:[{position:[1,2,3]}],flashes:[],beams:[],impacts:[]};const captured=captureTurretEffects(r);r.effects.time=2;r.effects.projectiles[0].position[0]=20;assert.equal(captured.time,1);assert.deepEqual(captured.projectiles[0].position,[1,2,3]);
});
