# v77 验收记录

2026-12-08 · 已完成原始任务和两条追加要求，改动留在工作区，未执行 commit / push。

## 已交付

- 独立页采用单行 56px 顶栏，固定居中三视角滑块，固定右侧 Runtime / Static、Rank、诊断和配置图标；Stage / Kernel 合并为左侧单入口。
- Full Story v2 保留 52px 父级顶栏，iframe 内仅浮置轻量观察视角和双图标控件。
- Pipeline 移除右侧详情，点击只展开中性 C / V0 / V1 子轨并选中；精确数据继续由单一 hover tooltip 展示。
- Pipeline 开放至左右 48px 边距；排序改为左上无框文字；关键路径和紫色提示在 Static 下隐藏但保留固定布局空间。
- Static 任务条和任务刻度以 qk_plan 结束线为共同起点，以 Runtime 等权预期线为共同均值锚点；保留 Runtime 原始各核启动 jitter。
- Assignment 删除 144 个重复行号，去掉 24 张卡片外框，保留 Lane、G、valid、S/C 条、耗时和原始 Morph 属性；单元格 tooltip 增加 Slot / Row / Col。
- Graph 默认显示开放的顶层结构，主体约占画布 72% 高度；折叠阶段的同端点边合并显示代表标签，完整来源标签保留供查询；实际文字包围盒进一步避让。
- Assignment ↔ Pipeline 使用严格对称的两阶段几何插值：正向先定位后拉长，反向先缩短后归位；中心点控制高度变化，自动播放为 640ms，点击与拖动使用同一引擎。
- 缓存统一升级到 spatial-v77 / v=77。

## 自动验收

运行入口：`python3 Design/PyPTO-Compute-Explorer-UI/tests/spatial-v77.spec.py`（在 PyPTO3 目录内）。

四种组合全部通过：独立页 / Full Story iframe × 1440×900 / 1920×1080。

| 检查项 | 四组结果 |
|---|---|
| 第 1 / 第 24 行 Runtime ↔ Static Y 位移 | 0px / 0px |
| Static 起点相对 qk_plan 结束基准线 | 0px |
| Static 均值线相对 Runtime 等权预期线 | 0px |
| 顶栏滑块与 Runtime / Static 坐标位移 | 0px |
| 展开泳道后的画布与关键路径宽度变化 | 0px |
| 打开的 Pipeline Inspector | 0 |
| Assignment 重复行号 | 0 |
| Graph 顶层可见无效返回按钮 | 0 |
| Graph 边标签重叠 | 0 |
| 拖动时 Morph ghost / 松手残留 | 48 / 0 |
| console.error / pageerror | 0 / 0 |

两阶段数值：正向 t=0.45 短条宽度最大变化 0.0355%，位置完成至少 97.992%；t=0.50 目标 X 最大误差 0.0050px；t=0.85 保持目标 X 且宽度完成超过 75%；反向 t=0.45 原点 X 最大误差 0.0050px，宽度已完成约 98% 的收缩。

观察视角点击、空格瞬看、Static 长按瞬看、单行展开/收起、诊断、可交互源码 Diff、配置入口和双向滑块均已覆盖。修改的 7 个 JavaScript 文件全部通过 `node --check`，相关变更通过 `git diff --check`。

机器记录：[scratch/v77-acceptance.json](/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/v77-acceptance.json)。

## 截图与目检

以下 7 张截图均已保存并逐张通过图像查看工具目检：

- [v77-01-pipeline-runtime-1440.png](/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/v77-01-pipeline-runtime-1440.png)
- [v77-02-pipeline-static-1440.png](/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/v77-02-pipeline-static-1440.png)
- [v77-03-pipeline-expanded-1440.png](/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/v77-03-pipeline-expanded-1440.png)
- [v77-04-assignment-1440.png](/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/v77-04-assignment-1440.png)
- [v77-05-graph-1440.png](/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/v77-05-graph-1440.png)
- [v77-06-full-story-pipeline-1440.png](/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/v77-06-full-story-pipeline-1440.png)
- [v77-07-morph-twostage-t50-1440.png](/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/v77-07-morph-twostage-t50-1440.png)

## 范围与复用

保留既有 PTO ide-frame 基础 shell、深色主题、单画布结构、三视角图标与滑块、来源数据、Hover Tooltip 和 Morph 节点。按本轮明确给定的 D09 / AI_Infra 材质与开放画布要求调整局部布局，未改共享设计系统，未新建 preview page。

本次未触碰 1.0、旧 Compute Explorer、html-deck、critical-path-swimlane、perf-lane-slz；开始时已存在的用户改动保持原样。验证仅证明本地浏览器交互和展示正确，不增加新的硬件实测结论。
