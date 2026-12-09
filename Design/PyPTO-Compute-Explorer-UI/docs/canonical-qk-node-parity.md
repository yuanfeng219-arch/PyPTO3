# qk_pv Structure / Instance 节点统一验收

2026-12-09，本机 `http://127.0.0.1:4173/Design/PyPTO-Compute-Explorer-UI/csa.html`。

两个视图共用从随页面保存的 `decode_sparse_attn_csa.py` L221–314 整理的节点与依赖定义。Structure 展示两种 KV 读取与 Invalid 分支的模板，Instance 按所选分支实例化同一模板；有效分支完整展开 HB0 / HB1，并把每批的两个 H_TILE 输出分开显示。OP 共用胶囊外形，Tensor 共用矩形数据块与形状、精度、存储位置副标题。

| 节点组 | Structure | Instance 计算流 | Instance 存储层级 |
| --- | --- | --- | --- |
| OP | Q Tile Slice、QK Matmul、Scale + Bias、Row Max、Exponential、Row Sum、BF16 Cast、PV Matmul、H_TILE Partial Store | 同名、同角色；HB0 / HB1 各一组 | 同名、同角色；按存储层定位 |
| 中间 Tensor | qk_q_tile、qk_kv、qk_raw、qk_scores、qk_mi、qk_exp、qk_li、qk_exp_bf16、qk_oi | 完全一致；qk_kv 仅一份、被 QK / PV 共复用四次 | 完全一致；raw / oi 在 L0C，其余 softmax Tensor 在 UB |
| 输入与准备 | q_flat、ori_kv_flat / cmp_kv_flat、sparse_bias；Window KV Read / Compressed KV Read | 按 SB0 / SB1 保留相应读取路径 | 输入在 GM (In)，读取与共享 KV 在 L1 |
| 输出 | sparse_blk_oi、sparse_blk_mi、sparse_blk_li | H0–15、H16–31、H32–47、H48–63 分段 | GM (Out)，保留全部分段 |
| Invalid | Invalid Block Neutral → qk_oi_zero → sparse_blk_oi；中性 mi / li 直接写出 | 完全一致，不执行有效分支 | 完全一致，qk_oi_zero 在 UB |

有效分支按符号去重后是 **25 个节点、28 条连接**，Invalid 是 **5 个节点、4 条连接**。完整 Structure 模板共有 29 个符号；有效 Instance 共 51 个可点击节点（共享 5 个 + 每 HB 23 个，含两个 H_TILE 的输出）。比较的是模板在当前分支的投影，不把模板的另一个条件分支误算为实例缺失。测试同时检查精确的 OP / Tensor 角色、精确连接集合、无跨 HB 连接、HB1 0.51 重复透明度及节点矩形不相交。

Tensor Stage 覆盖所有规范节点，显式匹配规范名称，避免 `qk_*` 或 `Exp` 的模糊名称匹配把归约、指数、类型转换归为同一变换。Row Max / Row Sum 是 2×8 → 2×1，输入格对应同一行的一个输出格，输出格反向对应八个输入格；BF16 Cast 是 FP32 → BF16 的 2×8 → 2×8；Q Slice 是 4×8 → 2×8；H_TILE 输出是 2×8 → 1×8。保留广播、切片、块坐标、逐格悬停、播放、源码与 Runtime Data Dump。

验证已运行：

- 四个业务 JS 文件与三个测试文件全部通过 `node --check`，`git diff --check` 通过。
- `tests/graph-scale.test.cjs`：独立页面和 `?embed=1`，各覆盖 1440×900、1280×800；每组覆盖三分支 × 两布局，共 24 次节点、角色、连线精确对齐和无重叠检查；也检查模板的 Row Max、Static 下禁用数值以及返回 Runtime。
- `tests/tensor-stage.test.cjs`：上述四组窗口组合全部通过；规范 OP 与 Tensor 点击、比例网格、双向归约对应、精度转换、真实大小切片、循环透明度、运行数值载入与 InCore Tensor 交互通过。
- `tests/pipeline-incore.test.cjs`：上述四组窗口组合全部通过；Static / Runtime 的起点、均值线、泳道纵向位置和关键路径区域高度差均为 **0px**；InCore 进入与返回、Assignment ↔ Pipeline 双向形变、返回后的规范节点通过。
- 三组验证均为零 console error、零未捕获页面错误；四张要求的截图已逐张视觉检查。

截图（均相对于本目录的父目录）：

- `screenshots/graph-restoration/parity-structure-1440.png`
- `screenshots/graph-restoration/parity-instance-flow-1440.png`
- `screenshots/graph-restoration/parity-instance-memory-1440.png`
- `screenshots/graph-restoration/parity-rowmax-2x8-to-2x1-1440.png`

机器可读证据：`screenshots/graph-restoration/graph-verification.json`、`screenshots/tensor/verification.json`、`screenshots/incore-restoration/verification.json`；对应本轮日志为 `screenshots/parity-graph.log`、`screenshots/parity-tensor.log`、`screenshots/parity-pipeline.log`。

本轮修改限于 Compute Explorer UI：`js/csa-semantic-graph.js`、`js/csa-instance-graph.js`、`js/csa-tensor-stage.js`、`js/csa-explorer.js`、`styles/csa-tensor-stage.css`、三个指定测试和本报告 / 验证产物。保留现有 ide-frame 外框及既有图控件，不修改共享设计系统、HTML Deck、Full Story、其他原型或原始源码；未提交或推送。
