import test from 'node:test';
import assert from 'node:assert/strict';
import {showcaseExportOptions} from '../src/turrets/showcase-export-ui.js';
import {KEYED_CAMERA} from '../src/turrets/camera-keys.js';
import {validateShowcaseExport} from '../src/turrets/showcase-export.js';
const config={format:'webm',width:1280,height:720,fps:24,start:7,duration:2,rangeSource:'simulation'};
const runtime={settings:{timeline:{fps:60},showcase:{duration:18}},clock:{time:12},playbackRange:()=>({start:1,end:4})};
test('export follows live simulation range and fps without overwriting custom values',()=>{
 const c={...config};assert.deepEqual(showcaseExportOptions(runtime,c),{...c,start:1,duration:3,fps:60,speed:1});assert.deepEqual(c,config);
 const r={...runtime,playbackRange:()=>({start:2,end:6})};assert.equal(showcaseExportOptions(r,c).duration,4);
 assert.deepEqual(showcaseExportOptions(r,{...c,rangeSource:'custom'}),{...c,rangeSource:'custom',speed:1});
});
test('showcase range uses key/event duration and stills always capture the playhead',()=>{
 const r={...runtime,settings:{...runtime.settings,showcase:{camera:KEYED_CAMERA,keys:[{time:3}],events:[{time:8}],duration:18}}};
 const o=showcaseExportOptions(runtime,{...config,rangeSource:'showcase'});assert.equal(o.start,0);assert.equal(o.duration,18);assert.equal(showcaseExportOptions(r,{...config,rangeSource:'showcase'}).duration,8);
 const still=showcaseExportOptions({...r,clock:{time:300}},{...config,format:'png'});assert.equal(still.start,300);assert.equal(validateShowcaseExport(still).frames,1);
 assert.throws(()=>validateShowcaseExport({...config,start:299,duration:2}));
});
test('linked ranges are validated at their actual length rather than silently truncated',()=>{
 const o=showcaseExportOptions({...runtime,playbackRange:()=>({start:0,end:100})},config);assert.equal(o.duration,100);assert.throws(()=>validateShowcaseExport(o),/60 seconds/);
});
