import {basis,dot,displayViewLabel} from './navigation.js';

export function syncNavigationChrome(body,view){
 body.querySelector('.view-cube')?.updateView(view);
 const projection=body.querySelector('[data-projection]');projection?.setAttribute('aria-pressed',String(view.projection==='perspective'));
 const label=body.querySelector('.view-label');if(label)label.textContent=displayViewLabel(view);
 const b=basis(view);
 body.querySelectorAll('[data-axis]').forEach(button=>{
  const vector=JSON.parse(button.dataset.axis);button.style.left=`${38+dot(vector,b.right)*27-10}px`;button.style.top=`${38-dot(vector,b.up)*27-10}px`;button.style.zIndex=String(100+Math.round(dot(vector,b.back)*50));button.style.opacity=dot(vector,b.back)<-.01?'.55':'1';
 });
 body.querySelectorAll('[data-axis-line]').forEach(line=>{
  const vector=JSON.parse(line.dataset.axisLine),depth=dot(vector,b.back),dx=dot(vector,b.right)*27,dy=-dot(vector,b.up)*27;
  line.style.width=`${Math.max(0,Math.hypot(dx,dy)-10.5)}px`;line.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;line.style.zIndex=String(100+Math.round(depth*25));line.style.opacity=depth<-.01?'.55':'1';
 });
}
