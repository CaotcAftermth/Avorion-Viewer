import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);
 await page.route('http://127.0.0.1:5173/field-proof',r=>r.fulfill({contentType:'text/html',body:'<main></main><button id="blur">Commit</button>'}));await page.goto('http://127.0.0.1:5173/field-proof');
 await page.evaluate(async()=>{const {loadFleet}=await import('/src/fleet/state.js');await loadFleet();});
 const seed=async count=>page.evaluate(async count=>{
  const {fleet}=await import('/src/fleet/state.js'),{FLEET_DEFAULTS}=await import('/src/fleet/core.js'),{mountFleetProperties}=await import('/src/fleet/controls.js');
  window.fieldController?.dispose();document.querySelector('main').replaceChildren();fleet.settings={...FLEET_DEFAULTS,count,layout:'linear'};fleet.sources=[{id:'asset',name:'Ship',size:[20,100,10]}];fleet.instances=[0,count-1].map((slot,i)=>({id:'ship'+i,assetId:'asset',slot,offset:[i,2,3],rotation:[.1,0,0]}));window.fieldController=mountFleetProperties(document.querySelector('main'),'test');
 },count);
 const slots=page.getByLabel('Fleet Slots',{exact:true}),radius=page.getByLabel('Fleet Radius',{exact:true});
 for(const count of [50,44]){
  await seed(count);const before=await page.evaluate(async()=>structuredClone((await import('/src/fleet/state.js')).fleet.instances));
  await slots.fill(String(count-1));await page.locator('#blur').click();
  const after=await page.evaluate(async()=>{const {fleet}=await import('/src/fleet/state.js');return {count:fleet.settings.count,instances:fleet.instances};});
  assert.equal(after.count,count-1,'Sparse occupied slots must not lock the slot count');assert.deepEqual(after.instances.map(i=>i.id),before.map(i=>i.id));assert.ok(after.instances.every(i=>i.slot<count-1));assert.deepEqual(after.instances.map(i=>i.offset),before.map(i=>i.offset));
  await page.getByRole('button',{name:'Undo',exact:true}).click();assert.deepEqual(await page.evaluate(async()=>(await import('/src/fleet/state.js')).fleet.instances),before);
 }
 await seed(50);await slots.press('ArrowDown');assert.equal(await slots.inputValue(),'49');await slots.press('ArrowUp');assert.equal(await slots.inputValue(),'50');
 await seed(50);await slots.fill('12');await page.evaluate(async()=>{(await import('/src/fleet/state.js')).selectFleet('ship0');});assert.equal(await slots.inputValue(),'12','Fleet refresh must preserve unfinished typing');await page.locator('#blur').click();assert.equal(await slots.inputValue(),'12');
 await slots.fill('1');await page.locator('#blur').click();assert.equal(await slots.inputValue(),'1','An invalid draft stays editable');await page.getByRole('alert').filter({hasText:'2 placed models'}).waitFor();
 await slots.fill('2');await page.locator('#blur').click();assert.equal(await slots.inputValue(),'2');assert.equal(await slots.getAttribute('aria-invalid'),'false');
 await seed(24);await page.getByLabel('Fleet Layout',{exact:true}).selectOption('turntable');
 await radius.fill('5');await page.locator('#blur').click();assert.equal(await radius.inputValue(),'5','Keep requested radius even below the automatic spacing minimum');
 await radius.press('ArrowUp');assert.equal(await radius.inputValue(),'6');await radius.press('ArrowDown');assert.equal(await radius.inputValue(),'5');
 const actual=await page.evaluate(async()=>(await import('/src/fleet/state.js')).currentLayout().radius);assert.ok(actual>5);await page.getByText(/Effective radius:/).waitFor();
 await radius.fill(String(actual+50));await page.locator('#blur').click();assert.ok(await page.evaluate(async()=>(await import('/src/fleet/state.js')).currentLayout().radius)>actual+49);
 await radius.fill('7');await page.evaluate(async()=>{(await import('/src/fleet/state.js')).selectFleet('ship0');});assert.equal(await radius.inputValue(),'7');await page.locator('#blur').click();assert.equal(await radius.inputValue(),'7');
 await radius.fill('');await page.evaluate(async()=>{(await import('/src/fleet/state.js')).selectFleet('ship1');});assert.equal(await radius.inputValue(),'');await radius.press('Escape');assert.equal(await radius.inputValue(),'7');
 await page.getByLabel('Fleet Layout',{exact:true}).selectOption('formation');await page.getByLabel('Fleet Width',{exact:true}).fill('2');await page.locator('#blur').click();await page.getByLabel('Fleet Depth',{exact:true}).fill('1');await page.locator('#blur').click();assert.equal(await page.evaluate(async()=>(await import('/src/fleet/state.js')).fleet.settings.count),2);
 assert.deepEqual(errors,[]);console.log('Fleet numeric controls passed: sparse slots at 50/44, undo, draft preservation, clear validation, editable requested radius and Formation resizing.');
}finally{await browser.close();}
