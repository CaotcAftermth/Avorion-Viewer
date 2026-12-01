import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1400,height:1000}});await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/src/');
 const pixels=await page.evaluate(async()=>{
  const {makeBlock,makeModel}=await import('/src/block-model.js'),{area}=await import('/src/layout.js');
  const {demoProject}=await import('/src/turrets/core.js'),{blockSockets}=await import('/src/turrets/sockets.js'),{placeTurret}=await import('/src/turrets/mounts.js');
  const {FACTORY_PREFERENCES}=await import('/src/preferences.js');
  const {captureImage,imageDefaults}=await import('/src/export/image-options.js'),{exportImage}=await import('/src/export/image-pipeline.js');
  const block=makeBlock({typeIndex:20,size:{x:4,y:1,z:4}}),scene={model:makeModel([block]),loaded:true,visible:true,revision:1,hiddenIds:new Set(),selectedIds:new Set()};
  const asset=demoProject().assets[0];asset.sourceSize=1;asset.blocks.forEach(b=>b.color='ffff0000');
  const {createStudio}=await import('/src/turrets/studio.js'),{turretExportScene}=await import('/src/turrets/export-workspace.js');const runtime=createStudio(asset,scene,()=>{});runtime.context=()=>({scene});const source=turretExportScene(runtime);runtime.dispose();
  const view=area().view,options={...imageDefaults(view,500,400,'blueprint'),blueprintLayout:'single',camera:'isometric',dimensions:false,titleBlock:false,pageGrid:false};
  const output=await exportImage(Object.assign(captureImage(source,view,FACTORY_PREFERENCES,{width:500,height:400}),{scene:source}),options,{encode:false});
  const bytes=output.canvas.getContext('2d').getImageData(0,0,500,400).data;let red=0,blue=0,lines=0;
  for(let i=0;i<bytes.length;i+=4){if(bytes[i]>bytes[i+2]*1.5&&bytes[i]>60)red++;if(bytes[i+2]>bytes[i]+20)blue++;if(bytes[i]>100&&bytes[i+2]>180)lines++;}
  output.canvas.id='gpu-result';document.body.append(output.canvas);const shaded=await exportImage(Object.assign(captureImage(source,view,FACTORY_PREFERENCES,{width:500,height:400}),{scene:source}),{...options,blueprintStyle:'shaded'},{encode:false});const data=shaded.canvas.getContext('2d').getImageData(0,0,500,400).data;let shadedRed=0;for(let i=0;i<data.length;i+=4)if(data[i]>data[i+2]*1.5&&data[i]>60)shadedRed++;return {red,blue,lines,shadedRed};
 });
 assert.equal(pixels.red,0);assert.ok(pixels.blue>1000);assert.ok(pixels.lines>100);assert.ok(pixels.shadedRed>1000);
 await page.locator('#gpu-result').screenshot({path:'output/turret-blueprint.png'});
 console.log(pixels);
}finally{await browser.close();}
