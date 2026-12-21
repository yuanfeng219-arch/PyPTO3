export function createGateView({ D, $, state, cancelEvolution, compareRunTitle, escapeHtml, nowTs, openGenericModal, renderAll, renderShell, saveViewState, showToast, syncDesktop, onReport }) {
  // ---------- VIEW 3: Acceptance Gate (Scenario A #11 vs Scenario D #10) ----------
  // v47 release console. Metrics stay in the original contract/data vocabulary.
  const GATE_AXES = {
    gen: {label:'延迟 × 泛化退化',title:'小 Shape 退化 (%)',min:-4,max:8,ticks:[-4,-2,0,2,4,6,8],value:r=>r.p1RegressionPct,format:v=>(v>0?'+':'')+v.toFixed(1)+'%'},
    mem: {label:'延迟 × Vec 内存',title:'片上 Vec 占用 (KB)',min:80,max:260,ticks:[80,112,152,192,224,260],value:r=>r.vecKB,format:v=>v+' KB'},
    acc: {label:'延迟 × 精度误差',title:'Golden 误差 · 对数轴',min:-5,max:-1,ticks:[1e-5,1e-4,1e-3,1e-2,1e-1],value:r=>parseFloat(r.maxRelErr),format:v=>v.toExponential(2)},
  };
  let gateMorphFrame=0;
  function gateTarget() {return state.contract.targetUs ?? D.getTargetLatencyUs(state.contract);}
  function gateRegression() {return state.contract.maxRegPct ?? state.contract.p1MaxRegressionPct;}
  function gateHardFail(r) {
    const ev=D.evaluateRun(r,state.contract);
    return !r.buildOk||!r.testsOk||['hardware','correctness','precision','engineering'].some(k=>ev.dims[k]==='fail');
  }
  function gateCoverage(r) {
    const target=gateTarget(),reg=gateRegression(),v=(n,suffix='')=>Number.isFinite(n)?n.toFixed(1)+suffix:'未采集';
    const pct=n=>(n>0?'+':'')+v(n,'%');
    const hardware=!r.buildOk||r.vecKB>state.contract.vecLimitKB;
    const accuracy=!r.testsOk||r.precisionMarginPct<state.contract.minPrecisionMarginPct;
    return D.COVERAGE_SHAPES.map((s,i)=>{
      let status='PASS',metric='',ratio=.88;
      if(!r.buildOk){status='WARN';metric='编译阻断 · 未执行';ratio=.18;}
      switch(i){
        case 0: metric=Number.isFinite(r.p0Latency)?v(r.p0Latency,'μs')+(r.p0Latency>target?' · 未达 '+target+'μs':' · 目标内'):'未计时 · Vec 静态越界';if(!r.buildOk||!r.testsOk)status='FAIL';else if(r.p0Latency>target)status='WARN';ratio=Number.isFinite(r.p0Latency)?Math.min(1,target/r.p0Latency):1;break;
        case 1: if(r.buildOk){metric='Vec '+r.vecKB+' / '+state.contract.vecLimitKB+'KB';if(hardware)status='FAIL';ratio=r.vecKB/state.contract.vecLimitKB;}break;
        case 2: if(r.buildOk){metric=pct(r.p1RegressionPct)+' · ≤+'+reg.toFixed(1)+'%';if(r.p1RegressionPct>reg)status='FAIL';ratio=Math.min(1,Math.abs(r.p1RegressionPct)/Math.max(reg,1));}break;
        case 3: if(r.buildOk){metric=pct(r.tailRegressionPct)+' · ≤+'+reg.toFixed(1)+'%';if(r.tailRegressionPct>reg)status='FAIL';ratio=Math.min(1,Math.abs(r.tailRegressionPct)/Math.max(reg,1));}break;
        case 4: metric='Vec '+r.vecKB+' / '+state.contract.vecLimitKB+'KB';if(hardware)status='FAIL';else if(r.buildOk)metric+=' · 历史覆盖';ratio=Math.min(1,r.vecKB/state.contract.vecLimitKB);break;
        case 5: if(r.buildOk){metric=r.testsOk?'Fixture · 历史 PASS':'Golden 对拍失败';if(!r.testsOk)status='FAIL';}break;
        case 6: if(r.buildOk)metric='8 seeds · 历史覆盖';break;
        case 7: if(r.buildOk){metric='误差 '+r.maxRelErr.split(' ')[0]+' · 裕度 '+r.precisionMarginPct+'%';if(accuracy)status='FAIL';ratio=Math.min(1,parseFloat(r.maxRelErr)/(1/128));}break;
      }
      return {...s,status,metric,ratio};
    });
  }
  function gateVerdict(r) {
    const ev=D.evaluateRun(r,state.contract),hard=gateHardFail(r),coverage=gateCoverage(r);
    const pass=ev.overall==='pass'&&coverage.every(s=>s.status==='PASS');
    const blocked=hard||ev.dims.generalization==='fail'||ev.dims.performance==='fail';
    return {pass,coverage,tone:pass?'pass':blocked?'fail':'warn',
      text:pass?'✓ 可放行 · 约束帕累托唯一前沿解':hard?'✕ 硬约束违规 · 禁止放行':ev.dims.generalization==='fail'?'✕ 红线阻断 · 泛化越界，不可直接放行':ev.dims.performance==='fail'?'✕ 资源契约越界 · 不可放行':'! 未达性能目标 · 仅作保守基线',
      reason:pass?'全部 6 项契约满足，可记录本轮采纳决定。':ev.risks.join('；')||'未达当前主场景性能目标。'};
  }
  function gateRationale(r) {
    const fastest=state.runs.find(x=>x.id==='#10');
    if(r.id==='#11'&&fastest)return `较无约束最快解 #10 仅慢 +${((r.p0Latency/fastest.p0Latency-1)*100).toFixed(1)}% (+${(r.p0Latency-fastest.p0Latency).toFixed(1)}μs)，换回小 Shape ${(r.p1RegressionPct-fastest.p1RegressionPct).toFixed(1)}pp 稳健收益与 ${fastest.vecKB-r.vecKB}KB Vec 裕度。`;
    if(!r.buildOk)return `Vec ${r.vecKB}KB 超出 ${state.contract.vecLimitKB}KB 物理上限，编译中止；尚无设备计时和压力采样。`;
    if(gateHardFail(r))return r.failReason||`精度裕度 ${r.precisionMarginPct}% 低于契约 ≥${state.contract.minPrecisionMarginPct}%，不可用性能收益抵消。`;
    return `主场景 ${r.p0Latency.toFixed(1)}μs；小 Shape ${r.p1RegressionPct>0?'+':''}${r.p1RegressionPct.toFixed(1)}%，尾块 ${r.tailRegressionPct>0?'+':''}${r.tailRegressionPct.toFixed(1)}%；Vec ${r.vecKB}KB。`;
  }
  function renderGateVerdict() {
    const r=state.runs.find(r=>r.id===state.gateCandidateId),v=gateVerdict(r);
    const picks=['#11','#10','#3'];if(!picks.includes(r.id))picks.push(r.id);
    const signed=state.gateSignoffs?.[r.id]===JSON.stringify(state.contract);
    const passCount=v.coverage.filter(s=>s.status==='PASS').length;
    const failCount=v.coverage.filter(s=>s.status==='FAIL').length;
    const shortVerdict=signed?'已签核放行':v.pass?'可放行':gateHardFail(r)?'硬约束违规':v.tone==='fail'?'红线阻断':'保守基线';
    $('gateVerdict').innerHTML=`<header class="gate-card-head"><div class="gate-title-wrap"><svg class="gate-title-ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 2.2 14.5 4.4v4.4c0 3.4-2.3 6.2-5.5 7.2-3.2-1-5.5-3.8-5.5-7.2V4.4L9 2.2Z"/><path d="m6.6 9.1 1.7 1.7 3.3-3.5"/></svg><h3>签核结论</h3></div><div class="gate-head-right"><button id="gateDeepCompare" class="release-deep">多轮对照 ↗</button><button type="button" class="cmp-info-dot" data-tip="硬件 Ascend 910B2 (24 AIC / 48 AIV) · 契约 ${state.contract.version} · 指纹 ${state.contract.fingerprint} · 历史采样记录，原始采集待真机复核" aria-label="查看签核与硬件指纹">i</button></div></header><div class="release-picks">${picks.filter(id=>state.runs.some(x=>x.id===id)).map(id=>`<button data-gate-cand="${id}" aria-pressed="${id===r.id}">${id} ${id==='#11'?'推荐':id==='#10'?'越界':id==='#3'?'保守':'已选'}</button>`).join('')}</div><div class="gate-kpi-block"><div class="gate-kpi-num-row"><strong class="gate-kpi-num mono">${r.p0Latency==null?'未计时':r.p0Latency.toFixed(1)}</strong>${r.p0Latency==null?'':'<span class="gate-kpi-unit mono">μs</span>'}</div><div class="gate-kpi-subrow"><span class="gate-kpi-title">${escapeHtml(r.id==='#3'?'K=128 双缓冲预取':compareRunTitle(r))}</span><span class="gate-tag ${v.tone}">${shortVerdict}</span></div></div><p class="release-rationale">${gateRationale(r)}</p><div class="release-actions"><button id="gateSignoff" class="release-primary" ${!v.pass||signed?'disabled':''}>${signed?'已签核放行 ✓':'确认采纳放行'}</button><button id="generatePrReportBtn" class="release-secondary">验收报告</button></div>`;
    $('gateCoverageCount').textContent=`${r.id} · ${passCount}/8 PASS`;
    $('gateCoverageCount').className=`gate-tag mono ${failCount?'fail':passCount===8?'pass':'warn'}`;
    $('gateBoundaryMatrix').innerHTML=v.coverage.map((s,i)=>`<article class="boundary-cell ${s.status.toLowerCase()}" data-scenario="${i}"><div class="boundary-cell-top"><strong class="mono">${s.shape}</strong>${s.status==='PASS'?'':`<span class="gate-tag ${s.status.toLowerCase()} mono">${s.status}</span>`}</div><p class="boundary-metric mono">${s.metric.replace(/ · (目标内|历史覆盖)/g,'')}</p><div class="boundary-track"><i style="width:${Math.max(.12,s.ratio)*100}%"></i></div></article>`).join('');
    const suffix=r.id.slice(1);
    $('gateArtifacts').innerHTML=`<div class="gate-artifacts-list">${[`decode_sparse_attn_csa_r${suffix}.pto`,`kernel_910b2_r${suffix}.o`,`bench_v3_r${suffix}.json`,`golden_verify_r${suffix}.log`].map((name,i)=>`<span class="gate-artifact-chip mono" data-tip="${r.id} · ${['固定版本源码锚点','Ascend 910B2 编译对象','当前契约压力覆盖摘要','Golden 对拍与误差记录'][i]} · ${!r.buildOk&&i?'编译阻断，产物待生成':'历史产物索引，原始文件待复核'}">${name}</span>`).join('')}</div>`;
    /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#gateVerdict [data-gate-cand]')).forEach(b=>b.onclick=()=>selectGateRun(b.dataset.gateCand));
    $('gateSignoff').onclick=()=>{if(!gateVerdict(r).pass)return;state.gateSignoffs=state.gateSignoffs||{};state.gateSignoffs[r.id]=JSON.stringify(state.contract);state.auditEvents.push({ts:nowTs(),kind:'human',title:`签核放行 ${r.id} · ${state.contract.version}`,detail:`${gateRationale(r)} 历史记录采纳；原始采集待真机复核。`});renderGateVerdict();syncDesktop?.();showToast(`${r.id} 采纳决定已写入版本流水`);};
    $('generatePrReportBtn').onclick=()=>openGateReport(r);
    $('gateDeepCompare').onclick=()=>{state.diffRunIds=r.id==='#11'?['#10','#11']:[r.id,'#11'];state.activeView='diff';saveViewState();renderAll();};
  }
  function openGateReport(r) {
    onReport?.(r.id);
    cancelEvolution();
    const v=gateVerdict(r),content=[`# 验收报告 · ${r.id} · ${state.contract.version}`,v.text,gateRationale(r),'',`硬件：Ascend 910B2 · 24 AIC / 48 AIV`,`复现指纹：${state.contract.fingerprint}`,`Golden 红线：rtol=1/128；最大相对误差：${r.maxRelErr}`,'数据状态：历史采样记录 · 原始采集待真机复核','',...v.coverage.map(s=>`${s.status.padEnd(4)}  ${s.shape} · ${s.metric}`),'',`签核：${state.gateSignoffs?.[r.id]===JSON.stringify(state.contract)?'已采纳放行':'尚未签核'}`].join('\n');
    openGenericModal(`验收报告 · ${r.id}`,`<pre class="code-editor-area" style="margin:0;white-space:pre-wrap;min-height:240px">${escapeHtml(content)}</pre>`,true,content);
  }
  function selectGateRun(id) {
    state.gateCandidateId=id;state.selectedGateRunId=id;state.selectedRunId=id;
    renderGateVerdict();syncGateSelection();renderShell();
  }
  function syncGateSelection() {
    /** @type {NodeListOf<SVGElement>} */ (document.querySelectorAll('#gatePareto [data-gate-run]')).forEach(g=>g.setAttribute('aria-pressed',String(g.dataset.gateRun===state.gateCandidateId)));
  }
  function renderGateView() {
    if(!state.runs.some(r=>r.id===state.gateCandidateId&&!r.isRunning))state.gateCandidateId=state.runs.find(r=>!r.isRunning)?.id;
    if(!state.gateCandidateId)return;
    state.selectedGateRunId=state.gateCandidateId;
    state.gateAxis=state.gateAxis||'gen';
    const runCount=state.runs.filter(r=>!r.isRunning&&r.evidenceGrade!=='candidate').length;
    $('view-gate').innerHTML=`<div class="release-console gate-bento"><div class="release-top"><section class="pareto-stage gate-card gate-card-hero"><header class="gate-card-head"><div class="gate-title-wrap"><svg class="gate-title-ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 15.5V2.5"/><path d="M2.5 15.5h13"/><path d="M5 12.5c2-1.8 3.6-4.5 7.5-7"/><circle cx="7.2" cy="10.2" r="1.4" fill="currentColor" stroke="none"/><circle cx="11.8" cy="6" r="1.4" fill="currentColor" stroke="none"/></svg><h3>帕累托前沿</h3></div><div class="gate-head-right"><div class="pareto-switch" role="group" aria-label="切换目标轴">${Object.entries(GATE_AXES).map(([key,a])=>`<button data-gate-axis="${key}" aria-pressed="${key===state.gateAxis}">${a.label}</button>`).join('')}</div><button type="button" class="cmp-info-dot" data-tip="共 ${runCount} 轮 · 左下绿色区域为契约可行达标区（越左越下越优）；虚线为无约束前沿，空心灰圆为被支配解，× 为硬约束违例；点击任意点切换右侧签核候选。" aria-label="查看帕累托图例说明">i</button></div></header><div class="pareto-svg-wrap"><svg id="gatePareto" role="group" aria-label="多目标设计空间帕累托前沿"></svg></div><p id="gateAxisNote" class="pareto-note" hidden></p></section><aside id="gateVerdict" class="gate-card gate-card-verdict" aria-live="polite"></aside></div><section class="boundary-section gate-card gate-card-wide"><header class="gate-card-head"><div class="gate-title-wrap"><svg class="gate-title-ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="5" height="5" rx="1"/><rect x="10.5" y="2.5" width="5" height="5" rx="1"/><rect x="2.5" y="10.5" width="5" height="5" rx="1"/><rect x="10.5" y="10.5" width="5" height="5" rx="1"/></svg><h3>极端边界与压力覆盖</h3></div><div class="gate-head-right"><span id="gateCoverageCount" class="gate-tag mono"></span><button type="button" id="gateArtifactsToggle" class="cmp-head-toggle" aria-expanded="false">交付产物 ▸</button></div></header><div id="gateArtifacts" class="gate-artifacts-drawer" hidden></div><div id="gateBoundaryMatrix"></div></section></div>`;
    renderGateVerdict();renderGatePlot(false);
    /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('[data-gate-axis]')).forEach(b=>b.onclick=()=>{if(b.dataset.gateAxis===state.gateAxis)return;state.gateAxis=b.dataset.gateAxis;/** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('[data-gate-axis]')).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderGatePlot(true);});
    const artBtn=$('gateArtifactsToggle'),artPanel=$('gateArtifacts');
    if(artBtn&&artPanel){artBtn.onclick=()=>{const open=artPanel.hidden;artPanel.hidden=!open;artBtn.setAttribute('aria-expanded',String(open));artBtn.textContent=`交付产物 ${open?'▾':'▸'}`;};}
  }
  function renderGatePlot(animate) {
    cancelAnimationFrame(gateMorphFrame);
    const svg=$('gatePareto'),axis=GATE_AXES[state.gateAxis],mode=state.gateAxis;
    // v50: measure the live stage so 1 SVG unit === 1 CSS pixel at every viewport.
    const parent=svg.parentElement,pc=getComputedStyle(parent);
    const avail=parent.clientWidth-parseFloat(pc.paddingLeft||'0')-parseFloat(pc.paddingRight||'0');
    const W=Math.max(580,Math.round(avail||760));
    const H=window.innerHeight>=960?300:268;
    svg.setAttribute('width',W);svg.setAttribute('height',H);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const runs=state.runs.filter(r=>!r.isRunning&&r.evidenceGrade!=='candidate');
    const left=58,right=W-22,top=34,bottom=H-44;
    const x=v=>left+(Math.max(160,Math.min(520,v))-160)/360*(right-left);
    const y=v=>bottom-((mode==='acc'?Math.log10(v):v)-axis.min)/(axis.max-axis.min)*(bottom-top);
    const wall=mode==='gen'?gateRegression():mode==='mem'?state.contract.vecLimitKB:1/128;
    const clampY=v=>Math.max(top,Math.min(bottom,y(v)));
    const points=runs.map(r=>{const val=axis.value(r),measured=Number.isFinite(val)&&Number.isFinite(r.p0Latency);return {r,val,measured,x:measured?x(r.p0Latency):right-10,y:Number.isFinite(val)?clampY(val):top+17};});
    const valid=points.filter(p=>p.measured&&!gateHardFail(p.r));
    const dominates=(a,b)=>a.r.p0Latency<=b.r.p0Latency&&a.val<=b.val&&(a.r.p0Latency<b.r.p0Latency||a.val<b.val);
    const frontier=valid.filter(p=>!valid.some(q=>dominates(q,p))).sort((a,b)=>a.x-b.x);
    const frontierIds=new Set(frontier.map(p=>p.r.id));
    const oldFrontier=svg.querySelector('#gateFrontier')?.getAttribute('d');
    const old={};svg.querySelectorAll('[data-gate-run]').forEach(g=>{const c=g.querySelector('.pareto-dot');old[g.dataset.gateRun]={x:+c.getAttribute('cx'),y:+c.getAttribute('cy')};});
    const txt=(xx,yy,s,cls='',anchor='start')=>`<text x="${xx}" y="${yy}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
    const line=(x1,y1,x2,y2,cls)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
    const wallY=clampY(wall),targetX=x(gateTarget());
    const feasW=Math.max(0,targetX-left),feasH=Math.max(0,bottom-wallY);
    svg.innerHTML=`<defs><pattern id="gateFeasibleGrad" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="8" height="8" fill="#34d399" fill-opacity="0.5"/><line x1="0" y1="0" x2="0" y2="8" stroke="#34d399" stroke-width="1.5" stroke-opacity="0.65"/></pattern></defs>`+
      `<rect class="pareto-plot-band" x="${left}" y="${top}" width="${right-left}" height="${bottom-top}" rx="10"/>`+
      `<rect class="pareto-feasible-zone" x="${left}" y="${wallY}" width="${feasW}" height="${feasH}" rx="10" fill="url(#gateFeasibleGrad)"/>`+
      axis.ticks.map(v=>txt(left-10,clampY(v)+4,mode==='acc'?v.toExponential(0):mode==='gen'?(v>0?'+':'')+v+'%':v,'pareto-axis','end')).join('')+
      [160,220,300,400,520].map(v=>txt(x(v),bottom+19,v,'pareto-axis','middle')).join('')+
      line(targetX,top,targetX,bottom,'pareto-target')+line(left,wallY,right,wallY,'pareto-wall')+
      txt(left,15,axis.title,'pareto-axis-title')+txt(right,bottom+37,'延迟 (μs)','pareto-axis-title','end')+
      `<g transform="translate(${Math.max(left + 150, targetX)}, ${top - 12})"><rect x="-34" y="-10" width="68" height="20" rx="5" class="pareto-callout-bg"/><text x="0" y="4" text-anchor="middle" class="pareto-callout-text">≤ ${gateTarget()} μs</text></g>`+
      txt(right-6,wallY-8,mode==='acc'?'Golden 红线 1/128 ≈ 7.8e−3':mode==='mem'?'Vec 上限 '+wall+'KB':'泛化红线 +'+wall.toFixed(1)+'%','fail','end')+
      `<path id="gateFrontier" class="pareto-frontier"/><path id="gateDropLines" class="pareto-droplines" hidden/>`+
      points.map(p=>{const hard=gateHardFail(p.r),col=hard?'fail':p.r.id==='#11'?'pass':p.r.id==='#10'?'fail':p.r.id==='#3'||p.r.id==='#9'?'warn':'muted';return `<g data-gate-run="${p.r.id}" class="pareto-point ${col}" role="button" tabindex="0" aria-label="选择 ${p.r.id} 为签核候选" aria-pressed="${p.r.id===state.gateCandidateId}"><circle class="pareto-hit" r="${p.r.id==='#11'||p.r.id==='#10'?14:hard?10:7}"/><circle class="pareto-reticle" r="14"/><circle class="pareto-dot" r="${p.r.id==='#11'?5.5:p.r.id==='#10'?5:3.5}" ${hard?'opacity="0"':''}/>${hard?'<path class="pareto-cross"/>':''}<g class="pareto-label"><text class="pareto-run-label"></text></g></g>`;}).join('');
    // Label rectangles are allocated once per axis, avoiding every marker and prior label.
    const labelRects=[],labelPositions={};
    const ordered=[...points].sort((a,b)=>['#11','#10','#3','#9','#5','#0'].indexOf(a.r.id)<0?1:['#11','#10','#3','#9','#5','#0'].indexOf(b.r.id)<0?-1:['#11','#10','#3','#9','#5','#0'].indexOf(a.r.id)-['#11','#10','#3','#9','#5','#0'].indexOf(b.r.id));
    const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
    ordered.forEach(p=>{
      const long=p.r.id==='#11'||p.r.id==='#10',label=p.r.id==='#11'?'#11 推荐':p.r.id==='#10'?'#10 越界':p.r.id==='#5'?'#5 越界':p.r.id;
      const w=long?72:p.r.id==='#5'?62:26,h=18;
      const offsets=[[14,14],[14,-23],[-w-14,14],[-w-14,-23],[14,35],[-w-14,35],[14,-45],[-w-14,-45],[35,58],[-w-20,58]];
      const candidates=offsets.map(([dx,dy])=>({x:Math.max(left+3,Math.min(right-w,p.x+dx)),y:Math.max(top+5,Math.min(bottom-h-3,p.y+dy)),w,h}));
      for(let yy=top+14;yy<bottom-h;yy+=22)for(let xx=left+10;xx<right-w;xx+=45)candidates.push({x:xx,y:yy,w,h});
      const rect=candidates.find(a=>!labelRects.some(b=>intersects(a,b))&&!points.some(q=>intersects(a,{x:q.x-10,y:q.y-10,w:20,h:20})))||candidates[0];
      labelRects.push(rect);labelPositions[p.r.id]={x:rect.x,y:rect.y+13};
      const g=[...svg.querySelectorAll('[data-gate-run]')].find(g=>g.dataset.gateRun===p.r.id),t=g.querySelector('text');t.textContent=label;t.setAttribute('x',rect.x);t.setAttribute('y',rect.y+13);
      const dominator=valid.find(q=>q.r.id==='#11'&&dominates(q,p))||valid.find(q=>dominates(q,p));
      const status=gateHardFail(p.r)?'硬约束失败':p.r.id==='#11'&&gateVerdict(p.r).pass?'约束帕累托膝点':frontierIds.has(p.r.id)?'无约束前沿'+(gateVerdict(p.r).pass?'':' · 契约越界'):dominator?'被 '+dominator.r.id+' 严格支配':'保守基线';
      const tip=`${p.r.id} · ${Number.isFinite(p.r.p0Latency)?p.r.p0Latency.toFixed(1)+'μs':'延迟未采集'} × ${Number.isFinite(p.val)?axis.format(p.val):'未采集'}\n${axis.title} · ${status}\nVec ${p.r.vecKB}KB · Golden ${p.r.maxRelErr}\n点击载入签核结论与 8 项压力覆盖`;
      g.dataset.tip=tip;
      const enter=()=>{svg.querySelectorAll('.is-dominator').forEach(el=>el.classList.remove('is-dominator'));if(dominator)svg.querySelector(`[data-gate-run="${dominator.r.id}"]`)?.classList.add('is-dominator');const c=g.querySelector('.pareto-dot'),xx=c.getAttribute('cx'),yy=c.getAttribute('cy'),drop=$('gateDropLines');drop.hidden=false;drop.removeAttribute('hidden');drop.setAttribute('d',`M${left},${yy}H${xx}V${bottom}`);};
      const leave=()=>{svg.querySelectorAll('.is-dominator').forEach(el=>el.classList.remove('is-dominator'));$('gateDropLines').setAttribute('hidden','');};
      g.onpointerenter=enter;g.onpointerleave=leave;g.onfocus=enter;g.onblur=leave;g.onclick=e=>selectGateRun(closestGatePoint(e)?.dataset.gateRun||p.r.id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectGateRun(p.r.id);}};
    });
    // Coincident error values can put runs just a few pixels apart. Resolve painted
    // marker hits by nearest data coordinate; text labels retain their own identity.
    function closestGatePoint(e) {
      const label=e.target.closest('.pareto-label');if(label)return label.closest('[data-gate-run]');
      const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      return [...svg.querySelectorAll('[data-gate-run]')].sort((a,b)=>{
        const distance=g=>{const c=g.querySelector('.pareto-dot');return Math.hypot(point.x-Number(c.getAttribute('cx')),point.y-Number(c.getAttribute('cy')));};
        return distance(a)-distance(b);
      })[0];
    }
    svg.onpointermove=e=>{
      if(!e.target.closest('[data-gate-run]'))return;
      const near=closestGatePoint(e);near.onpointerenter();
      const tip=$('demoHoverTip');tip.textContent=near.dataset.tip;tip.hidden=false;
      tip.style.left=Math.max(8,Math.min(e.clientX+14,innerWidth-330))+'px';
      tip.style.top=Math.max(8,Math.min(e.clientY+18,innerHeight-125))+'px';
    };
    const pathFor=(positions)=>frontier.map((p,i)=>`${i?'L':'M'}${positions[p.r.id].x},${positions[p.r.id].y}`).join(' ');
    // Resample the two polylines so a frontier with a different number of knees
    // morphs continuously too, rather than adding whole segments on the first frame.
    const samplePath=d=>{
      const numbers=(d||'').match(/[-+]?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number)||[];
      const vertices=[];for(let i=0;i<numbers.length;i+=2)vertices.push({x:numbers[i],y:numbers[i+1]});
      if(!vertices.length)return [];
      const lengths=[0];for(let i=1;i<vertices.length;i++)lengths.push(lengths[i-1]+Math.hypot(vertices[i].x-vertices[i-1].x,vertices[i].y-vertices[i-1].y));
      return Array.from({length:32},(_,i)=>{const distance=lengths[lengths.length-1]*i/31;let j=1;while(j<lengths.length-1&&lengths[j]<distance)j++;if(vertices.length===1)return vertices[0];const t=(distance-lengths[j-1])/(lengths[j]-lengths[j-1]||1),a=vertices[j-1],b=vertices[j];return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};});
    };
    const targetCoords=Object.fromEntries(points.map(p=>[p.r.id,p])),targetPath=pathFor(targetCoords),fromPath=samplePath(oldFrontier),toPath=samplePath(targetPath);
    const start=performance.now(),duration=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?220:0;
    const draw=now=>{if(!svg.isConnected)return;const t=duration?Math.min(1,(now-start)/duration):1,ease=1-Math.pow(1-t,3),coords={};
      points.forEach(p=>{const a=old[p.r.id]||p,xx=a.x+(p.x-a.x)*ease,yy=a.y+(p.y-a.y)*ease;coords[p.r.id]={x:xx,y:yy};const g=svg.querySelector(`[data-gate-run="${p.r.id}"]`);g.querySelectorAll('circle').forEach(c=>{c.setAttribute('cx',xx);c.setAttribute('cy',yy);});const cross=g.querySelector('.pareto-cross');if(cross)cross.setAttribute('d',`M${xx-5},${yy-5}l10,10m-10,0l10,-10`);const label=labelPositions[p.r.id],text=g.querySelector('text');text.setAttribute('x',label.x+(xx-p.x));text.setAttribute('y',label.y+(yy-p.y));});
      const frontierPath=duration&&t<1&&fromPath.length&&toPath.length?toPath.map((p,i)=>{const a=fromPath[i];return `${i?'L':'M'}${a.x+(p.x-a.x)*ease},${a.y+(p.y-a.y)*ease}`;}).join(' '):targetPath;
      $('gateFrontier').setAttribute('d',frontierPath);if(t<1)gateMorphFrame=requestAnimationFrame(draw);
    };draw(start);
    $('gateAxisNote').textContent=mode==='acc'?'真实 maxRelErr · FP16 Golden rtol=1/128 · × 不参与有效前沿；未计时解置于右侧轨道。':'左下更优 · 前沿仅纳入通过硬约束且有实测坐标的解；#5 未计时，置于右侧轨道。';
  }

  return { gateVerdict, renderGatePlot, renderGateView };
}
