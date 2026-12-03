import * as THREE from '../vendor/three.module.js';
import {coplanarEdges} from './coplanar-edges.js';
import {blockSurfaceGeometry} from '../avorion/lib/geometry/blockSurface.js';
import {defaultOrientationProfile} from '../avorion/lib/avorion/orientation.js';
import {liveBlocks,viewportHiddenIds} from '../ship-structure.js';
import {visibleTurretBlocks,visibleComponentBlocks} from '../turrets/posed-blocks.js';
import {sectionUniforms,SECTION_FRAGMENT} from '../section-view.js';

export function blueprintSurfacePositions(scene,view){
 const hidden=viewportHiddenIds(scene,view),profile=defaultOrientationProfile(),positions=[];
 const blocks=[...liveBlocks(scene).filter(b=>!hidden.has(b.id)),...visibleTurretBlocks(scene),...visibleComponentBlocks(scene)];
 const point=new THREE.Vector3();
 for(const block of blocks){
  const source=block.exportPositions||blockSurfaceGeometry(block,profile).positions,transform=scene.blockTransforms?.get(block.id);
  for(let i=0;i<source.length;i+=3){
   point.fromArray(source,i);
   if(block.exportPositions)point.add(new THREE.Vector3(block.position.x,block.position.y,block.position.z));
   if(transform)point.applyMatrix4(transform);
   positions.push(point.x,point.y,point.z);
  }
 }
 return positions;
}
export function createBlueprintLines(configureDepth){
 const geometry=new THREE.InstancedBufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,-1,0,1,1,0,0,1,0],3));geometry.instanceCount=0;
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
  uniforms:{...sectionUniforms,resolution:{value:new THREE.Vector2()},lineWidth:{value:1.2}},
  vertexShader:`attribute vec3 edgeStart,edgeEnd,normalA,normalB;attribute float conditional;uniform vec2 resolution;uniform float lineWidth;varying vec3 vSectionPoint;varying float vContour;
   #include <common>
   #include <logdepthbuf_pars_vertex>
   void main(){
    vSectionPoint=mix(edgeStart,edgeEnd,position.x);
    float facingA=(mat3(viewMatrix)*normalA).z,facingB=(mat3(viewMatrix)*normalB).z;
    vContour=conditional<.5||facingA*facingB<0.?1.:0.;
    vec4 a=modelViewMatrix*vec4(edgeStart,1.),b=modelViewMatrix*vec4(edgeEnd,1.);
    vec4 mvPosition=mix(a,b,position.x);
    a=projectionMatrix*a;b=projectionMatrix*b;
    vec2 delta=(b.xy/b.w-a.xy/a.w)*resolution;
    vec2 normal=vec2(-delta.y,delta.x)/max(length(delta),.0001);
    gl_Position=mix(a,b,position.x);gl_Position.xy+=normal*position.y*lineWidth/resolution*gl_Position.w;
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:SECTION_FRAGMENT+`varying vec3 vSectionPoint;varying float vContour;
   #include <logdepthbuf_pars_fragment>
   void main(){
    clipSection(vSectionPoint);
    if(vContour<.5)discard;
    gl_FragColor=vec4(.72,.88,1.,1.);
    #include <logdepthbuf_fragment>
    gl_FragDepth=max(0.,gl_FragDepth-max(.0000002,fwidth(gl_FragDepth)*1.5));
   }`});
 configureDepth(material);
 const object=new THREE.Mesh(geometry,material);object.frustumCulled=false;object.renderOrder=10;
 let previous=[];
 return {object,update(scene,view,width,height){
  const settings=view.display?.blueprintCoplanar;
  object.visible=!!settings&&scene.loaded&&scene.visible;if(!object.visible)return;
  material.uniforms.resolution.value.set(width,height);material.uniforms.lineWidth.value=1.2*(view.display.imageSampleScale||1);
  const hidden=viewportHiddenIds(scene,view),key=[scene.model,scene.revision,scene.blockTransforms,scene.model?.turretMounts,scene.model?.componentSetup,[...hidden].join(','),settings.angle,settings.gap];
  if(key.every((v,i)=>v===previous[i]))return;previous=key;
  const silhouettes=[],edges=coplanarEdges(blueprintSurfacePositions(scene,view),{...settings,silhouettes}),starts=[],ends=[],normalsA=[],normalsB=[],conditional=[];
  for(let i=0;i<edges.length;i+=6){starts.push(edges[i],edges[i+1],edges[i+2]);ends.push(edges[i+3],edges[i+4],edges[i+5]);normalsA.push(0,0,0);normalsB.push(0,0,0);conditional.push(0);}
  for(const edge of silhouettes){starts.push(...edge.start);ends.push(...edge.end);normalsA.push(...edge.normalA);normalsB.push(...edge.normalB);conditional.push(1);}
  geometry.dispose();
  for(const [name,values,size] of [['edgeStart',starts,3],['edgeEnd',ends,3],['normalA',normalsA,3],['normalB',normalsB,3],['conditional',conditional,1]])geometry.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(values),size));
  geometry.instanceCount=starts.length/3;
 },dispose(){object.removeFromParent();geometry.dispose();material.dispose();}};
}
