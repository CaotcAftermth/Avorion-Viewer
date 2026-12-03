import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1500,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/Shader Error|VALIDATE_STATUS/.test(m.text()))errors.push(m.text());});
 await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');await page.waitForSelector('.property-tabs');
 const state=await page.evaluate(async()=>{
  const {defaults,area,split}=await import('/src/layout.js'),{makeBlock,makeModel}=await import('/src/block-model.js'),{snapshotModel,openSessionStore}=await import('/src/session-persistence.js');
  const blocks=[makeBlock({id:'front',position:{x:0,y:0,z:3},size:{x:8,y:8,z:1},color:'ff333333'}),makeBlock({id:'interior',position:{x:0,y:0,z:0},size:{x:2,y:2,z:2},color:'ff33bb99'}),makeBlock({id:'side',position:{x:-4,y:0,z:0},size:{x:1,y:8,z:7}})];
  const state=defaults(),viewport=area(),properties=area('properties');properties.propertyTab='scene';viewport.view.yaw=0;viewport.view.pitch=0;viewport.view.projection='orthographic';state.workspaces[0].root=split('x',.7,viewport,properties);
  await openSessionStore().put('model',snapshotModel({loaded:true,visible:true,model:makeModel(blocks,'Section fixture'),selectedIds:new Set(),hiddenIds:new Set()}));return state;
 });
 await page.addInitScript(state=>localStorage.setItem('avorion-viewer.window-system.v1',JSON.stringify(state)),state);
 await page.reload();await page.waitForFunction(()=>document.querySelector('.viewport-statistics')?.textContent.includes('3 visible'));
 await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 const properties=page.locator('[data-editor=properties]');
 await properties.getByLabel('Section axis',{exact:true}).selectOption('z');
 await properties.getByLabel('Section position',{exact:true}).fill('2');await properties.getByLabel('Section position',{exact:true}).press('Tab');
 await properties.getByLabel('Flip visible side',{exact:true}).check();await properties.getByLabel('Enable section view',{exact:true}).check();
 const canvas=page.locator('[data-editor=viewport] canvas').first();await canvas.click();
 await page.waitForFunction(()=>document.querySelector('.viewport-statistics')?.textContent.includes('1 selected'));
 await page.screenshot({path:'test-results/section-view-ui.png'});
 console.log('PASS section UI, rendering, and picking exposed interior');
 await properties.locator('.property-tabs [data-tab=scene]').click();
 await properties.getByLabel('Section slab',{exact:true}).check();await properties.getByLabel('Slab thickness',{exact:true}).fill('1');await properties.getByLabel('Slab thickness',{exact:true}).press('Tab');
 await properties.getByLabel('Enable section view',{exact:true}).uncheck();
 await properties.getByRole('button',{name:'Fit volume to model',exact:true}).click();
 for(const [label,value] of [['X minimum','-1'],['X maximum','1'],['Y minimum','-1'],['Y maximum','1'],['Z minimum','-1'],['Z maximum','1']]){await properties.getByLabel(label,{exact:true}).fill(value);await properties.getByLabel(label,{exact:true}).press('Tab');}
 await properties.getByLabel('Spatial selection rule',{exact:true}).selectOption('contained');
 await properties.getByRole('button',{name:'Select blocks in volume',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.viewport-statistics')?.textContent.includes('1 selected'));
 await properties.getByLabel('Region name',{exact:true}).fill('Internal compartment');await properties.getByRole('button',{name:'Save volume as region',exact:true}).click();
 await properties.getByRole('button',{name:'Isolate volume',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.viewport-statistics')?.textContent.includes('1 visible'));
 await page.screenshot({path:'test-results/spatial-selection-ui.png'});
 await page.waitForTimeout(400);
 const saved=await page.evaluate(async()=>{const {openSessionStore}=await import('/src/session-persistence.js');return openSessionStore().get('model');});
 assert.equal(saved.regions[0].name,'Internal compartment');assert.equal(saved.inspectionViews[0].spatialSelection.rule,'contained');
 assert.deepEqual(errors,[]);console.log('PASS spatial numeric bounds, selection, isolation, named region and recovery settings');
 await properties.getByRole('button',{name:'Draw selection volume',exact:true}).click();
 const rect=await canvas.boundingBox();
 await page.mouse.move(rect.x+rect.width*.3,rect.y+rect.height*.3);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.65,rect.y+rect.height*.7,{steps:8});await page.mouse.up();
 await properties.getByLabel('X minimum',{exact:true}).waitFor();assert.ok(Number(await properties.getByLabel('X maximum',{exact:true}).inputValue())>Number(await properties.getByLabel('X minimum',{exact:true}).inputValue()));
 await properties.getByRole('button',{name:'Draw selection volume',exact:true}).click();await canvas.press('Escape');
 console.log('PASS drawing a 3D selection volume through the viewport and cancelling the drawing tool');
 const exports=await page.evaluate(async()=>{
  const {makeBlock,makeModel}=await import('/src/block-model.js'),{area}=await import('/src/layout.js'),{FACTORY_PREFERENCES}=await import('/src/preferences.js');
  const {ensureViewportOptions}=await import('/src/viewport-options.js'),{drawGame}=await import('/src/game-renderer.js'),{imageDefaults,captureImage}=await import('/src/export/image-options.js'),{exportImage}=await import('/src/export/image-pipeline.js');
  const view=area().view;Object.assign(view,{yaw:0,pitch:0,projection:'orthographic',grid:false,sectionView:{enabled:true,axis:'z',position:0,flip:true,color:'#ff8800'}});Object.assign(ensureViewportOptions(view),{shading:'SOLID',showOverlays:false,shadows:false});
  const scene={loaded:true,visible:true,model:makeModel([makeBlock({id:'outer',size:{x:6,y:6,z:6},color:'ff336699'})]),hiddenIds:new Set(),selectedIds:new Set(),revision:20};
  const canvas=document.createElement('canvas');canvas.width=canvas.height=300;const ctx=canvas.getContext('2d');
  for(let i=0;i<100;i++){drawGame(ctx,scene,view,300,300,FACTORY_PREFERENCES,1);if(!scene.renderPreparing)break;await new Promise(r=>setTimeout(r,30));}
  const snapshot=captureImage(scene,view,FACTORY_PREFERENCES,{width:300,height:300}),result=[];
  for(const type of ['viewport','blueprint']){
   const options={...imageDefaults(view),type,format:'png',width:512,height:512,camera:'current',framing:'fit',background:'transparent',overlays:false,gizmos:false,grid:false,labels:false,dimensions:false,titleBlock:false,blueprintStyle:'lines'};
   const output=await exportImage(snapshot,options),bitmap=await createImageBitmap(output.blob),target=document.createElement('canvas');target.width=target.height=512;const context=target.getContext('2d');context.drawImage(bitmap,0,0);bitmap.close();
   const pixels=context.getImageData(0,0,512,512).data;let opaque=0,orange=0,bright=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]>128){opaque++;if(Math.max(pixels[i],pixels[i+1],pixels[i+2])>150)bright++;}if(pixels[i]>150&&pixels[i+1]>40&&pixels[i+1]<200&&pixels[i+2]<70&&pixels[i+3]>128)orange++;}
   result.push({type,opaque,orange,bright,bytes:Array.from(new Uint8Array(await output.blob.arrayBuffer()))});
  }
  return result;
 });
 for(const result of exports){assert.ok(result.opaque>100,result.type);await writeFile(`test-results/section-export-${result.type}.png`,new Uint8Array(result.bytes));}
 assert.ok(exports[0].orange>100,'cut surface appears in exported image');assert.ok(exports[1].bright>100&&exports[1].bright<exports[0].opaque/10,'blueprint uses line drawing');
 assert.deepEqual(errors,[]);console.log('PASS section cut surfaces in PNG export and line-drawing blueprint export');
}finally{await browser.close();}
