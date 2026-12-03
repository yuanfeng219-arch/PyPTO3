# PyPTO Compute Explorer 创新先锋申请材料 · 逐页图文清单（10页精简重构版）

本目录包含面向部门级「创新先锋」评选的双重交付物：
1. **原生可编辑 PowerPoint**：`PyPTO-Compute-Explorer-创新先锋申请材料.pptx`（16:9 宽屏，所有文字、表格、逻辑图与架构图均为 PowerPoint 原生可编辑元素，双击即可修改）；
2. **HTML 离线演示版**：`index.html`（10 页 16:9，支持 `file://` 直接打开、全屏演示 `F`、一键隐藏配图指引、16:9 横向打印导出 PDF）；
3. **高清实拍截图**：`screenshots/`（全部基于 `1440×900 @2x` Retina 分辨率采集自真实原型 `index.html` 与 `csa.html`）。

---

## 一、新版 10 页逐页结构与配图对应表

| 页码 | 主大标题（纯中文） | 子标题 / 模块 | 核心论点（Action Title） | 对应配图 / 原生图示 |
| :---: | :--- | :--- | :--- | :--- |
| **01** | `名称：一种面向昇腾算子的跨层计算分析、参数推演与性能诊断方法及系统` | 封面页 | 专利风格命名，聚焦三视角表达、多层级下钻、参数推演与静动态对比诊断 | 主图：`screenshots/08-csa-pipeline-diagnostic.png`<br>辅图：`screenshots/09-pa-pipeline-intra.png`、`screenshots/11-pa-param-after.png` |
| **02** | `背景和问题/动机` | 背景 | 融合算子复杂化、PyPTO 自动转换调度与 Agent 降门槛叠加，导致算子生成与执行进一步黑盒化 | 原生矢量《算子黑盒化传导逻辑图》（已移除算力 TCO 卡并迁至第 10 页） |
| **03** | `背景和问题/动机` | 用户痛点和挑战 | 代码越来越容易获得，计算却仍然难以理解——融合 P03 核心痛点，拆解四大研发断点 | 原生矢量《传统割裂调优链路图》 |
| **04** | `解决方法思路` | 方案概述与目标用户 | 同一次计算、三种观察视角、跨硬件层级连续理解（融合 P11 体系与三类目标用户及对比表） | 原生结构化《三视角 + 三硬件层级》图示 + 对比表 |
| **05** | `解决方法思路` | **创新性 1** · 三视角原生表达 | 以昇腾硬件原生机制为设计语言，三视角同源联动让硬件特性、编程接口与算法逻辑同时可感 | `screenshots/01-pa-graph.png`<br>`screenshots/02-pa-assignment.png`<br>`screenshots/03-pa-pipeline.png` |
| **06** | `解决方法思路` | **创新性 2** · 多层级连续下钻 | 支持跨硬件层级一键下钻：以 Pipeline 为例，贯通“核间流水调度”与“核内流水分配” | 左（核间）：`screenshots/03-pa-pipeline.png`<br>右（核内）：`screenshots/09-pa-pipeline-intra.png` |
| **07** | `解决方法思路` | **创新性 3** · 参数可推演体验 | 接入真实参数实时联动，免重编预演计算组织变化（SeqLen 3072 → 1153 实时重排 + CSA 策略推演） | 左（调整前）：`screenshots/10-pa-param-before.png`<br>右（调整后）：`screenshots/11-pa-param-after.png` |
| **08** | `解决方法思路` | **创新性 4** · 静态与上板实测对比 | 静态编译排布与 72 核上板实测 Trace 同屏对比，一屏锁定 2.20× 奇偶失衡与 ~37% 优化空间 | 左主图：`screenshots/08-csa-pipeline-diagnostic.png`<br>右上：`screenshots/05-csa-assignment-source.png`<br>右下：`screenshots/06-csa-assignment-balanced.png` |
| **09** | `解决方法思路` | 技术原理 | 四层解耦技术架构：精准支撑三视角表达、多层级下钻、参数推演与静动态对比 | 原生矢量《四层解耦技术架构图》+ 3 张工程特性卡 |
| **10** | `商业价值` | 算力降本与产业前景 | 工具链效率直接撬动算力 TCO（单卡利用率折损 20%–40% 挽回），兼顾研发提效、生态扩张与专利沉淀 | 顶部深蓝算力 TCO 主横幅 + 下方 3 列商业价值卡 |

---

## 二、全部高清实拍截图清单（`screenshots/`）

| 文件名 | 采集来源与场景 | 画面核心看点 | 使用页码 |
| :--- | :--- | :--- | :---: |
| `01-pa-graph.png` | `index.html` · Paged Attention · Graph | QKV 准备 → Cache Append → QK Matmul → Online Softmax → PV Matmul → Output 完整计算主链与同步事件 | 第 5 页 |
| `02-pa-assignment.png` | `index.html` · Paged Attention · Assignment | 16 Batch × 8 KV Head = 128 Tasks 空间化映射到 24 个昇腾执行块（Block 00–23） | 第 5 页 |
| `03-pa-pipeline.png` | `index.html` · Paged Attention · Pipeline（宏观核间） | 24 执行块 Phase0 预处理、SYNCALL 全局同步与 Attention 多 Stack 核间流水推进 | 第 5、6 页 |
| `05-csa-assignment-source.png` | `csa.html` · DeepSeek V4 CSA · Assignment（源码行主序） | 24 核组「偶轻奇重」负载失衡：偶数核组 378–508 μs，奇数核组 783–830 μs，2.20× 极差 | 第 8 页 |
| `06-csa-assignment-balanced.png` | `csa.html` · DeepSeek V4 CSA · Assignment（先CMP后SB0） | 一键切换排布策略后的静态推演：24 核组负载均衡收敛至 ~609–646 μs | 第 8 页 |
| `08-csa-pipeline-diagnostic.png` | `csa.html` · DeepSeek V4 CSA · Pipeline（72 核实测+三步诊断） | 展开右上角「诊断 & Diff (3)」：1219 μs 占整层 25.3%，三步定位直修预计省 ~445 μs（-37%） | 第 1、8 页 |
| `09-pa-pipeline-intra.png` | `index.html` · Paged Attention · Pipeline 核内下钻（Task 48） | 一键下钻 Task 48（Block 00），清晰呈现 QK → Softmax → PV → Accumulate 跨 Tick 流水、READY 事件与 Slot 0/1/2 复用 | 第 1、6 页 |
| `10-pa-param-before.png` | `index.html` · Paged Attention · Task 48 参数调整前 | 默认 `Sequence Length = 3072 tokens`，整除展开为 `24 Pages / 6 Stacks` 满载排布与 Q Tile 结构 | 第 7 页 |
| `11-pa-param-after.png` | `index.html` · Paged Attention · Task 48 参数调整后 | 实时改为 `Sequence Length = 1153 tokens`（Custom 模型推导），即时重排为 `10 Pages / 3 Stacks` 并高亮尾页 `P9 (1 token)` | 第 1、7 页 |
