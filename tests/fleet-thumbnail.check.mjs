import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {serveWorkspace} from './local-route.mjs';

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1200,height:700}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));await serveWorkspace(page);await page.goto('http://127.0.0.1:5173/');
 await page.getByRole('button',{name:'Open Viewer',exact:true}).click();
 const xml=await readFile('docs/site/examples/tachi.xml','utf8');
 const results=await page.evaluate(async xml=>{
  const {fleetThumbnail}=await import('/src/fleet/thumbnail.js'),{fleetAsset}=await import('/src/fleet/core.js'),{importFleetXml}=await import('/src/fleet/capture.js'),{makeBlock,makeModel}=await import('/src/block-model.js'),{mountFleetLibrary}=await import('/src/fleet/library.js'),{addFleetAsset}=await import('/src/fleet/state.js');
  const panel=document.createElement('div');panel.id='fleet-thumbnail-proof';panel.style.cssText='position:fixed;inset:0;z-index:99999;background:#303030;padding:20px;color:white';document.body.append(panel);
  const wedge=fleetAsset(makeModel([makeBlock({typeIndex:21,size:{x:8,y:4,z:12},color:'ffff6600'})],'Wedge.xml'));
  const box={...wedge,records:wedge.records.slice()};box.records[6]=0;
  const tachi=await importFleetXml(new File([xml],'Tachi.xml'));
  const attached={...wedge,name:'Attached wedge',parts:[{asset:wedge,matrix:[1,0,0,0,0,1,0,0,0,0,1,0,14,0,0,1]}]};
  const data=[];
  for(const asset of [wedge,box,attached,tachi]){
   const canvas=document.createElement('canvas');fleetThumbnail(canvas,asset);
   const copy=document.createElement('canvas');fleetThumbnail(copy,asset);
   const bytes=canvas.getContext('2d').getImageData(0,0,360,240).data,colors=new Set();let pixels=0,minX=360,minY=240,maxX=0,maxY=0;
   for(let i=0;i<bytes.length;i+=4)if(bytes[i+3]>128){pixels++;colors.add(bytes.slice(i,i+3).join(','));const x=i/4%360,y=Math.floor(i/4/360);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
   data.push({name:asset.name,pixels,colors:colors.size,minX,minY,maxX,maxY,cached:copy.toDataURL()===canvas.toDataURL(),image:canvas.toDataURL()});
  }
  // Exercise real library cards and search redraws, including an existing asset.
  await addFleetAsset(tachi);const host=document.createElement('div');panel.append(host);const library=mountFleetLibrary(host,{});library.search('Tachi');
  const before=host.querySelector('canvas').toDataURL();library.search('no matches');library.search('Tachi');
  const libraryMatches=before===host.querySelector('canvas').toDataURL()&&before===data[3].image;
  library.dispose();return {data,libraryMatches,parts:tachi.parts?.length||0};
 },xml);
 for(const r of results.data){assert.ok(r.pixels>500,JSON.stringify({...r,image:undefined}));assert.ok(r.colors>8,r.name);assert.ok(r.minX>0&&r.minY>0&&r.maxX<359&&r.maxY<239,r.name);assert.equal(r.cached,true);}
 assert.notEqual(results.data[0].image,results.data[1].image,'Wedge geometry must differ from its bounding box');
 assert.notEqual(results.data[0].image,results.data[2].image,'Mounted part transform must affect preview');
 assert.ok(results.parts>0,'Tachi fixture includes mounted turret parts');assert.equal(results.libraryMatches,true);assert.deepEqual(errors,[]);
 await mkdir('test-results',{recursive:true});await page.locator('#fleet-thumbnail-proof').screenshot({path:'test-results/fleet-thumbnails.png'});
 console.log('Fleet thumbnails passed:',results.data.map(({image,...r})=>r));
}finally{await browser.close();}
