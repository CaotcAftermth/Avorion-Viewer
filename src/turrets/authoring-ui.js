import {beginPropertyEdit,endPropertyEdit} from './mounts.js';
import {numericEditing} from '../numeric-field.js';
export const authoringFps=r=>r.settings.timeline?.fps||30;
export const authoringTime=(r,time)=>`F${Math.round(time*authoringFps(r))} · ${time.toFixed(2)} s`;
export const sameFrame=(r,a,b)=>Math.round(a*authoringFps(r))===Math.round(b*authoringFps(r));
export function rebuildAtPlayhead(r){const at=r.clock.time,playing=r.clock.playing;r.restart();r.seek(at);if(playing)r.play();}
export function selectAuthoring(r,kind,id,time){r.selectTimelineItem(kind,id);if(time!==undefined)r.seek(time);}
export function withAuthoringEdit(runtime,action){if(!runtime)return action();const own=beginPropertyEdit(runtime.scene,runtime.asset,{runtime,view:runtime.context?.().view});let cancelled=true;try{const result=action();cancelled=false;return result;}finally{if(own){endPropertyEdit(runtime.scene,cancelled,true);runtime.present();}}}
const edit=(host,action)=>withAuthoringEdit(host.closest('[data-authoring-history]')?.authoringRuntime,action);
export function authoringButton(host,label,action,{disabled=false,selected}={}){const b=document.createElement('button');b.type='button';b.className='setting-button';b.textContent=label;b.disabled=disabled;if(selected!==undefined)b.setAttribute('aria-pressed',String(selected));b.onclick=()=>edit(host,action);host.append(b);return b;}
export function authoringField(host,label,type,value,action,options=[]){
 const row=document.createElement('label');row.className='field-row authoring-field';const name=document.createElement('span');name.textContent=label;
 const input=document.createElement(type==='select'?'select':'input');if(type==='select')for(const [v,text] of options)input.add(new Option(text,v));else input.type=type;
 input.setAttribute('aria-label',label);if(type==='checkbox')input.checked=!!value;else input.value=value;
 input.onchange=()=>{if(type==='number'&&(!input.value||!input.checkValidity())){input.reportValidity();return;}edit(host,()=>action(type==='checkbox'?input.checked:type==='number'?input.valueAsNumber:input.value));};row.append(name,input);host.append(row);return input;
}
export function frameField(host,label,time,r,action,{min=0,max=300*authoringFps(r)}={}){
 const fps=authoringFps(r),field=authoringField(host,label,'number',Math.round(time*fps),frame=>action(frame/fps));Object.assign(field,{min,max,step:1});field.dataset.stepper='';return field;
}
export function authoringNote(host,text){const p=document.createElement('p');p.className='panel-note';p.textContent=text;host.append(p);return p;}
export function observeAuthoring(r,data,render,update=()=>{}){let previous='';const refresh=()=>{update();const next=JSON.stringify(data());if(next!==previous&&!numericEditing()){previous=next;render();}};const stop=r.observe(refresh);refresh();return {refresh,dispose:stop};}
