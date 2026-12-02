import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{for(const width of [1500,390])for(const deviceScaleFactor of [1,2]){
 const page=await browser.newPage({viewport:{width,height:950},deviceScaleFactor});await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/docs/site/public/sketchfab-workshop/');
 const images=page.locator('article figure img');assert.equal(await images.count(),4);
 for(const img of await images.all()){await img.evaluate(e=>e.decode());const data=await img.evaluate(e=>{const i=e.getBoundingClientRect(),f=e.closest('figure').getBoundingClientRect();return {offset:Math.abs((i.left+i.right-f.left-f.right)/2),alt:e.alt};});assert.ok(data.offset<2,JSON.stringify({width,deviceScaleFactor,...data}));}
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.close();
}console.log('PASS all four Sketchfab/Workshop images centered on desktop/mobile at 1x/2x density');}finally{await browser.close();}

