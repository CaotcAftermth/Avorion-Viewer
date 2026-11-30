import * as THREE from '../vendor/three.module.js';
// Screen-space ribbons give the sampled contour a subpixel alpha fringe even
// when post-processing renders into a target without multisample antialiasing.
export function coverageOutline(points,colors,opacity=.85){
 const count=points.length/6,starts=new Float32Array(count*3),ends=new Float32Array(count*3),rgb=new Float32Array(count*3);
 for(let i=0;i<count;i++){starts.set(points.slice(i*6,i*6+3),i*3);ends.set(points.slice(i*6+3,i*6+6),i*3);rgb.set(colors?.slice(i*6,i*6+3)||[1,1,1],i*3);}
 const geometry=new THREE.InstancedBufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,-1,0,1,1,0,0,1,0],3));geometry.setAttribute('edgeStart',new THREE.InstancedBufferAttribute(starts,3));geometry.setAttribute('edgeEnd',new THREE.InstancedBufferAttribute(ends,3));geometry.setAttribute('edgeColor',new THREE.InstancedBufferAttribute(rgb,3));geometry.instanceCount=count;
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,
 uniforms:{resolution:{value:new THREE.Vector2(1,1)},opacity:{value:opacity},halfWidth:{value:.65}},
 vertexShader:`#include <common>
 #include <logdepthbuf_pars_vertex>
 attribute vec3 edgeStart,edgeEnd,edgeColor;uniform vec2 resolution;uniform float halfWidth;varying float lateral;varying vec3 strokeColor;
 void main(){vec4 a=modelViewMatrix*vec4(edgeStart,1.),b=modelViewMatrix*vec4(edgeEnd,1.);
 if(a.z>=0.&&b.z>=0.){gl_Position=vec4(2.,2.,2.,1.);lateral=0.;strokeColor=edgeColor;return;}
 if(a.z>-.001)a=mix(a,b,(-.001-a.z)/(b.z-a.z));if(b.z>-.001)b=mix(b,a,(-.001-b.z)/(a.z-b.z));
 a=projectionMatrix*a;b=projectionMatrix*b;vec2 delta=(b.xy/b.w-a.xy/a.w)*resolution;
 vec2 normal=vec2(-delta.y,delta.x)/max(length(delta),.0001);vec4 p=mix(a,b,position.x);
 lateral=position.y*(halfWidth+1.);p.xy+=normal*lateral*2./resolution*p.w;gl_Position=p;strokeColor=edgeColor;
 #include <logdepthbuf_vertex>
 }`,
 fragmentShader:`#include <common>
 #include <logdepthbuf_pars_fragment>
 uniform float opacity,halfWidth;varying float lateral;varying vec3 strokeColor;
 void main(){float aa=max(fwidth(lateral),.65);float alpha=1.-smoothstep(halfWidth-aa*.5,halfWidth+aa*.5,abs(lateral));
 if(alpha<=0.)discard;gl_FragColor=vec4(strokeColor,opacity*alpha);
 #include <logdepthbuf_fragment>
 #include <colorspace_fragment>
 }`});
 const object=new THREE.Mesh(geometry,material);object.frustumCulled=false;object.renderOrder=11;
 object.onBeforeRender=renderer=>{const viewport=renderer.getCurrentViewport(new THREE.Vector4());material.uniforms.resolution.value.set(Math.max(1,viewport.z),Math.max(1,viewport.w));};return object;
}
