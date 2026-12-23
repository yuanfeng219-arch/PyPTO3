/* Bidirectional semantic mapping between V4.1 L0 computation graph nodes
 * and PR #3778 L0 SWA WSEsim capture phases & kernels.
 */
(function (global) {
  'use strict';

  const LAYER_PREFIX = 'v41/layer/0';

  const PHASES = [
    {
      id: 'front',
      index: 0,
      title: 'mHC–Attention 前置',
      shortLabel: 'Attn Prep',
      compactLabel: 'Attn',
      graphNodes: [
        `${LAYER_PREFIX}/attention/pre`,
        `${LAYER_PREFIX}/attention/mixes`,
        `${LAYER_PREFIX}/attention/norm`,
        `${LAYER_PREFIX}/attn/query`,
        `${LAYER_PREFIX}/attn/window`,
      ],
      primaryNode: `${LAYER_PREFIX}/attn/query`,
      kernels: [201, 229, 18, 1, 20, 14, 226, 17, 216, 221],
      note: '对应左侧 mHC–Attention 前置混合、RMSNorm、Query Projection 与 Recent-window KV（原始采集阶段：front，含 10 个仿真 Kernel）。',
    },
    {
      id: 'swa',
      index: 1,
      title: 'Sparse Shared-KV Attention',
      shortLabel: 'SWA',
      compactLabel: 'SWA',
      graphNodes: [`${LAYER_PREFIX}/attn/sparse`],
      primaryNode: `${LAYER_PREFIX}/attn/sparse`,
      kernels: [134],
      note: '对应左侧 Sparse Shared-KV Attention（原始采集阶段：swa · K134），占单层墙钟跨度近四分之一。',
    },
    {
      id: 'wo_input',
      index: 2,
      title: 'Grouped Output 前置',
      shortLabel: 'Output Prep',
      compactLabel: 'Out',
      graphNodes: [
        `${LAYER_PREFIX}/attn/output`,
        `${LAYER_PREFIX}/attn/output/inverse`,
        `${LAYER_PREFIX}/attn/output/group`,
      ],
      primaryNode: `${LAYER_PREFIX}/attn/output`,
      kernels: [26],
      note: '对应左侧 Grouped Output Projection 前半段（Inverse RoPE 与低秩整理；原始采集阶段：wo_input · K26）。',
    },
    {
      id: 'wo_projection',
      index: 3,
      title: 'Grouped Output Projection',
      shortLabel: 'Output Proj',
      compactLabel: 'Out',
      graphNodes: [
        `${LAYER_PREFIX}/attn/output`,
        `${LAYER_PREFIX}/attn/output/row`,
        `${LAYER_PREFIX}/attention/post`,
      ],
      primaryNode: `${LAYER_PREFIX}/attn/output`,
      kernels: [101],
      note: '对应左侧 Grouped Output Projection 输出投影与残差汇合（原始采集阶段：wo_projection · K101）。',
    },
    {
      id: 'hc_ffn',
      index: 4,
      title: 'mHC–FFN 前置',
      shortLabel: 'mHC–FFN',
      compactLabel: 'mHC',
      graphNodes: [
        `${LAYER_PREFIX}/ffn/pre`,
        `${LAYER_PREFIX}/ffn/mixes`,
        `${LAYER_PREFIX}/ffn/norm`,
      ],
      primaryNode: `${LAYER_PREFIX}/ffn/pre`,
      kernels: [234],
      note: '对应左侧 mHC–FFN 的 HC Pre、HC Mixes 与 RMSNorm（原始采集阶段：hc_ffn · K234）。',
    },
    {
      id: 'gate',
      index: 5,
      title: 'Router（专家路由）',
      shortLabel: 'Router',
      compactLabel: 'Router',
      graphNodes: [
        `${LAYER_PREFIX}/moe/gate`,
        `${LAYER_PREFIX}/moe/gate/score`,
        `${LAYER_PREFIX}/moe/gate/bias`,
        `${LAYER_PREFIX}/moe/gate/top`,
        `${LAYER_PREFIX}/moe/gate/norm`,
      ],
      primaryNode: `${LAYER_PREFIX}/moe/gate`,
      kernels: [238],
      note: '对应左侧 MoE 内的 Router 路由打分与 Top-K 选择（原始采集阶段：gate · K238），铺满全部 30 个 Core。',
    },
    {
      id: 'ffn',
      index: 6,
      title: 'MoE Experts 与汇聚',
      shortLabel: 'MoE Experts',
      compactLabel: 'MoE',
      graphNodes: [
        `${LAYER_PREFIX}/moe/experts`,
        `${LAYER_PREFIX}/moe/shared`,
        `${LAYER_PREFIX}/moe/reduce`,
        `${LAYER_PREFIX}/moe/join`,
        `${LAYER_PREFIX}/ffn/post`,
      ],
      primaryNode: `${LAYER_PREFIX}/moe/experts`,
      kernels: [244],
      note: '单层耗时最长阶段（原始采集阶段：ffn · K244）。本次仿真将左侧 Routed Experts、Shared Expert 与 Expert Sum 合并记录为同一执行单元，未拆分内部子算子。',
    },
  ];

  // Specific kernel-to-graph-node mapping (allows fine-grained drill inside `front` and `wo`).
  const KERNEL_TO_NODES = {
    201: { phase: 'front', nodes: [`${LAYER_PREFIX}/attention/pre`, `${LAYER_PREFIX}/attention/norm`], label: 'HC QA Norm', role: 'mHC–Attention 前置归一化' },
    229: { phase: 'front', nodes: [`${LAYER_PREFIX}/attention/pre`, `${LAYER_PREFIX}/attention/mixes`], label: 'Hidden', role: 'mHC 多流隐藏状态准备' },
    1:   { phase: 'front', nodes: [`${LAYER_PREFIX}/attention/mixes`, `${LAYER_PREFIX}/attn/query`], label: 'HC QA Projection', role: 'Attention 前置投影' },
    14:  { phase: 'front', nodes: [`${LAYER_PREFIX}/attention/norm`, `${LAYER_PREFIX}/attn/query/norm`], label: 'QA Norm', role: 'Query / Attention 归一化' },
    18:  { phase: 'front', nodes: [`${LAYER_PREFIX}/attn/window`, `${LAYER_PREFIX}/attn/window/proj`, `${LAYER_PREFIX}/attn/window/norm`, `${LAYER_PREFIX}/attn/window/rope`], label: 'Window KV', role: '近期窗口 KV 投影与编码' },
    20:  { phase: 'front', nodes: [`${LAYER_PREFIX}/attn/window`, `${LAYER_PREFIX}/attn/window/cache`, `${LAYER_PREFIX}/attn/window/values`], label: 'Window Cache', role: '写入 Window KV Cache' },
    226: { phase: 'front', nodes: [`${LAYER_PREFIX}/attn/query`, `${LAYER_PREFIX}/attn/query/down`], label: 'QR', role: 'Query 低秩投影与旋转准备' },
    17:  { phase: 'front', nodes: [`${LAYER_PREFIX}/attn/query`, `${LAYER_PREFIX}/attn/query/up`], label: 'Window Q', role: '窗口注意力 Query 生成' },
    216: { phase: 'front', nodes: [`${LAYER_PREFIX}/attn/query`, `${LAYER_PREFIX}/attn/query/up`], label: 'Query Gather', role: 'Query 重排汇集' },
    221: { phase: 'front', nodes: [`${LAYER_PREFIX}/attn/window`, `${LAYER_PREFIX}/attn/window/values`], label: 'Window Replicas', role: '窗口 KV 副本整理' },
    134: { phase: 'swa', nodes: [`${LAYER_PREFIX}/attn/sparse`], label: 'SWA', role: '滑窗共享 KV 注意力计算' },
    26:  { phase: 'wo_input', nodes: [`${LAYER_PREFIX}/attn/output`, `${LAYER_PREFIX}/attn/output/inverse`, `${LAYER_PREFIX}/attn/output/group`], label: 'WO Input', role: '注意力输出前处理' },
    101: { phase: 'wo_projection', nodes: [`${LAYER_PREFIX}/attn/output`, `${LAYER_PREFIX}/attn/output/row`, `${LAYER_PREFIX}/attention/post`], label: 'WO Projection', role: '输出投影与残差合并' },
    234: { phase: 'hc_ffn', nodes: [`${LAYER_PREFIX}/ffn/pre`, `${LAYER_PREFIX}/ffn/mixes`, `${LAYER_PREFIX}/ffn/norm`], label: 'HC FFN', role: 'mHC–FFN 前置混合与归一化' },
    238: { phase: 'gate', nodes: [`${LAYER_PREFIX}/moe/gate`, `${LAYER_PREFIX}/moe/gate/score`, `${LAYER_PREFIX}/moe/gate/bias`, `${LAYER_PREFIX}/moe/gate/top`, `${LAYER_PREFIX}/moe/gate/norm`], label: 'Gate', role: 'MoE 路由打分与 Top-K' },
    244: { phase: 'ffn', nodes: [`${LAYER_PREFIX}/moe/experts`, `${LAYER_PREFIX}/moe/shared`, `${LAYER_PREFIX}/moe/reduce`, `${LAYER_PREFIX}/moe/join`, `${LAYER_PREFIX}/ffn/post`], label: 'FFN', role: 'MoE 路由专家、共享专家与汇聚' },
  };

  // Explicit node/cluster-to-capture rules. Checked from exact ID up through ancestors.
  const NODE_RULES = [
    // mHC-Attention container & pre-ops
    { id: `${LAYER_PREFIX}/attention`, phases: ['front', 'swa', 'wo_input', 'wo_projection'], kernels: null, title: 'mHC–Attention 全阶段', granularity: 'module' },
    { id: `${LAYER_PREFIX}/attention/pre`, phases: ['front'], kernels: [201, 229], title: 'HC Pre · 前置流混合', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attention/mixes`, phases: ['front'], kernels: [229, 1], title: 'HC Mixes / Sinkhorn', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attention/norm`, phases: ['front'], kernels: [201, 14], title: 'RMSNorm（Attention 前置）', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attention/weight`, phases: ['front'], kernels: [201, 14], title: 'Norm Weight（参数读取）', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attention/post`, phases: ['wo_projection'], kernels: [101], title: 'HC Post / Residual Merge', granularity: 'phase' },

    // Attention block
    { id: `${LAYER_PREFIX}/attn`, phases: ['front', 'swa', 'wo_input', 'wo_projection'], kernels: null, title: 'Attention · SWA 模块', granularity: 'module' },
    { id: `${LAYER_PREFIX}/attn/query`, phases: ['front'], kernels: [1, 14, 226, 17, 216], title: 'Query Projection', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/query/down`, phases: ['front'], kernels: [1, 226], title: 'Q LoRA Projection', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/query/norm`, phases: ['front'], kernels: [14], title: 'Q RMSNorm', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/query/up`, phases: ['front'], kernels: [17, 216], title: 'Q Projection / RoPE', granularity: 'kernel' },

    { id: `${LAYER_PREFIX}/attn/window`, phases: ['front'], kernels: [18, 20, 221], title: 'Recent-window KV', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/window/proj`, phases: ['front'], kernels: [18], title: 'Shared KV Projection', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/window/norm`, phases: ['front'], kernels: [18], title: 'KV RMSNorm', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/window/rope`, phases: ['front'], kernels: [18], title: 'KV RoPE / FP8', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/window/cache`, phases: ['front'], kernels: [20], title: 'Window KV Cache', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/window/values`, phases: ['front'], kernels: [20, 221], title: 'Window KV Values', granularity: 'kernel' },

    { id: `${LAYER_PREFIX}/attn/sparse`, phases: ['swa'], kernels: [134], title: 'Sparse Shared-KV Attention (SWA)', granularity: 'exact' },

    { id: `${LAYER_PREFIX}/attn/output`, phases: ['wo_input', 'wo_projection'], kernels: [26, 101], title: 'Grouped Output Projection', granularity: 'exact' },
    { id: `${LAYER_PREFIX}/attn/output/inverse`, phases: ['wo_input'], kernels: [26], title: 'Inverse RoPE (WO Input)', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/output/group`, phases: ['wo_input'], kernels: [26], title: 'Grouped Low-rank Projection', granularity: 'kernel' },
    { id: `${LAYER_PREFIX}/attn/output/row`, phases: ['wo_projection'], kernels: [101], title: 'Output Projection / TP Reduce', granularity: 'kernel' },

    // mHC-FFN & MoE
    { id: `${LAYER_PREFIX}/ffn`, phases: ['hc_ffn', 'gate', 'ffn'], kernels: null, title: 'mHC–FFN 全阶段', granularity: 'module' },
    { id: `${LAYER_PREFIX}/ffn/pre`, phases: ['hc_ffn'], kernels: [234], title: 'HC Pre（FFN 前置）', granularity: 'exact' },
    { id: `${LAYER_PREFIX}/ffn/mixes`, phases: ['hc_ffn'], kernels: [234], title: 'HC Mixes / Sinkhorn（FFN）', granularity: 'exact' },
    { id: `${LAYER_PREFIX}/ffn/norm`, phases: ['hc_ffn'], kernels: [234], title: 'RMSNorm（FFN 前置）', granularity: 'exact' },
    { id: `${LAYER_PREFIX}/ffn/weight`, phases: ['hc_ffn'], kernels: [234], title: 'Norm Weight（FFN）', granularity: 'exact' },
    { id: `${LAYER_PREFIX}/ffn/post`, phases: ['ffn'], kernels: [244], title: 'HC Post / Residual Merge（FFN）', granularity: 'aggregated' },

    { id: `${LAYER_PREFIX}/moe`, phases: ['gate', 'ffn'], kernels: [238, 244], title: 'MoE 模块（Router + Experts）', granularity: 'module' },
    { id: `${LAYER_PREFIX}/moe/gate`, phases: ['gate'], kernels: [238], title: 'Router（专家路由）', granularity: 'exact' },
    { id: `${LAYER_PREFIX}/moe/experts`, phases: ['ffn'], kernels: [244], title: 'Routed Experts（合并于 MoE Experts）', granularity: 'aggregated' },
    { id: `${LAYER_PREFIX}/moe/shared`, phases: ['ffn'], kernels: [244], title: 'Shared Expert（合并于 MoE Experts）', granularity: 'aggregated' },
    { id: `${LAYER_PREFIX}/moe/reduce`, phases: ['ffn'], kernels: [244], title: 'Expert Sum / EP Reduce（合并于 MoE Experts）', granularity: 'aggregated' },
    { id: `${LAYER_PREFIX}/moe/join`, phases: ['ffn'], kernels: [244], title: 'Add Shared Expert（合并于 MoE Experts）', granularity: 'aggregated' },

    // Layer boundary tensors
    { id: `${LAYER_PREFIX}/input`, phases: ['front'], kernels: [201, 229], title: '层输入激活 X', granularity: 'state' },
    { id: `${LAYER_PREFIX}/middle`, phases: ['wo_projection', 'hc_ffn'], kernels: [101, 234], title: '中间残差状态 Y', granularity: 'state' },
    { id: `${LAYER_PREFIX}/output`, phases: ['ffn'], kernels: [244], title: '层输出激活 Z', granularity: 'state' },
  ];

  const NODE_MAP = new Map(NODE_RULES.map(r => [r.id, r]));
  const PHASE_MAP = new Map(PHASES.map(p => [p.id, p]));

  function resolveNodeRule(nodeId) {
    if (!nodeId) return null;
    if (NODE_MAP.has(nodeId)) return NODE_MAP.get(nodeId);
    // Walk up parent path (e.g. v41/layer/0/moe/experts/up -> v41/layer/0/moe/experts)
    let cur = nodeId;
    while (cur.includes('/')) {
      cur = cur.slice(0, cur.lastIndexOf('/'));
      if (NODE_MAP.has(cur)) return NODE_MAP.get(cur);
    }
    return null;
  }

  // Resolve a canonical graph node ID to the currently visible node/cluster in the projected SVG.
  function visibleNodeFor(nodeId, visibleIds) {
    if (visibleIds.has(nodeId)) return nodeId;
    let cur = nodeId;
    while (cur.includes('/')) {
      cur = cur.slice(0, cur.lastIndexOf('/'));
      if (visibleIds.has(cur)) return cur;
    }
    return null;
  }

  function graphNodesForPhase(phaseId, visibleIds) {
    const ph = PHASE_MAP.get(phaseId);
    if (!ph) return [];
    const out = new Set();
    for (const nid of ph.graphNodes) {
      const v = visibleNodeFor(nid, visibleIds);
      if (v) out.add(v);
    }
    return [...out];
  }

  function graphNodesForKernel(kernelId, visibleIds) {
    const info = KERNEL_TO_NODES[kernelId];
    if (!info) return [];
    const out = new Set();
    for (const nid of info.nodes) {
      const v = visibleNodeFor(nid, visibleIds);
      if (v) out.add(v);
    }
    return [...out];
  }

  function buildStats(capture) {
    const layer = capture.layer;
    const events = layer.events;
    const names = layer.names;
    const totalNs = layer.ns;

    const phaseStats = PHASES.map(meta => ({
      ...meta,
      start: Infinity,
      end: 0,
      span: 0,
      count: 0,
      devices: new Set(),
      cores: new Set(),
      tasks: new Set(),
      kernelMap: new Map(),
    }));

    const kernelStats = new Map();
    const slots = Array.from({ length: 480 }, () => []);

    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      const [t, len, lane, di, task, block, kid, group] = e;
      slots[lane].push(e);

      const ps = phaseStats[group];
      if (ps) {
        if (t < ps.start) ps.start = t;
        if (t + len > ps.end) ps.end = t + len;
        ps.count++;
        ps.devices.add(Math.floor(lane / 120));
        ps.cores.add(Math.floor((lane % 120) / 4));
        ps.tasks.add(`${di}-${task}`);

        let ks = ps.kernelMap.get(kid);
        if (!ks) {
          const km = KERNEL_TO_NODES[kid];
          const kname = kid === 134 ? 'SWA' : (capture.kernels[String(kid)] || `K${kid}`);
          ks = {
            id: kid,
            name: kname,
            role: km ? km.role : '',
            phase: names[group],
            phaseIndex: group,
            start: Infinity,
            end: 0,
            span: 0,
            count: 0,
            tasks: new Set(),
            cores: new Set(),
          };
          ps.kernelMap.set(kid, ks);
        }
        if (t < ks.start) ks.start = t;
        if (t + len > ks.end) ks.end = t + len;
        ks.count++;
        ks.tasks.add(`${di}-${task}`);
        ks.cores.add(Math.floor((lane % 120) / 4));
      }
    }

    for (const ps of phaseStats) {
      ps.span = ps.end > ps.start ? ps.end - ps.start : 0;
      ps.share = totalNs ? ps.span / totalNs : 0;
      ps.kernelList = [...ps.kernelMap.values()]
        .map(k => {
          k.span = k.end > k.start ? k.end - k.start : 0;
          k.share = totalNs ? k.span / totalNs : 0;
          k.taskCount = k.tasks.size;
          k.coreCount = k.cores.size;
          k.blockCount = Math.round(k.count / 4);
          kernelStats.set(k.id, k);
          return k;
        })
        .sort((a, b) => a.start - b.start);
    }

    const longestGap = layer.gaps.reduce(
      (best, g) => (g[1] - g[0] > best[1] - best[0] ? g : best),
      [0, 0]
    );

    return {
      layer,
      totalNs,
      slots,
      phaseStats,
      phaseById: new Map(phaseStats.map(p => [p.id, p])),
      kernelStats,
      longestGap,
    };
  }

  global.DSV41Mapping = {
    LAYER_PREFIX,
    PHASES,
    PHASE_MAP,
    KERNEL_TO_NODES,
    resolveNodeRule,
    visibleNodeFor,
    graphNodesForPhase,
    graphNodesForKernel,
    buildStats,
  };
})(window);
