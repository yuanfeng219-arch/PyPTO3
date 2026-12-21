/* Real execution & compiler Pass dataflow bundle for DeepSeek V4 l3_decode_csa · qk_pv
 * Extracted verbatim from:
 * - Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/dfx_outputs/rank0/d0/deps.json
 * - Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/dfx_outputs/rank0/d0/name_map.json
 * - Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/dfx_outputs/rank0/d0/chip_swimlane_records.json
 * - Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/36_after_AllocateMemoryAddr.py
 * - Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump/40_after_AutoDeriveTaskDependencies.py
 * - Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/next_levels/decode_csa_test/orchestration/decode_csa_test.cpp
 * - Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/report/perf_hints.log
 */
window.__QK_PV_REAL_DATAFLOW__ = {
  sourceDataset: 'Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617',
  clockFreqHz: 50000000,
  qkTask: {
    taskId: '8589934645',
    label: 'qk_pv',
    kernelIds: [48, 49, 49],
    kernelNames: ['qk_pv_aic', 'qk_pv_aiv'],
    blockNum: 24,
    earlyDispatch: true,
    minStartTick: 4921709050531,
    maxEndTick: 4921709094833,
    durationUs: 886.0,
    coreRecordCount: 72,
    cppRef: 'next_levels/decode_csa_test/orchestration/decode_csa_test.cpp:1170-1195',
    irRef: 'passes_dump/40_after_AutoDeriveTaskDependencies.py:5007',
  },
  gmArgs: [
    {
      idx: 12, name: 'q_flat', dir: 'INPUT', role: 'data', allocKind: 'upstream',
      tensorId: '8184315482674367334', memRef: 'mem_ddr_60 (reshape)',
      dtype: 'BF16', shape: [16384, 512], strides: [512, 1], numel: 8388608, bytes: 16777216,
      bufferAddr: '0x12c2762c0000', bufferAddrDec: '20626597216256',
      producerTaskId: '12884901896', producerName: 'qproj_dequant_rms_nope_rope',
      targetPools: ['Mat', 'Left'], targetNodes: ['value.q', 'op.qk'],
      introPass: 0, note: 'Query 激活张量，由 Q 投影算子产出，按 head tile 搬入 AIC Mat/Left。'
    },
    {
      idx: 8, name: 'ori_kv_flat', dir: 'INPUT', role: 'data', allocKind: 'upstream',
      tensorId: '13868696125914013002', memRef: 'mem_ddr_33 (reshape)',
      dtype: 'BF16', shape: [16384, 512], strides: [512, 1], numel: 8388608, bytes: 16777216,
      bufferAddr: '0x12c08f000000', bufferAddrDec: '20618445586432',
      producerTaskId: '8589934637', producerName: 'kv_touch',
      targetPools: ['Mat', 'Right'], targetNodes: ['value.kv', 'op.qk', 'op.pv'],
      introPass: 0, note: '滑动窗口原始 KV Cache，按 window_swa_indices 间接 gather_row 到 AIC Mat (128KB)。'
    },
    {
      idx: 11, name: 'cmp_kv_flat', dir: 'INPUT', role: 'data', allocKind: 'upstream',
      tensorId: '11123813672741342027', memRef: 'mem_ddr_34 (reshape)',
      dtype: 'BF16', shape: [133120, 512], strides: [512, 1], numel: 68157440, bytes: 136314880,
      bufferAddr: '0x12c090000000', bufferAddrDec: '20618462363648',
      producerTaskId: '8589934618', producerName: 'rmsnorm_rope_cache_write',
      targetPools: ['Mat', 'Right'], targetNodes: ['value.kv', 'op.qk', 'op.pv'],
      introPass: 0, note: '压缩 KV Cache，按 cmp_sparse_indices + cmp_block_table 稀疏加载到 AIC Mat。'
    },
    {
      idx: 4, name: 'sparse_bias', dir: 'INPUT', role: 'data', allocKind: 'upstream',
      tensorId: '8408267851887486893', memRef: 'mem_ddr_169',
      dtype: 'FP32', shape: [256, 640], strides: [640, 1], numel: 163840, bytes: 655360,
      bufferAddr: '0x12c2b6080000', bufferAddrDec: '20627736032256',
      producerTaskId: '8589934641', producerName: 'csa_slots_build_valid_qk_plan',
      targetPools: ['Vec'], targetNodes: ['op.rowmax', 'op.exp', 'value.scores'],
      introPass: 0, note: '稀疏注意力偏置，AIV 加载至 UB (Vec) 叠加在 QK Score 上。'
    },
    {
      idx: 3, name: 'qk_order', dir: 'INPUT', role: 'index', allocKind: 'upstream',
      tensorId: '11632569908409529397', memRef: 'mem_ddr_172',
      dtype: 'INT32', shape: [1280], strides: [1], numel: 1280, bytes: 5120,
      bufferAddr: '0x12c29d9c0000', bufferAddrDec: '20627692375040',
      producerTaskId: '8589934641', producerName: 'csa_slots_build_valid_qk_plan',
      targetPools: ['Scalar'], targetNodes: ['scope.qk-pv', 'op.qk'],
      introPass: 0, note: '重排后的有效工作项队列，驱动 24 个 SPMD Block 标量索引领取。'
    },
    {
      idx: 5, name: 'valid_block_mask', dir: 'INPUT', role: 'index', allocKind: 'upstream',
      tensorId: '6739467296711084255', memRef: 'mem_ddr_171',
      dtype: 'INT32', shape: [256, 5], strides: [5, 1], numel: 1280, bytes: 5120,
      bufferAddr: '0x12c2b61a0000', bufferAddrDec: '20627737211904',
      producerTaskId: '8589934641', producerName: 'csa_slots_build_valid_qk_plan',
      targetPools: ['Scalar'], targetNodes: ['scope.qk-pv'],
      introPass: 0, note: '控制 AIC/AIV 是否跳过无效稀疏块分支（0 < valid_block_mask）。'
    },
    {
      idx: 9, name: 'cmp_sparse_indices', dir: 'INPUT', role: 'index', allocKind: 'upstream',
      tensorId: '15327284383962246039', memRef: 'mem_ddr_170',
      dtype: 'INT32', shape: [256, 512], strides: [512, 1], numel: 131072, bytes: 524288,
      bufferAddr: '0x12c2b6120000', bufferAddrDec: '20627736687616',
      producerTaskId: '8589934641', producerName: 'csa_slots_build_valid_qk_plan',
      targetPools: ['Scalar'], targetNodes: ['value.kv', 'op.qk'],
      introPass: 0, note: '压缩块稀疏索引，用于定位 cmp_kv_flat 的 gather 行地址。'
    },
    {
      idx: 6, name: 'position_ids_t1', dir: 'INPUT', role: 'index', allocKind: 'external',
      tensorId: '11976684884909435595', memRef: 'mem_ddr_46',
      dtype: 'INT32', shape: [256, 1], strides: [1, 1], numel: 256, bytes: 1024,
      bufferAddr: '0x12c09d800000', bufferAddrDec: '20618689336320',
      producerTaskId: null, producerName: 'external (host input)',
      targetPools: ['Scalar'], targetNodes: ['value.kv'],
      introPass: 0, note: '外部输入位置编码 ID，决定滑窗边界 qk_win_len。'
    },
    {
      idx: 7, name: 'window_swa_indices', dir: 'INPUT', role: 'index', allocKind: 'external',
      tensorId: '13425892803932218329', memRef: 'mem_ddr_40',
      dtype: 'INT32', shape: [256, 128], strides: [128, 1], numel: 32768, bytes: 131072,
      bufferAddr: '0x12c09d7dc000', bufferAddrDec: '20618689187840',
      producerTaskId: null, producerName: 'external (host input)',
      targetPools: ['Scalar'], targetNodes: ['value.kv'],
      introPass: 0, note: '外部输入滑窗索引表，用于 ori_kv_flat 间接行聚集。'
    },
    {
      idx: 10, name: 'cmp_block_table', dir: 'INPUT', role: 'index', allocKind: 'external',
      tensorId: '2749983157474074607', memRef: 'mem_ddr_35',
      dtype: 'INT32', shape: [32, 8192], strides: [8192, 1], numel: 262144, bytes: 1048576,
      bufferAddr: '0x12c0b3fa0000', bufferAddrDec: '20619066343424',
      producerTaskId: null, producerName: 'external (host input)',
      targetPools: ['Scalar'], targetNodes: ['value.kv'],
      introPass: 0, note: '外部页表，映射逻辑压缩块到物理页。'
    },
    {
      idx: 0, name: 'sparse_blk_li', dir: 'OUTPUT_EXISTING', role: 'output', allocKind: 'orch_alloc',
      tensorId: '2213423453327604433', memRef: 'mem_ddr_177 (alloc_37)',
      dtype: 'FP32', shape: [81920, 1], strides: [1, 1], numel: 81920, bytes: 327680,
      bufferAddr: '0x12c2b61f2000', bufferAddrDec: '20627737544704',
      consumerTaskId: '8589934647', consumerName: 'csa_merge_pack_publish',
      targetPools: ['Vec'], targetNodes: ['op.rowsum', 'value.output'],
      introPass: 0, note: '由 AICPU alloc_tensors 预分配，AIV 写出在线 Softmax 分母 l_i。'
    },
    {
      idx: 1, name: 'sparse_blk_mi', dir: 'OUTPUT_EXISTING', role: 'output', allocKind: 'orch_alloc',
      tensorId: '6587304180697877190', memRef: 'mem_ddr_176 (alloc_36)',
      dtype: 'FP32', shape: [81920, 1], strides: [1, 1], numel: 81920, bytes: 327680,
      bufferAddr: '0x12c2b61a2000', bufferAddrDec: '20627737217024',
      consumerTaskId: '8589934647', consumerName: 'csa_merge_pack_publish',
      targetPools: ['Vec'], targetNodes: ['op.rowmax', 'value.output'],
      introPass: 0, note: '由 AICPU alloc_tensors 预分配，AIV 写出在线 Softmax 最大值 m_i。'
    },
    {
      idx: 2, name: 'sparse_blk_oi', dir: 'OUTPUT_EXISTING', role: 'output', allocKind: 'orch_alloc',
      tensorId: '13515042985907680112', memRef: 'mem_ddr_178 (alloc_38)',
      dtype: 'FP32', shape: [81920, 512], strides: [512, 1], numel: 41943040, bytes: 167772160,
      bufferAddr: '0x12c2b6242000', bufferAddrDec: '20627737872384',
      consumerTaskId: '8589934647', consumerName: 'csa_merge_pack_publish',
      targetPools: ['Acc', 'Vec'], targetNodes: ['op.pv', 'value.output'],
      introPass: 0, note: '由 AICPU alloc_tensors 预分配（160 MB），写出稀疏块 PV 累加输出 O_i。'
    },
    {
      idx: 13, name: 'gm_pipe_buffer_1', dir: 'OUTPUT_EXISTING', role: 'pipe', allocKind: 'pass_injected',
      tensorId: '18141651258223206093', memRef: 'mem_ddr_179 (manual_dep=True)',
      dtype: 'FP32', shape: [393216], strides: [1], numel: 393216, bytes: 1572864,
      bufferAddr: '0x12c29d9c1800', bufferAddrDec: '20627692381184',
      producerTaskId: null, producerName: 'Pass P24 InjectGMPipeBuffer',
      targetPools: ['Pipe', 'Acc', 'Vec'], targetNodes: ['value.scores', 'value.probs'],
      introPass: 24, note: 'P24 编译器自动注入的跨核 GM 交换缓冲（24 cores × 2 slots × 32 KB），用于 AIC↔AIV 传递 QK Score 与 Prob。'
    }
  ],
  pipeSlots: [
    {
      id: 'pipe.c2v', name: 'qk_pv_c2v_slot_buffer', dir: 'AIC → AIV',
      owner: 'qk_pv_aiv (reserve) / qk_pv_aic (import)',
      totalBytes: 32768, slotSize: 16384, slotNum: 2, dirMask: 3, introPass: 29,
      payload: 'QK Score Tile (FP32)',
      irRef: 'passes_dump/36_after_AllocateMemoryAddr.py:2960-2961'
    },
    {
      id: 'pipe.v2c', name: 'qk_pv_v2c_slot_buffer', dir: 'AIV → AIC',
      owner: 'qk_pv_aic (reserve) / qk_pv_aiv (import)',
      totalBytes: 32768, slotSize: 16384, slotNum: 2, dirMask: 3, introPass: 29,
      payload: 'Softmax Prob Tile (BF16)',
      irRef: 'passes_dump/36_after_AllocateMemoryAddr.py:2769-2771'
    }
  ],
  sramPools: [
    {
      pool: 'Mat', core: 'AIC', label: 'Mat (L1)', capacityBytes: 524288,
      allocs: [
        { id: 'mem_mat_14', bytes: 131072, offset: 32768, role: 'KV Gather Tile [128,512] BF16', reuseCount: 4, gmSources: ['ori_kv_flat', 'cmp_kv_flat'] },
        { id: 'mem_mat_25', bytes: 32768, offset: 0, role: 'Q Tile [32,512] BF16', reuseCount: 2, gmSources: ['q_flat'] }
      ]
    },
    {
      pool: 'Left', core: 'AIC', label: 'Left (L0A)', capacityBytes: 65536,
      allocs: [
        { id: 'mem_left_27', bytes: 8192, offset: 0, role: 'Matmul A · Slot 0', reuseCount: 2, gmSources: ['q_flat'] },
        { id: 'mem_left_29', bytes: 8192, offset: 8192, role: 'Matmul A · Slot 1', reuseCount: 2, gmSources: ['q_flat'] }
      ]
    },
    {
      pool: 'Right', core: 'AIC', label: 'Right (L0B)', capacityBytes: 65536,
      allocs: [
        { id: 'mem_right_28', bytes: 32768, offset: 0, role: 'Matmul B · Slot 0', reuseCount: 2, gmSources: ['ori_kv_flat', 'cmp_kv_flat'] },
        { id: 'mem_right_30', bytes: 32768, offset: 32768, role: 'Matmul B · Slot 1', reuseCount: 2, gmSources: ['ori_kv_flat', 'cmp_kv_flat'] }
      ]
    },
    {
      pool: 'Acc', core: 'AIC', label: 'Acc (L0C)', capacityBytes: 131072,
      allocs: [
        { id: 'mem_acc_39', bytes: 65536, offset: 0, role: 'QK / PV Accumulator FP32', reuseCount: 3, gmSources: ['sparse_blk_oi', 'gm_pipe_buffer_1'] }
      ]
    },
    {
      pool: 'Vec', core: 'AIV', label: 'Vec (UB)', capacityBytes: 196608,
      perfHint: {
        code: 'PH-MR-001',
        pass: 35,
        summary: '软件流水请求 depth=2（32768 B/stage），因共驻 buffer 压力仅放下 1 份，相邻迭代共享存储并引入 WAR/WAW 串行反依赖',
        sourceLoc: 'decode_csa.py:397:9'
      },
      allocs: [
        { id: 'mem_vec_27', bytes: 32768, offset: 17152, role: 'Softmax / Pipe Buffer (depth 2→1 退化)', reuseCount: 5, degraded: true, gmSources: ['sparse_bias', 'gm_pipe_buffer_1', 'sparse_blk_oi'] },
        { id: 'mem_vec_17', bytes: 16384, offset: 512, role: 'Score / Exp Work Tile FP32', reuseCount: 4, gmSources: ['sparse_bias', 'gm_pipe_buffer_1'] },
        { id: 'mem_vec_14', bytes: 512, offset: 0, role: 'RowMax / RowSum Vec [128]', reuseCount: 3, gmSources: ['sparse_blk_mi', 'sparse_blk_li'] },
        { id: 'mem_vec_18', bytes: 128, offset: 16896, role: 'm_i Running State', reuseCount: 2, gmSources: ['sparse_blk_mi'] },
        { id: 'mem_vec_22', bytes: 128, offset: 17024, role: 'l_i Running State', reuseCount: 2, gmSources: ['sparse_blk_li'] }
      ]
    }
  ],
  // 1-hop runtime + compiler dependency neighborhood around qk_pv (8589934645)
  neighborhood: {
    upstream: [
      {
        taskId: '8589934641', name: 'csa_slots_build_valid_qk_plan', shortName: 'valid_qk_plan',
        coreKind: 'AIV', blockNum: 1,
        endTick: 4921709050067, leadUs: 9.3, isCritical: true,
        edges: [
          { source: 'explicit', arg: -1, flags: ['wait', 'retain'], label: 'qk_plan_tid (显式同步)', note: 'P40 AutoDeriveTaskDependencies 保留的显式任务依赖' },
          { source: 'tensormap', arg: 3, tensorId: '11632569908409529397', tensorName: 'qk_order', shape: '[1280] INT32', overlap: 'covered', flags: ['wait'] },
          { source: 'tensormap', arg: 4, tensorId: '8408267851887486893', tensorName: 'sparse_bias', shape: '[256,640] FP32', overlap: 'covered', flags: ['wait'] },
          { source: 'tensormap', arg: 5, tensorId: '6739467296711084255', tensorName: 'valid_block_mask', shape: '[256,5] INT32', overlap: 'covered', flags: ['wait'] },
          { source: 'tensormap', arg: 9, tensorId: '15327284383962246039', tensorName: 'cmp_sparse_indices', shape: '[256,512] INT32', overlap: 'covered', flags: ['wait'] }
        ]
      },
      {
        taskId: '8589934618', name: 'rmsnorm_rope_cache_write', shortName: 'cmp_cache_write',
        coreKind: 'AIV', blockNum: 32,
        endTick: 4921709041251, leadUs: 185.6, isCritical: false,
        edges: [
          { source: 'tensormap', arg: 11, tensorId: '11123813672741342027', tensorName: 'cmp_kv_flat', shape: '[133120,512] BF16', overlap: 'covered', flags: ['wait'] }
        ]
      },
      {
        taskId: '8589934637', name: 'kv_touch', shortName: 'kv_touch',
        coreKind: 'AIV', blockNum: 1,
        endTick: 4921709000114, leadUs: 1008.3, isCritical: false,
        edges: [
          { source: 'tensormap', arg: 8, tensorId: '13868696125914013002', tensorName: 'ori_kv_flat', shape: '[16384,512] BF16', overlap: 'covered', flags: ['wait'] }
        ]
      },
      {
        taskId: '12884901896', name: 'qproj_dequant_rms_nope_rope', shortName: 'qproj_rope',
        coreKind: 'AIV', blockNum: 16,
        endTick: 4921708953405, leadUs: 1942.5, isCritical: false,
        edges: [
          { source: 'tensormap', arg: 12, tensorId: '8184315482674367334', tensorName: 'q_flat', shape: '[16384,512] BF16', overlap: 'other', flags: ['wait'] }
        ]
      },
      {
        taskId: '8589934619', name: 'cache_ready_dep (barrier)', shortName: 'cache_ready_dep',
        coreKind: 'SYNC', blockNum: 1,
        endTick: null, leadUs: null, isCritical: false,
        edges: [
          { source: 'explicit', arg: -1, flags: ['wait', 'retain'], label: 'cache_ready_dep (显式保序)', note: '汇合 ori_cache_write 与 cmp_cache_write 的显式同步句柄' }
        ]
      },
      {
        taskId: 'alloc_group', name: 'AICPU alloc_tensors (8 个缓冲)', shortName: 'alloc_tensors ×8',
        coreKind: 'ALLOC', blockNum: 0,
        endTick: null, leadUs: null, isCritical: false,
        edges: [
          { source: 'creator', arg: 0, tensorId: '2213423453327604433', tensorName: 'sparse_blk_li', shape: '[81920,1] FP32', flags: ['wait', 'retain'] },
          { source: 'creator', arg: 1, tensorId: '6587304180697877190', tensorName: 'sparse_blk_mi', shape: '[81920,1] FP32', flags: ['wait', 'retain'] },
          { source: 'creator', arg: 2, tensorId: '13515042985907680112', tensorName: 'sparse_blk_oi', shape: '[81920,512] FP32', flags: ['wait', 'retain'] },
          { source: 'creator', arg: 3, tensorId: '11632569908409529397', tensorName: 'qk_order', shape: '[1280] INT32', flags: ['wait', 'retain'] },
          { source: 'creator', arg: 4, tensorId: '8408267851887486893', tensorName: 'sparse_bias', shape: '[256,640] FP32', flags: ['wait', 'retain'] },
          { source: 'creator', arg: 5, tensorId: '6739467296711084255', tensorName: 'valid_block_mask', shape: '[256,5] INT32', flags: ['wait', 'retain'] },
          { source: 'creator', arg: 9, tensorId: '15327284383962246039', tensorName: 'cmp_sparse_indices', shape: '[256,512] INT32', flags: ['wait', 'retain'] },
          { source: 'creator', arg: 12, tensorId: '8184315482674367334', tensorName: 'q_flat', shape: '[16384,512] BF16', flags: ['wait', 'retain'] }
        ]
      }
    ],
    downstream: [
      {
        taskId: '8589934647', name: 'csa_merge_pack_publish', shortName: 'merge_pack_publish',
        coreKind: 'AIV', blockNum: 48,
        startTick: 4921709094929, handoffUs: 1.9, isCritical: true,
        edges: [
          { source: 'tensormap', arg: 1, tensorId: '6587304180697877190', tensorName: 'sparse_blk_mi', shape: '[81920,1] FP32', overlap: 'covered', flags: ['wait'] },
          { source: 'tensormap', arg: 2, tensorId: '2213423453327604433', tensorName: 'sparse_blk_li', shape: '[81920,1] FP32', overlap: 'covered', flags: ['wait'] },
          { source: 'tensormap', arg: 3, tensorId: '13515042985907680112', tensorName: 'sparse_blk_oi', shape: '[81920,512] FP32', overlap: 'covered', flags: ['wait'] },
          { source: 'explicit', arg: -1, flags: ['wait', 'retain'], label: 'qk_tid (显式保序)', note: '确保 24 个 SPMD Block 全部完成后再合并发布' }
        ]
      }
    ]
  },
  // Intra-kernel semantic dependencies highlighted in Data Dependency view
  intraDeps: [
    {
      id: 'intra.idx.kv',
      kind: 'index',
      title: '间接寻址索引依赖（gather_row）',
      from: 'qk_order / window_swa_indices / cmp_sparse_indices',
      to: 'value.kv (AIC Mat 128KB)',
      passRange: [0, 51],
      note: '标量索引表决定 KV Cache 的非连续行加载地址，这也是外部必须保留 cache_ready_dep 显式同步的原因。'
    },
    {
      id: 'intra.pipe.c2v',
      kind: 'pipe',
      title: '跨核 Pipe 交接依赖（AIC → AIV）',
      from: 'op.qk (Acc 64KB)',
      to: 'op.rowmax (Vec UB)',
      passRange: [23, 51],
      note: '通过 qk_pv_c2v_slot_buffer (2×16KB) 与 gm_pipe_buffer_1 传递 QK Score Tile。'
    },
    {
      id: 'intra.pipe.v2c',
      kind: 'pipe',
      title: '跨核 Pipe 交接依赖（AIV → AIC）',
      from: 'op.exp (Vec UB)',
      to: 'op.pv (Left/Acc)',
      passRange: [23, 51],
      note: '通过 qk_pv_v2c_slot_buffer (2×16KB) 回传 Softmax 概率矩阵 P 给 Cube 核执行 PV。'
    },
    {
      id: 'intra.anti.phmr001',
      kind: 'anti',
      title: 'P35 复用反依赖 · PH-MR-001（WAR / WAW）',
      from: 'mem_vec_27 (iter i 消费)',
      to: 'mem_vec_27 (iter i+1 写入)',
      passRange: [35, 51],
      note: 'Vec 请求软件流水 depth=2（32768 B/stage），但共驻 buffer 压力导致仅能分配 1 份，相邻迭代共享同一物理偏移而串行化。'
    }
  ]
};

/* Patch native PASS_FLOW_SCENES.csa_qk_pv.liveness DDR/GM tier in-place
 * so real deps.json GM tensors & P24 gm_pipe_buffer_1 render natively inside the DDR / GM row
 * instead of adding a duplicate bottom section.
 */
(function patchNativeLivenessWithRealData() {
  const lv = window.PASS_FLOW_SCENES && window.PASS_FLOW_SCENES.csa_qk_pv && window.PASS_FLOW_SCENES.csa_qk_pv.liveness;
  if (!lv || !Array.isArray(lv.pillars) || !Array.isArray(lv.columns)) return;

  const ddrCol = lv.columns.find((c) => c.id === 'DDR');
  if (ddrCol) {
    ddrCol.rawCount = 6;
    ddrCol.finalCount = 6;
    ddrCol.maxKiB = 150;
  }

  const byId = new Map(lv.pillars.map((p) => [p.id, p]));

  const qPillar = byId.get('lv.d_q');
  if (qPillar) {
    qPillar.label = 'q_flat · 16MB';
    qPillar.origin = 'DDR 输入 [16384,512] BF16 · 0x12c2762c0000';
    qPillar.sliceSummary = 'from qproj_rope → 切为 32K (L1) → 2×8K (L0A)';
    qPillar.memRaw = 'mem_ddr_60 · 0x12c2762c0000';
    qPillar.memReuse = 'mem_ddr_60 · 0x12c2762c0000';
    qPillar.realGmNames = ['q_flat'];
  }

  const kvPillar = byId.get('lv.d_kv');
  if (kvPillar) {
    kvPillar.label = 'ori/cmp_kv · 146MB';
    kvPillar.origin = 'DDR 稀疏 KV (ori 16MB + cmp 130MB)';
    kvPillar.sliceSummary = 'from kv_touch & cmp_cache_write → gather 128K (L1) → 2×32K (L0B)';
    kvPillar.memRaw = 'mem_ddr_33/34 · 0x12c08f000000';
    kvPillar.memReuse = 'mem_ddr_33/34 · 0x12c08f000000';
    kvPillar.realGmNames = ['ori_kv_flat', 'cmp_kv_flat'];
  }

  const biasPillar = byId.get('lv.d_bias');
  if (biasPillar) {
    biasPillar.label = 'sparse_bias · 640KB';
    biasPillar.origin = 'DDR 偏置表 [256,640] FP32 · 0x12c2b6080000';
    biasPillar.sliceSummary = 'from valid_qk_plan → AIV UB (mem_vec_14/17/27)';
    biasPillar.memRaw = 'mem_ddr_169 · 0x12c2b6080000';
    biasPillar.memReuse = 'mem_ddr_169 · 0x12c2b6080000';
    biasPillar.realGmNames = ['sparse_bias'];
  }

  const oiPillar = byId.get('lv.d_oi');
  if (oiPillar) {
    oiPillar.label = 'blk_oi/mi/li · 161MB';
    oiPillar.origin = 'DDR 预分配输出 (alloc_36..38 · 160MB + 640KB)';
    oiPillar.sliceSummary = '写回后交接 csa_merge_pack_publish (+1.9 μs)';
    oiPillar.memRaw = 'mem_ddr_176..178 · alloc_tensors';
    oiPillar.memReuse = 'mem_ddr_176..178 · alloc_tensors';
    oiPillar.rawAddrKiB = 125;
    oiPillar.reuseAddrKiB = 125;
    oiPillar.realGmNames = ['sparse_blk_oi', 'sparse_blk_mi', 'sparse_blk_li'];
  }

  // Insert 2 real DDR pillars directly into the native DDR / GM tier:
  // 1) 6 sparse index / page-table tensors (qk_order, valid_block_mask, cmp_sparse_indices, window_swa_indices, cmp_block_table, position_ids_t1)
  // 2) P24 Pass-injected gm_pipe_buffer_1 (1.5 MB cross-core GM exchange buffer)
  if (!byId.has('lv.d_idx')) {
    lv.pillars.splice(3, 0, {
      id: 'lv.d_idx',
      col: 'DDR',
      objId: 'qp.kv_tile',
      label: 'qk_order/idx · 1.7MB',
      origin: 'DDR 稀疏索引与页表 (6 张 INT32 表 · Scalar 寻址)',
      sliceSummary: 'qk_order + mask + cmp/swa indices → 驱动 AIC gather_row',
      kind: 'ddr',
      startRow: 0,
      endRow: 6.8,
      sizeKiB: 24,
      rawAddrKiB: 75,
      reuseAddrKiB: 75,
      minStep: 0,
      memRaw: 'mem_ddr_35/40/46/170..172',
      memReuse: 'mem_ddr_35/40/46/170..172',
      portRows: [0, 1, 2],
      realGmNames: ['qk_order', 'valid_block_mask', 'cmp_sparse_indices', 'window_swa_indices', 'cmp_block_table', 'position_ids_t1'],
    });
  }

  if (!byId.has('lv.d_pipe')) {
    lv.pillars.splice(4, 0, {
      id: 'lv.d_pipe',
      col: 'DDR',
      objId: 'qp.qk_raw',
      label: 'gm_pipe_buf · 1.5MB',
      origin: 'P24 InjectGMPipeBuffer 注入 [393216] FP32 · 0x12c29d9c1800',
      sliceSummary: '24 cores × 2 slots × 32KB · AIC↔AIV 跨核交换缓冲',
      derivedFrom: ['lv.a0'],
      lineageLabel: '⇄ P24 跨核 GM',
      kind: 'ddr',
      startRow: 3.2,
      endRow: 8.6,
      sizeKiB: 24,
      rawAddrKiB: 100,
      reuseAddrKiB: 100,
      minStep: 1,
      memRaw: 'mem_ddr_179 (P24 Pipe)',
      memReuse: 'mem_ddr_179 (P24 Pipe)',
      portRows: [3, 4, 6],
      realGmNames: ['gm_pipe_buffer_1'],
    });
  }

  // Fix typo above if any (none) and annotate Vec mem_vec_27 pillars with PH-MR-001 hint
  lv.pillars.forEach((p) => {
    if (p.col === 'Vec' && String(p.memReuse || '').includes('vec_27')) {
      p.phMr001 = true;
    }
  });
})();

