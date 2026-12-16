/* Shared logical Tensor Dump: coordinates describe the payload, windows never reshape data.
 * #4 precision mode computes every number from the live actual / Golden arrays and tolerance
 * formula tol = atol + rtol * |golden|; ordinary runtime dumps keep the quiet value view.
 */
(function(global){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=x=>typeof x==='number'?String(x):'—';
  const short=x=>!Number.isFinite(x)?String(x):x===0?'0':Math.abs(x)>=1e4||Math.abs(x)<.001?x.toExponential(2):Number(x.toPrecision(5)).toString();
  const product=a=>a.reduce((p,n)=>p*n,1);
  const storyUI=global.document?.documentElement?.dataset?.storyUi==='v2-redesign';
  const RED=storyUI?'var(--ss-anomaly)':'#e5534b',RED_LOW='#a83a3e',RED_HIGH='#f05a54';
  const [NEUTRAL_DARK,NEUTRAL_DARK2,COOL_DARK,COOL_LIGHT]=storyUI
    ? ['#242424','#3b3b3b','#3b3b3b','#999999']
    : ['#16181d','#1d2027','#262b35','#363c49'];
  const THOUSANDS=n=>Math.round(n).toLocaleString('en-US');
  const SCI=x=>!Number.isFinite(x)?String(x):x===0?'0':x.toExponential(2);
  const TIGHT=x=>!Number.isFinite(x)?String(x):x===0?'0':Math.abs(x)>=1e3||Math.abs(x)<1e-3?x.toExponential(3):Number(x.toPrecision(7)).toString();
  const BOUND=v=>!Number.isFinite(v)?'∞':v>=0.01&&v<10?String(Number(v.toPrecision(2))):v.toExponential(1);
  function mix(a,b,t){
    const p=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)],x=p(a),y=p(b),k=Math.max(0,Math.min(1,t));
    return 'rgb('+Math.round(x[0]+(y[0]-x[0])*k)+','+Math.round(x[1]+(y[1]-x[1])*k)+','+Math.round(x[2]+(y[2]-x[2])*k)+')';
  }
  // Safe zones stay neutral graphite / cool gray; only over-tolerance ratios carry red.
  function safeScale(ratio){
    const r=Number.isFinite(ratio)?Math.max(0,ratio):0;
    if(r<0.1)return mix(NEUTRAL_DARK,NEUTRAL_DARK2,Math.max(0,Math.min(1,r/0.1)));
    return mix(COOL_DARK,COOL_LIGHT,Math.max(0,Math.min(1,Math.log10(r)+1)));
  }
  function heatColor(ratio,maxRatio){
    if(storyUI && !(ratio<=1)){
      const k=Number.isFinite(ratio)?Math.min(1,(ratio-1)/Math.max(maxRatio-1,1e-9)):1;
      return 'color-mix(in srgb, '+RED+' '+(45+55*k).toFixed(2)+'%, #242424)';
    }
    if(!Number.isFinite(ratio)||ratio>1){
      const k=Number.isFinite(ratio)?Math.max(0,Math.min(1,Math.log10(Math.max(ratio,1.001))/Math.log10(3))):1;
      return mix(RED_LOW,RED_HIGH,k);
    }
    return safeScale(ratio);
  }
  function strides(shape){return shape.map((_,i)=>product(shape.slice(i+1)));}
  function normalize(payload){
    const values=payload.values, golden=payload.golden;
    const numeric=a=>(Array.isArray(a)||ArrayBuffer.isView(a))&&Array.from(a).every(v=>typeof v==='number');
    if(!numeric(values)||golden!=null&&(!numeric(golden)||golden.length!==values.length))throw Error('Dump values / Golden 必须是匹配的数值数组');
    const legacy=!payload.shape,shape=legacy?[2,5,8,8]:Array.from(payload.shape);
    if(!shape.length||!shape.every(n=>Number.isInteger(n)&&n>0))throw Error('Dump shape 必须是正整数维度');
    if(legacy&&values.length<640)throw Error('旧接口仅支持 640 元素切片；其他数据请提供实际 shape');
    const layout=payload.strides?Array.from(payload.strides):strides(shape),offset=payload.offset??0;
    if(layout.length!==shape.length||!layout.every(Number.isInteger)||!Number.isInteger(offset))throw Error('Dump strides / offset 无效');
    let lo=offset,hi=offset;layout.forEach((s,i)=>{lo+=Math.min(0,s*(shape[i]-1));hi+=Math.max(0,s*(shape[i]-1));});
    if(lo<0||hi>=values.length)throw Error('Dump shape / strides 超出实际存储');
    if(![payload.atol??1e-4,payload.rtol??1/128].every(v=>Number.isFinite(v)&&v>=0))throw Error('Dump 容差必须是非负有限数');
    const origin=payload.origin?Array.from(payload.origin):shape.map(()=>0);
    if(origin.length!==shape.length||!origin.every(Number.isInteger))throw Error('Dump origin 必须与 shape 对齐');
    return {...payload,values,golden,shape,strides:layout,offset,origin,legacy,atol:payload.atol??1e-4,rtol:payload.rtol??1/128,source:legacy?(payload.source||'已载入旧切片')+' · 2×5 个 8×8 切片，不代表完整 Tensor'+(values.length>640?'；旧接口仅显示前 640 值，更多值需提供 shape':''):payload.source||'已载入 Data Dump'};
  }
  function stats(values){
    let count=0,mean=0,m2=0,min=Infinity,max=-Infinity,zeros=0,nans=0,infs=0;
    for(const v of values){if(Number.isNaN(v)){nans++;continue;}if(!Number.isFinite(v)){infs++;continue;}if(v===0)zeros++;count++;min=Math.min(min,v);max=Math.max(max,v);const dx=v-mean;mean+=dx/count;m2+=dx*(v-mean);}
    return {MIN:count?min:null,MAX:count?max:null,MEAN:count?mean:null,'STD DEV':count?Math.sqrt(Math.max(0,m2/count)):null,ZEROS:zeros,NANS:nans,INFS:infs,finite:count,count:values.length};
  }
  // Every precision figure below is derived from this snapshot; nothing is authored per-tensor.
  function precisionSnapshot(entry){
    const shape=entry.shape,origin=entry.origin||shape.map(()=>0),rows=shape[0],cols=shape[1],total=rows*cols;
    const unitRows=Math.min(16,rows),unitCols=Math.min(cols>128?64:16,cols);
    const tileRows=Math.ceil(rows/unitRows),tileCols=Math.ceil(cols/unitCols);
    const err=new Array(total),ratio=new Array(total),tol=new Array(total),fails=[];
    let failed=0,first=-1,maxAbs=0,worst=0,maxRatio=-1,maxRel=0,tiny=0,mid=0,over=0,maxActual=0,maxGolden=0;
    const tiles=Array.from({length:tileRows*tileCols},()=>({maxRatio:-1,maxAbs:0,maxActual:0,maxGolden:0,fail:0,first:-1,worst:-1}));
    for(let i=0;i<total;i++){
      const a=entry.values[i],g=entry.golden[i],finite=Number.isFinite(a)&&Number.isFinite(g);
      const e=finite?Math.abs(a-g):Infinity,limit=finite?entry.atol+entry.rtol*Math.abs(g):0;
      const r=finite?(limit>0?e/limit:Infinity):Infinity;
      err[i]=e;tol[i]=limit;ratio[i]=r;
      if(finite){maxActual=Math.max(maxActual,Math.abs(a));maxGolden=Math.max(maxGolden,Math.abs(g));const rel=Math.abs(g)>0?e/Math.abs(g):e===0?0:Infinity;if(rel>maxRel)maxRel=rel;}
      if(!finite||r>1){failed++;over++;fails.push(i);if(first<0)first=i;}
      else if(r>=0.1)mid++;else tiny++;
      if(e>maxAbs){maxAbs=e;worst=i;}if(r>maxRatio)maxRatio=r;
      const tile=Math.floor(i/cols/unitRows)*tileCols+Math.floor((i%cols)/unitCols),slot=tiles[tile];
      if(!finite||r>1){slot.fail++;if(slot.first<0)slot.first=i;}
      if(e>slot.maxAbs)slot.maxAbs=e;if(r>slot.maxRatio){slot.maxRatio=r;slot.worst=i;}
      if(finite){slot.maxActual=Math.max(slot.maxActual,Math.abs(a));slot.maxGolden=Math.max(slot.maxGolden,Math.abs(g));}
    }
    // 24 equal log bins from 1e-4×tol to 1e2×tol; 0.1 and 1.0 land exactly on bin edges.
    const bins=Array.from({length:24},(_,i)=>({lo:Math.pow(10,-4+i/4),hi:Math.pow(10,-4+(i+1)/4),count:0}));
    for(let i=0;i<total;i++){
      const r=ratio[i];let b;
      if(!Number.isFinite(r)||r>=100)b=23;else if(r<1e-4)b=0;else b=Math.min(23,Math.floor((Math.log10(r)+4)*4));
      bins[b].count++;
    }
    const maxCount=Math.max(1,...bins.map(b=>b.count));
    return {rows,cols,total,origin,unitRows,unitCols,tileRows,tileCols,err,ratio,tol,fails,failed,first,worst,maxAbs,maxRatio,maxRel,tiny,mid,over,tiles,bins,maxCount,maxActual,maxGolden};
  }
  function controller(stage,refresh,onTrace){
    let entry,state={},all=[],visible=[],lastKey,pointer=null,hoverLock=false,hoverOrigin=null;
    let pdata=null,pstate=null;
    const address=c=>entry.offset+c.reduce((v,n,i)=>v+n*entry.strides[i],0);
    const aAt=c=>entry.values[address(c)],gAt=c=>entry.golden?.[address(c)];
    const val=c=>state.mode==='golden'?gAt(c):state.mode==='delta'?aAt(c)-gAt(c):aAt(c);
    const bad=c=>entry.golden?(!Number.isFinite(aAt(c))||!Number.isFinite(gAt(c))||Math.abs(aAt(c)-gAt(c))>entry.atol+entry.rtol*Math.abs(gAt(c))):!Number.isFinite(aAt(c));
    const absError=c=>!Number.isFinite(aAt(c))||!Number.isFinite(gAt(c))?Infinity:Math.abs(aAt(c)-gAt(c));
    // The drawer is transformed while sliding, so the readout is absolute inside
    // the scrolling stage body and positioned in its local coordinate space.
    function placeReadout(out,x,y){
      if(storyUI)return;
      const body=stage.querySelector('.tensor-stage-body')||stage,box=body.getBoundingClientRect();
      const w=out.offsetWidth||240,h=out.offsetHeight||72,maxH=Math.max(body.clientHeight,body.scrollHeight);
      out.style.left=Math.max(8,Math.min(body.clientWidth-w-8,x-box.left+body.scrollLeft+14))+'px';
      out.style.top=Math.max(8,Math.min(maxH-h-8,y-box.top+body.scrollTop+18))+'px';
    }
    const label=c=>'['+c.map((n,i)=>n+entry.origin[i]).join(', ')+']';
    function reading(c){const a=aAt(c),g=gAt(c);
      if(storyUI)return label(c)+' · 实测 '+TIGHT(a)+(entry.golden?' · Golden '+TIGHT(g)+' · Δ '+TIGHT(a-g)+(bad(c)?' · 超差':' · 通过'):'');
      return label(c)+' · '+fmt(a)+(entry.golden?' · Golden '+fmt(g)+' · Δ '+fmt(a-g)+(bad(c)?' · 超差':''):'');}
    function windowSelection(){state.selected=[...state.fixed];state.selected[state.rowAxis]=state.row;if(state.colAxis>=0)state.selected[state.colAxis]=state.col;}
    // Display projection only. Selection, histogram, pass/fail and worst index
    // continue to use the original precision snapshot.
    const percent=x=>Number.isFinite(x)?Number((x*100).toPrecision(4))+'%':'∞';
    const graphMetric=()=>storyUI && pstate.mode!=='ratio';
    function metric(s,mode,i,tile){
      if(mode==='abs')return tile?tile.maxAbs:s.err[i];
      if(mode==='rel')return tile?tile.maxRel:s.relative[i];
      if(mode==='golden')return tile?tile.maxGolden:entry.golden[i];
      return tile?tile.maxActual:entry.values[i];
    }
    function metricLimit(s,mode){
      if(mode==='abs')return s.finiteAbs;
      if(mode==='rel')return s.finiteRel;
      return Math.max(s.maxActual,s.maxGolden);
    }
    function projectErrors(s){
      s.finiteAbs=0;s.finiteRel=0;
      s.relative=s.err.map((delta,i)=>{
        const g=Math.abs(entry.golden[i]);
        const rel=delta===0?0:g>0&&Number.isFinite(delta)?delta/g:Infinity;
        const tile=s.tiles[Math.floor(i/s.cols/s.unitRows)*s.tileCols+Math.floor((i%s.cols)/s.unitCols)];
        tile.maxRel=Math.max(tile.maxRel||0,rel);
        if(Number.isFinite(delta))s.finiteAbs=Math.max(s.finiteAbs,delta);
        if(Number.isFinite(rel))s.finiteRel=Math.max(s.finiteRel,rel);
        return rel;
      });
    }
    function precisionText(i,markup){
      const s=pdata,row=Math.floor(i/s.cols),col=i%s.cols,a=entry.values[i],g=entry.golden[i],limit=s.tol[i],r=s.ratio[i],ok=Number.isFinite(r)&&r<=1;
      const coord=[row+s.origin[0],col+s.origin[1]],raw=typeof entry.reading==='function'?entry.reading([row,col]):'';
      if(!markup)return '元素 ['+coord.join(', ')+'] · 实测 '+TIGHT(a)+' · Golden '+TIGHT(g)+' · |Δ| '+SCI(s.err[i])+(storyUI?' · 相对差 '+percent(s.relative[i]):'')+' · 容差比 '+(!Number.isFinite(r)?'∞':r.toFixed(3)+'×tol')+' · 容差上限 '+SCI(limit)+' · '+(ok?'通过':'超差')+(raw?' · '+raw:'');
      const ratio=!Number.isFinite(r)?'∞':r.toFixed(3)+'×tol';
      const status='<span class="'+(ok?'is-ok':'is-fail')+'">'+(ok?'通过':'超差')+'</span>';
      if(storyUI){
        const row=(name,value)=>'<span class="precision-pair"><span>'+name+'</span><b>'+esc(value)+'</b></span>';
        const readings={ratio:['容差比',ratio],abs:['绝对差',SCI(s.err[i])],rel:['相对差',percent(s.relative[i])],actual:['实测',TIGHT(a)],golden:['Golden',TIGHT(g)]};
        const [name,value]=readings[pstate.mode];
        const rest=['actual','golden','abs','ratio'].filter(k=>k!==pstate.mode).map(k=>row(...readings[k]));
        rest.push(row('容差上限',SCI(limit)));
        return '<span class="precision-ratio-label">'+name+status+'</span>'
          +'<strong class="precision-ratio">'+esc(value)+'</strong>'
          +'<span class="precision-values">'+rest.slice(0,2).join('')+'</span>'
          +'<span class="precision-limits">'+rest.slice(2).join('')+'</span>'
          +(raw?'<span class="precision-raw">'+esc(raw)+'</span>':'');
      }
      const metric=(body)=>'<span class="precision-metric">'+body+'</span>';
      const values=metric('实测 <b>'+esc(TIGHT(a))+'</b>')+metric('Golden <b>'+esc(TIGHT(g))+'</b>');
      const delta=metric('|Δ| '+esc(SCI(s.err[i])));
      const threshold=metric('容差上限 '+esc(SCI(limit)));
      const source=raw?metric(esc(raw)):'';
      return metric('<b>['+coord.join(', ')+']</b>')+values+delta
        +metric('容差比 '+ratio)+threshold+metric(status)+source;
    }
    function verdict(s,meta){
      const total=THOUSANDS(s.total),maxAbs=SCI(s.maxAbs);
      const tileRow=Math.floor(s.first/s.cols/s.unitRows),tileCol=Math.floor((s.first%s.cols)/s.unitCols);
      const coord=[Math.floor(s.first/s.cols)+s.origin[0],s.first%s.cols+s.origin[1]];
      const firstText='首错位于 tile ('+tileRow+', '+tileCol+') · ['+coord.join(', ')+']';
      if(storyUI){
        if(meta.fixed && !s.failed)return '恢复 FP32 后，'+total+' 个元素全部通过，最大偏差 '+maxAbs+'。';
        if(meta.typeViolation)return 'QK 提前舍入为 BF16。本张量未超差，误差在 Exponential 放大。';
        if(!s.failed)return total+' 个元素全部通过，最大偏差 '+maxAbs+'。';
        const cause=meta.key==='oi'||meta.symbol==='qk_oi'
          ? 'QK 提前舍入为 BF16，误差传至未归一化的块内结果。'
          : 'QK 提前舍入至 BF16，Exponential 放大误差。';
        return THOUSANDS(s.failed)+' / '+total+' 超差 · 首错 tile ('+tileRow+', '+tileCol+') · ['+coord.join(', ')+']。\n'+cause+'回退 #2 可消除。';
      }
      if(meta.fixed&&s.failed===0)return '撤销提前舍入后全部 '+total+' / '+total+' 元素通过容差校验（最大偏差 '+maxAbs+'），与 #2 精度基线一致。';
      if(meta.typeViolation)return '类型链违例：QK 送入 Scale + Bias 前提前 BF16 舍入，当前张量 '+total+' / '+total+' 元素仍在容差内，将在下游 Exponential 放大为首个数值超差（回退至 #2 可消除）。';
      if(s.failed>0){
        if(meta.key==='exp'||meta.symbol==='qk_exp')return '上游 QK 送入 Scale + Bias 前提前 BF16 舍入，经 Exponential 放大后本块 '+THOUSANDS(s.failed)+' / '+total+' 元素超容差（'+firstText+'），回退至 #2 可消除。';
        let text='上游 QK 送入 Scale + Bias 前提前 BF16 舍入传播至本块，'+THOUSANDS(s.failed)+' / '+total+' 元素超容差（'+firstText+'）';
        if(meta.key==='oi'||meta.symbol==='qk_oi')text+='；qk_oi 为块内未归一化加权和，非最终输出';
        return text+'，回退至 #2 可消除。';
      }
      return '全部 '+total+' / '+total+' 元素通过容差校验（最大偏差 '+maxAbs+'）。';
    }
    function valueFill(v,bound){
      if(!Number.isFinite(v))return storyUI?RED:RED_HIGH;
      const t=Math.min(1,Math.abs(v)/Math.max(bound,1e-9));
      if(storyUI)return mix('#252525','#aaaaaa',t);
      return v<0?mix('#141720','#2f4057',t):mix('#141720','#46586b',t);
    }
    function elementFill(i){
      const s=pdata,mode=pstate.mode,v=entry.values[i],g=entry.golden[i];
      if(graphMetric())return valueFill(metric(s,mode,i),metricLimit(s,mode));
      if(mode==='golden')return valueFill(g,s.maxGolden);
      if(mode==='actual')return valueFill(v,s.maxActual);
      return heatColor(s.ratio[i],s.maxRatio);
    }
    function tileFill(t,s){
      const mode=pstate.mode;
      if(graphMetric())return valueFill(metric(s,mode,null,t),metricLimit(s,mode));
      if(mode==='actual'||mode==='golden')return valueFill(mode==='golden'?t.maxGolden:t.maxActual,mode==='golden'?s.maxGolden:s.maxActual);
      if(storyUI)return heatColor(Math.max(0,t.maxRatio),s.maxRatio);
      if(t.fail>0){
        const r=Number.isFinite(t.maxRatio)?t.maxRatio:Infinity;
        const ratioK=Number.isFinite(r)?Math.max(0,Math.min(1,Math.log10(Math.max(r,1.01))/Math.log10(3))):1;
        const density=t.fail/Math.max(1,s.unitRows*s.unitCols);
        return mix('#442227',RED_LOW,Math.min(1,0.22+ratioK*0.5+Math.min(0.28,density*1.6)));
      }
      return safeScale(t.maxRatio<0?0:t.maxRatio);
    }
    function scaleMarkup(s){
      const mode=pstate.mode;
      if(graphMetric()||mode==='actual'||mode==='golden'){
        const bound=storyUI?metricLimit(s,mode):mode==='golden'?s.maxGolden:s.maxActual;
        const end=mode==='rel'?percent(bound):SCI(bound);
        const prefix=storyUI&&['actual','golden'].includes(mode)?'|值| ':'max ';
        const valueGradient=storyUI?'#252525,#aaaaaa':'#141720,#2f4057 55%,#46586b';
        return '<div class="precision-scale is-value" role="img" aria-label="数值色阶 0 至 '+esc(storyUI?prefix+end:end)+'"><span class="precision-scale-end">0</span><span class="precision-scale-bar"><i style="background:linear-gradient(90deg,'+valueGradient+')"></i></span><span class="precision-scale-end">'+esc(prefix+end)+'</span></div>';
      }
      const maxText=mode==='abs'?'maxAbs '+SCI(s.maxAbs):mode==='rel'?'maxRel '+SCI(s.maxRel):'max '+(s.maxRatio>=0.01?Number(s.maxRatio.toPrecision(3))+'×tol':SCI(s.maxRatio)+'×tol');
      const ratioMax=s.maxRatio;
      const tolPos=ratioMax>1?Math.max(6,Math.min(94,100/ratioMax)):100;
      let gradient=tolPos>=100
        ?'linear-gradient(90deg,#16181d 0%,#1d2027 16%,#262b35 38%,#363c49 100%)'
        :'linear-gradient(90deg,#16181d 0%,#1d2027 16%,#262b35 38%,#363c49 '+tolPos.toFixed(2)+'%,#a83a3e '+tolPos.toFixed(2)+'%,#f05a54 100%)';
      if(storyUI){
        const stops=[0,.01,.05,.1,.25,.5,.75,1].map(r=>safeScale(r)+' '+(r*tolPos)+'%');
        if(ratioMax>1)stops.push('color-mix(in srgb, '+RED+' 45%, #242424) '+tolPos+'%',RED+' 100%');
        gradient='linear-gradient(90deg,'+stops.join(',')+')';
      }
      const tick='<em style="left:'+tolPos.toFixed(2)+'%"></em><b style="left:'+tolPos.toFixed(2)+'%'+(tolPos>=99.5?';transform:translateX(-100%)':'')+'">1×tol</b>';
      return '<div class="precision-scale" role="img" aria-label="色阶：0 至 '+esc(maxText)+'，1×tol 位于 '+tolPos.toFixed(0)+'%"><span class="precision-scale-end">0</span><span class="precision-scale-bar"><i style="background:'+gradient+'"></i>'+tick+'</span><span class="precision-scale-end">'+esc(maxText)+'</span></div>';
    }
    function histogram(s){
      const overFill=storyUI?'color-mix(in srgb, '+RED+' 5%, transparent)':'rgba(229,83,75,0.08)';
      const tiny=storyUI?'var(--precision-low)':'#323742';
      const mid=storyUI?'var(--precision-mid)':'#555e70';
      const W=460,H=164,X0=storyUI?56:40,Y0=20,PW=W-X0-14,PH=108,baseY=Y0+PH,B=s.bins.length,bw=PW/B;
      const lmax=Math.log10(s.maxCount+1),yOf=c=>baseY-PH*(Math.log10(c+1)/lmax);
      const tickLabel=c=>c>=1000?Number((c/1000).toFixed(1))+'k':String(c);
      const ticks=[0];[1,10,100,1000,10000,100000].forEach(c=>{if(c<=s.maxCount)ticks.push(c);});
      if(s.maxCount>1&&!ticks.includes(s.maxCount))ticks.push(s.maxCount);
      // Keep the baseline and maximum. Omit intermediate labels that would touch either.
      const visibleTicks=storyUI?ticks.filter(c=>c===0||c===s.maxCount||
        (baseY-yOf(c)>=16 && yOf(c)-Y0>=16)):ticks;
      let grid='',bars='';
      visibleTicks.forEach(c=>{const y=yOf(c);grid+='<line class="precision-hist-grid" x1="'+X0+'" x2="'+(X0+PW)+'" y1="'+y.toFixed(2)+'" y2="'+y.toFixed(2)+'"/><text class="precision-hist-tick" x="'+(X0-5)+'" y="'+(y+3).toFixed(2)+'" text-anchor="end">'+tickLabel(c)+'</text>';});
      s.bins.forEach((bin,i)=>{
        if(!bin.count)return;
        const count=bin.count,x=X0+i*bw+1,y=yOf(count),h=baseY-y,color=bin.lo<0.1?tiny:bin.lo<1?mid:RED;
        const pct=s.total?count/s.total*100:0,title=BOUND(bin.lo)+' – '+BOUND(bin.hi)+' ×tol · '+THOUSANDS(count)+' 个元素 · '+pct.toFixed(2)+'%';
        bars+='<rect class="precision-hist-bar" x="'+x.toFixed(2)+'" y="'+y.toFixed(2)+'" width="'+Math.max(1,bw-2).toFixed(2)+'" height="'+Math.max(0,h).toFixed(2)+'" fill="'+color+'" tabindex="0" role="img" aria-label="'+esc(title)+'" data-hist-i="'+i+'" data-hist-lo="'+esc(BOUND(bin.lo))+'" data-hist-hi="'+esc(BOUND(bin.hi))+'" data-hist-count="'+count+'" data-hist-pct="'+pct.toFixed(2)+'"><title>'+esc(title)+'</title></rect>';
      });
      const xTol=X0+16*bw;
      const labels=[[4,'10⁻³×tol'],[8,'0.01×tol'],[12,'0.1×tol'],[16,'1×tol'],[20,'10×tol']].map(([b,t])=>'<text class="precision-hist-tick'+(storyUI&&b===16?' is-limit':'')+'" x="'+(X0+b*bw).toFixed(2)+'" y="'+(baseY+14)+'" text-anchor="middle">'+t+'</text>').join('');
      const viewBox=storyUI?'0 10 460 138':'0 0 '+W+' '+H;
      return '<svg class="precision-hist-svg" viewBox="'+viewBox+'" role="img" aria-label="偏差大小对数分布直方图，容差线位于 1×tol">'
        +'<rect x="'+xTol.toFixed(2)+'" y="'+Y0+'" width="'+(X0+PW-xTol).toFixed(2)+'" height="'+PH+'" fill="'+overFill+'"/>'
        +grid
        +'<line class="precision-hist-axis-line" x1="'+X0+'" x2="'+(X0+PW)+'" y1="'+baseY+'" y2="'+baseY+'"/>'
        +bars
        +'<line x1="'+xTol.toFixed(2)+'" x2="'+xTol.toFixed(2)+'" y1="'+Y0+'" y2="'+baseY+'" stroke="'+RED+'" stroke-width="1.2" stroke-dasharray="4 3"/>'
        +(storyUI?'':'<rect x="'+(xTol+3).toFixed(2)+'" y="2" width="66" height="13" rx="3" fill="rgba(229,83,75,.16)" stroke="'+RED+'" stroke-opacity=".5"/>'
        +'<text class="precision-hist-pill" x="'+(xTol+8).toFixed(2)+'" y="11">容差线 (1×tol)</text>')
        +labels
        +(storyUI?'':'<text class="precision-hist-axis" x="'+((X0+PW/2)).toFixed(2)+'" y="'+(H-2)+'" text-anchor="middle">偏差大小</text>')
        +'<text class="precision-hist-axis" transform="rotate(-90 11 '+((Y0+PH/2)).toFixed(2)+')" x="11" y="'+((Y0+PH/2)).toFixed(2)+'" text-anchor="middle">数据数量</text>'
        +'</svg>';
    }
    function ensurePstate(key){
      const s=pdata;
      if(!pstate||pstate.key!==key){
        const seed=s.failed>0?s.first:(s.worst>=0?s.worst:0);
        const tileRow=Math.floor(seed/s.cols/s.unitRows),tileCol=Math.floor((seed%s.cols)/s.unitCols);
        pstate={key,mode:'ratio',tile:tileRow*s.tileCols+tileCol,page:Math.floor(((seed%s.cols)-tileCol*s.unitCols)/Math.min(16,s.unitCols)),selected:seed};
      }
      pstate.tile=Math.max(0,Math.min(s.tiles.length-1,pstate.tile));
      pstate.selected=Math.max(0,Math.min(s.total-1,pstate.selected));
    }
    function precisionMarkup(extra){
      const s=pdata,meta=entry.precision||{},pass=s.failed===0&&!meta.typeViolation,tone=pass?'is-pass':meta.typeViolation?'is-type':'is-fail';
      const modes=[['ratio','容差比'],['abs','绝对差'],['rel','相对差'],['actual','实测'],['golden','Golden']].map(([k,t])=>'<button class="precision-mode" data-precision-mode="'+k+'" aria-pressed="'+(pstate.mode===k)+'">'+t+'</button>').join('');
      const winCols=Math.min(16,s.unitCols),tileRow=Math.floor(pstate.tile/s.tileCols),tileCol=pstate.tile%s.tileCols;
      const r0=tileRow*s.unitRows,c0=tileCol*s.unitCols,tileH=Math.min(s.unitRows,s.rows-r0),tileW=Math.min(s.unitCols,s.cols-c0);
      const pages=Math.ceil(tileW/winCols);pstate.page=Math.max(0,Math.min(pages-1,pstate.page));
      const start=pstate.page*winCols,end=Math.min(tileW,start+winCols);
      const tileCoord=(storyUI?'Tile (':'tile (')+tileRow+', '+tileCol+')';
      // Share one element scale across the grid, including partial edge tiles.
      const widths=Array.from({length:s.tileCols},(_,c)=>Math.min(s.unitCols,s.cols-c*s.unitCols));
      const gridStyle='--tile-cols:'+s.tileCols+(storyUI
        ? ';--tensor-cols:'+s.cols+';grid-template-columns:'+widths.map(w=>w+'fr').join(' ')
        : '');
      const gridClass=storyUI?(s.cols===1?' is-vector':''):(s.tileRows>4?' is-dense':'');
      let tiles='';
      s.tiles.forEach((t,i)=>{
        const tr=Math.floor(i/s.tileCols),tc=i%s.tileCols,on=i===pstate.tile,fail=t.fail>0,first=t.first>=0;
        const h=Math.min(s.unitRows,s.rows-tr*s.unitRows),w=widths[tc];
        const aspect=storyUI?';aspect-ratio:'+w+' / '+h:'';
        const peak=graphMetric()?metric(s,pstate.mode,null,t):t.maxRatio;
        const caption=storyUI?({
          ratio:'最大容差比 '+BOUND(peak)+'×tol',abs:'最大绝对差 '+SCI(peak),rel:'最大相对差 '+percent(peak),
          actual:'最大 |实测| '+TIGHT(peak),golden:'最大 |Golden| '+TIGHT(peak)
        })[pstate.mode]:'最大偏差 '+SCI(t.maxAbs);
        tiles+='<button class="precision-tile'+(fail?' is-fail':'')+(first?' is-first':'')+(on?' is-selected':'')+'" data-precision-tile="'+i+'" aria-pressed="'+on+'" aria-label="tile ('+tr+', '+tc+')，'+caption+'，超差 '+t.fail+' 个元素" style="--tile-fill:'+tileFill(t,s)+aspect+'" title="tile ('+tr+', '+tc+') · '+caption+' · 超差 '+t.fail+' / '+(storyUI?w*h:s.unitRows*s.unitCols)+'"></button>';
      });
      let cells='';
      for(let r=0;r<tileH;r++)for(let c=start;c<end;c++){
        const i=(r0+r)*s.cols+(c0+c),on=i===pstate.selected,fail=!Number.isFinite(s.ratio[i])||s.ratio[i]>1;
        cells+='<button class="precision-el'+(fail?' is-fail':'')+(on?' is-selected':'')+'" data-precision-el="'+i+'" aria-label="'+esc(precisionText(i,false))+'" style="--el-fill:'+elementFill(i)+'"></button>';
      }
      const arrow=key=>storyUI&&global.PtoStoryGraph?global.PtoStoryGraph.icon(key):key==='next'?'→':'←';
      const pager=pages>1?'<span class="precision-pager"><button data-precision-page="-1" aria-label="上一列页"'+(pstate.page<=0?' disabled':'')+'>'+arrow('previous')+'</button><span>列 '+(c0+start)+'–'+(c0+end-1)+'</span><button data-precision-page="1" aria-label="下一列页"'+(pstate.page>=pages-1?' disabled':'')+'>'+arrow('next')+'</button></span>':'';
      const pct=n=>s.total?n/s.total*100:0;
      const seg=(cls,count)=>count>0?'<span class="precision-dist-seg '+cls+'" style="width:'+(count/s.total*100).toFixed(4)+'%"></span>':'';
      const overText='超容差 <b>'+pct(s.over).toFixed(2)+'%</b>'+(storyUI?'':' ('+THOUSANDS(s.over)+' / '+THOUSANDS(s.total)+')');
      const distSummary='极小 <b>'+pct(s.tiny).toFixed(1)+'%</b> · 接近容差 <b>'+pct(s.mid).toFixed(1)+'%</b> · '+(s.over>0?'<span class="is-over">'+overText+'</span>':'<span>'+overText+'</span>');
      const jumpPos=s.fails.indexOf(pstate.selected);
      const jumpCount=s.fails.length?(jumpPos>=0?(jumpPos+1)+' / '+s.fails.length:(storyUI?'通过':'– / '+s.fails.length)):'0 / 0';
      const jump='<span class="precision-jumps"><button data-precision-jump="previous" aria-label="上一个异常"'+(s.failed?'':' disabled')+'>'+arrow('previous')+'</button><span data-precision-count>'+jumpCount+'</span><button data-precision-jump="next" aria-label="下一个异常"'+(s.failed?'':' disabled')+'>'+arrow('next')+'</button><button data-precision-jump="worst" class="precision-worst-btn"'+(entry.golden&&s.worst>=0?'':' disabled')+'>'+(storyUI?'定位最大绝对差':'定位最大误差')+'</button></span>';
      const selCoord='['+[Math.floor(pstate.selected/s.cols)+s.origin[0],pstate.selected%s.cols+s.origin[1]].join(', ')+']';
      const summary='<div class="precision-dump-summary '+tone+'">'+(storyUI?'':'<span class="precision-dump-dot" aria-hidden="true"></span>')+'<p class="precision-dump-verdict">'+esc(verdict(s,meta))+'</p></div>';
      const overview='<div class="precision-module-head"><h3>'+(storyUI?tileCoord:'定位偏差位置')+'</h3><span class="precision-locate-meta">'+(storyUI?'':'<b class="precision-selected-tile">'+tileCoord+'</b>')+'<span class="precision-modes" role="group" aria-label="显示模式">'+modes+'</span></span></div>'
        +'<div class="precision-tiles'+gridClass+'" role="group" aria-label="Tile 级偏差热图" style="'+gridStyle+'">'+tiles+'</div>';
      const locate='<section class="precision-module precision-locate">';
      return '<div class="precision-dump" data-precision-symbol="'+esc(meta.symbol||entry.symbol||'Tensor')+'">'
        +(storyUI
          ? '<section class="precision-module precision-overview">'+summary+overview+'</section>'+locate
          : summary+locate+overview)
          +'<div class="precision-detail"><div class="precision-detail-head"><b>元素明细</b><span data-precision-coord>'+tileH+'×'+tileW+' · 选中 '+selCoord+'</span>'+pager+'</div>'
            +'<div class="precision-elements'+(winCols===1?' is-vector':'')+'" role="group" aria-label="当前 Tile 元素偏差热图" style="--el-cols:'+(end-start)+'">'+cells+'</div>'
            +(storyUI?scaleMarkup(s):'')+'</div>'
          +'<div class="precision-locate-foot">'
            +'<p class="precision-readout" data-precision-readout role="status" aria-live="polite">'+precisionText(pstate.selected,true)+'</p>'
            +'<div class="precision-foot-row">'+jump+(storyUI?'':scaleMarkup(s))+'</div>'
          +'</div>'
        +'</section>'
        +'<section class="precision-module precision-distribution">'
          +'<div class="precision-module-head"><h3>误差分布</h3>'+(storyUI?'<span class="precision-dist-summary">'+distSummary+'</span>':'')+'<span class="precision-hist-readout" data-hist-readout role="status" aria-live="polite"></span></div>'
          +(storyUI?'':'<div class="precision-dist-bar" role="img" aria-label="误差分布：极小 '+pct(s.tiny).toFixed(1)+'%，接近容差 '+pct(s.mid).toFixed(1)+'%，超容差 '+pct(s.over).toFixed(2)+'%">'+seg('is-tiny',s.tiny)+seg('is-mid',s.mid)+seg('is-over',s.over)+'</div>'
          +'<p class="precision-dist-summary">'+distSummary+'</p>')
          +'<div class="precision-hist-chart">'+histogram(s)+'</div>'
        +'</section>'
      +'</div>';
    }
    function selectPrecision(i){
      if(!pdata)return;pstate.selected=Math.max(0,Math.min(pdata.total-1,i));
      stage.querySelectorAll('[data-precision-el]').forEach(b=>b.classList.toggle('is-selected',Number(b.dataset.precisionEl)===pstate.selected));
      const out=stage.querySelector('[data-precision-readout]');if(out)out.innerHTML=precisionText(pstate.selected,true);
      const s=pdata,sel=pstate.selected,tileRow=Math.floor(pstate.tile/s.tileCols),tileCol=pstate.tile%s.tileCols;
      const tileH=Math.min(s.unitRows,s.rows-tileRow*s.unitRows),tileW=Math.min(s.unitCols,s.cols-tileCol*s.unitCols);
      const coord=[Math.floor(sel/s.cols)+s.origin[0],sel%s.cols+s.origin[1]];
      const coordEl=stage.querySelector('[data-precision-coord]');if(coordEl)coordEl.textContent=tileH+'×'+tileW+' · 选中 ['+coord.join(', ')+']';
      const jumpPos=s.fails.indexOf(sel),jumpCount=s.fails.length?(jumpPos>=0?(jumpPos+1)+' / '+s.fails.length:(storyUI?'通过':'– / '+s.fails.length)):'0 / 0';
      const countEl=stage.querySelector('[data-precision-count]');if(countEl)countEl.textContent=jumpCount;
    }
    function setSelection(i,rerender){
      if(!pdata)return;const s=pdata,tileRow=Math.floor(i/s.cols/s.unitRows),tileCol=Math.floor((i%s.cols)/s.unitCols);
      pstate.tile=tileRow*s.tileCols+tileCol;pstate.page=Math.floor(((i%s.cols)-tileCol*s.unitCols)/Math.min(16,s.unitCols));
      pstate.selected=i;
      if(!rerender){selectPrecision(i);return;}
      refresh();
      const el=stage.querySelector('[data-precision-el="'+i+'"]');if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest'});}
    }
    function reveal(c){if(!entry||!Array.isArray(c)||!c.length)return;const coord=c.map((n,i)=>Math.max(0,Math.min(entry.shape[i]-1,Math.trunc(Number(n))||0)));
      if(pdata&&pstate){const row=Math.max(0,Math.min(pdata.rows-1,coord[0])),col=Math.max(0,Math.min(pdata.cols-1,coord[1]));setSelection(row*pdata.cols+col,false);refresh();const el=stage.querySelector('[data-precision-el="'+pstate.selected+'"]');if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest'});}return;}
      state.fixed=[...coord];state.row=Math.floor(coord[state.rowAxis]/8)*8;state.col=state.colAxis<0?0:Math.floor(coord[state.colAxis]/8)*8;state.selected=[...coord];refresh();lockHover();const cell=stage.querySelector('[data-dump-cell="'+coord.join(',')+'"]');if(!cell)return;select(coord);cell.scrollIntoView({block:'nearest',inline:'nearest'});const out=stage.querySelector('[data-dump-readout]');if(out&&!out.hidden){const box=cell.getBoundingClientRect();placeReadout(out,box.left,box.bottom+8);}cell.focus({preventScroll:true});}
    function select(c){state.selected=[...c];const out=stage.querySelector('[data-dump-readout]');if(out){out.hidden=false;out.textContent=reading(c);}
      const count=storyUI&&stage.querySelector('[data-dump-count]');
      if(count){const fails=all.filter(bad),i=fails.findIndex(v=>v.join(',')===c.join(','));count.textContent=i<0?'通过':(i+1)+' / '+fails.length;}
      stage.querySelectorAll('[data-dump-cell]').forEach(b=>b.classList.toggle('is-selected',b.dataset.dumpCell===c.join(',')));}
    /* 重绘后光标下的新单元格会触发合成 pointerover，会覆盖刚定位的目标；锁到鼠标真正移动再恢复悬停预览。 */
    function lockHover(){hoverLock=true;hoverOrigin=pointer?{...pointer}:null;}
    function render(payload,extra=''){
      entry=payload.strides&&payload.origin?payload:normalize(payload);
      const key=(entry.key||entry.symbol||entry.source)+'/'+entry.shape.join('x');
      if(lastKey!==key){lastKey=key;state={mode:entry.golden?'delta':'actual',scope:'all',rowAxis:Math.max(0,entry.shape.length-2),colAxis:entry.shape.length>1?entry.shape.length-1:-1,row:0,col:0,fixed:entry.shape.map(()=>0),selected:entry.shape.map(()=>0)};pstate=null;}
      if(!entry.golden)state.mode='actual';
      if(entry.golden&&entry.precision){pdata=precisionSnapshot(entry);ensurePstate(key);if(storyUI)projectErrors(pdata);return precisionMarkup(extra);}
      pdata=null;
      all=[];const visit=(axis,c)=>{if(axis===entry.shape.length){all.push(c);return;}for(let n=0;n<entry.shape[axis];n++)visit(axis+1,[...c,n]);};visit(0,[]);
      const rows=entry.shape[state.rowAxis],cols=state.colAxis<0?1:entry.shape[state.colAxis];
      visible=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const at=[...state.fixed];at[state.rowAxis]=r;if(state.colAxis>=0)at[state.colAxis]=c;visible.push(at);}
      const bound=visible.reduce((m,c)=>Number.isFinite(val(c))?Math.max(m,Math.abs(val(c))):m,0),failures=all.filter(bad);
      const selectedFailure=failures.findIndex(c=>c.join(',')===state.selected.join(','));
      let grid='<table class="tensor-dump-grid" role="grid" aria-label="'+esc(entry.symbol||'Tensor')+' '+entry.shape.join(' × ')+'"><tbody>';
      for(let r=0;r<rows;r++){grid+='<tr>';for(let c=0;c<cols;c++){
        const at=[...state.fixed];at[state.rowAxis]=r;if(state.colAxis>=0)at[state.colAxis]=c;
        const v=val(at),t=bound&&Number.isFinite(v)?Math.abs(v)/bound:0;
        const color=storyUI?(Number.isFinite(v)?'color-mix(in srgb,'+(v<0?'var(--ss-task-sb0)':'var(--ss-task-cmp)')+' '+(t*100)+'%,#292929)':RED):!Number.isFinite(v)?'var(--danger,#ed4875)':v<0?'rgb('+(48+t*40)+','+(48+t*100)+','+(56+t*180)+')':'rgb('+(48+t*180)+','+(48+t*100)+','+(56-t*30)+')';
        grid+='<td><button role="gridcell" data-dump-cell="'+at.join(',')+'" class="'+(bad(at)?'is-error ':'')+(state.selected.join(',')===at.join(',')?'is-selected':'')+'" aria-label="'+esc(reading(at))+'" style="background-color:'+color+'"></button></td>';
      }grid+='</tr>';}grid+='</tbody></table>';
      if(storyUI){
        const tools=entry.golden ? `<div class="story-jumps">
          <button data-dump-jump="previous" aria-label="上一个异常" ${failures.length?'':'disabled'}>${global.PtoStoryGraph.icon('previous')}</button>
          <span data-dump-count>${selectedFailure>=0?(selectedFailure+1)+' / '+failures.length:'通过'}</span>
          <button data-dump-jump="next" aria-label="下一个异常" ${failures.length?'':'disabled'}>${global.PtoStoryGraph.icon('next')}</button>
          <button data-dump-jump="worst">定位最大绝对差</button></div>` : '';
        return `<div class="tensor-dump story-dump" style="--dump-cols:${cols};--dump-rows:${rows}">
          <p>${esc(entry.source||'来源未标明')}</p>
          <div class="story-scale">${entry.golden?'Δ 实测 − Golden':'实测值'} <span>−${TIGHT(bound)}</span><i></i><span>+${TIGHT(bound)}</span></div>
          <div class="tensor-dump-grid-scroll">${grid}</div>
          <output data-dump-readout>${esc(reading(state.selected))}</output>${tools}</div>`;
      }
      return '<div class="tensor-dump tensor-dump-shared tensor-dump-minimal" style="--dump-cols:'+cols+';--dump-rows:'+rows+'"><div class="tensor-dump-minimal-tools"><b>'+failures.length+' 个异常</b><span class="tensor-dump-position">'+(selectedFailure>=0?(selectedFailure+1)+' / '+failures.length:'')+'</span><button class="btn btn-ghost btn-sm" data-dump-jump="previous" aria-label="上一个异常" '+(failures.length?'':'disabled')+'>←</button><button class="btn btn-ghost btn-sm" data-dump-jump="next" aria-label="下一个异常" '+(failures.length?'':'disabled')+'>→</button><button class="btn btn-ghost btn-sm" data-dump-jump="worst" '+(entry.golden?'':'disabled')+'>定位最大误差</button></div><div class="tensor-dump-grid-scroll">'+grid+'</div><output class="tensor-value-readout" data-dump-readout hidden></output></div>';
    }
    stage.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!entry)return;
      if(pdata){
        const tile=b.closest('[data-precision-tile]');if(tile){const index=Number(tile.dataset.precisionTile),t=pdata.tiles[index],tr=Math.floor(index/pdata.tileCols),tc=index%pdata.tileCols,corner=tr*pdata.unitRows*pdata.cols+tc*pdata.unitCols,idx=t.fail?t.first:(t.worst>=0?t.worst:corner);pstate.tile=index;setSelection(idx,false);refresh();return;}
        const cell=b.closest('[data-precision-el]');if(cell){selectPrecision(Number(cell.dataset.precisionEl));return;}
        const page=b.closest('[data-precision-page]');if(page){pstate.page+=Number(page.dataset.precisionPage);refresh();return;}
        const jump=b.closest('[data-precision-jump]');if(jump){const kind=jump.dataset.precisionJump;if(kind==='worst'){if(pdata.worst>=0)setSelection(pdata.worst,true);}else if(pdata.failed){const cur=pdata.fails.indexOf(pstate.selected);let idx;if(kind==='previous')idx=pdata.fails[cur>0?cur-1:pdata.fails.length-1];else idx=pdata.fails[cur>=0?(cur+1)%pdata.fails.length:0];setSelection(idx,true);}return;}
        if(b.dataset.precisionMode){pstate.mode=b.dataset.precisionMode;refresh();return;}
      }
      if(b.dataset.dumpMode){state.mode=b.dataset.dumpMode;refresh();}
      if(b.dataset.dumpPage){const [axis,step]=b.dataset.dumpPage.split(':');const size=entry.shape[axis==='row'?state.rowAxis:state.colAxis];state[axis]=Math.max(0,Math.min(Math.floor((size-1)/8)*8,state[axis]+Number(step)*8));windowSelection();refresh();}
      if(b.dataset.dumpJump){const failed=all.filter(bad);let c;if(b.dataset.dumpJump==='worst')c=entry.golden?all.reduce((best,c)=>absError(c)>absError(best)?c:best,all[0]):failed[0];else if(b.dataset.dumpJump==='first')c=failed[0];else if(b.dataset.dumpJump==='previous'){const n=all.findIndex(c=>c.join(',')===state.selected.join(','));c=all.slice(0,n).reverse().find(bad)||failed.at(-1);}else{const n=all.findIndex(c=>c.join(',')===state.selected.join(','));c=all.slice(n+1).find(bad)||failed[0];}if(c)reveal(c);}
      if(b.hasAttribute('data-dump-trace'))onTrace?.(state.selected,entry);
    });
    stage.addEventListener('change',e=>{const t=e.target;if(!entry)return;
      if(t.hasAttribute('data-dump-scope'))state.scope=t.value;
      else if(t.dataset.dumpPageSelect){state[t.dataset.dumpPageSelect]=Number(t.value);windowSelection();}
      else if(t.dataset.dumpAxis){const other=t.dataset.dumpAxis==='rowAxis'?'colAxis':'rowAxis',prev=state[t.dataset.dumpAxis];state[t.dataset.dumpAxis]=Number(t.value);if(state[other]===Number(t.value))state[other]=prev;state.row=state.col=0;}
      else if(t.hasAttribute('data-dump-fixed')){const i=Number(t.dataset.dumpFixed);state.fixed[i]=Math.max(0,Math.min(entry.shape[i]-1,(Number(t.value)||0)-entry.origin[i]));state.selected=[...state.fixed];}
      else return;refresh();
    });
    function inspect(e){const t=e.target.closest('[data-dump-cell]');if(t&&entry)select(t.dataset.dumpCell.split(',').map(Number));}
    stage.addEventListener('pointermove',e=>{pointer={x:e.clientX,y:e.clientY};if(hoverLock){if(!hoverOrigin)hoverOrigin={...pointer};else if(Math.hypot(pointer.x-hoverOrigin.x,pointer.y-hoverOrigin.y)>4){hoverLock=false;hoverOrigin=null;}}const out=stage.querySelector('[data-dump-readout]');if(!out||out.hidden)return;placeReadout(out,e.clientX,e.clientY);});
    function histReading(bar){return bar?bar.dataset.histLo+' – '+bar.dataset.histHi+' ×tol · '+THOUSANDS(Number(bar.dataset.histCount))+' 个元素 · '+bar.dataset.histPct+'%':'';}
    function showHist(bar){const out=stage.querySelector('[data-hist-readout]');if(out)out.textContent=histReading(bar);}
    stage.addEventListener('pointerout',e=>{
      if(e.target.closest('[data-hist-i]')&&!e.relatedTarget?.closest?.('[data-hist-i]'))showHist(null);
      if(hoverLock)return;
      if(e.target.closest('[data-dump-cell]')&&!e.relatedTarget?.closest?.('[data-dump-cell]')){const out=stage.querySelector('[data-dump-readout]');if(out&&!storyUI)out.hidden=true;}
    });
    stage.addEventListener('pointerover',e=>{if(pdata){const bar=e.target.closest('[data-hist-i]');if(bar)showHist(bar);}if(!hoverLock)inspect(e);});
    stage.addEventListener('focusin',e=>{const el=e.target.closest('[data-precision-el]');if(el&&pdata){const i=Number(el.dataset.precisionEl);if(i!==pstate.selected)selectPrecision(i);}const bar=e.target.closest('[data-hist-i]');if(bar&&pdata)showHist(bar);inspect(e);});
    stage.addEventListener('focusout',e=>{if(e.target.closest('[data-hist-i]')&&!e.relatedTarget?.closest?.('[data-hist-i]'))showHist(null);});
    stage.addEventListener('click',inspect);
    stage.addEventListener('keydown',e=>{if(!e.target.closest('[data-dump-cell]')||!entry)return;let c=[...state.selected],handled=true;
      if(e.key==='ArrowDown')c[state.rowAxis]++;else if(e.key==='ArrowUp')c[state.rowAxis]--;else if(e.key==='ArrowRight'&&state.colAxis>=0)c[state.colAxis]++;else if(e.key==='ArrowLeft'&&state.colAxis>=0)c[state.colAxis]--;else if(e.key==='PageDown')c[state.rowAxis]+=8;else if(e.key==='PageUp')c[state.rowAxis]-=8;else if(e.key==='Home')c=entry.shape.map(()=>0);else if(e.key==='End')c=entry.shape.map(n=>n-1);else handled=false;
      if(!handled)return;e.preventDefault();c=c.map((n,i)=>Math.max(0,Math.min(entry.shape[i]-1,n)));reveal(c);stage.querySelector(`[data-dump-cell="${c.join(',')}"]`)?.focus({preventScroll:true});
    });
    return {render,reveal,getSelection:()=>state.selected};
  }
  global.PtoCsaTensorDump=Object.freeze({normalize,stats,controller});
  if(typeof module!=='undefined')module.exports=global.PtoCsaTensorDump;
})(typeof window!=='undefined'?window:globalThis);
