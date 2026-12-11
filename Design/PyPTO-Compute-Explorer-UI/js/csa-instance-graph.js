/* Canonical qk_pv source graph: shared template, branch instances and memory tiers. */
(function (global) {
  'use strict';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  function opIcon(kind) {
    const entry = global.PtoOpIcons?.find(item => item.id === kind);
    if (!entry) return '';
    return `<span class="viz2-inst-op-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${entry.path}"/></svg></span>`;
  }

  function buildGraph(item, template = false) {
    const model=global.PtoCsaCanonicalQk,nodes=[],edges=[],bands=[];
    const shared=new Set(['q-flat','ori-kv-flat','cmp-kv-flat','sparse-bias','window','selected','qk-kv']);
    const templates=new Map(model.nodes.map(n=>[n.id,n]));
    const aliases={'q-flat':'q-in','ori-kv-flat':'kv-src','cmp-kv-flat':'kv-src','sparse-bias':'bias-in','qk-kv':'kv-l1'};
    function add(symbol,x,y,hb,segment){
      const t=templates.get(symbol),data=t.data,range=t.source.ranges[0],op=t.type==='operation';
      const id=hb==null?((template&&symbol.endsWith('kv-flat'))?symbol:aliases[symbol]||symbol):`${symbol}-hb${hb}${segment!=null?'-'+segment:''}`;
      const n={id,symbol,title:t.name,x,y,w:190,h:44,hb,segment,role:op?'operation':'activation',
        unit:op?(['window','selected'].includes(symbol)?'AIC · MTE2':symbol==='q-view'?'View':/qk$|^pv$/.test(symbol)?'AIC':'AIV 0'):'',icon:op?(/qk$|^pv$/.test(symbol)?'matmul':'reduce'):null,
        note:data?`[${data.shape.allocated.join(', ')}] ${data.dtype} · ${data.storage?.space||'UB'}`:t.description.split('。')[0],
        detail:t.description,file:t.source.file,range:[range.start,range.end],upstream:[],downstream:[]};
      if(symbol==='qk-raw')n.note+=` → C2V Slot ${hb}`;
      if(symbol==='qk-exp-bf16')n.note+=` → V2C Slot ${hb}`;
      if(op)n.note=({'q-view':'q_flat → 32 head rows',window:'SB0 · page-contiguous read',selected:'SB1 · indexed row gather',qk:'Q × Kᵀ · FP32',score:'SOFTMAX_SCALE + sparse_bias','row-max':'row-wise max · 8 → 1',exp:'exp(scores − row max)','row-sum':'row-wise sum · 8 → 1',pv:'exp BF16 × shared KV','partial-write':'H_TILE=16 · mi / li / oi','invalid-block':'mi=−3e38 · li=0 · oi=0'}[symbol]||n.note);
      if(symbol==='cast')n.note='mode="rint" · FP32 → BF16';
      if(symbol==='partial-write')n.unit='AIV 0 / AIC';
      if(symbol.startsWith('sparse-blk-')&&!item.valid)n.note+=' · H0–63 · 4×H_TILE';
      if(symbol.startsWith('sparse-blk-')&&item.valid)n.note+=` · H${(hb||0)*32+(segment||0)*16}–${(hb||0)*32+(segment||0)*16+15}`;
      nodes.push(n);return n;
    }
    if(!item.valid){
      ['invalid-block','qk-oi-zero','sparse-blk-oi','sparse-blk-mi','sparse-blk-li'].forEach((s,i)=>add(s,i===0?26:300,80+(i===0?60:(i-1)*64)));
    }else{
      const read=item.sparseBlock===0?'window':'selected',src=item.sparseBlock===0?'ori-kv-flat':'cmp-kv-flat';
      [[src,20,114],[read,20,184],['qk-kv',20,254],['q-flat',20,394],['sparse-bias',20,464]].forEach(([s,x,y])=>add(s,x,y));
      bands.push({kind:'shared',title:'Work-Item Shared · 1× 执行',badge:'L1 4× 复用',meta:'HB0 / HB1 · QK & PV',slot:2,left:6,width:222,top:46,height:680});
      const pairs=[['q-view','qk-q-tile'],['qk','qk-raw'],['score','qk-scores'],['row-max','qk-mi'],['exp','qk-exp'],['row-sum','qk-li'],['cast','qk-exp-bf16'],['pv','qk-oi'],['partial-write',null]];
      for(let hb=0;hb<2;hb++){
        const top=46+hb*350;
        bands.push({kind:'head-batch',title:`Head Batch ${hb} · H${hb*32}–${hb*32+31} · Slot ${hb}`,badge:`Slot ${hb}`,meta:'pl.pipeline(2, stage=2)',slot:hb,left:252,width:1376,top,height:330});
        pairs.forEach(([op,tensor],i)=>{const col=i<5?i:i-5,x=268+col*226,y=top+54+(i<5?0:134);add(op,x,y,hb);if(tensor)add(tensor,x,y+58,hb);});
        for(let segment=0;segment<2;segment++)['oi','mi','li'].forEach((k,i)=>add('sparse-blk-'+k,1172+segment*226,top+180+i*48,hb,segment));
      }
    }
    if(template){
      for(let i=nodes.length-1;i>=0;i--)if(nodes[i].hb===1||nodes[i].segment===1||shared.has(nodes[i].symbol))nodes.splice(i,1);
      nodes.forEach(n=>{n.x+=220;});
      [['ori-kv-flat',20,114],['cmp-kv-flat',246,114],['window',20,184],['selected',246,184],['qk-kv',134,264],['q-flat',20,354],['sparse-bias',246,354],['invalid-block',20,494],['qk-oi-zero',246,494]].forEach(([s,x,y])=>add(s,x,y));
      bands.splice(0,bands.length,{kind:'shared',title:'Shared Work-Item Prep',badge:'1×',meta:'SB0 / SB1',slot:2,left:6,width:446,top:46,height:390},
        {kind:'head-batch',title:'Per-Head-Batch · H0–31 · Template',badge:'×2',meta:'HB0 / HB1 use identical nodes',slot:0,left:472,width:1150,top:46,height:330},
        {kind:'invalid',title:'Invalid 分支',badge:'Neutral',meta:'mi=−3e38 · li=0 · oi=0',slot:2,left:6,width:446,top:448,height:114});
    }
    for(const e of model.edges){
      const froms=nodes.filter(n=>n.symbol===e.s),tos=nodes.filter(n=>n.symbol===e.t);
      for(const from of froms)for(const to of tos){
        if(from.hb!=null&&to.hb!=null&&from.hb!==to.hb)continue;
        const edge={from,to,label:e.label,kind:'data',route:{}};edges.push(edge);from.downstream.push({id:to.id});to.upstream.push({id:from.id});
      }
    }
    return {nodes,edges,bands,trunks:[],dots:[],stages:[],width:template?1650:item.valid?1656:540,height:template?600:item.valid?766:390};
  }

  function edgePath(edge, nodes) {
    const {from,to}=edge,sx=from.x+from.w,sy=from.y+from.h/2,tx=to.x,ty=to.y+to.h/2;
    const obstacles=nodes.filter(n=>n!==from&&n!==to);
    const clear=points=>points.slice(1).every((p,i)=>{const a=points[i];return obstacles.every(n=>!(Math.min(a[0],p[0])<n.x+n.w+3&&Math.max(a[0],p[0])>n.x-3&&Math.min(a[1],p[1])<n.y+n.h+3&&Math.max(a[1],p[1])>n.y-3));});
    const path=p=>p.map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join(' ');
    if(from.x===to.x&&to.y>=from.y+from.h){const p=[[from.x+from.w/2,from.y+from.h],[to.x+to.w/2,to.y]];if(clear(p))return path(p);}
    if(sy===ty&&clear([[sx,sy],[tx,ty]]))return path([[sx,sy],[tx,ty]]);
    const tracks=[...new Set(nodes.flatMap(n=>[n.y-10,n.y+n.h+10]))];
    const candidates=tracks.map(y=>[[sx,sy],[sx+12,sy],[sx+12,y],[tx-12,y],[tx-12,ty],[tx,ty]]).filter(clear);
    const cost=p=>p.slice(1).reduce((v,a,i)=>v+Math.abs(a[0]-p[i][0])+Math.abs(a[1]-p[i][1]),0);
    if(candidates.length)return path(candidates.sort((a,b)=>cost(a)-cost(b))[0]);
    return path([[sx,sy],[sx+12,sy],[sx+12,ty],[tx,ty]]);
  }

  function renderGraphHtml(graph) {
    const ranksHtml = graph.stages.map(s =>
      `<b class="viz2-instance-rank" style="left:${s.x}px">${esc(s.label)}</b>`
    ).join('');

    const bandsHtml = graph.bands.map(b =>
      `<div class="viz2-instance-band" data-band-kind="${esc(b.kind || 'head-batch')}" style="left:${b.left}px;right:auto;width:${b.width}px;top:${b.top}px;height:${b.height}px;--slot-color:var(--intra-slot-${b.slot % 3})">
        <div class="viz2-instance-band__header">
          <strong>${esc(b.title)}</strong>
          ${b.badge ? `<span class="viz2-inst-badge viz2-inst-badge--slot">${esc(b.badge)}</span>` : ''}
          <span class="viz2-instance-band__ticks">${esc(b.meta)}</span>
        </div>
      </div>`
    ).join('');

    const trunksHtml = graph.trunks.map(t =>
      `<path class="csa-inst-trunk" data-kind="${esc(t.kind)}" data-owner="${esc(t.owner)}" d="${t.d}"/>`
    ).join('');

    const dotsHtml = graph.dots.map(d =>
      `<circle class="viz2-inst-bus-dot csa-inst-bus-dot" data-kind="${esc(d.kind)}" data-owner="${esc(d.owner)}" cx="${d.cx}" cy="${d.cy}" r="2.8"/>`
    ).join('');

    const edgesHtml = graph.edges.map((e, idx) =>
      `<path data-csa-edge-idx="${idx}" data-canonical-from="${esc(e.from.title)}" data-canonical-to="${esc(e.to.title)}" data-from-hb="${e.from.hb??''}" data-to-hb="${e.to.hb??''}" data-kind="${esc(e.kind)}" d="${edgePath(e,graph.nodes)}" marker-end="url(#${graph.markerId})"/>`
    ).join('');

    const edgesSvg = `<svg class="viz2-instance-edges" width="${graph.width}" height="${graph.height}" viewBox="0 0 ${graph.width} ${graph.height}" aria-hidden="true">
      <defs>
        <marker id="${graph.markerId}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
          <path d="M0 0L8 4L0 8Z" fill="context-stroke"/>
        </marker>
      </defs>
      ${trunksHtml}
      ${edgesHtml}
      ${dotsHtml}
    </svg>`;

    const nodesHtml = graph.nodes.map(n => {
      const unitAttr = n.unit ? (n.unit.startsWith('AIC') ? ' data-unit="aic"' : ' data-unit="aiv"') : '';
      return `<button type="button" class="viz2-instance-node" data-role="${esc(n.role)}" data-canonical-symbol="${esc(n.title)}" data-canonical-role="${n.role==='operation'?'OP':'TENSOR'}" data-csa-ig-node="${esc(n.id)}" aria-pressed="false" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px">
        <span class="viz2-inst-head">${n.icon ? opIcon(n.icon) : ''}<b>${esc(n.title)}</b>${n.unit ? `<em class="viz2-inst-unit"${unitAttr}>${esc(n.unit)}</em>` : ''}</span>
        <small>${esc(n.note)}</small>
      </button>`;
    }).join('');

    return `${ranksHtml}${bandsHtml}${edgesSvg}${nodesHtml}`;
  }

  function mount(host, options) {
    let scenario = null;
    let itemId = 11;
    let graph = null;
    let memoryView = false;
    let focusId = null;
    let hoverId = null;
    let fitMode = true;
    let autoFocus = false;
    let cameraFrame = 0;
    let destroyed = false;
    let cam = { x: 18, y: 12, scale: 0.72 };
    let drag = null;
    let suppressBlankClick = false;
    let nodeElements = new Map();
    let edgeElements = [];
    let trunkElements = [];
    let dotElements = [];

    host.innerHTML = `<div class="viz2-instance-graph">
      <div class="viz2-instance-toolbar">
        <div class="viz2-instance-toolbar__left">
          <div class="csa-memory-toggle" role="group" aria-label="Instance 布局"><button data-csa-memory="flow" aria-pressed="true">计算流</button><button data-csa-memory="tiers" aria-pressed="false">存储层级</button></div><span data-csa-ig-summary></span>
          <button type="button" class="viz2-preset-btn is-selected" data-csa-ig-preset="valid-window">SB0 滑窗 Valid</button>
          <button type="button" class="viz2-preset-btn" data-csa-ig-preset="valid-cmp">SB1 压缩 Valid</button>
          <button type="button" class="viz2-preset-btn" data-csa-ig-preset="invalid">Invalid 分支</button>
          <button type="button" class="viz2-preset-btn" data-csa-ig-open-pipeline>在因果泳道中查看 ↗</button>
        </div>
        <div class="viz2-instance-tools">
          <button type="button" class="btn btn-ghost btn-sm" data-csa-ig-zoom="out" aria-label="缩小">−</button>
          <output data-csa-ig-scale>72%</output>
          <button type="button" class="btn btn-ghost btn-sm" data-csa-ig-zoom="in" aria-label="放大">＋</button>
          <button type="button" class="btn btn-ghost btn-sm" data-csa-ig-fit>适应</button>
        </div>
      </div>
      <div class="viz2-instance-viewport" tabindex="0" role="region" aria-label="CSA qk_pv 单 Work Item 实例计算图，滚轮缩放、拖拽或方向键平移">
        <div class="viz2-instance-scene" data-csa-ig-scene></div>
      </div>
      <aside class="pto-ide-frame__pane viz2-pi-inspector" data-csa-ig-inspector hidden></aside>
    </div>`;

    if(options.template){
      host.classList.add('csa-canonical-template');
      host.querySelector('.viz2-instance-viewport').setAttribute('aria-label','Structure 计算图，滚轮缩放、拖拽或方向键平移');
      host.querySelector('[data-csa-ig-fit]').textContent='Fit to View';
      host.querySelectorAll('[data-csa-ig-preset],.csa-memory-toggle').forEach(e=>e.hidden=true);
    }
    const summaryEl = host.querySelector('[data-csa-ig-summary]');
    const viewport = host.querySelector('.viz2-instance-viewport');
    const scene = host.querySelector('[data-csa-ig-scene]');
    const scaleOut = host.querySelector('[data-csa-ig-scale]');
    const inspector = host.querySelector('[data-csa-ig-inspector]');

    function applyCamera() {
      scene.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.scale})`;
      scaleOut.textContent = `${Math.round(cam.scale * 100)}%`;
    }

    function manualCamera() {
      autoFocus = false;
      cancelAnimationFrame(cameraFrame);
      scene.style.transition = 'none';
    }

    // Inspect a local operation together with its operands/results. Shared inputs can
    // span the whole kernel; retain the nearest connected nodes at a readable scale.
    function focusContext() {
      const selected = graph?.nodes.find(n => n.id === focusId);
      if (!selected || !viewport.clientWidth || !viewport.clientHeight) return;
      const ids = new Set([selected.id]);
      const operations = new Set(selected.role === 'operation' ? [selected.id] : []);
      graph.edges.forEach(e => {
        if (e.from.id === selected.id || e.to.id === selected.id) {
          ids.add(e.from.id); ids.add(e.to.id);
          if (e.from.role === 'operation') operations.add(e.from.id);
          if (e.to.role === 'operation') operations.add(e.to.id);
        }
      });
      const directIds = new Set(ids);
      graph.edges.forEach(e => {
        if (operations.has(e.from.id) || operations.has(e.to.id)) {
          ids.add(e.from.id); ids.add(e.to.id);
        }
      });
      const padding = 18, minScale = .82;
      const bounds = nodes => ({
        left: Math.min(...nodes.map(n => n.x)) - 8,
        top: Math.min(...nodes.map(n => n.y)) - 16,
        right: Math.max(...nodes.map(n => n.x + n.w)) + 16,
        bottom: Math.max(...nodes.map(n => n.y + n.h)) + 22,
      });
      const scaleFor = b => Math.min(1.08,
        (viewport.clientWidth - padding * 2) / (b.right - b.left),
        (viewport.clientHeight - padding * 2) / (b.bottom - b.top));
      let core = graph.nodes.filter(n => ids.has(n.id));
      if (scaleFor(bounds(core)) < minScale) {
        const distance = n => Math.hypot(n.x + n.w/2 - selected.x - selected.w/2, n.y + n.h/2 - selected.y - selected.h/2);
        const nearby = core.filter(n => n !== selected).sort((a,b) => Number(directIds.has(b.id)) - Number(directIds.has(a.id)) || distance(a) - distance(b));
        core = [selected];
        for (const n of nearby) if (scaleFor(bounds([...core,n])) >= minScale) core.push(n);
      }
      const b = bounds(core), scale = Math.max(minScale, scaleFor(b));
      scene.dataset.focusContext = JSON.stringify(core.map(n => n.id));
      fitMode = false;
      scene.style.transition = '';
      cam = {scale, x: viewport.clientWidth/2 - (b.left+b.right)/2*scale,
        y: viewport.clientHeight/2 - (b.top+b.bottom)/2*scale};
      applyCamera();
    }

    function reframe() {
      cancelAnimationFrame(cameraFrame);
      cameraFrame = requestAnimationFrame(() => {
        if (destroyed || !viewport.clientWidth || !viewport.clientHeight) return;
        if (focusId && autoFocus) focusContext();
        else if (fitMode) fit(false);
      });
    }

    function zoomAt(factor, mx, my) {
      if (!graph) return;
      manualCamera();
      fitMode = false;
      const next = Math.max(0.25, Math.min(2.4, cam.scale * factor));
      const ratio = next / cam.scale;
      cam = {
        scale: next,
        x: mx - (mx - cam.x) * ratio,
        y: my - (my - cam.y) * ratio,
      };
      applyCamera();
    }

    function fit(manual = true) {
      if (manual) manualCamera();
      if (!graph || !viewport.clientWidth || !viewport.clientHeight) return;
      fitMode = true;
      const sx = (viewport.clientWidth - 28) / graph.width;
      const sy = (viewport.clientHeight - 28) / graph.height;
      const s = Math.max(0.1, Math.min(1.05, Math.min(sx, sy)));
      cam = {
        scale: s,
        x: Math.max(12, Math.round((viewport.clientWidth - graph.width * s) / 2)),
        y: Math.max(12, Math.round((viewport.clientHeight - graph.height * s) / 2)),
      };
      applyCamera();
    }

    function paintHighlights() {
      if (!graph) return;
      const activeId = focusId || hoverId;
      const hasFocus = !!activeId;
      const relatedNodes = new Set();
      const relatedEdges = new Set();

      if (activeId) {
        relatedNodes.add(activeId);
        graph.edges.forEach((e, idx) => {
          if (e.from.id === activeId || e.to.id === activeId) {
            relatedEdges.add(idx);
            relatedNodes.add(e.from.id);
            relatedNodes.add(e.to.id);
          }
        });
      }

      // Include operands and outputs of directly connected operations as context.
      const operations = new Set(graph.nodes.filter(n => relatedNodes.has(n.id) && n.role === 'operation').map(n => n.id));
      graph.edges.forEach((e,idx) => {
        if (operations.has(e.from.id) || operations.has(e.to.id)) {
          relatedEdges.add(idx); relatedNodes.add(e.from.id); relatedNodes.add(e.to.id);
        }
      });
      scene.classList.toggle('has-focus', hasFocus);
      nodeElements.forEach((el, id) => {
        el.setAttribute('aria-pressed', String(focusId === id));
        el.classList.toggle('is-related', hasFocus && relatedNodes.has(id));
      });
      edgeElements.forEach((el, idx) => {
        el.classList.toggle('is-related', relatedEdges.has(idx));
      });
      trunkElements.forEach(el => {
        const owner = el.dataset.owner;
        const on = hasFocus && (owner === activeId || graph.edges.some((e, i) => relatedEdges.has(i) && e.from.id === owner));
        el.classList.toggle('is-related', on);
      });
      dotElements.forEach(el => {
        const owner = el.dataset.owner;
        const on = hasFocus && (owner === activeId || relatedNodes.has(owner));
        el.classList.toggle('is-related', on);
      });
    }

    const tensorStage = global.PtoCsaTensorStage.mount(host.querySelector('.viz2-instance-graph'), {
      onClose() {
        focusId=null; hoverId=null; autoFocus=false; fitMode=true;
        delete scene.dataset.focusContext;
        paintHighlights(); reframe();
      }, onResize:reframe,
    });
    function syncInspector() {
      inspector.hidden=true;
      const node=focusId ? graph?.nodes.find(n=>n.id===focusId) : null;
      nodeElements.forEach((el,id)=>el.classList.toggle('tensor-anchor',id===focusId));
      if(node) {
        autoFocus=true;
        tensorStage.open(node,currentItem());
        reframe();
      } else tensorStage.close();
    }
    function memoryLayout(g) {
      const labels=['GM (In)','L1','L0A / L0B','L0C','UB','GM (Out)'],xs=[26,250,474,698,922,1370],counts=Array.from({length:6},()=>[0,0]);
      const tier=n=>['q-flat','ori-kv-flat','cmp-kv-flat','sparse-bias'].includes(n.symbol)?0:
        ['window','selected','qk-kv','q-view','qk-q-tile'].includes(n.symbol)?1:
        ['qk','pv'].includes(n.symbol)?2:['qk-raw','qk-oi'].includes(n.symbol)?3:
        /^(sparse-blk-|partial-write|invalid-block)/.test(n.symbol)?5:4;
      for(const n of g.nodes){const col=tier(n),lane=col>=4?(n.hb||0):0;n.x=xs[col]+lane*224;n.y=78+counts[col][lane]++*64;n.w=200;n.h=48;}
      g.stages=labels.map((label,i)=>({label,x:xs[i]}));g.bands=[];g.trunks=[];g.dots=[];
      g.width=1820;g.height=Math.max(...counts.flat())*64+110;
      return g;
    }

    function currentItem() {
      if (!scenario) return null;
      return scenario.byId.get(itemId) || scenario.items[0];
    }

    function redraw(refit = false) {
      const item = currentItem();
      if (!item) return;
      const work = global.PtoCsaQkWork;
      const detail = work.getWorkItemDetails(item.id, scenario.queue, scenario.blockCount);
      graph = buildGraph(options.template?{...item,valid:true}:item,!!options.template);
      graph.markerId=options.template?'csa-template-arrow':'csa-instance-arrow';
      if(options.template) graph=global.PtoCsaStructureGraph.layout(graph);
      if(memoryView) graph=memoryLayout(graph);
      summaryEl.textContent = options.template?'qk_pv · 源码模板 · L221–314 · OP / Tensor 与 Instance 逐一对应':`qk_pv 实例计算图 · Work Item ${item.id} (Q${item.token} / SB${item.sparseBlock} · Lane ${detail.block} Iter ${detail.iteration}) · ${item.valid ? '2 Head Batches · 4×H_TILE=16' : 'Invalid 中性路径'}`;
      scene.style.width = `${graph.width}px`;
      scene.style.height = `${graph.height}px`;
      scene.innerHTML = options.template?global.PtoCsaStructureGraph.render(graph):renderGraphHtml(graph);
      scene.classList.toggle('is-memory-layout',memoryView);
      if(memoryView){
        scene.querySelectorAll('.viz2-instance-rank').forEach(e=>e.classList.add('csa-memory-tier-label'));
        scene.insertAdjacentHTML('beforeend',graph.stages.slice(1).map(s=>`<i class="csa-memory-divider" style="left:${s.x-14}px"></i>`).join(''));
        scene.classList.add('is-memory-layout');
      }
      const hbNodes=[...scene.querySelectorAll('[data-csa-ig-node]')].filter(e=>/hb[01]/.test(e.dataset.csaIgNode));
      hbNodes.forEach(e=>{e.dataset.tensorLoop='hb';if(/hb1/.test(e.dataset.csaIgNode))e.classList.add('tensor-loop-repeat');});
      if(hbNodes.length&&!options.template)scene.insertAdjacentHTML('beforeend',`<div class="tensor-loop-bracket" data-tensor-loop="hb" style="left:268px;top:${memoryView?graph.height-14:24}px;width:440px"><span>HB0–HB1 · ×2</span></div>`);
      global.PtoCsaTensorLoops?.bind(scene);


      nodeElements = new Map([...scene.querySelectorAll('[data-csa-ig-node]')].map(el => [el.dataset.csaIgNode, el]));
      edgeElements = [...scene.querySelectorAll('[data-csa-edge-idx]')];
      trunkElements = [...scene.querySelectorAll('.csa-inst-trunk')];
      dotElements = [...scene.querySelectorAll('.csa-inst-bus-dot')];

      paintHighlights();
      syncInspector();
      if (refit) reframe();
      else applyCamera();
    }

    host.addEventListener('click', event => {
      const layoutButton=event.target.closest('[data-csa-memory]');
      if(layoutButton){memoryView=layoutButton.dataset.csaMemory==='tiers';host.querySelectorAll('[data-csa-memory]').forEach(b=>b.setAttribute('aria-pressed',String(b===layoutButton)));redraw(true);return;}

      const presetBtn = event.target.closest('[data-csa-ig-preset]');
      if (presetBtn && scenario) {
        const mode = presetBtn.dataset.csaIgPreset;
        const found = mode === 'valid-window'
          ? scenario.items.find(it => it.valid && it.sparseBlock === 0)
          : mode === 'valid-cmp'
            ? scenario.items.find(it => it.valid && it.sparseBlock > 0)
            : scenario.items.find(it => !it.valid);
        if (found) {
          itemId = found.id;
          focusId = null;
          hoverId = null;
          host.querySelectorAll('[data-csa-ig-preset]').forEach(b => b.classList.toggle('is-selected', b === presetBtn));
          options.onSelectItem?.(found.id);
          redraw(true);
        }
        return;
      }
      if (event.target.closest('[data-csa-ig-open-pipeline]')) {
        options.onOpenPipeline?.(itemId);
        return;
      }
      const zoomBtn = event.target.closest('[data-csa-ig-zoom]');
      if (zoomBtn) {
        const factor = zoomBtn.dataset.csaIgZoom === 'in' ? 1.25 : 1 / 1.25;
        zoomAt(factor, viewport.clientWidth / 2, viewport.clientHeight / 2);
        return;
      }
      if (event.target.closest('[data-csa-ig-fit]')) { fit(); return; }
      if (event.target.closest('[data-csa-ig-close]')) {
        focusId = null;
        paintHighlights();
        syncInspector();
        return;
      }
      const srcBtn = event.target.closest('[data-csa-ig-source]');
      if (srcBtn) {
        const [f, a, z] = srcBtn.dataset.csaIgSource.split(':');
        options.onSource?.(f, Number(a), Number(z));
        return;
      }
      const jumpBtn = event.target.closest('[data-csa-ig-jump]');
      if (jumpBtn && graph) {
        const target = graph.nodes.find(n => n.id === jumpBtn.dataset.csaIgJump);
        if (target) {
          focusId = target.id;
          const nextScale = Math.max(cam.scale, 0.78);
          fitMode = false;
          cam = {
            scale: nextScale,
            x: viewport.clientWidth / 2 - (target.x + target.w / 2) * nextScale,
            y: viewport.clientHeight / 2 - (target.y + target.h / 2) * nextScale,
          };
          applyCamera();
          paintHighlights();
          syncInspector();
        }
        return;
      }
      const nodeBtn = event.target.closest('[data-csa-ig-node]');
      if (nodeBtn) {
        const id = nodeBtn.dataset.csaIgNode;
        focusId = focusId === id ? null : id;
        paintHighlights();
        syncInspector();
        return;
      }
      if (!event.target.closest('button') && event.target.closest('.viz2-instance-viewport')) {
        if (suppressBlankClick) { suppressBlankClick = false; return; }
        if (focusId) {
          focusId = null;
          paintHighlights();
          syncInspector();
        }
      }
    });

    scene.addEventListener('pointerover', event => {
      const btn = event.target.closest('[data-csa-ig-node]');
      const next = btn?.dataset.csaIgNode || null;
      if (next !== hoverId) {
        hoverId = next;
        paintHighlights();
      }
    });
    scene.addEventListener('pointerleave', () => {
      if (hoverId !== null) {
        hoverId = null;
        paintHighlights();
      }
    });

    viewport.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('button')) return;
      suppressBlankClick = false;
      drag = {
        x: event.clientX,
        y: event.clientY,
        camX: cam.x,
        camY: cam.y,
        pid: event.pointerId,
        moved: false,
      };
      viewport.setPointerCapture(event.pointerId);
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag || drag.pid !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      manualCamera();
      fitMode = false;
      cam.x = drag.camX + dx;
      cam.y = drag.camY + dy;
      applyCamera();
    });
    const endDrag = () => {
      if (drag?.moved) suppressBlankClick = true;
      drag = null;
    };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
    viewport.addEventListener('lostpointercapture', endDrag);

    // Direct mouse-wheel & trackpad pinch zoom centered on cursor (aligned with PA Instance Graph)
    viewport.addEventListener('wheel', event => {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1;
      const delta = Math.max(-0.28, Math.min(0.28, -event.deltaY * unit * 0.0022));
      zoomAt(Math.exp(delta), event.clientX - rect.left, event.clientY - rect.top);
    }, { passive: false });

    viewport.addEventListener('keydown', event => {
      if (event.key === 'Escape' && focusId) {
        focusId = null;
        paintHighlights();
        syncInspector();
        return;
      }
      if (event.target !== viewport) return;
      const step = { ArrowLeft: [48, 0], ArrowRight: [-48, 0], ArrowUp: [0, 48], ArrowDown: [0, -48] }[event.key];
      if (!step) return;
      event.preventDefault();
      manualCamera();
      fitMode = false;
      cam.x += step[0];
      cam.y += step[1];
      applyCamera();
    });

    const observer = new ResizeObserver(() => {
      if (!host.hidden) reframe();
    });
    observer.observe(viewport);
    const onWindowResize = () => {
      if(focusId) autoFocus=true;
      else fitMode=true;
      reframe();
    };
    global.addEventListener('resize',onWindowResize);

    return {
      update(nextScenario, preferredItemId) {
        if(!nextScenario){tensorStage.refresh();return;}
        const prevItemId = itemId;
        const prevScenario = scenario;
        scenario = nextScenario;
        if (preferredItemId != null && scenario?.byId.has(preferredItemId)) {
          itemId = preferredItemId;
        } else if (!scenario?.byId.has(itemId)) {
          const def = scenario?.items.find(it => it.valid && it.sparseBlock > 0) || scenario?.items[0];
          if (def) itemId = def.id;
        }
        const item = currentItem();
        if (item) {
          const activePreset = !item.valid ? 'invalid' : item.sparseBlock === 0 ? 'valid-window' : 'valid-cmp';
          host.querySelectorAll('[data-csa-ig-preset]').forEach(b =>
            b.classList.toggle('is-selected', b.dataset.csaIgPreset === activePreset)
          );
        }
        if (prevItemId !== itemId || prevScenario !== scenario) {
          focusId = null;
          hoverId = null;
        }
        redraw(prevItemId !== itemId || prevScenario !== scenario);
      },
      fit:reframe,
      getSelection() { return graph?.nodes.find(n=>n.id===focusId)?.symbol || null; },
      selectSymbol(symbol) {
        let node=graph?.nodes.find(n=>n.symbol===symbol);
        if(!node && !options.template) {
          const windowBranch=['window','ori-kv-flat'].includes(symbol);
          const compressedBranch=['selected','cmp-kv-flat'].includes(symbol);
          const invalidBranch=['invalid-block','qk-oi-zero'].includes(symbol);
          const item=scenario.items.find(it=>it.valid!==invalidBranch && (windowBranch?it.sparseBlock===0:compressedBranch?it.sparseBlock>0:true));
          if(item){itemId=item.id;options.onSelectItem?.(item.id);redraw(true);node=graph.nodes.find(n=>n.symbol===symbol);}
        }
        if(node){focusId=node.id;hoverId=null;paintHighlights();syncInspector();}
      },
      destroy(){global.removeEventListener('resize',onWindowResize);destroyed=true;cancelAnimationFrame(cameraFrame);observer.disconnect();tensorStage.destroy();},
    };
  }

  global.PtoCsaInstanceGraph = Object.freeze({ mount });
})(window);
