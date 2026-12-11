/* M1: Top E2E Breakdown Bar (Host/Serving + IPC/H2D + worker.run + Device Effective)
 *     & Profiling Level (L1 / L4) Probe Overhead Indicator.
 */
(() => {
  const UX1 = (window.UX1State = window.UX1State || {
    profilingLevel: 'L1',
    breakdownFilter: null,
    zoomLevel: 'L2',
    macroStage: 'decode',
    activeLayer: 3,
    loadedChunks: new Set([3]),
    mesoMode: 'core', // 'core' | 'mix'
    gapFilter: 'all',
    microMode: 'sampled', // 'sampled' | 'simulated'
    listeners: new Set(),
    subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
    emit(reason) { this.listeners.forEach(fn => { try { fn(this, reason); } catch (e) { console.error(e); } }); }
  });

  const PROFILES = {
    L1: {
      label: 'L1 轻量采样',
      probeMs: 0.08,
      hostMs: 0.58,
      ipcMs: 0.44,
      orchMs: 0.92,
      warn: false,
      note: '估算探针延迟 +0.08 ms (+1.1%) · 适合绝对耗时基准'
    },
    L4: {
      label: 'L4 全量打点',
      probeMs: 0.94,
      hostMs: 0.66,
      ipcMs: 0.48,
      orchMs: 1.74,
      warn: true,
      note: '估算探针延迟 +0.94 ms (+11.2%) · ⚠️ 放大 worker.run 与短算子 Setup，慎作绝对基准'
    }
  };

  function postAgentContext(payload) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'ux1:context', payload }, '*');
    }
  }

  function mount() {
    const header = document.getElementById('run-header');
    if (!header || document.getElementById('ux1-e2e-bar')) return;

    const bar = document.createElement('section');
    bar.id = 'ux1-e2e-bar';
    bar.className = 'ux1-e2e-bar';
    bar.setAttribute('aria-label', '端到端三口径分解条与采集探针提示');
    header.insertAdjacentElement('afterend', bar);

    function computeSegments() {
      const rank = window.UX1Bridge?.getRank?.();
      const devMs = rank ? +(rank.kpi.windowUs / 1000).toFixed(2) : 5.49;
      const p = PROFILES[UX1.profilingLevel] || PROFILES.L1;
      const totalMs = +(p.hostMs + p.ipcMs + p.orchMs + devMs).toFixed(2);
      const pct = v => ((v / totalMs) * 100).toFixed(1) + '%';
      return {
        totalMs,
        profile: p,
        segments: [
          { id: 'host', label: 'Host / Serving', ms: p.hostMs, pct: pct(p.hostMs), color: 'var(--ux1-host)', rangeRatio: [0, 0.12] },
          { id: 'ipc', label: 'IPC / H2D', ms: p.ipcMs, pct: pct(p.ipcMs), color: 'var(--ux1-ipc)', rangeRatio: [0.06, 0.22] },
          { id: 'orch', label: 'worker.run (Orch/Sched)', ms: p.orchMs, pct: pct(p.orchMs), color: 'var(--ux1-orch)', rangeRatio: [0.15, 0.55] },
          { id: 'device', label: 'Device Effective', ms: devMs, pct: pct(devMs), color: 'var(--ux1-dev)', rangeRatio: [0, 1] }
        ]
      };
    }

    function render() {
      const { totalMs, profile, segments } = computeSegments();
      const activeSeg = segments.find(s => s.id === UX1.breakdownFilter);

      bar.innerHTML = `
        <div class="ux1-e2e-top">
          <div class="ux1-e2e-title">
            <strong>E2E Total ${totalMs.toFixed(2)} ms</strong>
            <span class="ux1-e2e-formula">= Host/Serving + IPC/H2D + worker.run(Orch/Sched) + Device Effective</span>
          </div>
          <div class="ux1-probe-strip">
            <div class="ux1-level-group" role="group" aria-label="Profiling 采集级别">
              <button type="button" class="ux1-level-btn" data-ux1-level="L1" aria-pressed="${UX1.profilingLevel === 'L1'}">L1 轻量</button>
              <button type="button" class="ux1-level-btn" data-ux1-level="L4" aria-pressed="${UX1.profilingLevel === 'L4'}">L4 全量</button>
            </div>
            <span class="ux1-probe-badge ${profile.warn ? 'is-warn' : ''}" title="${profile.note}">
              <i class="ux1-probe-dot" aria-hidden="true"></i>
              <span>${profile.note}</span>
            </span>
          </div>
        </div>
        <div class="ux1-breakdown-track ${UX1.breakdownFilter ? 'has-filter' : ''}" role="group" aria-label="点击区段过滤下方时间轴">
          ${segments.map(s => `
            <button type="button" class="ux1-seg" data-ux1-seg="${s.id}"
              aria-pressed="${UX1.breakdownFilter === s.id}"
              style="flex:${Math.max(s.ms, 0.65)} 1 0;--seg-c:${s.color}"
              title="${s.label} · ${s.ms.toFixed(2)} ms (${s.pct}) — 点击过滤下方时间轴">
              <span class="ux1-seg-label">${s.label}</span>
              <span class="ux1-seg-val">${s.ms.toFixed(2)}ms · ${s.pct}</span>
            </button>
          `).join('')}
        </div>
        <div class="ux1-e2e-filter-row">
          <div>
            ${activeSeg
              ? `<span class="ux1-active-pill">已按「${activeSeg.label}」过滤时间轴</span> <button type="button" class="ux1-reset-btn" data-ux1-clear-filter>清除过滤</button>`
              : `<span>提示：点击上方任意耗时区段，自动联动高亮与过滤下方全栈时间轴</span>`
            }
          </div>
          <span>口径对齐：Serving ↔ worker.run ↔ Device Effective</span>
        </div>
      `;

      bar.querySelectorAll('[data-ux1-level]').forEach(btn => {
        btn.addEventListener('click', () => {
          UX1.profilingLevel = btn.dataset.ux1Level;
          UX1.emit('profiling-level');
          postAgentContext({
            kind: 'profiling-level',
            level: UX1.profilingLevel,
            totalMs: computeSegments().totalMs,
            note: PROFILES[UX1.profilingLevel].note
          });
        });
      });

      bar.querySelectorAll('[data-ux1-seg]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.ux1Seg;
          UX1.breakdownFilter = UX1.breakdownFilter === id ? null : id;
          const rank = window.UX1Bridge?.getRank?.();
          if (rank && window.UX1Bridge?.setRange) {
            const w = rank.kpi.windowUs;
            if (!UX1.breakdownFilter || UX1.breakdownFilter === 'device') {
              window.UX1Bridge.setRange(0, w);
            } else {
              const seg = segments.find(s => s.id === UX1.breakdownFilter);
              if (seg) window.UX1Bridge.setRange(w * seg.rangeRatio[0], w * seg.rangeRatio[1]);
            }
          }
          UX1.emit('breakdown-filter');
          postAgentContext({
            kind: 'breakdown-filter',
            segment: UX1.breakdownFilter,
            label: activeSeg ? activeSeg.label : id
          });
        });
      });

      bar.querySelector('[data-ux1-clear-filter]')?.addEventListener('click', () => {
        UX1.breakdownFilter = null;
        const rank = window.UX1Bridge?.getRank?.();
        if (rank && window.UX1Bridge?.setRange) window.UX1Bridge.setRange(0, rank.kpi.windowUs);
        UX1.emit('breakdown-filter');
      });
    }

    UX1.subscribe(render);
    if (window.UX1Bridge?.onPaint) window.UX1Bridge.onPaint(render);
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else setTimeout(mount, 0);
})();
