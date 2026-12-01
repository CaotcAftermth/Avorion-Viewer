import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1400,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');await page.getByRole('button',{name:'Close welcome',exact:true}).click();
 await page.evaluate(()=>window.originalViewport=document.querySelector('.area[data-editor=viewport] canvas'));
 const props=page.locator('.area[data-editor=properties]').first();for(const tab of ['scene','world','object']){await props.locator('.property-tabs [data-tab='+tab+']').click();assert.ok(await page.evaluate(()=>originalViewport===document.querySelector('.area[data-editor=viewport] canvas')));}
 await page.evaluate(async()=>{const {makeBlock,makeModel}=await import('/src/block-model.js'),{area}=await import('/src/layout.js'),{mountImageExport}=await import('/src/export/image-dialog.js');const host=document.createElement('section');host.style.cssText='position:fixed;inset:50px;background:#333;z-index:1000';document.body.append(host);window.imageProof=mountImageExport(host,{model:makeModel([makeBlock()]),loaded:true,visible:true,revision:1,selectedIds:new Set(),hiddenIds:new Set()},area().view);});
 await page.getByRole('button',{name:'Blueprint',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Customize blueprint',exact:true});await dialog.waitFor();
 await page.waitForFunction(()=>document.querySelector('.blueprint-preview [role=status]').textContent==='Preview updated.',null,{timeout:90000});
 const scale=dialog.getByLabel('View 1 model scale (%)',{exact:true}),reset=dialog.getByRole('button',{name:'Restore View 1 model scale (%) to default',exact:true});assert.equal(await reset.isVisible(),false);await scale.fill('125');await reset.waitFor({state:'visible'});await reset.click();assert.equal(await scale.inputValue(),'100');assert.equal(await reset.isVisible(),false);
 const grid=dialog.getByLabel('Blueprint page grid',{exact:true});await grid.uncheck();await dialog.getByRole('button',{name:'Restore Blueprint page grid to default',exact:true}).click();assert.equal(await grid.isChecked(),true);
 await dialog.getByLabel('Model appearance',{exact:true}).selectOption('shaded');await page.waitForFunction(()=>document.querySelector('.blueprint-preview [role=status]').textContent==='Preview updated.');
 await dialog.getByLabel('Model appearance',{exact:true}).selectOption('lines');await page.waitForFunction(()=>document.querySelector('.blueprint-preview [role=status]').textContent==='Preview updated.');
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await page.waitForFunction(async()=>!(await import('/src/game-renderer.js')).imageRenderBusy());assert.deepEqual(errors,[]);console.log('PASS stable viewport canvas across Properties tabs, real blueprint preview style changes, retained render lease and cleanup');
}finally{await browser.close();}
