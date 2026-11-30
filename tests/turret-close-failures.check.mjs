import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{
 const page=await browser.newPage({viewport:{width:1200,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);
 await page.route('http://127.0.0.1:5173/close-proof',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="stylesheet" href="/src/styles.css"><button id="background">Main viewer</button>'}));
 await page.route('**/index.html?editor=turret',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><script>
 let value=0;window.assetWorkspace={configure:async()=>({snapshot(){if(parent.snapshotFailure)throw Error('Snapshot failed for test');return {value};},dispose(){parent.disposeCalls++;if(parent.disposeFailure)throw Error('Cleanup failed for test');},openCategory(){}})};window.changeDraft=()=>value++;
 </script>`}));
 await page.goto('http://127.0.0.1:5173/close-proof');await page.evaluate(async()=>{const {openTurretWorkspace}=await import('/src/turrets/workspace.js');window.disposeCalls=0;window.saveCalls=0;window.openEditor=()=>window.editor=openTurretWorkspace({name:'Close proof'},async draft=>{saveCalls++;window.saved=draft;});});
 const dialog=page.locator('.turret-workspace'),prompt=page.getByRole('alertdialog',{name:'Unsaved turret changes',exact:true});
 const open=async()=>{await page.evaluate(()=>openEditor());await page.waitForFunction(()=>document.querySelector('.turret-workspace [data-save]')?.disabled===false);};
 const change=()=>page.frameLocator('iframe').locator('body').evaluate(()=>window.changeDraft());
 await page.evaluate(()=>window.disposeFailure=true);await open();await change();await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await prompt.getByRole('button',{name:'Discard changes',exact:true}).click();assert.equal(await dialog.count(),0,'a throwing disposer must not leave the dialog stuck');assert.equal(await prompt.count(),0);await page.getByRole('button',{name:'Main viewer',exact:true}).click();
 await open();await dialog.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await dialog.count(),0,'clean Cancel must close even if disposal fails');
 await open();await change();await page.mouse.click(3,3);await prompt.getByRole('button',{name:'Save and close',exact:true}).click();await dialog.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>saveCalls),1);assert.equal(await page.evaluate(()=>saved.value),1);
 await open();await change();await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await prompt.getByRole('button',{name:'Keep editing',exact:true}).click();assert.equal(await dialog.count(),1);await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await prompt.getByRole('button',{name:'Discard changes',exact:true}).click();assert.equal(await dialog.count(),0);
 await page.evaluate(()=>{disposeFailure=false;});await open();await page.evaluate(()=>window.snapshotFailure=true);await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await prompt.waitFor();await prompt.getByRole('button',{name:'Discard changes',exact:true}).click();assert.equal(await dialog.count(),0);await page.evaluate(()=>snapshotFailure=false);
 await open();await page.evaluate(()=>editor.close(true));assert.equal(await dialog.count(),0);assert.deepEqual(errors,[]);assert.equal(await page.locator('dialog[open]').count(),0);console.log('PASS failed cleanup/snapshot cannot trap Cancel, Discard or Save and close; main viewer remains usable and workspace can reopen');
}finally{await browser.close();}
