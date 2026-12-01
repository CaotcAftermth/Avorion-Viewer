import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {execFileSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const results=[];
 for(const baseline of [true,false]){
  const page=await browser.newPage(),errors=[];page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text());});page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);
  if(baseline)for(const path of ['src/game-renderer.js','src/avorion/lib/geometry/gameShader.js','src/avorion/lib/geometry/loadingPreview.js'])await page.route('**/'+path,r=>r.fulfill({contentType:'application/javascript',body:execFileSync('git',['show','b1c303b0cb1515569b99451fd2a37cd01ba5bd01:'+path],{encoding:'utf8',maxBuffer:4000000})}));
  await page.goto('http://127.0.0.1:5173/?editor=texture-assignments');
  const rows=await page.evaluate(async labels=>{
   const {makeBlock,makeModel}=await import('/src/block-model.js'),{drawGame,textureLibrary,releaseGameModel}=await import('/src/game-renderer.js'),{FACTORY_PREFERENCES}=await import('/src/preferences.js'),{area}=await import('/src/layout.js'),{ensureViewportOptions}=await import('/src/viewport-options.js'),{resolveTextureNames}=await import('/src/avorion/lib/textures/shadingMap.js');
   const canvas=document.createElement('canvas');canvas.width=canvas.height=192;const ctx=canvas.getContext('2d',{willReadFrequently:true}),rows=[];
   const view={...area().view,yaw:.5,pitch:.3,zoom:.055,projection:'orthographic',grid:false,target:[0,0,0],panX:0,panY:0,imageTime:0};Object.assign(ensureViewportOptions(view),{shading:'RENDERED',background:'VIEWPORT',backgroundColor:'#000000',showOverlays:false,objectOutline:true,shadows:false,dof:false});
   for(const [label,type] of [['paint',100],['glow',150],['hologram',190],['rich',510],['super-rich',520],['rift',550],['glow-stone',560],['engine',3],['thruster',13],['generator',52],['windows',6]]){
    if(labels.length&&!labels.includes(label))continue;releaseGameModel();textureLibrary.clear();const maps=resolveTextureNames(type,0),files=[];
    for(const [role,name] of Object.entries(maps))if(typeof name==='string'){
     const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d');g.clearRect(0,0,16,16);
     if(role==='albedo'){g.fillStyle=label==='rich'?'#151515':['super-rich','rift','glow-stone'].includes(label)?'#262626':'#ffffff';g.fillRect(0,0,16,16);}
     else if(role==='normal'||role==='normalOverlay'){g.fillStyle='#8080ff';g.fillRect(0,0,16,16);}
     else if(role==='glow'||role==='overlay'){g.fillStyle='white';g.fillRect(5,5,6,6);}
     const blob=await new Promise(r=>c.toBlob(r));files.push(new File([blob],name+'.png',{type:'image/png'}));
    }
    await textureLibrary.loadFiles(files);
    const scene={model:makeModel([makeBlock({typeIndex:type,materialIndex:0,size:label==='engine'?{x:12,y:12,z:6}:{x:40,y:40,z:40},position:{x:0,y:0,z:0},color:'ffff4500'})]),loaded:true,visible:true,selected:false,selectedIds:new Set(),hiddenIds:new Set(),revision:1};
    const p={...FACTORY_PREFERENCES,shaderAmbient:label==='paint'?2:.1,shaderLight:label==='paint'?2:0,shaderSkyAmbient:0,shaderSpecular:0,shaderMinReflection:0,shaderMaxReflection:0,shaderAO:0,shaderSpill:0,shaderGlow:1,shaderThrust:1,shaderEngineState:1,shaderBloomThreshold:.65,shaderExposure:0};
    view.yaw=.5;view.pitch=.3;
    if(['engine','windows'].includes(label)){
     let best=-1,shot=[.5,.3];
     for(const [yaw,pitch] of [[0,0],[Math.PI/2,0],[Math.PI,0],[-Math.PI/2,0],[0,Math.PI/2],[0,-Math.PI/2]]){
      view.yaw=yaw;view.pitch=pitch;
      for(let warm=0;warm<300;warm++){drawGame(ctx,scene,view,192,192,{...p,shaderBloom:0},1);await new Promise(r=>setTimeout(r,20));if(!scene.renderPreparing)break;}
      drawGame(ctx,scene,view,192,192,{...p,shaderBloom:0},1);
      const data=ctx.getImageData(0,0,192,192).data;let light=0;for(let n=0;n<data.length;n+=4)light+=data[n]+data[n+1]+data[n+2];
      if(light>best){best=light;shot=[yaw,pitch];}
     }
     [view.yaw,view.pitch]=shot;
    }
    const images=[];
    for(const bloom of [0,1]){drawGame(ctx,scene,view,192,192,{...p,shaderBloom:bloom},1);for(let warm=0;warm<300;warm++){await new Promise(r=>setTimeout(r,20));drawGame(ctx,scene,view,192,192,{...p,shaderBloom:bloom},1);if(!scene.renderPreparing)break;}if(scene.renderError||scene.renderPreparing)throw Error(scene.renderError||'model not ready');drawGame(ctx,scene,view,192,192,{...p,shaderBloom:bloom},1);images.push(Array.from(ctx.getImageData(0,0,192,192).data));}
    rows.push({label,images});
   }
   releaseGameModel();return rows;
  },(process.env.EMISSION_FAMILIES||'').split(',').filter(Boolean));
  assert.deepEqual(errors,[]);results.push(rows);await page.close();
 }
 const summary=[];
 for(let i=0;i<results[0].length;i++){
  const before=results[0][i],after=results[1][i];let unchanged=0,gain=0,oldGain=0;
  for(let n=0;n<after.images[0].length;n+=4)for(let c=0;c<3;c++){unchanged+=Math.abs(after.images[0][n+c]-before.images[0][n+c]);gain+=Math.max(0,after.images[1][n+c]-after.images[0][n+c]);oldGain+=Math.max(0,before.images[1][n+c]-before.images[0][n+c]);}
  summary.push({label:after.label,baseImageDifference:unchanged,bloomGain:gain,oldBloomGain:oldGain});console.log(summary.at(-1));
  assert.equal(unchanged,0,after.label+' emission/base appearance changed with bloom off');
  if(after.label==='paint'){assert.ok(oldGain>0);assert.equal(gain,0,'ordinary paint still blooms');}
  if(['glow','hologram','super-rich','rift','glow-stone'].includes(after.label)){assert.ok(oldGain>0,after.label+' fixture must have baseline bloom');assert.ok(gain>0,after.label+' lost bloom');}if(['glow','hologram','engine'].includes(after.label))assert.equal(gain,oldGain,after.label+' bloom changed');
 }
 await writeFile('test-results/emission-bloom'+(process.env.EMISSION_FAMILIES?'-'+process.env.EMISSION_FAMILIES.replaceAll(',','-'):'-parity')+'.json',JSON.stringify(summary,null,2));console.log(summary);
}finally{await browser.close();}
