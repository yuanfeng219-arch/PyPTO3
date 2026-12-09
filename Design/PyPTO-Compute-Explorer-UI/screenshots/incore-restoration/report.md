# Pipeline → 核内恢复验收

已恢复：点击核组行展开 C / V0 / V1，在排序控件旁点击“Gxx · 进入核内”，进入对应 Lane 的首个有效 Work Item 因果泳道；点击“返回 Pipeline”或原 Runtime Trace 按钮回到进入前的 Pipeline。展开状态、选中对象、排序、显示图层、视角和滚动位置由视图快照保留，核内切换工作项不会覆盖返回目标。

## 根因与原流程

对照本地标签 `baseline/pre-explorer-redesign-20261208` 的 `js/csa-qk-runtime-trace.js`：原流程是点击 Core Group 行 → 展开三轨并显示 Group Inspector → 点击该面板的 `data-rt-open-instance` 按钮 → `onOpenInstance` → `pickItem` → `PtoCsaQkPipelineInstance.mount`。

当前提交 `27d01310e` 把运行时渲染中的 `inspectorHtml` 直接置为 `''`，使原入口不再生成，但按钮处理器与核内渲染器仍存在；v77 规则同时隐藏 `.csa-qp-context`，其中备用的 `data-qp-open-causal` 入口也不可见，因此问题是入口被移除，并非点击被遮挡。旧返回处理器强制 `overviewMode='lane'`，无法返回新的 Pipeline；旧核内导航还从隐藏的 breadcrumb 读取零矩形位置，导致与新顶栏重叠。

## 修改

- `js/csa-qk-runtime-trace.js`：在现有排序控件旁显示选中核组的入口；根据物理 Group → 逻辑 Lane 的现有映射挑选工作项，验证 G01 → L08；提供视图快照。
- `js/csa-qk-pipeline.js`：保存返回对象与原视图，恢复完整概览状态；两个返回控件共用相同逻辑，去掉对隐藏面包屑的导航定位依赖。
- `styles/csa-spatial-v2.css`：局部定义入口与核内导航样式，不恢复右侧 Inspector，不改变概览行布局。
- `csa.html`：更新三处变更资源的版本参数，并声明空站点图标以避免原有 favicon.ico 404。
- `tests/pipeline-incore.test.cjs`：可重复的浏览器验收，依赖路径与浏览器路径由环境变量指定。

## 已通过

- 两份修改的页面脚本、验收脚本均通过 `node --check`；`csa.html` 的全部内联脚本解析通过；`git diff --check` 通过。
- 真实本机 Chromium：独立页面及直接 `?embed=1`，1440×1000、1280×800 四组，Runtime / Static 共八条下钻与返回路径全部通过，工作项可切换，返回后状态完全相同。
- 核内显示现有模型数据，G01 进入 L08 的 Work Item 8，29 个操作事件；事件均在适应视口范围内且不互相重叠，导航、工具栏和画布不相互覆盖。核内仍保留原有“理论因果执行序”说明，没有把逻辑顺序描述为实测核内时间。
- 四组中 qk_pv 起点 X、均值线 X、全部行 Y、关键路径预留高度的 Static / Runtime 差值均为 **0px**。
- 24 个行尾 `XX tasks` 标签保留；Assignment ↔ Pipeline 双向两阶段变形与实时拖动检查通过；Graph 仍限定 `sparse/attention/qk-pv`。
- 所有四组控制台错误与页面错误均为零；结构化结果见 `verification.json`。
- 另实际打开 Full Story v2 `index.html?act=4`，点击 #9 → Compute Explorer → Pipeline → G01 → 进入核内 → 返回 Pipeline，完整流程通过，控制台与页面错误为零；未修改 Full Story 文件。
- 已目视检查独立模式展开、核内、返回三张截图，1280 嵌入 Static 核内截图，以及 Full Story 实际嵌入核内截图，未见导航覆盖、画布裁切或事件重叠。

## 截图

- `standalone-1440-runtime-before.png`
- `standalone-1440-runtime-expanded.png`
- `standalone-1440-runtime-incore.png`
- `standalone-1440-runtime-back.png`
- `embed-1280-static-incore.png`
- `full-story-embedded-incore.png`
- `full-story-embedded-back.png`

其余模式与尺寸的 before / expanded / incore / back 截图同目录保存，完整文件名见 `verification.json`。

无剩余阻塞；没有提交或推送，也没有修改禁止范围。
