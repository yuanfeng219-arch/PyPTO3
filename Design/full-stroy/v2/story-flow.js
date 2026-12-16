/* Explicit investigation stops, with no device measurement fabrication. */
(function (global) {
  'use strict';
  let api, state, D, $;
  const rounds = [
    ['R0 · #0 基线 482 μs','同一主场景建立基线。已约定 Golden、小 Shape、稀疏分布、尾块与预算的验收范围。','继续 R1 · 双缓冲与 Ring'],
    ['R1 · #1 436.4 μs / #2 452 μs','#1 QK 分块双缓冲；#2 Ring 复用。保留各自父子关系，继续验证。','继续 R2 · stage2 与提前降精度'],
    ['R2 · #3 阶段最佳 / #4 精度失败','#3 stage2：398 μs。#4 从父 #2 的 452 μs 改善至 410 μs（−9.3%），Golden 未通过；先调查精度，再继续 R3。','继续 R3 · 编译容量调查'],
    ['R3 · #5 编译拦截 / #7 低裕度','#5 从 #3 试 stage3：234 KB > 案例预算 192 KB，没有设备耗时。#7 从 #2 原位写回 421.5 μs：v1 通过但裕度低，v3 收紧后失效；历史不改。','记录 ≤2 槽规则，继续 R4'],
    ['R4 · #6 偏置折叠 394.6 μs','沿 #3 路线继续，收益很小，尚不把单轮改善当作稳定收益。','继续 R5 · Tile 参数'],
    ['R5 · #8 Tile 参数 396.2 μs','与 #6 样本包络重叠；保留波动和父子关系，继续最后一轮预取核查。','继续 R6 · 预取微调'],
    ['R6 · #9 393.1 μs，三轮停滞','#6/#8/#9 样本区间重叠。依次核查工作项分配、执行依赖和设备长尾；SB 类型本身不构成慢的证据。','记录停滞决策，继续 R7'],
    ['R7 · #10 206.1 μs，整体待修复','主场景达标；小 Shape +5.5%、尾块 +4.8%，整体不能采用。分别修复编排固定成本与尾块有效范围/额外成本。','记录两项修复，继续 R8'],
    ['R8 · #11 214 μs，整体收敛','保留错峰分核，加入小 Shape 直通与尾块适配。小 Shape −1.8%、尾块 +0.6%；比较 #0/#10/#11，不能以最快耗时代替全部门禁。','对照 #0 / #10 / #11']
  ];
  function configure(options) { api=options;state=api.state;D=api.data;$=api.$;state.storyRound=0;state.precisionDisposition=null; }
  function sync() {
    const r=state.storyRound;
    state.runs=D.BASE_RUNS.filter(x=>x.round<=r).map(x=>({...x,isRunning:false}));
    state.evolutionStep=state.act===1?(r>=3?4:r):state.act===2?(r>=6?4:r-3):6;
    const best=state.runs.filter(x=>x.buildOk&&x.testsOk&&!['invalid','fail'].includes(D.evaluateRun(x,state.contract).overall)).sort((a,b)=>a.p0Latency-b.p0Latency)[0];
    state.selectedRunId=r===2?'#4':r===3?'#5':best?.id||'#0';
    state.bullseyeFocusId=state.selectedRunId;state.gateCandidateId=best?.id||'#0';
    state.alertEvidenceOpen=[2,3,6,7].includes(r);state.inspectorOpen=false;
    state.threadMessages=[{role:'agent',ts:'场景记录',text:rounds[r][1]}];
    if(r<6)state.auditEvents=state.auditEvents.filter(x=>!/停滞|连续 3 轮|#10|#11/.test(x.title));
    if(r<3)state.reflexionRules=state.reflexionRules.filter(x=>x.id!=='rx-1');
    if(r<2)state.reflexionRules=state.reflexionRules.filter(x=>x.id!=='rx-2');
  }
  function reset(act) { state.pendingExpertRound=null;state.storyRound=act<=1?0:act===2?3:act===3?7:8;state.precisionDisposition=act>=2?'rollback-2':null;state.generalizationDisposition=null;state.stagnationVisited=[];state.passDisposition=null;state.passDecision=null;if(act)sync(); }
  function advance(r) {
    api.cancelAuto();state.pendingExpertRound=null;
    const act=r<=3?1:r<=6?2:r===7?3:4, disposition=state.precisionDisposition,passDisposition=state.passDisposition;
    const records=state.auditEvents.filter(x=>/调查已处置|调查返回|泛化修复已记录|专家|两级流水/.test(x.title));
    const rules=state.reflexionRules.filter(x=>/disposition|^rx-1/.test(x.id));
    if(act!==state.act)api.loadAct(act,{keepView:true});
    state.auditEvents.push(...records.filter(x=>!state.auditEvents.some(y=>y.title===x.title)));
    state.reflexionRules.push(...rules.filter(x=>!state.reflexionRules.some(y=>y.id===x.id)));
    state.precisionDisposition=disposition||(r>2?'rollback-2':null);state.passDisposition=passDisposition;state.passDecision=passDisposition?'ub-ban':state.passDecision;state.storyRound=r;state.alertDockDismissed=false;state.alertHoldMode=false;sync();recordLocation();api.render();
  }
  function confirm(r) {
    if(state.globalPaused){state.pendingExpertRound=r;api.toast('方案已确认；自动探索仍暂停，点击播放恢复。');api.render();return;}
    advance(r);
  }
  function recordLocation(){
    const url=new URL(location.href);url.searchParams.set('act',String(state.act+1));
    if(state.act===0)url.searchParams.delete('round');else url.searchParams.set('round',String(state.storyRound));
    if(state.globalPaused)url.searchParams.set('paused','1');else url.searchParams.delete('paused');
    url.searchParams.delete('precisionDisposition');url.searchParams.delete('generalizationDisposition');history.replaceState(null,'',url);
  }
  function context(run, investigation) {
    return {schema:'pto-story-context-v1',scope:D.CASE_CONTRACT.scope,candidate:run?.id||'#4',run:'scenario-exp-'+(run?.seq??4),version:state.contract.version,input:investigation==='precision'?'precision-seed-43-full-v2':'scenario-32x4096',workItem:'rank0/token0/SB0/HB0',tensor:investigation==='precision'?'operator_output':'qk_kv',reference:investigation==='precision'?'same-input-fp64-full-v2':'data.js-scenario-record',investigation,sourceKind:'scenario-record',returnAct:state.act,returnRound:state.storyRound};
  }
  function render() {
    $('storyRoundControl')?.remove();
    $('storyContinueBtn')?.remove();
  }
  function disposePrecision(){
    state.precisionDisposition='rollback-2';
    state.reflexionRules=state.reflexionRules.filter(r=>r.id!=='rx-2-disposition');
    state.reflexionRules.unshift({id:'rx-2-disposition',source:'#4 专家推荐处置',rule:'保留 Ring，撤销 QK 送出前的提前 BF16 舍入，回退 #2；保留原有 qk_exp_bf16 Cast。'});
    state.auditEvents.push({ts:'专家处置',kind:'human',title:'#4 专家采用推荐处置 → #2',detail:'保留 Ring、撤销提前舍入并回退 #2；记录处置动作，未执行设备精度复验或性能复测。'});
    confirm(3);
  }
  function openPrecision(){const run=state.runs.find(r=>r.id==='#4');api.openTool('compute-explorer',run,{focusView:'graph',investigation:'precision'});}
  function next(){
    if(state.act===0){api.launch();return;}
    const r=state.storyRound;
    if([2,3,6,7].includes(r)){state.alertDockDismissed=false;state.alertHoldMode=false;state.alertEvidenceOpen=true;api.render();return;}
    if(r>=8){state.diffRunIds=['#0','#10','#11'];state.activeView='diff';api.render();return;}
    advance(r+1);
  }
  function clearPassRecord(){try{sessionStorage.removeItem('pto-full-story-pass-record-v1');}catch(_){} }
  function receive(event) {
    const frame=$('toolModalIframe'),msg=event.data;
    // Local files may have an opaque origin even when location.origin is file://.
    const localFile=location.protocol==='file:'&&frame?.src.startsWith('file:')&&event.origin==='null';
    if(!frame||frame.hidden||event.source!==frame.contentWindow||(!localFile&&event.origin!==location.origin)||msg?.type!=='pto-story-investigation-result')return;
    let expected;try{expected=JSON.parse(decodeURIComponent((frame.dataset.storyContext||'').slice('&storyContext='.length)));}catch(_){return;}
    if(JSON.stringify(msg.context)!==JSON.stringify(expected)||msg.performanceRetested!==false)return;
    if(msg.context.candidate==='#10'&&msg.disposition==='fork-fastpath-tail'&&msg.smallShapeFix&&msg.tailFix){
      state.generalizationDisposition='fork-fastpath-tail';
      state.auditEvents.push({ts:'调查返回',kind:'human',title:'#10 泛化修复已记录',detail:'保留错峰分核，小 Shape 直通与尾块有效范围适配；后续 R8 加载历史复验，无新测量。'});
      state.reflexionRules.unshift({id:'rx-gen-disposition',source:'#10 泛化调查',rule:'小 Shape 固定成本与尾块有效范围分别处理；不可仅以主场景最快通过全部门禁。'});
      api.closeTool();render();api.toast('已记录小 Shape 与尾块两项修复，可继续 R8');return;
    }
    if(msg.context.candidate!=='#4'||msg.context.investigation!=='precision'||msg.disposition!=='rollback-parent'||msg.rollbackTo!=='#2'||msg.evidence!=='precision-seed-43-full-v2'||!msg.result?.pass)return;
    state.precisionDisposition='rollback-2';
    state.reflexionRules.unshift({id:'rx-2-disposition',source:'#4 同输入故障注入演算',rule:'撤销 QK 送出前 BF16 舍入，保留 Ring 与 qk_exp_bf16；回退 #2，未复测性能。'});
    state.auditEvents.push({ts:'调查返回',kind:'human',title:'#4 精度调查已处置 → #2',detail:`seed43 全尺寸：${msg.firstFailure} 首个超差；qk_oi 故障 ${msg.faultResult?.failed}/${msg.faultResult?.count}，修复 ${msg.result.failed}/${msg.result.count}；块内未归一化中间输出，非设备 Dump，最终输出未采集，无性能复测。`});
    api.closeTool();state.inspectorOpen=false;state.alertDockDismissed=false;state.alertEvidenceOpen=true;state.alertDockFeedback='精度处置已记录：回退 #2，同输入复验恢复，未复测性能。请确认继续 R3。';api.render();api.toast('已记录 #4 处置，等待专家确认继续 R3');
  }
  global.PtoStoryFlow=Object.freeze({configure,reset,sync,render,context,next,confirm,receive,advance,openPrecision,disposePrecision,clearPassRecord,recordLocation,getState:()=>({round:state.storyRound,paused:state.globalPaused,pendingExpertRound:state.pendingExpertRound,autoPlaying:state.isPlaying,passDisposition:state.passDisposition,precisionDisposition:state.precisionDisposition,generalizationDisposition:state.generalizationDisposition,stagnationVisited:state.stagnationVisited,visibleRuns:state.runs.map(r=>r.id),contract:state.contract.version,selection:state.selectedRunId,expertChoices:structuredClone(state.story),records:state.auditEvents.filter(x=>/调查已处置|调查返回|泛化修复|专家|两级流水/.test(x.title))})});
})(window);
