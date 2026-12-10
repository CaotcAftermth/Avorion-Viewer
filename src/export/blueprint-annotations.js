// Annotation and shape coordinates are fractions of their view box. Font and
// shape sizes use a 400-pixel-high reference view, preserving proportions at
// every export size.
export const SHAPE_TYPES=[['circle','Circle'],['triangle','Triangle'],['square','Square'],['pentagon','Pentagon'],['hexagon','Hexagon'],['octagon','Octagon']];
const SIDES={triangle:3,square:4,pentagon:5,hexagon:6,octagon:8};
export const MAX_JOINTS=10,MAX_SHAPES=50;
const HEX=/^#[0-9a-f]{6}$/i,unit=v=>Number.isFinite(v)&&v>=0&&v<=1;

// Break text into lines no wider than maxWidth. Words longer than a line are
// split between characters so nothing is ever pushed past the edge.
export function wrapText(text,maxWidth,size,measure){
  const lines=[];
  for(const paragraph of String(text).split('\n')){
    let line='';
    for(const word of paragraph.split(' ')){
      const candidate=line?`${line} ${word}`:word;
      if(measure(candidate,size)<=maxWidth){line=candidate;continue;}
      if(line)lines.push(line);
      line=word;
      while(line.length>1&&measure(line,size)>maxWidth){
        let cut=line.length-1;while(cut>1&&measure(line.slice(0,cut),size)>maxWidth)cut--;
        lines.push(line.slice(0,cut));line=line.slice(cut);
      }
    }
    lines.push(line);
  }
  return lines;
}
// Where the ray from the text box centre towards point leaves the box.
function boxExit(box,point){
  const cx=(box.left+box.right)/2,cy=(box.top+box.bottom)/2,dx=point.x-cx,dy=point.y-cy;
  const t=Math.min(dx?(box.right-cx)/Math.abs(dx):Infinity,dy?(box.bottom-cy)/Math.abs(dy):Infinity);
  return t>=1?{...point}:{x:cx+dx*t,y:cy+dy*t};
}
export function annotationGeometry(a,width,height,measure){
  const size=a.fontSize*height/400,lineHeight=size*1.2,pad=size*.25;
  const fullWidth=measure(a.text,size),minWidth=Math.min(fullWidth,Math.max(size*6,width*.25));
  let x=a.x*width;if(x+minWidth>width-pad)x=Math.max(0,width-pad-minWidth);
  const lines=wrapText(a.text,Math.max(size,width-pad-x),size,measure);
  const textWidth=Math.max(0,...lines.map(line=>measure(line,size))),textHeight=lines.length*lineHeight;
  const y=Math.max(0,Math.min(a.y*height,height-pad-textHeight));
  const box={left:x-pad,top:y-pad,right:x+Math.max(textWidth,size)+pad,bottom:y+textHeight+pad};
  const joints=(a.joints||[]).map(j=>({x:j.x*width,y:j.y*height})),end={x:a.target.x*width,y:a.target.y*height};
  const start=boxExit(box,joints[0]||end),points=[start,...joints,end];
  let from=start;for(let i=points.length-2;i>=0;i--)if(Math.hypot(end.x-points[i].x,end.y-points[i].y)>1e-6){from=points[i];break;}
  const angle=Math.atan2(end.y-from.y,end.x-from.x),length=Math.min(size*.55,Math.hypot(end.x-from.x,end.y-from.y)/3);
  const arrow=[end,{x:end.x-length*Math.cos(angle-.45),y:end.y-length*Math.sin(angle-.45)},{x:end.x-length*Math.cos(angle+.45),y:end.y-length*Math.sin(angle+.45)}];
  return {x,y,size,lineHeight,lines,textWidth,textHeight,box,start,joints,end,points,arrow,lineWidth:Math.max(.5,height/400)};
}
export function shapeGeometry(s,width,height){
  const r=s.size*height/400,cx=s.x*width,cy=s.y*height,strokeWidth=s.strokeWidth*height/400;
  if(s.type==='circle')return {cx,cy,r,strokeWidth,points:null};
  // Even-sided shapes sit flat on their base; odd-sided shapes point upward.
  const n=SIDES[s.type],first=-Math.PI/2+(n%2?0:Math.PI/n)+(s.rotation||0)*Math.PI/180;
  return {cx,cy,r,strokeWidth,points:Array.from({length:n},(_,i)=>({x:cx+r*Math.cos(first+i*2*Math.PI/n),y:cy+r*Math.sin(first+i*2*Math.PI/n)}))};
}
export function drawBlueprintShapes(ctx,view,width,height){
  if(view.shapesVisible===false)return;
  ctx.save();ctx.lineJoin='miter';
  for(const s of view.shapes||[]){
    const g=shapeGeometry(s,width,height);ctx.beginPath();
    if(g.points){g.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();}else ctx.arc(g.cx,g.cy,g.r,0,Math.PI*2);
    if(s.fill){ctx.globalAlpha=s.fillOpacity;ctx.fillStyle=s.fillColor;ctx.fill();ctx.globalAlpha=1;}
    if(g.strokeWidth>0){ctx.strokeStyle=s.stroke;ctx.lineWidth=g.strokeWidth;ctx.stroke();}
  }ctx.restore();
}
export function drawBlueprintAnnotations(ctx,view,width,height){
  drawBlueprintShapes(ctx,view,width,height);
  if(view.annotationsVisible===false)return;
  ctx.save();ctx.textAlign='left';ctx.textBaseline='top';ctx.lineJoin='round';
  for(const a of view.annotations||[]){
    const g=annotationGeometry(a,width,height,(text,size)=>{ctx.font=`${size}px Arial`;return ctx.measureText(text).width;});
    ctx.fillStyle=ctx.strokeStyle=a.color;ctx.lineWidth=g.lineWidth;
    if(a.leader){ctx.beginPath();g.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
      if(a.arrow){ctx.beginPath();g.arrow.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();}}
    ctx.font=`${g.size}px Arial`;g.lines.forEach((line,i)=>ctx.fillText(line,g.x,g.y+i*g.lineHeight));
  }ctx.restore();
}
export function validateAnnotations(view){
  if(view.dimensionFontSize!==undefined&&(!Number.isFinite(view.dimensionFontSize)||view.dimensionFontSize<6||view.dimensionFontSize>96))throw Error('Dimensions font size must be between 6 and 96.');
  if(view.name!==undefined&&(typeof view.name!=='string'||view.name.length>100))throw Error('View names must contain at most 100 characters.');
  for(const key of ['dimensions','dimensionCage','annotationsVisible','shapesVisible'])if(view[key]!==undefined&&typeof view[key]!=='boolean')throw Error('Invalid view display setting.');
  validateShapes(view);
  if(view.annotations===undefined)return;
  if(!Array.isArray(view.annotations)||view.annotations.length>50)throw Error('Each view supports up to 50 annotations.');
  for(const a of view.annotations){
    if(!a||typeof a.text!=='string'||a.text.length>200||!Number.isFinite(a.fontSize)||a.fontSize<6||a.fontSize>96||!HEX.test(a.color)||typeof a.leader!=='boolean'||typeof a.arrow!=='boolean')throw Error('Invalid annotation text or style.');
    if(!a.target||[a.x,a.y,a.target.x,a.target.y].some(v=>!unit(v)))throw Error('Annotations must stay inside their view box.');
    if(a.joints!==undefined&&(!Array.isArray(a.joints)||a.joints.length>MAX_JOINTS||a.joints.some(j=>!j||!unit(j.x)||!unit(j.y))))throw Error(`Leader lines support up to ${MAX_JOINTS} joints inside their view box.`);
  }
}
function validateShapes(view){
  if(view.shapes===undefined)return;
  if(!Array.isArray(view.shapes)||view.shapes.length>MAX_SHAPES)throw Error(`Each view supports up to ${MAX_SHAPES} shapes.`);
  for(const s of view.shapes){
    if(!s||!SHAPE_TYPES.some(([type])=>type===s.type)||!unit(s.x)||!unit(s.y))throw Error('Shapes must stay inside their view box.');
    if(!Number.isFinite(s.size)||s.size<2||s.size>400||!Number.isFinite(s.rotation)||Math.abs(s.rotation)>180||!Number.isFinite(s.strokeWidth)||s.strokeWidth<0||s.strokeWidth>20
      ||!HEX.test(s.stroke)||typeof s.fill!=='boolean'||!HEX.test(s.fillColor)||!Number.isFinite(s.fillOpacity)||s.fillOpacity<0||s.fillOpacity>1)throw Error('Invalid shape size, border or color.');
  }
}
