import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:950}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|VALIDATE_STATUS|WebGLProgram/i.test(m.text()))errors.push(m.text());});
 await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/?editor=turret');await page.waitForFunction(()=>window.assetWorkspace);
 await page.evaluate(async()=>{const {demoProject}=await import('/src/turrets/core.js');window.editor=await assetWorkspace.configure(demoProject().assets[0]);});
 const viewport=page.locator('.area[data-editor="viewport"]'),body=viewport.locator('.viewport');
 const headerColor=await viewport.locator('.area-header').evaluate(e=>getComputedStyle(e).backgroundColor);
 const set=async(color,background='THEME')=>{await page.evaluate(({color,background})=>{const {preferences:p,view,scene}=editor.studio.context();Object.assign(p,{viewportCustomColors:true,viewportBackground:color,viewportGradient:false});Object.assign(view.display,{background,overlayContrast:'AUTO',showText:true,showStats:true,outlineSelected:true});scene.selectedIds=new Set([scene.model.blocks[0].id]);editor.studio.present();},{color,background});};
 await set('#ccccc9');await page.waitForFunction(()=>document.querySelector('.viewport')?.dataset.overlayTone==='light');assert.equal(await body.locator('.viewport-meta').evaluate(e=>getComputedStyle(e).color),'rgb(32, 40, 48)');await page.screenshot({path:'test-results/viewport-contrast-light.png'});
 await set('#393939');await page.waitForFunction(()=>document.querySelector('.viewport')?.dataset.overlayTone==='dark');assert.equal(await body.locator('.viewport-meta').evaluate(e=>getComputedStyle(e).color),'rgb(237, 241, 245)');await page.screenshot({path:'test-results/viewport-contrast-dark.png'});
 await set('#ccccc9','WORLD');await page.waitForFunction(()=>getComputedStyle(document.querySelector('.viewport-meta')).backgroundColor!=='rgba(0, 0, 0, 0)');assert.equal(await body.getAttribute('data-overlay-tone'),'dark');await page.screenshot({path:'test-results/viewport-contrast-world.png'});
 await viewport.getByRole('button',{name:'Viewport Overlays',exact:true}).click();await page.getByLabel('Overlay contrast',{exact:true}).selectOption('LIGHT');await page.waitForFunction(()=>document.querySelector('.viewport')?.dataset.overlayTone==='light');await page.keyboard.press('Escape');await viewport.getByRole('button',{name:'Viewport Overlays',exact:true}).click();assert.equal(await page.getByLabel('Overlay contrast',{exact:true}).inputValue(),'LIGHT');await page.getByLabel('Overlay contrast',{exact:true}).selectOption('AUTO');await page.keyboard.press('Escape');
 assert.equal(await viewport.locator('.area-header').evaluate(e=>getComputedStyle(e).backgroundColor),headerColor);
 assert.deepEqual(errors,[]);console.log('PASS light/dark/world backgrounds, actual overlay styles, shader compilation including selected outline, manual override, and unchanged header surface');
} finally {await browser.close();}
