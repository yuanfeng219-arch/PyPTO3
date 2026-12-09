# Graph Structure / Instance 恢复记录

日期：2026-12-09

## 根因与原始实现

安全标签 `baseline/pre-explorer-redesign-20261208`（提交 `e99f46fa`）中的 `js/csa-explorer.js` 已包含完整入口：`data-csa-graph-scale-bar` 分段控件、`data-csa-graph-scale="structure|instances"` 按钮、`state.graphScale`、点击事件，以及两条渲染分支。当前这些实现仍在，未被删除。

丢失由提交 `27d01310e`（2026-12-09 09:25:33 +0800）引入：`styles/csa-spatial-v2.css` 的 v77 清理段第 2849–2858 行对 `.csa-toolbar` 设置 `display:none !important`，同文件第 2934–2937 行又在 Graph 专属选择器下隐藏一次。切换控件正好是该工具栏的子元素，因此状态和渲染仍有效，但入口不可见。v78 的 qk_pv 默认作用域也在这次提交中，但它不是控件不可见的原因。

原始样式由共享 `segmented-control segmented-control-muted`、`viz2-graph-scale csa-scale-bar` 组成；Spatial Systems 在当前样式文件第 1339–1376 行统一提供单色分段控件外观。旧 `Design/PyPTO-Compute-Explorer/` 只读对照中的 Graph Structure / Execution Weight 控件属于另一套 `data-compute-mode` 实现，并非本次丢失的 CSA 控件，因此未挪用。

当前实现定位：

- `js/csa-explorer.js:11`：`graphScale`，默认 `structure`；Graph 默认 qk_pv。
- `js/csa-explorer.js:707`：原始按钮和工具栏。
- `js/csa-explorer.js:753`：点击后更新状态并调用 `render()`。
- `js/csa-explorer.js:1049`：按 Graph / 阶段作用域更新隐藏状态及 `aria-pressed`。
- `js/csa-explorer.js:1380`：Structure 使用共享语义图；Instance 使用 `PtoCsaInstanceGraph`，隐藏 Structure 工作区。
- `js/csa-explorer.js:482`：共享 kernel 阶段依据 `graphScale` 派生展开或结构模型。

原始作用域规则保持不变：从 All Stages 点 Instance 会进入 qk_pv 单 Work Item 实例图，随后点 Structure 返回 qk_pv 结构图；并不存在覆盖全部阶段的统一 Instance 图。

## 本次改动

仅在 `styles/csa-spatial-v2.css` 末尾恢复 Graph 专属工具栏的布局，并仅展示原来的尺度控件。控件位于画布左上角 `(24,72)`，大小约 `143×28`，与 56px 单行顶栏分离；嵌入模式显式覆盖旧 `top:8px` 规则，避免与宿主控制区重叠。其余旧工具栏控件继续保持隐藏，Assignment 和 Pipeline 不显示该入口。

`csa.html` 仅更新本次样式的缓存版本号。没有修改 Graph 状态、点击处理、渲染逻辑、Pipeline 核内导航或既有用户改动；未提交或推送。

## 验证

实际服务：`http://127.0.0.1:4173/Design/PyPTO-Compute-Explorer-UI/csa.html`。

- Headless Chromium / Playwright：standalone 和 `?embed=1`，各覆盖 `1440×900`、`1280×800`。
- Graph 入口可见、两按钮命中点击位置、互不重叠、不侵入顶栏；qk_pv 和 All Stages 均验证 Structure → Instance → Structure。
- 验证真实 DOM / SVG 分支切换与 `graphScale` / `graphStage` 状态，实例图包含 22 个节点；切换到 Assignment / Pipeline 后控件及工具栏均隐藏。
- 复用已有 `pipeline-incore.test.cjs`，仅在内存中将 1440 高度改为 900、输出目录改为本次证据目录，未改动该已有测试文件：Runtime / Static 下 G01 → 核内 → 返回流程均通过，返回后保留原焦点、排序、展开和滚动；24 行仅显示 `XX tasks`，Assignment ↔ Pipeline 双向拖动变换通过。
- 四组合的 Static / Runtime 起点、均值线、行坐标、关键路径高度差均为 **0px**。
- 两套检查均无 console error / page error。
- csa.html 的 1 段内联脚本和 76 个外部脚本全部通过 JavaScript 语法检查；`git diff --check` 通过。
- 已实际查看下方三张截图，切换控件无遮挡，单行顶栏和开放画布保持原有布局。

证据：

- `screenshots/graph-restoration/graph-structure-1440.png`
- `screenshots/graph-restoration/graph-instance-1440.png`
- `screenshots/graph-restoration/graph-embed-toggle.png`
- `screenshots/graph-restoration/graph-verification.json`
- `screenshots/graph-restoration/pipeline-regression/verification.json`

新增可复用检查：`tests/graph-scale.test.cjs`；可使用 `PLAYWRIGHT_MODULE` / `CHROME_PATH` 指定本机已有 Playwright 和 Chromium。
