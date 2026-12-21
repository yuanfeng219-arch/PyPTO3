(() => {
  const panel=get('trace-workspace'), menu=get('profile-mode'), bars=get('layer-timing-bars');
  const root=document.createElement('div');
  root.id='prof'; panel.append(root);
  const heading=document.createElement('div');
  heading.className='p-head';
  get('trace-close').before(heading);
  const arrow=(action,tip,forward=false)=>`<button type="button" class="p-arrow" data-do="${action}" aria-label="${tip}">
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${forward?'M6 3.5 10.5 8 6 12.5':'M10 3.5 5.5 8 10 12.5'}"/></svg></button>`;
  const controls=document.createElement('nav'), detail=document.createElement('aside'), summary=document.createElement('div');
  controls.id='perf-controls';controls.setAttribute('aria-label','推理性能');
  detail.id='perf-detail';detail.setAttribute('aria-label','当前层设备任务');
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.id='perf-task-toggle';
  toggle.className='icon-button';
  toggle.dataset.liquidGlass='icon';
  toggle.hidden=detail.hidden=true;
  toggle.setAttribute('aria-controls',detail.id);
  toggle.setAttribute('aria-label','展开设备任务列表');
  toggle.setAttribute('aria-expanded','false');
  toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/></svg>';
  get('theme-mode').before(toggle);
  let tasksOpen=false;
  toggle.onclick=()=>{
    tasksOpen=!tasksOpen;
    renderCanvasTools();
    if(innerWidth<=750)fitFrontGraph();
  };
  summary.id='perf-summary';
  for(const node of [controls,detail,summary])node.className='perf-ui';
  heading.after(controls);document.body.append(detail);get('identity').append(summary);
  const traceButton=get('trace-mode');
  const PTO_TRACE=5;
  const scopes={all:'全采集',layer:'当前层',attention:'Attention',moe:'MoE'};
  const taskKinds={all:'全部',compute:'计算',comm:'通信',transfer:'搬运',sync:'同步',dispatch:'专家分发',combine:'结果汇聚',control:'执行控制',unknown:'未分类'};
  let scope='layer',taskKind='all';
  const matchesTask=i=>taskKind==='all'||purpose(event(i))===taskKind;
  let data,origData,anomalyData,loading,active=false,tab=0,win=0,filter=0,focus=-1,zoom=false,request=0;
  let datasetMode=new URLSearchParams(location.search).get('dataset')==='vllm'?'vllm':'anomaly',verifiedFindings=null;
  let rankTimingMode=false,rankChecked=false,triageOpen=false;
  let lastEventClickId=-1,lastEventClickTs=0;
  const ANOMALY_RANK_TIMES=[
    [4.35,3.84],[4.32,3.81],[4.38,3.86],[4.34,3.83],
    [4.36,3.85],[4.33,3.82],[4.37,3.86],[4.35,3.84],
    [4.34,3.83],[4.36,3.85],[4.33,3.82],[4.37,3.86],
    [4.35,3.84],[4.32,3.81],[4.38,3.86],[4.34,3.83]
  ];
  const ANOMALY_DOMAIN_ROWS=[
    ['Serving / 队列',0.18,0.18,'ok','请求长度与 KV 页一致'],
    ['Host 调度下发',0.24,0.24,'ok','Worker 派发对齐，无排队'],
    ['HCCL 跨卡通信',0.15,0.15,'ok','16 卡同步无单卡慢链路'],
    ['Device 执行窗 (CSA)',3.84,3.83,'hot','16 卡共性拉长 · 属算子/编译问题']
  ];
  const prevRankTimingSample=window.rankTimingSample;
  const prevLabelRankTiming=window.labelRankTiming;
  const prevAppendRankInvestigation=window.appendRankInvestigation;
  window.rankTimingSample=()=>rankTimingMode?ANOMALY_RANK_TIMES:prevRankTimingSample?.()||null;
  window.labelRankTiming=(group,id)=>{
    if(!rankTimingMode)return prevLabelRankTiming?.(group,id);
    const [total,csa]=ANOMALY_RANK_TIMES[id]||[4.35,3.84];
    const bounds=group.getBBox();
    const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height+14;
    const label=el('g',{'data-rank-timing':id,'data-anchor-x':x,'data-anchor-y':y,
      'data-full-label':`L36 ${total.toFixed(2)} ms`,'data-compact-label':`${total.toFixed(2)} ms`,
      transform:`translate(${x} ${y})`,'text-anchor':'middle','font-size':28,'font-weight':600,fill:'#171717'});
    label.append(
      el('rect',{x:-105,width:210,height:84,rx:12,fill:'#f36249'}),
      el('text',{y:34},`L36 ${total.toFixed(2)} ms`),
      el('text',{y:68},`CSA ${csa.toFixed(2)} ms`)
    );
    group.append(label);
    group.dataset.tooltip=`L36 · R${id} · 总耗时 ${total.toFixed(2)} ms · CSA ${csa.toFixed(2)} ms · 16 卡共性慢，点击进入域级定界`;
    group.setAttribute('aria-label',group.dataset.tooltip);
  };
  window.appendRankInvestigation=world=>{
    if(!rankTimingMode)return prevAppendRankInvestigation?.(world);
    const bounds=world.getBBox();
    const chart=el('g',{transform:`translate(${bounds.x+bounds.width+72} ${bounds.y})`,'data-rank-comparison':'rank',
      role:'group','aria-label':`L36 CSA · R${selectedRank} 与全卡均值宏观域级对比`});
    world.append(chart);
    const txt=(x,y,value,attrs={})=>chart.append(el('text',{x,y,fill:'var(--ink)','font-size':12,...attrs},value));
    const hot='#f36249',base='#999',scale=46;
    txt(0,15,`L36 CSA · 16 卡共性慢确认（R${selectedRank} vs 全卡均值）`,{'font-size':15,'font-weight':650});
    txt(0,38,'已排除单卡拖尾与通信不均 · 16 张卡 CSA 均在 3.81–3.86 ms 区间',{fill:'var(--muted)'});
    ['R'+selectedRank,'16卡均值','差值'].forEach((v,i)=>txt(332+i*60,64,v,{'text-anchor':'end',fill:i===0?hot:'var(--muted)'}));
    txt(126,64,'域级耗时（ms）',{fill:'var(--muted)'});
    ANOMALY_DOMAIN_ROWS.forEach(([label,r0,r1,status],i)=>{
      const top=82+i*32;
      txt(0,top+7,label);
      chart.append(
        el('rect',{x:126,y:top-5,width:Math.max(3,r0*scale),height:5,rx:2,fill:status==='hot'?hot:'#8fa8c8'}),
        el('rect',{x:126,y:top+2,width:Math.max(3,r1*scale),height:5,rx:2,fill:base})
      );
      const diff=r0-r1;
      [r0,r1,diff].forEach((v,j)=>txt(332+j*60,top+7,(j===2&&v>0?'+':'')+v.toFixed(2),{
        'text-anchor':'end',
        fill:j===0&&status==='hot'?hot:undefined
      }));
    });
    txt(0,222,'下一步：打开 Trace 泳道定位 CSA 算子并下钻 L2',{'font-size':13,'font-weight':600});
    txt(0,242,'已排除单卡与外部通信，进泳道图确认 CSA 异常后双击下钻 72 核查负载与 Pass。',{fill:'var(--muted)'});
    const triageBtn=el('g',{role:'button',tabindex:0,'aria-label':`查看 R${selectedRank} 原始 Trace 泳道定界`,transform:'translate(0 262)',style:'cursor:pointer'});
    triageBtn.append(
      el('rect',{width:236,height:30,rx:15,fill:'#f36249'}),
      el('text',{x:118,y:19,'text-anchor':'middle',fill:'#fff','font-size':12,'font-weight':600},`查看 R${selectedRank} Trace 泳道定界 →`)
    );
    const goTriage=e=>{e.stopPropagation();openTriageTimeline();};
    triageBtn.onclick=goTriage;
    triageBtn.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();goTriage(e);}};
    chart.append(triageBtn);
  };
  function syncRankTimingState(){
    const shouldEnable=Boolean((rankPrimary||rankSplit)&&active&&datasetMode==='anomaly');
    if(shouldEnable===rankTimingMode)return;
    rankTimingMode=shouldEnable;
    if(shouldEnable){rankChecked=true;rankDetail=false;rankOverviewCamera=null;}
    rankSceneKey='';
    requestAnimationFrame(()=>{renderKVMemory();updateViewportReadout();});
  }
  new MutationObserver(syncRankTimingState).observe(document.body,{attributes:true,attributeFilter:['class']});
  function openRankCompare(){
    triageOpen=false;
    rankTimingMode=true;rankChecked=true;
    rankDetail=false;rankOverviewCamera=null;
    selectedRank=0;
    if(rankPrimary||rankSplit){rankSceneKey='';renderKVMemory();}
    else toggleRankSplit();
    updateViewportReadout();
  }
  function openTriageTimeline(){
    triageOpen=true;
    tab=1;scope='layer';
    if(rankPrimary)setRankPrimary(false,false);
    refresh();
  }
  const ANOMALY_LAYER=36;
  const ANOMALY_TASK_MAP={
    cp_token_allgather_payload_wait:'8589934605|cp_token_allgather_payload_wait',
    qk_pv_aiv:'8589934645|qk_pv_aiv',
    qk_pv_aic:'8589934645|qk_pv_aic',
    csa_merge_pack_publish:'8589934647|csa_merge_pack_publish',
    csa_rope_interleave:'4294967307|csa_rope_interleave',
    indexer_score_leaf_wave_aic:'indexer_score_leaf_wave_aic'
  };
  function buildAnomalyData(base){
    if(!base||!base.windows?.length||!base.events?.length)return base;
    // Clone real profile-data.js events & preserve 100% of real streams and operators.
    // Pick the cleanest window (smallest max layer span, avoiding W0 L0 warmup) as baseline.
    const events=base.events.map(e=>e.slice());
    let bestWin=0,bestMax=Infinity;
    base.windows.forEach((w,wi)=>{
      let m=0;
      for(const ids of w.layers){
        const a=events[ids[0]],f=events[ids[5]];
        const sp=(f[0]+f[1])-a[0];
        if(sp>m)m=sp;
      }
      if(m<bestMax){bestMax=m;bestWin=wi;}
    });
    const layers=base.windows[bestWin].layers.map(ids=>ids.slice());
    const l36=layers[ANOMALY_LAYER];
    if(l36){
      const [aIdx,bIdx,,, ,fIdx]=l36;
      const origAttNs=(events[bIdx][0]+events[bIdx][1])-events[aIdx][0];
      const targetAttNs=3840000; // 3.840 ms (matches real rank0 CSA window)
      const deltaNs=Math.max(0,targetAttNs-origAttNs);
      // Locate the real SparseAttnSharedkv (CSA) operator inside L36 Attention on Stream 195
      let csaIdx=-1;
      for(let i=aIdx;i<=bIdx;i++){
        if(events[i][2]===195&&/SparseAttn/i.test(base.names[events[i][3]]||'')){csaIdx=i;break;}
      }
      if(csaIdx<0)csaIdx=Math.floor((aIdx+bIdx)/2);
      const cutTime=events[csaIdx][0]+events[csaIdx][1];
      // Stretch the real SparseAttnSharedkv op so L36 Attention reaches 3.84 ms
      events[csaIdx][1]+=deltaNs;
      // Shift all subsequent events after cutTime by deltaNs so timestamps remain monotonic
      for(let i=0;i<events.length;i++){
        if(i===csaIdx)continue;
        if(events[i][0]>=cutTime){
          events[i][0]+=deltaNs;
        }else if(events[i][0]+events[i][1]>cutTime){
          events[i][1]+=deltaNs;
        }
      }
      // Re-sort by start time and remap indices cleanly
      const order=events.map((e,idx)=>({e,idx})).sort((x,y)=>x.e[0]-y.e[0]||x.idx-y.idx);
      const oldToNew=new Int32Array(events.length);
      const sorted=new Array(events.length);
      for(let i=0;i<order.length;i++){
        sorted[i]=order[i].e;
        oldToNew[order[i].idx]=i;
      }
      return {
        names:base.names,
        types:base.types,
        events:sorted,
        comm:(base.comm||[]).map(i=>oldToNew[i]),
        requests:base.requests||[],
        windows:[{layers:layers.map(ids=>ids.map(i=>oldToNew[i]))}]
      };
    }
    return base;
  }
  function setDatasetMode(nextMode){
    if(!origData)return;
    datasetMode=nextMode==='anomaly'?'anomaly':'vllm';
    if(datasetMode==='anomaly'&&!anomalyData)anomalyData=buildAnomalyData(origData);
    data=datasetMode==='anomaly'?anomalyData:origData;
    win=0;focus=-1;zoom=false;filter=0;overviews.clear();
    prepare();
    refresh();
    syncRankTimingState();
  }
  const overviews=new Map();
  let visible=[];
  let last='',rows=[],comm=[],max=0,min=0;
  const heat=()=>active && (tab===0 || tab===1) && !!data;
  const ms=n=>(n/1e6).toFixed(3);
  const us=n=>(n/1000).toFixed(2);
  const pct=(n,d)=>100*n/d+'%';
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  const btn=(action,label,tip,on=false,style='',kind='')=>`<button ${kind?'data-kind="'+kind+'" ':''}type="button" data-do="${action}" ${label&&!label.includes("<")&&label!=="‹"&&label!=="›"?"":`aria-label="${esc(tip)}"`} data-tooltip="${esc(tip)}" aria-pressed="${on}" style="${style}">${label}</button>`;
  const name=e=>data.names[e[3]], type=e=>data.types[e[4]], end=e=>e[0]+e[1];
  const short=e=>name(e).replace(/_[0-9a-f]{16,}.*/,'').replace(/_(ND|normal|bf16|high_performance)_.*/,'');
  const color=n=>`hsl(${42-32*n} ${28+60*n}% ${62-4*n}%)`;
  const event=i=>data.events[i];
  const taskInfo=e=>name(e)+' · '+type(e)+' · '+us(e[1])+' µs · Stream '+e[2]+' · Task '+e[5]+' · 原始索引 '+e[6];
  const biggest=list=>list.reduce((a,b)=>event(a)[1]>=event(b)[1]?a:b);
  function load(){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='profile-data.js';
      script.onerror=()=>reject(Error('未找到 profile-data.js'));
      script.onload=async()=>{
        try {
          const bytes=Uint8Array.from(atob(window.atlasProfileGzip),c=>c.charCodeAt(0));
          const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
          const d=await new Response(stream).json();
          window.atlasProfileGzip=null;
          resolve(d);
        } catch(error){reject(error)}
      };
      document.body.append(script);
    });
  }
  function prepare(){
    rows=data.windows[win].layers.map(ids=>{
      const [a,b,c,d,e,f]=ids.map(event);
      return {ids,start:a[0],stop:end(f),span:end(f)-a[0],att:end(b)-a[0],moe:end(f)-c[0],d,e};
    });
    max=Math.max(...rows.map(r=>r.span)); min=Math.min(...rows.map(r=>r.span));
    comm=data.comm;
  }
  // A log scale keeps short layers legible when dispatch dominates the first layer.
  const intensity=span=>Math.log(span/min)/(Math.log(max/min)||1);
  // Keep the text readable as the viewBox changes. The label baseline is
  // perpendicular to the 2.5D stack; lift it when the previous bar is taller.
  const scene=get('scene');
  let layoutFrame=0;
  function scheduleLabels(){
    if(!layoutFrame&&heat()&&viewIndex===0)layoutFrame=requestAnimationFrame(layoutLabels);
  }
  function layoutLabels(){
    layoutFrame=0;
    if(!heat()||viewIndex!==0)return;
    const matrix=scene.getScreenCTM();
    const scale=matrix?.a;
    if(!scale)return;
    const headerBottom=document.querySelector('.compact-header').getBoundingClientRect().bottom;
    const pitch=layerStepX*scale;
    const size=Math.max(10,Math.min(16,pitch*.69));
    const stride=Math.max(1,Math.ceil((size+1)/pitch));
    const slow=rows.findIndex(r=>r.span===max);
    const priority=[selected,slow];
    const points=[];
    for(const [l,g] of Array.from(bars.children).entries()){
      const label=g.querySelector('.duration-value');
      if(!label)continue;
      const {x,y}=displayedPositions[l];
      const top=y-Number(label.dataset.height);
      const important=priority.includes(l);
      const show=important||(l%stride===0&&!priority.some(i=>Math.abs(i-l)<stride));
      label.setAttribute('visibility',show?'visible':'hidden');
      if(!show)g.querySelector('.duration-guide').setAttribute('visibility','hidden');
      const font=size+(l===selected?1:0);
      let lift=Math.max(8*scale,font*.9);
      for(let j=l-1;j>=0&&show;j--){
        const prev=points[j], dx=(x-prev.x)*scale;
        if(dx>font*4+10*scale)break;
        // Avoid intersecting a preceding column or another text baseline.
        const dy=(top-prev.top)*scale;
        lift=Math.max(lift,dy-(dx-9*scale)*1.732+font);
        if(prev.show)lift=Math.max(lift,dy+prev.lift+2*(font+1-dx*.866));
      }
      points.push({x,top,show,lift});
      if(!show)continue;
      label.setAttribute('font-size',font/scale);
      const guide=g.querySelector('.duration-guide');
      const anchor=(top+9)*scale+matrix.f;
      const compact=l===selected&&pitch<9;
      const text=l===selected?(compact?'L'+l+' ':'L'+l+' · ')+ms(rows[l].span)+(compact?'':' ms'):ms(rows[l].span);
      if(label.textContent!==text)label.textContent=text;
      // The lifted layer has room to its left when its label would cross the toolbar.
      const sideways=l===selected&&anchor>0&&anchor-lift-font*text.length*.55<headerBottom+6;
      const offset=sideways?Math.min(lift,anchor-headerBottom-font):lift;
      const base=top-y-offset/scale;
      label.setAttribute('transform','translate('+(sideways?-font/scale:0)+' '+base+') rotate('+(sideways?0:60)+')');
      guide.setAttribute('visibility',!sideways&&lift>font*1.4?'visible':'hidden');
      guide.setAttribute('y2',base+font*.6/scale);
    }
  }
  new ResizeObserver(scheduleLabels).observe(scene);
  new MutationObserver(scheduleLabels).observe(scene,{attributes:true,attributeFilter:['viewBox','data-view']});
  function syncAnomalyPlaneHighlight(){
    const on=heat()&&datasetMode==='anomaly';
    document.querySelectorAll('#planes .plane.is-anomaly-layer, .external-layer-number.is-anomaly-layer').forEach(n=>n.classList.remove('is-anomaly-layer'));
    if(!on)return;
    document.querySelector(`#planes .plane[data-layer="${ANOMALY_LAYER}"]`)?.classList.add('is-anomaly-layer');
    document.querySelector(`.external-layer-number[data-layer="${ANOMALY_LAYER}"]`)?.classList.add('is-anomaly-layer');
  }
  function drawHeat(){
    bars.replaceChildren();
    get('scene').classList.toggle('layer-timing-active',heat());
    syncAnomalyPlaneHighlight();
    if(!heat())return;
    rows.forEach((r,l)=>{
      const t=intensity(r.span), h=32+178*t, fill=color(t);
      const tip='L'+l+' · '+ms(r.span)+' ms · Attention '+ms(r.att)+' ms · MoE '+ms(r.moe)+' ms · 点击进入层内图';
    const isHotLayer=datasetMode==='anomaly'&&l===ANOMALY_LAYER;
      const g=el('g',{role:'button',tabindex:0,'aria-label':tip,'data-tooltip':tip,...(isHotLayer?{'class':'is-anomaly-bar'}:{})});
      const strip=el('g',{class:'timing-strip',transform:'translate(15 9)'});
      strip.append(el('rect',{x:-10,y:-h,width:20,height:h,fill,transform:'matrix(.866 .5 0 1 0 0)'}));
      strip.append(el('line',{class:'duration-guide',y1:-h,stroke:'var(--muted)','stroke-opacity':.45,'stroke-width':1,'vector-effect':'non-scaling-stroke',visibility:'hidden'}));
      strip.append(el('text',{class:'duration-value'+(l===selected?' current':'')+(t>=.8?' hot':''),
        'data-height':h,'text-anchor':'end','dominant-baseline':'central','font-weight':l===selected?650:450,
        'pointer-events':'none'},ms(r.span)));
      g.append(el('rect',{x:-8,y:-80-h,width:16,height:h,fill}),strip);
      if(l===selected||r.span===max&&Math.abs(l-selected)>6)
        g.append(el('text',{x:0,y:-h-96,fill:'var(--ink)','text-anchor':'middle','font-size':19},ms(r.span)+' ms'));
      const go=()=>{selectLayer(l);openArchitecture()};
      g.onclick=go;
      g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();go()}};
      bars.append(g);
    });
    positionLayerTimingBars();
  }
  function selectLayer(l){
    filter=0;focus=-1;zoom=false;last='';choose(l);
  }
  function localTasks(){
    const r=rows[selected], [a,b,c,,,f]=r.ids;
    const start=filter===2?c:a, stop=filter===1?b:f;
    const tasks=[];
    for(let i=start;i<=stop;i++)if(event(i)[2]===195)tasks.push(i);
    return tasks;
  }
  function renderCanvasTools(){
    const r=rows[selected], slow=rows.findIndex(x=>x.span===max);
    const view=heat();
    const previous=document.activeElement;
    const scroll=controls.scrollLeft;
    const isAnomaly=datasetMode==='anomaly';
    controls.innerHTML=`<b>${isAnomaly?'PTO':'vLLM'}</b><span hidden>${btn('back','‹','上一个执行窗口')}
      <select aria-label="执行窗口" data-tooltip="按 MODEL_EXECUTE 顺序选择窗口">${data.windows.map((_,i)=>'<option value="'+i+'" '+(win===i?'selected':'')+'>W'+(i+1)+' / '+data.windows.length+'</option>').join('')}</select>
      ${btn('forward','›','下一个执行窗口')}</span><i></i>
      <div class="p-scopes" role="group" aria-label="分析范围">
        ${Object.entries(scopes).map(([key,label])=>btn('scope:'+key,label,'查看 · '+label,tab===1&&scope===key)).join('')}
      </div>
      ${tab===1?`<i></i><label class="p-kind">任务
        <select aria-label="任务筛选" data-tooltip="只显示所选范围内匹配的设备任务">${Object.entries(taskKinds).map(([key,label])=>'<option value="'+key+'" '+(taskKind===key?'selected':'')+'>'+label+'</option>').join('')}</select></label>`:''}
      <i></i>${btn('tab:4','PTO · 请求与 Batch','查看独立采集的 PTO 请求记录',tab===4||tab===PTO_TRACE)}`;
    controls.scrollLeft=scroll;
    if(previous?.dataset.do)controls.querySelector('[data-do="'+previous.dataset.do+'"]')?.focus({preventScroll:true});
    summary.hidden=!view||viewIndex===1;
    if(viewIndex!==1)tasksOpen=false;
    toggle.hidden=!view||viewIndex!==1||tab!==0;
    detail.hidden=toggle.hidden||!tasksOpen;
    toggle.setAttribute('aria-expanded',String(!detail.hidden));
    toggle.setAttribute('aria-label',detail.hidden?'展开设备任务列表':'收起设备任务列表');
    if(!view){detail.replaceChildren();return;}
    const segments=`<div class="p-stack"><i style="width:${pct(r.att,r.span)}"></i><i style="width:${pct(r.moe,r.span)}"></i></div>`;
    const totalSpan=rows.reduce((s,x)=>s+x.span,0);
    const totalAtt=rows.reduce((s,x)=>s+x.att,0);
    const totalMoe=rows.reduce((s,x)=>s+x.moe,0);
    const totalSegments=`<div class="p-stack"><i style="width:${pct(totalAtt,totalSpan)}"></i><i style="width:${pct(totalMoe,totalSpan)}"></i></div>`;
    const anomalySummaryAction=isAnomaly
      ?`<button type="button" data-do="layer:${slow}" class="p-anomaly-box ${verifiedFindings?'is-done':''}" data-tooltip="点击进入 L${slow} 层内图拆解子层并排查单卡/多卡">${verifiedFindings
          ?`<div class="p-anom-head"><span class="p-anom-kicker"><i class="p-anom-dot"></i>已核实根因</span><svg class="p-anom-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg></div>
            <div class="p-anom-main"><span class="p-anom-layer">L${slow}<em>CSA</em></span><b class="p-anom-val">${ms(max)}<small>ms</small></b></div>
            <div class="p-anom-foot"><span>qk_pv 2.3× · P28–P30</span><span class="p-anom-cta">查看证据</span></div>`
          :`<div class="p-anom-head"><span class="p-anom-kicker"><i class="p-anom-dot"></i>异常尖峰</span><svg class="p-anom-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg></div>
            <div class="p-anom-main"><span class="p-anom-layer">L${slow}<em>CSA</em></span><b class="p-anom-val">${ms(max)}<small>ms</small></b></div>
            <div class="p-anom-meter" aria-hidden="true"><i class="p-anom-base"></i><i class="p-anom-peak"></i></div>
            <div class="p-anom-foot"><span>基准 ~0.9 ms</span><span class="p-anom-cta">进入排查</span></div>`}</button>`
      :btn('layer:'+slow,'最慢 L'+slow+' · '+ms(max)+' ms ↗','进入当前窗口耗时最长的层');
    summary.innerHTML=`<strong>${ms(totalSpan)} <small>ms</small></strong>${totalSegments}
      <div>整网层数 <span>${rows.length} 层</span></div><div>Attention <span>${ms(totalAtt)} ms</span></div><div>MoE <span>${ms(totalMoe)} ms</span></div>
      ${anomalySummaryAction}`;
    if(detail.hidden){detail.replaceChildren();return;}
    const order=localTasks().sort((a,b)=>event(b)[1]-event(a)[1]);
    const total=event(order[0])[1]||1;
    const moeTasks=filter===2?[...order].sort((a,b)=>a-b).filter(i=>i>=r.ids[3]&&i<=r.ids[4]&&/^(MoeDistribute|GroupedMatmul)/.test(name(event(i)))):[];
    const anomalyDetailCard=(isAnomaly&&selected===ANOMALY_LAYER)?`<div class="p-handoff-card ${verifiedFindings?'is-done':''}">
        <div class="p-handoff-title"><b>${verifiedFindings?'✓ 已在 L2 核实根因':rankChecked?'Step 4 · 泳道定界后双击 CSA 下钻 L2':'Step 2 · 锁定 CSA 子层，排查单卡 vs 多卡'}</b><span>${verifiedFindings?'计算 & Pass 闭环':rankChecked?'16 卡共性慢':'CSA 3.84 ms'}</span></div>
        <p>${verifiedFindings
          ?'已在 Device Perf Lane 核实：qk_pv 块负载不均 (2.3×) 与 csa_merge_pack_publish P28–P30 流水退化是全卡共性瓶颈。'
          :rankChecked
            ?'已确认 16 卡共性慢（排除单卡拖尾与通信链路）；打开 Trace 泳道定界并双击红色 SparseAttnSharedkv 下钻 L2 查核级负载均衡与 Pass。'
            :'当前在层内图已锁定异常位于 CSA 子层，MoE 正常；先对比多 Rank 耗时确认是单卡问题还是全卡共性问题。'}</p>
        <div class="p-handoff-actions">
          ${verifiedFindings
            ?`${btn('triage:0','回看 L3 Trace 泳道','打开 L36 原始 Trace 泳道')}${btn('perflane:8589934645|qk_pv_aiv','再次下钻 L2 设备泳道 ↗','进入 Device Perf Lane 查看 72 核与 Pass 证据')}`
            :rankChecked
              ?`${btn('triage:0','打开 L3 Trace 泳道定界 →','打开 L36 原始 Trace 泳道，双击 CSA 算子下钻 L2')}${btn('rankcompare:0','回看 16 Rank 视图','返回 16 Rank 耗时对比')}`
              :btn('rankcompare:0','查看多 Rank 耗时（单卡 vs 多卡）→','打开 16 Rank 同屏对比，判断单卡慢还是全卡慢')}
        </div>
      </div>`:'';
    detail.innerHTML=`<div class="p-line"><b>L${selected} · ${kinds[ratios[selected]]}</b><span class="p-right">${ms(r.span)} ms</span></div>
      ${segments}<div class="perf-parts">${btn('part:0','全部','当前层所有设备任务',!filter)}
      ${btn('part:1','Attention '+ms(r.att),'第一对 HcPre 至 HcPost · ms',filter===1)}
      ${btn('part:2','MoE '+ms(r.moe),'第二对 HcPre 至 HcPost · ms',filter===2)}</div>
      ${anomalyDetailCard}
      <p>Stream 195 · 按 HcPre / HcPost 顺序推导层号与分段，区间包含等待。</p>
      ${moeTasks.length?`<div class="perf-kernels">${moeTasks.map(i=>{
        const e=event(i),label=i===r.ids[3]?'Dispatch':i===r.ids[4]?'Combine':short(e);
        return btn('task:'+i,'<span>'+esc(label)+'</span>'+us(e[1])+' µs',taskInfo(e));
      }).join('')}</div>`:''}
      <div class="p-line"><b>设备任务 · ${order.length}</b><span class="p-right">时长 ↓　µs</span></div>
      <div class="p-list">${order.map(i=>{
        const e=event(i);
        return btn('task:'+i,`<span>${esc(short(e))}</span><i style="width:${pct(e[1],total)}"></i><strong>${us(e[1])}</strong>`,taskInfo(e)+' · 定位 Stream');
      }).join('')}</div>`;
    if(previous?.dataset.do)detail.querySelector('[data-do="'+previous.dataset.do+'"]')?.focus({preventScroll:true});
  }
  const computeTask=e=>['AI_CORE','AI_VECTOR_CORE','MIX_AIC','MIX_AIV'].includes(type(e));
  // Input is time ordered. A parallel label requires overlapping compute on
  // distinct streams inside the visible interval, not merely concurrent waits.
  function parallelStreams(indices,start,stop){
    const until=new Map(), parallel=new Set();
    for(const i of indices){
      const e=event(i), left=Math.max(start,e[0]), right=Math.min(stop,end(e));
      if(right<=left||!computeTask(e))continue;
      for(const [stream,time] of until){
        if(stream!==e[2]&&time>left){parallel.add(stream);parallel.add(e[2])}
      }
      until.set(e[2],Math.max(right,until.get(e[2])||0));
    }
    return parallel;
  }
  function streamLabel(ids,parallel,full=false){
    const stream=event(ids[0])[2], primary=event(rows[0].ids[0])[2];
    const counts=new Map(), types=new Set();
    let compute=0;
    for(const i of ids){
      const e=event(i), key=short(e);
      types.add(type(e));
      counts.set(key,(counts.get(key)||0)+1);
      if(computeTask(e))compute++;
    }
    const waits=[...types].filter(t=>t.endsWith('_WAIT'));
    let role,reason;
    if(compute&&stream===primary){
      role='主计算';reason='该流承载划分模型层的 HcPre / HcPost，区间内有 '+compute+' 个计算任务';
    }else if(compute&&parallel.has(stream)){
      role='并行计算';reason='有 '+compute+' 个计算任务，部分执行时间与其他流的计算任务重叠';
    }else if(compute){
      role='计算';reason='有 '+compute+' 个计算任务，未观察到跨流计算重叠';
    }else if(types.has('COMMUNICATION')){
      role='集合通信';reason='包含 HCCL 通信任务';
    }else if([...types].some(t=>t.includes('DMA'))){
      role='数据搬运';reason='包含 DMA 传输任务';
    }else if(waits.length===1&&types.size===1){
      role={NOTIFY_WAIT:'通知等待',EVENT_WAIT:'事件等待',CAPTURE_WAIT:'捕获等待'}[waits[0]]||'等待';
      reason='仅观察到 '+waits[0];
    }else if([...types].every(t=>t.startsWith('PROFILING_'))){
      role='采集控制';reason='记录性能采集的启停';
    }else if([...types].every(t=>/WAIT|RECORD|WRITE/.test(t))){
      role='同步控制';reason='仅观察到同步或写值任务';
    }else{
      role='其他任务';reason='无法从当前任务确定单一角色';
    }
    const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,n])=>k+' × '+n).join('、');
    const tip='Stream '+stream+' · '+role+'（'+(full?'全采集':'当前时间窗')+'推断）。'+reason+'。共 '+ids.length+' 个任务，'+(counts.size>5?'前 5 类为 ':'包括 ')+top;
    return '<span class="p-stream-label" tabindex="0" data-tooltip="'+esc(tip)+'"><b>'+role+'</b><span>Stream '+stream+'</span></span>';
  }
  function streamOverview(){
    if(!overviews.has(taskKind)){
      const byStream=new Map(), ids=[];
      const span=data.events.reduce((n,e)=>Math.max(n,end(e)),0);
      data.events.forEach((e,i)=>{
        if(!matchesTask(i))return;
        ids.push(i);
        if(!byStream.has(e[2]))byStream.set(e[2],Array.from({length:100},()=>[]));
        byStream.get(e[2])[Math.min(99,Math.floor(e[0]/span*100))].push(i);
      });
      const parallel=parallelStreams(ids,0,span);
      const buckets=[...byStream].sort(([a],[b])=>a-b).map(([,bins])=>[streamLabel(bins.flat(),parallel,true),bins]);
      overviews.set(taskKind,{buckets,span,count:ids.length});
    }
    const {buckets,span,count}=overviews.get(taskKind);
    if(!count)return emptyTasks();
    const current=event(focus);
    return `<div class="p-trace-bar">
      <div class="p-scope" tabindex="0" data-tooltip="按任务起点分为 100 个时间段，颜色越亮表示启动次数越多。点击查看该段最长任务。"><b>${buckets.length} 条 Stream · ${count.toLocaleString()} 个任务</b></div>
      ${current?`<div class="p-selected-task" tabindex="0" data-tooltip="${esc(taskInfo(current))}"><b>${esc(short(current))}</b><span>${us(current[1])} µs</span><span>Stream ${current[2]}</span></div>`:'<span>颜色越亮，任务越多。点击查看区间内最长任务</span>'}
      </div>
      <div class="p-axis"><span>相对时间</span><div>${[0,.25,.5,.75,1].map(t=>'<small>'+ms(span*t)+' ms</small>').join('')}</div></div>
      ${buckets.map(([label,bins])=>`<div class="p-lane">${label}<div>${bins.map((bin,i)=>{
        if(!bin.length)return '';
        const id=biggest(bin);
        return btn('event:'+id,'',ms(i*span/100)+' ms · '+bin.length+' 次 · '+taskInfo(event(id)),id===focus,
          'width:1%;left:'+i+'%;background:'+(purposes[taskKind]?.[1]||'#79a6d9')+';opacity:'+(id===focus?1:Math.min(1,.25+Math.log10(bin.length)*.22)));
      }).join('')}</div></div>`).join('')}`;
  }
  function emptyTasks(){
    const communication=taskKind==='comm'&&scope!=='all';
    const range=scope==='all'?'全采集':'W'+(win+1)+' / L'+selected+' · '+scopes[scope];
    return `<div class="p-empty"><b>${range} · 未记录${taskKinds[taskKind]}任务</b>
      ${communication?`<span>本次采集的 ${comm.length} 条 HCCL 记录都早于 W1，无法归到当前层。</span>${btn('scope:all','查看全采集通信','保留通信筛选，查看 HCCL 记录')}`:''}
      ${btn('clear','显示全部任务','取消任务筛选，保持当前范围')}</div>`;
  }
  function showScope(next, target=-1, reset=false){
    pausePlayback();
    tab=1;scope=next;focus=target;zoom=target>=0;
    if(reset)taskKind='all';
    refresh();
  }
  function annotate(svg){
    svg.querySelectorAll('[data-prof-label],[data-prof-hot-badge],[data-prof-rank-tag]').forEach(node=>node.remove());
    if(get('scene')?.classList.contains('precision-active'))return;
    if(!heat()||!rows[selected])return;
    const r=rows[selected], [pre,post,ffnpre,,,ffnpost]=r.ids.map(event);
    if(datasetMode==='anomaly'&&selected===ANOMALY_LAYER){
      // Keep L3 granularity at CSA sublayer level (do not expose L2 kernels like qk_pv here)
      const node=svg.querySelector('[data-node-id="attention"]');
      if(node){
        const surface=node.querySelector('[data-op-surface="capsule"]')||node.querySelector(':scope > rect');
        if(surface){
          surface.style.fill='#f36249';
          if(node.getAttribute('aria-expanded')==='true')surface.style.fillOpacity='0.18';
          const icon=node.querySelector('[data-op-surface="badge"]');
          if(icon)icon.style.fill='#d3d3d3';
          node.style.setProperty('--op-glyph-ink','#171717');
          node.dataset.tooltip=[node.dataset.tooltip,'CSA 子层异常 · '+ms(r.att)+' ms (占本层 '+Math.round(r.att/r.span*100)+'%)'].filter(Boolean).join(' · ');
          const width=Number(surface.getAttribute('width'))||200;
          const badge=el('g',{transform:`translate(${width-64} -9)`,'pointer-events':'none','data-prof-hot-badge':''});
          badge.append(
            el('rect',{width:64,height:15,rx:7.5,fill:'#262626'}),
            el('text',{x:32,y:10.5,'text-anchor':'middle',fill:'#fff','font-size':10},'CSA '+ms(r.att)+' ms')
          );
          surface.parentNode.append(badge);
          const tag=el('g',{role:'button',tabindex:0,'data-prof-rank-tag':'',transform:`translate(${width+14} 24)`,
            'aria-label':'查看多 Rank 耗时对比','data-tooltip':'排查单卡问题还是多卡共性问题（对比 R0–R15）',style:'cursor:pointer'});
          tag.append(
            el('rect',{width:104,height:22,rx:11,fill:'#ff9800'}),
            el('circle',{cx:12,cy:11,r:7,fill:'#171717'}),
            el('text',{x:12,y:15,'text-anchor':'middle',fill:'#ff9800','font-size':12},'i'),
            el('text',{x:24,y:15,fill:'#171717','font-size':12,'font-weight':650},'多 Rank 排查 ↗')
          );
          const open=ev=>{ev.preventDefault();ev.stopPropagation();openRankCompare();};
          tag.onclick=open;
          tag.onkeydown=ev=>{if(['Enter',' '].includes(ev.key))open(ev);};
          tag.style.pointerEvents='all';
          tag.onpointerdown=ev=>{if(typeof suppressFrontClick!=='undefined')suppressFrontClick=false;ev.stopPropagation();};
          const transforms=[];
          for(let p=surface.parentNode;p&&p!==svg;p=p.parentNode){
            if(p.hasAttribute?.('transform'))transforms.unshift(p.getAttribute('transform'));
          }
          const anchor=el('g',{transform:transforms.join(' '),'data-prof-rank-tag':''});
          anchor.append(tag);
          svg.append(anchor);
        }
      }
    }
    const marks=[['attention',r.att],['moe',r.moe],['pre',pre[1]],['post',post[1]],
      ['ffnpre',ffnpre[1]],['ffnpost',ffnpost[1]]];
    for(const [id,duration] of marks){
      const glyph=svg.querySelector('[data-node-id="'+id+'"] [data-kind="op"]');
      if(!glyph)continue;
      const box=glyph.getBBox();
      const section=id==='attention'||id==='moe';
      const label=section?ms(duration)+' ms · '+Math.round(duration/r.span*100)+'%':us(duration)+' µs';
      const group=el('g',{'data-prof-label':id,transform:'translate('+(box.x+box.width+12)+' '+(box.y+box.height/2)+')','pointer-events':'none'});
      group.append(el('circle',{cx:6,cy:0,r:5,fill:color(duration/r.span)}),
        el('text',{x:18,y:6,'font-size':19,fill:section?'var(--ink)':'var(--muted)'},label));
      const marker={pre:0,post:1,ffnpre:2,ffnpost:5}[id];
      const target=r.ids[marker];
      const tip=section?label+' · 定位对应 Stream 区间':taskInfo(event(target))+' · 定位 Stream';
      group.setAttribute('pointer-events','all');
      group.setAttribute('role','button');
      group.setAttribute('tabindex','0');
      group.setAttribute('aria-label',tip);
      group.style.cursor='pointer';
      const inspect=e=>{
        e.stopPropagation();
        filter=['pre','post','attention'].includes(id)?1:2;
        showScope(filter===1?'attention':'moe',section?-1:target,!section);
      };
      group.onclick=inspect;
      group.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();inspect(e)}};
      glyph.append(group);
    }
  }
  get('front-graph').addEventListener('click',e=>{
    if(!heat()||e.target.closest('[data-prof-label],[data-prof-rank-tag]'))return;
    const id=e.target.closest('[data-node-id]')?.dataset.nodeId;
    if(['attention','pre','post','norm'].includes(id))filter=1;
    else if(['moe','ffnpre','ffnpost','ffnnorm','routed','router','shared','expert-sum'].includes(id))filter=2;
    else return;
    showScope(filter===1?'attention':'moe');
  },true);

  // Union concurrent compute intervals so simultaneous streams never double-count time.
  function overlap(list,r){
    let sum=0;
    for(const phase of [r.d,r.e]){
      let cursor=phase[0];
      for(const i of list){
        const e=event(i);
        if(e[0]>=end(phase))break;
        if(e[2]===195||!computeTask(e))continue;
        const right=Math.min(end(e),end(phase));
        sum+=Math.max(0,right-Math.max(cursor,e[0]));
        cursor=Math.max(cursor,right);
      }
    }
    return sum;
  }
  // Color by task purpose. Keep the original profiler task type in the inspector.
  const purposes={
    compute:['算子计算','#79a6d9','矩阵乘、向量运算等计算任务，包含 AIC、AIV 和混合计算'],
    dispatch:['专家分发','#e9a555','Dispatch · 将数据分发给选中的专家'],
    combine:['结果汇聚','#b6a0dd','Combine · 汇聚专家的输出'],
    transfer:['数据搬运','#95ba89','DMA、内存复制与 TensorMove'],
    sync:['等待与同步','var(--sync-tone)','等待或记录事件、通知及同步信号'],
    comm:['集合通信','#67c5c2','HCCL AllGather 和 AllToAllV'],
    control:['执行控制','#d4bca0','模型执行与性能采集控制'],
    unknown:['未分类','#c6c6c6','当前记录不足以判断任务用途']
  };
  function purpose(e){
    const task=type(e), kernel=name(e);
    if(task==='COMMUNICATION')return 'comm';
    if(kernel.startsWith('MoeDistributeDispatch'))return 'dispatch';
    if(kernel.startsWith('MoeDistributeCombine'))return 'combine';
    if(task.includes('DMA')||/MEMCPY|TensorMove/.test(kernel))return 'transfer';
    if(/_WAIT$|_RECORD$|^MEM_WRITE_VALUE$/.test(task))return 'sync';
    if(computeTask(e))return 'compute';
    if(/^(MODEL_EXECUTE|PROFILING_)/.test(task))return 'control';
    return 'unknown';
  }
  function legend(items){
    const totals=new Map();
    for(const [,ids] of items)for(const id of ids){
      const key=purpose(event(id));
      totals.set(key,(totals.get(key)||0)+1);
    }
    return `<div class="p-legend" role="group" aria-label="按任务用途着色">
      <span>任务用途</span>${Object.entries(purposes).filter(([key])=>totals.has(key)).map(([key,[label,tone,help]])=>
        `<button type="button" data-purpose="${key}" aria-pressed="false" data-tooltip="${help} · 点击突出显示或取消"><i style="background:${tone}"></i>${label}<small>${totals.get(key)} 个</small></button>`
      ).join('')}</div>`;
  }
  function highlightPurpose(){
    const group=root.querySelector('.p-legend');
    if(!group)return;
    const key=group.querySelector('button:hover,button:focus-visible')?.dataset.purpose||
      group.querySelector('[aria-pressed=true]')?.dataset.purpose;
    root.querySelectorAll('.p-lane button[data-kind]').forEach(bar=>{
      bar.classList.toggle('p-muted',!!key&&bar.dataset.kind!==key);
    });
  }
  for(const trigger of ['mouseover','mouseout','focusin','focusout','click']){
    root.addEventListener(trigger,e=>{
      const item=e.target.closest('.p-legend button');
      if(!item)return;
      if(trigger==='click'){
        const pressed=item.getAttribute('aria-pressed')==='true';
        item.parentNode.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===item&&!pressed)));
      }
      requestAnimationFrame(highlightPurpose);
    },true);
  }
  function timeline(){
    const isComm=scope==='all'&&taskKind==='comm', isMoe=scope==='moe', r=rows[selected];
    let start=isComm?event(comm[0])[0]:isMoe?event(r.ids[2])[0]:r.start;
    let stop=isComm?Math.max(...comm.map(i=>end(event(i)))):scope==='attention'?end(event(r.ids[1])):r.stop;
    const list=[];
    if(scope==='all'&&!isComm)return streamOverview();
    if(isComm)list.push(...comm);
    else {
      // Include tasks on other streams crossing either edge, without assigning them to the layer.
      for(let i=0;i<data.events.length;i++){
        const e=event(i);
        if(e[0]>=stop)break;
        if(end(e)>start)list.push(i);
      }
    }
    visible=list.filter(matchesTask);
    if(!visible.length){focus=-1;zoom=false;return emptyTasks();}
    if(!visible.includes(focus)){
      zoom=false;
      const main=visible.filter(i=>event(i)[2]===event(r.ids[0])[2]);
      focus=isMoe&&visible.includes(r.ids[3])?r.ids[3]:biggest(main.length?main:visible);
    }
    const current=event(focus);
    if(zoom){
      const margin=Math.max(2000,current[1]*.45);
      start=Math.max(start,current[0]-margin);stop=Math.min(stop,end(current)+margin);
    }
    const span=stop-start;
    const lanes=new Map();
    for(const i of visible){
      const e=event(i);
      if(end(e)<=start||e[0]>=stop)continue;
      const key='Stream '+e[2];
      if(!lanes.has(key))lanes.set(key,[]);
      lanes.get(key).push(i);
    }
    const parallel=parallelStreams(visible,start,stop);
    const items=[...lanes].sort(([a],[b])=>b.localeCompare(a,undefined,{numeric:true}));
    const overlapText=isMoe?'Dispatch / Combine 与其他流 AI Core、Vector、MIX 计算区间的交集共 '+us(overlap(list,r))+' µs，重叠区间已去重。':'';
    const label=isComm?'HCCL · '+comm.length+' 次':('W'+(win+1)+' / L'+selected+' · '+scopes[scope]);
    const info=isComm?'AllToAllV × 258 · AllGather × 86 · 早于 W1，未提供有效跨 Rank 链路':
      isMoe?'Dispatch '+us(r.d[1])+' µs · Combine '+us(r.e[1])+' µs · 两者间隔 '+us(r.e[0]-end(r.d))+' µs':
      scope==='attention'?'第一对 HcPre 到 HcPost 的区间，包含其他流的并发任务，不能据此确定算子归属':'按时间交集显示 · 并发任务不代表同层归属';
    const isDeckP25=new URLSearchParams(location.search).get('deckEmbed')==='p25';
    const isAnomalyCsa=e=>datasetMode==='anomaly'&&selected===ANOMALY_LAYER&&e[2]===195&&/SparseAttn/i.test(name(e));
    const draw=i=>{
      const e=event(i), left=Math.max(e[0],start),width=Math.max(0,Math.min(end(e),stop)-left);
      const hot=isAnomalyCsa(e), kind=purpose(e), tone=hot?'#f36249':purposes[kind][1];
      const text=hot?esc(short(e))+' · CSA 异常 ('+ms(e[1])+' ms)':(width/span>.07?esc(short(e)):'');
      const hotHint=isDeckP25?' · L36 CSA 异常算子 · 点击下钻 P26 L2 设备泳道':' · L36 CSA 异常算子 · 双击下钻 L2 设备泳道';
      return btn('event:'+i,text,taskInfo(e)+(hot?hotHint:' · 双击下钻 L2 设备泳道'),focus===i,
        'left:'+pct(left-start,span)+';width:'+pct(width,span)+';background:'+tone+(hot?';color:#fff;font-weight:600;cursor:pointer':''),kind);
    };
    const note=info+'。'+overlapText+(isComm?'按 Stream、Task 和时间戳匹配 HCCL 记录。':'')+'时间相对 vLLM 首个设备任务，任务时长显示完整记录。';
    const [purposeName,baseTone]=purposes[purpose(current)];
    const tone=isAnomalyCsa(current)?'#f36249':baseTone;
    const taskTip=purposeName+' · '+name(current)+(name(current)===type(current)?'':' · '+type(current))+
      ' · 起点 '+ms(current[0])+' ms · 时长 '+us(current[1])+' µs · Stream '+current[2]+' · Task '+current[5]+' · 原始索引 '+current[6];
    const duration=current[1]>=1e6?ms(current[1])+' ms':us(current[1])+' µs';
    return `<div class="p-trace-bar">
      <div class="p-scope" tabindex="0" data-tooltip="${esc(note)}">
        <b>${label}</b><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 7v5M8 4v1.5"/></svg>
      </div>
      <div class="p-selected-task" tabindex="0" data-tooltip="${esc(taskTip)}">
        <i style="background:${tone}"></i><b>${esc(short(current))}</b>
        <span>${duration}</span><span>Stream ${current[2]}</span>
      </div>
      <div class="p-right">
      ${isMoe&&taskKind==='all'?[3,4].map((k,i)=>btn('event:'+r.ids[k],i?'Combine':'Dispatch','定位对应设备任务',focus===r.ids[k])).join(''):''}
      ${arrow('prev','上一个任务')}${arrow('next','下一个任务',true)}${btn('zoom',zoom?'完整区间':'放大任务','切换任务时间窗',zoom)}</div></div>

      <div class="p-axis"><span>相对时间</span><div>${[0,.25,.5,.75,1].map(t=>'<small>'+ms(start+span*t)+' ms</small>').join('')}</div></div>
      ${items.map(([label,ids])=>`<div class="p-lane">${streamLabel(ids,parallel)}<div>${ids.map(draw).join('')}</div></div>`).join('')}
      ${legend(items)}
      ${isComm?'<p>AllToAllV × 258 · AllGather × 86　显示全部 HCCL 记录所在区间，早于 W1，无法归到模型层。</p>':''}`;
  }
  function batches(){
    const steps=dsProfile.steps, s=steps[requestIndex], batch=t=>t.args.actual_batch??t.requestIds.length;
    const total=Math.max(...data.requests.map(r=>r[1]));
    const [q,endTime]=data.requests[request];
    const t=s?s.startUs:total;
    const status=(a,b)=>t<a?'尚未入队':t>=b?'已结束':'请求中';
    const members=s?.requestIds;
    return `<div class="p-split"><div><div class="p-line"><b>${dsRequestSteps[requestIndex].label}</b>
      <span>${s?'Batch '+batch(s)+' · L3 Dispatch '+(s.durationUs/1000).toFixed(2)+' ms':'采集结束'}</span>
      ${btn('trace','Traceview ↗','查看当前阶段的原始 PTO 泳道')}</div>
      <div class="p-map p-batch">${steps.map((step,i)=>btn('stage:'+i,`<i style="height:${pct(batch(step),16)};background:${step.phase==='prefill'?'#aa98cd':'#79a6d9'}">${batch(step)}</i><small>${dsRequestSteps[i].label}</small>`,
        dsRequestSteps[i].status,requestIndex===i)).join('')}</div>
      <p>紫 · Prefill　蓝 · Decode　柱高表示实际 Batch。底部播放同步 PTO 调用阶段。</p>
      <div class="p-line"><b>R${request+1}</b><span>入队 ${(q/1e6).toFixed(3)} s · 结束 ${(endTime/1e6).toFixed(3)} s · ${status(q,endTime)}</span></div>
      <p>Prompt ${dsProfile.requests[request].promptLength} tokens · ${members?(members.includes(dsProfile.requests[request].id)?'参与此批次':'未参与此批次'):s?'此 Decode 未记录完整请求成员':'全部请求已结束'}。生命周期覆盖不代表参与该批次。</p></div>
      <div class="p-requests"><div class="p-line"><b>16 个请求 · 入队至结束</b><span>0 — ${(total/1e6).toFixed(2)} s</span></div>
      ${data.requests.map(([a,b],i)=>btn('request:'+i,`<span>R${i+1}</span><div><i style="left:${pct(a,total)};width:${pct(b-a,total)}"></i><em style="left:${pct(t,total)}"></em></div><small>${status(a,b)}</small>`,
        'R'+(i+1)+' · '+((b-a)/1e6).toFixed(3)+' s · '+dsProfile.requests[i].finishReason,request===i)).join('')}</div></div>`;
  }
  function sync(){
    if(!active||!data)return;
    const key=[tab,scope,taskKind,win,viewIndex,triageOpen,tab===4?requestIndex:selected].join('/');
    if(last===key)return;
    last=key;
    const wasHidden=panel.hidden;
    if(tab!==PTO_TRACE&&!panel.classList.contains('profiling'))traceView?.pause();
    panel.hidden=tab===0;
    panel.classList.toggle('profiling',tab!==PTO_TRACE);
    if(!tab||tab===PTO_TRACE)heading.replaceChildren();
    traceButton.setAttribute('aria-expanded',String(tab===1||tab===PTO_TRACE));
    get('trace-title').textContent=tab===PTO_TRACE?'Traceview':'推理性能';
    drawHeat();
    renderCanvasTools();
    if(wasHidden!==panel.hidden&&viewIndex===1)requestAnimationFrame(()=>{if(active&&viewIndex===1)fitFrontGraph()});
    annotate(get("front-graph"));
    if(tab===PTO_TRACE){
      root.replaceChildren();
      mountTraceView(INFERENCE_TRACE_DATA);
      return;
    }
    if(tab===0){root.replaceChildren();return}
    const scroll=root.querySelector('.p-body')?.scrollTop||0;
    const focused=panel.contains(document.activeElement)?document.activeElement.dataset.do:null;
    heading.innerHTML=`<b>Traceview</b>
      ${heat()&&scope!=='all'?`<div class="p-right">${arrow('left','上一层')}<b>L${selected}</b>${arrow('right','下一层',true)}</div>`:''}`;
    root.innerHTML=`<div class="p-body">${tab===4?batches():timeline()}</div>`;
    if(focused?.startsWith('request:')||focused?.startsWith('event:'))root.querySelector('.p-body').scrollTop=scroll;
    if(focused)panel.querySelector('[data-do="'+focused+'"]')?.focus({preventScroll:true});
  }
  function refresh(){last='';sync()}
  function changeWin(i){
    const n=data?.windows?.length||1;
    win=(i+n)%n;focus=-1;zoom=false;prepare();refresh();
  }
  controls.onchange=e=>{
    if(e.target.closest('.p-kind')){
      taskKind=e.target.value;showScope(scope);
      controls.querySelector('.p-kind select')?.focus({preventScroll:true});
    }else changeWin(+e.target.value);
  };
  heading.onclick=controls.onclick=detail.onclick=summary.onclick=root.onclick=e=>{
    const action=e.target.closest('[data-do]')?.dataset.do;
    if(!action)return;
    const [op,value]=action.split(':'), i=+value;
    switch(op){
      case 'dataset':return setDatasetMode(value);
      case 'rankcompare':return openRankCompare();
      case 'triage':return openTriageTimeline();
      case 'perflane':return window.PerfLaneHandoff?.open?.(value,{layer:selected,kind:kinds[ratios[selected]]});
      case 'scope':triageOpen=false;return showScope(value);
      case 'clear':return showScope(scope,-1,true);
      case 'tab':tab=i;focus=-1;zoom=false;pausePlayback();break;
      case 'part':filter=i;break;
      case 'layer':selectLayer(i);return openArchitecture();
      case 'left':case 'right':return selectLayer((selected+(op==='left'?42:1))%43);
      case 'back':case 'forward':return changeWin(win+(op==='back'?-1:1));
      case 'task':return showScope(filter===1?'attention':filter===2?'moe':'layer',i,true);
      case 'event':{
        const ev=event(i);
        const isDeckP25=new URLSearchParams(location.search).get('deckEmbed')==='p25';
        if(isDeckP25&&ev&&datasetMode==='anomaly'&&selected===ANOMALY_LAYER&&ev[2]===195&&/SparseAttn/i.test(name(ev))){
          focus=i;
          const task=ANOMALY_TASK_MAP[name(ev)]||'8589934645|qk_pv_aiv';
          try{window.parent.postMessage({type:'ppt-p25:drill-p26',task,layer:selected,label:short(ev),ms:ms(ev[1])},'*');}catch{}
          break;
        }
        const now=performance.now();
        if(datasetMode==='anomaly'&&selected===ANOMALY_LAYER&&i===lastEventClickId&&now-lastEventClickTs<450){
          lastEventClickId=-1;lastEventClickTs=0;
          const task=ev&&ANOMALY_TASK_MAP[name(ev)]||'8589934645|qk_pv_aiv';
          return window.PerfLaneHandoff?.open?.(task,{layer:selected,kind:kinds[ratios[selected]]});
        }
        lastEventClickId=i;lastEventClickTs=now;
        focus=i;break;
      }
      case 'zoom':zoom=!zoom;break;
      case 'prev':case 'next':{
        const step=op==='prev'?-1:1;
        focus=visible[(visible.indexOf(focus)+step+visible.length)%visible.length];break;
      }

      case 'request':request=i;break;
      case 'stage':pausePlayback();selectRequest(i);break;
      case 'trace':return toggleTrace();
    }
    refresh();
  };
  function close(){
    if(!active)return;
    if(tab===PTO_TRACE)traceView?.pause();
    traceButton.setAttribute('aria-expanded','false');
    tasksOpen=false;toggle.hidden=detail.hidden=true;
    active=false;tab=0;scope='layer';taskKind='all';focus=-1;zoom=false;last='';
    for(const node of [controls,summary,detail,heading])node.replaceChildren();
    document.body.classList.remove('perf-mode');annotate(get('front-graph'));
    bars.replaceChildren();get('scene').classList.remove('layer-timing-active');
    syncAnomalyPlaneHighlight();
    panel.classList.remove('profiling');panel.hidden=true;
    get('trace-title').textContent='Traceview';
    menu.setAttribute('aria-pressed','false');
    get('issue-tags').setAttribute('aria-pressed','true');
    root.replaceChildren();
    syncRankTimingState();
    if(viewIndex===1&&!rankPrimary)requestAnimationFrame(()=>{if(!active&&viewIndex===1)fitFrontGraph()});
  }
  async function open(initialTab=0){
    if(menu.hidden)return;
    closeExampleTiming();pausePlayback();setTracePanel(false);
    if(rankPrimary)setRankPrimary(false,false);
    if(servingAtlas369?.active())servingAtlas369.back();
    if(eplbAtlasOverlay?.active())eplbAtlasOverlay.back();
    for(const id of ['token','lingqu']){
      get(id+'-workspace').hidden=true;get(id+'-mode').setAttribute('aria-expanded','false');
    }
    active=true;tab=initialTab;filter=0;document.body.classList.add('perf-mode');panel.hidden=initialTab===0;panel.classList.add('profiling');
    get('trace-title').textContent='推理性能';
    menu.setAttribute('aria-pressed','true');get('issue-tags').setAttribute('aria-pressed','false');
    if(viewIndex===1)requestAnimationFrame(()=>{if(active&&viewIndex===1)fitFrontGraph()});
    traceButton.setAttribute('aria-expanded',String(tab===1));
    controls.textContent='正在读取设备任务…';
    try {
      origData=await (loading??=load());
      if(datasetMode==='anomaly'){
        if(!anomalyData)anomalyData=buildAnomalyData(origData);
        data=anomalyData;
      }else data=origData;
      if(active){prepare();refresh();syncRankTimingState();}
    }catch(err){
      loading=null;
      if(active){panel.hidden=false;controls.replaceChildren();root.innerHTML='<p>加载失败 · '+esc(err.message)+'</p>'+btn('retry','重试','重新加载本地数据');}
    }
  }
  root.addEventListener('click',e=>{if(e.target.dataset.do==='retry')open(tab)});
  function collapseTrace(){
    tab=0;focus=-1;zoom=false;triageOpen=false;
    refresh();
  }
  function toggleTrace(){
    if(!active){
      if(!panel.hidden)return setTracePanel(false);
      return open(1);
    }
    if(!data)return close();
    if(tab===1||tab===PTO_TRACE)return collapseTrace();
    pausePlayback();
    focus=-1;zoom=false;
    tab=tab===4?PTO_TRACE:1;
    refresh();
  }
  get('trace-close').addEventListener('click',e=>{
    if(!active||!data)return;
    e.stopImmediatePropagation();collapseTrace();
    get('view-selector').focus({preventScroll:true});
  },true);
  async function openAnomalyCase(findings=null){
    verifiedFindings=findings;
    datasetMode='anomaly';
    if(!active)await open(0);
    else setDatasetMode('anomaly');
    if(findings){
      selectLayer(ANOMALY_LAYER);
      rankChecked=true;
      triageOpen=false;
      if(viewIndex!==1)openArchitecture();
      refresh();
    }
  }
  window.profileAtlas={sync,heat,close,annotate,toggleTrace,scheduleLabels,openAnomalyCase,rankTimingActive:()=>rankTimingMode};
  menu.onclick=()=>active?close():open();
  for(const id of ['issue-tags','layer-timing','pass-mode','token-mode','lingqu-mode','model-select']){
    get(id).addEventListener(id==='model-select'?'change':'click',close,true);
  }
  get('play').addEventListener('click',()=>{if(active&&datasetMode!=='anomaly'&&tab!==4&&tab!==PTO_TRACE)close()},true);
  const available=()=>menu.hidden=atlasV41Page||get('model-select').value!=='deepseek';
  function defaultScene(){
    available();
    const params=new URLSearchParams(location.search);
    if(menu.hidden||active||params.has('experiment')||params.get('scene')==='precision')return;
    if(restoringScene)requestAnimationFrame(defaultScene);
    else open();
  }
  get('model-select').addEventListener('change',defaultScene);
  defaultScene();

  // P25 Deck Embed: report live active scene on user mouse/control interactions
  if(new URLSearchParams(location.search).get('deckEmbed')==='p25'&&window.parent!==window){
    let lastDeckSceneKey='';
    function detectDeckScene(){
      const visible=id=>{const el=get(id);return Boolean(el&&!el.hidden);};
      const pressed=id=>get(id)?.getAttribute('aria-pressed')==='true';
      const expanded=id=>get(id)?.getAttribute('aria-expanded')==='true';
      if(visible('precision-workspace')||pressed('precision-mode')){
        return {key:'precision',tone:'violet',badge:'精度定位 · 首错定界',title:'五要素门禁与精度拐点',desc:'逐层追踪 PyPTO 与原生精度首错、Rank 漂移与 QK-PV 算子排布，快速锁定首个异常层'};
      }
      if(visible('trace-workspace')){
        const hasHotCsa=Boolean(get('trace-workspace')?.textContent?.includes('CSA 异常'));
        if(hasHotCsa){
          return {key:'trace-csa',tone:'rose',badge:'Traceview · CSA 异常',title:'层内设备泳道锁定 CSA 异常',desc:'已定界 L36 SparseAttnSharedkv (3.273 ms) 异常算子，单击红色异常条直接平滑下钻 P26 72 核设备泳道'};
        }
        return {key:'trace',tone:'blue',badge:'Traceview · 性能穿透',title:'端到端设备时间轴穿透',desc:'对齐 vLLM Serving、PyPTO 框架与设备任务泳道，查看并发流区间与动态 Batch 调度耗时'};
      }
      if(visible('lingqu-workspace')||expanded('lingqu-mode')){
        return {key:'lingqu',tone:'emerald',badge:'物理拓扑 · Lingqu 硬件',title:'集群 / 机框物理坐标映射',desc:'检查 Rank 与 Pod / Board / NPU 的物理拓扑对应关系，直观识别慢卡与跨卡派发落点'};
      }
      if(visible('token-workspace')||expanded('token-mode')){
        return {key:'token',tone:'blue',badge:'Token / Task · 缓存追踪',title:'KV 缓存位置与 Block 分配',desc:'追踪 Token 的 Paged KV 缓存落点，以及 Attention Task 如何生成并分配到计算 Block'};
      }
      if(visible('pass-workspace')||expanded('pass-mode')){
        return {key:'pass',tone:'emerald',badge:'Pass 编译 · QK-PV',title:'层内算子编译变换预览',desc:'在整网画布内联检视 QK-PV 的 Pass 演化过程，无缝衔接后续 L1 编译期深度诊断'};
      }
      if(expanded('graph-entry')){
        return {key:'graph',tone:'violet',badge:'层内计算图 · 算子拓扑',title:'单层算子与数据流视图',desc:'检视当前层内部 Attention / MoE 算子拓扑、张量数据流与片上缓存关系'};
      }
      if(pressed('layer-timing')){
        return {key:'timing',tone:'blue',badge:'耗时分析 · 43 层对比',title:'Decode 全层耗时分布对比',desc:'横向比较全部 43 层前向执行耗时，快速识别 Attention / MoE 热点层'};
      }
      if(pressed('profile-mode')||document.body.classList.contains('perf-mode')){
        if(datasetMode==='anomaly'){
          return {key:'perf-anomaly',tone:'violet',badge:'推理性能 · 异常定界',title:'43 层 × 16 卡耗时热力定界',desc:'对比 16 卡耗时排除通信拖尾并锁定异常层，打开底部 Traceview 点击红色 CSA 条可下钻 P26'};
        }
        return {key:'perf',tone:'blue',badge:'推理性能 · 执行窗口',title:'整网推理性能与窗口全景',desc:'按执行窗口查看 43 层耗时热力分布、vLLM 设备任务与多卡并行执行概况'};
      }
      return {key:'overview',tone:'violet',badge:'整网总览 · 2.5D 层栈',title:'43 层 × 16 卡整网推理层栈',desc:'一屏联动整网结构、精度定位、推理性能与物理拓扑，点击任意层或底部视图/场景即可实时切换'};
    }
    let sceneReportTimer=null;
    function scheduleDeckSceneReport(){
      clearTimeout(sceneReportTimer);
      sceneReportTimer=setTimeout(()=>{
        const s=detectDeckScene();
        if(s.key===lastDeckSceneKey)return;
        lastDeckSceneKey=s.key;
        try{window.parent.postMessage({type:'ppt-p25:scene',...s},'*');}catch{}
      },90);
    }
    document.addEventListener('click',scheduleDeckSceneReport,true);
    document.addEventListener('change',scheduleDeckSceneReport,true);
    setTimeout(scheduleDeckSceneReport,260);
    setTimeout(scheduleDeckSceneReport,900);
  }
})();
