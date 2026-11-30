import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1400,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/?editor=turret');await page.waitForFunction(()=>window.assetWorkspace);await page.evaluate(async()=>{const {demoProject}=await import('/src/turrets/core.js');window.editor=await assetWorkspace.configure(demoProject().assets[0]);});await page.getByRole('tab',{name:'Showcase & Timeline',exact:true}).click();await page.getByLabel('Camera',{exact:true}).selectOption('barrel-sight');
 for(const [yaw,pitch] of [[0,0],[120,25],[240,65]]){
  await page.evaluate(([yaw,pitch])=>{editor.studio.asset.editorPose={yaw,pitch};editor.studio.restart();},[yaw,pitch]);
  const gold=await page.locator('[data-editor=viewport] canvas').evaluate(c=>{const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let count=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]>100&&pixels[i]>pixels[i+1]*1.15&&pixels[i+1]>pixels[i+2]*1.4)count++;return count;});assert.ok(gold>500,`Barrels must be visible at ${yaw}/${pitch}: ${gold} gold pixels`);await page.locator('[data-editor=viewport]').screenshot({path:`test-results/barrel-sight-${yaw}-${pitch}.png`});
 }
 const output=await page.evaluate(async()=>{const {exportShowcase}=await import('/src/turrets/showcase-export.js');const r=await exportShowcase(editor.studio,{format:'sequence',width:128,height:256,fps:30,duration:.1,start:0,transparent:true});return r.blob.size;});assert.ok(output>100);assert.deepEqual(errors,[]);console.log('PASS unobstructed barrel sight at neutral, rotated and elevated poses; portrait sequence export');
}finally{await browser.close();}
