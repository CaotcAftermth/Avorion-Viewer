import * as THREE from './vendor/three.module.js';

export function sectionOptions(view){
 const value=view.sectionView||{};
 return {enabled:value.enabled===true,axis:['x','y','z'].includes(value.axis)?value.axis:'x',
  position:Number.isFinite(value.position)?value.position:0,flip:value.flip===true,
  slab:value.slab===true,thickness:Number.isFinite(value.thickness)&&value.thickness>0?value.thickness:1,
  hatch:value.hatch!==false,hatchStrength:Number.isFinite(value.hatchStrength)?Math.max(0,Math.min(1,value.hatchStrength)):.75,hatchSpacing:Number.isFinite(value.hatchSpacing)?Math.max(4,Math.min(40,value.hatchSpacing)):25,
  color:/^#[\da-f]{6}$/i.test(value.color)?value.color:'#e9a15b',fill:value.fill!==false,guides:value.guides!==false};
}
export function sectionPlanes(view){
 const s=sectionOptions(view);if(!s.enabled)return [];
 const axis=['x','y','z'].indexOf(s.axis),normal=new THREE.Vector3();normal.setComponent(axis,s.flip?-1:1);
 if(!s.slab)return [new THREE.Plane(normal,-s.position*(s.flip?-1:1))];
 normal.setComponent(axis,1);
 return [new THREE.Plane(normal,-s.position+s.thickness/2),new THREE.Plane(normal.clone().negate(),s.position+s.thickness/2)];
}
export function sectionContains(view,point){
 if(view.sectionView?.enabled!==true)return true;
 const s=sectionOptions(view),distance=point[s.axis]-s.position;
 return s.slab?Math.abs(distance)<=s.thickness/2+1e-6:(s.flip?-distance:distance)>=-1e-6;
}
// Native shaders share these uniforms with their loading and export variants.
export const sectionUniforms={uSectionCount:{value:0},uSectionPlanes:{value:[new THREE.Vector4(),new THREE.Vector4()]}};
export const SECTION_FRAGMENT=`uniform int uSectionCount;
uniform vec4 uSectionPlanes[2];
void clipSection(vec3 point){
 for(int i=0;i<2;i++){if(i<uSectionCount&&dot(uSectionPlanes[i].xyz,point)+uSectionPlanes[i].w < -0.000001)discard;}
}
`;
export function updateSectionUniforms(view){
 const planes=sectionPlanes(view);sectionUniforms.uSectionCount.value=planes.length;
 planes.forEach((plane,i)=>sectionUniforms.uSectionPlanes.value[i].set(...plane.normal.toArray(),plane.constant));
 return planes;
}
