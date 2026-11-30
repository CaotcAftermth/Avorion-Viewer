import test from 'node:test';
import assert from 'node:assert/strict';
import {area,split,leaves,validateState} from '../src/layout.js';
import {zoom,frameBounds} from '../src/navigation.js';
import {assetWorkspaceLayout} from '../src/turrets/asset-layout.js';
import {timelineSettings,neutralPoseAt} from '../src/turrets/simulation.js';
import {createStudio} from '../src/turrets/studio.js';
import {demoProject} from '../src/turrets/core.js';
import {createAssetGuides,syncAssetGuides,releaseAssetGuides} from '../src/turrets/asset-guides.js';
import {createComponentTools} from '../src/components/viewport-tools.js';
import * as THREE from '../src/vendor/three.module.js';

test('saved turret layouts gain one simulation editor under the viewport and retain their editors',()=>{
 const viewport=area(),properties=area('properties'),saved=split('x',.7,viewport,properties),root=assetWorkspaceLayout(saved);
 assert.equal(root.second,properties);assert.equal(root.first.first,viewport);assert.equal(root.first.second.editor,'simulation');
 assert.equal(assetWorkspaceLayout(root),root);assert.equal(leaves(root).filter(n=>n.editor==='simulation').length,1);
 zoom(viewport.view,100);assert.equal(viewport.view.zoom,100);
 assert.ok(validateState({version:1,active:'turret',workspaces:[{id:'turret',name:'Turret',root}]}));
 const main=area().view;zoom(main,100);assert.equal(main.zoom,5);
 frameBounds(viewport.view,[[-.01,-.01,-.01],[.01,.01,.01]],1000,800);assert.ok(viewport.view.zoom>5);
 viewport.view.zoomMax=Infinity;assert.equal(validateState({version:1,workspaces:[{id:'turret',root}]}),false);
});

test('timeline settings keep frame ranges finite and within the deterministic 300 second budget',()=>{
 for(const timeline of [{},{fps:60,start:100,end:50},{fps:1,start:-10,end:Infinity},{fps:24,start:9000,end:99999}]){
  const t=timelineSettings({timeline});assert.ok([24,30,60].includes(t.fps));assert.ok(t.start>=0&&t.end>t.start&&t.end<=300*t.fps);
 }
 assert.deepEqual(neutralPoseAt({yaw:350,pitch:40},.5),{yaw:-5,pitch:20});
 assert.deepEqual(neutralPoseAt({yaw:90,pitch:-10},1),{yaw:0,pitch:0});
});

function withFrames(action){
 const original={document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 const callbacks=new Map();let id=0;
 globalThis.document={querySelectorAll:()=>[]};globalThis.requestAnimationFrame=cb=>{callbacks.set(++id,cb);return id;};globalThis.cancelAnimationFrame=id=>callbacks.delete(id);
 const frame=now=>{const next=[...callbacks.values()];callbacks.clear();next.forEach(cb=>cb(now));};
 const asset=demoProject().assets[0];asset.editorPose={yaw:90,pitch:40};asset.simulation={mode:'firing',timeline:{fps:30,start:30,end:60,loop:false}};
 const runtime=createStudio(asset,{},()=>{});
 try{action(runtime,asset,frame,callbacks);}finally{runtime.dispose();for(const [key,value] of Object.entries(original)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
}

test('playback honors start/end, speed and loop while offline seeking remains unrestricted',()=>withFrames((r,a,frame)=>{
 r.settings.speed=2;r.play();assert.equal(r.clock.time,1);frame(0);frame(1000);assert.equal(r.clock.time,2);assert.equal(r.clock.playing,false);
 r.settings.timeline.loop=true;r.play();frame(2000);frame(3000);assert.equal(r.clock.time,1);assert.equal(r.clock.playing,true);r.pause();
 r.seek(3);assert.equal(r.clock.time,3);r.settings.timeline.followSequence=true;r.settings.showcase={camera:'manual',duration:5,loop:false};assert.deepEqual(r.playbackRange(),{start:0,end:5,loop:false});
}));

test('neutral pose animates smoothly from the displayed pose and disposal cancels it',()=>withFrames((r,a,frame,callbacks)=>{
 let completed=false;r.neutralPose(()=>completed=true);assert.equal(r.pose.yaw,90);frame(100);frame(325);assert.equal(r.pose.yaw,45);assert.equal(r.pose.pitch,20);assert.equal(completed,false);frame(550);assert.equal(r.pose.yaw,0);assert.equal(completed,true);assert.deepEqual(a.editorPose,{yaw:0,pitch:0});
 r.neutralPose();assert.ok(callbacks.size);r.dispose();assert.equal(callbacks.size,0);
}));

test('attachment guide stays fixed at the mount while barrel and body rotate',()=>{
 const a=demoProject().assets[0];a.attachment={position:[2,3,4],rotation:[15,20,25]};a.editorGuides={attachment:true};a.editorPose={yaw:80,pitch:30};
 const scene={turretEditorAsset:a,loaded:true,visible:true},world=new THREE.Scene();
 syncAssetGuides(world,scene,true);world.updateMatrixWorld(true);const marker=world.getObjectByName('attachment-point'),position=marker.getWorldPosition(new THREE.Vector3());assert.ok(position.length()<1e-8);
 a.editorPose={yaw:180,pitch:-10};syncAssetGuides(world,scene,true);world.updateMatrixWorld(true);assert.ok(marker.getWorldPosition(new THREE.Vector3()).distanceTo(position)<1e-8);
 releaseAssetGuides();assert.equal(createAssetGuides({...a,editorGuides:{attachment:false}}).children.length,0);
});


test('component attachment overlay does not bypass turret guide visibility',()=>{
 let calls=0;const ctx=new Proxy({},{get:()=>()=>calls++}),asset=demoProject().assets[0],scene={turretEditorAsset:asset,model:{bounds:{min:{x:0,y:0,z:0},max:{x:1,y:1,z:1}}}};
 createComponentTools(scene,area().view,()=>({})).draw(ctx,800,600);assert.equal(calls,0);
});
