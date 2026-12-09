# Tensor 维度集成与验证

已在 Compute Explorer 的 Graph · Instance 和 Pipeline → 核内 · Instance 接入同一个开放式下半屏。选择对象后图谱保留完整横向上下文并上移，下方显示形变、数值与按需源码；关闭、空白画布和 Esc 恢复居中。顶栏仍只有 Graph、Assignment、Pipeline 三个视角。

## 改动

- 新增 `js/csa-tensor-stage.js` 与 `styles/csa-tensor-stage.css`；两个 Instance 视图使用同一个组件，不使用 Tensor 右侧抽屉。
- Graph 提供计算流／存储层级切换，保留同一批对象、三个有效／无效分支预设和因果泳道入口。
- 形变页提供输入与输出形状、存储位置、物理布局、有效区／PAD、双向块对应、整组块运动、重播与进度拖动；尊重减少动态效果设置。
- 覆盖 Query、Cache、Gather、L1 Reuse、QK、Scores、Scale & Bias、Softmax、Exp、PV、四段 Partial、Merge 与 Invalid。
- Runtime 数值页提供 8×8 切片、Batch／Block、数值／误差切换、八项统计、完整精度悬停读数、异常标记、追溯形变与按需源码。
- Static 保留 Instance、选中对象和形变；数值页只显示无实测数值说明及切换 Runtime 的按钮。
- K0…K3 与 HB0/HB1 保持平铺；首轮为 1，后续为 0.51，同组悬停恢复到 1，并附轻量循环括号。

## 数据边界

工作区没有逐 Tensor 设备 Data Dump，也没有该次执行的完整 gather 物理地址表。Runtime 当前展示明确标为「参考切片 · 未载入设备 Data Dump」的确定性参考数据，不能作为设备正确性结论；形状、切分、算子与源码对应来自现有 CSA 模型和随页面提供的源码快照，块映射表达逻辑坐标与归约贡献，不声称还原未知的设备物理地址。

真实数值可由宿主调用 `PtoCsaTensorStage.registerDump(key, { values, golden, source })` 接入，`key` 为 Graph node ID 或核内 block UID。当前切片协议为 2 batches × 5 blocks × 64 entries（每片按行排列）；注册后立即刷新已打开的同一对象。设备来源文字使用 `source`，未注册对象继续明确显示参考来源。NaN／Inf 可输入并单独计数，Golden 需为有限数值。

源码默认关闭，展开后读取已有 `PTO_CSA_SOURCE`；按算子范围突出对应 PyPTO 行，不生成虚构的设备 kernel 源码。

## 验证

- `node --check`：`csa-tensor-stage.js`、`csa-instance-graph.js`、`csa-qk-pipeline-instance.js`、`csa-explorer.js`。
- `git diff --check -- Design/PyPTO-Compute-Explorer-UI`。
- `tests/tensor-stage.test.cjs`：访问指定的本机 4173 页面，独立页和 `?embed=1`，1440×900 与 1280×800。检查存储列、节点边界、上下分区、tile 对应、动画、全部 Graph 对象、数值导入／异常、64 个热图数字边界、源码、Static 无数值状态、Esc、循环展开／透明度／组悬停、核内下半屏及返回 Pipeline。四组页面均无 console error／page error。
- `tests/graph-scale.test.cjs`：独立页与嵌入页、1440×900／1280×800，Structure／Instance、qk_pv／All Stages 回归。
- `tests/pipeline-incore.test.cjs`：独立页与嵌入页、1440×1000／1280×800。Static／Runtime 的 qk_pv 起点、均值线、行 Y 和关键路径保留高度差均为 0px；任务数文案、核内进入／返回、视口边界、原选择恢复与 Assignment ↔ Pipeline 两阶段双向拖动回归。

补充检查已覆盖两种布局的全部三个预设、减少动态效果、Static 内一键切回 Runtime、NaN／Inf 导入统计与空白画布关闭，结果保存在 `screenshots/tensor/additional-verification.json`。

验证明细：`screenshots/tensor/verification.json`、`screenshots/graph-restoration/graph-verification.json`、`screenshots/incore-restoration/verification.json`。

## 截图

以下截图均在 1440×900 实际浏览器中生成并人工检查：

- `screenshots/tensor/tensor-graph-transform-1440.png`
- `screenshots/tensor/tensor-graph-datadump-1440.png`
- `screenshots/tensor/tensor-graph-memory-tier-1440.png`
- `screenshots/tensor/tensor-graph-static-nodump-1440.png`
- `screenshots/tensor/tensor-incore-loop-stage-1440.png`

所有本任务写入均在允许目录内；未修改禁止目录，未提交或推送。原有用户修改保持保留。
