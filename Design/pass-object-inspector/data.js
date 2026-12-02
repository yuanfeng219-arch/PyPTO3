/* Pass Object Inspector · Real-dump backed compilation dataset
 * Grounded in:
 *  1) Data/paged attention .../passes_dump (00_frontend.py .. 59_after_LowerTileToBuffer.py)
 *  2) Design/csa-pass-field/data/callable-probe/snapshots (00_frontend.py .. 51_after_MaterializeValidShapeSymbols.py)
 */
(function registerPassObjectData(global) {
  'use strict';

  const PAGED_ATTENTION_PASSES = [
    { idx: 0, name: 'Frontend', phase: 'Frontend', changed: true, cat: 'create', produced: ['TypeChecked'], invalidated: [], summary: '解析 @pl.program 前端 AST：包含 1 个 Inline 核函数与 1 个 Orchestration 编排入口。' },
    { idx: 1, name: 'InlineFunctions', phase: 'Frontend', changed: true, cat: 'split', produced: ['InlineFunctionsEliminated'], invalidated: [], summary: '将 paged_attention_pypto_swpipe 内联展开至编排函数，局部变量生成 _inline0..88 血缘后缀。' },
    { idx: 2, name: 'UnrollLoops', phase: 'Frontend', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无 pl.unroll 静态展开循环，IR 保持不变。' },
    { idx: 3, name: 'CtrlFlowTransform', phase: 'Frontend', changed: false, cat: 'noop', produced: ['StructuredCtrlFlow'], invalidated: [], summary: '无非结构化 break/continue，IR 保持不变。' },
    { idx: 4, name: 'ConvertToSSA', phase: 'SSA & Norm', changed: true, cat: 'split', produced: ['SSAForm'], invalidated: ['NormalizedStmtStructure'], summary: '转换为静态单赋值形式（__ssa_v0、__iter_v1），显式化循环携带变量与分支合流。' },
    { idx: 5, name: 'Simplify', phase: 'SSA & Norm', changed: true, cat: 'lower', produced: [], invalidated: [], summary: '折叠常量算术表达式（如 128 - 1 → 127，512 - 1 → 511）并清理死标量绑定。' },
    { idx: 6, name: 'NormalizeStmtStructure', phase: 'SSA & Norm', changed: false, cat: 'noop', produced: ['NormalizedStmtStructure'], invalidated: [], summary: '语句块已处于规整平铺形式。' },
    { idx: 7, name: 'FlattenCallExpr', phase: 'SSA & Norm', changed: true, cat: 'lower', produced: ['NoNestedCalls'], invalidated: ['NormalizedStmtStructure'], summary: '将嵌套算子调用拆解为三地址码临时变量（t, t_1 .. t_62）。' },
    { idx: 8, name: 'OutlineHierarchyScopes', phase: 'Outline', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无显式 pl.at 层级作用域。' },
    { idx: 9, name: 'OutlineGraphScopes', phase: 'Outline', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无子图级 Graph 作用域。' },
    { idx: 10, name: 'OutlineIncoreScopes', phase: 'Outline', changed: true, cat: 'split', produced: ['SplitIncoreOrch'], invalidated: [], summary: '从 SPMD 作用域内提取设备核函数 attn_swpipe (FunctionType.InCore)。' },
    { idx: 11, name: 'OutlineClusterScopes', phase: 'Outline', changed: true, cat: 'split', produced: ['ClusterOutlined'], invalidated: [], summary: '提取 24 核并发启动包装函数 attn_swpipe_spmd (FunctionType.Spmd, sync_start=True)。' },
    { idx: 12, name: 'ConvertTensorToTileOps', phase: 'Tile Lowering', changed: true, cat: 'lower', produced: ['IncoreTileOps'], invalidated: [], summary: '将 InCore 内的 pl.Tensor 值与 tensor.* 算子降级为 pl.Tile 与 tile.load/muls/store。' },
    { idx: 13, name: 'OptimizeOrchTensors', phase: 'Tile Lowering', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '编排侧 DDR 传输张量已静态复用，无需消除冗余 tensor.create。' },
    { idx: 14, name: 'LowerCompositeOps', phase: 'Tile Lowering', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无 tile.sin/cos 或需在此阶段展开的复合算子。' },
    { idx: 15, name: 'FlattenTileNdTo2D', phase: 'Tile Lowering', changed: true, cat: 'lower', produced: ['TileOps2D'], invalidated: [], summary: '将所有高于 2D 或 1D 切片视图规整为 PTO-ISA 要求的 2D Tile 形状。' },
    { idx: 16, name: 'BlockNzTensorViews', phase: 'Tile Lowering', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无 NZ 分形张量视图。' },
    { idx: 17, name: 'BlockMxScaleTensorViews', phase: 'Tile Lowering', changed: true, cat: 'space', produced: [], invalidated: [], summary: '标记 mx_tensor_views_blocked 函数属性，固化张量视图契约。' },
    { idx: 18, name: 'LegalizeTileCast', phase: 'Tile Lowering', changed: false, cat: 'noop', produced: [], invalidated: [], summary: 'FP32 → BF16 cast 舍入模式合法，无需额外拆分。' },
    { idx: 19, name: 'AutoTileMatmulL0', phase: 'Tile Lowering', changed: false, cat: 'noop', produced: [], invalidated: [], summary: 'QK [16,128]×[128,128] 与 PV 分块均在 L0 容量内，保留单步 tile.matmul / matmul_acc。' },
    { idx: 20, name: 'CanonicalizeTileSlice', phase: 'Space & Layout', changed: true, cat: 'space', produced: [], invalidated: [], summary: '将残留 tile.slice 规整为显式偏移的 tile.extract 操作。' },
    { idx: 21, name: 'InferTileMemorySpace', phase: 'Space & Layout', changed: true, cat: 'space', produced: ['TileMemoryInferred'], invalidated: [], summary: '求解全部 Tile 的片上存储空间（Mat/Left/Right/Acc/Vec），并在 Mat→Left/Right 边界插入 tile.move。' },
    { idx: 22, name: 'InsertMxScaleAddr', phase: 'Space & Layout', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无 MX 量化缩放地址。' },
    { idx: 23, name: 'ResolveBackendOpLayouts', phase: 'Space & Layout', changed: true, cat: 'space', produced: ['NormalizedStmtStructure'], invalidated: [], summary: '修复后端逐元素算子布局约束：将 [8,1]/[16,1] 列向量包裹为 [1,8]/[1,16] row_major reshape 视图。' },
    { idx: 24, name: 'LowerAutoVectorSplit', phase: 'Kernel Split', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '源码已显式声明 pl.split_aiv(2)，跳过自动切分推导。' },
    { idx: 25, name: 'ExpandMixedKernel', phase: 'Kernel Split', changed: true, cat: 'split', produced: ['MixedKernelExpanded'], invalidated: [], summary: '将混合核 attn_swpipe 拆分为 attn_swpipe_aic (Cube) + attn_swpipe_aiv (Vector) + attn_swpipe (Group)。' },
    { idx: 26, name: 'InjectGMPipeBuffer', phase: 'Kernel Split', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '跨核通信已显式使用 score/probability/pv_transfer + FFTS 同步，不注入隐式 __gm_pipe_buffer。' },
    { idx: 27, name: 'SplitVectorKernel', phase: 'Kernel Split', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '保持 split_aiv 与 dual_aiv_dispatch 双子核属性。' },
    { idx: 28, name: 'StampTfreeSplit', phase: 'Kernel Split', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无隐式跨核 tpop/tfree 管道指令。' },
    { idx: 29, name: 'NormalizeReturnOrder', phase: 'Kernel Split', changed: false, cat: 'noop', produced: [], invalidated: [], summary: 'InCore 返回元组已与 Out/InOut 参数声明顺序一致。' },
    { idx: 30, name: 'SkewCrossCorePipeline', phase: 'Pipeline', changed: false, cat: 'noop', produced: [], invalidated: [], summary: 'tick 循环已采用手动 produce/consume 2 步错位（tick vs tick-2），无需自动斜切。' },
    { idx: 31, name: 'LowerPipelineToSlots', phase: 'Pipeline', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '显式多槽位缓冲区（pv_v_l1 slots=4, pv_p_l1 slots=2）保持原位。' },
    { idx: 32, name: 'LowerPipelineLoops', phase: 'Pipeline', changed: true, cat: 'split', produced: [], invalidated: [], summary: '展开 pl.pipeline(..., stage=2)：步长×2，复制双份循环体并打上 pipeline_membership="0:0"/"0:1" 隔离标记。' },
    { idx: 33, name: 'CanonicalizeIOOrder', phase: 'Pipeline', changed: true, cat: 'space', produced: [], invalidated: [], summary: '在流水线循环内将两阶段的标量寻址与 tile.load 提前至计算算子之前，使 MTE2 预取与计算重叠。' },
    { idx: 34, name: 'MaterializeTensorStrides', phase: 'Pipeline', changed: false, cat: 'noop', produced: [], invalidated: [], summary: 'DDR 张量紧凑 ND 步长已满足契约。' },
    { idx: 35, name: 'InitMemRef', phase: 'Memory Plan', changed: true, cat: 'mem', produced: ['HasMemRefs'], invalidated: ['SSAForm'], summary: '为全部张量与分片初始化 MemRef，插入 179 条未定址 pl.tile.alloc（Vec 134, Right 15, Left 13, Acc 9, Mat 8）。' },
    { idx: 36, name: 'SelectBufferIRFunctions', phase: 'Memory Plan', changed: true, cat: 'mem', produced: [], invalidated: [], summary: '评估并标记函数级 buffer_ir_selected=False 属性。' },
    { idx: 37, name: 'MaterializeSemanticAliases', phase: 'Memory Plan', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '绑定循环携带累加器（m_iter, l_iter, o_iter）与 yield 链的强制语义同址约束。' },
    { idx: 38, name: 'MemoryReuse', phase: 'Memory Plan', changed: true, cat: 'mem', produced: [], invalidated: [], summary: '基于生命周期与流水线成员隔离进行缓冲复用：片上分配从 179 个压缩至 36 个（UB 峰值从 518.6 KiB 降至 94.1 KiB）。' },
    { idx: 39, name: 'VerifyTileStorage', phase: 'Memory Plan', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '校验片上缓冲区生命周期无非法重叠。' },
    { idx: 40, name: 'AllocateMemoryAddr', phase: 'Memory Plan', changed: true, cat: 'mem', produced: ['AllocatedMemoryAddr'], invalidated: [], summary: '分配物理字节偏移地址（Mat 204 KiB, Right 64 KiB 满载乒乓, Left 8 KiB, Acc 8 KiB, Vec 94.1 KiB）。' },
    { idx: 41, name: 'VerifyTileStorageAllocated', phase: 'Memory Plan', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '校验所有片上偏移地址未超出 Ascend 910B 各级存储上限。' },
    { idx: 42, name: 'FoldNoOpReshape', phase: 'Post-Mem Opt', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '保留必要的视图重塑节点。' },
    { idx: 43, name: 'FuseCreateAssembleToSlice', phase: 'Post-Mem Opt', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无冗余 create+assemble 临时张量对。' },
    { idx: 44, name: 'LowerL2TensorCollectives', phase: 'Orchestration', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '单卡算子无 L2 集合通信。' },
    { idx: 45, name: 'LegalizeSpmdLaunches', phase: 'Orchestration', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '24 核 SPMD 启动参数合法。' },
    { idx: 46, name: 'DeriveCallDirections', phase: 'Orchestration', changed: true, cat: 'space', produced: ['CallDirectionsResolved'], invalidated: [], summary: '推导跨函数调用每位实参的运行时方向契约（arg_directions: Input / InOut / OutputExisting / Scalar）。' },
    { idx: 47, name: 'AutoDeriveTaskDependencies', phase: 'Orchestration', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '沿用显式 deps 任务依赖链。' },
    { idx: 48, name: 'ExpandManualPhaseFence', phase: 'Orchestration', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无大规模 TaskId 数组扇出需要插入汇聚栅栏。' },
    { idx: 49, name: 'SynthesizeAllReduceSignals', phase: 'Orchestration', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无 Host AllReduce 信号合成。' },
    { idx: 50, name: 'MaterializeCommDomainScopes', phase: 'Orchestration', changed: false, cat: 'noop', produced: ['CommDomainScopesMaterialized'], invalidated: [], summary: '无跨卡 HCCL 通信域窗口。' },
    { idx: 51, name: 'LowerHostTensorCollectives', phase: 'Orchestration', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无 Host 侧集合通信下沉。' },
    { idx: 52, name: 'MaterializeDistTensorCtx', phase: 'Orchestration', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无 DistributedTensor 参数需要注入 CommCtx。' },
    { idx: 53, name: 'Simplify (Late)', phase: 'Runtime Ready', changed: true, cat: 'lower', produced: [], invalidated: [], summary: '后端生成前二次算术化简与无副作用死标量消除。' },
    { idx: 54, name: 'LegalizeGraphBoundary', phase: 'Runtime Ready', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '编排入口输入输出边界检查通过。' },
    { idx: 55, name: 'MaterializeRuntimeScopes', phase: 'Runtime Ready', changed: true, cat: 'space', produced: ['RuntimeScopesMaterialized'], invalidated: [], summary: '在编排函数中插入显式 RuntimeScopeStmt (PTO2_SCOPE)，使 C++ 代码生成 1:1 映射作用域。' },
    { idx: 56, name: 'ClassifyIterArgCarry', phase: 'Runtime Ready', changed: false, cat: 'noop', produced: ['IterArgCarryClassified'], invalidated: [], summary: '分类编排侧循环携带变量别名策略。' },
    { idx: 57, name: 'InsertCommFence', phase: 'Runtime Ready', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '无跨卡 pld.tensor.put 需要补齐 GM 栅栏。' },
    { idx: 58, name: 'MaterializeValidShapeSymbols', phase: 'Runtime Ready', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '动态 valid_shape 符号绑定就绪。' },
    { idx: 59, name: 'LowerTileToBuffer', phase: 'Runtime Ready', changed: false, cat: 'noop', produced: [], invalidated: [], summary: '保持 PTO Tile 代码生成路径（buffer_ir_selected=False），移交后端 Codegen。' }
  ];

  const PAGED_ATTENTION_OBJECTS = [
    // ==================== ② DATA VALUES (PRIMARY) ====================
    {
      id: 'val.k_raw',
      cls: 'value',
      label: 'k_raw',
      role: 'RoPE Key 归一化输入',
      span: 'paged_attention_pypto.py:73',
      hint: null,
      events: [
        { pass: 0, kind: 'created', symbol: 'k_raw', fn: 'fn.swpipe_inline', irType: 'Tensor[[8, 128], FP32]', space: 'DDR', layout: 'ND', memref: '—', ops: 'tensor.muls(reshape(concat(slice(k_proj), k_red_pad)), inv_rms)', note: '前端以高维 Tensor 表达 RoPE 前的 Key 缩放。',
          irBefore: '# (入口前尚未定义)',
          irAfter: '73: k_raw: pl.Tensor[[8, 128], pl.FP32] = pl.tensor.muls(\n74:     pl.tensor.reshape(pl.tensor.concat(pl.tensor.slice(k_proj, [1, 128], [batch_idx, cache_col]), k_red_pad), [8, 128]), inv_rms\n75: )' },
        { pass: 1, kind: 'mutated', symbol: 'k_raw_inline29', fn: 'fn.orch', irType: 'Tensor[[8, 128], FP32]', space: 'DDR', layout: 'ND', memref: '—', ops: 'tensor.muls(...)', note: '随 InlineFunctions 展开进入编排函数并附加 _inline29 血缘编号。',
          irBefore: '73: k_raw: pl.Tensor[[8, 128], pl.FP32] = pl.tensor.muls(...)',
          irAfter: '81: k_raw_inline29: pl.Tensor[[8, 128], pl.FP32] = pl.tensor.muls(...)' },
        { pass: 4, kind: 'cloned', symbol: 'k_raw_inline29__ssa_v0', fn: 'fn.orch', irType: 'Tensor[[8, 128], FP32]', space: 'DDR', layout: 'ND', memref: '—', ops: 'tensor.muls(...)', note: 'SSA 单赋值版本化，供 row_sum 与 col_expand_mul 两处下游消费。',
          irBefore: '81: k_raw_inline29: pl.Tensor[[8, 128], pl.FP32] = pl.tensor.muls(...)',
          irAfter: '83: k_raw_inline29__ssa_v0: pl.Tensor[[8, 128], pl.FP32] = pl.tensor.muls(...)' },
        { pass: 7, kind: 'mutated', symbol: 'k_raw_inline29__ssa_v0', fn: 'fn.orch', irType: 'Tensor[[8, 128], FP32]', space: 'DDR', layout: 'ND', memref: '—', ops: 'tensor.muls(t_4, inv_rms_inline22__ssa_v0)', note: '嵌套 slice/concat/reshape 拆解为三地址临时变量 t_2, t_3, t_4。',
          irBefore: '83: k_raw_inline29__ssa_v0 = pl.tensor.muls(pl.tensor.reshape(pl.tensor.concat(...)), inv_rms)',
          irAfter: '89: t_4: pl.Tensor[[8, 128], pl.FP32] = pl.tensor.reshape(t_3, [8, 128])\n90: k_raw_inline29__ssa_v0: pl.Tensor[[8, 128], pl.FP32] = pl.tensor.muls(t_4, inv_rms_inline22__ssa_v0)' },
        { pass: 10, kind: 'mutated', symbol: 'k_raw_inline29__ssa_v0', fn: 'fn.incore', irType: 'Tensor[[8, 128], FP32]', space: 'DDR', layout: 'ND', memref: '—', ops: 'tensor.muls(t_4, inv_rms)', note: '随 InCore 作用域外提进入设备核函数 attn_swpipe。',
          irBefore: '# 位于 paged_attention_pypto_dynamic 的 with pl.spmd(24) 块内',
          irAfter: '# 外提至 @pl.function(type=pl.FunctionType.InCore) def attn_swpipe' },
        { pass: 12, kind: 'mutated', symbol: 'k_raw_inline29__tile', fn: 'fn.incore', irType: 'Tile[[8, 128], FP32]', space: 'Vec', layout: 'row_major', memref: '—', ops: 'tile.muls(t__tile_4, inv_rms__tile)', note: '关键降级：从 DDR Tensor 降级为片上 Vec Tile，算子切换为 tile.muls。',
          irBefore: '63: k_raw_inline29__ssa_v0: pl.Tensor[[8, 128], pl.FP32] = pl.tensor.muls(t_4, inv_rms_inline22__ssa_v0)',
          irAfter: '63: k_raw_inline29__tile: pl.Tile[[8, 128], pl.FP32, pl.Mem.Vec] = pl.tile.muls(t__tile_4, inv_rms_inline22__tile)' },
        { pass: 23, kind: 'mutated', symbol: 'k_raw_inline29__tile', fn: 'fn.incore', irType: 'Tile[[8, 128], FP32]', space: 'Vec', layout: 'row_major (+reshape sink)', memref: '—', ops: 'tile.muls → tile.mul / tile.col_expand_mul', note: '下游归约向量 k_ss [8,1] 被插入 [1,8] row_major 视图重塑以满足后端逐元素约束。',
          irBefore: '65: k_ss_inline30__tile: pl.Tile[[8, 1], pl.FP32, pl.Mem.Vec] = pl.tile.row_sum(t__tile_5, ...)',
          irAfter: '67: k_ss_r: pl.Tile[[1, 8], pl.FP32, pl.Mem.Vec] = pl.tile.reshape(k_ss_inline30__tile, [1, 8])' },
        { pass: 25, kind: 'mutated', symbol: 'k_raw_inline29__tile', fn: 'fn.aiv', irType: 'Tile[[8, 128], FP32]', space: 'Vec', layout: 'row_major', memref: '—', ops: 'tile.muls (Vector core)', note: '混合核拆分后归入 Vector 子核函数 attn_swpipe_aiv。',
          irBefore: '# 位于混合核 attn_swpipe (InCore)',
          irAfter: '# 拆分至 attn_swpipe_aiv (FunctionType.AIV, split_aiv=True)' },
        { pass: 32, kind: 'cloned', symbol: 'k_raw__tile / k_raw__tile_1', fn: 'fn.aiv', irType: '2 × Tile[[8, 128], FP32]', space: 'Vec', layout: 'row_major · stage 0/1', memref: '—', ops: 'tile.muls (pipeline_membership 0:0 / 0:1)', note: '流水线循环 stage=2 展开为双克隆实例，打上阶段隔离标记。',
          irBefore: 'for it in pl.pipeline(4, stage=2):\n    k_raw_inline29__tile = pl.tile.muls(...)',
          irAfter: 'for it in pl.range(0, 4, 2):\n    k_raw_inline29__tile = pl.tile.muls(..., attrs={"pipeline_membership": "0:0"})\n    k_raw_inline29__tile_1 = pl.tile.muls(..., attrs={"pipeline_membership": "0:1"})' },
        { pass: 35, kind: 'mutated', symbol: 'k_raw__tile / _1', fn: 'fn.aiv', irType: '2 × Tile[[8, 128], FP32]', space: 'Vec', layout: 'row_major', memref: 'mem_vec_28, mem_vec_82 (@ -1)', ops: 'tile.muls', note: '初始分配两个独立 4 KiB Vec MemRef（地址未定）。',
          irBefore: 'k_raw_inline29__tile: pl.Tile[[8, 128], pl.FP32, pl.Mem.Vec]',
          irAfter: 'k_raw_inline29__tile: pl.Tile[[8, 128], pl.FP32, pl.MemRef(mem_vec_28, pl.const(-1, pl.INT64), 4096), pl.Mem.Vec]' },
        { pass: 38, kind: 'reused', symbol: 'k_raw__tile / _1', fn: 'fn.aiv', irType: '2 × Tile[[8, 128], FP32]', space: 'Vec', layout: 'row_major', memref: 'mem_vec_133, mem_vec_149 (复用)', ops: 'tile.muls', note: '与后续 Softmax 16 KiB 缓冲跨阶段复用，独立 4 KiB 槽位被回收消除。',
          irBefore: 'MemRef(mem_vec_28, -1, 4096) / MemRef(mem_vec_82, -1, 4096)',
          irAfter: 'MemRef(mem_vec_133, -1, 4096) / MemRef(mem_vec_149, -1, 4096)  # 复用 16 KiB 主工作槽' },
        { pass: 40, kind: 'mutated', symbol: 'k_raw__tile / _1', fn: 'fn.aiv', irType: '2 × Tile[[8, 128], FP32]', space: 'Vec', layout: 'row_major', memref: 'mem_vec_133 @45056B · mem_vec_149 @61440B', ops: 'tile.muls', note: '落地 UB 物理偏移 44 KiB 与 60 KiB，两阶段物理隔离无冲突。',
          irBefore: 'MemRef(mem_vec_133, pl.const(-1, pl.INT64), 4096)',
          irAfter: 'MemRef(mem_vec_133, pl.const(45056, pl.INT64), 4096)  # Stage 1 @ 61440B' }
      ]
    },
    {
      id: 'val.q_tile',
      cls: 'value',
      label: 'q_tile',
      role: 'Query 分片 (L1 → L0A 搬运链)',
      span: 'paged_attention_pypto.py:124',
      hint: 'PH001: tile.load 内轴 256B (bf16[128]) < 推荐 512B 缓存行',
      events: [
        { pass: 0, kind: 'created', symbol: 'q_tile', fn: 'fn.swpipe_inline', irType: 'Tile[[16, 128], BF16]', space: 'Mat', layout: 'valid=[5, 128]', memref: '—', ops: 'tile.load(q2d, [qp_row, 0])', note: '前端显式加载 5 个 Query 头到 L1 Mat 缓冲（填充至 16 行对齐 Cube）。',
          irBefore: '# (入口前尚未定义)',
          irAfter: '124: q_tile: pl.Tile[[16, 128], pl.BF16, pl.Mem.Mat, pl.TileView(valid_shape=[5, 128])] = pl.tile.load(q2d, [qp_row, 0], [16, 128], [5, 128], target_memory=pl.Mem.Mat)' },
        { pass: 1, kind: 'mutated', symbol: 'q_tile_inline56', fn: 'fn.orch', irType: 'Tile[[16, 128], BF16]', space: 'Mat', layout: 'valid=[5, 128]', memref: '—', ops: 'tile.load', note: '内联后绑定 _inline56 标识。',
          irBefore: 'q_tile: pl.Tile[[16, 128], pl.BF16, pl.Mem.Mat, ...]',
          irAfter: 'q_tile_inline56: pl.Tile[[16, 128], pl.BF16, pl.Mem.Mat, ...]' },
        { pass: 4, kind: 'mutated', symbol: 'q_tile_inline56__ssa_v0', fn: 'fn.orch', irType: 'Tile[[16, 128], BF16]', space: 'Mat', layout: 'valid=[5, 128]', memref: '—', ops: 'tile.load', note: '转换为单赋值变量 q_tile_inline56__ssa_v0。',
          irBefore: 'q_tile_inline56 = pl.tile.load(...)',
          irAfter: 'q_tile_inline56__ssa_v0 = pl.tile.load(...)' },
        { pass: 10, kind: 'mutated', symbol: 'q_tile_inline56__ssa_v0', fn: 'fn.incore', irType: 'Tile[[16, 128], BF16]', space: 'Mat', layout: 'valid=[5, 128]', memref: '—', ops: 'tile.load', note: '外提进入 attn_swpipe (InCore)。',
          irBefore: '# Orchestration 内联块',
          irAfter: '# attn_swpipe (InCore)' },
        { pass: 21, kind: 'cloned', symbol: 'q_tile__ssa_v0 + q_tile_Left', fn: 'fn.incore', irType: 'Tile[Mat] → Tile[Left]', space: 'Mat → Left', layout: 'valid=[5, 128]', memref: '—', ops: 'tile.load(Mat) → tile.move(Left) → tile.matmul', note: 'InferTileMemorySpace 发现 tile.matmul 左操作数要求 L0A (Left)，自动插入 Mat→Left 的 tile.move 派生值！',
          irBefore: 'qk_score_page = pl.tile.matmul(q_tile_inline56__ssa_v0, t__tmp_v39)',
          irAfter: 'q_tile_inline56__ssa_v0_Left: pl.Tile[[16, 128], pl.BF16, pl.Mem.Left, ...] = pl.tile.move(q_tile_inline56__ssa_v0, target_memory=pl.Mem.Left)\nqk_score_page = pl.tile.matmul(q_tile_inline56__ssa_v0_Left, t__tmp_v39_Right)' },
        { pass: 25, kind: 'mutated', symbol: 'q_tile__ssa_v0 + _Left', fn: 'fn.aic', irType: 'Tile[Mat] + Tile[Left]', space: 'Mat → Left', layout: 'valid=[5, 128]', memref: '—', ops: 'tile.load → tile.move → tile.matmul', note: '归入 Cube 核函数 attn_swpipe_aic；同时触发 PH001 256B 行粒度提示。',
          irBefore: '# attn_swpipe (InCore)',
          irAfter: '# attn_swpipe_aic (FunctionType.AIC)' },
        { pass: 32, kind: 'cloned', symbol: 'q_tile (×1 Mat) + _Left (×2 Left)', fn: 'fn.aic', irType: '1×Mat + 2×Left', space: 'Mat / Left', layout: 'stage 0:0 & 0:1', memref: '—', ops: 'tile.move 克隆两份进入双缓冲', note: 'L1 常驻一份 q_tile，循环内 Left 搬运复制为两份（0:0 / 0:1）以喂给双阶段 QK 乘加。',
          irBefore: 'q_tile_Left = pl.tile.move(q_tile, target_memory=pl.Mem.Left)',
          irAfter: 'q_tile_Left = pl.tile.move(q_tile, target_memory=pl.Mem.Left, attrs={"pipeline_membership": "0:0"})\nq_tile_Left_1 = pl.tile.move(q_tile, target_memory=pl.Mem.Left, attrs={"pipeline_membership": "0:1"})' },
        { pass: 35, kind: 'mutated', symbol: 'q_tile + _Left/_1', fn: 'fn.aic', irType: '1×Mat + 2×Left', space: 'Mat / Left', layout: 'valid=[5, 128]', memref: 'mem_mat_19 + mem_left_22, 25..', ops: 'tile.load / tile.move', note: '分配 L1 槽位 mem_mat_19 (4 KiB) 与 L0A 槽位（共 13 个初始 Left 分配）。',
          irBefore: 'pl.Tile[[16, 128], pl.BF16, pl.Mem.Mat]',
          irAfter: 'pl.Tile[[16, 128], pl.BF16, pl.MemRef(mem_mat_19, -1, 4096), pl.Mem.Mat]' },
        { pass: 38, kind: 'reused', symbol: 'q_tile + _Left/_1', fn: 'fn.aic', irType: '1×Mat + 2×Left', space: 'Mat / Left', layout: 'valid=[5, 128]', memref: 'mem_mat_19 + mem_left_22/25', ops: '13 个 Left 槽位收敛为 2 个', note: 'MemoryReuse 将 QK 尾块与 PV 阶段的 13 个 Left 操作数全部复用到 mem_left_22 与 mem_left_25 两个乒乓槽。',
          irBefore: '# 13 个独立 pl.tile.alloc(pl.Mem.Left, 4096)',
          irAfter: '# 仅保留 mem_left_22 (4 KiB) 与 mem_left_25 (4 KiB)' },
        { pass: 40, kind: 'mutated', symbol: 'q_tile + _Left/_1', fn: 'fn.aic', irType: '1×Mat + 2×Left', space: 'Mat / Left', layout: 'valid=[5, 128]', memref: 'Mat @0B · Left @0B / @4096B', ops: 'tile.load / tile.move', note: '确定最终物理地址：mem_mat_19 @ 0B，mem_left_22 @ 0B，mem_left_25 @ 4096B。',
          irBefore: 'MemRef(mem_mat_19, -1, 4096), MemRef(mem_left_25, -1, 4096)',
          irAfter: 'MemRef(mem_mat_19, 0, 4096), MemRef(mem_left_25, 4096, 4096)' }
      ]
    },
    {
      id: 'val.qk_k_page',
      cls: 'value',
      label: 'qk_k_page',
      role: 'Paged Key 分页块 (双缓冲 L1 → L0B)',
      span: 'paged_attention_pypto.py:133',
      hint: 'PH001: 128×256B 行跨步加载 (bf16[128,128])',
      events: [
        { pass: 0, kind: 'created', symbol: 'qk_k_page', fn: 'fn.swpipe_inline', irType: 'Tile[[128, 128], BF16]', space: 'Mat', layout: 'row_major', memref: '—', ops: 'tile.load(key_cache_bsnd) → transpose_view', note: '按页表索引 qk_ph 加载 128×128 Key 分页进入 L1 Mat，并做逻辑转置。',
          irBefore: '# (入口前尚未定义)',
          irAfter: '133: qk_k_page: pl.Tile[[128, 128], pl.BF16, pl.Mem.Mat] = pl.tile.load(key_cache_bsnd, [cache_base + qk_ph * 128, col], [128, 128], [128, 128], target_memory=pl.Mem.Mat)' },
        { pass: 4, kind: 'mutated', symbol: 'qk_k_page_inline63__ssa_v0', fn: 'fn.orch', irType: 'Tile[[128, 128], BF16]', space: 'Mat', layout: 'row_major', memref: '—', ops: 'tile.load', note: '内联并完成 SSA 单赋值重命名。',
          irBefore: 'qk_k_page = pl.tile.load(...)',
          irAfter: 'qk_k_page_inline63__ssa_v0 = pl.tile.load(...)' },
        { pass: 7, kind: 'mutated', symbol: 'qk_k_page__ssa_v0 + t__tmp_v39', fn: 'fn.orch', irType: 'Tile[[128, 128], BF16]', space: 'Mat', layout: 'row_major → slayout=col_major', memref: '—', ops: 'tile.load → tile.transpose_view', note: 'FlattenCallExpr 将内嵌 transpose_view 提取为显式视图对象 t__tmp_v39。',
          irBefore: 'pl.tile.matmul(q_tile, pl.tile.transpose_view(qk_k_page))',
          irAfter: 't__tmp_v39 = pl.tile.transpose_view(qk_k_page_inline63__ssa_v0)\nqk_score_page = pl.tile.matmul(q_tile_inline56__ssa_v0, t__tmp_v39)' },
        { pass: 10, kind: 'mutated', symbol: 'qk_k_page_inline63__ssa_v0', fn: 'fn.incore', irType: 'Tile[[128, 128], BF16]', space: 'Mat', layout: 'row_major → col_major', memref: '—', ops: 'tile.load → transpose_view', note: '外提至 InCore 函数 attn_swpipe。',
          irBefore: '# Orchestration 作用域内',
          irAfter: '# attn_swpipe (InCore)' },
        { pass: 21, kind: 'cloned', symbol: 'qk_k_page (Mat) → t__tmp_v39_Right', fn: 'fn.incore', irType: 'Tile[Mat] → Tile[Right]', space: 'Mat → Right', layout: 'col_major → L0B', memref: '—', ops: 'tile.load(Mat) → transpose_view → tile.move(Right)', note: 'InferTileMemorySpace 在转置视图后插入 Mat→Right (L0B) 硬件搬运节点。',
          irBefore: 'qk_score_page = pl.tile.matmul(q_tile, t__tmp_v39)',
          irAfter: 't__tmp_v39_Right: pl.Tile[[128, 128], pl.BF16, pl.Mem.Right] = pl.tile.move(t__tmp_v39, target_memory=pl.Mem.Right)' },
        { pass: 25, kind: 'mutated', symbol: 'qk_k_page + _Right', fn: 'fn.aic', irType: 'Tile[Mat] + Tile[Right]', space: 'Mat → Right', layout: 'col_major', memref: '—', ops: 'AIC Cube pipeline', note: '随混合核拆分进入 AIC 核函数 attn_swpipe_aic。',
          irBefore: '# attn_swpipe (InCore)',
          irAfter: '# attn_swpipe_aic (AIC)' },
        { pass: 32, kind: 'cloned', symbol: 'qk_k_page__ssa_v0 / _1', fn: 'fn.aic', irType: '2×Mat + 2×Right (各 32 KiB)', space: 'Mat / Right', layout: 'pipeline 0:0 & 0:1', memref: '—', ops: '双阶段克隆隔离', note: 'LowerPipelineLoops 复制出 Stage 0 与 Stage 1 两套独立 Key 分页与 Right 操作数。',
          irBefore: 'for qk_page_offset in pl.pipeline(4, stage=2):',
          irAfter: 'qk_k_page__ssa_v0 = tile.load(..., attrs={"pipeline_membership": "0:0"})\nqk_k_page__ssa_v0_1 = tile.load(..., attrs={"pipeline_membership": "0:1"})' },
        { pass: 33, kind: 'mutated', symbol: 'qk_k_page__ssa_v0 / _1', fn: 'fn.aic', irType: '2×Mat + 2×Right', space: 'Mat / Right', layout: 'load 前置预取', memref: '—', ops: '[load_0, load_1] → [compute_0, store_0, compute_1, store_1]', note: 'CanonicalizeIOOrder 将两阶段的 tile.load 聚合到循环顶部，使 MTE2 提前预取下一块 Key。',
          irBefore: 'load_0 -> move_0 -> matmul_0 -> store_0 -> load_1 -> move_1 -> matmul_1 -> store_1',
          irAfter: 'load_0 -> load_1 -> transpose_0 -> move_0 -> matmul_0 -> store_0 -> transpose_1 -> move_1 -> matmul_1 -> store_1' },
        { pass: 35, kind: 'mutated', symbol: 'qk_k_page__ssa_v0 / _1', fn: 'fn.aic', irType: '2×Mat + 2×Right', space: 'Mat / Right', layout: 'col_major', memref: 'mem_mat_20/21 + mem_right_23/26 (@ -1)', ops: 'tile.load / tile.move', note: '分配未定址 L1 与 L0B MemRef（初始共 15 个 Right 分配）。',
          irBefore: 'pl.Tile[[128, 128], pl.BF16, pl.Mem.Mat]',
          irAfter: 'MemRef(mem_mat_20, -1, 32768) / MemRef(mem_mat_21, -1, 32768)' },
        { pass: 38, kind: 'reused', symbol: 'qk_k_page__ssa_v0 / _1', fn: 'fn.aic', irType: '2×Mat + 2×Right', space: 'Mat / Right', layout: '乒乓隔离保持', memref: 'mem_mat_20/21 · mem_right_23/26', ops: '15 个 Right 槽位压缩为 2 个', note: 'pipeline_membership 阻止 Stage 0 与 Stage 1 合并以保住乒乓并行，同时将尾块与 PV 的 15 个 Right 全部复用到这两个 32 KiB 槽位！',
          irBefore: '# 15 个独立 pl.tile.alloc(pl.Mem.Right, 32768) = 480 KiB (超 L0B 7.5×)',
          irAfter: '# 压缩为 mem_right_23 (32 KiB) + mem_right_26 (32 KiB) = 64 KiB (恰好 100% L0B)' },
        { pass: 40, kind: 'mutated', symbol: 'qk_k_page__ssa_v0 / _1', fn: 'fn.aic', irType: '2×Mat + 2×Right', space: 'Mat / Right', layout: 'col_major', memref: 'Mat @4096/@36864 · Right @0/@32768', ops: 'tile.load / tile.move', note: 'L1 定址 [4096..69632)，L0B 定址 [0..65536) 满载双缓冲。',
          irBefore: 'MemRef(mem_mat_20, -1, 32768), MemRef(mem_mat_21, -1, 32768)',
          irAfter: 'MemRef(mem_mat_20, 4096, 32768), MemRef(mem_mat_21, 36864, 32768)' }
      ]
    },
    {
      id: 'val.qk_score_page',
      cls: 'value',
      label: 'qk_score_page & pv0..3',
      role: 'Cube 乘加累加器 (L0C 单槽共享×9)',
      span: 'paged_attention_pypto.py:134',
      hint: null,
      events: [
        { pass: 0, kind: 'created', symbol: 'qk_score_page / pv0..pv3', fn: 'fn.swpipe_inline', irType: 'Tile[[16, 128], FP32]', space: 'Acc', layout: 'valid=[5, 128], compact=normal', memref: '—', ops: 'tile.matmul / tile.matmul_acc → tile.store', note: '定义 QK 分数输出与 PV 四步累加链，驻留 L0C (Acc)。',
          irBefore: '# (入口前尚未定义)',
          irAfter: '134: qk_score_page: pl.Tile[[16, 128], pl.FP32, pl.Mem.Acc, ...] = pl.tile.matmul(q_tile, pl.tile.transpose_view(qk_k_page))' },
        { pass: 4, kind: 'mutated', symbol: 'qk_score_page_inline64__ssa_v0', fn: 'fn.orch', irType: 'Tile[[16, 128], FP32]', space: 'Acc', layout: 'valid=[5, 128]', memref: '—', ops: 'tile.matmul → tile.store', note: 'SSA 化并串联 score_transfer 写出。',
          irBefore: 'pl.tile.store(qk_score_page, ..., score_transfer)',
          irAfter: 'pl.tile.store(qk_score_page_inline64__ssa_v0, ..., score_transfer__ssa_v0)' },
        { pass: 10, kind: 'mutated', symbol: 'qk_score_page_inline64__ssa_v0', fn: 'fn.incore', irType: 'Tile[[16, 128], FP32]', space: 'Acc', layout: 'valid=[5, 128]', memref: '—', ops: 'tile.matmul', note: '外提进入 attn_swpipe (InCore)。',
          irBefore: '# Orchestration',
          irAfter: '# attn_swpipe (InCore)' },
        { pass: 25, kind: 'mutated', symbol: 'qk_score_page_inline64__ssa_v0', fn: 'fn.aic', irType: 'Tile[[16, 128], FP32]', space: 'Acc', layout: 'valid=[5, 128]', memref: '—', ops: 'tile.matmul (AIC)', note: '混合核拆分后保留在 AIC 核，写出至 DDR 桥接张量 score_transfer。',
          irBefore: '# attn_swpipe (InCore)',
          irAfter: '# attn_swpipe_aic (AIC) -> tile.store(..., score_transfer)' },
        { pass: 32, kind: 'cloned', symbol: 'qk_score_page__ssa_v0 / _1', fn: 'fn.aic', irType: '2 × Tile[[16, 128], FP32]', space: 'Acc', layout: '豁免 pipeline_membership', memref: '—', ops: 'tile.matmul (无 membership 标签)', note: '关键编译器特例：Cube MAD 单元串行退休，累加器豁免打标 pipeline_membership，避免虚增 L0C 双缓冲！',
          irBefore: 'qk_score_page = pl.tile.matmul(q_tile_Left, t__tmp_v39_Right)',
          irAfter: '# Stage 0 与 Stage 1 均不附加 pipeline_membership，允许后续合并至单一 L0C 槽位' },
        { pass: 35, kind: 'mutated', symbol: '9 个 Acc Tile 变量', fn: 'fn.aic', irType: '9 × Tile[[16, 128], FP32]', space: 'Acc', layout: 'valid=[5, 128]', memref: 'mem_acc_24 .. mem_acc_32 (@ -1)', ops: 'tile.matmul / matmul_acc', note: 'InitMemRef 为 QK(2+3) 与 PV(4) 共创建 9 个 8 KiB L0C 缓冲。',
          irBefore: 'pl.Tile[[16, 128], pl.FP32, pl.Mem.Acc]',
          irAfter: 'mem_acc_24 .. mem_acc_32: 9 × pl.tile.alloc(pl.Mem.Acc, 8192)' },
        { pass: 38, kind: 'reused', symbol: '全部合并至 mem_acc_24', fn: 'fn.aic', irType: 'Tile[[16, 128], FP32]', space: 'Acc', layout: '9 → 1 极致复用', memref: 'mem_acc_24 (8 KiB)', ops: 'tile.matmul / matmul_acc', note: '9 个 L0C 累加器（含 PV 链式 matmul_acc）全部合并至唯一物理缓冲 mem_acc_24 (8 KiB)！',
          irBefore: '9 × pl.tile.alloc(pl.Mem.Acc, 8192)  # 72 KiB',
          irAfter: 'mem_acc_24: pl.Ptr = pl.tile.alloc(pl.Mem.Acc, 8192)  # 8 KiB (9→1 复用)' },
        { pass: 40, kind: 'mutated', symbol: 'qk_score_page / pv0..3', fn: 'fn.aic', irType: 'Tile[[16, 128], FP32]', space: 'Acc', layout: 'valid=[5, 128]', memref: 'mem_acc_24 @0B (8 KiB)', ops: 'tile.matmul → tile.store', note: '定址于 L0C 起始偏移 0B，占用率仅 6.3% (8 / 128 KiB)。',
          irBefore: 'MemRef(mem_acc_24, pl.const(-1, pl.INT64), 8192)',
          irAfter: 'MemRef(mem_acc_24, pl.const(0, pl.INT64), 8192)' }
      ]
    },
    {
      id: 'val.score_aiv',
      cls: 'value',
      label: 'score_aiv → prob_bf16',
      role: 'AIV 在线 Softmax 流水链',
      span: 'paged_attention_pypto.py:378',
      hint: null,
      events: [
        { pass: 0, kind: 'created', symbol: 'score_aiv → probability_bf16', fn: 'fn.swpipe_inline', irType: 'Tile[[8, 512], FP32→BF16]', space: 'Vec', layout: 'valid=[lane_rows, 512]', memref: '—', ops: 'load → muls → fillpad → row_max → exp → row_sum → cast → store', note: '双 AIV 子核分别加载 AIC 产出的分数块，完成掩码填充、在线数值稳定 Softmax 并转回 BF16。',
          irBefore: '# (入口前尚未定义)',
          irAfter: '378: score_aiv: pl.Tile[[8, 512], pl.FP32, pl.Mem.Vec, ...] = pl.tile.load(score_transfer, ...)\n396: probability_bf16: pl.Tile[[8, 512], pl.BF16, pl.Mem.Vec, ...] = pl.tile.cast(probability_aiv, target_type=pl.BF16, mode="rint")' },
        { pass: 4, kind: 'mutated', symbol: 'score_aiv_inline112__ssa_v0', fn: 'fn.orch', irType: 'Tile[[8, 512], FP32→BF16]', space: 'Vec', layout: 'valid=[lane_rows, 512]', memref: '—', ops: 'tile.load → ... → tile.store', note: 'SSA 重命名并与循环携带统计量 m_iter, l_iter 连接。',
          irBefore: 'next_m = pl.tile.maximum(local_m, m_iter)',
          irAfter: 'next_m_inline118__ssa_v0 = pl.tile.maximum(local_m_inline117__ssa_v0, m_iter__iter_v0)' },
        { pass: 10, kind: 'mutated', symbol: 'score_aiv_inline112__ssa_v0', fn: 'fn.incore', irType: 'Tile[[8, 512], FP32→BF16]', space: 'Vec', layout: 'valid=[lane_rows, 512]', memref: '—', ops: 'tile.load → ... → tile.store', note: '外提至 InCore 函数 attn_swpipe。',
          irBefore: '# Orchestration',
          irAfter: '# attn_swpipe (InCore)' },
        { pass: 23, kind: 'mutated', symbol: 'score_aiv .. probability_bf16', fn: 'fn.incore', irType: 'Tile[[8, 512], FP32→BF16]', space: 'Vec', layout: '插入 [1,8] row_major 归约修复', memref: '—', ops: 'local_m/next_m/rescale 包裹 tile.reshape', note: 'ResolveBackendOpLayouts 将 [8,1] 在线最大值/缩放列向量重塑为 [1,8] row_major 以执行 sub/exp/mul，随后还原 [8,1]。',
          irBefore: 'rescale = pl.tile.exp(pl.tile.sub(m_iter, next_m))  # [8, 1] col-major',
          irAfter: 'm_r = pl.tile.reshape(m_iter, [1, 8])\nnext_m_r = pl.tile.reshape(next_m, [1, 8])\nrescale = pl.tile.reshape(pl.tile.exp(pl.tile.sub(m_r, next_m_r)), [8, 1])' },
        { pass: 25, kind: 'mutated', symbol: 'score_aiv .. probability_bf16', fn: 'fn.aiv', irType: 'Tile[[8, 512], FP32→BF16]', space: 'Vec', layout: 'valid=[lane_rows, 512]', memref: '—', ops: 'sync_wait(0) → Softmax → sync_set(1)', note: '拆分进入 attn_swpipe_aiv，前后保留 FFTS 跨核同步信号 0 与 1。',
          irBefore: '# 混合核内 AIC 与 AIV 逻辑交织',
          irAfter: '# 独立于 attn_swpipe_aiv，通过 score_transfer / probability_transfer 与 AIC 握手' },
        { pass: 35, kind: 'mutated', symbol: '9 个 [8,512] 中间 Tile', fn: 'fn.aiv', irType: '7×16 KiB + 2×8 KiB', space: 'Vec', layout: 'valid=[lane_rows, 512]', memref: 'mem_vec_132 .. mem_vec_149 (@ -1)', ops: 'Softmax 变换链', note: '单条 Softmax 链初始产生 7 个 16 KiB FP32 与 2 个 8 KiB BF16 缓冲（合计 128 KiB）。',
          irBefore: 'score_aiv, score_scaled, score_valid, score_filled, score_masked, probability_aiv, probability_reduce',
          irAfter: '分别绑定独立 MemRef(mem_vec_132..148, -1, 16384)' },
        { pass: 38, kind: 'reused', symbol: '收敛至 3 个 16 KiB 缓冲', fn: 'fn.aiv', irType: 'Tile[[8, 512], FP32→BF16]', space: 'Vec', layout: '9 → 3 链式覆盖复用', memref: 'mem_vec_132, 133, 149', ops: '原位交替覆盖', note: 'MemoryReuse 将整条 128 KiB Softmax 链折叠进 mem_vec_132 / 133 / 149 三个 16 KiB 工作槽，节省 80 KiB UB！',
          irBefore: '9 个独立 Vec 缓冲 (128 KiB)',
          irAfter: '交替复用 mem_vec_132 (16 KiB), mem_vec_133 (16 KiB), mem_vec_149 (16 KiB)' },
        { pass: 40, kind: 'mutated', symbol: 'score_aiv .. probability_bf16', fn: 'fn.aiv', irType: 'Tile[[8, 512], FP32→BF16]', space: 'Vec', layout: 'valid=[lane_rows, 512]', memref: 'Vec @28672B / @45056B / @61440B', ops: 'Softmax 变换链', note: '固定在 UB 偏移 28 KiB、44 KiB、60 KiB 连续区间。',
          irBefore: 'MemRef(mem_vec_132, -1, 16384)',
          irAfter: 'MemRef(mem_vec_132, 28672, 16384), MemRef(mem_vec_133, 45056, 16384), MemRef(mem_vec_149, 61440, 16384)' }
      ]
    },
    {
      id: 'val.o_acc',
      cls: 'value',
      label: 'o_init / o_iter → ctx',
      role: '在线注意力输出累加器 (语义强制同址)',
      span: 'paged_attention_pypto.py:370',
      hint: 'PH001: ctx tile.store 内轴 256B (bf16[128])',
      events: [
        { pass: 0, kind: 'created', symbol: 'o_init → o → o_iter → ctx', fn: 'fn.swpipe_inline', irType: 'Tile[[8, 128], FP32→BF16]', space: 'Vec', layout: 'iter_arg carry', memref: '—', ops: 'full(0) → range(init_values) → row_expand_mul + pv_aiv → cast → store', note: '跨 tick 循环携带的输出状态张量，最终除以 l_sum_1 写出至 out2d。',
          irBefore: '# (入口前尚未定义)',
          irAfter: '370: o: pl.Tile[[8, 128], pl.FP32, pl.Mem.Vec, ...] = pl.tile.set_validshape(o_init, lane_rows, 128)\n373: for tick_1, (..., o_iter, ...) in pl.range(stack_count + 2, init_values=(..., o, ...)):' },
        { pass: 4, kind: 'cloned', symbol: 'o_iter__iter_v0 / o_after / o_1', fn: 'fn.orch', irType: 'Tile[[8, 128], FP32]', space: 'Vec', layout: 'SSA phi + yield', memref: '—', ops: 'ForStmt iter_arg + IfStmt yield', note: 'ConvertToSSA 将循环体内的条件更新转化为两级显式 yield 节点（if-yield + loop-yield）。',
          irBefore: 'o_after = pl.yield_(pl.tile.add(pl.tile.row_expand_mul(o_iter, pending0_iter), pv_aiv))',
          irAfter: 'o_after__ssa_v0 / o_after__ssa_v1 -> IfStmt yield -> ForStmt yield -> o_1__ssa_v0' },
        { pass: 25, kind: 'mutated', symbol: 'o_iter → o_1 → ctx', fn: 'fn.aiv', irType: 'Tile[[8, 128], FP32→BF16]', space: 'Vec', layout: 'valid=[lane_rows, 128]', memref: '—', ops: 'sync_wait(2) → load(pv_transfer) → accumulate → store(out2d)', note: '归入 attn_swpipe_aiv 消费阶段（tick_1 >= 2），接收 AIC 算完的 PV 结果。',
          irBefore: '# attn_swpipe (InCore)',
          irAfter: '# attn_swpipe_aiv (AIV)' },
        { pass: 35, kind: 'mutated', symbol: 'o_init / o_iter / o_after / o_1', fn: 'fn.aiv', irType: 'Tile[[8, 128], FP32]', space: 'Vec', layout: '4 KiB Vec', memref: 'mem_vec_119 (@ -1)', ops: 'iter_arg 链分配', note: '初始化循环携带缓冲 mem_vec_119 (4096 B)。',
          irBefore: 'pl.Tile[[8, 128], pl.FP32, pl.Mem.Vec]',
          irAfter: 'MemRef(mem_vec_119, pl.const(-1, pl.INT64), 4096)' },
        { pass: 37, kind: 'reused', symbol: 'o_init ≡ o_iter ≡ o_after ≡ o_1', fn: 'fn.aiv', irType: 'Tile[[8, 128], FP32]', space: 'Vec', layout: 'Must-Alias 语义同址', memref: 'mem_vec_119 (强制共享)', ops: 'MaterializeSemanticAliases', note: '强制 init_value、iter_arg、分支 yield 与循环输出共享同一物理 MemRef，消除循环回边拷贝！',
          irBefore: '# init_value 与各分支 yield 潜在独立 MemRef',
          irAfter: '# 语义级 Must-Alias 绑定至同一 mem_vec_119 (4096 B)' },
        { pass: 40, kind: 'mutated', symbol: 'o_iter (@24576B) → ctx (@28672B)', fn: 'fn.aiv', irType: 'FP32 (4 KiB) → BF16 (2 KiB)', space: 'Vec → DDR', layout: 'valid=[lane_rows, 128]', memref: 'mem_vec_119 @24576B → mem_ddr_18', ops: 'cast(BF16) → tile.store(out2d)', note: 'o_iter 常驻 UB @24576B 跨整个序列生命周期；循环结束后 ctx 复用 mem_vec_132 @28672B 写出至 DDR out2d。',
          irBefore: 'MemRef(mem_vec_119, -1, 4096)',
          irAfter: 'MemRef(mem_vec_119, pl.const(24576, pl.INT64), 4096)' }
      ]
    },
    {
      id: 'val.transfer_ws',
      cls: 'value',
      label: 'score / prob / pv_transfer',
      role: '跨核流水 DDR 环形工作区 (3 张量)',
      span: 'paged_attention_pypto.py:479',
      hint: null,
      events: [
        { pass: 0, kind: 'created', symbol: 'score / probability / pv_transfer', fn: 'fn.orch', irType: 'Tensor[[1152,512] FP32/BF16, [1152,128] FP32]', space: 'DDR', layout: 'ND · 3 槽深度环形区', memref: '—', ops: 'tensor.create × 3', note: '编排函数创建的 3 块片外交换缓冲（2.25 MiB + 1.125 MiB + 576 KiB = 3.94 MiB），按 core*48 + stack%3*16 寻址。',
          irBefore: '# (编排入口创建)',
          irAfter: '479: score_transfer: pl.Tensor[[1152, 512], pl.FP32] = pl.tensor.create([1152, 512], dtype=pl.FP32, layout=pl.TensorLayout.ND)\n480: probability_transfer: pl.Tensor[[1152, 512], pl.BF16] = pl.tensor.create(...)\n481: pv_transfer: pl.Tensor[[1152, 128], pl.FP32] = pl.tensor.create(...)' },
        { pass: 10, kind: 'mutated', symbol: 'score / prob / pv_transfer__ssa_v0', fn: 'fn.orch', irType: '3 × InOut[Tensor]', space: 'DDR', layout: 'ND', memref: '—', ops: '跨函数实参传递 (Orch → InCore)', note: 'OutlineIncoreScopes 自动识别读写双向访问，在 attn_swpipe 签名上推导为 pl.InOut 参数。',
          irBefore: '# 局部 Tensor 变量',
          irAfter: 'score_transfer__ssa_v0: pl.InOut[pl.Tensor[[1152, 512], pl.FP32]]' },
        { pass: 25, kind: 'cloned', symbol: 'AIC 写/读 ↔ AIV 读/写', fn: 'fn.group', irType: '3 × InOut[Tensor]', space: 'DDR', layout: 'ND · AIC↔AIV 桥接', memref: '—', ops: 'Group 同时转发至 AIC 与 AIV', note: 'ExpandMixedKernel 将 3 个工作区同时透传给 attn_swpipe_aic 与 attn_swpipe_aiv，构成 Cube↔Vector 数据通道。',
          irBefore: 'attn_swpipe(..., score_transfer, probability_transfer, pv_transfer)',
          irAfter: 'attn_swpipe_aic(..., score_transfer, probability_transfer, pv_transfer)\nattn_swpipe_aiv(..., score_transfer, probability_transfer, pv_transfer)' },
        { pass: 35, kind: 'mutated', symbol: 'mem_ddr_15 / 16 / 17', fn: 'fn.orch', irType: '3 × Tensor (3.94 MiB)', space: 'DDR', layout: 'ND', memref: 'mem_ddr_15, mem_ddr_16, mem_ddr_17', ops: 'InitMemRef 绑定全局句柄', note: '绑定外部 DDR MemRef ID（2359296B / 1179648B / 589824B）。',
          irBefore: 'pl.InOut[pl.Tensor[[1152, 512], pl.FP32]]',
          irAfter: 'pl.InOut[pl.Tensor[[1152, 512], pl.FP32, pl.MemRef("mem_ddr_15", 0, 2359296)]]' },
        { pass: 46, kind: 'mutated', symbol: 'arg_directions = InOut', fn: 'fn.orch', irType: '3 × Tensor (InOut)', space: 'DDR', layout: 'ND', memref: 'mem_ddr_15..17', ops: 'DeriveCallDirections 确立运行时依赖方向', note: '在 Orchestration → Spmd → Group → AIC/AIV 全调用链上写入 arg_directions="InOut" 任务提交属性。',
          irBefore: 'self.attn_swpipe_spmd(...)',
          irAfter: 'self.attn_swpipe_spmd(..., attrs={"arg_directions": [..., "InOut", "InOut", "InOut", "OutputExisting"]})' },
        { pass: 55, kind: 'mutated', symbol: 'PTO2_SCOPE 生命周期托管', fn: 'fn.orch', irType: '3 × Tensor (InOut)', space: 'DDR', layout: 'ND', memref: 'mem_ddr_15..17', ops: 'RuntimeScopeStmt 包裹', note: '纳入显式 AUTO RuntimeScopeStmt 作用域，随设备任务完成自动回收临时 DDR 缓冲。',
          irBefore: '# 函数体直接平铺调用',
          irAfter: 'with pl._dump.runtime_scope(mode="AUTO"):\n    self.attn_swpipe_spmd(...)' }
      ]
    },

    // ==================== ① FUNCTION TOPOLOGY ====================
    {
      id: 'fn.swpipe_inline',
      cls: 'func',
      label: 'paged_attention_pypto_swpipe',
      role: '源码级内联辅助函数',
      span: 'paged_attention_pypto.py:7',
      hint: null,
      events: [
        { pass: 0, kind: 'created', symbol: 'paged_attention_pypto_swpipe', fn: 'fn.swpipe_inline', irType: 'FunctionType.Inline', space: 'Host/Source', layout: '27 params → TASK_ID', memref: '—', ops: '被 paged_attention_pypto_dynamic 调用 1 次', note: '源码级模块化封装，包含 RoPE 预处理与 QK/Softmax/PV SPMD 主体。',
          irBefore: '# (前端入口定义)',
          irAfter: '@pl.function(type=pl.FunctionType.Inline, auto_scope=False)\ndef paged_attention_pypto_swpipe(self, q_tnd_flat, key_cache, ...) -> pl.Scalar[pl.TASK_ID]:' },
        { pass: 1, kind: 'eliminated', symbol: '(已内联消除)', fn: 'fn.orch', irType: 'Eliminated', space: '—', layout: '展开至调用点', memref: '—', ops: 'InlineFunctions', note: '函数体经 alpha 重命名后完整拼接进 paged_attention_pypto_dynamic，原函数定义从 Program 移除。',
          irBefore: 'def paged_attention_pypto_swpipe(...): ...  # 450 行',
          irAfter: '# 函数定义已删除；全部语句带 _inlineN 后缀合入 paged_attention_pypto_dynamic' }
      ]
    },
    {
      id: 'fn.orch',
      cls: 'func',
      label: 'paged_attention_pypto_dynamic',
      role: '芯片级编排入口 (CHIP Orchestrator)',
      span: 'paged_attention_pypto.py:457',
      hint: null,
      events: [
        { pass: 0, kind: 'created', symbol: 'paged_attention_pypto_dynamic', fn: 'fn.orch', irType: 'FunctionType.Orchestration', space: 'CHIP · Host/L2', layout: '15 params → Tensor[[2,40,128], BF16]', memref: '—', ops: '创建 5 个工作区 Tensor → 调用 swpipe', note: '顶层编排入口：分配 q_tnd_flat、3 个跨核 transfer 张量与 ffts_workspace。',
          irBefore: '# (前端入口定义)',
          irAfter: '@pl.function(type=pl.FunctionType.Orchestration, level=pl.Level.CHIP, role=pl.Role.Orchestrator)\ndef paged_attention_pypto_dynamic(self, key_cache, value_cache, ...) -> pl.Tensor[[2, 40, 128], pl.BF16]:' },
        { pass: 1, kind: 'mutated', symbol: 'paged_attention_pypto_dynamic', fn: 'fn.orch', irType: 'FunctionType.Orchestration', space: 'CHIP', layout: '吸收内联代码 (519 行)', memref: '—', ops: '包含 with pl.spmd(24) 待外提块', note: '吸收 paged_attention_pypto_swpipe 全部语句，此时 Program 仅剩 1 个函数。',
          irBefore: 'self.paged_attention_pypto_swpipe(q_tnd_flat, key_cache, ...)',
          irAfter: '# 直接内含 reshape 准备逻辑 + with pl.spmd(24, name_hint="attn_swpipe_spmd") 块' },
        { pass: 10, kind: 'mutated', symbol: 'paged_attention_pypto_dynamic', fn: 'fn.orch', irType: 'FunctionType.Orchestration', space: 'CHIP', layout: '剥离 InCore 计算体', memref: '—', ops: 'spmd 块内改为调用 self.attn_swpipe(...)', note: '设备核计算逻辑被剥离为独立 attn_swpipe，编排体大幅收敛。',
          irBefore: 'with pl.spmd(24) as attn_tid:\n    # 390 行设备侧算子',
          irAfter: 'with pl.spmd(24) as attn_tid:\n    self.attn_swpipe(ffts_workspace, key_cache_bsnd, ...)' },
        { pass: 11, kind: 'mutated', symbol: 'paged_attention_pypto_dynamic', fn: 'fn.orch', irType: 'FunctionType.Orchestration', space: 'CHIP', layout: '剥离 SPMD 启动器', memref: '—', ops: '直接调用 self.attn_swpipe_spmd(...)', note: 'SPMD 作用域进一步外提为 attn_swpipe_spmd，编排函数只剩张量准备与任务发射。',
          irBefore: 'with pl.spmd(24, sync_start=True, ...) as attn_tid:\n    self.attn_swpipe(...)',
          irAfter: 'attn_tid = self.attn_swpipe_spmd(ffts_workspace__ssa_v0, key_cache_bsnd_inline4__ssa_v0, ...)' },
        { pass: 46, kind: 'mutated', symbol: 'paged_attention_pypto_dynamic', fn: 'fn.orch', irType: 'FunctionType.Orchestration', space: 'CHIP', layout: '23 实参方向已解析', memref: 'mem_ddr_0..18', ops: 'Call.attrs["arg_directions"]', note: '为 attn_swpipe_spmd 调用点补齐每位参数的 Input / InOut / OutputExisting / Scalar 属性。',
          irBefore: 'self.attn_swpipe_spmd(ffts_workspace, ...)',
          irAfter: 'self.attn_swpipe_spmd(..., attrs={"arg_directions": ["Input", "InOut", "InOut", "InOut", "Scalar", ...]})' },
        { pass: 55, kind: 'mutated', symbol: 'paged_attention_pypto_dynamic', fn: 'fn.orch', irType: 'FunctionType.Orchestration', space: 'CHIP · PTO2_SCOPE', layout: 'RuntimeScopesMaterialized', memref: 'mem_ddr_0..18', ops: '生成 C++ PTO2_SCOPE 代码结构', note: '插入显式 RuntimeScopeStmt，完成运行时任务图发射前最后一步结构固化。',
          irBefore: 'q_tnd_flat = pl.tensor.create(...)\nself.attn_swpipe_spmd(...)',
          irAfter: 'with pl._dump.runtime_scope(mode="AUTO"):\n    q_tnd_flat = pl.tensor.create(...)\n    self.attn_swpipe_spmd(...)' }
      ]
    },
    {
      id: 'fn.incore',
      cls: 'func',
      label: 'attn_swpipe (InCore → Group)',
      role: '设备混合核 → Core Group 协调函数',
      span: 'paged_attention_pypto.py:50',
      hint: null,
      events: [
        { pass: 10, kind: 'created', symbol: 'attn_swpipe', fn: 'fn.incore', irType: 'FunctionType.InCore', space: 'CHIP_DIE · SubWorker', layout: '23 params → 4 Out/InOut Tuple', memref: '—', ops: 'OutlineIncoreScopes 生成', note: '从编排函数的 SPMD 块中提取出混合包含 Cube 与 Vector 算子的 InCore 函数。',
          irBefore: '# 嵌套在 paged_attention_pypto_dynamic 内部',
          irAfter: '@pl.function(type=pl.FunctionType.InCore, level=pl.Level.CHIP_DIE, role=pl.Role.SubWorker)\ndef attn_swpipe(ffts_workspace__ssa_v0, ...):' },
        { pass: 12, kind: 'mutated', symbol: 'attn_swpipe', fn: 'fn.incore', irType: 'FunctionType.InCore (TileOps)', space: 'CHIP_DIE', layout: '23 params · 全 Tile 算子', memref: '—', ops: 'ConvertTensorToTileOps', note: '内部 RoPE 分支从 tensor.* 全部降级为 tile.* 算子。',
          irBefore: '# 混用 pl.tensor.slice / muls / row_sum 与 pl.tile.matmul',
          irAfter: '# 统一为 pl.tile.* 算子体系 (IRProperty.IncoreTileOps)' },
        { pass: 25, kind: 'cloned', symbol: 'attn_swpipe (转型为 Group)', fn: 'fn.group', irType: 'FunctionType.Group', space: 'CORE_GROUP', layout: '调度 AIC + AIV 成对子核', memref: '—', ops: '调用 attn_swpipe_aic + attn_swpipe_aiv', note: '关键拓扑裂变：原 InCore 函数转型为 CORE_GROUP 级包装器，依次拉起同 Cluster 的 AIC 与 AIV 核函数！',
          irBefore: '@pl.function(type=pl.FunctionType.InCore)\ndef attn_swpipe(...): # 630 行混合计算',
          irAfter: '@pl.function(type=pl.FunctionType.Group, level=pl.Level.CORE_GROUP)\ndef attn_swpipe(...):\n    self.attn_swpipe_aic(...)\n    return self.attn_swpipe_aiv(...)' }
      ]
    },
    {
      id: 'fn.aic',
      cls: 'func',
      label: 'attn_swpipe_aic + attn_swpipe_aiv',
      role: '物理分离的 Cube (AIC) 与 Vector (AIV×2) 核函数对',
      span: '25_after_ExpandMixedKernel.py:9',
      hint: null,
      events: [
        { pass: 25, kind: 'created', symbol: 'attn_swpipe_aic & attn_swpipe_aiv', fn: 'fn.aic', irType: 'FunctionType.AIC + FunctionType.AIV', space: 'AIC (24核) + AIV (48子核)', layout: 'dual_aiv_dispatch=True', memref: '—', ops: 'ExpandMixedKernel 裂变生成', note: '硬件物理分离：AIC 负责 QK/PV 矩阵乘与 L1/L0 搬运；AIV 以 1:2 子核比例负责 RoPE、在线 Softmax 与输出缩放。',
          irBefore: '# 单一混合核 attn_swpipe (InCore)',
          irAfter: '@pl.function(type=pl.FunctionType.AIC, level=pl.Level.AIC)\ndef attn_swpipe_aic(...): ...\n@pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV)\ndef attn_swpipe_aiv(...): ...' },
        { pass: 32, kind: 'mutated', symbol: 'attn_swpipe_aic / _aiv', fn: 'fn.aic', irType: 'AIC + AIV (Pipelined)', space: 'AIC + AIV', layout: 'stage=2 循环体双倍展开', memref: '—', ops: 'LowerPipelineLoops', note: 'AIC 的 qk_page_offset 循环与 AIV 的 RoPE it 循环均展开为 2 阶段乒乓结构。',
          irBefore: '# AIC 368 行 / AIV 358 行',
          irAfter: '# 展开后 AIC 485 行 / AIV 680 行' },
        { pass: 35, kind: 'mutated', symbol: 'attn_swpipe_aic / _aiv', fn: 'fn.aic', irType: 'AIC (45 allocs) + AIV (134 allocs)', space: 'Mat/L0A/L0B/L0C + Vec', layout: '注入 179 条 tile.alloc', memref: '179 Unplaced MemRefs', ops: 'InitMemRef', note: '函数头部集中声明全部片上缓冲区句柄（此时 AIV 申请量达 518.6 KiB，超出 192 KiB 物理 UB）。',
          irBefore: '# 无显式 pl.tile.alloc 声明',
          irAfter: '# AIC 顶部插入 45 条 alloc；AIV 顶部插入 134 条 alloc' },
        { pass: 38, kind: 'reused', symbol: 'attn_swpipe_aic (10) / _aiv (26)', fn: 'fn.aic', irType: 'AIC (10 allocs) + AIV (26 allocs)', space: 'AIC 284 KiB + AIV 94.1 KiB', layout: '移除 143 条冗余 alloc', memref: '36 Coalesced MemRefs', ops: 'MemoryReuse', note: 'AIC 缓冲从 45→10，AIV 缓冲从 134→26，两侧均回落至物理片上容量安全线以内。',
          irBefore: '# 179 条 pl.tile.alloc',
          irAfter: '# 36 条 pl.tile.alloc (压缩率 79.9%)' },
        { pass: 40, kind: 'mutated', symbol: 'attn_swpipe_aic / _aiv', fn: 'fn.aic', irType: 'AIC + AIV (Addressed)', space: 'All On-Chip Tiers', layout: 'AllocatedMemoryAddr', memref: '全部偏移已固化', ops: 'AllocateMemoryAddr', note: '所有 MemRef 获得静态字节偏移，可直接生成 PTO 汇编与 CCE 核代码。',
          irBefore: 'pl.MemRef(mem_vec_19, pl.const(-1, pl.INT64), 5632)',
          irAfter: 'pl.MemRef(mem_vec_19, pl.const(77824, pl.INT64), 5632)' }
      ]
    },

    // ==================== ⑤ MEMORY BUFFERS ====================
    {
      id: 'buf.mat',
      cls: 'buffer',
      label: 'Mat / L1 Buffer Pool',
      role: 'AIC L1 矩阵缓冲池 (512 KiB 预算)',
      span: 'attn_swpipe_aic · pl.Mem.Mat',
      hint: null,
      events: [
        { pass: 21, kind: 'created', symbol: 'Logical Mem.Mat', fn: 'fn.incore', irType: 'Space Tag (Mat)', space: 'Mat', layout: '容量上限 512 KiB', memref: '尚未创建 MemRef', ops: 'InferTileMemorySpace', note: '确立 q_tile、qk_k_page、k_tail0..2、v0..3、probability0..3 驻留 L1 Mat 空间。',
          irBefore: '# 仅部分 load 带 target_memory=pl.Mem.Mat',
          irAfter: '# 所有 L1 驻留 TileType.memory_space 均求解为 pl.Mem.Mat' },
        { pass: 35, kind: 'mutated', symbol: '8 个 Mat MemRef (@ -1)', fn: 'fn.aic', irType: '6 dynamic + 2 pinned', space: 'Mat', layout: '未复用合计 304 KiB', memref: 'mem_mat_19..24 + pv_v_l1 + pv_p_l1', ops: 'InitMemRef', note: '为 Q、双份 K 页、3 个 K 尾块创建 6 个普通槽，外加 pv_v_l1 (128 KiB, 4槽) 与 pv_p_l1 (8 KiB, 2槽) 固定槽。',
          irBefore: '# 无 MemRef 对象',
          irAfter: 'mem_mat_19(4K), mem_mat_20..24(5×32K), pv_v_l1(128K, pinned), pv_p_l1(8K, pinned)' },
        { pass: 38, kind: 'reused', symbol: '5 个 Mat MemRef (204 KiB)', fn: 'fn.aic', irType: '3 dynamic + 2 pinned', space: 'Mat', layout: '8 → 5 槽位复用', memref: 'mem_mat_19, 20, 21 + pv_v_l1, pv_p_l1', ops: 'MemoryReuse', note: 'else 分支的 k_tail0..2 复用到主循环的 mem_mat_20/21 槽位，省去 96 KiB L1 占用。',
          irBefore: '8 个 Mat 分配 (304 KiB / 512 KiB = 59.4%)',
          irAfter: '5 个 Mat 分配 (204 KiB / 512 KiB = 39.8%)' },
        { pass: 40, kind: 'mutated', symbol: 'Mat [0 .. 208896 B)', fn: 'fn.aic', irType: '204.0 KiB / 512 KiB (39.8%)', space: 'Mat', layout: '零碎片紧凑排布', memref: '@0, @4096, @36864, @69632, @77824', ops: 'AllocateMemoryAddr', note: 'mem_mat_19 @0(4K), mem_mat_20 @4096(32K), mem_mat_21 @36864(32K), pv_p_l1 @69632(8K), pv_v_l1 @77824(128K)。',
          irBefore: 'addr = -1 (未定址)',
          irAfter: '0B..4096B (q_tile) | 4096B..69632B (qk_k ping-pong) | 69632B..208896B (pv pinned)' }
      ]
    },
    {
      id: 'buf.l0',
      cls: 'buffer',
      label: 'Left / Right / Acc (L0A·L0B·L0C)',
      role: 'AIC Cube 紧耦合寄存器缓冲池',
      span: 'attn_swpipe_aic · L0 Tiers',
      hint: 'L0B Right 达到 64 KiB / 64 KiB (100% 满载双缓冲)',
      events: [
        { pass: 21, kind: 'created', symbol: 'Logical Left / Right / Acc', fn: 'fn.incore', irType: 'L0A(64K) · L0B(64K) · L0C(128K)', space: 'Left/Right/Acc', layout: '由 tile.move 与 matmul 约束驱动', memref: '—', ops: 'InferTileMemorySpace', note: '为每次矩阵乘自动派生 Left / Right 搬运目标与 Acc 累加目标。',
          irBefore: '# 仅 Acc 显式标注，Left/Right 未物化',
          irAfter: '# 插入全部 Mat→Left 与 Mat→Right 的 tile.move 节点' },
        { pass: 35, kind: 'mutated', symbol: '37 个 L0 MemRef (@ -1)', fn: 'fn.aic', irType: 'Left:13 · Right:15 · Acc:9', space: 'Left/Right/Acc', layout: 'Right 初始请求 480 KiB (超限!)', memref: 'mem_left_*, mem_right_*, mem_acc_*', ops: 'InitMemRef', note: '未复用前 Right 请求 15×32 KiB = 480 KiB，远超 64 KiB 硬件上限；Left 请求 52 KiB；Acc 请求 72 KiB。',
          irBefore: '# 无独立 L0 MemRef',
          irAfter: 'Left: 13×4 KiB | Right: 15×32 KiB (溢出 7.5×) | Acc: 9×8 KiB' },
        { pass: 38, kind: 'reused', symbol: '5 个 L0 MemRef (收敛 86.5%)', fn: 'fn.aic', irType: 'Left:2 · Right:2 · Acc:1', space: 'Left/Right/Acc', layout: 'Left 8K · Right 64K · Acc 8K', memref: 'left_22/25 · right_23/26 · acc_24', ops: 'MemoryReuse', note: 'Left 13→2，Right 15→2（刚好填满 64 KiB L0B 乒乓），Acc 9→1（单槽 8 KiB 串行共享）！',
          irBefore: '37 个 L0 分配 (合计 604 KiB)',
          irAfter: '5 个 L0 分配：Left 8 KiB (12.5%), Right 64 KiB (100%), Acc 8 KiB (6.3%)' },
        { pass: 40, kind: 'mutated', symbol: 'Left @0/4K · Right @0/32K · Acc @0', fn: 'fn.aic', irType: '物理定址完成', space: 'Left/Right/Acc', layout: 'VerifyTileStorageAllocated 通过', memref: 'left @0,4096 · right @0,32768 · acc @0', ops: 'AllocateMemoryAddr', note: '三级 L0 缓冲均从偏移 0B 开始紧凑定址，Right 占满 [0..65536) 全部容量。',
          irBefore: 'addr = -1',
          irAfter: 'Left: [0..4096), [4096..8192) | Right: [0..32768), [32768..65536) | Acc: [0..8192)' }
      ]
    },
    {
      id: 'buf.vec',
      cls: 'buffer',
      label: 'Vec / UB Unified Buffer Pool',
      role: 'AIV 向量统一缓冲池 (192 KiB 预算)',
      span: 'attn_swpipe_aiv · pl.Mem.Vec',
      hint: null,
      events: [
        { pass: 12, kind: 'created', symbol: 'Logical Mem.Vec', fn: 'fn.incore', irType: 'Space Tag (Vec)', space: 'Vec', layout: '容量上限 192 KiB', memref: '—', ops: 'ConvertTensorToTileOps', note: 'RoPE 与 Softmax 分支全部 Tile 变量进入 Vec 空间。',
          irBefore: '# RoPE 使用 pl.Tensor (DDR 语义)',
          irAfter: '# RoPE + Softmax 全部标记为 pl.Mem.Vec' },
        { pass: 35, kind: 'mutated', symbol: '134 个 Vec MemRef (@ -1)', fn: 'fn.aiv', irType: '总计请求 518.6 KiB (溢出 2.7×!)', space: 'Vec', layout: '未复用原始分配', memref: 'mem_vec_19 .. mem_vec_152', ops: 'InitMemRef', note: '双阶段 RoPE 与在线 Softmax 展开后产生 134 个独立 Vec MemRef，直接分配将超出 192 KiB UB 预算 2.7 倍！',
          irBefore: '# 无 MemRef',
          irAfter: '134 × pl.tile.alloc(pl.Mem.Vec, ...)  # 累计 531,008 Bytes (518.6 KiB)' },
        { pass: 37, kind: 'reused', symbol: '绑定 5 组 iter_arg 同址链', fn: 'fn.aiv', irType: 'm, l_sum, o, pending0, pending1', space: 'Vec', layout: '消除循环回边副本', memref: 'mem_vec_105, 107, 108, 119..', ops: 'MaterializeSemanticAliases', note: '在线 Softmax 五个跨轮次状态变量强制与各自 yield 结果绑定同一 MemRef。',
          irBefore: '# iter_arg 与 yield 各自持有独立编号',
          irAfter: '# 语义别名对齐至同一批持久化 Vec 槽位' },
        { pass: 38, kind: 'reused', symbol: '26 个 Vec MemRef (94.1 KiB)', fn: 'fn.aiv', irType: '134 → 26 缓冲收敛 (压缩 80.6%)', space: 'Vec', layout: '94.1 KiB / 192 KiB (49.0%)', memref: 'mem_vec_105..149 + mem_vec_19..88', ops: 'MemoryReuse', note: '跨阶段（RoPE 结束后释放给 Softmax）与同阶段顺序算子大幅合并，UB 峰值降至 96,320 B (49.0%)！',
          irBefore: '134 个 Vec 缓冲 · 518.6 KiB (超限)',
          irAfter: '26 个 Vec 缓冲 · 94.1 KiB (剩余 97.9 KiB 安全余量)' },
        { pass: 40, kind: 'mutated', symbol: 'Vec [0 .. 96320 B)', fn: 'fn.aiv', irType: '94.1 KiB / 192 KiB (49.0%)', space: 'Vec', layout: '低址主工作区 + 高址常量/RoPE区', memref: '0B .. 96320B 连续编排', ops: 'AllocateMemoryAddr', note: '[0..28672) 常驻累加态，[28672..77824) 3×16 KiB Softmax/RoPE 复用主力槽，[77824..96320) 填充与旋转系数槽。',
          irBefore: 'addr = -1',
          irAfter: '0..28672 (state) | 28672..77824 (3×16K shared) | 77824..96320 (pad & cos/sin)' }
      ]
    }
  ];

  const PAGED_ATTENTION_MEM_SPACES = [
    {
      id: 'Vec',
      name: 'Vec (UB)',
      core: 'AIV',
      budgetBytes: 196608,
      rawCount: 134,
      rawBytes: 531008,
      reusedCount: 26,
      peakBytes: 96320,
      linkedObjectId: 'buf.vec',
      blocks: [
        { id: 'mem_vec_105..108', offset: 0, size: 24576, label: 'mem_vec_105/107/108', owners: ['zrow / tmp / row_max 归约工作区'], valId: 'val.score_aiv' },
        { id: 'mem_vec_119', offset: 24576, size: 4096, label: 'mem_vec_119 (Must-Alias)', owners: ['o_init', 'o_iter', 'o_after', 'o_1'], valId: 'val.o_acc' },
        { id: 'mem_vec_132', offset: 28672, size: 16384, label: 'mem_vec_132 (复用×6)', owners: ['score_aiv', 'score_valid', 'probability_aiv', 'ctx'], valId: 'val.score_aiv' },
        { id: 'mem_vec_133', offset: 45056, size: 16384, label: 'mem_vec_133 (复用×5)', owners: ['k_raw (Stage 0)', 'score_scaled', 'score_masked', 'prob_bf16'], valId: 'val.k_raw' },
        { id: 'mem_vec_149', offset: 61440, size: 16384, label: 'mem_vec_149 (复用×4)', owners: ['k_raw (Stage 1)', 'score_filled', 'prob_reduce', 'pv_aiv'], valId: 'val.score_aiv' },
        { id: 'mem_vec_19..20', offset: 77824, size: 9216, label: 'mem_vec_19/20 (pad)', owners: ['q_red_pad (5.5K)', 'k_red_pad (3.5K)'], valId: 'val.k_raw' },
        { id: 'mem_vec_21..88', offset: 87040, size: 9280, label: 'mem_vec_21..88 (18 小槽)', owners: ['cos/sin Stage 0&1', 'k/q_norm_w', 'm_iter / l_iter'], valId: 'val.k_raw' }
      ]
    },
    {
      id: 'Mat',
      name: 'Mat (L1)',
      core: 'AIC',
      budgetBytes: 524288,
      rawCount: 8,
      rawBytes: 311296,
      reusedCount: 5,
      peakBytes: 208896,
      linkedObjectId: 'buf.mat',
      blocks: [
        { id: 'mem_mat_19', offset: 0, size: 4096, label: 'mem_mat_19', owners: ['q_tile [16,128] BF16'], valId: 'val.q_tile' },
        { id: 'mem_mat_20', offset: 4096, size: 32768, label: 'mem_mat_20 (Stage 0 + tail)', owners: ['qk_k_page (0:0)', 'k_tail0', 'k_tail2'], valId: 'val.qk_k_page' },
        { id: 'mem_mat_21', offset: 36864, size: 32768, label: 'mem_mat_21 (Stage 1 + tail)', owners: ['qk_k_page_1 (0:1)', 'k_tail1'], valId: 'val.qk_k_page' },
        { id: 'pv_p_l1', offset: 69632, size: 8192, label: 'pv_p_l1 (pinned · 2 slots)', owners: ['probability0..3 [16,128]'], valId: 'val.transfer_ws' },
        { id: 'pv_v_l1', offset: 77824, size: 131072, label: 'pv_v_l1 (pinned · 4×32K)', owners: ['v0', 'v1', 'v2', 'v3 [128,128]'], valId: 'val.qk_score_page' }
      ]
    },
    {
      id: 'Right',
      name: 'Right (L0B)',
      core: 'AIC',
      budgetBytes: 65536,
      rawCount: 15,
      rawBytes: 491520,
      reusedCount: 2,
      peakBytes: 65536,
      linkedObjectId: 'buf.l0',
      blocks: [
        { id: 'mem_right_23', offset: 0, size: 32768, label: 'mem_right_23 (Ping · 复用×8)', owners: ['qk_k_Right (0:0)', 'v0_Right', 'v2_Right', 'tail_Right'], valId: 'val.qk_k_page' },
        { id: 'mem_right_26', offset: 32768, size: 32768, label: 'mem_right_26 (Pong · 复用×7)', owners: ['qk_k_Right_1 (0:1)', 'v1_Right', 'v3_Right'], valId: 'val.qk_k_page' }
      ]
    },
    {
      id: 'Left',
      name: 'Left (L0A)',
      core: 'AIC',
      budgetBytes: 65536,
      rawCount: 13,
      rawBytes: 53248,
      reusedCount: 2,
      peakBytes: 8192,
      linkedObjectId: 'buf.l0',
      blocks: [
        { id: 'mem_left_22', offset: 0, size: 4096, label: 'mem_left_22 (Ping · 复用×7)', owners: ['q_tile_Left (0:0)', 'prob0_Left', 'prob2_Left'], valId: 'val.q_tile' },
        { id: 'mem_left_25', offset: 4096, size: 4096, label: 'mem_left_25 (Pong · 复用×6)', owners: ['q_tile_Left_1 (0:1)', 'prob1_Left', 'prob3_Left'], valId: 'val.q_tile' }
      ]
    },
    {
      id: 'Acc',
      name: 'Acc (L0C)',
      core: 'AIC',
      budgetBytes: 131072,
      rawCount: 9,
      rawBytes: 73728,
      reusedCount: 1,
      peakBytes: 8192,
      linkedObjectId: 'buf.l0',
      blocks: [
        { id: 'mem_acc_24', offset: 0, size: 8192, label: 'mem_acc_24 (9→1 全共享)', owners: ['qk_score_page (0:0 & 0:1)', 'qk_tail0..2', 'pv0..pv3'], valId: 'val.qk_score_page' }
      ]
    }
  ];

  const PAGED_ATTENTION_DIAGNOSTICS = [
    { code: 'PH001', severity: 'warning', pass: 25, objId: 'val.q_tile', loc: 'paged_attention_pypto.py:124', msg: 'TileInnermostDimGranularity: q_tile tile.load 内轴粒度 256B (bf16[128], Mat) 低于 a2a3 推荐 512B L2 缓存行。' },
    { code: 'PH001', severity: 'warning', pass: 25, objId: 'val.qk_k_page', loc: 'paged_attention_pypto.py:133', msg: 'TileInnermostDimGranularity: qk_k_page tile.load 以 128×256B 行跨步搬运 32 KiB 至 Mat，内轴 256B < 512B。' },
    { code: 'PH001', severity: 'warning', pass: 25, objId: 'val.k_raw', loc: 'paged_attention_pypto.py:68', msg: 'TileInnermostDimGranularity: rope_cos / rope_sin tile.load 内轴粒度 256B (fp32[64], Vec)，共 4 处触发。' },
    { code: 'PH001', severity: 'warning', pass: 25, objId: 'val.o_acc', loc: 'paged_attention_pypto.py:454', msg: 'TileInnermostDimGranularity: ctx tile.store 写出 5×256B 行至 out2d，内轴 256B < 512B。' },
    { code: 'MEM-L0B', severity: 'info', pass: 40, objId: 'buf.l0', loc: '40_after_AllocateMemoryAddr.py:42', msg: 'L0B (Right) 分配 65,536 / 65,536 Bytes (100.0%)：mem_right_23 与 mem_right_26 满载双缓冲，无剩余裕度。' }
  ];

  // ==================== TARGET 2: CSA MERGE PACK PUBLISH ====================
  const CSA_PASSES = [
    { idx: 0, name: 'Frontend', phase: 'Frontend', changed: true, cat: 'create', produced: ['TypeChecked'], invalidated: [], summary: '解析 csa_merge_pack_publish_spmd (48 核 SPMD)：稀疏注意力块归并、RoPE 旋转与跨卡窗口发布。' },
    { idx: 1, name: 'InlineFunctions', phase: 'Frontend', changed: true, cat: 'split', produced: ['InlineFunctionsEliminated'], invalidated: [], summary: '展开辅助内联函数并生成 _inline1200+ 血缘编号。' },
    { idx: 2, name: 'UnrollLoops', phase: 'Frontend', changed: true, cat: 'split', produced: [], invalidated: [], summary: '编译期完全展开 pl.unroll(16) 头组装循环与 pl.unroll(2) 跨卡发送槽循环。' },
    { idx: 4, name: 'ConvertToSSA', phase: 'SSA & Norm', changed: true, cat: 'split', produced: ['SSAForm'], invalidated: ['NormalizedStmtStructure'], summary: 'm_mi / m_li / m_oi 在线归并累加器与 attention_grouped 转换为 SSA iter_arg 与单赋值链。' },
    { idx: 7, name: 'FlattenCallExpr', phase: 'SSA & Norm', changed: true, cat: 'lower', produced: ['NoNestedCalls'], invalidated: ['NormalizedStmtStructure'], summary: '拆平嵌套的 tensor.exp / row_expand_mul / col_expand_mul 复合表达式。' },
    { idx: 9, name: 'OutlineIncoreScopes', phase: 'Outline', changed: true, cat: 'split', produced: ['SplitIncoreOrch'], invalidated: [], summary: '提取设备核函数 csa_merge_pack_publish (FunctionType.InCore)。' },
    { idx: 10, name: 'OutlineClusterScopes', phase: 'Outline', changed: true, cat: 'split', produced: ['ClusterOutlined'], invalidated: [], summary: '提取 48 核并发包装函数 csa_merge_pack_publish_spmd (FunctionType.Spmd)。' },
    { idx: 11, name: 'ConvertTensorToTileOps', phase: 'Tile Lowering', changed: true, cat: 'lower', produced: ['IncoreTileOps'], invalidated: [], summary: '将全部稀疏分块切片与归并算子从 pl.Tensor 降级为 pl.Tile (Vec)。' },
    { idx: 18, name: 'CanonicalizeTileSlice', phase: 'Space & Layout', changed: true, cat: 'space', produced: [], invalidated: [], summary: '为 col_expand_mul 消费的 Vec 子切片物化安全 tile.extract，避免原位覆盖源分片。' },
    { idx: 21, name: 'ResolveBackendOpLayouts', phase: 'Space & Layout', changed: true, cat: 'space', produced: ['NormalizedStmtStructure'], invalidated: [], summary: '将 [16,1] 在线统计量 m_mi / m_li / n_denom 重塑为 [1,16] row_major 视图以满足逐元素算子约束。' },
    { idx: 23, name: 'ExpandMixedKernel', phase: 'Kernel Split', changed: true, cat: 'split', produced: ['MixedKernelExpanded'], invalidated: [], summary: '纯向量计算核直接定型为 FunctionType.AIV（单 AIV 形态，不拆 AIC）。' },
    { idx: 30, name: 'LowerPipelineLoops', phase: 'Pipeline', changed: true, cat: 'split', produced: [], invalidated: [], summary: '将 pl.pipeline(1, 5, stage=2) 展开为步长 2 的两阶段循环体（pipeline_membership 0:0 / 0:1）。' },
    { idx: 31, name: 'CanonicalizeIOOrder', phase: 'Pipeline', changed: true, cat: 'space', produced: [], invalidated: [], summary: '将两阶段的 m_cur_mi / m_cur_li / m_cur_oi tile.load 聚拢前置。' },
    { idx: 33, name: 'InitMemRef', phase: 'Memory Plan', changed: true, cat: 'mem', produced: ['HasMemRefs'], invalidated: ['SSAForm'], summary: '创建 53 个片上 Vec MemRef（累计 486 KiB，超过 192 KiB UB 预算 2.5 倍）。' },
    { idx: 35, name: 'MemoryReuse', phase: 'Memory Plan', changed: true, cat: 'mem', produced: [], invalidated: [], summary: '将 53 个 Vec MemRef 压缩至 12 个（峰值 162.5 KiB / 192 KiB = 84.6%，触发 PH-MR-001 局部退化提示）。' },
    { idx: 36, name: 'AllocateMemoryAddr', phase: 'Memory Plan', changed: true, cat: 'mem', produced: ['AllocatedMemoryAddr'], invalidated: [], summary: '分配 UB 物理偏移 [0 .. 166400 B)，其中 tput_stage @99584B (64 KiB)。' },
    { idx: 39, name: 'DeriveCallDirections', phase: 'Orchestration', changed: true, cat: 'space', produced: ['CallDirectionsResolved'], invalidated: [], summary: '解析稀疏缓冲输入与跨卡窗口参数的调用方向契约。' },
    { idx: 45, name: 'MaterializeDistTensorCtx', phase: 'Orchestration', changed: true, cat: 'space', produced: ['CommDomainScopesMaterialized'], invalidated: [], summary: '为 DistributedTensor 窗口参数显式注入跨卡通信上下文 CommCtx。' },
    { idx: 50, name: 'InsertCommFence', phase: 'Runtime Ready', changed: true, cat: 'space', produced: [], invalidated: [], summary: '在每次 pld.tensor.put 后自动插入显式 GM Fence，保障数据可见性先于 pld.system.notify。' }
  ];

  const CSA_OBJECTS = [
    {
      id: 'csa.m_oi',
      cls: 'value',
      label: 'm_oi / m_cur_oi',
      role: '稀疏注意力块分子归并主分片 ([16, 512] FP32)',
      span: 'csa_merge_pack_publish.py:17',
      hint: 'PH-MR-001: stage=2 流水线在 UB 容量门限下部分回退单槽复用',
      events: [
        { pass: 0, kind: 'created', symbol: 'm_oi & m_cur_oi', fn: 'csa.fn.incore', irType: 'Tensor[[16, 512], FP32]', space: 'DDR', layout: 'ND · 各 32 KiB', memref: '—', ops: 'tensor.slice(sparse_blk_oi) → row_expand_mul → add', note: '从 5 个稀疏候选块流式归并分子矩阵 [16, 512] FP32。',
          irBefore: '# (前端入口定义)',
          irAfter: '17: m_oi: pl.Tensor[[16, 512], pl.FP32] = pl.tensor.slice(sparse_blk_oi, [16, 512], [m_blk_base, 0])\n22: m_cur_oi: pl.Tensor[[16, 512], pl.FP32] = pl.tensor.slice(sparse_blk_oi, [16, 512], [m_row, 0])' },
        { pass: 4, kind: 'cloned', symbol: 'm_oi__iter_v0 / m_cur_oi__ssa_v0', fn: 'csa.fn.orch', irType: 'Tensor[[16, 512], FP32]', space: 'DDR', layout: 'ForStmt iter_arg', memref: '—', ops: 'SSA 循环携带化', note: 'm_oi 转为 pl.pipeline 循环的携带累加参数。',
          irBefore: 'm_oi = pl.tensor.add(pl.tensor.row_expand_mul(m_oi, m_alpha), ...)',
          irAfter: 'm_oi_next = pl.tensor.add(...) -> pl.yield_(m_oi_next)' },
        { pass: 11, kind: 'mutated', symbol: 'm_oi__tile / m_cur_oi__tile', fn: 'csa.fn.incore', irType: 'Tile[[16, 512], FP32]', space: 'Vec', layout: 'row_major · 32 KiB', memref: '—', ops: 'tile.load → tile.row_expand_mul → tile.add', note: '降级为 32 KiB 片上 Vec Tile。',
          irBefore: 'pl.tensor.slice(sparse_blk_oi, [16, 512], ...)',
          irAfter: 'm_cur_oi__tile: pl.Tile[[16, 512], pl.FP32, pl.Mem.Vec] = pl.tile.load(sparse_blk_oi, ...)' },
        { pass: 30, kind: 'cloned', symbol: 'Stage 0 (0:0) & Stage 1 (0:1)', fn: 'csa.fn.incore', irType: '2 × Tile[[16, 512], FP32]', space: 'Vec', layout: 'pipeline_membership 0:0 / 0:1', memref: '—', ops: 'LowerPipelineLoops', note: '循环步长变为 2，复制出 Stage 0 与 Stage 1 两套 32 KiB 加载与加权算子。',
          irBefore: 'for m_sb in pl.pipeline(1, 5, stage=2):',
          irAfter: 'for m_sb in pl.range(1, 5, 2): # Stage 0 ("0:0") + Stage 1 ("0:1")' },
        { pass: 33, kind: 'mutated', symbol: 'mem_vec_15, 18, 27, 28, 29..', fn: 'csa.fn.incore', irType: '多个 32 KiB Vec 槽', space: 'Vec', layout: '总计 53 个 Vec MemRef', memref: 'mem_vec_15..67 (@ -1)', ops: 'InitMemRef', note: '每个 32 KiB 中间值各占一槽，导致 UB 初始需求高达 486 KiB。',
          irBefore: 'Tile[[16, 512], FP32, Mem.Vec]',
          irAfter: 'MemRef(mem_vec_15, -1, 32768), MemRef(mem_vec_28, -1, 32768), MemRef(mem_vec_29, -1, 32768)' },
        { pass: 35, kind: 'reused', symbol: 'mem_vec_15 / 18 / 27 (3×32 KiB)', fn: 'csa.fn.incore', irType: 'Tile[[16, 512], FP32]', space: 'Vec', layout: '53 → 12 槽复用', memref: 'mem_vec_15, mem_vec_18, mem_vec_27', ops: 'MemoryReuse', note: 'Stage 0 的加载、加权与累加三值合并至 mem_vec_15，Stage 1 保留独立 mem_vec_18。',
          irBefore: 'mem_vec_15 (32K) + mem_vec_28 (32K) + mem_vec_29 (32K)',
          irAfter: '统一复用 mem_vec_15 (32 KiB)；Stage 1 使用 mem_vec_18 (32 KiB)' },
        { pass: 36, kind: 'mutated', symbol: 'Vec @0B / @32832B / @65792B', fn: 'csa.fn.incore', irType: 'Tile[[16, 512], FP32]', space: 'Vec', layout: 'row_major', memref: 'mem_vec_15 @0B · mem_vec_18 @32832B', ops: 'AllocateMemoryAddr', note: '三大 32 KiB 主力槽定址于 [0..98560 B) 区间。',
          irBefore: 'addr = -1',
          irAfter: 'mem_vec_15 @ 0B (32K) | mem_vec_18 @ 32832B (32K) | mem_vec_27 @ 65792B (32K)' }
      ]
    },
    {
      id: 'csa.m_rot',
      cls: 'value',
      label: 'm_rope → m_rot → n_full_bf16',
      role: '尾部 64 维 RoPE 旋转与 BF16 拼接分片',
      span: 'csa_merge_pack_publish.py:34',
      hint: null,
      events: [
        { pass: 0, kind: 'created', symbol: 'm_rope → m_rot → n_full_bf16', fn: 'csa.fn.incore', irType: 'Tensor[[16, 64] FP32 → [16, 512] BF16]', space: 'DDR', layout: 'ND', memref: '—', ops: 'slice → gather → col_expand_mul → cast → concat', note: '切出末尾 64 列执行旋转位置编码，再与前 448 列拼接为完整 512 维 BF16 输出。',
          irBefore: '# (前端入口定义)',
          irAfter: '38: m_rot = pl.tensor.add(pl.tensor.col_expand_mul(m_rope, m_cos_il), pl.tensor.col_expand_mul(m_swapped, m_sin_signed))' },
        { pass: 11, kind: 'mutated', symbol: 'm_rope__tile → n_full_bf16__tile', fn: 'csa.fn.incore', irType: 'Tile[[16, 64] FP32 → [16, 512] BF16]', space: 'Vec', layout: 'row_major', memref: '—', ops: 'tile.slice → tile.gather → tile.col_expand_mul', note: '降级为片上 Vec Tile 链。',
          irBefore: 'pl.tensor.col_expand_mul(m_rope, m_cos_il)',
          irAfter: 'pl.tile.col_expand_mul(m_rope__tile, m_cos_il__tile)' },
        { pass: 18, kind: 'mutated', symbol: 'm_rope_extract__tile', fn: 'csa.fn.incore', irType: 'Tile[[16, 64], FP32]', space: 'Vec', layout: '显式 tile.extract 物化', memref: '—', ops: 'CanonicalizeTileSlice', note: '因 col_expand_mul 不接受惰性 subview，编译器自动将 Vec slice 改写为独立缓冲区的 tile.extract，防止原位破坏 n_full！',
          irBefore: 'm_rope__tile = pl.tile.slice(n_full__tile, [16, 64], [0, 448])',
          irAfter: 'm_rope__tile = pl.tile.extract(n_full__tile, [0, 448], [16, 64])  # 避免 #1640/#2010 原位覆盖' },
        { pass: 35, kind: 'reused', symbol: '复用 mem_vec_15 / mem_vec_18', fn: 'csa.fn.incore', irType: 'Tile[[16, 512], BF16]', space: 'Vec', layout: '跨阶段复用归并槽', memref: 'mem_vec_15 @0B · mem_vec_18 @32832B', ops: 'MemoryReuse', note: 'm_sb 归并循环结束后，RoPE 与拼接直接复用前序 32 KiB 缓冲，零新增峰值占用。',
          irBefore: '独立分配 mem_vec_40..51',
          irAfter: '复用 mem_vec_15 (@0B) 与 mem_vec_18 (@32832B)' }
      ]
    },
    {
      id: 'csa.attn_win',
      cls: 'value',
      label: 'attention_window & tput_stage',
      role: '跨卡 RDMA/HCCL 发布窗口与 64 KiB 暂存区',
      span: 'csa_merge_pack_publish.py:49',
      hint: null,
      events: [
        { pass: 0, kind: 'created', symbol: 'attention_grouped → attention_window', fn: 'csa.fn.incore', irType: 'DistributedTensor[[...], BF16]', space: 'DDR / Window', layout: 'unroll(2) × [8, 4096] BF16', memref: '—', ops: 'pld.tensor.put + pld.system.notify', note: '将组装好的 16 头注意力结果分两次写入远端目标卡通信窗口，随后发送 notify 信号。',
          irBefore: '# (前端入口定义)',
          irAfter: '49: pld.tensor.put(attention_window, group_base + destination_rank, attention_grouped, [target_row, 0], [source_row, 0], [8, 4096], ...)' },
        { pass: 2, kind: 'cloned', symbol: 'tput_stage & tput_stage_1', fn: 'csa.fn.orch', irType: '2 × [8, 4096] BF16 (各 64 KiB)', space: 'DDR → Vec staging', layout: 'UnrollLoops 展开为 2 条 put', memref: '—', ops: 'UnrollLoops (group_slot=0, 1)', note: 'pl.unroll(2) 静态展开为两次连续的 64 KiB 跨卡窗口写入。',
          irBefore: 'for group_slot in pl.unroll(2): pld.tensor.put(...)',
          irAfter: 'pld.tensor.put(..., group_slot=0)\npld.tensor.put(..., group_slot=1)' },
        { pass: 36, kind: 'reused', symbol: 'mem_vec_66 @99584B (64 KiB)', fn: 'csa.fn.incore', irType: 'Tile[[8, 4096], BF16]', space: 'Vec', layout: '两次 put 共享同一 64 KiB staging', memref: 'mem_vec_66 @99584B', ops: 'MemoryReuse + AllocateMemoryAddr', note: 'tput_stage 与 tput_stage_1 共享 UB 顶部 64 KiB 暂存槽 [99584 .. 165120 B)。',
          irBefore: '2 × 64 KiB = 128 KiB Vec staging',
          irAfter: '共享 mem_vec_66 @ 99584B (64 KiB)' },
        { pass: 45, kind: 'mutated', symbol: 'attention_window + __comm_ctx', fn: 'csa.fn.incore', irType: 'DistributedTensor + CommCtxType', space: 'Window + Ctx', layout: '显式注入通信句柄', memref: 'window_buffer', ops: 'MaterializeDistTensorCtx', note: '为跨卡窗口参数自动配对注入底层通信域上下文参数。',
          irBefore: 'def csa_merge_pack_publish(..., attention_window: pld.DistributedTensor[...])',
          irAfter: 'def csa_merge_pack_publish(..., attention_window: pld.DistributedTensor[...], attention_window__ctx: pl.CommCtx)' },
        { pass: 50, kind: 'mutated', symbol: 'put → GM Fence → notify', fn: 'csa.fn.incore', irType: 'Memory Visibility Barrier', space: 'GM / Window', layout: '新增 2 处 pl.system.fence', memref: 'mem_vec_66 @99584B', ops: 'InsertCommFence', note: '在每次 pld.tensor.put 后自动补齐 GM Fence，确保远端数据落地后再发出 notify 信号！',
          irBefore: 'pld.tensor.put(tput_stage)\npld.tensor.put(tput_stage_1)\npld.system.notify(...)',
          irAfter: 'pld.tensor.put(tput_stage)\npl.system.fence(scope="gm")\npld.tensor.put(tput_stage_1)\npl.system.fence(scope="gm")\npld.system.notify(...)' }
      ]
    },
    {
      id: 'csa.fn.incore',
      cls: 'func',
      label: 'csa_merge_pack_publish (InCore → AIV)',
      role: '48 核 SPMD 纯向量归并发布核函数',
      span: '09_after_OutlineIncoreScopes.py:7',
      hint: null,
      events: [
        { pass: 9, kind: 'created', symbol: 'csa_merge_pack_publish', fn: 'csa.fn.incore', irType: 'FunctionType.InCore', space: 'CHIP_DIE', layout: '48 SPMD workers', memref: '—', ops: 'OutlineIncoreScopes', note: '从 SPMD 块外提为独立设备核函数。',
          irBefore: 'with pl.spmd(48, name_hint="csa_merge_pack_publish_spmd"):',
          irAfter: '@pl.function(type=pl.FunctionType.InCore)\ndef csa_merge_pack_publish(...):' },
        { pass: 10, kind: 'cloned', symbol: '+ csa_merge_pack_publish_spmd', fn: 'csa.fn.incore', irType: 'InCore + Spmd Wrapper', space: 'CHIP → AIV×48', layout: 'deps=[qk_tid, attn_rope_tid]', memref: '—', ops: 'OutlineClusterScopes', note: '生成携带前序任务依赖链的 48 核 SPMD 启动包装函数。',
          irBefore: 'with pl.spmd(48, deps=[qk_tid, attn_rope_tid]):',
          irAfter: '@pl.function(type=pl.FunctionType.Spmd)\ndef csa_merge_pack_publish_spmd(...):' },
        { pass: 23, kind: 'mutated', symbol: 'csa_merge_pack_publish (AIV)', fn: 'csa.fn.incore', irType: 'FunctionType.AIV', space: 'AIV (单核形态×48)', layout: '无 Cube 操作，不拆 Group', memref: '—', ops: 'ExpandMixedKernel', note: '因不含矩阵乘算子，ExpandMixedKernel 直接将其原地转化为单 AIV 核函数。',
          irBefore: '@pl.function(type=pl.FunctionType.InCore)',
          irAfter: '@pl.function(type=pl.FunctionType.AIV, level=pl.Level.AIV)' }
      ]
    },
    {
      id: 'csa.buf.vec',
      cls: 'buffer',
      label: 'CSA Vec / UB Buffer Pool',
      role: 'AIV 统一缓冲池 (53 → 12 槽 · 162.5 / 192 KiB)',
      span: 'csa_merge_pack_publish · pl.Mem.Vec',
      hint: '84.6% UB 占用：3×32 KiB 归并槽 + 1×64 KiB 跨卡暂存槽构成主体',
      events: [
        { pass: 33, kind: 'created', symbol: '53 个 Vec MemRef (@ -1)', fn: 'csa.fn.incore', irType: '累计 486.2 KiB (超限 2.5×)', space: 'Vec', layout: '未复用初始分配', memref: 'mem_vec_15 .. mem_vec_67', ops: 'InitMemRef', note: '为 16 头展开组装、双阶段归并与两次跨卡 put 创建 53 个独立 Vec MemRef。',
          irBefore: '# 无 MemRef',
          irAfter: '53 × pl.tile.alloc(pl.Mem.Vec, ...)  # 486.2 KiB' },
        { pass: 35, kind: 'reused', symbol: '12 个 Vec MemRef (162.5 KiB)', fn: 'csa.fn.incore', irType: '53 → 12 缓冲合并 (压缩 77.4%)', space: 'Vec', layout: '162.5 KiB / 192 KiB (84.6%)', memref: 'mem_vec_15, 17, 18, 19, 20, 23, 27, 52, 53, 66..', ops: 'MemoryReuse', note: '53 个缓冲收敛为 12 个，刚好装入 192 KiB 物理 UB 预算。',
          irBefore: '53 个 Vec 分配 (486.2 KiB)',
          irAfter: '12 个 Vec 分配 (162.5 KiB)' },
        { pass: 36, kind: 'mutated', symbol: 'Vec [0 .. 166400 B)', fn: 'csa.fn.incore', irType: '162.5 KiB / 192 KiB (84.6%)', space: 'Vec', layout: '物理偏移固化', memref: '0B..98560B (归并) + 99584B..165120B (put)', ops: 'AllocateMemoryAddr', note: '前段 96 KiB 承载在线归并与 RoPE，后段 64 KiB 承载跨卡窗口发送暂存。',
          irBefore: 'addr = -1',
          irAfter: '0..32768 (vec_15) | 32832..65600 (vec_18) | 65792..98560 (vec_27) | 99584..165120 (vec_66)' }
      ]
    }
  ];

  const CSA_MEM_SPACES = [
    {
      id: 'Vec',
      name: 'Vec (UB)',
      core: 'AIV × 48',
      budgetBytes: 196608,
      rawCount: 53,
      rawBytes: 497920,
      reusedCount: 12,
      peakBytes: 166400,
      linkedObjectId: 'csa.buf.vec',
      blocks: [
        { id: 'mem_vec_15', offset: 0, size: 32768, label: 'mem_vec_15 (32K · 复用×9)', owners: ['m_cur_oi (0:0)', 'weighted_oi', 'm_oi_next', 'n_full_bf16'], valId: 'csa.m_oi' },
        { id: 'mem_vec_18', offset: 32832, size: 32768, label: 'mem_vec_18 (32K · Stage 1)', owners: ['m_cur_oi_1 (0:1)', 'm_rope_extract', 'm_rot'], valId: 'csa.m_rot' },
        { id: 'mem_vec_27', offset: 65792, size: 32768, label: 'mem_vec_27 (32K · 累加态)', owners: ['m_oi (iter_arg)', 'n_full [16,512]'], valId: 'csa.m_oi' },
        { id: 'mem_vec_52..53', offset: 98560, size: 1024, label: 'mem_vec_52/53 (RoPE 表)', owners: ['m_cos_il', 'm_sin_signed', 'm_mi / m_li'], valId: 'csa.m_rot' },
        { id: 'mem_vec_66', offset: 99584, size: 65536, label: 'mem_vec_66 (64K · Put Staging)', owners: ['tput_stage [8,4096]', 'tput_stage_1 [8,4096]'], valId: 'csa.attn_win' }
      ]
    }
  ];

  const CSA_DIAGNOSTICS = [
    { code: 'PH-MR-001', severity: 'warning', pass: 35, objId: 'csa.m_oi', loc: '35_after_MemoryReuse.py:118', msg: 'PipelineCapacityShed: pl.pipeline(stage=2) 局部缓冲受 192 KiB UB 上限约束，部分辅助分片合并回单槽（深度满足 1/2）。' },
    { code: 'COMM-FENCE', severity: 'info', pass: 50, objId: 'csa.attn_win', loc: '50_after_InsertCommFence.py:412', msg: 'InsertCommFence: 已在 2 处 pld.tensor.put 后自动补齐 GM 可见性栅栏，防止 notify 乱序先达。' }
  ];

  const PAGED_ATTENTION_TOPOLOGY = {
    nodes: [
      { id: 'fn.orch', objId: 'fn.orch', title: 'paged_attention_pypto_dynamic', kind: 'Orchestration', level: 'CHIP · Host/L2', minPass: 0, maxPass: 99, x: 70, y: 120, w: 250, h: 72, meta: '15 params · 3 DDR transfer workspaces' },
      { id: 'fn.inline', objId: 'fn.swpipe_inline', title: 'paged_attention_pypto_swpipe', kind: 'Inline', level: 'Source Utility', minPass: 0, maxPass: 0, x: 400, y: 40, w: 245, h: 66, meta: 'P01 内联消除 (_inline0..88)' },
      { id: 'fn.spmd', objId: 'fn.orch', title: 'attn_swpipe_spmd', kind: 'Spmd', level: '24 Cores · sync_start', minPass: 11, maxPass: 99, x: 390, y: 120, w: 210, h: 72, meta: 'deps=[q/k/v_proj, rms, ...]' },
      { id: 'fn.incore', objId: 'fn.incore', title: 'attn_swpipe', kindFn: (p) => (p >= 25 ? 'Group' : 'InCore'), levelFn: (p) => (p >= 25 ? 'CORE_GROUP Wrapper' : 'CHIP_DIE Mixed Kernel'), minPass: 10, maxPass: 99, x: 660, y: 120, w: 215, h: 72, metaFn: (p) => (p >= 25 ? '协同调度同簇 AIC + AIV' : '混合 Cube + Vector 算子') },
      { id: 'fn.aic', objId: 'fn.aic', title: 'attn_swpipe_aic', kind: 'AIC', level: 'Cube Core × 24', minPass: 25, maxPass: 99, x: 945, y: 44, w: 225, h: 76, metaFn: (p) => (p >= 38 ? '10 MemRefs · Mat 204K / Right 64K' : 'QK Matmul + PV Matmul_acc') },
      { id: 'fn.aiv', objId: 'fn.aic', title: 'attn_swpipe_aiv', kind: 'AIV', level: 'Vector SubCore × 48', minPass: 25, maxPass: 99, x: 945, y: 196, w: 225, h: 76, metaFn: (p) => (p >= 38 ? '26 MemRefs · UB 94.1K / 192K' : 'RoPE + Online Softmax + Cast') },
      { id: 'ws.ddr', objId: 'val.transfer_ws', title: 'score / prob / pv_transfer', kind: 'DDR Workspace', level: '3.94 MiB + FFTS flag 0/1/2', minPass: 0, maxPass: 99, x: 660, y: 256, w: 235, h: 64, meta: 'mem_ddr_15 · mem_ddr_16 · mem_ddr_17' }
    ],
    edges: [
      { from: 'fn.orch', to: 'fn.inline', minPass: 0, maxPass: 0, label: 'Direct Call (P00)' },
      { from: 'fn.orch', to: 'fn.incore', minPass: 10, maxPass: 10, label: 'with pl.spmd(24)' },
      { from: 'fn.orch', to: 'fn.spmd', minPass: 11, maxPass: 99, label: '23 args (In/InOut/Out)' },
      { from: 'fn.spmd', to: 'fn.incore', minPass: 11, maxPass: 99, label: '24 blocks launch' },
      { from: 'fn.incore', to: 'fn.aic', minPass: 25, maxPass: 99, label: 'Cube launch' },
      { from: 'fn.incore', to: 'fn.aiv', minPass: 25, maxPass: 99, label: 'dual_aiv × 2' },
      { from: 'fn.orch', to: 'ws.ddr', minPass: 0, maxPass: 99, label: 'tensor.create', dashed: true },
      { from: 'fn.aic', to: 'ws.ddr', minPass: 25, maxPass: 99, label: 'FFTS 0/2 write · 1 read', dashed: true },
      { from: 'ws.ddr', to: 'fn.aiv', minPass: 25, maxPass: 99, label: 'FFTS 0/2 read · 1 write', dashed: true }
    ]
  };

  const CSA_TOPOLOGY = {
    nodes: [
      { id: 'csa.orch', objId: 'csa.fn.incore', title: 'decode_csa_orchestrator', kind: 'Orchestration', level: 'CHIP · Host/L2', minPass: 0, maxPass: 99, x: 80, y: 120, w: 235, h: 72, meta: '管理稀疏索引与跨卡通信窗口' },
      { id: 'csa.spmd', objId: 'csa.fn.incore', title: 'csa_merge_pack_publish_spmd', kind: 'Spmd', level: '48 Workers · deps×2', minPass: 10, maxPass: 99, x: 390, y: 120, w: 245, h: 72, meta: 'deps=[qk_tid, attn_rope_tid]' },
      { id: 'csa.incore', objId: 'csa.fn.incore', title: 'csa_merge_pack_publish', kindFn: (p) => (p >= 23 ? 'AIV' : 'InCore'), levelFn: (p) => (p >= 23 ? 'Vector Core × 48 (纯向量)' : 'CHIP_DIE InCore'), minPass: 9, maxPass: 99, x: 720, y: 120, w: 245, h: 76, metaFn: (p) => (p >= 35 ? '12 Vec MemRefs · UB 162.5K / 192K' : '归并 + RoPE + Window Put') },
      { id: 'csa.win', objId: 'csa.attn_win', title: 'attention_window + signal', kind: 'HCCL Window', level: 'Cross-Rank RDMA + GM Fence', minPass: 0, maxPass: 99, x: 720, y: 248, w: 245, h: 64, metaFn: (p) => (p >= 50 ? 'put × 2 → GM Fence × 2 → notify' : 'put × 2 → notify (待插 Fence)') }
    ],
    edges: [
      { from: 'csa.orch', to: 'csa.incore', minPass: 9, maxPass: 9, label: 'with pl.spmd(48)' },
      { from: 'csa.orch', to: 'csa.spmd', minPass: 10, maxPass: 99, label: 'launch 48 workers' },
      { from: 'csa.spmd', to: 'csa.incore', minPass: 10, maxPass: 99, label: 'AIV dispatch' },
      { from: 'csa.incore', to: 'csa.win', minPass: 9, maxPass: 99, label: 'pld.tensor.put + notify', dashed: true }
    ]
  };

  // ==================== CSA QK_PV (AIC + AIV MIXED KERNEL) ====================
  const QK_PV_OBJECTS = [
    {
      id: 'qp.q_tile', cls: 'value', name: 'q_proj_out → qk_q', sub: 'DDR → L1 / L0A', kind: 'Tile (Mat / Left)',
      role: '稀疏注意力 Query：DDR q_proj_out 切分为 L1/L0A qk_q [32, 512] BF16',
      hint: 'L1 常驻 32K (mem_mat_25)，经 L0A 双缓冲 left_27/29 喂入 QK Matmul',
      events: [
        { pass: 0, kind: 'created', symbol: 'q_proj_out', fn: 'qk_pv', irType: 'Tensor[32, 512] BF16', summary: '从全局 Q 张量 q_proj_out 切出稀疏查询块', irBefore: '', irAfter: 'q_tile: pl.Tensor[[32, 512], pl.BF16]' },
        { pass: 23, kind: 'mutated', symbol: 'qk_q_tile', fn: 'qk_pv_aic', irType: 'Tile[32, 512] BF16 (Mat)', summary: '拆入 qk_pv_aic，推导 Mat 空间', irBefore: 'Tensor[[32, 512], BF16]', irAfter: 'qk_q_tile: pl.Tile[[32, 512], BF16, pl.Mem.Mat]' },
        { pass: 33, kind: 'mutated', symbol: 'mem_mat_25 + 8×Left', fn: 'qk_pv_aic', irType: '32K Mat + 40K Left', summary: 'InitMemRef 为 Mat 与 8 个 Left 分片分配独立 MemRef', irBefore: 'pl.tile.alloc (unbound)', irAfter: 'mem_mat_25 (32K) + mem_left_27.. (8×Left, 40K)' },
        { pass: 35, kind: 'reused', symbol: 'mem_mat_25 + left_27/29', fn: 'qk_pv_aic', irType: '32K Mat + 2×8K Left', summary: 'Left 8→2 乒乓收敛至 left_27/29', irBefore: '8×Left (40K)', irAfter: 'mem_left_27 @0K (8K) | mem_left_29 @8K (8K)' },
        { pass: 36, kind: 'mutated', symbol: 'Mat @160K · L0A @0..16K', fn: 'qk_pv_aic', irType: 'Phys Offset Locked', summary: '物理偏移定址完成', irBefore: 'MemRef(mem_mat_25, -1, 32768)', irAfter: 'MemRef(mem_mat_25, 163840, 32768)' }
      ]
    },
    {
      id: 'qp.kv_tile', cls: 'value', name: 'ori/cmp_kv → qk_kv', sub: 'DDR → L1 / L0B', kind: 'Tile (Mat / Right)',
      role: '稀疏 KV：DDR ori/cmp_kv 经 gather 搬入 L1/L0B qk_kv [128, 512] BF16',
      hint: 'L1 128K (mem_mat_14) + L0B 8→2 满载乒乓 (256K 超限 4× → 64K)',
      events: [
        { pass: 0, kind: 'created', symbol: 'ori_kv_flat / cmp_kv_flat', fn: 'qk_pv', irType: 'Tensor[N, 512] BF16', summary: '由 cmp_sparse_indices 与 window_swa_indices 索引的稀疏 KV', irBefore: '', irAfter: 'ori_kv_flat / cmp_kv_flat: pl.Tensor[[*, 512], pl.BF16]' },
        { pass: 23, kind: 'mutated', symbol: 'qk_kv', fn: 'qk_pv_aic', irType: 'Tile[128, 512] BF16 (Mat)', summary: '切分为 [128, 512] 块并推导 L0B 搬运', irBefore: 'Tensor', irAfter: 'qk_kv: pl.Tile[[128, 512], BF16, pl.Mem.Mat]' },
        { pass: 33, kind: 'mutated', symbol: 'mem_mat_14 + 8×Right', fn: 'qk_pv_aic', irType: '128K Mat + 256K Right (超限!)', summary: '8 个 Right 分配合计 256K，超出 L0B 64K 4 倍', irBefore: 'pl.tile.alloc', irAfter: '8 × mem_right_* (256 KiB / 64 KiB OVERFLOW)' },
        { pass: 35, kind: 'reused', symbol: 'right_28 (Ping) / right_30 (Pong)', fn: 'qk_pv_aic', irType: '2×32K Right (100%)', summary: 'MemoryReuse 收敛 8→2 满载乒乓，消除 4× 溢出', irBefore: '8×Right (256K)', irAfter: 'mem_right_28 @0K (32K) | mem_right_30 @32K (32K)' }
      ]
    },
    {
      id: 'qp.qk_raw', cls: 'value', name: 'qk_raw → blk_oi/mi', sub: 'L0C 累加 → DDR 写回', kind: 'Tile (Acc · L0C)',
      role: 'QK 与 PV 共享矩阵乘累加器 [32, 128] FP32，归一化后写回 DDR blk_oi/mi',
      hint: 'P33 4×Acc 160K (超限 1.25×) → P35 4→1 收敛至 mem_acc_39 (64K)',
      events: [
        { pass: 23, kind: 'created', symbol: 'qk_raw / pv_acc', fn: 'qk_pv_aic', irType: 'Tile[32, 128] FP32 (Acc)', summary: 'Cube matmul 输出累加器', irBefore: '', irAfter: 'qk_raw: pl.Tile[[32, 128], FP32, pl.Mem.Acc]' },
        { pass: 33, kind: 'mutated', symbol: '4 × mem_acc_*', fn: 'qk_pv_aic', irType: '160 KiB (超限 1.25×)', summary: '4 个独立 L0C 槽超出 128 KiB 硬件上限', irBefore: '', irAfter: '4 × Acc = 160 KiB / 128 KiB' },
        { pass: 35, kind: 'reused', symbol: 'mem_acc_39 (4→1)', fn: 'qk_pv_aic', irType: '64 KiB (50%)', summary: 'QK 与 PV 时间错峰，4→1 全共享 mem_acc_39', irBefore: '4×Acc (160K)', irAfter: 'mem_acc_39 @0K (64 KiB)' }
      ]
    },
    {
      id: 'qp.qk_scaled', cls: 'value', name: 'sparse_bias / qk_scaled', sub: 'DDR 偏置 · UB Softmax', kind: 'Tile (Vec · UB)',
      role: 'DDR sparse_bias 偏置与 AIV UB 在线 Softmax 缩放/概率链 [32, 128] FP32',
      hint: 'AIV 18→1 收敛至 mem_vec_27 (16K @48.8K)，tmp_tile 6→1 收敛至 mem_vec_17 (16K @32.5K)',
      events: [
        { pass: 23, kind: 'created', symbol: 'qk_scaled / tmp_tile', fn: 'qk_pv_aiv', irType: 'Tile[32, 128] FP32 (Vec)', summary: '拆入 qk_pv_aiv 向量核执行 Softmax 链', irBefore: '', irAfter: 'qk_scaled: pl.Tile[[32, 128], FP32, pl.Mem.Vec]' },
        { pass: 33, kind: 'mutated', symbol: '30 × mem_vec_*', fn: 'qk_pv_aiv', irType: '274 KiB (超限 1.43×)', summary: 'InitMemRef 分配 30 个 Vec 槽，超出 UB 192K', irBefore: '', irAfter: '30 × Vec = 274 KiB / 192 KiB OVERFLOW' },
        { pass: 35, kind: 'reused', symbol: 'vec_27 / vec_17 / vec_14..22', fn: 'qk_pv_aiv', irType: '5 × Vec (48.8 KiB · 25%)', summary: '30→5 剧烈收敛，UB 降至 48.8 KiB', irBefore: '30×Vec (274K)', irAfter: 'vec_17 @32.5K (16K) | vec_27 @48.8K (16K) | bias/mi/li' }
      ]
    },
    {
      id: 'qp.fn.aic', cls: 'func', name: 'qk_pv_aic / qk_pv_aiv', sub: 'Cube + Vector 异构核', kind: 'AIC + AIV Pair',
      role: '稀疏注意力 QK·PV 混合核 (SPMD 调度)',
      hint: 'qk_pv_spmd 拆分为 Cube 核 qk_pv_aic 与 Vector 核 qk_pv_aiv',
      events: [
        { pass: 0, kind: 'created', symbol: 'qk_pv', fn: 'decode_csa', irType: 'InCore Mixed', summary: '融合稀疏 QK 矩阵乘、在线 Softmax 与 PV 累加', irBefore: '', irAfter: 'def qk_pv(...)' },
        { pass: 23, kind: 'split', symbol: 'qk_pv_aic + qk_pv_aiv', fn: 'qk_pv_spmd', irType: 'AIC + AIV', summary: '异构拆核：Cube 负责 QK/PV，Vector 负责 Softmax/Bias', irBefore: 'qk_pv', irAfter: 'qk_pv_aic + qk_pv_aiv' },
        { pass: 36, kind: 'mutated', symbol: '12 Phys MemRefs', fn: 'qk_pv_aic / aiv', irType: '7 AIC + 5 AIV', summary: '53 → 12 MemRef 全部完成物理地址绑定', irBefore: '53 MemRefs', irAfter: 'Mat 160K · L0B 64K · L0A 16K · L0C 64K · UB 48.8K' }
      ]
    },
    {
      id: 'qp.buf.sram', cls: 'buffer', name: '片上 SRAM 总水位', sub: 'L1 · L0A · L0B · L0C · UB 汇总', kind: 'MemSpace Pool',
      role: 'L1 (31%) · L0B (100%) · L0A (25%) · L0C (50%) · UB (25%)',
      hint: 'P33 三处溢出 (L0B 400% / L0C 125% / UB 143%) → P35 全部消除',
      events: [
        { pass: 33, kind: 'mutated', symbol: '53 MemRefs (Over Budget)', fn: 'qk_pv_aic / aiv', irType: 'L0B 256K · L0C 160K · UB 274K', summary: '初始分配三处片上空间超限', irBefore: '', irAfter: 'L0B 400% | L0C 125% | UB 143%' },
        { pass: 35, kind: 'reused', symbol: '12 MemRefs (All Safe)', fn: 'qk_pv_aic / aiv', irType: 'L1 160K · L0B 64K · L0C 64K · UB 48.8K', summary: 'MemoryReuse 消除全部溢出', irBefore: '53 MemRefs', irAfter: '12 MemRefs (7 AIC + 5 AIV)' }
      ]
    }
  ];

  const QK_PV_MEM_SPACES = [
    {
      id: 'qp.ms.mat', name: 'Mat · L1', budgetBytes: 524288, peakBytes: 163840,
      slots: [
        { id: 'mem_mat_14', offset: 32768, size: 131072, label: 'mem_mat_14 · qk_kv (128K)', objId: 'qp.kv_tile' },
        { id: 'mem_mat_25', offset: 163840, size: 32768, label: 'mem_mat_25 · qk_q_tile (32K)', objId: 'qp.q_tile' }
      ]
    },
    {
      id: 'qp.ms.right', name: 'Right · L0B', budgetBytes: 65536, peakBytes: 65536,
      slots: [
        { id: 'mem_right_28', offset: 0, size: 32768, label: 'mem_right_28 · Ping (32K)', objId: 'qp.kv_tile' },
        { id: 'mem_right_30', offset: 32768, size: 32768, label: 'mem_right_30 · Pong (32K)', objId: 'qp.kv_tile' }
      ]
    },
    {
      id: 'qp.ms.left', name: 'Left · L0A', budgetBytes: 65536, peakBytes: 16384,
      slots: [
        { id: 'mem_left_27', offset: 0, size: 8192, label: 'mem_left_27 · Ping (8K)', objId: 'qp.q_tile' },
        { id: 'mem_left_29', offset: 8192, size: 8192, label: 'mem_left_29 · Pong (8K)', objId: 'qp.q_tile' }
      ]
    },
    {
      id: 'qp.ms.acc', name: 'Acc · L0C', budgetBytes: 131072, peakBytes: 65536,
      slots: [
        { id: 'mem_acc_39', offset: 0, size: 65536, label: 'mem_acc_39 · qk_raw/pv (64K · 4→1)', objId: 'qp.qk_raw' }
      ]
    },
    {
      id: 'qp.ms.vec', name: 'Vec · UB', budgetBytes: 196608, peakBytes: 49920,
      slots: [
        { id: 'mem_vec_14', offset: 32768, size: 512, label: 'mem_vec_14 · qk_bias_row (512B)', objId: 'qp.qk_scaled' },
        { id: 'mem_vec_17', offset: 33280, size: 16384, label: 'mem_vec_17 · tmp_tile (16K · 6→1)', objId: 'qp.qk_scaled' },
        { id: 'mem_vec_18', offset: 49664, size: 256, label: 'mem_vec_18/22 · qk_mi/li (256B)', objId: 'qp.qk_scaled' },
        { id: 'mem_vec_27', offset: 49920, size: 16384, label: 'mem_vec_27 · qk_scaled (16K · 18→1)', objId: 'qp.qk_scaled' }
      ]
    }
  ];

  const QK_PV_DIAGNOSTICS = [
    { code: 'MEM-OVF-L0B', severity: 'warning', pass: 33, objId: 'qp.kv_tile', loc: '33_after_InitMemRef.py :: qk_pv_aic', msg: 'P33 初始分配 Right(L0B) 请求 256 KiB (400%)，经 P35 MemoryReuse 收敛 8→2 至 64 KiB 满载乒乓。' },
    { code: 'MEM-OVF-UB', severity: 'info', pass: 35, objId: 'qp.qk_scaled', loc: '35_after_MemoryReuse.py :: qk_pv_aiv', msg: 'AIV UB 30 个初始 MemRef (274 KiB) 收敛为 5 个 (48.8 KiB)，复用压缩率达 82.2%。' }
  ];

  const QK_PV_TOPOLOGY = {
    nodes: [
      { id: 'qp.orch', objId: 'qp.fn.aic', title: 'decode_csa', kind: 'Orchestration', level: 'CHIP · Host/L2', minPass: 0, maxPass: 99, x: 80, y: 120, w: 210, h: 72, meta: '调度稀疏注意力计算图' },
      { id: 'qp.spmd', objId: 'qp.fn.aic', title: 'qk_pv_spmd', kind: 'Spmd', level: 'SPMD Workers', minPass: 10, maxPass: 99, x: 350, y: 120, w: 210, h: 72, meta: '分发稀疏 QK/PV 块任务' },
      { id: 'qp.aic', objId: 'qp.fn.aic', title: 'qk_pv_aic', kind: 'AIC', level: 'Cube Core', minPass: 23, maxPass: 99, x: 640, y: 50, w: 235, h: 76, meta: '7 MemRefs · L1 160K / L0B 64K / L0C 64K' },
      { id: 'qp.aiv', objId: 'qp.qk_scaled', title: 'qk_pv_aiv', kind: 'AIV', level: 'Vector Core', minPass: 23, maxPass: 99, x: 640, y: 196, w: 235, h: 76, meta: '5 MemRefs · UB 48.8K / 192K (25%)' }
    ],
    edges: [
      { from: 'qp.orch', to: 'qp.spmd', minPass: 10, maxPass: 99, label: 'pl.spmd' },
      { from: 'qp.spmd', to: 'qp.aic', minPass: 23, maxPass: 99, label: 'Cube launch' },
      { from: 'qp.spmd', to: 'qp.aiv', minPass: 23, maxPass: 99, label: 'Vector launch' }
    ]
  };

  global.PASS_OBJECT_DATASETS = [
    {
      id: 'csa_qk_pv',
      kernelName: 'qk_pv',
      kernelBadge: 'AIC + AIV',
      kernelSub: 'DeepSeekV4 CSA · 53 → 12 MemRef',
      name: '_jit_l3_decode_csa :: qk_pv',
      shortName: 'qk_pv (DeepSeekV4)',
      target: 'Ascend 910B (a2a3 · AIC+AIV)',
      sourceDir: 'Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump',
      totalSnapshots: 52,
      defaultPassIdx: 36,
      passes: CSA_PASSES,
      objects: QK_PV_OBJECTS,
      memSpaces: QK_PV_MEM_SPACES,
      diagnostics: QK_PV_DIAGNOSTICS,
      topology: QK_PV_TOPOLOGY
    },
    {
      id: 'csa_merge_pack',
      kernelName: 'csa_merge_pack_publish',
      kernelBadge: 'AIV × 48',
      kernelSub: 'DeepSeekV4 CSA · 53 → 12 Vec · UB 84.6%',
      name: '_jit_l3_decode_csa :: csa_merge_pack_publish',
      shortName: 'csa_merge_pack_publish',
      target: 'Ascend 910B (a2a3 · Pure AIV)',
      sourceDir: 'Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617/passes_dump',
      totalSnapshots: 52,
      defaultPassIdx: 36,
      passes: CSA_PASSES,
      objects: CSA_OBJECTS,
      memSpaces: CSA_MEM_SPACES,
      diagnostics: CSA_DIAGNOSTICS,
      topology: CSA_TOPOLOGY
    },
    {
      id: 'paged_attention',
      kernelName: 'attn_swpipe',
      kernelBadge: 'AIC + AIV',
      kernelSub: 'PagedAttention · 179 → 36 MemRef',
      name: 'paged_attention_pypto_dynamic :: attn_swpipe',
      shortName: 'attn_swpipe (PagedAttention)',
      target: 'Ascend 910B (a2a3 · AIC+AIV)',
      sourceDir: 'Data/paged attention/passes_dump',
      totalSnapshots: 60,
      defaultPassIdx: 40,
      passes: PAGED_ATTENTION_PASSES,
      objects: PAGED_ATTENTION_OBJECTS,
      memSpaces: PAGED_ATTENTION_MEM_SPACES,
      diagnostics: PAGED_ATTENTION_DIAGNOSTICS,
      topology: PAGED_ATTENTION_TOPOLOGY
    }
  ];
})(window);
