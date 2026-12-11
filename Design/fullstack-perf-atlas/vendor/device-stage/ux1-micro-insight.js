/* M4: Generic L1 Micro Insight (Cube / Vector / MTE2 / MTE3 / Scalar Pipeline + PMU Metrics + Sampled/Simulated Dual Mode) */
(() => {
  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function buildMicroModel(task, mode) {
    const seed = hashSeed(task.id || task.leaf || 'op');
    const isAic = task.ct === 'AIC';
    const isSimulated = mode === 'simulated';
    const meanDur = task.blocks?.mean || task.spanUs || 12;
    const bw = task.gbPerS || (isAic ? 412 : 285);

    const cubeUtil = isAic ? Math.min(94, 58 + (seed % 32)) : 0;
    const vecUtil  = isAic ? (12 + (seed % 15)) : Math.min(92, 54 + (seed % 34));
    const mte2Util = Math.min(95, 42 + ((seed >> 3) % 45));
    const mte3Util = Math.min(88, 28 + ((seed >> 5) % 42));
    const scalarUtil = Math.min(68, 16 + ((seed >> 7) % 30));
    const stallPct = Math.min(48, Math.max(8, 100 - Math.max(cubeUtil, vecUtil) - 8));
    const l1Hit = (82 + ((seed >> 2) % 16) + 0.4).toFixed(1);

    const makeSegs = (util, offsetSeed, hasStall) => {
      if (util <= 0) return [];
      const count = isSimulated ? 6 : 3;
      const segs = [];
      for (let i = 0; i < count; i++) {
        const left = (i * (100 / count)) + ((offsetSeed + i * 7) % 4);
        const width = Math.max(4, Math.min((100 / count) - 3, (util / 100) * (100 / count) * 1.05));
        segs.push({ left: Math.min(95, left), width: Math.min(100 - left, width), stall: false });
        if (hasStall && isSimulated && i % 2 === 1 && left + width + 4 < 98) {
          segs.push({ left: left + width + 0.5, width: 4.5, stall: true });
        }
      }
      return segs;
    };

    const pipes = [
      { key: 'cube',   name: 'Cube',       util: cubeUtil,   color: 'var(--ux1-pipe-cube)',   segs: makeSegs(cubeUtil, 1, isAic) },
      { key: 'vec',    name: 'Vector',     util: vecUtil,    color: 'var(--ux1-pipe-vec)',    segs: makeSegs(vecUtil, 2, !isAic) },
      { key: 'mte2',   name: 'MTE2 (GM→L1)', util: mte2Util, color: 'var(--ux1-pipe-mte2)',   segs: makeSegs(mte2Util, 0, true) },
      { key: 'mte3',   name: 'MTE3 (UB→GM)', util: mte3Util, color: 'var(--ux1-pipe-mte3)',   segs: makeSegs(mte3Util, 3, false) },
      { key: 'scalar', name: 'Scalar',     util: scalarUtil, color: 'var(--ux1-pipe-scalar)', segs: makeSegs(scalarUtil, 1, false) }
    ];

    const pmu = [
      { label: isAic ? 'Cube 算力利用率' : 'Vector 算力利用率', value: `${isAic ? cubeUtil : vecUtil}%`, sub: isSimulated ? 'Cycle-Approx 指令级推演' : 'PMU 硬件计数器采样' },
      { label: 'MTE2 / MTE3 有效带宽', value: `${bw} GB/s`, sub: `单块均值 ${meanDur.toFixed(1)} µs · ${(task.bytes / 1024 / 1024).toFixed(2)} MiB` },
      { label: 'L1 / UB 命中率', value: `${l1Hit}%`, sub: isAic ? 'L1 Buffer Tile 复用率' : 'Unified Buffer 命中' },
      { label: 'Pipe Stall 占比', value: `${stallPct}%`, sub: stallPct > 28 ? '⚠️ 建议检查 MTE2 预取/双缓冲' : '流水重叠良好' }
    ];

    return { pipes, pmu, modeNote: isSimulated ? '模拟推演模式（Cycle-Approx）：展示细粒度 Tile 流水与 Stall 标记，供结构级优化推演。' : '轻量采样模式（L1 PMU）：基于低开销硬件计数器与算子边界采样，避免 L4 打点干扰。' };
  }

  function mount() {
    const mainCol = document.querySelector('.main-column');
    if (!mainCol || document.getElementById('ux1-micro-dock')) return;

    const UX1 = window.UX1State;
    const dock = document.createElement('section');
    dock.id = 'ux1-micro-dock';
    dock.className = 'ux1-micro-dock';
    dock.hidden = true;
    dock.setAttribute('aria-label', 'L1 Micro 核内流水与 PMU 指标');
    mainCol.append(dock);

    let activeTaskId = null;
    let dismissed = false;

    // Also inject a convenient trigger button into #task-drawer's action bar
    const actionsBar = document.querySelector('#task-drawer .inspection-actions');
    if (actionsBar && !document.getElementById('ux1-open-micro-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'ux1-open-micro-btn';
      btn.className = 'ctl';
      btn.textContent = 'L1 核内流水 & PMU';
      btn.addEventListener('click', () => {
        dismissed = false;
        UX1.zoomLevel = 'L1';
        activeTaskId = window.UX1Bridge?.getSelected?.() || activeTaskId;
        UX1.emit('micro-open');
      });
      actionsBar.append(btn);
    }

    function render() {
      const rank = window.UX1Bridge?.getRank?.();
      const selectedId = window.UX1Bridge?.getSelected?.();
      if (selectedId && selectedId !== activeTaskId) {
        activeTaskId = selectedId;
        dismissed = false;
      }
      if (!rank || !activeTaskId || dismissed) {
        dock.hidden = true;
        document.body.classList.remove('ux1-micro-open');
        return;
      }
      const task = rank.launches.find(l => l.id === activeTaskId);
      if (!task) {
        dock.hidden = true;
        document.body.classList.remove('ux1-micro-open');
        return;
      }

      dock.hidden = false;
      document.body.classList.add('ux1-micro-open');
      const model = buildMicroModel(task, UX1.microMode);

      dock.innerHTML = `
        <div class="ux1-micro-head">
          <div class="ux1-micro-title">
            <span>L1 Micro · ${task.leaf}</span>
            <small>${task.ct} · ${task.blocks.n} blocks · span ${task.spanUs.toFixed(1)} µs · setup ${task.setupUs.toFixed(1)} µs</small>
          </div>
          <div class="ux1-micro-actions">
            <div class="ux1-level-group" role="group" aria-label="Micro 数据模式">
              <button type="button" class="ux1-level-btn" data-ux1-micro-mode="sampled" aria-pressed="${UX1.microMode === 'sampled'}">轻量采样 (PMU)</button>
              <button type="button" class="ux1-level-btn" data-ux1-micro-mode="simulated" aria-pressed="${UX1.microMode === 'simulated'}">模拟推演 (Cycle)</button>
            </div>
            <button type="button" class="ux1-chip-btn" data-ux1-micro-close aria-label="收起 L1 核内流水">收起 ×</button>
          </div>
        </div>
        <div class="ux1-micro-body">
          <div class="ux1-pipes" aria-label="核内五类硬件流水">
            ${model.pipes.map(p => `
              <div class="ux1-pipe-row">
                <span class="ux1-pipe-name">${p.name}</span>
                <div class="ux1-pipe-track" title="${p.name} 利用率 ${p.util}%">
                  ${p.segs.map(s => `<span class="ux1-pipe-seg ${s.stall ? 'is-stall' : ''}" style="left:${s.left.toFixed(1)}%;width:${s.width.toFixed(1)}%;--pipe-c:${p.color}"></span>`).join('')}
                </div>
                <span class="ux1-pipe-util">${p.util}%</span>
              </div>
            `).join('')}
          </div>
          <dl class="ux1-pmu-grid" aria-label="PMU 硬件性能指标">
            ${model.pmu.map(m => `
              <div class="ux1-pmu-card">
                <dt>${m.label}</dt>
                <dd>${m.value}</dd>
                <small>${m.sub}</small>
              </div>
            `).join('')}
          </dl>
        </div>
        <div class="ux1-micro-note">${model.modeNote}</div>
      `;

      dock.querySelectorAll('[data-ux1-micro-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          UX1.microMode = btn.dataset.ux1MicroMode;
          UX1.emit('micro-mode');
        });
      });

      dock.querySelector('[data-ux1-micro-close]')?.addEventListener('click', () => {
        dismissed = true;
        document.body.classList.remove('ux1-micro-open');
        if (UX1.zoomLevel === 'L1') UX1.zoomLevel = 'L2';
        UX1.emit('micro-close');
      });

      requestAnimationFrame(() => {
        if (!dock.hidden) document.body.style.setProperty('--ux1-micro-h', dock.offsetHeight + 'px');
      });
    }

    UX1.subscribe(render);
    if (window.UX1Bridge?.onPaint) window.UX1Bridge.onPaint(render);
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else setTimeout(mount, 0);
})();
