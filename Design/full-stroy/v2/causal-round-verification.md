# Full Story v2 因果轮次验证

完成范围仅为本目录，未修改其他原型、Pass 原始页面或 Deck，未提交或推送。保留任务开始前已有变更。

- Act 2 在 Round 3 停下，只显示 #0、#1、#2、#3、#4、#5、#7；最优 398.0 μs / 1.21×，预算 7/30。
- 通过 Pass 的「沉淀禁区并继续」后，Act 3 每隔 700ms 依次显示 Round 4 #6、Round 5 #8、Round 6 #9；最后等待 550ms 才显示停滞云、核间负载诊断与决策卡。最优 393.1 μs / 1.23×，预算 10/30。
- Act 4 #10 在 Round 7，Act 5 #11 在 Round 8；#12 从当前最大轮次递增，在最终状态派生到 Round 9。
- 四种视图的介入标记均锚定真实父子曲线；最大测得偏差 0.048px。约束变更线落在 #10 与 #11 之间，#4/#5 保持回退到 #2/#3。
- 地形 Round 3 为左侧 #7 与右侧偏下的 #5 双槽；Round 4–8 为独立单列。为轮次文字补足底部留白，避免被决策卡遮住。
- 左上耗时直接来自可见实验，不再使用独立写死数组；Round 1 读数与已有数据保持一致为 436.4 μs。
- 泳道最优耗时轨按可见轮次和当前约束计算，门禁标记共用 R0–Round 8 横轴。

已运行并通过：

```text
node --check PyPTO3/Design/full-stroy/v2/app.js
node --check PyPTO3/Design/full-stroy/v2/data.js
git diff --check
git -C PyPTO3 diff --check
python3 PyPTO3/Design/full-stroy/v2/tests/codex-opening.py
python3 PyPTO3/Design/full-stroy/v2/tests/intervention-copy.py
python3 PyPTO3/Design/full-stroy/v2/tests/inspector-isolation.py
python3 PyPTO3/Design/full-stroy/v2/tests/overlay-alignment.py
python3 PyPTO3/Design/full-stroy/v2/tests/overlay-alignment.py --motion
python3 PyPTO3/Design/full-stroy/v2/tests/causal-geometry.py
```

- 对齐覆盖 Act 2–4 × 四视图 × 1280/1440/1600，并回缩到 1440：关闭动画与正常动画各 48 次；卡片与输入栏中心、宽度差均 0px；最小诊断卡与决策卡间距 55.8px，最大节点锚定距离 156.7px。
- 因果与几何验证 20 项：16 个阶段/视图终态，4 个视图的完整 Pass → 逐轮演进路径；699ms 时新一轮尚未出现，700ms 时出现，最后 549ms 不告警、550ms 告警。
- 详情隔离覆盖四视图 × #11/#5/#12，786 次身份断言，并覆盖点击、画布切换、雷达、工具入口与推荐徽标。
- 决策文案 19 项；推荐徽标 7px 间距；多轮对照各证据区列对齐 0px，Pass 入口可用。
- 所有测试收集到的 console/page errors 均为空。

截图已逐张查看（1440 × 900）：

- [Act 2 · Round 3](screenshots/causal-act2-r3-1440.png)
- [Act 3 · Round 6](screenshots/causal-act3-r6-1440.png)
- [Act 4 · Round 7](screenshots/causal-act4-r7-1440.png)
- [Act 5 · Round 8](screenshots/causal-act5-r8-1440.png)
- [Act 5 · 分支泳道](screenshots/causal-act5-swimlane-1440.png)

机器可读结果保存在 screenshots 下的 causal-geometry-verification.json、codex-opening-verification.json、overlay-alignment-verification.json、overlay-alignment-motion-verification.json，以及两个 six-act 验证子目录的 verification.json。
