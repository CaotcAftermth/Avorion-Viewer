import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {serveWorkspace} from './local-route.mjs';
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{const page=await browser.newPage();await serveWorkspace(page);await page.route('http://127.0.0.1:5173/multi-types',r=>r.fulfill({body:'<body></body>',contentType:'text/html'}));await page.goto('http://127.0.0.1:5173/multi-types');
const report=await page.evaluate(async text=>{
 const {restoreProject}=await import('/src/project-files.js'),{ensureCoverage}=await import('/src/turrets/coverage-state.js'),{syncCoverage,pickCoverage,clearCoverageFocus}=await import('/src/turrets/coverage-render.js'),{drawTypeLegend,pickCoverageType,coverageTypes,activeCoverageType}=await import('/src/turrets/coverage-types.js'),{filterResult}=await import('/src/turrets/coverage-sampling.js'),THREE=await import('/src/vendor/three.module.js');
 const scene=restoreProject(JSON.parse(text));Object.assign(scene,{loaded:true,showFireCoverage:true,visible:true,revision:0});scene.weaponCoverage={mode:'slice',plane:'top',quality:'low'};const view={},world=new THREE.Scene(),ctx=document.createElement('canvas').getContext('2d');let group;
 const wait=async()=>{for(let i=0;i<1000;i++){group=syncCoverage(world,scene,view,()=>{});const s=ensureCoverage(scene);if(s.error)throw Error(s.status);if(s.final)return s;await new Promise(r=>setTimeout(r,10));}throw Error('Coverage timed out');};let s=await wait();const types=coverageTypes(scene,s.result);
 const click=(row,ctrlKey=false)=>{drawTypeLegend(ctx,scene,view,s.result,800,600);if(!pickCoverageType(scene,view,565,29+row*38,{ctrlKey}))throw Error('Legend click missed');};
 click(0);s=await wait();const first=s.raw;click(1,true);s=await wait();const combined=s.raw,ids=activeCoverageType(scene,s.result).ids;
 if(ids.length!==4||s.result.fieldIds.join(',')!==ids.join(','))throw Error('Wrong combined scope');
 const mesh=group.children.find(o=>o.userData.turretMap),drawn=new Set(mesh.userData.turretMap.filter(Boolean));if(drawn.size!==4||ids.some(id=>!drawn.has(id)))throw Error('Selected rings missing');
 const filtered=filterResult(s.result,ids);for(const x of filtered.samples)if(x.classification==='uncovered'&&x.clear)throw Error('Invalid combined dead-space classification');
 group.updateMatrixWorld(true);const face=mesh.userData.turretMap.findIndex(Boolean),positions=mesh.geometry.getAttribute('position'),point=new THREE.Vector3();for(let v=0;v<3;v++)point.add(new THREE.Vector3().fromBufferAttribute(positions,face*3+v));point.divideScalar(3);
 const hit=pickCoverage(new THREE.Raycaster(point.clone().add(new THREE.Vector3(0,100,0)),new THREE.Vector3(0,-1,0)),scene);if(!hit?.turretId)throw Error('Combined ring could not be picked');scene.coverageInspection=hit;s=await wait();const requests=s.requests;clearCoverageFocus(scene);s=await wait();if(s.raw!==combined||s.requests!==requests||activeCoverageType(scene,s.result).ids.length!==4)throw Error('Combined selection not restored from cache');
 click(1,true);s=await wait();if(s.raw!==first||s.requests!==requests)throw Error('Single type did not reuse cache');
 return {selectedRings:drawn.size,combinedDeadSpace:true,restoredCombinedSelection:true,reusedCachedSingleType:true,workers:s.raw.workers};
},await readFile('C:/Users/joshu/Downloads/Tachi.avproject','utf8'));assert.equal(report.selectedRings,4);assert.equal(report.workers,2);console.log(report);
}finally{await browser.close();}
