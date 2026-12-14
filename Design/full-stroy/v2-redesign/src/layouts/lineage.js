// Shape-preserving cubic Hermite interpolation. Each run owns one tangent,
// shared by its incoming edge and outgoing branches. A turn gets a flat tangent.
function tangent(a,b,c) {
  const left=(b.y-a.y)/Math.max(1,b.x-a.x);
  const right=(c.y-b.y)/Math.max(1,c.x-b.x);
  if(left*right<=0)return 0;
  return 2*left*right/(left+right);
}

export function lineageCurves(nodes,edges) {
  const centers={};
  for(const [id,n] of Object.entries(nodes)) centers[id]={x:n.curCx,y:n.curCy};
  for(const edge of edges){
    const a=centers[edge.from], b=centers[edge.to];
    if(!a.next || edge.primary)a.next=b;
    b.prev=a;
  }
  for(const p of Object.values(centers)){
    p.slope=p.prev&&p.next?tangent(p.prev,p,p.next):null;
  }
  // Skipped runs constrain the arc without adding knots. Adjust the
  // departure handle above a branch, or the arrival handle below it.
  // This keeps the lower branch from flattening between adjacent obstacles.
  for(const edge of edges){
    if(edge.failed || !edge.bypass?.length)continue;
    const a=centers[edge.from], b=centers[edge.to], span=b.x-a.x;
    if(span<=0)continue;
    const slope=(b.y-a.y)/span;
    let start=a.y+(a.slope??slope)*span/3;
    let end=b.y-(b.slope??slope)*span/3;
    for(const id of edge.bypass){
      const p=centers[id], t=(p.x-a.x)/span, u=1-t;
      if(t<=0 || t>=1)continue;
      const clearance=nodes[id].baseR+12;
      const endpoints=u*u*u*a.y+t*t*t*b.y;
      const w1=3*u*u*t, w2=3*u*t*t;
      if(edge.above){
        start=Math.min(start,(p.y-clearance-endpoints-w2*end)/w1);
      }else{
        end=Math.max(end,(p.y+clearance-endpoints-w1*start)/w2);
      }
    }
    if(edge.above)a.slope=3*(start-a.y)/span;
    else b.slope=3*(b.y-end)/span;
  }
  return edges.map(edge=>{
    const a=centers[edge.from], b=centers[edge.to];
    const span=b.x-a.x, rise=b.y-a.y, dx=span/3;
    const secant=rise/Math.max(1,span);
    // Failed builds turn down early to clear the neighboring run, then
    // approach the target gradually without a hard waypoint.
    const x1=a.x+(edge.failed?span*.045:dx);
    const x2=edge.failed?a.x+span*.32:b.x-dx;
    const c=edge.failed?a.y+rise*.72:a.y+dx*(a.slope??secant);
    const e=edge.failed?b.y-rise*.14:b.y-dx*(b.slope??secant);
    const d='M '+a.x+' '+a.y+' C '+x1+' '+c+', '+x2+' '+e+', '+b.x+' '+b.y;
    return {d,segments:[{a,b,c,e,x1,x2,linearX:!edge.failed}]};
  });
}

function cubic(a,c,e,b,t){
  const u=1-t;
  return u*u*u*a+3*u*u*t*c+3*u*t*t*e+t*t*t*b;
}

// Sample the drawn path for both decision diamonds and arrowheads.
export function pointOnLineage(curve,x){
  const {a,b,c,e,x1,x2,linearX}=curve.segments[0];
  const px=Math.max(a.x,Math.min(x,b.x));
  let t=(px-a.x)/(b.x-a.x||1);
  if(!linearX && t>0 && t<1){
    let lo=0,hi=1;
    for(let i=0;i<16;i++){
      t=(lo+hi)/2;
      if(cubic(a.x,x1,x2,b.x,t)<px)lo=t;else hi=t;
    }
  }
  return {x:px,y:cubic(a.y,c,e,b.y,t)};
}
