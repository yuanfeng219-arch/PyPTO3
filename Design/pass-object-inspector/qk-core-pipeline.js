// L2 Core-Internal Pipeline (Standard Ascend Biu Perf Hardware Lanes: SU / MTE2 / MTE1 / CUBE / FIXP / VEC / MTE3)
// Aligned with real Ascend msprof Biu Perf lane naming (GroupX-aic-{SU,MTE2,MTE1,CUBE,FIXP}, GroupX-aiv-{SU,MTE2,VEC,MTE3}).
window.QK_RESIDENCY = (() => {
  const id = '8589934645', kernels = ['qk_pv_aic', 'qk_pv_aiv'];
  const us = n => n.toFixed(2) + ' μs';
  const isTarget = t => t?.taskId === id && kernels.includes(t.leaf);
  const subscript = n => String(n).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);

  function hero(raw) {
    return raw.launches.find(t => t.leaf === 'qk_pv_aic').blocks.items.reduce((a, b) => a.computeUs > b.computeUs ? a : b);
  }

  function withLongBlock(raw) {
    const rank = JSON.parse(JSON.stringify(raw)), task = rank.launches.find(t => t.leaf === 'qk_pv_aic'), block = hero(rank);
    const round = n => Math.round(n * 100) / 100, total = (items, key) => round(items.reduce((sum, item) => sum + item[key], 0));
    const original = block.computeUs, cut = block.endUs, extra = round(original * 0.8);
    rank.demoLongBlock = { core: block.core, originalComputeUs: original, computeUs: round(original + extra) };
    for (const launch of rank.launches) {
      if (launch === task) {
        for (const b of launch.blocks.items) {
          if (b === block) { b.computeUs = round(b.computeUs + extra); b.slotUs = round(b.slotUs + extra); b.endUs = round(b.endUs + extra); }
          else if (b.endUs > cut) { b.startUs = round(b.startUs + extra); b.endUs = round(b.endUs + extra); }
        }
      } else if (launch.endUs > cut) {
        for (const b of launch.blocks.items) { b.startUs = round(b.startUs + extra); b.endUs = round(b.endUs + extra); }
      }
      launch.startUs = Math.min(...launch.blocks.items.map(b => b.startUs));
      launch.endUs = Math.max(...launch.blocks.items.map(b => b.endUs));
      launch.spanUs = round(launch.endUs - launch.startUs);
      if (launch === task) {
        const values = launch.blocks.items.map(b => b.computeUs).sort((a, b) => a - b), mean = total(launch.blocks.items, 'computeUs') / values.length;
        launch.computeUs = total(launch.blocks.items, 'computeUs');
        launch.slotUs = total(launch.blocks.items, 'slotUs');
        Object.assign(launch.blocks, { durs: values, min: values[0], max: values.at(-1), mean: round(mean), p50: values[Math.floor((values.length - 1) * 0.5)], p90: values[Math.floor((values.length - 1) * 0.9)], spread: round(values.at(-1) / mean) });
        launch.tailWasteUs = round(values.at(-1) * values.length - launch.computeUs);
      }
      launch.gbPerS = launch.spanUs ? round(launch.bytes / launch.spanUs / 1000) : null;
    }
    for (const core of rank.cores) {
      const blocks = rank.launches.flatMap(t => t.blocks.items.filter(b => b.core === core.id));
      for (const key of ['computeUs', 'setupUs', 'slotUs']) core[key] = total(blocks, key);
      core.waitUs = round(Math.max(0, core.slotUs - core.computeUs - core.setupUs));
    }
    rank.windowUs = round(rank.windowUs + extra);
    const k = rank.kpi;
    k.windowUs = rank.windowUs;
    for (const key of ['computeUs', 'setupUs', 'slotUs', 'tailWasteUs']) k[key] = total(rank.launches, key);
    k.capacityUs = round(k.windowUs * k.totalCores);
    k.occupancy = k.computeUs / k.capacityUs;
    k.setupShare = k.setupUs / k.computeUs;
    k.tailWasteRatio = k.tailWasteUs / k.computeUs;
    for (const ct of ['AIC', 'AIV']) {
      const cores = rank.cores.filter(c => c.ct === ct), entry = k.byType[ct];
      for (const key of ['computeUs', 'setupUs', 'slotUs', 'waitUs']) entry[key] = total(cores, key);
      entry.computeShare = entry.computeUs / (entry.cores * k.windowUs);
      entry.slotShare = entry.slotUs / (entry.cores * k.windowUs);
    }
    let previous = 0;
    for (const item of rank.criticalPath) {
      const launches = rank.launches.filter(t => t.taskId === item.taskId);
      if (launches.length) {
        item.startUs = Math.min(...launches.map(t => t.startUs));
        item.endUs = Math.max(...launches.map(t => t.endUs));
        item.spanUs = round(item.endUs - item.startUs);
        item.computeUs = total(launches, 'computeUs');
      }
      item.pathContributionUs = round(Math.max(0, item.endUs - previous));
      previous = Math.max(previous, item.endUs);
    }
    k.criticalPathUs = round(rank.criticalPath.at(-1).endUs - rank.criticalPath[0].startUs);
    let end = -Infinity, single = 0;
    for (const item of rank.criticalPath.filter(p => p.onCore && p.blockNum === 1).sort((a, b) => a.startUs - b.startUs)) {
      single += Math.max(0, item.endUs - Math.max(item.startUs, end));
      end = Math.max(end, item.endUs);
    }
    k.singleBlockOnPathUs = round(single);
    k.singleBlockOnPathShare = single / k.criticalPathUs;
    return rank;
  }

  let header, panel, callbacks, ctx, pendingCore = null;
  const state = { step: 0, iter: 0, object: 'q', stage: 'qk', core: null, leaf: null, gate: 'safe', pipelinePass: 'memory' };
  const opStage = {
    su: 'qk', q: 'qk', kv: 'qk', l0: 'qk', l0_stall: 'qk', mm: 'qk', loop: 'qk',
    pv: 'pv', softmax: 'softmax', scale: 'softmax', exp: 'softmax', reduce: 'softmax',
    send_score: 'dependency', wait_p: 'dependency', recv_p: 'dependency',
    send_p: 'returnp', write_o: 'ooutput', write_ml: 'output', wait_score: 'dependency', recv_score: 'dependency'
  };
  const stageFor = op => state.leaf === 'qk_pv_aic' && ['scale', 'exp', 'reduce', 'send_p', 'write_ml'].includes(op) ? 'dependency' : (opStage[op] || 'qk');
  const passFor = op => ['q', 'kv', 'loop', 'l0_stall'].includes(op) ? 'memory' : ['l0', 'write_o'].includes(op) ? 'lower' : ['mm', 'pv', 'wait_p', 'wait_score'].includes(op) ? 'skew' : ['send_score', 'recv_p', 'send_p'].includes(op) ? 'exchange' : 'split';
  const opToAnomaly = (op) => {
    if (op === 'l0_stall' || op === 'l0') return 'l0b_full';
    if (op === 'q') return 'q_reload';
    if (op === 'wait_p' || op === 'wait_score' || op === 'exp' || op === 'reduce') return 'ub_serial';
    return null;
  };
  const opToComputeRow = (op, stage) => {
    if (op === 'q' || op === 'kv' || op === 'su') return 2; // pl.gather_row (L254)
    if (op === 'l0' || op === 'l0_stall') return stage === 'pv' ? 6 : 3;
    if (op === 'mm' || op === 'send_score') return 3; // pl.matmul (QK) (L285)
    if (op === 'scale' || op === 'recv_score' || op === 'wait_score') return 4; // mul · col_expand_add (L286)
    if (op === 'exp' || op === 'reduce' || op === 'send_p') return 5; // row_max · exp · sum (L290)
    if (op === 'wait_p' || op === 'recv_p' || op === 'pv') return 6; // pl.matmul (PV) (L296)
    if (op === 'write_o' || op === 'write_ml') return 7; // sparse_blk_mi/li/oi (L302)
    return 3;
  };

  function stopHoist() {
    window.QK_PIPELINE_PASSES?.stop();
    window.QK_PASS_EVOLUTION?.stop();
  }

  function bindInline(rank, task, core, redraw) {
    ctx = { raw: rank, rank };
    panel = document.createElement('div');
    callbacks = { redraw };
    if (state.leaf !== task.leaf) {
      state.iter = 0;
      state.object = task.leaf === 'qk_pv_aic' ? 'q' : 'wait_score';
      state.stage = task.leaf === 'qk_pv_aic' ? 'qk' : 'dependency';
    }
    state.leaf = task.leaf;
    state.core = core;
  }

  function selectCore(core) { pendingCore = core; }
  function init(h, p, ref, cb) { header = h; panel = p; callbacks = cb; }
  function update(raw, rank, selected) {
    ctx = { raw, rank };
    if (isTarget(selected)) {
      if (state.leaf !== selected.leaf) {
        state.leaf = selected.leaf;
        state.core = null;
        state.stage = selected.leaf === 'qk_pv_aic' ? 'qk' : 'dependency';
        state.object = selected.leaf === 'qk_pv_aic' ? 'q' : 'wait_score';
        state.pipelinePass = passFor(state.object);
      }
    } else state.leaf = null;
    if (pendingCore !== null) { state.core = pendingCore; pendingCore = null; }
  }

  // Standard Ascend Biu Perf Hardware Pipe Model:
  // AIC per 2-fragment group (total = 7.12 units):
  //   CUBE active (QK0 0.78 + QK1 0.78 + PV0 0.72 + PV1 0.72) = 3.00 (42%) -> NOT compute-bound
  //   Transfer & L0B slot stall (MTE2 q/kv/recv_p + MTE1 l0/l0_stall + FIXP send_score/write_o) = 2.34 (33%)
  //   SU wait_flag sync bubbles (wait_p 1.46 + SU issue 0.32) = 1.78 (25%)
  function inlineEvents(original, leaf = 'qk_pv_aic') {
    const out = [];
    let cursor = original.startUs + original.setupUs;
    const add = (op, stage, iter, duration) => {
      const ev = { op, stage, iter, startUs: cursor, endUs: cursor + duration, leaf };
      out.push(ev);
      cursor += duration;
      return ev;
    };
    if (leaf === 'qk_pv_aiv') {
      // AIV standard pipes: SU (wait_score 22%), MTE2 (recv_score 12%), VEC (scale+exp+reduce 54%), MTE3 (send_p+write_ml 12%)
      for (let iter = 0; iter < 32; iter++) {
        for (const [op, stage, share] of [
          ['wait_score', 'dependency', 0.22],
          ['recv_score', 'dependency', 0.12],
          ['scale', 'softmax', 0.14],
          ['exp', 'softmax', 0.24],
          ['reduce', 'softmax', 0.16],
          ['send_p', 'returnp', 0.06],
          ['write_ml', 'output', 0.06]
        ]) {
          add(op, stage, iter, original.computeUs / 32 * share);
        }
      }
    } else {
      const base = cursor;
      for (let group = 0; group < 16; group++) {
        const local = [], ready = new Map();
        let c = 0, v = 0;
        const put = (op, stage, iter, startUs, endUs, related = false) => {
          const ev = { op, stage, iter, startUs, endUs, leaf: related ? 'qk_pv_aiv' : leaf, related, group };
          local.push(ev);
          return ev;
        };
        const own = (op, stage, iter, dt) => {
          const ev = put(op, stage, iter, c, c + dt);
          c += dt;
          return ev;
        };

        // Issue QK0 & QK1
        for (let slot = 0; slot < 2; slot++) {
          const iter = group * 2 + slot;
          put('su', 'qk', iter, c, c + 0.06);
          own('q', 'qk', iter, 0.24);
          own('kv', 'qk', iter, 0.32);
          if (slot === 1) own('l0_stall', 'qk', iter, 0.28);
          own('l0', 'qk', iter, 0.22);
          own('mm', 'qk', iter, 0.78);
          own('send_score', 'dependency', iter, 0.08);
          v = Math.max(v, c);
          for (const [op, dt] of [['scale', 0.32], ['exp', 0.95], ['reduce', 0.68], ['send_p', 0.25]]) {
            put(op, 'dependency', iter, v, v + dt, true);
            v += dt;
          }
          ready.set(iter, v);
          put('write_ml', 'dependency', iter, v, v + 0.14, true);
          v += 0.14;
        }

        // Consume P0 & P1 for PV0 & PV1
        for (let slot = 0; slot < 2; slot++) {
          const iter = group * 2 + slot;
          const waitDt = Math.max(0.06, ready.get(iter) - c);
          own('wait_p', 'dependency', iter, waitDt);
          own('recv_p', 'dependency', iter, 0.08);
          if (slot === 0) own('l0_stall', 'pv', iter, 0.22);
          own('pv', 'pv', iter, 0.72);
          own('write_o', 'ooutput', iter, 0.14);
        }

        const scale = original.computeUs / 16 / Math.max(c, v);
        const offset = base + original.computeUs / 16 * group;
        for (const ev of local) {
          out.push({ ...ev, startUs: offset + ev.startUs * scale, endUs: offset + ev.endUs * scale });
        }
      }
    }
    return out.sort((a, b) => a.startUs - b.startUs);
  }

  function renderInline(svg, { y, height, W, LEFT, xOf, viewStart, viewEnd, original, leaf = 'qk_pv_aic' }) {
    const doc = svg.ownerDocument, ns = 'http://www.w3.org/2000/svg';
    const make = (tag, attrs = {}, parent) => {
      const node = doc.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      if (parent) parent.append(node);
      return node;
    };
    const aic = leaf === 'qk_pv_aic';
    const g = make('g', {
      class: 'qk-inline-pipeline',
      'data-inline-core': original.core,
      'aria-label': `Core ${original.core} L2 标准硬件流水线 (Biu Perf)`
    }, svg);
    const text = (value, x, ty, color = '#b0b0b0', size = 11, parent = g) => {
      const t = make('text', { x, y: ty, fill: color, 'font-family': 'var(--mono)', 'font-size': size }, parent);
      t.textContent = value;
      return t;
    };
    const middle = (value, x, ty, color, size, parent = g) => {
      const node = text(value, x, ty, color, size, parent);
      node.setAttribute('dominant-baseline', 'middle');
      return node;
    };

    const inset = LEFT - 95, branch = LEFT - 113;
    g.setAttribute('data-stage-focus', state.stage);
    g.setAttribute('data-inline-leaf', leaf);

    make('rect', { class: 'qk-panel-surface', x: 8, y: y + 6, width: W - 24, height: height - 20, fill: '#111111' }, g);
    for (const ty of [y + 6, y + height - 14]) make('line', { x1: 16, x2: W - 16, y1: ty, y2: ty, stroke: '#383838' }, g);

    // Header row
    middle('↳', branch - 4, y + 26, '#8a8a8a', 16);
    middle(`Core ${original.core} · ${aic ? 'AIC' : 'AIV'} 核内流水 (Biu Perf)`, inset, y + 26, '#e8e8e8', 13);

    // Standard Ascend Biu Perf Hardware Pipe Lanes
    const rows = aic
      ? [
          { key: 'SU', label: 'SU', sub: '标量 / 同步', ops: ['su', 'wait_p'], color: '#8e8e8e' },
          { key: 'MTE2', label: 'MTE2', sub: 'GM → L1', ops: ['q', 'kv', 'recv_p'], color: '#9c9c9c' },
          { key: 'MTE1', label: 'MTE1', sub: 'L1 → L0', ops: ['l0', 'l0_stall'], color: '#848484' },
          { key: 'CUBE', label: 'CUBE', sub: 'QK / PV', ops: ['mm', 'pv'], color: '#d0d0d0' },
          { key: 'FIXP', label: 'FIXP', sub: 'L0C 写出', ops: ['send_score', 'write_o'], color: '#9a9a9a' },
          { key: 'AIV_REF', label: 'aiv0 · VEC', sub: '跨核参考', ops: ['scale', 'exp', 'reduce', 'send_p'], color: '#6e6e6e', isRef: true }
        ]
      : [
          { key: 'SU', label: 'SU', sub: '标量 / 同步', ops: ['wait_score'], color: '#8e8e8e' },
          { key: 'MTE2', label: 'MTE2', sub: 'GM → UB', ops: ['recv_score'], color: '#9c9c9c' },
          { key: 'VEC', label: 'VEC', sub: 'Softmax', ops: ['scale', 'exp', 'reduce'], color: '#c8c8c8' },
          { key: 'MTE3', label: 'MTE3', sub: 'UB → GM', ops: ['send_p', 'write_ml'], color: '#8e8e8e' }
        ];

    const ROW_H = 44;
    const gridTop = y + 118;
    const refGap = aic ? 14 : 0;
    const rowYOf = (idx) => gridTop + idx * ROW_H + (rows[idx]?.isRef ? refGap : 0);
    const plotBottom = rowYOf(rows.length - 1) + ROW_H;
    make('path', { d: `M${branch} ${y + 35} V${plotBottom}`, fill: 'none', stroke: '#383838' }, g);

    // Top controls: round switcher + collapse
    const control = (label, attrs, x, width = 64) => {
      const segment = attrs['data-qk-nav'], disabled = attrs['aria-disabled'] === 'true';
      const b = make('g', { role: 'button', tabindex: disabled ? -1 : 0, 'aria-label': label, ...attrs, class: 'qk-inline-control' }, g);
      make('rect', { x, y: y + 9, width, height: 34, rx: 17, fill: segment ? 'transparent' : '#2a2a2a', stroke: segment ? 'none' : '#404040' }, b);
      const t = middle(label, x + width / 2, y + 26, disabled ? '#666666' : '#e0e0e0', segment ? 18 : 12, b);
      t.setAttribute('text-anchor', 'middle');
      return b;
    };
    const navX = W - 266;
    make('rect', { class: 'qk-round-control', x: navX, y: y + 9, width: 156, height: 34, rx: 17, fill: '#222222', stroke: '#383838' }, g);
    for (const x of [navX + 32, navX + 124]) make('line', { x1: x, x2: x, y1: y + 18, y2: y + 34, stroke: '#383838' }, g);
    control('‹', { 'data-qk-nav': 'previous', 'data-qk-inline-iter': Math.max(0, state.iter - 1), 'aria-label': '上一轮', 'aria-disabled': String(state.iter === 0) }, navX, 30);
    const roundText = middle(`轮次 ${String(state.iter + 1).padStart(2, '0')} / 32`, navX + 78, y + 26, '#e8e8e8', 12);
    roundText.setAttribute('text-anchor', 'middle');
    roundText.setAttribute('class', 'qk-round-label');
    control('›', { 'data-qk-nav': 'next', 'data-qk-inline-iter': Math.min(31, state.iter + 1), 'aria-label': '下一轮', 'aria-disabled': String(state.iter === 31) }, navX + 126, 30);
    control('收起', { 'data-qk-collapse': 'true' }, W - 94, 62);

    // Pair switcher pills on header for AIC
    if (aic) {
      const first = Math.floor(state.iter / 2) * 2, pairX = inset + 258;
      const label = middle(`组 ${String(first / 2 + 1).padStart(2, '0')}`, pairX, y + 26, '#888888', 11);
      label.setAttribute('class', 'qk-pair-caption');
      [['mm', first], ['mm', first + 1], ['pv', first], ['pv', first + 1]].forEach(([op, iter], i) => {
        const x = pairX + 40 + i * 60, active = state.object === op && state.iter === iter;
        const button = make('g', {
          class: 'qk-inline-control qk-pair-control',
          role: 'button', tabindex: 0,
          'data-qk-inline-event': op, 'data-qk-inline-iter': iter,
          'aria-label': `${op === 'mm' ? 'QK' : 'PV'} 分片 ${iter}`,
          'aria-pressed': active
        }, g);
        make('rect', { x, y: y + 13, width: 46, height: 26, rx: 13, fill: active ? '#e8e8e8' : '#262626', stroke: active ? '#e8e8e8' : '#3a3a3a' }, button);
        const caption = middle((op === 'mm' ? 'QK' : 'PV') + subscript(iter), x + 23, y + 26, active ? '#111111' : '#d0d0d0', 11, button);
        caption.setAttribute('text-anchor', 'middle');
        if (i < 3) middle('→', x + 50, y + 26, '#666666', 10);
      });
    }

    // ==================== L2 DIAGNOSIS STRIP (Compute vs Transfer vs Sync Bubble) ====================
    const diagY = y + 50;
    const diagW = Math.max(480, W - inset - 24);
    make('rect', { x: inset, y: diagY, width: diagW, height: 50, rx: 8, fill: '#171717', stroke: '#2f2f2f' }, g);

    const stats = aic
      ? {
          computePct: 42, transferPct: 33, syncPct: 25,
          verdict: '判定：内存搬运 + 同步空泡瓶颈（CUBE 仅 42%，非算力打满）',
          detail: 'MTE2 重复搬运 Q 挤占 KV · MTE1 因 L0B 64/64K 满载等槽位 · SU 等 aiv0 返回 P'
        }
      : {
          computePct: 54, transferPct: 24, syncPct: 22,
          verdict: '判定：跨核等分数空泡 + UB 串行复用（VEC 仅 54%，非算力打满）',
          detail: 'SU 等 AIC 推送分数占 22% · MTE2/MTE3 受 UB 18→1 串行复用制约'
        };

    const barX = inset + 14, barY = diagY + 13, barW = 160, barH = 9;
    const wC = barW * stats.computePct / 100;
    const wT = barW * stats.transferPct / 100;
    const wS = barW - wC - wT;
    make('rect', { x: barX, y: barY, width: wC, height: barH, rx: 2, fill: '#c8c8c8' }, g);
    make('rect', { x: barX + wC + 1, y: barY, width: Math.max(2, wT - 1), height: barH, rx: 2, fill: '#e08b4f' }, g);
    make('rect', { x: barX + wC + wT + 1, y: barY, width: Math.max(2, wS - 1), height: barH, rx: 2, fill: '#fd5644' }, g);
    middle(`算力 ${stats.computePct}% · 搬运 ${stats.transferPct}% · 空泡 ${stats.syncPct}%`, barX, diagY + 36, '#b8b8b8', 11);

    const vx = barX + 190;
    middle(stats.verdict, vx, diagY + 17, '#f28b80', 12.5);
    middle(stats.detail, vx, diagY + 36, '#8e8e8e', 11.5);

    const btnW = 172, btnX = inset + diagW - btnW - 12;
    const jumpBtn = make('g', {
      class: 'qk-inline-control qk-open-pass-panel-btn',
      role: 'button', tabindex: 0,
      'aria-label': '在底部 Pass 面板定位内存与流水根因'
    }, g);
    make('rect', { x: btnX, y: diagY + 10, width: btnW, height: 30, rx: 15, fill: '#262626', stroke: '#555555' }, jumpBtn);
    const jumpTxt = middle('定位 Pass 内存根因 ↗', btnX + btnW / 2, diagY + 25, '#f0f0f0', 11.5, jumpBtn);
    jumpTxt.setAttribute('text-anchor', 'middle');
    jumpBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      try {
        window.parent.postMessage({
          type: 'poi-open-pass-panel',
          leafName: state.leaf || 'qk_pv_aic',
          anomalyId: opToAnomaly(state.object) || 'q_reload',
          lockRow: opToComputeRow(state.object, state.stage)
        }, '*');
      } catch (_) {}
    });

    // ==================== STANDARD HARDWARE PIPE SWIMLANES ====================
    const start = original.startUs + original.setupUs;
    const before = inlineEvents(original, leaf);
    const clipId = 'qk-inline-clip-' + original.core;
    const defs = make('defs', {}, g);
    const clip = make('clipPath', { id: clipId }, defs);
    make('rect', { x: LEFT, y: gridTop - 2, width: W - LEFT - 24, height: plotBottom - gridTop + 4 }, clip);

    const waitPat = make('pattern', { id: 'qk-wait-hatch-' + original.core, width: 6, height: 6, patternUnits: 'userSpaceOnUse' }, defs);
    make('rect', { width: 6, height: 6, fill: 'rgba(253, 86, 68, 0.14)' }, waitPat);
    make('path', { d: 'M-1 1 L1 -1 M0 6 L6 0 M5 7 L7 5', stroke: '#fd5644', 'stroke-opacity': 0.78, 'stroke-width': 1 }, waitPat);

    const stallPat = make('pattern', { id: 'qk-stall-hatch-' + original.core, width: 6, height: 6, patternUnits: 'userSpaceOnUse' }, defs);
    make('rect', { width: 6, height: 6, fill: 'rgba(224, 139, 79, 0.18)' }, stallPat);
    make('path', { d: 'M-1 1 L1 -1 M0 6 L6 0 M5 7 L7 5', stroke: '#e08b4f', 'stroke-opacity': 0.88, 'stroke-width': 1 }, stallPat);

    rows.forEach((row, i) => {
      const ry = rowYOf(i);
      if (row.isRef) {
        make('line', { x1: inset, x2: W - 24, y1: ry - 7, y2: ry - 7, stroke: '#3a3a3a', 'stroke-dasharray': '4 3' }, g);
      }
      make('rect', { class: 'qk-engine-row', x: LEFT, y: ry, width: W - LEFT - 24, height: ROW_H - 4, rx: 2, fill: row.isRef ? '#131313' : (i % 2 ? '#121212' : '#181818') }, g);
      make('line', { x1: branch, x2: branch + 12, y1: ry + (ROW_H - 4) / 2, y2: ry + (ROW_H - 4) / 2, stroke: '#383838' }, g);

      // Left axis: crisp two-line standard hardware pipe name + role subtitle
      const lbl = middle(row.label, LEFT - 12, ry + 14, row.isRef ? '#9a9a9a' : (row.key === 'CUBE' || row.key === 'VEC' ? '#f4f4f5' : '#dcdcdc'), 12);
      lbl.setAttribute('text-anchor', 'end');
      const sub = middle(row.sub, LEFT - 12, ry + 29, '#6e6e6e', 10);
      sub.setAttribute('text-anchor', 'end');
    });

    for (let i = 0; i <= 8; i++) {
      const gx = LEFT + (W - LEFT - 12) * i / 8;
      make('line', { x1: gx, x2: gx, y1: gridTop - 2, y2: plotBottom, stroke: '#242424' }, g);
    }

    const plot = make('g', { 'data-lane-camera': 'qk', 'clip-path': `url(#${clipId})` }, g);
    if (aic) {
      const group = before.filter(ev => Math.floor(ev.iter / 2) === Math.floor(state.iter / 2));
      const from = Math.min(...group.map(ev => ev.startUs)), to = Math.max(...group.map(ev => ev.endUs));
      make('rect', {
        class: 'qk-pair-window',
        x: xOf(from), y: gridTop - 2,
        width: Math.max(2, xOf(to) - xOf(from)), height: plotBottom - gridTop + 4,
        fill: '#ffffff', 'fill-opacity': 0.035, 'pointer-events': 'none',
        'data-pair-group': Math.floor(state.iter / 2)
      }, plot);
    }

    rows.forEach((row, index) => {
      const rowY = rowYOf(index) + 6;
      const barH = ROW_H - 16;
      const matched = before.filter(ev => {
        if (row.isRef) return ev.related && row.ops.includes(ev.op);
        return !ev.related && row.ops.includes(ev.op);
      });

      for (const ev of matched) {
        const from = Math.max(viewStart, ev.startUs), to = Math.min(viewEnd, ev.endUs);
        if (to <= from) continue;
        const paired = aic && Math.floor(ev.iter / 2) === Math.floor(state.iter / 2);
        const linked = ev.iter === state.iter && ['dependency', 'pv'].includes(state.stage) && ['mm', 'send_score', 'wait_p', 'l0_stall', 'scale', 'exp', 'reduce', 'send_p', 'recv_p', 'pv'].includes(ev.op);
        const repeat = ev.op === 'q' && ev.iter > 0;
        const isWait = ev.op === 'wait_p' || ev.op === 'wait_score';
        const isStall = ev.op === 'l0_stall';
        const selected = (state.object === ev.op || (state.object === 'softmax' && ev.stage === 'softmax')) && ev.iter === state.iter;

        const b = make('g', {
          class: 'qk-pipe-event' + (ev.stage === state.stage ? ' stage-related' : '') + (paired ? ' pair-related' : '') + (linked ? ' dependency-related' : '') + (repeat ? ' qk-repeat-event' : '') + (selected ? ' selected' : ''),
          role: 'button', tabindex: 0,
          'data-qk-version': 'before',
          'data-qk-inline-event': ev.op,
          'data-qk-stage': ev.stage,
          'data-fragment': ev.iter,
          'data-pair-group': Math.floor(ev.iter / 2),
          'data-event-leaf': ev.leaf,
          'data-related-aiv': String(!!ev.related),
          'data-qk-inline-iter': ev.iter,
          'data-event-start': ev.startUs,
          'data-event-end': ev.endUs,
          'aria-pressed': selected
        }, plot);

        const ex = xOf(from), ew = Math.max(1.2, xOf(to) - ex);
        const fill = repeat
          ? '#e08b4f'
          : isStall
            ? `url(#qk-stall-hatch-${original.core})`
            : isWait
              ? `url(#qk-wait-hatch-${original.core})`
              : ev.op === 'pv'
                ? '#989898'
                : ev.op === 'recv_p'
                  ? '#b8b8b8'
                  : row.color;
        const stroke = selected ? '#ffffff' : isWait ? '#fd5644' : isStall ? '#e08b4f' : linked ? '#a8a8a8' : 'none';
        make('rect', { x: ex, y: rowY, width: ew, height: barH, rx: 2, fill, stroke, 'stroke-width': selected ? 2 : (isWait || isStall || linked ? 1 : 0) }, b);

        // Concise in-bar label when wide enough
        let inLabel = '';
        let inColor = '#111111';
        if (ev.op === 'mm') inLabel = 'QK' + subscript(ev.iter);
        else if (ev.op === 'pv') inLabel = 'PV' + subscript(ev.iter);
        else if (ev.op === 'q') inLabel = (repeat && ew >= 42) ? 'Q(重复)' : 'Q';
        else if (ev.op === 'kv') inLabel = 'KV';
        else if (ev.op === 'recv_p') inLabel = '←P';
        else if (isStall) { inLabel = '等L0B'; inColor = '#f6c299'; }
        else if (isWait) { inLabel = ev.op === 'wait_p' ? 'wait P' : 'wait QK'; inColor = '#ffb4ab'; }
        else if (ev.op === 'send_score') inLabel = 'S→';
        else if (ev.op === 'write_o') inLabel = 'O';
        else if (ev.op === 'exp') inLabel = 'exp';

        if (inLabel && ew >= (inLabel.length * 6.4 + 8)) {
          const caption = middle(inLabel, ex + ew / 2, rowY + barH / 2 + 0.5, inColor, 10.5, b);
          caption.setAttribute('text-anchor', 'middle');
          caption.setAttribute('pointer-events', 'none');
        }

        make('rect', { x: ex - 2, y: rowY - 2, width: Math.max(7, ew + 4), height: barH + 4, fill: 'transparent' }, b);
        const title = make('title', {}, b);
        const desc = isStall
          ? 'MTE1 阻塞 · L0B 64/64K 槽位打满，等前一片释放'
          : isWait
            ? (ev.op === 'wait_p' ? 'SU 同步空泡 (wait_flag) · 等 aiv0 返回 P' : 'SU 同步空泡 (wait_flag) · 等 AIC 推送 QK 分数')
            : repeat
              ? 'MTE2 冗余搬运 · 同一 Q (32 KiB) 重复从 GM 搬入 L1，挤占 KV 带宽'
              : ev.op === 'kv'
                ? 'MTE2 · KV (128 KiB) 从 GM 搬入 L1'
                : ev.op === 'recv_p'
                  ? 'MTE2 · 接收 AIV 返回的 P (8 KiB)'
                  : ev.op === 'l0'
                    ? 'MTE1 · L1 → L0A/L0B 提取'
                    : ev.op === 'mm'
                      ? 'CUBE · QK 矩阵计算'
                      : ev.op === 'pv'
                        ? 'CUBE · PV 矩阵计算'
                        : ev.op === 'send_score'
                          ? 'FIXP · L0C 发出 QK 分数 → AIV'
                          : ev.op === 'write_o'
                            ? 'FIXP · L0C 写回局部 O → GM'
                            : row.label;
        title.textContent = `[${row.label}] 分片 ${ev.iter} · 第 ${ev.iter + 1} 轮 · ${desc} · ${us(ev.endUs - ev.startUs)}`;
      }
    });

    for (const t of [start, original.endUs]) {
      make('line', { x1: xOf(t), x2: xOf(t), y1: gridTop - 2, y2: plotBottom, stroke: '#858585', 'stroke-dasharray': '3 4', 'stroke-opacity': 0.5, 'pointer-events': 'none' }, plot);
    }

    // Cross-pipe dependency arrows for active pair
    if (aic) {
      const first = Math.floor(state.iter / 2) * 2;
      const pipeRowOf = op => {
        if (op === 'su' || op === 'wait_p') return 0;
        if (op === 'q' || op === 'kv' || op === 'recv_p') return 1;
        if (op === 'l0' || op === 'l0_stall') return 2;
        if (op === 'mm' || op === 'pv') return 3;
        if (op === 'send_score' || op === 'write_o') return 4;
        return 5; // aiv0 · VEC
      };
      const marker = make('marker', { id: 'qk-dep-arrow-' + original.core, viewBox: '0 0 6 6', refX: 5, refY: 3, markerWidth: 5, markerHeight: 5, orient: 'auto' }, defs);
      make('path', { d: 'M0 0 L6 3 L0 6', fill: '#bdbdbd' }, marker);
      for (const iter of [first, first + 1]) {
        for (const [from, to] of [['mm', 'send_score'], ['send_score', 'scale'], ['send_p', 'recv_p'], ['recv_p', 'pv']]) {
          const a = before.find(ev => ev.iter === iter && ev.op === from);
          const b = before.find(ev => ev.iter === iter && ev.op === to);
          if (!a || !b) continue;
          const y1 = rowYOf(pipeRowOf(from)) + (ROW_H - 2) / 2;
          const y2 = rowYOf(pipeRowOf(to)) + (ROW_H - 2) / 2;
          make('path', {
            class: 'qk-dependency-link',
            d: `M${xOf(a.endUs)} ${y1} L${xOf(b.startUs)} ${y2}`,
            fill: 'none',
            stroke: iter === state.iter ? '#bdbdbd' : '#555555',
            'stroke-width': 1,
            'stroke-dasharray': '3 3',
            'marker-end': `url(#qk-dep-arrow-${original.core})`,
            'pointer-events': 'none',
            'data-dependency-from': from,
            'data-dependency-to': to,
            'data-dependency-iter': iter
          }, plot);
        }
      }
    }

    return g;
  }

  function chooseInline(op, iter) {
    if (op) {
      state.object = op;
      state.stage = stageFor(op);
      state.pipelinePass = passFor(op);
    }
    state.iter = Math.max(0, Math.min(31, Number(iter)));
    callbacks?.redraw?.(false);
    try {
      window.parent.postMessage({
        type: 'poi-sync-from-pipeline',
        op: state.object,
        stage: state.stage,
        iter: state.iter,
        anomalyId: opToAnomaly(state.object),
        rowIdx: opToComputeRow(state.object, state.stage)
      }, '*');
    } catch (_) {}
  }

  function syncFromPass(op, iter) {
    if (!op) return;
    state.object = op;
    state.stage = stageFor(op);
    state.pipelinePass = passFor(op);
    if (Number.isFinite(iter)) {
      const pairBase = Math.floor(state.iter / 2) * 2;
      state.iter = Math.max(0, Math.min(31, pairBase + (iter % 2)));
    }
    callbacks?.redraw?.(false);
  }

  function openPass() {
    try {
      window.parent.postMessage({
        type: 'poi-open-pass-panel',
        leafName: state.leaf || 'qk_pv_aic',
        lockRow: opToComputeRow(state.object, state.stage)
      }, '*');
    } catch (_) {}
  }

  window.addEventListener('message', (ev) => {
    const msg = ev && ev.data;
    if (msg && msg.type === 'poi-sync-from-pass') {
      syncFromPass(msg.op, msg.iter);
    }
  });

  return { init, update, bindInline, isTarget, selectCore, hero, withLongBlock, inlineEvents, renderInline, chooseInline, syncFromPass, stopHoist, openPass, selectionCore: () => pendingCore ?? state.core };
})();
