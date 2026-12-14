> 范围：仅 `PyPTO3/Design/full-stroy/v2`。未改 Compute Explorer 精度原图 / 完整 Dump / 90% / KV、FullStory1.0、Deck、并行 `csa-kv-read-explainer`，未提交或推送。

# 演进画布：专家浮层改为真覆盖，坐标系铺满画布（2026-12-12）

## 一句话

专家选择卡与 Composer 从"在 SVG 里扣掉一条底部绘图区"改为真正浮在画布上方：布局改用与浮层无关的常量外边距，弹窗开关、收起、重开前后 SVG 尺寸、轴端点、比例尺、节点坐标、相机零位移；地形、螺旋、泳道三种画布同一套规则。

## 问题

旧实现由 JS 按当前幕/弹窗可用空间反推绘图区：`plotBounds()` 在专家幕扣 420/430px（普通幕 248/262px），`bullseyeSafeFrame()` 用 `composerPopover.getBoundingClientRect().top - 205` 压半径，`drawSwimlane()` 用 `h - 600` 定行距。结果是画布被底部留白挤扁（1440×900 只剩 258px 绘图带），且任何浮层高度变化都会重算坐标系。

## 改法（4 处 JS + 3 处 CSS，均为最小改动）

| 位置 | 改动 |
| --- | --- |
| `app.js:5170` | 新增常量 `PLOT_BOTTOM_MARGIN(h)`：`h<840 ? 238 : 254`，只服务轴标签 / 预算表 / 图例 / Composer 这条常驻信息带，与弹窗无关 |
| `app.js:5179` | `plotBounds()` 底部改为 `h - PLOT_BOTTOM_MARGIN(h)`，删除 `state.act` 分支 |
| `app.js:5475` | `bullseyeSafeFrame()` 底部改为 `h - PLOT_BOTTOM_MARGIN(h) - 20`，删除 `dockTop` 与 `decisionAct` 分支，半径公式三幕统一 |
| `app.js:6401` | `drawSwimlane()` 行距改为 `(h - 边距 - 148 - top)/(泳道数-1)`（40–132 clamp），删除 `h-600` |
| `styles.css:5850` | `.alert-dock-sheet` 加 `max-height: calc(100dvh - 200px)` + flex 列 |
| `styles.css:5929` | `.ads-options` 内部滚动（`overflow-y:auto`、`min-height:0`） |
| `styles.css:5871/6045` | `.ads-head`、`.ads-footer` 不参与压缩，只有选项列表滚动 |

未改：专家文案、选项动作、推荐标记、跳过/发送、告警逻辑、#4 诊断与回退、#5 推荐直接沉淀、R6/R7 原版本、自动推进与暂停重播。所有 handler 与 `story-flow.js` 未动。

## 量化结果

`tests/layout-overlay-verification.py` 驱动独立 headless Chrome（不动用户标签页），在 `?paused=1` 同一暂停轮次下对**四个专家轮次 × 四种实际画布（演进地形 / 时钟螺旋 / 动态扇区 / 分支泳道）× 1280×800、1440×900、1600×900** 逐一采集：弹窗展开态 → 关闭（X，出现重开胶囊）→ 重开态。共 48 组，页面异常 0。

开关 / 重开前后差值（像素，取所有节点屏幕与用户坐标、X 轴刻度、波形带、轴线的最大绝对差）：

| 轮次 · 画布 · 视口 | 节点 | 刻度 | 波形带 | 轴线 | viewBox |
| --- | --- | --- | --- | --- | --- |
| R2 #4 · 地形 · 1440×900 | 0 | 0 | 0 | 0 | 0 |
| R3 #5 · 地形 · 1280×800 | 0 | 0 | 0 | 0 | 0 |
| R6 #9 · 地形 · 1600×900 | 0 | 0 | 0 | 0 | 0 |
| R7 #10 · 螺旋 · 1440×900 | 0 | 0 | 0 | 0 | 0 |
| R7 #10 · 扇区 · 1280×800 | 0 | 0 | 0 | 0 | 0 |
| R3 #5 · 泳道 · 1440×900 | 0 | — | — | 0 | 0 |

全部 48 组两个方向的差值均为 0（`screenshots/layout-overlay-verification.json`，字段 `deltaClosed` / `deltaReopened`）。

绘图区实际变大（同一轮次）：

- 演进地形 1440×900：绘图带 212→470（258px）变为 212→646（434px），轴基线 516→692，刻度 538→714，**+68%**。
- 演进地形 1280×800：212→380（168px）变为 212→562（350px），**+108%**。
- 时钟螺旋 / 动态扇区：表盘半径 136.75→222.04（1440×900，+62%）、90→183.82（1280×800，+104%）。
- 分支泳道：行距 61→117（1440×900）/ 61→75（1280×800），最后一条泳道与门禁带收在绘图底边（646 / 562）。

常驻信息带自上而下不再互相压字（1440×900）：绘图底边 646 / 轴基线 692 / 刻度 714 / 重开胶囊 724–754 / Composer 761–880；预算表 702–726（右轨）、图例 809–884、Act 轨道 844–880 均无重叠。

告警仍锚节点正上方：R7 #10 卡片底边距 #10 顶 16px、R2 #4 为 26px、R6 #9 为 63px、R3 #5 为 73px（后者因弹窗顶边在中间，卡片让到弹窗上方，仍在 #5 同一列）。

## 交互与命中

`screenshots/layout-overlay-interaction.json`：

- 画布三处未遮区域 `elementFromPoint` 命中 `#stageSvg`；弹窗输入框、发送键各自命中自身，无全屏透明层吞事件。
- 弹窗内输入可编辑并点亮发送（`value=检查精度超差的 Tensor`，`sendDisabled=false`）。
- 弹窗打开时在未遮画布上框选仍生效（`已选 3 轮：#0 · #1 · #2`）。
- 点未遮节点仍打开实验检查器（`实验 #0 · 波次 0`）。
- Esc 收起 → 重开胶囊出现；点胶囊原样重开，坐标系不动。
- 低视口：1280×620 / 520 / 400 弹窗高度保持 175 且不越界；1280×340 时弹窗封顶 140，选项区内部滚动（82/47），画布 viewBox 不变。

## 已知取舍

- 浮层是真覆盖：弹窗打开时压住绘图区下缘。1440×900 下 #2 被压 15px、#1 3px（R3 还有 #7 2px、#5 左缘 5px）；1280×800 下 #2 41px、#1 31px、#4 19px、#3 12px；R6 会压住居中的 #5 与 Round 2–5 刻度。这正是"覆盖而不挤压"的结果；收起后同一坐标下全部可见，无需重排。
- 底部 238/254px 是常驻信息带（刻度 + 重开胶囊 + Composer + 图例 + 预算表 + Act 轨道）的高度，不再随弹窗增减；若继续下压，刻度与重开胶囊会互相压字。
- 右侧 290px 外边距（宽屏）沿用原实现，属检查器/右轨预留，本次未动。

## 预览

服务沿用本机原 `Design/full-stroy/server.js`，`127.0.0.1:4186` 保持可用：

- [完整开场](http://127.0.0.1:4186/Design/full-stroy/v2/)
- [R2 #4 专家问询](http://127.0.0.1:4186/Design/full-stroy/v2/?act=2&round=2)
- [R3 #5 专家问询](http://127.0.0.1:4186/Design/full-stroy/v2/?act=2&round=3)
- [R6 #9 专家问询](http://127.0.0.1:4186/Design/full-stroy/v2/?act=3&round=6)
- [R7 #10 专家问询](http://127.0.0.1:4186/Design/full-stroy/v2/?act=4&round=7)

代表截图（`screenshots/`）：`overlay-r2-4-landscape-1440-open|closed.png`、`overlay-r3-5-landscape-1440-open|closed.png`、`overlay-r3-5-landscape-1280-open|closed.png`、`overlay-r6-9-landscape-1440-open|closed.png`、`overlay-r7-10-landscape-1440-open|closed.png`、`overlay-r3-5-bullseye-spiral-1440-open|closed.png`、`overlay-r3-5-swimlane-1440-open|closed.png`、`overlay-short-340.png`。

## 验证方式

`python3 tests/layout-overlay-verification.py`（48 组开关对照）、`python3 tests/layout-overlay-interaction.py`（命中 / 输入 / 框选 / Esc / 低视口）、`node --check app.js story-flow.js`。未新增或运行项目测试套件。
