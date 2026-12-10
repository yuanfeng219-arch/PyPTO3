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
      { from: 'd.aiv_pre', to: 'g.kproj', objId: 'val.k_raw', space: 'Vec', dir: 'read' },
      { from: 'd.aiv_pre', to: 'g.rope', objId: 'val.k_raw', space: 'Vec', dir: 'read' },
      { from: 'd.aic_main', to: 'g.q2d', objId: 'val.q_tile', space: 'Mat', dir: 'read' },
      { from: 'd.aic_main', to: 'g.kcache', objId: 'val.qk_k_page', space: 'Right', dir: 'read' },
      { from: 'd.aic_main', to: 'g.vcache', objId: 'val.transfer_ws', space: 'Mat', dir: 'read' },
      { from: 'd.aic_main', to: 'g.score', objId: 'val.qk_score_page', space: 'Acc', dir: 'write' },
      { from: 'd.aiv_main', to: 'g.score', objId: 'val.score_aiv', space: 'Vec', dir: 'read' },
      { from: 'd.aiv_main', to: 'g.out2d', objId: 'val.o_acc', space: 'Vec', dir: 'write' }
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
      { id: 'c.q', srcDag: 'd.aic_main', objId: 'val.q_tile', x: 664, y: 96, w: 364, h: 62, originKind: 'slice', originName: 'q2d', originShape: '[80, 128] DDR', transformLabel: '✂ 切片 Load', opChain: 'load(q2d) → move(Left)', valName: 'q_tile', shape: '[16,128] BF16', space: 'Mat', splitAtStep2: true },
      { id: 'c.k', srcDag: 'd.aic_main', objId: 'val.qk_k_page', x: 664, y: 170, w: 364, h: 62, originKind: 'slice', originName: 'key_cache_bsnd', originShape: '[C_rows, 1024] DDR', transformLabel: '✂ paged 切页', opChain: 'load(K) → transpose → move(R)', valName: 'qk_k_page', shape: '[128,128] BF16', space: 'Right', splitAtStep2: true },
      { id: 'c.pv', srcDag: 'd.aic_main', objId: 'val.transfer_ws', x: 664, y: 244, w: 364, h: 62, originKind: 'slice', originName: 'value_cache_bsnd', originShape: '[C_rows, 1024] DDR', transformLabel: '✂ paged×4', opChain: 'load(V×4)', valName: 'v_page', shape: '[128,128] BF16 · Pinned', space: 'Mat', splitAtStep2: false },
      { id: 'c.mma', srcDag: 'd.aic_main', objId: 'val.qk_score_page', x: 664, y: 318, w: 364, h: 60, originKind: 'derived', originName: '片上新生成 (AIC)', originShape: 'q_tile × qk_k_page', transformLabel: '⚡ matmul 产出', opChain: 'matmul(QK) + matmul_acc(PV)', valName: 'qk_score', shape: '[16,128] FP32', space: 'Acc', splitAtStep2: false },

      { id: 'c.smx', srcDag: 'd.aiv_main', objId: 'val.score_aiv', x: 664, y: 452, w: 364, h: 66, originKind: 'slice', originName: 'score_transfer', originShape: '[1152, 512] GM', transformLabel: '✂ 切片 Load', opChain: 'load(score) → fillpad → softmax', valName: 'score_aiv', shape: '[8,512] FP32', space: 'Vec', splitAtStep2: false },
      { id: 'c.rope', srcDag: 'd.aiv_pre', objId: 'val.k_raw', x: 664, y: 534, w: 364, h: 66, originKind: 'slice', originName: 'k_proj / q_proj', originShape: '[2, 1024] DDR', transformLabel: '✂ 按head切片', opChain: 'muls → row_sum → rope → cast', valName: 'k_raw', shape: '[8,128] FP32', space: 'Vec', splitAtStep2: true },
      { id: 'c.out', srcDag: 'd.aiv_main', objId: 'val.o_acc', x: 664, y: 616, w: 364, h: 66, originKind: 'store', originName: '片上累加 → out2d', originShape: '迭代累加后写回 DDR', transformLabel: '↑ 累加写回', opChain: 'init(o) → mul_add(pv)', valName: 'o_iter', shape: '[8,128] FP32 · 携带', space: 'Vec', splitAtStep2: false },
      { id: 'c.pad', srcDag: 'd.aiv_pre', objId: 'val.k_raw', x: 664, y: 698, w: 364, h: 52, originKind: 'slice', originName: 'rope_cos / sin', originShape: '[4096, 128] DDR', transformLabel: '✂ 切片常驻', opChain: 'load(cos/sin) + full(pad)', valName: 'cos_tile', shape: '[8,128] BF16 · 常驻', space: 'Vec', splitAtStep2: false }
    ],
    pipeNodes: [
      { id: 'p.q0', srcDag: 'd.aic_main', fromTile: 'q_tile', objId: 'val.q_tile', x: 1104, y: 96, w: 250, h: 30, kind: 'ping', title: 'q_tile (S0)', tag: 'Ping', twinGroup: 'q' },
      { id: 'p.q1', srcDag: 'd.aic_main', fromTile: 'q_tile', objId: 'val.q_tile', x: 1104, y: 130, w: 250, h: 30, kind: 'pong', title: 'q_tile_1 (S1)', tag: 'Pong', twinGroup: 'q' },

      { id: 'p.k0', srcDag: 'd.aic_main', fromTile: 'qk_k_page', objId: 'val.qk_k_page', x: 1104, y: 170, w: 250, h: 30, kind: 'ping', title: 'qk_k_page (S0)', tag: 'Ping', twinGroup: 'k' },
      { id: 'p.k1', srcDag: 'd.aic_main', fromTile: 'qk_k_page', objId: 'val.qk_k_page', x: 1104, y: 204, w: 250, h: 30, kind: 'pong', title: 'qk_k_page_1 (S1)', tag: 'Pong', twinGroup: 'k' },

      { id: 'p.pv', srcDag: 'd.aic_main', fromTile: 'v_page', objId: 'val.transfer_ws', x: 1104, y: 256, w: 250, h: 38, kind: 'pass', title: 'v_page', tag: '1× 透传' },
      { id: 'p.mma', srcDag: 'd.aic_main', fromTile: 'qk_score', objId: 'val.qk_score_page', x: 1104, y: 328, w: 250, h: 38, kind: 'pass', title: 'qk_score', tag: '1× 透传' },

      { id: 'p.smx', srcDag: 'd.aiv_main', fromTile: 'score_aiv', objId: 'val.score_aiv', x: 1104, y: 464, w: 250, h: 38, kind: 'pass', title: 'score_aiv', tag: '1× 透传' },

      { id: 'p.r0', srcDag: 'd.aiv_pre', fromTile: 'k_raw', objId: 'val.k_raw', x: 1104, y: 526, w: 250, h: 32, kind: 'ping', title: 'k_raw (S0)', tag: 'Ping', twinGroup: 'r' },
      { id: 'p.r1', srcDag: 'd.aiv_pre', fromTile: 'k_raw', objId: 'val.k_raw', x: 1104, y: 562, w: 250, h: 32, kind: 'pong', title: 'k_raw_1 (S1)', tag: 'Pong', twinGroup: 'r' },

      { id: 'p.out', srcDag: 'd.aiv_main', fromTile: 'o_iter', objId: 'val.o_acc', x: 1104, y: 628, w: 250, h: 38, kind: 'pass', title: 'o_iter', tag: '1× 携带' },
      { id: 'p.pad', srcDag: 'd.aiv_pre', fromTile: 'cos_tile', objId: 'val.k_raw', x: 1104, y: 704, w: 250, h: 38, kind: 'pass', title: 'cos_tile', tag: '1× 常驻' }
    ],
    rawNodes: [
      { id: 'r.mat19', srcDag: 'd.aic_main', objId: 'val.q_tile', x: 1446, y: 98, w: 250, h: 42, space: 'Mat', title: 'q_tile', meta: '1 MemRef · 4K · Mat', overflow: false },
      { id: 'r.mat20', srcDag: 'd.aic_main', objId: 'val.qk_k_page', x: 1446, y: 148, w: 250, h: 42, space: 'Mat', title: 'qk_k_page', meta: '5 MemRef · 160K · Mat', overflow: false },
      { id: 'r.matpv', srcDag: 'd.aic_main', objId: 'val.transfer_ws', x: 1446, y: 198, w: 250, h: 42, space: 'Mat', title: 'v_page', meta: '2 MemRef · 136K · Mat', overflow: false },
      { id: 'r.left', srcDag: 'd.aic_main', objId: 'val.q_tile', x: 1446, y: 248, w: 250, h: 42, space: 'Left', title: 'q_tile_Left', meta: '13 MemRef · 52K · Left', overflow: false },
      { id: 'r.right', srcDag: 'd.aic_main', objId: 'val.qk_k_page', x: 1446, y: 298, w: 250, h: 42, space: 'Right', title: 'qk_k_Right', meta: '15 MemRef · 480K 超限!', overflow: true },
      { id: 'r.acc', srcDag: 'd.aic_main', objId: 'val.qk_score_page', x: 1446, y: 348, w: 250, h: 42, space: 'Acc', title: 'qk_score', meta: '9 MemRef · 72K · Acc', overflow: false },

      { id: 'r.v_smx', srcDag: 'd.aiv_main', objId: 'val.score_aiv', x: 1446, y: 452, w: 250, h: 52, space: 'Vec', title: 'score_aiv', meta: '10 MemRef · 140K · Vec', overflow: true },
      { id: 'r.v_rope', srcDag: 'd.aiv_pre', objId: 'val.k_raw', x: 1446, y: 516, w: 250, h: 52, space: 'Vec', title: 'k_raw', meta: '78 MemRef · 296K 超限!', overflow: true },
      { id: 'r.v_carry', srcDag: 'd.aiv_main', objId: 'val.o_acc', x: 1446, y: 580, w: 250, h: 52, space: 'Vec', title: 'o_iter', meta: '2 MemRef · 16K · Vec', overflow: false },
      { id: 'r.v_red', srcDag: 'd.aiv_main', objId: 'val.score_aiv', x: 1446, y: 644, w: 250, h: 52, space: 'Vec', title: 'row_max', meta: '36 MemRef · 48K · Vec', overflow: false },
      { id: 'r.v_pad', srcDag: 'd.aiv_pre', objId: 'val.k_raw', x: 1446, y: 708, w: 250, h: 46, space: 'Vec', title: 'cos_tile', meta: '8 MemRef · 18K · Vec', overflow: false }
    ],
    mergeNodes: [
      { id: 'm.mat19', srcDag: 'd.aic_main', objId: 'val.q_tile', x: 1768, y: 98, w: 270, h: 42, space: 'Mat', title: 'q_tile', rule: '→ mat_19 (4K) · 1→1 常驻' },
      { id: 'm.mat20', srcDag: 'd.aic_main', objId: 'val.qk_k_page', x: 1768, y: 148, w: 270, h: 42, space: 'Mat', title: 'qk_k_page', rule: '→ mat_20/21 (2×32K) · 5→2' },
      { id: 'm.matpv', srcDag: 'd.aic_main', objId: 'val.transfer_ws', x: 1768, y: 198, w: 270, h: 42, space: 'Mat', title: 'v_page', rule: '→ pv_v_l1 (136K) · Pinned' },
      { id: 'm.left', srcDag: 'd.aic_main', objId: 'val.q_tile', x: 1768, y: 248, w: 270, h: 42, space: 'Left', title: 'q_tile_Left', rule: '→ left_22/25 (2×4K) · 13→2' },
      { id: 'm.right', srcDag: 'd.aic_main', objId: 'val.qk_k_page', x: 1768, y: 298, w: 270, h: 42, space: 'Right', title: 'qk_k_Right', rule: '→ right_23/26 (2×32K) · 15→2' },
      { id: 'm.acc', srcDag: 'd.aic_main', objId: 'val.qk_score_page', x: 1768, y: 348, w: 270, h: 42, space: 'Acc', title: 'qk_score', rule: '→ acc_24 (8K) · 9→1 全共享' },

      { id: 'm.v132', srcDag: 'd.aiv_main', objId: 'val.score_aiv', x: 1768, y: 452, w: 270, h: 52, space: 'Vec', title: 'score_aiv', rule: '→ vec_132 (16K) · 18→1 串行' },
      { id: 'm.v133', srcDag: 'd.aiv_pre', objId: 'val.k_raw', x: 1768, y: 516, w: 270, h: 52, space: 'Vec', title: 'k_raw (stage 0)', rule: '→ vec_133 (16K) · 36→1 复用' },
      { id: 'm.v149', srcDag: 'd.aiv_pre', objId: 'val.k_raw', x: 1768, y: 580, w: 270, h: 52, space: 'Vec', title: 'k_raw (stage 1)', rule: '→ vec_149 (16K) · 30→1 复用' },
      { id: 'm.v119', srcDag: 'd.aiv_main', objId: 'val.o_acc', x: 1768, y: 644, w: 270, h: 52, space: 'Vec', title: 'o_iter', rule: '→ vec_119 (4K) · 2→1 同址' },
      { id: 'm.vrest', srcDag: 'd.aiv_pre', objId: 'val.k_raw', x: 1768, y: 708, w: 270, h: 46, space: 'Vec', title: 'cos_tile', rule: '→ vec_105..88 (42K) · 常驻' }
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
      { id: 'cg.oi', objId: 'csa.m_oi', x: 344, y: 108, w: 240, h: 72, title: 'sparse_blk_oi', shape: '[48, B, 512] FP32', mem: 'DDR 稀疏候选块', sliceCell: [0, 0], sliceHint: '✂ 48核切分 → m_cur_oi [16,512]' },
      { id: 'cg.sink', objId: 'csa.m_oi', x: 344, y: 204, w: 240, h: 70, title: 'attn_sink', shape: '[48, 16, 512] FP32', mem: 'DDR Sink 偏置', sliceCell: [1, 1], sliceHint: '✂ 按核切分 → n_full [16,512]' },
      { id: 'cg.rope', objId: 'csa.m_rot', x: 344, y: 298, w: 240, h: 72, title: 'rope_cos_sin', shape: '[4096, 64] FP32', mem: 'DDR 旋转编码表', sliceCell: [2, 2], sliceHint: '✂ extract(64) → m_rope [16,64]' },
      { id: 'cg.win', objId: 'csa.attn_win', x: 344, y: 396, w: 240, h: 78, title: 'attention_window', shape: '[48, 16, 512] BF16', mem: 'GM 跨卡发布窗口', sliceCell: [3, 1], sliceHint: '↑ 接收 tput_stage 分片写入' }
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
      { id: 'cds.main', title: 'decode_csa.py · csa_merge_pack_publish (L397)', x: 20, y: 112, w: 274, h: 336 }
    ],
    dagNodes: [
      { id: 'cd.in', x: 38, y: 56, w: 238, h: 42, nodeType: 'state', title: 'sparse_blk_mi/li/oi · attn_sink', sub: 'decode_csa.py:L385', objId: 'csa.m_oi', objIds: [] },
      { id: 'cd.merge', x: 38, y: 138, w: 238, h: 44, nodeType: 'op', icon: 'compress', core: 'L420', title: 'pl.pipeline · exp', sub: 'm_oi = row_expand_mul + add', objId: 'csa.m_oi', objIds: ['csa.m_oi'] },
      { id: 'cd.norm', x: 38, y: 198, w: 238, h: 44, nodeType: 'op', icon: 'norm', core: 'L432', title: 'row_expand_div · cast', sub: 'attn_sink → n_full / n_bf16', objId: 'csa.m_oi', objIds: ['csa.m_oi'] },
      { id: 'cd.rope', x: 38, y: 258, w: 238, h: 44, nodeType: 'op', icon: 'rope', core: 'L438', title: 'gather · expand_mul', sub: 'm_rope → n_full_bf16 (concat)', objId: 'csa.m_rot', objIds: ['csa.m_rot'] },
      { id: 'cd.put', x: 38, y: 318, w: 238, h: 44, nodeType: 'op', icon: 'attention', core: 'L458', title: 'tensor.put · notify', sub: 'attention_grouped → window', objId: 'csa.attn_win', objIds: ['csa.attn_win'] },
      { id: 'cd.a2a', x: 38, y: 378, w: 238, h: 44, nodeType: 'op', icon: 'embedding', core: 'L479', title: 'o_group_a2a', sub: 'attention_window → local_flat', objId: 'csa.attn_win', objIds: ['csa.attn_win'] },
      { id: 'cd.out', x: 38, y: 462, w: 238, h: 42, nodeType: 'tensor', title: 'attention_local_flat', sub: 'pl.Tensor (BF16)', objId: 'csa.attn_win', objIds: ['csa.attn_win'] }
    ],
    dagEdges: [
      { from: 'cd.in', to: 'cd.merge', label: '' },
      { from: 'cd.merge', to: 'cd.norm', label: '' },
      { from: 'cd.norm', to: 'cd.rope', label: '' },
      { from: 'cd.rope', to: 'cd.put', label: '' },
      { from: 'cd.put', to: 'cd.a2a', label: 'publish_tid' },
      { from: 'cd.a2a', to: 'cd.out', label: '' }
    ],
    dagToValueLinks: [
      { from: 'cd.merge', to: 'cg.oi', objId: 'csa.m_oi', space: 'Vec', dir: 'read' },
      { from: 'cd.norm', to: 'cg.sink', objId: 'csa.m_oi', space: 'Vec', dir: 'read' },
      { from: 'cd.rope', to: 'cg.rope', objId: 'csa.m_rot', space: 'Vec', dir: 'read' },
      { from: 'cd.put', to: 'cg.win', objId: 'csa.attn_win', space: 'Vec', dir: 'write' }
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
      { id: 'cc.m', srcDag: 'cd.merge', objId: 'csa.m_oi', x: 664, y: 102, w: 364, h: 82, originKind: 'slice', originName: 'sparse_blk_oi', originShape: '[48, B, 512] DDR', transformLabel: '✂ spmd/48 切块', opChain: 'load(sparse_oi) → mul → add', valName: 'm_cur_oi', shape: '[16,512] FP32 · 32K', space: 'Vec', splitAtStep2: true },
      { id: 'cc.s', srcDag: 'cd.norm', objId: 'csa.m_oi', x: 664, y: 200, w: 364, h: 78, originKind: 'slice', originName: 'attn_sink', originShape: '[48, 16, 512] DDR', transformLabel: '✂ 切片 + 归一化', opChain: 'load(sink) → div → cast(BF16)', valName: 'n_full', shape: '[16,512] FP32 · 32K', space: 'Vec', splitAtStep2: false },
      { id: 'cc.r', srcDag: 'cd.rope', objId: 'csa.m_rot', x: 664, y: 294, w: 364, h: 82, originKind: 'slice', originName: 'rope_cos_sin', originShape: '[4096, 64] DDR', transformLabel: '✂ extract(64)', opChain: 'extract(64) → gather → rope', valName: 'm_rope', shape: '[16,64] FP32', space: 'Vec', splitAtStep2: false },
      { id: 'cc.p', srcDag: 'cd.put', objId: 'csa.attn_win', x: 664, y: 392, w: 364, h: 88, originKind: 'store', originName: '打包 → attention_win', originShape: 'assemble×16 写回 GM', transformLabel: '↑ 打包写回', opChain: 'assemble×16 → put×2 → Fence', valName: 'tput_stage', shape: '64K Staging', space: 'Vec', splitAtStep2: false }
    ],
    pipeNodes: [
      { id: 'cp.m0', srcDag: 'cd.merge', fromTile: 'm_cur_oi', objId: 'csa.m_oi', x: 1104, y: 102, w: 250, h: 36, kind: 'ping', title: 'm_cur_oi (S0)', tag: 'Ping', twinGroup: 'cm' },
      { id: 'cp.m1', srcDag: 'cd.merge', fromTile: 'm_cur_oi', objId: 'csa.m_oi', x: 1104, y: 144, w: 250, h: 36, kind: 'pong', title: 'm_cur_oi_1 (S1)', tag: 'Pong', twinGroup: 'cm' },
      { id: 'cp.s', srcDag: 'cd.norm', fromTile: 'n_full', objId: 'csa.m_oi', x: 1104, y: 214, w: 250, h: 46, kind: 'pass', title: 'n_full', tag: '1× 透传' },
      { id: 'cp.r', srcDag: 'cd.rope', fromTile: 'm_rope', objId: 'csa.m_rot', x: 1104, y: 310, w: 250, h: 46, kind: 'pass', title: 'm_rope', tag: '1× 透传' },
      { id: 'cp.p0', srcDag: 'cd.put', fromTile: 'tput_stage', objId: 'csa.attn_win', x: 1104, y: 394, w: 250, h: 36, kind: 'ping', title: 'tput_stage (S0)', tag: 'Ping', twinGroup: 'cp' },
      { id: 'cp.p1', srcDag: 'cd.put', fromTile: 'tput_stage', objId: 'csa.attn_win', x: 1104, y: 436, w: 250, h: 36, kind: 'pong', title: 'tput_stage_1 (S1)', tag: 'Pong', twinGroup: 'cp' }
    ],
    rawNodes: [
      { id: 'cr.s0', srcDag: 'cd.merge', objId: 'csa.m_oi', x: 1446, y: 104, w: 250, h: 66, space: 'Vec', title: 'm_cur_oi', meta: '8 MemRef · 144K · Vec', overflow: true },
      { id: 'cr.s1', srcDag: 'cd.rope', objId: 'csa.m_rot', x: 1446, y: 184, w: 250, h: 66, space: 'Vec', title: 'm_rope', meta: '2 MemRef · 112K · Vec', overflow: true },
      { id: 'cr.acc', srcDag: 'cd.norm', objId: 'csa.m_oi', x: 1446, y: 264, w: 250, h: 66, space: 'Vec', title: 'm_oi', meta: '2 MemRef · 96K · Vec', overflow: false },
      { id: 'cr.st', srcDag: 'cd.rope', objId: 'csa.m_rot', x: 1446, y: 344, w: 250, h: 58, space: 'Vec', title: 'm_mi', meta: '39 MemRef · 6.2K · Vec', overflow: false },
      { id: 'cr.put', srcDag: 'cd.put', objId: 'csa.attn_win', x: 1446, y: 416, w: 250, h: 72, space: 'Vec', title: 'tput_stage', meta: '2 MemRef · 128K 超限!', overflow: true }
    ],
    mergeNodes: [
      { id: 'cm.15', srcDag: 'cd.merge', objId: 'csa.m_oi', x: 1768, y: 104, w: 270, h: 66, space: 'Vec', title: 'm_cur_oi', rule: '→ vec_15 (32K) · 10→1 串行' },
      { id: 'cm.18', srcDag: 'cd.rope', objId: 'csa.m_rot', x: 1768, y: 184, w: 270, h: 66, space: 'Vec', title: 'm_rope', rule: '→ vec_18 (32K) · 7→1 复用' },
      { id: 'cm.27', srcDag: 'cd.norm', objId: 'csa.m_oi', x: 1768, y: 264, w: 270, h: 66, space: 'Vec', title: 'm_oi', rule: '→ vec_27 (32K) · 6→1 主槽' },
      { id: 'cm.sm', srcDag: 'cd.rope', objId: 'csa.m_rot', x: 1768, y: 344, w: 270, h: 58, space: 'Vec', title: 'm_mi', rule: '→ vec_17..53 (1K) · 常驻' },
      { id: 'cm.66', srcDag: 'cd.put', objId: 'csa.attn_win', x: 1768, y: 416, w: 270, h: 72, space: 'Vec', title: 'tput_stage', rule: '→ vec_66 (64K) · 2→1 共享' }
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

  // ==================== CSA QK_PV SCENE (AIC + AIV MIXED) ====================
  const QK_PV_STAGES = [
    { step: 0, passIdx: 0, short: '1. 前端计算图', note: '稀疏 QK/PV 计算图，输入 ori_kv_flat / cmp_kv_flat / sparse_bias' },
    { step: 1, passIdx: 23, short: '2. 拆核与切分', note: '拆分为 qk_pv_aic (Cube) + qk_pv_aiv (Vector)，切出核内 Tile' },
    { step: 2, passIdx: 30, short: '3. 双缓冲裂变 (P30)', note: 'qk_q_tile 与 qk_kv 裂变为 L0A/L0B Ping/Pong 双缓冲' },
    { step: 3, passIdx: 33, short: '4. 初始分配 (53 MemRef)', note: 'L0B (400%)、L0C (125%)、UB (143%) 三处片上空间超限' },
    { step: 4, passIdx: 35, short: '5. 复用收敛 (→12 MemRef)', note: '53 → 12 MemRef（AIC 7 槽 + AIV 5 槽），消除全部溢出' },
    { step: 5, passIdx: 36, short: '6. 物理定址', note: '锁定 L1 @32K..192K、L0B @0..64K、L0C @0..64K、UB @32K..65K' }
  ];

  const QK_PV_SCENE = {
    worldW: 1710,
    worldH: 790,
    stages: QK_PV_STAGES,
    zones: [],
    dagStages: [
      { id: 'qds.plan', title: 'decode_sparse_attn_csa.py · L143', x: 20, y: 108, w: 274, h: 74 },
      { id: 'qds.qkpv', title: 'with pl.spmd(..., name_hint="qk_pv") · L208', x: 20, y: 196, w: 274, h: 432 },
      { id: 'qds.rope', title: 'name_hint="rope_cs" · L322', x: 20, y: 638, w: 274, h: 66 }
    ],
    dagNodes: [
      { id: 'qd.in', x: 38, y: 54, w: 238, h: 42, nodeType: 'state', title: 'q · ori_kv · cmp_kv · idx_topk', sub: 'sparse_attn_csa(L105)', objId: 'qp.kv_tile', objIds: [] },
      { id: 'qd.plan', x: 38, y: 130, w: 238, h: 42, nodeType: 'op', icon: 'norm', core: 'L143', title: 'build_valid_qk_plan', sub: 'sparse_bias · qk_order · mask', objId: 'qp.qk_scaled', objIds: ['qp.qk_scaled'] },

      { id: 'qd.gather', x: 38, y: 222, w: 238, h: 44, nodeType: 'op', icon: 'embedding', core: 'L254', title: 'pl.gather_row', sub: 'ori/cmp_kv → qk_kv (L1)', objId: 'qp.kv_tile', objIds: ['qp.kv_tile'] },
      { id: 'qd.qk', x: 38, y: 280, w: 238, h: 44, nodeType: 'op', icon: 'matmul', core: 'L285', title: 'pl.matmul (QK)', sub: 'qk_q_tile × qk_kvᵀ → qk_raw', objId: 'qp.qk_raw', objIds: ['qp.q_tile', 'qp.kv_tile', 'qp.qk_raw'] },
      { id: 'qd.bias', x: 38, y: 338, w: 238, h: 44, nodeType: 'op', icon: 'add', core: 'L286', title: 'mul · col_expand_add', sub: 'SOFTMAX_SCALE + qk_bias_row', objId: 'qp.qk_scaled', objIds: ['qp.qk_scaled'] },
      { id: 'qd.smx', x: 38, y: 396, w: 238, h: 44, nodeType: 'op', icon: 'softmax', core: 'L290', title: 'row_max · exp · sum', sub: '→ qk_mi, qk_li, qk_exp_bf16', objId: 'qp.qk_scaled', objIds: ['qp.qk_scaled'] },
      { id: 'qd.pv', x: 38, y: 454, w: 238, h: 44, nodeType: 'op', icon: 'attention', core: 'L296', title: 'pl.matmul (PV)', sub: 'qk_exp_bf16 × qk_kv → qk_oi', objId: 'qp.qk_raw', objIds: ['qp.kv_tile', 'qp.qk_raw'] },
      { id: 'qd.store', x: 38, y: 512, w: 238, h: 44, nodeType: 'op', icon: 'compress', core: 'L302', title: 'sparse_blk_mi/li/oi', sub: 'slice writeback (unroll 2)', objId: 'qp.qk_raw', objIds: ['qp.qk_raw'] },
      { id: 'qd.out', x: 52, y: 572, w: 210, h: 36, nodeType: 'mid', title: 'sparse_blk_mi · li · oi', sub: 'deps → qk_tid', objId: 'qp.qk_raw', objIds: ['qp.qk_raw'] },

      { id: 'qd.rope', x: 38, y: 654, w: 238, h: 40, nodeType: 'op', icon: 'rope', core: 'L322', title: 'rope_cs', sub: 'rope_cos_il · sin_signed', objId: 'qp.qk_scaled', objIds: [] },
      { id: 'qd.ret', x: 38, y: 716, w: 238, h: 42, nodeType: 'tensor', title: 'return (mi, li, oi, rope_cs)', sub: '→ csa_merge_pack_publish', objId: 'qp.qk_raw', objIds: ['qp.qk_raw'] }
    ],
    dagEdges: [
      { from: 'qd.in', to: 'qd.plan', label: '' },
      { from: 'qd.plan', to: 'qd.gather', label: 'qk_plan_tid' },
      { from: 'qd.gather', to: 'qd.qk', label: 'qk_kv' },
      { from: 'qd.qk', to: 'qd.bias', label: 'qk_raw' },
      { from: 'qd.bias', to: 'qd.smx', label: 'qk_scores' },
      { from: 'qd.smx', to: 'qd.pv', label: 'qk_exp_bf16' },
      { from: 'qd.pv', to: 'qd.store', label: 'qk_oi' },
      { from: 'qd.store', to: 'qd.out', label: '' },
      { from: 'qd.out', to: 'qd.rope', label: '' },
      { from: 'qd.rope', to: 'qd.ret', label: '' }
    ],
    dagToValueLinks: [
      { from: 'qd.plan', to: 'qg.bias', objId: 'qp.qk_scaled', space: 'Vec', dir: 'write' },
      { from: 'qd.gather', to: 'qg.kv', objId: 'qp.kv_tile', space: 'Right', dir: 'read' },
      { from: 'qd.qk', to: 'qg.q', objId: 'qp.q_tile', space: 'Mat', dir: 'read' },
      { from: 'qd.bias', to: 'qg.bias', objId: 'qp.qk_scaled', space: 'Vec', dir: 'read' },
      { from: 'qd.store', to: 'qg.oi', objId: 'qp.qk_raw', space: 'Acc', dir: 'write' }
    ],
    tensorNodes: [
      { id: 'qg.q', objId: 'qp.q_tile', x: 368, y: 112, w: 576, h: 66, title: 'q_proj_out', shape: '[T_DYN, 64, 512] BF16', mem: 'DDR Query Tensor', sliceCell: [0, 0], sliceHint: '✂ 按32行切为 qk_q_tile [32,512]' },
      { id: 'qg.kv', objId: 'qp.kv_tile', x: 368, y: 204, w: 576, h: 66, title: 'ori_kv_flat / cmp_kv_flat', shape: '[blk×32, 512] BF16', mem: 'DDR 稀疏 KV 缓存', sliceCell: [1, 1], sliceHint: '✂ gather 4块 → qk_kv [128,512]' },
      { id: 'qg.bias', objId: 'qp.qk_scaled', x: 368, y: 452, w: 576, h: 66, title: 'sparse_bias', shape: '[t_dim, 640] FP32', mem: 'DDR 稀疏偏置表', sliceCell: [2, 1], sliceHint: '✂ 切行读入 → qk_bias_row [1,128]' },
      { id: 'qg.oi', objId: 'qp.qk_raw', x: 368, y: 544, w: 576, h: 66, title: 'sparse_blk_oi / mi / li', shape: '[t_blk, 512] FP32', mem: 'DDR 稀疏块输出', sliceCell: [3, 2], sliceHint: '↑ 接收片上 qk_oi / mi / li 写回' }
    ],
    kernels: [
      { id: 'qk.aic', title: 'AIC · qk_pv_aic (Cube)', x: 368, y: 66, w: 576, h: 318 },
      { id: 'qk.aiv', title: 'AIV · qk_pv_aiv (Vector)', x: 368, y: 404, w: 576, h: 344 }
    ],
    computeNodes: [
      { id: 'qc.q', srcDag: 'qd.qk', objId: 'qp.q_tile', x: 378, y: 118, w: 556, h: 64, originKind: 'slice', originName: 'q_proj_out', originShape: '[T_DYN, 64, 512] DDR', transformLabel: '✂ 切片 Load', opChain: 'tile.load(q) → move(Left)', valName: 'qk_q_tile', shape: '[32, 512] BF16 · 32K', space: 'Mat' },
      { id: 'qc.kv', srcDag: 'qd.gather', objId: 'qp.kv_tile', x: 378, y: 202, w: 556, h: 64, originKind: 'slice', originName: 'ori_kv / cmp_kv', originShape: '[blk×32, 512] DDR', transformLabel: '✂ gather×4', opChain: 'tile.load(ori/cmp_kv) → move(Right)', valName: 'qk_kv', shape: '[128, 512] BF16 · 128K', space: 'Right' },
      { id: 'qc.acc', srcDag: 'qd.qk', objId: 'qp.qk_raw', x: 378, y: 286, w: 556, h: 64, originKind: 'derived', originName: '片上新生成 (AIC)', originShape: 'qk_q_tile × qk_kvᵀ', transformLabel: '⚡ matmul 产出', opChain: 'tile.matmul(QK) + matmul_acc(PV)', valName: 'qk_raw', shape: '[32, 128] FP32 · 16K', space: 'Acc' },

      { id: 'qc.sc', srcDag: 'qd.bias', objId: 'qp.qk_scaled', x: 378, y: 460, w: 556, h: 66, originKind: 'derived', originName: '片上新生成 (AIV)', originShape: 'qk_raw × scale + bias', transformLabel: '⚡ AIV 算出', opChain: 'muls → add(bias) → exp → div', valName: 'qk_scaled', shape: '[32, 128] FP32 · 16K', space: 'Vec' },
      { id: 'qc.tmp', srcDag: 'qd.smx', objId: 'qp.qk_scaled', x: 378, y: 546, w: 556, h: 66, originKind: 'derived', originName: '片上临时块 (AIV)', originShape: 'softmax 归约中间结果', transformLabel: '⚡ 临时新建', opChain: 'row_max → row_expand_sub → row_sum', valName: 'tmp_tile', shape: '[32, 128] FP32 · 16K', space: 'Vec' },
      { id: 'qc.st', srcDag: 'qd.plan', objId: 'qp.qk_scaled', x: 378, y: 632, w: 556, h: 66, originKind: 'slice', originName: 'sparse_bias', originShape: '[t_dim, 640] DDR', transformLabel: '✂ 切行 Load', opChain: 'load(bias_row) + update(mi / li)', valName: 'qk_bias / mi', shape: '[32, 1] FP32 · 128B', space: 'Vec' }
    ],
    pipeNodes: [
      { id: 'qp.q0', srcDag: 'qd.qk', fromTile: 'qk_q_tile', objId: 'qp.q_tile', x: 368, y: 108, w: 576, h: 34, kind: 'ping', title: 'qk_q_tile_l0_a (S0)', tag: 'Ping' },
      { id: 'qp.q1', srcDag: 'qd.qk', fromTile: 'qk_q_tile', objId: 'qp.q_tile', x: 368, y: 148, w: 576, h: 34, kind: 'pong', title: 'qk_q_tile_l0_a_1 (S1)', tag: 'Pong' },
      { id: 'qp.k0', srcDag: 'qd.gather', fromTile: 'qk_kv', objId: 'qp.kv_tile', x: 368, y: 204, w: 576, h: 34, kind: 'ping', title: 'qk_kv_l0_b (S0)', tag: 'Ping' },
      { id: 'qp.k1', srcDag: 'qd.gather', fromTile: 'qk_kv', objId: 'qp.kv_tile', x: 368, y: 244, w: 576, h: 34, kind: 'pong', title: 'qk_kv_l0_b_1 (S1)', tag: 'Pong' },
      { id: 'qp.acc', srcDag: 'qd.pv', fromTile: 'qk_raw', objId: 'qp.qk_raw', x: 368, y: 302, w: 576, h: 42, kind: 'pass', title: 'qk_raw', tag: '1× 透传' },
      { id: 'qp.sc', srcDag: 'qd.bias', fromTile: 'qk_scaled', objId: 'qp.qk_scaled', x: 368, y: 468, w: 576, h: 46, kind: 'pass', title: 'qk_scaled', tag: '1× 透传' },
      { id: 'qp.tmp', srcDag: 'qd.smx', fromTile: 'tmp_tile', objId: 'qp.qk_scaled', x: 368, y: 540, w: 576, h: 46, kind: 'pass', title: 'tmp_tile', tag: '1× 透传' },
      { id: 'qp.st', srcDag: 'qd.plan', fromTile: 'qk_bias / mi', objId: 'qp.qk_scaled', x: 368, y: 612, w: 576, h: 46, kind: 'pass', title: 'qk_mi / qk_li / bias', tag: '1× 常驻' }
    ],
    rawNodes: [
      { id: 'qr.mat', srcDag: 'qd.gather', objId: 'qp.kv_tile', x: 368, y: 108, w: 576, h: 50, space: 'Mat', title: 'qk_kv / qk_q_tile', meta: '3 MemRef · 192K · Mat', overflow: false },
      { id: 'qr.left', srcDag: 'qd.qk', objId: 'qp.q_tile', x: 368, y: 170, w: 576, h: 50, space: 'Left', title: 'qk_q_l0_a', meta: '8 MemRef · 40K · Left', overflow: false },
      { id: 'qr.right', srcDag: 'qd.gather', objId: 'qp.kv_tile', x: 368, y: 232, w: 576, h: 50, space: 'Right', title: 'qk_kv_l0_b', meta: '8 MemRef · 256K 超限 4×!', overflow: true },
      { id: 'qr.acc', srcDag: 'qd.pv', objId: 'qp.qk_raw', x: 368, y: 294, w: 576, h: 50, space: 'Acc', title: 'qk_raw', meta: '4 MemRef · 160K 超限!', overflow: true },

      { id: 'qr.v_sc', srcDag: 'qd.bias', objId: 'qp.qk_scaled', x: 368, y: 454, w: 576, h: 54, space: 'Vec', title: 'qk_scaled', meta: '18 MemRef · 178K · Vec', overflow: true },
      { id: 'qr.v_tmp', srcDag: 'qd.smx', objId: 'qp.qk_scaled', x: 368, y: 524, w: 576, h: 54, space: 'Vec', title: 'tmp_tile', meta: '6 MemRef · 88K · Vec', overflow: true },
      { id: 'qr.v_st', srcDag: 'qd.plan', objId: 'qp.qk_scaled', x: 368, y: 594, w: 576, h: 54, space: 'Vec', title: 'qk_bias_row / mi / li', meta: '6 MemRef · 8K · Vec', overflow: false }
    ],
    mergeNodes: [
      { id: 'qm.mat', srcDag: 'qd.gather', objId: 'qp.kv_tile', x: 368, y: 108, w: 576, h: 50, space: 'Mat', title: 'qk_kv / qk_q_tile', rule: '→ mat_14/25 (160K) · 3→2' },
      { id: 'qm.left', srcDag: 'qd.qk', objId: 'qp.q_tile', x: 368, y: 170, w: 576, h: 50, space: 'Left', title: 'qk_q_l0_a', rule: '→ left_27/29 (2×8K) · 8→2 乒乓' },
      { id: 'qm.right', srcDag: 'qd.gather', objId: 'qp.kv_tile', x: 368, y: 232, w: 576, h: 50, space: 'Right', title: 'qk_kv_l0_b', rule: '→ right_28/30 (2×32K) · 8→2 满载' },
      { id: 'qm.acc', srcDag: 'qd.pv', objId: 'qp.qk_raw', x: 368, y: 294, w: 576, h: 50, space: 'Acc', title: 'qk_raw', rule: '→ acc_39 (64K) · 4→1 全共享' },

      { id: 'qm.v27', srcDag: 'qd.bias', objId: 'qp.qk_scaled', x: 368, y: 454, w: 576, h: 54, space: 'Vec', title: 'qk_scaled', rule: '→ vec_27 (16K) · 18→1 串行覆盖' },
      { id: 'qm.v17', srcDag: 'qd.smx', objId: 'qp.qk_scaled', x: 368, y: 524, w: 576, h: 54, space: 'Vec', title: 'tmp_tile', rule: '→ vec_17 (16K) · 6→1 复用' },
      { id: 'qm.vst', srcDag: 'qd.plan', objId: 'qp.qk_scaled', x: 368, y: 594, w: 576, h: 54, space: 'Vec', title: 'qk_bias_row / mi / li', rule: '→ vec_14/18/22 (0.8K) · 6→3 常驻' }
    ],
    buffers: [
      {
        id: 'qb.Mat', objId: 'qp.buf.sram', name: 'Mat · L1', space: 'Mat',
        x: 2110, y: 58, w: 606, h: 108,
        budgetKiB: 512, rawKiB: 192, finalKiB: 160,
        rawSummary: '192 / 512 KiB', finalSummary: '160 / 512 KiB (31%)',
        slots: [
          { id: 'qs.mat14', objId: 'qp.kv_tile', wPct: 0.72, name: 'mat_14', addr: '@32K · 128K', items: ['qk_kv [128,512]'] },
          { id: 'qs.mat25', objId: 'qp.q_tile', wPct: 0.28, name: 'mat_25', addr: '@160K · 32K', items: ['qk_q_tile'] }
        ]
      },
      {
        id: 'qb.Right', objId: 'qp.buf.sram', name: 'Right · L0B', space: 'Right',
        x: 2110, y: 178, w: 606, h: 98,
        budgetKiB: 64, rawKiB: 256, finalKiB: 64,
        rawSummary: '256 / 64 KiB (溢出 4.0×!)', finalSummary: '64 / 64 KiB (100% 满载)',
        slots: [
          { id: 'qs.r28', objId: 'qp.kv_tile', wPct: 0.5, name: 'right_28 (Ping)', addr: '@0K · 32K', items: ['qk_kv_l0_b (S0)'] },
          { id: 'qs.r30', objId: 'qp.kv_tile', wPct: 0.5, name: 'right_30 (Pong)', addr: '@32K · 32K', items: ['qk_kv_l0_b_1 (S1)'] }
        ]
      },
      {
        id: 'qb.Left', objId: 'qp.buf.sram', name: 'Left · L0A', space: 'Left',
        x: 2110, y: 288, w: 295, h: 104,
        budgetKiB: 64, rawKiB: 40, finalKiB: 16,
        rawSummary: '40 / 64 KiB', finalSummary: '16 / 64 KiB (25%)',
        slots: [
          { id: 'qs.l27', objId: 'qp.q_tile', wPct: 0.5, name: 'left_27', addr: '@0K', items: ['l0_a (S0)'] },
          { id: 'qs.l29', objId: 'qp.q_tile', wPct: 0.5, name: 'left_29', addr: '@8K', items: ['l0_a_1 (S1)'] }
        ]
      },
      {
        id: 'b.Acc', objId: 'qp.buf.sram', name: 'Acc · L0C', space: 'Acc',
        x: 2421, y: 288, w: 295, h: 104,
        budgetKiB: 128, rawKiB: 160, finalKiB: 64,
        rawSummary: '160 / 128 KiB (溢出 1.25×!)', finalSummary: '64 / 128 KiB (50%)',
        slots: [
          { id: 'qs.acc39', objId: 'qp.qk_raw', wPct: 1.0, name: 'acc_39 (4→1)', addr: '@0K · 64K', items: ['qk_raw', 'pv_acc'] }
        ]
      },
      {
        id: 'qb.Vec', objId: 'qp.buf.sram', name: 'Vec · UB 统一缓冲', space: 'Vec',
        x: 2110, y: 412, w: 606, h: 354,
        budgetKiB: 192, rawKiB: 274, finalKiB: 48.8,
        rawSummary: '274 / 192 KiB (溢出 1.43×!)', finalSummary: '48.8 / 192 KiB (25%)',
        vertical: true,
        slots: [
          { id: 'qs.v27', objId: 'qp.qk_scaled', name: 'vec_27', addr: '@48.8K · 16K', items: ['qk_scaled (18→1)', 'prob_bf16'] },
          { id: 'qs.v17', objId: 'qp.qk_scaled', name: 'vec_17', addr: '@32.5K · 16K', items: ['tmp_tile (6→1)', 'row_sub'] },
          { id: 'qs.v14', objId: 'qp.qk_scaled', name: 'vec_14', addr: '@32K · 512B', items: ['qk_bias_row [1,128]'] },
          { id: 'qs.v18', objId: 'qp.qk_scaled', name: 'vec_18 / 22', addr: '@48.5K · 256B', items: ['qk_mi [32,1]', 'qk_li [32,1]'] }
        ]
      }
    ],
    links: [
      { from: 'qr.mat', to: 'qm.mat', objId: 'qp.kv_tile', space: 'Mat', minStep: 4 },
      { from: 'qr.left', to: 'qm.left', objId: 'qp.q_tile', space: 'Left', minStep: 4 },
      { from: 'qr.right', to: 'qm.right', objId: 'qp.kv_tile', space: 'Right', minStep: 4 },
      { from: 'qr.acc', to: 'qm.acc', objId: 'qp.qk_raw', space: 'Acc', minStep: 4 },
      { from: 'qr.v_sc', to: 'qm.v27', objId: 'qp.qk_scaled', space: 'Vec', minStep: 4 },
      { from: 'qr.v_tmp', to: 'qm.v17', objId: 'qp.qk_scaled', space: 'Vec', minStep: 4 },
      { from: 'qr.v_st', to: 'qm.vst', objId: 'qp.qk_scaled', space: 'Vec', minStep: 4 },

      { from: 'qm.mat', to: 'qs.mat14', objId: 'qp.kv_tile', space: 'Mat', minStep: 5 },
      { from: 'qm.mat', to: 'qs.mat25', objId: 'qp.q_tile', space: 'Mat', minStep: 5 },
      { from: 'qm.left', to: 'qs.l27', objId: 'qp.q_tile', space: 'Left', minStep: 5 },
      { from: 'qm.right', to: 'qs.r28', objId: 'qp.kv_tile', space: 'Right', minStep: 5 },
      { from: 'qm.acc', to: 'qs.acc39', objId: 'qp.qk_raw', space: 'Acc', minStep: 5 },
      { from: 'qm.v27', to: 'qs.v27', objId: 'qp.qk_scaled', space: 'Vec', minStep: 5 },
      { from: 'qm.v17', to: 'qs.v17', objId: 'qp.qk_scaled', space: 'Vec', minStep: 5 },
      { from: 'qm.vst', to: 'qs.v14', objId: 'qp.qk_scaled', space: 'Vec', minStep: 5 }
    ],
    tokens: [
      { id: 'qt.q', label: 'qk_q_tile', objId: 'qp.q_tile', space: 'Mat', minStep: 0, stops: ['qg.q', 'qc.q', 'qp.q0', 'qr.left', 'qm.left', 'qs.mat25'] },
      { id: 'qt.kv0', label: 'qk_kv(S0)', objId: 'qp.kv_tile', space: 'Right', minStep: 0, stops: ['qg.kv', 'qc.kv', 'qp.k0', 'qr.right', 'qm.right', 'qs.r28'] },
      { id: 'qt.kv1', label: 'qk_kv(S1)', objId: 'qp.kv_tile', space: 'Right', minStep: 2, stops: ['qg.kv', 'qc.kv', 'qp.k1', 'qr.right', 'qm.right', 'qs.r30'] },
      { id: 'qt.acc', label: 'qk_raw', objId: 'qp.qk_raw', space: 'Acc', minStep: 1, stops: ['qg.oi', 'qc.acc', 'qp.acc', 'qr.acc', 'qm.acc', 'qs.acc39'] },
      { id: 'qt.sc', label: 'qk_scaled', objId: 'qp.qk_scaled', space: 'Vec', minStep: 1, stops: ['qg.bias', 'qc.sc', 'qp.sc', 'qr.v_sc', 'qm.v27', 'qs.v27'] }
    ],
    lifetime: {
      x: 1036, y: 58, w: 650, h: 708,
      labelW: 136,
      totalUs: 36,
      summary: 'Mock 执行时间轴 · 总耗时 36.0 μs (qk_pv_aic + qk_pv_aiv)',
      ticks: ['0 μs', '6 μs', '12 μs', '18 μs', '24 μs', '30 μs', '36 μs'],
      lanes: [
        { id: 'qlt.mat14', space: 'Mat', group: 'Mat · L1', slot: 'mat_14', addr: '@32K · 128K', fromBuf: 'qb.Mat', bars: [
          { label: 'qk_kv (S0)', objId: 'qp.kv_tile', startUs: 2.0, endUs: 16.5, note: '加载稀疏 KV 块至 L1' },
          { label: 'qk_kv (next)', objId: 'qp.kv_tile', startUs: 18.5, endUs: 33.5, note: '下一轮稀疏块复用 mat_14' }
        ]},
        { id: 'qlt.mat25', space: 'Mat', group: 'Mat · L1', slot: 'mat_25', addr: '@160K · 32K', fromBuf: 'qb.Mat', bars: [
          { label: 'qk_q_tile (常驻)', objId: 'qp.q_tile', startUs: 1.0, endUs: 35.0, note: 'Query 块全周期常驻 L1' }
        ]},
        { id: 'qlt.r28', space: 'Right', group: 'Right · L0B', slot: 'right_28 (Ping)', addr: '@0K · 32K', fromBuf: 'qb.Right', bars: [
          { label: 'qk_kv_l0_b (S0)', objId: 'qp.kv_tile', startUs: 4.5, endUs: 12.0, note: 'Iter0 QK 右矩阵' },
          { label: 'pv_v_l0_b (S0)', objId: 'qp.kv_tile', startUs: 16.0, endUs: 23.5, note: 'PV 阶段复用 L0B Ping' },
          { label: 'qk_kv_l0_b', objId: 'qp.kv_tile', startUs: 26.0, endUs: 33.0, note: 'Iter1 QK 复用' }
        ]},
        { id: 'qlt.r30', space: 'Right', group: 'Right · L0B', slot: 'right_30 (Pong)', addr: '@32K · 32K', fromBuf: 'qb.Right', bars: [
          { label: 'qk_kv_l0_b_1 (S1)', objId: 'qp.kv_tile', startUs: 9.0, endUs: 17.5, note: '9.0–12.0 μs 与 Ping 重叠，乒乓隐藏搬运' },
          { label: 'pv_v_l0_b_1 (S1)', objId: 'qp.kv_tile', startUs: 20.5, endUs: 29.0, note: 'PV Pong 槽复用' }
        ]},
        { id: 'qlt.l27', space: 'Left', group: 'Left · L0A', slot: 'left_27 / 29', addr: '@0..16K', fromBuf: 'qb.Left', bars: [
          { label: 'l0_a (S0)', objId: 'qp.q_tile', startUs: 4.5, endUs: 13.0, note: 'L0A Ping' },
          { label: 'l0_a_1 (S1)', objId: 'qp.q_tile', startUs: 12.0, endUs: 22.5, note: 'L0A Pong' },
          { label: 'l0_a (S0)', objId: 'qp.q_tile', startUs: 24.5, endUs: 33.5, note: 'Iter1 复用 L0A' }
        ]},
        { id: 'qlt.acc39', space: 'Acc', group: 'Acc · L0C', slot: 'acc_39 (4→1)', addr: '@0K · 64K', fromBuf: 'b.Acc', bars: [
          { label: 'qk_raw', objId: 'qp.qk_raw', startUs: 6.0, endUs: 11.5, note: 'QK 累加结果' },
          { label: 'pv_acc', objId: 'qp.qk_raw', startUs: 17.5, endUs: 23.0, note: '时间错峰复用 acc_39' },
          { label: 'qk_raw', objId: 'qp.qk_raw', startUs: 26.5, endUs: 32.0, note: '下一轮 QK 复用' }
        ]},
        { id: 'qlt.v27', space: 'Vec', group: 'Vec · UB', slot: 'vec_27 (18→1)', addr: '@48.8K · 16K', fromBuf: 'qb.Vec', bars: [
          { label: 'qk_scaled', objId: 'qp.qk_scaled', startUs: 12.0, endUs: 16.5, note: 'Softmax 主链串行覆盖' },
          { label: 'prob_bf16', objId: 'qp.qk_scaled', startUs: 17.0, endUs: 21.5, note: '同槽输出概率 Tile' },
          { label: 'qk_scaled', objId: 'qp.qk_scaled', startUs: 28.0, endUs: 34.5, note: 'Iter1 Softmax 复用' }
        ]},
        { id: 'qlt.v17', space: 'Vec', group: 'Vec · UB', slot: 'vec_17 (6→1)', addr: '@32.5K · 16K', fromBuf: 'qb.Vec', bars: [
          { label: 'tmp_tile', objId: 'qp.qk_scaled', startUs: 12.5, endUs: 17.5, note: '行归约暂存复用' },
          { label: 'tmp_tile', objId: 'qp.qk_scaled', startUs: 28.5, endUs: 33.5, note: '下一轮归约复用' }
        ]},
        { id: 'qlt.vst', space: 'Vec', group: 'Vec · UB', slot: 'vec_14/18/22', addr: '@32..48.6K', fromBuf: 'qb.Vec', bars: [
          { label: 'qk_bias_row · qk_mi · qk_li (常驻)', objId: 'qp.qk_scaled', startUs: 1.5, endUs: 35.0, note: '偏置与在线统计状态常驻' }
        ]}
      ]
    },
    // ==================== 2D MEMORY SPACETIME MODEL (Address Y × Execution Time X) ====================
    spacetime: {
      worldW: 1480,
      worldH: 856,
      plotX: 192,
      plotW: 1256,
      totalUs: 36,
      ticks: [0, 6, 12, 18, 24, 30, 36],
      phases: [
        { id: 'ph.plan', label: 'build_valid_qk_plan', line: 'L143', core: 'AIV', startUs: 0.2, endUs: 3.4, objId: 'qp.qk_scaled' },
        { id: 'ph.g0', label: 'pl.gather_row (S0)', line: 'L254', core: 'AIC', startUs: 3.6, endUs: 7.4, objId: 'qp.kv_tile' },
        { id: 'ph.qk0', label: 'pl.matmul QK (S0)', line: 'L285', core: 'AIC', startUs: 7.6, endUs: 12.2, objId: 'qp.qk_raw' },
        { id: 'ph.smx0', label: 'bias · softmax (S0)', line: 'L286-290', core: 'AIV', startUs: 12.4, endUs: 17.6, objId: 'qp.qk_scaled' },
        { id: 'ph.pv0', label: 'pl.matmul PV (S0)', line: 'L296', core: 'AIC', startUs: 17.8, endUs: 22.4, objId: 'qp.qk_raw' },
        { id: 'ph.wb0', label: 'writeback (S0)', line: 'L302', core: 'AIV', startUs: 22.6, endUs: 25.0, objId: 'qp.qk_raw' },
        { id: 'ph.it1', label: 'Iter 1 · gather → QK → softmax → PV (S1 流水重叠)', line: 'unroll 2', core: 'AIC+AIV', startUs: 25.2, endUs: 35.6, objId: 'qp.kv_tile' }
      ],
      ddrOrigins: [
        { id: 'ddr.q', label: 'q_proj_out', shape: '[T_DYN, 64, 512] BF16', objId: 'qp.q_tile', space: 'Mat', targetLanes: ['Mat', 'Left'], note: '✂ 切 32 行 → qk_q_tile (32K)' },
        { id: 'ddr.kv', label: 'ori_kv / cmp_kv', shape: '[blk×32, 512] BF16', objId: 'qp.kv_tile', space: 'Right', targetLanes: ['Mat', 'Right'], note: '✂ gather×4 → qk_kv (128K)' },
        { id: 'ddr.bias', label: 'sparse_bias', shape: '[t_dim, 640] FP32', objId: 'qp.qk_scaled', space: 'Vec', targetLanes: ['Vec'], note: '✂ 切行 → bias_row + mi/li' },
        { id: 'ddr.oi', label: 'sparse_blk_oi/mi/li', shape: '[t_blk, 512] FP32', objId: 'qp.qk_raw', space: 'Acc', targetLanes: ['Acc'], note: '↑ 接收片上 qk_raw / pv_acc 写回' }
      ],
      lanes: [
        {
          id: 'Mat', name: 'Mat · L1', space: 'Mat',
          budgetKiB: 512, rawKiB: 192, finalKiB: 160,
          rawCount: 3, finalCount: 2,
          yTop: 122, yBottom: 214, budgetPx: 74, maxKiB: 560,
          rails: [
            { addrKiB: 0, label: '@32K · mat_14 (128K)' },
            { addrKiB: 128, label: '@160K · mat_25 (32K)' }
          ]
        },
        {
          id: 'Right', name: 'Right · L0B', space: 'Right',
          budgetKiB: 64, rawKiB: 256, finalKiB: 64,
          rawCount: 8, finalCount: 2,
          yTop: 226, yBottom: 368, budgetPx: 54, maxKiB: 268,
          rails: [
            { addrKiB: 0, label: '@0K · right_28 (Ping 32K)' },
            { addrKiB: 32, label: '@32K · right_30 (Pong 32K)' }
          ]
        },
        {
          id: 'Left', name: 'Left · L0A', space: 'Left',
          budgetKiB: 64, rawKiB: 40, finalKiB: 16,
          rawCount: 8, finalCount: 2,
          yTop: 380, yBottom: 468, budgetPx: 66, maxKiB: 72,
          rails: [
            { addrKiB: 0, label: '@0K · left_27 (Ping 8K)' },
            { addrKiB: 8, label: '@8K · left_29 (Pong 8K)' }
          ]
        },
        {
          id: 'Acc', name: 'Acc · L0C', space: 'Acc',
          budgetKiB: 128, rawKiB: 160, finalKiB: 64,
          rawCount: 4, finalCount: 1,
          yTop: 480, yBottom: 600, budgetPx: 76, maxKiB: 176,
          rails: [
            { addrKiB: 0, label: '@0K · acc_39 (64K · 4→1 全共享)' }
          ]
        },
        {
          id: 'Vec', name: 'Vec · UB', space: 'Vec',
          budgetKiB: 192, rawKiB: 274, finalKiB: 48.8,
          rawCount: 30, finalCount: 5,
          yTop: 612, yBottom: 830, budgetPx: 144, maxKiB: 286,
          rails: [
            { addrKiB: 0, label: '@32K · vec_14/18/22 (常驻)' },
            { addrKiB: 12, label: '@32.5K · vec_17 (16K · 6→1)' },
            { addrKiB: 30, label: '@48.8K · vec_27 (16K · 18→1)' }
          ]
        }
      ],
      blocks: [
        // ---- Mat · L1 (3 -> 2, 192K -> 160K) ----
        { id: 'st.m14_0', lane: 'Mat', objId: 'qp.kv_tile', label: 'qk_kv [128,512]', origin: '✂ ori_kv / cmp_kv', kind: 'slice', startUs: 2.0, endUs: 23.0, sizeKiB: 128, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_mat_14', memReuse: 'mat_14 @32K' },
        { id: 'st.m25_0', lane: 'Mat', objId: 'qp.q_tile', label: 'qk_q_tile [32,512]', origin: '✂ q_proj_out', kind: 'slice', startUs: 2.0, endUs: 34.5, sizeKiB: 32, rawAddrKiB: 128, reuseAddrKiB: 128, minStep: 1, memRaw: 'mem_mat_25', memReuse: 'mat_25 @160K' },
        { id: 'st.m14_1', lane: 'Mat', objId: 'qp.kv_tile', label: 'qk_kv (Iter1)', origin: '✂ ori_kv / cmp_kv', kind: 'slice', startUs: 24.0, endUs: 35.2, sizeKiB: 32, rawAddrKiB: 160, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_mat_26', memReuse: 'mat_14 @32K (复用)' },

        // ---- Right · L0B (8 -> 2, 256K 溢出4x! -> 64K 100% 满载) ----
        { id: 'st.r0', lane: 'Right', objId: 'qp.kv_tile', label: 'l0_b (S0 Ping)', origin: '✂ ori_kv / cmp_kv', kind: 'ping', startUs: 3.5, endUs: 13.0, sizeKiB: 32, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_right_28', memReuse: 'right_28 @0K (Ping)' },
        { id: 'st.r1', lane: 'Right', objId: 'qp.kv_tile', label: 'l0_b_1 (S1 Pong)', origin: '✂ ori_kv · 1→2 裂变', kind: 'pong', startUs: 10.5, endUs: 21.5, sizeKiB: 32, rawAddrKiB: 32, reuseAddrKiB: 32, minStep: 2, memRaw: 'mem_right_30', memReuse: 'right_30 @32K (Pong)' },
        { id: 'st.r2', lane: 'Right', objId: 'qp.kv_tile', label: 'l0_b_pv (S0)', origin: '✂ ori_kv · PV阶段', kind: 'ping', startUs: 14.5, endUs: 23.0, sizeKiB: 32, rawAddrKiB: 64, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_right_31', memReuse: 'right_28 @0K (复用)' },
        { id: 'st.r3', lane: 'Right', objId: 'qp.kv_tile', label: 'l0_b_pv1 (S1)', origin: '✂ ori_kv · PV阶段', kind: 'pong', startUs: 22.0, endUs: 29.0, sizeKiB: 32, rawAddrKiB: 96, reuseAddrKiB: 32, minStep: 3, memRaw: 'mem_right_32', memReuse: 'right_30 @32K (复用)' },
        { id: 'st.r4', lane: 'Right', objId: 'qp.kv_tile', label: 'l0_b_it1 (S0)', origin: '✂ Iter1 独立分配', kind: 'ping', startUs: 24.0, endUs: 30.5, sizeKiB: 32, rawAddrKiB: 128, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_right_33', memReuse: 'right_28 @0K (复用)' },
        { id: 'st.r5', lane: 'Right', objId: 'qp.kv_tile', label: 'l0_b_it1 (S1)', origin: '✂ Iter1 独立分配', kind: 'pong', startUs: 29.5, endUs: 35.4, sizeKiB: 32, rawAddrKiB: 160, reuseAddrKiB: 32, minStep: 3, memRaw: 'mem_right_34', memReuse: 'right_30 @32K (复用)' },
        { id: 'st.r6', lane: 'Right', objId: 'qp.kv_tile', label: 'l0_b_tail0', origin: '✂ tail 独立分配', kind: 'ping', startUs: 31.0, endUs: 35.4, sizeKiB: 32, rawAddrKiB: 192, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_right_35', memReuse: 'right_28 @0K (复用)' },
        { id: 'st.r7', lane: 'Right', objId: 'qp.kv_tile', label: 'l0_b_tail1', origin: '✂ tail 独立分配', kind: 'pong', startUs: 25.5, endUs: 29.0, sizeKiB: 32, rawAddrKiB: 224, reuseAddrKiB: 32, minStep: 3, memRaw: 'mem_right_36', memReuse: 'right_30 @32K (复用)' },

        // ---- Left · L0A (8 -> 2, 40K -> 16K) ----
        { id: 'st.l0', lane: 'Left', objId: 'qp.q_tile', label: 'l0_a (S0 Ping)', origin: '✂ q_proj_out', kind: 'ping', startUs: 4.5, endUs: 13.0, sizeKiB: 8, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_left_27', memReuse: 'left_27 @0K (Ping)' },
        { id: 'st.l1', lane: 'Left', objId: 'qp.q_tile', label: 'l0_a_1 (S1 Pong)', origin: '✂ q_proj_out · 1→2', kind: 'pong', startUs: 11.5, endUs: 22.0, sizeKiB: 8, rawAddrKiB: 8, reuseAddrKiB: 8, minStep: 2, memRaw: 'mem_left_29', memReuse: 'left_29 @8K (Pong)' },
        { id: 'st.l2', lane: 'Left', objId: 'qp.q_tile', label: 'l0_a_pv (S0)', origin: '⚡ prob_bf16→L0A', kind: 'ping', startUs: 16.5, endUs: 23.0, sizeKiB: 8, rawAddrKiB: 16, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_left_30', memReuse: 'left_27 @0K (复用)' },
        { id: 'st.l3', lane: 'Left', objId: 'qp.q_tile', label: 'l0_a_it1 (S0)', origin: '✂ Iter1 Q→L0A', kind: 'ping', startUs: 24.5, endUs: 31.5, sizeKiB: 8, rawAddrKiB: 24, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_left_31', memReuse: 'left_27 @0K (复用)' },
        { id: 'st.l4', lane: 'Left', objId: 'qp.q_tile', label: 'l0_a_it1 (S1)', origin: '✂ Iter1 Pong', kind: 'pong', startUs: 29.0, endUs: 35.4, sizeKiB: 8, rawAddrKiB: 32, reuseAddrKiB: 8, minStep: 3, memRaw: 'mem_left_32', memReuse: 'left_29 @8K (复用)' },

        // ---- Acc · L0C (4 -> 1, 160K 溢出1.25x! -> 64K 4->1 全共享) ----
        { id: 'st.a0', lane: 'Acc', objId: 'qp.qk_raw', label: 'qk_raw (S0)', origin: '⚡ matmul(QK) 新建', kind: 'derived', startUs: 7.4, endUs: 12.6, sizeKiB: 40, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_acc_39', memReuse: 'acc_39 @0K (4→1)' },
        { id: 'st.a1', lane: 'Acc', objId: 'qp.qk_raw', label: 'pv_acc (S0)', origin: '⚡ matmul(PV) 新建', kind: 'derived', startUs: 17.6, endUs: 22.8, sizeKiB: 40, rawAddrKiB: 40, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_acc_40', memReuse: 'acc_39 @0K (错峰复用)' },
        { id: 'st.a2', lane: 'Acc', objId: 'qp.qk_raw', label: 'qk_raw (S1)', origin: '⚡ Iter1 QK 新建', kind: 'derived', startUs: 25.0, endUs: 29.8, sizeKiB: 40, rawAddrKiB: 80, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_acc_41', memReuse: 'acc_39 @0K (错峰复用)' },
        { id: 'st.a3', lane: 'Acc', objId: 'qp.qk_raw', label: 'pv_acc (S1)', origin: '⚡ Iter1 PV 新建', kind: 'derived', startUs: 30.6, endUs: 35.4, sizeKiB: 40, rawAddrKiB: 120, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_acc_42', memReuse: 'acc_39 @0K (错峰复用)' },

        // ---- Vec · UB (30 -> 5, 274K 溢出1.43x! -> 48.8K 极速塌缩) ----
        { id: 'st.v_st', lane: 'Vec', objId: 'qp.qk_scaled', label: 'qk_bias_row · qk_mi · qk_li (常驻 0.8K)', origin: '✂ sparse_bias 常驻', kind: 'slice', startUs: 1.0, endUs: 35.4, sizeKiB: 10, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_vec_14/18/22', memReuse: 'vec_14/18/22 @32K (常驻)' },
        // tmp_tile (6 -> 1 -> vec_17)
        { id: 'st.vt0', lane: 'Vec', objId: 'qp.qk_scaled', label: 'tmp_max (S0)', origin: '⚡ softmax 归约新建', kind: 'derived', startUs: 12.2, endUs: 14.5, sizeKiB: 16, rawAddrKiB: 12, reuseAddrKiB: 12, minStep: 1, memRaw: 'mem_vec_17', memReuse: 'vec_17 @32.5K (6→1)' },
        { id: 'st.vt1', lane: 'Vec', objId: 'qp.qk_scaled', label: 'tmp_sub (S0)', origin: '⚡ row_expand_sub', kind: 'derived', startUs: 14.7, endUs: 16.9, sizeKiB: 16, rawAddrKiB: 30, reuseAddrKiB: 12, minStep: 3, memRaw: 'mem_vec_19', memReuse: 'vec_17 @32.5K (复用)' },
        { id: 'st.vt2', lane: 'Vec', objId: 'qp.qk_scaled', label: 'tmp_sum (S0)', origin: '⚡ row_sum 归约', kind: 'derived', startUs: 17.1, endUs: 19.3, sizeKiB: 16, rawAddrKiB: 48, reuseAddrKiB: 12, minStep: 3, memRaw: 'mem_vec_20', memReuse: 'vec_17 @32.5K (复用)' },
        { id: 'st.vt3', lane: 'Vec', objId: 'qp.qk_scaled', label: 'tmp_max (S1)', origin: '⚡ Iter1 归约', kind: 'derived', startUs: 26.8, endUs: 29.4, sizeKiB: 16, rawAddrKiB: 66, reuseAddrKiB: 12, minStep: 3, memRaw: 'mem_vec_21', memReuse: 'vec_17 @32.5K (复用)' },
        { id: 'st.vt4', lane: 'Vec', objId: 'qp.qk_scaled', label: 'tmp_sub/sum (S1)', origin: '⚡ Iter1 归约', kind: 'derived', startUs: 29.8, endUs: 33.4, sizeKiB: 16, rawAddrKiB: 84, reuseAddrKiB: 12, minStep: 3, memRaw: 'mem_vec_23', memReuse: 'vec_17 @32.5K (复用)' },
        // qk_scaled chain (18 -> 1 -> vec_27) — staircases right through 192K red ceiling at Step 3!
        { id: 'st.vs0', lane: 'Vec', objId: 'qp.qk_scaled', label: 'qk_scaled (S0)', origin: '⚡ qk_raw×scale 新建', kind: 'derived', startUs: 12.2, endUs: 14.0, sizeKiB: 16, rawAddrKiB: 102, reuseAddrKiB: 30, minStep: 1, memRaw: 'mem_vec_27', memReuse: 'vec_27 @48.8K (18→1)' },
        { id: 'st.vs1', lane: 'Vec', objId: 'qp.qk_scaled', label: 'qk_biased', origin: '⚡ +qk_bias_row', kind: 'derived', startUs: 14.2, endUs: 15.8, sizeKiB: 16, rawAddrKiB: 120, reuseAddrKiB: 30, minStep: 3, memRaw: 'mem_vec_28', memReuse: 'vec_27 @48.8K (串行覆盖)' },
        { id: 'st.vs2', lane: 'Vec', objId: 'qp.qk_scaled', label: 'qk_exp', origin: '⚡ exp() 新建', kind: 'derived', startUs: 16.0, endUs: 17.6, sizeKiB: 16, rawAddrKiB: 138, reuseAddrKiB: 30, minStep: 3, memRaw: 'mem_vec_29', memReuse: 'vec_27 @48.8K (串行覆盖)' },
        { id: 'st.vs3', lane: 'Vec', objId: 'qp.qk_scaled', label: 'prob_bf16', origin: '⚡ cast(BF16)', kind: 'derived', startUs: 17.8, endUs: 19.8, sizeKiB: 16, rawAddrKiB: 156, reuseAddrKiB: 30, minStep: 3, memRaw: 'mem_vec_30', memReuse: 'vec_27 @48.8K (串行覆盖)' },
        { id: 'st.vs4', lane: 'Vec', objId: 'qp.qk_scaled', label: 'oi_norm (S0)', origin: '⚡ 写回前归一', kind: 'derived', startUs: 22.0, endUs: 24.4, sizeKiB: 16, rawAddrKiB: 174, reuseAddrKiB: 30, minStep: 3, memRaw: 'mem_vec_31', memReuse: 'vec_27 @48.8K (串行覆盖)' },
        { id: 'st.vs5', lane: 'Vec', objId: 'qp.qk_scaled', label: 'qk_scaled (S1)', origin: '⚡ Iter1 scale', kind: 'derived', startUs: 26.8, endUs: 28.8, sizeKiB: 16, rawAddrKiB: 192, reuseAddrKiB: 30, minStep: 3, memRaw: 'mem_vec_32..36', memReuse: 'vec_27 @48.8K (18→1)' },
        { id: 'st.vs6', lane: 'Vec', objId: 'qp.qk_scaled', label: 'qk_exp (S1)', origin: '⚡ Iter1 exp', kind: 'derived', startUs: 29.0, endUs: 31.2, sizeKiB: 16, rawAddrKiB: 210, reuseAddrKiB: 30, minStep: 3, memRaw: 'mem_vec_37..40', memReuse: 'vec_27 @48.8K (18→1)' },
        { id: 'st.vs7', lane: 'Vec', objId: 'qp.qk_scaled', label: 'prob_bf16 (S1)', origin: '⚡ Iter1 cast', kind: 'derived', startUs: 31.4, endUs: 33.4, sizeKiB: 16, rawAddrKiB: 228, reuseAddrKiB: 30, minStep: 3, memRaw: 'mem_vec_41..44', memReuse: 'vec_27 @48.8K (18→1)' },
        { id: 'st.vs8', lane: 'Vec', objId: 'qp.qk_scaled', label: 'oi_norm (S1)', origin: '⚡ Iter1 writeback', kind: 'derived', startUs: 33.6, endUs: 35.4, sizeKiB: 16, rawAddrKiB: 246, reuseAddrKiB: 30, minStep: 3, memRaw: 'mem_vec_45', memReuse: 'vec_27 @48.8K (18→1)' }
      ]
    },
    // ==================== SCHEME 1: VERTICAL COMPUTE GRAPH × VERTICAL MEMORY LIFELINES ====================
    liveness: {
      worldW: 1520,
      worldH: 856,
      opX: 24,
      opW: 282,
      plotTop: 112,
      plotBottom: 824,
      rows: [
        { idx: 0, id: 'lr.in', y: 124, h: 42, nodeType: 'state', title: 'q_proj · ori/cmp_kv · bias', sub: 'decode_sparse_attn_csa(L105)', objId: 'qp.kv_tile', reads: [], writes: ['lv.d_q', 'lv.d_kv', 'lv.d_bias'] },
        { idx: 1, id: 'lr.plan', y: 194, h: 42, nodeType: 'op', icon: 'filter', unit: 'Vector', core: 'L143', title: 'build_valid_qk_plan', sub: 'sparse_bias → bias_row · mi/li', objId: 'qp.qk_scaled', reads: ['lv.d_bias'], writes: ['lv.v_st'] },
        { idx: 2, id: 'lr.gather', y: 266, h: 42, nodeType: 'op', icon: 'gather', unit: 'Cube', core: 'L254', title: 'pl.gather_row', sub: 'ori/cmp_kv → qk_kv (L1)', objId: 'qp.kv_tile', reads: ['lv.d_kv', 'lv.d_q'], writes: ['lv.m14_0', 'lv.m25_0'] },
        { idx: 3, id: 'lr.qk', y: 338, h: 42, nodeType: 'op', icon: 'matmul', unit: 'Cube', core: 'L285', title: 'pl.matmul (QK)', sub: 'qk_q_tile × qk_kvᵀ → qk_raw', objId: 'qp.qk_raw', reads: ['lv.m14_0', 'lv.m25_0', 'lv.l0', 'lv.l1', 'lv.r0', 'lv.r1'], writes: ['lv.a0'] },
        { idx: 4, id: 'lr.bias', y: 410, h: 42, nodeType: 'op', icon: 'add', unit: 'Vector', core: 'L286', title: 'mul · col_expand_add', sub: '读 qk_raw(释放) → qk_scaled', objId: 'qp.qk_scaled', reads: ['lv.a0', 'lv.v_st'], writes: ['lv.vs0', 'lv.vs1'] },
        { idx: 5, id: 'lr.smx', y: 482, h: 42, nodeType: 'op', icon: 'softmax', unit: 'Vector', core: 'L290', title: 'row_max · exp · sum', sub: 'tmp_tile → qk_exp · prob_bf16', objId: 'qp.qk_scaled', reads: ['lv.vs0', 'lv.vs1', 'lv.v_st'], writes: ['lv.vt0', 'lv.vt1', 'lv.vt2', 'lv.vs2', 'lv.vs3'] },
        { idx: 6, id: 'lr.pv', y: 554, h: 42, nodeType: 'op', icon: 'attention', unit: 'Cube', core: 'L296', title: 'pl.matmul (PV)', sub: 'prob_bf16 × qk_kv → pv_acc', objId: 'qp.qk_raw', reads: ['lv.m14_0', 'lv.vs3', 'lv.l2', 'lv.r1', 'lv.r2', 'lv.r3'], writes: ['lv.a1'] },
        { idx: 7, id: 'lr.wb', y: 626, h: 42, nodeType: 'op', icon: 'compress', unit: 'Vector', core: 'L302', title: 'sparse_blk_mi/li/oi', sub: '读 pv_acc(释放) → 写回 DDR', objId: 'qp.qk_raw', reads: ['lv.a1', 'lv.v_st'], writes: ['lv.vs4', 'lv.d_oi'] },
        { idx: 8, id: 'lr.it1', y: 702, h: 44, nodeType: 'op', icon: 'rope', unit: 'Mix', core: 'Iter 1', title: 'unroll 2 · S1 流水迭代', sub: 'S1 Pong 重叠 · L0C/UB 复用', objId: 'qp.kv_tile', reads: ['lv.d_kv', 'lv.m14_1', 'lv.l3', 'lv.l4', 'lv.r4', 'lv.r5', 'lv.r6', 'lv.r7'], writes: ['lv.a2', 'lv.a3', 'lv.vt3', 'lv.vs5', 'lv.vs6', 'lv.vs7'] },
        { idx: 9, id: 'lr.ret', y: 774, h: 40, nodeType: 'tensor', title: 'return (mi, li, oi, rope_cs)', sub: '→ csa_merge_pack_publish', objId: 'qp.qk_raw', reads: ['lv.d_oi'], writes: [] }
      ],
      columns: [
        { id: 'DDR', name: 'DDR / GM', space: 'DDR', x: 338, w: 148, budgetPx: 148, budgetKiB: 0, rawKiB: 0, finalKiB: 0, rawCount: 4, finalCount: 4, maxKiB: 100 },
        { id: 'Mat', name: 'Mat · L1', space: 'Mat', x: 498, w: 130, budgetPx: 112, budgetKiB: 512, rawKiB: 192, finalKiB: 160, rawCount: 3, finalCount: 2, maxKiB: 540,
          rails: [{ addrKiB: 0, label: '@32K' }, { addrKiB: 128, label: '@160K' }] },
        { id: 'Left', name: 'Left · L0A', space: 'Left', x: 640, w: 120, budgetPx: 102, budgetKiB: 64, rawKiB: 40, finalKiB: 16, rawCount: 8, finalCount: 2, maxKiB: 68,
          rails: [{ addrKiB: 0, label: '@0K' }, { addrKiB: 8, label: '@8K' }] },
        { id: 'Right', name: 'Right · L0B', space: 'Right', x: 772, w: 204, budgetPx: 86, budgetKiB: 64, rawKiB: 256, finalKiB: 64, rawCount: 8, finalCount: 2, maxKiB: 268,
          rails: [{ addrKiB: 0, label: '@0K' }, { addrKiB: 32, label: '@32K' }] },
        { id: 'Acc', name: 'Acc · L0C', space: 'Acc', x: 988, w: 164, budgetPx: 100, budgetKiB: 128, rawKiB: 160, finalKiB: 64, rawCount: 4, finalCount: 1, maxKiB: 172,
          rails: [{ addrKiB: 0, label: '@0K · acc_39' }] },
        { id: 'Vec', name: 'Vec · UB', space: 'Vec', x: 1164, w: 332, budgetPx: 196, budgetKiB: 192, rawKiB: 274, finalKiB: 48.8, rawCount: 30, finalCount: 5, maxKiB: 286,
          rails: [{ addrKiB: 0, label: '@32K' }, { addrKiB: 46, label: '@32.5K' }, { addrKiB: 72, label: '@48.8K' }] }
      ],
      pillars: [
        // ---- DDR / GM (Always visible from Step 0) ----
        { id: 'lv.d_q', col: 'DDR', objId: 'qp.q_tile', label: 'q_proj_out', origin: 'DDR 输入张量 [T_DYN,64,512]', sliceSummary: '切为 2×[32,512] (L1) → 4×8K (L0A)', kind: 'ddr', startRow: 0, endRow: 8.6, sizeKiB: 24, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 0, memRaw: 'DDR Input', memReuse: 'DDR Input', portRows: [0, 2, 3] },
        { id: 'lv.d_kv', col: 'DDR', objId: 'qp.kv_tile', label: 'ori/cmp_kv', origin: 'DDR 稀疏 KV [blk×32,512]', sliceSummary: 'gather 4×32行 → 1×128K (L1) → 4×32K (L0B)', kind: 'ddr', startRow: 0, endRow: 8.6, sizeKiB: 24, rawAddrKiB: 25, reuseAddrKiB: 25, minStep: 0, memRaw: 'DDR Input', memReuse: 'DDR Input', portRows: [0, 2, 8] },
        { id: 'lv.d_bias', col: 'DDR', objId: 'qp.qk_scaled', label: 'sparse_bias', origin: 'DDR 偏置表 [t_dim,640]', sliceSummary: '切行 → 1×[1,128] + mi/li 常驻 (UB)', kind: 'ddr', startRow: 0, endRow: 7.4, sizeKiB: 24, rawAddrKiB: 50, reuseAddrKiB: 50, minStep: 0, memRaw: 'DDR Input', memReuse: 'DDR Input', portRows: [1, 4] },
        { id: 'lv.d_oi', col: 'DDR', objId: 'qp.qk_raw', label: 'blk_oi/mi', origin: 'DDR 输出张量 [t_blk,512]', sliceSummary: '接收 oi_norm 切片写回', derivedFrom: ['lv.vs4'], lineageLabel: '↑ 写回 DDR', kind: 'ddr', startRow: 7, endRow: 9.2, sizeKiB: 24, rawAddrKiB: 75, reuseAddrKiB: 75, minStep: 0, memRaw: 'DDR Output', memReuse: 'DDR Output', portRows: [7, 9] },

        // ---- Mat · L1 (3 -> 2, 192K -> 160K) ----
        { id: 'lv.m14_0', col: 'Mat', objId: 'qp.kv_tile', label: 'qk_kv', parentId: 'lv.d_kv', lineageLabel: '✂ 4×32行', origin: '✂ ori/cmp_kv (128K)', kind: 'slice', startRow: 2, endRow: 7.4, sizeKiB: 128, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_mat_14', memReuse: 'mat_14 @32K', portRows: [2, 3, 6] },
        { id: 'lv.m25_0', col: 'Mat', objId: 'qp.q_tile', label: 'qk_q', parentId: 'lv.d_q', lineageLabel: '✂ 2×32行', origin: '✂ q_proj_out (32K)', kind: 'slice', startRow: 2, endRow: 8.6, sizeKiB: 32, rawAddrKiB: 136, reuseAddrKiB: 136, minStep: 1, memRaw: 'mem_mat_25', memReuse: 'mat_25 @160K', portRows: [2, 3] },
        { id: 'lv.m14_1', col: 'Mat', objId: 'qp.kv_tile', label: 'qk_kv(S1)', parentId: 'lv.d_kv', lineageLabel: '✂ Iter1', origin: '✂ Iter1 (复用 mat_14)', kind: 'slice', startRow: 7.3, endRow: 8.9, sizeKiB: 128, rawAddrKiB: 220, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_mat_26', memReuse: 'mat_14 @32K (复用)', portRows: [8] },

        // ---- Left · L0A (8 -> 2, 40K -> 16K) ----
        { id: 'lv.l0', col: 'Left', objId: 'qp.q_tile', label: 'l0_a(S0)', parentId: 'lv.m25_0', lineageLabel: '→ 4×8K', origin: '✂ qk_q → L0A Ping', kind: 'ping', startRow: 2.7, endRow: 4.1, sizeKiB: 8, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_left_27', memReuse: 'left_27 @0K (Ping)', portRows: [3] },
        { id: 'lv.l1', col: 'Left', objId: 'qp.q_tile', label: 'l0_a(S1)', parentId: 'lv.m25_0', lineageLabel: '→ Pong', origin: '✂ 1→2 Pong', kind: 'pong', startRow: 3.4, endRow: 6.3, sizeKiB: 8, rawAddrKiB: 10, reuseAddrKiB: 10, minStep: 2, memRaw: 'mem_left_29', memReuse: 'left_29 @8K (Pong)', portRows: [3, 6] },
        { id: 'lv.l2', col: 'Left', objId: 'qp.q_tile', label: 'l0_a_pv', parentId: 'lv.vs3', lineageLabel: '→ prob', origin: '⚡ prob→L0A', kind: 'ping', startRow: 5.7, endRow: 6.6, sizeKiB: 8, rawAddrKiB: 20, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_left_30', memReuse: 'left_27 @0K (复用)', portRows: [6] },
        { id: 'lv.l3', col: 'Left', objId: 'qp.q_tile', label: 'l0_a_it1', parentId: 'lv.m25_0', lineageLabel: '→ Iter1', origin: '✂ Iter1 Ping', kind: 'ping', startRow: 7.5, endRow: 8.4, sizeKiB: 8, rawAddrKiB: 30, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_left_31', memReuse: 'left_27 @0K (复用)', portRows: [8] },
        { id: 'lv.l4', col: 'Left', objId: 'qp.q_tile', label: 'l0_a_it1b', parentId: 'lv.m25_0', lineageLabel: '→ Pong', origin: '✂ Iter1 Pong', kind: 'pong', startRow: 8.0, endRow: 8.9, sizeKiB: 8, rawAddrKiB: 40, reuseAddrKiB: 10, minStep: 3, memRaw: 'mem_left_32', memReuse: 'left_29 @8K (复用)', portRows: [8] },

        // ---- Right · L0B (8 -> 2, 256K 溢出 4x! -> 64K 100% 满载) ----
        { id: 'lv.r0', col: 'Right', objId: 'qp.kv_tile', label: 'l0_b(S0)', parentId: 'lv.m14_0', lineageLabel: '→ 4×32K', origin: '✂ qk_kv → L0B Ping', kind: 'ping', startRow: 2.0, endRow: 3.9, sizeKiB: 32, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_right_28', memReuse: 'right_28 @0K (Ping)', portRows: [3] },
        { id: 'lv.r1', col: 'Right', objId: 'qp.kv_tile', label: 'l0_b(S1)', parentId: 'lv.m14_0', lineageLabel: '→ Pong', origin: '✂ 1→2 Pong', kind: 'pong', startRow: 3.1, endRow: 6.2, sizeKiB: 32, rawAddrKiB: 32, reuseAddrKiB: 32, minStep: 2, memRaw: 'mem_right_30', memReuse: 'right_30 @32K (Pong)', portRows: [3, 6] },
        { id: 'lv.r2', col: 'Right', objId: 'qp.kv_tile', label: 'l0_b_pv', parentId: 'lv.m14_0', lineageLabel: '→ PV 32K', origin: '✂ qk_kv → PV L0B', kind: 'ping', startRow: 5.6, endRow: 6.6, sizeKiB: 32, rawAddrKiB: 64, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_right_31', memReuse: 'right_28 @0K (复用)', portRows: [6] },
        { id: 'lv.r3', col: 'Right', objId: 'qp.kv_tile', label: 'l0_b_pv1', parentId: 'lv.m14_0', lineageLabel: '→ PV Pong', origin: '✂ PV Pong (32K)', kind: 'pong', startRow: 6.5, endRow: 7.4, sizeKiB: 32, rawAddrKiB: 96, reuseAddrKiB: 32, minStep: 3, memRaw: 'mem_right_32', memReuse: 'right_30 @32K (复用)', portRows: [6] },
        { id: 'lv.r4', col: 'Right', objId: 'qp.kv_tile', label: 'l0_b_i1a', parentId: 'lv.m14_1', lineageLabel: '→ Iter1', origin: '✂ Iter1 Ping (32K)', kind: 'ping', startRow: 7.3, endRow: 8.2, sizeKiB: 32, rawAddrKiB: 128, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_right_33', memReuse: 'right_28 @0K (复用)', portRows: [8] },
        { id: 'lv.r5', col: 'Right', objId: 'qp.kv_tile', label: 'l0_b_i1b', parentId: 'lv.m14_1', lineageLabel: '→ Pong', origin: '✂ Iter1 Pong (32K)', kind: 'pong', startRow: 7.8, endRow: 8.8, sizeKiB: 32, rawAddrKiB: 160, reuseAddrKiB: 32, minStep: 3, memRaw: 'mem_right_34', memReuse: 'right_30 @32K (复用)', portRows: [8] },
        { id: 'lv.r6', col: 'Right', objId: 'qp.kv_tile', label: 'l0_b_t0', parentId: 'lv.m14_1', lineageLabel: '→ tail', origin: '✂ tail Ping (32K)', kind: 'ping', startRow: 8.3, endRow: 8.9, sizeKiB: 32, rawAddrKiB: 192, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_right_35', memReuse: 'right_28 @0K (复用)', portRows: [8] },
        { id: 'lv.r7', col: 'Right', objId: 'qp.kv_tile', label: 'l0_b_t1', parentId: 'lv.m14_1', lineageLabel: '→ tail', origin: '✂ tail Pong (32K)', kind: 'pong', startRow: 8.3, endRow: 8.9, sizeKiB: 32, rawAddrKiB: 224, reuseAddrKiB: 32, minStep: 3, memRaw: 'mem_right_36', memReuse: 'right_30 @32K (复用)', portRows: [8] },

        // ---- Acc · L0C (STRICTLY from Left L0A + Right L0B ONLY!) ----
        { id: 'lv.a0', col: 'Acc', objId: 'qp.qk_raw', label: 'qk_raw(S0)', derivedFrom: ['lv.l0', 'lv.r0'], lineageLabel: '⚡ Q×Kᵀ', origin: '⚡ L285 matmul(QK) 诞生 · L286 释放', kind: 'derived', startRow: 3.0, endRow: 4.1, sizeKiB: 40, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_acc_39', memReuse: 'acc_39 @0K (4→1)', portRows: [3, 4] },
        { id: 'lv.a1', col: 'Acc', objId: 'qp.qk_raw', label: 'pv_acc(S0)', derivedFrom: ['lv.l2', 'lv.r2'], lineageLabel: '⚡ P×V', origin: '⚡ L296 matmul(PV) 诞生 · L302 释放', kind: 'derived', startRow: 6.0, endRow: 7.1, sizeKiB: 40, rawAddrKiB: 40, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_acc_40', memReuse: 'acc_39 @0K (错峰并道)', portRows: [6, 7] },
        { id: 'lv.a2', col: 'Acc', objId: 'qp.qk_raw', label: 'qk_raw(S1)', derivedFrom: ['lv.l3', 'lv.r4'], lineageLabel: '⚡ Iter1 QK', origin: '⚡ Iter1 QK 诞生 (错峰复用)', kind: 'derived', startRow: 7.6, endRow: 8.2, sizeKiB: 40, rawAddrKiB: 80, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_acc_41', memReuse: 'acc_39 @0K (错峰并道)', portRows: [8] },
        { id: 'lv.a3', col: 'Acc', objId: 'qp.qk_raw', label: 'pv_acc(S1)', derivedFrom: ['lv.l4', 'lv.r5'], lineageLabel: '⚡ Iter1 PV', origin: '⚡ Iter1 PV 诞生 (错峰复用)', kind: 'derived', startRow: 8.4, endRow: 9.0, sizeKiB: 40, rawAddrKiB: 120, reuseAddrKiB: 0, minStep: 3, memRaw: 'mem_acc_42', memReuse: 'acc_39 @0K (错峰并道)', portRows: [8] },

        // ---- Vec · UB (30 -> 5, 274K 溢出 1.43x! -> 48.8K 极速并道) ----
        { id: 'lv.v_st', col: 'Vec', objId: 'qp.qk_scaled', label: 'bias·mi·li', parentId: 'lv.d_bias', lineageLabel: '✂ 切行', origin: '✂ sparse_bias 常驻 (0.8K)', kind: 'slice', startRow: 1.0, endRow: 8.8, sizeKiB: 14, rawAddrKiB: 0, reuseAddrKiB: 0, minStep: 1, memRaw: 'mem_vec_14/18/22', memReuse: 'vec_14/18/22 @32K (常驻)', portRows: [1, 4, 5, 7] },
        { id: 'lv.vt0', col: 'Vec', objId: 'qp.qk_scaled', label: 'tmp_max', derivedFrom: ['lv.vs0'], lineageLabel: '⚡ row_max', origin: '⚡ L290 row_max 临时块', kind: 'derived', startRow: 4.8, endRow: 5.2, sizeKiB: 16, rawAddrKiB: 16, reuseAddrKiB: 46, minStep: 1, memRaw: 'mem_vec_17', memReuse: 'vec_17 @32.5K (6→1)', portRows: [5] },
        { id: 'lv.vt1', col: 'Vec', objId: 'qp.qk_scaled', label: 'tmp_sub', derivedFrom: ['lv.vt0'], lineageLabel: '⚡ expand_sub', origin: '⚡ L290 row_expand_sub', kind: 'derived', startRow: 5.25, endRow: 5.6, sizeKiB: 16, rawAddrKiB: 34, reuseAddrKiB: 46, minStep: 3, memRaw: 'mem_vec_19', memReuse: 'vec_17 @32.5K (并道复用)', portRows: [5] },
        { id: 'lv.vt2', col: 'Vec', objId: 'qp.qk_scaled', label: 'tmp_sum', derivedFrom: ['lv.vt1'], lineageLabel: '⚡ row_sum', origin: '⚡ L290 row_sum 归约', kind: 'derived', startRow: 5.65, endRow: 6.0, sizeKiB: 16, rawAddrKiB: 52, reuseAddrKiB: 46, minStep: 3, memRaw: 'mem_vec_20', memReuse: 'vec_17 @32.5K (并道复用)', portRows: [5] },
        { id: 'lv.vt3', col: 'Vec', objId: 'qp.qk_scaled', label: 'tmp(S1)', derivedFrom: ['lv.vs5'], lineageLabel: '⚡ Iter1', origin: '⚡ Iter1 softmax 临时块', kind: 'derived', startRow: 7.8, endRow: 8.6, sizeKiB: 16, rawAddrKiB: 70, reuseAddrKiB: 46, minStep: 3, memRaw: 'mem_vec_21..23', memReuse: 'vec_17 @32.5K (并道复用)', portRows: [8] },
        { id: 'lv.vs0', col: 'Vec', objId: 'qp.qk_scaled', label: 'qk_scaled', derivedFrom: ['lv.a0', 'lv.v_st'], lineageLabel: '⚡ scale', origin: '⚡ L286 mul 产出 (16K)', kind: 'derived', startRow: 4.0, endRow: 4.4, sizeKiB: 16, rawAddrKiB: 90, reuseAddrKiB: 72, minStep: 1, memRaw: 'mem_vec_27', memReuse: 'vec_27 @48.8K (18→1)', portRows: [4] },
        { id: 'lv.vs1', col: 'Vec', objId: 'qp.qk_scaled', label: 'qk_biased', derivedFrom: ['lv.vs0'], lineageLabel: '⚡ +bias', origin: '⚡ L286 +bias_row (16K)', kind: 'derived', startRow: 4.45, endRow: 4.85, sizeKiB: 16, rawAddrKiB: 110, reuseAddrKiB: 72, minStep: 3, memRaw: 'mem_vec_28', memReuse: 'vec_27 @48.8K (串行并道)', portRows: [4] },
        { id: 'lv.vs2', col: 'Vec', objId: 'qp.qk_scaled', label: 'qk_exp', derivedFrom: ['lv.vs1'], lineageLabel: '⚡ exp()', origin: '⚡ L290 exp() (16K)', kind: 'derived', startRow: 4.9, endRow: 5.35, sizeKiB: 16, rawAddrKiB: 130, reuseAddrKiB: 72, minStep: 3, memRaw: 'mem_vec_29', memReuse: 'vec_27 @48.8K (串行并道)', portRows: [5] },
        { id: 'lv.vs3', col: 'Vec', objId: 'qp.qk_scaled', label: 'prob_bf16', derivedFrom: ['lv.vs0', 'lv.vs2'], lineageLabel: '⚡ cast→PV', origin: '⚡ L290 cast(BF16) → PV', kind: 'derived', startRow: 5.4, endRow: 6.1, sizeKiB: 16, rawAddrKiB: 150, reuseAddrKiB: 72, minStep: 1, memRaw: 'mem_vec_30', memReuse: 'vec_27 @48.8K (串行并道)', portRows: [5, 6] },
        { id: 'lv.vs4', col: 'Vec', objId: 'qp.qk_scaled', label: 'oi_norm', derivedFrom: ['lv.a1'], lineageLabel: '⚡ 归一', origin: '⚡ L302 写回前归一 (16K)', kind: 'derived', startRow: 7.0, endRow: 7.45, sizeKiB: 16, rawAddrKiB: 170, reuseAddrKiB: 72, minStep: 1, memRaw: 'mem_vec_31', memReuse: 'vec_27 @48.8K (串行并道)', portRows: [7] },
        { id: 'lv.vs5', col: 'Vec', objId: 'qp.qk_scaled', label: 'scaled(S1)', derivedFrom: ['lv.a2'], lineageLabel: '⚡ Iter1', origin: '⚡ Iter1 scale/bias', kind: 'derived', startRow: 7.55, endRow: 8.0, sizeKiB: 16, rawAddrKiB: 192, reuseAddrKiB: 72, minStep: 3, memRaw: 'mem_vec_32..36', memReuse: 'vec_27 @48.8K (18→1)', portRows: [8] },
        { id: 'lv.vs6', col: 'Vec', objId: 'qp.qk_scaled', label: 'exp(S1)', derivedFrom: ['lv.vs5'], lineageLabel: '⚡ exp', origin: '⚡ Iter1 exp/cast', kind: 'derived', startRow: 8.05, endRow: 8.5, sizeKiB: 16, rawAddrKiB: 214, reuseAddrKiB: 72, minStep: 3, memRaw: 'mem_vec_37..40', memReuse: 'vec_27 @48.8K (18→1)', portRows: [8] },
        { id: 'lv.vs7', col: 'Vec', objId: 'qp.qk_scaled', label: 'norm(S1)', derivedFrom: ['lv.a3'], lineageLabel: '⚡ wb', origin: '⚡ Iter1 writeback', kind: 'derived', startRow: 8.55, endRow: 8.95, sizeKiB: 16, rawAddrKiB: 236, reuseAddrKiB: 72, minStep: 3, memRaw: 'mem_vec_41..45', memReuse: 'vec_27 @48.8K (18→1)', portRows: [8] }
      ]
    }
  };

  global.PASS_OP_ICONS = OP_ICON_PATHS;
  global.PASS_FLOW_SCENES = {
    csa_qk_pv: QK_PV_SCENE,
    csa_merge_pack: CSA_SCENE,
    paged_attention: PA_SCENE
  };
})(window);
