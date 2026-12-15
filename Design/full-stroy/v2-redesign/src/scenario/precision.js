// The #4 investigation uses the same context and evidence as full-stroy/v2/story-flow.js.
const EVIDENCE = 'precision-seed-43-full-v2';

export function precisionContext(state, run) {
  return {
    schema: 'pto-story-context-v1', scope: run.scope, candidate: run.id,
    run: 'scenario-exp-' + run.seq, version: state.contract.version,
    input: EVIDENCE, workItem: 'rank0/token0/SB0/HB0', tensor: 'operator_output',
    reference: 'same-input-fp64-full-v2', investigation: 'precision',
    sourceKind: 'scenario-record', returnPage: 'v2-redesign',
    returnAct: state.act, returnRound: Math.max(...state.runs.map(r => r.round)),
  };
}

export function isPrecisionResult(event, frame) {
  const msg = event.data;
  return event.origin === location.origin && event.source === frame.contentWindow
    && !!frame.dataset.storyContext && msg?.type === 'pto-story-investigation-result'
    && JSON.stringify(msg.context) === frame.dataset.storyContext
    && msg.context.candidate === '#4' && msg.evidence === EVIDENCE
    && msg.disposition === 'rollback-parent' && msg.rollbackTo === '#2'
    && msg.result?.pass === true && msg.performanceRetested === false
    && Number.isInteger(msg.faultResult?.failed) && msg.faultResult.count === msg.result.count;
}

export function recordPrecision(state, report = null) {
  const title = report ? '#4 精度调查已处置 → #2' : '#4 专家采用推荐处置 → #2';
  if (!state.auditEvents.some(e => e.title === title)) {
    state.auditEvents.push({
      ts: report ? '调查返回' : '专家处置', kind: 'human', title,
      detail: report
        ? `seed43 全尺寸：${report.firstFailure} 首个超差；qk_oi 故障 ${report.faultResult.failed}/${report.faultResult.count}，修复 ${report.result.failed}/${report.result.count}；块内未归一化中间输出，非设备 Dump，最终输出未采集，无性能复测。`
        : '保留 Ring、撤销提前舍入并回退 #2；记录处置动作，未执行设备精度复验或性能复测。',
    });
  }
  if (!state.reflexionRules.some(r => r.id === 'rx-2')) {
    state.reflexionRules.unshift({
      id: 'rx-2', source: report ? '#4 同输入故障注入演算' : '#4 专家推荐处置',
      rule: '保留 Ring，撤销 QK 送出前的提前 BF16 舍入，回退 #2；保留原有 qk_exp_bf16 Cast。',
    });
  }
}
