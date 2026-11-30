import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1400,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/?editor=turret');await page.waitForFunction(()=>window.assetWorkspace);
 await page.evaluate(async()=>{const {demoProject}=await import('/src/turrets/core.js');window.editor=await assetWorkspace.configure(demoProject().assets[0]);});
 await page.getByRole('tab',{name:'Structure',exact:true}).click();
 const pixels=()=>page.evaluate(()=>{const canvas=document.querySelector('[data-editor=viewport] canvas'),w=canvas.width,h=canvas.height;return [...canvas.getContext('2d').getImageData(Math.floor(w*.2),Math.floor(h*.2),Math.floor(w*.6),Math.floor(h*.65)).data];});
 for(const part of ['base','body','barrel']){
  const hide=page.getByRole('button',{name:'Hide '+part,exact:true});assert.equal(await hide.locator('svg').count(),1);assert.equal(await hide.textContent(),'');
  const before=await pixels();await page.evaluate(()=>window.previousHidden=editor.studio.scene.hiddenIds);await hide.click();await page.waitForTimeout(100);
  assert.equal(await page.evaluate(()=>previousHidden!==editor.studio.scene.hiddenIds),true);
  const after=await pixels();let changed=0;for(let i=0;i<before.length;i+=4)if(Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2])>30)changed++;assert.ok(changed>100,'Hiding '+part+' must change rendered geometry');
  await page.getByRole('button',{name:'Show '+part,exact:true}).click();await page.getByRole('button',{name:'Isolate '+part,exact:true}).click();assert.equal(await page.getByRole('button',{name:'Isolate '+part,exact:true}).getAttribute('aria-pressed'),'true');await page.getByRole('button',{name:'Isolate '+part,exact:true}).click();assert.equal(await page.evaluate(()=>editor.studio.scene.hiddenIds.size),0);
 }
 await page.locator('[data-editor=properties]').screenshot({path:'test-results/turret-component-icons.png'});assert.deepEqual(errors,[]);console.log('PASS Outliner icons and actual rendered hide/show for base, body, barrel; isolate and restore');
}finally{await browser.close();}
