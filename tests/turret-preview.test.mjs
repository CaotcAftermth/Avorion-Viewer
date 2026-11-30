import test from 'node:test';
import assert from 'node:assert/strict';
import {activeShowcase,customPreview,choosePreviewSource} from '../src/turrets/preview.js';
import {sequenceFlags} from '../src/turrets/showcase.js';
import {showcaseExportOptions} from '../src/turrets/showcase-export-ui.js';
import {validateShowcaseExport} from '../src/turrets/showcase-export.js';

test('legacy sequences retain ownership; ordinary cameras never schedule firing',()=>{
 for(const camera of ['manual','orbit','projectile-follow','beam-overview']){
  const s={mode:'both',showcase:{camera,sequence:false}};
  assert.equal(customPreview(s),false);assert.equal(sequenceFlags(2,activeShowcase(s),'projectile'),null);
 }
 for(const show of [{camera:'orbit',sequence:true},{camera:'keyed',keys:[{time:2}],events:[{time:1,fire:false}]}])assert.equal(customPreview({showcase:show}),true);
});
test('switching preview source retains authored data and both intervals across save/reopen',()=>{
 const showcase={camera:'keyed',keys:[{id:'k',time:2,target:[1,2,3]}],events:[{id:'e',time:1,fire:false}],phases:{Firing:{at:.5}},duration:18},s={showcase:structuredClone(showcase),timeline:{fps:60,start:60,end:600,loop:false,followSequence:false}};
 const timeline=s.timeline;choosePreviewSource(s,'preview');assert.equal(s.timeline,timeline);assert.equal(customPreview(s),false);assert.equal(activeShowcase(s).camera,'manual');assert.equal(activeShowcase(s).events.length,0);assert.deepEqual(s.showcase,showcase);
 s.preview.camera='orbit';s.preview.cameraOptions={fov:60,orbitSweep:90};assert.equal(activeShowcase(s).fov,60);s.timeline.end=240;const saved=structuredClone(s);choosePreviewSource(saved,'sequence');assert.equal(saved.timeline.end,600);assert.equal(saved.timeline.start,60);assert.equal(saved.timeline.followSequence,false);assert.deepEqual(saved.showcase,showcase);assert.equal(activeShowcase(saved).fov,undefined);
 choosePreviewSource(saved,'preview');assert.equal(saved.timeline.end,240);assert.equal(activeShowcase(saved).camera,'orbit');assert.deepEqual(saved.showcase,showcase);
});
test('preview speed controls output duration and frame count, including limits',()=>{
 const r={settings:{speed:.5,timeline:{fps:30}},clock:{time:2},playbackRange:()=>({start:1,end:4})},c={format:'webm',width:1280,height:720,rangeSource:'simulation'};
 const o=showcaseExportOptions(r,c);assert.equal(o.speed,.5);assert.equal(o.duration,3);assert.deepEqual(validateShowcaseExport(o),{frames:180,speed:.5,duration:6});
 assert.equal(validateShowcaseExport({...o,speed:2}).frames,45);const highRate=showcaseExportOptions(r,{...c,frameRate:60});assert.equal(highRate.fps,60);assert.equal(highRate.duration,3);assert.equal(validateShowcaseExport(highRate).frames,360);
 assert.throws(()=>validateShowcaseExport({...o,duration:40}),/60 seconds/);
 assert.equal(validateShowcaseExport({...o,duration:80,speed:2}).duration,40);
 assert.throws(()=>validateShowcaseExport({...o,speed:0}),/speed/);
 const image=showcaseExportOptions(r,{...c,format:'png'});assert.equal(image.start,2);assert.equal(validateShowcaseExport(image).frames,1);
});
