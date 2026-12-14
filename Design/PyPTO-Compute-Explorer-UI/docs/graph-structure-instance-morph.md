# Graph Structure ↔ Instance 同对象形变

一句话理解：Structure 与 Instance 不再切换两幅已经画完的图，而是把同一批 canonical OP/Tensor 的**同一个对象**从一种组织方式连续运动到另一种组织方式；模板对象按真实的多重性展开为 HB/H_TILE 实例，实例再反向收拢回模板。

预览（4186 始终保留可用）：

- 独立：`http://127.0.0.1:4186/Design/PyPTO-Compute-Explorer-UI/csa.html` → Graph → Structure / Instance
- 嵌入：`http://127.0.0.1:4186/Design/PyPTO-Compute-Explorer-UI/csa.html?embed=1&view=graph`
- 1280 走查：同一入口，浏览器视口调至 1280×800

## 它解决什么问题

- 旧实现通过隐藏/显示两个独立宿主完成切换：源图被销毁，目标图重建，没有“同一个对象在移动”的证据，模板中的循环叠影和实例中的 HB/H_TILE 多重性之间也没有可核对的映射。
- 本次新增的只是切换所需的运动层、身份映射和生命周期，不重构两端布局：Structure 仍是 AI Infra 纵向网格、官方 OP 胶囊、循环叠影；Instance 仍是实际平铺的 HB 循环、计算流/存储层级和共享 Tensor 舞台。
- 运动过程中，节点盒子、卡片/图元内容、连线端点、选中态、Tensor 面板和相机都保持连续；快速来回切换会从当前插值继续，而不是回到起点或跳到终点。

## 实现结构

新增 `js/csa-graph-morph.js` 与 `styles/csa-graph-morph.css`。切换时：

1. 从当前可见控制器读取 `getMorphFrame()`：视口矩形、相机、全部节点（canonical symbol + hb/segment + 本地盒子 + 真实 DOM 外观）、全部边、布局装饰。
2. 若上一次形变仍在进行，先 `interrupt()` 取得当前插值帧，作为新的起点；位置、尺寸、内容、连线都从当前帧继续。
3. `render()` 生成目标视图；对目标执行 `prepareMorphFrame()`，同步完成 `focusContext` / `fit` / `applyCamera`，保证最终帧与目标宿主逐像素对齐。
4. 运动层为每个对象建立**一个**移动盒子；源/目标外观作为盒子内部的两层内容，在一个很短的中点窗口切换。盒子位置、尺寸、相机和视口偏移逐帧插值；每条边用当前端点重新路由。
5. 目标宿主与源宿主在运动期间只隐藏 `.viz2-instance-viewport`；目标宿主的共享 Tensor 舞台在运动开始前已按源状态打开并保持可见，运动层按可见 Tensor 面板上沿裁剪，不会覆盖或关闭面板。
6. 结束时先让目标视口恢复可见，再移除运动层；同一任务内完成，没有空帧或坐标闪跳。

`prefers-reduced-motion: reduce` 下不创建运动层，直接切换到最终状态；`PtoCsaGraphMorph.cancel()` 在关闭、Tab 切换和重新 render 时清理。

## 对象身份映射规则

身份来自 `PtoCsaCanonicalQk`：

- 主键是 canonical node id（图中 `node.symbol`），不是文本 label、视觉相似或屏幕邻近。
- 同时核对 `PtoCsaCanonicalQk.nodes[id].name === node.title` 与 role（operation / activation）；任一不一致即拒绝配对并记入 `rejected`。
- 多重性只由实例侧 `hb` / `segment` 描述：
  - 共享对象（`q_flat`、`ori_kv_flat`/`cmp_kv_flat`、`qk_kv`、`sparse_bias`）：1 ↔ 1。
  - 每 HB 的 OP/Tensor（`q_view`、`qk_q_tile`、`qk`、`qk_raw`、`score`、`qk_scores`、`row_max`、`qk_mi`、`exp`、`qk_exp`、`row_sum`、`qk_li`、`cast`、`qk_exp_bf16`、`pv`、`qk_oi`、`partial_write`）：模板 1 → 实例 HB0/HB1 2。
  - `sparse_blk_oi` / `sparse_blk_mi` / `sparse_blk_li`：模板 1 → HB×H_TILE 分段 4。
- 当前有效/无效分支只映射真实存在的实例：例如 valid SB0 只映射 Window 分支，SB1+ 只映射 Compressed 分支；无效实例只映射 Invalid Neutral / qk_oi_zero / 三个 sparse_blk 输出。没有对应上下文的模板分支（如另一条 KV 读取或 Invalid 中性节点）在本次切换中温和淡出/淡入，绝不会被合并进有效分支，也不会产生跨分支的假连接。
- 边同样按 canonical 端点 id 配对，并保留同 HB 限制。一个模板边展开为多条实例边时，各目标边从同一模板端点位置生长；多条实例边收拢到一条模板边时，按同一语义连续合并，重复副本在收拢后段淡出，最终只保留模板边。

本轮 1440×900 的有效压缩块（SB1）结果：

| 方向 | 节点 | 边 | 展开组 | 收拢组 | 淡出 | 淡入 | 拒绝 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Structure → Instance | 29 → 51（55 个运动项） | 34 → 60（66 个运动项） | 20 | 0 | 4 | 0 | 0 |
| Instance → Structure | 51 → 29（55 个运动项） | 60 → 34（66 个运动项） | 0 | 20 | 0 | 4 | 0 |

20 个展开组与 20 个收拢组一一对应；没有 `rejected`，也没有把无效分支并入有效分支。

## 选择、相机与舞台连续性

- **选择**：切换前读取 canonical symbol 与具体 `hb` / `segment`。Structure 没有多重性，因此收拢到对应模板对象；回到 Instance 时若 symbol 仍一致，恢复原来的 HB/segment（例如 HB1 的 QK Matmul 回到 HB1，而不是默认 HB0）。Work Item / SB 由原有 `state.focus` 与实例 itemId 保持。
- **相机**：运动层从源视图当前相机插值到目标视图准备后的相机。Instance 宿主的相机原本就跨切换保留；Fit / 手动缩放 / 平移逻辑未改。精度入口仍以 90% 进入（`precisionEntry` 逻辑原样保留）。
- **Tensor 舞台**：Tensor 舞台在切换前后保持打开，状态一致；Tab、Data Dump 模式（Actual/Golden/Delta）、统计范围、行列分页、固定切片和选中格都会转移。目标舞台在运动开始前已按源状态打开，运动期间不关闭、不重置；运动层按面板上沿裁剪。Data Dump 的完整数组分页、双色热图、异常角标和精度入口没有改动。
- **动画细节**：节点外观在运动的中点短窗口内切换，避免长时间双写文字；位置/尺寸/连线始终逐帧连续。循环叠影、OP 图标、单位标签、重复角标、选中描边都随对象盒子移动，而不是先换布局再播放。

## 证据

全部截图在 `screenshots/structure-instance-morph/`，机器可读结果在 `morph-verification.json`；最终稳定版本在 4186 入口上的复验记录在 `final-state.json`（29↔51 节点、34↔60 边、展开/收拢各 20、0 拒绝、Dump 状态保留、面板中段可见、快速切换无残留、reduce-motion 无动画、精度入口 0.9、0 错误）。

### 真实形变（起点 / 中间 / 终点）

- Structure → Instance：`01-start-structure-1440.png` → `02-mid-structure-to-instance-1440.png` → `03-end-instance-1440.png`
- Instance → Structure：`03-end-instance-1440.png` → `04-mid-instance-to-structure-1440.png` → `05-end-structure-1440.png`
- Tensor Dump 打开时：`06-start-instance-tensor-dump-1440.png` → `07-mid-instance-to-structure-tensor-dump-1440.png` → `08-end-structure-tensor-dump-1440.png`
- 存储层级：`09-mid-structure-to-memory-tiers-1440.png` → `10-end-memory-tiers-1440.png`
- Invalid 分支：`11-mid-invalid-to-structure-1440.png`、`12-mid-structure-to-invalid-1440.png`
- 1280 独立：`13-start-structure-1280.png` → `14-mid-structure-to-instance-1280.png` → `15-end-instance-1280.png` → `16-mid-instance-to-structure-1280.png` → `17-end-structure-1280.png`
- 1440 embed：`18-embed-start-structure-1440.png` → `19-embed-mid-structure-to-instance-1440.png` → `20-embed-end-instance-1440.png` → `21-embed-mid-instance-to-structure-1440.png` → `22-embed-end-structure-1440.png`
- 1280 embed：`23-embed-start-structure-1280.png` → `24-embed-mid-structure-to-instance-1280.png` → `25-embed-end-instance-1280.png`

中间帧由切换运动中的真实帧截取，不是终态拼图。证据脚本为了稳定截取 55% 帧，使用了一个仅测试用的 `window.__CGM_HOLD__` 缓动冻结；正常运行从不设置它。

### 代表核查

- 两方向、计算流 / 存储层级、HB0 / HB1、SB0 / SB1 / Invalid 均覆盖；无效实例为 5 个节点，符号集合为 Invalid Block Neutral / qk_oi_zero / sparse_blk_oi / sparse_blk_mi / sparse_blk_li。
- 有效实例仍为 51 个可点击节点；HB1 透明度 0.51、无跨 HB 边等既有规则未改。
- Tensor Dump 转移前后：`qk_scores`、`dump`、`golden`、行页 `8`、范围 `region` 完全一致（`preserved: true`）。
- HB1 选择往返：`qk-hb1 → 模板 qk-hb0 → qk-hb1`，`retained: true`。
- 快速连续切换（I→S→I→S→I）：最终 `scale=instances`、无运动层残留、实例 51 节点、视口无内联 visibility 残留。
- Reduce Motion：直接切到 Structure，无运动层。
- 精度入口：`selectCanonicalTensor('qk-scores',{precisionEntry:true})` 后实例相机 `scale(0.9)`。
- 全部检查零 pageerror、零 console error；未运行无关全量回归，未新增测试套件。

## 修改范围

- `csa.html`：仅新增 `csa-graph-morph.css` 和 `js/csa-graph-morph.js` 的引入。
- `js/csa-graph-morph.js`（新增）：对象级运动层、canonical 映射、展开/收拢、边路由、裁剪、打断与清理。
- `styles/csa-graph-morph.css`（新增）：运动层、卡片/图元宿主覆盖和 reduce-motion。
- `js/csa-instance-graph.js`：暴露 `getMorphFrame()` / `prepareMorphFrame()` / `getSelectionDetail()`；`selectSymbol` 支持 hb/segment；导出 `edgePath` / `buildGraph`；边帧携带精度类型。布局与渲染分支未改。
- `js/csa-structure-graph.js`：只导出既有 `route` / `positions` / `repeats` 供运动层复用；实际布局/渲染未改。
- `js/csa-explorer.js`：切换事件接入运动层；保留未提交实现；增加 Tensor 舞台状态转移、视口裁剪与关闭取消。
- `docs/graph-structure-instance-morph.md`、`screenshots/structure-instance-morph/*`：本目录证据。

未修改 `full-stroy` / FullStory v2 浮层、Deck、1.0、KV explainer、设计系统 vendor、其他原型或服务端；未提交、未推送。4186 预览进程保持运行。
