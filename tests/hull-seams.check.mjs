import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

// Exercise actual Tachi XML, camera projection, builder and fragment-depth
// shader. No texture artwork or outlines can conceal the repeated seams.
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results={};
await mkdir('test-results',{recursive:true});
try {
 for(const mode of ['baseline','fixed']) {
  const page=await browser.newPage();await serveWorkspace(page);
  if(mode==='baseline')await page.route('**/src/avorion/lib/geometry/texturedModel.js',async route=>{
   const code=await readFile('src/avorion/lib/geometry/texturedModel.js','utf8');
   const call='seamSides(live,b=>coverIds.has(b.id),b=>blockSurfaceGeometry(b,profile))';
   assert.ok(code.includes(call));
   // Reproduce 1.1.16: same depth bias, but only box neighbors cover faces.
   await route.fulfill({contentType:'application/javascript',body:code.replace(call,"seamSides(live,b=>coverIds.has(b.id)&&['box','placeholder'].includes(getBlockDefinition(b.typeIndex).geometryKind))")});
  });
  await page.goto('http://127.0.0.1:5173/tests/image-export.html');
  const data=await page.evaluate(async({xml,mode})=>{
   const {makeBlock,makeModel,parseAvorionXml}=await import('/src/block-model.js');
   const {area}=await import('/src/layout.js');
   const {FACTORY_PREFERENCES}=await import('/src/preferences.js');
   const {captureImage,imageDefaults}=await import('/src/export/image-options.js');
   const {exportImage}=await import('/src/export/image-pipeline.js');
   const blocks=parseAvorionXml(xml,'Tachi.xml',xml.length).blocks,before=JSON.stringify(blocks);
   const scene={model:makeModel(blocks),loaded:true,visible:true,revision:1,selectedIds:new Set(),hiddenIds:new Set()},view=area().view;
   view.target=[6.47,-5,2.235];view.zoom=2.7;view.showThinBlocks=false;view.projection='perspective';
   view.display={shading:'SOLID',objectOutline:false,shadows:false,focalLength:50};
   const p={...FACTORY_PREFERENCES,rendererMode:'canonical',shaderAO:0,shaderBloom:0,vignetteEnabled:false,worldEnabled:false};
   const options={...imageDefaults(view,1000,800),framing:'contain',camera:'current',projection:'perspective',background:'solid',backgroundColor:'#101010',overlays:false,gizmos:false,labels:false,selection:false,dimensions:false,grid:false};
   const measure=canvas=>{
    const pixels=canvas.getContext('2d').getImageData(0,0,1000,800).data;let dark=0;
    // Interior of orange slope: no silhouette, trim or decals.
    for(let y=360;y<600;y++)for(let x=200;x<450;x++)if(pixels[(y*1000+x)*4]<190)dark++;
    return dark;
   };
   const images=[];
   for(const [yaw,pitch] of [[.6,.2],[.62,.22],[.58,.18]]) {
    view.yaw=yaw;view.pitch=pitch;
    const frame=await exportImage(captureImage(scene,view,p,{width:1000,height:800}),options,{encode:false});
    images.push({dark:measure(frame.canvas),png:frame.canvas.toDataURL()});
   }
   if(mode==='fixed') {
    // Check live rendering after the full shader replaces the loading shader.
    const {drawGame,refreshGameTextures}=await import('/src/game-renderer.js');
    const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=800;view.yaw=.6;view.pitch=.2;
    let attempts=0;
    while(!drawGame(canvas.getContext('2d'),scene,view,1000,800,p,1)) {
     if(attempts++>1000)throw Error('Viewport failed to load');
     await new Promise(r=>setTimeout(r,20));
    }
    await refreshGameTextures(scene);
    for(let i=0;i<3;i++){drawGame(canvas.getContext('2d'),scene,view,1000,800,p,1);await new Promise(r=>setTimeout(r,30));}
    images.push({dark:measure(canvas),png:canvas.toDataURL()});
    const model=makeModel([-1.01,1.01].map((x,i)=>makeBlock({id:'gap'+i,position:{x,y:0,z:0}})));
    const gapScene={model,loaded:true,visible:true,revision:1,selectedIds:new Set(),hiddenIds:new Set()},gapBefore=JSON.stringify(model.blocks);
    const frame=await exportImage(captureImage(gapScene,view,p,{width:400,height:300}),{...options,camera:'front',framing:'fit',projection:'orthographic'},{encode:false});
    const pixel=frame.canvas.getContext('2d').getImageData(200,150,1,1).data;
    if(Math.max(...pixel.slice(0,3))>64)throw Error('Intentional gap closed: '+Array.from(pixel));
    if(JSON.stringify(model.blocks)!==gapBefore)throw Error('Gap geometry changed');
   }
   if(JSON.stringify(blocks)!==before)throw Error('Tachi geometry changed');
   return images;
  },{xml:await readFile('docs/site/examples/tachi.xml','utf8'),mode});
  results[mode]=data.map(d=>d.dark);
  for(const [i,frame] of data.entries())await writeFile(`test-results/tachi-wedge-seam-${mode}-${i}.png`,Buffer.from(frame.png.split(',')[1],'base64'));
  await page.close();
 }
 for(let i=0;i<3;i++) {
  assert.ok(results.baseline[i]>250,JSON.stringify(results));
  assert.ok(results.fixed[i]<results.baseline[i]*.05,JSON.stringify(results));
 }
 assert.ok(results.fixed[3]<20,JSON.stringify(results));
 console.log('PASS grazing perspective at three angles, live viewport, real gap and unchanged source geometry',results);
} finally {await browser.close();}
