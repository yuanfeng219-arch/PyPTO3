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
    hideNoOp: true,
    search: '',
    collapsedGroups: { value: false, func: false, buffer: false },
    topoTransform: { x: 24, y: 24, scale: 1 },
    flowStep: 5, // Landed full-pipeline stage (1..6 -> index 5)
    flowPlaying: false,
    flowCam: { x: 20, y: 12, scale: 0.85, fittedFor: '' },
    semanticDetailActive: false,
    expandedNodes: new Set(),
    collapsedNodes: new Set(),
    nodeFilters: {}
  };

  let flowPlayTimer = null;
  let tokenAnimRaf = null;
  let prevTokenCoords = new Map();

  function currentDataset() {
    return datasets.find((d) => d.id === state.datasetId) || datasets[0];
  }

  function currentFlowScene(ds) {
    return flowScenes[ds.id] || flowScenes.paged_attention;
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
    if (btn) btn.textContent = '▶ 演化';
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
    if (btn) btn.textContent = '⏸ 暂停';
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
    $('flowHeaderControls').hidden = !isFlow;
    $('flowCamControls').hidden = !isFlow;
    $('stdHeaderControls').hidden = isFlow;
    $('clearSelBtn').hidden = !state.selectedObjectId;
    $('toggleNoOpBtn').hidden = state.view !== 'matrix';

    if (isFlow) {
      const scene = currentFlowScene(ds);
      $('flowStagePills').innerHTML = scene.stages.map((st) => {
        const active = st.step === state.flowStep;
        return `<button type="button" class="poi-stage-pill ${active ? 'is-active' : ''}" role="tab" aria-selected="${active}" data-flow-step="${st.step}" title="${esc(st.note)}">${esc(st.short)}</button>`;
      }).join('');
      const playBtn = $('flowPlayBtn');
      if (playBtn) playBtn.textContent = state.flowPlaying ? '⏸ 暂停' : '▶ 演化';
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
    const w = Math.max(400, rect.width - 32);
    const h = Math.max(280, rect.height - 28);
    const scale = Math.min(1.12, Math.max(0.42, Math.min(w / scene.worldW, h / scene.worldH)));
    const x = Math.round((rect.width - scene.worldW * scale) / 2);
    const y = Math.max(8, Math.round((rect.height - scene.worldH * scale) / 2));
    state.flowCam = { x, y, scale, fittedFor: state.datasetId };
  }

  function getNodeSlotItems(dsId, nodeId) {
    const key = slotDetailsMap[dsId] ? dsId : (dsId === 'csa_merge_pack' ? 'csa_merge' : dsId);
    const group = slotDetailsMap[key];
    if (!group) return [];
    const items = group[nodeId] || (nodeId === 'cm.sm' ? group['cm.rest'] : null) || (nodeId === 'm.v149' ? group['m.v133'] : null);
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

  function computeSceneBoxes(scene, dsId) {
    const boxes = new Map();
    (scene.dagNodes || []).forEach((dn) => {
      boxes.set(dn.id, { x: dn.x, y: dn.y, w: dn.w, h: dn.h, baseH: dn.h, objId: dn.objId });
    });
    (scene.tensorNodes || []).forEach((tn) => {
      boxes.set(tn.id, { x: tn.x, y: tn.y, w: tn.w, h: tn.h, baseH: tn.h, objId: tn.objId });
    });
    scene.computeNodes.forEach((cn) => {
      boxes.set(cn.id, { x: cn.x, y: cn.y, w: cn.w, h: cn.h, baseH: cn.h, objId: cn.objId });
    });
    (scene.pipeNodes || []).forEach((pn) => {
      boxes.set(pn.id, { x: pn.x, y: pn.y, w: pn.w, h: pn.h, baseH: pn.h, objId: pn.objId });
    });

    let rawOffsetY = 0;
    (scene.rawNodes || []).forEach((rn) => {
      const items = getNodeSlotItems(dsId, rn.id);
      const expanded = isNodeExpanded(dsId, rn.id);
      const extraH = expanded ? calcExpandedExtraH(items, rn.w) : 0;
      boxes.set(rn.id, {
        x: rn.x, y: rn.y + rawOffsetY, w: rn.w, h: rn.h + extraH,
        baseH: rn.h, expanded, items, objId: rn.objId
      });
      rawOffsetY += extraH;
    });

    let mergeOffsetY = 0;
    (scene.mergeNodes || []).forEach((mn) => {
      const items = getNodeSlotItems(dsId, mn.id);
      const expanded = isNodeExpanded(dsId, mn.id);
      const extraH = expanded ? calcExpandedExtraH(items, mn.w, true) : 0;
      boxes.set(mn.id, {
        x: mn.x, y: mn.y + mergeOffsetY, w: mn.w, h: mn.h + extraH,
        baseH: mn.h, expanded, items, objId: mn.objId
      });
      mergeOffsetY += extraH;
    });

    const bufferSlotMap = new Map();
    scene.buffers.forEach((buf) => {
      boxes.set(buf.id, { x: buf.x, y: buf.y, w: buf.w, h: buf.h, baseH: buf.h, objId: buf.objId });
      const padX = 12;
      const innerW = buf.w - padX * 2;
      if (buf.vertical) {
        const topY = buf.y + 42;
        const gap = 8;
        const availH = buf.h - 54 - gap * (buf.slots.length - 1);
        const rowH = Math.floor(availH / buf.slots.length);
        const list = buf.slots.map((sl, i) => {
          const rect = { ...sl, x: buf.x + padX, y: topY + i * (rowH + gap), w: innerW, h: rowH, baseH: rowH, bankId: buf.id, bankX: buf.x, bankY: buf.y, bankH: buf.h, slotIdx: i, isHorizontalBank: false };
          boxes.set(sl.id, rect);
          return rect;
        });
        bufferSlotMap.set(buf.id, list);
      } else {
        const sy = buf.y + 40;
        const sh = buf.h - 52;
        const gap = 8;
        const usableW = innerW - gap * (buf.slots.length - 1);
        let cx = buf.x + padX;
        const list = buf.slots.map((sl, i) => {
          const sw = Math.floor(usableW * (sl.wPct || (1 / buf.slots.length)));
          const rect = { ...sl, x: cx, y: sy, w: sw, h: sh, baseH: sh, bankId: buf.id, bankX: buf.x, bankY: buf.y, bankH: buf.h, slotIdx: i, isHorizontalBank: true };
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
    const { boxes, bufferSlotMap } = computeSceneBoxes(scene, ds.id);

    if (state.flowCam.fittedFor !== state.datasetId) {
      requestAnimationFrame(() => {
        if (state.view !== 'memory') return;
        fitFlowCamera(scene);
        applyFlowCamTransform();
      });
    }

    const focusId = state.hoverObjectId || state.selectedObjectId;
    const isHot = (objId) => !!(focusId && objId === focusId);

    const zonesSvg = scene.zones.map((z) => `
      <g transform="translate(${z.x}, ${z.y})">
        <text class="poi-zone-kicker" x="0" y="10">${esc(z.kicker)}</text>
        <text class="poi-zone-title" x="0" y="28">${esc(z.title)}</text>
      </g>
    `).join('');

    const kernelsSvg = scene.kernels.map((k) => `
      <g>
        <rect class="poi-kernel-box" x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="14"></rect>
        <text class="poi-kernel-label" x="${k.x + 16}" y="${k.y + 24}">${esc(step === 0 && scene.kernels.length > 1 ? '前端混合计算域 (待拆分)' : k.title)}</text>
      </g>
    `).join('');

    // Col 0: Vertical Compute DAG (lab-tour-demo-v3 legend-skin visual grammar)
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

    // Build distributed port offsets so multiple links leaving/entering a node never overlap on 1 pixel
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

    const dagLinksList = scene.dagToValueLinks || [];
    const dagPorts = buildPortMaps(dagLinksList);
    const dagToValSvg = dagLinksList.map((lk, idx) => {
      const a = boxes.get(lk.from);
      const b = boxes.get(lk.to);
      if (!a || !b) return '';
      const x1 = a.x + a.w;
      const y1 = portY(a, dagPorts.outMap.get(lk.from), idx);
      const x2 = b.x - 3;
      const y2 = portY(b, dagPorts.inMap.get(lk.to), idx);
      const dx = (x2 - x1) * 0.48;
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      const hot = isHot(lk.objId);
      return `
        <g class="poi-link-group ${hot ? 'is-hot' : ''}" data-link-obj="${esc(lk.objId)}" data-space="${esc(lk.space)}">
          <path class="poi-link-line" d="${d}" marker-end="url(#poiFlowArrow)"></path>
          <circle class="poi-link-port" cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="2.2"></circle>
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
      // Data card (tensor / state / mid) with subtle 4xN matrix-grid texture from graph.html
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

    // Smart Obstacle-Free Links across all stages (corridor routing for interior horizontal SRAM slots)
    const mainPorts = buildPortMaps(scene.links);
    let corridorLaneIdx = 0;
    const linksSvg = scene.links.map((lk, idx) => {
      const future = lk.minStep && step < lk.minStep;
      const a = boxes.get(lk.from);
      const b = boxes.get(lk.to);
      if (!a || !b) return '';
      const x1 = a.x + a.w;
      const y1 = portY(a, mainPorts.outMap.get(lk.from), idx);
      let d = '';

      // If target is an interior slot of a horizontal SRAM bank (e.g. s.mat20, s.matpv) OR a right-side bank (s.acc24),
      // route cleanly through the open vertical & horizontal corridor instead of cutting across sibling cards!
      const isRightSideBank = b.bankId === 'b.Acc';
      const isInteriorHorizSlot = b.isHorizontalBank && b.slotIdx > 0;
      if (isInteriorHorizSlot || isRightSideBank) {
        corridorLaneIdx += 1;
        const gutterX = a.x + a.w + 18 + (corridorLaneIdx % 3) * 10;
        const targetX = b.x + b.w / 2;
        if (isRightSideBank) {
          // Route cleanly in the open horizontal gap below b.Left & b.Acc (y = bankY + bankH + 10)
          const corrY = b.bankY + b.bankH + 10;
          d = roundedPolyPath([
            [x1, y1],
            [gutterX, y1],
            [gutterX, corrY],
            [targetX, corrY],
            [targetX, b.y + b.h + 3]
          ], 9);
        } else {
          // Route cleanly along the open gap just below b.Mat (or above if top-most)
          const useTop = b.slotIdx === 1;
          const corrY = useTop ? (b.bankY - 9) : (b.bankY + b.bankH + 6);
          const entryY = useTop ? (b.y - 3) : (b.y + b.h + 3);
          d = roundedPolyPath([
            [x1, y1],
            [gutterX, y1],
            [gutterX, corrY],
            [targetX, corrY],
            [targetX, entryY]
          ], 9);
        }
      } else {
        const x2 = b.x - 3;
        const y2 = portY(b, mainPorts.inMap.get(lk.to), idx);
        const dx = Math.min(72, Math.max(24, (x2 - x1) * 0.46));
        d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      }

      const hot = isHot(lk.objId);
      return `
        <g class="poi-link-group ${future ? 'is-hidden' : ''} ${hot ? 'is-hot' : ''}" data-link-obj="${esc(lk.objId)}" data-space="${esc(lk.space)}">
          <path class="poi-link-line" d="${d}" marker-end="url(#poiFlowArrow)"></path>
          <circle class="poi-link-port" cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="2.2"></circle>
        </g>
      `;
    }).join('');

    // Global DDR Tensor Container & Cards (shows a 4x4 matrix with 1 highlighted Tile slice carved out)
    let tensorBoxSvg = '';
    if (scene.tensorBox) {
      const tb = scene.tensorBox;
      tensorBoxSvg = `
        <g class="poi-tensor-group">
          <rect class="poi-tensor-box" x="${tb.x}" y="${tb.y}" width="${tb.w}" height="${tb.baseH}" rx="12"></rect>
          <line class="poi-memplan-header-sep" x1="${tb.x}" y1="${tb.y + 30}" x2="${tb.x + tb.w}" y2="${tb.y + 30}"></line>
          <text class="poi-memplan-col-title" x="${tb.x + 14}" y="${tb.y + 20}">${esc(tb.title)}</text>
        </g>
      `;
    }

    const tensorNodesSvg = (scene.tensorNodes || []).map((tn) => {
      const hot = isHot(tn.objId);
      const [sr, sc] = tn.sliceCell || [0, 0];
      const gx0 = 10;
      const gy0 = Math.round((tn.h - 27) / 2);
      let miniGrid = '';
      for (let r = 0; r < 4; r += 1) {
        for (let c = 0; c < 4; c += 1) {
          const isSlice = r === sr && c === sc;
          miniGrid += `<rect class="poi-tnode-cell ${isSlice ? 'is-slice' : ''}" x="${gx0 + c * 7}" y="${gy0 + r * 7}" width="5.5" height="5.5" rx="1"></rect>`;
        }
      }
      return `
        <g class="poi-tnode ${hot ? 'is-hot' : ''}" transform="translate(${tn.x}, ${tn.y})" data-flow-obj="${esc(tn.objId)}">
          <rect class="poi-tnode-bg" width="${tn.w}" height="${tn.h}" rx="7"></rect>
          ${miniGrid}
          <text class="poi-tnode-title" x="44" y="21">${esc(tn.title)}</text>
          <text class="poi-tnode-shape" x="44" y="37">${esc(tn.shape)}</text>
          <text class="poi-tnode-mem" x="44" y="${tn.h - 7}">${esc(tn.mem)}</text>
        </g>
      `;
    }).join('');

    const tensorLinksList = scene.tensorToTileLinks || [];
    const tensorPorts = buildPortMaps(tensorLinksList);
    const tensorToTileSvg = tensorLinksList.map((lk, idx) => {
      const a = boxes.get(lk.from);
      const b = boxes.get(lk.to);
      if (!a || !b) return '';
      const x1 = a.x + a.w;
      const y1 = portY(a, tensorPorts.outMap.get(lk.from), idx);
      const x2 = b.x - 3;
      const y2 = portY(b, tensorPorts.inMap.get(lk.to), idx);
      const dx = (x2 - x1) * 0.48;
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const hot = isHot(lk.objId);
      const labelW = lk.sliceLabel ? Math.max(36, lk.sliceLabel.length * 6.5 + 10) : 0;
      return `
        <g class="poi-link-group ${hot ? 'is-hot' : ''}" data-link-obj="${esc(lk.objId)}" data-space="${esc(lk.space)}">
          <path class="poi-link-line" d="${d}" marker-end="url(#poiFlowArrow)"></path>
          <circle class="poi-link-port" cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="2.2"></circle>
          ${lk.sliceLabel ? `
            <rect class="poi-slice-badge-bg" x="${(mx - labelW / 2).toFixed(1)}" y="${(my - 8).toFixed(1)}" width="${labelW.toFixed(1)}" height="16" rx="8"></rect>
            <text class="poi-slice-badge-txt" x="${mx.toFixed(1)}" y="${(my + 3.2).toFixed(1)}" text-anchor="middle">${esc(lk.sliceLabel)}</text>
          ` : ''}
        </g>
      `;
    }).join('');

    // Pipeline Double-Buffering Container (P32 / P30: 1 -> 2 Ping/Pong Fission)
    let pipeBoxSvg = '';
    if (scene.pipeBox) {
      const pb = scene.pipeBox;
      pipeBoxSvg = `
        <g class="poi-pipe-group ${step < 2 ? 'is-future' : ''}">
          <rect class="poi-pipe-box" x="${pb.x}" y="${pb.y}" width="${pb.w}" height="${pb.baseH}" rx="12"></rect>
          <line class="poi-memplan-header-sep" x1="${pb.x}" y1="${pb.y + 30}" x2="${pb.x + pb.w}" y2="${pb.y + 30}"></line>
          <text class="poi-memplan-col-title" x="${pb.x + 16}" y="${pb.y + 20}">${esc(pb.title)}</text>
        </g>
      `;
    }

    const pipeNodesSvg = (scene.pipeNodes || []).map((pn) => {
      const future = step < 2;
      const hot = isHot(pn.objId);
      const isSplit = pn.kind === 'ping' || pn.kind === 'pong';
      const tagW = isSplit ? 44 : 58;
      return `
        <g class="poi-pnode poi-pnode--${esc(pn.kind)} ${future ? 'is-future' : ''} ${hot ? 'is-hot' : ''}" transform="translate(${pn.x}, ${pn.y})" data-flow-obj="${esc(pn.objId)}">
          <rect class="poi-pnode-bg" width="${pn.w}" height="${pn.h}" rx="6"></rect>
          <text class="poi-pnode-title" x="12" y="${pn.h / 2 + 4}">${esc(pn.title)}</text>
          <rect class="poi-pnode-tag-bg" x="${pn.w - tagW - 8}" y="${(pn.h - 18) / 2}" width="${tagW}" height="18" rx="9"></rect>
          <text class="poi-pnode-tag-txt" x="${pn.w - tagW / 2 - 8}" y="${pn.h / 2 + 3.5}" text-anchor="middle">${esc(pn.tag)}</text>
        </g>
      `;
    }).join('');

    // Unified Memory Planning Container (wraps Stage 2 Initial Alloc + Stage 3 Reuse Merge)
    let memPlanSvg = '';
    if (scene.memPlanBox) {
      const mp = scene.memPlanBox;
      let maxBottom = mp.y + mp.baseH;
      (scene.rawNodes || []).forEach((rn) => {
        const b = boxes.get(rn.id);
        if (b) maxBottom = Math.max(maxBottom, b.y + b.h + 16);
      });
      (scene.mergeNodes || []).forEach((mn) => {
        const b = boxes.get(mn.id);
        if (b) maxBottom = Math.max(maxBottom, b.y + b.h + 16);
      });
      const mpH = maxBottom - mp.y;
      memPlanSvg = `
        <g class="poi-memplan-group">
          <rect class="poi-memplan-box" x="${mp.x}" y="${mp.y}" width="${mp.w}" height="${mpH}" rx="12"></rect>
          <line class="poi-memplan-header-sep" x1="${mp.x}" y1="${mp.y + 30}" x2="${mp.x + mp.w}" y2="${mp.y + 30}"></line>
          <line class="poi-memplan-divider" x1="${mp.dividerX}" y1="${mp.y + 34}" x2="${mp.dividerX}" y2="${mp.y + mpH - 12}"></line>
          <text class="poi-memplan-col-title" x="${mp.x + 20}" y="${mp.y + 20}">${esc(mp.leftTitle)}</text>
          <text class="poi-memplan-arrow" x="${mp.dividerX}" y="${mp.y + 20}" text-anchor="middle">→</text>
          <text class="poi-memplan-col-title" x="${mp.dividerX + 36}" y="${mp.y + 20}">${esc(mp.rightTitle)}</text>
        </g>
      `;
    }

    // Stage 1: Tensor / Tile Value Cards (Object ①: pure single-Tile symbol on line 1, op source subtle on line 2)
    const computeSvg = scene.computeNodes.map((cn) => {
      const hot = isHot(cn.objId);
      return `
        <g class="poi-valnode ${hot ? 'is-hot' : ''}" transform="translate(${cn.x}, ${cn.y})" data-flow-obj="${esc(cn.objId)}">
          <rect class="poi-valnode-bg" width="${cn.w}" height="${cn.h}" rx="8"></rect>
          <rect class="poi-valnode-dot" x="10" y="14" width="6" height="6" rx="1.5" transform="rotate(45 13 17)"></rect>
          <text class="poi-valnode-val" x="24" y="22">${esc(cn.valName)}</text>
          <text class="poi-valnode-shape" x="${cn.w - 12}" y="22" text-anchor="end">${esc(cn.shape)}</text>
          <text class="poi-cnode-ops" x="12" y="44">${esc(cn.opChain)}</text>
        </g>
      `;
    }).join('');

    // Stage 2: Raw Allocation Cards (Object ② left: dashed unpinned MemRef request + blue tile block matrix)
    const rawSvg = (scene.rawNodes || []).map((rn) => {
      const box = boxes.get(rn.id) || { x: rn.x, y: rn.y, w: rn.w, h: rn.h, baseH: rn.h, expanded: false, items: [] };
      const future = step < 3;
      const overflow = step === 3 && rn.overflow;
      const hot = isHot(rn.objId);
      const count = box.items.length;
      const toggleSvg = count > 0 ? `
        <g class="poi-expand-pill" data-toggle-expand="${esc(rn.id)}" transform="translate(${box.w - 58}, 7)">
          <rect class="poi-expand-pill-bg" width="50" height="18" rx="9"></rect>
          <text class="poi-expand-pill-txt" x="25" y="12.5" text-anchor="middle">${count} ${box.expanded ? '▴' : '▾'}</text>
        </g>
      ` : '';
      const detailSvg = box.expanded ? `
        <line class="poi-expand-sep" x1="10" y1="${box.baseH}" x2="${box.w - 10}" y2="${box.baseH}"></line>
        <g class="poi-tile-grid">${renderTileBlocksSvg(rn.id, box.items, box.w, box.baseH + 8, rn.space)}</g>
      ` : '';
      return `
        <g class="poi-alloc-card ${future ? 'is-future' : ''} ${overflow ? 'is-overflow' : ''} ${hot ? 'is-hot' : ''} ${box.expanded ? 'is-expanded' : ''}" transform="translate(${box.x}, ${box.y})" data-flow-obj="${esc(rn.objId)}">
          <rect class="poi-alloc-bg" width="${box.w}" height="${box.h}" rx="6"></rect>
          <text class="poi-cnode-val" x="12" y="${box.baseH > 46 ? 21 : 18}">${esc(rn.title)}</text>
          <text class="${overflow ? 'poi-bank-warn' : 'poi-cnode-shape'}" x="12" y="${box.baseH - 9}">${esc(rn.meta)}</text>
          ${toggleSvg}
          ${detailSvg}
        </g>
      `;
    }).join('');

    // Stage 3: Reuse Merge Cards (Object ② right: solid card + top colored space bar + grouped host-slot buckets)
    const mergeSvg = (scene.mergeNodes || []).map((mn) => {
      const box = boxes.get(mn.id) || { x: mn.x, y: mn.y, w: mn.w, h: mn.h, baseH: mn.h, expanded: false, items: [] };
      const future = step < 4;
      const hot = isHot(mn.objId);
      const count = box.items.length;
      const targetCount = count > 0 ? groupItemsByTarget(box.items).length : 0;
      const pillLabel = count > 0 ? `${count}→${targetCount} ${box.expanded ? '▴' : '▾'}` : '';
      const pillW = Math.max(54, pillLabel.length * 6.5 + 12);
      const toggleSvg = count > 0 ? `
        <g class="poi-expand-pill" data-toggle-expand="${esc(mn.id)}" transform="translate(${box.w - pillW - 8}, 8)">
          <rect class="poi-expand-pill-bg" width="${pillW}" height="18" rx="9"></rect>
          <text class="poi-expand-pill-txt" x="${pillW / 2}" y="12.5" text-anchor="middle">${pillLabel}</text>
        </g>
      ` : '';
      const detailSvg = box.expanded ? `
        <line class="poi-expand-sep" x1="10" y1="${box.baseH}" x2="${box.w - 10}" y2="${box.baseH}"></line>
        <g class="poi-tile-grid">${renderMergeBucketsSvg(mn.id, box.items, box.w, box.baseH + 8, mn.space)}</g>
      ` : '';
      return `
        <g class="poi-reuse-card ${future ? 'is-unbound' : ''} ${hot ? 'is-hot' : ''} ${box.expanded ? 'is-expanded' : ''}" data-space="${esc(mn.space)}" transform="translate(${box.x}, ${box.y})" data-flow-obj="${esc(mn.objId)}">
          <rect class="poi-reuse-bg" width="${box.w}" height="${box.h}" rx="6"></rect>
          <rect class="poi-reuse-bar" x="1" y="1" width="${box.w - 2}" height="3" rx="1.5"></rect>
          <text class="poi-bslot-name" x="12" y="${box.baseH > 46 ? 22 : 19}">${esc(mn.title)}</text>
          <text class="poi-bslot-items" x="12" y="${box.baseH - 9}">${esc(mn.rule)}</text>
          ${toggleSvg}
          ${detailSvg}
        </g>
      `;
    }).join('');

    // Stage 4: Physical On-Chip SRAM Buffers (Object ③: hardware bank + capacity meter + address blocks)
    const buffersSvg = scene.buffers.map((buf) => {
      const slots = bufferSlotMap.get(buf.id) || [];
      const unbound = step < 5;
      const isRawOverflow = step === 3 && buf.rawKiB > buf.budgetKiB;
      const metaText = step < 3
        ? `预算 ${buf.budgetKiB} KiB`
        : (step === 3 ? buf.rawSummary : buf.finalSummary);
      const usedKiB = step < 3 ? 0 : (step === 3 ? buf.rawKiB : buf.finalKiB);
      const pct = Math.min(1, Math.max(0, usedKiB / (buf.budgetKiB || 1)));
      const meterW = buf.w - 28;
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
          <rect class="poi-bank-bg" x="${buf.x}" y="${buf.y}" width="${buf.w}" height="${buf.h}" rx="6"></rect>
          <text class="poi-bank-title" x="${buf.x + 14}" y="${buf.y + 20}">${esc(buf.name)}</text>
          <text class="${isRawOverflow ? 'poi-bank-warn' : 'poi-bank-meta'}" x="${buf.x + buf.w - 14}" y="${buf.y + 20}" text-anchor="end">${esc(metaText)}</text>
          <rect class="poi-bank-meter-track" x="${buf.x + 14}" y="${buf.y + 28}" width="${meterW}" height="4" rx="2"></rect>
          <rect class="poi-bank-meter-fill ${isRawOverflow ? 'is-overflow' : ''}" x="${buf.x + 14}" y="${buf.y + 28}" width="${fillW}" height="4" rx="2"></rect>
          ${slotsSvg}
        </g>
      `;
    }).join('');

    // Stage 5: Execution-Time Hardware Buffer Memory Lifetime (Horizontal = Execution Time μs, Vertical = Hardware Buffers)
    let lifetimeSvg = '';
    if (scene.lifetime) {
      const lt = scene.lifetime;
      const ltUnbound = step < 4;
      const headerH = 42;
      const padB = 12;
      const plotX = lt.x + lt.labelW;
      const plotW = lt.w - lt.labelW - 16;
      const totalUs = lt.totalUs || 48;
      const laneCount = lt.lanes.length;
      const laneH = (lt.h - headerH - padB) / Math.max(1, laneCount);

      // Vertical execution-time gridlines + μs ticks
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

      // Connector lines from each physical SRAM bank to its first lifetime lane
      const bankLinks = [];
      const seenBuf = new Set();
      lt.lanes.forEach((ln, idx) => {
        if (!ln.fromBuf || seenBuf.has(ln.fromBuf)) return;
        seenBuf.add(ln.fromBuf);
        const bBox = boxes.get(ln.fromBuf);
        if (!bBox) return;
        const x1 = bBox.x + bBox.w;
        const y1 = bBox.y + bBox.h / 2;
        const x2 = lt.x;
        const y2 = lt.y + headerH + idx * laneH + laneH / 2;
        const dx = (x2 - x1) * 0.5;
        bankLinks.push(`<path class="poi-lt-bridge" d="M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}"></path>`);
      });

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
          const bw = Math.max(16, (eFrac - sFrac) * plotW);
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
            <circle class="poi-lt-dot" cx="${lt.x + 14}" cy="${(ly + laneH / 2).toFixed(1)}" r="3.2"></circle>
            <text class="poi-lt-slot" x="${lt.x + 24}" y="${(ly + laneH / 2 - 1).toFixed(1)}">${esc(ln.slot)}</text>
            <text class="poi-lt-addr" x="${lt.x + 24}" y="${(ly + laneH / 2 + 11).toFixed(1)}">${esc(ln.addr)}</text>
            ${barsSvg}
          </g>
        `;
      }).join('');

      lifetimeSvg = `
        <g class="poi-lt-panel ${ltUnbound ? 'is-unbound' : ''}">
          ${bankLinks.join('')}
          <rect class="poi-lt-box" x="${lt.x}" y="${lt.y}" width="${lt.w}" height="${lt.h}" rx="10"></rect>
          <line class="poi-memplan-header-sep" x1="${lt.x}" y1="${lt.y + headerH}" x2="${lt.x + lt.w}" y2="${lt.y + headerH}"></line>
          <line class="poi-lt-axis-sep" x1="${plotX}" y1="${lt.y}" x2="${plotX}" y2="${lt.y + lt.h}"></line>
          <text class="poi-memplan-col-title" x="${lt.x + 14}" y="${lt.y + 18}">硬件 Buffer / 偏移</text>
          <text class="poi-lt-addr" x="${lt.x + 14}" y="${lt.y + 33}">执行时间轴 (μs)</text>
          ${lt.summary ? `<text class="poi-lt-addr" x="${plotX}" y="${lt.y + 16}">${esc(lt.summary)}</text>` : ''}
          ${gridSvg}
          ${lanesSvg}
        </g>
      `;
    }

    // Dynamic Value Tokens flying across Col 1 -> Col 2 -> Col 3 -> Col 4
    const targetCoords = new Map();
    const slotCounts = new Map();
    const visibleTokens = scene.tokens.filter((tk) => step >= tk.minStep);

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

    const existingSvg = $('flowSvgRoot');
    if (existingSvg && existingSvg.dataset.ds === ds.id) {
      $('flowWorldGroup').innerHTML = `${zonesSvg}${dagStagesSvg}${tensorBoxSvg}${kernelsSvg}${pipeBoxSvg}${memPlanSvg}${dagEdgesSvg}${dagNodesSvg}${tensorNodesSvg}${computeSvg}${pipeNodesSvg}${rawSvg}${mergeSvg}${buffersSvg}${lifetimeSvg}<g id="flowLinksLayer">${dagToValSvg}${tensorToTileSvg}${linksSvg}</g><g id="flowTokensLayer">${tokensSvg}</g>`;
    } else {
      $('stageViewport').innerHTML = `
        <div class="poi-flow-canvas-wrap" id="flowCanvasWrap">
          <svg class="poi-flow-svg" id="flowSvgRoot" data-ds="${esc(ds.id)}" aria-label="纵向计算图到片上缓冲全流程演化画布">
            <defs>
              <marker id="poiDagArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 8 5 L 0 9 z" class="poi-dag-arrow-head"></path>
              </marker>
              <marker id="poiFlowArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto" markerUnits="strokeWidth">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="context-stroke"></path>
              </marker>
            </defs>
            <g id="flowWorldGroup" transform="translate(${state.flowCam.x}, ${state.flowCam.y}) scale(${state.flowCam.scale})">
              ${zonesSvg}
              ${dagStagesSvg}
              ${tensorBoxSvg}
              ${kernelsSvg}
              ${pipeBoxSvg}
              ${memPlanSvg}
              ${dagEdgesSvg}
              ${dagNodesSvg}
              ${tensorNodesSvg}
              ${computeSvg}
              ${pipeNodesSvg}
              ${rawSvg}
              ${mergeSvg}
              ${buffersSvg}
              ${lifetimeSvg}
              <g id="flowLinksLayer">${dagToValSvg}${tensorToTileSvg}${linksSvg}</g>
              <g id="flowTokensLayer">${tokensSvg}</g>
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
    if (ro) ro.textContent = `${Math.round(state.flowCam.scale * 100)}%${state.semanticDetailActive ? ' · 明细' : ''}`;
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
      tip.innerHTML = `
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
      const ltBar = !blk && e.target.closest('.poi-lt-bar');
      if (blk) {
        showTileTooltip(blk, e.clientX, e.clientY);
      } else if (ltBar) {
        clearTilePeers();
        showLifetimeTooltip(ltBar, e.clientX, e.clientY);
      } else {
        hideTileTooltip();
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
      applyFlowHover(null);
    });

    wrap.addEventListener('click', (e) => {
      if (moved) return;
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
    const pIdx = passObj.idx;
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

    if (state.view === 'memory') renderMemoryFlowCanvas(ds, { animateTokens });
    else if (state.view === 'matrix') renderMatrixView(ds, passObj);
    else if (state.view === 'topology') renderTopologyView(ds, passObj);
    else renderIrDiffView(ds, passObj);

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
