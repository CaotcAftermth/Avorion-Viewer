import * as THREE from './vendor/three.module.js';

// Preserve surface depth/transparency while excluding non-emissive scene content.
export function createEmissionPass(){
 const black=new Map();
 const occluder=source=>{
  if(!black.has(source))black.set(source,new THREE.MeshBasicMaterial({color:0,side:source.side,transparent:source.transparent,opacity:source.opacity,depthTest:source.depthTest,depthWrite:source.depthWrite,map:source.map,alphaMap:source.alphaMap,alphaTest:source.alphaTest}));
  return black.get(source);
 };
 return {render(world,draw,exclude=[]){
  const uniforms=new Map(),materials=new Map(),hidden=new Map(),background=world.background;
  const hide=object=>{if(object&&!hidden.has(object)){hidden.set(object,object.visible);object.visible=false;}};
  try{
   exclude.forEach(hide);world.background=new THREE.Color(0);
   world.traverseVisible(object=>{
    if(object.userData.guideLayer!==undefined){hide(object);return;}
    if(!object.material)return;
    let emitter=false;for(let parent=object;parent;parent=parent.parent)if(parent.userData.blockEffects||parent.userData.bloomEmitter){emitter=true;break;}
    if(!emitter&&!object.isMesh){hide(object);return;}
    const list=Array.isArray(object.material)?object.material:[object.material];
    const next=list.map(material=>{
     const u=material.uniforms?.uEmissionPass||material.uniforms?.uBloomPass;
     if(u){if(!uniforms.has(u)){uniforms.set(u,u.value);u.value=1;}return material;}
     return emitter?material:occluder(material);
    });
    if(next.some((m,i)=>m!==list[i])){materials.set(object,object.material);object.material=Array.isArray(object.material)?next:next[0];}
   });
   draw();
  }finally{
   world.background=background;
   for(const [u,value] of uniforms)u.value=value;
   for(const [object,material] of materials)object.material=material;
   for(const [object,visible] of hidden)object.visible=visible;
  }
 },dispose(){for(const material of black.values())material.dispose();black.clear();}};
}
