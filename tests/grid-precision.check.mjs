import {serveWorkspace} from './local-route.mjs';
import {chromium} from 'file:///C:/Users/joshu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
 const result=await page.evaluate(async()=>{
  const THREE=await import('/src/vendor/three.module.js'),{createWorldGuides}=await import('/src/world-guides.js'),{area}=await import('/src/layout.js'),{ensureViewportOptions}=await import('/src/viewport-options.js');
  const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(640,480);const world=new THREE.Scene();world.background=new THREE.Color('black');const guides=createWorldGuides();world.add(guides.grid);const camera=new THREE.PerspectiveCamera(45,640/480,.01,1000);camera.position.set(6,5,8);camera.lookAt(0,0,0);camera.updateMatrixWorld();const view=area().view;ensureViewportOptions(view);view.grid=true;
  const gl=renderer.getContext(),pixels=()=>{const data=new Uint8Array(640*480*4);gl.readPixels(0,0,640,480,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;};
  const render=near=>{camera.near=near;camera.updateProjectionMatrix();guides.update(camera,view,640,480,{grid:'#555555',majorGrid:'#888888'},1,0);renderer.render(world,camera);return pixels();};
  const reference=render(.01),close=render(.0001);let sum=0,changed=0;for(let i=0;i<reference.length;i+=4){const delta=Math.abs(reference[i]-close[i]);sum+=delta;if(delta>15)changed++;}renderer.dispose();return {mean:sum/(640*480),changed};
 });console.log(result);assert.ok(result.mean<1&&result.changed<1500,'Grid must remain stable when the camera clip range changes');
}finally{await browser.close();}
