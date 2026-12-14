/* Opt-in, canonical-graph evidence. No device dump is registered or overwritten. */
(function(global){
  'use strict';
  let context;try{context=JSON.parse(new URLSearchParams(location.search).get('storyContext')||'null');}catch(_){return;}
  if(context?.schema!=='pto-story-context-v1')return;
  const precision=context.investigation==='precision',evidence=global.PtoCsaPrecisionEvidence;
  let data=evidence.generate(43);
  const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const fmt=x=>String(x);
  let fixed=false,completed=false,selectedSymbol=null,toolbar,banner;
  // Source canonical names, never a second graph. Unknown coverage stays unknown.
  const mapping={qk_q_tile:['q',[32,512]],qk_kv:['kv',[128,512]],sparse_bias:['bias',[1,128]],'QK Matmul':['raw',[32,128]],qk_raw:['sent',[32,128]],'Scale + Bias':['scores',[32,128]],qk_scores:['scores',[32,128]],'Row Max':['max',[32,1]],qk_mi:['max',[32,1]],Exponential:['exp',[32,128]],qk_exp:['exp',[32,128]],'Row Sum':['sum',[32,1]],qk_li:['sum',[32,1]],'BF16 Cast':['expBf16',[32,128]],qk_exp_bf16:['expBf16',[32,128]],'PV Matmul':['oi',[32,512]],qk_oi:['oi',[32,512]],sparse_blk_oi:['oi',[16,512]],sparse_blk_mi:['max',[16,1]],sparse_blk_li:['sum',[16,1]]};
  const tensorFor={raw:'qk-raw',sent:'qk-raw',scores:'qk-scores',max:'qk-mi',exp:'qk-exp',sum:'qk-li',expBf16:'qk-exp-bf16',oi:'qk-oi'};
  const symbolFor={raw:'qk_raw',sent:'qk_raw',scores:'qk_scores',max:'qk_mi',exp:'qk_exp',sum:'qk_li',expBf16:'qk_exp_bf16',oi:'qk_oi'};
  function getTensor(d){
    if(!precision||!d||d.pipeline)return null;
    const symbol=typeof d==='string'?d:d.title,descriptor=typeof d==='string'?{}:d;
    const focus=global.PtoCsaExplorer?.getState?.(),outside=focus?.rank!==0||focus?.focus?.kind==='work-item'&&focus.focus.workItemId!==0;
    const id=descriptor.id||'',sampleOutside=outside||descriptor.hb===1||/hb1/.test(id)||(descriptor.sb??descriptor.item?.sparseBlock??0)>0;
    const entry=mapping[symbol];
    if(!entry||sampleOutside)return {symbol,available:false,status:'未采集',note:'此 canonical 对象 / HB / SB 不在 seed43 的 rank0/token0/SB0/HB0 覆盖内，没有对应数值。完整算子最终输出也未采集。'};
    const [key,shape]=entry,segment=descriptor.segment??0,partial=symbol.startsWith('sparse_blk_'),row0=partial?segment*16:0;
    const slice=values=>partial?values.slice(row0*shape[1],(row0+16)*shape[1]):values;
    const golden=slice(data.golden[key]),normal=slice(data.normal[key]),actual=slice(data[fixed?'normal':'fault'][key]);
    const result=evidence.compare(actual,golden),typeViolation=!fixed&&symbol==='qk_raw';
    return {symbol,key,shape,origin:[row0,0],golden,normal,actual,result,typeViolation,available:true,status:result.pass?'通过':'超差',first:!fixed&&key===data.firstFailure,source:(fixed?'修复后':'故障注入')+'完整形状计算示例 · 非设备 Dump · '+data.id+' · rank0/token0/SB0/HB0',reading:key==='sent'?c=>'舍入前 '+fmt(data.normal.raw[c[0]*128+c[1]])+' → 提前 BF16 '+fmt(data.fault.sent[c[0]*128+c[1]]):null};
  }
  function sourceDiff(d){
    const entry=getTensor(d);if(!entry)return '';
    return `<p class="precision-source-note">故障注入演算 · ${data.id} · 非设备 Dump</p><pre class="precision-source-diff">${escape(fixed?'  qk_sent = qk_raw  # 恢复 FP32 中间链，Ring 保留':'- qk_sent = qk_raw\n+ qk_sent = bf16_rne(qk_raw)  # 唯一故障注入：送入 Scale + Bias 前')}
  qk_exp_bf16 = bf16_rne(qk_exp)  # 原算法 Cast 保留</pre><p class="precision-source-note">提前舍入的类型链违例与数值超差分别判断；QK 送出在此输入仍满足数值容差，首个数值超差为 ${escape(symbolFor[data.firstFailure]||data.firstFailure)}。qk_oi 是块内未归一化加权和，不是最终算子输出。</p>`;
  }
  function origin(){return `<details class="precision-origin"><summary>演算来源 · seed43 ↗</summary><p>${escape(context.candidate)} · ${escape(context.run)} · ${escape(context.version)}<br>发起输入 ${escape(context.input)} · ${escape(context.workItem)}<br>当前示例 ${data.id}<br>参考：${escape(context.reference)}</p><p>Q 32×512，KV 128×512，PV 使用同一 KV 全部 512 列；LCG seed43，输入 BF16 最近偶数舍入。三条路径共用输入与数学路径，Golden 用双精度，正常/故障用 FP32；唯一差异是 QK 送出前提前 BF16 舍入，原有 exp BF16 Cast 均保留。按 canonical 完整形状计算的 SB0/HB0 示例；SOFTMAX_SCALE=1/√512，bias 为 1×128 全零有效槽并广播。未覆盖 HB1、其他 SB、完整 Merge、RoPE 或最终输出，不代表设备 Dump。</p><p>abs(actual−Golden) ≤ 1e-4 + (1/128)×abs(Golden)；NaN/Inf 单列为失败。历史 #4 maxRelErr 1.9e-2 不与这里的指标混用。</p><a href="./js/csa-precision-evidence.js" target="_blank" rel="noopener">查看数值生成依据 ↗</a></details>`;}
  function dumpContext(d){const entry=getTensor(d);selectedSymbol=entry.symbol;return `<small class="precision-type-note">${entry.typeViolation?'类型链违例：送出前提前 BF16 舍入；数值仍在容差内。':'QK/Scale/Bias/exp FP32，原 exp BF16 Cast 保留。'}${entry.key==='oi'?' qk_oi 是块内未归一化加权和，非最终输出。':''}</small><button data-precision-source>类型与源码差异 ↗</button>${origin()}`;}
  function decorate(){
    if(!precision)return;
    document.querySelectorAll('[data-canonical-symbol]').forEach(node=>{
      const entry=getTensor({title:node.dataset.canonicalSymbol,id:node.dataset.csaIgNode,hb:/hb1/.test(node.dataset.csaIgNode||'')?1:0,segment:/sparse-blk-.*-hb0-1$/.test(node.dataset.csaIgNode||'')?1:0});
      if(!entry)return;const status=entry.status,label=entry.first?'首个超差':status;
      if(node.dataset.precisionStatus!==status)node.dataset.precisionStatus=status;
      if(node.dataset.precisionType!==String(!!entry.typeViolation))node.dataset.precisionType=String(!!entry.typeViolation);
      let badge=node.querySelector('.precision-node-badge');if(!badge){badge=document.createElement('span');badge.className='precision-node-badge';node.append(badge);}
      const text=label+(entry.typeViolation?' · 类型链违例':'');if(badge.textContent!==text)badge.textContent=text;
      const title=`seed43 单块演算：${text}，非设备 Dump${entry.available?'；'+entry.result.failed+'/'+entry.result.count+' 元素超差':'；不当作通过'}`;
      if(badge.title!==title)badge.title=title;
    });
    document.querySelectorAll('[data-canonical-from][data-canonical-to]').forEach(edge=>{
      const from=getTensor({title:edge.dataset.canonicalFrom,hb:edge.dataset.fromHb==='1'?1:0});
      const type=!fixed&&!!from?.typeViolation&&edge.dataset.canonicalTo==='Scale + Bias';
      if(edge.dataset.precisionTypeEdge!==String(type))edge.dataset.precisionTypeEdge=String(type);
    });
  }
  function selectFirst(){global.PtoCsaExplorer?.setRank?.(0);global.PtoCsaExplorer?.focusWorkItem?.(0);global.PtoCsaExplorer?.selectCanonicalTensor?.(tensorFor[data.firstFailure]||'qk-scores',{precisionEntry:true});}
  function finish(){
    if(!fixed)return;completed=true;
    const report={type:'pto-story-investigation-result',context,disposition:'rollback-parent',rollbackTo:'#2',evidence:data.id,result:evidence.compare(data.normal.oi,data.golden.oi),faultResult:evidence.compare(data.fault.oi,data.golden.oi),firstFailure:symbolFor[data.firstFailure],performanceRetested:false};
    if(global.parent!==global)global.parent.postMessage(report,location.origin);
    else{const url=new URL('../full-stroy/v2/index.html',location.href);url.searchParams.set('act','2');url.searchParams.set('precisionDisposition','rollback-2');location.href=url.href;}
  }
  function refresh(){decorate();document.dispatchEvent(new CustomEvent('csa:precision-change'));renderToolbar();}
  function renderToolbar(){
    if(!toolbar)return;
    toolbar.innerHTML=`<span class="precision-toolbar-state">#4 · ${fixed?'同输入复验恢复':'演算首个超差：'+symbolFor[data.firstFailure]}<small>最终输出未采集</small></span><button class="btn btn-sm" data-precision-locate>定位${fixed?'演算切片':'首个超差'}</button><button class="btn btn-sm" data-precision-fix ${fixed?'disabled':''}>撤销提前舍入并复验</button><button class="btn btn-sm" data-precision-return ${fixed?'':'disabled'}>记录回退 #2 并返回</button><details class="precision-origin precision-toolbar-origin"><summary>演算来源 ↗</summary><div>${origin().replace(/^<details[^>]*><summary>.*?<\/summary>/,'').replace(/<\/details>$/,'')}</div></details>`;
    toolbar.querySelector('[data-precision-locate]').onclick=selectFirst;
    toolbar.querySelector('[data-precision-fix]').onclick=()=>{data=evidence.generate(43);fixed=true;refresh();};
    toolbar.querySelector('[data-precision-return]').onclick=finish;
  }
  function mount(){
    if(!precision){banner=document.createElement('aside');banner.className='story-context-banner';banner.textContent=`${context.candidate} · ${context.version} · 场景上下文，工具设备采集未自动匹配`;document.body.append(banner);return;}
    global.PtoCsaExplorer?.setView('graph');global.PtoCsaExplorer?.setAnalysisLens?.('runtime');global.PtoCsaExplorer?.focusWorkItem?.(0);
    toolbar=document.createElement('div');toolbar.className='precision-graph-actions';toolbar.setAttribute('aria-label','#4 精度演算操作');
    document.querySelector('#csaExplorer .csa-toolbar')?.append(toolbar);renderToolbar();decorate();const initialize=()=>requestAnimationFrame(()=>requestAnimationFrame(selectFirst));if(document.readyState==='complete')initialize();else global.addEventListener('load',initialize,{once:true});
    const observer=new MutationObserver(()=>decorate());observer.observe(document.querySelector('#csaExplorer')||document.body,{subtree:true,childList:true});
    document.addEventListener('click',event=>{
      const stage=event.target.closest('.csa-tensor-stage');if(!stage)return;
      if(event.target.closest('[data-precision-source]'))stage.querySelector('[data-tensor-source]')?.click();
    });

  }
  global.PtoCsaStoryInvestigation=Object.freeze({getContext:()=>structuredClone(context),getState:()=>({fixed,completed,selectedSymbol}),getTensor,dumpContext,sourceDiff});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})(window);
