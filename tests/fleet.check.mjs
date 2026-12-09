import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:process.env.FLEET_TEST_CHANNEL||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let page;const errors=[];
try{
 page=await browser.newPage({viewport:{width:1600,height:1000}});
 page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error'&&/Shader|WebGL|THREE/.test(m.text()))errors.push(m.text());});
 await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
 const seeded=await page.evaluate(async()=>{
  const {defaults,area,split}=await import('/src/layout.js'),{makeBlock,makeModel}=await import('/src/block-model.js'),{openSessionStore,snapshotModel}=await import('/src/session-persistence.js');
  const state=defaults(),v=area(),assets=area('assets');v.view.interactionMode='fleet';assets.assetKind='fleet';const properties=area('properties');properties.propertyTab='fleet';state.workspaces[0].root=split('x',.75,split('y',.75,v,assets),split('y',.35,area('outliner'),properties));localStorage.setItem('avorion-viewer.window-system.v1',JSON.stringify(state));
  const blocks=Array.from({length:60},(_,i)=>makeBlock({id:'b'+i,size:{x:2,y:2,z:2},position:{x:(i%5)*2,y:Math.floor(i/20)*2,z:(Math.floor(i/5)%4)*2},color:i%3?'ff4d83ac':'ffdedede'}));
  await openSessionStore().put('model',snapshotModel({loaded:true,model:makeModel(blocks,'Fleet fixture.xml')}));
  return state;
 });
 await page.addInitScript(state=>localStorage.setItem('avorion-viewer.window-system.v1',JSON.stringify(state)),seeded);
 await page.reload();await page.getByRole('button',{name:'Add Fleet asset',exact:true}).waitFor();
 await page.getByRole('button',{name:'Add Fleet asset',exact:true}).click();await page.getByRole('button',{name:'From loaded model',exact:true}).click();
 await page.getByRole('button',{name:'Fleet fixture',exact:true}).waitFor();
 assert.equal(await page.locator('.property-tabs [data-tab=fleet]').count(),1);
 assert.equal(await page.locator('.viewport-toolbar').count(),1);assert.equal(await page.locator('.view-cube').count(),1);assert.equal(await page.locator('.area-header [data-fleet-setting]').count(),0);
 const canvas=page.getByLabel('3D Fleet viewport',{exact:true});await page.locator('[data-fleet-slot="0"]').waitFor();
 async function drop(slot,name='Fleet fixture'){
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await page.evaluate(({slot,name})=>{
   const tile=[...document.querySelectorAll('.fleet-library [data-asset-id]')].find(el=>el.getAttribute('aria-label')===name),marker=document.querySelector(`[data-fleet-slot="${slot}"]`),canvas=document.querySelector('.fleet-viewport canvas'),r=marker.getBoundingClientRect(),data=new DataTransfer();
   tile.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:data}));for(const type of ['dragover','drop'])canvas.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:data,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));tile.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:data}));
  },{slot,name});
  await page.waitForFunction(slot=>document.querySelector(`[data-fleet-slot="${slot}"]`)?.classList.contains('occupied'),slot);
 }
 await drop(0);await drop(1);
 await page.waitForFunction(async()=>{const {fleet}=await import('/src/fleet/state.js'),{openSessionStore}=await import('/src/session-persistence.js');return !!(await openSessionStore().get('fleet-render:'+fleet.sources[0].id));});
 const compiled=await page.evaluate(async()=>{const {fleet}=await import('/src/fleet/state.js'),{openSessionStore}=await import('/src/session-persistence.js'),store=openSessionStore(),id=fleet.sources[0].id,cache=await store.get('fleet-render:'+id),source=await store.get('fleet-asset:'+id);return {batches:cache.batches.length,triangles:cache.batches.reduce((n,b)=>n+b.attributes.position.array.length/9,0),palette:cache.palette.length,retainedRecords:source.records instanceof Float64Array};});
 assert.equal(compiled.batches,1);assert.ok(compiled.triangles<60*12);assert.ok(compiled.palette<60);assert.equal(compiled.retainedRecords,true);
 await page.waitForTimeout(220);
 const dragPoint=await page.evaluate(async()=>{
  const {fleet,currentLayout}=await import('/src/fleet/state.js'),{instancePosition}=await import('/src/fleet/core.js'),{projectPoint}=await import('/src/navigation.js'),{leaves}=await import('/src/layout.js');
  const state=JSON.parse(localStorage.getItem('avorion-viewer.window-system.v1')),view=leaves(state.workspaces[0].root).find(n=>n.editor==='viewport').view.fleetCamera,canvas=document.querySelector('.fleet-viewport canvas'),r=canvas.getBoundingClientRect(),instance=fleet.instances[1],p=projectPoint(instancePosition(instance,currentLayout()),view,r.width,r.height);
  return {x:r.x+p[0],y:r.y+p[1]};
 });
 await page.mouse.move(dragPoint.x,dragPoint.y);await page.mouse.down();await page.mouse.move(dragPoint.x+45,dragPoint.y-20,{steps:4});await page.mouse.up();
 assert.ok(await page.evaluate(async()=>{const {fleet}=await import('/src/fleet/state.js');return fleet.instances[1].offset.some(v=>Math.abs(v)>0);}), 'mouse drag moves the whole ship');
 assert.deepEqual(errors,[]);
 await page.getByRole('button',{name:'Undo',exact:true}).click();assert.deepEqual(await page.evaluate(async()=>(await import('/src/fleet/state.js')).fleet.instances[1].offset),[0,0,0]);
 await page.getByRole('button',{name:'Redo',exact:true}).click();assert.ok(await page.evaluate(async()=>(await import('/src/fleet/state.js')).fleet.instances[1].offset.some(v=>v!==0)));
 await page.getByRole('button',{name:'Reapply layout',exact:true}).click();
 await page.mouse.click(dragPoint.x,dragPoint.y);
 let count=await page.evaluate(async()=>{const {fleet}=await import('/src/fleet/state.js');return fleet.instances.length;});assert.equal(count,2);
 // Occupied slots do not silently replace a ship.
 await drop(0);assert.equal(await page.evaluate(async()=>(await import('/src/fleet/state.js')).fleet.instances.length),2);
 const offset=page.getByLabel('Fleet Position offset X',{exact:true});await offset.fill('17');await offset.dispatchEvent('change');
 const rotation=page.getByLabel('Fleet Rotation Z',{exact:true});await rotation.fill('30');await rotation.dispatchEvent('change');
 await page.getByLabel('Fleet Layout',{exact:true}).selectOption('grid');await page.getByLabel('Fleet Slots',{exact:true}).fill('24');await page.getByLabel('Fleet Slots',{exact:true}).dispatchEvent('change');await page.getByLabel('Fleet Columns',{exact:true}).fill('6');await page.getByLabel('Fleet Columns',{exact:true}).dispatchEvent('change');
 await page.getByRole('button',{name:'Frame fleet',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot').length===24);
 assert.equal(await page.getByLabel('Fleet Position offset X',{exact:true}).inputValue(),'17.00');
 assert.equal(await page.getByLabel('Fleet Rotation Z',{exact:true}).inputValue(),'30.00');
 await page.getByRole('button',{name:'Frame fleet',exact:true}).click();
 for(let i=2;i<24;i++)await drop(i);
 await page.evaluate(async()=>{const {fleetSaved}=await import('/src/fleet/state.js');await fleetSaved();});
 assert.match(await page.locator('.fleet-status').textContent(),/^24 ships/);
 // Rendered hull must add visible pixels beyond the uniform background.
 const colors=await canvas.evaluate(el=>{const d=el.getContext('2d').getImageData(0,0,el.width,el.height).data,set=new Set();for(let i=0;i<d.length;i+=64)set.add(`${d[i]},${d[i+1]},${d[i+2]}`);return set.size;});assert.ok(colors>10,`Rendered ship colors: ${colors}`);
 await page.getByLabel('Fleet Layout',{exact:true}).selectOption('turntable');await page.getByLabel('Fleet Radius',{exact:true}).fill('1');await page.getByLabel('Fleet Radius',{exact:true}).dispatchEvent('change');assert.match(await page.locator('.fleet-property-controls').textContent(),/Effective radius/);
 await page.getByLabel('Fleet Spacing',{exact:true}).selectOption('centers');await page.getByLabel('Fleet Horizontal',{exact:true}).selectOption('bow');await page.getByLabel('Fleet Vertical',{exact:true}).selectOption('center');
 await page.getByRole('button',{name:'Reapply layout',exact:true}).click();assert.equal(await page.getByLabel('Fleet Position offset X',{exact:true}).inputValue(),'0.00');
 await page.getByRole('button',{name:'Frame fleet',exact:true}).click();await page.evaluate(async()=>{await (await import('/src/fleet/state.js')).fleetSaved();});
 await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/fleet-turntable.png'});
 await page.reload();await page.locator('.fleet-slot.occupied').nth(23).waitFor();assert.equal(await page.locator('.fleet-slot.occupied').count(),24);assert.equal(await page.getByLabel('Fleet Layout',{exact:true}).inputValue(),'turntable');
 // File import uses the Fleet importer, without replacing the currently loaded ship.
 await page.getByRole('button',{name:'Add Fleet asset',exact:true}).click();const picker=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Import XML files…',exact:true}).click();
 await (await picker).setFiles({name:'System ship.xml',mimeType:'text/xml',buffer:Buffer.from('<ship><items><item><block index="2" material="0" look="1" up="3" lx="-2" ly="-2" lz="-5" ux="2" uy="2" uz="5" color="ffddaa44"/></item></items></ship>')});
 await page.getByRole('button',{name:'System ship',exact:true}).waitFor();
 await page.getByLabel('Interaction mode',{exact:true}).selectOption('object');await page.getByLabel('3D Avorion viewport',{exact:true}).waitFor();assert.doesNotMatch(await page.locator('[data-editor=outliner]').textContent(),/Outliner is disabled/);
 await page.getByLabel('Interaction mode',{exact:true}).selectOption('fleet');await page.locator('.fleet-slot.occupied').nth(23).waitFor();
 await page.getByRole('button',{name:'Fleet fixture',exact:true}).hover();await page.getByRole('button',{name:'Remove Fleet fixture from Fleet library',exact:true}).click();await page.evaluate(async()=>{await (await import('/src/fleet/state.js')).fleetSaved();});await page.reload();await page.locator('.fleet-slot.occupied').nth(23).waitFor();
 assert.equal(await page.getByRole('button',{name:'Fleet fixture',exact:true}).count(),0);
 // Different ships must also render together; this is 20,000 total source blocks.
 const elapsed=await page.evaluate(async()=>{
  const {makeBlock,makeModel}=await import('/src/block-model.js'),{fleetAsset}=await import('/src/fleet/core.js'),{addFleetAsset,changeFleet,placeFleet,fleetSaved}=await import('/src/fleet/state.js');
  const started=performance.now(),assets=[];
  for(let n=0;n<20;n++){
   const blocks=Array.from({length:1000},(_,i)=>makeBlock({id:'b'+i,position:{x:(i%10)*2,y:(Math.floor(i/10)%10)*2,z:Math.floor(i/100)*2},color:'ff'+(0x445577+n*0x040301).toString(16).padStart(6,'0')}));
   assets.push(await addFleetAsset(fleetAsset(makeModel(blocks,'Ship '+n))));
  }
  changeFleet(f=>{f.instances=[];f.sources=[];f.selectedId=null;f.settings={...f.settings,layout:'grid',count:20,columns:5,spacing:'bounds',horizontal:'center',vertical:'floor'};});
  assets.forEach((a,slot)=>placeFleet(a,slot));await fleetSaved();return performance.now()-started;
 });
 await page.getByRole('button',{name:'Frame fleet',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot.occupied').length===20);
 assert.match(await page.locator('.fleet-status').textContent(),/^20 ships/);await page.screenshot({path:'test-results/fleet-grid.png'});
 assert.deepEqual(errors,[]);console.log(`Fleet browser check passed: imports, snapping, manual dragging, undo/redo, 24 copies, 20 distinct 1,000-block ships (${Math.round(elapsed)} ms preparation), persistence and mode isolation.`);
}catch(error){console.log('Browser errors:',errors);console.log((await page.locator('body').innerText()).slice(0,4000));await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/fleet-failure.png'});throw error;}finally{await browser.close();}
