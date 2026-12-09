import {openSessionStore} from '../session-persistence.js';
import {textureLibrary} from '../avorion/lib/textures/textureLibrary.js';
import {buildTexturedModel} from '../avorion/lib/geometry/texturedModel.js';
import {assetModel} from './core.js';
import {buildFleetMergedProxy} from './surface.js';

const store=openSessionStore(),version=1;
export const fleetTextureKey=()=>JSON.stringify([...new Set([...textureLibrary.images.keys(),...textureLibrary.previewImages.keys()])].sort());
export async function restoreFleetRenderCache(asset){
 try{const saved=await store.get('fleet-render:'+asset.id);if(saved?.version===version)asset.renderCache=saved;}catch{/* Geometry can always be regenerated from the retained display records. */}
 await Promise.all((asset.parts||[]).map(p=>restoreFleetRenderCache(p.asset)));return asset;
}
export function buildFleetRender(asset,profile,params){
 const key=fleetTextureKey(),saved=asset.renderCache;
 if(saved?.version===version&&saved.textureKey===key){
  return buildTexturedModel({fileName:asset.name,blocks:saved.palette,bounds:saved.bounds},profile,{...params,prepared:saved.batches});
 }
 const source=assetModel(asset),model=buildFleetMergedProxy(source,profile,params);
 const batches=model.group.children.filter(m=>m.userData.textured).map(mesh=>{
  const g=mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();
  return {attributes:Object.fromEntries(Object.entries(g.attributes).map(([name,a])=>[name,{array:a.array,size:a.itemSize,instanced:false}])),index:g.index?.array,instanced:false,isT:mesh.material.transparent,doubleSided:!mesh.material.userData.hardwareCull,ranges:[],min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()};
 });
 const palette=[...new Map(source.blocks.map(b=>[b.typeIndex+'|'+b.materialIndex,{typeIndex:b.typeIndex,materialIndex:b.materialIndex}])).values()];
 asset.renderCache={version,textureKey:key,batches,palette,bounds:source.bounds};
 // Do not retain live transparent sort indices in the persisted cache snapshot.
 void store.put('fleet-render:'+asset.id,structuredClone(asset.renderCache)).catch(()=>{/* A full storage device must not prevent display. */});
 return model;
}
