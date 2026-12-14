# Instance 存储视图后续接入点（item145 交接）

状态：本文原为交接记录；后续“存储视图按循环迭代分组 / 层级 layout 标题”已按下列接入点在 2026-12-12 实现，见文末“本次实施”。morph 算法与两端视觉未改，Structure ↔ Instance 同对象形变保持稳定。

## 当前稳定对象身份

- 主键：`PtoCsaCanonicalQk` 的 canonical node id，对应实例图节点的 `n.symbol`。morph 还核对 canonical name 与 role，不按文本 label 或屏幕邻近配对。
- 多重性：实例侧 `(symbol, hb, segment)`；`hb` 为 0/1，`segment` 为 0/1（仅 `sparse-blk-oi/mi/li`）。
- Structure 模板折叠多重性：29 个符号（12 OP、17 Tensor），包含两条 KV 读取、Invalid 分支和循环叠影。
- Instance 有效实例：51 个可点击节点 = 5 个共享节点 + 每 HB 23 个（17 个 OP/Tensor + 每个 H_TILE 分段 6 个输出）×2；60 条边。Invalid：5 个节点、4 条边。
- 共享对象固定为 `q-flat`、`ori-kv-flat`、`cmp-kv-flat`、`sparse-bias`、`window`、`selected`、`qk-kv`；同一 Work Item 只保留一份，复用由边表达。
- 无效分支不并入有效分支；没有对应上下文的模板分支在 morph 中温和淡出/淡入。
- 选择身份：`getSelectionDetail()` 返回 `{id,symbol,title,hb,segment}`；Structure 往返时按 symbol 收拢、按保留的 hb/segment 回到具体实例。

## 代码接入点

| 位置 | 作用 | item145 可安全改动 |
| --- | --- | --- |
| `js/csa-instance-graph.js:14` `buildGraph(item, template)` | 从 canonical 模型生成节点/边/bands，节点 `add()` 在 `:19` | 只重排/新增 `bands`，不改节点 `symbol/hb/segment/id` 与边 |
| `js/csa-instance-graph.js:16` `shared` | 共享对象集合 | 保持共享对象单份；不要把 `qk_kv` 等复制到多个迭代组 |
| `js/csa-instance-graph.js:18` `aliases` | 共享节点 DOM id 别名（`q-in` / `kv-src` / `bias-in` / `kv-l1`） | 不改别名，测试和选择依赖它 |
| `js/csa-instance-graph.js:19` `add()` | 写入 `x/y/w/h`、`hb/segment`、`unit`、`note`、`upstream/downstream` | 组内坐标可在 `memoryLayout` 统一重排；不要在这里改身份 |
| `js/csa-instance-graph.js:40,44` | 计算流的 shared / head-batch bands | 计算流分组既有视觉，保持；存储视图新增自己的分组 |
| `js/csa-instance-graph.js:358` `memoryLayout(g)` | 存储层级布局的唯一入口：tier 映射、`xs`、lane、`y`、`w/h`、`stages`、`bands=[]` | item145 的主改动点：在此按迭代/HB 生成分组隔断与 lane |
| `js/csa-instance-graph.js:359` | 存储层级标签 `GM (In)/L1/L0A / L0B/L0C/UB/GM (Out)` 与横向 x 锚点 | 保持层级顺序和对齐；可增加纵向迭代分组，不改层级语义 |
| `js/csa-instance-graph.js:360` `tier(n)` | 按 symbol 归入存储层 | 不改 symbol→tier 映射；迭代归组在 `counts/lane/y` 处理 |
| `js/csa-instance-graph.js:364` | 当前 lane 规则 `col>=4?(n.hb||0):0`，`x=xs[col]+lane*224` | 这是“按 HB/迭代分组”的核心接缝：可改为按 `(hb, iteration/segment)` 分组，共享对象固定 lane 0 |
| `js/csa-instance-graph.js:366` | `g.height` 按最大 lane 计数计算 | 新增分组 header/隔断后需同步高度，避免裁切 |
| `js/csa-instance-graph.js:84` `renderGraphHtml(graph)` | bands/ranks/trunks/dots/edges/nodes 输出 | 新增分组使用既有 `.viz2-instance-band[data-band-kind]`，不要再造一套容器 |
| `js/csa-instance-graph.js:375` `redraw()` | 选择布局、生成 graph、写入 scene、绑定节点/边 | 分组只改变 `graph` 几何；不要改 `nodeElements`/`edgeElements` 的 key |
| `js/csa-instance-graph.js:383` | `if(memoryView) graph=memoryLayout(graph)` | 存储分组只在 memoryView 分支生效，计算流不变 |
| `js/csa-instance-graph.js:414` | 原计算流/存储层级 toggle | 已按用户范围移除；Instance 唯一为 tiers，旧 flow 状态归入 tiers |
| `js/csa-instance-graph.js:624` `getMorphFrame()` | morph 快照：`symbol,hb,segment,role,title,html,camera,viewport` + chrome | 分组可改 `chrome`/几何，但必须保留这些字段和 `symbol` 身份 |
| `js/csa-instance-graph.js:658` `prepareMorphFrame()` | 目标帧同步 fit/focus | 不改；分组后仍需从当前相机/布局生成终点 |
| `js/csa-graph-morph.js:52` `prepareMapping()` | 1→N 展开 / N→1 收拢 / exit/enter | 不改映射算法；分组不应改变节点多重性 |
| `js/csa-graph-morph.js:209` `edgePathFromBoxes()` | 逐帧按当前端点重路由 | 不改；分组后边仍从当前盒子计算 |
| `js/csa-explorer.js:798` scale 切换接入 | 源帧、目标帧、选择/Tensor 状态、裁剪 | 不改切换语义；item145 只换 storage layout 几何 |
| `js/csa-explorer.js:1455` `render()` / `:1551` structure 分支 | 两个宿主的生命周期 | 不改宿主结构；分组在 Instance 控制器内部完成 |

## 建议的安全改动顺序

1. 只在 `memoryLayout(g)` 内重排存储视图：保留 `nodes/edges` 与所有 `id/symbol/hb/segment`，新增 `bands` 或 `groups` 描述“迭代组”。
2. 先按现有 `tier` 得到列，再用 `(hb, iteration/segment)` 作为纵向组 key；共享对象固定在第一组的共享 lane，不复制。
3. `renderGraphHtml` 复用 `.viz2-instance-band` 渲染分组 header；分组标题沿用现有 HB0/HB1 与 H_TILE 身份文案，不新增伪对象。
4. 宽度/高度/分隔线同步到 `g.width/g.height/g.stages`；检查 1280/1440 不裁切。
5. 用现有 morph 快照做回归：Structure→Instance（计算流/存储）、Instance→Structure、HB0/HB1、SB0/SB1/Invalid、快速来回。分组只影响存储布局几何，映射计数应仍为展开/收拢各 20、0 rejected。

## 不要做

- 不要为“分组”复制 `qk_kv`、`q_flat` 等共享对象；复用必须用边表达。
- 不要把无效分支节点并入有效 HB 组。
- 不要重命名 `n.symbol`、`data-csa-ig-node`、`data-canonical-symbol` 或 `getMorphFrame` 的字段；这些是选择、morph、精度和测试的共同身份。
- 不要改计算流的 bands/坐标，除非 item145 明确要求；本次交接以存储视图为范围。

## 本次实施（2026-12-12）：按 HB 分组 + 层级 layout 标题

状态：已在 Graph Instance 实现并走查，并按用户最新范围收敛为**唯一存储层级视图**（不再提供计算流切换）；未提交、未推送。Structure 仍保留原纵向计算图与直达 morph，morph 算法、Tensor 舞台未改。

### 分组方式

- Instance 默认且唯一布局为存储层级；`计算流 / 存储层级` 切换入口已移除。旧 flow 状态/入口在渲染时直接归到 tiers，不会出现空图。
- 仍保留六层顺序与列锚点：`GM (In)` / `L1` / `L0A / L0B` / `L0C` / `UB` / `GM (Out)`，`memoryLayout(g)` 只重排存储视图几何。
- 节点按 `(hb)` 归组：`hb==null` 的 5 个共享对象单独成组，HB0 / HB1 各自拥有完整六层行；不再在同一 tier 内用 lane 混排两个 HB。
- 复用既有 `.viz2-instance-band`：共享组 `data-band-kind="shared"`（左 6、宽 480），HB 组 `data-band-kind="head-batch"`（左 226、宽 1588）。标题沿用计算流词汇：`Head Batch 0 · H0–31` / `Head Batch 1 · H32–63`，badge `HB0` / `HB1`，meta `H_TILE=16 · 2 段`。
- 组间距 20px；底部 `HB0–HB1 · ×2 循环` 括线横跨画布，标识两次 HB 迭代。共享对象保持单份，复用仍由真实边表达。
- `UB` 内 5 对 OP/Tensor 同行双 lane（OP 在左、Tensor 在右）；`GM (Out)` 中 H_TILE 的两段在同一 HB 组内左右 lane 对齐，`partial-write` 独占首行。`H_TILE` 分段仍是同一迭代的输出切片，不生成新 HB 组。
- Invalid 分支 5 个节点按 tier 落位，不生成 band，也不伪造 HB。

### 层级标题与 layout 依据

标题格式为 `层级 · layout <格式>`，必要依据放在 title tooltip；同层存在多种合法格式时并列显示，不按 location 推断单一格式。

| 层级 | 标题 | 本 kernel（a2a3 qk_pv）证据 | 同层其他格式 |
| --- | --- | --- | --- |
| GM (In) | `ND` | ptoas `make_tensor_view`：`q_flat` / `ori_kv_flat` / `cmp_kv_flat` / `sparse_bias` 均为 `layout = #pto.layout<nd>` | GM 层也接受 DN 视图（如输出 `sparse_blk_mi/li`） |
| L1 | `NZ / ZN` | `qk_kv`、`qk_q_tile` 为 Mat `col_major + row_major`（NZ）；QK 的 Kᵀ 转置副本为 `row_major + col_major`（ZN）；`fractal=512B` | `docs/zh/dev/passes/10-convert_tensor_to_tile_ops.md` 允许 flat L1 暂存 `slayout=none_box`（ND），本 kernel 未用 |
| L0A / L0B | `分形 16×16` | ptoas：L0A `Left` 为 `row_major + row_major`，L0B `Right` 为 `row_major + col_major`；`fractal=512B` → BF16 16×16 分形 | TEXTRACT 路径未出现 `col_major + row_major` 的 Left，因此标题不记 `NZ/ZN`；命名待确认 |
| L0C | `NZ` | Acc tile `col_major + row_major`，`fractal=1024B` | — |
| UB | `ND / DN` | Vec tile 主体 `row_major + slayout=none_box`（扁平 ND）；逐行 `mi` / `li` 为 `col_major` 单列（源视图 `layout=dn`） | — |
| GM (Out) | `ND / DN` | `sparse_blk_oi` 视图为 `nd`（stride `[512,1]`）；`sparse_blk_mi` / `li` 为 `dn`（stride `[1,tblk]`） | 同层不固定单一格式，按 Tensor 实际视图标注 |

分形按 dtype 核对：`fractal` 是字节数，`512B` 在 2B dtype 下为 16×16，`1024B` 在 4B dtype 下为 16×16（`include/pypto/ir/type.h`）；不把显示网格当作 16×64。

### 待确认 / 限制

- L0A / L0B 标题只写已核实的 `分形 16×16`，不写 `NZ/ZN`：本 kernel TEXTRACT 路径的 `Left` 为 `row_major + row_major`、`Right` 为 `row_major + col_major`，与 pypto 隐式 `Left`（`col_major + row_major`）不同；NZ/ZN 命名在此路径待确认，tooltip 已列具体 blayout/slayout。
- layout 结论来自本机 `PyPTO3/Data/DeepseekV4/_jit_l3_decode_csa_20260903_010617` 的 a2a3 `qk_pv` 产物（`next_levels/decode_csa_test/ptoas/qk_pv.pto`、`kernels/aic|aiv/qk_pv_*.cpp`、`report/perf_hints.log`）与上述 pypto 源码/文档；其他算子与芯片未核对，标题不外推。
- UB 是否存在 NZ tile 取决于 PTO-ISA 使用方式；本 kernel 未出现，因此标题只列实际使用的 ND / DN。

### 证据

`screenshots/instance-storage-layout/`（01–13，含全景、两组细节、层级标题左右特写、组边界、Invalid、SB0、HB1 选中往返、Dump 保持、双向 morph 中间帧、1280、embed）与 `storage-verification.json`：

- 51 节点 / 60 边，id 集合与计算流完全一致；HB0 23 + HB1 23 + 共享 5；共享 id 固定为 `q-in` / `kv-src` / `selected`（或 `window`）/ `kv-l1` / `bias-in`。
- 存储视图 0 节点重叠、0 节点越组、0 非层级 x；每组内 OP/Tensor 的行/车道关系保持。
- Invalid：5 节点、0 band；SB0 与 SB1 均为 51 节点、3 band、0 重叠。
- Morph：Structure → 存储 `expansions 20 / exits 4 / rejected 0`；存储 → Structure `gathers 20 / enters 4 / rejected 0`；中间帧为真实插值。
- HB1 选中往返：`qk-hb1 → 模板 qk → qk-hb1`；精度入口相机 `0.9` 在往返后保持。
- Dump：`tab=dump`、`Delta`、行页 `8`、64 格与读数在双向 morph 后一致。
- 1280：51/51 节点在视口内；1440 embed 正常；全流程 0 pageerror / 0 console error；计算流 ↔ 存储来回切换与窗口 1440 ↔ 1280 实时缩放均正常。
- 未新增或运行测试套件；走查使用独立 headless Chrome，未触碰用户已有标签页；4186 预览保持可用。

### 修改范围

- `js/csa-instance-graph.js`：Instance 固定为存储层级（移除 `data-csa-memory` 切换入口与旧 flow 状态入口）、`memoryLayout(g)` 分组与车道、`renderGraphHtml` 层级 layout 子标签与 tooltip、存储视图底部循环括线。
- `styles/csa-tensor-stage.css`：`.csa-memory-tier-layout`，以及存储视图共享组 header 的单行覆盖。
- `csa.html`：仅更新 `csa-tensor-stage.css`、`csa-instance-graph.js` 的版本 query。
- `docs/instance-storage-layout-integration-notes.md`（本节）、`screenshots/instance-storage-layout/*`。

未改 Structure 渲染/布局、计算流节点坐标与 bands、morph 映射与相机算法、Tensor 舞台/Data Dump 实现、FullStory/Deck/1.0/独立 KV explainer/Pipeline。
