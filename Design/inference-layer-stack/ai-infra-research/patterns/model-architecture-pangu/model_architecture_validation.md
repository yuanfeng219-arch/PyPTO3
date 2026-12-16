# OpenPanGu V2 架构资产

[打开模型图](index.html) · [架构模板](../model-architecture-v41/template.md)

使用本地 openPangu-2.0-Infer checkout 的源码和 `tools/quant/jointfix/tests/fixtures/pangu_92B/config.json`。原路径、文件字节数和 SHA-256 记录在 [模型资产](model_architecture_graph.json) 的 `sources`。仓库提交是 `5c79ac6a9f83a10ea8ead912f2a7ff293a940c3f`，文件哈希用于固定实际读取内容。页面使用同目录的 Apache-2.0 源码快照。运行 `rtk python3 build-model.py --check` 复核生成文件。

- 主干 L0–L45。L0–L1 Dense，L2–L45 MoE。L0 DSA、L1 SWA、L2 SWA、L3 DSA；L0 和 L4 有 Block Post RMSNorm。核对 `config.json` 与 `OpenPanguV2DecoderLayer.__init__`，SWA 的实际分支以 Attention 初始化条件为准。
- mHC 4 流与 Attention/FFN 各自的 pre/post RMSNorm，来自同一 Decoder 实现。图按逻辑子层展开，真实 `forward` 把 Attention → FFN 及 FFN → 下一层 pre 归入 `mhc_sandwich_norm_post_pre`。模型初始化的 `_tail_refs` 指定下一层预处理或模型尾部 `merge_mhc_module` / `norm`。图节点引用实际前向，避免把保留的 `_forward_naive` 当运行入口。
- MLA 的 KV 写入与读取、SWA/DSA、Indexer 和输出投影以 `NPUPanguSparseAttention` 的源码为准。MoE 展开以 gate、Top-K、路由／共享专家和结果合并表达模型关系。运行时芯片、通信策略、融合状态、dtype 覆盖与实测时序缺少部署记录。
- MTP L46–48 是独立配置的预测层。预测器按 `spec_step_idx % num_mtp_layers` 选择；图中显示可选实例及输入角色，当前实际推测步与独立 draft checkpoint 未绑定。
