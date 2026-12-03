import {resolveTextureNames} from './avorion/lib/textures/shadingMap.js';
import {validateSetup} from './components/core.js';
import {makeModel,parseAvorionXml,placeImportedModel} from './block-model.js';
import {exportPaintedXml} from './color-workshop.js';
import {applyBlockColors, blockIndex, secondaryColor} from './block-colors.js';
import {upgradeGalleryColors} from './block-gallery.js';

// Keep large models and original texture blobs out of synchronous localStorage.
export function openSessionStore(factory=globalThis.indexedDB){
  let database;
  function open(){
    return database??=new Promise((resolve,reject)=>{
      if(!factory){reject(new Error('Browser storage is unavailable.'));return;}
      const request=factory.open('avorion-viewer.assets.v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('assets');
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(new Error('Close other viewer tabs to enable local asset storage.'));
      request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db);};
    });
  }
  async function transaction(key,value,write){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('assets',write?'readwrite':'readonly'),store=tx.objectStore('assets');
      const request=write?store.put(value,key):store.get(key);
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error||new Error('Local asset storage failed.'));
      tx.onerror=()=>{};
    });
  }
  async function putMany(entries){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('assets','readwrite'),store=tx.objectStore('assets');for(const [key,value] of entries)store.put(value,key);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||Error('Local asset storage failed.'));tx.onerror=()=>{};});}
  return {get:key=>transaction(key,undefined,false),put:(key,value)=>transaction(key,value,true),putMany};
}

// Weapon Coverage display settings and the comparison baseline travel with the
// ship session, like the per-turret aiming assumptions stored on each mount.
export function coverageSnapshot(scene){
  return {options:scene.weaponCoverage?structuredClone(scene.weaponCoverage):null,show:!!scene.showFireCoverage,direction:scene.fireDirection||null,baseline:scene.coverageBaseline||null};
}
export function paintSnapshot(model){
  const blocks=blockIndex(model), edits=[];
  for(const [id,mask] of model.colorOverrides||[]){
    const block=blocks.get(id);
    if(!block?.el)continue;
    const edit={id};
    if(mask&1 && block.color!==(block.el.getAttribute('color')??'ff808080').toLowerCase())edit.color=block.color;
    const secondary=secondaryColor(block);
    if(mask&2 && secondary!==block.el.getAttribute('secondaryColor')?.toLowerCase())edit.secondaryColor=secondary??null;
    if(Object.keys(edit).length>1)edits.push(edit);
  }
  return edits;
}

export function snapshotModel(scene,{portable=false}={}){
  if(!scene.loaded||!scene.model)return {version:1,empty:true};
  const model=scene.model;
  const source=model.doc?model.sourceXml:undefined;
  const regions=scene.regions?.length?structuredClone(scene.regions):undefined;
  const hidden=scene.regionDisplay?.applied===scene.hiddenIds?scene.regionDisplay?.restore:scene.hiddenIds;
  return {version:1,preview:!!scene.preview,fileName:model.fileName,fileSize:model.fileSize,
    opacityOverrides:Object.fromEntries(model.blocks.filter(b=>Number.isFinite(b.opacity)).map(b=>[b.id,b.opacity])),turretMounts:model.turretMounts,componentSetup:model.componentSetup,placementOffset:model.placementOffset,placement:model.placement,
    // Keep legacy recovery readable by older builds. Portable files store the source only once.
    xml:model.doc&&!portable?exportPaintedXml(model):undefined, sourceXml:source, paint:source?paintSnapshot(model):undefined,
    blocks:model.doc?undefined:model.blocks.map(({el,itemEl,...block})=>block),coverage:coverageSnapshot(scene),
    regions,hiddenIds:hidden?.size?[...hidden]:undefined,project:scene.project||undefined,projectViews:scene.projectViews||undefined,inspectionViews:scene.inspectionViews||undefined};
}
function restoreCoverage(saved){
  if(!saved||typeof saved!=='object')return {};
  const options=saved.options&&typeof saved.options==='object'&&!Array.isArray(saved.options)?saved.options:undefined;
  return {...(options?{weaponCoverage:options}:{}),...(saved.show?{showFireCoverage:true}:{}),...(saved.direction?{fireDirection:String(saved.direction)}:{}),...(saved.baseline&&typeof saved.baseline==='object'?{coverageBaseline:saved.baseline}:{})};
}
export function restoreModel(record){
  if(record?.version!==1)throw new Error('Saved model version is not supported.');
  if(record.empty)return {model:null,loaded:false,preview:false};
  let model;
  const xml=record.sourceXml??record.xml;
  if(typeof xml==='string'){
    model=parseAvorionXml(xml,record.fileName,record.fileSize);
    placeImportedModel(model,record.placement||'imported');
    if(record.sourceXml&&record.paint?.length){
      applyBlockColors({model},record.paint.map(edit=>edit.secondaryColor===null?{...edit,secondaryColor:undefined}:edit),{writeXml:false});
    }
  }else{
    if(!Array.isArray(record.blocks)||!record.blocks.length||record.blocks.some(b=>!['x','y','z'].every(a=>Number.isFinite(b.position?.[a])&&Number.isFinite(b.size?.[a]))))throw new Error('Saved model data is invalid.');
    model=makeModel(record.blocks,record.fileName);
    if(record.preview)upgradeGalleryColors(model);
  }
  for(const block of model.blocks){const opacity=record.opacityOverrides?.[block.id];if(Number.isFinite(opacity))block.opacity=Math.max(0,Math.min(1,opacity));}
  if(Array.isArray(record.turretMounts))model.turretMounts=record.turretMounts;
  if(record.componentSetup)model.componentSetup=validateSetup(record.componentSetup);
  if(!model.doc&&record.placementOffset)model.placementOffset=record.placementOffset;
  return {model,loaded:true,preview:!!record.preview,...restoreCoverage(record.coverage),
    ...(record.regions?{regions:record.regions}:{}),...(record.hiddenIds?{hiddenIds:new Set(record.hiddenIds)}:{}),
    ...(record.project?{project:record.project}:{}),...(record.projectViews?{projectViews:record.projectViews}:{}),...(record.inspectionViews?{inspectionViews:record.inspectionViews}:{})};
}

// gate(record) runs before a saved model is restored and resolves to
// {model,textures}: false holds that part back (crash recovery).
export function createSessionPersistence({scene,textures,restored,onError,gate,store=openSessionStore()}){
  let ready=false,stopped=false,timer,lastScene,lastTextures=null,failed=false;
  const recoveryState=()=>[scene.model,scene.model?.componentSetup,scene.loaded,scene.appearanceRevision,scene.regions,scene.hiddenIds,scene.project,scene.projectViews,scene.inspectionViews,coverageKey()];
  const coverageKey=()=>{try{return JSON.stringify(coverageSnapshot(scene));}catch{return null;}};
  const report=error=>{if(!failed)onError(error);failed=true;};
  let persistAsked=false;
  // Ask once for persistent storage so the browser does not evict saved assets under disk pressure.
  const keep=()=>{if(persistAsked)return;persistAsked=true;try{void globalThis.navigator?.storage?.persist?.().catch(()=>{});}catch{}};
  const save=(key,value)=>store.put(key,value).catch(report);
  const picked=()=>[...textures.blobs].map(([name,blob])=>({name,blob,file:textures.sourceOf.get(name)?.file||name+'.png',source:textures.sourceOf.get(name)?.source||'folder'}));
  function saveTextures(){
    if(!ready||textures.scanning)return;
    const files=picked();
    if(lastTextures&&files.length===lastTextures.length&&files.every((f,i)=>f.name===lastTextures[i].name&&f.blob===lastTextures[i].blob))return;
    lastTextures=files;if(files.length)keep();void save('textures',files);
  }
  function flush(){
    clearTimeout(timer);if(!ready)return;
    const current=recoveryState();
    if(lastScene&&current.every((value,i)=>value===lastScene[i]))return;
    try{
      const record=snapshotModel(scene);
      lastScene=current;
      void store.put('model',record).catch(error=>{if(lastScene===current)lastScene=null;report(error);});
    }catch(error){report(error);}
  }
  function changed(){if(ready){clearTimeout(timer);timer=setTimeout(flush,250);}}
  async function start(){
    const initialModel=scene.model,initialGeneration=textures.generation;
    const [modelResult,textureResult]=await Promise.allSettled([store.get('model'),store.get('textures')]);
    if(stopped)return;
    let plan={model:true,textures:true};
    if(gate&&modelResult.status==='fulfilled'&&modelResult.value!==undefined&&!modelResult.value?.empty){
      try{plan={model:true,textures:true,...await gate(modelResult.value)};}catch(error){report(error);}
      if(stopped)return;
    }
    // A held-back texture set stays saved: start from it so the empty library is not written over it.
    if(!plan.textures&&textureResult.status==='fulfilled'&&Array.isArray(textureResult.value))lastTextures=[];
    let pendingModel,texturesRestored=false;
    if(modelResult.status==='fulfilled'){
      if(plan.model&&modelResult.value!==undefined&&scene.model===initialModel){try{pendingModel=restoreModel(modelResult.value);}catch(error){report(error);}}
    }else report(modelResult.reason);
    // Restore texture pixels before exposing the model, avoiding an untextured build.
    if(textureResult.status==='fulfilled'){
      if(plan.textures&&Array.isArray(textureResult.value)&&textures.generation===initialGeneration&&!picked().length){
        try{await textures.loadFiles(textureResult.value.map(f=>new File([f.blob],f.file,{type:f.blob.type})),{retainUndecoded:true,sources:new Map(textureResult.value.map(f=>[f.file,f.source||'folder'])),previewNames:textures.nativeQuality&&pendingModel?.model?new Set(pendingModel.model.blocks.flatMap(b=>Object.values(resolveTextureNames(b.typeIndex,b.materialIndex)))):null});texturesRestored=true;}catch(error){report(error);}
      }
    }else report(textureResult.reason);
    if(stopped)return;
    if(pendingModel&&scene.model===initialModel){
      Object.assign(scene,pendingModel);lastScene=recoveryState();scene.revision++;
      restored('model',{texturesPending:texturesRestored});
    }
    if(texturesRestored)restored('textures');
    ready=true;textures.subscribe(saveTextures);
    // Observe clear/unload and all import entry points through the shared library.
    if(stopped)return;
    saveTextures();flush();
  }
  return {start,changed,flush,stop(){flush();stopped=true;ready=false;clearTimeout(timer);}};
}
