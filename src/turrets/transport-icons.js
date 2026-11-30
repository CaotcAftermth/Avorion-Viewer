// Transport artwork shares a 24 px grid, a 12 px optical height and rounded joins.
const triangle='<path d="M8.5 6.7Q8 6.4 8 7V17Q8 17.6 8.5 17.3L17 12.5Q17.8 12 17 11.5Z"/>';
const mirror=body=>`<g transform="translate(24 0) scale(-1 1)">${body}</g>`;
const chevron='<path d="M9.5 6.5 15 12 9.5 17.5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>';
const end='<rect x="18" y="6" width="2" height="12" rx=".7"/><path d="M5.5 6.7Q5 6.4 5 7V17Q5 17.6 5.5 17.3L14 12.5Q14.8 12 14 11.5Z"/>';
const icons={play:triangle,pause:'<rect x="7" y="6" width="3.5" height="12" rx=".7"/><rect x="13.5" y="6" width="3.5" height="12" rx=".7"/>',left:mirror(chevron),right:chevron,start:mirror(end),end,restart:'<path d="M7.1 8.5A6 6 0 1 1 6 14M7.1 5.5V9.5H11.1" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>'};
const svg=(body,key=false)=>`<svg xmlns="http://www.w3.org/2000/svg"${key?' class="simulation-key-event"':''} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style="fill:currentColor;stroke:none">${body}</svg>`;
export const transportIcon=name=>icons[name]?svg(icons[name]):'';

// The smaller triangle balances the diamond; both retain the same centerline.
const keyEvent='<path d="M2.5 7.2Q2 6.9 2 7.5V16.5Q2 17.1 2.5 16.8L8.5 12.5Q9.2 12 8.5 11.5Z"/><path d="M15.5 6.5Q16 6 16.5 6.5L21.5 11.5Q22 12 21.5 12.5L16.5 17.5Q16 18 15.5 17.5L10.5 12.5Q10 12 10.5 11.5Z"/>';
export const keyEventIcon=(next=false)=>svg(next?keyEvent:mirror(keyEvent),true);
