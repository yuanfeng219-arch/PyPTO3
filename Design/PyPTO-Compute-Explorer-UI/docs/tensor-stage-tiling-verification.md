# Tensor Stage 框内 Tiling 验证

本次只修改 `PyPTO-Compute-Explorer-UI/`，没有提交或推送，未修改 Graph/Pipeline 产品逻辑。测试生成的非本次交付的既有截图和报告已恢复。

## 实现结果

- 输入矩阵各保留 1 个完整外框，内边距 6px，Tile 是独立 SVG 分组，内部保留原逻辑子格。
- QK：A 为 2 个 1×8 的 M 分块；B 为 2 个 4×8 的 N 分块。
- PV：A 为 2 个 1×2 的 M 分块；B 为 8 个 8×1 的 N 分块。
- Query Slice：2 个 2×8 的 HB 分块；Partial Store：2 个 1×8 的 H 分块；Row Max / Row Sum：2 个 1×8 的行分块。
- 行分块间隙实测 8px，PV 列分块间隙实测 4px。
- QK / PV 左右共同使用 44×18px 子格，其余矩阵使用 44×24px 子格；窄向量按实际逻辑维度等比变薄。相同逻辑形状子格的左右宽高差均为 0px。
- QK 悬停 qk_raw (0,1) 时，只有 M0 与 N1 两个输入 Tile 整体亮起，连线为 2 条。播放也按 Tile 聚拢，悬停时隐藏播放连线，避免叠加。
- 移除了子格 SVG title，舞台提示框独立负责悬停与键盘定位，共享全局提示框跳过这些子格，实测只有 1 个深色提示框。
- 1440×900 / 1280×800 下 QK / PV 两个完整输入矩阵均位于舞台可见范围内。

## 验证与限制

`node --check`（所有改动 JavaScript 和测试）及 `git diff --check` 通过。

新增专项覆盖 standalone/embed × 1440×900/1280×800，含 QK、PV、Query Slice、Partial Store、Row Max、Row Sum 共 24 个场景，验证独立分块数量与行列形状、实际正间隙、比例尺、双向对应、聚拢曲线端点、播放进度、完整可见性、原生 title 缺失及单一提示框，console/page errors 为 0。结果见 `screenshots/tensor/tiling-verification.json`，专项日志见 `screenshots/tensor/tiling-focused.log`。

三套完整旧回归均已更新并在四种组合逐一运行，保留全部断言，没有跳过失败项，但没有全部通过：

- `tensor-stage.test.cjs`：四种组合均在既有 `ori_kv_flat` 聚焦的 `nearest context retained` 断言失败。
- `graph-scale.test.cjs`：同上。使用 HEAD 版本舞台脚本、样式与全局 UI 脚本加载页面时，来源节点 focusContext 同样只有 `["ori-kv-flat"]`，确认该聚焦问题在本次改动前已存在。
- `pipeline-incore.test.cjs`：1440 的两种组合在 Incore 节点数量 `>20` 断言失败；1280 的两种组合在 `nearest context includes qk_raw` 聚焦断言失败。1440 在该失败之前已经通过 Runtime/Static 的 0px 位移断言；1280 未到达该断言。

完整日志：`screenshots/tensor/tiling-regression.log`、`tiling-graph.log`、`tiling-pipeline.log`；HEAD 聚焦复现记录：`tiling-baseline-check.log`。由于完整套件被前述断言阻断，不能宣称完整 Graph 聚焦、Structure/Instance 全部分支对等、Pipeline 完整旧回归均通过。

## 截图

以下截图均已保存并目视检查：

- `screenshots/tensor/tiling-qk-matmul-1440.png`
- `screenshots/tensor/tiling-pv-matmul-1440.png`
- `screenshots/tensor/tiling-query-slice-1440.png`
- `screenshots/tensor/tiling-rowmax-1440.png`
- `screenshots/tensor/tiling-qk-matmul-1280.png`

另保存 Partial Store 与 Row Sum 的 1440 截图。

复现专项命令：

```bash
TILING_ONLY=1 PLAYWRIGHT_MODULE=/Users/songchenfei/.npm/_npx/705bc6b22212b352/node_modules/playwright CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node tests/tensor-stage.test.cjs
```
