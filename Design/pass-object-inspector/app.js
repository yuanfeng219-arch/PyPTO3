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

  const state = {
    datasetId: initialDs.id,
    passIdx: initialDs.defaultPassIdx,
    selectedObjectId: null,
    hoverObjectId: null,
    view: params.get('view') || 'memory',
    passPanelOpen: params.get('panel') === 'open' || params.has('view'),
    passPanelMax: false,
    passPanelPct: 56,
    activeFinding: null,
    hideNoOp: true,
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
    expandedNodes: new Set(),
    collapsedNodes: new Set(),
    nodeFilters: {}
  };

  let flowPlayTimer = null;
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

  function stopFlowPlay() {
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

  function glyphForEvent(kind) {
    switch (kind) {
      case 'created': return { sym: '●', cls: 'poi-glyph--created' };
      case 'mutated': return { sym: '◆', cls: 'poi-glyph--mutated' };
      case 'cloned': return { sym: '❖', cls: 'poi-glyph--cloned' };
      case 'reused': return { sym: '◈', cls: 'poi-glyph--reused' };
      case 'eliminated': return { sym: '✕', cls: 'poi-glyph--eliminated' };
      default: return { sym: '·', cls: '' };
    }
  }

  function classShortTitle(cls) {
    if (cls === 'value') return '数据值 (Tensor → Tile)';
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
        obj.label,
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
    $('stdHeaderControls').hidden = isFlow;
    const paramsRail = $('kernelParamsRail');
    if (paramsRail) paramsRail.hidden = !isFlow;
    const causesRail = $('anomalyTraceGroup');
    if (causesRail) causesRail.hidden = !isFlow;
    const stageShell = document.querySelector('.poi-stage-shell');
    if (stageShell) stageShell.classList.toggle('is-non-canvas', !isFlow);
    $('clearSelBtn').hidden = !state.selectedObjectId;
    $('toggleNoOpBtn').hidden = state.view !== 'matrix';

    const banner = $('poiFindingBanner');
    if (banner) banner.hidden = true;

    const heroTitle = $('passHeroTitle');
    const heroMetric = $('passHeroMetric');
    const heroSub = $('passHeroSub');
    if (heroTitle && heroMetric && heroSub) {
      if (state.activeFinding) {
        heroTitle.textContent = state.activeFinding.tag || 'qk_pv';
        heroMetric.textContent = state.activeFinding.symptom;
        heroSub.textContent = state.activeFinding.rootCause;
      } else {
        const scene = currentFlowScene(ds);
        const st = scene.stages[Math.min(state.flowStep, scene.stages.length - 1)];
        heroTitle.textContent = 'qk_pv';
        heroMetric.textContent = '53 → 12 MemRef · L0B 64/64K · UB 48.8/192K';
        heroSub.textContent = `_jit_l3_decode_csa · ${isFlow && st ? st.short : `P${String(passObj.idx).padStart(2, '0')} ${passObj.name}`}`;
      }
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
      const visiblePasses = state.hideNoOp ? ds.passes.filter((p) => p.changed) : ds.passes;
      passSel.innerHTML = visiblePasses.map((p) => (
        `<option value="${p.idx}">P${String(p.idx).padStart(2, '0')} · ${esc(p.name)}</option>`
      )).join('');
      if (!visiblePasses.some((p) => p.idx === passObj.idx)) {
        passSel.innerHTML = `<option value="${passObj.idx}">P${String(passObj.idx).padStart(2, '0')} · ${esc(passObj.name)}</option>` + passSel.innerHTML;
      }
      passSel.value = String(passObj.idx);
      $('toggleNoOpBtn').classList.toggle('is-selected', state.hideNoOp);
    }
  }

  function renderExplorer(ds, passObj) {
    const list = filteredObjects(ds);
    $('explorerCount').textContent = `${list.length}`;

    const groups = ['value', 'func', 'buffer'];
    const html = groups.map((cls) => {
      const items = list.filter((o) => o.cls === cls);
      if (!items.length) return '';
      const collapsed = !!state.collapsedGroups[cls];
      const rows = collapsed ? '' : items.map((obj) => {
        const res = resolveObjectAtPass(obj, passObj.idx);
        const cur = res.state || obj.events[0];
        const selected = state.selectedObjectId === obj.id;
        const spaceText = res.eliminated ? '已消除' : (res.born ? cur.space : '待生成');
        return `
          <button type="button" class="poi-obj-row ${selected ? 'is-selected' : ''} ${!res.isAlive ? 'is-inactive' : ''}" data-select-obj="${esc(obj.id)}" title="${esc(obj.role)}">
            <span class="poi-obj-name">${esc(obj.label)}</span>
            <span class="poi-pill" data-space="${esc(cur.space)}">${esc(spaceText)}</span>
          </button>
        `;
      }).join('');

      return `
        <section class="poi-group">
          <button type="button" class="poi-group-head" data-toggle-group="${cls}" aria-expanded="${!collapsed}">
            <span>${collapsed ? '▸' : '▾'} ${esc(classShortTitle(cls))}</span>
            <span>${items.length}</span>
          </button>
          <div>${rows}</div>
        </section>
      `;
    }).join('');

    $('objectList').innerHTML = html || '<p class="poi-empty-prose">无匹配对象</p>';
  }

  // ==================== STREAMLINED 2-ZONE INFINITE CANVAS ====================

  function fitFlowCamera(scene) {
    const vp = $('stageViewport');
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const padL = 248;
    const padR = 264;
    const padT = 100;
    const padB = 64;
    const w = Math.max(400, rect.width - padL - padR);
    const h = Math.max(220, rect.height - padT - padB);
    const activeModel = scene.liveness || scene.spacetime;
    const compactW = activeModel ? activeModel.worldW : 1710;
    const compactH = activeModel ? activeModel.worldH : scene.worldH;
    const scale = Math.min(1.16, Math.max(0.45, Math.min(w / compactW, h / compactH)));
    const x = Math.round(padL + (w - compactW * scale) / 2);
    const y = Math.round(padT + (h - compactH * scale) / 2);
    state.flowCam = { x, y, scale, fittedFor: state.datasetId };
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

  function renderMemoryFlowCanvas(ds, { animateTokens = false } = {}) {
    const scene = currentFlowScene(ds);
    const step = state.flowStep;
    const prevStep = state.prevFlowStep ?? step;
    const stepChanged = animateTokens || prevStep !== step;
    const { boxes, bufferSlotMap } = computeSceneBoxes(scene, ds.id, step);

    if (state.flowCam.fittedFor !== state.datasetId) {
      requestAnimationFrame(() => {
        if (state.view !== 'memory') return;
        fitFlowCamera(scene);
        applyFlowCamTransform();
      });
    }

    if (scene.liveness) {
      renderLivenessCanvas(ds, scene, animateTokens);
      return;
    }
    if (scene.spacetime) {
      renderSpacetimeCanvas(ds, scene, animateTokens);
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
    if (existingSvg && existingSvg.dataset.ds === ds.id) {
      $('flowWorldGroup').innerHTML = worldInner;
    } else {
      $('stageViewport').innerHTML = `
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

  function renderLivenessCanvas(ds, scene, animate = false) {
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
    if (existingSvg && existingSvg.dataset.ds === ds.id && existingSvg.dataset.mode === 'liveness') {
      $('flowWorldGroup').innerHTML = worldInner;
    } else {
      $('stageViewport').innerHTML = `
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

  function renderSpacetimeCanvas(ds, scene, animate = false) {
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
    if (existingSvg && existingSvg.dataset.ds === ds.id && existingSvg.dataset.mode === 'spacetime') {
      $('flowWorldGroup').innerHTML = worldInner;
    } else {
      $('stageViewport').innerHTML = `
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
    if (prevLod !== state.semanticDetailActive && state.view === 'memory') {
      renderMemoryFlowCanvas(currentDataset());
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
          renderInspector(currentDataset());
          return;
        }
        if (state.lvLocked) {
          state.lvLocked = null;
          state.selectedObjectId = null;
          applyLivenessHighlight();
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

  function renderMatrixView(ds, passObj) {
    const cols = state.hideNoOp ? ds.passes.filter((p) => p.changed) : ds.passes;
    const objs = filteredObjects(ds);
    const groups = ['value', 'func', 'buffer'];

    const colHeaders = cols.map((p) => `
      <th class="poi-matrix-col-head ${p.idx === passObj.idx ? 'is-active' : ''}">
        <button type="button" class="poi-col-btn" data-select-pass="${p.idx}" title="P${String(p.idx).padStart(2, '0')} ${esc(p.name)}">
          <span class="poi-col-short">${esc(shortPassName(p.name))}</span>
          <span class="poi-col-idx">${String(p.idx).padStart(2, '0')}</span>
        </button>
      </th>
    `).join('');

    const bodyRows = groups.map((cls) => {
      const items = objs.filter((o) => o.cls === cls);
      if (!items.length) return '';
      const sec = `<tr class="poi-matrix-section-row"><td colspan="${cols.length + 1}">${esc(classShortTitle(cls))}</td></tr>`;
      const rows = items.map((obj) => {
        const isSel = state.selectedObjectId === obj.id;
        const cells = cols.map((p) => {
          const res = resolveObjectAtPass(obj, p.idx);
          const line = res.isAlive ? `<span class="poi-lifeline" data-space="${esc(res.state?.space || '')}"></span>` : '';
          const g = res.exactEvent ? glyphForEvent(res.exactEvent.kind) : null;
          const glyph = g ? `<span class="poi-glyph ${g.cls}">${g.sym}</span>` : '';
          return `
            <td class="poi-matrix-cell ${p.idx === passObj.idx ? 'is-active-col' : ''}">
              <button type="button" class="poi-cell-btn" data-cell-obj="${esc(obj.id)}" data-cell-pass="${p.idx}" title="${esc(res.exactEvent?.note || obj.label)}">${line}${glyph}</button>
            </td>
          `;
        }).join('');
        return `
          <tr class="poi-matrix-row ${isSel ? 'is-selected' : ''}">
            <td class="poi-matrix-row-head">
              <button type="button" class="poi-row-btn" data-select-obj="${esc(obj.id)}">
                <span class="poi-row-label">${esc(obj.label)}</span>
              </button>
            </td>
            ${cells}
          </tr>
        `;
      }).join('');
      return sec + rows;
    }).join('');

    $('stageViewport').innerHTML = `
      <div class="poi-matrix-wrap">
        <table class="poi-matrix-table">
          <thead><tr><th class="poi-matrix-corner">对象 \\ Pass</th>${colHeaders}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </div>
    `;
  }

  function renderTopologyView(ds, passObj) {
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
    $('stageViewport').innerHTML = `
      <div class="poi-topo-stage" id="topoStage">
        <svg class="poi-topo-svg" viewBox="0 0 1220 360">
          <g id="topoTransformGroup" transform="translate(${x}, ${y}) scale(${scale})">${edgesSvg}${nodesSvg}</g>
        </svg>
      </div>
    `;
  }

  function renderIrDiffView(ds, passObj) {
    const pIdx = passObj.idx;
    const selObj = ds.objects.find((o) => o.id === state.selectedObjectId);
    const beforeLines = [];
    const afterLines = [];

    if (selObj) {
      const res = resolveObjectAtPass(selObj, pIdx);
      const ev = res.exactEvent || res.state || selObj.events[0];
      beforeLines.push(`# ${selObj.label} (改写前)\n${ev.irBefore}`);
      afterLines.push(`# ${selObj.label} @ P${String(ev.pass).padStart(2, '0')}\n${ev.irAfter}`);
    } else {
      const touched = ds.objects
        .map((o) => ({ obj: o, ev: o.events.find((e) => e.pass === pIdx) }))
        .filter((x) => x.ev);
      if (touched.length) {
        touched.forEach(({ obj, ev }) => {
          beforeLines.push(`# ${obj.label}\n${ev.irBefore}\n`);
          afterLines.push(`# ${obj.label}\n${ev.irAfter}\n`);
        });
      } else {
        beforeLines.push(`# P${String(pIdx).padStart(2, '0')} ${passObj.name} 无结构改写`);
        afterLines.push('# 与上一快照保持一致');
      }
    }

    $('stageViewport').innerHTML = `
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
          </div>
        </section>

        ${touched.length ? `
          <section class="poi-insp-section">
            <span class="poi-insp-kicker">本步变更对象</span>
            <div class="poi-event-list">
              ${touched.map(({ obj, ev }) => `
                <button type="button" class="poi-event-btn" data-select-obj="${esc(obj.id)}">
                  <span class="poi-event-pass">${esc(obj.label)}</span>
                  <span class="poi-pill" data-space="${esc(ev.space)}">${esc(ev.space)}</span>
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
        <h3 class="poi-insp-title">${esc(selObj.label)}</h3>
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
    $('statusSelection').textContent = selObj ? `已选: ${selObj.label} (Esc 取消)` : '滚轮缩放 · 拖拽平移 · 点击节点查看详情';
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
      else if (state.view === 'matrix') renderMatrixView(ds, passObj);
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
    const list = state.hideNoOp ? ds.passes.filter((p) => p.changed) : ds.passes;
    const pos = Math.max(0, list.findIndex((p) => p.idx >= state.passIdx));
    const next = list[Math.max(0, Math.min(list.length - 1, pos + delta))];
    if (next) {
      state.passIdx = next.idx;
      syncFlowStepFromPass(ds);
      renderAll();
    }
  }

  function syncBottomPassPanelLayout() {
    const panel = $('bottomPassPanel');
    const splitter = $('passSplitHandle');
    const swim = $('swimlaneHost');
    const toggleBtn = $('passPanelToggleBtn');
    const maxBtn = $('passPanelMaxBtn');
    if (panel) {
      panel.hidden = !state.passPanelOpen;
      panel.classList.toggle('is-maximized', state.passPanelOpen && state.passPanelMax);
      panel.style.flex = state.passPanelMax ? '1 1 100%' : `0 0 ${state.passPanelPct}%`;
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

  $('targetSelect').addEventListener('change', (e) => {
    stopFlowPlay();
    const nextDs = datasets.find((d) => d.id === e.target.value) || datasets[0];
    state.datasetId = nextDs.id;
    state.passIdx = nextDs.defaultPassIdx;
    state.flowStep = currentFlowScene(nextDs).stages.length - 1;
    state.selectedObjectId = null;
    state.hoverObjectId = null;
    prevTokenCoords = new Map();
    state.flowCam.fittedFor = '';
    renderAll();
  });

  $('passSelect').addEventListener('change', (e) => {
    state.passIdx = Number(e.target.value) || 0;
    syncFlowStepFromPass(currentDataset());
    renderAll();
  });

  $('prevPassBtn').addEventListener('click', () => stepPass(-1));
  $('nextPassBtn').addEventListener('click', () => stepPass(1));
  $('flowPlayBtn').addEventListener('click', () => toggleFlowPlay());
  $('flowZoomFit').addEventListener('click', () => {
    state.expandedNodes.clear();
    state.collapsedNodes.clear();
    state.semanticDetailActive = false;
    fitFlowCamera(currentFlowScene(currentDataset()));
    applyFlowCamTransform();
    renderMemoryFlowCanvas(currentDataset());
  });

  $('toggleNoOpBtn').addEventListener('click', () => {
    state.hideNoOp = !state.hideNoOp;
    renderAll();
  });

  $('clearSelBtn').addEventListener('click', () => {
    state.selectedObjectId = null;
    renderAll();
  });

  $('objectSearch').addEventListener('input', (e) => {
    state.search = e.target.value || '';
    renderAll();
  });

  document.querySelectorAll('[data-view-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      stopFlowPlay();
      state.view = tab.dataset.viewTab || 'memory';
      if (state.view === 'memory') syncFlowStepFromPass(currentDataset());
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

    const groupBtn = e.target.closest('[data-toggle-group]');
    if (groupBtn) {
      const g = groupBtn.dataset.toggleGroup;
      state.collapsedGroups[g] = !state.collapsedGroups[g];
      renderExplorer(currentDataset(), currentPassObj(currentDataset()));
      return;
    }

    const cellBtn = e.target.closest('[data-cell-obj]');
    if (cellBtn) {
      state.selectedObjectId = cellBtn.dataset.cellObj;
      state.passIdx = Number(cellBtn.dataset.cellPass);
      syncFlowStepFromPass(currentDataset());
      renderAll();
      return;
    }

    const passBtn = e.target.closest('[data-select-pass]');
    if (passBtn) {
      state.passIdx = Number(passBtn.dataset.selectPass);
      syncFlowStepFromPass(currentDataset());
      renderAll();
      return;
    }

    const jumpBtn = e.target.closest('[data-jump-pass]');
    if (jumpBtn) {
      stopFlowPlay();
      state.passIdx = Number(jumpBtn.dataset.jumpPass);
      syncFlowStepFromPass(currentDataset());
      renderAll({ animateTokens: state.view === 'memory' });
      return;
    }

    const memBtn = e.target.closest('[data-jump-mem]');
    if (memBtn) {
      state.selectedObjectId = memBtn.dataset.jumpMem;
      state.view = 'memory';
      syncFlowStepFromPass(currentDataset());
      renderAll();
      return;
    }

    const diagBtn = e.target.closest('[data-diag-obj]');
    if (diagBtn) {
      stopFlowPlay();
      state.selectedObjectId = diagBtn.dataset.diagObj;
      state.passIdx = Number(diagBtn.dataset.diagPass);
      syncFlowStepFromPass(currentDataset());
      renderAll({ animateTokens: state.view === 'memory' });
      return;
    }

    const objBtn = e.target.closest('[data-select-obj]');
    if (objBtn) {
      const nextId = objBtn.dataset.selectObj;
      state.selectedObjectId = state.selectedObjectId === nextId ? null : nextId;
      renderAll();
    }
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
      if (inInput) e.target.blur();
      else {
        stopFlowPlay();
        state.selectedObjectId = null;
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
