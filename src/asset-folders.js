// Folder organization is browser-local metadata, separate for each asset kind.
export const parentFolder=path=>path.split('/').slice(0,-1).join('/');
export function foldersIn(assets,folders=[]){
 const paths=new Set();
 for(const path of [...folders,...assets.map(a=>a.folder||'')]){let current='';for(const part of path.split('/').filter(Boolean)){current=current?current+'/'+part:part;paths.add(current);}}
 return [...paths];
}
export function liftFolder(path,removed){
 if(path!==removed&&!path.startsWith(removed+'/'))return path;
 return [parentFolder(removed),path.slice(removed.length).replace(/^\//,'')].filter(Boolean).join('/');
}
const key=kind=>'avorion-viewer.asset-folders.'+kind+'.v1';
export function readAssetFolders(kind,storage=localStorage){
 let parsed;try{parsed=JSON.parse(storage.getItem(key(kind))||'[]');}catch{return [];}
 return Array.isArray(parsed)?parsed.filter(p=>typeof p==='string'&&p&&!p.split('/').some(s=>!s||s==='.'||s==='..')):[];
}
export function saveAssetFolders(kind,folders,storage=localStorage){
 storage.setItem(key(kind),JSON.stringify([...new Set(folders)].filter(Boolean)));
 document.dispatchEvent(new CustomEvent('asset-folders-changed',{detail:kind}));
}
