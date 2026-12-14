# Read OP 与 qk_kv 的统一索引与播放策略

2026-12-12。根据用户追加授权，默认没有真实逐槽索引时启用可复现示例映射，替代前轮报告中的“未载入索引就禁播”策略；示例不成为设备索引、物理地址或数值 Dump。既有连续矩阵、双来源、SB 窗口与 tiling 保留。

## 原因与修改

原 `Compressed KV Read` 因 canonical 输出别名归到 qk_kv 的 reuse 类型，没有进入共享 gather 上下文，走了普通传递动画；而 qk_kv 进入逐槽解析后因无索引被禁播。现在 Read 明确归为 gather，两者统一调用 `resolveKvMapping(item, sb)`，使用同一来源解析、逐槽依赖、映射标识、播放 / 暂停 / 重播和双向高亮基础。

- 默认模式标为 **“示例索引 · 示意映射”**。复用 `PtoCsaQkWork.syntheticTopk(position)`：`upper=floor((position+1)/4)`，前 `min(512,upper)` 个选择槽为 `(slot*37)%upper`，其余填 −1；SB1–SB4 每组 128 槽。SB0 使用同一解析基础，显示当前 position 的滑窗及源码填充范围。位置未知时不编造合法范围。
- 压缩有效索引满足 `0 <= index < upper`；负数 / 越界索引按源码读 ori 行 0，再由 sparse_bias 屏蔽。窗口尾部 / 未映射页沿用原有限值读取语义。空块跳过读取与 QK/PV，不为了播放制造非空。
- Read OP 只画对应 Read 的输入矩阵；qk_kv 保留两路来源。无效压缩槽的 ori 回退仍记录在共同映射 / 目标填充分界中，Read 视图不会为此另加一张来源矩阵。来源窗口按目标槽对齐，不是整个缓存或物理地址。
- 两个入口默认自动播放一轮，约 6 秒到 100% 后停止并显示“重播”；暂停后保持进度，重播从 0 开始。已载入的部分索引只播放已知范围，缺失行保留遮罩；全缺失不播放，空块无读取动画。

## 显式载入索引

既有 item 上的 `compressedIndices` / `cmpSparseIndices`、`windowSwaIndices` / `windowIndices` 继续支持。新增共享入口：

```js
PtoCsaTensorStage.registerKvIndices(
  {scenarioId, rank, token, sparseBlock, positionId},
  {compressedIndices, windowIndices, indexSource}
);
```

这只导入索引，不导入数值。128 项数组属于当前 SB；512 项压缩索引可覆盖同 Query 的 SB1–SB4。当前 Query 一旦开始显式导入，未提供的其他 SB 保持“已载入 / 缺失”，不会悄悄切回示例；后续明确完整导入则刷新对应各块。所有宿主和两个入口共享该注册范围，更新时重绘相关来源 / 回退路径并刷新当前舞台。

显式数据不完整、非整数、NaN 或不可用时保留对应缺失范围，不用示例补齐。全部明确无效的压缩块合法跳过。仅有逻辑索引、没有物理页表时，只称“逻辑行映射”，没有声称物理地址已恢复。索引注册随当前页面生命周期存在，不自动持久化设备输入。

原 `registerDump` 接口 / 校验未更改。示例索引和已载入逻辑索引都不会生成设备数值；未导入对应数值时，Read 和 qk_kv 的 Data Dump 都显示待载入，而不是因动画可播放就制造热图。

## 实际验证

使用独立 Chrome headless / Playwright 作页面走查，没有运行或新增测试套件，也未操作用户已有标签页。

- [两入口走查](../screenshots/tensor/kv-unified-entrances.json)：Structure、Instance 计算流、存储层级三种宿主，SB0–SB4，两个入口共 63 条记录，页面错误 0。15 组 Read/Tensor 映射标识全部一致；30 次自动一轮均到 100% 后显示“重播”；三个宿主重播后暂停，前后进度保持不变。记录包含单 Read 两张 / Tensor 三张矩阵的原外框与同台 16×64 比例尺。
- [载入边界](../screenshots/tensor/kv-unified-loaded-boundaries.json)：10 条记录，页面错误 0。使用显式标为“受控载入检查数据 · 非设备采集”的数据检查接口：两有效槽 / 126 回退槽、部分缺失 126 槽、全缺失 128 槽、整块无效跳过；两个入口同模式同标识。Data Dump 数值单元仍为 0。position=7 的示例得 2 个有效槽、126 回退槽，满足源码范围。
- [Pipeline 与普通入口](../screenshots/tensor/kv-unified-pipeline-normal.json)：27 条记录，页面错误 0。Pipeline SB0–SB4 的 Read/Tensor 映射标识一致、自动一轮到 100%；另覆盖 Pipe 视角。普通 standalone/embed × 1280/1440 打开 qk_kv、qk_raw、qk_oi，原形变入口及三张连续矩阵外框仍在，普通入口精度演算角标为 0，KV Data Dump 无虚构数值。
- [Query 导入范围补查](../screenshots/tensor/kv-unified-query-import-scope.json)：核对部分导入后其他 SB 不转示例、完整 512 项导入覆盖四组、示例零有效槽不会强制变成非空。
- [最终代表状态](../screenshots/tensor/kv-unified-final-representatives.json)：两档视口两个入口的结束状态、同一映射标识和“重播”。

这些记录存在重叠，不相加冒充独立组合覆盖。受控载入数据只验证接口与显示边界，不是新设备索引采集；没有核验真实物理页表或整个硬件地址空间。语法与 diff 检查通过。

## 代表截图与预览

- 同一 SB1：[Compressed KV Read，1280](../screenshots/tensor/kv-unified-final-read-sb1-1280.png) / [qk_kv，1280](../screenshots/tensor/kv-unified-final-tensor-sb1-1280.png)
- [Instance 两来源](../screenshots/tensor/kv-unified-instance-tensor-sb1-1280.png) / [存储层级 Read](../screenshots/tensor/kv-unified-memory-read-sb1-1280.png)
- [Pipeline Read](../screenshots/tensor/kv-unified-pipeline-read-sb1-1440.png) / [Pipeline Pipe](../screenshots/tensor/kv-unified-pipeline-pipe-sb1-1440.png)
- [已载入逻辑映射](../screenshots/tensor/kv-unified-loaded-tensor-1280.png) / [部分缺失保留](../screenshots/tensor/kv-unified-partial-tensor-1280.png) / [空块跳过](../screenshots/tensor/kv-unified-empty-read-1280.png)

[普通 Graph 预览](http://127.0.0.1:4186/Design/PyPTO-Compute-Explorer-UI/csa.html?view=graph)。打开 Compressed KV Read 或 qk_kv，选同一 SB 即使用同一映射。没有改动或覆盖前轮 Tensor/KV 截图；原证据报告保留其当时的实现边界。
