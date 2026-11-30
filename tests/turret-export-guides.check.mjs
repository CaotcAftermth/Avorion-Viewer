import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1400,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/?editor=turret');await page.waitForFunction(()=>window.assetWorkspace);
 await page.evaluate(async()=>{const {demoProject}=await import('/src/turrets/core.js');const a=demoProject().assets[0];a.muzzles=['b2','b3'];a.editorGuides={axes:true,muzzles:true,attachment:true};window.editor=await assetWorkspace.configure(a);editor.studio.settings.effects=false;editor.studio.settings.targetVisible=false;});
 const result=await page.evaluate(async()=>{
  const {exportShowcase}=await import('/src/turrets/showcase-export.js'),{unzipSync}=await import('/src/vendor/fflate.js'),r=editor.studio,before=JSON.stringify(r.asset.editorGuides),options={format:'png',width:320,height:320,fps:30,start:0,duration:1,transparent:true};
  const pixels=async blob=>{const bitmap=await createImageBitmap(blob),c=document.createElement('canvas');c.width=c.height=320;const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();return ctx.getImageData(0,0,320,320).data;};
  const baseline=await pixels((await exportShowcase(r,options)).blob),diffs={};
  for(const key of ['axes','muzzles','attachment']){const out=await exportShowcase(r,{...options,guides:{[key]:true}}),p=await pixels(out.blob);let changed=0;for(let i=0;i<p.length;i+=4)if(p.slice(i,i+4).some((v,j)=>v!==baseline[i+j]))changed++;diffs[key]=changed;if(!out.metadata.guides[key])throw Error('Missing guide metadata');}
  if(before!==JSON.stringify(r.asset.editorGuides))throw Error('Export changed viewport guides');
  r.asset.editorGuides={axes:false,muzzles:false,attachment:false};const output=await exportShowcase(r,{...options,guides:{axes:true,muzzles:true,attachment:true},format:'sequence',duration:.1});const files=unzipSync(new Uint8Array(await output.blob.arrayBuffer()));return {diffs,frames:Object.keys(files).filter(n=>n.endsWith('.png')).length};
 });for(const [key,count] of Object.entries(result.diffs))assert.ok(count>2,`${key}: ${count} changed pixels`);assert.equal(result.frames,3);
 await page.getByRole('tab',{name:'Showcase Export',exact:true}).click();await page.getByText('Appearance',{exact:true}).click();for(const label of ['Include rotation axes','Include muzzle positions','Include attachment point']){const field=page.getByLabel(label,{exact:true});assert.equal(await field.isChecked(),false);await field.check();}
 const draft=await page.evaluate(()=>editor.snapshot());assert.deepEqual(draft.editorGuides,{axes:false,muzzles:false,attachment:false});assert.deepEqual(draft.simulation.export.guides,{axes:true,muzzles:true,attachment:true});await page.evaluate(async a=>window.editor=await assetWorkspace.configure(a),draft);for(const label of ['Include rotation axes','Include muzzle positions','Include attachment point'])assert.equal(await page.getByLabel(label,{exact:true}).isChecked(),true);assert.deepEqual(errors,[]);console.log('PASS independently rendered guide pixels, default exclusion, unchanged viewport flags, animated sequence and saved export toggles',result.diffs);
}finally{await browser.close();}
