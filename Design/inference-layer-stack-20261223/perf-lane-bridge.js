/* Lightweight Handoff Bridge between Layer Atlas's native "推理性能" (profile.js)
 * and Device Perf Lane (result.html).
 *
 * No extra Scene menu items and no floating overlays: all UI lives natively inside
 * profile.js ("vLLM 原始" / "CSA 慢卡案例").
 */
(() => {
  'use strict';

  const PERF_LANE_URL = '../performance-analysis/result.html';
  const HANDOFF_KEY = 'pto-investigation-story-v2';

  function openPerfLane(taskId, opts = {}) {
    try {
      if (typeof window.__atlasSaveSceneState === 'function') {
        window.__atlasSaveSceneState(true);
      }
    } catch {}

    const layer = opts.layer ?? 36;
    const kind = opts.kind || 'CSA';
    const task = taskId || '8589934645|qk_pv_aiv';
    const handoff = {
      storyId: 'csa-common-compute',
      ts: Date.now(),
      layer,
      kind,
      step: 'D17',
      task,
      returnUrl: '../inference-layer-stack/index.html?returnFrom=perf-lane&story=csa-common-compute'
    };
    try {
      sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(handoff));
    } catch {}

    const params = new URLSearchParams({
      from: 'atlas',
      story: 'csa-common-compute',
      layer: String(layer),
      kind: String(kind),
      step: 'D17',
      rank: 'rank0',
      task: String(task)
    });
    if (/csa_merge_pack_publish/i.test(task)) params.set('openPass', '1');
    location.href = PERF_LANE_URL + '?' + params.toString();
  }

  function handleUrlEntry() {
    const qs = new URLSearchParams(location.search);
    const isReturn = qs.get('returnFrom') === 'perf-lane';
    const isDirectStory = qs.get('story') === 'csa-rank0-tail';
    if (!isReturn && !isDirectStory) return;

    const findings = isReturn ? {
      rank: qs.get('rank') || 'rank0',
      lastTask: qs.get('lastTask') || 'cp_token_allgather_payload_wait',
      comparedRank: qs.get('comparedRank') === '1',
      checkedPass: qs.get('checkedPass') === '1'
    } : null;

    const activate = () => {
      if (window.profileAtlas?.openAnomalyCase) {
        window.profileAtlas.openAnomalyCase(findings);
      } else {
        setTimeout(activate, 120);
      }
    };
    setTimeout(activate, 160);

    if (isReturn) {
      try {
        ['returnFrom', 'story', 'rank', 'lastTask', 'comparedRank', 'checkedPass', 'layer', 'step'].forEach(k => qs.delete(k));
        const clean = location.pathname + (qs.toString() ? '?' + qs.toString() : '') + location.hash;
        history.replaceState(null, '', clean);
      } catch {}
    }
  }

  window.PerfLaneHandoff = { open: openPerfLane };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', handleUrlEntry);
  } else {
    handleUrlEntry();
  }
})();
