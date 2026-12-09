import * as THREE from '../vendor/three.module.js';
import {defaultOrientationProfile} from '../avorion/lib/avorion/orientation.js';
import {FACTORY_PREFERENCES} from '../preferences.js';
import {gameParams,configureDepth,textureLibrary} from '../game-renderer.js';
import {buildFleetRender} from './render-cache.js';

// Render once into a cached image. All Fleet cards share one WebGL context;
// their temporary geometry and materials are released after the image is copied.
let renderer,revision=0;
const previews=new WeakMap(),depth={value:0};
textureLibrary.subscribe(()=>revision++);
export function fleetThumbnail(canvas,asset){
 let cached=previews.get(asset);
 if(!cached||cached.revision!==revision){
  renderer??=new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(360,240,false);renderer.setClearColor(0,0);
  renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
  const scene=new THREE.Scene(),group=new THREE.Group(),models=[];scene.add(group);
  const append=(parent,source)=>{
   const model=buildFleetRender(source,defaultOrientationProfile(),{...gameParams(FACTORY_PREFERENCES,source.textureAssignment),shipName:source.shipName,displayOnly:true,simplified:true});
   models.push(model);for(const material of model.materials)configureDepth(material,true,depth);
   parent.add(model.group);
   for(const part of source.parts||[]){const child=new THREE.Group();child.matrixAutoUpdate=false;child.matrix.fromArray(part.matrix);parent.add(child);append(child,part.asset);}
  };
  try{
   append(group,asset);
   const bounds=new THREE.Box3().setFromObject(group),sphere=bounds.getBoundingSphere(new THREE.Sphere());
   if(bounds.isEmpty()||!Number.isFinite(sphere.radius))throw Error('Fleet asset has no preview geometry.');
   group.position.copy(sphere.center).negate();
   const radius=Math.max(sphere.radius,1e-6),camera=new THREE.PerspectiveCamera(35,1.5,radius*.01,radius*20);
   const direction=new THREE.Vector3(1,.7,1.3).normalize();camera.position.copy(direction);camera.lookAt(0,0,0);
   const inverse=camera.quaternion.clone().invert(),tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let distance=0;
   // Fit the projected bounds so long, narrow ships also fill their tiles.
   for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    const p=new THREE.Vector3(x,y,z).sub(sphere.center).applyQuaternion(inverse);
    distance=Math.max(distance,p.z+Math.abs(p.x)/(tan*camera.aspect),p.z+Math.abs(p.y)/tan);
   }
   camera.position.copy(direction).multiplyScalar(distance*1.08);camera.updateMatrixWorld();
   scene.updateMatrixWorld(true);for(const model of models)model.prepare(camera);
   renderer.render(scene,camera);
   const image=document.createElement('canvas');image.width=360;image.height=240;
   image.getContext('2d').drawImage(renderer.domElement,0,0);
   cached={image,revision};previews.set(asset,cached);
  }finally{for(const model of models)model.dispose();renderer.renderLists.dispose();}
 }
 canvas.width=cached.image.width;canvas.height=cached.image.height;
 canvas.setAttribute('aria-label',asset.name+' geometry preview');
 canvas.getContext('2d').drawImage(cached.image,0,0);
}
