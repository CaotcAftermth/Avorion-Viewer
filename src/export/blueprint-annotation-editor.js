import {annotationGeometry,snapLeaderTail,MAX_JOINTS,MAX_LEADERS} from './blueprint-annotations.js';

// Leader 0 is the annotation's main leader; leader k>0 is a.leaders[k-1].
const leaderSpec=(a,k)=>k?a.leaders?.[k-1]:a;

export function mountAnnotationEditor(stage,{panels,views,selectView,changed,onSelect=()=>{}}){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.classList.add('blueprint-annotations');stage.append(svg);
  const measure=document.createElement('canvas').getContext('2d');let selectedView=0,selected=-1,selectedLeader=0,selectedJoint=-1,drag;
  const editors=new Map(),clamp=v=>Math.max(0,Math.min(1,v));
  const measureText=(text,size)=>{measure.font=`${size}px Arial`;return measure.measureText(text).width;};
  const geometry=(a,p)=>annotationGeometry(a,p.width,p.height,measureText);
  function node(tag,attrs={},text){const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);if(text!==undefined)n.textContent=text;return n;}
  function select(index,item,leader=0,joint=-1){selectView(index);if(item>=0)onSelect();selectedView=index;selected=item;selectedLeader=leader;selectedJoint=joint;for(const editor of editors.values())editor.sync();editors.get(index)?.reveal();refresh();}
  // Pointer position in a panel's pixels and as a fraction of the panel.
  function panelPixels(event,p){
    const rect=stage.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width*Number(stage.dataset.width)-p.x,y=(event.clientY-rect.top)/rect.height*Number(stage.dataset.height)-p.y;
    return {x:Math.max(0,Math.min(p.width,x)),y:Math.max(0,Math.min(p.height,y))};
  }
  const panelPoint=(event,p)=>{const q=panelPixels(event,p);return {x:clamp(q.x/p.width),y:clamp(q.y/p.height)};};
  function refresh(){
    svg.replaceChildren();let boxes;try{boxes=panels();}catch{return;}
    const width=Number(stage.dataset.width),height=Number(stage.dataset.height);svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    boxes.forEach((p,index)=>{
      const view=views()[index];if(view.annotationsVisible===false)return;
      const clip=node('clipPath',{id:`annotation-clip-${index}`});clip.append(node('rect',{x:p.x,y:p.y,width:p.width,height:p.height}));svg.append(clip);
      const group=node('g',{'clip-path':`url(#annotation-clip-${index})`});svg.append(group);
      (view.annotations||[]).forEach((a,item)=>{
        const g=geometry(a,p);
        const part=node('g',{transform:`translate(${p.x} ${p.y})`});group.append(part);
        const selectedHere=index===selectedView&&item===selected,ids={'data-view':index,'data-item':item};
        g.leaders.forEach((leader,k)=>{
          if(k===0&&!a.leader)return;
          const points=leader.points.map(q=>`${q.x},${q.y}`).join(' ');
          part.append(node('polyline',{points,fill:'none',stroke:a.color,'stroke-width':g.lineWidth,'stroke-linejoin':'round'}));
          if(a.arrow)part.append(node('polygon',{points:leader.arrow.map(q=>`${q.x},${q.y}`).join(' '),fill:a.color,stroke:'none'}));
          // Wide invisible stroke: drag the line to bend it at a new joint.
          part.append(node('polyline',{points,fill:'none',stroke:'transparent','stroke-width':Math.max(g.lineWidth*8,p.height*.02),'stroke-linejoin':'round',class:'blueprint-leader-hit','data-annotation':'leader','data-leader':k,...ids}));
        });
        const text=node('text',{fill:a.color,stroke:'none','font-family':'Arial','font-size':g.size,'dominant-baseline':'text-before-edge'});
        g.lines.forEach((line,i)=>text.append(node('tspan',{x:g.x,y:g.y+i*g.lineHeight},line)));part.append(text);
        part.append(node('rect',{x:g.x,y:g.y,width:Math.max(g.textWidth,g.size),height:g.textHeight,fill:'transparent',stroke:selectedHere?'#f3ca6a':'none','stroke-width':g.lineWidth,'data-annotation':'text',...ids,tabindex:0,role:'button','aria-label':`Move annotation ${item+1} in view ${index+1}`}));
        if(!selectedHere)return;
        const handle=Math.max(g.size*.35,p.height*.025);
        g.leaders.forEach((leader,k)=>{
          if(k===0&&!a.leader)return;
          const active=k===selectedLeader,leaderIds={...ids,'data-leader':k},name=k?`leader ${k+1} `:'';
          leader.joints.forEach((j,joint)=>part.append(node('rect',{x:j.x-handle*.4,y:j.y-handle*.4,width:handle*.8,height:handle*.8,fill:active&&joint===selectedJoint?'#f3ca6a':'none',stroke:a.color,'stroke-width':g.lineWidth,'data-annotation':'joint','data-joint':joint,...leaderIds,tabindex:0,role:'button','aria-label':`Move ${name}joint ${joint+1}`})));
          // Transparent ring with a centre dot marking exactly where the arrow lands.
          part.append(node('circle',{cx:leader.end.x,cy:leader.end.y,r:handle,fill:'none',stroke:active?'#f3ca6a':a.color,'stroke-width':g.lineWidth,'stroke-dasharray':`${g.lineWidth*3} ${g.lineWidth*2}`,'data-annotation':'target',...leaderIds,tabindex:0,role:'button','aria-label':k?`Move leader ${k+1} reference point`:'Move annotation reference point'}));
          part.append(node('circle',{cx:leader.end.x,cy:leader.end.y,r:Math.max(g.lineWidth*1.5,handle*.12),fill:'#f3ca6a',stroke:'none','pointer-events':'none',class:'blueprint-target-dot'}));
          // Free end of an extra leader: drag it onto another leader or the text.
          if(k)part.append(node('circle',{cx:leader.start.x,cy:leader.start.y,r:handle*.45,fill:leader.snapped?'#f3ca6a':'#10283f',stroke:a.color,'stroke-width':g.lineWidth,'data-annotation':'tail',...leaderIds,tabindex:0,role:'button','aria-label':`Move leader ${k+1} free end`}));
        });
        if(drag?.snapPoint&&drag.index===index&&drag.item===item)part.append(node('circle',{cx:drag.snapPoint.x,cy:drag.snapPoint.y,r:handle*.7,fill:'none',stroke:'#f3ca6a','stroke-width':g.lineWidth*1.5,'pointer-events':'none',class:'blueprint-snap'}));
      });
    });
  }
  function addJoint(a,index,k,point){
    const spec=leaderSpec(a,k);if(!spec)return -1;spec.joints??=[];if(spec.joints.length>=MAX_JOINTS)return -1;
    const p=panels()[index],leader=geometry(a,p).leaders[k];
    if(!point){const s=leader.points.at(-2),e=leader.end;spec.joints.push({x:clamp((s.x+e.x)/2/p.width),y:clamp((s.y+e.y)/2/p.height)});return spec.joints.length-1;}
    const q={x:point.x*p.width,y:point.y*p.height};let at=0,distance=Infinity;
    for(let i=0;i<leader.points.length-1;i++){
      const s=leader.points[i],e=leader.points[i+1],dx=e.x-s.x,dy=e.y-s.y,t=Math.max(0,Math.min(1,((q.x-s.x)*dx+(q.y-s.y)*dy)/(dx*dx+dy*dy||1)));
      const d=Math.hypot(s.x+dx*t-q.x,s.y+dy*t-q.y);if(d<distance){distance=d;at=i;}
    }
    spec.joints.splice(at,0,point);remapJointSnaps(a,index,k,j=>j>=at?j+1:j);return at;
  }
  function removeJoint(a,k,joint,index=selectedView){
    const spec=leaderSpec(a,k);if(!spec?.joints?.length)return;const at=joint>=0?joint:spec.joints.length-1;
    remapJointSnaps(a,index,k,j=>j===at?-1:j>at?j-1:j);spec.joints.splice(at,1);if(!spec.joints.length)delete spec.joints;
  }
  // Keep leaders attached to leader k's joints when its joints are renumbered;
  // a leader whose joint goes away stays where it is now.
  function remapJointSnaps(a,index,k,map){
    if(!a.leaders?.some(l=>l.snap?.to==='joint'&&l.snap.leader===k))return;
    const p=panels()[index],g=geometry(a,p);
    a.leaders.forEach((l,i)=>{
      if(l.snap?.to!=='joint'||l.snap.leader!==k)return;
      const next=map(l.snap.joint);if(next>=0){l.snap.joint=next;return;}
      l.tail={x:clamp(g.leaders[i+1].start.x/p.width),y:clamp(g.leaders[i+1].start.y/p.height)};delete l.snap;
    });
  }
  function disconnect(a,index,k){
    const l=a.leaders?.[k-1];if(!l?.snap)return;const p=panels()[index],g=geometry(a,p),start=g.leaders[k].start;
    // Step the free end slightly towards the reference ring so it is visibly loose.
    const end=g.leaders[k].end,length=Math.hypot(end.x-start.x,end.y-start.y)||1,step=Math.min(length*.25,p.height*.04);
    l.tail={x:clamp((start.x+(end.x-start.x)/length*step)/p.width),y:clamp((start.y+(end.y-start.y)/length*step)/p.height)};delete l.snap;
  }
  function addLeader(a,index){
    a.leaders??=[];if(a.leaders.length>=MAX_LEADERS)return -1;
    const p=panels()[index],offset=.08,target={x:clamp(a.target.x+offset*p.height/p.width),y:clamp(a.target.y+offset)};
    // Start as a short stub up and to the left of its reference ring.
    a.leaders.push({target,tail:{x:clamp(target.x-.06*p.height/p.width),y:clamp(target.y-.06)}});return a.leaders.length;
  }
  function removeLeader(a,index,k){
    if(!k||!a.leaders?.[k-1])return;
    // Freeze every extra leader's tail where it is drawn now, then re-point snaps.
    const p=panels()[index],g=geometry(a,p);
    a.leaders.forEach((l,i)=>{l.tail={x:clamp(g.leaders[i+1].start.x/p.width),y:clamp(g.leaders[i+1].start.y/p.height)};});
    a.leaders.splice(k-1,1);
    for(const l of a.leaders)if(l.snap?.to==='leader'||l.snap?.to==='joint'){if(l.snap.leader===k)delete l.snap;else if(l.snap.leader>k)l.snap.leader--;}
    if(!a.leaders.length)delete a.leaders;
  }
  svg.addEventListener('pointerdown',event=>{
    const hit=event.target.closest('[data-annotation]');if(!hit||event.button!==0)return;event.preventDefault();event.stopPropagation();
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item),kind=hit.dataset.annotation,leader=Number(hit.dataset.leader||0),joint=kind==='joint'?Number(hit.dataset.joint):-1;
    select(index,item,kind==='text'?selected===item&&selectedView===index?selectedLeader:0:leader,joint);
    const a=views()[index].annotations[item];drag={id:event.pointerId,index,item,kind,leader,joint,x:event.clientX,y:event.clientY,before:structuredClone(a)};svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;event.stopPropagation();
    const p=panels()[drag.index],rect=stage.getBoundingClientRect(),a=views()[drag.index].annotations[drag.item],spec=leaderSpec(a,drag.leader);
    if(drag.kind==='leader'){
      if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4)return;
      const joint=addJoint(a,drag.index,drag.leader,panelPoint(event,p));if(joint<0){drag.kind='none';return;}
      drag.kind='joint';drag.joint=joint;selectedJoint=joint;editors.get(drag.index)?.sync();
    }
    if(drag.kind==='joint'){Object.assign(spec.joints[drag.joint],panelPoint(event,p));refresh();return;}
    if(drag.kind==='tail'){
      const q=panelPixels(event,p),radius=12*Number(stage.dataset.width)/rect.width,found=snapLeaderTail(a,geometry(a,p),drag.leader,q,radius);
      if(found){spec.snap=found.snap;spec.tail={x:clamp(found.point.x/p.width),y:clamp(found.point.y/p.height)};drag.snapPoint=found.point;}
      else{delete spec.snap;spec.tail={x:clamp(q.x/p.width),y:clamp(q.y/p.height)};drag.snapPoint=null;}
      refresh();return;
    }
    if(drag.kind==='none')return;
    const dx=(event.clientX-drag.x)/rect.width*Number(stage.dataset.width)/p.width,dy=(event.clientY-drag.y)/rect.height*Number(stage.dataset.height)/p.height;
    if(drag.kind==='target'){
      const before=leaderSpec(drag.before,drag.leader);spec.target={x:clamp(before.target.x+dx),y:clamp(before.target.y+dy)};
      // An unattached leader keeps its short stub with the reference ring.
      if(drag.leader&&!before.snap)spec.tail={x:clamp(before.tail.x+dx),y:clamp(before.tail.y+dy)};
    }else{a.x=clamp(drag.before.x+dx);a.y=clamp(drag.before.y+dy);}
    refresh();
  });
  function finish(event,cancel=false){if(!drag||event.pointerId!==drag.id)return;event.stopPropagation();if(cancel)views()[drag.index].annotations[drag.item]=drag.before;drag=null;if(svg.hasPointerCapture(event.pointerId))svg.releasePointerCapture(event.pointerId);changed();refresh();}
  svg.addEventListener('pointerup',event=>finish(event));svg.addEventListener('pointercancel',event=>finish(event,true));
  svg.addEventListener('lostpointercapture',()=>{drag=null;});
  svg.addEventListener('dblclick',event=>{
    const hit=event.target.closest('[data-annotation=joint]');if(!hit)return;event.preventDefault();event.stopPropagation();
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item),leader=Number(hit.dataset.leader||0);removeJoint(views()[index].annotations[item],leader,Number(hit.dataset.joint),index);select(index,item,leader);changed();
  });
  svg.addEventListener('keydown',event=>{
    const hit=event.target.closest('[data-annotation]');if(!hit)return;
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item),leader=Number(hit.dataset.leader||0),joint=hit.dataset.annotation==='joint'?Number(hit.dataset.joint):-1;
    if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();select(index,item,leader,joint);}
    else if(joint>=0&&(event.key==='Delete'||event.key==='Backspace')){event.preventDefault();event.stopPropagation();removeJoint(views()[index].annotations[item],leader,joint,index);select(index,item,leader);changed();}
  });
  function addAnnotation(index,at,text='New annotation'){
    const view=views()[index];view.annotations??=[];if(view.annotations.length>=50)return;
    const x=clamp(at?.x??.08),y=clamp(at?.y??.12);
    view.annotations.push({text,fontSize:18,color:'#b8e0ff',x,y,target:{x:clamp(x+.15),y:clamp(y+.2)},leader:true,arrow:true});
    select(index,view.annotations.length-1);changed();editors.get(index)?.focusText();
  }
  function deleteAnnotation(index,item){views()[index].annotations.splice(item,1);select(index,-1);changed();}
  // Right-click menu entries over annotation text or a leader, otherwise null.
  function contextMenu(event){
    const hit=event.target.closest?.('[data-annotation]');if(!hit)return null;
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item),a=views()[index].annotations[item],kind=hit.dataset.annotation,k=Number(hit.dataset.leader||0);
    const addLeaderItem={label:'Add leader line',disabled:(a.leaders?.length||0)>=MAX_LEADERS,action:()=>{const added=addLeader(a,index);if(added>0)select(index,item,added);changed();}};
    if(kind==='text'){select(index,item);return {title:a.text||`Annotation ${item+1}`,items:[addLeaderItem,null,{label:'Delete annotation',action:()=>deleteAnnotation(index,item)}]};}
    select(index,item,k);
    const name=k?`Leader line ${k+1}`:'Main leader line';
    return {title:name,items:[
      {label:'Disconnect',disabled:!k||!a.leaders[k-1].snap,action:()=>{disconnect(a,index,k);select(index,item,k);changed();}},
      {label:'Add joint',disabled:(leaderSpec(a,k).joints?.length||0)>=MAX_JOINTS,action:()=>{const joint=addJoint(a,index,k);select(index,item,k,joint);changed();}},
      addLeaderItem,null,
      {label:'Delete leader line',action:()=>{if(k)removeLeader(a,index,k);else a.leader=false;select(index,item,k?0:(a.leaders?.length?1:0));changed();}}]};
  }
  const addItems=(index,at)=>[{label:'Add annotation',disabled:(views()[index].annotations?.length||0)>=50,action:()=>addAnnotation(index,at)}];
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
    const leader=field(style,'Leader line','checkbox',true,value=>{if(item()){item().leader=value;if(!value&&selectedLeader===0)selectedJoint=-1;}sync();refresh();});
    const arrow=field(style,'Arrow at reference point','checkbox',true,value=>{if(item())item().arrow=value;refresh();});
    const button=(label,aria)=>{const b=el('button',label);b.type='button';b.setAttribute('aria-label',aria);return b;};
    const leaders=el('div'),leaderLabel=el('span'),addLeaderButton=button('Add leader line',`Add leader line in ${title}`),removeLeaderButton=button('Remove leader line',`Remove leader line in ${title}`);
    leaders.className='blueprint-annotation-joints';leaders.append(leaderLabel,addLeaderButton,removeLeaderButton);style.append(leaders);
    const joints=el('div'),jointCount=el('span'),addJointButton=button('Add joint',`Add leader joint in ${title}`),removeJointButton=button('Remove joint',`Remove leader joint in ${title}`);
    joints.className='blueprint-annotation-joints';joints.append(jointCount,addJointButton,removeJointButton);style.append(joints);
    addLeaderButton.onclick=()=>{const a=item();if(!a)return;const k=addLeader(a,index);if(k>0)select(index,local,k);changed();};
    removeLeaderButton.onclick=()=>{const a=item();if(!a||!selectedLeader)return;removeLeader(a,index,selectedLeader);select(index,local,0);changed();};
    addJointButton.onclick=()=>{const a=item();if(!a)return;const joint=addJoint(a,index,selectedLeader);if(joint>=0)select(index,local,selectedLeader,joint);changed();};
    removeJointButton.onclick=()=>{const a=item();if(!a)return;removeJoint(a,selectedLeader,selectedJoint,index);select(index,local,selectedLeader);changed();};
    function sync(){
      local=selectedView===index?selected:-1;
      list.replaceChildren();view.annotations.forEach((a,i)=>list.add(new Option(a.text||'(empty)',i)));list.value=local;
      const a=item();style.hidden=!a;add.disabled=!a&&view.annotations.length>=50;
      add.textContent=a?'Delete annotation':'Add annotation';add.setAttribute('aria-label',a?`Delete annotation from ${title}`:`Add annotation to ${title}`);
      if(a){
        text.value=a.text;size.value=a.fontSize;color.value=a.color;leader.checked=a.leader;arrow.checked=a.arrow;for(const input of [text,size,color,leader,arrow])input.resetDefaultSync?.();
        const extra=a.leaders?.length||0;if(selectedLeader>extra||(selectedLeader===0&&!a.leader&&extra))selectedLeader=a.leader||!extra?0:1;
        arrow.disabled=!a.leader&&!extra;
        leaderLabel.textContent=selectedLeader?`Leader ${selectedLeader+1} of ${extra+1}`:`Leaders: ${extra+(a.leader?1:0)}`;
        addLeaderButton.disabled=extra>=MAX_LEADERS;removeLeaderButton.disabled=!selectedLeader;removeLeaderButton.hidden=!extra;
        const spec=leaderSpec(a,selectedLeader),count=spec?.joints?.length||0;
        joints.hidden=selectedLeader===0&&!a.leader;jointCount.textContent=`Joints: ${count}`;addJointButton.disabled=count>=MAX_JOINTS;removeJointButton.disabled=!count;
        removeJointButton.textContent=selectedJoint>=0&&selectedJoint<count?`Remove joint ${selectedJoint+1}`:'Remove joint';
      }
    }
    newText.onfocus=()=>select(index,-1);
    newText.oninput=()=>{if(item())select(index,-1);};
    newText.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();select(index,-1);add.click();}};
    add.onclick=()=>{if(item()){view.annotations.splice(local,1);select(index,-1);changed();return;}if(!newText.value.trim()||view.annotations.length>=50)return;view.annotations.push({text:newText.value,fontSize:18,color:'#b8e0ff',x:.08,y:.12,target:{x:.5,y:.5},leader:true,arrow:true});newText.value='';select(index,view.annotations.length-1);changed();};
    list.onchange=()=>select(index,Number(list.value));editors.set(index,{sync,focusText(){text.focus();text.select();},reveal(){
      section.open=true;const inspector=host.closest('.blueprint-sidebar');
      if(inspector?.offsetParent){const bounds=inspector.getBoundingClientRect(),rect=section.getBoundingClientRect();if(rect.top<bounds.top||rect.bottom>bounds.bottom)inspector.scrollTop+=rect.top-bounds.top;}
    }});sync();
    section.append(el('p','Drag text to position it and a dashed ring to set its reference point. Add leader line places another ring with a short line; drag that line\'s free end onto another leader or the text to join it. Drag any leader to bend it at a new joint; double-click a joint to remove it.'));
  }
  return {mount,refresh,contextMenu,addItems,deselect(){if(selected<0)return;selected=-1;selectedLeader=0;selectedJoint=-1;for(const editor of editors.values())editor.sync();refresh();},
    reset(){editors.clear();selected=-1;selectedLeader=0;selectedJoint=-1;selectedView=0;},selectView(index){selectedView=index;selected=-1;selectedLeader=0;selectedJoint=-1;for(const editor of editors.values())editor.sync();refresh();}};
}
