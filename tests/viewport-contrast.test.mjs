import test from 'node:test';
import assert from 'node:assert/strict';
import {viewportContrast,viewportHeaderContrast,luminance} from '../src/viewport-contrast.js';
import {FACTORY_PREFERENCES} from '../src/preferences.js';
import {ensureViewportOptions} from '../src/viewport-options.js';

const prefs={...FACTORY_PREFERENCES,viewportCustomColors:true,viewportBackground:'#ccccc9',viewportGradient:false};
const view=background=>({display:{background,backgroundColor:'#f4f4f4'}});
test('contrast follows viewport theme/custom background independently of dark chrome',()=>{
 assert.equal(viewportContrast(prefs,view('THEME')).tone,'light');
 assert.equal(viewportContrast({...prefs,viewportBackground:'#393939'},view('THEME')).tone,'dark');
 assert.equal(viewportContrast({...prefs,viewportBackground:'#000000'},view('VIEWPORT')).tone,'light');
 for(const background of ['#ccccc9','#393939','#4e4e4e','#444444','#4a4a4a','#3c3c3c']){
  const p=viewportContrast({...prefs,viewportBackground:background},view('THEME'));
  const ratio=(Math.max(luminance(p.text),luminance(background))+.05)/(Math.min(luminance(p.text),luminance(background))+.05);
  assert.ok(ratio>4.5,background+' text contrast '+ratio);
  for(const axis of p.axes){const contrast=(Math.max(luminance(axis),luminance(background))+.05)/(Math.min(luminance(axis),luminance(background))+.05);assert.ok(contrast>2,background+' axis '+axis+' contrast '+contrast);}
 }
});
test('world and mixed gradients use backed text; manual overrides persist and validate',()=>{
 const world=view('WORLD');assert.equal(viewportContrast(prefs,world).tone,'dark');assert.notEqual(viewportContrast(prefs,world).backdrop,'transparent');
 world.display.overlayContrast='LIGHT';assert.equal(viewportContrast(prefs,world).tone,'light');
 world.display.overlayContrast='DARK';assert.equal(viewportContrast(prefs,world).tone,'dark');
 assert.equal(ensureViewportOptions(JSON.parse(JSON.stringify(world))).overlayContrast,'DARK');
 world.display.overlayContrast='invalid';assert.equal(ensureViewportOptions(world).overlayContrast,'AUTO');
 assert.notEqual(viewportContrast({...prefs,viewportGradient:true,viewportGradientTop:'#000000'},view('THEME')).backdrop,'transparent');
});
test('turret presentation background takes precedence over underlying skybox',()=>{
 const shot=viewportContrast(prefs,view('WORLD'),{background:'solid',color:'#ffffff'});
 assert.equal(shot.tone,'light');assert.equal(shot.backdrop,'transparent');
 assert.equal(viewportContrast(prefs,view('THEME'),{background:'viewer'}).tone,'light');
});

test('middle-gray custom backgrounds choose the stronger text and add backing when needed',()=>{
 const p=viewportContrast({...prefs,viewportBackground:'#888888'},view('THEME'));
 assert.equal(p.tone,'light');assert.notEqual(p.backdrop,'transparent');
});

test('header foregrounds contrast with active, idle and grouped surfaces independently of canvas color',()=>{
 for(const header of ['#303030','#eeeeee','#888888'])for(const accent of ['#e9a15b','#ffffff','#151515','#477ba9']){
  const p={...prefs,viewportHeader:header,viewportAccent:accent,viewportText:'#dddddd'},palette=viewportHeaderContrast(p);
  for(const [foreground,background] of [[palette.text,header],[palette.activeText,palette.active],[palette.groupText,palette.group]]){
   const a=luminance(foreground),b=luminance(background);
   assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,header+' '+accent+' '+foreground+' / '+background);
  }
  assert.deepEqual(viewportHeaderContrast({...p,viewportBackground:'#000000'}),palette);
 }
});
