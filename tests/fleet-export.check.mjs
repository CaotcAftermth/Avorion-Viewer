import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1500,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/Shader|WebGL|THREE/.test(m.text()))errors.push(m.text());});await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
 const seeded=await page.evaluate(async()=>{
  const {defaults}=await import('/src/layout.js'),{makeBlock,makeModel}=await import('/src/block-model.js'),{fleetAsset,FLEET_DEFAULTS}=await import('/src/fleet/core.js'),{openFleetScene}=await import('/src/fleet/state.js');
  const sources=[[8,24,4],[12,36,7],[6,18,10]].map((s,i)=>fleetAsset(makeModel([makeBlock({size:{x:s[0],y:s[2],z:s[1]},color:['ffdd7755','ff77aa55','ff5599cc'][i],typeIndex:i===2?21:0})],'Export model '+(i+1)+'.xml')));
  await openFleetScene({name:'Fleet export check',sources,settings:{...FLEET_DEFAULTS,layout:'grid',count:9,columns:3},instances:sources.map((a,slot)=>({id:'export-'+slot,assetId:a.id,slot,offset:[0,0,0],rotation:[0,0,.15]}))});
  const state=defaults();state.active='fleet';return state;
 });
 await page.addInitScript(state=>localStorage.setItem('avorion-viewer.window-system.v1',JSON.stringify(state)),seeded);await page.reload();await page.locator('.fleet-outliner-row').nth(2).waitFor();
 const before=await page.evaluate(async()=>{const {fleet}=await import('/src/fleet/state.js');return JSON.stringify({instances:fleet.instances,settings:fleet.settings});});
 await page.getByRole('button',{name:'Fleet Advanced Export',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Fleet Advanced Export',exact:true});await dialog.waitFor();
 assert.equal(await dialog.getByRole('button',{name:'3D Model Export',exact:true}).count(),0);
 const preparedImage=dialog.getByAltText('Prepared image export');await preparedImage.waitFor({state:'visible',timeout:60000});await page.waitForFunction(()=>{const i=document.querySelector('dialog.fleet-export-dialog img');return i.complete&&i.naturalWidth>0;});
 const imagePixels=await preparedImage.evaluate(img=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const d=ctx.getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<d.length;i+=4)colors.add(d[i]+','+d[i+1]+','+d[i+2]);return {width:c.width,height:c.height,colors:colors.size};});assert.ok(imagePixels.colors>20,JSON.stringify(imagePixels));
 await dialog.getByLabel('Export type',{exact:true}).selectOption('blueprint');await dialog.getByLabel('Side-profile alignment',{exact:true}).selectOption('bow');await dialog.getByLabel('Minimum profile separation',{exact:true}).fill('6');await dialog.getByLabel('Minimum profile separation',{exact:true}).dispatchEvent('change');
 await dialog.getByRole('button',{name:'Customize blueprint...',exact:true}).click();const blueprint=page.getByRole('dialog',{name:'Customize blueprint',exact:true});await blueprint.waitFor();await blueprint.getByLabel('Blueprint views',{exact:true}).selectOption('multi');await blueprint.getByRole('button',{name:'Apply blueprint',exact:true}).click();
 const imageDownloadEvent=page.waitForEvent('download',{timeout:60000});await dialog.getByRole('button',{name:'Export blueprint',exact:true}).click();const imageDownload=await imageDownloadEvent;assert.match(imageDownload.suggestedFilename(),/fleet-blueprint\.png$/);
 await mkdir('test-results',{recursive:true});await dialog.screenshot({path:'test-results/fleet-export-modal.png'});
 // Exercise the actual renderer/encoders, then decode both output formats.
 const media=await page.evaluate(async()=>{
  const {fleet}=await import('/src/fleet/state.js'),{captureFleetExport}=await import('/src/fleet/export-layout.js'),{createFleetExportRenderer}=await import('/src/fleet/export-renderer.js'),{exportFleetAnimation}=await import('/src/fleet/export-animation.js'),{FACTORY_PREFERENCES}=await import('/src/preferences.js'),{imageDefaults}=await import('/src/export/image-options.js');
  const view={yaw:.7,pitch:.55,roll:0,zoom:.02,panX:0,panY:0,target:[0,0,0],projection:'perspective'},snapshot=captureFleetExport(fleet,view,FACTORY_PREFERENCES,{width:640,height:480},{sideAlignment:'bow',profileGap:6,names:true,numbers:true}),renderer=createFleetExportRenderer(),o={...imageDefaults(view,160,120),format:'gif',motion:'formation',direction:'clockwise',duration:1,fps:5,background:'transparent',supersampling:1,budget:512};
  try{
   const sideOptions={...imageDefaults(view,600,800,'blueprint'),camera:'right',blueprintStyle:'coplanar',pageGrid:false,titleBlock:false,framing:'fit',margin:.15},side=await renderer.render(snapshot,sideOptions);
   const tiled=await renderer.render(snapshot,sideOptions,{tileLimit:256}),a=side.canvas.getContext('2d').getImageData(0,0,600,800).data,b=tiled.canvas.getContext('2d').getImageData(0,0,600,800).data;let differing=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>30)differing++;const tileDifference=differing/(600*800);
   const front=await renderer.render(snapshot,{...imageDefaults(view,800,500,'blueprint'),camera:'front',pageGrid:false,titleBlock:false,framing:'fit',margin:.15});
   const gif=await exportFleetAnimation(renderer,snapshot,o);const header=new TextDecoder().decode(new Uint8Array(await gif.blob.slice(0,6).arrayBuffer()));const image=new Image();image.src=URL.createObjectURL(gif.blob);await image.decode();URL.revokeObjectURL(image.src);
   const mp4=await exportFleetAnimation(renderer,snapshot,{...o,format:'mp4',background:'solid',backgroundColor:'#191d23',motion:'orbit'});const video=document.createElement('video');video.muted=true;video.src=URL.createObjectURL(mp4.blob);await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(Error('MP4 decode failed: '+video.error?.message));setTimeout(()=>reject(Error('MP4 decode timeout')),15000);});
   const result={side:side.canvas.toDataURL(),front:front.canvas.toDataURL(),tileDifference,gifHeader:header,gifWidth:image.naturalWidth,mp4Width:video.videoWidth,mp4Height:video.videoHeight,duration:video.duration,bytes:mp4.blob.size};URL.revokeObjectURL(video.src);
   const abort=new AbortController();abort.abort();let cancelled=false;try{await exportFleetAnimation(renderer,snapshot,o,{signal:abort.signal});}catch(e){cancelled=e.name==='AbortError';}result.cancelled=cancelled;
   return result;
  }finally{renderer.dispose();}
 });
 assert.equal(media.gifHeader,'GIF89a');assert.equal(media.gifWidth,160);assert.equal(media.mp4Width,160);assert.equal(media.mp4Height,120);assert.ok(Math.abs(media.duration-1)<.05,JSON.stringify(media));assert.equal(media.cancelled,true);assert.ok(media.tileDifference<.03,String(media.tileDifference));
 await writeFile('test-results/fleet-side-blueprint.png',Buffer.from(media.side.split(',')[1],'base64'));await writeFile('test-results/fleet-front-blueprint.png',Buffer.from(media.front.split(',')[1],'base64'));delete media.side;delete media.front;
 const animation=dialog.getByRole('button',{name:'Animation',exact:true});assert.equal(await animation.isDisabled(),true);assert.match(await animation.getAttribute('title'),/beta/);await animation.evaluate(el=>el.onclick());assert.equal(await dialog.locator('.fleet-animation-export').isVisible(),false);await dialog.getByRole('button',{name:'Close Fleet export',exact:true}).click();
 const after=await page.evaluate(async()=>{const {fleet}=await import('/src/fleet/state.js');return JSON.stringify({instances:fleet.instances,settings:fleet.settings});});assert.equal(after,before);assert.deepEqual(errors,[]);
 // The shared Image Export controller still renders regular model snapshots.
 await page.evaluate(async()=>{const {openExportDialog}=await import('/src/export/dialog.js'),{makeBlock,makeModel}=await import('/src/block-model.js'),{area}=await import('/src/layout.js'),{FACTORY_PREFERENCES}=await import('/src/preferences.js');openExportDialog({model:makeModel([makeBlock({size:{x:4,y:2,z:6}})],'Regular export.xml'),loaded:true,visible:true,revision:1,selectedIds:new Set(),hiddenIds:new Set()},area().view,()=>{},{preferences:FACTORY_PREFERENCES});});
 const regular=page.getByRole('dialog',{name:'Advanced Export',exact:true});await regular.getByRole('button',{name:'Image Export',exact:true}).click();await regular.getByAltText('Prepared image export').waitFor({state:'visible',timeout:60000});await regular.getByLabel('Close export',{exact:true}).click();assert.deepEqual(errors,[]);
 console.log('Fleet export passed: modal, rendered preview, blueprint sheet, GIF encoding, decodable H.264 MP4, beta Animation access blocked, cancellation and unchanged scene.',media);
}finally{await browser.close();}
