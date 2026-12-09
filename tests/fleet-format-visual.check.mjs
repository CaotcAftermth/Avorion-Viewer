import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[],variant=process.env.FLEET_VISUAL_VARIANT||'instanced',skipFleet=!!process.env.FLEET_VISUAL_NO_FLEET,suffix=(variant==='instanced'?'':'-'+variant)+(skipFleet?'-accuracy':'');
try{
 const page=await browser.newPage({viewport:{width:1600,height:740}});page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await serveWorkspace(page);
 await page.route('http://127.0.0.1:5173/format-proof',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#191d23;color:#ddd;font:14px sans-serif"><div id="label"></div><canvas id="before" width="800" height="650"></canvas><canvas id="after" width="800" height="650"></canvas></body>'}));await page.goto('http://127.0.0.1:5173/format-proof');
 const reports=[];
 for(const fixture of ['dense','details','tachi']){
  const report=await page.evaluate(async ({fixture,variant,skipFleet})=>{
   const THREE=await import('/src/vendor/three.module.js'),{makeBlock,makeModel,parseAvorionXml,BLOCK_DEFINITIONS}=await import('/src/block-model.js'),{buildTexturedModel}=await import('/src/avorion/lib/geometry/texturedModel.js'),{defaultOrientationProfile}=await import('/src/avorion/lib/avorion/orientation.js'),{DEFAULT_GAME_SHADER}=await import('/src/avorion/types/index.js'),{surfaceBatches}=await import('/tests/fleet-surface-prototype.js'),{textureLibrary}=await import('/src/avorion/lib/textures/textureLibrary.js'),{resolveTextureNames}=await import('/src/avorion/lib/textures/shadingMap.js'),{configureDepth}=await import('/src/game-renderer.js');
   const checker=document.createElement('canvas');checker.width=32;checker.height=32;const c=checker.getContext('2d');c.fillStyle='#ddd';c.fillRect(0,0,32,32);c.fillStyle='#484848';c.fillRect(0,0,16,16);c.fillRect(16,16,16,16);const image=c.getImageData(0,0,32,32),name=resolveTextureNames(2,0).albedo;if(name){textureLibrary.images.set(name,image);textureLibrary.previewImages.set(name,image);}
   let source;
   if(fixture==='tachi')source=parseAvorionXml(await(await fetch('/docs/site/examples/tachi.xml')).text(),'Tachi.xml');
   else if(fixture==='dense')source=makeModel(Array.from({length:20000},(_,i)=>makeBlock({id:'b'+i,position:{x:(i%20)*2,y:(Math.floor(i/20)%10)*2,z:Math.floor(i/200)*2},color:i%2?'ff627d9e':'ffbda278',secondaryColor:i%3?'80112233':undefined})),'Dense 20k');
   else{
    const glass=BLOCK_DEFINITIONS.find(b=>/glass/i.test(b.displayName)).typeIndex,hologram=BLOCK_DEFINITIONS.find(b=>/hologram/i.test(b.displayName)).typeIndex;
    const blocks=[makeBlock({id:'hangar',typeIndex:10,size:{x:5,y:5,z:5}}),makeBlock({id:'glass',typeIndex:glass,position:{x:0,y:0,z:3},size:{x:3,y:3,z:.1}}),makeBlock({id:'behind-window',position:{x:0,y:0,z:-4},size:{x:2,y:2,z:2},color:'ffef6677'}),makeBlock({id:'holo',typeIndex:hologram,position:{x:4,y:1,z:1},color:'8044ccff'}),makeBlock({id:'wedge',typeIndex:100,position:{x:0,y:5,z:0}}),makeBlock({id:'partial-contact',position:{x:1,y:7,z:0}}),makeBlock({id:'gap-a',position:{x:-4,y:0,z:0}}),makeBlock({id:'gap-b',position:{x:-4,y:0,z:2.0005}})];source=makeModel(blocks,'Openings, paint and transparency');
   }
   const params={...DEFAULT_GAME_SHADER,displayOnly:true,simplified:true,canonicalBoxes:true,canonicalWedges:true,canonicalEndpointBoxes:true,canonicalDiscrete:true,shipName:source.fileName},profile=defaultOrientationProfile(),started=performance.now(),original=buildTexturedModel(source,profile,params),buildMs=performance.now()-started;
   const batches=original.group.children.filter(m=>m.userData.textured).map(m=>{const g=m.geometry;if(!g.boundingBox)g.computeBoundingBox();return {attributes:Object.fromEntries(Object.entries(g.attributes).map(([name,a])=>[name,{array:a.array,size:a.itemSize,instanced:!!a.isInstancedBufferAttribute}])),canonicalLayout:g.userData.canonicalLayout,index:g.index?.array,count:g.instanceCount,instanced:!!m.userData.instanced,isT:m.material.transparent,doubleSided:!m.material.userData.hardwareCull,ranges:[],min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()};});
   const trimStart=performance.now();let candidate,trimmed;
   if(variant==='merged'){
    const {buildFleetMergedProxy}=await import('/tests/fleet-merged-proxy.js');candidate=buildFleetMergedProxy(source,profile,params);
    trimmed=candidate.group.children.filter(m=>m.userData.textured).map(m=>{const g=m.geometry;return {attributes:Object.fromEntries(Object.entries(g.attributes).map(([name,a])=>[name,{array:a.array,size:a.itemSize,instanced:!!a.isInstancedBufferAttribute}])),index:g.index?.array,instanced:!!m.userData.instanced,count:g.instanceCount};});
   }else{
    trimmed=surfaceBatches(batches);const palette=[...new Map(source.blocks.map(b=>[b.typeIndex+'|'+b.materialIndex,{typeIndex:b.typeIndex,materialIndex:b.materialIndex}])).values()];candidate=buildTexturedModel({fileName:source.fileName,blocks:palette,bounds:source.bounds},profile,{...params,prepared:trimmed});
   }
   const trimMs=performance.now()-trimStart,hydrateMs=null;
   const stats=b=>({triangles:b.reduce((n,b)=>n+(b.index?.length||b.attributes.position.array.length/3)/3*(b.instanced?b.count:1),0),bytes:b.reduce((n,b)=>n+(b.index?.byteLength||0)+Object.values(b.attributes).reduce((s,a)=>s+a.array.byteLength,0),0),batches:b.length});
   const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(800,650,false);renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.setClearColor(new THREE.Color().setRGB(.098,.114,.137));
   const world=new THREE.Scene();world.add(original.group,candidate.group);for(const m of [...original.materials,...candidate.materials])configureDepth(m,true,{value:0});
   const box=new THREE.Box3().setFromObject(original.group),center=box.getCenter(new THREE.Vector3()),radius=box.getBoundingSphere(new THREE.Sphere()).radius,camera=new THREE.PerspectiveCamera(35,800/650,radius*.05,radius*15),distance=radius/Math.sin(THREE.MathUtils.degToRad(35/2))*1.1,diffs=[];
   function render(model,other,canvas){model.group.visible=true;other.group.visible=false;model.prepare(camera);renderer.render(world,camera);const ctx=canvas.getContext('2d');ctx.drawImage(renderer.domElement,0,0);return ctx.getImageData(0,0,800,650).data;}
   const before=document.querySelector('#before'),after=document.querySelector('#after');
   for(let i=0;i<8;i++){
    const direction=new THREE.Vector3(Math.sin(i*Math.PI/4),i%2?.45:.1,Math.cos(i*Math.PI/4)).normalize();camera.position.copy(center).addScaledVector(direction,distance);camera.lookAt(center);camera.updateMatrixWorld();
    const a=render(original,candidate,before),b=render(candidate,original,after);let pixels=0,max=0,total=0,silhouetteMismatch=0;const background=[25,29,35];
    for(let j=0;j<a.length;j+=4){let diff=0,visibleA=0,visibleB=0;for(let k=0;k<3;k++){const d=Math.abs(a[j+k]-b[j+k]);diff=Math.max(diff,d);total+=d;visibleA=Math.max(visibleA,Math.abs(a[j+k]-background[k]));visibleB=Math.max(visibleB,Math.abs(b[j+k]-background[k]));}if((visibleA>2)!==(visibleB>2))silhouetteMismatch++;if(diff>2)pixels++;max=Math.max(max,diff);}
    diffs.push({angle:i*45,pixelsOver2:pixels,fraction:pixels/(800*650),silhouetteMismatch,maxChannelDiff:max,meanAbsoluteChannelDiff:total/(800*650*3)});
    if(i===(fixture==='tachi'?2:0))globalThis.cardinalImages=[before.toDataURL(),after.toDataURL()];
   }
   const result={fixture,sourceBlocks:source.blocks.length,buildMs,trimMs,hydrateMs,original:stats(batches),surface:stats(trimmed),views:diffs};
   if(fixture==='tachi'&&!skipFleet){
    const fleetScene=new THREE.Scene(),size=box.getSize(new THREE.Vector3()),diagonal=Math.hypot(size.x*5.5,size.z*4.5,size.y),fleetCenter=new THREE.Vector3(),fleetCamera=new THREE.PerspectiveCamera(35,800/650,diagonal*.01,diagonal*10);
    for(const [label,model,canvas] of [['original',original,before],['surface',candidate,after]]){
     fleetScene.clear();for(let i=0;i<20;i++){const clone=model.group.clone(true);clone.visible=true;clone.position.set((i%5-2)*size.x*1.15-center.x,-center.y,(Math.floor(i/5)-1.5)*size.z*1.15-center.z);fleetScene.add(clone);}
     const intervals=[],times=[];let start,last,frames=0;const ctx=canvas.getContext('2d');
     await new Promise(resolve=>{function step(now){
      start??=now;if(last!==undefined)intervals.push(now-last);last=now;if(now-start>4000){resolve();return;}
      const angle=frames*.002;fleetCamera.position.copy(fleetCenter).add(new THREE.Vector3(Math.sin(.8+angle),.7,Math.cos(.8+angle)).normalize().multiplyScalar(diagonal*1.5));fleetCamera.lookAt(fleetCenter);fleetCamera.updateMatrixWorld();
      const t=performance.now();renderer.render(fleetScene,fleetCamera);ctx.drawImage(renderer.domElement,0,0);times.push(performance.now()-t);frames++;requestAnimationFrame(step);
     }requestAnimationFrame(step);});
     intervals.sort((a,b)=>a-b);times.sort((a,b)=>a-b);result[label+'Fleet20']={frames,fps:frames/((last-start)/1000),medianFrameMs:intervals[Math.floor(intervals.length*.5)],p95FrameMs:intervals[Math.floor(intervals.length*.95)],medianRenderAndCopyMs:times[Math.floor(times.length*.5)],drawCalls:renderer.info.render.calls};
    }
   }
   document.querySelector('#label').textContent=fixture+' — original (left), cached surface prototype (right)';original.dispose();candidate.dispose();renderer.dispose();return result;
  },{fixture,variant,skipFleet});
  reports.push(report);console.log(JSON.stringify(report));await mkdir('test-results',{recursive:true});await page.screenshot({path:`test-results/fleet-format-${fixture}${suffix}.png`});
  if(skipFleet){await page.evaluate(async()=>{for(const [i,id] of ['before','after'].entries()){const image=new Image();image.src=cardinalImages[i];await image.decode();document.getElementById(id).getContext('2d').drawImage(image,0,0);}});await page.screenshot({path:`test-results/fleet-format-${fixture}${suffix}-cardinal.png`});}
 }
 assert.deepEqual(errors,[]);await writeFile(`test-results/fleet-format-visual${suffix}.json`,JSON.stringify({method:`Installed Chrome; candidate ${variant}; identical camera, shader, checker texture and paint data, eight viewpoints per fixture. Investigation prototype, not production-approved. Includes real Tachi hull plus synthetic 20k dense hull and openings/glass/hologram/gap fixture.`,reports},null,2));
}finally{await browser.close();}
