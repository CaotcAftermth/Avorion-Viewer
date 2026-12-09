import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1500,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.stack));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
 const state=await page.evaluate(async()=>{
  const {defaults}=await import('/src/layout.js'),{makeBlock,makeModel}=await import('/src/block-model.js'),{fleetAsset,FLEET_DEFAULTS}=await import('/src/fleet/core.js'),{openSessionStore,snapshotModel}=await import('/src/session-persistence.js');
  const model=makeModel([makeBlock({size:{x:8,y:4,z:15}})],'Fleet UI ship.xml'),asset=fleetAsset(model),state=defaults();state.active='fleet';
  await openSessionStore().putMany([['model',snapshotModel({loaded:true,model})],['fleet-library',[{id:asset.id,name:asset.name}]],['fleet-asset:'+asset.id,asset],['fleet-scene',{settings:{...FLEET_DEFAULTS},sourceIds:[asset.id],instances:[0,1].map(slot=>({id:'placed-'+slot,assetId:asset.id,slot,offset:[0,0,0],rotation:[0,0,0]}))}]]);return state;
 });
 await page.addInitScript(state=>localStorage.setItem('avorion-viewer.window-system.v1',JSON.stringify(state)),state);await page.reload();
 const viewport=page.locator('[data-editor=viewport]'),assets=page.locator('[data-editor=assets]'),outliner=page.locator('[data-editor=outliner]'),properties=page.locator('[data-editor=properties]');
 await outliner.locator('.fleet-outliner-row').nth(1).waitFor();
 const firstRow=outliner.locator('.fleet-outliner-row').first(),nameButton=firstRow.locator('.ship-name'),arrow=firstRow.locator('.ship-expand');
 assert.equal(await nameButton.evaluate(el=>getComputedStyle(el).textAlign),'left');
 const [rowBounds,nameBounds]=await Promise.all([firstRow.boundingBox(),nameButton.boundingBox()]);assert.ok(nameBounds.x-rowBounds.x<40,'Fleet names start beside the disclosure arrow');assert.ok(nameBounds.width>rowBounds.width/2,'Fleet names use the remaining row width');
 assert.equal(await arrow.textContent(),'▸');assert.equal(await arrow.isDisabled(),true);assert.equal(await arrow.getAttribute('aria-hidden'),'true');

 await outliner.getByLabel('Search fleet models',{exact:true}).fill('no matching ship');assert.equal(await outliner.locator('.fleet-outliner-row').count(),0);await outliner.getByLabel('Search fleet models',{exact:true}).fill('');
 const [v,a,o,p]=await Promise.all([viewport.boundingBox(),assets.boundingBox(),outliner.boundingBox(),properties.boundingBox()]);
 assert.ok(a.y>v.y&&Math.abs(a.x-v.x)<2);assert.ok(o.x>v.x+v.width);assert.ok(p.y>o.y&&Math.abs(p.x-o.x)<2);
 assert.equal(await viewport.locator('.view-cube').count(),1);assert.equal(await viewport.locator('.axis-widget').count(),1);assert.equal(await viewport.locator('.viewport-toolbar').count(),1);assert.equal(await viewport.locator('[data-fleet-setting]').count(),0);assert.equal(await properties.locator('[data-fleet-setting]').count(),10);
 const labelText=key=>properties.locator(`[data-fleet-setting=${key}]`).locator('..').locator('span').first().textContent();assert.equal(await labelText('layout'),'Type');assert.equal(await labelText('spacing'),'Measure');
 for(const label of ['Reapply layout','Frame fleet','Undo','Redo','Fleet Advanced Export']){const button=properties.getByRole('button',{name:label,exact:true});assert.ok(await button.evaluate(el=>{const s=getComputedStyle(el);return s.backgroundColor!=='rgba(0, 0, 0, 0)'&&parseFloat(s.borderTopWidth)>=1;}),label+' is visibly styled at rest');}
 const snaps=page.getByRole('checkbox',{name:'Fleet Show snap points',exact:true});assert.equal(await snaps.isChecked(),true);
 await snaps.uncheck();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot').length===0);
 const startDrag=()=>page.evaluate(()=>{const tile=document.querySelector('.fleet-library [data-asset-id]');window.fleetSnapTestTransfer=new DataTransfer();tile.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:window.fleetSnapTestTransfer}));});
 const endDrag=()=>page.evaluate(()=>document.querySelector('.fleet-library [data-asset-id]').dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:window.fleetSnapTestTransfer})));
 await startDrag();await page.locator('[data-fleet-slot="2"]').waitFor();assert.equal(await page.locator('.fleet-slot').count(),1);assert.equal(await page.locator('.fleet-slot.occupied').count(),0);
 await endDrag();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot').length===0);
 await snaps.check();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot').length===3);
 await startDrag();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot').length===1);await endDrag();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot').length===3);
 await snaps.uncheck();await startDrag();await page.locator('[data-fleet-slot="2"]').waitFor();
 await page.evaluate(()=>{const marker=document.querySelector('[data-fleet-slot="2"]'),r=marker.getBoundingClientRect(),canvas=document.querySelector('.fleet-viewport canvas');for(const type of ['dragover','drop'])canvas.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:window.fleetSnapTestTransfer,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));});
 await endDrag();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot').length===0);await outliner.getByRole('button',{name:'Select Fleet UI ship in slot 3',exact:true}).click();await outliner.getByRole('button',{name:'Select Fleet UI ship in slot 3',exact:true}).press('Delete');await snaps.check();
 await outliner.getByRole('button',{name:'Select Fleet UI ship in slot 2',exact:true}).click();assert.equal(await outliner.getByRole('button',{name:'Select Fleet UI ship in slot 2',exact:true}).getAttribute('aria-pressed'),'true');
 const rotation=properties.getByLabel('Fleet Rotation Y',{exact:true});await rotation.fill('30');await rotation.dispatchEvent('change');
 assert.ok(await page.evaluate(async()=>Math.abs((await import('/src/fleet/state.js')).fleet.instances.find(i=>i.id==='placed-1').rotation[1]-Math.PI/6)<1e-6));
 await outliner.getByRole('button',{name:'Hide Fleet UI ship in slot 2',exact:true}).click();await outliner.getByRole('button',{name:'Show Fleet UI ship in slot 2',exact:true}).waitFor();
 await outliner.getByRole('button',{name:'Show Fleet UI ship in slot 2',exact:true}).click();
 // Identical visibility controls to the normal Outliner, with reversible isolation.
 await outliner.getByRole('button',{name:'Isolate Fleet UI ship in slot 2',exact:true}).click();assert.equal(await outliner.locator('.ship-eye svg').count(),2);
 assert.deepEqual(await page.evaluate(async()=>(await import('/src/fleet/state.js')).fleet.instances.map(i=>i.hidden)),[true,false]);
 await outliner.getByRole('button',{name:'Show all models',exact:true}).click();
 // Use visible camera chrome for real pointer clicks, including SVG cube faces.
 await viewport.locator('[data-cube-region=top]').click();
 await page.waitForFunction(()=>document.querySelector('.fleet-viewport .view-label').textContent.startsWith('Top'));
 await viewport.locator('.cube-control.cube-home').click();
 await page.waitForFunction(()=>!document.querySelector('.fleet-viewport .view-label').textContent.startsWith('Top'));
 const face=viewport.locator('[data-cube-region=front]');const faceName='front';await face.click();
 await page.waitForFunction(name=>document.querySelector('.fleet-viewport .view-label').textContent.toLowerCase().startsWith(name.replaceAll('-',' ')),faceName);
 console.log('Fleet cube face and Home pointer navigation passed.');
 // Empty Select drags leave the camera alone; the Orbit tool still rotates.
 const canvas=viewport.locator('canvas'),rect=await canvas.boundingBox();
 const orientation=()=>viewport.locator('.view-label').textContent();const label=await orientation();
 await viewport.getByRole('button',{name:'Select',exact:true}).click();
 await page.mouse.move(rect.x+120,rect.y+100);await page.mouse.down();await page.mouse.move(rect.x+180,rect.y+140,{steps:5});await page.mouse.up();assert.equal(await orientation(),label);
 await viewport.getByRole('button',{name:'Orbit',exact:true}).click();await page.mouse.move(rect.x+120,rect.y+100);await page.mouse.down();await page.mouse.move(rect.x+180,rect.y+140,{steps:5});await page.mouse.up();await page.waitForFunction(label=>document.querySelector('.fleet-viewport .view-label').textContent!==label,label);
 await viewport.getByRole('button',{name:'Select',exact:true}).click();
 const projection=viewport.locator('[data-projection]'),before=await projection.getAttribute('aria-pressed');await projection.click();await page.waitForFunction(before=>document.querySelector('[data-projection]').getAttribute('aria-pressed')!==before,before);
 const shipPoint=await page.evaluate(async()=>{
  const {leaves}=await import('/src/layout.js'),{projectPoint}=await import('/src/navigation.js'),{fleet,currentLayout}=await import('/src/fleet/state.js'),{instancePosition}=await import('/src/fleet/core.js');
  const state=JSON.parse(localStorage.getItem('avorion-viewer.window-system.v1')),node=leaves(state.workspaces.find(w=>w.id===state.active).root).find(n=>n.editor==='viewport'),rect=document.querySelector('.fleet-viewport canvas').getBoundingClientRect();
  const point=projectPoint(instancePosition(fleet.instances[0],currentLayout()),{...node.view.fleetCamera,display:node.view.display},rect.width,rect.height);return [rect.x+point[0],rect.y+point[1]];
 });
 await page.mouse.click(...shipPoint);assert.equal(await page.evaluate(async()=>(await import('/src/fleet/state.js')).fleet.selectedId),'placed-0');
 console.log('Fleet Select and Orbit pointer tools passed.');
 await page.getByLabel('Fleet Layout',{exact:true}).selectOption('grid');await page.getByLabel('Fleet Columns',{exact:true}).fill('2');await page.getByLabel('Fleet Columns',{exact:true}).dispatchEvent('change');
 assert.deepEqual(await page.getByLabel('Fleet Layout',{exact:true}).locator('option').allTextContents(),['Linear','Grid','Formation','Turntable']);
 await page.getByLabel('Fleet Layout',{exact:true}).selectOption('formation');assert.equal(await page.getByLabel('Fleet Width',{exact:true}).isVisible(),true);assert.equal(await page.getByLabel('Fleet Facing',{exact:true}).isVisible(),false);
 await page.getByLabel('Fleet Width',{exact:true}).fill('3');await page.getByLabel('Fleet Width',{exact:true}).dispatchEvent('change');await page.getByLabel('Fleet Depth',{exact:true}).fill('3');await page.getByLabel('Fleet Depth',{exact:true}).dispatchEvent('change');await page.getByText('9 snap points · 3 × 3',{exact:true}).waitFor();await page.locator('[data-fleet-slot="8"]').waitFor();
 await page.getByLabel('Fleet Layout',{exact:true}).selectOption('turntable');await page.getByLabel('Fleet Facing',{exact:true}).selectOption('outward');assert.equal(await properties.locator('[data-fleet-setting=columns]').isVisible(),false);
 // Requested radius remains editable; effective spacing radius is shown separately.
 const radius=page.getByLabel('Fleet Radius',{exact:true}),distance=page.getByLabel('Fleet Distance',{exact:true});
 const ringRadius=()=>page.evaluate(async()=>(await import('/src/fleet/state.js')).currentLayout().radius);
 const priorRadius=await ringRadius();await radius.fill(String(Number(await radius.inputValue())+50));await radius.dispatchEvent('change');assert.ok(await ringRadius()>priorRadius+49);
 const requestedRadius=await radius.inputValue();await distance.fill('1000');await distance.dispatchEvent('change');assert.ok(await ringRadius()>priorRadius+50);assert.equal(await radius.inputValue(),requestedRadius);await properties.getByText(/Effective radius:/).waitFor();
 await outliner.getByRole('button',{name:'Select Fleet UI ship in slot 1',exact:true}).click();await outliner.getByRole('button',{name:'Select Fleet UI ship in slot 1',exact:true}).press('Delete');assert.equal(await outliner.locator('.fleet-outliner-row').count(),1);
 await viewport.getByLabel('Interaction mode',{exact:true}).selectOption('object');assert.equal(await properties.locator('[data-tab=fleet]').count(),0);assert.equal(await outliner.locator('.fleet-outliner-row').count(),0);
 await viewport.getByLabel('Interaction mode',{exact:true}).selectOption('fleet');await outliner.locator('.fleet-outliner-row').waitFor();assert.equal(await properties.locator('[data-tab=fleet]').count(),1);
 await snaps.uncheck(); await page.evaluate(async()=>{await (await import('/src/fleet/state.js')).fleetSaved();});await page.reload();await outliner.locator('.fleet-outliner-row').waitFor();assert.equal(await outliner.locator('.fleet-outliner-row').count(),1);
 assert.equal(await radius.inputValue(),requestedRadius);assert.equal(await snaps.isChecked(),false);assert.equal(await page.locator('.fleet-slot').count(),0);assert.equal(await page.getByLabel('Fleet Facing',{exact:true}).inputValue(),'outward');assert.equal(await page.getByLabel('Fleet Layout',{exact:true}).inputValue(),'turntable');
 await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/fleet-workspace.png'});assert.deepEqual(errors,[]);
 console.log('Fleet editors passed: workspace geometry, normal viewport chrome, Fleet-only Properties, Outliner selection/visibility/removal, transforms, projection, mode switching and reload.');
}finally{await browser.close();}
