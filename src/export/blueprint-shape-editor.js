import {shapeGeometry,SHAPE_TYPES,MAX_SHAPES} from './blueprint-annotations.js';

export const SHAPE_DEFAULTS={size:40,rotation:0,stroke:'#b8e0ff',strokeWidth:2,fill:false,fillColor:'#b8e0ff',fillOpacity:.25};
const shapeName=type=>SHAPE_TYPES.find(([key])=>key===type)?.[1]||type;

export function mountShapeEditor(stage,{panels,views,selectView,changed,onSelect=()=>{}}){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.classList.add('blueprint-shapes');stage.append(svg);
  let selectedView=0,selected=-1,drag;const editors=new Map(),clamp=v=>Math.max(0,Math.min(1,v));
  function node(tag,attrs={}){const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);return n;}
  function select(index,item){selectView(index);if(item>=0)onSelect();selectedView=index;selected=item;for(const editor of editors.values())editor.sync();editors.get(index)?.reveal();refresh();}
  function outline(g,attrs){return g.points?node('polygon',{points:g.points.map(q=>`${q.x},${q.y}`).join(' '),...attrs}):node('circle',{cx:g.cx,cy:g.cy,r:g.r,...attrs});}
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
        part.append(outline(g,{fill:s.fill?s.fillColor:'none','fill-opacity':s.fillOpacity,stroke:g.strokeWidth>0?s.stroke:'none','stroke-width':g.strokeWidth,'stroke-linejoin':'miter'}));
        if(selectedHere)part.append(outline(g,{fill:'none',stroke:'#f3ca6a','stroke-width':line,'stroke-dasharray':`${line*4} ${line*3}`,'pointer-events':'none'}));
        part.append(outline(g,{fill:selectedHere||s.fill?'transparent':'none',stroke:'transparent','stroke-width':Math.max(line*6,g.strokeWidth),'data-shape':'body',...ids,tabindex:0,role:'button','aria-label':`Move ${shapeName(s.type).toLowerCase()} ${item+1} in view ${index+1}`}));
        if(selectedHere){const handle=Math.max(p.height*.02,4*line);part.append(node('rect',{x:g.cx+g.r-handle/2,y:g.cy-handle/2,width:handle,height:handle,fill:'#f3ca6a',stroke:'#10283f','stroke-width':line,'data-shape':'size',...ids,tabindex:0,role:'button','aria-label':'Resize shape'}));}
      });
    });
  }
  svg.addEventListener('pointerdown',event=>{
    const hit=event.target.closest('[data-shape]');if(!hit||event.button!==0)return;event.preventDefault();event.stopPropagation();
    const index=Number(hit.dataset.view),item=Number(hit.dataset.item);select(index,item);
    drag={id:event.pointerId,index,item,kind:hit.dataset.shape,x:event.clientX,y:event.clientY,before:structuredClone(views()[index].shapes[item])};svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;event.stopPropagation();
    const p=panels()[drag.index],rect=stage.getBoundingClientRect(),s=views()[drag.index].shapes[drag.item];
    const sx=rect.width/Number(stage.dataset.width),sy=rect.height/Number(stage.dataset.height);
    if(drag.kind==='size'){
      const cx=rect.left+(p.x+s.x*p.width)*sx,cy=rect.top+(p.y+s.y*p.height)*sy;
      s.size=Math.round(Math.max(2,Math.min(400,Math.hypot((event.clientX-cx)/sx,(event.clientY-cy)/sy)*400/p.height)));
    }else{s.x=clamp(drag.before.x+(event.clientX-drag.x)/sx/p.width);s.y=clamp(drag.before.y+(event.clientY-drag.y)/sy/p.height);}
    editors.get(drag.index)?.sync();refresh();
  });
  function finish(event,cancel=false){if(!drag||event.pointerId!==drag.id)return;event.stopPropagation();if(cancel)views()[drag.index].shapes[drag.item]=drag.before;drag=null;if(svg.hasPointerCapture(event.pointerId))svg.releasePointerCapture(event.pointerId);changed();refresh();}
  svg.addEventListener('pointerup',event=>finish(event));svg.addEventListener('pointercancel',event=>finish(event,true));
  svg.addEventListener('lostpointercapture',()=>{drag=null;});
  svg.addEventListener('keydown',event=>{
    const hit=event.target.closest('[data-shape]');if(!hit)return;
    if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();select(Number(hit.dataset.view),Number(hit.dataset.item));}
  });
  function mount(host,view,index,field,el){
    const title=`View ${index+1}`,section=el('details');section.className='blueprint-subsection';section.append(el('summary','Shapes'));host.append(section);
    view.shapes??=[];view.shapesVisible??=true;
    field(section,'View Shapes','checkbox',view.shapesVisible,value=>{view.shapesVisible=value;refresh();});
    const row=el('div'),type=el('select'),add=el('button','Add shape'),list=el('select');row.className='blueprint-annotation-add blueprint-shape-add';
    for(const [key,text] of SHAPE_TYPES)type.add(new Option(text,key));type.setAttribute('aria-label',`${title} new shape type`);
    add.type='button';add.setAttribute('aria-label',`Add shape to ${title}`);row.append(type,add);section.append(row);
    list.size=3;list.setAttribute('aria-label',`${title} shapes`);section.append(list);
    const style=el('div');style.className='blueprint-annotation-style';section.append(style);let local=-1;
    const item=()=>view.shapes[local],set=(key,label)=>value=>{if(item()){item()[key]=value;if(label)list.options[local].text=`${local+1}. ${shapeName(value)}`;}refresh();};
    const kind=field(style,'Shape type','select','circle',set('type',true),{choices:SHAPE_TYPES});kind.previousElementSibling.textContent='Shape';
    const size=field(style,'Shape size','number',SHAPE_DEFAULTS.size,set('size'),{min:2,max:400});size.previousElementSibling.textContent='Size';
    size.title='Radius relative to a 400-pixel-high view. Scales with export resolution. You can also drag the square handle on the shape.';
    const rotation=field(style,'Shape rotation (degrees)','number',0,set('rotation'),{min:-180,max:180,step:'any'});rotation.previousElementSibling.textContent='Rotation (degrees)';
    const stroke=field(style,'Border color','color',SHAPE_DEFAULTS.stroke,set('stroke'));
    const strokeWidth=field(style,'Border width','number',SHAPE_DEFAULTS.strokeWidth,set('strokeWidth'),{min:0,max:20,step:.5});strokeWidth.title='Border thickness relative to a 400-pixel-high view. 0 hides the border.';
    const fill=field(style,'Fill shape','checkbox',false,value=>{set('fill')(value);sync();});
    const fillColor=field(style,'Fill color','color',SHAPE_DEFAULTS.fillColor,set('fillColor'));
    const opacity=field(style,'Fill opacity (%)','number',SHAPE_DEFAULTS.fillOpacity*100,value=>set('fillOpacity')(value/100),{min:0,max:100});
    for(const input of [fillColor,opacity])input.closest('label').classList.add('blueprint-subfield');
    const remove=el('button','Delete shape');remove.type='button';remove.setAttribute('aria-label',`Delete shape from ${title}`);style.append(remove);
    remove.onclick=()=>{if(!item())return;view.shapes.splice(local,1);select(index,-1);changed();};
    function sync(){
      local=selectedView===index?selected:-1;
      list.replaceChildren();view.shapes.forEach((s,i)=>list.add(new Option(`${i+1}. ${shapeName(s.type)}`,i)));list.value=local;
      const s=item();style.hidden=!s;add.disabled=view.shapes.length>=MAX_SHAPES;
      if(s){
        kind.value=s.type;size.value=s.size;rotation.value=s.rotation;stroke.value=s.stroke;strokeWidth.value=s.strokeWidth;fill.checked=s.fill;fillColor.value=s.fillColor;opacity.value=Math.round(s.fillOpacity*100);
        fillColor.closest('label').hidden=opacity.closest('label').hidden=!s.fill;
        for(const input of [kind,size,rotation,stroke,strokeWidth,fill,fillColor,opacity])input.resetDefaultSync?.();
      }
    }
    add.onclick=()=>{
      if(view.shapes.length>=MAX_SHAPES)return;
      view.shapes.push({type:type.value,x:.5,y:.5,...SHAPE_DEFAULTS});select(index,view.shapes.length-1);changed();
    };
    list.onchange=()=>select(index,Number(list.value));
    editors.set(index,{sync,reveal(){
      section.open=true;const inspector=host.closest('.blueprint-sidebar');
      if(inspector?.offsetParent){const bounds=inspector.getBoundingClientRect(),rect=section.getBoundingClientRect();if(rect.top<bounds.top||rect.bottom>bounds.bottom)inspector.scrollTop+=rect.top-bounds.top;}
    }});sync();
    section.append(el('p','Drag a shape to move it and its square handle to resize it. Select a shape in the list to change it.'));
  }
  return {mount,refresh,deselect(){if(selected<0)return;selected=-1;for(const editor of editors.values())editor.sync();refresh();},
    reset(){editors.clear();selected=-1;selectedView=0;},selectView(index){selectedView=index;selected=-1;for(const editor of editors.values())editor.sync();refresh();}};
}
