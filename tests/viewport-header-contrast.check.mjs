import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/?editor=turret');await page.waitForFunction(()=>window.assetWorkspace);
 for(const [name,header,canvas,accent] of [['light-canvas','#303030','#ccccc9','#e9a15b'],['light-header','#eeeeee','#ccccc9','#e9a15b'],['dark','#303030','#393939','#82a5cf']]){
  await page.evaluate(async({header,canvas,accent})=>{const {FACTORY_PREFERENCES,PREFERENCES_KEY}=await import('/src/preferences.js');localStorage.setItem(PREFERENCES_KEY,JSON.stringify({...FACTORY_PREFERENCES,viewportCustomColors:true,viewportHeader:header,viewportBackground:canvas,viewportText:'#dddddd',viewportAccent:accent}));},{header,canvas,accent});
  await page.reload();await page.waitForFunction(()=>window.assetWorkspace);await page.evaluate(async()=>{const {demoProject}=await import('/src/turrets/core.js');window.editor=await assetWorkspace.configure(demoProject().assets[0]);editor.studio.context().view.display.background='THEME';editor.studio.present();});
  const h=page.locator('.area[data-editor="viewport"]>.area-header');await h.waitFor();await page.mouse.move(1,949);
  const result=await h.evaluate(el=>{const luminance=rgb=>rgb.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0),rgb=value=>value.match(/[\d.]+/g).map(Number);return [...el.querySelectorAll('button')].filter(b=>!b.disabled&&b.offsetWidth).map(b=>{const style=getComputedStyle(b);let node=b,bg=[0,0,0],covered=0;while(node&&covered<.999){const c=rgb(getComputedStyle(node).backgroundColor),alpha=c[3]??1;bg=bg.map((v,i)=>v+c[i]*alpha*(1-covered));covered+=alpha*(1-covered);node=node.parentElement;}const a=luminance(rgb(style.color)),v=luminance(bg);return {label:b.getAttribute('aria-label')||b.textContent,ratio:(Math.max(a,v)+.05)/(Math.min(a,v)+.05),active:b.classList.contains('active'),color:style.color,background:style.backgroundColor};});});
  for(const b of result)assert.ok(b.ratio>=4.5,name+' '+JSON.stringify(b));assert.ok(result.some(b=>b.active));await h.screenshot({path:'test-results/viewport-header-'+name+'.png'});
  const grid=h.getByRole('button',{name:'Toggle grid',exact:true}),before=await grid.getAttribute('aria-pressed');await grid.click();assert.notEqual(await grid.getAttribute('aria-pressed'),before);
 }
 assert.deepEqual(errors,[]);console.log('PASS header active/idle icon contrast on light canvas, custom light header, dark theme; grid interaction preserved');
}finally{await browser.close();}
