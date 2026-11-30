import {diagnosticStart,diagnosticClock,diagnosticPhase,diagnosticEnd,diagnosticFailure} from '../performance-diagnostics.js';
import {textureLibrary} from '../game-renderer.js';
import {reportError} from '../app-log.js';
import {captureTurretProject, downloadSave, PROJECT_EXTENSION} from '../project-files.js';

// A separate document gives the full app its own scene, menus, shortcuts, and GPU lifecycle.
export function openTurretWorkspace(asset,save){
 const dialog=document.createElement('dialog');dialog.className='turret-workspace';dialog.setAttribute('aria-label','Turret workspace');
 dialog.innerHTML='<header><h2></h2><span>Asset draft</span></header><iframe class="turret-app-frame" title="Turret editor workspace"></iframe><footer><span role="status">Loading workspace…</span><button data-cancel>Cancel</button><button data-export disabled>Download editable project</button><button data-media disabled>Export Turret</button><button data-save disabled>Save asset</button></footer>';
 dialog.querySelector('h2').textContent=asset.name;const frame=dialog.querySelector('iframe'),status=dialog.querySelector('[role=status]'),saveButton=dialog.querySelector('[data-save]'),exportButton=dialog.querySelector('[data-export]');
 let editor=null,closed=false,saving=false,initialSnapshot,closePrompt=null;
 function dismissClosePrompt(){const prompt=closePrompt;closePrompt=null;try{prompt?.close();}finally{prompt?.remove();}}
 function confirmClose(snapshotError){
  if(closePrompt)return;
  const prompt=document.createElement('dialog');prompt.className='turret-close-confirm';prompt.setAttribute('role','alertdialog');prompt.setAttribute('aria-label','Unsaved turret changes');
  prompt.innerHTML='<h2>Save changes before closing?</h2><p>Your turret has unsaved changes.</p><p role="status"></p><div class="dialog-actions"><button data-keep>Keep editing</button><button data-discard>Discard changes</button><button data-save-close class="primary">Save and close</button></div>';
  if(snapshotError)prompt.querySelector('[role=status]').textContent='The draft could not be inspected. You can keep editing or discard it.';
  prompt.querySelector('[data-keep]').onclick=dismissClosePrompt;
  prompt.querySelector('[data-discard]').onclick=()=>close(true);
  prompt.querySelector('[data-save-close]').onclick=saveAndClose;
  prompt.oncancel=e=>{e.preventDefault();if(!saving)dismissClosePrompt();};
  document.body.append(prompt);closePrompt=prompt;prompt.showModal();
 }
 function close(force=false){
  if(closed||saving)return;
  if(!force&&editor){
   try{if(JSON.stringify(editor.snapshot())!==initialSnapshot){confirmClose();return;}}
   catch(error){confirmClose(error);reportError(error,'TURRET');return;}
  }
  closed=true;let cleanupError;
  try{dismissClosePrompt();editor?.dispose();}
  catch(error){cleanupError=error;}
  finally{try{dialog.close();}finally{dialog.remove();}}
  // Renderer cleanup must never strand an already-closed editor on screen.
  if(cleanupError)reportError(cleanupError,'TURRET');
 }
 dialog.addEventListener('click',event=>{const bounds=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom))close();});
 dialog.querySelector('[data-media]').onclick=()=>editor?.exportTurret();
 dialog.querySelector('[data-cancel]').onclick=()=>close();dialog.oncancel=e=>{e.preventDefault();close();};
 async function saveAndClose(){if(!editor||saving)return;saving=true;saveButton.disabled=true;closePrompt?.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='Saving asset…';try{await save(editor.snapshot());saving=false;close(true);}catch(error){reportError(error,'TURRET');status.textContent=error.message;if(closePrompt)closePrompt.querySelector('[role=status]').textContent=error.message;saving=false;saveButton.disabled=false;closePrompt?.querySelectorAll('button').forEach(b=>b.disabled=false);}}
 saveButton.onclick=saveAndClose;
 exportButton.onclick=()=>{const op=diagnosticStart('export','turret avproject');try{const start=diagnosticClock(),record=captureTurretProject(editor.snapshot());diagnosticPhase('project snapshot created',op,start);downloadSave(record,record.name,PROJECT_EXTENSION,op);diagnosticEnd(op);status.textContent='Project download started.';}catch(error){diagnosticFailure(op,error);reportError(error,'TURRET');status.textContent=error.message;}};
 frame.onload=async()=>{try{const files=[...textureLibrary.blobs].map(([name,blob])=>new File([blob],textureLibrary.sourceOf.get(name)?.file||name+'.png',{type:blob.type}));const configured=await frame.contentWindow.assetWorkspace.configure(structuredClone(asset),files,{images:textureLibrary.images,blobs:textureLibrary.blobs,sourceOf:textureLibrary.sourceOf,resolution:textureLibrary.resolution});if(closed){configured.dispose();return;}editor=configured;initialSnapshot=JSON.stringify(editor.snapshot());status.textContent='Save asset keeps your model, showcase and output settings.';saveButton.disabled=exportButton.disabled=dialog.querySelector('[data-media]').disabled=false;}catch(error){reportError(error,'TURRET');if(!closed)status.textContent=error.message;}};
 const url=new URL('./index.html',document.baseURI);url.searchParams.set('editor','turret');frame.src=url.href;
 document.body.append(dialog);dialog.showModal();return {close};
}
