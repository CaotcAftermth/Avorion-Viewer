import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.js';
import {createEmissionPass} from '../src/emission-pass.js';
test('emission pass isolates shared surface uniforms, keeps effect emitters and restores state after failure',()=>{
 const world=new THREE.Scene(),background=new THREE.Color('orange');world.background=background;
 const material=new THREE.ShaderMaterial({uniforms:{uEmissionPass:{value:0}}});
 const a=new THREE.Mesh(new THREE.BoxGeometry(),material),b=new THREE.Mesh(a.geometry,material),plain=new THREE.Mesh(a.geometry,new THREE.MeshBasicMaterial({color:'orange'})),effect=new THREE.Mesh(a.geometry,new THREE.MeshBasicMaterial({color:'red'}));effect.userData.blockEffects=true;
 const weapons=new THREE.Group();weapons.userData.bloomEmitter=true;const projectile=new THREE.Mesh(a.geometry,effect.material);weapons.add(projectile);world.add(a,b,plain,effect,weapons);const original=plain.material,emitting=effect.material,pass=createEmissionPass();
 assert.throws(()=>pass.render(world,()=>{assert.equal(material.uniforms.uEmissionPass.value,1);assert.equal(plain.material.color.getHex(),0);assert.equal(effect.material,emitting);assert.equal(projectile.material,emitting);assert.equal(world.background.getHex(),0);throw Error('render failed');}),/render failed/);
 assert.equal(world.background,background);assert.equal(material.uniforms.uEmissionPass.value,0);assert.equal(plain.material,original);pass.dispose();a.geometry.dispose();material.dispose();original.dispose();emitting.dispose();
});
