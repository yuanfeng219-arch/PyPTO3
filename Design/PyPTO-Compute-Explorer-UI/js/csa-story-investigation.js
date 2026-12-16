/* Opt-in, canonical-graph evidence. No device dump is registered or overwritten. */
(function(global){
  'use strict';
  let context;try{context=JSON.parse(new URLSearchParams(location.search).get('storyContext')||'null');}catch(_){return;}
  if(context?.schema!=='pto-story-context-v1')return;
  const precision=context.investigation==='precision',evidence=global.PtoCsaPrecisionEvidence;
  let data=evidence.generate(43);
  const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const fmt=x=>String(x);
  let fixed=false,completed=false,selectedSymbol=null,toolbar;
  // Source canonical names, never a second graph. Unknown coverage stays unknown.
  const mapping={qk_q_tile:['q',[32,512]],qk_kv:['kv',[128,512]],sparse_bias:['bias',[1,128]],'QK Matmul':['raw',[32,128]],qk_raw:['sent',[32,128]],'Scale + Bias':['scores',[32,128]],qk_scores:['scores',[32,128]],'Row Max':['max',[32,1]],qk_mi:['max',[32,1]],Exponential:['exp',[32,128]],qk_exp:['exp',[32,128]],'Row Sum':['sum',[32,1]],qk_li:['sum',[32,1]],'BF16 Cast':['expBf16',[32,128]],qk_exp_bf16:['expBf16',[32,128]],'PV Matmul':['oi',[32,512]],qk_oi:['oi',[32,512]],sparse_blk_oi:['oi',[16,512]],sparse_blk_mi:['max',[16,1]],sparse_blk_li:['sum',[16,1]]};
  const tensorFor={raw:'qk-raw',sent:'qk-raw',scores:'qk-scores',max:'qk-mi',exp:'qk-exp',sum:'qk-li',expBf16:'qk-exp-bf16',oi:'qk-oi'};
  const symbolFor={raw:'qk_raw',sent:'qk_raw',scores:'qk_scores',max:'qk_mi',exp:'qk_exp',sum:'qk_li',expBf16:'qk_exp_bf16',oi:'qk_oi'};
  function getTensor(d){
    if(!precision||!d||(d.pipeline&&!global.PtoStoryPipeline))return null;
    const symbol=typeof d==='string'?d:d.title,descriptor=typeof d==='string'?{}:d;
    const focus=global.PtoCsaExplorer?.getState?.(),outside=focus?.rank!==0||focus?.focus?.kind==='work-item'&&focus.focus.workItemId!==0;
    const id=descriptor.id||'',sampleOutside=outside||(global.PtoStoryGraph && descriptor.item?.id!=null && descriptor.item.id!==0)||descriptor.hb===1||/hb1/.test(id)||(descriptor.sb??descriptor.item?.sparseBlock??0)>0;
    const entry=mapping[symbol];
    if(d.pipeline && !global.PtoStoryPipeline.covered(context,descriptor,entry?.[1]))
      return {symbol,available:false,status:'未采集',note:'仅有 #4 · Rank 0 / Work Item 0 / HB0 / SB0 的匹配输出。当前事件没有对应数值。'};
    if(!entry||sampleOutside)return {symbol,available:false,status:'未采集',note:'此 canonical 对象 / HB / SB 不在 seed43 的 rank0/token0/SB0/HB0 覆盖内，没有对应数值。完整算子最终输出也未采集。'};
    const [key,shape]=entry,segment=descriptor.segment??0,partial=symbol.startsWith('sparse_blk_'),row0=partial?segment*16:0;
    const slice=values=>partial?values.slice(row0*shape[1],(row0+16)*shape[1]):values;
    const golden=slice(data.golden[key]),normal=slice(data.normal[key]),actual=slice(data[fixed?'normal':'fault'][key]);
    const result=evidence.compare(actual,golden),typeViolation=!fixed&&symbol==='qk_raw';
    return {symbol,key,shape,origin:[row0,0],golden,normal,actual,result,typeViolation,available:true,status:result.pass?'通过':'超差',first:!fixed&&key===data.firstFailure,atol:data.atol,rtol:data.rtol,fixed,firstFailureSymbol:symbolFor[data.firstFailure]||data.firstFailure,source:(fixed?'修复后':'故障注入')+'完整形状计算示例 · 非设备 Dump · '+data.id+' · rank0/token0/SB0/HB0',reading:key==='sent'&&!fixed?c=>'舍入前 '+fmt(data.normal.raw[c[0]*128+c[1]])+' → 提前 BF16 '+fmt(data.fault.sent[c[0]*128+c[1]]):null};
  }
  function sourceDiff(d){
    const entry=getTensor(d);if(!entry || (global.PtoStoryGraph && !entry.available))return '';
    return `<p class="precision-source-note">故障注入演算 · ${data.id} · 非设备 Dump</p><pre class="precision-source-diff">${escape(fixed?'  qk_sent = qk_raw  # 恢复 FP32 中间链，Ring 保留':'- qk_sent = qk_raw\n+ qk_sent = bf16_rne(qk_raw)  # 唯一故障注入：送入 Scale + Bias 前')}
  qk_exp_bf16 = bf16_rne(qk_exp)  # 原算法 Cast 保留</pre><p class="precision-source-note">提前舍入的类型链违例与数值超差分别判断；QK 送出在此输入仍满足数值容差，首个数值超差为 ${escape(symbolFor[data.firstFailure]||data.firstFailure)}。qk_oi 是块内未归一化加权和，不是最终算子输出。</p>`;
  }
  function dumpContext(d){const entry=getTensor(d);if(!entry||!entry.available)return {html:'',model:null};selectedSymbol=entry.symbol;
    const model={symbol:entry.symbol,key:entry.key,typeViolation:entry.typeViolation,fixed:entry.fixed,firstFailureSymbol:entry.firstFailureSymbol,source:entry.source};
    return {html:'',model};}
  function decorate(){
    if(!precision)return;
    document.querySelectorAll('[data-canonical-symbol]').forEach(node=>{
      const itemId=node.closest('[data-story-item]')?.dataset.storyItem;
      const entry=getTensor({item:itemId!=null?{id:Number(itemId)}:undefined,title:node.dataset.canonicalSymbol,id:node.dataset.csaIgNode,hb:/hb1/.test(node.dataset.csaIgNode||'')?1:0,segment:/sparse-blk-.*-hb0-1$/.test(node.dataset.csaIgNode||'')?1:0});
      if(!entry)return;const status=entry.status,label=entry.first?(global.PtoStoryGraph && entry.symbol==='Exponential'?'产生超差':'首个超差'):status;
      if(global.PtoStoryGraph)node.toggleAttribute('data-first-failure',!!entry.first);
      if(node.dataset.precisionStatus!==status)node.dataset.precisionStatus=status;
      if(node.dataset.precisionType!==String(!!entry.typeViolation))node.dataset.precisionType=String(!!entry.typeViolation);
      let badge=node.querySelector('.precision-node-badge');if(!badge){badge=document.createElement('span');badge.className='precision-node-badge';node.append(badge);}
      const text=(global.PtoStoryGraph && entry.typeViolation?'数值通过':label)+(entry.typeViolation?' · 类型链违例':'');if(badge.textContent!==text)badge.textContent=text;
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
    if(global.parent!==global)global.parent.postMessage(report,location.protocol==='file:'?'*':location.origin);
    else{
      const page=context.returnPage==='v2-redesign'?'v2-redesign':'v2';
      const url=new URL('../full-stroy/'+page+'/index.html',location.href);
      url.searchParams.set('act','2');
      if(page==='v2-redesign')url.searchParams.set('round','2');
      url.searchParams.set('precisionDisposition','rollback-2');location.href=url.href;
    }
  }
  function refresh(){decorate();document.dispatchEvent(new CustomEvent('csa:precision-change'));renderToolbar();}
  function renderToolbar(){
    if(!toolbar)return;
    toolbar.innerHTML=`
      <button class="btn btn-sm" data-precision-locate>${fixed?'定位 qk_exp':'定位首个超差'}</button>
      <button class="btn btn-sm" data-precision-fix ${fixed?'disabled':''}>${fixed?'已恢复 FP32':'恢复 FP32 并复验'}</button>
      <button class="btn btn-sm" data-precision-return ${fixed?'':'disabled'}>记录回退 #2 并返回</button>`;
    if(global.PtoStoryGraph){
      const locate=toolbar.querySelector('[data-precision-locate]');
      const fix=toolbar.querySelector('[data-precision-fix]');
      const confirm=toolbar.querySelector('[data-precision-return]');
      locate.dataset.aiTip=locate.textContent;
      locate.setAttribute('aria-label',locate.textContent);
      if(!fixed)locate.textContent='定位首错';
      fix.hidden=fixed;
      confirm.hidden=!fixed;
      confirm.textContent='确认回退至 #2';
      confirm.dataset.aiTip='记录复验结果并返回画布，等待确认继续 R3';
      if(fixed)confirm.insertAdjacentHTML('beforebegin','<span role="status">FP32 复验通过</span>');
    }
    toolbar.querySelector('[data-precision-locate]').onclick=selectFirst;
    toolbar.querySelector('[data-precision-fix]').onclick=()=>{data=evidence.generate(43);fixed=true;refresh();};
    toolbar.querySelector('[data-precision-return]').onclick=finish;
  }
  function mount(){
    if(!precision)return;
    global.PtoCsaExplorer?.setView('graph');global.PtoCsaExplorer?.setAnalysisLens?.('runtime');global.PtoCsaExplorer?.focusWorkItem?.(0);
    toolbar=document.createElement('div');toolbar.className='precision-graph-actions';toolbar.setAttribute('aria-label','#4 精度演算操作');
    document.querySelector('#csaExplorer .csa-toolbar')?.append(toolbar);renderToolbar();decorate();const initialize=()=>requestAnimationFrame(()=>requestAnimationFrame(selectFirst));if(document.readyState==='complete')initialize();else global.addEventListener('load',initialize,{once:true});
    const observer=new MutationObserver(()=>decorate());observer.observe(document.querySelector('#csaExplorer')||document.body,{subtree:true,childList:true});
  }
  global.PtoCsaStoryInvestigation=Object.freeze({getContext:()=>structuredClone(context),getState:()=>({fixed,completed,selectedSymbol}),getTensor,dumpContext,sourceDiff});
  // The redesign loads its view adapters dynamically. DOMContentLoaded can precede them.
  if(document.documentElement.dataset.storyUi==='v2-redesign' && document.readyState!=='complete'){
    global.addEventListener('load',mount,{once:true});
  }else if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',mount,{once:true});
  }else mount();
})(window);
