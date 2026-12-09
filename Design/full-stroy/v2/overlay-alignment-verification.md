# Act 2–4 卡片对齐修复验收

范围：仅 `PyPTO3/Design/full-stroy/v2/`，未提交或推送；保留工作区既有改动。

## 根因与修复

- `styles.css` 末尾给 Act 2 单独添加 `left: -160px; right: auto`，使决策卡片中心比讨论栏左移 160px；移除此例外，三幕共用讨论栏定位，并跨越父容器两侧 1px 边框，确保外框同宽。
- `positionStageEvidenceCard()` 为 `state.act === 1` 提前返回固定右上角坐标，完全跳过节点锚定；移除此分支，Act 2 与 Act 3 共用目标区域上方定位，Act 2 目标区域包含 #5/#6/#7。
- 节点组包围框包含隐藏悬停文字和长引线；改用实际圆形包围框，并在候选位置中避让所有节点和顶部控件，保持画布边缘和决策卡片安全间距。
- 画布原可用高度只考虑底部讨论栏，未考虑决策卡片；演进地形和两种极坐标模式为 Act 2–4 预留决策区域，使 #0/#5 及其他节点保持可见。
- Act stepper 的全局层级为 1001，高于全屏工具层 95；仅工具弹层打开时将 stepper 降为 90，关闭后恢复，Pass 缩放控件不再被遮挡。
- 连续缩放暴露本地 liquid-glass 控件旧回调引用已被替换的高光子元素；回调检查元素仍连接且子元素存在，刷新时重新初始化丢失子元素的控件，消除页面异常。
- 更新 `codex-opening.py` 中“#5 必须在决策卡片右边”的旧布局断言为“#5 位于决策卡片上方且不相交”，保留流程和业务断言。

## 验证方式

在本机 Chromium 访问 `http://127.0.0.1:4173/Design/full-stroy/v2/`：Act 2、3、4 × 演进地形、分支泳道、时钟螺旋、动态扇区 × 连续切换 1280×800 → 1440×900 → 1600×900 → 1440×900，共 48 组；覆盖减少动画与正常动画两轮。

断言：决策卡与讨论栏中心及宽度差不超过 1px；底部间距至少 7px；决策卡不遮挡任何节点；诊断卡保持画布安全边界，不遮挡任何节点、顶部控件和决策卡；距实际目标节点边缘不超过 240px；控制台和页面异常为零。

减少动画和正常动画两轮均通过，共 **96 组**，控制台和页面异常均为 **0**；两轮实测一致：中心偏差 **0px**、宽度偏差 **0px**、底部间距 **7px**；诊断卡到决策卡最小间距 **47.796875px**；到目标节点最大边缘距离 **161.08395169038374px**。

演进地形关键几何（单位 px，诊断卡位置为 left/top）：

| 幕 | 视口 | 中心差 | 宽度差 | 底部间距 | 诊断卡位置 | 诊断卡至决策卡间距 |
| --- | --- | --- | --- | --- | --- | --- |
| Act 2 | 1280×800 | 0 | 0 | 7 | 725 / 113 | 154.296875 |
| Act 2 | 1440×900 | 0 | 0 | 7 | 810 / 169 | 191.796875 |
| Act 2 | 1600×900 | 0 | 0 | 7 | 948 / 169 | 191.796875 |
| Act 3 | 1440×900 | 0 | 0 | 7 | 742 / 150 | 249 |
| Act 4 | 1440×900 | 0 | 0 | 7 | 611 / 130 | 246.5 |

逐项坐标、节点交集和控件交集保存在 `screenshots/overlay-alignment-verification.json`；正常动画结果保存在 `screenshots/overlay-alignment-motion-verification.json`。

## 截图

以下五张均已实际查看：

- `screenshots/act2-aligned-1280.png`
- `screenshots/act2-aligned-1440.png`
- `screenshots/act2-aligned-1600.png`
- `screenshots/act3-aligned-1440.png`
- `screenshots/act4-aligned-1440.png`

另检查 `screenshots/act2-aligned-swimlane-1440.png` 和回归脚本生成的 `screenshots/act2-pass-modal-open.png`，确认分支泳道锚定和 Pass 缩放控件无遮挡。

## 检查

- `node --check app.js` 和 `node --check liquid-glass-controls/liquid-glass.js` 通过。
- `git diff --check`（PyPTO3 仓库）通过。
- `codex-opening.py`：13 项流程检查通过，零异常。
- `intervention-copy.py`：19 项检查通过，零异常。
- `inspector-isolation.py`：4 模式 × 3 选中对象共 12 组检查通过，零异常；结果见 `screenshots/six-act-inspector-isolation/verification.json`。
- 布局扫描仅报告修复前已存在的三项提示（开场输入区内距、顶部上下文内距、预算浮层裁剪）；涉及未修改区域，未扩展本次范围。
