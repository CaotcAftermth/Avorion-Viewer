// Read-only comparison of production printable-shell and production Fleet meshes.
import {chromium} from 'playwright';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {serveWorkspace} from './local-route.mjs';
const reports=[],xml=await readFile('docs/site/examples/tachi.xml','utf8');await mkdir('test-results',{recursive:true});
for(const fixture of (process.env.FLEET_SHELL_CASES||'dense20k,features,tachi').split(',')){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-frame-rate-limit']}),errors=[];
 try{
  const cdp=await browser.newBrowserCDPSession(),gpu=(await cdp.send('SystemInfo.getInfo')).gpu.devices;
  const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='log'&&m.text().startsWith('COMPARISON'))console.log(m.text());});await serveWorkspace(page);
  await page.route('http://127.0.0.1:5173/shell-comparison',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#191d23;color:white"><canvas id="capture" width="600" height="480"></canvas></body>'}));await page.goto('http://127.0.0.1:5173/shell-comparison');
  console.log('COMPARISON starting',fixture);
  let deadline;const report=await Promise.race([page.evaluate(async({fixture,xml})=>{
   const THREE=await import('/src/vendor/three.module.js'),{makeBlock,makeModel,BLOCK_DEFINITIONS}=await import('/src/block-model.js'),{fleetAsset,assetModel}=await import('/src/fleet/core.js'),{importFleetXml}=await import('/src/fleet/capture.js'),{buildFleetRender}=await import('/src/fleet/render-cache.js'),{buildTexturedModel}=await import('/src/avorion/lib/geometry/texturedModel.js'),{defaultOrientationProfile}=await import('/src/avorion/lib/avorion/orientation.js'),{DEFAULT_GAME_SHADER}=await import('/src/avorion/types/index.js'),{prepareExport}=await import('/src/export/pipeline.js'),{blockSurfaceGeometry}=await import('/src/avorion/lib/geometry/blockSurface.js'),{configureDepth}=await import('/src/game-renderer.js');
   const profile=defaultOrientationProfile(),params={...DEFAULT_GAME_SHADER,displayOnly:true,simplified:true,instancing:false};let asset;
   if(fixture==='tachi')asset=await importFleetXml(new File([xml],'Tachi.xml'),{excludeThinBlocks:true,thinBlockThreshold:.01});
   else{
    let blocks;
    if(fixture==='dense20k')blocks=Array.from({length:20000},(_,i)=>makeBlock({id:'b'+i,position:{x:(i%20)*2,y:(Math.floor(i/20)%10)*2,z:Math.floor(i/200)*2},size:{x:2,y:2,z:2},color:i%3?'ff64788f':'ffddaa55',secondaryColor:i%4?'8044aabb':undefined}));
    else{
     const glass=BLOCK_DEFINITIONS.find(b=>/glass/i.test(b.displayName)).typeIndex,holo=BLOCK_DEFINITIONS.find(b=>/hologram/i.test(b.displayName)).typeIndex,room=[-15,0,0];
     blocks=[...[-1,1].flatMap(sign=>[
      makeBlock({position:{x:room[0]+sign*4.5,y:0,z:0},size:{x:1,y:10,z:10},color:'ff99aacc'}),
      makeBlock({position:{x:room[0],y:sign*4.5,z:0},size:{x:8,y:1,z:10},color:'ff99aacc'}),
      makeBlock({position:{x:room[0],y:0,z:sign*4.5},size:{x:8,y:8,z:1},color:'ff99aacc'})]),
      makeBlock({typeIndex:10,position:{x:8,y:0,z:0},size:{x:5,y:5,z:5},color:'ff6699bb'}),
      makeBlock({typeIndex:glass,position:{x:0,y:0,z:2.5},size:{x:3,y:3,z:.1},color:'ff99ccff'}),makeBlock({position:{x:0,y:0,z:0},size:{x:2,y:2,z:2},color:'ffdd7755'}),
      makeBlock({typeIndex:holo,position:{x:17,y:6,z:0},size:{x:2,y:3,z:3},color:'8044ddff'}),
      makeBlock({position:{x:22,y:0,z:0},size:{x:2,y:2,z:2},color:'ffdda755'}),makeBlock({position:{x:22,y:0,z:2.0005},size:{x:2,y:2,z:2},color:'ffdda755'})];
    }
    asset=fleetAsset(makeModel(blocks,fixture));
   }
   // Use precisely the retained Fleet blocks and its captured attachment poses
   // for the shell too; neither side gets a different import/filter scope.
   const shellBlocks=[],collect=(a,matrix,posed=false)=>{
    for(const block of assetModel(a).blocks){
     if(!posed){shellBlocks.push({...block,id:'s'+shellBlocks.length});continue;}
     const p=blockSurfaceGeometry(block,profile).positions,points=[];for(let i=0;i<p.length;i+=3)points.push(new THREE.Vector3().fromArray(p,i).applyMatrix4(matrix));
     const bounds=new THREE.Box3().setFromPoints(points),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
     shellBlocks.push({...block,id:'s'+shellBlocks.length,position:{x:center.x,y:center.y,z:center.z},size:{x:size.x,y:size.y,z:size.z},exportPositions:Float32Array.from(points.flatMap(p=>p.sub(center).toArray()))});
    }
    for(const part of a.parts||[])collect(part.asset,matrix.clone().multiply(new THREE.Matrix4().fromArray(part.matrix)),true);
   };collect(asset,new THREE.Matrix4());
   const models=[],geometryStats=group=>{let triangles=0,bytes=0,meshes=0,vertices=0;group.traverse(m=>{if(!m.isMesh)return;const g=m.geometry;meshes++;triangles+=(g.index?.count||g.attributes.position.count)/3;vertices+=g.attributes.position.count;bytes+=(g.index?.array.byteLength||0)+Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0);});return {triangles,geometryBytes:bytes,vertices,drawBatches:meshes};};
   const build=(a,factory)=>{const group=new THREE.Group(),model=factory(a);models.push(model);group.add(model.group);for(const part of a.parts||[]){const child=build(part.asset,factory);child.matrixAutoUpdate=false;child.matrix.fromArray(part.matrix);group.add(child);}return group;};
   let start=performance.now();const reference=build(asset,a=>buildTexturedModel(assetModel(a),profile,{...params,shipName:a.shipName})),referenceBuildMs=performance.now()-start;
   start=performance.now();const fleet=build(asset,a=>buildFleetRender(a,profile,{...params,shipName:a.shipName})),fleetBuildMs=performance.now()-start;
   start=performance.now();const warm=build(asset,a=>buildFleetRender(a,profile,{...params,shipName:a.shipName})),fleetCachedBuildMs=performance.now()-start;
   for(const model of models)for(const material of model.materials)configureDepth(material,true,{value:0});
   const result={fixture,blocks:shellBlocks.length,parts:(asset.parts||[]).length,reference:{...geometryStats(reference),buildMs:referenceBuildMs},fleet:{...geometryStats(fleet),buildMs:fleetBuildMs,cachedBuildMs:fleetCachedBuildMs},shell:null};
   const snapshot={version:1,fileName:asset.name,placement:'displayed',blocks:shellBlocks,warnings:[]},options={format:'stl',mode:'shell',scope:'all',longest:100,budget:1024,unitScale:1,cleanup:true,includeTransparent:true,tolerance:0,fillCavities:true};let lastLog=0,prepared;
   start=performance.now();console.log('COMPARISON '+fixture+' shell preparation ('+shellBlocks.length+' blocks)');
   try{prepared=await prepareExport(snapshot,options,(percent,message)=>{if(performance.now()-lastLog>4000){console.log('COMPARISON '+fixture+' '+Math.round(percent)+'% '+message);lastLog=performance.now();}});result.shell={buildMs:performance.now()-start,triangles:prepared.geometries.reduce((n,g)=>n+g.indices.length/3,0),rawPositionIndexBytes:prepared.geometries.reduce((n,g)=>n+g.positions.byteLength+g.indices.byteLength,0),downloadable:prepared.downloadable,validation:prepared.summary,warnings:prepared.warnings};}catch(error){result.shell={buildMs:performance.now()-start,error:error.message};}
   console.log('COMPARISON '+fixture+' shell completed '+JSON.stringify({buildMs:result.shell.buildMs,triangles:result.shell.triangles,error:result.shell.error,downloadable:result.shell.downloadable}));
   if(!prepared){models.forEach(m=>m.dispose());return result;}
   const shell=new THREE.Group();for(const object of prepared.objects){const source=prepared.geometries[object.geometry],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(source.positions,3));g.setIndex(new THREE.BufferAttribute(source.indices,1));g.computeVertexNormals();const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:prepared.materials[object.material]?.hex||'#aaaaaa',roughness:.65,metalness:.15,flatShading:true,side:THREE.DoubleSide}));mesh.position.fromArray(object.translation);shell.add(mesh);}result.shell.renderGeometry=geometryStats(shell);
   const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.setSize(600,480,false);
   const scene=new THREE.Scene();scene.add(reference,fleet,shell,new THREE.HemisphereLight(0xffffff,0x657080,2));const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(-3,5,4);scene.add(light);
   const bounds=new THREE.Box3().setFromObject(reference),center=bounds.getCenter(new THREE.Vector3()),radius=bounds.getBoundingSphere(new THREE.Sphere()).radius,camera=new THREE.PerspectiveCamera(35,600/480,radius*.01,radius*15),distance=radius/Math.sin(THREE.MathUtils.degToRad(35/2))*1.08;
   result.fleet.bounds=new THREE.Box3().setFromObject(fleet).getSize(new THREE.Vector3()).toArray();result.shell.bounds=new THREE.Box3().setFromObject(shell).getSize(new THREE.Vector3()).toArray();
   const neutral=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}),originalMaterials=new Map();for(const group of [reference,fleet,shell])group.traverse(m=>{if(m.isMesh)originalMaterials.set(m,m.material);});
   const setMaterial=(group,mode)=>group.traverse(m=>{if(m.isMesh)m.material=mode==='neutral'?neutral:originalMaterials.get(m);});
   const visible=chosen=>{reference.visible=chosen===reference;fleet.visible=chosen===fleet;shell.visible=chosen===shell;};
   const canvas=document.getElementById('capture'),ctx=canvas.getContext('2d'),images=[],diff=(a,b)=>{let silhouette=0,changed=0,error=0,union=0;for(let i=0;i<a.length;i+=4){const va=a[i+3]>128,vb=b[i+3]>128;if(va||vb)union++;if(va!==vb)silhouette++;let delta=0;for(let k=0;k<3;k++){const d=Math.abs(a[i+k]-b[i+k]);error+=d;delta=Math.max(delta,d);}if(delta>3)changed++;}return {silhouettePixels:silhouette,silhouetteFractionOfObject:union?silhouette/union:0,changedPixels:changed,meanChannelDifference:error/(600*480*3)};};
   function draw(group,mode){visible(group);setMaterial(group,mode);renderer.setClearColor(0,0);renderer.render(scene,camera);ctx.clearRect(0,0,600,480);ctx.drawImage(renderer.domElement,0,0);return ctx.getImageData(0,0,600,480).data;}
   result.views=[];
   for(let i=0;i<8;i++){
    const direction=new THREE.Vector3(Math.sin(i*Math.PI/4),i%2?.55:.15,Math.cos(i*Math.PI/4)).normalize();camera.position.copy(center).addScaledVector(direction,distance);camera.lookAt(center);camera.updateMatrixWorld();
    const original=draw(reference,'neutral'),fleetPixels=draw(fleet,'neutral'),shellPixels=draw(shell,'neutral');const geometry={fleet:diff(original,fleetPixels),shell:diff(original,shellPixels)};
    const sourceAppearance=draw(reference,'actual'),fleetAppearance=draw(fleet,'actual'),shellAppearance=draw(shell,'actual');result.views.push({angle:i*45,geometry,appearance:{fleet:diff(sourceAppearance,fleetAppearance),shell:diff(sourceAppearance,shellAppearance)}});
    if(i===1){for(const [name,group] of [['Original',reference],['Fleet mesh',fleet],['Printable shell',shell]]){draw(group,'actual');images.push({label:name,image:canvas.toDataURL()});}}
   }
   const probe=(group,origin,direction)=>{setMaterial(group,'neutral');group.updateMatrixWorld(true);group.traverse(m=>{if(m.isMesh)m.raycast=THREE.Mesh.prototype.raycast;});const ray=new THREE.Raycaster(new THREE.Vector3(...origin).sub(new THREE.Vector3(...asset.origin)),new THREE.Vector3(...direction));const hits=ray.intersectObject(group,true);return hits[0]?.distance??null;};
   if(fixture==='features'){
    result.probes={cavityInnerWall:{reference:probe(reference,[-15,0,0],[1,0,0]),fleet:probe(fleet,[-15,0,0],[1,0,0]),shell:probe(shell,[-15,0,0],[1,0,0])},hangarOpening:{reference:probe(reference,[8,0,-10],[0,0,1]),fleet:probe(fleet,[8,0,-10],[0,0,1]),shell:probe(shell,[8,0,-10],[0,0,1])},realGap:{reference:probe(reference,[18,0,1.00025],[1,0,0]),fleet:probe(fleet,[18,0,1.00025],[1,0,0]),shell:probe(shell,[18,0,1.00025],[1,0,0])}};
    start=performance.now();const retained=await prepareExport(snapshot,{...options,fillCavities:false});result.shellCavitiesRetained={buildMs:performance.now()-start,triangles:retained.geometries[0].indices.length/3,solidVolume:retained.geometries[0].solidVolume,downloadable:retained.downloadable};result.shell.solidVolume=prepared.geometries[0].solidVolume;
   }
   // Two render comparisons: same flat shader isolates geometry; actual shaders
   // compare the real visual feature cost. Both use 24 shared-mesh placements.
   renderer.setSize(1600,1000,false);const size=bounds.getSize(new THREE.Vector3()),fleetScene=new THREE.Scene();fleetScene.add(light.clone(),new THREE.HemisphereLight(0xffffff,0x657080,2));
   const diagonal=Math.hypot(size.x*6.7,size.z*4.5,size.y),fleetCamera=new THREE.PerspectiveCamera(35,1.6,diagonal*.01,diagonal*10),gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
   result.performance=[];
   for(const mode of ['neutral','actual'])for(const [name,group] of [['fleet',fleet],['shell',shell]]){
    setMaterial(group,mode);group.visible=true;const copies=new THREE.Group();for(let i=0;i<24;i++){const clone=group.clone(true);clone.visible=true;clone.position.set((i%6-2.5)*size.x*1.2-center.x,-center.y,(Math.floor(i/6)-1.5)*size.z*1.2-center.z);copies.add(clone);}fleetScene.add(copies);
    fleetCamera.position.set(diagonal,diagonal*.65,diagonal);fleetCamera.lookAt(0,0,0);fleetCamera.updateMatrixWorld();await renderer.compileAsync(fleetScene,fleetCamera);for(let warm=0;warm<5;warm++){renderer.render(fleetScene,fleetCamera);gl.finish();await new Promise(requestAnimationFrame);}
    const times=[],gpu=[],pending=[];let count=0,start,last;await new Promise(resolve=>{function step(now){start??=now;last=now;const phase=(now-start)/2500*Math.PI*.4;fleetCamera.position.set(Math.sin(.8+phase)*diagonal*1.4,diagonal*.65,Math.cos(.8+phase)*diagonal*1.4);fleetCamera.lookAt(0,0,0);fleetCamera.updateMatrixWorld();
     if(ext)for(let i=pending.length-1;i>=0;i--){const q=pending[i];if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){if(!gl.getParameter(ext.GPU_DISJOINT_EXT)&&now-start>300)gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);pending.splice(i,1);}}
     let query;if(ext&&now-start>300&&pending.length<12){query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query);}const t=performance.now();renderer.render(fleetScene,fleetCamera);if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(query);}if(now-start>300){times.push(performance.now()-t);count++;}if(now-start>=2500&&count>=60){resolve();return;}requestAnimationFrame(step);}requestAnimationFrame(step);});
    pending.forEach(q=>gl.deleteQuery(q));const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]??null;result.performance.push({mode,name,placements:24,fps:count/((last-start-300)/1000),medianSubmitMs:median(times),medianGpuMs:median(gpu),gpuSamples:gpu.length,drawCalls:renderer.info.render.calls,submittedTriangles:renderer.info.render.triangles});fleetScene.remove(copies);
   }
   result.images=images;models.forEach(m=>m.dispose());shell.traverse(m=>{if(m.isMesh){m.geometry.dispose();originalMaterials.get(m).dispose();}});neutral.dispose();renderer.dispose();return result;
  },{fixture,xml}),new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('Comparison exceeded 180 seconds for '+fixture)),180000);})]).finally(()=>clearTimeout(deadline));
  assert.deepEqual(errors,[]);report.gpu=gpu;for(const image of report.images||[])await writeFile(`test-results/shell-vs-fleet-${fixture}-${image.label.replaceAll(' ','-').toLowerCase()}.png`,Buffer.from(image.image.split(',')[1],'base64'));delete report.images;reports.push(report);
  await writeFile('test-results/shell-vs-fleet-comparison.json',JSON.stringify({method:'Production Fleet merged meshes versus production prepareExport printable shell. Same retained blocks and frozen attachment poses; thin cutoff 0.01; native coordinates, unitScale 1, cleanup on, zero simplification tolerance, transparent geometry included, cavities filled by default. Eight outside viewpoints, 600×480. Silhouettes use the same opaque white material to isolate geometry; appearance uses native shaders and the shell’s single basic PBR material. Rendering benchmark uses 24 shared-mesh placements, 1600×1000, uncapped installed Chrome, Shaders compiled and five completed GPU warmup frames before each variant; at least 60 samples after another 300 ms warmup. GPU timer queries isolate drawing; rAF FPS is browser-paced, not an app FPS prediction. Geometry bytes exclude textures, JS/WASM overhead and other render targets. Not a full app FPS benchmark.',reports},null,2));
  console.log('COMPARISON result',fixture,JSON.stringify({fleet:report.fleet,shell:report.shell,performance:report.performance,probes:report.probes}));
 }finally{await browser.close();}
}
