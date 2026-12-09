// Viewport interaction modes, in the order the header menu lists them and Tab cycles them.
export const INTERACTION_MODES=[['object','Object Mode'],['paint','Paint Mode'],['fleet','Fleet Mode']];
export const interactionMode=mode=>INTERACTION_MODES.some(([id])=>id===mode)?mode:'object';
export function nextInteractionMode(mode,step=1){
  const i=INTERACTION_MODES.findIndex(([id])=>id===interactionMode(mode)),n=INTERACTION_MODES.length;
  return INTERACTION_MODES[((i+step)%n+n)%n][0];
}

export function normalizeInteraction(view){
 if(view.interactionMode==='socket'){view.interactionMode='object';view.tool='sockets';}
 view.interactionMode=interactionMode(view.interactionMode);
 return view;
}
export function socketToolActive(view){
 return view.interactionMode==='socket'||(interactionMode(view.interactionMode)==='object'&&view.tool==='sockets');
}
