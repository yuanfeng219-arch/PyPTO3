/* DeepSeek V4.1 L0 · SWA — Linked Computation Graph & PE Swimlane
 * Spatial Systems UI (AI Infra) dual-canvas interactive prototype.
 */
(function () {
  'use strict';

  const capture = window.DSV41_L0_CAPTURE;
  const Mapping = window.DSV41Mapping;
  if (!capture || !Mapping) return;

  const stats = Mapping.buildStats(capture);
  const { layer, totalNs, slots, phaseStats, phaseById, kernelStats, longestGap } = stats;

  // Neutral-slate restrained phase shades (Spatial Systems UI dark discipline)
  const PHASE_FILL = {
    front: '#636c77',
    swa: '#848e9a',
    wo_input: '#6d7580',
    wo_projection: '#798390',
    hc_ffn: '#656e78',
    gate: '#7c8692',
    ffn: '#8e97a3',
  };

  // ==================== Format Helpers ====================
  const $ = id => document.getElementById(id);
  const pad2 = n => String(n).padStart(2, '0');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const nm = n => Number(n).toLocaleString('en-US');
  const fmtMs = ns => (ns / 1e6).toFixed(2) + ' ms';
  const fmtMs3 = ns => (ns / 1e6).toFixed(3) + ' ms';
  const fmtDuration = ns => {
    if (ns >= 1e9) return (ns / 1e9).toFixed(3) + ' s';
    if (ns >= 1e6) return (ns / 1e6).toFixed(2) + ' ms';
    if (ns >= 1e3) return (ns / 1e3).toFixed(1) + ' µs';
    return Math.round(ns) + ' ns';
  };
  const fmtPct = ratio => (ratio * 100).toFixed(1) + '%';

  // Unified graph-aligned operator display names (raw capture names preserved in tooltip & inspector)
  const KERNEL_GRAPH_NAME = {
    201: 'HC Pre / Norm',
    229: 'HC Mixes',
    1: 'Query / HC Proj',
    14: 'Q RMSNorm',
    18: 'Window KV',
    20: 'Window Cache',
    226: 'Q LoRA Proj',
    17: 'Query RoPE',
    216: 'Query Gather',
    221: 'Window KV Sync',
    134: 'Sparse Attention',
    26: 'Output Prep',
    101: 'Output Projection',
    234: 'mHC–FFN Pre',
    238: 'Router',
    244: 'MoE Experts',
  };

  const KERNEL_SHORT_NAME = {
    201: 'HC Norm',
    229: 'HC Mix',
    1: 'Q Proj',
    14: 'Q Norm',
    18: 'Win KV',
    20: 'KV Cache',
    226: 'Q LoRA',
    17: 'Q RoPE',
    216: 'Q Gather',
    221: 'KV Sync',
    134: 'SWA',
    26: 'Out In',
    101: 'Output',
    234: 'mHC',
    238: 'Router',
    244: 'MoE',
  };

  function kernelRawName(kid) {
    if (kid === 134) return 'SWA';
    return capture.kernels[String(kid)] || ('K' + kid);
  }

  function kernelDisplayName(kid) {
    return KERNEL_GRAPH_NAME[kid] || kernelRawName(kid);
  }

  function kernelShortName(kid) {
    return KERNEL_SHORT_NAME[kid] || kernelDisplayName(kid);
  }

  function phaseHeading(ps) {
    if (!ps) return '';
    return ps.title.startsWith(ps.shortLabel) ? ps.title : `${ps.shortLabel} · ${ps.title}`;
  }

  // Enrich all-PE gaps with preceding/following operator context from real capture events
  const gapEntries = layer.gaps.map(([a, b], index) => {
    let prevEv = null;
    let nextEv = null;
    for (let i = 0; i < layer.events.length; i++) {
      const e = layer.events[i];
      const eEnd = e[0] + e[1];
      if (eEnd <= a + 100 && (!prevEv || eEnd > prevEv[0] + prevEv[1])) prevEv = e;
      if (e[0] >= b - 100 && (!nextEv || e[0] < nextEv[0])) nextEv = e;
    }
    const prevPhase = prevEv ? layer.names[prevEv[7]] : null;
    const nextPhase = nextEv ? layer.names[nextEv[7]] : null;
    const prevLabel = prevEv ? kernelDisplayName(prevEv[6]) : '起点';
    const nextLabel = nextEv ? kernelDisplayName(nextEv[6]) : '终点';
    const span = b - a;
    return {
      index,
      order: index + 1,
      start: a,
      end: b,
      span,
      isLongest: a === longestGap[0] && b === longestGap[1],
      prevPhase,
      nextPhase,
      prevLabel,
      nextLabel,
      transition: `${prevLabel} → ${nextLabel}`,
      phaseIds: new Set([prevPhase, nextPhase].filter(Boolean)),
    };
  });
  const longestGapIndex = Math.max(0, gapEntries.findIndex(g => g.isLongest));
  const gapEntriesByDuration = [...gapEntries].sort((a, b) => b.span - a.span);

  // ==================== Shared Application State ====================
  const state = {
    // Swimlane viewport
    low: 0,
    high: totalNs,
    dev: -1,
    core: -1,
    lastDev: 0,
    lastCore: 0,
    dieOpen: false,
    activeGapIndex: -1,
    hoveredGapIndex: -1,
    gapMenuOpen: false,

    // Linked selection (from either graph or swimlane)
    // { source: 'graph'|'phase'|'kernel'|'event'|'gap', nodeId?, phaseIds: Set, kernelIds: Set|null, event?, title, subtitle, note, granularity }
    selection: null,

    // Live hover (from either side)
    // { source: 'graph'|'phase'|'swimlane', nodeId?, phaseIds: Set, kernelIds: Set|null, event? }
    hover: null,

    // Floating panels (collapsed by default)
    inspectorOpen: false,
    infoOpen: false,

    // Graph scroll & expand state
    graphExpandedAll: false,
    graphBounds: { left: 0, top: 0, width: 1000, height: 1000 },
    visibleGraphIds: new Set(),
  };

  // ==================== DOM References ====================
  const appEl = $('spatial-app');
  const graphStageEl = $('graph-stage');
  const graphViewportEl = $('graph-viewport');
  const graphCanvasEl = $('graph-canvas');
  const graphExpandEl = $('graph-expand-toggle');

  const swimCanvas = $('swimlane-canvas');
  const swimCtx = swimCanvas.getContext('2d');
  const baseCanvas = document.createElement('canvas');
  const baseCtx = baseCanvas.getContext('2d');

  const phaseRibbonEl = $('phase-ribbon');
  const seqRailTrackEl = $('sequence-rail-track');
  const swimZoomReadout = $('swim-zoom-readout');
  const swimFitBtn = $('swim-fit');
  const breadcrumbEl = $('hw-breadcrumb');
  const floorBtns = [$('floor-dev-btn'), $('floor-core-btn'), $('floor-pe-btn')];
  const elevatorThumbEl = $('hw-elevator-thumb');
  const miniCoresSvg = $('hw-mini-cores');
  const devSwitchBtns = [...document.querySelectorAll('#hw-dev-switches .hw-mini-key')];
  const corePrevBtn = $('hw-core-prev');
  const coreNextBtn = $('hw-core-next');
  const corePickBtn = $('hw-core-pick');
  const diePopoverEl = $('hw-die-popover');
  const dieTitleEl = $('hw-die-title');
  const dieGridEl = $('hw-die-grid');
  const dieAllBtn = $('hw-die-all');

  const gapMenuBtn = $('gap-menu-btn');
  const gapCountBadge = $('gap-count-badge');
  const gapDropdownEl = $('gap-dropdown');
  const gapDropdownSummary = $('gap-dropdown-summary');
  const gapDropdownList = $('gap-dropdown-list');
  const gapClearBtn = $('gap-clear-btn');
  const inspectBtn = $('inspect-btn');
  const infoBtn = $('info-btn');
  const inspectPanel = $('inspect-panel');
  const inspectBody = $('inspect-body');
  const infoPanel = $('info-panel');
  const tipEl = $('floating-tip');

  const bannerEl = $('selection-banner');
  const bannerDot = $('banner-dot');
  const bannerTitle = $('banner-title');
  const bannerMeta = $('banner-meta');
  const bannerDetailBtn = $('banner-detail-btn');
  const bannerClearBtn = $('banner-clear-btn');

  // Build miniature 6×5 Core Die SVG inside the Floor 2 (30 C) hardware button
  (function initMiniCoreDie() {
    const ns = 'http://www.w3.org/2000/svg';
    const pcb = document.createElementNS(ns, 'rect');
    pcb.setAttribute('x', '2'); pcb.setAttribute('y', '2');
    pcb.setAttribute('width', '32'); pcb.setAttribute('height', '24');
    pcb.setAttribute('rx', '2.5'); pcb.setAttribute('class', 'hw-pcb');
    miniCoresSvg.appendChild(pcb);
    for (let c = 0; c < 30; c++) {
      const col = c % 6;
      const row = Math.floor(c / 6);
      const r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', String(5.5 + col * 4.4));
      r.setAttribute('y', String(5 + row * 3.8));
      r.setAttribute('width', '3.1');
      r.setAttribute('height', '2.6');
      r.setAttribute('rx', '0.5');
      r.setAttribute('class', 'hw-die');
      r.dataset.miniCore = String(c);
      miniCoresSvg.appendChild(r);
    }
  })();

  // Fill top reading metrics & gap badge
  $('metric-span').textContent = fmtDuration(totalNs);
  $('metric-gap').textContent = fmtMs(longestGap[1] - longestGap[0]);
  $('metric-events').textContent = nm(layer.events.length);
  if (gapCountBadge) gapCountBadge.textContent = String(gapEntries.length);
  if (gapDropdownSummary) {
    gapDropdownSummary.textContent = `${gapEntries.length} 处 · 合计 ${fmtMs(layer.gap_ns)}`;
  }

  // ==================== Tooltip Helper ====================
  function showTip(html, clientX, clientY) {
    tipEl.innerHTML = html;
    tipEl.hidden = false;
    const pad = 12;
    const w = tipEl.offsetWidth;
    const h = tipEl.offsetHeight;
    let x = clientX + 16;
    let y = clientY + 16;
    if (x + w > window.innerWidth - pad) x = clientX - w - 16;
    if (y + h > window.innerHeight - pad) y = clientY - h - 16;
    tipEl.style.left = clamp(x, pad, window.innerWidth - w - pad) + 'px';
    tipEl.style.top = clamp(y, pad, window.innerHeight - h - pad) + 'px';
  }

  function hideTip() {
    tipEl.hidden = true;
  }

  // ==================== Left Stage: Extracted & Compact V4.1 L0 Computation Graph ====================
  const fullV41Graph = window.PtoV41OfflineData.graph;
  const backbone = fullV41Graph.roots[0].children.find(n => n.id === 'v41/backbone');
  const rawL0LayerNode = backbone.children[0];

  // Prune non-execution clutter (X/Y/Z boundary slabs, Norm Weight params, duplicate MoE join)
  // so every visible operator maps to real swimlane work and fills the left stage at 2× readability.
  const PRUNED_NODE_IDS = new Set([
    'v41/layer/0/input',
    'v41/layer/0/middle',
    'v41/layer/0/output',
    'v41/layer/0/attention/weight',
    'v41/layer/0/ffn/weight',
    'v41/layer/0/moe/join',
  ]);

  function pruneTree(node) {
    if (PRUNED_NODE_IDS.has(node.id)) return null;
    const children = (node.children || []).map(pruneTree).filter(Boolean);
    const layout = node.layout?.rows
      ? {
        ...node.layout,
        rows: node.layout.rows
          .map(row => row.filter(id => !PRUNED_NODE_IDS.has(id)))
          .filter(r => r.length),
      }
      : node.layout;
    return { ...node, children, layout };
  }

  const l0LayerNode = pruneTree(rawL0LayerNode);

  // Cleanly rewire edges across pruned boundary/join nodes while preserving all residual & control flow
  const compactL0Edges = (() => {
    const rawEdges = fullV41Graph.edges.filter(
      e => e.source.startsWith('v41/layer/0/') && e.target.startsWith('v41/layer/0/')
    );
    const out = [];
    for (const e of rawEdges) {
      if (e.source === 'v41/layer/0/attention/weight' || e.source === 'v41/layer/0/ffn/weight') continue;
      if (e.target === 'v41/layer/0/output') continue;
      if (e.source === 'v41/layer/0/input') {
        if (e.semanticEdgeType === 'residual') {
          out.push({ ...e, source: 'v41/layer/0/attention/pre' });
        }
        continue;
      }
      if (e.target === 'v41/layer/0/middle') continue;
      if (e.source === 'v41/layer/0/middle') {
        out.push({ ...e, source: 'v41/layer/0/attention/post' });
        continue;
      }
      if (e.target === 'v41/layer/0/moe/join') {
        out.push({ ...e, target: 'v41/layer/0/ffn/post' });
        continue;
      }
      if (e.source === 'v41/layer/0/moe/join') continue;
      out.push(e);
    }
    return out;
  })();

  const DEFAULT_OPEN_MODULES = new Set([
    'v41/layer/0',
    'v41/layer/0/attention',
    'v41/layer/0/attn',
    'v41/layer/0/ffn',
    'v41/layer/0/moe',
  ]);
  let openModules = new Set(DEFAULT_OPEN_MODULES);
  let lastProjected = null;

  function collectAllModuleIds(node, set) {
    if (node.children && node.children.length) {
      set.add(node.id);
      node.children.forEach(c => collectAllModuleIds(c, set));
    }
  }

  // Compact L0 projection built on the canonical V4.1 nodes & PtoArchitectureRouting
  function projectCompactL0(openSet) {
    const H = 54;
    const W = 284;
    const GAP = 20;
    const PAD = 18;
    const HEAD = 38;
    const residualVariants = new Map([
      ['＋ HC Post / Residual Merge', 'add'],
      ['Residual Add', 'add'],
      ['Add Shared Expert', 'add'],
    ]);

    const graph = { nodes: [], clusters: [], edges: [], metadata: { layer: 0 } };
    const visible = new Map();
    const representative = new Map();
    const boxes = new Map();

    const descendants = (n, rep) => {
      representative.set(n.id, rep);
      (n.children || []).forEach(c => descendants(c, rep));
    };

    const labelOf = n =>
      window.PtoArchitectureModels.v41.nodeLabel(n, { layer: 0 }) || n.displayLabel || n.label;

    function leaf(n, parent) {
      const value = ['state', 'input', 'output'].includes(n.kind);
      const raw = labelOf(n);
      const residualVariant = n.presentation?.residualVariant || residualVariants.get(n.label);
      const w = residualVariant
        ? 46
        : Math.max(W, Math.min(430, raw.length * 9.2 + 96));
      const h = residualVariant ? 46 : H;
      const v = {
        ...n,
        label: raw,
        tensorName: raw,
        tensorDetail: n.attrs?.shape || '',
        operationName: n.label,
        residualVariant,
        parent,
        x: 0,
        y: h / 2,
        width: w,
        height: h,
        hideTypeLabel: true,
        kind: value ? 'tensor' : n.kind,
        colorKey: value ? 'io:state' : 'sem:linear',
        collapsed: (n.children || []).length > 0,
        selectable: true,
      };
      graph.nodes.push(v);
      visible.set(n.id, v);
      descendants(n, n.id);
      boxes.set(n.id, { width: w, height: h, flowX: w / 2 });
      return boxes.get(n.id);
    }

    function shift(id, dx, dy) {
      const v = visible.get(id);
      v.x += dx;
      v.y += dy;
      if (graph.clusters.includes(v)) {
        for (const c of [...v.nodes, ...v.children]) shift(c, dx, dy);
      }
    }

    function build(n, parent) {
      if (!n.children?.length || !openSet.has(n.id)) return leaf(n, parent);
      const children = n.children;
      children.forEach(c => build(c, n.id));
      const valid = new Set(children.map(c => c.id));
      let rows = (n.layout?.rows || children.map(c => [c.id]))
        .map(row => row.filter(id => valid.has(id)))
        .filter(r => r.length);
      const covered = new Set(rows.flat());
      children.filter(c => !covered.has(c.id)).forEach(c => rows.push([c.id]));

      const isRoot = n.id === l0LayerNode.id;
      const rowGap = 20;
      const pad = isRoot ? 0 : PAD;
      const head = isRoot ? 0 : HEAD;
      const rowWidths = rows.map(
        row => row.reduce((s, id) => s + boxes.get(id).width, 0) + (row.length - 1) * rowGap
      );
      const branch = /\/(attn|moe)$/.test(n.id) || isRoot;
      const left = Math.max(...rows.map(row => boxes.get(row[0]).flowX));
      const right = Math.max(...rows.map((row, i) => rowWidths[i] - boxes.get(row[0]).flowX));
      const minW = isRoot ? 0 : 340;
      const width = branch
        ? Math.max(minW, ...rowWidths) + 2 * pad
        : Math.max(minW, left + right) + 2 * pad;
      const flowX = branch ? width / 2 : pad + left;

      let y = head;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        let x = branch ? (width - rowWidths[i]) / 2 : flowX - boxes.get(row[0]).flowX;
        const rowH = Math.max(...row.map(id => boxes.get(id).height));
        for (const id of row) {
          const b = boxes.get(id);
          const v = visible.get(id);
          const dy = y + (rowH - b.height) / 2;
          shift(id, x + (graph.nodes.includes(v) ? b.width / 2 : 0), dy);
          x += b.width + rowGap;
        }
        y += rowH + (isRoot ? 24 : GAP);
      }

      const totalH = y - (isRoot ? 24 : GAP) + pad;
      if (!isRoot) {
        const c = {
          ...n,
          label: labelOf(n),
          parent,
          x: 0,
          y: 0,
          width,
          height: totalH,
          nodes: children.filter(ch => graph.nodes.includes(visible.get(ch.id))).map(ch => ch.id),
          children: children.filter(ch => graph.clusters.includes(visible.get(ch.id))).map(ch => ch.id),
          collapsible: true,
          colorKey: 'sem:linear',
          repeat: false,
        };
        graph.clusters.push(c);
        visible.set(n.id, c);
      }
      boxes.set(n.id, { width, height: totalH, flowX });
      return boxes.get(n.id);
    }

    build(l0LayerNode, null);

    // Resolve edges through currently visible nodes
    const seen = new Map();
    for (const e of compactL0Edges) {
      const a = representative.get(e.source);
      const b = representative.get(e.target);
      if (!a || !b || a === b || !visible.has(a) || !visible.has(b)) continue;
      const key = a + '>' + b + (e.semanticEdgeType === 'residual' ? ':res' : '');
      if (seen.has(key)) {
        seen.get(key).canonicalIds.push(e.id);
        continue;
      }
      const edge = {
        ...e,
        id: 'compact/' + e.id,
        source: a,
        target: b,
        canonicalIds: [e.id],
        sourceAnchor: 'bottom',
        targetAnchor: 'top',
        curve: 'vertical',
        dashed: e.semanticEdgeType === 'control',
      };
      seen.set(key, edge);
      graph.edges.push(edge);
    }

    // Paint parent clusters before child clusters
    const depth = id => {
      let d = 0;
      let p = visible.get(id)?.parent;
      while (p && visible.has(p)) { d++; p = visible.get(p)?.parent; }
      return d;
    };
    graph.clusters.sort((a, b) => depth(a.id) - depth(b.id));

    // Shift right enough for clean left residual rail
    const padLeft = 56;
    const padTop = 10;
    const minX = Math.min(...graph.nodes.map(n => n.x - n.width / 2), ...graph.clusters.map(c => c.x));
    const minY = Math.min(...graph.nodes.map(n => n.y - n.height / 2), ...graph.clusters.map(c => c.y));
    graph.nodes.forEach(n => { n.x += padLeft - minX; n.y += padTop - minY; });
    graph.clusters.forEach(c => { c.x += padLeft - minX; c.y += padTop - minY; });

    const residuals = graph.edges.filter(
      e => e.semanticEdgeType === 'residual' && e.residualScope && visible.has(e.residualScope)
    );
    const normal = graph.edges.filter(e => !residuals.includes(e));
    const allEdges = graph.edges;
    graph.edges = normal;
    window.PtoArchitectureRouting.route(graph);
    graph.edges = allEdges;

    for (const e of residuals) {
      const a = visible.get(e.source);
      const b = visible.get(e.target);
      const scope = visible.get(e.residualScope);
      const railX = scope.x - 28;
      const start = { x: a.x - a.width / 2, y: a.y };
      const end = { x: b.x - b.width / 2, y: b.y };
      e.sourcePoint = start;
      e.targetPoint = end;
      e.waypoints = [{ x: railX, y: start.y }, { x: railX, y: end.y }];
      e.residualLabel = { x: railX - 14, y: (start.y + end.y) / 2, text: 'mHC 残差' };
    }

    const maxX = Math.max(...graph.nodes.map(n => n.x + n.width / 2), ...graph.clusters.map(c => c.x + c.width));
    const maxY = Math.max(...graph.nodes.map(n => n.y + n.height / 2), ...graph.clusters.map(c => c.y + c.height));
    graph.width = maxX + 24;
    graph.height = maxY + 20;
    return graph;
  }

  function fitGraph() {
    const rect = graphViewportEl.getBoundingClientRect();
    if (!rect.width) return;
    const b = state.graphBounds;
    const availW = Math.max(260, rect.width - 34);
    const targetW = Math.min(availW, Math.round(b.width * 0.92));
    const targetH = Math.round(targetW * (b.height / Math.max(1, b.width)));
    graphCanvasEl.style.width = targetW + 'px';
    graphCanvasEl.style.height = targetH + 'px';
    const svg = graphCanvasEl.querySelector('svg');
    if (svg) {
      svg.setAttribute('width', String(targetW));
      svg.setAttribute('height', String(targetH));
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    }
  }

  function panGraphToNode(nodeId) {
    if (!nodeId) return;
    const el = graphCanvasEl.querySelector(`[data-node-id="${CSS.escape(nodeId)}"], [data-cluster-id="${CSS.escape(nodeId)}"]`);
    if (!el) return;
    const vpRect = graphViewportEl.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const topSafe = vpRect.top + 76;
    const botSafe = vpRect.bottom - 76;
    if (elRect.top >= topSafe && elRect.bottom <= botSafe) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  }

  function getRuleDurationMs(rule) {
    if (!rule) return null;
    if (rule.kernels && rule.kernels.length) {
      let a = Infinity;
      let b = 0;
      for (const kid of rule.kernels) {
        const ks = kernelStats.get(kid);
        if (ks) {
          if (ks.start < a) a = ks.start;
          if (ks.end > b) b = ks.end;
        }
      }
      if (b > a) return b - a;
    }
    let a = Infinity;
    let b = 0;
    for (const pid of rule.phases) {
      const ps = phaseById.get(pid);
      if (ps) {
        if (ps.start < a) a = ps.start;
        if (ps.end > b) b = ps.end;
      }
    }
    return b > a ? b - a : null;
  }

  // Nodes worth showing a subtle duration badge on at default view
  const BADGE_NODE_IDS = new Set([
    'v41/layer/0/attn/query',
    'v41/layer/0/attn/window',
    'v41/layer/0/attn/sparse',
    'v41/layer/0/attn/output',
    'v41/layer/0/ffn/pre',
    'v41/layer/0/moe/gate',
    'v41/layer/0/moe/experts',
  ]);

  function renderGraph(shouldFit = false) {
    const projected = projectCompactL0(openModules);
    lastProjected = projected;

    graphCanvasEl.replaceChildren();
    graphCanvasEl.style.width = Math.ceil(projected.width) + 'px';
    graphCanvasEl.style.height = Math.ceil(projected.height) + 'px';

    window.PtoModelGraphvizPattern.render(graphCanvasEl, projected, {
      width: projected.width,
      height: projected.height,
      ariaLabel: 'DeepSeek V4.1 L0 层计算图',
      autoFit: false,
      initialTransform: { tx: 0, ty: 0, zoom: 1 },
      reportOverlays: false,
      metricOverlays: false,
      performanceHeatmap: { enabled: false },
      colormap: window.PtoModelGraphvizPattern.modelArchitectureColormap(projected, { theme: 'dark' }),
      interaction: { panZoom: false, selectable: false, selectableClusters: false },
      selectable: false,
      selectableClusters: false,
      edgeRouting: 'orthogonal',
      edgeCornerRadius: 12,
      edgeMarkerSize: 6,
      onToggle({ nodeId }) {
        if (nodeId === l0LayerNode.id) return;
        if (openModules.has(nodeId)) openModules.delete(nodeId);
        else openModules.add(nodeId);
        renderGraph(false);
        syncGraphHighlights();
      },
    });
    window.PtoV41Decorate(graphCanvasEl, projected);

    // Draw residual stream labels (Mix B · 4->4)
    const renderedSvg = graphCanvasEl.querySelector('svg');
    if (renderedSvg) {
      for (const e of projected.edges.filter(edge => edge.residualLabel)) {
        const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        lbl.setAttribute('class', 'v4-report-residual-label');
        lbl.setAttribute('transform', `translate(${e.residualLabel.x} ${e.residualLabel.y}) rotate(-90)`);
        lbl.setAttribute('text-anchor', 'middle');
        lbl.setAttribute('pointer-events', 'none');
        lbl.textContent = e.residualLabel.text;
        renderedSvg.append(lbl);
      }
    }

    // Remove collapse toggle on the root L0 layer frame so layer stays open
    const rootClusterEl = graphCanvasEl.querySelector(`[data-cluster-id="${CSS.escape(l0LayerNode.id)}"]`);
    rootClusterEl?.querySelector('.pto-model-graphviz-toggle-control')?.remove();

    // Track visible IDs for reverse lookup from swimlane
    state.visibleGraphIds = new Set([
      ...projected.nodes.map(n => n.id),
      ...projected.clusters.map(c => c.id),
    ]);

    // Compute tight content bounds directly from clusters, nodes & edges and crop SVG viewBox tightly
    const pts = projected.edges.flatMap(e => [
      ...(e.waypoints || []),
      ...(e.sourcePoint ? [e.sourcePoint] : []),
      ...(e.targetPoint ? [e.targetPoint] : []),
    ]);
    const left = Math.min(
      ...projected.clusters.map(c => c.x),
      ...projected.nodes.map(n => n.x - n.width / 2),
      ...pts.map(p => p.x)
    ) - 26;
    const right = Math.max(
      ...projected.clusters.map(c => c.x + c.width),
      ...projected.nodes.map(n => n.x + n.width / 2),
      ...pts.map(p => p.x)
    ) + 14;
    const top = Math.min(
      ...projected.clusters.map(c => c.y),
      ...projected.nodes.map(n => n.y - n.height / 2),
      ...pts.map(p => p.y)
    ) - 10;
    const bottom = Math.max(
      ...projected.clusters.map(c => c.y + c.height),
      ...projected.nodes.map(n => n.y + n.height / 2),
      ...pts.map(p => p.y)
    ) + 10;
    state.graphBounds = { left, top, width: right - left, height: bottom - top };

    if (renderedSvg) {
      renderedSvg.setAttribute(
        'viewBox',
        `${left.toFixed(1)} ${top.toFixed(1)} ${(right - left).toFixed(1)} ${(bottom - top).toFixed(1)}`
      );
      renderedSvg.style.width = '100%';
      renderedSvg.style.height = '100%';
    }

    // Wire up interactive nodes (select + hover-sync)
    for (const item of projected.nodes) {
      const el = graphCanvasEl.querySelector(`[data-node-id="${CSS.escape(item.id)}"]`);
      if (!el) continue;

      const rule = Mapping.resolveNodeRule(item.id);

      // Clicking the node selects and links to swimlane
      el.setAttribute('tabindex', '0');
      el.addEventListener('click', ev => {
        if (ev.target.closest('.pto-model-graphviz-toggle-control')) return;
        ev.stopPropagation();
        if (rule) {
          selectFromGraph(item.id, rule);
        }
      });

      el.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          if (rule) selectFromGraph(item.id, rule);
        }
      });

      el.addEventListener('pointerenter', ev => {
        if (!rule) return;
        setHoverFromGraph(item.id, rule, ev.clientX, ev.clientY);
      });
      el.addEventListener('pointermove', ev => {
        if (!rule || tipEl.hidden) return;
        showTip(buildGraphTipHtml(item, rule), ev.clientX, ev.clientY);
      });
      el.addEventListener('pointerleave', () => {
        clearHover();
      });
    }

    // Wire up clusters (collapse toggle + header click to select module)
    for (const cluster of projected.clusters) {
      if (cluster.id === l0LayerNode.id) continue;
      const el = graphCanvasEl.querySelector(`[data-cluster-id="${CSS.escape(cluster.id)}"]`);
      if (!el) continue;

      const labelEl = el.querySelector(':scope > .pto-model-graphviz-cluster-label');
      const rule = Mapping.resolveNodeRule(cluster.id);
      if (labelEl && rule) {
        labelEl.addEventListener('click', ev => {
          ev.stopPropagation();
          selectFromGraph(cluster.id, rule);
        });
        labelEl.addEventListener('pointerenter', ev => {
          setHoverFromGraph(cluster.id, rule, ev.clientX, ev.clientY);
        });
        labelEl.addEventListener('pointerleave', () => clearHover());
      }
    }

    fitGraph();
    syncGraphHighlights();
  }

  function buildGraphTipHtml(item, rule) {
    const spanNs = getRuleDurationMs(rule);
    const phaseLabels = rule.phases.map(p => phaseById.get(p)?.shortLabel || p).join(' + ');
    const kLabels = (rule.kernels || []).map(k => {
      const disp = kernelDisplayName(k);
      const raw = kernelRawName(k);
      return disp === raw ? disp : `${disp}（原采集 ${raw}）`;
    });
    const lines = [
      `<strong>${rule.title}</strong>`,
      `泳道阶段：${phaseLabels}${spanNs ? ' · ' + fmtMs(spanNs) : ''}`,
    ];
    if (kLabels.length) {
      lines.push(`关联算子：${kLabels.slice(0, 4).join('、')}${kLabels.length > 4 ? ` 等 ${kLabels.length} 个` : ''}`);
    }
    lines.push('<span class="tip-link">点击在右侧泳道高亮并定位</span>');
    return lines.join('\n');
  }

  function getActiveGraphNodeIds(sourceState) {
    if (!sourceState) return new Set();
    const out = new Set();
    if (sourceState.nodeId) {
      const v = Mapping.visibleNodeFor(sourceState.nodeId, state.visibleGraphIds);
      if (v) out.add(v);
      return out;
    }
    if (sourceState.kernelIds && sourceState.kernelIds.size) {
      for (const kid of sourceState.kernelIds) {
        for (const nid of Mapping.graphNodesForKernel(kid, state.visibleGraphIds)) {
          out.add(nid);
        }
      }
      return out;
    }
    if (sourceState.phaseIds && sourceState.phaseIds.size) {
      for (const pid of sourceState.phaseIds) {
        for (const nid of Mapping.graphNodesForPhase(pid, state.visibleGraphIds)) {
          out.add(nid);
        }
      }
    }
    return out;
  }

  function syncGraphHighlights() {
    const selectedIds = getActiveGraphNodeIds(state.selection);
    const hoveredIds = getActiveGraphNodeIds(state.hover);

    graphStageEl.classList.toggle('has-link-selection', selectedIds.size > 0);

    graphCanvasEl.querySelectorAll('.pto-model-graphviz-node[data-node-id]').forEach(el => {
      const id = el.dataset.nodeId;
      el.classList.toggle('is-linked-selected', selectedIds.has(id));
      el.classList.toggle('is-linked-hover', hoveredIds.has(id));
    });
    graphCanvasEl.querySelectorAll('.pto-model-graphviz-cluster[data-cluster-id]').forEach(el => {
      const id = el.dataset.clusterId;
      el.classList.toggle('is-linked-selected', selectedIds.has(id));
    });
  }

  // Clicking empty background in the scrollable graph viewport clears selection
  graphViewportEl.addEventListener('click', ev => {
    if (ev.target.closest('.pto-model-graphviz-node, .pto-model-graphviz-cluster-label, .pto-model-graphviz-toggle-control')) {
      return;
    }
    clearSelection();
  });

  graphExpandEl.addEventListener('click', () => {
    state.graphExpandedAll = !state.graphExpandedAll;
    if (state.graphExpandedAll) {
      openModules = new Set(DEFAULT_OPEN_MODULES);
      collectAllModuleIds(l0LayerNode, openModules);
      graphExpandEl.setAttribute('aria-pressed', 'true');
      graphExpandEl.textContent = '收起子模块';
    } else {
      openModules = new Set(DEFAULT_OPEN_MODULES);
      graphExpandEl.setAttribute('aria-pressed', 'false');
      graphExpandEl.textContent = '展开子模块';
    }
    renderGraph();
  });

  // ==================== Selection & Hover Coordination ====================
  function activeFilter() {
    // Selection takes priority for dimming; hover previews highlight when nothing is selected
    return state.selection || state.hover;
  }

  function isEventHighlighted(e) {
    const f = activeFilter();
    if (!f) return 'normal';
    const pid = layer.names[e[7]];
    const kid = e[6];
    if (f.kernelIds && f.kernelIds.size) {
      if (f.kernelIds.has(kid)) return 'primary';
      if (f.phaseIds && f.phaseIds.has(pid)) return 'context';
      return 'dim';
    }
    if (f.phaseIds && f.phaseIds.size) {
      return f.phaseIds.has(pid) ? 'primary' : 'dim';
    }
    return 'normal';
  }

  function focusTimeRange(a, b, padFraction = 0.12) {
    const rawW = Math.max(1000, b - a);
    const pad = Math.min(rawW * padFraction, totalNs * 0.08);
    const lo = clamp(Math.floor(a - pad), 0, totalNs);
    const hi = clamp(Math.ceil(b + pad), 0, totalNs);
    const w = clamp(Math.max(hi - lo, 2000), 2000, totalNs);
    state.low = clamp(Math.round((lo + hi - w) / 2), 0, totalNs - w);
    state.high = state.low + w;
  }

  function computeRangeForRule(phaseIds, kernelIds) {
    let a = Infinity;
    let b = 0;
    if (kernelIds && kernelIds.size) {
      for (const kid of kernelIds) {
        const ks = kernelStats.get(kid);
        if (ks) {
          if (ks.start < a) a = ks.start;
          if (ks.end > b) b = ks.end;
        }
      }
    }
    if (b <= a && phaseIds && phaseIds.size) {
      for (const pid of phaseIds) {
        const ps = phaseById.get(pid);
        if (ps) {
          if (ps.start < a) a = ps.start;
          if (ps.end > b) b = ps.end;
        }
      }
    }
    return b > a ? [a, b] : [0, totalNs];
  }

  function selectFromGraph(nodeId, rule) {
    // Toggle off if clicking the same node again
    if (state.selection && state.selection.source === 'graph' && state.selection.nodeId === nodeId) {
      clearSelection();
      return;
    }
    state.activeGapIndex = -1;
    state.gapMenuOpen = false;

    const phaseIds = new Set(rule.phases);
    const kernelIds = rule.kernels ? new Set(rule.kernels) : null;
    const [a, b] = computeRangeForRule(phaseIds, kernelIds);
    focusTimeRange(a, b, 0.14);

    const spanNs = b - a;
    const phaseNote = rule.phases.length === 1 ? phaseById.get(rule.phases[0])?.note : '';

    state.selection = {
      source: 'graph',
      nodeId,
      phaseIds,
      kernelIds,
      title: rule.title,
      subtitle: `${rule.phases.map(p => phaseById.get(p)?.shortLabel || p).join(' + ')} · ${fmtMs(spanNs)} (${fmtPct(spanNs / totalNs)})`,
      note: phaseNote || '展示该计算图模块在 4 设备 / 480 PE 上的完整仿真执行区间。',
      granularity: rule.granularity,
    };

    refreshAllViews();
  }

  function selectPhase(phaseId, { zoomToPhase = true } = {}) {
    if (state.selection && state.selection.source === 'phase' && state.selection.phaseIds.has(phaseId) && state.selection.phaseIds.size === 1) {
      clearSelection();
      return;
    }
    const ps = phaseById.get(phaseId);
    if (!ps) return;
    state.activeGapIndex = -1;
    state.gapMenuOpen = false;

    if (zoomToPhase) focusTimeRange(ps.start, ps.end, 0.12);

    state.selection = {
      source: 'phase',
      nodeId: null,
      phaseIds: new Set([phaseId]),
      kernelIds: null,
      title: phaseHeading(ps),
      subtitle: `${fmtMs(ps.start)} – ${fmtMs(ps.end)} · 跨度 ${fmtMs(ps.span)} (${fmtPct(ps.share)}) · ${nm(ps.count)} 条 PE 区间`,
      note: ps.note,
      granularity: 'phase',
    };

    const linkedNodes = Mapping.graphNodesForPhase(phaseId, state.visibleGraphIds);
    if (linkedNodes.length) panGraphToNode(linkedNodes[0]);
    refreshAllViews();
  }

  function selectKernel(kid, { zoomToKernel = true, event = null } = {}) {
    const ks = kernelStats.get(kid);
    if (!ks) return;
    state.activeGapIndex = -1;
    state.gapMenuOpen = false;

    if (zoomToKernel) focusTimeRange(ks.start, ks.end, 0.16);

    const km = Mapping.KERNEL_TO_NODES[kid];
    const phaseMeta = phaseById.get(ks.phase);

    let subtitle = `阶段 ${phaseMeta?.shortLabel || ks.phase} · ${fmtMs(ks.start)} – ${fmtMs(ks.end)} · 跨度 ${fmtMs(ks.span)} (${fmtPct(ks.share)})`;
    if (event) {
      const devId = Math.floor(event[2] / 120);
      const coreId = Math.floor((event[2] % 120) / 4);
      const peId = event[2] % 4;
      subtitle = `D${devId}/C${pad2(coreId)}/PE${peId} · 持续 ${fmtDuration(event[1])} · 同 Kernel 跨度 ${fmtMs(ks.span)}`;
    }

    state.selection = {
      source: event ? 'event' : 'kernel',
      nodeId: null,
      phaseIds: new Set([ks.phase]),
      kernelIds: new Set([kid]),
      event,
      title: kernelDisplayName(kid),
      subtitle: `${subtitle} · 原采集 ${kernelRawName(kid)} (K${kid})`,
      note: (km ? km.role + '。' : '') + (phaseMeta ? ' ' + phaseMeta.note : ''),
      granularity: 'kernel',
    };

    const linkedNodes = Mapping.graphNodesForKernel(kid, state.visibleGraphIds);
    if (linkedNodes.length) panGraphToNode(linkedNodes[0]);
    refreshAllViews();
  }

  function buildGapTipHtml(g) {
    return (
      `<strong>全层空白 #${g.order} · ${fmtMs(g.span)}${g.isLongest ? '（最长）' : ''}</strong>` +
      `衔接：${g.transition}\n` +
      `时间：${fmtMs3(g.start)} – ${fmtMs3(g.end)}\n` +
      `状态：4 设备 480 PE 均无执行记录` +
      `<span class="tip-link">点击在泳道定位并放大</span>`
    );
  }

  function syncGapMarkStates() {
    phaseRibbonEl.querySelectorAll('.phase-ribbon-gap').forEach(el => {
      const idx = Number(el.dataset.gapIndex);
      el.classList.toggle('is-hovered', idx === state.hoveredGapIndex);
      el.classList.toggle('is-selected', idx === state.activeGapIndex);
    });
    seqRailTrackEl.querySelectorAll('.sequence-gap-mark').forEach(el => {
      const idx = Number(el.dataset.gapIndex);
      el.classList.toggle('is-hovered', idx === state.hoveredGapIndex);
      el.classList.toggle('is-selected', idx === state.activeGapIndex);
    });
  }

  function setHoveredGap(index, clientX, clientY) {
    state.hoveredGapIndex = index;
    syncGapMarkStates();
    renderSwimlaneOverlay();
    if (index >= 0 && clientX !== undefined && clientY !== undefined) {
      const g = gapEntries[index];
      if (g) showTip(buildGapTipHtml(g), clientX, clientY);
    } else {
      hideTip();
    }
  }

  function selectGap(index) {
    const g = gapEntries[index];
    if (!g) return;
    if (state.activeGapIndex === index && state.selection?.source === 'gap') {
      clearSelection();
      return;
    }
    state.activeGapIndex = index;
    state.hoveredGapIndex = -1;
    state.gapMenuOpen = false;
    hideTip();

    const pad = Math.max(g.span * 2.2, 8e6);
    focusTimeRange(g.start - pad, g.end + pad, 0);

    state.selection = {
      source: 'gap',
      gapIndex: index,
      nodeId: null,
      phaseIds: new Set(g.phaseIds),
      kernelIds: null,
      title: `全层空白 #${g.order} · ${fmtMs(g.span)}${g.isLongest ? '（最长）' : ''}`,
      subtitle: `${fmtMs3(g.start)} – ${fmtMs3(g.end)} · 位于 ${g.transition} 之间`,
      note: '此时 4 个设备的 480 条 PE 泳道均未记录到执行区间。空白仅反映仿真调度与核间衔接间隔，不能直接等同于硬件空闲。',
      granularity: 'gap',
    };

    const firstPhase = g.nextPhase || g.prevPhase;
    if (firstPhase) {
      const linkedNodes = Mapping.graphNodesForPhase(firstPhase, state.visibleGraphIds);
      if (linkedNodes.length) panGraphToNode(linkedNodes[0]);
    }
    refreshAllViews();
  }

  function renderGapDropdown() {
    gapDropdownEl.hidden = !state.gapMenuOpen;
    gapMenuBtn.setAttribute('aria-expanded', String(state.gapMenuOpen));
    gapMenuBtn.classList.toggle('is-active', state.activeGapIndex >= 0);
    if (gapClearBtn) gapClearBtn.hidden = state.activeGapIndex < 0;
    if (!state.gapMenuOpen) return;

    const maxSpan = longestGap[1] - longestGap[0] || 1;
    gapDropdownList.replaceChildren();

    for (const g of gapEntriesByDuration) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gap-option';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(state.activeGapIndex === g.index));
      const pct = Math.max(8, (g.span / maxSpan) * 100).toFixed(1);
      btn.innerHTML = `
        <span class="gap-opt-idx">#${g.order}</span>
        <span class="gap-opt-title">${g.transition}</span>
        <span class="gap-opt-dur">${fmtMs(g.span)}</span>
        <span class="gap-opt-sub">${(g.start / 1e6).toFixed(1)} – ${(g.end / 1e6).toFixed(1)} ms${g.isLongest ? ' · <em class="gap-opt-max">最长</em>' : ''}</span>
        <span class="gap-opt-bar"><i style="width:${pct}%"></i></span>
      `;
      btn.addEventListener('pointerenter', () => setHoveredGap(g.index));
      btn.addEventListener('pointerleave', () => setHoveredGap(-1));
      btn.addEventListener('click', () => selectGap(g.index));
      gapDropdownList.appendChild(btn);
    }
  }

  function clearSelection() {
    state.selection = null;
    state.activeGapIndex = -1;
    state.hoveredGapIndex = -1;
    state.gapMenuOpen = false;
    state.low = 0;
    state.high = totalNs;
    refreshAllViews();
  }

  function setHoverFromGraph(nodeId, rule, clientX, clientY) {
    state.hover = {
      source: 'graph',
      nodeId,
      phaseIds: new Set(rule.phases),
      kernelIds: rule.kernels ? new Set(rule.kernels) : null,
    };
    const item = lastProjected?.nodes.find(n => n.id === nodeId) || { label: rule.title };
    showTip(buildGraphTipHtml(item, rule), clientX, clientY);
    syncGraphHighlights();
    renderPhaseRibbon();
    renderSequenceRail();
    renderSwimlane();
  }

  function setHoverFromPhase(phaseId) {
    state.hover = {
      source: 'phase',
      nodeId: null,
      phaseIds: new Set([phaseId]),
      kernelIds: null,
    };
    syncGraphHighlights();
    renderPhaseRibbon();
    renderSequenceRail();
    renderSwimlane();
  }

  function clearHover() {
    if (!state.hover) return;
    state.hover = null;
    if (state.hoveredGapIndex < 0) hideTip();
    syncGraphHighlights();
    renderPhaseRibbon();
    renderSequenceRail();
    renderSwimlane();
  }

  // ==================== Right Stage: Phase Ribbon & Sequence Rail ====================
  function renderPhaseRibbon() {
    const viewSpan = state.high - state.low;
    const f = activeFilter();
    phaseRibbonEl.replaceChildren();

    // Render interactive all-PE gap bars on ribbon
    for (const g of gapEntries) {
      if (g.end < state.low || g.start > state.high) continue;
      const leftPct = clamp(((g.start - state.low) / viewSpan) * 100, 0, 100);
      const rightPct = clamp(((g.end - state.low) / viewSpan) * 100, 0, 100);
      const slit = document.createElement('button');
      slit.type = 'button';
      slit.className = 'phase-ribbon-gap';
      slit.dataset.gapIndex = String(g.index);
      slit.style.left = leftPct.toFixed(3) + '%';
      slit.style.width = Math.max(0.28, rightPct - leftPct).toFixed(3) + '%';
      slit.setAttribute('aria-label', `全层空白 #${g.order} · ${fmtMs(g.span)} · ${g.transition}`);
      if (state.hoveredGapIndex === g.index) slit.classList.add('is-hovered');
      if (state.activeGapIndex === g.index) slit.classList.add('is-selected');
      slit.addEventListener('pointerenter', ev => {
        ev.stopPropagation();
        setHoveredGap(g.index, ev.clientX, ev.clientY);
      });
      slit.addEventListener('pointermove', ev => {
        if (state.hoveredGapIndex === g.index) {
          showTip(buildGapTipHtml(g), ev.clientX, ev.clientY);
        }
      });
      slit.addEventListener('pointerleave', () => setHoveredGap(-1));
      slit.addEventListener('click', ev => {
        ev.stopPropagation();
        selectGap(g.index);
      });
      phaseRibbonEl.appendChild(slit);
    }

    for (const ps of phaseStats) {
      if (ps.end < state.low || ps.start > state.high) continue;
      const leftPct = clamp(((ps.start - state.low) / viewSpan) * 100, 0, 100);
      const rightPct = clamp(((ps.end - state.low) / viewSpan) * 100, 0, 100);
      const widthPct = rightPct - leftPct;
      if (widthPct < 0.35) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'phase-ribbon-seg';
      btn.style.left = leftPct.toFixed(3) + '%';
      btn.style.width = `calc(${widthPct.toFixed(3)}% - 2px)`;

      const isSel = state.selection?.phaseIds?.has(ps.id);
      const isHov = state.hover?.phaseIds?.has(ps.id);
      if (isSel) btn.classList.add('is-selected');
      else if (isHov) btn.classList.add('is-hovered');
      else if (f && f.phaseIds?.size) btn.classList.add('is-dimmed');

      const compactLabel = ps.compactLabel || ps.shortLabel;
      if (widthPct > 12) {
        btn.innerHTML = `<span>${ps.shortLabel}</span><small>${fmtMs(ps.span)}</small>`;
      } else if (widthPct > 7.5) {
        btn.innerHTML = `<span>${ps.shortLabel}</span>`;
      } else if (widthPct > 3.8) {
        btn.innerHTML = `<span>${compactLabel}</span>`;
      } else {
        btn.setAttribute('aria-label', `${ps.shortLabel} · ${fmtMs(ps.span)}`);
      }

      btn.addEventListener('click', () => selectPhase(ps.id, { zoomToPhase: true }));
      btn.addEventListener('pointerenter', ev => {
        setHoverFromPhase(ps.id);
        showTip(
          `<strong>${phaseHeading(ps)}</strong>` +
          `时间窗：${fmtMs(ps.start)} – ${fmtMs(ps.end)}\n` +
          `跨度：${fmtMs(ps.span)}（占全层 ${fmtPct(ps.share)}）\n` +
          `Kernel 数：${ps.kernelList.length} · PE 区间：${nm(ps.count)}` +
          `<span class="tip-link">点击聚焦阶段并联动左侧计算图</span>`,
          ev.clientX,
          ev.clientY
        );
      });
      btn.addEventListener('pointerleave', () => clearHover());
      phaseRibbonEl.appendChild(btn);
    }
  }

  function renderSequenceRail() {
    seqRailTrackEl.replaceChildren();

    for (const ps of phaseStats) {
      const leftPct = (ps.start / totalNs) * 100;
      const widthPct = (ps.span / totalNs) * 100;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sequence-seg';
      btn.style.left = leftPct.toFixed(3) + '%';
      btn.style.width = `max(4px, calc(${widthPct.toFixed(3)}% - 2px))`;

      const isSel = state.selection?.phaseIds?.has(ps.id);
      const isHov = state.hover?.phaseIds?.has(ps.id);
      if (isSel) btn.setAttribute('aria-current', 'step');
      if (isHov) btn.classList.add('is-hovered');

      const lbl = document.createElement('span');
      lbl.className = 'sequence-seg-label';
      lbl.textContent = `${ps.shortLabel} · ${fmtMs(ps.span)} (${fmtPct(ps.share)})`;
      btn.appendChild(lbl);

      btn.addEventListener('click', () => selectPhase(ps.id, { zoomToPhase: true }));
      btn.addEventListener('pointerenter', () => setHoverFromPhase(ps.id));
      btn.addEventListener('pointerleave', () => clearHover());
      seqRailTrackEl.appendChild(btn);
    }

    // Interactive gap markers on sequence rail
    for (const g of gapEntries) {
      const mark = document.createElement('button');
      mark.type = 'button';
      mark.className = 'sequence-gap-mark';
      mark.dataset.gapIndex = String(g.index);
      mark.style.left = ((g.start / totalNs) * 100).toFixed(3) + '%';
      mark.setAttribute('aria-label', `全层空白 #${g.order} · ${fmtMs(g.span)} · ${g.transition}`);
      if (state.hoveredGapIndex === g.index) mark.classList.add('is-hovered');
      if (state.activeGapIndex === g.index) mark.classList.add('is-selected');
      mark.addEventListener('pointerenter', ev => {
        ev.stopPropagation();
        setHoveredGap(g.index, ev.clientX, ev.clientY);
      });
      mark.addEventListener('pointermove', ev => {
        if (state.hoveredGapIndex === g.index) {
          showTip(buildGapTipHtml(g), ev.clientX, ev.clientY);
        }
      });
      mark.addEventListener('pointerleave', () => setHoveredGap(-1));
      mark.addEventListener('click', ev => {
        ev.stopPropagation();
        selectGap(g.index);
      });
      seqRailTrackEl.appendChild(mark);
    }

    // Current viewport bracket on rail
    const win = document.createElement('div');
    win.className = 'sequence-viewport-window';
    const wLeft = (state.low / totalNs) * 100;
    const wWidth = Math.max(1.2, ((state.high - state.low) / totalNs) * 100);
    win.style.left = wLeft.toFixed(3) + '%';
    win.style.width = wWidth.toFixed(3) + '%';
    seqRailTrackEl.appendChild(win);

    const zoomVal = totalNs / Math.max(1, state.high - state.low);
    const zoomText = zoomVal >= 10 ? Math.round(zoomVal) + '×' : zoomVal.toFixed(1) + '×';
    if (swimZoomReadout) swimZoomReadout.textContent = zoomText;
    swimFitBtn.title = `重置为全层视图（当前 ${zoomText}）`;
  }

  // ==================== Hardware Floor & Progressive Drill-Down ====================
  function currentFloor() {
    if (state.dev < 0) return 0; // 4 Devices
    if (state.core < 0) return 1; // 30 Cores
    return 2; // 4 PEs (thin lines)
  }

  function activeCoresOnDevice(devId) {
    const active = new Set();
    const f = activeFilter();
    const startLane = devId * 120;
    for (let c = 0; c < 30; c++) {
      let hasHit = false;
      for (let pe = 0; pe < 4 && !hasHit; pe++) {
        const list = slots[startLane + c * 4 + pe];
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          if (!f) { hasHit = true; break; }
          if (isEventHighlighted(e) === 'primary') { hasHit = true; break; }
        }
      }
      if (hasHit) active.add(c);
    }
    return active;
  }

  function setHardwareLevel(dev, core, { closeDie = true } = {}) {
    if (dev >= 0) {
      state.dev = clamp(dev, 0, 3);
      state.lastDev = state.dev;
      if (core >= 0) {
        state.core = clamp(core, 0, 29);
        state.lastCore = state.core;
      } else {
        state.core = -1;
      }
    } else {
      state.dev = -1;
      state.core = -1;
    }
    if (closeDie) {
      state.dieOpen = false;
      diePopoverEl.hidden = true;
      corePickBtn.setAttribute('aria-expanded', 'false');
    }
    refreshInvestigation();
    renderHardwareControls();
    renderSwimlane();
  }

  function stepUpHardwareFloor() {
    if (state.core >= 0) {
      setHardwareLevel(state.dev, -1);
      return true;
    }
    if (state.dev >= 0) {
      setHardwareLevel(-1, -1);
      return true;
    }
    return false;
  }

  function renderBreadcrumb() {
    breadcrumbEl.replaceChildren();
    const floor = currentFloor();

    const addCrumb = (label, isCurrent, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hw-crumb-btn';
      btn.textContent = label;
      if (isCurrent) {
        btn.setAttribute('aria-current', 'location');
      } else {
        btn.addEventListener('click', onClick);
      }
      breadcrumbEl.appendChild(btn);
    };
    const addSep = () => {
      const s = document.createElement('span');
      s.className = 'hw-crumb-sep';
      s.textContent = '›';
      breadcrumbEl.appendChild(s);
    };

    addCrumb('全机 4 设备', floor === 0, () => setHardwareLevel(-1, -1));
    if (floor >= 1) {
      addSep();
      addCrumb(`Device ${state.dev}`, floor === 1, () => setHardwareLevel(state.dev, -1));
    }
    if (floor >= 2) {
      addSep();
      addCrumb(`Core ${pad2(state.core)} · 4 PE`, true, null);
    }
  }

  function renderCoreDiePopover() {
    diePopoverEl.hidden = !state.dieOpen;
    corePickBtn.setAttribute('aria-expanded', String(state.dieOpen));
    if (!state.dieOpen) return;

    const targetDev = state.dev >= 0 ? state.dev : state.lastDev;
    const activeSet = activeCoresOnDevice(targetDev);
    dieTitleEl.textContent = `Device ${targetDev} · 30 Core 阵列`;
    dieGridEl.replaceChildren();

    for (let c = 0; c < 30; c++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hw-die-cell' + (activeSet.has(c) ? ' is-active' : '');
      btn.textContent = pad2(c);
      btn.setAttribute('aria-pressed', String(state.dev === targetDev && state.core === c));
      btn.title = `Device ${targetDev} / Core ${pad2(c)}` + (activeSet.has(c) ? ' · 当前聚焦有执行' : '');
      btn.addEventListener('click', () => setHardwareLevel(targetDev, c));
      dieGridEl.appendChild(btn);
    }
  }

  function renderHardwareControls() {
    const floor = currentFloor();
    floorBtns.forEach((btn, idx) => btn.setAttribute('aria-pressed', String(idx === floor)));
    // Slide glowing elevator thumb cleanly along the recessed track
    elevatorThumbEl.style.transform = `translateY(${floor * 124}%)`;

    // Update miniature 4-device board LEDs
    document.querySelectorAll('[data-mini-dev]').forEach(el => {
      const d = Number(el.dataset.miniDev);
      el.classList.toggle('is-lit', state.dev === d);
      el.classList.toggle('is-dim', state.dev >= 0 && state.dev !== d);
    });

    // Update miniature 6×5 core die LEDs
    miniCoresSvg.querySelectorAll('[data-mini-core]').forEach(el => {
      const c = Number(el.dataset.miniCore);
      el.classList.toggle('is-lit', state.core === c);
      el.classList.toggle('is-dim', state.core >= 0 && state.core !== c);
    });

    // Device D0..D3 tactile keys
    devSwitchBtns.forEach(btn => {
      const d = Number(btn.dataset.dev);
      btn.setAttribute('aria-pressed', String(state.dev === d));
    });

    // Core stepper readout
    if (state.core >= 0) {
      corePickBtn.textContent = 'C' + pad2(state.core);
      corePickBtn.classList.add('is-focused');
    } else {
      corePickBtn.textContent = 'ALL';
      corePickBtn.classList.remove('is-focused');
    }

    renderBreadcrumb();
    renderCoreDiePopover();
  }

  // ==================== Right Stage: High-DPI Swimlane Canvas ====================
  let swimGeom = { W: 0, H: 0, L: 108, R: 0, Y: 26, B: 0, scale: 1, rows: [], hitTargets: [] };
  let swimHoverPt = null;
  let swimHoverEvent = null;
  let swimHoverTarget = null;
  let swimDrag = null;

  function timeToX(t) {
    return swimGeom.L + (t - state.low) * swimGeom.scale;
  }

  function xToTime(x) {
    return Math.round(state.low + (x - swimGeom.L) / swimGeom.scale);
  }

  function prettyStep(target) {
    const base = 10 ** Math.floor(Math.log10(Math.max(1, target)));
    return base * ([1, 2, 2.5, 5, 10].find(v => v * base >= target) || 10);
  }

  function drawDeviceBadge(ctx, cx, cy, devIndex, isHovered = false, compact = false) {
    ctx.save();
    const r = compact ? 8.5 : 10.5;
    const s = compact ? 0.78 : 0.92;
    ctx.fillStyle = isHovered ? '#333338' : '#212124';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    if (isHovered) {
      ctx.strokeStyle = 'rgba(242,242,242,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.strokeStyle = isHovered ? '#f2f2f2' : '#9c9ca4';
    ctx.lineWidth = 1.15;
    ctx.strokeRect(cx - 4.2 * s, cy - 4.2 * s, 8.4 * s, 8.4 * s);
    ctx.beginPath();
    ctx.moveTo(cx - 2 * s, cy - 6.8 * s); ctx.lineTo(cx - 2 * s, cy - 4.2 * s);
    ctx.moveTo(cx + 2 * s, cy - 6.8 * s); ctx.lineTo(cx + 2 * s, cy - 4.2 * s);
    ctx.moveTo(cx - 2 * s, cy + 4.2 * s); ctx.lineTo(cx - 2 * s, cy + 6.8 * s);
    ctx.moveTo(cx + 2 * s, cy + 4.2 * s); ctx.lineTo(cx + 2 * s, cy + 6.8 * s);
    ctx.moveTo(cx - 6.8 * s, cy - 2 * s); ctx.lineTo(cx - 4.2 * s, cy - 2 * s);
    ctx.moveTo(cx - 6.8 * s, cy + 2 * s); ctx.lineTo(cx - 4.2 * s, cy + 2 * s);
    ctx.moveTo(cx + 4.2 * s, cy - 2 * s); ctx.lineTo(cx + 6.8 * s, cy - 2 * s);
    ctx.moveTo(cx + 4.2 * s, cy + 2 * s); ctx.lineTo(cx + 6.8 * s, cy + 2 * s);
    ctx.stroke();

    ctx.fillStyle = isHovered ? '#ffffff' : '#e2e2e6';
    ctx.font = `500 ${compact ? 11.5 : 12.5}px "Inter", "PingFang SC", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const textX = cx + r + 7;
    ctx.fillText('Device ' + devIndex, textX, cy + 0.5);
    if (isHovered && compact) {
      ctx.fillStyle = '#a8a8b0';
      ctx.font = '10.5px "JetBrains Mono", monospace';
      ctx.fillText('› 30C', textX + 54, cy + 0.5);
    }
    ctx.restore();
  }

  function renderSwimlane() {
    const bounds = swimCanvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const W = Math.round(bounds.width);
    const H = Math.round(bounds.height);
    for (const c of [swimCanvas, baseCanvas]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }

    baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    swimCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const L = 44;
    const R = W;
    const Y = 24;
    const B = H - 4;
    const ns = Math.max(1, state.high - state.low);
    const scale = (R - L) / ns;
    const rows = [];
    const hitTargets = [];
    const floor = currentFloor();

    swimGeom = { W, H, L, R, Y, B, scale, rows, hitTargets, floor };

    // Neutral dark canvas ground
    baseCtx.fillStyle = '#111111';
    baseCtx.fillRect(0, 0, W, H);

    // Top Time Ruler
    const tick = prettyStep(ns / Math.max(1, Math.floor((R - L) / 96)));
    const unit = tick >= 1e9 ? 1e9 : tick >= 1e6 ? 1e6 : tick >= 1e3 ? 1e3 : 1;
    const unitTag = { 1: 'ns', 1000: 'µs', 1e6: 'ms', 1e9: 's' }[unit];
    const places = Math.max(0, Math.ceil(-Math.log10(tick / unit))) + ((tick / unit) % 1 !== 0 ? 1 : 0);

    baseCtx.textBaseline = 'middle';
    baseCtx.textAlign = 'right';
    baseCtx.font = '10px "JetBrains Mono", Consolas, monospace';
    baseCtx.fillStyle = '#767676';
    baseCtx.fillText(unitTag, L - 8, 11);

    // Subtle vertical time ticks across full canvas
    for (let j = Math.ceil(state.low / tick); j * tick <= state.high; j++) {
      const x = timeToX(tick * j);
      if (x < L || x > R) continue;
      baseCtx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      baseCtx.fillRect(Math.round(x), Y, 1, B - Y);
      baseCtx.fillStyle = '#7e7e7e';
      baseCtx.font = '10.5px "JetBrains Mono", Consolas, monospace';
      const txt = (tick * j / unit).toFixed(places);
      baseCtx.textAlign = 'center';
      baseCtx.fillText(txt, clamp(x, L + 16, R - 18), 12);
    }

    // Coral-red gap markers along the top ruler
    for (const [ga, gb] of layer.gaps) {
      if (gb < state.low || ga > state.high) continue;
      const gx = Math.max(L, timeToX(ga));
      const gw = Math.max(1.5, Math.min(R, timeToX(gb)) - gx);
      baseCtx.fillStyle = 'rgba(253, 86, 68, 0.65)';
      baseCtx.fillRect(gx, Y - 4, gw, 3);
    }

    // ==================== FLOOR 2: Single Core -> 4 Sleek Thin PE Lines ====================
    if (floor === 2) {
      const d = state.dev;
      const c = state.core;
      const availH = B - Y;
      const lanePitch = clamp(Math.floor((availH - 96) / 4), 56, 76);
      const groupH = lanePitch * 4;
      const startY = Y + Math.max(46, Math.round((availH - groupH) * 0.44));

      // Subtle hardware header strip directly above the 4 thin lines (aligned cleanly to L)
      const headerY = startY - 24;
      drawDeviceBadge(baseCtx, L + 11, headerY, d, false, false);
      baseCtx.fillStyle = '#8e8e96';
      baseCtx.font = '500 12px "JetBrains Mono", Consolas, monospace';
      baseCtx.textAlign = 'left';
      baseCtx.textBaseline = 'middle';
      baseCtx.fillText(`·  C${pad2(c)}  ·  4 PE 执行细线`, L + 86, headerY + 0.5);

      // Clickable "↑ 返回 30 Core" pill on top-right of the 4-line block
      const backW = 104;
      const backH = 22;
      const backX = R - backW;
      const backY = headerY - backH / 2;
      const backHover = swimHoverTarget?.type === 'up';
      baseCtx.fillStyle = backHover ? '#2c2c32' : '#1b1b1e';
      baseCtx.strokeStyle = backHover ? '#6a6a72' : '#303036';
      baseCtx.lineWidth = 1;
      baseCtx.beginPath();
      baseCtx.roundRect(backX, backY, backW, backH, 11);
      baseCtx.fill();
      baseCtx.stroke();
      baseCtx.fillStyle = backHover ? '#ffffff' : '#c8c8ce';
      baseCtx.font = '500 11px "Inter", "PingFang SC", sans-serif';
      baseCtx.textAlign = 'center';
      baseCtx.fillText('↑ 返回 30 Core', backX + backW / 2, headerY + 0.5);
      hitTargets.push({ type: 'up', x: backX, y: backY, w: backW, h: backH });

      // Hairline top border above PE0
      baseCtx.fillStyle = '#242428';
      baseCtx.fillRect(L, startY - 6, R - L, 1);

      for (let pe = 0; pe < 4; pe++) {
        const lane = d * 120 + c * 4 + pe;
        const rowY = startY + pe * lanePitch;
        const railY = Math.round(rowY + lanePitch * 0.62);
        rows.push({ lane, y: rowY, h: lanePitch, railY, dev: d, core: c, pe, thin: true });

        // Left PE label aligned tightly to the thin line
        baseCtx.textAlign = 'right';
        baseCtx.textBaseline = 'middle';
        baseCtx.font = '500 11px "JetBrains Mono", Consolas, monospace';
        baseCtx.fillStyle = '#b4b4bc';
        baseCtx.fillText(`PE${pe}`, L - 8, railY);

        // Subtle terminal pin dot on the left end of each rail
        baseCtx.fillStyle = '#3a3a40';
        baseCtx.beginPath();
        baseCtx.arc(L + 1, railY, 2, 0, Math.PI * 2);
        baseCtx.fill();

        // Thin 1px horizontal baseline guide track
        baseCtx.fillStyle = '#252529';
        baseCtx.fillRect(L, railY, R - L, 1);

        // Render Kernel intervals as crisp 6px thin lines with edge ticks + floating labels
        const list = slots[lane];
        let lastLabelRight = -Infinity;

        for (let ei = 0; ei < list.length; ei++) {
          const e = list[ei];
          if (e[0] >= state.high) break;
          if (e[0] + e[1] <= state.low) continue;

          const x = Math.max(L, timeToX(e[0]));
          const end = Math.min(R, timeToX(e[0] + e[1]));
          const w = Math.max(1.5, end - x);
          const mode = isEventHighlighted(e);

          const isPrimary = mode === 'primary';
          const lineH = isPrimary ? 7 : 5;
          const lineTop = railY - lineH / 2;

          if (isPrimary) {
            baseCtx.globalAlpha = 1;
            baseCtx.fillStyle = '#f4f4f4';
          } else if (mode === 'context') {
            baseCtx.globalAlpha = 0.58;
            baseCtx.fillStyle = '#8b94a0';
          } else if (mode === 'dim') {
            baseCtx.globalAlpha = 0.22;
            baseCtx.fillStyle = '#5a6068';
          } else {
            baseCtx.globalAlpha = 0.95;
            baseCtx.fillStyle = PHASE_FILL[layer.names[e[7]]] || '#8a939e';
          }

          // Main sleek thin line
          baseCtx.fillRect(x, lineTop, w, lineH);

          // Crisp micro end-ticks (hardware logic analyzer precision)
          if (w >= 6) {
            baseCtx.fillRect(x, railY - 5, 1, 10);
            baseCtx.fillRect(end - 1, railY - 5, 1, 10);
          }

          // Clean floating operator name directly above the thin line (anti-overlap checked)
          if (w >= 18 && x >= lastLabelRight + 5) {
            const fullLbl = kernelDisplayName(e[6]);
            const shortLbl = kernelShortName(e[6]);
            baseCtx.font = (isPrimary ? '600 ' : '500 ') + '11px "JetBrains Mono", Consolas, monospace';
            const fullW = baseCtx.measureText(fullLbl).width;
            const shortW = baseCtx.measureText(shortLbl).width;
            const nextEv = list[ei + 1];
            const availW = nextEv && nextEv[0] < state.high ? Math.max(w, timeToX(nextEv[0]) - x - 6) : Math.max(w, R - x - 4);
            const maxAllowed = Math.min(availW, w + 18);
            const useLbl = fullW <= maxAllowed ? fullLbl : (shortW <= maxAllowed ? shortLbl : '');
            if (useLbl) {
              baseCtx.textAlign = 'left';
              baseCtx.textBaseline = 'alphabetic';
              baseCtx.fillStyle = isPrimary ? '#f4f4f4' : (mode === 'dim' ? '#58585e' : '#c8ccd2');
              baseCtx.globalAlpha = mode === 'dim' ? 0.5 : 1;
              baseCtx.fillText(useLbl, x, railY - 11);
              lastLabelRight = x + baseCtx.measureText(useLbl).width;
            }
          }

          // Subtle duration readout beneath the thin line when interval is wide
          if (w >= 112 && mode !== 'dim') {
            baseCtx.font = '10px "JetBrains Mono", Consolas, monospace';
            baseCtx.textAlign = 'left';
            baseCtx.textBaseline = 'top';
            baseCtx.fillStyle = isPrimary ? '#b8b8be' : '#6c7078';
            baseCtx.globalAlpha = 1;
            baseCtx.fillText(fmtDuration(e[1]), x, railY + 9);
          }
          baseCtx.globalAlpha = 1;
        }
      }

      // Subtle bottom hairline
      baseCtx.fillStyle = '#242428';
      baseCtx.fillRect(L, startY + groupH + 4, R - L, 1);

      renderSwimlaneOverlay();
      return;
    }

    // ==================== FLOOR 0 (4 Devices) & FLOOR 1 (30 Cores) ====================
    const devices = state.dev < 0 ? [0, 1, 2, 3] : [state.dev];
    const gapBetweenDevs = devices.length > 1 ? 8 : 0;
    const bandHeaderH = floor === 0 ? 22 : 28;
    const bandTotalH = (B - Y - (devices.length - 1) * gapBetweenDevs) / devices.length;
    const bandBodyH = Math.max(40, bandTotalH - bandHeaderH);
    const coreGap = floor === 1 ? 2 : 0;
    const corePitch = (bandBodyH - coreGap * 29) / 30;
    const peRowH = floor === 1 ? corePitch / 4 : bandBodyH / 120;

    for (let i = 0; i < devices.length; i++) {
      const d = devices[i];
      const bandTop = Y + (bandTotalH + gapBetweenDevs) * i;
      const bodyTop = bandTop + bandHeaderH;

      // Top inline Device header strip directly above each Device's bars (zero wasted left column!)
      if (floor === 0) {
        const isDevHover = swimHoverTarget?.type === 'dev' && swimHoverTarget.dev === d;
        if (isDevHover) {
          baseCtx.fillStyle = 'rgba(255, 255, 255, 0.045)';
          baseCtx.fillRect(L, bandTop, R - L, bandHeaderH);
        }
        drawDeviceBadge(baseCtx, L + 9, bandTop + bandHeaderH / 2, d, isDevHover, true);
        hitTargets.push({ type: 'dev', dev: d, x: L, y: bandTop, w: 140, h: bandHeaderH });
      } else {
        const isUpHover = swimHoverTarget?.type === 'up';
        drawDeviceBadge(baseCtx, L + 11, bandTop + bandHeaderH / 2, d, isUpHover, false);
        baseCtx.fillStyle = '#7e7e86';
        baseCtx.font = '500 11px "JetBrains Mono", Consolas, monospace';
        baseCtx.textAlign = 'left';
        baseCtx.textBaseline = 'middle';
        baseCtx.fillText('·  30 Cores  ·  点击核号进入 4 PE 细线', L + 86, bandTop + bandHeaderH / 2 + 0.5);

        // Clickable "↑ 返回全机" pill on top-right
        const backW = 86;
        const backH = 20;
        const backX = R - backW;
        const backY = bandTop + (bandHeaderH - backH) / 2;
        baseCtx.fillStyle = isUpHover ? '#2c2c32' : '#1b1b1e';
        baseCtx.strokeStyle = isUpHover ? '#6a6a72' : '#303036';
        baseCtx.lineWidth = 1;
        baseCtx.beginPath();
        baseCtx.roundRect(backX, backY, backW, backH, 10);
        baseCtx.fill();
        baseCtx.stroke();
        baseCtx.fillStyle = isUpHover ? '#ffffff' : '#c8c8ce';
        baseCtx.font = '500 10.5px "Inter", "PingFang SC", sans-serif';
        baseCtx.textAlign = 'center';
        baseCtx.fillText('↑ 返回全机', backX + backW / 2, bandTop + bandHeaderH / 2 + 0.5);

        hitTargets.push({ type: 'up', dev: d, x: L, y: bandTop, w: 96, h: bandHeaderH });
        hitTargets.push({ type: 'up', dev: d, x: backX, y: backY, w: backW, h: backH });
      }

      // Subtle band backdrop for execution bars
      baseCtx.fillStyle = '#141416';
      baseCtx.fillRect(L, bodyTop, R - L, bandBodyH);

      for (let c = 0; c < 30; c++) {
        const coreTop = bodyTop + c * (corePitch + coreGap);
        const isCoreHover = floor === 1 && swimHoverTarget?.type === 'core' && swimHoverTarget.core === c;

        if (floor === 1) {
          hitTargets.push({ type: 'core', dev: d, core: c, x: 0, y: coreTop, w: L - 2, h: corePitch + coreGap });
          if (isCoreHover) {
            baseCtx.fillStyle = 'rgba(255, 255, 255, 0.05)';
            baseCtx.fillRect(0, coreTop, R, corePitch);
          } else if (c % 2 === 1) {
            baseCtx.fillStyle = '#17171a';
            baseCtx.fillRect(L, coreTop, R - L, corePitch);
          }
          baseCtx.textAlign = 'right';
          baseCtx.textBaseline = 'middle';
          baseCtx.font = (isCoreHover ? '600 ' : '400 ') + '10.5px "JetBrains Mono", Consolas, monospace';
          baseCtx.fillStyle = isCoreHover ? '#ffffff' : '#7a7a82';
          baseCtx.fillText(`C${pad2(c)}`, L - 8, coreTop + corePitch / 2);
        } else {
          if (c % 2 === 1) {
            baseCtx.fillStyle = '#17171a';
            baseCtx.fillRect(L, coreTop, R - L, corePitch);
          }
          if (c % 5 === 0) {
            baseCtx.fillStyle = '#202024';
            baseCtx.fillRect(L, coreTop, R - L, 0.5);
          }
          if (c % 10 === 0 && bandBodyH > 90) {
            baseCtx.textAlign = 'right';
            baseCtx.textBaseline = 'middle';
            baseCtx.fillStyle = '#62626a';
            baseCtx.font = '10px "JetBrains Mono", Consolas, monospace';
            baseCtx.fillText(`C${pad2(c)}`, L - 8, coreTop + Math.max(5, corePitch / 2));
          }
        }

        for (let pe = 0; pe < 4; pe++) {
          const lane = d * 120 + c * 4 + pe;
          const y = coreTop + pe * peRowH;
          rows.push({ lane, y, h: peRowH, dev: d, core: c, pe, thin: false });
        }
      }

      // Clean 1px top hairline for the execution bar area
      baseCtx.fillStyle = '#26262a';
      baseCtx.fillRect(L, bodyTop, R - L, 1);
    }

    // Draw PE Kernel execution intervals for Floor 0 & Floor 1
    for (let ri = 0; ri < rows.length; ri++) {
      const { lane, y, h } = rows[ri];
      const list = slots[lane];
      const padY = floor === 1 ? Math.max(0.5, h * 0.16) : (h >= 3 ? 0.35 : 0);
      const barH = Math.max(0.85, h - 2 * padY);

      for (let ei = 0; ei < list.length; ei++) {
        const e = list[ei];
        if (e[0] >= state.high) break;
        if (e[0] + e[1] <= state.low) continue;

        const x = Math.max(L, timeToX(e[0]));
        const end = Math.min(R, timeToX(e[0] + e[1]));
        const w = Math.max(1.0, end - x);
        const mode = isEventHighlighted(e);

        if (mode === 'primary') {
          baseCtx.globalAlpha = 1;
          baseCtx.fillStyle = '#f2f2f2';
        } else if (mode === 'context') {
          baseCtx.globalAlpha = 0.52;
          baseCtx.fillStyle = '#7a838e';
        } else if (mode === 'dim') {
          baseCtx.globalAlpha = 0.16;
          baseCtx.fillStyle = '#4e545c';
        } else {
          baseCtx.globalAlpha = 0.92;
          baseCtx.fillStyle = PHASE_FILL[layer.names[e[7]]] || '#767e88';
        }

        baseCtx.fillRect(x, y + padY, w, barH);
        baseCtx.globalAlpha = 1;
      }
    }

    renderSwimlaneOverlay();
  }

  function renderSwimlaneOverlay() {
    const { W, H, L, R, Y, B, rows } = swimGeom;
    if (!W || !H) return;
    swimCtx.clearRect(0, 0, W, H);
    swimCtx.drawImage(baseCanvas, 0, 0, W, H);

    // Highlight selected all-PE gap (and hovered gap preview) in coral-red (#fd5644)
    if (state.hoveredGapIndex >= 0 && state.hoveredGapIndex !== state.activeGapIndex) {
      const hg = gapEntries[state.hoveredGapIndex];
      if (hg && hg.end >= state.low && hg.start <= state.high) {
        const hx = Math.max(L, timeToX(hg.start));
        const hend = Math.min(R, timeToX(hg.end));
        swimCtx.fillStyle = 'rgba(253, 86, 68, 0.24)';
        swimCtx.fillRect(hx, Y, Math.max(2, hend - hx), B - Y);
      }
    }
    if (state.activeGapIndex >= 0) {
      const ag = gapEntries[state.activeGapIndex];
      if (ag) {
        const gx = Math.max(L, timeToX(ag.start));
        const gend = Math.min(R, timeToX(ag.end));
        if (gend > gx) {
          swimCtx.fillStyle = 'rgba(253, 86, 68, 0.16)';
          swimCtx.fillRect(gx, Y, gend - gx, B - Y);
          swimCtx.strokeStyle = '#fd5644';
          swimCtx.lineWidth = 1.2;
          swimCtx.strokeRect(gx + 0.5, Y + 0.5, Math.max(2, gend - gx - 1), B - Y - 1);

          swimCtx.fillStyle = '#fd5644';
          swimCtx.font = '600 11px "JetBrains Mono", Consolas, monospace';
          swimCtx.textAlign = 'center';
          swimCtx.textBaseline = 'top';
          const gapLbl = ag.isLongest ? `最长空白 ${fmtMs(ag.span)}` : `空白 #${ag.order} · ${fmtMs(ag.span)}`;
          swimCtx.fillText(gapLbl, clamp((gx + gend) / 2, L + 54, R - 54), Y + 6);
        }
      }
    }

    // Highlight pinned specific PE event
    const selEv = state.selection?.event;
    if (selEv) {
      const row = rows.find(r => r.lane === selEv[2]);
      if (row) {
        const x = Math.max(L, timeToX(selEv[0]));
        const end = Math.min(R, timeToX(selEv[0] + selEv[1]));
        if (end >= x) {
          swimCtx.strokeStyle = '#ffffff';
          swimCtx.lineWidth = 1.6;
          if (row.thin) {
            swimCtx.strokeRect(x - 2, row.railY - 7, Math.max(5, end - x + 4), 14);
          } else {
            swimCtx.strokeRect(x - 1, row.y - 1, Math.max(4, end - x + 2), Math.max(4, row.h + 2));
          }
        }
      }
    }

    // Drag box-zoom selection
    if (swimDrag && swimDrag.mode === 'zoom') {
      const x0 = Math.min(swimDrag.sx, swimDrag.nowX);
      const w = Math.abs(swimDrag.nowX - swimDrag.sx);
      swimCtx.fillStyle = 'rgba(242, 242, 242, 0.12)';
      swimCtx.fillRect(x0, Y, w, B - Y);
      swimCtx.strokeStyle = 'rgba(242, 242, 242, 0.55)';
      swimCtx.lineWidth = 1;
      swimCtx.strokeRect(x0 + 0.5, Y + 0.5, Math.max(1, w - 1), B - Y - 1);
    } else if (swimHoverPt && swimHoverPt.x >= L && swimHoverPt.x <= R && swimHoverPt.y >= Y && swimHoverPt.y <= B) {
      swimCtx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      swimCtx.fillRect(Math.round(swimHoverPt.x), Y, 1, B - Y);
      if (swimGeom.floor !== 2) {
        swimCtx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        swimCtx.fillRect(L, Math.round(swimHoverPt.y), R - L, 1);
      }
    }
  }

  function hitHeaderTarget(x, y) {
    for (const t of swimGeom.hitTargets || []) {
      if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return t;
    }
    return null;
  }

  function hitSwimlane(x, y) {
    const { L, R, rows } = swimGeom;
    if (x < L || x > R) return null;
    const row = rows.find(r => {
      if (r.thin) return Math.abs(y - r.railY) <= 22;
      return y >= r.y && y < r.y + r.h;
    });
    if (!row) return null;
    let best = null;
    let bestDist = Infinity;
    const list = slots[row.lane];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const a = timeToX(e[0]);
      if (a > x + 4) break;
      const b = timeToX(e[0] + e[1]);
      if (b < L || a > R) continue;
      const dist = Math.max(0, a - x, x - b);
      if (dist < bestDist && dist <= 4) {
        best = e;
        bestDist = dist;
        if (dist === 0) break;
      }
    }
    return best;
  }

  function swimPointerPos(ev) {
    const rect = swimCanvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  }

  swimCanvas.addEventListener('pointermove', ev => {
    const pt = swimPointerPos(ev);
    if (swimDrag) {
      swimDrag.nowX = clamp(pt.x, swimGeom.L, swimGeom.R);
      if (!swimDrag.moved && Math.abs(swimDrag.nowX - swimDrag.sx) > 4) {
        swimDrag.moved = true;
        swimCanvas.classList.add(swimDrag.mode === 'zoom' ? 'is-zooming' : 'is-panning');
      }
      if (swimDrag.moved && swimDrag.mode === 'pan') {
        const dt = (swimDrag.nowX - swimDrag.sx) / swimGeom.scale;
        const span = swimDrag.origHigh - swimDrag.origLow;
        state.low = clamp(Math.round(swimDrag.origLow - dt), 0, totalNs - span);
        state.high = state.low + span;
        renderPhaseRibbon();
        renderSequenceRail();
        renderSwimlane();
      } else {
        renderSwimlaneOverlay();
      }
      return;
    }

    swimHoverPt = pt;
    const target = hitHeaderTarget(pt.x, pt.y);
    const targetChanged = (target?.type !== swimHoverTarget?.type) ||
      (target?.dev !== swimHoverTarget?.dev) ||
      (target?.core !== swimHoverTarget?.core);

    if (targetChanged) {
      swimHoverTarget = target;
      swimCanvas.classList.toggle('is-pointer', Boolean(target));
      renderSwimlane();
    }

    if (target) {
      if (swimHoverEvent) {
        swimHoverEvent = null;
        clearHover();
      }
      if (target.type === 'dev') {
        showTip(`<strong>Device ${target.dev}</strong>30 Cores · 120 PE 泳道<span class="tip-link">点击进入单设备 30 Core 视图</span>`, ev.clientX, ev.clientY);
      } else if (target.type === 'core') {
        showTip(`<strong>Device ${target.dev} / C${pad2(target.core)}</strong>4 条 PE 执行轨<span class="tip-link">点击进入 4 条 PE 细线视图</span>`, ev.clientX, ev.clientY);
      } else if (target.type === 'up' && target.dev !== undefined) {
        showTip(`<strong>Device ${target.dev}</strong>30 Cores · 120 PE 泳道<span class="tip-link">点击返回全机 4 设备视图</span>`, ev.clientX, ev.clientY);
      } else if (target.type === 'up') {
        hideTip();
      }
      return;
    }

    const hit = hitSwimlane(pt.x, pt.y);
    if (hit !== swimHoverEvent) {
      swimHoverEvent = hit;
      if (hit) {
        const pid = layer.names[hit[7]];
        state.hover = {
          source: 'swimlane',
          nodeId: null,
          phaseIds: new Set([pid]),
          kernelIds: new Set([hit[6]]),
          event: hit,
        };
        syncGraphHighlights();
        renderPhaseRibbon();
        renderSequenceRail();
        renderSwimlane();
      } else {
        clearHover();
      }
    } else {
      renderSwimlaneOverlay();
    }

    if (hit) {
      const [t, len, lane, di, task, block, kid, group] = hit;
      const pid = layer.names[group];
      const ps = phaseById.get(pid);
      const km = Mapping.KERNEL_TO_NODES[kid];
      const devId = Math.floor(lane / 120);
      const coreId = Math.floor((lane % 120) / 4);
      const peId = lane % 4;
      const drillHint = swimGeom.floor < 2 ? ' · 双击下钻' : '';
      showTip(
        `<strong>${kernelDisplayName(kid)}</strong>` +
        `阶段：${ps?.shortLabel || pid}（原始采集：${pid} / ${kernelRawName(kid)} · K${kid}）\n` +
        `位置：Device ${devId} / C${pad2(coreId)} / PE ${peId}\n` +
        `任务：Task ${task} · Block ${block}\n` +
        `起点：${fmtMs3(t)} · 持续：${fmtDuration(len)}` +
        `<span class="tip-link">计算图对应：${km ? km.role : ps?.title}（点击锁定联动${drillHint}）</span>`,
        ev.clientX,
        ev.clientY
      );
    } else {
      hideTip();
    }
  });

  swimCanvas.addEventListener('pointerleave', () => {
    swimHoverPt = null;
    swimHoverEvent = null;
    if (swimHoverTarget) {
      swimHoverTarget = null;
      swimCanvas.classList.remove('is-pointer');
      renderSwimlane();
    }
    if (!swimDrag) {
      clearHover();
      renderSwimlaneOverlay();
    }
  });

  swimCanvas.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    const pt = swimPointerPos(ev);

    // Direct single-click on left Device / Core headers or "↑ 返回 30 Core" pill
    const target = hitHeaderTarget(pt.x, pt.y);
    if (target) {
      hideTip();
      if (target.type === 'dev') setHardwareLevel(target.dev, -1);
      else if (target.type === 'core') setHardwareLevel(target.dev, target.core);
      else if (target.type === 'up') stepUpHardwareFloor();
      return;
    }

    if (pt.x < swimGeom.L || pt.x > swimGeom.R) return;
    hideTip();
    swimCanvas.setPointerCapture(ev.pointerId);
    const mode = (ev.shiftKey || pt.y < swimGeom.Y) ? 'zoom' : 'pan';
    swimDrag = {
      mode,
      sx: pt.x,
      sy: pt.y,
      nowX: pt.x,
      origLow: state.low,
      origHigh: state.high,
      moved: false,
    };
  });

  swimCanvas.addEventListener('pointerup', ev => {
    if (!swimDrag) return;
    const d = swimDrag;
    swimDrag = null;
    swimCanvas.classList.remove('is-panning', 'is-zooming');

    if (d.moved && d.mode === 'zoom') {
      const a = xToTime(Math.min(d.sx, d.nowX));
      const b = xToTime(Math.max(d.sx, d.nowX));
      focusTimeRange(a, b, 0);
      renderPhaseRibbon();
      renderSequenceRail();
      renderSwimlane();
    } else if (!d.moved) {
      const hit = hitSwimlane(d.sx, d.sy);
      if (hit) {
        selectKernel(hit[6], { zoomToKernel: false, event: hit });
      } else {
        clearSelection();
      }
    }
  });

  swimCanvas.addEventListener('pointercancel', () => {
    swimDrag = null;
    swimCanvas.classList.remove('is-panning', 'is-zooming');
    renderSwimlaneOverlay();
  });

  swimCanvas.addEventListener('dblclick', ev => {
    const pt = swimPointerPos(ev);
    if (hitHeaderTarget(pt.x, pt.y)) return;
    const row = swimGeom.rows.find(r => (r.thin ? Math.abs(pt.y - r.railY) <= 22 : pt.y >= r.y && pt.y < r.y + r.h));
    if (!row) return;
    const hit = hitSwimlane(pt.x, pt.y);
    if (state.dev < 0) {
      setHardwareLevel(row.dev, -1);
    } else if (state.core < 0) {
      setHardwareLevel(row.dev, row.core);
      if (hit) {
        const margin = Math.max(12000, hit[1] * 2.2);
        focusTimeRange(hit[0] - margin, hit[0] + hit[1] + margin, 0);
      }
    } else {
      setHardwareLevel(state.dev, -1);
    }
    refreshAllViews();
  });

  function zoomSwimlane(factor, anchorFraction = 0.5) {
    const span = state.high - state.low;
    const anchor = state.low + anchorFraction * span;
    const nextSpan = clamp(Math.round(span * factor), 2000, totalNs);
    state.low = clamp(Math.round(anchor - (anchor - state.low) * (nextSpan / span)), 0, totalNs - nextSpan);
    state.high = state.low + nextSpan;
    renderPhaseRibbon();
    renderSequenceRail();
    renderSwimlane();
  }

  swimCanvas.addEventListener('wheel', ev => {
    ev.preventDefault();
    const pt = swimPointerPos(ev);
    const frac = clamp((pt.x - swimGeom.L) / Math.max(1, swimGeom.R - swimGeom.L), 0, 1);
    zoomSwimlane(ev.deltaY > 0 ? 1.32 : 1 / 1.32, frac);
  }, { passive: false });

  // ==================== Floating Selection Banner & On-Demand Inspector ====================
  function renderSelectionBanner() {
    if (!state.selection) {
      bannerEl.hidden = true;
      return;
    }
    bannerEl.hidden = false;
    bannerDot.className = 'selection-dot' + (state.selection.source === 'gap' ? ' is-gap' : '');
    bannerTitle.textContent = state.selection.title;
    bannerMeta.textContent = state.selection.subtitle;
  }

  function renderInspector() {
    inspectPanel.hidden = !state.inspectorOpen;
    inspectBtn.setAttribute('aria-expanded', String(state.inspectorOpen));
    if (!state.inspectorOpen) return;

    inspectBody.replaceChildren();

    const sel = state.selection;
    if (!sel) {
      // Layer-level overview in inspector
      inspectBody.innerHTML = `
        <div class="panel-eyebrow">L0 · SWA · 全层总览</div>
        <h2>7 个执行阶段</h2>
        <dl class="metric-grid">
          <div class="metric-cell"><dt>首末跨度</dt><dd>${fmtDuration(totalNs)}</dd></div>
          <div class="metric-cell"><dt>全层空白</dt><dd>${fmtMs(layer.gap_ns)}</dd></div>
          <div class="metric-cell"><dt>最长空白</dt><dd style="color:var(--ss-anomaly)">${fmtMs(longestGap[1] - longestGap[0])}</dd></div>
          <div class="metric-cell"><dt>PE 执行区间</dt><dd>${nm(layer.events.length)}</dd></div>
        </dl>
        <h3>按阶段定位（点击同步两侧画布）</h3>
        <div class="kernel-list" id="insp-phase-list"></div>
      `;
      const list = inspectBody.querySelector('#insp-phase-list');
      const maxSpan = Math.max(...phaseStats.map(p => p.span));
      for (const ps of phaseStats) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kernel-row';
        btn.innerHTML = `
          <b>${phaseHeading(ps)}</b>
          <span>${fmtMs(ps.span)}</span>
          <small>${ps.kernelList.length} Kernel · ${ps.cores.size} Cores · 占 ${fmtPct(ps.share)}</small>
          <span class="kernel-bar"><i style="width:${(ps.span / maxSpan * 100).toFixed(1)}%"></i></span>
        `;
        btn.addEventListener('click', () => selectPhase(ps.id, { zoomToPhase: true }));
        list.appendChild(btn);
      }
      return;
    }

    // Selected object inspector
    const matchedKernels = [];
    for (const pid of sel.phaseIds) {
      const ps = phaseById.get(pid);
      if (!ps) continue;
      for (const ks of ps.kernelList) {
        if (!sel.kernelIds || sel.kernelIds.has(ks.id)) {
          matchedKernels.push(ks);
        }
      }
    }
    matchedKernels.sort((a, b) => a.start - b.start);

    const a = matchedKernels.length ? Math.min(...matchedKernels.map(k => k.start)) : 0;
    const b = matchedKernels.length ? Math.max(...matchedKernels.map(k => k.end)) : 0;
    const totalCount = matchedKernels.reduce((acc, k) => acc + k.count, 0);
    const maxK = matchedKernels.length ? Math.max(...matchedKernels.map(k => k.span)) : 1;

    const eyebrow = sel.source === 'graph'
      ? '计算图 → 泳道联动'
      : sel.source === 'gap'
        ? '全层空白诊断'
        : '泳道 → 计算图联动';

    inspectBody.innerHTML = `
      <div class="panel-eyebrow">${eyebrow}</div>
      <h2>${sel.title}</h2>
      <p>${sel.note}</p>
      <dl class="metric-grid">
        <div class="metric-cell"><dt>时间区间</dt><dd>${b > a ? fmtMs(b - a) : '—'}</dd></div>
        <div class="metric-cell"><dt>全层占比</dt><dd>${b > a ? fmtPct((b - a) / totalNs) : '—'}</dd></div>
        <div class="metric-cell"><dt>起点 / 终点</dt><dd>${b > a ? (a / 1e6).toFixed(1) + '–' + (b / 1e6).toFixed(1) : '—'}</dd></div>
        <div class="metric-cell"><dt>PE 区间数</dt><dd>${nm(totalCount)}</dd></div>
      </dl>
      ${matchedKernels.length ? '<h3>关联 Kernel 明细（点击可单独聚焦）</h3><div class="kernel-list" id="insp-kernel-list"></div>' : ''}
      <div class="panel-actions">
        <button type="button" id="insp-fit-btn">泳道适配该范围</button>
        <button type="button" id="insp-clear-btn">返回全层</button>
      </div>
    `;

    const kList = inspectBody.querySelector('#insp-kernel-list');
    if (kList) {
      for (const ks of matchedKernels) {
        const isOnlySelected = sel.kernelIds && sel.kernelIds.size === 1 && sel.kernelIds.has(ks.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kernel-row';
        btn.setAttribute('aria-pressed', String(Boolean(isOnlySelected)));
        btn.innerHTML = `
          <b>${kernelDisplayName(ks.id)}</b>
          <span>${fmtMs(ks.span)}</span>
          <small>原采集 ${kernelRawName(ks.id)} (K${ks.id}) · ${ks.coreCount} Cores · ${nm(ks.count)} PE 区间</small>
          <span class="kernel-bar"><i style="width:${(ks.span / maxK * 100).toFixed(1)}%"></i></span>
        `;
        btn.addEventListener('click', () => selectKernel(ks.id, { zoomToKernel: true }));
        kList.appendChild(btn);
      }
    }

    inspectBody.querySelector('#insp-fit-btn')?.addEventListener('click', () => {
      if (b > a) {
        focusTimeRange(a, b, 0.14);
        renderPhaseRibbon();
        renderSequenceRail();
        renderSwimlane();
      }
    });
    inspectBody.querySelector('#insp-clear-btn')?.addEventListener('click', () => clearSelection());
  }

  // Illustrative request membership only. Kernel IDs point to examples in the L0 capture.
  const inferSteps = [
    {seq:'A', round:1, stage:'En', kid:1, detail:'输入编码'},
    {seq:'A', round:2, stage:'De', kid:134, detail:'第 1 个输出'},
    {seq:'B', round:2, stage:'En', kid:1, detail:'输入编码'},
    {seq:'A', round:3, stage:'De', kid:101, detail:'第 2 个输出 · 完成'},
    {seq:'B', round:3, stage:'De', kid:134, detail:'第 1 个输出'},
    {seq:'B', round:4, stage:'De', kid:244, detail:'第 2 个输出 · 完成'},
  ];
  const investigation = {view:'execution', group:'seq', step:null};
  const roles = {
    model:['这个算子落到了哪些任务？','定位稀疏注意力'],
    runtime:['哪两个算子之间出现了全层空白？','定位最长空白'],
    hardware:['哪些核参与了计算，哪颗核最后结束？','查看 FFN 分工'],
    serving:['这个输出属于哪条序列、哪一轮批次？','追踪 A 的首个输出'],
  };

  function selectInferStep(index) {
    if (state.dev >= 0) setHardwareLevel(-1, -1);
    investigation.step = index;
    investigation.view = 'inference';
    selectKernel(inferSteps[index].kid);
  }

  function drawInference() {
    const bySeq = investigation.group === 'seq';
    const timeline = $('infer-timeline');
    const focusedStep = timeline.contains(document.activeElement) ? document.activeElement.dataset.step : null;
    timeline.replaceChildren();
    const makeRow = label => {
      const row = document.createElement('div');
      row.className = 'infer-row';
      const name = document.createElement('span');
      name.textContent = label;
      row.append(name);
      timeline.append(row);
      return row;
    };
    const header = makeRow('轮次');
    for (let round = 1; round <= 4; round++) {
      const tick = document.createElement('span');
      tick.textContent = '第 ' + round + ' 轮';
      header.append(tick);
    }
    const rows = bySeq ? ['A','B'] : [1,2,3,4];
    for (const key of rows) {
      const row = makeRow((bySeq ? 'Seq ' : 'Batch ') + key);
      for (let round = 1; round <= 4; round++) {
        const cell = document.createElement('div');
        cell.className = 'infer-cell';
        row.append(cell);
        inferSteps.forEach((step,index) => {
          if (step.round !== round || (bySeq ? step.seq : step.round) !== key) return;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.step = index;
          btn.dataset.stage = step.stage;
          btn.textContent = (bySeq ? '' : step.seq + ' ') + step.stage + (step.stage === 'De' ? (step.detail.includes('1') ? ' ①' : ' ②') : '');
          btn.title = '示意 · Seq ' + step.seq + ' · ' + step.detail + ' → K' + step.kid;
          btn.setAttribute('aria-label',btn.title);
          btn.setAttribute('aria-pressed',String(investigation.step === index));
          btn.classList.toggle('related', Boolean(state.selection?.kernelIds?.has(step.kid)));
          cell.append(btn);
        });
      }
    }
    if (focusedStep != null) timeline.querySelector('[data-step="' + focusedStep + '"]')?.focus({preventScroll:true});
  }

  function refreshInvestigation() {
    const role = $('invest-role').value;
    const selection = state.selection;
    const step = inferSteps[investigation.step];
    if (step && !selection?.kernelIds?.has(step.kid)) investigation.step = null;
    const activeStep = inferSteps[investigation.step];
    const isInference = investigation.view === 'inference';
    $('inference-panel').hidden = !isInference;
    document.querySelectorAll('[data-perspective]').forEach(btn => btn.setAttribute('aria-pressed',String(btn.dataset.perspective === investigation.view)));
    document.querySelectorAll('[data-group]').forEach(btn => btn.setAttribute('aria-pressed',String(btn.dataset.group === investigation.group)));
    $('role-question').textContent = roles[role][0];
    $('role-jump').textContent = roles[role][1];
    const scopeEvents = selection?.source === 'gap' ? [] : layer.events.filter(e =>
      (!selection || (selection.phaseIds.has(layer.names[e[7]]) && (!selection.kernelIds || selection.kernelIds.has(e[6])))) &&
      (state.dev < 0 || Math.floor(e[2] / 120) === state.dev) &&
      (state.core < 0 || Math.floor(e[2] % 120 / 4) === state.core));
    const target = selection?.title || '全层';
    let evidence;
    if (role === 'runtime') {
      const gap = gapEntries[state.activeGapIndex] || gapEntries[longestGapIndex];
      evidence = '仿真采集 · ' + (state.activeGapIndex < 0 ? '全层最长空白 ' : '所选空白 ') + fmtMs3(gap.span) + ' · ' + gap.transition + '。等待原因未采集。';
    } else if (role === 'serving') {
      evidence = '示意 · 两条序列，四轮组批。第 2 轮同时包含 A 的解码和 B 的编码。';
    } else if (!scopeEvents.length) {
      evidence = '当前选择范围内没有对应的 PE 执行区间。';
    } else if (role === 'hardware') {
      const cores = new Set(scopeEvents.map(e => Math.floor(e[2] / 4)));
      const last = scopeEvents.reduce((a,b) => a[0]+a[1] >= b[0]+b[1] ? a : b);
      evidence = '仿真采集 · ' + target + ' · 当前范围 ' + cores.size + ' 个参与核；最晚结束记录在 D' + Math.floor(last[2]/120) + '/C' + pad2(Math.floor(last[2]%120/4)) + '/PE' + last[2]%4 + '，结束于 ' + fmtMs3(last[0]+last[1]) + '。';
    } else {
      const tasks = new Set(scopeEvents.map(e => e[3]+'-'+e[4]));
      evidence = '仿真采集 · ' + target + ' · 当前范围 ' + tasks.size + ' 个任务，' + nm(scopeEvents.length) + ' 条 PE 区间。';
      if (selection?.kernelIds?.has(244)) evidence += ' 专家与汇聚合并采集。';
    }
    $('role-evidence').textContent = evidence;
    if (isInference) {
      drawInference();
      const hasRelated = inferSteps.some(s => selection?.kernelIds?.has(s.kid));
      $('infer-detail').textContent = activeStep
        ? '示意关联 · Seq ' + activeStep.seq + ' / Batch ' + activeStep.round + ' / ' + activeStep.detail + ' → 下方 L0 仿真样例 ' + kernelDisplayName(activeStep.kid) + '（K' + activeStep.kid + '）'
        : hasRelated ? '下划线标出与所选算子关联的示例步骤。' : '选择编码或解码区块，联动计算图与下方执行泳道。';
    }
  }

  document.querySelectorAll('[data-perspective]').forEach(btn => btn.addEventListener('click',() => {
    investigation.view = btn.dataset.perspective;
    refreshInvestigation();
  }));
  document.querySelectorAll('[data-group]').forEach(btn => btn.addEventListener('click',() => {
    investigation.group = btn.dataset.group;
    refreshInvestigation();
  }));
  $('infer-timeline').addEventListener('click',event => {
    const btn = event.target.closest('button[data-step]');
    if (btn) selectInferStep(Number(btn.dataset.step));
  });
  $('invest-role').addEventListener('change',() => {
    if ($('invest-role').value === 'serving') investigation.view = 'inference';
    refreshInvestigation();
  });
  $('role-jump').addEventListener('click',() => {
    const role = $('invest-role').value;
    if (role === 'serving') return selectInferStep(1);
    if (state.dev >= 0) setHardwareLevel(-1,-1);
    if (role === 'runtime') {
      if (state.activeGapIndex !== longestGapIndex) selectGap(longestGapIndex);
    } else selectKernel(role === 'model' ? 134 : 244);
  });

  function refreshAllViews() {
    refreshInvestigation();
    syncGraphHighlights();
    renderHardwareControls();
    renderPhaseRibbon();
    renderSequenceRail();
    renderSwimlane();
    renderSelectionBanner();
    renderGapDropdown();
    renderInspector();
  }

  // ==================== Global Controls & Hardware Floor Wiring ====================
  floorBtns[0].addEventListener('click', () => setHardwareLevel(-1, -1));
  floorBtns[1].addEventListener('click', () => setHardwareLevel(state.dev >= 0 ? state.dev : state.lastDev, -1));
  floorBtns[2].addEventListener('click', () => setHardwareLevel(state.dev >= 0 ? state.dev : state.lastDev, state.core >= 0 ? state.core : state.lastCore));

  devSwitchBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const d = Number(btn.dataset.dev);
      if (state.dev === d && state.core < 0) {
        setHardwareLevel(-1, -1);
      } else {
        setHardwareLevel(d, state.core >= 0 ? state.core : -1);
      }
    });
  });

  corePrevBtn.addEventListener('click', () => {
    const targetDev = state.dev >= 0 ? state.dev : state.lastDev;
    const nextCore = state.core >= 0 ? (state.core + 29) % 30 : 29;
    setHardwareLevel(targetDev, nextCore);
  });

  coreNextBtn.addEventListener('click', () => {
    const targetDev = state.dev >= 0 ? state.dev : state.lastDev;
    const nextCore = state.core >= 0 ? (state.core + 1) % 30 : 0;
    setHardwareLevel(targetDev, nextCore);
  });

  corePickBtn.addEventListener('click', ev => {
    ev.stopPropagation();
    state.dieOpen = !state.dieOpen;
    renderCoreDiePopover();
  });

  dieAllBtn.addEventListener('click', () => {
    setHardwareLevel(state.dev >= 0 ? state.dev : state.lastDev, -1);
  });

  document.addEventListener('click', ev => {
    if (state.dieOpen && !ev.target.closest('#hw-die-popover, #hw-core-pick')) {
      state.dieOpen = false;
      renderCoreDiePopover();
    }
    if (state.gapMenuOpen && !ev.target.closest('.gap-dropdown-wrap')) {
      state.gapMenuOpen = false;
      setHoveredGap(-1);
      renderGapDropdown();
    }
  });

  gapMenuBtn.addEventListener('click', ev => {
    ev.stopPropagation();
    state.gapMenuOpen = !state.gapMenuOpen;
    if (state.gapMenuOpen) {
      state.inspectorOpen = false;
      state.infoOpen = false;
      infoPanel.hidden = true;
      infoBtn.setAttribute('aria-expanded', 'false');
      renderInspector();
    }
    renderGapDropdown();
  });

  gapClearBtn?.addEventListener('click', () => clearSelection());

  $('swim-zoom-out').addEventListener('click', () => zoomSwimlane(1.6, 0.5));
  $('swim-zoom-in').addEventListener('click', () => zoomSwimlane(1 / 1.6, 0.5));
  swimFitBtn.addEventListener('click', () => {
    state.selection = null;
    state.activeGapIndex = -1;
    state.hoveredGapIndex = -1;
    state.gapMenuOpen = false;
    state.low = 0;
    state.high = totalNs;
    setHardwareLevel(-1, -1);
    refreshAllViews();
  });

  inspectBtn.addEventListener('click', () => {
    state.inspectorOpen = !state.inspectorOpen;
    if (state.inspectorOpen) {
      state.infoOpen = false;
      state.gapMenuOpen = false;
      infoPanel.hidden = true;
      infoBtn.setAttribute('aria-expanded', 'false');
      renderGapDropdown();
    }
    renderInspector();
  });

  $('inspect-close').addEventListener('click', () => {
    state.inspectorOpen = false;
    renderInspector();
  });

  infoBtn.addEventListener('click', () => {
    state.infoOpen = !state.infoOpen;
    infoPanel.hidden = !state.infoOpen;
    infoBtn.setAttribute('aria-expanded', String(state.infoOpen));
    if (state.infoOpen) {
      state.inspectorOpen = false;
      state.gapMenuOpen = false;
      renderGapDropdown();
      renderInspector();
    }
  });

  $('info-close').addEventListener('click', () => {
    state.infoOpen = false;
    infoPanel.hidden = true;
    infoBtn.setAttribute('aria-expanded', 'false');
  });

  bannerDetailBtn.addEventListener('click', () => {
    state.inspectorOpen = true;
    state.infoOpen = false;
    state.gapMenuOpen = false;
    infoPanel.hidden = true;
    infoBtn.setAttribute('aria-expanded', 'false');
    renderGapDropdown();
    renderInspector();
  });

  bannerClearBtn.addEventListener('click', () => clearSelection());

  // Keyboard shortcuts
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Backspace' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      if (stepUpHardwareFloor()) ev.preventDefault();
      return;
    }
    if (ev.key === 'Escape') {
      if (state.gapMenuOpen) {
        state.gapMenuOpen = false;
        setHoveredGap(-1);
        renderGapDropdown();
      } else if (state.dieOpen) {
        state.dieOpen = false;
        renderCoreDiePopover();
      } else if (state.infoOpen) {
        state.infoOpen = false;
        infoPanel.hidden = true;
        infoBtn.setAttribute('aria-expanded', 'false');
      } else if (state.inspectorOpen) {
        state.inspectorOpen = false;
        renderInspector();
      } else {
        clearSelection();
      }
    }
  });

  // Draggable splitter between computation graph and swimlane
  const splitterEl = $('stage-splitter');
  let splitDragging = false;
  splitterEl.addEventListener('pointerdown', ev => {
    if (window.innerWidth <= 960) return;
    splitDragging = true;
    splitterEl.classList.add('is-dragging');
    splitterEl.setPointerCapture(ev.pointerId);
  });
  splitterEl.addEventListener('pointermove', ev => {
    if (!splitDragging) return;
    const pct = clamp((ev.clientX / window.innerWidth) * 100, 24, 56);
    appEl.style.setProperty('--split-left', pct.toFixed(2) + '%');
    fitGraph();
    renderSwimlane();
  });
  splitterEl.addEventListener('pointerup', () => {
    splitDragging = false;
    splitterEl.classList.remove('is-dragging');
    fitGraph();
    renderSwimlane();
  });

  // Resize observers
  const ro = new ResizeObserver(() => {
    fitGraph();
    renderSwimlane();
  });
  ro.observe(swimCanvas);

  window.addEventListener('resize', () => {
    fitGraph();
    renderSwimlane();
  });

  // ==================== Boot ====================
  refreshInvestigation();
  renderGraph(true);
  renderHardwareControls();
  renderPhaseRibbon();
  renderSequenceRail();
  renderSwimlane();
  renderSelectionBanner();

  // Optional URL deep-link (?phase=swa&dev=0&core=3 or ?gap=1 or ?gap=menu)
  const initParams = new URLSearchParams(window.location.search);
  const initDev = initParams.has('dev') ? Number(initParams.get('dev')) : -1;
  const initCore = initParams.has('core') ? Number(initParams.get('core')) : -1;
  if (initDev >= 0) {
    setHardwareLevel(initDev, initCore);
  }
  const initPhase = initParams.get('phase');
  const initGap = initParams.get('gap');
  if (initPhase && phaseById.has(initPhase)) {
    selectPhase(initPhase, { zoomToPhase: true });
  } else if (initGap === 'menu') {
    state.gapMenuOpen = true;
    renderGapDropdown();
  } else if (initGap === '1') {
    selectGap(longestGapIndex);
  } else if (initGap && Number.isFinite(Number(initGap))) {
    selectGap(clamp(Number(initGap) - 1, 0, gapEntries.length - 1));
  }
})();
