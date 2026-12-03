import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {serveWorkspace} from './local-route.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|VALIDATE_STATUS/i.test(m.text()))errors.push(m.text());});
 await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/?editor=turret');await page.waitForFunction(()=>window.assetWorkspace);
 const results=[];
 for(const family of ['ChainGun','Cannon'])for(const size of [.5,1.5,10]){
  const result=await page.evaluate(async({family,size})=>{
   const {importTurretXml}=await import('/src/turrets/core.js'),{exportTurretXml}=await import('/src/turrets/xml-export.js');
   const {turretExportScene,captureTurretEffects}=await import('/src/turrets/export-workspace.js');
   const {captureImage,imageDefaults}=await import('/src/export/image-options.js'),{exportImage}=await import('/src/export/image-pipeline.js');
   const {FACTORY_PREFERENCES}=await import('/src/preferences.js');
   const text=await(await fetch('/docs/site/examples/mining-laser-turret-small.xml')).text(),original=importTurretXml(text,'Scale fixture','source');
   const asset=importTurretXml(exportTurretXml(original,size).xml,'Scale '+size,'scaled');asset.simulation={family,mode:'firing',coaxial:true,target:'stationary',points:[[1000,0,1000]],pattern:'simultaneous',seed:1};
   const {studio}=await assetWorkspace.configure(asset);studio.seek(.025);
   const {view}=studio.context();view.display.shading='RENDERED';
   const scene=turretExportScene(studio);scene.turretStudio.effects=captureTurretEffects(studio);
   // Isolate the muzzle flash from projectile travel, which is intentionally
   // independent of design size, and exercise the real captured-effects export.
   scene.turretStudio.effects.projectiles=[];scene.turretStudio.effects.impacts=[];
   const snapshot={...captureImage(scene,view,FACTORY_PREFERENCES,{width:600,height:450}),scene,time:.025};
   const options={...imageDefaults(view,600,450,'transparent'),camera:'isometric',framing:'fit',overlays:false,gizmos:false,grid:false,labels:false,dimensions:false,selection:false,studioEffects:true};
   const on=await exportImage(snapshot,options,{encode:false});scene.turretStudio.settings.effects=false;const off=await exportImage(snapshot,options,{encode:false});
   const a=on.canvas.getContext('2d').getImageData(0,0,600,450).data,b=off.canvas.getContext('2d').getImageData(0,0,600,450).data;
   let pixels=0,energy=0;for(let i=0;i<a.length;i+=4){const d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);if(d>3)pixels++;energy+=d;}
   const result={family,size,profileSize:studio.effects.profile.size,flashes:studio.effects.flashes.length,pixels,energy,image:on.canvas.toDataURL()};studio.dispose();return result;
  },{family,size});
  await writeFile(`test-results/turret-flash-scaled-${family}-${size}.png`,Buffer.from(result.image.split(',')[1],'base64'));delete result.image;results.push(result);console.log(result);
 }
 for(const family of ['ChainGun','Cannon']){
  const group=results.filter(r=>r.family===family),base=group[0];assert.ok(base.flashes>0&&base.pixels>20);
  for(const result of group){assert.ok(Math.abs(result.profileSize/base.profileSize-result.size/.5)<1e-6);assert.ok(result.pixels/base.pixels>.85&&result.pixels/base.pixels<1.15);assert.ok(result.energy/base.energy>.85&&result.energy/base.energy<1.15);}
 }
 assert.deepEqual(errors,[]);console.log('PASS native XML rescaling, chaingun/cannon flash proportions at sizes 0.5/1.5/10, Rendered-mode GPU capture and effect export');
}finally{await browser.close();}
