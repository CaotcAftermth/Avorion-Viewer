import {coverageTypes} from '../src/turrets/coverage-groups.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {ensureCoverage,coverageProgressValue,updateCoverageResolution,coverageViewResult} from '../src/turrets/coverage-state.js';
import {drawTypeLegend,pickCoverageType,completionPulse,pendingCoverageLegend,coverageLegendFeedback,coverageLegendAnimating} from '../src/turrets/coverage-types.js';
import {makeModel,makeBlock} from '../src/block-model.js';
import {syncCoverageNavigation} from '../src/turrets/coverage-navigation.js';
import {alignView} from '../src/navigation.js';
test('loading entries block selection until the matching job finishes; completion pulses exactly three times',()=>{
 const oldWorker=globalThis.Worker,oldWindow=globalThis.window;globalThis.Worker=class{postMessage(){}terminate(){}};globalThis.window={dispatchEvent(){}};
 try{const model=makeModel([makeBlock()]);model.turretMounts=[{id:'a'}];const scene={model,loaded:true,showFireCoverage:true},state=ensureCoverage(scene),result=pendingCoverageLegend(scene),view={},fills=[],ctx={fillRect(...r){fills.push(r);},fillText(){},save(){},restore(){},strokeRect(){}};
 drawTypeLegend(ctx,scene,view,result,800,600);assert.equal(pickCoverageType(scene,view,560,30),true);assert.equal(scene.coverageTypeKey,undefined);assert.equal(coverageLegendAnimating(scene),true);
 state.worker.onmessage({data:{id:state.id,progress:{done:40,total:100,quality:'low'}}});assert.equal(coverageLegendFeedback(scene).progress.done,40);
 state.worker.onmessage({data:{id:state.id-1,result:{},final:true}});assert.equal(state.final,false);
 state.worker.onmessage({data:{id:state.id,result:{...result,cells:[],samples:[]},final:true}});drawTypeLegend(ctx,scene,view,result,800,600);pickCoverageType(scene,view,560,30);assert.equal(scene.coverageTypeKey,'a');assert.equal(state.progress,null);
 for(const offset of [325,975,1625])assert.ok(completionPulse(0,offset)>.99);assert.equal(completionPulse(0,1950),0);assert.equal(completionPulse(null,20),0);
 scene.weaponCoverage={plane:'front'};ensureCoverage(scene);assert.equal(state.completedAt,null);assert.equal(state.final,false);assert.equal(coverageLegendAnimating(scene,{display:{showOverlays:false}}),false);
 }finally{globalThis.Worker=oldWorker;globalThis.window=oldWindow;}
});
test('cardinal camera navigation switches the analysis plane without creating oblique slices',()=>{
 const scene={showFireCoverage:true,weaponCoverage:{mode:'slice',plane:'top',offset:4}},view={yaw:0,pitch:0,roll:0,projection:'perspective'};
 for(const [direction,plane] of [['front','front'],['left','side'],['top','top'],['back','front'],['right','side'],['bottom','top']]){scene.coverageInspection={};scene.coverageHover={};alignView(view,direction);assert.equal(syncCoverageNavigation(scene,view),true);assert.equal(scene.weaponCoverage.plane,plane);assert.equal(scene.weaponCoverage.offset,0);assert.equal(view.projection,'orthographic');assert.equal(scene.coverageInspection,null);}
 scene.weaponCoverage.offset=3;assert.equal(syncCoverageNavigation(scene,view),false);assert.equal(scene.weaponCoverage.offset,3);
 view.yaw=.4;view.pitch=.3;assert.equal(syncCoverageNavigation(scene,view),false);assert.equal(scene.weaponCoverage.plane,'top');scene.weaponCoverage.mode='sphere';alignView(view,'front');assert.equal(syncCoverageNavigation(scene,view),false);
});

test('progress interpolation moves forward to 100 percent and never exceeds its target',()=>{
 const state={progressFrom:.2,progressTo:.7,progressAt:100};assert.equal(coverageProgressValue(state,100),.2);assert.ok(Math.abs(coverageProgressValue(state,225)-.45)<1e-9);assert.equal(coverageProgressValue(state,350),.7);assert.equal(coverageProgressValue(state,600),.7);state.progressFrom=.7;state.progressTo=1;state.progressAt=600;assert.equal(coverageProgressValue(state,850),1);
});

test('legend and ring focus request matching interior scopes without rebuilding collision inputs',()=>{
 const oldWorker=globalThis.Worker;globalThis.Worker=class{postMessage(data){this.last=data;}terminate(){}};
 try{const model=makeModel([makeBlock()]),asset={name:'Cannon',blocks:[]};model.turretMounts=[{id:'a',asset},{id:'b',asset},{id:'c',asset:{name:'Other',blocks:[{id:'different'}]}}];const scene={model,loaded:true,showFireCoverage:true},s=ensureCoverage(scene);assert.equal(s.worker.last.options.fieldIds,null);const groups=coverageTypes(scene,{turrets:model.turretMounts});scene.coverageTypeKey=groups[0].key;ensureCoverage(scene);assert.deepEqual(s.worker.last.options.fieldIds,['a','b']);assert.equal(s.worker.last.input,undefined);
 scene.coverageInspection={turretId:'a'};ensureCoverage(scene);assert.deepEqual(s.worker.last.options.fieldIds,['a']);scene.coverageInspection=null;ensureCoverage(scene);assert.deepEqual(s.worker.last.options.fieldIds,['a','b']);scene.coverageTypeKey=null;ensureCoverage(scene);assert.equal(s.worker.last.options.fieldIds,null);s.result={fieldIds:['a'],turrets:model.turretMounts,samples:[{valid:true,contributors:[{id:'a',clear:true},{id:'b',clear:false}],unresolved:[],clear:1,potential:2}]};const scoped=coverageViewResult(scene);assert.deepEqual(scoped.turrets.map(t=>t.id),['a']);assert.equal(scoped.samples[0].potential,1);assert.equal(s.result.samples[0].contributors.length,2);
 }finally{globalThis.Worker=oldWorker;}
});
test('zoom requests higher precision buckets and zooming out reuses finer results',t=>{
 let settle; t.mock.method(globalThis,'setTimeout',fn=>{settle=fn;return 1;});t.mock.method(globalThis,'clearTimeout',()=>{});const oldWindow=globalThis.window;globalThis.window={dispatchEvent(){}};
 const oldWorker=globalThis.Worker;globalThis.Worker=class{postMessage(data){this.last=data;}terminate(){}};
 try{const model=makeModel([makeBlock()]);model.turretMounts=[{id:'a'}];const scene={model,loaded:true,showFireCoverage:true},view={zoom:.01,projection:'orthographic',display:{focalLength:50}};updateCoverageResolution(scene,view,1000,1000);const s=ensureCoverage(scene);assert.equal(s.worker.last.options.zoomDetail,1);view.zoom=10;updateCoverageResolution(scene,view,1000,1000);ensureCoverage(scene);assert.equal(s.worker.last.options.zoomDetail,1,'zoom motion does not restart evaluation');settle();ensureCoverage(scene);assert.equal(s.worker.last.options.zoomDetail,8);const id=s.id;view.zoom=.01;updateCoverageResolution(scene,view,1000,1000);ensureCoverage(scene);assert.equal(s.id,id);scene.weaponCoverage={plane:'front'};ensureCoverage(scene);assert.equal(s.worker.last.options.zoomDetail,1,'another plane keeps its independent precision');scene.weaponCoverage.plane='top';ensureCoverage(scene);assert.equal(s.worker.last.options.zoomDetail,8);
 }finally{globalThis.Worker=oldWorker;globalThis.window=oldWindow;}
});

test('completed cardinal planes and focused scopes restore from cache without evaluations',()=>{
 const oldWorker=globalThis.Worker,oldWindow=globalThis.window;globalThis.Worker=class{postMessage(data){this.last=data;}terminate(){}};globalThis.window={dispatchEvent(){}};
 try{const model=makeModel([makeBlock()]);model.turretMounts=[{id:'a'},{id:'b'}];const scene={model,loaded:true,showFireCoverage:true,weaponCoverage:{plane:'top',quality:'low'}},s=ensureCoverage(scene);
 const finish=()=>{const o=s.worker.last.options,r={mode:'slice',plane:o.plane,fieldIds:o.fieldIds,extent:10,center:[0,0,0],polar:{},turrets:model.turretMounts,cells:[{kind:'arc',from:0,to:Math.PI*2}],samples:[{point:[-10,0,0],polar:{bearing:Math.PI,perimeter:true,distance:10},valid:true,contributors:[],unresolved:[]}]};s.worker.onmessage({data:{id:s.id,result:r,final:true}});return r;};
 const top=finish();for(const plane of ['front','side']){scene.weaponCoverage.plane=plane;ensureCoverage(scene);finish();}assert.equal(s.requests,3);
 for(const plane of ['top','front','side','top']){scene.weaponCoverage.plane=plane;ensureCoverage(scene);assert.equal(s.final,true);}assert.equal(s.requests,3);assert.equal(s.raw,top);assert.equal(s.completedAt,null);
 scene.coverageInspection={turretId:'a',sample:{point:[10,0,0],polar:{bearing:0,perimeter:true}},center:[0,0,0]};ensureCoverage(scene);assert.equal(s.requests,4);const focused=finish();assert.equal(scene.coverageInspection.turretId,'a');ensureCoverage(scene);assert.equal(s.requests,4,'coarse target relocation must not discard turret focus');scene.coverageInspection=null;ensureCoverage(scene);assert.equal(s.requests,4);assert.equal(s.raw,top);
 scene.coverageInspection={turretId:'a',sample:focused.samples[0],center:[0,0,0]};ensureCoverage(scene);assert.equal(s.requests,4);assert.equal(s.raw,focused);scene.coverageInspection=null;scene.weaponCoverage.plane='front';ensureCoverage(scene);
 scene.appearanceRevision=1;ensureCoverage(scene);assert.equal(s.requests,5);assert.equal(s.cache.size,0,'obstruction changes invalidate every plane');finish();scene.weaponCoverage.recalculate=1;ensureCoverage(scene);assert.equal(s.requests,6);assert.equal(s.cache.size,0);
 }finally{globalThis.Worker=oldWorker;globalThis.window=oldWindow;}
});
test('returning to a cached plane cancels obsolete work and rejects stale replies',()=>{
 const oldWorker=globalThis.Worker,oldWindow=globalThis.window;globalThis.Worker=class{postMessage(data){this.last=data;}terminate(){}};globalThis.window={dispatchEvent(){}};
 try{const model=makeModel([makeBlock()]);model.turretMounts=[{id:'a'}];const scene={model,loaded:true,showFireCoverage:true,weaponCoverage:{plane:'top'}},s=ensureCoverage(scene),r={mode:'slice',plane:'top',polar:{},fieldIds:null,cells:[],samples:[],turrets:[],center:[0,0,0]};s.worker.onmessage({data:{id:s.id,result:r,final:true}});scene.weaponCoverage.plane='front';ensureCoverage(scene);const stale=s.id;scene.weaponCoverage.plane='top';ensureCoverage(scene);assert.equal(s.worker.last.cancel,true);assert.equal(s.raw,r);s.worker.onmessage({data:{id:stale,result:{...r,plane:'front'},final:true}});assert.equal(s.raw,r);assert.equal(s.requests,2);
 }finally{globalThis.Worker=oldWorker;globalThis.window=oldWindow;}
});


test('multiple types share a canonical scope and restore it from cache after ring focus',()=>{
 const oldWorker=globalThis.Worker,oldWindow=globalThis.window;globalThis.Worker=class{postMessage(data){this.last=data;}terminate(){}};globalThis.window={dispatchEvent(){}};
 try{const model=makeModel([makeBlock()]);model.turretMounts=[{id:'a'},{id:'b'},{id:'c'}];const scene={model,loaded:true,showFireCoverage:true},s=ensureCoverage(scene);
 const finish=()=>{const r={mode:'slice',polar:{},fieldIds:s.worker.last.options.fieldIds,turrets:model.turretMounts,cells:[{kind:'arc',from:0,to:Math.PI*2}],samples:[{point:[10,0,0],polar:{bearing:0,perimeter:true},contributors:[],unresolved:[],valid:true}],center:[0,0,0]};s.worker.onmessage({data:{id:s.id,result:r,final:true}});return r;};finish();
 scene.coverageTypeKeys=['b','a'];ensureCoverage(scene);assert.deepEqual(s.worker.last.options.fieldIds,['a','b']);assert.equal(s.worker.last.input,undefined);const combined=finish();
 scene.coverageInspection={turretId:'a'};ensureCoverage(scene);assert.deepEqual(s.worker.last.options.fieldIds,['a']);finish();const requests=s.requests;
 scene.coverageInspection=null;ensureCoverage(scene);assert.equal(s.raw,combined);assert.equal(s.requests,requests);assert.deepEqual(scene.coverageTypeKeys,['b','a']);scene.coverageTypeKeys=['a','b'];ensureCoverage(scene);assert.equal(s.requests,requests);
 }finally{globalThis.Worker=oldWorker;globalThis.window=oldWindow;}
});


test('zoom gestures coalesce intermediate levels into one refinement after settling',t=>{
 const timers=new Map();let timerId=0; t.mock.method(globalThis,'setTimeout',fn=>{timers.set(++timerId,fn);return timerId;});t.mock.method(globalThis,'clearTimeout',id=>timers.delete(id));
 const oldWorker=globalThis.Worker,oldWindow=globalThis.window;globalThis.Worker=class{postMessage(data){this.last=data;}terminate(){}};globalThis.window={dispatchEvent(){}};
 try{const model=makeModel([makeBlock()]);model.turretMounts=[{id:'a'}];const scene={model,loaded:true,showFireCoverage:true},view={zoom:.01,projection:'orthographic',display:{focalLength:50}},s=ensureCoverage(scene);
 for(const zoom of [1,2,4,8,10]){view.zoom=zoom;updateCoverageResolution(scene,view,1000,1000);ensureCoverage(scene);assert.equal(s.requests,1);}
 assert.equal(timers.size,1);const id=timerId;updateCoverageResolution(scene,view,1000,1000);assert.equal(timerId,id,'unchanged redraws do not reset the settle timer');[...timers.values()][0]();ensureCoverage(scene);assert.equal(s.requests,2);assert.equal(s.worker.last.options.zoomDetail,8);
 view.zoom=.01;updateCoverageResolution(scene,view,1000,1000);ensureCoverage(scene);assert.equal(s.requests,2);
 }finally{globalThis.Worker=oldWorker;globalThis.window=oldWindow;}
});


test('returning to the original zoom cancels pending refinement',t=>{
 const timers=new Map();let id=0;t.mock.method(globalThis,'setTimeout',fn=>{timers.set(++id,fn);return id;});t.mock.method(globalThis,'clearTimeout',n=>timers.delete(n));
 const model=makeModel([makeBlock()]),scene={model,showFireCoverage:true},view={zoom:10,projection:'orthographic',display:{focalLength:50}};
 updateCoverageResolution(scene,view,1000,1000);assert.equal(timers.size,1);view.zoom=.001;updateCoverageResolution(scene,view,1000,1000);assert.equal(timers.size,0);
});


test('sphere presentation controls reuse the existing coverage evaluation',()=>{
 const oldWorker=globalThis.Worker;globalThis.Worker=class{postMessage(data){this.last=data;}terminate(){}};
 try{const model=makeModel([makeBlock()]);model.turretMounts=[{id:'a'}];const scene={model,loaded:true,showFireCoverage:true,weaponCoverage:{mode:'sphere'}},s=ensureCoverage(scene),requests=s.requests;
 Object.assign(scene.weaponCoverage,{smoothHeatmap:false,sphereBoundaries:true,sphereFalloff:0,palette:'vivid'});ensureCoverage(scene);assert.equal(s.requests,requests);Object.assign(scene.weaponCoverage,{smoothHeatmap:true,sphereBoundaries:false,sphereFalloff:3,technicalInspection:true,palette:'vivid'});ensureCoverage(scene);assert.equal(s.requests,requests);
 }finally{globalThis.Worker=oldWorker;}
});
