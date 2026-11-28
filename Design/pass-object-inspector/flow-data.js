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
    worldW: 3640,
    worldH: 790,
    stages: PA_STAGES,
    zones: [
      { x: 24, y: 18, kicker: 'OBJECT ① · COMPUTE GRAPH', title: '纵向计算图' },
      { x: 332, y: 18, kicker: 'OBJECT ① · GLOBAL TENSOR', title: '全局 DDR Tensor' },
      { x: 650, y: 18, kicker: 'OBJECT ① · ON-CHIP TILE', title: '切分后的片上 Tile' },
      { x: 1088, y: 18, kicker: 'PIPELINE · P32', title: '双缓冲裂变 (Ping / Pong)' },
      { x: 1426, y: 18, kicker: 'OBJECT ② · MEMORY PLANNING', title: '内存分配与复用 (179 → 36 MemRef)' },
      { x: 2110, y: 18, kicker: 'OBJECT ③ · ON-CHIP SRAM', title: '片上物理缓冲池 (P40)' },
      { x: 2784, y: 18, kicker: 'RUNTIME · EXECUTION TIMELINE (MOCK)', title: '硬件 Buffer 执行期内存生命周期 (时间 μs × 硬件 Buffer)' }
    ],
    tensorBox: {
      x: 332, y: 58, w: 264, baseH: 708,
      title: 'DDR / GM 全局张量 (切分源)'
    },
    tensorNodes: [
      { id: 'g.q2d', objId: 'val.q_tile', x: 344, y: 98, w: 240, h: 58, title: 'q2d', shape: '[Q_rows, 128] BF16', mem: 'DDR · mem_ddr_2', sliceCell: [0, 0] },
      { id: 'g.kcache', objId: 'val.qk_k_page', x: 344, y: 172, w: 240, h: 58, title: 'key_cache_bsnd', shape: '[C_rows, 1024] BF16', mem: 'DDR · mem_ddr_1', sliceCell: [1, 1] },
      { id: 'g.vcache', objId: 'val.transfer_ws', x: 344, y: 246, w: 240, h: 58, title: 'value_cache_bsnd', shape: '[C_rows, 1024] BF16', mem: 'DDR · mem_ddr_3', sliceCell: [2, 1] },
      { id: 'g.score', objId: 'val.score_aiv', x: 344, y: 368, w: 240, h: 64, title: 'score_transfer', shape: '[1152, 512] FP32', mem: 'GM · mem_ddr_15', sliceCell: [1, 2] },
      { id: 'g.kproj', objId: 'val.k_raw', x: 344, y: 534, w: 240, h: 62, title: 'k_proj / q_proj', shape: '[2, 1024] FP32', mem: 'DDR · mem_ddr_9', sliceCell: [0, 2] },
      { id: 'g.out2d', objId: 'val.o_acc', x: 344, y: 616, w: 240, h: 62, title: 'out2d', shape: '[80, 128] BF16', mem: 'DDR 输出张量', sliceCell: [3, 0] },
      { id: 'g.rope', objId: 'val.k_raw', x: 344, y: 696, w: 240, h: 54, title: 'rope_cos / sin', shape: '[4096, 128] FP32', mem: 'DDR · mem_ddr_7', sliceCell: [0, 3] }
    ],
    pipeBox: {
      x: 1088, y: 58, w: 282, baseH: 708,
      title: '1 → 2 流水克隆 · 乒乓隔离'
    },
    memPlanBox: {
      x: 1426, y: 58, w: 632, baseH: 708,
      dividerX: 1732,
      leftTitle: 'P35 初始分配 · 179 MemRef',
      rightTitle: 'P37 / P38 复用收敛 · 36 MemRef'
    },
    // Dashed stage frames inside the vertical Compute Graph (graph.html k-stage)
    dagStages: [
      { id: 'ds.prep', title: 'paged_attention_pypto_swpipe · L55..L110', x: 20, y: 120, w: 274, h: 128 },
      { id: 'ds.attn', title: 'paged_attention_pypto_swpipe · L115..L455', x: 20, y: 276, w: 274, h: 410 }
    ],
    // Col 0: exact source-defined coarse kernel & pipeline blocks (no artificial sub-op splitting)
    dagNodes: [
      { id: 'd.in', x: 38, y: 58, w: 238, h: 44, nodeType: 'state', title: 'q/k/v_proj · key_cache', sub: 'pl.Tensor (DDR)', objId: 'val.transfer_ws', objIds: [] },
      { id: 'd.aiv_pre', x: 38, y: 150, w: 238, h: 48, nodeType: 'op', icon: 'rope', core: 'AIV', title: 'attn_swpipe_aiv', sub: 'L60: pl.pipeline(4, stage=2)', objId: 'val.k_raw', objIds: ['val.k_raw'] },
      { id: 'd.qkv_mid', x: 52, y: 208, w: 210, h: 32, nodeType: 'mid', title: 'q2d · key_cache_bsnd', sub: '', objId: 'val.k_raw', objIds: ['val.k_raw', 'val.q_tile'] },

      { id: 'd.aic_main', x: 38, y: 318, w: 238, h: 48, nodeType: 'op', icon: 'matmul', core: 'AIC', title: 'attn_swpipe_aic', sub: 'L131: pl.pipeline(4, stage=2)', objId: 'val.qk_k_page', objIds: ['val.q_tile', 'val.qk_k_page', 'val.transfer_ws', 'val.qk_score_page'] },
      { id: 'd.score_mid', x: 52, y: 446, w: 210, h: 32, nodeType: 'mid', title: 'score_transfer · prob_transfer', sub: '', objId: 'val.transfer_ws', objIds: ['val.qk_score_page', 'val.score_aiv', 'val.transfer_ws'] },
      { id: 'd.aiv_main', x: 38, y: 556, w: 238, h: 48, nodeType: 'op', icon: 'softmax', core: 'AIV', title: 'attn_swpipe_aiv', sub: 'L373: pl.range(stack_count+2)', objId: 'val.score_aiv', objIds: ['val.score_aiv', 'val.o_acc'] },

      { id: 'd.end', x: 38, y: 716, w: 238, h: 44, nodeType: 'tensor', title: 'out2d [80, 128] BF16', sub: 'pl.Tensor (DDR)', objId: 'val.o_acc', objIds: ['val.o_acc'] }
    ],
    dagEdges: [
      { from: 'd.in', to: 'd.aiv_pre', label: '' },
      { from: 'd.aiv_pre', to: 'd.qkv_mid', label: '' },
      { from: 'd.qkv_mid', to: 'd.aic_main', label: 'system.syncall' },
      { from: 'd.aic_main', to: 'd.score_mid', label: 'FFTS 0' },
      { from: 'd.score_mid', to: 'd.aiv_main', label: 'FFTS 1/2' },
      { from: 'd.aiv_main', to: 'd.end', label: '' }
    ],
    dagToValueLinks: [
      { from: 'd.aiv_pre', to: 'g.kproj', objId: 'val.k_raw', space: 'Vec' },
      { from: 'd.aiv_pre', to: 'g.rope', objId: 'val.k_raw', space: 'Vec' },
      { from: 'd.aic_main', to: 'g.q2d', objId: 'val.q_tile', space: 'Mat' },
      { from: 'd.aic_main', to: 'g.kcache', objId: 'val.qk_k_page', space: 'Right' },
      { from: 'd.aic_main', to: 'g.vcache', objId: 'val.transfer_ws', space: 'Mat' },
      { from: 'd.aic_main', to: 'g.score', objId: 'val.qk_score_page', space: 'Acc' },
      { from: 'd.aiv_main', to: 'g.score', objId: 'val.score_aiv', space: 'Vec' },
      { from: 'd.aiv_main', to: 'g.out2d', objId: 'val.o_acc', space: 'Vec' }
    ],
    tensorToTileLinks: [
      { from: 'g.q2d', to: 'c.q', objId: 'val.q_tile', space: 'Mat', sliceLabel: 'load' },
      { from: 'g.kcache', to: 'c.k', objId: 'val.qk_k_page', space: 'Right', sliceLabel: 'paged' },
      { from: 'g.vcache', to: 'c.pv', objId: 'val.transfer_ws', space: 'Mat', sliceLabel: 'paged×4' },
      { from: 'g.score', to: 'c.mma', objId: 'val.qk_score_page', space: 'Acc', sliceLabel: 'store' },
      { from: 'g.score', to: 'c.smx', objId: 'val.score_aiv', space: 'Vec', sliceLabel: 'slice' },
      { from: 'g.kproj', to: 'c.rope', objId: 'val.k_raw', space: 'Vec', sliceLabel: 'head' },
      { from: 'g.out2d', to: 'c.out', objId: 'val.o_acc', space: 'Vec', sliceLabel: 'tile' },
      { from: 'g.rope', to: 'c.pad', objId: 'val.k_raw', space: 'Vec', sliceLabel: 'slice' }
    ],
    kernels: [
      { id: 'k.aic', title: 'AIC · 矩阵核 (Cube)', x: 650, y: 58, w: 392, h: 334 },
      { id: 'k.aiv', title: 'AIV · 向量核 (Vector)', x: 650, y: 412, w: 392, h: 354 }
    ],
    computeNodes: [
      { id: 'c.q', objId: 'val.q_tile', x: 664, y: 96, w: 364, h: 62, opChain: 'load(q2d) → move(Left)', valName: 'q_tile', shape: '[16,128] BF16', space: 'Mat', splitAtStep2: true },
      { id: 'c.k', objId: 'val.qk_k_page', x: 664, y: 170, w: 364, h: 62, opChain: 'load(K) → transpose → move(R)', valName: 'qk_k_page', shape: '[128,128] BF16', space: 'Right', splitAtStep2: true },
      { id: 'c.pv', objId: 'val.transfer_ws', x: 664, y: 244, w: 364, h: 62, opChain: 'load(V×4)', valName: 'v_page', shape: '[128,128] BF16 · Pinned', space: 'Mat', splitAtStep2: false },
      { id: 'c.mma', objId: 'val.qk_score_page', x: 664, y: 318, w: 364, h: 60, opChain: 'matmul(QK) + matmul_acc(PV)', valName: 'qk_score', shape: '[16,128] FP32', space: 'Acc', splitAtStep2: false },

      { id: 'c.smx', objId: 'val.score_aiv', x: 664, y: 452, w: 364, h: 66, opChain: 'load(score) → fillpad → softmax', valName: 'score_aiv', shape: '[8,512] FP32', space: 'Vec', splitAtStep2: false },
      { id: 'c.rope', objId: 'val.k_raw', x: 664, y: 534, w: 364, h: 66, opChain: 'muls → row_sum → rope → cast', valName: 'k_raw', shape: '[8,128] FP32', space: 'Vec', splitAtStep2: true },
      { id: 'c.out', objId: 'val.o_acc', x: 664, y: 616, w: 364, h: 66, opChain: 'init(o) → mul_add(pv)', valName: 'o_iter', shape: '[8,128] FP32 · 携带', space: 'Vec', splitAtStep2: false },
      { id: 'c.pad', objId: 'val.k_raw', x: 664, y: 698, w: 364, h: 52, opChain: 'load(cos/sin) + full(pad)', valName: 'cos_tile', shape: '[8,128] BF16 · 常驻', space: 'Vec', splitAtStep2: false }
    ],
    pipeNodes: [
      { id: 'p.q0', objId: 'val.q_tile', x: 1104, y: 96, w: 250, h: 30, kind: 'ping', title: 'q_tile (S0)', tag: 'Ping', twinGroup: 'q' },
      { id: 'p.q1', objId: 'val.q_tile', x: 1104, y: 130, w: 250, h: 30, kind: 'pong', title: 'q_tile_1 (S1)', tag: 'Pong', twinGroup: 'q' },

      { id: 'p.k0', objId: 'val.qk_k_page', x: 1104, y: 170, w: 250, h: 30, kind: 'ping', title: 'qk_k_page (S0)', tag: 'Ping', twinGroup: 'k' },
      { id: 'p.k1', objId: 'val.qk_k_page', x: 1104, y: 204, w: 250, h: 30, kind: 'pong', title: 'qk_k_page_1 (S1)', tag: 'Pong', twinGroup: 'k' },

      { id: 'p.pv', objId: 'val.transfer_ws', x: 1104, y: 256, w: 250, h: 38, kind: 'pass', title: 'v_page', tag: '1× 透传' },
      { id: 'p.mma', objId: 'val.qk_score_page', x: 1104, y: 328, w: 250, h: 38, kind: 'pass', title: 'qk_score', tag: '1× 透传' },

      { id: 'p.smx', objId: 'val.score_aiv', x: 1104, y: 464, w: 250, h: 38, kind: 'pass', title: 'score_aiv', tag: '1× 透传' },

      { id: 'p.r0', objId: 'val.k_raw', x: 1104, y: 526, w: 250, h: 32, kind: 'ping', title: 'k_raw (S0)', tag: 'Ping', twinGroup: 'r' },
      { id: 'p.r1', objId: 'val.k_raw', x: 1104, y: 562, w: 250, h: 32, kind: 'pong', title: 'k_raw_1 (S1)', tag: 'Pong', twinGroup: 'r' },

      { id: 'p.out', objId: 'val.o_acc', x: 1104, y: 628, w: 250, h: 38, kind: 'pass', title: 'o_iter', tag: '1× 携带' },
      { id: 'p.pad', objId: 'val.k_raw', x: 1104, y: 704, w: 250, h: 38, kind: 'pass', title: 'cos_tile', tag: '1× 常驻' }
    ],
    rawNodes: [
      { id: 'r.mat19', objId: 'val.q_tile', x: 1446, y: 98, w: 250, h: 42, space: 'Mat', title: 'q_tile', meta: '1 MemRef · 4K · Mat', overflow: false },
      { id: 'r.mat20', objId: 'val.qk_k_page', x: 1446, y: 148, w: 250, h: 42, space: 'Mat', title: 'qk_k_page', meta: '5 MemRef · 160K · Mat', overflow: false },
      { id: 'r.matpv', objId: 'val.transfer_ws', x: 1446, y: 198, w: 250, h: 42, space: 'Mat', title: 'v_page', meta: '2 MemRef · 136K · Mat', overflow: false },
      { id: 'r.left', objId: 'val.q_tile', x: 1446, y: 248, w: 250, h: 42, space: 'Left', title: 'q_tile_Left', meta: '13 MemRef · 52K · Left', overflow: false },
      { id: 'r.right', objId: 'val.qk_k_page', x: 1446, y: 298, w: 250, h: 42, space: 'Right', title: 'qk_k_Right', meta: '15 MemRef · 480K 超限!', overflow: true },
      { id: 'r.acc', objId: 'val.qk_score_page', x: 1446, y: 348, w: 250, h: 42, space: 'Acc', title: 'qk_score', meta: '9 MemRef · 72K · Acc', overflow: false },

      { id: 'r.v_smx', objId: 'val.score_aiv', x: 1446, y: 452, w: 250, h: 52, space: 'Vec', title: 'score_aiv', meta: '10 MemRef · 140K · Vec', overflow: true },
      { id: 'r.v_rope', objId: 'val.k_raw', x: 1446, y: 516, w: 250, h: 52, space: 'Vec', title: 'k_raw', meta: '78 MemRef · 296K 超限!', overflow: true },
      { id: 'r.v_carry', objId: 'val.o_acc', x: 1446, y: 580, w: 250, h: 52, space: 'Vec', title: 'o_iter', meta: '2 MemRef · 16K · Vec', overflow: false },
      { id: 'r.v_red', objId: 'val.score_aiv', x: 1446, y: 644, w: 250, h: 52, space: 'Vec', title: 'row_max', meta: '36 MemRef · 48K · Vec', overflow: false },
      { id: 'r.v_pad', objId: 'val.k_raw', x: 1446, y: 708, w: 250, h: 46, space: 'Vec', title: 'cos_tile', meta: '8 MemRef · 18K · Vec', overflow: false }
    ],
    mergeNodes: [
      { id: 'm.mat19', objId: 'val.q_tile', x: 1768, y: 98, w: 270, h: 42, space: 'Mat', title: 'q_tile', rule: '→ mat_19 (4K) · 1→1 常驻' },
      { id: 'm.mat20', objId: 'val.qk_k_page', x: 1768, y: 148, w: 270, h: 42, space: 'Mat', title: 'qk_k_page', rule: '→ mat_20/21 (2×32K) · 5→2' },
      { id: 'm.matpv', objId: 'val.transfer_ws', x: 1768, y: 198, w: 270, h: 42, space: 'Mat', title: 'v_page', rule: '→ pv_v_l1 (136K) · Pinned' },
      { id: 'm.left', objId: 'val.q_tile', x: 1768, y: 248, w: 270, h: 42, space: 'Left', title: 'q_tile_Left', rule: '→ left_22/25 (2×4K) · 13→2' },
      { id: 'm.right', objId: 'val.qk_k_page', x: 1768, y: 298, w: 270, h: 42, space: 'Right', title: 'qk_k_Right', rule: '→ right_23/26 (2×32K) · 15→2' },
      { id: 'm.acc', objId: 'val.qk_score_page', x: 1768, y: 348, w: 270, h: 42, space: 'Acc', title: 'qk_score', rule: '→ acc_24 (8K) · 9→1 全共享' },

      { id: 'm.v132', objId: 'val.score_aiv', x: 1768, y: 452, w: 270, h: 52, space: 'Vec', title: 'score_aiv', rule: '→ vec_132 (16K) · 18→1 串行' },
      { id: 'm.v133', objId: 'val.k_raw', x: 1768, y: 516, w: 270, h: 52, space: 'Vec', title: 'k_raw (stage 0)', rule: '→ vec_133 (16K) · 36→1 复用' },
      { id: 'm.v149', objId: 'val.score_aiv', x: 1768, y: 580, w: 270, h: 52, space: 'Vec', title: 'k_raw (stage 1)', rule: '→ vec_149 (16K) · 30→1 复用' },
      { id: 'm.v119', objId: 'val.o_acc', x: 1768, y: 644, w: 270, h: 52, space: 'Vec', title: 'o_iter', rule: '→ vec_119 (4K) · 2→1 同址' },
      { id: 'm.vrest', objId: 'val.k_raw', x: 1768, y: 708, w: 270, h: 46, space: 'Vec', title: 'cos_tile', rule: '→ vec_105..88 (42K) · 常驻' }
    ],
    buffers: [
      {
        id: 'b.Mat', objId: 'buf.mat', name: 'Mat · L1', space: 'Mat',
        x: 2110, y: 58, w: 606, h: 108,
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
        x: 2110, y: 178, w: 606, h: 98,
        budgetKiB: 64, rawKiB: 480, finalKiB: 64,
        rawSummary: '480 / 64 KiB (溢出 7.5×!)', finalSummary: '64 / 64 KiB (100% 满载)',
        slots: [
          { id: 's.r23', objId: 'val.qk_k_page', wPct: 0.5, name: 'right_23 (Ping)', addr: '@0K · 32K', items: ['qk_R(0:0)', 'v0/v2_R'] },
          { id: 's.r26', objId: 'val.qk_k_page', wPct: 0.5, name: 'right_26 (Pong)', addr: '@32K · 32K', items: ['qk_R(0:1)', 'v1/v3_R'] }
        ]
      },
      {
        id: 'b.Left', objId: 'buf.l0', name: 'Left · L0A', space: 'Left',
        x: 2110, y: 288, w: 295, h: 104,
        budgetKiB: 64, rawKiB: 52, finalKiB: 8,
        rawSummary: '52 / 64 KiB', finalSummary: '8 / 64 KiB (13%)',
        slots: [
          { id: 's.l22', objId: 'val.q_tile', wPct: 0.5, name: 'left_22', addr: '@0K', items: ['q_L(0:0)'] },
          { id: 's.l25', objId: 'val.q_tile', wPct: 0.5, name: 'left_25', addr: '@4K', items: ['q_L(0:1)'] }
        ]
      },
      {
        id: 'b.Acc', objId: 'buf.l0', name: 'Acc · L0C', space: 'Acc',
        x: 2421, y: 288, w: 295, h: 104,
        budgetKiB: 128, rawKiB: 72, finalKiB: 8,
        rawSummary: '72 / 128 KiB', finalSummary: '8 / 128 KiB (6%)',
        slots: [
          { id: 's.acc24', objId: 'val.qk_score_page', wPct: 1.0, name: 'acc_24 (9→1)', addr: '@0K · 8K', items: ['qk_score×5', 'pv0..3'] }
        ]
      },
      {
        id: 'b.Vec', objId: 'buf.vec', name: 'Vec · UB 统一缓冲', space: 'Vec',
        x: 2110, y: 412, w: 606, h: 354,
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
      x: 2784, y: 58, w: 830, h: 708,
      labelW: 152,
      totalUs: 48,
      summary: 'Mock 执行时间轴 · 总耗时 48.0 μs (AIC + AIV 流水并行)',
      ticks: ['0 μs', '8 μs', '16 μs', '24 μs', '32 μs', '40 μs', '48 μs'],
      lanes: [
        { id: 'lt.mat19', space: 'Mat', group: 'Mat · L1', slot: 'mat_19', addr: '@0K · 4K', fromBuf: 'b.Mat', bars: [
          { label: 'q_tile (全周期常驻)', objId: 'val.q_tile', startUs: 2.0, endUs: 46.5, note: '加载一次后常驻 L1，跨所有迭代零重复搬运' }
        ]},
        { id: 'lt.mat20', space: 'Mat', group: 'Mat · L1', slot: 'mat_20 (Ping)', addr: '@4K · 32K', fromBuf: 'b.Mat', bars: [
          { label: 'qk_k_page (S0)', objId: 'val.qk_k_page', startUs: 6.0, endUs: 20.5, note: 'Iter0 Ping 预取并供 QK 消费' },
          { label: 'qk_k_page (S0·Iter2)', objId: 'val.qk_k_page', startUs: 26.0, endUs: 40.5, note: '释放后下一轮 Ping 复用同一偏移' }
        ]},
        { id: 'lt.mat21', space: 'Mat', group: 'Mat · L1', slot: 'mat_21 (Pong)', addr: '@36K · 32K', fromBuf: 'b.Mat', bars: [
          { label: 'qk_k_page_1 (S1)', objId: 'val.qk_k_page', startUs: 14.5, endUs: 31.0, note: '14.5–20.5 μs 与 Ping 时间重叠，必须乒乓隔离' },
          { label: 'k_tail', objId: 'val.qk_k_page', startUs: 35.0, endUs: 45.5, note: '尾块复写 mat_21' }
        ]},
        { id: 'lt.matpv', space: 'Mat', group: 'Mat · L1', slot: 'pv_p + pv_v', addr: '@68K · 136K', fromBuf: 'b.Mat', bars: [
          { label: 'v_page[0..3] + prob[0..3] (Pinned)', objId: 'val.transfer_ws', startUs: 15.0, endUs: 44.0, note: 'Pinned 跨步常驻 L1，供 PV 连续累加' }
        ]},
        { id: 'lt.r23', space: 'Right', group: 'Right · L0B', slot: 'right_23 (Ping)', addr: '@0K · 32K', fromBuf: 'b.Right', bars: [
          { label: 'qk_k_Right (S0)', objId: 'val.qk_k_page', startUs: 8.5, endUs: 16.0, note: 'Iter0 QK 右矩阵' },
          { label: 'v0/v2_Right', objId: 'val.transfer_ws', startUs: 20.5, endUs: 28.0, note: 'PV 阶段复用 L0B Ping' },
          { label: 'qk_k_Right (S0)', objId: 'val.qk_k_page', startUs: 31.5, endUs: 39.0, note: 'Iter2 QK 右矩阵复用' }
        ]},
        { id: 'lt.r26', space: 'Right', group: 'Right · L0B', slot: 'right_26 (Pong)', addr: '@32K · 32K', fromBuf: 'b.Right', bars: [
          { label: 'qk_k_Right (S1)', objId: 'val.qk_k_page', startUs: 13.5, endUs: 22.5, note: '与 Ping 交错重叠，隐藏 L1→L0B 搬运延迟' },
          { label: 'v1/v3_Right', objId: 'val.transfer_ws', startUs: 26.5, endUs: 36.0, note: 'PV 阶段复用 L0B Pong' }
        ]},
        { id: 'lt.l22', space: 'Left', group: 'Left · L0A', slot: 'left_22 / 25', addr: '@0..4K · 8K', fromBuf: 'b.Left', bars: [
          { label: 'q_Left (S0)', objId: 'val.q_tile', startUs: 8.5, endUs: 17.5, note: 'L0A Ping 槽' },
          { label: 'q_Left (S1)', objId: 'val.q_tile', startUs: 16.5, endUs: 29.0, note: 'L0A Pong 槽' },
          { label: 'q_Left (S0)', objId: 'val.q_tile', startUs: 31.5, endUs: 42.0, note: 'Iter2 复用 L0A' }
        ]},
        { id: 'lt.acc24', space: 'Acc', group: 'Acc · L0C', slot: 'acc_24 (9→1)', addr: '@0K · 8K', fromBuf: 'b.Acc', bars: [
          { label: 'qk_score', objId: 'val.qk_score_page', startUs: 10.0, endUs: 15.5, note: 'Iter0 QK 累加' },
          { label: 'pv0..3', objId: 'val.qk_score_page', startUs: 21.0, endUs: 27.5, note: '时间不重叠，安全复用 acc_24' },
          { label: 'qk_score', objId: 'val.qk_score_page', startUs: 30.0, endUs: 35.5, note: 'Iter1 QK 复用 acc_24' },
          { label: 'pv0..3', objId: 'val.qk_score_page', startUs: 38.5, endUs: 44.5, note: 'Iter1 PV 复用 acc_24' }
        ]},
        { id: 'lt.v132', space: 'Vec', group: 'Vec · UB', slot: 'vec_132', addr: '@28K · 16K', fromBuf: 'b.Vec', bars: [
          { label: 'score_aiv', objId: 'val.score_aiv', startUs: 16.0, endUs: 22.0, note: 'FFTS 0 触发后读入 Softmax 输入' },
          { label: 'prob_aiv', objId: 'val.score_aiv', startUs: 23.0, endUs: 29.5, note: '原地覆盖复用 vec_132' },
          { label: 'ctx_out', objId: 'val.o_acc', startUs: 38.0, endUs: 46.5, note: '最终写回阶段复用 vec_132' }
        ]},
        { id: 'lt.v133', space: 'Vec', group: 'Vec · UB', slot: 'vec_133', addr: '@44K · 16K', fromBuf: 'b.Vec', bars: [
          { label: 'k_raw (S0)', objId: 'val.k_raw', startUs: 0.8, endUs: 6.2, note: 'Phase 0 RoPE 消费完即释放' },
          { label: 'score_scaled', objId: 'val.score_aiv', startUs: 16.5, endUs: 23.5, note: '跨阶段时间错峰复用 vec_133' },
          { label: 'prob_bf16', objId: 'val.score_aiv', startUs: 33.5, endUs: 41.0, note: 'Iter1 Softmax 输出复用' }
        ]},
        { id: 'lt.v149', space: 'Vec', group: 'Vec · UB', slot: 'vec_149', addr: '@60K · 16K', fromBuf: 'b.Vec', bars: [
          { label: 'k_raw_1 (S1)', objId: 'val.k_raw', startUs: 2.5, endUs: 8.5, note: '2.5–6.2 μs 与 S0 重叠，独立占 vec_149' },
          { label: 'score_filled', objId: 'val.score_aiv', startUs: 19.0, endUs: 26.0, note: '跨阶段复用 vec_149' },
          { label: 'pv_aiv', objId: 'val.o_acc', startUs: 29.5, endUs: 39.5, note: 'PV 结果搬入 UB 累加复用' }
        ]},
        { id: 'lt.v119', space: 'Vec', group: 'Vec · UB', slot: 'vec_119', addr: '@24K · 4K', fromBuf: 'b.Vec', bars: [
          { label: 'o_iter (循环同址常驻)', objId: 'val.o_acc', startUs: 6.0, endUs: 46.5, note: '跨迭代累加状态，全程独占 4K' }
        ]},
        { id: 'lt.vrest', space: 'Vec', group: 'Vec · UB', slot: 'vec_105..88', addr: '@0..24K', fromBuf: 'b.Vec', bars: [
          { label: 'cos_tile / sin / pad (常驻)', objId: 'val.k_raw', startUs: 0.5, endUs: 46.5, note: '常量与掩码常驻 UB 低地址区' }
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
    worldW: 3640,
    worldH: 540,
    stages: CSA_STAGES,
    zones: [
      { x: 24, y: 18, kicker: 'OBJECT ① · COMPUTE GRAPH', title: '纵向计算图' },
      { x: 332, y: 18, kicker: 'OBJECT ① · GLOBAL TENSOR', title: '全局 DDR Tensor' },
      { x: 650, y: 18, kicker: 'OBJECT ① · ON-CHIP TILE', title: '切分后的片上 Tile' },
      { x: 1088, y: 18, kicker: 'PIPELINE · P30', title: '双缓冲裂变 (Ping / Pong)' },
      { x: 1426, y: 18, kicker: 'OBJECT ② · MEMORY PLANNING', title: '内存分配与复用 (53 → 12 MemRef)' },
      { x: 2110, y: 18, kicker: 'OBJECT ③ · ON-CHIP SRAM', title: 'AIV UB 物理缓冲池 (P36)' },
      { x: 2784, y: 18, kicker: 'RUNTIME · EXECUTION TIMELINE (MOCK)', title: '硬件 Buffer 执行期内存生命周期 (时间 μs × 硬件 Buffer)' }
    ],
    tensorBox: {
      x: 332, y: 58, w: 264, baseH: 450,
      title: 'DDR / GM 全局张量 (切分源)'
    },
    tensorNodes: [
      { id: 'cg.oi', objId: 'csa.m_oi', x: 344, y: 108, w: 240, h: 72, title: 'sparse_blk_oi', shape: '[48, B, 512] FP32', mem: 'DDR 稀疏候选块', sliceCell: [0, 0] },
      { id: 'cg.sink', objId: 'csa.m_oi', x: 344, y: 204, w: 240, h: 70, title: 'attn_sink', shape: '[48, 16, 512] FP32', mem: 'DDR Sink 偏置', sliceCell: [1, 1] },
      { id: 'cg.rope', objId: 'csa.m_rot', x: 344, y: 298, w: 240, h: 72, title: 'rope_cos_sin', shape: '[4096, 64] FP32', mem: 'DDR 旋转编码表', sliceCell: [2, 2] },
      { id: 'cg.win', objId: 'csa.attn_win', x: 344, y: 396, w: 240, h: 78, title: 'attention_window', shape: '[48, 16, 512] BF16', mem: 'GM 跨卡发布窗口', sliceCell: [3, 1] }
    ],
    pipeBox: {
      x: 1088, y: 58, w: 282, baseH: 450,
      title: '1 → 2 流水克隆 · 乒乓隔离'
    },
    memPlanBox: {
      x: 1426, y: 58, w: 632, baseH: 450,
      dividerX: 1732,
      leftTitle: 'P33 初始分配 · 53 MemRef',
      rightTitle: 'P35 复用收敛 · 12 MemRef'
    },
    dagStages: [
      { id: 'cds.main', title: 'decode_csa · pl.spmd(48)', x: 20, y: 118, w: 274, h: 326 }
    ],
    dagNodes: [
      { id: 'cd.in', x: 38, y: 58, w: 238, h: 42, nodeType: 'state', title: 'sparse_blk_oi · attn_sink', sub: 'pl.Tensor (DDR)', objId: 'csa.m_oi', objIds: [] },
      { id: 'cd.qk', x: 38, y: 152, w: 238, h: 48, nodeType: 'op', icon: 'attention', core: 'MIX', title: 'qk_pv_spmd', sub: 'sparse attention blocks', objId: 'csa.m_oi', objIds: ['csa.m_oi'] },
      { id: 'cd.merge', x: 38, y: 256, w: 238, h: 48, nodeType: 'op', icon: 'compress', core: 'AIV', title: 'csa_merge_pack_publish', sub: 'pl.spmd(48) · merge + rope', objId: 'csa.m_oi', objIds: ['csa.m_oi', 'csa.m_rot', 'csa.attn_win'] },
      { id: 'cd.a2a', x: 38, y: 360, w: 238, h: 48, nodeType: 'op', icon: 'norm', core: 'HCCL', title: 'o_group_a2a', sub: 'exchange_window · fence', objId: 'csa.attn_win', objIds: ['csa.attn_win'] },
      { id: 'cd.out', x: 38, y: 462, w: 238, h: 42, nodeType: 'tensor', title: 'attention_window', sub: 'pld.DistributedTensor', objId: 'csa.attn_win', objIds: ['csa.attn_win'] }
    ],
    dagEdges: [
      { from: 'cd.in', to: 'cd.qk', label: '' },
      { from: 'cd.qk', to: 'cd.merge', label: '' },
      { from: 'cd.merge', to: 'cd.a2a', label: 'system.fence' },
      { from: 'cd.a2a', to: 'cd.out', label: '' }
    ],
    dagToValueLinks: [
      { from: 'cd.qk', to: 'cg.oi', objId: 'csa.m_oi', space: 'Vec' },
      { from: 'cd.merge', to: 'cg.oi', objId: 'csa.m_oi', space: 'Vec' },
      { from: 'cd.merge', to: 'cg.sink', objId: 'csa.m_oi', space: 'Vec' },
      { from: 'cd.merge', to: 'cg.rope', objId: 'csa.m_rot', space: 'Vec' },
      { from: 'cd.a2a', to: 'cg.win', objId: 'csa.attn_win', space: 'Vec' }
    ],
    tensorToTileLinks: [
      { from: 'cg.oi', to: 'cc.m', objId: 'csa.m_oi', space: 'Vec', sliceLabel: 'spmd/48' },
      { from: 'cg.sink', to: 'cc.s', objId: 'csa.m_oi', space: 'Vec', sliceLabel: 'slice' },
      { from: 'cg.rope', to: 'cc.r', objId: 'csa.m_rot', space: 'Vec', sliceLabel: 'extract' },
      { from: 'cg.win', to: 'cc.p', objId: 'csa.attn_win', space: 'Vec', sliceLabel: 'put×2' }
    ],
    kernels: [
      { id: 'k.csa', title: 'AIV × 48 · csa_merge_pack_publish', x: 650, y: 58, w: 392, h: 450 }
    ],
    computeNodes: [
      { id: 'cc.m', objId: 'csa.m_oi', x: 664, y: 102, w: 364, h: 82, opChain: 'load(sparse_oi) → mul → add', valName: 'm_cur_oi', shape: '[16,512] FP32 · 32K', space: 'Vec', splitAtStep2: true },
      { id: 'cc.s', objId: 'csa.m_oi', x: 664, y: 200, w: 364, h: 78, opChain: 'load(sink) → div → cast(BF16)', valName: 'n_full', shape: '[16,512] FP32 · 32K', space: 'Vec', splitAtStep2: false },
      { id: 'cc.r', objId: 'csa.m_rot', x: 664, y: 294, w: 364, h: 82, opChain: 'extract(64) → gather → rope', valName: 'm_rope', shape: '[16,64] FP32', space: 'Vec', splitAtStep2: false },
      { id: 'cc.p', objId: 'csa.attn_win', x: 664, y: 392, w: 364, h: 88, opChain: 'assemble×16 → put×2 → Fence', valName: 'tput_stage', shape: '64K Staging', space: 'Vec', splitAtStep2: false }
    ],
    pipeNodes: [
      { id: 'cp.m0', objId: 'csa.m_oi', x: 1104, y: 102, w: 250, h: 36, kind: 'ping', title: 'm_cur_oi (S0)', tag: 'Ping', twinGroup: 'cm' },
      { id: 'cp.m1', objId: 'csa.m_oi', x: 1104, y: 144, w: 250, h: 36, kind: 'pong', title: 'm_cur_oi_1 (S1)', tag: 'Pong', twinGroup: 'cm' },
      { id: 'cp.s', objId: 'csa.m_oi', x: 1104, y: 214, w: 250, h: 46, kind: 'pass', title: 'n_full', tag: '1× 透传' },
      { id: 'cp.r', objId: 'csa.m_rot', x: 1104, y: 310, w: 250, h: 46, kind: 'pass', title: 'm_rope', tag: '1× 透传' },
      { id: 'cp.p0', objId: 'csa.attn_win', x: 1104, y: 394, w: 250, h: 36, kind: 'ping', title: 'tput_stage (S0)', tag: 'Ping', twinGroup: 'cp' },
      { id: 'cp.p1', objId: 'csa.attn_win', x: 1104, y: 436, w: 250, h: 36, kind: 'pong', title: 'tput_stage_1 (S1)', tag: 'Pong', twinGroup: 'cp' }
    ],
    rawNodes: [
      { id: 'cr.s0', objId: 'csa.m_oi', x: 1446, y: 104, w: 250, h: 66, space: 'Vec', title: 'm_cur_oi', meta: '8 MemRef · 144K · Vec', overflow: true },
      { id: 'cr.s1', objId: 'csa.m_rot', x: 1446, y: 184, w: 250, h: 66, space: 'Vec', title: 'm_rope', meta: '2 MemRef · 112K · Vec', overflow: true },
      { id: 'cr.acc', objId: 'csa.m_oi', x: 1446, y: 264, w: 250, h: 66, space: 'Vec', title: 'm_oi', meta: '2 MemRef · 96K · Vec', overflow: false },
      { id: 'cr.st', objId: 'csa.m_rot', x: 1446, y: 344, w: 250, h: 58, space: 'Vec', title: 'm_mi', meta: '39 MemRef · 6.2K · Vec', overflow: false },
      { id: 'cr.put', objId: 'csa.attn_win', x: 1446, y: 416, w: 250, h: 72, space: 'Vec', title: 'tput_stage', meta: '2 MemRef · 128K 超限!', overflow: true }
    ],
    mergeNodes: [
      { id: 'cm.15', objId: 'csa.m_oi', x: 1768, y: 104, w: 270, h: 66, space: 'Vec', title: 'm_cur_oi', rule: '→ vec_15 (32K) · 10→1 串行' },
      { id: 'cm.18', objId: 'csa.m_rot', x: 1768, y: 184, w: 270, h: 66, space: 'Vec', title: 'm_rope', rule: '→ vec_18 (32K) · 7→1 复用' },
      { id: 'cm.27', objId: 'csa.m_oi', x: 1768, y: 264, w: 270, h: 66, space: 'Vec', title: 'm_oi', rule: '→ vec_27 (32K) · 6→1 主槽' },
      { id: 'cm.sm', objId: 'csa.m_rot', x: 1768, y: 344, w: 270, h: 58, space: 'Vec', title: 'm_mi', rule: '→ vec_17..53 (1K) · 常驻' },
      { id: 'cm.66', objId: 'csa.attn_win', x: 1768, y: 416, w: 270, h: 72, space: 'Vec', title: 'tput_stage', rule: '→ vec_66 (64K) · 2→1 共享' }
    ],
    buffers: [
      {
        id: 'cb.Vec', objId: 'csa.buf.vec', name: 'Vec · UB 统一缓冲', space: 'Vec',
        x: 2110, y: 58, w: 606, h: 450,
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
      x: 2784, y: 58, w: 830, h: 450,
      labelW: 152,
      totalUs: 24,
      summary: 'Mock 执行时间轴 · 总耗时 24.0 μs (AIV × 48 归并发布)',
      ticks: ['0 μs', '4 μs', '8 μs', '12 μs', '16 μs', '20 μs', '24 μs'],
      lanes: [
        { id: 'clt.15', space: 'Vec', group: 'Vec · UB', slot: 'vec_15', addr: '@0K · 32K', fromBuf: 'cb.Vec', bars: [
          { label: 'm_cur_oi (S0)', objId: 'csa.m_oi', startUs: 0.8, endUs: 8.2, note: 'Stage 0:0 稀疏块归并' },
          { label: 'weighted', objId: 'csa.m_oi', startUs: 9.0, endUs: 13.5, note: '同槽覆盖复用 vec_15' },
          { label: 'n_full_bf16', objId: 'csa.m_oi', startUs: 14.8, endUs: 20.5, note: '归一化输出复用 vec_15' }
        ]},
        { id: 'clt.18', space: 'Vec', group: 'Vec · UB', slot: 'vec_18', addr: '@32K · 32K', fromBuf: 'cb.Vec', bars: [
          { label: 'm_cur_oi_1 (S1)', objId: 'csa.m_oi', startUs: 5.0, endUs: 12.5, note: '5.0–8.2 μs 与 S0 重叠，独立占 vec_18' },
          { label: 'm_rope / m_rot', objId: 'csa.m_rot', startUs: 13.8, endUs: 20.0, note: '尾部 RoPE 复用 vec_18' }
        ]},
        { id: 'clt.27', space: 'Vec', group: 'Vec · UB', slot: 'vec_27', addr: '@64K · 32K', fromBuf: 'cb.Vec', bars: [
          { label: 'm_oi (循环累加主槽)', objId: 'csa.m_oi', startUs: 1.8, endUs: 16.0, note: '跨块归并累加状态' },
          { label: 'n_full', objId: 'csa.m_oi', startUs: 16.6, endUs: 21.5, note: '就地归一化复用 vec_27' }
        ]},
        { id: 'clt.sm', space: 'Vec', group: 'Vec · UB', slot: 'vec_17..53', addr: '@96K · 1K', fromBuf: 'cb.Vec', bars: [
          { label: 'm_mi / m_li / cos·sin (常驻)', objId: 'csa.m_rot', startUs: 0.5, endUs: 23.2, note: '标量统计与旋转表全程常驻' }
        ]},
        { id: 'clt.66', space: 'Vec', group: 'Vec · UB', slot: 'vec_66', addr: '@97K · 64K', fromBuf: 'cb.Vec', bars: [
          { label: 'tput_stage (S0)', objId: 'csa.attn_win', startUs: 15.2, endUs: 19.2, note: '跨卡 Put 第 1 批发布' },
          { label: 'tput_stage_1 (S1)', objId: 'csa.attn_win', startUs: 19.8, endUs: 23.6, note: 'GM Fence 后安全复写同一 64K 槽' }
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
