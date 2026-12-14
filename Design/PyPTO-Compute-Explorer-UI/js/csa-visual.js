/* CSA presentation adapter. Domain controllers remain the sole state owners. */
(() => {
  'use strict';
  let queued = 0, lastView = '';
  let skGroupEl = null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CHEVRON = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const GEAR_ICON = '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.51a2 2 0 0 1 1-1.72l.15-.1a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';
  const INFO_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fmtUs(v) {
    if (!Number.isFinite(v)) return '';
    return v >= 100 ? Math.round(v) + ' µs' : v.toFixed(1) + ' µs';
  }

  function closeAllPopovers(except) {
    document.querySelectorAll('.csa-hdr-popover').forEach(pop => {
      if (pop === except) return;
      pop.hidden = true;
      const btn = pop.previousElementSibling;
      if (btn?.hasAttribute('aria-expanded')) btn.setAttribute('aria-expanded', 'false');
    });
  }

  /* Real Stage -> Kernel catalog directly backed by PTO_CSA_RUNTIME_DATA & stage models */
  function runtimeStage(stageId) {
    return window.PTO_CSA_RUNTIME_DATA?.stages?.find(s => s.id === stageId) || null;
  }

  function kernelMeta(rtKernel, rank) {
    if (!rtKernel) return { coreType: '', durText: '' };
    const r = rtKernel.ranks?.[String(rank)] || rtKernel.ranks?.[0] || null;
    const core = rtKernel.isComm ? 'COMM' : (rtKernel.coreType || '');
    const dur = r && Number.isFinite(r.medDurUs) ? fmtUs(r.medDurUs) : '';
    return { coreType: core, durText: dur };
  }

  function buildStageCatalog(rank) {
    const allRtStages = window.PTO_CSA_RUNTIME_DATA?.stages || [];
    const totalAllKernels = allRtStages.reduce((sum, s) => sum + (s.kernels?.length || 0), 0);

    const makeRtItems = (stageId, branchMap) => {
      const st = runtimeStage(stageId);
      if (!st) return [];
      return st.kernels.map(k => {
        const meta = kernelMeta(k, rank);
        return {
          stageId,
          kernel: k.name,
          label: k.name,
          group: branchMap?.(k.name) || '',
          coreType: meta.coreType,
          durText: meta.durText
        };
      });
    };

    // Q Proj: 7 interactive kernels from PtoCsaQProjectionModel
    const qProjModel = window.PtoCsaQProjectionModel;
    const qProjBranches = { qr: 'QR LoRA', q: 'Q Projection', rope: 'RoPE Prepare' };
    const qProjItems = qProjModel?.stage?.kernels
      ? qProjModel.stage.kernels.map(k => {
          const info = qProjModel.kernels?.get(k.name);
          const meta = kernelMeta(k, rank);
          return {
            stageId: 'input/q',
            kernel: k.name,
            label: k.name,
            group: qProjBranches[info?.branch] || 'Q Proj',
            coreType: meta.coreType,
            durText: meta.durText
          };
        })
      : makeRtItems('input/q');

    // Compressor: 10 real kernels from PtoCsaCompressorModel (Main + Indexer)
    const cmpModel = window.PtoCsaCompressorModel;
    const cmpItems = cmpModel?.stage?.kernels
      ? cmpModel.stage.kernels.map(k => {
          const info = cmpModel.kernels?.get(k.name);
          const meta = kernelMeta(k, rank);
          return {
            stageId: 'cache/main',
            kernel: k.name,
            label: k.name,
            group: info?.branch === 'indexer' ? 'Indexer Compressor' : 'Main Compressor',
            coreType: meta.coreType,
            durText: meta.durText
          };
        })
      : makeRtItems('cache/main');

    // Sparse Attention: qk_pv + qk_plan real kernels
    const qkPvRt = runtimeStage('sparse/attention/qk-pv');
    const qkPvAic = qkPvRt?.kernels?.find(k => k.name === 'qk_pv_aic') || qkPvRt?.kernels?.[0];
    const qkPvMeta = kernelMeta(qkPvAic, rank);
    const qkPlanItems = makeRtItems('sparse/attention/plan', () => 'qk_plan');
    const sparseItems = [
      {
        stageId: 'sparse/attention/qk-pv',
        kernel: 'qk_pv',
        label: 'qk_pv',
        group: 'Sparse Attention',
        coreType: qkPvMeta.coreType || 'MIX',
        durText: qkPvMeta.durText
      },
      ...qkPlanItems
    ];

    return [
      {
        id: 'all',
        stageIds: ['all'],
        defaultStageId: 'all',
        label: 'All Stages',
        shortLabel: 'All Stages',
        subtitle: '整层实测总览 · 8 Stages',
        kernelCount: totalAllKernels || 64,
        supportsAllKernel: true,
        kernels: allRtStages.flatMap(st =>
          (st.kernels || []).map(k => {
            const meta = kernelMeta(k, rank);
            return {
              stageId: 'all',
              kernel: k.name,
              label: k.name,
              group: st.label,
              coreType: meta.coreType,
              durText: meta.durText
            };
          })
        )
      },
      {
        id: 'input/q',
        stageIds: ['input/q'],
        defaultStageId: 'input/q',
        label: 'Q Proj',
        shortLabel: 'Q Proj',
        subtitle: 'Q LoRA + RoPE',
        kernelCount: qProjItems.length,
        supportsAllKernel: true,
        kernels: qProjItems
      },
      {
        id: 'input/kv',
        stageIds: ['input/kv'],
        defaultStageId: 'input/kv',
        label: 'KV Proj',
        shortLabel: 'KV Proj',
        subtitle: 'KV Projection · Original Writeback',
        kernelCount: makeRtItems('input/kv').length,
        supportsAllKernel: true,
        kernels: makeRtItems('input/kv')
      },
      {
        id: 'cache/main',
        stageIds: ['cache/main'],
        defaultStageId: 'cache/main',
        label: 'Compressor',
        shortLabel: 'Compressor',
        subtitle: 'Main + Indexer · Ratio-4',
        kernelCount: cmpItems.length,
        supportsAllKernel: true,
        kernels: cmpItems
      },
      {
        id: 'cache/indexer',
        stageIds: ['cache/indexer'],
        defaultStageId: 'cache/indexer',
        label: 'Indexer',
        shortLabel: 'Indexer',
        subtitle: 'Leaf Wave · Top-K',
        kernelCount: makeRtItems('cache/indexer').length,
        supportsAllKernel: true,
        kernels: makeRtItems('cache/indexer')
      },
      {
        id: 'sparse/attention',
        stageIds: ['sparse/attention/qk-pv', 'sparse/attention/plan'],
        defaultStageId: 'sparse/attention/qk-pv',
        label: 'Sparse Attention',
        shortLabel: 'Sparse Attention',
        subtitle: 'qk_pv · qk_plan · Inverse RoPE',
        kernelCount: sparseItems.length,
        supportsAllKernel: false,
        kernels: sparseItems
      },
      {
        id: 'redistribute/publish',
        stageIds: ['redistribute/publish'],
        defaultStageId: 'redistribute/publish',
        label: 'Merge',
        shortLabel: 'Merge',
        subtitle: 'Merge · Inverse RoPE · O-Group A2A',
        kernelCount: makeRtItems('redistribute/publish').length,
        supportsAllKernel: true,
        kernels: makeRtItems('redistribute/publish')
      },
      {
        id: 'output/oproj',
        stageIds: ['output/oproj'],
        defaultStageId: 'output/oproj',
        label: 'O Proj',
        shortLabel: 'O Proj',
        subtitle: 'Grouped O Proj · ReduceScatter',
        kernelCount: makeRtItems('output/oproj').length,
        supportsAllKernel: true,
        kernels: makeRtItems('output/oproj')
      }
    ];
  }

  function resolveActiveStageKernel(root, state) {
    const rank = state?.rank ?? 0;
    const tab = state?.tab || 'assignment';
    // The graph tab owns its scope in state.graphStage; dataset is only a fallback
    // so the header never lags one view switch behind the active perspective.
    const stateStage = tab === 'graph' ? state?.graphStage : tab === 'pipeline' ? state?.pipelineStage : state?.assignmentStage;
    const rawStageId = stateStage || root.dataset.activeStage || 'sparse/attention/qk-pv';
    const catalog = buildStageCatalog(rank);
    const stageGroup = catalog.find(g => g.stageIds.includes(rawStageId)) || catalog.find(g => g.id === 'sparse/attention') || catalog[0];
    const activeK = window.PtoCsaExplorer?.getActiveKernel?.() || {};

    let activeKernel = 'all';
    if (rawStageId === 'sparse/attention/qk-pv') {
      activeKernel = 'qk_pv';
    } else if (tab === 'graph' && rawStageId === 'all') {
      activeKernel = 'all';
    } else if (tab === 'pipeline' && activeK.filter === 'all') {
      activeKernel = 'all';
    } else if (activeK.kernel && activeK.kernel !== 'all') {
      activeKernel = activeK.kernel;
    } else if (stageGroup.id === 'cache/main' || stageGroup.id === 'input/q' || rawStageId === 'sparse/attention/plan') {
      activeKernel = tab === 'pipeline' ? 'all' : (stageGroup.kernels[0]?.kernel || 'all');
    } else {
      activeKernel = 'all';
    }

    const kernelLabel = activeKernel === 'all' ? '全部 Kernel' : activeKernel;
    const stageLabel = rawStageId === 'all' ? 'All Stages' : (stageGroup.label || stageGroup.shortLabel);
    return { rank, tab, rawStageId, catalog, stageGroup, activeKernel, kernelLabel, stageLabel };
  }

  function renderCasePopover(pop) {
    pop.innerHTML =
      '<div class="csa-pop-section">' +
        '<div class="csa-pop-heading">切换算子案例</div>' +
        '<div class="csa-pop-list">' +
          '<a class="csa-pop-row is-active" href="./csa.html" aria-current="page"><span><b>Decode CSA</b><small>decode_csa.py</small></span><span class="csa-pop-check" aria-hidden="true">✓</span></a>' +
          '<a class="csa-pop-row" href="./index.html"><span><b>Paged Attention</b><small>index.html</small></span><span class="csa-pop-check" aria-hidden="true"></span></a>' +
        '</div>' +
      '</div>';
  }

  function renderStagePopover(pop, ctx) {
    pop.innerHTML =
      '<div class="csa-pop-section">' +
        '<div class="csa-pop-heading">选择阶段 Stage</div>' +
        '<div class="csa-pop-list">' +
          ctx.catalog.map(g => {
            const active = g.id === ctx.stageGroup.id;
            return '<button type="button" class="csa-pop-row' + (active ? ' is-active' : '') + '" data-sk-pick-stage="' + esc(g.defaultStageId) + '" aria-pressed="' + active + '">' +
              '<span class="csa-sk-row-main"><b>' + esc(g.label) + '</b><small>' + esc(g.subtitle) + '</small></span>' +
              '<span class="csa-sk-row-end"><span class="csa-sk-count">' + g.kernelCount + ' kernels</span>' + (active ? '<span class="csa-pop-check" aria-hidden="true">✓</span>' : '') + '</span>' +
            '</button>';
          }).join('') +
        '</div>' +
      '</div>';
  }

  function renderKernelPopover(pop, ctx) {
    const g = ctx.stageGroup;
    const showAllOption = g.supportsAllKernel && (ctx.tab === 'pipeline' || !['cache/main', 'input/q'].includes(g.id));
    const groups = [];
    const byGroup = new Map();
    for (const k of g.kernels) {
      const grp = k.group || '';
      if (!byGroup.has(grp)) {
        const list = [];
        byGroup.set(grp, list);
        groups.push([grp, list]);
      }
      byGroup.get(grp).push(k);
    }

    let html = '<div class="csa-pop-heading">选择阶段</div><div class="csa-pop-list">' + ctx.catalog.map(stage => '<button type="button" class="csa-pop-row' + (stage.id === g.id ? ' is-active' : '') + '" data-sk-pick-stage="' + esc(stage.defaultStageId) + '">' + esc(stage.label) + '</button>').join('') + '</div><div class="csa-pop-divider"></div><div class="csa-pop-heading">' + esc(g.label) + ' · ' + g.kernelCount + ' Kernels</div>';
    if (showAllOption) {
      const allActive = ctx.activeKernel === 'all';
      html += '<div class="csa-pop-list">' +
        '<button type="button" class="csa-pop-row' + (allActive ? ' is-active' : '') + '" data-sk-pick-kernel="all" data-sk-target-stage="' + esc(g.defaultStageId) + '" aria-pressed="' + allActive + '">' +
          '<span class="csa-sk-row-main"><b>全部 Kernel</b><small>显示当前 Stage 全部 ' + g.kernelCount + ' 个 Kernel</small></span>' +
          (allActive ? '<span class="csa-pop-check" aria-hidden="true">✓</span>' : '') +
        '</button>' +
      '</div><div class="csa-pop-divider"></div>';
    }

    html += groups.map(([grpName, list]) => {
      const head = grpName && groups.length > 1 ? '<div class="csa-sk-subhead">' + esc(grpName) + '</div>' : '';
      const rows = list.map(k => {
        const active = ctx.activeKernel === k.kernel && ctx.rawStageId === k.stageId;
        const coreClass = k.coreType ? ' is-' + k.coreType.toLowerCase() : '';
        return '<button type="button" class="csa-pop-row csa-sk-kernel-row' + (active ? ' is-active' : '') + '" data-sk-pick-kernel="' + esc(k.kernel) + '" data-sk-target-stage="' + esc(k.stageId) + '" aria-pressed="' + active + '">' +
          '<span class="csa-sk-kernel-name">' + esc(k.label) + '</span>' +
          '<span class="csa-sk-row-end">' +
            (k.coreType ? '<span class="csa-sk-core' + coreClass + '">' + esc(k.coreType) + '</span>' : '') +
            (k.durText ? '<span class="csa-sk-dur">' + esc(k.durText) + '</span>' : '') +
            (active ? '<span class="csa-pop-check" aria-hidden="true">✓</span>' : '') +
          '</span>' +
        '</button>';
      }).join('');
      return '<div class="csa-pop-section">' + head + '<div class="csa-pop-list">' + rows + '</div></div>';
    }).join('');

    pop.innerHTML = html;
  }

  function renderRankPopover(pop, rank) {
    pop.innerHTML =
      '<div class="csa-pop-heading">设备 Rank</div>' +
      '<div class="csa-pop-list">' +
        [0, 1].map(r =>
          '<button type="button" class="csa-pop-row' + (r === rank ? ' is-active' : '') + '" data-csa-hdr-rank="' + r + '" aria-pressed="' + (r === rank) + '"><span><b>Rank ' + r + '</b><small>TP=2 · Device ' + r + '</small></span><span class="csa-pop-check" aria-hidden="true">' + (r === rank ? '✓' : '') + '</span></button>'
        ).join('') +
      '</div>';
  }

  function renderSettingsPopover(pop, state) {
    pop.replaceChildren();
    const root = document.querySelector('.csa-explorer');
    const selectors = state?.tab === 'assignment'
      ? ['.csa-qk-host:not([hidden]) [data-qk-order]', '.csa-qk-host:not([hidden]) [data-qk-color]']
      : state?.tab === 'pipeline'
        ? ['[data-qp-rt-slot] [data-rt-popover="layers"] [data-rt-toggle]']
        : ['[data-csa-graph-scale]', '[data-viz2-graph-layer]', '[data-csa-return]:not([hidden])'];
    appendControlProxies(pop, selectors, root);
  }

  function appendControlProxies(pop, selectors, root) {
    selectors.forEach(selector => root.querySelectorAll(selector).forEach(source => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'csa-pop-row';
      const selected = source.getAttribute('aria-pressed') === 'true' || source.getAttribute('aria-checked') === 'true' || source.checked;
      button.textContent = (source.tagName === 'INPUT' ? source.parentElement.textContent : source.textContent).trim();
      button.classList.toggle('is-active', !!selected);
      if(source.hasAttribute('data-rt-act')){
        const act = window.PTO_CSA_QK_RUNTIME_TRACE?.storyChain?.acts?.find(act => act.id === source.dataset.rtAct);
        if(act){const detail=document.createElement('small'); detail.textContent=act.title + (act.graphCause ? ' · ' + act.graphCause : ''); button.append(detail);}
      }
      button.addEventListener('click', () => {
        source.click();
        if(source.hasAttribute('data-rt-opt-open')){
          const detail=root.querySelector('[data-qp-diag-slot] .csa-rt-opt-inspector');
          if(detail){renderDiffPopover(pop,root);pop.hidden=false;return;}
        }
        closeAllPopovers();
      });
      pop.append(button);
    }));
  }

  function renderDiffPopover(pop, root) {
    const source = root.querySelector('[data-qp-diag-slot] .csa-rt-opt-inspector');
    if(!source)return;
    const content = source.cloneNode(true);
    content.className = 'csa-diag-diff-content';
    content.querySelector('[data-rt-close-opt]')?.addEventListener('click',()=>{
      root.querySelector('[data-qp-diag-slot] [data-rt-close-opt]')?.click();
      closeAllPopovers();
    });
    content.querySelectorAll('[data-rt-opt-toggle]').forEach(input=>input.addEventListener('change',()=>{
      const original = root.querySelector('[data-qp-diag-slot] [data-rt-opt-toggle="'+input.dataset.rtOptToggle+'"]');
      if(original){original.checked=input.checked;original.dispatchEvent(new Event('change',{bubbles:true}));renderDiffPopover(pop,root);}
    }));
    content.querySelectorAll('[data-rt-source]').forEach(button=>button.addEventListener('click',()=>{
      const original=[...root.querySelectorAll('[data-qp-diag-slot] [data-rt-source]')].find(item=>item.dataset.rtSource===button.dataset.rtSource);
      original?.click();
    }));
    pop.replaceChildren(content);
  }

  function ensureStageKernelGroup(root) {
    if (!skGroupEl) {
      skGroupEl = document.createElement('div');
      skGroupEl.className = 'csa-sk-group';
      skGroupEl.setAttribute('role', 'group');
      skGroupEl.setAttribute('aria-label', 'Stage 与 Kernel 切换');
      skGroupEl.innerHTML =
        '<div class="csa-sk-item">' +
          '<button type="button" class="csa-sk-btn is-stage" data-sk-stage-toggle aria-haspopup="menu" aria-expanded="false"></button>' +
          '<div class="csa-hdr-popover csa-sk-stage-popover" data-sk-stage-popover role="menu" hidden></div>' +
        '</div>' +
        '<span class="csa-sk-chev" aria-hidden="true">›</span>' +
        '<div class="csa-sk-item">' +
          '<button type="button" class="csa-sk-btn is-kernel" data-sk-kernel-toggle aria-haspopup="menu" aria-expanded="false"></button>' +
          '<div class="csa-hdr-popover csa-sk-kernel-popover" data-sk-kernel-popover role="menu" hidden></div>' +
        '</div>';

      skGroupEl.querySelector('[data-sk-stage-toggle]').addEventListener('click', e => {
        e.stopPropagation();
        const pop = skGroupEl.querySelector('[data-sk-stage-popover]');
        const opening = pop.hidden;
        closeAllPopovers(opening ? pop : null);
        if (opening) {
          const r = document.querySelector('.csa-explorer');
          if (r) renderStagePopover(pop, resolveActiveStageKernel(r, window.PtoCsaExplorer?.getState?.()));
        }
        pop.hidden = !opening;
        e.currentTarget.setAttribute('aria-expanded', String(opening));
      });

      skGroupEl.querySelector('[data-sk-stage-popover]').addEventListener('click', e => {
        const btn = e.target.closest('[data-sk-pick-stage]');
        if (!btn) return;
        const targetStage = btn.dataset.skPickStage;
        closeAllPopovers();
        window.PtoCsaExplorer?.selectStage?.(targetStage);
      });

      skGroupEl.querySelector('[data-sk-kernel-toggle]').addEventListener('click', e => {
        e.stopPropagation();
        const pop = skGroupEl.querySelector('[data-sk-kernel-popover]');
        const opening = pop.hidden;
        closeAllPopovers(opening ? pop : null);
        if (opening) {
          const r = document.querySelector('.csa-explorer');
          if (r) renderKernelPopover(pop, resolveActiveStageKernel(r, window.PtoCsaExplorer?.getState?.()));
        }
        pop.hidden = !opening;
        e.currentTarget.setAttribute('aria-expanded', String(opening));
      });

      skGroupEl.querySelector('[data-sk-kernel-popover]').addEventListener('click', e => {
        const stage = e.target.closest('[data-sk-pick-stage]');
        if(stage){closeAllPopovers();window.PtoCsaExplorer?.selectStage?.(stage.dataset.skPickStage);return;}

        const btn = e.target.closest('[data-sk-pick-kernel]');
        if (!btn) return;
        const targetStage = btn.dataset.skTargetStage;
        const targetKernel = btn.dataset.skPickKernel;
        closeAllPopovers();
        window.PtoCsaExplorer?.selectStageKernel?.(targetStage, targetKernel);
      });
    }

    let dock = root.querySelector('.csa-sk-dock');
    if (!dock) {
      dock = document.createElement('div');
      dock.className = 'csa-sk-dock';
      root.append(dock);
    }

    const state = window.PtoCsaExplorer?.getState?.();
    const ctx = resolveActiveStageKernel(root, state);

    const stageBtn = skGroupEl.querySelector('[data-sk-stage-toggle]');
    const stageKey = ctx.stageGroup.shortLabel;
    if (stageBtn.dataset.value !== stageKey) {
      stageBtn.dataset.value = stageKey;
      stageBtn.setAttribute('aria-label', '切换 Stage：' + stageKey);
      stageBtn.innerHTML = '<span class="csa-sk-kicker">Stage</span><span class="csa-sk-val">' + esc(stageKey) + '</span>' + CHEVRON;
    }

    const kernelBtn = skGroupEl.querySelector('[data-sk-kernel-toggle]');
    const kernelKey = ctx.kernelLabel;
    if (kernelBtn.dataset.value !== kernelKey) {
      kernelBtn.dataset.value = kernelKey;
      kernelBtn.setAttribute('aria-label', '切换 Kernel：' + kernelKey);
      kernelBtn.innerHTML = '<span class="csa-sk-kicker">Kernel</span><span class="csa-sk-val is-mono">' + esc(kernelKey) + '</span>' + CHEVRON;
    }

    stageBtn.hidden = true;
    // Fixed-width, ellipsised container keeps the header slider and right-hand
    // controls at a stable 0px offset regardless of label length.
    const label = ctx.stageLabel || (ctx.rawStageId === 'all' ? 'All Stages' : ctx.stageGroup.label || ctx.stageGroup.shortLabel);
    const combinedLabel = label + ' › ' + ctx.kernelLabel;
    if(kernelBtn.dataset.pathLabel !== combinedLabel){
      kernelBtn.dataset.pathLabel = combinedLabel;
      kernelBtn.innerHTML = '<span class="csa-sk-val">' + esc(combinedLabel) + '</span>' + CHEVRON;
    }
    const header = root.querySelector('.viz2-header');
    if (skGroupEl.parentElement !== header) header.append(skGroupEl);
    dock.hidden = true;
  }

  function ensureGlobalHeaderControls(root, header, state) {
    if (!header) return;
    document.body.classList.remove('ai-booting');
    const rank = state?.rank ?? 0;

    // Left: weakened quiet borderless case switcher ("decode_csa.py ▾") next to title
    let caseWrap = header.querySelector('.csa-case-wrap');
    if (!caseWrap) {
      const titleEl = header.querySelector('.pto-ide-frame__pane-title');
      caseWrap = document.createElement('div');
      caseWrap.className = 'csa-case-wrap';
      caseWrap.innerHTML =
        '<button type="button" class="csa-case-trigger" data-csa-case-toggle aria-haspopup="menu" aria-expanded="false" aria-label="切换算子案例：decode_csa.py"><span>decode_csa.py</span>' + CHEVRON + '</button>' +
        '<div class="csa-hdr-popover csa-case-popover" data-csa-case-popover role="menu" hidden></div>';
      if (titleEl) {
        titleEl.after(caseWrap);
      } else {
        header.prepend(caseWrap);
      }
      caseWrap.querySelector('[data-csa-case-toggle]').addEventListener('click', e => {
        e.stopPropagation();
        const pop = caseWrap.querySelector('[data-csa-case-popover]');
        const opening = pop.hidden;
        closeAllPopovers(opening ? pop : null);
        if (opening) renderCasePopover(pop);
        pop.hidden = !opening;
        e.currentTarget.setAttribute('aria-expanded', String(opening));
      });
    }

    // Right: Rank 0 ∨ + ⚙ popover
    let rightGroup = header.querySelector('.csa-hdr-right');
    if (!rightGroup) {
      rightGroup = document.createElement('div');
      rightGroup.className = 'csa-hdr-right';
      rightGroup.innerHTML =
        '<div class="csa-rank-wrap">' +
          '<button type="button" class="csa-global-rank" data-csa-rank-toggle aria-haspopup="menu" aria-expanded="false"></button>' +
          '<div class="csa-hdr-popover csa-rank-popover" data-csa-rank-popover role="menu" hidden></div>' +
        '</div>' +
        '<div class="csa-settings-wrap">' +
          '<button type="button" class="csa-global-settings-btn" data-csa-settings-toggle aria-label="设置与帮助" aria-haspopup="menu" aria-expanded="false">' + GEAR_ICON + '</button>' +
          '<div class="csa-hdr-popover csa-settings-popover" data-csa-settings-popover role="menu" hidden></div>' +
        '</div>';
      header.append(rightGroup);
      const lens = document.createElement('div');
      lens.className = 'csa-global-lens';
      lens.setAttribute('role', 'group');
      lens.setAttribute('aria-label', '观察视角');
      lens.innerHTML = '<button type="button" data-global-lens="runtime">Runtime</button><button type="button" data-global-lens="static">Static</button>';
      lens.addEventListener('click', event => {
        const scale = event.target.closest('[data-global-incore-scale]');
        if(scale){root.querySelector('.csa-qp-item-top [data-qp-scale="'+scale.dataset.globalIncoreScale+'"]')?.click();return;}
        const b = event.target.closest('[data-global-lens]');
        if(b) window.PtoCsaExplorer.setAnalysisLens(b.dataset.globalLens);
      });
      let peekTimer = 0, peekActive = false, suppressClick = false;
      lens.addEventListener('pointerdown', event => {
        if(!event.target.closest('[data-global-lens="static"]') || root.dataset.analysisLens !== 'runtime')return;
        peekTimer = setTimeout(() => {peekActive = true; suppressClick = true; window.PtoCsaExplorer.setPeekStatic(true);}, 240);
      });
      const releasePeek = () => {clearTimeout(peekTimer); if(peekActive){peekActive=false; window.PtoCsaExplorer.setPeekStatic(false);} setTimeout(()=>{suppressClick=false;},0);};
      window.addEventListener('pointerup', releasePeek);
      window.addEventListener('pointercancel', releasePeek);
      window.addEventListener('blur', releasePeek);
      lens.addEventListener('click', event => {if(suppressClick){suppressClick=false; event.stopImmediatePropagation(); event.preventDefault();}},true);
      rightGroup.prepend(lens);
      const diag = document.createElement('div');
      diag.className = 'csa-settings-wrap';
      diag.innerHTML = '<button type="button" class="csa-global-settings-btn csa-global-diag" aria-label="诊断与视图说明" aria-expanded="false">' + INFO_ICON + '<i></i></button><div class="csa-hdr-popover csa-settings-popover" hidden></div>';
      rightGroup.insertBefore(diag, rightGroup.lastElementChild);
      diag.firstElementChild.addEventListener('click', event => {
        event.stopPropagation();
        const pop = diag.lastElementChild, opening = pop.hidden;
        closeAllPopovers(opening ? pop : null);
        if(opening){
          pop.replaceChildren();
          const source = root.querySelector('[data-rt-popover="diag"]');
          if(source){
            const summary = document.createElement('div'); summary.className = 'csa-pop-heading'; summary.textContent = source.querySelector('.csa-rt-diag-head')?.textContent || '关键链路诊断'; pop.append(summary);
            appendControlProxies(pop, ['[data-rt-popover="diag"] button'], root);
          }else appendControlProxies(pop, ['[data-csa-graph-cause-popover] button'], root);
          const help = document.createElement('p'); help.className = 'csa-view-help'; help.textContent = 'Runtime 显示实测执行，Static 显示等权分配。按住空格临时查看 Static，松开恢复。'; pop.append(help);
        }
        pop.hidden = !opening;
        diag.firstElementChild.setAttribute('aria-expanded', String(opening));
      });

      rightGroup.querySelector('[data-csa-rank-toggle]').addEventListener('click', e => {
        e.stopPropagation();
        const pop = rightGroup.querySelector('[data-csa-rank-popover]');
        const opening = pop.hidden;
        closeAllPopovers(opening ? pop : null);
        if (opening) renderRankPopover(pop, window.PtoCsaExplorer?.getState?.()?.rank ?? 0);
        pop.hidden = !opening;
        e.currentTarget.setAttribute('aria-expanded', String(opening));
      });
      rightGroup.querySelector('[data-csa-rank-popover]').addEventListener('click', e => {
        const btn = e.target.closest('[data-csa-hdr-rank]');
        if (!btn) return;
        const nextRank = Number(btn.dataset.csaHdrRank);
        closeAllPopovers();
        window.PtoCsaExplorer?.setRank?.(nextRank);
      });

      rightGroup.querySelector('[data-csa-settings-toggle]').addEventListener('click', e => {
        e.stopPropagation();
        const pop = rightGroup.querySelector('[data-csa-settings-popover]');
        const opening = pop.hidden;
        closeAllPopovers(opening ? pop : null);
        if (opening) renderSettingsPopover(pop, window.PtoCsaExplorer?.getState?.());
        pop.hidden = !opening;
        e.currentTarget.setAttribute('aria-expanded', String(opening));
      });
      rightGroup.querySelector('[data-csa-settings-popover]').addEventListener('click', e => {
        const wBtn = e.target.closest('[data-csa-hdr-workload]');
        if (wBtn) {
          window.PtoCsaExplorer?.setQkWorkload?.(wBtn.dataset.csaHdrWorkload);
          renderSettingsPopover(rightGroup.querySelector('[data-csa-settings-popover]'), window.PtoCsaExplorer?.getState?.());
          return;
        }
        const pBtn = e.target.closest('[data-csa-hdr-pos]');
        if (pBtn) {
          window.PtoCsaExplorer?.setQkPosition?.(Number(pBtn.dataset.csaHdrPos));
          renderSettingsPopover(rightGroup.querySelector('[data-csa-settings-popover]'), window.PtoCsaExplorer?.getState?.());
          return;
        }
        const gBtn = e.target.closest('[data-csa-hdr-guide]');
        if (gBtn) {
          const next = !window.PtoCsaGuideMode?.get?.();
          window.PtoCsaGuideMode?.set?.(next);
          renderSettingsPopover(rightGroup.querySelector('[data-csa-settings-popover]'), window.PtoCsaExplorer?.getState?.());
          return;
        }
        const uBtn = e.target.closest('[data-csa-hdr-usage]');
        if (uBtn) {
          closeAllPopovers();
          window.PtoAIInfraUsage?.open?.();
        }
      });
    }
    const globalLens = rightGroup.querySelector('.csa-global-lens');
    const localScale = root.dataset.activeTab==='pipeline' ? root.querySelector('.csa-qp-item-top .viz2-pipeline-scale') : null;
    const mergedHtml = localScale ? [...localScale.querySelectorAll('[data-qp-scale]')].map(b=>
      '<button type="button" data-global-incore-scale="'+b.dataset.qpScale+'" class="'+(b.classList.contains('is-selected')?'is-selected':'')+'" aria-pressed="'+b.classList.contains('is-selected')+'">'+(b.dataset.qpScale==='runtime'?'Runtime':b.textContent)+'</button>'
    ).join('') : '<button type="button" data-global-lens="runtime">Runtime</button><button type="button" data-global-lens="static">Static</button>';
    if(globalLens.innerHTML!==mergedHtml && (localScale || globalLens.querySelector('[data-global-incore-scale]')))globalLens.innerHTML=mergedHtml;
    root.classList.toggle('csa-incore-controls-merged',!!localScale);
    rightGroup.querySelectorAll('[data-global-lens]').forEach(button => {
      const active = button.dataset.globalLens === (root.dataset.analysisLens || 'runtime');
      button.classList.toggle('is-selected', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const rankBtn = rightGroup.querySelector('[data-csa-rank-toggle]');
    const rankLabel = 'Rank ' + rank;
    if (rankBtn.dataset.value !== rankLabel) {
      rankBtn.dataset.value = rankLabel;
      rankBtn.setAttribute('aria-label', '选择 Rank：' + rankLabel);
      rankBtn.innerHTML = '<span>' + rankLabel + '</span>' + CHEVRON;
    }
  }

  function sync() {
    queued = 0;
    const root = document.querySelector('.csa-explorer');
    if (!root) return;
    const header = root.querySelector('.viz2-header');
    const back = root.querySelector('[data-csa-back]');
    back?.setAttribute('aria-label', '返回源码');

    const state = window.PtoCsaExplorer?.getState?.();
    ensureGlobalHeaderControls(root, header, state);
    ensureStageKernelGroup(root);

    // Keep legacy stage picker hidden in csa-visual (Stage › Kernel lives in Row 2)
    let picker = root.querySelector('.csa-stage-picker');
    if (!picker && root.querySelector('.csa-toolbar') && root.querySelector('.csa-stagebar')) {
      picker = document.createElement('button');
      picker.type = 'button';
      picker.className = 'btn btn-sm csa-stage-picker';
      picker.setAttribute('aria-controls', 'csa-stage-options');
      root.querySelector('.csa-stagebar').id = 'csa-stage-options';
      picker.setAttribute('aria-expanded', 'false');
      root.querySelector('.csa-toolbar').append(picker);
    }
    if (picker) picker.hidden = true;

    root.querySelectorAll('.viz2-graph-footer').forEach(footer => {
      const layer = footer.querySelector('.viz2-graph-layer-menu'), tools = footer.querySelector('.kf-pa-map__tools');
      if (layer && layer.parentElement !== footer) footer.append(layer);
      if (tools && tools.parentElement !== footer) footer.append(tools);
      layer?.setAttribute('data-liquid-glass', 'control');
      tools?.setAttribute('data-liquid-glass', 'control');
    });

    root.querySelectorAll('[data-qk-play],[data-qk-replay]').forEach(b => {
      const play = b.hasAttribute('data-qk-play');
      const label = play ? (b.querySelector('svg') ? b.dataset.transportLabel : (b.textContent === '暂停' ? '暂停' : '播放')) : '重播';
      if (b.dataset.transportLabel === label && b.querySelector('svg')) return;
      b.dataset.transportLabel = label;
      b.setAttribute('aria-label', label);
      b.innerHTML = play
        ? (label === '暂停'
          ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zm7 0h4v14h-4z"/></svg>'
          : '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="m8 4 13 8-13 8z"/></svg>')
        : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/></svg>';
    });

    root.querySelectorAll('.csa-qk-canvas-controls,.csa-qp-map-footer>div:last-child').forEach(el => {
      el.dataset.liquidGlass = 'control';
    });

    const key = state?.tab + '|' + state?.assignmentStage + '|' + state?.pipelineStage + '|' + state?.graphStage + '|' + state?.graphScale + '|' + state?.focus?.kind;
    if (key !== lastView) {
      lastView = key;
      const justSettled = root.dataset.csaMorphJustSettled === '1';
      if (justSettled) delete root.dataset.csaMorphJustSettled;
      const host = root.querySelector('.csa-stage-host:not([hidden]),.csa-graph-instance-host:not([hidden]),.csa-qk-host:not([hidden]),.csa-qk-pipeline-host:not([hidden]),.csa-workspace:not([hidden])');
      if (!reduced && host && !justSettled && document.documentElement.dataset.csaMorphActive !== '1') host.animate([{ opacity: .35, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' });
    } else if (root.dataset.csaMorphJustSettled === '1') {
      delete root.dataset.csaMorphJustSettled;
    }
  }

  function schedule() { if (!queued) queued = requestAnimationFrame(sync); }
  new MutationObserver(schedule).observe(document.getElementById('ideWorkarea'), { childList: true, subtree: true });
  document.addEventListener('csa-view-change', schedule);
  document.addEventListener('csa-kernel-change', schedule);
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.csa-case-wrap,.csa-rank-wrap,.csa-settings-wrap,.csa-sk-group,.csa-graph-cause-wrap,.csa-rt-pop-wrap')) closeAllPopovers();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const hadOpenPopover = !!document.querySelector('.csa-hdr-popover:not([hidden]), .csa-t2-more-popover:not([hidden])');
      closeAllPopovers();
      if (!hadOpenPopover && document.documentElement.dataset.csaEmbed === '1' && window.parent && window.parent !== window) {
        try { window.parent.postMessage({ type: 'csa-embed-escape' }, '*'); } catch (_) {}
      }
    }
  });
  schedule();
})();
