import test from 'node:test';
import assert from 'node:assert/strict';
import {imageDefaults,validateImageOptions,imageTiles,captureImage,imageFilename,blueprintPanels,blueprintSettings} from '../src/export/image-options.js';
import {imageView} from '../src/export/image-pipeline.js';
import {area} from '../src/layout.js';
import {makeModel,makeBlock} from '../src/block-model.js';
import {FACTORY_PREFERENCES} from '../src/preferences.js';
import {blueprintCamera,orbitBlueprint,panBlueprint,frameBlueprint} from '../src/export/blueprint-camera.js';
const fixture=()=>({loaded:true,visible:true,model:makeModel([makeBlock()]),selectedIds:new Set(['b0']),hiddenIds:new Set(),revision:1});
test('image options reject impossible output and preserve real-alpha format requirements',()=>{
 const d=imageDefaults(area().view);assert.ok(validateImageOptions(d).tileLimit>=256);
 for(const patch of [{width:0},{height:1.5},{width:32769},{supersampling:3},{format:'jpeg',background:'transparent'},{quality:NaN,format:'webp'},{budget:100},{width:32768,height:32768}])assert.throws(()=>validateImageOptions({...d,...patch}));
 assert.doesNotThrow(()=>validateImageOptions({...d,format:'webp',background:'transparent'}));
 assert.equal(imageFilename('a/b:ship.xml','transparent','jpeg'),'a-b-ship-transparent.jpg');
});
test('padded image tiles cover every output pixel exactly once within target limits',()=>{
 const w=701,h=509,tiles=imageTiles(w,h,256,32),coverage=new Uint8Array(w*h);
 for(const t of tiles){assert.ok(t.width<=256&&t.height<=256);for(let y=t.coreY;y<t.coreY+t.coreHeight;y++)for(let x=t.coreX;x<t.coreX+t.coreWidth;x++)coverage[y*w+x]++;}
 assert.ok(coverage.every(v=>v===1));assert.throws(()=>imageTiles(1000,1000,256,120));
});
test('image snapshots freeze colors, geometry, visibility and camera without DOM ownership',()=>{
 const scene=fixture(),view=area().view,snapshot=captureImage(scene,view,FACTORY_PREFERENCES,{width:600,height:400});
 scene.model.blocks[0].position.x=99;scene.model.blocks[0].color='ff000000';scene.hiddenIds.add('b0');view.yaw=2;
 assert.equal(snapshot.scene.model.blocks[0].position.x,0);assert.notEqual(snapshot.scene.model.blocks[0].color,'ff000000');assert.equal(snapshot.scene.hiddenIds.size,0);assert.notEqual(snapshot.view.yaw,2);
});
test('image camera scales panning and retains perspective framing at matching aspect',()=>{
 const view=area().view;view.panX=20;view.panY=-12;const snap=captureImage(fixture(),view,FACTORY_PREFERENCES,{width:600,height:400});
 const options=imageDefaults(view,1200,800),configured=imageView(snap,options).view;
 assert.equal(configured.panX,40);assert.equal(configured.panY,-24);assert.equal(configured.zoom,view.zoom);assert.equal(configured.projection,view.projection);
 assert.equal(snap.view.panX,20);
});
test('blueprint render configuration uses technical surfaces and independent presentation settings',()=>{
 const view=area().view,snap=captureImage(fixture(),view,FACTORY_PREFERENCES,{width:600,height:400});
 const o=imageDefaults(view,600,400,'blueprint'),configured=imageView(snap,o);
 assert.equal(configured.view.projection,'orthographic');assert.equal(configured.view.display.blueprint,true);assert.equal(configured.preferences.shaderBloom,0);assert.equal(configured.preferences.shaderAO,0);
 assert.equal(snap.view.display,undefined);
});

test('multi-view panels stay disjoint and reserve labels and title space',()=>{
 for(const [width,height] of [[1000,700],[3840,2160],[601,901]]){
  const panels=blueprintPanels({width,height,titleBlock:true});assert.equal(panels.length,4);
  assert.deepEqual(panels.map(p=>p.camera),['front','right','top','isometric']);
  for(const p of panels){assert.ok(p.width>0&&p.height>0);assert.ok(p.x>=0&&p.x+p.width<=width);assert.ok(p.y+p.height+p.label<height-62*Math.min(width,height)/800);}
  assert.ok(panels[0].x+panels[0].width<panels[1].x);assert.ok(panels[0].y+panels[0].height+panels[0].label<panels[2].y);
 }
 assert.throws(()=>validateImageOptions({...imageDefaults(area().view),blueprintLayout:'unknown'}));
});

test('custom blueprint panels preserve orientation, scale, and non-overlapping unequal sizes',()=>{
 const settings=blueprintSettings();settings.columnSplit=.7;settings.rowSplit=.3;
 settings.views[0]={camera:'bottom',rotation:90,scale:.6};
 for(const [width,height] of [[640,360],[3840,2160]]){
  const panels=blueprintPanels({width,height,titleBlock:true,blueprintSettings:settings});
  assert.equal(panels[0].camera,'bottom');assert.equal(panels[0].rotation,90);assert.equal(panels[0].scale,.6);
  assert.ok(panels[0].width>panels[1].width*2);assert.ok(panels[2].height>panels[0].height*2);
  for(const p of panels)assert.ok(p.width>0&&p.height>0&&p.x+p.width<=width&&p.y+p.height+p.label<height);
  assert.ok(panels[0].x+panels[0].width<panels[1].x);assert.ok(panels[0].y+panels[0].height+panels[0].label<panels[2].y);
 }
 const defaults=imageDefaults(area().view,640,480,'blueprint');
 for(const patch of [{columnSplit:NaN},{rowSplit:.1},{views:[]},{single:{rotation:Infinity,scale:1}},{single:{rotation:0,scale:0}}])assert.throws(()=>validateImageOptions({...defaults,blueprintSettings:{...settings,...patch}}));
 assert.throws(()=>validateImageOptions({...defaults,width:2,height:2,blueprintLayout:'multi'}));
});

test('blueprint rotation and model scale apply after orientation without mutating the viewer',()=>{
 const view=area().view,snap=captureImage(fixture(),view,FACTORY_PREFERENCES,{width:600,height:400});
 const o={...imageDefaults(view,600,400,'blueprint'),camera:'front',titleBlock:false,blueprintSettings:blueprintSettings()};
 const original=JSON.stringify(snap.view),normal=imageView(snap,o).view;
 o.blueprintSettings.single={rotation:90,scale:.5};const rotated=imageView(snap,o).view;
 assert.equal(rotated.roll,Math.PI/2);
 const unscaled=imageView(snap,{...o,blueprintScale:1}).view;
 assert.equal(rotated.display.focalLength,unscaled.display.focalLength*.5);
 assert.equal(imageView(snap,{...o,blueprintRotation:0,blueprintScale:1}).view.display.focalLength,normal.display.focalLength);
 assert.equal(JSON.stringify(snap.view),original);
});

test('dimension cage is an independent export preference gated by dimensions',()=>{
 const view=area().view,snap=captureImage(fixture(),view,{...FACTORY_PREFERENCES,dimensionCage:false},{width:600,height:400});
 const o={...imageDefaults(view),dimensions:true,dimensionCage:true};
 assert.equal(imageView(snap,o).preferences.dimensionCage,true);
 const noCage=imageView(snap,{...o,dimensionCage:false});assert.equal(noCage.preferences.dimensionCage,false);assert.equal(noCage.view.display.showModelDimensions,true);
 assert.equal(imageView(snap,{...o,dimensions:false}).preferences.dimensionCage,false);
 assert.equal(snap.preferences.dimensionCage,false);
});

test('blueprint gestures remain independent and export normalized pan at any resolution',()=>{
 const view=area().view,snap=captureImage(fixture(),view,FACTORY_PREFERENCES,{width:600,height:400});
 const settings=blueprintSettings(),other=JSON.stringify(settings.views),single=settings.single;
 orbitBlueprint(single,'front',view,40,20,{orbitSensitivity:1});
 assert.equal(single.orientation.yaw,-.32);assert.equal(single.orientation.pitch,.16);
 panBlueprint(single,60,-20,600,400);single.scale=.7;
 const o={...imageDefaults(view,600,400,'blueprint'),camera:'front',blueprintSettings:settings};
 const configured=imageView(snap,o).view,centered=imageView(snap,{...o,blueprintView:{...single,pan:{x:0,y:0}}}).view;
 assert.equal(configured.yaw,-.32);assert.equal(configured.pitch,.16);
 assert.equal(configured.panX-centered.panX,60);assert.equal(configured.panY-centered.panY,-20);
 const large=imageView(snap,{...o,width:1200,height:800}).view,largeCenter=imageView(snap,{...o,width:1200,height:800,blueprintView:{...single,pan:{x:0,y:0}}}).view;
 assert.equal(large.panX-largeCenter.panX,120);assert.equal(large.panY-largeCenter.panY,-40);
 frameBlueprint(single);assert.equal(single.scale,1);assert.deepEqual(single.pan,{x:0,y:0});assert.equal(single.orientation.yaw,-.32);
 assert.equal(JSON.stringify(settings.views),other);assert.equal(blueprintCamera('top',{rotation:90,scale:1},view).roll,Math.PI/2);
 for(const patch of [{orientation:{yaw:NaN,pitch:0}},{orientation:{yaw:0,pitch:2}},{pan:{x:0,y:Infinity}}])assert.throws(()=>validateImageOptions({...o,blueprintSettings:{...settings,single:{...single,...patch}}}));
});


test('annotation leaders start on the text border, bend at joints and text wraps inside the view',async()=>{
 const {annotationGeometry,validateAnnotations}=await import('../src/export/blueprint-annotations.js');
 const measure=(text,size)=>text.length*size*.5,a={text:'Engine',fontSize:20,color:'#ffcc55',x:.1,y:.1,target:{x:.9,y:.9},leader:true,arrow:true};
 const g=annotationGeometry(a,400,400,measure),{box}=g,onEdge=(v,edge)=>Math.abs(v-edge)<1e-9;
 assert.ok(onEdge(g.start.x,box.right)||onEdge(g.start.y,box.bottom),'leader leaves through the text border');
 assert.ok(g.start.y>g.y+g.size*.6,'leader no longer starts on the text centerline');
 const left=annotationGeometry({...a,x:.5,y:.5,target:{x:.05,y:.52}},400,400,measure);assert.ok(onEdge(left.start.x,left.box.left));
 const bent=annotationGeometry({...a,joints:[{x:.1,y:.8}]},400,400,measure);
 assert.equal(bent.points.length,3);assert.deepEqual(bent.points[1],{x:40,y:320});assert.ok(onEdge(bent.start.y,bent.box.bottom),'first segment heads to the joint');
 assert.ok(Math.abs(Math.atan2(bent.arrow[0].y-bent.arrow[1].y,bent.arrow[0].x-bent.arrow[1].x))<.5,'arrow follows the last segment');
 const long=annotationGeometry({...a,x:.7,text:'Primary reactor coolant intake manifold'},400,400,measure);
 assert.ok(long.lines.length>1,'long text wraps');assert.ok(long.x+long.textWidth<=400,'wrapped text stays inside the view');
 const word=annotationGeometry({...a,x:0,text:'x'.repeat(120)},400,400,measure);assert.ok(word.lines.length>1&&word.textWidth<=400);
 const bottom=annotationGeometry({...a,y:1,text:'Long text '.repeat(10)},400,400,measure);assert.ok(bottom.y+bottom.textHeight<=400);
 assert.doesNotThrow(()=>validateAnnotations({annotations:[{...a,joints:[{x:.2,y:.3}]}]}));
 for(const joints of [[{x:2,y:0}],Array(11).fill({x:.5,y:.5}),'x'])assert.throws(()=>validateAnnotations({annotations:[{...a,joints}]}));
});

test('extra leader lines start free, at the text or along another leader, and snap there',async()=>{
 const {annotationGeometry,snapLeaderTail,validateAnnotations}=await import('../src/export/blueprint-annotations.js');
 const measure=(text,size)=>text.length*size*.5,a={text:'Engine',fontSize:20,color:'#ffcc55',x:.1,y:.1,target:{x:.9,y:.9},leader:true,arrow:true,
  leaders:[{target:{x:.2,y:.9},tail:{x:.15,y:.8}},{target:{x:.9,y:.2},tail:{x:0,y:0},snap:{to:'leader',leader:0,t:.5}},{target:{x:.5,y:.95},tail:{x:0,y:0},snap:{to:'text'}}]};
 const g=annotationGeometry(a,400,400,measure);
 assert.equal(g.leaders.length,4);assert.deepEqual(g.leaders[1].start,{x:60,y:320});
 const main=g.leaders[0],mid={x:(main.start.x+main.end.x)/2,y:(main.start.y+main.end.y)/2};
 assert.ok(Math.hypot(g.leaders[2].start.x-mid.x,g.leaders[2].start.y-mid.y)<1e-6,'leader attached halfway along the main leader');
 assert.ok(Math.abs(g.leaders[3].start.y-g.box.bottom)<1e-9,'leader attached to the text border');
 const hidden=annotationGeometry({...a,leader:false},400,400,measure);assert.deepEqual(hidden.leaders[2].start,{x:0,y:0},'falls back to its own tail when the main leader is hidden');
 assert.deepEqual(snapLeaderTail(a,g,1,{x:main.start.x+3,y:main.start.y+2},10).snap,{to:'leader',leader:0,t:0},'prefers the end of a leader at the text');
 const third={x:main.start.x+(main.end.x-main.start.x)*.3,y:main.start.y+(main.end.y-main.start.y)*.3},along=snapLeaderTail(a,g,1,{x:third.x+2,y:third.y-2},10).snap;assert.equal(along.leader,0);assert.ok(Math.abs(along.t-.3)<.05);
 assert.equal(snapLeaderTail(a,g,1,{x:200,y:20},10),null);
 const cyclic={...a,leaders:[{target:{x:.2,y:.9},tail:{x:.1,y:.1},snap:{to:'leader',leader:2,t:.5}},{target:{x:.3,y:.9},tail:{x:.2,y:.2},snap:{to:'leader',leader:1,t:.5}}]};
 assert.doesNotThrow(()=>annotationGeometry(cyclic,400,400,measure));
 assert.doesNotThrow(()=>validateAnnotations({annotations:[a]}));
 for(const leaders of [[{target:{x:2,y:0},tail:{x:0,y:0}}],[{target:{x:.5,y:.5}}],[{target:{x:.5,y:.5},tail:{x:0,y:0},snap:{to:'leader',leader:1,t:0}}],Array(11).fill(a.leaders[0])])assert.throws(()=>validateAnnotations({annotations:[{...a,leaders}]}));
});

test('leader tails snap to joints, shapes round their corners',async()=>{
 const {annotationGeometry,snapLeaderTail,validateAnnotations,shapeGeometry}=await import('../src/export/blueprint-annotations.js');
 const measure=(text,size)=>text.length*size*.5,a={text:'Engine',fontSize:20,color:'#ffcc55',x:.1,y:.1,target:{x:.9,y:.9},joints:[{x:.5,y:.2}],leader:true,arrow:true,
  leaders:[{target:{x:.2,y:.9},tail:{x:0,y:0},snap:{to:'joint',leader:0,joint:0}}]};
 const g=annotationGeometry(a,400,400,measure);assert.deepEqual(g.leaders[1].start,{x:200,y:80});
 assert.deepEqual(snapLeaderTail(a,g,1,{x:203,y:82},10).snap,{to:'joint',leader:0,joint:0});
 assert.deepEqual(annotationGeometry({...a,joints:undefined},400,400,measure).leaders[1].start,{x:0,y:0},'a missing joint falls back to the stored tail');
 assert.doesNotThrow(()=>validateAnnotations({annotations:[a]}));
 assert.throws(()=>validateAnnotations({annotations:[{...a,leaders:[{...a.leaders[0],snap:{to:'joint',leader:0,joint:-1}}]}]}));
 const s={type:'hexagon',x:.5,y:.5,size:40,rotation:0,stroke:'#b8e0ff',strokeWidth:2,fill:false,fillColor:'#ffffff',fillOpacity:.25};
 assert.ok(!shapeGeometry(s,400,400).path.includes(' A '));assert.equal((shapeGeometry({...s,cornerRadius:10},400,400).path.match(/ A /g)||[]).length,6);
 assert.doesNotThrow(()=>validateAnnotations({shapes:[{...s,cornerRadius:10}]}));for(const cornerRadius of [-1,201,NaN])assert.throws(()=>validateAnnotations({shapes:[{...s,cornerRadius}]}));
});

test('blueprint shapes have bounded sizes, borders and colours',async()=>{
 const {shapeGeometry,validateAnnotations,SHAPE_TYPES}=await import('../src/export/blueprint-annotations.js');
 const s={type:'square',x:.5,y:.5,size:40,rotation:0,stroke:'#b8e0ff',strokeWidth:2,fill:true,fillColor:'#ffffff',fillOpacity:.25};
 assert.deepEqual(SHAPE_TYPES.map(([type])=>type),['circle','triangle','square','pentagon','hexagon','octagon']);
 for(const [type,sides] of [['triangle',3],['square',4],['pentagon',5],['hexagon',6],['octagon',8]])assert.equal(shapeGeometry({...s,type},400,400).points.length,sides);
 const square=shapeGeometry(s,400,400);assert.ok(Math.abs(square.points[1].y-square.points[2].y)<1e-9,'squares sit flat');
 assert.equal(shapeGeometry({...s,type:'circle'},800,800).r,80);
 assert.doesNotThrow(()=>validateAnnotations({shapes:[s],shapesVisible:false}));
 for(const patch of [{type:'star'},{size:1},{size:401},{strokeWidth:-1},{stroke:'red'},{fillOpacity:2},{x:1.5}])assert.throws(()=>validateAnnotations({shapes:[{...s,...patch}]}));
 assert.throws(()=>validateAnnotations({shapes:Array(51).fill(s)}));
});

test('annotation coordinates and typography scale together, with bounded editable data',async()=>{
 const {annotationGeometry,validateAnnotations}=await import('../src/export/blueprint-annotations.js');
 const a={text:'Engine',fontSize:24,color:'#ffcc55',x:.1,y:.2,target:{x:.7,y:.8},leader:true,arrow:true};
 const small=annotationGeometry(a,600,400,(text,size)=>text.length*size*.5),large=annotationGeometry(a,1200,800,(text,size)=>text.length*size*.5);
 for(const key of ['x','y','size','textWidth'])assert.equal(large[key],small[key]*2);
 for(const key of ['start','end'])for(const axis of ['x','y'])assert.equal(large[key][axis],small[key][axis]*2);
 assert.doesNotThrow(()=>validateAnnotations({name:'Engine study',annotations:[a],dimensions:true,dimensionCage:false}));
 for(const patch of [{x:-1},{fontSize:Infinity},{color:'red'},{target:{x:2,y:0}},{text:'x'.repeat(201)}])assert.throws(()=>validateAnnotations({annotations:[{...a,...patch}]}));
 assert.throws(()=>validateAnnotations({annotations:Array(51).fill(a)}));
 for(const dimensionFontSize of [NaN,Infinity,5,97])assert.throws(()=>validateAnnotations({dimensionFontSize}));
 for(const dimensionFontSize of [6,12,30,96])assert.doesNotThrow(()=>validateAnnotations({dimensionFontSize}));
});

test('blueprint style applies to the hull and mounted attachment outline policy',()=>{
 const view=area().view,snap={view,size:{width:600,height:400},preferences:{},scene:{model:makeModel([makeBlock()]),loaded:true,visible:true,hiddenIds:new Set(),selectedIds:new Set()}};
 const lines=imageView(snap,imageDefaults(view,600,400,'blueprint')).view.display;assert.equal(lines.blueprint,true);assert.equal(lines.blueprintAttachmentOutline,true);
 const shaded=imageView(snap,{...imageDefaults(view,600,400,'blueprint'),blueprintStyle:'shaded'}).view.display;assert.equal(shaded.blueprint,false);assert.equal(shaded.blueprintAttachmentOutline,false);
});

test('image export memory budget defaults to 1025 MiB',()=>{
 const options=imageDefaults(area().view);assert.equal(options.budget,1025);assert.doesNotThrow(()=>validateImageOptions(options));
});
