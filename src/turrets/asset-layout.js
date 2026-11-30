import {area,split,leaves,replace} from '../layout.js';
import {ensureViewportOptions} from '../viewport-options.js';

// Upgrade saved turret workspaces while retaining their existing editors and sizes.
export function assetWorkspaceLayout(saved){
 let root=saved||split('x',Math.max(.55,Math.min(.77,1-380/(globalThis.innerWidth||1400))),area(),split('y',.16,area('outliner'),area('properties')));
 if(!leaves(root).some(n=>n.editor==='simulation')){
  const viewport=leaves(root).find(n=>n.editor==='viewport');
  if(viewport)root=replace(root,viewport.id,split('y',.77,viewport,area('simulation')));
  else root=split('y',.77,root,area('simulation'));
 }
 for(const node of leaves(root)){
  node.view.zoomMax=1000;
  if(node.editor==='viewport'){ensureViewportOptions(node.view);node.view.display.clipStart=.0001;}
 }
 return root;
}
