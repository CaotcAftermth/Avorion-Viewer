import test from 'node:test';
import assert from 'node:assert/strict';
import { createViewportLoadFramer, frameVisibleModel } from '../src/model-framing.js';
import { makeBlock,makeModel } from '../src/block-model.js';
import { area } from '../src/layout.js';
import { selectCubeView } from '../src/view-cube.js';
import { FACTORY_PREFERENCES } from '../src/preferences.js';
import * as THREE from '../src/vendor/three.module.js';
import {nativeToView} from '../src/block-model.js';
import {assetPoseTransforms} from '../src/turrets/asset-properties.js';
import {demoProject} from '../src/turrets/core.js';
import {MOUNT_ORIENTATIONS} from '../src/turrets/preview-mount.js';
import {visibleFrameBlocks} from '../src/model-framing.js';

test('turret framing follows mounting orientation and pose without changing source blocks',()=>{
 const asset=demoProject().assets[0],source=JSON.stringify(asset.blocks);
 const scene={loaded:true,visible:true,model:makeModel(asset.blocks),selectedIds:new Set(asset.blocks.map(b=>b.id))};
 for(const [orientation] of MOUNT_ORIENTATIONS)for(const yaw of [0,35]){
  asset.simulation={mount:{orientation}};asset.editorPose={yaw,pitch:20};scene.blockTransforms=assetPoseTransforms(asset);
  const expected=new THREE.Box3();
  for(const block of asset.blocks)for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5])expected.expandByPoint(new THREE.Vector3(block.position.x+x*block.size.x,block.position.y+y*block.size.y,block.position.z+z*block.size.z).applyMatrix4(scene.blockTransforms.get(block.id)));
  for(const projection of ['perspective','orthographic']){
   const view=area().view;Object.assign(view,{projection,yaw:0,pitch:0});
   assert.ok(frameVisibleModel(scene,view,800,600,FACTORY_PREFERENCES));
   const target=nativeToView(expected.getCenter(new THREE.Vector3()).toArray());
   view.target.forEach((v,i)=>assert.ok(Math.abs(v-target[i])<1e-6));
   assert.equal(visibleFrameBlocks(scene,view,true).length,asset.blocks.length);
  }
 }
 assert.equal(JSON.stringify(asset.blocks),source);
 // Export snapshots already contain posed blocks and must not be transformed twice.
 scene.turretExportFrameBlocks=visibleFrameBlocks(scene,area().view);
 assert.deepEqual(visibleFrameBlocks(scene,area().view),scene.turretExportFrameBlocks);
});
test('cube selection frames visible model without changing chosen direction or projection',()=>{
  for(const projection of ['perspective','orthographic']){
    const view=area().view;Object.assign(view,{projection,panX:800,panY:300,target:[900,900,900],zoom:5});
    const scene={loaded:true,visible:true,model:makeModel([makeBlock({id:'a'}),makeBlock({id:'b',position:{x:500,y:0,z:0}})]),hiddenIds:new Set(['b'])};
    selectCubeView(view,'front');const direction=[view.yaw,view.pitch];
    assert.equal(frameVisibleModel(scene,view,800,600,FACTORY_PREFERENCES),true);
    assert.deepEqual([view.yaw,view.pitch],direction);assert.equal(view.projection,projection);
    assert.equal(view.panX,0);assert.equal(view.panY,0);assert.ok(Math.abs(view.target[0])<10);
    scene.hiddenIds.add('a');const before=structuredClone(view);
    assert.equal(frameVisibleModel(scene,view,800,600,FACTORY_PREFERENCES),false);assert.deepEqual(view,before);
  }
});

test('Frame All honors viewport fill in perspective and orthographic views',()=>{
  const scene={loaded:true,visible:true,model:makeModel([makeBlock({size:{x:10,y:10,z:10}})]),hiddenIds:new Set()};
  for(const projection of ['perspective','orthographic']){
    const view=area().view;view.projection=projection;
    assert.ok(frameVisibleModel(scene,view,800,600,{frameAllFill:40}));const padded=view.zoom;
    assert.ok(frameVisibleModel(scene,view,800,600,FACTORY_PREFERENCES));const standard=view.zoom;
    assert.ok(frameVisibleModel(scene,view,800,600,{frameAllFill:90}));
    assert.ok(padded<standard&&standard<view.zoom);
  }
});

test('model load fits each workspace camera once at its actual canvas size',()=>{
 const model=makeModel([makeBlock({size:{x:100,y:10,z:30}})]),scene={model,loaded:true,visible:true};
 const first=area().view,second=structuredClone(first),frame=createViewportLoadFramer();
 assert.equal(frame(scene,first,1,1),false);
 assert.equal(frame(scene,first,800,400),true);
 assert.equal(frame(scene,second,200,400),true);
 assert.notEqual(first.zoom,second.zoom);
 first.panX=45;
 assert.equal(frame(scene,first,800,400),false);
 assert.equal(first.panX,45);
 assert.equal(createViewportLoadFramer()(scene,first,800,400),true);
 assert.notEqual(first.panX,45);
});
