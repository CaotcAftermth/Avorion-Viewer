import {CAMERA_PRESETS,cameraPreset} from './showcase.js';
import {presetAdjustment} from './camera-adjustments.js';
import {numericEditing} from '../numeric-field.js';
export const CAMERA_PREFERENCES_KEY='avorion-viewer.turret-camera-presets.v1';
function normalize(value){const result={};for(const [key,config] of Object.entries(value||{})){const id=cameraPreset(key);if(id!=='manual'&&CAMERA_PRESETS.includes(id)&&config&&typeof config==='object')result[id]=presetAdjustment(config);}return result;}
export function applyCameraPreferences(asset,storage){
 let saved;try{const raw=storage.getItem(CAMERA_PREFERENCES_KEY);if(raw!==null){const record=JSON.parse(raw);if(record?.version===1&&record.presets&&typeof record.presets==='object')saved=normalize(record.presets);}}catch{}
 if(saved!==undefined){asset.simulation??={};asset.simulation.cameraPresets=structuredClone(saved);}
 else if(Object.keys(asset.simulation?.cameraPresets||{}).length){try{storage.setItem(CAMERA_PREFERENCES_KEY,JSON.stringify({version:1,presets:normalize(asset.simulation.cameraPresets)}));}catch{}}
}
export function persistCameraPreferences(runtime,storage){
 let previous=JSON.stringify(normalize(runtime.settings.cameraPresets));
 const sync=()=>{if(numericEditing())return;const presets=normalize(runtime.settings.cameraPresets),next=JSON.stringify(presets);if(next===previous)return;try{storage.setItem(CAMERA_PREFERENCES_KEY,JSON.stringify({version:1,presets}));previous=next;}catch{}};
 const stop=runtime.observe(sync);return()=>{sync();stop();};
}
