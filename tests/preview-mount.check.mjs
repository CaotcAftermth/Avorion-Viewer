import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1500,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/?editor=turret');await page.waitForFunction(()=>window.assetWorkspace);
 await page.evaluate(async()=>{const {demoProject}=await import('/src/turrets/core.js');window.editor=await assetWorkspace.configure(demoProject().assets[0]);editor.studio.setPreviewCamera('rear-right');});
 await page.getByRole('tab',{name:'Pose & Mechanics',exact:true}).click();const orientation=page.getByLabel('Mount orientation',{exact:true}),reference=page.getByLabel('Mount reference',{exact:true}),include=page.getByLabel('Include mount reference in exports',{exact:true});
 assert.deepEqual(await orientation.locator('option').allTextContents(),['Top','Underside','Left','Right','Front','Rear']);assert.equal(await reference.inputValue(),'none');assert.equal(await include.isEnabled(),false);
 for(const value of ['underside','left','right','front','rear','top']){await orientation.selectOption(value);assert.equal(await page.evaluate(()=>editor.studio.settings.mount.orientation),value);assert.equal(await page.evaluate(()=>editor.studio.context().view.roll),0);}
 await orientation.selectOption('right');await reference.selectOption('plate');assert.equal(await include.isEnabled(),true);await page.getByRole('button',{name:'Undo asset edit',exact:true}).click();assert.equal(await reference.inputValue(),'none');await page.getByRole('button',{name:'Redo asset edit',exact:true}).click();assert.equal(await reference.inputValue(),'plate');
 await page.getByLabel('Show rotation axes',{exact:true}).check();await page.getByLabel('Show attachment point',{exact:true}).check();await page.locator('[data-editor=viewport]').screenshot({path:'test-results/preview-mount-right-plate.png'});
 await reference.selectOption('plane');await page.locator('[data-editor=viewport]').screenshot({path:'test-results/preview-mount-right-plane.png'});await reference.selectOption('plate');await include.check();
 const result=await page.evaluate(async()=>{
  const {exportShowcase}=await import('/src/turrets/showcase-export.js'),r=editor.studio;r.settings.mode='firing';r.settings.targetVisible=false;r.settings.effects=false;r.restart();
  const capture=async include=>{r.settings.mount.exportReference=include;const out=await exportShowcase(r,{format:'png',width:320,height:320,fps:30,start:0,duration:1,transparent:true});const bitmap=await createImageBitmap(out.blob),canvas=document.createElement('canvas');canvas.width=320;canvas.height=320;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const pixels=ctx.getImageData(0,0,320,320).data;let opaque=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>200)opaque++;return {opaque,mount:out.metadata.simulation.mount};};
  const excluded=await capture(false),included=await capture(true);return {excluded,included};
 });assert.ok(result.included.opaque>result.excluded.opaque+50,JSON.stringify(result));assert.equal(result.included.mount.orientation,'right');assert.equal(result.excluded.mount.exportReference,false);
 // Manual composition stays put when the model's mounting orientation changes.
 await page.evaluate(()=>{const r=editor.studio;r.setPreviewCamera('manual');});const camera=()=>page.evaluate(()=>{const v=editor.studio.context().view;return {yaw:v.yaw,pitch:v.pitch,roll:v.roll,target:v.target,zoom:v.zoom};}),before=await camera();await orientation.selectOption('underside');assert.deepEqual(await camera(),before);
 const draft=await page.evaluate(()=>editor.snapshot());await page.evaluate(async asset=>window.editor=await assetWorkspace.configure(asset),draft);await page.getByRole('tab',{name:'Pose & Mechanics',exact:true}).click();assert.equal(await orientation.inputValue(),'underside');assert.equal(await reference.inputValue(),'plate');assert.equal(await include.isChecked(),true);
 await page.evaluate(async()=>{const {demoProject}=await import('/src/turrets/core.js');const other=demoProject().assets[0];other.id='another-turret';window.editor=await assetWorkspace.configure(other);});await page.getByRole('tab',{name:'Pose & Mechanics',exact:true}).click();assert.equal(await orientation.inputValue(),'top');assert.equal(await reference.inputValue(),'none');assert.deepEqual(errors,[]);
 console.log('PASS six mount orientations, level cameras, undo/redo, plate/plane, actual PNG inclusion, manual composition, per-turret save/reopen');
}finally{await browser.close();}
