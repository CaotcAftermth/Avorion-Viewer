// Subtract a union of touching triangles: bounding rectangles alone mistake
// exposed wedge faces for buried faces, and miss complementary wedge contacts.
const EPS = 1e-4;
const cross = (a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const area = polygon => Math.abs(polygon.slice(1,-1).reduce((sum,p,i)=>sum+cross(polygon[0],p,polygon[i+2]),0))/2;

function subtract(subject,triangle) {
    const winding=cross(triangle[0],triangle[1],triangle[2])<0?-1:1;
    let inside=subject;
    const remaining=[];
    for(let i=0;i<3 && inside.length>=3;i++) {
        const a=triangle[i],b=triangle[(i+1)%3];
        const tolerance=EPS*Math.hypot(b[0]-a[0],b[1]-a[1]);
        const distance=p=>winding*cross(a,b,p)+tolerance;
        const next=[],outside=[];
        for(let j=0;j<inside.length;j++) {
            const p=inside[j],q=inside[(j+1)%inside.length],dp=distance(p),dq=distance(q);
            (dp>=0?next:outside).push(p);
            if((dp>=0)!==(dq>=0)) {
                const t=dp/(dp-dq),intersection=[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])];
                next.push(intersection); outside.push(intersection);
            }
        }
        if(outside.length>=3) remaining.push(outside);
        inside=next;
    }
    return remaining;
}

export function faceCovered(faces,neighbors) {
    const total=faces.reduce((sum,face)=>sum+area(face),0);
    if(!total) return false;
    let pieces=faces;
    for(const triangle of neighbors) {
        pieces=pieces.flatMap(piece=>subtract(piece,triangle));
        if(!pieces.length) return true;
        // Conservatively leave complicated contacts unbiased.
        if(pieces.length>256) return false;
    }
    return pieces.reduce((sum,piece)=>sum+area(piece),0)<=total*1e-5;
}

export function boundaryTriangles(block,positions) {
    const faces=Array.from({length:6},()=>[]),axes=['x','y','z'];
    for(let axis=0;axis<3;axis++) {
        const u=(axis+1)%3,v=(axis+2)%3;
        for(let sign=0;sign<2;sign++) {
            const plane=Math.fround(block.position[axes[axis]]+(sign?1:-1)*block.size[axes[axis]]/2);
            for(let i=0;i<positions.length;i+=9) {
                if([0,3,6].every(j=>Math.abs(positions[i+j+axis]-plane)<1e-6)) {
                    const triangle=[0,3,6].map(j=>[positions[i+j+u],positions[i+j+v]]);
                    if(area(triangle)>1e-12) faces[axis*2+sign].push(triangle);
                }
            }
        }
    }
    return faces;
}
