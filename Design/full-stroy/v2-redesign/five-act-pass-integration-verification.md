# 五幕主线与 Pass 编译观测接入验证

2026-12-09，本机预览：http://127.0.0.1:4173/Design/full-stroy/v2/

已完成五幕状态（0..4）、五项步进器、URL `?act=1..5`、Pass 全屏工具弹层、检查器和多轮对照入口。保留现有 Codex 两拍开场、四种画布、六轴雷达隔离和 Compare 样式。

- Act 2：R0 起步；720ms → Round 1；1440ms → Round 2；2160ms → Round 3；2710ms → 自动展示 #5 越界诊断与决策。Round 3 使用 data.js 原有的 #5、#6、#7，没有改动原始数据。
- Act 3：Round 3 起步；700ms → Round 4；1400ms → Round 5；1950ms → 自动展示 #9 停滞诊断与决策。
- 两段动画在减少动态效果时立即落定；切换幕次、视图、检查器或弹层时取消后续计时。
- Pass 弹层通过只读相对 iframe 加载 `../../pass-object-inspector/pass-unified-optimized.html`；HTTP 200，实际可见 qk_pv 与「分配内存地址」。返回保留当前阶段，Act 2 主按钮或推荐选项均可推进 Act 3，其他阶段按钮仅返回画布。
- UB 禁区（≤2 槽位）记录在后续阶段规则及审计事件中。

验证全部通过：

- `node --check PyPTO3/Design/full-stroy/v2/app.js`
- `git -C PyPTO3 diff --check`
- `python3 PyPTO3/Design/full-stroy/v2/tests/codex-opening.py`：13 组检查，完整五幕往返、四种画布 Round 递进、弹层真实内容、HTTP 状态、7px 推荐间距、减少动态效果、计时取消。
- `python3 PyPTO3/Design/full-stroy/v2/tests/intervention-copy.py`：19 项检查。
- `python3 PyPTO3/Design/full-stroy/v2/tests/inspector-isolation.py`：786 项精确一致性断言。
- Compare：列边界误差 0px；竖向框线 0；固定表头；跨列悬停高亮；单色 24 核横向负载；184 / 192 KB；Pass 入口真实打开。
- Chromium 148.0.7778.96；控制台与页面错误 0；请求错误 0。

关键截图已逐张视觉检查，保存在本目录 `screenshots/`：

- `act2-pass-intercept.png`
- `act2-pass-modal-open.png`
- `act3-stagnation-settled.png`
- `act5-converged.png`
- `five-act-compare-pass-tools.png`

结构化结果：`screenshots/codex-opening-verification.json`、`screenshots/six-act-intervention-copy/verification.json`、`screenshots/six-act-inspector-isolation/verification.json`。

本次写入均限制在 Full Story v2 内；没有修改 Compute Explorer、Pass 原页面、Full Story 1.0 或 Deck，没有执行提交或推送。
