# V59 实现说明（仅 Design/full-stroy/v2/）

本文记录本次原位增量修改、实际操作路径、来源与未核验项。浏览器未由本会话亲自验收。

## 修改文件

- `index.html`：缓存键 `styles.css / data.js / app.js` 由 `?v=58` 增至 `?v=59`。
- `data.js`：`#5` 场景约束证据、失败措辞、`evaluateRun` 徽标/风险文案、证据导出字段；未改动样本值。
- `app.js`：#5 昇腾约束图、shared story 状态机、三张聚焦决策卡、抽屉投影、Act3/4/5 同步、相关 OOM/硬件上限文案。
- `styles.css`：追加 v59 段（容量图、决策卡滚动与阶段 CTA、锁定态、Act 待核查标记）。
- `manifest.json`：`implementationVersion = v59-2026-12-01`；`localFileFingerprints` 仍为 v58 历史值，标注 `stale-v59-recompute-required`，不代表当前文件已校验。
- 本文件 `V59-IMPLEMENTATION.md`：实现与来源记录。

未改动 shell、布局框架、tokens、`repo/`、1.0、共享目录或旧会话；未执行 reset/checkout/commit/push。

## 主要实现函数

- `buildAscendConstraintFigure(run)`：#5 专用约束图。192 KB 案例预算 / 234 KB 静态需求 / +42 KB / +21.9% 按比例绘制；Workspace 180 KB 与项目 64 KB 独立成行；预算与需求标签上下错开，避免 58px 间距导致重叠。六维雷达 `createInspectorRadar()` 未改动，作为独立 section 保留在约束图之后。
- `freshStoryState / getPendingDecisionCount / applyV1Contract / applyV3Contract / syncStoryAnchors / syncStoryLanes / applyGateDecision / setStoryChoice / resetStoryChoice / goToStoryAct`：小而明确的共享决策状态机。`viewed` 仅表示看过原因，`choice` 才表示拍板。
- `renderInterventionCard(id)`：三类聚焦决策卡（停滞反证 / 边界告警 / 路线分岔）。先“查看原因”，再选项，再阶段 CTA；所有卡片读写同一个 `state.story`。
- `getDecisionCards() / renderDecisionCards()`：抽屉三卡只是 `state.story` 的投影，不再各自持有 `selectedOptionId`；Act5 锁定并给出“返回 Act4 重演”。
- `renderContractChangeCard()`：拟议态不显示 #11 成功；Fork 未拍板时只说明 #11 为 Act5 历史结果。

## 推荐操作路径

1. **Act3（data-act=2，默认 #9 停滞告警）**：点击右上角“核查候选与待决策项”→ 第 1 张卡“查看介入卡片”或画布紫色“反证转编排”节点 → 点击“查看停滞原因（仅核查，不批准）”→ 选“剪枝停滞路径，转向 24 核 SPMD 错峰编排”→ 点击“进入 Act4 →”。进入 Act4 后 #10 才作为历史记录出现。
2. **Act4（data-act=3，默认 #10 告警待处理，v1 有效）**：核查候选第 2 张卡“查看报警原因”，或选中 #10 后在检查器点“查看报警原因（待核查）”→ 选“收紧泛化 ≤ +2.0% 为 v3 硬门禁，回溯重判 #7/#10 失效”→ 点击“继续：路线分岔 →”→ 选“保留 #10 的 24 核收益，Fork 小 Shape 快路径 + Ring 复用”→ 点击“继续进入 Act5 →”。Act5 展示 #11 214.0 μs / 6 门禁通过。中间可点“查看 v1→v3 约束变更”核对契约、历史与约束卡。

## 替代操作路径（均有真实状态反馈）

- Act3 选“维持 InCore 路径”：显示“保留路线，未执行新实验 / 暂无新结果”，可“返回待核查”或“继续推荐主线：剪枝转编排”。不生成 #10 新结果，1.08× 仍标注为后续历史记录。
- Act4 选“按 v1 放行 #10”：显示既有边界风险 +5.5% / +4.8%，不生成 #11、不显示 Fork 成功；可“返回待核查”或“继续推荐主线：收紧 v3”。下游 Fork 选择被清空。
- Act4 收紧后选“回退 #3/#9 保守重搜”：显示约 393~398 μs 为已有记录、无新实验结果，不生成 #11、不显示 Fork 成功；可“返回待核查”或“继续推荐主线：Fork”。
- Act5 历史终态：决策卡锁定为历史记录，仅提供“返回 Act4 重演”，不再允许直接改 v1 而保留 #11 成功且无解释。
- Act 导航仍可任意回放；重复播放/重演会重置到对应阶段起点，不串台。

## 来源与指纹

已按请求读取：`vendor/pto-design-system/SKILL.md`。该文件要求所有 PTO 页面以 `ide-frame` 为 shell；本次与用户“不要重做 shell、保留现有空间画布与 tokens”的明确指令冲突，遵循用户指令，未迁移 shell，也未声称采用 PTO Design System。

本轮 CLI 已授予读取权限，实际读取范围如下（仅用于约束与文案，不迁移整个 Pattern）：

- `/Users/songchenfei/.orca/bots/ace/skills/ai-infra-investigation/SKILL.md`
- `/Users/songchenfei/.orca/bots/ace/skills/ai-infra-glyphs/SKILL.md`
- `/Users/songchenfei/.orca/bots/ace/skills/observability-design-style/SKILL.md`
- `/Users/songchenfei/.orca/bots/ace/skills/design-spatial-systems-ui/SKILL.md`，另读 `references/approved-ui-and-repair-flow.md`、`references/style-guide.md` 的高亮颜色来源一节。
- `/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/ai_infra/ai-infra-research/patterns/npu-memory-atlas/README.md`
- `/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/ai_infra/ai-infra-research/patterns/pass-error-cases/README.md`
- `/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch/ai_infra/ai-infra-research/reports/llm-compute/diagram-legend-library/OBJECT-SYSTEM.md`、`visual-system.js`（tokens/role/memory 段）。

source checkout HEAD：`9936a1a`（用户核对）。参考指纹记录：`/tmp/pypto-v59-review/reference-hashes.json`，其中 `npu-memory-atlas/index.html` `d28e3af6…fb32d`、`pass-error-cases/index.html` `088db958…cdf3`、`OBJECT-SYSTEM.md` `13f3bfd8…5fe7`、`inventory.json` `97c0255f…22d4a`、`visual-system.js` `dfe3ce4b…67eee8`（后两者与 manifest 既有 provenance 一致）。

据此修正：告警贴近对象、用宿主 token 与实心状态色、不靠文字色单独承担告警；`memory()` 是 surface texture 不是容量刻度，故不用于预算条；没有精确 glyph 时用明确语义名的中性表达；`--ss-normal` 在本页未定义，已改用 `--ss-text`/`--ss-anomaly` 并带 fallback。未运行参考库自带测试，也未复制其 Pattern 实现。

其他可追溯来源为仓库内既有 provenance：

- `manifest.json` → `glyphProvenance.manifestSource = ai-infra-glyphs/assets/source-manifest.json`，`kind = generated-distribution-snapshot`。
- `source-manifest.json` 中登记的生成快照指纹：
  - `op-icons.js` ← `reports/llm-compute/diagram-legend-library/op-icons.js`，SHA-256 `a2d430dcf655d38bcb09428f7b2645990e761a3b6abee1b3401b8cc18e804408`
  - `visual-system.js` ← `reports/llm-compute/diagram-legend-library/visual-system.js`，SHA-256 `dfe3ce4b8fef227778dfde20bb5ceb22ab1a5fbd293cec6a7eaca4791f67eee8`
  - `inventory.json` ← `reports/llm-compute/diagram-legend-library/inventory.json`，SHA-256 `97c0255fefd311cc8914b63680dd435ac64719ef5681ce1a34f14d71dbe22d4a`
  - `legend-library.html` ← `reports/llm-compute/diagram-legend-library/index.html`，SHA-256 `3ad38df6b34839e92916ce58f7571355c11edd649dab1df094c505a78ed8053c`
- `app.js` 中已有 `compareGlyphs` 内联 VisualSystem 子集，注释指向同一 `dfe3ce4b…` 快照；继续在 diff 视图复用，未复制为新的容量图实现。其 `memory()` 是 surface texture，按来源语义不是容量刻度，因此未用于 192 KB / 234 KB 预算条。
- 容量图使用本仓库自有 SVG 绘制，标注“每核 Vec/UB 存储空间 · 中性容量模型”，没有构造 910B 物理拓扑或 950 硬件图。

## 静态检查

已实际运行 `node --check app.js && node --check data.js`，输出 `STATIC_OK`（两文件均通过）。另运行 `JSON.parse(manifest.json)`，输出 `MANIFEST_OK`。未运行测试套件；浏览器缺陷由用户独立发现并复验，本会话未重新做浏览器验收。历史备注：早期会话曾因工具权限无法运行 shell，本轮已恢复并实际执行检查。

## 本轮缺陷修复

- `renderInterventionCard`：`META` 与后续 `m.` 命名不一致导致 Act4 报警卡打不开；统一为 `const m = {…}[key]`，并保留 `ha-*` 与内部 `refute/gate/fork` 双向兼容。
- `buildInterventionSvg`：按内部 key 正确分派三张图；refute 显示 #9 2.46× 与 #10 1.08×（明确后续历史记录，移除假造的 ≤1.5× 硬目标）；gate 显示当前 v1 ≤+10% 有效、已采集 +5.5%/+4.8%，v3 ≤+2.0% 标为拟议/未生效，批准前不称失效；fork 显示拟定快路径，#11 只在 Act5 作为历史结果。
- Act3（data-act=2）：过滤 `runningInAct:2` 带来的 #10 运行中候选；剪枝拍板只给出“进入 Act4”转场，不默认声称正在编排。
- 新增 `updateStageAlert()` 与 `#stageAlertChip`：Act3 贴近 #9、Act4 贴近 #10 的小实心告警入口，显示待核查/已选路线并打开对应卡；不新增大面板，不遮挡底部导航。
- #5 图重构：SVG 仅保留两条容量、单位与预算/需求/超限关键读数（14/13px），型号、未知证据与“编译期片上预算拦截，未上板未计时”改为 12px HTML 可换行正文；关键读数避开 58px 相邻重叠；使用已定义 token，移除未定义的 `--ss-normal` 与不必要元说明；六维雷达保留。
- 跨阶段一致性：切换 Act/重演关闭旧决策与约束弹层并清空 active id；回退/ship-v1 后不生成 #11、不显示 Fork 成功；Act5 决策只读并提供“返回 Act4 重演”。

## 最后一组一致性修复

- `loadActSnapshot` 同时关闭 `auditPanel`、重置 `auditToggle[aria-expanded=false]`、隐藏 `demoHoverTip`，消除进入 Act4 后残留 Act3 抽屉。
- 抽屉卡在 Act<4 去除 `#11 · 6/6 PASS` chip 与 `compare-10-11` 链接，改显示“未产生新结果 · 无 #11”；Act4 的 refute 卡只读并给“返回 Act3 重演”；未查看原因时点选项先打开原因卡，不直接拍板。
- 约束变更泛化 SVG 在 Act<4 不画 `#11 -1.8%` 未来点，只显示 #7/#10 与门禁阈值；Act5 历史态才显示 #11。
- 聚焦卡标题按未看/已看待拍板/已选更新；v3 后 footer 写“#10 原始 206.1 μs · v3 失效”（红色），主场景达标但总体失效；scope chips 允许换行。
- Act4 左上关键读数改为当前 #10 206.1 μs，标注 `主场景达标 · 边界待复核`，v3 后改为 `主场景达标 · 边界失效`；Act5 仍 214.0 μs，评估引擎未改。
- Workspace 时间口径：`#5.scenarioConstraint` 改为 `workspaceBudgetV1KB:128` / `workspaceBudgetV3KB:64`，图中现读 `state.contract.maxWorkspaceKB` 与契约版本（Act3/v1 显示 128，收紧后 v3 显示 64），180 KB 需求按实际比例绘制不截断。#5 当轮项目预算为 v1 128 KB，v3 64 KB 是后续门禁；编译拦截依据是 Vec 静态 234 KB > 案例预算 192 KB，Workspace 180 KB 仅独立项目预算对照，不据此编造另一条编译诊断。说明放在 12px HTML 正文，六维雷达与 Vec 关键读数不变。
- 同源收口：`renderContractDrawer` 的 Workspace rail、`hwTip` 与 `wsBar` 分母/tooltip 均改读 `state.contract.maxWorkspaceKB` 并显示当前版本（v1 128 / v3 64），当前实测 136/32 展示不变；聚焦卡 footer 去掉与 strong `#10` 重复的 ID，Act3 未载入 #10 时显示“#10 待进入 Act4 载入历史”。

## 未核验项

- `rawCaptureVerified = false`、`declaredRevisionVerified = false`：原始设备采集与声明 revision 未核验。
- 910B2 物理容量未核实；Runtime 保留量未采集；192 KB 仅为案例配置/场景记录预算，不是芯片物理上限。
- Workspace 180 KB 与项目 64 KB 上限为独立对照，不与 Vec 预算混算；未称为 HBM 耗尽。
- 三份 FP32 得分 Tile 仅为案例说明，来源未给每份字节数，未折算。
- 外部技能与参考库已按上述范围读取，但未运行其测试，未声称迁移完整 Pattern；参考案例数值不作为本案例硬件事实。
- 未重算改动后文件的 SHA-256；`manifest.json` 中 `localFileFingerprints` 为 v58 历史值，已标注 `stale-v59-recompute-required`。
- 浏览器布局、交互与可见文案未由本会话重新验收，需用户独立验收；本轮修复针对用户 1440/1920 深浅截图反馈，未覆盖窄屏。
