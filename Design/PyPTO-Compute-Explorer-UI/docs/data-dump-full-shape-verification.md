# Data Dump 完整形状与画布核对（2026-12-12）

本轮只增量修改 Compute Explorer，以及 full-stroy/v2 的精度上下文桥接和维护文档。保留开工时已有修改；未提交、推送或改动 Deck、1.0、并行 Design、csa-kv-read-explainer。预览仍为 4186。以下数值是 CPU 完整形状计算示例，不是设备 Dump；完整算子最终输出、HB1、其他 SB 仍未采集。

## 参考功能与继承

已实际读取用户截图，并通过 curl 成功读取[参考 HTML](https://yinyucheng0601.github.io/compute-graph-viewer/code%20recovery/index.html)及其 [src/app.js](https://yinyucheng0601.github.io/compute-graph-viewer/code%20recovery/src/app.js)。web 工具返回 Internal Error，本地指定 repo 镜像目录不存在；实际 URL 可访问，并非页面不存在。HTML SHA-256：`51c708bb0c849e1ca351010cafd93ff5015301ff98bcd06ea18db20dee04d231`；app.js：`ebaf0f9d2cd297c62744ac8e3d8041bc1494d912776799680c2d17765463ae43`。

| 参考页实际能力 / 语义 | 当前继承方式 |
|---|---|
| fmapA1 的固定 NCHW 样本：N=1、C=16、H=W=8；按 channel 取 8×8 | 二维矩阵按真实行列分成最多 8×8 的显示窗口；高维 payload 才提供行轴、列轴和其余轴坐标，无虚构 channel |
| MIN / MAX / MEAN / STD DEV；有限数参与，STD 为总体标准差 | 普通与精度入口共用同一实现；整个 Tensor / 当前区域可选；无有限值显示 — |
| ZEROS / NANS / INFS 单列 | 三种模式同步更新；精确零（含负零）、NaN、正负 Inf 分别计数；全零、常数、全非有限值均明确表达 |
| 零中心、负蓝 / 正暖色热图，maxAbs 归一化 | 复用参考色阶数学映射，明确负端 / 0 / 正端与当前范围；非负 exp 只使用正侧，Delta 自然有正负；! 角标和轮廓独立表示超差 |
| H/W 标尺及选中格 | 全局行列标尺、页码、首末坐标；选择/悬停/聚焦提供未舍入的 Actual、Golden、Delta、允许误差与存储偏移 |
| 通道上/下与 select；单元格点击检查 | 行列上下页与统一自定义下拉；额外支持方向键、PageUp/Down、Home/End；首个/下个异常与最大绝对差跳转 |
| 体积切片及 Logical / Physical / Source / Transform 检查 | 复用原 Tensor 的形变舞台、全框比例尺、双向映射及按需源码；不把 NC1HWC0 身份移植到二维 Tensor。真实导入按 shape/strides/offset/origin 读值 |
| Data Dump / LoadData3D Animation 切换、Animate 入口 | 沿用原“形变与结构 / Data Dump”切换和追溯选中区域；原 QK/PV、KV 索引动画保留，不生成 KV 设备值 |
| 参考页单元值仅 toFixed(2)，Dump 本身没有专用方向键监听 | 当前补充完整精度读数与键盘操作；不宣称参考页原已有这些增强 |

参考 stats 处理全非有限值时返回 0；当前改为 —，避免将未知统计误作真实 0。普通数学样本明确标为“完整形状数学示例 · 非设备 Dump；不代表算子实际计算”。精度与普通入口均由 `csa-tensor-dump.js` 呈现，没有独立精度面板。

## 数值模型和真实覆盖

按 `decode_sparse_attn_csa.py` 快照 L221–304 和 canonical 模型核对：Q [32,512]；共享 KV [128,512]；QK raw/scores/exp [32,128]；mi/li [32,1]；exp BF16 Cast [32,128]；PV oi [32,512]；每次 H_TILE 存储 [16,512] 或 [16,1]。Q_flat [64,512] 的另一个 HB 没有生成数据。

固定来源 ID `precision-seed-43-full-v2`，LCG seed43，BF16 最近偶数舍入生成全部 Q/KV 元素。当前有效 SB0 bias [1,128] 为零并广播，示例 scale=1/√512；PV 的 V 就是同一完整 KV，绝不是前 8 列或独立小矩阵。Golden 使用双精度数学路径，正常/故障使用逐操作 FP32；唯一故障是 raw 送出前额外 BF16 舍入。原算法的 exp BF16 Cast 在每条路径都保留。没有重复、插值或补零扩展旧 4×16 数组。

选择 seed43 的原因公开保留：seed42 改成真实全形状、有效 bias=0 后，正常 PV 有 1 个元素因 exp BF16 Cast 的舍入边界而超差；seed43 正常整链为 0 超差，故障自然传播。未修改容差或输出。旧 `precision-seed-42-v1` 的 4×16、1/64、8/32、7/32 是历史小模型结果，旧截图保留但不作当前证据。

| canonical 数据 | 元素数 | 故障超差 | 恢复 FP32 后超差 |
|---|---:|---:|---:|
| Q / KV | 16384 / 65536 | 0 / 0 | 0 / 0 |
| raw 舍入前 / 送出 / scores | 各 4096 | 各 0 | 各 0 |
| mi | 32 | 0 | 0 |
| exp | 4096 | 132 | 0 |
| li | 32 | 1 | 0 |
| exp_bf16 | 4096 | 183 | 0 |
| oi（未归一化） | 16384 | 4821 | 0 |
| 仅供数学参考的块归一化输出 | 16384 | 4109 | 0 |
| 完整算子输出 | 未采集 | 未知 | 未知 |

首个超差阶段由数组计算为 Exponential / qk_exp，首个坐标 [1,113]（线性 241）；Actual=0.5884107947349548，Golden=0.5939608…，完整值见证据。qk_exp 最大绝对差位置 [22,39]（2855），最大容差比位置 [5,91]（731），两者不混称。qk_oi 首异常 [0,13]；最大绝对差 [12,285]（6429），最大容差比 [16,361]（8553）。

判定仍为 `abs(Actual−Golden) <= 1e-4 + (1/128)*abs(Golden)`，任一侧 NaN/Inf 判失败；统计的非有限值计数按当前模式数组单独计算。修复不更换输入，重新生成相同 seed43 链；图角标、当前窗口和统计刷新。返回宿主记录的是 qk_oi 块内中间证据，保留 Ring，不宣布完整算子或设备精度通过，也不产生性能复测。

HB0 两个 H_TILE 段分别取同一完整数组 0..15 / 16..31 行，保持全局行号；HB1 / 其他 SB / 工作项没有借用当前数组。精度来源不注册到真实 Dump。普通未载入 KV 保持待载入，索引样本只用于映射机制。

数值证据：[dump-full-numeric-evidence.json](../screenshots/tensor/dump-full-numeric-evidence.json)。

## 导入接口和坐标

`PtoCsaTensorStage.registerDump(key, {values, golden?, shape, strides?, offset?, origin?, axes?, source?, atol?, rtol?})`：shape 为 payload 实际逻辑形状；默认连续行主序，也支持带 padding / 负 stride 的合法存储范围。offset 为存储起点，origin 为各轴全局坐标起点；不会把任意 Tensor 固定解释成 batch×block×64。缺 Golden 时只显示 Actual 并检查非有限值，Golden/Delta 禁用。

旧调用不提供 shape 时仍接受原 640 数值及更多存储值，明确为“2×5 个 8×8 切片，不代表完整 Tensor”；更多值必须提供 shape 才能浏览，旧坐标只覆盖前 640 值。统计选项也称“全部已载入切片”，不冒充全 Tensor。形状与原 Graph 不一致、或旧切片无可靠绑定时，不推测其坐标到形变的映射。

## Graph 画布与复用依据

已读取 `pto-design-system`、项目 `.agents/skills/ai-infra-investigation`、`design-spatial-systems-ui` 和 `ai-infra-glyphs` 及相关呈现/画布/控件规范。

- 保留原 ide-frame、graph 工作台与原有下置 Tensor 舞台；暗色主题、视角主顶栏、pane 数量均为既有已确认结构，没有新增 shell、卡片化顶栏或右 Inspector。
- 按 catalog 路由读取 AI Infra `patterns/paged-attention-graph/README.md`、真实入口 `Design/Toolkit Studio/graph-style-preview.html` 及 CSS/JS。复用其 `graph-zoom-dock`：右下 28px、组内 gap 2px、padding 8px、36px 按钮、44px 读数宽度与 Fit 分组；图标按 Spatial 规范使用 18px 同笔画 SVG。移入当前 viewport 是为了在下置舞台展开时仍贴近可用画布边缘。
- 控件材质直接复用项目 `assets/ai-infra/liquid-glass.js/css` 的 control 预设、`kf-pa-map__tools` 组和统一 tooltip；未复制旧 Pattern 的边框/私有模糊材质。浏览器核对真实 SVG backdrop filter、0px border、36px 按钮。
- 删除原 `.viz2-instance-toolbar`、常驻 summary 和该行“在因果泳道中查看”按钮，viewport 从 parent 顶部 0px 开始，无说明行残留高度。Instance 范围/计算流/存储布局按钮保持按任务分组，左下浮动；因果泳道入口在选中 Tensor 的已有按需操作行中。
- Tensor / OP renderer 未重画：保留 `PtoTensorRoleGlyph`、官方 VisualSystem / PtoOpIcons。文件 SHA-256 仍与正式分发清单一致：visual-system `dfe3ce4b…eee8`，op-icons `a2d430dc…4408`。
- Fit 按当前可见 viewport 的真实宽高计算，预留缩放操作安全区；舞台打开/关闭和存储布局均实际适配。精度入口只在初始化/明确“定位”时使用 0.9 相机倍率；手动缩放后切换数值模式保持倍率，切换 Structure/Instance 继续保留手动倍率。普通 Graph 不被强制成 90%。
- 本次为既有 Pattern/舞台的增量适配，未创建新视觉预览或引入新共享 token；热图色阶和异常标记属于数据编码例外。边框仅用于数据网格/超差、焦点或既有必要控件；未增加装饰性卡片/侧色带。

## 实际检查范围与证据

未新增或运行测试套件。静态项目没有 package 构建脚本；执行 JS 语法检查、`git diff --check`、独立 CPU 数值生成核对和独立 headless Chrome + Playwright 浏览器走查，未连接用户已有浏览器或标签页。

主走查记录：[57 条浏览器记录](../screenshots/tensor/dump-full-browser-evidence.json)。覆盖 1440×900 / 1280×800，独立 / 真实 fullstory iframe 入口：

- qk_exp 全量 4096，首区 0..7×0..7 和末区 24..31×120..127；页码 4/4、16/16；全 Tensor 与当前 64 元素统计；qk_oi 16384、mi32、bias128。
- Actual / Golden / Delta 统计与色阶；非负 exp 不生成负值，Delta 有双向颜色；悬停/选择完整精度；首个/下个异常、最大绝对差；方向键、PageUp/Down、Home/End；未发现单元格或页面水平溢出。
- 修复同输入；HB1 未采集；嵌入修复返回保留专家等待，审计记录 4821/16384→0/16384，不自动代替专家确认。
- 普通入口数学样本；3×10、stride[12,1]、offset1、origin[10,20] 的导入与边缘 3×2；NaN/±Inf/零；全非有限值、全零常数、多轴选择和无 Golden、旧切片兼容。
- 普通未载入 KV 的待载入状态与原索引形变：原映射 key 和 192 个逻辑格仍在；本轮未重跑此前所有 KV 场景或全部 tiling 路径。

画布补查：[控件与 Fit 记录](../screenshots/tensor/dump-graph-controls-evidence.json)，含两尺寸×独立/嵌入、Structure / Instance 计算流 / 存储布局、舞台展开 Fit / 全画布 Fit / zoom / 手动倍率转视图。实际 Fit 后节点均在当前画布内；说明行 DOM 为 0，viewport 顶部空隙 0；初始精度读数 90%、transform scale(0.9)、关键异常可见；手动放大读数 113%（实际 1.125）在切换视图后保留。浏览器页面错误为 0。

补查见 [首末向量 / H_TILE / SB / 普通嵌入 / 负 stride](../screenshots/tensor/dump-final-targeted-evidence.json) 和 [8×8 完整可见范围](../screenshots/tensor/dump-visible-window-evidence.json)。后者实际测量两档嵌入页面，末行位于舞台与视口内，单元文字没有竖向溢出。

主流程代表路径与截图另见 [dump-preserved-expert-evidence.json](../screenshots/tensor/dump-preserved-expert-evidence.json)：原 R2 专家等待、推荐处置至 R3、原 UB 推荐确认后 R4/R5 自动到 R6；不代表遍历全部专家分支。

截图：

- [删除说明行/调整缩放前](../screenshots/tensor/dump-before-graph-controls-1440.png)
- [完整 Dump 与 90% 入口 · 1440](../screenshots/tensor/dump-full-entry-1440.png)、[1280](../screenshots/tensor/dump-full-entry-1280.png)
- [全尺寸末区 · 1440](../screenshots/tensor/dump-full-last-1440.png)、[1280](../screenshots/tensor/dump-full-last-1280.png)
- [Delta 双色 · 1280](../screenshots/tensor/dump-full-delta-1280.png)
- [嵌入入口 · 1440](../screenshots/tensor/dump-full-embed-1440.png)、[1280](../screenshots/tensor/dump-full-embed-1280.png)
- [Instance · 1280](../screenshots/tensor/dump-full-instance-1280.png)、[修复 qk_oi · 1280](../screenshots/tensor/dump-full-fixed-1280.png)
- [舞台展开 Fit · 1280](../screenshots/tensor/graph-controls-standalone-1280-fit.png)、[存储布局 Fit · 嵌入 1280](../screenshots/tensor/graph-controls-embed-1280-tiers.png)、[全画布 Fit · 1440](../screenshots/tensor/graph-controls-standalone-1440-full.png)
- [普通嵌入与负 stride](../screenshots/tensor/dump-ordinary-embed-1280.png)
- [真实坐标/stride 导入核对](../screenshots/tensor/dump-import-strides-1280.png)、[KV 原形变保留](../screenshots/tensor/dump-preserved-kv-1280.png)

未采集或未验证：设备真实结果与性能、完整算子最终输出、其他 HB/SB 的数值、非 Chromium 光学回退、全部专家和 KV 分支。本轮不以数学示例宣称这些项目通过。
