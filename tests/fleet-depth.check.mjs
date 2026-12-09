import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:800,height:650}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);
 const three=await readFile('src/vendor/three.module.js','utf8');await page.route('**/src/vendor/three.module.js',r=>r.fulfill({contentType:'application/javascript',body:three.replace('this.render = function ( scene, camera ) {','this.render = function ( scene, camera ) { window.fleetDepthProbe?.(this,scene,camera);')}));
 await page.route('http://127.0.0.1:5173/depth-proof',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}.viewport{width:800px;height:650px}canvas{width:100%;height:100%}</style><div class="viewport"><canvas></canvas><div class="navigation"></div><div class="viewport-meta"><div class="view-label"></div><div></div></div><span data-render-status></span></div>'}));await page.goto('http://127.0.0.1:5173/depth-proof');
 const result=await page.evaluate(async()=>{
  const THREE=await import('/src/vendor/three.module.js'),{parseAvorionXml}=await import('/src/block-model.js'),{fleetAsset}=await import('/src/fleet/core.js'),{fleet,openFleetScene}=await import('/src/fleet/state.js'),{mountFleetViewport}=await import('/src/fleet/viewport.js'),{area}=await import('/src/layout.js'),{frameBounds}=await import('/src/navigation.js'),{ensureViewportOptions}=await import('/src/viewport-options.js'),{FACTORY_PREFERENCES}=await import('/src/preferences.js');
  const model=parseAvorionXml(await(await fetch('/docs/site/examples/tachi.xml')).text(),'Tachi.xml'),asset=fleetAsset(model),node=area();ensureViewportOptions(node.view);
  node.view.display.background='WORLD';node.view.display.showOverlays=false;node.view.display.showGizmo=false;node.view.grid=false;
  const view=node.view.fleetCamera={yaw:.7,pitch:.5,roll:0,zoom:1,panX:0,panY:0,target:[0,0,0],projection:'perspective',fleetFramed:true,display:node.view.display};
  const points=[];for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5])points.push([x*asset.size[0],y*asset.size[1],z*asset.size[2]]);frameBounds(view,points,800,650);view.zoom*=2.5;
  await openFleetScene({name:'Depth proof',sources:[asset],settings:{layout:'linear',count:2,columns:1,gap:0,spacing:'centers',horizontal:'center',vertical:'center'},instances:[{id:'ship',assetId:asset.id,slot:0,offset:[0,0,0],rotation:[0,0,0]},{id:'far-depth-bounds',assetId:asset.id,slot:1,offset:[0,1000000,0],rotation:[0,0,0],hidden:true}]});
  let near=null,skyReady=false,logarithmic=false,range;
  window.fleetDepthProbe=function(renderer,scene,camera){
   if(scene.children.some(o=>o.type==='Box3Helper')){
    logarithmic=renderer.capabilities.logarithmicDepthBuffer;skyReady=!!scene.background?.isCubeTexture;range=[camera.near,camera.far];
    if(near!==null){camera.near=near;camera.far=1000000;camera.updateProjectionMatrix();camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();}
   }
  };
  const controller=mountFleetViewport(document.querySelector('.viewport'),node,{preferences:()=>({...FACTORY_PREFERENCES,pixelRatio:1,worldEnabled:true,worldResolution:128}),changed(){}});
  const tick=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const started=performance.now();while(!skyReady){if(performance.now()-started>30000)throw Error('World background did not load: '+document.querySelector('[data-render-status]').textContent+' range '+JSON.stringify(range));controller.draw();await tick();}
  const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),shots=[];const report={range};
  for(const background of ['WORLD','THEME']){
   node.view.display.background=background;
   for(const clip of [1,.001]){near=clip;controller.draw();await tick();shots.push({background,clip,bytes:ctx.getImageData(0,0,800,650).data,url:canvas.toDataURL()});}
  }
  report.logarithmic=logarithmic;report.differences=[];
  for(let n=0;n<4;n+=2){const a=shots[n].bytes,b=shots[n+1].bytes;let different=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>30)different++;report.differences.push({background:shots[n].background,fraction:different/(800*650)});}
  // Orange hull paint identifies model pixels independently of either background.
  let painted=0,paintChanged=0;const world=shots[1].bytes,plain=shots[3].bytes;
  const paint=i=>plain[i]>60&&plain[i]>plain[i+1]*1.4&&plain[i+1]>plain[i+2]*1.2;
  // Exclude silhouette antialiasing, which correctly blends with the sky.
  for(let y=2;y<648;y++)for(let x=2;x<798;x++){
   const i=(y*800+x)*4;let interior=true;
   for(let dy=-2;dy<=2&&interior;dy++)for(let dx=-2;dx<=2;dx++)if(!paint(i+(dy*800+dx)*4)){interior=false;break;}
   if(interior){painted++;if(Math.abs(world[i]-plain[i])+Math.abs(world[i+1]-plain[i+1])+Math.abs(world[i+2]-plain[i+2])>3)paintChanged++;}
  }
  report.painted=painted;report.paintChanged=paintChanged;
  report.world=shots[1].url;controller.dispose();delete window.fleetDepthProbe;return report;
 });
 await mkdir('test-results',{recursive:true});await writeFile('test-results/fleet-depth-world.png',Buffer.from(result.world.split(',')[1],'base64'));delete result.world;console.log(result);
 assert.equal(result.logarithmic,true,'Fleet must enable the same perspective depth precision used by the regular viewport.');
 for(const row of result.differences)assert.ok(row.fraction<.005,`${row.background}: near-plane precision changed ${(row.fraction*100).toFixed(2)}% of pixels`);
 assert.ok(result.painted>1000,'The comparison must contain visible model surfaces.');assert.ok(result.paintChanged/result.painted<.001,'World background must preserve opaque hull surface colors.');
 assert.deepEqual(errors,[]);console.log('Fleet perspective depth stays accurate with World and plain backgrounds.');
}finally{await browser.close();}
