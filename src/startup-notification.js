// Authored text only: notification content is never interpreted as HTML.
function applyAppearance(notice,title,message,appearance={}) {
  if(!appearance||typeof appearance!=='object')return;
  const size=(element,property,value,min,max)=>{
    if(typeof value==='number'&&Number.isFinite(value))element.style[property]=`${Math.min(max,Math.max(min,value))}px`;
  };
  const color=(element,property,value)=>{if(typeof value==='string'&&CSS.supports('color',value))element.style[property]=value;};
  color(notice,'borderColor',appearance.borderColor);
  color(notice,'backgroundColor',appearance.backgroundColor);
  size(notice,'borderWidth',appearance.borderWidth,0,10);
  size(notice,'borderRadius',appearance.borderRadius,0,40);
  size(notice,'width',appearance.width,160,1000);
  if(appearance.showBorder===false)notice.style.borderStyle='none';
  if(appearance.showShadow===false)notice.style.boxShadow='none';
  if(['left','center','right'].includes(appearance.textAlign))notice.style.textAlign=appearance.textAlign;
  for(const [element,style] of [[title,appearance.title],[message,appearance.message]]){
    if(!style||typeof style!=='object')continue;
    color(element,'color',style.color);
    size(element,'fontSize',style.fontSize,8,48);
    if(typeof style.bold==='boolean')element.style.fontWeight=style.bold?'700':'400';
    if(typeof style.italic==='boolean')element.style.fontStyle=style.italic?'italic':'normal';
    if(typeof style.underline==='boolean')element.style.textDecoration=style.underline?'underline':'none';
  }
}

export function createStartupNotification(preferences) {
  const notice=document.createElement('aside');
  notice.className='startup-notification';
  notice.setAttribute('role','status');
  notice.setAttribute('aria-live','polite');
  notice.setAttribute('aria-atomic','true');
  notice.dataset.noTranslate='';
  const title=document.createElement('strong'),message=document.createElement('span');
  notice.append(title,message);
  let started=false,active=false,timer;
  const config=fetch(new URL('./notifications.json',import.meta.url))
    .then(response=>response.ok?response.json():null).catch(()=>null);
  const hide=()=>{active=false;clearTimeout(timer);notice.remove();};
  const mount=()=>{
    if(!active)return;
    const viewport=Array.from(document.querySelectorAll('.area-body.viewport')).find(el=>el.getClientRects().length);
    if(viewport&&notice.parentElement!==viewport)viewport.append(notice);
  };
  preferences.subscribe(()=>{if(!preferences.value.showStartupNotifications)hide();});
  return {
    // A layout rebuild replaces viewport bodies; keep the same notice and deadline.
    mount(){queueMicrotask(mount);},
    async start(){
      if(started)return;
      started=true;
      const data=await config;
      if(!preferences.value.showStartupNotifications||data?.enabled!==true||typeof data.message!=='string'||!data.message.trim())return;
      const seconds=Number(data.durationSeconds);
      if(!Number.isFinite(seconds)||seconds<=0)return;
      title.textContent=typeof data.title==='string'?data.title:'';
      title.hidden=!title.textContent;
      message.textContent=data.message;
      applyAppearance(notice,title,message,data.appearance);
      active=true;mount();
      timer=setTimeout(hide,Math.min(seconds*1000,2147483647));
    }
  };
}
