import test from 'node:test';
import assert from 'node:assert/strict';
import {polarSampling,polarSlice,polarSummary,circularRuns,signature,ARC_TOLERANCE,PROBE_LIMIT} from '../src/turrets/coverage-polar.js';
import {classifySample,filterResult,COVERAGE_DEFAULTS} from '../src/turrets/coverage-sampling.js';
import {coverageStats,exportCoverage} from '../src/turrets/coverage-stats.js';
import {polarSurface} from '../src/turrets/coverage-surface.js';

// Synthetic top-plane world: bearing is measured from +X toward +Z.
// Turret a fires 30°..120° (blocked 120°..150°) and cannot reach closer than 4.
// Turret b fires 100°..200° at any distance. The hull fills radius 1.
const deg=Math.PI/180,within=(a,lo,hi)=>a>=lo*deg&&a<=hi*deg;
function world(){
 let calls=0;
 const evaluate=point=>{
  calls++;const angle=((Math.atan2(point[2],point[0])%(2*Math.PI))+2*Math.PI)%(2*Math.PI),r=Math.hypot(point[0],point[2]);
  const s={point,valid:r>=1,contributors:[],unresolved:[]};
  if(s.valid){
   if(within(angle,30,120)&&r>4)s.contributors.push({id:'a',name:'A',clear:true,paths:[]});
   else if(within(angle,120,150)&&r>4)s.contributors.push({id:'a',name:'A',clear:false,paths:[]});
   if(within(angle,100,200))s.contributors.push({id:'b',name:'B',clear:true,paths:[]});
  }
  s.potential=s.contributors.length;s.clear=s.contributors.filter(t=>t.clear).length;s.obstructed=s.potential-s.clear;s.classification=classifySample(s);return s;
 };
 return {evaluate,calls:()=>calls};
}
const turrets=[{id:'a',name:'A',colorIndex:0},{id:'b',name:'B',colorIndex:1}];
async function run(quality='medium',extra={}){
 const w=world(),sampling=polarSampling({...COVERAGE_DEFAULTS,plane:'top',extent:10},[0,0,0],1),partial=[];
 const result=await polarSlice(sampling,{quality,evaluate:w.evaluate,onArcs:async r=>partial.push(r),...extra});
 return {result:{...result,turrets},partial,calls:w.calls()};
}

test('perimeter rings find each turret edge to within the angular tolerance',async()=>{
 const {result,partial}=await run();const s=polarSummary(result),tol=result.polar.arcTolerance/deg;
 const a=s.turrets.find(t=>t.id==='a'),b=s.turrets.find(t=>t.id==='b');
 assert.ok(Math.abs(a.clear-90)<=tol,`a clear ${a.clear}`);assert.ok(Math.abs(a.obstructed-30)<=tol,`a blocked ${a.obstructed}`);
 assert.ok(Math.abs(b.clear-100)<=tol,`b clear ${b.clear}`);
 assert.ok(Math.abs(s.covered*360-170)<=2*tol);assert.ok(Math.abs(s.overlap*360-20)<=2*tol);
 assert.ok(Math.abs(s.longestBlind.degrees-190)<=2*tol,'blind arc wraps through 0°');assert.ok(Math.abs(s.longestBlind.center-295)<=tol);
 assert.equal(partial.length,1,'arcs are reported before the field');assert.ok(partial[0].cells.every(c=>c.kind==='arc'));
 assert.ok(result.cells.every(c=>c.kind!=='arc'||Math.floor(c.from/(Math.PI/2)+1e-9)===Math.floor((c.to-1e-9)/(Math.PI/2))),'arc pieces never cross a quadrant edge');
});

test('dead-zone field resolves the minimum engagement distance per bearing',async()=>{
 const {result}=await run();const s=polarSummary(result),r=result.extent*.01;
 const at=angle=>result.cells.map((c,i)=>[c,result.samples[i]]).filter(([c])=>c.kind==='field'&&c.from<=angle*deg&&c.to>=angle*deg);
 const edge=at(60).find(([,x])=>x.clear)[0].r0;assert.ok(Math.abs(edge-4)<=r,`a engages from ${edge}`);
 assert.ok(at(150).some(([,x])=>x.clear)&&at(150).find(([,x])=>x.clear)[0].r0<=1+r,'b engages right outside the hull');
 assert.ok(at(300).every(([c,x])=>!x.valid||!x.clear),'uncovered bearing is dead out to the extent');
 assert.ok(s.deadZone.max>=result.extent*(1-1e-9)&&s.deadZone.open>.4&&s.deadZone.open<.6);
});

test('work scales with edges, the safety cap is reported, and statistics are angular',async()=>{
 const {result,calls}=await run();
 assert.ok(calls<20000,`medium used ${calls} evaluations`);assert.equal(result.polar.limited,false);assert.equal(result.polar.evaluations,calls);
 const stats=coverageStats(result);assert.ok(Math.abs(stats.total.covered-170/360)<.002,'field cells carry no statistical weight');
 const only=filterResult(result,['b']);assert.ok(Math.abs(polarSummary(only).covered*360-100)<=2*ARC_TOLERANCE/deg,'filters stay exact because intervals split on per-turret signatures');
 const capped=await run('high',{evaluate:(()=>{const w=world();let n=0;return p=>{n++;return w.evaluate(p);};})()});assert.ok(capped.result.polar.evaluations<=PROBE_LIMIT);
});

test('circular runs merge across 0° and keep a single full-circle run',()=>{
 const p=(angle,id)=>({angle,signature:id,sample:{}});
 assert.deepEqual(circularRuns([p(0,'x'),p(1,'x'),p(2,'x')]).map(r=>[r.from,r.to]),[[0,2*Math.PI]]);
 const runs=circularRuns([p(.1,'x'),p(1,'y'),p(6,'x')]);assert.equal(runs.length,2);
 const x=runs.find(r=>r.probe.signature==='x');assert.ok(Math.abs(x.from-3.5)<1e-9&&Math.abs(x.to-2*Math.PI-.55)<1e-9,'x wraps through 0°');
 assert.equal(signature({valid:true,unresolved:[],contributors:[{id:'b',clear:true},{id:'a',clear:false}]}),signature({valid:true,unresolved:[],contributors:[{id:'a',clear:false},{id:'b',clear:true}]}));
});

test('fixed-weapon boresight seeds find a cone narrower than the coarse step',async()=>{
 // A 0.5° half-angle cone at 77.3°: Low samples every 2°, so only a seed hits it.
 const center=77.3*deg,evaluate=point=>{const angle=Math.atan2(point[2],point[0]),hit=Math.abs(angle-center)<=.5*deg;const s={point,valid:true,unresolved:[],contributors:hit?[{id:'f',clear:true,paths:[]}]:[]};s.potential=s.clear=s.contributors.length;s.obstructed=0;s.classification=classifySample(s);return s;};
 const sampling=polarSampling({...COVERAGE_DEFAULTS,plane:'top',extent:10},[0,0,0],1),fixed=[{id:'f',name:'F'}];
 const unseeded=await polarSlice(sampling,{quality:'low',evaluate});assert.equal(polarSummary({...unseeded,turrets:fixed}).covered,0,'coarse bearings miss the cone');
 const seeded=await polarSlice(sampling,{quality:'low',evaluate,seeds:[[Math.cos(center),.01,Math.sin(center)],[0,1,0]]});
 assert.ok(Math.abs(polarSummary({...seeded,turrets:fixed}).turrets[0].clear-1)<=2*ARC_TOLERANCE/deg,'both cone edges are bisected; the vertical seed is ignored');
});

test('polar display and export keep every cell mapped to its analyzed sample',async()=>{
 const {result}=await run('low'),surface=polarSurface(result,{...COVERAGE_DEFAULTS,metric:'clear'},5,()=>'#ff0000');
 assert.equal(surface.positions.length/9,surface.sampleMap.length);assert.equal(surface.colors.length,surface.positions.length);
 assert.ok(surface.sampleMap.every(i=>result.samples[i].valid),'the hull is left open');
 assert.ok(surface.edges.length>0&&surface.edgeColors.length===surface.edges.length,'dead-zone contours are drawn');
 const csv=exportCoverage(result,'csv').trim().split('\n');assert.match(csv[0],/,kind,bearing_from_deg,bearing_to_deg,r0,r1$/);assert.equal(csv.length,result.samples.length+1);
 const json=JSON.parse(exportCoverage(result,'json'));assert.ok(json.polar.summary.turrets.length===2&&json.samples.some(r=>r.kind==='field'));
});


test('yaw-axis seeds preserve a narrow finite aiming gap between coarse distances',async()=>{
 const sampling=polarSampling({...COVERAGE_DEFAULTS,plane:'top',extent:10},[0,0,0],1);
 const evaluate=point=>{const clear=Math.abs(point[2]-.37)>.05,contributors=clear?[{id:'a',clear:true,paths:[]}]:[];return {point,valid:true,contributors,unresolved:[],potential:contributors.length,clear:contributors.length,obstructed:0,classification:clear?'covered':'uncovered'};};
 const result=await polarSlice(sampling,{quality:'low',evaluate,aimingAxes:[{point:[0,0,.37],direction:[1,0,0]}]});
 for(const angle of [30,60,90,120,150]){
  const cells=result.cells.map((c,i)=>[c,result.samples[i]]).filter(([c])=>c.kind==='field'&&c.from<=angle*deg&&c.to>=angle*deg);
  assert.ok(cells.some(([c,s])=>!s.potential&&c.r0<.37/Math.sin(angle*deg)&&c.r1>.37/Math.sin(angle*deg)),`gap found at ${angle} degrees`);
 }
 assert.ok(result.samples.filter((s,i)=>result.cells[i].kind==='arc').every(s=>s.clear===evaluate(s.point).clear),'rings include finite gaps wherever they reach the perimeter');
 assert.equal(result.polar.limited,false);
});


test('rings reuse the finite field perimeter for offset limits and obstruction transitions',async()=>{
 const sampling=polarSampling({...COVERAGE_DEFAULTS,plane:'top',extent:10,offset:2},[0,0,0],1),partial=[];
 const evaluate=point=>{const eligible=point[0]>2.5,clear=point[2]>-3,contributors=eligible?[{id:'a',clear,paths:[{origin:[2.5,3,1],target:point}]}]:[];const s={point,valid:true,contributors,unresolved:[],potential:contributors.length,clear:contributors.filter(t=>t.clear).length,obstructed:contributors.filter(t=>!t.clear).length};s.classification=classifySample(s);return s;};
 const result=await polarSlice(sampling,{quality:'medium',evaluate,onArcs:async r=>partial.push(r)});
 for(const r of [partial[0],result])for(let i=0;i<r.cells.length;i++){
  const cell=r.cells[i],sample=r.samples[i];if(cell.kind!=='arc')continue;
  assert.ok(Math.abs(Math.hypot(sample.point[0],sample.point[2])-10)<1e-8);assert.equal(sample.point[1],2);assert.equal(sample.polar.perimeter,true);assert.equal(sample.polar.distance,10);
  assert.equal(signature(sample),signature(evaluate(sample.point)));
  if(r===result){
   const outer=result.cells.findIndex((c,j)=>c.kind==='field'&&c.r1===10&&Math.abs(result.samples[j].polar.bearing-sample.polar.bearing)<1e-10);
   assert.ok(outer>=0);assert.equal(signature(sample),signature(result.samples[outer]),'ring and adjacent outer field agree for every turret');
   assert.deepEqual(sample.contributors[0]?.paths[0]?.target,sample.contributors.length?sample.point:undefined,'inspection paths retain their actual finite target');
  }
 }
 assert.ok(result.samples.some((s,i)=>result.cells[i].kind==='arc'&&s.obstructed));
});


test('top, front and port slices preserve the same perimeter and field behavior in their cardinal planes',async()=>{
 const summaries=[];
 for(const [plane,axes] of [['top',[0,2,1]],['front',[0,1,2]],['side',[2,1,0]]]){
  const center=[3,-2,5],sampling=polarSampling({...COVERAGE_DEFAULTS,plane,offset:1.5,extent:10},center,1),w=world();
  const result=await polarSlice(sampling,{quality:'low',evaluate:point=>({...w.evaluate([point[axes[0]]-sampling.origin[axes[0]],0,point[axes[1]]-sampling.origin[axes[1]]]),point})});result.turrets=turrets;
  for(const sample of result.samples)assert.ok(Math.abs(sample.point[axes[2]]-center[axes[2]]-1.5)<1e-9,'all targets lie in the selected plane');
  const surface=polarSurface(result,{},2,()=>'#88bbdd');assert.ok(surface.positions.length&&surface.edges.length);for(let i=axes[2];i<surface.positions.length;i+=3)assert.ok(Math.abs(surface.positions[i]-sampling.origin[axes[2]])<1e-9,'rings and field stay coplanar');
  summaries.push(polarSummary(result));
 }
 for(const summary of summaries.slice(1)){assert.ok(Math.abs(summary.covered-summaries[0].covered)<.003);assert.ok(Math.abs(summary.overlap-summaries[0].overlap)<.003);assert.ok(Math.abs(summary.deadZone.mean-summaries[0].deadZone.mean)<.1);assert.ok(Math.abs(summary.longestBlind.degrees-summaries[0].longestBlind.degrees)<1);}
});

test('adaptive progress advances monotonically through real work stages to completion',async()=>{
 const updates=[],w=world(),sampling=polarSampling({...COVERAGE_DEFAULTS,plane:'top',extent:10},[0,0,0],1);await polarSlice(sampling,{quality:'high',evaluate:w.evaluate,checkpoint:async(done,p)=>updates.push([done,p.fraction])});
 assert.ok(updates.length>8);assert.equal(updates.at(-1)[1],1);assert.ok(updates.some(([,f])=>f>0&&f<.2));assert.ok(updates.some(([,f])=>f>.2&&f<1));for(let i=1;i<updates.length;i++){assert.ok(updates[i][0]>=updates[i-1][0]);assert.ok(updates[i][1]>=updates[i-1][1]);assert.ok(updates[i][1]<=1);}
});


test('an exhausted budget keeps a complete coarse field and matching rings',async()=>{
 const {result}=await run('low',{budget:1000});assert.equal(result.polar.limited,true);assert.ok(result.polar.evaluations<=1000);
 const field=new Map();for(let i=0;i<result.cells.length;i++){const c=result.cells[i];if(c.kind==='field'){assert.ok(c.r1>c.r0);field.set(c.bearingIndex,c.to-c.from);}else{const s=result.samples[i],j=result.cells.findIndex((f,k)=>f.kind==='field'&&f.r1===result.extent&&Math.abs(result.samples[k].polar.bearing-s.polar.bearing)<1e-10);assert.ok(j>=0);assert.equal(signature(s),signature(result.samples[j]));}}
 assert.ok(Math.abs([...field.values()].reduce((n,w)=>n+w,0)-Math.PI*2)<1e-8);assert.ok(Math.abs(result.cells.filter(c=>c.kind==='arc').reduce((n,c)=>n+c.weight,0)-Math.PI*2)<1e-8);
});

test('overview refinement ignores internal contributor swaps; individual focus requests their boundaries',async()=>{
 const sampling=polarSampling({...COVERAGE_DEFAULTS,plane:'top',extent:10},[0,0,0],1),evaluate=point=>{const r=Math.hypot(point[0],point[2]),edge=4+2*Math.sin(Math.atan2(point[2],point[0])*3),id=r<edge?'a':'b';return {point,valid:true,potential:1,clear:1,obstructed:0,classification:'covered',unresolved:[],contributors:[{id,clear:true,paths:[]}]};};
 const overview=await polarSlice(sampling,{quality:'low',evaluate}),focus=await polarSlice(sampling,{quality:'low',fieldIds:['a'],evaluate});assert.ok(focus.polar.evaluations>overview.polar.evaluations);assert.ok(focus.cells.some(c=>c.kind==='field'&&c.r0>1&&c.r0<9));
});

test('quality controls tolerances and zoom detail tightens them without changing the target circle',async()=>{
 const low=(await run('low')).result,medium=(await run('medium')).result,high=(await run('high')).result,zoom=(await run('low',{zoomDetail:4})).result;
 assert.ok(low.polar.arcTolerance>medium.polar.arcTolerance&&medium.polar.arcTolerance>high.polar.arcTolerance);assert.ok(low.polar.radialTolerance>medium.polar.radialTolerance&&medium.polar.radialTolerance>high.polar.radialTolerance);assert.equal(zoom.polar.arcTolerance,low.polar.arcTolerance/4);assert.equal(zoom.extent,low.extent);
});


test('focused interiors resolve thin boundaries more precisely without increasing overview precision',async()=>{
 const overview=(await run('low')).result,focused=(await run('low',{fieldIds:['a']})).result;
 assert.equal(focused.polar.radialTolerance,overview.polar.radialTolerance/4);
 assert.equal(focused.polar.arcTolerance,overview.polar.arcTolerance,'ring precision stays shared');
 assert.equal(focused.polar.limited,false);assert.equal(focused.extent,overview.extent);
});
