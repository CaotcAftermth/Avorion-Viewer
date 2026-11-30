import {refineSphere} from './coverage-sphere.js';
import {parallelEvaluator} from './coverage-parallel.js';
import {createCoverageEngine} from './coverage-engine.js';
import {refineSlice} from './coverage-refinement.js';
import {sampleTargets} from './coverage-sampling.js';
import {polarSampling,polarSlice} from './coverage-polar.js';
import {createGpuCaster} from './coverage-gpu.js';
let secondary,lastInput,engine,generation=0,gpu=null,gpuShip=null,gpuError='';
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
// Hull rays go to the GPU caster when requested and available; turret geometry,
// aiming and any ray the shader could not finish stay on the exact CPU path.
function caster(enabled){
 if(!enabled){gpu?.dispose();gpu=null;gpuShip=null;return null;}
 if(gpu&&gpuShip===engine.ship)return gpu;
 gpu?.dispose();gpu=null;gpuShip=engine.ship;
 try{gpu=createGpuCaster(engine.ship);gpuError='';}catch(error){gpuError=error.message;}
 return gpu;
}
function evaluateMany(points,footprints,useGpu,scopes=[]){
 const g=caster(useGpu);
 if(!g)return points.map((p,i)=>engine.evaluate(p,footprints[i],scopes[i]||null));
 const plans=points.map((p,i)=>engine.plan(p,footprints[i],scopes[i]||null)),rays=plans.flatMap(p=>p.rays),hits=g.cast(rays);let k=0;
 return plans.map(plan=>{const own=hits.slice(k,k+plan.rays.length);k+=plan.rays.length;
  // Uncertain shader rays are repeated exactly on the CPU.
  return engine.resolve(plan,own.some(h=>h?.uncertain)?null:own);});
}
self.onmessage=async({data})=>{
 const token=++generation,id=data.id;secondary?.dispose();secondary=null;
 if(data.cancel)return;
 try{
  const started=performance.now();
  if(data.input){lastInput=data.input;engine=createCoverageEngine(data.input,engine);}
  if(!engine)throw Error('No coverage geometry available.');
  if(token!==generation)return;
  const useGpu=!!data.options.gpu;caster(useGpu);
  const parallel=!(useGpu&&gpu)&&(self.navigator?.hardwareConcurrency??2)>1?parallelEvaluator(lastInput,(p,f,s)=>evaluateMany(p,f,false,s)):null;secondary=parallel;await parallel?.ready;if(token!==generation){parallel?.dispose();return;}
  const batch=async(p,f=[],s=[])=>parallel?parallel.evaluate(p,f,s):evaluateMany(p,f,useGpu,s);
  const metadata={center:engine.center,minimumRadius:engine.minimumRadius,warnings:[...engine.warnings,...(useGpu&&!gpu?[`GPU hull rays unavailable (${gpuError||'no WebGL2'}); using CPU`]:[])],
   gpu:!!(useGpu&&gpu),rebuiltTurrets:engine.rebuilt,
   turrets:engine.turrets.map((t,colorIndex)=>({id:t.id,name:t.name,colorIndex,position:t.socket.position,estimated:t.muzzles.estimated,constraints:t.constraints}))};
  const details=()=>({...metadata,workers:parallel?.active?2:1,warnings:[...metadata.warnings,...(parallel?.warning?[parallel.warning]:[])]});
  let field=null;
  const reportProgress=(done,total,quality,fraction)=>self.postMessage({id,progress:{done,total,quality,fraction:data.options.quality==='low'?fraction:quality==='low'?.25*fraction:.25+.75*fraction}});
  for(const quality of data.options.quality==='low'?['low']:['low',data.options.quality]){
   const passStarted=performance.now(),final=quality===data.options.quality;
   // Directional slices: perimeter rings, then the dead-zone field (see coverage-polar.js).
   if(data.options.mode==='slice'&&data.options.sliceStyle!=='legacy'){
    const sampling=polarSampling(data.options,engine.center,engine.minimumRadius);
    const post=(result,done)=>self.postMessage({id,result:{...result,...details(),warnings:[...details().warnings,...(result.polar.limited?['Sampling budget reached; retained complete coverage at reduced precision']:[])],quality,elapsed:performance.now()-passStarted,totalElapsed:performance.now()-started},final:final&&done});
    const result=await polarSlice(sampling,{quality,seeds:engine.fixedDirections,aimingAxes:engine.aimingAxes,fieldIds:data.options.fieldIds||null,zoomDetail:data.options.zoomDetail||1,evaluate:(p,f,s)=>engine.evaluate(p,f,s),
     evaluateMany:batch,
     checkpoint:async(done,progress)=>{reportProgress(done,'adaptive',quality,progress?.fraction??Math.min(.99,done/60000));await pause();if(token!==generation)throw Error('Cancelled');},
     // Refined arcs replace the preview's arcs while its field stays on screen.
     onArcs:async arcs=>{if(token!==generation)return;const keep=field?field.cells.map((c,i)=>[c,field.samples[i]]):[];
      post({...arcs,cells:[...arcs.cells,...keep.map(x=>x[0])],samples:[...arcs.samples,...keep.map(x=>x[1])]},false);await pause();}});
    if(token!==generation)return;post(result,true);
    field={cells:result.cells.filter(c=>c.kind==='field'),samples:result.samples.filter((_,i)=>result.cells[i].kind==='field')};await pause();if(token!==generation)return;continue;
   }
   const sampling=sampleTargets({...data.options,quality},engine.center,engine.minimumRadius),samples=[];
   // GPU batches are larger: each batch costs one synchronous readback.
   const chunk=useGpu&&gpu?1024:512;
   for(let i=0;sampling.mode!=='slice'&&i<sampling.cells.length;i+=chunk){
    const cells=sampling.cells.slice(i,i+chunk);samples.push(...await batch(cells.map(c=>c.point),cells.map(()=>0)));
    reportProgress(Math.min(sampling.cells.length,i+chunk),sampling.cells.length,quality,.15*Math.min(1,(i+chunk)/sampling.cells.length));await pause();if(token!==generation)return;
   }
   if(token!==generation)return;
   let refined=null;
   if(sampling.mode==='slice')refined=await refineSlice(sampling,(p,f)=>engine.evaluate(p,f),{
    depth:quality==='low'?1:quality==='high'?3:2,footprintSensitive:engine.footprintSensitive,
    evaluateMany:batch,
    checkpoint:async(done,progress)=>{reportProgress(done,'adaptive',quality,progress?.fraction??Math.min(.99,done/60000));await pause();if(token!==generation)throw Error('Cancelled');}
   });
   if(sampling.mode==='sphere')refined=await refineSphere(sampling,samples,{quality,evaluateMany:batch,seeds:engine.fixedDirections,checkpoint:async done=>{reportProgress(done,'adaptive',quality,.15+.85*Math.min(.99,done/60000));await pause();if(token!==generation)throw Error('Cancelled');}});
   if(token!==generation)return;
   self.postMessage({id,result:{...sampling,samples,...refined,...details(),warnings:[...details().warnings,...(refined?.refinement.limited?['Boundary refinement budget reached; remaining edges are approximate']:[])],quality,elapsed:performance.now()-passStarted,totalElapsed:performance.now()-started},final});
   await pause();if(token!==generation)return;
  }
 }catch(error){if(token===generation)self.postMessage({id,error:error.message});}
};
