# 原版专家操作恢复核对（2026-12-12）

本次只修改 v2 app.js / story-flow.js 与本目录维护文档，在现有未提交改动上最小恢复；没有改 Compute Explorer、精度原图、开放 Tensor 舞台、KV 索引、其他目录，没有提交或推送。未新增或运行测试套件。

## 原版本来源与精确对照

来源是 Git `e500a962:Design/full-stroy/v2/app.js`（当前 HEAD `0cd1625d` 的对应文件也相同），并直接查看用户图二 `/Users/songchenfei/Library/Application Support/orca/agent-session-attachments/deb20bc3-f098-4b0b-837d-5e2363c222e8/orca-paste-1797054612477-e81fe849-093c-4450-9a45-119e2f389186.png` 核对 #5 原标题、两个选项、输入、跳过 / 发送和告警。

`screenshots/expert-original-source-comparison.json` 保存逐字段结果：原 #5/#9/#10 配置的 15 个文本字段全部精确一致；renderAlertDock 完整函数与原版相同；自定义发送函数完整相同；原选项处理函数在去除明确列出的轮次调度适配后完全相同。未以截图观感代替源码对照。

仅保留的调度适配是：原 act 分发对应当前 R3/R6/R7，原章节跳转分别接入 confirm(4/7/8)，以保留自动推进和主动暂停；#5 推荐动作额外保留专家已选择 UB 禁区的状态以跨幕传递。原两选项内部状态、反馈、审计与契约 / Fork 顺序没有另写一套。

| 位置 | 恢复的原文字 | 原点击行为与当前验证 |
|---|---|---|
| #5 标题 | #5 编译期内存越界被拦截，你想如何处理？ | 原问询呈现，无 Pass 前置或二次确认。 |
| #5 选项 1 | 保持三级预取思路，尝试调小分块继续 | 记录 smaller-tile，显示原反馈“已记录：保持三级预取思路，尝试调小分块。”；仍留 R3。 |
| #5 选项 2 | 沉淀 UB 内存禁区（≤2 槽位），继续演进 | 直接沉淀原 rx-1 规则；进入 R4 后自动 R5/R6。无需打开 Pass，工具请求数 0。 |
| #9 标题 | #6 / #8 / #9 连续停滞，你想如何继续实验？ | 删除新增三工具快捷行，保留原告警入口与专家问询。 |
| #9 选项 1 | 维持当前方向，不演进 | keep-incore，收起问询 / 告警，进入原持有状态，保持 R6。 |
| #9 选项 2 | 当前优化方向剪枝，转向核间调度优化 | 原“专家拍板 · 停滞反证”审计，直接进入 R7，无访问工具门槛。 |
| #10 标题 | #10 触发边界泛化告警，收紧为 v3（≤ +2.0%）后如何继续？ | 原问询，删除新增泛化工具行。 |
| #10 选项 1 | 回退 #3 / #9 保守重搜，放弃 #10 核间方案 | 按原顺序收紧 v3，再设 gate/fork 已查看与 rollback-base，留在 R7 持有。 |
| #10 选项 2 | 保留 #10 24核收益，Fork t_dim≤4 快路径 | 原专家拍板 / Fork，进入 R8；实际记录契约由 v1 到 v3，R8 停止。 |

三处输入均为原“填写其他优化方向...”，保留原跳过 / 发送。自定义发送仅记录方向、更新原反馈，不代替选择；跳过只收起，可原入口重开。原持有告警里的“剪枝并转核间调度” / “收紧 v3 并 Fork 快路径”仍调用同一原推荐动作。

#5 告警保持“编译期 UB 越界拦截”、需求 234 KB、案例预算 192 KB、+42 KB、P36 文案，仍位于 #5 正上方；没有把预算改称芯片上限。Pass 链接仍可选，普通关闭不决定方向；工具原“沉淀禁区并继续”明确执行同一推荐动作。非精度工具的原“采纳证据并继续”及 pendingRefutation / 检查器返回行为也恢复，原工具关闭不作拍板。

## #4 两个不同操作

第一项“在原计算图诊断精度，核查 Tensor 与源码”：只打开已完成的原 Graph / canonical 数值标记和下置 Tensor 调查，普通关闭仍留 R2。没有重建精度面板。

第二项“采用推荐处置：保留 Ring，撤销提前舍入并回退 #2，继续演进”：直接记录专家处置与规则，继续 R3；本轮浏览器该分支 Compute / Pass 工具请求数 0。记录原文明确“未执行设备精度复验或性能复测”，不写修复后 Golden 通过，不创建新性能读数、不新增候选。保留原有 qk_exp_bf16 Cast。若用户已主动暂停则先保存决定，恢复播放才进入 R3，仍不要求再选一次方案。

## 浏览器证据与入口

[完整开场](http://127.0.0.1:4186/Design/full-stroy/v2/) · [#4 两项](http://127.0.0.1:4186/Design/full-stroy/v2/?act=2&round=2) · [#5 原问询](http://127.0.0.1:4186/Design/full-stroy/v2/?act=2&round=3) · [R6 原问询](http://127.0.0.1:4186/Design/full-stroy/v2/?act=3&round=6) · [R7 原问询](http://127.0.0.1:4186/Design/full-stroy/v2/?act=4&round=7)。4186 服务保持运行。

`screenshots/expert-original-restore-walkthrough.json`：22 项实际点击记录，独立 headless Chrome，1440×1000，页面异常 0；覆盖 #4 两项与工具关闭、#5 两项与自定义发送、Pass 可选进入 / 关闭 / 原采用动作、R6/R7 全部选项与自定义发送 / 原告警确认、R8 停止与重播自动到 R2、主动暂停时直接处置与恢复。推荐分支没有请求 Compute / Pass 页面，精度直接处置日志只记录动作。

`screenshots/expert-original-skip-1280.json`：1280×960 四个专家轮次的跳过 / 原入口重开，新增工具行数均为 0。代表截图：

- `expert-restore-r2-two-actions-1440.png`、`expert-restore-r2-graph-1440.png`：诊断与直接处置两个不同入口、原 Graph。
- `expert-restore-r3-original-1440.png`：与用户图二逐项匹配的 #5 原问询和原编译告警。
- `expert-restore-r6-original-1440.png`、`expert-restore-r7-original-1440.png`、`expert-restore-r8-original-1440.png`：原专家文案、推荐行为和终态。
- `expert-restore-r2-1280.png`、`expert-restore-r3-1280.png`、`expert-restore-r6-1280.png`、`expert-restore-r7-1280.png`：窄视口原操作区。

app.js / story-flow.js 语法检查与目标 diff 空白检查通过。本轮未重复全部三画布 / standalone / KV 索引组合，相关实现未改；旧验证报告中 Pass 核查前置、工具记录后再确认等描述已被本次明确撤销。全部性能及原诊断数值仍是既有场景记录，不是本轮设备新测。
