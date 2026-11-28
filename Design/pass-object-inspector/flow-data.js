/* Pass Object Inspector · Vertical Compute DAG (lab-tour-demo-v3 visual grammar) -> 4-Stage Buffer Evolution
 * Col 0: Vertical Compute DAG (Capsule Ops with Icon Badges + Matrix-Grid Tensor/State/Mid Cards + Dashed Stage Frames)
 * Col 1: Mapped Tensor / Tile Objects (AIC & AIV)
 * Col 2: Raw Allocation (P32 Pipeline ×2 + P35 InitMemRef)
 * Col 3: Reuse Coalescing (P37 SemanticAlias + P38 MemoryReuse)
 * Col 4: Physical Buffers (P40 AllocateMemoryAddr)
 */
(function registerFlowCanvasScenes(global) {
  'use strict';

  const OP_ICON_PATHS = {
    rope: 'M5 8a8 8 0 0 1 14 0M19 4v4h-4M19 16a8 8 0 0 1-14 0M5 20v-4h4',
    embedding: 'M4 4h9v16H4zM4 9h9M4 15h9M16 12h5M19 10l2 2-2 2',
    matmul: 'M3 4h4M3 4v16h4M21 4h-4M21 4v16h-4M8 7h3v3H8zM14 7h3v3h-3zM8 14h3v3H8zM14 14h3v3h-3z',
    softmax: 'M5 20v-5M12 20V5M19 20v-9M3 3h18',
    attention: 'M4 5h5v5H4zM15 5h5v5h-5zM9 16h6v5H9zM6 10l6 6M18 10l-6 6',
    add: 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0 M7 12h10 M12 7v10',
    compress: 'M4 4l7 7M4 20l7-7M20 4l-7 7M20 20l-7-7M4 8V4h4M16 4h4v4M4 16v4h4M16 20h4v-4',
    norm: 'M4 6h16M7 12h10M9 18h6'
  };

  const PA_STAGES = [
    { step: 0, passIdx: 0, short: '1. 前端计算图', note: '算子产出逻辑 Tensor，片上缓冲尚未分配' },
    { step: 1, passIdx: 25, short: '2. 拆核与空间', note: '拆分为 AIC / AIV，推导目标存储池并插入搬运' },
    { step: 2, passIdx: 32, short: '3. 双缓冲裂变 (P32)', note: '流水线关键 Tile 裂变为 S0 (Ping) / S1 (Pong) 两份独立副本' },
    { step: 3, passIdx: 35, short: '4. 初始分配 (179 MemRef)', note: '双缓冲展开后逐变量占槽，UB (270%) 与 L0B (750%) 溢出' },
    { step: 4, passIdx: 38, short: '5. 复用收敛 (→36 MemRef)', note: 'Ping/Pong 保持隔离，其余按生命周期收敛为 36 MemRef，消除全部溢出' },
    { step: 5, passIdx: 40, short: '6. 物理定址', note: '36 个 MemRef 锁定片上字节偏移，移交后端代码生成' }
  ];

  const PA_SCENE = {
    worldW: 3360,
    worldH: 790,
    stages: PA_STAGES,
    zones: [
      { x: 24, y: 18, kicker: 'OBJECT ① · COMPUTE GRAPH', title: '纵向计算图' },
      { x: 370, y: 18, kicker: 'OBJECT ① · TENSOR / TILE', title: '映射的 Tensor / Tile' },
      { x: 808, y: 18, kicker: 'PIPELINE · P32', title: '双缓冲裂变 (Ping / Pong)' },
      { x: 1146, y: 18, kicker: 'OBJECT ② · MEMORY PLANNING', title: '内存分配与复用 (179 → 36 MemRef)' },
      { x: 1830, y: 18, kicker: 'OBJECT ③ · ON-CHIP SRAM', title: '片上物理缓冲池 (P40)' },
      { x: 2504, y: 18, kicker: 'RUNTIME · MEMORY LIFETIME', title: '硬件 Buffer 内存生命周期 (时间 × 空间)' }
    ],
    pipeBox: {
      x: 808, y: 58, w: 282, baseH: 708,
      title: '1 → 2 流水克隆 · 乒乓隔离'
    },
    memPlanBox: {
      x: 1146, y: 58, w: 632, baseH: 708,
      dividerX: 1452,
      leftTitle: 'P35 初始分配 · 179 MemRef',
      rightTitle: 'P37 / P38 复用收敛 · 36 MemRef'
    },
    // Dashed stage frames inside the vertical Compute Graph (graph.html k-stage)
    dagStages: [
      { id: 'ds.prep', title: 'Phase 0 · 预处理', x: 20, y: 118, w: 274, h: 132 },
      { id: 'ds.attn', title: 'Phase 1 · Paged Attention 主循环', x: 20, y: 266, w: 274, h: 432 }
    ],
    // Col 0: lab-tour-demo-v3 graph.html visual grammar (op capsule + tensor/state/mid matrix cards)
    dagNodes: [
      { id: 'd.in', x: 38, y: 58, w: 238, h: 44, nodeType: 'state', title: 'q/k/v_proj · KV Cache', sub: 'State / Cache 输入', objId: 'val.transfer_ws', objIds: [] },
      { id: 'd.rope', x: 38, y: 146, w: 238, h: 46, nodeType: 'op', icon: 'rope', core: 'AIV', title: 'RMSNorm + RoPE', sub: 'muls · row_sum · rope', objId: 'val.k_raw', objIds: ['val.k_raw'] },
      { id: 'd.qkv_mid', x: 52, y: 206, w: 210, h: 32, nodeType: 'mid', title: 'q2d · key_cache 更新', sub: '', objId: 'val.k_raw', objIds: ['val.k_raw', 'val.q_tile'] },

      { id: 'd.qk_ld', x: 38, y: 294, w: 238, h: 46, nodeType: 'op', icon: 'embedding', core: 'AIC', title: 'Q / K 分页加载', sub: 'load(q2d, K) · transpose', objId: 'val.qk_k_page', objIds: ['val.q_tile', 'val.qk_k_page'] },
      { id: 'd.qk_mm', x: 38, y: 362, w: 238, h: 46, nodeType: 'op', icon: 'matmul', core: 'AIC', title: 'QK 矩阵乘', sub: 'tile.matmul → score', objId: 'val.qk_score_page', objIds: ['val.qk_score_page'] },
      { id: 'd.score_mid', x: 52, y: 422, w: 210, h: 32, nodeType: 'mid', title: 'score_transfer (FFTS 0)', sub: '', objId: 'val.transfer_ws', objIds: ['val.qk_score_page', 'val.score_aiv', 'val.transfer_ws'] },
      { id: 'd.smx', x: 38, y: 468, w: 238, h: 46, nodeType: 'op', icon: 'softmax', core: 'AIV', title: '在线 Softmax', sub: 'fillpad · row_max · exp', objId: 'val.score_aiv', objIds: ['val.score_aiv'] },
      { id: 'd.pv', x: 38, y: 540, w: 238, h: 46, nodeType: 'op', icon: 'attention', core: 'AIC', title: 'PV 预取与累加', sub: 'load(V×4) · matmul_acc', objId: 'val.transfer_ws', objIds: ['val.transfer_ws', 'val.qk_score_page'] },
      { id: 'd.out', x: 38, y: 616, w: 238, h: 46, nodeType: 'op', icon: 'add', core: 'AIV', title: '输出缩放与累加', sub: 'o_iter × rescale + pv', objId: 'val.o_acc', objIds: ['val.o_acc'] },

      { id: 'd.end', x: 38, y: 716, w: 238, h: 44, nodeType: 'tensor', title: 'out2d [80, 128] BF16', sub: 'DDR 输出张量', objId: 'val.o_acc', objIds: ['val.o_acc'] }
    ],
    dagEdges: [
      { from: 'd.in', to: 'd.rope', label: '' },
      { from: 'd.rope', to: 'd.qkv_mid', label: '' },
      { from: 'd.qkv_mid', to: 'd.qk_ld', label: 'syncall' },
      { from: 'd.qk_ld', to: 'd.qk_mm', label: '' },
      { from: 'd.qk_mm', to: 'd.score_mid', label: '' },
      { from: 'd.score_mid', to: 'd.smx', label: '' },
      { from: 'd.smx', to: 'd.pv', label: 'FFTS 1' },
      { from: 'd.pv', to: 'd.out', label: 'FFTS 2' },
      { from: 'd.out', to: 'd.end', label: '' }
    ],
    dagToValueLinks: [
      { from: 'd.rope', to: 'c.rope', objId: 'val.k_raw', space: 'Vec' },
      { from: 'd.rope', to: 'c.pad', objId: 'val.k_raw', space: 'Vec' },
      { from: 'd.qk_ld', to: 'c.q', objId: 'val.q_tile', space: 'Mat' },
      { from: 'd.qk_ld', to: 'c.k', objId: 'val.qk_k_page', space: 'Right' },
      { from: 'd.qk_mm', to: 'c.mma', objId: 'val.qk_score_page', space: 'Acc' },
      { from: 'd.smx', to: 'c.smx', objId: 'val.score_aiv', space: 'Vec' },
      { from: 'd.pv', to: 'c.pv', objId: 'val.transfer_ws', space: 'Mat' },
      { from: 'd.pv', to: 'c.mma', objId: 'val.qk_score_page', space: 'Acc' },
      { from: 'd.out', to: 'c.out', objId: 'val.o_acc', space: 'Vec' }
    ],
    kernels: [
      { id: 'k.aic', title: 'AIC · 矩阵核 (Cube)', x: 370, y: 58, w: 392, h: 334 },
      { id: 'k.aiv', title: 'AIV · 向量核 (Vector)', x: 370, y: 412, w: 392, h: 354 }
    ],
    computeNodes: [
      { id: 'c.q', objId: 'val.q_tile', x: 384, y: 96, w: 364, h: 62, opChain: 'load(q2d) → move(Left)', valName: 'q_tile', shape: '[16,128] BF16', space: 'Mat', splitAtStep2: true },
      { id: 'c.k', objId: 'val.qk_k_page', x: 384, y: 170, w: 364, h: 62, opChain: 'load(K) → transpose → move(R)', valName: 'qk_k_page', shape: '[128,128] BF16', space: 'Right', splitAtStep2: true },
      { id: 'c.pv', objId: 'val.transfer_ws', x: 384, y: 244, w: 364, h: 62, opChain: 'load(V×4)', valName: 'v_page', shape: '[128,128] BF16 · Pinned', space: 'Mat', splitAtStep2: false },
      { id: 'c.mma', objId: 'val.qk_score_page', x: 384, y: 318, w: 364, h: 60, opChain: 'matmul(QK) + matmul_acc(PV)', valName: 'qk_score', shape: '[16,128] FP32', space: 'Acc', splitAtStep2: false },

      { id: 'c.smx', objId: 'val.score_aiv', x: 384, y: 452, w: 364, h: 66, opChain: 'load(score) → fillpad → softmax', valName: 'score_aiv', shape: '[8,512] FP32', space: 'Vec', splitAtStep2: false },
      { id: 'c.rope', objId: 'val.k_raw', x: 384, y: 534, w: 364, h: 66, opChain: 'muls → row_sum → rope → cast', valName: 'k_raw', shape: '[8,128] FP32', space: 'Vec', splitAtStep2: true },
      { id: 'c.out', objId: 'val.o_acc', x: 384, y: 616, w: 364, h: 66, opChain: 'init(o) → mul_add(pv)', valName: 'o_iter', shape: '[8,128] FP32 · 携带', space: 'Vec', splitAtStep2: false },
      { id: 'c.pad', objId: 'val.k_raw', x: 384, y: 698, w: 364, h: 52, opChain: 'load(cos/sin) + full(pad)', valName: 'cos_tile', shape: '[8,128] BF16 · 常驻', space: 'Vec', splitAtStep2: false }
    ],
    pipeNodes: [
      { id: 'p.q0', objId: 'val.q_tile', x: 824, y: 96, w: 250, h: 30, kind: 'ping', title: 'q_tile (S0)', tag: 'Ping', twinGroup: 'q' },
      { id: 'p.q1', objId: 'val.q_tile', x: 824, y: 130, w: 250, h: 30, kind: 'pong', title: 'q_tile_1 (S1)', tag: 'Pong', twinGroup: 'q' },

      { id: 'p.k0', objId: 'val.qk_k_page', x: 824, y: 170, w: 250, h: 30, kind: 'ping', title: 'qk_k_page (S0)', tag: 'Ping', twinGroup: 'k' },
      { id: 'p.k1', objId: 'val.qk_k_page', x: 824, y: 204, w: 250, h: 30, kind: 'pong', title: 'qk_k_page_1 (S1)', tag: 'Pong', twinGroup: 'k' },

      { id: 'p.pv', objId: 'val.transfer_ws', x: 824, y: 256, w: 250, h: 38, kind: 'pass', title: 'v_page', tag: '1× 透传' },
      { id: 'p.mma', objId: 'val.qk_score_page', x: 824, y: 328, w: 250, h: 38, kind: 'pass', title: 'qk_score', tag: '1× 透传' },

      { id: 'p.smx', objId: 'val.score_aiv', x: 824, y: 464, w: 250, h: 38, kind: 'pass', title: 'score_aiv', tag: '1× 透传' },

      { id: 'p.r0', objId: 'val.k_raw', x: 824, y: 526, w: 250, h: 32, kind: 'ping', title: 'k_raw (S0)', tag: 'Ping', twinGroup: 'r' },
      { id: 'p.r1', objId: 'val.k_raw', x: 824, y: 562, w: 250, h: 32, kind: 'pong', title: 'k_raw_1 (S1)', tag: 'Pong', twinGroup: 'r' },

      { id: 'p.out', objId: 'val.o_acc', x: 824, y: 628, w: 250, h: 38, kind: 'pass', title: 'o_iter', tag: '1× 携带' },
      { id: 'p.pad', objId: 'val.k_raw', x: 824, y: 704, w: 250, h: 38, kind: 'pass', title: 'cos_tile', tag: '1× 常驻' }
    ],
    rawNodes: [
      { id: 'r.mat19', objId: 'val.q_tile', x: 1166, y: 98, w: 250, h: 42, space: 'Mat', title: 'q_tile', meta: '1 MemRef · 4K · Mat', overflow: false },
      { id: 'r.mat20', objId: 'val.qk_k_page', x: 1166, y: 148, w: 250, h: 42, space: 'Mat', title: 'qk_k_page', meta: '5 MemRef · 160K · Mat', overflow: false },
      { id: 'r.matpv', objId: 'val.transfer_ws', x: 1166, y: 198, w: 250, h: 42, space: 'Mat', title: 'v_page', meta: '2 MemRef · 136K · Mat', overflow: false },
      { id: 'r.left', objId: 'val.q_tile', x: 1166, y: 248, w: 250, h: 42, space: 'Left', title: 'q_tile_Left', meta: '13 MemRef · 52K · Left', overflow: false },
      { id: 'r.right', objId: 'val.qk_k_page', x: 1166, y: 298, w: 250, h: 42, space: 'Right', title: 'qk_k_Right', meta: '15 MemRef · 480K 超限!', overflow: true },
      { id: 'r.acc', objId: 'val.qk_score_page', x: 1166, y: 348, w: 250, h: 42, space: 'Acc', title: 'qk_score', meta: '9 MemRef · 72K · Acc', overflow: false },

      { id: 'r.v_smx', objId: 'val.score_aiv', x: 1166, y: 452, w: 250, h: 52, space: 'Vec', title: 'score_aiv', meta: '10 MemRef · 140K · Vec', overflow: true },
      { id: 'r.v_rope', objId: 'val.k_raw', x: 1166, y: 516, w: 250, h: 52, space: 'Vec', title: 'k_raw', meta: '78 MemRef · 296K 超限!', overflow: true },
      { id: 'r.v_carry', objId: 'val.o_acc', x: 1166, y: 580, w: 250, h: 52, space: 'Vec', title: 'o_iter', meta: '2 MemRef · 16K · Vec', overflow: false },
      { id: 'r.v_red', objId: 'val.score_aiv', x: 1166, y: 644, w: 250, h: 52, space: 'Vec', title: 'row_max', meta: '36 MemRef · 48K · Vec', overflow: false },
      { id: 'r.v_pad', objId: 'val.k_raw', x: 1166, y: 708, w: 250, h: 46, space: 'Vec', title: 'cos_tile', meta: '8 MemRef · 18K · Vec', overflow: false }
    ],
    mergeNodes: [
      { id: 'm.mat19', objId: 'val.q_tile', x: 1488, y: 98, w: 270, h: 42, space: 'Mat', title: 'q_tile', rule: '→ mat_19 (4K) · 1→1 常驻' },
      { id: 'm.mat20', objId: 'val.qk_k_page', x: 1488, y: 148, w: 270, h: 42, space: 'Mat', title: 'qk_k_page', rule: '→ mat_20/21 (2×32K) · 5→2' },
      { id: 'm.matpv', objId: 'val.transfer_ws', x: 1488, y: 198, w: 270, h: 42, space: 'Mat', title: 'v_page', rule: '→ pv_v_l1 (136K) · Pinned' },
      { id: 'm.left', objId: 'val.q_tile', x: 1488, y: 248, w: 270, h: 42, space: 'Left', title: 'q_tile_Left', rule: '→ left_22/25 (2×4K) · 13→2' },
      { id: 'm.right', objId: 'val.qk_k_page', x: 1488, y: 298, w: 270, h: 42, space: 'Right', title: 'qk_k_Right', rule: '→ right_23/26 (2×32K) · 15→2' },
      { id: 'm.acc', objId: 'val.qk_score_page', x: 1488, y: 348, w: 270, h: 42, space: 'Acc', title: 'qk_score', rule: '→ acc_24 (8K) · 9→1 全共享' },

      { id: 'm.v132', objId: 'val.score_aiv', x: 1488, y: 452, w: 270, h: 52, space: 'Vec', title: 'score_aiv', rule: '→ vec_132 (16K) · 18→1 串行' },
      { id: 'm.v133', objId: 'val.k_raw', x: 1488, y: 516, w: 270, h: 52, space: 'Vec', title: 'k_raw (stage 0)', rule: '→ vec_133 (16K) · 36→1 复用' },
      { id: 'm.v149', objId: 'val.score_aiv', x: 1488, y: 580, w: 270, h: 52, space: 'Vec', title: 'k_raw (stage 1)', rule: '→ vec_149 (16K) · 30→1 复用' },
      { id: 'm.v119', objId: 'val.o_acc', x: 1488, y: 644, w: 270, h: 52, space: 'Vec', title: 'o_iter', rule: '→ vec_119 (4K) · 2→1 同址' },
      { id: 'm.vrest', objId: 'val.k_raw', x: 1488, y: 708, w: 270, h: 46, space: 'Vec', title: 'cos_tile', rule: '→ vec_105..88 (42K) · 常驻' }
    ],
    buffers: [
      {
        id: 'b.Mat', objId: 'buf.mat', name: 'Mat · L1', space: 'Mat',
        x: 1830, y: 58, w: 606, h: 108,
        budgetKiB: 512, rawKiB: 304, finalKiB: 204,
        rawSummary: '304 / 512 KiB', finalSummary: '204 / 512 KiB (40%)',
        slots: [
          { id: 's.mat19', objId: 'val.q_tile', wPct: 0.19, name: 'mat_19', addr: '@0K', items: ['q_tile'] },
          { id: 's.mat20', objId: 'val.qk_k_page', wPct: 0.23, name: 'mat_20', addr: '@4K', items: ['qk_k(0:0)', 'tail'] },
          { id: 's.mat21', objId: 'val.qk_k_page', wPct: 0.23, name: 'mat_21', addr: '@36K', items: ['qk_k(0:1)', 'tail'] },
          { id: 's.matpv', objId: 'val.transfer_ws', wPct: 0.35, name: 'pv_p + pv_v', addr: '@68..204K', items: ['prob0..3', 'v0..v3'] }
        ]
      },
      {
        id: 'b.Right', objId: 'buf.l0', name: 'Right · L0B', space: 'Right',
        x: 1830, y: 178, w: 606, h: 98,
        budgetKiB: 64, rawKiB: 480, finalKiB: 64,
        rawSummary: '480 / 64 KiB (溢出 7.5×!)', finalSummary: '64 / 64 KiB (100% 满载)',
        slots: [
          { id: 's.r23', objId: 'val.qk_k_page', wPct: 0.5, name: 'right_23 (Ping)', addr: '@0K · 32K', items: ['qk_R(0:0)', 'v0/v2_R'] },
          { id: 's.r26', objId: 'val.qk_k_page', wPct: 0.5, name: 'right_26 (Pong)', addr: '@32K · 32K', items: ['qk_R(0:1)', 'v1/v3_R'] }
        ]
      },
      {
        id: 'b.Left', objId: 'buf.l0', name: 'Left · L0A', space: 'Left',
        x: 1830, y: 288, w: 295, h: 104,
        budgetKiB: 64, rawKiB: 52, finalKiB: 8,
        rawSummary: '52 / 64 KiB', finalSummary: '8 / 64 KiB (13%)',
        slots: [
          { id: 's.l22', objId: 'val.q_tile', wPct: 0.5, name: 'left_22', addr: '@0K', items: ['q_L(0:0)'] },
          { id: 's.l25', objId: 'val.q_tile', wPct: 0.5, name: 'left_25', addr: '@4K', items: ['q_L(0:1)'] }
        ]
      },
      {
        id: 'b.Acc', objId: 'buf.l0', name: 'Acc · L0C', space: 'Acc',
        x: 2141, y: 288, w: 295, h: 104,
        budgetKiB: 128, rawKiB: 72, finalKiB: 8,
        rawSummary: '72 / 128 KiB', finalSummary: '8 / 128 KiB (6%)',
        slots: [
          { id: 's.acc24', objId: 'val.qk_score_page', wPct: 1.0, name: 'acc_24 (9→1)', addr: '@0K · 8K', items: ['qk_score×5', 'pv0..3'] }
        ]
      },
      {
        id: 'b.Vec', objId: 'buf.vec', name: 'Vec · UB 统一缓冲', space: 'Vec',
        x: 1830, y: 412, w: 606, h: 354,
        budgetKiB: 192, rawKiB: 518.6, finalKiB: 94.1,
        rawSummary: '518.6 / 192 KiB (溢出 2.7×!)', finalSummary: '94.1 / 192 KiB (49%)',
        vertical: true,
        slots: [
          { id: 's.v132', objId: 'val.score_aiv', name: 'vec_132', addr: '@28K · 16K', items: ['score_aiv', 'valid', 'prob_aiv', 'ctx'] },
          { id: 's.v133', objId: 'val.k_raw', name: 'vec_133', addr: '@44K · 16K', items: ['k/q_raw(0:0)', 'score_scaled', 'prob_bf16'] },
          { id: 's.v149', objId: 'val.score_aiv', name: 'vec_149', addr: '@60K · 16K', items: ['k/q_raw(0:1)', 'score_filled', 'pv_aiv'] },
          { id: 's.v119', objId: 'val.o_acc', name: 'vec_119', addr: '@24K · 4K', items: ['o_init ≡ o_iter ≡ o_1'] },
          { id: 's.vrest', objId: 'val.k_raw', name: 'vec_105..88', addr: '@0..24K & @76..94K', items: ['tmp/zrow', 'pad + cos/sin'] }
        ]
      }
    ],
    links: [
      { from: 'c.q', to: 'p.q0', objId: 'val.q_tile', space: 'Mat', minStep: 2 },
      { from: 'c.q', to: 'p.q1', objId: 'val.q_tile', space: 'Left', minStep: 2 },
      { from: 'c.k', to: 'p.k0', objId: 'val.qk_k_page', space: 'Mat', minStep: 2 },
      { from: 'c.k', to: 'p.k1', objId: 'val.qk_k_page', space: 'Right', minStep: 2 },
      { from: 'c.pv', to: 'p.pv', objId: 'val.transfer_ws', space: 'Mat', minStep: 2 },
      { from: 'c.mma', to: 'p.mma', objId: 'val.qk_score_page', space: 'Acc', minStep: 2 },
      { from: 'c.smx', to: 'p.smx', objId: 'val.score_aiv', space: 'Vec', minStep: 2 },
      { from: 'c.rope', to: 'p.r0', objId: 'val.k_raw', space: 'Vec', minStep: 2 },
      { from: 'c.rope', to: 'p.r1', objId: 'val.k_raw', space: 'Vec', minStep: 2 },
      { from: 'c.out', to: 'p.out', objId: 'val.o_acc', space: 'Vec', minStep: 2 },
      { from: 'c.pad', to: 'p.pad', objId: 'val.k_raw', space: 'Vec', minStep: 2 },

      { from: 'p.q0', to: 'r.mat19', objId: 'val.q_tile', space: 'Mat', minStep: 3 },
      { from: 'p.q1', to: 'r.left', objId: 'val.q_tile', space: 'Left', minStep: 3 },
      { from: 'p.k0', to: 'r.mat20', objId: 'val.qk_k_page', space: 'Mat', minStep: 3 },
      { from: 'p.k1', to: 'r.right', objId: 'val.qk_k_page', space: 'Right', minStep: 3 },
      { from: 'p.pv', to: 'r.matpv', objId: 'val.transfer_ws', space: 'Mat', minStep: 3 },
      { from: 'p.mma', to: 'r.acc', objId: 'val.qk_score_page', space: 'Acc', minStep: 3 },
      { from: 'p.smx', to: 'r.v_smx', objId: 'val.score_aiv', space: 'Vec', minStep: 3 },
      { from: 'p.smx', to: 'r.v_red', objId: 'val.score_aiv', space: 'Vec', minStep: 3 },
      { from: 'p.r0', to: 'r.v_rope', objId: 'val.k_raw', space: 'Vec', minStep: 3 },
      { from: 'p.r1', to: 'r.v_rope', objId: 'val.k_raw', space: 'Vec', minStep: 3 },
      { from: 'p.out', to: 'r.v_carry', objId: 'val.o_acc', space: 'Vec', minStep: 3 },
      { from: 'p.pad', to: 'r.v_pad', objId: 'val.k_raw', space: 'Vec', minStep: 3 },

      { from: 'r.mat19', to: 'm.mat19', objId: 'val.q_tile', space: 'Mat', minStep: 4 },
      { from: 'r.mat20', to: 'm.mat20', objId: 'val.qk_k_page', space: 'Mat', minStep: 4 },
      { from: 'r.matpv', to: 'm.matpv', objId: 'val.transfer_ws', space: 'Mat', minStep: 4 },
      { from: 'r.left', to: 'm.left', objId: 'val.q_tile', space: 'Left', minStep: 4 },
      { from: 'r.right', to: 'm.right', objId: 'val.qk_k_page', space: 'Right', minStep: 4 },
      { from: 'r.acc', to: 'm.acc', objId: 'val.qk_score_page', space: 'Acc', minStep: 4 },
      { from: 'r.v_smx', to: 'm.v132', objId: 'val.score_aiv', space: 'Vec', minStep: 4 },
      { from: 'r.v_smx', to: 'm.v133', objId: 'val.score_aiv', space: 'Vec', minStep: 4 },
      { from: 'r.v_rope', to: 'm.v133', objId: 'val.k_raw', space: 'Vec', minStep: 4 },
      { from: 'r.v_rope', to: 'm.v149', objId: 'val.k_raw', space: 'Vec', minStep: 4 },
      { from: 'r.v_carry', to: 'm.v119', objId: 'val.o_acc', space: 'Vec', minStep: 4 },
      { from: 'r.v_red', to: 'm.vrest', objId: 'val.score_aiv', space: 'Vec', minStep: 4 },
      { from: 'r.v_pad', to: 'm.vrest', objId: 'val.k_raw', space: 'Vec', minStep: 4 },

      { from: 'm.mat19', to: 's.mat19', objId: 'val.q_tile', space: 'Mat', minStep: 5 },
      { from: 'm.mat20', to: 's.mat20', objId: 'val.qk_k_page', space: 'Mat', minStep: 5 },
      { from: 'm.matpv', to: 's.matpv', objId: 'val.transfer_ws', space: 'Mat', minStep: 5 },
      { from: 'm.left', to: 's.l22', objId: 'val.q_tile', space: 'Left', minStep: 5 },
      { from: 'm.right', to: 's.r23', objId: 'val.qk_k_page', space: 'Right', minStep: 5 },
      { from: 'm.acc', to: 's.acc24', objId: 'val.qk_score_page', space: 'Acc', minStep: 5 },
      { from: 'm.v132', to: 's.v132', objId: 'val.score_aiv', space: 'Vec', minStep: 5 },
      { from: 'm.v133', to: 's.v133', objId: 'val.k_raw', space: 'Vec', minStep: 5 },
      { from: 'm.v149', to: 's.v149', objId: 'val.score_aiv', space: 'Vec', minStep: 5 },
      { from: 'm.v119', to: 's.v119', objId: 'val.o_acc', space: 'Vec', minStep: 5 },
      { from: 'm.vrest', to: 's.vrest', objId: 'val.k_raw', space: 'Vec', minStep: 5 }
    ],
    tokens: [
      { id: 't.q', label: 'q_tile', objId: 'val.q_tile', space: 'Mat', minStep: 0, stops: ['c.q', 'c.q', 'p.q0', 'r.mat19', 'm.mat19', 's.mat19'] },
      { id: 't.ql', label: 'q_Left(S1)', objId: 'val.q_tile', space: 'Left', minStep: 2, stops: ['c.q', 'c.q', 'p.q1', 'r.left', 'm.left', 's.l22'] },
      { id: 't.k0', label: 'qk_k(S0)', objId: 'val.qk_k_page', space: 'Mat', minStep: 0, stops: ['c.k', 'c.k', 'p.k0', 'r.mat20', 'm.mat20', 's.mat20'] },
      { id: 't.k1', label: 'qk_k(S1)', objId: 'val.qk_k_page', space: 'Mat', minStep: 2, stops: ['c.k', 'c.k', 'p.k1', 'r.mat20', 'm.mat20', 's.mat21'] },
      { id: 't.kr', label: 'qk_Right', objId: 'val.qk_k_page', space: 'Right', minStep: 2, stops: ['c.k', 'c.k', 'p.k1', 'r.right', 'm.right', 's.r23'] },
      { id: 't.sc', label: 'qk_score', objId: 'val.qk_score_page', space: 'Acc', minStep: 0, stops: ['c.mma', 'c.mma', 'p.mma', 'r.acc', 'm.acc', 's.acc24'] },
      { id: 't.sm', label: 'score_aiv', objId: 'val.score_aiv', space: 'Vec', minStep: 0, stops: ['c.smx', 'c.smx', 'p.smx', 'r.v_smx', 'm.v132', 's.v132'] },
      { id: 't.r0', label: 'k_raw(S0)', objId: 'val.k_raw', space: 'Vec', minStep: 0, stops: ['c.rope', 'c.rope', 'p.r0', 'r.v_rope', 'm.v133', 's.v133'] },
      { id: 't.r1', label: 'k_raw(S1)', objId: 'val.k_raw', space: 'Vec', minStep: 2, stops: ['c.rope', 'c.rope', 'p.r1', 'r.v_rope', 'm.v149', 's.v149'] },
      { id: 't.oi', label: 'o_iter', objId: 'val.o_acc', space: 'Vec', minStep: 0, stops: ['c.out', 'c.out', 'p.out', 'r.v_carry', 'm.v119', 's.v119'] }
    ],
    lifetime: {
      x: 2504, y: 58, w: 830, h: 708,
      labelW: 150,
      ticks: ['T0 预处理', 'T1 Iter0 QK', 'T2 Softmax', 'T3 PV / 预取', 'T4 Iter1 QK', 'T5 Iter1 写回'],
      lanes: [
        { id: 'lt.mat19', space: 'Mat', group: 'Mat · L1', slot: 'mat_19', addr: '@0K', fromBuf: 'b.Mat', bars: [
          { label: 'q_tile (常驻)', objId: 'val.q_tile', start: 0.08, end: 0.96, note: '全周期常驻 L1，零重复加载' }
        ]},
        { id: 'lt.mat20', space: 'Mat', group: 'Mat · L1', slot: 'mat_20 (Ping)', addr: '@4K', fromBuf: 'b.Mat', bars: [
          { label: 'qk_k(S0)', objId: 'val.qk_k_page', start: 0.14, end: 0.44, note: 'Iter0 Ping 预取与消费' },
          { label: 'qk_k(S0·next)', objId: 'val.qk_k_page', start: 0.56, end: 0.86, note: '下一轮 Ping 复用同一偏移' }
        ]},
        { id: 'lt.mat21', space: 'Mat', group: 'Mat · L1', slot: 'mat_21 (Pong)', addr: '@36K', fromBuf: 'b.Mat', bars: [
          { label: 'qk_k(S1)', objId: 'val.qk_k_page', start: 0.34, end: 0.68, note: '与 S0 时间重叠，必须乒乓隔离' },
          { label: 'tail', objId: 'val.qk_k_page', start: 0.74, end: 0.94, note: '尾块复写 mat_21' }
        ]},
        { id: 'lt.matpv', space: 'Mat', group: 'Mat · L1', slot: 'pv_p + pv_v', addr: '@68K', fromBuf: 'b.Mat', bars: [
          { label: 'v0..3 + prob0..3 (Pinned)', objId: 'val.transfer_ws', start: 0.32, end: 0.92, note: 'Pinned 跨步常驻，供 PV 连续累加' }
        ]},
        { id: 'lt.r23', space: 'Right', group: 'Right · L0B', slot: 'right_23 (Ping)', addr: '@0K', fromBuf: 'b.Right', bars: [
          { label: 'qk_R(S0)', objId: 'val.qk_k_page', start: 0.16, end: 0.36, note: 'Iter0 QK 右矩阵' },
          { label: 'v0/v2_R', objId: 'val.transfer_ws', start: 0.44, end: 0.62, note: 'PV 复用 L0B Ping' },
          { label: 'qk_R(S0)', objId: 'val.qk_k_page', start: 0.68, end: 0.86, note: 'Iter1 QK 右矩阵' }
        ]},
        { id: 'lt.r26', space: 'Right', group: 'Right · L0B', slot: 'right_26 (Pong)', addr: '@32K', fromBuf: 'b.Right', bars: [
          { label: 'qk_R(S1)', objId: 'val.qk_k_page', start: 0.28, end: 0.50, note: '与 Ping 交错重叠，隐藏搬运延迟' },
          { label: 'v1/v3_R', objId: 'val.transfer_ws', start: 0.56, end: 0.76, note: 'PV 复用 L0B Pong' }
        ]},
        { id: 'lt.l22', space: 'Left', group: 'Left · L0A', slot: 'left_22 / 25', addr: '@0..4K', fromBuf: 'b.Left', bars: [
          { label: 'q_L(S0)', objId: 'val.q_tile', start: 0.16, end: 0.40, note: 'L0A Ping 槽' },
          { label: 'q_L(S1)', objId: 'val.q_tile', start: 0.36, end: 0.66, note: 'L0A Pong 槽' },
          { label: 'q_L(S0)', objId: 'val.q_tile', start: 0.68, end: 0.90, note: 'Iter1 复用 L0A' }
        ]},
        { id: 'lt.acc24', space: 'Acc', group: 'Acc · L0C', slot: 'acc_24 (9→1)', addr: '@0K', fromBuf: 'b.Acc', bars: [
          { label: 'qk_score', objId: 'val.qk_score_page', start: 0.20, end: 0.36, note: 'Iter0 QK 累加' },
          { label: 'pv0..3', objId: 'val.qk_score_page', start: 0.46, end: 0.62, note: '时间不重叠，安全复用 acc_24' },
          { label: 'qk_score', objId: 'val.qk_score_page', start: 0.66, end: 0.80, note: 'Iter1 QK 复用' },
          { label: 'pv0..3', objId: 'val.qk_score_page', start: 0.82, end: 0.95, note: 'Iter1 PV 复用' }
        ]},
        { id: 'lt.v132', space: 'Vec', group: 'Vec · UB', slot: 'vec_132', addr: '@28K', fromBuf: 'b.Vec', bars: [
          { label: 'score_aiv', objId: 'val.score_aiv', start: 0.34, end: 0.48, note: 'Softmax 输入' },
          { label: 'prob_aiv', objId: 'val.score_aiv', start: 0.50, end: 0.64, note: '原地覆盖复用 vec_132' },
          { label: 'ctx_out', objId: 'val.o_acc', start: 0.78, end: 0.94, note: '写回阶段复用 vec_132' }
        ]},
        { id: 'lt.v133', space: 'Vec', group: 'Vec · UB', slot: 'vec_133', addr: '@44K', fromBuf: 'b.Vec', bars: [
          { label: 'k_raw(S0)', objId: 'val.k_raw', start: 0.02, end: 0.18, note: 'Phase 0 RoPE 消费完释放' },
          { label: 'score_scaled', objId: 'val.score_aiv', start: 0.36, end: 0.52, note: '跨阶段复用 vec_133' },
          { label: 'prob_bf16', objId: 'val.score_aiv', start: 0.68, end: 0.86, note: 'Iter1 Softmax 复用' }
        ]},
        { id: 'lt.v149', space: 'Vec', group: 'Vec · UB', slot: 'vec_149', addr: '@60K', fromBuf: 'b.Vec', bars: [
          { label: 'k_raw(S1)', objId: 'val.k_raw', start: 0.08, end: 0.24, note: '与 S0 重叠，独立占 vec_149' },
          { label: 'score_filled', objId: 'val.score_aiv', start: 0.40, end: 0.56, note: '跨阶段复用 vec_149' },
          { label: 'pv_aiv', objId: 'val.o_acc', start: 0.62, end: 0.82, note: 'PV 搬入 UB 复用' }
        ]},
        { id: 'lt.v119', space: 'Vec', group: 'Vec · UB', slot: 'vec_119', addr: '@24K', fromBuf: 'b.Vec', bars: [
          { label: 'o_iter (循环同址常驻)', objId: 'val.o_acc', start: 0.12, end: 0.96, note: '跨迭代累加状态，全程独占 4K' }
        ]},
        { id: 'lt.vrest', space: 'Vec', group: 'Vec · UB', slot: 'vec_105..88', addr: '@0..24K', fromBuf: 'b.Vec', bars: [
          { label: 'cos / sin / pad (常驻)', objId: 'val.k_raw', start: 0.02, end: 0.96, note: '常量与掩码常驻低地址区' }
        ]}
      ]
    }
  };

  // ==================== CSA SCENE (lab-tour-demo-v3 visual grammar) ====================
  const CSA_STAGES = [
    { step: 0, passIdx: 0, short: '1. 前端计算图', note: '稀疏归并、RoPE 与跨卡 Put 均以逻辑 Tensor 表达' },
    { step: 1, passIdx: 23, short: '2. Tile 降级', note: '降级为单 AIV 向量核 Tile，m_rope 改写为独立 extract' },
    { step: 2, passIdx: 30, short: '3. 双缓冲裂变 (P30)', note: 'm_cur_oi 与 tput_stage 裂变为 S0 (Ping) / S1 (Pong) 双份副本' },
    { step: 3, passIdx: 33, short: '4. 初始分配 (53 MemRef)', note: '53 个 Vec MemRef 累计请求 486.2 KiB，超出 UB 2.5 倍' },
    { step: 4, passIdx: 35, short: '5. 复用收敛 (→12 MemRef)', note: '跨阶段复用收敛为 12 MemRef (162.5 KiB)，回落安全线内' },
    { step: 5, passIdx: 36, short: '6. 物理定址', note: '锁定 UB [0..166,400 B) 偏移，并在 Put 后补齐 GM Fence' }
  ];

  const CSA_SCENE = {
    worldW: 3360,
    worldH: 540,
    stages: CSA_STAGES,
    zones: [
      { x: 24, y: 18, kicker: 'OBJECT ① · COMPUTE GRAPH', title: '纵向计算图' },
      { x: 370, y: 18, kicker: 'OBJECT ① · TENSOR / TILE', title: '映射的 Tensor / Tile' },
      { x: 808, y: 18, kicker: 'PIPELINE · P30', title: '双缓冲裂变 (Ping / Pong)' },
      { x: 1146, y: 18, kicker: 'OBJECT ② · MEMORY PLANNING', title: '内存分配与复用 (53 → 12 MemRef)' },
      { x: 1830, y: 18, kicker: 'OBJECT ③ · ON-CHIP SRAM', title: 'AIV UB 物理缓冲池 (P36)' },
      { x: 2504, y: 18, kicker: 'RUNTIME · MEMORY LIFETIME', title: '硬件 Buffer 内存生命周期 (时间 × 空间)' }
    ],
    pipeBox: {
      x: 808, y: 58, w: 282, baseH: 450,
      title: '1 → 2 流水克隆 · 乒乓隔离'
    },
    memPlanBox: {
      x: 1146, y: 58, w: 632, baseH: 450,
      dividerX: 1452,
      leftTitle: 'P33 初始分配 · 53 MemRef',
      rightTitle: 'P35 复用收敛 · 12 MemRef'
    },
    dagStages: [
      { id: 'cds.main', title: 'SPMD × 48 · 归并发布流水', x: 20, y: 116, w: 274, h: 330 }
    ],
    dagNodes: [
      { id: 'cd.in', x: 38, y: 58, w: 238, h: 42, nodeType: 'state', title: 'sparse_blk_oi · attn_sink', sub: '稀疏候选块输入', objId: 'csa.m_oi', objIds: [] },
      { id: 'cd.m', x: 38, y: 142, w: 238, h: 46, nodeType: 'op', icon: 'compress', core: 'AIV', title: '稀疏块在线归并', sub: 'load · row_expand_mul · add', objId: 'csa.m_oi', objIds: ['csa.m_oi'] },
      { id: 'cd.s', x: 38, y: 212, w: 238, h: 46, nodeType: 'op', icon: 'norm', core: 'AIV', title: 'Sink 偏置与归一化', sub: 'row_expand_div · cast', objId: 'csa.m_oi', objIds: ['csa.m_oi'] },
      { id: 'cd.mid', x: 52, y: 272, w: 210, h: 32, nodeType: 'mid', title: 'n_full [16, 512] FP32', sub: '', objId: 'csa.m_oi', objIds: ['csa.m_oi', 'csa.m_rot'] },
      { id: 'cd.r', x: 38, y: 318, w: 238, h: 46, nodeType: 'op', icon: 'rope', core: 'AIV', title: '尾部 RoPE 与拼接', sub: 'extract · gather · concat', objId: 'csa.m_rot', objIds: ['csa.m_rot'] },
      { id: 'cd.p', x: 38, y: 386, w: 238, h: 46, nodeType: 'op', icon: 'attention', core: 'AIV', title: '头组装与跨卡 Put', sub: 'assemble×16 · put×2 · Fence', objId: 'csa.attn_win', objIds: ['csa.attn_win'] },
      { id: 'cd.out', x: 38, y: 462, w: 238, h: 42, nodeType: 'tensor', title: 'attention_window (HCCL)', sub: '跨卡 RDMA 发布窗口', objId: 'csa.attn_win', objIds: ['csa.attn_win'] }
    ],
    dagEdges: [
      { from: 'cd.in', to: 'cd.m', label: '' },
      { from: 'cd.m', to: 'cd.s', label: '' },
      { from: 'cd.s', to: 'cd.mid', label: '' },
      { from: 'cd.mid', to: 'cd.r', label: '' },
      { from: 'cd.r', to: 'cd.p', label: '' },
      { from: 'cd.p', to: 'cd.out', label: '' }
    ],
    dagToValueLinks: [
      { from: 'cd.m', to: 'cc.m', objId: 'csa.m_oi', space: 'Vec' },
      { from: 'cd.s', to: 'cc.s', objId: 'csa.m_oi', space: 'Vec' },
      { from: 'cd.r', to: 'cc.r', objId: 'csa.m_rot', space: 'Vec' },
      { from: 'cd.p', to: 'cc.p', objId: 'csa.attn_win', space: 'Vec' }
    ],
    kernels: [
      { id: 'k.csa', title: 'AIV × 48 · csa_merge_pack_publish', x: 370, y: 58, w: 392, h: 450 }
    ],
    computeNodes: [
      { id: 'cc.m', objId: 'csa.m_oi', x: 384, y: 102, w: 364, h: 82, opChain: 'load(sparse_oi) → mul → add', valName: 'm_cur_oi', shape: '[16,512] FP32 · 32K', space: 'Vec', splitAtStep2: true },
      { id: 'cc.s', objId: 'csa.m_oi', x: 384, y: 200, w: 364, h: 78, opChain: 'load(sink) → div → cast(BF16)', valName: 'n_full', shape: '[16,512] FP32 · 32K', space: 'Vec', splitAtStep2: false },
      { id: 'cc.r', objId: 'csa.m_rot', x: 384, y: 294, w: 364, h: 82, opChain: 'extract(64) → gather → rope', valName: 'm_rope', shape: '[16,64] FP32', space: 'Vec', splitAtStep2: false },
      { id: 'cc.p', objId: 'csa.attn_win', x: 384, y: 392, w: 364, h: 88, opChain: 'assemble×16 → put×2 → Fence', valName: 'tput_stage', shape: '64K Staging', space: 'Vec', splitAtStep2: false }
    ],
    pipeNodes: [
      { id: 'cp.m0', objId: 'csa.m_oi', x: 824, y: 102, w: 250, h: 36, kind: 'ping', title: 'm_cur_oi (S0)', tag: 'Ping', twinGroup: 'cm' },
      { id: 'cp.m1', objId: 'csa.m_oi', x: 824, y: 144, w: 250, h: 36, kind: 'pong', title: 'm_cur_oi_1 (S1)', tag: 'Pong', twinGroup: 'cm' },
      { id: 'cp.s', objId: 'csa.m_oi', x: 824, y: 214, w: 250, h: 46, kind: 'pass', title: 'n_full', tag: '1× 透传' },
      { id: 'cp.r', objId: 'csa.m_rot', x: 824, y: 310, w: 250, h: 46, kind: 'pass', title: 'm_rope', tag: '1× 透传' },
      { id: 'cp.p0', objId: 'csa.attn_win', x: 824, y: 394, w: 250, h: 36, kind: 'ping', title: 'tput_stage (S0)', tag: 'Ping', twinGroup: 'cp' },
      { id: 'cp.p1', objId: 'csa.attn_win', x: 824, y: 436, w: 250, h: 36, kind: 'pong', title: 'tput_stage_1 (S1)', tag: 'Pong', twinGroup: 'cp' }
    ],
    rawNodes: [
      { id: 'cr.s0', objId: 'csa.m_oi', x: 1166, y: 104, w: 250, h: 66, space: 'Vec', title: 'm_cur_oi', meta: '8 MemRef · 144K · Vec', overflow: true },
      { id: 'cr.s1', objId: 'csa.m_rot', x: 1166, y: 184, w: 250, h: 66, space: 'Vec', title: 'm_rope', meta: '2 MemRef · 112K · Vec', overflow: true },
      { id: 'cr.acc', objId: 'csa.m_oi', x: 1166, y: 264, w: 250, h: 66, space: 'Vec', title: 'm_oi', meta: '2 MemRef · 96K · Vec', overflow: false },
      { id: 'cr.st', objId: 'csa.m_rot', x: 1166, y: 344, w: 250, h: 58, space: 'Vec', title: 'm_mi', meta: '39 MemRef · 6.2K · Vec', overflow: false },
      { id: 'cr.put', objId: 'csa.attn_win', x: 1166, y: 416, w: 250, h: 72, space: 'Vec', title: 'tput_stage', meta: '2 MemRef · 128K 超限!', overflow: true }
    ],
    mergeNodes: [
      { id: 'cm.15', objId: 'csa.m_oi', x: 1488, y: 104, w: 270, h: 66, space: 'Vec', title: 'm_cur_oi', rule: '→ vec_15 (32K) · 10→1 串行' },
      { id: 'cm.18', objId: 'csa.m_rot', x: 1488, y: 184, w: 270, h: 66, space: 'Vec', title: 'm_rope', rule: '→ vec_18 (32K) · 7→1 复用' },
      { id: 'cm.27', objId: 'csa.m_oi', x: 1488, y: 264, w: 270, h: 66, space: 'Vec', title: 'm_oi', rule: '→ vec_27 (32K) · 6→1 主槽' },
      { id: 'cm.sm', objId: 'csa.m_rot', x: 1488, y: 344, w: 270, h: 58, space: 'Vec', title: 'm_mi', rule: '→ vec_17..53 (1K) · 常驻' },
      { id: 'cm.66', objId: 'csa.attn_win', x: 1488, y: 416, w: 270, h: 72, space: 'Vec', title: 'tput_stage', rule: '→ vec_66 (64K) · 2→1 共享' }
    ],
    buffers: [
      {
        id: 'cb.Vec', objId: 'csa.buf.vec', name: 'Vec · UB 统一缓冲', space: 'Vec',
        x: 1830, y: 58, w: 606, h: 450,
        budgetKiB: 192, rawKiB: 486.2, finalKiB: 162.5,
        rawSummary: '486.2 / 192 KiB (溢出 2.5×!)', finalSummary: '162.5 / 192 KiB (85%)',
        vertical: true,
        slots: [
          { id: 'cs.15', objId: 'csa.m_oi', name: 'vec_15', addr: '@0K · 32K', items: ['m_cur_oi(0:0)', 'weighted', 'n_full_bf16'] },
          { id: 'cs.18', objId: 'csa.m_rot', name: 'vec_18', addr: '@32K · 32K', items: ['m_cur_oi(0:1)', 'm_rope', 'm_rot'] },
          { id: 'cs.27', objId: 'csa.m_oi', name: 'vec_27', addr: '@64K · 32K', items: ['m_oi (carry)', 'n_full'] },
          { id: 'cs.sm', objId: 'csa.m_rot', name: 'vec_17..53', addr: '@96K · 1K', items: ['m_mi / m_li', 'cos / sin'] },
          { id: 'cs.66', objId: 'csa.attn_win', name: 'vec_66', addr: '@97K · 64K', items: ['tput_stage', 'tput_stage_1'] }
        ]
      }
    ],
    links: [
      { from: 'cc.m', to: 'cp.m0', objId: 'csa.m_oi', space: 'Vec', minStep: 2 },
      { from: 'cc.m', to: 'cp.m1', objId: 'csa.m_oi', space: 'Vec', minStep: 2 },
      { from: 'cc.s', to: 'cp.s', objId: 'csa.m_oi', space: 'Vec', minStep: 2 },
      { from: 'cc.r', to: 'cp.r', objId: 'csa.m_rot', space: 'Vec', minStep: 2 },
      { from: 'cc.p', to: 'cp.p0', objId: 'csa.attn_win', space: 'Vec', minStep: 2 },
      { from: 'cc.p', to: 'cp.p1', objId: 'csa.attn_win', space: 'Vec', minStep: 2 },

      { from: 'cp.m0', to: 'cr.s0', objId: 'csa.m_oi', space: 'Vec', minStep: 3 },
      { from: 'cp.m1', to: 'cr.s1', objId: 'csa.m_oi', space: 'Vec', minStep: 3 },
      { from: 'cp.s', to: 'cr.acc', objId: 'csa.m_oi', space: 'Vec', minStep: 3 },
      { from: 'cp.r', to: 'cr.s1', objId: 'csa.m_rot', space: 'Vec', minStep: 3 },
      { from: 'cp.r', to: 'cr.st', objId: 'csa.m_rot', space: 'Vec', minStep: 3 },
      { from: 'cp.p0', to: 'cr.put', objId: 'csa.attn_win', space: 'Vec', minStep: 3 },
      { from: 'cp.p1', to: 'cr.put', objId: 'csa.attn_win', space: 'Vec', minStep: 3 },

      { from: 'cr.s0', to: 'cm.15', objId: 'csa.m_oi', space: 'Vec', minStep: 4 },
      { from: 'cr.s1', to: 'cm.18', objId: 'csa.m_rot', space: 'Vec', minStep: 4 },
      { from: 'cr.acc', to: 'cm.27', objId: 'csa.m_oi', space: 'Vec', minStep: 4 },
      { from: 'cr.st', to: 'cm.sm', objId: 'csa.m_rot', space: 'Vec', minStep: 4 },
      { from: 'cr.put', to: 'cm.66', objId: 'csa.attn_win', space: 'Vec', minStep: 4 },

      { from: 'cm.15', to: 'cs.15', objId: 'csa.m_oi', space: 'Vec', minStep: 5 },
      { from: 'cm.18', to: 'cs.18', objId: 'csa.m_rot', space: 'Vec', minStep: 5 },
      { from: 'cm.27', to: 'cs.27', objId: 'csa.m_oi', space: 'Vec', minStep: 5 },
      { from: 'cm.sm', to: 'cs.sm', objId: 'csa.m_rot', space: 'Vec', minStep: 5 },
      { from: 'cm.66', to: 'cs.66', objId: 'csa.attn_win', space: 'Vec', minStep: 5 }
    ],
    tokens: [
      { id: 'ct.0', label: 'm_cur_oi(S0)', objId: 'csa.m_oi', space: 'Vec', minStep: 0, stops: ['cc.m', 'cc.m', 'cp.m0', 'cr.s0', 'cm.15', 'cs.15'] },
      { id: 'ct.1', label: 'm_cur_oi(S1)', objId: 'csa.m_oi', space: 'Vec', minStep: 2, stops: ['cc.m', 'cc.m', 'cp.m1', 'cr.s1', 'cm.18', 'cs.18'] },
      { id: 'ct.m', label: 'm_oi', objId: 'csa.m_oi', space: 'Vec', minStep: 0, stops: ['cc.s', 'cc.s', 'cp.s', 'cr.acc', 'cm.27', 'cs.27'] },
      { id: 'ct.r', label: 'm_rope', objId: 'csa.m_rot', space: 'Vec', minStep: 0, stops: ['cc.r', 'cc.r', 'cp.r', 'cr.s1', 'cm.18', 'cs.18'] },
      { id: 'ct.p0', label: 'tput(S0)', objId: 'csa.attn_win', space: 'Vec', minStep: 0, stops: ['cc.p', 'cc.p', 'cp.p0', 'cr.put', 'cm.66', 'cs.66'] },
      { id: 'ct.p1', label: 'tput(S1)', objId: 'csa.attn_win', space: 'Vec', minStep: 2, stops: ['cc.p', 'cc.p', 'cp.p1', 'cr.put', 'cm.66', 'cs.66'] }
    ],
    lifetime: {
      x: 2504, y: 58, w: 830, h: 450,
      labelW: 150,
      ticks: ['T0 预取 S0', 'T1 归并 S0 / 预取 S1', 'T2 归并 S1 / 归一化', 'T3 RoPE 拼接', 'T4 跨卡 Put & Fence'],
      lanes: [
        { id: 'clt.15', space: 'Vec', group: 'Vec · UB', slot: 'vec_15', addr: '@0K · 32K', fromBuf: 'cb.Vec', bars: [
          { label: 'm_cur_oi(S0)', objId: 'csa.m_oi', start: 0.04, end: 0.34, note: 'Stage 0:0 稀疏块归并' },
          { label: 'weighted', objId: 'csa.m_oi', start: 0.38, end: 0.56, note: '同槽覆盖复用' },
          { label: 'n_full_bf16', objId: 'csa.m_oi', start: 0.62, end: 0.86, note: '归一化输出复用 vec_15' }
        ]},
        { id: 'clt.18', space: 'Vec', group: 'Vec · UB', slot: 'vec_18', addr: '@32K · 32K', fromBuf: 'cb.Vec', bars: [
          { label: 'm_cur_oi(S1)', objId: 'csa.m_oi', start: 0.22, end: 0.52, note: '与 S0 重叠，独立占 vec_18' },
          { label: 'm_rope / m_rot', objId: 'csa.m_rot', start: 0.58, end: 0.84, note: '尾部 RoPE 复用 vec_18' }
        ]},
        { id: 'clt.27', space: 'Vec', group: 'Vec · UB', slot: 'vec_27', addr: '@64K · 32K', fromBuf: 'cb.Vec', bars: [
          { label: 'm_oi (循环累加主槽)', objId: 'csa.m_oi', start: 0.08, end: 0.68, note: '跨块归并累加状态' },
          { label: 'n_full', objId: 'csa.m_oi', start: 0.70, end: 0.90, note: '就地归一化复用' }
        ]},
        { id: 'clt.sm', space: 'Vec', group: 'Vec · UB', slot: 'vec_17..53', addr: '@96K · 1K', fromBuf: 'cb.Vec', bars: [
          { label: 'm_mi / m_li / cos·sin (常驻)', objId: 'csa.m_rot', start: 0.02, end: 0.96, note: '标量统计与旋转表常驻' }
        ]},
        { id: 'clt.66', space: 'Vec', group: 'Vec · UB', slot: 'vec_66', addr: '@97K · 64K', fromBuf: 'cb.Vec', bars: [
          { label: 'tput_stage(S0)', objId: 'csa.attn_win', start: 0.64, end: 0.80, note: '跨卡 Put 第 1 批发布' },
          { label: 'tput_stage(S1)', objId: 'csa.attn_win', start: 0.82, end: 0.97, note: 'Fence 后复写同一 64K 槽' }
        ]}
      ]
    }
  };

  global.PASS_OP_ICONS = OP_ICON_PATHS;
  global.PASS_FLOW_SCENES = {
    paged_attention: PA_SCENE,
    csa_merge_pack: CSA_SCENE
  };
})(window);
