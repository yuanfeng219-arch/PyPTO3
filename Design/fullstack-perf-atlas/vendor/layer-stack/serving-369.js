(() => {
  const {windowModel, projectionModel, drawWindow, drawProjection} = window.ServingAddressProjection;
  const {experiments, source, loads, combinedReadings, dynamic} = window.ServingExperiments369;
  const records = new Map(experiments.map(item => [item.id, item]));
  const fronts = new Set(['1', 'B1']);
  const labels = {'1':'Prefill 滑窗地址', B1:'Decode 空闲 Rank', A5:'DSpark 验证头', X3:'Prefill 预算', '364':'Prefill / Decode 调度', '355':'#355 组合'};
  const architectureScenes = {
    cache: ['KV 缓存','仅展示本层 128 位置窗口。分数格表示因果可见的 Q/K 配对；窗口覆盖按零基位置对 128 取模。', '窗口实现','../ai-infra-research/patterns/model-architecture-v41/vendor/patterns/model-architecture-v41/sources/inference/model.py'],
    reuse: ['跨层复用','格子表示索引过程，掩码图案与格数仅作结构示意。Indexer.forward 使用本层查询评分，重索引层应用候选掩码，按分数取 Top-K 后按位置排序；复用层的 _compress_topk_idxs 直接返回 shared_attn.topk_idxs。','索引与复用源码','../ai-infra-research/patterns/model-architecture-v41/vendor/patterns/model-architecture-v41/sources/inference/model.py'],
    batch: ['连续批处理','两条请求槽和 A/B/C 是机制示例。B 完成后，等待中的 C 可从下一轮进入。未绑定设备时间或实际请求轨迹。','迭代级调度原文','https://www.anyscale.com/blog/continuous-batching-llm-inference']
  };
  for(const [id,[label]] of Object.entries(architectureScenes))labels[id]=label;
  const windowCases = [
    {name:'跨 ring / scratch',start:128,count:192,width:128,pageTokens:128,validFrom:0,query:128,token:128},
    {name:'短窗',start:0,count:192,width:128,pageTokens:128,validFrom:0,query:1,token:1},
    {name:'段尾',start:128,count:192,width:128,pageTokens:128,validFrom:0,query:318,token:319}
  ];
  const html = (tag, className='', text='') => Object.assign(document.createElement(tag), {className, textContent:text});

  function mount(host) {
    const svg = host.svg;

    const pins = html('div','s369-pins');
    pins.setAttribute('aria-label','Serving 对象');
    const evidence = html('aside','s369-evidence');
    evidence.id = 's369-evidence';
    evidence.hidden = true;
    document.body.append(pins,evidence);

    let enabled = true, active = null, original, focus, evidenceKey, pinFrame;
    let windowCase = 0, token = windowCases[0].token;
    let rank = 1, requests = 3, mode = 'TP1', tpRank = 0, concurrency = 1, load = 4;
    let candidate = true, cacheStep = 4, batchRound = 0;
    const rankWork = Array.from({length:8},(_,i)=>({attention:i===0,moe:i===0}));
    const anchors = new Map();

    function text(g,x,y,value,cls='') {
      g.append(svg('text',{x,y,class:cls},value));
    }
    function line(g,d,cls='s369-wire') {
      const edge = svg('path',{d,class:cls});
      g.append(edge);
      return edge;
    }
    function rect(g,x,y,width,height,cls,rx=0) {
      g.append(svg('rect',{x,y,width,height,rx,class:cls}));
    }
    function group(parent,x=0,y=0,cls='s369-overlay') {
      const g = svg('g',{transform:`translate(${x} ${y})`,class:cls});
      parent.append(g);
      return g;
    }
    function repaint(key,apply) {
      apply();
      host.refresh();
      if(key)document.querySelector('[data-s369-action="'+key+'"]')?.focus({preventScroll:true});
    }
    function control(g,key,x,y,width,label,hint,action,pressed,icon) {
      const node = group(g,x,y,'s369-action');
      node.dataset.s369Action = key;
      node.dataset.tooltip = hint;
      node.setAttribute('role','button');
      node.setAttribute('tabindex','0');
      node.setAttribute('aria-label',label);
      if(pressed!==undefined)node.setAttribute('aria-pressed',String(pressed));
      rect(node,0,0,width,32,'s369-control',16);
      if(icon)node.append(svg('path',{d:icon,class:'s369-control-icon','pointer-events':'none'}));
      else text(node,width/2,22,label,'s369-control-label');
      node.onclick = event=>{event.stopPropagation();action();};
      node.onkeydown = event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();action();}
      };
      return node;
    }
    const chart = {svg,text,line,rect,group,control};
    const revealDuration = 280;
    let openedAt = -Infinity;
    function revealPanel(parent,x=0,y=0){
      const panel=group(parent,x,y);
      const elapsed=performance.now()-openedAt;
      if(elapsed<revealDuration){
        panel.classList.add('s369-panel-enter');
        panel.style.setProperty('--s369-enter-duration',revealDuration+'ms');
        panel.style.animationDelay=-elapsed+'ms';
      }
      return panel;
    }
    const dirty = () => {
      cancelAnimationFrame(pinFrame);
      pinFrame = requestAnimationFrame(placePins);
    };
    function placePins() {
      const front = document.getElementById('inference-front').hidden === false;
      pins.hidden = !host.available();
      if (pins.hidden) return;
      for (const button of pins.children) {
        const anchor = anchors.get(button.dataset.id);
        const isFront = Boolean(anchor?.node.closest('#front-graph'));
        const matrix = anchor?.node.isConnected && anchor.node.getScreenCTM();
        button.hidden = !matrix || front !== isFront;
        if (button.hidden) continue;
        const coords=typeof anchor.point==='function'?anchor.point(anchor.node.getBBox()):anchor.point;
        const point = new DOMPoint(...coords).matrixTransform(matrix);
        const inView = point.x>=-24 && point.x<=innerWidth+24 && point.y>=45 && point.y<=innerHeight-40;
        button.hidden = !inView || Boolean(active === button.dataset.id && architectureScenes[active]) || Boolean(active && active!==button.dataset.id && !(fronts.has(active)&&fronts.has(button.dataset.id)));
        if (!button.hidden) {
          const w = button.offsetWidth, h = button.offsetHeight;
          if(anchor.inputRow!==undefined){
            const left=point.x-w-16;
            const beside=left>=8;
            button.style.left=Math.max(8,Math.min(innerWidth-w-8,beside?left:point.x))+'px';
            button.style.top=(point.y+(beside?-10:-76)+anchor.inputRow*34)+'px';
          }else if(anchor.onLine){
            button.style.left = Math.max(8,Math.min(innerWidth-w-8,point.x-w/2))+'px';
            button.style.top = (point.y-h/2)+'px';
          }else{
            button.style.left = Math.max(8,Math.min(innerWidth-w-8,point.x-w/2))+'px';
            button.style.top = (point.y+(anchor.above?-32:3))+'px';
          }
        }
      }
    }
    const supported=id=>!fronts.has(id)||host.supportsFrontExperiments;
    for(const id of Object.keys(labels).filter(supported)) {
      const button = html('button','');
      button.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7.5" fill="#121212"/><path d="M8 7.2v4.1M8 4.6v.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span>'+labels[id]+'</span>';
      button.type = 'button';
      button.dataset.id = id;
      button.dataset.tooltip = '在对应结构展开 '+labels[id];
      button.setAttribute('aria-expanded','false');
      button.onclick = () => active===id ? back() : open(id);
      pins.append(button);
    }
    const track = new MutationObserver(dirty);
    for(const id of ['scene','front-graph','inference-front']){
      track.observe(document.getElementById(id),{attributes:true,attributeFilter:['viewBox','hidden','data-view']});
    }
    window.addEventListener('resize',()=>{
      dirty();
      if(active&&host.available()){host.refresh();if(focus)host.frame(fronts.has(active),focus);}
    });
    function pin(id,node,x,y,above=false,inputRow,onLine=false) {
      anchors.set(id,{node,point:typeof x==='function'?x:[x,y],above,inputRow,onLine});
      dirty();
    }
    let animTimer=0;
    function glidePins(){
      pins.classList.add('is-animating');
      clearTimeout(animTimer);
      animTimer=setTimeout(()=>pins.classList.remove('is-animating'),320);
    }
    function syncActive() {
      document.body.classList.toggle('s369-focus',Boolean(active));
      for(const button of pins.children){
        button.setAttribute('aria-expanded',String(button.dataset.id===active));
      }
      dirty();
    }
    function open(id) {
      if(!labels[id]||!supported(id))return;
      if(!original)original = host.capture();
      host.ensureAvailable();
      closeEvidence(false);
      glidePins();
      active = id;
      candidate = true;
      openedAt = performance.now();
      syncActive();
      host.locate(fronts.has(id),id);
      requestAnimationFrame(()=>document.querySelector('[data-s369-action="'+id+'-close"]')?.focus({preventScroll:true}));
    }
    function back() {
      if(!active)return;
      const id=active;
      glidePins();
      active = null;
      focus = null;
      closeEvidence(false);
      const state = original;
      original = null;
      syncActive();
      if(state)host.restore(state);
      else host.refresh();
      requestAnimationFrame(()=>{
        const button=pins.querySelector('[data-id="'+id+'"]');
        const fallback=document.getElementById('scene-selector');
        (button&&!button.hidden?button:fallback).focus({preventScroll:true});
      });
    }
    document.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||(!active&&evidence.hidden)||document.getElementById('info-panel').hidden===false)return;
      event.preventDefault();
      event.stopPropagation();
      if(!evidence.hidden)closeEvidence();
      else back();
    },true);
    function syncModel() {
      if(!host.available()){
        active = null;
        original = null;
        focus = null;
        closeEvidence(false);
        syncActive();
      }else{dirty();}
    }
    function closeEvidence(restoreFocus=true) {
      evidence.hidden = true;
      if(restoreFocus&&evidenceKey)document.querySelector('[data-s369-action="'+evidenceKey+'"]')?.focus({preventScroll:true});
      evidenceKey = null;
    }
    function showEvidence(id,key) {
      const item = records.get(id);
      evidenceKey = key;
      const scene = architectureScenes[id];
      const title = html('h2','',scene ? labels[id] : 'V4.1-Flash · '+labels[id]+' · '+item.status);
      const close = html('button','s369-close','×');
      close.type = 'button';
      close.setAttribute('aria-label','关闭证据');
      close.dataset.tooltip = '返回当前图层';
      close.onclick = ()=>closeEvidence();
      const header = html('header');
      header.append(title,close);
      const links = html('nav');
      for(const ref of scene ? [scene[2]] : ['issue',...item.refs]){
        const link = html('a','',scene ? ref : '#'+(ref==='issue'?'369':ref));
        link.href = scene ? scene[3] : source[ref];
        link.target = '_blank';
        link.rel = 'noopener';
        link.dataset.tooltip = '打开 GitHub '+link.textContent;
        links.append(link);
      }
      evidence.replaceChildren(header,html('p','',scene ? scene[1] : item.evidence),links);
      if(id==='355')links.before(html('p','',item.before+' → '+item.after));
      evidence.hidden = false;
      close.focus({preventScroll:true});
    }
    function headingTools(g,id,y=0) {
      const key = id+'-evidence';
      control(g,key,344,y,32,'查看来源','查看 '+labels[id]+' 的口径与来源',
        ()=>showEvidence(id,key),undefined,'M11 8h7l4 4v12H11zM18 8v5h4m-8 4h5m-5 3h5');
      closeControl(g,id,386,y);
    }
    function closeControl(g,id,x,y) {
      control(g,id+'-close',x,y,32,'关闭 '+labels[id],'收起叠层，返回原视角',back,undefined,'M11 11l10 10m0-10L11 21');
    }
    function card(g,top,bottom,measurements=false) {
      rect(g,-19,top,456,bottom-top,measurements?'s369-measurement-card':'s369-mechanism-card',12);
    }
    function heading(g,id,y=0) {
      text(g,0,y+23,labels[id],'s369-heading');
      headingTools(g,id,y);
    }
    function alignedMetrics(g,rows,{y=0,width=418,compact=false}={}) {
      // Each metric has its own zero and unit; the two arms share that metric's scale.
      const lane = 105, bar = 119;
      for(const [index,[name,unit,before,after]] of rows.entries()){
        const yy = y+index*(compact?30:39);
        if(typeof after!=='number'){
          text(g,0,yy+21,compact?'输出一致性':name,'s369-sub');
          const fraction=typeof before==='string'&&before.match(/^(\d+)\/(\d+)$/);
          if(fraction){
            rect(g,218,yy+14,81,7,'s369-track',3);
            rect(g,218,yy+14,81*Number(fraction[1])/Number(fraction[2]),7,'s369-related',3);
          }
          text(g,width,yy+21,[before,unit].filter(Boolean).join(' '),'s369-readout');
          continue;
        }
        const max = Math.max(before,after), scale = bar/max;
        const label=svg('text',{x:0,y:yy+21,class:'s369-small'},name);
        label.append(svg('tspan',{class:'s369-unit',dx:5},unit));
        g.append(label);
        rect(g,lane,yy+18,bar,4,'s369-track',2);
        rect(g,lane,yy+11,before*scale,4,'s369-base',2);
        rect(g,lane,yy+20,after*scale,5,'s369-on',2);
        text(g,width,yy+21,before+' → '+after,'s369-readout');
      }
    }
    const work = () => rankWork[rank];
    function renderRank(g, graph) {
      heading(g,'B1');
      g=group(g,0,14,'');
      card(g,24,88,true);
      card(g,96,368);
      text(g,0,46,'配对 TPOT 节省（历史四卡）','s369-small s369-muted');
      text(g,418,46,'EP8 已编译 · 待复测','s369-readout s369-muted');
      text(g,0,74,'-0.33 ~ -0.39 ms/token','s369-kpi');
      text(g,418,74,'轮 1: 0.392 · 轮 2: 0.331','s369-readout');

      text(g,0,122,'空闲 Rank 旁路对比','s369-sub');
      const idle = !work().attention&&!work().moe;
      control(g,'b1-busy',0,134,198,'本地有请求（完整执行）','查看有本地请求时的正常路径',
        ()=>repaint('b1-busy',()=>{work().attention=true;work().moe=true;candidate=false;}),!idle);
      control(g,'b1-idle',208,134,210,'本地空闲（旁路 Attention）','本地 Attention 与 MoE 为空时跳过 Attention',
        ()=>repaint('b1-idle',()=>{work().attention=false;work().moe=false;candidate=true;}),idle);

      const moe = frontNode(graph,'moe');
      moe.dataset.s369Marked = '';
      if(candidate&&idle){
        const input = boundsInGraph(graph,frontNode(graph,'input'));
        const ffn = boundsInGraph(graph,frontNode(graph,'ffnpre'));
        const local = ['pre','norm','query','attention','output','post','kvproj','raw','indexer','compressor','compressed'];
        graph.querySelectorAll('[data-node-id],[data-source-node],[data-target-node],[data-s369-attention]').forEach(node=>{
          if(node.hasAttribute('data-s369-attention')||[node.dataset.nodeId,node.dataset.sourceNode,node.dataset.targetNode].some(id=>local.includes(id)))
            node.dataset.s369Inactive = '';
        });
        frontNode(graph,'attention').dataset.s369Inactive='';
        const x = input.x-105;
        line(graph,`M${input.x} ${input.y+input.height/2}H${x}V${ffn.y+ffn.height/2}H${ffn.x}`,'s369-bypass').setAttribute('marker-end','url(#front-arrow)');
        const tag = group(graph);
        text(tag,x+17,input.y+172,'复用残差','s369-sub');
        text(tag,x+17,input.y+194,'↳ FFN','s369-small s369-muted');
      } else frontNode(graph,'attention').dataset.s369Marked = '';

      text(g,0,194,'Attention 子层','s369-small');
      rect(g,108,185,180,8,'s369-track',4);
      if(!idle)rect(g,108,185,180,8,'s369-on',4);
      text(g,418,194,idle?'已跳过（省去投影与 KV 访存）':'正常执行','s369-readout');

      text(g,0,224,'MoE 专家交换','s369-small');
      rect(g,108,215,180,8,'s369-track',4);
      rect(g,108,215,180,8,'s369-related',4);
      text(g,418,224,'保持参与（不可整层跳过）','s369-readout');

      line(g,'M0 246H418','s369-divider');
      const readings = records.get('B1').readings;
      for(const [i,row] of readings.entries()){
        const y=270+i*24;
        text(g,0,y+4,'实测轮 '+(i+1),'s369-small s369-muted');
        rect(g,76,y-3,240,6,'s369-track',3);
        rect(g,76,y-3,row[2]/0.4*240,6,'s369-on',3);
        text(g,418,y+4,row[2]+' ms/tok','s369-readout');
      }
      line(g,'M0 320H418','s369-divider');
      text(g,0,348,'行动建议：本地无 token 时开启残差旁路，并复测 EP8 实测 TPOT','s369-small');
    }
    function renderWindow(g) {
      heading(g,'1');
      control(g,'window-combo',230,0,111,'#355 同栈','查看地址和 RoPE 的组合测量',()=>open('355'));
      g=group(g,0,20,'');
      card(g,20,86,true);
      card(g,94,404);
      const r0=records.get('1').readings[0], r1=records.get('1').readings[1];
      text(g,0,43,'地址准备耗时（四卡中位数）','s369-small s369-muted');
      text(g,418,43,'TTFT 端到端','s369-readout s369-muted');
      text(g,0,71,`${r0[2]} → ${r0[3]} ms`,'s369-kpi');
      text(g,228,71,'-78.7%','s369-delta');
      text(g,418,71,`${r1[2]} → ${r1[3]} ms`,'s369-readout');

      const dg=group(g,0,76,'');
      text(dg,0,53,'Token / Page 跨段寻址','s369-sub s369-muted');
      const input=windowCases[windowCase];
      control(dg,'window-case',258,34,160,input.name,'切换跨页、短窗与段尾',()=>repaint('window-case',()=>{
        windowCase=(windowCase+1)%windowCases.length;token=windowCases[windowCase].token;
      }));
      drawWindow(chart,dg,input,windowModel(input),token,(value,key)=>repaint(key,()=>{token=value;}));
      line(g,'M0 356H418','s369-divider');
      text(g,0,384,'行动建议：按 validFrom 对齐 ring/scratch 偏移，避免段尾重算页表','s369-small');
    }
    function projectionInput() {
      return {localRows:mode==='TP1'?requests*6:tpRank===0?0:18,
        peerRows:mode==='TP1'?[]:[tpRank===0?18:0],capacity:80,alignment:16};
    }
    function renderHead(g) {
      heading(g,'A5');
      g=group(g,0,18,'');
      card(g,23,257);
      card(g,269,mode==='TP1'?429:314,true);
      control(g,'head-mode',0,39,123,mode==='TP1'?'Serving TP1':'Lib TP2','切换证据对应的 TP 路径',
        ()=>repaint('head-mode',()=>{mode=mode==='TP1'?'TP2':'TP1';}));
      if(mode==='TP1') {
        text(g,147,60,'本地请求','s369-small');
        for(let i=0;i<=3;i++){
          const key='head-rows-'+i;
          control(g,key,268+i*38,39,33,String(i),'单 Rank '+i+' 个请求',()=>repaint(key,()=>{requests=i;}),requests===i);
        }
      } else {
        for(let i=0;i<=1;i++){
          const key='head-rank-'+i;
          control(g,key,150+121*i,39,114,'R'+i+' · '+(i===0?0:18)+' 行','切换 TP2 本地 Rank',()=>repaint(key,()=>{tpRank=i;}),i===tpRank);
        }
      }
      const input = projectionInput();
      drawProjection(chart,g,input,projectionModel(input));
      if(mode!=='TP1'){
        text(g,0,296,'Lib TP2 · 双卡有效输出逐元素一致','s369-sub s369-muted');
        return;
      }
      text(g,0,299,'四卡服务实测 · 总并发','s369-sub');
      for(const [i,n] of [1,9].entries()){
        const key='head-load-'+n;
        control(g,key,324+i*48,283,44,String(n),'查看总并发 '+n+' 的四卡实测',()=>repaint(key,()=>{concurrency=n;}),n===concurrency);
      }
      alignedMetrics(g,dynamic[concurrency===9?1:0],{y:316});
    }
    function renderBudget(g) {
      heading(g,'X3');
      g=group(g,0,20,'');
      card(g,27,257);
      card(g,271,433,true);
      const start=23, step=53;
      text(g,0,59,'全局预算','s369-small s369-muted');
      rect(g,start,72,7*step,9,'s369-base',3);
      for(let i=0;i<8;i++){
        const x=start+i*step;
        line(g,`M${x} 81V105`);
        rect(g,x-14,105,28,18,'s369-track',3);
        rect(g,x-14,169,28,8,'s369-on',3);
        line(g,`M${x} 177V198`);
        rect(g,x-14,198,28,18,'s369-track',3);
        text(g,x,237,'DP'+i,'s369-axis');
      }
      text(g,0,158,'各 DP 独立预算','s369-small s369-muted');
      text(g,0,305,'AgentX ×32 · 八卡','s369-small s369-muted');
      alignedMetrics(g,records.get('X3').readings,{y:316});
    }
    function renderCombination(g,id) {
      heading(g,id);
      if(id==='364'){
        g.classList.add('s369-schedule');
        const changes=group(g,0,0,'s369-schedule-changes');
        for(const [x,width] of [[-14,148],[141,137],[285,147]]) {
          rect(changes,x,42,width,153,'s369-mechanism-card',12);
        }
        drawSchedule(changes);
        const measurements=group(g,0,0,'s369-schedule-measurements');
        card(measurements,207,409,true);
        text(measurements,0,242,'整组实测','s369-section-label');
        rect(measurements,0,260,11,3,'s369-base',1);
        text(measurements,17,265,'原栈','s369-small s369-muted');
        rect(measurements,70,260,11,3,'s369-on',1);
        text(measurements,87,265,'叠加 #364 与修复','s369-small s369-muted');
        control(measurements,'364-load',290,221,128,loads[load],'切换组合的实测负载',
          ()=>repaint('364-load',()=>{load=(load+1)%loads.length;}));
        alignedMetrics(measurements,combinedReadings(id,load),{y:278,compact:true});
        return;
      }
      g=group(g,0,12,'');
      card(g,28,114);
      card(g,126,297,true);
      text(g,0,57,'#384 + #387 → 叠加 #355','s369-small s369-muted');
      control(g,id+'-load',0,68,168,loads[load],'切换组合的实测负载',()=>repaint(id+'-load',()=>{load=(load+1)%loads.length;}));
      text(g,418,90,'滑窗地址 + Drafter RoPE','s369-readout s369-muted');
      alignedMetrics(g,combinedReadings(id,load),{y:137});
    }
    function drawSchedule(g) {
      // Shapes show the configuration in the measured candidate.
      const rail = 91, shortTail = rail*192/512;
      const xMoE = 151, xDecode = 295;
      text(g,0,76,'Prefill 入口','s369-section-label');
      text(g,xMoE,76,'MoE 行块','s369-section-label');
      text(g,xDecode,76,'Decode 容量','s369-section-label');

      line(g,'M0 105H91','s369-wire s369-selected-wire');
      line(g,'M18 105v11h36m-5-4 8 8m0-8-8 8','s369-divider');
      text(g,0,137,'整图省分段上传','s369-small');
      rect(g,0,153,rail,6,'s369-track',2);
      rect(g,0,153,load===0?rail:shortTail,6,'s369-related',2);
      text(g,0,176,load===0?'尾块复用 512 图':'各 DP ≤192 用短尾图','s369-small');

      rect(g,xMoE,108,rail,12,'s369-track',2);
      rect(g,xMoE,108,shortTail,12,'s369-on',2);
      line(g,`M${xMoE+shortTail} 104v20`,'s369-wire s369-selected-wire');
      text(g,xMoE,137,'每块最多 192 行','s369-small');

      for(let slot=0;slot<4;slot++)rect(g,xDecode+slot*27,107,22,15,'s369-on',3);
      text(g,xDecode,137,'每 DP 4 个请求槽','s369-small');
    }
    function frontNode(graph,role){
      const original=graph.querySelector('[data-node-id="'+role+'"]');
      if(original)return original;
      const suffixes={raw:['/attn/window/cache','/attn/window','/attn','/attention'],
        moe:['/moe','/ffn'],attention:['/attention'],input:['/input'],ffnpre:['/ffn/pre','/ffn']};
      for(const suffix of suffixes[role]){
        const node=graph.querySelector(`[data-node-id$="${suffix}"],[data-cluster-id$="${suffix}"]`);
        if(node)return node;
      }
    }
    function boundsInGraph(graph,node){
      const b=node.getBBox(),m=graph.getScreenCTM().inverse().multiply(node.getScreenCTM());
      const a=new DOMPoint(b.x,b.y).matrixTransform(m),z=new DOMPoint(b.x+b.width,b.y+b.height).matrixTransform(m);
      return {x:a.x,y:a.y,width:z.x-a.x,height:z.y-a.y};
    }
    function annotateFront(graph) {
      for(const node of graph.querySelectorAll('.s369-overlay,.s369-bypass,.s369-scope,.s369-tag-wire-1,.s369-tag-wire-B1'))node.remove();
      for(const node of graph.querySelectorAll('[data-s369-marked],[data-s369-inactive]')){
        delete node.dataset.s369Marked;delete node.dataset.s369Inactive;
      }
      if(!host.available()||!host.supportsFrontExperiments)return;
      const raw = frontNode(graph,'raw'), moe = frontNode(graph,'moe');
      if(!raw||!moe)return;
      const r=boundsInGraph(graph,raw), m=boundsInGraph(graph,moe);
      const narrow=innerWidth<=600;
      pin('1',raw,b=>active==='1'&&!narrow?[b.x+b.width+46,b.y+b.height/2]:[b.x+b.width*.76,b.y],null,active!=='1'||narrow,undefined,active==='1'&&!narrow);
      pin('B1',moe,b=>active==='B1'&&!narrow?[b.x+b.width+160,b.y+b.height/2]:[b.x+b.width*.76,b.y],null,active!=='B1'||narrow,undefined,active==='B1'&&!narrow);
      if(!fronts.has(active))return;
      const frame=graph.querySelector('.layer-architecture-frame rect').getBBox();
      const windowScene=active==='1', node=windowScene?r:m;
      const height=windowScene?424:382;
      const right=frame.x+frame.width, bottom=frame.y+frame.height;
      // Card surfaces start 19 units to the left of their drawing origin.
      const x=right+19+22;
      const anchorY=node.y+node.height/2;
      const y=Math.max(frame.y,Math.min(anchorY-16,bottom-height));
      const g=group(graph,x,y);
      line(g,`M${node.x+node.width-x} ${anchorY-y}H-29V16H0`,windowScene?'s369-tag-wire-1':'s369-tag-wire-B1');
      if(windowScene){
        raw.dataset.s369Marked='';
        renderWindow(revealPanel(g));
      }else renderRank(revealPanel(g),graph);
      const left=Math.min(frame.x,graph.querySelector('.s369-bypass')?.getBBox().x??frame.x)-12;
      focus={x:left,y:frame.y-12,width:x+449-left,height:Math.max(bottom,y+height)-frame.y+24,
        narrow:{x:x-52,y:y-160,width:510,height:height+90}};

    }
    function mark(g,x,y,label,side='start') {
      const dot = svg('circle',{cx:x,cy:y,r:label?5:2.8,class:label?'s369-on':'s369-related'});
      g.append(dot);
      if(label)g.append(svg('text',{x:x+(side==='start'?10:-10),y:y-9,class:active==='364'?'s369-small':'s369-sub','text-anchor':side},label));
    }
    function mechanismCard(g,id){
      heading(g,id);
      card(g,45, id==='cache'?369:id==='batch'?344:257);
      const cell=(x,y,w,h,lit)=>g.append(svg('rect',{x,y,width:w,height:h,rx:2,fill:lit?'var(--ink)':'var(--muted)',opacity:lit?1:.52}));
      const choice=(key,x,w,label,action,pressed)=>control(g,key,x,58,w,label,label,()=>repaint(key,action),pressed);
      if(id==='cache'){
        const limit=window.PtoV41OfflineData.graph.metadata.config.window_size;
        const boundary=cacheStep>=limit;
        text(g,0,80,'第 '+cacheStep+' 步','s369-heading');
        choice('cache-prev',127,48,'上步',()=>cacheStep=cacheStep===limit?6:Math.max(1,cacheStep-1));
        choice('cache-next',182,48,'下步',()=>cacheStep=cacheStep===6?limit:Math.min(limit+2,cacheStep+1));
        choice('cache-jump',249,157,boundary?'回到第 4 步':'跳到窗口边界',()=>cacheStep=boundary?4:limit);
        if(boundary){
          text(g,0,135,'128 个槽 · 按物理槽号排列');
          const pos=cacheStep-1,slot=pos%limit;
          const slots=[0,1,2,125,126,127];
          slots.forEach((v,i)=>{
            const x=30+i*60, token=pos-((slot-v+limit)%limit);
            cell(x,175,48,24,v===slot);
            text(g,x,160,'槽 '+v,'s369-small');
            text(g,x,228,'t'+token);
          });
          text(g,0,290,'本步写入 t'+pos+' → 槽 '+slot+(pos>=limit?'，覆盖 t'+(pos-limit):'，窗口已满'));
          return;
        }
        const n=cacheStep, pitch=Math.min(15,80/n), h=pitch-2;
        const ink='var(--ink)', history='#85818e', computed='#a8b6bf';
        const tile=(x,y,w,h,fill)=>g.append(svg('rect',{x,y,width:w,height:h,rx:1.5,fill}));
        for(const [cached,base] of [[false,144],[true,262]]){
          text(g,0,base-27,cached?'使用缓存':'重算前缀','s369-sub');
          for(const [x,label] of [[12,'Q'],[87,'Kᵀ'],[181,'QKᵀ'],[295,'V'],[364,'输出']])
            text(g,x,base-6,label,'s369-small');
          for(let i=0;i<n;i++){
            const last=i===n-1,y=base+i*pitch;
            const tone=cached&&!last?history:computed;
            tile(78+i*pitch,base,h,n*pitch-2,tone);
            tile(287,y,40,h,tone);
            if(cached&&!last)continue;
            tile(2,y,38,h,last?ink:computed);
            tile(365,y,40,h,last?ink:computed);
            for(let j=0;j<n;j++)tile(174+j*pitch,y,h,h,j>i?'var(--surface)':last?ink:computed);
          }
        }
        text(g,0,356,'灰紫：读缓存','s369-small');
        text(g,158,356,'亮行：当前 Query 与输出','s369-small');
      }else{
        text(g,0,80,'迭代 '+(batchRound+2),'s369-heading');
        choice('batch-step',245,160,batchRound?'回到上一轮':'进入下一轮',()=>batchRound=1-batchRound);
        const dx=65, x0=105, cursor=x0+(batchRound+1)*dx;
        g.append(svg('rect',{x:cursor-4,y:105,width:dx,height:214,rx:8,fill:'var(--ink)',opacity:.07}));
        for(let t=0;t<4;t++)text(g,x0+t*dx+20,124,String(t+1),'s369-small');
        for(const [continuous,top] of [[false,148],[true,248]]){
          text(g,0,top+15,continuous?'连续批次':'静态批次','s369-sub');
          for(let lane=0;lane<2;lane++){
            const y=top+lane*29;
            for(let t=0;t<4;t++){
              const x=x0+t*dx, future=t>batchRound+1;
              const request=lane===0?'A':t<2?'B':continuous?'C':'';
              const block=svg('g',{opacity:future ? .38 : 1,'data-request':request||'idle'});
              g.append(block);
              block.append(svg('rect',{x,y,width:dx-7,height:23,rx:5,fill:request==='C'?'var(--ink)':request?'var(--muted)':'none',opacity:request==='A' ? .78 : 1,stroke:request?'none':'var(--muted)','stroke-dasharray':'4 3'}));
              if(request){
                const label=svg('text',{x:x+7,y:y+16,class:'s369-small'},request);
                label.style.fill='var(--surface)';
                block.append(label);
                if(lane===1&&t===1)block.append(svg('path',{d:`M${x+45} ${y+5}v13`,stroke:'var(--surface)','stroke-width':3}));
              }
            }
          }
        }
        const entry=x0+2*dx;
        g.append(svg('path',{d:`M${entry-29} 322 H${entry+28} V304 m-4 5 4 -5 4 5`,fill:'none',stroke:'var(--ink)','stroke-width':1.5}));
        text(g,entry-92,327,'C 入队','s369-small');

      }
    }
    function annotateReuse(parent){
      const port=layerPort(selected,0,0);
      if(!active && selected>=2)pin('reuse',parent,port.x,port.y,true);
      if(active!=='reuse')return false;
      const diagram=parent.querySelector('[data-reuse-diagram]');
      if(!diagram)return false;
      const bounds=diagram.getBBox();
      const detail=diagram.querySelector('[data-reuse-detail]');
      const origin=detail?.transform.baseVal.getItem(0).matrix;
      const tools=group(parent,origin?origin.e+210:port.x-96,origin?origin.f-23:port.y+37);
      const buttons=group(tools,-344,0);
      headingTools(buttons,'reuse');
      const left=Math.min(bounds.x,port.x)-40, right=Math.max(bounds.x+bounds.width,port.x+112)+70;
      const top=Math.min(bounds.y,port.y)-58;
      focus={x:left,y:top,width:Math.max(410,right-left),height:Math.max(260,bounds.y+bounds.height-top+86)};
      focus.narrow={...focus,y:focus.y-200};
      return true;
    }
    function annotateOverview(parent,first,input,output) {
      if(!enabled||!host.available())return;
      if(document.body.classList.contains('v41-atlas')){
        const port=layerPort(selected,0,0), id=selected<2?'cache':'reuse';
        if(annotateReuse(parent))return;
        if(id==='cache')pin(id,parent,port.x,port.y,true);
        const slotX=input.x+input.width/2, slotY=input.y+input.height+34;
        const slots=group(parent,slotX-54,slotY);
        text(slots,0,0,'请求槽','s369-small');
        [48,67].forEach(x=>rect(slots,x,-12,15,12,'s369-control',2));
        pin('batch',parent,slotX,slotY+4);
        if(architectureScenes[active]){
          const anchor=active==='batch'?{x:slotX,y:slotY}:port;
          if(active==='cache'&&id==='reuse'){active=id;syncActive();host.refresh();return;}
          const x=anchor.x-485,y=anchor.y+48;
          const panel=revealPanel(parent,x,y);
          line(panel,'M418 15 H453 V-48 H485','s369-wire s369-selected-wire');
          mechanismCard(panel,active);
          focus={x:x-30,y:y-65,width:555,height:active==='cache'?464:active==='batch'?441:354};
          return;
        }
      }else{
      pin('X3',parent,input.x,input.y,true,0);
      pin('364',parent,input.x,input.y,true,1);
      }
      pin('A5',parent,output.x+output.width/2,output.y,true);
      if(!active||fronts.has(active))return;
      const g=group(parent);
      if(active==='A5'){
        const x=output.x+output.width/2-209,y=output.y+output.height+62;
        line(g,`M${x+209} ${output.y+output.height}V${y-18}H${x}`,'s369-wire s369-selected-wire');
        renderHead(revealPanel(g,x,y));
        focus={x:x-42,y:output.y-38,width:502,height:642};
        return;
      }
      const combined=active==='364'||active==='355';
      const schedule=active==='364';
      const x=input.x-((schedule||!combined)&&innerWidth<=600?230:335), y=input.y+input.height+(combined?78:57);
      const inlet=input.x+input.width/2;
      if(schedule)line(g,`M${inlet} ${input.y+input.height}V${y-18}H${x+430}V${y+16}h-6`,'s369-schedule-wire');
      else line(g,`M${inlet} ${input.y+input.height}V${y-14}H${x}`,'s369-wire s369-selected-wire');
      if(!combined){
        renderBudget(revealPanel(g,x,y));
        focus={x:x-25,y:input.y-36,width:605,height:633,
          narrow:{x:x-24,y:input.y-140,width:474,height:633}};
        return;
      }
      const nodeId=active==='364'?'moe':'attention';
      const slab = first.querySelector('[data-node-id="'+nodeId+'"]') || first.querySelector('.outline');
      const b=slab.getBBox();
      const slabPort=new DOMPoint(b.x+b.width,b.y+b.height/2).matrixTransform(parent.getCTM().inverse().multiply(slab.getCTM()));
      const edgeY=input.y+input.height+30;
      const decodeX=output.x+output.width*.7;
      const decodeY=output.y+output.height+44;
      if(schedule){
        line(g,`M${input.x} ${input.y+38}H${input.x-25}V${edgeY}H${slabPort.x}V${slabPort.y}M${slabPort.x} ${edgeY}H${decodeX}V${decodeY}V${output.y+output.height}`,'s369-scope s369-schedule-wire');
        mark(g,input.x-25,input.y+38);
        mark(g,inlet,edgeY);
        mark(g,slabPort.x,slabPort.y,null);
        mark(g,decodeX,decodeY,null,'end');
      } else {
        const outputX=output.x+output.width/2;
        line(g,`M${slabPort.x} ${slabPort.y}V${edgeY}H${outputX}V${output.y+output.height}`,'s369-scope');
        mark(g,slabPort.x,slabPort.y,'Prefill SWA');
        mark(g,outputX,output.y+output.height,'Drafter RoPE','end');
      }
      renderCombination(revealPanel(g,x,y),active);
      const height=schedule?655:554;
      focus={x:x-(schedule?38:30),y:input.y-45,width:schedule?864:810,height,
        narrow:{x:x-24,y:input.y-(schedule?140:45),width:schedule?474:595,height}};
    }
    syncModel();
    return {open,back,annotateReuse,annotateFront,annotateOverview,syncModel,focusBox:()=>focus,
      visible:()=>enabled&&host.available(),active:()=>active,
      invalidateOverview(){for(const id of ['X3','364','A5','355','cache','reuse','batch'])anchors.delete(id);dirty();}};
  }
  window.ServingAtlas369 = {mount};
})();
