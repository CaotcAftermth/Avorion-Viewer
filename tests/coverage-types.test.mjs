import test from 'node:test';
import assert from 'node:assert/strict';
import {coverageTypes,activeCoverageType,drawTypeLegend,pickCoverageType} from '../src/turrets/coverage-types.js';
import {polarSurface} from '../src/turrets/coverage-surface.js';
import {filterResult} from '../src/turrets/coverage-sampling.js';
const fixture=()=>({mode:'slice',polar:{},origin:[0,0,0],center:[0,0,0],axes:[0,2,1],extent:10,turrets:[{id:'t'}],cells:[{kind:'field',bearingIndex:0,from:0,to:1,r0:0,r1:10},{kind:'arc',from:0,to:1}],samples:[{valid:true,clear:0,potential:0,classification:'uncovered',contributors:[],unresolved:[]},{valid:true,clear:1,potential:1,classification:'covered',contributors:[{id:'t',clear:true}],unresolved:[]}]});
test('type legend groups designs across poses and separates edited variants',()=>{
 const asset={name:'Cannon',blocks:[{id:'b',size:1}],parts:{},yaw:{},pitch:{}};
 const scene={showFireCoverage:true,model:{turretMounts:[{id:'a',asset},{id:'b',asset:structuredClone(asset),yaw:90},{id:'c',asset:{...asset,blocks:[{id:'b',size:2}]}}]}};
 const result={turrets:['a','b','c'].map(id=>({id}))},groups=coverageTypes(scene,result);assert.deepEqual(groups.map(g=>g.ids),[['a','b'],['c']]);assert.equal(groups[1].name,'Cannon (variant 2)');
 const ctx={fillRect(){},fillText(){}},view={};drawTypeLegend(ctx,scene,view,result,800,600);assert.equal(pickCoverageType(scene,view,560,30),true);assert.equal(activeCoverageType(scene,result),groups[0]);scene.coverageInspection={turretId:'a'};assert.equal(pickCoverageType(scene,view,560,30),true);assert.equal(scene.coverageTypeKey,null);assert.equal(scene.coverageInspection,null);
});
test('overview hides rings while retaining dead space and filtered type data stays immutable',()=>{
 const r=fixture(),before=JSON.stringify(r),data=polarSurface(r,{hideRings:true},1,()=>'#ffffff');assert.ok(data.sampleMap.length);assert.ok(data.sampleMap.every(i=>r.cells[i].kind==='field'));assert.equal(JSON.stringify(r),before);const selected=filterResult(r,['t']);assert.equal(selected.cells,r.cells);assert.equal(selected.samples.length,r.samples.length);
});

test('large type legends paginate and hidden overlays do not accept stale clicks',()=>{
 const scene={showFireCoverage:true},result={turrets:Array.from({length:24},(_,i)=>({id:String(i)}))},view={},labels=[],ctx={fillRect(){},fillText(t){labels.push(t);}};
 drawTypeLegend(ctx,scene,view,result,300,300);assert.ok(labels.some(t=>t.includes('Next')));assert.equal(pickCoverageType(scene,view,250,185),true);assert.equal(view.coverageLegendPage,1);labels.length=0;drawTypeLegend(ctx,scene,view,result,300,300);assert.equal(pickCoverageType(scene,view,160,30),true);assert.equal(scene.coverageTypeKey,'3');view.display={showOverlays:false};assert.equal(pickCoverageType(scene,view,160,30),false);
});

test('legend and its hit targets avoid live navigation bounds at different widget sizes',()=>{
 for(const [width,height,nav] of [[450,700,{left:280,right:438,top:12,bottom:330}],[450,400,{left:210,right:438,top:12,bottom:350}],[900,900,{left:570,right:700,top:12,bottom:300}]]){
  const scene={showFireCoverage:true},view={},result={turrets:[{id:'a'},{id:'b'}]},rects=[],ctx={fillRect(x,y,w,h){rects.push({x,y,w,h});},fillText(){}};
  drawTypeLegend(ctx,scene,view,result,width,height,nav);
  for(const r of rects)assert.ok(r.x+r.w<=nav.left||r.x>=nav.right||r.y+r.h<=nav.top||r.y>=nav.bottom,'legend does not overlap navigation');
  const r=rects[0];assert.equal(pickCoverageType(scene,view,r.x+2,r.y+2),true);assert.equal(scene.coverageTypeKey,'a');
 }
});


test('Ctrl/Cmd legend clicks toggle types; normal clicks isolate and clear',()=>{
 const scene={showFireCoverage:true},result={turrets:[{id:'a'},{id:'b'},{id:'c'}]},view={},fills=[],ctx={fillRect(){fills.push(this.fillStyle);},fillText(){}};
 drawTypeLegend(ctx,scene,view,result,800,600);pickCoverageType(scene,view,560,30);pickCoverageType(scene,view,560,68,{ctrlKey:true});
 assert.deepEqual(activeCoverageType(scene,result).ids,['a','b']);fills.length=0;drawTypeLegend(ctx,scene,view,result,800,600);assert.equal(fills.filter(c=>c==='#37516aee').length,2);
 scene.coverageInspection={turretId:'a'};pickCoverageType(scene,view,560,30,{metaKey:true});assert.equal(scene.coverageInspection,null);assert.deepEqual(activeCoverageType(scene,result).ids,['b']);
 pickCoverageType(scene,view,560,106,{ctrlKey:true});pickCoverageType(scene,view,560,68);assert.deepEqual(activeCoverageType(scene,result).ids,['b']);pickCoverageType(scene,view,560,68);assert.equal(activeCoverageType(scene,result),undefined);
 pickCoverageType(scene,view,560,68,{ctrlKey:true});pickCoverageType(scene,view,560,30,{ctrlKey:true});assert.deepEqual(activeCoverageType(scene,result).ids,['a','b'],'mount order is independent of click order');
});

test('Adding types preserves existing ring positions and sample identity',()=>{
 const r=fixture();r.turrets=[{id:'a',colorIndex:0},{id:'b',colorIndex:1},{id:'c',colorIndex:2}];r.samples[1]={...r.samples[1],potential:3,clear:3,contributors:r.turrets.map(t=>({id:t.id,clear:true}))};
 const rings=ids=>{const filtered=filterResult(r,ids),data=polarSurface(filtered,{},1,()=>'#fff'),points=[];for(let i=0;i<data.turretMap.length;i++)if(data.turretMap[i]==='b')points.push(...data.positions.slice(i*9,i*9+9));return points;};
 assert.deepEqual(rings(['b']),rings(['a','b']));assert.deepEqual(rings(['b']),rings(['a','b','c']));
});


test('wide short viewports keep type buttons in one vertical stack and paginate overflow',()=>{
 const scene={showFireCoverage:true},view={},result={turrets:Array.from({length:12},(_,i)=>({id:String(i)}))},rects=[],ctx={fillRect(x,y,w,h){rects.push({x,y,w,h});},fillText(){}};
 drawTypeLegend(ctx,scene,view,result,1200,300);const buttons=rects.filter(r=>r.h===35);assert.equal(buttons.length,3);assert.equal(new Set(buttons.map(r=>r.x)).size,1);assert.ok(buttons.every((r,i)=>!i||r.y>buttons[i-1].y));
 const pager=rects.find(r=>r.h===24);pickCoverageType(scene,view,pager.x+pager.w-2,pager.y+2);assert.equal(view.coverageLegendPage,1);drawTypeLegend(ctx,scene,view,result,1200,300);pickCoverageType(scene,view,buttons[0].x+2,buttons[0].y+2);assert.equal(scene.coverageTypeKey,'3');
});
