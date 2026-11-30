import {PARTS,isTurretSize} from './core.js';

export function turretExportScale(asset,size){
 if(!asset.native||!asset.sourceXml)throw Error('Import a native turret XML to export a resized design.');
 if(!isTurretSize(asset.sourceSize))throw Error('The turret needs a valid source size before rescaling.');
 if(!isTurretSize(size))throw Error('Output turret size must be 0.5–10 in steps of 0.5.');
 return size/asset.sourceSize;
}
const number=value=>{if(!Number.isFinite(value))throw Error('The turret contains an invalid coordinate.');return String(Number(value.toPrecision(12)));};
// Work on a source-document copy: preserve game metadata, hierarchy and unknown
// attributes while updating geometry and colors from the editable asset.
export function exportTurretXml(asset,size=asset.sourceSize){
 const factor=turretExportScale(asset,size),doc=new DOMParser().parseFromString(asset.sourceXml,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('The original turret XML could not be read.');
 const root=doc.documentElement,byId=new Map(asset.blocks.map(b=>[b.id,b]));let exportedBlocks=0;
 for(const part of PARTS){
  const section=[...root.children].find(el=>el.tagName===part),offset=asset.native.offsets?.[part];
  if(!section||!Array.isArray(offset)||offset.length!==3||!offset.every(Number.isFinite))throw Error('The original turret is missing its '+part+' frame.');
  ['px','py','pz'].forEach((key,i)=>section.setAttribute(key,number(offset[i]*factor)));
  const elements=[...section.getElementsByTagName('block')].filter(el=>el.hasAttribute('lx')||el.hasAttribute('ux')||el.hasAttribute('lowerX'));
  for(const [index,element] of elements.entries()){
   const block=byId.get(part+':b'+index);exportedBlocks++;
   if(!block||block.deleted)throw Error('The turret block structure changed. Export requires the original component hierarchy.');
   if(asset.parts[block.id]!==part)throw Error('The turret component assignments no longer match the source XML.');
   for(const [i,axis] of ['x','y','z'].entries()){
    const center=block.position[axis]-offset[i],half=block.size[axis]/2;
    for(const [short,long,value] of [['l'+axis,'lower'+axis.toUpperCase(),center-half],['u'+axis,'upper'+axis.toUpperCase(),center+half]]){
     const keys=[short,long].filter(key=>element.hasAttribute(key));if(!keys.length)keys.push(short);
     for(const key of keys)element.setAttribute(key,number(value*factor));
    }
   }
   for(const [attribute,value] of [['index',block.typeIndex],['material',block.materialIndex],['look',block.look],['up',block.up],['color',block.color],['secondaryColor',block.secondaryColor]])if(value!==undefined)element.setAttribute(attribute,String(value));
  }
 }
 if(exportedBlocks!==asset.blocks.length||byId.size!==asset.blocks.length)throw Error('The turret block structure no longer matches the source XML.');
 const muzzles=[...root.children].filter(el=>el.tagName==='muzzlePosition'),positions=asset.muzzlePositions||[];
 for(const [index,position] of positions.entries()){
  if(!Array.isArray(position)||position.length!==3)throw Error('The turret contains an invalid muzzle position.');
  const element=muzzles[index]||doc.createElement('muzzlePosition');['x','y','z'].forEach((axis,i)=>element.setAttribute(axis,number(position[i]*factor)));if(!element.parentNode)root.append(element);
 }
 for(const element of muzzles.slice(positions.length))element.remove();
 root.setAttribute('size',number(size));
 return {xml:new XMLSerializer().serializeToString(doc),name:turretXmlFilename(asset,size),factor,size};
}
export function turretXmlFilename(asset,size){const stem=String(asset.name||'turret').replace(/\.xml$/i,'').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').trim()||'turret';return `${stem}-size-${size}.xml`;}
