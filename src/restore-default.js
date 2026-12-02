import {icon} from './icons.js';

// Restore-default buttons for adjustable settings. The button sits to the right of
// the value and is shown only while that value differs from its factory default.
// Clicking it restores the default through the setting's own update path.

const HEX=/^#[0-9a-f]{3,8}$/i;
export function sameSettingValue(a,b){
 if(typeof a==='number'||typeof b==='number'){
  const x=Number(a),y=Number(b);
  if(!Number.isFinite(x)||!Number.isFinite(y))return Object.is(x,y);
  return Math.abs(x-y)<=1e-9*Math.max(1,Math.abs(x),Math.abs(y));
 }
 if(typeof a==='string'&&typeof b==='string'&&HEX.test(a)&&HEX.test(b))return a.toLowerCase()===b.toLowerCase();
 if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>sameSettingValue(v,b[i]));
 return a===b;
}

// value(): current value. defaultValue: value or function; undefined means no default (no button).
// restore(defaultValue): apply the default. disabled(): optional, mirrors the control's state.
export function restoreDefaultButton({label,value,defaultValue,restore,disabled}){
 const button=document.createElement('button');button.type='button';button.className='restore-default';button.innerHTML=icon('restoreDefault');
 const title=`Restore ${label} to default`;button.title=title;button.setAttribute('aria-label',title);
 const fallback=()=>typeof defaultValue==='function'?defaultValue():defaultValue;
 const sync=()=>{
  let modified=false;
  try{const target=fallback();modified=target!==undefined&&!sameSettingValue(value(),target);}catch{}
  button.hidden=!modified;button.disabled=!!disabled?.();
 };
 button.addEventListener('click',event=>{
  event.preventDefault();event.stopPropagation();
  const target=fallback();if(target===undefined)return;
  restore(Array.isArray(target)?[...target]:target);sync();scheduleRestoreSync();
 });
 // Keep pointer presses from starting drags or closing popovers behind the button.
 button.addEventListener('pointerdown',event=>event.stopPropagation());
 button.restoreSync=sync;sync();installListeners();
 return button;
}

// Restore an input through the events its own handlers listen to.
export function restoreInputValue(input,value,events=['input','change']){
 if(input.type==='checkbox')input.checked=!!value;else input.value=value;
 for(const type of events)input.dispatchEvent(new Event(type,{bubbles:true}));
}

// Convenience for a form control: reads the control, restores through its events,
// and places the button after it (or after `after`).
export function attachRestoreDefault(input,{label=input.getAttribute('aria-label')||'',defaultValue,read,restore,events,after,parent}={}){
 const type=input.type;
 const current=read||(()=>type==='checkbox'?input.checked:type==='number'||type==='range'?Number(input.value):input.value);
 const button=restoreDefaultButton({label,value:current,defaultValue,
  restore:restore||(value=>restoreInputValue(input,value,events)),disabled:()=>input.disabled});
 if(parent)parent.append(button);else (after||input).after(button);
 input.restoreDefault=button;
 return button;
}

export function syncRestoreDefaults(root=document){
 for(const button of root.querySelectorAll?.('button.restore-default')||[])button.restoreSync?.();
}

// Any edit can change another setting (presets, linked fields), so recheck every
// button once the current event's handlers have run.
let installed=false,pending=false;
export function scheduleRestoreSync(){
 if(pending||typeof document==='undefined')return;
 pending=true;
 queueMicrotask(()=>{pending=false;syncRestoreDefaults();});
}
function installListeners(){
 if(installed||typeof document==='undefined')return;installed=true;
 for(const type of ['input','change','click','numeric-commit'])document.addEventListener(type,scheduleRestoreSync);
}
