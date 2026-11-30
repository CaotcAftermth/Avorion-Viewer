// Presentation-only smoothing. Evaluated counts and inspection samples stay exact.
export const sphereVertexKey=(result,p)=>p.map((v,i)=>Math.round((v-result.center[i])/result.radius*1e7)).join(',');
export function smoothSphereValues(result,metric,limit,falloff=3.5){
 const nodes=new Map(),key=p=>sphereVertexKey(result,p),maximum=Math.max(1,limit),radius=2*Math.sin(Math.max(.000001,Math.min(5,Number(falloff)||0))*Math.PI/360),bins=new Map();
 const bin=d=>d.map(v=>Math.floor(v/radius)),binKey=b=>b.join(',');
 for(const cell of result.cells)cell.vertices.forEach((p,i)=>{const k=key(p);if(nodes.has(k))return;const s=cell.vertexSamples[i],direction=p.map((v,j)=>(v-result.center[j])/result.radius),node={value:Math.min(maximum,s[metric]||0),known:s.valid&&!s.unresolved?.length,pinned:!s.valid||!!s.unresolved?.length||(s[metric]||0)===0,direction};nodes.set(k,node);const bucket=binKey(bin(direction));if(!bins.has(bucket))bins.set(bucket,[]);bins.get(bucket).push(node);});
 if(!(falloff>0))return new Map([...nodes].map(([k,n])=>[k,n.value]));
 // A bounded angular neighborhood avoids the uneven feather widths that
 // topology-only averaging produces across coarse/fine adaptive triangles.
 const values=new Map();
 function at(p,fallback){const k=key(p);if(values.has(k))return values.get(k);const node=nodes.get(k);if(node?.pinned||fallback===0){const value=node?.value??0;values.set(k,value);return value;}
  const direction=node?.direction||p.map((v,j)=>(v-result.center[j])/result.radius),b=bin(direction);let total=0,weight=0;
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)for(const other of bins.get(binKey([b[0]+x,b[1]+y,b[2]+z]))||[]){if(!other.known)continue;const d=direction.reduce((v,a,i)=>v+(a-other.direction[i])**2,0)/(radius*radius);if(d>=1)continue;const w=(1-d)**2;total+=other.value*w;weight+=w;}
  const value=weight?total/weight:Math.min(maximum,fallback??node?.value??0);values.set(k,value);return value;
 }
 for(const [k,n] of nodes)at(n.direction.map((v,i)=>result.center[i]+v*result.radius),n.value);
 values.at=at;
 return values;
}
export function sphereCountContours(result,metric){
 const positions=[],center=result.center,radius=result.radius*1.0002;
 for(const cell of result.cells){const samples=cell.vertexSamples;if(!samples||samples.some(s=>!s.valid||s.unresolved?.length))continue;const values=samples.map(s=>s[metric]||0),low=Math.min(...values),high=Math.max(...values);
  for(let level=Math.floor(low)+.5;level<high;level++){
   const points=[];for(let i=0;i<3;i++){const j=(i+1)%3,a=values[i],b=values[j];if((a<level)===(b<level))continue;const t=(level-a)/(b-a),p=cell.vertices[i].map((v,k)=>v+(cell.vertices[j][k]-v)*t-center[k]),length=Math.hypot(...p);points.push(p.map((v,k)=>center[k]+v/length*radius));}
   if(points.length===2)positions.push(...points[0],...points[1]);
  }
 }
 return positions;
}
