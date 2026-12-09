import {captureFleetModel,importFleetXml} from './capture.js';
import {fleet,loadFleet,subscribeFleet,addFleetAsset,removeFleetAsset,renameFleetAsset,updateFleetAssets} from './state.js';
import {fleetThumbnail} from './thumbnail.js';
import {textureLibrary} from '../avorion/lib/textures/textureLibrary.js';
import {assetLibraryContextMenu} from '../asset-library-actions.js';
import {readAssetFolders,parentFolder,saveAssetFolders,foldersIn} from '../asset-folders.js';
import {assetImportTile,groupAssetCards} from '../asset-import.js';
import {icon} from '../icons.js';

export function fleetImportToggle(node,changed=()=>{}){
 const toggle=document.createElement('button');toggle.type='button';toggle.className='icon-button fleet-import-thin';
 toggle.innerHTML=icon('thinBlocks');toggle.setAttribute('aria-label','Exclude 0 thickness blocks on Fleet import');
 toggle.title='Exclude thin blocks from Fleet imports using Preferences › Thin Block Threshold. Applies to new imports only.';
 const sync=()=>{toggle.setAttribute('aria-pressed',String(!!node.fleetExcludeThinBlocks));toggle.classList.toggle('active',!!node.fleetExcludeThinBlocks);};
 toggle.onclick=()=>{node.fleetExcludeThinBlocks=!node.fleetExcludeThinBlocks;sync();changed();};sync();return toggle;
}
export function mountFleetLibrary(host,scene,{importOptions=()=>({})}={}){
 host.classList.add('turret-library','fleet-library');let query='',path='',busy=false,message='',disposed=false;
 const run=async job=>{busy=true;message='Preparing fleet asset…';draw();try{await new Promise(r=>setTimeout(r,0));await job();message='';}catch(e){message=e.message;}finally{busy=false;if(!disposed)draw();}};
 const move=(id,folder)=>run(()=>{saveAssetFolders('fleet',foldersIn(fleet.assets,readAssetFolders('fleet')));return updateFleetAssets(fleet.assets.filter(a=>a.id===id).map(a=>({...a,folder})));});
 function draw(){
  if(disposed)return;host.replaceChildren();const grid=document.createElement('div');grid.className='turret-asset-grid';host.append(grid);
  for(const asset of fleet.assets.filter(a=>(a.folder||'')===path&&a.name.toLowerCase().includes(query.toLowerCase()))){
   const card=document.createElement('div');card.className='turret-asset-card';card.dataset.folder=asset.folder||'';
   const tile=document.createElement('button');tile.type='button';tile.className='turret-asset-tile';tile.dataset.assetId=asset.id;tile.setAttribute('aria-label',asset.name);tile.title=`${asset.blockCount.toLocaleString()} blocks · Drag to a Fleet slot`;tile.draggable=true;
   const canvas=document.createElement('canvas');tile.append(canvas);
   try{fleetThumbnail(canvas,asset);}catch(error){canvas.setAttribute('aria-label',asset.name+' preview unavailable');tile.title+=' · Preview unavailable: '+error.message;}
   tile.ondragstart=e=>{fleet.dragged=asset;e.dataTransfer.setData('application/x-avorion-fleet',asset.id);e.dataTransfer.effectAllowed='copyMove';window.dispatchEvent(new Event('fleet-drag-start'));};
   tile.ondragend=()=>{fleet.dragged=null;window.dispatchEvent(new Event('fleet-drag-end'));};
   const name=document.createElement('span');name.className='turret-asset-name';name.textContent=asset.name;name.tabIndex=0;name.title='Double-click to rename';
   const rename=()=>{const input=document.createElement('input');input.className='turret-asset-name-input';input.value=asset.name;input.setAttribute('aria-label','Rename '+asset.name);name.replaceWith(input);input.focus();input.select();let done=false;const finish=cancel=>{if(done)return;done=true;const value=input.value.trim();if(!cancel&&value&&value!==asset.name)void run(()=>renameFleetAsset(asset.id,value));else draw();};input.onblur=()=>finish(false);input.onkeydown=e=>{if(['Enter','Escape'].includes(e.key)){e.preventDefault();finish(e.key==='Escape');}};};
   name.ondblclick=rename;name.onkeydown=e=>{if(e.key==='F2'||e.key==='Enter'){e.preventDefault();rename();}};
   const remove=document.createElement('button');remove.type='button';remove.className='turret-asset-remove';remove.textContent='×';remove.setAttribute('aria-label','Remove '+asset.name+' from Fleet library');remove.title='Placed ships remain in the fleet';remove.onclick=()=>run(()=>removeFleetAsset(asset.id));
   card.assetActions={rename,remove:()=>run(()=>removeFleetAsset(asset.id)),up:()=>move(asset.id,parentFolder(asset.folder||''))};
   card.append(tile,name,remove);grid.append(card);
  }
  const add=document.createElement('button');add.type='button';add.className='turret-asset-tile turret-import';add.textContent='+';add.setAttribute('aria-label','Add Fleet asset');add.disabled=busy||!fleet.ready;grid.append(add);
  const extra={label:'From loaded model',glyph:'fleet',disabled:!scene.model,action:()=>{if(!busy&&scene.model)void run(async()=>{const asset=captureFleetModel(scene,importOptions());asset.folder=path;await addFleetAsset(asset);});}};
  const imports=assetImportTile(add,host,items=>{
   if(busy)return;const options=importOptions();
   return run(async()=>{const failures=[];for(const {file,folder} of items){try{const asset=await importFleetXml(file,options);asset.folder=folder;await addFleetAsset(asset);}catch(e){failures.push(file.name+': '+e.message);}}if(failures.length)throw Error(failures.join('; '));});
  },{path,assets:fleet.assets,move:asset=>move(asset.id,asset.folder),extraActions:[extra],renderThumbnail:fleetThumbnail});
  const navigate=next=>{path=next;draw();};
  groupAssetCards(grid,{path,navigate,assets:query?fleet.assets.filter(a=>a.name.toLowerCase().includes(query.toLowerCase())):fleet.assets,folders:query?[]:readAssetFolders('fleet'),move,dragType:'application/x-avorion-fleet'});
  imports.extra=[extra];assetLibraryContextMenu(host,{kind:'fleet',path,assets:fleet.assets,imports,navigate,save:updateFleetAssets,fail:error=>{message=error.message;draw();}});
  const status=document.createElement('p');status.className='panel-note';status.setAttribute('role','status');status.textContent=message||fleet.error||(!fleet.ready?'Loading Fleet…':'Saved in this browser · Drag ships into Fleet mode');host.append(status);
 }
 let priorAssets=fleet.assets,priorReady=fleet.ready,priorError=fleet.error;
 const stop=subscribeFleet(()=>{if(priorAssets!==fleet.assets||priorReady!==fleet.ready||priorError!==fleet.error){priorAssets=fleet.assets;priorReady=fleet.ready;priorError=fleet.error;draw();}}),stopTextures=textureLibrary.subscribe(draw);draw();const foldersChanged=e=>{if(e.detail==='fleet')draw();};document.addEventListener('asset-folders-changed',foldersChanged);void loadFleet();return {search(value){query=value;draw();},dispose(){disposed=true;stop();stopTextures();host.oncontextmenu=null;document.removeEventListener('asset-folders-changed',foldersChanged);}};
}
