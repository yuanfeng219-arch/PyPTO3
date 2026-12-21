(() => {
  'use strict';

  const DATA = window.__QK_PV_REAL_DATAFLOW__;
  if (!DATA) return;

  const memBandToggleBtn = document.getElementById('puMemBandToggle');
  const taskToggleBtn = document.getElementById('puTaskToggle');
  const memBandLayer = document.getElementById('puMemBandLayer');
  const depBandLayer = document.getElementById('puDepBandLayer');
  const nodesLayer = document.getElementById('puNodesLayer');
  const focusPassNumEl = document.getElementById('focusPassNum');
  const inspectorEl = document.getElementById('puInspector');
  const inspBodyEl = document.getElementById('puInspBody');
  const inspCloseBtn = document.getElementById('puInspClose');

  if (!memBandLayer || !depBandLayer || !nodesLayer) return;

  const dfState = {
    passNum: 36,
    depFilter: 'all', // 'all' | 'tensormap' | 'creator' | 'explicit'
    selectedEdgeKey: null,
    selectedIntraId: null,
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtBytes(b) {
    if (b >= 1048576) return (b / 1048576).toFixed(b % 1048576 === 0 ? 0 : 1) + ' MB';
    if (b >= 1024) return (b / 1024).toFixed(b % 1024 === 0 ? 0 : 1) + ' KB';
    return b + ' B';
  }

  function parsePassNum() {
    const txt = (focusPassNumEl && focusPassNumEl.textContent) || '';
    const m = txt.match(/P?(\d+)/i);
    return m ? parseInt(m[1], 10) : 36;
  }

  function depStageMeta(p) {
    if (p < 23) return { label: `P${String(p).padStart(2, '0')} · 核内 SSA + 索引依赖`, desc: '核内逻辑数据流与稀疏索引依赖，尚未拆核' };
    if (p < 35) return { label: `P${String(p).padStart(2, '0')} · 拆核 Pipe 依赖`, desc: 'AIC↔AIV 拆核完成，新增 c2v / v2c 槽位同步依赖' };
    if (p < 39) return { label: `P${String(p).padStart(2, '0')} · P35 复用反依赖预警`, desc: 'mem_vec_27 退化为单缓冲，相邻迭代新增 WAR/WAW 串行反依赖' };
    return { label: `P${String(p).padStart(2, '0')} · P40 Task 依赖 + 运行时 TensorMap`, desc: '编译期自动推导 deps 与运行时 deps.json (17 入边 / 4 出边) 完整闭环' };
  }

  function clearCanvasTrace() {
    nodesLayer.querySelectorAll('.is-df-traced').forEach((el) => el.classList.remove('is-df-traced'));
  }

  function applyCanvasTrace(nodeIds) {
    clearCanvasTrace();
    if (!nodeIds || !nodeIds.length) return;
    for (const id of nodeIds) {
      const el = nodesLayer.querySelector(`[data-node-id="${CSS.escape(id)}"]`);
      if (el) el.classList.add('is-df-traced');
    }
  }

  function openInspectorHtml(html) {
    if (!inspectorEl || !inspBodyEl) return;
    inspBodyEl.innerHTML = html;
    inspectorEl.classList.add('is-open');
    inspectorEl.inert = false;
  }

  // ── 1. ENRICH NATIVE INSPECTOR WHEN USER CLICKS ANY NATIVE MEMORY BLOCK ──
  function appendRealEvidenceForMemoryBlock(pillarId) {
    const lv = window.PASS_FLOW_SCENES?.csa_qk_pv?.liveness;
    const pillar = lv?.pillars?.find((p) => p.id === pillarId);
    if (!pillar || !inspBodyEl) return;

    // Remove previous injected evidence block if any
    inspBodyEl.querySelectorAll('[data-df-insp-extra]').forEach((el) => el.remove());

    let extraHtml = '';

    // Case A: Native DDR/GM block -> show exact deps.json tensors (buffer_addr, tensor_id, producer/consumer)
    if (pillar.realGmNames && pillar.realGmNames.length) {
      const args = DATA.gmArgs.filter((a) => pillar.realGmNames.includes(a.name));
      extraHtml += `
        <div class="df-insp-section" data-df-insp-extra="gm">
          <div class="df-insp-kicker">真实 GM / HBM 分配明细（deps.json · ${args.length} 张量）</div>
          ${args.map((arg) => `
            <div class="df-insp-gm-item">
              <div class="df-gm-top">
                <strong class="df-gm-name">${esc(arg.name)}</strong>
                <span class="df-tag ${arg.role === 'pipe' ? 't-pipe' : arg.role === 'output' ? 't-out' : arg.role === 'index' ? 't-idx' : 't-in'}">${esc(arg.dir)}</span>
              </div>
              <dl class="df-insp-dl" style="margin-top:4px;">
                <dt>Shape/Dtype</dt><dd>[${arg.shape.join(', ')}] ${esc(arg.dtype)} (${fmtBytes(arg.bytes)})</dd>
                <dt>真机基址</dt><dd>${esc(arg.bufferAddr)}</dd>
                <dt>Tensor ID</dt><dd>${esc(arg.tensorId)}</dd>
                <dt>逻辑 MemRef</dt><dd>${esc(arg.memRef)}</dd>
                <dt>${arg.producerName ? '上游生产者' : '下游消费者'}</dt><dd>${esc(arg.producerName || arg.consumerName || '-')}</dd>
              </dl>
              <p class="df-insp-note" style="margin-top:4px;">${esc(arg.note)}</p>
            </div>`).join('')}
        </div>`;
    }

    // Case B: Vec mem_vec_27 block at P35+ -> attach real PH-MR-001 diagnostic evidence + jump button
    if (pillar.phMr001 && dfState.passNum >= 35) {
      const vecPool = DATA.sramPools.find((x) => x.pool === 'Vec');
      if (vecPool && vecPool.perfHint) {
        extraHtml += `
          <div class="df-insp-section" data-df-insp-extra="phmr001">
            <div class="df-hint-banner" style="flex-direction:column;align-items:flex-start;gap:6px;">
              <strong>${esc(vecPool.perfHint.code)} · ${esc(vecPool.perfHint.sourceLoc)}</strong>
              <span>${esc(vecPool.perfHint.summary)}</span>
              <button type="button" class="df-filter-btn is-active" data-jump-dep="intra.anti.phmr001">在上方「数据依赖」中查看 WAR/WAW 反依赖 ↑</button>
            </div>
          </div>`;
      }
    }

    if (extraHtml) {
      inspBodyEl.insertAdjacentHTML('beforeend', extraHtml);
    }
  }

  // Listen to inspector re-renders so clicking either a Compute Graph node or a native .pu-mem-block enriches it with real deps.json / PH-MR-001 evidence
  let enrichingInspector = false;
  function maybeEnrichInspector() {
    if (enrichingInspector || !inspBodyEl) return;
    if (inspBodyEl.querySelector('[data-df-insp-extra]')) return;
    const text = inspBodyEl.textContent || '';
    const m = text.match(/(lv\.(?:d_q|d_kv|d_bias|d_idx|d_pipe|d_oi|vs[0-7]))\b/);
    if (!m) return;
    enrichingInspector = true;
    try {
      appendRealEvidenceForMemoryBlock(m[1]);
    } finally {
      enrichingInspector = false;
    }
  }

  if (inspBodyEl) {
    new MutationObserver(maybeEnrichInspector).observe(inspBodyEl, { childList: true, subtree: true });
  }

  // Update native .pu-mem-band header title and DDR tier count cleanly (zero duplicate bottom blocks)
  function polishMemBandHeader() {
    const band = memBandLayer.querySelector('.pu-mem-band');
    if (!band) return;
    const badge = band.querySelector('.pu-mem-badge');
    if (badge) badge.textContent = 'MEMORY ALLOCATION & WATERMARK';
    const strong = band.querySelector('.pu-mem-band-head strong');
    if (strong) strong.textContent = 'qk_pv · GM (14 args) ⇄ SRAM 真实分配与水位';
    const ddrSmall = band.querySelector('.pu-mem-tier small');
    if (ddrSmall && ddrSmall.textContent && ddrSmall.textContent.includes('全局张量')) {
      const hasPipe = dfState.passNum >= 1;
      ddrSmall.textContent = hasPipe ? '6 组 · 14 GM 参数' : '5 组 · 13 GM 参数';
    }
  }

  new MutationObserver(() => {
    if (memBandLayer.querySelector('.pu-mem-band')) polishMemBandHeader();
  }).observe(memBandLayer, { childList: true });

  // ── 2. IN-CANVAS DATA DEPENDENCY BAND ABOVE scope.qk-pv ───────────────────
  function inspectDepEdge(direction, peer, edge) {
    const srcLabel = edge.source === 'tensormap'
      ? 'TensorMap 自动数据依赖'
      : edge.source === 'creator'
        ? 'Creator 内存分配就绪依赖'
        : 'Explicit 显式任务同步依赖';
    const timingRow = direction === 'in'
      ? (peer.leadUs != null
          ? `<dt>提前就绪量</dt><dd>${peer.leadUs.toFixed(1)} μs${peer.isCritical ? ' (关键路径!)' : ''}</dd>`
          : `<dt>执行时间</dt><dd>AICPU / 同步句柄 (无 AICore 区间)</dd>`)
      : `<dt>下游接棒延迟</dt><dd>${peer.handoffUs.toFixed(1)} μs (极紧密交接)</dd>`;

    openInspectorHtml(`
      <div class="df-insp-section">
        <div class="df-insp-kicker">${direction === 'in' ? '上游入边依赖' : '下游出边依赖'} · ${esc(srcLabel)}</div>
        <h3 class="df-insp-title">${esc(edge.tensorName || edge.label)}</h3>
        <dl class="df-insp-dl">
          <dt>前驱 Task</dt><dd>${direction === 'in' ? esc(peer.name) : 'qk_pv'} (${direction === 'in' ? esc(peer.taskId) : DATA.qkTask.taskId})</dd>
          <dt>后继 Task</dt><dd>${direction === 'in' ? 'qk_pv' : esc(peer.name)} (${direction === 'in' ? DATA.qkTask.taskId : esc(peer.taskId)})</dd>
          <dt>source</dt><dd>${esc(edge.source)}</dd>
          <dt>flags</dt><dd>${esc((edge.flags || []).join(' + '))}</dd>
          <dt>arg idx</dt><dd>${edge.arg}</dd>
          ${edge.tensorId ? `<dt>tensor_id</dt><dd>${esc(edge.tensorId)}</dd>` : ''}
          ${edge.shape ? `<dt>shape / dtype</dt><dd>${esc(edge.shape)}</dd>` : ''}
          ${edge.overlap ? `<dt>overlap</dt><dd>${esc(edge.overlap)}</dd>` : ''}
          ${timingRow}
          <dt>编排依据</dt><dd>${esc(DATA.qkTask.cppRef)}</dd>
        </dl>
        ${edge.note ? `<p class="df-insp-note">${esc(edge.note)}</p>` : ''}
      </div>
    `);
  }

  function inspectIntraDep(item) {
    const active = dfState.passNum >= item.passRange[0] && dfState.passNum <= item.passRange[1];
    openInspectorHtml(`
      <div class="df-insp-section">
        <div class="df-insp-kicker">核内依赖 · ${esc(item.kind.toUpperCase())}</div>
        <h3 class="df-insp-title">${esc(item.title)}</h3>
        <dl class="df-insp-dl">
          <dt>依赖起点</dt><dd>${esc(item.from)}</dd>
          <dt>依赖终点</dt><dd>${esc(item.to)}</dd>
          <dt>生效 Pass 区间</dt><dd>P${String(item.passRange[0]).padStart(2, '0')} – P${String(item.passRange[1]).padStart(2, '0')}</dd>
          <dt>当前状态</dt><dd>${active ? '当前 Pass 已生效' : '当前 Pass 尚未生成'}</dd>
        </dl>
        <p class="df-insp-note">${esc(item.note)}</p>
      </div>
    `);
  }

  function isDepActive() {
    return Boolean(taskToggleBtn && taskToggleBtn.getAttribute('aria-pressed') === 'true');
  }

  function renderDepBandInCanvas() {
    const active = isDepActive();
    document.body.classList.toggle('df-dep-active', active);
    if (!active) {
      depBandLayer.innerHTML = '';
      return;
    }

    const scopeEl = nodesLayer.querySelector('[data-node-id="scope.qk-pv"]');
    const scopeLeft = scopeEl ? parseFloat(scopeEl.style.left) || 40 : 40;
    const scopeTop = scopeEl ? parseFloat(scopeEl.style.top) || 120 : 120;
    const scopeW = scopeEl ? Math.max(920, parseFloat(scopeEl.style.width) || 1040) : 1040;

    const p = dfState.passNum;
    const stage = depStageMeta(p);
    const f = dfState.depFilter;
    const filterEdges = (edges) => (f === 'all' ? edges : edges.filter((e) => e.source === f));

    const renderPeerCard = (direction, peer) => {
      const visibleEdges = filterEdges(peer.edges);
      if (!visibleEdges.length) return '';
      const timingTxt = direction === 'in'
        ? (peer.leadUs != null ? `提前 ${peer.leadUs.toFixed(1)} μs` : peer.coreKind)
        : `+${peer.handoffUs.toFixed(1)} μs 接棒`;
      return `
        <div class="df-task-card${peer.isCritical ? ' is-critical' : ''}">
          <div class="df-task-head">
            <span class="df-task-name" title="${esc(peer.name)}">${esc(peer.shortName)}</span>
            <div style="display:flex;align-items:center;gap:4px;">
              ${peer.isCritical ? `<span class="df-tag t-crit">${direction === 'in' ? '关键前驱' : '紧邻下游'}</span>` : ''}
              <span class="df-task-timing">${esc(timingTxt)}</span>
            </div>
          </div>
          <div class="df-edge-list">
            ${visibleEdges.map((edge, idx) => {
              const key = `${direction}:${peer.taskId}:${edge.source}:${edge.arg}:${idx}`;
              const isSel = dfState.selectedEdgeKey === key;
              const lbl = edge.tensorName || edge.label;
              const extra = edge.overlap ? ` · ${edge.overlap}` : '';
              return `<button type="button"
                class="df-edge-pill src-${esc(edge.source)}${isSel ? ' is-selected' : ''}"
                data-df-edge="${esc(key)}"
                data-df-dir="${direction}"
                data-df-peer="${esc(peer.taskId)}"
                data-df-eidx="${peer.edges.indexOf(edge)}">
                <i class="df-edge-dot"></i>
                <span>${esc(lbl)}${esc(extra)}</span>
              </button>`;
            }).join('')}
          </div>
        </div>`;
    };

    const upHtml = DATA.neighborhood.upstream.map((u) => renderPeerCard('in', u)).filter(Boolean).join('');
    const downHtml = DATA.neighborhood.downstream.map((d) => renderPeerCard('out', d)).filter(Boolean).join('');

    const intraHtml = DATA.intraDeps.map((item) => {
      const on = p >= item.passRange[0] && p <= item.passRange[1];
      const isSel = dfState.selectedIntraId === item.id;
      return `
        <button type="button"
          class="df-intra-card kind-${esc(item.kind)}${!on ? ' is-inactive' : ''}${isSel ? ' is-selected' : ''}"
          data-df-intra="${esc(item.id)}">
          <div class="df-gm-top">
            <span class="df-intra-title">${esc(item.title)}</span>
            <span class="df-tag ${item.kind === 'anti' ? 't-warn' : item.kind === 'pipe' ? 't-pipe' : 't-idx'}">P${String(item.passRange[0]).padStart(2, '0')}+</span>
          </div>
          <div class="df-intra-path">${esc(item.from)} → ${esc(item.to)}</div>
        </button>`;
    }).join('');

    depBandLayer.innerHTML = `
      <div class="df-dep-band" id="dfDepBand" style="left:${scopeLeft}px;width:${scopeW}px;top:${Math.round(scopeTop - 420)}px;">
        <div class="df-inband-bar">
          <div class="df-inband-bar-left">
            <span class="pu-mem-badge" style="padding:2px 7px;border-radius:5px;font-size:10px;font-weight:700;letter-spacing:0.05em;">DATA DEPENDENCY · 1-HOP</span>
            <span class="df-stage-pill">${esc(stage.label)}</span>
            <span class="df-inband-caption">${esc(stage.desc)}</span>
          </div>
          <div class="df-filter-group" role="group" aria-label="按依赖来源筛选">
            ${[
              ['all', '全部 21'],
              ['tensormap', 'TensorMap 10'],
              ['creator', 'Creator 8'],
              ['explicit', 'Explicit 3'],
            ].map(([k, lbl]) => `<button type="button" class="df-filter-btn${dfState.depFilter === k ? ' is-active' : ''}" data-dep-filter="${k}">${lbl}</button>`).join('')}
          </div>
        </div>
        <div class="df-dep-body">
          <div class="df-dep-grid">
            <div class="df-dep-col">
              <div class="df-section-head">
                <span class="df-section-kicker">上游扇入 Fan-in (17 条入边)</span>
                <span class="df-section-stat">含真机提前量 (50MHz)</span>
              </div>
              ${upHtml || '<div style="font-size:11px;color:#94a3b8;">当前筛选无上游边</div>'}
            </div>
            <div class="df-dep-center">
              <div class="df-gm-top">
                <span class="df-center-title">qk_pv</span>
                <span class="df-tag t-in">AIC+AIV</span>
              </div>
              <dl class="df-center-kv">
                <dt>task_id</dt><dd>${DATA.qkTask.taskId}</dd>
                <dt>kernel_ids</dt><dd>[48, 49, 49]</dd>
                <dt>SPMD blocks</dt><dd>${DATA.qkTask.blockNum} blocks</dd>
                <dt>真机耗时</dt><dd>${DATA.qkTask.durationUs.toFixed(1)} μs</dd>
                <dt>入边 / 出边</dt><dd>17 in / 4 out</dd>
              </dl>
              <div style="font-size:9.5px;line-height:1.4;color:rgba(203,213,225,0.82);border-top:1px solid rgba(255,255,255,0.1);padding-top:5px;">
                关键前驱 <strong>valid_qk_plan</strong>（提前 9.3 μs）；结束后 1.9 μs 交接下游。
              </div>
            </div>
            <div class="df-dep-col">
              <div class="df-section-head">
                <span class="df-section-kicker">下游扇出 Fan-out (4 条出边)</span>
                <span class="df-section-stat">TensorMap 3 + Explicit 1</span>
              </div>
              ${downHtml || '<div style="font-size:11px;color:#94a3b8;">当前筛选无下游边</div>'}
            </div>
          </div>
          <div class="df-intra-strip">${intraHtml}</div>
        </div>
      </div>`;

    const bandEl = document.getElementById('dfDepBand');
    if (bandEl) {
      const h = bandEl.offsetHeight || 360;
      bandEl.style.top = `${Math.round(scopeTop - h - 24)}px`;
    }
  }

  // Click handlers inside depBandLayer and inspector jump button
  function handleDepClick(ev) {
    const depFilterBtn = ev.target.closest('[data-dep-filter]');
    if (depFilterBtn) {
      ev.stopPropagation();
      dfState.depFilter = depFilterBtn.dataset.depFilter;
      renderDepBandInCanvas();
      return;
    }

    const jumpDepBtn = ev.target.closest('[data-jump-dep]');
    if (jumpDepBtn) {
      ev.stopPropagation();
      const targetId = jumpDepBtn.dataset.jumpDep;
      if (!isDepActive() && taskToggleBtn) taskToggleBtn.click();
      dfState.selectedEdgeKey = null;
      dfState.selectedIntraId = targetId;
      const item = DATA.intraDeps.find((x) => x.id === targetId);
      if (item) {
        applyCanvasTrace(['op.rowmax', 'op.exp', 'op.rowsum']);
        inspectIntraDep(item);
      }
      setTimeout(() => {
        renderDepBandInCanvas();
        const fitBtn = document.getElementById('puZoomFit');
        if (fitBtn) fitBtn.click();
      }, 60);
      return;
    }

    const edgeBtn = ev.target.closest('[data-df-edge]');
    if (edgeBtn) {
      ev.stopPropagation();
      const key = edgeBtn.dataset.dfEdge;
      const dir = edgeBtn.dataset.dfDir;
      const peerId = edgeBtn.dataset.dfPeer;
      const eIdx = parseInt(edgeBtn.dataset.dfEidx, 10);
      const list = dir === 'in' ? DATA.neighborhood.upstream : DATA.neighborhood.downstream;
      const peer = list.find((x) => x.taskId === peerId);
      const edge = peer && peer.edges[eIdx];
      if (!peer || !edge) return;
      dfState.selectedEdgeKey = key;
      dfState.selectedIntraId = null;
      renderDepBandInCanvas();
      if (edge.tensorName) {
        const g = DATA.gmArgs.find((x) => x.name === edge.tensorName);
        if (g) applyCanvasTrace(g.targetNodes);
      }
      inspectDepEdge(dir, peer, edge);
      return;
    }

    const intraBtn = ev.target.closest('[data-df-intra]');
    if (intraBtn) {
      ev.stopPropagation();
      const id = intraBtn.dataset.dfIntra;
      const item = DATA.intraDeps.find((x) => x.id === id);
      if (!item) return;
      dfState.selectedEdgeKey = null;
      dfState.selectedIntraId = id;
      renderDepBandInCanvas();
      if (item.kind === 'index') applyCanvasTrace(['value.kv', 'op.qk']);
      else if (item.kind === 'pipe') applyCanvasTrace(['value.scores', 'value.probs', 'op.qk', 'op.pv']);
      else if (item.kind === 'anti') applyCanvasTrace(['op.rowmax', 'op.exp', 'op.rowsum']);
      inspectIntraDep(item);
    }
  }

  depBandLayer.addEventListener('click', handleDepClick);
  if (inspBodyEl) inspBodyEl.addEventListener('click', handleDepClick);

  if (inspCloseBtn) {
    inspCloseBtn.addEventListener('click', () => {
      dfState.selectedEdgeKey = null;
      dfState.selectedIntraId = null;
      clearCanvasTrace();
      if (isDepActive()) renderDepBandInCanvas();
    });
  }

  new MutationObserver(() => {
    dfState.passNum = parsePassNum();
    if (isDepActive()) renderDepBandInCanvas();
  }).observe(nodesLayer, { childList: true });

  if (taskToggleBtn) {
    taskToggleBtn.addEventListener('click', () => {
      requestAnimationFrame(() => {
        dfState.passNum = parsePassNum();
        renderDepBandInCanvas();
      });
    });
  }

  if (focusPassNumEl) {
    new MutationObserver(() => {
      const next = parsePassNum();
      if (next !== dfState.passNum) {
        dfState.passNum = next;
        if (isDepActive()) renderDepBandInCanvas();
      }
    }).observe(focusPassNumEl, { childList: true, characterData: true, subtree: true });
  }

  // Auto-open Memory Allocation & Watermark band on initial load
  window.addEventListener('load', () => {
    setTimeout(() => {
      dfState.passNum = parsePassNum();
      const viewParam = new URLSearchParams(location.search).get('view');
      if (viewParam === 'dep') {
        if (taskToggleBtn && !isDepActive()) taskToggleBtn.click();
      } else if (viewParam !== 'none') {
        if (memBandToggleBtn && memBandToggleBtn.getAttribute('aria-pressed') !== 'true') {
          memBandToggleBtn.click();
        }
      }
      polishMemBandHeader();
      if (isDepActive()) renderDepBandInCanvas();
    }, 120);
  });
})();
