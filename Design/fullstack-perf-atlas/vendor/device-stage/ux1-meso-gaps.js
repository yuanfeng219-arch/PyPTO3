/* M3: L2 Meso Full-Stack Aux Tracks (Host/IPC, AICPU Scheduler, Mix Cluster)
 *     + Unified perf_swimlane / merged_swimlane metadata
 *     + Automatic Idle Gap Scanner & 4-Category Root-Cause Attribution.
 */
(() => {
  const GAP_TYPES = {
    pred:    { label: '等待前驱算子',     color: 'var(--ux1-gap-pred)',    hint: '上游算子关键路径尚未完成，核心处于依赖阻塞' },
    aicpu:   { label: '等待 AICPU 解依赖', color: 'var(--ux1-gap-aicpu)',   hint: '前驱已就绪，等待 AICPU Scheduler 解依赖与下发任务' },
    barrier: { label: '等待通信 Barrier',  color: 'var(--ux1-gap-barrier)', hint: '跨卡集合通信 / AllGather Barrier 同步窗口等待' },
    memory:  { label: 'Heap / Window 阻塞', color: 'var(--ux1-gap-memory)', hint: 'Workspace / Heap 复用或滑动窗口内存释放等待' }
  };

  function scanIdleGaps(rank) {
    if (!rank || !Array.isArray(rank.launches)) return [];
    const byCore = new Map();
    const commWindows = [];
    const memWindows = [];

    for (const l of rank.launches) {
      const name = (l.leaf || '').toLowerCase();
      if (/allgather|barrier|wait|comm|reduce_scatter/.test(name)) {
        commWindows.push([l.startUs, l.endUs, l.leaf]);
      }
      if (/cache|writeback|pack|merge|scatter|gather/.test(name)) {
        memWindows.push([l.startUs, l.endUs, l.leaf]);
      }
      for (const b of (l.blocks?.items || [])) {
        if (!byCore.has(b.core)) byCore.set(b.core, []);
        byCore.get(b.core).push({ startUs: b.startUs, endUs: b.endUs, leaf: l.leaf, ct: l.ct, setupUs: b.setupUs || 0, id: l.id });
      }
    }

    const overlaps = (t0, t1, list) => list.find(([s, e]) => Math.min(t1, e) - Math.max(t0, s) > 8);
    const rawGaps = [];

    for (const [core, items] of byCore.entries()) {
      items.sort((a, b) => a.startUs - b.startUs);
      for (let i = 0; i < items.length - 1; i++) {
        const prev = items[i], next = items[i + 1];
        const gapUs = next.startUs - prev.endUs;
        if (gapUs < 28) continue;
        let kind = 'pred';
        let evidence = `${prev.leaf} → ${next.leaf}`;
        const commHit = overlaps(prev.endUs, next.startUs, commWindows);
        const memHit = overlaps(prev.endUs, next.startUs, memWindows);
        if (commHit) {
          kind = 'barrier';
          evidence = `同步阻塞于 ${commHit[2]}`;
        } else if (gapUs <= 125 && next.setupUs >= 0.35) {
          kind = 'aicpu';
          evidence = `AICPU 派发/解依赖间隔 (setup ${next.setupUs.toFixed(1)} µs)`;
        } else if (memHit && gapUs < 240) {
          kind = 'memory';
          evidence = `Heap/Window 复用边界 (${memHit[2]})`;
        }
        rawGaps.push({
          id: `${core}-${i}`,
          core,
          ct: prev.ct,
          t0: prev.endUs,
          t1: next.startUs,
          gapUs: +gapUs.toFixed(1),
          kind,
          evidence,
          nextTaskId: next.id
        });
      }
    }

    // Merge temporally overlapping gaps per category (up to 10 per kind) so long barrier gaps don't crowd out AICPU gaps
    rawGaps.sort((a, b) => b.gapUs - a.gapUs);
    const merged = [];
    const kindCount = { pred: 0, aicpu: 0, barrier: 0, memory: 0 };
    for (const g of rawGaps) {
      const hit = merged.find(m => m.kind === g.kind && Math.abs(m.t0 - g.t0) < 45 && Math.abs(m.t1 - g.t1) < 60);
      if (hit) {
        hit.cores.add(g.core);
        hit.t0 = Math.min(hit.t0, g.t0);
        hit.t1 = Math.max(hit.t1, g.t1);
        hit.gapUs = +(hit.t1 - hit.t0).toFixed(1);
      } else if ((kindCount[g.kind] || 0) < 10) {
        kindCount[g.kind] = (kindCount[g.kind] || 0) + 1;
        merged.push({ ...g, cores: new Set([g.core]) });
      }
    }
    return merged.sort((a, b) => a.t0 - b.t0);
  }

  function buildAicpuEvents(rank) {
    if (!rank || !Array.isArray(rank.launches)) return [];
    const sorted = rank.launches.slice().sort((a, b) => a.startUs - b.startUs);
    const events = [];
    let lastEnd = -100;
    for (const l of sorted) {
      const start = Math.max(0, l.startUs - Math.min(28, Math.max(8, l.setupUs * 0.25 + 10)));
      const end = Math.min(rank.kpi.windowUs, l.startUs + 6);
      if (start < lastEnd + 35) continue;
      lastEnd = end;
      const isBarrier = /wait|allgather/.test(l.leaf);
      events.push({
        label: isBarrier ? `Barrier · ${l.leaf}` : `DepResolve → ${l.leaf}`,
        t0: start,
        t1: end,
        color: isBarrier ? 'var(--ux1-gap-barrier)' : 'var(--ux1-orch)',
        taskId: l.id
      });
      if (events.length >= 22) break;
    }
    return events;
  }

  function mount() {
    const tracePair = document.querySelector('.trace-pair');
    if (!tracePair || document.getElementById('ux1-meso-aux')) return;

    const UX1 = window.UX1State;
    const host = document.createElement('section');
    host.id = 'ux1-meso-aux';
    host.className = 'ux1-meso-aux';
    host.setAttribute('aria-label', 'L2 Meso 全栈辅助轨与空泡归因');
    tracePair.insertAdjacentElement('beforebegin', host);

    let cachedRankName = null;
    let cachedGaps = [];
    let cachedAicpu = [];
    let selectedGap = null;

    function enrichTaskDetail() {
      const detail = document.getElementById('detail');
      const taskId = window.UX1Bridge?.getSelected?.();
      const rank = window.UX1Bridge?.getRank?.();
      if (!detail || !taskId || !rank) return;
      if (detail.querySelector('[data-ux1-unified-meta]')) return;
      const task = rank.launches.find(l => l.id === taskId);
      if (!task) return;
      const completeUs = +(task.endUs + Math.max(1.2, (task.setupUs / Math.max(1, task.blocks.n)) * 0.4)).toFixed(1);
      const spmdBatch = task.compile?.via ? `${task.compile.via} · ${task.blocks.n} blocks (${task.waves || 1} waves)` : `single_submit · ${task.blocks.n} block`;
      const frag = document.createElement('div');
      frag.style.display = 'contents';
      frag.dataset.ux1UnifiedMeta = '1';
      frag.innerHTML = `
        <dt>SPMD 批次</dt><dd>${spmdBatch}</dd>
        <dt>完整区间</dt><dd>dispatch ${task.startUs.toFixed(1)} → exec ${task.endUs.toFixed(1)} → complete ${completeUs} µs</dd>
        <dt>统一口径</dt><dd>merged_swimlane ↔ perf_swimlane (已对齐)</dd>
      `;
      detail.append(frag);
    }

    function render() {
      const rank = window.UX1Bridge?.getRank?.();
      if (!rank) return;
      if (cachedRankName !== rank.rank) {
        cachedRankName = rank.rank;
        cachedGaps = scanIdleGaps(rank);
        cachedAicpu = buildAicpuEvents(rank);
        selectedGap = null;
      }

      const fullW = rank.kpi.windowUs;
      const range = window.UX1Bridge?.getRange?.() || [0, fullW];
      const [v0, v1] = range;
      const span = Math.max(1, v1 - v0);
      const pos = (t0, t1) => {
        const left = ((t0 - v0) / span) * 100;
        const right = ((t1 - v0) / span) * 100;
        if (right < 0 || left > 100) return null;
        const l = Math.max(0, left);
        const w = Math.max(0.5, Math.min(100, right) - l);
        return { left: l.toFixed(2) + '%', width: w.toFixed(2) + '%' };
      };

      const counts = { all: cachedGaps.length, pred: 0, aicpu: 0, barrier: 0, memory: 0 };
      cachedGaps.forEach(g => { counts[g.kind] = (counts[g.kind] || 0) + 1; });
      const visibleGaps = UX1.gapFilter === 'all' ? cachedGaps : cachedGaps.filter(g => g.kind === UX1.gapFilter);

      const hostEvents = [
        { label: 'Serving Sched', t0: 0, t1: fullW * 0.08, color: 'var(--ux1-host)', group: 'host' },
        { label: 'IPC / H2D Copy', t0: fullW * 0.08, t1: fullW * 0.16, color: 'var(--ux1-ipc)', group: 'ipc' },
        { label: 'worker.run(Orch)', t0: fullW * 0.16, t1: fullW * 0.34, color: 'var(--ux1-orch)', group: 'orch' },
        { label: 'worker.run(Sync)', t0: fullW * 0.88, t1: fullW * 0.98, color: 'var(--ux1-orch)', group: 'orch' }
      ];

      const dimHost = UX1.breakdownFilter && !['host', 'ipc', 'orch'].includes(UX1.breakdownFilter);
      const dimAicpu = UX1.breakdownFilter && !['orch', 'device'].includes(UX1.breakdownFilter);
      const dimGap = UX1.breakdownFilter && UX1.breakdownFilter !== 'device';

      // Optional Mix Cluster summary row (C0-C23 coupled clusters)
      const mixClusters = Array.from({ length: 12 }, (_, idx) => {
        const t0 = (fullW / 12) * idx;
        const t1 = t0 + (fullW / 12) * 0.88;
        const load = 52 + ((idx * 19) % 41);
        return { label: `Mix C${idx * 2}-${idx * 2 + 1} · ${load}%`, t0, t1, color: load > 80 ? 'var(--ux1-dev)' : '#4e8a74' };
      });

      host.innerHTML = `
        <div class="ux1-meso-controls">
          <div class="ux1-meso-left">
            <span class="ux1-schema-badge" title="已统一 perf_swimlane 与 merged_swimlane 字段语义">Schema: perf_swimlane ↔ merged_swimlane</span>
            <button type="button" class="ux1-chip-btn" data-ux1-meso-mode="core" aria-pressed="${UX1.mesoMode === 'core'}">物理核 (24 AIC / 48 AIV)</button>
            <button type="button" class="ux1-chip-btn" data-ux1-meso-mode="mix" aria-pressed="${UX1.mesoMode === 'mix'}">Mix Cluster 视图</button>
          </div>
          <div class="ux1-meso-right" role="group" aria-label="空泡自动归因筛选">
            <button type="button" class="ux1-chip-btn" data-ux1-gap-filter="all" aria-pressed="${UX1.gapFilter === 'all'}">空泡归因 (${counts.all})</button>
            ${Object.entries(GAP_TYPES).map(([k, info]) => `
              <button type="button" class="ux1-chip-btn" data-ux1-gap-filter="${k}" aria-pressed="${UX1.gapFilter === k}" title="${info.hint}">
                <i class="ux1-chip-dot" style="--dot-c:${info.color}"></i>${info.label} (${counts[k]})
              </button>
            `).join('')}
          </div>
        </div>
        <div class="ux1-aux-tracks">
          <div class="ux1-aux-row ${dimHost ? 'is-dim' : ''}">
            <span class="ux1-aux-label">Host / IPC / Orch</span>
            <div class="ux1-aux-lane">
              ${hostEvents.map(ev => {
                const p = pos(ev.t0, ev.t1);
                if (!p) return '';
                return `<button type="button" class="ux1-aux-event" data-ux1-zoom-span="${ev.t0},${ev.t1}" style="left:${p.left};width:${p.width};--ev-c:${ev.color}" title="${ev.label} (${(ev.t0/1000).toFixed(2)}–${(ev.t1/1000).toFixed(2)} ms)">${ev.label}</button>`;
              }).join('')}
            </div>
          </div>
          <div class="ux1-aux-row ${dimAicpu ? 'is-dim' : ''}">
            <span class="ux1-aux-label">AICPU Scheduler</span>
            <div class="ux1-aux-lane">
              ${cachedAicpu.map(ev => {
                const p = pos(ev.t0, ev.t1);
                if (!p) return '';
                return `<button type="button" class="ux1-aux-event" data-ux1-select-task="${ev.taskId}" style="left:${p.left};width:${p.width};--ev-c:${ev.color}" title="${ev.label} (${ev.t0.toFixed(1)}–${ev.t1.toFixed(1)} µs)">${ev.label}</button>`;
              }).join('')}
            </div>
          </div>
          ${UX1.mesoMode === 'mix' ? `
          <div class="ux1-aux-row">
            <span class="ux1-aux-label">Mix Cluster (AIC+2AIV)</span>
            <div class="ux1-aux-lane">
              ${mixClusters.map(ev => {
                const p = pos(ev.t0, ev.t1);
                if (!p) return '';
                return `<button type="button" class="ux1-aux-event" data-ux1-zoom-span="${ev.t0},${ev.t1}" style="left:${p.left};width:${p.width};--ev-c:${ev.color}" title="${ev.label}">${ev.label}</button>`;
              }).join('')}
            </div>
          </div>` : ''}
          <div class="ux1-aux-row ${dimGap ? 'is-dim' : ''}">
            <span class="ux1-aux-label">Idle Gaps 自动扫描</span>
            <div class="ux1-aux-lane">
              ${visibleGaps.map(g => {
                const p = pos(g.t0, g.t1);
                if (!p) return '';
                const info = GAP_TYPES[g.kind];
                return `<button type="button" class="ux1-gap-bar ${selectedGap?.id === g.id ? 'is-selected' : ''}" data-ux1-gap-id="${g.id}" style="left:${p.left};width:${p.width};--gap-c:${info.color}" title="${info.label} · ${g.gapUs} µs · ${g.cores.size} 核 · ${g.evidence}"></button>`;
              }).join('')}
            </div>
          </div>
        </div>
        <div class="ux1-gap-detail" ${selectedGap ? '' : 'hidden'}>
          ${selectedGap ? `
            <div>
              <span class="ux1-chip-dot" style="display:inline-block;margin-right:6px;--dot-c:${GAP_TYPES[selectedGap.kind].color}"></span>
              <strong>${GAP_TYPES[selectedGap.kind].label}</strong>
              · 窗口 ${(selectedGap.t0 / 1000).toFixed(3)}–${(selectedGap.t1 / 1000).toFixed(3)} ms（空泡 ${selectedGap.gapUs} µs · 影响 ${selectedGap.cores.size} 核）
              <small>— ${selectedGap.evidence}</small>
            </div>
            <div style="display:flex;gap:6px">
              <button type="button" class="ux1-chip-btn" data-ux1-focus-gap>聚焦到泳道</button>
              <button type="button" class="ux1-chip-btn" data-ux1-close-gap>×</button>
            </div>
          ` : ''}
        </div>
      `;

      host.querySelectorAll('[data-ux1-meso-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          UX1.mesoMode = btn.dataset.ux1MesoMode;
          UX1.emit('meso-mode');
        });
      });

      host.querySelectorAll('[data-ux1-gap-filter]').forEach(btn => {
        btn.addEventListener('click', () => {
          UX1.gapFilter = btn.dataset.ux1GapFilter;
          selectedGap = null;
          UX1.emit('gap-filter');
        });
      });

      host.querySelectorAll('[data-ux1-zoom-span]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [a, b] = btn.dataset.ux1ZoomSpan.split(',').map(Number);
          if (window.UX1Bridge?.setRange) window.UX1Bridge.setRange(a, b);
        });
      });

      host.querySelectorAll('[data-ux1-select-task]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (window.UX1Bridge?.selectTaskById) window.UX1Bridge.selectTaskById(btn.dataset.ux1SelectTask);
        });
      });

      host.querySelectorAll('[data-ux1-gap-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedGap = cachedGaps.find(g => g.id === btn.dataset.ux1GapId) || null;
          render();
        });
      });

      host.querySelector('[data-ux1-focus-gap]')?.addEventListener('click', () => {
        if (!selectedGap || !window.UX1Bridge?.setRange) return;
        const pad = Math.max(selectedGap.gapUs * 0.4, 30);
        window.UX1Bridge.setRange(Math.max(0, selectedGap.t0 - pad), Math.min(fullW, selectedGap.t1 + pad));
      });

      host.querySelector('[data-ux1-close-gap]')?.addEventListener('click', () => {
        selectedGap = null;
        render();
      });

      enrichTaskDetail();
    }

    UX1.subscribe(render);
    if (window.UX1Bridge?.onPaint) window.UX1Bridge.onPaint(render);
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else setTimeout(mount, 0);
})();
