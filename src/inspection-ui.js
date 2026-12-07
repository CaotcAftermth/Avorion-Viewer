import {propertyPanel,propertyNote,propertyAction} from './property-ui.js';
import {sectionOptions} from './section-view.js';
import {spatialOptions,spatialModelBounds,fitSpatialVolume,spatialSelectionIds} from './spatial-selection.js';

function field(panel,label,type,value,change,options=[]){
 const row=document.createElement('label');row.className='field-row';row.append(label);
 const input=document.createElement(type==='select'?'select':'input');input.setAttribute('aria-label',label);
 if(type==='select')for(const [id,name] of options)input.add(new Option(name,id));else input.type=type;
 if(type==='checkbox')input.checked=value;else input.value=value;
 if(type==='number'){input.step='any';input.style.width='100px';}
 input.onchange=()=>{if(!input.checkValidity()||type==='number'&&input.value==='')return;change(type==='checkbox'?input.checked:type==='number'?Number(input.value):input.value);};
 row.append(input);panel.append(row);return input;
}
export function mountSectionControls(host,scene,view,changed){
 const panel=propertyPanel(host,'Section View',true);panel.dataset.inspection='section';const s=sectionOptions(view);
 const update=patch=>{view.sectionView={...sectionOptions(view),...patch};changed();};
 field(panel,'Enable section view','checkbox',s.enabled,enabled=>update({enabled}));
 field(panel,'Section axis','select',s.axis,axis=>update({axis}),[['x','X'],['y','Y'],['z','Z']]);
 field(panel,'Section position','number',s.position,position=>update({position}));
 field(panel,'Flip visible side','checkbox',s.flip,flip=>update({flip})).disabled=s.slab;
 field(panel,'Section slab','checkbox',s.slab,slab=>update({slab}));
 const thickness=field(panel,'Slab thickness','number',s.thickness,value=>update({thickness:value}));thickness.min='.000001';thickness.disabled=!s.slab;
 field(panel,'Fill cut surfaces','checkbox',s.fill,fill=>update({fill}));
 field(panel,'Hatch cut surfaces','checkbox',s.hatch,hatch=>update({hatch}));
 const strength=field(panel,'Hatch strength','number',s.hatchStrength,hatchStrength=>update({hatchStrength}));strength.min='0';strength.max='1';strength.step='.05';
 const spacing=field(panel,'Hatch spacing (pixels)','number',s.hatchSpacing,hatchSpacing=>update({hatchSpacing}));spacing.min='4';spacing.max='40';
 field(panel,'Cut edge and guide color','color',s.color,color=>update({color}));
 field(panel,'Show section guides','checkbox',s.guides,guides=>update({guides}));
 propertyAction(panel,'Center section on model',()=>{const bounds=spatialModelBounds(scene);update({position:(bounds.min[s.axis]+bounds.max[s.axis])/2});},!scene.loaded);
 propertyNote(panel,'Positions and thickness use native model units. Drag the section handle in the viewport to move the cut.');
 return panel;
}
export function mountSpatialControls(host,scene,view,{changed,select,isolate,region}){
 const panel=propertyPanel(host,'Spatial Selection',true);panel.dataset.inspection='spatial';const s=spatialOptions(view);
 const update=patch=>{view.spatialSelection={...spatialOptions(view),...patch};changed();};
 field(panel,'Show selection volume','checkbox',s.visible,visible=>update({visible}));
 field(panel,'Spatial selection rule','select',s.rule,rule=>update({rule}),[['intersect','Intersecting blocks'],['contained','Fully contained blocks']]);
 for(const [index,axis] of ['X','Y','Z'].entries())for(const side of ['min','max'])field(panel,`${axis} ${side==='min'?'minimum':'maximum'}`,'number',s[side][index],value=>{
  const current=spatialOptions(view),next=current[side].slice();next[index]=value;
  if(side==='min')next[index]=Math.min(next[index],current.max[index]);else next[index]=Math.max(next[index],current.min[index]);
  update({[side]:next});
 });
 propertyAction(panel,'Draw selection volume',()=>{if(!view.spatialSelection?.visible)fitSpatialVolume(scene,view);view.spatialDrawing=true;view.interactionMode='object';view.tool='select';changed();},!scene.loaded);
 propertyAction(panel,'Fit volume to model',()=>{fitSpatialVolume(scene,view);changed();},!scene.loaded);
 const ids=spatialSelectionIds(scene,view);propertyNote(panel,`${ids.length} visible blocks match the volume.`);
 propertyAction(panel,'Select blocks in volume',()=>select(spatialSelectionIds(scene,view)),!scene.loaded);
 propertyAction(panel,'Isolate volume',()=>{const ids=spatialSelectionIds(scene,view);select(ids);isolate(ids);},!ids.length);
 const name=field(panel,'Region name','text','',()=>{});name.maxLength=120;
 propertyAction(panel,'Save volume as region',()=>{
  const ids=spatialSelectionIds(scene,view);if(!ids.length)return;
  if(!name.value.trim()){name.setCustomValidity('Enter a region name.');name.reportValidity();return;}
  name.setCustomValidity('');region(name.value.trim(),ids);
 },!ids.length);
 name.addEventListener('input',()=>name.setCustomValidity(''));
 propertyNote(panel,'Drag in the viewport to draw a box through the model. Drag face handles to resize it. Ctrl-drag a face handle to move the whole box along that axis. Selection tests block bounds.');
 return panel;
}
