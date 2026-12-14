# Codex 开场与四幕验证

仅修改 `Design/full-stroy/v2/`，未提交、推送或修改多轮对照视图。

入口：http://127.0.0.1:4173/Design/full-stroy/v2/

Act 1 对照用户提供的 Codex macOS 截图制作：44px 图标栏、224px 项目侧栏、云端终端图标与居中标题、660px 双层底部输入框；浅色主画布为 #FFFFFF，侧栏为 #F7F7F8。项目与近期会话全部采用虚构 AI Infra 算子内容。输入立即预填，发送或回车即时显示约束 v1，手动确认后约 400ms 交接至画布；新聊天或返回 Act 1 均重置开场。

四幕结构：

- Act 1：Codex 开场，发送需求、确认约束。
- Act 2：#0 基线至 Round 5 自动逐轮展开；每轮 740ms，五轮共 3700ms，再等待 550ms 显示停滞云、#9 核间负载诊断与专家决策，总计 4250ms（另有浏览器绘制耗时）。选择推荐方案进入 Act 3。
- Act 3：#10 边界泛化告警与收紧 v3 / Fork 决策，推荐方案进入 Act 4。
- Act 4：#11 214.0 μs、2.25×、6/6 门禁、v3 收敛验收。

底部四幕导航、URL ?act=1..4、重播、减少动态效果均已适配。减少动态效果直接落到 Act 2 完整告警；播放中切换幕、切换对照或门禁、打开详情或弹层均取消后续轮次定时器。演进地形、分支泳道和两种极坐标布局均检查逐轮节点、轴与读数；扇区模式补充当前已展开轮次标记。

验证：

- node --check app.js / data.js、git diff --check。
- codex-opening.py：深浅主题 × 1440×900 / 1280×800；开场无滚动溢出或输入裁切、无参考图私人文字；发送、确认、四种画布自动逐轮演进、推荐决策、四幕导航、URL、取消与减少动态效果；页面与控制台错误为零。
- intervention-copy.py：原有 19 项检查，适配四幕索引；保留原有用例与截图名称。
- inspector-isolation.py：原有 786 项一致性断言，适配四幕索引；4 种布局 × 3 个选中实验。

截图位于 screenshots/：

- act1-codex-start-dark-1440.png
- act1-codex-start-light-1440.png
- act1-codex-start-1280.png
- act1-codex-constraint-dark-1440.png
- act2-after-launch.png / act2-anim-r0.png
- act2-settled-alert.png
- act3-boundary-alert.png
- act4-converged.png

机器记录：screenshots/codex-opening-verification.json、screenshots/six-act-intervention-copy/verification.json、screenshots/six-act-inspector-isolation/verification.json。既有目录名保留以避免打断已有证据链接。
