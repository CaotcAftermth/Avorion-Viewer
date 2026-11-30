// The coordinator evaluates half of each batch while one helper evaluates the
// other half. Both engines retain all hull and mounted-turret obstructions.
export function parallelEvaluator(input,local,createWorker=()=>new Worker(new URL('./coverage-evaluator.worker.js',import.meta.url),{type:'module'})){
 let worker,pending=null,next=0,disposed=false;
 const api={active:false,warning:null,dispose(){disposed=true;worker?.terminate();pending?.reject(Error('Cancelled'));pending=null;api.active=false;}};
 const fail=error=>{worker?.terminate();api.active=false;api.warning='Second coverage worker unavailable; using one worker. '+error.message;const job=pending;pending=null;job?.reject(error);};
 const call=data=>new Promise((resolve,reject)=>{const id=++next,timer=setTimeout(()=>fail(Error('Worker timed out')),60000);pending={id,resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}};try{worker.postMessage({id,...data});}catch(error){fail(error);}});
 api.ready=(async()=>{ try{worker=createWorker();worker.onmessage=({data})=>{if(data.id!==pending?.id)return;if(data.error){fail(Error(data.error));return;}const job=pending;pending=null;job.resolve(data);};worker.onerror=e=>{e.preventDefault?.();fail(Error(e.message||'Worker failed'));};worker.onmessageerror=()=>fail(Error('Worker message failed'));await call({input});api.active=true;}catch(error){if(disposed)throw error;fail(error);}})();
 api.evaluate=async(points,footprints=[],scopes=[])=>{
  await api.ready;if(disposed)throw Error('Cancelled');if(!api.active||points.length<2)return local(points,footprints,scopes);
  const mid=Math.ceil(points.length/2),remote=call({points:points.slice(mid),footprints:footprints.slice(mid),scopes:scopes.slice(mid)});let first;
  try{first=local(points.slice(0,mid),footprints.slice(0,mid),scopes.slice(0,mid));}catch(error){remote.catch(()=>{});throw error;}
  try{return first.concat((await remote).samples);}catch(error){if(disposed)throw error;return first.concat(local(points.slice(mid),footprints.slice(mid),scopes.slice(mid)));}
 };
 return api;
}
