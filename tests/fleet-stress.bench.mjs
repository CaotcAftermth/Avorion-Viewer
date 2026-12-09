import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {serveWorkspace} from './local-route.mjs';

const run=promisify(execFile),ships=20,blocksPerShip=20000,reports=[],graphics=process.env.FLEET_BENCH_GRAPHICS||'software';
const suffix=graphics==='software'?'':'-'+graphics,scenarios=process.env.FLEET_BENCH_SCENARIO?[process.env.FLEET_BENCH_SCENARIO]:['shared','distinct'];
await mkdir('test-results',{recursive:true});
for(const scenario of scenarios){
 const browser=await chromium.launch({headless:true,channel:process.env.FLEET_BENCH_CHANNEL||undefined,args:graphics==='software'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]}),errors=[],memory=[];
 let page,sampling=true,sampler;
 const report={scenario,requestedGraphics:graphics,ships,blocksPerShip,totalPlacedBlocks:ships*blocksPerShip,viewport:[1600,1000],deviceScaleFactor:1,status:'running'};reports.push(report);
 try{
  const browserCDP=await browser.newBrowserCDPSession(),info=await browserCDP.send('SystemInfo.getInfo');report.gpu=info.gpu.devices;console.log('Graphics:',JSON.stringify(report.gpu));
  if(graphics!=='software'&&report.gpu.every(g=>/SwiftShader/i.test(g.deviceString))){report.status='unavailable';report.failure='The default browser backend also selected software rendering.';continue;}
  const rss=async()=>{try{const {processInfo}=await browserCDP.send('SystemInfo.getProcessInfo'),ids=processInfo.map(p=>Number(p.id)).filter(Number.isFinite);const {stdout}=await run('powershell.exe',['-NoProfile','-Command',`Get-Process -Id ${ids.join(',')} -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum | Select-Object -ExpandProperty Sum`],{windowsHide:true,timeout:10000});const value=Number(stdout.trim())/1048576;if(value)memory.push(value);}catch{}};
  sampler=(async()=>{while(sampling){await rss();if(sampling)await new Promise(r=>setTimeout(r,1000));}})();
  page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(e.stack));page.on('crash',()=>errors.push('Browser page crashed'));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.text().startsWith('FLEET_BENCH '))console.log(scenario,m.text().slice(12));});
  await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
  const seeded=await page.evaluate(async()=>{
   const {defaults,area,split}=await import('/src/layout.js'),{openSessionStore,snapshotModel}=await import('/src/session-persistence.js'),{makeBlock,makeModel}=await import('/src/block-model.js');
   const state=defaults(),v=area(),assets=area('assets');v.view.interactionMode='fleet';assets.assetKind='fleet';state.workspaces[0].root=split('x',.84,split('y',.8,v,assets),area('outliner'));
   await openSessionStore().put('model',snapshotModel({loaded:true,model:makeModel([makeBlock()],'Benchmark source')}));return state;
  });
  await page.addInitScript(state=>localStorage.setItem('avorion-viewer.window-system.v1',JSON.stringify(state)),seeded);await page.reload();await page.getByRole('button',{name:'Add Fleet asset',exact:true}).waitFor();
  const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
  report.baselineBrowserWorkingSetMiB=memory.at(-1);
  report.preparation=await page.evaluate(async({scenario,ships,blocksPerShip})=>{
   const {makeBlock,makeModel}=await import('/src/block-model.js'),{fleetAsset}=await import('/src/fleet/core.js'),{loadFleet,addFleetAsset,changeFleet,placeFleet,fleetSaved,fleet}=await import('/src/fleet/state.js');
   await loadFleet();globalThis.benchLongTasks=[];try{new PerformanceObserver(list=>benchLongTasks.push(...list.getEntries().map(e=>({start:e.startTime,ms:e.duration})))).observe({type:'longtask',buffered:false});}catch{}
   const started=performance.now(),assets=[],assetTimes=[],placements=[];
   for(let n=0;n<(scenario==='shared'?1:ships);n++){
    const start=performance.now(),blocks=Array.from({length:blocksPerShip},(_,i)=>{
     const row=Math.floor(i/200),taper=.65+.35*Math.sin((row+.5)/100*Math.PI),kind=(i+n)%10;
     return makeBlock({id:'b'+i,typeIndex:kind===0?123:kind===1?124:2,materialIndex:i%97===0?3:0,position:{x:((i%20)-9.5)*2*taper,y:(Math.floor(i/20)%10-4.5)*2,z:(row-49.5)*2},size:{x:2*taper,y:2,z:2},color:'ff'+[0x64788f,0x99a0aa,0x34485f,0xd6b767][(i+n)%4].toString(16).padStart(6,'0')});
    });
    assets.push(await addFleetAsset(fleetAsset(makeModel(blocks,'20k stress ship '+n))));assetTimes.push(performance.now()-start);console.log('FLEET_BENCH imported '+(n+1));
    await new Promise(r=>setTimeout(r,0));
   }
   const imported=performance.now();changeFleet(f=>{f.settings={...f.settings,layout:'grid',count:ships,columns:5,gap:25};});
   for(let slot=0;slot<ships;slot++){
    const start=performance.now();assertPlacement(placeFleet(assets[scenario==='shared'?0:slot],slot));await fleetSaved();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));placements.push(performance.now()-start);console.log('FLEET_BENCH placed '+(slot+1)+' / '+ships+' in '+Math.round(placements.at(-1))+' ms');
   }
   function assertPlacement(ok){if(!ok)throw Error('Fleet placement rejected');}
   if(fleet.error)throw Error(fleet.error);
   return {fixtureAndLibraryMs:imported-started,placementAndInitialRenderingMs:performance.now()-imported,totalMs:performance.now()-started,assetTimesMs:assetTimes,placementTimesMs:placements,recordBytes:assets.reduce((sum,a)=>sum+a.records.byteLength,0)};
  },{scenario,ships,blocksPerShip});
  console.log('Preparation:',JSON.stringify(report.preparation));const fullFrameStarted=Date.now();
  await page.getByRole('button',{name:'Frame fleet',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot.occupied').length===20);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  report.frameAllAndRenderMs=Date.now()-fullFrameStarted;console.log('Full fleet frame:',report.frameAllAndRenderMs,'ms');
  assert.doesNotMatch(await page.locator('.fleet-status').textContent(),/failed|could not/i);
  const rect=await page.getByLabel('3D Fleet viewport',{exact:true}).boundingBox();await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);await page.mouse.down({button:'middle'});
  report.orbit=await page.evaluate(async()=>{
   const canvas=document.querySelector('.fleet-viewport canvas'),rect=canvas.getBoundingClientRect(),intervals=[];let start,last,count=0,draws=0;
   const observer=new MutationObserver(records=>{draws+=records.filter(r=>r.attributeName==='width').length;});observer.observe(canvas,{attributes:true,attributeFilter:['width']});
   await new Promise(resolve=>{function step(now){start??=now;if(last!==undefined)intervals.push(now-last);last=now;if(now-start>=6000){resolve();return;}canvas.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,pointerType:'mouse',buttons:4,clientX:rect.x+rect.width*.5+Math.sin(count*.04)*110,clientY:rect.y+rect.height*.5+Math.cos(count*.04)*40}));count++;requestAnimationFrame(step);}requestAnimationFrame(step);});
   observer.disconnect();const ordered=[...intervals].sort((a,b)=>a-b),duration=last-start;
   return {durationMs:duration,renderedFrames:draws,renderedFramesPerSecond:draws/(duration/1000),medianFrameIntervalMs:ordered[Math.floor(ordered.length*.5)],p95FrameIntervalMs:ordered[Math.floor(ordered.length*.95)],maxFrameIntervalMs:Math.max(...intervals)};
  });
  console.log('Orbit:',JSON.stringify(report.orbit));
  await page.mouse.up({button:'middle'});await page.getByRole('button',{name:'Frame fleet',exact:true}).click();
  report.longTasks=await page.evaluate(()=>({count:benchLongTasks.length,maxMs:Math.max(0,...benchLongTasks.map(e=>e.ms)),totalMs:benchLongTasks.reduce((sum,e)=>sum+e.ms,0)}));
  const metrics=await cdp.send('Performance.getMetrics');report.jsHeapUsedMiB=metrics.metrics.find(m=>m.name==='JSHeapUsedSize').value/1048576;
  report.rendered=await page.getByLabel('3D Fleet viewport',{exact:true}).evaluate(el=>{const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data,colors=new Set();for(let i=0;i<data.length;i+=64)colors.add(data[i]+','+data[i+1]+','+data[i+2]);return {sampledColors:colors.size,width:el.width,height:el.height};});assert.ok(report.rendered.sampledColors>10);
  await page.screenshot({path:`test-results/fleet-20k-${scenario}${suffix}.png`});
  const reloadStart=Date.now();await page.reload();await page.waitForFunction(()=>document.querySelectorAll('.fleet-slot.occupied').length===20,{},{timeout:180000});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));report.reloadAndFirstRenderMs=Date.now()-reloadStart;
  assert.doesNotMatch(await page.locator('.fleet-status').textContent(),/failed|could not/i);assert.deepEqual(errors,[]);report.status='passed';
 }catch(error){report.status='failed';report.failure=error.stack;try{report.visibleStatus=await page.locator('.fleet-status').textContent({timeout:2000});}catch{}console.error(scenario,error.message);}
 finally{
  sampling=false;await sampler;report.sampledPeakBrowserWorkingSetMiB=memory.length?Math.max(...memory):null;report.errors=errors;await browser.close();
  await writeFile(`test-results/fleet-20k-benchmark${suffix}.json`,JSON.stringify({method:`Fresh isolated Chromium per scenario; requested graphics: ${graphics} (see actual gpu field); 20 synthetic ships of 20,000 mixed hull/wedge blocks, colors and some material variation; 1600×1000 at DPR 1. Browser working set sums process working sets and can double-count shared pages; sampled, not GPU VRAM. Six seconds of continuous orbit after placement. Fixture generation/library writes and placement are timed separately; reload builds all saved ships again.`,reports},null,2));
  console.log(JSON.stringify(report,null,2));
 }
}
if(reports.some(r=>r.status!=='passed'))process.exitCode=1;
