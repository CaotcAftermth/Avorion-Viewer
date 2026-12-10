import {shapeGeometry,SHAPE_TYPES,MAX_SHAPES} from './blueprint-annotations.js';

export const SHAPE_DEFAULTS={size:40,rotation:0,cornerRadius:0,stroke:'#b8e0ff',strokeWidth:2,fill:false,fillColor:'#b8e0ff',fillOpacity:.25};
const shapeName=type=>SHAPE_TYPES.find(([key])=>key===type)?.[1]||type;

export function mountShapeEditor(stage,{panels,views,selectView,changed,onSelect=()=>{}}){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.classList.add('blueprint-shapes');stage.append(svg);
  let selectedView=0,selected=-1,drag,transform;const editors=new Map(),clamp=v=>Math.max(0,Math.min(1,v));
  function node(tag,attrs={}){const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);return n;}
  function select(index,item){selectView(index);if(item>=0)onSelect();selectedView=index;selected=item;for(const editor of editors.values())editor.sync();editors.get(index)?.reveal();refresh();}
  function refresh(){
    svg.replaceChildren();let boxes;try{boxes=panels();}catch{return;}
    const width=Number(stage.dataset.width),height=Number(stage.dataset.height);svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    boxes.forEach((p,index)=>{
      const view=views()[index];if(view.shapesVisible===false)return;
      const clip=node('clipPath',{id:`shape-clip-${index}`});clip.append(node('rect',{x:p.x,y:p.y,width:p.width,height:p.height}));svg.append(clip);
      const group=node('g',{'clip-path':`url(#shape-clip-${index})`});svg.append(group);
      (view.shapes||[]).forEach((s,item)=>{
        const g=shapeGeometry(s,p.width,p.height),part=node('g',{transform:`translate(${p.x} ${p.y})`});group.append(part);
        const selectedHere=index===selectedView&&item===selected,ids={'data-view':index,'data-item':item},line=Math.max(.5,p.height/400);
        part.append(node('path',{d:g.path,fill:s.fill?s.fillColor:'none','fill-opacity':s.fillOpacity,stroke:g.strokeWidth>0?s.stroke:'none','stroke-width':g.strokeWidth,'stroke-linejoin':'miter'}));
        if(selectedHere)part.append(node('path',{d:g.path,fill:'none',stroke:'#f3ca6a','stroke-width':line,'stroke-dasharray':`${line*4} ${line*3}`,'pointer-events':'none'}));
        part.append(node('path',{d:g.path,fill:selectedHere||s.fill?'transparent':'none',stroke:'transparent','stroke-width':Math.max(line*6,g.strokeWidth),'data-shape':'body',...ids,tabindex:0,role:'button','aria-label':`Move ${shapeName(s.type).toLowerCase()} ${item+1} in view ${index+1}`}));
        if(selectedHere&&!transform){const handle=Math.max(p.height*.02,4*line);part.append(node('rect',{x:g.cx+g.r-handle/2,y:g.cy-handle/2,width:handle,height:handle,fill:'#f3ca6a',stroke:'#10283f','stroke-width':line,'data-shape':'size',...ids,tabindex:0,role:'button','aria-label':'Resize shape'}));}
      });
    });
  }
  // Shape centre in client pixels, and client-to-panel scale.
  function frame(index,s){
    const p=panels()[index],rect=stage.getBoundingClientRect(),sx=rect.width/Number(stage.dataset.width),sy=rect.height/Number(stage.dataset.height);
    return {p,sx,sy,cx:rect.left+(p.x+s.x*p.width)*sx,cy:rect.top+(p.y+s.y*p.height)*sy};
  }
  const sizeFrom=(f,x,y)=>Math.round(Math.max(2,Math.min(400,Math.hypot((x-f.cx)/f.sx,(y-f.cy)/f.sy)*400/f.p.height)));
  svg.addEventListener('pointerdown',event=>{
    if(transform)return;
    const hit=event.target.closest('[data-shape]');if(!hit||event.button!==0)return;event.preventDefault();event.stopPropagation();
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item);select(index,item);
    drag={id:event.pointerId,index,item,kind:hit.dataset.shape,x:event.clientX,y:event.clientY,before:structuredClone(views()[index].shapes[item])};svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;event.stopPropagation();
    const s=views()[drag.index].shapes[drag.item],f=frame(drag.index,s);
    if(drag.kind==='size')s.size=sizeFrom(f,event.clientX,event.clientY);
    else{s.x=clamp(drag.before.x+(event.clientX-drag.x)/f.sx/f.p.width);s.y=clamp(drag.before.y+(event.clientY-drag.y)/f.sy/f.p.height);}
    editors.get(drag.index)?.sync();refresh();
  });
  function finish(event,cancel=false){if(!drag||event.pointerId!==drag.id)return;event.stopPropagation();if(cancel)views()[drag.index].shapes[drag.item]=drag.before;drag=null;if(svg.hasPointerCapture(event.pointerId))svg.releasePointerCapture(event.pointerId);changed();refresh();}
  svg.addEventListener('pointerup',event=>finish(event));svg.addEventListener('pointercancel',event=>finish(event,true));
  svg.addEventListener('lostpointercapture',()=>{drag=null;});
  svg.addEventListener('keydown',event=>{
    const hit=event.target.closest('[data-shape]');if(!hit)return;
    if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();select(Number(hit.dataset.view),Number(hit.dataset.item));}
    else if(event.key==='Delete'){event.preventDefault();event.stopPropagation();remove(Number(hit.dataset.view),Number(hit.dataset.item));}
  });
  // Interactive scale or rotate from the right-click menu: move the pointer,
  // click to keep, Escape or right-click to cancel.
  function startTransform(kind,index,item,event){
    const s=views()[index].shapes[item],f=frame(index,s);select(index,item);
    transform={kind,index,item,before:structuredClone(s),angle:Math.atan2(event.clientY-f.cy,event.clientX-f.cx),distance:Math.max(1,Math.hypot(event.clientX-f.cx,event.clientY-f.cy))};
    stage.classList.add('blueprint-transforming');stage.dataset.transform=kind;
    window.addEventListener('pointermove',transformMove,true);window.addEventListener('pointerdown',transformDown,true);window.addEventListener('keydown',transformKey,true);window.addEventListener('contextmenu',swallow,true);refresh();
  }
  function transformMove(event){
    const s=views()[transform.index].shapes[transform.item],f=frame(transform.index,s);
    if(transform.kind==='scale')s.size=Math.round(Math.max(2,Math.min(400,transform.before.size*Math.hypot(event.clientX-f.cx,event.clientY-f.cy)/transform.distance)));
    else{let r=transform.before.rotation+(Math.atan2(event.clientY-f.cy,event.clientX-f.cx)-transform.angle)*180/Math.PI;if(event.shiftKey)r=Math.round(r/15)*15;r=((r+180)%360+360)%360-180;s.rotation=Math.round(r*10)/10;}
    editors.get(transform.index)?.sync();refresh();
  }
  let cancelByRightClick=false;
  function endTransform(cancel){
    if(!transform)return;const {index,item,before}=transform;if(cancel)views()[index].shapes[item]=before;transform=null;
    stage.classList.remove('blueprint-transforming');delete stage.dataset.transform;
    window.removeEventListener('pointermove',transformMove,true);window.removeEventListener('pointerdown',transformDown,true);window.removeEventListener('keydown',transformKey,true);
    if(!cancelByRightClick)window.removeEventListener('contextmenu',swallow,true);
    editors.get(index)?.sync();changed();refresh();
  }
  function swallow(event){event.preventDefault();event.stopPropagation();cancelByRightClick=false;window.removeEventListener('contextmenu',swallow,true);}
  function transformDown(event){event.preventDefault();event.stopPropagation();cancelByRightClick=event.button===2;endTransform(event.button!==0);}
  function transformKey(event){if(event.key==='Escape'||event.key==='Enter'){event.preventDefault();event.stopPropagation();endTransform(event.key==='Escape');}}
  function add(index,type,at){
    const view=views()[index];view.shapes??=[];if(view.shapes.length>=MAX_SHAPES)return;
    view.shapes.push({type,x:at?.x??.5,y:at?.y??.5,...SHAPE_DEFAULTS});select(index,view.shapes.length-1);changed();
  }
  function remove(index,item){views()[index].shapes.splice(item,1);select(index,-1);changed();}
  // Right-click menu entries: shape actions over a shape, otherwise null.
  function contextMenu(event){
    const hit=event.target.closest?.('[data-shape]');if(!hit)return null;
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item),s=views()[index].shapes[item];select(index,item);
    return {title:`${shapeName(s.type)} ${item+1}`,items:[
      {label:'Scale',action:()=>startTransform('scale',index,item,event)},
      {label:'Rotate',disabled:s.type==='circle',action:()=>startTransform('rotate',index,item,event)},
      null,{label:'Delete shape',action:()=>remove(index,item)}]};
  }
  const addItems=(index,at)=>SHAPE_TYPES.map(([type,name])=>({label:`Add ${name.toLowerCase()}`,disabled:(views()[index].shapes?.length||0)>=MAX_SHAPES,action:()=>add(index,type,at)}));
  function mount(host,view,index,field,el){
    const title=`View ${index+1}`,section=el('details');section.className='blueprint-subsection';section.append(el('summary','Shapes'));host.append(section);
    view.shapes??=[];view.shapesVisible??=true;
    field(section,'View Shapes','checkbox',view.shapesVisible,value=>{view.shapesVisible=value;refresh();});
    const row=el('div'),type=el('select'),addButton=el('button','Add shape'),list=el('select');row.className='blueprint-annotation-add blueprint-shape-add';
    for(const [key,text] of SHAPE_TYPES)type.add(new Option(text,key));type.setAttribute('aria-label',`${title} new shape type`);
    addButton.type='button';row.append(type,addButton);section.append(row);
    list.size=3;list.setAttribute('aria-label',`${title} shapes`);section.append(list);
    const style=el('div');style.className='blueprint-annotation-style';section.append(style);let local=-1;
    const item=()=>view.shapes[local],set=(key,label)=>value=>{if(item()){item()[key]=value;if(label){list.options[local].text=`${local+1}. ${shapeName(value)}`;sync();}}refresh();};
    const kind=field(style,'Shape type','select','circle',set('type',true),{choices:SHAPE_TYPES});kind.previousElementSibling.textContent='Shape';
    const size=field(style,'Shape size','number',SHAPE_DEFAULTS.size,set('size'),{min:2,max:400});size.previousElementSibling.textContent='Size';
    size.title='Radius relative to a 400-pixel-high view. Scales with export resolution. You can also drag the square handle on the shape.';
    const rotation=field(style,'Shape rotation (degrees)','number',0,set('rotation'),{min:-180,max:180,step:'any'});rotation.previousElementSibling.textContent='Rotation (degrees)';
    const corner=field(style,'Corner radius','number',0,set('cornerRadius'),{min:0,max:200,step:'any'});corner.title='Rounds the corners. Relative to a 400-pixel-high view, like Size.';
    const stroke=field(style,'Border color','color',SHAPE_DEFAULTS.stroke,set('stroke'));
    const strokeWidth=field(style,'Border width','number',SHAPE_DEFAULTS.strokeWidth,set('strokeWidth'),{min:0,max:20,step:.5});strokeWidth.title='Border thickness relative to a 400-pixel-high view. 0 hides the border.';
    const fill=field(style,'Fill shape','checkbox',false,value=>{set('fill')(value);sync();});
    const fillColor=field(style,'Fill color','color',SHAPE_DEFAULTS.fillColor,set('fillColor'));
    const opacity=field(style,'Fill opacity (%)','number',SHAPE_DEFAULTS.fillOpacity*100,value=>set('fillOpacity')(value/100),{min:0,max:100});
    for(const input of [fillColor,opacity])input.closest('label').classList.add('blueprint-subfield');
    function sync(){
      local=selectedView===index?selected:-1;
      list.replaceChildren();view.shapes.forEach((s,i)=>list.add(new Option(`${i+1}. ${shapeName(s.type)}`,i)));list.value=local;
      const s=item();style.hidden=!s;addButton.disabled=!s&&view.shapes.length>=MAX_SHAPES;
      addButton.textContent=s?'Delete shape':'Add shape';addButton.setAttribute('aria-label',s?`Delete shape from ${title}`:`Add shape to ${title}`);
      if(s){
        kind.value=s.type;size.value=s.size;rotation.value=s.rotation;corner.value=s.cornerRadius||0;stroke.value=s.stroke;strokeWidth.value=s.strokeWidth;fill.checked=s.fill;fillColor.value=s.fillColor;opacity.value=Math.round(s.fillOpacity*100);
        rotation.closest('label').hidden=corner.closest('label').hidden=s.type==='circle';fillColor.closest('label').hidden=opacity.closest('label').hidden=!s.fill;
        for(const input of [kind,size,rotation,corner,stroke,strokeWidth,fill,fillColor,opacity])input.resetDefaultSync?.();
      }
    }
    // Picking a type for a new shape leaves the selected shape, as typing a new annotation does.
    type.onfocus=type.onchange=()=>{if(item())select(index,-1);};
    addButton.onclick=()=>{if(item()){remove(index,local);return;}add(index,type.value);};
    list.onchange=()=>select(index,Number(list.value));
    editors.set(index,{sync,reveal(){
      section.open=true;const inspector=host.closest('.blueprint-sidebar');
      if(inspector?.offsetParent){const bounds=inspector.getBoundingClientRect(),rect=section.getBoundingClientRect();if(rect.top<bounds.top||rect.bottom>bounds.bottom)inspector.scrollTop+=rect.top-bounds.top;}
    }});sync();
    section.append(el('p','Drag a shape to move it and its square handle to resize it. Right-click a shape to scale, rotate or delete it.'));
  }
  return {mount,refresh,contextMenu,addItems,cancelTransform:()=>endTransform(true),deselect(){if(selected<0)return;selected=-1;for(const editor of editors.values())editor.sync();refresh();},
    reset(){editors.clear();selected=-1;selectedView=0;},selectView(index){selectedView=index;selected=-1;for(const editor of editors.values())editor.sync();refresh();}};
}
