/* ==========================================================================
   PyPTO Autonomous Operator Workbench (v2.2 Canvas-First)
   Dark Default · Plain-Spoken Copy · Unified Contract & Budget Page ·
   Visual-Only Stall Expression · Canvas Marquee & Multi-Select Compare
   ========================================================================== */

(function () {
  'use strict';

  const D = window.PTO_V2_DATA;
  const $ = (id) => document.getElementById(id);

  function cloneContract(c) {
    return { ...c, certainty: { ...(c.certainty || {}) } };
  }

  // ---------- Reactive Application State ----------
  const state = {
    theme: 'dark',
    act: 4,
    activeView: 'canvas', // 'contract' | 'canvas' | 'diff' | 'gate'
    globalPaused: false,
    isPlaying: false,
    playbackTimer: null,

    // Active contract & draft on unified 目标与约束 page
    contract: cloneContract({ ...D.INITIAL_CONTRACT_V1, ...D.CONTRACT_V2_PATCH }),
    contractDraft: cloneContract({ ...D.INITIAL_CONTRACT_V1, ...D.CONTRACT_V2_PATCH }),
    contractEpochX: 7.45,
    contractHistory: [],
    nlPromptText: D.DEFAULT_NL_PROMPT,
    nlEditing: false,

    // Graph & Experiments
    lanes: [],
    runs: [],
    humanAnchors: [],
    reflexionRules: [],
    auditEvents: [],
    pendingRefutation: null,

    // Progressive Disclosure Floating Inspector & Canvas Controls
    inspectorOpen: false,
    selectedRunId: '#11',
    selectedLaneId: null,
    activeExceptionId: null,
    canvasScheme: 'landscape', // 'landscape' | 'bullseye' | 'swimlane'
    landscapeLens: 'perf',     // 'perf' | 'gen' | 'mem'
    landscapeAxisFilter: null, // null | 'incore' | 'memory' | 'dispatch' | 'human'
    bullseyeGateFilter: null,  // null | 0..5
    bullseyeLayout: 'spiral',  // 'spiral' (时钟螺旋) | 'sectors' (动态扇区)
    bullseyeFocusId: '#11',
    canvasFilter: 'all', // 'all' | 'valid' | 'alerts'
    canvasZoom: 'fit',   // 'fit' | 'wide'
    lensState: 'compact', // 'compact' | 'expanded' | 'collapsed'
    canvasAbortCtrl: null,

    // Marquee & Multi-Select Compare State
    multiSelectMode: false,
    selectedCompareIds: [],

    // Diff & Gate View States
    gateCandidateId: '#11',
    diffRunIds: ['#0', '#3', '#10', '#11'],
    openHunks: { 'hunk-dispatch': true, 'hunk-incore-fastpath': true, 'hunk-memory-precision': false },

    // Floating Bottom Agent Composer State
    threadOpen: false,
    composerCompact: false,
    attachedChips: [],
    threadMessages: [],

    nextSeq: 12,
  };

  let landscapeReplayNeeded = true;
  let landscapeMorphPending = false;
  let lastLandscapeSnapshot = null;
  let landscapeEngine = null;

  // ---------- Scenario Snapshots (Act 0 ~ Act 4) ----------
  function loadActSnapshot(actNum, options = {}) {
    landscapeReplayNeeded = true;
    lastLandscapeSnapshot = null;
    state.act = actNum;
    state.activeExceptionId = null;
    state.landscapeAxisFilter = null;
    state.bullseyeGateFilter = null;
    state.pendingRefutation = null;
    state.selectedLaneId = null;
    state.selectedCompareIds = [];
    if (!options.keepInspector) state.inspectorOpen = false;

    if (actNum <= 3) {
      state.contract = cloneContract(D.INITIAL_CONTRACT_V1);
      state.contractDraft = cloneContract(D.INITIAL_CONTRACT_V1);
      state.contractEpochX = null;
      state.contractHistory = [
        { version: 'v1', ts: '14:02:08', summary: '立项约束：Ascend 910B2 (24 CG)，主目标 ≥2.0×，小 Shape [1,128] 取默认 ≤10%。' },
      ];
    } else {
      const merged = { ...D.INITIAL_CONTRACT_V1, ...D.CONTRACT_V2_PATCH };
      state.contract = cloneContract(merged);
      state.contractDraft = cloneContract(merged);
      state.contractEpochX = 7.45;
      state.contractHistory = [
        { version: 'v1', ts: '14:02:08', summary: '立项约束：Ascend 910B2 (24 CG)，主目标 ≥2.0×，小 Shape [1,128] 取默认 ≤10%。' },
        { version: 'v3', ts: '14:19:42', summary: '收紧约束：[1,128] 退化 ≤2.0%、精度裕度 ≥20%、Workspace ≤64KB；#10 标记为 v3 失效。' },
      ];
    }

    state.lanes = D.BASE_LANES
      .map((l) => ({ ...l, status: l.statusByAct[actNum] || 'hidden' }))
      .filter((l) => l.status !== 'hidden');

    state.runs = D.BASE_RUNS
      .filter((r) => r.actIntro <= actNum || r.runningInAct === actNum)
      .map((r) => ({ ...r, isRunning: r.runningInAct === actNum && r.actIntro > actNum }));

    state.humanAnchors = [];
    if (actNum >= 2) {
      state.humanAnchors.push({
        id: 'ha-refute',
        x: 5.98,
        laneId: 'lane-dispatch',
        nearRunId: '#10',
        shortLabel: '反证转编排',
        detail: 'Perf Lane 实测 CG 0~11 与 CG 12~23 极差 2.5×，剪枝停滞的 InCore 路径并转向编排与派发。',
        ts: '14:14:20',
      });
    }
    if (actNum >= 3) {
      state.humanAnchors.push({
        id: 'ha-fork',
        x: 7.98,
        laneId: 'lane-fork',
        nearRunId: '#11',
        shortLabel: 'Fork 快路径',
        detail: '保留 #10 错峰分核，为 t_dim<=4 派生直通快路径并压缩 Workspace 至 32KB。',
        ts: '14:20:05',
      });
    }

    state.reflexionRules = [
      { id: 'rx-1', source: '失败回退 (#5)', rule: '三级预取导致 Vec (UB) 越界 +42KB，禁止同时驻留三份 FP32 得分 Tile。' },
      { id: 'rx-2', source: '失败回退 (#4)', rule: 'Acc 累加与 inverse-RoPE 禁止提前转 BF16，必须保持 FP32 后 rint 舍入。' },
    ];
    if (actNum >= 2) {
      state.reflexionRules.unshift({
        id: 'rx-3',
        source: '手动反证',
        rule: '24 核组极差 >1.5× 时，停止在 InCore 微调预取，优先排查 pl.spmd 分核同余碰撞。',
      });
    }
    if (actNum >= 4) {
      state.reflexionRules.unshift({
        id: 'rx-4',
        source: '约束变更 (v3)',
        rule: '引入 qk_order 轮转表时，必须为 t_dim<=4 保留直通快路径，避免小 Shape 退化。',
      });
    }

    state.auditEvents = [
      { ts: '14:02:08', kind: 'contract', title: '约束 v1 立项生效', detail: '锁定 Ascend 910B2 指纹 910b2-cg24-a5c8e41d，预算上限 30 轮。' },
      { ts: '14:03:12', kind: 'system', title: '#0 基线实测完成', detail: '[32,4096] 482.0μs，Roofline 34.2%，24 核组极差 2.50×。' },
    ];
    if (actNum >= 1) {
      state.auditEvents.push(
        { ts: '14:06:44', kind: 'success', title: '#3 成为当前最优 (398.0μs)', detail: 'InCore 双缓冲预取降延迟 -17.4%。' },
        { ts: '14:11:09', kind: 'system', title: '连续 3 轮集中在 InCore 且无新收益', detail: '#6→#8→#9 耗时 395→396→393μs，核组极差仍 2.46×；#4/#5 失败回退。' }
      );
    }
    if (actNum >= 2) {
      state.auditEvents.push(
        { ts: '14:14:20', kind: 'human', title: '◆ 手动反证：剪枝 InCore 并转编排派发', detail: 'Perf Lane 框选 12慢/12快双峰，Boost 2× 启动编排与分核派发。' }
      );
    }
    if (actNum >= 3) {
      state.auditEvents.push(
        { ts: '14:17:52', kind: 'contract', title: '#10 存在风险挂起 (206.1μs)', detail: '主 Shape -57.2%，但 [1,128] 退化 +5.5%、精度裕度 17%。' }
      );
    }
    if (actNum >= 4) {
      state.auditEvents.push(
        { ts: '14:19:42', kind: 'contract', title: '约束变更 v1 → v3 生效', detail: '锁定 [1,128] ≤2.0% 与裕度 ≥20%，#10 标记为 v3 失效。' },
        { ts: '14:20:05', kind: 'human', title: '◆ 从 #10 Fork 小 Shape 快路径', detail: '保留错峰分核，压缩 Workspace 至 32KB。' },
        { ts: '14:23:18', kind: 'success', title: '#11 全门禁通过 (214.0μs)', detail: '6/6 门禁全通过，[1,128] -1.8%，精度裕度 74%。' }
      );
    }

    state.threadMessages = [
      { role: 'system', ts: '14:02', text: `已锁定 ${state.contract.chip} · 指纹 ${state.contract.fingerprint} · 约束 ${state.contract.version}` },
    ];
    if (actNum === 0) {
      state.threadMessages.push({ role: 'agent', ts: '14:02', text: '#0 基线 482.0μs（核组极差 2.50×）。可在「目标与约束」确认推断项后启动 3 路并行探索。' });
    } else if (actNum === 1 || actNum === 2) {
      state.threadMessages.push(
        { role: 'agent', ts: '14:11', text: 'InCore 路径连续 3 轮耗时 395→396→393μs 几乎无变化，24 核组极差仍 2.46×。' },
        { role: 'agent', ts: '14:12', text: '建议在 Perf Lane 核查双峰分布，或直接输入「剪枝」释放槽位转向编排与派发。' }
      );
    } else if (actNum === 3) {
      state.threadMessages.push(
        { role: 'agent', ts: '14:18', text: '编排分核 #10 将 [32,4096] 降至 206.1μs (-57.2%)，但 [1,128] 退化 +5.5%、精度裕度 17%，已挂起。' },
        { role: 'agent', ts: '14:18', text: '可前往「目标与约束」收紧小 Shape 约束，或输入「Fork」从 #10 派生快路径修复。' }
      );
    } else {
      state.threadMessages.push(
        { role: 'agent', ts: '14:23', text: `#11 历史记录符合 ${state.contract.version} 全部 6 项门禁：[32,4096] 214.0μs (2.25×)，[1,128] -1.8%，Workspace 32KB。可前往验收门禁核查。` }
      );
    }

    if (actNum === 0) {
      state.selectedRunId = '#0';
      state.bullseyeFocusId = '#0';
      state.gateCandidateId = '#0';
    } else if (actNum === 1 || actNum === 2) {
      state.selectedRunId = '#9';
      state.bullseyeFocusId = '#9';
      state.gateCandidateId = '#3';
    } else if (actNum === 3) {
      state.selectedRunId = '#10';
      state.bullseyeFocusId = '#10';
      state.gateCandidateId = '#10';
      state.diffRunIds = ['#0', '#3', '#10'];
    } else {
      state.selectedRunId = '#11';
      state.bullseyeFocusId = '#11';
      state.gateCandidateId = '#11';
      state.diffRunIds = ['#0', '#3', '#10', '#11'];
    }

    if (!options.keepView) {
      state.activeView = options.defaultView || 'canvas';
    }
  }

  // ---------- Computed Helpers ----------
  function getIncumbentBestRun() {
    const completed = state.runs.filter((r) => !r.isRunning && r.buildOk && r.testsOk);
    let best = completed.find((r) => r.id === '#0') || completed[0];
    completed.forEach((r) => {
      const ev = D.evaluateRun(r, state.contract);
      if (ev.overall === 'pass' || ev.overall === 'progress') {
        if (r.p0Latency < best.p0Latency) best = r;
      }
    });
    return best;
  }

  function getActivePathCount() {
    if (state.globalPaused) return 0;
    return state.lanes.filter((l) => ['active', 'running', 'plateau'].includes(l.status)).length;
  }

  function getRunsUsedCount() { return state.runs.length; }


  function getSpotlightRun() {
    return state.runs.find((r) => r.id === state.gateCandidateId && !r.isRunning) || getIncumbentBestRun();
  }

  function getTopGateDims() {
    const ref = getSpotlightRun();
    if (!ref || ref.id === '#0') {
      return { hardware: 'pass', correctness: 'pass', precision: 'pass', generalization: 'pending', performance: 'pending', engineering: 'pass' };
    }
    return D.evaluateRun(ref, state.contract).dims;
  }

  function navigateToContract(focusGroup) {
    // Structurally dismiss node popover so zero overlap is possible
    state.inspectorOpen = false;
    state.activeView = 'contract';
    state.contractDraft = cloneContract(state.contract);
    renderAll();
    if (focusGroup) {
      const card = document.querySelector(`[data-constraint-group="${focusGroup}"]`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function showToast(msg) {
    const box = $('toastContainer');
    box.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    clearTimeout(box._timer);
    box._timer = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 180ms ease';
      setTimeout(() => { if (el.parentNode) el.remove(); }, 200);
    }, 2200);
  }

  // The four flat top-left scheme tabs map onto the existing render schemes. Both polar tabs
  // stay on the 'bullseye' scheme so every scheme === 'bullseye' path (gate filters,
  // blank-click dismiss, Fork #12, Act replay, stopBullseyeEngine) is untouched; only
  // bullseyeLayout changes, which keeps the existing 420ms rAF polar morph intact.
  const SCHEME_TAB_TARGETS = {
    landscape: { scheme: 'landscape' },
    'bullseye-spiral': { scheme: 'bullseye', bullseyeLayout: 'spiral' },
    'bullseye-sectors': { scheme: 'bullseye', bullseyeLayout: 'sectors' },
    swimlane: { scheme: 'swimlane' },
  };
  function activeSchemeTab() {
    if (state.canvasScheme === 'bullseye') return state.bullseyeLayout === 'sectors' ? 'bullseye-sectors' : 'bullseye-spiral';
    return state.canvasScheme;
  }

  // ---------- Render: Single Top Rail & Shell ----------
  function renderShell() {
    document.documentElement.dataset.theme = state.theme;
    const canvas = state.activeView === 'canvas';
    $('canvasMain').hidden = !canvas;
    $('bullseyeGateBar').hidden = !canvas || state.canvasScheme !== 'bullseye';
    $('structuredMain').hidden = canvas;
    $('editorialIdentity').hidden = !canvas;
    $('subviewIdentity').hidden = canvas;
    ['contract','diff','gate'].forEach(v => { $('view-'+v).hidden = state.activeView !== v; });
    document.querySelectorAll('[data-view]').forEach(b => {
      b.classList.toggle('is-active',b.dataset.view === state.activeView);
      b.setAttribute('aria-current',b.dataset.view === state.activeView ? 'page' : 'false');
    });
    const activeScheme = activeSchemeTab();
    document.querySelectorAll('[data-canvas-scheme]').forEach(b => {
      b.hidden = !canvas;
      const isActive = b.dataset.canvasScheme === activeScheme;
      b.classList.toggle('is-active', isActive);
      b.setAttribute('aria-pressed', String(isActive));
    });
    ['canvasSchemeSwitcher','canvasCtxSep','canvasCtxDropdown','canvasLegend','canvasUtilities'].forEach(id => $(id).hidden = !canvas);
    $('themeToggleBtn').setAttribute('aria-label',state.theme === 'dark' ? '切换为浅色主题' : '切换为深色主题');
    const best = getIncumbentBestRun();
    $('edScopeLine').textContent = `PYPTO · [32, 4096] · 910B2 · FP16/BF16`;
    $('edFocalLatency').textContent = best ? best.p0Latency.toFixed(1)+' μs' : '待采样';
    $('edFocalSpeedup').textContent = best ? `${(482/best.p0Latency).toFixed(2)}× · 基线 482.0 μs` : '基线待确认';
    $('edFocalClock').textContent = `device_wall_us · ${state.contract.version} · ${getRunsUsedCount()}/${state.contract.maxRuns} 次实验`;
    const usedPct=Math.round(getRunsUsedCount()/state.contract.maxRuns*100);
    $('budgetFill').style.width=Math.min(100,usedPct)+'%';
    $('budgetReadout').textContent='预算 '+usedPct+'%';
    $('editorialBudgetBtn').setAttribute('aria-label',`${getRunsUsedCount()} / ${state.contract.maxRuns} 次实验，预算 ${usedPct}%，70% 预警线，调整预算`);
    $('subviewContractBadge').textContent = state.contract.version;
    const dims = getTopGateDims();
    $('topGateDots').innerHTML = D.GATE_KEYS.map((key,i) => `<button class="gate-dot-btn" data-goto-group="${key}" data-status="${dims[key]}" data-tip="${D.GATE_LABELS[i]}：${dims[key] === 'pass' ? '通过' : dims[key] === 'fail' ? '未通过' : '待确认'}"><span class="gate-dot-core"></span></button>`).join('')+`<span class="mono">${Object.values(dims).filter(v=>v==='pass').length}/6 门禁</span>`;
    $('badgeGateDot').className = 'tab-status-dot';
    $('seqTrack').innerHTML = ['立项','局部探索','核查','收紧','验收'].map((v,i)=>`<button class="seq-step-btn ${state.act===i?'is-active':''}" data-act="${i}" data-tip="回放 Act ${i} · ${v}">${i}</button>`).join('');
    $('playbackBtn').setAttribute('aria-label', state.isPlaying?'暂停故事回放':'播放故事回放');
    $('playbackBtn').innerHTML = state.isPlaying ? '<svg viewBox="0 0 16 16"><path d="M5 3v10M11 3v10"/></svg>' : '<svg viewBox="0 0 16 16"><path d="M5 3.5 12.5 8 5 12.5Z" fill="currentColor"/></svg>';
    $('stepPrevBtn').disabled = state.act === 0;
    $('stepNextBtn').disabled = state.act === 4;
    $('multiSelectToggleBtn').setAttribute('aria-pressed',String(state.multiSelectMode));
    $('auditBadge').textContent = String(decisionCards.filter(c=>c.status!=='applied').length);
    renderCompareFloatBar(); renderComposerDock();
  }


  function buildHighlightedNlHtml(text) {
    let html = escapeHtml(text);
    D.NL_PHRASES.forEach((ph) => {
      const esc = escapeHtml(ph.text);
      if (html.includes(esc)) {
        html = html.replace(esc, `<span class="nl-phrase" data-nl-key="${ph.key}">${esc}</span>`);
      }
    });
    return html;
  }

  // Feasible-space console: draft controls remain isolated until versioned apply.
  function contractHatch(id) {
    const light=state.theme==='light';
    return `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="${light?'rgba(16,185,129,0.055)':'rgba(16,185,129,0.045)'}"/><line x1="0" y1="0" x2="0" y2="7" stroke="${light?'rgba(5,150,105,0.20)':'rgba(52,211,153,0.22)'}" stroke-width="1.15"/></pattern></defs>`;
  }
  function contractImpact() {
    const d=state.contractDraft,c=state.contract;
    const changes=state.runs.filter(r=>!r.isRunning).map(r=>{
      const a=D.evaluateRun(r,c),b=D.evaluateRun(r,d);
      const eligible=ev=>Object.entries(ev.dims).every(([key,v])=>v==='pass'||(key!=='performance'&&v==='warn'));
      const before=eligible(a),after=eligible(b);
      return before===after?null:`${r.id} ${after?'重新合规'+(Object.values(b.dims).includes('warn')?'（精度等预警待核查）':''):'跌出达标区'}`;
    }).filter(Boolean);
    const dirty=JSON.stringify(d)!==JSON.stringify(c);
    const parts=[];
    if(d.p0TargetLatencyUs!==c.p0TargetLatencyUs)parts.push(`目标 ${d.p0TargetLatencyUs}μs`);
    if(d.p1MaxRegressionPct!==c.p1MaxRegressionPct)parts.push(`泛化 +${d.p1MaxRegressionPct.toFixed(1)}%`);
    if(d.maxRuns!==c.maxRuns)parts.push(`预算 ${d.maxRuns} 轮`);
    if(d.maxWorkers!==c.maxWorkers)parts.push(`并发 ${d.maxWorkers} 路`);
    $('contractImpact').textContent=dirty?`草稿推演：${parts.join(' · ')} → ${changes.length?changes.join('、')+'（'+changes.length+' 轮受影响）':'历史合规状态不变'}`:'拖动边界，推演历史实验的可行空间';
    $('applyContractPageBtn').disabled=!dirty;
    $('resetContractDraft').disabled=!dirty;
    $('contractImpact').classList.toggle('has-draft',dirty);
  }
  function contractNlMarkup() {
    const fragments=state.nlCustomPrompt
      ? state.nlPromptText.split(/(910B2|Vec[^，。；;]*|\[\s*\d+\s*,\s*\d+\s*\]|\d+\s*(?:μs|us)|(?:≤|不超过)\s*\d+(?:\.\d+)?%|(?:最多跑|预算)?\s*\d+\s*轮)/i).filter(Boolean).map(t=>[/μs|us/i.test(t)?'performance':/%/.test(t)?'generalization':/轮/.test(t)?'budget':/910B2|Vec|\[/.test(t)?'hardware':null,t])
      : [['hardware','910B2 稀疏注意力 [32,4096]'],['performance','提速到 220μs 以内'],['hardware','Vec 不爆 192KB'],['generalization','小 Shape 与尾块退化 ≤2%'],['budget','最多跑 30 轮']];
    return fragments.map(([key,t])=>key?`<button class="nl-phrase" data-link="${key}">${escapeHtml(t)}</button>`:`<span>${escapeHtml(t)}</span>`).join(state.nlCustomPrompt?'':'<span class="fc-muted"> · </span>');
  }
  function renderContractView() {
    const d=state.contractDraft,c=state.contract;
    const confirm=(key,label)=>d.certainty[key]==='explicit'?`<span class="fc-confirmed">已确认 · ${label}</span>`:`<span class="fc-amber">⚠ 推断默认：${label}<button data-confirm-rule="${key}">确认</button></span>`;
    const step=(key,value,min,max,unit)=>`<div class="fc-step"><button data-step="${key}" data-delta="-1" aria-label="减少${unit}">−</button><strong data-readout="${key}">${value}${unit}</strong><button data-step="${key}" data-delta="1" aria-label="增加${unit}">+</button></div>`;
    const head=(label,meta,controls='')=>`<header class="fc-head"><strong>${label}</strong><span>${meta}</span>${controls}</header>`;
    const svg=(id,h,body)=>`<svg id="${id}" viewBox="0 0 620 ${h}" role="img" aria-label="${id==='fcLatency'?'性能阈值与实验耗时':id==='fcRegression'?'多 Shape 泛化退化对比':'对数精度误差轴'}">${body}</svg>`;
    const text=(x,y,str,cls='',anchor='start')=>`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${str}</text>`;
    const line=(x,y,xx,yy,cls='')=>`<line x1="${x}" y1="${y}" x2="${xx}" y2="${yy}" class="${cls}"/>`;
    const px=v=>34+(500-v)/500*552,gx=v=>218+(v+2)/10*330;
    $('view-contract').innerHTML=`<p class="evidence-note">记录来源 data.js · 原始设备采集、硬件与源码声明待核验</p><div class="fc-console">
      <div class="fc-nl"><span class="fc-muted">需求 → 约束</span><div class="fc-phrases">${contractNlMarkup()}</div><button id="editNlBtn">${state.nlEditing?'收起编辑':'编辑需求'}</button></div>
      ${state.nlEditing?`<div class="fc-editor"><textarea id="nlEditTextarea" aria-label="编辑需求">${escapeHtml(state.nlPromptText)}</textarea><button id="reparseNlBtn">重新解析</button></div>`:''}
      <div class="fc-impact-row"><strong id="fcContractVersion">契约 ${c.version}</strong><button id="openAuditFromContractBtn">版本流水 ↗</button><span id="contractImpact" role="status" aria-live="polite"></span><button id="resetContractDraft">重置草稿</button><button class="fc-apply" id="applyContractPageBtn">应用变更 (${c.version}→v${c.epochNum+1})</button></div>
      <div class="fc-stage">
        <section class="fc-widget fc-performance" data-constraint-group="performance">${head('5. 性能','更快 →',step('p0TargetLatencyUs',d.p0TargetLatencyUs,160,320,'μs'))}
        <div class="fc-plot">${svg('fcLatency',152,contractHatch('fcPerfHatch')+`<rect class="fc-safe" x="${px(d.p0TargetLatencyUs)}" y="28" width="${586-px(d.p0TargetLatencyUs)}" height="86" fill="url(#fcPerfHatch)"/>`+[500,400,300,200,100,0].map(v=>line(px(v),26,px(v),115,'fc-grid')+text(px(v),135,v+'','fc-axis','middle')).join('')+line(34,81,586,81)+[[0,482,52,'#0 · 482μs',''],[3,398,103,'★ #3 · 398μs',''],[10,206,43,'#10 · 206μs · v3 失效','fc-bad'],[11,214,104,'✓ #11 · 214μs','fc-good']].map(([id,v,y,label,cl])=>line(px(v),81,px(v),y)+`<circle data-perf-run="#${id}" cx="${px(v)}" cy="81" r="5" class="${cl}"/>`+text(px(v)+(id>9?10:0),y+(id===11?12:-8),label,cl,id>9?'start':'middle')).join('')+`<g class="fc-boundary" data-boundary="p0TargetLatencyUs" role="slider" tabindex="0" aria-label="性能目标 μs" aria-valuemin="160" aria-valuemax="320" aria-valuenow="${d.p0TargetLatencyUs}">${line(px(d.p0TargetLatencyUs),18,px(d.p0TargetLatencyUs),119,'fc-limit')}<path d="M${px(d.p0TargetLatencyUs)-6},18h12l-6,9Z"/>${text(px(d.p0TargetLatencyUs),12,d.p0TargetLatencyUs+'μs','fc-good','middle')}<rect x="${px(d.p0TargetLatencyUs)-12}" y="0" width="24" height="124" fill="transparent"/></g>`)}</div></section>
        <section class="fc-widget fc-generalization" data-constraint-group="generalization">${head('4. 泛化','#11 ● / #10 ◆',step('p1MaxRegressionPct',d.p1MaxRegressionPct.toFixed(1),.5,8,'%'))}
        <div class="fc-plot">${svg('fcRegression',152,contractHatch('fcGenHatch')+`<rect class="fc-safe" x="218" y="22" width="${gx(d.p1MaxRegressionPct)-218}" height="110" fill="url(#fcGenHatch)"/>`+[-2,0,2,4,6,8].map(v=>line(gx(v),22,gx(v),132,v===0?'fc-baseline':'fc-grid')+text(gx(v),145,(v>0?'+':'')+v+'%','fc-axis','middle')).join('')+[['[32,4096] 主场景',-1.2,null],['[1,128] 小 Shape',-1.8,5.5],['valid_shape +64 尾块',.6,4.8],['[16,2048] 中长序列',.3,null]].map(([label,v,fail],i)=>{const y=37+i*28;return text(4,y+4,label)+line(gx(0),y,gx(v),y)+`<circle cx="${gx(v)}" cy="${y}" r="4" class="fc-good"/>`+text(gx(v)-9,y-5,(v>0?'+':'')+v+'%','fc-good','end')+(fail===null?'':line(gx(0),y,gx(fail),y)+`<path class="${fail>d.p1MaxRegressionPct?'fc-bad':'fc-good'} fc-diamond" data-regression="${fail}" d="M${gx(fail)},${y-5}l5,5 -5,5 -5,-5Z"/>`+text(gx(fail)+10,y+4,'+'+fail+'% ◆ 退化',fail>d.p1MaxRegressionPct?'fc-bad':'fc-good'));}).join('')+`<g class="fc-boundary" data-boundary="p1MaxRegressionPct" role="slider" tabindex="0" aria-label="泛化退化红线 %" aria-valuemin="0.5" aria-valuemax="8" aria-valuenow="${d.p1MaxRegressionPct}">${line(gx(d.p1MaxRegressionPct),18,gx(d.p1MaxRegressionPct),132,'fc-limit')}${text(gx(d.p1MaxRegressionPct),12,'+'+d.p1MaxRegressionPct.toFixed(1)+'% 上限','fc-bad','middle')}<rect x="${gx(d.p1MaxRegressionPct)-12}" y="0" width="24" height="136" fill="transparent"/></g>`)}</div></section>
        <section class="fc-widget fc-hardware" data-constraint-group="hardware">${head('1. 硬件','Ascend 910B2 · 24 AIC / 48 AIV · FP16/BF16')}
          <div class="fc-memory-label"><strong>UB / Vec <span class="fc-blue">136</span> / 192 KB</strong><span class="fc-bad">#5 · 234 KB · Vec OOM</span></div><div class="fc-ub"><div class="fc-ub-grid" aria-label="64 块 Vec 容量，每块 3 KB">${Array.from({length:64},(_,i)=>`<i class="${i<Math.ceil(136/3)?'is-used':''}" data-tip="Vec ${i*3}–${(i+1)*3} KB · ${i<46?'#11 已用':'可用余量'}"></i>`).join('')}</div><div class="fc-overflow" aria-label="超出 192 KB 的 14 块">${'<i></i>'.repeat(14)}</div></div>
          <div class="fc-memory-scales">${[['Workspace',32,64],['Mat L1',128,512],['Left L0A',32,64],['Right L0B',32,64],['Acc L0C',64,128],['Bias',1,4]].map(([label,n,max])=>`<div><span>${label}</span><div class="fc-memory-bar"><i style="width:${n/max*100}%"></i></div><small>${n}/${max} KB</small></div>`).join('')}</div><div class="fc-confirm-line">${confirm('workspace','Workspace ≤ 64KB')}</div>
        </section>
        <section class="fc-widget fc-precision" data-constraint-group="precision">${head('3. 精度','FP16/BF16 · PyTorch Golden 对照')}
          <div class="fc-plot">${svg('fcPrecision',116,contractHatch('fcPrecHatch')+`<rect x="34" y="27" width="368" height="58" fill="url(#fcPrecHatch)"/>`+[34,218,402,586].map((x,i)=>line(x,26,x,86,i===2?'fc-limit':'fc-grid')+text(x,106,['1e-5','1e-4','1e-3 红线','1e-2'][i],i===2?'fc-bad':'fc-axis','middle')).join('')+line(34,58,586,58)+`<circle cx="288" cy="58" r="5" class="fc-good"/><circle cx="575" cy="58" r="5" class="fc-bad"/>`+text(288,18,'#11 · 2.4e-4 · PASS','fc-good','middle')+text(580,79,'#4 · 8.7e-3 · Acc 溢出 FAIL','fc-bad','end'))}</div><div class="fc-confirm-line">${confirm('precisionMargin','极端值精度裕度 ≥20%')}<button class="fc-golden" data-tip="FP16/BF16 与 PyTorch Golden 逐元素对照；同时核对极端值与尾块覆盖" id="fcGolden">Golden 核查 ↗</button></div>
        </section>
      </div>
      <div class="fc-gates">${[['correctness','2. 正确性',['编译通过','无 NaN/Inf','多核同步无死锁','Bitwise 确定性'],'correctness'],['engineering','6. 规范',['PyPTO Tensor/Tile/Block','无硬编码 Shape','零私有算子依赖','可复现构建'],'topology']].map(([group,label,items,key])=>`<section data-constraint-group="${group}"><strong>${label}</strong><div class="fc-gate-dots">${items.map((t,i)=>`<span><i class="${i===3&&d.certainty[key]!=='explicit'?'is-inferred':''}"></i>${t}${i===3&&d.certainty[key]!=='explicit'?`<button data-confirm-rule="${key}">确认</button>`:''}</span>`).join('')}</div></section>`).join('')}</div>
      <section class="fc-budget" data-constraint-group="budget">${head('实验预算','已运行 12 轮 · 70% 警示',step('maxRuns',d.maxRuns,15,60,'轮'))}<div class="fc-budget-row"><div class="fc-budget-main"><div id="fcBudgetTrack" class="fc-slots" role="slider" tabindex="0" aria-label="实验预算上限" aria-valuemin="15" aria-valuemax="60" aria-valuenow="${d.maxRuns}"></div><input id="inlineMaxRuns" type="range" min="15" max="60" value="${d.maxRuns}" aria-label="实验预算上限"/></div><div class="fc-concurrency"><span>并发上限</span>${[1,2,3,4].map(n=>`<button data-workers="${n}" aria-label="并发 ${n} 路" aria-pressed="${d.maxWorkers===n}" class="${d.maxWorkers===n?'is-active':''}"><span class="fc-lane-icon">${'<i></i>'.repeat(n)}</span>${n}</button>`).join('')}</div></div></section>
    </div>`;
    renderContractBudget();bindContractViewEvents();contractImpact();
  }
  function renderContractBudget() {
    const d=state.contractDraft,warning=Math.round(d.maxRuns*.7);
    $('fcBudgetTrack').innerHTML=Array.from({length:d.maxRuns},(_,i)=>{const r=state.runs[i],bad=r&&(!r.buildOk||!r.testsOk||D.evaluateRun(r,d).overall==='invalid');return `<span class="fc-slot ${r?(r.id==='#11'?'adopted':bad?'failed':'used'):''}" data-tip="${r?r.id+' · '+(r.p0Latency?r.p0Latency+'μs':'无有效耗时'):'第 '+(i+1)+' 轮 · 剩余预算'}">${i+1}${i+1===warning?'<i class="fc-warning-marker" data-tip="70% 预算警示"></i>':''}</span>`;}).join('')+'<span class="fc-budget-handle" aria-hidden="true"></span>';
    $('fcBudgetTrack').setAttribute('aria-valuenow',d.maxRuns);
  }
  function updateContractThreshold(key,value) {
    const ranges={p0TargetLatencyUs:[160,320,1],p1MaxRegressionPct:[.5,8,.1],maxRuns:[15,60,1]};
    const [min,max,step]=ranges[key];value=Math.max(min,Math.min(max,Math.round(value/step)*step));
    state.contractDraft[key]=Number(value.toFixed(1));
    if(key==='p0TargetLatencyUs')state.contractDraft.p0TargetSpeedup=482/value;
    if(key==='p1MaxRegressionPct')state.contractDraft.p1GuardrailEnabled=value<=5;
    document.querySelector(`[data-readout="${key}"]`).textContent=(key==='p1MaxRegressionPct'?value.toFixed(1)+'%':value+(key==='maxRuns'?'轮':'μs'));
    if(key==='maxRuns'){$('inlineMaxRuns').value=value;renderContractBudget();}
    else {
      const group=document.querySelector(`[data-boundary="${key}"]`),svg=group.ownerSVGElement;
      const x=key==='p0TargetLatencyUs'?34+(500-value)/500*552:218+(value+2)/10*330;
      const line=group.querySelector('line');line.setAttribute('x1',x);line.setAttribute('x2',x);
      const t=group.querySelector('text');t.setAttribute('x',x);t.textContent=key==='p0TargetLatencyUs'?value+'μs':'+'+value.toFixed(1)+'% 上限';
      group.querySelector('rect').setAttribute('x',x-12);group.setAttribute('aria-valuenow',value);
      if(key==='p0TargetLatencyUs'){group.querySelector('path').setAttribute('d',`M${x-6},18h12l-6,9Z`);svg.querySelector('.fc-safe').setAttribute('x',x);svg.querySelector('.fc-safe').setAttribute('width',586-x);}
      else {svg.querySelector('.fc-safe').setAttribute('width',x-218);svg.querySelectorAll('[data-regression]').forEach(el=>{const bad=Number(el.dataset.regression)>value;el.classList.toggle('fc-bad',bad);el.classList.toggle('fc-good',!bad);const t=el.nextElementSibling;t.setAttribute('class',bad?'fc-bad':'fc-good');t.textContent='+'+el.dataset.regression+'% '+(bad?'◆ 退化':'◆ 合规');});}
    }
    document.querySelectorAll('[data-perf-run]').forEach(el=>{const r=state.runs.find(r=>r.id===el.dataset.perfRun);if(!r)return;const pass=Object.values(D.evaluateRun(r,state.contractDraft).dims).every(v=>v==='pass');el.setAttribute('class',pass?'fc-good':D.evaluateRun(r,state.contractDraft).overall==='invalid'?'fc-bad':'');if(r.id==='#11'){el.nextElementSibling.setAttribute('class',pass?'fc-good':'');el.nextElementSibling.textContent=(pass?'✓ ':'')+'#11 · '+r.p0Latency+'μs';}});
    contractImpact();
  }
  function bindContractViewEvents() {
    $('openAuditFromContractBtn').onclick=openAuditDrawer;
    $('editNlBtn').onclick=()=>{state.nlEditing=!state.nlEditing;renderContractView();};
    if($('reparseNlBtn'))$('reparseNlBtn').onclick=()=>{const t=$('nlEditTextarea').value.trim();state.nlPromptText=t||state.nlPromptText;state.nlCustomPrompt=true;const perf=t.match(/(\d+)\s*(?:μs|us)/i),budget=t.match(/(\d+)\s*轮/),gen=t.match(/(?:≤|不超过)\s*(\d+(?:\.\d+)?)%/);state.nlEditing=false;renderContractView();if(perf)updateContractThreshold('p0TargetLatencyUs',+perf[1]);if(budget)updateContractThreshold('maxRuns',+budget[1]);if(gen)updateContractThreshold('p1MaxRegressionPct',+gen[1]);showToast('需求已解析，约束已更新为草稿');};
    document.querySelectorAll('#view-contract [data-link]').forEach(el=>{const highlight=on=>{document.querySelectorAll('#view-contract [data-constraint-group]').forEach(g=>g.classList.toggle('is-linked',on&&g.dataset.constraintGroup===el.dataset.link));el.classList.toggle('is-active',on);};el.onpointerenter=()=>highlight(true);el.onpointerleave=()=>highlight(false);el.onfocus=()=>highlight(true);el.onblur=()=>highlight(false);el.onclick=()=>{highlight(true);document.querySelector(`[data-constraint-group="${el.dataset.link}"]`).scrollIntoView({block:'nearest',behavior:'smooth'});};});
    document.querySelectorAll('#view-contract [data-confirm-rule]').forEach(btn=>btn.onclick=()=>{const key=btn.dataset.confirmRule;state.contractDraft.certainty[key]='explicit';state.contract.certainty[key]='explicit';showToast('已确认该约束');renderContractView();});
    document.querySelectorAll('#view-contract [data-step]').forEach(btn=>btn.onclick=()=>{const key=btn.dataset.step;updateContractThreshold(key,state.contractDraft[key]+Number(btn.dataset.delta)*(key==='p1MaxRegressionPct'?.1:1));});
    document.querySelectorAll('#view-contract [data-workers]').forEach(btn=>btn.onclick=()=>{state.contractDraft.maxWorkers=+btn.dataset.workers;document.querySelectorAll('[data-workers]').forEach(el=>{el.classList.toggle('is-active',el===btn);el.setAttribute('aria-pressed',String(el===btn));});contractImpact();});
    $('inlineMaxRuns').oninput=e=>updateContractThreshold('maxRuns',+e.target.value);
    const bindDrag=(el,key,fromPoint)=>{let dragging=false,frame=0,latest=null;const move=e=>{latest=e;if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(latest)updateContractThreshold(key,fromPoint(latest));});};el.onpointerdown=e=>{if(e.button!==0)return;dragging=true;el.setPointerCapture(e.pointerId);move(e);e.preventDefault();};el.onpointermove=e=>{if(dragging)move(e);};el.onpointerup=e=>{if(!dragging)return;dragging=false;if(frame)cancelAnimationFrame(frame);frame=0;latest=null;updateContractThreshold(key,fromPoint(e));};el.onpointercancel=()=>{dragging=false;if(frame)cancelAnimationFrame(frame);frame=0;latest=null;};el.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();updateContractThreshold(key,state.contractDraft[key]+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)*(key==='p1MaxRegressionPct'?.1:1));}};};
    document.querySelectorAll('#view-contract [data-boundary]').forEach(el=>bindDrag(el,el.dataset.boundary,e=>{const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(el.ownerSVGElement.getScreenCTM().inverse()).x;return el.dataset.boundary==='p0TargetLatencyUs'?500-(x-34)/552*500:(x-218)/330*10-2;}));
    const budget=$('fcBudgetTrack');let budgetStart=null;budget.addEventListener('pointerdown',e=>{budgetStart={x:e.clientX,value:state.contractDraft.maxRuns};});bindDrag(budget,'maxRuns',e=>budgetStart.value+(e.clientX-budgetStart.x)/12);
    $('resetContractDraft').onclick=()=>{state.contractDraft=cloneContract(state.contract);renderContractView();};
    $('fcGolden').onclick=()=>{state.activeView='gate';state.gateCandidateId='#11';renderAll();};
    $('applyContractPageBtn').onclick=()=>{const next=state.contract.epochNum+1;state.contract=cloneContract({...state.contractDraft,epochNum:next,version:'v'+next});state.contractDraft=cloneContract(state.contract);state.contractHistory.push({version:state.contract.version,ts:nowTs(),summary:`目标 ≤${state.contract.p0TargetLatencyUs}μs；泛化 ≤${state.contract.p1MaxRegressionPct.toFixed(1)}%；预算 ${state.contract.maxRuns} 轮 / 并发 ${state.contract.maxWorkers} 路。`});state.auditEvents.push({ts:nowTs(),kind:'contract',title:`约束变更 ${state.contract.version} 生效`,detail:'阈值与预算已生效，历史实验按新契约重评。'});showToast(`契约 ${state.contract.version} 已生效 · 历史实验已重新评估`);renderAll();};
  }

  // ---------- VIEW 1: Full-Width Exploration Canvas (3-Card HUD + Visual-Only Stall + Marquee) ----------
  function renderCanvasView() { renderOpenStage(); }


  function svgEl(tag, attrs = {}, parent = null) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, String(v)));
    if (parent) parent.appendChild(e);
    return e;
  }

  function toggleCompareSelection(runId) {
    const run = state.runs.find((r) => r.id === runId);
    if (!run || run.isRunning || !run.buildOk || !run.testsOk) {
      showToast('仅支持选择已通过编译与校验的实验进行对照');
      return;
    }
    const idx = state.selectedCompareIds.indexOf(runId);
    if (idx >= 0) {
      state.selectedCompareIds.splice(idx, 1);
    } else {
      state.selectedCompareIds.push(runId);
    }
    // Keep sorted by experiment seq
    state.selectedCompareIds.sort((a, b) => {
      const ra = state.runs.find((r) => r.id === a);
      const rb = state.runs.find((r) => r.id === b);
      return (ra?.seq ?? 99) - (rb?.seq ?? 99);
    });
    renderCanvasView();
    renderCompareFloatBar();
  }

  function renderCompareFloatBar() {
    const bar = $('compareSelectionBar');
    if (state.activeView !== 'canvas' || state.selectedCompareIds.length < 2) {
      bar.hidden = true;
      return;
    }
    const n = state.selectedCompareIds.length;
    $('compareSelectionText').innerHTML = `已选 ${n} 轮：<span class="mono" style="color:var(--primary);">${state.selectedCompareIds.join(' · ')}</span>`;
    $('compareSelectedGoBtn').textContent = `进入多轮对照 →`;
    bar.hidden = false;
  }

  // Continuous capability scores describe telemetry; gate dots retain contract verdicts.
  // Keep this SVG alive across Inspector renders so interrupted morphs start at the
  // currently drawn points, including rapid click / hover / pointer-leave sequences.
  let inspectorRadarFrame = 0;
  let inspectorRadarValues = null;
  let inspectorRadarPreviewId = null;
  const RADAR_AXES = [
    ['performance','性能'], ['hardware','硬件'], ['precision','精度'],
    ['generalization','泛化'], ['correctness','核均衡'], ['engineering','规范']
  ];
  const radarPoint = (v,i) => [176+Math.sin(i*Math.PI/3)*76*v,107-Math.cos(i*Math.PI/3)*76*v];
  const radarPoints = values => values.map((v,i)=>radarPoint(v,i).map(n=>n.toFixed(2)).join(',')).join(' ');
  function inspectorCapabilityProfile(r) {
    const c=state.contract, ev=D.evaluateRun(r,c);
    const clamp=v=>Math.max(.12,Math.min(1,v));
    const target=c.targetUs ?? D.getTargetLatencyUs(c);
    const maxReg=c.maxRegPct ?? c.p1MaxRegressionPct;
    const vecLimit=c.vecLimitKB, wsLimit=c.maxWorkspaceKB;
    const candidate=r.isRunning || r.evidenceGrade==='candidate';
    const measured=!candidate && r.buildOk && Number.isFinite(r.p0Latency);
    const baseline=D.CASE_CONTRACT.baselineLatencyUs;
    const progress=measured?(baseline-r.p0Latency)/Math.max(1,baseline-target):0;
    // Latency interpolation is anchored to baseline and the live latency target.
    const perf=measured?clamp(.28+.67*Math.sign(progress)*Math.pow(Math.abs(progress),.85)):.12;
    const ringReuse=/Ring.*复用/.test(r.onChipBind || '');
    const hw=candidate?.12:!r.buildOk?.14:clamp(1.15-.64*(r.vecKB/vecLimit)-.10*(r.workspaceKB/wsLimit)+(ringReuse?.20:0));
    // Precision margin is recorded against this scenario's Golden tolerance, not
    // an invented 1e-3 threshold. Preserve the raw maxRelErr in the tooltip.
    const precision=candidate || r.precisionMarginPct==null?.12:ev.dims.precision==='fail'?.14:clamp(.72+.18*r.precisionMarginPct/100);
    const hasGen=!candidate && Number.isFinite(r.p1RegressionPct) && Number.isFinite(r.tailRegressionPct);
    const worst=hasGen?Math.max(r.p1RegressionPct,r.tailRegressionPct):null;
    const best=hasGen?Math.min(r.p1RegressionPct,r.tailRegressionPct):0;
    const gen=!hasGen?.12:clamp(.78-.12*Math.min(1,worst/Math.max(.1,maxReg))-.48*Math.max(0,(worst-maxReg)/Math.max(.1,maxReg*1.75))+.11*Math.max(0,-best));
    const balance=candidate || !Number.isFinite(r.coreSkew)?.12:ev.dims.correctness==='fail'?.15:clamp(1/Math.pow(r.coreSkew,1.1));
    // Build/test/API health plus reproducible shape coverage and measured balance.
    const engineering=candidate?.12:clamp(.50+.10*Number(r.buildOk)+.05*Number(r.testsOk)+.05*Number(r.topologyOk)+.10*clamp(progress)+.10*balance+(hasGen&&worst<=maxReg?.05:0)-(!r.buildOk?.30:0));
    const values=[perf,hw,precision,gen,balance,engineering];
    const statuses=RADAR_AXES.map(([key])=>candidate?'pending':ev.dims[key]==='pass'?'pass':ev.dims[key]==='fail'?'fail':'pending');
    const fmt=v=>v==null?'未采集':v;
    const signed=v=>v==null?'未采集':`${v>0?'+':''}${v}%`;
    const metrics=[
      measured?`${r.p0Latency} μs · 目标 ≤${target} μs · ${(baseline/r.p0Latency).toFixed(2)}× vs #0`:'未获得设备耗时',
      `Vec ${fmt(r.vecKB)}/${vecLimit} KB · WS ${fmt(r.workspaceKB)}/${wsLimit} KB${ringReuse?' · Ring 复用':''}`,
      `Golden 相对误差 ${r.maxRelErr || '未采集'} · 裕度 ${r.precisionMarginPct==null?'未采集':r.precisionMarginPct+'%'} / ≥${c.minPrecisionMarginPct}% · rtol ${c.rtol}`,
      `[1,128] ${signed(r.p1RegressionPct)} · 尾块 ${signed(r.tailRegressionPct)} · 上限 +${maxReg}%`,
      `24 核负载偏斜 ${r.coreSkew==null?'未采集':r.coreSkew+'×'} · 正确性${statuses[4]==='pass'?'通过':statuses[4]==='fail'?'未通过':'待核查'}`,
      `编译${candidate?'待核查':r.buildOk?'通过':'未通过'} · 对拍${candidate?'待核查':!r.buildOk?'未执行':r.testsOk?'通过':'未通过'} · PyPTO 规范${candidate?'待核查':r.topologyOk?'通过':'未通过'} · 多 Shape 覆盖${hasGen?'已记录':'待采集'}`
    ];
    return {values,statuses,metrics,ev,candidate};
  }
  function createInspectorRadar() {
    const el=document.createElement('section');el.id='inspectorRadar';el.className='ins-radar';
    el.setAttribute('aria-label','六维能力轮廓');
    el.innerHTML=`<div class="ins-radar-heading"><strong>六维能力轮廓</strong><span id="inspectorRadarTag" class="mono"></span></div>
      <svg id="inspectorRadarSvg" viewBox="0 0 352 214" role="group" aria-label="连续指标轮廓与六项门禁状态">
        ${[1/3,2/3,1].map(v=>`<polygon class="ins-radar-grid" points="${radarPoints(Array(6).fill(v))}"/>`).join('')}
        ${RADAR_AXES.map((_,i)=>{const p=radarPoint(1,i);return `<line class="ins-radar-spoke" x1="176" y1="107" x2="${p[0]}" y2="${p[1]}"/>`;}).join('')}
        <polygon id="inspectorRadarBaseline" class="ins-radar-baseline"/>
        <polygon id="inspectorRadarCurrent" class="ins-radar-current"/>
        ${RADAR_AXES.map(([,label],i)=>{const p=radarPoint(1.25,i);return `<g data-radar-axis="${i}" tabindex="0" role="img"><circle class="ins-radar-hit" r="12"/><circle class="ins-radar-dot" r="3.5"/><text x="${p[0]}" y="${p[1]+4}" text-anchor="middle">${label}</text></g>`;}).join('')}
      </svg><div class="ins-radar-legend"><span><i class="baseline"></i>#0 基线</span><span id="inspectorRadarCurrentLabel"></span><span id="inspectorRadarPassCount"></span></div>
      <div class="ins-radar-status-key"><span><i class="pass"></i>通过</span><span><i class="fail"></i>未通过</span><span><i class="pending"></i>待核查</span><span>核均衡含正确性</span></div>`;
    return el;
  }
  function updateInspectorRadar(previewId=null) {
    if(!state.inspectorOpen || !$('inspectorRadarCurrent'))return;
    inspectorRadarPreviewId=previewId;
    const r=state.runs.find(r=>r.id===(previewId || state.selectedRunId));if(!r)return;
    const profile=inspectorCapabilityProfile(r), base=state.runs.find(r=>r.id==='#0');
    const preview=Boolean(previewId && previewId!==state.selectedRunId);
    const color=profile.statuses.includes('fail')?'var(--danger)':r.id==='#11'&&!profile.candidate?'var(--success)':'var(--primary)';
    const block=$('inspectorRadar');block.style.setProperty('--radar-current',color);block.dataset.runId=r.id;block.dataset.preview=String(preview);
    $('inspectorRadarTag').textContent=profile.candidate?`${preview?'预览':'当前'} ${r.id} · 待采样`:`${preview?'预览':'当前'} ${r.id}`;
    $('inspectorRadarCurrentLabel').innerHTML=`<i class="current"></i>${escapeHtml(r.id)} ${preview?'预览':'当前'}`;
    $('inspectorRadarPassCount').textContent=`${profile.statuses.filter(s=>s==='pass').length}/6 通过`;
    if(base)$('inspectorRadarBaseline').setAttribute('points',radarPoints(inspectorCapabilityProfile(base).values));
    const axes=[...block.querySelectorAll('[data-radar-axis]')];
    axes.forEach((g,i)=>{
      const status=profile.statuses[i], verdict=status==='pass'?'通过':status==='fail'?'未通过':'待核查';
      g.dataset.status=status;
      g.dataset.tip=`${RADAR_AXES[i][1]} · ${verdict} · ${profile.candidate?'候选尚未采样':profile.metrics[i]} · ${Math.round(profile.values[i]*100)}/100`;
      g.setAttribute('aria-label',g.dataset.tip);
    });
    cancelAnimationFrame(inspectorRadarFrame);
    const from=inspectorRadarValues ? [...inspectorRadarValues] : [...profile.values];
    const start=performance.now(), duration=prefersReducedMotion()?0:200;
    function draw(now) {
      if(!state.inspectorOpen)return;
      const t=duration?Math.min(1,(now-start)/duration):1, ease=1-Math.pow(1-t,3);
      inspectorRadarValues=from.map((v,i)=>v+(profile.values[i]-v)*ease);
      $('inspectorRadarCurrent').setAttribute('points',radarPoints(inspectorRadarValues));
      axes.forEach((g,i)=>{const p=radarPoint(inspectorRadarValues[i],i);g.querySelectorAll('circle').forEach(dot=>{dot.setAttribute('cx',p[0].toFixed(2));dot.setAttribute('cy',p[1].toFixed(2));});});
      if(t<1)inspectorRadarFrame=requestAnimationFrame(draw);
    }
    draw(start);
  }
  function wireInspectorRadarPreview() {
    const node=target=>target instanceof Element?target.closest('#scene .canvas-node[data-run-id]'):null;
    const enter=e=>{const n=node(e.target),prev=node(e.relatedTarget);if(n&&n!==prev)updateInspectorRadar(n.dataset.runId);};
    const leave=e=>{const n=node(e.target),next=node(e.relatedTarget);if(n&&n!==next&&inspectorRadarPreviewId===n.dataset.runId)updateInspectorRadar(next?.dataset.runId || null);};
    document.addEventListener('pointerover',enter);document.addEventListener('pointerout',leave);
    document.addEventListener('focusin',enter);document.addEventListener('focusout',leave);
    window.addEventListener('blur',()=>updateInspectorRadar());
  }

  function renderInspectorPopover() {
    const pop = $('inspectorPanel');
    pop.hidden = !state.inspectorOpen;
    $('inspectorToggle').setAttribute('aria-expanded', String(state.inspectorOpen));
    if (!state.inspectorOpen) { cancelAnimationFrame(inspectorRadarFrame); inspectorRadarPreviewId=null; return; }
    const r = state.runs.find(r=>r.id===state.selectedRunId) || state.runs[0];
    if (!r) return;
    const ev = D.evaluateRun(r,state.contract);
    const lane = state.lanes.find(l=>l.id===r.laneId);
    const value = r.isRunning || r.p0Latency == null ? '未采样' : `${r.p0Latency.toFixed(1)} μs`;
    const src = r.sourceRef || {};
    const retainedRadar = $('inspectorRadar');
    if (retainedRadar) retainedRadar.remove();
    $('inspectorPanelContent').innerHTML = `<div class="fp-head"><div><small class="mono">实验 ${r.id} · 波次 ${r.round ?? 0}</small><h2 class="fp-title">${escapeHtml(r.shortLabel || r.title)}</h2></div><button class="text-action-btn" id="closeInsPopBtn">关闭</button></div>
      <p>${escapeHtml(r.summary || r.title || '')}</p><p class="mono">${r.parentId ? r.parentId+' → '+r.id : '基线'} · ${D.AXIS_META[r.axis]?.name || '基线'}</p><p class="lane-status">路径状态：${lane?.status==='pruned'?'已剪枝 · 停止后续探索，保留历史记录':lane?.status==='paused'?'已暂停':lane?.status==='archived'?'已归档':lane?.status==='converged'?'已收敛':'可继续核查'}</p>
      ${state.pendingRefutation?`<section class="refutation-evidence"><strong>反证 · ${escapeHtml(state.pendingRefutation.sourceTool)}</strong><p>${escapeHtml(state.pendingRefutation.refutedHypothesis)}</p><p>${escapeHtml(state.pendingRefutation.summaryMetrics)}</p><button class="btn" data-action="prune-and-dispatch">剪枝并转向编排</button></section>`:''}
      <div class="ins-reading mono"><strong>${value}</strong><span>${r.isRunning?'待采样候选':r.buildOk?'历史样本记录':'编译拦截'}</span></div>
      <p class="mono">${r.latencyRangeUs ? 'min–max ['+r.latencyRangeUs.join(', ')+'] μs' : '无耗时包络'}<br>Vec ${r.vecKB ?? '—'} / ${state.contract.vecLimitKB} KB · Workspace ${r.workspaceKB ?? '—'} KB</p>
      <div id="inspectorRadarSlot"></div>
      <p class="evidence-note">来源：历史场景记录；原始设备采集与声明 revision 尚未核实。${r.isRunning?'新候选尚无编译或设备结果。':''}</p>
      <details><summary>源码与推导依据</summary><pre>${escapeHtml(r.codeSnippet || '未绑定代码片段')}</pre><p>${escapeHtml(JSON.stringify(src))}</p><p>源码锚点为场景声明，尚未验证该版本的索引映射。</p></details>
      <div class="ins-actions-grid"><button class="btn" id="openCandidateFork">派生分支</button><button class="btn" id="inspectCompare">加入对照</button><button class="btn" id="inspectBudget">调整预算</button>${lane?`<button class="btn" id="inspectPrune"  >${lane.status==='pruned'?'恢复路径':'剪枝路径'}</button>`:''}<button class="btn" id="inspectCode">编辑代码</button><button class="btn" id="inspectHandoff">复制调查上下文</button></div>`;
    $('inspectorRadarSlot').replaceWith(retainedRadar || createInspectorRadar());
    inspectorRadarPreviewId=null;
    updateInspectorRadar();
    $('closeInsPopBtn').onclick=()=>{state.inspectorOpen=false;syncLandscapeSelection();renderInspectorPopover();};
    $('openCandidateFork').onclick=()=>openForkModal(r.id,r.axis);
    $('inspectCompare').onclick=()=>toggleCompareSelection(r.id);
    $('inspectBudget').onclick=()=>navigateToContract();
    if ($('inspectPrune')) $('inspectPrune').onclick=()=>toggleLanePruning(lane);
    $('inspectCode').onclick=()=>openCodeAnchorModal(r);
    $('inspectHandoff').onclick=async()=>{
      const payload={scope:D.CASE_CONTRACT.scope,id:r.id,round:r.round,parentId:r.parentId,contract:state.contract,sourceStatus:'unverified-scenario-record',measurements:r.isRunning?null:{latencyUs:r.p0Latency,rangeUs:r.latencyRangeUs,vecKB:r.vecKB},question:'核对源码映射、原始采集与当前门禁'};
      try { await navigator.clipboard.writeText(JSON.stringify(payload,null,2));showToast('已复制调查上下文'); } catch { openGenericModal('调查上下文', '<pre>'+escapeHtml(JSON.stringify(payload,null,2))+'</pre>', false); }
    };
  }


  // AI_Infra generated snapshot visual-system.js SHA256 dfe3ce4b8fef227778dfde20bb5ceb22ab1a5fbd293cec6a7eaca4791f67eee8.
  // Exact source renderer subset; only neutral optimizer data and generic OP variants are selected.
  const compareGlyphs = (() => {
const tokens=Object.freeze({font:14,gap:24,dataWidth:160,dataHeight:64,opWidth:260,opHeight:48,cell:24,role:{activation:'#B1EF6B',weight:'#BCA0F3',aggregate:'#F2C45F',gradient:'#79D4F2',optimizer:'#B0B0B0'},parallel:{DP:'#8CE580',TP:'#B58AF7',SP:'#80B7F7',CP:'#80E5D3',PP:'#E580CF',EP:'#F7B080'}});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=(x,y,s,size=14,color='#E8E8E8',anchor='start')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" dominant-baseline="middle">${esc(s)}</text>`;
const rect=(x,y,w,h,rx=4,stroke='#888',fill='#202020',extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" stroke="${stroke}" fill="${fill}" ${extra}/>`;
function rankBoard(x,y,w,h,fill='#393939'){
const compact=h<64,inset=compact?9:16,r=compact?3:5;
let body=`<rect class="rank-outline outline" x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${fill}"/>`;
for(const px of [x+inset,x+w-inset])for(const py of [y+inset,y+h-inset])body+=`<circle class="rank-pin" cx="${px}" cy="${py}" r="${r}" fill="#2b2b2b"/>`;
return body;
}
function data(o,x,y,opts={}){
 const expanded=opts.expanded,shape=o.shape||[2,4],rows=shape.length===1?1:shape[0],cols=shape.length===1?shape[0]:shape[1],w=expanded?cols*tokens.cell:tokens.dataWidth,h=expanded?rows*tokens.cell:tokens.dataHeight,color=tokens.role[o.role]||'#B0B0B0';
 let body=expanded?'':rect(x,y,w,h,6,'none','#2d2d2d');
 if(expanded){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){body+=rect(x+c*24+2,y+r*24+2,20,20,1,'none',color,'fill-opacity=".18" data-element="true"');if(o.values)body+=text(x+c*24+12,y+r*24+12,o.values[r*cols+c],11,color,'middle')}body+=text(x,y-14,`${o.label} · [${shape}]`,14)}
 else {
  for(let i=0;i<4;i++)body+=rect(x+8,y+8+i*12,10,10,0,'none',color,`fill-opacity="${[1,.8,.6,.4][i]}"`);
  body+=text(x+27,y+22,o.label,16,'#fff')+text(x+27,y+46,`${shape.join(' × ')}  ${o.dtype||'FP16'}`,12,'#ccc');
 }
 if(opts.parallel&&opts.parallel!=='none'){let pc=tokens.parallel[opts.parallel];body+=`<path data-decoration="distribution" d="M${x},${y+h+8}v6h${w}v-6" stroke="${pc}" fill="none"/>`+text(x+w/2,y+h+30,`${opts.parallel} · ${opts.placement||'分片'}`,12,pc,'middle')}
 return `<g data-object="${esc(o.id)}" data-kind="${o.kind||'value'}" data-role="${esc(o.role||'activation')}" data-representation="${expanded?'expanded':'collapsed'}">${body}</g>`;
}
// Memory grid is a surface texture, not an element or capacity scale.
function memory(id,label,detail,x,y,w=300,h=106,physical=false){
 let b=rect(x,y,w,h,12,'none',physical?'#087CFA':'#2d2d2d');
 const cols=17,rows=5,gap=3,pad=9,cw=(w-pad*2-gap*(cols-1))/cols,ch=(h-pad*2-gap*(rows-1))/rows;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)b+=rect(x+pad+c*(cw+gap),y+pad+r*(ch+gap),cw,ch,1.5,physical?'#B3D7FF':'#aaa','#000','fill-opacity=".10" style="stroke-width:.65;stroke-opacity:.30"');
 b+=text(x+24,y+h*.36,label,Math.min(32,w*.09),'#fff')+text(x+24,y+h*.74,detail,Math.min(18,w*.047),'#eee');
 return `<g data-object="${esc(id)}" data-kind="${physical?'storage':'memref'}">${b}</g>`;
}
function node(kind,id,label,x,y){let w=180,h=64,b='';
 if(kind==='op'||kind==='communication'){w=tokens.opWidth;h=tokens.opHeight;b=rect(x,y,w,h,24,'#858585','#505050',kind==='communication'?'stroke-dasharray="5 4"':'')+`<g font-weight="650">${text(x+w/2,y+24,label,18,'#fff','middle')}</g>`}
 else if(kind==='add'||kind==='multiply'){w=h=48;const cx=x+24,cy=y+24;b=`<circle cx="${cx}" cy="${cy}" r="24" stroke="#ddd" fill="#111" style="stroke-width:1.5"/><path d="${kind==='add'?`M${cx-8} ${cy}H${cx+8} M${cx} ${cy-8}V${cy+8}`:`M${cx-6} ${cy-6}L${cx+6} ${cy+6} M${cx-6} ${cy+6}L${cx+6} ${cy-6}`}" stroke="#eee" fill="none" style="stroke-width:2" stroke-linecap="round"/>`}
 else if(kind==='memref'||kind==='storage'){return memory(id,label,kind==='memref'?'MemRef':'内存分配',x,y,w,h,kind==='storage')}
 else if(kind==='instruction'||kind==='task'){
 w=260;h=60;const green='#9EF04B';
 b=rect(x,y,w,h,0,'none',green)+rect(x+10,y+12,36,36,3,'none','#080b05');
 const icon=kind==='instruction'?'M9 9 L16 17 L9 25 M20 25 H29':'M9 10 H27 M9 18 H20 M9 26 H16 M23 22 L28 26 L23 30';
 b+=`<path data-icon="${kind}" transform="translate(${x+10} ${y+12})" d="${icon}" fill="none" stroke="${green}" style="stroke-width:2.6"/>`;
 b+=`<g font-weight="650">${text(x+62,y+30,label,20,'#080b05')}</g>`;
 }
 else if(kind==='rank'){b=rankBoard(x,y,w,h)+text(x+24,y+27,label,14)}
 else if(kind==='pass'){h=32;b=rect(x,y,w,h,0,'#aaa')+text(x+w/2,y+16,label,14,'#eee','middle')}
 else {const purple=['kernel','task','function','loop'].includes(kind),color=purple?'#9B91FF':'#999';b=rect(x,y,w,h,kind==='task'?8:2,color,'#202020',kind==='loop'?'stroke-dasharray="5 4"':'')+text(x+12,y+17,kind.toUpperCase(),10,color)+text(x+12,y+43,label);if(['kernel','function','rank','storage'].includes(kind))b+=`<path d="M${x},${y+28}h${w}" stroke="${color}"/>`;if(kind==='loop')b+=`<path d="M${x},${y}v${h}" stroke="${color}" stroke-width="3"/>`}
 return `<g data-object="${esc(id)}" data-kind="${kind}">${b}</g>`;
}

return {data,memory,node};
  })();

  // AI_Infra snapshot dfe3ce4: data(collapsed, optimizer), node(op), memory grid.
  // Fixed neutral variants retain geometry; custom dispatch/ring relations are semantic schematics.
  function compareRunColor(r) {
    return r.id==='#11'?'var(--ss-pass)':r.id==='#10'?'var(--ss-anomaly)':r.id==='#3'?'#72a9e8':'var(--ss-text-secondary)';
  }
  function compareRunIdentity(r, baseline=false) {
    return `<span class="cmp-identity" style="--run-color:${compareRunColor(r)}"><i aria-hidden="true"></i><b>${r.id}</b>${baseline?'<small class="cmp-baseline-tag">基准</small>':''}</span>`;
  }
  function compareRunTitle(r) {
    return ({'#0':'基线','#3':'双缓冲预取','#10':'错峰轮转分核','#11':'快路径收敛'})[r.id] || r.shortLabel || r.title || 'Fork 分支';
  }
  // v50: exact 1:1 schematic geometry. viewBox 340×146 + xMidYMid meet keeps every
  // glyph undistorted; CSS width:100% / max-width:360px / height:auto means 1 SVG unit
  // === 1 CSS pixel. Fixed Y bands avoid text-on-grid / line-through-text overlaps:
  // bypass text 14 · bypass line 22 · left boxes 34–70 · pills 42–66 ·
  // down arrow 66–80 · 2×12 core grid 84–102 · return line 118 · caption 135.
  function compareSchematic(r) {
    const n=Number(r.id.slice(1));
    const ink='var(--ss-text)',sec='var(--ss-text-secondary)',mut='var(--ss-text-muted)',green='var(--ss-pass)',red='var(--ss-anomaly)';
    const label=(xx,yy,s,c=sec)=>`<text x="${xx}" y="${yy}" fill="${c}" text-anchor="middle" font-size="10.5">${escapeHtml(s)}</text>`;
    const box=(x,y,w,h,s,c=ink)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="none" stroke="${mut}" stroke-width="1"/>${label(x+w/2,y+h/2+3.6,s,c)}`;
    const pill=(x,y,w,h,s,c=ink)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}" fill="none" stroke="${mut}" stroke-width="1"/>${label(x+w/2,y+h/2+3.6,s,c)}`;
    const wire=(d,c=mut)=>`<path d="${d}" stroke="${c}" stroke-width="1" fill="none"/>`;
    const head=(x,y,c=sec)=>`<path d="M${x-3.5} ${y-3}L${x} ${y}L${x-3.5} ${y+3}" stroke="${c}" stroke-width="1" fill="none"/>`;
    const tensor=(x,y)=>[0,1,2,3].map(i=>`<rect x="${x}" y="${(y+i*3.2).toFixed(1)}" width="5" height="2.4" rx="0.8" fill="${sec}" opacity="${(1-i*.18).toFixed(2)}"/>`).join('');
    const grid=(all)=>Array.from({length:24},(_,i)=>{const col=i%12,row=Math.floor(i/12),x=104+col*17,y=84+row*10,on=all||i<12;return `<rect x="${x}" y="${y}" width="13" height="8" rx="1.5" fill="${on?sec:'none'}" stroke="${mut}" stroke-width="1"${on?'':' stroke-dasharray="2 2"'}/>`;}).join('');
    const fast=n===11||n===12,fail=n===4||n===5,dual=[1,2,3,6,8,9].includes(n),full=n===10||fast;
    let b='';
    if(fast)b+=label(170,14,'t_dim ≤ 4 直通快路径',green)+wire('M44 22H240',green)+head(240,22,green);
    if(dual){
      b+=box(8,34,84,17,'Ping UB')+tensor(13,38.5)+box(8,53,84,17,'Pong UB')+tensor(13,57.5);
      b+=wire('M92 42.5H108V52')+wire('M92 61.5H108V52')+wire('M108 52H202')+head(202,52);
      b+=pill(210,42,122,20,'Vector OP')+wire('M271 62V78')+head(271,78);
      b+=grid(false)+label(170,120,'DMA // Vector 双缓冲');
    }
    else if(fail){
      b+=box(8,46,84,20,'Tile 2×4 FP32')+wire('M92 56H202')+head(202,56)+pill(210,46,122,20,'Vector OP');
      b+=label(170,118,n===4?'#4 Acc FP16 溢出':'#5 UB 234KB > 192KB OOM',red);
    }
    else{
      b+=box(8,46,84,20,'Tile 2×4 FP32')+wire('M92 56H202')+head(202,56)+pill(210,46,122,20,full?'Vector OP':'DMA')+wire('M271 66V78')+head(271,78)+grid(full);
      if(n===10)b+=label(170,120,'◆ 小 Shape 同步屏障',red);
      else if(fast)b+=wire('M104 118H304',green)+label(170,135,'Ring 槽位复用',green);
      else b+=label(170,120,'12 核活跃 · 单流大块');
    }
    return `<svg class="cmp-schematic" viewBox="0 0 340 146" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${r.id} ${escapeHtml(compareRunTitle(r))} · 结构改动微图">${b}</svg>`;
  }

  function renderDiffView() {
    const container=$('view-diff'), c=state.contract;
    const available=[...state.runs.filter(r=>!r.isRunning)];
    if(!available.some(r=>r.id==='#12'))available.push({id:'#12',shortLabel:'Fork 自适应 Tile',isRunning:true,vecKB:null,workspaceKB:null,coreSkew:null});
    let ids=[...new Set(state.diffRunIds)].filter(id=>available.some(r=>r.id===id)).slice(0,4);
    for(const r of available)if(ids.length<2&&!ids.includes(r.id))ids.push(r.id);
    state.diffRunIds=ids;
    const cols=ids.map(id=>available.find(r=>r.id===id));
    if(!ids.includes(state.diffBaseline))state.diffBaseline=ids[0];
    const base=cols.find(r=>r.id===state.diffBaseline), target=D.getTargetLatencyUs(c), reg=c.p1MaxRegressionPct;
    const ev=r=>r.isRunning?{dims:Object.fromEntries(D.GATE_KEYS.map(k=>[k,'pending'])),risks:['候选尚待采集']}:D.evaluateRun(r,c);
    const same=fn=>new Set(cols.map(r=>JSON.stringify(fn(r)))).size===1;
    const fade=fn=>same(fn)?' cmp-identical':' cmp-different';
    const value=v=>Number.isFinite(v)?v:'—';
    // v50: 1 SVG unit === 1 CSS pixel. Width is measured from the live container;
    // height is intrinsic so the browser never rescales fonts or hairlines.
    const svg=(w,h,b,label)=>`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${label}">${b}</svg>`;
    const text=(x,y,s,cl='',anchor='start')=>`<text x="${x}" y="${y}" fill="var(--ss-text-secondary)" class="${cl}" text-anchor="${anchor}">${escapeHtml(s)}</text>`;
    const line=(x,y,x2,y2,cl='')=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="var(--ss-text-muted)" stroke-width="1" class="${cl}"/>`;
    const compact=window.innerWidth<=1350, single=window.innerWidth<1200;
    const innerWidth=container.clientWidth, gap=compact?14:22;
    const latencyWidth=single?innerWidth:(innerWidth-gap)*(compact?1/2.1:1.04/2.04);
    const shapeWidth=single?innerWidth:innerWidth-gap-latencyWidth-(compact?14:22);
    // v50: 7px precision bars, 1px min-max whiskers, single-line baseline label.
    const rowH=26,topY=22,plotH=cols.length*rowH;
    const x=v=>78+Math.min(520,Math.max(0,v))/520*(latencyWidth-256);
    const latency=contractHatch('cmpTargetHatch')+`<rect x="78" y="${topY}" width="${Math.max(0,x(target)-78)}" height="${plotH}" fill="url(#cmpTargetHatch)"/>`+[0,220,520].map(v=>line(x(v),topY,x(v),topY+plotH,'cmp-grid')+text(x(v),topY-6,v+' μs','','middle')).join('')+line(x(target),topY,x(target),topY+plotH,'cmp-threshold')+cols.map((r,i)=>{
      const y=topY+14+i*rowH,range=r.latencyRangeUs,delta=r.p0Latency&&base.p0Latency?((r.p0Latency/base.p0Latency-1)*100).toFixed(1):null;
      return `<g class="${fade(r=>r.p0Latency)}" data-tip="${r.id} · min–max ${range?range.join('–')+' μs':'尚无样本'} · 基准 ${base.id}"><circle cx="6" cy="${y}" r="3" fill="${compareRunColor(r)}"/>${text(16,y+4,r.id+(r.id===base.id?' 基准':''),'cmp-run-label')}${r.p0Latency?`<rect x="78" y="${y-3.5}" width="${Math.max(0,x(r.p0Latency)-78)}" height="7" rx="1" class="${ev(r).overall==='pass'?'cmp-good-fill':'cmp-neutral-fill'}"/>`+(range?line(x(range[0]),y,x(range[1]),y,'cmp-envelope cmp-stem')+line(x(range[0]),y-5,x(range[0]),y+5,'cmp-stem')+line(x(range[1]),y-5,x(range[1]),y+5,'cmp-stem'):''):''}${text(latencyWidth-150,y+4,value(r.p0Latency)+' μs')}${text(latencyWidth-8,y+4,delta===null?'待采集':r.id===base.id?'基准':(delta>0?'+':'')+delta+'%','','end')}</g>`;
    }).join('');
    const shapes=[['[32,4096] 主场景',r=>r.p0Latency&&base.p0Latency?(r.p0Latency/base.p0Latency-1)*100:null],['[1,128] 小 Shape',r=>r.p1RegressionPct],['+64 尾块',r=>r.tailRegressionPct],['[16,2048]',r=>r.p0MidLatency&&base.p0MidLatency?(r.p0MidLatency/base.p0MidLatency-1)*100:null]];
    // Wide negative side supports actual baseline-relative main/mid latency deltas.
    const gx=v=>170+(Math.max(-8,Math.min(8,v))+8)/16*(shapeWidth-270), gh=cols.length*17+22;
    const gen=contractHatch('cmpGenHatch')+`<rect x="170" y="25" width="${gx(reg)-170}" height="${gh*4}" fill="url(#cmpGenHatch)"/>`+[-8,-4,0,reg,8].map(v=>line(gx(v),25,gx(v),gh*4+25,v===reg?'cmp-reg-limit':v===0?'cmp-zero':'cmp-grid')+text(gx(v),14,(v>0?'+':'')+v+'%','','middle')).join('')+shapes.map(([label,fn],si)=>`<g class="${fade(fn)}">${text(2,36+si*gh,label)}${cols.map((r,i)=>{const v=fn(r),y=44+si*gh+i*18,bad=(si===1||si===2)&&v>reg;return `<g data-tip="${r.id} · ${label} · ${v==null?'待采集':v.toFixed(1)+'%'} · ${si===0||si===3?'相对 '+base.id:'相对固定 Shape 基线'}">${text(147,y+3,r.id,'cmp-shape-run','end')}${v==null?'':line(gx(0),y,gx(v),y,(bad?'cmp-bad-stroke':'')+' cmp-stem')+(bad?`<path d="M${gx(v)} ${y-4}l4 4-4 4-4-4Z" class="cmp-bad-fill"/>`:`<circle cx="${gx(v)}" cy="${y}" r="3.5" class="cmp-good-fill"/>`)+text(shapeWidth-6,y+3,(bad?'◆ ':v< -8?'← ':'')+(v>0?'+':'')+v.toFixed(1)+'%',bad?'cmp-bad':'','end')}</g>`;}).join('')}</g>`).join('');
    const params=r=>[r.id==='#11'?'t_dim≤4':Number(r.id.slice(1))>=10?'spmd(24)':'12 核活跃',r.id==='#2'||r.id==='#11'?'Ring 复用':r.id==='#4'?'Acc FP16':'Acc FP32','WS '+value(r.workspaceKB)+'KB'];
    const memory=(r,key,label,limit)=>{const n=r[key],bad=n>limit,near=n>=limit*.9;return `<div class="cmp-memory${fade(r=>r[key])}" data-tip="${r.id} · ${label} ${value(n)} / ${limit} KB · 较 ${base.id} ${n==null||base[key]==null?'待采集':(n-base[key]>0?'+':'')+(n-base[key])+'KB'}"><span>${label} <small>(${limit} KB)</small></span><div class="cmp-capacity"><i style="width:${n==null?0:Math.min(100,n/(limit*1.25)*100)}%;background:${bad?'var(--ss-anomaly)':near?'var(--ss-warning)':'var(--ss-text-secondary)'}"></i><b style="left:80%"></b></div><strong class="${bad?'cmp-bad':''}">${value(n)}KB${bad?' !':''}</strong></div>`;};
    container.innerHTML=`<div class="cmp-workspace ${state.diffOnly!==false?'cmp-diff-only':''}" style="--compare-count:${cols.length}">
      <div class="cmp-controls"><span class="cmp-controls-label">对比轮次</span>${cols.map(r=>`<span class="cmp-chip ${r.id===base.id?'is-baseline':''}" style="--run-color:${compareRunColor(r)}"><button class="cmp-chip-id" data-baseline="${r.id}" aria-pressed="${r.id===base.id}" data-tip="${r.id===base.id?'当前对比基准':'点击设为对比基准'}"><i aria-hidden="true"></i><b>${r.id}</b></button>${r.id===base.id?'<small class="cmp-chip-base">基准</small>':''}${cols.length>2?`<button class="cmp-chip-x" data-remove="${r.id}" data-tip="移除 ${r.id}" aria-label="移除 ${r.id}">×</button>`:''}</span>`).join('')}<span class="cmp-controls-sep" aria-hidden="true"></span><details class="cmp-picker"><summary>+ 添加</summary><div>${available.map(r=>`<button data-add="${r.id}" ${ids.includes(r.id)||cols.length>=4?'disabled':''}>${r.id} · ${escapeHtml(r.shortLabel||r.title||'候选')}</button>`).join('')}</div></details><button class="cmp-text-ctl" data-preset="#0,#3,#10,#11" data-tip="关键里程碑 (#0·#3·#10·#11)">里程碑</button><button class="cmp-text-ctl" data-preset="#10,#11" data-tip="终局取舍 (#10 vs #11)">#10 vs #11</button><label class="cmp-toggle"><input id="compareDiffOnly" type="checkbox" ${state.diffOnly!==false?'checked':''}/>仅高亮差异项</label></div>
      <section class="cmp-band" data-band="outcome"><header><h3>胜负与取舍</h3><span>目标 ≤${target} μs · 泛化 ≤+${reg.toFixed(1)}% · ${c.version}</span></header><div class="cmp-outcome"><div><div class="cmp-chart-label">端到端延迟 <span>— min–max 包络 · Δ vs ${base.id}</span></div>${svg(latencyWidth,topY+plotH+6,latency,'延迟与样本包络')}<div class="cmp-gate-head"><span>六项门禁</span>${D.GATE_LABELS.map((l,i)=>`<small class="${fade(r=>ev(r).dims[D.GATE_KEYS[i]])}">${i+1}. ${l}</small>`).join('')}<span>判定</span></div>${cols.map(r=>`<div class="cmp-gates">${compareRunIdentity(r,r.id===base.id)}${D.GATE_KEYS.map((k,i)=>{const s=ev(r).dims[k];return `<button class="cmp-dot ${s}${fade(r=>ev(r).dims[k])}" aria-label="${r.id} ${D.GATE_LABELS[i]} ${s}" data-tip="${r.id} · ${i+1}. ${D.GATE_LABELS[i]} · ${s} · ${escapeHtml(({hardware:'Vec '+value(r.vecKB)+' / '+c.vecLimitKB+'KB',correctness:'编译 '+(r.buildOk?'通过':'未通过')+' · 测试 '+(r.testsOk?'通过':'未通过'),precision:'精度裕度 '+value(r.precisionMarginPct)+'% / ≥'+c.minPrecisionMarginPct+'%',generalization:'小 Shape '+value(r.p1RegressionPct)+'% · 尾块 '+value(r.tailRegressionPct)+'% / ≤'+reg+'%',performance:'延迟 '+value(r.p0Latency)+' / '+target+'μs · WS '+value(r.workspaceKB)+' / '+c.maxWorkspaceKB+'KB',engineering:'拓扑与规范 '+(r.topologyOk?'通过':'待核查')})[k])}">${s==='fail'?'×':s==='pending'?'·':''}</button>`;}).join('')}<span class="${ev(r).overall==='pass'?'cmp-good':r.p1RegressionPct>reg?'cmp-bad':''}">${r.p1RegressionPct>reg?'◆ 泛化 +'+r.p1RegressionPct+'%':ev(r).overall==='pass'?'✓ 6/6 采纳':r.isRunning?'待采集':ev(r).badge}</span></div>`).join('')}</div><div><div class="cmp-chart-label">多 Shape 退化 <span>零轴对照 · ◆ 越界 · ← 轴外</span></div>${svg(shapeWidth,gh*4+22,gen,'多 Shape 零轴泛化对照')}</div></div></section>
      <section class="cmp-band" data-band="hardware"><header><h3>瓶颈转移与硬件水位</h3><span>24 核负载 · Vec / Workspace</span></header><div class="cmp-columns">${cols.map(r=>{const skew=r.coreSkew,flat=skew<1.5,loads=Array.from({length:24},(_,i)=>flat?78+(i*7%9)-4:i<12?90+(i*3%7):Math.round(93/(skew||2.46))+(i%3)-1);return `<article><div class="cmp-run-head"><strong>${compareRunIdentity(r)}<span class="cmp-strategy">${escapeHtml(compareRunTitle(r))}</span></strong><span class="${flat?'cmp-good':'cmp-warn'}${fade(r=>r.coreSkew)}">${skew?skew.toFixed(2)+'× '+(flat?'均衡':'偏斜'):'待采集'}</span></div><div class="cmp-core${fade(r=>r.coreSkew)}" data-tip="${r.id} · Core 0..23 归一化轮廓（依极差推导）· min ${Math.min(...loads)}% / max ${Math.max(...loads)}% · 极差 ${value(skew)}× · ${flat?'24':'12'} AIC / ${flat?'48':'24'} AIV 活跃映射">${svg(220,38,r.isRunning?text(110,24,'等待设备采集','','middle'):loads.map((v,i)=>`<rect x="${50+i*5}" y="${34-v*.32}" width="3" height="${v*.32}" rx="1" class="${flat?'cmp-good-fill':'cmp-neutral-fill'}"/>`).join(''),'24 核负载轮廓')}<small>Core 0 — 11 — 23</small></div>${memory(r,'vecKB','Vec',c.vecLimitKB)}${memory(r,'workspaceKB','Workspace',c.maxWorkspaceKB)}</article>`;}).join('')}</div><details class="cmp-drawer"><summary>原始 Counter 明细 ▾</summary><p class="evidence-note">场景记录 · 原始字段单位待核验；未采集项保留为空</p><div class="cmp-columns">${cols.map(r=>`<div><strong>${r.id}</strong>${[['MTE2 Stall','mte2'],['MTE3','mte3'],['AIV Time','aiv_time'],['Core Skew','core_skew'],['Vec Conflict','vec_resc_cflt'],['ICache Miss','icache_miss'],['Vector Util',null],['Cube Util',null],['L2 Hit Rate',null],['Scalar Wait',null],['Sync Barrier',null]].map(([l,k])=>`<div class="cmp-counter${fade(r=>r.counters?.[k])}"><span>${l}</span><span>${value(r.counters?.[k])}</span></div>`).join('')}</div>`).join('')}</div></details></section>
      <section class="cmp-band" data-band="structure"><header><h3>结构改动微图</h3><span>Tensor → OP → Core · 中性几何</span></header><div class="cmp-columns">${cols.map(r=>`<article><div class="cmp-run-head"><strong>${compareRunIdentity(r)}<span class="cmp-strategy">${escapeHtml(compareRunTitle(r))}</span></strong></div><div class="${fade(r=>params(r).slice(0,2))}">${compareSchematic(r)}</div><div class="cmp-params">${params(r).map((p,i)=>`<span class="${fade(r=>params(r)[i])}">${escapeHtml(p)}</span>`).join('')}</div><div class="cmp-tools"><button data-compare-tool="perf-lane" data-run="${r.id}">Perf Lane ↗</button><button data-compare-tool="compute-explorer" data-run="${r.id}">Compute Explorer ↗</button></div></article>`).join('')}</div><details class="cmp-drawer"><summary>查看源码 Diff ▾</summary><p class="evidence-note">固定版本结构变更 · ${base.id} → ${cols.filter(r=>r.id!==base.id).map(r=>r.id).join(' / ')}</p>${cols.filter(r=>r.id!==base.id).map(r=>`<h4>${r.id} · ${escapeHtml(r.shortLabel||r.title||'候选')}</h4><pre class="cmp-source">${escapeHtml('- '+(base.codeSnippet||base.summary||'无绑定源码')+'\n+ '+(r.codeSnippet||r.summary||'尚未绑定源码'))}</pre>`).join('')}<details><summary>完整 PyPTO 变更依据</summary>${D.CODE_DIFF_HUNKS.map(h=>`<h4>${escapeHtml(h.title)}</h4><pre class="cmp-source">${h.lines.map(l=>escapeHtml((l.type==='add'?'+ ':l.type==='del'?'- ':'  ')+l.text)).join('\n')}</pre>`).join('')}</details></details></section>
      <p class="evidence-note">data.js 场景记录 · 负载轮廓依核组极差推导；原始逐核采集与源码映射待核验。</p></div>`;
    // v50: verify each structural schematic keeps the exact 340/132 aspect ratio.
    requestAnimationFrame(()=>container.querySelectorAll('.cmp-schematic').forEach(s=>{
      const box=s.getBoundingClientRect();
      if(box.height)s.dataset.aspectDelta=Math.abs(box.width/box.height-340/132).toFixed(3);
    }));
    container.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{state.diffRunIds=b.dataset.preset.split(',');state.diffBaseline=state.diffRunIds[0];renderDiffView();});
    container.querySelectorAll('[data-baseline]').forEach(b=>b.onclick=()=>{state.diffBaseline=b.dataset.baseline;renderDiffView();});
    container.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{state.diffRunIds=ids.filter(id=>id!==b.dataset.remove);renderDiffView();});
    container.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{state.diffRunIds.push(b.dataset.add);renderDiffView();});
    $('compareDiffOnly').onchange=e=>{state.diffOnly=e.target.checked;container.querySelector('.cmp-workspace').classList.toggle('cmp-diff-only',state.diffOnly);};
    container.querySelectorAll('[data-compare-tool]').forEach(b=>b.onclick=()=>{state.selectedRunId=b.dataset.run;openSingleToolModal(b.dataset.compareTool,available.find(r=>r.id===b.dataset.run));$('toolHypothesisText').textContent=b.dataset.run+' · '+$('toolHypothesisText').textContent;$('toolModalIframe').dataset.run=b.dataset.run;});
  }

  // ---------- VIEW 3: Acceptance Gate (Scenario A #11 vs Scenario D #10) ----------
  // v47 release console. Metrics stay in the original contract/data vocabulary.
  const GATE_AXES = {
    gen: {label:'延迟 × 泛化退化',title:'小 Shape 退化 (%)',min:-4,max:8,ticks:[-4,-2,0,2,4,6,8],value:r=>r.p1RegressionPct,format:v=>(v>0?'+':'')+v.toFixed(1)+'%'},
    mem: {label:'延迟 × Vec 内存',title:'片上 Vec 占用 (KB)',min:80,max:260,ticks:[80,112,152,192,224,260],value:r=>r.vecKB,format:v=>v+' KB'},
    acc: {label:'延迟 × 精度误差',title:'Golden 误差 · 对数轴',min:-5,max:-1,ticks:[1e-5,1e-4,1e-3,1e-2,1e-1],value:r=>parseFloat(r.maxRelErr),format:v=>v.toExponential(2)},
  };
  let gateMorphFrame=0;
  function gateTarget() {return state.contract.targetUs ?? D.getTargetLatencyUs(state.contract);}
  function gateRegression() {return state.contract.maxRegPct ?? state.contract.p1MaxRegressionPct;}
  function gateHardFail(r) {
    const ev=D.evaluateRun(r,state.contract);
    return !r.buildOk||!r.testsOk||['hardware','correctness','precision','engineering'].some(k=>ev.dims[k]==='fail');
  }
  function gateCoverage(r) {
    const target=gateTarget(),reg=gateRegression(),v=(n,suffix='')=>Number.isFinite(n)?n.toFixed(1)+suffix:'未采集';
    const pct=n=>(n>0?'+':'')+v(n,'%');
    const hardware=!r.buildOk||r.vecKB>state.contract.vecLimitKB;
    const accuracy=!r.testsOk||r.precisionMarginPct<state.contract.minPrecisionMarginPct;
    return D.COVERAGE_SHAPES.map((s,i)=>{
      let status='PASS',metric='',ratio=.88;
      if(!r.buildOk){status='WARN';metric='编译阻断 · 未执行';ratio=.18;}
      switch(i){
        case 0: metric=Number.isFinite(r.p0Latency)?v(r.p0Latency,'μs')+(r.p0Latency>target?' · 未达 '+target+'μs':' · 目标内'):'未计时 · Vec OOM';if(!r.buildOk||!r.testsOk)status='FAIL';else if(r.p0Latency>target)status='WARN';ratio=Number.isFinite(r.p0Latency)?Math.min(1,target/r.p0Latency):1;break;
        case 1: if(r.buildOk){metric='Vec '+r.vecKB+' / '+state.contract.vecLimitKB+'KB';if(hardware)status='FAIL';ratio=r.vecKB/state.contract.vecLimitKB;}break;
        case 2: if(r.buildOk){metric=pct(r.p1RegressionPct)+' · ≤+'+reg.toFixed(1)+'%';if(r.p1RegressionPct>reg)status='FAIL';ratio=Math.min(1,Math.abs(r.p1RegressionPct)/Math.max(reg,1));}break;
        case 3: if(r.buildOk){metric=pct(r.tailRegressionPct)+' · ≤+'+reg.toFixed(1)+'%';if(r.tailRegressionPct>reg)status='FAIL';ratio=Math.min(1,Math.abs(r.tailRegressionPct)/Math.max(reg,1));}break;
        case 4: metric='Vec '+r.vecKB+' / '+state.contract.vecLimitKB+'KB';if(hardware)status='FAIL';else if(r.buildOk)metric+=' · 历史覆盖';ratio=Math.min(1,r.vecKB/state.contract.vecLimitKB);break;
        case 5: if(r.buildOk){metric=r.testsOk?'Fixture · 历史 PASS':'Golden 对拍失败';if(!r.testsOk)status='FAIL';}break;
        case 6: if(r.buildOk)metric='8 seeds · 历史覆盖';break;
        case 7: if(r.buildOk){metric='误差 '+r.maxRelErr.split(' ')[0]+' · 裕度 '+r.precisionMarginPct+'%';if(accuracy)status='FAIL';ratio=Math.min(1,parseFloat(r.maxRelErr)/(1/128));}break;
      }
      return {...s,status,metric,ratio};
    });
  }
  function gateVerdict(r) {
    const ev=D.evaluateRun(r,state.contract),hard=gateHardFail(r),coverage=gateCoverage(r);
    const pass=ev.overall==='pass'&&coverage.every(s=>s.status==='PASS');
    const blocked=hard||ev.dims.generalization==='fail'||ev.dims.performance==='fail';
    return {pass,coverage,tone:pass?'pass':blocked?'fail':'warn',
      text:pass?'✓ 可放行 · 约束帕累托唯一前沿解':hard?'✕ 硬约束违规 · 禁止放行':ev.dims.generalization==='fail'?'✕ 红线阻断 · 泛化越界，不可直接放行':ev.dims.performance==='fail'?'✕ 资源契约越界 · 不可放行':'! 未达性能目标 · 仅作保守基线',
      reason:pass?'全部 6 项契约满足，可记录本轮采纳决定。':ev.risks.join('；')||'未达当前主场景性能目标。'};
  }
  function gateRationale(r) {
    const fastest=state.runs.find(x=>x.id==='#10');
    if(r.id==='#11'&&fastest)return `较无约束最快解 #10 仅慢 +${((r.p0Latency/fastest.p0Latency-1)*100).toFixed(1)}% (+${(r.p0Latency-fastest.p0Latency).toFixed(1)}μs)，换回小 Shape ${(r.p1RegressionPct-fastest.p1RegressionPct).toFixed(1)}pp 稳健收益与 ${fastest.vecKB-r.vecKB}KB Vec 裕度。`;
    if(!r.buildOk)return `Vec ${r.vecKB}KB 超出 ${state.contract.vecLimitKB}KB 物理上限，编译中止；尚无设备计时和压力采样。`;
    if(gateHardFail(r))return r.failReason||`精度裕度 ${r.precisionMarginPct}% 低于契约 ≥${state.contract.minPrecisionMarginPct}%，不可用性能收益抵消。`;
    return `主场景 ${r.p0Latency.toFixed(1)}μs；小 Shape ${r.p1RegressionPct>0?'+':''}${r.p1RegressionPct.toFixed(1)}%，尾块 ${r.tailRegressionPct>0?'+':''}${r.tailRegressionPct.toFixed(1)}%；Vec ${r.vecKB}KB。`;
  }
  function renderGateVerdict() {
    const r=state.runs.find(r=>r.id===state.gateCandidateId),v=gateVerdict(r);
    const picks=['#11','#10','#3'];if(!picks.includes(r.id))picks.push(r.id);
    const signed=state.gateSignoffs?.[r.id]===JSON.stringify(state.contract);
    $('gateVerdict').innerHTML=`<header class="release-head"><h3>签核结论</h3><span class="mono">${r.id} · ${state.contract.version}</span></header><div class="release-picks">${picks.filter(id=>state.runs.some(x=>x.id===id)).map(id=>`<button data-gate-cand="${id}" aria-pressed="${id===r.id}">${id} ${id==='#11'?'推荐':id==='#10'?'越界':id==='#3'?'保守':'已选'}</button>`).join('')}</div><div class="release-run-hero ${v.tone}"><div><i aria-hidden="true"></i><strong>${r.id}</strong><b>${escapeHtml(r.id==='#3'?'K=128 双缓冲预取':compareRunTitle(r))}</b></div><p class="release-hero-metric mono">${r.p0Latency==null?'未计时':r.p0Latency.toFixed(1)+' μs'} · ${v.coverage.filter(s=>s.status==='PASS').length}/8${v.coverage.some(s=>s.status==='FAIL')?' · '+v.coverage.filter(s=>s.status==='FAIL').length+' 项越界':' PASS'}</p></div><div class="release-verdict ${v.tone}">${v.text}</div><p class="release-rationale">${gateRationale(r)}</p><dl class="release-fingerprint"><div><dt>目标硬件</dt><dd>Ascend 910B2 · 24 AIC / 48 AIV</dd></div><div><dt>复现指纹</dt><dd>${state.contract.fingerprint} · 契约 ${state.contract.version}</dd></div><div><dt>压力通过</dt><dd class="${v.tone}">${v.coverage.filter(s=>s.status==='PASS').length} / 8 场景 PASS${v.coverage.some(s=>s.status==='FAIL')?' · '+v.coverage.filter(s=>s.status==='FAIL').length+' 项越界':''}</dd></div><div><dt>数据状态</dt><dd>历史采样记录 · 原始采集待真机复核</dd></div></dl><div class="release-actions"><button id="gateSignoff" class="release-primary" ${!v.pass||signed?'disabled':''}>${signed?'已签核放行 ✓':'确认采纳放行'}</button><button id="generatePrReportBtn">生成验收报告</button></div><p class="release-reason ${v.tone}">${signed?'采纳决定已写入版本流水 · '+state.contract.version:v.reason}</p><button id="gateDeepCompare" class="release-deep">去多轮对照深挖 ↗</button>`;
    $('gateCoverageCount').textContent=`${r.id} · ${v.coverage.filter(s=>s.status==='PASS').length}/8 PASS`;
    $('gateBoundaryMatrix').innerHTML=v.coverage.map((s,i)=>`<article class="boundary-cell ${s.status.toLowerCase()}" data-scenario="${i}"><div><strong class="mono">${s.shape}</strong><span class="boundary-status">${s.status}</span></div><small>${s.bucket}</small><p class="mono">${s.metric}</p><div class="boundary-track"><i style="width:${Math.max(.12,s.ratio)*100}%"></i></div></article>`).join('');
    const suffix=r.id.slice(1);
    $('gateArtifacts').innerHTML=`<strong>交付产物清单</strong>${[`decode_sparse_attn_csa_r${suffix}.pto`,`kernel_910b2_r${suffix}.o`,`bench_v3_r${suffix}.json`,`golden_verify_r${suffix}.log`].map((name,i)=>`<span class="mono" data-tip="${r.id} · ${['固定版本源码锚点','Ascend 910B2 编译对象','当前契约压力覆盖摘要','Golden 对拍与误差记录'][i]} · ${!r.buildOk&&i?'编译阻断，产物待生成':'历史产物索引，原始文件待复核'}">${name}</span>`).join('')}`;
    document.querySelectorAll('#gateVerdict [data-gate-cand]').forEach(b=>b.onclick=()=>selectGateRun(b.dataset.gateCand));
    $('gateSignoff').onclick=()=>{if(!gateVerdict(r).pass)return;state.gateSignoffs=state.gateSignoffs||{};state.gateSignoffs[r.id]=JSON.stringify(state.contract);state.auditEvents.push({ts:nowTs(),kind:'human',title:`签核放行 ${r.id} · ${state.contract.version}`,detail:`${gateRationale(r)} 历史记录采纳；原始采集待真机复核。`});renderGateVerdict();showToast(`${r.id} 采纳决定已写入版本流水`);};
    $('generatePrReportBtn').onclick=()=>openGateReport(r);
    $('gateDeepCompare').onclick=()=>{state.diffRunIds=r.id==='#11'?['#10','#11']:[r.id,'#11'];state.activeView='diff';renderAll();};
  }
  function openGateReport(r) {
    const v=gateVerdict(r),content=[`# 验收报告 · ${r.id} · ${state.contract.version}`,v.text,gateRationale(r),'',`硬件：Ascend 910B2 · 24 AIC / 48 AIV`,`复现指纹：${state.contract.fingerprint}`,`Golden 红线：rtol=1/128；最大相对误差：${r.maxRelErr}`,'数据状态：历史采样记录 · 原始采集待真机复核','',...v.coverage.map(s=>`${s.status.padEnd(4)}  ${s.shape} · ${s.metric}`),'',`签核：${state.gateSignoffs?.[r.id]===JSON.stringify(state.contract)?'已采纳放行':'尚未签核'}`].join('\n');
    openGenericModal(`验收报告 · ${r.id}`,`<pre class="code-editor-area" style="margin:0;white-space:pre-wrap;min-height:240px">${escapeHtml(content)}</pre>`,true,content);
  }
  function selectGateRun(id) {
    state.gateCandidateId=id;state.selectedGateRunId=id;state.selectedRunId=id;
    renderGateVerdict();syncGateSelection();renderShell();
  }
  function syncGateSelection() {
    document.querySelectorAll('#gatePareto [data-gate-run]').forEach(g=>g.setAttribute('aria-pressed',String(g.dataset.gateRun===state.gateCandidateId)));
  }
  function renderGateView() {
    if(!state.runs.some(r=>r.id===state.gateCandidateId&&!r.isRunning))state.gateCandidateId=state.runs.find(r=>!r.isRunning)?.id;
    if(!state.gateCandidateId)return;
    state.selectedGateRunId=state.gateCandidateId;
    state.gateAxis=state.gateAxis||'gen';
    $('view-gate').innerHTML=`<div class="release-console"><div class="release-top"><section class="pareto-stage"><header class="pareto-head"><h3>帕累托前沿 · 设计空间选优</h3><span class="mono">${state.runs.filter(r=>!r.isRunning&&r.evidenceGrade!=='candidate').length} RUNS · MIN / MIN</span></header><div class="pareto-legend"><span>┄┄ 无约束前沿</span><span class="pass">▨ 契约可行达标区</span><span>○ 被支配解</span><span class="fail">× 硬约束违例</span></div><div class="pareto-switch" role="group" aria-label="切换目标轴">${Object.entries(GATE_AXES).map(([key,a])=>`<button data-gate-axis="${key}" aria-pressed="${key===state.gateAxis}">${a.label}</button>`).join('')}</div><svg id="gatePareto" role="group" aria-label="多目标设计空间帕累托前沿"></svg><p id="gateAxisNote" class="pareto-note"></p></section><aside id="gateVerdict" aria-live="polite"></aside></div><section class="boundary-section"><header><h3>极端边界与压力覆盖矩阵</h3><span id="gateCoverageCount" class="mono"></span></header><div id="gateBoundaryMatrix"></div></section><footer id="gateArtifacts"></footer></div>`;
    renderGateVerdict();renderGatePlot(false);
    document.querySelectorAll('[data-gate-axis]').forEach(b=>b.onclick=()=>{if(b.dataset.gateAxis===state.gateAxis)return;state.gateAxis=b.dataset.gateAxis;document.querySelectorAll('[data-gate-axis]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderGatePlot(true);});
  }
  function renderGatePlot(animate) {
    cancelAnimationFrame(gateMorphFrame);
    const svg=$('gatePareto'),axis=GATE_AXES[state.gateAxis],mode=state.gateAxis;
    // v50: measure the live stage so 1 SVG unit === 1 CSS pixel at every viewport.
    const parent=svg.parentElement,pc=getComputedStyle(parent);
    const avail=parent.clientWidth-parseFloat(pc.paddingLeft||0)-parseFloat(pc.paddingRight||0);
    const W=Math.max(620,Math.round(avail||760));
    const H=window.innerHeight>=1000?310:window.innerHeight>=900?270:250;
    svg.setAttribute('width',W);svg.setAttribute('height',H);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const runs=state.runs.filter(r=>!r.isRunning&&r.evidenceGrade!=='candidate');
    const left=62,right=W-26,top=36,bottom=H-48;
    const x=v=>left+(Math.max(160,Math.min(520,v))-160)/360*(right-left);
    const y=v=>bottom-((mode==='acc'?Math.log10(v):v)-axis.min)/(axis.max-axis.min)*(bottom-top);
    const wall=mode==='gen'?gateRegression():mode==='mem'?state.contract.vecLimitKB:1/128;
    const clampY=v=>Math.max(top,Math.min(bottom,y(v)));
    const points=runs.map(r=>{const val=axis.value(r),measured=Number.isFinite(val)&&Number.isFinite(r.p0Latency);return {r,val,measured,x:measured?x(r.p0Latency):right-10,y:Number.isFinite(val)?clampY(val):top+17};});
    const valid=points.filter(p=>p.measured&&!gateHardFail(p.r));
    const dominates=(a,b)=>a.r.p0Latency<=b.r.p0Latency&&a.val<=b.val&&(a.r.p0Latency<b.r.p0Latency||a.val<b.val);
    const frontier=valid.filter(p=>!valid.some(q=>dominates(q,p))).sort((a,b)=>a.x-b.x);
    const frontierIds=new Set(frontier.map(p=>p.r.id));
    const oldFrontier=svg.querySelector('#gateFrontier')?.getAttribute('d');
    const old={};svg.querySelectorAll('[data-gate-run]').forEach(g=>{const c=g.querySelector('.pareto-dot');old[g.dataset.gateRun]={x:+c.getAttribute('cx'),y:+c.getAttribute('cy')};});
    const txt=(xx,yy,s,cls='',anchor='start')=>`<text x="${xx}" y="${yy}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
    const line=(x1,y1,x2,y2,cls)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
    const wallY=clampY(wall),targetX=x(gateTarget());
    svg.innerHTML=contractHatch('gateTargetZoneHatch')+`<rect class="pareto-feasible" x="${left}" y="${wallY}" width="${Math.max(0,targetX-left)}" height="${bottom-wallY}" fill="url(#gateTargetZoneHatch)"/>`+
      axis.ticks.map(v=>line(left,clampY(v),right,clampY(v),'pareto-grid')+txt(left-10,clampY(v)+4,mode==='acc'?v.toExponential(0):mode==='gen'?(v>0?'+':'')+v+'%':v,'pareto-axis','end')).join('')+
      [160,220,300,400,520].map(v=>line(x(v),bottom,x(v),bottom+5,'pareto-axis-line')+txt(x(v),bottom+17,v,'pareto-axis','middle')).join('')+
      line(left,top,left,bottom,'pareto-axis-line')+line(left,bottom,right,bottom,'pareto-axis-line')+line(targetX,top,targetX,bottom,'pareto-target')+line(left,wallY,right,wallY,'pareto-wall')+
      txt(left,15,axis.title,'pareto-axis-title')+txt(right,bottom+36,'主场景延迟 (μs) · 越左越优','pareto-axis-title','end')+txt(targetX+7,top-7,'目标 '+gateTarget()+'μs','pass')+txt(right,wallY-7,mode==='acc'?'Golden 红线 1/128 ≈ 7.8e−3':mode==='mem'?'Vec 上限 '+wall+'KB':'泛化红线 +'+wall.toFixed(1)+'%','fail','end')+
      `<path id="gateFrontier" class="pareto-frontier"/><path id="gateDropLines" class="pareto-droplines" hidden/>`+
      points.map(p=>{const hard=gateHardFail(p.r),col=hard?'fail':p.r.id==='#11'?'pass':p.r.id==='#10'?'fail':p.r.id==='#3'||p.r.id==='#9'?'warn':'muted';return `<g data-gate-run="${p.r.id}" class="pareto-point ${col}" role="button" tabindex="0" aria-label="选择 ${p.r.id} 为签核候选" aria-pressed="${p.r.id===state.gateCandidateId}"><circle class="pareto-hit" r="${p.r.id==='#11'||p.r.id==='#10'?12:hard?8:4}"/><circle class="pareto-reticle" r="13"/><circle class="pareto-dot" r="${p.r.id==='#11'?3.25:2.5}" ${hard?'opacity="0"':''}/>${hard?'<path class="pareto-cross"/>':''}<g class="pareto-label"><text class="pareto-run-label"></text></g></g>`;}).join('');
    // Label rectangles are allocated once per axis, avoiding every marker and prior label.
    const labelRects=[],labelPositions={};
    const ordered=[...points].sort((a,b)=>['#11','#10','#3','#9','#5','#0'].indexOf(a.r.id)<0?1:['#11','#10','#3','#9','#5','#0'].indexOf(b.r.id)<0?-1:['#11','#10','#3','#9','#5','#0'].indexOf(a.r.id)-['#11','#10','#3','#9','#5','#0'].indexOf(b.r.id));
    const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
    ordered.forEach(p=>{
      const long=p.r.id==='#11'||p.r.id==='#10',label=p.r.id==='#11'?'#11 ✓ 约束膝点 · 推荐':p.r.id==='#10'?'#10 ◆ 无约束前沿 · 越界':p.r.id==='#5'?'#5 Vec OOM · 未计时':p.r.id==='#3'||p.r.id==='#9'?p.r.id+' 保守基线':p.r.id;
      const w=long?170:p.r.id==='#5'?145:p.r.id==='#3'||p.r.id==='#9'?95:24,h=18;
      const offsets=[[14,14],[14,-23],[-w-14,14],[-w-14,-23],[14,35],[-w-14,35],[14,-45],[-w-14,-45],[35,58],[-w-20,58]];
      const candidates=offsets.map(([dx,dy])=>({x:Math.max(left+3,Math.min(right-w,p.x+dx)),y:Math.max(top+5,Math.min(bottom-h-3,p.y+dy)),w,h}));
      for(let yy=top+14;yy<bottom-h;yy+=22)for(let xx=left+10;xx<right-w;xx+=45)candidates.push({x:xx,y:yy,w,h});
      const rect=candidates.find(a=>!labelRects.some(b=>intersects(a,b))&&!points.some(q=>intersects(a,{x:q.x-10,y:q.y-10,w:20,h:20})))||candidates[0];
      labelRects.push(rect);labelPositions[p.r.id]={x:rect.x,y:rect.y+13};
      const g=[...svg.querySelectorAll('[data-gate-run]')].find(g=>g.dataset.gateRun===p.r.id),t=g.querySelector('text');t.textContent=label;t.setAttribute('x',rect.x);t.setAttribute('y',rect.y+13);
      const dominator=valid.find(q=>q.r.id==='#11'&&dominates(q,p))||valid.find(q=>dominates(q,p));
      const status=gateHardFail(p.r)?'硬约束失败':p.r.id==='#11'&&gateVerdict(p.r).pass?'约束帕累托膝点':frontierIds.has(p.r.id)?'无约束前沿'+(gateVerdict(p.r).pass?'':' · 契约越界'):dominator?'被 '+dominator.r.id+' 严格支配':'保守基线';
      const tip=`${p.r.id} · ${Number.isFinite(p.r.p0Latency)?p.r.p0Latency.toFixed(1)+'μs':'延迟未采集'} × ${Number.isFinite(p.val)?axis.format(p.val):'未采集'}\n${axis.title} · ${status}\nVec ${p.r.vecKB}KB · Golden ${p.r.maxRelErr}\n点击载入签核结论与 8 项压力覆盖`;
      g.dataset.tip=tip;
      const enter=()=>{svg.querySelectorAll('.is-dominator').forEach(el=>el.classList.remove('is-dominator'));if(dominator)svg.querySelector(`[data-gate-run="${dominator.r.id}"]`)?.classList.add('is-dominator');const c=g.querySelector('.pareto-dot'),xx=c.getAttribute('cx'),yy=c.getAttribute('cy'),drop=$('gateDropLines');drop.hidden=false;drop.removeAttribute('hidden');drop.setAttribute('d',`M${left},${yy}H${xx}V${bottom}`);};
      const leave=()=>{svg.querySelectorAll('.is-dominator').forEach(el=>el.classList.remove('is-dominator'));$('gateDropLines').setAttribute('hidden','');};
      g.onpointerenter=enter;g.onpointerleave=leave;g.onfocus=enter;g.onblur=leave;g.onclick=e=>selectGateRun(closestGatePoint(e)?.dataset.gateRun||p.r.id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectGateRun(p.r.id);}};
    });
    // Coincident error values can put runs just a few pixels apart. Resolve painted
    // marker hits by nearest data coordinate; text labels retain their own identity.
    function closestGatePoint(e) {
      const label=e.target.closest('.pareto-label');if(label)return label.closest('[data-gate-run]');
      const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      return [...svg.querySelectorAll('[data-gate-run]')].sort((a,b)=>{
        const distance=g=>{const c=g.querySelector('.pareto-dot');return Math.hypot(point.x-Number(c.getAttribute('cx')),point.y-Number(c.getAttribute('cy')));};
        return distance(a)-distance(b);
      })[0];
    }
    svg.onpointermove=e=>{
      if(!e.target.closest('[data-gate-run]'))return;
      const near=closestGatePoint(e);near.onpointerenter();
      const tip=$('demoHoverTip');tip.textContent=near.dataset.tip;tip.hidden=false;
      tip.style.left=Math.max(8,Math.min(e.clientX+14,innerWidth-330))+'px';
      tip.style.top=Math.max(8,Math.min(e.clientY+18,innerHeight-125))+'px';
    };
    const pathFor=(positions)=>frontier.map((p,i)=>`${i?'L':'M'}${positions[p.r.id].x},${positions[p.r.id].y}`).join(' ');
    // Resample the two polylines so a frontier with a different number of knees
    // morphs continuously too, rather than adding whole segments on the first frame.
    const samplePath=d=>{
      const numbers=(d||'').match(/[-+]?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number)||[];
      const vertices=[];for(let i=0;i<numbers.length;i+=2)vertices.push({x:numbers[i],y:numbers[i+1]});
      if(!vertices.length)return [];
      const lengths=[0];for(let i=1;i<vertices.length;i++)lengths.push(lengths[i-1]+Math.hypot(vertices[i].x-vertices[i-1].x,vertices[i].y-vertices[i-1].y));
      return Array.from({length:32},(_,i)=>{const distance=lengths[lengths.length-1]*i/31;let j=1;while(j<lengths.length-1&&lengths[j]<distance)j++;if(vertices.length===1)return vertices[0];const t=(distance-lengths[j-1])/(lengths[j]-lengths[j-1]||1),a=vertices[j-1],b=vertices[j];return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};});
    };
    const targetCoords=Object.fromEntries(points.map(p=>[p.r.id,p])),targetPath=pathFor(targetCoords),fromPath=samplePath(oldFrontier),toPath=samplePath(targetPath);
    const start=performance.now(),duration=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?220:0;
    const draw=now=>{if(!svg.isConnected)return;const t=duration?Math.min(1,(now-start)/duration):1,ease=1-Math.pow(1-t,3),coords={};
      points.forEach(p=>{const a=old[p.r.id]||p,xx=a.x+(p.x-a.x)*ease,yy=a.y+(p.y-a.y)*ease;coords[p.r.id]={x:xx,y:yy};const g=svg.querySelector(`[data-gate-run="${p.r.id}"]`);g.querySelectorAll('circle').forEach(c=>{c.setAttribute('cx',xx);c.setAttribute('cy',yy);});const cross=g.querySelector('.pareto-cross');if(cross)cross.setAttribute('d',`M${xx-5},${yy-5}l10,10m-10,0l10,-10`);const label=labelPositions[p.r.id],text=g.querySelector('text');text.setAttribute('x',label.x+(xx-p.x));text.setAttribute('y',label.y+(yy-p.y));});
      const frontierPath=duration&&t<1&&fromPath.length&&toPath.length?toPath.map((p,i)=>{const a=fromPath[i];return `${i?'L':'M'}${a.x+(p.x-a.x)*ease},${a.y+(p.y-a.y)*ease}`;}).join(' '):targetPath;
      $('gateFrontier').setAttribute('d',frontierPath);if(t<1)gateMorphFrame=requestAnimationFrame(draw);
    };draw(start);
    $('gateAxisNote').textContent=mode==='acc'?'真实 maxRelErr · FP16 Golden rtol=1/128 · × 不参与有效前沿；未计时解置于右侧轨道。':'左下更优 · 前沿仅纳入通过硬约束且有实测坐标的解；#5 未计时，置于右侧轨道。';
  }

  // ---------- Floating Bottom Agent Composer Dock ----------
  function renderComposerDock() {
    $('composerPopover').hidden = false;
    $('composerHistory').hidden = !state.threadOpen;
    $('composerHeaderToggle').setAttribute('aria-expanded',String(state.threadOpen));
    $('composerPopScope').textContent = `${state.selectedRunId} · ${state.contract.version}`;
    $('composerThreadBody').innerHTML = state.threadMessages.map(m=>`<p class="thread-msg"><b>${m.role==='user'?'你':'调优记录'}</b> ${escapeHtml(m.text)}</p>`).join('');
    $('composerChips').innerHTML = state.attachedChips.map(ch=>`<span class="agent-context-chip">${escapeHtml(ch.label)}<button type="button" data-remove-context="${escapeHtml(ch.id)}" aria-label="移除上下文">×</button></span>`).join('');
    updateComposerSendVisual();
  }


  function updateComposerSendVisual() { $('composerSubmitBtn').disabled = !$('composerInput').value.trim(); }


  function addComposerChip(chip) {
    if (!state.attachedChips.some((c) => c.id === chip.id)) {
      state.attachedChips.push(chip);
      renderComposerDock();
    }
  }

  function handleComposerSubmit(rawText) {
    const text=rawText.trim();if(!text)return;
    state.threadMessages.push({role:'user',ts:nowTs(),text});
    if(text.includes('剪枝')) executePruneLane('lane-incore','指令止损');
    else if(/预算|约束/.test(text))navigateToContract();
    else {
      const requested=text.match(/#\d+/)?.[0]||state.selectedRunId;
      const axis=/Ring|内存/i.test(text)?'memory':/编排|派发/.test(text)?'dispatch':'incore';
      spawnQuickHypothesisRun(requested,axis,text);
      state.threadMessages.push({role:'agent',ts:nowTs(),text:'已记录分支假设。等待外部编译与设备采样，尚无性能或验收结论。'});
    }
    state.threadOpen=true;renderAll();
  }


  function executePruneLane(laneId, reason) {
    const lane = state.lanes.find((l) => l.id === laneId);
    if (!lane || lane.status === 'pruned') return;
    lane.statusBeforePrune = lane.status;
    lane.status = 'pruned';
    lane.pruneReason = reason;
    state.reflexionRules.unshift({ id: `rx-${Date.now().toString().slice(-3)}`, source: `剪枝 ${lane.name}`, rule: `停止「${lane.name}」（${reason}），释放并发槽位。` });
    state.auditEvents.push({ ts: nowTs(), kind: 'human', title: `◆ 剪枝「${lane.name}」`, detail: `原因：${reason}。` });
    showToast(`已剪枝「${lane.name}」，释放 1 路并发槽位`);
    renderAll();
  }

  function toggleLanePruning(lane) {
    if(lane.status!=='pruned'){executePruneLane(lane.id,'人工核查后止损');return;}
    lane.status=lane.statusBeforePrune||'active';
    state.auditEvents.push({ts:nowTs(),kind:'human',title:`恢复「${lane.name}」`,detail:'恢复后续探索，保留历史剪枝记录。'});
    showToast(`已恢复「${lane.name}」`);renderAll();
  }

  function ensureDispatchLaneRunning() {
    let lane = state.lanes.find((l) => l.id === 'lane-dispatch');
    if (!lane) {
      lane = { ...D.BASE_LANES.find((l) => l.id === 'lane-dispatch'), status: 'running', budgetMode: 'boost' };
      state.lanes.push(lane);
    } else {
      lane.status = 'running';
      lane.budgetMode = 'boost';
    }
    if (!state.humanAnchors.some((a) => a.id === 'ha-refute')) {
      state.humanAnchors.push({ id: 'ha-refute', x: 5.98, laneId: 'lane-dispatch', nearRunId: '#10', shortLabel: '反证转编排', detail: '剪枝停滞路径并转向编排与分核派发。', ts: nowTs() });
    }
    if (!state.runs.some(r=>r.id==='#10')) {
      state.runs.push({...D.BASE_RUNS.find(r=>r.id==='#10'),isRunning:false});
      state.act=Math.max(3,state.act);
      showToast('已载入 #10 历史回放记录，当前未触发设备执行');
    }
  }


  function spawnQuickHypothesisRun(sourceRunId, axis, hyp) {
    if (state.runs.length >= state.contract.maxRuns) {showToast('实验预算已用尽，请先调整预算');return;}
    const src=state.runs.find(r=>r.id===sourceRunId)||getIncumbentBestRun()||state.runs[0];
    const seq=state.nextSeq++, id=`#${seq}`, laneId=({incore:'lane-fork',memory:'lane-memory',dispatch:'lane-dispatch',host:'lane-host'})[axis]||`lane-custom-${seq}`;
    const existingLane=state.lanes.find(l=>l.id===laneId);
    if(existingLane)existingLane.status='running';
    else state.lanes.push({id:laneId,name:D.BASE_LANES.find(l=>l.id===laneId)?.name||`${D.AXIS_META[axis]?.name || '定向'} Fork`,axis,status:'running',hypothesis:hyp});
    state.runs.push({id,seq,round:Math.max(...state.runs.map(r=>r.round??0))+1,parentId:src.id,laneId,axis,shortLabel:hyp,title:hyp,summary:`从 ${src.id} 派生，等待编译与设备采样。`,isRunning:true,isCustom:true,evidenceGrade:'candidate',p0Latency:null,latencyRangeUs:null,vecKB:null,workspaceKB:null,buildOk:true,testsOk:true,x:src.x+1});
    state.selectedRunId=id;state.bullseyeFocusId=id;state.activeView='canvas';state.inspectorOpen=true;
    state.auditEvents.push({ts:nowTs(),kind:'human',title:`派生 ${id}`,detail:'待验证候选；尚未连接设备执行。'});
    showToast(`已从 ${src.id} 派生 ${id}，等待采样`);renderAll();
  }


  function openAuditDrawer() {
    $('auditDrawerVerPill').textContent = state.contract.version;
    $('auditDrawerBody').innerHTML = `
      <div class="drawer-section">
        <div class="drawer-section-title">
          <span>约束版本记录</span>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-xs" type="button" id="exportAuditJsonBtn">导出 JSON</button>
            <button class="btn btn-xs" type="button" id="exportAuditMdBtn">导出 Markdown</button>
          </div>
        </div>
        <table class="data-table">
          <thead><tr><th>版本</th><th>时间</th><th>变更说明</th></tr></thead>
          <tbody>${state.contractHistory.map((c) => `<tr><td class="mono"><strong>${c.version}</strong></td><td class="mono">${c.ts}</td><td>${c.summary}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="drawer-section">
        <div class="drawer-section-title"><span>决策与手动介入时间线</span><span class="mono">${state.auditEvents.length}</span></div>
        <div>${[...state.auditEvents].reverse().map((ev) => `<div class="timeline-row"><span class="mono" style="color:var(--foreground-muted);">${ev.ts}</span><span class="tl-dot is-${ev.kind}"></span><div><strong>${ev.title}</strong><div style="color:var(--foreground-secondary);font-size:11.5px;margin-top:2px;">${ev.detail}</div></div></div>`).join('')}</div>
      </div>
      <div class="drawer-section">
        <div class="drawer-section-title"><span>已沉淀经验禁区</span><span class="mono">${state.reflexionRules.length}</span></div>
        ${state.reflexionRules.map((rx) => `<div style="padding:7px 0;border-bottom:1px solid var(--border-subtle);font-size:11.5px;"><span class="pill pill-human" style="margin-bottom:4px;">${rx.source}</span><div>${rx.rule}</div></div>`).join('')}
      </div>
    `;
    $('auditDrawerBackdrop').hidden = false;

    $('exportAuditJsonBtn').onclick = () => {
      const payload = JSON.stringify({ operator: 'decode_sparse_attn_csa', contract: state.contract, history: state.contractHistory, events: state.auditEvents }, null, 2);
      openGenericModal('决策记录 JSON', `<pre class="code-editor-area" style="margin:0;white-space:pre-wrap;">${escapeHtml(payload)}</pre>`, true, payload);
    };
    $('exportAuditMdBtn').onclick = () => {
      const md = `# PyPTO 调优记录 · decode_sparse_attn_csa\n- 当前约束：${state.contract.version}\n` + state.contractHistory.map((c) => `- **${c.version}** (${c.ts}): ${c.summary}`).join('\n');
      openGenericModal('决策复盘 Markdown', `<pre class="code-editor-area" style="margin:0;white-space:pre-wrap;">${escapeHtml(md)}</pre>`, true, md);
    };
  }

  function openForkModal(sourceRunId, defaultAxis) {
    const src = state.runs.find((r) => r.id === sourceRunId) || getIncumbentBestRun() || state.runs[0];
    $('forkSourceBadge').textContent = `${src.id} (${src.p0Latency ? src.p0Latency.toFixed(1) + 'μs' : '基线'})`;
    const initAxis = defaultAxis || (src.id === '#10' ? 'incore' : 'dispatch');

    $('forkModalBody').innerHTML = `
      <div class="form-field">
        <label for="forkAxisSelect">目标 PyPTO 优化方向</label>
        <div id="forkAxisSelect" class="fork-axis-options" role="group" aria-label="调优方向" data-value="${initAxis}">${['dispatch','incore','memory','host'].map(axis=>`<button class="btn ${axis===initAxis?'btn-primary':''}" type="button" data-fork-axis="${axis}">${D.AXIS_META[axis].name}</button>`).join('')}</div>
      </div>
      <div class="form-field" style="margin-bottom:0;">
        <label for="forkHypothesisInput">探索方向说明</label>
        <input id="forkHypothesisInput" type="text" value="${initAxis === 'dispatch' ? '错峰轮转分核映射，消除 24 核组双峰碰撞' : '保留错峰分核，为 t_dim<=4 增加直通快路径并压缩 Workspace'}" />
      </div>
    `;
    $('forkModalBackdrop').hidden = false;
    $('forkAxisSelect').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('forkAxisSelect').dataset.value=b.dataset.forkAxis;$('forkAxisSelect').querySelectorAll('button').forEach(t=>t.classList.toggle('btn-primary',t===b));});

    $('confirmForkBtn').onclick = () => {
      const axis = $('forkAxisSelect').dataset.value;
      const hyp = $('forkHypothesisInput').value.trim() || '定向优化尝试';
      $('forkModalBackdrop').hidden = true;
      spawnQuickHypothesisRun(src.id, axis, hyp);
      showToast(`已从 ${src.id} 派生候选，等待编译与采样`);
    };
  }

  function closeToolModal() {
    $('toolModalBackdrop').hidden = true;
    const iframe = $('toolModalIframe');
    if (iframe) {iframe.hidden=true;iframe.src = 'about:blank';}
  }

  function openSingleToolModal(toolKey, scopeRun = null) {
    const urls = {
      'perf-lane': '../../PyPTO-Compute-Explorer-UI/perf-lane-slz/result.html',
      'compute-explorer': '../../PyPTO-Compute-Explorer-UI/csa.html',
    };
    const key = ['compute-explorer','source-view'].includes(toolKey) ? toolKey : 'perf-lane';
    const iframe = $('toolModalIframe');

    function setTool(k) {
      document.querySelectorAll('#toolModalSwitch .cap-tab').forEach((b) => b.classList.toggle('is-active', b.dataset.tool === k));
      const source=k==='source-view',run=scopeRun||state.runs.find(r=>r.id===state.selectedRunId)||state.runs[0];
      $('sourceEvidencePane').hidden=!source;
      if(source){$('sourceEvidencePane').innerHTML=`<h3>${escapeHtml(run.id)} · 固定版本源码锚点</h3><pre>${escapeHtml(run.codeSnippet||'尚未绑定源码')}</pre><p>${escapeHtml(JSON.stringify(run.sourceRef||{}))}</p>`;}
      iframe.hidden=source;
      iframe.src=source?'about:blank':urls[k];
      iframe.dataset.tool=k;
      $('refuteWithEvidenceBtn').hidden=source;
      $('toolHypothesisText').textContent = source ? '固定版本源码与推导依据' : k === 'perf-lane'
        ? 'InCore 双缓冲未掩盖搬运（连续多轮集中在 InCore）'
        : 'Compute Explorer · Graph / Assignment / Pipeline 诊断视角';
    }

    $('toolModalBackdrop').hidden = false;
    setTool(key);
    document.querySelectorAll('#toolModalSwitch .cap-tab').forEach((b) => { b.onclick = () => setTool(b.dataset.tool); });

    $('refuteWithEvidenceBtn').onclick = () => {
      closeToolModal();
      state.pendingRefutation = {
        sourceTool: iframe.dataset.tool==='compute-explorer'?'Compute Explorer':'Perf Lane',
        refutedHypothesis: 'InCore 双缓冲未掩盖搬运',
        summaryMetrics: 'CG 0~11: 382μs vs CG 12~23: 153μs（核组极差 2.50×）',
      };
      state.activeView = 'canvas';
      state.selectedLaneId = null;
      state.inspectorOpen = true;
      showToast('已带双峰实测返回画布，可在右侧浮层一键转向编排');
      renderAll();
    };
  }

  function openCodeAnchorModal(run) {
    $('codeAnchorNodeBadge').textContent=run.id;
    $('codeEditorTextarea').value=run.codeSnippet||'';
    $('codeModalBackdrop').hidden=false;
    $('saveCodeAnchorBtn').onclick=()=>{
      const text=$('codeEditorTextarea').value, note=$('codeAnchorNote').value.trim()||'代码调整';
      $('codeModalBackdrop').hidden=true;spawnQuickHypothesisRun(run.id,run.axis||'incore',note);
      const created=state.runs.find(r=>r.id===state.selectedRunId);if(created?.isCustom)created.codeSnippet=text;
    };
  }


  function openPrReportModal(cand) {
    const speedup = (482.0 / cand.p0Latency).toFixed(2);
    const md = [
      `## [PyPTO Agent] decode_sparse_attn_csa — ${cand.id} (${speedup}× · ${state.contract.version} 全通过)`,
      `- 硬件：${state.contract.chip} (${state.contract.topology}) · 指纹 \`${state.contract.fingerprint}\``,
      `- 主场景 \`[32,4096]\`: 482.0μs → **${cand.p0Latency.toFixed(1)}μs** (${speedup}×)`,
      `- 小 Shape \`[1,128]\`: 3.25μs → **${cand.p1Latency.toFixed(2)}μs** (${cand.p1RegressionPct.toFixed(1)}% ✓)`,
      ``,
      `### 核心改动`,
      `1. **编排与派发**：\`qk_pv\` 24 核组错峰轮转映射，核组极差 \`2.50× → ${cand.coreSkew.toFixed(2)}×\`。`,
      `2. **InCore 调优**：\`t_dim <= 4\` 直通快路径消除小 Shape 同步开销。`,
      `3. **内存与 Ring**：复用 \`scope-depth ring\` 压缩 Workspace 至 \`+${cand.workspaceKB}KB\`，保持 \`Acc\` FP32 累加裕度 \`${cand.precisionMarginPct}%\`。`,
    ].join('\n');
    openGenericModal(`PR 与验收摘要 · ${cand.id}`, `<pre class="code-editor-area" style="margin:0;white-space:pre-wrap;min-height:240px;">${escapeHtml(md)}</pre>`, true, md);
  }

  function openWaiverModal(cand) {
    $('genericModalTitle').textContent = `知情豁免 · ${cand.id}`;
    $('genericModalBody').innerHTML = `
      <div class="impact-preview-box" style="margin-bottom:10px;border-left-color:var(--danger);">
        ${cand.id} 存在 [1,128] +${cand.p1RegressionPct.toFixed(1)}% 退化与精度裕度 ${cand.precisionMarginPct}% 风险，豁免理由将写入决策记录。
      </div>
      <div class="form-field" style="margin-bottom:0;">
        <label for="waiverReasonInput">豁免理由</label>
        <textarea id="waiverReasonInput" rows="3">仅部署于大批量离线集群（B≥16），不覆盖 [1,128] 单请求场景。</textarea>
      </div>
    `;
    $('genericModalFoot').innerHTML = `<button class="btn btn-sm" type="button" id="cancelWaiverBtn">取消</button><button class="btn btn-sm btn-danger-outline" type="button" id="confirmWaiverBtn">确认豁免</button>`;
    $('genericModalBackdrop').hidden = false;
    $('cancelWaiverBtn').onclick = () => { $('genericModalBackdrop').hidden = true; };
    $('confirmWaiverBtn').onclick = () => {
      const reason = $('waiverReasonInput').value.trim();
      if (!reason) return;
      state.auditEvents.push({ ts: nowTs(), kind: 'human', title: `◆ 知情豁免 (${cand.id})`, detail: reason });
      $('genericModalBackdrop').hidden = true;
      showToast(`已记录 ${cand.id} 知情豁免理由`);
      renderAll();
    };
  }

  function openGenericModal(title, bodyHtml, copyable, rawText) {
    $('genericModalTitle').textContent = title;
    $('genericModalBody').innerHTML = bodyHtml;
    $('genericModalFoot').innerHTML = `${copyable ? `<button class="btn btn-sm btn-primary" type="button" id="copyGenericBtn">复制</button>` : ''}<button class="btn btn-sm" type="button" id="okGenericBtn">关闭</button>`;
    $('genericModalBackdrop').hidden = false;
    $('okGenericBtn').onclick = () => { $('genericModalBackdrop').hidden = true; };
    if (copyable) {
      $('copyGenericBtn').onclick = () => {
        if (navigator.clipboard && rawText) navigator.clipboard.writeText(rawText).catch(() => {});
        showToast('已复制');
      };
    }
  }

  // ---------- Unified Action Dispatcher ----------
  function handleAction(action) {
    switch (action) {
      case 'inspect-stall': state.selectedRunId='#9';state.inspectorOpen=true;renderInspectorPopover();break;
      case 'inspect-run-10': state.selectedRunId='#10';state.inspectorOpen=true;renderInspectorPopover();break;
      case 'start-act1': loadActSnapshot(1); showToast('已启动 3 路并行探索'); renderAll(); break;
      case 'prune-and-dispatch': executePruneLane('lane-incore', '连续集中在 InCore 无新收益'); ensureDispatchLaneRunning(); renderAll(); break;
      case 'dispatch-assign': openForkModal('#3', 'dispatch'); break;
      case 'focus-rollbacks': state.activeExceptionId = 'exc-rollback'; renderCanvasView(); break;
      case 'open-perf-lane': openSingleToolModal('perf-lane'); break;
      case 'open-compute-explorer': openSingleToolModal('compute-explorer'); break;
      case 'goto-contract': navigateToContract('generalization'); break;
      case 'open-fork-10': openForkModal(state.runs.some((r) => r.id === '#10') ? '#10' : '#3', 'incore'); break;
      case 'open-fork-11': openForkModal('#11', 'incore'); break;
      case 'view-risk-radar': state.gateCandidateId = '#10'; state.activeView = 'gate'; state.inspectorOpen = false; renderAll(); break;
      case 'goto-diff': state.activeView = 'diff'; state.inspectorOpen = false; renderAll(); break;
      case 'goto-gate-best': state.gateCandidateId = '#11'; state.activeView = 'gate'; state.inspectorOpen = false; renderAll(); break;
      default: break;
    }
  }

  // ---------- Live Playback ----------
  function togglePlayback() {
    if (state.isPlaying) { stopPlayback(); return; }
    state.isPlaying = true;
    let cur = state.act >= 4 ? 0 : state.act;
    loadActSnapshot(cur, { defaultView: 'canvas' });
    renderAll();
    showToast('开始演进回放：Act 0 → Act 4');
    state.playbackTimer = setInterval(() => {
      cur += 1;
      if (cur > 4) { stopPlayback(); showToast('演进完成：#11 已通过 v2 全部 6 项门禁'); return; }
      loadActSnapshot(cur, { defaultView: 'canvas' });
      renderAll();
    }, 2200);
  }

  function stopPlayback() {
    state.isPlaying = false;
    if (state.playbackTimer) { clearInterval(state.playbackTimer); state.playbackTimer = null; }
    renderShell();
  }

  // ---------- Master Render ----------
  function renderAll() {
    renderShell();
    if (state.activeView === 'contract') renderContractView();
    else if (state.activeView === 'canvas') renderCanvasView();
    else if (state.activeView === 'diff') renderDiffView();
    else if (state.activeView === 'gate') renderGateView();
    if (state.activeView !== 'canvas' && state.activeView !== 'contract' && state.activeView !== 'diff') $('view-'+state.activeView).insertAdjacentHTML('afterbegin','<p class="evidence-note">记录来源 data.js · 原始设备采集、硬件与源码声明待核验</p>');
    renderInspectorPopover();
  }

  function nowTs() {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ---------- Global Static Wiring ----------
  // Open stage: one shared object model, one camera per scheme, no layout docks.
  let stagePositions = {}, stageSize={w:0,h:0}, activeMetric='latency';
  const C={normal:'var(--primary)',adopted:'var(--ss-pass)',regress:'var(--ss-anomaly)',muted:'var(--ss-text-muted)',text:'var(--ss-text)',line:'var(--ss-boundary)'};
  // Bold editorial round scale: R0 28 → R7 68 → fork 72 (proportionally down-scaled on small stages).
  const WAVE_RADII=[28,33,38,43,48,54,61,68,72];
  const LANDSCAPE_DOT_R = 5.5;

  // ---------- 演进地形 editorial gradient system (theme-aware SVG defs, zero CSS transforms) ----------
  const LS_PALETTES={
    dark:{
      blue:{hi:'#60A5FA',mid:'#3B82F6',lo:'#1D4ED8',warm:'#93C5FD'},
      green:{hi:'#5EEAD4',mid:'#10B981',lo:'#047857',warm:'#A7F3D0'},
      red:{hi:'#FB7185',mid:'#EF4444',lo:'#B91C1C',warm:'#FF857A'},
      pending:{hi:'#64748B',mid:'#475569',lo:'#334155',warm:'#94A3B8'},
      stall:{hi:'rgba(251,191,36,0.20)',lo:'rgba(245,158,11,0.08)'}
    },
    light:{
      blue:{hi:'#7FB0F5',mid:'#2365CA',lo:'#173E8C',warm:'#A9CCFA'},
      green:{hi:'#5EEAD4',mid:'#0F9D68',lo:'#046C4A',warm:'#A7F3D0'},
      red:{hi:'#FB7185',mid:'#D93025',lo:'#991B1B',warm:'#FF9A8B'},
      pending:{hi:'#94A3B8',mid:'#64748B',lo:'#3F4B5B',warm:'#CBD5E1'},
      stall:{hi:'rgba(245,158,11,0.22)',lo:'rgba(251,191,36,0.09)'}
    }
  };
  function mixHexColor(a,b,t){
    const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
    const [r1,g1,b1]=rgb(a),[r2,g2,b2]=rgb(b);
    const hx=(x,y)=>Math.round(x+(y-x)*t).toString(16).padStart(2,'0');
    return '#'+hx(r1,r2)+hx(g1,g2)+hx(b1,b2);
  }
  function landscapeRadial(id,hi,mid,lo){
    return `<radialGradient id="${id}" cx="32%" cy="28%" r="72%" fx="27%" fy="23%"><stop offset="0%" stop-color="${hi}"/><stop offset="52%" stop-color="${mid}"/><stop offset="100%" stop-color="${lo}"/></radialGradient>`;
  }
  function buildLandscapeGradients(){
    const defs=$('stageDefs');if(!defs)return;
    const isLight=state.theme==='light';
    const pal=LS_PALETTES[isLight?'light':'dark'];
    const out=[];
    // Dense 45-degree architectural green diagonal hatch for sub-target (<220us) regions across all 3 views.
    const hatchBg=isLight?'rgba(16, 185, 129, 0.055)':'rgba(16, 185, 129, 0.045)';
    const hatchStroke=isLight?'rgba(5, 150, 105, 0.20)':'rgba(52, 211, 153, 0.22)';
    out.push(`<pattern id="targetZoneHatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="${hatchBg}"/><line x1="0" y1="0" x2="0" y2="7" stroke="${hatchStroke}" stroke-width="1.15"/></pattern>`);
    // Blue: subtle progressive luminance / warmth lift as the round advances.
    for(let wave=0;wave<=8;wave++){
      const t=Math.min(1,wave/7);
      out.push(landscapeRadial(
        `ls-blue-${wave}`,
        mixHexColor(pal.blue.hi,pal.blue.warm,t*0.55),
        mixHexColor(pal.blue.mid,pal.blue.warm,t*0.16),
        mixHexColor(pal.blue.lo,pal.blue.mid,t*0.10)
      ));
    }
    out.push(landscapeRadial('ls-green',pal.green.hi,pal.green.mid,pal.green.lo));
    out.push(landscapeRadial('ls-red',pal.red.hi,pal.red.mid,pal.red.lo));
    out.push(landscapeRadial('ls-pending',pal.pending.hi,pal.pending.mid,pal.pending.lo));
    out.push(`<linearGradient id="ls-stall" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${pal.stall.hi}"/><stop offset="100%" stop-color="${pal.stall.lo}"/></linearGradient>`);
    // Fixed-size userSpaceOnUse arrowhead so rollback arcs keep a crisp tip at any stroke width.
    out.push(`<marker id="ls-rollback-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" markerUnits="userSpaceOnUse" orient="auto"><path d="M 0 0 L 8 4 L 0 8 Z" fill="var(--ss-anomaly)"/></marker>`);
    for(const [kind,ink] of Object.entries({blue:'var(--primary)',red:'var(--ss-anomaly)',green:'var(--ss-pass)',pending:'var(--ss-text-muted)'}))out.push(`<marker id="ls-arrow-${kind}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M 0 0 L 8 4 L 0 8 Z" fill="${ink}"/></marker>`);
    defs.innerHTML=out.join('');
  }
  function landscapeFill(r,adopted,wave){
    if(r.isRunning)return 'url(#ls-pending)';
    if(adopted)return 'url(#ls-green)';
    if(!r.buildOk||!r.testsOk||['#4','#7'].includes(r.id)||(state.contract.p1GuardrailEnabled&&r.p1RegressionPct>state.contract.p1MaxRegressionPct))return 'url(#ls-red)';
    return `url(#ls-blue-${Math.min(8,Math.max(0,wave))})`;
  }
  function landscapeHoverR(baseR){
    return Math.round(Math.max(86,Math.min(98,baseR*1.45))*10)/10;
  }
  const prefersReducedMotion=()=>Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const numeric=r=>!r.isRunning && Number.isFinite(r.p0Latency) && r.p0Latency>0;
  const measure=(r,key)=>key==='vec'?(Number.isFinite(r.vecKB)?r.vecKB:null):numeric(r)?key==='speedup'?482/r.p0Latency:r.p0Latency:null;
  function runColor(r) {
    if(r.isRunning)return 'var(--bubble-pending-fill)';
    if(r.id==='#11' && D.evaluateRun(r,state.contract).overall==='pass')return C.adopted;
    if(!r.buildOk || !r.testsOk || ['#4','#7'].includes(r.id) || (state.contract.p1GuardrailEnabled && r.p1RegressionPct>state.contract.p1MaxRegressionPct))return C.regress;
    return C.normal;
  }
  function isAdoptedChampion(r) {
    return !r.isRunning && r.id==='#11' && D.evaluateRun(r,state.contract).overall==='pass';
  }
  function isRunSelected(r) {
    return state.selectedCompareIds.includes(r.id) || (state.inspectorOpen && state.selectedRunId===r.id);
  }
  function stageText(root,x,y,content,options={}) {
    const t=svgEl('text',{x,y,fill:C.muted,'font-size':11,'font-family':'ui-monospace, SFMono-Regular, monospace',...options},root);t.textContent=content;return t;
  }
  function stageLine(root,x1,y1,x2,y2,options={}) {return svgEl('line',{x1,y1,x2,y2,stroke:C.line,'stroke-width':1,...options},root);}
  function promoteLandscapeNode(nodesLayer,g) {
    if(!nodesLayer||!g)return;
    if(nodesLayer.lastElementChild!==g)nodesLayer.appendChild(g);
  }
  function syncLandscapeSelection() {
    if(state.canvasScheme!=='landscape')return;
    const nodes=document.querySelectorAll('#scene .landscape-bubble');
    if(!nodes.length)return;
    const nodesLayer=document.querySelector('#scene .landscape-nodes-layer');
    nodes.forEach(g=>{
      const id=g.dataset.runId, r=state.runs.find(t=>t.id===id);
      if(!r)return;
      const sel=isRunSelected(r);
      g.setAttribute('aria-pressed',String(sel));
      if(sel && nodesLayer)promoteLandscapeNode(nodesLayer,g);
    });
    if(landscapeEngine && landscapeEngine.hoveredId && landscapeEngine.nodes[landscapeEngine.hoveredId] && nodesLayer){
      promoteLandscapeNode(nodesLayer, landscapeEngine.nodes[landscapeEngine.hoveredId].g);
    }
  }
  function selectStageRun(r,e={}) {
    if(e.shiftKey||e.metaKey||e.ctrlKey||state.multiSelectMode)toggleCompareSelection(r.id);
    else {
      state.selectedRunId=r.id;state.selectedLaneId=null;state.bullseyeFocusId=r.id;state.inspectorOpen=true;
      if(state.canvasScheme==='landscape'){syncLandscapeSelection();renderCompareFloatBar();renderInspectorPopover();}
      else {renderOpenStage();renderInspectorPopover();}
    }
  }
  function isPrunedRun(r) { return state.lanes.some(l=>l.id===r.laneId && l.status==='pruned'); }

  // ---- Shared business semantics, mirrored natively across all canvas schemes ----
  const INTERVENTION_INK = '#b58aff';
  const AXIS_LANE_IDS = { incore: 'lane-incore', memory: 'lane-memory', dispatch: 'lane-dispatch', host: 'lane-host' };
  const CALLOUT_LANE_IDS = { '#7': 'lane-memory', '#9': 'lane-incore', '#10': 'lane-dispatch', '#11': 'lane-fork' };
  function isContractInvalidated(runId) {
    return state.contract.epochNum >= 3 && (runId === '#7' || runId === '#10');
  }
  function laneForRun(r) {
    if (!r) return null;
    const id = CALLOUT_LANE_IDS[r.id] || r.laneId;
    return state.lanes.find(l => l.id === id) || null;
  }
  function activateIntervention(a) {
    const target = state.runs.find(r => r.id === a.nearRunId);
    if (target) selectStageRun(target);
    showToast(`◆ ${a.shortLabel} · ${a.nearRunId}`);
  }
  function buildLandscapeRollbackPath(a, b) {
    if (!a || !b) return '';
    const sx = a.cx - a.r * 0.24;
    const sy = a.cy - a.r - 8;
    const targetBelow = b.cy >= a.cy - 4;
    // Approach the target from its top (or lower-left) shoulder, never through a same-wave sibling.
    const ex = b.cx - b.r * (targetBelow ? 0.06 : 0.28);
    const ey = b.cy + (targetBelow ? -(b.r + 8) : (b.r + 8));
    const arcY = Math.min(sy, ey) - 26;
    const c1x = sx + (ex - sx) * 0.22, c2x = sx + (ex - sx) * 0.78;
    return `M ${sx.toFixed(2)} ${sy.toFixed(2)} C ${c1x.toFixed(2)} ${arcY.toFixed(2)}, ${c2x.toFixed(2)} ${arcY.toFixed(2)}, ${ex.toFixed(2)} ${ey.toFixed(2)}`;
  }

  function landscapeRadius(r,bounds) {
    const wave=Math.max(0,r.round??0);
    const base=WAVE_RADII[Math.min(wave,WAVE_RADII.length-1)];
    if(!bounds)return base;
    const plotW=bounds.right-bounds.left, plotH=bounds.bottom-bounds.top;
    const scale=Math.min(1,Math.max(.76,Math.min(plotW/960,plotH/360)));
    return Math.round(base*scale*10)/10;
  }
  function formatLandscapeReading(r,metric) {
    if(r.isRunning)return '待采样';
    if(!r.buildOk)return metric==='vec'?'OOM':'× OOM';
    const val=measure(r,metric);
    if(val==null)return '—';
    if(metric==='speedup')return val.toFixed(2)+'×';
    if(metric==='vec')return Math.round(val)+'KB';
    return Math.round(val)+'μs';
  }
  function getLandscapeHoverDetail(r,metric) {
    const axisName=r.id==='#11'?'尾块快路径':r.id==='#0'?'基线实现':(D.AXIS_META[r.axis]?.name||'调优分支');
    const kicker=`${r.id} · ${axisName}`;
    let hero='—';
    if(r.isRunning)hero='待采样';
    else if(!r.buildOk)hero=metric==='vec'&&Number.isFinite(r.vecKB)?`${Math.round(r.vecKB)} KB`:'× OOM';
    else {
      const val=measure(r,metric);
      if(val!=null){
        hero=metric==='speedup'?`${val.toFixed(2)}×`:metric==='vec'?`${Math.round(val)} KB`:`${val.toFixed(1)} μs`;
      }
    }
    let sub='';
    if(r.isRunning)sub='候选分支 · 待采样';
    else if(!r.buildOk)sub=`Vec ${r.vecKB||234}KB 越界拦截`;
    else if(isAdoptedChampion(r))sub='6/6 全门禁通过';
    else if(state.contract.p1GuardrailEnabled && r.p1RegressionPct>state.contract.p1MaxRegressionPct)sub=`泛化 +${r.p1RegressionPct.toFixed(1)}% 违例`;
    else if(r.id==='#0')sub='1.00× · 核组极差 2.50×';
    else if(r.id==='#4')sub='Acc 降精度越界';
    else if(r.id==='#7')sub='原位写回 · 性能回退';
    else {
      const sp=numeric(r)?`${(482/r.p0Latency).toFixed(2)}×`:'';
      const base=r.shortLabel||'演进实验';
      sub=sp?`${base} · ${sp}`:base;
    }
    const specialCue=isContractInvalidated(r.id)
      ? (r.id==='#10'?'v3 契约失效 · 泛化 +5.5%':'v3 契约失效 · 性能回退')
      : null;
    if(specialCue)sub=specialCue;
    const visualLen=str=>[...str].reduce((acc,ch)=>acc+(/[\u3000-\u9fff]/.test(ch)?1.8:1),0);
    if(!specialCue&&visualLen(sub)>25){
      let out='', w=0;
      for(const ch of sub){const cw=/[\u3000-\u9fff]/.test(ch)?1.8:1;if(w+cw>23.5)break;out+=ch;w+=cw;}
      sub=out.trimEnd()+'…';
    }
    const cta = r.id === '#3' ? '曾任 v1 合规最优 · 点击详情' : '点击查看详情';
    return {kicker,hero,sub,cta};
  }
  function getAncestryIds(runId) {
    const set=new Set([runId]);
    let cur=state.runs.find(r=>r.id===runId);
    while(cur && cur.parentId){set.add(cur.parentId);cur=state.runs.find(r=>r.id===cur.parentId);}
    return set;
  }
  function stopLandscapeEngine() {
    if(landscapeEngine && landscapeEngine.rafId){
      cancelAnimationFrame(landscapeEngine.rafId);
      landscapeEngine.rafId=0;
    }
    landscapeEngine=null;
  }
  function easeOutBack(t,s=1.18) {
    const u=t-1;
    return 1+(s+1)*u*u*u+s*u*u;
  }
  function applyLandscapeNodeAttrs(n) {
    const cx=n.curCx, cy=n.curCy, r=Math.max(0,n.curR);
    const hitR=Math.max(r,12);
    n.hitEl.setAttribute('cx',cx.toFixed(2));
    n.hitEl.setAttribute('cy',cy.toFixed(2));
    n.hitEl.setAttribute('r',hitR.toFixed(2));
    n.discEl.setAttribute('cx',cx.toFixed(2));
    n.discEl.setAttribute('cy',cy.toFixed(2));
    n.discEl.setAttribute('r',r.toFixed(2));
    n.discEl.setAttribute('opacity',n.curAlpha.toFixed(3));
    if(n.pulseEl){
      n.pulseEl.setAttribute('cx',cx.toFixed(2));
      n.pulseEl.setAttribute('cy',cy.toFixed(2));
    }
    const compactOp=Math.max(0,Math.min(1,n.curCompactAlpha*n.curAlpha));
    n.compactGroup.setAttribute('opacity',compactOp.toFixed(3));
    n.idEl.setAttribute('x',(cx+n.idX).toFixed(2));
    n.idEl.setAttribute('y',(cy+n.idY).toFixed(2));
    n.valEl.setAttribute('x',(cx+n.valX).toFixed(2));
    n.valEl.setAttribute('y',(cy+n.valY).toFixed(2));
    const detailOp=Math.max(0,Math.min(1,n.curDetailAlpha));
    n.detailGroup.setAttribute('opacity',detailOp.toFixed(3));
    n.kickerEl.setAttribute('x',cx.toFixed(2));
    n.kickerEl.setAttribute('y',(cy+n.detailKickerY).toFixed(2));
    n.dividerEl.setAttribute('x1',(cx-n.detailDivHalf).toFixed(2));
    n.dividerEl.setAttribute('x2',(cx+n.detailDivHalf).toFixed(2));
    n.dividerEl.setAttribute('y1',(cy+n.detailDividerY).toFixed(2));
    n.dividerEl.setAttribute('y2',(cy+n.detailDividerY).toFixed(2));
    n.heroEl.setAttribute('x',cx.toFixed(2));
    n.heroEl.setAttribute('y',(cy+n.detailHeroY).toFixed(2));
    n.subEl.setAttribute('x',cx.toFixed(2));
    n.subEl.setAttribute('y',(cy+n.detailSubY).toFixed(2));
    n.ctaEl.setAttribute('x',cx.toFixed(2));
    n.ctaEl.setAttribute('y',(cy+n.detailCtaY).toFixed(2));
    n.decorGroup.setAttribute('opacity',(detailOp*0.08).toFixed(3));
    n.decorRing.setAttribute('cx',cx.toFixed(2));
    n.decorRing.setAttribute('cy',cy.toFixed(2));
    n.decorRing.setAttribute('r',Math.max(0,r*0.80).toFixed(2));
    n.decorDot.setAttribute('cx',(cx-r*0.34).toFixed(2));
    n.decorDot.setAttribute('cy',(cy-r*0.16).toFixed(2));
    n.decorRect.setAttribute('x',(cx+r*0.24).toFixed(2));
    n.decorRect.setAttribute('y',(cy-r*0.18).toFixed(2));
  }
  function restoreLandscapeDefaultOrder(engine) {
    if(!engine || !engine.nodesLayer || !engine.defaultOrder)return;
    engine.defaultOrder.forEach(id=>{
      const n=engine.nodes[id];
      if(n && n.g)engine.nodesLayer.appendChild(n.g);
    });
    engine.defaultOrder.forEach(id=>{
      const n=engine.nodes[id];
      if(n && n.g && n.run && isRunSelected(n.run))promoteLandscapeNode(engine.nodesLayer,n.g);
    });
  }
  function updateLandscapeXTickHighlight(engine,runId) {
    const activeNode=runId?engine.nodes[runId]:null;
    Object.entries(engine.xTickEls).forEach(([roundKey,el])=>{
      const match=activeNode && Number(roundKey)===activeNode.wave;
      el.setAttribute('fill',match?activeNode.color:C.muted);
      el.setAttribute('font-weight',match?'600':'400');
    });
    if(engine.waveBandEls){
      Object.entries(engine.waveBandEls).forEach(([roundKey,rect])=>{
        const match=Boolean(activeNode && Number(roundKey)===activeNode.wave);
        rect.classList.toggle('is-hovered',match);
      });
    }
  }
  function landscapeCalloutIdForRun(r,calloutRefs) {
    if(!r || r.id==='#0' || !calloutRefs || !calloutRefs.length)return null;
    if(calloutRefs.some(c=>c.id===r.id))return r.id;
    if(r.laneId){
      const byLane=calloutRefs.find(c=>c.laneId===r.laneId);
      if(byLane)return byLane.id;
    }
    if(r.axis){
      const byAxis=calloutRefs.find(c=>c.axis===r.axis);
      if(byAxis)return byAxis.id;
    }
    return null;
  }
  function syncLegendAxisHover(run) {
    const legend=$('canvasLegend');
    if(!legend)return;
    const axis=run && run.id!=='#0'?run.axis:null;
    const col=run?runColor(run):null;
    legend.querySelectorAll('.legend-axes button[data-legend-filter]').forEach(btn=>{
      const match=Boolean(axis && btn.dataset.legendFilter===axis);
      btn.classList.toggle('is-hover-match',match);
      if(match && col)btn.style.setProperty('--legend-hover-color',col);
      else btn.style.removeProperty('--legend-hover-color');
    });
  }
  function sectorLabelActiveFill(run) {
    const isLight=state.theme==='light';
    if(!run || run.isRunning)return isLight?'#0F172A':'#F8FAFC';
    if(isAdoptedChampion(run))return isLight?'#065F46':'#6EE7B7';
    if(runColor(run)===C.regress)return isLight?'#991B1B':'#FCA5A5';
    return isLight?'#1E40AF':'#93C5FD';
  }
  function applyLandscapeCalloutEmphasis(eng,run) {
    const activeId=run?landscapeCalloutIdForRun(run,eng.calloutRefs):null;
    eng.activeCalloutId=activeId;
    const semCol=run?runColor(run):C.muted;
    eng.calloutRefs.forEach(c=>{
      const isMatch=Boolean(activeId && c.id===activeId);
      c.group.classList.toggle('is-method-active',isMatch);
      c.pathEl.setAttribute('stroke',isMatch?semCol:C.muted);
      c.pathEl.setAttribute('stroke-width',isMatch?'1.8':'0.85');
      c.pathEl.setAttribute('opacity',isMatch?'0.92':'0.68');
      if(c.pillEl){
        c.pillEl.setAttribute('opacity',isMatch?'1':'0');
        c.pillEl.setAttribute('stroke',isMatch?semCol:'var(--callout-pill-border)');
      }
      if(c.dotEl){
        c.dotEl.setAttribute('opacity',isMatch?'1':'0');
        c.dotEl.setAttribute('fill',isMatch?semCol:C.muted);
      }
    });
  }
  function setLandscapeHover(runId) {
    const eng=landscapeEngine;
    if(!eng || state.canvasScheme!=='landscape')return;
    const nextId=runId && eng.nodes[runId]?runId:null;
    if(eng.hoveredId===nextId)return;
    eng.hoveredId=nextId;
    eng.chain=nextId?getPredecessorChain(nextId,Object.values(eng.nodes).map(n=>n.run)):null;
    if(eng.chain){
      eng.chain.chain.forEach((r,i)=>{eng.nodes[r.id].tagTx.textContent=String(i);});
      buildBullseyeBreadcrumb(eng);
    }
    const focusRun=nextId?eng.nodes[nextId].run:null;
    if(nextId){
      eng.lastHoveredId=nextId;
      eng.entering=false;
      Object.values(eng.nodes).forEach(n=>{n.entered=true;});
      promoteLandscapeNode(eng.nodesLayer,eng.nodes[nextId].g);
      const tip=$('demoHoverTip');
      if(tip)tip.hidden=true;
    } else {
      restoreLandscapeDefaultOrder(eng);
    }
    applyLandscapeCalloutEmphasis(eng,focusRun);
    syncLegendAxisHover(focusRun);
    updateLandscapeXTickHighlight(eng,nextId);
    ensureLandscapeLoop();
  }
  function clearLandscapeHoverIfMatch(runId) {
    if(landscapeEngine && landscapeEngine.hoveredId===runId){
      setLandscapeHover(null);
    }
  }
  function ensureLandscapeLoop() {
    const eng=landscapeEngine;
    if(!eng)return;
    if(prefersReducedMotion()){
      stepLandscapeEngine(performance.now(),true);
      return;
    }
    if(!eng.rafId){
      eng.lastNow=performance.now();
      eng.rafId=requestAnimationFrame(landscapeTick);
    }
  }
  function landscapeTick(now) {
    const eng=landscapeEngine;
    if(!eng)return;
    eng.rafId=0;
    const keepRunning=stepLandscapeEngine(now,false);
    if(keepRunning && landscapeEngine===eng){
      eng.rafId=requestAnimationFrame(landscapeTick);
    }
  }
  function stepLandscapeEngine(now,snap) {
    const eng=landscapeEngine;
    if(!eng)return false;
    const dt=snap?1:Math.min(0.05,Math.max(0.001,(now-(eng.lastNow||now))/1000));
    eng.lastNow=now;
    const lerp=(a,b,k)=>a+(b-a)*k;
    let activeMotion=false;

    // 1. Optional Y-axis lens morphing
    if(eng.morph){
      const m=eng.morph;
      const raw=snap?1:Math.min(1,(now-m.t0)/m.dur);
      const k=1-Math.pow(1-raw,3);
      const curPos={};
      Object.entries(m.next.positions).forEach(([id,np])=>{
        const pp=m.prev.positions[id]||np;
        const n=eng.nodes[id];
        if(n){
          n.baseCx=lerp(pp.cx,np.cx,k);
          n.baseCy=lerp(pp.cy,np.cy,k);
          n.baseR=lerp(pp.r,np.r,k);
          n.hoverR=landscapeHoverR(n.baseR);
          n.curCx=n.baseCx;
          n.curCy=n.baseCy;
          curPos[id]={cx:n.curCx,cy:n.curCy,r:n.baseR};
        }
      });
      eng.edges.forEach(edge=>{
        const a=curPos[edge.from], p=curPos[edge.to];
        if(a && p)edge.el.setAttribute('d',buildEdgePath(a,p));
      });
      if(eng.stallPath && curPos['#6'] && curPos['#8'] && curPos['#9']){
        const hull=buildStallHullPath(curPos['#6'],curPos['#8'],curPos['#9']);
        eng.stallPath.setAttribute('d',hull.d);
        if(eng.stallLabel){eng.stallLabel.setAttribute('x',hull.labelX);eng.stallLabel.setAttribute('y',hull.labelY);}
      }
      if(eng.targetLine && m.prev.targetY!=null){
        const ty=lerp(m.prev.targetY,m.next.targetY,k);
        eng.targetLine.setAttribute('y1',ty);eng.targetLine.setAttribute('y2',ty);
        if(eng.targetLabel)eng.targetLabel.setAttribute('y',ty-12);
      }
      if(eng.targetZoneRect && m.prev.targetHatchH!=null){
        const curH=Math.max(0,lerp(m.prev.targetHatchH,m.next.targetHatchH,k));
        eng.targetZoneRect.setAttribute('height',curH.toFixed(2));
        eng.targetZoneRect.setAttribute('opacity',curH>0.5?'1':'0');
      }
      eng.whiskerRefs.forEach(({id,line,cap0,cap1,toY0,toY1})=>{
        const cp=curPos[id], prevW=m.prev.whiskers[id];
        if(!cp)return;
        const y0=lerp(prevW?prevW[0]:cp.cy,toY0,k), y1=lerp(prevW?prevW[1]:cp.cy,toY1,k);
        line.setAttribute('x1',cp.cx);line.setAttribute('x2',cp.cx);line.setAttribute('y1',y0);line.setAttribute('y2',y1);
        cap0.setAttribute('x1',cp.cx-5);cap0.setAttribute('x2',cp.cx+5);cap0.setAttribute('y1',y0);cap0.setAttribute('y2',y0);
        cap1.setAttribute('x1',cp.cx-5);cap1.setAttribute('x2',cp.cx+5);cap1.setAttribute('y1',y1);cap1.setAttribute('y2',y1);
      });
      eng.calloutRefs.forEach(({id,pathEl,textEl,pillEl,dotEl,nextCallout})=>{
        const pc=m.prev.callouts[id]||nextCallout;
        const sx=lerp(pc.startX,nextCallout.startX,k), sy=lerp(pc.startY,nextCallout.startY,k);
        const ex=lerp(pc.elbowX,nextCallout.elbowX,k), ly=lerp(pc.labelY,nextCallout.labelY,k);
        pathEl.setAttribute('d',Math.abs(sy-ly)<1?`M ${sx} ${sy} H ${nextCallout.lx+6}`:`M ${sx} ${sy} L ${ex} ${ly} H ${nextCallout.lx+6}`);
        textEl.setAttribute('y',ly+4);
        if(pillEl)pillEl.setAttribute('y',(ly-10).toFixed(2));
        if(dotEl)dotEl.setAttribute('cy',ly.toFixed(2));
      });
      if(raw>=1)eng.morph=null;
      else activeMotion=true;
    }

    // 2. Nodes: Entrance spring OR Hover choreography interpolation
    const hovId=eng.hoveredId;
    const kNode=snap?1:(hovId?1-Math.exp(-dt*15):1-Math.exp(-dt*14));
    const kText=snap?1:1-Math.exp(-dt*18);
    let stillEntering=false;

    Object.values(eng.nodes).forEach(n=>{
      if(eng.entering && !snap && !n.entered){
        const elapsed=now-eng.startTime-n.enterDelay;
        if(elapsed<=0){
          n.curR=0;n.curAlpha=0;n.curCompactAlpha=0;n.curDetailAlpha=0;
          stillEntering=true;activeMotion=true;
        } else if(elapsed<n.enterDur){
          const t=elapsed/n.enterDur;
          const s=easeOutBack(t,1.15);
          n.curR=Math.max(0,n.baseR*s);
          n.curAlpha=Math.min(1,t*1.6)*n.restAlpha;
          n.curCompactAlpha=Math.max(0,Math.min(1,(t-0.18)/0.55));
          n.curDetailAlpha=0;
          stillEntering=true;activeMotion=true;
        } else {
          n.entered=true;
          n.curR=n.baseR;n.curAlpha=n.restAlpha;n.curCompactAlpha=1;n.curDetailAlpha=0;
        }
      } else {
        const isFocus=hovId===n.id;
        const onChain=Boolean(eng.chain && eng.chain.ids.has(n.id));
        const isOther=Boolean(hovId) && !onChain;
        const targetR=isFocus?n.hoverR:onChain?Math.min(n.baseR,34):isOther?LANDSCAPE_DOT_R:n.baseR;
        const targetAlpha=onChain?1:isOther?0.32:n.restAlpha;
        const targetCompact=isFocus||isOther?0:1;
        const targetDetail=isFocus?1:0;

        let targetCx=n.baseCx,targetCy=n.baseCy;
        if(onChain && !isFocus){
          const focus=eng.nodes[hovId],dx=n.baseCx-focus.baseCx,dy=n.baseCy-focus.baseCy;
          const dist=Math.hypot(dx,dy)||1,clear=focus.hoverR+targetR+18;
          if(dist<clear){targetCx+=dx/dist*(clear-dist);targetCy+=dy/dist*(clear-dist);}
        }
        n.curCx=lerp(n.curCx,targetCx,kNode);n.curCy=lerp(n.curCy,targetCy,kNode);
        if(Math.abs(n.curCx-targetCx)<.05)n.curCx=targetCx;else activeMotion=true;
        if(Math.abs(n.curCy-targetCy)<.05)n.curCy=targetCy;else activeMotion=true;
        n.curR=lerp(n.curR,targetR,kNode);
        n.curAlpha=lerp(n.curAlpha,targetAlpha,kNode);
        n.curCompactAlpha=lerp(n.curCompactAlpha,targetCompact,kText);
        n.curDetailAlpha=lerp(n.curDetailAlpha,targetDetail,kText);

        if(Math.abs(n.curR-targetR)<0.05)n.curR=targetR; else activeMotion=true;
        if(Math.abs(n.curAlpha-targetAlpha)<0.005)n.curAlpha=targetAlpha; else activeMotion=true;
        if(Math.abs(n.curCompactAlpha-targetCompact)<0.005)n.curCompactAlpha=targetCompact; else activeMotion=true;
        if(Math.abs(n.curDetailAlpha-targetDetail)<0.005)n.curDetailAlpha=targetDetail; else activeMotion=true;
      }
      const tagTarget=hovId && eng.chain.ids.has(n.id) && hovId!==n.id?1:0;
      n.curTag=lerp(n.curTag,tagTarget,kText);
      if(Math.abs(n.curTag-tagTarget)<.005)n.curTag=tagTarget;else activeMotion=true;
      n.tagGroup.setAttribute('opacity',n.curTag.toFixed(3));
      const tx=n.curCx+n.curR*.76+6,ty=n.curCy-n.curR*.76-6;
      n.tagBg.setAttribute('cx',tx);n.tagBg.setAttribute('cy',ty);
      n.tagTx.setAttribute('x',tx);n.tagTx.setAttribute('y',ty+3.3);
      const labelScale=hovId && eng.chain.ids.has(n.id) && hovId!==n.id?Math.min(1,34/n.baseR):1;
      n.idEl.setAttribute('font-size',Math.max(10,n.idFontSize*labelScale));
      n.valEl.setAttribute('font-size',Math.max(12,n.valFontSize*labelScale));
      applyLandscapeNodeAttrs(n);
    });
    if(eng.entering && !stillEntering)eng.entering=false;

    // 3. Edges opacity choreography
    const ancestry=eng.chain;
    const kFade=snap?1:1-Math.exp(-dt*15);
    eng.edges.forEach(edge=>{
      let targetOp=edge.isPruned?0.22:0.72, targetW=1.8;
      if(eng.entering && !snap){
        const elapsed=now-eng.startTime-Math.max(0,(edge.wave-0.35)*50);
        const t=Math.max(0,Math.min(1,elapsed/300));
        edge.curOpacity=targetOp*t;
        if(t<1)activeMotion=true;
      } else {
        if(hovId){
          const onPath=ancestry.edgeSet.has(edge.from+'>'+edge.to);
          targetOp=onPath?0.95:0.08;
          targetW=onPath?2.2:1.5;
        }
        edge.curOpacity=lerp(edge.curOpacity,targetOp,kFade);
        if(Math.abs(edge.curOpacity-targetOp)<0.005)edge.curOpacity=targetOp; else activeMotion=true;
      }
      edge.el.setAttribute('opacity',edge.curOpacity.toFixed(3));
      edge.el.setAttribute('stroke-width',String(targetW));
      const onPath=ancestry && ancestry.edgeSet.has(edge.from+'>'+edge.to);
      edge.el.setAttribute('marker-end',onPath?`url(#ls-arrow-${bullseyeArrowKind(eng.nodes[edge.to].run)})`:'none');
      const a=eng.nodes[edge.from],b=eng.nodes[edge.to];
      if(a&&b){
        const sign=b.curCx>=a.curCx?1:-1;
        edge.el.setAttribute('d',buildEdgePath({cx:a.curCx+(onPath?sign*(a.curR+3):0),cy:a.curCy},{cx:b.curCx-(onPath?sign*(b.curR+8):0),cy:b.curCy}));
      }
    });

    const crumbTarget=hovId?1:0;
    eng.crumbOpacity=lerp(eng.crumbOpacity,crumbTarget,kFade);
    if(Math.abs(eng.crumbOpacity-crumbTarget)<.005)eng.crumbOpacity=crumbTarget;else activeMotion=true;
    eng.breadcrumb.setAttribute('opacity',eng.crumbOpacity.toFixed(3));

    // 3b. Business overlays: rollback arcs, epoch curtain and expert diamonds follow the live node geometry.
    eng.rollbackRefs.forEach(ref=>{
      const an=eng.nodes[ref.id], bn=eng.nodes[ref.to];
      if(an&&bn){
        const a={cx:an.curCx,cy:an.curCy,r:an.curR}, b={cx:bn.curCx,cy:bn.curCy,r:bn.curR};
        ref.path.setAttribute('d',buildLandscapeRollbackPath(a,b));
        const targetBelow=b.cy>=a.cy-4;
        const ex=b.cx-b.r*(targetBelow?0.06:0.28), ey=b.cy+(targetBelow?-(b.r+8):(b.r+8));
        ref.label.setAttribute('x',(ex-6).toFixed(2));
        ref.label.setAttribute('y',(ey-7).toFixed(2));
      }
      const isHover=hovId===ref.id;
      const targetOp=isHover?0.95:(hovId?0.18:0.55);
      ref.curOp=lerp(ref.curOp,targetOp,kFade);
      if(Math.abs(ref.curOp-targetOp)<0.005)ref.curOp=targetOp; else activeMotion=true;
      ref.g.setAttribute('opacity',ref.curOp.toFixed(3));
      ref.path.setAttribute('stroke-width',isHover?'2':'1.3');
      const targetLabel=isHover?1:0;
      ref.curLabel=lerp(ref.curLabel,targetLabel,kFade);
      if(Math.abs(ref.curLabel-targetLabel)<0.005)ref.curLabel=targetLabel; else activeMotion=true;
      ref.label.setAttribute('opacity',ref.curLabel.toFixed(3));
    });
    if(eng.curtainRef){
      const c=eng.curtainRef;
      c.l1.setAttribute('y1',c.top);c.l1.setAttribute('y2',c.bottom);
      c.l2.setAttribute('y1',c.top);c.l2.setAttribute('y2',c.bottom);
      if(c.curtainX!=null){
        c.l1.setAttribute('x1',(c.curtainX-1.5).toFixed(2));c.l1.setAttribute('x2',(c.curtainX-1.5).toFixed(2));
        c.l2.setAttribute('x1',(c.curtainX+1.5).toFixed(2));c.l2.setAttribute('x2',(c.curtainX+1.5).toFixed(2));
        const badgeX=Math.max(eng.plotBounds.left+72,Math.min(eng.plotBounds.right-72,c.curtainX));
        c.rect.setAttribute('x',(badgeX-69).toFixed(2));c.rect.setAttribute('y',(c.top-30).toFixed(2));
        c.txt.setAttribute('x',badgeX.toFixed(2));c.txt.setAttribute('y',(c.top-14).toFixed(2));
      }
    }
    eng.humanRefs.forEach(m=>{
      const a=eng.nodes[m.fromId], b=eng.nodes[m.toId];
      const onPath=Boolean(ancestry&&ancestry.edgeSet.has(m.fromId+'>'+m.toId));
      if(a&&b){
        const sign=b.curCx>=a.curCx?1:-1;
        const ax=a.curCx+(onPath?sign*(a.curR+3):0);
        const bx=b.curCx-(onPath?sign*(b.curR+8):0);
        // Exact t=0.5 midpoint of buildEdgePath cubic Bezier M ax ay C mx ay, mx by, bx by.
        const mx=(ax+bx)/2;
        const my=(a.curCy+b.curCy)/2;
        m.diamond.setAttribute('d',`M ${mx.toFixed(2)} ${(my-7).toFixed(2)} l 7 7 -7 7 -7 -7 Z`);
        m.hit.setAttribute('cx',mx.toFixed(2));m.hit.setAttribute('cy',my.toFixed(2));
        m.drop.setAttribute('x1',mx.toFixed(2));m.drop.setAttribute('x2',mx.toFixed(2));
        m.drop.setAttribute('y1',(my+8).toFixed(2));m.drop.setAttribute('y2',eng.xAxisY.toFixed(2));
        const pillW=m.pillW, pillH=m.pillH;
        let pillX, pillY;
        if(m.a.id==='ha-refute' || m.toId==='#10'){
          // Upper-left of the #9 -> #10 curve midpoint, sitting cleanly in open space.
          pillX=mx-pillW-10;
          pillY=my-pillH/2;
        } else {
          // Centered cleanly above the #10 -> #11 diamond in the upper saddle between #10 and #11.
          pillX=mx-pillW/2;
          pillY=my-14-pillH;
        }
        m.pill.setAttribute('x',pillX.toFixed(2));m.pill.setAttribute('y',pillY.toFixed(2));
        m.label.setAttribute('x',(pillX+pillW/2).toFixed(2));m.label.setAttribute('y',(pillY+pillH/2+3.5).toFixed(2));
      }
      const onEdge=Boolean(hovId)&&(hovId===m.fromId||hovId===m.toId||onPath);
      const targetOp=!hovId?0.95:(onEdge?0.95:0.16);
      m.curOp=lerp(m.curOp,targetOp,kFade);
      if(Math.abs(m.curOp-targetOp)<0.005)m.curOp=targetOp; else activeMotion=true;
      m.g.setAttribute('opacity',m.curOp.toFixed(3));
    });

    // 4. Stagnation hull, whiskers, and right-side callouts
    if(eng.stallLayer){
      const targetStall=!hovId?1:(['#6','#8','#9'].includes(hovId)?0.45:0.25);
      eng.stallOpacity=lerp(eng.stallOpacity,targetStall,kFade);
      if(Math.abs(eng.stallOpacity-targetStall)<0.005)eng.stallOpacity=targetStall; else activeMotion=true;
      eng.stallLayer.setAttribute('opacity',eng.stallOpacity.toFixed(3));
    }
    if(eng.whiskersLayer){
      const targetW=hovId?0.15:1;
      eng.whiskersOpacity=lerp(eng.whiskersOpacity,targetW,kFade);
      if(Math.abs(eng.whiskersOpacity-targetW)<0.005)eng.whiskersOpacity=targetW; else activeMotion=true;
      eng.whiskersLayer.setAttribute('opacity',eng.whiskersOpacity.toFixed(3));
    }
    eng.calloutRefs.forEach(c=>{
      const targetOp=!hovId?1:(c.id===eng.activeCalloutId?1:0.18);
      c.curOpacity=lerp(c.curOpacity,targetOp,kFade);
      if(Math.abs(c.curOpacity-targetOp)<0.005)c.curOpacity=targetOp; else activeMotion=true;
      c.group.setAttribute('opacity',c.curOpacity.toFixed(3));
    });

    // 5. Vertical dashed drop-line & highlighted X-axis segment
    const kDrop=snap?1:1-Math.exp(-dt*20);
    const targetDrop=hovId?1:0;
    eng.dropAlpha=lerp(eng.dropAlpha,targetDrop,kDrop);
    eng.dropProgress=lerp(eng.dropProgress,targetDrop,kDrop);
    if(Math.abs(eng.dropAlpha-targetDrop)<0.005)eng.dropAlpha=targetDrop; else activeMotion=true;
    if(Math.abs(eng.dropProgress-targetDrop)<0.005)eng.dropProgress=targetDrop; else activeMotion=true;

    const dropNode=eng.nodes[hovId||eng.lastHoveredId];
    if(dropNode && eng.dropAlpha>0.005){
      const col=dropNode.color;
      const startY=dropNode.curCy+dropNode.curR;
      const endY=eng.xAxisY;
      eng.axisDrop.group.setAttribute('opacity',eng.dropAlpha.toFixed(3));
      if(startY<endY-2){
        const curEndY=startY+(endY-startY)*eng.dropProgress;
        eng.axisDrop.line.setAttribute('x1',dropNode.curCx.toFixed(2));
        eng.axisDrop.line.setAttribute('x2',dropNode.curCx.toFixed(2));
        eng.axisDrop.line.setAttribute('y1',startY.toFixed(2));
        eng.axisDrop.line.setAttribute('y2',curEndY.toFixed(2));
        eng.axisDrop.line.setAttribute('stroke',col);
        eng.axisDrop.line.setAttribute('opacity','1');
      } else {
        eng.axisDrop.line.setAttribute('opacity','0');
      }
      const halfBar=26*eng.dropProgress;
      eng.axisDrop.bar.setAttribute('x1',(dropNode.curCx-halfBar).toFixed(2));
      eng.axisDrop.bar.setAttribute('x2',(dropNode.curCx+halfBar).toFixed(2));
      eng.axisDrop.bar.setAttribute('y1',endY.toFixed(2));
      eng.axisDrop.bar.setAttribute('y2',endY.toFixed(2));
      eng.axisDrop.bar.setAttribute('stroke',col);
      if(!dropNode.missing){
        eng.axisDrop.yDot.setAttribute('cx',eng.plotBounds.left.toFixed(2));
        eng.axisDrop.yDot.setAttribute('cy',dropNode.curCy.toFixed(2));
        eng.axisDrop.yDot.setAttribute('fill',col);
        eng.axisDrop.yDot.setAttribute('opacity','0.9');
      } else {
        eng.axisDrop.yDot.setAttribute('opacity','0');
      }
    } else {
      eng.axisDrop.group.setAttribute('opacity','0');
    }

    // 6. Adopted #11 subtle concentric pulse at rest (paused during hover or reduced motion)
    const champ=Object.values(eng.nodes).find(n=>n.adopted && n.pulseEl);
    if(champ){
      if(!hovId && !eng.entering && !snap && !prefersReducedMotion()){
        const phase=((now-eng.pulseStart)%3400)/3400;
        if(phase<0.72){
          const t=phase/0.72;
          const ease=1-Math.pow(1-t,3);
          champ.pulseEl.setAttribute('r',(champ.curR+14*ease).toFixed(2));
          champ.pulseEl.setAttribute('opacity',(0.28*(1-t)).toFixed(3));
        } else {
          champ.pulseEl.setAttribute('opacity','0');
        }
        activeMotion=true;
      } else {
        champ.pulseEl.setAttribute('opacity','0');
      }
    }

    return activeMotion && !snap;
  }
  // Sculptural Option 2 for 演进地形: proportional alternating Wave Bands with a
  // gentle rim "kiss" instead of a gap. Band widths come from maxSlotCount AND the
  // real (scaled) bubble radii, so full-lush circles stay framed inside their own
  // band while every 2-line label stays dead-centre (no tuck nudge, no clipping).
  const WAVE_BAND_EDGE_PAD=5;      // clear room between a bubble and its band edge
  const WAVE_KISS_RATIO=0.30;      // rim overlap = 30% of the smaller radius (~10–13px on R1–R3)
  const WAVE_BELOW_KISS=8;         // gentle 6–10px rim kiss for #5 × OOM under #7 / #4
  const WAVE_BELOW_LIFT=20;        // raise #5 off the axis so the kiss replaces the old gap
  const WAVE_SINGLE_WEIGHT=1.0;    // single-column wave base weight
  const WAVE_PARALLEL_WEIGHT=1.48; // 2-column wave weight (within 1.42–1.55)
  // Explicit horizontal slots for the three parallel rounds. #5 is a compile-time
  // OOM and parks BELOW the two live slots, dead-centred inside the Round 3 band.
  // #7 left / #6 right keeps the yellow #6→#8→#9 pillow free of a red sibling.
  const WAVE_SLOT={
    '#1':0, '#2':1,             // Round 1
    '#3':0, '#4':1,             // Round 2
    '#7':0, '#6':1, '#5':'below' // Round 3
  };
  function waveSlotOf(r,fallbackIndex){
    return Object.prototype.hasOwnProperty.call(WAVE_SLOT,r.id)?WAVE_SLOT[r.id]:(fallbackIndex%2);
  }
  // Sculptural kiss: centre-to-centre distance leaves only a 30% smaller-radius rim
  // overlap, so ~85% of every circle stays unobstructed and every #ID / μs stays clear.
  function wavePairCentreDist(rL,rR){
    return (rL+rR)-Math.min(rL,rR)*WAVE_KISS_RATIO;
  }
  function computeLandscapeLayout(runs,b,metric,h) {
    const maxRound=Math.max(7,...runs.map(r=>r.round??0));
    const measured=runs.map(r=>measure(r,metric)).filter(v=>v!=null);
    const target=metric==='vec'?state.contract.vecLimitKB:metric==='speedup'?482/D.getTargetLatencyUs(state.contract):D.getTargetLatencyUs(state.contract);
    // Extra domain headroom keeps the enlarged R6/R7 spheres off the top axis and #0/#5 off the bottom axis.
    const min=metric==='speedup'?.55:metric==='vec'?-28:0;
    const max=metric==='vec'?Math.max(256,...measured)*1.06:metric==='speedup'?Math.max(2.6,...measured)*1.10:Math.max(520,...measured)*1.08;
    const y=v=>metric==='speedup'?b.bottom-(v-min)/(max-min)*(b.bottom-b.top):b.top+(v-min)/(max-min)*(b.bottom-b.top);
    const xAxisY=b.bottom+(h<840?40:46);
    const totalW=b.right-b.left;
    const baseRadius={};
    runs.forEach(r=>{baseRadius[r.id]=landscapeRadius(r,b);});

    // Draft the layout at a given bubble scale. If the natural radii cannot all fit
    // side-by-side in [b.left, b.right], scale them together (never individually)
    // so the wave ordering, ratios and band containment stay exact on small screens.
    function buildDraft(fitScale){
      const radiusOf={};
      runs.forEach(r=>{radiusOf[r.id]=baseRadius[r.id]*fitScale;});
      // 1. Resolve Y first: below-slot OOM nodes sit at the very bottom of the band,
      //    every other circle is clamped inside the plot so the axes stay crisp.
      const positions={};
      runs.forEach(r=>{
        const v=measure(r,metric), radius=radiusOf[r.id];
        let posY=v!=null?y(v):b.bottom-radius*0.5;
        if(v==null && r.isRunning){
          const parent=runs.find(t=>t.id===r.parentId), pv=parent?measure(parent,metric):null;
          posY=pv!=null?y(pv):(b.top+b.bottom)/2;
        }
        if(WAVE_SLOT[r.id]==='below'){
          posY=xAxisY-radius-WAVE_BAND_EDGE_PAD-2-WAVE_BELOW_LIFT;
        }else{
          posY=Math.max(b.top+radius+6,Math.min(b.bottom-radius-6,posY));
        }
        positions[r.id]={id:r.id,x:0,y:posY,cx:0,cy:posY,bubbleX:0,bubbleY:posY,r:radius,missing:v==null,wave:r.round??0,seq:r.seq??0,tuckNudgeX:0,tuckNudgeY:0,tuckScale:1};
      });
      // 2. Group by wave and count horizontally adjacent parallel nodes (maxSlotCount).
      const rounds=Array.from({length:maxRound+1},(_,i)=>i);
      const byRound={};
      runs.forEach(r=>(byRound[r.round??0] ||= []).push(r));
      const waveInfo=rounds.map(round=>{
        const list=byRound[round]||[];
        const horiz=list.filter(r=>WAVE_SLOT[r.id]!=='below');
        const below=list.filter(r=>WAVE_SLOT[r.id]==='below');
        const slots={};
        horiz.forEach((r,i)=>{slots[r.id]=waveSlotOf(r,i);});
        const slotCount=new Set(horiz.map(r=>slots[r.id])).size>=2?2:1;
        const slotRadii={0:0,1:0}, slotY={0:null,1:null};
        horiz.forEach(r=>{
          const s=slots[r.id], rad=radiusOf[r.id], cy=positions[r.id].cy;
          slotRadii[s]=Math.max(slotRadii[s],rad);
          slotY[s]=slotY[s]==null?cy:Math.max(slotY[s],cy);
        });
        return {round,horiz,below,slots,slotCount,slotRadii,slotY};
      });
      // 3. Minimum width each band needs: a fully-contained parallel pair kissing at
      //    (rL+rR)*1.70+8, or one bubble with edge padding. A below-slot OOM no longer
      //    shoves siblings apart — it just rim-kisses them (6–10px) inside the band.
      const required=waveInfo.map(info=>{
        const rL=info.slotRadii[0]||0, rR=info.slotRadii[1]||0;
        let need=info.slotCount===2
          ? (rL+rR)*1.70+8
          : 2*Math.max(rL,rR)+2*WAVE_BAND_EDGE_PAD;
        info.below.forEach(o=>{
          const ro=radiusOf[o.id], yo=positions[o.id].cy;
          need=Math.max(need,2*(ro+WAVE_BAND_EDGE_PAD)); // centred OOM fully inside band
          [0,1].forEach(s=>{
            const rs=info.slotRadii[s], ys=info.slotY[s];
            if(!rs||ys==null)return;
            const centreDist=ro+rs-WAVE_BELOW_KISS, dy=Math.abs(yo-ys);
            const dx=Math.sqrt(Math.max(0,centreDist*centreDist-dy*dy));
            need=Math.max(need,2*(WAVE_BAND_EDGE_PAD+rs+dx));
          });
        });
        return need;
      });
      return {positions,waveInfo,required};
    }
    let fitScale=1, draft=buildDraft(1);
    let sumRequired=draft.required.reduce((s,v)=>s+v,0);
    if(sumRequired>totalW){
      fitScale=Math.max(0.55,totalW/(sumRequired*1.01));
      draft=buildDraft(fitScale);
      sumRequired=draft.required.reduce((s,v)=>s+v,0);
      if(sumRequired>totalW){
        fitScale*=Math.max(0.8,totalW/(sumRequired*1.01));
        draft=buildDraft(fitScale);
        sumRequired=draft.required.reduce((s,v)=>s+v,0);
      }
    }
    const {positions,waveInfo,required}=draft;

    // 4. Nominal weights (1.0 single / 1.48 parallel) grow only where the real
    //    radii demand it (R2/R3, and the larger R6/R7 spheres), then distribute the
    //    remaining slack proportionally. Bands always partition [b.left, b.right].
    const weights=waveInfo.map(info=>info.slotCount===2?WAVE_PARALLEL_WEIGHT:WAVE_SINGLE_WEIGHT);
    let bandWidths;
    if(sumRequired>totalW){
      bandWidths=required.map(v=>v*totalW/sumRequired);
    }else{
      for(let iter=0;iter<18;iter++){
        const unit=totalW/weights.reduce((s,v)=>s+v,0);
        let changed=false;
        weights.forEach((w,i)=>{
          const needW=required[i]/unit;
          if(needW>w+1e-6){weights[i]=needW;changed=true;}
        });
        if(!changed)break;
      }
      const unit=totalW/weights.reduce((s,v)=>s+v,0);
      bandWidths=weights.map(w=>w*unit);
    }

    // 5. Lay bands out left→right; each Round N tick/label uses band.centerX.
    const bands=[]; let cursor=b.left;
    waveInfo.forEach((info,i)=>{
      const width=bandWidths[i];
      bands.push({round:info.round,left:cursor,width,right:cursor+width,centerX:cursor+width/2,slotCount:info.slotCount});
      cursor+=width;
    });
    const bandByRound=Object.fromEntries(bands.map(bd=>[bd.round,bd]));
    const x=round=>{
      const bd=bandByRound[round];
      return bd?bd.centerX:b.left+(round+0.5)*totalW/(maxRound+1);
    };

    // 6. Same-wave X positioning: the parallel pair is centred in its band at a fixed
    //    sculptural kiss distance (10–13px overlap), so full-lush bubbles stay framed
    //    and every #ID / μs number is dead-centre with zero clipped digits. #5 parks
    //    dead-centre below the pair for its gentle rim kiss with #7 / #4.
    bands.forEach(bd=>{
      const info=waveInfo[bd.round];
      const centreDist=info.slotCount===2
        ? wavePairCentreDist(info.slotRadii[0],info.slotRadii[1]) : 0;
      info.horiz.forEach(r=>{
        const p=positions[r.id], s=info.slots[r.id];
        if(info.slotCount===2 && s===0) p.cx=p.bubbleX=bd.centerX-centreDist/2;
        else if(info.slotCount===2 && s===1) p.cx=p.bubbleX=bd.centerX+centreDist/2;
        else p.cx=p.bubbleX=bd.centerX;
        p.x=p.cx;
      });
      info.below.forEach(r=>{
        const p=positions[r.id];
        p.cx=p.bubbleX=p.x=bd.centerX;
      });
    });

    return {positions,maxRound,target,min,max,y,x,colStep:totalW/(maxRound+1),bands,bandByRound,xAxisY};
  }
  // Stagnation underlay (#6 / #8 / #9): an exact C1-continuous "organic capsule".
  // True semicircular end caps + cubic Beziers whose handles always share their
  // anchor's Y, so all six joins have a horizontal tangent — ZERO sharp cusps.
  // The waist dips gently (still padding #8 by >=12px) while the taller right lobe
  // hugs the larger #9. Recomputed every rAF frame on lens morph / viewport change.
  function buildStallHullPath(pL,pM,pR) {
    if(!pL || !pR) return {d:'',labelX:0,labelY:0};

    const xL=pL.cx, yL=pL.cy, RL=pL.r+22;
    const xR=pR.cx, yR=pR.cy, RR=pR.r+24;
    const xMid=pM ? pM.cx : (xL+xR)*0.5;
    const yMid=pM ? pM.cy : (yL+yR)/2;
    const RM=Math.max((pM ? pM.r+12 : 0), Math.min(RL,RR)*0.90);

    const topL=yL-RL, botL=yL+RL;
    const topM=yMid-RM, botM=yMid+RM;
    const topR=yR-RR, botR=yR+RR;
    const dx1=(xMid-xL)*0.48, dx2=(xR-xMid)*0.48;

    const f=n=>Number(n.toFixed(2));
    const d=[
      `M ${f(xL)} ${f(topL)}`,
      `C ${f(xL+dx1)} ${f(topL)}, ${f(xMid-dx1)} ${f(topM)}, ${f(xMid)} ${f(topM)}`,
      `C ${f(xMid+dx2)} ${f(topM)}, ${f(xR-dx2)} ${f(topR)}, ${f(xR)} ${f(topR)}`,
      `A ${f(RR)} ${f(RR)} 0 0 1 ${f(xR)} ${f(botR)}`,
      `C ${f(xR-dx2)} ${f(botR)}, ${f(xMid+dx2)} ${f(botM)}, ${f(xMid)} ${f(botM)}`,
      `C ${f(xMid-dx1)} ${f(botM)}, ${f(xL+dx1)} ${f(botL)}, ${f(xL)} ${f(botL)}`,
      `A ${f(RL)} ${f(RL)} 0 0 1 ${f(xL)} ${f(topL)}`,
      'Z'
    ].join(' ');
    const labelX=(xL+xR)/2, labelY=Math.min(topL,topM,topR)-12;
    return {d,labelX,labelY};
  }
  function buildEdgePath(a,p) {
    const mx=(a.cx+p.cx)/2;
    return `M ${a.cx} ${a.cy} C ${mx} ${a.cy}, ${mx} ${p.cy}, ${p.cx} ${p.cy}`;
  }
  function computeLandscapeCallouts(runs,positions,b,w) {
    const lx=b.right+(w<1360?62:80);
    const ends=[['#7','内存与 Ring · 片上驻留复用'],['#9','InCore 调优 · 双缓冲与切分'],['#10','编排与派发 · 分核细化'],['#11','编排与派发 · 尾块快路径'],...runs.filter(r=>r.isCustom).map(r=>[r.id,`${D.AXIS_META[r.axis]?.name||'定向'} · 待采样分支`])].filter(([id])=>positions[id]);
    const allPos=Object.values(positions);
    const items=ends.map(([id,label])=>{
      const p=positions[id];
      const lane=laneForRun(state.runs.find(r=>r.id===id));
      const blockers=allPos.filter(q=>q.id!==id && q.cx>p.cx+p.r*.5 && q.cx-q.r<lx+4);
      let idealY=p.cy;
      blockers.forEach(q=>{
        if(Math.abs(idealY-q.cy)<q.r+18){
          idealY=p.cy<=q.cy?Math.min(idealY,q.cy-q.r-18):Math.max(idealY,q.cy+q.r+18);
        }
      });
      return {id,label,p,lane,blockers,idealY,labelY:idealY};
    }).sort((a,c)=>a.idealY-c.idealY);
    const gap=34; let prior=b.top-44;
    items.forEach(a=>{a.labelY=Math.max(a.idealY,prior+gap);prior=a.labelY;});
    if(items.length && items.at(-1).labelY>b.bottom+34){
      const shift=items.at(-1).labelY-(b.bottom+34);
      items.forEach(a=>a.labelY-=shift);
    }
    items.forEach(a=>{
      const startX=a.p.cx+a.p.r+5, startY=a.p.cy;
      const hitBlockers=a.blockers.filter(q=>startY>=q.cy-q.r-10 && startY<=q.cy+q.r+10).sort((u,v)=>u.cx-v.cx);
      let elbowX=Math.max(startX+10,b.right+56);
      if(hitBlockers.length){
        elbowX=Math.max(startX+8,Math.min(elbowX,hitBlockers[0].cx-hitBlockers[0].r-14));
      }
      a.lx=lx;a.startX=startX;a.startY=startY;a.elbowX=elbowX;
      a.d=Math.abs(startY-a.labelY)<1?`M ${startX} ${startY} H ${lx+6}`:`M ${startX} ${startY} L ${elbowX} ${a.labelY} H ${lx+6}`;
    });
    return items;
  }
  function createLandscapeNodeState(nodesLayer,r,p,{selected,entering}) {
    const radius=p.r, cx=p.cx, cy=p.cy, wave=Math.max(0,r.round??0);
    const base=WAVE_RADII[Math.min(wave,WAVE_RADII.length-1)];
    const tWave=Math.min(1,wave/7), rScale=radius/base;
    const tuckScale=p.tuckScale||1;
    const idFontSize=Math.round((11+tWave*4)*rScale*tuckScale*10)/10;
    const valFontSize=Math.round((12+tWave*6)*rScale*tuckScale*10)/10;
    const tuckX=p.tuckNudgeX||0, tuckY=p.tuckNudgeY||0;
    const idX=tuckX, valX=tuckX*0.75;
    const idY=-(valFontSize*.36)+tuckY, valY=valFontSize*.92+tuckY;
    const reading=formatLandscapeReading(r,activeMetric);
    const detail=getLandscapeHoverDetail(r,activeMetric);
    const adopted=isAdoptedChampion(r);
    const color=runColor(r);
    const hoverR=landscapeHoverR(radius);
    const detailScale=Math.max(1,Math.min(1.14,hoverR/86));
    const status=r.isRunning?' · 待采样':!r.buildOk||!r.testsOk?' · 失败':adopted?' · 采纳':'';
    const restAlpha=isPrunedRun(r)?.40:1;

    // Zero CSS transform on SVG node: every child uses exact SVG attributes (cx, cy, x, y, r).
    const g=svgEl('g',{
      class:'canvas-node landscape-bubble'+(r.isRunning?' is-pending':''),
      'data-run-id':r.id,
      tabindex:0,
      role:'button',
      'aria-label':`${r.id} ${r.shortLabel||''} ${reading}${status}${isPrunedRun(r)?' · 路径已剪枝':''}`,
      'aria-pressed':String(selected)
    },nodesLayer);

    const hitEl=svgEl('circle',{cx,cy,r:Math.max(radius,12),fill:'transparent',stroke:'none',class:'bubble-hit'},g);
    const pulseEl=adopted?svgEl('circle',{cx,cy,r:radius,fill:'none',stroke:'var(--ss-pass)','stroke-width':1.6,opacity:0,class:'bubble-champion-pulse'},g):null;
    const discEl=svgEl('circle',{cx,cy,r:entering?0:radius,fill:landscapeFill(r,adopted,wave),opacity:entering?0:restAlpha,class:'bubble-disc'},g);

    // Subtle geometric micro-accent inside expanded focus circle (opacity 0.08 at full hover)
    const decorGroup=svgEl('g',{class:'bubble-hover-decor',opacity:0},g);
    const decorRing=svgEl('circle',{cx,cy,r:radius*0.8,fill:'none','stroke-width':1,'stroke-dasharray':'2 4'},decorGroup);
    const decorDot=svgEl('circle',{cx:cx-radius*0.34,cy:cy-radius*0.16,r:7,fill:'none','stroke-width':1},decorGroup);
    const decorRect=svgEl('rect',{x:cx+radius*0.24,y:cy-radius*0.18,width:11,height:11,rx:1.5,fill:'none','stroke-width':1},decorGroup);

    // Default rest compact 2-line label
    const compactGroup=svgEl('g',{class:'node-compact-label',opacity:entering?0:restAlpha},g);
    const idText=adopted?`✓ ${r.id}`:r.id==='#3'?`★ ${r.id}`:r.id;
    const strike=isPrunedRun(r)||isContractInvalidated(r.id)?'line-through':'none';
    const idEl=stageText(compactGroup,cx+idX,cy+idY,idText,{'text-anchor':'middle',fill:'var(--bubble-id-ink)','font-size':idFontSize,'font-weight':550,'text-decoration':strike,class:'bubble-id'});
    const valEl=stageText(compactGroup,cx+valX,cy+valY,reading,{'text-anchor':'middle',fill:'var(--bubble-ink)','font-family':'var(--ss-font)','font-size':valFontSize,'font-weight':700,'text-decoration':strike,class:'bubble-reading'});
    // Restrained micro-tag below the sphere: v3-invalidated runs (#7 / #10) keep the reason visible at rest.
    if(isContractInvalidated(r.id))stageText(compactGroup,cx+tuckX*0.5,cy+radius+13,'v3 失效',{'text-anchor':'middle',fill:C.regress,'font-size':9,'font-family':'inherit',class:'bubble-v3-tag'});

    const tagGroup=svgEl('g',{class:'ls-chain-step',opacity:0,'pointer-events':'none'},g);
    const tagBg=svgEl('circle',{r:8.5,fill:'var(--ss-bg)',stroke:'var(--ss-text-muted)','stroke-width':1},tagGroup);
    const tagTx=stageText(tagGroup,0,0,'',{'text-anchor':'middle',fill:'var(--ss-text)','font-size':10,'font-family':'var(--ss-font)'});

    // Expanded 3-tier hover detail (crossfades in on hover) — scales with the lush hover radius.
    const detailGroup=svgEl('g',{class:'node-hover-detail',opacity:0},g);
    const kickerEl=stageText(detailGroup,cx,cy-30*detailScale,detail.kicker,{'text-anchor':'middle','font-family':'var(--ss-font)','font-size':(11*detailScale).toFixed(1),'font-weight':550,class:'bubble-detail-kicker'});
    const dividerEl=svgEl('line',{x1:cx-13*detailScale,x2:cx+13*detailScale,y1:cy-19*detailScale,y2:cy-19*detailScale,class:'bubble-hover-divider'},detailGroup);
    const heroEl=stageText(detailGroup,cx,cy+4*detailScale,detail.hero,{'text-anchor':'middle','font-family':'var(--ss-font)','font-size':(18*detailScale).toFixed(1),'font-weight':700,class:'bubble-detail-hero'});
    const subEl=stageText(detailGroup,cx,cy+21*detailScale,detail.sub,{'text-anchor':'middle','font-family':'var(--ss-font)','font-size':(10.5*detailScale).toFixed(1),'font-weight':500,class:'bubble-detail-sub'});
    const ctaEl=stageText(detailGroup,cx,cy+39*detailScale,detail.cta,{'text-anchor':'middle','font-family':'var(--ss-font)','font-size':(9.5*detailScale).toFixed(1),'font-weight':500,class:'bubble-detail-cta'});

    g.addEventListener('click',e=>selectStageRun(r,e));
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectStageRun(r,e);}});
    g.addEventListener('pointerenter',()=>setLandscapeHover(r.id));
    g.addEventListener('pointerleave',()=>clearLandscapeHoverIfMatch(r.id));
    g.addEventListener('focus',()=>setLandscapeHover(r.id));
    g.addEventListener('blur',()=>clearLandscapeHoverIfMatch(r.id));

    return {
      id:r.id,run:r,wave,color,missing:p.missing,adopted,isPending:Boolean(r.isRunning),
      baseCx:cx,baseCy:cy,baseR:radius,hoverR,
      detailKickerY:-30*detailScale,detailDividerY:-19*detailScale,detailDivHalf:13*detailScale,
      detailHeroY:4*detailScale,detailSubY:21*detailScale,detailCtaY:39*detailScale,
      curCx:cx,curCy:cy,curR:entering?0:radius,
      restAlpha,curAlpha:entering?0:restAlpha,
      curCompactAlpha:entering?0:1,curDetailAlpha:0,
      idX,valX,idY,valY,idFontSize,valFontSize,tagGroup,tagBg,tagTx,curTag:0,
      enterDelay:Math.min(wave,10)*50,enterDur:360,entered:!entering,
      g,hitEl,discEl,pulseEl,
      decorGroup,decorRing,decorDot,decorRect,
      compactGroup,idEl,valEl,
      detailGroup,kickerEl,dividerEl,heroEl,subEl,ctaEl
    };
  }
  function drawStageNode(root,r,p,{compact=false,dim=false}={}) {
    const selected=isRunSelected(r);
    const g=svgEl('g',{transform:`translate(${p.x},${p.y})`,class:'canvas-node',tabindex:0,role:'button','aria-label':`${r.id} ${r.shortLabel||''} ${numeric(r)?r.p0Latency+' μs':'无耗时读数'}${isPrunedRun(r)?' · 路径已剪枝':''}`,opacity:dim?.22:isPrunedRun(r)?.5:1},root);
    svgEl('circle',{r:compact?8:10,fill:runColor(r),stroke:'none'},g);
    if(!r.buildOk||!r.testsOk)stageText(g,0,4,'×',{'text-anchor':'middle',fill:'var(--ss-bg)','font-size':16});
    else if(r.id==='#11'&&!r.isRunning)stageText(g,0,4,'✓',{'text-anchor':'middle',fill:'var(--ss-bg)','font-size':13});
    else if(r.isRunning)stageText(g,0,4,'?',{'text-anchor':'middle',fill:'var(--ss-bg)','font-size':12});
    const near=Object.entries(stagePositions).filter(([id,q])=>id!==r.id && Math.abs(q.x-p.x)<12 && Math.abs(q.y-p.y)<76);
    const lower=near.some(([,q])=>q.y<p.y), upper=!lower&&near.length>0;
    stageText(g,0,compact?-16:lower?27:upper?-38:-20,r.id,{'text-anchor':'middle',fill:C.text,'font-size':12,'font-weight':600,'text-decoration':isPrunedRun(r)?'line-through':selected?'underline':'none'});
    if(!compact)stageText(g,0,lower?44:upper?-22:29,measure(r,activeMetric)==null?'无读数':activeMetric==='speedup'?measure(r,activeMetric).toFixed(2)+'×':measure(r,activeMetric).toFixed(activeMetric==='vec'?0:1)+(activeMetric==='vec'?' KB':' μs'),{'text-anchor':'middle','font-size':11});
    g.addEventListener('click',e=>selectStageRun(r,e));
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectStageRun(r,e);}});
    g.addEventListener('pointerenter',e=>showStageTip(r,e));g.addEventListener('pointerleave',()=>{$('demoHoverTip').hidden=true;});
  }
  function showStageTip(r,e) {
    const tip=$('demoHoverTip');tip.textContent=`${r.id} · ${r.shortLabel||r.title} · ${numeric(r)?r.p0Latency.toFixed(1)+' μs':'未获得耗时读数'}`;
    tip.hidden=false;tip.style.left=Math.min(e.clientX+14,innerWidth-310)+'px';tip.style.top=Math.min(e.clientY+14,innerHeight-70)+'px';
  }
  function renderOpenStage() {
    stopLandscapeEngine();
    stopBullseyeEngine();
    const svg=$('stageSvg'), scene=$('scene');if(!svg||!scene)return;
    const w=innerWidth,h=innerHeight;stageSize={w,h};svg.setAttribute('viewBox',`0 0 ${w} ${h}`);scene.innerHTML='';stagePositions={};
    $('canvasMain').dataset.scheme=state.canvasScheme;
    $('bullseyeGateBar').hidden=state.canvasScheme!=='bullseye';
    if(state.canvasScheme==='landscape')drawLandscape(scene,w,h);
    else if(state.canvasScheme==='bullseye'){lastLandscapeSnapshot=null;drawBullseye(scene,w,h);}
    else {lastLandscapeSnapshot=null;drawSwimlane(scene,w,h);}
    renderInteractiveLegend();applyCanvasSpotlight();
    updateStageCamera();renderStageControls();renderCompareFloatBar();
    $('canvasMain').classList.toggle('is-marquee-mode',state.multiSelectMode);
  }
  function plotBounds(w,h) {
    // Extra breathing room around the enlarged sculptural spheres and the organic stall underlay.
    const left=w<700?62:118;
    const right=w-(w<1000?146:w<1360?262:310);
    const top=w<700?252:264;
    const bottom=Math.max(352,h-(h<840?252:266));
    return {left,right,top,bottom};
  }
  function drawLandscape(root,w,h) {
    buildLandscapeGradients();
    const b=plotBounds(w,h);
    const layout=computeLandscapeLayout(state.runs,b,activeMetric,h);
    const {positions,maxRound,target,y,x,colStep,bandByRound,xAxisY}=layout;
    stagePositions=positions;
    const shouldReplay=landscapeReplayNeeded && !landscapeMorphPending && !prefersReducedMotion();
    const shouldMorph=landscapeMorphPending && Boolean(lastLandscapeSnapshot) && !prefersReducedMotion();
    const prevSnapshot=shouldMorph?lastLandscapeSnapshot:null;
    landscapeReplayNeeded=false;
    landscapeMorphPending=false;

    // Explicit Z-order layers: Wave Bands -> Axes -> Axis Drop -> Stagnation Hull -> Edges -> Business Overlays -> Whiskers -> Callouts -> Nodes (topmost)
    const bandsLayer=svgEl('g',{class:'landscape-bands-layer'},root);
    const axesLayer=svgEl('g',{class:'landscape-axes-layer'},root);
    const axisDropLayer=svgEl('g',{class:'landscape-axis-drop',opacity:0},root);
    const stallLayer=svgEl('g',{class:'landscape-stall-layer'},root);
    const edgesLayer=svgEl('g',{class:'landscape-edges-layer'},root);
    const overlayLayer=svgEl('g',{class:'landscape-business-layer'},root);
    const whiskersLayer=svgEl('g',{class:'landscape-whiskers-layer'},root);
    const calloutsLayer=svgEl('g',{class:'landscape-callouts-layer'},root);
    const nodesLayer=svgEl('g',{class:'landscape-nodes-layer'},root);

    const ticks=activeMetric==='vec'?[0,64,128,192,256]:activeMetric==='speedup'?[1,1.5,2,2.5]:[0,100,200,300,400,500];
    stageText(axesLayer,b.left,b.top-22,activeMetric==='vec'?'片上 Vec 占用 · KB':activeMetric==='speedup'?'相对 #0 加速比 · ×':'端到端耗时 · μs',{fill:C.text,'font-size':12});
    ticks.forEach(v=>{
      stageLine(axesLayer,b.left,y(v),b.right,y(v),{'stroke-dasharray':'2 6',opacity:.5});
      stageText(axesLayer,b.left-34,y(v)+4,activeMetric==='speedup'?v.toFixed(1):String(v),{'text-anchor':'end'});
    });
    const xLabelY=b.bottom+(h<840?60:68);
    stageLine(axesLayer,b.left,xAxisY,b.right,xAxisY,{opacity:.32});
    const xTickEls={}, waveBandEls={};
    for(let round=0;round<=maxRound;round++) {
      const band=bandByRound[round];
      const rx=band.centerX; // x(round) — exact same computed centre
      waveBandEls[round]=svgEl('rect',{
        x:band.left.toFixed(2),
        y:b.top.toFixed(2),
        width:band.width.toFixed(2),
        height:(xAxisY-b.top).toFixed(2),
        class:'landscape-wave-band',
        'data-round':String(round),
        'data-parity':round%2===1?'odd':'even'
      },bandsLayer);
      stageLine(axesLayer,rx,xAxisY-3,rx,xAxisY+3,{opacity:.45});
      xTickEls[round]=stageText(axesLayer,rx,xLabelY,round===0?'R0 基线':`Round ${round}`,{'text-anchor':'middle',class:'landscape-x-tick'});
    }
    const targetY=y(target);
    const targetHatchH=activeMetric==='vec'?0:Math.max(0,targetY-b.top);
    const targetZoneRect=svgEl('rect',{
      x:b.left.toFixed(2),
      y:b.top.toFixed(2),
      width:(b.right-b.left).toFixed(2),
      height:targetHatchH.toFixed(2),
      fill:'url(#targetZoneHatch)',
      opacity:targetHatchH>0.5?'1':'0',
      class:'ls-target-zone-hatch'
    },bandsLayer);
    const targetLine=stageLine(axesLayer,b.left,targetY,b.right,targetY,{stroke:activeMetric==='vec'?C.regress:C.adopted,'stroke-dasharray':'6 6',opacity:.72});
    const targetLabel=stageText(axesLayer,b.left+12,targetY-12,activeMetric==='vec'?`容量上限 ${target} KB`:`${state.contract.version} 耗时目标 ${D.getTargetLatencyUs(state.contract).toFixed(1)} μs · ${(482/D.getTargetLatencyUs(state.contract)).toFixed(2)}×`,{'text-anchor':'start',fill:activeMetric==='vec'?C.regress:C.adopted});

    // Dedicated vertical dashed drop-line + X-axis highlight bar + left Y-axis tick dot
    const dropLine=svgEl('line',{x1:0,y1:0,x2:0,y2:0,'stroke-dasharray':'3 3','stroke-width':1.5,class:'axis-drop-line'},axisDropLayer);
    const dropBar=svgEl('line',{x1:0,y1:xAxisY,x2:0,y2:xAxisY,'stroke-width':2.5,'stroke-linecap':'round',class:'axis-drop-bar'},axisDropLayer);
    const dropYDot=svgEl('circle',{cx:b.left,cy:0,r:3,opacity:0,class:'axis-drop-ydot'},axisDropLayer);

    let stallPath=null, stallLabel=null;
    if(positions['#6'] && positions['#8'] && positions['#9']) {
      const hull=buildStallHullPath(positions['#6'],positions['#8'],positions['#9']);
      stallPath=svgEl('path',{d:hull.d,fill:'url(#ls-stall)',stroke:'none'},stallLayer);
      stallLabel=stageText(stallLayer,hull.labelX,hull.labelY,'停滞 · #6 / #8 / #9 样本包络重叠',{'text-anchor':'middle',fill:'var(--ss-warning)','font-size':10});
    }

    const edges=[];
    state.runs.forEach(r=>{
      const a=positions[r.parentId], p=positions[r.id]; if(!a||!p)return;
      const isDashed=p.missing||r.isRunning||isPrunedRun(r);
      const initOp=shouldReplay?0:(isPrunedRun(r)?0.22:0.72);
      const edgeEl=svgEl('path',{d:buildEdgePath(a,p),fill:'none',stroke:runColor(r),'stroke-width':1.8,'stroke-dasharray':isDashed?'4 5':'none',opacity:initOp,class:'landscape-edge','data-from':r.parentId,'data-to':r.id},edgesLayer);
      edges.push({el:edgeEl,from:r.parentId,to:r.id,curOpacity:initOp,wave:r.round??0,isDashed,isPruned:isPrunedRun(r)});
    });

    // Business overlays native to 演进地形: rollback arcs -> epoch curtain -> expert diamonds.
    const rollbackLayer=svgEl('g',{class:'landscape-rollback-layer'},overlayLayer);
    const curtainLayer=svgEl('g',{class:'landscape-curtain-layer'},overlayLayer);
    const humanLayer=svgEl('g',{class:'ls-interventions-top'},root);
    const breadcrumb=stageText(root,b.left+136,b.top-22,'',{'text-anchor':'start','font-size':11,class:'ls-breadcrumb',opacity:0});

    const rollbackRefs=[];
    state.runs.forEach(r=>{
      if(!r.rollbackTo||!positions[r.id]||!positions[r.rollbackTo])return;
      const g=svgEl('g',{class:'ls-rollback'},rollbackLayer);
      const path=svgEl('path',{d:'',fill:'none',stroke:C.regress,'stroke-width':1.3,'stroke-dasharray':'4 3',opacity:.55,'marker-end':'url(#ls-rollback-arrow)'},g);
      const label=stageText(g,0,0,`回退至 ${r.rollbackTo}`,{'text-anchor':'end',fill:C.regress,'font-size':9.5,opacity:0,'font-family':'inherit'});
      rollbackRefs.push({id:r.id,to:r.rollbackTo,g,path,label,curOp:.55,curLabel:0});
    });

    let curtainRef=null;
    if(state.contractEpochX!=null && positions['#10'] && positions['#11']){
      const g=svgEl('g',{class:'ls-curtain'},curtainLayer);
      const l1=stageLine(g,0,0,0,0,{stroke:C.normal,'stroke-width':1,'stroke-dasharray':'6 5',opacity:.55});
      const l2=stageLine(g,0,0,0,0,{stroke:C.normal,'stroke-width':1,'stroke-dasharray':'6 5',opacity:.55});
      const pill=svgEl('g',{class:'ls-curtain-badge',role:'button',tabindex:0,'data-tip':'查看版本流水与约束变更记录'},g);
      const rect=svgEl('rect',{x:0,y:0,width:138,height:22,rx:11,fill:'var(--ss-surface-related)',stroke:C.normal,'stroke-opacity':.35,'stroke-width':1,opacity:.92},pill);
      const txt=stageText(pill,0,0,'约束变更 v1→'+state.contract.version,{'text-anchor':'middle',fill:C.normal,'font-size':10,'font-family':'inherit'});
      const open=()=>openAuditDrawer();
      pill.addEventListener('click',open);
      pill.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
      // Pin the v1→v3 line exactly on the Round 6 / Round 7 band boundary.
      curtainRef={l1,l2,pill,rect,txt,top:b.top-4,bottom:xAxisY,
        curtainX:bandByRound[7]?bandByRound[7].left:(positions['#10'].cx+positions['#11'].cx)/2};
    }

    const humanRefs=[];
    state.humanAnchors.forEach(a=>{
      const target=state.runs.find(r=>r.id===a.nearRunId);
      if(!target||!target.parentId||!positions[target.id]||!positions[target.parentId])return;
      const g=svgEl('g',{class:'ls-human-mark',role:'button',tabindex:0,'data-tip':`◆ ${a.shortLabel} · ${a.nearRunId}`,'aria-label':`专家介入 ${a.shortLabel}`},humanLayer);
      const drop=stageLine(g,0,0,0,0,{stroke:'var(--intervention-ink)','stroke-dasharray':'2 5','stroke-width':1,opacity:.28,'pointer-events':'none'});
      const hit=svgEl('circle',{cx:0,cy:0,r:11,fill:'transparent','pointer-events':'all'},g);
      const diamond=svgEl('path',{d:'',fill:'var(--intervention-ink)',stroke:'var(--ss-bg)','stroke-width':1.8},g);
      const pillH=20;
      const pill=svgEl('rect',{width:76,height:pillH,rx:10,class:'intervention-pill'},g);
      const label=stageText(g,0,0,a.shortLabel,{'text-anchor':'middle',class:'intervention-label','font-size':10,'font-family':'inherit'});
      const textW=typeof label.getComputedTextLength==='function'?label.getComputedTextLength():0;
      const pillW=Math.max(66,Math.ceil((textW>0?textW:a.shortLabel.length*10)+16));
      pill.setAttribute('width',String(pillW));
      const act=()=>activateIntervention(a);
      g.addEventListener('click',act);
      g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act();}});
      humanRefs.push({a,fromId:target.parentId,toId:target.id,g,hit,drop,diamond,pill,label,pillW,pillH,curOp:.95});
    });

    const whiskerRefs=[], nextWhiskers={};
    state.runs.forEach(r=>{
      const p=positions[r.id];
      if(numeric(r)&&r.latencyRangeUs && activeMetric!=='vec') {
        const range=r.latencyRangeUs.map(v=>activeMetric==='speedup'?482/v:v).map(y);
        nextWhiskers[r.id]=range;
        const line=stageLine(whiskersLayer,p.cx,range[0],p.cx,range[1],{stroke:runColor(r),'stroke-width':2.5,opacity:.45});
        const cap0=stageLine(whiskersLayer,p.cx-5,range[0],p.cx+5,range[0],{stroke:runColor(r),opacity:.62});
        const cap1=stageLine(whiskersLayer,p.cx-5,range[1],p.cx+5,range[1],{stroke:runColor(r),opacity:.62});
        whiskerRefs.push({id:r.id,line,cap0,cap1,toY0:range[0],toY1:range[1]});
      }
    });

    const callouts=computeLandscapeCallouts(state.runs,positions,b,w);
    const calloutRefs=[], nextCallouts={};
    callouts.forEach(a=>{
      nextCallouts[a.id]={startX:a.startX,startY:a.startY,elbowX:a.elbowX,labelY:a.labelY,lx:a.lx};
      const cGroup=svgEl('g',{class:'landscape-callout','data-run-id':a.id},calloutsLayer);
      const pathEl=svgEl('path',{d:a.d,fill:'none',stroke:C.muted,'stroke-width':.85,opacity:.68},cGroup);
      const run=state.runs.find(r=>r.id===a.id);
      const lane=a.lane;
      const pillEl=svgEl('rect',{x:(a.lx+7).toFixed(2),y:(a.labelY-10).toFixed(2),width:168,height:20,rx:6,fill:'var(--callout-pill-bg)',stroke:'var(--callout-pill-border)','stroke-width':1,opacity:0,class:'ls-callout-pill'},cGroup);
      const dotEl=svgEl('circle',{cx:(a.lx+6).toFixed(2),cy:a.labelY.toFixed(2),r:3,fill:C.muted,stroke:'var(--ss-bg)','stroke-width':1,opacity:0,class:'ls-callout-dot'},cGroup);
      const textEl=stageText(cGroup,a.lx+14,a.labelY+4,a.id+' '+(w<1400?a.label.split(' · ')[0]:a.label)+(run && isPrunedRun(run)?' · 已剪枝':'')+(lane?' ↗':''),{'font-size':w<1000?9:10});
      const textW=typeof textEl.getComputedTextLength==='function'?textEl.getComputedTextLength():0;
      if(textW>0)pillEl.setAttribute('width',Math.ceil(textW+16));
      if(lane){
        cGroup.setAttribute('role','button');
        cGroup.setAttribute('tabindex','0');
        cGroup.setAttribute('data-tip',`打开「${lane.name}」路径控制 · 剪枝止损 / 恢复分支`);
        cGroup.setAttribute('data-lane-id',lane.id);
        cGroup.style.cursor='pointer';
        const openLane=()=>openLaneControls(lane);
        cGroup.addEventListener('click',openLane);
        cGroup.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openLane();}});
      }
      calloutRefs.push({id:a.id,laneId:lane?.id||run?.laneId||null,axis:run?.axis||lane?.axis||null,group:cGroup,pathEl,pillEl,dotEl,textEl,nextCallout:a,curOpacity:1});
    });

    // Smart default Z-order: OOM/failed bottom -> side-branch siblings middle -> primary evolution lineage (#0,#1,#3,#6,#8,#9,#10,#11) on top.
    const primaryLineage=getAncestryIds('#11');
    const zTier=r=>(!r.buildOk?0:(primaryLineage.has(r.id)||r.isCustom?2:1));
    const orderedRuns=[...state.runs].sort((a,b)=>zTier(a)-zTier(b)||(a.seq??0)-(b.seq??0));
    const nodes={};
    orderedRuns.forEach(r=>{
      const p=positions[r.id];
      nodes[r.id]=createLandscapeNodeState(nodesLayer,r,p,{selected:isRunSelected(r),entering:shouldReplay});
    });

    const nextSnapshot={
      positions:Object.fromEntries(Object.entries(positions).map(([id,p])=>[id,{cx:p.cx,cy:p.cy,r:p.r}])),
      targetY,
      targetHatchH,
      whiskers:nextWhiskers,
      callouts:nextCallouts
    };

    const now=performance.now();
    landscapeEngine={
      rafId:0,
      lastNow:now,
      startTime:now,
      pulseStart:now,
      entering:shouldReplay,
      morph:shouldMorph && prevSnapshot?{prev:prevSnapshot,next:nextSnapshot,t0:now,dur:420}:null,
      hoveredId:null,
      activeCalloutId:null,
      chain:null,breadcrumb,crumbOpacity:0,
      lastHoveredId:null,
      dropAlpha:0,
      dropProgress:0,
      stallOpacity:1,
      whiskersOpacity:1,
      xAxisY,
      plotBounds:b,
      nodesLayer,
      stallLayer,
      whiskersLayer,
      stallPath,
      stallLabel,
      targetZoneRect,
      targetLine,
      targetLabel,
      xTickEls,
      waveBandEls,
      defaultOrder:orderedRuns.map(r=>r.id),
      axisDrop:{group:axisDropLayer,line:dropLine,bar:dropBar,yDot:dropYDot},
      nodes,
      edges,
      whiskerRefs,
      calloutRefs,
      rollbackRefs,
      curtainRef,
      humanRefs
    };
    lastLandscapeSnapshot=nextSnapshot;
    ensureLandscapeLoop();
    $('canvasLegend').innerHTML='<span style="color:var(--primary)">●</span> 正常演进　<span style="color:var(--ss-pass)">●</span> 最终采纳　<span style="color:var(--ss-anomaly)">●</span> 性能回退 / 违例　<span style="color:var(--ss-warning)">▬</span> 停滞<br><small>圆圈随轮次递增 · 悬停原地展开详情并垂落定位至轮次轴 · min–max 样本范围</small>';
  }
  // ---------- Bullseye: editorial astronomical dial (时钟螺旋 & 动态扇区), all motion via rAF SVG attrs ----------
  const BULLSEYE_SECTOR_ORDER = ['incore', 'memory', 'dispatch', 'host'];
  const BULLSEYE_WAVE_RADII = [20, 23, 26, 29, 32, 35, 39, 43, 45];
  let bullseyeEngine = null;
  let lastBullseyeSnapshot = null;

  // Exact cubic-bezier(0.22, 1, 0.36, 1) evaluator for the ~420ms mode morph.
  function cubicBezierEase(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = t => ((ax * t + bx) * t + cx) * t;
    const sy = t => ((ay * t + by) * t + cy) * t;
    const dx = t => (3 * ax * t + 2 * bx) * t + cx;
    return x => {
      let t = x;
      for (let i = 0; i < 6; i++) {
        const err = sx(t) - x;
        if (Math.abs(err) < 1e-4) break;
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= err / d;
      }
      return sy(Math.max(0, Math.min(1, t)));
    };
  }
  const bullseyeEase = cubicBezierEase(0.22, 1, 0.36, 1);

  // Walk parentId back to #0. Returns the ordered chain and the exact ancestor edge set.
  function getPredecessorChain(runId, visibleRuns) {
    const byId = new Map(visibleRuns.map(r => [r.id, r]));
    const chain = [], edges = [];
    let cur = byId.get(runId);
    while (cur) {
      chain.unshift(cur);
      const parent = cur.parentId ? byId.get(cur.parentId) : null;
      if (!parent) break;
      edges.unshift([parent.id, cur.id]);
      cur = parent;
    }
    return {
      chain,
      edges,
      ids: new Set(chain.map(r => r.id)),
      edgeSet: new Set(edges.map(([from, to]) => from + '>' + to))
    };
  }
  function bullseyeNodeRadius(r, dialR) {
    const w = Math.min(BULLSEYE_WAVE_RADII.length - 1, Math.max(0, r.round ?? 0));
    const scale = dialR ? Math.min(1, Math.max(0.76, dialR / 252)) : 1;
    return Math.round(BULLSEYE_WAVE_RADII[w] * scale * 10) / 10;
  }
  function bullseyeSafeFrame(w, h) {
    const gate = $('bullseyeGateBar'), dock = $('composerPopover');
    const gateBottom = gate && !gate.hidden ? gate.getBoundingClientRect().bottom : 112;
    const dockTop = dock ? dock.getBoundingClientRect().top : h - 136;
    const topSafe = Math.max(122, Math.min(gateBottom, 138));
    const bottomSafe = Math.min(h - 30, dockTop - 16);
    const safeH = Math.max(240, bottomSafe - topSafe);
    const cy = (topSafe + bottomSafe) / 2;
    const R = Math.max(120, Math.min(w * 0.34, safeH * 0.455, w / 2 - 118));
    return { cx: w * 0.5, cy, R, topSafe, bottomSafe };
  }
  function bullseyeArrowKind(r) {
    if (r.isRunning) return 'pending';
    if (isAdoptedChampion(r)) return 'green';
    if (runColor(r) === C.regress) return 'red';
    return 'blue';
  }
  function bullseyeEdgeControl(eng, a, b) {
    const dx = b.curCx - a.curCx, dy = b.curCy - a.curCy;
    const len = Math.hypot(dx, dy) || 1;
    const mx = (a.curCx + b.curCx) / 2, my = (a.curCy + b.curCy) / 2;
    // Check if chord passes close to the center core label (cx, cy + 8).
    const coreX = eng.cx, coreY = eng.cy + 8;
    const proj = ((coreX - a.curCx) * dx + (coreY - a.curCy) * dy) / (len * len);
    let qx, qy;
    if (proj > 0.14 && proj < 0.86) {
      const px = a.curCx + dx * proj, py = a.curCy + dy * proj;
      const ox = px - coreX, oy = py - coreY;
      const distCore = Math.hypot(ox, oy);
      if (distCore < 58) {
        const nx = distCore > 2 ? ox / distCore : -dy / len;
        const ny = distCore > 2 ? oy / distCore : dx / len;
        const push = Math.max(28, 72 - distCore);
        qx = mx + nx * push;
        qy = my + ny * push;
      }
    }
    if (qx === undefined) {
      const tx = eng.cx - mx, ty = eng.cy - my, tl = Math.hypot(tx, ty) || 1;
      const bend = Math.min(22, len * 0.15);
      qx = mx + tx / tl * bend;
      qy = my + ty / tl * bend;
    }
    return { qx, qy };
  }
  function bullseyeEdgePath(eng, a, b, isHighlight) {
    const { qx, qy } = bullseyeEdgeControl(eng, a, b);
    const tanX = b.curCx - qx, tanY = b.curCy - qy, tanL = Math.hypot(tanX, tanY) || 1;
    const inset = Math.max(0, b.curR) + (isHighlight ? 9 : 4);
    const ex = b.curCx - (tanX / tanL) * inset;
    const ey = b.curCy - (tanY / tanL) * inset;
    return `M ${a.curCx.toFixed(2)} ${a.curCy.toFixed(2)} Q ${qx.toFixed(2)} ${qy.toFixed(2)} ${ex.toFixed(2)} ${ey.toFixed(2)}`;
  }
  // Exact midpoint of the quadratic edge curve: (P0 + 2*Control + P2) / 4.
  function bullseyeEdgeMidpoint(eng, a, b) {
    const { qx, qy } = bullseyeEdgeControl(eng, a, b);
    return { x: (a.curCx + 2 * qx + b.curCx) / 4, y: (a.curCy + 2 * qy + b.curCy) / 4, qx, qy };
  }
  function buildBullseyeStallPillow(cx, cy, pts, dialR) {
    if (pts.length < 2) return null;
    const sorted = pts.slice().sort((a, b) => a.angle - b.angle);
    const rad = d => d * Math.PI / 180;
    const a0 = sorted[0].angle, aEnd = sorted[sorted.length - 1].angle;
    const span = Math.max(1, aEnd - a0);
    const tMid = sorted.length === 3 ? (sorted[1].angle - a0) / span : 0.5;
    const r0 = sorted[0].rr, r1 = sorted.length === 3 ? sorted[1].rr : (sorted[0].rr + sorted[1].rr) / 2, r2 = sorted[sorted.length - 1].rr;
    const n0 = sorted[0].r, n2 = sorted[sorted.length - 1].r;
    const pad = 15;
    const rAt = t => {
      if (sorted.length < 3) return r0 + (r2 - r0) * t;
      const l0 = ((t - tMid) * (t - 1)) / ((0 - tMid) * (0 - 1));
      const l1 = ((t - 0) * (t - 1)) / ((tMid - 0) * (tMid - 1));
      const l2 = ((t - 0) * (t - tMid)) / ((1 - 0) * (1 - tMid));
      return r0 * l0 + r1 * l1 + r2 * l2;
    };
    const hAt = t => {
      const base = n0 + (n2 - n0) * t + pad;
      const waist = 1 - 0.09 * Math.pow(Math.sin(t * Math.PI * 2), 2);
      return base * waist;
    };

    const steps = 28, capSteps = 10;
    const ring = [];
    // Outer curve from start (#6) to end (#9)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, a = rad(a0 + span * t);
      const rr = rAt(t) + hAt(t);
      ring.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    // Semicircular C1 end-cap around end node (#9)
    const endA = rad(aEnd), endRc = rAt(1), endH = hAt(1);
    const endCx = cx + Math.cos(endA) * endRc, endCy = cy + Math.sin(endA) * endRc;
    for (let i = 1; i < capSteps; i++) {
      const phi = endA + (Math.PI * i) / capSteps;
      ring.push([endCx + Math.cos(phi) * endH, endCy + Math.sin(phi) * endH]);
    }
    // Inner curve from end (#9) back to start (#6)
    for (let i = steps; i >= 0; i--) {
      const t = i / steps, a = rad(a0 + span * t);
      const rr = rAt(t) - hAt(t);
      ring.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    // Semicircular C1 end-cap around start node (#6)
    const startA = rad(a0), startRc = rAt(0), startH = hAt(0);
    const startCx = cx + Math.cos(startA) * startRc, startCy = cy + Math.sin(startA) * startRc;
    for (let i = 1; i < capSteps; i++) {
      const phi = startA + Math.PI + (Math.PI * i) / capSteps;
      ring.push([startCx + Math.cos(phi) * startH, startCy + Math.sin(phi) * startH]);
    }

    // Closed Catmull-Rom -> cubic Bezier for guaranteed C1 smoothness, zero sharp corners
    const n = ring.length, f = v => v.toFixed(2);
    let d = `M ${f(ring[0][0])} ${f(ring[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = ring[(i - 1 + n) % n], p1 = ring[i], p2 = ring[(i + 1) % n], p3 = ring[(i + 2) % n];
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C ${f(c1x)} ${f(c1y)}, ${f(c2x)} ${f(c2y)}, ${f(p2[0])} ${f(p2[1])}`;
    }
    d += ' Z';
    // Place label cleanly between Round 4 and Round 5 outside the arc so it never overlaps Round 4.
    const labelAngle = sorted.length === 3 ? (sorted[1].angle + sorted[2].angle) / 2 : (a0 + aEnd) / 2;
    const labelR = Math.max(dialR + 22, rAt(0.75) + hAt(0.75) + 18);
    return {
      d,
      labelX: cx + Math.cos(rad(labelAngle)) * labelR,
      labelY: cy + Math.sin(rad(labelAngle)) * labelR
    };
  }
  function getBullseyeHoverDetail(r) {
    const axis = r.id === '#0' ? '基线实现' : (D.AXIS_META[r.axis]?.short || '调优方向');
    const kicker = `${r.id} · ${axis}`;
    let hero, sub;
    if (r.isRunning) { hero = '待采样'; sub = '候选分支 · 等待设备回传'; }
    else if (!numeric(r)) { hero = '× OOM'; sub = `Vec ${r.vecKB || 234}KB 越界拦截`; }
    else {
      hero = `${r.p0Latency.toFixed(1)} μs`;
      if (isAdoptedChampion(r)) sub = '6/6 全门禁通过 · 已采纳';
      else if (state.contract.p1GuardrailEnabled && r.p1RegressionPct > state.contract.p1MaxRegressionPct) sub = `泛化 +${r.p1RegressionPct.toFixed(1)}% 违例`;
      else if (r.id === '#4') sub = '精度越界 · 性能回退';
      else if (r.id === '#7') sub = '原位写回 · 性能回退';
      else if (['#6', '#8', '#9'].includes(r.id)) sub = '同半径原地绕圈 · 停滞';
      else if (r.id === '#0') sub = '1.00× · 基线 482 μs';
      else sub = `${(482 / r.p0Latency).toFixed(2)}× · ${r.shortLabel || '收敛推进'}`;
    }
    // Business cues take precedence and bypass the short-label truncation so the reason stays legible.
    let specialCue = null;
    if (isPrunedRun(r)) specialCue = '已剪枝 · 点击恢复';
    else if (isContractInvalidated(r.id)) specialCue = r.id === '#10' ? 'v3 契约失效 · 泛化 +5.5%' : 'v3 契约失效 · 性能回退';
    if (specialCue) sub = specialCue;
    const visualLen = s => [...s].reduce((a, ch) => a + (/[\u3000-\u9fff]/.test(ch) ? 1.8 : 1), 0);
    if (!specialCue && visualLen(sub) > 15) {
      let out = '', w = 0;
      for (const ch of sub) { const cw = /[\u3000-\u9fff]/.test(ch) ? 1.8 : 1; if (w + cw > 14.2) break; out += ch; w += cw; }
      sub = out.trimEnd() + '…';
    }
    const cta = r.id === '#3' ? '曾任 v1 合规最优 · 点击详情' : '点击查看详情';
    return { kicker, hero, sub, cta };
  }
  function ensureBullseyeDefs() {
    buildLandscapeGradients();
    const defs = $('stageDefs');
    if (!defs) return;
    const light = state.theme === 'light';
    const core = svgEl('radialGradient', { id: 'bs-core-glow', cx: '50%', cy: '50%', r: '50%' }, defs);
    svgEl('stop', { offset: '0%', 'stop-color': light ? 'rgba(16,185,129,0.14)' : 'rgba(16,185,129,0.17)' }, core);
    svgEl('stop', { offset: '62%', 'stop-color': light ? 'rgba(16,185,129,0.05)' : 'rgba(16,185,129,0.06)' }, core);
    svgEl('stop', { offset: '100%', 'stop-color': 'rgba(16,185,129,0)' }, core);
    [['bs-arrow-blue', 'var(--primary)'], ['bs-arrow-green', 'var(--ss-pass)'], ['bs-arrow-red', 'var(--ss-anomaly)'], ['bs-arrow-pending', 'var(--bubble-pending-fill)'], ['bs-rollback-arrow', 'var(--ss-anomaly)']].forEach(([id, fill]) => {
      const m = svgEl('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto' }, defs);
      svgEl('path', { d: 'M 0 0 L 10 5 L 0 10 Z', fill }, m);
    });
  }
  function createBullseyeNodeState(layer, r, p, { dim, selected }) {
    const baseR = p.r, cx = p.cx, cy = p.cy, wave = Math.max(0, r.round ?? 0);
    const color = runColor(r), adopted = isAdoptedChampion(r);
    const reading = numeric(r) ? `${Math.round(r.p0Latency)}μs` : r.isRunning ? '待采样' : '× OOM';
    const info = getBullseyeHoverDetail(r);
    const restAlpha = dim ? .22 : isPrunedRun(r) ? .38 : 1;
    const rNorm = Math.max(0, Math.min(1, (baseR - 20) / 25));
    const idFontSize = Math.round((9.5 + rNorm * 3.5) * 10) / 10;
    const metricFontSize = Math.round((10 + rNorm * 5) * 10) / 10;
    const idOffsetY = -Math.max(3, Math.round(baseR * 0.16 * 10) / 10);
    const metricOffsetY = Math.max(8.5, Math.round(baseR * 0.34 * 10) / 10);

    const g = svgEl('g', {
      class: 'canvas-node bs-node' + (r.isRunning ? ' is-pending' : ''),
      'data-run-id': r.id, tabindex: 0, role: 'button',
      'aria-label': `${r.id} ${r.shortLabel || ''} ${reading}${selected ? ' · 当前选中' : ''}`,
      'aria-pressed': String(selected)
    }, layer);
    const hitEl = svgEl('circle', { cx, cy, r: Math.max(baseR, 16), fill: 'transparent', stroke: 'none', class: 'bs-hit' }, g);
    const discEl = svgEl('circle', { cx, cy, r: baseR, fill: landscapeFill(r, adopted, wave), opacity: restAlpha, stroke: 'var(--ss-bg)', 'stroke-width': 1.5, class: 'bs-disc' }, g);
    const needsGuard = adopted || (numeric(r) && r.p0Latency <= 220 && color === C.regress);
    const guardEl = needsGuard ? svgEl('circle', {
      cx, cy, r: baseR + 5, fill: 'none', stroke: adopted ? 'var(--ss-pass)' : 'var(--ss-anomaly)',
      'stroke-width': 1, 'stroke-dasharray': adopted ? 'none' : '2 3', opacity: adopted ? .42 : .75, class: 'bs-guard'
    }, g) : null;

    const compactGroup = svgEl('g', { class: 'bs-compact', opacity: restAlpha }, g);
    const strike = isPrunedRun(r) || isContractInvalidated(r.id) ? 'line-through' : 'none';
    const idEl = stageText(compactGroup, cx, cy + idOffsetY, adopted ? `✓ ${r.id}` : r.id === '#3' ? `★ ${r.id}` : r.id, {
      'text-anchor': 'middle', fill: 'var(--bubble-id-ink)', 'font-size': idFontSize,
      'font-weight': 550, 'text-decoration': strike, class: 'bs-id'
    });
    const metricEl = stageText(compactGroup, cx, cy + metricOffsetY, reading, {
      'text-anchor': 'middle', fill: 'var(--bubble-ink)', 'font-size': metricFontSize, 'font-weight': 700,
      'font-family': 'var(--ss-font)', 'text-decoration': strike, class: 'bs-metric'
    });
    // Tiny v3 cue sits outside the red guard ring so #10 stays legible.
    if (isContractInvalidated(r.id)) stageText(compactGroup, cx, cy + baseR + 17, 'v3 失效', {
      'text-anchor': 'middle', fill: C.regress, 'font-size': 9, 'font-family': 'inherit', class: 'bs-v3-tag'
    });

    const detailGroup = svgEl('g', { class: 'bs-detail', opacity: 0 }, g);
    const kickerEl = stageText(detailGroup, cx, cy - 34, info.kicker, { 'text-anchor': 'middle', 'font-family': 'var(--ss-font)', 'font-size': 11, 'font-weight': 600, fill: 'var(--bubble-ink)', class: 'bs-detail-kicker' });
    const dividerEl = svgEl('line', { x1: cx - 22, x2: cx + 22, y1: cy - 23, y2: cy - 23, stroke: 'var(--bubble-divider)', 'stroke-width': 1, class: 'bs-detail-divider' }, detailGroup);
    const heroEl = stageText(detailGroup, cx, cy + 2, info.hero, { 'text-anchor': 'middle', 'font-family': 'var(--ss-font)', 'font-size': 20, 'font-weight': 700, fill: 'var(--bubble-ink)', class: 'bs-detail-hero' });
    const subEl = stageText(detailGroup, cx, cy + 22, info.sub, { 'text-anchor': 'middle', 'font-family': 'var(--ss-font)', 'font-size': 10.5, 'font-weight': 500, fill: 'var(--bubble-sub-ink)', class: 'bs-detail-sub' });
    const ctaEl = stageText(detailGroup, cx, cy + 41, info.cta, { 'text-anchor': 'middle', 'font-family': 'var(--ss-font)', 'font-size': 9.5, fill: 'var(--bubble-cta-ink)', class: 'bs-detail-cta' });

    // Understated circular editorial step marker tucked at outer shoulder on hover lineage.
    const tagGroup = svgEl('g', { class: 'bs-step-tag', opacity: 0 }, g);
    const tagBg = svgEl('circle', { cx, cy, r: 8, class: 'bs-step-ring' }, tagGroup);
    const tagTx = stageText(tagGroup, cx, cy + 3, String(wave), { 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, class: 'bs-step-num' });

    g.addEventListener('click', e => selectStageRun(r, e));
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectStageRun(r, e); } });
    g.addEventListener('pointerenter', () => setBullseyeHover(r.id));
    g.addEventListener('pointerleave', () => clearBullseyeHoverIfMatch(r.id));
    g.addEventListener('focus', () => setBullseyeHover(r.id));
    g.addEventListener('blur', () => clearBullseyeHoverIfMatch(r.id));

    return {
      id: r.id, run: r, wave, color, adopted, baseR, hoverR: 72, restAlpha, guardBase: adopted ? .42 : .75,
      angle: p.angle, rr: p.rr, idOffsetY, metricOffsetY,
      baseCx: cx, baseCy: cy, curCx: cx, curCy: cy, curR: baseR,
      curAlpha: restAlpha, curCompact: 1, curDetail: 0, curTag: 0,
      g, hitEl, discEl, guardEl, compactGroup, idEl, metricEl,
      detailGroup, kickerEl, dividerEl, heroEl, subEl, ctaEl, tagGroup, tagBg, tagTx
    };
  }
  function applyBullseyeNodeAttrs(n, eng) {
    const cx = n.curCx, cy = n.curCy, r = Math.max(0, n.curR), f = v => v.toFixed(2);
    n.hitEl.setAttribute('cx', f(cx)); n.hitEl.setAttribute('cy', f(cy)); n.hitEl.setAttribute('r', f(Math.max(r, 15)));
    n.discEl.setAttribute('cx', f(cx)); n.discEl.setAttribute('cy', f(cy)); n.discEl.setAttribute('r', f(r));
    n.discEl.setAttribute('opacity', Math.max(0, Math.min(1, n.curAlpha)).toFixed(3));
    if (n.guardEl) {
      n.guardEl.setAttribute('cx', f(cx)); n.guardEl.setAttribute('cy', f(cy));
      n.guardEl.setAttribute('r', f(r + 5));
      n.guardEl.setAttribute('opacity', (Math.max(0, Math.min(1, n.curAlpha)) * Math.max(0, 1 - n.curDetail) * n.guardBase).toFixed(3));
    }
    const compactOp = Math.max(0, Math.min(1, n.curCompact * n.curAlpha));
    n.compactGroup.setAttribute('opacity', compactOp.toFixed(3));
    n.idEl.setAttribute('x', f(cx)); n.idEl.setAttribute('y', f(cy + n.idOffsetY));
    n.metricEl.setAttribute('x', f(cx)); n.metricEl.setAttribute('y', f(cy + n.metricOffsetY));
    const detailOp = Math.max(0, Math.min(1, n.curDetail));
    n.detailGroup.setAttribute('opacity', detailOp.toFixed(3));
    n.kickerEl.setAttribute('x', f(cx)); n.kickerEl.setAttribute('y', f(cy - 34));
    n.dividerEl.setAttribute('x1', f(cx - 22)); n.dividerEl.setAttribute('x2', f(cx + 22));
    n.dividerEl.setAttribute('y1', f(cy - 23)); n.dividerEl.setAttribute('y2', f(cy - 23));
    n.heroEl.setAttribute('x', f(cx)); n.heroEl.setAttribute('y', f(cy + 2));
    n.subEl.setAttribute('x', f(cx)); n.subEl.setAttribute('y', f(cy + 22));
    n.ctaEl.setAttribute('x', f(cx)); n.ctaEl.setAttribute('y', f(cy + 41));
    const tagOp = Math.max(0, Math.min(1, n.curTag * n.curAlpha));
    n.tagGroup.setAttribute('opacity', tagOp.toFixed(3));
    const outA = eng ? Math.atan2(cy - eng.cy, cx - eng.cx) : -Math.PI / 2;
    const shA = outA + (n.id === '#0' ? 1.12 : 0.68); // outer shoulder, clear of R0 基线 & outer labels
    const tagDist = r + 8;
    const tagCx = cx + Math.cos(shA) * tagDist;
    const tagCy = cy + Math.sin(shA) * tagDist;
    n.tagBg.setAttribute('cx', f(tagCx)); n.tagBg.setAttribute('cy', f(tagCy));
    n.tagTx.setAttribute('x', f(tagCx)); n.tagTx.setAttribute('y', f(tagCy + 3.2));
  }
  function buildBullseyeBreadcrumb(eng) {
    const el = eng.breadcrumb;
    el.textContent = '';
    if (!eng.chain) return;
    const compact = eng.chain.chain.length >= 6;
    const lead = svgEl('tspan', { fill: 'var(--ss-text-muted)' }, el);
    lead.textContent = compact ? '前序链路：' : '前序演进路径：';
    eng.chain.chain.forEach((run, i) => {
      const val = numeric(run) ? (compact ? String(Math.round(run.p0Latency)) : `${Math.round(run.p0Latency)}μs`) : (run.isRunning ? '待采样' : 'OOM');
      const label = `${i ? ' → ' : ''}${run.id} ${compact ? val : `(${val})`}`;
      const span = svgEl('tspan', { fill: bullseyeCssColor(run) }, el);
      span.textContent = label;
    });
    if (compact) {
      const unit = svgEl('tspan', { fill: 'var(--ss-text-muted)' }, el);
      unit.textContent = ' μs';
    }
  }
  function bullseyeCssColor(r) {
    if (r.isRunning) return 'var(--bubble-pending-fill)';
    if (isAdoptedChampion(r)) return 'var(--ss-pass)';
    if (runColor(r) === C.regress) return 'var(--ss-anomaly)';
    return 'var(--primary)';
  }
  function clearBullseyeHoverIfMatch(runId) {
    if (bullseyeEngine && bullseyeEngine.hoveredId === runId) setBullseyeHover(null);
  }
  function setBullseyeHover(runId) {
    const eng = bullseyeEngine;
    if (!eng || state.canvasScheme !== 'bullseye') return;
    const next = runId && eng.nodes[runId] ? runId : null;
    if (eng.hoveredId === next) return;
    eng.hoveredId = next;
    eng.chain = next ? getPredecessorChain(next, state.runs) : null;
    if (next) {
      if (eng.nodesLayer.lastElementChild !== eng.nodes[next].g) eng.nodesLayer.appendChild(eng.nodes[next].g);
      const tip = $('demoHoverTip'); if (tip) tip.hidden = true;
      eng.chain.chain.forEach((run, idx) => {
        const node = eng.nodes[run.id];
        if (node) node.tagTx.textContent = String(idx);
      });
      buildBullseyeBreadcrumb(eng);
    } else {
      eng.breadcrumb.textContent = '';
    }
    // Sync wave label highlight (时钟螺旋) & outer sector arc highlight (动态扇区).
    const focusNode = next ? eng.nodes[next] : null;
    const focusColor = focusNode ? bullseyeCssColor(focusNode.run) : null;
    Object.entries(eng.waveLabels || {}).forEach(([wk, el]) => {
      const w = Number(wk), active = focusNode && focusNode.wave === w;
      el.setAttribute('fill', active ? focusColor : (w === 0 ? C.adopted : C.muted));
      el.setAttribute('font-weight', active ? '700' : (w === 0 ? '600' : '400'));
      el.setAttribute('opacity', focusNode ? (active ? '1' : '0.45') : '1');
    });
    Object.entries(eng.sectorArcs || {}).forEach(([key, el]) => {
      const active = focusNode && focusNode.id !== '#0' && focusNode.run.axis === key;
      el.setAttribute('stroke', active ? focusColor : eng.sectorArcRestStroke);
      el.setAttribute('stroke-width', active ? '3.5' : '3');
      el.setAttribute('opacity', focusNode ? (active ? '0.92' : '0.18') : '1');
    });
    const sectorActiveFill = focusNode ? sectorLabelActiveFill(focusNode.run) : null;
    Object.entries(eng.sectorLabels || {}).forEach(([key, el]) => {
      const active = focusNode && focusNode.id !== '#0' && focusNode.run.axis === key;
      if (focusNode) {
        el.setAttribute('fill', active ? sectorActiveFill : 'var(--ss-text-secondary)');
        el.setAttribute('font-weight', active ? '700' : '400');
        el.setAttribute('font-size', active ? '11.5' : '10.5');
        if (active) el.setAttribute('letter-spacing', '0.02em');
        else el.removeAttribute('letter-spacing');
        el.setAttribute('opacity', active ? '1' : '0.25');
        el.classList.toggle('is-sector-active', Boolean(active));
      } else {
        el.setAttribute('fill', 'var(--ss-text-secondary)');
        el.setAttribute('font-weight', '400');
        el.setAttribute('font-size', '10.5');
        el.removeAttribute('letter-spacing');
        el.setAttribute('opacity', '1');
        el.classList.remove('is-sector-active');
      }
    });
    syncLegendAxisHover(focusNode ? focusNode.run : null);
    ensureBullseyeLoop();
  }
  function stopBullseyeEngine() {
    if (bullseyeEngine && bullseyeEngine.rafId) cancelAnimationFrame(bullseyeEngine.rafId);
    bullseyeEngine = null;
  }
  function ensureBullseyeLoop() {
    const eng = bullseyeEngine;
    if (!eng) return;
    if (prefersReducedMotion()) { stepBullseyeEngine(performance.now(), true); return; }
    if (!eng.rafId) { eng.lastNow = performance.now(); eng.rafId = requestAnimationFrame(bullseyeTick); }
  }
  function bullseyeTick(now) {
    const eng = bullseyeEngine;
    if (!eng) return;
    eng.rafId = 0;
    if (stepBullseyeEngine(now, false) && bullseyeEngine === eng) eng.rafId = requestAnimationFrame(bullseyeTick);
  }
  function stepBullseyeEngine(now, snap) {
    const eng = bullseyeEngine;
    if (!eng) return false;
    const dt = snap ? 1 : Math.min(.05, Math.max(.001, (now - (eng.lastNow || now)) / 1000));
    eng.lastNow = now;
    const lerp = (a, b, k) => a + (b - a) * k;
    let active = false;

    // 1. Mode A <-> Mode B polar morph (cx, cy, r only; zero CSS transforms).
    if (eng.morph) {
      const m = eng.morph;
      const raw = snap ? 1 : Math.min(1, (now - m.t0) / m.dur);
      const k = bullseyeEase(raw);
      Object.values(eng.nodes).forEach(n => {
        const p0 = m.prev.positions[n.id] || m.next.positions[n.id], p1 = m.next.positions[n.id];
        n.baseCx = lerp(p0.cx, p1.cx, k); n.baseCy = lerp(p0.cy, p1.cy, k); n.baseR = lerp(p0.r, p1.r, k);
        n.curCx = n.baseCx; n.curCy = n.baseCy; n.curR = n.baseR;
      });
      eng.spiralDecor.setAttribute('opacity', lerp(m.prev.mode === 'spiral' ? 1 : 0, m.next.mode === 'spiral' ? 1 : 0, k).toFixed(3));
      eng.sectorDecor.setAttribute('opacity', lerp(m.prev.mode === 'sectors' ? 1 : 0, m.next.mode === 'sectors' ? 1 : 0, k).toFixed(3));
      if (raw >= 1) eng.morph = null; else active = true;
    }

    // 2. Node choreography: focus expands to ~72px, ancestors stay readable with shoulder step markers, unrelated recede to 5.5px dots.
    const hov = eng.hoveredId, chain = eng.chain;
    const kNode = snap ? 1 : 1 - Math.exp(-dt * 15);
    const kText = snap ? 1 : 1 - Math.exp(-dt * 18);
    Object.values(eng.nodes).forEach(n => {
      const isFocus = hov === n.id;
      const onChain = Boolean(chain && chain.ids.has(n.id));
      const targetR = isFocus ? n.hoverR : hov ? (onChain ? n.baseR : 5.5) : n.baseR;
      const targetAlpha = isFocus ? 1 : hov ? (onChain ? 1 : .32) : n.restAlpha;
      const targetCompact = hov ? (isFocus ? 0 : onChain ? 1 : 0) : 1;
      const targetDetail = isFocus ? 1 : 0;
      const targetTag = Boolean(onChain && !isFocus);
      n.curCx = n.baseCx; n.curCy = n.baseCy;
      n.curR = lerp(n.curR, targetR, kNode);
      n.curAlpha = lerp(n.curAlpha, targetAlpha, kNode);
      n.curCompact = lerp(n.curCompact, targetCompact, kText);
      n.curDetail = lerp(n.curDetail, targetDetail, kText);
      n.curTag = lerp(n.curTag, targetTag ? 1 : 0, kText);
      if (Math.abs(n.curR - targetR) < .05) n.curR = targetR; else active = true;
      if (Math.abs(n.curAlpha - targetAlpha) < .005) n.curAlpha = targetAlpha; else active = true;
      if (Math.abs(n.curCompact - targetCompact) < .005) n.curCompact = targetCompact; else active = true;
      if (Math.abs(n.curDetail - targetDetail) < .005) n.curDetail = targetDetail; else active = true;
      if (Math.abs(n.curTag - (targetTag ? 1 : 0)) < .005) n.curTag = targetTag ? 1 : 0; else active = true;
      applyBullseyeNodeAttrs(n, eng);
    });

    // 3. Edges: rest tailored per mode (tapered spiral / quiet cross-sector wisps) -> illuminated 0.92 lineage with arrowheads.
    const kFade = snap ? 1 : 1 - Math.exp(-dt * 15);
    eng.edges.forEach(edge => {
      const a = eng.nodes[edge.from], b = eng.nodes[edge.to];
      const onPath = Boolean(hov && chain && chain.edgeSet.has(edge.from + '>' + edge.to));
      if (a && b) edge.el.setAttribute('d', bullseyeEdgePath(eng, a, b, onPath));
      const targetOp = hov ? (onPath ? .92 : .06) : edge.restOp;
      const targetW = onPath ? 2.2 : edge.restW;
      edge.curOp = lerp(edge.curOp, targetOp, kFade);
      if (Math.abs(edge.curOp - targetOp) < .005) edge.curOp = targetOp; else active = true;
      edge.el.setAttribute('opacity', edge.curOp.toFixed(3));
      edge.el.setAttribute('stroke-width', String(targetW));
      edge.el.setAttribute('stroke-dasharray', onPath ? (edge.isStatusDashed ? '4 5' : 'none') : edge.restDash);
      edge.el.setAttribute('marker-end', onPath ? `url(#bs-arrow-${edge.kind})` : 'none');
    });

    // 3b. Business overlays follow the live polar geometry (including the 420ms morph).
    const radialUnit = (x, y) => {
      const l = Math.hypot(x, y) || 1;
      return { x: x / l, y: y / l };
    };
    eng.rollbackRefs.forEach(ref => {
      const a = eng.nodes[ref.id], b = eng.nodes[ref.to];
      if (a && b) {
        const ctl = bullseyeEdgeMidpoint(eng, a, b);
        const outward = radialUnit(ctl.x - eng.cx, ctl.y - eng.cy);
        const qx = ctl.qx + outward.x * 46, qy = ctl.qy + outward.y * 46;
        const startDir = radialUnit(qx - a.curCx, qy - a.curCy);
        const sx = a.curCx + startDir.x * (a.curR + 4), sy = a.curCy + startDir.y * (a.curR + 4);
        const endDir = radialUnit(b.curCx - qx, b.curCy - qy);
        const ex = b.curCx - endDir.x * (b.curR + 6), ey = b.curCy - endDir.y * (b.curR + 6);
        ref.path.setAttribute('d', `M ${sx.toFixed(2)} ${sy.toFixed(2)} Q ${qx.toFixed(2)} ${qy.toFixed(2)} ${ex.toFixed(2)} ${ey.toFixed(2)}`);
        const mx = (a.curCx + 2 * qx + ex) / 4, my = (a.curCy + 2 * qy + ey) / 4;
        const labelDir = radialUnit(mx - eng.cx, my - eng.cy);
        ref.label.setAttribute('x', (mx + labelDir.x * 15).toFixed(2));
        ref.label.setAttribute('y', (my + labelDir.y * 15).toFixed(2));
      }
      const isHover = hov === ref.id;
      const targetOp = isHover ? .95 : (hov ? .10 : .35);
      ref.curOp = lerp(ref.curOp, targetOp, kFade);
      if (Math.abs(ref.curOp - targetOp) < .005) ref.curOp = targetOp; else active = true;
      ref.g.setAttribute('opacity', ref.curOp.toFixed(3));
      ref.path.setAttribute('stroke-width', isHover ? '2' : '1.2');
      const targetLabel = isHover ? 1 : 0;
      ref.curLabel = lerp(ref.curLabel, targetLabel, kFade);
      if (Math.abs(ref.curLabel - targetLabel) < .005) ref.curLabel = targetLabel; else active = true;
      ref.label.setAttribute('opacity', ref.curLabel.toFixed(3));
    });

    eng.humanRefs.forEach(m => {
      const a = eng.nodes[m.fromId], b = eng.nodes[m.toId];
      if (a && b) {
        const mid = bullseyeEdgeMidpoint(eng, a, b);
        const dir = radialUnit(mid.x-eng.cx,mid.y-eng.cy);
        let mx=mid.x,my=mid.y;
        if(!eng.isSpiral){
          // Two clear sides of the core, outside all live node discs including hover expansion.
          const fork=m.toId==='#11';
          mx=fork?eng.cx-84:eng.cx+90;
          my=fork?eng.cy+4:eng.cy+28;
        }
        const size=eng.isSpiral?6:7;
        m.diamond.setAttribute('d', `M ${mx} ${my-size} l ${size} ${size} ${-size} ${size} ${-size} ${-size} Z`);
        m.hit.setAttribute('cx',mx);m.hit.setAttribute('cy',my);
        const lx=eng.isSpiral?mx+dir.x*18:mx,ly=eng.isSpiral?my+dir.y*18:my-19;
        m.label.setAttribute('x',lx);m.label.setAttribute('y',ly);
        if(m.pill){m.pill.setAttribute('x',lx-50);m.pill.setAttribute('y',ly-15);}
        if(m.stem)m.stem.setAttribute('d',`M ${mx} ${my} L ${mid.x} ${mid.y}`);

      }
      const onPredecessorChain = Boolean(chain && chain.ids.has(m.fromId) && chain.ids.has(m.toId));
      let targetOp;
      if (eng.isSpiral) targetOp = !hov ? .95 : (onPredecessorChain ? .95 : .14);
      else {
        const crossTrail = hov === '#10' || hov === '#11';
        targetOp = !hov ? .88 : ((crossTrail || onPredecessorChain) ? 1 : .22);
      }
      m.curOp = lerp(m.curOp, targetOp, kFade);
      if (Math.abs(m.curOp - targetOp) < .005) m.curOp = targetOp; else active = true;
      m.g.setAttribute('opacity', m.curOp.toFixed(3));
      // 动态扇区 keeps labels poised at rest and crisp only when the cross-sector trail is lit.
      m.label.setAttribute('opacity','1');
    });

    const cr = eng.contractRef;
    if (cr) {
      const ca = Math.cos(cr.angleRad), sa = Math.sin(cr.angleRad), px = -sa, py = ca;
      if (cr.spiral) {
        const r0 = eng.rTarget * 0.72, r1 = eng.R;
        [[cr.l1, -1.5], [cr.l2, 1.5]].forEach(([line, off]) => {
          line.setAttribute('d', `M ${(eng.cx + ca * r0 + px * off).toFixed(2)} ${(eng.cy + sa * r0 + py * off).toFixed(2)} L ${(eng.cx + ca * r1 + px * off).toFixed(2)} ${(eng.cy + sa * r1 + py * off).toFixed(2)}`);
        });
      } else {
        const a=eng.nodes['#10'],b=eng.nodes['#11'];
        const mid=bullseyeEdgeMidpoint(eng,a,b);
        const tangent=radialUnit(b.curCx-a.curCx,b.curCy-a.curCy);
        const nx=-tangent.y,ny=tangent.x;
        cr.markerX=mid.x;cr.markerY=mid.y;
        [[cr.l1,-3],[cr.l2,3]].forEach(([line,off])=>{
          line.setAttribute('d',`M ${mid.x+nx*20+tangent.x*off} ${mid.y+ny*20+tangent.y*off} L ${mid.x-nx*20+tangent.x*off} ${mid.y-ny*20+tangent.y*off}`);
        });
      }
      const badgeAng = cr.badgeAngleRad ?? cr.angleRad;
      const badgeX = Math.max(92,Math.min(eng.viewW-92,cr.spiral?eng.cx+Math.cos(badgeAng)*cr.badgeR:eng.cx-eng.R*.55));
      const badgeY = cr.spiral?eng.cy+Math.sin(badgeAng)*cr.badgeR:eng.cy-eng.R-22;
      cr.rect.setAttribute('x', (badgeX - 69).toFixed(2)); cr.rect.setAttribute('y', (badgeY - 11).toFixed(2));
      cr.txt.setAttribute('x', badgeX.toFixed(2)); cr.txt.setAttribute('y', (badgeY + 4).toFixed(2));
      if(cr.leader)cr.leader.setAttribute('d',`M ${badgeX} ${badgeY+11} H ${eng.cx-160} V ${eng.cy+55} L ${cr.markerX} ${cr.markerY}`);
    }

    // 4. Radial axis projection (时钟螺旋 hover -> outer bezel drop-line + 3px colored bezel arc).
    if (eng.radialDropLine && eng.bezelArcHighlight) {
      const showDrop = Boolean(hov && eng.isSpiral && eng.nodes[hov]);
      const dropTarget = showDrop ? 1 : 0;
      eng.dropOpacity = lerp(eng.dropOpacity, dropTarget, kFade);
      if (Math.abs(eng.dropOpacity - dropTarget) < .005) eng.dropOpacity = dropTarget; else active = true;
      if (showDrop) {
        const hn = eng.nodes[hov];
        const aRad = Math.atan2(hn.curCy - eng.cy, hn.curCx - eng.cx);
        const dist = Math.hypot(hn.curCx - eng.cx, hn.curCy - eng.cy);
        const col = bullseyeCssColor(hn.run);
        const startDist = dist < eng.R ? dist + hn.curR : dist - hn.curR;
        const x1 = eng.cx + Math.cos(aRad) * startDist, y1 = eng.cy + Math.sin(aRad) * startDist;
        const x2 = eng.cx + Math.cos(aRad) * eng.R, y2 = eng.cy + Math.sin(aRad) * eng.R;
        eng.radialDropLine.setAttribute('x1', x1.toFixed(2));
        eng.radialDropLine.setAttribute('y1', y1.toFixed(2));
        eng.radialDropLine.setAttribute('x2', x2.toFixed(2));
        eng.radialDropLine.setAttribute('y2', y2.toFixed(2));
        eng.radialDropLine.setAttribute('stroke', col);
        const aDeg = aRad * 180 / Math.PI;
        const b0 = (aDeg - 12) * Math.PI / 180, b1 = (aDeg + 12) * Math.PI / 180;
        const bx0 = eng.cx + Math.cos(b0) * eng.R, by0 = eng.cy + Math.sin(b0) * eng.R;
        const bx1 = eng.cx + Math.cos(b1) * eng.R, by1 = eng.cy + Math.sin(b1) * eng.R;
        eng.bezelArcHighlight.setAttribute('d', `M ${bx0.toFixed(2)} ${by0.toFixed(2)} A ${eng.R.toFixed(2)} ${eng.R.toFixed(2)} 0 0 1 ${bx1.toFixed(2)} ${by1.toFixed(2)}`);
        eng.bezelArcHighlight.setAttribute('stroke', col);
      }
      eng.radialDropLine.setAttribute('opacity', (eng.dropOpacity * 0.85).toFixed(3));
      eng.bezelArcHighlight.setAttribute('opacity', (eng.dropOpacity * 0.92).toFixed(3));
    }

    // 5. Stagnation underlay + breadcrumb fade.
    const stallTarget = !hov ? 1 : .12;
    eng.stallOpacity = lerp(eng.stallOpacity, stallTarget, kFade);
    if (Math.abs(eng.stallOpacity - stallTarget) < .005) eng.stallOpacity = stallTarget; else active = true;
    if (eng.stallGroup) eng.stallGroup.setAttribute('opacity', eng.stallOpacity.toFixed(3));
    const crumbTarget = hov ? 1 : 0;
    eng.crumbOpacity = lerp(eng.crumbOpacity, crumbTarget, kFade);
    if (Math.abs(eng.crumbOpacity - crumbTarget) < .005) eng.crumbOpacity = crumbTarget; else active = true;
    eng.breadcrumb.setAttribute('opacity', eng.crumbOpacity.toFixed(3));

    return active && !snap;
  }
  function drawBullseye(root,w,h) {
    ensureBullseyeDefs();
    const spiral = state.bullseyeLayout !== 'sectors';
    const light = state.theme === 'light';
    // Polar layout lives in the top-left primary switcher; this contextual bar is strictly the six-gate violation filter.
    $('bullseyeGateBar').innerHTML =
      D.GATE_LABELS.map((label, i) => `<button class="cap-tab ${state.bullseyeGateFilter === i ? 'is-active' : ''}" data-filter-gate="${i}" aria-pressed="${state.bullseyeGateFilter === i}" data-tip="只看在第 ${i + 1} 项门禁 ${label} 上通过的实验">${label}</button>`).join('') +
      `<button class="cap-tab ${state.bullseyeGateFilter === null ? 'is-active' : ''}" data-filter-gate="all" aria-pressed="${state.bullseyeGateFilter === null}">全部</button>`;

    const frame = bullseyeSafeFrame(w, h), cx = frame.cx, cy = frame.cy, R = frame.R;
    const radiusOf = us => R * us / 482, rTarget = radiusOf(220);
    const runs = state.runs, positions = {}, spokes = [], wedges = [];
    const maxWave = Math.max(7, ...runs.map(r => r.round ?? 0));

    if (spiral) {
      const byWave = {};
      runs.forEach(r => (byWave[r.round ?? 0] ||= []).push(r));
      Object.entries(byWave).forEach(([wk, list]) => {
        const wave = Number(wk), base = -90 + (wave / maxWave) * 312;
        const sorted = list.slice().sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
        sorted.forEach((r, i) => {
          let offset = 0;
          if (sorted.length === 2) offset = i === 0 ? -11 : 11;
          else if (sorted.length === 3) offset = i === 0 ? -14 : i === 1 ? -1 : 14;
          else if (sorted.length > 3) offset = (i - (sorted.length - 1) / 2) * (28 / (sorted.length - 1));
          const angle = base + offset;
          const rr = numeric(r) ? radiusOf(r.p0Latency) : R + 22;
          positions[r.id] = {
            cx: cx + Math.cos(angle * Math.PI / 180) * rr,
            cy: cy + Math.sin(angle * Math.PI / 180) * rr,
            r: bullseyeNodeRadius(r, R), angle, rr, wave
          };
        });
        spokes.push({ wave, angle: base });
      });
    } else {
      const groups = new Map();
      runs.forEach(r => {
        if (r.id === '#0') return;
        const key = r.axis || 'other';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(r);
      });
      const keys = [...BULLSEYE_SECTOR_ORDER.filter(k => groups.has(k)), ...[...groups.keys()].filter(k => !BULLSEYE_SECTOR_ORDER.includes(k))];
      const total = keys.reduce((s, k) => s + groups.get(k).length, 0);
      const gapDeg = 8, sweepTotal = Math.max(60, 360 - keys.length * gapDeg);
      let cursor = -90 + gapDeg / 2;
      const baseline = runs.find(r => r.id === '#0');
      if (baseline) positions['#0'] = { cx, cy: cy - R, r: bullseyeNodeRadius(baseline, R), angle: -90, rr: R, wave: 0 };
      keys.forEach((key, ki) => {
        const list = groups.get(key).slice().sort((a, b) => (a.round ?? 0) - (b.round ?? 0) || (a.seq ?? 0) - (b.seq ?? 0));
        const sweep = list.length / total * sweepTotal, start = cursor, end = cursor + sweep;
        const pad = Math.min(11, sweep * .16);
        list.forEach((r, i) => {
          const angle = list.length === 1 ? (start + end) / 2 : start + pad + (i + .5) * (sweep - 2 * pad) / list.length;
          const rr = numeric(r) ? radiusOf(r.p0Latency) : R + 22;
          positions[r.id] = {
            cx: cx + Math.cos(angle * Math.PI / 180) * rr,
            cy: cy + Math.sin(angle * Math.PI / 180) * rr,
            r: bullseyeNodeRadius(r, R), angle, rr, wave: r.round ?? 0
          };
        });
        const prunedRuns = list.filter(isPrunedRun);
        wedges.push({
          key, name: D.AXIS_META[key]?.name || (key === 'other' ? '其他方向' : key),
          start, end, count: list.length, pct: total ? list.length / total * 100 : 0, alt: ki % 2 === 0,
          pruned: prunedRuns.length > 0,
          laneId: prunedRuns[0]?.laneId || AXIS_LANE_IDS[key] || null
        });
        cursor = end + gapDeg;
      });
    }

    // Explicit Z-order: 3-layer astronomical dial -> mode decor -> edges -> business overlays -> nodes -> breadcrumb.
    const ringsLayer = svgEl('g', { class: 'bs-rings-layer' }, root);
    const spiralDecor = svgEl('g', { class: 'bs-decor-layer bs-spiral-decor', opacity: spiral ? 1 : 0 }, root);
    const sectorDecor = svgEl('g', { class: 'bs-decor-layer bs-sector-decor', opacity: spiral ? 0 : 1 }, root);
    const edgesLayer = svgEl('g', { class: 'bs-edges-layer' }, root);
    const rollbackLayer = svgEl('g', { class: 'bs-rollback-layer' }, root);
    const nodesLayer = svgEl('g', { class: 'bs-nodes-layer' }, root);
    const humanLayer = svgEl('g', { class: 'bs-human-layer bs-interventions-top' }, root);
    if(spiral)root.insertBefore(humanLayer,nodesLayer);
    const contractLayer = svgEl('g', { class: 'bs-contract-layer' }, root);
    const breadcrumbLayer = svgEl('g', { class: 'bs-breadcrumb-layer' }, root);

    // Layer 3 (deepest): Dense green diagonal hatch inside 220 μs target ring -> soft feathered emerald core -> understated center dot & micro-label.
    svgEl('circle', { cx, cy, r: rTarget, fill: 'url(#targetZoneHatch)', stroke: 'none', class: 'bs-target-zone-hatch' }, ringsLayer);
    svgEl('circle', { cx, cy, r: rTarget, fill: 'url(#bs-core-glow)', stroke: 'none' }, ringsLayer);
    svgEl('circle', { cx, cy, r: 3, fill: C.adopted, opacity: .65 }, ringsLayer);
    stageText(ringsLayer, cx, cy + 18, '6/6 采纳核', { 'text-anchor': 'middle', 'font-size': 9.5, fill: C.adopted, opacity: .68 });

    // Layer 2: Single 220 μs target threshold ring (delicate dashed emerald).
    svgEl('circle', { cx, cy, r: rTarget, fill: 'none', stroke: C.adopted, 'stroke-width': 1, 'stroke-dasharray': '4 5', opacity: .55 }, ringsLayer);

    // Layer 1: Outer precision dial bezel + 5° mechanical-watch minor ticks.
    const bezelStroke = light ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.08)';
    const minorTickStroke = light ? 'rgba(0,0,0,0.20)' : 'rgba(255,255,255,0.18)';
    const majorTickStroke = light ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.34)';
    svgEl('circle', { cx, cy, r: R, fill: 'none', stroke: bezelStroke, 'stroke-width': 1 }, ringsLayer);
    for (let deg = 0; deg < 360; deg += 5) {
      const a = (deg - 90) * Math.PI / 180;
      stageLine(ringsLayer, cx + Math.cos(a) * R, cy + Math.sin(a) * R, cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4), {
        stroke: minorTickStroke, 'stroke-width': 1, opacity: .55
      });
    }

    // Mode A (时钟螺旋): major bezel ticks at wave anchors, quiet perimeter labels, 220 μs gap readout, C1 organic stall pillow, hover radial drop-line & bezel highlight.
    const waveLabels = {};
    spokes.forEach(s => {
      const a = s.angle * Math.PI / 180;
      stageLine(spiralDecor, cx + Math.cos(a) * (R - 1), cy + Math.sin(a) * (R - 1), cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8), {
        stroke: s.wave === 0 ? C.adopted : majorTickStroke, 'stroke-width': 1.25, opacity: s.wave === 0 ? .85 : .75
      });
      const labelOffset = s.wave === 0 ? 30 : 20;
      const lx = cx + Math.cos(a) * (R + labelOffset), ly = cy + Math.sin(a) * (R + labelOffset);
      const anchor = Math.cos(a) > .25 ? 'start' : Math.cos(a) < -.25 ? 'end' : 'middle';
      const dy = Math.sin(a) > .4 ? 10 : Math.sin(a) < -.4 ? -3 : 4;
      waveLabels[s.wave] = stageText(spiralDecor, lx, ly + dy, s.wave === 0 ? 'R0 基线' : `Round ${s.wave}`, {
        'text-anchor': anchor, 'font-size': s.wave === 0 ? 11 : 10, fill: s.wave === 0 ? C.adopted : C.muted,
        'font-weight': s.wave === 0 ? 600 : 400, class: 'bs-wave-label'
      });
    });
    // Single quiet 220 μs target readout inside the 48° top-left editorial gap (guaranteed node-free).
    const spTargetA = 256 * Math.PI / 180;
    stageText(spiralDecor, cx + Math.cos(spTargetA) * (rTarget + 14), cy + Math.sin(spTargetA) * (rTarget + 14), '220 μs 目标', {
      'text-anchor': 'middle', 'font-size': 9.5, fill: C.adopted, opacity: .82
    });
    let stallGroup = null;
    const stallPts = ['#6', '#8', '#9'].map(id => positions[id]).filter(Boolean);
    if (stallPts.length === 3) {
      const pillow = buildBullseyeStallPillow(cx, cy, stallPts, R);
      stallGroup = svgEl('g', { class: 'bs-stall-layer' }, spiralDecor);
      svgEl('path', { d: pillow.d, fill: 'url(#ls-stall)', stroke: 'none' }, stallGroup);
      stageText(stallGroup, pillow.labelX, pillow.labelY, '停滞 · 同半径原地绕圈', { 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--ss-warning)', opacity: .9 });
    }
    const radialDropLine = svgEl('line', { class: 'bs-radial-drop', 'stroke-dasharray': '3 3', 'stroke-width': 1.4, opacity: 0 }, spiralDecor);
    const bezelArcHighlight = svgEl('path', { class: 'bs-bezel-highlight', fill: 'none', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0 }, spiralDecor);

    // Mode B (动态扇区): negative-space donut wedges (inner gap -> R), 3px rounded-cap outer proportional arcs, curved editorial titles, single gap-placed 220 μs readout.
    const sectorArcs = {};
    const sectorLabels = {};
    const sectorArcRestStroke = light ? 'rgba(24,24,24,0.22)' : 'rgba(255,255,255,0.22)';
    const rInner = rTarget * 0.52;
    wedges.forEach(s => {
      const rad = d => d * Math.PI / 180;
      const large = s.end - s.start > 180 ? 1 : 0;
      const i0 = [cx + Math.cos(rad(s.start)) * rInner, cy + Math.sin(rad(s.start)) * rInner];
      const o0 = [cx + Math.cos(rad(s.start)) * R, cy + Math.sin(rad(s.start)) * R];
      const o1 = [cx + Math.cos(rad(s.end)) * R, cy + Math.sin(rad(s.end)) * R];
      const i1 = [cx + Math.cos(rad(s.end)) * rInner, cy + Math.sin(rad(s.end)) * rInner];
      svgEl('path', {
        d: `M ${i0[0].toFixed(2)} ${i0[1].toFixed(2)} L ${o0[0].toFixed(2)} ${o0[1].toFixed(2)} A ${R.toFixed(2)} ${R.toFixed(2)} 0 ${large} 1 ${o1[0].toFixed(2)} ${o1[1].toFixed(2)} L ${i1[0].toFixed(2)} ${i1[1].toFixed(2)} A ${rInner.toFixed(2)} ${rInner.toFixed(2)} 0 ${large} 0 ${i0[0].toFixed(2)} ${i0[1].toFixed(2)} Z`,
        fill: light ? (s.alt ? 'rgba(24,24,24,0.048)' : 'rgba(24,24,24,0.024)') : (s.alt ? 'rgba(255,255,255,0.048)' : 'rgba(255,255,255,0.025)'),
        stroke: 'none', opacity: s.pruned ? 0.34 : 1
      }, sectorDecor);
      // Major bezel ticks at sector anchors
      [s.start, s.end].forEach(deg => {
        const a = rad(deg);
        stageLine(sectorDecor, cx + Math.cos(a) * (R - 1), cy + Math.sin(a) * (R - 1), cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8), {
          stroke: majorTickStroke, 'stroke-width': 1.25, opacity: .6
        });
      });
      // 3px rounded-cap proportional outer arc at R + 8px
      const barR = R + 8;
      const b0 = [cx + Math.cos(rad(s.start + 0.8)) * barR, cy + Math.sin(rad(s.start + 0.8)) * barR];
      const b1 = [cx + Math.cos(rad(s.end - 0.8)) * barR, cy + Math.sin(rad(s.end - 0.8)) * barR];
      sectorArcs[s.key] = svgEl('path', {
        d: `M ${b0[0].toFixed(2)} ${b0[1].toFixed(2)} A ${barR.toFixed(2)} ${barR.toFixed(2)} 0 ${large} 1 ${b1[0].toFixed(2)} ${b1[1].toFixed(2)}`,
        fill: 'none', stroke: sectorArcRestStroke, 'stroke-width': 3, 'stroke-linecap': 'round',
        'stroke-dasharray': s.pruned ? '5 4' : 'none', class: 'bs-sector-arc'
      }, sectorDecor);
      // Curved Editorial typography at R + 24px (with gentle span guard for narrow sectors while avoiding #0 at 270°)
      const textR = R + 24, mid = (s.start + s.end) / 2, rev = Math.sin(rad(mid)) > 0;
      const sweep = s.end - s.start;
      let tStart = s.start, tEnd = s.end;
      if (sweep < 56) {
        const extra = (56 - sweep) / 2;
        tStart = s.start - extra;
        tEnd = Math.min(263.5, s.end + extra);
        if (tEnd < s.end + extra) tStart -= (s.end + extra - tEnd);
      }
      const q0a = rev ? tEnd : tStart, q1a = rev ? tStart : tEnd;
      const q0 = [cx + Math.cos(rad(q0a)) * textR, cy + Math.sin(rad(q0a)) * textR];
      const q1 = [cx + Math.cos(rad(q1a)) * textR, cy + Math.sin(rad(q1a)) * textR];
      const tLarge = Math.abs(tEnd - tStart) > 180 ? 1 : 0;
      const arcId = `bs-sector-arc-${s.key}`;
      svgEl('path', {
        id: arcId,
        d: `M ${q0[0].toFixed(2)} ${q0[1].toFixed(2)} A ${textR.toFixed(2)} ${textR.toFixed(2)} 0 ${tLarge} ${rev ? 0 : 1} ${q1[0].toFixed(2)} ${q1[1].toFixed(2)}`
      }, $('stageDefs'));
      const label = stageText(sectorDecor, 0, 0, '', { 'font-size': 10.5, fill: 'var(--ss-text-secondary)', class: 'bs-sector-label' });
      const tp = svgEl('textPath', { href: '#' + arcId, startOffset: '50%', 'text-anchor': 'middle' }, label);
      tp.textContent = `${s.name} · ${s.count} 轮 / ${s.pct.toFixed(1)}%${s.pruned ? ' · 已剪枝' : ''}`;
      sectorLabels[s.key] = label;
      if (s.laneId) {
        const lane = state.lanes.find(l => l.id === s.laneId);
        label.setAttribute('role', 'button');
        label.setAttribute('tabindex', '0');
        label.setAttribute('data-tip', `打开「${lane?.name || s.name}」路径控制 · 剪枝止损 / 恢复分支`);
        const openLane = () => { const l = state.lanes.find(x => x.id === s.laneId); if (l) openLaneControls(l); };
        label.addEventListener('click', openLane);
        label.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLane(); } });
      }
    });
    // Single quiet 220 μs target readout in the open upper-right channel of 动态扇区 (guaranteed node-free).
    const secTargetA = -48 * Math.PI / 180;
    stageText(sectorDecor, cx + Math.cos(secTargetA) * (rTarget + 13), cy + Math.sin(secTargetA) * (rTarget + 13), '220 μs 目标', {
      'text-anchor': 'start', 'font-size': 9.5, fill: C.adopted, opacity: .82
    });

    // Identify primary evolution spine (predecessor chain of adopted champion #11 or latest numeric run) for tapered spiral weight.
    const spineTarget = runs.find(r => r.id === '#11') || runs[runs.length - 1];
    const primaryEdgeSet = spineTarget ? getPredecessorChain(spineTarget.id, runs).edgeSet : new Set();
    const runById = new Map(runs.map(r => [r.id, r]));

    // Parent -> child edges: tapered centripetal spiral in Mode A; quiet dashed cross-sector wisps in Mode B.
    const edges = [];
    runs.forEach(r => {
      if (!r.parentId || !positions[r.parentId] || !positions[r.id]) return;
      const parentRun = runById.get(r.parentId);
      const isStatusDashed = r.isRunning || !numeric(r);
      const isPrimary = primaryEdgeSet.has(r.parentId + '>' + r.id);
      const isCrossSector = parentRun && (parentRun.id === '#0' || parentRun.axis !== r.axis);
      const waveFrac = Math.min(1, Math.max(0, (r.round ?? 0) / maxWave));
      let restW, restOp, restDash;
      if (spiral) {
        restW = isPrimary ? Math.round((1.4 + waveFrac * 1.0) * 10) / 10 : 1.1;
        restOp = isPrimary ? Math.round((0.46 + waveFrac * 0.28) * 100) / 100 : 0.42;
        restDash = isStatusDashed ? '4 5' : 'none';
      } else {
        restW = isCrossSector ? 1.1 : 1.5;
        restOp = isCrossSector ? 0.14 : 0.48;
        restDash = (isCrossSector || isStatusDashed) ? '3 5' : 'none';
      }
      if (isPrunedRun(r)) { restOp = Math.min(restOp, 0.22); restDash = '4 5'; }
      const el = svgEl('path', {
        d: '', fill: 'none', stroke: runColor(r), 'stroke-width': restW,
        'stroke-dasharray': restDash, opacity: restOp, class: 'bs-edge',
        'data-from': r.parentId, 'data-to': r.id
      }, edgesLayer);
      edges.push({ el, from: r.parentId, to: r.id, kind: bullseyeArrowKind(r), curOp: restOp, restOp, restW, restDash, isStatusDashed, isPruned: isPrunedRun(r) });
    });

    // Business overlays native to the astronomical dial: rollback arcs -> expert diamonds -> contract epoch divider.
    const rollbackRefs = [];
    runs.forEach(r => {
      if (!r.rollbackTo || !positions[r.id] || !positions[r.rollbackTo]) return;
      const g = svgEl('g', { class: 'bs-rollback' }, rollbackLayer);
      const path = svgEl('path', { d: '', fill: 'none', stroke: C.regress, 'stroke-width': 1.2, 'stroke-dasharray': '4 3', opacity: .35, 'marker-end': 'url(#bs-rollback-arrow)' }, g);
      const label = stageText(g, 0, 0, `回退 → ${r.rollbackTo}`, { 'text-anchor': 'middle', fill: C.regress, 'font-size': 9.5, opacity: 0, 'font-family': 'inherit' });
      rollbackRefs.push({ id: r.id, to: r.rollbackTo, g, path, label, curOp: .35, curLabel: 0 });
    });

    const humanRefs = [];
    state.humanAnchors.forEach(a => {
      const target = runs.find(r => r.id === a.nearRunId);
      if (!target || !target.parentId || !positions[target.id] || !positions[target.parentId]) return;
      const g = svgEl('g', { class: 'bs-human-mark', role: 'button', tabindex: 0, 'data-tip': `◆ ${a.shortLabel} · ${a.nearRunId}`, 'aria-label': `专家介入 ${a.shortLabel}` }, humanLayer);
      const hit = svgEl('circle', { cx: 0, cy: 0, r: 12, fill: 'transparent', 'pointer-events': 'all' }, g);
      const stem=spiral?null:svgEl('path',{fill:'none',stroke:'var(--intervention-ink)','stroke-width':.8,'stroke-dasharray':'2 3',opacity:.6,'pointer-events':'none'},g);
      const diamond = svgEl('path', { d: '', fill: spiral?INTERVENTION_INK:'var(--intervention-ink)', stroke:spiral?'none':'var(--ss-bg)', 'stroke-width':1.8 }, g);
      const pill = spiral?null:svgEl('rect',{width:100,height:23,rx:11.5,class:'intervention-pill'},g);
      const label = stageText(g, 0, 0, '◆ ' + a.shortLabel, { 'text-anchor': 'middle', fill: INTERVENTION_INK, class:spiral?'':'intervention-label', 'font-size': spiral?9.5:10, 'font-family': 'inherit' });
      const act = () => activateIntervention(a);
      g.addEventListener('click', act);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
      humanRefs.push({ a, fromId: target.parentId, toId: target.id, g, hit, diamond, pill, stem, label, curOp: spiral ? .95 : .88 });
    });

    let contractRef = null;
    if (state.contractEpochX != null && positions['#10'] && positions['#11']) {
      const g = svgEl('g', { class: 'bs-contract'+(spiral?'':' bs-contract-sectors') }, contractLayer);
      if (spiral) {
        const midDeg = (positions['#10'].angle + positions['#11'].angle) / 2;
        contractRef = { spiral: true, angleRad: midDeg * Math.PI / 180, badgeR: R + 14, l1: null, l2: null };
      } else {
        const pa = positions['#10'], pb = positions['#11'];
        const mx = (pa.cx + pb.cx) / 2, my = (pa.cy + pb.cy) / 2;
        contractRef = {
          spiral: false,
          angleRad: Math.atan2(my - cy, mx - cx),
          // 徽标移到左上留白，避开「内存与 Ring」「编排与派发」弧文；tick 仍落在 #10→#11 跳变边上。
          badgeAngleRad: -140 * Math.PI / 180,
          tickR: Math.max(28, Math.hypot(mx - cx, my - cy)),
          badgeR: R + 36,
          l1: null, l2: null
        };
      }
      const l1 = svgEl('path', { d: '', fill: 'none', stroke: C.normal, 'stroke-width': 1, 'stroke-dasharray': '6 5', opacity: .55 }, g);
      const l2 = svgEl('path', { d: '', fill: 'none', stroke: C.normal, 'stroke-width': 1, 'stroke-dasharray': '6 5', opacity: .55 }, g);
      const leader=spiral?null:svgEl('path',{fill:'none',stroke:'#60A5FA','stroke-width':1,'stroke-dasharray':'2 4',opacity:.65,'pointer-events':'none'},g);
      if(!spiral)[l1,l2].forEach(l=>{l.setAttribute('stroke','#60A5FA');l.setAttribute('stroke-width','1.4');l.setAttribute('stroke-dasharray','4 3');l.setAttribute('opacity','1');});
      const pill = svgEl('g', { class: 'bs-contract-badge', role: 'button', tabindex: 0, 'data-tip': '查看版本流水与约束变更记录' }, g);
      const rect = svgEl('rect', { x: 0, y: 0, width: 138, height: 22, rx: 11, fill: 'var(--ss-surface-related)', stroke: C.normal, 'stroke-opacity': .35, opacity: .92 }, pill);
      const txt = stageText(pill, 0, 0, '约束变更 v1→' + state.contract.version, { 'text-anchor': 'middle', fill: C.normal, 'font-size': 10, 'font-family': 'inherit' });
      const open = () => openAuditDrawer();
      pill.addEventListener('click', open);
      pill.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      Object.assign(contractRef, { l1, l2, rect, txt, leader });
    }

    const nodes = {};
    runs.forEach(r => {
      const p = positions[r.id];
      if (!p) return;
      const dim = state.bullseyeGateFilter !== null && D.evaluateRun(r, state.contract).dims[D.GATE_KEYS[state.bullseyeGateFilter]] === 'pass';
      nodes[r.id] = createBullseyeNodeState(nodesLayer, r, p, { dim, selected: isRunSelected(r) });
    });

    const crumbY = Math.max(112, cy - R - 46);
    const breadcrumb = stageText(breadcrumbLayer, cx, crumbY, '', { 'text-anchor': 'middle', 'font-size': w < 900 ? 9 : 10, fill: 'var(--ss-text-secondary)', class: 'bs-breadcrumb-text' });

    const nextSnapshot = {
      positions: Object.fromEntries(Object.entries(positions).map(([id, p]) => [id, { cx: p.cx, cy: p.cy, r: p.r }])),
      mode: state.bullseyeLayout,
      runKey: runs.map(r => r.id).join(','),
      sizeKey: `${Math.round(w)}x${Math.round(h)}`
    };
    const prev = lastBullseyeSnapshot;
    const shouldMorph = Boolean(prev && prev.sizeKey === nextSnapshot.sizeKey && (prev.mode !== nextSnapshot.mode || prev.runKey !== nextSnapshot.runKey) && !prefersReducedMotion());
    if (shouldMorph) {
      Object.entries(nodes).forEach(([id, n]) => {
        const p0 = prev.positions[id];
        if (p0) { n.baseCx = p0.cx; n.baseCy = p0.cy; n.baseR = p0.r; n.curCx = p0.cx; n.curCy = p0.cy; n.curR = p0.r; }
      });
      spiralDecor.setAttribute('opacity', prev.mode === 'spiral' ? 1 : 0);
      sectorDecor.setAttribute('opacity', prev.mode === 'sectors' ? 1 : 0);
    }

    bullseyeEngine = {
      rafId: 0, lastNow: performance.now(), cx, cy, R, rTarget, isSpiral: spiral, viewW: w,
      spiralDecor, sectorDecor, stallGroup, stallOpacity: 1,
      radialDropLine, bezelArcHighlight, dropOpacity: 0,
      waveLabels, sectorArcs, sectorLabels, sectorArcRestStroke,
      breadcrumb, crumbOpacity: 0, nodesLayer,
      nodes, edges, chain: null, hoveredId: null,
      rollbackRefs, humanRefs, contractRef,
      morph: shouldMorph ? { prev, next: nextSnapshot, t0: performance.now(), dur: 420 } : null
    };
    Object.values(nodes).forEach(n => applyBullseyeNodeAttrs(n, bullseyeEngine));
    edges.forEach(edge => edge.el.setAttribute('d', bullseyeEdgePath(bullseyeEngine, nodes[edge.from], nodes[edge.to], false)));
    runs.forEach(r => { const p = positions[r.id]; if (p) stagePositions[r.id] = { x: p.cx, y: p.cy, bubbleX: p.cx, bubbleY: p.cy }; });
    lastBullseyeSnapshot = nextSnapshot;
    ensureBullseyeLoop();

    $('canvasLegend').innerHTML = spiral
      ? '角度 = 演进轮次（顺时针） · 半径 = 收敛耗时<br><small>悬停任一实验高亮完整前序链路并投射径向钉轴</small>'
      : '扇区角度严格按各方向实验轮数分配 · 半径 = 收敛耗时<br><small>Fork 新方向即时生成对应扇区 · 悬停点亮跨区前序链路</small>';
  }
  function drawSwimlane(root,w,h) {
    const left=w<1350?248:270,right=w-78,top=264;
    const laneIds=['SPINE',...state.lanes.filter(l=>l.id!=='lane-host'||state.runs.some(r=>r.laneId===l.id&&r.seq>=12)).map(l=>l.id)];
    const rowH=Math.min(61,Math.max(40,(h-600)/Math.max(1,laneIds.length-1)));
    const lastY=top+(laneIds.length-1)*rowH,trackTop=lastY+49,zero=trackTop+99;
    const maxRound=Math.max(7,...state.runs.map(r=>r.round??0));
    const x=round=>left+(right-left)*round/maxRound,y=id=>top+laneIds.indexOf(id)*rowH;
    const bandW=(right-left)/maxRound;
    const defs=svgEl('defs',{},root);
    ['promotion','rollback'].forEach((key,i)=>{const m=svgEl('marker',{id:'sw-'+key,viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:6,markerHeight:6,orient:'auto'},defs);svgEl('path',{d:'M 0 0 L 8 4 L 0 8 Z',fill:i?C.regress:C.adopted},m);});
    for(let round=0;round<=maxRound;round++) {
      if(round%2)svgEl('rect',{x:x(round)-bandW/2,y:top-32,width:bandW,height:zero-top+64,fill:C.text,opacity:.026},root);
      stageText(root,x(round),top-40,round===0?'R0 基线':`Round ${round}`,{'text-anchor':'middle','font-size':10});
    }
    laneIds.forEach(id=>{
      const lane=state.lanes.find(l=>l.id===id),yy=y(id);
      stageLine(root,left,yy,right,yy,{opacity:.4});
      const g=svgEl('g',lane?{role:'button',tabindex:0,class:'sw-lane-header','data-lane-id':id}:{},root);
      if(lane)svgEl('rect',{x:14,y:yy-21,width:left-25,height:43,fill:'transparent','pointer-events':'all'},g);
      const color=id==='lane-incore'?'var(--ss-warning)':id==='lane-fork'?C.adopted:id==='lane-memory'?'var(--ss-text-secondary)':C.normal;
      svgEl('circle',{cx:23,cy:yy-5,r:3,fill:color},g);
      stageText(g,34,yy-2,lane?.name||'主干最优轨',{fill:C.text,'font-size':id==='lane-fork'?11:12,'font-weight':550,'font-family':'inherit'});
      const status=lane?({pruned:'已剪枝',plateau:'停滞',archived:'已归档',converged:'已收敛 ★',running:'待验证',active:'可继续',idle:'未开始',paused:'已暂停'}[lane.status]||lane.status):'当前合规最佳';
      stageText(g,34,yy+16,status+(lane?.budgetMode==='boost'?' · 2×':''),{'font-size':10,fill:lane?.status==='pruned'?C.muted:color,'font-family':'inherit'});
      if(lane){
        stageText(g,left-18,yy+16,lane.status==='pruned'?'恢复 ↗':'剪枝 ↗',{'font-size':10,'text-anchor':'end',fill:C.muted,'font-family':'inherit'});
        g.onclick=()=>openLaneControls(lane);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openLaneControls(lane);}};
      }
    });
    state.runs.forEach(r=>{stagePositions[r.id]={x:x(r.round??0),y:y(laneIds.includes(r.laneId)?r.laneId:'SPINE')};});
    // #5 and #6 share a wave and branch; separate their capsules without shifting wave x.
    const collisionCounts={};
    state.runs.forEach(r=>{const key=r.laneId+':'+r.round;(collisionCounts[key]??=[]).push(r);});
    Object.values(collisionCounts).forEach(rs=>{if(rs.length>1)rs.forEach((r,i)=>stagePositions[r.id].y+=(i-(rs.length-1)/2)*46);});
    const stall=state.runs.filter(r=>['#6','#8','#9'].includes(r.id)).map(r=>stagePositions[r.id]);
    if(stall.length===3){
      const a=stall[0].x-49,b=stall[2].x+51,cy=y('lane-incore'),mid=(a+b)/2;
      svgEl('path',{d:`M ${a} ${cy} C ${a} ${cy-35},${mid-60} ${cy-24},${mid} ${cy-24} C ${mid+60} ${cy-24},${b} ${cy-38},${b} ${cy} C ${b} ${cy+38},${mid+50} ${cy+30},${mid} ${cy+30} C ${mid-50} ${cy+30},${a} ${cy+35},${a} ${cy} Z`,fill:'var(--ss-stall-fill)',stroke:'none'},root);
      stageText(root,(a+b)/2,cy-38,'停滞 · 3 轮 <1%',{'text-anchor':'middle',fill:'var(--ss-warning)','font-size':10});
    }
    state.runs.forEach(r=>{
      const p=stagePositions[r.id],a=stagePositions[r.parentId];if(!a)return;
      const mid=(a.x+p.x)/2;
      svgEl('path',{d:`M ${a.x} ${a.y} C ${mid} ${a.y},${mid} ${p.y},${p.x} ${p.y}`,fill:'none',stroke:runColor(r),'stroke-width':1.4,opacity:.65,'stroke-dasharray':r.isRunning?'4 5':'none',class:'sw-edge','data-from':r.parentId,'data-to':r.id},root);
    });
    const promoted=state.runs.filter(r=>r.promotedSpine&&!r.isRunning);
    stageLine(root,left,top,right,top,{stroke:C.text,'stroke-width':2,opacity:.8});
    promoted.forEach(r=>{
      const p=stagePositions[r.id];
      if(p.y!==top)stageLine(root,p.x,p.y-15,p.x,top+12,{stroke:C.adopted,'stroke-width':1.8,'marker-end':'url(#sw-promotion)',class:'sw-promotion','data-to':r.id});
      const text=r.id==='#0'?'#0 基线 · 482μs':r.id==='#11'?'#11 · 214μs (2.25×)':'★ #3 · 398μs';
      svgEl('circle',{cx:p.x,cy:top,r:4,fill:r.id==='#0'?C.text:C.adopted},root);
      stageText(root,p.x,top-14,text,{'text-anchor':r.id==='#0'?'start':r.id==='#11'?'end':'middle',fill:r.id==='#0'?C.text:C.adopted,'font-size':11});
    });
    state.humanAnchors.forEach(a=>{
      const near=state.runs.find(r=>r.id===a.nearRunId);if(!near)return;
      const xx=x((near.round??0)-.48),yy=y(laneIds.includes(a.laneId)?a.laneId:'SPINE');
      stageLine(root,xx,yy+10,xx,zero+25,{stroke:'var(--ss-intervention, #b58aff)','stroke-dasharray':'2 5',opacity:.45});
      svgEl('path',{d:`M ${xx} ${yy-7} l 7 7 -7 7 -7 -7 Z`,fill:'#b58aff',class:'sw-human-diamond'},root);
      stageText(root,xx-11,yy-14,'◆ '+a.shortLabel,{'text-anchor':'end',fill:'#b58aff','font-size':10,'font-family':'inherit'});
    });
    const curtain=state.contractEpochX;
    if(curtain!=null){
      // The source epoch lives on the legacy 0–9 timeline; map it to the #10→#11 interval.
      const before=state.runs.find(r=>r.id==='#10')?.round??6,after=state.runs.find(r=>r.id==='#11')?.round??7;
      const xx=x(before+(after-before)*Math.max(.15,Math.min(.85,curtain-Math.floor(curtain))));
      [-2,2].forEach(dx=>stageLine(root,xx+dx,top-67,xx+dx,zero+28,{stroke:C.normal,'stroke-width':1,'stroke-dasharray':'6 5',opacity:.7}));
      svgEl('rect',{x:xx-70,y:top-70,width:140,height:22,rx:11,fill:'var(--ss-surface-related)'},root);
      stageText(root,xx,top-55,'约束变更 (v1→'+state.contract.version+')',{'text-anchor':'middle',fill:C.normal,'font-size':10,class:'sw-contract-label'});
    }
    state.runs.forEach(r=>{
      if(!r.rollbackTo)return;const p=stagePositions[r.id],a=stagePositions[r.rollbackTo];if(!p||!a)return;
      svgEl('path',{d:`M ${p.x-12} ${p.y-18} C ${p.x-15} ${p.y-56},${a.x+20} ${a.y-60},${a.x+4} ${a.y-19}`,fill:'none',stroke:C.regress,'stroke-width':1.2,'stroke-dasharray':'4 4','marker-end':'url(#sw-rollback)',class:'sw-rollback'},root);
    });
    state.runs.forEach(r=>{
      const p=stagePositions[r.id],invalid=state.contract.epochNum>=3&&['#7','#10'].includes(r.id),failed=!r.buildOk||!r.testsOk||r.id==='#4';
      const color=invalid||failed?C.regress:runColor(r),selected=isRunSelected(r),label=!r.buildOk?'× '+r.id:`${r.id} ${numeric(r)?Math.round(r.p0Latency)+'μs':'待验证'}`;
      const width=Math.max(62,label.length*6.4+20),g=svgEl('g',{transform:`translate(${p.x},${p.y})`,class:'canvas-node sw-capsule','data-run-id':r.id,tabindex:0,role:'button','aria-label':`${r.id} ${r.shortLabel||''}`,'aria-pressed':String(selected)},root);
      // The baseline is already represented by the champion rail capsule.
      svgEl('rect',{x:-width/2,y:-12,width,height:24,rx:12,fill:selected?color:invalid?'var(--ss-bg)':'var(--ss-surface)',stroke:color,'stroke-width':selected?2:1.2},g);
      stageText(g,0,4,label,{'text-anchor':'middle',fill:selected?'var(--ss-bg)':color,'font-size':11,'font-weight':550,'text-decoration':invalid?'line-through':'none'});
      const note=!r.buildOk?'Vec OOM':r.id==='#4'?'精度失败':invalid?'v3 失效':null;
      if(note)stageText(g,0,27,note,{'text-anchor':'middle',fill:C.regress,'font-size':9,'font-family':'inherit'});
      const idx=state.selectedCompareIds.indexOf(r.id);
      if(idx>=0){svgEl('circle',{cx:width/2-2,cy:-14,r:8,fill:C.text},g);stageText(g,width/2-2,-11,String(idx+1),{'text-anchor':'middle',fill:'var(--ss-bg)','font-size':9});}
      g.onclick=e=>selectStageRun(r,e);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectStageRun(r,e);}};
      g.onpointerenter=e=>showStageTip(r,e);g.onpointerleave=()=>{$('demoHoverTip').hidden=true;};
    });
    // Two synchronized evidence tracks retain the same exact Wave x positions.
    const ty=v=>trackTop+45-(482-v)/276*45;
    stageText(root,34,trackTop+13,'最优耗时',{'font-family':'inherit','font-size':11,fill:C.text});
    stageText(root,34,trackTop+28,'μs · 历史最优',{'font-size':9});
    const stepRuns=['#0','#3','#10','#11'].map(id=>state.runs.find(r=>r.id===id&&numeric(r))).filter(Boolean);
    let path='';stepRuns.forEach((r,i)=>{const xx=x(r.round),yy=ty(r.p0Latency);path+=i?` H ${xx} V ${yy}`:`M ${xx} ${yy}`;});
    if(stepRuns.length){path+=` H ${right}`;svgEl('path',{d:path+` V ${trackTop+52} H ${left} Z`,fill:C.normal,opacity:.065},root);svgEl('path',{d:path,fill:'none',stroke:C.text,'stroke-width':1.7,class:'sw-latency-step'},root);}
    stageLine(root,left,ty(state.contract.p0TargetLatencyUs),right,ty(state.contract.p0TargetLatencyUs),{stroke:C.adopted,'stroke-dasharray':'4 4',opacity:.7});
    stageText(root,right+7,ty(state.contract.p0TargetLatencyUs)+4,Math.round(state.contract.p0TargetLatencyUs)+'μs',{fill:C.adopted,'font-size':9});
    stepRuns.forEach(r=>{const xx=x(r.round),yy=ty(r.p0Latency),col=r.id==='#10'?C.regress:r.id==='#11'?C.adopted:C.text;svgEl('circle',{cx:xx,cy:yy,r:3,fill:col},root);stageText(root,xx+(r.id==='#10'?-7:0),yy-8,String(Math.round(r.p0Latency)),{'text-anchor':'middle',fill:col,'font-size':10});});
    stageText(root,34,zero,'门禁裕度 / 违例',{'font-family':'inherit','font-size':11,fill:C.text});
    stageText(root,34,zero+15,'通过 ↑ · 违例 ↓',{'font-size':9});
    stageLine(root,left,zero,right,zero,{opacity:.7});
    const waves={};state.runs.forEach(r=>(waves[r.round]??=[]).push(r));
    state.runs.forEach(r=>{
      if(r.isRunning)return;const ev=D.evaluateRun(r,state.contract),pass=ev.overall==='pass',wave=waves[r.round],offset=(wave.indexOf(r)-(wave.length-1)/2)*10;
      const xx=x(r.round)+offset,height=pass?12+Math.min(12,(r.precisionMarginPct||20)/6):Math.min(24,12+Math.max(0,r.p1RegressionPct||0)*2);
      svgEl('rect',{x:xx-3,y:pass?zero-height:zero,width:6,height,rx:1,fill:pass?C.adopted:C.regress,opacity:.85,class:'sw-margin-bar','data-run-id':r.id},root);
      if(r.id==='#10'){
        stageLine(root,x(r.round),stagePositions[r.id].y+31,x(r.round),zero+height,{stroke:C.regress,'stroke-dasharray':'2 4',opacity:.6});
        stageText(root,xx+9,zero+height+4,'+5.5%',{fill:C.regress,'font-size':10});
      }
    });
    $('canvasLegend').innerHTML='<small>波次为离散序列 · 两条证据轨与实验共用轮次轴</small>';
  }
  function openLaneControls(lane) {
    openGenericModal(lane.name,`<p>${escapeHtml(lane.hypothesis||'')}</p><p>状态：${escapeHtml(lane.status)}</p><button class="btn" id="lanePauseAction">${lane.status==='paused'?'恢复路径':'暂停路径'}</button><button class="btn" id="lanePruneAction">${lane.status==='pruned'?'恢复分支 (Unprune)':'剪枝止损'}</button><button class="btn" id="laneBudgetAction">调整预算</button>`,false);
    $('lanePauseAction').onclick=()=>{lane.status=lane.status==='paused'?'active':'paused';$('genericModalBackdrop').hidden=true;renderAll();};
    $('lanePruneAction').onclick=()=>{$('genericModalBackdrop').hidden=true;toggleLanePruning(lane);};
    $('laneBudgetAction').onclick=()=>{$('genericModalBackdrop').hidden=true;navigateToContract();};
  }
  function updateStageCamera() { $('scene').removeAttribute('transform'); }
  function renderStageControls() {
    const isLandscape=state.canvasScheme==='landscape';$('canvasCtxDropdown').hidden=!isLandscape;
    const labels={latency:'耗时 · μs',vec:'Vec 占用 · KB',speedup:'加速比 · ×'};
    $('canvasCtxValue').textContent=labels[activeMetric];
    $('canvasCtxMenu').innerHTML=Object.entries(labels).map(([key,label])=>`<button role="option" aria-selected="${activeMetric===key}" class="config-option ${activeMetric===key?'is-active':''}" data-stage-metric="${key}">${label}${activeMetric===key?' ✓':''}</button>`).join('');
  }
  let legendFilter=null;
  function matchesLegend(r,key) {
    if(key==='adopted')return isAdoptedChampion(r);
    if(key==='alerts')return runColor(r)===C.regress;
    if(key==='stall')return ['#6','#8','#9'].includes(r.id);
    if(key==='normal')return runColor(r)===C.normal;
    return r.axis===key;
  }
  function applyCanvasSpotlight() {
    const nodes=[...document.querySelectorAll('#scene .canvas-node')];
    state.runs.forEach(r=>{
      const node=nodes.find(n=>n.dataset.runId===r.id||n.getAttribute('aria-label')?.startsWith(r.id+' '));
      if(!node)return;
      node.classList.toggle('is-branch-pruned',isPrunedRun(r));
      node.classList.toggle('is-filter-dim',!!legendFilter&&!matchesLegend(r,legendFilter));
    });
    document.querySelectorAll('#scene [data-to]').forEach(edge=>{
      const r=state.runs.find(r=>r.id===edge.dataset.to);
      if(!r)return;edge.classList.toggle('is-branch-pruned',isPrunedRun(r));
      edge.classList.toggle('is-filter-dim',!!legendFilter&&!matchesLegend(r,legendFilter));
    });
  }
  function renderInteractiveLegend() {
    const note=$('canvasLegend').querySelector('small')?.outerHTML||'';
    const items=[['normal','正常演进',C.normal],['adopted','最终采纳',C.adopted],['alerts','性能回退',C.regress],['stall','停滞','var(--ss-warning)']];
    $('canvasLegend').innerHTML='<div class="legend-filters">'+items.map(([key,label,color])=>`<button type="button" data-legend-filter="${key}" aria-pressed="${legendFilter===key}" style="--legend-color:${color}">${label}</button>`).join('')+'</div><div class="legend-axes">'+[['incore','InCore'],['memory','内存'],['dispatch','编排']].map(([key,label])=>`<button type="button" data-legend-filter="${key}" aria-pressed="${legendFilter===key}">${label}</button>`).join('')+'</div>'+note;
    $('canvasLegend').querySelectorAll('[data-legend-filter]').forEach(b=>b.onclick=()=>{legendFilter=legendFilter===b.dataset.legendFilter?null:b.dataset.legendFilter;renderInteractiveLegend();applyCanvasSpotlight();});
  }
  let decisionCards=structuredClone(D.INITIAL_DECISION_CARDS);
  function renderDecisionCards() {
    $('auditPanelSub').textContent=decisionCards.filter(c=>c.status!=='applied').length+' 项待决策';
    $('auditCardsContainer').innerHTML=decisionCards.map((c,i)=>`<article class="audit-decision" data-decision="${c.id}"><h3>${i+1} · ${escapeHtml(c.title)}</h3><p>${escapeHtml(c.context)}</p><div class="decision-options">${c.options.map(o=>`<label class="decision-option"><input type="radio" name="${c.id}" value="${o.id}" ${c.selectedOptionId===o.id?'checked':''}/><span><strong>${escapeHtml(o.title)} ${o.recommended?'<small class="pill pill-success">推荐</small>':''}</strong><small>${escapeHtml(o.structure)} · ${escapeHtml(o.binding)}</small><small>${escapeHtml(o.outcome)}</small></span></label>`).join('')}</div><button class="btn btn-primary" data-apply-decision="${c.id}">${c.status==='applied'?'已应用 · 再次核查':'应用所选方案'}</button>${c.appliedNote?`<p class="decision-applied">${escapeHtml(c.appliedNote)}</p>`:''}</article>`).join('');
    $('auditCardsContainer').querySelectorAll('input').forEach(input=>input.onchange=()=>{decisionCards.find(c=>c.id===input.name).selectedOptionId=input.value;});
    $('auditCardsContainer').querySelectorAll('[data-apply-decision]').forEach(button=>button.onclick=()=>{
      const c=decisionCards.find(c=>c.id===button.dataset.applyDecision),option=c.options.find(o=>o.id===c.selectedOptionId);
      if(option.id==='opt-pivot-dispatch'){executePruneLane('lane-incore','决策卡确认停滞止损');ensureDispatchLaneRunning();c.appliedNote='已剪枝 InCore 停滞路径，并转向编排核查。';}
      else if(option.id==='opt-stage3-prefetch'){spawnQuickHypothesisRun('#3','incore','三级预取：先核查 Vec 234KB 越界风险');c.appliedNote='已派生待验证候选，保留 #5 OOM 风险证据。';}
      else if(option.id==='opt-fastpath-ring'){
        if(!state.runs.some(r=>r.id==='#11'))state.runs.push({...D.BASE_RUNS.find(r=>r.id==='#11'),isRunning:false});
        if(!state.lanes.some(l=>l.id==='lane-fork'))state.lanes.push({...D.BASE_LANES.find(l=>l.id==='lane-fork'),status:'converged'});
        state.lanes.find(l=>l.id==='lane-fork').status='converged';state.selectedRunId='#11';state.gateCandidateId='#11';state.inspectorOpen=true;c.appliedNote='已采纳 #11 快路径，当前门禁为 6/6。';
      }
      else if(option.id==='opt-waive-v3'){state.contractDraft=cloneContract(state.contract);state.activeView='contract';state.inspectorOpen=false;c.appliedNote='已进入约束设置审查豁免；确认生效前保留现行 v3 门禁。';}
      else if(option.id==='opt-confirm-explicit'){Object.keys(state.contract.certainty).forEach(k=>state.contract.certainty[k]='explicit');state.contractDraft=cloneContract(state.contract);c.appliedNote='推断约束已明确锁定，已同步当前契约。';}
      else if(option.id==='opt-relax-v1'){state.contract=cloneContract(D.INITIAL_CONTRACT_V1);state.contractDraft=cloneContract(state.contract);state.contractEpochX=null;c.appliedNote='已切回 v1 门禁，版本流水保留本次决策。';}
      c.status='applied';state.auditEvents.push({ts:nowTs(),kind:'human',title:option.title,detail:c.appliedNote});
      state.contractHistory.push({version:state.contract.version,ts:nowTs(),summary:c.appliedNote});
      renderAll();renderDecisionCards();
    });
  }

  function wireStaticEvents() {
    const on=(id,event,fn)=>{if($(id))$(id).addEventListener(event,fn);};
    document.addEventListener('click',e=>{
      const view=e.target.closest('[data-view]');if(view){const prevView=state.activeView;state.activeView=view.dataset.view;state.inspectorOpen=false;if(state.activeView==='canvas'&&prevView!=='canvas'&&state.canvasScheme==='landscape'){landscapeReplayNeeded=true;lastLandscapeSnapshot=null;}if(state.activeView==='contract')state.contractDraft=cloneContract(state.contract);renderAll();}
      const scheme=e.target.closest('[data-canvas-scheme]');if(scheme){const target=SCHEME_TAB_TARGETS[scheme.dataset.canvasScheme];if(target){const prevScheme=state.canvasScheme;state.canvasScheme=target.scheme;if(target.bullseyeLayout)state.bullseyeLayout=target.bullseyeLayout;if(state.canvasScheme==='landscape'&&prevScheme!=='landscape'){landscapeReplayNeeded=true;lastLandscapeSnapshot=null;}renderAll();}}
      const act=e.target.closest('[data-act]');if(act){stopPlayback();loadActSnapshot(Number(act.dataset.act),{keepView:true});renderAll();}
      const group=e.target.closest('[data-goto-group]');if(group)navigateToContract(group.dataset.gotoGroup);
      const metric=e.target.closest('[data-stage-metric]');if(metric){const nextMetric=metric.dataset.stageMetric;const changed=nextMetric!==activeMetric;activeMetric=nextMetric;$('canvasCtxMenu').setAttribute('aria-hidden','true');$('canvasCtxTrigger').setAttribute('aria-expanded','false');if(changed&&state.canvasScheme==='landscape')landscapeMorphPending=true;renderOpenStage();}
      const gate=e.target.closest('[data-filter-gate]');if(gate){const val=gate.dataset.filterGate;state.bullseyeGateFilter=val==='all'||state.bullseyeGateFilter===Number(val)?null:Number(val);renderOpenStage();}
      const action=e.target.closest('[data-action]');if(action)handleAction(action.dataset.action);
      const quick=e.target.closest('[data-quick-cmd]');if(quick){$('composerInput').value=quick.dataset.quickCmd;updateComposerSendVisual();}
      if(!e.target.closest('#canvasCtxDropdown')){$('canvasCtxMenu').setAttribute('aria-hidden','true');$('canvasCtxTrigger').setAttribute('aria-expanded','false');}
    });
    // macOS dispatches Control-click as contextmenu rather than click.
    document.addEventListener('contextmenu',e=>{
      const node=e.target.closest('.canvas-node');if(!node||!e.ctrlKey)return;
      e.preventDefault();const r=state.runs.find(r=>node.dataset.runId===r.id||node.getAttribute('aria-label')?.startsWith(r.id+' '));
      if(r)selectStageRun(r,e);
    });
    on('canvasCtxTrigger','click',()=>{const open=$('canvasCtxTrigger').getAttribute('aria-expanded')!=='true';$('canvasCtxTrigger').setAttribute('aria-expanded',String(open));$('canvasCtxMenu').setAttribute('aria-hidden',String(!open));if(open)$('canvasCtxMenu').querySelector('button')?.focus();});
    on('canvasCtxMenu','keydown',e=>{const buttons=[...$('canvasCtxMenu').querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();buttons[(i+(e.key==='ArrowDown'?1:buttons.length-1))%buttons.length].focus();}});
    on('themeToggleBtn','click',()=>{state.theme=state.theme==='dark'?'light':'dark';renderShell();if(state.activeView==='diff')renderDiffView();else if(state.activeView==='gate')renderGateView();if(state.canvasScheme==='landscape'&&landscapeEngine)buildLandscapeGradients();else if(state.canvasScheme==='bullseye'&&state.activeView==='canvas')renderOpenStage();});
    on('playbackBtn','click',togglePlayback);
    ['stepPrevBtn','stepNextBtn'].forEach((id,i)=>on(id,'click',()=>{stopPlayback();loadActSnapshot(Math.max(0,Math.min(4,state.act+(i?1:-1))),{keepView:true});renderAll();}));
    on('multiSelectToggleBtn','click',()=>{state.multiSelectMode=!state.multiSelectMode;renderShell();renderOpenStage();});
    on('compareSelectedGoBtn','click',()=>{state.diffRunIds=[...state.selectedCompareIds];state.activeView='diff';state.inspectorOpen=false;renderAll();});
    on('compareSelectedClearBtn','click',()=>{state.selectedCompareIds=[];renderOpenStage();renderCompareFloatBar();});
    on('composerHeaderToggle','click',()=>{state.threadOpen=!state.threadOpen;renderComposerDock();});
    on('composerSettingsBtn','click',()=>navigateToContract());
    on('composerAttachBtn','click',()=>{const menu=$('composerAttachMenu');menu.hidden=!menu.hidden;$('composerAttachBtn').setAttribute('aria-expanded',String(!menu.hidden));});
    document.addEventListener('click',e=>{
      const attach=e.target.closest('[data-attach-context]');
      if(attach){const contract=attach.dataset.attachContext==='contract';addComposerChip({id:contract?'active-contract':'node-'+state.selectedRunId,label:contract?'契约 '+state.contract.version:'实验 '+state.selectedRunId});}
      const remove=e.target.closest('[data-remove-context]');if(remove){state.attachedChips=state.attachedChips.filter(ch=>ch.id!==remove.dataset.removeContext);renderComposerDock();}
      if(!e.target.closest('.agent-attach-wrap')){$('composerAttachMenu').hidden=true;$('composerAttachBtn').setAttribute('aria-expanded','false');}
      if(attach){$('composerAttachMenu').hidden=true;$('composerAttachBtn').setAttribute('aria-expanded','false');$('composerInput').focus();}
    });
    on('composerInput','input',updateComposerSendVisual);on('composerForm','submit',e=>{e.preventDefault();const value=$('composerInput').value;$('composerInput').value='';handleComposerSubmit(value);});
    const panel=(id,button)=>{const el=$(id);el.hidden=!el.hidden;$(button)?.setAttribute('aria-expanded',String(!el.hidden));};
    on('inspectorToggle','click',()=>{state.inspectorOpen=!state.inspectorOpen;syncLandscapeSelection();renderInspectorPopover();});
    wireInspectorOutsideDismiss();
    wireInspectorRadarPreview();
    on('auditToggle','click',()=>{renderDecisionCards();panel('auditPanel','auditToggle');});
    on('closeAuditPanelBtn','click',()=>{$('auditPanel').hidden=true;$('auditToggle').setAttribute('aria-expanded','false');});
    on('infoToggle','click',()=>panel('infoPanel','infoToggle'));on('closeInfoPanelBtn','click',()=>{$('infoPanel').hidden=true;});
    on('sourceToggle','click',()=>openSingleToolModal('source-view'));
    on('openPerfLaneBtn','click',()=>openSingleToolModal('perf-lane'));
    on('openComputeExplorerBtn','click',()=>openSingleToolModal('compute-explorer'));
    on('editorialBudgetBtn','click',()=>{navigateToContract();$('inlineMaxRuns')?.focus();});
    on('proposalQuickBtn','click',()=>openGenericModal('开放舞台设计与证据约定',D.PROPOSAL_HTML,false));
    on('usageOpen','click',()=>$('usageWindow').showModal());on('usageClose','click',()=>$('usageWindow').close());
    document.querySelectorAll('.prompt-copy').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.parentElement.querySelector('pre').textContent);$('usageCopyStatus').textContent='已复制';}catch{$('usageCopyStatus').textContent='请选中文字复制';}});
    on('proposalOpenBtn','click',()=>openGenericModal('开放舞台设计与证据约定',D.PROPOSAL_HTML,false));on('openLedgerBtn','click',openAuditDrawer);
    const closes={closeAuditDrawerBtn:'auditDrawerBackdrop',closeForkModalBtn:'forkModalBackdrop',cancelForkModalBtn:'forkModalBackdrop',closeCodeModalBtn:'codeModalBackdrop',cancelCodeModalBtn:'codeModalBackdrop',closeGenericModalBtn:'genericModalBackdrop'};
    Object.entries(closes).forEach(([id,target])=>on(id,'click',()=>{$(target).hidden=true;}));on('closeToolModalBtn','click',closeToolModal);
    document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;closeToolModal();document.querySelectorAll('.modal-backdrop,.floating-panel').forEach(el=>el.hidden=true);state.inspectorOpen=false;state.threadOpen=false;renderComposerDock();$('canvasCtxMenu').setAttribute('aria-hidden','true');$('canvasCtxTrigger').setAttribute('aria-expanded','false');state.bullseyeGateFilter=null;renderOpenStage();});
    wireStageGestures();
    // One tooltip owner; strip native titles on existing and newly rendered fragments.
    const strip=()=>document.querySelectorAll('[title]').forEach(el=>{if(!el.dataset.tip)el.dataset.tip=el.getAttribute('title');el.removeAttribute('title');});
    new MutationObserver(strip).observe(document.body,{childList:true,subtree:true});strip();
    const tip=$('demoHoverTip');
    document.addEventListener('pointerover',e=>{const el=e.target.closest('[data-tip]');if(!el)return;tip.textContent=el.dataset.tip;tip.hidden=false;const box=el.getBoundingClientRect();tip.style.left=Math.min(box.left,innerWidth-320)+'px';tip.style.top=(box.bottom+8>innerHeight-60?box.top-48:box.bottom+8)+'px';});
    document.addEventListener('pointerout',e=>{if(e.target.closest('[data-tip]'))tip.hidden=true;});
    document.addEventListener('focusin',e=>{const el=e.target.closest('[data-tip]');if(el){const b=el.getBoundingClientRect();tip.textContent=el.dataset.tip;tip.hidden=false;tip.style.left=Math.min(b.left,innerWidth-320)+'px';tip.style.top=b.bottom+8+'px';}});document.addEventListener('focusout',()=>tip.hidden=true);
    // v50: debounced pixel-matched re-render keeps 1 SVG unit === 1 CSS pixel on resize.
    let structuredResizeTimer;
    window.addEventListener('resize',()=>{
      if(state.activeView==='canvas'){renderOpenStage();return;}
      clearTimeout(structuredResizeTimer);
      structuredResizeTimer=setTimeout(()=>{
        if(state.activeView==='diff')renderDiffView();
        else if(state.activeView==='gate')renderGatePlot(false);
      },120);
    });
  }
  // Dismiss the experiment-detail panel only on a genuine click outside it.
  // A press is a candidate only while the panel is open; a >5px drag is a pan/marquee
  // gesture, while panel content, experiment nodes and the toggle button all own their
  // own click behaviour, so none of them may trigger a dismissal.
  function wireInspectorOutsideDismiss() {
    let press = null;
    document.addEventListener('pointerdown', (e) => {
      press = (state.inspectorOpen && e.button === 0) ? { x: e.clientX, y: e.clientY, target: e.target } : null;
    }, true);
    document.addEventListener('pointerup', (e) => {
      const start = press;
      press = null;
      if (!start || !state.inspectorOpen) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) return;
      const t = start.target;
      if (t && t.closest && (t.closest('#inspectorPanel') || t.closest('#inspectorToggle') || t.closest('.canvas-node'))) return;
      state.inspectorOpen = false;
      syncLandscapeSelection();
      renderInspectorPopover();
    }, true);
  }
  function wireStageGestures() {
    const svg=$('stageSvg');let gesture=null;
    svg.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.target.closest('.canvas-node,[role="button"],a'))return;
      gesture={x:e.clientX,y:e.clientY};svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove',e=>{
      if(!gesture||Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<=5)return;
      $('screenOverlay').innerHTML='';
      svgEl('rect',{x:Math.min(e.clientX,gesture.x),y:Math.min(e.clientY,gesture.y),width:Math.abs(e.clientX-gesture.x),height:Math.abs(e.clientY-gesture.y),class:'marquee-box'},$('screenOverlay'));
    });
    svg.addEventListener('pointerup',e=>{
      if(!gesture)return;const start=gesture;gesture=null;$('screenOverlay').innerHTML='';
      if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<=5)return;
      const left=Math.min(e.clientX,start.x),right=Math.max(e.clientX,start.x),top=Math.min(e.clientY,start.y),bottom=Math.max(e.clientY,start.y);
      const nodes=[...document.querySelectorAll('#scene .canvas-node')];
      state.selectedCompareIds=state.runs.filter(r=>{
        if(!numeric(r)||!r.buildOk||!r.testsOk)return false;
        const node=nodes.find(n=>n.dataset.runId===r.id||n.getAttribute('aria-label')?.startsWith(r.id+' '));
        if(!node)return false;const box=node.getBoundingClientRect();
        return box.right>=left&&box.left<=right&&box.bottom>=top&&box.top<=bottom;
      }).map(r=>r.id);
      renderOpenStage();renderCompareFloatBar();
    });
    svg.addEventListener('pointercancel',()=>{gesture=null;$('screenOverlay').innerHTML='';});
    svg.addEventListener('pointerleave',()=>{setLandscapeHover(null);setBullseyeHover(null);});
    window.addEventListener('blur',()=>{setLandscapeHover(null);setBullseyeHover(null);});
  }

  // ---------- Boot ----------
  wireStaticEvents();
  loadActSnapshot(4, { defaultView: 'canvas' });
  renderAll();
})();
