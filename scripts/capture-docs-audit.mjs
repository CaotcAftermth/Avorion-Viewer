import {serveWorkspace} from '../tests/local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {readFile,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const records=[];
try {
 const page=await browser.newPage({viewport:{width:1440,height:950},deviceScaleFactor:1.5});await serveWorkspace(page);
 const shot=async(locator,file,section)=>{await locator.screenshot({path:'docs/site/assets/'+file});records.push({file,section,status:'recaptured 2026-11-30',method:'Headless Edge actual UI; Playwright; synthetic tutorial assets; no game textures',density:1.5});};
 await page.goto('http://127.0.0.1:5173/?editor=turret');await page.waitForFunction(()=>window.assetWorkspace);
 await page.evaluate(async()=>{const {demoProject}=await import('/src/turrets/core.js');window.editor=await assetWorkspace.configure(demoProject().assets[0]);});
 await page.locator('.simulation-editor').waitFor();await shot(page.locator('#screen'),'turret-preview-current.png','studio');
 await page.getByRole('button',{name:'Camera Settings',exact:true}).click();await shot(page.locator('.turret-camera-settings'),'turret-camera-settings-current.png','timelines');await page.mouse.click(5,5);
 await page.evaluate(()=>{editor.studio.settings.exportContext={category:'Animation'};editor.exportTurret();});
 const dialog=page.getByRole('dialog',{name:'Export Turret',exact:true});await dialog.waitFor();await dialog.getByRole('button',{name:'Preview output frame',exact:true}).click();await dialog.locator('.animation-export-preview img').waitFor({state:'visible'});await shot(dialog,'turret-animation-current.png','turret-export');await dialog.getByRole('button',{name:'Close export',exact:true}).click();
 await page.goto('http://127.0.0.1:5173/');await page.locator('#welcome-dialog').waitFor({state:'visible'});await shot(page.locator('#welcome-dialog'),'ui-welcome.png','splash-screen');await page.getByRole('button',{name:'Close welcome',exact:true}).click();
 await page.getByRole('button',{name:'File',exact:true}).click();await page.getByRole('menuitem',{name:'Asset folders…',exact:true}).click();
 await shot(page.locator('dialog[open]'),'asset-folders-current.png','assets');await page.keyboard.press('Escape');
 await page.evaluate(xml=>{const dt=new DataTransfer();dt.items.add(new File([xml],'Tutorial Courier.xml',{type:'text/xml'}));for(const type of ['dragenter','dragover','drop'])document.querySelector('#screen').dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt}));},await readFile('docs/site/examples/tutorial-ship.xml','utf8'));
 await page.waitForFunction(()=>document.querySelector('.ship-name')?.textContent.includes('Tutorial Courier'));
 await page.getByRole('button',{name:'Window',exact:true}).click();await page.getByRole('menuitem',{name:'Open Color Workshop',exact:true}).click();await page.locator('.base-color-wheel').waitFor();await shot(page.locator('.area[data-editor="color"]').first(),'editor-color.png','colors');
 await writeFile('docs/site/assets/audit-captures-2026-11-30.json',JSON.stringify(records,null,2)+'\n');console.log(JSON.stringify(records));
} finally {await browser.close();}

