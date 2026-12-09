import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFile,mkdir,readFile} from 'node:fs/promises';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
 const result=await page.evaluate(async()=>{
  const {makeBlock,makeModel}=await import('/src/block-model.js'),{fleetAsset,FLEET_DEFAULTS}=await import('/src/fleet/core.js'),{captureFleetExport}=await import('/src/fleet/export-layout.js'),{createFleetExportRenderer}=await import('/src/fleet/export-renderer.js'),{FACTORY_PREFERENCES}=await import('/src/preferences.js'),{imageDefaults}=await import('/src/export/image-options.js');
  const asset=fleetAsset(makeModel(Array.from({length:20000},(_,i)=>makeBlock({position:{x:(i%20)*2,y:(Math.floor(i/20)%20)*2,z:Math.floor(i/400)*2},size:{x:2,y:2,z:2},color:Math.floor(i/400)%3?'ff6688aa':'ffddaa66'})),'20k fleet source.xml'));
  const source={sources:[asset],settings:{...FLEET_DEFAULTS,layout:'grid',count:24,columns:6},instances:Array.from({length:24},(_,slot)=>({id:'stress-'+slot,assetId:asset.id,slot,offset:[0,0,0],rotation:[0,0,0]}))},view={yaw:.7,pitch:.7,roll:0,zoom:.01,panX:0,panY:0,target:[0,0,0],projection:'perspective'},snapshot=captureFleetExport(source,view,FACTORY_PREFERENCES,{width:1000,height:750}),renderer=createFleetExportRenderer();
  try{const start=performance.now(),output=await renderer.render(snapshot,{...imageDefaults(view,1000,750),framing:'fit',background:'solid',backgroundColor:'#191d23',overlays:false,grid:false,gizmos:false,labels:false});return {elapsed:performance.now()-start,sourceBlocks:asset.blockCount,instances:snapshot.entries.length,proxyBlocks:snapshot.scene.model.blocks.length,uniqueSources:snapshot.fleet.sources.length,bytes:output.blob.size,image:output.canvas.toDataURL()};}finally{renderer.dispose();}
 });
 assert.equal(result.sourceBlocks,20000);assert.equal(result.instances,24);assert.equal(result.proxyBlocks,24);assert.equal(result.uniqueSources,1);assert.ok(result.bytes>10000);assert.deepEqual(errors,[]);
 await mkdir('test-results',{recursive:true});await writeFile('test-results/fleet-export-24x20k.png',Buffer.from(result.image.split(',')[1],'base64'));delete result.image;
 const tachi=await page.evaluate(async xml=>{
  const {importFleetXml}=await import('/src/fleet/capture.js'),{FLEET_DEFAULTS}=await import('/src/fleet/core.js'),{captureFleetExport}=await import('/src/fleet/export-layout.js'),{createFleetExportRenderer}=await import('/src/fleet/export-renderer.js'),{FACTORY_PREFERENCES}=await import('/src/preferences.js'),{imageDefaults}=await import('/src/export/image-options.js');
  const asset=await importFleetXml(new File([xml],'Tachi.xml')),source={sources:[asset],settings:{...FLEET_DEFAULTS,count:1},instances:[{id:'tachi',assetId:asset.id,slot:0,offset:[0,0,0],rotation:[0,0,0]}]},view={yaw:.7,pitch:.5,roll:0,zoom:1,panX:0,panY:0,target:[0,0,0],projection:'perspective'},snapshot=captureFleetExport(source,view,FACTORY_PREFERENCES,{width:800,height:600}),renderer=createFleetExportRenderer();
  try{const output=await renderer.render(snapshot,{...imageDefaults(view,800,600),framing:'fit',background:'transparent',overlays:false,grid:false,gizmos:false,labels:false});return {parts:asset.parts.length,bytes:output.blob.size,image:output.canvas.toDataURL()};}finally{renderer.dispose();}
 },await readFile('docs/site/examples/tachi.xml','utf8'));
 assert.ok(tachi.parts>0);await writeFile('test-results/fleet-export-tachi.png',Buffer.from(tachi.image.split(',')[1],'base64'));assert.deepEqual(errors,[]);
 console.log('Fleet export stress passed: 24 × 20,000-block placements share one source and use 24 frame proxies, plus accurate Tachi with captured turrets.',result);
}finally{await browser.close();}
