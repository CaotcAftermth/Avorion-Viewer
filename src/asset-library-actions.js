import {foldersIn,liftFolder,readAssetFolders,saveAssetFolders} from './asset-folders.js';

function closeDialog(dialog){dialog.close();dialog.remove();}
export function duplicateAssetNotice(assets,kind,reveal){
 const dialog=document.createElement('dialog');dialog.className='asset-duplicate-dialog';dialog.setAttribute('aria-labelledby','duplicate-assets-title');
 const title=document.createElement('h2');title.id='duplicate-assets-title';title.textContent='Already in your Asset Library';dialog.append(title);
 for(const asset of assets){
  const row=document.createElement('p'),text=document.createElement('span'),link=document.createElement('button');
  text.textContent=`${asset.name} has already been added. Location: `;
  link.type='button';link.className='asset-location-link';link.setAttribute('role','link');link.textContent=`Asset Library / ${kind==='turrets'?'Turrets':'Components'} / ${asset.folder?asset.folder+' / ':''}${asset.name}`;
  link.onclick=()=>{closeDialog(dialog);reveal(asset);};row.append(text,link);dialog.append(row);
 }
 const done=document.createElement('button');done.type='button';done.textContent='Close';done.autofocus=true;done.onclick=()=>closeDialog(dialog);dialog.append(done);
 dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog(dialog);});document.body.append(dialog);dialog.showModal();return dialog;
}

function addFolder(kind,path,assets,navigate,fail){
 const dialog=document.createElement('dialog');dialog.className='asset-folder-dialog';dialog.setAttribute('aria-label','Add folder');
 dialog.innerHTML='<form><h2>Add folder</h2><p data-destination></p><label>Folder name <input name="folder" required maxlength="100" autocomplete="off"></label><p role="alert"></p><div class="dialog-actions"><button type="button">Cancel</button><button type="submit" class="primary">Add folder</button></div></form>';
 dialog.querySelector('[data-destination]').textContent='Inside: '+(path||'Asset Library');
 const input=dialog.querySelector('input'),error=dialog.querySelector('[role=alert]');
 dialog.querySelector('button[type=button]').onclick=()=>closeDialog(dialog);
 dialog.querySelector('form').onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name||/[\\/]/.test(name)||name==='.'||name==='..'){error.textContent='Enter a folder name without / or \\.';return;}try{const folders=foldersIn(assets,readAssetFolders(kind)),next=[path,name].filter(Boolean).join('/');if(folders.some(p=>p.toLocaleLowerCase()===next.toLocaleLowerCase())){error.textContent='A folder with this name already exists.';return;}saveAssetFolders(kind,[...folders,next]);closeDialog(dialog);navigate(path);}catch(e){error.textContent=e.message;fail?.(e);}};
 dialog.oncancel=e=>{e.preventDefault();closeDialog(dialog);};document.body.append(dialog);dialog.showModal();input.focus();
}

// Use the application's existing menu, focus handling, and keyboard navigation.
export function assetLibraryContextMenu(host,{kind,path,assets,imports,navigate,save,fail}){
 host.oncontextmenu=e=>{
  if(e.target.closest('input,textarea'))return;
  e.preventDefault();e.stopPropagation();
  const card=e.target.closest('.turret-asset-card'),folder=card?.classList.contains('asset-folder-card')?card.dataset.folder:null,asset=card?.assetActions;
  const noun=kind==='turrets'?'turret':kind==='fleet'?'Fleet model':'component',items=[];
  const create=target=>addFolder(kind,target,assets,navigate,fail);
  if(folder){
   items.push({label:'Open folder',action:()=>navigate(folder)},{label:'Add subfolder…',action:()=>create(folder)},
    {label:'Delete folder (move contents up)',action:async()=>{try{
     const folders=foldersIn(assets,readAssetFolders(kind));
     await save(assets.filter(a=>a.folder===folder||a.folder?.startsWith(folder+'/')).map(a=>({...a,folder:liftFolder(a.folder,folder)})));
     saveAssetFolders(kind,folders.filter(p=>p!==folder).map(p=>liftFolder(p,folder)));navigate(path);
    }catch(e){fail(e);}}});
  }else if(asset){
   if(asset.open)items.push({label:'Open '+noun,action:asset.open});
   items.push({label:'Rename '+noun+'…',action:asset.rename});
   if(card.dataset.folder)items.push({label:'Remove '+noun+' from folder (move up)',action:asset.up});
   items.push({label:'Remove '+noun,action:asset.remove});
  }
  if(items.length)items.push(null);
  items.push({label:'Add folder…',action:()=>create(path)},{label:'Import '+noun+' XML…',action:imports.files},{label:'Import folder…',action:imports.folder});
  items.push(...(imports.extra||[]));
  host.dispatchEvent(new CustomEvent('asset-library-context-menu',{bubbles:true,detail:{x:e.clientX,y:e.clientY,title:folder?.split('/').at(-1)||card?.querySelector('.turret-asset-name')?.textContent||'Asset Library',items}}));
 };
}
