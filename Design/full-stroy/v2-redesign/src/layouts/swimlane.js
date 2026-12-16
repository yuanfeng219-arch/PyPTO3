export function computeSwimlane({w,h,lanes,runs}) {
    const left=w<1350?248:270,right=w-78,top=264;
    const laneIds=['SPINE',...lanes.filter(l=>l.id!=='lane-host'||runs.some(r=>r.laneId===l.id&&r.seq>=12)).map(l=>l.id)];
    const rowH=Math.min(61,Math.max(40,(h-600)/Math.max(1,laneIds.length-1)));
    const lastY=top+(laneIds.length-1)*rowH,trackTop=lastY+49,zero=trackTop+99;
    // Derive the axis from visible runs; Act 2 exposes only R0, so a lone baseline is
    // centred in the track instead of dividing by zero or pinning to the far left.
    const maxRound=Math.max(0,...runs.map(r=>r.round??0));
    const x=round=>maxRound<=0?(left+right)/2:left+(right-left)*round/maxRound,y=id=>top+laneIds.indexOf(id)*rowH;
    const bandW=maxRound<=0?(right-left):(right-left)/maxRound;
  return { left,right,top,laneIds,rowH,lastY,trackTop,zero,maxRound,x,y,bandW };
}
