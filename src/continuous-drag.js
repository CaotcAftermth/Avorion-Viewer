// Pointer lock supplies relative mouse movement beyond the screen boundaries.
// The visible cursor wraps inside this document (including embedded editors).
export const wrapPointer=(value,extent)=>extent>0?((value%extent)+extent)%extent:0;

export function continuousDrag(input,event,{move,release,cancel}){
 const doc=input.ownerDocument,view=doc.defaultView,events=new AbortController();
 let stopped=false,pending=true,locked=false,cursor=null,x=event.clientX,y=event.clientY;
 const listen=(target,type,handler)=>target.addEventListener(type,handler,{capture:true,signal:events.signal});
 function removeCursor(){cursor?.remove();cursor=null;}
 function dispose(){
  if(stopped)return;stopped=true;removeCursor();
  if(doc.pointerLockElement===input)doc.exitPointerLock();
  if(!pending)events.abort();
 }
 function lockChanged(){
  if(doc.pointerLockElement===input){
   pending=false;
   if(stopped){doc.exitPointerLock();events.abort();return;}
   locked=true;
   cursor=doc.createElement('span');cursor.className='numeric-drag-cursor';cursor.setAttribute('aria-hidden','true');cursor.setAttribute('popover','manual');cursor.inert=true;
   cursor.innerHTML='<svg viewBox="0 0 24 18"><path class="cursor-outline" d="M2 9h20M7 4 2 9l5 5m10-10 5 5-5 5"/><path d="M2 9h20M7 4 2 9l5 5m10-10 5 5-5 5"/></svg>';
   (input.closest('dialog[open]')||doc.body).append(cursor);
   if(cursor.showPopover)cursor.showPopover();
   position();
  }else if(locked&&!stopped){dispose();cancel();}
 }
 function position(){if(cursor){cursor.style.left=wrapPointer(x,view.innerWidth)+'px';cursor.style.top=wrapPointer(y,view.innerHeight)+'px';}}
 listen(doc,'pointerlockchange',lockChanged);
 listen(doc,'pointerlockerror',()=>{pending=false;if(stopped)events.abort();});
 listen(doc,'mousemove',e=>{
  if(stopped||doc.pointerLockElement!==input)return;
  e.preventDefault();e.stopPropagation();x+=e.movementX;y+=e.movementY;position();move(e.movementX,e);
 });
 listen(doc,'mouseup',e=>{if(!stopped&&locked&&e.button===0)release(e);});
 listen(view,'blur',()=>{if(!stopped){dispose();cancel();}});
 listen(doc,'visibilitychange',()=>{if(doc.hidden&&!stopped){dispose();cancel();}});
 try{
  const request=input.requestPointerLock();
  // Older implementations return void and settle through the document events.
  request?.then(()=>{pending=false;if(stopped){if(doc.pointerLockElement===input)doc.exitPointerLock();events.abort();}},()=>{pending=false;if(stopped)events.abort();});
 }catch{pending=false;}
 return {dispose,get pending(){return pending;}};
}
