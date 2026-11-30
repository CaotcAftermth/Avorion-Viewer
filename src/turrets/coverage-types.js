import {coverageTypes,activeCoverageType,activeCoverageTypes} from './coverage-groups.js';
export {coverageTypes,activeCoverageType,activeCoverageTypes} from './coverage-groups.js';
import {currentCoverage,coverageProgressValue} from './coverage-state.js';
import {thumbnail} from './thumbnail.js';
const icons=new WeakMap();
function typeIcon(asset){
 if(!asset?.blocks?.length||typeof document==='undefined')return null;let canvas=icons.get(asset);if(canvas)return canvas;
 canvas=document.createElement('canvas');
 try{
  thumbnail(canvas,asset);
  // Trim transparent library-preview margins so small legend icons stay legible.
  const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let x0=canvas.width,y0=canvas.height,x1=-1,y1=-1;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]>8){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
  if(x1>=x0){const icon=document.createElement('canvas');icon.width=72;icon.height=48;const w=x1-x0+1,h=y1-y0+1,scale=Math.min(68/w,44/h);icon.getContext('2d').drawImage(canvas,x0,y0,w,h,(72-w*scale)/2,(48-h*scale)/2,w*scale,h*scale);canvas=icon;}
 }catch{canvas.width=36;canvas.height=24;}
 icons.set(asset,canvas);return canvas;
}
// Groups are derived from authored design data, independently of mounting pose.
const hits=new WeakMap(),pendingResults=new WeakMap();
export function pendingCoverageLegend(scene){const mounts=scene.model?.turretMounts;if(!mounts?.length)return null;let result=pendingResults.get(mounts);if(!result){result={mode:'slice',polar:{partial:true},warnings:[],turrets:mounts.map((m,i)=>({id:m.id,name:m.asset?.name,colorIndex:i}))};pendingResults.set(mounts,result);}return result;}
export function coverageLegendFeedback(scene,now=performance.now()){
 const state=currentCoverage(scene);return {loading:!!state&&!state.final&&!state.error,blocked:!!state&&(!state.final||!!state.error),progress:state?.progress,fill:coverageProgressValue(state,now),hasJob:!!state,completedAt:state?.completedAt,now};
}
export function coverageLegendAnimating(scene,view){if(!scene.showFireCoverage||view?.display?.showOverlays===false||(scene.weaponCoverage?.mode||'slice')!=='slice')return false;const f=coverageLegendFeedback(scene);return f.loading||f.completedAt!=null&&f.now-f.completedAt<1950;}
export function completionPulse(completedAt,now){const age=now-completedAt;return completedAt!=null&&age>=0&&age<1950?Math.sin(Math.PI*(age%650)/650):0;}

export function drawTypeLegend(ctx,scene,view,result,width,height,navigation=null){
 const feedback=coverageLegendFeedback(scene),types=coverageTypes(scene,result),selected=new Set(activeCoverageTypes(scene,result).map(t=>t.key)),rows=[],rowHeight=38;
 // Use the live navigation bounds, including widget size and sidebar offsets.
 let top=24,right=width-12;
 if(navigation){
  if(height-navigation.bottom-148>=rowHeight){top=Math.max(top,navigation.bottom+12);right=Math.min(right,navigation.right);}
  else right=Math.min(right,navigation.left-12);
 }
 const available=Math.max(1,right-12),perColumn=Math.max(1,Math.floor((height-top-136)/rowHeight)),columnWidth=Math.min(240,available,Math.max(120,width/2)),capacity=perColumn,pages=Math.ceil(types.length/capacity),page=Math.min(pages-1,Math.max(0,view.coverageLegendPage||0));view.coverageLegendPage=page;
 ctx.font='12px sans-serif';
 for(let j=0;j<Math.min(capacity,types.length-page*capacity);j++){const i=page*capacity+j,type=types[i],x=right-columnWidth,y=top+j*rowHeight;
  ctx.fillStyle=selected.has(type.key)?'#37516aee':'#07111cee';ctx.fillRect(x,y,columnWidth-4,35);
  if(feedback.hasJob){ctx.fillStyle='#477ba966';ctx.fillRect(x,y,(columnWidth-4)*feedback.fill,35);}
  const pulse=completionPulse(feedback.completedAt,feedback.now);if(pulse>0){ctx.save();ctx.strokeStyle='rgba(130,181,228,'+pulse+')';ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,columnWidth-6,33);ctx.restore();}
  const icon=typeIcon(type.asset);if(icon)ctx.drawImage(icon,x+5,y+5,36,24);ctx.fillStyle='#edf4fc';ctx.fillText(type.name+' × '+type.ids.length,x+46,y+22,columnWidth-58);rows.push({x,y,width:columnWidth-4,height:35,key:type.key,disabled:feedback.blocked});
 }if(pages>1){const x=right-columnWidth,y=height-122;ctx.fillStyle='#07111cee';ctx.fillRect(x,y,columnWidth-4,24);ctx.fillStyle='#edf4fc';ctx.fillText('‹ Previous     '+(page+1)+'/'+pages+'     Next ›',x+6,y+16,columnWidth-16);rows.push({x,y,width:columnWidth/2,height:24,page:(page+pages-1)%pages},{x:x+columnWidth/2,y,width:columnWidth/2-4,height:24,page:(page+1)%pages});}hits.set(view,{scene,rows});
}
export function pickCoverageType(scene,view,x,y,modifiers={}){
 const state=hits.get(view);if(!scene.showFireCoverage||view.display?.showOverlays===false||scene.weaponCoverage?.mode==='sphere'||scene.weaponCoverage?.sliceStyle==='legacy'||state?.scene!==scene)return false;
 const hit=state.rows.find(r=>x>=r.x&&x<=r.x+r.width&&y>=r.y&&y<=r.y+r.height);if(!hit)return false;if(hit.disabled||hit.key&&coverageLegendFeedback(scene).blocked)return true;if(hit.page!==undefined){view.coverageLegendPage=hit.page;return true;}
 const selected=new Set(scene.coverageTypeKey?[scene.coverageTypeKey]:scene.coverageTypeKeys||[]);
 if(modifiers.ctrlKey||modifiers.metaKey){if(selected.has(hit.key))selected.delete(hit.key);else selected.add(hit.key);}
 else{const only=selected.size===1&&selected.has(hit.key);selected.clear();if(!only)selected.add(hit.key);}
 scene.coverageTypeKeys=[...selected];scene.coverageTypeKey=selected.size===1?[...selected][0]:null;scene.coverageInspection=null;scene.coverageHover=null;scene.selectedTurretId=null;scene.selectedTurretIds=new Set();return true;
}
