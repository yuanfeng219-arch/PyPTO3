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
      if(op)n.note=({'q-view':'q_flat → 32 head rows',window:'SB0 · page-contiguous read',selected:`SB${item.sparseBlock||1} · 选择列表逐槽读取`,qk:'Q × Kᵀ · FP32',score:'SOFTMAX_SCALE + sparse_bias','row-max':'row-wise max · 8 → 1',exp:'exp(scores − row max)','row-sum':'row-wise sum · 8 → 1',pv:'exp BF16 × shared KV','partial-write':'H_TILE=16 · mi / li / oi','invalid-block':'mi=−3e38 · li=0 · oi=0'}[symbol]||n.note);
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
    const fallback=item.valid&&item.sparseBlock>0&&global.PtoCsaTensorStage.describe({title:'qk_kv'},item).sourceRows.some(r=>r.fallback);
    if(fallback&&!template){const n=add('ori-kv-flat',20,34);n.id='kv-fallback';n.note='无效槽 · 原始 KV 行 0 填充';}
    for(const e of model.edges){
      const froms=nodes.filter(n=>n.symbol===e.s),tos=nodes.filter(n=>n.symbol===e.t);
      for(const from of froms)for(const to of tos){
        if(from.hb!=null&&to.hb!=null&&from.hb!==to.hb)continue;
        const edge={from,to,label:e.label,kind:'data',route:{}};edges.push(edge);from.downstream.push({id:to.id});to.upstream.push({id:from.id});
      }
    }
    if(fallback){const from=nodes.find(n=>n.symbol==='ori-kv-flat'),to=nodes.find(n=>n.symbol==='qk-kv');edges.push({from,to,label:'无效槽 · 行 0 填充',kind:'fallback',route:{}});}
    return {nodes,edges,bands,trunks:[],dots:[],stages:[],width:template?1650:item.valid?1656:540,height:template?600:item.valid?766:390};
  }

  function edgePath(edge, nodes) {
    const {from,to}=edge,sx=from.x+from.w,sy=from.y+from.h/2,tx=to.x,ty=to.y+to.h/2;
    const obstacles=nodes.filter(n=>n!==from&&n!==to);
    const clear=points=>points.slice(1).every((p,i)=>{const a=points[i];return obstacles.every(n=>!(Math.min(a[0],p[0])<n.x+n.w+3&&Math.max(a[0],p[0])>n.x-3&&Math.min(a[1],p[1])<n.y+n.h+3&&Math.max(a[1],p[1])>n.y-3));});
    const path=p=>p.map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join(' ');
    if(from.x===to.x&&to.y>=from.y+from.h){const p=[[from.x+from.w/2,from.y+from.h],[to.x+to.w/2,to.y]];if(clear(p))return path(p);}
    if(sy===ty&&clear([[sx,sy],[tx,ty]]))return path([[sx,sy],[tx,ty]]);
    const tracks=[...new Set(nodes.flatMap(n=>[n.y-(global.PtoStoryGraph?28:10),n.y+n.h+10]))];
    const candidates=tracks.map(y=>[[sx,sy],[sx+12,sy],[sx+12,y],[tx-12,y],[tx-12,ty],[tx,ty]]).filter(clear);
    const cost=p=>p.slice(1).reduce((v,a,i)=>v+Math.abs(a[0]-p[i][0])+Math.abs(a[1]-p[i][1]),0);
    if(candidates.length)return path(candidates.sort((a,b)=>cost(a)-cost(b))[0]);
    return path([[sx,sy],[sx+12,sy],[sx+12,ty],[tx,ty]]);
  }

  function renderGraphHtml(graph) {
    const ranksHtml = graph.stages.map(s =>
      `<b class="viz2-instance-rank" style="left:${s.x}px"${s.title?` title="${esc(s.title)}"`:''}>${esc(s.label)}${s.layout?`<em class="csa-memory-tier-layout">· layout ${esc(s.layout)}</em>`:''}</b>`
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
      if (global.PtoStoryGraph) {
        const label = [n.title,n.unit,n.note].filter(Boolean).join(' · ');
        const icon = global.PtoCsaStructureGraph.icons[n.symbol];
        return `<button type="button" class="viz2-instance-node story-instance" data-role="${n.role}" data-canonical-symbol="${esc(n.title)}" data-canonical-role="${icon?'OP':'TENSOR'}" data-csa-ig-node="${esc(n.id)}" aria-label="${esc(label)}" aria-pressed="false" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px">
          ${global.PtoStoryGraph.glyph(n,icon,n.note)}
          ${n.unit?`<span class="story-unit"${unitAttr}>${esc(n.unit)}</span>`:''}
          ${icon?`<span class="story-note">${esc(n.note)}</span>`:''}
        </button>`;
      }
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
    let kvInvestigation = false;
    let graph = null;
    const memoryView = !options.template;
    let focusId = null;
    let hoverId = null;
    let fitMode = true;
    let autoFocus = false;
    let precisionEntryCamera = false, precisionSessionCamera = false;
    let cameraFrame = 0;
    let destroyed = false;
    let cam = { x: 18, y: 12, scale: 0.72 };
    let drag = null;
    let suppressBlankClick = false;
    let nodeElements = new Map();
    let edgeElements = [];
    let trunkElements = [];
    let dotElements = [];

    // Paged Attention Graph's zoom dock, hosted inside the visible viewport.
    host.innerHTML = `<div class="viz2-instance-graph">
      <div class="viz2-instance-viewport" tabindex="0" role="region" aria-label="CSA qk_pv 单 Work Item 实例计算图，滚轮缩放、拖拽或方向键平移">
        <div class="viz2-instance-scene" data-csa-ig-scene></div>
        ${global.PtoStoryGraph ? global.PtoStoryGraph.zoomDock() : `<nav class="graph-zoom-dock kf-pa-map__tools" data-liquid-glass="control" aria-label="画布缩放">
          <button type="button" class="btn btn-ghost btn-sm" data-csa-ig-zoom="out" aria-label="缩小" title="缩小当前计算图"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 12h14"/></svg></button>
          <output data-csa-ig-scale aria-label="缩放比例">72%</output>
          <button type="button" class="btn btn-ghost btn-sm" data-csa-ig-zoom="in" aria-label="放大" title="放大当前计算图"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
          <span aria-hidden="true"></span><button type="button" class="btn btn-ghost btn-sm" data-csa-ig-fit title="在当前可用画布内显示完整计算图">Fit to View</button>
        </nav>`}
      </div>
      <aside class="pto-ide-frame__pane viz2-pi-inspector" data-csa-ig-inspector hidden></aside>
    </div>`;

    if(options.template){
      host.classList.add('csa-canonical-template');
      host.querySelector('.viz2-instance-viewport').setAttribute('aria-label','Structure 计算图，滚轮缩放、拖拽或方向键平移');
      if(!global.PtoStoryGraph)host.querySelector('[data-csa-ig-fit]').textContent='Fit to View';
    }
    if (global.PtoStoryGraph) {
      const scaleBar = host.closest('#csaExplorer')?.querySelector('[data-csa-graph-scale-bar]');
      scaleBar?.setAttribute('data-story-flat','');
    }
    const viewport = host.querySelector('.viz2-instance-viewport');
    const scene = host.querySelector('[data-csa-ig-scene]');
    const scaleOut = host.querySelector('[data-csa-ig-scale]');
    const inspector = host.querySelector('[data-csa-ig-inspector]');

    function applyCamera() {
      scene.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.scale})`;
      if (global.PtoStoryGraph) {
        const detail = cam.scale < .55 ? 'map' : cam.scale < .82 ? 'summary' : 'full';
        if (scene.dataset.detail !== detail) scene.dataset.detail = detail;
      }
      scaleOut.textContent = `${Math.round(cam.scale * 100)}%`;
    }

    function manualCamera() {
      precisionEntryCamera = false;
      autoFocus = false;
      cancelAnimationFrame(cameraFrame);
      scene.style.transition = 'none';
    }

    // The shared Tensor drawer covers the right edge of the viewport. Focus and
    // Fit to View use only the still-visible left area so a selected node and
    // its 1-hop context can never sit underneath the drawer.
    function drawerWidth() {
      const panel = host.querySelector('.csa-tensor-stage.is-open');
      if (!panel) return 0;
      const gap = global.PtoStoryGraph ? parseFloat(getComputedStyle(panel).right) || 0 : 0;
      return panel.getBoundingClientRect().width + gap;
    }
    function toolbarBottom() {
      if (!global.PtoStoryGraph) return 0;
      const toolbar = host.closest('#csaExplorer')?.querySelector('.csa-toolbar');
      if (!toolbar || !toolbar.offsetHeight) return 0;
      return Math.max(0, toolbar.getBoundingClientRect().bottom - viewport.getBoundingClientRect().top);
    }
    function usableWidth() {
      return Math.max(160, viewport.clientWidth - drawerWidth());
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
      const top = toolbarBottom(), padding = 18, reservedBottom = 76, minScale = precisionEntryCamera || .82, width = usableWidth();
      const bounds = nodes => ({
        left: Math.min(...nodes.map(n => n.x)) - 8,
        top: Math.min(...nodes.map(n => n.y)) - 16,
        right: Math.max(...nodes.map(n => n.x + n.w)) + 16,
        bottom: Math.max(...nodes.map(n => n.y + n.h)) + 22,
      });
      const scaleFor = b => Math.min(1.08,
        (width - padding * 2) / (b.right - b.left),
        (viewport.clientHeight - top - reservedBottom - padding * 2) / (b.bottom - b.top));
      const kvFocus=selected.symbol==='qk-kv'||['window','selected'].includes(selected.symbol);
      let core = graph.nodes.filter(n => kvFocus?['ori-kv-flat','cmp-kv-flat','window','selected','qk-kv'].includes(n.symbol):ids.has(n.id));
      if(kvFocus){const b=bounds(core),scale=Math.max(.25,scaleFor(b));scene.dataset.focusContext=JSON.stringify(core.map(n=>n.id));fitMode=false;cam={scale,x:width/2-(b.left+b.right)/2*scale,y:(top+viewport.clientHeight-reservedBottom)/2-(b.top+b.bottom)/2*scale};applyCamera();return;}
      if (scaleFor(bounds(core)) < minScale) {
        const distance = n => Math.hypot(n.x + n.w/2 - selected.x - selected.w/2, n.y + n.h/2 - selected.y - selected.h/2);
        const nearby = core.filter(n => n !== selected).sort((a,b) => Number(directIds.has(b.id)) - Number(directIds.has(a.id)) || distance(a) - distance(b));
        core = [selected];
        for (const n of nearby) if (scaleFor(bounds([...core,n])) >= minScale) core.push(n);
      }
      const b = bounds(core), scale = precisionEntryCamera || Math.max(minScale, scaleFor(b));
      scene.dataset.focusContext = JSON.stringify(core.map(n => n.id));
      fitMode = false;
      scene.style.transition = '';
      cam = {scale, x: width/2 - (b.left+b.right)/2*scale,
        y: (top+viewport.clientHeight-reservedBottom)/2 - (b.top+b.bottom)/2*scale};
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
      const next = Math.max(0.03, Math.min(2.4, cam.scale * factor));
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
      const width = usableWidth();
      const sx = (width - 28) / graph.width;
      const top = toolbarBottom();
      const sy = (viewport.clientHeight - top - 100) / graph.height;
      const s = Math.max(0.03, Math.min(1.05, Math.min(sx, sy)));
      cam = {
        scale: s,
        x: Math.max(12, Math.round((width - graph.width * s) / 2)),
        y: top + Math.max(12, Math.round((viewport.clientHeight - top - 76 - graph.height * s) / 2)),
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
      const item=currentItem(),hasFallback=item.valid&&global.PtoCsaTensorStage.describe({title:'qk_kv'},item).sourceRows.some(r=>r.fallback);
      const inactive=n=>options.template&&(n.symbol==='ori-kv-flat'?item.sparseBlock!==0&&!hasFallback:n.symbol==='window'?item.sparseBlock!==0:['cmp-kv-flat','selected'].includes(n.symbol)?item.sparseBlock===0:false);
      graph.nodes.forEach(n=>nodeElements.get(n.id)?.classList.toggle('is-inactive-kv-path',inactive(n)));
      edgeElements.forEach((el,i)=>el.classList.toggle('is-inactive-kv-path',inactive(graph.edges[i].from)||inactive(graph.edges[i].to)));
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
      onOpenPipeline:options.onOpenPipeline?()=>options.onOpenPipeline(currentItem().id):undefined,
      onClose() {
        focusId=null; hoverId=null; autoFocus=false; precisionEntryCamera=false; precisionSessionCamera=false; fitMode=true;
        delete scene.dataset.focusContext;
        paintHighlights(); reframe();
      }, onResize:reframe,
      onSelectBlock(sb){
        const current=currentItem(),found=scenario?.items.find(it=>it.token===current.token&&it.sparseBlock===sb);
        if(!found)return;
        itemId=found.id;kvInvestigation=true;hoverId=null;
        options.onSelectItem?.(found.id);
        focusId=options.template||found.valid?'kv-l1':'invalid-block';
        redraw(true);
      },
    });
    function syncInspector() {
      inspector.hidden=true;
      const node=focusId ? graph?.nodes.find(n=>n.id===focusId) : null;
      nodeElements.forEach((el,id)=>el.classList.toggle('tensor-anchor',id===focusId));
      if(node) {
        if(!precisionSessionCamera||precisionEntryCamera)autoFocus=true;
        tensorStage.open(kvInvestigation?{id:'kv-l1',title:'qk_kv',role:'activation'}:node,currentItem());
        reframe();
      } else tensorStage.close();
    }
    // Storage levels keep the six-tier order; each tier states the layout its
    // Tensors use. A level may accept more than one format (GM ND/DN, L1 NZ/ZN,
    // UB ND/DN), so the label names the formats instead of pinning one.
    const memoryTiers=[
      {label:'GM (In)',layout:'ND',x:26,
        tip:'GM 输入为扁平 Tensor 视图：q_flat / ori_kv_flat / cmp_kv_flat / sparse_bias 在 ptoas 中均为 layout=nd；NZ 仅用于 tile。'},
      {label:'L1',layout:'NZ / ZN',x:250,
        tip:'L1 Mat tile：qk_kv / qk_q_tile 为 blayout=col_major + slayout=row_major（NZ），QK 的 Kᵀ 转置副本为 row_major + col_major（ZN）；fractal 512B → BF16 16×16 分形。文档允许 flat ND 暂存（slayout=none_box），本 kernel 未使用。'},
      {label:'L0A / L0B',layout:'分形 16×16',x:474,
        tip:'L0A Left：blayout=row_major / slayout=row_major；L0B Right：blayout=row_major / col_major；fractal=512B → BF16 16×16 分形（本 kernel TEXTRACT 路径）。该路径未出现 col_major / row_major 的 Left，因此不把 L0A 记为 NZ；NZ / ZN 命名在此路径待确认。'},
      {label:'L0C',layout:'NZ',x:698,
        tip:'L0C 累加器为 Acc tile：blayout=col_major + slayout=row_major，fractal 1024B → FP32 16×16 分形。'},
      {label:'UB',layout:'ND / DN',x:922,
        tip:'UB 为 Vec tile：主体 row_major + slayout=none_box（无内层分形，扁平 ND）；逐行 mi / li 为 col_major 单列（源视图 layout=dn）。'},
      {label:'GM (Out)',layout:'ND / DN',x:1370,
        tip:'输出视图按 Tensor 各自 stride：sparse_blk_oi 为 nd（stride [512,1]），sparse_blk_mi / li 为 dn（stride [1,tblk]）；同层不固定单一格式。'},
    ];
    function memoryLayout(g) {
      // Reserve a strip above each glyph for unit and precision labels.
      const width=1820,pitch=global.PtoStoryGraph?84:58,nodeH=48,gap=20;
      const tier=n=>['q-flat','ori-kv-flat','cmp-kv-flat','sparse-bias'].includes(n.symbol)?0:
        ['window','selected','qk-kv','q-view','qk-q-tile'].includes(n.symbol)?1:
        ['qk','pv'].includes(n.symbol)?2:['qk-raw','qk-oi'].includes(n.symbol)?3:
        /^(sparse-blk-|partial-write|invalid-block)/.test(n.symbol)?5:4;
      // Shared objects stay single-copy; every real HB iteration gets its own
      // complete six-tier band, so HB0/HB1 are separated as whole groups instead
      // of sharing a tier column. Invalid items have no HB multiplicity and get
      // no band at all rather than a fabricated one.
      const hasHb=g.nodes.some(n=>n.hb!=null);
      const groups=hasHb?[
        {key:'shared',kind:'shared',title:'Work-Item Shared · 1 份',badge:'',meta:'Q / KV / Bias · HB0/HB1 共用',slot:2,header:36,left:6,width:480,nodes:[]},
        {key:'hb0',kind:'head-batch',title:'Head Batch 0 · H0–31',badge:'HB0',meta:'H_TILE=16 · 2 段',slot:0,header:36,left:226,width:1588,nodes:[]},
        {key:'hb1',kind:'head-batch',title:'Head Batch 1 · H32–63',badge:'HB1',meta:'H_TILE=16 · 2 段',slot:1,header:36,left:226,width:1588,nodes:[]},
      ]:null;
      if(groups){const byKey=new Map(groups.map(group=>[group.key,group]));g.nodes.forEach(n=>byKey.get(n.hb==null?'shared':`hb${n.hb}`).nodes.push(n));}
      const bands=[];let top=46;
      const place=group=>{
        const byTier=new Map();
        group.nodes.forEach(n=>{const col=tier(n);if(!byTier.has(col))byTier.set(col,[]);byTier.get(col).push(n);});
        let maxRow=0;
        byTier.forEach((list,col)=>{
          const slots=[];
          if(col===4&&list.length>1)list.forEach((n,i)=>slots.push([Math.floor(i/2),i%2]));
          else if(col===5){
            // H_TILE segments are not new iterations: keep both output segments
            // inside the same HB group, one lane each, aligned by output row.
            const plain=list.filter(n=>n.segment==null),segs=[0,1].map(seg=>list.filter(n=>n.segment===seg));
            plain.forEach((n,i)=>slots.push([i,0]));
            segs.forEach((segNodes,seg)=>segNodes.forEach((n,j)=>slots.push([plain.length+j,seg])));
          }else list.forEach((n,i)=>slots.push([i,0]));
          list.forEach((n,i)=>{
            const [row,lane]=slots[i];
            n.x=memoryTiers[col].x+lane*224;n.w=200;n.h=nodeH;
            n.layoutRow=row;maxRow=Math.max(maxRow,row);
          });
        });
        const labelSpace=global.PtoStoryGraph?24:0;
        group.nodes.forEach(n=>{n.y=top+group.header+labelSpace+n.layoutRow*pitch;delete n.layoutRow;});
        const height=group.header+labelSpace+maxRow*pitch+nodeH+8;
        if(group.kind)bands.push({kind:group.kind,group:group.key,title:group.title,badge:group.badge,meta:group.meta,slot:group.slot,left:group.left??6,width:group.width||width-14,top,height});
        top+=height+gap;
      };
      if(groups)groups.forEach(place);else place({key:'all',header:36,nodes:g.nodes});
      g.stages=memoryTiers.map(t=>({label:t.label,layout:t.layout,title:t.tip,x:t.x}));
      g.bands=bands;g.trunks=[];g.dots=[];
      g.width=width;g.height=top-gap+26;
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

      scene.style.width = `${graph.width}px`;
      scene.style.height = `${graph.height}px`;
      scene.innerHTML = options.template?global.PtoCsaStructureGraph.render(graph):renderGraphHtml(graph);
      if(options.template){for(const symbol of ['window','selected']){const el=scene.querySelector(`[data-csa-ig-node="${symbol}"]`);if(el){const note=document.createElement('span');note.className='tensor-kv-path-label';note.textContent=symbol==='window'?'SB0 · 近期滑窗':item.sparseBlock>0?`当前 SB${item.sparseBlock} · 按选择索引`:'SB1–SB4 · 按选择索引';el.append(note);}}}
      if (global.PtoStoryGraph) scene.dataset.storyItem = String(item.id);
      scene.classList.toggle('is-memory-layout',memoryView);
      if(memoryView){
        scene.querySelectorAll('.viz2-instance-rank').forEach(e=>e.classList.add('csa-memory-tier-label'));
        scene.insertAdjacentHTML('beforeend',graph.stages.slice(1).map(s=>`<i class="csa-memory-divider" style="left:${s.x-14}px"></i>`).join(''));
        scene.classList.add('is-memory-layout');
      }
      const hbNodes=[...scene.querySelectorAll('[data-csa-ig-node]')].filter(e=>/hb[01]/.test(e.dataset.csaIgNode));
      hbNodes.forEach(e=>{e.dataset.tensorLoop='hb';if(/hb1/.test(e.dataset.csaIgNode))e.classList.add('tensor-loop-repeat');});
      if(hbNodes.length&&!options.template)scene.insertAdjacentHTML('beforeend',memoryView
        ?`<div class="tensor-loop-bracket" data-tensor-loop="hb" style="left:26px;top:${graph.height-16}px;width:${graph.width-52}px"><span>HB0–HB1 · ×2 循环</span></div>`
        :`<div class="tensor-loop-bracket" data-tensor-loop="hb" style="left:268px;top:24px;width:440px"><span>HB0–HB1 · ×2</span></div>`);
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
          const nextScale = Math.max(cam.scale, 0.78), width = usableWidth();
          fitMode = false;
          cam = {
            scale: nextScale,
            x: width / 2 - (target.x + target.w / 2) * nextScale,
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
        kvInvestigation=false;
        const target=graph.nodes.find(n=>n.id===id),cur=currentItem();
        if(options.template&&['window','ori-kv-flat','selected','cmp-kv-flat'].includes(target?.symbol)){
          const sb=['window','ori-kv-flat'].includes(target.symbol)?0:Math.max(1,cur.sparseBlock);
          const found=scenario.items.find(it=>it.token===cur.token&&it.sparseBlock===sb);
          if(found&&found.id!==itemId){itemId=found.id;options.onSelectItem?.(found.id);focusId=id;redraw(true);return;}
        }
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
      if(precisionSessionCamera&&!autoFocus)return;
      if(focusId) autoFocus=true;
      else fitMode=true;
      reframe();
    };
    global.addEventListener('resize',onWindowResize);
    const onKvIndices=()=>{if(!destroyed)redraw(false);};
    global.addEventListener('csa:kv-indices-change',onKvIndices);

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
        if (prevItemId !== itemId || prevScenario !== scenario) {
          focusId = null;
          hoverId = null;
        }
        redraw(prevItemId !== itemId || prevScenario !== scenario);
      },
      fit:reframe,
      getCamera() {return {...cam,manual:precisionSessionCamera&&!precisionEntryCamera};},
      getSelection() { return graph?.nodes.find(n=>n.id===focusId)?.symbol || null; },
      getSelectionDetail() {
        const node=graph?.nodes.find(n=>n.id===focusId);
        return node?{id:node.id,symbol:node.symbol,title:node.title,hb:node.hb,segment:node.segment}:null;
      },
      // Synchronous, DOM-free description of the current graph for the
      // Structure <-> Instance motion layer. Identity stays the canonical
      // `symbol` from PtoCsaCanonicalQk; hb/segment only describe multiplicity.
      getMorphFrame() {
        if(!graph) return null;
        const rect=viewport.getBoundingClientRect();
        const chrome={bands:[],ranks:[],trunks:[],brackets:[],loop:''};
        scene.querySelectorAll(':scope > .viz2-instance-band').forEach(el=>chrome.bands.push(el.outerHTML));
        scene.querySelectorAll(':scope > .viz2-instance-rank').forEach(el=>chrome.ranks.push(el.outerHTML));
        scene.querySelectorAll('.csa-inst-trunk,.csa-inst-bus-dot').forEach(el=>chrome.trunks.push(el.outerHTML));
        scene.querySelectorAll('.tensor-loop-bracket,.csa-memory-divider').forEach(el=>chrome.brackets.push(el.outerHTML));
        const loop=scene.querySelector('.csa-structure-loop');
        if(loop) chrome.loop=loop.outerHTML;
        return {
          kind:options.template?'structure':memoryView?'instances-tiers':'instances-flow',
          template:!!options.template,
          memory:memoryView,
          viewport:{left:rect.left,top:rect.top,width:rect.width,height:rect.height},
          camera:{x:cam.x,y:cam.y,scale:cam.scale},
          width:graph.width,height:graph.height,
          item:{id:itemId,token:currentItem()?.token,sparseBlock:currentItem()?.sparseBlock,valid:currentItem()?.valid},
          nodes:graph.nodes.map(n=>({
            id:n.id,key:n.symbol,title:n.title,role:n.role,hb:n.hb,segment:n.segment,
            x:n.x,y:n.y,w:n.w,h:n.h,
            html:nodeElements.get(n.id)?.outerHTML||''
          })),
          edges:graph.edges.map((e,idx)=>({
            idx,kind:e.kind,label:e.label,fromKey:e.from.symbol,toKey:e.to.symbol,
            fromId:e.from.id,toId:e.to.id,fromHb:e.from.hb,toHb:e.to.hb,
            precisionType:edgeElements[idx]?.dataset.precisionTypeEdge||'',
            d:edgeElements[idx]?.getAttribute('d')||''
          })),
          chrome
        };
      },
      // Resolve the pending ResizeObserver/reframe work synchronously so the
      // motion layer can measure the exact destination geometry before paint.
      prepareMorphFrame() {
        if(!graph) return null;
        cancelAnimationFrame(cameraFrame);
        if(focusId&&autoFocus) focusContext();
        else if(fitMode) fit(false);
        else applyCamera();
        return this.getMorphFrame();
      },
      selectSymbol(symbol,selectionOptions={}) {
        if(selectionOptions.precisionEntry){precisionEntryCamera=.9;precisionSessionCamera=true;}
        if(Number.isFinite(selectionOptions.precisionScale)){precisionEntryCamera=selectionOptions.precisionScale;precisionSessionCamera=true;}
        const hb=selectionOptions.hb,segment=selectionOptions.segment;
        const matches=n=>n.symbol===symbol&&(hb==null||n.hb===hb)&&(segment==null||n.segment===segment);
        let node=graph?.nodes.find(matches)||graph?.nodes.find(n=>n.symbol===symbol);
        if(!node && !options.template) {
          const windowBranch=['window','ori-kv-flat'].includes(symbol);
          const compressedBranch=['selected','cmp-kv-flat'].includes(symbol);
          const invalidBranch=['invalid-block','qk-oi-zero'].includes(symbol);
          const item=scenario.items.find(it=>it.valid!==invalidBranch && (windowBranch?it.sparseBlock===0:compressedBranch?it.sparseBlock>0:true));
          if(item){itemId=item.id;options.onSelectItem?.(item.id);redraw(true);node=graph.nodes.find(matches)||graph.nodes.find(n=>n.symbol===symbol);}
        }
        if(node){focusId=node.id;hoverId=null;paintHighlights();syncInspector();}
      },
      destroy(){global.removeEventListener('resize',onWindowResize);global.removeEventListener('csa:kv-indices-change',onKvIndices);destroyed=true;cancelAnimationFrame(cameraFrame);observer.disconnect();tensorStage.destroy();},
    };
  }

  global.PtoCsaInstanceGraph = Object.freeze({ mount, edgePath, buildGraph });
})(window);
