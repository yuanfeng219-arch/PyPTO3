> 专家流程纠偏：本文 Pass 前置、记录后再确认和新增工具行已撤销，以 [原版专家操作恢复核对](EXPERT-ORIGINAL-RESTORE-VERIFICATION.md) 为准；普通轮次自动调度仍保留。

> 2026-12-12 更新：本文保留早期 4×16 / seed42 / 7/32 的流程与截图记录，相关小尺寸数值仅为历史。当前实现已改为 canonical 全尺寸 seed43，qk_exp 132/4096、qk_oi 4821/16384，修复分别为 0/4096、0/16384；实际模型、功能继承与新截图以 [完整形状验证](../../PyPTO-Compute-Explorer-UI/docs/data-dump-full-shape-verification.md) 为准。原专家文案、操作、自动轮次及告警不因本轮改造改变。

> 2026-12-12 自动调度更新：本文普通轮次手工继续描述已由 [自动轮次推进修订](AUTO-ROUND-PROGRESSION-VERIFICATION.md) 取代；原图精度、原告警与专家方案保持。

# 原图精度标记、原专家流程与 R3 继续路径

2026-12-12。在本机原项目增量修改，保留其他未提交改动；没有提交、推送、新增或运行测试套件。本报告取代上轮独立精度面板、右上调查窗和机械访问门槛的实现说明。

## 已恢复的交互

- 删除右上 `storyRoundControl` 调查窗及隐藏旧告警的 CSS 覆盖。恢复原 `alertDockSheet`、`stageEvidenceCard`、`stageAlertStrip`、重开提示、专家推荐项和备选方案。
- R2 #4：使用原告警 / Codex 问询区域进入精度原图；修复记录返回后，仍由专家确认继续 R3。
- R3 #5：原编译告警锚定 #5 上方，保留 234 KB / 案例预算 192 KB、+42 KB、未上板等信息。螺旋视图空间较紧时，同一个告警采用紧凑读数，仍在 #5 正上方；其完整编译图在 Pass 中查看。
- R6 #9：恢复 Codex 主动询问“继续当前方向 / 推荐剪枝转核间调度”。三个工具是原问询区域里的可选证据入口；不要求逐个访问，工具返回也不等于拍板。
- R7 #10：保留原边界告警、v1→v3 收紧、回退重搜和保留错峰 Fork 的方案选择。专家选择保留错峰、增加小 Shape 直通与尾块适配后，才进入 R8。
- 告警关闭 / 收起 / 重开 / 持有提示、原卡片中的剪枝 / Fork 操作继续走原状态机。三个画布共用同一状态；没有新增另一个专家侧窗。

原 Composer 快捷行仅增加非决策轮次的“继续第 N 轮”按钮；关键四处由原专家问询推进。没有恢复会自动跨过精度核查的定时跳幕。

## 修改前 R3→R4 的实际路径与问题

开工时源码及上轮保留截图 [旧 R3](./screenshots/story-r3-1280.png) 显示，路径是：右上调查窗“定位编译容量 · Pass”→ 工具顶栏“沉淀禁区并继续”→ 返回后右上“记录 ≤2 槽规则，继续 R4”。

问题包括：禁用的继续按钮没有说明还缺什么；原 Codex 专家问询 / 推荐项被 CSS 隐藏，用户只能找新窗口；`passDecision` 从某些幕深链会预设为 `ub-ban`，另一些入口却为空，造成入口不同状态不同；已完成的工具记录没有独立、可恢复的处置标志；URL 不随轮次更新，刷新可能退回旧深链。普通关闭本来就不会记录，但界面没有清楚区分普通返回和明确记录。

## 现在从 R3 进入 R4

1. 在原 Codex 问询中点推荐项 **“核查 Pass 并记录两级流水 / ≤2 槽规则”**；也可从 #5 原编译告警打开 Pass。
2. 核查后，点工具顶栏 **“记录两级流水与剪枝规则，返回画布”**。普通关闭 / 返回不作记录，仍显示待核查。
3. 回到原 Codex 问询，点推荐项 **“确认两级流水与剪枝，继续第4轮（R4）”**。这一步才是专家确认并进入 R4，不需要猜顶部下一幕。

如果问询已收起，重开提示会明确写“#5 规则已记录 · 确认继续第4轮（R4）”。记录按 candidate/run/version/input 保存在当前浏览器页签，刷新 R3 可恢复，但不会自动批准继续；手动切幕 / 重播清除该记录。轮次同步到 URL，刷新保留当前轮次。

## 精度直接标在原 Graph

原 Structure / Instance canonical 节点、边、图元和相机仍是主舞台，没有新增节点、简化流程图、精度抽屉或独立全屏面板。轻量角标与描边分别显示通过、超差、未采集；qk_raw 的类型约束单独用警示角标 / 对应边表示。

| 原 canonical 对象 | 演算关联 | 故障状态 |
|---|---|---|
| QK Matmul | 舍入前 raw | 数值通过 |
| qk_raw | 送出 sent | 数值通过；类型链违例单列 |
| Scale + Bias / qk_scores | scores | 数值通过 |
| Row Max / qk_mi | max | 数值通过 |
| Exponential / qk_exp | exp | 首个数值超差，1/64 |
| BF16 Cast / qk_exp_bf16 | expBf16 | 按关联数组计算超差 |
| Row Sum / qk_li | sum | 按关联数组独立判定，本输入通过 |
| PV Matmul / qk_oi | oi | 8/32 超差；明确为块内中间输出 |
| 未覆盖对象、HB1 / 第二 H_TILE、其他工作项 | 无对应切片 | 未采集，不借用 HB0 数值 |

点击异常 Tensor，或点原工具栏“定位首个超差”，使用原下半部开放 Tensor 舞台 / Data Dump。实际、Golden、误差切换及单元读数来自同一数组；原源码入口内显示类型链与唯一故障注入 Diff。源图逻辑形状和缩小演算切片尺寸分别标示，原形变 / tiling 入口仍保留。

修复按钮无需先点击全部检查点，最终输出未采集也不构成机械门槛。点击“撤销提前舍入并复验”重新执行同 seed / 同输入生成路径，恢复 FP32 QK 中间链，保留 Ring 及算法原有 `qk_exp_bf16` Cast；原节点状态刷新，未采集仍未采集。记录处置返回后，原专家问询确认继续 R3。

演算 source ID 为 `precision-seed-42-v1`，同输入 Golden / 正常 / 故障链均由 `csa-precision-evidence.js` 生成；逐元素按 `abs(actual−Golden) <= 1e-4 + (1/128)*abs(Golden)` 判定，NaN/Inf 另列。修复后 qk_exp 0/64，qk_oi 0/32；单块归一化路径为 7/32→0/32。它不含完整 Merge、inverse-RoPE 或输出投影，完整算子最终输出仍未采集，历史 #4 的 1.9e-2 和 410 μs 不改成新测量。

长元数据收在简洁的“演算来源”入口，附生成依据链接。演算只在显式精度 context 下启用，没有写入真实 `registerDump`，普通 Runtime 不出现这些精度角标或故障数值。

## 实际浏览器走查

使用独立本机 Chrome headless 与 Playwright，没有操作用户原标签页，没有调用测试文件 / 测试套件。

- [主流程 34 条记录](./screenshots/precision-canonical-expert-walkthrough.json)：1440×900、1280×800，页面脚本错误 0。覆盖原 #4 告警、canonical 数值 / 类型区分、原 Tensor 实际 / Golden / Δ / 源码、无需逐点门槛的修复与返回、完整 R2→R3、Pass 关闭不记录 / 明确记录、刷新恢复、原推荐项确认 R4、R6 可选工具不拍板、专家剪枝到 R7、专家 Fork 到 R8、切幕重播。
- [三画布与独立入口 39 条记录](./screenshots/precision-canonical-canvases-standalone.json)：两档视口、原地形 / 螺旋 / 泳道的四处告警与问询，独立 Graph、Instance HB0 超差 / HB1 未采集、修复状态、独立返回；另外覆盖原持有提示、展开、从原告警卡明确剪枝 / Fork。页面脚本错误 0。
- [最终补查 11 条记录](./screenshots/precision-revision-final-smoke.json)：#5 三画布 × 两档全部位于节点上方；直接另一幕深链 R3、记录后刷新、确认到 R4；最后精度复验和来源链接。页面脚本错误 0。螺旋 #5 的紧凑锚点以这份最终几何记录为准，前一份三画布记录保留为收敛过程。

这些记录有重叠，不相加冒充互不重复的状态数。语法检查与 `git diff --check` 通过。原 Tensor 连续外框、tiling、KV 双来源与 SB 联动均保留；追加的 KV 统一策略和独立回归见 [KV 验证](../../PyPTO-Compute-Explorer-UI/docs/kv-unified-read-tensor-verification.md)。

## 代表截图

- [原 #4 告警 / 专家问询](./screenshots/original-precision-alert-1440.png)
- [原 Graph 故障角标](./screenshots/precision-original-graph-fault-1440.png)
- [QK 数值通过与类型链违例](./screenshots/precision-original-qk-type-1280.png)
- [开放 Tensor 数值舞台：首个超差](./screenshots/precision-original-tensor-fault-1440.png)
- [原舞台源码差异](./screenshots/precision-original-tensor-source-1280.png)
- [修复后原图与数值](./screenshots/precision-original-graph-fixed-1440.png)
- [Instance HB0 / HB1 覆盖边界](./screenshots/precision-original-instance-fault-1280.png)
- [R3 待核查](./screenshots/r3-original-expert-pending-1280.png) / [已记录等待专家确认](./screenshots/r3-original-expert-recorded-1280.png) / [继续到 R4](./screenshots/r4-original-expert-continued-1280.png)
- [#5 螺旋视图上方锚点](./screenshots/original-alert-r3-bullseye-spiral-1280.png)
- [R6 原 Codex 推荐方案](./screenshots/original-alert-r6-landscape-1440.png)
- [R7 原边界与 Fork 方案](./screenshots/r7-original-boundary-expert-1280.png)

## 预览与范围

- [完整开场](http://127.0.0.1:4186/Design/full-stroy/v2/)
- [R2 原图精度入口](http://127.0.0.1:4186/Design/full-stroy/v2/?act=2&round=2)
- [R3 Pass / 第4轮入口](http://127.0.0.1:4186/Design/full-stroy/v2/?act=2&round=3)
- [R6 原专家问询](http://127.0.0.1:4186/Design/full-stroy/v2/?act=3&round=6)
- [普通 Compute Explorer](http://127.0.0.1:4186/Design/PyPTO-Compute-Explorer-UI/csa.html?view=graph)

服务沿用本机原 `Design/full-stroy/server.js`，PORT=4186。未动 FullStory1.0、Deck、锁文件或目录外项目，未提交推送。收尾 Git 中另有未跟踪的 `Design/csa-kv-read-explainer/`，本轮未改动或纳入交付。源码与前序证据保留；在已有修改上，仅增量扩展共享 Tensor 舞台、Explorer 薄入口、Instance 索引更新通知及现有故事告警 / 专家操作。

边界仍是：主线耗时来自 data.js 场景记录，#4 精度为可控缩小演算；没有新设备性能复测，没有完整算子 Golden Dump，也没有按候选匹配的新跨核设备证据。Pass / Perf Lane 仍传递 context 而不宣称已自动绑定候选原始采集；这些缺口没有被页面演示包装成已完成的工程验证。
