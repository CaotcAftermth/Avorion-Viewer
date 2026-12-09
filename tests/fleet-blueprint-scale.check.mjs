import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1500,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
 const proof=await page.evaluate(async()=>{
  const {makeBlock,makeModel}=await import('/src/block-model.js'),{fleetAsset,FLEET_DEFAULTS}=await import('/src/fleet/core.js'),{captureFleetExport}=await import('/src/fleet/export-layout.js'),{createFleetExportRenderer}=await import('/src/fleet/export-renderer.js'),{imageDefaults,blueprintSettings,blueprintPanels}=await import('/src/export/image-options.js'),{FACTORY_PREFERENCES}=await import('/src/preferences.js'),{area}=await import('/src/layout.js');
  const sources=[[8,24,4],[12,36,7],[6,18,10]].map((s,i)=>fleetAsset(makeModel([makeBlock({size:{x:s[0],y:s[2],z:s[1]}})],'Ship '+i)));
  const fleet={sources,settings:{...FLEET_DEFAULTS,layout:'grid',count:3,columns:3},instances:sources.map((a,slot)=>({id:'i'+slot,assetId:a.id,slot,offset:[0,0,0],rotation:[0,0,0]}))},view=area().view;
  window.blueprintScaleFixture={fleet,view,preferences:FACTORY_PREFERENCES};
  const snapshot=captureFleetExport(fleet,view,FACTORY_PREFERENCES,{width:800,height:600}),renderer=createFleetExportRenderer(),base={...imageDefaults(view,800,600,'blueprint'),blueprintLayout:'multi',pageGrid:false,titleBlock:false,background:'transparent',supersampling:1};base.blueprintSettings=blueprintSettings(base);
  const fingerprints=canvas=>{const ctx=canvas.getContext('2d');return blueprintPanels(base).map(p=>{const pixels=ctx.getImageData(p.x,p.y,p.width,p.height).data;let hash=2166136261;for(const value of pixels)hash=Math.imul(hash^value,16777619);return hash>>>0;});};
  try{
   const original=fingerprints((await renderer.render(snapshot,base,{encode:false})).canvas),changes=[];
   for(let i=0;i<4;i++)for(const scale of [.5,1.6]){const options=structuredClone(base);options.blueprintSettings.views[i].scale=scale;const result=await renderer.render(snapshot,options,{encode:false});changes.push({i,scale,prints:fingerprints(result.canvas)});}
   return {original,changes};
  }finally{renderer.dispose();}
 });
 for(const {i,scale,prints} of proof.changes){assert.notEqual(prints[i],proof.original[i],`View ${i+1} must resize at ${scale*100}%`);for(let j=0;j<4;j++)if(j!==i)assert.equal(prints[j],proof.original[j],`Scaling view ${i+1} must preserve view ${j+1}`);}
 console.log('Fleet blueprint renderer preserves per-view scale around a common fitted baseline.');
 await page.evaluate(async()=>{const {openFleetExport}=await import('/src/fleet/export-dialog.js');openFleetExport(window.blueprintScaleFixture);});
 const dialog=page.getByRole('dialog',{name:'Fleet Advanced Export',exact:true});const budget=dialog.getByLabel('Memory budget (MiB)',{exact:true});assert.equal(await budget.inputValue(),'1025');assert.equal(await budget.evaluate(el=>el.checkValidity()),true);
 const animation=dialog.getByRole('button',{name:'Animation',exact:true});assert.equal(await animation.isDisabled(),true);assert.match(await animation.getAttribute('title'),/beta/);await animation.evaluate(el=>el.onclick());assert.equal(await dialog.locator('.fleet-animation-export').isVisible(),false);
await dialog.getByLabel('Export type',{exact:true}).selectOption('blueprint');await dialog.getByRole('button',{name:'Customize blueprint...',exact:true}).click();
 const blueprint=page.getByRole('dialog',{name:'Customize blueprint',exact:true}),status=blueprint.locator('[role=status]').last(),canvas=blueprint.getByLabel('Blueprint customization preview',{exact:true});
 const ready=()=>status.getByText('Preview updated.',{exact:true}).waitFor({timeout:60000});const pixels=()=>canvas.evaluate(c=>c.toDataURL());
 for(const layout of ['single','multi']){
  await blueprint.getByLabel('Blueprint views',{exact:true}).selectOption(layout);await ready();const before=await pixels();
  await blueprint.getByLabel('View 1 model scale (%)',{exact:true}).fill('160');await ready();assert.notEqual(await pixels(),before,`${layout} scale input must resize models`);
  await blueprint.getByRole('button',{name:'Frame All',exact:true}).click();await ready();assert.equal(await blueprint.getByLabel('View 1 model scale (%)',{exact:true}).inputValue(),'100');assert.equal(await pixels(),before,`${layout} Frame All must restore fitted image`);
 }
 await blueprint.getByRole('button',{name:'Apply blueprint',exact:true}).click();await dialog.getByRole('button',{name:'Close Fleet export',exact:true}).click();assert.deepEqual(errors,[]);
 console.log('Fleet blueprint scale inputs and Frame All passed in single and combined previews.');
}finally{await browser.close();}
