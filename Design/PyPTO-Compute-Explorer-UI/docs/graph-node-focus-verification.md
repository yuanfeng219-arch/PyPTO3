# Graph 节点上下文聚焦验收

日期：2026-12-11。范围仅限 Compute Explorer UI；保留既有 ide-frame 外框、Tensor 比例尺和 Structure / Instance 的规范节点来源，没有改动共享设计系统或 Full Story 宿主页。

## 实现与取舍

- 点击 Tensor 或 OP 打开下置舞台后，使用真实上半屏宽高，围绕选中节点、直接相连 OP 及其输入/输出计算局部视野。分栏调整由 ResizeObserver 重新测量，画布平滑缩放和平移。
- 上下文跨度过大时，优先纳入选中节点的直接生产/消费节点，再纳入邻近输入/输出；远端共享依赖不参与核心包围盒，可通过手动平移查看。聚焦缩放下限为 82%，上限为 108%。
- Graph 上半屏最小高度为 332px（现有工具栏另占 38px），防止多输入舞台挤压后再退化为整图缩略。下置舞台保留原有滚动与比例尺；Pipeline 分栏未改动。
- 切换节点、计算流/存储层级、Structure/Instance、窗口尺寸时重新计算上下文。跨视图用规范符号匹配选中节点；KV 分支按选中符号选择对应 Work Item。
- Fit to View、加减缩放、滚轮、拖拽和键盘平移立即接管相机，并取消待执行的自动聚焦。关闭舞台、空白取消和 Escape 清空选中及退暗，恢复整图适配。
- Window KV Read / ori_kv_flat 的名称、输入和 SB0 标识不再被默认 SB1 覆盖；Compressed KV Read / cmp_kv_flat 保留压缩读取信息。
- 回归还发现 BF16 Cast 输入原先误标 BF16；依照本页规范图中 qk_exp 的 FP32 定义，修正为 FP32 → BF16。

## 回归更新

三个指定 Playwright 文件均保留完整原有场景，并增加 Graph 聚焦验证。公共比例尺检查覆盖所有输入和输出的统一逻辑像素尺寸；旧的同时飞格断言更新为逐格动画的真实屏幕连线端点、全部输出的依赖反向映射、进度及完成状态。Query 的输出按现有 HB0、HB1 两个切片各 16 格精确检查。播放完成检查使用减少动态效果设置，中间进度和连线仍逐格验证。三套回归均使用本机 Chrome 的 Playwright 无界面模式；鼠标、滚轮及窗口尺寸由浏览器合成输入驱动，没有进行物理触摸设备测试。

每套回归覆盖 standalone 与 `?embed=1`、1440×900 与 1280×800；Graph 还覆盖三分支、两布局的规范符号和连线对等、无节点重叠与 HB1 0.51 透明度。

## 已通过的关联回归

- `tests/tensor-stage.test.cjs`：4 种模式/窗口组合通过；输入/输出统一比例尺、归约对应、类型转换、Query 双切片、逐格连线端点、全部依赖反向映射、Data Dump 与循环透明度通过，console/page errors 均为 0。
- `tests/pipeline-incore.test.cjs`：4 种组合通过；Runtime / Static 的起点、均值线、所有泳道纵向坐标和关键路径高度差均为 **0px**；进入核内、Tensor 舞台、返回及 Assignment ↔ Pipeline 双向形变通过，console/page errors 均为 0。
- 所有修改的 JS/CJS 通过 `node --check`；`git diff --check` 通过。

## 实测视野

以下数值来自浏览器实际 transform 与元素屏幕矩形；standalone 与 embed 相同，两个窗口的 Graph 上半屏均为 y=186…518px（332px 高）。每行只统计参与核心包围盒的节点，远端共享依赖保持关联高亮，但不强行纳入画面。

| Structure 点击节点 | 1440×900 缩放 | 1280×800 缩放 | 核心节点全部可见 | 1440 核心纵向范围 |
| --- | ---: | ---: | --- | --- |
| ori_kv_flat | 106.48% | 106.48% | 3/3 | 221.04…476.58px |
| Window KV Read | 106.48% | 106.48% | 3/3 | 221.04…476.58px |
| qk_scores | 83.62% | 83.62% | 5/5 | 217.38…481.60px |
| QK Matmul | 82.22% | 82.22% | 4/4 | 217.16…481.91px |
| q_flat | 83.15% | 83.15% | 2/2 | 217.30…481.71px |
| PV Matmul | 108.00% | 108.00% | 3/3 | 223.48…474.04px |
| sparse_blk_oi | 104.39% | 92.07% | 6/6 | 222.56…475.18px |

- Instance 计算流 QK Matmul：108%；存储层级（HB1）：86.55%；切换 qk_scores：86.55%。所有参与核心包围盒的节点完整位于可视区域内，标签实际字号不低于 9px。
- 关闭舞台：1440×900 恢复 44.97%，1280×800 恢复 38.26%；全图矩形可见、退暗与选中均清空。
- 严格检查还覆盖手动 Fit、加减缩放、滚轮、拖拽不被抢回，选择新节点后自动跟随，以及窗口调整后重新聚焦。

## 截图与机器证据

已目视检查要求的五张截图：

- [顶部 KV 聚焦](../screenshots/graph-restoration/focus-structure-kv-1440.png)：ori_kv_flat → Window KV Read → qk_kv 完整显示，下置舞台同名、SB0。
- [中部 qk_scores 聚焦](../screenshots/graph-restoration/focus-structure-qk-1440.png)：选中 Tensor 与直接生产/消费 OP 清晰；远端上下文不影响可读缩放。
- [关闭后全图](../screenshots/graph-restoration/focus-structure-closed-1440.png)：完整图适配、无残留选中与退暗。
- [Instance 聚焦](../screenshots/graph-restoration/focus-instance-1440.png)：QK Matmul 及直接输入/输出清晰可见。
- [嵌入态聚焦](../screenshots/graph-restoration/focus-embed-1440.png)：嵌入文档沿用同一上下文视野及读取关联。

完整结果：

- [Graph 符号、拓扑与聚焦包围盒](../screenshots/graph-restoration/graph-verification.json)
- [聚焦可见性摘要](../screenshots/graph-restoration/focus-visibility-summary.json)
- [Tensor 比例尺与依赖](../screenshots/tensor/verification.json)
- [Pipeline 0px 对齐](../screenshots/incore-restoration/verification.json)

回归命令：设定本机已有的 `PLAYWRIGHT_MODULE`、`CHROME_PATH` 后，在本目录分别运行 `node tests/graph-scale.test.cjs`、`node tests/tensor-stage.test.cjs`、`node tests/pipeline-incore.test.cjs`。页面服务使用 `http://127.0.0.1:4173/Design/PyPTO-Compute-Explorer-UI/csa.html`，嵌入态加 `?embed=1`。

本轮没有 git commit / push；既有其他目录未提交改动保持原样。没有新增视觉系统或预览页，仅复用现有图控件、舞台和高亮状态。

## 最终回归结果

`tests/graph-scale.test.cjs` 最新完整一轮退出码为 0，四组合全部通过；包含 Window 分支跨视图恢复与 HB1 选中全透明高亮断言。三套回归均为 4/4 通过，零 console/page errors。

Structure 的记录共检查 132 个核心节点矩形，132/132 完整可见；最低标签实际字号 12.33px。完整 Instance 聚焦矩形及可见状态见 Graph JSON。

最终日志：[Graph](../screenshots/graph-restoration/focus-graph-final.log)、[Tensor](../screenshots/graph-restoration/focus-tensor.log)、[Pipeline](../screenshots/graph-restoration/focus-pipeline.log)、[语法和差异空白检查](../screenshots/graph-restoration/focus-syntax-checks.log)。
