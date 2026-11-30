import test from 'node:test';import assert from 'node:assert/strict';
import {parallelEvaluator} from '../src/turrets/coverage-parallel.js';
const local=(p,f)=>p.map((x,i)=>[x,f[i]||0]);
class Worker {postMessage(d){queueMicrotask(()=>this.onmessage({data:{id:d.id,...(d.input?{ready:true}:{samples:local(d.points,d.footprints)})}}));}terminate(){this.stopped=true;}}
test('parallel evaluator preserves target ordering and footprints',async()=>{const p=parallelEvaluator({},local,()=>new Worker());await p.ready;assert.equal(p.active,true);assert.deepEqual(await p.evaluate([1,2,3,4,5],[.1,.2,.3,.4,.5]),local([1,2,3,4,5],[.1,.2,.3,.4,.5]));p.dispose();});
test('failed helper retries its half locally and remains a single worker',async()=>{const w=new Worker(),p=parallelEvaluator({},local,()=>w);await p.ready;w.postMessage=()=>queueMicrotask(()=>w.onerror({message:'lost'}));assert.deepEqual(await p.evaluate([1,2,3],[0,1,2]),local([1,2,3],[0,1,2]));assert.equal(p.active,false);assert.match(p.warning,/using one worker/);p.dispose();});
test('startup failure falls back and cancellation rejects stale initialization',async()=>{const p=parallelEvaluator({},local,()=>{throw Error('unsupported');});await p.ready;assert.deepEqual(await p.evaluate([1]),[[1,0]]);p.dispose();const w=new Worker();w.postMessage=()=>{};const q=parallelEvaluator({},local,()=>w),done=assert.rejects(q.ready,/Cancelled/);q.dispose();await done;assert.equal(w.stopped,true);});

test('attacker scopes and target ordering survive both worker halves',async()=>{
 const local=(p,f,s)=>p.map((point,i)=>({point,scope:s[i]})),w=new Worker();w.postMessage=d=>queueMicrotask(()=>w.onmessage({data:{id:d.id,...(d.input?{ready:true}:{samples:local(d.points,d.footprints,d.scopes)})}}));const p=parallelEvaluator({},local,()=>w);await p.ready;assert.deepEqual(await p.evaluate([1,2,3],[0,0,0],[['a'],null,['b']]),local([1,2,3],[0,0,0],[['a'],null,['b']]));p.dispose();
});
