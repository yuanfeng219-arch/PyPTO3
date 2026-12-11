/* Full-Stack Performance Atlas — True Object-Centric Drill-Down Controller */
(() => {
  const PROFILES = {
    L1: {
      badge: 'L1 轻量 · +0.08ms',
      warn: false,
      hostMs: 0.58,
      ipcMs: 0.44,
      orchMs: 0.92,
      note: 'L1 轻量采样：估算探针引入延迟 +0.08 ms (+1.1%)，仅记录算子边界与硬件 PMU，适合绝对耗时基准。'
    },
    L4: {
      badge: 'L4 全量 · +0.94ms ⚠️',
      warn: true,
      hostMs: 0.66,
      ipcMs: 0.48,
      orchMs: 1.74,
      note: 'L4 全量打点：估算探针引入延迟 +0.94 ms (+11.2%)，高频打点会放大 worker.run 与短算子 Setup，慎作绝对基准。'
    }
  };

  const state = {
    depth: 0, // 0: Request (Serving-Host-Device), 1: 2.5D Layer Stack, 2: L2 72-Core Swimlane, 3: L1 Micro
    stepId: 'D09',
    laneDev: null,
    stepPeriodMs: 5.49,
    layerIndex: 'L03',
    layerName: 'Decode CSA',
    operatorName: null,
    kernelLeaf: 'qk_pv_aic',
    kernelCt: 'AIC',
    microOpen: false,
    profilingLevel: 'L1',
    breakdownFilter: null,
    theme: 'dark',
    modelLoaded: false,
    deviceLoaded: false
  };

  const stageEl = document.getElementById('atlas-stage');
  const stageRequest = document.getElementById('stage-request');
  const stageModel = document.getElementById('stage-model');
  const stageDevice = document.getElementById('stage-device');
  const modelFrame = document.getElementById('model-frame');
  const deviceFrame = document.getElementById('device-frame');
  const trailEl = document.getElementById('atlas-trail');
  const e2eEl = document.getElementById('atlas-e2e-ribbon');
  const lensEl = document.getElementById('atlas-object-lens');
  const probeBtn = document.getElementById('probe-toggle');
  const probeLabel = document.getElementById('probe-label');
  const themeBtn = document.getElementById('theme-toggle');
  const drawerBtn = document.getElementById('drawer-toggle');
  const drawerClose = document.getElementById('drawer-close');
  const drawerEl = document.getElementById('atlas-drawer');
  const drawerTrailList = document.getElementById('drawer-trail-list');
  const drawerProbeNote = document.getElementById('drawer-probe-note');

  function hideLens() {
    lensEl.hidden = true;
  }

  function showObjectLens({ x, y, eyebrow, title, meta, primaryLabel, onPrimary, hint }) {
    lensEl.innerHTML = `
      <div class="lens-head">
        <span class="lens-eyebrow">${eyebrow}</span>
        <button type="button" class="lens-close" aria-label="关闭">×</button>
      </div>
      <div class="lens-title">${title}</div>
      <div class="lens-meta">${meta}</div>
      <div class="lens-actions">
        <button type="button" class="lens-btn is-primary" data-lens-primary>${primaryLabel}</button>
      </div>
      ${hint ? `<div class="lens-hint">${hint}</div>` : ''}
    `;
    lensEl.hidden = false;
    const w = lensEl.offsetWidth || 260;
    const h = lensEl.offsetHeight || 130;
    const left = Math.max(16, Math.min(x + 14, window.innerWidth - w - 16));
    const top = Math.max(82, Math.min(y + 14, window.innerHeight - h - 16));
    lensEl.style.left = left + 'px';
    lensEl.style.top = top + 'px';

    lensEl.querySelector('.lens-close')?.addEventListener('click', hideLens);
    lensEl.querySelector('[data-lens-primary]')?.addEventListener('click', () => {
      hideLens();
      onPrimary();
    });
  }

  // 1. Mount native CriticalPathSwimlane at Depth 0 & bind direct SVG object drill-down
  let swimlane = null;
  const reqRoot = document.getElementById('request-stage-root');
  if (window.CriticalPathSwimlane && window.SWIMLANE_DATA && reqRoot) {
    swimlane = window.CriticalPathSwimlane.mount(reqRoot, window.SWIMLANE_DATA, {
      step: state.stepId,
      syncHash: false
    });

    const getStepObj = id => (window.SWIMLANE_DATA.steps || []).find(item => item.id === id);
    const initStep = getStepObj(state.stepId);
    if (initStep && Number.isFinite(initStep.periodMs)) state.stepPeriodMs = +initStep.periodMs.toFixed(2);

    // Persistent drill-down footer inside .inspect-panel (sibling of .inspector so hover re-renders never wipe it!)
    const inspectPanel = reqRoot.querySelector('.inspect-panel');
    let inspectorDrillBtn = null;
    if (inspectPanel) {
      const footer = document.createElement('div');
      footer.className = 'cps-atlas-footer';
      inspectorDrillBtn = document.createElement('button');
      inspectorDrillBtn.type = 'button';
      inspectorDrillBtn.className = 'cps-atlas-drill';
      inspectorDrillBtn.addEventListener('click', e => {
        const rect = inspectorDrillBtn.getBoundingClientRect();
        setDepth(1, { originX: rect.left + rect.width / 2, originY: rect.top + rect.height / 2 });
      });
      footer.append(inspectorDrillBtn);
      inspectPanel.append(footer);
    }

    function syncInspectorDrillButton() {
      if (!inspectorDrillBtn) return;
      inspectorDrillBtn.textContent = `深入 ${state.stepId}${state.laneDev != null ? ' · Lane ' + state.laneDev : ''} 的 2.5D 模型层栈 ↘`;
    }
    syncInspectorDrillButton();

    function readSwimlaneFocus(event) {
      const s = swimlane.getState?.() || {};
      if (s.step) {
        state.stepId = s.step;
        const stepObj = getStepObj(s.step);
        if (stepObj && Number.isFinite(stepObj.periodMs)) state.stepPeriodMs = +stepObj.periodMs.toFixed(2);
      }
      if (s.selected != null) state.laneDev = s.selected;
      renderHUD();
      syncInspectorDrillButton();

      const hitSvgObject = event.target.closest('svg .row-hit, svg [data-worker], svg rect, svg path');
      if (!hitSvgObject || !reqRoot.contains(hitSvgObject)) return;

      const stepObj = getStepObj(state.stepId);
      const lane = stepObj?.lanes?.find(l => l.dev === state.laneDev) || stepObj?.lanes?.[0];
      const rrMs = lane ? (lane.rrEnd - lane.rrStart).toFixed(2) : state.stepPeriodMs.toFixed(2);
      const bindMs = lane ? (lane.bindEnd - lane.bindStart).toFixed(2) : '—';

      showObjectLens({
        x: event.clientX,
        y: event.clientY,
        eyebrow: `Serving-Host-Device · ${state.stepId}`,
        title: lane ? `Device Lane ${lane.dev} · runner_run` : `${state.stepId} 执行窗`,
        meta: `runner_run ${rrMs} ms · bind ${bindMs} ms`,
        primaryLabel: '下钻 2.5D 模型层栈 ↘',
        hint: '提示：双击图中任意 Device 执行块可直接缩放进入 2.5D 层栈',
        onPrimary: () => setDepth(1, { originX: event.clientX, originY: event.clientY })
      });
    }

    reqRoot.addEventListener('click', event => {
      if (event.target.closest('.inspect-panel, .info-panel, .controls, .nav')) {
        setTimeout(() => {
          const s = swimlane.getState?.() || {};
          if (s.step) state.stepId = s.step;
          renderHUD();
          syncInspectorDrillButton();
        }, 30);
        return;
      }
      setTimeout(() => readSwimlaneFocus(event), 30);
    });

    reqRoot.addEventListener('dblclick', event => {
      const hitSvg = event.target.closest('svg');
      if (!hitSvg) return;
      hideLens();
      setDepth(1, { originX: event.clientX, originY: event.clientY });
    });
  }

  function postToFrame(frame, msg) {
    try {
      if (frame?.contentWindow) frame.contentWindow.postMessage(msg, '*');
    } catch { /* ignore */ }
  }

  function ensureModelLoaded() {
    if (state.modelLoaded) return;
    state.modelLoaded = true;
    modelFrame.src = './vendor/layer-stack/index.html?host=atlas';
    modelFrame.addEventListener('load', () => {
      postToFrame(modelFrame, { type: 'atlas:theme', theme: state.theme });
    }, { once: true });
  }

  function ensureDeviceLoaded(openMicroAfter = false) {
    if (state.deviceLoaded) {
      if (openMicroAfter) postToFrame(deviceFrame, { type: 'atlas:open-micro', leaf: state.kernelLeaf });
      return;
    }
    state.deviceLoaded = true;
    deviceFrame.src = './vendor/device-stage/result.html?embed=agent&host=atlas';
    deviceFrame.addEventListener('load', () => {
      postToFrame(deviceFrame, { type: 'atlas:theme', theme: state.theme });
      postToFrame(deviceFrame, { type: 'atlas:profiling', level: state.profilingLevel });
      if (state.breakdownFilter) postToFrame(deviceFrame, { type: 'atlas:breakdown', segment: state.breakdownFilter });
      if (openMicroAfter) setTimeout(() => postToFrame(deviceFrame, { type: 'atlas:open-micro', leaf: state.kernelLeaf }), 180);
    }, { once: true });
  }

  function setDepth(nextDepth, opts = {}) {
    hideLens();
    state.depth = nextDepth;
    stageEl.dataset.depth = String(nextDepth);

    if (opts.originX != null && opts.originY != null) {
      const ox = `${Math.round((opts.originX / window.innerWidth) * 100)}%`;
      const oy = `${Math.round((opts.originY / window.innerHeight) * 100)}%`;
      [stageRequest, stageModel, stageDevice].forEach(el => { el.style.transformOrigin = `${ox} ${oy}`; });
    }

    stageRequest.classList.toggle('is-active', nextDepth === 0);
    stageModel.classList.toggle('is-active', nextDepth === 1);
    stageDevice.classList.toggle('is-active', nextDepth >= 2);

    if (nextDepth === 1) ensureModelLoaded();
    if (nextDepth === 2) ensureDeviceLoaded(false);
    if (nextDepth === 3) {
      state.microOpen = true;
      ensureDeviceLoaded(true);
      postToFrame(deviceFrame, { type: 'atlas:open-micro', leaf: opts.leaf || state.kernelLeaf });
    }
    renderHUD();
  }

  function computeE2E() {
    const p = PROFILES[state.profilingLevel] || PROFILES.L1;
    const devMs = state.depth >= 2 ? 5.49 : Math.max(2.1, +(state.stepPeriodMs * 0.72).toFixed(2));
    const totalMs = +(p.hostMs + p.ipcMs + p.orchMs + devMs).toFixed(2);
    return {
      totalMs,
      profile: p,
      segs: [
        { id: 'host', label: 'Serving', ms: p.hostMs, color: 'var(--accent-blue)' },
        { id: 'ipc', label: 'IPC/H2D', ms: p.ipcMs, color: 'var(--accent-violet)' },
        { id: 'orch', label: 'worker.run', ms: p.orchMs, color: 'var(--accent-amber)' },
        { id: 'device', label: 'Device', ms: devMs, color: 'var(--accent-green)' }
      ]
    };
  }

  function renderHUD() {
    // 1. Minimal frameless back-trail ONLY after drilling down (hidden at Depth 0!)
    const allNodes = [
      { depth: 0, label: `Request ${state.stepId}${state.laneDev != null ? ' · Lane ' + state.laneDev : ''}`, desc: 'Serving-Host-Device 请求级时间轴' },
      { depth: 1, label: `${state.layerIndex} · ${state.layerName}`, desc: '2.5D 模型层栈与算子图' },
      { depth: 2, label: state.operatorName ? `L2 · ${state.operatorName}` : 'L2 72-Core 泳道', desc: '24 AIC / 48 AIV 核间泳道、AICPU 与空泡归因' },
      { depth: 3, label: `L1 · ${state.kernelLeaf}`, desc: '核内五轨流水与 PMU 双模式' }
    ];
    if (state.depth === 0) {
      trailEl.hidden = true;
      trailEl.innerHTML = '';
    } else {
      trailEl.hidden = false;
      const activeTrail = allNodes.filter(n => n.depth <= state.depth);
      trailEl.innerHTML = activeTrail.map((n, i) => {
        const isCur = n.depth === state.depth;
        const prefix = i === 0 ? '← ' : '';
        return `${i > 0 ? '<span class="atlas-sep" aria-hidden="true">›</span>' : ''}<button type="button" class="trail-node ${isCur ? 'is-current' : ''}" data-goto-depth="${n.depth}" title="${isCur ? '当前所在层级' : '点击返回 ' + n.label}">${prefix}${n.label}</button>`;
      }).join('');
      trailEl.querySelectorAll('[data-goto-depth]').forEach(btn => {
        btn.addEventListener('click', () => setDepth(Number(btn.dataset.gotoDepth)));
      });
    }

    // 2. Frameless Editorial Big-Number E2E Readout + Continuous Proportional Spectrum Bar
    const { totalMs, profile, segs } = computeE2E();
    const pctNum = v => (v / Math.max(0.01, totalMs)) * 100;
    const pct = v => pctNum(v).toFixed(1) + '%';
    const maxMs = Math.max(...segs.map(s => s.ms));

    e2eEl.innerHTML = `
      <div class="e2e-row">
        <div class="e2e-kpi-total">
          <span class="e2e-kpi-label">E2E Total <em>${state.stepId}</em></span>
          <span class="e2e-kpi-num">${totalMs.toFixed(2)}<small>ms</small></span>
        </div>
        <div class="atlas-e2e-segs ${state.breakdownFilter ? 'has-filter' : ''}">
          ${segs.map(s => `
            <button type="button" class="e2e-pill ${s.ms === maxMs ? 'is-dominant' : ''}" data-e2e-seg="${s.id}" aria-pressed="${state.breakdownFilter === s.id}" style="--seg-c:${s.color}" title="点击按 ${s.label} (${s.ms.toFixed(2)} ms · ${pct(s.ms)}) 过滤当前时间轴">
              <span class="e2e-kpi-label">${s.label} <em>${pct(s.ms)}</em></span>
              <span class="e2e-kpi-num">${s.ms.toFixed(2)}<small>ms</small></span>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="e2e-spectrum ${state.breakdownFilter ? 'has-filter' : ''}" aria-hidden="true">
        ${segs.map(s => `
          <button type="button" class="e2e-spectrum-seg ${state.breakdownFilter === s.id ? 'is-active' : ''}" data-e2e-seg="${s.id}" style="flex:${Math.max(pctNum(s.ms), 2.5)} 0 0;--seg-c:${s.color}" title="${s.label} · ${s.ms.toFixed(2)} ms (${pct(s.ms)})"></button>
        `).join('')}
      </div>
    `;

    e2eEl.querySelectorAll('[data-e2e-seg]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.e2eSeg;
        state.breakdownFilter = state.breakdownFilter === id ? null : id;
        postToFrame(deviceFrame, { type: 'atlas:breakdown', segment: state.breakdownFilter });
        renderHUD();
      });
    });

    // 3. Probe Trust Pill
    probeLabel.textContent = profile.badge;
    probeBtn.classList.toggle('is-warn', profile.warn);
    drawerProbeNote.textContent = profile.note;

    // 4. Diagnostic Drawer Trail (shows current breadcrumb path + guidance)
    drawerTrailList.innerHTML = allNodes.map(n => {
      const reached = n.depth <= state.depth;
      return `
        <button type="button" class="drawer-step ${n.depth === state.depth ? 'is-current' : ''}" data-drawer-depth="${n.depth}" ${reached ? '' : 'style="opacity:.55"'}>
          <b>${n.label}${reached ? '' : '（未下钻）'}</b>
          ${n.desc}
        </button>
      `;
    }).join('');
    drawerTrailList.querySelectorAll('[data-drawer-depth]').forEach(btn => {
      btn.addEventListener('click', () => {
        setDepth(Number(btn.dataset.drawerDepth));
        setDrawerOpen(false);
      });
    });
  }

  function setDrawerOpen(open) {
    drawerEl.hidden = !open;
    drawerBtn.setAttribute('aria-expanded', String(open));
  }

  probeBtn.addEventListener('click', () => {
    state.profilingLevel = state.profilingLevel === 'L1' ? 'L4' : 'L1';
    postToFrame(deviceFrame, { type: 'atlas:profiling', level: state.profilingLevel });
    renderHUD();
  });

  themeBtn.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = state.theme;
    themeBtn.setAttribute('aria-pressed', String(state.theme === 'light'));
    postToFrame(modelFrame, { type: 'atlas:theme', theme: state.theme });
    postToFrame(deviceFrame, { type: 'atlas:theme', theme: state.theme });
  });

  drawerBtn.addEventListener('click', () => setDrawerOpen(drawerEl.hidden));
  drawerClose.addEventListener('click', () => setDrawerOpen(false));

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!lensEl.hidden) { hideLens(); return; }
    if (!drawerEl.hidden) { setDrawerOpen(false); return; }
    if (state.depth > 0) setDepth(state.depth - 1);
  });

  // Listen to live object-level drill-down events from Layer Stack & Device Stage
  window.addEventListener('message', event => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'atlas:layer-change') {
      if (data.layer) state.layerIndex = data.layer;
      if (data.name) state.layerName = data.name;
      renderHUD();
    } else if (data.type === 'atlas:drill-device') {
      if (data.layer) state.layerIndex = data.layer;
      if (data.name) state.layerName = data.name;
      state.operatorName = data.operator || null;
      setDepth(2, { originX: data.originX, originY: data.originY });
    } else if (data.type === 'atlas:kernel-change') {
      if (data.leaf) state.kernelLeaf = data.leaf;
      if (data.ct) state.kernelCt = data.ct;
      if (typeof data.microOpen === 'boolean') {
        state.microOpen = data.microOpen;
        if (state.depth >= 2) state.depth = data.microOpen ? 3 : 2;
      }
      renderHUD();
    }
  });

  renderHUD();
})();
