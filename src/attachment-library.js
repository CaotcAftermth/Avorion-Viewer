import {mountTurretLibrary} from './turrets/library.js';
import {mountComponentLibrary} from './components/library.js';
import {mountFleetLibrary} from './fleet/library.js';
export const ASSET_KINDS=[['turrets','Turrets'],['components','Components'],['fleet','Fleet']];
// The Turrets / Components switch lives in the Asset Library header (see app.js);
// the body shows one asset grid at a time.
export function mountAttachmentLibrary(host,node,scene,changed){
 let controller;
 const reveal=()=>{node.assetQuery='';const input=host.closest('.area,.quick-asset-library')?.querySelector('.asset-library-search');if(input)input.value='';};
 function show(kind){controller?.dispose();host.replaceChildren();host.classList.remove('turret-library','component-library','fleet-library');node.assetKind=kind;controller=kind==='fleet'?mountFleetLibrary(host,scene,{importOptions:()=>({excludeThinBlocks:!!node.fleetExcludeThinBlocks,thinBlockThreshold:scene.thinBlockThreshold??.01})}):kind==='components'?mountComponentLibrary(host,changed,{externalSearch:true,reveal}):mountTurretLibrary(host,changed,{scene,reveal});controller.search(node.assetQuery||'');}
 show(ASSET_KINDS.some(([kind])=>kind===node.assetKind)?node.assetKind:'turrets');
 return {assetAreaId:node.id,show,search(query){node.assetQuery=query;controller.search(query);},sync:()=>controller?.sync?.(),dispose:()=>controller?.dispose()};
}

export function assetSearch(value,change){
 const input=document.createElement('input');input.type='search';input.className='asset-library-search';input.placeholder='Search assets';input.setAttribute('aria-label','Search assets');input.value=value||'';input.oninput=()=>change(input.value);return input;
}
