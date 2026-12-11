import {serveWorkspace} from './local-route.mjs';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await mkdir('test-results/images',{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1400,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/src/');
 await page.addStyleTag({url:'http://127.0.0.1:5173/src/export/export.css'});
 await page.evaluate(async()=>{
  const {openBlueprintDialog}=await import('/src/export/blueprint-dialog.js');
  const {imageDefaults}=await import('/src/export/image-options.js');const {area}=await import('/src/layout.js');
  const o=imageDefaults(area().view,800,600,'blueprint');
  window.dialog=openBlueprintDialog(o,{sourceView:area().view,onApply:v=>window.applied=v,renderPreview:async()=>{const canvas=document.createElement('canvas');canvas.width=800;canvas.height=600;const c=canvas.getContext('2d');c.fillStyle='#10283f';c.fillRect(0,0,800,600);return {canvas};}});
 });
 await page.waitForFunction(()=>document.querySelector('.blueprint-stage canvas')?.hidden===false);
 const d=page.locator('.blueprint-dialog');
 await d.getByText('Annotations',{exact:true}).click();
 await d.getByLabel('View 1 new annotation').fill('Main engine cluster with redundant reactor coolant intake manifold');
 await d.getByRole('button',{name:'Add annotation to View 1'}).click();
 const overlay=d.locator('.blueprint-annotations');
 // drag text far right: must stay on screen
 const t=overlay.getByRole('button',{name:'Move annotation 1 in view 1'});let b=await t.boundingBox();
 await page.mouse.move(b.x+5,b.y+5);await page.mouse.down();await page.mouse.move(b.x+600,b.y+20,{steps:5});await page.mouse.up();
 const stage=await d.locator('.blueprint-stage').boundingBox();b=await t.boundingBox();
 assert.ok(b.x+b.width<=stage.x+stage.width+1,'text stays on sheet');assert.ok(await overlay.locator('tspan').count()>1,'long text wraps');
 // add joint by dragging leader
 const leader=overlay.locator('.blueprint-leader-hit');const pts=(await leader.getAttribute('points')).split(' ').map(p=>p.split(',').map(Number));
 const r=await d.locator('.blueprint-stage').boundingBox(),sx=r.width/800,sy=r.height/600;
 const mx=(pts[0][0]+pts[1][0])/2*sx+r.x,my=(pts[0][1]+pts[1][1])/2*sy+r.y;
 await page.mouse.move(mx,my);await page.mouse.down();await page.mouse.move(mx-150,my+40,{steps:5});await page.mouse.up();
 assert.equal(await overlay.locator('[data-annotation=joint]').count(),1);
 await d.getByRole('button',{name:'Add leader joint in View 1'}).click();assert.equal(await overlay.locator('[data-annotation=joint]').count(),2);
 // extra leader: ring + stub move together, then the free end snaps onto the main leader
 await d.getByRole('button',{name:'Add leader line in View 1',exact:true}).click();
 const ring2=overlay.getByRole('button',{name:'Move leader 2 reference point',exact:true}),tail2=overlay.getByRole('button',{name:'Move leader 2 free end',exact:true});
 const tailBefore=Number(await tail2.getAttribute('cx')),rb=await ring2.boundingBox();
 await page.mouse.move(rb.x+rb.width/2,rb.y+rb.height/2);await page.mouse.down();await page.mouse.move(rb.x+rb.width/2-60,rb.y+rb.height/2+80,{steps:4});await page.mouse.up();
 assert.ok(Number(await tail2.getAttribute('cx'))<tailBefore-20,'stub moves with its reference ring');
 const mainStart=(await overlay.locator('.blueprint-leader-hit').first().getAttribute('points')).split(' ')[0].split(',').map(Number);
 const tb=await tail2.boundingBox();await page.mouse.move(tb.x+tb.width/2,tb.y+tb.height/2);await page.mouse.down();
 await page.mouse.move(r.x+mainStart[0]*sx+3,r.y+mainStart[1]*sy+3,{steps:6});assert.equal(await overlay.locator('.blueprint-snap').count(),1);await page.mouse.up();
 assert.equal(await overlay.locator('polygon').count(),2,'one arrow per leader');
 // move reference point away from the centre
 const ring=await overlay.getByRole('button',{name:'Move annotation reference point',exact:true}).boundingBox();await page.mouse.move(ring.x+ring.width/2,ring.y+ring.height/2);await page.mouse.down();await page.mouse.move(r.x+r.width*.8,r.y+r.height*.85,{steps:4});await page.mouse.up();
 // shapes
 await d.getByText('Shapes',{exact:true}).click();
 for(const type of ['circle','triangle','square','pentagon','hexagon','octagon']){
  await d.getByLabel('View 1 new shape type').selectOption(type);await d.getByRole('button',{name:'Add shape to View 1'}).click();
  await d.locator('.blueprint-shapes [data-shape=body]').last().evaluate(()=>0);
  const i=['circle','triangle','square','pentagon','hexagon','octagon'].indexOf(type);
  const s=await d.locator('.blueprint-shapes [data-shape=body]').nth(i).boundingBox();
  await page.mouse.move(s.x+s.width/2,s.y+s.height/2);await page.mouse.down();await page.mouse.move(r.x+90+i*120,r.y+r.height*.55,{steps:4});await page.mouse.up();
  if(i===3){await d.getByLabel('Fill shape',{exact:true}).check();}
  if(i===5){await d.getByLabel('Border width',{exact:true}).fill('5');await d.getByLabel('Border color',{exact:true}).fill('#ffcc55');}
 }
 const h=await d.locator('[data-shape=size]').boundingBox();await page.mouse.move(h.x+h.width/2,h.y+h.height/2);await page.mouse.down();await page.mouse.move(h.x+30,h.y,{steps:3});await page.mouse.up();
 assert.ok(Number(await d.getByLabel('Shape size',{exact:true}).inputValue())>40,'size handle resizes the shape');
 await overlay.getByRole('button',{name:'Move annotation 1 in view 1'}).click();
 await page.screenshot({path:'test-results/images/blueprint-annotation-shapes.png'});
 // selected shape turns Add into Delete
 await d.getByLabel('View 1 shapes',{exact:true}).selectOption('0');assert.ok(await d.getByRole('button',{name:'Delete shape from View 1',exact:true}).isVisible());
 await d.getByLabel('Corner radius',{exact:true}).evaluate(el=>el.closest('label').hidden).then(hidden=>assert.ok(hidden,'circles have no corner radius'));
 await d.getByLabel('View 1 shapes',{exact:true}).selectOption('2');await d.getByLabel('Corner radius',{exact:true}).fill('12');
 assert.ok((await d.locator('.blueprint-shapes path[data-shape=body]').nth(2).getAttribute('d')).includes(' A '),'square corners are rounded');
 // right-click a shape: rotate interactively, click to keep
 const sq=await d.locator('.blueprint-shapes [data-shape=body]').nth(2).boundingBox(),scx=sq.x+sq.width/2,scy=sq.y+sq.height/2;
 await page.mouse.click(scx+sq.width*.45,scy,{button:'right'});const menu=d.locator('.blueprint-context-menu');
 assert.deepEqual(await menu.getByRole('menuitem').allTextContents(),['Scale','Rotate','Delete shape']);
 await menu.getByRole('menuitem',{name:'Rotate'}).click();await page.mouse.move(scx,scy+sq.height*.45,{steps:4});await page.mouse.click(scx,scy+sq.height*.45);
 const rotated=Number(await d.getByLabel('Shape rotation (degrees)',{exact:true}).inputValue());assert.ok(Math.abs(rotated)>30,'rotate follows the pointer: '+rotated);
 // right-click empty sheet: add annotation there
 await page.mouse.click(r.x+r.width*.3,r.y+r.height*.2,{button:'right'});
 assert.ok((await menu.getByRole('menuitem').allTextContents()).includes('Add annotation'));await menu.getByRole('menuitem',{name:'Add annotation'}).click();
 assert.equal(await overlay.locator('text').count(),2);
 // right-click the joined extra leader: disconnect
 await overlay.getByRole('button',{name:'Move annotation 1 in view 1'}).click();
 const tail=await overlay.getByRole('button',{name:'Move leader 2 free end',exact:true}).boundingBox();
 await page.mouse.click(tail.x+tail.width/2,tail.y+tail.height/2,{button:'right'});
 assert.equal(await menu.getAttribute('aria-label'),'Leader line 2');await menu.getByRole('menuitem',{name:'Disconnect'}).click();
 // projection toggle and shaded-model outline option
 await d.getByRole('button',{name:/^Projection: orthographic/}).click();assert.ok(await d.getByRole('button',{name:/^Projection: perspective/}).isVisible());
 assert.ok(await d.getByLabel('Model outline',{exact:true}).isHidden());await d.getByLabel('Model appearance',{exact:true}).selectOption('shaded');assert.ok(await d.getByLabel('Model outline',{exact:true}).isVisible());
 await d.getByLabel('Model outline',{exact:true}).uncheck();
 await overlay.getByRole('button',{name:'Move annotation 1 in view 1'}).click();await page.screenshot({path:'/tmp/chk/editor3.png'});
 await d.getByRole('button',{name:'Apply blueprint'}).click();
 const applied=await page.evaluate(()=>({...window.applied.blueprintSettings.single,single:window.applied.blueprintSettings.single,outline:window.applied.blueprintOutline}));assert.equal(applied.outline,false);
 assert.equal(applied.annotations[0].joints.length,2);assert.equal(applied.annotations[0].leaders[0].snap,undefined,'disconnected');assert.equal(applied.single.projection,'perspective');assert.equal(applied.shapes.length,6);
 // final render via canvas
 await page.evaluate(async v=>{const {drawBlueprintAnnotations}=await import('/src/export/blueprint-annotations.js');const c=document.createElement('canvas');c.width=1600;c.height=1200;const x=c.getContext('2d');x.fillStyle='#10283f';x.fillRect(0,0,1600,1200);drawBlueprintAnnotations(x,v,1600,1200);const img=document.createElement('img');img.src=c.toDataURL();img.id='out';img.style='position:fixed;inset:0;width:800px;z-index:99';document.body.append(img);await img.decode();},applied);
 await page.locator('#out').screenshot({path:'test-results/images/blueprint-annotation-shapes-export.png'});
 assert.deepEqual(errors,[]);console.log('ok');
}finally{await browser.close();}
