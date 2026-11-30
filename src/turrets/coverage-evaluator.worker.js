import {createCoverageEngine} from './coverage-engine.js';
let engine;
self.onmessage=({data})=>{try{
 if(data.input){engine=createCoverageEngine(data.input);self.postMessage({id:data.id,ready:true});return;}
 if(!engine)throw Error('No coverage geometry available.');
 self.postMessage({id:data.id,samples:data.points.map((p,i)=>engine.evaluate(p,data.footprints[i]||0,data.scopes?.[i]||null))});
}catch(error){self.postMessage({id:data.id,error:error.message});}};
