import {chromium} from 'playwright';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const game=process.env.AVORION_GAME_ROOT||'C:/Program Files (x86)/Steam/steamapps/common/Avorion',base=game+'/data/shaders/',path='experiments/avorion-hologram-mod/AVHologramTest/data/shaders/blocks/hologram.frag';
const [version,vertex,native,candidate]=await Promise.all([readFile(base+'version.inl','utf8'),readFile(base+'blocks/block.vert','utf8'),readFile(base+'blocks/hologram.frag','utf8'),readFile(path,'utf8')]);
assert.doesNotMatch(candidate,/^\s*#include/m,'The installed fragment must not depend on missing game-relative includes.');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();const result=await page.evaluate(({version,vertex,native,candidate})=>{
  const gl=document.createElement('canvas').getContext('webgl2');if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('Float color rendering unavailable.');
  const expand=s=>s.replace('#include "../version.inl"',version),I=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);let programs=0;
  function render(fragment,{high,deferred,instanced}){
   const flags=(high?'#define HIGH\n':'#define LOW\n')+(deferred?'#define DEFERRED\n':'')+(instanced?'#define NUM_INSTANCES 2\n':'');
   function compile(source,type){const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;\nprecision highp int;\n'+flags+(type===gl.VERTEX_SHADER?'#define VERTEX_SHADER\n':'#define FRAGMENT_SHADER\n')+expand(source));gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
   const vs=compile(vertex,gl.VERTEX_SHADER),fs=compile(fragment,gl.FRAGMENT_SHADER),p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);programs++;
   const vao=gl.createVertexArray(),buffer=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(p,'vPosition');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);
   for(const [name,value] of [['vColor',[.2,.4,.6,1]],['vNormal',[0,0,1,0]]]){const a=gl.getAttribLocation(p,name);if(a>=0)gl.vertexAttrib4fv(a,value);}
   if(high){gl.vertexAttribI4ui(4,0,0,0,0);gl.vertexAttribI4ui(5,0,0,0,0);}
   const instance=gl.getAttribLocation(p,'vInstancedIndex');if(instance>=0){if(high)gl.vertexAttribI4ui(instance,0,0,0,0);else gl.vertexAttrib1f(instance,0);}
   for(const name of ['mWorldViewProjection','mViewProjection']){const u=gl.getUniformLocation(p,name);if(u!==null)gl.uniformMatrix4fv(u,false,I);}
   const world=gl.getUniformLocation(p,instanced?'mWorld[0]':'mWorld');if(world!==null)gl.uniformMatrix4fv(world,false,instanced?new Float32Array([...I,...I]):I);
   const fbo=gl.createFramebuffer(),textures=[];gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);const attachments=[];
   for(let i=0;i<(high&&deferred?3:1);i++){const t=gl.createTexture();textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,1,1);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0);attachments.push(gl.COLOR_ATTACHMENT0+i);}
   gl.drawBuffers(attachments);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete test framebuffer');gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
   const output=attachments.map(a=>{gl.readBuffer(a);const data=new Float32Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,data);return [...data];});const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('GL validation error '+error+' '+JSON.stringify({high,deferred,instanced}));
   gl.deleteBuffer(buffer);gl.deleteVertexArray(vao);textures.forEach(t=>gl.deleteTexture(t));gl.deleteFramebuffer(fbo);gl.deleteProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);return output;
  }
  const checks=[];
  for(const high of [false,true])for(const deferred of [false,true])for(const instanced of [false,true]){
   // LOW version.inl has no deferred outputs: the game enables these only on HIGH.
   if(!high&&deferred)continue;const variant={high,deferred,instanced},baseline=render(native,variant);
   for(let mode=0;mode<=4;mode++){const output=render(candidate.replace('#define AV_TEST_MODE 3','#define AV_TEST_MODE '+mode),variant);checks.push({variant,mode,baseline,output});}
  }
  return {programs,checks};
 },{version,vertex,native,candidate});
 const expected=[[.2,.4,.6,1],[.4,.8,1.2,1],[.2,.4,.6,.5],[.4,.8,1.2,.5],[1,0,1,1]];
 for(const c of result.checks){c.output[0].forEach((v,i)=>assert.ok(Math.abs(v-expected[c.mode][i])<1e-5,JSON.stringify(c)));if(c.mode===0)assert.deepEqual(c.output,c.baseline);for(let i=1;i<c.output.length;i++)assert.deepEqual(c.output[i],c.baseline[i]);}
 const report={desktopGameValidated:false,validation:'Native block vertex/fragment source with installed version.inl, adapted to GLSL ES 300 for WebGL2 compile/link and float-pixel checks.',programs:result.programs,cases:result.checks.length,checks:result.checks};await writeFile('experiments/avorion-hologram-mod/validation.json',JSON.stringify(report,null,2)+'\n');console.log(`Hologram shader passed: ${report.programs} compile/link variants, ${report.cases} output checks, baseline parity, HDR gain, alpha and unchanged deferred outputs. Native game loading remains unverified.`);
}finally{await browser.close();}
