import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {viewerHandler} from '../scripts/serve.mjs';
// Restore-default icons: shown only for modified settings, restore that one setting, hide again.
const handler=viewerHandler(process.cwd());
const server=http.createServer((req,res)=>{req.headers.host='127.0.0.1:5173';if(req.headers.origin)req.headers.origin='http://127.0.0.1:5173';handler(req,res);});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const restore=(scope,label)=>scope.getByRole('button',{name:`Restore ${label} to default`,exact:true});
try{
 const page=await browser.newPage({viewport:{width:1400,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);const splash=page.locator('#welcome-dialog');await splash.waitFor({state:'visible'});
 // Export dialogs need a model: open the manual's tutorial ship.
 const chooser=page.waitForEvent('filechooser');await splash.locator('[data-open]').click();
 await (await chooser).setFiles(fileURLToPath(new URL('../docs/site/examples/tutorial-ship.xml',import.meta.url)));
 await splash.waitFor({state:'hidden'});await page.locator('.ship-root .ship-name').first().waitFor({timeout:30000});

 // Preferences: number field with slider, and a checkbox.
 await page.locator('#main-menu').getByRole('button',{name:'Edit',exact:true}).click();
 await page.getByRole('menuitem',{name:/^Preferences/}).click();await page.locator('#preferences-dialog[open]').waitFor();
 const prefs=page.locator('#preferences-dialog');await prefs.getByRole('tab',{name:'3D Viewport',exact:true}).click();
 const cube=prefs.locator('[data-preference=viewCubeSize]'),cubeReset=restore(prefs,'Navigation View Cube Size');
 assert.equal(await cubeReset.isVisible(),false,'unmodified setting has no visible icon');
 await cube.evaluate(input=>{input.value=160;input.dispatchEvent(new Event('change',{bubbles:true}));});
 await cubeReset.waitFor({state:'visible'});
 const [control,icon]=await Promise.all([cube.evaluate(i=>i.closest('.preference-control').getBoundingClientRect().right),cubeReset.evaluate(b=>b.getBoundingClientRect().left)]);
 assert.ok(icon>=control,'icon sits to the right of the value');
 await cubeReset.click();assert.equal(await cube.inputValue(),'120');assert.equal(await cubeReset.isVisible(),false);
 const stats=prefs.locator('[data-preference=showStats]');await stats.check();await restore(prefs,'Statistics').click();assert.equal(await stats.isChecked(),false);
 await prefs.getByRole('button',{name:'Close preferences'}).click();

 // Viewport overlay popover: range + paired number.
 await page.getByRole('button',{name:'Viewport Overlays',exact:true}).click();
 const pop=page.locator('.viewport-popover'),width=pop.getByLabel('Axis Width',{exact:true});
 await width.evaluate(input=>{input.value=6;input.dispatchEvent(new Event('input',{bubbles:true}));});
 await restore(pop,'Axis Width').click();
 assert.equal(await width.inputValue(),'1');assert.equal(await pop.getByLabel('Axis Width value',{exact:true}).inputValue(),'1');
 assert.equal(await restore(pop,'Axis Width').isVisible(),false);
 const floor=pop.getByLabel('Floor',{exact:true});await floor.uncheck();await restore(pop,'Floor').click();assert.equal(await floor.isChecked(),true);
 await page.keyboard.press('Escape');

 await page.locator('#main-menu').getByRole('button',{name:'File',exact:true}).click();
 await page.getByRole('menuitem',{name:/^Advanced Export/}).click();
 const exportDialog=page.locator('dialog.export-dialog[open]'),mode=exportDialog.getByLabel('Geometry output',{exact:true});
 await mode.selectOption('detailed');await restore(exportDialog,'Geometry output').click();
 assert.equal(await mode.inputValue(),'grouped');assert.equal(await exportDialog.locator('.export-goals:not(.image-goals) [aria-pressed=true]').getAttribute('data-goal'),'blender');
 await exportDialog.getByRole('button',{name:'Image Export',exact:true}).click();
 assert.equal(await exportDialog.locator('.image-export .restore-default:not([hidden])').count(),0,'a fresh image export has no modified settings');
 const background=exportDialog.getByLabel('Background',{exact:true});await background.selectOption('solid');
 await restore(exportDialog,'Background').click();assert.equal(await background.inputValue(),'viewport');

 assert.deepEqual(errors,[]);
 console.log('Restore-default checks passed: preferences, viewport popover, 3D export, image export.');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
