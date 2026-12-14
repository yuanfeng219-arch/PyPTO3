> 专家流程纠偏：本文 Pass 前置、记录后再确认和新增工具行已撤销，以 [原版专家操作恢复核对](EXPERT-ORIGINAL-RESTORE-VERIFICATION.md) 为准；普通轮次自动调度仍保留。

# 自动轮次推进修订与走查（2026-12-12）

本次只改 v2 的调度与播放控制，在当前未提交改动上增量整合。未改 Compute Explorer、KV explainer、Deck、1.0，未提交或推送。未新增或运行测试套件。

## 当前行为

普通轮次在结果呈现后自动推进：R0→R1→R2 每步 720 ms，R4→R5→R6 每步 700 ms，沿用原调度间隔。实际呈现还受浏览器渲染影响。Composer 的普通“继续第 N 轮”按钮已移除；原专家推荐项中的“继续”仍是确认方案动作。

只有 R2 #4 精度、R3 #5 编译预算 / 剪枝、R6 #9 停滞转向、R7 #10 泛化 Fork 停在原告警与专家问询。记录工具证据、关闭、取消和访问工具不代替拍板。确认后直接进入下一轮：R3 原推荐项先打开 Pass；明确记录返回后，在原专家问询选择“确认两级流水与剪枝，继续第4轮（R4）”，随后自动经过 R4/R5 到 R6。R6 推荐剪枝转编排进入 R7；R7 确认 Fork 进入 R8。R8 停止，不再调度。

原播放按钮改为暂停 / 恢复自动探索，R8 则从 R0 重播。主动暂停使用 URL 的 paused=1 恢复；在暂停时拍板会暂存下一轮，点击播放才推进。切幕会清理待执行拍板与旧调度，但保留主动暂停意图。重播清除本页 Pass 记录并重新等待专家确认。刷新不会把仅有证据记录当作专家已拍板；暂停时暂存但尚未执行的拍板不跨刷新恢复。

单一调度定时器带 generation、当前幕、当前轮三重校验；轮次 / 幕切换、重播会清理旧定时器。工具打开、检查器 / 契约展开、非画布视图、浮层打开或主动暂停时不自动推进。关闭工具只恢复普通调度资格，不能绕过四处专家门禁。没有重新引入右上调查窗口或独立精度面板。

## 实际浏览器证据

预览：[完整开场](http://127.0.0.1:4186/Design/full-stroy/v2/)，[R3 原专家问询](http://127.0.0.1:4186/Design/full-stroy/v2/?act=2&round=3)，[暂停的 R0](http://127.0.0.1:4186/Design/full-stroy/v2/?act=2&round=0&paused=1)。4186 服务保持可用。

独立 headless Chrome / Playwright 手工流程驱动，不操作用户现有标签页：

- `screenshots/auto-round-walkthrough.json`：1440 主线 R0 自动 R2；进入原 Graph 修复同输入故障、返回后仍 R2，专家确认 R3；Pass 普通关闭仍 R3；明确记录后仍 R3，原专家确认后记录到 R4/R5/R6；专家转向 R7、Fork 确认 R8，末轮持续停止。页面异常 0，Composer 下一轮按钮 0。
- `screenshots/auto-round-pause-replay-canvases.json`：共 30 个状态记录，1280 与 1440 代表视口；刷新会恢复默认画布，因此这份记录不单独作为三画布覆盖证据；覆盖暂停 R0、刷新保留暂停、恢复自动 R2、精度工具取消、快速切幕回开场不串台、R4 主动暂停、恢复至 R6、暂停时拍板仍留 R6、播放后只进入 R7、终态重播自动回 R2。页面异常 0。
- `screenshots/auto-round-actual-three-canvases.json`：刷新后重新明确选择演进地形 / 螺旋 / 泳道，逐一确认实际可见名称，各自从 R0 自动到 R2 并保持专家暂停，快速切幕回开场不串台；代表截图使用这一轮实际画布。
- `screenshots/auto-round-intro-final.json`：1280 从开场发送 / 启动，自动到 R2，嵌入精度原 Graph 修复返回，专家确认到 R3（最终代码复查）。

代表截图：`auto-r2-expert-stop-1440.png`、`auto-r3-expert-recorded-1440.png`、`auto-r6-expert-stop-1440.png`、`auto-r8-terminal-1440.png`、`auto-landscape-r2-1280.png`、`auto-bullseye-spiral-r2-1440.png`、`auto-swimlane-r2-1280.png`、`auto-r3-await-pass-1280.png`。

`node --check`（app.js / story-flow.js）及目标 diff 空白检查通过。原计算图精度、开放 Tensor 舞台和 Read OP / Tensor 统一 KV 映射实现未改，来源边界沿用既有记录；本轮验证嵌入精度进出，未重复全部 standalone / KV 数值与索引组合。性能仍为 data.js 场景记录，没有新增设备性能复测。
