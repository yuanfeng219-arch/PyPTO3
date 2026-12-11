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

  // Precompute real 54-step full-request stats & sparkline baseline from SWIMLANE_DATA
  const allSteps = (window.SWIMLANE_DATA?.steps || []);
  const decodePeriods = allSteps.filter(s => /^D\d+$/.test(s.id)).map(s => s.periodMs).sort((a, b) => a - b);
  const p90Period = decodePeriods.length ? decodePeriods[Math.floor(0.9 * (decodePeriods.length - 1))] : Infinity;
  const maxStepPeriod = Math.max(1, ...allSteps.map(s => s.periodMs || 0));
  const firstSlowStep = allSteps.find(s => /^D\d+$/.test(s.id) && s.periodMs > p90Period) || allSteps[0] || null;

  const state = {
    depth: 0, // 0: Request (Serving-Host-Device), 1: 2.5D Layer Stack, 2: L2 72-Core Swimlane, 3: L1 Micro
    scopeMode: 'all', // 'all' (full 54-step request) | 'step' (focused single step)
    stepId: firstSlowStep?.id || 'D01',
    laneDev: null,
    stepPeriodMs: Number.isFinite(firstSlowStep?.periodMs) ? +firstSlowStep.periodMs.toFixed(2) : 5.49,
    modelName: 'DeepSeek V4 Flash',
    frontOpen: false,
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
  const fullReqStats = (() => {
    let totalEnd = 0, devSum = 0, bindSum = 0;
    for (const s of allSteps) {
      totalEnd += Number(s.end || s.periodMs || 0);
      if (Array.isArray(s.lanes) && s.lanes.length) {
        const minRr = Math.min(...s.lanes.map(l => l.rrStart));
        const maxRr = Math.max(...s.lanes.map(l => l.rrEnd));
        const minBind = Math.min(...s.lanes.map(l => l.bindStart));
        const maxBind = Math.max(...s.lanes.map(l => l.bindEnd));
        devSum += Math.max(0, maxRr - minRr);
        bindSum += Math.max(0, Math.min(minRr, maxBind) - minBind);
      }
    }
    return {
      count: allSteps.length || 54,
      totalMs: +totalEnd.toFixed(2),
      devMs: +devSum.toFixed(2),
      ipcMs: +Math.max(12.4, bindSum).toFixed(2)
    };
  })();

  const stageEl = document.getElementById('atlas-stage');
  const stageRequest = document.getElementById('stage-request');
  const stageModel = document.getElementById('stage-model');
  const stageDevice = document.getElementById('stage-device');
  const modelFrame = document.getElementById('model-frame');
  const deviceFrame = document.getElementById('device-frame');
  const trailEl = document.getElementById('atlas-trail');
  const e2eEl = document.getElementById('atlas-e2e-ribbon');
  const caseSelect = document.getElementById('case-select');
  const themeBtn = document.getElementById('theme-toggle');
  const drawerBtn = document.getElementById('drawer-toggle');
  const drawerClose = document.getElementById('drawer-close');
  const drawerEl = document.getElementById('atlas-drawer');
  const drawerTrailList = document.getElementById('drawer-trail-list');
  const drawerProbeNote = document.getElementById('drawer-probe-note');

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
        state.scopeMode = 'step';
        state.stepId = s.step;
        const stepObj = getStepObj(s.step);
        if (stepObj && Number.isFinite(stepObj.periodMs)) state.stepPeriodMs = +stepObj.periodMs.toFixed(2);
      }
      if (s.selected != null) state.laneDev = s.selected;
      renderHUD();
      syncInspectorDrillButton();
    }

    reqRoot.addEventListener('click', event => {
      if (event.target.closest('[data-fit]')) {
        state.scopeMode = 'all';
        state.laneDev = null;
        renderHUD();
        return;
      }
      if (event.target.closest('.inspect-panel, .info-panel, .controls, .nav, .navigator')) {
        setTimeout(() => {
          const s = swimlane.getState?.() || {};
          if (s.step && event.target.closest('.navigator')) {
            state.scopeMode = 'step';
            state.stepId = s.step;
            const stepObj = getStepObj(s.step);
            if (stepObj && Number.isFinite(stepObj.periodMs)) state.stepPeriodMs = +stepObj.periodMs.toFixed(2);
          }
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
    const isAll = state.depth === 0 && state.scopeMode === 'all';

    if (isAll) {
      const n = fullReqStats.count;
      const hostMs = +(p.hostMs * n).toFixed(1);
      const ipcMs = +(fullReqStats.ipcMs + (state.profilingLevel === 'L4' ? n * 0.04 : 0)).toFixed(1);
      const orchMs = +(p.orchMs * n).toFixed(1);
      const devMs = +(fullReqStats.devMs).toFixed(1);
      const totalMs = +(hostMs + ipcMs + orchMs + devMs).toFixed(1);
      return {
        isAll: true,
        scopeLabel: `ALL ${n} STEPS`,
        totalMs,
        profile: p,
        segs: [
          { id: 'host', label: 'Serving', ms: hostMs, color: 'var(--accent-blue)' },
          { id: 'ipc', label: 'IPC/H2D', ms: ipcMs, color: 'var(--accent-violet)' },
          { id: 'orch', label: 'worker.run', ms: orchMs, color: 'var(--accent-amber)' },
          { id: 'device', label: 'Device', ms: devMs, color: 'var(--accent-green)' }
        ]
      };
    }

    const devMs = state.depth >= 2 ? 5.49 : Math.max(2.1, +(state.stepPeriodMs * 0.72).toFixed(2));
    const totalMs = +(p.hostMs + p.ipcMs + p.orchMs + devMs).toFixed(2);
    return {
      isAll: false,
      scopeLabel: state.depth >= 2 ? `${state.layerIndex} · CSA` : `STEP ${state.stepId}`,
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

  function formatDuration(ms) {
    if (ms >= 1000) return { val: (ms / 1000).toFixed(2), unit: 's' };
    return { val: ms.toFixed(2), unit: 'ms' };
  }

  function renderHUD() {
    // 1. Minimal frameless back-trail ONLY after drilling down (hidden at Depth 0!)
    const modelLabel = state.frontOpen
      ? `${state.modelName} › ${state.layerIndex} · ${state.layerName}`
      : state.modelName;
    const allNodes = [
      { depth: 0, label: `Request ${state.stepId}${state.laneDev != null ? ' · Lane ' + state.laneDev : ''}`, desc: 'Serving-Host-Device 请求级时间轴' },
      { depth: 1, label: state.depth === 1 ? modelLabel : `${state.modelName} · ${state.layerIndex}`, desc: '2.5D 模型层栈与算子图' },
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
        btn.addEventListener('click', () => {
          const targetDepth = Number(btn.dataset.gotoDepth);
          if (targetDepth === 1 && state.depth === 1 && state.frontOpen) {
            postToFrame(modelFrame, { type: 'atlas:close-front' });
          } else {
            setDepth(targetDepth);
          }
        });
      });
    }

    // 2. Sculptural E2E Time-Budget Instrument (Default: ALL 54 STEPS; Focused: Selected Step)
    const { isAll, scopeLabel, totalMs, profile, segs } = computeE2E();
    const heroFmt = formatDuration(totalMs);
    const pctNum = v => (v / Math.max(0.01, totalMs)) * 100;
    const pct = v => pctNum(v).toFixed(1) + '%';
    const maxMs = Math.max(...segs.map(s => s.ms));

    const sparkHtml = allSteps.length ? `
      <div class="e2e-spark-wrap">
        <span class="e2e-spark-cap">${isAll ? '54-STEP PULSE' : `FOCUS ${state.stepId}`}</span>
        <div class="e2e-spark" role="group" aria-label="54 步耗时脉冲（点击聚焦单步）">
          ${allSteps.map(s => {
            const h = Math.max(12, Math.round(((s.periodMs || 0) / maxStepPeriod) * 100));
            const isSlow = /^D\d+$/.test(s.id) && s.periodMs > p90Period;
            const isSel = !isAll && s.id === state.stepId;
            return `<button type="button" class="e2e-spark-bar ${isSlow ? 'is-slow' : ''} ${isSel ? 'is-selected' : ''}" data-spark-step="${s.id}" style="height:${h}%" title="${s.id} · ${(s.periodMs || 0).toFixed(1)} ms${isSlow ? ' (Above P90)' : ''} — 点击聚焦此步"></button>`;
          }).join('')}
        </div>
      </div>
    ` : '';

    e2eEl.innerHTML = `
      <div class="e2e-hero-cluster">
        <div class="e2e-kpi-total">
          <div class="e2e-scope-row">
            <span class="e2e-scope-tag">${scopeLabel}${profile.warn ? '<span class="e2e-probe-inline">· L4 探针</span>' : ''}</span>
            ${!isAll && state.depth === 0 ? '<button type="button" class="e2e-scope-reset" data-scope-all title="回到 54 步整体统计">↺ 整体</button>' : ''}
          </div>
          <span class="e2e-hero-num">${heroFmt.val}<small>${heroFmt.unit}</small></span>
        </div>
        ${sparkHtml}
      </div>
      <div class="atlas-e2e-segs ${state.breakdownFilter ? 'has-filter' : ''}">
        ${segs.map(s => {
          const f = formatDuration(s.ms);
          return `
            <button type="button" class="e2e-pill ${s.ms === maxMs ? 'is-dominant' : ''}" data-e2e-seg="${s.id}" aria-pressed="${state.breakdownFilter === s.id}" title="点击按 ${s.label} (${f.val} ${f.unit} · ${pct(s.ms)}) 过滤当前时间轴">
              <span class="e2e-kpi-label">${s.label} <em>${pct(s.ms)}</em></span>
              <span class="e2e-kpi-num">${f.val}<small>${f.unit}</small></span>
            </button>
          `;
        }).join('')}
      </div>
    `;

    e2eEl.querySelector('[data-scope-all]')?.addEventListener('click', () => {
      state.scopeMode = 'all';
      state.laneDev = null;
      reqRoot?.querySelector('[data-fit]')?.click();
      renderHUD();
    });

    e2eEl.querySelectorAll('[data-spark-step]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.sparkStep;
        state.scopeMode = 'step';
        state.stepId = id;
        const stepObj = allSteps.find(item => item.id === id);
        if (stepObj && Number.isFinite(stepObj.periodMs)) state.stepPeriodMs = +stepObj.periodMs.toFixed(2);
        try { swimlane?.setStep?.(id); } catch { /* ignore */ }
        renderHUD();
      });
    });

    e2eEl.querySelectorAll('[data-e2e-seg]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.e2eSeg;
        state.breakdownFilter = state.breakdownFilter === id ? null : id;
        postToFrame(deviceFrame, { type: 'atlas:breakdown', segment: state.breakdownFilter });
        renderHUD();
      });
    });

    // 3. Execution Run / Case Selector state
    if (caseSelect) {
      caseSelect.value = state.profilingLevel;
      caseSelect.classList.toggle('is-warn', profile.warn);
    }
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

  caseSelect?.addEventListener('change', () => {
    state.profilingLevel = caseSelect.value === 'L4' ? 'L4' : 'L1';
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
    if (!drawerEl.hidden) { setDrawerOpen(false); return; }
    if (state.depth > 0) setDepth(state.depth - 1);
  });

  // Listen to live object-level drill-down events from Layer Stack & Device Stage
  window.addEventListener('message', event => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'atlas:layer-change') {
      if (data.model) state.modelName = data.model;
      if (typeof data.frontOpen === 'boolean') state.frontOpen = data.frontOpen;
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
