# 详情面板隔离与停滞建议标签验证

验证日期：2026-12-08。只在 `full-stroy/v2/` 内改动；未提交、推送或改动其他原型。已有 `app.js`、`styles.css`、`index.html` 等用户改动被保留，本任务没有编辑 `index.html`。

## 根因与修复

1. `wireInspectorRadarPreview()` 原先在 document 上监听 `pointerover/out`、`focusin/out`，并在 window blur 时更新雷达；传入悬停实验编号后，`updateInspectorRadar(previewId)` 会改写雷达多边形、顶点、门禁颜色、图例与“预览 #X”标签，其他面板内容仍绑定选中实验。修复前已实测：选中 #11、悬停 #3 后出现“预览 #3”。
2. 删除这条画布到面板的预览通路，雷达仅接受本次面板所选实验；同步绘制完整几何，移除旧异步变形帧，避免残留帧改写后一次选择。移除雷达轴的 hover 加粗、悬停提示与失败顶点持续光晕动画；静态无障碍指标说明保留。
3. 对同一实验、契约、路径状态和证据内容复用面板 DOM。切换模式不再重建面板，也不丢失已展开的源码。模式、指标、图例和对照控件不会触发外部点击关闭；模式菜单展开时高于面板，仍可操作。
4. 原背景为带 blur 的半透明玻璃，会随背后画布变化影响面板像素。仅将详情面板改为不透明背景并移除 backdrop blur，保证雷达及文字背后的颜色也稳定；其他浮层保持原样。
5. 连续停滞决策卡的选项 2 单独增加 `recommended` 标记，复用已有 `badge-pill badge-recommend` 小标签，仅增加防压缩样式；其他卡片及选项不增加“推荐”。

实现文件：`app.js`、`styles.css`。新增可重复验证脚本：`tests/inspector-isolation.py`；新增截图、完整面板快照与机器验证结果均位于本目录的 `screenshots/`。

## 浏览器验证

使用现有预览 `http://127.0.0.1:4173/Design/full-stroy/v2/`，Chromium 148.0.7778.96，headless Playwright；没有启动、停止或干扰预览服务，也没有安装依赖。

- 演进地形、时钟螺旋、动态扇区、分支泳道：每个模式实际点击打开 #11、#5、#12，共 12 组。#12 通过现有“派生分支”操作在浏览器内创建，没有改动 data.js。
- 悬停 #0、#3、#5、#8、#12；直接移过雷达六个顶点和轴名；空白区域与窗口边缘移动；canvas pointerleave、window blur；节点 focusin/out；边、带、环和决策装饰表面的指针事件；空白画布拖拽期间和结束后；正负 wheel 和 Control+wheel。
- 每步精确比较整个面板 innerHTML、innerText、显示状态、完整雷达 SVG、polygon points、path d、顶点 cx/cy、计算后 fill/stroke/strokeWidth/opacity/fontWeight/transform/animationName，并用 MutationObserver 确认没有短暂 DOM 更新：**786 次一致性断言通过，0 次 DOM 变更**。
- 四种模式的 #11 悬停 #3 前后截图，面板内部区域逐像素比较：**0 差异**。另验证浅色主题，面板内容与内部像素同样 0 差异。截图比较略去外缘 2 像素，避免将圆角轮廓外露的画布误计为面板内容。
- 面板打开且源码已展开时连续切换四种模式：DOM、雷达、源码展开状态完全相同，MutationObserver 0 变更。
- 画布自身 hover 放大和路径反馈继续工作。所有模式逐一验证“关闭”、源码展开/收起；Perf Lane / Compute Explorer 打开与返回按钮可用。只验证工具入口壳层，没有改动或验收嵌入工具内部功能。
- 普通点击另一个节点：**切换选中实验并同步更新整个面板**，不是忽略点击；每种模式实际从 #11 点击 #0，标题与雷达均更新为 #0。Shift / Command / Control 或多选模式仍按既有逻辑加入对照，不切换面板实验。
- 原有真正的外部空白点击关闭面板行为保留；拖拽超过 5px 不会关闭。打开工具后的返回按钮处于面板外，原有外部点击关闭行为仍可能收起面板，可通过右上检查按钮重开。
- “推荐”卡片：实际进入 Act 3（data-act=2），截图并检查仅选项 2 有一个标签；1280 与 1600 像素宽度下文字单行且无横向溢出；进入下一阶段卡片确认没有该标签。
- 完整流程与最终标签样式补验：**console error 0，uncaught page error 0**。`node --check app.js` 通过。

## 验证边界

当前 v2 没有画布平移和滚轮缩放处理器；真实拖拽执行的是框选。已测试拖拽、wheel 和 Control+wheel 输入下的面板隔离，不声称验证了并不存在的视图缩放功能。演进地形与分支泳道中的 #12 被已打开面板遮挡，无法真实命中，因此对它额外派发指针事件；其他列明的节点使用真实鼠标悬停，时钟螺旋与动态扇区中的 #12 也使用真实鼠标悬停。

未验证 Firefox、Safari、实体触屏或硬件采样；本任务未修改任何工程数据或性能结论。

## 证据入口

- 修复前：`screenshots/inspector-original-selected-11.png`、`screenshots/inspector-original-hover-3.png`。
- 修复后：`screenshots/inspector-isolation/landscape-11-before.png`、`screenshots/inspector-isolation/landscape-11-during-hover-3.png`；其余三模式同目录对应 `bullseye-spiral`、`bullseye-sectors`、`swimlane` 文件。
- 每组完整 DOM、文本、SVG 和样式快照：`screenshots/inspector-isolation/*-snapshot.json`。
- 机器结果：`screenshots/inspector-isolation/verification.json`。
- 推荐标签：`screenshots/stagnation-option-2-recommended.png`，另有 `-1280.png`、`-1600.png`。

重跑命令（从 full-stroy/v2 目录）：`python3 tests/inspector-isolation.py`。依赖现有 Python Playwright、Chromium 和 Pillow；默认使用上述现有预览地址，也可通过 `FULL_STORY_URL` 指定入口。
