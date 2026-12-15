export function applyScenario(state, actNum, D, syncStoryLanes, syncStoryAnchors) {
    state.lanes = D.BASE_LANES
      .map((l) => ({ ...l, status: l.statusByAct[Math.max(1, actNum - 1)] || 'hidden' }))
      .filter((l) => l.status !== 'hidden');

    state.runs = D.BASE_RUNS
      .filter((r) => r.actIntro <= Math.max(1, actNum - 1) || r.runningInAct === Math.max(1, actNum - 1))
      .map((r) => ({ ...r, isRunning: r.runningInAct === Math.max(1, actNum - 1) && r.actIntro > Math.max(1, actNum - 1) }));
    // #11 是 Act 4 的历史结果；Act 3 未拍板 Fork 前不得出现，也不得伪装成新测。
    if (actNum === 3) state.runs = state.runs.filter((r) => r.id !== '#11');
    // Act 2（data-act=1）未拍板剪枝前不得出现 #10 运行中候选；拍板后也只是“进入 Act 3”加载历史。
    if (actNum === 2) state.runs = state.runs.filter((r) => r.id !== '#10');
    syncStoryLanes();

    state.humanAnchors = [];
    if (actNum >= 3) {
      state.humanAnchors.push({
        id: 'ha-refute',
        x: 6.52,
        laneId: 'lane-dispatch',
        nearRunId: '#10',
        shortLabel: '反证转编排',
        detail: 'Perf Lane 实测 CG 0~11 与 CG 12~23 极差 2.5×，剪枝停滞的 InCore 路径并转向编排与派发。',
        ts: '14:14:20',
      });
    }
    syncStoryAnchors();

    state.reflexionRules = [
      { id: 'rx-1', source: 'Pass 编译观测 · #5 / P36', rule: 'UB 同时驻留不超过 2 槽位；三级预取静态需求 234 KB 超出 192 KB 案例预算 +42 KB。' },
      { id: 'rx-2', source: '失败回退 (#4)', rule: 'QK 送出前保留 FP32；保留算法原有 qk_exp_bf16 Cast，#4 回退 #2，未复测性能。' },
    ];
    if (actNum >= 2) {
      state.reflexionRules.unshift({
        id: 'rx-3',
        source: '手动反证',
        rule: '24 核组极差 >1.5× 时，停止在 InCore 微调预取，优先排查 pl.spmd 分核同余碰撞。',
      });
    }
    if (actNum >= 4) {
      state.reflexionRules.unshift({
        id: 'rx-4',
        source: '约束变更 (v3)',
        rule: '引入 qk_order 轮转表时，必须为 t_dim<=4 保留直通快路径，避免小 Shape 退化。',
      });
    }

    state.auditEvents = [
      { ts: '14:02:08', kind: 'contract', title: '约束 v1 立项生效', detail: '锁定 Ascend 910B2 指纹 910b2-cg24-a5c8e41d，预算上限 30 轮。' },
      { ts: '14:03:12', kind: 'system', title: '#0 基线实测完成', detail: '[32,4096] 482.0μs，Roofline 34.2%，24 核组极差 2.50×。' },
    ];
    if (actNum >= 2) {
      state.auditEvents.push(
        { ts: '14:06:44', kind: 'success', title: '#3 成为当前最优 (398.0μs)', detail: 'InCore 双缓冲预取降延迟 -17.4%。' },
        { ts: '14:11:09', kind: 'system', title: '连续 3 轮集中在 InCore 且无新收益', detail: '#6→#8→#9 耗时 395→396→393μs，核组极差仍 2.46×；#4/#5 失败回退。' }
      );
    }
    if (actNum >= 2) {
      state.auditEvents.push(state.story.refute.choice === 'prune-dispatch'
        ? { ts: '14:14:20', kind: 'human', title: '◆ 已拍板：转向 24 核错峰编排', detail: 'Perf Lane 核间双峰反证，剪枝单核路线。' }
        : { ts: '14:14:20', kind: 'system', title: '单核优化停滞', detail: '连续 3 轮停滞，核极差 2.46×，待确认转向。' });
    }
    if (actNum >= 3) {
      state.auditEvents.push(
        { ts: '14:17:52', kind: 'contract', title: '#10 存在风险挂起 (206.1μs)', detail: '主 Shape -57.2%，但 [1,128] 退化 +5.5%、精度裕度 17%。' }
      );
    }
    if (actNum >= 4) {
      state.auditEvents.push(
        { ts: '14:19:42', kind: 'contract', title: '约束变更 v1 → v3 生效', detail: '锁定 [1,128] ≤2.0% 与裕度 ≥20%，#10 标记为 v3 失效。' },
        { ts: '14:20:05', kind: 'human', title: '◆ 从 #10 Fork 小 Shape 快路径', detail: '保留错峰分核，压缩 Workspace 至 32KB。' },
        { ts: '14:23:18', kind: 'success', title: '#11 全门禁通过 (214.0μs)', detail: '6/6 门禁全通过，[1,128] -1.8%，精度裕度 74%。' }
      );
    }

    if (actNum >= 2) state.auditEvents.splice(2, 0, {ts:'14:08:20',kind:'human',title:'已沉淀 UB 内存禁区（≤2 槽位）',detail:'Pass 编译观测 · #5 / P36：234 KB 超出 192 KB 预算 +42 KB，编译拦截；继续演进。'});

    state.threadMessages = [
      { role: 'system', ts: '14:02', text: `已锁定 ${state.contract.chip} · 指纹 ${state.contract.fingerprint} · 约束 ${state.contract.version}` },
    ];
    if (actNum === 2) {
      state.threadMessages.push(
        { role: 'agent', ts: '14:11', text: '#6 / #8 / #9 耗时 394.6 / 396.2 / 393.1 μs，#9 核间极差 2.46×。停滞告警待核查。' },
        { role: 'agent', ts: '14:12', text: '请先在「核查候选」查看反证原因；1.08× 是 #10 后续历史结果，批准前不作为新测结果。' }
      );
    } else if (actNum === 3) {
      state.threadMessages.push(
        { role: 'agent', ts: '14:18', text: 'v1 有效：#10 主 Shape 206.1 μs 已达 ≤220 μs。边界告警待核查。' },
        { role: 'agent', ts: '14:18', text: 'Agent 复核已采集边界数据：[1,128] +5.5%、+64 尾块 +4.8%（非新跑 Canary）。查看原因仅核查，不会自动升级 v3。' }
      );
    } else {
      state.threadMessages.push(
        { role: 'agent', ts: '14:23', text: `#11 历史记录符合 ${state.contract.version} 全部 6 项门禁：[32,4096] 214.0μs (2.25×)，[1,128] -1.8%，Workspace 32KB。可前往验收门禁核查。` }
      );
    }

    if (actNum === 2) {
      state.selectedRunId = '#9';
      state.bullseyeFocusId = '#9';
      state.gateCandidateId = '#3';
    } else if (actNum === 3) {
      state.selectedRunId = '#10';
      state.bullseyeFocusId = '#10';
      state.gateCandidateId = '#10';
      state.diffRunIds = ['#0', '#3', '#10'];
    } else {
      state.selectedRunId = '#11';
      state.bullseyeFocusId = '#11';
      state.gateCandidateId = '#11';
      state.diffRunIds = ['#0', '#3', '#10', '#11'];
    }

}
