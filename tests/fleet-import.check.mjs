import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const directory=await mkdtemp(join(tmpdir(),'fleet-import-'));
const xml='<ship><items>'+[2,.007,0].map((height,index)=>`<item><block index="${index}" material="0" look="1" up="3" lx="0" ly="0" lz="0" ux="2" uy="${height}" uz="4" color="ffddaa44"/></item>`).join('')+'</items></ship>';
try{
 const page=await browser.newPage({viewport:{width:1500,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
 const seeded=await page.evaluate(async xml=>{
  const {defaults}=await import('/src/layout.js'),{parseAvorionXml}=await import('/src/block-model.js'),{openSessionStore,snapshotModel}=await import('/src/session-persistence.js');
  const state=defaults();state.active='fleet';localStorage.setItem('avorion-viewer.window-system.v1',JSON.stringify(state));
  await openSessionStore().put('model',snapshotModel({loaded:true,model:parseAvorionXml(xml,'Loaded.xml',xml.length)}));
  return state;
 },xml);
 await page.addInitScript(state=>{if(!sessionStorage.getItem('fleet-import-seeded')){localStorage.setItem('avorion-viewer.window-system.v1',JSON.stringify(state));sessionStorage.setItem('fleet-import-seeded','1');}},seeded);await page.reload();
 const assets=page.locator('[data-editor=assets]'),toggle=assets.getByRole('button',{name:'Exclude 0 thickness blocks on Fleet import',exact:true});
 await toggle.waitFor();assert.equal(await toggle.evaluate(el=>el.previousElementSibling?.dataset.kind),'fleet');assert.equal(await toggle.getAttribute('aria-pressed'),'false');await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 await assets.getByRole('button',{name:'Add Fleet asset',exact:true}).click();
 const menu=page.locator('.asset-import-menu');await menu.getByRole('button',{name:'Import XML files…',exact:true}).waitFor();
 assert.equal(await menu.getByRole('button',{name:'Import folder…',exact:true}).count(),1);
 await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/fleet-import-options.png'});
 await menu.getByRole('button',{name:'From loaded model',exact:true}).click();await assets.getByRole('button',{name:'Loaded',exact:true}).waitFor();
 assert.equal(await page.evaluate(async()=> (await import('/src/fleet/state.js')).fleet.assets[0].blockCount),1);
 async function importFile(name){
  await assets.getByRole('button',{name:'Add Fleet asset',exact:true}).click();const chooser=page.waitForEvent('filechooser');await menu.getByRole('button',{name:'Import XML files…',exact:true}).click();await (await chooser).setFiles({name:name+'.xml',mimeType:'text/xml',buffer:Buffer.from(xml)});await assets.getByRole('button',{name,exact:true}).waitFor();
 }
 await importFile('Filtered');await toggle.click();await importFile('Complete');
 const counts=await page.evaluate(async()=> (await import('/src/fleet/state.js')).fleet.assets.map(a=>[a.name,a.blockCount]));assert.deepEqual(counts,[['Loaded',1],['Filtered',1],['Complete',3]]);
 await toggle.click();await page.evaluate(()=>new Promise(r=>setTimeout(r,250)));await page.reload();assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 await assets.getByRole('button',{name:'Show turrets in the Asset Library',exact:true}).click();assert.equal(await toggle.isVisible(),false);await assets.getByRole('button',{name:'Show fleet in the Asset Library',exact:true}).click();assert.equal(await toggle.isVisible(),true);
 // Folder picker imports XML descendants and skips unrelated files.
 await writeFile(join(directory,'Folder ship.xml'),xml);await writeFile(join(directory,'Ignore.txt'),'not XML');
 await assets.getByRole('button',{name:'Add Fleet asset',exact:true}).click();const folder=page.waitForEvent('filechooser');await menu.getByRole('button',{name:'Import folder…',exact:true}).click();await (await folder).setFiles(directory);const folderTile=assets.getByRole('button',{name:'Open folder '+directory.split(/[\\/]/).at(-1),exact:true});await folderTile.waitFor();await folderTile.click();await assets.getByRole('button',{name:'Folder ship',exact:true}).waitFor();
 assert.equal(await page.evaluate(async()=> (await import('/src/fleet/state.js')).fleet.assets.find(a=>a.name==='Folder ship').blockCount),1);
 // Context menus share folder, rename, removal and import actions.
 await assets.getByRole('button',{name:'Folder ship',exact:true}).click({button:'right'});
 await page.getByRole('menuitem',{name:'Rename Fleet model…',exact:true}).click();await assets.getByLabel('Rename Folder ship',{exact:true}).fill('Renamed ship');await assets.getByLabel('Rename Folder ship',{exact:true}).press('Enter');await assets.getByRole('button',{name:'Renamed ship',exact:true}).waitFor();
 await assets.getByRole('button',{name:'Renamed ship',exact:true}).click({button:'right'});await page.getByRole('menuitem',{name:'Remove Fleet model from folder (move up)',exact:true}).click();
 await assets.getByRole('button',{name:'Up one level',exact:true}).click();await assets.getByRole('button',{name:'Renamed ship',exact:true}).waitFor();
 await assets.getByRole('button',{name:'Add Fleet asset',exact:true}).click({button:'right'});await page.getByRole('menuitem',{name:'Add folder…',exact:true}).click();
 const newFolder=page.getByRole('dialog',{name:'Add folder',exact:true});await newFolder.getByRole('textbox').fill('Task force');await newFolder.getByRole('button',{name:'Add folder',exact:true}).click();await assets.getByRole('button',{name:'Open folder Task force',exact:true}).waitFor();
 // The folder's shared move dialog accepts Fleet assets and persists metadata.
 await assets.getByRole('button',{name:'Open folder Task force',exact:true}).click();await assets.getByRole('button',{name:'Add Fleet asset',exact:true}).click();await menu.getByRole('button',{name:'Move from library…',exact:true}).click();
 const moveDialog=page.getByRole('dialog',{name:'Move from library',exact:true});await moveDialog.getByRole('button',{name:'Renamed ship',exact:true}).click();await moveDialog.getByRole('button',{name:'Move selected',exact:true}).click();await assets.getByRole('button',{name:'Renamed ship',exact:true}).waitFor();
 await page.evaluate(async()=>{await (await import('/src/fleet/state.js')).fleetSaved();});assert.equal(await page.evaluate(async()=>(await (await import('/src/session-persistence.js')).openSessionStore().get('fleet-library')).find(a=>a.name==='Renamed ship').folder),'Task force');
 await assets.getByRole('button',{name:'Renamed ship',exact:true}).click({button:'right'});await page.getByRole('menuitem',{name:'Remove Fleet model',exact:true}).click();await page.waitForFunction(()=>!Array.from(document.querySelectorAll('.fleet-library [data-asset-id]')).some(el=>el.getAttribute('aria-label')==='Renamed ship'));
 // The quick library exposes the same header toggle and imports.
 await page.getByLabel('3D Fleet viewport',{exact:true}).focus();await page.keyboard.press('Space');const quick=page.getByRole('dialog',{name:'Quick Asset Library',exact:true});await quick.waitFor();
 await quick.getByRole('button',{name:'Fleet',exact:true}).click();const quickThin=quick.getByRole('button',{name:'Exclude 0 thickness blocks on Fleet import',exact:true});await quickThin.waitFor();assert.equal(await quickThin.evaluate(el=>el.previousElementSibling?.dataset.assetKind),'fleet');await quick.getByRole('button',{name:'Add Fleet asset',exact:true}).click();await menu.getByRole('button',{name:'Import folder…',exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log('Fleet import passed: shared menu, files/folder/loaded model, opt-in filtering, source preservation, saved header toggle, tab switching and quick library.');
}finally{await browser.close();await rm(directory,{recursive:true,force:true});}
