/* Host-mode bridge for device-stage (result.html) inside Full-Stack Performance Atlas */
(() => {
  if (!new URLSearchParams(location.search).has('host')) return;
  document.documentElement.classList.add('atlas-hosted');

  const style = document.createElement('style');
  style.textContent = `
    html.atlas-hosted #ux1-e2e-bar,
    html.atlas-hosted #ux1-macro { display: none !important; }
    html.atlas-hosted .main-column { padding-top: 118px; }
    html.atlas-hosted .lane-toolbar-group { top: 18px !important; }
    html.atlas-hosted #run-header { border-top: 1px solid #26262a; }
    html.atlas-hosted[data-theme="light"] {
      --bg: #f6f6f6; --surface: #ffffff; --raised: #eaeaea;
      --text: #1c1c1e; --text-2: #4a4a4f; --text-3: #6e6e73; --text-4: #8a8a8e;
      --divider: #d4d4d8;
    }
    html.atlas-hosted[data-theme="light"] body,
    html.atlas-hosted[data-theme="light"] .ux1-meso-aux,
    html.atlas-hosted[data-theme="light"] .ux1-micro-dock {
      background: #f6f6f6 !important; color: #1c1c1e !important; border-color: #d4d4d8 !important;
    }
  `;
  document.head.append(style);

  function syncKernelToHost() {
    const rank = window.UX1Bridge?.getRank?.();
    const selId = window.UX1Bridge?.getSelected?.();
    const task = rank?.launches?.find(l => l.id === selId);
    const dock = document.getElementById('ux1-micro-dock');
    const microOpen = Boolean(dock && !dock.hidden);
    if (task || microOpen) {
      window.parent?.postMessage({
        type: 'atlas:kernel-change',
        leaf: task?.leaf || 'qk_pv_aic',
        ct: task?.ct || 'AIC',
        microOpen
      }, '*');
    }
  }

  window.addEventListener('message', event => {
    const d = event.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'atlas:theme') {
      document.documentElement.dataset.theme = d.theme === 'light' ? 'light' : 'dark';
    } else if (d.type === 'atlas:profiling' && window.UX1State) {
      window.UX1State.profilingLevel = d.level === 'L4' ? 'L4' : 'L1';
      window.UX1State.emit('profiling-level');
    } else if (d.type === 'atlas:breakdown' && window.UX1State) {
      window.UX1State.breakdownFilter = d.segment || null;
      const rank = window.UX1Bridge?.getRank?.();
      if (rank && window.UX1Bridge?.setRange) {
        const w = rank.kpi.windowUs;
        if (!d.segment || d.segment === 'device') window.UX1Bridge.setRange(0, w);
        else if (d.segment === 'orch') window.UX1Bridge.setRange(w * 0.12, w * 0.52);
        else window.UX1Bridge.setRange(0, w * 0.24);
      }
      window.UX1State.emit('breakdown-filter');
    } else if (d.type === 'atlas:open-micro') {
      const rank = window.UX1Bridge?.getRank?.();
      if (rank) {
        const target = rank.launches.find(l => l.leaf === d.leaf) || rank.launches.find(l => l.leaf === 'qk_pv_aic') || rank.launches[0];
        if (target && window.UX1Bridge?.selectTaskById) {
          window.UX1Bridge.selectTaskById(target.id);
        }
        if (window.UX1State) {
          window.UX1State.zoomLevel = 'L1';
          window.UX1State.emit('micro-open');
        }
        setTimeout(syncKernelToHost, 60);
      }
    }
  });

  function wire() {
    if (window.UX1Bridge?.onPaint) window.UX1Bridge.onPaint(syncKernelToHost);
    if (window.UX1State?.subscribe) window.UX1State.subscribe(syncKernelToHost);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(wire, 50));
  else setTimeout(wire, 50);
})();
