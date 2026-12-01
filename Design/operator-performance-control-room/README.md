# L3 Decode CSA 性能分析

这是 `_jit_l3_decode_csa_20260903_010617` 的离线性能分析视图，入口为 `index.html`。页面只汇总随采集目录提供的 Rank Trace、host log、`deps.json`、`name_map.json` 和 `report/perf_hints.log`，不修改算子或执行新的设备测量。

## 已核对的观察

- Rank 0 / Rank 1 的 Worker 区间窗口分别为 **4.826 ms / 3.755 ms**。两个 Trace 使用各自的本地时间原点，没有跨 Rank 时钟校准。
- 两个 Rank 的累计 kernel core time 都集中在 `qk_pv_aiv`、`csa_merge_pack_publish` 和 `qk_pv_aic`。累计值包含并行区间，不能相加当作端到端时间。
- host log 中 Rank 0 的 `device_wall` 在 `run_id=1/2` 分别是 **45.193 ms / 5.133 ms**；Rank 1 分别为 **3.613 ms / 4.017 ms**。计时样本少，尚不能解释 Rank 0 首次运行的偏高原因。
- `graph_build` 与 `sched` 在日志中是重叠的时间区间，不应相加。
- 编译报告有 **230 条提示记录**：197 条 `TileInnermostDimGranularity`，33 条 `MemoryReuse`。提示说明需要复核的编译条件，不证明运行瓶颈或潜在收益。

## 生成和复跑

从仓库根目录或本目录运行：

```powershell
node Design/operator-performance-control-room/scripts/build-case-data.mjs "D:\Project\PyPTO3\Data\DeepseekV4\_jit_l3_decode_csa_20260903_010617"
```

生成器会更新 `src/l3-decode-csa-case.json`、延迟加载的 Trace/提示数据，以及 `artifacts/<case-id>/` 下的 manifest、依赖证据图、可视化计划和校验记录。

验证页面构建：

```powershell
node node_modules/vite/bin/vite.js build
```

## 证据边界

- Worker Trace 的区间与 host log 的 `run_id` 没有显式 join key。页面将两种数据分开呈现；窗口长度接近不能证明它们属于同一次调用。
- 部分依赖边没有 `tensor_id`，少数端点在 `deps.tasks` 中没有对应记录。视图保留缺失状态和原始端点 ID。
- `deps.json` 没有被解释成已验证的端到端 critical path；“验证假设”页只给出复测方向，没有宣称 speedup。
- 原始提示引用 Linux checkout 路径；本地目录没有随采集一同提供对应源码 revision。
