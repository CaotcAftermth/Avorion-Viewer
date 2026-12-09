import {chromium} from 'playwright';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {serveWorkspace} from './local-route.mjs';

const variants=(process.env.FLEET_RENDER_VARIANTS||'original,merged').split(','),reports=[],ships=24,blocksPerShip=20000;
await mkdir('test-results',{recursive:true});
for(const variant of variants){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-frame-rate-limit']}),errors=[];
 try{
  const browserCDP=await browser.newBrowserCDPSession(),gpu=(await browserCDP.send('SystemInfo.getInfo')).gpu.devices;
  const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await serveWorkspace(page);
  let source=await readFile('src/fleet/viewport.js','utf8');
  if(variant==='original'){
   source="import {buildTexturedModel} from '/src/avorion/lib/geometry/texturedModel.js';\nimport {assetModel} from '/src/fleet/core.js';\n"+source;
   const before='const model=buildFleetRender(asset,defaultOrientationProfile(),';assert.ok(source.includes(before));source=source.replace(before,'const model=buildTexturedModel(assetModel(asset),defaultOrientationProfile(),');
   source=source.replace('displayOnly:true,simplified:true});','displayOnly:true,simplified:true,canonicalBoxes:true,canonicalWedges:true,canonicalEndpointBoxes:true,canonicalDiscrete:true});');
  }
  const marker='renderer.render(world,camera);ctx.drawImage(renderer.domElement,0,0,width,height);';assert.ok(source.includes(marker));
  source="globalThis.__fleetRenderProbe={recording:false,frames:[],gpu:[],pending:[],assets:[]};\n"+source;
  source=source.replace('item={model,asset};cache.set(asset.id,item);',`item={model,asset};cache.set(asset.id,item);
   const meshes=model.group.children.filter(m=>m.userData.textured);globalThis.__fleetRenderProbe.assets.push({id:asset.id,triangles:meshes.reduce((n,m)=>n+(m.geometry.index?.count||m.geometry.attributes.position.count)/3*(m.userData.instanced?m.geometry.instanceCount:1),0),bytes:meshes.reduce((n,m)=>n+(m.geometry.index?.array.byteLength||0)+Object.values(m.geometry.attributes).reduce((s,a)=>s+a.array.byteLength,0),0),batches:meshes.length,proxy:model.proxyInfo});`);
  source=source.replace(marker,`const probe=globalThis.__fleetRenderProbe,gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
   if(ext)for(let i=probe.pending.length-1;i>=0;i--){const q=probe.pending[i];if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){if(!gl.getParameter(ext.GPU_DISJOINT_EXT)&&probe.recording)probe.gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);probe.pending.splice(i,1);}}
   let query;if(ext&&probe.recording&&probe.pending.length<16){query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query);}
   const submitted=performance.now();renderer.render(world,camera);if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);probe.pending.push(query);}ctx.drawImage(renderer.domElement,0,0,width,height);
   if(probe.recording)probe.frames.push({cpuMs:performance.now()-submitted,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});`);
  await page.route('http://127.0.0.1:5173/src/fleet/viewport.js',r=>r.fulfill({contentType:'application/javascript',body:source}));
  await page.route('http://127.0.0.1:5173/render-bench-seed',r=>r.fulfill({contentType:'text/html',body:'<body>Seeding isolated render benchmark</body>'}));await page.goto('http://127.0.0.1:5173/render-bench-seed');
  const state=await page.evaluate(async({ships,blocksPerShip})=>{
   const {defaults,area}=await import('/src/layout.js'),{makeBlock,makeModel}=await import('/src/block-model.js'),{fleetAsset,FLEET_DEFAULTS}=await import('/src/fleet/core.js'),{openSessionStore,snapshotModel}=await import('/src/session-persistence.js');
   const blocks=Array.from({length:blocksPerShip},(_,i)=>{const row=Math.floor(i/200),taper=.65+.35*Math.sin((row+.5)/100*Math.PI),kind=i%10;return makeBlock({id:'b'+i,typeIndex:kind===0?123:kind===1?124:2,materialIndex:i%97===0?3:0,position:{x:((i%20)-9.5)*2*taper,y:(Math.floor(i/20)%10-4.5)*2,z:(row-49.5)*2},size:{x:2*taper,y:2,z:2},color:'ff'+[0x64788f,0x99a0aa,0x34485f,0xd6b767][i%4].toString(16).padStart(6,'0')});});
   const base=fleetAsset(makeModel(blocks,'20k render fixture')),assets=Array.from({length:ships},(_,i)=>({...structuredClone(base),id:'ship-'+i,name:'20k ship '+i})),state=defaults(),view=area();view.view.interactionMode='fleet';state.workspaces[0].root=view;
   const scene={settings:{...FLEET_DEFAULTS,layout:'grid',count:ships,columns:6,gap:25},sourceIds:assets.map(a=>a.id),instances:assets.map((a,slot)=>({id:'instance-'+slot,assetId:a.id,slot,offset:[0,0,0],rotation:[0,0,0]}))};
   await openSessionStore().putMany([...assets.map(a=>['fleet-asset:'+a.id,a]),['fleet-library',assets.map(({id,name})=>({id,name}))],['fleet-scene',scene],['model',snapshotModel({loaded:true,model:makeModel([makeBlock()],'Render benchmark source')})]]);return state;
  },{ships,blocksPerShip});
  await page.addInitScript(state=>localStorage.setItem('avorion-viewer.window-system.v1',JSON.stringify(state)),state);console.log(variant,'loading',ships*blocksPerShip,'source blocks');
  await page.goto('http://127.0.0.1:5173/');await page.waitForFunction(count=>document.querySelectorAll('.fleet-slot.occupied').length===count,ships,{timeout:180000});
  assert.doesNotMatch(await page.locator('.fleet-status').textContent(),/failed|could not/i);assert.deepEqual(errors,[]);
  const rect=await page.getByLabel('3D Fleet viewport',{exact:true}).boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down({button:'middle'});
  const rounds=[];
  for(let round=0;round<2;round++){
   const result=await page.evaluate(async round=>{
    const canvas=document.querySelector('.fleet-viewport canvas'),r=canvas.getBoundingClientRect(),probe=globalThis.__fleetRenderProbe;
    // Fixed warmup path and frame count ensure matching cameras in both variants.
    for(let i=0;i<30;i++)await new Promise(resolve=>requestAnimationFrame(()=>{canvas.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,pointerType:'mouse',buttons:4,clientX:r.x+r.width/2+Math.sin(i/30*Math.PI*2)*120,clientY:r.y+r.height/2+Math.cos(i/30*Math.PI*2)*25}));resolve();}));
    probe.frames=[];probe.gpu=[];probe.recording=true;let start,last;const intervals=[];
    await new Promise(resolve=>{function step(now){start??=now;if(last!==undefined)intervals.push(now-last);last=now;if(now-start>=6000){resolve();return;}const phase=(now-start)/6000*Math.PI*2;canvas.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,pointerType:'mouse',buttons:4,clientX:r.x+r.width/2+Math.sin(phase)*120,clientY:r.y+r.height/2+Math.cos(phase)*25}));requestAnimationFrame(step);}requestAnimationFrame(step);});
    probe.recording=false;const percentile=(values,p)=>{const sorted=[...values].sort((a,b)=>a-b);return sorted.length?sorted[Math.floor((sorted.length-1)*p)]:null;};
    return {round,durationMs:last-start,frames:probe.frames.length,fps:probe.frames.length/((last-start)/1000),medianFrameMs:percentile(intervals,.5),p95FrameMs:percentile(intervals,.95),medianSubmitAndCopyMs:percentile(probe.frames.map(f=>f.cpuMs),.5),medianGpuMs:percentile(probe.gpu,.5),p95GpuMs:percentile(probe.gpu,.95),gpuSamples:probe.gpu.length,drawCalls:percentile(probe.frames.map(f=>f.calls),.5),submittedTriangles:percentile(probe.frames.map(f=>f.triangles),.5)};
   },round);rounds.push(result);console.log(variant,JSON.stringify(result));
  }
  await page.mouse.up({button:'middle'});await page.getByRole('button',{name:'Frame fleet',exact:true}).click();await page.screenshot({path:`test-results/fleet-render-${variant}.png`});
  const assets=await page.evaluate(()=>globalThis.__fleetRenderProbe.assets);assert.equal(assets.length,ships);reports.push({variant,ships,blocksPerShip,totalBlocks:ships*blocksPerShip,gpu,assetTriangles:assets.reduce((n,a)=>n+a.triangles,0),geometryBytes:assets.reduce((n,a)=>n+a.bytes,0),assetBatches:assets.reduce((n,a)=>n+a.batches,0),rounds,errors});
  const previous=await readFile('test-results/fleet-render-comparison.json','utf8').then(JSON.parse).catch(()=>({reports:[]}));
  assert.deepEqual(errors,[]);await writeFile('test-results/fleet-render-comparison.json',JSON.stringify({method:'Full Fleet viewport, 1600×1000 DPR 1, installed Chrome with identical uncapped frame scheduling. 24 distinct 20k-block assets; matching geometry, paint, layout, camera path and shaders. Original block rendering with its original canonical-instancing options is injected for the baseline; merged uses the production implementation. Two six-second orbit rounds after warmup. GPU timer queries measure drawing; CPU timing includes submission and canvas copy. Geometry bytes exclude textures and other overhead.',reports:[...previous.reports.filter(r=>!variants.includes(r.variant)),...reports]},null,2));
 }finally{await browser.close();}
}
