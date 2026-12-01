import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');await page.getByRole('button',{name:'Close welcome',exact:true}).click();
 await page.locator('#workspaces button').filter({hasText:'Armament'}).click();
 const area=page.locator('.area[data-editor=assets]'),host=area.locator('.area-body');
 const xml=await readFile('docs/site/examples/mining-laser-turret-small.xml','utf8');
 await page.evaluate(async xml=>{const lib=await import('/src/turrets/library.js'),{importTurretXml}=await import('/src/turrets/core.js');window.proofTurrets=lib;await lib.addTurretAsset({...importTurretXml(xml,'Existing Miner.xml','existing-miner'),folder:'Tools/Nested'},{force:true});const {importComponent}=await import('/src/components/core.js'),cl=await import('/src/components/library.js');window.proofComponents=cl;await cl.addComponentAsset({...importComponent(xml,'Existing Module'),id:'existing-module',folder:'Tools/Nested'});},xml);
 const context=async locator=>locator.click({button:'right'});
 const action=name=>page.getByRole('menuitem',{name,exact:true});
 const create=async name=>{await context(host);await action('Add folder…').click();const dialog=page.getByRole('dialog',{name:'Add folder',exact:true});await dialog.getByRole('textbox',{name:'Folder name',exact:true}).fill(name);await dialog.getByRole('button',{name:'Add folder',exact:true}).click();};
 for(const kind of ['turrets','components']){
  await area.getByRole('button',{name:'Show '+kind+' in the Asset Library',exact:true}).click();
  const noun=kind==='turrets'?'turret':'component',id=kind==='turrets'?'existing-miner':'existing-module';
  await create('Empty');await host.getByRole('button',{name:'Open folder Empty',exact:true}).waitFor();
  assert.ok(await page.evaluate(kind=>JSON.parse(localStorage.getItem('avorion-viewer.asset-folders.'+kind+'.v1')).includes('Empty'),kind));
  await context(host.getByRole('button',{name:'Open folder Empty',exact:true}));assert.equal(await action('Remove '+noun).count(),0);await action('Delete folder (move contents up)').click();assert.equal(await host.getByRole('button',{name:'Open folder Empty',exact:true}).count(),0);
  // The same selected XML must trigger a visible duplicate notice every time.
  for(let i=0;i<2;i++){
   if(i===0)await area.getByRole('searchbox',{name:'Search assets',exact:true}).fill('no matching item');
   await context(host);const choosing=page.waitForEvent('filechooser');await action('Import '+noun+' XML…').click();await (await choosing).setFiles({name:'Same design.xml',mimeType:'text/xml',buffer:Buffer.from(xml)});
   const duplicate=page.getByRole('dialog',{name:'Already in your Asset Library',exact:true});await duplicate.waitFor();assert.match(await duplicate.textContent(),/Tools\/Nested/);await duplicate.getByRole('link').click();assert.equal(await area.getByRole('searchbox',{name:'Search assets',exact:true}).inputValue(),'');await host.locator('[data-asset-id="'+id+'"]').waitFor();
  }
  const tile=host.locator('[data-asset-id="'+id+'"]');await context(tile);assert.equal(await action('Delete folder (move contents up)').count(),0);await action('Remove '+noun+' from folder (move up)').click();
  await area.getByRole('button',{name:'Up one level',exact:true}).click();await tile.waitFor();
  await context(tile);await action('Rename '+noun+'…').click();const rename=host.getByRole('textbox',{name:/^Rename /});await rename.fill(kind==='turrets'?'Renamed Miner':'Renamed Module');await rename.press('Enter');
  await area.getByRole('button',{name:'Up one level',exact:true}).click();await context(host.getByRole('button',{name:'Open folder Tools',exact:true}));await action('Delete folder (move contents up)').click();await tile.waitFor();
  assert.equal(await page.evaluate(({kind,id})=>(kind==='turrets'?proofTurrets.turretLibrary:proofComponents.componentLibrary).assets.find(a=>a.id===id).folder,{kind,id}),'');
  assert.ok(await host.getByRole('button',{name:'Open folder Nested',exact:true}).isVisible());
  await page.screenshot({path:'test-results/asset-menu-'+kind+'.png'});await context(tile);await action('Remove '+noun).click();await page.waitForFunction(({kind,id})=>!(kind==='turrets'?proofTurrets.turretLibrary:proofComponents.componentLibrary).assets.some(a=>a.id===id),{kind,id});
 }
 await page.reload();await area.waitFor();await host.getByRole('button',{name:'Open folder Nested',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:/Pin attachment inspector/}).count(),0);
 assert.deepEqual(errors,[]);console.log('PASS real Asset Library context menus, saved empty folders, repeat duplicate XML notice/location links, rename, lift/delete folder preservation, removal and both asset tabs');
}finally{await browser.close();}
