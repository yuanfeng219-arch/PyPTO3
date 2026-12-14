# 调查故事落地与浏览器验证

> 2026-12-12 更新：本文保留早期 4×16 / seed42 / 7/32 的流程与截图记录，相关小尺寸数值仅为历史。当前实现已改为 canonical 全尺寸 seed43，qk_exp 132/4096、qk_oi 4821/16384，修复分别为 0/4096、0/16384；实际模型、功能继承与新截图以 [完整形状验证](../../PyPTO-Compute-Explorer-UI/docs/data-dump-full-shape-verification.md) 为准。原专家文案、操作、自动轮次及告警不因本轮改造改变。

> 历史记录（2026-12-11）。其中独立精度面板、右上调查卡、机械检查点 / 工具访问门槛已于 2026-12-12 撤销；当前实现与新证据见 [原图与专家流程修订](./PRECISION-GRAPH-EXPERT-REVISION.md)。

2026-12-11。修改限制在 `full-stroy/v2` 与 `PyPTO-Compute-Explorer-UI`；没有提交或推送。完整维护脚本见 [逐轮故事脚本](./INVESTIGATION-STORY-SCRIPT.md)。

## 实际完成

保留五幕、R0–R8、#0–#11 和原有父子因果，改为逐轮明确继续。R2 #4 的精度调查、R3 #5 的 Pass 规则、R6 #9 的三工具核查与停滞决策、R7 #10 的两项泛化修复，都能返回画布并留下处置记录，作为后续轮次依据。R8 对照 #0/#10/#11，按 v3 门禁选中 #11，而不是因 #10 最快就替代全部验收。

精度入口携带 candidate/run/version/input/workItem/tensor/reference 等统一上下文，进入 Compute Explorer Graph / Runtime 的独立调查舞台。普通 Runtime 未传 storyContext 时不挂载该舞台；未调用或覆盖真实 `registerDump`。Golden、正常、故障三条数值链共用固定输入，逐元素按 atol+rtol×abs(Golden) 判定，NaN/Inf 单列。故障块输出 7/32 超差，撤销 QK 送出前提前 BF16 舍入后为 0/32；保留 Ring 及算法原有 qk_exp_bf16 Cast。qk_oi 明确标为块内中间输出，完整算子输出保持未采集。

#4 的历史耗时 410 μs、maxRelErr 1.9e-2 均未改写成新测量。历史根因保持待核查，提前舍入是可控演算的唯一故障；不再混用 BF16/FP16、指数溢出与分母下溢等矛盾结论。#7 在 v1 低裕度通过，v3 收紧后失效；图元着色和契约影响表保持该历史。

为避免旧告警卡与新调查卡相互遮挡，当前流程只显示一个调查入口卡；既有画布、SVG 图元、视图选择、Inspector、工具和 Composer 保留。早期约束抽屉保留契约阈值调整控件，隐藏写死的终态候选图，不提前泄露后续读数。

## 验证方式与记录

没有新增或运行测试套件。使用本机独立 Chrome headless 与 Playwright 做页面视觉走查和截图，没有操作用户已有标签页。

- [最终完整走查](./screenshots/story-final-walkthrough.json)：54 条记录，1440×900 与 1280×800，脚本错误 0。覆盖 R0→R8、精度全部检查点与修复/返回、Pass 进入/返回与继续门槛、Assignment/Pipeline/Perf Lane 分别进入/返回、泛化两项修复、#0/#10/#11 对照、关闭后重播。R2 之后才出现 R3；R7 不出现 #11；R8 当前选中 #11。
- [独立精度与重播](./screenshots/story-standalone-replay.json)：10 条记录，两个视口，脚本错误 0。覆盖独立工具相同上下文、收起看原图/恢复调查、同输入修复、返回 R2、关闭后切幕/重播及新调查恢复故障初态。全屏工具用返回按钮关闭后切幕，没有强制点击遮罩后方控件。
- [独立泛化与约束抽屉](./screenshots/story-generalization-standalone-contract.json)：6 条记录，两个视口，脚本错误 0。覆盖两项修复返回 R7、继续到 R8，及早期约束抽屉隐藏未来候选图、保留阈值按钮。
- 首次开场至 R8 的早期走查另存 [初轮记录](./screenshots/story-browser-walkthrough.json)，包含开场发送需求与确认契约。该记录早于最终门槛与文案收敛，以最终三份记录为准，不将这些记录相加冒充互不重叠的覆盖状态。
- [约束步进补查](./screenshots/story-contract-step.json)：v1 泛化上限从 +10% 下调一格为 +9.9%，不因旧控件最大值跳到 +8%，也不再因上限大于 +5% 而关闭门禁。
- 所有新增/修改 JavaScript 语法检查与 `git diff --check` 通过。静态页面没有独立构建步骤。

## 保留已有 Tensor / KV / SB

开工已有的七个未提交实现文件，本轮没有编辑：csa-explorer、csa-instance-graph、csa-qk-pipeline-instance、csa-qk-pipeline、csa-structure-graph、csa-tensor-stage 及其 CSS。已有三份 Tensor/KV 报告和 continuous/kv-context 截图全部保留。

最终浏览器走查另外覆盖普通 Compute Explorer 的 standalone/embed 两种入口 × 1280/1440：qk_kv、qk_raw、qk_oi 舞台都能打开，均有三张连续矩阵；qk_kv 切换 SB0/SB1 保留双来源、窗口与压缩选择语义，缺少逐槽索引仍显示等待索引。普通入口调查节点数量为 0，没有将注入演算写入普通 Dump。

本轮不重复上轮的全部 Tensor/Op/Pipe 配置排列；既有完整覆盖的来源仍是 Compute Explorer [KV 阅读上下文](../../PyPTO-Compute-Explorer-UI/docs/kv-reading-context-verification.md) 和 [连续矩阵全覆盖](../../PyPTO-Compute-Explorer-UI/docs/tensor-stage-continuous-all-verification.md)。本轮只对保留项做代表性页面回归，不声称重新跑过那两份报告中的全部状态。

## 代表截图

- [开场验收范围，1440](./screenshots/story-opening-1440.png)
- [R2 暂停精度调查，1440](./screenshots/story-r2-1440.png)
- [故障块输出 7/32 超差，1440](./screenshots/story-precision-fault-1440.png)
- [同输入修复 0/32，1440](./screenshots/story-precision-fixed-1440.png)
- [Pass 调查，1280](./screenshots/story-pass-1280.png)
- [Assignment 停滞调查，1280](./screenshots/story-stagnation-assignment-1280.png)
- [小 Shape / 尾块分别处置，1280](./screenshots/story-generalization-1280.png)
- [R8 收敛，1440](./screenshots/story-r8-1440.png)
- [#0/#10/#11 对照，1440](./screenshots/story-compare-0-10-11-1440.png)
- [原有 KV/SB 舞台，1280](./screenshots/story-preserved-kv-1280-standalone.png)
- [独立精度入口修复，1280](./screenshots/story-precision-standalone-fixed-1280.png)

## 预览

本机 HTTP 服务运行于 `127.0.0.1:4186`，站点根目录为 PyPTO3；实际入口：

- [完整开场](http://127.0.0.1:4186/Design/full-stroy/v2/)
- [直接到 R2 精度暂停点](http://127.0.0.1:4186/Design/full-stroy/v2/?act=2&round=2)
- [直接到 R7 泛化调查](http://127.0.0.1:4186/Design/full-stroy/v2/?act=4)
- [普通 Compute Explorer](http://127.0.0.1:4186/Design/PyPTO-Compute-Explorer-UI/csa.html?view=graph)

独立调查入口通过工具页右上角“在完整版中打开”进入，保留完整 URL context；精度完成后返回 R2，泛化完成后返回 R7，不提前跳到后续轮次。若服务停掉，使用原有 `Design/full-stroy/server.js` 以 PORT=4186 启动即可，无需安装依赖。

## 证据边界与仍待接入项

主故事仍为 data.js 场景记录；本次没有完整设备 Golden、性能复测、历史 #4 真实中间 Dump、候选 #9 的全量匹配跨核 trace，也没有核实芯片物理容量。新增数值演算是小规模单块路径，完整算子输出仍未采集，不把演算通过当作设备通过。

Pass 和 Perf Lane 复用原工具并传入统一 context，但这些工具尚未具备由候选/run/version 自动检索和绑定对应设备采集的接口；Compute Explorer 的现有工程视图也不自动等同于该候选的数据。页面上下文条明确显示这一边界，停滞跨核结论保留为历史场景解释及后续假设。要完成真实工程闭环，下一步应接入按上下文匹配的编译版本、输入哈希、设备中间 Dump 和跨核事件证据；这些缺口不阻止本次故事交互与可复现故障注入演算落地。
