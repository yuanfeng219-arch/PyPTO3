/* Pass Object Inspector · Low-Noise Streamlined Controller */
(function initPassObjectInspector() {
  'use strict';

  const datasets = window.PASS_OBJECT_DATASETS || [];
  const flowScenes = window.PASS_FLOW_SCENES || {};
  const slotDetailsMap = window.PASS_SLOT_DETAILS || {};
  if (!datasets.length) return;

  const $ = (id) => document.getElementById(id);
  const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));

  const fmtKiB = (bytes) => {
    if (!Number.isFinite(bytes)) return '—';
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MiB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(bytes % 1024 === 0 ? 0 : 1)} KiB`;
    return `${bytes} B`;
  };

  const params = new URLSearchParams(window.location.search);
  const initialDs = datasets.find((d) => d.id === params.get('target')) || datasets[0];
  const isStandalonePass = document.body?.dataset?.standalonePass === 'true';

  const initialView = params.get('view') === 'contract'
    ? 'matrix'
    : (params.get('view') || (isStandalonePass ? 'matrix' : 'memory'));

  const state = {
    datasetId: initialDs.id,
    passIdx: initialDs.defaultPassIdx,
    selectedObjectId: null,
    hoverObjectId: null,
    view: initialView,
    passPanelOpen: isStandalonePass || params.get('panel') === 'open' || params.has('view'),
    passPanelMax: isStandalonePass,
    passPanelPct: 56,
    activeFinding: null,
    hideNoOp: true,
    matrixContractsCollapsed: true,
    matrixDetailOpen: false,
    matrixDetailMode: 'memory',
    matrixTopPct: 47,
    dpPipeFilter: 'all',
    dpFault: null,
    search: '',
    collapsedGroups: { value: false, func: false, buffer: false },
    topoTransform: { x: 24, y: 24, scale: 1 },
    flowStep: 5, // Landed full-pipeline stage (1..6 -> index 5)
    prevFlowStep: 5,
    flowPlaying: false,
    rightPanelMode: 'sram', // 'sram' | 'lifetime'
    flowCam: { x: 20, y: 12, scale: 0.85, fittedFor: '' },
    lvHover: null,
    lvLocked: null,
    semanticDetailActive: false,
    sim: { unroll: 2, stages: 2, qHoist: false, ubReuse: '18->1' },
    dpSim: { headTileM: 32, slotNum: 2, skew: null, dualAiv: null, kUnroll: null },
    expandedNodes: new Set(),
    collapsedNodes: new Set(),
    nodeFilters: {}
  };

  let flowPlayTimer = null;
  let dpPlayTimer = null;
  let tokenAnimRaf = null;
  let prevTokenCoords = new Map();
  let stAnimRaf = null;
  let prevStCoords = new Map();

  function currentDataset() {
    return datasets.find((d) => d.id === state.datasetId) || datasets[0];
  }

  function currentFlowScene(ds) {
    return flowScenes[ds.id] || flowScenes.csa_qk_pv;
  }

  function currentPassObj(ds) {
    const exact = ds.passes.find((p) => p.idx === state.passIdx);
    if (exact) return exact;
    if (state.view === 'opmix' || state.view === 'dataflow') {
      const snap = snapAt(ds, state.passIdx);
      if (snap) return syntheticPassObj(ds, snap);
    }
    let best = ds.passes[0];
    for (const p of ds.passes) {
      if (p.idx <= state.passIdx) best = p;
    }
    return best;
  }

  function syncFlowStepFromPass(ds) {
    const scene = currentFlowScene(ds);
    let matched = 0;
    for (const st of scene.stages) {
      if (state.passIdx >= st.passIdx) matched = st.step;
    }
    state.flowStep = matched;
  }

  function setFlowStep(step) {
    const ds = currentDataset();
    const scene = currentFlowScene(ds);
    const clamped = Math.max(0, Math.min(scene.stages.length - 1, step));
    state.prevFlowStep = state.flowStep;
    state.flowStep = clamped;
    state.passIdx = scene.stages[clamped].passIdx;
    renderAll({ animateTokens: true });
  }

  const DP_MILESTONES = [
    { idx: 0, tag: 'Tensor' },
    { idx: 11, tag: 'Tile' },
    { idx: 19, tag: '推导空间' },
    { idx: 23, tag: '拆核建管' },
    { idx: 25, tag: 'AIV×2', warn: true },
    { idx: 28, tag: '跨核斜切' },
    { idx: 30, tag: '流水展开' },
    { idx: 36, tag: '定址完成' }
  ];

  function stopDpPlay() {
    if (dpPlayTimer) {
      clearInterval(dpPlayTimer);
      dpPlayTimer = null;
    }
    state.dpPlaying = false;
  }

  function toggleDpPlay() {
    if (state.dpPlaying) {
      stopDpPlay();
      renderAll();
      return;
    }
    const idxs = DP_MILESTONES.map((m) => m.idx);
    if (state.passIdx >= idxs[idxs.length - 1]) {
      state.passIdx = idxs[0];
      syncFlowStepFromPass(currentDataset());
    }
    state.dpPlaying = true;
    renderAll();
    dpPlayTimer = setInterval(() => {
      const curPos = idxs.findIndex((x) => x >= state.passIdx);
      const nextPos = curPos === -1 ? 0 : curPos + 1;
      if (nextPos >= idxs.length) {
        stopDpPlay();
        renderAll();
        return;
      }
      state.passIdx = idxs[nextPos];
      syncFlowStepFromPass(currentDataset());
      renderAll();
    }, 1650);
  }

  function stopFlowPlay() {
    stopDpPlay();
    if (flowPlayTimer) {
      clearInterval(flowPlayTimer);
      flowPlayTimer = null;
    }
    state.flowPlaying = false;
    const btn = $('flowPlayBtn');
    if (btn) {
      btn.textContent = '▶';
      btn.classList.remove('is-playing');
    }
  }

  function toggleFlowPlay() {
    const scene = currentFlowScene(currentDataset());
    if (state.flowPlaying) {
      stopFlowPlay();
      return;
    }
    if (state.flowStep >= scene.stages.length - 1) {
      state.flowStep = 0;
      state.passIdx = scene.stages[0].passIdx;
      renderAll({ animateTokens: true });
    }
    state.flowPlaying = true;
    const btn = $('flowPlayBtn');
    if (btn) {
      btn.textContent = '⏸';
      btn.classList.add('is-playing');
    }
    flowPlayTimer = setInterval(() => {
      const curScene = currentFlowScene(currentDataset());
      if (state.flowStep >= curScene.stages.length - 1) {
        stopFlowPlay();
        return;
      }
      setFlowStep(state.flowStep + 1);
    }, 1250);
  }

  function resolveObjectAtPass(obj, passIdx) {
    let active = null;
    let exactEvent = null;
    for (const ev of obj.events) {
      if (ev.pass <= passIdx) active = ev;
      if (ev.pass === passIdx) exactEvent = ev;
    }
    const firstPass = obj.events[0]?.pass ?? 0;
    const eliminatedEvent = obj.events.find((e) => e.kind === 'eliminated');
    const isAlive = passIdx >= firstPass && (!eliminatedEvent || passIdx < eliminatedEvent.pass);
    return {
      born: passIdx >= firstPass,
      isAlive,
      eliminated: !!(eliminatedEvent && passIdx >= eliminatedEvent.pass),
      state: active,
      exactEvent,
      firstPass
    };
  }

  function resolvePropertiesAtPass(ds, passIdx) {
    const set = new Set();
    for (const p of ds.passes) {
      if (p.idx > passIdx) break;
      (p.invalidated || []).forEach((prop) => set.delete(prop));
      (p.produced || []).forEach((prop) => set.add(prop));
    }
    return Array.from(set);
  }

  const objLabel = (obj) => obj?.label || obj?.name || obj?.id || '';

  const IR_PROP_META = {
    TypeChecked: { zh: '前端类型检查通过', desc: '张量 shape、dtype 与接口签名校验通过' },
    InlineFunctionsEliminated: { zh: '内联函数已展开', desc: '辅助 inline 函数已全部展开为内联语句' },
    StructuredCtrlFlow: { zh: '结构化控制流', desc: '无非结构化 break / continue 跳转' },
    SSAForm: { zh: '静态单赋值 (SSA)', desc: '每个值仅定义一次，便于数据流分析；引入 MemRef 后退出' },
    NormalizedStmtStructure: { zh: '规整语句结构', desc: '语句块处于平铺规整形态，部分 Pass 改写会暂时破坏并重建' },
    NoNestedCalls: { zh: '无嵌套算子调用', desc: '嵌套表达式已拆平为三地址码临时变量' },
    SplitIncoreOrch: { zh: '核函数 / 编排切分', desc: '已从主机编排中抽出设备端 InCore 核函数' },
    ClusterOutlined: { zh: 'SPMD 多核启动层', desc: '已提取多核并发启动包装函数' },
    IncoreTileOps: { zh: '核内 Tile 算子', desc: 'InCore 内的 Tensor 计算已降级为硬件分块 Tile 算子' },
    TileOps2D: { zh: '2D Tile 规整', desc: 'Tile 视图已规整为后端要求的 2D 形状' },
    TileMemoryInferred: { zh: '片上空间已推导', desc: '全部 Tile 已求解 Mat/Left/Right/Acc/Vec 归属' },
    MixedKernelExpanded: { zh: 'AIC / AIV 已拆核', desc: '混合核已拆为独立 Cube (AIC) 与 Vector (AIV) 函数' },
    HasMemRefs: { zh: '已建逻辑槽位', desc: 'Tile 已绑定 pl.tile.alloc 逻辑 MemRef，尚未分配物理偏移' },
    AllocatedMemoryAddr: { zh: '物理地址已定址', desc: '全部片上槽位已确定物理字节偏移并通过容量校验' },
    CallDirectionsResolved: { zh: '调用方向已推导', desc: '跨函数实参已标注 Input / InOut / OutputExisting / Scalar' },
    CommDomainScopesMaterialized: { zh: '通信上下文已注入', desc: '跨卡 DistributedTensor 通信域上下文 (CommCtx) 就绪' },
    RuntimeScopesMaterialized: { zh: '运行时作用域物化', desc: '编排侧已显式插入 RuntimeScopeStmt (PTO2_SCOPE)' },
    IterArgCarryClassified: { zh: '循环携带别名分类', desc: '编排侧循环携带变量别名策略已分类完成' }
  };

  function glyphForEvent(kind) {
    switch (kind) {
      case 'created': return { sym: '●', cls: 'poi-glyph--created' };
      case 'mutated': return { sym: '◆', cls: 'poi-glyph--mutated' };
      case 'split':
      case 'cloned': return { sym: '❖', cls: 'poi-glyph--cloned' };
      case 'reused': return { sym: '◈', cls: 'poi-glyph--reused' };
      case 'eliminated': return { sym: '✕', cls: 'poi-glyph--eliminated' };
      default: return { sym: '·', cls: '' };
    }
  }

  function classShortTitle(cls) {
    if (cls === 'memory' || cls === 'value') return '数据与内存 (Tensor → Tile → MemRef)';
    if (cls === 'func') return '核函数拓扑';
    return '片上存储池';
  }

  function shortPassName(name) {
    return name
      .replace(/^ConvertTensorToTileOps$/, 'Tensor→Tile')
      .replace(/^InferTileMemorySpace$/, 'InferSpace')
      .replace(/^ResolveBackendOpLayouts$/, 'FixLayouts')
      .replace(/^ExpandMixedKernel$/, 'SplitKernel')
      .replace(/^LowerPipelineLoops$/, 'Pipeline×2')
      .replace(/^CanonicalizeIOOrder$/, 'HoistLoad')
      .replace(/^MaterializeSemanticAliases$/, 'MustAlias')
      .replace(/^AllocateMemoryAddr$/, 'AllocAddr')
      .replace(/^DeriveCallDirections$/, 'CallDirs')
      .replace(/^MaterializeRuntimeScopes$/, 'RuntimeScope');
  }

  function filteredObjects(ds) {
    const q = state.search.trim().toLowerCase();
    if (!q) return ds.objects;
    return ds.objects.filter((obj) => {
      const hay = [
        objLabel(obj),
        obj.role,
        ...obj.events.map((e) => `${e.symbol} ${e.space} ${e.memref} ${e.ops}`)
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  // ==================== HEADER & SLIM EXPLORER ====================

  function renderHeader(ds, passObj) {
    const sel = $('targetSelect');
    if (sel.options.length !== datasets.length) {
      sel.innerHTML = datasets.map((d) => (
        `<option value="${esc(d.id)}">${esc(d.shortName)} (${esc(d.target)})</option>`
      )).join('');
    }
    sel.value = ds.id;

    const isFlow = state.view === 'memory';
    const frameEl = document.querySelector('.poi-ide-frame');
    if (frameEl) frameEl.classList.add('is-swimlane-mode');
    syncBottomPassPanelLayout();

    $('flowHeaderControls').hidden = !isFlow;
    $('flowCamControls').hidden = !isFlow;
    const stdCtrl = $('stdHeaderControls');
    if (stdCtrl) stdCtrl.hidden = isFlow;
    const isQkPv = ds.id === 'csa_qk_pv';
    const paramsRail = $('kernelParamsRail');
    if (paramsRail) paramsRail.hidden = !isFlow || !isQkPv;
    const causesRail = $('anomalyTraceGroup');
    if (causesRail) causesRail.hidden = !isFlow || !isQkPv;
    const stageShell = document.querySelector('.poi-stage-shell');
    if (stageShell) stageShell.classList.toggle('is-non-canvas', !isFlow);
    const passPanel = $('bottomPassPanel');
    if (passPanel) passPanel.classList.toggle('is-non-canvas', !isFlow);
    $('clearSelBtn').hidden = !state.selectedObjectId;
    const toggleNoOpBtn = $('toggleNoOpBtn');
    if (toggleNoOpBtn) toggleNoOpBtn.hidden = !PASS_FILTER_VIEWS.has(state.view);

    const banner = $('poiFindingBanner');
    if (banner) banner.hidden = true;

    const heroTitle = $('passHeroTitle');
    if (heroTitle) {
      heroTitle.textContent = ds.kernelName || ds.shortName || 'qk_pv';
    }
    const kMenu = $('kernelPickerMenu');
    if (kMenu) {
      kMenu.innerHTML = datasets.map((d) => {
        const active = d.id === ds.id;
        return `
          <button type="button" class="poi-kernel-opt ${active ? 'is-selected' : ''}" role="option" aria-selected="${active}" data-pick-kernel="${esc(d.id)}">
            <span class="poi-kernel-opt-top">
              <span class="poi-kernel-opt-name">${esc(d.kernelName || d.shortName)}</span>
              ${d.kernelBadge ? `<span class="poi-kernel-opt-badge">${esc(d.kernelBadge)}</span>` : ''}
              ${active ? '<span class="poi-kernel-opt-check" aria-hidden="true">✓</span>' : ''}
            </span>
            <span class="poi-kernel-opt-sub">${esc(d.kernelSub || d.target)}</span>
          </button>
        `;
      }).join('');
    }

    if (isFlow) {
      const scene = currentFlowScene(ds);
      $('flowStagePills').innerHTML = scene.stages.map((st) => {
        const active = st.step === state.flowStep;
        const hasIssue = st.step === 3;
        const code = `P${String(st.passIdx).padStart(2, '0')}`;
        return `
          <button type="button" class="poi-pass-tick ${active ? 'is-current' : ''} ${hasIssue ? 'has-issue' : ''}" role="tab" aria-selected="${active}" data-flow-step="${st.step}" title="${esc(st.short)} · ${esc(st.note)}">
            <span>${esc(code)}</span>
          </button>
        `;
      }).join('');
      const curSt = scene.stages[Math.min(state.flowStep, scene.stages.length - 1)];
      const capEl = $('flowStepCaption');
      if (capEl && curSt) {
        const shortNames = ['DDR Tensor', '拆核与切分', '双缓冲裂变', '初始分配 · 53', '复用收敛 · 12', '物理定址'];
        capEl.textContent = shortNames[state.flowStep] || curSt.short.replace(/^\d+\.\s*/, '');
      }
      const playBtn = $('flowPlayBtn');
      if (playBtn) {
        playBtn.textContent = state.flowPlaying ? '⏸' : '▶';
        playBtn.classList.toggle('is-playing', state.flowPlaying);
      }
    } else {
      const passSel = $('passSelect');
      if (passSel) {
        const allPasses = passListForView(ds);
        const visiblePasses = state.hideNoOp ? allPasses.filter((p) => p.changed) : allPasses;
        passSel.innerHTML = visiblePasses.map((p) => (
          `<option value="${p.idx}">P${String(p.idx).padStart(2, '0')} · ${esc(p.name)}</option>`
        )).join('');
        if (!visiblePasses.some((p) => p.idx === passObj.idx)) {
          passSel.innerHTML = `<option value="${passObj.idx}">P${String(passObj.idx).padStart(2, '0')} · ${esc(passObj.name)}</option>` + passSel.innerHTML;
        }
        passSel.value = String(passObj.idx);
      }
      if (toggleNoOpBtn) {
        toggleNoOpBtn.classList.toggle('is-selected', state.hideNoOp);
        toggleNoOpBtn.setAttribute('aria-pressed', String(state.hideNoOp));
      }
    }
  }

  function renderExplorer(ds, passObj) {
    const list = filteredObjects(ds);
    $('explorerCount').textContent = `${list.length}`;

    const groups = [
      { key: 'memory', classes: ['value', 'buffer'] },
      { key: 'func', classes: ['func'] }
    ];
    const html = groups.map(({ key, classes }) => {
      const items = classes.flatMap((c) => list.filter((o) => o.cls === c));
      if (!items.length) return '';
      const collapsed = !!state.collapsedGroups[key];
      const rows = collapsed ? '' : items.map((obj) => {
        const res = resolveObjectAtPass(obj, passObj.idx);
        const cur = res.state || obj.events[0];
        const selected = state.selectedObjectId === obj.id;
        const spaceText = res.eliminated ? '已消除' : (res.born ? (cur.space || obj.kind || '活跃') : '待生成');
        return `
          <button type="button" class="poi-obj-row ${selected ? 'is-selected' : ''} ${!res.isAlive ? 'is-inactive' : ''} ${obj.cls === 'buffer' ? 'is-summary' : ''}" data-select-obj="${esc(obj.id)}" title="${esc(obj.role)}">
            <span class="poi-obj-name">${esc(objLabel(obj))}</span>
            <span class="poi-pill" data-space="${esc(cur.space || obj.kind || '')}">${esc(spaceText)}</span>
          </button>
        `;
      }).join('');

      return `
        <section class="poi-group">
          <button type="button" class="poi-group-head" data-toggle-group="${key}" aria-expanded="${!collapsed}">
            <span>${collapsed ? '▸' : '▾'} ${esc(classShortTitle(key))}</span>
            <span>${items.length}</span>
          </button>
          <div>${rows}</div>
        </section>
      `;
    }).join('');

    $('objectList').innerHTML = html || '<p class="poi-empty-prose">无匹配对象</p>';
  }

  // ==================== STREAMLINED 2-ZONE INFINITE CANVAS ====================

  function fitFlowCamera(scene, container = null, compact = false) {
    const vp = container || $('stageViewport');
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const padL = compact ? 16 : 248;
    const padR = compact ? 16 : 264;
    const padT = compact ? 12 : 100;
    const padB = compact ? 14 : 64;
    const w = Math.max(compact ? 260 : 400, rect.width - padL - padR);
    const h = Math.max(compact ? 160 : 220, rect.height - padT - padB);
    const activeModel = scene.liveness || scene.spacetime;
    const compactW = activeModel ? activeModel.worldW : 1710;
    const compactH = activeModel ? activeModel.worldH : scene.worldH;
    const minScale = compact ? 0.28 : 0.45;
    const scale = Math.min(1.16, Math.max(minScale, Math.min(w / compactW, h / compactH)));
    const x = Math.round(padL + (w - compactW * scale) / 2);
    const y = Math.round(padT + (h - compactH * scale) / 2);
    state.flowCam = { x, y, scale, fittedFor: `${state.datasetId}:${compact ? 'mx' : 'full'}` };
  }

  function defaultDetailModeForObj(obj) {
    if (!obj) return state.matrixDetailMode || 'memory';
    return obj.cls === 'func' ? 'topology' : 'memory';
  }

  function lockPillarForObject(ds, objId) {
    const scene = currentFlowScene(ds);
    const lv = scene && scene.liveness;
    if (!objId || !lv) {
      state.lvLocked = null;
      return;
    }
    const obj = ds.objects.find((o) => o.id === objId);
    if (obj && (obj.cls === 'buffer' || obj.cls === 'func')) {
      state.lvLocked = null;
      return;
    }
    const matches = (lv.pillars || []).filter((p) => p.objId === objId);
    if (!matches.length) {
      state.lvLocked = null;
      return;
    }
    const prefer = state.flowStep === 0
      ? matches.find((p) => p.col === 'DDR')
      : matches.find((p) => p.col !== 'DDR');
    const chosen = prefer || matches[0];
    state.lvLocked = chosen ? { type: 'pillar', pillarId: chosen.id } : null;
  }

  function syncMatrixRowHighlight() {
    if (state.view !== 'matrix') return;
    document.querySelectorAll('.poi-mx-top .poi-matrix-row[data-row-obj]').forEach((tr) => {
      tr.classList.toggle('is-selected', tr.dataset.rowObj === state.selectedObjectId);
    });
    const ctxEl = $('mxDetailCtx');
    if (ctxEl) {
      const ds = currentDataset();
      const passObj = currentPassObj(ds);
      const selObj = ds.objects.find((o) => o.id === state.selectedObjectId);
      ctxEl.textContent = `${selObj ? objLabel(selObj) : '全局截面'} @ P${String(passObj.idx).padStart(2, '0')} ${shortPassName(passObj.name)}`;
    }
  }

  function getNodeSlotItems(dsId, nodeId) {
    const key = slotDetailsMap[dsId] ? dsId : (dsId === 'csa_merge_pack' ? 'csa_merge' : dsId);
    const group = slotDetailsMap[key];
    if (!group) return [];
    const items = group[nodeId]
      || (nodeId === 'cm.sm' ? group['cm.rest'] : null)
      || (nodeId === 'm.v149' ? group['r.v_rope'] || group['m.v133'] : null)
      || (nodeId === 'm.v119' ? group['r.v_carry'] : null);
    return Array.isArray(items) ? items : [];
  }

  function isNodeExpanded(dsId, nodeId) {
    const items = getNodeSlotItems(dsId, nodeId);
    if (!items.length) return false;
    if (state.expandedNodes.has(nodeId)) return true;
    if (state.semanticDetailActive && !state.collapsedNodes.has(nodeId)) return true;
    return false;
  }

  function groupItemsByTarget(items) {
    const map = new Map();
    items.forEach((it) => {
      const target = it.to || it.mem;
      if (!map.has(target)) map.set(target, []);
      map.get(target).push(it);
    });
    return Array.from(map.entries())
      .map(([target, list]) => ({ target, list }))
      .sort((a, b) => b.list.length - a.list.length);
  }

  function calcExpandedExtraH(items, cardW, isMerge = false) {
    if (!items.length) return 0;
    if (!isMerge) {
      const cols = Math.max(6, Math.floor((cardW - 20) / 18));
      const rows = Math.ceil(items.length / cols);
      return rows * 18 + 16;
    }
    const groups = groupItemsByTarget(items);
    const cols = Math.max(6, Math.floor((cardW - 34) / 15));
    const shown = groups.slice(0, 4);
    let h = 10;
    shown.forEach((g) => {
      const rows = Math.ceil(g.list.length / cols);
      h += 22 + rows * 15 + 10;
    });
    if (groups.length > 4) h += 24;
    return h + 4;
  }

  function renderMergeBucketsSvg(nodeId, items, cardW, startY, space) {
    const groups = groupItemsByTarget(items);
    const bucketW = cardW - 20;
    const cols = Math.max(6, Math.floor((cardW - 34) / 15));
    const shown = groups.slice(0, 4);
    let cy = startY;
    let svg = '';

    shown.forEach((g) => {
      const rows = Math.ceil(g.list.length / cols);
      const bh = 20 + rows * 15 + 6;
      const shortTarget = g.target.replace(/^mem_/, '');
      const badge = `${g.list.length}→1`;
      const blocks = g.list.map((it, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const bx = 17 + c * 15;
        const by = cy + 20 + r * 15;
        const target = it.to || it.mem;
        const isHost = !it.to || it.to === it.mem || String(it.to).includes('pinned');
        return `<rect class="poi-tile-blk ${isHost ? 'is-host' : 'is-merged'}" x="${bx}" y="${by}" width="12" height="12" rx="2.5" data-tile-node="${esc(nodeId)}" data-tile-mem="${esc(it.mem)}" data-tile-name="${esc(it.tile || '—')}" data-tile-bytes="${it.bytes || 0}" data-tile-to="${esc(target)}" data-tile-space="${esc(space || it.space || '')}"></rect>`;
      }).join('');

      svg += `
        <g class="poi-merge-bucket" data-space="${esc(space || '')}">
          <rect class="poi-merge-bucket-bg" x="10" y="${cy}" width="${bucketW}" height="${bh}" rx="6"></rect>
          <text class="poi-merge-bucket-name" x="17" y="${cy + 14}">${esc(shortTarget)}</text>
          <text class="poi-merge-bucket-ratio" x="${10 + bucketW - 7}" y="${cy + 14}" text-anchor="end">${esc(badge)}</text>
          ${blocks}
        </g>
      `;
      cy += bh + 6;
    });

    if (groups.length > 4) {
      const restCount = groups.length - 4;
      const restTiles = groups.slice(4).reduce((s, g) => s + g.list.length, 0);
      svg += `<text class="poi-merge-bucket-more" x="14" y="${cy + 13}">+ 其余 ${restCount} 个独立槽 (${restTiles} Tiles)</text>`;
    }
    return svg;
  }

  function renderTileBlocksSvg(nodeId, items, cardW, startY, space) {
    const cols = Math.max(6, Math.floor((cardW - 20) / 18));
    const padX = 12;
    return items.map((it, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = padX + c * 18;
      const y = startY + r * 18;
      const target = it.to || it.mem;
      const isHost = !it.to || it.to === it.mem || String(it.to).includes('pinned');
      return `<rect class="poi-tile-blk ${isHost ? 'is-host' : 'is-merged'}" x="${x}" y="${y}" width="14" height="14" rx="3" data-tile-node="${esc(nodeId)}" data-tile-mem="${esc(it.mem)}" data-tile-name="${esc(it.tile || '—')}" data-tile-bytes="${it.bytes || 0}" data-tile-to="${esc(target)}" data-tile-space="${esc(space || it.space || '')}"></rect>`;
    }).join('');
  }

  const STAGE_X = 348;
  const STAGE_W = 616;
  const CARD_X = 368;
  const CARD_W = 576;
  const RIGHT_X = 1036;
  const RIGHT_W = 650;

  function computeSceneBoxes(scene, dsId, step) {
    const boxes = new Map();
    (scene.dagNodes || []).forEach((dn) => {
      boxes.set(dn.id, { x: dn.x, y: dn.y, w: dn.w, h: dn.h, baseH: dn.h, objId: dn.objId });
    });

    // Project active Zone 2 morphing cards into the compact central stage (CARD_X, CARD_W)
    (scene.tensorNodes || []).forEach((tn) => {
      boxes.set(tn.id, { x: CARD_X, y: tn.y, w: CARD_W, h: tn.h, baseH: tn.h, objId: tn.objId });
    });
    scene.computeNodes.forEach((cn) => {
      boxes.set(cn.id, { x: CARD_X + 10, y: cn.y, w: CARD_W - 20, h: cn.h, baseH: cn.h, objId: cn.objId });
    });
    (scene.pipeNodes || []).forEach((pn) => {
      boxes.set(pn.id, { x: CARD_X, y: pn.y, w: CARD_W, h: pn.h, baseH: pn.h, objId: pn.objId });
    });

    let rawOffsetY = 0;
    (scene.rawNodes || []).forEach((rn) => {
      const items = getNodeSlotItems(dsId, rn.id);
      const expanded = isNodeExpanded(dsId, rn.id);
      const extraH = expanded ? calcExpandedExtraH(items, CARD_W) : 0;
      boxes.set(rn.id, {
        x: CARD_X, y: rn.y + rawOffsetY, w: CARD_W, h: rn.h + extraH,
        baseH: rn.h, expanded, items, objId: rn.objId
      });
      rawOffsetY += extraH;
    });

    let mergeOffsetY = 0;
    (scene.mergeNodes || []).forEach((mn) => {
      const items = getNodeSlotItems(dsId, mn.id);
      const expanded = isNodeExpanded(dsId, mn.id);
      const extraH = expanded ? calcExpandedExtraH(items, CARD_W, true) : 0;
      boxes.set(mn.id, {
        x: CARD_X, y: mn.y + mergeOffsetY, w: CARD_W, h: mn.h + extraH,
        baseH: mn.h, expanded, items, objId: mn.objId
      });
      mergeOffsetY += extraH;
    });

    // Project Zone 3 SRAM banks into compact right zone (RIGHT_X, RIGHT_W)
    const bufferSlotMap = new Map();
    const origBufX = scene.buffers.length ? Math.min(...scene.buffers.map((b) => b.x)) : 2110;
    const origBufW = 606;
    const scaleW = RIGHT_W / origBufW;

    scene.buffers.forEach((buf) => {
      const bx = Math.round(RIGHT_X + (buf.x - origBufX) * scaleW);
      const bw = Math.round(buf.w * scaleW);
      boxes.set(buf.id, { x: bx, y: buf.y, w: bw, h: buf.h, baseH: buf.h, objId: buf.objId });
      const padX = 12;
      const innerW = bw - padX * 2;
      if (buf.vertical) {
        const topY = buf.y + 42;
        const gap = 8;
        const availH = buf.h - 54 - gap * (buf.slots.length - 1);
        const rowH = Math.floor(availH / buf.slots.length);
        const list = buf.slots.map((sl, i) => {
          const rect = { ...sl, x: bx + padX, y: topY + i * (rowH + gap), w: innerW, h: rowH, baseH: rowH, bankId: buf.id, bankX: bx, bankY: buf.y, bankH: buf.h, slotIdx: i, isHorizontalBank: false };
          boxes.set(sl.id, rect);
          return rect;
        });
        bufferSlotMap.set(buf.id, list);
      } else {
        const sy = buf.y + 40;
        const sh = buf.h - 52;
        const gap = 8;
        const usableW = innerW - gap * (buf.slots.length - 1);
        let cx = bx + padX;
        const list = buf.slots.map((sl, i) => {
          const sw = Math.floor(usableW * (sl.wPct || (1 / buf.slots.length)));
          const rect = { ...sl, x: cx, y: sy, w: sw, h: sh, baseH: sh, bankId: buf.id, bankX: bx, bankY: buf.y, bankH: buf.h, slotIdx: i, isHorizontalBank: true };
          cx += sw + gap;
          boxes.set(sl.id, rect);
          return rect;
        });
        bufferSlotMap.set(buf.id, list);
      }
    });

    return { boxes, bufferSlotMap };
  }

  function renderMemoryFlowCanvas(ds, { animateTokens = false, container = null, compact = false } = {}) {
    const target = container || $('stageViewport');
    const scene = currentFlowScene(ds);
    const step = state.flowStep;
    const prevStep = state.prevFlowStep ?? step;
    const stepChanged = animateTokens || prevStep !== step;
    const { boxes, bufferSlotMap } = computeSceneBoxes(scene, ds.id, step);

    const fitKey = `${state.datasetId}:${compact ? 'mx' : 'full'}`;
    if (state.flowCam.fittedFor !== fitKey) {
      requestAnimationFrame(() => {
        if (!target || !target.isConnected) return;
        if (!compact && state.view !== 'memory') return;
        if (compact && !(state.view === 'matrix' && state.matrixDetailOpen && state.matrixDetailMode === 'memory')) return;
        fitFlowCamera(scene, target, compact);
        applyFlowCamTransform();
      });
    }

    if (scene.liveness) {
      renderLivenessCanvas(ds, scene, animateTokens, target);
      return;
    }
    if (scene.spacetime) {
      renderSpacetimeCanvas(ds, scene, animateTokens, target);
      return;
    }

    const focusId = state.hoverObjectId || state.selectedObjectId;
    const isHot = (objId) => !!(focusId && objId === focusId);

    const stageMetaByStep = [
      { kicker: 'STAGE 1 / 6 · GLOBAL TENSOR (P0)', title: '全局 DDR Tensor', sub: 'DDR / GM 全局大张量，准备切分为片上 Tile' },
      { kicker: 'STAGE 2 / 6 · TENSOR → TILE (P21)', title: '切分后的片上 Tile', sub: '按 AIC / AIV 核域切分为核内小 Tile' },
      { kicker: 'STAGE 3 / 6 · PIPELINE FISSION (P32)', title: '双缓冲裂变 (1 → 2 Ping / Pong)', sub: '流水关键 Tile 原地裂变为 S0 (Ping) 与 S1 (Pong)' },
      { kicker: 'STAGE 4 / 6 · INITIAL ALLOC (P35)', title: `初始分配 (${ds.id === 'paged_attention' ? '179' : '53'} MemRef · 超限)`, sub: '逐变量独立占槽，点击角标或放大可看全部蓝色小块' },
      { kicker: 'STAGE 5 / 6 · REUSE MERGE (P38)', title: `复用收敛 (→ ${ds.id === 'paged_attention' ? '36' : '12'} MemRef)`, sub: '同生命周期不重叠的 Tile 归并进宿主槽位桶，消除溢出' },
      { kicker: 'STAGE 6 / 6 · PHYSICAL BINDING (P40)', title: '复用收敛 → 物理定址落盘', sub: '最终 MemRef 锁定右侧片上 SRAM 精确偏移地址' }
    ];
    const curMeta = stageMetaByStep[Math.min(step, stageMetaByStep.length - 1)];

    const rightZoneMeta = state.rightPanelMode === 'lifetime'
      ? { kicker: 'RUNTIME · EXECUTION TIMELINE (MOCK)', title: '硬件 Buffer 执行期生命周期 (μs)' }
      : { kicker: 'HARDWARE · ON-CHIP SRAM', title: '片上物理缓冲池 (P40)' };

    const zonesSvg = `
      <g transform="translate(24, 18)">
        <text class="poi-zone-kicker" x="0" y="10">COMPUTE GRAPH</text>
        <text class="poi-zone-title" x="0" y="28">纵向计算图</text>
      </g>
      <g transform="translate(${STAGE_X}, 18)">
        <text class="poi-zone-kicker" x="0" y="10">${esc(curMeta.kicker)}</text>
        <text class="poi-zone-title" x="0" y="28">${esc(curMeta.title)}</text>
      </g>
      <g transform="translate(${RIGHT_X}, 18)">
        <text class="poi-zone-kicker" x="0" y="10">${esc(rightZoneMeta.kicker)}</text>
        <text class="poi-zone-title" x="0" y="28">${esc(rightZoneMeta.title)}</text>
      </g>
    `;

    // Helper: rounded orthogonal path through obstacle-free corridor points
    function roundedPolyPath(pts, radius = 8) {
      if (pts.length < 2) return '';
      let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length - 1; i += 1) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const dx1 = p1[0] - p0[0];
        const dy1 = p1[1] - p0[1];
        const dx2 = p2[0] - p1[0];
        const dy2 = p2[1] - p1[1];
        const len1 = Math.hypot(dx1, dy1);
        const len2 = Math.hypot(dx2, dy2);
        if (len1 < 1 || len2 < 1) continue;
        const r = Math.min(radius, len1 / 2, len2 / 2);
        const ax = p1[0] - (dx1 / len1) * r;
        const ay = p1[1] - (dy1 / len1) * r;
        const bx = p1[0] + (dx2 / len2) * r;
        const by = p1[1] + (dy2 / len2) * r;
        d += ` L ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}, ${bx.toFixed(1)} ${by.toFixed(1)}`;
      }
      const last = pts[pts.length - 1];
      d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
      return d;
    }

    function buildPortMaps(linkList) {
      const outMap = new Map();
      const inMap = new Map();
      linkList.forEach((lk, idx) => {
        if (!outMap.has(lk.from)) outMap.set(lk.from, []);
        if (!inMap.has(lk.to)) inMap.set(lk.to, []);
        outMap.get(lk.from).push(idx);
        inMap.get(lk.to).push(idx);
      });
      return { outMap, inMap };
    }

    function portY(box, list, idx) {
      const h = box.baseH || box.h;
      if (!list || list.length <= 1) return box.y + h / 2;
      const pos = list.indexOf(idx);
      const span = Math.min(h - 16, (list.length - 1) * 10);
      return box.y + h / 2 - span / 2 + (pos / (list.length - 1)) * span;
    }

    // ==================== ZONE 1: VERTICAL COMPUTE GRAPH ====================
    const opIcons = window.PASS_OP_ICONS || {};
    const dagStagesSvg = (scene.dagStages || []).map((st) => `
      <g>
        <rect class="poi-dag-stage-frame" x="${st.x}" y="${st.y}" width="${st.w}" height="${st.h}" rx="12"></rect>
        <text class="poi-dag-stage-title" x="${st.x + 12}" y="${st.y + 18}">${esc(st.title)}</text>
      </g>
    `).join('');

    const dagEdgesSvg = (scene.dagEdges || []).map((e) => {
      const a = boxes.get(e.from);
      const b = boxes.get(e.to);
      if (!a || !b) return '';
      const cx = a.x + a.w / 2;
      const y1 = a.y + a.h;
      const y2 = b.y - 2;
      const my = (y1 + y2) / 2;
      return `
        <g>
          <path class="poi-dag-edge" d="M ${cx} ${y1} L ${cx} ${y2}" marker-end="url(#poiDagArrow)"></path>
          ${e.label ? `<text class="poi-dag-edge-label" x="${cx + 8}" y="${my + 4}">${esc(e.label)}</text>` : ''}
        </g>
      `;
    }).join('');

    const dagNodesSvg = (scene.dagNodes || []).map((dn) => {
      const hot = !!(focusId && (dn.objId === focusId || (dn.objIds || []).includes(focusId)));
      const nt = dn.nodeType || 'op';
      if (nt === 'op') {
        const iconPath = opIcons[dn.icon] || opIcons.matmul || '';
        const cy = dn.h / 2;
        return `
          <g class="poi-dag-node poi-dag-op ${hot ? 'is-hot' : ''}" transform="translate(${dn.x}, ${dn.y})" data-flow-obj="${esc(dn.objId)}" data-dag-objs="${esc((dn.objIds || []).join(','))}">
            <rect class="poi-dag-op-pill" width="${dn.w}" height="${dn.h}" rx="${cy}"></rect>
            <circle class="poi-dag-op-icon-bg" cx="24" cy="${cy}" r="14"></circle>
            <g transform="translate(15, ${cy - 9}) scale(0.75)">
              <path class="poi-dag-op-icon-svg" d="${iconPath}"></path>
            </g>
            <text class="poi-dag-op-title" x="48" y="${dn.sub ? 20 : cy + 4}">${esc(dn.title)}</text>
            ${dn.sub ? `<text class="poi-dag-op-sub" x="48" y="36">${esc(dn.sub)}</text>` : ''}
            ${dn.core ? `<text class="poi-dag-core" x="${dn.w - 16}" y="20" text-anchor="end">${esc(dn.core)}</text>` : ''}
          </g>
        `;
      }
      const cols = 10;
      const rows = 3;
      const cellW = (dn.w - 16 - (cols - 1) * 3) / cols;
      const cellH = (dn.h - 10 - (rows - 1) * 2) / rows;
      let gridRects = '';
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          gridRects += `<rect class="poi-dag-matrix-cell" x="${(8 + c * (cellW + 3)).toFixed(1)}" y="${(5 + r * (cellH + 2)).toFixed(1)}" width="${cellW.toFixed(1)}" height="${cellH.toFixed(1)}" rx="1"></rect>`;
        }
      }
      return `
        <g class="poi-dag-node poi-dag-data poi-dag-data--${esc(nt)} ${hot ? 'is-hot' : ''}" transform="translate(${dn.x}, ${dn.y})" data-flow-obj="${esc(dn.objId)}" data-dag-objs="${esc((dn.objIds || []).join(','))}">
          <rect class="poi-dag-data-bg" width="${dn.w}" height="${dn.h}" rx="6"></rect>
          <g class="poi-dag-matrix">${gridRects}</g>
          <text class="poi-dag-data-title" x="${dn.w / 2}" y="${dn.sub ? 19 : dn.h / 2 + 4}" text-anchor="middle">${esc(dn.title)}</text>
          ${dn.sub ? `<text class="poi-dag-data-sub" x="${dn.w / 2}" y="34" text-anchor="middle">${esc(dn.sub)}</text>` : ''}
        </g>
      `;
    }).join('');

    // ==================== ZONE 2: LIVING IN-PLACE MORPHING STAGE ====================
    let activeStageList = [];
    let stageInnerBgSvg = '';
    let stageCardsSvg = '';
    let stageMaxBottom = (scene.memPlanBox ? scene.memPlanBox.y + scene.memPlanBox.baseH : 766);

    const morphClass = stepChanged
      ? (step === 2 ? 'poi-morph-fission' : (step === 4 ? 'poi-morph-compress' : (step > prevStep ? 'poi-morph-fwd' : 'poi-morph-back')))
      : '';

    if (step === 0) {
      // Phase 0: Global DDR Tensors (with upcoming slice preview hint)
      activeStageList = scene.tensorNodes || [];
      stageCardsSvg = activeStageList.map((tn, i) => {
        const box = boxes.get(tn.id);
        const hot = isHot(tn.objId);
        const [sr, sc] = tn.sliceCell || [0, 0];
        const gy0 = Math.round((box.h - 27) / 2);
        let miniGrid = '';
        for (let r = 0; r < 4; r += 1) {
          for (let c = 0; c < 4; c += 1) {
            miniGrid += `<rect class="poi-tnode-cell ${r === sr && c === sc ? 'is-slice' : ''}" x="${12 + c * 7}" y="${gy0 + r * 7}" width="5.5" height="5.5" rx="1"></rect>`;
          }
        }
        return `
          <g class="poi-tnode ${hot ? 'is-hot' : ''} ${morphClass}" style="animation-delay:${i * 22}ms" transform="translate(${box.x}, ${box.y})" data-flow-obj="${esc(tn.objId)}">
            <rect class="poi-tnode-bg" width="${box.w}" height="${box.h}" rx="8"></rect>
            ${miniGrid}
            <text class="poi-tnode-title" x="48" y="23">${esc(tn.title)}</text>
            <text class="poi-tnode-shape" x="${box.w - 14}" y="23" text-anchor="end">${esc(tn.shape)}</text>
            <text class="poi-tnode-mem" x="48" y="${box.h - 11}">${esc(tn.mem)}</text>
            ${tn.sliceHint ? `<text class="poi-tnode-hint" x="${box.w - 14}" y="${box.h - 11}" text-anchor="end">${esc(tn.sliceHint)}</text>` : ''}
          </g>
        `;
      }).join('');
    } else if (step === 1) {
      // Phase 1: Sliced On-Chip Tiles — Visual "Origin (DDR / Derived) --[Transform]--> On-Chip Tile"
      activeStageList = scene.computeNodes || [];
      stageInnerBgSvg = scene.kernels.map((k) => `
        <g>
          <rect class="poi-kernel-box" x="${CARD_X}" y="${k.y + 24}" width="${CARD_W}" height="${k.h - 24}" rx="10"></rect>
          <text class="poi-kernel-label" x="${CARD_X + 14}" y="${k.y + 44}">${esc(k.title)}</text>
        </g>
      `).join('');
      stageCardsSvg = activeStageList.map((cn, i) => {
        const box = boxes.get(cn.id);
        const hot = isHot(cn.objId);
        const kind = cn.originKind || 'slice';
        const cy = Math.round(box.h / 2);
        let originIcon = '';
        if (kind === 'slice') {
          const gy0 = cy - 11;
          for (let r = 0; r < 3; r += 1) {
            for (let c = 0; c < 3; c += 1) {
              const isCut = r === 1 && c === 1;
              originIcon += `<rect class="poi-xform-cell ${isCut ? 'is-cut' : ''}" x="${12 + c * 7.5}" y="${gy0 + r * 7.5}" width="5.5" height="5.5" rx="1"></rect>`;
            }
          }
        } else {
          originIcon = `
            <rect class="poi-xform-derived-box poi-xform-derived--${esc(kind)}" x="12" y="${cy - 11}" width="21" height="21" rx="4.5"></rect>
            <text class="poi-xform-derived-sym poi-xform-derived--${esc(kind)}" x="22.5" y="${cy + 3.5}" text-anchor="middle">${kind === 'store' ? '↑' : '+'}</text>
          `;
        }
        const pillX = 206;
        const pillW = 86;
        const tileBoxX = 310;
        const tileBoxW = box.w - tileBoxX - 10;
        return `
          <g class="poi-valnode poi-xform-card poi-xform--${esc(kind)} ${hot ? 'is-hot' : ''} ${morphClass}" data-space="${esc(cn.space || 'Vec')}" style="animation-delay:${i * 22}ms" transform="translate(${box.x}, ${box.y})" data-flow-obj="${esc(cn.objId)}">
            <rect class="poi-valnode-bg" width="${box.w}" height="${box.h}" rx="8"></rect>
            ${originIcon}
            <text class="poi-xform-orig-name" x="40" y="${cy - 4}">${esc(cn.originName || 'DDR Tensor')}</text>
            <text class="poi-xform-orig-shape" x="40" y="${cy + 14}">${esc(cn.originShape || cn.opChain)}</text>

            <line class="poi-xform-arrow poi-xform-arrow--${esc(kind)}" x1="196" y1="${cy}" x2="${tileBoxX - 5}" y2="${cy}" marker-end="url(#poiFlowArrow)"></line>
            <rect class="poi-xform-pill-bg poi-xform-pill--${esc(kind)}" x="${pillX}" y="${cy - 10}" width="${pillW}" height="20" rx="10"></rect>
            <text class="poi-xform-pill-txt poi-xform-pill--${esc(kind)}" x="${pillX + pillW / 2}" y="${cy + 3.5}" text-anchor="middle">${esc(cn.transformLabel || '切片 Load')}</text>

            <rect class="poi-xform-tile-box" x="${tileBoxX}" y="8" width="${tileBoxW}" height="${box.h - 16}" rx="6"></rect>
            <rect class="poi-xform-tile-sq" x="${tileBoxX + 10}" y="${cy - 14}" width="11" height="11" rx="2"></rect>
            <text class="poi-valnode-val" x="${tileBoxX + 27}" y="${cy - 4}">${esc(cn.valName)}</text>
            <text class="poi-xform-space-tag" x="${tileBoxX + tileBoxW - 10}" y="${cy - 5}" text-anchor="end">${esc(cn.space || 'Vec')}</text>
            <text class="poi-valnode-shape" x="${tileBoxX + 10}" y="${cy + 15}">${esc(cn.shape)}</text>
          </g>
        `;
      }).join('');
    } else if (step === 2) {
      // Phase 2: Pipeline Double-Buffering Fission (1 -> 2 Ping / Pong, showing origin Tile -> split)
      activeStageList = scene.pipeNodes || [];
      stageCardsSvg = activeStageList.map((pn, i) => {
        const box = boxes.get(pn.id);
        const hot = isHot(pn.objId);
        const isSplit = pn.kind === 'ping' || pn.kind === 'pong';
        const tagW = isSplit ? 54 : 64;
        const cy = Math.round(box.h / 2);
        const animCls = stepChanged
          ? (pn.kind === 'ping' ? 'poi-morph-ping' : (pn.kind === 'pong' ? 'poi-morph-pong' : 'poi-morph-fwd'))
          : '';
        return `
          <g class="poi-pnode poi-pnode--${esc(pn.kind)} ${hot ? 'is-hot' : ''} ${animCls}" style="animation-delay:${i * 18}ms" transform="translate(${box.x}, ${box.y})" data-flow-obj="${esc(pn.objId)}">
            <rect class="poi-pnode-bg" width="${box.w}" height="${box.h}" rx="7"></rect>
            ${pn.fromTile ? `
              <text class="poi-pnode-from" x="14" y="${cy + 4}">${esc(pn.fromTile)}</text>
              <line class="poi-pnode-arrow" x1="126" y1="${cy}" x2="216" y2="${cy}" marker-end="url(#poiFlowArrow)"></line>
              <text class="poi-pnode-op" x="171" y="${cy - 4}" text-anchor="middle">${isSplit ? '1→2 裂变' : '1× 透传'}</text>
              <text class="poi-pnode-title" x="230" y="${cy + 4}">${esc(pn.title)}</text>
            ` : `<text class="poi-pnode-title" x="14" y="${cy + 4}">${esc(pn.title)}</text>`}
            <rect class="poi-pnode-tag-bg" x="${box.w - tagW - 10}" y="${(box.h - 18) / 2}" width="${tagW}" height="18" rx="9"></rect>
            <text class="poi-pnode-tag-txt" x="${box.w - tagW / 2 - 10}" y="${cy + 3.5}" text-anchor="middle">${esc(pn.tag)}</text>
          </g>
        `;
      }).join('');
    } else if (step === 3) {
      // Phase 3: Initial Allocation (179 / 53 MemRef, dashed cards + inline blue tile block strip + expandable full grid)
      activeStageList = scene.rawNodes || [];
      activeStageList.forEach((rn) => {
        const b = boxes.get(rn.id);
        if (b) stageMaxBottom = Math.max(stageMaxBottom, b.y + b.h + 18);
      });
      stageCardsSvg = activeStageList.map((rn, i) => {
        const box = boxes.get(rn.id);
        const overflow = rn.overflow;
        const hot = isHot(rn.objId);
        const count = box.items.length;
        const toggleSvg = count > 0 ? `
          <g class="poi-expand-pill" data-toggle-expand="${esc(rn.id)}" transform="translate(${box.w - 60}, 9)">
            <rect class="poi-expand-pill-bg" width="50" height="18" rx="9"></rect>
            <text class="poi-expand-pill-txt" x="25" y="12.5" text-anchor="middle">${count} ${box.expanded ? '▴' : '▾'}</text>
          </g>
        ` : '';
        // When collapsed, show a crisp inline preview strip of blue tile blocks right inside the wide card!
        let inlinePreview = '';
        if (!box.expanded && count > 0) {
          const maxInline = Math.min(count, 16);
          const startX = 230;
          inlinePreview = box.items.slice(0, maxInline).map((it, bi) => {
            const target = it.to || it.mem;
            const isHost = !it.to || it.to === it.mem || String(it.to).includes('pinned');
            return `<rect class="poi-tile-blk ${isHost ? 'is-host' : 'is-merged'}" x="${startX + bi * 16}" y="${Math.round((box.baseH - 12) / 2)}" width="12" height="12" rx="2.5" data-tile-node="${esc(rn.id)}" data-tile-mem="${esc(it.mem)}" data-tile-name="${esc(it.tile || '—')}" data-tile-bytes="${it.bytes || 0}" data-tile-to="${esc(target)}" data-tile-space="${esc(rn.space)}"></rect>`;
          }).join('') + (count > maxInline ? `<text class="poi-cnode-shape" x="${startX + maxInline * 16 + 4}" y="${Math.round(box.baseH / 2 + 4)}">+${count - maxInline}</text>` : '');
        }
        const detailSvg = box.expanded ? `
          <line class="poi-expand-sep" x1="10" y1="${box.baseH}" x2="${box.w - 10}" y2="${box.baseH}"></line>
          <g class="poi-tile-grid">${renderTileBlocksSvg(rn.id, box.items, box.w, box.baseH + 8, rn.space)}</g>
        ` : '';
        return `
          <g class="poi-alloc-card ${overflow ? 'is-overflow' : ''} ${hot ? 'is-hot' : ''} ${box.expanded ? 'is-expanded' : ''} ${morphClass}" style="animation-delay:${i * 18}ms" transform="translate(${box.x}, ${box.y})" data-flow-obj="${esc(rn.objId)}">
            <rect class="poi-alloc-bg" width="${box.w}" height="${box.h}" rx="7"></rect>
            <text class="poi-cnode-val" x="14" y="${box.baseH > 46 ? 21 : 18}">${esc(rn.title)}</text>
            <text class="${overflow ? 'poi-bank-warn' : 'poi-cnode-shape'}" x="14" y="${box.baseH - 9}">${esc(rn.meta)}</text>
            ${inlinePreview}
            ${toggleSvg}
            ${detailSvg}
          </g>
        `;
      }).join('');
    } else {
      // Phase 4 & 5: Reuse Convergence (36 / 12 MemRef, solid cards + top space bar + inline bucket convergence pills)
      activeStageList = scene.mergeNodes || [];
      activeStageList.forEach((mn) => {
        const b = boxes.get(mn.id);
        if (b) stageMaxBottom = Math.max(stageMaxBottom, b.y + b.h + 18);
      });
      stageCardsSvg = activeStageList.map((mn, i) => {
        const box = boxes.get(mn.id);
        const hot = isHot(mn.objId);
        const count = box.items.length;
        const groups = count > 0 ? groupItemsByTarget(box.items) : [];
        const targetCount = groups.length;
        const pillLabel = count > 0 ? `${count}→${targetCount} ${box.expanded ? '▴' : '▾'}` : '';
        const pillW = Math.max(58, pillLabel.length * 6.5 + 12);
        const toggleSvg = count > 0 ? `
          <g class="poi-expand-pill" data-toggle-expand="${esc(mn.id)}" transform="translate(${box.w - pillW - 10}, 10)">
            <rect class="poi-expand-pill-bg" width="${pillW}" height="18" rx="9"></rect>
            <text class="poi-expand-pill-txt" x="${pillW / 2}" y="12.5" text-anchor="middle">${pillLabel}</text>
          </g>
        ` : '';
        // Inline compact bucket chips when collapsed so N->M convergence is visible immediately!
        let inlineBuckets = '';
        if (!box.expanded && groups.length > 0) {
          let bx = 264;
          groups.slice(0, 3).forEach((g) => {
            const shortT = g.target.replace(/^mem_/, '');
            const lbl = `${shortT} (${g.list.length}→1)`;
            const bw = Math.max(76, lbl.length * 6.2 + 12);
            if (bx + bw < box.w - pillW - 18) {
              inlineBuckets += `
                <rect class="poi-merge-bucket-bg" x="${bx}" y="${Math.round((box.baseH - 20) / 2)}" width="${bw}" height="20" rx="5"></rect>
                <text class="poi-merge-bucket-name" x="${bx + 7}" y="${Math.round(box.baseH / 2 + 4)}">${esc(lbl)}</text>
              `;
              bx += bw + 6;
            }
          });
        }
        const detailSvg = box.expanded ? `
          <line class="poi-expand-sep" x1="10" y1="${box.baseH}" x2="${box.w - 10}" y2="${box.baseH}"></line>
          <g class="poi-tile-grid">${renderMergeBucketsSvg(mn.id, box.items, box.w, box.baseH + 8, mn.space)}</g>
        ` : '';
        return `
          <g class="poi-reuse-card ${hot ? 'is-hot' : ''} ${box.expanded ? 'is-expanded' : ''} ${morphClass}" style="animation-delay:${i * 18}ms" data-space="${esc(mn.space)}" transform="translate(${box.x}, ${box.y})" data-flow-obj="${esc(mn.objId)}">
            <rect class="poi-reuse-bg" width="${box.w}" height="${box.h}" rx="7"></rect>
            <rect class="poi-reuse-bar" x="1" y="1" width="${box.w - 2}" height="3" rx="1.5"></rect>
            <text class="poi-bslot-name" x="14" y="${box.baseH > 46 ? 22 : 19}">${esc(mn.title)}</text>
            <text class="poi-bslot-items" x="14" y="${box.baseH - 9}">${esc(mn.rule)}</text>
            ${inlineBuckets}
            ${toggleSvg}
            ${detailSvg}
          </g>
        `;
      }).join('');
    }

    const stageBoxH = Math.max(stageMaxBottom - 58, 450);
    let stageHeaderSummary = curMeta.sub;
    if (step === 1) {
      const tCnt = (scene.tensorNodes || []).length;
      const sCnt = activeStageList.filter((n) => (n.originKind || 'slice') === 'slice').length;
      const dCnt = activeStageList.length - sCnt;
      stageHeaderSummary = `${tCnt} DDR Tensor → ${sCnt} 切片搬入 (Slice) + ${dCnt} 片上新建 (Derived) = ${activeStageList.length} 类 Tile`;
    }
    const morphStageFrameSvg = `
      <g class="poi-morph-stage-frame">
        <rect class="poi-memplan-box" x="${STAGE_X}" y="58" width="${STAGE_W}" height="${stageBoxH}" rx="12"></rect>
        <line class="poi-memplan-header-sep" x1="${STAGE_X}" y1="88" x2="${STAGE_X + STAGE_W}" y2="88"></line>
        <text class="poi-memplan-col-title" x="${STAGE_X + 16}" y="77">${esc(stageHeaderSummary)}</text>
      </g>
    `;

    // ==================== ZONE 3: ON-CHIP SRAM OR EXECUTION LIFETIME ====================
    let rightPanelSvg = '';
    if (state.rightPanelMode === 'lifetime' && scene.lifetime) {
      const lt = { ...scene.lifetime, x: RIGHT_X, w: RIGHT_W };
      const ltUnbound = step < 4;
      const headerH = 42;
      const padB = 12;
      const plotX = lt.x + 136;
      const plotW = lt.w - 136 - 16;
      const totalUs = lt.totalUs || 48;
      const laneCount = lt.lanes.length;
      const laneH = (lt.h - headerH - padB) / Math.max(1, laneCount);

      const tickCount = lt.ticks.length;
      const gridSvg = lt.ticks.map((tk, i) => {
        const frac = tickCount > 1 ? i / (tickCount - 1) : 0;
        const tx = plotX + plotW * frac;
        const anchor = i === 0 ? 'start' : (i === tickCount - 1 ? 'end' : 'middle');
        return `
          <line class="poi-lt-grid" x1="${tx.toFixed(1)}" y1="${lt.y + headerH}" x2="${tx.toFixed(1)}" y2="${lt.y + lt.h - 6}"></line>
          <text class="poi-lt-tick" x="${tx.toFixed(1)}" y="${lt.y + 33}" text-anchor="${anchor}">${esc(tk)}</text>
        `;
      }).join('');

      const lanesSvg = lt.lanes.map((ln, idx) => {
        const ly = lt.y + headerH + idx * laneH;
        const prevGroup = idx > 0 ? lt.lanes[idx - 1].group : '';
        const newGroup = ln.group !== prevGroup;
        const barH = Math.min(24, Math.max(16, laneH - 12));
        const barY = ly + (laneH - barH) / 2;

        const barsSvg = ln.bars.map((bar) => {
          const sFrac = Number.isFinite(bar.startUs) ? (bar.startUs / totalUs) : (bar.start || 0);
          const eFrac = Number.isFinite(bar.endUs) ? (bar.endUs / totalUs) : (bar.end || 0);
          const bx = plotX + sFrac * plotW;
          const bw = Math.max(14, (eFrac - sFrac) * plotW);
          const hot = isHot(bar.objId);
          const durUs = Number.isFinite(bar.startUs) ? (bar.endUs - bar.startUs).toFixed(1) : '—';
          const tRange = Number.isFinite(bar.startUs) ? `${bar.startUs.toFixed(1)} → ${bar.endUs.toFixed(1)} μs` : '';
          const maxChars = Math.floor((bw - 10) / 6.5);
          const txt = maxChars >= 4
            ? (bar.label.length > maxChars ? `${bar.label.slice(0, maxChars - 1)}…` : bar.label)
            : '';
          return `
            <g class="poi-lt-bar ${hot ? 'is-hot' : ''}" data-space="${esc(ln.space)}" data-flow-obj="${esc(bar.objId)}" data-lt-label="${esc(bar.label)}" data-lt-dur="${esc(durUs)} μs" data-lt-slot="${esc(ln.group)} · ${esc(ln.slot)} (${esc(ln.addr)})" data-lt-range="${esc(tRange)}" data-lt-note="${esc(bar.note || '')}" transform="translate(${bx.toFixed(1)}, ${barY.toFixed(1)})">
              <rect class="poi-lt-bar-bg" width="${bw.toFixed(1)}" height="${barH.toFixed(1)}" rx="4"></rect>
              ${txt ? `<text class="poi-lt-bar-txt" x="6" y="${(barH / 2 + 3.5).toFixed(1)}">${esc(txt)}</text>` : ''}
            </g>
          `;
        }).join('');

        return `
          <g class="poi-lt-lane" data-space="${esc(ln.space)}">
            ${newGroup && idx > 0 ? `<line class="poi-lt-group-sep" x1="${lt.x + 8}" y1="${ly.toFixed(1)}" x2="${lt.x + lt.w - 8}" y2="${ly.toFixed(1)}"></line>` : `<line class="poi-lt-row-sep" x1="${plotX}" y1="${ly.toFixed(1)}" x2="${lt.x + lt.w - 16}" y2="${ly.toFixed(1)}"></line>`}
            <circle class="poi-lt-dot" cx="${lt.x + 12}" cy="${(ly + laneH / 2).toFixed(1)}" r="3.2"></circle>
            <text class="poi-lt-slot" x="${lt.x + 22}" y="${(ly + laneH / 2 - 1).toFixed(1)}">${esc(ln.slot)}</text>
            <text class="poi-lt-addr" x="${lt.x + 22}" y="${(ly + laneH / 2 + 11).toFixed(1)}">${esc(ln.addr)}</text>
            ${barsSvg}
          </g>
        `;
      }).join('');

      rightPanelSvg = `
        <g class="poi-lt-panel ${ltUnbound ? 'is-unbound' : ''}">
          <rect class="poi-lt-box" x="${lt.x}" y="${lt.y}" width="${lt.w}" height="${lt.h}" rx="10"></rect>
          <line class="poi-memplan-header-sep" x1="${lt.x}" y1="${lt.y + headerH}" x2="${lt.x + lt.w}" y2="${lt.y + headerH}"></line>
          <line class="poi-lt-axis-sep" x1="${plotX}" y1="${lt.y}" x2="${plotX}" y2="${lt.y + lt.h}"></line>
          <text class="poi-memplan-col-title" x="${lt.x + 12}" y="${lt.y + 18}">硬件 Buffer</text>
          <text class="poi-lt-addr" x="${lt.x + 12}" y="${lt.y + 33}">执行时间 (μs)</text>
          ${lt.summary ? `<text class="poi-lt-addr" x="${plotX}" y="${lt.y + 16}">${esc(lt.summary)}</text>` : ''}
          ${gridSvg}
          ${lanesSvg}
        </g>
      `;
    } else {
      rightPanelSvg = scene.buffers.map((buf) => {
        const bBox = boxes.get(buf.id);
        const slots = bufferSlotMap.get(buf.id) || [];
        const unbound = step < 5;
        const isRawOverflow = step === 3 && buf.rawKiB > buf.budgetKiB;
        const metaText = step < 3
          ? `预算 ${buf.budgetKiB} KiB`
          : (step === 3 ? buf.rawSummary : buf.finalSummary);
        const usedKiB = step < 3 ? 0 : (step === 3 ? buf.rawKiB : buf.finalKiB);
        const pct = Math.min(1, Math.max(0, usedKiB / (buf.budgetKiB || 1)));
        const meterW = bBox.w - 28;
        const fillW = Math.round(meterW * pct);

        const slotsSvg = slots.map((sl) => {
          const hot = isHot(sl.objId);
          return `
            <g class="poi-bslot poi-phys-slot ${unbound ? 'is-unbound' : ''} ${hot ? 'is-hot' : ''}" data-space="${esc(buf.space)}" transform="translate(${sl.x}, ${sl.y})" data-flow-obj="${esc(sl.objId)}">
              <rect class="poi-bslot-bg" width="${sl.w}" height="${sl.h}" rx="4"></rect>
              <text class="poi-phys-addr" x="10" y="18">${esc(step >= 5 ? sl.addr : '待定址')}</text>
              <text class="poi-bslot-name" x="${sl.w - 10}" y="18" text-anchor="end">${esc(sl.name)}</text>
              <text class="poi-bslot-items" x="10" y="${sl.h - 9}">${esc(sl.items.join(' · '))}</text>
            </g>
          `;
        }).join('');

        return `
          <g class="poi-bank ${step < 3 ? 'is-unbound' : ''} ${isRawOverflow ? 'is-overflow' : ''}" data-space="${esc(buf.space)}">
            <rect class="poi-bank-bg" x="${bBox.x}" y="${bBox.y}" width="${bBox.w}" height="${bBox.h}" rx="6"></rect>
            <text class="poi-bank-title" x="${bBox.x + 14}" y="${bBox.y + 20}">${esc(buf.name)}</text>
            <text class="${isRawOverflow ? 'poi-bank-warn' : 'poi-bank-meta'}" x="${bBox.x + bBox.w - 14}" y="${bBox.y + 20}" text-anchor="end">${esc(metaText)}</text>
            <rect class="poi-bank-meter-track" x="${bBox.x + 14}" y="${bBox.y + 28}" width="${meterW}" height="4" rx="2"></rect>
            <rect class="poi-bank-meter-fill ${isRawOverflow ? 'is-overflow' : ''}" x="${bBox.x + 14}" y="${bBox.y + 28}" width="${fillW}" height="4" rx="2"></rect>
            ${slotsSvg}
          </g>
        `;
      }).join('');
    }

    // ==================== DYNAMIC LINKS (Zone 1 -> Zone 2 & Zone 2 -> Zone 3) ====================
    // Left links:
    // - At Step 0 (Global DDR Tensors): use explicit source-level read/write dagToValueLinks!
    //   dir === 'read': Tensor --dashed--> OP (Tensor feeds into OP)
    //   dir === 'write': OP --solid--> Tensor (OP produces Tensor)
    // - At Step >= 1: map each OP only to its primary active stage cards (no spurious multi-fanout)
    const leftLinks = [];
    const activeIds = new Set(activeStageList.map((n) => n.id));
    if (step === 0 && (scene.dagToValueLinks || []).length) {
      scene.dagToValueLinks.forEach((lk) => {
        if (boxes.has(lk.from) && activeIds.has(lk.to)) {
          leftLinks.push({ from: lk.from, to: lk.to, objId: lk.objId, space: lk.space || 'Vec', dir: lk.dir || 'write' });
        }
      });
    } else {
      // Use explicit 1-to-1 srcDag on each active card (eliminates all M*N Cartesian spaghetti!)
      activeStageList.forEach((an) => {
        if (an.srcDag && boxes.has(an.srcDag)) {
          leftLinks.push({ from: an.srcDag, to: an.id, objId: an.objId, space: an.space || 'Vec', dir: 'flow' });
        }
      });
    }

    const leftPorts = buildPortMaps(leftLinks);
    const leftLinksSvg = leftLinks.map((lk, idx) => {
      const a = boxes.get(lk.from);
      const b = boxes.get(lk.to);
      if (!a || !b) return '';
      const isRead = lk.dir === 'read';
      const ax = a.x + a.w;
      const ay = portY(a, leftPorts.outMap.get(lk.from), idx);
      const bx = b.x;
      const by = portY(b, leftPorts.inMap.get(lk.to), idx);

      const sx = isRead ? bx : ax;
      const sy = isRead ? by : ay;
      const tx = isRead ? (ax + 3) : (bx - 3);
      const ty = isRead ? ay : by;
      const dx = Math.abs(tx - sx) * 0.48;
      const c1x = isRead ? (sx - dx) : (sx + dx);
      const c2x = isRead ? (tx + dx) : (tx - dx);
      const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${sy.toFixed(1)}, ${c2x.toFixed(1)} ${ty.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
      const hot = isHot(lk.objId);
      const mx = (sx + tx) / 2;
      const my = (sy + ty) / 2;
      const rwTag = lk.dir === 'read' ? 'read' : (lk.dir === 'write' ? 'write' : '');
      return `
        <g class="poi-link-group ${isRead ? 'is-read' : ''} ${hot ? 'is-hot' : ''}" data-link-obj="${esc(lk.objId)}" data-space="${esc(lk.space)}">
          <path class="poi-link-line" d="${d}" marker-end="url(#poiFlowArrow)"></path>
          <circle class="poi-link-port" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.2"></circle>
          ${rwTag ? `
            <rect class="poi-slice-badge-bg" x="${(mx - 18).toFixed(1)}" y="${(my - 7.5).toFixed(1)}" width="36" height="15" rx="7.5"></rect>
            <text class="poi-slice-badge-txt" x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" text-anchor="middle">${rwTag}</text>
          ` : ''}
        </g>
      `;
    }).join('');

    // Right links: Active Center Stage -> Zone 3 SRAM Slots (when in SRAM mode and step >= 3)
    let rightLinksSvg = '';
    if (state.rightPanelMode === 'sram') {
      const rightLinks = [];
      if (step >= 4) {
        scene.links.filter((lk) => activeIds.has(lk.from) && boxes.has(lk.to)).forEach((lk) => rightLinks.push(lk));
      } else if (step === 3) {
        // Connect active rawNodes to their target SRAM bank slots via merge mapping
        const rToM = new Map();
        scene.links.forEach((lk) => { if (activeIds.has(lk.from)) rToM.set(lk.from, lk.to); });
        const mToS = new Map();
        scene.links.forEach((lk) => { if (lk.to.startsWith('s.') || lk.to.startsWith('cs.') || lk.to.startsWith('qs.')) mToS.set(lk.from, lk.to); });
        activeStageList.forEach((rn) => {
          const mid = rToM.get(rn.id);
          const sid = mid && mToS.get(mid);
          if (sid && boxes.has(sid)) rightLinks.push({ from: rn.id, to: sid, objId: rn.objId, space: rn.space || 'Vec' });
        });
      }

      const rPorts = buildPortMaps(rightLinks);
      let corrIdx = 0;
      rightLinksSvg = rightLinks.map((lk, idx) => {
        const a = boxes.get(lk.from);
        const b = boxes.get(lk.to);
        if (!a || !b) return '';
        const x1 = a.x + a.w;
        const y1 = portY(a, rPorts.outMap.get(lk.from), idx);
        let d = '';
        const isRightSideBank = b.bankId === 'b.Acc';
        const isInteriorHorizSlot = b.isHorizontalBank && b.slotIdx > 0;
        if (isInteriorHorizSlot || isRightSideBank) {
          corrIdx += 1;
          const gutterX = STAGE_X + STAGE_W + 18 + (corrIdx % 3) * 10;
          const targetX = b.x + b.w / 2;
          if (isRightSideBank) {
            const corrY = b.bankY + b.bankH + 10;
            d = roundedPolyPath([[x1, y1], [gutterX, y1], [gutterX, corrY], [targetX, corrY], [targetX, b.y + b.h + 3]], 9);
          } else {
            const useTop = b.slotIdx === 1;
            const corrY = useTop ? (b.bankY - 9) : (b.bankY + b.bankH + 6);
            const entryY = useTop ? (b.y - 3) : (b.y + b.h + 3);
            d = roundedPolyPath([[x1, y1], [gutterX, y1], [gutterX, corrY], [targetX, corrY], [targetX, entryY]], 9);
          }
        } else {
          const x2 = b.x - 3;
          const y2 = portY(b, rPorts.inMap.get(lk.to), idx);
          const dx = Math.min(72, Math.max(24, (x2 - x1) * 0.46));
          d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        }
        const hot = isHot(lk.objId);
        return `
          <g class="poi-link-group ${step < 4 ? 'is-hidden' : ''} ${hot ? 'is-hot' : ''}" data-link-obj="${esc(lk.objId)}" data-space="${esc(lk.space)}">
            <path class="poi-link-line" d="${d}" marker-end="url(#poiFlowArrow)"></path>
            <circle class="poi-link-port" cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="2.2"></circle>
          </g>
        `;
      }).join('');
    }

    // Dynamic Flying Tokens (follow the active stage & land in SRAM at Step 5)
    const targetCoords = new Map();
    const slotCounts = new Map();
    const visibleTokens = state.rightPanelMode === 'sram' ? scene.tokens.filter((tk) => step >= tk.minStep) : [];

    visibleTokens.forEach((tk) => {
      const stopId = tk.stops[Math.min(step, tk.stops.length - 1)];
      const box = boxes.get(stopId);
      if (!box) return;
      const n = slotCounts.get(stopId) || 0;
      slotCounts.set(stopId, n + 1);
      const pw = Math.max(66, tk.label.length * 7 + 12);
      const tx = box.x + box.w - pw - 8 - n * (pw + 5);
      const ty = box.y + Math.max(6, (box.baseH || box.h) - 23);
      targetCoords.set(tk.id, { x: tx, y: ty, w: pw, h: 19 });
    });

    const tokensSvg = visibleTokens.map((tk) => {
      const target = targetCoords.get(tk.id);
      if (!target) return '';
      const start = animateTokens && prevTokenCoords.has(tk.id) ? prevTokenCoords.get(tk.id) : target;
      const hot = isHot(tk.objId);
      const sp = step === 0 ? 'DDR' : tk.space;
      return `
        <g class="poi-token ${hot ? 'is-hot' : ''}" id="ftk-${esc(tk.id)}" data-space="${esc(sp)}" data-flow-obj="${esc(tk.objId)}" transform="translate(${start.x.toFixed(1)}, ${start.y.toFixed(1)})">
          <rect class="poi-token-pill" width="${target.w}" height="${target.h}" rx="9"></rect>
          <text class="poi-token-txt" x="${target.w / 2}" y="13" text-anchor="middle">${esc(tk.label)}</text>
        </g>
      `;
    }).join('');

    const worldInner = `${zonesSvg}${dagStagesSvg}${morphStageFrameSvg}${stageInnerBgSvg}${dagEdgesSvg}${dagNodesSvg}${stageCardsSvg}${rightPanelSvg}<g id="flowLinksLayer">${leftLinksSvg}${rightLinksSvg}</g><g id="flowTokensLayer">${tokensSvg}</g>`;

    const existingSvg = $('flowSvgRoot');
    const directWrap = target.firstElementChild;
    if (existingSvg && directWrap && directWrap.id === 'flowCanvasWrap' && directWrap.contains(existingSvg) && existingSvg.dataset.ds === ds.id) {
      $('flowWorldGroup').innerHTML = worldInner;
    } else {
      target.innerHTML = `
        <div class="poi-flow-canvas-wrap" id="flowCanvasWrap">
          <svg class="poi-flow-svg" id="flowSvgRoot" data-ds="${esc(ds.id)}" aria-label="紧凑三区动态演化画布">
            <defs>
              <marker id="poiDagArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 8 5 L 0 9 z" class="poi-dag-arrow-head"></path>
              </marker>
              <marker id="poiFlowArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto" markerUnits="strokeWidth">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="context-stroke"></path>
              </marker>
            </defs>
            <g id="flowWorldGroup" transform="translate(${state.flowCam.x}, ${state.flowCam.y}) scale(${state.flowCam.scale})">
              ${worldInner}
            </g>
          </svg>
          <div class="poi-tile-tooltip" id="flowTileTooltip" hidden></div>
        </div>
      `;
      bindFlowCanvasInteractions();
      applyFlowCamTransform();
    }

    if (animateTokens) {
      animateTokensFlight(visibleTokens, prevTokenCoords, targetCoords);
    }
    prevTokenCoords = targetCoords;
    state.prevFlowStep = step;
  }

  function buildFullDetailLivenessPillars(lv, step) {
    const ddr = lv.pillars.filter((p) => p.col === 'DDR').map((p) => {
      if (p.id === 'lv.d_oi') {
        return { ...p, parentId: null, derivedFrom: ['det.mem_vec_27', 'det.mem_vec_58'], writeRows: [7], readRows: [9] };
      }
      if (p.id === 'lv.d_q') return { ...p, writeRows: [0], readRows: [2] };
      if (p.id === 'lv.d_kv') return { ...p, writeRows: [0], readRows: [2, 8] };
      if (p.id === 'lv.d_bias') return { ...p, writeRows: [0], readRows: [1] };
      return p;
    });
    const group = slotDetailsMap.csa_qk_pv;
    if (!group || step === 0) return lv.pillars;

    const specs = [
      { key: 'qr.mat', col: 'Mat', objId: 'qp.kv_tile', kind: 'slice' },
      { key: 'qr.left', col: 'Left', objId: 'qp.q_tile', kind: 'ping' },
      { key: 'qr.right', col: 'Right', objId: 'qp.kv_tile', kind: 'ping' },
      { key: 'qr.acc', col: 'Acc', objId: 'qp.qk_raw', kind: 'derived' },
      { key: 'qr.v_st', col: 'Vec', objId: 'qp.qk_scaled', kind: 'slice' },
      { key: 'qr.v_tmp', col: 'Vec', objId: 'qp.qk_scaled', kind: 'derived' },
      { key: 'qr.v_sc', col: 'Vec', objId: 'qp.qk_scaled', kind: 'derived' }
    ];

    const colAccRaw = { Mat: 0, Left: 0, Right: 0, Acc: 0, Vec: 0 };
    const hostReuseAddr = {
      mem_mat_14: 0, mem_mat_25: 136,
      mem_left_27: 0, mem_left_29: 10,
      mem_right_28: 0, mem_right_30: 32,
      mem_acc_39: 0,
      mem_vec_14: 0, mem_vec_18: 15, mem_vec_22: 30,
      mem_vec_17: 46, mem_vec_27: 72
    };

    const result = [...ddr];
    specs.forEach((sp) => {
      const items = group[sp.key] || [];
      items.forEach((it, idx) => {
        const t = it.tile || it.mem;
        const sizeKiB = Math.max(0.0625, (it.bytes || 64) / 1024);
        const visKiB = sp.col === 'Vec' ? Math.max(8, Math.min(18, sizeKiB)) : Math.max(4, sizeKiB);
        const isPong = it.to === 'mem_left_29' || it.to === 'mem_right_30';

        // Map each real Tile to its exact Compute Graph row liveness, hardware parent, and read/write op rows
        let startRow = 2.0;
        let endRow = 4.0;
        let minStep = 1;
        let parentId = null;
        let derivedFrom = null;
        let lineageLabel = '';
        let writeRows = [];
        let readRows = [];

        if (sp.col === 'Mat') {
          startRow = idx === 2 ? 7.35 : 2.0;
          endRow = idx === 0 ? 8.85 : (idx === 1 ? 7.1 : 8.95);
          minStep = idx === 2 ? 3 : 1;
          parentId = idx === 0 ? 'lv.d_kv' : 'lv.d_q';
          lineageLabel = idx === 0 ? '✂ 4×32行' : '✂ 2×32行';
          writeRows = idx === 2 ? [8] : [2];
          readRows = idx === 0 ? [3, 6] : (idx === 1 ? [3] : [8]);
        } else if (sp.col === 'Left') {
          const isPv = t.includes('oi');
          const isS1 = (idx >= 2 && !isPv) || idx >= 6;
          const leftSlots = [
            [2.0, 3.4], [2.7, 4.1],
            [7.0, 7.75], [7.3, 8.05],
            [5.1, 6.2], [5.7, 6.8],
            [7.95, 8.7], [8.25, 9.0]
          ];
          [startRow, endRow] = leftSlots[idx % 8];
          minStep = (idx === 0 || it.mem === 'mem_left_40') ? 1 : (idx === 1 ? 2 : 3);
          parentId = isPv ? 'det.mem_vec_23' : (isS1 ? 'det.mem_mat_32' : 'det.mem_mat_25');
          lineageLabel = isPv ? '→ prob(2K)' : (isPong ? '→ Pong(8K)' : '→ 4×8K');
          writeRows = [];
          readRows = isS1 ? [8] : (isPv ? [6] : [3]);
        } else if (sp.col === 'Right') {
          const isPv = t.includes('oi');
          const isS1 = (idx >= 2 && !isPv) || idx >= 6;
          const rightSlots = [
            [2.0, 3.4], [2.7, 4.1],
            [7.0, 7.75], [7.3, 8.05],
            [5.1, 6.2], [5.7, 6.8],
            [7.95, 8.7], [8.25, 9.0]
          ];
          [startRow, endRow] = rightSlots[idx % 8];
          minStep = (idx === 0 || it.mem === 'mem_right_41') ? 1 : (idx === 1 ? 2 : 3);
          parentId = 'det.mem_mat_14';
          lineageLabel = isPong ? '→ Pong(32K)' : '→ 4×32K';
          writeRows = [];
          readRows = isS1 ? [8] : (isPv ? [6] : [3]);
        } else if (sp.col === 'Acc') {
          // STRICT: Acc (L0C) derives ONLY from Left (L0A) + Right (L0B)
          const slots = [[3.0, 4.1], [7.35, 8.05], [5.9, 6.95], [8.25, 8.95]];
          [startRow, endRow] = slots[idx % 4];
          minStep = (idx === 0 || idx === 2) ? 1 : 3;
          if (idx === 0) {
            derivedFrom = ['det.mem_left_27', 'det.mem_right_28'];
            writeRows = [3]; readRows = [4];
          } else if (idx === 1) {
            derivedFrom = ['det.mem_left_34', 'det.mem_right_35'];
            writeRows = [8]; readRows = [8];
          } else if (idx === 2) {
            derivedFrom = ['det.mem_left_40', 'det.mem_right_41'];
            writeRows = [6]; readRows = [7];
          } else {
            derivedFrom = ['det.mem_left_49', 'det.mem_right_50'];
            writeRows = [8]; readRows = [8];
          }
          lineageLabel = t.includes('oi') ? '⚡ P×V' : '⚡ Q×Kᵀ';
        } else if (sp.key === 'qr.v_st') {
          if (idx < 3) {
            startRow = 1.0;
            endRow = 6.85;
          } else if (idx === 3) {
            startRow = 7.15;
            endRow = 8.95;
          } else if (idx === 4) {
            startRow = 7.15;
            endRow = 7.95;
          } else {
            startRow = 8.15;
            endRow = 8.95;
          }
          minStep = idx < 3 ? 1 : 3;
          parentId = 'lv.d_bias';
          lineageLabel = '✂ 常驻';
          writeRows = idx < 3 ? [1] : [8];
          readRows = idx < 3 ? [4, 5, 7] : [8];
        } else if (sp.key === 'qr.v_tmp') {
          const base = idx < 4 ? (4.7 + idx * 0.38) : (7.35 + (idx - 4) * 0.85);
          startRow = base;
          endRow = Math.min(8.98, base + (idx < 4 ? 0.30 : 0.68));
          minStep = idx === 0 ? 1 : 3;
          derivedFrom = idx < 4 ? ['det.mem_vec_15'] : ['det.mem_vec_38'];
          lineageLabel = '⚡ 归约';
          writeRows = idx < 4 ? [5] : [8];
          readRows = idx < 4 ? [5] : [8];
        } else {
          // qr.v_sc (18 real sequential softmax/norm/scalar temp tiles)
          const slotSpan = idx < 6 ? (4.0 + idx * 0.44) : (6.95 + (idx - 6) * 0.18);
          startRow = Math.min(8.95, slotSpan);
          endRow = Math.min(9.12, startRow + (idx < 6 ? 0.36 : 0.13));
          minStep = (it.mem === 'mem_vec_15' || it.mem === 'mem_vec_23' || it.mem === 'mem_vec_27') ? 1 : 3;
          if (it.mem === 'mem_vec_15') {
            derivedFrom = ['det.mem_acc_26', 'det.mem_vec_14'];
            writeRows = [4]; readRows = [5];
          } else if (it.mem === 'mem_vec_16' || it.mem === 'mem_vec_19') {
            derivedFrom = ['det.mem_vec_15'];
            writeRows = [4]; readRows = [5];
          } else if (it.mem === 'mem_vec_20') {
            derivedFrom = ['det.mem_vec_16'];
            writeRows = [5]; readRows = [5];
          } else if (it.mem === 'mem_vec_23') {
            derivedFrom = ['det.mem_vec_15', 'det.mem_vec_20'];
            writeRows = [5]; readRows = [6];
          } else if (it.mem === 'mem_vec_27') {
            derivedFrom = ['det.mem_acc_39'];
            writeRows = [7]; readRows = [7];
          } else if (it.mem === 'mem_vec_38') {
            derivedFrom = ['det.mem_acc_33', 'det.mem_vec_37'];
            writeRows = [8]; readRows = [8];
          } else if (it.mem === 'mem_vec_58') {
            derivedFrom = ['det.mem_acc_48'];
            writeRows = [8]; readRows = [8];
          } else {
            derivedFrom = ['det.mem_vec_38'];
            writeRows = [8]; readRows = [8];
          }
          lineageLabel = t.includes('oi') ? '⚡ 归一回写' : '⚡ Vec';
        }

        const rawAddrKiB = colAccRaw[sp.col];
        colAccRaw[sp.col] += sp.col === 'Vec' ? 9.4 : (sp.col === 'Left' ? 7.8 : visKiB);
        const reuseAddrKiB = hostReuseAddr[it.to] != null ? hostReuseAddr[it.to] : 0;
        const shortTo = (it.to || it.mem).replace(/^mem_/, '');

        result.push({
          id: `det.${it.mem}`,
          col: sp.col,
          objId: sp.objId,
          label: t,
          parentId,
          derivedFrom,
          lineageLabel,
          writeRows,
          readRows,
          origin: `${it.mem} (${t})`,
          shape: it.bytes >= 131072 ? '[128, 512] BF16' : (it.bytes >= 65536 ? '[32, 512] FP32' : (it.bytes >= 32768 ? '[32, 512] BF16' : (it.bytes >= 16384 ? '[32, 128] FP32' : (it.bytes >= 8192 ? '[32, 128] BF16' : (it.bytes >= 2048 ? '[32, 32] BF16' : `${it.bytes} B`))))),
          kind: isPong ? 'pong' : sp.kind,
          startRow,
          endRow,
          sizeKiB: Number(sizeKiB.toFixed(2)),
          visKiB,
          rawAddrKiB,
          reuseAddrKiB,
          minStep,
          memRaw: it.mem,
          memReuse: `${shortTo} (${it.to === it.mem ? '宿主' : '复用'})`,
          realBytes: it.bytes
        });
      });
    });
    return result;
  }

  function renderLivenessCanvas(ds, scene, animate = false, container = null) {
    const target = container || $('stageViewport');
    const lv = scene.liveness;
    const step = state.flowStep;
    const focusId = state.hoverObjectId || state.selectedObjectId;
    const isHot = (objId) => !!(focusId && objId === focusId);
    const isDim = (objId) => !!(focusId && objId !== focusId);
    const opIcons = window.PASS_OP_ICONS || {};
    const colMap = new Map(lv.columns.map((c) => [c.id, c]));

    const stageHeadline = [
      'P00 · DDR Tensor',
      'P23 · Tensor → Tile',
      'P30 · 1→2 Ping / Pong',
      'P33 · InitMemRef (53 · 超限)',
      'P35 · MemoryReuse (53 → 12)',
      'P36 · 物理定址'
    ][Math.min(step, 5)];

    const rowCenterY = (rowIdx) => {
      const i0 = Math.max(0, Math.min(lv.rows.length - 1, Math.floor(rowIdx)));
      const i1 = Math.min(lv.rows.length - 1, i0 + 1);
      const frac = rowIdx - i0;
      const y0 = lv.rows[i0].y + lv.rows[i0].h / 2;
      const y1 = lv.rows[i1].y + lv.rows[i1].h / 2;
      return y0 + (y1 - y0) * frac;
    };

    const addrToX = (col, addrKiB) => {
      if (col.id === 'DDR') {
        return col.x + 8 + (addrKiB / 100) * (col.w - 16);
      }
      const redX = col.x + col.budgetPx;
      if (addrKiB <= col.budgetKiB) {
        return col.x + 6 + (addrKiB / col.budgetKiB) * (col.budgetPx - 10);
      }
      const overSpan = Math.max(1, col.maxKiB - col.budgetKiB);
      const frac = Math.min(1, (addrKiB - col.budgetKiB) / overSpan);
      return redX + 4 + frac * Math.max(8, (col.x + col.w - 6) - (redX + 4));
    };

    // 1. Minimal Stage Header
    const bannerSvg = `
      <g class="poi-lv-banner">
        <text class="poi-st-headline" x="24" y="34">${esc(stageHeadline)}</text>
      </g>
    `;

    // 2. Horizontal Row Guides & Hover Spotlight Bands (connecting Left Compute Ops <-> Right Memory Columns)
    const rowGuidesSvg = lv.rows.map((r) => {
      const cy = r.y + r.h / 2;
      return `
        <g class="poi-lv-row-guide" data-lv-row="${r.idx}">
          <rect class="poi-lv-row-band" x="18" y="${r.y - 6}" width="${lv.worldW - 36}" height="${r.h + 12}" rx="6"></rect>
          <line class="poi-lv-row-line" x1="${lv.opX + lv.opW}" y1="${cy.toFixed(1)}" x2="${lv.worldW - 24}" y2="${cy.toFixed(1)}"></line>
        </g>
      `;
    }).join('');

    // 3. Left Column: Full Vertical Compute Graph (legend-skin)
    const sim = state.sim || { unroll: 2, stages: 2, qHoist: false, ubReuse: '18->1' };
    const spmdFrameSvg = `
      <g>
        <text class="poi-lv-col-kicker" x="${lv.opX}" y="72">COMPUTE GRAPH</text>
        <text class="poi-lv-col-sub" x="${lv.opX}" y="90">decode_sparse_attn_csa.py</text>
        <rect class="poi-dag-stage-frame" x="${lv.opX - 10}" y="246" width="${lv.opW + 20}" height="508" rx="12"></rect>
        <text class="poi-dag-stage-title" x="${lv.opX}" y="261">pl.spmd("qk_pv") · unroll=${sim.unroll} · stages=${sim.stages}</text>
      </g>
    `;

    const dagEdgesSvg = lv.rows.slice(0, -1).map((r, i) => {
      const nxt = lv.rows[i + 1];
      const cx = lv.opX + lv.opW / 2;
      return `<path class="poi-dag-edge" d="M ${cx} ${r.y + r.h} L ${cx} ${nxt.y - 2}" marker-end="url(#poiDagArrow)"></path>`;
    }).join('');

    const dagNodesSvg = lv.rows.map((r) => {
      const hot = !!(focusId && (r.objId === focusId || (r.objIds || []).includes(focusId)));
      const nt = r.nodeType || 'op';
      const isExternal = r.idx === 1;
      const isUnrollRow = r.idx === 8;
      let displayTitle = r.title;
      let displaySub = r.sub;
      let displayCore = r.core;
      if (isUnrollRow) {
        if (sim.unroll === 1) {
          displayTitle = 'unroll 1 · 单轮无展开';
          displaySub = '无 S1 跨轮流水重叠';
          displayCore = 'Iter 0';
        } else if (sim.unroll === 4) {
          displayTitle = 'unroll 4 · S1..S3 展开';
          displaySub = '4 轮展开 · 初始 MemRef 激增';
          displayCore = 'Iter 1..3';
        }
      }
      if (nt === 'op') {
        const iconPath = opIcons[r.icon] || opIcons.matmul || '';
        const cy = r.h / 2;
        const unit = r.unit || '';
        const unitKey = unit.toLowerCase();
        const unitW = unit === 'Vector' ? 46 : (unit === 'Cube' ? 38 : 30);
        const unitX = lv.opW - unitW - 14;
        const extCls = (isExternal || (isUnrollRow && sim.unroll === 1)) ? 'is-external-op' : '';
        return `
          <g class="poi-dag-node poi-dag-op poi-lv-op ${extCls} ${hot ? 'is-hot' : ''}" data-lv-op-row="${r.idx}" transform="translate(${lv.opX}, ${r.y})" data-flow-obj="${esc(r.objId)}">
            <title>${esc(displayTitle)}${displaySub ? ` · ${esc(displaySub)}` : ''}${displayCore ? ` (${esc(displayCore)})` : ''}</title>
            <rect class="poi-dag-op-pill" width="${lv.opW}" height="${r.h}" rx="${cy}"></rect>
            <circle class="poi-dag-op-icon-bg" cx="22" cy="${cy}" r="13"></circle>
            <g transform="translate(13.5, ${cy - 8.5}) scale(0.72)">
              <path class="poi-dag-op-icon-svg" d="${iconPath}"></path>
            </g>
            <text class="poi-dag-op-title" x="44" y="${(cy + 4).toFixed(1)}">${esc(displayTitle)}</text>
            ${unit ? `
              <rect class="poi-unit-pill poi-unit-pill--${esc(unitKey)}" x="${unitX}" y="${(cy - 8).toFixed(1)}" width="${unitW}" height="16" rx="8"></rect>
              <text class="poi-unit-txt poi-unit-txt--${esc(unitKey)}" x="${unitX + unitW / 2}" y="${(cy + 3.2).toFixed(1)}" text-anchor="middle">${esc(unit)}</text>
            ` : ''}
          </g>
        `;
      }
      const cols = 10;
      const rows = 3;
      const cellW = (lv.opW - 16 - (cols - 1) * 3) / cols;
      const cellH = (r.h - 10 - (rows - 1) * 2) / rows;
      let gridRects = '';
      for (let gr = 0; gr < rows; gr += 1) {
        for (let gc = 0; gc < cols; gc += 1) {
          gridRects += `<rect class="poi-dag-matrix-cell" x="${(8 + gc * (cellW + 3)).toFixed(1)}" y="${(5 + gr * (cellH + 2)).toFixed(1)}" width="${cellW.toFixed(1)}" height="${cellH.toFixed(1)}" rx="1"></rect>`;
        }
      }
      return `
        <g class="poi-dag-node poi-dag-data poi-dag-data--${esc(nt)} poi-lv-op ${hot ? 'is-hot' : ''}" data-lv-op-row="${r.idx}" transform="translate(${lv.opX}, ${r.y})" data-flow-obj="${esc(r.objId)}" data-dag-objs="${esc((r.objIds || []).join(','))}">
          <rect class="poi-dag-data-bg" width="${lv.opW}" height="${r.h}" rx="6"></rect>
          <g class="poi-dag-matrix">${gridRects}</g>
          <text class="poi-dag-data-title" x="${lv.opW / 2}" y="18" text-anchor="middle">${esc(r.title)}</text>
          <text class="poi-dag-data-sub" x="${lv.opW / 2}" y="33" text-anchor="middle">${esc(r.sub)}</text>
        </g>
      `;
    }).join('');

    // 4. Right Columns: DDR + 5 Hardware SRAM Tracks with Vertical Red Capacity Lines (What-If Sim Aware)
    const simCols = lv.columns.map((c) => {
      const next = { ...c };
      if (c.id === 'Left') {
        next.finalKiB = sim.stages * 8;
        next.finalCount = sim.stages;
        next.rawCount = sim.unroll === 1 ? 4 : (sim.unroll === 4 ? 16 : 8);
        next.rawKiB = sim.unroll === 1 ? 20 : (sim.unroll === 4 ? 80 : 40);
      } else if (c.id === 'Right') {
        next.finalKiB = sim.stages * 32;
        next.finalCount = sim.stages;
        next.rawCount = sim.unroll === 1 ? 4 : (sim.unroll === 4 ? 16 : 8);
        next.rawKiB = sim.unroll === 1 ? 128 : (sim.unroll === 4 ? 512 : 256);
      } else if (c.id === 'Acc') {
        next.rawCount = sim.unroll === 1 ? 2 : (sim.unroll === 4 ? 8 : 4);
        next.rawKiB = sim.unroll === 1 ? 80 : (sim.unroll === 4 ? 320 : 160);
      } else if (c.id === 'Vec') {
        next.finalKiB = sim.ubReuse === '18->2' ? 64.8 : 48.8;
        next.finalCount = sim.ubReuse === '18->2' ? 6 : 5;
        next.rawCount = sim.unroll === 1 ? 16 : (sim.unroll === 4 ? 52 : 30);
        next.rawKiB = sim.unroll === 1 ? 148 : (sim.unroll === 4 ? 460 : 274);
      } else if (c.id === 'Mat') {
        next.rawCount = sim.unroll === 1 ? 2 : (sim.unroll === 4 ? 5 : 3);
        next.rawKiB = sim.unroll === 1 ? 160 : (sim.unroll === 4 ? 256 : 192);
      }
      return next;
    });

    const colsSvg = simCols.map((c) => {
      const isSram = c.id !== 'DDR';
      const redX = c.x + c.budgetPx;
      const curKiB = step === 3 ? c.rawKiB : c.finalKiB;
      const isOver = isSram && step >= 1 && curKiB > c.budgetKiB;
      const metaText = !isSram
        ? '4 Tensor'
        : (step === 0
          ? `${c.budgetKiB}K`
          : (step === 3
            ? `${c.rawKiB}/${c.budgetKiB}K${isOver ? ' !' : ''}`
            : `${c.finalKiB}/${c.budgetKiB}K${isOver ? ' 溢出!' : ''}`));
      const cntText = !isSram
        ? 'GM'
        : (step === 3
          ? `${c.rawCount} MemRef`
          : (step >= 4 ? `${c.rawCount}→${c.finalCount}` : (step === 0 ? '—' : `${c.finalCount} Tile`)));

      let prevRailEndX = -Infinity;
      let railRow = 0;
      const railsSvg = isSram && step >= 4 ? (c.rails || []).map((rl) => {
        const rx = addrToX(c, rl.addrKiB);
        const estW = rl.label.length * 6.8 + 6;
        if (rx < prevRailEndX + 4) {
          railRow = (railRow + 1) % 2;
        } else {
          railRow = 0;
        }
        prevRailEndX = rx + estW;
        const lblY = lv.plotBottom + 14 + railRow * 13;
        return `
          <line class="poi-lv-rail" x1="${rx.toFixed(1)}" y1="${lv.plotTop}" x2="${rx.toFixed(1)}" y2="${lv.plotBottom}"></line>
          ${step >= 5 ? `<text class="poi-lv-rail-lbl" x="${(rx + 2).toFixed(1)}" y="${lblY}">${esc(rl.label)}</text>` : ''}
        `;
      }).join('') : '';

      return `
        <g class="poi-lv-col ${isOver ? 'is-overflow' : ''} ${isSram && step === 0 ? 'is-inactive' : ''}" data-space="${esc(c.space)}">
          <rect class="poi-lv-col-head" x="${c.x}" y="52" width="${c.w}" height="52" rx="7"></rect>
          <rect class="poi-lv-col-bar" x="${c.x + 1}" y="53" width="${c.w - 2}" height="3" rx="1.5"></rect>
          <text class="poi-lv-col-name" x="${c.x + 10}" y="72">${esc(c.name)}</text>
          <text class="poi-lv-col-meta ${isOver ? 'is-breached' : ''}" x="${c.x + 10}" y="87">${esc(metaText)}</text>
          <text class="poi-lv-col-cnt" x="${c.x + 10}" y="100">${esc(cntText)}</text>

          <rect class="poi-lv-col-bg" x="${c.x}" y="${lv.plotTop}" width="${c.w}" height="${lv.plotBottom - lv.plotTop}" rx="6"></rect>
          ${isOver ? `<rect class="poi-st-over-zone" x="${redX}" y="${lv.plotTop}" width="${Math.max(0, c.x + c.w - redX)}" height="${lv.plotBottom - lv.plotTop}" rx="4"></rect>` : ''}
          ${isSram ? `
            <line class="poi-st-redline ${isOver ? 'is-breached' : ''}" x1="${redX.toFixed(1)}" y1="${lv.plotTop}" x2="${redX.toFixed(1)}" y2="${lv.plotBottom}"></line>
            <text class="poi-st-redline-lbl ${isOver ? 'is-breached' : ''}" x="${(redX - 3).toFixed(1)}" y="${lv.plotTop + 13}" text-anchor="end">${c.budgetKiB}K</text>
          ` : ''}
          ${railsSvg}
        </g>
      `;
    }).join('');

    // 5. Vertical Lifeline Pillars & Horizontal Birth/Consume Ports
    // Semantic Zoom: >= 118% auto-expands from 33 aggregated pillars to ALL 53 real MemRef Tiles!
    const rawActivePillars = state.semanticDetailActive
      ? buildFullDetailLivenessPillars(lv, step)
      : lv.pillars;

    // Apply What-If Kernel Parameter Simulation (unroll / stages / qHoist / ubReuse)
    const activePillars = [];
    let ubScToggle = 0;
    rawActivePillars.forEach((origP) => {
      const p = { ...origP };
      if (sim.stages === 1 && p.kind === 'pong') return;
      if (sim.unroll === 1 && p.col !== 'DDR' && p.startRow >= 7.0 && p.id !== 'lv.vs4' && p.id !== 'det.mem_vec_27') return;
      if (sim.qHoist && (p.id === 'lv.m25_0' || p.id === 'det.mem_mat_25')) {
        p.startRow = 0.25;
        p.endRow = 8.95;
        p.label = 'qk_q(常驻L1)';
        p.origin = '✓ Q 外提常驻 L1 · 省31次 GM→L1 搬运';
        p.simHoist = true;
      }
      if (sim.ubReuse === '18->2' && p.col === 'Vec' && p.reuseAddrKiB === 72) {
        if (ubScToggle % 2 === 1) {
          p.reuseAddrKiB = 96;
          p.memReuse = 'vec_28 @64.8K (双槽并行)';
        }
        ubScToggle += 1;
      }
      activePillars.push(p);
    });
    if (sim.stages === 3 && step >= 2) {
      activePillars.push(
        {
          id: 'sim.l_s2', col: 'Left', objId: 'qp.q_tile', label: 'l0_a(S2)',
          parentId: state.semanticDetailActive ? 'det.mem_mat_25' : 'lv.m25_0',
          lineageLabel: '→ Stage2', origin: '模拟 stages=3 第三缓冲槽 (8K)',
          kind: 'pong', startRow: 3.9, endRow: 5.5, sizeKiB: 8,
          rawAddrKiB: 48, reuseAddrKiB: 20, minStep: 2,
          memRaw: 'sim_left_s2', memReuse: 'left_s2 @16K (Stage2)', writeRows: [], readRows: [3]
        },
        {
          id: 'sim.r_s2', col: 'Right', objId: 'qp.kv_tile', label: 'l0_b(S2·溢出)',
          parentId: state.semanticDetailActive ? 'det.mem_mat_14' : 'lv.m14_0',
          lineageLabel: '→ Stage2 32K', origin: '⚠ 模拟 stages=3 导致 L0B 96/64K 溢出!',
          kind: 'pong', startRow: 3.8, endRow: 6.2, sizeKiB: 32,
          rawAddrKiB: 256, reuseAddrKiB: 64, minStep: 2,
          memRaw: 'sim_right_s2', memReuse: 'right_s2 @64K (超限!)', writeRows: [], readRows: [3, 6]
        }
      );
    }

    // Update Left Precision Fader Readouts & Derived Locked Metrics
    const simMetersEl = $('simMeters');
    const simVerdictEl = $('simVerdict');
    const unrollValEl = $('simUnrollVal');
    const stagesValEl = $('simStagesVal');
    if (unrollValEl) unrollValEl.textContent = String(sim.unroll);
    if (stagesValEl) {
      stagesValEl.textContent = String(sim.stages);
      stagesValEl.classList.toggle('is-over', sim.stages === 3);
    }
    if (simMetersEl && simVerdictEl) {
      const l0bCol = simCols.find((c) => c.id === 'Right');
      const ubCol = simCols.find((c) => c.id === 'Vec');
      const l1Col = simCols.find((c) => c.id === 'Mat');
      const totalSlots = simCols.filter((c) => c.id !== 'DDR').reduce((acc, c) => acc + c.finalCount, 0);
      const l0bOver = l0bCol.finalKiB > l0bCol.budgetKiB;
      const isImproved = !l0bOver && (sim.qHoist || sim.ubReuse === '18->2');
      const lockIcon = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"></rect><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"></path></svg>';
      const renderCell = (label, val, cls) => `
        <div class="poi-derived-cell ${cls}">
          <span class="poi-derived-label">${label}</span>
          <span class="poi-derived-val">${lockIcon}<span>${val}</span></span>
        </div>
      `;
      simMetersEl.innerHTML = [
        renderCell('L0B / 64K', `${l0bCol.finalKiB}K`, l0bOver ? 'is-over' : (l0bCol.finalKiB < 64 ? 'is-ok' : '')),
        renderCell('UB / 192K', `${ubCol.finalKiB}K`, sim.ubReuse === '18->2' ? 'is-ok' : ''),
        renderCell('L1 / 512K', `${l1Col.finalKiB}K`, sim.qHoist ? 'is-ok' : ''),
        renderCell('MemRef', `${totalSlots}`, isImproved ? 'is-ok' : '')
      ].join('');
      simVerdictEl.classList.toggle('is-over', l0bOver);
      simVerdictEl.classList.toggle('is-ok', isImproved);
      if (l0bOver) {
        simVerdictEl.textContent = '⚠ L0B 150% 溢出，不支持三槽';
      } else if (sim.qHoist && sim.ubReuse === '18->2') {
        simVerdictEl.textContent = '✓ 最优：省31次搬运 + UB双槽零溢出';
      } else if (sim.qHoist) {
        simVerdictEl.textContent = '✓ Q 常驻 L1，省 31 次 MTE2 搬运';
      } else if (sim.ubReuse === '18->2') {
        simVerdictEl.textContent = '✓ UB 18→2 解除串行，缩短等 P 空泡';
      } else if (sim.stages === 1) {
        simVerdictEl.textContent = 'L0B 降至 50%，但失去乒乓掩盖';
      } else if (sim.unroll === 1) {
        simVerdictEl.textContent = '无展开：减少 MemRef，失去跨轮交叠';
      } else if (sim.unroll === 4) {
        simVerdictEl.textContent = '激进展开：初始 MemRef 暴涨，仍受限 L0B';
      } else {
        simVerdictEl.textContent = '基线：L0B 满载 · UB 串行';
      }
    }

    const nextCoords = new Map();
    const visiblePillars = activePillars.filter((p) => step >= p.minStep);
    const portsSvg = [];

    const pillarMap = new Map(activePillars.map((p) => [p.id, p]));
    const visibleSet = new Set(visiblePillars.map((p) => p.id));

    // Helper: count how many visible on-chip Tile pillars descend from a given DDR pillar
    const countVisibleDescendants = (rootId) => {
      let cnt = 0;
      visiblePillars.forEach((cand) => {
        if (cand.id === rootId || cand.col === 'DDR') return;
        let cur = cand;
        let depth = 0;
        while (cur && cur.parentId && depth < 5) {
          if (cur.parentId === rootId) { cnt += 1; return; }
          cur = pillarMap.get(cur.parentId);
          depth += 1;
        }
      });
      return cnt;
    };

    const shapeByPillar = {
      'lv.d_q': '[T_DYN, 64, 512] BF16',
      'lv.d_kv': '[blk×32, 512] BF16',
      'lv.d_bias': '[t_dim, 640] FP32',
      'lv.d_oi': '[t_blk, 512] FP32',
      'lv.m14_0': '[128, 512] BF16',
      'lv.m14_1': '[128, 512] BF16',
      'lv.m25_0': '[32, 512] BF16',
      'lv.v_st': '[1, 128] + [32, 1] FP32'
    };
    const inferShape = (p) => {
      if (p.shape) return p.shape;
      if (shapeByPillar[p.id]) return shapeByPillar[p.id];
      if (p.col === 'Left') return '[32, 128] BF16';
      if (p.col === 'Right') return '[128, 128] BF16';
      if (p.col === 'Acc') return '[32, 128] FP32';
      if (p.col === 'Vec') return '[32, 128] FP32';
      return '—';
    };
    const fmtSizeDetail = (p, descCnt) => {
      if (p.col === 'DDR') {
        const ddrSz = p.id === 'lv.d_q' ? '动态 GM (每片 32 KiB)'
          : (p.id === 'lv.d_kv' ? '动态 GM (每片 128 KiB)'
            : (p.id === 'lv.d_bias' ? '动态 GM (每行 512 B)' : '动态 GM (每块 64 KiB)'));
        return descCnt > 0 ? `${ddrSz} · 切出 ${descCnt} 份` : ddrSz;
      }
      if (p.realBytes != null) {
        return p.realBytes >= 1024
          ? `${(p.realBytes / 1024).toFixed(p.realBytes % 1024 === 0 ? 0 : 1)} KiB (${p.realBytes.toLocaleString()} B)`
          : `${p.realBytes} B`;
      }
      if (p.id === 'lv.v_st') return '0.8 KiB (768 B)';
      return `${p.sizeKiB} KiB (${(p.sizeKiB * 1024).toLocaleString()} B)`;
    };

    const pillarsSvg = visiblePillars.map((p) => {
      const col = colMap.get(p.col);
      if (!col) return '';
      const addrKiB = step === 3 ? p.rawAddrKiB : p.reuseAddrKiB;
      const drawWKiB = p.visKiB != null ? p.visKiB : p.sizeKiB;
      const px = addrToX(col, addrKiB);
      const pwRaw = addrToX(col, addrKiB + drawWKiB) - px - 2;
      const pw = col.id === 'DDR' ? 30 : Math.max(state.semanticDetailActive ? (col.id === 'Vec' ? 8 : 10) : 17, Math.min(col.w - 14, pwRaw));
      const padY = state.semanticDetailActive ? 0 : 10;
      const pyTop = rowCenterY(p.startRow) - padY;
      const pyBot = rowCenterY(p.endRow) + padY;
      const ph = Math.max(state.semanticDetailActive ? 8 : 22, pyBot - pyTop);
      nextCoords.set(p.id, { x: px, y: pyTop, w: pw, h: ph });

      const startPos = animate && prevStCoords.has(p.id)
        ? prevStCoords.get(p.id)
        : { x: animate ? (px + 14) : px, y: pyTop };

      const isOver = col.id !== 'DDR' && (step === 3 || (sim.stages === 3 && col.id === 'Right')) && (addrKiB + p.sizeKiB) > col.budgetKiB;

      // Subtle default horizontal port line from Compute Graph op at birth row -> pillar top
      const birthY = rowCenterY(Math.floor(p.startRow));
      if (p.col !== 'Left' && p.col !== 'Right' && (p.col === 'DDR' ? step === 0 : (p.minStep <= step && (step <= 2 || p.minStep === 1 || p.minStep === 2)))) {
        portsSvg.push(`
          <g class="poi-lv-port" data-link-obj="${esc(p.objId)}" data-space="${esc(col.space)}">
            <line class="poi-lv-port-line" x1="${lv.opX + lv.opW}" y1="${birthY.toFixed(1)}" x2="${px.toFixed(1)}" y2="${birthY.toFixed(1)}"></line>
            <circle class="poi-lv-port-dot" cx="${lv.opX + lv.opW}" cy="${birthY.toFixed(1)}" r="2.2"></circle>
            <circle class="poi-lv-port-dot" cx="${px.toFixed(1)}" cy="${birthY.toFixed(1)}" r="2.2"></circle>
          </g>
        `);
      }

      const r0 = lv.rows[Math.min(lv.rows.length - 1, Math.floor(p.startRow))];
      const r1 = lv.rows[Math.min(lv.rows.length - 1, Math.floor(p.endRow))];
      const lifeRange = `${r0 ? r0.core || 'L105' : ''} → ${r1 ? r1.core || 'ret' : ''}`;
      const slotInfo = col.id === 'DDR' ? p.memReuse : (step >= 4 ? p.memReuse : `${p.memRaw}`);
      const descCnt = col.id === 'DDR' ? countVisibleDescendants(p.id) : 0;
      const shapeStr = inferShape(p);
      const sizeDetail = fmtSizeDetail(p, descCnt);
      const headBadge = col.id === 'DDR' ? 'GM / DDR' : (p.id === 'lv.v_st' ? '0.8 KiB' : `${p.sizeKiB} KiB`);
      const noteInfo = col.id === 'DDR'
        ? `${p.sliceSummary || p.origin}`
        : `${p.origin} · ${step === 3 ? '独立占槽(未复用)' : (step >= 4 ? '向左并道复用' : '片上 Tile')}`;

      const showVertTxt = ph >= 48;
      const lbl = p.label.length > Math.floor((ph - 10) / 6.6) ? `${p.label.slice(0, Math.max(4, Math.floor((ph - 10) / 6.6) - 1))}…` : p.label;
      const ddrCountBadge = col.id === 'DDR' && step >= 1 && descCnt > 0
        ? `<rect class="poi-ddr-cnt-bg" x="2" y="5" width="${pw - 4}" height="15" rx="3"></rect><text class="poi-ddr-cnt-txt" x="${(pw / 2).toFixed(1)}" y="15.5" text-anchor="middle">×${descCnt}</text>`
        : '';

      return `
        <g class="poi-st-blk poi-lv-pillar poi-st-blk--${esc(p.kind)} ${isOver ? 'is-over' : ''} ${p.simHoist ? 'is-sim-hoist' : ''}" id="stblk-${esc(p.id)}" data-lv-pillar-id="${esc(p.id)}" data-space="${esc(col.space)}" data-flow-obj="${esc(p.objId)}" data-start-row="${p.startRow}" data-end-row="${p.endRow}" data-lt-label="${esc(p.label)}" data-lt-badge="${esc(headBadge)}" data-lt-shape="${esc(shapeStr)}" data-lt-size="${esc(sizeDetail)}" data-lt-range="${esc(lifeRange)}" data-lt-slot="${esc(col.name)} · ${esc(slotInfo)}" data-lt-note="${esc(noteInfo)}" transform="translate(${startPos.x.toFixed(1)}, ${startPos.y.toFixed(1)})">
          <rect class="poi-st-blk-bg" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="4"></rect>
          ${ddrCountBadge}
          ${showVertTxt ? `<text class="poi-lv-pillar-txt" x="${(pw / 2 + 3.5).toFixed(1)}" y="${(ph / 2 + (ddrCountBadge ? 8 : 0)).toFixed(1)}" text-anchor="middle" transform="rotate(-90 ${(pw / 2 + 3.5).toFixed(1)} ${(ph / 2 + (ddrCountBadge ? 8 : 0)).toFixed(1)})">${esc(lbl)}</text>` : ''}
        </g>
      `;
    }).join('');

    const worldInner = `${bannerSvg}${rowGuidesSvg}${spmdFrameSvg}${colsSvg}${dagEdgesSvg}${dagNodesSvg}<g id="lvPortsLayer">${portsSvg.join('')}</g><g id="stBlocksLayer">${pillarsSvg}</g><g id="lvActivePortsLayer"></g>`;
    const existingSvg = $('flowSvgRoot');
    const directWrap = target.firstElementChild;
    if (existingSvg && directWrap && directWrap.id === 'flowCanvasWrap' && directWrap.contains(existingSvg) && existingSvg.dataset.ds === ds.id && existingSvg.dataset.mode === 'liveness') {
      $('flowWorldGroup').innerHTML = worldInner;
    } else {
      target.innerHTML = `
        <div class="poi-flow-canvas-wrap" id="flowCanvasWrap">
          <svg class="poi-flow-svg" id="flowSvgRoot" data-ds="${esc(ds.id)}" data-mode="liveness" aria-label="纵向计算图与竖向内存生命柱画布">
            <defs>
              <marker id="poiDagArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 8 5 L 0 9 z" class="poi-dag-arrow-head"></path>
              </marker>
              <marker id="poiFlowArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto" markerUnits="strokeWidth">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="context-stroke"></path>
              </marker>
            </defs>
            <g id="flowWorldGroup" transform="translate(${state.flowCam.x}, ${state.flowCam.y}) scale(${state.flowCam.scale})">
              ${worldInner}
            </g>
          </svg>
          <div class="poi-tile-tooltip" id="flowTileTooltip" hidden></div>
        </div>
      `;
      bindFlowCanvasInteractions();
      applyFlowCamTransform();
    }

    if (animate) {
      animateSpacetimeBlocks(prevStCoords, nextCoords);
    }
    prevStCoords = nextCoords;
    state.prevFlowStep = step;
    applyLivenessHighlight();
  }

  function applyLivenessHighlight() {
    const svgRoot = $('flowSvgRoot');
    if (!svgRoot || svgRoot.dataset.mode !== 'liveness') return;
    const ds = currentDataset();
    const scene = currentFlowScene(ds);
    const lv = scene && scene.liveness;
    if (!lv) return;

    const active = state.lvHover || state.lvLocked;
    const opEls = svgRoot.querySelectorAll('.poi-lv-op');
    const pillarEls = svgRoot.querySelectorAll('.poi-lv-pillar');
    const guideEls = svgRoot.querySelectorAll('.poi-lv-row-guide');
    const basePorts = $('lvPortsLayer');
    const activePorts = $('lvActivePortsLayer');

    if (!active) {
      opEls.forEach((el) => el.classList.remove('is-hot', 'is-dimmed', 'is-lv-read', 'is-lv-write'));
      pillarEls.forEach((el) => el.classList.remove('is-hot', 'is-dimmed', 'is-lv-read', 'is-lv-write', 'is-lv-lineage'));
      guideEls.forEach((el) => el.classList.remove('is-row-hot'));
      if (basePorts) basePorts.style.opacity = '';
      if (activePorts) activePorts.innerHTML = '';
      return;
    }

    if (basePorts) basePorts.style.opacity = '0.06';
    const linksHtml = [];

    if (active.type === 'op') {
      const row = lv.rows.find((r) => r.idx === active.rowIdx);
      const readSet = new Set((row && row.reads) || []);
      const writeSet = new Set((row && row.writes) || []);
      if (state.semanticDetailActive) {
        const detList = buildFullDetailLivenessPillars(lv, state.flowStep);
        detList.forEach((p) => {
          if ((p.readRows || []).includes(active.rowIdx)) readSet.add(p.id);
          if ((p.writeRows || []).includes(active.rowIdx)) writeSet.add(p.id);
        });
      }
      const opRightX = lv.opX + lv.opW;
      const rowY = row ? (row.y + row.h / 2) : 0;

      opEls.forEach((el) => {
        const isSelf = Number(el.dataset.lvOpRow) === active.rowIdx;
        el.classList.toggle('is-hot', isSelf);
        el.classList.toggle('is-dimmed', !isSelf);
        el.classList.remove('is-lv-read', 'is-lv-write');
      });
      guideEls.forEach((el) => el.classList.toggle('is-row-hot', Number(el.dataset.lvRow) === active.rowIdx));

      pillarEls.forEach((el) => {
        const pid = el.dataset.lvPillarId;
        const isR = readSet.has(pid);
        const isW = writeSet.has(pid);
        el.classList.toggle('is-lv-read', isR);
        el.classList.toggle('is-lv-write', isW);
        el.classList.toggle('is-hot', isR || isW);
        el.classList.toggle('is-dimmed', !isR && !isW);

        if ((isR || isW) && prevStCoords.has(pid)) {
          const c = prevStCoords.get(pid);
          const x2 = c.x;
          const cls = isW ? 'is-write' : 'is-read';
          const tag = isW ? '产出' : '读取';
          const yOp = isR ? (rowY - 2.5) : (rowY + 2.5);
          const yPil = Math.max(c.y + 6, Math.min(c.y + c.h - 6, yOp));
          const sx = isW ? opRightX : x2;
          const sy = isW ? yOp : yPil;
          const tx = isW ? (x2 - 2) : (opRightX + 3);
          const ty = isW ? yPil : yOp;
          const bendX = x2 - 12;
          const dLine = Math.abs(sy - ty) <= 1
            ? `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)}`
            : `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${bendX.toFixed(1)} ${sy.toFixed(1)} L ${bendX.toFixed(1)} ${ty.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)}`;
          const badgeY = yPil;
          linksHtml.push(`
            <g class="poi-lv-rw ${cls}">
              <path class="poi-lv-rw-line" d="${dLine}" fill="none" marker-end="url(#poiFlowArrow)"></path>
              <circle class="poi-lv-rw-dot" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3"></circle>
              <rect class="poi-lv-rw-badge-bg" x="${(x2 + c.w / 2 - 18).toFixed(1)}" y="${(badgeY - 8.5).toFixed(1)}" width="36" height="17" rx="8.5"></rect>
              <text class="poi-lv-rw-badge-txt" x="${(x2 + c.w / 2).toFixed(1)}" y="${(badgeY + 3.5).toFixed(1)}" text-anchor="middle">${tag}</text>
            </g>
          `);
        }
      });
    } else if (active.type === 'pillar') {
      const pid = active.pillarId;
      const pCoord = prevStCoords.get(pid);
      const activeList = state.semanticDetailActive
        ? buildFullDetailLivenessPillars(lv, state.flowStep)
        : lv.pillars;
      const pillarMap = new Map(activeList.map((p) => [p.id, p]));
      const selfP = pillarMap.get(pid);

      // Collect full Memory-to-Memory lineage (upstream GM/L1 ancestors + downstream sliced children)
      const relatedPillars = new Set([pid]);
      const lineageEdges = []; // { fromId, toId, label, kind }

      // 1. Upstream ancestors (parentId & derivedFrom chain back to DDR/GM)
      const upQueue = [pid];
      const visitedUp = new Set([pid]);
      while (upQueue.length) {
        const curId = upQueue.shift();
        const curP = pillarMap.get(curId);
        if (!curP) continue;
        const parents = [];
        if (curP.parentId) parents.push({ id: curP.parentId, lbl: curP.lineageLabel || '✂ 切片', kind: 'slice' });
        (curP.derivedFrom || []).forEach((dId) => parents.push({ id: dId, lbl: curP.lineageLabel || '⚡ 衍生', kind: 'derived' }));
        parents.forEach((par) => {
          if (!prevStCoords.has(par.id)) return;
          relatedPillars.add(par.id);
          lineageEdges.push({ fromId: par.id, toId: curId, label: par.lbl, kind: par.kind });
          if (!visitedUp.has(par.id)) {
            visitedUp.add(par.id);
            upQueue.push(par.id);
          }
        });
      }

      // 2. Downstream children (direct & multi-hop slices from this pillar, e.g. DDR -> L1 -> L0B)
      const downQueue = [pid];
      const visitedDown = new Set([pid]);
      while (downQueue.length) {
        const curId = downQueue.shift();
        activeList.forEach((cand) => {
          if (!prevStCoords.has(cand.id) || visitedDown.has(cand.id)) return;
          if (cand.parentId === curId) {
            visitedDown.add(cand.id);
            relatedPillars.add(cand.id);
            lineageEdges.push({ fromId: curId, toId: cand.id, label: cand.lineageLabel || '✂ 切片', kind: 'slice' });
            downQueue.push(cand.id);
          } else if (curId === pid && (cand.derivedFrom || []).includes(curId)) {
            visitedDown.add(cand.id);
            relatedPillars.add(cand.id);
            lineageEdges.push({ fromId: curId, toId: cand.id, label: cand.lineageLabel || '⚡ 衍生', kind: 'derived' });
          }
        });
      }

      const readRows = new Set((selfP && selfP.readRows) || []);
      const writeRows = new Set((selfP && selfP.writeRows) || []);
      lv.rows.forEach((r) => {
        if ((r.reads || []).includes(pid)) readRows.add(r.idx);
        if ((r.writes || []).includes(pid)) writeRows.add(r.idx);
      });

      pillarEls.forEach((el) => {
        const curId = el.dataset.lvPillarId;
        const isSelf = curId === pid;
        const isRel = !isSelf && relatedPillars.has(curId);
        el.classList.toggle('is-hot', isSelf);
        el.classList.toggle('is-lv-lineage', isRel);
        el.classList.toggle('is-dimmed', !isSelf && !isRel);
        el.classList.remove('is-lv-read', 'is-lv-write');
      });
      guideEls.forEach((el) => {
        const idx = Number(el.dataset.lvRow);
        el.classList.toggle('is-row-hot', readRows.has(idx) || writeRows.has(idx));
      });
      opEls.forEach((el) => {
        const idx = Number(el.dataset.lvOpRow);
        const isR = readRows.has(idx);
        const isW = writeRows.has(idx);
        el.classList.toggle('is-hot', isR || isW);
        el.classList.toggle('is-lv-read', isR);
        el.classList.toggle('is-lv-write', isW);
        el.classList.toggle('is-dimmed', !isR && !isW);

        if ((isR || isW) && pCoord) {
          const row = lv.rows.find((r) => r.idx === idx);
          if (!row) return;
          const rowY = row.y + row.h / 2;
          const yPil = Math.max(pCoord.y + 6, Math.min(pCoord.y + pCoord.h - 6, rowY));
          const opRightX = lv.opX + lv.opW;
          const cls = isW ? 'is-write' : 'is-read';
          const tag = isW ? '产出' : '读取';
          const sx = isW ? opRightX : pCoord.x;
          const sy = isW ? rowY : yPil;
          const tx = isW ? (pCoord.x - 2) : (opRightX + 3);
          const ty = isW ? yPil : rowY;
          const bendX = pCoord.x - 12;
          const dLine = Math.abs(sy - ty) <= 1
            ? `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)}`
            : `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${bendX.toFixed(1)} ${sy.toFixed(1)} L ${bendX.toFixed(1)} ${ty.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)}`;
          const midX = opRightX + 24;
          linksHtml.push(`
            <g class="poi-lv-rw ${cls}">
              <path class="poi-lv-rw-line" d="${dLine}" fill="none" marker-end="url(#poiFlowArrow)"></path>
              <circle class="poi-lv-rw-dot" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3"></circle>
              <rect class="poi-lv-rw-badge-bg" x="${(midX - 18).toFixed(1)}" y="${(rowY - 8.5).toFixed(1)}" width="36" height="17" rx="8.5"></rect>
              <text class="poi-lv-rw-badge-txt" x="${midX.toFixed(1)}" y="${(rowY + 3.5).toFixed(1)}" text-anchor="middle">${tag}</text>
            </g>
          `);
        }
      });

      // 3. Draw crisp Memory-to-Memory lineage arrows (DDR -> L1 -> L0B / Derived) with slice badges!
      const seenEdge = new Set();
      lineageEdges.forEach((ed, idx) => {
        const key = `${ed.fromId}->${ed.toId}`;
        if (seenEdge.has(key)) return;
        seenEdge.add(key);
        const a = prevStCoords.get(ed.fromId);
        const b = prevStCoords.get(ed.toId);
        if (!a || !b) return;
        const leftToRight = a.x <= b.x;
        const sx = leftToRight ? (a.x + a.w) : a.x;
        const tx = leftToRight ? (b.x - 3) : (b.x + b.w + 3);
        // Anchor arrow cleanly inside vertical overlap, or nearest end (NEVER swoop from far top!)
        const yMin = Math.max(a.y + 8, b.y + 8);
        const yMax = Math.min(a.y + a.h - 8, b.y + b.h - 8);
        let sy;
        let ty;
        if (yMax >= yMin) {
          sy = yMin + Math.min(20, (yMax - yMin) * 0.35);
          ty = sy;
        } else if (b.y > a.y + a.h) {
          sy = a.y + a.h - 10;
          ty = b.y + 10;
        } else {
          sy = a.y + 10;
          ty = b.y + b.h - 10;
        }
        const dx = Math.abs(tx - sx) * 0.42;
        const c1x = leftToRight ? (sx + dx) : (sx - dx);
        const c2x = leftToRight ? (tx - dx) : (tx + dx);
        const dPath = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${sy.toFixed(1)}, ${c2x.toFixed(1)} ${ty.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
        const mx = (sx + tx) / 2;
        const my = (sy + ty) / 2 + (idx % 2 === 0 ? -12 : 12);
        const showLbl = idx < 4 && ed.label;
        const bw = showLbl ? Math.max(58, ed.label.length * 6.8 + 14) : 0;
        linksHtml.push(`
          <g class="poi-lv-lineage-edge is-${esc(ed.kind)}">
            <path class="poi-lv-lin-path" d="${dPath}" marker-end="url(#poiFlowArrow)"></path>
            <circle class="poi-lv-lin-dot" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.8"></circle>
            ${showLbl ? `
              <rect class="poi-lv-lin-badge-bg" x="${(mx - bw / 2).toFixed(1)}" y="${(my - 9).toFixed(1)}" width="${bw.toFixed(1)}" height="18" rx="9"></rect>
              <text class="poi-lv-lin-badge-txt" x="${mx.toFixed(1)}" y="${(my + 3.5).toFixed(1)}" text-anchor="middle">${esc(ed.label)}</text>
            ` : ''}
          </g>
        `);
      });
    }

    if (activePorts) activePorts.innerHTML = linksHtml.join('');
  }

  function renderSpacetimeCanvas(ds, scene, animate = false, container = null) {
    const target = container || $('stageViewport');
    const st = scene.spacetime;
    const step = state.flowStep;
    const focusId = state.hoverObjectId || state.selectedObjectId;
    const isHot = (objId) => !!(focusId && objId === focusId);
    const isDim = (objId) => !!(focusId && objId !== focusId);
    const laneMap = new Map(st.lanes.map((ln) => [ln.id, ln]));

    const stageHeadline = [
      'Step 1 / 6 · P0 全局 DDR Tensor（4 个外部张量准备切片下发至片上 SRAM）',
      'Step 2 / 6 · P21 Tensor → Tile（切片搬入 + 算子片上新建，宽=生命周期 · 高=内存占用）',
      'Step 3 / 6 · P32 双缓冲裂变（S0 Ping 与 S1 Pong 时间重叠，必须上下并排占槽）',
      'Step 4 / 6 · P35 InitMemRef（53 个变量零复用向上堆叠，L0B 4× / L0C 1.25× / UB 1.43× 冲破红线！）',
      'Step 5 / 6 · P38 MemoryReuse（重力塌缩！时间不重叠的块落入同一地址行，全部回落红线以内）',
      'Step 6 / 6 · P40 物理定址（12 个最终 MemRef 锁定片上 SRAM 精确字节偏移 @0K / @32K / @48.8K）'
    ][Math.min(step, 5)];

    const usToX = (us) => st.plotX + (us / st.totalUs) * st.plotW;
    const addrToY = (lane, addrKiB) => {
      const redLineY = lane.yBottom - lane.budgetPx;
      if (addrKiB <= lane.budgetKiB) {
        return lane.yBottom - (addrKiB / lane.budgetKiB) * lane.budgetPx;
      }
      const overSpan = Math.max(1, lane.maxKiB - lane.budgetKiB);
      const frac = Math.min(1, (addrKiB - lane.budgetKiB) / overSpan);
      return redLineY - frac * (redLineY - lane.yTop - 6);
    };

    // 1. Top Stage Banner & Execution Phase Timeline (Horizontal Compute Graph)
    const bannerSvg = `
      <g class="poi-st-banner">
        <text class="poi-zone-kicker" x="18" y="20">2D MEMORY SPACETIME · ADDRESS (Y) × EXECUTION TIME (X)</text>
        <text class="poi-st-headline" x="18" y="39">${esc(stageHeadline)}</text>
      </g>
    `;

    // DDR Origin Interactive Filter Ribbon (4 DDR Tensors right above the plot)
    const ddrW = Math.floor((st.plotW - 3 * 12) / 4);
    const ddrRibbonSvg = st.ddrOrigins.map((d, i) => {
      const dx = st.plotX + i * (ddrW + 12);
      const hot = isHot(d.objId);
      const dim = isDim(d.objId);
      return `
        <g class="poi-st-ddr ${step === 0 ? 'is-step0' : ''} ${hot ? 'is-hot' : ''} ${dim ? 'is-dimmed' : ''}" data-space="${esc(d.space)}" data-flow-obj="${esc(d.objId)}" transform="translate(${dx}, 50)">
          <rect class="poi-st-ddr-bg" width="${ddrW}" height="38" rx="7"></rect>
          <rect class="poi-st-ddr-bar" x="1" y="1" width="4" height="36" rx="2"></rect>
          <text class="poi-st-ddr-title" x="14" y="16">${esc(d.label)}</text>
          <text class="poi-st-ddr-shape" x="${ddrW - 10}" y="16" text-anchor="end">${esc(d.shape)}</text>
          <text class="poi-st-ddr-note" x="14" y="31">${esc(d.note)}</text>
        </g>
      `;
    }).join('');

    // Horizontal Compute Graph Phases aligned directly to Execution Time X
    const phasesSvg = st.phases.map((ph) => {
      const px = usToX(ph.startUs);
      const pw = Math.max(36, usToX(ph.endUs) - px);
      const hot = isHot(ph.objId);
      const dim = isDim(ph.objId);
      const maxCh = Math.floor((pw - 14) / 6.2);
      const lbl = ph.label.length > maxCh ? `${ph.label.slice(0, Math.max(4, maxCh - 1))}…` : ph.label;
      return `
        <g class="poi-st-phase ${hot ? 'is-hot' : ''} ${dim ? 'is-dimmed' : ''}" data-flow-obj="${esc(ph.objId)}" transform="translate(${px.toFixed(1)}, 94)">
          <rect class="poi-st-phase-bg" width="${pw.toFixed(1)}" height="22" rx="5"></rect>
          <text class="poi-st-phase-txt" x="${(pw / 2).toFixed(1)}" y="14.5" text-anchor="middle">${esc(lbl)}</text>
        </g>
      `;
    }).join('');

    // Vertical Time Gridlines
    const gridSvg = st.ticks.map((tk, idx) => {
      const gx = usToX(tk);
      const anchor = idx === 0 ? 'start' : (idx === st.ticks.length - 1 ? 'end' : 'middle');
      return `
        <line class="poi-st-grid" x1="${gx.toFixed(1)}" y1="120" x2="${gx.toFixed(1)}" y2="834"></line>
        <text class="poi-st-tick" x="${gx.toFixed(1)}" y="848" text-anchor="${anchor}">${tk} μs</text>
      `;
    }).join('');

    // 2. Five Hardware SRAM Lanes with Red Capacity Limit Lines & Overflow Headroom
    const lanesSvg = st.lanes.map((ln) => {
      const redLineY = ln.yBottom - ln.budgetPx;
      const laneH = ln.yBottom - ln.yTop;
      const isOverflow = step === 3 && ln.rawKiB > ln.budgetKiB;
      const usedKiB = step === 0 ? 0 : (step === 3 ? ln.rawKiB : (step >= 4 ? ln.finalKiB : Math.min(ln.budgetKiB, ln.finalKiB)));
      const ratioStr = step === 0
        ? `预算 ${ln.budgetKiB} KiB`
        : (step === 3
          ? `${ln.rawKiB} / ${ln.budgetKiB} KiB ${isOverflow ? `(${(ln.rawKiB / ln.budgetKiB).toFixed(2).replace(/\.00$/, '')}× 超限!)` : ''}`
          : `${ln.finalKiB} / ${ln.budgetKiB} KiB (${Math.round((ln.finalKiB / ln.budgetKiB) * 100)}%)`);
      const countStr = step === 3
        ? `${ln.rawCount} MemRef`
        : (step >= 4 ? `${ln.rawCount}→${ln.finalCount} MemRef` : (step === 0 ? '待切分' : `${ln.finalCount} 组 Tile`));

      const railsSvg = step >= 4 ? (ln.rails || []).map((rl) => {
        const ry = addrToY(ln, rl.addrKiB);
        return `
          <line class="poi-st-rail" x1="${st.plotX}" y1="${ry.toFixed(1)}" x2="${st.plotX + st.plotW}" y2="${ry.toFixed(1)}"></line>
          ${step >= 5 ? `<text class="poi-st-rail-lbl" x="${st.plotX + st.plotW - 8}" y="${(ry - 4).toFixed(1)}" text-anchor="end">${esc(rl.label)}</text>` : ''}
        `;
      }).join('') : '';

      return `
        <g class="poi-st-lane ${isOverflow ? 'is-overflow' : ''}" data-space="${esc(ln.space)}">
          <rect class="poi-st-lane-bg" x="${st.plotX}" y="${ln.yTop}" width="${st.plotW}" height="${laneH}" rx="6"></rect>
          ${isOverflow ? `<rect class="poi-st-over-zone" x="${st.plotX}" y="${ln.yTop}" width="${st.plotW}" height="${Math.max(0, redLineY - ln.yTop)}" rx="6"></rect>` : ''}
          <line class="poi-st-redline ${isOverflow ? 'is-breached' : ''}" x1="${st.plotX}" y1="${redLineY.toFixed(1)}" x2="${st.plotX + st.plotW}" y2="${redLineY.toFixed(1)}"></line>
          <text class="poi-st-redline-lbl ${isOverflow ? 'is-breached' : ''}" x="${st.plotX + 8}" y="${(redLineY - 4).toFixed(1)}">硬件上限 ${ln.budgetKiB} KiB${isOverflow ? ' ⚠ 溢出突破红线!' : ''}</text>
          ${railsSvg}
          <rect class="poi-st-axis-card" x="18" y="${ln.yTop}" width="164" height="${laneH}" rx="6"></rect>
          <rect class="poi-st-axis-bar" x="19" y="${ln.yTop + 1}" width="4" height="${laneH - 2}" rx="2"></rect>
          <text class="poi-st-axis-name" x="32" y="${ln.yTop + 22}">${esc(ln.name)}</text>
          <text class="poi-st-axis-meta ${isOverflow ? 'is-breached' : ''}" x="32" y="${ln.yTop + 39}">${esc(ratioStr)}</text>
          <text class="poi-st-axis-cnt" x="32" y="${ln.yTop + 56}">${esc(countStr)}</text>
          <text class="poi-st-axis-zero" x="174" y="${ln.yBottom - 6}" text-anchor="end">@0K</text>
          <text class="poi-st-axis-zero" x="174" y="${(redLineY + 4).toFixed(1)}" text-anchor="end">${ln.budgetKiB}K</text>
        </g>
      `;
    }).join('');

    // Step 0 Slice Drop Guides (when step === 0, show DDR -> SRAM drop lines)
    let step0GuidesSvg = '';
    if (step === 0) {
      step0GuidesSvg = st.ddrOrigins.map((d, i) => {
        const dx = st.plotX + i * (ddrW + 12) + ddrW / 2;
        const targetLane = laneMap.get(d.targetLanes[0]);
        if (!targetLane) return '';
        const ty = (targetLane.yTop + targetLane.yBottom) / 2;
        return `
          <g class="poi-st-drop-guide" data-space="${esc(d.space)}">
            <line x1="${dx.toFixed(1)}" y1="88" x2="${dx.toFixed(1)}" y2="${ty.toFixed(1)}" marker-end="url(#poiFlowArrow)"></line>
            <rect x="${(dx - 52).toFixed(1)}" y="${(ty - 11).toFixed(1)}" width="104" height="22" rx="11"></rect>
            <text x="${dx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" text-anchor="middle">${esc(d.label.split(' ')[0])} → ${esc(targetLane.id)}</text>
          </g>
        `;
      }).join('');
    }

    // 3. 2D Spacetime Memory Blocks (Width = Lifetime, Height = Size KiB, Y = Address)
    const nextCoords = new Map();
    const visibleBlocks = step === 0 ? [] : st.blocks.filter((b) => step >= b.minStep);
    const blocksSvg = visibleBlocks.map((b) => {
      const ln = laneMap.get(b.lane);
      if (!ln) return '';
      const addrKiB = step === 3 ? b.rawAddrKiB : b.reuseAddrKiB;
      const yBot = addrToY(ln, addrKiB);
      const yTop = addrToY(ln, addrKiB + b.sizeKiB);
      const bh = Math.max(15, yBot - yTop - 2);
      const by = yBot - bh - 1;
      const bx = usToX(b.startUs);
      const bw = Math.max(28, usToX(b.endUs) - bx - 2);
      nextCoords.set(b.id, { x: bx, y: by, w: bw, h: bh });

      const startPos = animate && prevStCoords.has(b.id)
        ? prevStCoords.get(b.id)
        : { x: bx, y: animate ? (by - 14) : by };

      const isOver = step === 3 && (addrKiB + b.sizeKiB) > ln.budgetKiB;
      const hot = isHot(b.objId);
      const dim = isDim(b.objId);
      const maxCh = Math.floor((bw - 10) / 6.3);
      const lbl = maxCh >= 4 ? (b.label.length > maxCh ? `${b.label.slice(0, maxCh - 1)}…` : b.label) : '';
      const dur = (b.endUs - b.startUs).toFixed(1);
      const slotInfo = step >= 4 ? b.memReuse : `${b.memRaw} (${b.sizeKiB} KiB)`;
      const noteInfo = `${b.origin} · ${step === 3 ? '独立占槽(未复用)' : (step >= 4 ? '已复用落位' : '片上 Tile')}`;

      return `
        <g class="poi-st-blk poi-st-blk--${esc(b.kind)} ${isOver ? 'is-over' : ''} ${hot ? 'is-hot' : ''} ${dim ? 'is-dimmed' : ''}" id="stblk-${esc(b.id)}" data-space="${esc(ln.space)}" data-flow-obj="${esc(b.objId)}" data-lt-label="${esc(b.label)}" data-lt-range="${b.startUs.toFixed(1)} → ${b.endUs.toFixed(1)} μs" data-lt-dur="${dur} μs · ${b.sizeKiB} KiB" data-lt-slot="${esc(ln.name)} · ${esc(slotInfo)}" data-lt-note="${esc(noteInfo)}" transform="translate(${startPos.x.toFixed(1)}, ${startPos.y.toFixed(1)})">
          <rect class="poi-st-blk-bg" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4"></rect>
          ${lbl ? `<text class="poi-st-blk-txt" x="6" y="${(bh / 2 + 3.5).toFixed(1)}">${esc(lbl)}</text>` : ''}
        </g>
      `;
    }).join('');

    const worldInner = `${bannerSvg}${ddrRibbonSvg}${phasesSvg}${gridSvg}${lanesSvg}${step0GuidesSvg}<g id="stBlocksLayer">${blocksSvg}</g>`;
    const existingSvg = $('flowSvgRoot');
    const directWrap = target.firstElementChild;
    if (existingSvg && directWrap && directWrap.id === 'flowCanvasWrap' && directWrap.contains(existingSvg) && existingSvg.dataset.ds === ds.id && existingSvg.dataset.mode === 'spacetime') {
      $('flowWorldGroup').innerHTML = worldInner;
    } else {
      target.innerHTML = `
        <div class="poi-flow-canvas-wrap" id="flowCanvasWrap">
          <svg class="poi-flow-svg" id="flowSvgRoot" data-ds="${esc(ds.id)}" data-mode="spacetime" aria-label="2D 内存时空演化画布">
            <defs>
              <marker id="poiFlowArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto" markerUnits="strokeWidth">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="context-stroke"></path>
              </marker>
            </defs>
            <g id="flowWorldGroup" transform="translate(${state.flowCam.x}, ${state.flowCam.y}) scale(${state.flowCam.scale})">
              ${worldInner}
            </g>
          </svg>
          <div class="poi-tile-tooltip" id="flowTileTooltip" hidden></div>
        </div>
      `;
      bindFlowCanvasInteractions();
      applyFlowCamTransform();
    }

    if (animate) {
      animateSpacetimeBlocks(prevStCoords, nextCoords);
    }
    prevStCoords = nextCoords;
    state.prevFlowStep = step;
  }

  function animateSpacetimeBlocks(fromMap, toMap) {
    if (stAnimRaf) cancelAnimationFrame(stAnimRaf);
    const moves = [];
    toMap.forEach((to, id) => {
      const el = document.getElementById(`stblk-${id}`);
      if (!el) return;
      const from = fromMap.get(id) || { x: to.x, y: to.y - 14 };
      if (Math.abs(from.x - to.x) < 0.4 && Math.abs(from.y - to.y) < 0.4) return;
      moves.push({ el, x0: from.x, y0: from.y, x1: to.x, y1: to.y });
    });
    if (!moves.length) return;
    const t0 = performance.now();
    const dur = 520;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      for (const m of moves) {
        const cx = m.x0 + (m.x1 - m.x0) * ease;
        const cy = m.y0 + (m.y1 - m.y0) * ease;
        m.el.setAttribute('transform', `translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`);
      }
      if (p < 1) stAnimRaf = requestAnimationFrame(tick);
    };
    stAnimRaf = requestAnimationFrame(tick);
  }

  function animateTokensFlight(tokens, fromMap, toMap) {
    if (tokenAnimRaf) cancelAnimationFrame(tokenAnimRaf);
    const moves = tokens
      .map((tk) => {
        const el = document.getElementById(`ftk-${tk.id}`);
        const to = toMap.get(tk.id);
        const from = fromMap.get(tk.id) || to;
        if (!el || !to || (Math.abs(from.x - to.x) < 0.5 && Math.abs(from.y - to.y) < 0.5)) return null;
        return { el, x0: from.x, y0: from.y, x1: to.x, y1: to.y };
      })
      .filter(Boolean);

    if (!moves.length) return;
    const t0 = performance.now();
    const dur = 460;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      for (const m of moves) {
        m.el.setAttribute('transform', `translate(${(m.x0 + (m.x1 - m.x0) * ease).toFixed(1)}, ${(m.y0 + (m.y1 - m.y0) * ease).toFixed(1)})`);
      }
      if (p < 1) tokenAnimRaf = requestAnimationFrame(tick);
    };
    tokenAnimRaf = requestAnimationFrame(tick);
  }

  function applyFlowCamTransform() {
    const g = $('flowWorldGroup');
    if (g) {
      g.setAttribute('transform', `translate(${state.flowCam.x.toFixed(1)}, ${state.flowCam.y.toFixed(1)}) scale(${state.flowCam.scale.toFixed(3)})`);
    }
    const prevLod = state.semanticDetailActive;
    if (!prevLod && state.flowCam.scale >= 1.18) {
      state.semanticDetailActive = true;
      state.collapsedNodes.clear();
    } else if (prevLod && state.flowCam.scale <= 1.08) {
      state.semanticDetailActive = false;
    }
    const ro = $('flowZoomReadout');
    if (ro) ro.textContent = `${Math.round(state.flowCam.scale * 100)}%${state.semanticDetailActive ? ' · 全部 53 Tile' : ''}`;
    if (prevLod !== state.semanticDetailActive) {
      if (state.view === 'memory') {
        renderMemoryFlowCanvas(currentDataset());
      } else if (state.view === 'matrix' && state.matrixDetailOpen && state.matrixDetailMode === 'memory') {
        const body = $('matrixDetailBody');
        if (body) renderMemoryFlowCanvas(currentDataset(), { container: body, compact: true });
      }
    }
  }

  function applyFlowHover(objIds) {
    const nextList = Array.isArray(objIds) ? objIds.filter(Boolean) : (objIds ? [objIds] : []);
    const nextKey = nextList.join(',');
    if (state.hoverKey === nextKey) return;
    state.hoverKey = nextKey;
    state.hoverObjectId = nextList[0] || null;
    const focusSet = new Set(nextList.length ? nextList : (state.selectedObjectId ? [state.selectedObjectId] : []));
    const hasFocus = focusSet.size > 0;
    const svg = $('flowSvgRoot');
    if (!svg) return;
    svg.querySelectorAll('[data-flow-obj]').forEach((el) => {
      const list = (el.dataset.dagObjs || '').split(',').filter(Boolean);
      const match = hasFocus && (focusSet.has(el.dataset.flowObj) || list.some((id) => focusSet.has(id)));
      el.classList.toggle('is-hot', match);
      if (el.classList.contains('poi-st-blk') || el.classList.contains('poi-st-ddr') || el.classList.contains('poi-st-phase')) {
        el.classList.toggle('is-dimmed', hasFocus && !match);
      }
    });
    svg.querySelectorAll('[data-link-obj]').forEach((el) => {
      const match = hasFocus && focusSet.has(el.dataset.linkObj);
      el.classList.toggle('is-hot', match);
      el.classList.toggle('is-dimmed', hasFocus && !match);
    });
  }

  function bindFlowCanvasInteractions() {
    const wrap = $('flowCanvasWrap');
    if (!wrap) return;
    let dragging = false;
    let moved = false;
    let sx = 0;
    let sy = 0;

    wrap.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-toggle-expand]')) return;
      dragging = true;
      moved = false;
      sx = e.clientX - state.flowCam.x;
      sy = e.clientY - state.flowCam.y;
      wrap.classList.add('is-dragging');
      hideTileTooltip();
    });

    function clearTilePeers() {
      wrap.querySelectorAll('.poi-tile-blk.is-peer-hot').forEach((el) => el.classList.remove('is-peer-hot'));
    }

    function hideTileTooltip() {
      const tip = $('flowTileTooltip');
      if (tip) tip.hidden = true;
      clearTilePeers();
    }

    function showTileTooltip(blk, clientX, clientY) {
      const tip = $('flowTileTooltip');
      if (!tip) return;
      const mem = blk.dataset.tileMem || '';
      const tile = blk.dataset.tileName || '—';
      const bytes = Number(blk.dataset.tileBytes) || 0;
      const to = blk.dataset.tileTo || '';
      const space = blk.dataset.tileSpace || '';
      const isHost = !to || to === mem || to.includes('pinned');

      tip.innerHTML = `
        <div class="poi-tt-head">
          <span class="poi-tt-mem">${esc(mem)}</span>
          <span class="poi-tt-sz">${esc(fmtKiB(bytes))}</span>
        </div>
        <div class="poi-tt-row"><span>Tile 变量</span><strong>${esc(tile)}</strong></div>
        <div class="poi-tt-row"><span>内存空间</span><strong>${esc(space || '—')}</strong></div>
        <div class="poi-tt-row"><span>复用去向</span><strong>${esc(isHost ? '保留为宿主 MemRef' : `→ ${to}`)}</strong></div>
      `;
      tip.hidden = false;
      const rect = wrap.getBoundingClientRect();
      const tw = tip.offsetWidth || 220;
      const th = tip.offsetHeight || 96;
      let left = clientX - rect.left + 14;
      let top = clientY - rect.top - th - 10;
      if (left + tw > rect.width - 10) left = Math.max(10, clientX - rect.left - tw - 14);
      if (top < 10) top = clientY - rect.top + 16;
      tip.style.left = `${left.toFixed(0)}px`;
      tip.style.top = `${top.toFixed(0)}px`;

      clearTilePeers();
      if (to) {
        const nodeId = blk.dataset.tileNode || '';
        wrap.querySelectorAll(`.poi-tile-blk[data-tile-node="${CSS.escape(nodeId)}"][data-tile-to="${CSS.escape(to)}"]`).forEach((el) => {
          el.classList.add('is-peer-hot');
        });
      }
    }

    function showLifetimeTooltip(bar, clientX, clientY) {
      const tip = $('flowTileTooltip');
      if (!tip) return;
      const isLiveness = !!bar.dataset.ltShape;
      tip.innerHTML = isLiveness ? `
        <div class="poi-tt-head">
          <span class="poi-tt-mem">${esc(bar.dataset.ltLabel || '')}</span>
          <span class="poi-tt-sz">${esc(bar.dataset.ltBadge || '')}</span>
        </div>
        <div class="poi-tt-row"><span>Shape / 类型</span><strong>${esc(bar.dataset.ltShape || '—')}</strong></div>
        <div class="poi-tt-row"><span>内存大小</span><strong>${esc(bar.dataset.ltSize || '—')}</strong></div>
        <div class="poi-tt-row"><span>生命周期</span><strong>${esc(bar.dataset.ltRange || '—')}</strong></div>
        <div class="poi-tt-row"><span>物理 Buffer</span><strong>${esc(bar.dataset.ltSlot || '—')}</strong></div>
        <div class="poi-tt-row"><span>谱系 / 复用</span><strong>${esc(bar.dataset.ltNote || '—')}</strong></div>
      ` : `
        <div class="poi-tt-head">
          <span class="poi-tt-mem">${esc(bar.dataset.ltLabel || '')}</span>
          <span class="poi-tt-sz">${esc(bar.dataset.ltRange || '')}</span>
        </div>
        <div class="poi-tt-row"><span>驻留耗时</span><strong>${esc(bar.dataset.ltDur || '—')}</strong></div>
        <div class="poi-tt-row"><span>物理 Buffer</span><strong>${esc(bar.dataset.ltSlot || '')}</strong></div>
        <div class="poi-tt-row"><span>复用/隔离</span><strong>${esc(bar.dataset.ltNote || '—')}</strong></div>
      `;
      tip.hidden = false;
      const rect = wrap.getBoundingClientRect();
      const tw = tip.offsetWidth || 240;
      const th = tip.offsetHeight || 86;
      let left = clientX - rect.left + 14;
      let top = clientY - rect.top - th - 10;
      if (left + tw > rect.width - 10) left = Math.max(10, clientX - rect.left - tw - 14);
      if (top < 10) top = clientY - rect.top + 16;
      tip.style.left = `${left.toFixed(0)}px`;
      tip.style.top = `${top.toFixed(0)}px`;
    }

    wrap.addEventListener('pointermove', (e) => {
      if (dragging) {
        const nx = e.clientX - sx;
        const ny = e.clientY - sy;
        if (Math.abs(nx - state.flowCam.x) > 3 || Math.abs(ny - state.flowCam.y) > 3) moved = true;
        state.flowCam.x = nx;
        state.flowCam.y = ny;
        applyFlowCamTransform();
        return;
      }
      const blk = e.target.closest('.poi-tile-blk');
      const ltBar = !blk && e.target.closest('.poi-lt-bar, .poi-st-blk');
      if (blk) {
        showTileTooltip(blk, e.clientX, e.clientY);
      } else if (ltBar) {
        clearTilePeers();
        showLifetimeTooltip(ltBar, e.clientX, e.clientY);
      } else {
        hideTileTooltip();
      }
      const svgRoot = $('flowSvgRoot');
      if (svgRoot && svgRoot.dataset.mode === 'liveness') {
        const opEl = e.target.closest('[data-lv-op-row]');
        const pilEl = !opEl && e.target.closest('[data-lv-pillar-id]');
        const nextHv = opEl
          ? { type: 'op', rowIdx: Number(opEl.dataset.lvOpRow) }
          : (pilEl ? { type: 'pillar', pillarId: pilEl.dataset.lvPillarId } : null);
        const prevKey = state.lvHover ? `${state.lvHover.type}:${state.lvHover.rowIdx ?? state.lvHover.pillarId}` : '';
        const nextKey = nextHv ? `${nextHv.type}:${nextHv.rowIdx ?? nextHv.pillarId}` : '';
        if (prevKey !== nextKey) {
          state.lvHover = nextHv;
          applyLivenessHighlight();
        }
        return;
      }
      const hovered = e.target.closest('[data-flow-obj]');
      if (hovered) {
        const multi = (hovered.dataset.dagObjs || '').split(',').filter(Boolean);
        applyFlowHover(multi.length ? multi : [hovered.dataset.flowObj]);
      } else {
        applyFlowHover(null);
      }
    });

    const stop = () => {
      dragging = false;
      wrap.classList.remove('is-dragging');
    };
    wrap.addEventListener('pointerup', stop);
    wrap.addEventListener('pointercancel', stop);
    wrap.addEventListener('pointerleave', () => {
      stop();
      hideTileTooltip();
      state.lvHover = null;
      applyLivenessHighlight();
      applyFlowHover(null);
    });

    wrap.addEventListener('click', (e) => {
      if (moved) return;
      const svgRoot = $('flowSvgRoot');
      if (svgRoot && svgRoot.dataset.mode === 'liveness') {
        const opEl = e.target.closest('[data-lv-op-row]');
        const pilEl = !opEl && e.target.closest('[data-lv-pillar-id]');
        if (opEl) {
          const rIdx = Number(opEl.dataset.lvOpRow);
          const same = state.lvLocked && state.lvLocked.type === 'op' && state.lvLocked.rowIdx === rIdx;
          state.lvLocked = same ? null : { type: 'op', rowIdx: rIdx };
          state.selectedObjectId = same ? null : (opEl.dataset.flowObj || null);
          applyLivenessHighlight();
          syncMatrixRowHighlight();
          renderInspector(currentDataset());
          if (!same) syncComputeRowToPipeline(rIdx);
          return;
        }
        if (pilEl) {
          const pid = pilEl.dataset.lvPillarId;
          const same = state.lvLocked && state.lvLocked.type === 'pillar' && state.lvLocked.pillarId === pid;
          state.lvLocked = same ? null : { type: 'pillar', pillarId: pid };
          state.selectedObjectId = same ? null : (pilEl.dataset.flowObj || null);
          applyLivenessHighlight();
          syncMatrixRowHighlight();
          renderInspector(currentDataset());
          return;
        }
        if (state.lvLocked) {
          state.lvLocked = null;
          state.selectedObjectId = null;
          applyLivenessHighlight();
          syncMatrixRowHighlight();
          renderInspector(currentDataset());
        }
        return;
      }
      const toggleEl = e.target.closest('[data-toggle-expand]');
      if (toggleEl) {
        e.stopPropagation();
        hideTileTooltip();
        const nid = toggleEl.dataset.toggleExpand;
        const ds = currentDataset();
        const currentlyOpen = isNodeExpanded(ds.id, nid);
        if (currentlyOpen) {
          state.expandedNodes.delete(nid);
          if (state.semanticDetailActive) state.collapsedNodes.add(nid);
        } else {
          state.collapsedNodes.delete(nid);
          state.expandedNodes.add(nid);
        }
        renderMemoryFlowCanvas(ds);
        return;
      }
      const node = e.target.closest('[data-flow-obj]');
      if (node) {
        const id = node.dataset.flowObj;
        state.selectedObjectId = state.selectedObjectId === id ? null : id;
        renderAll();
      }
    });

    wrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      hideTileTooltip();
      const rect = wrap.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const prev = state.flowCam.scale;
      const next = Math.min(2.4, Math.max(0.38, prev * (e.deltaY < 0 ? 1.12 : 0.89)));
      state.flowCam.x = mx - ((mx - state.flowCam.x) / prev) * next;
      state.flowCam.y = my - ((my - state.flowCam.y) / prev) * next;
      state.flowCam.scale = next;
      applyFlowCamTransform();
    }, { passive: false });
  }

  // ==================== MATRIX / TOPOLOGY / IR VIEWS ====================

  function renderMatrixView(ds, passObj, { animateTokens = false } = {}) {
    const prevTop = $('matrixTopScroll');
    const savedScrollTop = prevTop ? prevTop.scrollTop : 0;
    const savedScrollLeft = prevTop ? prevTop.scrollLeft : 0;

    const cols = state.hideNoOp ? ds.passes.filter((p) => p.changed) : ds.passes;
    const objs = filteredObjects(ds);
    const groups = [
      { key: 'memory', classes: ['value', 'buffer'], drillHint: '点击单行追血缘 · 点击汇总行看全局水位 → 下方联动内存规划' },
      { key: 'func', classes: ['func'], drillHint: '点击行/格 → 下方联动展开核函数拓扑' }
    ];

    const props = [];
    ds.passes.forEach((p) => [...(p.produced || []), ...(p.invalidated || [])].forEach((pr) => {
      if (!props.includes(pr)) props.push(pr);
    }));
    const activeAt = new Map(cols.map((p) => [p.idx, new Set(resolvePropertiesAtPass(ds, p.idx))]));
    const curSet = new Set(resolvePropertiesAtPass(ds, passObj.idx));
    const collapsed = !!state.matrixContractsCollapsed;
    const detailOpen = !!state.matrixDetailOpen;
    const mode = state.matrixDetailMode || 'memory';
    const selObj = ds.objects.find((o) => o.id === state.selectedObjectId);

    const colHeaders = cols.map((p) => `
      <th class="poi-matrix-col-head ${p.idx === passObj.idx ? 'is-active' : ''}">
        <button type="button" class="poi-col-btn" data-select-pass="${p.idx}" title="P${String(p.idx).padStart(2, '0')} ${esc(p.name)}">
          <span class="poi-col-short">${esc(shortPassName(p.name))}</span>
          <span class="poi-col-idx">${String(p.idx).padStart(2, '0')}</span>
        </button>
      </th>
    `).join('');

    const made = (passObj.produced || []).map((x) => `<span class="poi-pill poi-pill--ok" title="${esc(IR_PROP_META[x]?.desc || x)}">+ ${esc(x)}</span>`).join('');
    const lost = (passObj.invalidated || []).map((x) => `<span class="poi-pill poi-pill--warn" title="${esc(IR_PROP_META[x]?.desc || x)}">− ${esc(x)}</span>`).join('');

    const contractSec = `
      <tr class="poi-matrix-section-row poi-matrix-section-row--ct" data-group="contract">
        <td colspan="${cols.length + 1}">
          <button type="button" class="poi-matrix-sec-btn" data-toggle-matrix-contracts aria-expanded="${!collapsed}">
            <span class="poi-sec-title"><i class="poi-sec-dot"></i>${collapsed ? '▸' : '▾'} 全局 IR 契约 (IRProperty · 生效 ${curSet.size} / ${props.length})</span>
            <span class="poi-matrix-sec-right">
              <span class="poi-ct-pills">${made}${lost}</span>
              <span class="poi-matrix-sec-hint">${collapsed ? '点击展开 13 项契约' : '● 产出 · ✕ 失效 · 绿线生效'}</span>
            </span>
          </button>
        </td>
      </tr>
    `;

    const contractRows = collapsed ? '' : props.map((pr) => {
      const meta = IR_PROP_META[pr] || {};
      const cells = cols.map((p) => {
        const on = activeAt.get(p.idx)?.has(pr);
        const madeHere = (p.produced || []).includes(pr);
        const lostHere = (p.invalidated || []).includes(pr);
        const glyph = lostHere
          ? '<span class="poi-glyph poi-glyph--eliminated" title="invalidated">✕</span>'
          : (madeHere ? '<span class="poi-glyph poi-glyph--created" title="produced">●</span>' : '');
        const tip = `${pr}${meta.zh ? `（${meta.zh}）` : ''} @ P${String(p.idx).padStart(2, '0')}${madeHere ? ' · 产出' : ''}${lostHere ? ' · 失效' : ''}${meta.desc ? `\n${meta.desc}` : ''}`;
        return `
          <td class="poi-matrix-cell ${p.idx === passObj.idx ? 'is-active-col' : ''}">
            <button type="button" class="poi-cell-btn" data-select-pass="${p.idx}" title="${esc(tip)}">
              ${on ? '<span class="poi-lifeline poi-ct-line"></span>' : ''}${glyph}
            </button>
          </td>
        `;
      }).join('');
      return `
        <tr class="poi-matrix-row poi-matrix-row--ct ${curSet.has(pr) ? '' : 'is-off'}" data-group="contract">
          <td class="poi-matrix-row-head">
            <span class="poi-row-btn poi-row-btn--ct" title="${esc(meta.desc || pr)}">
              <span class="poi-row-label">${esc(pr)}</span>
              ${meta.zh ? `<span class="poi-row-zh">${esc(meta.zh)}</span>` : ''}
            </span>
          </td>
          ${cells}
        </tr>
      `;
    }).join('');

    const objectRows = groups.map(({ key, classes, drillHint }) => {
      const items = classes.flatMap((c) => objs.filter((o) => o.cls === c));
      if (!items.length) return '';
      const sec = `
        <tr class="poi-matrix-section-row" data-group="${esc(key)}">
          <td colspan="${cols.length + 1}">
            <span class="poi-matrix-sec-flex">
              <span class="poi-sec-title"><i class="poi-sec-dot"></i>${esc(classShortTitle(key))}</span>
              <span class="poi-matrix-sec-hint">${esc(drillHint)}</span>
            </span>
          </td>
        </tr>
      `;
      const rows = items.map((obj) => {
        const isSel = state.selectedObjectId === obj.id;
        const isSum = obj.cls === 'buffer';
        const label = objLabel(obj);
        const cells = cols.map((p) => {
          const res = resolveObjectAtPass(obj, p.idx);
          const line = res.isAlive ? `<span class="poi-lifeline" data-space="${esc(res.state?.space || '')}"></span>` : '';
          const g = res.exactEvent ? glyphForEvent(res.exactEvent.kind) : null;
          const glyph = g ? `<span class="poi-glyph ${g.cls}">${g.sym}</span>` : '';
          const tip = res.exactEvent?.note || res.exactEvent?.summary || label;
          return `
            <td class="poi-matrix-cell ${p.idx === passObj.idx ? 'is-active-col' : ''}">
              <button type="button" class="poi-cell-btn" data-cell-obj="${esc(obj.id)}" data-cell-pass="${p.idx}" title="${esc(tip)}">${line}${glyph}</button>
            </td>
          `;
        }).join('');
        return `
          <tr class="poi-matrix-row ${isSel ? 'is-selected' : ''} ${isSum ? 'poi-matrix-row--summary' : ''} ${obj.sub ? 'poi-matrix-row--sub' : ''}" data-row-obj="${esc(obj.id)}" data-group="${esc(key)}">
            <td class="poi-matrix-row-head">
              <button type="button" class="poi-row-btn ${obj.sub ? 'poi-row-btn--obj' : ''}" data-select-obj="${esc(obj.id)}" title="${esc(obj.role || label)}">
                <span class="poi-row-text">
                  <span class="poi-row-label">${esc(label)}</span>
                  ${obj.sub ? `<span class="poi-row-zh">${esc(obj.sub)}</span>` : ''}
                </span>
              </button>
            </td>
            ${cells}
          </tr>
        `;
      }).join('');
      return sec + rows;
    }).join('');

    const detailModes = [
      { id: 'memory', label: '内存规划' },
      { id: 'topology', label: '核函数拓扑' },
      { id: 'dataflow', label: '数据通路' },
      { id: 'opmix', label: '算子降级' },
      { id: 'ir', label: 'IR 对照' }
    ];
    const modePills = detailModes.map((dm) => `
      <button type="button" class="poi-mx-mode-btn ${mode === dm.id ? 'is-active' : ''}" data-mx-mode="${dm.id}" aria-pressed="${mode === dm.id}">${esc(dm.label)}</button>
    `).join('');

    const topFlex = detailOpen ? `0 0 ${state.matrixTopPct}%` : '1 1 100%';
    $('stageViewport').innerHTML = `
      <div class="poi-mx-split ${detailOpen ? '' : 'is-detail-collapsed'}" id="matrixSplitRoot">
        <div class="poi-mx-legend" role="note" aria-label="Pass 矩阵图例">
          <span class="poi-mx-lg-item"><span class="poi-glyph poi-glyph--created">●</span>生成 / 契约产出</span>
          <span class="poi-mx-lg-item"><span class="poi-glyph poi-glyph--mutated">◆</span>改写 / 分配 / 定址</span>
          <span class="poi-mx-lg-item"><span class="poi-glyph poi-glyph--cloned">❖</span>拆分 / 复制</span>
          <span class="poi-mx-lg-item"><span class="poi-glyph poi-glyph--reused">◈</span>内存复用</span>
          <span class="poi-mx-lg-item"><span class="poi-glyph poi-glyph--eliminated">✕</span>消除 / 契约失效</span>
          <span class="poi-mx-lg-sep" aria-hidden="true"></span>
          <span class="poi-mx-lg-item"><i class="poi-mx-lg-line is-ct"></i>契约生效区间</span>
          <span class="poi-mx-lg-item"><i class="poi-mx-lg-line is-obj"></i>对象存活区间</span>
        </div>
        <div class="poi-mx-top poi-ct" id="matrixTopScroll" style="flex:${topFlex}">
          <div class="poi-matrix-wrap">
            <table class="poi-matrix-table">
              <thead><tr><th class="poi-matrix-corner">契约 / 对象 \\ Pass</th>${colHeaders}</tr></thead>
              <tbody>${contractSec}${contractRows}${objectRows}</tbody>
            </table>
          </div>
        </div>
        <div class="poi-mx-splitter" id="matrixDetailSplitter" role="separator" aria-orientation="horizontal" aria-label="拖拽调整矩阵与展开视图高度" ${detailOpen ? '' : 'hidden'}>
          <span class="poi-mx-splitter-grip" aria-hidden="true"></span>
        </div>
        <section class="poi-mx-detail" aria-label="矩阵联动展开视图" ${detailOpen ? '' : 'hidden'}>
          <header class="poi-mx-detail-head">
            <div class="poi-mx-detail-ctx">
              <span class="poi-mx-detail-badge">联动展开</span>
              <span class="poi-mx-detail-title" id="mxDetailCtx">${esc(selObj ? objLabel(selObj) : '全局截面')} @ P${String(passObj.idx).padStart(2, '0')} ${esc(shortPassName(passObj.name))}</span>
            </div>
            <div class="poi-mx-modes" role="group" aria-label="展开视图切换">${modePills}</div>
            <div class="poi-mx-detail-actions">
              ${detailOpen && mode === 'memory' ? '<button type="button" class="poi-mx-act-btn" data-mx-fit title="自适应生命柱视口">Fit</button>' : ''}
              <button type="button" class="poi-mx-act-btn" data-mx-popout title="切换到独立全屏页签">独立页签 ↗</button>
              <button type="button" class="poi-mx-act-btn" data-mx-toggle-detail aria-label="关闭联动展开" title="关闭联动展开">关闭 ✕</button>
            </div>
          </header>
          <div class="poi-mx-detail-body ${mode === 'memory' ? 'is-canvas' : ''}" id="matrixDetailBody"></div>
        </section>
      </div>
    `;

    const newTop = $('matrixTopScroll');
    if (newTop) {
      newTop.scrollTop = savedScrollTop;
      newTop.scrollLeft = savedScrollLeft;
    }

    bindMatrixDetailSplitter();

    if (detailOpen) {
      const body = $('matrixDetailBody');
      if (body) {
        if (mode === 'memory') {
          syncFlowStepFromPass(ds);
          renderMemoryFlowCanvas(ds, { animateTokens, container: body, compact: true });
        } else if (mode === 'topology') {
          renderTopologyView(ds, passObj, body);
        } else if (mode === 'dataflow') {
          renderDataPathView(ds, passObj, body);
        } else if (mode === 'opmix') {
          renderOpMixView(ds, passObj, body);
        } else {
          renderIrDiffView(ds, passObj, body);
        }
      }
    }
  }

  function bindMatrixDetailSplitter() {
    const handle = $('matrixDetailSplitter');
    const root = $('matrixSplitRoot');
    const topEl = $('matrixTopScroll');
    if (!handle || !root || !topEl || handle.dataset.bound) return;
    handle.dataset.bound = '1';
    handle.addEventListener('dblclick', () => {
      state.matrixTopPct = 44;
      topEl.style.flex = '0 0 44%';
      if (state.matrixDetailMode === 'memory') {
        const body = $('matrixDetailBody');
        if (body) {
          fitFlowCamera(currentFlowScene(currentDataset()), body, true);
          applyFlowCamTransform();
        }
      }
    });
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const startY = e.clientY;
      const rootH = Math.max(240, root.getBoundingClientRect().height);
      const startPct = state.matrixTopPct;
      handle.classList.add('is-dragging');
      const onMove = (ev) => {
        const nextPct = Math.max(22, Math.min(76, startPct + ((ev.clientY - startY) / rootH) * 100));
        state.matrixTopPct = Math.round(nextPct * 10) / 10;
        topEl.style.flex = `0 0 ${state.matrixTopPct}%`;
      };
      const onUp = () => {
        handle.classList.remove('is-dragging');
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
        if (state.matrixDetailMode === 'memory') {
          const body = $('matrixDetailBody');
          if (body) {
            fitFlowCamera(currentFlowScene(currentDataset()), body, true);
            applyFlowCamTransform();
          }
        }
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
    });
  }

  function renderTopologyView(ds, passObj, container = null) {
    const target = container || $('stageViewport');
    const topo = ds.topology;
    const pIdx = passObj.idx;
    const nodeMap = new Map(topo.nodes.map((n) => [n.id, n]));

    const edgesSvg = topo.edges.map((e) => {
      const a = nodeMap.get(e.from);
      const b = nodeMap.get(e.to);
      if (!a || !b || pIdx < e.minPass) return '';
      const active = pIdx <= e.maxPass;
      const x1 = a.x + a.w;
      const y1 = a.y + a.h / 2;
      const x2 = b.x;
      const y2 = b.y + b.h / 2;
      const d = x2 >= x1
        ? `M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`
        : `M ${a.x + a.w / 2} ${a.y + a.h} L ${b.x + b.w / 2} ${b.y}`;
      return `<path class="poi-topo-edge ${!active ? 'is-ghost' : ''} ${e.dashed ? 'is-dashed' : ''}" d="${d}"></path>`;
    }).join('');

    const nodesSvg = topo.nodes.map((n) => {
      if (pIdx < n.minPass) return '';
      const alive = pIdx <= n.maxPass;
      const kind = n.kindFn ? n.kindFn(pIdx) : n.kind;
      const level = n.levelFn ? n.levelFn(pIdx) : n.level;
      return `
        <g class="poi-topo-node ${state.selectedObjectId === n.objId ? 'is-selected' : ''} ${!alive ? 'is-ghost' : ''}" transform="translate(${n.x}, ${n.y})" data-select-obj="${esc(n.objId)}">
          <rect class="poi-node-bg" width="${n.w}" height="${n.h}" rx="10"></rect>
          <text class="poi-topo-title" x="14" y="26">${esc(n.title)}</text>
          <text class="poi-topo-sub" x="14" y="48">${esc(kind)} · ${esc(level)}</text>
        </g>
      `;
    }).join('');

    const { x, y, scale } = state.topoTransform;
    target.innerHTML = `
      <div class="poi-topo-stage" id="topoStage">
        <svg class="poi-topo-svg" viewBox="0 0 1220 360">
          <g id="topoTransformGroup" transform="translate(${x}, ${y}) scale(${scale})">${edgesSvg}${nodesSvg}</g>
        </svg>
      </div>
    `;
  }

  function renderIrDiffView(ds, passObj, container = null) {
    const target = container || $('stageViewport');
    const pIdx = passObj.idx;
    const selObj = ds.objects.find((o) => o.id === state.selectedObjectId);
    const beforeLines = [];
    const afterLines = [];

    if (selObj) {
      const res = resolveObjectAtPass(selObj, pIdx);
      const ev = res.exactEvent || res.state || selObj.events[0];
      beforeLines.push(`# ${objLabel(selObj)} (改写前)\n${ev.irBefore}`);
      afterLines.push(`# ${objLabel(selObj)} @ P${String(ev.pass).padStart(2, '0')}\n${ev.irAfter}`);
    } else {
      const touched = ds.objects
        .map((o) => ({ obj: o, ev: o.events.find((e) => e.pass === pIdx) }))
        .filter((x) => x.ev);
      if (touched.length) {
        touched.forEach(({ obj, ev }) => {
          beforeLines.push(`# ${objLabel(obj)}\n${ev.irBefore}\n`);
          afterLines.push(`# ${objLabel(obj)}\n${ev.irAfter}\n`);
        });
      } else {
        beforeLines.push(`# P${String(pIdx).padStart(2, '0')} ${passObj.name} 无结构改写`);
        afterLines.push('# 与上一快照保持一致');
      }
    }

    target.innerHTML = `
      <div class="poi-ir-view">
        <section class="poi-ir-col">
          <header class="poi-ir-col-head"><span>Before</span><span>P${String(Math.max(0, pIdx - 1)).padStart(2, '0')}</span></header>
          <pre class="poi-ir-pre">${esc(beforeLines.join('\n'))}</pre>
        </section>
        <section class="poi-ir-col">
          <header class="poi-ir-col-head"><span>After</span><span>P${String(pIdx).padStart(2, '0')} ${esc(passObj.name)}</span></header>
          <pre class="poi-ir-pre">${esc(afterLines.join('\n'))}</pre>
        </section>
      </div>
    `;
  }

  // ==================== OP MIX / DATA PATH / CONTRACT VIEWS ====================
  // 数据来源：pass-metrics.js（由真实 passes_dump 统计）与 data.js 中的 Pass 契约标注。

  const OP_CATS = [
    { id: 'load', label: '搬入 GM→片上', color: '#60a5fa', ops: ['load', 'gather_row'] },
    { id: 'move', label: '片上搬移/视图', color: '#a78bfa', ops: ['move', 'extract', 'slice', 'reshape', 'transpose_view'] },
    { id: 'cube', label: 'Cube 矩阵', color: '#f59e0b', ops: ['matmul', 'matmul_acc'] },
    { id: 'vector', label: 'Vector 计算', color: '#34d399', ops: ['exp', 'muls', 'cast', 'row_max', 'row_sum', 'row_expand_sub', 'col_expand_add', 'full'] },
    { id: 'pipe', label: '跨核管道/同步', color: '#fd5644', ops: ['tpush_to_aiv', 'tpush_to_aic', 'tpop_from_aic', 'tpop_from_aiv', 'tfree_to_aic', 'tfree_to_aiv', 'aic_initialize_pipe', 'aiv_initialize_pipe', 'reserve_buffer', 'import_peer_buffer'] },
    { id: 'store', label: '搬出 →GM', color: '#22d3ee', ops: ['store', 'assemble', 'write'] },
    { id: 'alloc', label: '存储分配', color: '#d4d4d8', ops: ['alloc', 'create', 'create_l1'] },
    { id: 'scalar', label: '标量/索引', color: '#71717a', ops: ['read', 'get_block_idx', 'get_subblock_idx'] }
  ];
  const OP_CAT_OF = (() => {
    const m = new Map();
    OP_CATS.forEach((c) => c.ops.forEach((o) => m.set(o, c.id)));
    return (op) => m.get(String(op).split('.').pop()) || 'scalar';
  })();
  const FUNC_LABEL = { mixed: 'qk_pv (Mixed)', aic: 'qk_pv_aic', aiv: 'qk_pv_aiv' };
  const METRIC_VIEWS = new Set(['opmix', 'dataflow']);
  const PASS_FILTER_VIEWS = new Set(['matrix', 'opmix', 'dataflow']);

  function currentMetrics(ds) {
    const all = window.PASS_OP_METRICS || {};
    return all[ds.id] || null;
  }

  function snapAt(ds, idx) {
    const m = currentMetrics(ds);
    return m ? m.snapshots.find((s) => s.idx === idx) || null : null;
  }

  function prevSnap(ds, idx) {
    const m = currentMetrics(ds);
    if (!m) return null;
    let best = null;
    for (const s of m.snapshots) if (s.idx < idx) best = s;
    return best;
  }

  function snapSignature(s) {
    return s ? JSON.stringify(s.funcs) : '';
  }

  function sumOps(fn, pred) {
    if (!fn) return 0;
    let n = 0;
    for (const [op, c] of Object.entries(fn.ops)) if (!pred || pred(op)) n += c;
    return n;
  }

  function opCount(fn, ...names) {
    if (!fn) return 0;
    let n = 0;
    for (const [op, c] of Object.entries(fn.ops)) if (names.includes(op.split('.').pop())) n += c;
    return n;
  }

  function catTotals(snap) {
    const t = Object.fromEntries(OP_CATS.map((c) => [c.id, 0]));
    if (!snap) return t;
    Object.values(snap.funcs).forEach((fn) => {
      for (const [op, c] of Object.entries(fn.ops)) t[OP_CAT_OF(op)] += c;
    });
    return t;
  }

  function snapLines(snap) {
    return snap ? Object.values(snap.funcs).reduce((a, f) => a + f.lines, 0) : 0;
  }

  function snapOpsDelta(cur, prev) {
    const rows = [];
    const keys = new Set();
    const funcs = new Set([...Object.keys(cur?.funcs || {}), ...Object.keys(prev?.funcs || {})]);
    funcs.forEach((fk) => {
      Object.keys(cur?.funcs?.[fk]?.ops || {}).forEach((op) => keys.add(`${fk}|${op}`));
      Object.keys(prev?.funcs?.[fk]?.ops || {}).forEach((op) => keys.add(`${fk}|${op}`));
    });
    keys.forEach((k) => {
      const [fk, op] = k.split('|');
      const a = prev?.funcs?.[fk]?.ops?.[op] || 0;
      const b = cur?.funcs?.[fk]?.ops?.[op] || 0;
      if (a !== b) rows.push({ fk, op, a, b, d: b - a });
    });
    return rows.sort((x, y) => Math.abs(y.d) - Math.abs(x.d) || x.op.localeCompare(y.op));
  }

  function metricPassList(ds) {
    const m = currentMetrics(ds);
    if (!m) return ds.passes;
    let prevSig = '';
    return m.snapshots.map((s) => {
      const sig = snapSignature(s);
      const curated = ds.passes.find((p) => p.idx === s.idx);
      const changed = sig !== prevSig || !!curated?.changed;
      prevSig = sig;
      return { idx: s.idx, name: curated?.name || s.name, changed, statChanged: changed && sig !== '' };
    });
  }

  function passListForView(ds) {
    return METRIC_VIEWS.has(state.view) ? metricPassList(ds) : ds.passes;
  }

  function syntheticPassObj(ds, snap) {
    const prev = prevSnap(ds, snap.idx);
    const delta = snapOpsDelta(snap, prev);
    const l0 = snapLines(prev);
    const l1 = snapLines(snap);
    const top = delta.slice(0, 3).map((r) => `${FUNC_LABEL[r.fk] || r.fk} ${r.op} ${r.d > 0 ? '+' : ''}${r.d}`).join('，');
    const summary = delta.length || l0 !== l1
      ? `未在精选 Pass 列表中；dump 统计显示 qk_pv 族函数 IR ${l0} → ${l1} 行${top ? `，主要变化：${top}` : ''}。`
      : '未在精选 Pass 列表中；qk_pv 族函数的行数与算子统计与上一快照一致。';
    return { idx: snap.idx, name: snap.name, phase: '', changed: delta.length > 0 || l0 !== l1, cat: 'stat', produced: [], invalidated: [], summary };
  }

  function legendHtml() {
    return OP_CATS.map((c) => `<span class="poi-om-legend-item"><i style="background:${c.color}"></i>${esc(c.label)}</span>`).join('');
  }

  function renderOpMixView(ds, passObj, container = null) {
    const target = container || $('stageViewport');
    const m = currentMetrics(ds);
    if (!m) {
      target.innerHTML = '<div class="poi-om-empty">当前目标没有逐 Pass 的算子统计数据。</div>';
      return;
    }
    const list = metricPassList(ds).filter((p) => !state.hideNoOp || p.changed);
    const snaps = list.map((p) => ({ p, s: snapAt(ds, p.idx) }));
    const maxOps = Math.max(1, ...snaps.map(({ s }) => Object.values(catTotals(s)).reduce((a, b) => a + b, 0)));
    const maxLines = Math.max(1, ...snaps.map(({ s }) => snapLines(s)));
    const cur = snapAt(ds, passObj.idx);
    const prev = prevSnap(ds, passObj.idx);

    const cols = snaps.map(({ p, s }) => {
      const t = catTotals(s);
      const total = Object.values(t).reduce((a, b) => a + b, 0);
      const segs = OP_CATS.map((c) => t[c.id]
        ? `<span class="poi-om-seg" style="flex:${t[c.id]} 1 0;background:${c.color}" title="${esc(c.label)} ${t[c.id]}"></span>`
        : '').join('');
      const split = s?.funcs?.aic ? 'is-split' : '';
      return `
        <button type="button" class="poi-om-col ${p.idx === passObj.idx ? 'is-active' : ''} ${split}" data-select-pass="${p.idx}"
          title="P${String(p.idx).padStart(2, '0')} ${esc(p.name)} · ${total} 个算子调用 · IR ${snapLines(s)} 行">
          <span class="poi-om-total">${total}</span>
          <span class="poi-om-stack" style="height:${((total / maxOps) * 100).toFixed(1)}%">${segs}</span>
          <span class="poi-om-x">${String(p.idx).padStart(2, '0')}</span>
        </button>`;
    }).join('');

    const n = Math.max(1, snaps.length);
    const pts = snaps.map(({ s }, i) => `${(((i + 0.5) / n) * 100).toFixed(2)},${(100 - (snapLines(s) / maxLines) * 92).toFixed(2)}`).join(' ');

    const delta = snapOpsDelta(cur, prev);
    const deltaRows = delta.slice(0, 12).map((r) => {
      const cat = OP_CATS.find((c) => c.id === OP_CAT_OF(r.op));
      return `
        <tr>
          <td><i class="poi-om-dot" style="background:${cat.color}"></i>${esc(r.op)}</td>
          <td class="poi-om-fn">${esc(FUNC_LABEL[r.fk] || r.fk)}</td>
          <td class="poi-om-num">${r.a} → ${r.b}</td>
          <td class="poi-om-num ${r.d > 0 ? 'is-up' : 'is-down'}">${r.d > 0 ? '+' : ''}${r.d}</td>
        </tr>`;
    }).join('');
    const prevFns = Object.keys(prev?.funcs || {}).join('+');
    const curFns = Object.keys(cur?.funcs || {}).join('+');
    const structNote = prev && prevFns !== curFns
      ? `<p class="poi-om-note">函数结构变化：${esc(prevFns.split('+').map((k) => FUNC_LABEL[k] || k).join(' + '))} → ${esc(curFns.split('+').map((k) => FUNC_LABEL[k] || k).join(' + '))}</p>`
      : '';

    const coreRows = Object.entries(cur?.funcs || {}).map(([fk, fn]) => {
      const total = sumOps(fn);
      const segs = OP_CATS.map((c) => {
        const v = sumOps(fn, (op) => OP_CAT_OF(op) === c.id);
        return v ? `<span class="poi-om-seg" style="flex:${v} 1 0;background:${c.color}" title="${esc(c.label)} ${v}"></span>` : '';
      }).join('');
      return `
        <div class="poi-om-core">
          <div class="poi-om-core-head"><span>${esc(FUNC_LABEL[fk] || fk)}</span><span>${fn.lines} 行 · ${fn.tiles} Tile · ${total} 调用</span></div>
          <div class="poi-om-core-bar">${segs}</div>
        </div>`;
    }).join('');

    target.innerHTML = `
      <div class="poi-om">
        <div class="poi-om-head">
          <div class="poi-om-legend">${legendHtml()}<span class="poi-om-legend-item"><i class="is-line"></i>IR 行数</span></div>
          <span class="poi-om-src" title="${esc(m.source)}">qk_pv 族函数 · ${m.snapshots.length} 个 dump 快照统计</span>
        </div>
        <div class="poi-om-chart">
          <div class="poi-om-cols" style="--om-cols:${n}">
            ${cols}
            <svg class="poi-om-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"></polyline></svg>
          </div>
        </div>
        <div class="poi-om-bottom">
          <section class="poi-om-card">
            <header class="poi-om-card-head"><span>本 Pass 算子增量</span><span>P${String(prev?.idx ?? 0).padStart(2, '0')} → P${String(passObj.idx).padStart(2, '0')}</span></header>
            ${structNote}
            ${delta.length ? `<table class="poi-om-table"><tbody>${deltaRows}</tbody></table>${delta.length > 12 ? `<p class="poi-om-note">另有 ${delta.length - 12} 项变化</p>` : ''}` : `<p class="poi-om-note">算子调用统计无变化（IR 行数 ${snapLines(prev)} → ${snapLines(cur)}）。</p>`}
          </section>
          <section class="poi-om-card">
            <header class="poi-om-card-head"><span>按核分布</span><span>IR ${snapLines(cur)} 行</span></header>
            ${coreRows || '<p class="poi-om-note">无 qk_pv 函数体。</p>'}
          </section>
        </div>
      </div>
    `;
  }

  function dataPathModel(snap) {
    const f = snap?.funcs || {};
    if (f.aic || f.aiv) {
      const aic = f.aic;
      const aiv = f.aiv;
      return {
        stage: 'split',
        edges: {
          gm_mat: { n: opCount(aic, 'load', 'gather_row'), label: `load ×${opCount(aic, 'load')} · gather ×${opCount(aic, 'gather_row')}`, note: 'Q 32K · KV 128K' },
          mat_l0: { n: opCount(aic, 'extract', 'move'), label: `extract ×${opCount(aic, 'extract', 'move')}` },
          l0_acc: { n: opCount(aic, 'matmul', 'matmul_acc'), label: `matmul_acc ×${opCount(aic, 'matmul', 'matmul_acc')}` },
          acc_vec: { n: opCount(aic, 'tpush_to_aiv'), label: `tpush ×${opCount(aic, 'tpush_to_aiv')} / tpop ×${opCount(aiv, 'tpop_from_aic')}`, note: 'C2V · qk_raw FP32 16K', pipe: true },
          vec_mat: { n: opCount(aiv, 'tpush_to_aic'), label: `tpush ×${opCount(aiv, 'tpush_to_aic')} / tpop ×${opCount(aic, 'tpop_from_aiv')}`, note: 'V2C · exp_bf16 8K', pipe: true },
          gm_vec: { n: opCount(aiv, 'load'), label: `load ×${opCount(aiv, 'load')}`, note: 'qk_bias_row 512B' },
          vec_gm: { n: opCount(aiv, 'store'), label: `store ×${opCount(aiv, 'store')}`, note: 'sparse_blk_mi / li' },
          acc_gm: { n: opCount(aic, 'store'), label: `store ×${opCount(aic, 'store')}`, note: 'sparse_blk_oi' }
        }
      };
    }
    const mx = f.mixed;
    if (!mx) return { stage: 'none', edges: {} };
    if (snap.idx < 19 || !mx.tiles) {
      return { stage: mx.tiles ? 'tile' : 'tensor', edges: {} };
    }
    const loads = opCount(mx, 'load');
    const moves = opCount(mx, 'move');
    return {
      stage: 'space',
      edges: {
        gm_mat: { n: opCount(mx, 'gather_row') + Math.max(0, loads - 1), label: `load ×${Math.max(0, loads - 1)} · gather ×${opCount(mx, 'gather_row')}` },
        mat_l0: { n: opCount(mx, 'extract'), label: `extract ×${opCount(mx, 'extract')}` },
        l0_acc: { n: opCount(mx, 'matmul', 'matmul_acc'), label: `matmul_acc ×${opCount(mx, 'matmul', 'matmul_acc')}` },
        acc_vec: { n: moves >= 1 ? 1 : 0, label: 'tile.move ×1', note: 'qk_raw → Vec（同函数内）', pending: true },
        vec_mat: { n: moves >= 2 ? 1 : 0, label: 'tile.move ×1', note: 'qk_exp_bf16 → Mat（同函数内）', pending: true },
        gm_vec: { n: Math.min(loads, 1), label: `load ×${Math.min(loads, 1)}` },
        vec_gm: { n: opCount(mx, 'store'), label: `store ×${opCount(mx, 'store')}`, note: '未拆核：AIC/AIV 合计' },
        acc_gm: { n: 0, label: '' }
      }
    };
  }

  const DP_ACTOR_IDS = ['qk0', 'smx0', 'pv0', 'qk1', 'smx1', 'pv1'];
  const DP_SLOT_IDS = ['c2v0', 'v2c0', 'c2v1', 'v2c1'];
  const DP_STALL_IDS = ['st_aiv0', 'st_aic0', 'st_aiv1', 'st_aic1', 'st_aiv2'];

  function computeDpStageModel(snap, pipe, filter) {
    const idx = snap.idx;
    const f = snap.funcs || {};
    const split = !!(f.aic || f.aiv);
    let stage = 'tensor';
    if (!split) {
      stage = idx >= 19 ? 'space' : (idx >= 11 ? 'tile' : 'tensor');
    } else if (idx < 25) {
      stage = 'serial';
    } else if (idx < 28) {
      stage = 'split_aiv';
    } else if (idx < 30) {
      stage = 'skew';
    } else if (idx < 36) {
      stage = 'unroll';
    } else {
      stage = 'addr';
    }

    const meta = {
      tensor: {
        badge: 'Tensor 级 · 单核串行',
        badgeCls: '',
        delta: '基准态：qk_hb ∈ range(2)（64H / 32 = 2 拍）驱动同一组 #0 (H0–31) / #1 (H32–63) 顺序执行',
        foot: '外层 24 核分片，内层 qk_hb ∈ range(2) 对应 64 个 Head 按 32 分块形成的 2 次迭代，尚未切分片上 Tile。'
      },
      tile: {
        badge: 'Tile 切分 · Q[32,512] / KV[128,512]',
        badgeCls: '',
        delta: 'Δ P11 块化：同一组 #0 / #1 保持串行，算子下沉为 Q [32,512]、qk_raw [32,128] 等片上 Tile',
        foot: '#0 / #1 排程顺序不变，计算对象由 Tensor 切分为固定尺寸 Tile（网格纹标识），待 P19 推导片上空间。'
      },
      space: {
        badge: '存储空间推导 · tile.move',
        badgeCls: '',
        delta: 'Δ P19 定空间：Cube 块上浮至 L0C/L1、Vector 块下沉至 UB，跨空间出现 tile.move (16K / 8K)',
        foot: '仍为单函数串行，但 QK/PV 归属 Cube (L0C/L1)、Softmax 归属 UB，跨空间以 tile.move 衔接，待 P23 拆核。'
      },
      serial: {
        badge: '拆核建管 · 串行互等空泡',
        badgeCls: 'poi-pill--warn',
        delta: 'Δ P23 拆核：#0 / #1 纵移分离至 AIC / AIV 双轨，按 slot_num=2 × 16K 建槽并暴露等待空泡',
        foot: 'Cube 与 Vector 拆为独立核函数，tile.move 下沉为 C2V (16K) / V2C (8K) 管道；尚未斜切，仅用 Slot 0 存在等待空泡。'
      },
      split_aiv: {
        badge: 'AIV×2 双子块 · dual_aiv_dispatch',
        badgeCls: 'poi-pill--warn',
        delta: 'Δ P25 裂变：时间位置不变，dual_aiv_dispatch=True 将 Smx #0 / #1 拆为 sub0 / sub1 两路',
        foot: '#0 / #1 排程位置不变，仅 AIV 按 subblock_idx∈{0,1} 拆出双路（sub1 置 valid_shape=[0,0]），AIV 静态同步点变为 ×2。'
      },
      skew: {
        badge: '跨核斜切 · skew=1 重叠',
        badgeCls: 'poi-pill--ok',
        delta: 'Δ P28 斜切：qk_hb=0 的 QK 提至 Prologue，range(1,2) 将 #1 左移填平空泡并启用 S1 (Pong)',
        foot: '对 qk_hb∈range(2) 执行 skew=1 软件流水，QK #1 与 Smx #0 并行、Smx #1 与 PV #0 并行，总跨度由 6 拍缩至 4 拍 (-33%)。'
      },
      unroll: {
        badge: '内层 K 维展开 · stage=1 (2×)',
        badgeCls: 'poi-pill--ok',
        delta: 'Δ P30 展开：#0 / #1 跨核拓扑不变，AIC 内部 K 维 pl.pipeline 2× 展开（matmul_acc 4→8）',
        foot: '外层 qk_hb 仍为 #0/#1 两拍，QK (0..512 step 256) 与 PV (0..128 step 64) 内部 L0 流水展开 2×（块内 K0|K1 切片）。'
      },
      addr: {
        badge: '定址完成 · 物理槽位落盘',
        badgeCls: 'poi-pill--ok',
        delta: 'Δ P36 定址：跨核流水与内层展开不变，C2V / V2C 双槽绑定片上偏移（+0K / +16K）',
        foot: '跨核流水形态完全固定，C2V / V2C 各自 32 KiB 槽位缓冲（S0 +0K / S1 +16K）完成静态地址分配。'
      }
    }[stage];

    const dpSim = state.dpSim || { headTileM: 32, slotNum: 2, skew: null, dualAiv: null, kUnroll: null };
    const headTileM = dpSim.headTileM || 32;
    const headsTotal = (pipe && pipe.headsTotal) || 64;
    const loopIters = Math.max(1, Math.round(headsTotal / headTileM));
    const slotNum = dpSim.slotNum || 2;
    const c2vKiB = Math.round(16 * (headTileM / 32));
    const v2cKiB = Math.round(8 * (headTileM / 32));
    const pipeBufKiB = Math.round(c2vKiB * slotNum);

    const c2vDim = split && filter === 'v2c';
    const v2cDim = split && filter === 'c2v';
    const baseSkew = stage === 'skew' || stage === 'unroll' || stage === 'addr';
    const baseUnroll = stage === 'unroll' || stage === 'addr';
    const baseSubAiv = stage === 'split_aiv' || baseSkew;

    const wantSkew = dpSim.skew === null ? baseSkew : !!dpSim.skew;
    const wantUnroll = dpSim.kUnroll === null ? baseUnroll : !!dpSim.kUnroll;
    const wantSubAiv = dpSim.dualAiv === null ? baseSubAiv : !!dpSim.dualAiv;

    const dpFault = state.dpFault || null;
    const isDeadlock = split && dpFault === 'v2c_deadlock';
    const slotBlocked = split && wantSkew && slotNum < 2 && loopIters >= 2;
    const isSkewed = split && wantSkew && slotNum >= 2 && loopIters >= 2;
    const isUnrolled = split && wantUnroll;
    const isAddr = stage === 'addr';
    const isTiled = stage !== 'tensor';
    const isSubAiv = split && wantSubAiv;
    const hasIter1 = loopIters >= 2;

    // Beat X positions: Beat 0..5 (stride 144, block width 132)
    const B = [162, 306, 450, 594, 738, 882];
    const W = 132;
    const yCube = !split ? (stage === 'space' ? 80 : 112) : 49;
    const yVec = !split ? (stage === 'space' ? 148 : 112) : 179;

    const xQk0 = B[0];
    const xSmx0 = B[1];
    const xPv0 = B[2];
    const xQk1 = isSkewed ? B[1] : B[3];
    const xSmx1 = isSkewed ? B[2] : B[4];
    const xPv1 = isSkewed ? B[3] : B[5];

    const h0End = headTileM - 1;
    const h1End = Math.min(headsTotal - 1, headTileM * 2 - 1);
    const tag0 = isSkewed ? `#0 · H0–${h0End}` : '#0';
    const tag1 = isSkewed ? `#1 · H${headTileM}–${h1End}` : '#1';
    const subQk = stage === 'tensor' ? 'Tensor' : (stage === 'tile' ? `Q[${headTileM},512]` : (stage === 'space' ? 'L0C / L1' : (isUnrolled ? 'K×2 (512)' : 'AIC Cube')));
    const subPv = stage === 'tensor' ? 'Tensor' : (stage === 'tile' ? `O[${headTileM},512]` : (stage === 'space' ? 'L0C / L1' : (isUnrolled ? 'K×2 (128)' : 'AIC Cube')));
    const subVec = stage === 'tensor' ? 'Tensor' : (stage === 'tile' ? `S[${headTileM},128]` : (stage === 'space' ? 'UB · Vec' : (isSubAiv ? 'sub0 + sub1' : 'AIV Vec')));

    const blocks = {
      qk0:  { x: xQk0,  y: yCube, w: W, h: 38, role: 'aic', iter: 0, title: 'QK Matmul', sub: subQk,  tag: tag0, tiled: isTiled, splitSub: false, kUnroll: isUnrolled, warn: false, opacity: 1, tip: `qk_hb=0 (Heads 0..${h0End}) · QK Matmul（Q[${headTileM},512] × KVᵀ → qk_raw[${headTileM},128]）` },
      smx0: { x: xSmx0, y: yVec,  w: W, h: 38, role: 'aiv', iter: 0, title: 'Softmax',   sub: subVec, tag: tag0, tiled: isTiled, splitSub: isSubAiv, kUnroll: false, warn: stage === 'split_aiv', opacity: 1, tip: `qk_hb=0 (Heads 0..${h0End}) · Bias + Online Softmax` },
      pv0:  { x: xPv0,  y: yCube, w: W, h: 38, role: 'aic', iter: 0, title: 'PV Matmul', sub: subPv,  tag: tag0, tiled: isTiled, splitSub: false, kUnroll: isUnrolled, warn: false, opacity: 1, tip: `qk_hb=0 (Heads 0..${h0End}) · PV Matmul（exp[${headTileM},128] × KV → oi[${headTileM},512]）` },
      qk1:  { x: xQk1,  y: yCube, w: W, h: 38, role: 'aic', iter: 1, title: 'QK Matmul', sub: subQk,  tag: tag1, tiled: isTiled, splitSub: false, kUnroll: isUnrolled, warn: slotBlocked, opacity: hasIter1 ? 1 : 0, tip: `qk_hb=1 (Heads ${headTileM}..${h1End}) · QK Matmul` },
      smx1: { x: xSmx1, y: yVec,  w: W, h: 38, role: 'aiv', iter: 1, title: 'Softmax',   sub: subVec, tag: tag1, tiled: isTiled, splitSub: isSubAiv, kUnroll: false, warn: stage === 'split_aiv' || slotBlocked, opacity: hasIter1 ? 1 : 0, tip: `qk_hb=1 (Heads ${headTileM}..${h1End}) · Bias + Online Softmax` },
      pv1:  { x: xPv1,  y: yCube, w: W, h: 38, role: 'aic', iter: 1, title: 'PV Matmul', sub: subPv,  tag: tag1, tiled: isTiled, splitSub: false, kUnroll: isUnrolled, warn: slotBlocked, opacity: hasIter1 ? 1 : 0, tip: `qk_hb=1 (Heads ${headTileM}..${h1End}) · PV Matmul` }
    };

    // 4 persistent data handoff tokens (same intermediate tensors qk_raw & exp across passes)
    const slotW = isSkewed ? 110 : 114;
    const c2v0Lbl = !split ? 'move · qk_raw #0' : (isAddr ? `S0 +0K · #0 (${c2vKiB}K)` : `S0 · #0 (${c2vKiB}K)`);
    const v2c0Lbl = !split ? 'move · exp #0'    : (isDeadlock ? 'S0 未释放 · 漏 tfree' : (isAddr ? `S0 +0K · #0 (${v2cKiB}K)` : `S0 · #0 (${v2cKiB}K)`));
    const c2v1Lbl = !split ? 'move · qk_raw #1' : (isAddr && isSkewed ? `S1 +${c2vKiB}K · #1 (${c2vKiB}K)` : (isSkewed ? 'S1 Pong · #1' : (slotBlocked ? 'S0 阻塞 · #1' : 'S0 复用 · #1')));
    const v2c1Lbl = !split ? 'move · exp #1'    : (isDeadlock ? 'DEADLOCK · 等 S0' : (isAddr && isSkewed ? `S1 +${v2cKiB}K · #1 (${v2cKiB}K)` : (isSkewed ? 'S1 Pong · #1' : (slotBlocked ? 'S0 阻塞 · #1' : 'S0 复用 · #1'))));

    const slotMode = !split ? (stage === 'space' ? 'move' : 'hidden') : 'slot';
    const slots = {
      c2v0: { x: xQk0 + 96,  y: split ? 106 : 122, w: slotW, ch: 'c2v', mode: slotMode, label: c2v0Lbl, dim: c2vDim, warn: false, opacity: slotMode === 'hidden' ? 0 : 1, tip: `qk_hb=0 中间结果 qk_raw [${headTileM},128] FP32 (${c2vKiB} KiB)` },
      v2c0: { x: xSmx0 + 96, y: split ? 140 : 122, w: slotW, ch: 'v2c', mode: slotMode, label: v2c0Lbl, dim: v2cDim, warn: isDeadlock, opacity: slotMode === 'hidden' ? 0 : 1, tip: isDeadlock ? '故障点：AIC 消费完 V2C S0 后遗漏 tfree_to_aiv，槽位永久占用' : `qk_hb=0 中间结果 exp [${headTileM},128] BF16 (${v2cKiB} KiB)` },
      c2v1: { x: xQk1 + 96,  y: split ? 106 : 122, w: slotW, ch: 'c2v', mode: slotMode, label: c2v1Lbl, dim: c2vDim, warn: slotBlocked, opacity: (slotMode === 'hidden' || !hasIter1) ? 0 : 1, tip: `qk_hb=1 中间结果 qk_raw [${headTileM},128] FP32 (${c2vKiB} KiB)` },
      v2c1: { x: xSmx1 + 96, y: split ? 140 : 122, w: slotW, ch: 'v2c', mode: slotMode, label: v2c1Lbl, dim: v2cDim, warn: slotBlocked || isDeadlock, opacity: (slotMode === 'hidden' || !hasIter1) ? 0 : 1, tip: isDeadlock ? '死锁阻塞：AIV 无法回收槽位，挂死在 tpush_to_aic' : `qk_hb=1 中间结果 exp [${headTileM},128] BF16 (${v2cKiB} KiB)` }
    };

    // 5 persistent stall bubbles (appear in P23/P25 or when slot_num=1 blocks skew)
    const showAllStalls = split && !isSkewed;
    const stalls = {
      st_aiv0: { x: B[0], y: 179, w: W,           label: isSkewed ? '预热等待' : 'WAIT C2V', opacity: split ? 1 : 0 },
      st_aic0: { x: B[1], y: 49,  w: W,           label: slotBlocked ? 'WAIT S0' : 'WAIT V2C', opacity: showAllStalls ? 1 : 0 },
      st_aiv1: { x: B[2], y: 179, w: hasIter1 ? W * 2 + 12 : W, label: hasIter1 ? 'WAIT C2V（空泡）' : 'WAIT C2V', opacity: showAllStalls ? 1 : 0 },
      st_aic1: { x: B[4], y: 49,  w: W,           label: slotBlocked ? 'WAIT S0' : 'WAIT V2C', opacity: (showAllStalls && hasIter1) ? 1 : 0 },
      st_aiv2: { x: B[5], y: 179, w: W,           label: 'WAIT C2V', opacity: (showAllStalls && hasIter1) ? 1 : 0 }
    };

    // Span ruler comparing total beats
    const totalBeats = !hasIter1 ? 3 : (isSkewed ? loopIters + 2 : loopIters * 3);
    const spanX2 = !hasIter1 ? (xPv0 + W) : (xPv1 + W);
    const spanLabel = !hasIter1
      ? `qk_hb ∈ range(1)（64H / 64 = 1 拍）：仅 1 拍无法跨迭代重叠`
      : (isSkewed
        ? `qk_hb ∈ range(${loopIters}) 展示前 2 拍：4 拍（较串行 6 拍压缩 -33%${loopIters > 2 ? ` · 全程 ${totalBeats} 拍` : ''}）`
        : (slotBlocked
          ? `slot_num=1 单槽阻塞斜切：退回 6 拍串行（需 slot_num ≥ 2）`
          : `qk_hb ∈ range(${loopIters}) 展示前 2 拍：6 拍（串行无重叠${loopIters > 2 ? ` · 全程 ${totalBeats} 拍` : ''}）`));
    const span = {
      x1: B[0],
      x2: spanX2,
      label: spanLabel,
      compressed: isSkewed
    };

    // Phase backdrops
    const phases = !hasIter1
      ? [{ x: 152, w: 438, label: `qk_hb = 0 (Heads 0..63) · 单拍执行`, steady: false }]
      : (!split
        ? [
            { x: 152, w: 438, label: `qk_hb = 0 (Heads 0..${h0End}) · 单函数串行`, steady: false },
            { x: 598, w: 426, label: `qk_hb = 1 (Heads ${headTileM}..${h1End}) · 单函数串行`, steady: false }
          ]
        : (isSkewed
          ? [
              { x: 152, w: 150, label: 'Prologue (hb=0)', steady: false },
              { x: 306, w: 284, label: `Steady · pl.range(1, ${loopIters}) 跨核重叠`, steady: true },
              { x: 594, w: 148, label: `Epilogue (hb=${loopIters - 1})`, steady: false }
            ]
          : [
              { x: 152, w: 438, label: `qk_hb = 0 (Heads 0..${h0End}) · 串行锁步`, steady: false },
              { x: 598, w: 426, label: `qk_hb = 1 (Heads ${headTileM}..${h1End}) · ${slotBlocked ? '单槽反压阻塞' : '单槽复用'}`, steady: false }
            ]));

    // Handshake / dependency links (rebuilt cleanly per stage to match exact anchor points)
    const linkSvg = (x1, y1, x2, y2, ch, lbl, dim) => {
      const isLong = Math.abs(y2 - y1) > 30;
      const anchor = isLong ? 'start' : 'end';
      const lx = isLong ? x2 + 5 : Math.min(x1, x2) - 4;
      const ly = isLong ? (y2 > y1 ? y2 - 6 : y2 + 10) : (y1 + y2) / 2 + 3;
      const cls = `poi-ld-link is-${ch} ${dim ? 'is-dim' : ''}`;
      const marker = ch === 'c2v' ? 'ldArrowC2v' : (ch === 'v2c' ? 'ldArrowV2c' : 'ldArrowMuted');
      return `
        <g class="${cls}">
          <path class="poi-ld-arrow is-${ch}" d="M ${x1} ${y1} L ${x2} ${y2}" marker-end="url(#${marker})"></path>
          ${lbl ? `<text class="poi-ld-ltag" x="${lx}" y="${ly}" text-anchor="${anchor}">${esc(lbl)}</text>` : ''}
        </g>`;
    };

    let linksHtml = '';
    if (!split) {
      const tag = stage === 'space' ? '' : 'SSA';
      const arrowH = (ax1, ay, ax2) => `
        <g class="poi-ld-link is-muted">
          <path class="poi-ld-arrow is-muted" d="M ${ax1} ${ay} L ${ax2} ${ay}" marker-end="url(#ldArrowMuted)"></path>
          ${tag ? `<text class="poi-ld-note" x="${(ax1 + ax2) / 2}" y="${ay - 6}" text-anchor="middle">${tag}</text>` : ''}
        </g>`;
      if (stage === 'space') {
        linksHtml = [
          linkSvg(xQk0 + 114, yCube + 38, xQk0 + 114, 122, 'muted', '', false),
          linkSvg(xSmx0 + 18, 142, xSmx0 + 18, yVec, 'muted', '', false),
          linkSvg(xSmx0 + 114, yVec, xSmx0 + 114, 142, 'muted', '', false),
          linkSvg(xPv0 + 18, 122, xPv0 + 18, yCube + 38, 'muted', '', false),
          ...(hasIter1 ? [
            linkSvg(xQk1 + 114, yCube + 38, xQk1 + 114, 122, 'muted', '', false),
            linkSvg(xSmx1 + 18, 142, xSmx1 + 18, yVec, 'muted', '', false),
            linkSvg(xSmx1 + 114, yVec, xSmx1 + 114, 142, 'muted', '', false),
            linkSvg(xPv1 + 18, 122, xPv1 + 18, yCube + 38, 'muted', '', false)
          ] : [])
        ].join('');
      } else {
        const cy = 131;
        linksHtml = [
          arrowH(xQk0 + W, cy, xSmx0 - 2),
          arrowH(xSmx0 + W, cy, xPv0 - 2),
          ...(hasIter1 ? [
            arrowH(xPv0 + W, cy, xQk1 - 2),
            arrowH(xQk1 + W, cy, xSmx1 - 2),
            arrowH(xSmx1 + W, cy, xPv1 - 2)
          ] : [])
        ].join('');
      }
    } else {
      const c2v1PopX = isSkewed ? xSmx1 + 10 : xSmx1 + 22;
      const v2c0PopX = isSkewed ? xPv0 + 44 : xPv0 + 22;
      linksHtml = [
        linkSvg(xQk0 + 114, 87, xQk0 + 114, 106, 'c2v', 'push', c2vDim),
        linkSvg(xSmx0 + 18, 126, xSmx0 + 18, 179, 'c2v', 'pop', c2vDim),
        linkSvg(xSmx0 + 114, 179, xSmx0 + 114, 160, 'v2c', 'push', v2cDim),
        linkSvg(v2c0PopX, 140, v2c0PopX, 87, 'v2c', 'pop', v2cDim),
        ...(hasIter1 ? [
          linkSvg(xQk1 + 114, 87, xQk1 + 114, 106, 'c2v', 'push', c2vDim),
          linkSvg(c2v1PopX, 126, c2v1PopX, 179, 'c2v', 'pop', c2vDim),
          linkSvg(xSmx1 + 114, 179, xSmx1 + 114, 160, 'v2c', 'push', v2cDim),
          linkSvg(xPv1 + 22, 140, xPv1 + 22, 87, 'v2c', 'pop', v2cDim)
        ] : [])
      ].join('');
    }

    const derived = {
      headTileM, headsTotal, loopIters, slotNum, c2vKiB, v2cKiB, pipeBufKiB,
      wantSkew, wantSubAiv, wantUnroll, isSkewed, slotBlocked, isDeadlock, totalBeats
    };

    const effectiveMeta = isDeadlock
      ? {
          badge: '故障模拟 · V2C 漏 tfree 死锁',
          badgeCls: 'poi-pill--warn',
          delta: '⚠ 故障定位：右侧 V2C 显示 free=1 (< push 2)，AIC 消费 S0 后漏调 tfree_to_aiv 导致槽位无法回收',
          foot: '定位路径：先在右侧「同步配对」发现 V2C 不配平 → 点击聚焦 V2C 通道 → 锁定 S0 未释放与后续死锁阻塞点。'
        }
      : (slotBlocked
        ? {
            badge: '故障模拟 · 单槽反压阻塞斜切',
            badgeCls: 'poi-pill--warn',
            delta: '⚠ 故障定位：已开启 P28 斜切但 Pipe Slots=1，#1 被迫退回串行（WAIT S0），将左侧 Pipe Slots 调回 2 即可恢复重叠',
            foot: '定位路径：泳道中 #1 未左移且亮出 WAIT S0 空泡 → 对照左侧 Pipe Slots=1 标红 → 调回 2 观察即时压缩 -33%。'
          }
        : meta);

    return { stage, split, meta: effectiveMeta, c2vDim, v2cDim, blocks, slots, stalls, span, phases, linksHtml, derived };
  }

  function buildPersistentLadderSvg() {
    const actorsHtml = DP_ACTOR_IDS.map((id) => `
      <g class="poi-ld-actor" data-dp-actor="${id}">
        <title></title>
        <rect class="poi-ld-blk" width="132" height="38" rx="6"></rect>
        <g class="poi-ld-tilegrid" aria-hidden="true">
          <line x1="33" y1="3" x2="33" y2="35"></line>
          <line x1="66" y1="3" x2="66" y2="35"></line>
          <line x1="99" y1="3" x2="99" y2="35"></line>
          <line x1="3" y1="19" x2="129" y2="19"></line>
        </g>
        <g class="poi-ld-kunroll" aria-hidden="true">
          <line class="poi-ld-kdiv" x1="66" y1="19" x2="66" y2="36"></line>
          <text class="poi-ld-klbl" x="34" y="34" text-anchor="middle">K0</text>
          <text class="poi-ld-klbl" x="98" y="34" text-anchor="middle">K1</text>
        </g>
        <g class="poi-ld-subsplit" aria-hidden="true">
          <rect class="poi-ld-subbar" x="2" y="2" width="128" height="16" rx="4"></rect>
          <rect class="poi-ld-subbar" x="2" y="20" width="128" height="16" rx="4"></rect>
          <text class="poi-ld-sublbl" x="124" y="13" text-anchor="end">sub0</text>
          <text class="poi-ld-sublbl" x="124" y="31" text-anchor="end">sub1</text>
        </g>
        <rect class="poi-ld-iter-pill" x="6" y="5" width="44" height="13" rx="6.5"></rect>
        <text class="poi-ld-iter-txt" x="28" y="14" text-anchor="middle">#0</text>
        <text class="poi-ld-btitle" x="66" y="29" text-anchor="middle"></text>
        <text class="poi-ld-bsub" x="124" y="14" text-anchor="end"></text>
      </g>`).join('');

    const slotsHtml = DP_SLOT_IDS.map((id) => `
      <g class="poi-ld-actor poi-ld-slot-actor" data-dp-slot="${id}">
        <title></title>
        <rect class="poi-ld-slot" width="114" height="20" rx="4"></rect>
        <text class="poi-ld-stxt" x="57" y="13.5" text-anchor="middle"></text>
      </g>`).join('');

    const stallsHtml = DP_STALL_IDS.map((id) => `
      <g class="poi-ld-actor poi-ld-stall-actor" data-dp-stall="${id}">
        <rect class="poi-ld-blk is-stall" width="132" height="38" rx="5"></rect>
        <text class="poi-ld-btxt is-muted" x="66" y="23" text-anchor="middle"></text>
      </g>`).join('');

    return `
      <svg class="poi-dp-lsvg" viewBox="0 0 1120 264" preserveAspectRatio="xMidYMid meet" role="img" aria-label="AIC 与 AIV 跨核流水对象演化图">
        <defs>
          <marker id="ldArrowC2v" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#fd5644"></path></marker>
          <marker id="ldArrowV2c" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#38bdf8"></path></marker>
          <marker id="ldArrowMuted" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#71717a"></path></marker>
        </defs>
        <g data-dp-phases></g>
        <g data-dp-tracks>
          <rect class="poi-ld-track poi-ld-mixed-band" data-dp-track="mixed" x="150" y="72" width="952" height="122" rx="10"></rect>
          <rect class="poi-ld-track" data-dp-track="aic" x="150" y="44" width="952" height="48" rx="6"></rect>
          <rect class="poi-ld-track is-slot" data-dp-track="c2v" x="150" y="102" width="952" height="28" rx="5"></rect>
          <rect class="poi-ld-track is-slot" data-dp-track="v2c" x="150" y="136" width="952" height="28" rx="5"></rect>
          <rect class="poi-ld-track" data-dp-track="aiv" x="150" y="174" width="952" height="48" rx="6"></rect>
        </g>
        <g data-dp-rail-labels>
          <g class="poi-ld-rail-grp" data-dp-rail="mixed">
            <text class="poi-ld-tname" x="16" y="128">qk_pv (Mixed)</text>
            <text class="poi-ld-tsub" x="16" y="144">单一函数内顺序执行</text>
          </g>
          <g class="poi-ld-rail-grp" data-dp-rail="split">
            <text class="poi-ld-tname" x="16" y="65">AIC · Cube</text>
            <text class="poi-ld-tsub" x="16" y="80">qk_pv_aic</text>
            <text class="poi-ld-tname is-c2v" data-dp-rail-c2v x="16" y="120">C2V 槽位 · 2×16K</text>
            <text class="poi-ld-tname is-v2c" data-dp-rail-v2c x="16" y="154">V2C 槽位 · 2×16K</text>
            <text class="poi-ld-tname" x="16" y="195">AIV · Vector</text>
            <text class="poi-ld-tsub" data-dp-rail-aivsub x="16" y="210">qk_pv_aiv</text>
          </g>
        </g>
        <g data-dp-stalls>${stallsHtml}</g>
        <g data-dp-links></g>
        <g data-dp-slots>${slotsHtml}</g>
        <g data-dp-actors>${actorsHtml}</g>
        <g data-dp-span class="poi-ld-span">
          <line class="poi-ld-span-line" data-dp-span-line x1="162" y1="242" x2="1014" y2="242"></line>
          <line class="poi-ld-span-tick" data-dp-span-l x1="162" y1="237" x2="162" y2="247"></line>
          <line class="poi-ld-span-tick" data-dp-span-r x1="1014" y1="237" x2="1014" y2="247"></line>
          <text class="poi-ld-span-txt" data-dp-span-txt x="588" y="257" text-anchor="middle"></text>
        </g>
      </svg>
    `;
  }

  function patchPersistentLadder(shell, snap, pipe, filter) {
    const sm = computeDpStageModel(snap, pipe, filter);
    const badgeEl = shell.querySelector('[data-dp-badge]');
    if (badgeEl) {
      badgeEl.textContent = sm.meta.badge;
      badgeEl.className = `poi-pill ${sm.meta.badgeCls}`.trim();
    }
    const deltaEl = shell.querySelector('[data-dp-delta]');
    if (deltaEl) {
      deltaEl.textContent = sm.meta.delta;
      deltaEl.classList.toggle('is-ok', sm.meta.badgeCls === 'poi-pill--ok');
      deltaEl.classList.toggle('is-warn', sm.meta.badgeCls === 'poi-pill--warn');
    }
    const footEl = shell.querySelector('[data-dp-foot-note]');
    if (footEl) footEl.textContent = sm.meta.foot;

    // Patch left editorial Parameters rail (same UI pattern as 内存规划 #kernelParamsRail)
    const railEl = shell.querySelector('[data-dp-params-rail]');
    if (railEl && sm.derived) {
      const d = sm.derived;
      const mIdx = [16, 32, 64].indexOf(d.headTileM);
      const lockSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
      const verdictCls = (d.slotBlocked || d.isDeadlock) ? 'is-over' : (d.isSkewed ? 'is-ok' : '');
      const verdictTxt = d.isDeadlock
        ? '死锁告警：V2C 漏 tfree_to_aiv，槽位无法回收'
        : (d.slotBlocked
          ? '单槽反压：slot_num=1 阻塞斜切，需 ≥ 2'
          : (d.loopIters === 1
            ? '单拍模式：64H/64=1 拍，无跨迭代重叠'
            : (d.isSkewed
              ? `基线稳态：${d.headsTotal}H/${d.headTileM} → ${d.loopIters} 拍 · 斜切 -33%`
              : `串行态：${d.headsTotal}H/${d.headTileM} → ${d.loopIters} 拍 · 含等待空泡`)));

      railEl.innerHTML = `
        <div class="poi-params-head">
          <span class="poi-params-title">Parameters</span>
          <button type="button" class="poi-params-reset" data-dp-sim-reset title="恢复 IR 默认基线">Reset</button>
        </div>

        <div class="poi-fader-block">
          <div class="poi-fader-label">Head Tile (M)</div>
          <div class="poi-fader-val">${d.headTileM}</div>
          <div class="poi-fader-row">
            <button type="button" class="poi-fader-step" data-dp-sim-step="headTileM" data-dir="-1" aria-label="减小 Head Tile M">−</button>
            <input type="range" class="poi-fader-input" data-dp-sim-range="headTileM" min="0" max="2" step="1" value="${mIdx === -1 ? 1 : mIdx}" aria-label="Head Tile M (16/32/64)">
            <button type="button" class="poi-fader-step" data-dp-sim-step="headTileM" data-dir="1" aria-label="增大 Head Tile M">+</button>
          </div>
        </div>

        <div class="poi-fader-block">
          <div class="poi-fader-label">Pipe Slots</div>
          <div class="poi-fader-val ${d.slotBlocked ? 'is-over' : ''}">${d.slotNum}</div>
          <div class="poi-fader-row">
            <button type="button" class="poi-fader-step" data-dp-sim-step="slotNum" data-dir="-1" aria-label="减小 Pipe Slots">−</button>
            <input type="range" class="poi-fader-input" data-dp-sim-range="slotNum" min="1" max="3" step="1" value="${d.slotNum}" aria-label="Pipe Slots 槽位数">
            <button type="button" class="poi-fader-step" data-dp-sim-step="slotNum" data-dir="1" aria-label="增大 Pipe Slots">+</button>
          </div>
        </div>

        <div class="poi-toggle-list">
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">Skew (P28)</span>
            <button type="button" class="poi-switch" role="switch" data-dp-sim-toggle="skew" aria-checked="${d.wantSkew}" aria-label="切换跨核斜切">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">Dual AIV (P25)</span>
            <button type="button" class="poi-switch" role="switch" data-dp-sim-toggle="dualAiv" aria-checked="${d.wantSubAiv}" aria-label="切换双路 AIV 分发">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
          <div class="poi-param-switch-row">
            <span class="poi-fader-label">K-Unroll 2×</span>
            <button type="button" class="poi-switch" role="switch" data-dp-sim-toggle="kUnroll" aria-checked="${d.wantUnroll}" aria-label="切换内层 K 维 2× 展开">
              <span class="poi-switch-thumb"></span>
            </button>
          </div>
        </div>

        <div class="poi-derived-grid">
          <div class="poi-derived-cell" title="qk_hb ∈ pl.range(${d.loopIters}) = ${d.headsTotal} Heads / ${d.headTileM}">
            <span class="poi-derived-label">qk_hb Iters</span>
            <span class="poi-derived-val">${lockSvg}${d.loopIters}</span>
          </div>
          <div class="poi-derived-cell ${d.slotBlocked ? 'is-over' : ''}" title="每向槽位缓冲 = ${d.c2vKiB} KiB × ${d.slotNum}">
            <span class="poi-derived-label">Pipe Buf</span>
            <span class="poi-derived-val">${lockSvg}${d.pipeBufKiB}K</span>
          </div>
          <div class="poi-derived-cell" title="C2V [${d.headTileM},128] FP32 / V2C [${d.headTileM},128] BF16">
            <span class="poi-derived-label">C2V / V2C</span>
            <span class="poi-derived-val">${lockSvg}${d.c2vKiB}/${d.v2cKiB}K</span>
          </div>
          <div class="poi-derived-cell ${d.isSkewed ? 'is-ok' : (d.slotBlocked ? 'is-over' : '')}" title="总执行跨度（拍）">
            <span class="poi-derived-label">Span</span>
            <span class="poi-derived-val">${lockSvg}${d.totalBeats} 拍</span>
          </div>
        </div>

        <p class="poi-sim-verdict ${verdictCls}">${esc(verdictTxt)}</p>
      `;
    }

    const fgroup = shell.querySelector('[data-dp-fgroup]');
    if (fgroup) {
      fgroup.hidden = !sm.split;
      fgroup.querySelectorAll('[data-dp-pipe]').forEach((btn) => {
        const active = btn.dataset.dpPipe === filter;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }
    const jumpBtn = shell.querySelector('[data-dp-jump-split]');
    if (jumpBtn) jumpBtn.hidden = sm.split;

    // Tracks & Rail labels
    const tMixed = shell.querySelector('[data-dp-track="mixed"]');
    const tAic = shell.querySelector('[data-dp-track="aic"]');
    const tC2v = shell.querySelector('[data-dp-track="c2v"]');
    const tV2c = shell.querySelector('[data-dp-track="v2c"]');
    const tAiv = shell.querySelector('[data-dp-track="aiv"]');
    if (tMixed) tMixed.style.opacity = sm.split ? '0' : '1';
    [tAic, tAiv].forEach((el) => { if (el) el.style.opacity = sm.split ? '1' : '0'; });
    if (tC2v) {
      tC2v.style.opacity = sm.split ? (sm.c2vDim ? '0.2' : '1') : '0';
    }
    if (tV2c) {
      tV2c.style.opacity = sm.split ? (sm.v2cDim ? '0.2' : '1') : '0';
    }
    const rMixed = shell.querySelector('[data-dp-rail="mixed"]');
    const rSplit = shell.querySelector('[data-dp-rail="split"]');
    if (rMixed) rMixed.style.opacity = sm.split ? '0' : '1';
    if (rSplit) rSplit.style.opacity = sm.split ? '1' : '0';
    const rC2v = shell.querySelector('[data-dp-rail-c2v]');
    const rV2c = shell.querySelector('[data-dp-rail-v2c]');
    const rAivSub = shell.querySelector('[data-dp-rail-aivsub]');
    if (rC2v) rC2v.classList.toggle('is-dim', sm.c2vDim);
    if (rV2c) rV2c.classList.toggle('is-dim', sm.v2cDim);
    if (rAivSub) rAivSub.textContent = (sm.stage === 'split_aiv' || sm.stage === 'skew' || sm.stage === 'unroll' || sm.stage === 'addr') ? 'qk_pv_aiv (×2 sub)' : 'qk_pv_aiv';

    // Phase backdrops
    const phasesG = shell.querySelector('[data-dp-phases]');
    if (phasesG) {
      phasesG.innerHTML = sm.phases.map((p) => `
        <rect class="poi-ld-phase ${p.steady ? 'is-steady' : ''}" x="${p.x}" y="14" width="${p.w}" height="214" rx="8"></rect>
        <text class="poi-ld-phlbl" x="${p.x + 10}" y="30">${esc(p.label)}</text>
      `).join('');
    }

    // Persistent 6 compute blocks (smoothly glide via CSS transform!)
    DP_ACTOR_IDS.forEach((id) => {
      const b = sm.blocks[id];
      const g = shell.querySelector(`[data-dp-actor="${id}"]`);
      if (!g || !b) return;
      g.style.transform = `translate(${b.x}px, ${b.y}px)`;
      g.style.opacity = b.opacity == null ? '1' : String(b.opacity);
      g.classList.toggle('is-tiled', b.tiled);
      g.classList.toggle('is-subsplit', b.splitSub);
      g.classList.toggle('is-kunroll', !!b.kUnroll);
      const rect = g.querySelector('.poi-ld-blk');
      if (rect) {
        rect.setAttribute('class', `poi-ld-blk is-${b.role} ${b.warn ? 'is-warn-ring' : ''}`);
      }
      const pill = g.querySelector('.poi-ld-iter-pill');
      const pillTxt = g.querySelector('.poi-ld-iter-txt');
      if (pill && pillTxt) {
        const pw = b.tag.length > 4 ? 60 : 28;
        pill.setAttribute('width', String(pw));
        pill.setAttribute('class', `poi-ld-iter-pill is-iter-${b.iter}`);
        pillTxt.setAttribute('x', String(6 + pw / 2));
        pillTxt.textContent = b.tag;
      }
      const titleEl = g.querySelector('.poi-ld-btitle');
      if (titleEl) {
        titleEl.textContent = b.title;
        titleEl.setAttribute('x', b.splitSub ? '56' : '66');
        titleEl.setAttribute('y', b.kUnroll ? '26' : '29');
      }
      const subEl = g.querySelector('.poi-ld-bsub');
      if (subEl) subEl.textContent = b.sub;
      const tipEl = g.querySelector('title');
      if (tipEl) tipEl.textContent = b.tip;
    });

    // Persistent 4 data handoff slot tokens
    DP_SLOT_IDS.forEach((id) => {
      const s = sm.slots[id];
      const g = shell.querySelector(`[data-dp-slot="${id}"]`);
      if (!g || !s) return;
      g.style.transform = `translate(${s.x}px, ${s.y}px)`;
      g.style.opacity = s.opacity === 0 ? '0' : (s.dim ? '0.18' : '1');
      const rect = g.querySelector('.poi-ld-slot');
      const txt = g.querySelector('.poi-ld-stxt');
      if (rect) {
        rect.setAttribute('width', String(s.w));
        rect.setAttribute('class', `poi-ld-slot ${s.mode === 'move' ? 'is-move' : `is-${s.ch}`} ${s.warn ? 'is-slot-warn' : ''}`);
      }
      if (txt) {
        txt.setAttribute('x', String(s.w / 2));
        txt.textContent = s.label;
      }
      const tipEl = g.querySelector('title');
      if (tipEl) tipEl.textContent = s.tip;
    });

    // Persistent 5 stall bubbles
    DP_STALL_IDS.forEach((id) => {
      const st = sm.stalls[id];
      const g = shell.querySelector(`[data-dp-stall="${id}"]`);
      if (!g || !st) return;
      g.style.transform = `translate(${st.x}px, ${st.y}px)`;
      g.style.opacity = String(st.opacity);
      const rect = g.querySelector('.poi-ld-blk');
      const txt = g.querySelector('.poi-ld-btxt');
      if (rect) rect.setAttribute('width', String(st.w));
      if (txt) {
        txt.setAttribute('x', String(st.w / 2));
        txt.textContent = st.label;
      }
    });

    // Links layer
    const linksG = shell.querySelector('[data-dp-links]');
    if (linksG) linksG.innerHTML = sm.linksHtml;

    // Live total execution span ruler
    const spanLine = shell.querySelector('[data-dp-span-line]');
    const spanL = shell.querySelector('[data-dp-span-l]');
    const spanR = shell.querySelector('[data-dp-span-r]');
    const spanTxt = shell.querySelector('[data-dp-span-txt]');
    const spanG = shell.querySelector('[data-dp-span]');
    if (spanLine && spanL && spanR && spanTxt && spanG) {
      spanG.classList.toggle('is-compressed', sm.span.compressed);
      spanLine.setAttribute('x1', String(sm.span.x1));
      spanLine.setAttribute('x2', String(sm.span.x2));
      spanL.setAttribute('x1', String(sm.span.x1));
      spanL.setAttribute('x2', String(sm.span.x1));
      spanR.setAttribute('x1', String(sm.span.x2));
      spanR.setAttribute('x2', String(sm.span.x2));
      spanTxt.setAttribute('x', String((sm.span.x1 + sm.span.x2) / 2));
      spanTxt.textContent = sm.span.label;
    }
    return sm;
  }

  function renderDataPathView(ds, passObj, container = null) {
    const target = container || $('stageViewport');
    const m = currentMetrics(ds);
    const snap = snapAt(ds, passObj.idx) || prevSnap(ds, passObj.idx + 1);
    if (!m || !snap) {
      target.innerHTML = '<div class="poi-om-empty">当前目标没有数据通路统计。</div>';
      return;
    }
    const model = dataPathModel(snap);
    const split = model.stage === 'split';
    const known = split || model.stage === 'space';
    const E = model.edges;
    const pipeFilter = state.dpPipeFilter || 'all';

    // Mount persistent shell once per container so SVG actors animate smoothly across passes
    let shell = target.firstElementChild?.classList.contains('poi-dp-shell') ? target.firstElementChild : null;
    if (!shell) {
      const filterPills = [
        { id: 'all', label: '全部通道' },
        { id: 'c2v', label: 'C2V (Acc→Vec)' },
        { id: 'v2c', label: 'V2C (Vec→Mat)' }
      ].map((p) => `
        <button type="button" class="poi-dp-fbtn" data-dp-pipe="${p.id}" aria-pressed="false">${esc(p.label)}</button>
      `).join('');

      target.innerHTML = `
        <div class="poi-dp-shell">
          <div class="poi-dp-workspace">
            <aside class="poi-dp-params-rail" data-dp-params-rail aria-label="数据通路关键参数"></aside>
            <div class="poi-dp-main-col">
              <section class="poi-dp-ladder poi-dp-primary">
                <header class="poi-dp-ladder-head">
                  <div class="poi-dp-ladder-title">
                    <span>AIC ↔ AIV 跨核流水对象演化（追踪同一组迭代 #0 / #1）</span>
                    <span class="poi-pill" data-dp-badge></span>
                  </div>
                  <div class="poi-dp-head-ctrl">
                    <button type="button" class="poi-dp-ms" data-dp-jump-split data-select-pass="23" hidden>跳至 P23 拆核建管 →</button>
                    <div class="poi-dp-fgroup" data-dp-fgroup role="group" aria-label="高亮跨核通道">${filterPills}</div>
                  </div>
                </header>
                <div class="poi-dp-delta-bar" data-dp-delta></div>
                <div class="poi-dp-lsvg-wrap">${buildPersistentLadderSvg()}</div>
                <footer class="poi-dp-ladder-foot">
                  <div class="poi-dp-llegend">
                    <span class="poi-dp-ll-item"><i class="is-iter0"></i>#0 (qk_hb=0)</span>
                    <span class="poi-dp-ll-item"><i class="is-iter1"></i>#1 (qk_hb=1)</span>
                    <span class="poi-dp-ll-item"><i class="is-aic"></i>AIC Cube</span>
                    <span class="poi-dp-ll-item"><i class="is-aiv"></i>AIV Vector</span>
                    <span class="poi-dp-ll-item"><i class="is-c2v"></i>C2V 槽位</span>
                    <span class="poi-dp-ll-item"><i class="is-v2c"></i>V2C 槽位</span>
                    <span class="poi-dp-ll-item"><i class="is-stall"></i>同步空泡</span>
                  </div>
                </footer>
              </section>
            </div>
            <aside class="poi-dp-aux-col" data-dp-aux aria-label="物理通路与管道辅助观测"></aside>
          </div>
          <div class="poi-dp-timeline-host is-bottom" data-dp-timeline></div>
        </div>
      `;
      shell = target.firstElementChild;
    }

    // 1. Patch persistent animated SVG stage in-place & obtain authoritative per-pass description
    const sm = patchPersistentLadder(shell, snap, m.pipe, pipeFilter);
    const stageText = model.stage === 'none' ? '该快照不包含 qk_pv 函数。' : (sm?.meta?.foot || '');

    // 2. Patch right auxiliary column (compact physical topology + sync pairs + pipe params)
    const miniN = {
      gm: { x: 10, y: 34, w: 50, h: 162, title: 'GM', sub: 'DDR' },
      mat: { x: 96, y: 54, w: 66, h: 42, title: 'L1 · Mat', sub: '160K' },
      left: { x: 196, y: 30, w: 56, h: 32, title: 'L0A', sub: '16K' },
      right: { x: 196, y: 78, w: 56, h: 32, title: 'L0B', sub: '64K' },
      acc: { x: 288, y: 54, w: 78, h: 42, title: 'L0C · Acc', sub: '64K' },
      vec: { x: 190, y: 160, w: 106, h: 38, title: 'UB · Vec', sub: '48.8K' }
    };
    const miniEdges = [
      { key: 'gm_mat', d: 'M 60 75 L 94 75' },
      { key: 'mat_l0', d: 'M 162 67 C 178 67, 178 46, 194 46' },
      { key: 'mat_l0', d: 'M 162 83 C 178 83, 178 94, 194 94' },
      { key: 'l0_acc', d: 'M 252 46 C 268 46, 268 67, 286 67' },
      { key: 'l0_acc', d: 'M 252 94 C 268 94, 268 83, 286 83' },
      { key: 'acc_vec', d: 'M 327 96 C 327 140, 316 179, 298 179', lx: 334, ly: 146, anchor: 'start', short: `C2V ×${E.acc_vec?.n || 0}` },
      { key: 'vec_mat', d: 'M 188 175 C 142 175, 129 138, 129 98', lx: 138, ly: 126, anchor: 'start', short: `V2C ×${E.vec_mat?.n || 0}` },
      { key: 'gm_vec', d: 'M 60 170 C 110 170, 140 184, 188 184' },
      { key: 'vec_gm', d: 'M 188 192 C 135 206, 90 194, 62 182' },
      { key: 'acc_gm', d: 'M 327 54 C 327 8, 52 8, 35 32' }
    ];
    const miniPathsSvg = miniEdges.map(({ key, d }) => {
      const e = E[key];
      const on = known && e && e.n > 0;
      const pipeCh = key === 'acc_vec' ? 'c2v' : (key === 'vec_mat' ? 'v2c' : '');
      const chCls = pipeCh && split
        ? (pipeFilter === pipeCh ? 'is-pipe-focus' : (pipeFilter !== 'all' ? 'is-pipe-dim' : ''))
        : '';
      const cls = ['poi-dp-edge', on ? '' : 'is-ghost', e?.pipe ? 'is-pipe' : '', e?.pending ? 'is-pending' : '', pipeCh === 'v2c' && e?.pipe ? 'is-v2c' : '', chCls].join(' ');
      const marker = e?.pipe && on ? (pipeCh === 'v2c' ? 'PipeV2c' : 'Pipe') : '';
      return `<path class="${cls}" d="${d}" style="stroke-width:${on ? (e?.pipe ? 2.1 : 1.5) : 1}" ${pipeCh && split ? `data-dp-pipe="${pipeCh}"` : ''} marker-end="url(#dpArrow${marker})"></path>`;
    }).join('');
    const miniLabelsSvg = miniEdges.map(({ key, lx, ly, anchor = 'middle', short }) => {
      const e = E[key];
      if (!known || !e || e.n <= 0 || lx == null) return '';
      const pipeCh = key === 'acc_vec' ? 'c2v' : (key === 'vec_mat' ? 'v2c' : '');
      const dim = pipeCh && split && pipeFilter !== 'all' && pipeFilter !== pipeCh ? 'is-pipe-dim' : '';
      const lbl = e.pipe ? short : 'move';
      return `<text class="poi-dpm-elbl ${pipeCh ? `is-${pipeCh}` : ''} ${dim}" x="${lx}" y="${ly}" text-anchor="${anchor}" ${pipeCh && split ? `data-dp-pipe="${pipeCh}" style="cursor:pointer"` : ''}>${esc(lbl)}</text>`;
    }).join('');
    const miniNodesSvg = Object.keys(miniN).map((k) => {
      const n = miniN[k];
      return `
        <g class="poi-dp-node ${known || k === 'gm' ? '' : 'is-ghost'}" transform="translate(${n.x}, ${n.y})">
          <rect width="${n.w}" height="${n.h}" rx="6"></rect>
          <text class="poi-dpm-ntitle" x="${n.w / 2}" y="${n.h > 36 ? 18 : 14}" text-anchor="middle">${esc(n.title)}</text>
          <text class="poi-dpm-nsub" x="${n.w / 2}" y="${n.h > 36 ? 32 : 26}" text-anchor="middle">${esc(split || k === 'gm' ? n.sub : (known ? '已推导' : '—'))}</text>
        </g>`;
    }).join('');

    const aic = snap.funcs.aic;
    const aiv = snap.funcs.aiv;
    const pipe = m.pipe;
    const pair = (ch, label, a, aName, b, bName, c, cName) => {
      const ok = a === b && b === c;
      const active = pipeFilter === ch;
      return `
        <button type="button" class="poi-dp-pair ${ok ? '' : 'is-warn'} ${active ? 'is-selected' : ''}" data-dp-pipe="${ch}" title="点击高亮 ${esc(label)} 通道与流水握手">
          <span class="poi-dp-pair-name"><i class="poi-dp-ch-dot is-${ch}"></i>${esc(label)}</span>
          <span class="poi-pill ${ok ? 'poi-pill--ok' : 'poi-pill--warn'}">${ok ? '配平' : '需核对'}</span>
          <span class="poi-dp-pair-val">${esc(aName)} ${a} · ${esc(bName)} ${b} · ${esc(cName)} ${c}</span>
        </button>`;
    };

    const auxEl = shell.querySelector('[data-dp-aux]');
    if (auxEl) {
      auxEl.innerHTML = `
        <section class="poi-om-card poi-dp-mini-card">
          <header class="poi-om-card-head"><span>片上物理通路</span><span>辅助空间视图</span></header>
          <svg class="poi-dp-msvg" viewBox="0 0 396 218" preserveAspectRatio="xMidYMid meet" role="img" aria-label="片上物理存储通路小图">
            <defs>
              <marker id="dpArrow" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" class="poi-dp-arrow"></path></marker>
              <marker id="dpArrowPipe" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" class="poi-dp-arrow is-pipe"></path></marker>
              <marker id="dpArrowPipeV2c" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" class="poi-dp-arrow is-v2c"></path></marker>
            </defs>
            <rect class="poi-dp-group ${split ? '' : 'is-merged'}" x="84" y="16" width="298" height="${split ? 106 : 192}" rx="8"></rect>
            <text class="poi-dpm-glbl" x="92" y="28">${split ? 'qk_pv_aic · Cube' : 'qk_pv · Mixed'}</text>
            ${split ? `<rect class="poi-dp-group" x="84" y="132" width="298" height="76" rx="8"></rect>
            <text class="poi-dpm-glbl" x="92" y="146">qk_pv_aiv · Vector</text>` : ''}
            <g class="poi-dp-edges">${miniPathsSvg}</g>
            <g class="poi-dp-nodes">${miniNodesSvg}</g>
            <g class="poi-dp-labels">${miniLabelsSvg}</g>
          </svg>
        </section>
        <section class="poi-om-card">
          <header class="poi-om-card-head"><span>同步配对</span><span>点击联动左侧泳道</span></header>
          ${split ? `
            ${pair('c2v', 'C2V (Acc→Vec)', opCount(aic, 'tpush_to_aiv'), 'push', opCount(aiv, 'tpop_from_aic'), 'pop', opCount(aiv, 'tfree_to_aic'), 'free')}
            ${pair('v2c', 'V2C (Vec→Mat)', opCount(aiv, 'tpush_to_aic'), 'push', opCount(aic, 'tpop_from_aiv'), 'pop', Math.max(0, opCount(aic, 'tfree_to_aiv') - (state.dpFault === 'v2c_deadlock' ? 1 : 0)), 'free')}
          ` : '<p class="poi-om-note">P23 拆核后产生 tpush / tpop / tfree 跨核同步配对。</p>'}
        </section>
        <section class="poi-om-card poi-dp-cases-card">
          <header class="poi-om-card-head">
            <span>故障排查演练 (Mock)</span>
            ${state.dpFault ? '<button type="button" class="poi-params-reset" data-dp-sim-reset>恢复正常</button>' : '<span>点击注入</span>'}
          </header>
          <button type="button" class="poi-cause-item ${state.dpFault === 'slot_backpressure' ? 'is-active' : ''}" data-dp-fault="slot_backpressure" aria-pressed="${state.dpFault === 'slot_backpressure'}">
            <span class="poi-cause-head"><span class="poi-trace-dot"></span><span class="poi-cause-name">单槽反压 · 斜切失效</span><span class="poi-cause-tag">+33% 耗时</span></span>
            <span class="poi-cause-desc">模拟 P28 下 slot_num=1，观察 #1 被阻塞退回串行与 WAIT S0 空泡</span>
          </button>
          <button type="button" class="poi-cause-item ${state.dpFault === 'v2c_deadlock' ? 'is-active' : ''}" data-dp-fault="v2c_deadlock" aria-pressed="${state.dpFault === 'v2c_deadlock'}">
            <span class="poi-cause-head"><span class="poi-trace-dot"></span><span class="poi-cause-name">V2C 漏 tfree · 跨核死锁</span><span class="poi-cause-tag">Hang</span></span>
            <span class="poi-cause-desc">模拟 AIC 漏释 1 次 V2C 槽位，从同步配平告警联动定位死锁槽位</span>
          </button>
        </section>
      `;
    }

    // 3. Patch bottom centered capsule Pass timeline
    const dpTimelineItems = [
      { type: 'tick', idx: 0, key: true, tag: 'Tensor' },
      { type: 'skip', count: 10, from: 1, to: 10 },
      { type: 'tick', idx: 11, key: true, tag: 'Tile' },
      { type: 'skip', count: 7, from: 12, to: 18 },
      { type: 'tick', idx: 19, key: true, tag: '推导空间' },
      { type: 'skip', count: 3, from: 20, to: 22 },
      { type: 'tick', idx: 23, key: true, tag: '拆核建管' },
      { type: 'tick', idx: 24, key: false, tag: 'InjectGMPipe' },
      { type: 'tick', idx: 25, key: true, warn: true, tag: 'AIV×2' },
      { type: 'skip', count: 2, from: 26, to: 27 },
      { type: 'tick', idx: 28, key: true, tag: '跨核斜切' },
      { type: 'tick', idx: 29, key: false, tag: 'LowerToSlots' },
      { type: 'tick', idx: 30, key: true, tag: '流水展开' },
      { type: 'skip', count: 5, from: 31, to: 35 },
      { type: 'tick', idx: 36, key: true, tag: '定址完成' }
    ];
    const activeMs = DP_MILESTONES.find((ms) => ms.idx === passObj.idx);
    const activeCaption = `${passObj.name}${activeMs ? ` · ${activeMs.tag}` : ''}`;
    const timelineHtml = dpTimelineItems.map((it) => {
      if (it.type === 'skip') {
        const inside = passObj.idx >= it.from && passObj.idx <= it.to;
        return `<button type="button" class="poi-dpt-skip ${inside ? 'is-active' : ''}" data-select-pass="${it.from}" title="跳过 P${String(it.from).padStart(2, '0')}–P${String(it.to).padStart(2, '0')}（点击进入 P${String(it.from).padStart(2, '0')}）">${it.count}×</button>`;
      }
      const active = passObj.idx === it.idx;
      const code = String(it.idx).padStart(2, '0');
      return `
        <button type="button" class="poi-dpt-tick ${active ? 'is-active' : ''} ${it.key ? 'is-key' : ''} ${it.warn ? 'is-warn' : ''}" data-select-pass="${it.idx}" aria-current="${active ? 'step' : 'false'}" title="P${code} · ${esc(it.tag)}">
          <span>${code}</span>
        </button>`;
    }).join('');

    const tlEl = shell.querySelector('[data-dp-timeline]');
    if (tlEl) {
      tlEl.innerHTML = `
        <div class="poi-dpt-caption ${split ? 'is-split' : ''}">
          <span class="poi-dpt-cap-name">${esc(activeCaption)}</span>
          <span class="poi-dpt-cap-sep" aria-hidden="true">—</span>
          <span class="poi-dpt-cap-desc">${esc(stageText)}</span>
        </div>
        <div class="poi-dpt-bar" role="group" aria-label="数据通路 Pass 演化时间轴">
          <button type="button" class="poi-dpt-ctrl ${state.dpPlaying ? 'is-playing' : ''}" data-dp-play title="${state.dpPlaying ? '暂停演化' : '播放演化'}">
            ${state.dpPlaying
              ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>'
              : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>'}
          </button>
          <button type="button" class="poi-dpt-ctrl" data-dp-reset title="重置到 P00 Frontend">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path></svg>
          </button>
          <div class="poi-dpt-ticks">${timelineHtml}</div>
        </div>
      `;
    }
  }

  // ==================== CONCISE INSPECTOR ====================

  function renderInspector(ds, passObj) {
    passObj = passObj || ds.passes.find((p) => p.idx === state.passIdx) || ds.passes[0];
    const pIdx = passObj ? passObj.idx : 0;
    const selObj = ds.objects.find((o) => o.id === state.selectedObjectId);

    if (!selObj) {
      const scene = currentFlowScene(ds);
      const st = scene.stages[state.flowStep] || scene.stages[0];
      $('inspectorHeaderTitle').textContent = '阶段概览';
      $('inspectorHeaderMeta').textContent = `P${String(pIdx).padStart(2, '0')}`;

      const touched = ds.objects
        .map((o) => ({ obj: o, ev: o.events.find((e) => e.pass === pIdx) }))
        .filter((x) => x.ev);

      const snap = snapAt(ds, pIdx);
      const totalOps = snap ? Object.values(catTotals(snap)).reduce((a, b) => a + b, 0) : 0;
      const activeProps = resolvePropertiesAtPass(ds, pIdx);

      $('inspectorBody').innerHTML = `
        <section class="poi-insp-section">
          <h3 class="poi-insp-title">${esc(state.view === 'memory' ? st.short : passObj.name)}</h3>
          <p class="poi-insp-description">${esc(state.view === 'memory' ? st.note : passObj.summary)}</p>
        </section>

        <section class="poi-insp-section">
          <span class="poi-insp-kicker">关键指标</span>
          <div class="poi-kv-list">
            <div class="poi-kv-row"><span class="poi-kv-key">目标芯片</span><span class="poi-kv-val">${esc(ds.target)}</span></div>
            <div class="poi-kv-row"><span class="poi-kv-key">快照进度</span><span class="poi-kv-val">P${String(pIdx).padStart(2, '0')} / ${ds.totalSnapshots - 1}</span></div>
            <div class="poi-kv-row"><span class="poi-kv-key">缓冲收敛</span><span class="poi-kv-val">${ds.id === 'paged_attention' ? '179 → 36 槽' : '53 → 12 槽'}</span></div>
            ${snap ? `<div class="poi-kv-row"><span class="poi-kv-key">IR 规模</span><span class="poi-kv-val">${snapLines(snap)} 行 · ${totalOps} 调用</span></div>` : ''}
            <div class="poi-kv-row"><span class="poi-kv-key">生效契约</span><span class="poi-kv-val">${activeProps.length} 项 IRProperty</span></div>
          </div>
        </section>

        ${touched.length ? `
          <section class="poi-insp-section">
            <span class="poi-insp-kicker">本步变更对象</span>
            <div class="poi-event-list">
              ${touched.map(({ obj, ev }) => `
                <button type="button" class="poi-event-btn" data-select-obj="${esc(obj.id)}">
                  <span class="poi-event-pass">${esc(objLabel(obj))}</span>
                  <span class="poi-pill" data-space="${esc(ev.space || obj.kind || '')}">${esc(ev.space || ev.symbol || obj.kind || '')}</span>
                </button>
              `).join('')}
            </div>
          </section>
        ` : ''}
      `;
      return;
    }

    const res = resolveObjectAtPass(selObj, pIdx);
    const cur = res.state || selObj.events[0];
    $('inspectorHeaderTitle').textContent = '对象详情';
    $('inspectorHeaderMeta').textContent = cur.space;

    $('inspectorBody').innerHTML = `
      <section class="poi-insp-section">
        <h3 class="poi-insp-title">${esc(objLabel(selObj))}</h3>
        <p class="poi-insp-description">${esc(selObj.role)}</p>
      </section>

      <section class="poi-insp-section">
        <div class="poi-kv-list">
          <div class="poi-kv-row"><span class="poi-kv-key">当前类型</span><span class="poi-kv-val">${esc(res.born ? cur.irType : '尚未生成')}</span></div>
          <div class="poi-kv-row"><span class="poi-kv-key">存储空间</span><span class="poi-kv-val">${esc(res.born ? cur.space : '—')}</span></div>
          <div class="poi-kv-row"><span class="poi-kv-key">物理槽位</span><span class="poi-kv-val">${esc(res.born ? cur.memref : '—')}</span></div>
          <div class="poi-kv-row"><span class="poi-kv-key">算子链</span><span class="poi-kv-val">${esc(res.born ? cur.ops : '—')}</span></div>
        </div>
      </section>

      <section class="poi-insp-section">
        <span class="poi-insp-kicker">演化节点 (点击切换阶段)</span>
        <div class="poi-event-list">
          ${selObj.events.map((ev) => {
            const pName = ds.passes.find((x) => x.idx === ev.pass)?.name || '';
            return `
              <button type="button" class="poi-event-btn ${ev.pass === pIdx ? 'is-current' : ''}" data-jump-pass="${ev.pass}">
                <span class="poi-event-pass">P${String(ev.pass).padStart(2, '0')} ${esc(shortPassName(pName))}</span>
                <span>${esc(ev.space)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <section class="poi-insp-section">
        <span class="poi-insp-kicker">IR 代码</span>
        <pre class="poi-code-box">${esc(res.born ? cur.irAfter : '# 尚未定义')}</pre>
      </section>
    `;
  }

  function renderBottomAndStatus(ds, passObj) {
    const pIdx = passObj.idx;
    const initPass = ds.id === 'paged_attention' ? 35 : 33;
    const reusePass = ds.id === 'paged_attention' ? 38 : 35;
    const props = resolvePropertiesAtPass(ds, pIdx);

    $('bottomPassMeta').textContent = `P${String(pIdx).padStart(2, '0')} · ${passObj.name}`;
    $('bottomVizBody').innerHTML = `
      <div class="poi-meter-list">
        ${ds.memSpaces.map((sp) => {
          const used = pIdx < initPass ? 0 : (pIdx < reusePass ? sp.rawBytes : sp.peakBytes);
          const pct = Math.min(100, (used / sp.budgetBytes) * 100);
          return `
            <button type="button" class="poi-meter-btn" data-jump-mem="${esc(sp.linkedObjectId)}">
              <span>${esc(sp.name)}</span>
              <div class="poi-meter-bar"><div class="poi-meter-fill ${used > sp.budgetBytes ? 'is-danger' : ''}" style="width:${pct.toFixed(0)}%"></div></div>
              <span class="poi-meter-sub">${fmtKiB(used)} / ${fmtKiB(sp.budgetBytes)}</span>
            </button>
          `;
        }).join('')}
      </div>
      <div class="poi-prop-wrap">
        ${props.map((pr) => `<span class="poi-pill">${esc(pr)}</span>`).join('')}
      </div>
    `;

    $('diagCountTab').textContent = `Diagnostics (${ds.diagnostics.length})`;
    $('terminalBody').innerHTML = ds.diagnostics.map((d) => `
      <button type="button" class="poi-diag-row" data-diag-obj="${esc(d.objId)}" data-diag-pass="${d.pass}">
        <span class="poi-pill poi-pill--warn">${esc(d.code)}</span>
        <span>${esc(d.msg)}</span>
      </button>
    `).join('');

    const selObj = ds.objects.find((o) => o.id === state.selectedObjectId);
    $('statusSummary').textContent = `${ds.shortName} · P${String(pIdx).padStart(2, '0')} ${passObj.name}`;
    $('statusSelection').textContent = selObj ? `已选: ${objLabel(selObj)} (Esc 取消)` : '滚轮缩放 · 拖拽平移 · 点击节点查看详情';
  }

  function renderAll({ animateTokens = false } = {}) {
    const ds = currentDataset();
    const passObj = currentPassObj(ds);
    state.passIdx = passObj.idx;

    document.querySelectorAll('[data-view-tab]').forEach((tab) => {
      const on = tab.dataset.viewTab === state.view;
      tab.classList.toggle('is-selected', on);
      tab.setAttribute('aria-selected', String(on));
    });

    renderHeader(ds, passObj);
    renderExplorer(ds, passObj);

    if (state.passPanelOpen) {
      if (state.view === 'memory') renderMemoryFlowCanvas(ds, { animateTokens });
      else if (state.view === 'opmix') renderOpMixView(ds, passObj);
      else if (state.view === 'dataflow') renderDataPathView(ds, passObj);
      else if (state.view === 'matrix') renderMatrixView(ds, passObj, { animateTokens });
      else if (state.view === 'topology') renderTopologyView(ds, passObj);
      else renderIrDiffView(ds, passObj);
    }

    renderInspector(ds, passObj);
    renderBottomAndStatus(ds, passObj);
  }

  // ==================== EVENTS ====================

  function stepPass(delta) {
    if (state.view === 'memory') {
      stopFlowPlay();
      setFlowStep(state.flowStep + delta);
      return;
    }
    const ds = currentDataset();
    const all = passListForView(ds);
    const list = state.hideNoOp ? all.filter((p) => p.changed) : all;
    let pos = list.findIndex((p) => p.idx >= state.passIdx);
    if (pos === -1) pos = list.length - 1;
    const next = list[Math.max(0, Math.min(list.length - 1, pos + delta))];
    if (next) {
      state.passIdx = next.idx;
      syncFlowStepFromPass(ds);
      if (state.selectedObjectId) lockPillarForObject(ds, state.selectedObjectId);
      renderAll({ animateTokens: state.view === 'matrix' && state.matrixDetailOpen && state.matrixDetailMode === 'memory' });
    }
  }

  function syncBottomPassPanelLayout() {
    const panel = $('bottomPassPanel');
    const splitter = $('passSplitHandle');
    const swim = $('swimlaneHost');
    const toggleBtn = $('passPanelToggleBtn');
    const maxBtn = $('passPanelMaxBtn');
    if (panel) {
      panel.hidden = !isStandalonePass && !state.passPanelOpen;
      panel.classList.toggle('is-maximized', isStandalonePass || (state.passPanelOpen && state.passPanelMax));
      panel.style.flex = (isStandalonePass || state.passPanelMax) ? '1 1 100%' : `0 0 ${state.passPanelPct}%`;
    }
    if (splitter) splitter.hidden = !state.passPanelOpen || state.passPanelMax;
    if (swim) swim.hidden = state.passPanelOpen && state.passPanelMax;
    if (toggleBtn) {
      toggleBtn.classList.toggle('is-selected', state.passPanelOpen);
      toggleBtn.setAttribute('aria-expanded', String(state.passPanelOpen));
    }
    if (maxBtn) maxBtn.textContent = state.passPanelMax ? '⤡' : '⤢';
  }

  function openBottomPassPanel({ leafName = '', spanLabel = '', animateCollapse = false } = {}) {
    const leaf = String(leafName || '');
    let ctx = null;
    if (leaf.includes('qk_pv_aic')) {
      ctx = {
        tag: 'qk_pv',
        symptom: '836.1 μs · 53 → 12 MemRef',
        rootCause: 'qk_pv_aic · L0B 100% · L1 31% · UB 25%',
        step: 4, animateFromStep: 3, lockRow: 2, objId: 'qp.kv_tile'
      };
    } else if (leaf.includes('qk_pv_aiv')) {
      ctx = {
        tag: 'qk_pv',
        symptom: '886.4 μs · 53 → 12 MemRef',
        rootCause: 'qk_pv_aiv · L0C 4→1 · UB 18→1',
        step: 4, animateFromStep: 3, lockRow: 4, objId: 'qp.qk_scaled'
      };
    } else if (leaf.includes('build_valid_qk_plan')) {
      ctx = {
        tag: 'qk_pv',
        symptom: '114.7 μs · 1 AIV',
        rootCause: 'build_valid_qk_plan · UB 常驻 0.8K',
        step: 4, animateFromStep: 4, lockRow: 1, objId: 'qp.qk_scaled'
      };
    }

    stopFlowPlay();
    state.passPanelOpen = true;
    state.view = 'memory';
    state.activeFinding = ctx;
    if (ctx) {
      state.lvLocked = { type: 'op', rowIdx: ctx.lockRow };
      state.selectedObjectId = ctx.objId;
    }
    state.flowCam.fittedFor = '';
    const shouldAnim = animateCollapse || (ctx && ctx.animateFromStep !== ctx.step);
    if (shouldAnim && ctx) {
      state.flowStep = ctx.animateFromStep;
      renderAll({ animateTokens: false });
      requestAnimationFrame(() => {
        fitFlowCamera(currentFlowScene(currentDataset()));
        applyFlowCamTransform();
      });
      setTimeout(() => {
        if (state.passPanelOpen && state.view === 'memory') setFlowStep(ctx.step);
      }, 360);
    } else {
      if (ctx) state.flowStep = ctx.step;
      renderAll({ animateTokens: true });
      requestAnimationFrame(() => {
        fitFlowCamera(currentFlowScene(currentDataset()));
        applyFlowCamTransform();
      });
    }
  }

  function enhanceSwimlaneIframe() {
    const frame = $('swimlaneFrame');
    if (!frame) return;
    let doc;
    let win;
    try {
      doc = frame.contentDocument;
      win = frame.contentWindow;
    } catch (_err) {
      return;
    }
    if (!doc || !doc.head) return;

    // 1. Hide Design Notes floating box AND old Pass analysis entries cleanly
    if (!doc.getElementById('poi-embed-style')) {
      const st = doc.createElement('style');
      st.id = 'poi-embed-style';
      st.textContent = `
        .demo-highlights,
        [data-result-liquid="notes"],
        #pass-analysis-open,
        .pass-entry,
        [data-pass-analysis],
        [data-qk-inline-pass],
        .compile-linked-host,
        .qk-pass-transform-layer,
        .inline-pass-overlay {
          display: none !important;
        }
        #poi-open-pass-panel-btn {
          border-color: rgba(255, 255, 255, 0.24);
          color: #e8e8e8;
          background: #242424;
        }
        #poi-open-pass-panel-btn:hover {
          border-color: rgba(255, 255, 255, 0.44);
          color: #ffffff;
          background: #2e2e2e;
        }
      `;
      doc.head.appendChild(st);
    }
    doc.querySelectorAll('.demo-highlights, [data-result-liquid="notes"]').forEach((el) => el.remove());

    // Capture-phase click interceptor: ensure old openQkInlinePass() animation can never fire
    if (!doc.documentElement.dataset.poiCaptureBound) {
      doc.documentElement.dataset.poiCaptureBound = '1';
      doc.addEventListener('click', (ev) => {
        const inlineBtn = ev.target && ev.target.closest ? ev.target.closest('[data-qk-inline-pass]') : null;
        if (!inlineBtn) return;
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
      }, true);
    }

    // 2. Replace old "#pass-analysis-open" inside .inspection-actions with native "打开 Pass 面板"
    const ensureBottomPanelBtn = () => {
      const actions = doc.querySelector('#task-drawer .inspection-actions');
      if (!actions) return;
      if (actions.querySelector('#poi-open-pass-panel-btn')) return;
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.id = 'poi-open-pass-panel-btn';
      btn.className = 'ctl';
      btn.textContent = '打开 Pass 面板';
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const cur = win.CompileLaneAdapter && typeof win.CompileLaneAdapter.current === 'function'
          ? win.CompileLaneAdapter.current().selected
          : null;
        const leaf = cur ? (cur.leaf || '') : '';
        const spanTxt = cur && cur.spanUs ? `跨度 ${cur.spanUs} μs · ${cur.coresUsed || cur.blockNum || ''} 核 ${cur.ct || ''}` : '';
        openBottomPassPanel({ leafName: leaf, spanLabel: spanTxt, animateCollapse: true });
      });
      const oldBtn = actions.querySelector('#pass-analysis-open');
      if (oldBtn) oldBtn.after(btn);
      else actions.appendChild(btn);
    };

    // 3. Intercept old inline Pass drawer triggers & double-click to open our Bottom Pass Panel instead
    if (win.CompileDrawer && !win.CompileDrawer.__poiPatched) {
      win.CompileDrawer.__poiPatched = true;
      win.CompileDrawer.open = (arg) => {
        const cur = win.CompileLaneAdapter && win.CompileLaneAdapter.current().selected;
        const leaf = (arg && (arg.kernel || arg.leaf)) || (cur && cur.leaf) || 'qk_pv_aic';
        openBottomPassPanel({ leafName: leaf, animateCollapse: true });
      };
    }

    const laneEl = doc.getElementById('lane');
    if (laneEl && !laneEl.dataset.poiDblBound) {
      laneEl.dataset.poiDblBound = '1';
      laneEl.addEventListener('dblclick', () => {
        const cur = win.CompileLaneAdapter && win.CompileLaneAdapter.current().selected;
        if (cur) {
          openBottomPassPanel({
            leafName: cur.leaf || '',
            spanLabel: cur.spanUs ? `跨度 ${cur.spanUs} μs · ${cur.coresUsed || ''} 核 ${cur.ct || ''}` : '',
            animateCollapse: true
          });
        }
      });
    }

    ensureBottomPanelBtn();
    const drawerTarget = doc.getElementById('task-drawer');
    if (drawerTarget && !drawerTarget.dataset.poiObserved) {
      drawerTarget.dataset.poiObserved = '1';
      let rafPending = false;
      const mo = new MutationObserver(() => {
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
          rafPending = false;
          ensureBottomPanelBtn();
        });
      });
      mo.observe(drawerTarget, { childList: true, subtree: true });
    }
  }

  $('swimlaneFrame')?.addEventListener('load', enhanceSwimlaneIframe);
  if ($('swimlaneFrame')?.contentDocument?.readyState === 'complete') {
    enhanceSwimlaneIframe();
  }

  const TUNING_ANOMALIES = {
    l0b_full: {
      id: 'l0b_full',
      symptom: 'MTE1 等L0B → L0B 64/64K 满载',
      rootCause: 'Core 22 · P33 超限 4× → P35 仅 2 槽，可试调 stages 验证上限',
      step: 4,
      aggPillar: 'lv.r0',
      detPillar: 'det.mem_right_28',
      objId: 'qp.kv_tile',
      pipelineOp: 'l0_stall',
      pipelineIter: 1
    },
    q_reload: {
      id: 'q_reload',
      symptom: 'MTE2 重复 Q → L1 仅占 31% 未外提',
      rootCause: 'Core 22 · L1 余量 352K，开启 q_hoist 可省 31 次搬运',
      step: 4,
      aggPillar: 'lv.m25_0',
      detPillar: 'det.mem_mat_25',
      objId: 'qp.q_tile',
      pipelineOp: 'q',
      pipelineIter: 1
    },
    ub_serial: {
      id: 'ub_serial',
      symptom: 'SU 等 P 空泡 25% → UB 18→1 串行',
      rootCause: 'Core 22 · 切换 ub_reuse=18→2 仅占 34%，解除 Softmax 串行',
      step: 4,
      aggPillar: 'lv.vs0',
      detPillar: 'det.mem_vec_15',
      objId: 'qp.qk_scaled',
      pipelineOp: 'wait_p',
      pipelineIter: 1
    }
  };

  function syncAnomalyTracePills(activeId) {
    document.querySelectorAll('#anomalyTraceGroup [data-anomaly]').forEach((btn) => {
      const on = !!activeId && btn.dataset.anomaly === activeId;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
  }

  function focusTuningAnomaly(anomalyId, opts = {}) {
    const a = TUNING_ANOMALIES[anomalyId];
    if (!a) return;
    const { syncToPipeline = true, keepStepIfValid = true, allowToggleOff = false } = opts;
    if (allowToggleOff && state.activeAnomalyId === a.id) {
      state.activeAnomalyId = null;
      state.lvLocked = null;
      state.selectedObjectId = null;
      syncAnomalyTracePills(null);
      applyLivenessHighlight();
      return;
    }
    state.activeAnomalyId = a.id;
    if (state.view !== 'memory') state.view = 'memory';
    const targetStep = (keepStepIfValid && state.flowStep >= 3) ? state.flowStep : a.step;
    const pillarId = state.semanticDetailActive ? a.detPillar : a.aggPillar;
    state.lvHover = null;
    state.lvLocked = { type: 'pillar', pillarId };
    state.selectedObjectId = a.objId;
    if (state.flowStep !== targetStep) {
      setFlowStep(targetStep);
    } else {
      applyLivenessHighlight();
    }
    syncAnomalyTracePills(a.id);
    if (syncToPipeline) {
      try {
        $('swimlaneFrame')?.contentWindow?.postMessage({
          type: 'poi-sync-from-pass',
          op: a.pipelineOp,
          iter: a.pipelineIter
        }, '*');
      } catch (_) {}
    }
  }

  function syncComputeRowToPipeline(rowIdx) {
    const map = {
      2: { op: 'q', iter: 0 },
      3: { op: 'mm', iter: 0 },
      4: { op: 'scale', iter: 0 },
      5: { op: 'exp', iter: 0 },
      6: { op: 'pv', iter: 0 },
      7: { op: 'write_o', iter: 0 },
      8: { op: 'mm', iter: 1 }
    };
    const target = map[rowIdx];
    if (!target) return;
    try {
      $('swimlaneFrame')?.contentWindow?.postMessage({
        type: 'poi-sync-from-pass',
        rowIdx,
        op: target.op,
        iter: target.iter
      }, '*');
    } catch (_) {}
  }

  // Works identically on both file:/// and http://127.0.0.1:8765/ via postMessage!
  window.addEventListener('message', (ev) => {
    const msg = ev && ev.data;
    if (msg === 'poi-open-pass-panel' || (msg && msg.type === 'poi-open-pass-panel')) {
      openBottomPassPanel({
        leafName: (msg && msg.leafName) || '',
        spanLabel: (msg && msg.spanLabel) || '',
        lockRow: (msg && Number.isFinite(msg.lockRow)) ? msg.lockRow : undefined,
        animateCollapse: !(msg && msg.anomalyId)
      });
      if (msg && msg.anomalyId && TUNING_ANOMALIES[msg.anomalyId]) {
        focusTuningAnomaly(msg.anomalyId, { syncToPipeline: false, keepStepIfValid: false });
      }
    } else if (msg && msg.type === 'poi-sync-from-pipeline' && Number.isFinite(msg.rowIdx)) {
      if (state.passPanelOpen && state.view === 'memory') {
        if (msg.anomalyId && TUNING_ANOMALIES[msg.anomalyId]) {
          focusTuningAnomaly(msg.anomalyId, { syncToPipeline: false, keepStepIfValid: true });
        } else {
          state.activeAnomalyId = null;
          syncAnomalyTracePills(null);
          state.lvHover = null;
          state.lvLocked = { type: 'op', rowIdx: msg.rowIdx };
          applyLivenessHighlight();
        }
      }
    } else if (msg && msg.type === 'poi-agent-cmd') {
      stopDpPlay();
      stopFlowPlay();
      const ds = currentDataset();
      if (msg.view) {
        state.view = msg.view;
        state.flowCam.fittedFor = '';
      }
      if (Number.isFinite(msg.passIdx)) {
        state.passIdx = msg.passIdx;
        syncFlowStepFromPass(ds);
      }
      if ('dpFault' in msg) state.dpFault = msg.dpFault;
      if ('dpPipeFilter' in msg) state.dpPipeFilter = msg.dpPipeFilter || 'all';
      if (msg.dpSim && typeof msg.dpSim === 'object') {
        state.dpSim = Object.assign({ headTileM: 32, slotNum: 2, skew: null, dualAiv: null, kUnroll: null }, msg.dpSim);
      }
      if (msg.sim && typeof msg.sim === 'object') {
        state.sim = Object.assign({ unroll: 2, stages: 2, qHoist: false, ubReuse: '18->1' }, msg.sim);
        syncSimParamButtons();
      }
      if ('matrixDetailOpen' in msg) state.matrixDetailOpen = !!msg.matrixDetailOpen;
      if (msg.anomalyId && TUNING_ANOMALIES[msg.anomalyId]) {
        focusTuningAnomaly(msg.anomalyId, { syncToPipeline: false, keepStepIfValid: false });
      } else if ('anomalyId' in msg && !msg.anomalyId) {
        state.activeAnomalyId = null;
        state.lvLocked = null;
        syncAnomalyTracePills(null);
      }
      renderAll({ animateTokens: state.view === 'memory' });
    }
  });

  $('anomalyTraceGroup')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-anomaly]');
    if (!btn) return;
    focusTuningAnomaly(btn.dataset.anomaly, { syncToPipeline: true, keepStepIfValid: true, allowToggleOff: true });
  });

  const UNROLL_STEPS = [1, 2, 4];

  function syncSimParamButtons() {
    const uIdx = Math.max(0, UNROLL_STEPS.indexOf(state.sim.unroll));
    const uRange = $('simUnrollRange');
    if (uRange) uRange.value = String(uIdx);
    const sRange = $('simStagesRange');
    if (sRange) sRange.value = String(state.sim.stages);
    const swQ = $('simQHoistSwitch');
    if (swQ) swQ.setAttribute('aria-checked', String(!!state.sim.qHoist));
    const swUb = $('simUbDualSwitch');
    if (swUb) swUb.setAttribute('aria-checked', String(state.sim.ubReuse === '18->2'));
  }

  function commitSimChange() {
    syncSimParamButtons();
    if (state.view === 'memory') {
      const ds = currentDataset();
      renderLivenessCanvas(ds, currentFlowScene(ds), true);
    }
  }

  $('simUnrollRange')?.addEventListener('input', (e) => {
    const idx = Math.max(0, Math.min(UNROLL_STEPS.length - 1, Number(e.target.value)));
    state.sim.unroll = UNROLL_STEPS[idx];
    commitSimChange();
  });

  $('simStagesRange')?.addEventListener('input', (e) => {
    state.sim.stages = Math.max(1, Math.min(3, Number(e.target.value)));
    commitSimChange();
  });

  $('kernelParamsRail')?.addEventListener('click', (e) => {
    const stepBtn = e.target.closest('.poi-fader-step');
    if (!stepBtn) return;
    const key = stepBtn.dataset.simStep;
    const dir = Number(stepBtn.dataset.dir);
    if (key === 'unroll') {
      const curIdx = Math.max(0, UNROLL_STEPS.indexOf(state.sim.unroll));
      const nextIdx = Math.max(0, Math.min(UNROLL_STEPS.length - 1, curIdx + dir));
      state.sim.unroll = UNROLL_STEPS[nextIdx];
      commitSimChange();
    } else if (key === 'stages') {
      state.sim.stages = Math.max(1, Math.min(3, state.sim.stages + dir));
      commitSimChange();
    }
  });

  $('simQHoistSwitch')?.addEventListener('click', () => {
    state.sim.qHoist = !state.sim.qHoist;
    commitSimChange();
  });

  $('simUbDualSwitch')?.addEventListener('click', () => {
    state.sim.ubReuse = state.sim.ubReuse === '18->2' ? '18->1' : '18->2';
    commitSimChange();
  });

  $('simApplyBestBtn')?.addEventListener('click', () => {
    state.sim = { unroll: 2, stages: 2, qHoist: true, ubReuse: '18->2' };
    commitSimChange();
  });

  $('simCopyPatchBtn')?.addEventListener('click', () => {
    const btn = $('simCopyPatchBtn');
    const s = state.sim;
    const snippet = [
      '# decode_sparse_attn_csa.py · qk_pv 推荐编译配置',
      `with pl.spmd(..., name_hint="qk_pv", unroll=${s.unroll}, stages=${s.stages}):`,
      `    # q_hoist=${s.qHoist ? 'True (qk_q_tile 外提常驻 L1)' : 'False'}, ub_reuse="${s.ubReuse}"`
    ].join('\n');
    try { navigator.clipboard?.writeText(snippet); } catch (_) {}
    if (btn) {
      const prev = btn.textContent;
      btn.textContent = '✓ 已复制配置';
      btn.classList.add('is-copied');
      setTimeout(() => {
        btn.textContent = prev;
        btn.classList.remove('is-copied');
      }, 1800);
    }
  });

  $('simResetBtn')?.addEventListener('click', () => {
    state.sim = { unroll: 2, stages: 2, qHoist: false, ubReuse: '18->1' };
    commitSimChange();
  });

  $('passPanelToggleBtn')?.addEventListener('click', () => {
    if (state.passPanelOpen) {
      stopFlowPlay();
      state.passPanelOpen = false;
      state.passPanelMax = false;
      renderAll();
    } else {
      openBottomPassPanel();
    }
  });

  $('passPanelCloseBtn')?.addEventListener('click', () => {
    stopFlowPlay();
    state.passPanelOpen = false;
    state.passPanelMax = false;
    renderAll();
  });

  $('passPanelMaxBtn')?.addEventListener('click', () => {
    state.passPanelMax = !state.passPanelMax;
    state.flowCam.fittedFor = '';
    syncBottomPassPanelLayout();
    if (state.view === 'memory') {
      requestAnimationFrame(() => {
        fitFlowCamera(currentFlowScene(currentDataset()));
        applyFlowCamTransform();
      });
    }
  });

  // Resizable vertical splitter between top Swimlane and bottom Pass Panel
  (() => {
    const handle = $('passSplitHandle');
    const stage = $('poi-center-pane');
    if (!handle || !stage) return;
    let dragging = false;
    handle.addEventListener('pointerdown', (e) => {
      dragging = true;
      stage.classList.add('is-dragging-split');
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rect = stage.getBoundingClientRect();
      const bottomH = rect.bottom - e.clientY;
      const pct = Math.max(24, Math.min(82, (bottomH / Math.max(200, rect.height)) * 100));
      state.passPanelPct = Math.round(pct);
      syncBottomPassPanelLayout();
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      stage.classList.remove('is-dragging-split');
      if (state.view === 'memory') {
        state.flowCam.fittedFor = '';
        fitFlowCamera(currentFlowScene(currentDataset()));
        applyFlowCamTransform();
      }
    };
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);
  })();

  function closeKernelPicker() {
    const picker = $('kernelPicker');
    const btn = $('kernelPickerBtn');
    const menu = $('kernelPickerMenu');
    if (picker) picker.classList.remove('is-open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    if (menu) menu.hidden = true;
  }

  function switchDataset(nextId) {
    stopFlowPlay();
    const nextDs = datasets.find((d) => d.id === nextId) || datasets[0];
    state.datasetId = nextDs.id;
    state.passIdx = nextDs.defaultPassIdx;
    state.flowStep = currentFlowScene(nextDs).stages.length - 1;
    state.selectedObjectId = null;
    state.hoverObjectId = null;
    state.lvLocked = null;
    state.matrixDetailOpen = false;
    state.activeFinding = null;
    prevTokenCoords = new Map();
    prevStCoords = new Map();
    state.flowCam.fittedFor = '';
    closeKernelPicker();
    renderAll();
  }

  $('targetSelect').addEventListener('change', (e) => {
    switchDataset(e.target.value);
  });

  $('kernelPickerBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const picker = $('kernelPicker');
    const btn = $('kernelPickerBtn');
    const menu = $('kernelPickerMenu');
    if (!menu || !btn) return;
    const opening = menu.hidden;
    menu.hidden = !opening;
    btn.setAttribute('aria-expanded', String(opening));
    picker?.classList.toggle('is-open', opening);
  });

  $('kernelPickerMenu')?.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-pick-kernel]');
    if (!opt) return;
    e.stopPropagation();
    switchDataset(opt.dataset.pickKernel);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#kernelPicker')) closeKernelPicker();
  });

  $('passSelect')?.addEventListener('change', (e) => {
    const ds = currentDataset();
    state.passIdx = Number(e.target.value) || 0;
    syncFlowStepFromPass(ds);
    if (state.selectedObjectId) lockPillarForObject(ds, state.selectedObjectId);
    renderAll({ animateTokens: state.view === 'matrix' && state.matrixDetailOpen && state.matrixDetailMode === 'memory' });
  });

  $('prevPassBtn')?.addEventListener('click', () => stepPass(-1));
  $('nextPassBtn')?.addEventListener('click', () => stepPass(1));
  $('flowPlayBtn').addEventListener('click', () => toggleFlowPlay());
  $('flowZoomFit').addEventListener('click', () => {
    state.expandedNodes.clear();
    state.collapsedNodes.clear();
    state.semanticDetailActive = false;
    fitFlowCamera(currentFlowScene(currentDataset()));
    applyFlowCamTransform();
    renderMemoryFlowCanvas(currentDataset());
  });

  $('toggleNoOpBtn')?.addEventListener('click', () => {
    state.hideNoOp = !state.hideNoOp;
    renderAll();
  });

  $('clearSelBtn').addEventListener('click', () => {
    state.selectedObjectId = null;
    state.lvLocked = null;
    renderAll();
  });

  $('objectSearch').addEventListener('input', (e) => {
    state.search = e.target.value || '';
    renderAll();
  });

  document.querySelectorAll('[data-view-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      stopFlowPlay();
      const prevView = state.view;
      state.view = tab.dataset.viewTab || 'memory';
      const ds = currentDataset();
      if (state.view === 'memory') {
        state.flowCam.fittedFor = '';
        syncFlowStepFromPass(ds);
        if (state.selectedObjectId && !state.lvLocked) lockPillarForObject(ds, state.selectedObjectId);
      } else if (state.view === 'matrix') {
        state.flowCam.fittedFor = '';
        state.matrixDetailOpen = false;
        syncFlowStepFromPass(ds);
        if (['memory', 'topology', 'dataflow', 'opmix', 'ir'].includes(prevView)) {
          state.matrixDetailMode = prevView;
        }
        if (state.selectedObjectId && !state.lvLocked) lockPillarForObject(ds, state.selectedObjectId);
      }
      renderAll();
    });
  });

  document.addEventListener('click', (e) => {
    const flowBtn = e.target.closest('[data-flow-step]');
    if (flowBtn) {
      stopFlowPlay();
      setFlowStep(Number(flowBtn.dataset.flowStep) || 0);
      return;
    }

    const rightModeBtn = e.target.closest('[data-right-mode]');
    if (rightModeBtn) {
      state.rightPanelMode = rightModeBtn.dataset.rightMode || 'sram';
      $('rightModeSram')?.classList.toggle('is-selected', state.rightPanelMode === 'sram');
      $('rightModeLifetime')?.classList.toggle('is-selected', state.rightPanelMode === 'lifetime');
      renderMemoryFlowCanvas(currentDataset());
      return;
    }

    const dpPlayBtn = e.target.closest('[data-dp-play]');
    if (dpPlayBtn) {
      toggleDpPlay();
      return;
    }

    const dpResetBtn = e.target.closest('[data-dp-reset]');
    if (dpResetBtn) {
      stopDpPlay();
      state.passIdx = 0;
      syncFlowStepFromPass(currentDataset());
      renderAll();
      return;
    }

    const dpPipeBtn = e.target.closest('[data-dp-pipe]');
    if (dpPipeBtn) {
      const ch = dpPipeBtn.dataset.dpPipe || 'all';
      state.dpPipeFilter = (ch !== 'all' && state.dpPipeFilter === ch) ? 'all' : ch;
      renderAll();
      return;
    }

    const dpSimReset = e.target.closest('[data-dp-sim-reset]');
    if (dpSimReset) {
      state.dpFault = null;
      state.dpPipeFilter = 'all';
      state.dpSim = { headTileM: 32, slotNum: 2, skew: null, dualAiv: null, kUnroll: null };
      renderAll();
      return;
    }

    const dpFaultBtn = e.target.closest('[data-dp-fault]');
    if (dpFaultBtn) {
      stopDpPlay();
      const faultId = dpFaultBtn.dataset.dpFault;
      if (state.dpFault === faultId) {
        state.dpFault = null;
        state.dpPipeFilter = 'all';
        state.dpSim = { headTileM: 32, slotNum: 2, skew: null, dualAiv: null, kUnroll: null };
      } else {
        state.dpFault = faultId;
        if (faultId === 'slot_backpressure') {
          state.passIdx = 28;
          state.dpPipeFilter = 'all';
          state.dpSim = { headTileM: 32, slotNum: 1, skew: true, dualAiv: null, kUnroll: null };
        } else if (faultId === 'v2c_deadlock') {
          state.passIdx = 36;
          state.dpPipeFilter = 'v2c';
          state.dpSim = { headTileM: 32, slotNum: 2, skew: null, dualAiv: null, kUnroll: null };
        }
        syncFlowStepFromPass(currentDataset());
      }
      renderAll();
      return;
    }

    const dpSimStep = e.target.closest('[data-dp-sim-step]');
    if (dpSimStep) {
      const key = dpSimStep.dataset.dpSimStep;
      const dir = Number(dpSimStep.dataset.dir || 0);
      if (key === 'headTileM') {
        const vals = [16, 32, 64];
        const i = Math.max(0, vals.indexOf(state.dpSim.headTileM));
        state.dpSim.headTileM = vals[Math.max(0, Math.min(vals.length - 1, i + dir))];
      } else if (key === 'slotNum') {
        state.dpSim.slotNum = Math.max(1, Math.min(3, (state.dpSim.slotNum || 2) + dir));
        if (state.dpFault === 'slot_backpressure' && state.dpSim.slotNum >= 2) {
          state.dpFault = null;
        }
      }
      renderAll();
      return;
    }

    const dpSimToggle = e.target.closest('[data-dp-sim-toggle]');
    if (dpSimToggle) {
      const key = dpSimToggle.dataset.dpSimToggle;
      const cur = dpSimToggle.getAttribute('aria-checked') === 'true';
      state.dpSim[key] = !cur;
      if (state.passIdx < 23 && !cur) {
        state.passIdx = key === 'skew' ? 28 : (key === 'kUnroll' ? 30 : 25);
        syncFlowStepFromPass(currentDataset());
      }
      renderAll();
      return;
    }

    const ctToggle = e.target.closest('[data-toggle-matrix-contracts]');
    if (ctToggle) {
      state.matrixContractsCollapsed = !state.matrixContractsCollapsed;
      renderAll();
      return;
    }

    const mxModeBtn = e.target.closest('[data-mx-mode]');
    if (mxModeBtn) {
      state.matrixDetailMode = mxModeBtn.dataset.mxMode || 'memory';
      state.matrixDetailOpen = true;
      if (state.matrixDetailMode === 'memory') {
        const ds = currentDataset();
        syncFlowStepFromPass(ds);
        if (state.selectedObjectId) lockPillarForObject(ds, state.selectedObjectId);
      }
      renderAll();
      return;
    }

    const mxPopout = e.target.closest('[data-mx-popout]');
    if (mxPopout) {
      const ds = currentDataset();
      state.view = state.matrixDetailMode || 'memory';
      state.flowCam.fittedFor = '';
      if (state.view === 'memory') {
        syncFlowStepFromPass(ds);
        if (state.selectedObjectId && !state.lvLocked) lockPillarForObject(ds, state.selectedObjectId);
      }
      renderAll();
      return;
    }

    const mxFit = e.target.closest('[data-mx-fit]');
    if (mxFit) {
      const body = $('matrixDetailBody');
      if (body) {
        state.semanticDetailActive = false;
        fitFlowCamera(currentFlowScene(currentDataset()), body, true);
        applyFlowCamTransform();
        renderMemoryFlowCanvas(currentDataset(), { container: body, compact: true });
      }
      return;
    }

    const mxToggle = e.target.closest('[data-mx-toggle-detail]');
    if (mxToggle) {
      state.matrixDetailOpen = !state.matrixDetailOpen;
      renderAll();
      return;
    }

    const groupBtn = e.target.closest('[data-toggle-group]');
    if (groupBtn) {
      const g = groupBtn.dataset.toggleGroup;
      state.collapsedGroups[g] = !state.collapsedGroups[g];
      renderExplorer(currentDataset(), currentPassObj(currentDataset()));
      return;
    }

    const cellBtn = e.target.closest('[data-cell-obj]');
    if (cellBtn) {
      const ds = currentDataset();
      const objId = cellBtn.dataset.cellObj;
      const obj = ds.objects.find((o) => o.id === objId);
      state.selectedObjectId = objId;
      state.passIdx = Number(cellBtn.dataset.cellPass);
      syncFlowStepFromPass(ds);
      state.matrixDetailMode = defaultDetailModeForObj(obj);
      state.matrixDetailOpen = true;
      lockPillarForObject(ds, objId);
      renderAll({ animateTokens: true });
      return;
    }

    const passBtn = e.target.closest('[data-select-pass]');
    if (passBtn) {
      stopDpPlay();
      const ds = currentDataset();
      state.passIdx = Number(passBtn.dataset.selectPass);
      state.dpSim.skew = null;
      state.dpSim.dualAiv = null;
      state.dpSim.kUnroll = null;
      syncFlowStepFromPass(ds);
      if (state.selectedObjectId) lockPillarForObject(ds, state.selectedObjectId);
      renderAll({ animateTokens: state.view === 'matrix' && state.matrixDetailOpen && state.matrixDetailMode === 'memory' });
      return;
    }

    const jumpBtn = e.target.closest('[data-jump-pass]');
    if (jumpBtn) {
      stopFlowPlay();
      const ds = currentDataset();
      state.passIdx = Number(jumpBtn.dataset.jumpPass);
      syncFlowStepFromPass(ds);
      if (state.selectedObjectId) lockPillarForObject(ds, state.selectedObjectId);
      renderAll({ animateTokens: state.view === 'memory' || (state.view === 'matrix' && state.matrixDetailMode === 'memory') });
      return;
    }

    const memBtn = e.target.closest('[data-jump-mem]');
    if (memBtn) {
      const ds = currentDataset();
      state.selectedObjectId = memBtn.dataset.jumpMem;
      state.view = 'memory';
      syncFlowStepFromPass(ds);
      lockPillarForObject(ds, state.selectedObjectId);
      renderAll();
      return;
    }

    const diagBtn = e.target.closest('[data-diag-obj]');
    if (diagBtn) {
      stopFlowPlay();
      const ds = currentDataset();
      state.selectedObjectId = diagBtn.dataset.diagObj;
      state.passIdx = Number(diagBtn.dataset.diagPass);
      syncFlowStepFromPass(ds);
      lockPillarForObject(ds, state.selectedObjectId);
      renderAll({ animateTokens: state.view === 'memory' });
      return;
    }

    const objBtn = e.target.closest('[data-select-obj]');
    if (objBtn) {
      const ds = currentDataset();
      const nextId = objBtn.dataset.selectObj;
      const togglingOff = state.selectedObjectId === nextId;
      state.selectedObjectId = togglingOff ? null : nextId;
      if (togglingOff) {
        state.lvLocked = null;
      } else {
        const obj = ds.objects.find((o) => o.id === nextId);
        if (state.view === 'matrix') {
          const fromTopo = !!objBtn.closest('#topoStage');
          if (!fromTopo) state.matrixDetailMode = defaultDetailModeForObj(obj);
          state.matrixDetailOpen = true;
        }
        lockPillarForObject(ds, nextId);
      }
      renderAll({ animateTokens: state.view === 'matrix' && state.matrixDetailMode === 'memory' });
    }
  });

  document.addEventListener('input', (e) => {
    const dpRange = e.target.closest('[data-dp-sim-range]');
    if (!dpRange) return;
    const key = dpRange.dataset.dpSimRange;
    const raw = Number(dpRange.value);
    if (key === 'headTileM') {
      const vals = [16, 32, 64];
      state.dpSim.headTileM = vals[Math.max(0, Math.min(vals.length - 1, raw))];
    } else if (key === 'slotNum') {
      state.dpSim.slotNum = Math.max(1, Math.min(3, raw));
      if (state.dpFault === 'slot_backpressure' && state.dpSim.slotNum >= 2) {
        state.dpFault = null;
      }
    }
    renderAll();
  });

  document.addEventListener('keydown', (e) => {
    const inInput = e.target.matches?.('input, select, textarea');
    if (e.key === '/' && !inInput) {
      e.preventDefault();
      $('objectSearch')?.focus();
    } else if (e.key === ' ' && !inInput && state.view === 'memory') {
      e.preventDefault();
      toggleFlowPlay();
    } else if (e.key === 'Escape') {
      closeKernelPicker();
      if (inInput) e.target.blur();
      else {
        stopFlowPlay();
        state.selectedObjectId = null;
        state.lvLocked = null;
        state.matrixDetailOpen = false;
        renderAll();
      }
    } else if (!inInput && e.key === 'ArrowLeft') {
      e.preventDefault();
      stepPass(-1);
    } else if (!inInput && e.key === 'ArrowRight') {
      e.preventDefault();
      stepPass(1);
    }
  });

  // Chrome & Cursor
  const root = document.documentElement;
  const ideFrame = document.querySelector('[data-ide-frame]');
  const explorerTopToggle = $('explorerTopToggle');
  const explorerRailToggle = document.querySelector('[data-ide-toggle="explorer"]');
  const topTermToggle = document.querySelector('[data-ide-toggle="terminal"]');

  $('themeToggle')?.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('poi-theme', next); } catch (_e) { /* ignore */ }
  });

  function syncExplorerProxy() {
    if (!explorerTopToggle || !explorerRailToggle) return;
    const open = explorerRailToggle.getAttribute('aria-expanded') !== 'false';
    explorerTopToggle.classList.toggle('is-selected', open);
    explorerTopToggle.setAttribute('aria-pressed', String(open));
  }

  explorerTopToggle?.addEventListener('click', () => {
    explorerRailToggle?.click();
    requestAnimationFrame(syncExplorerProxy);
  });
  explorerRailToggle?.addEventListener('click', () => requestAnimationFrame(syncExplorerProxy));

  $('railSearchBtn')?.addEventListener('click', () => $('objectSearch')?.focus());
  $('railDiffBtn')?.addEventListener('click', () => { stopFlowPlay(); state.view = 'ir'; renderAll(); });
  $('railTerminalBtn')?.addEventListener('click', () => topTermToggle?.click());

  ideFrame?.addEventListener('pointermove', (e) => {
    const rect = ideFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    root.style.setProperty('--ide-cursor-x', `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(2)}%`);
    root.style.setProperty('--ide-cursor-y', `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(2)}%`);
    root.style.setProperty('--ide-cursor-alpha', root.dataset.theme === 'light' ? '0.12' : '0.16');
    root.style.setProperty('--ide-dot-opacity', root.dataset.theme === 'light' ? '0.10' : '0.14');
  });

  ideFrame?.addEventListener('pointerleave', () => {
    root.style.setProperty('--ide-cursor-alpha', '0');
    root.style.setProperty('--ide-dot-opacity', '0');
  });

  syncFlowStepFromPass(currentDataset());
  syncExplorerProxy();
  renderAll();
})();
