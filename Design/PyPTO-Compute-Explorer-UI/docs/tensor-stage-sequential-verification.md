# Tensor 舞台逐格映射交付

2026-12-09。本轮仅调整共享舞台 `js/csa-tensor-stage.js`、`styles/csa-tensor-stage.css`，并增加本报告与 `screenshots/tensor/sequential-*` 走查材料；没有改动 Full Story、Deck、旧 baseline、宿主页和现有测试，没有提交或推送。

## 行为与显示

打开 Tensor/OP 时从 0 自动播放；每个目的格按依赖顺序逐条绘制二次曲线，当前依赖的曲线由起点逐渐延长到终点，再进入下一条依赖和下一个目的格。普通复制/切片是一条依赖，广播、归约和矩阵乘法由各自真实依赖决定。没有飞行方块，没有矩阵整体变形。已经完成的输出格保留填色，当前目的格及供给格显示活动状态。

暂停保持当前进度，播放继续；完整一轮在 100% 停止并显示“重播”，重播从 0 开始。拖动进度停止自动播放并重建该时刻的曲线；切换对象、关闭舞台、离开结构页签会取消旧帧。减少动态效果偏好直接显示完成态。切换源码抽屉保留进度。双向悬停/键盘聚焦仍能查看完整依赖。

输入和输出按显式列表同时绘制。多输入上下排列；Partial Store 六个输出采用两列三行。多对象增加舞台高度，窄高窗口另作调整，矩阵没有独立拉伸。延续原有内嵌舞台与宿主框架、按钮/进度条和色彩，不创建新的外框或浮动播放条；读取了 impeccable、PTO 设计系统及 ide-frame/floating-playback-control contract，本次没有重建或迁移页面 shell。

## 源码映射与操作基数

依据本地 `js/decode-sparse-attn-csa-source.js` 中 `decode_sparse_attn_csa.py` 源码快照，行号指解码后的 Python 源码；配置使用 HEAD_DIM=512、H=64、QK_M_TILE=32、H_TILE=16、ATTN_K_TILE=128、SPARSE_BLOCKS=5、ROPE_DIM=64。

| 操作 | 输入 → 输出及映射 | 源码依据 |
| --- | --- | --- |
| Q Tile Slice | 一个 token 的 q_flat 64×512 → HB0/HB1 两个 32×512 视图；每格按真实行偏移配对。这里明确显示两个 HB 的循环范围，不能推广成所有 tiling 都有两个输出。 | L281–284 |
| Window/Compressed KV Read、L1 Reuse | 当前 128×512 选定读取窗口 → qk_kv 128×512；不是把完整动态 Cache 压成 128 行。地址选择由源码的页表/索引决定，画面展示选定窗口的逻辑格，不声称展示绝对物理页号。 | L229–276 |
| QK Matmul | qk_q_tile 32×512 与 qk_kv 128×512 → qk_raw 32×128。B 保持真实 128×512；标注 b_trans=True。每个输出 16×64 格依赖 A 的对应 16 行、全部 512 归约列，以及 B 的对应 64 行、全部 512 归约列，依次画入同一目标。 | L285 |
| C2V Scores、V2C Exp、BF16 Cast | 单矩阵传递/转换；按对应逻辑格推进。Cast 输入 FP32、输出 BF16。 | L285、L295 |
| Scale + Bias | qk_raw 32×128 + qk_bias_row 1×128 → qk_scores 32×128；对应矩阵格与同列 bias 格分别连入目的格，SOFTMAX_SCALE 是标量运算常量。 | L286–289 |
| Row Max / Row Sum | 单个 32×128 → 32×1；目的格依赖同一 16 行范围内全部列格。 | L290、L294 |
| Exponential | qk_scores 32×128 + qk_mi 32×1 → qk_exp 32×128；同位置 scores 与同行 mi，体现行广播减法。 | L293 |
| Softmax 聚合入口 | scores → exp_bf16、mi、li 三个真实中间结果；按同行分数范围表达复合依赖。不是单个源码原语，也没有虚构 Probability。 | L290–295 |
| PV Matmul | qk_exp_bf16 32×128 与 qk_kv 128×512 → qk_oi 32×512。每个输出 16×64 格依赖 A 对应行、全部 128 归约列，以及 B 全部 128 行、对应 64 列。 | L296 |
| H_TILE Partial Store | 当前 HB 的 qk_oi 32×512、qk_mi/li 32×1 → 每种两个 16 行切片，共六个输出；分别标注 H0–15/H16–31 或 H32–47/H48–63。选中某个 Partial Tensor 则展示该族的两片，不冒充三个输出族。 | L297–304 |
| Bias 广播入口 | 1×128 → 32×128；每个目的格依赖同列输入格。 | L287–289 |
| Invalid Block Neutral | oi/li 的 0 常量与 mi 的 −3e38 常量，分别写入当前工作项全部 H0–63 的 oi 64×512、li/mi 64×1；qk_oi_zero 自身则是单个 16×512 中性矩阵。没有画成有效块的 QK/PV。 | L305–313 |
| Merge | 五个 SB 的 oi 80×512、mi/li 80×1、当前 attn_sink 16×1，以及 rope_cos_il/sin_signed 1×64、rope_swap_idx 16×64 → 当前 H_TILE 的 n_full_bf16 16×512，再按源码打包地址写入 o_packed_heads。对应列的五个 oi 格与 mi/li/sink 是归一化依赖，最后 64 列另依赖三种 RoPE 元数据。 | L398–440 |

## 比例尺

继续使用同一舞台的共享逻辑分块和像素尺：行方向 16 元素对应 24px；列方向在含 512 列矩阵时 64 元素对应 44px，其余 128 列视野为 16 元素对应 44px。所有矩阵格保持 44×24px；Bias 的单行高 1.5px，Row Max/Sum 单列宽 2.75px。当向量与 512 列矩阵同台时，其单列宽为 0.6875px，避免把小向量独立放大。没有恢复底部输出文字和分割线。

## 浏览器走查

使用已安装的本机 Chrome 打开本地既有 4173 服务，用浏览器交互及截图记录检查，未使用测试断言或测试套件。标准浏览器连接工具返回 host unavailable，故使用本机 Chrome 的页面控制接口完成走查。

- 独立页 1440×900、1280×800：QK、PV、Query 两片、Partial 六片、Bias 广播、Row Max、Row Sum、Exponential、Scale + Bias，共 18 个状态，全部输入输出均在舞台可见区域内，页面脚本错误为 0。尺寸记录见 [sequential-walkthrough.json](../screenshots/tensor/sequential-walkthrough.json)。
- 嵌入态 1280×800：QK、Query、Partial、行归约四个状态，全部输入输出完整可见，页面脚本错误为 0，见 [嵌入态记录](../screenshots/tensor/sequential-embedded-walkthrough.json)。
- 播放记录：打开即“暂停”；自然播完后进度 100、按钮“重播”，再观察仍为 100；暂停前后均为 22.69%；切换对象恢复自动播放，并替换为 PV 的三种真实矩阵名。
- Pipeline 核内 QK 复用同一舞台，呈现 Q 与 KV 两个输入。Static Data Dump 页保留“无实测数值”边界，不生成数值格。
- Merge 通过现有共享 mount/open 接口检查，因为当前 qk_pv 实例图没有直接 Merge 节点；1440/1280 下七个输入与当前 H_TILE 输出完整可见，见 [Merge 记录](../screenshots/tensor/sequential-merge-walkthrough.json)。

已目视检查的主要截图：

- [自然自动播放中途](../screenshots/tensor/sequential-autoplay-qk-1440.png)（11.37%，含一条正在延长的曲线；[记录](../screenshots/tensor/sequential-final-walkthrough.json)）
- [QK 中途，两个输入](../screenshots/tensor/sequential-qk-mid-1440.png)、[PV 中途，两个输入](../screenshots/tensor/sequential-pv-mid-1440.png)
- [Query 两个输出](../screenshots/tensor/sequential-query-split-1440.png)、[Partial 六个输出](../screenshots/tensor/sequential-partial-split-1440.png)
- [Bias 广播](../screenshots/tensor/sequential-broadcast-1440.png)、[Row Max 归约](../screenshots/tensor/sequential-row-max-1440.png)
- [Pipeline 共用舞台](../screenshots/tensor/sequential-pipeline-qk-1440.png)、[Static 数值边界](../screenshots/tensor/sequential-static-boundary-1440.png)
- [Invalid 真实三种写入](../screenshots/tensor/sequential-neutral-1440.png)、[Merge 全部输入](../screenshots/tensor/sequential-merge-1440.png)

## 边界与验证限制

动画显示源码逻辑依赖与分块范围，不代表设备逐元素执行顺序、传输时间或实测数值。Matmul 在逻辑格范围展示归约，不展开每个标量乘加；Merge 保留既有当前 H_TILE 显示范围，不把 16×512 冒充整个动态 Packed Heads，最后 64 列的交换细节停留在同一个 64 列逻辑格内。KV 保留明确的 128 行读取窗口，未取得动态页表，因此不虚构物理地址。

本轮没有新增或运行自动测试；现有测试文件未修改。完成了源码核对、浏览器截图走查、JavaScript 语法检查和差异空白检查。原有测试基于“两侧单矩阵/飞行块”的断言与新行为不同，未声称它们已通过。
