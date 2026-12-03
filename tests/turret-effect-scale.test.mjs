import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.js';
import {VISUAL_FAMILIES,effectProfile} from '../src/turrets/effect-profiles.js';
import {WeaponEffectsSimulation} from '../src/turrets/effect-simulation.js';
import {WeaponEffectsRenderer} from '../src/turrets/effect-renderer.js';
import {createStudio} from '../src/turrets/studio.js';
import {demoProject} from '../src/turrets/core.js';
const muzzle={position:[0,0,0],direction:[0,0,1]},miss=[100,0,10];

test('every supported turret size scales projectile size or beam core width from the size-0.5 baseline',()=>{
 for(const family of VISUAL_FAMILIES){
  const base=effectProfile(family,42,{variation:'seeded',turretSize:.5});
  for(let turretSize=.5;turretSize<=10;turretSize+=.5){
   const profile=effectProfile(family,42,{variation:'seeded',turretSize}),key=base.kind==='projectile'?'size':'width';
   assert.ok(Math.abs(profile[key]-base[key]*turretSize/.5)<1e-9,`${family} at size ${turretSize}`);
   for(const field of ['range','velocity','interval','aura','animationSpeed','visualLifetime'])assert.equal(profile[field],base[field],field);
   assert.deepEqual(profile.calibration,base.calibration);assert.deepEqual(profile.color,base.color);
  }
 }
 for(const turretSize of [undefined,null,NaN,0,.75,10.5])assert.equal(effectProfile('ChainGun',1,{turretSize}).size,effectProfile('ChainGun',1).size);
});

test('GPU muzzle flashes and beam cores grow with turret size without changing flash timing or aura',()=>{
 const renderer=new WeaponEffectsRenderer(),scales=[];
 try{
  for(const turretSize of [.5,1.5,10]){
   const effects=new WeaponEffectsSimulation('ChainGun',1,{turretSize});effects.consume({type:'shot',time:0,muzzle:0,muzzleFrame:muzzle});effects.update(.01,[muzzle],miss);
   renderer.update({effects,settings:{trails:false},muzzles:[muzzle]});
   const matrix=new THREE.Matrix4();renderer.mesh.getMatrixAt(renderer.mesh.count-1,matrix);const flashScale=new THREE.Vector3().setFromMatrixScale(matrix);scales.push(flashScale.x);
   // Instance matrices are Float32 while the CPU clip bounds use doubles.
   assert.ok(renderer.bounds.min.z<=-flashScale.z+1e-6);
   assert.ok(renderer.bounds.max.z>=flashScale.z-1e-6);
   assert.equal(effects.profile.calibration.flashDuration,.045);effects.update(.05,[muzzle],miss);assert.equal(effects.flashes.length,0);
   const beam=new WeaponEffectsSimulation('Laser',1,{turretSize});beam.consume({type:'activate',channel:0});beam.update(.01,[muzzle],miss);
   renderer.update({effects:beam,settings:{},muzzles:[muzzle]});const uniforms=renderer.beams[0].material.uniforms;
   assert.equal(uniforms.coreWidth.value,.5*turretSize/.5);assert.equal(uniforms.width.value-uniforms.coreWidth.value,2);
   assert.ok(renderer.bounds.containsPoint(new THREE.Vector3(...beam.beams[0].end)));
   renderer.update({effects:beam,settings:{effects:false},muzzles:[muzzle]});assert.equal(renderer.bounds.isEmpty(),true);
  }
  assert.ok(Math.abs(scales[1]/scales[0]-3)<1e-6);assert.ok(Math.abs(scales[2]/scales[0]-20)<1e-5);
 }finally{renderer.dispose();}
});

test('studio takes the custom asset size on creation and replay without compounding or saving derived scale',()=>{
 globalThis.document={querySelectorAll:()=>[]};globalThis.cancelAnimationFrame=()=>{};
 let runtime;
 try{
  const asset=demoProject().assets[0];asset.sourceSize=1.5;asset.simulation={family:'ChainGun',mode:'firing'};
  runtime=createStudio(asset,{},()=>{});assert.equal(runtime.effects.profile.size,.375);
  asset.sourceSize=10;runtime.restart();assert.equal(runtime.effects.profile.size,2.5);
  runtime.seek(.025);const first=JSON.stringify(runtime.effects);runtime.restart();runtime.seek(.025);assert.equal(JSON.stringify(runtime.effects),first);
  assert.equal(asset.simulation.turretSize,undefined);
  runtime.settings.family='Laser';runtime.restart();assert.equal(runtime.effects.profile.width,10);
 }finally{runtime?.dispose();delete globalThis.document;delete globalThis.cancelAnimationFrame;}
});
