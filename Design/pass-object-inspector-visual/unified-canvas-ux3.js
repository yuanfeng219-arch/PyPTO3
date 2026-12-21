(() => {
  'use strict';

  const DATA_BASE = '../csa-pass-field/data/csa-qk-pv';
  const PIPELINE_EVENT_HEIGHT = 32;
  const FX_ICON_URL = '../csa-pass-field/src/vendor/fx.svg';
  const IS_MORPH_MODE = document.documentElement.dataset.dpMode === 'morph';

  const state = {
    graph: null,
    passes: null,
    nodeRegistry: new Map(),
    edgeRegistry: new Map(),
    passIndex: 36,
    showMemBand: false,
    showDpBand: false,
    showDmaBand: false,
    showTasks: false,
    showIsa: false,
    isaRequested: false,
    // Interactive simulation parameters (exact match to pass-panel.html #kernelParamsRail & datapath)
    sim: {
      // Memory Watermark parameters (exact match to pass-panel.html)
      unroll: 2,           // 1 | 2 | 4
      stages: 2,           // 1 | 2 | 3
      qHoist: false,       // Q Hoist (L1)
      ubDual: false,       // UB Dual Slot (18 -> 2)
      ringHeapLong: false, // UX-3: PTO2_RING_HEAP 128K long-context pressure
      memOverlap: false,   // UX-3: UB Staging overlap + unaligned 32B stride
      // Cross-Core Pipeline & Compute Graph parameters
      headTileM: 32,       // 16 | 32 | 64
      pipeSlots: 2,        // 1 | 2 | 3
      skew: true,          // Skew (P28)
      dualAiv: true,       // Dual AIV (P25)
      kUnroll: true,       // K-Unroll 2x
      dpFault: null,       // null | 'slot_backpressure' | 'v2c_deadlock'
      diagCase: 'none',    // 'none' | 'dsl-serial-loop' | 'frontend-cast' | 'dma-redundant-move' | 'split-rowsum' | 'mem-oom' | 'mem-overlap-stride' | 'sync-deadlock' | 'backend-spill'
      serialLoop: false,   // UX-3: for.range cross-iteration dependency -> serialized InOut
      redundantDma: false, // UX-3: redundant GM writeback + duplicate quant
      implicitCast: false, // P11 Tensor->Tile implicit BF16->FP32 fallback
      castStep: 'compare', // 'before' | 'compare' | 'after'
      regSpill: false,     // P51 PTO-ISA vector register spill
    },
    selectedId: null,
    selectionAnchor: null,
    selectedMemoryId: null,
    selectedDpBlockId: null,
    selectedDmaEdgeId: null,
    inspectorOpen: false,
    hoverId: null,
    hoverMemBlockId: null,
    hoverDpBlockId: null,
    playing: false,
    playTimer: null,
    tx: 40,
    ty: 80,
    scale: 1,
    overlayView: null,
    pendingAgentCmd: null,
    showIrDrawer: false,
    showCodeSplit: false,
    codeSplitScopeOnly: true,
    irDrawerTab: 'ir',
    irDrawerHeight: 290,
    irDiffMode: 'split',
    irChangesOnly: false,
  };

  // DOM refs
  const splitShellEl = document.getElementById('puSplitShell');
  const stageEl = document.getElementById('puStage');
  const codeSplitEl = document.getElementById('puCodeSplit');
  const relationLegend = document.getElementById('puRelationLegend');
  relationLegend.addEventListener('beforetoggle', event => {
    if (event.newState !== 'open') return;
    const bar = relationLegend.parentElement.getBoundingClientRect();
    relationLegend.style.top = (bar.bottom + 10) + 'px';
    relationLegend.style.right = (window.innerWidth - bar.right) + 'px';
  });
  window.addEventListener('resize', () => relationLegend.hidePopover());
  const codeSplitToggleBtn = document.getElementById('puCodeSplitToggle');
  const codeSplitCloseBtn = document.getElementById('puCodeSplitClose');
  const codeSplitOpenIrBtn = document.getElementById('puCodeSplitOpenIr');
  const codeSplitScopeBtn = document.getElementById('puCodeSplitScopeBtn');
  const codeSplitResizeEl = document.getElementById('puCodeSplitResize');
  const codeSplitTitleEl = document.getElementById('puCodeSplitTitle');
  const codeSplitStatusEl = document.getElementById('puCodeSplitStatus');
  const codeSplitMetaEl = document.getElementById('puCodeSplitMeta');
  const codeSplitBodyEl = document.getElementById('puCodeSplitBody');
  const viewportEl = document.getElementById('puViewport');
  const edgesSvg = document.getElementById('puEdgesSvg');
  const nodesLayer = document.getElementById('puNodesLayer');
  const memBandLayer = document.getElementById('puMemBandLayer');
  const diagOverlayLayer = document.getElementById('puDiagOverlayLayer');
  const castPopoverHost = document.getElementById('puCastPopoverHost');

  const focusPassNum = document.getElementById('focusPassNum');
  const focusPassName = document.getElementById('focusPassName');
  const focusPhasePill = document.getElementById('focusPhasePill');
  const focusSummary = document.getElementById('focusSummary');

  const passScrub = document.getElementById('puPassScrub');
  const railMarks = document.getElementById('puRailMarks');
  const playBtn = document.getElementById('puPlayBtn');
  const resetBtn = document.getElementById('puResetBtn');
  const zoomOutBtn = document.getElementById('puZoomOut');
  const zoomInBtn = document.getElementById('puZoomIn');
  const zoomFitBtn = document.getElementById('puZoomFit');
  const zoomReadout = document.getElementById('puZoomReadout');
  const dpBandToggleBtn = document.getElementById('puDpBandToggle');
  const memBandToggleBtn = document.getElementById('puMemBandToggle');
  const dmaBandToggleBtn = document.getElementById('puDmaBandToggle');
  const irDrawerToggleBtn = document.getElementById('puIrDrawerToggle');
  const taskToggleBtn = document.getElementById('puTaskToggle');
  const isaToggleBtn = document.getElementById('puIsaToggle');

  const irDrawerEl = document.getElementById('puIrDrawer');
  const irResizeHandle = document.getElementById('puIrResizeHandle');
  const irTitleEl = document.getElementById('puIrTitle');
  const irStatsEl = document.getElementById('puIrStats');
  const irChangesBtn = document.getElementById('puIrChangesBtn');
  const irModeBtn = document.getElementById('puIrModeBtn');
  const irCloseBtn = document.getElementById('puIrCloseBtn');
  const irMetaEl = document.getElementById('puIrMeta');
  const irCodeEl = document.getElementById('puIrCode');

  const inspectorEl = document.getElementById('puInspector');
  const inspBody = document.getElementById('puInspBody');
  const inspClose = document.getElementById('puInspClose');
  const inspectSelection = document.getElementById('puInspectSelection');
  const dataFailure = document.getElementById('puDataFailure');
  const dataFailureText = document.getElementById('puDataFailureText');
  const retryData = document.getElementById('puRetryData');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function selectObject(id, memoryId = null, dpBlockId = null, dmaEdgeId = null, openInspector = true) {
    state.selectedDpBlockId = dpBlockId;
    state.selectedDmaEdgeId = dmaEdgeId;
    state.selectionAnchor = id;
    state.selectedMemoryId = memoryId;
    state.inspectorOpen = openInspector && Boolean(id || memoryId || dmaEdgeId);
  }

  function getIsaSourceId(id) {
    const projectionEdges = state.graph.projections?.isa?.edgeIds || [];
    const candidates = projectionEdges
      .map((edgeId) => state.edgeRegistry.get(edgeId))
      .filter((edge) => edge?.target === id);
    return candidates.length === 1 ? candidates[0].source : null;
  }

  function resolveSelection(domain) {
    const id = state.selectionAnchor;
    if (!id || domain.visibleIds.has(id)) return id;

    const sourceId = getIsaSourceId(id);
    if (domain.visibleIds.has(sourceId)) return sourceId;

    const root = state.nodeRegistry.get(id)?.identity?.lineageRoot;
    if (!root) return null;
    const related = domain.nodes.filter((node) => node.identity?.lineageRoot === root);
    return related.length === 1 ? related[0].id : null;
  }

  const paramsRail = document.getElementById('puParamsRail');

  const overlayBackdrop = document.getElementById('puOverlayBackdrop');
  const overlayFrame = document.getElementById('puOverlayFrame');
  const overlayClose = document.getElementById('puOverlayClose');
  const sheetPassLabel = document.getElementById('puSheetPassLabel');
  const topOverlayBtns = Array.from(document.querySelectorAll('[data-overlay-view]'));
  const sheetTabBtns = Array.from(document.querySelectorAll('[data-sheet-view]'));

  const VIEW_LABELS = {
    timeline: 'Pass 轨迹',
    datapath: '跨核流水',
    memory: '内存水位',
    ir: 'IR 对照',
  };

  // Key Pass milestones that actually change memory spaces, double-buffering, reuse, or physical addresses
  const MEM_KEY_PASSES = [
    { index: 0, tag: 'GM 基线', kind: 'base' },
    { index: 11, tag: 'Tensor→Tile', kind: 'base' },
    { index: 19, tag: '片上空间', kind: 'base' },
    { index: 24, tag: 'GM Pipe', kind: 'base' },
    { index: 28, tag: '双缓冲裂变', kind: 'base' },
    { index: 33, tag: '53块·超限', kind: 'warn' },
    { index: 35, tag: '复用塌缩', kind: 'good' },
    { index: 36, tag: '物理定址', kind: 'good' },
  ];

  // Key Pass milestones for Cross-Core Pipeline evolution
  const DP_KEY_PASSES = [
    { index: 0, tag: '混合基线' },
    { index: 23, tag: '拆核' },
    { index: 24, tag: 'GM Pipe' },
    { index: 25, tag: '双AIV' },
    { index: 28, tag: '跨核斜切' },
    { index: 30, tag: '流水展开' },
    { index: 36, tag: '物理定址' },
  ];

  // Key Pass milestones for UX-3 Data Movement Topology (GM -> L1 -> L0 -> UB)
  const DMA_KEY_PASSES = [
    { index: 0, tag: '逻辑张量' },
    { index: 11, tag: 'Tensor→Tile' },
    { index: 19, tag: '片上搬运' },
    { index: 24, tag: 'GM Pipe' },
    { index: 35, tag: '复用消除' },
    { index: 36, tag: '物理搬运' },
  ];

  const pad2 = (n) => String(n).padStart(2, '0');
  const escHtml = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Keep the rendered value, layout box and edge ports at the same dimensions.
  function tensorGeometry(node) {
    const detail = `${(node.attributes?.shape || []).join(' × ')}  ${node.attributes?.dtype || ''}`.trim();
    const measure = (text, size) =>
      [...text].reduce(
        (sum, c) => sum + size * (/[\u2e80-\uffff]/.test(c) ? 1 : /[ilI .·]/.test(c) ? 0.34 : /[MWQO]/.test(c) ? 0.85 : 0.62),
        0
      );
    const width = Math.ceil(Math.max(114, measure(node.label || '', 16) + 32, measure(detail, 12.5) + 30));
    return { width, height: window.PtoTensorRoleGlyph.minHeight(3), detail };
  }

  function measureNodeSize(node) {
    if (node.renderKind === 'tensor') {
      const g = tensorGeometry(node);
      return { width: g.width, height: g.height };
    }
    if (node.renderKind === 'op') {
      const label = node.label || '';
      const textWidth = [...label].reduce((w, ch) => w + (/[ilI .·]/.test(ch) ? 5.5 : /[MWQO]/.test(ch) ? 13 : 9.4), 0);
      return { width: Math.max(140, Math.ceil(textWidth + 68)), height: 48 };
    }
    if (node.renderKind === 'handoff') {
      const label = (node.label || '').replace(/ · slot.*$/, '');
      const textWidth = [...label].reduce((w, ch) => w + (/[ilI .·]/.test(ch) ? 5 : 8.5), 0);
      return { width: Math.max(146, Math.ceil(textWidth + 64)), height: PIPELINE_EVENT_HEIGHT };
    }
    if (node.renderKind === 'memory') return { width: 300, height: 98 };
    if (node.renderKind === 'task') return { width: 256, height: 56 };
    if (node.renderKind === 'isa') return { width: 256, height: 56 };
    return { width: 160, height: 56 };
  }

  // ── 2. Domain State Reconstruction ──
  function buildDomainState(passIndex) {
    const activeNodeIds = new Set(state.graph.initialState.nodeIds);
    const activeEdgeIds = new Set(state.graph.initialState.edgeIds);
    const nodeData = new Map(state.graph.nodes.map((item) => [item.id, structuredClone(item)]));

    for (const pass of state.passes.passes) {
      if (pass.index > passIndex) break;
      for (const op of pass.delta || []) {
        // Real IR fidelity: Pass 11 (ConvertTensorToTileOps) lowers tensor.gather_row -> tile.gather_row
        // instead of deleting gather.0..4 (verified against 11_after_ConvertTensorToTileOps.py L1588-L1625).
        if (pass.index === 11) {
          if (op.op === 'removeNode' && op.id.startsWith('gather.')) continue;
          if (op.op === 'removeEdge' && op.id.startsWith('gather.next.')) continue;
        }
        if (op.op === 'addNode') activeNodeIds.add(op.id);
        else if (op.op === 'removeNode') activeNodeIds.delete(op.id);
        else if (op.op === 'addEdge') activeEdgeIds.add(op.id);
        else if (op.op === 'removeEdge') activeEdgeIds.delete(op.id);
        else if (op.op === 'updateNode' && nodeData.has(op.id)) {
          Object.assign(nodeData.get(op.id), structuredClone(op.after));
        }
      }
    }

    // Reflect real Tile-domain lowering for gather.0..4 from Pass 11 onward
    if (passIndex >= 11) {
      ['gather.0', 'gather.1', 'gather.2', 'gather.3', 'gather.4'].forEach((gid, idx) => {
        if (activeNodeIds.has(gid) && nodeData.has(gid)) {
          const gNode = nodeData.get(gid);
          gNode.label = `tile.gather_row · ${idx}`;
          gNode.attributes = { ...(gNode.attributes || {}), domain: 'Tile', space: 'L1' };
        }
      });
    }

    // Sync dynamic Head Tile (M) shape onto M-dimensioned Tile tensors so canvas matches parameters & P25 diagnostics
    if (state.sim.headTileM && state.sim.headTileM !== 32) {
      ['value.scores', 'value.prob', 'value.max', 'value.sum'].forEach((tid) => {
        const tNode = nodeData.get(tid);
        if (tNode?.attributes?.shape && tNode.attributes.shape[0] === 32) {
          tNode.attributes = {
            ...tNode.attributes,
            shape: [state.sim.headTileM, ...tNode.attributes.shape.slice(1)],
          };
        }
      });
    }

    const currentPass =
      passIndex === 0
        ? {
            id: 'frontend',
            index: 0,
            name: 'Frontend IR (Baseline)',
            phase: 'frontend',
            summary: '初始前端规范化前的 qk_pv 混合计算图基线',
            noOp: false,
            delta: [],
            affectedObjectIds: [],
          }
        : state.passes.passes.find((p) => p.index === passIndex) || state.passes.passes[0];

    const touched = new Set(currentPass.affectedObjectIds || []);
    const reasons = new Map();
    const addReason = (id, text) => {
      if (!reasons.has(id)) reasons.set(id, []);
      reasons.get(id).push(text);
    };

    for (const op of currentPass.delta || []) {
      if (currentPass.index === 11 && op.op === 'removeNode' && op.id.startsWith('gather.')) {
        touched.add(op.id);
        addReason(op.id, '本 Pass 改写：tensor.gather_row → tile.gather_row（写入 L1 / Mat）');
        continue;
      }
      if (currentPass.index === 11 && op.op === 'removeEdge' && op.id.startsWith('gather.next.')) {
        continue;
      }
      if (op.op === 'addNode') {
        touched.add(op.id);
        addReason(op.id, '本 Pass 新增此对象');
      } else if (op.op === 'updateNode') {
        touched.add(op.id);
        const fieldNames = {
          label: '算子/张量形态',
          semanticKind: '语义类型',
          attributes: '属性 / Layout / 内存域',
          sourceFacts: '源码结构',
        };
        const keys = Object.keys(op.after || {}).map((k) => fieldNames[k] || k);
        addReason(op.id, `本 Pass 改写：${keys.join('、')}`);
      } else if (op.op === 'addEdge' || op.op === 'removeEdge') {
        const edge = state.edgeRegistry.get(op.id);
        if (edge) {
          const act = op.op === 'removeEdge' ? '移除' : '新增';
          const srcLabel = nodeData.get(edge.source)?.label || edge.source;
          const tgtLabel = nodeData.get(edge.target)?.label || edge.target;
          const text = `${act}连线：${srcLabel} → ${tgtLabel}`;
          addReason(edge.source, text);
          addReason(edge.target, text);
          touched.add(edge.source);
          touched.add(edge.target);
        }
      }
    }

    // Inject post-Pass PTOAS ISA projection nodes & lowering edges only at P51 when `ISA 指令` is ON
    if (state.showIsa && passIndex >= isaPassIndex() && state.graph.projections?.isa) {
      (state.graph.projections.isa.nodeIds || []).forEach((id) => activeNodeIds.add(id));
      (state.graph.projections.isa.edgeIds || []).forEach((id) => activeEdgeIds.add(id));
    }

    const nodes = [...activeNodeIds]
      .map((id) => nodeData.get(id))
      .filter((n) => n && n.renderKind !== 'context' && n.attributes?.present !== false)
      .filter((n) => state.showTasks || n.renderKind !== 'task')
      .filter((n) => state.showIsa || n.renderKind !== 'isa')
      // When any expanded bottom band (Memory Watermark, Cross-Core Pipeline, or Data Movement) is open, hide collapsed memory summary cards
      .filter((n) => !(state.showMemBand || state.showDpBand || state.showDmaBand) || n.renderKind !== 'memory');

    const visibleIds = new Set(nodes.map((n) => n.id));
    const edges = [...activeEdgeIds]
      .map((id) => state.edgeRegistry.get(id))
      .filter((e) => e && e.id !== 'control.valid-gather' && visibleIds.has(e.source) && visibleIds.has(e.target));

    // Supplement authentic GM input tensors for gather_row when gather.0 is active (P00–P22)
    if (visibleIds.has('gather.0')) {
      const kvCacheNode = {
        id: 'value.kv-cache',
        semanticKind: 'tensor_value',
        renderKind: 'tensor',
        label: 'KV Cache',
        role: 'global KV cache in GM (gather_row source)',
        attributes: { shape: ['S_KV', 512], dtype: 'BF16', tensorRole: 'i', domain: 'GM · Tensor' },
        provenance: 'derived',
      };
      const qkIdxNode = {
        id: 'value.qk-indices',
        semanticKind: 'tensor_value',
        renderKind: 'tensor',
        label: 'qk_indices',
        role: 'sparse KV block indices from valid-qk-plan',
        attributes: { shape: [32], dtype: 'INT32', tensorRole: 'i', domain: 'Tensor' },
        provenance: 'derived',
      };
      nodes.push(kvCacheNode, qkIdxNode);
      nodeData.set(kvCacheNode.id, kvCacheNode);
      nodeData.set(qkIdxNode.id, qkIdxNode);
      visibleIds.add(kvCacheNode.id);
      visibleIds.add(qkIdxNode.id);
      edges.push(
        { id: 'data.kvcache-gather', source: 'value.kv-cache', target: 'gather.0', semanticKind: 'data' },
        { id: 'data.indices-gather', source: 'value.qk-indices', target: 'gather.0', semanticKind: 'data' }
      );
    }

    // Replace simplified single `memory.qk-pv` blob with exact hardware memory-space granularity (L1/L0AB, L0C, UB, GM Pipe)
    // so EVERY compute OP (including tile.row_max, tile.row_sum, tile.matmul · PV) & Handoff has its exact real binding!
    if (visibleIds.has('memory.qk-pv') && !(state.showMemBand || state.showDpBand || state.showDmaBand)) {
      const idx = nodes.findIndex((n) => n.id === 'memory.qk-pv');
      if (idx >= 0) nodes.splice(idx, 1);
      visibleIds.delete('memory.qk-pv');
      for (let i = edges.length - 1; i >= 0; i--) {
        if (edges[i].target === 'memory.qk-pv' || edges[i].target === 'memory.pipe') edges.splice(i, 1);
      }

      const hwMemNodes = [
        {
          id: 'memory.l1-l0ab',
          semanticKind: 'memory',
          renderKind: 'memory',
          label: 'L1 / L0A·L0B · Cube In',
          role: 'Mat L1 (160K/512K) + L0A (16K/64K) + L0B (64K/64K)',
          attributes: { spaces: ['L1', 'L0A', 'L0B'], capacityColumns: ['Mat', 'Left', 'Right'], usedKb: '160K+16K+64K', accent: '#8ec9f0' },
        },
        {
          id: 'memory.ub',
          semanticKind: 'memory',
          renderKind: 'memory',
          label: 'UB · Vector Buffer',
          role: 'Vec UB (48.8K/192K · 5 reused slots for row_max/exp/row_sum)',
          attributes: { spaces: ['UB'], capacityColumns: ['Vec'], usedKb: '48.8K / 192K', accent: '#6ee7b7' },
        },
        {
          id: 'memory.l0c',
          semanticKind: 'memory',
          renderKind: 'memory',
          label: 'L0C · Cube Acc',
          role: 'Acc L0C (64K/128K · acc_39 reused across QKᵀ & PV)',
          attributes: { spaces: ['L0C'], capacityColumns: ['Acc'], usedKb: '64K / 128K', accent: '#f472b6' },
        },
      ];

      hwMemNodes.forEach((mn) => {
        nodes.push(mn);
        nodeData.set(mn.id, mn);
        visibleIds.add(mn.id);
      });

      // Exact OP / Handoff -> Hardware Memory Space bindings (zero omitted compute ops!)
      const exactBindings = [
        ...['gather.0', 'gather.1', 'gather.2', 'gather.3', 'gather.4'].map((gid) => ({
          id: `bind.${gid}.l1`,
          source: gid,
          target: 'memory.l1-l0ab',
          semanticKind: 'memoryBinding',
        })),
        { id: 'bind.qk.l1', source: 'op.qk', target: 'memory.l1-l0ab', semanticKind: 'memoryBinding' },
        { id: 'bind.qk.l0c', source: 'op.qk', target: 'memory.l0c', semanticKind: 'memoryBinding' },
        { id: 'bind.pv.l1', source: 'op.pv', target: 'memory.l1-l0ab', semanticKind: 'memoryBinding' },
        { id: 'bind.pv.l0c', source: 'op.pv', target: 'memory.l0c', semanticKind: 'memoryBinding' },
        { id: 'bind.rowmax.ub', source: 'op.rowmax', target: 'memory.ub', semanticKind: 'memoryBinding' },
        { id: 'bind.exp.ub', source: 'op.exp', target: 'memory.ub', semanticKind: 'memoryBinding' },
        { id: 'bind.rowsum.ub', source: 'op.rowsum', target: 'memory.ub', semanticKind: 'memoryBinding' },
        { id: 'bind.c2v.pipe', source: 'handoff.c2v-push', target: 'memory.pipe', semanticKind: 'memoryBinding' },
        { id: 'bind.c2vpop.pipe', source: 'handoff.c2v-pop', target: 'memory.pipe', semanticKind: 'memoryBinding' },
        { id: 'bind.v2c.pipe', source: 'handoff.v2c-push', target: 'memory.pipe', semanticKind: 'memoryBinding' },
        { id: 'bind.v2cpop.pipe', source: 'handoff.v2c-pop', target: 'memory.pipe', semanticKind: 'memoryBinding' },
      ];
      exactBindings.forEach((e) => {
        if (visibleIds.has(e.source) && visibleIds.has(e.target)) edges.push(e);
      });
    }

    return { currentPass, nodes, edges, visibleIds, touched, reasons, nodeData };
  }

  // ── 3. Compact Left-to-Right Topological Multi-Lane Layout ──
  function boundsOf(ids, posMap, sizeMap, pad = {}) {
    const active = ids.filter((id) => posMap.has(id));
    if (!active.length) return null;
    const minX = Math.min(...active.map((id) => posMap.get(id).x));
    const minY = Math.min(...active.map((id) => posMap.get(id).y));
    const maxX = Math.max(...active.map((id) => posMap.get(id).x + sizeMap.get(id).width));
    const maxY = Math.max(...active.map((id) => posMap.get(id).y + sizeMap.get(id).height));
    const l = pad.left || 0;
    const r = pad.right || 0;
    const t = pad.top || 0;
    const b = pad.bottom || 0;
    return { x: minX - l, y: minY - t, width: maxX - minX + l + r, height: maxY - minY + t + b };
  }

  function computeVerticalCompactFactor() {
    const stageH = stageEl.clientHeight || window.innerHeight || 900;
    const irReserve = state.showIrDrawer ? state.irDrawerHeight + 12 : 0;
    const availH = Math.max(180, stageH - irReserve - 160);
    const panelCount =
      (state.showMemBand ? 1 : 0) +
      (state.showDpBand ? 1 : 0) +
      (state.showDmaBand ? 1 : 0) +
      (state.showIrDrawer ? 1 : 0) +
      (state.showIsa ? 0.7 : 0) +
      (state.showTasks ? 0.5 : 0);

    let factor = 0;
    if (panelCount > 0) {
      factor = Math.min(1, 0.85 + Math.max(0, panelCount - 1) * 0.15);
    }
    if (availH < 660) {
      const heightFactor = Math.min(1, Math.max(0, (660 - availH) / 260));
      factor = Math.max(factor, heightFactor);
    }
    return Math.round(factor * 100) / 100;
  }

  function computeCompactLayout(domain) {
    const { nodes, visibleIds } = domain;
    const pos = new Map();
    const size = new Map();
    nodes.forEach((n) => size.set(n.id, measureNodeSize(n)));

    const compact = computeVerticalCompactFactor();
    stageEl.classList.toggle('is-compact-y', compact >= 0.45);
    const vLerp = (normal, tight) => Math.round(normal + (tight - normal) * compact);

    const hasSplit = visibleIds.has('kernel.aic') || visibleIds.has('handoff.c2v-push');
    const gatherIds = ['gather.0', 'gather.1', 'gather.2', 'gather.3', 'gather.4'].filter((id) => visibleIds.has(id));
    const hasGather = gatherIds.length > 0;
    const hasTasks = visibleIds.has('task.plan') || visibleIds.has('task.qk-pv');

    let cursorY = vLerp(48, 24);

    // External GM inputs sit cleanly OUTSIDE INCORE SCOPE on the left
    const hasExtGatherInputs = visibleIds.has('value.kv-cache') && visibleIds.has('value.qk-indices');
    const extLeftIds = [
      ...(hasExtGatherInputs ? ['value.kv-cache', 'value.qk-indices'] : []),
      ...(visibleIds.has('value.q') ? ['value.q'] : []),
      ...(!hasGather && visibleIds.has('value.kv') ? ['value.kv'] : []),
    ];
    const extInputColW = extLeftIds.length
      ? Math.max(...extLeftIds.map((id) => size.get(id).width))
      : 0;
    // Leave generous clearance for scope + loop + guard left borders outside external inputs
    const scopeInnerLeftX = extLeftIds.length ? 40 + extInputColW + 104 : 40;

    // Adaptive nested header & footer padding (shrinks smoothly when companion panels open)
    const padKernelTop = vLerp(62, 38);
    const padKernelBot = vLerp(20, 10);
    const padIterTop = vLerp(58, 34);
    const padIterBot = vLerp(18, 8);
    const padGuardTop = vLerp(62, 34);
    const padGuardBot = vLerp(20, 10);

    // Account for nested headers inside AIC & AIV so headers NEVER overlap each other or nodes
    const aicNestTop =
      (visibleIds.has('kernel.aic') ? padKernelTop : 0) +
      (visibleIds.has('region.aic.iter') ? padIterTop : 0) +
      (visibleIds.has('region.aic.guard') ? padGuardTop : 0);
    const aicNestBot =
      (visibleIds.has('kernel.aic') ? padKernelBot : 0) +
      (visibleIds.has('region.aic.iter') ? padIterBot : 0) +
      (visibleIds.has('region.aic.guard') ? padGuardBot : 0);
    const aivNestTop =
      (visibleIds.has('kernel.aiv') ? padKernelTop : 0) +
      (visibleIds.has('region.aiv.iter') ? padIterTop : 0) +
      (visibleIds.has('region.aiv.guard') ? padGuardTop : 0);

    const extGapY = vLerp(24, 10);
    let gatherBottomY = null;
    if (hasGather) {
      // After Core Split (P23+), gather.0..4 live inside kernel.aic -> region.aic.iter -> region.aic.guard
      const topY = hasSplit
        ? cursorY + aicNestTop + vLerp(14, 6)
        : cursorY + (visibleIds.has('region.runs') ? vLerp(44, 28) : vLerp(14, 6));
      if (hasExtGatherInputs) {
        const kvCacheSz = size.get('value.kv-cache');
        const idxSz = size.get('value.qk-indices');
        const extTotalH = kvCacheSz.height + extGapY + idxSz.height;
        const gy = hasSplit ? topY : topY + Math.round((extTotalH - 48) / 2);
        const extTopY = gy + vLerp(16, 8) - kvCacheSz.height / 2;
        pos.set('value.kv-cache', { x: 40, y: extTopY });
        pos.set('value.qk-indices', { x: 40, y: extTopY + kvCacheSz.height + extGapY });
        let gx = scopeInnerLeftX + 18;
        gatherIds.forEach((id) => {
          pos.set(id, { x: gx, y: gy });
          gx += size.get(id).width + 26;
        });
        gatherBottomY = gy + 48;
        cursorY = Math.max(extTopY + extTotalH + vLerp(22, 10), gatherBottomY + vLerp(26, 12));
      } else {
        let gx = scopeInnerLeftX + 18;
        gatherIds.forEach((id) => {
          pos.set(id, { x: gx, y: topY });
          gx += size.get(id).width + 26;
        });
        gatherBottomY = topY + 48;
        cursorY = gatherBottomY + (visibleIds.has('region.runs') ? vLerp(44, 24) : vLerp(32, 16));
      }
    }

    // Tight, balanced vertical baselines with exact clearance for nested headers & gather bus corridor
    const aicCenterY =
      hasGather && hasSplit
        ? gatherBottomY + vLerp(116, 62)
        : hasGather
          ? Math.max(cursorY + vLerp(48, 28), gatherBottomY + vLerp(112, 60))
          : cursorY + Math.max(vLerp(44, 28), aicNestTop) + vLerp(36, 22);
    const aicApproxBottom = aicCenterY + vLerp(56, 36) + aicNestBot;
    const aivBranchCenterY = hasSplit
      ? aicApproxBottom + vLerp(16, 10) + aivNestTop + vLerp(32, 24)
      : aicCenterY + vLerp(176, 94);
    const aivMainCenterY = aivBranchCenterY + vLerp(144, 80);

    const place = (id, x, centerY) => {
      if (!visibleIds.has(id)) return 0;
      const s = size.get(id);
      pos.set(id, { x: Math.round(x), y: Math.round(centerY - s.height / 2) });
      return x + s.width;
    };

    const colGap = 38;
    // Column 0: External GM inputs on the left (x=40); if gather_row exists, local KV blocks sits inside scope/AIC
    let xQk = scopeInnerLeftX;
    if (hasGather) {
      place('value.q', 40, aicCenterY + vLerp(38, 24));
      const kvRight = place('value.kv', scopeInnerLeftX, aicCenterY);
      xQk = kvRight + colGap + 8;
    } else {
      place('value.kv', 40, aicCenterY - vLerp(44, 30));
      place('value.q', 40, aicCenterY + vLerp(48, 32));
      xQk = scopeInnerLeftX;
    }

    // Column 1: op.qk
    let curX = place('op.qk', xQk, aicCenterY) + colGap;

    // Column 2 (optional): C2V handoff
    if (hasSplit) {
      const c2vRight = Math.max(
        place('handoff.c2v-push', curX, aicCenterY),
        place('handoff.c2v-pop', curX, aivMainCenterY)
      );
      curX = c2vRight + colGap;
    }

    // Align each reduction with its main-path tensor; the side branches read vertically.
    function pairedColumn(main, branch) {
      const columnWidth = Math.max(size.get(main)?.width || 0, size.get(branch)?.width || 0);
      for (const [id, y] of [[main, aivMainCenterY], [branch, aivBranchCenterY]]) {
        if (visibleIds.has(id)) place(id, curX + (columnWidth - size.get(id).width) / 2, y);
      }
      curX += columnWidth + colGap;
    }
    pairedColumn('value.scores', 'op.rowmax');
    pairedColumn('op.exp', 'value.max');
    pairedColumn('value.prob', 'op.rowsum');
    place('value.sum', curX, aivBranchCenterY);

    // Optional V2C handoff
    if (hasSplit) {
      const v2cRight = Math.max(
        place('handoff.v2c-push', curX, aivMainCenterY),
        place('handoff.v2c-pop', curX, aicCenterY)
      );
      curX = v2cRight + colGap;
    }

    // Final AIC op.pv inside scope -> value.out (Oᵢ) placed cleanly OUTSIDE INCORE SCOPE on the right
    const pvRight = place('op.pv', curX, aicCenterY);
    place('value.out', pvRight + 104, aicCenterY);

    // Bottom-up nesting for AIC & AIV: guard -> iter -> kernel (ZERO header overlap!)
    const aicMembers = [
      ...gatherIds,
      ...(hasGather ? ['value.kv'] : []),
      'op.qk',
      'handoff.c2v-push',
      'handoff.v2c-pop',
      'op.pv',
    ];
    const aivMembers = [
      'handoff.c2v-pop',
      'value.scores',
      'op.rowmax',
      'value.max',
      'op.exp',
      'value.prob',
      'op.rowsum',
      'value.sum',
      'handoff.v2c-push',
    ];

    let aicInner = aicMembers;
    if (visibleIds.has('region.aic.guard')) {
      const b = boundsOf(aicInner, pos, size, { left: 16, right: 16, top: padGuardTop, bottom: padGuardBot });
      if (b) {
        pos.set('region.aic.guard', { x: b.x, y: b.y });
        size.set('region.aic.guard', { width: b.width, height: b.height });
        aicInner = ['region.aic.guard'];
      }
    }
    if (visibleIds.has('region.aic.iter')) {
      const b = boundsOf(aicInner, pos, size, { left: 14, right: 14, top: padIterTop, bottom: padIterBot });
      if (b) {
        pos.set('region.aic.iter', { x: b.x, y: b.y });
        size.set('region.aic.iter', { width: b.width, height: b.height });
        aicInner = ['region.aic.iter'];
      }
    }
    if (visibleIds.has('kernel.aic')) {
      const b = boundsOf(aicInner, pos, size, { left: 18, right: 18, top: padKernelTop, bottom: padKernelBot });
      if (b) {
        pos.set('kernel.aic', { x: b.x, y: b.y });
        size.set('kernel.aic', { width: b.width, height: b.height });
      }
    }

    let aivInner = aivMembers;
    if (visibleIds.has('region.aiv.guard')) {
      const b = boundsOf(aivInner, pos, size, { left: 16, right: 16, top: padGuardTop, bottom: padGuardBot });
      if (b) {
        pos.set('region.aiv.guard', { x: b.x, y: b.y });
        size.set('region.aiv.guard', { width: b.width, height: b.height });
        aivInner = ['region.aiv.guard'];
      }
    }
    if (visibleIds.has('region.aiv.iter')) {
      const b = boundsOf(aivInner, pos, size, { left: 14, right: 14, top: padIterTop, bottom: padIterBot });
      if (b) {
        pos.set('region.aiv.iter', { x: b.x, y: b.y });
        size.set('region.aiv.iter', { width: b.width, height: b.height });
        aivInner = ['region.aiv.iter'];
      }
    }
    if (visibleIds.has('kernel.aiv')) {
      const b = boundsOf(aivInner, pos, size, { left: 18, right: 18, top: padKernelTop, bottom: padKernelBot });
      if (b) {
        pos.set('kernel.aiv', { x: b.x, y: b.y });
        size.set('kernel.aiv', { width: b.width, height: b.height });
      }
    }

    // Memory & ISA node lists (positioned OUTSIDE INCORE SCOPE below after scope bounds are computed)
    const coreBottom = Math.max(
      ...[...pos.entries()]
        .filter(([id]) => !id.startsWith('memory.') && !id.startsWith('isa.'))
        .map(([id, p]) => p.y + size.get(id).height)
    );
    const memNodes = ['memory.l1-l0ab', 'memory.pipe', 'memory.ub', 'memory.l0c', 'memory.qk-pv'].filter((id) =>
      visibleIds.has(id)
    );
    const isaIds = ['isa.load', 'isa.matmul', 'isa.c2v', 'isa.softmax', 'isa.v2c', 'isa.store'].filter((id) =>
      visibleIds.has(id)
    );

    // Pre-split Nested Loop / Guard Containers
    if (visibleIds.has('region.runs') && hasGather) {
      const b = boundsOf(gatherIds, pos, size, { left: 20, right: 20, top: vLerp(60, 34), bottom: vLerp(18, 10) });
      if (b) {
        pos.set('region.runs', { x: b.x, y: b.y });
        size.set('region.runs', { width: b.width, height: b.height });
      }
    }

    // External GM inputs & output stay strictly OUTSIDE for/if AND OUTSIDE INCORE SCOPE
    const externalScopeIds = new Set([...extLeftIds, 'value.out']);

    // Loop/Guard wrap ONLY loop-local & branch-local computations/tiles
    const coreBodyIds = [
      ...gatherIds,
      ...(visibleIds.has('region.runs') ? ['region.runs'] : []),
      ...(hasGather ? ['value.kv'] : []),
      'op.qk', 'value.scores', 'op.rowmax', 'value.max',
      'op.exp', 'value.prob', 'op.rowsum', 'value.sum', 'op.pv',
      'handoff.c2v-push', 'handoff.c2v-pop', 'handoff.v2c-push', 'handoff.v2c-pop',
    ].filter((id) => pos.has(id) && !externalScopeIds.has(id));

    if (visibleIds.has('region.guard')) {
      const b = boundsOf(coreBodyIds, pos, size, { left: 20, right: 20, top: padGuardTop, bottom: vLerp(18, 10) });
      if (b) {
        pos.set('region.guard', { x: b.x, y: b.y });
        size.set('region.guard', { width: b.width, height: b.height });
      }
    }

    if (visibleIds.has('region.iter')) {
      const wrapIds = visibleIds.has('region.guard') ? ['region.guard'] : coreBodyIds;
      const b = boundsOf(wrapIds, pos, size, { left: 20, right: 20, top: padIterTop, bottom: vLerp(16, 8) });
      if (b) {
        pos.set('region.iter', { x: b.x, y: b.y });
        size.set('region.iter', { width: b.width, height: b.height });
      }
    }

    // Outer Scope container wraps ONLY the Compute Graph dimension (excludes external GM inputs/output, tasks, memory & isa)
    let scopeTopY = cursorY;
    let scopeBottomY = coreBottom;
    if (visibleIds.has('scope.qk-pv')) {
      const scopeChildren = [...pos.keys()].filter(
        (id) =>
          id !== 'scope.qk-pv' &&
          !id.startsWith('task.') &&
          !id.startsWith('memory.') &&
          !id.startsWith('isa.') &&
          !externalScopeIds.has(id)
      );
      const b = boundsOf(scopeChildren, pos, size, { left: 22, right: 22, top: vLerp(54, 34), bottom: vLerp(22, 10) });
      if (b) {
        pos.set('scope.qk-pv', { x: b.x, y: b.y });
        size.set('scope.qk-pv', { width: b.width, height: b.height });
        scopeTopY = b.y;
        scopeBottomY = b.y + b.height;
      }
    }

    // Memory Summary Row sits cleanly OUTSIDE and BELOW INCORE SCOPE with adaptive inter-zone corridor
    let memZoneBottomY = scopeBottomY;
    if (memNodes.length) {
      const memTop = scopeBottomY + vLerp(144, 68);
      const scopeLeft = visibleIds.has('scope.qk-pv') ? pos.get('scope.qk-pv').x + 24 : xQk;
      const scopeRight = visibleIds.has('scope.qk-pv') ? pos.get('scope.qk-pv').x + size.get('scope.qk-pv').width - 24 : scopeLeft + 1320;
      const spanW = Math.max(1000, scopeRight - scopeLeft);
      const count = memNodes.length;
      const cardW = Math.min(300, Math.floor((spanW - (count - 1) * 28) / count));
      const gap = count > 1 ? Math.floor((spanW - cardW * count) / (count - 1)) : 0;
      memNodes.forEach((id, idx) => {
        size.set(id, { width: cardW, height: 96 });
        pos.set(id, { x: Math.round(scopeLeft + idx * (cardW + gap)), y: memTop });
      });
      memZoneBottomY = memTop + vLerp(114, 104);
    }

    // Optional PTO-ISA Instruction Zone sits cleanly below Memory zone (same full-width dimension frame)
    if (isaIds.length) {
      const scopeLeft = visibleIds.has('scope.qk-pv') ? pos.get('scope.qk-pv').x + 24 : xQk;
      const scopeRight = visibleIds.has('scope.qk-pv') ? pos.get('scope.qk-pv').x + size.get('scope.qk-pv').width - 24 : scopeLeft + 1320;
      const spanW = Math.max(1080, scopeRight - scopeLeft);
      const count = isaIds.length;
      const gap = 14;
      const cardW = Math.floor((spanW - (count - 1) * gap) / count);
      const iy = memNodes.length ? memZoneBottomY + vLerp(72, 34) : scopeBottomY + vLerp(96, 46);
      isaIds.forEach((id, idx) => {
        size.set(id, { width: cardW, height: 68 });
        pos.set(id, { x: Math.round(scopeLeft + idx * (cardW + gap)), y: iy });
      });
    }

    // Task Orchestration Row placed cleanly ABOVE scope.qk-pv (NEVER overlaps scope header!)
    if (hasTasks) {
      const taskY = scopeTopY - 56 - vLerp(26, 12);
      let tx = visibleIds.has('scope.qk-pv') ? pos.get('scope.qk-pv').x : 40;
      if (visibleIds.has('task.plan')) {
        pos.set('task.plan', { x: tx, y: taskY });
        tx += size.get('task.plan').width + 48;
      }
      if (visibleIds.has('task.qk-pv')) {
        pos.set('task.qk-pv', { x: tx, y: taskY });
      }
    }

    const totalBounds = boundsOf([...pos.keys()], pos, size, { left: 0, right: 0, top: 0, bottom: 0 }) || {
      x: 0, y: 0, width: 1400, height: 520,
    };

    return { pos, size, totalBounds, compact };
  }

  // ── 4. Exact Obstacle-Avoiding Orthogonal Router (ported from orthogonal-route.js) ──
  function clearSegment(a, b, boxes) {
    return !boxes.some(r => a.x === b.x
      ? a.x > r.l && a.x < r.r && Math.max(a.y,b.y) > r.t && Math.min(a.y,b.y) < r.b
      : a.y > r.t && a.y < r.b && Math.max(a.x,b.x) > r.l && Math.min(a.x,b.x) < r.r);
  }

  function pathThrough(points) {
    return points.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');
  }

  // Preserve dedicated bus lanes when clear; reroute a blocked segment around labels and leaves.
  function avoidObstacles(path, obstacles) {
    if (!path || !obstacles.length) return path;
    const points = [];
    let x = 0, y = 0;
    for (const [, cmd, args] of path.matchAll(/([MLHV])([^MLHV]*)/g)) {
      const [a,b] = args.trim().split(/\s+/).map(Number);
      if (cmd === 'V') y = a;
      else if (cmd === 'H') x = a;
      else { x = a; y = b; }
      if (!points.length || points.at(-1).x !== x || points.at(-1).y !== y) points.push({x,y});
    }
    if (points.length < 2) return path;
    const boxes = obstacles.map(r => ({l:r.x-2,r:r.x+r.width+2,t:r.y-2,b:r.y+r.height+2}));
    if (points.slice(1).every((point,i) => clearSegment(points[i],point,boxes))) return path;
    const side = (p,q) => p.x !== q.x ? (q.x > p.x ? 'right':'left') : (q.y > p.y ? 'bottom':'top');
    const first = points[0], last = points.at(-1);
    const route = routeOrthogonal(first,last,side(first,points[1]),side(last,points.at(-2)),obstacles);
    return route ? pathThrough(route) : path;
  }

  function routeOrthogonal(source, target, from, to, obstacles) {
    const vectors = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };
    const stub = (pt, side) => ({ x: pt.x + vectors[side][0] * 12, y: pt.y + vectors[side][1] * 12 });
    const start = stub(source, from);
    const end = stub(target, to);
    const gap = 8;
    const boxes = obstacles.map((r) => ({ l: r.x - gap, r: r.x + r.width + gap, t: r.y - gap, b: r.y + r.height + gap }));
    const minX = Math.min(start.x, end.x, ...boxes.map((b) => b.l)) - 20;
    const maxX = Math.max(start.x, end.x, ...boxes.map((b) => b.r)) + 20;
    const minY = Math.min(start.y, end.y, ...boxes.map((b) => b.t)) - 20;
    const maxY = Math.max(start.y, end.y, ...boxes.map((b) => b.b)) + 20;
    const xs = [...new Set([minX, maxX, start.x, end.x, ...boxes.flatMap((r) => [r.l, r.r])])].sort((a, b) => a - b);
    const ys = [...new Set([minY, maxY, start.y, end.y, ...boxes.flatMap((r) => [r.t, r.b])])].sort((a, b) => a - b);

    const clear = (a,b) => clearSegment(a,b,boxes);
    const shortcuts = [];
    if (start.x === end.x || start.y === end.y) shortcuts.push([start,end]);
    shortcuts.push([start,{x:end.x,y:start.y},end], [start,{x:start.x,y:end.y},end]);
    for (const x of xs) shortcuts.push([start,{x,y:start.y},{x,y:end.y},end]);
    for (const y of ys) shortcuts.push([start,{x:start.x,y},{x:end.x,y},end]);
    const length = pts => pts.slice(1).reduce((sum,p,i) => sum + Math.abs(p.x-pts[i].x) + Math.abs(p.y-pts[i].y),0);
    let bestRoute = null, bestLength = Infinity;
    for (const route of shortcuts) {
      const cost = length(route) + route.length * 5;
      if (cost < bestLength && route.slice(1).every((p,i) => clear(route[i],p))) {
        bestRoute = route; bestLength = cost;
      }
    }
    if (bestRoute) return [source,...bestRoute,target];

    const queue = [{ x: xs.indexOf(start.x), y: ys.indexOf(start.y), d: '', cost: 0, score: 0, path: [start] }];
    const best = new Map();
    let steps = 0;

    while (queue.length && steps++ < 3200) {
      queue.sort((a, b) => a.score - b.score);
      const cur = queue.shift();
      const pt = { x: xs[cur.x], y: ys[cur.y] };
      if (pt.x === end.x && pt.y === end.y) {
        const pts = [source, ...cur.path, target];
        return pts.filter(
          (p, i) =>
            !i ||
            i === pts.length - 1 ||
            !((pts[i - 1].x === p.x && p.x === pts[i + 1].x) || (pts[i - 1].y === p.y && p.y === pts[i + 1].y))
        );
      }
      for (const [dx, dy, d] of [
        [1, 0, 'h'],
        [-1, 0, 'h'],
        [0, 1, 'v'],
        [0, -1, 'v'],
      ]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || nx >= xs.length || ny < 0 || ny >= ys.length) continue;
        const next = { x: xs[nx], y: ys[ny] };
        if (!clear(pt, next)) continue;
        const cost = cur.cost + Math.abs(pt.x - next.x) + Math.abs(pt.y - next.y) + (cur.d && cur.d !== d ? 26 : 0);
        const key = `${nx}:${ny}:${d}`;
        if (cost >= (best.get(key) ?? Infinity)) continue;
        best.set(key, cost);
        queue.push({
          x: nx,
          y: ny,
          d,
          cost,
          score: cost + Math.abs(next.x - end.x) + Math.abs(next.y - end.y),
          path: [...cur.path, next],
        });
      }
    }
    return null;
  }

  function buildMemoryBusRoutes(edges, pos, size) {
    const routes = new Map();
    const memEdges = edges.filter(
      (e) => e.semanticKind === 'memoryBinding' && pos.has(e.source) && pos.has(e.target)
    );
    if (!memEdges.length) return routes;

    const scopePos = pos.get('scope.qk-pv');
    const scopeSize = size.get('scope.qk-pv');
    const minMemY = Math.min(...memEdges.map((e) => pos.get(e.target).y));
    const corridorTop = scopePos && scopeSize ? scopePos.y + scopeSize.height : minMemY - 56;

    // 1. Assign non-crossing source exit X ports (sorted left-to-right by target center X)
    const bySource = new Map();
    memEdges.forEach((e) => {
      if (!bySource.has(e.source)) bySource.set(e.source, []);
      bySource.get(e.source).push(e);
    });
    const srcMeta = new Map();
    bySource.forEach((list, srcId) => {
      const sp = pos.get(srcId);
      const ss = size.get(srcId);
      list.sort((a, b) => {
        const ta = pos.get(a.target);
        const sa = size.get(a.target);
        const tb = pos.get(b.target);
        const sb = size.get(b.target);
        return ta.x + sa.width / 2 - (tb.x + sb.width / 2);
      });
      list.forEach((e, idx) => {
        let sx;
        if (srcId.startsWith('gather.')) {
          const kvPos = pos.get('value.kv');
          const g0Pos = pos.get('gather.0') || sp;
          const trunkX = kvPos ? Math.round(kvPos.x - 12) : Math.round(g0Pos.x - 12);
          srcMeta.set(e.id, {
            sx: Math.round(sp.x + ss.width * 0.5),
            sy: Math.round(sp.y + ss.height),
            dropX: trunkX,
            stubY: Math.round(sp.y + ss.height + 10),
            groupKey: 'gather-l1-trunk',
          });
          return;
        }
        if (srcId === 'handoff.c2v-push' && pos.has('handoff.c2v-pop')) {
          sx = Math.round(sp.x + 14);
          srcMeta.set(e.id, { sx, sy: Math.round(sp.y + ss.height), dropX: Math.round(sp.x - 10), stubY: Math.round(sp.y + ss.height + 14) });
          return;
        }
        if (srcId === 'handoff.v2c-pop' && pos.has('handoff.v2c-push')) {
          sx = Math.round(sp.x + ss.width - 14);
          srcMeta.set(e.id, { sx, sy: Math.round(sp.y + ss.height), dropX: Math.round(sp.x + ss.width + 10), stubY: Math.round(sp.y + ss.height + 14) });
          return;
        }
        if (list.length === 1) {
          sx = Math.round(sp.x + ss.width * 0.5);
        } else if (list.length === 2) {
          sx = Math.round(sp.x + ss.width * (idx === 0 ? 0.34 : 0.66));
        } else {
          const pad = Math.min(24, ss.width * 0.2);
          sx = Math.round(sp.x + pad + ((ss.width - pad * 2) * idx) / (list.length - 1));
        }
        srcMeta.set(e.id, { sx, sy: Math.round(sp.y + ss.height), dropX: sx });
      });
    });

    // 2. Assign non-crossing target landing X ports (sorted left-to-right by dropX; shared trunks share 1 clean port)
    const byTarget = new Map();
    memEdges.forEach((e) => {
      if (!byTarget.has(e.target)) byTarget.set(e.target, []);
      byTarget.get(e.target).push(e);
    });
    const tgtPortX = new Map();
    byTarget.forEach((list, tgtId) => {
      const tp = pos.get(tgtId);
      const ts = size.get(tgtId);
      const slotMap = new Map();
      list.forEach((e) => {
        const meta = srcMeta.get(e.id);
        const key = meta.groupKey || e.id;
        if (!slotMap.has(key)) slotMap.set(key, { dropX: meta.dropX, edges: [] });
        slotMap.get(key).edges.push(e);
      });
      const slots = [...slotMap.values()].sort((a, b) => a.dropX - b.dropX);
      slots.forEach((slot, idx) => {
        let tx;
        if (slots.length === 1) {
          tx = Math.round(tp.x + ts.width * 0.5);
        } else {
          const pad = Math.min(34, ts.width * 0.16);
          tx = Math.round(tp.x + pad + ((ts.width - pad * 2) * idx) / (slots.length - 1));
        }
        slot.edges.forEach((e) => tgtPortX.set(e.id, tx));
      });
    });

    // 3. Dedicated horizontal bus track per memory space in the open corridor below INCORE SCOPE
    const trackOffsets = {
      'memory.l0c': 12,
      'memory.l1-l0ab': 22,
      'memory.pipe': 32,
      'memory.ub': 42,
    };

    memEdges.forEach((e) => {
      const { sx, sy, dropX, stubY } = srcMeta.get(e.id);
      const tp = pos.get(e.target);
      const tx = tgtPortX.get(e.id);
      const ty = Math.round(tp.y);
      const busY = Math.round(corridorTop + (trackOffsets[e.target] || 24));

      if (dropX !== sx) {
        routes.set(e.id, `M ${sx} ${sy} V ${stubY || sy + 14} H ${dropX} V ${busY} H ${tx} V ${ty}`);
      } else if (Math.abs(sx - tx) <= 2) {
        routes.set(e.id, `M ${tx} ${sy} V ${ty}`);
      } else {
        routes.set(e.id, `M ${sx} ${sy} V ${busY} H ${tx} V ${ty}`);
      }
    });

    return routes;
  }

  function computeEdgePath(edge, pos, size, leafBoxes, memBusRoutes) {
    if (memBusRoutes && memBusRoutes.has(edge.id)) {
      return memBusRoutes.get(edge.id);
    }
    const sp = pos.get(edge.source);
    const ss = size.get(edge.source);
    const tp = pos.get(edge.target);
    const ts = size.get(edge.target);
    if (!sp || !tp) return null;

    // Dedicated clean zig-zag routing for direct-morph cross-core pipeline edges
    if (edge.id && edge.id.startsWith('morph.')) {
      const goingDown = tp.y > sp.y;
      if (goingDown) {
        const sx = Math.round(sp.x + ss.width * 0.65);
        const sy = Math.round(sp.y + ss.height);
        const tx = Math.round(tp.x + ts.width * 0.32);
        const ty = Math.round(tp.y);
        const midY = Math.round((sy + ty) / 2);
        return `M ${sx} ${sy} V ${midY} H ${tx} V ${ty}`;
      }
      if (edge.id === 'morph.smx-v2c') {
        // Route cleanly to the left of #1 C2V pill in the GM Pipe corridor
        const sx = Math.round(sp.x + ss.width * 0.56);
        const sy = Math.round(sp.y);
        const tx = Math.round(tp.x + ts.width * 0.14);
        const ty = Math.round(tp.y + ts.height);
        const elbowY = Math.round(sy - 14);
        return `M ${sx} ${sy} V ${elbowY} H ${tx} V ${ty}`;
      }
      const sx = Math.round(sp.x + ss.width * 0.65);
      const sy = Math.round(sp.y);
      const tx = Math.round(tp.x + ts.width * 0.32);
      const ty = Math.round(tp.y + ts.height);
      const midY = Math.round((sy + ty) / 2);
      return `M ${sx} ${sy} V ${midY} H ${tx} V ${ty}`;
    }

    // Special anchor: region.guard -> gather.0 (enters top of gather.0 cleanly without crossing inputs)
    if (edge.source === 'region.guard' && edge.target === 'gather.0') {
      const sx = tp.x + ts.width * 0.5;
      const sy = sp.y + 30;
      return `M ${sx} ${sy} V ${tp.y}`;
    }

    // Special clean bus: gather.k -> KV blocks (travels at gatherBottom + 22, between L1 collector rail & data.kv-pv)
    if (edge.source.startsWith('gather.') && edge.target === 'value.kv') {
      const sx = Math.round(sp.x + ss.width * 0.5);
      const sy = Math.round(sp.y + ss.height);
      const tx = Math.round(tp.x + ts.width * 0.5);
      const ty = Math.round(tp.y);
      const midY = sy + 22;
      return `M ${sx} ${sy} V ${midY} H ${tx} V ${ty}`;
    }

    // Dedicated corridor for P11 Tensor->Tile Lowering implicit Cast on Q -> QKᵀ
    if (edge.id === 'data.q-qk' && state.sim.diagCase === 'frontend-cast' && state.sim.implicitCast && state.passIndex >= 11) {
      const kvPos = pos.get('value.kv');
      const kvSz = size.get('value.kv');
      const sx = Math.round(sp.x + ss.width);
      const sy = Math.round(sp.y + ss.height * 0.5);
      const tx = Math.round(tp.x);
      const ty = Math.round(tp.y + ts.height * 0.68);
      const laneY = kvPos && kvSz ? Math.max(sy + 18, Math.round(kvPos.y + kvSz.height + 28)) : sy + 20;
      const turnX = Math.round(tx - 16);
      return `M ${sx} ${sy} H ${sx + 12} V ${laneY} H ${turnX} V ${ty} H ${tx}`;
    }

    // Special clean upper-corridor bus: KV blocks -> op.pv (zero crossing with QK->scores & C2V!)
    if (edge.id === 'data.kv-pv') {
      const sx = sp.x + ss.width;
      const sy = sp.y + 10;
      const qkPos = pos.get('op.qk');
      const busY = qkPos ? Math.min(sy, qkPos.y - 16) : sy - 12;
      const tx = tp.x + ts.width / 2 - 16;
      const ty = tp.y;
      return `M ${sx} ${sy} H ${sx + 18} V ${busY} H ${tx} V ${ty}`;
    }

    // Special clean lower-right corridor: value.prob -> op.pv (avoids crossing op.rowsum -> value.sum)
    if (edge.id === 'data.prob-pv') {
      const sumPos = pos.get('value.sum');
      const sumSz = size.get('value.sum');
      if (sumPos && sumSz) {
        const sx = Math.round(sp.x + ss.width);
        const sy = Math.round(sp.y + ss.height * 0.5);
        const tx = Math.round(tp.x);
        const ty = Math.round(tp.y + ts.height * 0.68);
        const turnX = Math.round(Math.min(tx - 16, sumPos.x + sumSz.width + 18));
        if (turnX > sx + 12) {
          return `M ${sx} ${sy} H ${turnX} V ${ty} H ${tx}`;
        }
      }
    }

    if (['data.scores-rowmax', 'data.prob-rowsum', 'data.max-exp'].includes(edge.id)) {
      const downward = tp.y > sp.y;
      const x = Math.round(sp.x + ss.width / 2);
      return `M ${x} ${downward ? sp.y + ss.height : sp.y} V ${downward ? tp.y : tp.y + ts.height}`;
    }

    let from = 'right';
    let to = 'left';
    let sPt = { x: sp.x + ss.width, y: sp.y + ss.height / 2 };
    let tPt = { x: tp.x, y: tp.y + ts.height / 2 };

    // Port refinement for gather.0: KV Cache (top) -> upper-left, qk_indices (bottom) -> lower-left
    if (edge.target === 'gather.0') {
      if (edge.source === 'value.kv-cache') tPt.y = tp.y + ts.height * 0.34;
      else if (edge.source === 'value.qk-indices') tPt.y = tp.y + ts.height * 0.68;
    } else if (edge.target === 'op.qk') {
      if (edge.source === 'value.kv') {
        tPt.y = Math.round(tp.y + ts.height * 0.36);
        // Align KV exit Y with op.qk upper port so data.kv-qk runs straight without crossing data.q-qk
        sPt.y = Math.max(sp.y + 16, Math.min(sp.y + ss.height - 10, tPt.y));
      } else if (edge.source === 'value.q') {
        tPt.y = tp.y + ts.height * 0.68;
      }
    } else if (edge.targetPort === 'lhs') {
      tPt.y = tp.y + ts.height * 0.42;
    } else if (edge.targetPort === 'rhs') {
      tPt.y = tp.y + ts.height * 0.72;
    }

    // Vertical control / memory / lowering connections
    if (edge.semanticKind === 'memoryBinding' || edge.semanticKind === 'lowering') {
      from = 'bottom';
      to = 'top';
      sPt = { x: sp.x + ss.width / 2, y: sp.y + ss.height };
      tPt = { x: tp.x + ts.width / 2, y: tp.y };
    } else if (edge.id === 'control.c2v') {
      from = 'bottom';
      to = 'top';
      sPt = { x: sp.x + ss.width / 2, y: sp.y + ss.height };
      tPt = { x: tp.x + ts.width / 2, y: tp.y };
    } else if (edge.id === 'control.v2c') {
      from = 'top';
      to = 'bottom';
      sPt = { x: sp.x + ss.width / 2, y: sp.y };
      tPt = { x: tp.x + ts.width / 2, y: tp.y + ts.height };
    } else if (edge.source.startsWith('gather.') && edge.target === 'value.kv') {
      from = 'bottom';
      to = 'top';
      sPt = { x: sp.x + ss.width / 2, y: sp.y + ss.height };
      tPt = { x: tp.x + ts.width / 2, y: tp.y };
    }

    const obstacles = leafBoxes.filter((b) => b.id !== edge.source && b.id !== edge.target);
    const routed = routeOrthogonal(sPt, tPt, from, to, obstacles);
    if (routed && routed.length >= 2) {
      return routed.map((p, i) => `${i ? 'L' : 'M'} ${Math.round(p.x)} ${Math.round(p.y)}`).join(' ');
    }

    // Fallback clean 2-bend orthogonal path
    if (from === 'bottom' && to === 'top') {
      const midY = Math.round((sPt.y + tPt.y) / 2);
      return `M ${sPt.x} ${sPt.y} V ${midY} H ${tPt.x} V ${tPt.y}`;
    }
    const midX = Math.round((sPt.x + tPt.x) / 2);
    return `M ${sPt.x} ${sPt.y} H ${midX} V ${tPt.y} H ${tPt.x}`;
  }

  // ── 5. Exact csa-pass-field Glyph Renderers ──
  function renderTensorSvg(node, width, height, thumbnail = false) {
    const cache = node.id === 'value.kv-cache';
    const color = cache ? '#aed3f8' : node.attributes?.tensorRole === 'a' ? '#ffb91b' : '#78d8ac';
    return window.PtoTensorRoleGlyph.render({
      variant: cache ? 'kv-cache' : 'tensor',
      id: node.id, label: thumbnail ? '' : node.label, metadata: thumbnail ? '' : tensorGeometry(node).detail, color, width, height,
    });
  }

  function renderMemoryGridSvg(accent, columnIds) {
    const columns = window.PASS_FLOW_SCENES?.csa_qk_pv?.liveness?.columns;
    if (!columnIds || !columns) return '';
    const parts = columnIds.map(id => columns.find(col => col.id === id));
    if (parts.some(col => !col || !(col.budgetKiB > 0) || !Number.isFinite(col.finalKiB))) return '';
    const used = parts.reduce((sum, col) => sum + col.finalKiB, 0);
    const capacity = parts.reduce((sum, col) => sum + col.budgetKiB, 0);
    const side = 22, gap = 3, cols = 11, rows = 2;
    const width = cols * (side + gap) - gap;
    const height = rows * (side + gap) - gap;
    let cells = '';
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * (side + gap), y = row * (side + gap);
        const fill = Math.min(1, Math.max(0, used / capacity * rows * cols - (row * cols + col)));
        cells += `<rect x="${x}" y="${y}" width="${side}" height="${side}" rx="2" fill="#41434a"/>`;
        if (fill > 0) cells += `<rect x="${x}" y="${y}" width="${side * fill}" height="${side}" rx="2" fill="${accent}"/>`;
      }
    }
    return `<svg class="memory-base-grid" viewBox="0 0 ${width} ${height}" role="img" aria-label="静态分配 ${used} / ${capacity} KiB"><title>${used} / ${capacity} KiB · ${(100 * used / capacity).toFixed(1)}%</title>${cells}</svg>`;
  }

  function overviewLabel(node) {
    const labels = {
      'op.qk': 'QKᵀ', 'op.pv': 'PV', 'op.rowmax': 'Max', 'op.rowsum': 'Sum', 'op.exp': 'Exp',
      'value.kv-cache': 'Cache', 'value.kv': 'KV', 'value.qk-indices': 'Indices', 'value.scores': 'Scores',
      'value.prob': 'Prob', 'value.out': 'Output',
    };
    if (node.id.startsWith('gather.')) return `Gather ${node.id.slice(7)}`;
    return labels[node.id] || node.label.replace(/^(?:tile|tensor)\./, '');
  }

  function opIcon(id) {
    const category = id.startsWith('gather.') ? 'embedding' :
      ['op.qk', 'op.pv'].includes(id) ? 'matmul' :
      ['op.rowmax', 'op.rowsum'].includes(id) ? 'reduce' : null;
    const icon = window.PtoOpIcons.find(item => item.id === category);
    return icon ? `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${icon.path}"/></svg>` :
      `<img src="${FX_ICON_URL}" alt="" aria-hidden="true">`;
  }

  function renderNodeHtml(node, size, isSelected, isTouched, morphMeta = null) {
    const selCls = isSelected ? ' is-selected' : '';
    const tchCls = isTouched ? ' is-touched' : '';

    if (node.renderKind === 'scope') {
      return `
        <div class="scope-glyph${tchCls}${morphMeta ? ' is-morphed-scope' : ''}">
          <header>
            <span>${escHtml(morphMeta ? 'CROSS-CORE PIPELINE' : `${node.attributes?.level || 'InCore'} SCOPE`)}</span>
            <strong>${escHtml(morphMeta ? `${node.label} · Beat Timeline` : node.label)}</strong>
          </header>
        </div>`;
    }

    if (node.renderKind === 'kernel') {
      const target = node.attributes?.target || (node.id.includes('aic') ? 'AIC' : 'AIV');
      const kind = node.attributes?.objectKind || 'Kernel';
      const rightTag = morphMeta?.laneSub || `目标 ${target} · ${kind}`;
      return `
        <div class="kernel-glyph${selCls}${tchCls}${morphMeta ? ' is-morphed-lane' : ''}">
          <header>
            <strong>${escHtml(morphMeta?.laneTitle || node.label)}</strong>
            <em>${escHtml(rightTag)}</em>
          </header>
        </div>`;
    }

    if (node.renderKind === 'loop') {
      const isCond = node.id.includes('guard') || node.attributes?.controlKind === 'condition';
      const rawLabel = node.label || '';
      const isUnroll = /unroll/i.test(rawLabel);
      const cleanExpr = rawLabel.replace(/^(for|if)\s+/i, '');
      const badgeHtml = isCond
        ? `<span class="ctrl-badge is-branch">◇ IF 分支</span>`
        : isUnroll
          ? `<span class="ctrl-badge is-unroll">↻ UNROLL</span>`
          : `<span class="ctrl-badge is-loop">↻ FOR 循环</span>`;
      return `
        <div class="loop-region${isCond ? ' condition-region' : ''}">
          <header>${badgeHtml}<span>${escHtml(cleanExpr)}</span></header>
        </div>`;
    }

    if (node.renderKind === 'tensor') {
      const domainLabel =
        node.semanticKind === 'tile_value'
          ? `Tile${node.sourceFacts?.spaces?.length ? ` · ${node.sourceFacts.spaces.join(' / ')}` : ''}`
          : node.attributes?.domain || 'Tensor';
      return `
        <div class="tensor-glyph${selCls}${tchCls}">
          ${renderTensorSvg(node, size.width, size.height)}
          <span class="pu-tensor-short" aria-hidden="true">${escHtml(overviewLabel(node))}</span>
          <small class="value-domain">${escHtml(domainLabel)}</small>
        </div>`;
    }

    if (node.renderKind === 'op') {
      if (morphMeta) {
        return `
          <div class="op-glyph is-morphed-pill ${escHtml(morphMeta.cls || '')}${selCls}${tchCls}">
            <span class="pu-morph-inline-tag">#0</span>
            <strong>${escHtml(morphMeta.label || node.label)}</strong>
            <small class="pu-morph-inline-meta">${escHtml(morphMeta.meta || '')}</small>
          </div>`;
      }
      return `
        <div class="op-glyph pu-zoom-op${selCls}${tchCls}">
          <span class="op-mark">${opIcon(node.id)}</span>
          <strong class="pu-full-name">${escHtml(node.label)}</strong>
        </div>`;
    }

    if (node.renderKind === 'handoff') {
      const [, direction, operation] = node.id.match(/^handoff\.(c2v|v2c)-(push|pop)$/i) || [];
      const name = direction?.toUpperCase() || node.label;
      return `<div class="pu-handoff-terminal${selCls}" data-direction="${escHtml(name)}">
        <span class="pu-channel-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v18M4 13l8 8 8-8"/></svg></span>
        <strong>${escHtml(name)}</strong><small>${escHtml(operation || '')}</small>
      </div>`;
    }

    if (node.renderKind === 'memory') {
      const isPipe = node.id.includes('pipe');
      const accent = node.attributes?.accent || (isPipe ? '#f2c45f' : '#0077FF');
      const title = node.label || (isPipe ? 'GM pipe buffer' : 'qk_pv buffers');
      const sub = node.attributes?.usedKb || (isPipe ? '32K · 2 Slots' : '');
      return `
        <div class="memory-glyph${selCls}${tchCls}">
          <header><span>${escHtml(title)}</span>${sub ? `<small style="color:${accent};font-weight:500;">${escHtml(sub)}</small>` : ''}</header>
          ${renderMemoryGridSvg(accent, node.attributes?.capacityColumns)}
        </div>`;
    }

    // task or isa
    const isIsa = node.renderKind === 'isa';
    if (isIsa) {
      const meta = { title: node.label, sub: `${node.attributes?.executionUnit || 'PTO-ISA'} · 指令组` };
      const isaIcon = 'M9 9 L16 17 L9 25 M20 25 H29';
      return `
        <div class="task-glyph is-isa-card${selCls}${tchCls}" data-tip="${escHtml(meta.title)} (${escHtml(meta.sub)})">
          <span class="solid-icon"><svg viewBox="0 0 36 36" aria-hidden="true"><path d="${isaIcon}" /></svg></span>
          <div class="task-glyph-text">
            <strong>${escHtml(meta.title)}</strong>
            <small>${escHtml(meta.sub)}</small>
          </div>
        </div>`;
    }

    const isScopeForm = node.attributes?.form === 'scope';
    const iconPath = 'M9 10 H27 M9 18 H20 M9 26 H16 M23 22 L28 26 L23 30';
    return `
      <div class="task-glyph${isScopeForm ? ' is-scope' : ''}${selCls}${tchCls}">
        <span class="solid-icon"><svg viewBox="0 0 36 36" aria-hidden="true"><path d="${iconPath}" /></svg></span>
        <strong>${escHtml(node.label)}</strong>
      </div>`;
  }

  // ── 6. Render Canvas ──
  function getNeighbors(id, edges) {
    const set = new Set();
    if (!id) return set;
    set.add(id);
    edges.forEach((e) => {
      if (e.source === id) set.add(e.target);
      if (e.target === id) set.add(e.source);
    });
    return set;
  }

  // ── 6.5 Fused Transposed Memory Watermark Band (100% driven by PASS_FLOW_SCENES.csa_qk_pv.liveness) ──
  function renderMemoryWatermarkBand(domain, layout, focusId, neighbors) {
    const lv = window.PASS_FLOW_SCENES?.csa_qk_pv?.liveness;
    if (!state.showMemBand || !lv) {
      memBandLayer.innerHTML = '';
      return { bandBounds: null, projBeams: '' };
    }

    const { pos, size, totalBounds } = layout;
    const pIdx = state.passIndex;

    // Exact 6-step mapping matching pass-panel.html (app.js)
    const step =
      pIdx === 0 ? 0
      : pIdx < 28 ? 1
      : pIdx < 33 ? 2
      : pIdx < 35 ? 3
      : pIdx === 35 ? 4
      : 5;

    // Outer MEMORY WATERMARK frame starts flush at axisX (wrapping left axis + plot), while plot tracks align 1:1 with INCORE SCOPE!
    const scopePos = pos.get('scope.qk-pv');
    const scopeSize = size.get('scope.qk-pv');
    const axisX = Math.min(40, totalBounds.x);
    const frameX = scopePos ? scopePos.x : Math.max(220, axisX + 180);
    const frameRight = scopePos && scopeSize ? scopePos.x + scopeSize.width : Math.max(frameX + 1060, totalBounds.x + totalBounds.width);
    const outerW = frameRight - axisX;
    const axisColW = Math.max(160, frameX - axisX);
    const plotLeft = frameX + 14;
    const plotRight = frameRight - 14;
    const plotW = Math.max(400, plotRight - plotLeft);
    const bandY = totalBounds.y + totalBounds.height + Math.round(24 - 12 * (layout.compact || 0));

    // Map flow-data row (0..9.2) to horizontal X inside the exact INCORE SCOPE span
    const rowToX = (row) => Math.round(plotLeft + (Math.max(0, Math.min(9.2, row)) / 9.2) * plotW);

    // Canonical 1-to-1 primary memory block per Compute Graph Tensor (only DDR entry/exit & core tiles cross the boundary!)
    const graphNodeToPrimaryPillar = {
      'value.q': 'lv.d_q',
      'value.kv': 'lv.d_kv',
      'value.scores': 'lv.a0',
      'value.max': 'lv.vt0',
      'value.prob': 'lv.vs3',
      'value.sum': 'lv.vt2',
      'value.out': 'lv.d_oi',
    };

    // Only DDR boundary & core semantic tiles link directly to Compute Graph; intermediate L1/L0A/L0B trace via hardware buffer lineage!
    const pillarToGraphNode = (p) => {
      if (p.id === 'lv.d_q') return 'value.q';
      if (p.id === 'lv.d_kv') return 'value.kv';
      if (p.id === 'lv.d_oi') return 'value.out';
      if (p.id === 'lv.a0') return 'value.scores';
      if (p.id === 'lv.vt0') return 'value.max';
      if (p.id === 'lv.vs3') return 'value.prob';
      if (p.id === 'lv.vt2') return 'value.sum';
      return null;
    };

    const tierPalette = {
      DDR: { color: '#a1a1aa' },
      Mat: { color: '#8ec9f0' },
      Left: { color: '#bca0f3' },
      Right: { color: '#f2c45f' },
      Acc: { color: '#f472b6' },
      Vec: { color: '#6ee7b7' },
    };

    // Interactive memory parameters (exact match to pass-panel.html #kernelParamsRail: Unroll, Stages, Q Hoist, UB Dual Slot)
    const { unroll, stages, qHoist, ubDual } = state.sim;
    const unrollScale = unroll / 2;

    const visiblePillars = lv.pillars.filter((p) => {
      if (p.minStep > step) return false;
      if (stages === 1 && p.kind === 'pong') return false;
      if (unroll === 1 && (p.label.includes('S1') || p.label.includes('it1') || p.label.includes('i1'))) return false;
      return true;
    });
    if (stages >= 3 && step >= 2) {
      visiblePillars.push({
        id: 'lv.r_s2',
        col: 'Right',
        objId: 'qp.kv_tile',
        label: 'l0_b(S2)',
        parentId: 'lv.m14_0',
        lineageLabel: '→ Stage 2 溢出',
        origin: '✂ Stages=3 第 3 级缓冲 (+32K 溢出)',
        kind: 'stage3',
        startRow: 3.1,
        endRow: 6.2,
        sizeKiB: 32,
        rawAddrKiB: 64,
        reuseAddrKiB: 64,
        minStep: 2,
        memRaw: 'mem_right_s2 @64K (溢出)',
        memReuse: 'right_s2 @64K (+32K 超限)',
        portRows: [3, 6],
      });
    }
    const headH = 67;
    let tierOffsetY = headH;
    let projBeams = '';
    const beamTargets = [];
    const pillarGeom = new Map(); // id -> { x1, x2, cx, yTop, yBot, cy, color, p }
    const tierYMap = new Map(); // colId -> { topAbs, midAbs, botAbs }
    let redundantGmGeom = null;

    const dmaTransfers = currentDmaTransfers();
    const totalDmaKiB = dmaTransfers.reduce((sum, t) => sum + t.bytesKiB, 0);
    const optDmaKiB = UX3_DMA_TRANSFERS
      .filter((t) => !t.onlyWhenRedundant)
      .reduce((sum, t) => sum + (t.id === 'dma.q-l1' && state.sim.qHoist ? 8 : t.bytesKiB), 0);

    domain.memoryDetails = new Map(visiblePillars.map((pillar) => {
      const space = lv.columns.find((column) => column.id === pillar.col)?.name || pillar.col;
      return [pillar.id, { label: pillar.label, pillar, space, step, allocation: step >= 4 ? pillar.memReuse : pillar.memRaw }];
    }));

    // Build Hardware Buffer Lineage graph (parentId + derivedFrom from real flow-data.js)
    const visiblePillarSet = new Set(visiblePillars.map((p) => p.id));
    const hwEdges = [];
    visiblePillars.forEach((p) => {
      if (p.parentId && visiblePillarSet.has(p.parentId)) {
        hwEdges.push({ from: p.parentId, to: p.id, kind: 'slice' });
      }
      (p.derivedFrom || []).forEach((srcId) => {
        if (visiblePillarSet.has(srcId)) {
          hwEdges.push({ from: srcId, to: p.id, kind: 'derive' });
        }
      });
    });

    // Determine active focused memory block (either directly hovered memory block, or primary block of hovered/selected Compute Graph Tensor)
    const rawPrimaryMemId = state.selectedMemoryId || state.hoverMemBlockId || (focusId ? graphNodeToPrimaryPillar[focusId] || null : null);
    const primaryMemId = (rawPrimaryMemId === 'lv.r_s2' && !visiblePillarSet.has('lv.r_s2')) ? 'lv.r1' : rawPrimaryMemId;
    const activeHwNodes = new Set();
    const activeHwEdges = [];
    if (primaryMemId && visiblePillarSet.has(primaryMemId)) {
      activeHwNodes.add(primaryMemId);
      // For L0B Stage 2 OOM, keep S0 (@0K) & S1 (@32K) visible in chain so 32+32+32=96K stack is immediately legible
      if (primaryMemId === 'lv.r_s2') {
        if (visiblePillarSet.has('lv.r0')) activeHwNodes.add('lv.r0');
        if (visiblePillarSet.has('lv.r1')) activeHwNodes.add('lv.r1');
      }
      // Trace full upstream ancestors (e.g. L0A -> L1 -> DDR)
      const upQ = [primaryMemId];
      while (upQ.length) {
        const cur = upQ.shift();
        hwEdges.forEach((e) => {
          if (e.to === cur) {
            activeHwEdges.push(e);
            if (!activeHwNodes.has(e.from)) {
              activeHwNodes.add(e.from);
              upQ.push(e.from);
            }
          }
        });
      }
      // Trace direct & 2-hop downstream consumers (e.g. L0A -> L0C -> UB)
      const dnQ = [{ id: primaryMemId, depth: 0 }];
      while (dnQ.length) {
        const { id: cur, depth } = dnQ.shift();
        if (depth >= 2) continue;
        hwEdges.forEach((e) => {
          if (e.from === cur) {
            activeHwEdges.push(e);
            if (!activeHwNodes.has(e.to)) {
              activeHwNodes.add(e.to);
              dnQ.push({ id: e.to, depth: depth + 1 });
            }
          }
        });
      }
    } else if (state.sim.redundantDma) {
      // Case 3: Focus strictly on the UB -> GM -> L1 redundant detour endpoints and dim unrelated tiers/blocks
      if (visiblePillarSet.has('lv.vs3')) activeHwNodes.add('lv.vs3');
      else if (visiblePillarSet.has('lv.vt0')) activeHwNodes.add('lv.vt0');
      if (visiblePillarSet.has('lv.m14_0')) activeHwNodes.add('lv.m14_0');
    }

    // Draw subtle permanent bridge connectors from op.qk / op.exp / op.pv down into the MEMORY WATERMARK frame
    ['op.qk', 'op.exp', 'op.pv'].forEach((anchorId) => {
      if (!pos.has(anchorId)) return;
      const np = pos.get(anchorId);
      const ns = size.get(anchorId);
      const nx = Math.round(np.x + ns.width / 2);
      const ny = Math.round(np.y + ns.height);
      const bridge = avoidObstacles(`M ${nx} ${ny} V ${bandY}`, layout.routingBoxes.filter(r=>r.id!==anchorId));
      projBeams += `<path class="pu-mem-bridge" d="${bridge}" marker-end="url(#csa-edge-memoryBinding)"></path>`;
    });

    const tiersHtml = lv.columns
      .map((col) => {
        const pal = tierPalette[col.id] || tierPalette.Mat;
        const colPillars = visiblePillars.filter((p) => p.col === col.id);
        const isDdr = col.id === 'DDR';

        // Compute active peak KiB & count driven by Unroll / Stages / Q Hoist / UB Dual Slot
        let peakKiB = 0;
        let count = colPillars.length;
        if (!isDdr) {
          if (step === 0) {
            peakKiB = 0;
            count = 0;
          } else if (step === 3) {
            const stageMul = (col.id === 'Left' || col.id === 'Right') ? stages / 2 : 1;
            peakKiB = Math.round(col.rawKiB * unrollScale * stageMul * 10) / 10;
            count = Math.max(1, Math.round(col.rawCount * unrollScale));
          } else {
            if (col.id === 'Mat') peakKiB = col.finalKiB + (qHoist ? 32 : 0);
            else if (col.id === 'Left') peakKiB = 8 * stages;
            else if (col.id === 'Right') peakKiB = 32 * stages;
            else if (col.id === 'Acc') peakKiB = Math.round((col.finalKiB * stages) / 2);
            else if (col.id === 'Vec') peakKiB = Math.round((col.finalKiB + (ubDual ? 16 : 0)) * 10) / 10;
            else peakKiB = col.finalKiB;
            if (step === 1) peakKiB = Math.min(peakKiB, Math.round(colPillars.reduce((s, p) => s + p.sizeKiB, 0) * 10) / 10);
            count = step >= 4 ? (col.id === 'Vec' && ubDual ? col.finalCount + 1 : col.finalCount) : colPillars.length;
          }
        }

        const isOverflow = !isDdr && peakKiB > col.budgetKiB;

        // Assign guaranteed non-overlapping vertical lanes (group by address, then sub-pack horizontally overlapping intervals)
        const addrOf = (p) => (step >= 4 ? p.reuseAddrKiB : p.rawAddrKiB);
        const uniqueAddrs = [...new Set(colPillars.map(addrOf))].sort((a, b) => a - b);
        const prepared = [];
        let laneCursor = 0;
        let firstOverLane = -1;
        for (const addrKiB of uniqueAddrs) {
          const group = colPillars
            .filter((p) => addrOf(p) === addrKiB)
            .map((p) => ({ p, addrKiB, x1: rowToX(p.startRow), x2: rowToX(p.endRow) }))
            .sort((a, b) => a.x1 - b.x1 || a.x2 - b.x2);
          const subLaneEnds = [];
          for (const item of group) {
            let sub = subLaneEnds.findIndex((endX) => endX <= item.x1 - 4);
            if (sub === -1) {
              sub = subLaneEnds.length;
              subLaneEnds.push(item.x2);
            } else {
              subLaneEnds[sub] = item.x2;
            }
            const lane = laneCursor + sub;
            if (!isDdr && firstOverLane === -1 && addrKiB + (item.p.sizeKiB || 0) > col.budgetKiB) {
              firstOverLane = lane;
            }
            prepared.push({ ...item, lane });
          }
          laneCursor += Math.max(1, subLaneEnds.length);
        }

        const laneCount = Math.max(1, laneCursor);
        const blkH = window.PtoTensorRoleGlyph.minHeight(2);
        const lanePitch = blkH + 8;
        const padTop = 26;
        const padBot = 10 + (isDdr && state.sim.redundantDma ? lanePitch : 0);
        const tierH = Math.max(82, padTop + padBot + laneCount * lanePitch);

        let ceilingY = 12;
        if (!isDdr && isOverflow) {
          if (firstOverLane > 0) {
            ceilingY = tierH - padBot - firstOverLane * lanePitch + 4;
          } else {
            ceilingY = 12;
          }
        }

        const tierTopAbs = bandY + tierOffsetY;
        tierYMap.set(col.id, {
          topAbs: tierTopAbs,
          midAbs: Math.round(tierTopAbs + tierH / 2),
          botAbs: tierTopAbs + tierH,
        });

        const blocksHtml = prepared
          .map(({ p, addrKiB, lane, x1, x2 }) => {
            const linkedNode = pillarToGraphNode(p);
            const relLeft = x1 - axisX;
            const w = Math.max(2, x2 - x1);
            const yTop = tierH - padBot - (lane + 1) * lanePitch + (lanePitch - blkH);

            const blkOverflow = !isDdr && (addrKiB + p.sizeKiB > col.budgetKiB || (isOverflow && firstOverLane === -1 && lane === laneCount - 1));
            const isOverlapBlk = Boolean(state.sim.memOverlap && col.id === 'Vec' && (p.id === 'lv.vs3' || p.id === 'lv.vt0' || p.id === 'lv.vt2'));
            const isStrideWarn = Boolean(state.sim.memOverlap && col.id === 'Vec' && p.id === 'lv.vs3');
            const isDmaDetourSrc = Boolean(state.sim.redundantDma && col.id === 'Vec' && p.id === 'lv.vs3');
            const isDirect = Boolean(primaryMemId && primaryMemId === p.id);
            const isInChain = Boolean(activeHwNodes.size && activeHwNodes.has(p.id));
            const isDimmed = Boolean((focusId || primaryMemId || activeHwNodes.size) && !isInChain);

            const absYTop = tierTopAbs + yTop;
            const absYBot = absYTop + blkH;
            pillarGeom.set(p.id, {
              x1,
              x2: x1 + w,
              cx: Math.round(x1 + w * 0.5),
              yTop: Math.round(absYTop),
              yBot: Math.round(absYBot),
              cy: Math.round(absYTop + blkH / 2),
              color: (blkOverflow || isOverlapBlk) ? '#fd5644' : pal.color,
              p,
            });

            // Only draw cross-boundary beam to Compute Graph for canonical entry/exit blocks (DDR / core tiles)
            if (isDirect && linkedNode && pos.has(linkedNode)) {
              const bx = Math.round(x1 + w * 0.5);
              const by = Math.round(absYTop);
              beamTargets.push({ pillarId:p.id, nodeId: linkedNode, bx, by, color: (blkOverflow || isOverlapBlk) ? '#fd5644' : pal.color });
            }

            const addrSuffix =
              step >= 5 && !isDdr && p.memReuse
                ? ` ${p.memReuse.match(/@[\d.]+K/)?.[0] || ''}`
                : '';
            const cls = [
              'pu-mem-block',
              step === 0 && !isDdr ? 'is-logical' : '',
              blkOverflow ? 'is-overflow' : '',
              isOverlapBlk ? 'is-overlap' : '',
              isStrideWarn ? 'is-stride-warn' : '',
              isDmaDetourSrc ? 'is-dma-detour-src' : '',
              isDirect ? 'is-active' : '',
              !isDirect && isInChain ? 'is-chain' : '',
              isDimmed ? 'is-dimmed' : '',
            ]
              .filter(Boolean)
              .join(' ');

            const fullLabel = `${p.label}${addrSuffix}`;
            const sizeLabel = isDdr ? 'GM' : `${p.sizeKiB} KiB`;
            const label = fullLabel.length * 8 + 28 <= w ? fullLabel : (p.label.length * 8 + 28 <= w ? p.label : '');
            const cache = p.id === 'lv.d_kv';
            const displayLabel = w > (fullLabel.length + sizeLabel.length) * 9 + 48 ? `${fullLabel} · ${sizeLabel}` : label;
            const tile = window.PtoTensorRoleGlyph.render({
              id: p.id, variant: cache ? 'kv-cache' : 'tensor',
              color: (blkOverflow || isOverlapBlk) ? '#fd5644' : (isDmaDetourSrc ? '#f59e0b' : pal.color), width: Math.max(24, w), height: blkH,
              label: displayLabel,
            });
            const overKiB = blkOverflow ? Math.max(0, addrKiB + p.sizeKiB - col.budgetKiB) : 0;
            const oomBadgeHtml = blkOverflow && overKiB > 0
              ? `<span class="pu-oom-pill" aria-hidden="true">OOM +${overKiB}K</span>`
              : '';
            const dmaSrcBadgeHtml = isDmaDetourSrc
              ? `<span class="pu-dma-src-pill" aria-hidden="true">↑ 写出 GM</span>`
              : '';

            const ux3TipExtra = isOverlapBlk
              ? '&#10;⚠ 踩内存冲突：@16K–32K 与邻近 Staging Buffer 生命周期重叠' + (isStrideWarn ? '&#10;⚠ Stride 未对齐 32B（当前行步长 20B，需补齐至 32B）' : '')
              : '';

            return `
              <div class="${cls}"
                   data-mem-node="${escHtml(linkedNode || '')}"
                   data-mem-block-id="${escHtml(p.id)}"
                   role="button" tabindex="0" aria-pressed="${state.selectedMemoryId === p.id}"
                   aria-label="${escHtml(`${col.name} · ${p.label} · ${p.sizeKiB} KiB · 程序位置 ${p.startRow}–${p.endRow}`)}"
                   
                   style="left:${relLeft}px;top:${yTop}px;width:${w}px;height:${blkH}px;"
                   data-tip="${escHtml(col.name)} · ${escHtml(p.label)} (${p.sizeKiB} KiB)&#10;静态生命周期 ${p.startRow}–${p.endRow}&#10;${escHtml(step >= 4 ? p.memReuse : p.memRaw)}${ux3TipExtra}">
                ${tile}
                ${displayLabel ? `<span class="pu-block-label" aria-hidden="true">${escHtml(displayLabel)}</span>` : ''}
                ${oomBadgeHtml}
                ${dmaSrcBadgeHtml}
                ${isStrideWarn ? `<span class="pu-stride-badge" aria-hidden="true">⚠ Stride≠32B</span>` : ''}
              </div>`;
          })
          .join('');

        tierOffsetY += tierH;
        const pct = col.budgetKiB ? Math.round((peakKiB / col.budgetKiB) * 100) : 0;
        const meterPct = Math.min(100, pct);
        const accentColor = isOverflow ? '#fd5644' : pal.color;

        const overlapBannerHtml =
          state.sim.memOverlap && col.id === 'Vec'
            ? `<div class="pu-mem-overlap-zone" style="left:${rowToX(3.8) - axisX}px;width:${Math.max(120, rowToX(6.6) - rowToX(3.8))}px;top:14px;height:${Math.max(40, tierH - 24)}px;" data-tip="UB Staging Buffer 地址重叠冲突区&#10;exp(score-mᵢ) 与 row_sum Staging 复用同一槽位 @16K–32K，缺少同步屏障存在踩内存风险">
                 <span>⚠ 踩内存重叠 @16K–32K</span>
               </div>`
            : '';

        const redundantGmBlockHtml =
          isDdr && state.sim.redundantDma
            ? (() => {
                const rx1 = rowToX(4.6);
                const rx2 = rowToX(6.85);
                const rw = Math.max(220, rx2 - rx1);
                const rLeft = rx1 - axisX;
                const rTop = tierH - blkH - 10;
                const isSel = state.selectedDmaEdgeId === 'dma.redundant-gm';
                redundantGmGeom = {
                  x1: rx1,
                  x2: rx1 + rw,
                  cx: Math.round(rx1 + rw / 2),
                  yTop: Math.round(tierTopAbs + rTop),
                  yBot: Math.round(tierTopAbs + rTop + blkH),
                  cy: Math.round(tierTopAbs + rTop + blkH / 2),
                };
                const label = rw >= 300 ? 'exp_quant_gm · 冗余写回 +64 KiB' : 'exp_quant_gm · +64 KiB';
                const tile = window.PtoTensorRoleGlyph.render({
                  id: 'dma.redundant-gm', variant: 'tensor', color: '#e9bd66', width: rw, height: blkH, label,
                });
                return `<button type="button" aria-pressed="${isSel}" class="pu-mem-block pu-dma-gm-spill${isSel ? ' is-active' : ''}" data-dma-id="dma.redundant-gm" data-dma-node="op.exp"
                  style="left:${rLeft}px;top:${rTop}px;width:${rw}px;height:${blkH}px;"
                  data-tip="⚠ 冗余 GM 写回 + 重复量化 (+64 KiB/step)&#10;路径：UB (Vector) → GM → L1 (绕行) · MTE3 + MTE2 · ND→GM→NZ&#10;点击查看优化方案">
                  ${tile}
                  <span class="pu-block-label"><span class="pu-diag-pass">${diagnosticIcon('transfer')} P19</span>${label}</span>
                </button>`;
              })()
            : '';

        const overflowZoneHtml =
          !isDdr && isOverflow && firstOverLane > 0
            ? `<div class="pu-mem-overflow-zone" style="left:${axisColW + 10}px;right:14px;top:0;height:${ceilingY}px;" aria-hidden="true"></div>`
            : '';
        const overTotalKiB = !isDdr && isOverflow ? Math.round((peakKiB - col.budgetKiB) * 10) / 10 : 0;
        const tierHasActive = !activeHwNodes.size || colPillars.some((p) => activeHwNodes.has(p.id)) || (isDdr && state.sim.redundantDma);
        const tierHtml = `
          <div data-tier="${escHtml(col.id)}" class="pu-mem-tier${isOverflow || (state.sim.memOverlap && col.id === 'Vec') ? ' is-overflow' : ''}${isDdr && state.sim.redundantDma ? ' is-warn-tier' : ''}${!tierHasActive ? ' is-tier-dimmed' : ''}" style="height:${tierH}px;">
            ${overflowZoneHtml}
            <div class="pu-mem-axis-row" style="width:${axisColW}px;--tier-accent:${pal.color};">
              <strong>${escHtml(col.name)}</strong>
              <small>${isDdr ? (state.sim.redundantDma ? '⚠ 4 张量 + 冗余写回' : '4 全局张量') : `${isOverflow ? '⚠ ' : ''}${peakKiB} / ${col.budgetKiB}K (${pct}%)`}</small>
              ${!isDdr ? `<div class="pu-mem-meter"><i style="width:${meterPct}%;background:${accentColor};"></i></div>` : ''}
            </div>
            ${
              !isDdr
                ? `<div class="pu-mem-ceiling${isOverflow ? ' is-overflow' : ''}" style="left:${axisColW + 10}px;top:${ceilingY}px;">
                    <span>${isOverflow ? `⚠ ${col.budgetKiB}K 硬件上限 · 溢出 +${overTotalKiB}K` : `${col.budgetKiB}K`}</span>
                  </div>`
                : ''
            }
            ${overlapBannerHtml}
            ${blocksHtml}
            ${redundantGmBlockHtml}
          </div>`;

        if (!isDdr) return tierHtml;

        // Place Ring Heap (PTO2_RING_HEAP) directly under DDR/GM (off-chip HBM), above on-chip SRAM tiers
        const rhLong = Boolean(state.sim.ringHeapLong);
        const rhUsedGiB = rhLong ? 4.6 : 1.4;
        const rhBudgetGiB = 4.0;
        const rhOver = rhUsedGiB > rhBudgetGiB;
        const rhPct = Math.round((rhUsedGiB / rhBudgetGiB) * 100);
        const rhTierH = 82;
        const rhBlocks = [
          { id: 'rh.kv', label: rhLong ? '128K Prefill KV Staging (2.4G)' : 'Decode KV Staging (0.6G)', s: 0.2, e: 5.4, top: 44, over: false },
          { id: 'rh.task', label: rhLong ? 'Task Window Ring (1.1G)' : 'Task Window Ring (0.4G)', s: 1.4, e: 8.6, top: 16, over: rhOver },
          { id: 'rh.mtp', label: rhLong ? 'MTP Draft Ring (+1.1G 超限)' : 'MTP Draft Ring (0.4G)', s: 5.7, e: 9.0, top: 44, over: rhOver },
        ];
        const rhBlocksHtml = rhBlocks.map((b) => {
          const bx1 = rowToX(b.s) - axisX;
          const bw = Math.max(88, rowToX(b.e) - rowToX(b.s));
          return `<div class="pu-rh-block${b.over ? ' is-overflow' : ''}" style="left:${bx1}px;top:${b.top}px;width:${bw}px;" data-tip="GM / PTO2_RING_HEAP 运行时环形堆&#10;${escHtml(b.label)}&#10;${rhOver ? '⚠ 超过默认 4.0 GiB 阈值，建议切分 Prefill Chunk 或增大 PTO2_RING_HEAP' : '水位正常（35%），无阻塞风险'}">${escHtml(b.label)}</div>`;
        }).join('');
        tierOffsetY += rhTierH;
        const ringHeapTierHtml = `
          <div data-tier="RingHeap" class="pu-mem-tier pu-mem-tier-ringheap${rhOver ? ' is-overflow' : ''}${activeHwNodes.size && !rhOver ? ' is-tier-dimmed' : ''}" style="height:${rhTierH}px;">
            <div class="pu-mem-axis-row" style="width:${axisColW}px;--tier-accent:#fb923c;">
              <strong>GM · Ring Heap</strong>
              <small>${rhOver ? '⚠ ' : ''}${rhUsedGiB.toFixed(1)} / ${rhBudgetGiB.toFixed(1)}G (${rhPct}%)</small>
              <div class="pu-mem-meter"><i style="width:${Math.min(100, rhPct)}%;background:${rhOver ? '#fd5644' : '#fb923c'};"></i></div>
            </div>
            <div class="pu-mem-ceiling${rhOver ? ' is-overflow' : ''}" style="left:${axisColW + 10}px;top:${rhOver ? 34 : 12}px;">
              <span>${rhOver ? '⚠ 4.0G PTO2_RING_HEAP 溢出' : '4.0G'}</span>
            </div>
            ${rhBlocksHtml}
          </div>`;
        return tierHtml + ringHeapTierHtml;
      })
      .join('');

    const bandObstacles = [...pillarGeom].map(([id,g]) => ({id,x:g.x1,y:g.yTop,width:g.x2-g.x1,height:g.yBot-g.yTop}));
    // 1. Render real Hardware Buffer-to-Buffer dataflow arrows (DDR -> L1 -> L0A/L0B -> L0C -> UB -> DDR)
    const drawnHwKeys = new Set();
    activeHwEdges.forEach((e) => {
      const k = `${e.from}->${e.to}`;
      if (drawnHwKeys.has(k)) return;
      drawnHwKeys.add(k);
      const sg = pillarGeom.get(e.from);
      const tg = pillarGeom.get(e.to);
      if (!sg || !tg) return;
      const goingDown = tg.cy >= sg.cy;
      const sx = Math.min(sg.x2 - 14, Math.max(sg.x1 + 14, tg.cx));
      const sy = goingDown ? sg.yBot : sg.yTop;
      const tx = Math.min(tg.x2 - 14, Math.max(tg.x1 + 14, sx));
      const ty = goingDown ? tg.yTop : tg.yBot;
      const midY = Math.round((sy + ty) / 2);
      // Prefer a clean straight vertical drop when source & target overlap horizontally; never detour around dimmed tiers
      const d = Math.abs(sx - tx) <= 2
        ? `M ${sx} ${sy} V ${ty}`
        : `M ${sx} ${sy} V ${midY} H ${tx} V ${ty}`;
      const isFaultEdge = tg.color === '#fd5644' || sg.color === '#fd5644';
      projBeams += `<path class="pu-proj-halo${isFaultEdge ? ' is-fault' : ''}" d="${d}"></path>`;
      projBeams += `<path class="pu-hw-flow${isFaultEdge ? ' is-fault' : ''}" d="${d}" style="stroke:${tg.color};" marker-end="url(#csa-edge-data)"></path>`;
      projBeams += `<circle class="pu-proj-dot${isFaultEdge ? ' is-fault' : ''}" cx="${sx}" cy="${sy}" r="${isFaultEdge ? '4.2' : '3.2'}" style="fill:${isFaultEdge ? '#fd6d5b' : sg.color};"></circle>`;
    });

    // 1.5 Render cross-tier UB -> GM -> L1 redundant writeback detour path when redundantDma is active
    if (state.sim.redundantDma && redundantGmGeom) {
      const vecBlock = pillarGeom.get('lv.vs3') || pillarGeom.get('lv.vt0');
      const matBlock = pillarGeom.get('lv.m14_0');
      const vecTier = tierYMap.get('Vec');
      const matTier = tierYMap.get('Mat');
      const gmBotY = redundantGmGeom.yBot;
      // Straight vertical UP arrow from Vec · UB (prob_bf16) into DDR / GM (exp_quant_gm)
      const upX = vecBlock
        ? Math.round(Math.min(redundantGmGeom.x1 + 52, Math.max(redundantGmGeom.x1 + 24, vecBlock.cx)))
        : Math.round(redundantGmGeom.x1 + 36);
      const srcY = vecBlock ? vecBlock.yTop : (vecTier ? vecTier.midAbs : gmBotY + 260);
      const upPath = vecBlock && (upX < vecBlock.x1 + 6 || upX > vecBlock.x2 - 6)
        ? `M ${Math.round(vecBlock.cx)} ${srcY} V ${srcY - 14} H ${upX} V ${gmBotY}`
        : `M ${upX} ${srcY} V ${gmBotY}`;
      // Straight vertical DOWN arrow from DDR / GM (exp_quant_gm) into Mat · L1
      const downX = Math.round(redundantGmGeom.x2 - 40);
      const matY = matBlock ? matBlock.yTop : (matTier ? matTier.midAbs : gmBotY + 72);
      const downPath = `M ${downX} ${gmBotY} V ${matY}`;
      projBeams += `<path class="pu-proj-halo is-warn" d="${upPath}"></path>`;
      projBeams += `<path class="pu-dma-detour-edge" d="${upPath}" marker-end="url(#csa-edge-xcore)"></path>`;
      projBeams += `<circle class="pu-proj-dot is-warn" cx="${vecBlock && (upX < vecBlock.x1 + 6 || upX > vecBlock.x2 - 6) ? Math.round(vecBlock.cx) : upX}" cy="${srcY}" r="4.5"></circle>`;
      projBeams += `<path class="pu-proj-halo is-warn" d="${downPath}"></path>`;
      projBeams += `<path class="pu-dma-detour-edge" d="${downPath}" marker-end="url(#csa-edge-xcore)"></path>`;
      projBeams += `<circle class="pu-proj-dot is-warn" cx="${downX}" cy="${matY}" r="4.5"></circle>`;
      const upTagY = Math.round((matY + srcY) * 0.52);
      const downTagY = Math.round((gmBotY + matY) * 0.52);
      projBeams += `<g class="pu-dma-detour-tag" transform="translate(${upX - 88},${upTagY})"><rect x="-78" y="-12" width="156" height="24" rx="5"></rect><text text-anchor="middle" y="4">① MTE3 写回 GM (+32K)</text></g>`;
      projBeams += `<g class="pu-dma-detour-tag" transform="translate(${downX + 88},${downTagY})"><rect x="-78" y="-12" width="156" height="24" rx="5"></rect><text text-anchor="middle" y="4">② MTE2 重载 L1 (+32K)</text></g>`;
    }

    // 2. Render clean cross-boundary beam ONLY when a canonical entry/exit block (DDR / core tile) links to Compute Graph
    if (beamTargets.length) {
      const t = beamTargets[0];
      const np = pos.get(t.nodeId);
      const ns = size.get(t.nodeId);
      if (np && ns) {
        const nx = Math.round(np.x + ns.width / 2);
        const ny = Math.round(np.y + ns.height);
        const midY = Math.round((ny + t.by) / 2);
        const d = avoidObstacles(`M ${nx} ${ny} V ${midY} H ${t.bx} V ${t.by}`,
          [...layout.routingBoxes, ...bandObstacles].filter(r => r.id !== t.nodeId && r.id !== t.pillarId));
        projBeams += `<path class="pu-proj-halo" d="${d}"></path>`;
        projBeams += `<path class="pu-proj-beam" d="${d}"></path>`;
        projBeams += `<circle class="pu-proj-dot" cx="${nx}" cy="${ny}" r="4"></circle>`;
        projBeams += `<circle class="pu-proj-dot" cx="${t.bx}" cy="${t.by}" r="4"></circle>`;
      }
    }

    memBandLayer.innerHTML = `
      <div class="pu-mem-band${activeHwNodes.size ? ' has-mem-focus' : ''}" style="left:${axisX}px;top:${bandY}px;width:${outerW}px;height:${tierOffsetY}px;">
        <div class="pu-mem-band-head">
          <span class="pu-mem-badge${state.sim.redundantDma ? ' is-warn' : ''}">MEMORY &amp; DATAFLOW</span>
          <strong>qk_pv · 存储水位、生命周期与搬运路径</strong>
          <span class="pu-axis-label">单步搬运 ${totalDmaKiB} KiB${state.sim.redundantDma ? `（⚠ 含 UB→GM→L1 冗余 +${totalDmaKiB - optDmaKiB} KiB）` : (state.sim.qHoist ? '（✓ Q 常驻 L1 省 24 KiB · 片上直通）' : '（片上 V2C 直通 · 32B Stride 校验）')}</span>
        </div>
        <div class="pu-lifetime-axis" aria-hidden="true" style="left:${plotLeft - axisX}px;width:${plotW}px">
          ${[0, 2, 4, 6, 8, 9.2].map((row) => `<span style="left:${(row / 9.2) * 100}%">${row}</span>`).join('')}
        </div>
        <div class="pu-mem-tiers">
          ${tiersHtml}
        </div>
      </div>`;

    return {
      bandBounds: { x: axisX, y: bandY, width: outerW, height: tierOffsetY },
      projBeams,
    };
  }

  // ── 6.55 UX-3 Data Movement Topology Band (GM -> L1 -> L0 -> UB -> GM) ──
  const UX3_DMA_TRANSFERS = [
    {
      id: 'dma.q-l1',
      stage: 0,
      from: 'GM (DDR)',
      to: 'L1 (Mat)',
      engine: 'MTE2',
      tensor: 'Q [32, 512] BF16',
      layout: 'ND → NZ',
      bytesKiB: 32,
      nodeId: 'value.q',
      optKind: null,
      detail: '随路 ND→NZ 重排搬入 L1，若开启 Q Hoist 可跨轮次常驻，省去 31× 重复 MTE2。',
    },
    {
      id: 'dma.kv-gather',
      stage: 0,
      from: 'GM (KV Cache)',
      to: 'L1 (Mat)',
      engine: 'MTE2 · Gather',
      tensor: 'KV Blocks [32, 512] BF16',
      layout: 'ND → NZ',
      bytesKiB: 64,
      nodeId: 'value.kv',
      optKind: 'gather-merge',
      optLabel: '可合并小块 Gather (5×4K → 1×20K)',
      detail: '当前分 5 次离散 tile.gather_row 搬入；合并为连续块 Gather 可减少 40% MTE2 发射延迟。',
    },
    {
      id: 'dma.l1-l0ab',
      stage: 1,
      from: 'L1 (Mat)',
      to: 'L0A / L0B',
      engine: 'MTE1',
      tensor: 'Q / Kᵀ Tiles',
      layout: 'NZ (Fracture)',
      bytesKiB: 48,
      nodeId: 'op.qk',
      optKind: null,
      detail: 'L1 到 Cube 输入缓冲双缓冲预取（Stages=2），保持 NZ 分形格式零转换开销。',
    },
    {
      id: 'dma.l0c-ub',
      stage: 2,
      from: 'L0C (Acc)',
      to: 'UB (Vector)',
      engine: 'FIXPIPE · C2V',
      tensor: 'QK scores [32, 128] FP32',
      layout: 'NZ → ND',
      bytesKiB: 32,
      nodeId: 'value.scores',
      optKind: null,
      detail: '通过 Fixpipe + C2V 槽位直推 UB 进行 Online Softmax（row_max / exp / row_sum）。',
    },
    {
      id: 'dma.redundant-gm',
      stage: 2,
      from: 'UB (Vector)',
      to: 'GM → L1 (绕行)',
      engine: 'MTE3 + MTE2',
      tensor: 'exp(score−mᵢ) 中间量化写回',
      layout: 'ND → GM → NZ',
      bytesKiB: 64,
      nodeId: 'op.exp',
      optKind: 'redundant-gm',
      optLabel: '⚠ 冗余 GM 写回 + 重复量化 (+64 KiB)',
      onlyWhenRedundant: true,
      detail: 'Softmax 概率矩阵先 Cast/Quant 写回 GM 再从 GM 读回 L1，造成 +64 KiB/step 冗余搬运与两次量化误差；应改为片上 V2C 直通融合。',
    },
    {
      id: 'dma.ub-l0a-v2c',
      stage: 3,
      from: 'UB (Vector)',
      to: 'L1 / L0A (Cube)',
      engine: 'V2C · MTE3→MTE1',
      tensor: 'P = exp(score−mᵢ) BF16',
      layout: 'ND → NZ',
      bytesKiB: 16,
      nodeId: 'op.pv',
      optKind: null,
      detail: '片上 V2C 槽位交接回传 Cube 参与 P·V 矩阵乘，避免落盘 GM。',
    },
    {
      id: 'dma.out-gm',
      stage: 4,
      from: 'UB / L0C',
      to: 'GM (Out)',
      engine: 'MTE3 · Store',
      tensor: 'Oᵢ [32, 512] BF16',
      layout: 'NZ → ND',
      bytesKiB: 32,
      nodeId: 'value.out',
      optKind: null,
      detail: '最终输出累加块按 32B 行对齐写回全局内存 GM。',
    },
  ];

  function currentDmaTransfers() {
    return UX3_DMA_TRANSFERS.filter((t) => !t.onlyWhenRedundant || state.sim.redundantDma)
      .map((t) => t.id === 'dma.q-l1' && state.sim.qHoist
        ? { ...t, bytesKiB: 8, optLabel: 'Q Hoist 常驻 L1（省 24 KiB/step）' }
        : t);
  }

  // The folded AIV represents both vector cores. Shared links can carry several tensors.
  const dmaPaths = {
    'dma.q-l1': { name: 'Q', path: 'GM → L1', routes: ['gm-l1'] },
    'dma.kv-gather': { name: 'KV', path: 'GM → L1', routes: ['gm-l1'] },
    'dma.l1-l0ab': { name: 'Q / Kᵀ', path: 'L1 → L0A / L0B', buffers: ['L1', 'L0A', 'L0B'] },
    'dma.l0c-ub': { name: 'QK scores', path: 'L0C → UB', routes: ['c2v'] },
    'dma.redundant-gm': { name: 'P19', path: 'UB → GM → L1', routes: ['ub-gm', 'gm-l1'] },
    'dma.ub-l0a-v2c': { name: 'P', path: 'UB → L1 → L0A', routes: ['v2c'], buffers: ['L1', 'L0A'] },
    'dma.out-gm': { name: 'Oᵢ', path: 'UB → GM', routes: ['ub-gm'] },
  };

  // Reuse the same hardware DOM and route observers across pass and selection updates.
  let dmaDiagram;
  function createDmaDiagram() {
    const api = window.PtoMemoryArchitecturePattern;
    const base = api.presets.ascend950b;
    const route = (id) => base.routes.find((r) => r.id === id);
    const preset = {
      ...base, notes: [], details: [],
      // Leave the bottom of the shorter folded rails clear for their labels.
      rails: base.rails.map((rail) => ({ ...rail, grid: { ...rail.grid, rows: 62 } })),
      cores: base.cores.map((core) => core.kind === 'aiv' ? { ...core, title: 'AIV' } : core),
      routes: [
        { ...route('l2-to-aic'), id: 'gm-l1', from: '[data-mem950-node="rail:GM"]', label: 'MTE2' },
        { ...route('aiv2-ub-to-gm'), id: 'ub-gm', label: 'MTE3', tone: 'transport', defaultHidden: false },
        { ...route('aic-to-aiv1'), id: 'c2v', to: route('aiv2-to-aic').from, label: 'C2V' },
        { ...route('aiv2-to-aic'), id: 'v2c', label: 'V2C' },
      ].map((link) => ({ ...link, fontSize: 13 })),
    };
    const mount = document.createElement('div');
    mount.className = 'pu-dma-hardware pto-memory-architecture-canvas';
    const sizer = dmaMap.querySelector('.pto-memory-architecture-sizer');
    sizer.appendChild(mount);
    api.renderArchitecture(mount, preset);
    api.setDetailVisibility(mount, false);
    api.setAivFolded(mount, true);
    const overlay = api.createRouteOverlay(mount, preset);
    api.attachHoverInteractions(mount, preset);
    const zoom = api.createZoomController({ viewport: dmaMap, sizer, canvas: mount, min: 0.1, max: 1.5 });
    dmaMap.addEventListener('dblclick', (event) => {
      if (zoom.getZoom() >= 0.95) fitDmaMap();
      else zoom.zoomAtPoint(1, event.clientX, event.clientY);
    });
    function focus(id) {
      const path = dmaPaths[id];
      if (!path) return api.clearPathFocus(mount);
      api.setPathFocus(mount, preset, {
        routes: path.routes,
        selectors: path.buffers?.map((key) => `#mem950-aic [data-aic-node="buffer:${key}"]`),
      });
    }
    return { mount, overlay, zoom, focus };
  }

  const dmaDock = document.getElementById('puDmaDock');
  const dmaPanel = document.getElementById('puDmaPanel');
  const dmaLedger = dmaPanel.querySelector('.pu-dma-ledger');
  const dmaMap = dmaPanel.querySelector('.pu-dma-map');
  const dmaTotal = document.getElementById('puDmaTotal');
  let dmaSelection;
  let dmaRowsKey;

  function fitDmaMap() {
    if (dmaPanel.hidden || !dmaDiagram || !dmaMap.clientWidth) return;
    const { mount, overlay, zoom } = dmaDiagram;
    const scale = Math.min(dmaMap.clientWidth / mount.offsetWidth, dmaMap.clientHeight / mount.offsetHeight);
    zoom.setZoom(scale);
    zoom.setPan((dmaMap.clientWidth - mount.offsetWidth * scale) / 2, (dmaMap.clientHeight - mount.offsetHeight * scale) / 2);
    overlay.schedule();
  }

  function renderDmaArchitecture() {
    if (dmaPanel.hidden) return;
    if (!window.PtoMemoryArchitecturePattern) {
      dmaMap.textContent = '内存架构组件未加载，请从仓库根目录启动预览。';
      return;
    }
    if (!dmaDiagram) {
      dmaDiagram = createDmaDiagram();
      new ResizeObserver(fitDmaMap).observe(dmaMap);
    }
    const transfers = currentDmaTransfers();
    const selected = transfers.find((t) => t.id === state.selectedDmaEdgeId)
      || transfers.find((t) => t.nodeId === (state.hoverId || state.selectedId))
      || transfers.find((t) => t.onlyWhenRedundant);
    dmaSelection = selected?.id;
    const key = transfers.map((t) => t.id + ':' + t.bytesKiB).join(',');
    if (dmaRowsKey !== key) {
      dmaRowsKey = key;
      dmaTotal.textContent = transfers.reduce((sum, t) => sum + t.bytesKiB, 0) + ' KiB/step';
      dmaLedger.innerHTML = transfers.map((t) => {
        const { name, path } = dmaPaths[t.id];
        const tip = `${t.tensor} · ${t.engine}\n${path} · ${t.layout} · ${t.bytesKiB} KiB/step\n${t.detail}`;
        return `<button type="button" class="pu-dma-row${t.onlyWhenRedundant ? ' is-warn' : ''}"
            data-dma-id="${t.id}" data-dma-node="${escHtml(t.nodeId)}" data-tip="${escHtml(tip)}">
          <strong>${name}</strong><b>${t.onlyWhenRedundant ? '+' : ''}${t.bytesKiB} KiB</b>
          <span>${path}</span>
        </button>`;
      }).join('');
    }
    for (const row of dmaLedger.children) {
      row.setAttribute('aria-pressed', String(row.dataset.dmaId === dmaSelection));
    }
    dmaDiagram.focus(dmaSelection);
  }

  // The dock shows either the architecture or one diagnostic. A null view is closed.
  let dockView = null;
  function toggleDock(view) {
    stopMorphAnim();
    dockView = dockView === view ? null : view;
    if (dockView === 'frontend-cast') morphT = 0;
    render(false);
    if (dockView === 'frontend-cast' && state.sim.castStep !== 'fix') {
      requestAnimationFrame(startMorphAnim);
    }
  }

  function renderDock() {
    const memory = dockView === 'memory';
    const detail = dockView && !memory;
    dmaDock.hidden = !dockView;
    dmaPanel.hidden = !memory;
    castPopoverHost.hidden = !detail;
    if (!detail) {
      castPopoverHost.replaceChildren();
      delete castPopoverHost.dataset.view;
    }
    if (memory) renderDmaArchitecture();
    if (detail) {
      const previous = castPopoverHost.dataset.view;
      const repaired = !getActiveDiagnostic()?.triggered;
      const key = [dockView, repaired, state.sim.castStep, state.sim.stages].join('/');
      if (previous !== key) {
        const sameCase = previous?.split('/')[0] === dockView;
        const transitions = {
          'dsl-serial-loop': transitionSerialPopover,
          'split-rowsum': transitionSplitPopover,
          'dma-redundant-move': transitionDmaPopover,
        };
        if (sameCase && transitions[dockView]) {
          transitions[dockView](repaired);
        } else {
          const renderers = {
            'dsl-serial-loop': renderSerialLoopPopover,
            'frontend-cast': renderCastDataPopover,
            'split-rowsum': renderSplitRowsumPopover,
            'dma-redundant-move': renderDmaRedundantPopover,
            'mem-oom': renderMemOomPopover,
            'sync-deadlock': renderSyncPopover,
            'backend-spill': () => `<section class="pu-cast-data-popover pu-isa-spill-strip${repaired ? ' is-repaired' : ''}" aria-label="P51 寄存器溢出详情">${renderSpillPanel(true)}</section>`,
          };
          castPopoverHost.innerHTML = renderers[dockView](repaired);
        }
        castPopoverHost.dataset.view = key;
      }
    }
    for (const button of diagListEl.querySelectorAll('[data-diag-memory], [data-diag-popover]')) {
      const view = button.dataset.diagPopover || 'memory';
      button.setAttribute('aria-pressed', String(view === dockView));
    }
  }

  document.getElementById('puDmaClose').addEventListener('click', () => toggleDock('memory'));
  new ResizeObserver(() => {
    stageEl.style.setProperty('--dma-panel-height', dmaDock.offsetHeight + 'px');
  }).observe(dmaDock);
  for (const type of ['pointerover', 'focusin']) {
    dmaLedger.addEventListener(type, (event) => {
      dmaDiagram?.focus(event.target.closest('[data-dma-id]')?.dataset.dmaId || dmaSelection);
    });
  }
  for (const type of ['pointerleave', 'focusout']) {
    dmaLedger.addEventListener(type, () => dmaDiagram?.focus(dmaSelection));
  }
  dmaLedger.addEventListener('click', (event) => {
    const row = event.target.closest('[data-dma-id]');
    if (!row) return;
    selectObject(row.dataset.dmaNode, null, null, row.dataset.dmaId);
    render(false);
  });

  function renderDataMovementBand(domain, layout, focusId) {
    if (!state.showDmaBand) {
      memBandLayer.innerHTML = '';
      return { bandBounds: null, projBeams: '' };
    }
    const { pos, size, totalBounds } = layout;
    const scopePos = pos.get('scope.qk-pv');
    const scopeSize = size.get('scope.qk-pv');
    const axisX = Math.min(40, totalBounds.x);
    const frameX = scopePos ? scopePos.x : Math.max(220, axisX + 180);
    const frameRight = scopePos && scopeSize ? scopePos.x + scopeSize.width : Math.max(frameX + 1060, totalBounds.x + totalBounds.width);
    const outerW = frameRight - axisX;
    const bandY = totalBounds.y + totalBounds.height + Math.round(24 - 12 * (layout.compact || 0));

    const transfers = UX3_DMA_TRANSFERS
      .filter((t) => !t.onlyWhenRedundant || state.sim.redundantDma)
      .map((t) => (t.id === 'dma.q-l1' && state.sim.qHoist
        ? { ...t, bytesKiB: 8, optKind: null, optLabel: '✓ Q Hoist 常驻 L1（省 24 KiB/step）' }
        : t));
    const totalKiB = transfers.reduce((sum, t) => sum + t.bytesKiB, 0);
    const optKiB = UX3_DMA_TRANSFERS
      .filter((t) => !t.onlyWhenRedundant)
      .reduce((sum, t) => sum + (t.id === 'dma.q-l1' && state.sim.qHoist ? 8 : t.bytesKiB), 0);
    const stages = [
      { idx: 0, title: 'GM → L1', sub: 'MTE2 · 随路 ND→NZ' },
      { idx: 1, title: 'L1 → L0A/B', sub: 'MTE1 · 分形预取' },
      { idx: 2, title: 'L0C → UB', sub: 'FIXPIPE · 跨核交接' },
      { idx: 3, title: 'UB → Cube', sub: 'V2C · 片上回传' },
      { idx: 4, title: 'UB → GM', sub: 'MTE3 · 写回输出' },
    ];

    let projBeams = '';
    ['value.q', 'op.qk', 'op.exp', 'op.pv'].forEach((anchorId) => {
      if (!pos.has(anchorId)) return;
      const np = pos.get(anchorId);
      const ns = size.get(anchorId);
      const nx = Math.round(np.x + ns.width / 2);
      const ny = Math.round(np.y + ns.height);
      const bridge = avoidObstacles(`M ${nx} ${ny} V ${bandY}`, layout.routingBoxes.filter((r) => r.id !== anchorId));
      projBeams += `<path class="pu-mem-bridge" d="${bridge}" marker-end="url(#csa-edge-memoryBinding)"></path>`;
    });

    const colsHtml = stages.map((st) => {
      const items = transfers.filter((t) => t.stage === st.idx);
      const cardsHtml = items.map((t) => {
        const isSel = state.selectedDmaEdgeId ? state.selectedDmaEdgeId === t.id : t.nodeId === focusId;
        const isWarn = t.optKind === 'redundant-gm';
        const isHint = t.optKind === 'gather-merge';
        const cls = [
          'pu-dma-card',
          isSel ? 'is-active' : '',
          isWarn ? 'is-warn' : '',
          isHint ? 'is-hint' : '',
        ].filter(Boolean).join(' ');
        return `
          <button type="button" class="${cls}" data-dma-id="${escHtml(t.id)}" data-dma-node="${escHtml(t.nodeId)}"
                  data-tip="${escHtml(`${t.from} → ${t.to} (${t.engine})\nLayout: ${t.layout} · 搬运量: ${t.bytesKiB} KiB/step\n${t.detail}`)}">
            <div class="pu-dma-card-top">
              <span class="pu-dma-engine">${escHtml(t.engine)}</span>
              <span class="pu-dma-bytes">${t.bytesKiB} KiB</span>
            </div>
            <div class="pu-dma-tensor">${escHtml(t.tensor)}</div>
            <div class="pu-dma-route">
              <span>${escHtml(t.from)} → ${escHtml(t.to)}</span>
              <span class="pu-dma-layout">${escHtml(t.layout)}</span>
            </div>
            ${t.optLabel ? `<div class="pu-dma-opt ${isWarn ? 'is-warn' : 'is-hint'}">${escHtml(t.optLabel)}</div>` : ''}
          </button>`;
      }).join('');
      return `
        <div class="pu-dma-col">
          <div class="pu-dma-col-head">
            <strong>${escHtml(st.title)}</strong>
            <small>${escHtml(st.sub)}</small>
          </div>
          <div class="pu-dma-col-body">${cardsHtml}</div>
        </div>`;
    }).join('<div class="pu-dma-arrow" aria-hidden="true">→</div>');

    const bandH = state.sim.redundantDma ? 286 : 238;
    memBandLayer.innerHTML = `
      <div class="pu-mem-band pu-dma-band" style="left:${axisX}px;top:${bandY}px;width:${outerW}px;height:${bandH}px;">
        <div class="pu-mem-band-head">
          <span class="pu-mem-badge is-dma">DATA MOVEMENT TOPOLOGY</span>
          <strong>GM → L1 → L0 → UB 搬运路径与 Layout 形态</strong>
          <span class="pu-axis-label">单步搬运总量：${totalKiB} KiB${state.sim.redundantDma ? `（⚠ 含冗余 +${totalKiB - optKiB} KiB，优化后 ${optKiB} KiB）` : '（片上直通 · 零冗余写回）'}</span>
        </div>
        <div class="pu-dma-flow">
          ${colsHtml}
        </div>
      </div>`;

    return {
      bandBounds: { x: axisX, y: bandY, width: outerW, height: bandH },
      projBeams,
    };
  }

  // ── 6.6 Fused Cross-Core Pipeline Band (Mutually exclusive with Memory Watermark, same .scope-glyph language) ──
  function renderCrossCorePipelineBand(domain, layout, focusId) {
    if (!state.showDpBand) return { bandBounds: null, projBeams: '' };

    const { pos, size, totalBounds } = layout;
    const pIdx = state.passIndex;
    const { headTileM, pipeSlots, skew, dualAiv, dpFault } = state.sim;
    const effectiveSlots = dpFault === 'slot_backpressure' ? 1 : pipeSlots;
    const isDeadlock = dpFault === 'v2c_deadlock';
    const isSplit = pIdx >= 23;
    const isSkewed = isSplit && pIdx >= 28 && skew && effectiveSlots >= 2 && !isDeadlock;
    const slotBlocked = isSplit && pIdx >= 28 && skew && effectiveSlots < 2;
    const loopIters = Math.max(1, Math.round(64 / headTileM));
    const totalBeats = !isSplit ? 6 : loopIters === 1 ? 3 : isSkewed ? 4 : 6;

    const scopePos = pos.get('scope.qk-pv');
    const scopeSize = size.get('scope.qk-pv');
    const axisX = Math.min(40, totalBounds.x);
    const frameX = scopePos ? scopePos.x : Math.max(220, axisX + 180);
    const frameRight = scopePos && scopeSize ? scopePos.x + scopeSize.width : Math.max(frameX + 1060, totalBounds.x + totalBounds.width);
    const outerW = frameRight - axisX;
    const axisColW = Math.max(160, frameX - axisX);
    const plotLeft = frameX + 14;
    const plotRight = frameRight - 14;
    const plotW = Math.max(400, plotRight - plotLeft);
    const bandY = totalBounds.y + totalBounds.height + Math.round(24 - 12 * (layout.compact || 0));

    const beatSpan = Math.max(1, totalBeats - 0.36);
    const beatW = Math.min(300, plotW / beatSpan);
    const beatToX = (b) => Math.round(plotLeft + b * beatW);
    const workDur = 0.52;
    const slotOffset = 0.57;
    const slotDur = 0.38;
    const compactWork = Math.round(workDur * beatW) < 126;
    const compactSlot = Math.round(slotDur * beatW) < 104;

    // Build real #0 / #1 iteration schedule across AIC / GM Pipe / AIV
    // Discrete logical beats: compute occupies [b, b + 0.52], cross-core handoff occupies [b + 0.57, b + 0.95]
    // so compute bars and GM pipe transfers never overlap horizontally.
    const aicItems = [
      { id: 'dp.qk0', iter: 0, slotIdx: 0, label: 'QKᵀ #0', meta: 'Cube · S0', b0: 0, dur: workDur, linkedNode: 'op.qk', cls: 'is-aic' },
      { id: 'dp.pv0', iter: 0, slotIdx: 0, label: 'PV #0', meta: 'Cube · S0', b0: 2, dur: workDur, linkedNode: 'op.pv', cls: 'is-aic' },
    ];
    const pipeItems = isSplit
      ? [
          { id: 'dp.c2v0', iter: 0, slotIdx: 0, label: 'C2V · S0', meta: 'tpush→tpop', b0: slotOffset, dur: slotDur, linkedNode: 'handoff.c2v-push', cls: 'is-slot' },
          { id: 'dp.v2c0', iter: 0, slotIdx: 0, label: isDeadlock ? '⚠ V2C · 漏 tfree' : 'V2C · S0', meta: isDeadlock ? '漏 tfree' : 'tpush→tpop', b0: 1 + slotOffset, dur: slotDur, linkedNode: 'handoff.v2c-push', cls: isDeadlock ? 'is-deadlock' : 'is-slot' },
        ]
      : [];
    const aivItems = [
      { id: 'dp.smx0', iter: 0, slotIdx: 0, label: 'Softmax #0', meta: dualAiv && pIdx >= 25 ? 'AIV 0/1' : 'AIV', b0: 1, dur: workDur, linkedNode: 'op.exp', cls: 'is-aiv' },
    ];

    if (loopIters >= 2) {
      const it1Start = isSkewed ? 1 : 3;
      const it1SlotIdx = effectiveSlots >= 2 ? 1 : 0;
      const it1SlotName = `S${it1SlotIdx}`;
      if (slotBlocked) {
        aicItems.push({ id: 'dp.wait0', iter: 1, slotIdx: 0, label: 'WAIT S0', meta: '单槽反压', b0: 1, dur: workDur, linkedNode: 'handoff.c2v-push', cls: 'is-bubble' });
      }
      aicItems.push(
        { id: 'dp.qk1', iter: 1, slotIdx: it1SlotIdx, label: isDeadlock ? 'QKᵀ #1 (HANG)' : 'QKᵀ #1', meta: isDeadlock ? 'Wait tfree' : `Cube · ${it1SlotName}`, b0: it1Start, dur: workDur, linkedNode: 'op.qk', cls: isDeadlock ? 'is-deadlock' : 'is-aic' },
        { id: 'dp.pv1', iter: 1, slotIdx: it1SlotIdx, label: 'PV #1', meta: `Cube · ${it1SlotName}`, b0: it1Start + 2, dur: workDur, linkedNode: 'op.pv', cls: isDeadlock ? 'is-bubble' : 'is-aic' }
      );
      aivItems.push({
        id: 'dp.smx1', iter: 1, slotIdx: it1SlotIdx, label: 'Softmax #1', meta: dualAiv && pIdx >= 25 ? 'AIV 0/1' : 'AIV', b0: it1Start + 1, dur: workDur, linkedNode: 'op.exp', cls: isDeadlock ? 'is-bubble' : 'is-aiv',
      });
      if (isSplit) {
        pipeItems.push(
          { id: 'dp.c2v1', iter: 1, slotIdx: it1SlotIdx, label: `C2V · ${it1SlotName}`, meta: isDeadlock ? '已挂起' : 'tpush→tpop', b0: it1Start + slotOffset, dur: slotDur, linkedNode: 'handoff.c2v-push', cls: isDeadlock ? 'is-bubble' : 'is-slot' },
          { id: 'dp.v2c1', iter: 1, slotIdx: it1SlotIdx, label: `V2C · ${it1SlotName}`, meta: isDeadlock ? '已挂起' : 'tpush→tpop', b0: it1Start + 1 + slotOffset, dur: slotDur, linkedNode: 'handoff.v2c-push', cls: isDeadlock ? 'is-bubble' : 'is-slot' }
        );
      }
    }

    // Slot lifecycle spans inside the GM Pipe Slots lane (shows physical slot occupancy from C2V tpush to PV tpop/tfree)
    const slotSpans = [];
    if (isSplit) {
      slotSpans.push({ slotIdx: 0, label: 'S0 占用 · #0', b0: slotOffset, b1: 2.0, iter: 0 });
      if (loopIters >= 2) {
        const it1Start = isSkewed ? 1 : 3;
        const it1SlotIdx = effectiveSlots >= 2 ? 1 : 0;
        slotSpans.push({
          slotIdx: it1SlotIdx,
          label: `S${it1SlotIdx} ${effectiveSlots >= 2 ? '占用' : '复用'} · #1`,
          b0: it1Start + slotOffset,
          b1: it1Start + 2.0,
          iter: 1,
        });
      }
    }

    const lanes = [
      { id: 'AIC', name: 'AIC · Cube', sub: isSkewed ? '斜切 · 6 → 4 拍' : (slotBlocked ? '⚠ 单槽反压' : '6 拍串行'), accent: 'var(--core-aic)', h: 62, singleRow: true, items: aicItems },
      { id: 'PIPE', name: 'GM Pipe Slots', sub: isSplit ? `${effectiveSlots} 槽 · 占用生命周期` : '未拆核 (P23 注入)', accent: '#f2c45f', h: isSplit && effectiveSlots >= 2 && loopIters >= 2 ? 96 : 62, singleRow: false, items: pipeItems, slotSpans },
      { id: 'AIV', name: 'AIV · Vector', sub: dualAiv && pIdx >= 25 ? '1 AIC : 2 AIV' : '1 AIC : 1 AIV', accent: 'var(--core-aiv)', h: 62, singleRow: true, items: aivItems },
    ];

    const headH = 40;
    const beatBarH = 30;
    let offsetY = headH + beatBarH;
    let lanesRelY = 0;
    const dpGeom = new Map(); // id -> { isSlot, slotIdx, x1, x2, cx, yTop, yBot, cy, iter, linkedNode }

    const beatTicksHtml = Array.from({ length: totalBeats }, (_, i) => {
      const bx = beatToX(i) - axisX;
      const tickW = i === totalBeats - 1 ? Math.round(workDur * beatW) : Math.round(beatW);
      return `<div class="pu-dp-beat-tick" style="left:${bx}px;width:${tickW}px;">Beat ${i + 1}${i + 1 === totalBeats ? ' · Done' : ''}</div>`;
    }).join('');

    const lanesHtml = lanes
      .map((ln) => {
        const laneTopRel = lanesRelY;
        const rowEnds = [];
        const isPipeLane = ln.id === 'PIPE';
        const pillH = PIPELINE_EVENT_HEIGHT;
        const rowStep = 44;
        const padTop = 12;

        const pillsHtml = ln.items
          .map((it) => {
            const x1 = beatToX(it.b0);
            const w = Math.max(isPipeLane ? 66 : 86, Math.round(it.dur * beatW));
            const relLeft = x1 - axisX;
            let row = isPipeLane ? it.slotIdx : 0;
            if (!ln.singleRow && !isPipeLane) {
              while (rowEnds[row] !== undefined && rowEnds[row] > relLeft - 6) row++;
            } else if (ln.singleRow) {
              while (rowEnds[row] !== undefined && rowEnds[row] > relLeft - 4) row++;
            }
            rowEnds[row] = Math.max(rowEnds[row] || 0, relLeft + w);
            const relTop = padTop + row * rowStep;
            const isSlot = isPipeLane;
            const isReturn = isSlot && it.linkedNode.startsWith('handoff.v2c');
            const slot = `S${it.slotIdx}`;
            dpGeom.set(it.id, {
              isSlot,
              slotIdx: it.slotIdx,
              x1: relLeft,
              x2: relLeft + w,
              cx: Math.round(relLeft + w / 2),
              yTop: laneTopRel + relTop,
              yBot: laneTopRel + relTop + pillH,
              cy: Math.round(laneTopRel + relTop + pillH / 2),
              iter: it.iter,
              linkedNode: it.linkedNode,
            });

            const isDirect = Boolean(
              (state.hoverDpBlockId && state.hoverDpBlockId === it.id) ||
              (!state.hoverDpBlockId && focusId && focusId === it.linkedNode)
            );
            const isDeadlockFocus = isDeadlock && it.cls === 'is-deadlock';
            const isDimmed = isDeadlock
              ? !isDeadlockFocus
              : Boolean((focusId || state.hoverDpBlockId) && !isDirect);

            const isSelected = state.selectedId === it.linkedNode && (!state.selectedDpBlockId || state.selectedDpBlockId === it.id);
            const isCompact = isSlot ? compactSlot : compactWork;
            const cls = [
              'pu-schedule-event',
              isSlot ? 'is-transfer' : 'is-work',
              `is-slot-${it.slotIdx}`,
              isCompact ? 'is-compact' : '',
              it.cls,
              isDirect ? 'is-active' : '',
              isSelected ? 'is-selected' : '',
              isDimmed ? 'is-dimmed' : '',
            ].filter(Boolean).join(' ');
            const isCompute = it.linkedNode.startsWith('op.');
            const direction = isReturn ? 'V2C' : 'C2V';
            const label = isSlot ? direction : it.label.replace(/ #\d+/, '');
            const meta = it.cls === 'is-deadlock' && isSlot ? '漏 tfree' : it.meta;
            const caption = isSlot ? `${direction} · ${slot} · #${it.iter} · ${meta}` : `${it.label} · ${meta}`;
            return `<div class="${cls}" data-dp-node="${escHtml(it.linkedNode)}" data-dp-block-id="${it.id}"
                     role="button" tabindex="0" aria-pressed="${isSelected}" aria-label="${escHtml(caption)}" data-tip="${escHtml(caption)}"
                     style="left:${relLeft}px;top:${relTop}px;width:${w}px;height:${pillH}px;">
              <div class="pu-event-face${isCompute ? ' op-glyph pu-schedule-op' : ''}">
                ${isCompute ? `<span class="op-mark">${opIcon(it.linkedNode)}</span>` : ''}
                ${isSlot ? `<span class="pu-slot-stamp is-slot-${it.slotIdx}">${slot}</span>` : ''}
                <strong>${isSlot ? (isReturn ? '↑ ' : '↓ ') : ''}${escHtml(label)}</strong>
                ${isCompact ? '' : `<small>${escHtml(meta)}</small>`}
                ${!isSlot ? `<span class="pu-event-slot-badge is-slot-${it.slotIdx}">${slot}</span>` : ''}
                <span class="pu-event-iteration">#${it.iter}</span>
              </div>
              <i aria-hidden="true" class="pu-event-port port-in is-slot-${it.slotIdx}"></i>
              <i aria-hidden="true" class="pu-event-port port-out is-slot-${it.slotIdx}"></i>
            </div>`;
          })
          .join('');

        const spansHtml = (ln.slotSpans || [])
          .map((sp) => {
            const left = beatToX(sp.b0) - axisX - 4;
            const right = beatToX(sp.b1) - axisX + 4;
            const top = padTop + sp.slotIdx * rowStep - 4;
            const h = pillH + 8;
            return `<div class="pu-dp-slot-span is-slot-${sp.slotIdx}" style="left:${left}px;top:${top}px;width:${Math.max(40, right - left)}px;height:${h}px;" aria-hidden="true"><span>${escHtml(sp.label)}</span></div>`;
          })
          .join('');

        const rowCount = Math.max(1, isPipeLane ? (isSplit && effectiveSlots >= 2 && loopIters >= 2 ? 2 : 1) : rowEnds.length);
        const laneHeight = Math.max(ln.h, padTop + rowCount * rowStep + 4);
        lanesRelY += laneHeight;
        offsetY += laneHeight;
        return `
          <div class="pu-dp-lane" style="height:${laneHeight}px;--tier-accent:${ln.accent};">
            <div class="pu-mem-axis-row" style="width:${axisColW}px;">
              <strong>${escHtml(ln.name)}</strong>
              <small>${escHtml(ln.sub)}</small>
            </div>
            ${spansHtml}
            ${pillsHtml}
          </div>`;
      })
      .join('');

    // Build internal cross-core handoff arrows inside the swimlanes:
    // - kind: 'raw' (solid)  = data-ready sync (tpush -> tpop)
    // - kind: 'war' (dashed) = buffer slot release / reuse sync (tfree)
    // - kind: 'err' (red dashed) = missing tfree deadlock
    const it1SlotIdx = effectiveSlots >= 2 ? 1 : 0;
    const dpLinks = isSplit
      ? [
          { from: 'dp.qk0', to: 'dp.c2v0', iter: 0, slotIdx: 0, kind: 'raw' },
          { from: 'dp.c2v0', to: 'dp.smx0', iter: 0, slotIdx: 0, kind: 'raw' },
          { from: 'dp.smx0', to: 'dp.v2c0', iter: 0, slotIdx: 0, kind: 'raw' },
          { from: 'dp.v2c0', to: 'dp.pv0', iter: 0, slotIdx: 0, kind: 'raw' },
          ...(loopIters >= 2
            ? [
                { from: 'dp.qk1', to: 'dp.c2v1', iter: 1, slotIdx: it1SlotIdx, kind: 'raw' },
                { from: 'dp.c2v1', to: 'dp.smx1', iter: 1, slotIdx: it1SlotIdx, kind: 'raw' },
                { from: 'dp.smx1', to: 'dp.v2c1', iter: 1, slotIdx: it1SlotIdx, kind: 'raw' },
                { from: 'dp.v2c1', to: 'dp.pv1', iter: 1, slotIdx: it1SlotIdx, kind: 'raw' },
              ]
            : []),
          ...(slotBlocked ? [{ from: 'dp.pv0', to: 'dp.qk1', iter: 1, slotIdx: 0, kind: 'war' }] : []),
          ...(isDeadlock ? [{ from: 'dp.v2c0', to: 'dp.qk1', iter: 1, slotIdx: 0, kind: 'err', err: true }] : []),
        ]
      : [
          { from: 'dp.qk0', to: 'dp.smx0', iter: 0, slotIdx: 0, kind: 'raw' },
          { from: 'dp.smx0', to: 'dp.pv0', iter: 0, slotIdx: 0, kind: 'raw' },
          ...(loopIters >= 2
            ? [
                { from: 'dp.qk1', to: 'dp.smx1', iter: 1, slotIdx: it1SlotIdx, kind: 'raw' },
                { from: 'dp.smx1', to: 'dp.pv1', iter: 1, slotIdx: it1SlotIdx, kind: 'raw' },
              ]
            : []),
        ];

    const activeIter = state.hoverDpBlockId ? dpGeom.get(state.hoverDpBlockId)?.iter : null;
    const dpEdgesSvg = `
      <svg class="pu-dp-svg" aria-hidden="true">
        <defs>
          <marker id="pu-dp-arr0" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 3 1 L 8 5 L 3 9" fill="none" stroke="#9aa7b8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>
          </marker>
          <marker id="pu-dp-arr1" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 3 1 L 8 5 L 3 9" fill="none" stroke="#f2c45f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>
          </marker>
          <marker id="pu-dp-arr-war" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 3 1 L 8 5 L 3 9" fill="none" stroke="#7dd3fc" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>
          </marker>
          <marker id="pu-dp-arr-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
            <path d="M 3 1 L 8 5 L 3 9" fill="none" stroke="#fd5644" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>
          </marker>
        </defs>
        ${dpLinks
          .map((lk) => {
            const sg = dpGeom.get(lk.from);
            const tg = dpGeom.get(lk.to);
            if (!sg || !tg) return '';
            // Strict causal port semantics: always exit from producer's right edge (tpush/done)
            // and enter consumer's left edge (tpop/wait).
            const sx = sg.x2;
            const sy = sg.cy;
            const tx = tg.x1;
            const ty = tg.cy;
            let d;
            if (lk.err && tx - sx > beatW * 0.7) {
              // Route deadlock edge cleanly beneath AIC row before turning up into QK1 left port
              const laneGapY = Math.round((sg.yTop + tg.yBot) / 2);
              const preX = tx - 14;
              d = `M ${sx} ${sy} H ${sx + 10} V ${laneGapY} H ${preX} V ${ty} H ${tx}`;
            } else if (Math.abs(sy - ty) <= 2) {
              d = `M ${sx} ${sy} H ${tx}`;
            } else {
              const midX = Math.round((sx + tx) / 2);
              d = `M ${sx} ${sy} H ${midX} V ${ty} H ${tx}`;
            }
            const isDim = isDeadlock
              ? !lk.err
              : (activeIter !== null && activeIter !== lk.iter) ||
                (activeIter === null && focusId && sg.linkedNode !== focusId && tg.linkedNode !== focusId);
            const cls = [
              'pu-dp-edge',
              lk.err ? 'is-err is-fault-strong' : lk.kind === 'war' ? 'is-war' : lk.slotIdx === 1 ? 'is-slot-1' : 'is-slot-0',
              isDim ? 'is-dimmed' : '',
            ]
              .filter(Boolean)
              .join(' ');
            const marker = lk.err
              ? 'url(#pu-dp-arr-err)'
              : lk.kind === 'war'
                ? 'url(#pu-dp-arr-war)'
                : lk.slotIdx === 1
                  ? 'url(#pu-dp-arr1)'
                  : 'url(#pu-dp-arr0)';
            let errTag = '';
            if (lk.err) {
              const tagX = Math.round((sx + tx) / 2);
              const tagY = Math.round((sg.yTop + tg.yBot) / 2);
              errTag = `<foreignObject x="${tagX - 124}" y="${tagY - 17}" width="248" height="34">
                <div xmlns="http://www.w3.org/1999/xhtml" class="pu-dp-deadlock-tag">
                  <span class="pu-cast-op">${diagnosticIcon('sync')} 漏 tfree_to_aiv</span>
                  <span class="pu-cast-pill-tag">槽位未释放</span>
                </div>
              </foreignObject>`;
            }
            return `<path class="pu-proj-halo${lk.err ? ' is-fault' : ''}" d="${d}" style="stroke-width:${lk.err ? 6.5 : 4};opacity:${isDim ? 0.08 : 0.85};"></path><path class="${cls}" d="${d}" marker-end="${marker}"></path>${errTag}`;
          })
          .join('')}
      </svg>`;

    const qk1Geom = isDeadlock ? dpGeom.get('dp.qk1') : null;
    const stallCurtainHtml = qk1Geom
      ? `<div class="pu-dp-stall-curtain" style="left:${qk1Geom.x2 + 6}px;right:12px;" aria-hidden="true">
           <span>${diagnosticIcon('sync')} P36 · DEADLOCK · 漏 tfree_to_aiv，后续 Beat 永久挂起</span>
         </div>`
      : '';

    memBandLayer.innerHTML = `
      <div class="pu-mem-band pu-dp-band${isDeadlock ? ' is-deadlock-band' : ''}" style="left:${axisX}px;top:${bandY}px;width:${outerW}px;height:${offsetY}px;">
        <div class="pu-mem-band-head">
          <span class="pu-mem-badge${isDeadlock ? ' is-err' : ''}">${isDeadlock ? 'DEADLOCK · V2C 漏 tfree' : 'CROSS-CORE PIPELINE'}</span>
          <span class="pu-axis-label">${isDeadlock ? '跨核死锁现场：V2C 漏发 tfree_to_aiv，S0 未释放导致 QKᵀ #1 永久挂起' : '逻辑节拍（非实测耗时）· 右端 tpush 出，左端 tpop 入'}</span>
          <div class="pu-dp-legend" aria-label="流水与同步图例">
            <span><i class="k-s0"></i>S0 数据就绪</span>
            <span><i class="k-s1"></i>S1 数据就绪</span>
            <span><i class="k-war"></i>tfree 槽位释放</span>
          </div>
        </div>
        <div class="pu-dp-beat-bar">${beatTicksHtml}</div>
        <div class="pu-dp-lanes">
          ${stallCurtainHtml}
          ${lanesHtml}
          ${dpEdgesSvg}
        </div>
      </div>`;

    return {
      bandBounds: { x: axisX, y: bandY, width: outerW, height: offsetY },
      projBeams: '',
    };
  }

  // ── 6.7 Direct Compute Graph Morphing (pass-unified-morph.html: morphs AIC/AIV nodes in place into Beat timeline) ──
  function applyGraphMorphInPlace(domain, layout) {
    if (!IS_MORPH_MODE || !state.showDpBand) return null;

    const { pos, size } = layout;
    const { headTileM, pipeSlots, skew, dualAiv, dpFault } = state.sim;
    const pIdx = state.passIndex;
    const effectiveSlots = dpFault === 'slot_backpressure' ? 1 : pipeSlots;
    const isDeadlock = dpFault === 'v2c_deadlock';
    const isSplit = pIdx >= 23;
    const isSkewed = isSplit && pIdx >= 28 && skew && effectiveSlots >= 2 && !isDeadlock;
    const slotBlocked = isSplit && pIdx >= 28 && skew && effectiveSlots < 2;
    const loopIters = Math.max(1, Math.round(64 / headTileM));
    const totalBeats = !isSplit ? 6 : loopIters === 1 ? 3 : isSkewed ? 4 : 6;

    const baseX = 120;
    const beatW = 228;
    const aicY0 = 152;
    const aicY1 = 204;
    const pipeY0 = 280;
    const pipeY1 = 322;
    const aivY0 = 420;
    const aivY1 = 472;
    const pillH = 40;
    const pipeH = 34;
    const beatPillW = beatW - 22;
    const pipePillW = Math.round(beatW * 0.84);
    const bx = (b) => Math.round(baseX + b * beatW);

    // Strongly-related core pipeline actors that stay visible and morph in place
    const keepIds = new Set([
      'scope.qk-pv',
      'kernel.aic',
      'kernel.aiv',
      'op.qk',
      'op.exp',
      'op.pv',
      'handoff.c2v-push',
      'handoff.v2c-push',
    ]);

    const morphMetaMap = new Map();
    const setMorphedRect = (id, x, y, w, h, meta) => {
      if (!pos.has(id)) return;
      pos.set(id, { x: Math.round(x), y: Math.round(y) });
      size.set(id, { width: Math.round(w), height: Math.round(h) });
      if (meta) morphMetaMap.set(id, meta);
    };

    // Morph core #0 iteration ops & handoffs directly into Beat 1..3 pipeline pills
    setMorphedRect('op.qk', bx(0) + 11, aicY0, beatPillW, pillH, {
      cls: 'is-aic',
      label: 'QKᵀ #0',
      meta: 'Cube · S0',
    });
    setMorphedRect('op.exp', bx(1) + 11, aivY0, beatPillW, pillH, {
      cls: 'is-aiv',
      label: 'Softmax #0',
      meta: dualAiv && pIdx >= 25 ? 'AIV 0/1' : 'AIV',
    });
    setMorphedRect('op.pv', bx(2) + 11, aicY0, beatPillW, pillH, {
      cls: 'is-aic',
      label: 'PV #0',
      meta: 'Cube · S0',
    });
    setMorphedRect('handoff.c2v-push', bx(0.54), pipeY0, pipePillW, pipeH, {
      cls: 'is-slot',
      label: 'C2V · S0',
      meta: 'tpush→tpop',
    });
    setMorphedRect('handoff.v2c-push', bx(1.54), pipeY0, pipePillW, pipeH, {
      cls: isDeadlock ? 'is-deadlock' : 'is-slot',
      label: isDeadlock ? '⚠ V2C 漏 tfree' : 'V2C · S0',
      meta: isDeadlock ? 'DEADLOCK' : 'tpush→tfree',
    });

    // Morph AIC / AIV / Scope containers into clean 6-beat swimlane frames
    const fieldW = beatW * 6 + 24;
    if (pos.has('kernel.aic')) {
      setMorphedRect('kernel.aic', baseX - 12, aicY0 - 48, fieldW, 154, {
        laneTitle: 'AIC · Cube',
        laneSub: isSkewed ? '斜切 · 6 → 4 拍' : slotBlocked ? '⚠ 单槽反压' : `${totalBeats} 拍`,
      });
    }
    if (pos.has('kernel.aiv')) {
      setMorphedRect('kernel.aiv', baseX - 12, aivY0 - 48, fieldW, 154, {
        laneTitle: 'AIV · Vector',
        laneSub: dualAiv && pIdx >= 25 ? '1 AIC : 2 AIV' : '1 AIC : 1 AIV',
      });
    }
    if (pos.has('scope.qk-pv')) {
      setMorphedRect('scope.qk-pv', baseX - 30, 32, fieldW + 36, 514, {
        isScope: true,
      });
    }

    // Compute semantic collapse targets for non-strongly-related nodes so they animate away cleanly
    const collapseInto = (targetId) => {
      const tp = pos.get(targetId);
      const ts = size.get(targetId);
      if (!tp || !ts) return null;
      return {
        x: Math.round(tp.x + ts.width * 0.25),
        y: Math.round(tp.y + ts.height * 0.12),
      };
    };

    const aivCollapseIds = new Set([
      'op.rowmax', 'op.rowsum',
      'value.scores', 'value.max', 'value.prob', 'value.sum',
    ]);
    const morphHidden = new Map();
    domain.nodes.forEach((n) => {
      if (keepIds.has(n.id)) return;
      const curP = pos.get(n.id);
      const curS = size.get(n.id);
      if (!curP || !curS) return;
      let target = { x: curP.x, y: curP.y };
      if (aivCollapseIds.has(n.id)) {
        target = collapseInto('op.exp') || target;
      } else if (n.id === 'handoff.c2v-pop') {
        target = collapseInto('handoff.c2v-push') || target;
      } else if (n.id === 'handoff.v2c-pop') {
        target = collapseInto('handoff.v2c-push') || target;
      } else if (n.id === 'value.kv' || n.id === 'value.q' || n.id.startsWith('gather.') || n.id === 'value.kv-cache' || n.id === 'value.qk-indices') {
        target = collapseInto('op.qk') || target;
      } else if (n.id === 'value.out') {
        target = collapseInto('op.pv') || target;
      }
      morphHidden.set(n.id, { x: target.x, y: target.y, width: curS.width, height: curS.height });
    });

    // Clean cross-core pipeline flow edges connecting only the visible #0 actors
    const morphEdges = [];
    if (isSplit && pos.has('handoff.c2v-push') && pos.has('handoff.v2c-push')) {
      morphEdges.push(
        { id: 'morph.qk-c2v', source: 'op.qk', target: 'handoff.c2v-push', semanticKind: 'control' },
        { id: 'morph.c2v-smx', source: 'handoff.c2v-push', target: 'op.exp', semanticKind: 'control' },
        { id: 'morph.smx-v2c', source: 'op.exp', target: 'handoff.v2c-push', semanticKind: 'control' },
        { id: 'morph.v2c-pv', source: 'handoff.v2c-push', target: 'op.pv', semanticKind: 'control' }
      );
    } else if (pos.has('op.qk') && pos.has('op.exp') && pos.has('op.pv')) {
      morphEdges.push(
        { id: 'morph.qk-smx', source: 'op.qk', target: 'op.exp', semanticKind: 'data' },
        { id: 'morph.smx-pv', source: 'op.exp', target: 'op.pv', semanticKind: 'data' }
      );
    }

    // Build #1 Iteration cloned morph nodes (with #0 origin rects so they sprout out smoothly!)
    const it1Start = isSkewed ? 1 : 3;
    const ghosts = [];
    const originOf = (id, fallbackX, fallbackY) => {
      const p = pos.get(id);
      const s = size.get(id);
      return p && s ? { x: p.x, y: p.y, w: s.width } : { x: fallbackX, y: fallbackY, w: beatPillW };
    };
    if (loopIters >= 2) {
      if (slotBlocked) {
        const orig = originOf('handoff.c2v-push', bx(0.6), pipeY0);
        ghosts.push({
          id: 'ghost.wait0',
          x: bx(1) + 11, y: aicY1, w: beatPillW, h: pillH,
          originX: orig.x, originY: orig.y, originW: orig.w,
          cls: 'pu-dp-op-pill is-bubble',
          iterTag: '⚠', iterCls: 'is-err', label: 'WAIT S0 · 单槽反压', meta: 'slot=1', linked: 'handoff.c2v-push',
        });
      }
      const qkOrig = originOf('op.qk', bx(0) + 11, aicY0);
      const expOrig = originOf('op.exp', bx(1) + 11, aivY0);
      const pvOrig = originOf('op.pv', bx(2) + 11, aicY0);
      ghosts.push(
        {
          id: 'ghost.qk1',
          x: bx(it1Start) + 11, y: aicY1, w: beatPillW, h: pillH,
          originX: qkOrig.x, originY: qkOrig.y, originW: qkOrig.w,
          cls: isDeadlock ? 'pu-dp-op-pill is-deadlock' : 'pu-dp-op-pill is-aic',
          iterTag: '#1', iterCls: isDeadlock ? 'is-err' : 'is-it1',
          label: isDeadlock ? 'QKᵀ #1 (HANG)' : 'QKᵀ #1',
          meta: isDeadlock ? 'Wait tfree' : (effectiveSlots >= 2 ? 'Cube · S1' : 'Cube · S0'),
          linked: 'op.qk',
        },
        {
          id: 'ghost.smx1',
          x: bx(it1Start + 1) + 11, y: aivY1, w: beatPillW, h: pillH,
          originX: expOrig.x, originY: expOrig.y, originW: expOrig.w,
          cls: isDeadlock ? 'pu-dp-op-pill is-bubble' : 'pu-dp-op-pill is-aiv',
          iterTag: '#1', iterCls: 'is-it1',
          label: 'Softmax #1',
          meta: dualAiv && pIdx >= 25 ? 'AIV 0/1' : 'AIV',
          linked: 'op.exp',
        },
        {
          id: 'ghost.pv1',
          x: bx(it1Start + 2) + 11, y: aicY1, w: beatPillW, h: pillH,
          originX: pvOrig.x, originY: pvOrig.y, originW: pvOrig.w,
          cls: isDeadlock ? 'pu-dp-op-pill is-bubble' : 'pu-dp-op-pill is-aic',
          iterTag: '#1', iterCls: 'is-it1',
          label: 'PV #1',
          meta: effectiveSlots >= 2 ? 'Cube · S1' : 'Cube · S0',
          linked: 'op.pv',
        }
      );
      if (isSplit) {
        const c2vOrig = originOf('handoff.c2v-push', bx(0.6), pipeY0);
        const v2cOrig = originOf('handoff.v2c-push', bx(1.6), pipeY0);
        ghosts.push(
          {
            id: 'ghost.c2v1',
            x: bx(it1Start + 0.64), y: pipeY1, w: pipePillW, h: pipeH,
            originX: c2vOrig.x, originY: c2vOrig.y, originW: c2vOrig.w,
            cls: isDeadlock ? 'pu-dp-op-pill is-bubble' : 'pu-dp-op-pill is-slot',
            iterTag: '#1', iterCls: 'is-it1',
            label: `C2V · S${effectiveSlots >= 2 ? 1 : 0}`,
            meta: effectiveSlots >= 2 ? 'Pong' : 'Reuse S0',
            linked: 'handoff.c2v-push',
          },
          {
            id: 'ghost.v2c1',
            x: bx(it1Start + 1.64), y: pipeY1, w: pipePillW, h: pipeH,
            originX: v2cOrig.x, originY: v2cOrig.y, originW: v2cOrig.w,
            cls: isDeadlock ? 'pu-dp-op-pill is-deadlock' : 'pu-dp-op-pill is-slot',
            iterTag: isDeadlock ? '⚠' : '#1', iterCls: isDeadlock ? 'is-err' : 'is-it1',
            label: isDeadlock ? 'V2C · DEADLOCK' : `V2C · S${effectiveSlots >= 2 ? 1 : 0}`,
            meta: isDeadlock ? 'Blocked' : (effectiveSlots >= 2 ? 'Pong' : 'Reuse S0'),
            linked: 'handoff.v2c-push',
          }
        );
      }
    }

    const colsHtml = Array.from({ length: 6 }, (_, i) =>
      `<div class="pu-morph-col${i + 1 === totalBeats ? ' is-done' : ''}" style="left:${i * beatW}px;width:${beatW}px;">Beat ${i + 1}${i + 1 === totalBeats ? ' · Done' : ''}</div>`
    ).join('');

    const statusBadge = isDeadlock
      ? '<em class="is-err">⚠ V2C 跨核死锁</em>'
      : slotBlocked
        ? '<em class="is-err">⚠ 单槽反压 · 6 拍</em>'
        : isSkewed
          ? '<em class="is-ok">✓ 斜切 · 6 → 4 拍</em>'
          : `<em>串行态 · ${totalBeats} 拍</em>`;

    const hiddenCount = morphHidden.size;
    const hiddenPill = hiddenCount > 0 ? `<span class="pu-morph-folded-pill">已折叠 ${hiddenCount} 个非核心节点</span>` : '';

    layout.totalBounds = {
      x: baseX - 36,
      y: 26,
      width: fieldW + 48,
      height: 530,
    };

    return {
      keepIds,
      morphMetaMap,
      morphHidden,
      morphEdges,
      gridRect: { x: baseX, y: 72, width: beatW * 6, height: 474 },
      pipeBandTop: 196,
      pipeBandH: 98,
      gridInnerHtml: `
        <div class="pu-morph-banner">${statusBadge}${hiddenPill}</div>
        <div class="pu-morph-pipe-band" style="top:196px;height:98px;"><span>GM PIPE · ${effectiveSlots} SLOTS</span></div>
        ${colsHtml}
      `,
      ghosts,
    };
  }

  let lastDomain = null;
  let lastLayout = null;
  let prevMorphActive = false;
  let morphAnimTimer = null;
  let edgesFadeTimer = null;
  let morphExitTimer = null;
  let cameraGlideTimer = null;

  function reconcileNodesLayer(domain, layout, focusId, neighbors, morphData) {
    // The canvas uses sibling DOM nodes. Count enclosing regions after each pass layout.
    const regions = new Map();
    for (const { id, renderKind } of domain.nodes) {
      if (!['scope', 'kernel', 'loop'].includes(renderKind) || morphData?.morphHidden?.has(id)) continue;
      const pos = layout.pos.get(id);
      const size = layout.size.get(id);
      if (pos && size) regions.set(id, { ...pos, ...size });
    }
    const depths = new Map();
    for (const [id, rect] of regions) {
      let depth = 0;
      for (const outer of regions.values()) {
        if (outer.x < rect.x && outer.y < rect.y &&
            outer.x + outer.width >= rect.x + rect.width &&
            outer.y + outer.height >= rect.y + rect.height) depth++;
      }
      depths.set(id, depth);
    }
    const foreground = Math.max(4, ...Array.from(depths.values(), depth => depth + 1));
    const zRank = node => depths.get(node.id) ?? foreground;
    const sortedNodes = [...domain.nodes].sort((a, b) => zRank(a) - zRank(b));

    const existingEls = new Map();
    Array.from(nodesLayer.children).forEach((el) => {
      if (el.dataset && el.dataset.nodeId) existingEls.set(el.dataset.nodeId, el);
    });

    const keepInDom = new Set();

    sortedNodes.forEach((node) => {
      const hiddenRect = morphData?.morphHidden?.get(node.id) || null;
      const pPos = hiddenRect || layout.pos.get(node.id);
      const pSize = hiddenRect || layout.size.get(node.id);
      if (!pPos || !pSize) return;

      keepInDom.add(node.id);
      const isContainer = ['scope', 'kernel', 'loop'].includes(node.renderKind);
      const isSelected = state.selectedId === node.id;
      const isTouched = domain.touched.has(node.id);
      const isDimmed = Boolean(focusId && !isContainer && !neighbors.has(node.id));
      const morphMeta = morphData?.morphMetaMap?.get(node.id) || null;

      let el = existingEls.get(node.id);
      const isNew = !el;
      if (isNew) {
        el = document.createElement('div');
        el.dataset.nodeId = node.id;
        el.className = 'pu-node is-entering';
        el.style.left = `${pPos.x}px`;
        el.style.top = `${pPos.y}px`;
        el.style.width = `${pSize.width}px`;
        el.style.height = `${pSize.height}px`;
        el.style.zIndex = String(zRank(node));
        nodesLayer.appendChild(el);
      }

      const sig = JSON.stringify([
        node.label,
        node.renderKind,
        node.semanticKind,
        pSize.width,
        pSize.height,
        isSelected,
        isTouched,
        morphMeta,
        node.attributes?.shape,
        node.attributes?.dtype,
        node.attributes?.tensorRole,
        node.attributes?.domain,
        node.sourceFacts?.spaces,
      ]);
      if (el.dataset.renderSig !== sig) {
        el.innerHTML = renderNodeHtml(node, pSize, isSelected, isTouched, morphMeta);
        el.dataset.renderSig = sig;
      }

      el.classList.toggle('is-container', isContainer);
      el.classList.toggle('is-outer-region', depths.get(node.id) === 0);
      el.classList.toggle('is-interactive', !isContainer);
      el.classList.toggle('is-related', Boolean(state.selectedId && !isSelected && !isContainer && neighbors.has(node.id)));
      const diag = getActiveDiagnostic();
      const diagTriggered = Boolean(diag && diag.triggered && !isContainer);
      const isDiagNode = diagTriggered && diag.nodes.includes(node.id);
      el.classList.toggle('is-diag-error', isDiagNode && diag.severity === 'error');
      el.classList.toggle('is-diag-warn', isDiagNode && diag.severity === 'warn');
      if (node.renderKind === 'op') el.dataset.tip = node.label;
      if (!isContainer) {
        el.tabIndex = hiddenRect ? -1 : 0;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', node.label);
        el.setAttribute('aria-pressed', String(isSelected));
      }
      el.classList.toggle('is-dimmed', isDimmed && !isDiagNode);
      el.classList.toggle('is-morphed', Boolean(morphMeta));
      el.classList.toggle('is-morph-hidden', Boolean(hiddenRect));

      el.style.left = `${pPos.x}px`;
      el.style.top = `${pPos.y}px`;
      el.style.width = `${pSize.width}px`;
      el.style.height = `${pSize.height}px`;
      el.style.zIndex = String(zRank(node));

      if (isNew) {
        requestAnimationFrame(() => {
          el.classList.remove('is-entering');
        });
      }
    });

    existingEls.forEach((el, id) => {
      if (!keepInDom.has(id)) {
        el.remove();
      }
    });
  }

  function reconcileMorphOverlay(morphData, morphToggled, focusId) {
    if (morphExitTimer) {
      clearTimeout(morphExitTimer);
      morphExitTimer = null;
    }

    if (morphData) {
      // Clear non-morph band DOM if switching directly from Memory Watermark
      if (memBandLayer.querySelector('.pu-mem-band')) {
        memBandLayer.innerHTML = '';
      }

      let gridEl = memBandLayer.querySelector('.pu-morph-grid');
      const isNewGrid = !gridEl;
      if (isNewGrid) {
        gridEl = document.createElement('div');
        gridEl.className = 'pu-morph-grid is-morph-entering';
        memBandLayer.appendChild(gridEl);
      }
      gridEl.classList.remove('is-morph-exiting');
      gridEl.style.left = `${morphData.gridRect.x}px`;
      gridEl.style.top = `${morphData.gridRect.y}px`;
      gridEl.style.width = `${morphData.gridRect.width}px`;
      gridEl.style.height = `${morphData.gridRect.height}px`;
      if (gridEl.dataset.gridHtml !== morphData.gridInnerHtml) {
        gridEl.innerHTML = morphData.gridInnerHtml;
        gridEl.dataset.gridHtml = morphData.gridInnerHtml;
      }
      if (isNewGrid) {
        requestAnimationFrame(() => gridEl.classList.remove('is-morph-entering'));
      }

      const existingGhosts = new Map();
      memBandLayer.querySelectorAll('.pu-morph-ghost').forEach((el) => {
        existingGhosts.set(el.dataset.ghostId, el);
      });

      const activeGhostIds = new Set();
      morphData.ghosts.forEach((g) => {
        activeGhostIds.add(g.id);
        let el = existingGhosts.get(g.id);
        const isNew = !el;
        const isDirect = Boolean(
          (state.hoverDpBlockId && state.hoverDpBlockId === g.id) ||
          (!state.hoverDpBlockId && focusId && focusId === g.linked)
        );
        const isDimmed = Boolean((focusId || state.hoverDpBlockId) && !isDirect);

        if (isNew) {
          el = document.createElement('div');
          el.className = 'pu-morph-ghost is-morph-entering';
          el.dataset.ghostId = g.id;
          // Start at #0 parent op position so #1 visibly sprouts & slides into its beat!
          el.style.left = `${g.originX}px`;
          el.style.top = `${g.originY}px`;
          el.style.width = `${g.originW}px`;
          el.style.height = `${g.h}px`;
          memBandLayer.appendChild(el);
        }
        el.classList.remove('is-morph-exiting');
        el.dataset.originX = String(g.originX);
        el.dataset.originY = String(g.originY);
        el.dataset.originW = String(g.originW);

        const innerCls = [g.cls, isDirect ? 'is-active' : '', isDimmed ? 'is-dimmed' : ''].filter(Boolean).join(' ');
        const innerHtml = `
          <div class="${innerCls}" data-dp-node="${escHtml(g.linked)}" data-dp-block-id="${escHtml(g.id)}" style="position:relative;width:100%;height:100%;">
            <span class="pu-dp-iter-tag ${escHtml(g.iterCls)}">${escHtml(g.iterTag)}</span>
            <b>${escHtml(g.label)}</b>
            <small>${escHtml(g.meta)}</small>
          </div>`;
        if (el.dataset.innerSig !== innerHtml) {
          el.innerHTML = innerHtml;
          el.dataset.innerSig = innerHtml;
        }

        if (isNew) {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              el.classList.remove('is-morph-entering');
              el.style.left = `${g.x}px`;
              el.style.top = `${g.y}px`;
              el.style.width = `${g.w}px`;
              el.style.height = `${g.h}px`;
            });
          });
        } else {
          el.style.left = `${g.x}px`;
          el.style.top = `${g.y}px`;
          el.style.width = `${g.w}px`;
          el.style.height = `${g.h}px`;
        }
      });

      existingGhosts.forEach((el, id) => {
        if (!activeGhostIds.has(id)) el.remove();
      });
    } else if (morphToggled && memBandLayer.querySelector('.pu-morph-grid, .pu-morph-ghost')) {
      // Smoothly retract #1 ghosts back toward #0 and fade out the Beat grid when exiting morph mode
      const gridEl = memBandLayer.querySelector('.pu-morph-grid');
      if (gridEl) gridEl.classList.add('is-morph-exiting');
      memBandLayer.querySelectorAll('.pu-morph-ghost').forEach((el) => {
        el.classList.add('is-morph-exiting');
        if (el.dataset.originX) el.style.left = `${el.dataset.originX}px`;
        if (el.dataset.originY) el.style.top = `${el.dataset.originY}px`;
        if (el.dataset.originW) el.style.width = `${el.dataset.originW}px`;
      });
      morphExitTimer = setTimeout(() => {
        if (!state.showDpBand && !state.showMemBand) {
          memBandLayer.innerHTML = '';
        }
        morphExitTimer = null;
      }, 380);
    }
  }

  const rightDockEl = document.getElementById('puRightDock');
  const diagPanelEl = document.getElementById('puDiagPanel');
  const diagListEl = document.getElementById('puDiagList');
  const diagToggleBtn = document.getElementById('puDiagToggle');
  let diagFilter = 'all';
  const resolvedDiagIds = new Set();

  const diagnosticTypes = {
    dependency: { label: '循环依赖', path: 'M4 11V8a4 4 0 0 1 4-4h11l-3-3m3 3-3 3M20 13v3a4 4 0 0 1-4 4H5l3 3m-3-3 3-3M9 12h6' },
    cast: { label: '精度转换', path: 'M2 9h5v6H2zM9 12h5m-3-3 3 3-3 3M17 5h5v14h-5z' },
    transfer: { label: '冗余搬运', path: 'M3 7h18l-4-4m4 4-4 4M21 17H3l4-4m-4 4 4 4' },
    tiling: { label: '切分约束', path: 'M9 4H3v16h6M15 4h6v16h-6M12 2v4m0 4v4m0 4v4' },
    capacity: { label: '存储容量', path: 'M3 8v12h18V8M6 16h12M6 12h12M12 9V2m-3 3 3-3 3 3' },
    sync: { label: '跨核同步', path: 'M5 10V8a7 7 0 0 1 14 0v2M4 10h16v11H4zM12 14v3' },
    spill: { label: '寄存器溢出', path: 'M3 3h14v4H3zM3 11h10v4H3zM3 19h7m7-8v9m-4-4 4 4 4-4' },
  };

  function diagnosticIcon(type) {
    const { label, path } = diagnosticTypes[type];
    return `<svg class="pu-diag-icon" viewBox="0 0 24 24" role="img" aria-label="${label}" data-tip="${label}"><path d="${path}"/></svg>`;
  }

  relationLegend.insertAdjacentHTML('beforeend', '<strong>诊断类型</strong>' +
    Object.entries(diagnosticTypes).map(([type, { label }]) =>
      `<span>${diagnosticIcon(type)}${label}</span>`).join(''));

  const DIAG_CATALOG = [
    {
      id: 'dsl-serial-loop',
      type: 'dependency',
      severity: 'warn',
      passTag: 'P02',
      title: 'qk_scores 跨轮次依赖禁用双缓冲',
      summary: '循环外声明共享 qk_scores 引发 WAR/WAW 冲突，P02 降级为 stage=1 串行（9 拍 vs 5 拍）。',
      hasPopover: true,
      evidenceTab: 'dsl',
      evidenceLabel: '源码分屏',
    },
    {
      id: 'frontend-cast',
      type: 'cast',
      severity: 'warn',
      passTag: 'P11',
      title: 'Tensor→Tile 隐式 BF16→FP32 Cast',
      summary: 'Q 搬入 L1 时触发隐式 BF16→FP32 升精度与 NZ 重排，带宽与片上占用翻倍。',
      hasPopover: true,
      evidenceTab: 'ir',
      evidenceLabel: 'P11 IR',
    },
    {
      id: 'dma-redundant-move',
      type: 'transfer',
      severity: 'warn',
      passTag: 'P19',
      title: '冗余 GM 写回与重复量化 (+64K)',
      summary: 'exp(score−mᵢ) 绕行 UB→GM→L1 写回再读回，增加 +64 KiB/step 搬运与二次量化误差。',
      hasPopover: true,
      evidenceTab: 'dsl',
      evidenceLabel: '源码分屏',
    },
    {
      id: 'split-rowsum',
      type: 'tiling',
      severity: 'error',
      passTag: 'P25',
      title: 'Dual AIV 单分片 <16 行非法切分',
      summary: 'QK scores [16, 128] 均分给 2 个 AIV 后每核仅 8 行，低于硬件 16 行分形对齐下限。',
      hasPopover: true,
      evidenceTab: 'ir',
      evidenceLabel: 'P25 IR',
    },
    {
      id: 'mem-oom',
      type: 'capacity',
      severity: 'error',
      passTag: 'P36',
      title: 'L0B 片上存储容量溢出 (96/64K)',
      summary: '三级流水需要 96 KiB，超出 L0B 容量上限 32 KiB。',
      hasPopover: true,
      evidenceTab: 'ir',
      evidenceLabel: 'P36 IR',
    },
    {
      id: 'sync-deadlock',
      type: 'sync',
      severity: 'error',
      passTag: 'P36',
      title: 'V2C 漏 tfree_to_aiv 跨核死锁',
      summary: 'V2C 通道缺少 tfree_to_aiv 回收信号，槽位耗尽导致后续 QKᵀ #1 永久挂起。',
      hasPopover: true,
      evidenceTab: 'ir',
      evidenceLabel: 'P36 IR',
    },
    {
      id: 'backend-spill',
      type: 'spill',
      severity: 'warn',
      passTag: 'P51',
      title: 'Softmax 向量寄存器溢出 (Spill 4)',
      summary: 'trowmax/texp/trowsum 并发活跃向量寄存器达 36/32，触发 4 个寄存器溢出。',
      hasPopover: true,
      evidenceTab: 'pto',
      evidenceLabel: '看 .pto',
    },
  ];

  function getActiveDiagnostic() {
    const id = state.sim.diagCase;
    if (!id || id === 'none') return null;
    const pIdx = state.passIndex;
    const { stages, unroll, headTileM, dualAiv, dpFault, implicitCast, regSpill, serialLoop, memOverlap, redundantDma } = state.sim;

    if (id === 'dsl-serial-loop') {
      const triggered = Boolean(serialLoop);
      return {
        id,
        passIndex: 2,
        severity: 'warn',
        triggered,
        title: triggered ? 'P02 qk_scores 跨轮次依赖禁用 stage=2 双缓冲' : 'P02 局部 Tile 解除 InOut 锁 · stage=2 生效',
        status: triggered ? '串行退化' : '已修复',
        badge: 'WARN · InOut 串行',
        primaryNode: 'op.qk',
        nodes: ['op.qk', 'value.scores'],
        evidenceTab: 'dsl',
        evidenceLabel: '看 Python DSL',
        inspectorAttrs: [
          ['源码写法 (L280–281)', triggered ? '循环外声明 qk_scores + pipeline(stage=2)' : '移除循环外声明 · 循环内局部 qk_scores'],
          ['Pass 判定 (P02)', triggered ? '标记为 InOut，降级为 stage=1 串行' : '无跨轮次冲突 · 放行 stage=2 双缓冲'],
        ],
      };
    }
    if (id === 'dma-redundant-move') {
      const triggered = Boolean(redundantDma);
      return {
        id,
        passIndex: 19,
        severity: 'warn',
        triggered,
        title: triggered ? 'P19 重复量化与冗余 GM 写回 (+64 KiB/step)' : 'P19 片上直通搬运（零冗余 GM 写回）',
        status: triggered ? '搬运冗余' : '已修复',
        badge: 'WARN · +64K GM',
        primaryNode: 'op.exp',
        nodes: ['op.exp', 'value.prob'],
        evidenceTab: 'dsl',
        evidenceLabel: '看 Python DSL',
        inspectorAttrs: [
          ['搬运路径', triggered ? 'UB → GM (MTE3) → L1 (MTE2) 绕行' : 'UB → L1/L0A 片上 V2C 直通'],
          ['冗余开销', triggered ? '+64 KiB/step · 重复 BF16→FP8 量化' : '0 KiB 冗余 · 单次随路重排'],
        ],
      };
    }
    if (id === 'mem-overlap-stride') {
      const triggered = Boolean(memOverlap);
      return {
        id,
        passIndex: 36,
        severity: 'error',
        triggered,
        title: triggered ? 'P36 UB Staging 踩内存重叠 + 32B Stride 未对齐' : 'P36 UB 槽位隔离且 32B Stride 对齐',
        status: triggered ? '地址冲突' : '已修复',
        badge: 'ERR · 踩内存/Stride',
        primaryNode: 'op.exp',
        nodes: ['op.exp', 'value.prob', 'op.rowsum'],
        evidenceTab: 'dsl',
        evidenceLabel: '看 Python DSL',
        inspectorAttrs: [
          ['地址冲突区间', triggered ? 'FAIL · UB @16K–32K 与邻近 Staging 重叠' : 'PASS · 双槽位物理地址隔离'],
          ['32B Row 对齐', triggered ? 'FAIL · 行步长 20B ≠ 32B（需补齐 Padding）' : 'PASS · 32B 对齐'],
        ],
      };
    }

    if (id === 'frontend-cast') {
      const triggered = Boolean(implicitCast && pIdx >= 11);
      return {
        id,
        passIndex: 11,
        severity: 'warn',
        triggered,
        title: triggered ? 'P11 Tensor→Tile 降级隐式 Cast 回退' : 'P11 Tensor→Tile 原生 BF16 降级',
        status: triggered ? '告警' : '已修复',
        badge: 'WARN · 隐式 Cast',
        primaryNode: 'op.qk',
        nodes: ['value.q', 'op.qk'],
        evidenceTab: 'ir',
        evidenceLabel: 'P11 IR',
        inspectorAttrs: [
          ['降级域变换 (P11)', 'tensor_value → tile_value (实测)'],
          ['显式加载 (P11)', 'pl.tile.load [32, 512] → Mem.Mat'],
          ['Cast / Layout 校验', triggered ? 'WARN · 隐式 BF16→FP32 + NZ 重排' : 'PASS · 原生 BF16 直接搬入 (32K)'],
        ],
      };
    }
    if (id === 'split-rowsum') {
      const subRows = dualAiv ? headTileM / 2 : headTileM;
      const triggered = Boolean(pIdx >= 25 && dualAiv && subRows < 16);
      return {
        id,
        passIndex: 25,
        severity: 'error',
        triggered,
        title: triggered ? 'P25 Dual AIV 单分片 <16 行非法切分' : 'P25 Dual AIV 分片对齐正常',
        status: triggered ? '错误' : '已修复',
        badge: `ERR · ${subRows}H<16H`,
        primaryNode: 'value.scores',
        nodes: ['value.scores'],
        evidenceTab: 'ir',
        evidenceLabel: 'P25 IR',
        inspectorAttrs: [
          ['AIV 切分 (P25)', dualAiv ? `2 × ${subRows}H (Dual AIV)` : `1 × ${subRows}H (单 AIV)`],
          ['分片对齐校验', triggered ? `FAIL · ${subRows}H < 16H 下限` : 'PASS · ≥16H 对齐'],
        ],
      };
    }
    if (id === 'mem-oom') {
      const isRaw = pIdx === 33 || pIdx === 34;
      const l0bPeak = isRaw ? Math.round(256 * (unroll / 2) * (stages / 2)) : 32 * stages;
      const triggered = l0bPeak > 64;
      return {
        id,
        passIndex: 36,
        severity: 'error',
        triggered,
        title: triggered ? `P36 L0B 片上容量溢出 (${l0bPeak}/64K)` : `P36 L0B 水位安全 (${l0bPeak}/64K)`,
        status: triggered ? 'OOM' : '已修复',
        badge: `OOM · ${l0bPeak}/64K`,
        primaryNode: 'op.qk',
        nodes: ['value.kv', 'op.qk'],
        evidenceTab: 'ir',
        evidenceLabel: 'P36 IR',
        inspectorAttrs: [
          ['L0B 峰值水位', triggered ? `FAIL · ${l0bPeak}/64 KiB (+${l0bPeak - 64}K)` : `PASS · ${l0bPeak}/64 KiB`],
          ['触发参数', `Stages=${stages} · Unroll=${unroll}`],
        ],
      };
    }
    if (id === 'sync-deadlock') {
      const triggered = dpFault === 'v2c_deadlock';
      return {
        id,
        passIndex: 36,
        severity: 'error',
        triggered,
        title: triggered ? 'P36 V2C 漏 tfree_to_aiv 跨核死锁' : 'P36 V2C 异步握手正常',
        status: triggered ? 'DEADLOCK' : '已修复',
        badge: 'ERR · 漏 tfree',
        primaryNode: 'handoff.v2c-push',
        nodes: ['handoff.v2c-push', 'handoff.v2c-pop'],
        evidenceTab: 'ir',
        evidenceLabel: 'P36 IR',
        inspectorAttrs: [
          ['同步信号校验', triggered ? 'FAIL · 缺失 tfree_to_aiv' : 'PASS · 握手成对闭合'],
          ['阻塞槽位', triggered ? 'dp.v2c0 → QKᵀ #1 挂起' : '4 拍流水无空泡'],
        ],
      };
    }
    if (id === 'backend-spill') {
      const triggered = Boolean(regSpill && pIdx >= 51);
      return {
        id,
        passIndex: 51,
        severity: 'warn',
        triggered,
        title: triggered ? 'P51 Softmax 向量寄存器溢出 (Spill 4)' : 'P51 寄存器分配无溢出',
        status: triggered ? '告警' : '已修复',
        badge: 'WARN · Spill 4',
        primaryNode: 'isa.softmax',
        nodes: ['isa.softmax'],
        evidenceTab: 'pto',
        evidenceLabel: '看 .pto 指令',
        inspectorAttrs: [
          ['向量寄存器峰值', triggered ? 'WARN · 36 / 32 (Spill 4)' : 'PASS · 28 / 32'],
          ['目标指令分组', 'pto.trowmax / pto.texp / pto.trowsum'],
        ],
      };
    }
    return null;
  }

  function renderCaseBar() {
    const diag = getActiveDiagnostic();
    if (diag) {
      if (!diag.triggered) resolvedDiagIds.add(diag.id);
      else resolvedDiagIds.delete(diag.id);
    }

    if (diagListEl) {
      const items = DIAG_CATALOG.filter((d) => diagFilter === 'all' || d.severity === diagFilter);
      const listKey = JSON.stringify([diagFilter, state.sim.diagCase, [...resolvedDiagIds], Boolean(diag?.triggered)]);
      if (diagListEl.dataset.state !== listKey) {
        diagListEl.dataset.state = listKey;
        diagListEl.innerHTML = items.map((item) => {
          const isCur = state.sim.diagCase === item.id;
          const isRes = resolvedDiagIds.has(item.id);
          const cls = [
            'pu-diag-item',
            `sev-${item.severity}`,
            isCur ? 'is-active' : '',
            isRes ? 'is-resolved' : '',
          ].filter(Boolean).join(' ');
          const detailButton = isCur && item.hasPopover && (!isRes || item.id !== 'frontend-cast')
            ? `<button type="button" data-diag-popover="${escHtml(item.id)}" aria-controls="puCastPopoverHost">详情图</button>`
            : '';
          const summaryHtml = isCur
            ? `<div class="pu-diag-detail">
                 <p class="pu-diag-summary">${escHtml(isRes ? '已应用修复，当前校验通过。' : item.summary)}</p>
                 <div class="pu-diag-actions">
                   ${hasMemoryView(item.id) ? `<div class="pu-diag-views" role="group" aria-label="左下角视图">
                     <button type="button" data-diag-memory aria-controls="puDmaPanel">内存架构</button>
                     ${detailButton}
                   </div>` : detailButton}
                   <button type="button" data-diag-evidence="${escHtml(item.evidenceTab)}">${escHtml(item.evidenceLabel)}</button>
                   ${!isRes ? '<button type="button" class="is-fix" data-diag-fix="1">应用修复</button>' : ''}
                 </div>
               </div>`
            : '';
          return `
            <div class="${cls}" role="listitem">
              <button type="button" class="pu-diag-row-btn" data-diag-case="${escHtml(item.id)}" aria-expanded="${isCur ? 'true' : 'false'}">
                <span class="pu-diag-pass">${diagnosticIcon(item.type)}${escHtml(item.passTag)}</span>
                <span class="pu-diag-item-title">${escHtml(item.title)}</span>
                ${isRes ? '<span class="pu-diag-done" aria-label="已修复">✓</span>' : ''}
              </button>
              ${summaryHtml}
            </div>`;
        }).join('');
      }
    }

    const passBtns = railMarks ? railMarks.querySelectorAll('.pu-pass-numbers button') : [];
    passBtns.forEach((btn) => {
      const pNum = Number(btn.textContent.replace(/^P/, ''));
      const hit = Boolean(diag && diag.triggered && pNum === diag.passIndex);
      btn.classList.toggle('has-diag-error', hit && diag.severity === 'error');
      btn.classList.toggle('has-diag-warn', hit && diag.severity === 'warn');
    });
  }

  function resetDiagSimBaseline() {
    state.sim.unroll = 2;
    state.sim.stages = 2;
    state.sim.headTileM = 32;
    state.sim.pipeSlots = 2;
    state.sim.skew = true;
    state.sim.dualAiv = true;
    state.sim.dpFault = null;
    state.sim.implicitCast = false;
    state.sim.regSpill = false;
    state.sim.serialLoop = false;
    state.sim.memOverlap = false;
    state.sim.redundantDma = false;
  }

  function hasMemoryView(caseId) {
    return caseId === 'dma-redundant-move';
  }

  function applyDiagCase(caseId) {
    stopPlay();
    resetDiagSimBaseline();
    state.sim.diagCase = caseId;
    stopMorphAnim();
    dockView = null;
    if (state.showIrDrawer) toggleIrDrawer(false);

    if (caseId === 'none') {
      state.passIndex = 36;
      state.isaRequested = false;
      selectObject(null);
      if (state.showMemBand || state.showDpBand || state.showDmaBand) setBottomBand(null);
      else { buildPassRail(); render(true); }
      return;
    }
    if (caseId === 'dsl-serial-loop') {
      state.passIndex = 2;
      state.sim.serialLoop = true;
      state.isaRequested = false;
      selectObject('op.qk', null, null, null, false);
      if (state.showMemBand || state.showDpBand || state.showDmaBand) setBottomBand(null);
      else { buildPassRail(); render(true); }
      return;
    }
    if (caseId === 'dma-redundant-move') {
      state.passIndex = 19;
      state.sim.redundantDma = true;
      state.isaRequested = false;
      selectObject('op.exp', null, null, 'dma.redundant-gm', false);
      if (!state.showMemBand) setBottomBand('memory');
      else { buildPassRail(); render(true); }
      return;
    }
    if (caseId === 'mem-overlap-stride') {
      state.passIndex = 36;
      state.sim.memOverlap = true;
      state.isaRequested = false;
      selectObject('op.exp', 'lv.vs3', null, null, false);
      if (!state.showMemBand) setBottomBand('memory');
      else { buildPassRail(); render(true); }
      return;
    }
    if (caseId === 'frontend-cast') {
      state.passIndex = 11;
      state.sim.implicitCast = true;
      state.sim.castStep = 'compare';
      state.isaRequested = false;
      selectObject('op.qk', null, null, null, false);
      if (state.showMemBand || state.showDpBand || state.showDmaBand) setBottomBand(null);
      else { buildPassRail(); render(true); }
      return;
    }
    if (caseId === 'split-rowsum') {
      state.passIndex = 25;
      state.sim.dualAiv = true;
      state.sim.headTileM = 16;
      state.isaRequested = false;
      selectObject('value.scores', null, null, null, false);
      if (state.showMemBand || state.showDpBand || state.showDmaBand) setBottomBand(null);
      else { buildPassRail(); render(true); }
      return;
    }
    if (caseId === 'mem-oom') {
      state.passIndex = 36;
      state.sim.stages = 3;
      state.isaRequested = false;
      selectObject('op.qk', 'lv.r_s2', null, null, false);
      if (!state.showMemBand) setBottomBand('memory');
      else { buildPassRail(); render(true); }
      return;
    }
    if (caseId === 'sync-deadlock') {
      state.passIndex = 36;
      state.sim.dpFault = 'v2c_deadlock';
      state.isaRequested = false;
      selectObject('handoff.v2c-push', null, 'dp.v2c0', null, false);
      if (!state.showDpBand) setBottomBand('datapath');
      else { buildPassRail(); render(true); }
      return;
    }
    if (caseId === 'backend-spill') {
      state.passIndex = 51;
      state.sim.regSpill = true;
      state.isaRequested = true;
      selectObject('isa.softmax', null, null, null, false);
      if (state.showMemBand || state.showDpBand || state.showDmaBand) setBottomBand(null);
      else { syncIsaProjection(); buildPassRail(); render(true); }
    }
  }

  function fixActiveDiagCase() {
    const id = state.sim.diagCase;
    if (id === 'dsl-serial-loop') state.sim.serialLoop = false;
    else if (id === 'dma-redundant-move') {
      state.sim.redundantDma = false;
      if (state.selectedDmaEdgeId === 'dma.redundant-gm') state.selectedDmaEdgeId = null;
    }
    else if (id === 'mem-overlap-stride') state.sim.memOverlap = false;
    else if (id === 'frontend-cast') {
      state.sim.implicitCast = false;
      if (dockView === id) dockView = null;
    }
    else if (id === 'split-rowsum') state.sim.headTileM = 32;
    else if (id === 'mem-oom') {
      state.sim.stages = 2;
      if (state.selectedMemoryId === 'lv.r_s2') state.selectedMemoryId = 'lv.r1';
    }
    else if (id === 'sync-deadlock') state.sim.dpFault = null;
    else if (id === 'backend-spill') state.sim.regSpill = false;
    buildPassRail();
    render(true);
  }

  if (diagPanelEl) {
    diagPanelEl.addEventListener('click', (e) => {
      const filterBtn = e.target.closest('[data-diag-filter]');
      if (filterBtn) {
        diagFilter = filterBtn.dataset.diagFilter;
        diagPanelEl.querySelectorAll('[data-diag-filter]').forEach((b) => {
          const on = b === filterBtn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        renderCaseBar();
        renderDock();
        return;
      }
      const fixBtn = e.target.closest('[data-diag-fix]');
      if (fixBtn) {
        e.stopPropagation();
        fixActiveDiagCase();
        return;
      }
      const popBtn = e.target.closest('[data-diag-popover], [data-diag-memory]');
      if (popBtn) {
        e.stopPropagation();
        toggleDock(popBtn.dataset.diagPopover || 'memory');
        return;
      }
      const evBtn = e.target.closest('[data-diag-evidence]');
      if (evBtn) {
        e.stopPropagation();
        const targetTab = evBtn.dataset.diagEvidence || 'ir';
        if (targetTab === 'dsl') {
          toggleCodeSplit(true);
        } else {
          state.irDrawerTab = targetTab;
          toggleIrDrawer(true);
        }
        render(false);
        return;
      }
      const itemBtn = e.target.closest('[data-diag-case]');
      if (itemBtn) {
        const nextId = itemBtn.dataset.diagCase;
        if (state.sim.diagCase === nextId && !resolvedDiagIds.has(nextId)) {
          applyDiagCase('none');
          return;
        }
        resolvedDiagIds.delete(nextId);
        applyDiagCase(nextId);
      }
    });
  }
  if (diagToggleBtn && diagPanelEl) {
    diagToggleBtn.addEventListener('click', () => {
      diagPanelEl.hidden = !diagPanelEl.hidden;
      diagToggleBtn.setAttribute('aria-expanded', String(!diagPanelEl.hidden));
      renderDock();
      if (state.sim.diagCase === 'none') fitToView();
    });
  }

  let morphT = 0; // 0 = P10 ND BF16, 0.5 = NZ fractal split, 1 = FP32 2x width inflation
  let morphPlaying = false;
  let morphRafId = 0;
  let morphHoverCell = { r: 1, c: 2 }; // Default inspected cell (r1, c2) so X-ray is immediately alive

  function stopMorphAnim() {
    morphPlaying = false;
    if (morphRafId) {
      cancelAnimationFrame(morphRafId);
      morphRafId = 0;
    }
  }

  function lerpNum(a, b, t) { return a + (b - a) * t; }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  function renderInteractiveMorphStage() {
    const t = clamp01(morphT);
    const tSplit = easeInOut(clamp01(t / 0.5));        // 0..0.5: ND -> NZ fractal block split
    const tCast = easeInOut(clamp01((t - 0.5) / 0.5)); // 0.5..1: BF16 (2B) -> FP32 (4B, 2x width)
    const isNz = tSplit >= 0.5;

    // 4 rows × 12 cols = 48 spacious cells (1 × 3 fractal blocks of 4×4, Format Lab glyph style)
    const rows = 4, cols = 12, blk = 4;
    const baseCellW = 42, cellH = 38, gap = 4.5;
    const curCellW = lerpNum(baseCellW, 62, tCast); // Visually inflates for FP32 +16b overhead
    const blkGapX = lerpNum(0, 22, tSplit);

    const totalW = cols * (curCellW + gap) - gap + 2 * blkGapX;
    const ox = Math.max(18, (860 - totalW) / 2);
    const oy = 26;
    const stageHeight = Math.round(oy + rows * (cellH + gap) - gap + 14);

    const cellRect = (r, c) => {
      const bc = Math.floor(c / blk);
      const x = ox + c * (curCellW + gap) + bc * blkGapX;
      const y = oy + r * (cellH + gap);
      return { x, y, br: 0, bc };
    };

    // Reading order in 4×12 view: ND (row-major) vs NZ (outer block · inner Z row-major)
    const readingSlotOf = (r, c) => {
      if (!isNz) return r * cols + c;
      const bc = Math.floor(c / blk);
      return bc * (blk * blk) + r * blk + (c % blk);
    };

    const hr = Math.max(0, Math.min(rows - 1, morphHoverCell.r));
    const hc = Math.max(0, Math.min(cols - 1, morphHoverCell.c));
    const hoverSlot = readingSlotOf(hr, hc);
    const hBc = Math.floor(hc / blk);

    // 1. Fractal block outlines (Format Lab .format-fractal-outline style)
    let blockFrames = '';
    if (tSplit > 0.05) {
      for (let bc = 0; bc < 3; bc++) {
        const p0 = cellRect(0, bc * blk);
        const p1 = cellRect(blk - 1, bc * blk + blk - 1);
        const fw = p1.x + curCellW - p0.x + 10;
        const fh = p1.y + cellH - p0.y + 10;
        const isHoverBlk = bc === hBc;
        const strokeCol = isHoverBlk ? '#8fb5ff' : '#5a92e6';
        const strokeOp = (tSplit * (isHoverBlk ? 0.95 : 0.72)).toFixed(2);
        const fillOp = (tSplit * (isHoverBlk ? 0.11 : 0.05)).toFixed(2);
        blockFrames += `<rect x="${(p0.x - 5).toFixed(1)}" y="${(p0.y - 5).toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" rx="9" fill="#4369ef" fill-opacity="${fillOp}" stroke="${strokeCol}" stroke-opacity="${strokeOp}" stroke-width="${isHoverBlk ? 2 : 1.6}"/>`;
        const lbl = bc < 2 ? `NZ 块 ${bc}` : '… NZ 块 31';
        blockFrames += `<text x="${(p0.x - 5 + fw / 2).toFixed(1)}" y="${(p0.y - 11).toFixed(1)}" text-anchor="middle" fill="#8fa4d4" fill-opacity="${(tSplit * 0.92).toFixed(2)}" font-size="12" font-weight="600" font-family="var(--font-mono)">${lbl}</text>`;
      }
    }

    // 2. All 48 Format Lab logical tensor cells (clean indigo + amber expansion bar, no repeated +16b noise)
    let cellsHtml = '';
    const padHalfW = Math.max(0, curCellW - baseCellW);
    const showPadHalf = tCast > 0.12 && padHalfW >= 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const { x, y } = cellRect(r, c);
        const slot = readingSlotOf(r, c);
        const logicalIdx = r * cols + c;
        const isCursor = r === hr && c === hc;
        const trailDelta = hoverSlot - slot;
        const isTrail1 = !isCursor && trailDelta === 1;
        const isTrail2 = !isCursor && trailDelta === 2;
        const isCompleted = !isCursor && !isTrail1 && !isTrail2 && slot < hoverSlot;

        let fill = '#5868ee';
        let txtPrimary = '#ffffff';
        let txtSub = 'rgba(255,255,255,0.74)';
        let stroke = 'rgba(255,255,255,0.14)';
        let strokeW = 1;
        if (isCursor) {
          fill = '#04d793';
          txtPrimary = '#081a13';
          txtSub = 'rgba(8,26,19,0.78)';
          stroke = '#ffffff';
          strokeW = 2;
        } else if (isTrail1) {
          fill = '#c7f25a';
          txtPrimary = '#172005';
          txtSub = 'rgba(23,32,5,0.76)';
          stroke = 'rgba(255,255,255,0.28)';
        } else if (isTrail2) {
          fill = '#4fe0aa';
          txtPrimary = '#081a13';
          txtSub = 'rgba(8,26,19,0.72)';
          stroke = 'rgba(255,255,255,0.22)';
        } else if (isCompleted) {
          fill = '#6349df';
          stroke = 'rgba(255,255,255,0.18)';
        }

        const dataW = showPadHalf ? baseCellW : curCellW;
        cellsHtml += `<g class="pu-morph-cell${isCursor ? ' is-cursor' : ''}" data-mr="${r}" data-mc="${c}">`;
        cellsHtml += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${curCellW.toFixed(1)}" height="${cellH}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}"/>`;
        if (showPadHalf && !isCursor) {
          const px = x + dataW;
          const pw = Math.max(2, curCellW - dataW);
          cellsHtml += `<rect x="${px.toFixed(1)}" y="${(y + 1.5).toFixed(1)}" width="${(pw - 1.5).toFixed(1)}" height="${cellH - 3}" rx="4.5" fill="#ffaa3b" fill-opacity="${(0.86 * tCast).toFixed(2)}" pointer-events="none"/>`;
        }
        const cxText = x + (showPadHalf && !isCursor ? dataW / 2 : curCellW / 2);
        cellsHtml += `<text x="${cxText.toFixed(1)}" y="${(y + 16).toFixed(1)}" text-anchor="middle" fill="${txtPrimary}" font-size="11" font-weight="700" font-family="var(--font-mono)" pointer-events="none">${isCursor && tCast > 0.65 ? `L${logicalIdx}·FP32` : `L${logicalIdx}`}</text>`;
        cellsHtml += `<text x="${cxText.toFixed(1)}" y="${(y + 29).toFixed(1)}" text-anchor="middle" fill="${txtSub}" font-size="9" font-weight="500" font-family="var(--font-mono)" pointer-events="none">(${r},${c})</text>`;
        cellsHtml += `</g>`;
      }
    }

    // 3. Format Lab Z-order / NZ reading-order white trajectory + double-chevron arrowheads (>>)
    const chevronAt = (x1, y1, x2, y2, frac = 0.5) => {
      const mx = x1 + (x2 - x1) * frac;
      const my = y1 + (y2 - y1) * frac;
      const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      return `<g transform="translate(${mx.toFixed(1)},${my.toFixed(1)}) rotate(${deg.toFixed(1)})" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M-6,-3.5 L-2,0 L-6,3.5"/><path d="M-1,-3.5 L3,0 L-1,3.5"/></g>`;
    };
    const centerOf = (r, c) => {
      const p = cellRect(r, c);
      return { x: p.x + curCellW / 2, y: p.y + cellH / 2 };
    };

    let trajPath = '';
    let trajConnector = '';
    let trajChevrons = '';
    if (!isNz) {
      const p00 = centerOf(0, 0), p0e = centerOf(0, cols - 1);
      const p10 = centerOf(1, 0), p1e = centerOf(1, cols - 1);
      trajPath = `M ${p00.x.toFixed(1)},${p00.y.toFixed(1)} L ${p0e.x.toFixed(1)},${p0e.y.toFixed(1)} L ${p10.x.toFixed(1)},${p10.y.toFixed(1)} L ${p1e.x.toFixed(1)},${p1e.y.toFixed(1)}`;
      trajChevrons += chevronAt(p00.x, p00.y, p0e.x, p0e.y, 0.3);
      trajChevrons += chevronAt(p00.x, p00.y, p0e.x, p0e.y, 0.72);
      trajChevrons += chevronAt(p0e.x, p0e.y, p10.x, p10.y, 0.5);
      trajChevrons += chevronAt(p10.x, p10.y, p1e.x, p1e.y, 0.5);
    } else {
      const zPts = [
        centerOf(0, 0), centerOf(0, 3),
        centerOf(1, 0), centerOf(1, 3),
        centerOf(2, 0), centerOf(2, 3),
        centerOf(3, 0), centerOf(3, 3)
      ];
      trajPath = 'M ' + zPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ');
      trajChevrons += chevronAt(zPts[0].x, zPts[0].y, zPts[1].x, zPts[1].y, 0.5);
      trajChevrons += chevronAt(zPts[1].x, zPts[1].y, zPts[2].x, zPts[2].y, 0.5);
      trajChevrons += chevronAt(zPts[6].x, zPts[6].y, zPts[7].x, zPts[7].y, 0.5);

      const b1Start = centerOf(0, 4);
      trajConnector = `<path d="M ${zPts[7].x.toFixed(1)},${zPts[7].y.toFixed(1)} L ${b1Start.x.toFixed(1)},${b1Start.y.toFixed(1)}" fill="none" stroke="#ffffff" stroke-opacity="0.85" stroke-width="1.9" stroke-dasharray="4 3" stroke-linecap="round"/>`;
      trajChevrons += chevronAt(zPts[7].x, zPts[7].y, b1Start.x, b1Start.y, 0.5);
    }

    const scanOverlay = `
      <g class="pu-fl-arrows" pointer-events="none">
        <path d="${trajPath}" fill="none" stroke="#ffffff" stroke-opacity="0.92" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        ${trajConnector}
        ${trajChevrons}
      </g>`;

    // 4. Streamlined 1D Physical Slots ribbon (10 spacious slots, sleek amber bottom bar in FP32)
    const orderedCells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        orderedCells.push({ r, c, slot: readingSlotOf(r, c), logicalIdx: r * cols + c });
      }
    }
    orderedCells.sort((a, b) => a.slot - b.slot);
    const slotCount = 10;
    const winStart = Math.max(0, Math.min(orderedCells.length - slotCount, hoverSlot - 3));
    const visibleSlots = orderedCells.slice(winStart, winStart + slotCount);
    const isFp32 = tCast > 0.35;
    const slotsHtml = visibleSlots.map((item) => {
      const isActive = item.r === hr && item.c === hc;
      const isTrail = !isActive && hoverSlot - item.slot > 0 && hoverSlot - item.slot <= 2;
      const cls = (isActive ? ' is-cursor' : isTrail ? ' is-trail' : '') + (isFp32 ? ' is-fp32' : '');
      return `
        <button type="button" class="pu-fl-slot pu-morph-cell${cls}" data-mr="${item.r}" data-mc="${item.c}">
          <span class="pu-fl-slot-off">@${item.slot}</span>
          <span class="pu-fl-slot-lid">L${item.logicalIdx}</span>
          <span class="pu-fl-slot-rc">(${item.r},${item.c})</span>
        </button>`;
    }).join('');

    // Live computed stats for current t
    const curBytes = lerpNum(2, 4, tCast).toFixed(1).replace(/\.0$/, '');
    const curKiB = Math.round(lerpNum(32, 64, tCast));
    const phaseLabel = t < 0.15 ? 'ND · BF16' : t < 0.6 ? 'NZ 分形' : 'NZ · FP32 · 2×';
    const phaseCls = t < 0.15 ? '' : t < 0.6 ? ' is-nz' : ' is-fp32';

    const ndAddrBytes = (hr * 512 + hc) * 2;
    const nzBlkId = Math.floor(hc / 4) * 2 + Math.floor(hr / 4);
    const nzAddrBytes = nzBlkId * 1024 + ((hr % 4) * 16 + (hc % 4)) * 4;
    const padWidthPct = Math.round(46 * tCast);
    const bf16WidthScale = 100 - padWidthPct;

    return `
      <div class="pu-morph-stage pu-fl-stage">
        <div class="pu-morph-canvas-box pu-fl-logical-card">
          <div class="pu-morph-hud">
            <div class="pu-fl-hud-left">
              <span class="pu-fl-card-title">2D logical tensor</span>
              <span class="pu-morph-phase-pill${phaseCls}">${phaseLabel}</span>
              <span class="pu-fl-legend">
                <span><i class="is-tile"></i>数据</span>
                <span><i class="is-cursor"></i>游标</span>
                <span><i class="is-pad"></i>+16b 膨胀</span>
              </span>
            </div>
            <span class="pu-morph-live-stats">
              <span><strong class="${tCast > 0.3 ? 'is-warn' : ''}">${curBytes} B</strong>/元素</span>
              <span>UB <strong class="${tCast > 0.3 ? 'is-warn' : ''}">${curKiB} KiB</strong></span>
            </span>
          </div>
          <svg class="pu-morph-svg" viewBox="0 0 860 ${stageHeight}" aria-label="交互式 2D Logical Tensor 到 NZ/FP32 映射舞台">
            ${blockFrames}
            ${cellsHtml}
            ${scanOverlay}
          </svg>
        </div>

        <div class="pu-fl-physical-card">
          <div class="pu-fl-phys-head">
            <span class="pu-fl-card-title">1D physical slots</span>
            <span class="pu-fl-phys-meta">${isNz ? 'NZ' : 'ND'} · @${winStart}..@${winStart + visibleSlots.length - 1} · ${isFp32 ? '4B/slot (2×)' : '2B/slot'}</span>
          </div>
          <div class="pu-fl-slots-row" role="list" aria-label="一维物理内存槽位">
            ${slotsHtml}
          </div>
        </div>

        <div class="pu-morph-controls pu-fl-playback">
          <button type="button" class="pu-morph-play pu-fl-play-btn" data-morph-play="1">${morphPlaying ? '❚❚ Pause' : '▶ Play'}</button>
          <div class="pu-morph-slider-wrap">
            <input type="range" class="pu-morph-slider" data-morph-scrub="1" min="0" max="100" step="1" value="${Math.round(t * 100)}" aria-label="拖动查看 ND 到 NZ 与 BF16 到 FP32 连续变化">
            <div class="pu-morph-stops">
              <button type="button" data-morph-jump="0" class="${t < 0.25 ? 'is-hit' : ''}">ND · 32K</button>
              <button type="button" data-morph-jump="50" class="${t >= 0.25 && t < 0.75 ? 'is-hit' : ''}">NZ 分形</button>
              <button type="button" data-morph-jump="100" class="${t >= 0.75 ? 'is-hit' : ''}">FP32 · 64K</button>
            </div>
          </div>
        </div>

        <div class="pu-morph-xray pu-fl-trace-bar">
          <span class="pu-xray-cell-id">Q[${hr},${hc}] · @${hoverSlot}</span>
          <div class="pu-bit-strip" aria-label="BF16 到 FP32 位宽变化">
            <span class="pu-bit-seg pu-bit-s" style="width:${(bf16WidthScale * 0.10).toFixed(1)}%">S</span>
            <span class="pu-bit-seg pu-bit-e" style="width:${(bf16WidthScale * 0.48).toFixed(1)}%">8b Exp</span>
            <span class="pu-bit-seg pu-bit-m" style="width:${(bf16WidthScale * 0.42).toFixed(1)}%">7b Mant</span>
            ${padWidthPct > 2 ? `<span class="pu-bit-seg pu-bit-pad" style="width:${padWidthPct}%">+16b 零填充</span>` : ''}
          </div>
          <div class="pu-tape-row">
            <span class="pu-tape-addr">ND +${ndAddrBytes}B</span>
            <span>→</span>
            <span class="pu-tape-addr is-nz">NZ +${nzAddrBytes}B</span>
          </div>
        </div>
      </div>`;
  }

  function refreshMorphModalInPlace() {
    if (!castPopoverHost || dockView !== 'frontend-cast') return;
    const stage = castPopoverHost.querySelector('.pu-morph-stage');
    if (stage) {
      stage.outerHTML = renderInteractiveMorphStage();
    }
  }

  function startMorphAnim() {
    stopMorphAnim();
    morphPlaying = true;
    if (morphT >= 0.99) morphT = 0;
    const startT = morphT;
    const dur = Math.max(400, (1 - startT) * 2400);
    const t0 = performance.now();
    const tick = (now) => {
      if (!morphPlaying || dockView !== 'frontend-cast') {
        stopMorphAnim();
        return;
      }
      const p = clamp01((now - t0) / dur);
      morphT = startT + (1 - startT) * p;
      refreshMorphModalInPlace();
      if (p < 1) {
        morphRafId = requestAnimationFrame(tick);
      } else {
        morphPlaying = false;
        morphRafId = 0;
        refreshMorphModalInPlace();
      }
    };
    morphRafId = requestAnimationFrame(tick);
  }


  function renderCastDataPopover() {
    return `
      <div class="pu-cast-data-popover" role="region" aria-label="P11 Q Tile 交互式空间变形镜头">
        <div class="pu-cdp-head">
          <div class="pu-cdp-head-left">
            ${detailBadge('frontend-cast')}
            <span class="pu-cdp-title">Q Tile 精度转换 <em>32 × 512</em></span>
          </div>
          <div class="pu-cdp-head-right">
            <button type="button" class="pu-cdp-close" data-cast-close="1" aria-label="收起镜头">×</button>
          </div>
        </div>
        <div class="pu-cdp-body-pad">${renderInteractiveMorphStage()}</div>
        <div class="pu-cdp-foot">
          <span><strong>68 → 45 µs</strong> (-34%) · <strong>-32 KiB UB</strong></span>
          <span class="pu-cdp-foot-actions">
            <button type="button" data-diag-cast-ir="1">P11 IR ↗</button>
            <button type="button" class="is-fix" data-diag-cast-fix="1">应用修复</button>
          </span>
        </div>
      </div>`;
  }

  function renderSerialLoopPopover(repaired = false) {
    const cls = repaired ? ' is-repaired' : '';
    return `
      <div class="pu-cast-data-popover pu-serial-popover${cls}" role="dialog" aria-label="P02 qk_pv 跨轮次依赖诊断">
        <div class="pu-serial-head">
          <div class="pu-serial-head-left">
            ${detailBadge('dsl-serial-loop')}
            <strong>${repaired ? '已解除 InOut 锁 · qk_hb 恢复双缓冲并行' : 'qk_scores 跨轮次依赖导致 qk_hb 循环串行化'}</strong>
          </div>
          <button type="button" class="pu-serial-close" data-serial-close="1" aria-label="关闭悬浮面板">×</button>
        </div>

        <div class="pu-serial-body">
          <!-- 1. 单一动态执行流水图（默认仅显示当前串行 9 拍；点击一键修复后平滑左滑至 5 拍并行） -->
          <div class="pu-sp-timeline">
            <div class="pu-sp-tl-head">
              <span class="pu-sp-tl-title" data-sp-title="1">${repaired ? '修复后 · 双缓冲并行流水（独立 scores[0/1]，无跨轮次等待）' : '当前 · 串行排队（共享 qk_scores 导致每轮被迫首尾等待）'}</span>
              <strong class="pu-sp-tl-metric" data-sp-metric="1">${repaired ? '总耗时 5 拍（提速 1.8×）' : '总耗时 9 拍（吞吐 −44%）'}</strong>
            </div>

            <div class="pu-sp-axis">
              <span style="left:0%">0拍</span>
              <span style="left:33.33%">3拍</span>
              <span class="is-ok-mark" style="left:55.56%">5拍</span>
              <span style="left:66.67%">6拍</span>
              <span class="is-bad-mark is-end">9拍</span>
            </div>

            <div class="pu-sp-lanes">
              <!-- 右侧省时收益区（修复后淡入） -->
              <div class="pu-sp-saved-zone" aria-hidden="true">
                <strong>省下 4 拍</strong>
                <span>提速 1.8×</span>
              </div>

              <!-- hb=0 (始终 0..3 拍) -->
              <div class="pu-sp-row">
                <span class="pu-sp-lbl">hb=0</span>
                <div class="pu-sp-track">
                  <div class="pu-sp-iter is-hb0">
                    <i class="is-op">QKᵀ</i>
                    <i class="is-buf" data-sp-buf="0">${repaired ? 'scores[0]' : 'qk_scores'}</i>
                    <i class="is-op">exp→PV</i>
                  </div>
                </div>
              </div>

              <!-- hb=1 (串行在 3..6 拍 → 修复后平滑左滑至 1..4 拍) -->
              <div class="pu-sp-row">
                <span class="pu-sp-lbl">hb=1</span>
                <div class="pu-sp-track">
                  <div class="pu-sp-wait is-w1">等待 hb=0 释放</div>
                  <div class="pu-sp-iter is-hb1">
                    <i class="is-op">QKᵀ</i>
                    <i class="is-buf" data-sp-buf="1">${repaired ? 'scores[1]' : 'qk_scores'}</i>
                    <i class="is-op">exp→PV</i>
                  </div>
                </div>
              </div>

              <!-- hb=2 (串行在 6..9 拍 → 修复后平滑左滑至 2..5 拍) -->
              <div class="pu-sp-row">
                <span class="pu-sp-lbl">hb=2</span>
                <div class="pu-sp-track">
                  <div class="pu-sp-wait is-w2">等待 hb=1 释放 qk_scores</div>
                  <div class="pu-sp-iter is-hb2">
                    <i class="is-op">QKᵀ</i>
                    <i class="is-buf" data-sp-buf="2">${repaired ? 'scores[0]' : 'qk_scores'}</i>
                    <i class="is-op">exp→PV</i>
                  </div>
                </div>
              </div>
            </div>

            <!-- 为什么 P02 禁用双缓冲：冲突机制可视化条 -->
            <div class="pu-sp-why" data-sp-why="1">
              ${renderSerialWhyBar(repaired)}
            </div>
          </div>

          <!-- 2. 源码定位与 P02 依赖分析 -->
          <div class="pu-sp-code-box">
            <div class="pu-sp-code-head">
              <strong>源码定位 · P02 依赖分析</strong>
              <span>decode_sparse_attn_csa.py · L280–L295</span>
            </div>
            <div class="pu-sp-code-lines" data-sp-code="1">
              ${renderSerialCodeLines(repaired)}
            </div>
          </div>
        </div>

        <div class="pu-serial-foot">
          <div class="pu-serial-actions">
            <button type="button" class="pu-ir-mini-btn" data-serial-open-dsl="1">源码分屏</button>
            <button type="button" class="pu-ir-mini-btn" data-serial-open-ir="1">查看 P02 IR</button>
          </div>
          <div class="pu-serial-actions">
            ${
              repaired
                ? '<button type="button" class="pu-ir-mini-btn" data-diag-serial-replay="1">撤销修复</button><button type="button" class="pu-serial-fix-btn" data-serial-close="1">关闭</button>'
                : '<button type="button" class="pu-serial-fix-btn" data-diag-serial-fix="1">应用修复</button>'
            }
          </div>
        </div>
      </div>`;
  }

  function renderSerialWhyBar(repaired) {
    if (repaired) {
      return `
        <div class="pu-sp-why-visual is-ok">
          <span class="pu-sp-chip is-a">hb=0 → scores[0]</span>
          <span class="pu-sp-vs is-ok">✓ 独立双槽 · 零冲突</span>
          <span class="pu-sp-chip is-b">hb=1 → scores[1]</span>
        </div>
        <p class="pu-sp-why-desc"><b>状态：</b>移除循环外声明后，相邻轮次分配至独立 Ping/Pong 槽位，P02 允许 <code>stage=2</code> 双缓冲重叠。</p>`;
    }
    return `
      <div class="pu-sp-why-visual is-bad">
        <span class="pu-sp-chip is-a">hb=0 读 qk_scores</span>
        <span class="pu-sp-vs is-bad">共享地址冲突（WAR/WAW）</span>
        <span class="pu-sp-chip is-b">hb=1 写 qk_scores</span>
      </div>
      <p class="pu-sp-why-desc"><b>降级原因：</b><code>hb=1</code> 提前写入会覆盖 <code>hb=0</code> 未读完的共享缓冲；P02 将 <code>qk_scores</code> 标记为 <code>InOut</code> 并降级为 <code>stage=1</code> 串行执行。</p>`;
  }

  function renderSerialCodeLines(repaired) {
    const rows = repaired
      ? [
          { ln: 280, cls: 'is-del-line', code: '# 已移除循环外 qk_scores = pl.create_l1(...)', note: '不再跨轮次共享同一块 L1 地址', noteCls: 'is-ok' },
          { ln: 281, cls: 'is-ok', code: 'for qk_hb in pl.pipeline(H // QK_M_TILE, stage=2):', note: 'P02 安全放行 stage=2 · 拆出 Ping/Pong 双槽', noteCls: 'is-ok' },
          { sep: '··· 省略 L282–284 索引计算 ···' },
          { ln: 285, cls: '', code: '    qk_raw = pl.matmul(qk_q_tile, qk_kv, b_trans=True)', note: '', noteCls: '' },
          { sep: '··· 省略 L286–288 scale 计算 ···' },
          { ln: 289, cls: 'is-ok', code: '    qk_scores = pl.col_expand_add(qk_scaled, qk_bias_row)', note: '循环内局部 Tile · 映射到 scores[0/1]', noteCls: 'is-ok' },
          { ln: 290, cls: '', code: '    qk_mi = pl.row_max(qk_scores)', note: '', noteCls: '' },
        ]
      : [
          { ln: 280, cls: 'is-hit', code: 'qk_scores = pl.create_l1([QK_M_TILE, ATTN_K_TILE], pl.FP32)', note: '① 循环外声明 → 仅 1 份共享地址，P02 标为 InOut', noteCls: 'is-err' },
          { ln: 281, cls: 'is-hit', code: 'for qk_hb in pl.pipeline(H // QK_M_TILE, stage=2):', note: '② 虽写了 stage=2，因存在 InOut 冲突被 P02 降级禁用', noteCls: 'is-warn' },
          { sep: '··· 省略 L282–284 索引计算 ···' },
          { ln: 285, cls: '', code: '    qk_raw = pl.matmul(qk_q_tile, qk_kv, b_trans=True)', note: '', noteCls: '' },
          { sep: '··· 省略 L286–288 scale 计算 ···' },
          { ln: 289, cls: 'is-hit', code: '    qk_scores = pl.col_expand_add(qk_scaled, qk_bias_row)', note: '③ hb=1 提前写回会踩坏 hb=0 数据 (WAW/WAR)', noteCls: 'is-err' },
          { ln: 290, cls: 'is-hit', code: '    qk_mi = pl.row_max(qk_scores)', note: '④ hb=0 读与 hb=1 写冲突 → 必须等本轮读完', noteCls: 'is-err' },
        ];
    return rows.map((r) => {
      if (r.sep) {
        return `<div class="pu-sp-sep">${escHtml(r.sep)}</div>`;
      }
      return `
        <div class="pu-sp-line${r.cls ? ` ${r.cls}` : ''}">
          <span class="pu-sp-ln">${r.ln}</span>
          <code class="pu-ir-txt">${highlightCodeLine(r.code, 'py')}</code>
          <em class="pu-sp-note${r.noteCls ? ` ${r.noteCls}` : ''}">${escHtml(r.note)}</em>
        </div>`;
    }).join('');
  }

  function transitionSerialPopover(repaired) {
    const pop = castPopoverHost?.querySelector('.pu-serial-popover');
    if (!pop) return;
    pop.classList.toggle('is-repaired', repaired);
    const h = pop.querySelector('.pu-serial-head-left strong');
    if (h) h.textContent = repaired ? '已解除 InOut 锁 · qk_hb 恢复双缓冲并行' : 'qk_scores 跨轮次依赖导致 qk_hb 循环串行化';
    const title = pop.querySelector('[data-sp-title]');
    if (title) title.textContent = repaired ? '修复后 · 双缓冲并行流水（独立 scores[0/1]，无跨轮次等待）' : '当前 · 串行排队（共享 qk_scores 导致每轮被迫首尾等待）';
    const metric = pop.querySelector('[data-sp-metric]');
    if (metric) metric.textContent = repaired ? '总耗时 5 拍（提速 1.8×）' : '总耗时 9 拍（吞吐 −44%）';
    pop.querySelectorAll('[data-sp-buf]').forEach((el) => {
      const idx = Number(el.dataset.spBuf);
      el.textContent = repaired ? `scores[${idx % 2}]` : 'qk_scores';
    });
    const whyBox = pop.querySelector('[data-sp-why]');
    if (whyBox) whyBox.innerHTML = renderSerialWhyBar(repaired);
    const codeBox = pop.querySelector('[data-sp-code]');
    if (codeBox) codeBox.innerHTML = renderSerialCodeLines(repaired);
    const footActions = pop.querySelectorAll('.pu-serial-foot .pu-serial-actions')[1];
    if (footActions) {
      footActions.innerHTML = repaired
        ? '<button type="button" class="pu-ir-mini-btn" data-diag-serial-replay="1">撤销修复</button><button type="button" class="pu-serial-fix-btn" data-serial-close="1">关闭</button>'
        : '<button type="button" class="pu-serial-fix-btn" data-diag-serial-fix="1">应用修复</button>';
    }
  }

  function renderSplitCodeLines(repaired) {
    const rows = repaired
      ? [
          { ln: 64, cls: '', code: 'H_TILE = 16', note: '', noteCls: '' },
          { ln: 65, cls: 'is-ok', code: 'QK_M_TILE = 32           # M rows per QK/PV matmul', note: '32H ÷ 2 AIV = 16H · 满足硬件下限', noteCls: 'is-ok' },
          { sep: '··· 省略 L66–289 ···' },
          { ln: 290, cls: 'is-ok', code: '    qk_mi = pl.row_max(qk_scores)', note: '每核分片 [16, 128] · 对齐通过', noteCls: 'is-ok' },
          { ln: 294, cls: 'is-ok', code: '    qk_li = pl.row_sum(qk_exp)', note: '每核分片 [16, 128] · 对齐通过', noteCls: 'is-ok' },
        ]
      : [
          { ln: 64, cls: '', code: 'H_TILE = 16', note: '', noteCls: '' },
          { ln: 65, cls: 'is-hit', code: 'QK_M_TILE = 16           # M rows per QK/PV matmul', note: '① Dual AIV 下 16 ÷ 2 = 8H < 16 行下限', noteCls: 'is-err' },
          { sep: '··· 省略 L66–289 ···' },
          { ln: 290, cls: 'is-hit', code: '    qk_mi = pl.row_max(qk_scores)', note: '② P25 切分后单核 [8, 128] 越界报错', noteCls: 'is-warn' },
          { ln: 294, cls: 'is-hit', code: '    qk_li = pl.row_sum(qk_exp)', note: '③ Vector 行归约要求单核 M ≥ 16 行', noteCls: 'is-err' },
        ];
    return rows.map((r) => {
      if (r.sep) return `<div class="pu-sp-sep">${escHtml(r.sep)}</div>`;
      return `
        <div class="pu-sp-line${r.cls ? ` ${r.cls}` : ''}">
          <span class="pu-sp-ln">${r.ln}</span>
          <code class="pu-ir-txt">${highlightCodeLine(r.code, 'py')}</code>
          <em class="pu-sp-note${r.noteCls ? ` ${r.noteCls}` : ''}">${escHtml(r.note)}</em>
        </div>`;
    }).join('');
  }

  function renderSplitRowsumPopover(repaired = false) {
    const cls = repaired ? ' is-repaired' : '';
    const mRows = repaired ? 32 : 16;
    const subRows = repaired ? 16 : 8;
    return `
      <div class="pu-cast-data-popover pu-serial-popover pu-split-popover${cls}" role="dialog" aria-label="P25 Dual AIV 切分对齐校验">
        <div class="pu-serial-head">
          <div class="pu-serial-head-left">
            ${detailBadge('split-rowsum')}
            <strong>${repaired ? 'Dual AIV 单分片 16 行 · 满足硬件对齐下限' : 'Dual AIV 单分片 8 行 < 16 行硬件对齐下限'}</strong>
          </div>
          <button type="button" class="pu-serial-close" data-split-close="1" aria-label="关闭悬浮面板">×</button>
        </div>

        <div class="pu-serial-body">
          <!-- 1. 分片可视化：输入 Tile M 行 -> 均分给 AIV #0 / AIV #1 vs 16 行硬件下限 -->
          <div class="pu-sp-timeline">
            <div class="pu-sp-tl-head">
              <span class="pu-sp-tl-title" data-split-title="1">${repaired ? 'Dual AIV 均分：32 × 128 → 2 × [16, 128]（填满 16 行对齐槽）' : 'Dual AIV 均分：16 × 128 → 2 × [8, 128]（不足 16 行硬件下限）'}</span>
              <strong class="pu-sp-tl-metric" data-split-metric="1">${repaired ? '16H ≥ 16H (PASS)' : '8H < 16H (FAIL)'}</strong>
            </div>

            <div class="pu-spl-arena">
              <!-- 左侧输入 Tile -->
              <div class="pu-spl-src">
                <span class="pu-spl-cap">输入 Tile · qk_scores</span>
                <div class="pu-spl-tile-box">
                  <div class="pu-spl-half is-top"><span data-split-top="1">${repaired ? 'Row 0–15 (16H)' : 'Row 0–7 (8H)'}</span></div>
                  <div class="pu-spl-half is-bot"><span data-split-bot="1">${repaired ? 'Row 16–31 (16H)' : 'Row 8–15 (8H)'}</span></div>
                </div>
                <small data-split-shape="1">Shape: [${mRows}, 128] · FP32</small>
              </div>

              <!-- 中间切分算子 -->
              <div class="pu-spl-arrow">
                <span>P25 均分</span>
                <i>÷ 2 AIV ⟶</i>
              </div>

              <!-- 右侧 2 个 AIV 的 16 行硬件下限槽 -->
              <div class="pu-spl-targets">
                <div class="pu-spl-core">
                  <div class="pu-spl-core-head">
                    <strong>AIV #0</strong>
                    <span data-split-c0="1">${subRows} / 16 行${repaired ? ' ✓' : ' ✕'}</span>
                  </div>
                  <div class="pu-spl-slot">
                    <div class="pu-spl-fill" data-split-f0="1">${repaired ? '16 × 128 · 满槽对齐' : '8 × 128'}</div>
                    <div class="pu-spl-missing">缺 8 行 · 不满 16 行下限</div>
                  </div>
                </div>

                <div class="pu-spl-core">
                  <div class="pu-spl-core-head">
                    <strong>AIV #1</strong>
                    <span data-split-c1="1">${subRows} / 16 行${repaired ? ' ✓' : ' ✕'}</span>
                  </div>
                  <div class="pu-spl-slot">
                    <div class="pu-spl-fill" data-split-f1="1">${repaired ? '16 × 128 · 满槽对齐' : '8 × 128'}</div>
                    <div class="pu-spl-missing">缺 8 行 · 不满 16 行下限</div>
                  </div>
                </div>
              </div>
            </div>

            <p class="pu-sp-why-desc" style="margin-top:9px;" data-split-why="1">
              ${
                repaired
                  ? '<b>状态：</b>将 <code>QK_M_TILE</code> 调整为 <code>32</code> 后，Dual AIV 每核分配 <code>16</code> 行，满足 <code>row_max / row_sum</code> 的 16 行分形对齐约束。'
                  : '<b>校验失败原因：</b>P25 启用 Dual AIV 时会将 <code>M</code> 维均分给 2 个 Vector 核；当前 <code>QK_M_TILE=16</code> 切分后单核仅 <code>8</code> 行，低于硬件 <code>16</code> 行最小分形对齐下限。'
              }
            </p>
          </div>

          <!-- 2. 源码定位 · P25 切分参数 -->
          <div class="pu-sp-code-box">
            <div class="pu-sp-code-head">
              <strong>源码定位 · P25 切分参数</strong>
              <span>decode_sparse_attn_csa.py · L65 / L290–L294</span>
            </div>
            <div class="pu-sp-code-lines" data-split-code="1">
              ${renderSplitCodeLines(repaired)}
            </div>
          </div>
        </div>

        <div class="pu-serial-foot">
          <div class="pu-serial-actions">
            <button type="button" class="pu-ir-mini-btn" data-split-open-dsl="1">源码分屏</button>
            <button type="button" class="pu-ir-mini-btn" data-split-open-ir="1">查看 P25 IR</button>
          </div>
          <div class="pu-serial-actions">
            ${
              repaired
                ? '<button type="button" class="pu-ir-mini-btn" data-diag-split-replay="1">撤销修复</button><button type="button" class="pu-serial-fix-btn" data-split-close="1">关闭</button>'
                : '<button type="button" class="pu-serial-fix-btn" data-diag-split-fix="1">应用修复 (M=32)</button>'
            }
          </div>
        </div>
      </div>`;
  }

  function transitionSplitPopover(repaired) {
    const pop = castPopoverHost?.querySelector('.pu-split-popover');
    if (!pop) return;
    const mRows = repaired ? 32 : 16;
    const subRows = repaired ? 16 : 8;
    pop.classList.toggle('is-repaired', repaired);
    const h = pop.querySelector('.pu-serial-head-left strong');
    if (h) h.textContent = repaired ? 'Dual AIV 单分片 16 行 · 满足硬件对齐下限' : 'Dual AIV 单分片 8 行 < 16 行硬件对齐下限';
    const title = pop.querySelector('[data-split-title]');
    if (title) title.textContent = repaired ? 'Dual AIV 均分：32 × 128 → 2 × [16, 128]（填满 16 行对齐槽）' : 'Dual AIV 均分：16 × 128 → 2 × [8, 128]（不足 16 行硬件下限）';
    const metric = pop.querySelector('[data-split-metric]');
    if (metric) metric.textContent = repaired ? '16H ≥ 16H (PASS)' : '8H < 16H (FAIL)';
    const topEl = pop.querySelector('[data-split-top]');
    if (topEl) topEl.textContent = repaired ? 'Row 0–15 (16H)' : 'Row 0–7 (8H)';
    const botEl = pop.querySelector('[data-split-bot]');
    if (botEl) botEl.textContent = repaired ? 'Row 16–31 (16H)' : 'Row 8–15 (8H)';
    const shapeEl = pop.querySelector('[data-split-shape]');
    if (shapeEl) shapeEl.textContent = `Shape: [${mRows}, 128] · FP32`;
    const c0 = pop.querySelector('[data-split-c0]');
    if (c0) c0.textContent = `${subRows} / 16 行${repaired ? ' ✓' : ' ✕'}`;
    const c1 = pop.querySelector('[data-split-c1]');
    if (c1) c1.textContent = `${subRows} / 16 行${repaired ? ' ✓' : ' ✕'}`;
    const f0 = pop.querySelector('[data-split-f0]');
    if (f0) f0.textContent = repaired ? '16 × 128 · 满槽对齐' : '8 × 128';
    const f1 = pop.querySelector('[data-split-f1]');
    if (f1) f1.textContent = repaired ? '16 × 128 · 满槽对齐' : '8 × 128';
    const why = pop.querySelector('[data-split-why]');
    if (why) {
      why.innerHTML = repaired
        ? '<b>状态：</b>将 <code>QK_M_TILE</code> 调整为 <code>32</code> 后，Dual AIV 每核分配 <code>16</code> 行，满足 <code>row_max / row_sum</code> 的 16 行分形对齐约束。'
        : '<b>校验失败原因：</b>P25 启用 Dual AIV 时会将 <code>M</code> 维均分给 2 个 Vector 核；当前 <code>QK_M_TILE=16</code> 切分后单核仅 <code>8</code> 行，低于硬件 <code>16</code> 行最小分形对齐下限。';
    }
    const codeBox = pop.querySelector('[data-split-code]');
    if (codeBox) codeBox.innerHTML = renderSplitCodeLines(repaired);
    const footActions = pop.querySelectorAll('.pu-serial-foot .pu-serial-actions')[1];
    if (footActions) {
      footActions.innerHTML = repaired
        ? '<button type="button" class="pu-ir-mini-btn" data-diag-split-replay="1">撤销修复</button><button type="button" class="pu-serial-fix-btn" data-split-close="1">关闭</button>'
        : '<button type="button" class="pu-serial-fix-btn" data-diag-split-fix="1">应用修复 (M=32)</button>';
    }
  }

  function renderDmaCodeLines(repaired) {
    const rows = repaired
      ? [
          { ln: 293, cls: '', code: '    qk_exp = pl.exp(pl.row_expand_sub(qk_scores, qk_mi))', note: '', noteCls: '' },
          { ln: 295, cls: 'is-ok', code: '    qk_exp_bf16 = pl.cast(qk_exp, target_type=pl.BF16, mode="rint")', note: '单次片上 Cast · 经 V2C 直通，0 GM 写回', noteCls: 'is-ok' },
          { ln: 296, cls: 'is-ok', code: '    qk_oi = pl.matmul(qk_exp_bf16, qk_kv, out_dtype=pl.FP32)', note: '直接从片上槽位馈入 Cube', noteCls: 'is-ok' },
        ]
      : [
          { ln: 293, cls: '', code: '    qk_exp = pl.exp(pl.row_expand_sub(qk_scores, qk_mi))', note: '', noteCls: '' },
          { ln: 295, cls: 'is-hit', code: '    qk_exp_gm = pl.store_gm(pl.quant(qk_exp, pl.FP8))', note: '① 冗余落盘 GM + 首次量化 (+32K MTE3)', noteCls: 'is-err' },
          { ln: 296, cls: 'is-hit', code: '    qk_oi = pl.matmul(pl.dequant(pl.load_gm(qk_exp_gm)), qk_kv)', note: '② 再次读回 L1 + 二次量化 (+32K MTE2)', noteCls: 'is-warn' },
        ];
    return rows.map((r) => `
      <div class="pu-sp-line${r.cls ? ` ${r.cls}` : ''}">
        <span class="pu-sp-ln">${r.ln}</span>
        <code class="pu-ir-txt">${highlightCodeLine(r.code, 'py')}</code>
        <em class="pu-sp-note${r.noteCls ? ` ${r.noteCls}` : ''}">${escHtml(r.note)}</em>
      </div>`).join('');
  }

  function renderDmaRedundantPopover(repaired = false) {
    const cls = repaired ? ' is-repaired' : '';
    return `
      <div class="pu-cast-data-popover pu-serial-popover pu-dma-popover${cls}" role="dialog" aria-label="P19 冗余 GM 写回与重复量化诊断">
        <div class="pu-serial-head">
          <div class="pu-serial-head-left">
            ${detailBadge('dma-redundant-move')}
            <strong>${repaired ? '已消除 GM 绕行写回 · 经片上 V2C 直通 Cube' : 'exp(score−mᵢ) 绕行 GM 写回并触发重复量化 (+64 KiB/step)'}</strong>
          </div>
          <button type="button" class="pu-serial-close" data-dma-close="1" aria-label="关闭悬浮面板">×</button>
        </div>

        <div class="pu-serial-body">
          <!-- 1. 搬运路径可视化：上方 GM 绕行路径 vs 下方片上 V2C 直通 -->
          <div class="pu-sp-timeline">
            <div class="pu-sp-tl-head">
              <span class="pu-sp-tl-title" data-dma-title="1">${repaired ? '修复后路径：UB → 片上 V2C 直通 → L1 / L0A（零 GM 落盘）' : '当前路径：UB → GM (写回+量化) → L1 (读回+反量化)'}</span>
              <strong class="pu-sp-tl-metric" data-dma-metric="1">${repaired ? '0 KiB 冗余 · 节省 64 KiB/step' : '+64 KiB/step 冗余搬运'}</strong>
            </div>

            <div class="pu-dma-vis">
              <div class="pu-dma-gm-tier">
                <span class="pu-dma-tier-lbl">GM（片外 HBM · 高延迟）</span>
                <div class="pu-dma-detour-node">
                  <strong>qk_exp_gm (FP8)</strong>
                  <span>MTE3 写回 +32K · MTE2 读回 +32K</span>
                </div>
              </div>

              <div class="pu-dma-hops" aria-hidden="true">
                <span class="pu-dma-hop is-up">↑ MTE3 写回 + 量化</span>
                <span class="pu-dma-hop is-dn">↓ MTE2 读回 + 反量化</span>
              </div>

              <div class="pu-dma-onchip-row">
                <div class="pu-dma-box">
                  <span>UB (Vector)</span>
                  <strong>qk_exp · FP32</strong>
                </div>
                <div class="pu-dma-direct">
                  <span data-dma-direct="1">${repaired ? '✓ V2C 片上直通 · 单次 BF16 (0 GM)' : '被绕过 · 片上 V2C 直通'}</span>
                  <i>────────⟶</i>
                </div>
                <div class="pu-dma-box">
                  <span>L1 / L0A (Cube)</span>
                  <strong>PV Matmul 输入</strong>
                </div>
              </div>
            </div>

            <p class="pu-sp-why-desc" style="margin-top:9px;" data-dma-why="1">
              ${
                repaired
                  ? '<b>状态：</b>移除中间 GM 落盘后，<code>qk_exp</code> 在 UB 内单次 Cast 为 BF16 并直接通过片上 V2C 槽位馈入 PV 矩阵乘，省去 64 KiB/step 搬运。'
                  : '<b>根因：</b>在 Vector Softmax 与 Cube PV 之间显式引入了 GM 暂存与量化/反量化，导致本可片上交接的 <code>exp(score−mᵢ)</code> 额外往返一次 HBM，同时引入二次量化精度损失。'
              }
            </p>
          </div>

          <!-- 2. 源码定位 · P19 搬运与量化点 -->
          <div class="pu-sp-code-box">
            <div class="pu-sp-code-head">
              <strong>源码定位 · P19 搬运与量化点</strong>
              <span>decode_sparse_attn_csa.py · L293–L296</span>
            </div>
            <div class="pu-sp-code-lines" data-dma-code="1">
              ${renderDmaCodeLines(repaired)}
            </div>
          </div>
        </div>

        <div class="pu-serial-foot">
          <div class="pu-serial-actions">
            <button type="button" class="pu-ir-mini-btn" data-dma-open-dsl="1">源码分屏</button>
            <button type="button" class="pu-ir-mini-btn" data-dma-open-ir="1">查看 P19 IR</button>
          </div>
          <div class="pu-serial-actions">
            ${
              repaired
                ? '<button type="button" class="pu-ir-mini-btn" data-diag-dma-replay="1">撤销修复</button><button type="button" class="pu-serial-fix-btn" data-dma-close="1">关闭</button>'
                : '<button type="button" class="pu-serial-fix-btn" data-diag-dma-fix="1">应用修复</button>'
            }
          </div>
        </div>
      </div>`;
  }

  function transitionDmaPopover(repaired) {
    const pop = castPopoverHost?.querySelector('.pu-dma-popover');
    if (!pop) return;
    pop.classList.toggle('is-repaired', repaired);
    const h = pop.querySelector('.pu-serial-head-left strong');
    if (h) h.textContent = repaired ? '已消除 GM 绕行写回 · 经片上 V2C 直通 Cube' : 'exp(score−mᵢ) 绕行 GM 写回并触发重复量化 (+64 KiB/step)';
    const title = pop.querySelector('[data-dma-title]');
    if (title) title.textContent = repaired ? '修复后路径：UB → 片上 V2C 直通 → L1 / L0A（零 GM 落盘）' : '当前路径：UB → GM (写回+量化) → L1 (读回+反量化)';
    const metric = pop.querySelector('[data-dma-metric]');
    if (metric) metric.textContent = repaired ? '0 KiB 冗余 · 节省 64 KiB/step' : '+64 KiB/step 冗余搬运';
    const direct = pop.querySelector('[data-dma-direct]');
    if (direct) direct.textContent = repaired ? '✓ V2C 片上直通 · 单次 BF16 (0 GM)' : '被绕过 · 片上 V2C 直通';
    const why = pop.querySelector('[data-dma-why]');
    if (why) {
      why.innerHTML = repaired
        ? '<b>状态：</b>移除中间 GM 落盘后，<code>qk_exp</code> 在 UB 内单次 Cast 为 BF16 并直接通过片上 V2C 槽位馈入 PV 矩阵乘，省去 64 KiB/step 搬运。'
        : '<b>根因：</b>在 Vector Softmax 与 Cube PV 之间显式引入了 GM 暂存与量化/反量化，导致本可片上交接的 <code>exp(score−mᵢ)</code> 额外往返一次 HBM，同时引入二次量化精度损失。';
    }
    const codeBox = pop.querySelector('[data-dma-code]');
    if (codeBox) codeBox.innerHTML = renderDmaCodeLines(repaired);
    const footActions = pop.querySelectorAll('.pu-serial-foot .pu-serial-actions')[1];
    if (footActions) {
      footActions.innerHTML = repaired
        ? '<button type="button" class="pu-ir-mini-btn" data-diag-dma-replay="1">撤销修复</button><button type="button" class="pu-serial-fix-btn" data-dma-close="1">关闭</button>'
        : '<button type="button" class="pu-serial-fix-btn" data-diag-dma-fix="1">应用修复</button>';
    }
  }

  function detailBadge(id) {
    const {type, passTag, severity} = DIAG_CATALOG.find(item => item.id === id);
    return `<span class="pu-diag-pass" data-severity="${severity}">${diagnosticIcon(type)}${passTag}</span>`;
  }

  function renderSyncPopover(repaired) {
    return `<section class="pu-cast-data-popover pu-serial-popover${repaired ? ' is-repaired' : ''}" aria-label="P36 跨核同步">
      <div class="pu-serial-head">
        <div class="pu-serial-head-left">${detailBadge('sync-deadlock')}
          <strong>V2C 跨核同步 · ${repaired ? '槽位已释放' : '槽位耗尽，后续计算挂起'}</strong>
        </div>
        <button type="button" class="pu-serial-close" data-detail-close aria-label="关闭详情图">×</button>
      </div>
      <div class="pu-serial-body">
        <div class="pu-sync-path">
          <div>AIV<strong>写入槽位</strong></div><span>→</span>
          <div>AIC<strong>读取数据</strong></div><span>→</span>
          <div class="pu-sync-return">tfree_to_aiv<strong>${repaired ? '归还槽位' : '缺少回收信号'}</strong></div>
        </div>
        <p class="pu-sp-why-desc">${repaired ? 'AIC 读取完成后通知 AIV 复用槽位，QKᵀ #1 可以继续执行。' : 'AIC 读取后未归还槽位。可用槽位耗尽，AIV 无法继续写入，QKᵀ #1 持续等待。'}</p>
      </div>
      <div class="pu-serial-foot">
        <button type="button" data-sync-ir>查看 P36 IR</button>
        <button type="button" class="pu-serial-fix-btn" data-sync-toggle>${repaired ? '撤销修复' : '应用修复'}</button>
      </div>
    </section>`;
  }

  function renderMemOomPopover() {
    const stages = state.sim.stages;
    const peak = stages * 32;
    const repaired = peak <= 64;
    const slots = ['Ping', 'Pong', 'Stage 3'].map((name, i) => {
      const occupied = i < stages;
      const status = !occupied ? 'is-empty' : i === 2 ? 'is-excess' : '';
      return `<div class="pu-oom-slot ${status}">
        <strong>${occupied ? name : i === 2 ? '已释放' : '空闲'}</strong>
        <span>${i * 32} – ${(i + 1) * 32} KiB</span>
      </div>`;
    }).join('');
    const code = [
      [66, 'ATTN_K_TILE = 128'],
      [281, `for qk_hb in pl.pipeline(H // QK_M_TILE, stage=${stages}):`],
      [285, '    qk_raw = pl.matmul(qk_q_tile, qk_kv, b_trans=True)'],
    ];
    return `<section class="pu-cast-data-popover pu-serial-popover pu-oom-popover${repaired ? ' is-repaired' : ''}" aria-label="P36 L0B 存储容量">
      <div class="pu-serial-head">
        <div class="pu-serial-head-left">
          ${detailBadge('mem-oom')}
          <strong>L0B 片上存储${repaired ? '定址通过' : '容量溢出'}</strong>
        </div>
        <button type="button" class="pu-serial-close" data-detail-close aria-label="关闭详情图">×</button>
      </div>
      <div class="pu-serial-body">
        <div class="pu-oom-capacity">
          <div class="pu-oom-readout">
            <strong>${peak} <span>/ 64 KiB</span></strong>
            <b>${repaired ? '容量校验通过' : '超出 32 KiB'}</b>
          </div>
          <div class="pu-oom-track">${slots}</div>
          <p>每份 qk_kv（128 × 128 BF16）占 32 KiB。${repaired
            ? `当前保留 ${stages} 份，未超出 64 KiB 上限。`
            : '改用两级流水，Ping 和 Pong 共占 64 KiB。'}</p>
        </div>
        <div class="pu-sp-code-box">
          <div class="pu-sp-code-head"><strong>源码定位</strong><span>decode_sparse_attn_csa.py</span></div>
          <div class="pu-sp-code-lines">${code.map(([line, text]) =>
            `<div class="pu-sp-line${line === 281 ? (repaired ? ' is-ok' : ' is-hit') : ''}"><span class="pu-sp-ln">${line}</span><code class="pu-ir-txt">${highlightCodeLine(text, 'py')}</code></div>`).join('')}
          </div>
        </div>
      </div>
      <div class="pu-serial-foot">
        <div class="pu-serial-actions">
          <button type="button" class="pu-ir-mini-btn" data-oom-open-dsl>源码分屏</button>
          <button type="button" class="pu-ir-mini-btn" data-oom-open-ir>查看 P36 IR</button>
        </div>
        ${repaired ? '<button type="button" class="pu-ir-mini-btn" data-diag-oom-replay>撤销修复</button>'
          : '<button type="button" class="pu-serial-fix-btn" data-diag-oom-fix>应用修复 · Stages = 2</button>'}
      </div>
    </section>`;
  }

  // One slot per live vector register. Values above the limit spill to UB.
  function renderSpillPanel(inDock = false) {
    const repaired = !state.sim.regSpill;
    const open = dockView === 'backend-spill';
    const counts = repaired ? [2, 14, 12] : [10, 14, 12];
    const limit = 32;
    const peak = counts.reduce((sum, n) => sum + n, 0);
    const spill = Math.max(0, peak - limit);
    const cells = Array.from({ length: limit }, (_, i) =>
      `<i${i >= peak ? ' class="is-free"' : ''}></i>`).join('');
    const ops = repaired
      ? [['%m = pto.trowmax %scores', '10 VReg'],
         ['%s = pto.trowexpandsub %scores, %m', '释放 8'],
         ['%e = pto.texp %s', '剩余 2 + 14'],
         ['%l = pto.trowsum %e', '峰值 28 / 32']]
      : [['%m = pto.trowmax %scores', '10 VReg'],
         ['%e = pto.texp %scores, %m', '10 + 14'],
         ['%l = pto.trowsum %e', '24 + 12 = 36'],
         ['pto.ub_spill_store %v32..%v35 → ub_tmp_stack', '写入 UB × 4']];
    return `
      <header>
        ${inDock ? detailBadge('backend-spill') : ''}
        <strong>AIV 向量寄存器 <b>${peak} / ${limit} VReg</b></strong>
        ${inDock ? '<button type="button" class="pu-serial-close" data-spill-toggle aria-label="关闭详情图">×</button>' : `<button type="button" class="pu-isa-spill-btn" data-spill-toggle aria-expanded="${open}" aria-controls="puCastPopoverHost">
          根因与修复 <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
        </button>`}
      </header>
      <div class="pu-spill-flow" role="img" aria-label="${repaired ? '占用 28 个寄存器，空闲 4 个，无 UB 写入' : '32 个寄存器已满，另外 4 个值溢写至 UB 临时栈'}">
        <div class="pu-spill-bank">
          <div class="pu-spill-cells">${cells}</div>
          <span class="pu-spill-total">${repaired ? '空闲 4' : '已用满 32'}</span>
          ${repaired ? '' : '<div class="pu-spill-groups"><span>trowmax · 10</span><span>texp · 14</span><span>trowsum · 8</span></div>'}
        </div>
        <div class="pu-spill-excess">
          <div class="pu-spill-cells">${'<i></i>'.repeat(spill)}</div>
          <span>溢出 ${spill}</span>
        </div>
        <svg class="pu-spill-arrow" viewBox="0 0 32 20" aria-hidden="true"><path d="M1 10h28m-6-6 6 6-6 6"/></svg>
        <div class="pu-spill-stack"><b>UB 临时栈</b><span>${repaired ? '无写入' : '+8 cycle/iter'}</span></div>
      </div>
      ${inDock ? `<section id="puSpillDetails">
        <div class="pu-spill-body">
          <p>${repaired ? '提前使用 trowmax 的结果，释放 8 个寄存器。峰值从 36 降至 28，消除了 UB 临时栈读写。' :
            'trowmax、texp 和 trowsum 同时需要 10、14 和 12 个寄存器。需求超出上限 4 个，编译器将这 4 个值暂存到 UB。'}</p>
          <div class="pu-spill-source">
            <div>qk_pv.pto · isa.softmax</div>
            ${ops.map(([instruction, note], i) => `<div class="pu-spill-line"><span>${142 + i}</span><code>${escHtml(instruction)}</code><b>${note}</b></div>`).join('')}
          </div>
          ${repaired ? '' : '<p>提前使用 trowmax 的结果并释放 8 个寄存器，可将峰值降至 28。</p>'}
        </div>
        <footer>
          <button type="button" data-spill-open-pto>查看 .pto 指令</button>
          <button type="button" data-spill-repair>${repaired ? '撤销修复' : '应用修复'}</button>
        </footer>
      </section>` : ''}`;
  }

  function render(shouldFit = false) {
    if (!state.graph || !state.passes) return;
    const domain = buildDomainState(state.passIndex);
    state.selectedId = resolveSelection(domain);
    const layout = computeCompactLayout(domain);
    const morphData = applyGraphMorphInPlace(domain, layout);
    const isMorphActive = Boolean(morphData);
    const morphToggled = isMorphActive !== prevMorphActive;
    prevMorphActive = isMorphActive;

    lastDomain = domain;
    lastLayout = layout;

    stageEl.classList.toggle('is-morph-active', isMorphActive);
    if (morphToggled) {
      stageEl.classList.add('is-morphing');
      if (morphAnimTimer) clearTimeout(morphAnimTimer);
      morphAnimTimer = setTimeout(() => {
        stageEl.classList.remove('is-morphing');
        morphAnimTimer = null;
      }, 580);

      // Fade edges out while nodes fly, then fade back in once settled
      edgesSvg.classList.add('is-edges-transitioning');
      if (edgesFadeTimer) clearTimeout(edgesFadeTimer);
      edgesFadeTimer = setTimeout(() => {
        edgesSvg.classList.remove('is-edges-transitioning');
        edgesFadeTimer = null;
      }, 300);
    }

    const p = domain.currentPass;
    const phaseObj = state.passes.phases.find((ph) => ph.id === p.phase);
    if (diagOverlayLayer) {
      const diag = getActiveDiagnostic();
      const parts = [];
      const primaryPos = diag && diag.triggered ? layout.pos.get(diag.primaryNode) : null;
      const primarySize = diag && diag.triggered ? layout.size.get(diag.primaryNode) : null;
      if (diag && diag.triggered && diag.badge && primaryPos && primarySize) {
        const bx = Math.round(primaryPos.x + primarySize.width / 2);
        const by = Math.round(primaryPos.y - 10);
        const item = DIAG_CATALOG.find(entry => entry.id === diag.id);
        const pass = item ? diagnosticIcon(item.type) + escHtml(item.passTag) : 'P' + pad2(state.passIndex);
        parts.push(`<span class="pu-node-diag-badge sev-${escHtml(diag.severity)}" style="left:${bx}px;top:${by}px;">${pass} · ${escHtml(diag.badge)}</span>`);
      }
      if (diag && diag.triggered && diag.id === 'frontend-cast') {
        const qPos = layout.pos.get('value.q');
        const qSz = layout.size.get('value.q');
        const kvPos = layout.pos.get('value.kv');
        const kvSz = layout.size.get('value.kv');
        const qkPos = layout.pos.get('op.qk');
        if (qPos && qSz && qkPos) {
          const laneY = kvPos && kvSz
            ? Math.max(Math.round(qPos.y + qSz.height * 0.5) + 18, Math.round(kvPos.y + kvSz.height + 28))
            : Math.round(qPos.y + qSz.height * 0.5) + 20;
          const castX = kvPos && kvSz
            ? Math.round(kvPos.x + kvSz.width * 0.5)
            : Math.round((qPos.x + qSz.width + qkPos.x) * 0.5);
          const isOpen = Boolean(dockView === 'frontend-cast');
          parts.push(`
            <button type="button" class="pu-cast-inject${isOpen ? ' is-open' : ''}" data-cast-toggle="1" aria-expanded="${isOpen}" style="left:${castX}px;top:${laneY}px;" data-tip="点击展开 / 收起 P11 数据块 Shape 变化详情">
              <span class="pu-cast-op"><i>fx</i> tile.load + cast</span>
              <span class="pu-cast-pill-tag">BF16→FP32 · NZ</span>
              <span class="pu-cast-caret" aria-hidden="true">▾</span>
            </button>`);
        }
      }
      if (diag && diag.triggered && diag.id === 'dsl-serial-loop') {
        const qkPos = layout.pos.get('op.qk');
        const qkSz = layout.size.get('op.qk');
        const scPos = layout.pos.get('value.scores');
        if (qkPos && qkSz) {
          const pillX = scPos ? Math.round((qkPos.x + qkSz.width + scPos.x) * 0.5) : Math.round(qkPos.x + qkSz.width + 24);
          const pillY = Math.round(qkPos.y + qkSz.height + 24);
          const isOpen = Boolean(dockView === 'dsl-serial-loop');
          parts.push(`
            <button type="button" class="pu-cast-inject${isOpen ? ' is-open' : ''}" data-serial-toggle="1" aria-expanded="${isOpen}" style="left:${pillX}px;top:${pillY}px;" data-tip="点击展开 / 收起 P02 串行退化过程悬浮面板">
              <span class="pu-cast-op"><i>fx</i> for.range → InOut</span>
              <span class="pu-cast-pill-tag">串行退化过程</span>
              <span class="pu-cast-caret" aria-hidden="true">▾</span>
            </button>`);
        }
      }
      if (diag && diag.triggered && diag.id === 'split-rowsum') {
        const scPos = layout.pos.get('value.scores');
        const scSz = layout.size.get('value.scores');
        if (scPos && scSz) {
          const pillX = Math.round(scPos.x + scSz.width * 0.5);
          const pillY = Math.round(scPos.y + scSz.height + 22);
          const isOpen = Boolean(dockView === 'split-rowsum');
          parts.push(`
            <button type="button" class="pu-cast-inject${isOpen ? ' is-open' : ''}" data-split-toggle="1" aria-expanded="${isOpen}" style="left:${pillX}px;top:${pillY}px;" data-tip="点击展开 / 收起 P25 Dual AIV 切分校验详情">
              <span class="pu-cast-op"><i>fx</i> Dual AIV 切分</span>
              <span class="pu-cast-pill-tag">16H → 2×8H (&lt;16H)</span>
              <span class="pu-cast-caret" aria-hidden="true">▾</span>
            </button>`);
        }
      }
      if (diag && diag.triggered && diag.id === 'dma-redundant-move') {
        const prPos = layout.pos.get('value.prob') || layout.pos.get('op.exp');
        const prSz = layout.size.get('value.prob') || layout.size.get('op.exp');
        if (prPos && prSz) {
          const pillX = Math.round(prPos.x + prSz.width * 0.5);
          const pillY = Math.round(prPos.y + prSz.height + 22);
          const isOpen = Boolean(dockView === 'dma-redundant-move');
          parts.push(`
            <button type="button" class="pu-cast-inject${isOpen ? ' is-open' : ''}" data-dma-toggle="1" aria-expanded="${isOpen}" style="left:${pillX}px;top:${pillY}px;" data-tip="点击展开 / 收起 P19 冗余 GM 写回根因详情">
              <span class="pu-cast-op"><i>fx</i> UB→GM→L1 绕行</span>
              <span class="pu-cast-pill-tag">+64 KiB · 重复量化</span>
              <span class="pu-cast-caret" aria-hidden="true">▾</span>
            </button>`);
        }
      }
      if (diag && diag.triggered && diag.id === 'mem-oom') {
        const kvPos = layout.pos.get('value.kv') || layout.pos.get('op.qk');
        const kvSz = layout.size.get('value.kv') || layout.size.get('op.qk');
        if (kvPos && kvSz) {
          const pillX = Math.round(kvPos.x + kvSz.width * 0.5);
          const pillY = Math.round(kvPos.y + kvSz.height + 22);
          const isOpen = Boolean(dockView === 'mem-oom');
          parts.push(`
            <button type="button" class="pu-cast-inject${isOpen ? ' is-open' : ''}" data-oom-toggle="1" aria-expanded="${isOpen}" style="left:${pillX}px;top:${pillY}px;" data-tip="点击展开 / 收起 P36 L0B 容量溢出根因详情">
              <span class="pu-cast-op"><i>fx</i> L0B 容量溢出</span>
              <span class="pu-cast-pill-tag">96 / 64 KiB (+32K)</span>
              <span class="pu-cast-caret" aria-hidden="true">▾</span>
            </button>`);
        }
      }
      diagOverlayLayer.innerHTML = parts.join('');
    }

    focusPassNum.textContent = `P${pad2(p.index)}`;
    renderCaseBar();
    focusPassName.textContent = p.name;
    focusPhasePill.textContent = phaseObj ? phaseObj.label : p.phase;
    focusPassName.dataset.tip = [p.name, phaseObj?.label, p.summary].filter(Boolean).join(' · ');
    focusSummary.textContent = p.summary || '';
    sheetPassLabel.textContent = `P${pad2(p.index)} · ${p.name}`;

    const activeEdges = morphData ? morphData.morphEdges : domain.edges;
    const focusId = state.selectedId || state.hoverId;
    const anyFocus = Boolean(focusId || state.selectedMemoryId || state.hoverMemBlockId || state.hoverDpBlockId);
    const neighbors = getNeighbors(focusId, activeEdges);
    stageEl.classList.toggle('has-focus', anyFocus);
    edgesSvg.classList.toggle('is-front', anyFocus);

    // Reconcile Nodes in place so CSS transitions smoothly animate position, size, and visibility!
    reconcileNodesLayer(domain, layout, focusId, neighbors, morphData);

    // Leaf boxes for obstacle-avoiding orthogonal routing (exclude hidden nodes in morph mode)
    const leafBoxes = domain.nodes
      .filter((n) => !['scope', 'kernel', 'loop'].includes(n.renderKind) && layout.pos.has(n.id) && !morphData?.morphHidden?.has(n.id))
      .map((n) => ({ id: n.id, ...layout.pos.get(n.id), ...layout.size.get(n.id) }));

    for (const header of nodesLayer.querySelectorAll('.is-container header')) {
      const owner = header.closest('[data-node-id]').dataset.nodeId;
      const origin = layout.pos.get(owner);
      if (!origin || morphData?.morphHidden?.has(owner)) continue;
      for (const label of header.children) {
        leafBoxes.push({id: owner, x: origin.x + header.offsetLeft + label.offsetLeft,
          y: origin.y + header.offsetTop + label.offsetTop, width: label.offsetWidth, height: label.offsetHeight});
      }
    }

    layout.routingBoxes = leafBoxes;

    // Official csa-pass-field GraphMarkers (double-chevron >> data arrowhead!)
    const defs = `
      <defs>
        <marker id="csa-edge-data" viewBox="0 0 14 14" refX="12" refY="7" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
          <path d="M8 7 H12" stroke="#131313" stroke-width="2.5" />
          <path d="M3 2 L8 7 L3 12 M7 2 L12 7 L7 12" stroke="#85858b" stroke-width="1.4" stroke-linejoin="miter" fill="none" />
        </marker>
        <marker id="csa-edge-control" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
          <path d="M1 1 L9 5 L1 9" stroke="#85858b" stroke-width="1.5" fill="none" />
        </marker>
        <marker id="csa-edge-taskDependency" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
          <path d="M1 1 L9 5 L1 9" stroke="#85858b" stroke-width="1.5" fill="none" />
        </marker>
        <marker id="csa-edge-memoryBinding" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
          <circle cx="5" cy="5" r="3" fill="#131313" stroke="#58a6ff" stroke-width="1.4" />
        </marker>
        <marker id="csa-edge-lowering" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
          <path d="M1 6 L6 1 L11 6 L6 11Z" fill="#131313" stroke="#aaa" />
        </marker>
      </defs>`;

    const memBusRoutes = buildMemoryBusRoutes(activeEdges, layout.pos, layout.size);
    const edgePaths = activeEdges
      .map((edge) => {
        const candidate = computeEdgePath(edge, layout.pos, layout.size, leafBoxes, memBusRoutes);
        const d = avoidObstacles(candidate, leafBoxes.filter(box => box.id !== edge.source && box.id !== edge.target));
        if (!d) return '';
        const isFocused = Boolean(focusId && (edge.source === focusId || edge.target === focusId));
        const isDimmed = Boolean(focusId && !isFocused);
        const isTouched = domain.touched.has(edge.id);
        const kind = edge.semanticKind || 'data';
        const marker = `url(#csa-edge-${kind === 'lineage' ? 'lowering' : kind})`;
        const isCrossCore = kind === 'control' &&
          ['c2v', 'v2c'].some((pipe) => edge.source === `handoff.${pipe}-push` && edge.target === `handoff.${pipe}-pop`);
        const isDiagCast = edge.id === 'data.q-qk' && state.sim.diagCase === 'frontend-cast' && state.sim.implicitCast && state.passIndex >= 11;
        const cls = ['pu-edge', `kind-${kind}`, isCrossCore ? 'is-xcore' : '', isDiagCast ? 'is-diag-cast' : '', isFocused ? 'is-focused' : '', isDimmed ? 'is-dimmed' : '', isTouched ? 'is-touched' : '']
          .filter(Boolean)
          .join(' ');
        return `<path class="${cls}" data-edge-id="${escHtml(edge.id)}" data-source="${escHtml(edge.source)}" data-target="${escHtml(edge.target)}" d="${d}" marker-end="${marker}"></path>`;
      })
      .join('');

    // 4.5 Render mutually exclusive bottom band (Memory Watermark OR Cross-Core Pipeline, or Morph overlay in morph mode)
    let bandBounds = null;
    let projBeams = '';
    if (IS_MORPH_MODE && (morphData || (morphToggled && !state.showMemBand))) {
      reconcileMorphOverlay(morphData, morphToggled, focusId);
    } else {
      if (morphExitTimer) {
        clearTimeout(morphExitTimer);
        morphExitTimer = null;
      }
      if (state.showMemBand) {
        const bandRes = renderMemoryWatermarkBand(domain, layout, focusId, neighbors);
        bandBounds = bandRes.bandBounds;
        projBeams = bandRes.projBeams;
      } else if (state.showDpBand) {
        const bandRes = renderCrossCorePipelineBand(domain, layout, focusId);
        bandBounds = bandRes.bandBounds;
        projBeams = bandRes.projBeams;
      } else {
        const visibleMemIds = ['memory.l1-l0ab', 'memory.pipe', 'memory.ub', 'memory.l0c', 'memory.qk-pv'].filter((id) =>
          layout.pos.has(id)
        );
        const visibleIsaIds = ['isa.load', 'isa.matmul', 'isa.c2v', 'isa.softmax', 'isa.v2c', 'isa.store'].filter((id) =>
          layout.pos.has(id)
        );
        const scopePos = layout.pos.get('scope.qk-pv');
        const scopeSize = layout.size.get('scope.qk-pv');
        let zonesHtml = '';
        if (visibleMemIds.length) {
          const mb = boundsOf(visibleMemIds, layout.pos, layout.size, { left: 22, right: 22, top: 48, bottom: 18 });
          const zoneX = scopePos ? scopePos.x : mb.x;
          const zoneW = scopeSize ? scopeSize.width : Math.max(mb.width, 720);
          zonesHtml += `
            <div class="pu-mem-band is-summary-zone" style="left:${zoneX}px;top:${mb.y}px;width:${zoneW}px;height:${mb.height}px;pointer-events:none;">
              <div class="pu-mem-band-head">
                <span class="pu-mem-badge">MEMORY OBJECTS</span>
                <button type="button" class="pu-mem-expand-btn" data-expand-mem-band="1">展开 6 层内存水位 ↗</button>
              </div>
            </div>`;
        }
        if (visibleIsaIds.length) {
          const softmax = layout.pos.get('isa.softmax');
          const isSpillActive = state.sim.diagCase === 'backend-spill' && state.passIndex >= 51 && Boolean(softmax);
          const ib = boundsOf(visibleIsaIds, layout.pos, layout.size, { left: 22, right: 22, top: 48, bottom: 18 });
          const zoneX = scopePos ? scopePos.x : ib.x;
          const zoneW = scopeSize ? scopeSize.width : Math.max(ib.width, 720);
          zonesHtml += `
            <div class="pu-mem-band is-summary-zone is-isa-zone${isSpillActive && state.sim.regSpill ? ' is-isa-spill' : ''}" style="left:${zoneX}px;top:${ib.y}px;width:${zoneW}px;height:${ib.height}px;pointer-events:none;">
              <div class="pu-mem-band-head">
                <span class="pu-mem-badge${isSpillActive && state.sim.regSpill ? ' is-warn' : ''}">PTO-ISA INSTRUCTIONS</span>
                <span class="pu-isa-zone-meta${isSpillActive && state.sim.regSpill ? ' is-warn' : ''}">${isSpillActive ? 'qk_pv.pto · isa.softmax' : 'qk_pv.pto · 静态指令分组'}</span>
                <button type="button" class="pu-mem-expand-btn" data-open-isa-drawer="1">查看完整 PTO-ISA (.pto) ↗</button>
              </div>
            </div>`;
          if (isSpillActive) {
            const size = layout.size.get('isa.softmax');
            const center = softmax.x + size.width / 2;
            const top = softmax.y + size.height + 16;
            const dockLeft = diagPanelEl.hidden ? stageEl.clientWidth : diagPanelEl.getBoundingClientRect().left;
            const space = dockLeft - paramsRail.getBoundingClientRect().right - 32;
            const width = Math.min(Math.max(310, space), size.width * 2 + 14);
            zonesHtml += `<section class="pu-isa-spill-strip${state.sim.regSpill ? '' : ' is-repaired'}" aria-label="Softmax 寄存器分配"
              style="left:${center - width / 2}px;top:${top}px;width:${width}px">${renderSpillPanel()}</section>`;
            layout.totalBounds.height = Math.max(layout.totalBounds.height, top + 126 - layout.totalBounds.y);
          }
        }
        memBandLayer.innerHTML = zonesHtml;
      }
    }
    if (bandBounds) {
      layout.totalBounds = {
        x: Math.min(layout.totalBounds.x, bandBounds.x),
        y: layout.totalBounds.y,
        width: Math.max(layout.totalBounds.x + layout.totalBounds.width, bandBounds.x + bandBounds.width) - Math.min(layout.totalBounds.x, bandBounds.x),
        height: bandBounds.y + bandBounds.height - layout.totalBounds.y,
      };
    }

    edgesSvg.innerHTML = defs + edgePaths + projBeams;
    cacheOpGeometry(layout);

    renderParamsPanel();
    renderInspector();
    syncSelectionControl();
    if (state.showIrDrawer) renderIrDrawer();
    if (state.showCodeSplit) renderCodeSplit();
    renderDock();
    if (shouldFit && !focusDiagnostic()) fitToView(morphToggled);
  }

  // ── 6.8 Editorial Precision Fader Parameters Rail (exact UI reused from pass-panel.html) ──
  function renderParamsPanel() {
    if (!paramsRail) return;
    const panelKey = JSON.stringify([state.sim, state.passIndex, state.showMemBand, state.showDpBand, state.showDmaBand]);
    if (paramsRail.dataset.state === panelKey) return;
    paramsRail.dataset.state = panelKey;
    const controls = 'button, input';
    const focusIndex = Array.from(paramsRail.querySelectorAll(controls)).indexOf(document.activeElement);
    const { unroll, stages, qHoist, ubDual, ringHeapLong, memOverlap, redundantDma, headTileM, pipeSlots, dualAiv } = state.sim;
    const uChoices = [1, 2, 4];
    const uIdx = Math.max(0, uChoices.indexOf(unroll));
    const mChoices = [16, 32, 64];
    const mIdx = Math.max(0, mChoices.indexOf(headTileM));
    const tileScale = headTileM / 32;
    const lockSvg =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';

    const pIdx = state.passIndex;
    // Parameter panel fields follow Pass phase (and explicit bottom-band view when open), never diagnostic case ID
    const paramMode = state.showMemBand
      ? 'memory'
      : state.showDpBand
        ? 'pipeline'
        : pIdx <= 18
          ? 'frontend'
          : pIdx <= 22
            ? 'memory'
            : pIdx <= 32
              ? 'pipeline'
              : 'memory';

    if (paramMode === 'frontend') {
      const loopIters = Math.max(1, Math.round(64 / headTileM));
      const domainLabel = pIdx < 11 ? 'Tensor' : 'Tile';
      paramsRail.innerHTML = `
        <div class="poi-params-head">
          <span class="poi-params-title">前端参数 · P${pad2(pIdx)}</span>
          <button type="button" class="poi-params-reset" data-sim-reset="1" data-tip="恢复默认基线">重置</button>
        </div>

        <div class="poi-fader-block">
          <div class="poi-fader-label">Head Tile (M)</div>
          <div class="poi-fader-val">${headTileM}</div>
          <div class="poi-fader-row">
            <button type="button" class="poi-fader-step" aria-label="减小 Head Tile (M)" data-tip="减小 Head Tile (M)" data-sim-step="headTileM" data-dir="-1">−</button>
            <input type="range" class="poi-fader-input" aria-label="Head Tile (M)" data-tip="调节 Head Tile (M)" aria-valuetext="${headTileM}" data-sim-range="headTileM" min="0" max="2" step="1" value="${mIdx}">
            <button type="button" class="poi-fader-step" aria-label="增大 Head Tile (M)" data-tip="增大 Head Tile (M)" data-sim-step="headTileM" data-dir="1">+</button>
          </div>
        </div>

        <div class="poi-fader-block">
          <div class="poi-fader-label">Stages</div>
          <div class="poi-fader-val">${stages}</div>
          <div class="poi-fader-row">
            <button type="button" class="poi-fader-step" aria-label="减小 Stages" data-tip="减小 Stages" data-sim-step="stages" data-dir="-1">−</button>
            <input type="range" class="poi-fader-input" aria-label="Stages" data-tip="调节 Stages" data-sim-range="stages" min="1" max="3" step="1" value="${stages}">
            <button type="button" class="poi-fader-step" aria-label="增大 Stages" data-tip="增大 Stages" data-sim-step="stages" data-dir="1">+</button>
          </div>
        </div>

        <div class="poi-derived-grid">
          <div class="poi-derived-cell">
            <span class="poi-derived-label">qk_hb Iters</span>
            <span class="poi-derived-val">${lockSvg}${loopIters}</span>
          </div>
          <div class="poi-derived-cell">
            <span class="poi-derived-label">Q Tile</span>
            <span class="poi-derived-val">${lockSvg}${headTileM}×512</span>
          </div>
          <div class="poi-derived-cell">
            <span class="poi-derived-label">抽象域</span>
            <span class="poi-derived-val">${lockSvg}${domainLabel}</span>
          </div>
          <div class="poi-derived-cell">
            <span class="poi-derived-label">阶段</span>
            <span class="poi-derived-val">${lockSvg}P${pad2(pIdx)}</span>
          </div>
        </div>

        <p class="poi-sim-verdict">前端降级阶段：64H/${headTileM}（${loopIters} 轮）· ${domainLabel} 域</p>
      `;
    } else if (paramMode === 'memory') {
      const isRaw = pIdx === 33 || pIdx === 34;
      const l1Peak = isRaw ? Math.round(192 * (unroll / 2)) : 160 + (qHoist ? 32 : 0);
      const l0bPeak = isRaw ? Math.round(256 * (unroll / 2) * (stages / 2)) : 32 * stages;
      const l0cPeak = isRaw ? Math.round(160 * (unroll / 2)) : Math.round(32 * stages);
      const ubPeak = Math.round((isRaw ? 274 * (unroll / 2) : 48.8 + (ubDual ? 16 : 0)) * 10) / 10;
      const dmaTransfers = currentDmaTransfers();
      const totalDmaKiB = dmaTransfers.reduce((sum, t) => sum + t.bytesKiB, 0);
      const hasOom = l0bPeak > 64 || l0cPeak > 128 || ubPeak > 192 || ringHeapLong;
      const anyOver = hasOom || memOverlap || redundantDma;
      const verdictTxt = anyOver
        ? `告警：${l0bPeak > 64 ? `L0B ${l0bPeak}/64K ` : ''}${l0cPeak > 128 ? `L0C ${l0cPeak}/128K ` : ''}${ubPeak > 192 ? `UB ${ubPeak}/192K ` : ''}${memOverlap ? 'UB 踩内存/32B 未对齐 ' : ''}${redundantDma ? 'UB→GM→L1 冗余写回 (+64K) ' : ''}${ringHeapLong ? 'Ring Heap 4.6/4.0G 溢出' : ''}`.trim()
        : (qHoist && ubDual
          ? '优化态：Q 常驻 L1 省 24K/step · UB 双槽消除空泡 · 片上直通'
          : (qHoist
            ? 'Q Hoist 已开启：L1 192/512K (38%)，消除 31× MTE2 重复搬运'
            : (ubDual
              ? 'UB Dual Slot 已开启：UB 64.8/192K (34%)，消除串行空泡'
              : '基线稳态：Unroll=2 · Stages=2，片上 V2C 直通无冗余写回')));

      paramsRail.innerHTML = `
        <div class="poi-params-head">
          <span class="poi-params-title">存储与搬运</span>
          <button type="button" class="poi-params-reset" data-sim-reset="1" data-tip="恢复默认基线">重置</button>
        </div>

        <div class="poi-fader-block">
          <div class="poi-fader-label">Unroll</div>
          <div class="poi-fader-val">${unroll}</div>
          <div class="poi-fader-row">
            <button type="button" class="poi-fader-step" aria-label="减小 Unroll" data-tip="减小 Unroll" data-sim-step="unroll" data-dir="-1">−</button>
            <input type="range" class="poi-fader-input" aria-label="Unroll" data-tip="调节 Unroll" aria-valuetext="${unroll}" data-sim-range="unroll" min="0" max="2" step="1" value="${uIdx}">
            <button type="button" class="poi-fader-step" aria-label="增大 Unroll" data-tip="增大 Unroll" data-sim-step="unroll" data-dir="1">+</button>
          </div>
        </div>

        <div class="poi-fader-block">
          <div class="poi-fader-label">Stages</div>
          <div class="poi-fader-val ${stages > 2 ? 'is-over' : ''}">${stages}</div>
          <div class="poi-fader-row">
            <button type="button" class="poi-fader-step" aria-label="减小 Stages" data-tip="减小 Stages" data-sim-step="stages" data-dir="-1">−</button>
            <input type="range" class="poi-fader-input" aria-label="Stages" data-tip="调节 Stages" data-sim-range="stages" min="1" max="3" step="1" value="${stages}">
            <button type="button" class="poi-fader-step" aria-label="增大 Stages" data-tip="增大 Stages" data-sim-step="stages" data-dir="1">+</button>
          </div>
        </div>

        <div class="poi-toggle-list">
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">Q Hoist (L1)</span>
            <button type="button" class="poi-switch" role="switch" aria-label="Q Hoist (L1)" data-tip="切换 Q Hoist (L1)" data-sim-toggle="qHoist" aria-checked="${qHoist}">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">UB Dual Slot</span>
            <button type="button" class="poi-switch" role="switch" aria-label="UB Dual Slot" data-tip="切换 UB Dual Slot" data-sim-toggle="ubDual" aria-checked="${ubDual}">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">冗余 GM 写回</span>
            <button type="button" class="poi-switch" role="switch" aria-label="注入冗余 GM 写回与重复量化" data-tip="模拟 UB→GM→L1 冗余写回与重复量化 (+64 KiB)" data-sim-toggle="redundantDma" aria-checked="${redundantDma}">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">Ring Heap 128K</span>
            <button type="button" class="poi-switch" role="switch" aria-label="Ring Heap 128K 长序列" data-tip="模拟 128K 长上下文触发 PTO2_RING_HEAP 溢出" data-sim-toggle="ringHeapLong" aria-checked="${ringHeapLong}">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">UB 冲突/32B</span>
            <button type="button" class="poi-switch" role="switch" aria-label="UB 踩内存冲突与 32B Stride 告警" data-tip="注入 Staging Buffer 地址重叠与 32B Stride 未对齐" data-sim-toggle="memOverlap" aria-checked="${memOverlap}">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
        </div>

        <div class="poi-derived-grid">
          <div class="poi-derived-cell ${l1Peak > 512 ? 'is-over' : ''}">
            <span class="poi-derived-label">L1 Peak</span>
            <span class="poi-derived-val">${lockSvg}${l1Peak} KiB</span>
          </div>
          <div class="poi-derived-cell ${l0bPeak > 64 ? 'is-over' : 'is-ok'}">
            <span class="poi-derived-label">L0B Peak</span>
            <span class="poi-derived-val">${lockSvg}${l0bPeak} KiB</span>
          </div>
          <div class="poi-derived-cell ${(ubPeak > 192 || memOverlap) ? 'is-over' : 'is-ok'}">
            <span class="poi-derived-label">UB Peak</span>
            <span class="poi-derived-val">${lockSvg}${ubPeak} KiB</span>
          </div>
          <div class="poi-derived-cell ${redundantDma ? 'is-over' : 'is-ok'}">
            <span class="poi-derived-label">单步搬运</span>
            <span class="poi-derived-val">${lockSvg}${totalDmaKiB} KiB</span>
          </div>
        </div>

        <p class="poi-sim-verdict ${anyOver ? 'is-over' : 'is-ok'}">${escHtml(verdictTxt)}</p>
      `;
    } else {
      const { skew, kUnroll, dpFault } = state.sim;
      const effectiveSlots = dpFault === 'slot_backpressure' ? 1 : pipeSlots;
      const isDeadlock = dpFault === 'v2c_deadlock';
      const isSplit = state.passIndex >= 23;
      const isSkewed = isSplit && state.passIndex >= 28 && skew && effectiveSlots >= 2 && !isDeadlock;
      const slotBlocked = isSplit && state.passIndex >= 28 && skew && effectiveSlots < 2;
      const loopIters = Math.max(1, Math.round(64 / headTileM));
      const c2vKiB = Math.round(16 * tileScale);
      const v2cKiB = Math.round(8 * tileScale);
      const pipeBufKiB = (c2vKiB + v2cKiB) * effectiveSlots;
      const totalBeats = !isSplit ? 6 : loopIters === 1 ? 3 : isSkewed ? 4 : 6;
      const splitUnderMin = state.passIndex >= 25 && dualAiv && headTileM / 2 < 16;
      const spanCls = slotBlocked || isDeadlock ? 'is-over' : isSkewed ? 'is-ok' : '';
      const verdictCls = slotBlocked || isDeadlock || splitUnderMin ? 'is-over' : isSkewed ? 'is-ok' : '';
      const verdictTxt = isDeadlock
        ? '死锁告警：V2C 漏 tfree_to_aiv，槽位无法回收'
        : slotBlocked
          ? '单槽反压：slot_num=1 阻塞斜切，需 ≥ 2'
          : splitUnderMin
            ? '切分错误：Dual AIV 单分片 8H < 16 行下限'
            : isSkewed
              ? `64H/${headTileM}（${loopIters} 轮）· 编排 4 拍`
              : `串行态：64H/${headTileM}（${loopIters} 轮）· 编排 ${totalBeats} 拍`;

      paramsRail.innerHTML = `
        <div class="poi-params-head">
          <span class="poi-params-title">参数</span>
          <button type="button" class="poi-params-reset" data-sim-reset="1" data-tip="恢复 IR 默认基线">重置</button>
        </div>

        <div class="poi-fader-block">
          <div class="poi-fader-label">Head Tile (M)</div>
          <div class="poi-fader-val ${splitUnderMin ? 'is-over' : ''}">${headTileM}</div>
          <div class="poi-fader-row">
            <button type="button" class="poi-fader-step" aria-label="减小 Head Tile (M)" data-tip="减小 Head Tile (M)" data-sim-step="headTileM" data-dir="-1">−</button>
            <input type="range" class="poi-fader-input" aria-label="Head Tile (M)" data-tip="调节 Head Tile (M)" aria-valuetext="${headTileM}" data-sim-range="headTileM" min="0" max="2" step="1" value="${mIdx}">
            <button type="button" class="poi-fader-step" aria-label="增大 Head Tile (M)" data-tip="增大 Head Tile (M)" data-sim-step="headTileM" data-dir="1">+</button>
          </div>
        </div>

        <div class="poi-fader-block">
          <div class="poi-fader-label">Pipe Slots</div>
          <div class="poi-fader-val ${slotBlocked ? 'is-over' : ''}">${effectiveSlots}</div>
          <div class="poi-fader-row">
            <button type="button" class="poi-fader-step" aria-label="减小 Pipe Slots" data-tip="减小 Pipe Slots" data-sim-step="pipeSlots" data-dir="-1">−</button>
            <input type="range" class="poi-fader-input" aria-label="Pipe Slots" data-tip="调节 Pipe Slots" data-sim-range="pipeSlots" min="1" max="3" step="1" value="${effectiveSlots}">
            <button type="button" class="poi-fader-step" aria-label="增大 Pipe Slots" data-tip="增大 Pipe Slots" data-sim-step="pipeSlots" data-dir="1">+</button>
          </div>
        </div>

        <div class="poi-toggle-list">
          ${state.showDpBand ? `
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">Skew (P28)</span>
            <button type="button" class="poi-switch" role="switch" aria-label="Skew (P28)" data-tip="切换 Skew (P28)" data-sim-toggle="skew" aria-checked="${skew}">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>` : ''}
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">Dual AIV (P25)</span>
            <button type="button" class="poi-switch" role="switch" aria-label="Dual AIV (P25)" data-tip="切换 Dual AIV (P25)" data-sim-toggle="dualAiv" aria-checked="${dualAiv}">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
          ${state.showDpBand ? `
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">K-Unroll 2×</span>
            <button type="button" class="poi-switch" role="switch" aria-label="K-Unroll 2×" data-tip="切换 K-Unroll 2×" data-sim-toggle="kUnroll" aria-checked="${kUnroll}">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">V2C tfree 握手</span>
            <button type="button" class="poi-switch" role="switch" aria-label="V2C tfree 握手" data-tip="关闭将模拟漏 tfree_to_aiv 触发跨核死锁" data-dp-fault="v2c_deadlock" aria-checked="${!isDeadlock}">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>` : ''}
        </div>

        <div class="poi-derived-grid">
          <div class="poi-derived-cell">
            <span class="poi-derived-label">qk_hb Iters</span>
            <span class="poi-derived-val">${lockSvg}${loopIters}</span>
          </div>
          <div class="poi-derived-cell ${slotBlocked ? 'is-over' : ''}">
            <span class="poi-derived-label">Pipe Buf</span>
            <span class="poi-derived-val">${lockSvg}${pipeBufKiB} KiB</span>
          </div>
          <div class="poi-derived-cell">
            <span class="poi-derived-label">C2V / V2C</span>
            <span class="poi-derived-val">${lockSvg}${c2vKiB}/${v2cKiB} KiB</span>
          </div>
          <div class="poi-derived-cell ${spanCls}">
            <span class="poi-derived-label">Span</span>
            <span class="poi-derived-val">${lockSvg}${totalBeats} 拍</span>
          </div>
        </div>

        <p class="poi-sim-verdict ${verdictCls}">${escHtml(verdictTxt)}</p>
      `;
    }
    if (focusIndex >= 0) paramsRail.querySelectorAll(controls)[focusIndex]?.focus({preventScroll: true});
  }

  // One viewport-level hint also covers controls inside the zoomed graph.
  const tip = document.getElementById('puTooltip');
  const hintTarget = 'button, input, [role="button"], [role="separator"]';
  let hintTimer;
  function hideHint() {
    clearTimeout(hintTimer);
    tip.hidden = true;
  }
  function scheduleHint(event) {
    const target = event.target.closest(hintTarget);
    if (!target || target.contains(event.relatedTarget)) return;
    hideHint();
    hintTimer = setTimeout(() => {
      if (!target.isConnected || target.closest('[inert]')) return;
      const label = target.dataset.tip || target.querySelector('[data-tip]')?.dataset.tip || target.getAttribute('aria-label') || target.textContent.trim();
      if (!label) return;
      tip.textContent = label;
      tip.hidden = false;
      const box = target.getBoundingClientRect();
      tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, box.left + (box.width - tip.offsetWidth) / 2))}px`;
      tip.style.top = `${box.bottom + tip.offsetHeight + 12 < innerHeight ? box.bottom + 6 : Math.max(4, box.top - tip.offsetHeight - 6)}px`;
    }, event.type === 'focusin' ? 150 : 550);
  }
  stageEl.addEventListener('pointerover', scheduleHint);
  stageEl.addEventListener('focusin', scheduleHint);
  for (const type of ['focusout', 'pointerdown', 'pointerleave', 'wheel', 'keydown']) {
    stageEl.addEventListener(type, hideHint, {passive: true});
  }
  stageEl.addEventListener('pointerout', (event) => {
    const target = event.target.closest(hintTarget);
    if (target && !target.contains(event.relatedTarget)) hideHint();
  });

  // ── 7. Right-Side Object Inspector ──
  function inspectorVisible() {
    return state.inspectorOpen && !(narrowScreen.matches && state.showIrDrawer);
  }

  function syncSelectionControl() {
    if (!inspectSelection) return;
    const id = state.selectedId || state.selectionAnchor;
    const memory = lastDomain.memoryDetails?.get(state.selectedMemoryId);
    const title = memory?.label || lastDomain.nodeData.get(id)?.label || id || state.selectedMemoryId;
    inspectSelection.hidden = !title;
    const labelEl = document.getElementById('puSelectionLabel');
    if (labelEl) labelEl.textContent = inspectorVisible() ? `对象检查器 · ${title}` : `查看对象 · ${title}`;
    inspectSelection.dataset.tip = inspectorVisible() ? '收起对象检查器' : '重新查看所选对象';
    inspectSelection.setAttribute('aria-expanded', String(inspectorVisible()));
  }

  function setInspectorBody(html) {
    if (inspBody.dataset.content === html) return;
    inspBody.innerHTML = html;
    inspBody.dataset.content = html;
  }

  function renderInspector() {
    inspectorEl.classList.toggle('is-open', inspectorVisible());
    inspectorEl.inert = !inspectorVisible();
    if (!inspectorVisible() || !lastDomain) return;
    const node = lastDomain.nodes.find((candidate) => candidate.id === state.selectedId);
    const memory = lastDomain.memoryDetails?.get(state.selectedMemoryId);
    const dmaTransfer = state.selectedDmaEdgeId
      ? currentDmaTransfers().find((t) => t.id === state.selectedDmaEdgeId)
      : null;
    const diag = getActiveDiagnostic();
    // Object Inspector stays focused on object metadata & topology; diagnostic summary & actions live inline in the Diagnostics List
    const diagHtml = '';
    const trace = state.selectionAnchor && state.selectionAnchor !== state.selectedId
      ? `<div class="pu-insp-sec"><p class="pu-lineage-note">追踪 <strong>${escHtml(state.selectionAnchor)}</strong>${node ? ` → <strong>${escHtml(node.id)}</strong>` : ''}</p></div>` : '';
    let memoryHtml = '';
    if (memory) {
      const { pillar, space, allocation, step } = memory;
      const offset = step >= 5 ? allocation?.match(/@(\d+(?:\.\d+)?)K\b/)?.[1] : null;
      const bytes = offset === undefined || offset === null ? null : Number(offset) * 1024;
      const offsetLabel = bytes === null ? '此视图无已确认偏移'
        : offset.includes('.') ? `约 ${offset} KiB` : `${offset} KiB · ${bytes.toLocaleString('en-US')} B`;
      const fields = [
        ['对象 ID', pillar.id], ['空间', space], ['分配', allocation || '未知'],
        ['偏移', offsetLabel], ['长度', `${pillar.sizeKiB} KiB`],
        ['静态生命周期', `${pillar.startRow}–${pillar.endRow} · 程序位置`],
        ['来源', pillar.origin || '内存水位数据'],
      ];
      if (state.sim.memOverlap && pillar.col === 'Vec' && (pillar.id === 'lv.vs3' || pillar.id === 'lv.vt0' || pillar.id === 'lv.vt2')) {
        fields.push(['地址冲突校验', '⚠ UB @16K–32K 与邻近 Staging 生命周期重叠']);
        if (pillar.id === 'lv.vs3') fields.push(['32B Stride 校验', '⚠ 行步长 20B ≠ 32B 对齐（建议 Padding 至 32B）']);
      }
      memoryHtml = `<div class="pu-insp-sec"><h4>${escHtml(pillar.label)}</h4>
        <dl class="pu-kv">${fields.map(([key, value]) => `<dt>${key}</dt><dd>${escHtml(value)}</dd>`).join('')}</dl></div>`;
    }
    let dmaHtml = '';
    if (dmaTransfer) {
      const dmaFields = [
        ['搬运路径', `${dmaTransfer.from} → ${dmaTransfer.to}`],
        ['硬件引擎', dmaTransfer.engine],
        ['张量形态', dmaTransfer.tensor],
        ['Layout 变换', dmaTransfer.layout],
        ['单步搬运量', `${dmaTransfer.bytesKiB} KiB`],
        ['优化诊断', dmaTransfer.optLabel || 'PASS · 片上直通无冗余搬运'],
      ];
      dmaHtml = `<div class="pu-insp-sec"><h4>数据搬运路径 · ${escHtml(dmaTransfer.id)}</h4>
        <dl class="pu-kv">${dmaFields.map(([k, v]) => `<dt>${escHtml(k)}</dt><dd>${escHtml(v)}</dd>`).join('')}</dl>
        <p class="pu-lineage-note" style="margin-top:8px;">${escHtml(dmaTransfer.detail)}</p></div>`;
    }
    if (!node) {
      const pass = `P${pad2(state.passIndex)}`;
      const message = (memory || dmaTransfer) ? '' : `<div class="pu-insp-sec"><p class="pu-lineage-note">${pass} 无已确认的对应对象。</p></div>`;
      setInspectorBody(diagHtml + trace + dmaHtml + memoryHtml + message);
      return;
    }

    const upstream = lastDomain.edges
      .filter((e) => e.target === node.id)
      .map((e) => lastDomain.nodeData.get(e.source))
      .filter(Boolean);
    const downstream = lastDomain.edges
      .filter((e) => e.source === node.id)
      .map((e) => lastDomain.nodeData.get(e.target))
      .filter(Boolean);
    const deltaReasons = lastDomain.reasons.get(node.id) || [];

    const badgeChar =
      node.renderKind === 'op' ? 'fx' : node.renderKind === 'handoff' ? '⇄' : node.renderKind === 'memory' ? 'M' : node.renderKind === 'tensor' ? 'T' : '›_';

    const attrs = [
      ['对象 ID', node.id],
      ['类型', node.semanticKind || node.renderKind],
    ];
    if (node.role) attrs.push(['语义角色', node.role]);
    if (node.attributes?.shape) attrs.push(['Shape', node.attributes.shape.join(' × ')]);
    if (node.attributes?.dtype) attrs.push(['Dtype', node.attributes.dtype]);
    if (node.attributes?.domain) attrs.push(['抽象层级', node.attributes.domain]);
    if (diag && diag.nodes.includes(node.id)) {
      for (const pair of diag.inspectorAttrs) attrs.push(pair);
    }

    setInspectorBody(`
      ${diagHtml}
      <div class="pu-insp-title">
        <span class="pu-insp-badge kind-${escHtml(node.renderKind)}" aria-hidden="true">${node.renderKind === 'tensor' ? renderTensorSvg(node, 68, window.PtoTensorRoleGlyph.minHeight(3), true) : badgeChar}</span>
        <div>
          <h3>${escHtml(node.label)}</h3>
          <small>${escHtml(node.id)} · P${pad2(state.passIndex)}</small>
        </div>
      </div>

      ${trace}
      ${dmaHtml}
      ${memoryHtml}
      <div class="pu-insp-sec">
        <h4>对象属性</h4>
        <dl class="pu-kv">${attrs.map(([k, v]) => `<dt>${escHtml(k)}</dt><dd>${escHtml(v)}</dd>`).join('')}</dl>
      </div>

      ${
        deltaReasons.length
          ? `<div class="pu-insp-sec">
              <h4>本 Pass (P${pad2(state.passIndex)}) 变更</h4>
              <ul class="pu-delta-list">${deltaReasons.map((r) => `<li>${escHtml(r)}</li>`).join('')}</ul>
            </div>`
          : ''
      }

      ${
        upstream.length
          ? `<div class="pu-insp-sec">
              <h4>上游输入 (${upstream.length})</h4>
              <div class="pu-neighbor-list">${upstream.map((u) => `<button class="pu-neighbor-chip" data-jump-node="${escHtml(u.id)}">← ${escHtml(u.label)}</button>`).join('')}</div>
            </div>`
          : ''
      }

      ${
        downstream.length
          ? `<div class="pu-insp-sec">
              <h4>下游去向 (${downstream.length})</h4>
              <div class="pu-neighbor-list">${downstream.map((d) => `<button class="pu-neighbor-chip" data-jump-node="${escHtml(d.id)}">${escHtml(d.label)} →</button>`).join('')}</div>
            </div>`
          : ''
      }

      <div class="pu-insp-sec">
        <h4>关联视角联动</h4>
        <div class="pu-insp-actions">
          <button class="pu-insp-link" data-insp-open="dsl">看 Python DSL</button>
          <button class="pu-insp-link" data-insp-open="ir">看 IR 源码</button>
          <button class="pu-insp-link" data-insp-open="memory">看内存水位</button>
          <button class="pu-insp-link" data-insp-open="dma">看数据搬运</button>
          <button class="pu-insp-link" data-insp-open="datapath">看跨核流水</button>
        </div>
      </div>
    `);
  }

  // ── 8. Infinite Canvas Pan & Zoom ──
  let zoomFrame = 0, zoomGoal = null;
  function cancelCameraGlide() {
    cancelAnimationFrame(zoomFrame);
    zoomGoal = null;
    if (cameraGlideTimer) {
      clearTimeout(cameraGlideTimer);
      cameraGlideTimer = null;
    }
    viewportEl.classList.remove('is-camera-gliding');
  }

  let zoomNodes = [], zoomEdges = [];
  let opDetail = 1, opTarget = null, opFrame = 0;
  function cacheOpGeometry(layout) {
    const slots = new Map();
    zoomNodes = [...nodesLayer.querySelectorAll('.pu-zoom-op')].map(face => {
      const el = face.parentElement;
      const id = el.dataset.nodeId;
      const {x} = layout.pos.get(id), {width, height} = layout.size.get(id);
      const slot = {el, x, width, inset: (width - 2 * height) / 2};
      slots.set(id, slot);
      return slot;
    });
    // Keep the routed middle fixed. Only horizontal port stubs change as a capsule opens.
    function shift(slot, point) {
      if (!slot) return 0;
      if (Math.abs(point.x - slot.x) < 1) return slot.inset;
      if (Math.abs(point.x - slot.x - slot.width) < 1) return -slot.inset;
      return 0;
    }
    zoomEdges = [];
    for (const el of edgesSvg.querySelectorAll('path[data-edge-id]')) {
      const src = slots.get(el.dataset.source), dst = slots.get(el.dataset.target);
      if (!src && !dst) continue;
      const start = el.getPointAtLength(0), end = el.getPointAtLength(el.getTotalLength());
      const dx1 = shift(src, start), dx2 = shift(dst, end);
      if (dx1 || dx2) zoomEdges.push({el, start, end, dx1, dx2, path: el.getAttribute('d')});
    }
    if (opTarget === null) opDetail = Math.round(state.scale * 100) >= 60 ? 1 : 0;
    paintOpGeometry(opDetail);
    syncOpGeometry();
  }

  function syncOpGeometry() {
    const target = Math.round(state.scale * 100) >= 60 ? 1 : 0;
    if (target === opTarget) return;
    opTarget = target;
    cancelAnimationFrame(opFrame);
    const from = opDetail;
    if (reducedMotion.matches || from === target) {
      paintOpGeometry(target);
      return;
    }
    const start = performance.now();
    function advance(now) {
      const t = Math.min(1, (now - start) / 160);
      paintOpGeometry(t === 1 ? target : from + (target - from) * t * t * (3 - 2 * t));
      if (t < 1) opFrame = requestAnimationFrame(advance);
    }
    opFrame = requestAnimationFrame(advance);
  }

  function paintOpGeometry(detail) {
    opDetail = detail;
    viewportEl.style.setProperty('--op-detail', detail);
    for (const {el, x, width, inset} of zoomNodes) {
      const pad = inset * (1 - detail);
      el.style.left = (x + pad) + 'px';
      el.style.width = (width - 2 * pad) + 'px';
    }
    for (const {el, start, end, dx1, dx2, path} of zoomEdges) {
      let d = path;
      if (detail < 1 && dx1) d = `M ${start.x + dx1 * (1 - detail)} ${start.y} L${path.slice(1)}`;
      if (detail < 1 && dx2) d += ` H ${end.x + dx2 * (1 - detail)}`;
      el.setAttribute('d', d);
    }
  }

  function applyTransform() {
    syncOpGeometry();
    viewportEl.style.transform = `translate(${state.tx}px, ${state.ty}px) scale(${state.scale})`;
    zoomReadout.textContent = `${Math.round(state.scale * 100)}%`;
    viewportEl.classList.toggle('is-overview', state.scale < 0.65);
    viewportEl.style.setProperty('--canvas-scale', state.scale);
  }

  const narrowScreen = window.matchMedia('(max-width: 720px)');
  narrowScreen.addEventListener('change', () => {
    if (lastDomain) { renderInspector(); syncSelectionControl(); }
  });

  function focusDiagnostic() {
    const diag = getActiveDiagnostic();
    if (!diag?.triggered && !(diag?.id === 'backend-spill' && memBandLayer.querySelector('.pu-isa-spill-strip'))) return false;
    const pos = lastLayout.pos.get(diag.primaryNode);
    const size = lastLayout.size.get(diag.primaryNode);
    if (!pos || !size) return false;
    const stage = stageEl.getBoundingClientRect();
    const left = Math.max(0, paramsRail.getBoundingClientRect().right - stage.left);
    const right = diagPanelEl.hidden ? stage.width : diagPanelEl.getBoundingClientRect().left - stage.left;
    const bottom = focusPassNum.parentElement.getBoundingClientRect().top - stage.top;
    const available = dockView
      ? Math.min(bottom, dmaDock.getBoundingClientRect().top - stage.top - 24)
      : bottom;
    const x = right > left ? (left + right) / 2 : stage.width / 2;
    const y = diag.id === 'backend-spill'
      ? Math.max(138, Math.min(available / 2, available - 458))
      : Math.max(58 + size.height / 2, (available + 46) / 2);
    cancelCameraGlide();
    state.scale = 1;
    state.tx = Math.round(x - pos.x - size.width / 2);
    state.ty = Math.round(y - pos.y - size.height / 2);
    // Keep the highlighted hardware event inside the unobstructed canvas.
    if (diag.id === 'sync-deadlock' || diag.id === 'dma-redundant-move') {
      const slot = memBandLayer.querySelector(diag.id === 'sync-deadlock' ? '.is-transfer.is-deadlock' : '.pu-dma-gm-spill');
      if (slot) {
        const transform = new DOMMatrix(getComputedStyle(viewportEl).transform);
        const bounds = slot.getBoundingClientRect();
        const slotX = (bounds.left - stage.left - transform.e) / transform.a;
        const slotBottom = (bounds.bottom - stage.top - transform.f) / transform.d;
        state.tx += Math.max(0, Math.ceil(left + 32 - state.tx - slotX));
        state.ty -= Math.max(0, Math.ceil(state.ty + slotBottom - bottom + 24));
      }
    }
    applyTransform();
    return true;
  }

  function fitToView(animate = false) {
    if (!lastLayout) return;
    cancelCameraGlide();
    if (animate && !reducedMotion.matches) {
      viewportEl.classList.add('is-camera-gliding');
      cameraGlideTimer = setTimeout(cancelCameraGlide, 560);
    }

    const stage = stageEl.getBoundingClientRect();
    const caption = focusPassNum.parentElement.getBoundingClientRect();
    const toolbar = stageEl.querySelector('.pu-top-right-bar').getBoundingClientRect();
    const { x, y, width: graphWidth, height: graphHeight } = lastLayout.totalBounds;
    const centerY = state.showIrDrawer ? (toolbar.bottom + caption.top) / 2 : stage.top + stage.height / 2;
    const bottom = caption.top - 12;
    const top = toolbar.bottom + 12;
    const gap = 12;
    // The controls float above the canvas. Keep their natural sizes and
    // avoid shrinking the overview into the gap between them.
    const params = paramsRail.getBoundingClientRect();
    const rightPanel = (diagPanelEl.hidden ? inspectorEl : diagPanelEl).getBoundingClientRect();
    const left = params.width ? params.right - stage.left + gap : gap;
    const right = rightPanel.width ? rightPanel.left - stage.left - gap : stage.width - gap;
    const width = Math.max(right - left, stage.width * .62);
    const height = Math.max(120, 2 * Math.min(centerY - top, bottom - centerY));
    const scale = Math.min(width / graphWidth, height / graphHeight, 1.08);
    state.scale = scale;
    state.tx = (width > right - left ? stage.width : left + right) / 2 - (x + graphWidth / 2) * scale;
    state.ty = centerY - stage.top - (y + graphHeight / 2) * scale;
    applyTransform();
  }

  function zoomBy(factor, cx, cy) {
    const rect = stageEl.getBoundingClientRect();
    const nodePos = lastLayout?.pos.get(state.selectedId);
    const nodeSize = lastLayout?.size.get(state.selectedId);
    const selectedX = nodePos && nodeSize ? state.tx + (nodePos.x + nodeSize.width / 2) * state.scale : -1;
    const selectedY = nodePos && nodeSize ? state.ty + (nodePos.y + nodeSize.height / 2) * state.scale : -1;
    const selectionInView = selectedX >= 0 && selectedX <= rect.width && selectedY >= 0 && selectedY <= rect.height;
    const px = cx !== undefined ? cx - rect.left : selectionInView ? selectedX : rect.width / 2;
    const py = cy !== undefined ? cy - rect.top : selectionInView ? selectedY : rect.height / 2;
    const origin = {scale: state.scale, tx: state.tx, ty: state.ty};
    const base = zoomGoal || origin;
    const nextScale = Math.min(2.2, Math.max(Math.min(.14, base.scale), base.scale * factor));
    const ratio = nextScale / base.scale;
    const goal = {scale: nextScale, tx: px - (px - base.tx) * ratio, ty: py - (py - base.ty) * ratio};
    cancelCameraGlide();
    zoomGoal = goal;
    const start = performance.now();
    function advance(now) {
      const t = reducedMotion.matches ? 1 : Math.min(1, (now - start) / 140);
      const mix = 1 - (1 - t) ** 3;
      for (const key of ['scale', 'tx', 'ty']) state[key] = origin[key] + (goal[key] - origin[key]) * mix;
      applyTransform();
      if (t < 1) zoomFrame = requestAnimationFrame(advance);
      else zoomGoal = null;
    }
    advance(start);
  }

  let dragging = false, dragMoved = false, startX = 0, startY = 0, startTx = 0, startTy = 0;

  if (castPopoverHost) {
    castPopoverHost.addEventListener('click', (e) => {
      if (e.target.closest('[data-spill-toggle]')) {
        toggleDock('backend-spill');
        return;
      }
      if (e.target.closest('[data-spill-repair]')) {
        state.sim.regSpill = !state.sim.regSpill;
        buildPassRail();
        render(false);
        return;
      }
      if (e.target.closest('[data-spill-open-pto]')) {
        dockView = null;
        state.irDrawerTab = 'pto';
        selectObject('isa.softmax', null, null, null, false);
        toggleIrDrawer(true);
        render(false);
        return;
      }
      const closeBtn = e.target.closest('[data-cast-close]');
      if (closeBtn) {
        e.stopPropagation();
        stopMorphAnim();
        dockView = null;
        render(false);
        return;
      }
      const playBtn = e.target.closest('[data-morph-play]');
      if (playBtn) {
        e.stopPropagation();
        if (morphPlaying) { stopMorphAnim(); refreshMorphModalInPlace(); }
        else startMorphAnim();
        return;
      }
      const jumpBtn = e.target.closest('[data-morph-jump]');
      if (jumpBtn) {
        e.stopPropagation();
        stopMorphAnim();
        morphT = Number(jumpBtn.dataset.morphJump) / 100;
        refreshMorphModalInPlace();
        return;
      }
      const cellEl = e.target.closest('.pu-morph-cell');
      if (cellEl) {
        e.stopPropagation();
        morphHoverCell = { r: Number(cellEl.dataset.mr), c: Number(cellEl.dataset.mc) };
        refreshMorphModalInPlace();
        return;
      }
      const stepBtn = e.target.closest('[data-cast-step]');
      if (stepBtn) {
        e.stopPropagation();
        stopMorphAnim();
        state.sim.castStep = stepBtn.dataset.castStep;
        render(false);
        return;
      }
      const dmaClose = e.target.closest('[data-dma-close]');
      if (dmaClose) {
        e.stopPropagation();
        dockView = null;
        render(false);
        return;
      }
      const dmaFix = e.target.closest('[data-diag-dma-fix]');
      if (dmaFix) {
        e.stopPropagation();
        state.sim.redundantDma = false;
        if (state.selectedDmaEdgeId === 'dma.redundant-gm') state.selectedDmaEdgeId = null;
        transitionDmaPopover(true);
        buildPassRail();
        render(false);
        return;
      }
      const dmaReplay = e.target.closest('[data-diag-dma-replay]');
      if (dmaReplay) {
        e.stopPropagation();
        state.sim.redundantDma = true;
        transitionDmaPopover(false);
        buildPassRail();
        render(false);
        return;
      }
      const dmaDsl = e.target.closest('[data-dma-open-dsl]');
      if (dmaDsl) {
        e.stopPropagation();
        dockView = null;
        selectObject('op.exp', null, null, null, false);
        toggleCodeSplit(true);
        render(false);
        return;
      }
      const dmaIr = e.target.closest('[data-dma-open-ir]');
      if (dmaIr) {
        e.stopPropagation();
        dockView = null;
        state.irDrawerTab = 'ir';
        selectObject('op.exp', null, null, null, false);
        toggleIrDrawer(true);
        render(false);
        return;
      }
      const detailClose = e.target.closest('[data-detail-close]');
      if (e.target.closest('[data-sync-toggle]')) {
        e.stopPropagation();
        if (state.sim.dpFault === 'v2c_deadlock') fixActiveDiagCase();
        else {
          state.sim.dpFault = 'v2c_deadlock';
          buildPassRail();
          render(false);
        }
        return;
      }
      if (detailClose) {
        e.stopPropagation();
        dockView = null;
        render(false);
        return;
      }
      const oomFix = e.target.closest('[data-diag-oom-fix]');
      if (oomFix) {
        e.stopPropagation();
        state.sim.stages = 2;
        if (state.selectedMemoryId === 'lv.r_s2') state.selectedMemoryId = 'lv.r1';
        buildPassRail();
        render(false);
        return;
      }
      const oomReplay = e.target.closest('[data-diag-oom-replay]');
      if (oomReplay) {
        e.stopPropagation();
        state.sim.stages = 3;
        state.selectedMemoryId = 'lv.r_s2';
        buildPassRail();
        render(false);
        return;
      }
      const oomDsl = e.target.closest('[data-oom-open-dsl]');
      if (oomDsl) {
        e.stopPropagation();
        dockView = null;
        selectObject('op.qk', null, null, null, false);
        toggleCodeSplit(true);
        render(false);
        return;
      }
      const p36Ir = e.target.closest('[data-oom-open-ir], [data-sync-ir]');
      if (p36Ir) {
        e.stopPropagation();
        dockView = null;
        state.irDrawerTab = 'ir';
        selectObject(p36Ir.hasAttribute('data-sync-ir') ? 'handoff.v2c-push' : 'op.qk', null, null, null, false);
        toggleIrDrawer(true);
        render(false);
        return;
      }
      const splitClose = e.target.closest('[data-split-close]');
      if (splitClose) {
        e.stopPropagation();
        dockView = null;
        render(false);
        return;
      }
      const splitFix = e.target.closest('[data-diag-split-fix]');
      if (splitFix) {
        e.stopPropagation();
        state.sim.headTileM = 32;
        transitionSplitPopover(true);
        buildPassRail();
        render(false);
        return;
      }
      const splitReplay = e.target.closest('[data-diag-split-replay]');
      if (splitReplay) {
        e.stopPropagation();
        state.sim.headTileM = 16;
        transitionSplitPopover(false);
        buildPassRail();
        render(false);
        return;
      }
      const splitDsl = e.target.closest('[data-split-open-dsl]');
      if (splitDsl) {
        e.stopPropagation();
        dockView = null;
        selectObject('op.rowsum');
        toggleCodeSplit(true);
        render(false);
        return;
      }
      const splitIr = e.target.closest('[data-split-open-ir]');
      if (splitIr) {
        e.stopPropagation();
        dockView = null;
        state.irDrawerTab = 'ir';
        selectObject('op.rowsum');
        toggleIrDrawer(true);
        render(false);
        return;
      }
      const serialClose = e.target.closest('[data-serial-close]');
      if (serialClose) {
        e.stopPropagation();
        dockView = null;
        render(false);
        return;
      }
      const serialFix = e.target.closest('[data-diag-serial-fix]');
      if (serialFix) {
        e.stopPropagation();
        state.sim.serialLoop = false;
        transitionSerialPopover(true);
        buildPassRail();
        render(false);
        return;
      }
      const serialReplay = e.target.closest('[data-diag-serial-replay]');
      if (serialReplay) {
        e.stopPropagation();
        state.sim.serialLoop = true;
        transitionSerialPopover(false);
        buildPassRail();
        render(false);
        return;
      }
      const serialDsl = e.target.closest('[data-serial-open-dsl]');
      if (serialDsl) {
        e.stopPropagation();
        dockView = null;
        selectObject('op.qk');
        toggleCodeSplit(true);
        render(false);
        return;
      }
      const serialIr = e.target.closest('[data-serial-open-ir]');
      if (serialIr) {
        e.stopPropagation();
        dockView = null;
        state.irDrawerTab = 'ir';
        selectObject('op.qk');
        toggleIrDrawer(true);
        render(false);
        return;
      }
      const fixBtn = e.target.closest('[data-diag-cast-fix]');
      if (fixBtn) {
        e.stopPropagation();
        stopMorphAnim();
        dockView = null;
        fixActiveDiagCase();
        return;
      }
      const castBtn = e.target.closest('[data-diag-cast-ir]');
      if (!castBtn) return;
      e.stopPropagation();
      stopMorphAnim();
      state.irDrawerTab = 'ir';
      dockView = null;
      selectObject('op.qk');
      toggleIrDrawer(true);
      render(false);
    });
    castPopoverHost.addEventListener('input', (e) => {
      const scrub = e.target.closest('[data-morph-scrub]');
      if (!scrub) return;
      stopMorphAnim();
      morphT = Number(scrub.value) / 100;
      refreshMorphModalInPlace();
    });
    castPopoverHost.addEventListener('mouseover', (e) => {
      const cellEl = e.target.closest('.pu-morph-cell');
      if (!cellEl) return;
      const r = Number(cellEl.dataset.mr), c = Number(cellEl.dataset.mc);
      if (r !== morphHoverCell.r || c !== morphHoverCell.c) {
        morphHoverCell = { r, c };
        refreshMorphModalInPlace();
      }
    });
  }

  if (diagOverlayLayer) {
    diagOverlayLayer.addEventListener('click', (e) => {
      if (e.target.closest('[data-dma-toggle], [data-oom-toggle], [data-split-toggle], [data-serial-toggle], [data-cast-toggle]')) {
        e.stopPropagation();
        toggleDock(state.sim.diagCase);
      }
    });
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, .pu-dma-dock, .pu-isa-spill-strip, .pu-right-dock, .pu-swimlane-card, .pu-cast-inject, .pu-cast-data-popover, .pu-node.is-interactive, .pu-mem-block, .pu-mem-expand-btn, [data-expand-mem-band], [data-open-isa-drawer], [data-dp-block-id], .poi-params-rail, .pu-scenes, .pu-pass-rail, .pu-ir-drawer, .pu-zoom-tools, .pu-inspector, .pu-overlay-backdrop')) return;
    cancelCameraGlide();
    dragging = true;
    dragMoved = false;
    startX = e.clientX;
    startY = e.clientY;
    startTx = state.tx;
    startTy = state.ty;
    stageEl.classList.add('is-panning');
    stageEl.setPointerCapture(e.pointerId);
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true;
    state.tx = startTx + dx;
    state.ty = startTy + dy;
    applyTransform();
  });

  stageEl.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    stageEl.classList.remove('is-panning');
    if (!dragMoved && (state.selectionAnchor || state.selectedMemoryId)) {
      selectObject(null);
      render(false);
    }
  });

  stageEl.addEventListener('dblclick', (e) => {
    if (!e.target.closest('button, .pu-dma-dock, [data-liquid-glass], .pu-node.is-interactive')) fitToView();
  });

  stageEl.addEventListener('wheel', (e) => {
    if (e.target.closest('button, .pu-dma-dock, .pu-isa-spill-strip, .pu-right-dock, .pu-swimlane-card, .pu-cast-data-popover, .poi-params-rail, .pu-ir-drawer, .pu-inspector, .pu-pass-rail, .pu-overlay-backdrop, .pu-zoom-tools')) return;
    e.preventDefault();
    if (!e.deltaY || (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY))) return;
    // Wheel and trackpad already deliver a stream. Apply each delta at the pointer
    // without replaying an unfinished button zoom or scheduling motion after release.
    cancelCameraGlide();
    const box = stageEl.getBoundingClientRect();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.height : 1;
    const delta = Math.max(-180, Math.min(180, e.deltaY * unit));
    const gain = e.ctrlKey ? .009 : .0014;
    const next = Math.min(2.2, Math.max(Math.min(.14, state.scale), state.scale * Math.exp(-delta * gain)));
    const ratio = next / state.scale;
    const x = e.clientX - box.left, y = e.clientY - box.top;
    state.tx = x - (x - state.tx) * ratio;
    state.ty = y - (y - state.ty) * ratio;
    state.scale = next;
    applyTransform();
  }, { passive: false });

  nodesLayer.addEventListener('click', (e) => {
    const el = e.target.closest('.pu-node.is-interactive');
    if (!el) return;
    e.stopPropagation();
    const id = el.dataset.nodeId;
    selectObject(id);
    if (id.startsWith('isa.')) {
      state.irDrawerTab = 'pto';
      if (!state.showIrDrawer) toggleIrDrawer(true);
    }
    render(false);
  });

  stageEl.addEventListener('keydown', (event) => {
    const target = event.target.closest('.pu-node[role="button"], .pu-mem-block[role="button"], [data-dp-block-id][role="button"]');
    if (!target || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    target.click();
  });

  // Reliable hover tracking via stage pointermove (never gets stuck when innerHTML re-renders or hovering blank gaps!)
  stageEl.addEventListener('pointermove', (e) => {
    if (dragging) return;
    const dpBlk = e.target.closest('[data-dp-block-id]');
    if (dpBlk) {
      const id = dpBlk.dataset.dpNode || null;
      const bid = dpBlk.dataset.dpBlockId || null;
      if (state.hoverId !== id || state.hoverDpBlockId !== bid) {
        state.hoverId = id;
        state.hoverDpBlockId = bid;
        state.hoverMemBlockId = null;
        render(false);
      }
      return;
    }
    const memBlk = e.target.closest('.pu-mem-block');
    if (memBlk) {
      const id = memBlk.dataset.memNode || null;
      const bid = memBlk.dataset.memBlockId || null;
      if (state.hoverId !== id || state.hoverMemBlockId !== bid) {
        state.hoverId = id;
        state.hoverMemBlockId = bid;
        state.hoverDpBlockId = null;
        render(false);
      }
      return;
    }
    const graphNode = e.target.closest('.pu-node.is-interactive');
    if (graphNode) {
      const id = graphNode.dataset.nodeId || null;
      if (state.hoverId !== id || state.hoverMemBlockId !== null || state.hoverDpBlockId !== null) {
        state.hoverId = id;
        state.hoverMemBlockId = null;
        state.hoverDpBlockId = null;
        render(false);
      }
      return;
    }
    if (state.hoverId !== null || state.hoverMemBlockId !== null || state.hoverDpBlockId !== null) {
      state.hoverId = null;
      state.hoverMemBlockId = null;
      state.hoverDpBlockId = null;
      render(false);
    }
  });

  stageEl.addEventListener('pointerleave', () => {
    if (state.hoverId !== null || state.hoverMemBlockId !== null || state.hoverDpBlockId !== null) {
      state.hoverId = null;
      state.hoverMemBlockId = null;
      state.hoverDpBlockId = null;
      render(false);
    }
  });

  // Bidirectional click on Memory Watermark / Cross-Core Pipeline / Expand button
  memBandLayer.addEventListener('click', (e) => {
    const expandBtn = e.target.closest('[data-expand-mem-band]');
    if (expandBtn) {
      e.stopPropagation();
      setBottomBand('memory');
      return;
    }
    const openIsaBtn = e.target.closest('[data-open-isa-drawer]');
    if (openIsaBtn) {
      e.stopPropagation();
      state.irDrawerTab = 'pto';
      toggleIrDrawer(true);
      return;
    }
    const dpBlk = e.target.closest('[data-dp-block-id]');
    if (dpBlk) {
      e.stopPropagation();
      const id = dpBlk.dataset.dpNode || null;
      if (!id) return;
      selectObject(id, null, dpBlk.dataset.dpBlockId);
      render(false);
      return;
    }
    if (e.target.closest('[data-spill-toggle]')) {
      toggleDock('backend-spill');
      return;
    }
    const dmaCard = e.target.closest('[data-dma-id]');
    if (dmaCard) {
      e.stopPropagation();
      selectObject(dmaCard.dataset.dmaNode || null, null, null, dmaCard.dataset.dmaId);
      render(false);
      return;
    }
    const blk = e.target.closest('.pu-mem-block');
    if (!blk) return;
    e.stopPropagation();
    selectObject(blk.dataset.memNode || null, blk.dataset.memBlockId);
    render(false);
  });

  paramsRail.addEventListener('click', (e) => {
    const reset = e.target.closest('[data-sim-reset]');
    if (reset) {
      state.sim = { unroll: 2, stages: 2, qHoist: false, ubDual: false, ringHeapLong: false, memOverlap: false, headTileM: 32, pipeSlots: 2, skew: true, dualAiv: true, kUnroll: true, dpFault: null, diagCase: state.sim.diagCase, serialLoop: false, redundantDma: false, implicitCast: false, regSpill: false };
      render(false);
      return;
    }
    const faultBtn = e.target.closest('[data-dp-fault]');
    if (faultBtn) {
      const f = faultBtn.dataset.dpFault;
      state.sim.dpFault = state.sim.dpFault === f ? null : f;
      render(false);
      return;
    }
    const stepBtn = e.target.closest('[data-sim-step]');
    if (stepBtn) {
      const key = stepBtn.dataset.simStep;
      const dir = Number(stepBtn.dataset.dir);
      if (key === 'unroll') {
        const uChoices = [1, 2, 4];
        const nextIdx = Math.max(0, Math.min(2, uChoices.indexOf(state.sim.unroll) + dir));
        state.sim.unroll = uChoices[nextIdx];
      } else if (key === 'stages') {
        state.sim.stages = Math.max(1, Math.min(3, state.sim.stages + dir));
      } else if (key === 'headTileM') {
        const mChoices = [16, 32, 64];
        const nextIdx = Math.max(0, Math.min(2, mChoices.indexOf(state.sim.headTileM) + dir));
        state.sim.headTileM = mChoices[nextIdx];
      } else if (key === 'pipeSlots') {
        state.sim.dpFault = null;
        state.sim.pipeSlots = Math.max(1, Math.min(3, state.sim.pipeSlots + dir));
      }
      render(false);
      return;
    }
    const tog = e.target.closest('[data-sim-toggle]');
    if (tog) {
      const key = tog.dataset.simToggle;
      state.sim[key] = !state.sim[key];
      render(false);
    }
  });

  paramsRail.addEventListener('input', (event) => {
    const input = event.target.closest('[data-sim-range]');
    if (!input) return;
    const choices = {headTileM: [16, 32, 64], unroll: [1, 2, 4]};
    const value = choices[input.dataset.simRange]?.[input.value] ?? input.value;
    input.setAttribute('aria-valuetext', value);
    input.closest('.poi-fader-block').querySelector('.poi-fader-val').textContent = value;
  });
  paramsRail.addEventListener('change', (e) => {
    const rng = e.target.closest('[data-sim-range]');
    if (!rng) return;
    const key = rng.dataset.simRange;
    if (key === 'unroll') {
      state.sim.unroll = [1, 2, 4][Number(rng.value)] || 2;
    } else if (key === 'stages') {
      state.sim.stages = Number(rng.value) || 2;
    } else if (key === 'headTileM') {
      state.sim.headTileM = [16, 32, 64][Number(rng.value)] || 32;
    } else if (key === 'pipeSlots') {
      state.sim.pipeSlots = Number(rng.value) || 2;
    }
    render(false);
  });

  inspClose.addEventListener('click', () => {
    state.inspectorOpen = false;
    render(false);
    if (inspectSelection) inspectSelection.focus();
  });

  if (inspectSelection) {
    inspectSelection.addEventListener('click', () => {
      const open = !inspectorVisible();
      if (open && narrowScreen.matches && state.showIrDrawer) toggleIrDrawer(false);
      state.inspectorOpen = open;
      render(false);
      if (state.inspectorOpen) inspClose.focus();
    });
  }

  inspBody.addEventListener('click', (e) => {
    const fixBtn = e.target.closest('[data-diag-fix]');
    if (fixBtn) {
      fixActiveDiagCase();
      return;
    }
    const popBtn = e.target.closest('[data-diag-popover]');
    if (popBtn) {
      toggleDock(popBtn.dataset.diagPopover);
      return;
    }
    const evBtn = e.target.closest('[data-diag-evidence]');
    if (evBtn) {
      const targetTab = evBtn.dataset.diagEvidence || 'ir';
      if (targetTab === 'dsl') {
        toggleCodeSplit(true);
      } else {
        state.irDrawerTab = targetTab;
        toggleIrDrawer(true);
      }
      render(false);
      return;
    }
    const jump = e.target.closest('[data-jump-node]');
    if (jump) {
      selectObject(jump.dataset.jumpNode);
      render(false);
      return;
    }
    const openBtn = e.target.closest('[data-insp-open]');
    if (openBtn) {
      const target = openBtn.dataset.inspOpen;
      if (target === 'memory' || target === 'dma') {
        if (!state.showMemBand) memBandToggleBtn.click();
        if (target === 'dma' && dockView !== 'memory') toggleDock('memory');
      } else if (target === 'datapath') {
        if (!state.showDpBand) dpBandToggleBtn.click();
      } else if (target === 'dsl') {
        toggleCodeSplit(true);
      } else {
        state.irDrawerTab = 'ir';
        toggleIrDrawer(true);
      }
    }
  });

  // The slider uses ordinal positions so sparse scene milestones stay individually reachable.
  const passCaption = focusPassNum.parentElement;
  new ResizeObserver(() => {
    passCaption.parentElement.style.setProperty('--tag-width', passCaption.offsetWidth + 'px');
  }).observe(passCaption);
  let railPasses = [];
  let railMode = '';
  function buildPassRail() {
    const mode = state.showMemBand ? 'memory' : state.showDpBand ? 'datapath' : state.showDmaBand ? 'dma' : 'all';
    if (railMode !== mode) {
      railMode = mode;
      const baseline = {index: 0, name: 'Frontend IR', phase: 'frontend'};
      const passes = [baseline, ...state.passes.passes];
      const milestones = mode === 'memory' ? MEM_KEY_PASSES : mode === 'dma' ? DMA_KEY_PASSES : DP_KEY_PASSES;
      railPasses = mode === 'all' ? passes : milestones.map(m => passes.find(p => p.index === m.index));
      const last = railPasses.length - 1;
      passScrub.max = String(last);
      const phases = state.passes.phases;
      const shortName = {frontend:'前端', outline:'外提', lowering:'降级', pipeline:'流水', memory:'内存', task:'任务', dist:'通信', runtime:'运行时'};
      const groups = [];
      railPasses.forEach((pass, i) => {
        let group = groups.at(-1);
        if (!group || (mode === 'all' && group.phase !== pass.phase)) {
          group = {phase: pass.phase, start: i, buttons: []};
          groups.push(group);
        }
        const num = 'P' + pad2(pass.index);
        const detail = mode === 'all' ? pass.name : milestones[i].tag;
        group.buttons.push(`<button type="button" data-start="${i}" data-tip="${num} · ${escHtml(detail)}">${num}</button>`);
      });
      railMarks.innerHTML = groups.map(group => {
        const phase = phases.find(ph => ph.id === group.phase);
        const stage = mode === 'all' ? `<button class="pu-rail-phase" type="button" data-start="${group.start}" data-tip="跳至${escHtml(phase?.label || group.phase)}起点">${escHtml(shortName[group.phase] || phase?.label || group.phase)}</button>` : '';
        return `<div class="pu-pass-group" style="flex-grow:${group.buttons.length}"><div class="pu-pass-numbers">${group.buttons.join('')}</div>${stage}</div>`;
      }).join('');
    }
    const pos = railPasses.findIndex(p => p.index === state.passIndex);
    passScrub.value = String(pos);
    const label = 'P' + pad2(state.passIndex);
    passScrub.setAttribute('aria-valuetext', label + ' · ' + railPasses[pos].name);
    const fraction = pos / Number(passScrub.max);
    passScrub.style.setProperty('--progress', (100 * fraction) + '%');
    passScrub.parentElement.style.setProperty('--cursor-x', `calc(${100 * fraction}% + ${4 - 8 * fraction}px)`);
    const steps = railMarks.querySelectorAll('.pu-pass-numbers button');
    const active = steps[pos];
    for (const button of steps) button.setAttribute('aria-current', button === active ? 'step' : 'false');
    if (railMarks.scrollWidth > railMarks.clientWidth) {
      const step = active.getBoundingClientRect(), track = railMarks.getBoundingClientRect();
      railMarks.scrollLeft += step.left + step.width / 2 - track.left - (4 + (track.width - 8) * fraction);
    }
  }

  function setPassIndex(idx, forceFit = false) {
    const previousPass = state.passIndex;
    const maxIdx = state.passes ? state.passes.passes.length : 51;
    const requested = Math.max(0, Math.min(maxIdx, Number(idx) || 0));
    const milestones = state.showMemBand ? MEM_KEY_PASSES : state.showDpBand ? DP_KEY_PASSES : state.showDmaBand ? DMA_KEY_PASSES : null;
    state.passIndex = milestones ? milestones.reduce((best, m) =>
      Math.abs(m.index - requested) < Math.abs(best.index - requested) ? m : best
    ).index : requested;
    syncIsaProjection();
    if (state.passIndex < isaPassIndex() && state.selectionAnchor?.startsWith('isa.')) state.irDrawerTab = 'ir';
    buildPassRail();
    render(forceFit || state.passIndex !== previousPass);
  }

  railMarks.addEventListener('click', e => {
    const button = e.target.closest('[data-start]');
    if (!button) return;
    stopPlay();
    setPassIndex(railPasses[Number(button.dataset.start)].index);
  });
  passScrub.addEventListener('pointerdown', stopPlay);
  passScrub.addEventListener('input', () => {
    stopPlay();
    setPassIndex(railPasses[passScrub.valueAsNumber].index);
  });

  let lastRailWheelTs = 0;
  passScrub.closest('.pu-pass-rail').addEventListener('wheel', e => {
    if (railMarks.contains(e.target) && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) return;
    e.preventDefault();
    e.stopPropagation();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!railPasses.length || !delta || performance.now() - lastRailWheelTs < 95) return;
    lastRailWheelTs = performance.now();
    stopPlay();
    stepPass(Math.sign(delta));
  }, {passive: false});

  function syncPlayControl() {
    const label = state.playing ? '暂停 Pass 演化' : '播放 Pass 演化';
    playBtn.setAttribute('aria-pressed', String(state.playing));
    playBtn.dataset.tip = label;
    playBtn.setAttribute('aria-label', label);
    playBtn.querySelector('path').setAttribute('d', state.playing ? 'M5 4h3v12H5z M12 4h3v12h-3z' : 'm7 4 9 6-9 6z');
  }

  let loopRestartTimer = null;
  const SHOWCASE_PASSES = [0, 2, 9, 11, 23, 28, 33, 35, 36, 46];

  function stopPlay() {
    state.playing = false;
    if (state.playTimer) {
      clearInterval(state.playTimer);
      state.playTimer = null;
    }
    if (loopRestartTimer) {
      clearTimeout(loopRestartTimer);
      loopRestartTimer = null;
    }
    playBtn.classList.remove('is-playing');
    syncPlayControl();
  }

  function stepPass(dir) {
    const pos = Math.max(0, Math.min(railPasses.length - 1, passScrub.valueAsNumber + dir));
    setPassIndex(railPasses[pos].index);
  }

  function startPlay(loop = false) {
    if (!state.passes || !railPasses.length) return;
    stopPlay();
    state.playing = true;
    playBtn.classList.add('is-playing');
    syncPlayControl();

    if (loop) {
      const validSeq = SHOWCASE_PASSES.filter((idx) => idx === 0 || railPasses.some((p) => p.index === idx));
      const seq = validSeq.length >= 2 ? validSeq : railPasses.map((p) => p.index);
      let cursor = seq.indexOf(state.passIndex);
      if (cursor < 0 || cursor >= seq.length - 1) {
        cursor = 0;
        setPassIndex(seq[0]);
      }
      state.playTimer = setInterval(() => {
        if (!state.playing) return;
        cursor += 1;
        if (cursor >= seq.length) {
          clearInterval(state.playTimer);
          state.playTimer = null;
          loopRestartTimer = setTimeout(() => {
            if (!state.playing) return;
            setPassIndex(seq[0]);
            startPlay(true);
          }, 2200);
          return;
        }
        setPassIndex(seq[cursor]);
      }, 1450);
      return;
    }

    if (state.passIndex >= railPasses.at(-1).index) setPassIndex(railPasses[0].index);
    const intervalMs = (state.showMemBand || state.showDpBand || state.showDmaBand) ? 1100 : 650;
    state.playTimer = setInterval(() => {
      if (state.passIndex >= railPasses.at(-1).index) { stopPlay(); return; }
      stepPass(1);
    }, intervalMs);
  }

  playBtn.addEventListener('click', () => {
    if (!state.passes) return;
    if (state.playing) { stopPlay(); return; }
    startPlay(false);
  });

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || data.type !== 'pu-control') return;
    if (data.action === 'play') {
      if (data.restart) setPassIndex(0);
      startPlay(Boolean(data.loop));
    } else if (data.action === 'pause') {
      stopPlay();
    }
  });

  resetBtn.addEventListener('click', () => {
    stopPlay();
    selectObject(null);
    setPassIndex(0, true);
  });

  zoomInBtn.addEventListener('click', () => zoomBy(1.18));
  zoomOutBtn.addEventListener('click', () => zoomBy(0.84));
  zoomFitBtn.addEventListener('click', () => fitToView());

  function setBottomBand(mode) {
    // Mutually exclusive: 'memory' (merged Memory & Dataflow) | 'datapath' | null
    const resolved = mode === 'dma' ? 'memory' : mode;
    state.showMemBand = resolved === 'memory';
    state.showDpBand = resolved === 'datapath';
    state.showDmaBand = false;
    state.hoverMemBlockId = null;
    state.hoverDpBlockId = null;
    memBandToggleBtn.classList.toggle('is-mem-on', state.showMemBand);
    dpBandToggleBtn.classList.toggle('is-mem-on', state.showDpBand);
    if (dmaBandToggleBtn) dmaBandToggleBtn.classList.toggle('is-mem-on', state.showDmaBand);
    memBandToggleBtn.setAttribute('aria-pressed', String(state.showMemBand));
    dpBandToggleBtn.setAttribute('aria-pressed', String(state.showDpBand));
    if (dmaBandToggleBtn) dmaBandToggleBtn.setAttribute('aria-pressed', String(state.showDmaBand));

    const milestones = state.showMemBand ? MEM_KEY_PASSES : state.showDpBand ? DP_KEY_PASSES : state.showDmaBand ? DMA_KEY_PASSES : null;
    if (milestones && !milestones.some((m) => m.index === state.passIndex)) {
      const nearest = milestones.reduce((best, cur) =>
        Math.abs(cur.index - state.passIndex) < Math.abs(best.index - state.passIndex) ? cur : best
      );
      state.passIndex = nearest.index;
    }
    syncIsaProjection();
    buildPassRail();
    render(true);
  }

  dpBandToggleBtn.addEventListener('click', () => {
    setBottomBand(state.showDpBand ? null : 'datapath');
  });

  memBandToggleBtn.addEventListener('click', () => {
    setBottomBand(state.showMemBand ? null : 'memory');
  });

  if (dmaBandToggleBtn) {
    dmaBandToggleBtn.addEventListener('click', () => {
      setBottomBand(state.showDmaBand ? null : 'dma');
    });
  }

  taskToggleBtn.addEventListener('click', () => {
    state.showTasks = !state.showTasks;
    taskToggleBtn.classList.toggle('is-isa-on', state.showTasks);
    taskToggleBtn.setAttribute('aria-pressed', String(state.showTasks));
    render(true);
  });

  function isaPassIndex() {
    return state.graph?.projections?.isa?.availableAfterPass ?? state.passes.passes.at(-1).index;
  }

  function syncIsaProjection() {
    state.showIsa = state.isaRequested && state.passIndex >= isaPassIndex() && !state.showMemBand && !state.showDpBand && !state.showDmaBand;
    isaToggleBtn.classList.toggle('is-isa-on', state.showIsa);
    isaToggleBtn.setAttribute('aria-pressed', String(state.showIsa));
  }

  isaToggleBtn.addEventListener('click', () => {
    state.isaRequested = !state.showIsa;
    if (state.isaRequested) {
      stopPlay();
      state.showMemBand = false;
      state.showDpBand = false;
      state.showDmaBand = false;
      for (const button of [memBandToggleBtn, dpBandToggleBtn, dmaBandToggleBtn].filter(Boolean)) {
        button.classList.remove('is-mem-on');
        button.setAttribute('aria-pressed', 'false');
      }
      setPassIndex(isaPassIndex(), true);
      return;
    }
    syncIsaProjection();
    buildPassRail();
    render(false);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (dockView && dmaDock.contains(document.activeElement)) {
        toggleDock(dockView);
        return;
      }
      if (relationLegend.matches(':popover-open')) return;
      if (state.overlayView) closeOverlay();
      else if (state.showIrDrawer) toggleIrDrawer(false);
      else if (state.showCodeSplit) toggleCodeSplit(false);
      else if (state.inspectorOpen) { state.inspectorOpen = false; render(false); if (inspectSelection) inspectSelection.focus(); }
      else if (state.selectionAnchor || state.selectedMemoryId) { selectObject(null); render(false); }
      return;
    }
    if (state.overlayView || !state.passes || e.target.closest('input, select, textarea, .pu-ir-drawer')) return;
    if (e.key === 'ArrowRight') { stopPlay(); stepPass(1); }
    else if (e.key === 'ArrowLeft') { stopPlay(); stepPass(-1); }
  });

  // ── 10. Deep-Dive Overlay Drawer & Agent Bridge ──
  function syncOverlayButtons() {
    topOverlayBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.overlayView === state.overlayView));
    sheetTabBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.sheetView === state.overlayView));
  }

  function sendOverlayCmd(cmd) {
    try { overlayFrame.contentWindow.postMessage({ type: 'poi-agent-cmd', ...cmd }, '*'); } catch (_) {}
  }

  function openOverlay(viewName, extraCmd = {}) {
    if (viewName === 'ir' || viewName === 'timeline') {
      if (state.overlayView) closeOverlay();
      state.irDrawerTab = 'ir';
      toggleIrDrawer(true);
      return;
    }
    state.overlayView = viewName;
    syncOverlayButtons();
    overlayBackdrop.classList.add('is-open');
    const cmd = { view: viewName, passIdx: state.passIndex, ...extraCmd };
    if (!overlayFrame.src || overlayFrame.src === 'about:blank') {
      state.pendingAgentCmd = cmd;
      overlayFrame.src = `./pass-panel.html?embed=1&bare=1&view=${encodeURIComponent(viewName)}`;
    } else {
      sendOverlayCmd(cmd);
    }
  }

  // ── 10. Bottom Slide-Up Pass Trajectory & Real IR Diff Drawer ──
  const irSliceCache = new Map();
  let irRenderToken = 0;

  function getPassDumpFile(passIdx) {
    if (passIdx <= 0) return 'Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/00_frontend.py';
    const p = state.passes?.passes?.find((item) => item.index === passIdx);
    const ref = p?.sourceRefs?.find((r) => r.file && r.file.endsWith('.py'));
    if (ref) return ref.file;
    return `Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/${pad2(passIdx)}_after_${p?.name || 'pass'}.py`;
  }

  function extractQkPvLines(sourceText) {
    const rawLines = sourceText.replace(/\r\n/g, '\n').split('\n');
    const blocks = [];

    // P09–P51: outlined def qk_pv / def qk_pv_aic / def qk_pv_aiv
    for (let i = 0; i < rawLines.length; i++) {
      const m = rawLines[i].match(/^(\s*)def\s+(qk_pv(?:_aic|_aiv)?)\s*\(/);
      if (!m) continue;
      const baseIndent = m[1].length;
      let end = i + 1;
      while (end < rawLines.length) {
        const line = rawLines[end];
        if (line.trim() !== '') {
          const ind = line.match(/^(\s*)/)[1].length;
          if (ind <= baseIndent) break;
        }
        end += 1;
      }
      while (end > i + 1 && rawLines[end - 1].trim() === '') end -= 1;
      for (let k = i; k < end; k++) {
        blocks.push({ ln: k + 1, text: rawLines[k].slice(baseIndent) });
      }
      blocks.push({ ln: 0, text: '' });
      i = end - 1;
    }

    if (blocks.length) {
      while (blocks.length && blocks[blocks.length - 1].ln === 0) blocks.pop();
      return blocks;
    }

    // P00–P08: inline with pl.spmd(..., name_hint="qk_pv_spmd") block
    for (let i = 0; i < rawLines.length; i++) {
      if (rawLines[i].includes('name_hint="qk_pv_spmd"')) {
        const baseIndent = rawLines[i].match(/^(\s*)/)[1].length;
        let end = i + 1;
        while (end < rawLines.length) {
          const line = rawLines[end];
          if (line.trim() !== '') {
            const ind = line.match(/^(\s*)/)[1].length;
            if (ind <= baseIndent) break;
          }
          end += 1;
        }
        while (end > i + 1 && rawLines[end - 1].trim() === '') end -= 1;
        for (let k = i; k < end; k++) {
          blocks.push({ ln: k + 1, text: rawLines[k].slice(baseIndent) });
        }
        break;
      }
    }
    return blocks;
  }

  async function fetchIrSlice(passIdx) {
    if (irSliceCache.has(passIdx)) return irSliceCache.get(passIdx);
    const bundle = window.QK_PV_IR_BUNDLE;
    const bPass = bundle?.passes?.[String(passIdx)];
    if (bPass && Array.isArray(bundle.slices?.[bPass.slice])) {
      const lines = bundle.slices[bPass.slice].map((pair) => ({ ln: pair[0], text: pair[1] }));
      const result = { file: bPass.file, lines };
      irSliceCache.set(passIdx, result);
      return result;
    }
    const relFile = getPassDumpFile(passIdx);
    try {
      const res = await fetch(`../../${relFile}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const txt = await res.text();
      const lines = extractQkPvLines(txt);
      const result = { file: relFile.split('/').pop(), lines };
      irSliceCache.set(passIdx, result);
      return result;
    } catch (_) {
      return { file: relFile.split('/').pop(), lines: [] };
    }
  }

  function computeLineDiff(beforeLines, afterLines) {
    const n = beforeLines.length;
    const m = afterLines.length;
    // Fast path for identical files
    if (n === m && beforeLines.every((b, idx) => b.text === afterLines[idx].text)) {
      return beforeLines.map((b, idx) => ({ type: 'eq', left: b, right: afterLines[idx] }));
    }
    // Trim common prefix & suffix for instant LCS
    let start = 0;
    while (start < n && start < m && beforeLines[start].text === afterLines[start].text) start++;
    let endB = n - 1;
    let endA = m - 1;
    while (endB >= start && endA >= start && beforeLines[endB].text === afterLines[endA].text) {
      endB--;
      endA--;
    }

    const prefix = [];
    for (let i = 0; i < start; i++) prefix.push({ type: 'eq', left: beforeLines[i], right: afterLines[i] });
    const suffix = [];
    for (let i = endB + 1, j = endA + 1; i < n; i++, j++) {
      suffix.push({ type: 'eq', left: beforeLines[i], right: afterLines[j] });
    }

    const midB = beforeLines.slice(start, endB + 1);
    const midA = afterLines.slice(start, endA + 1);
    const bn = midB.length;
    const an = midA.length;

    const midOps = [];
    if (bn * an <= 220000) {
      const dp = new Uint16Array((bn + 1) * (an + 1));
      const stride = an + 1;
      for (let i = bn - 1; i >= 0; i--) {
        const bTxt = midB[i].text;
        for (let j = an - 1; j >= 0; j--) {
          if (bTxt === midA[j].text) {
            dp[i * stride + j] = dp[(i + 1) * stride + (j + 1)] + 1;
          } else {
            const d1 = dp[(i + 1) * stride + j];
            const d2 = dp[i * stride + (j + 1)];
            dp[i * stride + j] = d1 >= d2 ? d1 : d2;
          }
        }
      }
      let i = 0, j = 0;
      while (i < bn && j < an) {
        if (midB[i].text === midA[j].text) {
          midOps.push({ type: 'eq', left: midB[i++], right: midA[j++] });
        } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
          midOps.push({ type: 'del', left: midB[i++], right: null });
        } else {
          midOps.push({ type: 'add', left: null, right: midA[j++] });
        }
      }
      while (i < bn) midOps.push({ type: 'del', left: midB[i++], right: null });
      while (j < an) midOps.push({ type: 'add', left: null, right: midA[j++] });
    } else {
      midB.forEach((b) => midOps.push({ type: 'del', left: b, right: null }));
      midA.forEach((a) => midOps.push({ type: 'add', left: null, right: a }));
    }
    return [...prefix, ...midOps, ...suffix];
  }

  function getIrSymbolRegex(nodeId) {
    if (!nodeId) return null;
    if (nodeId.startsWith('gather.')) return /gather_row/;
    if (nodeId === 'op.qk') return /matmul\([^)]*qk_q_tile|qk_raw/;
    if (nodeId === 'op.pv') return /matmul\([^)]*qk_prob|qk_pv_out|sparse_blk_oi/;
    if (nodeId === 'op.rowmax') return /row_max/;
    if (nodeId === 'op.exp') return /\.exp\(/;
    if (nodeId === 'op.rowsum') return /row_sum/;
    if (nodeId.startsWith('handoff.c2v')) return /c2v|pipe|tpush|tpop|qk_raw/i;
    if (nodeId.startsWith('handoff.v2c')) return /v2c|pipe|tpush|tpop|qk_prob/i;
    if (nodeId === 'value.kv' || nodeId === 'value.kv-cache') return /qk_kv|ori_kv_flat/;
    if (nodeId === 'value.q') return /qk_q_tile|q_flat/;
    if (nodeId === 'value.scores') return /qk_raw|qk_scores/;
    if (nodeId === 'value.prob') return /qk_prob/;
    if (nodeId === 'value.out') return /sparse_blk_oi/;
    if (nodeId === 'memory.l1-l0ab') return /Mem\.Mat|Mem\.Left|Mem\.Right|create_l1/;
    if (nodeId === 'memory.l0c') return /Mem\.Acc/;
    if (nodeId === 'memory.ub') return /Mem\.Vec/;
    if (nodeId === 'memory.pipe') return /pipe|gm_pipe|tpush|tpop/i;
    if (nodeId === 'isa.load') return /pto\.tload|pto\.textract|TLOAD\(/;
    if (nodeId === 'isa.matmul') return /pto\.tmatmul|TMATMUL\(/;
    if (nodeId === 'isa.c2v') return /pto\.tpush_to_aiv|pto\.tpop_from_aic|pto\.tfree_from_aic|TPUSH_TO_AIV|TPOP_FROM_AIC/;
    if (nodeId === 'isa.softmax') return /pto\.trowmax|pto\.trowexpandsub|pto\.texp\b|pto\.trowsum|pto\.tmuls|pto\.tcolexpandadd|pto\.tcvt|pto\.texpands|TROWMAX|TEXP\(|TROWSUM/;
    if (nodeId === 'isa.v2c') return /pto\.tpush_to_aic|pto\.tpop_from_aiv|pto\.tfree_from_aiv|TPUSH_TO_AIC|TPOP_FROM_AIV/;
    if (nodeId === 'isa.store') return /pto\.tstore|pto\.tmatmul|pto\.textract|TSTORE\(/;
    return null;
  }

  const isaTextCache = new Map();
  async function fetchIsaFile(tabKey) {
    if (isaTextCache.has(tabKey)) return isaTextCache.get(tabKey);
    const bundle = window.QK_PV_IR_BUNDLE;
    const bEntry = tabKey === 'pto' ? bundle?.pto : bundle?.cpp;
    if (bEntry && Array.isArray(bEntry.lines)) {
      const result = { file: bEntry.file, lines: bEntry.lines };
      isaTextCache.set(tabKey, result);
      return result;
    }
    const rel =
      tabKey === 'pto'
        ? 'Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/next_levels/decode_csa_test/ptoas/qk_pv.pto'
        : 'Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/next_levels/decode_csa_test/ptoas/qk_pv.cpp';
    try {
      const res = await fetch(`../../${rel}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const txt = await res.text();
      const lines = txt.replace(/\r\n/g, '\n').split('\n');
      const result = { file: rel.split('/').pop(), lines };
      isaTextCache.set(tabKey, result);
      return result;
    } catch (_) {
      return { file: rel.split('/').pop(), lines: [] };
    }
  }

  function getBackendAnchor(id, tab) {
    const isPto = tab === 'pto';
    const groups = {
      'isa.load': isPto ? /\bpto\.tload\b/ : /\bTLOAD\(/,
      'isa.matmul': isPto ? /\bpto\.tmatmul(?:\.acc)?\b/ : /\bTMATMUL(?:_ACC)?\(/,
      'isa.c2v': isPto ? /\bpto\.t(?:push_to_aiv|pop_from_aic|free_from_aic)\b/ : /\b(?:TPUSH<.*TileType::Acc|TPOP<.*TileType::Vec, float|TFREE<.*>\(v67\))/,
      'isa.softmax': isPto ? /\bpto\.t(?:rowmax|exp|rowsum)\b/ : /\b(?:TROWMAX|TEXP|TROWSUM)\(/,
      'isa.v2c': isPto ? /\bpto\.t(?:push_to_aic|pop_from_aiv|free_from_aiv)\b/ : /\b(?:TPUSH<.*TileType::Vec, bfloat16_t|TPOP<.*TileType::Mat, bfloat16_t|TFREE<.*>\(v76\))/,
      'isa.store': isPto ? /\bpto\.tstore\b/ : /\bTSTORE\(/,
    };
    const sourceGroups = {
      'op.qk': 'isa.matmul', 'op.pv': 'isa.store', 'value.out': 'isa.store',
      'op.exp': 'isa.softmax', 'op.rowmax': 'isa.softmax', 'op.rowsum': 'isa.softmax',
      'handoff.c2v-push': 'isa.c2v', 'handoff.c2v-pop': 'isa.c2v',
      'handoff.v2c-push': 'isa.v2c', 'handoff.v2c-pop': 'isa.v2c',
    };
    const group = sourceGroups[id] || id;
    const pattern = groups[group];
    if (!pattern) return () => false;
    // The bundled QK and PV matmul operations share mnemonics. The QK sites
    // precede the last C2V producer at PTO line 294 / C++ line 601.
    const lastLine = group === 'isa.matmul' ? (isPto ? 294 : 601) : Infinity;
    return (text, line) => line <= lastLine && pattern.test(text);
  }

  function scrollToIrLine(target, center = true) {
    if (!target) return;
    const scroller = target.closest('.pu-ir-pane') || irCodeEl;
    const body = scroller.getBoundingClientRect();
    const line = target.getBoundingClientRect();
    const space = Math.max(0, body.height - line.height);
    const top = scroller.scrollTop + line.top - body.top - (center ? space / 2 : 0);
    scroller.scrollTop = top;
    if (scroller !== irCodeEl) {
      irCodeEl.querySelectorAll('.pu-ir-pane').forEach(pane => { pane.scrollTop = top; });
    }
  }

  // Single-pass safe syntax highlighter for PyPTO IR (.py), PTO-ISA (.pto), and Kernel C++ (.cpp)
  const SYNTAX_PATTERNS = {
    py: /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\bpl\.Mem\.[A-Za-z_]\w*)|(\bpl\.(?:tile|tensor|system)\.[a-z_]\w*)|(\bpl\.(?:Tile|Tensor|Scalar|Out|InOut|FP32|FP16|BF16|INT32|INT64|INDEX|TileView)\b|\btuple\b)|(\b(?:def|for|in|if|else|elif|with|as|return|yield|True|False|None|and|or|not|pass|class|import|from)\b)|(\b\d+(?:\.\d+)?\b)/gm,
    pto: /(\/\/.*$)|("(?:\\.|[^"\\])*")|(\bpto\.t(?:load|store|matmul|extract|rowmax|rowexpandsub|exp|rowsum|muls|colexpandadd|cvt|expands|push_to_aiv|pop_from_aic|free_from_aic|push_to_aic|pop_from_aiv|free_from_aiv)\b)|(\bpto\.[a-z_]\w*)|(\b(?:scf|arith|func|memref|tensor|affine)\.[a-z_]\w*|\b(?:module|func|return|yield)\b)|(%[A-Za-z0-9_]+|@[A-Za-z0-9_]+)|(![A-Za-z0-9_.]+|\b(?:bf16|f32|f16|i32|i64|i1|index)\b)|(\b\d+(?:\.\d+)?\b)/gm,
    cpp: /(\/\/.*$|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*")|(^\s*#[a-z_]+)|(\b(?:TLOAD|TSTORE|TMATMUL|TEXTRACT|TROWMAX|TROWEXPSUB|TEXP|TROWSUM|TMULS|TCOLEXPADD|TCVT|TEXPANDS|TPUSH_TO_AIV|TPOP_FROM_AIC|TFREE_FROM_AIC|TPUSH_TO_AIC|TPOP_FROM_AIV|TFREE_FROM_AIV)\b)|(\b(?:void|int|int32_t|int64_t|uint32_t|uint64_t|size_t|float|double|bool|bfloat16_t|half|auto|const|constexpr|for|while|if|else|return|struct|class|template|typename|using|namespace|static|inline|extern|true|false|nullptr|__aicore__|__global__|__gm__)\b)|(\b(?:Tile|GlobalTensor|LocalTensor|TileView|Shape|Stride)\b)|(\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?[fFuUlL]*\b)/gm,
  };

  function highlightCodeLine(text, lang) {
    if (!text) return '';
    const re = SYNTAX_PATTERNS[lang];
    if (!re) return escHtml(text);
    re.lastIndex = 0;
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) out += escHtml(text.slice(last, m.index));
      const tok = escHtml(m[0]);
      let cls = '';
      if (lang === 'py') {
        if (m[1]) cls = 'tok-cm';
        else if (m[2]) cls = 'tok-str';
        else if (m[3]) cls = 'tok-mem';
        else if (m[4]) cls = 'tok-op';
        else if (m[5]) cls = 'tok-ty';
        else if (m[6]) cls = 'tok-kw';
        else if (m[7]) cls = 'tok-num';
      } else if (lang === 'pto') {
        if (m[1]) cls = 'tok-cm';
        else if (m[2]) cls = 'tok-str';
        else if (m[3]) cls = 'tok-isa';
        else if (m[4]) cls = 'tok-op';
        else if (m[5]) cls = 'tok-kw';
        else if (m[6]) cls = 'tok-ssa';
        else if (m[7]) cls = 'tok-ty';
        else if (m[8]) cls = 'tok-num';
      } else {
        if (m[1]) cls = 'tok-cm';
        else if (m[2]) cls = 'tok-str';
        else if (m[3]) cls = 'tok-kw';
        else if (m[4]) cls = 'tok-isa';
        else if (m[5]) cls = 'tok-kw';
        else if (m[6]) cls = 'tok-ty';
        else if (m[7]) cls = 'tok-num';
      }
      out += cls ? `<span class="${cls}">${tok}</span>` : tok;
      last = m.index + m[0].length;
    }
    if (last < text.length) out += escHtml(text.slice(last));
    return out;
  }

  function pairSplitRows(ops) {
    const rows = [];
    let i = 0;
    while (i < ops.length) {
      if (ops[i].type === 'eq') {
        rows.push({ kind: 'eq', left: ops[i].left, right: ops[i].right });
        i += 1;
        continue;
      }
      const dels = [];
      const adds = [];
      while (i < ops.length && ops[i].type !== 'eq') {
        if (ops[i].type === 'del') dels.push(ops[i].left);
        else adds.push(ops[i].right);
        i += 1;
      }
      const len = Math.max(dels.length, adds.length);
      for (let k = 0; k < len; k++) {
        rows.push({ kind: 'chg', left: dels[k] || null, right: adds[k] || null });
      }
    }
    return rows;
  }

  const REAL_DSL_DISPLAY_PATH = window.__QK_PV_DSL_SOURCE__?.file || 'Data/DeepseekV4/deepseek_v4_flash_dspark/decode_sparse_attn_csa.py';
  const REAL_DSL_QK_PV_RANGE = window.__QK_PV_DSL_SOURCE__?.qkPvRange || { start: 208, end: 314 };

  let realDslCache = null;

  function inferDslLineNodes(text, ln) {
    const nodes = [];
    if (/name_hint="qk_pv"|pl\.spmd\(NUM_QK_CORES/.test(text)) nodes.push('scope.qk-pv');
    if (/\bpl\.gather_row\(/.test(text)) nodes.push('gather.0', 'gather.1', 'gather.2', 'gather.3', 'gather.4', 'value.kv');
    if (/\bori_kv_flat\b|\bcmp_kv_flat\b/.test(text)) nodes.push('value.kv-cache', 'value.kv');
    if (/\bwindow_swa_indices\b|\bcmp_sparse_indices\b|\bqk_order\b/.test(text)) nodes.push('value.qk-indices');
    if (/\bqk_kv\s*=\s*pl\.create_l1/.test(text)) nodes.push('value.kv');
    if (/\bqk_q_tile\b|\bq_flat\[/.test(text)) nodes.push('value.q');
    if (/\bpl\.matmul\(\s*qk_q_tile\b|\bqk_raw\b/.test(text)) nodes.push('op.qk');
    if (/\bqk_scores\b|\bqk_scaled\b|\bcol_expand_add\b/.test(text)) nodes.push('value.scores');
    if (/\bpl\.row_max\(\s*qk_scores\b/.test(text)) nodes.push('op.rowmax', 'value.max');
    if (/\bqk_mi\b/.test(text)) nodes.push('value.max');
    if (/\bpl\.exp\(|\bqk_exp\b/.test(text)) nodes.push('op.exp');
    if (/\bqk_exp_bf16\b|\bpl\.cast\(\s*qk_exp\b/.test(text)) nodes.push('value.prob', 'handoff.v2c-push');
    if (/\bpl\.row_sum\(\s*qk_exp\b/.test(text)) nodes.push('op.rowsum', 'value.sum');
    if (/\bqk_li\b/.test(text)) nodes.push('value.sum');
    if (/\bpl\.matmul\(\s*qk_exp_bf16\b|\bqk_oi\b/.test(text)) nodes.push('op.pv');
    if (/\bsparse_blk_oi\[|\bsparse_blk_mi\[|\bsparse_blk_li\[/.test(text)) nodes.push('value.out');
    if (/\bfor\s+qk_hb\s+in\s+pl\.pipeline/.test(text)) nodes.push('op.qk', 'op.pv');
    if (!nodes.length && ln >= REAL_DSL_QK_PV_RANGE.start && ln <= REAL_DSL_QK_PV_RANGE.end) {
      nodes.push('scope.qk-pv');
    }
    return [...new Set(nodes)];
  }

  async function fetchRealDslSource() {
    if (realDslCache) return realDslCache;
    const bundled = window.__QK_PV_DSL_SOURCE__;
    if (bundled && typeof bundled.source === 'string') {
      const rawLines = bundled.source.replace(/\r\n/g, '\n').split('\n');
      const lines = rawLines.map((text, idx) => {
        const ln = idx + 1;
        return { ln, text, nodes: inferDslLineNodes(text, ln) };
      });
      realDslCache = { ok: true, file: bundled.file || REAL_DSL_DISPLAY_PATH, totalLines: lines.length, lines };
      return realDslCache;
    }
    return { ok: false, file: REAL_DSL_DISPLAY_PATH, totalLines: 0, lines: [], error: '未找到内嵌源码 qk-pv-dsl-bundle.js' };
  }

  function getRealDslContextMeta() {
    const serial = Boolean(state.sim.serialLoop);
    const redundant = Boolean(state.sim.redundantDma);
    const overlap = Boolean(state.sim.memOverlap);
    const hasRisk = serial || redundant || overlap;
    const warnLineSet = new Set();
    if (serial) { warnLineSet.add(214); warnLineSet.add(281); }
    if (redundant) { warnLineSet.add(295); warnLineSet.add(296); }
    if (overlap) { warnLineSet.add(293); warnLineSet.add(294); warnLineSet.add(295); }

    const causeNote = serial
      ? 'L214、L281 · 若循环跨轮次写回同一块 qk_scores，P02 会将它标记为 InOut，导致循环串行执行。'
      : redundant
        ? 'L295–L296 · 若 qk_exp_bf16 经 GM 写回再读回，每步会多搬运 64 KiB 并重复量化。保留片上 V2C 直通可避免绕行。'
        : overlap
          ? '诊断定位（L293–L295）：UB 上 qk_exp / qk_li / qk_exp_bf16 复用同一 Staging 槽位 @16K–32K 且未满足 32B 行对齐时，会触发踩内存与 Stride 告警。'
          : `真实源码：${REAL_DSL_DISPLAY_PATH}（当前 Pass：P${pad2(state.passIndex)} ${lastDomain?.currentPass?.name || 'Frontend IR'}）。点击代码行可反向选中画布节点。`;

    const quickNodes = [
      { id: 'value.kv', label: 'KV L1 / Gather' },
      { id: 'value.q', label: 'Q Tile' },
      { id: 'op.qk', label: 'QKᵀ Matmul' },
      { id: 'op.rowmax', label: 'RowMax' },
      { id: 'op.exp', label: 'Softmax Exp' },
      { id: 'op.rowsum', label: 'RowSum' },
      { id: 'op.pv', label: 'PV Matmul' },
      { id: 'value.out', label: 'Out Store' },
    ];
    return { hasRisk, warnLineSet, causeNote, quickNodes };
  }

  let lastCodeSplitKey = '';
  let codeSplitRenderToken = 0;
  async function renderCodeSplit() {
    if (!codeSplitEl || !state.showCodeSplit || !lastDomain) return;
    const splitKey = [state.passIndex, state.selectedId, state.selectionAnchor, state.codeSplitScopeOnly, state.sim.serialLoop, state.sim.redundantDma, state.sim.memOverlap].join('|');
    if (lastCodeSplitKey === splitKey) return;
    lastCodeSplitKey = splitKey;
    const token = ++codeSplitRenderToken;

    if (codeSplitScopeBtn) {
      codeSplitScopeBtn.classList.toggle('is-active', state.codeSplitScopeOnly);
      codeSplitScopeBtn.setAttribute('aria-pressed', String(state.codeSplitScopeOnly));
      codeSplitScopeBtn.textContent = state.codeSplitScopeOnly ? '仅看 qk_pv' : '完整文件';
    }

    const { hasRisk, warnLineSet, causeNote, quickNodes } = getRealDslContextMeta();
    const anchorId = state.selectionAnchor || state.selectedId || 'op.qk';
    const anchorLabel = state.nodeRegistry.get(anchorId)?.label || anchorId;

    if (codeSplitTitleEl) codeSplitTitleEl.textContent = `decode_sparse_attn_csa.py · P${pad2(state.passIndex)}`;

    if (codeSplitMetaEl) {
      codeSplitMetaEl.innerHTML = `
        <div class="pu-code-split-cause${hasRisk ? ' is-risk' : ''}">
          <strong>${escHtml(anchorLabel)}</strong>
          <p>${escHtml(causeNote)}</p>
        </div>
      `;
    }

    if (!realDslCache && codeSplitBodyEl) {
      codeSplitBodyEl.innerHTML = `<div class="pu-ir-empty">正在加载 ${escHtml(REAL_DSL_DISPLAY_PATH)} …</div>`;
    }
    const src = await fetchRealDslSource();
    if (token !== codeSplitRenderToken) return;

    if (!src.ok) {
      if (codeSplitStatusEl) codeSplitStatusEl.innerHTML = '<span class="pu-ir-stat-del">加载失败</span>';
      if (codeSplitBodyEl) {
        codeSplitBodyEl.innerHTML = `<div class="pu-ir-empty">未能读取 ${escHtml(src.file)}（${escHtml(src.error)}）。请通过 HTTP 预览服务打开页面。</div>`;
      }
      return;
    }

    const displayLines = state.codeSplitScopeOnly
      ? src.lines.filter((r) => r.ln >= REAL_DSL_QK_PV_RANGE.start && r.ln <= REAL_DSL_QK_PV_RANGE.end)
      : src.lines;

    if (codeSplitStatusEl) {
      const rangeBadge = state.codeSplitScopeOnly
        ? `L${REAL_DSL_QK_PV_RANGE.start}–${REAL_DSL_QK_PV_RANGE.end} / ${src.totalLines} 行`
        : `${src.totalLines} 行`;
      codeSplitStatusEl.innerHTML = `<span class="pu-ir-stat-eq">${rangeBadge}</span>${hasRisk ? '<span class="pu-source-warning">预警定位</span>' : '<span class="pu-ir-stat-eq">算子源码</span>'}`;
    }

    if (codeSplitBodyEl) {
      codeSplitBodyEl.innerHTML = displayLines.map((row) => {
        const matched = Boolean(anchorId && row.nodes.includes(anchorId));
        const isWarn = warnLineSet.has(row.ln);
        const primaryNode = row.nodes[0] || '';
        const cls = [
          'pu-ir-src-row',
          primaryNode ? 'is-clickable' : '',
          matched ? 'is-match' : '',
          isWarn ? 'is-diagnostic' : '',
        ].filter(Boolean).join(' ');
        const attr = primaryNode ? ` data-dsl-node="${escHtml(primaryNode)}" title="点击定位画布节点：${escHtml(primaryNode)}"` : '';
        return `<div class="${cls}"${attr}><span class="pu-ir-ln">${row.ln}</span><span class="pu-ir-txt">${highlightCodeLine(row.text, 'py')}</span></div>`;
      }).join('');
      const firstTarget = codeSplitBodyEl.querySelector('.is-diagnostic') || codeSplitBodyEl.querySelector('.is-match');
      codeSplitBodyEl.scrollLeft = 0;
      if (firstTarget) firstTarget.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
  }

  function centerNodeInViewport(nodeId) {
    if (!lastLayout || !stageEl) return;
    const targetId = nodeId || state.selectedId || state.selectionAnchor || 'op.qk';
    const p = lastLayout.pos?.get(targetId);
    const s = lastLayout.size?.get(targetId);
    if (!p || !s) return;
    const rect = stageEl.getBoundingClientRect();
    const drawerH = state.showIrDrawer ? state.irDrawerHeight : 0;
    const visCenterX = rect.width * 0.5;
    const visCenterY = (rect.height - drawerH) * 0.48;
    const nodeCenterX = p.x + s.width * 0.5;
    const nodeCenterY = p.y + s.height * 0.5;
    cancelCameraGlide();
    state.tx = Math.round(visCenterX - nodeCenterX * state.scale);
    state.ty = Math.round(visCenterY - nodeCenterY * state.scale);
    applyTransform();
  }

  function toggleCodeSplit(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !state.showCodeSplit;
    state.showCodeSplit = next;
    lastCodeSplitKey = '';
    if (splitShellEl) {
      splitShellEl.classList.toggle('is-code-split-open', next);
    }
    stageEl.classList.toggle('is-code-split-open', next);
    if (codeSplitEl) codeSplitEl.hidden = !next;
    if (codeSplitToggleBtn) {
      codeSplitToggleBtn.classList.toggle('is-active', next);
      codeSplitToggleBtn.setAttribute('aria-pressed', String(next));
    }
    if (next) renderCodeSplit();
    // Keep current zoom scale unchanged; pan selected node to visual center
    requestAnimationFrame(() => centerNodeInViewport(state.selectedId || state.selectionAnchor));
  }

  if (codeSplitToggleBtn) {
    codeSplitToggleBtn.addEventListener('click', () => toggleCodeSplit());
  }
  if (codeSplitScopeBtn) {
    codeSplitScopeBtn.addEventListener('click', () => {
      state.codeSplitScopeOnly = !state.codeSplitScopeOnly;
      lastCodeSplitKey = '';
      renderCodeSplit();
    });
  }
  if (codeSplitCloseBtn) {
    codeSplitCloseBtn.addEventListener('click', () => toggleCodeSplit(false));
  }
  if (codeSplitOpenIrBtn) {
    codeSplitOpenIrBtn.addEventListener('click', () => {
      state.irDrawerTab = 'ir';
      toggleIrDrawer(true);
    });
  }
  if (codeSplitEl) {
    codeSplitEl.addEventListener('click', (e) => {
      const target = e.target.closest('[data-dsl-node]');
      if (!target) return;
      const nodeId = target.dataset.dslNode;
      if (!nodeId) return;
      selectObject(nodeId);
      render(false);
    });
  }
  if (codeSplitResizeEl && splitShellEl) {
    codeSplitResizeEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = codeSplitEl.getBoundingClientRect().width;
      codeSplitResizeEl.setPointerCapture(e.pointerId);
      const onMove = (ev) => {
        const dx = startX - ev.clientX;
        const maxW = Math.round(window.innerWidth * 0.65);
        const width = Math.max(320, Math.min(maxW, Math.round(startW + dx)));
        splitShellEl.style.setProperty('--code-split-w', `${100 * width / window.innerWidth}vw`);
      };
      const onUp = () => {
        codeSplitResizeEl.removeEventListener('pointermove', onMove);
        codeSplitResizeEl.removeEventListener('pointerup', onUp);
        codeSplitResizeEl.removeEventListener('pointercancel', onUp);
        centerNodeInViewport(state.selectedId || state.selectionAnchor);
      };
      codeSplitResizeEl.addEventListener('pointermove', onMove);
      codeSplitResizeEl.addEventListener('pointerup', onUp);
      codeSplitResizeEl.addEventListener('pointercancel', onUp);
    });
  }

  let lastEvidenceKey;

  async function renderIrDrawer() {
    if (!irDrawerEl || !state.showIrDrawer || !lastDomain) return;
    const tab = state.irDrawerTab || 'ir';
    const evidenceKey = [tab, state.passIndex, state.selectedId, state.selectionAnchor, state.irDiffMode, state.irChangesOnly, state.sim.serialLoop, state.sim.redundantDma, state.sim.memOverlap].join('|');
    if (lastEvidenceKey === evidenceKey) return;
    lastEvidenceKey = evidenceKey;
    irCodeEl.scrollLeft = 0;
    const token = ++irRenderToken;

    irDrawerEl.querySelectorAll('[data-ir-tab]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.irTab === tab);
      b.setAttribute('aria-pressed', String(b.dataset.irTab === tab));
    });
    if (irChangesBtn) irChangesBtn.style.display = tab === 'ir' ? '' : 'none';
    if (irModeBtn) irModeBtn.style.display = tab === 'ir' ? '' : 'none';

    if (tab === 'dsl') {
      const { hasRisk, warnLineSet, causeNote, quickNodes } = getRealDslContextMeta();
      const anchorId = state.selectionAnchor || state.selectedId || 'op.qk';
      const anchorLabel = state.nodeRegistry.get(anchorId)?.label || anchorId;
      irTitleEl.textContent = `decode_sparse_attn_csa.py · 真实算子源码 (L${REAL_DSL_QK_PV_RANGE.start}–${REAL_DSL_QK_PV_RANGE.end})`;
      irStatsEl.innerHTML = '';

      const chipsHtml = quickNodes.map((n) => {
        const sel = state.selectedId === n.id ? ' is-selected' : '';
        return `<button type="button" class="pu-ir-chip${sel}" data-ir-node="${escHtml(n.id)}">${escHtml(n.label)}</button>`;
      }).join('');

      irMetaEl.innerHTML = `
        <div class="pu-ir-meta-sec">
          <h4>真实算子源码溯源</h4>
          <p class="pu-ir-meta-intent">${escHtml(causeNote)}</p>
        </div>
        <div class="pu-ir-meta-sec">
          <h4>当前溯源对象</h4>
          <p class="pu-evidence-note">${escHtml(anchorLabel)}（P${pad2(state.passIndex)} · 点击右上角代码图标可常驻右侧并排对照）</p>
        </div>
        <div class="pu-ir-meta-sec">
          <h4>按计算语义快速定位</h4>
          <div class="pu-ir-chips">${chipsHtml}</div>
        </div>
      `;

      if (!realDslCache) {
        irCodeEl.innerHTML = `<div class="pu-ir-empty">正在加载 ${escHtml(REAL_DSL_DISPLAY_PATH)} …</div>`;
      }
      const src = await fetchRealDslSource();
      if (token !== irRenderToken) return;
      if (!src.ok) {
        irCodeEl.innerHTML = `<div class="pu-ir-empty">未能加载 ${escHtml(src.file)}（${escHtml(src.error)}）</div>`;
        return;
      }

      const dslLines = src.lines.filter((r) => r.ln >= REAL_DSL_QK_PV_RANGE.start && r.ln <= REAL_DSL_QK_PV_RANGE.end);
      irStatsEl.innerHTML = `<span class="pu-ir-stat-eq">L${REAL_DSL_QK_PV_RANGE.start}–${REAL_DSL_QK_PV_RANGE.end} / ${src.totalLines} 行</span>${hasRisk ? '<span class="pu-source-warning">预警定位</span>' : '<span class="pu-ir-stat-eq">算子源码</span>'}`;

      irCodeEl.innerHTML = dslLines.map((row) => {
        const matched = Boolean(anchorId && row.nodes.includes(anchorId));
        const isWarn = warnLineSet.has(row.ln);
        const cls = [
          'pu-ir-src-row',
          matched ? 'is-match' : '',
          isWarn ? 'is-diagnostic' : '',
        ].filter(Boolean).join(' ');
        return `<div class="${cls}"><span class="pu-ir-ln">${row.ln}</span><span class="pu-ir-txt">${highlightCodeLine(row.text, 'py')}</span></div>`;
      }).join('');

      const firstTarget = irCodeEl.querySelector('.is-diagnostic') || irCodeEl.querySelector('.is-match');
      scrollToIrLine(firstTarget);
      return;
    }

    if (tab === 'pto' || tab === 'cpp') {
      const label = tab === 'pto' ? 'qk_pv.pto · PTO-ISA 汇编指令流' : 'qk_pv.cpp · AIC/AIV 生成 Kernel 代码';
      irTitleEl.textContent = label;
      irStatsEl.innerHTML = '';
      irCodeEl.innerHTML = `<div class="pu-ir-empty">正在加载 ${tab === 'pto' ? 'qk_pv.pto' : 'qk_pv.cpp'} …</div>`;

      const src = await fetchIsaFile(tab);
      if (token !== irRenderToken) return;

      const countRe = (re) => src.lines.reduce((n, l) => n + (re.test(l) ? 1 : 0), 0);
      const cLoad = countRe(/pto\.tload|TLOAD\(/);
      const cMatmul = countRe(/\bpto\.tmatmul|\bTMATMUL(?:_ACC)?\(/);
      const cVec = countRe(/pto\.trowmax|pto\.texp\b|pto\.trowsum|TROWMAX|TEXP\(|TROWSUM/);
      const cSync = countRe(/pto\.t(?:push|pop|free)_|\b(?:TPUSH|TPOP|TFREE)</);
      const cStore = countRe(/pto\.tstore|TSTORE\(/);

      irStatsEl.innerHTML = `<span class="pu-ir-stat-eq">${src.lines.length} 行</span>`;

      const isaGroups = [
        { id: 'isa.load', label: 'TLOAD 搬入' },
        { id: 'isa.matmul', label: 'TMATMUL 矩阵' },
        { id: 'isa.c2v', label: 'C2V 推送' },
        { id: 'isa.softmax', label: 'Softmax 向量' },
        { id: 'isa.v2c', label: 'V2C 回传' },
        { id: 'isa.store', label: 'TSTORE 写回' },
      ];
      const chipsHtml = isaGroups
        .map((g) => {
          const sel = state.selectedId === g.id ? ' is-selected' : '';
          return `<button type="button" class="pu-ir-chip${sel}" data-ir-node="${escHtml(g.id)}">${escHtml(g.label)}</button>`;
        })
        .join('');

      irMetaEl.innerHTML = `
        <div class="pu-ir-meta-sec">
          <h4>后端产物文件</h4>
          <p class="pu-ir-meta-intent">${escHtml(src.file)}（由 P51 最终 IR 降级生成，点击下方指令分组或画布节点即可定位）</p>
        </div>
        <div class="pu-ir-meta-sec">
          <h4>硬件管线指令统计</h4>
          <div class="pu-ir-metrics-grid">
            <div class="pu-ir-metric-card"><span class="pu-ir-metric-label">Cube 矩阵</span><span class="pu-ir-metric-val">${cMatmul}</span></div>
            <div class="pu-ir-metric-card"><span class="pu-ir-metric-label">Vector Softmax</span><span class="pu-ir-metric-val">${cVec}</span></div>
            <div class="pu-ir-metric-card"><span class="pu-ir-metric-label">DMA Load/Store</span><span class="pu-ir-metric-val">${cLoad} / ${cStore}</span></div>
            <div class="pu-ir-metric-card"><span class="pu-ir-metric-label">跨核同步</span><span class="pu-ir-metric-val">${cSync}</span></div>
          </div>
        </div>
        <div class="pu-ir-meta-sec">
          <h4>按指令分组定位</h4>
          <div class="pu-ir-chips">${chipsHtml}</div>
        </div>
      `;

      if (!src.lines.length) {
        irCodeEl.innerHTML = `<div class="pu-ir-empty">未能加载 ${escHtml(src.file)}</div>`;
        return;
      }

      const matches = getBackendAnchor(state.selectionAnchor || state.selectedId, tab);
      const opRe = /pto\.t[a-z_]+|TLOAD\(|TMATMUL\(|TSTORE\(|TROWMAX|TEXP\(|TROWSUM|TPUSH_|TPOP_|TFREE_/;
      const codeLang = tab === 'pto' ? 'pto' : 'cpp';
      irCodeEl.innerHTML = src.lines
        .map((txt, idx) => {
          const matched = matches(txt, idx + 1);
          const isOp = opRe.test(txt);
          return `<div class="pu-ir-src-row${matched ? ' is-match' : ''}${isOp ? ' is-op' : ''}"><span class="pu-ir-ln">${idx + 1}</span><span class="pu-ir-txt">${highlightCodeLine(txt, codeLang)}</span></div>`;
        })
        .join('');

      const matchedRows = irCodeEl.querySelectorAll('.is-match');
      if (state.selectionAnchor) {
        const label = state.nodeRegistry.get(state.selectionAnchor)?.label || state.selectionAnchor;
        const message = matchedRows.length
          ? `${label} · ${matchedRows.length} 处静态指令位置`
          : `${label} 在此产物中无已确认的指令位置`;
        irMetaEl.querySelector('.pu-ir-meta-sec').insertAdjacentHTML('beforeend', `<p class="pu-evidence-note">${escHtml(message)}</p>`);
      }
      scrollToIrLine(matchedRows[0] || (!state.selectionAnchor ? irCodeEl.querySelector('.is-op') : null));
      return;
    }

    const passIdx = state.passIndex;
    const prevIdx = Math.max(0, passIdx - 1);
    const p = lastDomain.currentPass;

    // 1. Render left Pass Trajectory & Delta Summary Rail immediately
    irTitleEl.textContent =
      passIdx === 0
        ? 'P00 · Frontend IR (Baseline)'
        : `P${pad2(prevIdx)} → P${pad2(passIdx)} · ${p.name}`;

    const metricsBefore = p.metrics?.before || {};
    const metricsAfter = p.metrics?.after || {};
    const metricDefs = [
      { key: 'statements', label: '语句' },
      { key: 'loops', label: '循环' },
      { key: 'allocations', label: '分配' },
      { key: 'callables', label: '函数' },
    ];
    const metricsHtml = metricDefs
      .map((md) => {
        const b = metricsBefore[md.key] ?? 0;
        const a = metricsAfter[md.key] ?? 0;
        const diff = a - b;
        const cls = diff > 0 ? 'is-pos' : diff < 0 ? 'is-neg' : 'is-zero';
        const diffStr = diff > 0 ? `+${diff}` : diff < 0 ? `${diff}` : '±0';
        return `
          <div class="pu-ir-metric-card">
            <span class="pu-ir-metric-label">${md.label}</span>
            <span class="pu-ir-metric-val">${a} <span class="pu-ir-metric-delta ${cls}">${diffStr}</span></span>
          </div>`;
      })
      .join('');

    const affected = [...lastDomain.touched].filter((id) => lastDomain.visibleIds.has(id));
    const chipsHtml = affected.length
      ? affected
          .map((id) => {
            const label = lastDomain.nodeData.get(id)?.label || id;
            const sel = state.selectedId === id ? ' is-selected' : '';
            return `<button type="button" class="pu-ir-chip${sel}" data-ir-node="${escHtml(id)}">${escHtml(label)}</button>`;
          })
          .join('')
      : '<span style="color:#71717a;font-size:11px;">本 Pass 未改写 qk_pv 图节点</span>';

    irMetaEl.innerHTML = `
      <div class="pu-ir-meta-sec">
        <h4>Pass 变更说明</h4>
        <p class="pu-ir-meta-intent">${escHtml(p.contract?.intent || p.summary || '—')}</p>
      </div>
      <div class="pu-ir-meta-sec">
        <h4>IR 规模变化</h4>
        <div class="pu-ir-metrics-grid">${metricsHtml}</div>
      </div>
      <div class="pu-ir-meta-sec">
        <h4>受影响对象 (${affected.length})</h4>
        <div class="pu-ir-chips">${chipsHtml}</div>
      </div>
    `;

    irCodeEl.innerHTML = '<div class="pu-ir-empty">正在加载真实 Pass IR 快照…</div>';

    // 2. Fetch real Before & After IR snapshots
    const [beforeSlice, afterSlice] =
      passIdx === 0
        ? [await fetchIrSlice(0), await fetchIrSlice(0)]
        : await Promise.all([fetchIrSlice(prevIdx), fetchIrSlice(passIdx)]);
    if (token !== irRenderToken) return;

    if (!afterSlice.lines.length || !beforeSlice.lines.length) {
      irStatsEl.innerHTML = '';
      const missing = [beforeSlice, afterSlice].find((slice) => !slice.lines.length);
      irCodeEl.innerHTML = `<div class="pu-ir-empty">未在 ${escHtml(missing.file)} 中提取到 qk_pv 源码段</div>`;
      return;
    }

    const ops = computeLineDiff(beforeSlice.lines, afterSlice.lines);
    let addCount = 0;
    let delCount = 0;
    ops.forEach((op) => {
      if (op.type === 'add') addCount++;
      else if (op.type === 'del') delCount++;
    });
    irStatsEl.innerHTML =
      addCount || delCount
        ? `<span class="pu-ir-stat-add">+${addCount}</span><span class="pu-ir-stat-del">-${delCount}</span>`
        : '<span class="pu-ir-stat-eq">qk_pv IR 无变化</span>';

    const irObjectId = getIsaSourceId(state.selectedId) || state.selectedId;
    const symRe = getIrSymbolRegex(irObjectId);

    // Filter to changed hunks (+3 lines context) when irChangesOnly is enabled
    let displayOps = ops;
    if (state.irChangesOnly && (addCount > 0 || delCount > 0)) {
      const keep = new Uint8Array(ops.length);
      ops.forEach((op, idx) => {
        if (op.type !== 'eq' || (symRe && symRe.test(op.right?.text || op.left?.text || ''))) {
          for (let k = Math.max(0, idx - 3); k <= Math.min(ops.length - 1, idx + 3); k++) keep[k] = 1;
        }
      });
      displayOps = [];
      let skipped = 0;
      for (let i = 0; i < ops.length; i++) {
        if (keep[i]) {
          if (skipped > 0) {
            displayOps.push({ type: 'sep', skipped });
            skipped = 0;
          }
          displayOps.push(ops[i]);
        } else {
          skipped++;
        }
      }
      if (skipped > 0) displayOps.push({ type: 'sep', skipped });
    }

    if (state.irDiffMode === 'split') {
      const columns = [[], []];
      let buf = [];
      const flushBuf = () => {
        if (!buf.length) return;
        for (const row of pairSplitRows(buf)) {
          [row.left, row.right].forEach((line, side) => {
            const changed = row.kind === 'chg' && line;
            const cls = !line ? ' is-pad' : changed ? (side ? ' is-add' : ' is-del') : '';
            const match = line && symRe && symRe.test(line.text) ? ' is-match' : '';
            columns[side].push(`
              <div class="pu-ir-cell${cls}${match}">
                <span class="pu-ir-ln">${line?.ln || ''}</span>
                <span class="pu-ir-sign">${changed ? (side ? '+' : '−') : ''}</span>
                <span class="pu-ir-txt">${line ? highlightCodeLine(line.text, 'py') : ''}</span>
              </div>`);
          });
        }
        buf = [];
      };
      for (const op of displayOps) {
        if (op.type === 'sep') {
          flushBuf();
          columns.forEach(column => column.push(`<div class="pu-ir-hunk-sep">省略 ${op.skipped} 行未变动 IR</div>`));
        } else {
          buf.push(op);
        }
      }
      flushBuf();

      irCodeEl.innerHTML = `
        <div class="pu-ir-split-head">
          <div title="${escHtml(beforeSlice.file)}">变更前 · P${pad2(prevIdx)}</div>
          <div title="${escHtml(afterSlice.file)}">变更后 · P${pad2(passIdx)}</div>
        </div>
        <div class="pu-ir-pair">
          ${columns.map((column, side) => `<div class="pu-ir-pane" tabindex="0" aria-label="${side ? '变更后' : '变更前'} IR"><div class="pu-ir-lines">${column.join('')}</div></div>`).join('')}
        </div>`;

      // Match scroll ranges even when only one revision has an unusually long line.
      const panes = [...irCodeEl.querySelectorAll('.pu-ir-pane')];
      const lines = panes.map(pane => pane.firstElementChild);
      const width = Math.max(...lines.map(el => el.scrollWidth));
      lines.forEach(el => { el.style.minWidth = `max(100%, ${width}px)`; });
      panes.forEach((pane, side) => {
        const peer = panes[1 - side];
        pane.addEventListener('scroll', () => {
          if (peer.scrollLeft !== pane.scrollLeft) peer.scrollLeft = pane.scrollLeft;
          if (peer.scrollTop !== pane.scrollTop) peer.scrollTop = pane.scrollTop;
        });
      });
    } else {
      const rowsHtml = displayOps
        .map((op) => {
          if (op.type === 'sep') return `<div class="pu-ir-hunk-sep">··· 省略 ${op.skipped} 行未变动 IR ···</div>`;
          const txt = op.right ? op.right.text : op.left ? op.left.text : '';
          const matched = symRe && symRe.test(txt);
          const cls = op.type === 'add' ? ' is-add' : op.type === 'del' ? ' is-del' : '';
          const sign = op.type === 'add' ? '+' : op.type === 'del' ? '−' : '';
          return `
            <div class="pu-ir-uni-row${cls}${matched ? ' is-match' : ''}">
              <span class="pu-ir-ln">${op.left && op.left.ln ? op.left.ln : ''}</span>
              <span class="pu-ir-ln">${op.right && op.right.ln ? op.right.ln : ''}</span>
              <span class="pu-ir-sign">${sign}</span>
              <span class="pu-ir-txt">${highlightCodeLine(txt, 'py')}</span>
            </div>`;
        })
        .join('');
      irCodeEl.innerHTML = rowsHtml;
    }

    // Auto-scroll to matched symbol (or first changed line)
    // The earlier row may belong to either revision.
    const columns = [...irCodeEl.querySelectorAll('.pu-ir-pane')];
    const firstInView = selector => columns.length
      ? columns.map(pane => pane.querySelector(selector)).filter(Boolean)
        .sort((a, b) => a.offsetTop - b.offsetTop)[0]
      : irCodeEl.querySelector(selector);
    const firstTarget = firstInView('.is-match') || firstInView('.is-add, .is-del');
    scrollToIrLine(firstTarget);
    if (state.selectionAnchor) {
      const label = lastDomain.nodeData.get(irObjectId)?.label || state.selectionAnchor;
      const matchCount = irCodeEl.querySelectorAll('.is-match').length;
      const message = matchCount ? `${label} · ${matchCount} 处符号匹配` : `${label} 在当前快照中无已确认的源码位置`;
      irMetaEl.querySelector('.pu-ir-meta-sec').insertAdjacentHTML('beforeend', `<p class="pu-evidence-note">${escHtml(message)}</p>`);
    }
  }

  function toggleIrDrawer(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !state.showIrDrawer;
    if (state.showIrDrawer === next) {
      if (next) renderIrDrawer();
      return;
    }
    state.showIrDrawer = next;
    splitShellEl.style.setProperty('--ir-drawer-h', `${state.irDrawerHeight}px`);
    stageEl.classList.toggle('is-ir-open', next);
    irDrawerEl.inert = !next;
    if (lastDomain) { renderInspector(); syncSelectionControl(); }
    lastEvidenceKey = undefined;
    if (!next) irRenderToken++;
    irDrawerToggleBtn.classList.toggle('is-active', next);
    irDrawerToggleBtn.setAttribute('aria-expanded', String(next));
    irDrawerToggleBtn.textContent = next ? '收起' : '对照';
    irDrawerToggleBtn.dataset.tip = next ? '收起 IR 对照' : '查看当前 Pass 的 IR 对照';
    irDrawerToggleBtn.setAttribute('aria-label', irDrawerToggleBtn.dataset.tip);
    if (next) renderIrDrawer();
    else if (irDrawerEl.contains(document.activeElement)) irDrawerToggleBtn.focus();
    if (lastDomain) render(true);
  }

  if (irDrawerToggleBtn) {
    irDrawerToggleBtn.addEventListener('click', () => {
      toggleIrDrawer();
    });
  }
  if (irDrawerEl) {
    irDrawerEl.querySelectorAll('[data-ir-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.irDrawerTab = btn.dataset.irTab;
        renderIrDrawer();
      });
    });
  }
  if (irCloseBtn) {
    irCloseBtn.addEventListener('click', () => toggleIrDrawer(false));
  }
  if (irChangesBtn) {
    irChangesBtn.addEventListener('click', () => {
      state.irChangesOnly = !state.irChangesOnly;
      irChangesBtn.classList.toggle('is-active', state.irChangesOnly);
      irChangesBtn.setAttribute('aria-pressed', String(state.irChangesOnly));
      renderIrDrawer();
    });
  }
  if (irModeBtn) {
    irModeBtn.addEventListener('click', () => {
      state.irDiffMode = state.irDiffMode === 'split' ? 'unified' : 'split';
      irModeBtn.textContent = state.irDiffMode === 'split' ? '左右对照' : '统一视图';
      irModeBtn.classList.toggle('is-active', state.irDiffMode === 'split');
      irModeBtn.setAttribute('aria-pressed', String(state.irDiffMode === 'split'));
      renderIrDrawer();
    });
  }
  if (irMetaEl) {
    irMetaEl.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-ir-node]');
      if (!chip) return;
      const id = chip.dataset.irNode;
      if (id.startsWith('isa.') && !state.showIsa) {
        state.isaRequested = true;
        state.showMemBand = false;
        state.showDpBand = false;
        for (const button of [memBandToggleBtn, dpBandToggleBtn]) {
          button.classList.remove('is-mem-on');
          button.setAttribute('aria-pressed', 'false');
        }
        selectObject(id);
        setPassIndex(isaPassIndex(), true);
      } else {
        selectObject(id);
        render(false);
      }
    });
  }
  if (irResizeHandle) {
    function resizeDrawer(height) {
      const maximum = Math.max(170, Math.round(window.innerHeight * .46));
      state.irDrawerHeight = Math.min(maximum, Math.max(170, Math.round(height)));
      splitShellEl.style.setProperty('--ir-drawer-h', `${state.irDrawerHeight}px`);
      irResizeHandle.setAttribute('aria-valuemin', '170');
      irResizeHandle.setAttribute('aria-valuemax', maximum);
      irResizeHandle.setAttribute('aria-valuenow', state.irDrawerHeight);
      if (state.showIrDrawer && lastDomain) render(true);
    }
    resizeDrawer(state.irDrawerHeight);
    window.addEventListener('resize', () => resizeDrawer(state.irDrawerHeight));
    irResizeHandle.addEventListener('keydown', (event) => {
      if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      resizeDrawer(state.irDrawerHeight + (event.key === 'ArrowUp' ? 20 : -20));
    });
    irResizeHandle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const startY = e.clientY;
      const startH = state.irDrawerHeight;
      stageEl.classList.add('is-ir-resizing');
      const onMove = (ev) => {
        resizeDrawer(startH + startY - ev.clientY);
      };
      const onUp = () => {
        stageEl.classList.remove('is-ir-resizing');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }

  function closeOverlay() {
    state.overlayView = null;
    syncOverlayButtons();
    overlayBackdrop.classList.remove('is-open');
  }

  overlayFrame.addEventListener('load', () => {
    if (state.pendingAgentCmd) {
      const cmd = state.pendingAgentCmd;
      state.pendingAgentCmd = null;
      setTimeout(() => sendOverlayCmd(cmd), 140);
    }
  });

  topOverlayBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.overlayView;
      if (state.overlayView === v) closeOverlay();
      else openOverlay(v);
    });
  });

  sheetTabBtns.forEach((btn) => btn.addEventListener('click', () => openOverlay(btn.dataset.sheetView)));
  overlayClose.addEventListener('click', closeOverlay);
  overlayBackdrop.addEventListener('click', (e) => { if (e.target === overlayBackdrop) closeOverlay(); });

  window.addEventListener('message', (ev) => {
    const msg = ev.data;
    if (!msg || msg.type !== 'poi-agent-cmd') return;
    if (typeof msg.passIdx === 'number') {
      stopPlay();
      setPassIndex(msg.passIdx);
    }
    if (msg.view === 'unified' || msg.view === 'overview' || msg.view === 'topology') {
      closeOverlay();
      if (msg.selectNode) { selectObject(msg.selectNode); render(false); }
      return;
    }
    if (msg.view === 'memory') {
      closeOverlay();
      setBottomBand('memory');
      return;
    }
    if (msg.view === 'datapath') {
      closeOverlay();
      if (msg.fault !== undefined) state.sim.dpFault = msg.fault;
      if (msg.dpSim) Object.assign(state.sim, msg.dpSim);
      setBottomBand('datapath');
      return;
    }
    if (msg.view && VIEW_LABELS[msg.view]) openOverlay(msg.view, msg);
  });

  window.addEventListener('resize', () => {
    if (lastLayout && (state.sim.diagCase === 'backend-spill' || computeVerticalCompactFactor() !== (lastLayout.compact || 0))) render(true);
    else if (!focusDiagnostic()) fitToView();
  });

  const dataControls = [passScrub, playBtn, resetBtn, zoomInBtn, zoomOutBtn, zoomFitBtn, dpBandToggleBtn,
    memBandToggleBtn, irDrawerToggleBtn, taskToggleBtn, isaToggleBtn];

  async function init() {
    stageEl.setAttribute('aria-busy', 'true');
    dataFailure.hidden = true;
    retryData.disabled = true;
    for (const control of dataControls) control.disabled = true;
    focusPhasePill.textContent = '加载中';
    focusPassName.textContent = '正在读取编译快照';
    focusSummary.textContent = '';
    try {
      const [graph, passes] = await Promise.all(['graph.json', 'passes.json'].map(async (file) => {
        try {
          if (window.location.protocol !== 'file:') {
            const response = await fetch(`${DATA_BASE}/${file}`);
            if (response.ok) return await response.json();
          }
        } catch (_) {}
        const key = file.replace('.json', '');
        if (window.__PASS_UNIFIED_DATA__ && window.__PASS_UNIFIED_DATA__[key]) {
          return window.__PASS_UNIFIED_DATA__[key];
        }
        throw new Error(`${file} · 本地离线数据不可用`);
      }));
      if (!graph.initialState || !graph.nodes?.length || !graph.edges || !passes.passes?.length || !passes.phases) {
        throw new Error('编译快照缺少必需字段');
      }
      state.graph = graph;
      state.passes = passes;
      state.nodeRegistry = new Map(graph.nodes.map((n) => [n.id, n]));
      state.edgeRegistry = new Map(graph.edges.map((e) => [e.id, e]));
      const params = new URLSearchParams(window.location.search);
      if (params.get('diag') === '0' && diagPanelEl && diagToggleBtn) {
        diagPanelEl.hidden = true;
        diagToggleBtn.setAttribute('aria-expanded', 'false');
      }
      if (params.has('pass')) {
        const index = Number(params.get('pass'));
        if (index === 0 || passes.passes.some((pass) => pass.index === index)) state.passIndex = index;
      }
      if (params.get('autoplay') === '1' && !params.has('pass')) {
        state.passIndex = 0;
      }
      syncIsaProjection();
      for (const control of dataControls) control.disabled = false;
      const view = params.get('view');
      if (view === 'memory' || view === 'memory-architecture') {
        setBottomBand('memory');
      } else {
        buildPassRail();
        render(true);
      }
      if (params.get('autoplay') === '1') {
        setTimeout(() => startPlay(true), 800);
      }
    } catch (error) {
      focusPhasePill.textContent = '不可用';
      focusPassName.textContent = '数据加载失败';
      dataFailureText.textContent = `无法读取编译快照 · ${error.message}`;
      dataFailure.hidden = false;
    } finally {
      stageEl.setAttribute('aria-busy', 'false');
      retryData.disabled = false;
    }
  }

  retryData.addEventListener('click', init);
  init();
})();
