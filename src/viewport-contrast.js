import {editorTheme} from './preferences.js';

// Resolve from the displayed background, independently of the application's chrome.
export function luminance(hex){
 const rgb=/^#[\da-f]{6}$/i.test(hex||'')?hex:'#393939';
 return [1,3,5].map(i=>parseInt(rgb.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
}
export function viewportContrast(preferences,view,presentation={}){
 const d=view.display||{},theme=editorTheme(preferences,'viewport');
 const override=presentation.background&&presentation.background!=='viewer';
 const world=!override&&d.background==='WORLD';
 const background=override?(presentation.background==='neutral'?'#686868':presentation.background==='solid'?(presentation.color||'#202020'):'#080d16'):d.background==='VIEWPORT'?d.backgroundColor:theme.background;
 const gradient=!override&&d.background==='THEME'&&preferences.viewportGradient;
 const value=world?0:gradient?(luminance(background)+luminance(preferences.viewportGradientTop))/2:luminance(background);
 const darkText='#202830',lightText='#edf1f5';
 const onLight=(value+.05)/(luminance(darkText)+.05),onDark=(luminance(lightText)+.05)/(value+.05);
 // Light/Dark name the background being accommodated, not the text color.
 const light=d.overlayContrast==='LIGHT'||d.overlayContrast!=='DARK'&&!world&&onLight>=onDark;
 const varied=world||gradient&&Math.abs(luminance(background)-luminance(preferences.viewportGradientTop))>.25;
 return {tone:light?'light':'dark',text:light?darkText:lightText,halo:light?'#ffffff':'#10151b',
  grid:light?'#666f78':'#929da9',majorGrid:light?'#3f4953':'#b6c1cc',
  axes:light?['#b33445','#338027','#3264c9']:['#ef747f','#91c86a','#83aef2'],
  backdrop:varied||(!world&&(light?onLight:onDark)<4.5)?(light?'#ffffffcc':'#111820b8'):'transparent',
  accent:light?'color-mix(in srgb, '+theme.accent+' 60%, #18212a)':theme.accent};
}

function mixHex(a,b,weight){
 return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*weight+parseInt(b.slice(i,i+2),16)*(1-weight)).toString(16).padStart(2,'0')).join('');
}
export function viewportHeaderContrast(preferences){
 const theme=editorTheme(preferences,'viewport');
 const readable=background=>{
  const a=luminance(theme.text),b=luminance(background);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5?theme.text:b>.179?'#000000':'#ffffff';
 };
 const active=mixHex(theme.accent,theme.header,.65),group=mixHex('#000000',theme.header,.12);
 return {text:readable(theme.header),group,groupText:readable(group),active,activeText:readable(active)};
}
