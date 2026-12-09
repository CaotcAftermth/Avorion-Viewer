import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const errors=[];
 async function page(){const p=await browser.newPage({viewport:{width:1500,height:950}});p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept(d.type()==='prompt'?d.defaultValue():undefined));await serveWorkspace(p);await p.goto('http://127.0.0.1:5173/');await p.getByRole('button',{name:'Open Viewer',exact:true}).click();return p;}
 async function menu(p,label){await p.getByRole('button',{name:'File',exact:true}).click();await p.locator('#menu').getByText(label,{exact:true}).click();}
 async function open(p,record){const chooser=p.waitForEvent('filechooser');await menu(p,'Open…');const picker=await chooser;assert.match(await picker.element().getAttribute('accept'),/\.avfleet/);await picker.setFiles({name:'Task Force.avfleet',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(record))});}
 const first=await page();
 const original=await first.evaluate(async()=>{
  const {fleetAsset,FLEET_DEFAULTS}=await import('/src/fleet/core.js'),{makeBlock,makeModel}=await import('/src/block-model.js'),{captureFleetScene}=await import('/src/fleet/files.js');
  const asset=fleetAsset(makeModel([makeBlock({size:{x:8,y:4,z:12},color:'ff445566'})],'Test ship.xml'));
  const fleet={sources:[asset],instances:[0,1].map(slot=>({id:'placed-'+slot,assetId:asset.id,slot,offset:[slot,2,3],rotation:[0,0,.3],hidden:slot===1})),settings:{...FLEET_DEFAULTS,layout:'turntable',facing:'outward',showSnapPoints:false}};
  return captureFleetScene(fleet,{interactionMode:'fleet',fleetCamera:{yaw:.6,pitch:.8,zoom:1,panX:0,panY:0,roll:0,target:[0,0,0],projection:'perspective'},display:{background:'THEME'}},'Task Force');
 });
 await open(first,original);await first.locator('.fleet-outliner-row').nth(1).waitFor();
 const snapshot=p=>p.evaluate(async()=>{const {fleet}=await import('/src/fleet/state.js');return {assets:fleet.assets.length,sources:fleet.sources.length,instances:fleet.instances.map(({assetId,...i})=>i),settings:fleet.settings,document:fleet.document};});
 const before=await snapshot(first);assert.equal(before.assets,0);assert.equal(before.sources,1);assert.equal(before.instances.length,2);assert.equal(before.settings.facing,'outward');
 await first.evaluate(()=>{const create=URL.createObjectURL;URL.createObjectURL=blob=>{if(blob.type==='application/json')window.savedFleetBlob=blob.text();return create.call(URL,blob);};});
 const download=first.waitForEvent('download');await menu(first,'Save');assert.equal((await download).suggestedFilename(),'Task Force.avfleet');const saved=JSON.parse(await first.evaluate(()=>window.savedFleetBlob));assert.equal(saved.assets.length,1);assert.equal(saved.instances.length,2);assert.equal(saved.assets[0].renderCache,undefined);
 await menu(first,'Save As…');await first.getByRole('menuitem',{name:'Fleet Scene…',exact:true}).waitFor();assert.equal(await first.getByRole('menuitem',{name:'Model Project…',exact:true}).isDisabled(),true);
 await mkdir('test-results',{recursive:true});await first.screenshot({path:'test-results/consolidated-file-menu.png'});await first.keyboard.press('Escape');
 const second=await page();await open(second,saved);await second.locator('.fleet-outliner-row').nth(1).waitFor();const after=await snapshot(second);assert.equal(after.assets,0);assert.equal(after.sources,1);assert.deepEqual(after.settings,before.settings);assert.deepEqual(after.instances.map(({id,...i})=>i),before.instances.map(({id,...i})=>i));
 await second.reload();await second.locator('.fleet-outliner-row').nth(1).waitFor();assert.equal((await snapshot(second)).instances.length,2);assert.equal((await snapshot(second)).document.name,'Task Force');
 await open(second,{...saved,version:999});await second.getByText('Invalid Fleet Scene file.',{exact:true}).first().waitFor();assert.equal((await snapshot(second)).instances.length,2);
 assert.deepEqual(errors,[]);console.log('Fleet file UI passed: consolidated Open/Save/Save As, model-free Fleet saving, portable shared assets, fresh browser import, source isolation, reload and invalid-file preservation.');
}finally{await browser.close();}
