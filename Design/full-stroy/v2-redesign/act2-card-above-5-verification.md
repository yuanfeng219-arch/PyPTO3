# Act 2：诊断卡直接锚定 #5

仅修改 Full Story v2 的 app.js、styles.css，新增针对性几何验证。保留任务开始前已有改动，未提交或推送。

Round 3 使用左右双槽：#7 左、#5 右；#5 保留编译拦截的独立纵向位置。双槽宽度计入完整气泡半径和间隔，使 Act 2–5 中 #7/#5 与相邻 #4/#6 不相交。诊断卡只以 #5 为锚点，使用紧凑的 360px 卡宽和同内容图表；卡片打开时隐藏 #7 右侧引线，关闭后恢复。

以下均为浏览器实测，单位 px：

| 视口 | 视图 | #5 中心 X | 卡片左右边界 | 卡片到 #5 上缘 | 卡片到 #7 最短净距 |
|---|---|---:|---|---:|---:|
| 1280×800 | 演进地形 | 1002.650 | 900–1260 | 19.600 | 20.050 |
| 1440×900 | 演进地形 | 1087.320 | 985–1345 | 19.600 | 20.380 |
| 1600×900 | 演进地形 | 1225.550 | 1123–1483 | 19.600 | 20.150 |
| 1280×800 | 分支泳道 | 1202 | 904–1264 | 17 | 78 |
| 1440×900 | 分支泳道 | 1362 | 1064–1424 | 17 | 78 |
| 1600×900 | 分支泳道 | 1522 | 1224–1584 | 17 | 78 |

六种 Act 2 状态下，#5 中心均落在卡片横向范围内；卡片与全部节点、顶部控件、底部决策卡零相交；#7 不处于卡片与 #5 的同一竖向通道；底部决策卡与输入栏中心、宽度偏差均为 0px。针对性验证另覆盖 Act 3–5 三种尺寸，总计 15 个场景。

截图均已实际查看：

- [1440×900](screenshots/act2-card-above-5-1440.png)
- [1280×800](screenshots/act2-card-above-5-1280.png)
- [1600×900](screenshots/act2-card-above-5-1600.png)
- [分支泳道](screenshots/act2-card-above-5-swimlane-1440.png)
- [Act 5 Round 3/4](screenshots/act5-landscape-after-r3-split.png)

机器可读测量：[act2-card-above-5-verification.json](screenshots/act2-card-above-5-verification.json)。

验证命令：node --check app.js；根目录及 PyPTO3 的 git diff --check；tests/act2-card-above-5.py；codex-opening.py；intervention-copy.py；inspector-isolation.py；overlay-alignment.py（含 --motion）；causal-geometry.py。布局扫描结果为空。

全部检查通过：opening 13 项、intervention 19 项、inspector 786 次身份断言、两组 alignment 各 48 场景、causal 20 场景、专项几何 15 场景；所有测试收集到的 console/page errors 均为空。另实际确认关闭诊断卡后 #7 引线恢复。修改已有 causal-round-verification.md 中过期的 Round 3 排列描述，使其与本次结果一致。
