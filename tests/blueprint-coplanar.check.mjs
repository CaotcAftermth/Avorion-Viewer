import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1400,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|VALIDATE_STATUS/i.test(m.text()))errors.push(m.text());});
 await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
 const result=await page.evaluate(async()=>{
  const {makeBlock,makeModel}=await import('/src/block-model.js'),{area}=await import('/src/layout.js'),{FACTORY_PREFERENCES}=await import('/src/preferences.js');
  const {imageDefaults,captureImage}=await import('/src/export/image-options.js'),{exportImage}=await import('/src/export/image-pipeline.js');
  const blocks=[];for(let x=-2;x<=2;x++)for(let y=-1;y<=1;y++)blocks.push(makeBlock({id:`${x}:${y}`,position:{x,y,z:0},size:{x:1,y:1,z:1}}));
  const scene={model:makeModel(blocks),loaded:true,visible:true,revision:1,hiddenIds:new Set(),selectedIds:new Set()},view=area().view;
  const options={...imageDefaults(view,600,420,'blueprint'),camera:'front',titleBlock:false,pageGrid:false,dimensions:false};
  const render=async(style,extra={},args={})=>exportImage(captureImage(scene,view,FACTORY_PREFERENCES,{width:600,height:420}),{...options,blueprintStyle:style,...extra},{encode:false,...args});
  const lines=await render('lines'),simple=await render('coplanar'),tiled=await render('coplanar',{}, {tileLimit:256});
  const pixels=canvas=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  const count=canvas=>{const data=pixels(canvas);let n=0;for(let i=0;i<data.length;i+=4)if(data[i]>120&&data[i+2]>190)n++;return n;};
  const a=pixels(simple.canvas),b=pixels(tiled.canvas);let tileDifference=0;for(let i=0;i<a.length;i++)tileDifference+=Math.abs(a[i]-b[i]);
  for(const [name,canvas]of [['normal',lines.canvas],['coplanar',simple.canvas]]){canvas.id='blueprint-'+name;document.body.append(canvas);}
  scene.hiddenIds=new Set(['0:0']);const hole=await render('coplanar');hole.canvas.id='blueprint-hole';document.body.append(hole.canvas);
  const multi=await render('coplanar',{blueprintLayout:'multi',width:800,height:600});
  const {demoProject}=await import('/src/turrets/core.js'),{createStudio}=await import('/src/turrets/studio.js'),{turretExportScene}=await import('/src/turrets/export-workspace.js');
  const asset=demoProject().assets[0];asset.editorPose={yaw:25,pitch:15};asset.blocks.forEach(b=>b.color='ffff0000');
  const runtime=createStudio(asset,scene,()=>{});runtime.context=()=>({scene});const turret=turretExportScene(runtime);runtime.dispose();
  const standalone=await exportImage({...captureImage(turret,view,FACTORY_PREFERENCES,{width:600,height:420}),scene:turret},{...options,camera:'isometric',blueprintStyle:'coplanar'},{encode:false});
  let red=0;const turretPixels=pixels(standalone.canvas);for(let i=0;i<turretPixels.length;i+=4)if(turretPixels[i]>60&&turretPixels[i]>turretPixels[i+2]*1.5)red++;
  const gapScene={loaded:true,visible:true,model:makeModel([-.5025,.5025].map((x,i)=>makeBlock({id:String(i),position:{x,y:0,z:0},size:{x:1,y:1,z:1}}))),hiddenIds:new Set(),selectedIds:new Set()},gapPixels=[];
  for(const gap of [0,.00541]){
   const output=await exportImage(captureImage(gapScene,view,FACTORY_PREFERENCES,{width:1600,height:1000}),{...options,width:1600,height:1000,blueprintStyle:'coplanar',blueprintCoplanarGap:gap},{encode:false});
   const data=output.canvas.getContext('2d').getImageData(790,350,20,300).data;let bright=0;for(let i=0;i<data.length;i+=4)if(data[i]>100)bright++;gapPixels.push(bright);
  }
  const {Matrix4}=await import('/src/vendor/three.module.js');
  const slopeBlocks=[-.5,.5].map((x,i)=>makeBlock({id:'slope-'+i,position:{x,y:0,z:0},size:{x:1,y:1,z:1}}));
  const slopeScene={loaded:true,visible:true,model:makeModel(slopeBlocks),hiddenIds:new Set(),selectedIds:new Set(),blockTransforms:new Map(slopeBlocks.map((b,i)=>[b.id,new Matrix4().set(1,0,0,0,0,1,0,0,i?.404:.4,.2,1,0,0,0,0,1)]))},slopePixels=[];
  for(const gap of [0,.00541]){
   const output=await exportImage({...captureImage(slopeScene,view,FACTORY_PREFERENCES,{width:600,height:420}),scene:slopeScene},{...options,blueprintStyle:'coplanar',blueprintCoplanarAngle:0,blueprintCoplanarGap:gap},{encode:false});
   const data=output.canvas.getContext('2d').getImageData(295,150,10,120).data;let bright=0;for(let i=0;i<data.length;i+=4)if(data[i]>100)bright++;slopePixels.push(bright);
   if(gap){output.canvas.id='blueprint-slopes';document.body.append(output.canvas);}
  }
  window.coplanarSource={scene,view};
  return {normal:count(lines.canvas),coplanar:count(simple.canvas),hole:count(hole.canvas),multi:count(multi.canvas),standalone:count(standalone.canvas),red,gapPixels,slopePixels,tileDifference:tileDifference/a.length};
 });
 console.log(result);assert.ok(result.coplanar>100);assert.ok(result.coplanar<result.normal*.65);assert.ok(result.hole>result.coplanar);assert.ok(result.multi>100);assert.ok(result.standalone>100);assert.equal(result.red,0);assert.ok(result.tileDifference<1);
 assert.ok(result.gapPixels[0]>100);assert.equal(result.gapPixels[1],0);
 assert.ok(result.slopePixels[0]>50);assert.equal(result.slopePixels[1],0);
 for(const name of ['normal','coplanar','hole','slopes']){
  const url=await page.locator('#blueprint-'+name).evaluate(canvas=>canvas.toDataURL());
  await writeFile(`test-results/blueprint-${name}.png`,Buffer.from(url.split(',')[1],'base64'));
 }
 await page.getByRole('button',{name:'Close welcome',exact:true}).click();
 await page.evaluate(async()=>{document.querySelectorAll('canvas[id^="blueprint-"]').forEach(c=>c.remove());const {mountImageExport}=await import('/src/export/image-dialog.js');const host=document.createElement('section');host.style.cssText='position:fixed;inset:50px;background:#333;z-index:1000';document.body.append(host);window.proof=mountImageExport(host,coplanarSource.scene,coplanarSource.view);});
 await page.getByRole('button',{name:'Blueprint',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Customize blueprint',exact:true});
 await dialog.getByLabel('Model appearance',{exact:true}).selectOption('coplanar');
 const angle=dialog.getByLabel('Coplanar angle tolerance (degrees)',{exact:true}),gap=dialog.getByLabel('Acceptable gap (model units)',{exact:true});
 assert.equal(await angle.inputValue(),'1');assert.equal(await gap.inputValue(),'0.00541');
 await angle.fill('3');await gap.fill('0.001');
 await page.waitForFunction(()=>document.querySelector('.blueprint-preview [role=status]')?.textContent==='Preview updated.',null,{timeout:90000});
 await dialog.screenshot({path:'test-results/blueprint-coplanar-settings.png'});
 await dialog.getByRole('button',{name:'Apply blueprint',exact:true}).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('avorion-viewer.image-export-settings.v1')).byType.blueprint);
 assert.equal(saved.blueprintStyle,'coplanar');assert.equal(saved.blueprintCoplanarAngle,3);assert.equal(saved.blueprintCoplanarGap,.001);
 await page.getByRole('button',{name:'Customize blueprint...',exact:true}).click();
 assert.equal(await angle.inputValue(),'3');assert.equal(await gap.inputValue(),'0.001');
 await dialog.getByRole('button',{name:'Restore Coplanar angle tolerance (degrees) to default',exact:true}).click();assert.equal(await angle.inputValue(),'1');
 await dialog.getByLabel('Model appearance',{exact:true}).selectOption('lines');assert.equal(await gap.isVisible(),false);
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.evaluate(()=>proof.dispose());
 assert.deepEqual(errors,[]);console.log('PASS coplanar GPU output, hidden opening, multi-view, tiling, live settings and persistence');
}finally{await browser.close();}
