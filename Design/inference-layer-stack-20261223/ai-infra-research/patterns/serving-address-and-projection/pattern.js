(() => {
  function windowModel({start,count,width,pageTokens,validFrom,query}) {
    const end=start+count-1;
    const rows=[query,query+1].map(q=>({query:q,first:Math.max(validFrom,q-width+1),last:q}));
    const position = token => ({
      token,
      storage:token<start?'ring':'scratch',
      ringPage:Math.floor(token/pageTokens),
      ringSlot:token%pageTokens,
      scratchOffset:token<start?null:token-start,
      readers:rows.filter(row=>row.first<=token&&token<=row.last).map(row=>row.query),
      restore:token>=Math.max(start,end-width+1)&&token<=end
    });
    return {rows,position,end};
  }

  function projectionModel({localRows,peerRows=[],capacity,alignment}) {
    const samplingRows=Math.max(1,localRows);
    const projectedRows=Math.ceil(Math.max(samplingRows,...peerRows)/alignment)*alignment;
    if(projectedRows>capacity)throw new RangeError('Projection exceeds capacity');
    return {localRows,projectedRows,samplingRows,padding:projectedRows-localRows};
  }

  function drawWindow(chart,g,input,model,token,onSelect) {
    const {text,line,rect,control} = chart;
    const {rows,position} = model;
    const [a,b] = rows;
    const left=57,width=360,lo=a.first,hi=b.last+1;
    const x=n=>left+(n-lo)/(hi-lo)*width;
    const boundary=Math.max(lo,Math.min(hi,input.start));
    const band=(start,end,y,height,cls)=>{if(end>start)rect(g,x(start),y,x(end)-x(start),height,cls);};
    band(lo,boundary,119,6,'s369-base');
    band(boundary,hi,119,6,'s369-related');
    if(boundary>lo)text(g,left,110,'ring','s369-small s369-muted');
    if(boundary<hi)text(g,Math.min(x(boundary)+4,left+width-58),110,'scratch','s369-small');
    if(boundary>lo&&boundary<hi)line(g,`M${x(boundary)} 116V190`,'s369-divider');
    text(g,left,88,String(lo),'s369-small s369-muted');
    text(g,left+width,88,String(hi-1),'s369-readout s369-muted');
    for(const [i,row] of rows.entries()){
      const by=139+i*30;
      text(g,0,by+15,'Q'+row.query,'s369-small');
      band(lo,hi,by,18,'s369-track');
      band(row.first,row.last+1,by,18,'s369-related');
      band(b.first,a.last+1,by,18,'s369-on');
    }
    const selected=x(token+.5);
    line(g,`M${selected} 124V190`,'s369-cursor');
    const choices=[
      ...(a.first<b.first?[[a.first,'−'+a.first]]:[]),
      [Math.max(lo,Math.min(a.last,boundary)), '共享'],
      [b.last,'+'+b.last]
    ];
    choices.forEach(([value,label],i)=>{
      const mid=x(value+.5);
      const bx=i===0?left: i===choices.length-1?left+width-83:left+width/2-41;
      const key='address-'+value;
      line(g,`M${mid} 188V193H${bx+41}`,'s369-divider');
      control(g,key,bx,194,83,label,'查看逻辑位置 '+value,()=>onSelect(value,key),token===value);
    });
    const p=position(token);
    const ring='ring P'+p.ringPage+':'+p.ringSlot;
    const addr=p.storage==='ring'?ring:'scratch +'+p.scratchOffset;
    const padding=rows.map(row=>input.width-(row.last-row.first+1));
    const detail=p.restore?addr+' → '+ring+' 段尾恢复':
      padding.some(Boolean)?addr+' · −1 补齐 '+padding.join(' / '):
      addr+' → '+p.readers.map(n=>'Q'+n).join(' / ');
    text(g,0,244,detail,'s369-sub');
  }

  function drawProjection(chart,g,input,model) {
    const {text,line,rect,svg} = chart;
    const {capacity,alignment} = input;
    const {localRows,projectedRows,samplingRows} = model;
    const pattern=svg('pattern',{id:'s369-projection-padding',width:6,height:6,patternUnits:'userSpaceOnUse'});
    pattern.append(svg('rect',{width:6,height:6,class:'s369-base'}),
      svg('path',{d:'M-1 1L1 -1M0 6L6 0M5 7L7 5',class:'s369-wire'}));
    const defs=svg('defs');defs.append(pattern);g.append(defs);
    const left=106,w=308,top=105;
    const x=n=>left+n/capacity*w;
    for(let n=0;n<=capacity;n+=alignment){
      line(g,`M${x(n)} ${top+5}V224`,'s369-divider');
      g.append(svg('text',{x:x(n),y:top-4,class:'s369-small s369-muted','text-anchor':n===capacity?'end':'middle'},n===capacity?n+' 行':n));
    }
    for(const [i,[label,extent]] of [['固定',capacity],['动态',projectedRows],['采样',samplingRows]].entries()){
      const y=125+38*i;
      text(g,0,y+15,label+' '+extent,'s369-sub');
      rect(g,left,y,w,18,'s369-track',2);
      rect(g,left,y,x(extent)-left,18,'s369-padding',2);
      if(localRows)rect(g,left,y,x(localRows)-left,18,'s369-on',2);
    }
    text(g,0,243,localRows+' 本地有效行 · '+(projectedRows-localRows)+' 投影填充'+(localRows?'':' · 本地采样占位 1'),'s369-small');
  }

  globalThis.ServingAddressProjection={windowModel,projectionModel,drawWindow,drawProjection};
})();
