// Small right-click menu that lives inside the modal blueprint dialog (the
// app's own menu sits below a modal dialog's top layer).
let open=null;
export function closeBlueprintMenu(){open?.remove();open=null;}
export function showBlueprintMenu(host,x,y,title,items){
  closeBlueprintMenu();
  const menu=document.createElement('div');menu.className='popup blueprint-context-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label',title);
  const heading=document.createElement('div');heading.className='menu-title';heading.textContent=title;menu.append(heading);
  for(const item of items){
    if(!item){menu.append(document.createElement('hr'));continue;}
    const button=document.createElement('button');button.type='button';button.setAttribute('role','menuitem');button.textContent=item.label;button.disabled=!!item.disabled;
    button.addEventListener('click',()=>{closeBlueprintMenu();item.action();});menu.append(button);
  }
  host.append(menu);open=menu;
  menu.style.left=`${Math.max(6,Math.min(x,innerWidth-menu.offsetWidth-6))}px`;menu.style.top=`${Math.max(6,Math.min(y,innerHeight-menu.offsetHeight-6))}px`;
  menu.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeBlueprintMenu();return;}
    const buttons=[...menu.querySelectorAll('button:not(:disabled)')],i=buttons.indexOf(document.activeElement);
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();buttons[(i+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();}
  });
  const away=event=>{if(!menu.contains(event.target)){closeBlueprintMenu();document.removeEventListener('pointerdown',away,true);}};
  document.addEventListener('pointerdown',away,true);
  menu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  return menu;
}
