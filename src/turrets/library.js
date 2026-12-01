import {foldersIn,parentFolder,readAssetFolders,saveAssetFolders} from '../asset-folders.js';
import {assetLibraryContextMenu,duplicateAssetNotice} from '../asset-library-actions.js';
import {assetImportTile,groupAssetCards} from '../asset-import.js';
import {revisedAsset} from '../attachments/lifecycle.js';
import {openTurretWorkspace} from './workspace.js';
import {thumbnail} from './thumbnail.js';
import {importTurretXml} from './core.js';
import {findMatchingTurret} from './embedded.js';
const listeners=new Set();
export const turretLibrary={assets:[],selectedId:null};
let database;
function db(){return database??=new Promise((resolve,reject)=>{const r=indexedDB.open('avorion-viewer.turret-assets.v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('assets',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Turret storage is blocked by another tab.'));});}
async function records(asset,remove=false){const database=await db();return new Promise((resolve,reject)=>{const tx=database.transaction('assets',asset?'readwrite':'readonly'),store=tx.objectStore('assets'),r=asset?(remove?store.delete(asset.id):store.put(asset)):store.getAll();tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error||Error('Turret storage failed.'));tx.onerror=()=>{};});}
let ready;
export async function loadTurretLibrary(){
  await (ready??=records().then(assets=>{turretLibrary.assets=assets;emit();}).catch(error=>{ready=null;throw error;}));
  return turretLibrary.assets;
}
let additions=Promise.resolve();
export function addTurretAsset(asset,{force=false}={}){
  const operation=additions.then(async()=>{
    await loadTurretLibrary();
    const existing=findMatchingTurret(turretLibrary.assets,asset);
    if(existing&&!force)return existing;
    asset=revisedAsset(asset);await records(asset);turretLibrary.assets.push(asset);emit();return asset;
  });
  additions=operation.catch(()=>{});return operation;
}
const emit=(selectionOnly=false)=>listeners.forEach(fn=>fn(selectionOnly));
export function openTurretProject(asset,changed=()=>{}){
  return openTurretWorkspace(asset,async draft=>{
    const copy=await addTurretAsset({...draft,id:crypto.randomUUID()},{force:true});
    turretLibrary.selectedId=copy.id;emit();changed();
  });
}
export function mountTurretLibrary(host,changed,{scene,reveal=()=>{}}={}){
  host.classList.add('turret-library');let error='',busy=false,disposed=false,query='',folderPath='',duplicates=[];
  const fail=e=>{error=e.message;draw();};
  const navigate=path=>{folderPath=path;draw();};
  const save=async updates=>{for(const next of updates)await records(next);const byId=new Map(updates.map(a=>[a.id,a]));turretLibrary.assets=turretLibrary.assets.map(a=>byId.get(a.id)||a);emit();changed();};
  const move=async(id,folder)=>{try{const asset=turretLibrary.assets.find(a=>a.id===id);if(!asset||asset.folder===folder)return;saveAssetFolders('turrets',foldersIn(turretLibrary.assets,readAssetFolders('turrets')));await save([{...asset,folder}]);}catch(e){fail(e);}};
  const revealAsset=asset=>{if(disposed)return;folderPath=asset.folder||'';query='';turretLibrary.selectedId=asset.id;reveal();draw();emit(true);changed();const tile=[...host.querySelectorAll('[data-asset-id]')].find(t=>t.dataset.assetId===asset.id);tile?.scrollIntoView({block:'nearest'});tile?.focus();};
  const draw=(selectionOnly=false)=>{
    if(selectionOnly){for(const tile of host.querySelectorAll('[data-asset-id]'))tile.setAttribute('aria-pressed',String(tile.dataset.assetId===turretLibrary.selectedId));return;}
    if(disposed)return;const scrollTop=host.scrollTop,scrollLeft=host.scrollLeft;host.replaceChildren();const grid=document.createElement('div');grid.className='turret-asset-grid';host.append(grid);
    for(const asset of turretLibrary.assets.filter(asset=>query.toLowerCase().trim().split(/\s+/).filter(Boolean).every(term=>[asset.name,asset.folder,...(asset.tags||[])].some(value=>String(value||'').toLowerCase().includes(term))))){
      const card=document.createElement('div');card.className='turret-asset-card';
      const tile=document.createElement('button');tile.className='turret-asset-tile';tile.dataset.assetId=asset.id;tile.setAttribute('aria-label',asset.name);tile.setAttribute('aria-pressed',String(asset.id===turretLibrary.selectedId));tile.draggable=true;
      tile.ondragstart=e=>{if(!dragImage.complete||!dragImage.naturalWidth){e.preventDefault();return;}turretLibrary.dragged=asset;e.dataTransfer.setData('application/x-avorion-turret',asset.id);e.dataTransfer.effectAllowed='copyMove';e.dataTransfer.setDragImage(dragImage,dragImage.naturalWidth/2,dragImage.naturalHeight/2);window.dispatchEvent(new Event('turret-drag-start'));};
      tile.ondragend=()=>{turretLibrary.dragged=null;window.dispatchEvent(new Event('turret-drag-end'));};
      const preview=document.createElement('canvas');preview.width=120;preview.height=80;tile.append(preview);thumbnail(preview,asset);
      // An image uses its decoded bitmap for native dragging, rather than a
      // DOM snapshot that can include the card's background and sibling controls.
      const dragCanvas=document.createElement('canvas');dragCanvas.width=120;dragCanvas.height=80;
      dragCanvas.getContext('2d').drawImage(preview,0,0,120,80);
      const dragImage=new Image();dragImage.src=dragCanvas.toDataURL('image/png');
      tile.onclick=()=>{turretLibrary.selectedId=asset.id;emit(true);changed();};
      tile.ondblclick=()=>openTurretWorkspace(asset,async draft=>{await updateTurretAsset(draft);changed();});
      const name=document.createElement('span');name.className='turret-asset-name';name.textContent=asset.name;name.tabIndex=0;name.title='Double-click or double-tap to rename; F2 also renames';
      let editing=false,lastTap=0;
      const rename=()=>{
        if(editing)return;editing=true;tile.draggable=false;
        const input=document.createElement('input');input.className='turret-asset-name-input';input.value=asset.name;input.maxLength=100;input.setAttribute('aria-label','Rename '+asset.name);name.replaceWith(input);input.focus();input.select();
        let finished=false;
        const finish=async(cancel=false)=>{
          if(finished)return;finished=true;
          const value=input.value.trim();
          if(cancel||!value||value===asset.name){input.replaceWith(name);editing=false;tile.draggable=true;name.focus();return;}
          input.disabled=true;
          try{const next={...asset,name:value};await records(next);turretLibrary.assets=turretLibrary.assets.map(a=>a.id===next.id?next:a);emit();changed();}catch(e){error=e.message;draw();}
        };
        input.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();finish(e.key==='Escape');}};input.onblur=()=>finish();
      };
      name.ondblclick=rename;name.onkeydown=e=>{if(e.key==='F2'||e.key==='Enter'){e.preventDefault();rename();}};
      name.onpointerup=e=>{if(e.pointerType==='touch'){const now=performance.now();if(lastTap&&now-lastTap<400)rename();lastTap=now;}};
      const remove=document.createElement('button');remove.className='turret-asset-remove';remove.textContent='×';remove.setAttribute('aria-label','Remove '+asset.name+' from library');remove.title='Remove from library; mounted copies remain on ships';
      remove.onclick=async()=>{const count=(scene?.model?.turretMounts||[]).filter(m=>m.assetId===asset.id||m.asset?.id===asset.id||m.source?.assetId===asset.id||m.asset?.blocks&&findMatchingTurret([asset],m.asset)).length;if(count&&!await confirmMountedAssetRemoval(asset.name,count))return;remove.disabled=true;try{saveAssetFolders('turrets',foldersIn(turretLibrary.assets,readAssetFolders('turrets')));await records(asset,true);turretLibrary.assets=turretLibrary.assets.filter(a=>a.id!==asset.id);if(turretLibrary.selectedId===asset.id)turretLibrary.selectedId=null;emit();changed();}catch(e){error=e.message;draw();}};
      card.assetActions={open:tile.ondblclick,rename,remove:remove.onclick,up:()=>move(asset.id,parentFolder(asset.folder||''))};
      card.dataset.folder=asset.folder||'';card.append(tile,name,remove);grid.append(card);
    }
    const add=document.createElement('button');add.className='turret-asset-tile turret-import';add.textContent='+';add.title='Import turret XML';add.setAttribute('aria-label','Import turret XML');add.disabled=busy;grid.append(add);
  groupAssetCards(grid,{path:folderPath,navigate,assets:turretLibrary.assets,move,folders:readAssetFolders('turrets')});
  const imports=assetImportTile(add,host,async items=>{
   if(busy)return;busy=true;error='';duplicates=[];draw();let imported=0,skipped=0;const failures=[];
   try{for(const {file,folder} of items){try{const asset=importTurretXml(await file.text(),file.name,crypto.randomUUID());asset.folder=folder;const saved=await addTurretAsset(asset);turretLibrary.selectedId=saved.id;if(saved.id===asset.id)imported++;else{skipped++;if(!duplicates.some(a=>a.id===saved.id))duplicates.push(saved);}}catch(e){failures.push(file.name+': '+e.message);}}changed();}
   finally{busy=false;error=`Imported ${imported}, already in library ${skipped}, failed ${failures.length}.`+(failures.length?' '+failures.join('; '):'');draw();}
   if(duplicates.length&&!disposed)duplicateAssetNotice(duplicates,'turrets',revealAsset);
  },{path:folderPath,assets:turretLibrary.assets,move:async asset=>move(asset.id,asset.folder)});
    const status=document.createElement('p');status.className='panel-note';status.setAttribute('role','status');status.textContent=error||(busy?'Importing turret…':'Turret assets · Saved in this browser');host.append(status);
    assetLibraryContextMenu(host,{kind:'turrets',path:folderPath,assets:turretLibrary.assets,imports,navigate,save,fail});
    host.scrollTop=scrollTop;host.scrollLeft=scrollLeft;
  };
  const foldersChanged=e=>{if(e.detail==='turrets')draw();};document.addEventListener('asset-folders-changed',foldersChanged);
  listeners.add(draw);draw();loadTurretLibrary().catch(e=>{error=e.message;draw();});
  return {search(value){query=value;draw();},dispose(){disposed=true;listeners.delete(draw);host.oncontextmenu=null;document.removeEventListener('asset-folders-changed',foldersChanged);}};
}

export async function updateTurretAsset(draft){await loadTurretLibrary();const next=revisedAsset(draft,turretLibrary.assets.find(a=>a.id===draft.id));await records(next);turretLibrary.assets=turretLibrary.assets.map(a=>a.id===next.id?next:a);emit();return next;}

function confirmMountedAssetRemoval(name,count){
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','Remove mounted turret asset');
  dialog.innerHTML='<h2>Remove turret from library?</h2><p></p><div class="dialog-actions"><button type="button" data-cancel autofocus>Keep asset</button><button type="button" data-remove>Remove from library</button></div>';
  dialog.querySelector('p').textContent=`${name} has ${count} mounted ${count===1?'copy':'copies'} on the current model. Mounted copies will remain on the model, but their library source will be removed.`;
  const close=value=>{dialog.close();dialog.remove();resolve(value);};
  dialog.querySelector('[data-cancel]').onclick=()=>close(false);dialog.querySelector('[data-remove]').onclick=()=>close(true);dialog.oncancel=e=>{e.preventDefault();close(false);};
  document.body.append(dialog);dialog.showModal();
 });
}
