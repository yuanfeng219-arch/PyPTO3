/* qk_plan -> qk_pv -> csa_merge_pack_publish 72-core (24 Core Groups) Runtime Trace view.
 * Backed by unmodified per-core DFX measurements from _jit_l3_decode_csa_20260903_010617
 * and unified 3-act compute-semantics metadata (valid_block_mask / qk_order).
 */
(function (global) {
  'use strict';

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtUs = v => (Number.isFinite(v) ? v.toFixed(1) + ' µs' : '—');
  const fmtShortUs = v => (Number.isFinite(v) ? Math.round(v) + ' µs' : '—');
  const fmtSigned = v => (Number.isFinite(v) ? (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + ' µs' : '—');

  // Exact real Perf Lane criticalPath from _jit_l3_decode_csa_20260903_010617 (perf-lane-slz/result.html)
  const PERF_LANE_CRITICAL_PATH = {
    '0': {
      windowUs: 4823.6,
      steps: [
        { name: 'hc_pre_linear', spanUs: 103.6, contribUs: 103.6, blocks: 64 },
        { name: 'hc_pre_linear_reduce', spanUs: 10.7, contribUs: 8.2, blocks: 16 },
        { name: 'split_pre_post', spanUs: 35.2, contribUs: 40.0, blocks: 32 },
        { name: 'mix_x', spanUs: 19.5, contribUs: 21.6, blocks: 32 },
        { name: 'rms_norm', spanUs: 30.8, contribUs: 25.6, blocks: 32 },
        { name: 'qr_proj_matmul', spanUs: 86.9, contribUs: 99.7, blocks: 16 },
        { name: 'qr_rms_norm_quant', spanUs: 111.3, contribUs: 29.9, blocks: 32 },
        { name: 'idx_qr_proj_matmul', spanUs: 190.1, contribUs: 201.7, blocks: 128 },
        { name: 'idx_qr_proj_dequant', spanUs: 40.5, contribUs: 34.0, blocks: 8 },
        { name: 'qr_rope', spanUs: 252.2, contribUs: 261.1, blocks: 512 },
        { name: 'qr_hadamard_matmul', spanUs: 152.5, contribUs: 153.5, blocks: 256 },
        { name: 'qr_hadamard_quant', spanUs: 316.0, contribUs: 319.3, blocks: 256 },
        { name: 'indexer_score_leaf_wave_aic + indexer_score_leaf_wave_aiv', short: 'indexer_leaf', spanUs: 147.7, contribUs: 830.2, blocks: 24 },
        { name: 'indexer_topk_group_wave', spanUs: 132.7, contribUs: 140.8, blocks: 48 },
        { name: 'indexer_topk_query_merge', spanUs: 161.4, contribUs: 176.1, blocks: 256 },
        { name: 'csa_slots_build_valid_qk_plan', short: 'qk_plan', role: 'ctx-up', stepKey: 'csa_slots_build_valid_qk_plan', spanUs: 114.7, contribUs: 123.8, blocks: 1 },
        { name: 'qk_pv_aic + qk_pv_aiv', short: 'qk_pv', role: 'current', stepKey: 'qk_pv', spanUs: 886.4, contribUs: 895.3, blocks: 24 },
        { name: 'csa_merge_pack_publish', short: 'merge', role: 'ctx-down', stepKey: 'csa_merge_pack_publish', spanUs: 710.7, contribUs: 208.5, blocks: 48 },
        { name: 'o_group_a2a_wait', short: 'a2a_wait', spanUs: 663.0, contribUs: 666.2, blocks: 1 },
        { name: 'o_group_a2a_gather', spanUs: 35.7, contribUs: 42.0, blocks: 48 },
        { name: 'o_group_a2a_complete', spanUs: 7.7, contribUs: 17.2, blocks: 1 },
        { name: 'tp_o_a', spanUs: 35.0, contribUs: 40.6, blocks: 16 },
        { name: 'tp_o_a_quant', spanUs: 12.6, contribUs: 96.9, blocks: 6 },
        { name: 'tp_o_b', spanUs: 25.1, contribUs: 38.6, blocks: 16 },
        { name: 'tp_o_b_dequant', spanUs: 33.6, contribUs: 91.3, blocks: 12 },
        { name: 'tp_o_b_publish', spanUs: 23.1, contribUs: 52.9, blocks: 24 },
        { name: 'tp_o_rs_wait', spanUs: 1.2, contribUs: 5.9, blocks: 1 },
        { name: 'tp_o_rs_reduce', spanUs: 13.0, contribUs: 18.8, blocks: 48 },
        { name: 'tp_o_rs_complete', spanUs: 3.9, contribUs: 18.2, blocks: 1 },
        { name: 'hc_post', spanUs: 55.5, contribUs: 62.1, blocks: 64 },
      ],
    },
    '1': {
      windowUs: 3751.5,
      steps: [
        { name: 'hc_pre_rms', spanUs: 24.7, contribUs: 24.7, blocks: 32 },
        { name: 'split_pre_post', spanUs: 25.1, contribUs: 119.1, blocks: 32 },
        { name: 'mix_x', spanUs: 20.2, contribUs: 20.4, blocks: 32 },
        { name: 'rms_norm', spanUs: 25.9, contribUs: 27.3, blocks: 32 },
        { name: 'qr_proj_matmul', spanUs: 89.5, contribUs: 102.2, blocks: 16 },
        { name: 'qr_rms_norm_quant', spanUs: 96.2, contribUs: 14.0, blocks: 32 },
        { name: 'idx_qr_proj_matmul', short: 'idx_qr', spanUs: 406.3, contribUs: 428.6, blocks: 128 },
        { name: 'idx_qr_proj_dequant', spanUs: 35.1, contribUs: 55.9, blocks: 8 },
        { name: 'qr_rope', spanUs: 278.2, contribUs: 291.5, blocks: 512 },
        { name: 'qr_hadamard_matmul', spanUs: 253.0, contribUs: 295.4, blocks: 256 },
        { name: 'qr_hadamard_quant', spanUs: 163.2, contribUs: 167.9, blocks: 256 },
        { name: 'indexer_score_leaf_wave_aic + indexer_score_leaf_wave_aiv', short: 'indexer_leaf', spanUs: 150.6, contribUs: 170.3, blocks: 24 },
        { name: 'indexer_topk_group_wave', spanUs: 144.1, contribUs: 150.9, blocks: 48 },
        { name: 'indexer_topk_query_merge', spanUs: 106.4, contribUs: 113.6, blocks: 256 },
        { name: 'csa_slots_build_valid_qk_plan', short: 'qk_plan', role: 'ctx-up', stepKey: 'csa_slots_build_valid_qk_plan', spanUs: 114.0, contribUs: 121.4, blocks: 1 },
        { name: 'qk_pv_aic + qk_pv_aiv', short: 'qk_pv', role: 'current', stepKey: 'qk_pv', spanUs: 948.5, contribUs: 957.7, blocks: 24 },
        { name: 'csa_merge_pack_publish', short: 'merge', role: 'ctx-down', stepKey: 'csa_merge_pack_publish', spanUs: 797.0, contribUs: 210.0, blocks: 48 },
        { name: 'o_group_a2a_wait', spanUs: 1.3, contribUs: 4.8, blocks: 1 },
        { name: 'o_group_a2a_gather', spanUs: 32.1, contribUs: 38.4, blocks: 48 },
        { name: 'o_group_a2a_complete', spanUs: 2.9, contribUs: 16.3, blocks: 1 },
        { name: 'tp_o_a', spanUs: 118.4, contribUs: 123.4, blocks: 16 },
        { name: 'tp_o_a_quant', spanUs: 10.8, contribUs: 16.9, blocks: 6 },
        { name: 'tp_o_b', spanUs: 38.2, contribUs: 50.3, blocks: 16 },
        { name: 'tp_o_b_dequant', spanUs: 32.1, contribUs: 80.2, blocks: 12 },
        { name: 'tp_o_b_publish', spanUs: 24.4, contribUs: 41.9, blocks: 24 },
        { name: 'tp_o_rs_wait', spanUs: 4.2, contribUs: 7.0, blocks: 1 },
        { name: 'tp_o_rs_reduce', spanUs: 12.6, contribUs: 19.2, blocks: 48 },
        { name: 'tp_o_rs_complete', spanUs: 10.8, contribUs: 23.1, blocks: 1 },
        { name: 'hc_post', spanUs: 53.1, contribUs: 59.1, blocks: 64 },
      ],
    },
  };

  function mount(host, options) {
    const opts = options || {};
    const isSpatialVisual = () => !!global.document?.body?.classList?.contains('csa-visual');
    const CHEVRON = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

    // Single floating tooltip reused for every [data-rt-tip] trigger (no native title).
    let hoverTip = null;
    function getHoverTip() {
      if (!hoverTip || !hoverTip.isConnected) {
        hoverTip = document.createElement('div');
        hoverTip.className = 'csa-rt-hover-tip';
        hoverTip.setAttribute('role', 'tooltip');
        hoverTip.hidden = true;
        document.body.appendChild(hoverTip);
      }
      return hoverTip;
    }
    function hideHoverTip() {
      if (hoverTip) {
        hoverTip.hidden = true;
        hoverTip.classList.remove('is-rich');
      }
    }
    function positionPointerTip(tip, clientX, clientY, anchorRect) {
      const gap = 16;
      const pad = 12;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tipW = tip.offsetWidth;
      const tipH = tip.offsetHeight;
      let x = clientX + gap;
      if (x + tipW > vw - pad) x = clientX - tipW - gap;
      x = Math.max(pad, Math.min(x, vw - tipW - pad));
      let y = anchorRect ? Math.max(anchorRect.bottom + 10, clientY + 14) : clientY + gap;
      if (y + tipH > vh - pad) {
        y = anchorRect ? Math.min(anchorRect.top - tipH - 10, clientY - tipH - 14) : clientY - tipH - gap;
      }
      y = Math.max(pad, Math.min(y, vh - tipH - pad));
      tip.style.left = Math.round(x) + 'px';
      tip.style.top = Math.round(y) + 'px';
    }
    function showHoverTip(target) {
      const text = target.getAttribute('data-rt-tip');
      if (!text) return;
      const tip = getHoverTip();
      tip.classList.remove('is-rich');
      tip.textContent = text;
      tip.hidden = false;
      const tr = target.getBoundingClientRect();
      const box = tip.getBoundingClientRect();
      const left = Math.max(8, Math.min(window.innerWidth - box.width - 8, tr.left + (tr.width - box.width) / 2));
      const above = tr.top - box.height - 6;
      tip.style.left = left + 'px';
      tip.style.top = (above >= 8 ? above : tr.bottom + 6) + 'px';
    }
    const tipTrigger = node => {
      const t = node?.closest?.('[data-rt-tip]');
      if (!t || t.closest('.csa-rt-rows')) return null;
      return t;
    };
    const onTipOver = event => {
      const t = tipTrigger(event.target);
      if (t) showHoverTip(t);
    };
    const onTipOut = event => {
      const t = tipTrigger(event.target);
      if (t && !t.contains(event.relatedTarget)) { hideHoverTip(); const next = tipTrigger(event.relatedTarget); if (next) showHoverTip(next); }
    };
    const onTipFocusIn = event => {
      const t = tipTrigger(event.target);
      if (t) showHoverTip(t);
    };
    const onTipFocusOut = () => hideHoverTip();
    [host, opts.row2Slot].forEach(el => {
      if (!el) return;
      el.addEventListener('pointerover', onTipOver);
      el.addEventListener('pointerout', onTipOut);
      el.addEventListener('focusin', onTipFocusIn);
      el.addEventListener('focusout', onTipFocusOut);
      el.addEventListener('click', event => {
        if (event.target?.closest?.('.csa-rt-row')) return;
        hideHoverTip();
      });
    });
    host.addEventListener('scroll', hideHoverTip, true);
    let state = {
      rank: 0,
      scenario: null,
      lens: 'runtime', // 'runtime' | 'static'
      showStaticReference: true,
      selectedGroup: null, // null = no group selected; click any group to open Group inspector & expand inline 3-track detail
      expandedGroups: new Set(),
      expandAllTracks: false,
      selectedAct: null, // null | 'act1-qk-plan-barrier' | 'act2-qk-pv-parity' | 'act3-invalid-zero-flow'
      sortBy: (['lane', 'group', 'duration'].includes(new URLSearchParams(global.location.search).get('sort')) ? new URLSearchParams(global.location.search).get('sort') : 'duration'), // 'lane' | 'group' | 'duration'
      showPlan: true,
      showAiv1Idle: false, // secondary compiler white-box signal (off by default to focus on 3-act chain)
      showMerge: true,
      highlightStep: null, // null | 'csa_slots_build_valid_qk_plan' | 'qk_pv' | 'csa_merge_pack_publish'
      showOptPanel: false,
      openPopover: null, // null | 'layers' | 'diag'
      optEnabled: {
        'act1-qk-plan-barrier': true,
        'act2-qk-pv-parity': true,
        'act3-invalid-zero-flow': true,
      },
    };
    // Keep the open-canvas view intact when returning from a work item.
    if (opts.viewState) {
      Object.assign(state, opts.viewState.state, { expandedGroups: new Set(opts.viewState.state.expandedGroups) });
    }
    let restoredScroll = opts.viewState?.scrollTop ?? null;
    const logicalLaneOf = g => g?.workMix?.logicalLane ?? (((g?.group ?? 0) % 3) * 8 + Math.floor((g?.group ?? 0) / 3));
    const groupValidInfo = g => {
      const lane = logicalLaneOf(g);
      const blk = state.scenario?.blocks?.[lane];
      const valid = blk ? blk.validCount : (g?.workMix?.valid ?? 25);
      const slots = blk ? blk.entries.length : (lane < 8 ? 54 : 53);
      return { lane, valid, slots, invalid: Math.max(0, slots - valid) };
    };

    function rootData() {
      return global.PTO_CSA_QK_RUNTIME_TRACE || null;
    }

    function rankData() {
      const root = rootData();
      if (!root || !root.ranks) return null;
      return root.ranks[String(state.rank)] || root.ranks['0'] || null;
    }

    function storyActs() {
      return rootData()?.storyChain?.acts || [];
    }

    function currentAct() {
      if (!state.selectedAct) return null;
      return storyActs().find(a => a.id === state.selectedAct) || null;
    }

    function windowBounds(rd) {
      const plan = rd.chain?.qkPlan || null;
      const originUs = state.showPlan && plan ? plan.startUs : rd.windowOriginUs;
      const endUs = state.showMerge ? rd.mergeEndUs : rd.qkEndUs;
      const rawSpanUs = Math.max(1, endUs - originUs);
      return { originUs, endUs, spanUs: rawSpanUs * 1.015, rawSpanUs, plan };
    }

    function laneStats(groupIndex) {
      const block = state.scenario?.blocks?.[groupIndex];
      if (!block) return null;
      let original = 0, compressed = 0, invalid = 0;
      for (const entry of block.entries) {
        const item = state.scenario.byId.get(entry.id);
        if (!item) continue;
        if (!item.valid) invalid++;
        else if (item.sparseBlock === 0) original++;
        else compressed++;
      }
      const firstValid = block.entries.find(e => state.scenario.byId.get(e.id)?.valid)?.id ?? block.entries[0]?.id ?? null;
      return { total: block.entries.length, valid: original + compressed, original, compressed, invalid, firstValidId: firstValid };
    }

    function orderedGroups(rd) {
      const list = rd.groups.slice();
      if (state.sortBy === 'lane') {
        list.sort((a, b) => logicalLaneOf(a) - logicalLaneOf(b));
      } else if (state.sortBy === 'duration') {
        if (state.lens === 'static') {
          list.sort((a, b) => groupValidInfo(b).valid - groupValidInfo(a).valid || logicalLaneOf(a) - logicalLaneOf(b));
        } else {
          list.sort((a, b) => b.aic.durUs - a.aic.durUs || logicalLaneOf(a) - logicalLaneOf(b));
        }
      } else {
        list.sort((a, b) => a.group - b.group);
      }
      return list;
    }

    function actMetricTag(act, rd) {
      const c = rd.chain;
      if (!c) return act.tag;
      if (act.id === 'act1-qk-plan-barrier') {
        return c.qkPlan.durUs.toFixed(0) + ' µs · 1/72 核';
      }
      if (act.id === 'act2-qk-pv-parity') {
        return rd.summary.aicMaxMinRatio.toFixed(2) + '× · 12 慢 / 12 快';
      }
      if (act.id === 'act3-invalid-zero-flow') {
        return '+' + c.breakdown.qkAiv0TailUs.toFixed(0) + ' µs 写零 · ' + c.workProfile.mergeLoopInvalidPct.toFixed(0) + '% 空算';
      }
      return act.tag;
    }

    function buildStoryStripHtml(rd) {
      const acts = storyActs();
      const c = rd.chain;
      if (!acts.length || !c) return '';
      const proj = c.projectedAfterFix;
      const pills = acts.map(act => {
        const isSel = state.selectedAct === act.id;
        return (
          '<button type="button" class="csa-rt-act-pill' + (isSel ? ' is-active' : '') + '" data-rt-act="' + esc(act.id) + '" aria-pressed="' + isSel + '" title="' + esc(act.title) + '">' +
            '<span class="csa-rt-act-num">' + act.order + '</span>' +
            '<span class="csa-rt-act-copy">' +
              '<strong>' + esc(act.stage) + ' · ' + esc(act.tag) + '</strong>' +
              '<small>' + esc(actMetricTag(act, rd)) + '</small>' +
            '</span>' +
          '</button>'
        );
      }).join('');

      return (
        '<div class="csa-rt-story-strip" role="region" aria-label="valid_block_mask / qk_order 三幕运行诊断">' +
          '<div class="csa-rt-story-head">' +
            '<span class="csa-rt-story-kicker">三步关键链路实测</span>' +
            '<span class="csa-rt-story-kpi">' +
              '<b>' + c.chainSpanUs.toFixed(0) + ' µs</b>' +
              '（占整层 CSA ' + c.chainSharePct.toFixed(1) + '%）' +
              '<i>·</i>三处源码直修预计省 <b>~' + Math.round(proj.totalSavingUs) + ' µs</b>（−' + proj.chainSavingPct.toFixed(0) + '%）' +
            '</span>' +
            '<button type="button" class="btn btn-sm csa-rt-opt-trigger' + (state.showOptPanel ? ' is-active' : '') + '" data-rt-opt-open aria-pressed="' + state.showOptPanel + '">优化对比 & 源码 Diff (3 处) →</button>' +
          '</div>' +
          '<div class="csa-rt-act-row">' + pills + '</div>' +
        '</div>'
      );
    }

    function buildTopStripHtml(rd) {
      const s = rd.summary;
      const c = rd.chain;
      return (
        '<div class="csa-rt-controls">' +
          '<div class="csa-rt-controls-left">' +
            '<div class="segmented-control segmented-control-muted csa-rt-seg" role="group" aria-label="核组排序">' +
              '<button type="button" class="btn btn-sm' + (state.sortBy === 'group' ? ' is-selected' : '') + '" data-rt-sort="group" aria-pressed="' + (state.sortBy === 'group') + '">Group 序</button>' +
              '<button type="button" class="btn btn-sm' + (state.sortBy === 'duration' ? ' is-selected' : '') + '" data-rt-sort="duration" aria-pressed="' + (state.sortBy === 'duration') + '">耗时降序</button>' +
            '</div>' +
            '<div class="segmented-control segmented-control-muted csa-rt-seg" role="group" aria-label="链路阶段与叠加">' +
              (c?.qkPlan ? '<button type="button" class="btn btn-sm' + (state.showPlan ? ' is-selected' : '') + '" data-rt-toggle="plan" aria-pressed="' + state.showPlan + '">入口 qk_plan</button>' : '') +
              '<button type="button" class="btn btn-sm' + (state.showMerge ? ' is-selected' : '') + '" data-rt-toggle="merge" aria-pressed="' + state.showMerge + '">下游 Merge</button>' +
              '<button type="button" class="btn btn-sm' + (state.showAiv1Idle ? ' is-selected' : '') + '" data-rt-toggle="aiv1" aria-pressed="' + state.showAiv1Idle + '" title="编译白盒次要信号：SplitVectorKernel 为 AIV 1 生成 valid_shape=[0,0] 握手空壳">AIV 1 握手</button>' +
            '</div>' +
            '<span class="csa-rt-metrics-inline">' +
              '<b>' + s.aicMaxMinRatio.toFixed(2) + '×</b> 极差' +
              '<i>·</i>写零尾 <b>+' + (c ? c.breakdown.qkAiv0TailUs.toFixed(0) : s.aiv0TailMeanUs.toFixed(0)) + ' µs</b>' +
              (state.showMerge ? '<i>·</i>Merge 等待 <b>' + s.mergeSetupTotalPct.toFixed(1) + '%</b>' : '') +
            '</span>' +
          '</div>' +
          '<div class="csa-rt-legend" aria-label="泳道图例">' +
            (state.showPlan && c?.qkPlan ? '<span><i class="is-plan"></i>qk_plan (1核)</span>' : '') +
            '<span><i class="is-aic"></i>qk_pv 计算 (C / V0)</span>' +
            (state.showAiv1Idle ? '<span><i class="is-aiv1 is-hatched"></i>AIV 1 空握手</span>' : '') +
            (state.showMerge ? '<span><i class="is-msetup"></i>Merge 等待 (Setup)</span><span><i class="is-mkern"></i>Merge 计算</span>' : '') +
          '</div>' +
        '</div>'
      );
    }

    function buildStepsHtml(rd, bounds) {
      const origin = bounds.originUs;
      const plan = bounds.plan;
      const qkStart = Math.min(...rd.groups.map(g => Math.min(g.aic.startUs, g.aiv0.startUs, g.aiv1.startUs)));
      const qkEnd = rd.qkEndUs;
      const mergeStart = Math.min(...rd.groups.map(g => Math.min(g.merge0.startUs, g.merge1.startUs)));
      const mergeEnd = rd.mergeEndUs;
      const delta = mergeStart - qkEnd;

      const planAct = state.highlightStep === 'csa_slots_build_valid_qk_plan';
      const planDim = state.highlightStep && !planAct;
      const qkAct = state.highlightStep === 'qk_pv';
      const qkDim = state.highlightStep && !qkAct;
      const mAct = state.highlightStep === 'csa_merge_pack_publish';
      const mDim = state.highlightStep && !mAct;

      let html = '<div class="csa-rt-steps" aria-label="三步链路与交接">';

      if (state.showPlan && plan) {
        const gapPlan = Math.max(0, qkStart - plan.endUs);
        html +=
          '<button type="button" class="csa-rt-step-chip' + (planAct ? ' is-active' : '') + (planDim ? ' is-dimmed' : '') + '" data-rt-step="csa_slots_build_valid_qk_plan" aria-pressed="' + planAct + '" title="点击仅高亮 qk_plan（1/72 核串行 · 跨度 ' + plan.durUs.toFixed(1) + ' µs）">' +
            '<i style="background:#fd6e5d"></i><span>qk_plan</span>' +
            '<small>1 AIV · 0–' + Math.round(plan.endUs - origin) + 'µs</small>' +
          '</button>' +
          '<span class="csa-rt-step-link is-gap" title="qk_plan 完成后释放 qk_order 依赖，间隔 +' + gapPlan.toFixed(1) + ' µs">→ +' + Math.round(gapPlan) + 'µs</span>';
      }

      html +=
        '<button type="button" class="csa-rt-step-chip' + (qkAct ? ' is-active' : '') + (qkDim ? ' is-dimmed' : '') + '" data-rt-step="qk_pv" aria-pressed="' + qkAct + '" title="点击仅高亮 qk_pv（MIX 1:2 · 24 核组 · 12 慢 vs 12 快 · 跨度 ' + rd.qkSpanUs.toFixed(1) + ' µs）">' +
          '<i style="background:#80b7f7"></i><span>qk_pv</span>' +
          '<small>24 核组 · ' + Math.round(qkStart - origin) + '–' + Math.round(qkEnd - origin) + 'µs</small>' +
        '</button>';

      if (state.showMerge) {
        const linkHtml = delta < -1
          ? '<span class="csa-rt-step-link is-overlap" title="12 个快组完成后提前占核启动 Merge，与 12 个慢组重叠 ' + Math.abs(delta).toFixed(1) + ' µs，导致快组 Merge 73% Setup 空等">⇢ 快组抢跑 ' + Math.abs(delta).toFixed(0) + 'µs</span>'
          : '<span class="csa-rt-step-link">→</span>';
        html += linkHtml +
          '<button type="button" class="csa-rt-step-chip' + (mAct ? ' is-active' : '') + (mDim ? ' is-dimmed' : '') + '" data-rt-step="csa_merge_pack_publish" aria-pressed="' + mAct + '" title="点击仅高亮 csa_merge_pack_publish（48 AIV · 66–68% 压缩块循环为无效零块）">' +
            '<i style="background:#4fb899"></i><span>csa_merge_pack_publish</span>' +
            '<small>48 AIV · ' + Math.round(mergeStart - origin) + '–' + Math.round(mergeEnd - origin) + 'µs</small>' +
          '</button>';
      }
      html += '</div>';
      return html;
    }

    function staticMetrics(rd) {
      const infos = rd.groups.map(g => groupValidInfo(g));
      const minValid = Math.min(...infos.map(x => x.valid));
      const maxValid = Math.max(...infos.map(x => x.valid));
      const meanValid = infos.reduce((a, x) => a + x.valid, 0) / Math.max(1, infos.length);
      const qkStartUs = Math.min(...rd.groups.map(g => g.aic.startUs));
      const meanAicUs = rd.groups.reduce((a, g) => a + g.aic.durUs, 0) / Math.max(1, rd.groups.length);
      const staticMax = Math.max(1, ...infos.map(x => x.slots));
      return { minValid, maxValid, meanValid, qkStartUs, meanAicUs, staticMax };
    }

    // Both lenses share time-space anchors. Only the unit between them changes.
    function sharedStaticScale(rd, bounds) {
      const sm=staticMetrics(rd);
      const startUs=Math.max(bounds.originUs,bounds.plan?.endUs??sm.qkStartUs);
      const start=(startUs-bounds.originUs)/bounds.spanUs*100;
      const mean=(sm.qkStartUs+sm.meanAicUs-bounds.originUs)/bounds.spanUs*100;
      return {start,mean,at:value=>start+(value/sm.meanValid)*(mean-start)};
    }

    function buildAxisHtml(rd, bounds) {
      const isStatic = state.lens === 'static';
      const max = isStatic ? staticMetrics(rd).staticMax : bounds.spanUs;
      const scale = sharedStaticScale(rd,bounds);
      const values = isStatic ? [0, 5, 10, 15, 20, 25] : [0, 250, 500, 750, 1000, Math.round(bounds.rawSpanUs)];
      const ticks = [...new Set(values)].filter(v => v <= max).map(v =>
        '<span class="csa-rt-axis-tick" style="left:' + (isStatic ? scale.at(v) : v / max * 100).toFixed(4) + '%">' + v + (isStatic ? (v === 25 ? ' 任务' : '') : ' µs') + '</span>'
      ).join('');
      const plan = bounds.plan;
      const annotations = !isStatic && state.showPlan && plan
        ? '<span class="csa-rt-plan-note" style="left:' + ((plan.endUs - bounds.originUs) / max * 100).toFixed(4) + '%">qk_plan ' + Math.round(plan.durUs) + ' µs</span>' : '';
      return '<div class="csa-rt-axis' + (isStatic ? ' is-static' : '') + '">' +
        '<div class="csa-rt-col-id">' + (state.sortBy !== 'group' ? 'Lane · Group' : 'Group · Lane') + '</div>' +
        '<div class="csa-rt-axis-track">' + ticks + annotations + '</div>' +
        '<div class="csa-rt-col-stat">' + (isStatic ? 'tasks' : 'µs') + '</div></div>';
    }

    // The SVG keeps only neutral auxiliary hairlines; the primary qk_pv trace is an
    // HTML element so its S/C proportions can be segmented and FLIP-sampled precisely.
    // S/C weights mirror the Assignment card in csa-qk-work.js backdrop() exactly.
    // Anchor the complete span at the plan boundary in both lenses. Keep
    // the delay before each measured start distinct from execution time.
    function runtimeSpan(start, end, origin) {
      const left = Math.min(origin, start);
      const width = Math.max(0.35, end - left);
      const delay = (start - left) / width * 100;
      return 'left:' + left.toFixed(4) + '%;width:' + width.toFixed(4) + '%;--rt-delay:' + delay.toFixed(5) + '%';
    }

    function buildTaskRuler(g, rd, bounds, isStatic) {
      const info = groupValidInfo(g);
      const sm = staticMetrics(rd);
      const pct = time => (time - bounds.originUs) / bounds.spanUs * 100;
      const block = state.scenario?.blocks?.[info.lane];
      const sb0Count = block ? block.sb0Count : (g.workMix?.sb0 ?? 0);
      const cmpCount = block ? block.cmpCount : (g.workMix?.cmp ?? 0);
      const sbWeight = sb0Count;
      const cmpWeight = cmpCount * 5;
      const totalWeight = Math.max(1, sbWeight + cmpWeight);
      const sbRatio = sbWeight / totalWeight;
      const cmpRatio = 1 - sbRatio;
      // y=7 is the exact vertical center of the 14px lane container.
      const line = (x1, x2, cls) =>
        '<line class="' + cls + '" x1="' + x1.toFixed(6) + '%" x2="' + x2.toFixed(6) + '%" y1="7" y2="7" vector-effect="non-scaling-stroke"/>';
      let svg = '<svg class="csa-rt-task-ruler' + (isStatic ? ' is-static' : g.tier === 'slow' ? ' is-slow' : ' is-fast') + '" width="100%" height="14" aria-hidden="true">';
      const segments =
          '<span class="csa-rt-sc-seg is-sb0" style="width:' + (sbRatio * 100).toFixed(3) + '%"></span>' +
          '<span class="csa-rt-sc-seg is-cmp" style="width:' + (cmpRatio * 100).toFixed(3) + '%"></span>';
      let bar;
      if (isStatic) {
        const scale=sharedStaticScale(rd,bounds);
        const end=scale.at(info.valid);
        svg += line(end, Math.min(100,scale.at(info.slots)), 'csa-rt-slot-ghost');
        bar = '<span class="csa-rt-sc-bar is-static" data-morph-lane="' + info.lane + '" data-morph-role="lane-sc-bar" data-morph-sb-ratio="0" data-morph-mode="static" style="left:' + scale.start.toFixed(4) + '%;width:' + (end-scale.start).toFixed(4) + '%">' + segments + '</span>';
      } else {
        const start = pct(g.aic.startUs);
        const end = pct(g.aiv0.endUs);
        const span = runtimeSpan(start, end, sharedStaticScale(rd, bounds).start);
        const plan = bounds.plan;
        if (state.showPlan && plan && g.group === plan.group) svg += line(pct(plan.startUs), pct(plan.endUs), 'csa-rt-plan-hairline');
        if (state.showMerge) {
          const m = g.merge0;
          const kernelStart = Math.min(m.endUs, m.startUs + m.setupUs);
          svg += line(end, pct(kernelStart), 'csa-rt-wait-hairline');
          svg += line(pct(kernelStart), pct(m.endUs), 'csa-rt-merge-hairline');
        }
        bar = '<span class="csa-rt-sc-bar is-runtime" data-morph-lane="' + info.lane + '" data-morph-role="lane-sc-bar" data-morph-sb-ratio="' + sbRatio.toFixed(4) + '" data-morph-mode="runtime" style="' + span + '">' +
          segments +
        '</span>';
      }
      return svg + '</svg>' + bar;
    }

    // In-core miniature pipeline: 3 cores × 3 pipes, exactly isomorphic to the
    // AIC / AIV 0 / AIV 1 lanes in csa-qk-pipeline-instance.js. Rail proportions
    // come from that module's logical schedule, so the outer strip and the in-core
    // view never disagree about phase order or busy/gap structure.
    const INCORE_RAIL_DEFS = [
      { key: 'aic-mte2', label: 'MTE2' },
      { key: 'aic-cube', label: 'Cube' },
      { key: 'aic-fix', label: 'FIX' },
      { key: 'aiv0-mte2', label: 'MTE2' },
      { key: 'aiv0-vec', label: 'Vector' },
      { key: 'aiv0-mte3', label: 'MTE3' },
      { key: 'aiv1-mte2', label: 'MTE2' },
      { key: 'aiv1-vec', label: 'Vector' },
      { key: 'aiv1-mte3', label: 'MTE3' },
    ];
    const INCORE_GROUPS = ['AIC', 'AIV 0', 'AIV 1'];
    const INCORE_RUNTIME_COLORS = {
      'aic-mte2': '#6e8aa4', 'aic-cube': '#a08063', 'aic-fix': '#94897a',
      'aiv0-mte2': '#6484a0', 'aiv0-vec': '#6f9c94', 'aiv0-mte3': '#7f9270',
      'aiv1-mte2': '#5d7891', 'aiv1-vec': '#618b84', 'aiv1-mte3': '#728466',
    };
    const INCORE_STATIC_COLORS = {
      'aic-mte2': 'rgba(226,232,240,.20)', 'aic-cube': 'rgba(226,232,240,.38)', 'aic-fix': 'rgba(226,232,240,.28)',
      'aiv0-mte2': 'rgba(226,232,240,.20)', 'aiv0-vec': 'rgba(226,232,240,.34)', 'aiv0-mte3': 'rgba(226,232,240,.20)',
      'aiv1-mte2': 'rgba(226,232,240,.14)', 'aiv1-vec': 'rgba(226,232,240,.24)', 'aiv1-mte3': 'rgba(226,232,240,.14)',
    };
    const incoreRailCache = new Map();

    function incoreRailKey(event) {
      if (!event) return null;
      if (event.core === 'aic') {
        if (event.pipe === 'M') return 'aic-cube';
        if (event.pipe === 'FIX') return 'aic-fix';
        if (event.pipe === 'MTE2') return 'aic-mte2';
        return null;
      }
      if (event.core === 'aiv0') {
        if (event.pipe === 'MTE2') return 'aiv0-mte2';
        if (event.pipe === 'V') return 'aiv0-vec';
        if (event.pipe === 'MTE3') return 'aiv0-mte3';
        return null;
      }
      if (event.core === 'aiv1') {
        const uid = String(event.uid || '');
        if (uid.includes('mte2')) return 'aiv1-mte2';
        if (uid.includes('mte3')) return 'aiv1-mte3';
        return 'aiv1-vec';
      }
      return null;
    }

    function incoreRailSegments(g) {
      const lane = logicalLaneOf(g);
      const block = state.scenario?.blocks?.[lane];
      if (!block || !state.scenario?.byId || !global.PtoCsaQkPipelineInstance || !global.PtoCsaQkWork) return null;
      const entry = block.entries.find(item => state.scenario.byId.get(item.id)?.valid) || block.entries[0];
      const workItem = entry ? state.scenario.byId.get(entry.id) : null;
      if (!workItem) return null;
      const cacheKey = state.rank + ':' + lane + ':' + workItem.id + ':' + (workItem.valid ? 'v' : 'i');
      if (incoreRailCache.has(cacheKey)) return incoreRailCache.get(cacheKey);
      let result = null;
      try {
        const detail = global.PtoCsaQkWork.getWorkItemDetails(workItem.id, state.scenario.queue, state.scenario.blockCount);
        const schedule = global.PtoCsaQkPipelineInstance.getLogicalSchedule(workItem, detail, { pipes: true });
        if (schedule && schedule.span > 0 && schedule.events.length) {
          const rails = {};
          INCORE_RAIL_DEFS.forEach(def => { rails[def.key] = []; });
          for (const event of schedule.events) {
            const key = incoreRailKey(event);
            if (!key) continue;
            const start = Math.max(0, event.start / schedule.span);
            const end = Math.min(1, (event.start + event.duration) / schedule.span);
            if (end - start > 0.001) rails[key].push([start, end]);
          }
          result = { span: schedule.span, rails };
        }
      } catch (_) {
        result = null;
      }
      incoreRailCache.set(cacheKey, result);
      return result;
    }

    // The miniature strip shares the main bar's exact [startX, endX] interval.
    function incoreRegionPct(g, rd, bounds, isStatic) {
      if (isStatic) {
        const scale = sharedStaticScale(rd, bounds);
        const start = Math.max(0, Math.min(100, scale.start));
        const end = Math.max(start, Math.min(100, scale.at(groupValidInfo(g).valid)));
        return { start, width: Math.max(0.4, end - start) };
      }
      const pct = time => ((time - bounds.originUs) / bounds.spanUs) * 100;
      const start = Math.max(0, Math.min(100, pct(g.aic.startUs)));
      const end = Math.max(start, Math.min(100, pct(g.aiv0.endUs)));
      return { start, width: Math.max(0.4, end - start) };
    }

    function buildIncorePanelHtml(g, rd, bounds, isStatic) {
      const region = incoreRegionPct(g, rd, bounds, isStatic);
      const data = incoreRailSegments(g);
      const colors = isStatic ? INCORE_STATIC_COLORS : INCORE_RUNTIME_COLORS;
      const gStr = 'G' + String(g.group).padStart(2, '0');
      const lanes = INCORE_GROUPS.map((label, groupIndex) => {
        const railsHtml = INCORE_RAIL_DEFS.slice(groupIndex * 3, groupIndex * 3 + 3).map(def => {
          const segments = (data?.rails?.[def.key] || []).map(([start, end]) =>
            '<span class="csa-rt-incore-seg" style="left:' + (start * 100).toFixed(3) + '%;width:' + Math.max(0.6, (end - start) * 100).toFixed(3) + '%;background:' + colors[def.key] + '"></span>'
          ).join('');
          return '<div class="csa-rt-incore-rail" data-rail="' + def.key + '">' + segments + '</div>';
        }).join('');
        return (
          '<div class="csa-rt-incore-group">' +
            '<span class="csa-rt-incore-tag">' + label + '</span>' +
            '<div class="csa-rt-incore-canvas">' +
              '<div class="csa-rt-incore-region" style="left:' + region.start.toFixed(4) + '%;width:' + region.width.toFixed(4) + '%">' + railsHtml + '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');
      const modeLabel = isStatic ? 'Static 等权' : 'Runtime 实测';
      return (
        '<div class="csa-rt-incore-panel" data-rt-incore-panel="' + g.group + '" data-rt-open-instance="' + g.group + '" role="button" tabindex="0" aria-label="' + esc(gStr + ' · ' + modeLabel + '核内 Pipeline 九轨 · 进入核内') + '">' +
          lanes +
          '<span class="csa-rt-incore-enter" aria-hidden="true">进入核内 →</span>' +
        '</div>'
      );
    }

    function buildRowsHtml(rd, bounds, groups = orderedGroups(rd)) {
      const sm = staticMetrics(rd);
      const isStatic = state.lens === 'static';

      if (isStatic) {
        const scale=sharedStaticScale(rd,bounds);
        const meanPct=scale.mean;
        return groups.map(g => {
          const isSel = g.group === state.selectedGroup;
          const isExpanded = state.expandAllTracks || state.expandedGroups.has(g.group);
          const info = groupValidInfo(g);
          const gStr = 'G' + String(g.group).padStart(2, '0');
          const lStr = 'L' + String(info.lane).padStart(2, '0');
          const primaryId = state.sortBy !== 'group' ? lStr : gStr;
          const secondaryId = state.sortBy !== 'group' ? gStr : lStr;
          const groupTip = '物理核组 ' + gStr + ' ← 逻辑 ' + lStr + ' · 运行时 3 线程按步长 3 派发映射';
          const idHtml = state.sortBy !== 'group'
            ? '<strong>' + primaryId + '</strong><small><span class="csa-rt-group-badge" data-rt-tip="' + esc(groupTip) + '">' + secondaryId + '</span></small>'
            : '<strong class="csa-rt-group-badge" data-rt-tip="' + esc(groupTip) + '">' + primaryId + '</strong><small>' + secondaryId + '</small>';
          const rowLabel = gStr + ' · ' + lStr + ' · Static 等权 ' + info.valid + ' valid / ' + info.slots + ' slots';
          return (
            '<button type="button" class="csa-rt-row is-static-row is-single-track' + (isExpanded ? ' is-incore-open' : '') + (isSel ? ' is-selected' : '') + '" data-rt-group="' + g.group + '" data-rt-lane="' + info.lane + '" data-rt-valid-count="' + info.valid + '" data-rt-slot-count="' + info.slots + '" data-rt-expanded="' + isExpanded + '" data-rt-tip="' + esc(rowLabel) + '" aria-expanded="' + isExpanded + '" aria-pressed="' + isSel + '" aria-label="' + esc(rowLabel) + '">' +
              '<div class="csa-rt-col-id">' +
                idHtml +
              '</div>' +
              '<div class="csa-rt-track is-single-track">' +
                '<div class="csa-rt-end-overlay is-single-overlay" aria-hidden="true">' +
                  '<span class="csa-rt-plan-line" data-rt-qk-start style="left:' + scale.start.toFixed(4) + '%"></span>' +
                  '<span class="csa-rt-static-line" style="left:' + meanPct.toFixed(4) + '%"></span>' +
                '</div>' +
                '<div class="csa-rt-single-lane">' + buildTaskRuler(g, rd, bounds, true) + '</div>' +
              '</div>' +
              '<div class="csa-rt-col-stat">' +
                '<span class="csa-rt-stat-tasks is-static-val" data-morph-lane="' + info.lane + '" data-morph-role="lane-count" data-morph-count="' + info.valid + '">' + info.valid + ' tasks</span>' +
              '</div>' +
            '</button>' +
            (isExpanded ? buildIncorePanelHtml(g, rd, bounds, true) : '')
          );
        }).join('');
      }

      const { originUs, spanUs, plan } = bounds;
      const sharedScale=sharedStaticScale(rd,bounds);
      const planEndPct=sharedScale.start;
      const pct = time => (time - originUs) / spanUs * 100;
      const staticMeanEndPct=sharedScale.mean;
      const qkEndPct = ((rd.qkEndUs - originUs) / spanUs) * 100;

      const act = state.selectedAct;

      return groups.map(g => {
        const isSel = g.group === state.selectedGroup;
        const isExpanded = state.expandAllTracks || state.expandedGroups.has(g.group);
        const isSlow = g.tier === 'slow';
        const isPlanOwner = state.showPlan && plan && g.group === plan.group;
        const wm = g.workMix || null;
        const info = groupValidInfo(g);
        const gStr = 'G' + String(g.group).padStart(2, '0');
        const lStr = 'L' + String(info.lane).padStart(2, '0');
        const primaryId = state.sortBy !== 'group' ? lStr : gStr;
        const secondaryId = state.sortBy !== 'group' ? gStr : lStr;
        const groupTip = '物理核组 ' + gStr + ' ← 逻辑 ' + lStr + ' · 运行时 3 线程按步长 3 派发映射';
        const idHtml = state.sortBy !== 'group'
          ? '<strong>' + primaryId + '</strong><small><span class="csa-rt-group-badge" data-rt-tip="' + esc(groupTip) + '">' + secondaryId + '</span>' + (isPlanOwner ? ' · Plan' : '') + '</small>'
          : '<strong class="csa-rt-group-badge" data-rt-tip="' + esc(groupTip) + '">' + primaryId + '</strong><small>' + secondaryId + (isPlanOwner ? ' · Plan' : '') + '</small>';

        const rowStaticEndUs = g.aic.startUs + (info.valid / Math.max(1, sm.meanValid)) * sm.meanAicUs;
        const rowStaticPct = Math.max(0, Math.min(100, ((rowStaticEndUs - originUs) / spanUs) * 100));

        const rowLabel = lStr + ' · ' + info.valid + ' 任务' + (wm ? ' · ' + wm.sb0 + ' SB0 + ' + wm.cmp + ' CMP' : '') + ' · ' + g.aic.durUs.toFixed(0) + ' µs';

        return (
          '<button type="button" class="csa-rt-row is-single-track' + (isExpanded ? ' is-incore-open' : '') + (isSel ? ' is-selected' : '') + (isSlow ? ' is-slow' : ' is-fast') + (isPlanOwner && act === 'act1-qk-plan-barrier' ? ' is-plan-focus' : '') + '" data-rt-group="' + g.group + '" data-rt-lane="' + info.lane + '" data-rt-valid-count="' + info.valid + '" data-rt-slot-count="' + info.slots + '" data-rt-expanded="' + isExpanded + '" data-rt-tip="' + esc(rowLabel) + '" aria-expanded="' + isExpanded + '" aria-pressed="' + isSel + '" aria-label="' + esc(rowLabel) + '">' +
            '<div class="csa-rt-col-id">' +
              '<span class="csa-rt-dot-tier ' + (isSlow ? 'is-slow' : 'is-fast') + '" aria-hidden="true"></span>' +
              idHtml +
            '</div>' +
            '<div class="csa-rt-track is-single-track">' +
              '<div class="csa-rt-end-overlay is-single-overlay" aria-hidden="true">' +
                (planEndPct != null ? '<span class="csa-rt-plan-line" data-rt-qk-start style="left:' + planEndPct.toFixed(4) + '%"></span>' : '') +
                '<span class="csa-rt-static-line" style="left:' + staticMeanEndPct.toFixed(4) + '%"></span>' +
                '<span class="csa-rt-end-line" style="left:' + qkEndPct.toFixed(2) + '%"></span>' +
              '</div>' +
              '<div class="csa-rt-single-lane">' +
                buildTaskRuler(g, rd, bounds, false) +
                '<span class="csa-rt-static-tick" style="left:' + rowStaticPct.toFixed(2) + '%"></span>' +
              '</div>' +
            '</div>' +
            '<div class="csa-rt-col-stat">' +
              '<span class="csa-rt-stat-tasks" data-morph-lane="' + info.lane + '" data-morph-role="lane-count" data-morph-count="' + info.valid + '">' + g.aic.durUs.toFixed(0) + ' µs</span>' +
            '</div>' +
          '</button>' +
          (isExpanded ? buildIncorePanelHtml(g, rd, bounds, false) : '')
        );
      }).join('');
    }

    function buildActInspectorHtml(rd, act) {
      const c = rd.chain;
      const wp = c.workProfile;
      const proj = c.projectedAfterFix;
      let statsHtml = '';
      let assignActionLabel = '在 Assignment 中验证静态/运行落差 →';
      let graphTarget = 'sparse/attention/qk-pv';
      let graphActionLabel = '在 Graph 中追溯根因路径 →';
      let assignLane = null;

      if (act.id === 'act1-qk-plan-barrier') {
        statsHtml =
          '<dl class="csa-rt-dl">' +
            '<dt>实测耗时</dt><dd><b>' + fmtUs(c.qkPlan.durUs) + '</b>（' + c.qkPlan.coreName + ' / G' + String(c.qkPlan.group).padStart(2, '0') + '）</dd>' +
            '<dt>芯片并行度</dt><dd><b>1 / 72 核</b>（71 核全空转）</dd>' +
            '<dt>可并行块数</dt><dd><b>' + c.qkPlan.tokenTiles + ' 个</b> 8-token 向量块</dd>' +
            '<dt>预计优化后</dt><dd>~' + proj.qkPlanUs.toFixed(0) + ' µs（<b>省 ~' + proj.qkPlanSavingUs.toFixed(0) + ' µs</b>，模型推算）</dd>' +
          '</dl>';
        assignActionLabel = '在 Assignment 中看 qk_plan 队列构建 →';
        graphTarget = 'sparse/attention/plan';
        graphActionLabel = '在 Graph 中看 qk_plan 依赖边界 →';
      } else if (act.id === 'act2-qk-pv-parity') {
        const slowSample = rd.groups.find(g => g.tier === 'slow');
        assignLane = slowSample?.group ?? 0;
        statsHtml =
          '<dl class="csa-rt-dl">' +
            '<dt>实测双峰</dt><dd>12 慢 <b>' + rd.summary.slowAicMeanUs.toFixed(0) + ' µs</b> vs 12 快 <b>' + rd.summary.fastAicMeanUs.toFixed(0) + ' µs</b></dd>' +
            '<dt>块构成反差</dt><dd>慢组 <b>' + wp.slowLaneAvg.cmp + ' CMP / ' + wp.slowLaneAvg.sb0 + ' SB0</b> · 快组 <b>' + wp.fastLaneAvg.cmp + ' CMP / ' + wp.fastLaneAvg.sb0 + ' SB0</b></dd>' +
            '<dt>单块拟合代价</dt><dd>SB0 <b>' + wp.fittedCostUs.sb0Us + ' µs</b> vs CMP <b>' + wp.fittedCostUs.cmpUs + ' µs</b>（<b>' + wp.fittedCostUs.costRatio + '×</b>）</dd>' +
            '<dt>预计优化后</dt><dd>~' + proj.qkAicUs.toFixed(0) + ' µs（<b>省 ~' + proj.qkAicSavingUs.toFixed(0) + ' µs</b>，bit-exact）</dd>' +
          '</dl>';
        assignActionLabel = '在 Assignment 中对照 24-Lane 构成 →';
        graphTarget = 'sparse/attention/qk-pv';
        graphActionLabel = '在 Graph 中看 SB0 vs CMP 访存分支 →';
      } else if (act.id === 'act3-invalid-zero-flow') {
        statsHtml =
          '<dl class="csa-rt-dl">' +
            '<dt>无效空块占比</dt><dd><b>' + wp.invalidItems + ' / ' + wp.totalItems + '</b>（<b>' + wp.invalidPct + '%</b>）</dd>' +
            '<dt>AIV 0 写零尾</dt><dd>慢组 <b>+' + c.breakdown.qkAiv0TailUs.toFixed(1) + ' µs</b> · 快组均值 <b>+' + rd.summary.fastAiv0TailMeanUs.toFixed(1) + ' µs</b></dd>' +
            '<dt>无效 HBM 搬运</dt><dd>写 <b>' + wp.invalidZeroMiB + ' MiB</b> + 读 <b>' + wp.invalidZeroMiB + ' MiB</b> = <b>' + wp.invalidTotalHbmMiB + ' MiB</b></dd>' +
            '<dt>Merge 空算占比</dt><dd><b>' + wp.mergeLoopInvalid + ' / ' + wp.mergeLoopTotal + '</b>（<b>' + wp.mergeLoopInvalidPct + '%</b> 压缩块循环）</dd>' +
            '<dt>预计双端节省</dt><dd><b>~' + Math.round(proj.qkAiv0TailSavingUs + proj.mergeSavingUs) + ' µs</b>（模型推算）</dd>' +
          '</dl>';
        assignActionLabel = '在 Assignment 中查看队尾 54% 无效块 →';
        graphTarget = 'redistribute/publish';
        graphActionLabel = '在 Graph 中追踪缺失的掩码边 →';
      }

      const sourceBtns = (act.sourceRefs || []).map(ref =>
        '<button type="button" class="btn btn-ghost btn-sm" data-rt-source="' + esc(ref.file + ':' + ref.start + ':' + ref.end) + '">' + esc(ref.file + ' · L' + ref.start + '–' + ref.end) + ' ↗</button>'
      ).join('');

      const isGraphRoot = act.graphRole !== 'cost-context';
      const loopLabel = act.primaryLoop || (isGraphRoot ? 'Pipeline → Assignment → Graph → Source' : 'Pipeline → Assignment → Source');
      const traceSectionHtml = isGraphRoot
        ? '<section class="csa-rt-insp-sec">' +
            '<h4>语义溯源（' + esc(loopLabel) + '）</h4>' +
            '<div class="csa-rt-trace-chain">' +
              '<div><b>Pipeline</b><p>' + esc(act.pipelineSignal) + '</p></div>' +
              '<div><b>Assignment</b><p>' + esc(act.assignmentGap) + '</p></div>' +
              '<div><b>Graph</b><p>' + esc(act.graphCause) + '</p></div>' +
            '</div>' +
          '</section>'
        : '<section class="csa-rt-insp-sec">' +
            '<h4>主定位闭环（' + esc(loopLabel) + '）</h4>' +
            '<div class="csa-rt-trace-chain">' +
              '<div><b>Pipeline</b><p>' + esc(act.pipelineSignal) + '</p></div>' +
              '<div><b>Assignment</b><p>' + esc(act.assignmentGap) + '</p></div>' +
            '</div>' +
            (act.costContext
              ? '<details class="csa-rt-opt-context">' +
                  '<summary>辅助语义背景：为何 CMP 比 SB0 贵 ' + wp.fittedCostUs.costRatio + '×？（非计算图拓扑问题）</summary>' +
                  '<p>' + esc(act.costContext) + '</p>' +
                  '<button type="button" class="btn btn-ghost btn-sm" data-rt-open-graph="sparse/attention/qk-pv/selected" data-rt-act-ctx="' + esc(act.id) + '">对照查看 qk_pv 内 SB0 / CMP 访存分支（Graph）→</button>' +
                '</details>'
              : '') +
          '</section>';

      const diff = act.sourceDiff;
      const diffHtml = diff
        ? '<section class="csa-rt-insp-sec csa-rt-diff-sec">' +
            '<h4>源码直修方案（' + esc(diff.lineRange) + '）</h4>' +
            '<p class="csa-rt-note">' + esc(diff.summary) + '</p>' +
            '<pre class="csa-rt-code-snippet"><code>' + esc(diff.after) + '</code></pre>' +
          '</section>'
        : '';

      return (
        '<aside class="csa-rt-inspector csa-rt-act-inspector" aria-label="第 ' + act.order + ' 幕诊断详情">' +
          '<header class="csa-rt-insp-head">' +
            '<div>' +
              '<span class="csa-rt-insp-kicker">ACT 0' + act.order + ' · ' + esc(act.semanticObject) + '</span>' +
              '<h3>' + esc(act.stage) + ' <span class="csa-rt-tier is-slow">' + esc(act.tag) + '</span></h3>' +
            '</div>' +
            '<button type="button" class="btn btn-ghost btn-sm csa-rt-close" data-rt-close-act aria-label="关闭诊断">×</button>' +
          '</header>' +
          '<div class="csa-rt-insp-body">' +
            '<section class="csa-rt-insp-sec">' +
              '<h4>实测证据（Rank ' + rd.rank + '）</h4>' +
              statsHtml +
            '</section>' +
            traceSectionHtml +
            diffHtml +
            '<div class="csa-rt-actions">' +
              '<button type="button" class="btn btn-sm csa-rt-cta-primary" data-rt-open-assignment="' + esc(act.id) + '"' + (assignLane != null ? ' data-rt-assign-lane="' + assignLane + '"' : '') + '>' + esc(assignActionLabel) + '</button>' +
              (isGraphRoot ? '<button type="button" class="btn btn-ghost btn-sm" data-rt-open-graph="' + esc(graphTarget) + '" data-rt-act-ctx="' + esc(act.id) + '">' + esc(graphActionLabel) + '</button>' : '') +
              sourceBtns +
            '</div>' +
          '</div>' +
        '</aside>'
      );
    }

    function buildGroupInspectorHtml(rd) {
      if (state.selectedGroup == null) return '';
      const g = rd.groups.find(x => x.group === state.selectedGroup);
      if (!g) return '';
      const wm = g.workMix || null;
      const ls = laneStats(g.group);
      const isSlow = g.tier === 'slow';
      const m0Pct = g.merge0.durUs > 0 ? Math.round((g.merge0.setupUs / g.merge0.durUs) * 100) : 0;
      const m1Pct = g.merge1.durUs > 0 ? Math.round((g.merge1.setupUs / g.merge1.durUs) * 100) : 0;

      return (
        '<aside class="csa-rt-inspector" aria-label="Core Group 实测详情">' +
          '<header class="csa-rt-insp-head">' +
            '<div>' +
              '<span class="csa-rt-insp-kicker">RANK ' + rd.rank + ' · ' + g.aic.startUs.toFixed(0) + '→' + g.aiv0.endUs.toFixed(0) + ' µs</span>' +
              '<h3>Group ' + String(g.group).padStart(2, '0') + ' <span class="csa-rt-tier ' + (isSlow ? 'is-slow' : 'is-fast') + '">' + (isSlow ? '慢组 · 重压缩块' : '快组 · 轻滑窗块') + '</span></h3>' +
            '</div>' +
            '<button type="button" class="btn btn-ghost btn-sm csa-rt-close" data-rt-close aria-label="关闭详情">×</button>' +
          '</header>' +
          '<div class="csa-rt-insp-body">' +
            '<section class="csa-rt-insp-sec">' +
              '<h4>核组实测（1 AIC + 2 AIV）</h4>' +
              '<table class="csa-rt-mini-table">' +
                '<thead><tr><th>核</th><th>时长</th><th>主因</th></tr></thead>' +
                '<tbody>' +
                  '<tr><td><i class="csa-rt-dot is-aic"></i>AIC · C' + g.aic.core + '</td><td>' + fmtUs(g.aic.durUs) + '</td><td>' + (wm ? wm.sb0 + ' SB0 + ' + wm.cmp + ' CMP' : 'QK / PV') + '</td></tr>' +
                  '<tr><td><i class="csa-rt-dot is-aiv0"></i>AIV 0 · V' + g.aiv0.core + '</td><td>' + fmtUs(g.aiv0.durUs) + '</td><td>qk_pv 执行</td></tr>' +
                  '<tr><td><i class="csa-rt-dot is-aiv1"></i>AIV 1 · V' + g.aiv1.core + '</td><td>' + fmtUs(g.aiv1.durUs) + '</td><td>0-row 握手</td></tr>' +
                '</tbody>' +
              '</table>' +
            '</section>' +
            (wm ? (
              '<section class="csa-rt-insp-sec">' +
                '<h4>语义分配构成（Lane ' + String(wm.logicalLane).padStart(2, '0') + '）</h4>' +
                '<dl class="csa-rt-dl">' +
                  '<dt>有效项</dt><dd><b>' + wm.valid + '</b>（<b>' + wm.sb0 + '</b> SB0 滑窗 · <b>' + wm.cmp + '</b> CMP 压缩）</dd>' +
                  '<dt>改排后均衡</dt><dd>' + wm.balancedSb0 + ' SB0 · ' + wm.balancedCmp + ' CMP（消除奇偶偏斜）</dd>' +
                  '<dt>队尾无效块</dt><dd><b>' + wm.invalid + ' 块</b>（AIV 0 白写 <b>' + wm.invalidZeroMiB.toFixed(2) + ' MiB</b> 零）</dd>' +
                '</dl>' +
              '</section>'
            ) : (ls ? (
              '<section class="csa-rt-insp-sec">' +
                '<h4>Lane ' + String(g.group).padStart(2, '0') + ' 迭代构成</h4>' +
                '<dl class="csa-rt-dl">' +
                  '<dt>Work Items</dt><dd>' + ls.total + ' 轮（' + ls.valid + 'V / ' + ls.invalid + 'I）</dd>' +
                  '<dt>KV 路径</dt><dd>' + ls.original + ' Orig · ' + ls.compressed + ' Comp</dd>' +
                '</dl>' +
              '</section>'
            ) : '')) +
            '<section class="csa-rt-insp-sec">' +
              '<h4>下游 Merge 连锁</h4>' +
              '<dl class="csa-rt-dl">' +
                '<dt>Setup 等待</dt><dd><b>' + m0Pct + '%</b> / <b>' + m1Pct + '%</b>（' + fmtUs(g.merge0.setupUs) + '）</dd>' +
                '<dt>Merge 计算</dt><dd>' + fmtUs(g.merge0.kernelUs) + '（含 66–68% 无效零块）</dd>' +
              '</dl>' +
              '<p class="csa-rt-note">' + (isSlow
                ? '尾组吃满重压缩块决定全链路尾线；释放依赖后下游 Merge 零空等直接开始计算。'
                : '早于慢组 ' + Math.max(0, rd.qkEndUs - g.aiv0.endUs).toFixed(0) + ' µs 结束，随后在 Merge 等待慢组释放依赖。') + '</p>' +
            '</section>' +
            '<div class="csa-rt-actions">' +
              '<button type="button" class="btn btn-sm csa-rt-cta-primary" data-rt-open-assignment="act2-qk-pv-parity" data-rt-assign-lane="' + (wm ? wm.logicalLane : g.group) + '">在 Assignment 中看 Lane ' + String(wm ? wm.logicalLane : g.group).padStart(2, '0') + ' 构成 →</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-rt-open-instance="' + g.group + '">进入单 Work Item 因果泳道 →</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-rt-open-lane="' + g.group + '">切换静态 Lane Map →</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-rt-open-graph="sparse/attention/qk-pv/selected" data-rt-act-ctx="act2-qk-pv-parity">对照 SB0 / CMP 访存分支代价（Graph）→</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-rt-source="decode_sparse_attn_csa.py:184:276">decode_sparse_attn_csa.py : L184–276 ↗</button>' +
            '</div>' +
          '</div>' +
        '</aside>'
      );
    }

    function buildDiffHtml(diff) {
      if (!diff) return '';
      const delLines = String(diff.before || '').split('\n').map(l => '<span class="csa-rt-diff-del">− ' + esc(l) + '</span>').join('');
      const addLines = String(diff.after || '').split('\n').map(l => '<span class="csa-rt-diff-add">+ ' + esc(l) + '</span>').join('');
      return '<div class="csa-rt-diff-box">' + delLines + addLines + '</div>';
    }

    function buildOptInspectorHtml(rd) {
      const c = rd.chain;
      const acts = storyActs();
      if (!c || !acts.length) return '';
      const b = c.breakdown;
      const proj = c.projectedAfterFix;
      const wp = c.workProfile;

      const on1 = !!state.optEnabled['act1-qk-plan-barrier'];
      const on2 = !!state.optEnabled['act2-qk-pv-parity'];
      const on3 = !!state.optEnabled['act3-invalid-zero-flow'];

      const basePlan = b.qkPlanUs;
      const baseGap = b.gapPlanToQkUs;
      const baseAic = b.qkAicMaxUs;
      const baseTail = b.qkAiv0TailUs;
      const baseMerge = b.mergeAfterQkUs;
      const baseTotal = c.chainSpanUs;

      const afterPlan = on1 ? proj.qkPlanUs : basePlan;
      const afterAic = on2 ? proj.qkAicUs : baseAic;
      const afterTail = on3 ? proj.qkAiv0TailUs : baseTail;
      const afterMerge = on3 ? proj.mergeAfterQkUs : baseMerge;
      const afterTotal = afterPlan + baseGap + afterAic + afterTail + afterMerge;
      const savingUs = Math.max(0, baseTotal - afterTotal);
      const savingPct = (savingUs / Math.max(1, baseTotal)) * 100;
      const layerSavingPct = (savingUs / Math.max(1, c.csaTotalSpanUs)) * 100;
      const hbmSavedMiB = on3 ? wp.invalidTotalHbmMiB : 0;

      const segW = v => ((Math.max(0, v) / Math.max(1, baseTotal)) * 100).toFixed(2) + '%';

      const cardsHtml = acts.map(act => {
        const checked = !!state.optEnabled[act.id];
        const estSave = act.id === 'act1-qk-plan-barrier'
          ? Math.round(proj.qkPlanSavingUs)
          : act.id === 'act2-qk-pv-parity'
          ? Math.round(proj.qkAicSavingUs)
          : Math.round(proj.qkAiv0TailSavingUs + proj.mergeSavingUs);
        const srcBtns = (act.sourceRefs || []).map(ref =>
          '<button type="button" class="btn btn-ghost btn-sm" data-rt-source="' + esc(ref.file + ':' + ref.start + ':' + ref.end) + '">' + esc(ref.file + ' · L' + ref.start + '–' + ref.end) + ' ↗</button>'
        ).join('');
        return (
          '<section class="csa-rt-opt-card' + (checked ? ' is-enabled' : '') + '">' +
            '<label class="csa-rt-opt-check">' +
              '<input type="checkbox" data-rt-opt-toggle="' + esc(act.id) + '"' + (checked ? ' checked' : '') + '>' +
              '<span class="csa-rt-opt-title"><b>修复 ' + act.order + ' · ' + esc(act.stage) + '</b><small>' + esc(act.sourceDiff?.lineRange || '') + '</small></span>' +
              '<span class="csa-rt-opt-save">−~' + estSave + ' µs</span>' +
            '</label>' +
            '<p class="csa-rt-note">' + esc(act.sourceDiff?.summary || '') + (act.sourceDiff?.bitExact ? ' · 数值 bit-exact' : '') + '</p>' +
            buildDiffHtml(act.sourceDiff) +
            '<div class="csa-rt-opt-refs">' + srcBtns + '</div>' +
          '</section>'
        );
      }).join('');

      return (
        '<aside class="csa-rt-inspector csa-rt-opt-inspector" aria-label="三处源码直修与前后对比">' +
          '<header class="csa-rt-insp-head">' +
            '<div>' +
              '<span class="csa-rt-insp-kicker">SOURCE-FIX LOOP · RANK ' + rd.rank + '</span>' +
              '<h3>前后对比 & 源码 Diff</h3>' +
            '</div>' +
            '<button type="button" class="btn btn-ghost btn-sm csa-rt-close" data-rt-close-opt aria-label="关闭对比面板">×</button>' +
          '</header>' +
          '<div class="csa-rt-insp-body">' +
            '<section class="csa-rt-insp-sec">' +
              '<h4>实测基线 vs 勾选修复推算</h4>' +
              '<div class="csa-rt-cmp-bars">' +
                '<div class="csa-rt-cmp-row">' +
                  '<div class="csa-rt-cmp-label"><span>实测基线（DFX 原始）</span><b>' + baseTotal.toFixed(1) + ' µs</b></div>' +
                  '<div class="csa-rt-cmp-track">' +
                    '<span class="csa-rt-cmp-seg is-plan" style="width:' + segW(basePlan) + '" title="qk_plan: ' + basePlan.toFixed(1) + ' µs"></span>' +
                    '<span class="csa-rt-cmp-seg is-aic" style="width:' + segW(baseAic) + '" title="qk_pv AIC: ' + baseAic.toFixed(1) + ' µs"></span>' +
                    '<span class="csa-rt-cmp-seg is-tail" style="width:' + segW(baseTail) + '" title="AIV 0 写零尾: ' + baseTail.toFixed(1) + ' µs"></span>' +
                    '<span class="csa-rt-cmp-seg is-merge" style="width:' + segW(baseMerge) + '" title="Merge 尾段: ' + baseMerge.toFixed(1) + ' µs"></span>' +
                  '</div>' +
                '</div>' +
                '<div class="csa-rt-cmp-row">' +
                  '<div class="csa-rt-cmp-label"><span>勾选后推算（模型估算）</span><b class="is-good">~' + afterTotal.toFixed(1) + ' µs</b></div>' +
                  '<div class="csa-rt-cmp-track">' +
                    '<span class="csa-rt-cmp-seg is-plan" style="width:' + segW(afterPlan) + '" title="优化后 qk_plan: ~' + afterPlan.toFixed(1) + ' µs"></span>' +
                    '<span class="csa-rt-cmp-seg is-aic" style="width:' + segW(afterAic) + '" title="优化后 qk_pv AIC: ~' + afterAic.toFixed(1) + ' µs"></span>' +
                    '<span class="csa-rt-cmp-seg is-tail" style="width:' + segW(afterTail) + '" title="优化后 AIV 0 尾: ~' + afterTail.toFixed(1) + ' µs"></span>' +
                    '<span class="csa-rt-cmp-seg is-merge" style="width:' + segW(afterMerge) + '" title="优化后 Merge 尾段: ~' + afterMerge.toFixed(1) + ' µs"></span>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<dl class="csa-rt-dl csa-rt-opt-summary">' +
                '<dt>预计链路节省</dt><dd><b>−~' + savingUs.toFixed(1) + ' µs</b>（−' + savingPct.toFixed(1) + '% 链路 · −' + layerSavingPct.toFixed(1) + '% 整层 CSA）</dd>' +
                '<dt>HBM 无效流量</dt><dd>' + (hbmSavedMiB > 0 ? '<b>−' + hbmSavedMiB.toFixed(1) + ' MiB</b>（免写免读无效零块）' : '未启用修复 3（仍读写 ' + wp.invalidTotalHbmMiB.toFixed(1) + ' MiB 零）') + '</dd>' +
              '</dl>' +
              '<p class="csa-rt-note">说明：基线为 DFX 原始实测；优化后数据基于 SB0/CMP 单块拟合代价与无效块比例推算，用于指导源码改动与回归验收。</p>' +
            '</section>' +
            cardsHtml +
          '</div>' +
        '</aside>'
      );
    }

    function buildSpatialSortHtml() {
      return (
        '<div class="csa-t2-seg" role="group" aria-label="泳道排序">' +
          '<button type="button" class="csa-t2-btn' + (state.sortBy === 'duration' ? ' is-selected' : '') + '" data-rt-sort="duration" aria-pressed="' + (state.sortBy === 'duration') + '">耗时降序</button>' +
          '<button type="button" class="csa-t2-btn' + (state.sortBy === 'lane' ? ' is-selected' : '') + '" data-rt-sort="lane" aria-pressed="' + (state.sortBy === 'lane') + '">Lane 序</button>' +
          '<button type="button" class="csa-t2-btn' + (state.sortBy === 'group' ? ' is-selected' : '') + '" data-rt-sort="group" aria-pressed="' + (state.sortBy === 'group') + '" data-rt-tip="按物理核组 G00–G23 排列 · 运行时 3 线程步长 3 派发（L01 → G03）">核组序</button>' +
        '</div>'
      );
    }

    function buildSpatialRow2Html(rd) {
      const c = rd.chain;
      const isStatic = state.lens === 'static';
      const activeLayers = (c?.qkPlan && state.showPlan ? 1 : 0) + (state.showMerge ? 1 : 0) + (state.showAiv1Idle ? 1 : 0) + (state.expandAllTracks ? 1 : 0);
      const layersOpen = state.openPopover === 'layers';
      const layerRow = (key, title, desc, on) =>
        '<button type="button" class="csa-pop-switch-row" data-rt-toggle="' + key + '" role="switch" aria-checked="' + on + '">' +
          '<span><b>' + esc(title) + '</b><small>' + esc(desc) + '</small></span>' +
          '<span class="csa-toggle-track' + (on ? ' is-on' : '') + '" aria-hidden="true"><span class="csa-toggle-thumb"></span></span>' +
        '</button>';

      return (
        '<div class="csa-rt-pop-wrap">' +
          '<button type="button" class="csa-t2-more-btn" data-rt-pop-toggle="layers" aria-haspopup="menu" aria-expanded="' + layersOpen + '">' +
            '<span>图层' + (isStatic ? '' : ' (' + activeLayers + ')') + '</span>' + CHEVRON +
          '</button>' +
          '<div class="csa-hdr-popover csa-rt-layers-popover" data-rt-popover="layers" role="menu"' + (layersOpen ? '' : ' hidden') + '>' +
            (!isStatic ? (
              '<div class="csa-pop-heading">泳道叠加图层</div>' +
              '<div class="csa-pop-section">' +
                layerRow('reference', 'Static 等权预期参考线', '显示等权任务的预期位置', state.showStaticReference) +
                layerRow('tracks', '展开核内九轨 Pipeline', '同时展开全部 24 核组的核内微缩泳道', state.expandAllTracks) +
                (c?.qkPlan ? layerRow('plan', '入口 qk_plan', '1 AIV 单核串行屏障', state.showPlan) : '') +
                layerRow('merge', '下游 Merge', '48 AIV Setup 等待与计算', state.showMerge) +
                layerRow('aiv1', 'AIV 1 握手', '编译白盒空壳信号', state.showAiv1Idle) +
              '</div>' +
              '<div class="csa-pop-divider"></div>'
            ) : '') +
            '<button type="button" class="csa-pop-action-row" data-rt-open-lane="0">' +
              '<span>24×54 迭代矩阵 (Lane Map)</span>' +
              '<span class="csa-pop-action-arrow" aria-hidden="true">→</span>' +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }

    function buildSpatialDiagHtml(rd) {
      const acts = storyActs();
      const c = rd.chain;
      if (!acts.length || !c) return '';
      const proj = c.projectedAfterFix;
      const diagOpen = state.openPopover === 'diag';
      const hasFocus = Boolean(state.selectedAct || state.showOptPanel);
      const cards = acts.map(act => {
        const isSel = state.selectedAct === act.id;
        return (
          '<button type="button" class="csa-pop-row csa-rt-diag-card' + (isSel ? ' is-active' : '') + '" data-rt-act="' + esc(act.id) + '" aria-pressed="' + isSel + '" title="' + esc(act.title) + '">' +
            '<span class="csa-rt-diag-num">' + act.order + '</span>' +
            '<span class="csa-sk-row-main">' +
              '<b>' + esc(act.stage) + ' · ' + esc(act.tag) + '</b>' +
              '<small>' + esc(actMetricTag(act, rd)) + '</small>' +
            '</span>' +
            (isSel ? '<span class="csa-pop-check" aria-hidden="true">✓</span>' : '') +
          '</button>'
        );
      }).join('');

      return (
        '<div class="csa-rt-pop-wrap">' +
          '<button type="button" class="csa-t2-more-btn csa-rt-diag-trigger' + (hasFocus ? ' is-active' : '') + '" data-rt-pop-toggle="diag" aria-haspopup="menu" aria-expanded="' + diagOpen + '">' +
            (hasFocus ? '<span class="csa-rt-diag-dot" aria-hidden="true"></span>' : '') +
            '<span>诊断 & Diff (' + acts.length + ')</span>' + CHEVRON +
          '</button>' +
          '<div class="csa-hdr-popover csa-rt-diag-popover" data-rt-popover="diag" role="menu"' + (diagOpen ? '' : ' hidden') + '>' +
            '<div class="csa-rt-diag-head">' +
              '<div class="csa-pop-heading">三步关键链路诊断</div>' +
              '<div class="csa-rt-diag-kpi">' +
                '<b>' + c.chainSpanUs.toFixed(0) + ' µs</b>' +
                '<span>占整层 ' + c.chainSharePct.toFixed(1) + '%</span>' +
                '<i>·</i>' +
                '<span>直修预计省 <b>~' + Math.round(proj.totalSavingUs) + ' µs</b> (−' + proj.chainSavingPct.toFixed(0) + '%)</span>' +
              '</div>' +
            '</div>' +
            '<div class="csa-pop-list">' + cards + '</div>' +
            '<div class="csa-pop-divider"></div>' +
            '<button type="button" class="csa-pop-action-row csa-rt-diag-diff-btn' + (state.showOptPanel ? ' is-active' : '') + '" data-rt-opt-open aria-pressed="' + state.showOptPanel + '">' +
              '<span>优化对比 & 源码 Diff (3 处)</span>' +
              '<span class="csa-pop-action-arrow" aria-hidden="true">→</span>' +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const svgEl = (tag, attrs) => {
      const node = document.createElementNS(SVG_NS, tag);
      if (attrs) {
        Object.entries(attrs).forEach(([k, v]) => {
          if (v != null) node.setAttribute(k, String(v));
        });
      }
      return node;
    };

    function buildSpatialCriticalPathHtml() {
      const cp = PERF_LANE_CRITICAL_PATH[String(state.rank)] || PERF_LANE_CRITICAL_PATH['0'];
      if (!cp || !cp.steps?.length) return '';
      return (
        '<div class="csa-rt-cp-strip csa-cp-strip"' + ' role="region" aria-label="关键路径（当前 qk_pv 与上下游上下文）">' +
          '<div class="csa-cp-head">' +
            '<h2 class="csa-cp-h2">' +
              '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" aria-hidden="true">' +
                '<path d="M3 3v5a3 3 0 0 0 3 3h5M3 3h8"/>' +
                '<circle cx="3" cy="3" r="1.5" fill="#262626"/>' +
                '<circle cx="11" cy="3" r="1.5" fill="#262626"/>' +
                '<circle cx="11" cy="11" r="1.5" fill="#262626"/>' +
              '</svg>' +
              '<span>关键路径</span>' +
            '</h2>' +
            '<div class="csa-cp-cue" aria-hidden="true">' +
              '<span><i class="is-cur"></i>当前 qk_pv</span>' +
              '<span class="is-sep">·</span>' +
              '<span><i class="is-ctx"></i>上下游 qk_plan / merge</span>' +
            '</div>' +
          '</div>' +
          '<div class="csa-cp-canvas">' +
            '<svg class="csa-cp-svg" role="img" aria-label="关键路径上各任务的实测跨度与时间轴"></svg>' +
            '<div class="csa-cp-tooltip" hidden role="tooltip"></div>' +
          '</div>' +
        '</div>'
      );
    }

    function drawSpatialCriticalPathSvg() {
      const strip = host.querySelector('.csa-rt-cp-strip');
      if (!strip) return;
      const canvasEl = strip.querySelector('.csa-cp-canvas');
      const svg = strip.querySelector('.csa-cp-svg');
      const tipEl = strip.querySelector('.csa-cp-tooltip');
      if (!canvasEl || !svg) return;

      const cp = PERF_LANE_CRITICAL_PATH[String(state.rank)] || PERF_LANE_CRITICAL_PATH['0'];
      if (!cp || !cp.steps?.length) return;

      const steps = cp.steps;
      const W = Math.max(600, Math.floor(canvasEl.clientWidth || host.clientWidth || 1392));
      const LEFT = 0;
      const RIGHT = 0;
      const GAP = 2;
      const TOP = 4;
      const BAR = 26;
      const AXIS_LINE_Y = 56;
      const H = 60;
      const innerW = W - LEFT - RIGHT;
      const totalContrib = steps.reduce((a, p) => a + Math.max(1, p.contribUs), 0) || 1;
      const availW = Math.max(100, innerW - (steps.length - 1) * GAP);
      const scaleUs = cp.windowUs / totalContrib;

      svg.textContent = '';
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('width', String(W));
      svg.setAttribute('height', String(H));

      let x = LEFT;
      let cumContrib = 0;
      const metaList = [];

      steps.forEach((p, idx) => {
        const contrib = Math.max(1, p.contribUs);
        const w = Math.max(1.4, (contrib / totalContrib) * availW);
        const startUs = cumContrib * scaleUs;
        cumContrib += contrib;
        const endUs = Math.min(cp.windowUs, cumContrib * scaleUs);

        const isCur = p.role === 'current';
        const isUp = p.role === 'ctx-up';
        const isDown = p.role === 'ctx-down';
        const isCtx = isUp || isDown;
        const isInteractive = Boolean(p.stepKey);
        const isFiltered = Boolean(isInteractive && state.highlightStep === p.stepKey);
        const isFilterDim = Boolean(state.highlightStep && isInteractive && !isFiltered);

        const cls = [
          'csa-cp-seg',
          isCur ? 'is-current' : isUp ? 'is-ctx is-ctx-up' : isDown ? 'is-ctx is-ctx-down' : 'is-other',
          isFiltered ? 'is-filtered' : '',
          isFilterDim ? 'is-filter-dim' : '',
        ].filter(Boolean).join(' ');

        const roleLabel = isCur ? '当前检视 Kernel' : isUp ? '上游上下文' : isDown ? '下游上下文' : '非当前阶段';
        const gAttrs = {
          class: cls,
          'data-cp-idx': idx,
          'data-cp-role': p.role || 'other',
          'aria-label': 'Step ' + (idx + 1) + '/' + steps.length + ' ' + p.name + ' ' + (p.spanUs / 1000).toFixed(3) + ' ms (' + roleLabel + ')',
        };
        if (isInteractive) {
          gAttrs['data-rt-step'] = p.stepKey;
          gAttrs.role = 'button';
          gAttrs.tabindex = '0';
          gAttrs['aria-pressed'] = isFiltered ? 'true' : 'false';
        }
        const g = svgEl('g', gAttrs);

        // Pure flat Perf Lane rectangular blocks (rx=2, zero borders, zero arrows)
        let fill = '#26282d';
        let textFill = 'rgba(255,255,255,0.32)';
        let fontWeight = '400';

        if (isCur) {
          fill = '#2563eb';
          textFill = '#ffffff';
          fontWeight = '600';
        } else if (isCtx) {
          fill = 'rgba(165, 174, 190, 0.18)';
          textFill = '#a5aeba';
          fontWeight = '500';
        }

        const rect = svgEl('rect', {
          class: 'csa-cp-rect',
          x: x.toFixed(2),
          y: TOP,
          width: w.toFixed(2),
          height: BAR,
          rx: 2,
          ry: 2,
          fill,
          stroke: 'none',
        });
        g.appendChild(rect);

        const minLabelW = isCtx ? 26 : 38;
        if (w > minLabelW) {
          const duration = (p.spanUs / 1000).toFixed(3) + ' ms';
          const durationWidth = duration.length * 6 + 10;
          const showDuration = w > 110;
          const padX = isCur ? 7 : 5;
          const nameWidth = w - padX * 2 - (showDuration ? durationWidth + 6 : 0);
          const count = Math.max(1, Math.floor(nameWidth / 6.6));
          const labelText = p.name.length > count ? p.name.slice(0, Math.max(1, count - 1)) + '…' : p.name;

          const nameNode = svgEl('text', {
            class: 'csa-cp-lbl',
            x: (x + padX).toFixed(2),
            y: TOP + 16.5,
            fill: textFill,
            'font-family': 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            'font-size': '11',
            'font-weight': fontWeight,
            'pointer-events': 'none',
          });
          nameNode.textContent = labelText;
          g.appendChild(nameNode);

          if (showDuration) {
            const timeNode = svgEl('text', {
              class: 'csa-cp-dur-txt',
              x: (x + w - padX).toFixed(2),
              y: TOP + 16.5,
              'text-anchor': 'end',
              fill: isCur ? 'rgba(255,255,255,0.92)' : textFill,
              'font-family': 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              'font-size': '10.5',
              'font-weight': isCur ? '500' : '400',
              'pointer-events': 'none',
            });
            timeNode.textContent = duration;
            g.appendChild(timeNode);
          }
        }

        metaList.push({
          idx,
          order: idx + 1,
          total: steps.length,
          name: p.name,
          role: p.role || 'other',
          roleLabel,
          isInteractive,
          isFiltered,
          startMs: (startUs / 1000).toFixed(3),
          endMs: (endUs / 1000).toFixed(3),
          spanMs: (p.spanUs / 1000).toFixed(3),
          spanUs: p.spanUs.toFixed(1),
          contribMs: (p.contribUs / 1000).toFixed(3),
          blocks: p.blocks,
          x,
          w,
        });

        svg.appendChild(g);
        x += w + GAP;
      });

      // Exact calibrated ms time axis underneath (verbatim Perf Lane 9-tick scale)
      svg.appendChild(svgEl('line', {
        x1: LEFT,
        x2: W - RIGHT,
        y1: AXIS_LINE_Y,
        y2: AXIS_LINE_Y,
        stroke: '#262626',
        'stroke-width': 1,
      }));
      const tickStep = innerW < 960 ? 2 : 1;
      for (let t = 0; t <= 8; t += tickStep) {
        const tx = LEFT + (innerW * t) / 8;
        svg.appendChild(svgEl('line', {
          x1: tx.toFixed(2),
          x2: tx.toFixed(2),
          y1: AXIS_LINE_Y - 3,
          y2: AXIS_LINE_Y + 2,
          stroke: '#30343b',
          'stroke-width': 1,
        }));
        const lbl = svgEl('text', {
          class: 'csa-cp-axis-lbl',
          x: tx.toFixed(2),
          y: AXIS_LINE_Y - 7,
          fill: '#8b919c',
          'font-family': 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          'font-size': '11',
          'text-anchor': t === 0 ? 'start' : t === 8 ? 'end' : 'middle',
          'pointer-events': 'none',
        });
        lbl.textContent = ((cp.windowUs * t) / 8 / 1000).toFixed(3) + ' ms';
        svg.appendChild(lbl);
      }

      if (tipEl) {
        const showTip = seg => {
          const idx = Number(seg.getAttribute('data-cp-idx'));
          const m = metaList[idx];
          if (!m) return;
          const badgeCls = m.role === 'current' ? 'is-cur' : m.role === 'ctx-up' ? 'is-up' : m.role === 'ctx-down' ? 'is-down' : 'is-other';
          tipEl.innerHTML =
            '<div class="csa-cp-tip-top">' +
              '<span class="csa-cp-tip-name">' + esc(m.name) + '</span>' +
              '<span class="csa-cp-tip-role ' + badgeCls + '">' + esc(m.roleLabel) + '</span>' +
            '</div>' +
            '<div class="csa-cp-tip-meta">' +
              '<span>第 <b>' + m.order + '/' + m.total + '</b> 步</span>' +
              '<span><i>·</i> ' + m.startMs + ' – ' + m.endMs + ' ms</span>' +
              '<span><i>·</i> 跨度 <b>' + m.spanMs + ' ms</b> (' + m.spanUs + ' µs)</span>' +
              '<span><i>·</i> ' + m.blocks + ' 块</span>' +
            '</div>' +
            (m.isInteractive
              ? '<div class="csa-cp-tip-hint">' + (m.isFiltered ? '再次点击取消泳道筛选' : '点击仅高亮下方对应阶段泳道') + '</div>'
              : '');
          tipEl.hidden = false;
          const tipW = tipEl.offsetWidth || 280;
          const anchorX = Math.max(8, Math.min(W - tipW - 8, m.x + m.w / 2 - tipW / 2));
          tipEl.style.left = Math.round(anchorX) + 'px';
        };
        const hideTip = () => {
          tipEl.hidden = true;
        };
        svg.onpointerover = e => {
          const seg = e.target.closest?.('.csa-cp-seg');
          if (seg) showTip(seg);
        };
        svg.onpointerout = e => {
          const next = e.relatedTarget?.closest?.('.csa-cp-seg');
          if (!next) hideTip();
        };
        svg.onfocusin = e => {
          const seg = e.target.closest?.('.csa-cp-seg');
          if (seg) showTip(seg);
        };
        svg.onfocusout = () => hideTip();
      }
    }

    function buildSpatialMicroBarHtml() {
      if (global.PtoStoryPipeline) return global.PtoStoryPipeline.legend(state.lens, staticMetrics(rankData()));
      const items = state.lens === 'static'
        ? '<span><i class="is-task-ruler"></i>有效任务</span><span><i class="is-static-ref"></i>等权均值</span>'
        : '<span><i class="is-sc-sb0"></i>S (SB0)</span><span><i class="is-sc-cmp"></i>C (CMP)</span><span><i class="is-static-ref"></i>Static 预期</span>';
      return '<div class="csa-rt-micro-bar"><div class="csa-rt-legend">' + items + '</div></div>';
    }

    function hasSlowEnclosure() {
      return state.lens === 'runtime' && state.sortBy === 'duration';
    }

    function buildSlowGroupHeading(rd) {
      const max = Math.max(...rd.groups.map(g => g.aic.durUs));
      const min = Math.min(...rd.groups.map(g => g.aic.durUs));
      const slow = rd.groups.filter(g => g.tier === 'slow').length;
      return '<div class="csa-rt-slow-heading"><div class="csa-rt-slow-pill">' +
        '<span class="csa-rt-imbalance-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 5h10M4 12h16M4 19h6"/></svg></span>核间负载不均</div>' +
        '<div class="csa-rt-slow-caption">' + slow + ' 慢组 / ' + (rd.groups.length - slow) + ' 快组 · 极差 ' + (max / min).toFixed(2) + '×（' + max.toFixed(0) + ' µs vs ' + min.toFixed(0) + ' µs）</div></div>';
    }

    function drawSlowEnclosure() {
      const rows = host.querySelector('.csa-rt-rows');
      const contour = rows?.querySelector('.csa-rt-slow-enclosure');
      if (!contour || !hasSlowEnclosure()) return;
      const slow = [...rows.querySelectorAll('.csa-rt-row.is-slow')];
      if (!slow.length) return;
      const base = rows.getBoundingClientRect();
      const track = slow[0].querySelector('.csa-rt-track').getBoundingClientRect();
      const first = slow[0].getBoundingClientRect();
      const last = slow[slow.length - 1].getBoundingClientRect();
      const rd = rankData(), bounds = windowBounds(rd);
      const groups = rd.groups.filter(g => g.tier === 'slow');
      const start = Math.min(...groups.map(g => g.aic.startUs));
      const end = Math.max(...groups.map(g => g.aiv0.endUs));
      Object.assign(contour.style, {
        left: (track.left - base.left + (start - bounds.originUs) / bounds.spanUs * track.width - 5) + 'px',
        top: (first.top - base.top + rows.scrollTop) + 'px',
        width: ((end - start) / bounds.spanUs * track.width + 10) + 'px',
        height: (last.bottom - first.top) + 'px'
      });
    }

    // A collapse at the bottom can put the old offset beyond the new scroll range.
    // Retain just that much space until the user scrolls back into the list.
    function restoreRowsScroll(rows, top) {
      rows.style.removeProperty('--rt-scroll-extent');
      if (top > 0 && rows.scrollHeight - rows.clientHeight < top) {
        rows.style.setProperty('--rt-scroll-extent', (rows.clientHeight + top) + 'px');
      }
      rows.scrollTop = top;
    }

    // D09-inspired high-clarity hover controller for outer Pipeline rows & C/V0/V1 sublanes.
    // Strictly uses class toggles, transforms and fixed overlays so layout shift is 0px.
    let hoveredRow = null;
    let lastHoverTipKey = null;
    let lastHoverPointer = null;

    function ensureHoverOverlay(rows) {
      if (!rows) return null;
      let overlay = rows.querySelector('.csa-rt-hover-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'csa-rt-hover-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.hidden = true;
        overlay.innerHTML =
          '<span class="csa-rt-hover-anchor"></span>' +
          '<span class="csa-rt-hover-crosshair"><span class="csa-rt-hover-crosshair-readout"></span></span>';
        rows.append(overlay);
      }
      return overlay;
    }

    function clearRowHover() {
      const rows = hoveredRow?.closest?.('.csa-rt-rows') || host.querySelector('.csa-rt-rows');
      rows?.classList.remove('has-hover');
      hoveredRow?.classList.remove('is-hovered');
      const overlay = rows?.querySelector('.csa-rt-hover-overlay');
      if (overlay) overlay.hidden = true;
      hoveredRow = null;
      lastHoverTipKey = null;
      lastHoverPointer = null;
      if (hoverTip?.classList.contains('is-rich')) {
        hideHoverTip();
      }
    }

    function buildRowHoverTipHtml(g, rd, bounds, isExpanded) {
      const info = groupValidInfo(g);
      const sm = staticMetrics(rd);
      const isStatic = state.lens === 'static';
      const gStr = 'G' + String(g.group).padStart(2, '0');
      const lStr = 'L' + String(info.lane).padStart(2, '0');
      const block = state.scenario?.blocks?.[info.lane];
      const sb0 = block ? block.sb0Count : (g.workMix?.sb0 ?? 0);
      const cmp = block ? block.cmpCount : (g.workMix?.cmp ?? 0);
      const sbWeight = sb0;
      const cmpWeight = cmp * 5;
      const totalWeight = Math.max(1, sbWeight + cmpWeight);
      const sbPct = Math.round((sbWeight / totalWeight) * 100);
      const cmpPct = 100 - sbPct;

      const row = (k, v, cls) =>
        '<span class="csa-rt-tip-k">' + esc(k) + '</span>' +
        '<span class="csa-rt-tip-v' + (cls ? ' ' + cls : '') + '">' + v + '</span>';

      if (isStatic) {
        const diffTasks = info.valid - sm.meanValid;
        const diffStr = (diffTasks >= 0 ? '+' : '−') + Math.abs(diffTasks).toFixed(1) + ' tasks';
        const lines = [
          row('有效任务', '<b>' + info.valid + '</b> / ' + info.slots + ' tasks'),
          row('均值差', esc(diffStr) + '（均值 ' + sm.meanValid.toFixed(1) + '）'),
          row('S / C 构成', 'S ' + sb0 + ' · C ' + cmp + ' · 无效 ' + info.invalid),
        ];
        return (
          '<div class="csa-rt-tip-head">' +
            '<span class="csa-rt-tip-title">' + esc(lStr + ' · ' + gStr) + '</span>' +
            '<span class="csa-rt-tip-badge">Static</span>' +
          '</div>' +
          '<div class="csa-rt-tip-grid">' + lines.join('') + '</div>' +
          '<div class="csa-rt-tip-foot">' + (isExpanded ? '点击收起核内九轨 · 微缩泳道可直入核内' : '点击展开核内九轨 · 微缩泳道可直入核内') + '</div>'
        );
      }

      const isSlow = g.tier === 'slow';
      const tierBadge = isSlow
        ? '<span class="csa-rt-tip-badge is-slow">慢组</span>'
        : '<span class="csa-rt-tip-badge">快组</span>';
      const meanDelta = g.aic.durUs - sm.meanAicUs;

      const lines = [
        row('AIC 耗时', '<b>' + fmtUs(g.aic.durUs) + '</b> · 较均值 ' + esc(fmtSigned(meanDelta)), isSlow ? 'is-emph' : ''),
        global.PtoStoryPipeline ? global.PtoStoryPipeline.mix(row, sb0, cmp, sbWeight, cmpWeight)
          : row('S / C 占比', 'S ' + sb0 + ' (' + sbPct + '%) · C ' + cmp + ' (' + cmpPct + '%)'),
        row('任务槽位', info.valid + ' valid / ' + info.slots + ' slots（无效 ' + info.invalid + '）'),
      ];
      if (state.showMerge) {
        lines.push(row('Merge', '等待 ' + g.merge0.setupUs.toFixed(1) + ' µs · 计算 ' + g.merge0.kernelUs.toFixed(1) + ' µs'));
      }
      if (state.showPlan && bounds.plan && g.group === bounds.plan.group) {
        lines.push(row('qk_plan', bounds.plan.durUs.toFixed(1) + ' µs（1/72 核串行入口）'));
      }
      return (
        '<div class="csa-rt-tip-head">' +
          '<span class="csa-rt-tip-title">' + esc(lStr + ' · ' + gStr) + '</span>' +
          tierBadge +
        '</div>' +
        '<div class="csa-rt-tip-grid">' + lines.join('') + '</div>' +
        '<div class="csa-rt-tip-foot">' + (isExpanded ? '点击收起核内九轨 · 微缩泳道可直入核内' : '点击展开核内九轨 · 微缩泳道可直入核内') + '</div>'
      );
    }

    function updateHoverOverlay(rows, row, g, rd, bounds, clientX) {
      const overlay = ensureHoverOverlay(rows);
      const track = row.querySelector('.csa-rt-track');
      if (!overlay || !track) return;
      const rowsRect = rows.getBoundingClientRect();
      const trackRect = track.getBoundingClientRect();
      const anchor = overlay.querySelector('.csa-rt-hover-anchor');
      const crosshair = overlay.querySelector('.csa-rt-hover-crosshair');
      const readout = overlay.querySelector('.csa-rt-hover-crosshair-readout');

      const isStatic = state.lens === 'static';
      let endPct;
      if (isStatic) {
        const info = groupValidInfo(g);
        endPct = sharedStaticScale(rd, bounds).at(info.valid);
      } else {
        endPct = ((g.aiv0.endUs - bounds.originUs) / bounds.spanUs) * 100;
      }
      const anchorX = Math.max(0, Math.min(rowsRect.width - 1, trackRect.left - rowsRect.left + (endPct / 100) * trackRect.width));
      anchor.style.transform = 'translateX(' + anchorX.toFixed(1) + 'px)';

      overlay.style.top = rows.scrollTop + 'px';
      overlay.style.height = rows.clientHeight + 'px';

      const inTrack = clientX != null && clientX >= trackRect.left && clientX <= trackRect.right;
      if (inTrack) {
        const cursorX = Math.max(0, Math.min(rowsRect.width - 1, clientX - rowsRect.left));
        const ratio = (clientX - trackRect.left) / Math.max(1, trackRect.width);
        let labelText;
        if (isStatic) {
          const sm = staticMetrics(rd);
          const scale = sharedStaticScale(rd, bounds);
          const pct = ratio * 100;
          const tasks = pct <= scale.start
            ? 0
            : ((pct - scale.start) / Math.max(0.001, scale.mean - scale.start)) * sm.meanValid;
          labelText = tasks.toFixed(1) + ' tasks';
        } else {
          labelText = Math.max(0, ratio * bounds.spanUs).toFixed(0) + ' µs';
        }
        crosshair.hidden = false;
        crosshair.style.transform = 'translateX(' + cursorX.toFixed(1) + 'px)';
        readout.textContent = labelText;
        readout.classList.toggle('is-flip-left', cursorX > rowsRect.width - 84);
      } else {
        crosshair.hidden = true;
      }
      overlay.hidden = false;
    }

    function applyRowHover(rows, row, clientX, clientY) {
      if (!rows || !row) {
        clearRowHover();
        return;
      }
      const rd = rankData();
      if (!rd) return;
      const groupId = Number(row.dataset.rtGroup);
      const g = rd.groups.find(item => item.group === groupId);
      if (!g) return;
      const bounds = windowBounds(rd);
      const isExpanded = row.dataset.rtExpanded === 'true';

      if (hoveredRow && hoveredRow !== row) {
        hoveredRow.classList.remove('is-hovered');
      }
      rows.classList.add('has-hover');
      row.classList.add('is-hovered');

      hoveredRow = row;
      if (clientX != null && clientY != null) {
        lastHoverPointer = { x: clientX, y: clientY };
      }

      updateHoverOverlay(rows, row, g, rd, bounds, clientX);

      const tipKey = state.lens + ':' + groupId + ':' + isExpanded + ':' + state.showMerge + ':' + state.showPlan;
      const tip = getHoverTip();
      if (tipKey !== lastHoverTipKey || tip.hidden || !tip.classList.contains('is-rich')) {
        tip.classList.add('is-rich');
        tip.innerHTML = buildRowHoverTipHtml(g, rd, bounds, isExpanded);
        lastHoverTipKey = tipKey;
      }
      tip.hidden = false;
      const anchorRect = row.getBoundingClientRect();
      const px = clientX != null ? clientX : anchorRect.left + anchorRect.width * 0.5;
      const py = clientY != null ? clientY : anchorRect.top + anchorRect.height * 0.5;
      positionPointerTip(tip, px, py, anchorRect);
    }

    function onRowPointerMove(event) {
      if (stopMorph) return;
      const rows = event.target?.closest?.('.csa-rt-rows');
      if (!rows) {
        if (hoveredRow) clearRowHover();
        return;
      }
      const row = event.target.closest('.csa-rt-row');
      if (!row) {
        if (hoveredRow) clearRowHover();
        return;
      }
      applyRowHover(rows, row, event.clientX, event.clientY);
    }

    function onRowPointerOut(event) {
      if (!hoveredRow) return;
      const rows = hoveredRow.closest('.csa-rt-rows');
      if (!rows || !rows.contains(event.relatedTarget)) {
        clearRowHover();
      }
    }

    host.addEventListener('pointermove', onRowPointerMove);
    host.addEventListener('pointerout', onRowPointerOut);
    host.addEventListener('pointerleave', clearRowHover);

    host.addEventListener('scroll', event => {
      const rows = event.target;
      if (!rows.matches?.('.csa-rt-rows')) return;
      if (hoveredRow) clearRowHover();
      if (!rows.style.getPropertyValue('--rt-scroll-extent')) return;
      const bottom = rows.clientHeight + rows.scrollTop;
      const last = rows.querySelector('.csa-rt-row:last-of-type');
      if (!rows.scrollTop || (last && bottom <= last.offsetTop + last.offsetHeight)) {
        rows.style.removeProperty('--rt-scroll-extent');
      } else {
        rows.style.setProperty('--rt-scroll-extent', bottom + 'px');
      }
    }, true);

    function updateGroupRow(btn, clicked) {
      const rows = btn.closest('.csa-rt-rows');
      const top = rows.scrollTop;
      const wasHovered = hoveredRow === btn;
      const pointer = lastHoverPointer ? { ...lastHoverPointer } : null;
      const rd = rankData();
      const template = document.createElement('template');
      template.innerHTML = buildRowsHtml(rd, windowBounds(rd), rd.groups.filter(g => g.group === clicked))
        .replace(/\stitle="/g, ' data-rt-tip="');
      const next = template.content.firstElementChild;
      const nextPanel = next.nextElementSibling?.classList?.contains('csa-rt-incore-panel') ? next.nextElementSibling : null;
      const previous = rows.querySelector('.csa-rt-row.is-selected');
      previous?.classList.remove('is-selected');
      previous?.setAttribute('aria-pressed', 'false');
      // Preserve the focused button, scroll container, critical path and sort controls.
      btn.className = next.className;
      btn.dataset.rtExpanded = next.dataset.rtExpanded;
      btn.setAttribute('aria-expanded', next.getAttribute('aria-expanded') || 'false');
      btn.setAttribute('aria-pressed', next.getAttribute('aria-pressed'));
      btn.querySelector('.csa-rt-track').replaceWith(next.querySelector('.csa-rt-track'));
      const currentPanel = btn.nextElementSibling?.classList?.contains('csa-rt-incore-panel') ? btn.nextElementSibling : null;
      if (currentPanel) currentPanel.remove();
      if (nextPanel) btn.after(nextPanel);
      drawSlowEnclosure();
      restoreRowsScroll(rows, top);
      if (wasHovered) {
        lastHoverTipKey = null;
        applyRowHover(rows, btn, pointer?.x ?? null, pointer?.y ?? null);
      }
    }

    // Read both layouts before starting any animation. Row order and rail order
    // are invariant (single track + optional 9-rail strip), even when groups change rank.
    function measureGroups(rows) {
      const groups = new Map();
      for (const row of rows.querySelectorAll('.csa-rt-row')) {
        const bars = [...row.querySelectorAll('.csa-rt-sc-bar, .csa-rt-bar:not(.is-plan,.is-msetup,.is-mkern)')].map(el => {
          const width = el.getBoundingClientRect().width;
          const delay = width * parseFloat(el.style.getPropertyValue('--rt-delay') || 0) / 100;
          const segments = [...el.children].map(seg => ({
            el: seg, width: seg.getBoundingClientRect().width + 'px',
            backgroundColor: getComputedStyle(seg).backgroundColor
          }));
          return { el, segments, frame: { width: width + 'px', '--rt-delay': delay + 'px',
            backgroundColor: getComputedStyle(el).backgroundColor } };
        });
        const panel = row.nextElementSibling?.classList?.contains('csa-rt-incore-panel') ? row.nextElementSibling : null;
        const micro = panel ? {
          regions: [...panel.querySelectorAll('.csa-rt-incore-region')].map(el => {
            const rect = el.getBoundingClientRect();
            const host = el.parentElement.getBoundingClientRect();
            return { el, left: rect.left - host.left, width: rect.width };
          }),
          segments: [...panel.querySelectorAll('.csa-rt-incore-seg')].map(el => ({ el, backgroundColor: getComputedStyle(el).backgroundColor })),
        } : null;
        groups.set(row.dataset.rtGroup, { row, bars, y: row.getBoundingClientRect().top, panel, micro });
      }
      return groups;
    }

    let stopMorph = null;
    function changeLens(shell) {
      stopMorph?.();
      clearRowHover();
      hideHoverTip();
      const rows = shell.querySelector('.csa-rt-rows');
      const top = rows.scrollTop;
      const reduce = global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const before = !reduce && measureGroups(rows);
      const rd = rankData(), bounds = windowBounds(rd);
      const isStatic = state.lens === 'static';
      const oldAxis = shell.querySelector('.csa-rt-axis');
      const enclosure = rows.querySelector('.csa-rt-slow-enclosure');
      const hoverOverlay = rows.querySelector('.csa-rt-hover-overlay');
      shell.classList.toggle('is-static-lens', isStatic);
      if (opts.row2Slot) opts.row2Slot.innerHTML = buildSpatialRow2Html(rd);
      const microBar = shell.querySelector('.csa-rt-micro-bar');
      if (microBar) microBar.outerHTML = buildSpatialMicroBarHtml();
      if (oldAxis) oldAxis.outerHTML = buildAxisHtml(rd, bounds);
      rows.innerHTML = buildRowsHtml(rd, bounds).replace(/\stitle="/g, ' data-rt-tip="');
      if (enclosure) rows.append(enclosure);
      if (hoverOverlay) {
        hoverOverlay.hidden = true;
        rows.append(hoverOverlay);
      }
      restoreRowsScroll(rows, top);
      global.PtoStoryPipeline?.reveal(rows);
      drawSlowEnclosure();
      if (reduce) return;

      const after = measureGroups(rows);
      const animations = [], outgoing = [];
      const timing = { duration: 390, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' };
      function tween(el, from, to) {
        animations.push(el.animate([from, to], timing));
      }
      function fade(el, show) {
        tween(el, { opacity: show ? 0 : 1 }, { opacity: show ? 1 : 0 });
      }
      function crossfade(prev, next) {
        if (!prev || !next) return;
        prev.classList.add('rt-outgoing');
        prev.setAttribute('aria-hidden', 'true');
        next.after(prev);
        outgoing.push(prev);
        fade(prev, false);
        fade(next, true);
      }

      for (const [id, current] of after) {
        const prev = before.get(id);
        if (!prev) continue;
        const dy = prev.y - current.y;
        if (dy && state.sortBy === 'duration') {
          tween(current.row, { transform: 'translateY(' + dy + 'px)' }, { transform: 'none' });
        }
        current.bars.forEach(({ el, frame, segments }, i) => {
          const old = prev.bars[i];
          if (!old) return;
          tween(el, old.frame, frame);
          segments.forEach(({ el, width, backgroundColor }, j) => {
            const src = old.segments[j];
            if (!src) return;
            tween(el, { width: src.width, backgroundColor: src.backgroundColor }, { width, backgroundColor });
          });
        });
        if (current.panel && prev.panel && dy && state.sortBy === 'duration') {
          tween(current.panel, { transform: 'translateY(' + dy + 'px)' }, { transform: 'none' });
        }
        // The retained bar and the 9-rail strip share one Morph: interval and
        // pipe tint interpolate together, so no frame drifts or flickers.
        if (current.micro && prev.micro) {
          current.micro.regions.forEach((region, i) => {
            const src = prev.micro.regions[i];
            if (!src) return;
            tween(region.el, { left: src.left + 'px', width: src.width + 'px' }, { left: region.left + 'px', width: region.width + 'px' });
          });
          current.micro.segments.forEach((segment, i) => {
            const src = prev.micro.segments[i];
            if (!src) return;
            tween(segment.el, { backgroundColor: src.backgroundColor }, { backgroundColor: segment.backgroundColor });
          });
        }
        for (const selector of ['.csa-rt-stat-tasks', '.csa-rt-task-ruler']) {
          crossfade(prev.row.querySelector(selector), current.row.querySelector(selector));
        }
        const aux = '.is-plan,.is-msetup,.is-mkern,.csa-rt-static-tick';
        if (isStatic) {
          const tracks = current.row.querySelectorAll('.csa-rt-lane-bg,.csa-rt-single-lane');
          prev.row.querySelectorAll('.csa-rt-lane-bg,.csa-rt-single-lane').forEach((track, i) => {
            if (!tracks[i]) return;
            track.querySelectorAll(aux).forEach(el => {
              tracks[i].append(el);
              outgoing.push(el);
              fade(el, false);
            });
          });
        } else current.row.querySelectorAll(aux).forEach(el => fade(el, true));
      }
      if (oldAxis) {
        for (const selector of ['.csa-rt-axis-track', '.csa-rt-col-stat']) {
          crossfade(oldAxis.querySelector(selector), shell.querySelector('.csa-rt-axis ' + selector));
        }
      }
      const overlay = '.csa-rt-cp-strip' + (state.sortBy === 'duration' ? ',.csa-rt-slow-heading,.csa-rt-slow-enclosure' : '');
      shell.querySelectorAll(overlay).forEach(el => {
        tween(el, { opacity: Number(isStatic), visibility: 'visible' },
          { opacity: Number(!isStatic), visibility: 'visible' });
      });

      // The underlying layout is already final. Cancel only this batch, so
      // the next interaction sees clean DOM even before the next paint.
      const events = new AbortController();
      stopMorph = () => {
        events.abort();
        animations.forEach(animation => animation.cancel());
        outgoing.forEach(el => el.remove());
        stopMorph = null;
      };
      for (const type of ['pointerdown', 'keydown', 'resize', 'pagehide']) {
        global.addEventListener(type, stopMorph, { capture: true, signal: events.signal });
      }
      if (animations.length) animations[0].onfinish = stopMorph;
      else stopMorph();
    }

    function changeSort(shell, prevSort) {
      stopMorph?.();
      clearRowHover();
      hideHoverTip();
      const rows = shell.querySelector('.csa-rt-rows');
      if (!rows) { render(); return; }
      const top = rows.scrollTop;
      const reduce = global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const before = new Map();
      if (!reduce) {
        for (const row of rows.querySelectorAll('.csa-rt-row')) {
          const panel = row.nextElementSibling?.classList?.contains('csa-rt-incore-panel') ? row.nextElementSibling : null;
          before.set(row.dataset.rtGroup, {
            y: row.getBoundingClientRect().top,
            panelY: panel ? panel.getBoundingClientRect().top : null,
          });
        }
      }

      const rd = rankData();
      if (!rd) { render(); return; }
      const bounds = windowBounds(rd);
      const enclosure = rows.querySelector('.csa-rt-slow-enclosure');
      const hoverOverlay = rows.querySelector('.csa-rt-hover-overlay');
      shell.dataset.sort = state.sortBy;
      [host, opts.row2Slot].forEach(root => {
        root?.querySelectorAll('[data-rt-sort]').forEach(b => {
          const active = b.dataset.rtSort === state.sortBy;
          b.classList.toggle('is-selected', active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
      const axisColId = shell.querySelector('.csa-rt-axis .csa-rt-col-id');
      if (axisColId) axisColId.textContent = state.sortBy !== 'group' ? 'Lane · Group' : 'Group · Lane';

      rows.innerHTML = buildRowsHtml(rd, bounds).replace(/\stitle="/g, ' data-rt-tip="');
      if (enclosure) rows.append(enclosure);
      if (hoverOverlay) {
        hoverOverlay.hidden = true;
        rows.append(hoverOverlay);
      }
      restoreRowsScroll(rows, top);
      global.PtoStoryPipeline?.reveal(rows);
      drawSlowEnclosure();
      if (reduce) return;

      const animations = [];
      const rowTiming = { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' };
      const idSwapped = (prevSort === 'group') !== (state.sortBy === 'group');
      for (const row of rows.querySelectorAll('.csa-rt-row')) {
        const prev = before.get(row.dataset.rtGroup);
        if (!prev) continue;
        const dy = prev.y - row.getBoundingClientRect().top;
        if (Math.abs(dy) >= 0.5) {
          animations.push(row.animate(
            [{ transform: 'translateY(' + dy.toFixed(2) + 'px)' }, { transform: 'translateY(0)' }],
            rowTiming
          ));
        }
        const panel = row.nextElementSibling?.classList?.contains('csa-rt-incore-panel') ? row.nextElementSibling : null;
        if (panel && prev.panelY != null) {
          const pdy = prev.panelY - panel.getBoundingClientRect().top;
          if (Math.abs(pdy) >= 0.5) {
            animations.push(panel.animate(
              [{ transform: 'translateY(' + pdy.toFixed(2) + 'px)' }, { transform: 'translateY(0)' }],
              rowTiming
            ));
          }
        }
        if (idSwapped) {
          const colId = row.querySelector('.csa-rt-col-id');
          if (colId) {
            animations.push(colId.animate(
              [{ opacity: 0.45 }, { opacity: 1 }],
              { duration: 240, easing: 'ease-out', fill: 'both' }
            ));
          }
        }
      }
      if (idSwapped && axisColId) {
        animations.push(axisColId.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 220, easing: 'ease-out', fill: 'both' }));
      }
      if (state.lens === 'runtime') {
        const enteringDuration = state.sortBy === 'duration' && prevSort !== 'duration';
        const leavingDuration = prevSort === 'duration' && state.sortBy !== 'duration';
        if (enteringDuration || leavingDuration) {
          shell.querySelectorAll('.csa-rt-slow-heading,.csa-rt-slow-enclosure').forEach(el => {
            animations.push(el.animate(
              enteringDuration
                ? [{ opacity: 0, visibility: 'visible' }, { opacity: 1, visibility: 'visible' }]
                : [{ opacity: 1, visibility: 'visible' }, { opacity: 0, visibility: 'visible' }],
              enteringDuration
                ? { duration: 260, delay: 140, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
                : { duration: 180, easing: 'ease-out', fill: 'none' }
            ));
          });
        }
      }

      const events = new AbortController();
      const cleanup = () => {
        events.abort();
        animations.forEach(a => a.cancel());
        if (stopMorph === cleanup) stopMorph = null;
      };
      stopMorph = cleanup;
      for (const type of ['pointerdown', 'keydown', 'resize', 'pagehide']) {
        global.addEventListener(type, cleanup, { capture: true, signal: events.signal });
      }
      if (animations.length) {
        Promise.allSettled(animations.map(a => a.finished)).then(() => {
          if (stopMorph === cleanup) cleanup();
        });
      } else {
        cleanup();
      }
    }

    function render() {
      stopMorph?.();
      clearRowHover();
      hideHoverTip();
      const rd = rankData();
      if (!rd) {
        host.innerHTML = '<div class="csa-rt-empty">未找到 qk_pv 实测泳道数据。</div>';
        return;
      }
      const bounds = windowBounds(rd);
      const act = currentAct();
      const inspectorHtml = '';
      const hasInspector = Boolean(inspectorHtml);
      const spatial = isSpatialVisual() && (opts.row2Slot || opts.diagSlot);

      if (spatial) {
        if (opts.row2Slot) opts.row2Slot.innerHTML = buildSpatialRow2Html(rd);
        if (opts.diagSlot) opts.diagSlot.innerHTML = buildSpatialDiagHtml(rd) + (state.showOptPanel ? buildOptInspectorHtml(rd) : '');
      }

      const prevScroll = host.querySelector('.csa-rt-rows')?.scrollTop ?? restoredScroll;
      restoredScroll = null;
      host.innerHTML =
        '<div class="csa-rt-shell' + (hasInspector ? ' has-inspector' : '') + (state.showOptPanel ? ' has-opt-panel' : '') + (spatial ? ' is-spatial' : '') + (state.lens === 'static' ? ' is-static-lens' : '') + (!state.showStaticReference ? ' hide-static-reference' : '') + '" data-sort="' + state.sortBy + '">' +
          '<div class="csa-rt-main">' +
            (spatial ? buildSpatialCriticalPathHtml(rd) : buildStoryStripHtml(rd) + buildTopStripHtml(rd) + buildStepsHtml(rd, bounds)) +
            '<div class="csa-rt-board">' + '<div class="csa-rt-inline-sort">' + buildSpatialSortHtml() + '</div>' + buildSlowGroupHeading(rd) +
              '<div class="csa-rt-rows">' + buildRowsHtml(rd, bounds).replace(/\stitle="/g, ' data-rt-tip="') + '<div class="csa-rt-slow-enclosure" aria-hidden="true"></div>' + '</div>' +
              buildAxisHtml(rd, bounds) +
            '</div>' +
            (spatial ? buildSpatialMicroBarHtml(rd) : '') +
          '</div>' +
          inspectorHtml +
        '</div>';
      if (spatial) {
        drawSpatialCriticalPathSvg();
        drawSlowEnclosure();
      }
      if (prevScroll != null) restoreRowsScroll(host.querySelector('.csa-rt-rows'), prevScroll);
      global.PtoStoryPipeline?.reveal(host.querySelector('.csa-rt-rows'));
    }

    host.addEventListener('change', event => {
      const toggle = event.target?.closest?.('[data-rt-opt-toggle]');
      if (!toggle) return;
      const id = toggle.dataset.rtOptToggle;
      state.optEnabled[id] = !!toggle.checked;
      render();
    });

    function closeOtherHeaderPopovers() {
      document.querySelectorAll('.csa-hdr-popover').forEach(pop => {
        if (pop.hasAttribute('data-rt-popover')) return;
        pop.hidden = true;
        const btn = pop.previousElementSibling;
        if (btn?.hasAttribute('aria-expanded')) btn.setAttribute('aria-expanded', 'false');
      });
    }

    function onClick(event) {
      stopMorph?.();
      const cpStepEl = event.target.closest?.('[data-rt-step]');
      if (cpStepEl && cpStepEl.tagName !== 'BUTTON') {
        const s = cpStepEl.getAttribute('data-rt-step');
        state.highlightStep = state.highlightStep === s ? null : s;
        render();
        return;
      }
      const btn = event.target.closest('button, [data-rt-incore-panel]');
      if (!btn) return;
      if (btn.dataset.rtPopToggle) {
        event.stopPropagation();
        const key = btn.dataset.rtPopToggle;
        const next = state.openPopover === key ? null : key;
        if (next) closeOtherHeaderPopovers();
        state.openPopover = next;
        render();
        return;
      }
      if (btn.hasAttribute('data-rt-opt-open')) {
        state.openPopover = null;
        state.showOptPanel = !state.showOptPanel;
        if (state.showOptPanel) {
          state.selectedGroup = null;
          state.selectedAct = null;
          state.highlightStep = null;
        }
        render();
        return;
      }
      if (btn.hasAttribute('data-rt-close-opt')) {
        state.showOptPanel = false;
        render();
        return;
      }
      if (btn.hasAttribute('data-rt-close')) {
        state.selectedGroup = null;
        opts.onSelectGroup?.(null);
        render();
        return;
      }
      if (btn.hasAttribute('data-rt-close-act')) {
        state.selectedAct = null;
        state.highlightStep = null;
        opts.onSelectAct?.(null);
        render();
        return;
      }
      if (btn.dataset.rtAct) {
        state.openPopover = null;
        state.showOptPanel = false;
        const nextAct = btn.dataset.rtAct;
        if (state.selectedAct === nextAct) {
          state.selectedAct = null;
          state.highlightStep = null;
        } else {
          state.selectedAct = nextAct;
          state.selectedGroup = null;
          if (nextAct === 'act1-qk-plan-barrier') {
            state.showPlan = true;
            state.highlightStep = 'csa_slots_build_valid_qk_plan';
          } else if (nextAct === 'act2-qk-pv-parity') {
            state.showMerge = true;
            state.sortBy = 'duration';
            state.highlightStep = null;
          } else if (nextAct === 'act3-invalid-zero-flow') {
            state.showMerge = true;
            state.highlightStep = null;
          }
        }
        opts.onSelectAct?.(state.selectedAct);
        render();
        return;
      }
      if (btn.dataset.rtStep) {
        const s = btn.dataset.rtStep;
        state.highlightStep = state.highlightStep === s ? null : s;
        render();
        return;
      }
      if (btn.dataset.rtSort) {
        const nextSort = btn.dataset.rtSort;
        if (nextSort === state.sortBy) return;
        const prevSort = state.sortBy;
        state.sortBy = nextSort;
        const shell = host.querySelector('.csa-rt-shell');
        if (shell) changeSort(shell, prevSort);
        else render();
        return;
      }
      if (btn.dataset.rtToggle) {
        const key = btn.dataset.rtToggle;
        if (key === 'reference') {
          state.showStaticReference = !state.showStaticReference;
        } else if (key === 'tracks') {
          state.expandAllTracks = !state.expandAllTracks;
        } else if (key === 'plan') {
          state.showPlan = !state.showPlan;
          if (!state.showPlan && state.highlightStep === 'csa_slots_build_valid_qk_plan') state.highlightStep = null;

        } else if (key === 'aiv1') {
          state.showAiv1Idle = !state.showAiv1Idle;
        } else if (key === 'merge') {
          state.showMerge = !state.showMerge;
          if (!state.showMerge && state.highlightStep === 'csa_merge_pack_publish') state.highlightStep = null;
        }
        render();
        return;
      }
      if (btn.dataset.rtGroup != null) {
        const resetHighlights = state.selectedAct || state.showOptPanel;
        const clicked = Number(btn.dataset.rtGroup);
        const closing = state.selectedGroup === clicked;
        state.selectedGroup = closing ? null : clicked;
        if (closing) {
          state.expandedGroups.delete(clicked);
        } else {
          state.expandedGroups.add(clicked);
          state.selectedAct = null;
          state.showOptPanel = false;
        }
        opts.onSelectGroup?.(state.selectedGroup);
        if (resetHighlights || !btn.closest('.csa-rt-shell.is-spatial')) {
          const focused = document.activeElement === btn;
          render();
          if (focused) host.querySelector('[data-rt-group="' + clicked + '"]')?.focus({ preventScroll: true });
        } else {
          updateGroupRow(btn, clicked);
        }
        return;
      }
      if (btn.dataset.rtOpenAssignment != null) {
        const actId = btn.dataset.rtOpenAssignment || null;
        const lane = btn.dataset.rtAssignLane != null ? Number(btn.dataset.rtAssignLane) : null;
        opts.onOpenAssignment?.({ actId, lane, rank: state.rank });
        return;
      }
      if (btn.dataset.rtOpenGraph != null) {
        opts.onOpenGraph?.(btn.dataset.rtOpenGraph, btn.dataset.rtActCtx || state.selectedAct);
        return;
      }
      if (btn.dataset.rtOpenLane != null) {
        opts.onOpenLane?.(Number(btn.dataset.rtOpenLane));
        return;
      }
      if (btn.dataset.rtOpenInstance != null) {
        const g = Number(btn.dataset.rtOpenInstance);
        const lane = logicalLaneOf(rankData()?.groups.find(group => group.group === g));
        const ls = laneStats(lane);
        opts.onOpenInstance?.(lane, ls?.firstValidId ?? null, g);
        return;
      }
      if (btn.dataset.rtSource) {
        const [file, a, z] = btn.dataset.rtSource.split(':');
        opts.onSource?.(file, Number(a), Number(z));
      }
    }

    host.addEventListener('click', onClick);
    host.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const incorePanel = event.target.closest?.('[data-rt-incore-panel]');
      if (incorePanel) {
        event.preventDefault();
        incorePanel.click();
        return;
      }
      const cpStepEl = event.target.closest?.('[data-rt-step]');
      if (!cpStepEl || cpStepEl.tagName === 'BUTTON') return;
      event.preventDefault();
      const s = cpStepEl.getAttribute('data-rt-step');
      state.highlightStep = state.highlightStep === s ? null : s;
      render();
    });
    opts.row2Slot?.addEventListener('click', onClick);
    opts.diagSlot?.addEventListener('click', onClick);

    let cpResizeRaf = 0;
    let cpLastW = 0;
    const cpResizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
        if (!host.isConnected) {
          cpResizeObserver.disconnect();
          return;
        }
        const canvasEl = host.querySelector('.csa-cp-canvas');
        const nextW = canvasEl ? Math.floor(canvasEl.clientWidth) : 0;
        if (!nextW || nextW === cpLastW) return;
        cpLastW = nextW;
        if (!cpResizeRaf) {
          cpResizeRaf = requestAnimationFrame(() => {
            cpResizeRaf = 0;
            drawSpatialCriticalPathSvg();
        drawSlowEnclosure();
          });
        }
      })
      : null;
    cpResizeObserver?.observe(host);

    const onWinBlur = () => clearRowHover();
    const onDocPointerDown = event => {
      if (!host.isConnected) {
        document.removeEventListener('pointerdown', onDocPointerDown);
        document.removeEventListener('keydown', onDocKeyDown);
        window.removeEventListener('blur', onWinBlur);
        clearRowHover();
        hideHoverTip();
        hoverTip?.remove();
        hoverTip = null;
        return;
      }
      if (!state.openPopover) return;
      if (event.target.closest('.csa-rt-pop-wrap')) return;
      state.openPopover = null;
      render();
    };
    const onDocKeyDown = event => {
      if (!host.isConnected) {
        document.removeEventListener('pointerdown', onDocPointerDown);
        document.removeEventListener('keydown', onDocKeyDown);
        window.removeEventListener('blur', onWinBlur);
        return;
      }
      if (event.key === 'Escape' && state.openPopover) {
        state.openPopover = null;
        render();
      }
    };
    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onDocKeyDown);
    window.addEventListener('blur', onWinBlur);

    function update(next) {
      if (!next) return;
      const shell = host.querySelector('.csa-rt-shell.is-spatial');
      if (shell && Object.keys(next).length === 1 && (next.lens === 'static' || next.lens === 'runtime')) {
        if (state.lens !== next.lens) {
          state.lens = next.lens;
          changeLens(shell);
        }
        return;
      }
      const rankChanged = next.rank != null && next.rank !== state.rank;
      if (next.rank != null) state.rank = next.rank;
      if (next.scenario) state.scenario = next.scenario;
      if (next.lens === 'static' || next.lens === 'runtime') {
        state.lens = next.lens;
      }
      if (next.selectedAct !== undefined) {
        state.selectedAct = next.selectedAct || null;
      }
      if (next.selectedGroup !== undefined) {
        state.selectedGroup = next.selectedGroup != null && next.selectedGroup >= 0 && next.selectedGroup <= 23 ? next.selectedGroup : null;
      } else if (rankChanged) {
        state.selectedGroup = null;
        state.expandedGroups.clear();
      }
      render();
    }

    return {
      update,
      getViewState: () => ({
        state: { ...state, scenario: null, expandedGroups: [...state.expandedGroups], openPopover: null },
        scrollTop: host.querySelector('.csa-rt-rows')?.scrollTop ?? 0,
      }),
    };
  }

  global.PtoCsaQkRuntimeTrace = Object.freeze({ mount });
})(window);
