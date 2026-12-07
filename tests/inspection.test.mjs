import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../src/vendor/three.module.js';
import {makeBlock,makeModel} from '../src/block-model.js';
import {sectionOptions,sectionPlanes,sectionContains} from '../src/section-view.js';
import {sectionLoops,createSectionGeometry} from '../src/section-geometry.js';
import {textureLibrary} from '../src/avorion/lib/textures/textureLibrary.js';
import {spatialOptions,fitSpatialVolume,spatialSelectionIds} from '../src/spatial-selection.js';
import {blockSurfaceGeometry} from '../src/avorion/lib/geometry/blockSurface.js';
import {defaultOrientationProfile} from '../src/avorion/lib/avorion/orientation.js';
import {captureProject,restoreProject} from '../src/project-files.js';
import {snapshotModel,restoreModel} from '../src/session-persistence.js';
import {createInspectionGizmos} from '../src/inspection-gizmos.js';
import {area} from '../src/layout.js';

test('section side, flip and slab use native axis coordinates with safe legacy defaults',()=>{
 assert.equal(sectionPlanes({}).length,0);
 for(const axis of ['x','y','z']){
  const view={sectionView:{enabled:true,axis,position:5}},point=new THREE.Vector3();point[axis]=6;
  assert.ok(sectionContains(view,point));view.sectionView.flip=true;assert.equal(sectionContains(view,point),false);
  view.sectionView.slab=true;view.sectionView.thickness=4;assert.ok(sectionContains(view,point));point[axis]=8;assert.equal(sectionContains(view,point),false);
 }
 assert.equal(sectionOptions({sectionView:{position:NaN,thickness:-1}}).position,0);
});

test('section intersections produce closed contours and filled geometry without changing source blocks',()=>{
 const block=makeBlock(),source=JSON.stringify(block),positions=blockSurfaceGeometry(block,defaultOrientationProfile()).positions;
 const loops=sectionLoops(positions,new THREE.Plane(new THREE.Vector3(1,0,0),0));
 assert.equal(loops.length,1);assert.ok(loops[0].every(p=>p.x===0));
 const cut=createSectionGeometry(),scene={loaded:true,visible:true,model:makeModel([block])},view={sectionView:{enabled:true}};
 cut.update(scene,view,()=>{});assert.ok(cut.group.children[0].geometry.attributes.position.count>0);
 view.sectionView.enabled=false;cut.update(scene,view,()=>{});assert.equal(cut.group.visible,false);
 assert.equal(JSON.stringify(block),source);cut.dispose();
});

test('spatial selection distinguishes intersecting and contained blocks and respects visibility and poses',()=>{
 const scene={loaded:true,visible:true,model:makeModel([makeBlock({id:'inside'}),makeBlock({id:'crossing',position:{x:2,y:1,z:0}}),makeBlock({id:'outside',position:{x:10,y:1,z:0}})]),hiddenIds:new Set()},view={spatialSelection:{min:[-1,0,-1],max:[1,2,1]}};
 assert.deepEqual(spatialSelectionIds(scene,view),['inside','crossing']);
 view.spatialSelection.rule='contained';assert.deepEqual(spatialSelectionIds(scene,view),['inside']);
 scene.hiddenIds.add('inside');assert.deepEqual(spatialSelectionIds(scene,view),[]);scene.hiddenIds.clear();
 scene.blockTransforms=new Map([['inside',new THREE.Matrix4().makeTranslation(20,0,0)]]);assert.deepEqual(spatialSelectionIds(scene,view),[]);
 fitSpatialVolume(scene,view);assert.deepEqual(spatialSelectionIds(scene,view),['inside','crossing','outside']);
 assert.deepEqual(spatialOptions({spatialSelection:{min:[2,3,4],max:[-2,-3,-4]}}).min,[-2,-3,-4]);
});

test('cut surfaces preserve the opening through a hollow hangar block',()=>{
 const cut=createSectionGeometry();cut.update({loaded:true,visible:true,model:makeModel([makeBlock({typeIndex:10})])},{sectionView:{enabled:true,axis:'z'}},()=>{});
 const positions=cut.group.children[0].geometry.attributes.position;let area=0;
 for(let i=0;i<positions.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(positions,i),b=new THREE.Vector3().fromBufferAttribute(positions,i+1),c=new THREE.Vector3().fromBufferAttribute(positions,i+2);area+=b.sub(a).cross(c.sub(a)).length()/2;}
 assert.ok(Math.abs(area-1.75)<1e-6);cut.dispose();
});

test('section caps batch by material texture, retain paint and refresh loaded maps',()=>{
 const cut=createSectionGeometry(),view={sectionView:{enabled:true,axis:'z'}},blocks=[makeBlock({id:'blue',color:'ff336699'}),makeBlock({id:'red',color:'ffcc3322',position:{x:3,y:1,z:0}})];
 const scene={loaded:true,visible:true,model:makeModel(blocks)};
 cut.update(scene,view,()=>{});
 const mesh=cut.group.children.find(c=>c.isMesh),name='plates0';
 assert.equal(mesh.material.map,null);assert.deepEqual(new Set(mesh.userData.sectionIds),new Set(['blue','red']));
 const colors=mesh.geometry.getAttribute('color');assert.notEqual(colors.getX(0),colors.getX(colors.count-1));
 assert.equal(mesh.geometry.getAttribute('uv').count,colors.count);
 const oldImage=textureLibrary.images.get(name),oldRevision=textureLibrary.revision;
 try{
  textureLibrary.images.set(name,{data:new Uint8Array([255,255,255,255]),width:1,height:1});textureLibrary.revision++;
  cut.update(scene,view,()=>{});const material=cut.group.children.find(c=>c.isMesh).material;
  assert.ok(material.map?.isDataTexture);assert.equal(material.map.wrapS,THREE.RepeatWrapping);
  const shader={uniforms:{},fragmentShader:'#include <color_fragment>'};material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.sectionHatchStrength.value,.75);assert.equal(shader.uniforms.sectionHatchSpacing.value,25);assert.match(shader.fragmentShader,/gl_FragCoord/);
  view.sectionView.hatch=false;cut.update(scene,view,()=>{});
  const unhatched={uniforms:{},fragmentShader:'#include <color_fragment>'};cut.group.children.find(c=>c.isMesh).material.onBeforeCompile(unhatched);assert.equal(unhatched.uniforms.sectionHatchStrength.value,0);
 }finally{if(oldImage)textureLibrary.images.set(name,oldImage);else textureLibrary.images.delete(name);textureLibrary.revision=oldRevision;cut.dispose();}
});

test('inspection settings survive session and portable project round trips independently of camera saving',()=>{
 const view={sectionView:{enabled:true,axis:'z',position:3,slab:true,thickness:2},spatialSelection:{visible:true,min:[-2,-3,-4],max:[2,3,4],rule:'contained'}};
 const scene={loaded:true,model:makeModel([makeBlock()]),hiddenIds:new Set(),inspectionViews:[view]};
 assert.deepEqual(restoreModel(snapshotModel(scene)).inspectionViews,[view]);
 const project={id:'inspection-project',name:'Inspection'},record=captureProject(scene,project),restored=restoreProject(JSON.parse(JSON.stringify(record)));
 assert.equal(restored.inspectionViews[0].sectionView.axis,'z');assert.deepEqual(restored.inspectionViews[0].spatialSelection,view.spatialSelection);
 assert.equal(restored.projectViews.length,0);
});

test('volume face handles resize, translate, cancel and draw finite bounds in both projections',()=>{
 const scene={loaded:true,visible:true,model:makeModel([makeBlock({position:{x:0,y:0,z:0}})])},view=area().view;
 Object.assign(view,{yaw:0,pitch:0,projection:'orthographic',target:[0,0,0],spatialSelection:{visible:true,min:[-1,-1,-1],max:[1,1,1]}});
 const handles=[],ctx={beginPath(){},moveTo(){},lineTo(){},closePath(){},stroke(){},strokeRect(){},fillRect(x,y){handles.push([x+5,y+5]);}};
 const gizmos=createInspectionGizmos(scene,view);gizmos.draw(ctx,800,600);
 const handle=handles.map(([x,y])=>gizmos.hit(x,y)).find(h=>h.axis===0&&h.side==='max');assert.ok(handle);
 const [x,y]=handle.point,[dx,dy]=handle.vector;
 gizmos.begin(handle,x,y);gizmos.move(x+2*dx,y+2*dy);assert.equal(view.spatialSelection.max[0],3);gizmos.cancel();assert.equal(view.spatialSelection.max[0],1);
 gizmos.begin(handle,x,y,true);gizmos.move(x+2*dx,y+2*dy);assert.equal(view.spatialSelection.min[0],1);assert.equal(view.spatialSelection.max[0],3);assert.equal(gizmos.end(),'spatial');
 for(const projection of ['perspective','orthographic']){view.projection=projection;gizmos.drawVolume({x:300,y:250,width:200,height:100},800,600);assert.ok([...view.spatialSelection.min,...view.spatialSelection.max].every(Number.isFinite));assert.equal(view.spatialSelection.min[2],-1);assert.equal(view.spatialSelection.max[2],1);}
});
