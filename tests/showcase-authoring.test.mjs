import test from 'node:test';
import assert from 'node:assert/strict';
import {sequencePhases,showcaseAt} from '../src/turrets/showcase.js';
import {sameFrame,authoringTime,rebuildAtPlayhead} from '../src/turrets/authoring-ui.js';
import {createStudio} from '../src/turrets/studio.js';
import {demoProject} from '../src/turrets/core.js';
import {KEYED_CAMERA} from '../src/turrets/camera-keys.js';
test('phase overview and playback share ordered overrides and weapon-specific defaults',()=>{
 const show={duration:20,phases:{Firing:{at:.22,fire:false},Closing:{at:.8}}},phases=sequencePhases(show,'beam');assert.equal(phases.find(p=>p.name==='Detail').camera,'barrel-sight');assert.equal(phases.find(p=>p.name==='Firing').fire,false);
 for(const phase of phases){assert.equal(showcaseAt(phase.at*20,show,'beam').name,phase.name);}
 assert.deepEqual(sequencePhases({...show,phases:{}},'beam'),sequencePhases({},'beam'));
});
test('frame collisions follow the selected simulation rate rather than a fixed time epsilon',()=>{
 const r={settings:{timeline:{fps:30}}};assert.equal(sameFrame(r,0,1/120),true);r.settings.timeline.fps=60;assert.equal(sameFrame(r,0,1/60),false);assert.equal(authoringTime(r,2),'F120 · 2.00 s');
});
test('rebuilding edited events preserves time, paused/playing state and shared selection',()=>{
 const old={document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};globalThis.document={querySelectorAll:()=>[]};globalThis.requestAnimationFrame=()=>0;globalThis.cancelAnimationFrame=()=>{};
 const a=demoProject().assets[0];a.simulation={mode:'both'};const r=createStudio(a,{},()=>{});
 try{r.settings.showcase={camera:KEYED_CAMERA,keys:[],events:[{id:'end',time:3,fire:true}]};r.seek(.5);assert.ok(r.count>0);r.selectTimelineItem('event','first');r.settings.showcase.events.unshift({id:'first',time:0,fire:false});rebuildAtPlayhead(r);assert.equal(r.clock.time,.5);assert.equal(r.count,0);assert.equal(r.clock.playing,false);assert.deepEqual(r.timelineSelection,{kind:'event',id:'first'});r.play();rebuildAtPlayhead(r);assert.equal(r.clock.time,.5);assert.equal(r.clock.playing,true);}finally{r.dispose();for(const [key,value] of Object.entries(old)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});
