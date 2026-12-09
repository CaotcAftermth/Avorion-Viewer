import {openSessionStore} from '../session-persistence.js';
import {FLEET_DEFAULTS,fleetLayout} from './core.js';
import {restoreFleetRenderCache} from './render-cache.js';

export const fleet={assets:[],sources:[],instances:[],settings:{...FLEET_DEFAULTS},document:null,selectedId:null,dragged:null,ready:false,error:''};
const store=openSessionStore(),listeners=new Set(),undo=[],redo=[];
let loading,writes=Promise.resolve();
export const subscribeFleet=fn=>{listeners.add(fn);return ()=>listeners.delete(fn);};
const emit=()=>listeners.forEach(fn=>fn());
const snapshot=()=>({...structuredClone({settings:fleet.settings,instances:fleet.instances,document:fleet.document}),sources:fleet.sources.slice()});
export const currentLayout=()=>fleetLayout(fleet.settings,fleet.instances,fleet.sources);
function persist(){
 const record={...structuredClone({settings:fleet.settings,instances:fleet.instances,document:fleet.document}),sourceIds:fleet.sources.map(a=>a.id)},assets=fleet.assets.map(({id,name,folder})=>({id,name,folder}));
 writes=writes.catch(()=>{}).then(()=>store.putMany([['fleet-library',assets],['fleet-scene',record]])).catch(error=>{fleet.error='Fleet could not be saved: '+error.message;emit();});
 emit();return writes;
}
export function loadFleet(){return loading??=Promise.all([store.get('fleet-library'),store.get('fleet-scene')]).then(async([assets,scene])=>{
 const ids=[...new Set([...(assets||[]).map(a=>a.id),...(scene?.sourceIds||[])])],records=new Map(await Promise.all(ids.map(async id=>[id,await store.get('fleet-asset:'+id)])));
 await Promise.all([...records.values()].filter(Boolean).map(restoreFleetRenderCache));
 fleet.assets=(assets||[]).filter(a=>records.has(a.id)&&records.get(a.id)).map(a=>({...records.get(a.id),name:a.name,folder:a.folder||''}));
 if(scene){fleet.settings={...FLEET_DEFAULTS,...scene.settings};fleet.instances=scene.instances||[];fleet.document=scene.document||null;fleet.sources=(scene.sourceIds||[]).map(id=>records.get(id)).filter(Boolean);}fleet.ready=true;emit();
 }).catch(error=>{fleet.error=error.message;fleet.ready=true;loading=null;emit();});}
export async function addFleetAsset(asset){await loadFleet();await store.put('fleet-asset:'+asset.id,asset);fleet.assets=[...fleet.assets,asset];await persist();return asset;}
export function removeFleetAsset(id){fleet.assets=fleet.assets.filter(a=>a.id!==id);return persist();}
export function renameFleetAsset(id,name){fleet.assets=fleet.assets.map(a=>a.id===id?{...a,name}:a);return persist();}
export function updateFleetAssets(updates){const byId=new Map(updates.map(a=>[a.id,a]));fleet.assets=fleet.assets.map(a=>byId.get(a.id)||a);return persist();}
export function changeFleet(update){
 undo.push(snapshot());if(undo.length>40)undo.shift();redo.length=0;update(fleet);
 fleet.sources=fleet.sources.filter(a=>fleet.instances.some(i=>i.assetId===a.id));return persist();
}
export function fleetHistory(forward=false){const from=forward?redo:undo,to=forward?undo:redo;if(!from.length)return;to.push(snapshot());Object.assign(fleet,from.pop());fleet.selectedId=null;return persist();}
export function selectFleet(id){fleet.selectedId=id;emit();}
export function placeFleet(asset,slot){
 if(!fleet.ready||slot<0||slot>=fleet.settings.count||fleet.instances.some(i=>i.slot===slot))return false;
 changeFleet(f=>{if(!f.sources.some(a=>a.id===asset.id))f.sources=[...f.sources,asset];const instance={id:crypto.randomUUID(),assetId:asset.id,slot,offset:[0,0,0],rotation:[0,0,0]};f.instances=[...f.instances,instance];f.selectedId=instance.id;});return true;
}
export function removeFleetInstance(){if(!fleet.selectedId)return;changeFleet(f=>{f.instances=f.instances.filter(i=>i.id!==f.selectedId);f.selectedId=null;});}
export function fleetSaved(){return writes;}
export function setFleetDocumentName(name){fleet.document={name};return persist();}
export async function openFleetScene(restored){
 await loadFleet();await writes;
 // Imported sources have fresh IDs, so an existing library asset/cache cannot
 // be overwritten. Opening a scene does not populate the reusable library.
 await store.putMany(restored.sources.map(a=>['fleet-asset:'+a.id,a]));
 await changeFleet(f=>{f.settings=restored.settings;f.instances=restored.instances;f.sources=restored.sources;f.document={name:restored.name};f.selectedId=null;f.dragged=null;});
 if(fleet.error)throw Error(fleet.error);
}
