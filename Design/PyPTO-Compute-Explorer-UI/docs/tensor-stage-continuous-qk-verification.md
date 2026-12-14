# QK 完整矩阵与内部逻辑分区

2026-12-11。最终文件位于原项目 `/Users/songchenfei/Documents/pypto项目/PyPTO3/Design/PyPTO-Compute-Explorer-UI`，未创建新工作区、未提交或推送。

开工核对：工作目录属于 `/Users/songchenfei/Documents/pypto项目/PyPTO3`，main，HEAD `0cd1625d`，该仓库 `git status --short --untracked-files=all` 为空，`git worktree list` 只有原工作区。不存在可比较的新工作区；协调者确认此前创建均失败，本次以当前磁盘文件为唯一权威，没有从 HEAD 重建任何文件。上层 pypto 项目目录是另一层仓库，其原有未跟踪内容未处理。

## 实现与依据

仅改动共享舞台 `js/csa-tensor-stage.js`、`styles/csa-tensor-stage.css`，新增本说明及 `screenshots/tensor/continuous-qk-*` 核验材料。

QK 的 A 32×512、B 128×512 保持各一个连续矩阵和完整外框。原有 16×64 逻辑格及 44×24 px 像素比例不变，输出 32×128 仍为 88×48 px；左侧两矩阵分别为 352×48 px、352×192 px。内部加粗分区从现有输出格映射推导：A 每 16 行、B 每 64 行，归约列均覆盖 0–511；这属于显示逻辑分区，并非硬件 tile。源码快照 `decode_sparse_attn_csa.py` L65–66、L225、L281–285 确认 QK_M_TILE=32、ATTN_K_TILE=128、完整 KV 分配、Q 切片及 b_trans=True 的矩阵乘法，没有新增硬件分块结论。

参与区域通过输入矩阵内部覆盖层直接呈现，随播放进度及双向悬停更新，保留细网格和原有飞线。QK 中央增加共享比例尺，弱化飞线，舞台保留至少 430px 高度，避免矩阵被截断。没有固定的底部输出读数，悬停仍保留已有单元格提示。Graph 聚焦逻辑、Structure 官方符号及 Instance 视觉没有改动；沿用已有 ide-frame shell 和共享令牌，不添加新 shell 或替换设计系统。

## 浏览器核验

使用本机 Chrome 做页面交互、尺寸记录与截图，没有新增或运行测试套件。Structure、Instance 的 1440×900 和 1280×800 四组页面均无脚本错误，每个矩阵均有一个完整外框，三个矩阵都在可见区域内。输出末格悬停高亮其依赖的 40 个输入格及自身；输入首格能反向定位 2 个输出格。详见 `screenshots/tensor/continuous-qk-walkthrough.json`。

1280×800 嵌入态核验：自动播放进度从 2.80% 到 5.93%；暂停后保持 6.28%；0%、55%、100% 的完整参与分区随进度变化；100% 显示“重播”，重播后回到 0.99%。源码入口和 64 格 Data Dump 可用，固定底部输出读数数量为 0，脚本错误为 0。记录见 `screenshots/tensor/continuous-qk-playback.json`。

JavaScript 语法检查和 `git diff --check` 通过。未运行构建：当前目录没有 package.json，为静态页面；已实际启动 HTTP 服务并检查页面。没有扩大到其他算子或运行现有回归套件。

截图：

- [Structure 1440×900](../screenshots/tensor/continuous-qk-structure-1440.png)
- [Instance 1280×800](../screenshots/tensor/continuous-qk-instance-1280.png)
- [输出格反向映射](../screenshots/tensor/continuous-qk-output-hover-1440.png)
- [嵌入态 1280×800](../screenshots/tensor/continuous-qk-embedded-1280.png)

最终 Git 状态为两个已跟踪实现文件修改，以及本说明、六张截图、两份尺寸与交互记录新增；无目录外改动。
