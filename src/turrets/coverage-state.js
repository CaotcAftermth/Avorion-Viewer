import {activeCoverageType} from './coverage-groups.js';
import {metrics} from '../navigation.js';
import {liveBlocks} from '../ship-structure.js';
import {mounts} from './mounts.js';
import {sceneSockets} from './sockets.js';
import {coverageOptions,analysisKey,filterResult} from './coverage-sampling.js';
const resolutions=new WeakMap();
export function updateCoverageResolution(scene,view,width,height){
 if(!scene.showFireCoverage||!scene.model||view.display?.showOverlays===false||(scene.weaponCoverage?.mode||'slice')!=='slice')return;
 const state=states.get(scene),bounds=scene.model.bounds,extent=Number(scene.weaponCoverage?.extent)||state?.raw?.extent||Math.hypot(...['x','y','z'].map(k=>bounds.max[k]-bounds.min[k]))/2*1.15*1.5;
 const pixels=metrics(view,width,height).scale*extent,bucket=Math.max(1,Math.min(8,2**Math.ceil(Math.log2(Math.max(1,pixels/400))))),old=resolutions.get(scene);
 let resolution=old;
 if(resolution?.model!==scene.model){for(const pending of resolution?.pending?.values()||[])clearTimeout(pending.timer);resolution={model:scene.model,details:new Map(),pending:new Map()};resolutions.set(scene,resolution);}
 const plane=scene.weaponCoverage?.plane||'top',pending=resolution.pending.get(plane);
 if(bucket<=(resolution.details.get(plane)||1)){if(pending){clearTimeout(pending.timer);resolution.pending.delete(plane);}return;}
 // Render/progress events at the same zoom must not postpone refinement.
 // Wheel/pinch movement replaces the pending request until the view settles.
 if(pending?.pixels===pixels)return;
 if(pending)clearTimeout(pending.timer);
 const request={pixels,timer:null};resolution.pending.set(plane,request);
 request.timer=setTimeout(()=>{
  if(resolutions.get(scene)!==resolution||resolution.pending.get(plane)!==request)return;
  resolution.pending.delete(plane);
  if(!scene.showFireCoverage||scene.model!==resolution.model||view.display?.showOverlays===false)return;
  resolution.details.set(plane,Math.max(resolution.details.get(plane)||1,bucket));notify();
 },400);
}
const states=new WeakMap();let geometryVersion=0;
const notify=()=>window.dispatchEvent(new Event('avorion-model-ready'));
export function coverageProgressValue(state,now=performance.now()){const t=Math.max(0,Math.min(1,(now-(state?.progressAt??now))/250));return (state?.progressFrom||0)+((state?.progressTo||0)-(state?.progressFrom||0))*t;}
function advanceProgress(state,fraction){if(!Number.isFinite(fraction))return;const now=performance.now();state.progressFrom=coverageProgressValue(state,now);state.progressAt=now;state.progressTo=Math.max(state.progressTo||0,Math.min(1,fraction));}
export const currentCoverage=scene=>states.get(scene);
export function coverageViewResult(scene){const r=states.get(scene)?.result;return r?.fieldIds?filterResult(r,r.fieldIds):r;}
// Identity comparison alone restarts analysis every frame when the block list is
// rebuilt on each call (for example before a model revision is assigned).
const sameBlocks=(a,b)=>a===b||!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i]);
export function coverageFilter(scene,options=coverageOptions(scene),list=mounts(scene)){
 if(options.selection==='selected')return scene.selectedTurretIds?.size?[...scene.selectedTurretIds]:scene.selectedTurretId?[scene.selectedTurretId]:[];
 if(options.selection==='group')return list.filter(m=>options.group&&m.coverage?.group===options.group).map(m=>m.id);
 return null;
}
// Keep a pinned inspection on the same analyzed position when a refined pass
// replaces the preview, instead of discarding it.
function repin(inspection,result){
 if(!inspection||!result)return null;
 let best=-1,distance=Infinity;
 // Polar slices: bearings are stable across passes, sample cells are not.
 const focus=inspection.turretId;if(focus&&!result.turrets.some(t=>t.id===focus))return null;
 const p=inspection.sample?.polar;
 // A ring identifies a turret, not one representative probe. Coarse preview
 // runs can move that probe far away while still containing the clicked bearing.
 if(focus&&p?.perimeter){const tau=2*Math.PI,index=result.cells.findIndex(c=>c.kind==='arc'&&((p.bearing-c.from)%tau+tau)%tau<=c.to-c.from+1e-9);if(index>=0)return {index,turretId:focus,sample:result.samples[index],center:result.center};}
 if(!inspection.sample){const index=result.cells.findIndex(c=>c.kind==='arc');return focus&&index>=0?{index,turretId:focus,sample:result.samples[index],center:result.center}:null;}
 if(p&&result.polar){
  result.samples.forEach((s,i)=>{const q=s.polar;if(!q||!!q.perimeter!==!!p.perimeter)return;const turn=Math.abs(((q.bearing-p.bearing)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI),d=turn*result.extent+(p.perimeter?0:Math.abs(q.distance-p.distance));if(d<distance){distance=d;best=i;}});
  return best>=0&&(focus||distance<=result.extent*.1)?{index:best,turretId:inspection.turretId,sample:result.samples[best],center:result.center}:null;
 }
 result.samples.forEach((s,i)=>{const d=Math.hypot(...s.point.map((n,k)=>n-inspection.sample.point[k]));if(d<distance){distance=d;best=i;}});
 const limit=result.mode==='sphere'?(result.radius||1)*.25:(result.step||result.extent||1);
 return best>=0&&distance<=limit?{index:best,turretId:inspection.turretId,sample:result.samples[best],center:result.center}:null;
}
function present(scene,s){
 s.result=filterResult(s.raw,s.filterIds);
 if(s.result!==s.presented){s.presented=s.result;scene.coverageHover=null;scene.coverageInspection=repin(scene.coverageInspection,s.result);}
}
export function ensureCoverage(scene){
 let s=states.get(scene);
 if(!scene.showFireCoverage||!scene.loaded){s?.worker?.terminate();states.delete(scene);return null;}
 if(!mounts(scene).length){s?.worker?.terminate();states.delete(scene);return null;}
 if(!s){s={id:0,requests:0,cache:new Map()};states.set(scene,s);}
 const blocks=liveBlocks(scene),list=mounts(scene),options=coverageOptions(scene),hidden=JSON.stringify([...scene.hiddenIds||[]].sort()),rules=JSON.stringify([options.includeHidden,options.includeTransparent,options.includeDecorative]);
 const blocksChanged=!sameBlocks(s.blocks,blocks);
 const geometryChanged=blocksChanged||(s.appearance!==scene.appearanceRevision&&s.mounts===list)||s.hidden!==hidden||s.rules!==rules;
 const engineChanged=geometryChanged||s.mounts!==list;
 const group=activeCoverageType(scene,{turrets:list.map(m=>({id:m.id,name:m.asset?.name}))});
 const filterIds=coverageFilter(scene,options,list),scope=scene.coverageInspection?.turretId?[scene.coverageInspection.turretId]:group?.ids||filterIds||null;
 options.fieldIds=options.mode==='slice'?(filterIds&&scope?scope.filter(id=>filterIds.includes(id)):scope):null;
 options.zoomDetail=resolutions.get(scene)?.model===scene.model?resolutions.get(scene).details.get(options.plane||'top')||1:1;
 const key=analysisKey(options),filterKey=JSON.stringify(filterIds);
 if(!s.worker){s.worker=new Worker(new URL('./coverage.worker.js',import.meta.url),{type:'module'});
  s.worker.onmessage=({data})=>{if(data.id!==s.id)return;if(data.progress){advanceProgress(s,Math.min(.99,data.progress.fraction??(typeof data.progress.total==='number'?data.progress.done/data.progress.total:0)));s.progress=data.progress;s.status=`${data.progress.quality} · ${data.progress.done}/${data.progress.total} targets`;}if(data.result){s.raw=data.result;present(scene,s);s.status=data.final?'':`${data.result.quality} preview · refining`;s.final=data.final;if(data.final){// Keep one overview per plane; scoped entries use the remaining LRU slots.
 if(!s.raw.fieldIds)for(const [key,r] of s.cache)if(!r.fieldIds&&r.mode===s.raw.mode&&r.plane===s.raw.plane)s.cache.delete(key);
 s.cache.delete(s.key);s.cache.set(s.key,s.raw);while(s.cache.size>12){const scoped=[...s.cache].find(([,r])=>r.fieldIds);s.cache.delete(scoped?.[0]??s.cache.keys().next().value);}advanceProgress(s,1);s.completedAt=performance.now()+250;s.progress=null;}}if(data.error){s.status=data.error;s.error=true;}notify();};
  s.worker.onerror=e=>{s.status=e.message||'Coverage worker failed';s.error=true;notify();};
 }
 // Turret selection and groups are display filters over a result that already
 // contains every enabled turret, so changing them never re-runs the analysis.
 if(s.filterKey!==filterKey){s.filterKey=filterKey;s.filterIds=filterIds;if(s.raw)present(scene,s);}
 if(engineChanged||s.key!==key||s.recalculate!==options.recalculate){
  const wasRunning=s.requests>0&&!s.final&&!s.error;
  if(engineChanged||s.recalculate!==options.recalculate)s.cache.clear();
  if(geometryChanged)s.shipKey=++geometryVersion;
  s.blocks=blocks;s.appearance=scene.appearanceRevision;s.hidden=hidden;s.rules=rules;s.mounts=list;s.key=key;s.recalculate=options.recalculate;
  s.id++;
  const cached=s.cache.get(key);if(cached){s.cache.delete(key);s.cache.set(key,cached);if(wasRunning)s.worker.postMessage({id:s.id,cancel:true});s.raw=cached;present(scene,s);s.final=true;s.error=false;s.status='';s.progress=null;s.completedAt=null;s.progressFrom=s.progressTo=1;s.progressAt=performance.now();return s;}
  s.requests++;s.raw=null;s.result=null;s.final=false;s.error=false;s.progress=null;s.completedAt=null;s.progressFrom=0;s.progressTo=0;s.progressAt=performance.now();s.status='Preparing weapon coverage…';scene.coverageHover=null;
  const input=engineChanged?{geometryAvailable:blocks.length>0,blocks:blocks.map(({el,itemEl,...b})=>b),mounts:list,sockets:sceneSockets(scene),shipKey:s.shipKey,hiddenIds:[...scene.hiddenIds||[]],rules:{includeHidden:options.includeHidden,includeTransparent:options.includeTransparent,includeDecorative:options.includeDecorative}}:undefined;
  s.worker.postMessage({id:s.id,input,options});
 }return s;
}
