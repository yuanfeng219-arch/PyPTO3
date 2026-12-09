# Structure 计算图恢复

Structure 保留 canonical QK 模型的 29 个唯一符号（12 OP、17 Tensor）和全部依赖边；Instance 仍按有效/无效分支筛选相同模型，并展开两批 Head Batch 和 H_TILE。视觉变化仅由 `options.template` 分支调用独立的 `csa-structure-graph.js`、`csa-structure-graph.css`；共享 Tensor Stage 未修改，原有 IDE Frame 外框、控件和交互保留。

图元来自只读官方 ai-infra-glyphs 分发快照：

- `system-value / data-1`：复用项目已有 `PtoTensorRoleGlyph.render`；网格仅表示数据角色纹理，不表示真实元素数。普通张量 `#6b8cc7`，qk_scores 为暖琥珀色 `#c69b42`；显示完整 canonical 名称与形状、精度。
- `system-op`：复用官方 `VisualSystem.node('op', …)` 胶囊及 `PtoOpIcons` 路径，显式指定类别。OP 图标映射：读写→cache，切片/转换→reshape，矩阵乘→matmul，归约→reduce，指数→activation，缩放/中性分支→gate。
- 源码模板的 pipeline 循环使用四层轮廓与 ×HB；矩阵乘使用 ×K，压缩逐行读取使用 ×R，H_TILE 存储使用 ×2。叠影是装饰，不产生任何额外符号或依赖边；不使用展开副本表达结构循环。

来源指纹（SHA-256）与官方 skill 的 `assets/source-manifest.json` 一致：

- visual-system.js：`dfe3ce4b8fef227778dfde20bb5ceb22ab1a5fbd293cec6a7eaca4791f67eee8`
- op-icons.js：`a2d430dcf655d38bcb09428f7b2645990e761a3b6abee1b3401b8cc18e804408`
- 既有 tensor-role-glyph.js 适配器：`20899227d46e72b015a6d20fb4988e29a57d2140dbf9380532a89cb9d61110bb`

同时核对了 HEAD 的 csa-explorer.js：早期 Structure 使用独立语义图渲染；当前工作区后续变更将模板切入 Instance 横向卡片。本次保留后续 canonical 模型和检视能力，恢复独立纵向呈现。All Stages 继续沿用原来的语义图和展开导航。

验证入口：三个既有测试均覆盖 standalone/embed 和 1440×900、1280×800。graph-scale 额外核对官方图元、叠影数量、无副本、全节点点击、完整符号/边与两种 Instance 布局的分支对等，以及节点零重叠；tensor-stage 检查 Structure 检视后再运行原有比例与数据检查；pipeline-incore 检查往返 Structure 后的几何不变及 Static/Runtime 0px 对齐。

## 验证结果（2026-12-09）

- 三组测试各覆盖四种环境组合，共 12 组；全部无控制台错误、无未捕获页面错误。
- 符号/边对等覆盖滑窗有效、压缩有效、无效三条分支，以及计算流/存储层级，共 24 次布局对照；节点重叠为 0。
- Pipeline 在四种环境中 start / mean / rowY / cp 的 Static/Runtime 差值均为 0px；InCore 展开与循环透明度检查通过。
- 所有改动的 JS 均通过 `node --check`；`git diff --check` 通过。
- 已实际查看：`../screenshots/graph-restoration/structure-ai-infra-1440.png`、`structure-ai-infra-closeup-1440.png`、`instance-flow-preserved-1440.png`，另有 `structure-all-stages-1440.png`。
- 日志：`../screenshots/structure-graph-test.log`、`structure-tensor-test.log`、`structure-pipeline-test.log`；完整结果保存在对应 graph-restoration、tensor、incore-restoration 的 verification JSON。
