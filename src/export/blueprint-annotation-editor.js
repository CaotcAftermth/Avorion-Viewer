import {annotationGeometry,MAX_JOINTS} from './blueprint-annotations.js';

export function mountAnnotationEditor(stage,{panels,views,selectView,changed,onSelect=()=>{}}){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.classList.add('blueprint-annotations');stage.append(svg);
  const measure=document.createElement('canvas').getContext('2d');let selectedView=0,selected=-1,selectedJoint=-1,drag;
  const editors=new Map(),clamp=v=>Math.max(0,Math.min(1,v));
  const measureText=(text,size)=>{measure.font=`${size}px Arial`;return measure.measureText(text).width;};
  function node(tag,attrs={},text){const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);if(text!==undefined)n.textContent=text;return n;}
  function select(index,item,joint=-1){selectView(index);if(item>=0)onSelect();selectedView=index;selected=item;selectedJoint=joint;for(const editor of editors.values())editor.sync();editors.get(index)?.reveal();refresh();}
  // Pointer position as a fraction of a view panel.
  function panelPoint(event,p){
    const rect=stage.getBoundingClientRect();
    return {x:clamp(((event.clientX-rect.left)/rect.width*Number(stage.dataset.width)-p.x)/p.width),y:clamp(((event.clientY-rect.top)/rect.height*Number(stage.dataset.height)-p.y)/p.height)};
  }
  function refresh(){
    svg.replaceChildren();let boxes;try{boxes=panels();}catch{return;}
    const width=Number(stage.dataset.width),height=Number(stage.dataset.height);svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    boxes.forEach((p,index)=>{
      const view=views()[index];if(view.annotationsVisible===false)return;
      const clip=node('clipPath',{id:`annotation-clip-${index}`});clip.append(node('rect',{x:p.x,y:p.y,width:p.width,height:p.height}));svg.append(clip);
      const group=node('g',{'clip-path':`url(#annotation-clip-${index})`});svg.append(group);
      (view.annotations||[]).forEach((a,item)=>{
        const g=annotationGeometry(a,p.width,p.height,measureText);
        const part=node('g',{transform:`translate(${p.x} ${p.y})`});group.append(part);
        const selectedHere=index===selectedView&&item===selected,ids={'data-view':index,'data-item':item};
        if(a.leader){
          const points=g.points.map(q=>`${q.x},${q.y}`).join(' ');
          part.append(node('polyline',{points,fill:'none',stroke:a.color,'stroke-width':g.lineWidth,'stroke-linejoin':'round'}));
          if(a.arrow)part.append(node('polygon',{points:g.arrow.map(q=>`${q.x},${q.y}`).join(' '),fill:a.color,stroke:'none'}));
          // Wide invisible stroke: drag the line to bend it at a new joint.
          part.append(node('polyline',{points,fill:'none',stroke:'transparent','stroke-width':Math.max(g.lineWidth*8,p.height*.02),'stroke-linejoin':'round',class:'blueprint-leader-hit','data-annotation':'leader',...ids}));
        }
        const text=node('text',{fill:a.color,stroke:'none','font-family':'Arial','font-size':g.size,'dominant-baseline':'text-before-edge'});
        g.lines.forEach((line,i)=>text.append(node('tspan',{x:g.x,y:g.y+i*g.lineHeight},line)));part.append(text);
        part.append(node('rect',{x:g.x,y:g.y,width:Math.max(g.textWidth,g.size),height:g.textHeight,fill:'transparent',stroke:selectedHere?'#f3ca6a':'none','stroke-width':g.lineWidth,'data-annotation':'text',...ids,tabindex:0,role:'button','aria-label':`Move annotation ${item+1} in view ${index+1}`}));
        if(!selectedHere||!a.leader)return;
        const handle=Math.max(g.size*.35,p.height*.025);
        g.joints.forEach((j,joint)=>part.append(node('rect',{x:j.x-handle*.4,y:j.y-handle*.4,width:handle*.8,height:handle*.8,fill:joint===selectedJoint?'#f3ca6a':'none',stroke:a.color,'stroke-width':g.lineWidth,'data-annotation':'joint','data-joint':joint,...ids,tabindex:0,role:'button','aria-label':`Move leader joint ${joint+1}`})));
        // Transparent ring with a centre dot marking exactly where the arrow lands.
        part.append(node('circle',{cx:g.end.x,cy:g.end.y,r:handle,fill:'none',stroke:a.color,'stroke-width':g.lineWidth,'stroke-dasharray':`${g.lineWidth*3} ${g.lineWidth*2}`,'data-annotation':'target',...ids,tabindex:0,role:'button','aria-label':'Move annotation reference point'}));
        part.append(node('circle',{cx:g.end.x,cy:g.end.y,r:Math.max(g.lineWidth*1.5,handle*.12),fill:'#f3ca6a',stroke:'none','pointer-events':'none',class:'blueprint-target-dot'}));
      });
    });
  }
  function nearestSegment(a,p,point){
    const g=annotationGeometry(a,p.width,p.height,measureText),q={x:point.x*p.width,y:point.y*p.height};let best=0,distance=Infinity;
    for(let i=0;i<g.points.length-1;i++){
      const s=g.points[i],e=g.points[i+1],dx=e.x-s.x,dy=e.y-s.y,t=Math.max(0,Math.min(1,((q.x-s.x)*dx+(q.y-s.y)*dy)/(dx*dx+dy*dy||1)));
      const d=Math.hypot(s.x+dx*t-q.x,s.y+dy*t-q.y);if(d<distance){distance=d;best=i;}
    }
    return best;
  }
  function addJoint(a,index,point){
    a.joints??=[];if(a.joints.length>=MAX_JOINTS)return -1;
    const p=panels()[index];
    if(!point){const g=annotationGeometry(a,p.width,p.height,measureText),s=g.points.at(-2),e=g.end;point={x:clamp((s.x+e.x)/2/p.width),y:clamp((s.y+e.y)/2/p.height)};a.joints.push(point);return a.joints.length-1;}
    const at=nearestSegment(a,p,point);a.joints.splice(at,0,point);return at;
  }
  function removeJoint(a,joint){if(!a.joints?.length)return;a.joints.splice(joint>=0?joint:a.joints.length-1,1);if(!a.joints.length)delete a.joints;}
  svg.addEventListener('pointerdown',event=>{
    const hit=event.target.closest('[data-annotation]');if(!hit||event.button!==0)return;event.preventDefault();event.stopPropagation();
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item),kind=hit.dataset.annotation,joint=kind==='joint'?Number(hit.dataset.joint):-1;select(index,item,joint);
    const a=views()[index].annotations[item];drag={id:event.pointerId,index,item,kind,joint,x:event.clientX,y:event.clientY,before:structuredClone(a)};svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;event.stopPropagation();
    const p=panels()[drag.index],rect=stage.getBoundingClientRect(),a=views()[drag.index].annotations[drag.item];
    if(drag.kind==='leader'){
      if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4)return;
      const joint=addJoint(a,drag.index,panelPoint(event,p));if(joint<0){drag.kind='none';return;}
      drag.kind='joint';drag.joint=joint;selectedJoint=joint;editors.get(drag.index)?.sync();
    }
    if(drag.kind==='joint'){Object.assign(a.joints[drag.joint],panelPoint(event,p));refresh();return;}
    if(drag.kind==='none')return;
    const dx=(event.clientX-drag.x)/rect.width*Number(stage.dataset.width)/p.width,dy=(event.clientY-drag.y)/rect.height*Number(stage.dataset.height)/p.height;
    const target=drag.kind==='target'?a.target:a,before=drag.kind==='target'?drag.before.target:drag.before;
    target.x=clamp(before.x+dx);target.y=clamp(before.y+dy);refresh();
  });
  function finish(event,cancel=false){if(!drag||event.pointerId!==drag.id)return;event.stopPropagation();if(cancel)views()[drag.index].annotations[drag.item]=drag.before;drag=null;if(svg.hasPointerCapture(event.pointerId))svg.releasePointerCapture(event.pointerId);changed();refresh();}
  svg.addEventListener('pointerup',event=>finish(event));svg.addEventListener('pointercancel',event=>finish(event,true));
  svg.addEventListener('lostpointercapture',()=>{drag=null;});
  svg.addEventListener('dblclick',event=>{
    const hit=event.target.closest('[data-annotation=joint]');if(!hit)return;event.preventDefault();event.stopPropagation();
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item);removeJoint(views()[index].annotations[item],Number(hit.dataset.joint));select(index,item);changed();
  });
  svg.addEventListener('keydown',event=>{
    const hit=event.target.closest('[data-annotation]');if(!hit)return;
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item),joint=hit.dataset.annotation==='joint'?Number(hit.dataset.joint):-1;
    if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();select(index,item,joint);}
    else if(joint>=0&&(event.key==='Delete'||event.key==='Backspace')){event.preventDefault();event.stopPropagation();removeJoint(views()[index].annotations[item],joint);select(index,item);changed();}
  });
  function mount(host,view,index,field,el){
    const title=`View ${index+1}`,section=el('details');section.className='blueprint-subsection';section.append(el('summary','Annotations'));host.append(section);
    const list=el('select'),newText=el('input'),add=el('button','Add annotation'),row=el('div');row.className='blueprint-annotation-add';
    view.annotations??=[];view.annotationsVisible??=true;
    field(section,'View Annotations','checkbox',view.annotationsVisible,value=>{view.annotationsVisible=value;refresh();});
    newText.type='text';newText.maxLength=200;newText.placeholder='New annotation';newText.setAttribute('aria-label',`${title} new annotation`);
    add.type='button';row.append(newText,add);section.append(row);
    list.size=3;list.setAttribute('aria-label',`${title} annotations`);section.append(list);
    const style=el('div');style.className='blueprint-annotation-style';section.append(style);let local=-1;
    const item=()=>view.annotations[local];
    const text=field(style,`${title} annotation text`,'text','',value=>{if(item()){item().text=value;list.options[local].text=value||'(empty)';}refresh();});text.maxLength=200;text.previousElementSibling.textContent='Text';
    const size=field(style,'Annotation font size','number',18,value=>{if(item())item().fontSize=value;refresh();},{min:6,max:96});size.previousElementSibling.textContent='Font size';
    size.title='Font size relative to a 400-pixel-high view. Scales with export resolution.';
    const color=field(style,'Annotation color','color','#b8e0ff',value=>{if(item())item().color=value;refresh();});color.previousElementSibling.textContent='Color';
    const leader=field(style,'Leader line','checkbox',true,value=>{if(item())item().leader=value;sync();refresh();});
    const arrow=field(style,'Arrow at reference point','checkbox',true,value=>{if(item())item().arrow=value;refresh();});
    const joints=el('div'),addJointButton=el('button','Add joint'),removeJointButton=el('button','Remove joint'),jointCount=el('span');joints.className='blueprint-annotation-joints';
    addJointButton.type=removeJointButton.type='button';addJointButton.setAttribute('aria-label',`Add leader joint in ${title}`);removeJointButton.setAttribute('aria-label',`Remove leader joint in ${title}`);
    joints.append(jointCount,addJointButton,removeJointButton);style.append(joints);
    addJointButton.onclick=()=>{const a=item();if(!a)return;const joint=addJoint(a,index);if(joint>=0)select(index,local,joint);changed();};
    removeJointButton.onclick=()=>{const a=item();if(!a)return;removeJoint(a,selectedJoint);select(index,local);changed();};
    function sync(){
      local=selectedView===index?selected:-1;
      list.replaceChildren();view.annotations.forEach((a,i)=>list.add(new Option(a.text||'(empty)',i)));list.value=local;
      const a=item();style.hidden=!a;add.disabled=!a&&view.annotations.length>=50;
      add.textContent=a?'Delete annotation':'Add annotation';add.setAttribute('aria-label',a?`Delete annotation from ${title}`:`Add annotation to ${title}`);
      if(a){
        text.value=a.text;size.value=a.fontSize;color.value=a.color;leader.checked=a.leader;arrow.checked=a.arrow;arrow.disabled=!a.leader;for(const input of [text,size,color,leader,arrow])input.resetDefaultSync?.();
        const count=a.joints?.length||0;joints.hidden=!a.leader;jointCount.textContent=`Joints: ${count}`;addJointButton.disabled=count>=MAX_JOINTS;removeJointButton.disabled=!count;
        removeJointButton.textContent=selectedJoint>=0&&selectedJoint<count?`Remove joint ${selectedJoint+1}`:'Remove joint';
      }
    }
    newText.onfocus=()=>select(index,-1);
    newText.oninput=()=>{if(item())select(index,-1);};
    newText.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();select(index,-1);add.click();}};
    add.onclick=()=>{if(item()){view.annotations.splice(local,1);select(index,-1);changed();return;}if(!newText.value.trim()||view.annotations.length>=50)return;view.annotations.push({text:newText.value,fontSize:18,color:'#b8e0ff',x:.08,y:.12,target:{x:.5,y:.5},leader:true,arrow:true});newText.value='';select(index,view.annotations.length-1);changed();};
    list.onchange=()=>select(index,Number(list.value));editors.set(index,{sync,reveal(){
      section.open=true;const inspector=host.closest('.blueprint-sidebar');
      if(inspector?.offsetParent){const bounds=inspector.getBoundingClientRect(),rect=section.getBoundingClientRect();if(rect.top<bounds.top||rect.bottom>bounds.bottom)inspector.scrollTop+=rect.top-bounds.top;}
    }});sync();
    section.append(el('p','Drag text to position it and the dashed ring to set the reference point. Drag a leader line to bend it at a new joint; double-click a joint to remove it.'));
  }
  return {mount,refresh,deselect(){if(selected<0)return;selected=-1;selectedJoint=-1;for(const editor of editors.values())editor.sync();refresh();},
    reset(){editors.clear();selected=-1;selectedJoint=-1;selectedView=0;},selectView(index){selectedView=index;selected=-1;selectedJoint=-1;for(const editor of editors.values())editor.sync();refresh();}};
}
