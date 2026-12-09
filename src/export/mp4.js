// Silent AVC/MP4. WebCodecs supplies length-prefixed AVC samples and avcC;
// one interleaved chunk holds all samples, with explicit timing and keyframes.
const join=parts=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){out.set(p,i);i+=p.length;}return out;};
const u32=(...values)=>{const bytes=new Uint8Array(values.length*4),view=new DataView(bytes.buffer);values.forEach((v,i)=>view.setUint32(i*4,v));return bytes;};
const u16=(...values)=>{const bytes=new Uint8Array(values.length*2),view=new DataView(bytes.buffer);values.forEach((v,i)=>view.setUint16(i*2,v));return bytes;};
const text=s=>new TextEncoder().encode(s),zeros=n=>new Uint8Array(n),box=(name,...parts)=>{const data=join(parts);return join([u32(data.length+8),text(name),data]);};
const full=(name,flags,...parts)=>box(name,u32(flags),...parts),matrix=u32(0x10000,0,0,0,0x10000,0,0,0,0x40000000);
export function mp4Mux(frames,width,height,fps,description){
 if(!frames.length||!description?.byteLength)throw Error('The browser did not supply AVC decoder configuration.');
 const timescale=1000000,duration=Math.round(frames.length/fps*timescale),ftyp=box('ftyp',text('isom'),u32(0x200),text('isomiso2avc1mp41'));
 const avc1=box('avc1',zeros(6),u16(1),zeros(16),u16(width,height),u32(0x480000,0x480000,0),u16(1),zeros(32),u16(24,65535),box('avcC',new Uint8Array(description)));
 const timing=[];for(let i=0;i<frames.length;i++){const delta=Math.round((i+1)/fps*timescale)-Math.round(i/fps*timescale),last=timing.at(-1);if(last?.[1]===delta)last[0]++;else timing.push([1,delta]);}
 const stbl=box('stbl',full('stsd',0,u32(1),avc1),full('stts',0,u32(timing.length),...timing.map(t=>u32(...t))),full('stsc',0,u32(1,1,frames.length,1)),full('stsz',0,u32(0,frames.length),...frames.map(f=>u32(f.data.length))),full('stco',0,u32(1,ftyp.length+8)),full('stss',0,u32(frames.filter(f=>f.key).length),...frames.flatMap((f,i)=>f.key?[u32(i+1)]:[])));
 const mdia=box('mdia',full('mdhd',0,u32(0,0,timescale,duration),u16(0x55c4,0)),full('hdlr',0,u32(0),text('vide'),zeros(12),text('Fleet video\0')),box('minf',full('vmhd',1,u16(0,0,0,0)),box('dinf',full('dref',0,u32(1),full('url ',1))),stbl));
 const trak=box('trak',full('tkhd',7,u32(0,0,1,0,duration),zeros(8),u16(0,0,0,0),matrix,u32(width*65536,height*65536)),mdia);
 const moov=box('moov',full('mvhd',0,u32(0,0,timescale,duration,0x10000),u16(0x100,0),zeros(8),matrix,zeros(24),u32(2)),trak);
 return new Blob([ftyp,box('mdat',...frames.map(f=>f.data)),moov],{type:'video/mp4'});
}
export async function mp4Config(width,height,fps){
 if(typeof VideoEncoder==='undefined')return null;
 for(const codec of ['avc1.420034','avc1.42002a','avc1.420028','avc1.42E01E']){
  const config={codec,width,height,framerate:fps,bitrate:Math.min(24000000,Math.max(500000,width*height*fps*.12)),latencyMode:'realtime',avc:{format:'avc'}};
  try{if((await VideoEncoder.isConfigSupported(config)).supported)return config;}catch{/* Try the next AVC level. */}
 }return null;
}
