# 全部 Tensor 舞台的连续矩阵与内部范围

2026-12-11。直接在原项目工作，未提交、未推送，未新增或运行测试套件。沿用上轮未提交的 QK 实现与截图，没有从 HEAD 重建或回退文件。开工时 Git 已有 `js/csa-tensor-stage.js`、`styles/csa-tensor-stage.css` 修改，以及 `continuous-qk-*` 报告与截图；本轮保留并扩展它们。

## 实现范围与语义

共享 `describe → operands → layout → steps` 仍是 Graph Structure、Instance 的计算流/存储层级，以及 Pipeline 核内 Op/Pipe 的共同入口。没有修改这些宿主文件、Graph 聚焦或 Structure/Instance 的视觉语言；保留现有 ide-frame、主题与组件。新增的分区边缘从同一份输出依赖映射推导，播放、正反向悬停、参与范围共用该映射。

每个操作数只有一个连续 SVG 矩阵和一个完整外框，内部保留细网格、依赖分区与参与覆盖层。Query 的 HB0/HB1、Partial 的各个 H_TILE 是源码里不同的输出切片，输入本体保持连续，不把单个矩阵拆散。覆盖层求真实范围并集，不用包围盒填补不参与的间隔；Pipeline PV 的 K=32 范围可只占一个 64 列逻辑格的一半。

显示逻辑格统一为 16×64（同台存在 512 列矩阵）或 16×16（其余视野）。向量不另设 1×N 或 N×1 的格尺度，实际 SVG 与边缘格按真实尺寸裁切。常规比例为 44×24 px；宿主宽度不足 1100px 时，同一舞台整体使用 33×18 px。qk_kv 三矩阵来源上下文统一使用该基准的 80%，让两个来源并排，所有输入和输出仍共用比例尺，文字标明实际数值。没有固定底部输出读数。

## 全部配置清单

共清点 14 个原有 fallback 配置、17 个 canonical Tensor 名称、12 个 OP 别名；canonical 两组对应 Structure 的全部 29 个节点。canonical 还扩展出 Row Max、Row Sum、Exponential、Cast 四种语义，总计 18 类基础配置，另明确区分 Pipeline 的无有效区域同步分支。

| 配置 / canonical / 操作入口 | 输入和输出的完整范围与分区表达 | 依据 |
|---|---|---|
| query；q_flat、qk_q_tile；Q Tile Slice | q_flat 64×512 内标出两个 32 行 HB；输出各 32×512。Pipeline 选中某 HB 的 Load Q 只输出该 HB。 | 源码 L281–284 |
| cache | 128×512 读取窗口；没有已知物理页表，不添加虚构硬件分区，沿用普通网格。 | L267–272；原有窗口模型 |
| gather；ori_kv_flat、cmp_kv_flat；Window/Compressed KV Read | 单 Read OP 保留自己的来源窗口；读取按槽位对齐显示，未将散列源位置冒充连续物理地址。普通网格表达传递，源读取范围仍随映射高亮。 | L228–276 |
| reuse；qk_kv | 两个来源窗口 ori_kv_flat、cmp_kv_flat → 同一个 128×512 qk_kv；按当前工作项逐槽选源，非活动可能来源保留且弱化。来源切换和回退边界直接画在输出内部。 | L225、L228–276 |
| qk；qk_raw；QK Matmul | A 32×512、B 128×512（b_trans=True）→ 32×128。输出依赖行带与完整归约范围；内部另有经编译产物确认的 K=128 边界。核内 K0–3 仅高亮对应 128 列。 | 源码 L285；Pass 25 L1872–1875 |
| scores；C2V | 32×128 → 32×128，普通传递网格，没有另造 tiling。 | 源码 L285；既有 Pipeline C2V 映射 |
| scale；qk_scores；Scale + Bias | 32×128 与 1×128 → 32×128；矩阵逐位置、Bias 同列广播对应。逐元素算术保留普通网格，不称作 tiling。 | L286–289 |
| softmax；Pipeline Softmax / Vec Scale/Softmax | 32×128 → exp 32×128、mi/li 32×1，按同行完整分数范围分区。Pipe 的复合 Scale/Softmax 同时保留 raw 与 bias 输入。 | L290–295；Pipeline 原有复合节点 |
| exp；V2C | 32×128 → 32×128，普通传递网格，没有新增硬件 tile。 | L295；既有 Pipeline V2C 映射 |
| pv；qk_oi；PV Matmul | A 32×128、B 128×512 → 32×512；A 行带、B 列带与输出对应。内部 K=32 分段，核内当前段只覆盖 A 对应列、B 对应行。 | L296；Pass 25 L1880–1883 |
| partial；sparse_blk_oi / mi / li；H_TILE Partial Store | oi 32×512、mi/li 32×1 的完整输入各按 16 行切片。复合操作有六个输出，各族 Tensor 仅展示本族两片。Pipeline Store O 仅 oi 两片；Store m,l + tpush 为四个标量列切片与真实 exp 传递。 | L297–304；Pipeline Op/Pipe 既有节点定义 |
| merge | oi 80×512、mi/li 80×1 在连续输入中标出 SB0–4 的 16 行边界；保留 sink 与三个 RoPE 输入；当前 16×512 输出末 64 列标出 RoPE 范围。七个输入以两行组织，不独立放大向量。 | L398–440 |
| bias；sparse_bias | 1×128 → 32×128，同列广播依赖分区；单行按真实高度显示。属于逻辑依赖分区，不称为硬件 tiling。 | L221–222、L287–289 |
| neutral；qk_oi_zero；Invalid Block Neutral | 0 与 −3e38 常量分别写入 oi/li 和 mi，普通网格。Graph 的无效分支覆盖 H0–63，qk_oi_zero 本体仅 16×512，Pipeline 每个 Neutral H 段仅 16 行。 | L305–313 |
| row-max；qk_mi；Row Max | 32×128 → 32×1，输入同行完整列范围与输出行带对应；向量宽度按真实维度。 | L290 |
| row-sum；qk_li；Row Sum | 32×128 → 32×1，同上，保留连续向量与行分区。 | L294 |
| exponential；qk_exp；Exponential | scores 32×128 与 mi 32×1 → 32×128，同行标量广播减法后 exp。普通逐元素网格与真实依赖高亮，不称为 tiling。 | L293 |
| cast；qk_exp_bf16；BF16 Cast | FP32 32×128 → BF16 32×128，普通网格与一一对应，没有新增 tiling。 | L295 |
| Pipeline AIV1 companion / 0 行 / skip | 有效区域为 0×0，无矩阵读写；不再误画成 Neutral 常量存储。数值页明确没有切片。 | Pass 25 的 zero-valid-row 分支；既有 compilerEvidence 与 Pipeline 节点 |

17 个 canonical 名称逐项：`q_flat`、`qk_q_tile`、`qk_kv`、`qk_raw`、`qk_scores`、`qk_mi`、`qk_exp`、`qk_li`、`qk_exp_bf16`、`qk_oi`、`sparse_blk_oi`、`sparse_blk_mi`、`sparse_blk_li`、`ori_kv_flat`、`cmp_kv_flat`、`sparse_bias`、`qk_oi_zero`。

12 个 OP 别名逐项：Q Tile Slice、Window KV Read、Compressed KV Read、QK Matmul、Scale + Bias、Row Max、Exponential、Row Sum、BF16 Cast、PV Matmul、H_TILE Partial Store、Invalid Block Neutral。

## qk_kv 双来源补充

选中 qk_kv Tensor 时永远保留两路可能来源；选择单 Read OP 时仍只显示该操作的来源。不再根据 sparseBlock>0 将 qk_kv 的来源简单替换成一个名字。

源码 L228：`qk_win_rows = min(max(WIN - qk_sb*128, 0), 128)`。本配置 WIN=128，所以 SB0 是滑窗区，SB1–4 是压缩区。L239–262 的滑窗有效范围和尾部由 valid_shape 控制；尾部、未映射页使用 ori 行 0 的有限值，再由 sparse_bias 屏蔽。L264–276 的压缩区逐槽读取：有效压缩索引读 cmp，无效或越界槽位读 ori 行 0。两路是按槽位选择，不拼接也不相加。

Structure 的 SB0/SB1 对照通过模板宿主已有的预设处理器切换工作项（该控件在 Structure 工具栏隐藏），不把 Instance 的局部预设误当成 Structure 已同步的工作项。

来源窗口是目标槽位对齐的读取视图，不代表整个缓存的实际分配形状，也不声称物理页连续。普通工作项的索引范围复用 `PtoCsaQkWork.syntheticTopk` 与已有 position/scenario 元数据；混合证据使用该模型 position=7、SB1 的两个有效压缩槽位和 126 个 ori 行 0 回退。它是已有工作项模型的逻辑证据，不是新采集的设备地址。若只有有效数量而没有逐槽索引且不足 128，保留两路可能来源并显示“槽位待载入”，不猜测哪些槽位参与。物理页表、实际窗口索引及设备压缩索引未导入，未声称验证了真实设备物理地址或所有可能页断点。

## 实际浏览器检查

使用独立本机 Chrome headless 与 Playwright 作页面走查、尺寸记录与截图；未操作用户现有标签页，未调用测试文件或测试套件。最终记录 [continuous-all-walkthrough.json](../screenshots/tensor/continuous-all-walkthrough.json) 共 **456 个状态、1,385 个矩阵**：每个矩阵恰有一个完整外框，全部矩阵位于所检查视口的舞台可见范围，同台逻辑格尺寸无不一致，脚本错误 0。

- Structure：全部 29 节点 × 1440×900、1280×800、1024×768，共 87 状态。
- Instance：SB0 Valid、SB1 Valid、Invalid 三种配置，计算流与存储层级，全部节点，共 214 状态，1280×800。
- Pipeline：Valid 的全部 29 个 Op、23 个 Pipe 节点 × 1280×800、1024×768，共 104 状态；Invalid 两种视图全部 6 个节点，各一遍，共 12 状态。
- fallback 14 配置 × 1280 与 1024 两档，共 28 状态，通过同一 mount/open 入口检查。
- Merge 三档、qk_kv 两路来源的 Structure/Instance/两种布局/混合回退与小视口，另 11 状态。

[交互记录](../screenshots/tensor/continuous-all-interaction.json)：自动播放 0→1.60%；暂停后 2.41% 保持不变；100% 显示“重播”，重播后进度 0.79%。QK 输出末格高亮 40 个输入格与自身；反向输入悬停定位两个输出格。离开格后恢复当前播放范围。源码行可见；Runtime Data Dump 64 格；Static 0 格且保留静态边界说明；形变页固定底部输出读数为 0。

目视查看的代表图：

- [QK 完整矩阵](../screenshots/tensor/continuous-all-qk-1440.png)、[PV 完整矩阵](../screenshots/tensor/continuous-all-pv-1280.png)
- [Pipeline PV K1：半格范围](../screenshots/tensor/continuous-all-pipeline-pv-k1-1280.png)、[Pipeline QK K2](../screenshots/tensor/continuous-all-pipeline-qk-k2-1280.png)
- [Query 切片，小视口](../screenshots/tensor/continuous-all-slice-1024.png)、[Partial 六输出](../screenshots/tensor/continuous-all-partial-1280.png)、[m/l 分段与 Exp 传递](../screenshots/tensor/continuous-all-pipeline-store-ml-1280.png)
- [行归约，小视口](../screenshots/tensor/continuous-all-reduce-1024.png)、[Bias 广播，小视口](../screenshots/tensor/continuous-all-broadcast-1024.png)、[Merge 七输入，小视口](../screenshots/tensor/continuous-all-merge-1024.png)
- [qk_kv Structure SB0](../screenshots/tensor/continuous-all-kv-structure-sb0-1280.png)、[Structure SB1](../screenshots/tensor/continuous-all-kv-structure-sb1-1280.png)
- [qk_kv Instance SB0](../screenshots/tensor/continuous-all-kv-instance-valid-window-flow-1280.png)、[Instance SB1 存储布局](../screenshots/tensor/continuous-all-kv-instance-valid-cmp-tiers-1280.png)
- [单 Window Read](../screenshots/tensor/continuous-all-kv-window-op-1280.png)、[单 Compressed Read](../screenshots/tensor/continuous-all-kv-compressed-op-1280.png)、[混合回退](../screenshots/tensor/continuous-all-kv-mixed-fallback-1280.png)、[混合回退小视口](../screenshots/tensor/continuous-all-kv-mixed-fallback-1024.png)
- [Instance 存储布局 PV](../screenshots/tensor/continuous-all-instance-tiers-1280.png)、[双向悬停](../screenshots/tensor/continuous-all-hover-qk-1280.png)

JavaScript 语法检查与 `git diff --check` 通过。项目为静态页面，无 package.json，因此通过本地 HTTP 服务实际启动检查，未运行构建命令。未验证小于 1024 的移动端、设备执行时间/数值精度、外部真实物理地址、所有 SB/Position 的排列组合；无实际 Merge 图节点，因此 Merge 通过现有共享 mount/open 入口走查。小视口的原有全局导航会出现拥挤，本轮未改动任务范围外的导航文件。

## 交付文件

仅扩展两个已有实现文件；新增本报告与 `screenshots/tensor/continuous-all-*` 证据。既有 QK 报告和 `continuous-qk-*` 截图全部保留，无提交、推送或目录外改动。
