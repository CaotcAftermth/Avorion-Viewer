import {FLEET_DEFAULTS} from './core.js';
export const FLEET_EXTENSION='.avfleet';
const fail=()=>{throw Error('Invalid Fleet Scene file.');};
const vector=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const text=v=>typeof v==='string'&&v.length>0&&v.length<=120;
const enums={layout:['linear','grid','formation','turntable'],facing:['parallel','outward'],spacing:['bounds','centers'],horizontal:['bow','center'],vertical:['floor','center']};
function settings(raw){
 if(!raw||typeof raw!=='object')fail();const out={...FLEET_DEFAULTS};
 for(const key of Object.keys(out))if(raw[key]!==undefined){
  const value=raw[key];
  if(enums[key]?!enums[key].includes(value):typeof out[key]==='boolean'?typeof value!=='boolean':!Number.isFinite(value)||value<(['count','columns'].includes(key)?1:0)||value>(['count','columns'].includes(key)?1000:1000000)||(['count','columns'].includes(key)&&!Number.isInteger(value)))fail();
  out[key]=value;
 }return out;
}
function assetCopy(asset,portable,budget,depth=0){
 if(depth>8||!asset||asset.version!==1||!text(asset.id)||!text(asset.name)||!vector(asset.size)||asset.size.some(v=>v<0)||!vector(asset.origin))fail();
 const records=asset.records;
 if(!(Array.isArray(records)||records instanceof Float64Array)||!records.length||records.length%15||!records.every(Number.isFinite))fail();
 budget.blocks+=records.length/15;if(budget.blocks>1000000)fail();
 for(let i=0;i<records.length;i+=15)if([3,4,5].some(a=>records[i+a]<0))fail();
 const parts=asset.parts||[];if(!Array.isArray(parts)||parts.length>1000)fail();
 const out={version:1,id:portable?asset.id:crypto.randomUUID(),name:asset.name,size:[...asset.size],origin:[...asset.origin],records:portable?Array.from(records):new Float64Array(records),blockCount:records.length/15};
 if(asset.textureAssignment)out.textureAssignment=structuredClone(asset.textureAssignment);
 if(typeof asset.shipName==='string')out.shipName=asset.shipName;
 if(parts.length){out.parts=parts.map(p=>{if(!vector(p.matrix,16))fail();return {matrix:[...p.matrix],asset:assetCopy(p.asset,portable,budget,depth+1)};});out.blockCount+=out.parts.reduce((sum,p)=>sum+p.asset.blockCount,0);}
 return out;
}
function viewCopy(view,depth=0){
 if(!view)return null;
 if(typeof view!=='object'||Array.isArray(view)||depth>1)fail();
 for(const key of ['yaw','pitch','roll','zoom','panX','panY','orthographicDistance'])if(view[key]!==undefined&&!Number.isFinite(view[key]))fail();
 if(view.target!==undefined&&!vector(view.target)||view.projection!==undefined&&!['perspective','orthographic'].includes(view.projection)||view.zoom!==undefined&&view.zoom<=0)fail();
 const copy=structuredClone(view);if(view.fleetCamera!==undefined)copy.fleetCamera=viewCopy(view.fleetCamera,depth+1);return copy;
}
export function captureFleetScene(fleet,view,name='Fleet Scene'){
 if(!text(name))fail();const used=new Set(fleet.instances.map(i=>i.assetId)),budget={blocks:0};
 const record={format:'avorion-fleet-scene',version:1,name,settings:settings(fleet.settings),assets:fleet.sources.filter(a=>used.has(a.id)).map(a=>assetCopy(a,true,budget)),instances:structuredClone(fleet.instances),view:viewCopy(view)};
 // The same validation applies to outgoing and incoming documents.
 restoreFleetScene(record);return record;
}
export function restoreFleetScene(record){
 if(record?.format!=='avorion-fleet-scene'||record.version!==1||!text(record.name)||!Array.isArray(record.assets)||record.assets.length>1000||!Array.isArray(record.instances)||record.instances.length>1000)fail();
 const options=settings(record.settings),budget={blocks:0},ids=new Map(),sources=record.assets.map(a=>{if(ids.has(a.id))fail();const copy=assetCopy(a,false,budget);ids.set(a.id,copy.id);return copy;}),slots=new Set(),instances=new Set();
 const placed=record.instances.map(i=>{
  if(!i||!text(i.id)||instances.has(i.id)||!ids.has(i.assetId)||!Number.isInteger(i.slot)||i.slot<0||i.slot>=options.count||slots.has(i.slot)||!vector(i.offset)||!vector(i.rotation)||i.hidden!==undefined&&typeof i.hidden!=='boolean')fail();
  instances.add(i.id);slots.add(i.slot);return {id:crypto.randomUUID(),assetId:ids.get(i.assetId),slot:i.slot,offset:[...i.offset],rotation:[...i.rotation],hidden:!!i.hidden};
 });
 return {name:record.name,settings:options,sources,instances:placed,view:viewCopy(record.view)};
}
