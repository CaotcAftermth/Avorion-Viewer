import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {readFile,writeFile} from 'node:fs/promises';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import assert from 'node:assert/strict';
import {serveWorkspace} from './local-route.mjs';
const run=promisify(execFile),project=await readFile(process.env.COVERAGE_BENCH_PROJECT||'C:/Users/joshu/Downloads/Tagawa Rose Test Project (1).avproject','utf8'),reports=[];let reference;
for(const count of [1,2]){
 const browser=await chromium.launch({headless:true,channel:'msedge'});try{
 const cdp=await browser.newBrowserCDPSession();const rss=async()=>{const {processInfo}=await cdp.send('SystemInfo.getProcessInfo');const ids=processInfo.map(p=>Number(p.id)).filter(Number.isFinite);const {stdout}=await run('powershell.exe',['-NoProfile','-Command',`Get-Process -Id ${ids.join(',')} -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum | Select-Object -ExpandProperty Sum`],{windowsHide:true});return Number(stdout.trim())/1048576;};
 const page=await browser.newPage();await serveWorkspace(page);await page.route('http://127.0.0.1:5173/bench',r=>r.fulfill({body:'<body></body>',contentType:'text/html'}));await page.goto('http://127.0.0.1:5173/bench');
 await page.evaluate(async text=>{const {restoreProject}=await import('/src/project-files.js'),{sceneSockets}=await import('/src/turrets/sockets.js');const s=restoreProject(JSON.parse(text));globalThis.input={blocks:s.model.blocks.map(({el,itemEl,...b})=>b),mounts:s.model.turretMounts,sockets:sceneSockets(s),rules:s.weaponCoverage||{}};},project);
 const baselineMiB=await rss();
 const startup=await page.evaluate(async count=>{
 const source=`import {createCoverageEngine} from 'http://127.0.0.1:5173/src/turrets/coverage-engine.js';import {signature} from 'http://127.0.0.1:5173/src/turrets/coverage-polar.js';let engine;self.onmessage=({data})=>{if(data.input){engine=createCoverageEngine(data.input);self.postMessage({center:engine.center,extent:engine.minimumRadius*1.5});}else self.postMessage(data.points.map(p=>signature(engine.evaluate(p))));};`;
 const url=URL.createObjectURL(new Blob([source],{type:'application/javascript'}));globalThis.pool=[];const start=performance.now();const ready=await Promise.all(Array.from({length:count},()=>new Promise((resolve,reject)=>{const w=new Worker(url,{type:'module'});pool.push(w);w.onerror=e=>reject(Error(e.message));w.onmessage=e=>resolve(e.data);w.postMessage({input});})));URL.revokeObjectURL(url);
 const {center,extent}=ready[0];globalThis.points=[];for(const axes of [[0,2,1],[0,1,2],[2,1,0]])for(let i=0;i<512;i++){const p=[...center],a=i*2*Math.PI/512,r=extent*(.15+.85*(i%16)/15);p[axes[0]]+=Math.cos(a)*r;p[axes[1]]+=Math.sin(a)*r;points.push(p);}
 globalThis.dispatch=async targets=>{const chunks=pool.map((_,i)=>targets.slice(Math.floor(targets.length*i/pool.length),Math.floor(targets.length*(i+1)/pool.length)));const outputs=await Promise.all(pool.map((w,i)=>new Promise((resolve,reject)=>{w.onmessage=e=>resolve(e.data);w.onerror=e=>reject(Error(e.message));w.postMessage({points:chunks[i]});})));return outputs.flat();};return {startupMs:performance.now()-start,targets:points.length};
 },count);
 const readyMiB=await rss();await page.evaluate(()=>dispatch(points.slice(0,128)));const rounds=[],memory=[baselineMiB,readyMiB];let output;
 for(let i=0;i<3;i++){
 let pending=true;const job=page.evaluate(async()=>{const start=performance.now(),values=await dispatch(points);return {ms:performance.now()-start,values};}).finally(()=>pending=false);
 while(pending){memory.push(await rss());if(pending)await new Promise(r=>setTimeout(r,500));}
 const result=await job;rounds.push(result.ms);output=result.values;if(reference)assert.deepEqual(output,reference);else reference=output;console.log('Workers',count,'round',i+1,'ms',result.ms.toFixed(1));
 }
 reports.push({workers:count,...startup,roundsMs:rounds,medianMs:[...rounds].sort((a,b)=>a-b)[1],baselineMiB,readyMiB,sampledPeakBrowserWorkingSetMiB:Math.max(...memory),resultsIdentical:true});
 }finally{await browser.close();}
}
const report={project:'Tagawa Rose Test Project (1).avproject',method:'Fresh Edge browser per configuration; same 1536 finite targets across three cardinal planes; all 24 turrets and all obstruction geometry per worker; 128-target warmup; three rounds. Working set sums browser process memory and can double-count shared pages; sampled, not a precise heap peak.',configurations:reports,speedup:reports[0].medianMs/reports[1].medianMs};await writeFile('test-results/two-worker-benchmark.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
