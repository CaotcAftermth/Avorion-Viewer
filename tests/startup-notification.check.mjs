import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdir} from 'node:fs/promises';
import {viewerHandler} from '../scripts/serve.mjs';
const handler=viewerHandler(process.cwd());
const server=http.createServer((req,res)=>{req.headers.host='127.0.0.1:5173';if(req.headers.origin)req.headers.origin='http://127.0.0.1:5173';handler(req,res);});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  await page.route('**/src/notifications.json',async route=>{
    const response=await route.fetch(),config=await response.json();
    config.durationSeconds=5;
    config.appearance={showBorder:false,backgroundColor:'#123456',showShadow:false,textAlign:'left',title:{color:'#ffcc00',fontSize:18,bold:false,underline:true},message:{color:'#aabbcc',fontSize:15,bold:true,italic:true,underline:true}};
    await route.fulfill({response,json:config});
  });
  page.on('pageerror',e=>errors.push(e.message));
  // Freeze before navigation using fixed future virtual time, avoiding drift
  // between the runner clock and browser clock when CI is under load.
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-01-02T00:00:00Z'));
  await page.goto(base);
  const splash=page.locator('#welcome-dialog'),notice=page.locator('.startup-notification');
  await splash.waitFor({state:'visible'}).catch(error=>{console.error(errors);throw error;});
  assert.equal(await notice.count(),0);
  await splash.locator('[data-enter]').click();
  await notice.waitFor({state:'visible'});
  assert.match(await notice.innerText(),/Discord icon in the top right/);
  const appearance=await notice.evaluate(el=>{
    const box=getComputedStyle(el),title=getComputedStyle(el.querySelector('strong')),message=getComputedStyle(el.querySelector('span'));
    return {border:box.borderTopStyle,background:box.backgroundColor,shadow:box.boxShadow,align:box.textAlign,titleColor:title.color,titleSize:title.fontSize,titleWeight:title.fontWeight,titleUnderline:title.textDecorationLine,messageColor:message.color,messageSize:message.fontSize,messageWeight:message.fontWeight,messageItalic:message.fontStyle,messageUnderline:message.textDecorationLine};
  });
  assert.deepEqual(appearance,{border:'none',background:'rgb(18, 52, 86)',shadow:'none',align:'left',titleColor:'rgb(255, 204, 0)',titleSize:'18px',titleWeight:'400',titleUnderline:'underline',messageColor:'rgb(170, 187, 204)',messageSize:'15px',messageWeight:'700',messageItalic:'italic',messageUnderline:'underline'});
  const box=await notice.boundingBox(),viewport=await page.locator('.area-body.viewport').first().boundingBox();
  assert.ok(Math.abs(box.x+box.width/2-viewport.x-viewport.width/2)<2);
  assert.ok(box.y>=viewport.y&&box.y<viewport.y+30);
  await mkdir('test-results',{recursive:true});
  await page.screenshot({path:'test-results/startup-notification.png'});
  await page.clock.runFor(3500);assert.ok(await notice.isVisible());
  await page.clock.runFor(1500);
  await notice.waitFor({state:'detached',timeout:2500});
  await page.getByRole('button',{name:'Open Welcome',exact:true}).click();
  await splash.locator('[data-enter]').click();
  assert.equal(await notice.count(),0,'reopening splash must not repeat the announcement');
  await page.getByRole('button',{name:'Open Welcome',exact:true}).click();
  await splash.locator('[data-settings]').click();
  const settings=page.locator('#preferences-dialog');
  await settings.getByRole('searchbox',{name:'Search preferences'}).fill('Startup Notifications');
  await settings.getByLabel('Startup Notifications',{exact:true}).uncheck();
  await page.reload();
  await splash.waitFor({state:'visible'});
  await splash.locator('[data-enter]').click();
  await page.waitForTimeout(500);assert.equal(await notice.count(),0);
  assert.deepEqual(errors,[]);
  console.log('Startup notification checks passed: placement, five-second lifetime, once per load, saved preference.');
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
