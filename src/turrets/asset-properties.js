import {previewMount,previewSocket,MOUNT_ORIENTATIONS} from './preview-mount.js';
import {rebuildAtPlayhead} from './authoring-ui.js';
import {wirePanels,wireTabs} from '../editor-panels.js';
import {mountStudio} from './studio.js';
import {icon} from '../icons.js';
import {mountHistory,canMountHistory} from './mounts.js';
import {withAuthoringEdit} from './authoring-ui.js';
import {setBlockVisibility,isIsolated} from '../ship-structure.js';
import {PARTS,createInstance,partMatrices,pitchLimits,clampElevation} from './core.js';

export function assetPoseTransforms(asset){
 const instance=createInstance(asset.id,'origin','preview');
 Object.assign(instance,asset.editorPose||{});instance.turretSize=asset.sourceSize||1;
 const matrices=partMatrices(asset,previewSocket(asset.simulation),instance);
 return new Map(asset.blocks.map(b=>[b.id,matrices[asset.parts[b.id]||'base']]));
}

const ASSET_CATEGORIES=[['structure','Structure','outliner'],['pose','Pose & Mechanics','gizmo'],['studio','Turret Studio','turret'],['showcase','Showcase & Timeline','world'],['export','Showcase Export','rendered'],['calibration','Calibration & Development','properties']];
export function mountAssetProperties(body,node,asset,scene,changed){
 const previous=body.querySelector('.property-content');node.assetPropertyScroll??={};if(previous?.dataset.propertyCategory)node.assetPropertyScroll[previous.dataset.propertyCategory]=previous.scrollTop;body.propertyCleanup?.();body.propertyCleanup=null;
 body.innerHTML='<div class="property-layout"><nav class="property-tabs" aria-label="Properties categories"></nav><div class="property-content"></div></div>';
 const category=node.assetPropertyTab||'studio',query=(node.propertySearch||'').trim().toLowerCase();
 for(const [id,label,ico] of ASSET_CATEGORIES){
  const tab=document.createElement('button');tab.classList.toggle('active',category===id&&!query);tab.dataset.tab=id;tab.title=label;tab.setAttribute('aria-label',label);tab.innerHTML=icon(ico);tab.onclick=()=>{if(query){body.querySelector(`.property-search-group[data-tab="${id}"]`)?.scrollIntoView({block:'start'});return;}node.assetPropertyTab=id;changed();body.querySelector('.property-tabs .active')?.focus();};body.querySelector('nav').append(tab);
 }
 const content=body.querySelector('.property-content');content.dataset.propertyCategory=category;
 const title=document.createElement('div');title.className='property-breadcrumb';title.textContent=asset.name;content.append(title);
 if(query){
  content.classList.add('property-search-results');const cleanups=[];
  for(const [id,label] of ASSET_CATEGORIES){const group=document.createElement('section');group.className='property-search-group';group.dataset.tab=id;group.dataset.label=label;const heading=document.createElement('h2');heading.className='property-search-heading';heading.textContent=label;const host=document.createElement('div');host.className='property-search-body';const temporary=document.createElement('div');mountAssetProperties(temporary,{...node,assetPropertyTab:id,propertySearch:'',panelOpen:{},assetPropertyScroll:{}},asset,scene,changed);const nested=temporary.querySelector('.property-content');nested.querySelector('.property-breadcrumb')?.remove();host.append(...nested.children);group.append(heading,host);content.append(group);if(temporary.propertyCleanup)cleanups.push(temporary.propertyCleanup);}
  body.propertyCleanup=()=>cleanups.forEach(cleanup=>cleanup());wireTabs(body.querySelector('nav'),content);return;
 }
 function panel(name){const d=document.createElement('details');d.className='panel';d.open=true;const summary=document.createElement('summary');summary.textContent=name;d.append(summary);content.append(d);return d;}
 function field(host,label,type,value,action,attrs={}){const row=document.createElement('label');row.className='field-row';row.append(label);const input=document.createElement('input');Object.assign(input,{type,value,...attrs});input.setAttribute('aria-label',label);if(type==='number')input.dataset.default=0;input.onchange=()=>{if(!input.checkValidity()||!input.value)return;input.onchange=null;action(type==='number'?Number(input.value):input.value);changed();};row.append(input);host.append(row);}
 const history=document.createElement('div');history.className='asset-history-actions';const historyButtons=[];for(const [label,redo] of [['Undo',false],['Redo',true]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',label+' asset edit');b.onclick=()=>{mountHistory(scene,redo);changed();};history.append(b);historyButtons.push([b,redo]);}content.append(history);const syncHistory=()=>{for(const [b,redo] of historyButtons)b.disabled=!canMountHistory(scene,redo);};syncHistory();const stopHistory=scene.turretStudio?.observe(syncHistory);
 if(category==='pose'){
 const pose=panel('Turret Pose');asset.editorPose??={yaw:0,pitch:0};
 field(pose,'Body rotation','number',asset.editorPose.yaw>=0&&asset.editorPose.yaw<=360?asset.editorPose.yaw:((asset.editorPose.yaw%360)+360)%360,v=>{asset.editorPose.yaw=v;scene.turretStudio?.restart();},{min:0,max:360,step:1});
 const limits=pitchLimits(asset);field(pose,'Barrel elevation','number',asset.editorPose.pitch,v=>{asset.editorPose.pitch=clampElevation(asset,v);scene.turretStudio?.restart();},{min:limits.min,max:limits.max,step:1});
 const reset=document.createElement('button');reset.className='setting-button';reset.textContent='Neutral pose';reset.onclick=()=>{if(scene.turretStudio)scene.turretStudio.neutralPose(changed);else{asset.editorPose={yaw:0,pitch:0};changed();}};pose.append(reset);
 const mounting=panel('Preview Mount'),mount=previewMount(asset.simulation);
 function mountSelect(label,key,entries){const row=document.createElement('label'),input=document.createElement('select');row.className='field-row';row.append(label);input.setAttribute('aria-label',label);for(const [value,text] of entries)input.add(new Option(text,value));input.value=mount[key];input.onchange=()=>{withAuthoringEdit(scene.turretStudio,()=>{asset.simulation??={};asset.simulation.mount={...previewMount(asset.simulation),[key]:input.value};if(scene.turretStudio)rebuildAtPlayhead(scene.turretStudio);});changed();};row.append(input);mounting.append(row);}
 mountSelect('Mount orientation','orientation',MOUNT_ORIENTATIONS);mountSelect('Mount reference','reference',[['none','None'],['plate','Mounting plate'],['plane','Reference plane']]);
 const exportRow=document.createElement('label'),include=document.createElement('input');exportRow.className='check-row';include.type='checkbox';include.checked=mount.exportReference;include.disabled=mount.reference==='none';include.setAttribute('aria-label','Include mount reference in exports');include.onchange=()=>{withAuthoringEdit(scene.turretStudio,()=>{asset.simulation.mount={...previewMount(asset.simulation),exportReference:include.checked};});changed();};exportRow.append(include,'Include mount reference in exports');mounting.append(exportRow);
 const mountNote=document.createElement('p');mountNote.className='panel-note';mountNote.textContent='Preview placement only; the asset’s geometry stays unchanged. Camera attachments follow position and keep the horizon level. Saved for this turret.';mounting.append(mountNote);
 const guides=panel('Viewport Guides');asset.editorGuides??={axes:false,muzzles:false};
 for(const [key,label] of [['axes','Show rotation axes'],['muzzles','Show muzzle positions'],['attachment','Show attachment point']]){const row=document.createElement('label');row.className='check-row';const input=document.createElement('input');input.type='checkbox';input.checked=!!asset.editorGuides[key];input.setAttribute('aria-label',label);input.onchange=()=>{asset.editorGuides[key]=input.checked;changed();};row.append(input,label);guides.append(row);}
 const legend=document.createElement('p');legend.className='panel-note';legend.textContent='Hot magenta: body rotation (yaw) axis. Gold: barrel elevation (pitch) axis. Both have dark outlines for contrast. Dashed lines with a ring are rotation axes. Cyan: muzzle positions. Lime cross and ring with a dark outline: attachment point.';guides.append(legend);
 if(!(asset.muzzlePositions?.length||asset.muzzles?.length)){const note=document.createElement('p');note.className='panel-note';note.textContent='No muzzle positions are defined for this asset.';guides.append(note);}
 }
 if(category==='structure'){
 const guide=panel('Start here');guide.classList.add('asset-start-guide');const help=document.createElement('p');help.className='panel-note';help.textContent='Inspect components → test tracking and firing → choose a camera → export an image or video. Save asset keeps your editable setup.';guide.append(help);for(const [label,category] of [['Test tracking & firing','studio'],['Choose a camera','showcase'],['Export image/video','export']]){const b=document.createElement('button');b.type='button';b.className='setting-button';b.textContent=label;b.onclick=()=>{if(category==='studio'&&scene.turretStudio)withAuthoringEdit(scene.turretStudio,()=>{if(scene.turretStudio.customPreview())scene.turretStudio.choosePreviewSource('preview');scene.turretStudio.settings.mode='both';scene.turretStudio.settings.firing=true;scene.turretStudio.restart();scene.turretStudio.play();});node.assetPropertyTab=category;changed();};guide.append(b);}
 const parts=panel('Turret Components');
 for(const part of PARTS){
  const ids=asset.blocks.filter(b=>(asset.parts[b.id]||'base')===part).map(b=>b.id),row=document.createElement('div');row.className='turret-component-row';
  const hidden=ids.length>0&&ids.every(id=>scene.hiddenIds?.has(id));
  const isolated=isIsolated(scene,ids);
  const select=document.createElement('button');select.className='setting-button turret-component-select';select.textContent=part[0].toUpperCase()+part.slice(1);select.setAttribute('aria-label','Select '+part);select.disabled=!ids.length;select.title=ids.length?`Select ${part} · ${ids.length} blocks`:`No ${part} blocks in this asset`;select.setAttribute('aria-pressed',String(ids.some(id=>scene.selectedIds.has(id))));select.onclick=()=>{scene.selectedIds=new Set(ids);scene.selectedId=ids[0]||null;scene.selected=!!ids.length;changed();};row.append(select);
  for(const [label,glyph,className,action,pressed] of [
   [(hidden?'Show ':'Hide ')+part,hidden?'eyeClosed':'eye','ship-eye',hidden?'show':'hide',hidden],
   ['Isolate '+part,isolated?'showAll':'isolate','ship-isolate',isolated?'all':'isolate',isolated]
  ]){const b=document.createElement('button');b.type='button';b.className=className;b.innerHTML=icon(glyph);b.disabled=!ids.length;b.setAttribute('aria-label',label);b.title=className==='ship-isolate'&&isolated?'Show all components':label;b.setAttribute('aria-pressed',String(pressed));b.onclick=()=>{setBlockVisibility(scene,ids,action);changed();};row.append(b);}parts.append(row);
 }
 const selected=asset.blocks.filter(b=>scene.selectedIds.has(b.id));const appearance=panel('Block Appearance');
 const note=document.createElement('p');note.className='panel-note';note.textContent=selected.length?selected.length+' selected blocks':'Select Base, Body, Barrel or blocks in the viewport to edit their colors.';appearance.append(note);
 if(selected.length)field(appearance,'Block color','color','#'+selected[0].color.slice(-6),v=>selected.forEach(b=>b.color=b.color.slice(0,2)+v.slice(1)));
 }
 if(['studio','showcase','export','calibration'].includes(category))body.propertyCleanup=mountStudio(content,scene.turretStudio,category);
 const previousCleanup=body.propertyCleanup;body.propertyCleanup=()=>{stopHistory?.();previousCleanup?.();};
 wireTabs(body.querySelector('nav'),content);wirePanels(content,node,'asset:'+category+':',!!query);
 for(const p of content.querySelectorAll('details')){p.hidden=(!query&&p.dataset.contextHidden==='true')||(!!query&&!p.textContent.toLowerCase().includes(query));if(query&&!p.hidden)p.open=true;}content.scrollTop=node.assetPropertyScroll[category]||0;
}

