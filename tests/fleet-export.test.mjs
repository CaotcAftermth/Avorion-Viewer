import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBlock,makeModel} from '../src/block-model.js';
import {fleetAsset,FLEET_DEFAULTS} from '../src/fleet/core.js';
import {captureFleetExport,fleetExportLayout} from '../src/fleet/export-layout.js';
import {fleetAnimationFrame,validateFleetAnimation} from '../src/fleet/export-animation.js';
import {imageDefaults} from '../src/export/image-options.js';
import {mp4Mux} from '../src/export/mp4.js';
function fixture(){
 const sources=[[10,30,4],[20,40,8],[8,20,12]].map((s,i)=>fleetAsset(makeModel([makeBlock({size:{x:s[0],y:s[2],z:s[1]}})],'Ship '+i)));
 return {sources,settings:{...FLEET_DEFAULTS,layout:'grid',count:12,columns:4},instances:sources.map((a,slot)=>({id:'i'+slot,assetId:a.id,slot,offset:[slot,2,3],rotation:[0,0,.3],hidden:false})),selectedId:'i1'};
}
const view={yaw:1,pitch:.5,roll:0,zoom:1,panX:0,panY:0,target:[0,0,0],projection:'perspective'},size={width:800,height:600};
test('Fleet export captures visible/selected models and excludes unused snap points from geometry bounds',()=>{
 const f=fixture();f.instances[2].hidden=true;const before=structuredClone(f);
 const snapshot=captureFleetExport(f,view,{},size);assert.equal(snapshot.entries.length,2);assert.equal(snapshot.scene.model.blocks.length,2);assert.equal(snapshot.fleet.settings.count,12);
 const selected=captureFleetExport(f,view,{},size,{scope:'selected'}).entries[0];assert.equal(selected.instance.id,'i1');assert.deepEqual(selected.position,snapshot.entries[1].position);f.selectedId=null;assert.throws(()=>captureFleetExport(f,view,{},size,{scope:'selected'}),/Select a visible/);
 f.selectedId='i1';assert.deepEqual(f,before);assert.equal(snapshot.fleet.sources[0],f.sources[0]);
});
test('side blueprints stack by snap-point order, with exact bounds gaps and bow/center alignment',()=>{
 const f=fixture(),snapshot=captureFleetExport(f,view,{},size,{sideAlignment:'bow',profileGap:7}),before=structuredClone(f);
 const result=fleetExportLayout(snapshot,{type:'blueprint',camera:'right'});
 assert.deepEqual(result.entries.map(e=>e.instance.slot),[0,1,2]);
 for(const e of result.entries){assert.equal(e.position[1]-e.size[1]/2,0);assert.deepEqual(e.rotation,[0,0,0]);}
 for(let i=1;i<result.entries.length;i++){const a=result.entries[i-1],b=result.entries[i];assert.equal(a.position[2]-a.size[2]/2-(b.position[2]+b.size[2]/2),7);}
 snapshot.fleetOptions.sideAlignment='center';assert.ok(fleetExportLayout(snapshot,{type:'blueprint',camera:'left'}).entries.every(e=>e.position[1]===0));assert.deepEqual(f,before);
 const custom=fleetExportLayout(snapshot,{type:'blueprint',camera:'isometric',blueprintSettings:{single:{orientation:{yaw:Math.PI/2,pitch:0}}}});assert.ok(custom.entries[0].position[2]>custom.entries[1].position[2]);
});
test('front showcases default to horizontal and optionally use a vertical stack',()=>{
 const snapshot=captureFleetExport(fixture(),view,{},size,{profileGap:5});
 let entries=fleetExportLayout(snapshot,{type:'blueprint',camera:'front'}).entries;
 assert.equal(entries[1].position[0]-entries[1].size[0]/2-(entries[0].position[0]+entries[0].size[0]/2),5);
 snapshot.fleetOptions.frontShowcase='vertical';entries=fleetExportLayout(snapshot,{type:'blueprint',camera:'front'}).entries;assert.ok(entries.every(e=>e.position[0]===0));assert.ok(entries[0].position[2]>entries[1].position[2]);
});
test('orbit, whole-formation rotation and fixed-camera snapshots preserve the scene',()=>{
 const source=fixture(),snapshot=captureFleetExport(source,view,{},size),before=structuredClone(source),base={...view,target:[0,0,0]};
 const options={width:640,height:480,motion:'formation',direction:'clockwise'},frame=fleetAnimationFrame(snapshot,base,options,1,4),items=fleetExportLayout(frame,{type:'viewport'}).entries;
 for(let i=0;i<items.length;i++){assert.ok(Math.abs(items[i].position[0]+snapshot.entries[i].position[1])<1e-7);assert.ok(Math.abs(items[i].position[1]-snapshot.entries[i].position[0])<1e-7);}
 assert.equal(fleetAnimationFrame(snapshot,base,{...options,motion:'orbit'},1,4).view.yaw,view.yaw+Math.PI/2);
 assert.deepEqual(fleetAnimationFrame(snapshot,base,{...options,motion:'fixed'},1,4).view,base);assert.deepEqual(source,before);
});
test('animation validation rejects unsafe dimensions, alpha MP4 and excessive GIFs; MP4 carries valid box offsets',async()=>{
 const o={...imageDefaults(view,640,480),format:'mp4',motion:'orbit',direction:'clockwise',duration:2,fps:30};assert.equal(validateFleetAnimation(o).frames,60);
 assert.throws(()=>validateFleetAnimation({...o,width:641}),/even/);assert.throws(()=>validateFleetAnimation({...o,background:'transparent'}),/MP4 needs/);assert.throws(()=>validateFleetAnimation({...o,format:'gif',width:4096}),/GIF exceeds/);
 const blob=mp4Mux([{data:Uint8Array.of(1,2,3),key:true},{data:Uint8Array.of(4,5),key:false}],640,480,30,Uint8Array.of(1,66,0,30));
 const bytes=new Uint8Array(await blob.arrayBuffer()),data=new DataView(bytes.buffer),boxes=[];for(let i=0;i<bytes.length;){const length=data.getUint32(i);boxes.push({name:new TextDecoder().decode(bytes.slice(i+4,i+8)),i,length});assert.ok(length>=8);i+=length;}
 assert.deepEqual(boxes.map(b=>b.name),['ftyp','mdat','moov']);const text=new TextDecoder().decode(bytes),stco=text.indexOf('stco');assert.equal(data.getUint32(stco+12),boxes[1].i+8);assert.equal(blob.type,'video/mp4');
});
