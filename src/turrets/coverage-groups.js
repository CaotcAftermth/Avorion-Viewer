const cache=new WeakMap();
export function coverageTypes(scene,result){
 const mounts=scene.model?.turretMounts||[],membership=result.turrets.map(t=>t.id).join('|'),old=cache.get(mounts);if(old?.membership===membership)return old.groups;
 const groups=[],byDesign=new Map(),names=new Map();
 for(const t of result.turrets){const mount=mounts.find(m=>m.id===t.id),a=mount?.asset;
  const key=a?JSON.stringify([a.blocks,a.parts,a.yaw,a.pitch,a.attachment,a.muzzlePositions,a.muzzles,a.native?{offsets:a.native.offsets,coaxial:a.native.coaxial}:null,a.sourceSize]):t.id;
  let group=byDesign.get(key);if(!group){const name=a?.name||t.name||'Turret',n=(names.get(name)||0)+1;names.set(name,n);group={key,name:name+(n>1?' (variant '+n+')':''),ids:[],asset:a};groups.push(group);byDesign.set(key,group);}group.ids.push(t.id);
 }
 cache.set(mounts,{membership,groups});return groups;
}
export function activeCoverageTypes(scene,result){
 const keys=new Set(scene.coverageTypeKey?[scene.coverageTypeKey]:scene.coverageTypeKeys||[]);
 return coverageTypes(scene,result).filter(t=>keys.has(t.key));
}
export function activeCoverageType(scene,result){
 const types=activeCoverageTypes(scene,result);if(types.length<2)return types[0];
 // Canonical mount order makes the same combination share its cached analysis,
 // regardless of the order in which the user selected the types.
 const selected=new Set(types.flatMap(t=>t.ids));
 return {name:types.length+' turret types',types,ids:result.turrets.filter(t=>selected.has(t.id)).map(t=>t.id)};
}
