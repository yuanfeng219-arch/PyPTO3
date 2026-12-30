(() => {
  const REV = '9bd9cf243fc53ef9afbf8f04d391d989117d6ab9';
  const ROOT = `https://github.com/deepseek-ai/DeepInfer/blob/${REV}/`;

  // Fixed 3-step routing load history across 8 logical experts (E0..E7)
  // Source: deepinfer-performance-atlas-v2.html / DeepInfer eplb/policy.py replay
  const inputHistory = [
    [40, 4, 6, 8, 4, 4, 6, 8],
    [35, 5, 5, 10, 6, 4, 6, 9],
    [30, 10, 4, 10, 8, 5, 7, 6]
  ];

  const beforeRanks = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 0],
    [1, 2, 3]
  ];

  function placement() {
    const count = Array(8).fill(1);
    const map = Array.from({length: 8}, (_, i) => i);
    for (let extra = 0; extra < 4; extra++) {
      const scores = count.map((_, e) => inputHistory.reduce((sum, row) => {
        const load = row.map((v, j) => (v + j * 1e-4) / count[j]);
        const mx = load.indexOf(Math.max(...load));
        if (e === mx) load[e] = row[e] / (count[e] + 1);
        return sum + Math.max(...load);
      }, 0));
      const e = scores.indexOf(Math.min(...scores));
      map.push(e);
      count[e]++;
    }
    const order = map
      .map((e, i) => ({
        e,
        i,
        w: inputHistory.reduce((sum, row) => sum + row[e], 0) / count[e]
      }))
      .sort((a, b) => b.w - a.w || a.i - b.i);
    const loads = Array.from({length: 4}, () => [0, 0, 0]);
    const ranks = Array.from({length: 4}, () => []);
    for (const p of order) {
      const scores = loads.map((_, r) => ranks[r].length === 3
        ? Infinity
        : inputHistory.reduce((sum, row, t) =>
            sum + Math.max(...loads.map((v, j) => v[t] + (j === r ? row[p.e] / count[p.e] : 0))), 0));
      const r = scores.indexOf(Math.min(...scores));
      ranks[r].push(p.e);
      loads[r] = loads[r].map((v, t) => v + inputHistory[t][p.e] / count[p.e]);
    }
    return ranks;
  }

  const afterRanks = placement();

  function expertCounts(ranks) {
    const counts = Array(8).fill(0);
    for (const rank of ranks) {
      for (const e of rank) counts[e]++;
    }
    return counts;
  }

  function expertLoads(stepIdx) {
    if (stepIdx === 'mean') {
      return inputHistory[0].map((_, e) =>
        inputHistory.reduce((sum, row) => sum + row[e], 0) / inputHistory.length
      );
    }
    return inputHistory[stepIdx].slice();
  }

  function rankMetrics(ranks, stepIdx = 'mean') {
    const counts = expertCounts(ranks);
    const eLoads = expertLoads(stepIdx);
    const loads = ranks.map(es => es.reduce((sum, e) => sum + eLoads[e] / counts[e], 0));
    const peak = Math.max(...loads);
    const mean = loads.reduce((a, b) => a + b, 0) / loads.length;
    return {
      loads,
      counts,
      eLoads,
      peak,
      mean,
      lb: mean > 0 ? peak / mean : 1
    };
  }

  const production = {
    decode: {
      ep: 'EP64–128',
      slotsPerRank: 7,
      windowSteps: 1000,
      rebalanceInterval: 10000,
      moeLb: 1.090,
      summary: 'Decode EP64 · 7 物理槽/rank · 窗口 1,000 步 / 每 10,000 步重排 · moe_lb = 1.090'
    },
    prefill: {
      ep: 'EP2–8',
      windowSteps: 100,
      rebalanceInterval: 1000,
      summary: 'Prefill EP2–8 · 窗口 100 步 / 每 1,000 步重排'
    }
  };

  const refs = [
    {
      id: 'policy',
      label: 'policy.py · 复制与放置算法',
      path: 'deepinfer/model_executor/eplb/policy.py#L12-L140',
      url: ROOT + 'deepinfer/model_executor/eplb/policy.py#L12-L140'
    },
    {
      id: 'balance',
      label: '__init__.py · 统计窗口与周期重排',
      path: 'deepinfer/model_executor/eplb/__init__.py#L131-L289',
      url: ROOT + 'deepinfer/model_executor/eplb/__init__.py#L131-L289'
    },
    {
      id: 'shuffle',
      label: 'shuffle.py · 专家权重搬运',
      path: 'deepinfer/model_executor/eplb/shuffle.py#L1-L160',
      url: ROOT + 'deepinfer/model_executor/eplb/shuffle.py#L1-L160'
    },
    {
      id: 'route',
      label: 'mlp.py · Gate 与物理槽位映射',
      path: 'deepinfer/model_executor/models/v4_modules/mlp.py#L359-L459',
      url: ROOT + 'deepinfer/model_executor/models/v4_modules/mlp.py#L359-L459'
    },
    {
      id: 'eplbdoc',
      label: 'inference_deployment_qa.md · 生产参数与 moe_lb',
      path: 'doc/inference_deployment_qa.md#L92-L106',
      url: ROOT + 'doc/inference_deployment_qa.md#L92-L106'
    }
  ];

  window.EplbAtlasData = Object.freeze({
    rev: REV,
    inputHistory,
    beforeRanks,
    afterRanks,
    production,
    refs,
    expertCounts,
    expertLoads,
    rankMetrics
  });
})();
