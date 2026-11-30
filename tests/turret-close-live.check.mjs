import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1450,height:950}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});await serveWorkspace(page);
 await page.addInitScript(()=>{
  if(!location.search.includes('editor=turret'))return;
  let api;Object.defineProperty(window,'assetWorkspace',{configurable:true,get:()=>api,set:value=>{api={...value,configure:async(...args)=>{const editor=await value.configure(...args);window.proofEditor=editor;return editor;}};}});
 });
 await page.goto('http://127.0.0.1:5173/');await page.locator('#welcome-dialog[open]').waitFor();await page.evaluate(async()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());const {demoProject}=await import('/src/turrets/core.js'),{openTurretWorkspace}=await import('/src/turrets/workspace.js');window.proofAsset=demoProject().assets[0];window.openEditor=()=>openTurretWorkspace(proofAsset,async draft=>window.savedDraft=draft);});
 const workspace=page.locator('.turret-workspace'),frame=page.frameLocator('.turret-app-frame'),prompt=page.getByRole('alertdialog',{name:'Unsaved turret changes',exact:true});
 for(const [index,scenario] of ['camera field editing','playback','cleanup observer failure'].entries()){
  await page.evaluate(()=>openEditor());await page.waitForFunction(()=>document.querySelector('.turret-workspace [data-save]')?.disabled===false);const child=page.frames().find(f=>f.url().includes('editor=turret'));
  await frame.getByRole('button',{name:'Camera Settings',exact:true}).click();await frame.getByLabel('Edit preset',{exact:true}).selectOption('rear-right');await frame.getByRole('button',{name:'Preview preset',exact:true}).click();const field=frame.getByLabel('Position X',{exact:true});await field.click();await field.fill('2.5');
  if(index){await field.press('Enter');await frame.getByRole('button',{name:'Play simulation',exact:true}).click();await child.waitForFunction(()=>proofEditor.studio.clock.time>0);}
  await workspace.getByRole('button',{name:'Cancel',exact:true}).click();await prompt.waitFor();
  if(index===2)await child.evaluate(()=>{const editor=proofEditor,dispose=editor.dispose;editor.studio.observe(()=>{if(window.failDuringCleanup)throw Error('Live cleanup observer failed for test');});editor.dispose=()=>{window.failDuringCleanup=true;return dispose();};});
  await prompt.getByRole('button',{name:'Discard changes',exact:true}).click();await workspace.waitFor({state:'detached'});assert.equal(await prompt.count(),0);assert.equal(page.frames().filter(f=>f.url().includes('editor=turret')).length,0);await page.getByRole('button',{name:'Editor type',exact:true}).first().click();await page.keyboard.press('Escape');console.log('PASS real modal closes after '+scenario+' and main viewer remains responsive');
 }
 assert.deepEqual(errors,[]);assert.equal(await page.locator('dialog[open]').count(),0);
}finally{await browser.close();}
