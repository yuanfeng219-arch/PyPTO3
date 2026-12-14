# KV 读取上下文与当前块联动

2026-12-11。在原项目直接修改，未提交、推送；未新增或运行测试套件。使用 `ai-infra-investigation` 的证据、呈现和操作路径契约，沿用 PTO 设计系统。

## 结论与源码依据

本配置 `WIN=128`、`ATTN_K_TILE=128`、`CMP_TOPK=IDX_TOPK=512`、`HEAD_DIM=512`，因此 `SPARSE_BLOCKS=ceil((128+512)/128)=5`。SB 是同一 Query 的读取 / 计算块编号；一次工作项只处理其中一个块，目标是当前的 `qk_kv[128,512]`。五个块不是合成一个 qk_kv 的五份输入。

- **SB0**：近期滑窗的最多 128 个槽。position 为 p 时，可见长度 `min(p+1,128)`，起点 `p-length+1`，终点 p，包含当前 token。短序列随 position 增长；满窗后起止位置一起移动。
- **SB1–SB4**：压缩选择列表中的 `[0,128)`、`[128,256)`、`[256,384)`、`[384,512)` 四个分组。选择槽号不表示原始 token 的连续时间区间；每槽的缓存位置由索引决定。
- 压缩原始索引需满足 `0 <= raw < floor((p+1)/4)`，否则成为 −1。块有效表示其中至少有一个有效槽，不表示必定读满 128 个有效位置。
- `qk_sb * 128` 是合并逻辑选择域中的块起点；压缩索引槽为 `qk_sb*128 + row - WIN`。只有块有效时才创建并读取 qk_kv，空块走中性 Partial 分支。
- 正常压缩槽经 block table 访问 cmp KV；压缩无效槽逐槽读 ori KV 行 0。滑窗尾部、未映射页的有限值填充采用多行读取，**从 ori 行 0 起读取一段**，不能描述成每一行都重复 ori 行 0。填充槽由 sparse_bias 屏蔽。

一手来源：

- [当前 CSA 源码](../../../Data/DeepseekV4/deepseek_v4_flash_dspark/decode_sparse_attn_csa.py)：L44–83（常量与分块），L143–169（压缩索引筛选与块有效性），L218–276（工作项、滑窗、逐槽压缩读取），L305–313（空块）。
- [FLASH 配置](../../../Data/DeepseekV4/deepseek_v4_flash_dspark/config.py)：L144–173；L252 的页大小为 32。
- [滑窗 metadata](../../../Data/DeepseekV4/deepseek_v4_flash_dspark/decode_metadata.py)：L61–85，position、可见长度、起点以及页表映射。
- [工作项模型](../js/csa-qk-work.js)：L32–83。`syntheticTopk` 生成示例选择；Runtime Trace 的 requestStarts 只提供 position 输入，不等于采集到了逐槽 top-k 索引。
- 本机 `pypto/python/pypto/language/op/tensor_ops.py` L2270–2316：`valid_shape` 指实际传输窗口，支持多行；本轮仅阅读，未修改该目录。

仓库 HEAD：`0cd1625d091fa7793b483d309b0d62e30df32f72`。当前源码 SHA256：`4917ce1555326a1e68c5b887c530300e653dfc7d05f0c0c942042deb9a2af4a9`；metadata：`b02977acd7833917cb2adb25d1ad40a3b21a1706336612b92c9954ac366faec8`；config：`d9ef7a38016bc5782fa21e9f13d63eed43114157d499287f04b54249fc4a297e`。页面内置源码快照与当前文件只差 L65 注释中的 `qk_pv` 字样，KV 相关 L139–276 完全一致，源码下钻可对应本轮结论。

## 修改后的阅读路径

1. 保留开放画布及 Structure 模板 / Instance 实际展开。打开 qk_kv 后，先看原始 KV 的 token 时间轴：当前 position、滑窗起止、当前 token 和 128 槽中的可见 / 填充区域。较早历史压缩显示时标明省略。
2. 旁边看“压缩 KV 候选缓存 → 稀疏索引选取 → 512 个选择槽”。四组槽范围直接写在 SB1–SB4 按钮上，不给压缩缓存编造时间覆盖、压缩率或物理地址。
3. 点击 SB0–SB4，保持同一 Query，切换工作项、主图条件路径和下方当前 qk_kv。Structure 显示当前 SB，Instance 切换实际展开的读取分支；进入 Pipeline 继续使用同一工作项。
4. 下方保留两个可能来源与一个完整目标矩阵。当前正常路径清晰，非活动来源弱化；逐槽证据明确时，依赖高亮、播放与内部填充分界共用映射。
5. 缺少逐槽索引时，只展示当前路径和合法未知；即使工作项模型给出 128/128，也不据此生成真实逐槽映射。此时显示“等待索引”，不播放虚构读取路线。没有设备 KV Data Dump 时显示待载入，不生成参考热图。
6. 单 Window / Compressed Read 只展示该 Read 的来源及写入范围；不把读取解释成压缩计算。回退细节收在“索引与填充”中，正常画面不堆说明。

呈现绑定：`{scenarioId, rank, token, sparseBlock, workItemId}` 贯穿选择；position 决定滑窗，选择列表槽号决定压缩分组，显式索引决定逐槽来源。源矩阵是按目标槽对齐的读取视图，逻辑格坐标不冒充设备地址。模板保留可能分支，当前条件决定明暗；已知混合回退另外画 ori → qk_kv 的虚线路径，绕过 Window Read。

保留了上轮未提交的连续矩阵、内部范围、双来源、相同比例尺、双向依赖悬停、播放、源码和 Graph 聚焦。沿用现有 `ide-frame` / workbench 宿主、按钮、tokens、Structure 图元和 Instance 节点，不新增页面 shell、主题或面板；未引入新视觉系统，未创建 preview page。Pipeline Op / Pipe 共用该语义。

## 实际浏览器覆盖

独立启动本机 Chrome headless，通过 Playwright 打开已有本地 HTTP 服务；未操作用户标签页，未调用任何测试文件。记录见 [完整走查](../screenshots/tensor/kv-context-walkthrough.json) 与 [条件输入检查](../screenshots/tensor/kv-context-conditional.json)。

- 完整操作链 63 个状态；布局收敛后再检查 57 个状态；严格逐槽证据门槛收敛后再复核 15 个代表状态。三个阶段分别记录，不把它们相加冒充独立覆盖数。
- 1440×900、1280×800、1024×768：Structure SB0–SB4，Instance 计算流 / 存储层级，Pipeline 单 Read 与 SB0–SB4、Op / Pipe，以及短滑窗、索引数量不足、空块、两种单 Read、源码和未导入 Data Dump。
- 最终布局检查中，全部目标矩阵及来源矩阵恰有一个完整外框，全部矩阵和播放按钮在舞台可见范围，同台使用同一比例尺。部分入口有 6–27px 可滚动尾部；展开回退说明后允许内部滚动。
- 严格证据复核：压缩逐槽索引未知时无读取弧线、播放禁用；SB0 的源码可推导映射可播放。工作项计数和逐槽证据分开显示。
- 条件输入：p=7、SB1 的 `[0,1,-1…]` 显示 2 个 cmp 槽及 126 个 ori 回退槽；依赖悬停同时命中两路。播放推进后暂停，进度保持 `0.91%`。全未知没有填充推断，播放禁用；合法未映射滑窗页加尾部，共 128 个有限值填充槽。
- 回退条件输入直接传给现有共享 Graph / Tensor 入口，截图标注“条件输入 · 槽位映射核查”，不属于真实设备采集。没有导入真实设备页表、逐槽压缩索引或 KV 数值。
- SB4 联动复核：全局 focus 保持 Q2 / workItemId=14 / sparseBlockIndex=4，主图标注“当前 SB4 · 按选择索引”。QK 保留 3 个完整矩阵外框；输出格悬停命中自身及 40 个依赖格，比例尺仍为 16×64 = 44×24 px。
- 页面脚本错误为 0。六个修改后的 JavaScript 通过语法检查，`git diff --check` 通过。项目无 package.json，无构建命令；未新增或运行测试套件。

代表截图：

- [1440：当前 SB4、压缩索引未知](../screenshots/tensor/kv-context-structure-sb4-1440.png)
- [1280：短滑窗，position=9，10 个窗口位置](../screenshots/tensor/kv-context-short-window-1280.png)
- [1280：只有 2 个有效槽计数、逐槽来源未知](../screenshots/tensor/kv-context-partial-unknown-1280.png)
- [1280：空块跳过读取](../screenshots/tensor/kv-context-empty-1280.png)
- [1280：Instance 存储层级](../screenshots/tensor/kv-context-instance-tiers-1280.png)
- [1024：Pipeline 当前 SB1 与共用舞台](../screenshots/tensor/kv-context-pipeline-sb1-1024.png)
- [1280：两条有效压缩索引与 126 条回退，条件输入](../screenshots/tensor/kv-context-mixed-fallback-1280.png)
- [1280：按需展开回退依据](../screenshots/tensor/kv-context-fallback-details-1280.png)
- [1280：未映射滑窗页，条件输入](../screenshots/tensor/kv-context-window-page-fallback-1280.png)

1024 的既有全局导航仍较拥挤，核内总览需使用原有缩放 / 平移查看细节；本轮未重做这些宿主视觉。没有声称验证设备执行、数值精度、真实物理布局或全部配置组合，也没有把视觉走查当成人的可用性确认。

## 变更范围与保留项

只在本目录修改七个实现文件：共享 Tensor 舞台、样式、Instance / Structure Graph，以及 Graph / Pipeline 的同步宿主。新增本报告及 `kv-context-*` 浏览器证据。开工时已有的两个实现文件修改、`tensor-stage-continuous-all-verification.md`、`tensor-stage-continuous-qk-verification.md` 和全部 `continuous-*` 截图保留；未修改 FullStory、Deck、目录外文件或依赖锁定文件。
