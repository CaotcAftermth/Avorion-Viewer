// Annotation and shape coordinates are fractions of their view box. Font and
// shape sizes use a 400-pixel-high reference view, preserving proportions at
// every export size.
export const SHAPE_TYPES=[['circle','Circle'],['triangle','Triangle'],['square','Square'],['pentagon','Pentagon'],['hexagon','Hexagon'],['octagon','Octagon']];
const SIDES={triangle:3,square:4,pentagon:5,hexagon:6,octagon:8};
export const MAX_JOINTS=10,MAX_SHAPES=50,MAX_LEADERS=10;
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
function arrowHead(points,size){
  const end=points.at(-1);let from=points[0];
  for(let i=points.length-2;i>=0;i--)if(Math.hypot(end.x-points[i].x,end.y-points[i].y)>1e-6){from=points[i];break;}
  const angle=Math.atan2(end.y-from.y,end.x-from.x),length=Math.min(size*.55,Math.hypot(end.x-from.x,end.y-from.y)/3);
  return [end,{x:end.x-length*Math.cos(angle-.45),y:end.y-length*Math.sin(angle-.45)},{x:end.x-length*Math.cos(angle+.45),y:end.y-length*Math.sin(angle+.45)}];
}
function polylineLength(points){let total=0;for(let i=1;i<points.length;i++)total+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);return total;}
// Point a fraction t of the way along a polyline, by length.
export function pointAlong(points,t){
  let remaining=Math.max(0,Math.min(1,t))*polylineLength(points);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.y-a.y);
    if(remaining<=length&&length>0){const f=remaining/length;return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};}
    remaining-=length;
  }
  return {...points.at(-1)};
}
// Closest point on a polyline, with its fraction along the line and distance.
export function nearestAlong(points,q){
  const total=polylineLength(points)||1;let best={t:0,distance:Infinity,point:points[0]},walked=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),f=length?Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(length*length))):0;
    const point={x:a.x+dx*f,y:a.y+dy*f},distance=Math.hypot(point.x-q.x,point.y-q.y);
    if(distance<best.distance)best={t:(walked+f*length)/total,distance,point};walked+=length;
  }
  return best;
}
// Leader 0 is the annotation's main leader. Extra leaders (a.leaders) start at
// a free tail point, the text border, or a point along another leader.
export function annotationGeometry(a,width,height,measure){
  const size=a.fontSize*height/400,lineHeight=size*1.2,pad=size*.25;
  const fullWidth=measure(a.text,size),minWidth=Math.min(fullWidth,Math.max(size*6,width*.25));
  let x=a.x*width;if(x+minWidth>width-pad)x=Math.max(0,width-pad-minWidth);
  const lines=wrapText(a.text,Math.max(size,width-pad-x),size,measure);
  const textWidth=Math.max(0,...lines.map(line=>measure(line,size))),textHeight=lines.length*lineHeight;
  const y=Math.max(0,Math.min(a.y*height,height-pad-textHeight));
  const box={left:x-pad,top:y-pad,right:x+Math.max(textWidth,size)+pad,bottom:y+textHeight+pad};
  const px=p=>({x:p.x*width,y:p.y*height}),specs=[{target:a.target,joints:a.joints,snap:{to:'text'}},...(a.leaders||[])],resolved=[],visiting=new Set();
  function resolve(k){
    if(resolved[k])return resolved[k];visiting.add(k);
    const spec=specs[k],joints=(spec.joints||[]).map(px),end=px(spec.target),next=joints[0]||end,snap=spec.snap;let start,snapped=false;
    if(snap?.to==='text'){start=boxExit(box,next);snapped=true;}
    else if((snap?.to==='leader'||snap?.to==='joint')&&Number.isInteger(snap.leader)&&specs[snap.leader]&&snap.leader!==k&&!visiting.has(snap.leader)&&(snap.leader>0||a.leader)){
      const other=resolve(snap.leader),joint=snap.to==='joint'?other.joints[snap.joint]:null;
      if(snap.to==='leader'||joint){start=joint?{...joint}:pointAlong(other.points,snap.t);snapped=true;}else start=spec.tail?px(spec.tail):boxExit(box,next);
    }
    else start=spec.tail?px(spec.tail):boxExit(box,next);
    const points=[start,...joints,end];visiting.delete(k);
    return resolved[k]={start,joints,end,points,snapped,arrow:arrowHead(points,size)};
  }
  const leaders=specs.map((_,k)=>resolve(k)),main=leaders[0];
  return {x,y,size,lineHeight,lines,textWidth,textHeight,box,leaders,start:main.start,joints:main.joints,end:main.end,points:main.points,arrow:main.arrow,lineWidth:Math.max(.5,height/400)};
}
// Best attachment for leader k's tail near point q (pixels): the end of another
// leader at the text, a point along another leader, or the text border.
export function snapLeaderTail(a,g,k,q,radius){
  let best=null;const consider=(distance,snap,point,bias=0)=>{if(distance<=radius&&(!best||distance-bias<best.score))best={score:distance-bias,snap,point};};
  g.leaders.forEach((leader,i)=>{
    if(i===k||(i===0&&!a.leader))return;
    let owner=i,guard=0;while(owner>0&&a.leaders[owner-1].snap?.to==='leader'&&guard++<20){owner=a.leaders[owner-1].snap.leader;if(owner===k)return;}
    const startDistance=Math.hypot(leader.start.x-q.x,leader.start.y-q.y);consider(startDistance,{to:'leader',leader:i,t:0},leader.start,radius*.5);
    leader.joints.forEach((j,joint)=>consider(Math.hypot(j.x-q.x,j.y-q.y),{to:'joint',leader:i,joint},j,radius*.5));
    const near=nearestAlong(leader.points,q);consider(near.distance,{to:'leader',leader:i,t:near.t},near.point);
  });
  const cx=Math.max(g.box.left,Math.min(g.box.right,q.x)),cy=Math.max(g.box.top,Math.min(g.box.bottom,q.y));
  const inside=q.x>g.box.left&&q.x<g.box.right&&q.y>g.box.top&&q.y<g.box.bottom;
  const edge=inside?Math.min(q.x-g.box.left,g.box.right-q.x,q.y-g.box.top,g.box.bottom-q.y):Math.hypot(cx-q.x,cy-q.y);
  consider(edge,{to:'text'},{x:cx,y:cy});
  return best&&{snap:best.snap,point:best.point};
}
export function shapeGeometry(s,width,height){
  const r=s.size*height/400,cx=s.x*width,cy=s.y*height,strokeWidth=s.strokeWidth*height/400;
  if(s.type==='circle'){const path=`M ${cx-r} ${cy} A ${r} ${r} 0 1 1 ${cx+r} ${cy} A ${r} ${r} 0 1 1 ${cx-r} ${cy} Z`;return {cx,cy,r,strokeWidth,points:null,path};}
  // Even-sided shapes sit flat on their base; odd-sided shapes point upward.
  const n=SIDES[s.type],first=-Math.PI/2+(n%2?0:Math.PI/n)+(s.rotation||0)*Math.PI/180;
  const points=Array.from({length:n},(_,i)=>({x:cx+r*Math.cos(first+i*2*Math.PI/n),y:cy+r*Math.sin(first+i*2*Math.PI/n)}));
  return {cx,cy,r,strokeWidth,points,path:roundedPath(points,(s.cornerRadius||0)*height/400)};
}
// Closed polygon path with circular-arc corners; the radius shrinks where an
// edge is too short to hold it.
function roundedPath(points,radius){
  if(!(radius>0))return 'M '+points.map(p=>`${p.x} ${p.y}`).join(' L ')+' Z';
  const n=points.length,parts=[];
  points.forEach((p,i)=>{
    const prev=points[(i+n-1)%n],next=points[(i+1)%n],a={x:prev.x-p.x,y:prev.y-p.y},b={x:next.x-p.x,y:next.y-p.y};
    const la=Math.hypot(a.x,a.y),lb=Math.hypot(b.x,b.y),angle=Math.acos(Math.max(-1,Math.min(1,(a.x*b.x+a.y*b.y)/(la*lb)))),tan=Math.tan(angle/2);
    const cut=Math.min(radius/tan,la/2,lb/2),arc=cut*tan;
    const p1={x:p.x+a.x/la*cut,y:p.y+a.y/la*cut},p2={x:p.x+b.x/lb*cut,y:p.y+b.y/lb*cut};
    parts.push(`${i?'L':'M'} ${p1.x} ${p1.y} A ${arc} ${arc} 0 0 1 ${p2.x} ${p2.y}`);
  });
  return parts.join(' ')+' Z';
}
export function drawBlueprintShapes(ctx,view,width,height){
  if(view.shapesVisible===false)return;
  ctx.save();ctx.lineJoin='miter';
  for(const s of view.shapes||[]){
    const g=shapeGeometry(s,width,height),path=new Path2D(g.path);
    if(s.fill){ctx.globalAlpha=s.fillOpacity;ctx.fillStyle=s.fillColor;ctx.fill(path);ctx.globalAlpha=1;}
    if(g.strokeWidth>0){ctx.strokeStyle=s.stroke;ctx.lineWidth=g.strokeWidth;ctx.stroke(path);}
  }ctx.restore();
}
export function drawBlueprintAnnotations(ctx,view,width,height){
  drawBlueprintShapes(ctx,view,width,height);
  if(view.annotationsVisible===false)return;
  ctx.save();ctx.textAlign='left';ctx.textBaseline='top';ctx.lineJoin='round';
  for(const a of view.annotations||[]){
    const g=annotationGeometry(a,width,height,(text,size)=>{ctx.font=`${size}px Arial`;return ctx.measureText(text).width;});
    ctx.fillStyle=ctx.strokeStyle=a.color;ctx.lineWidth=g.lineWidth;
    g.leaders.forEach((leader,k)=>{
      if(k===0&&!a.leader)return;
      ctx.beginPath();leader.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
      if(a.arrow){ctx.beginPath();leader.arrow.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();}
    });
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
    if(a.joints!==undefined&&!validJoints(a.joints))throw Error(`Leader lines support up to ${MAX_JOINTS} joints inside their view box.`);
    if(a.leaders!==undefined&&(!Array.isArray(a.leaders)||a.leaders.length>MAX_LEADERS||a.leaders.some((l,i)=>!validLeader(l,i,a.leaders.length))))throw Error(`Each annotation supports up to ${MAX_LEADERS} extra leader lines inside its view box.`);
  }
}
function validJoints(joints){return Array.isArray(joints)&&joints.length<=MAX_JOINTS&&joints.every(j=>j&&unit(j.x)&&unit(j.y));}
function validLeader(l,i,count){
  if(!l||!l.target||!unit(l.target.x)||!unit(l.target.y)||!l.tail||!unit(l.tail.x)||!unit(l.tail.y)||(l.joints!==undefined&&!validJoints(l.joints)))return false;
  if(l.snap===undefined||l.snap.to==='text')return true;
  if(!Number.isInteger(l.snap.leader)||l.snap.leader<0||l.snap.leader>count||l.snap.leader===i+1)return false;
  return l.snap.to==='leader'?unit(l.snap.t):l.snap.to==='joint'&&Number.isInteger(l.snap.joint)&&l.snap.joint>=0&&l.snap.joint<MAX_JOINTS;
}
function validateShapes(view){
  if(view.shapes===undefined)return;
  if(!Array.isArray(view.shapes)||view.shapes.length>MAX_SHAPES)throw Error(`Each view supports up to ${MAX_SHAPES} shapes.`);
  for(const s of view.shapes){
    if(!s||!SHAPE_TYPES.some(([type])=>type===s.type)||!unit(s.x)||!unit(s.y))throw Error('Shapes must stay inside their view box.');
    if(!Number.isFinite(s.size)||s.size<2||s.size>400||!Number.isFinite(s.rotation)||Math.abs(s.rotation)>180||!Number.isFinite(s.strokeWidth)||s.strokeWidth<0||s.strokeWidth>20
      ||(s.cornerRadius!==undefined&&(!Number.isFinite(s.cornerRadius)||s.cornerRadius<0||s.cornerRadius>200))||!HEX.test(s.stroke)||typeof s.fill!=='boolean'||!HEX.test(s.fillColor)||!Number.isFinite(s.fillOpacity)||s.fillOpacity<0||s.fillOpacity>1)throw Error('Invalid shape size, border or color.');
  }
}
