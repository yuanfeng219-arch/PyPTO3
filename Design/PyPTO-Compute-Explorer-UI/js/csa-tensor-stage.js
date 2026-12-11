/* Shared open Tensor stage. Geometry follows the bundled CSA source snapshot.
 * Runtime reference slices are explicitly distinguished from imported device dumps.
 * Hosts can supply actual values through PtoCsaTensorStage.registerDump(key, payload).
 */
(function (global) {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dumps = new Map();
  const controllers = new Set();
  const specs = {
    query: ['GM','L1 / A1',[64,512],[32,512],'BF16','Head Batch Slice','Query','Query Tile'],
    cache: ['GM (In)','GM (In)',[128,512],[128,512],'BF16','Compressed KV Addressing','KV Cache Pages','Compressed KV Cache'],
    gather: ['GM (In)','L1 / B1',[128,512],[128,512],'BF16','Gather Compressed KV','Compressed KV Cache','Shared L1 KV Tile'],
    reuse: ['L1 / B1','L1 / B1',[128,512],[128,512],'BF16','L1 Tile Reuse','Shared L1 KV Tile','Shared L1 KV Tile'],
    qk: ['L0A · L0B','L0C',[32,512],[32,128],'FP32','QK Matmul · C2V','Q × Kᵀ','Scores'],
    scores: ['L0C','UB / C2V',[32,128],[32,128],'FP32','C2V · Scores Transfer','QK Accumulator','Scores'],
    scale: ['UB','UB',[32,128],[32,128],'FP32','Scale & Bias','Scores + sparse_bias','Scaled Scores'],
    softmax: ['UB','UB',[32,128],[32,128],'BF16','Scale & Softmax','Scaled Scores','Exp · m / l'],
    exp: ['UB','L1 / V2C',[32,128],[32,128],'BF16','V2C · Exp Transfer','Softmax Exp','Exp Tile'],
    pv: ['L0A · L0B','L0C',[32,128],[32,512],'FP32','V2C · PV Matmul','Exp × V','Partial O'],
    partial: ['L0C / UB','GM (Out)',[32,512],[16,512],'FP32','Partial Store','Partial O · m / l','Partial H'],
    merge: ['GM (In)','GM (Out)',[80,512],[16,512],'BF16','csa_merge · Normalize & Pack','Sparse Block Partials · H_TILE','Normalized H_TILE → Packed Heads'],
    bias: ['GM (In)','UB',[1,128],[32,128],'FP32','Broadcast Bias','sparse_bias','Scores Bias'],
    neutral: ['GM (In)','GM (Out)',[1,1],[16,512],'FP32','Invalid · Neutral Store','valid_block_mask = 0','Neutral Partial'],
  };
  const canonicalSpecs={
    'q_flat':['GM','L1 / A1',[64,512],[32,512],'BF16','Q Tile Slice','q_flat','qk_q_tile'],
    'qk_q_tile':['GM','L1 / A1',[64,512],[32,512],'BF16','Q Tile Slice','q_flat','qk_q_tile'],
    'qk_kv':['GM','L1',[128,512],[128,512],'BF16','Window KV Read','ori_kv_flat','qk_kv'],
    'qk_raw':['L1 / A1','L0C → C2V',[32,512],[32,128],'FP32','QK Matmul','qk_q_tile','qk_raw'],
    'qk_scores':['L0C → C2V','UB',[32,128],[32,128],'FP32','Scale + Bias','qk_raw','qk_scores'],
    'qk_mi':['UB','UB',[32,128],[32,1],'FP32','Row Max','qk_scores','qk_mi'],
    'qk_exp':['UB','UB',[32,128],[32,128],'FP32','Exponential','qk_scores','qk_exp'],
    'qk_li':['UB','UB',[32,128],[32,1],'FP32','Row Sum','qk_exp','qk_li'],
    'qk_exp_bf16':['UB','UB → V2C',[32,128],[32,128],'BF16','BF16 Cast','qk_exp','qk_exp_bf16'],
    'qk_oi':['UB → V2C','L0C',[32,128],[32,512],'FP32','PV Matmul','qk_exp_bf16','qk_oi'],
    'sparse_blk_oi':['L0C','GM (Out)',[32,512],[16,512],'FP32','H_TILE Partial Store','qk_oi','sparse_blk_oi'],
    'sparse_blk_mi':['UB','GM (Out)',[32,1],[16,1],'FP32','H_TILE Partial Store','qk_mi','sparse_blk_mi'],
    'sparse_blk_li':['UB','GM (Out)',[32,1],[16,1],'FP32','H_TILE Partial Store','qk_li','sparse_blk_li'],
    'ori_kv_flat':['GM','L1',[128,512],[128,512],'BF16','Window KV Read','ori_kv_flat','qk_kv'],
    'cmp_kv_flat':['GM','L1',[128,512],[128,512],'BF16','Compressed KV Read','cmp_kv_flat','qk_kv'],
    'sparse_bias':['GM','UB',[1,128],[32,128],'FP32','Broadcast Bias','sparse_bias','sparse_bias broadcast'],
    'qk_oi_zero':['UB','GM (Out)',[1,1],[16,512],'FP32','Invalid Block Neutral','valid_block_mask = 0','qk_oi_zero'],
  };
  const opOutput={'Q Tile Slice':'qk_q_tile','Window KV Read':'qk_kv','Compressed KV Read':'qk_kv','QK Matmul':'qk_raw','Scale + Bias':'qk_scores','Row Max':'qk_mi','Exponential':'qk_exp','Row Sum':'qk_li','BF16 Cast':'qk_exp_bf16','PV Matmul':'qk_oi','H_TILE Partial Store':'sparse_blk_oi','Invalid Block Neutral':'qk_oi_zero'};
  function describe(node, item = {}) {
    const id = node.id || node.uid || '', title = node.title || 'Tensor';
    const canonical=opOutput[title]||title;
    const key = /neutral|mask|空分支|0行/i.test(id+' '+title) ? 'neutral' : /merge/i.test(id+title) ? 'merge'
      : /partial|Store O|Store m|^p-hb/i.test(id+title) ? 'partial' : /load-q|q-in|Query|Load Q/.test(id+title) ? 'query'
      : /kv-src|Cache/.test(id+title) ? 'cache' : /gather/i.test(id+title) ? 'gather' : /kv-l1/.test(id) ? 'reuse'
      : /c2v|Scores|tpop C2V/i.test(id+title) ? 'scores' : /v2c|Exp|tpop V2C/i.test(id+title) ? 'exp'
      : /qk|QK/.test(id+title) ? 'qk' : /pv|PV/.test(id+title) ? 'pv'
      : /sb-hb|Scale/.test(id+title) ? 'scale' : /sm-hb|Softmax/.test(id+title) ? 'softmax' : 'bias';
    const ranges={query:[281,284],cache:[267,272],gather:[264,276],reuse:[225,225],qk:[284,285],scores:[285,286],scale:[286,289],softmax:[290,295],exp:[293,296],pv:[295,296],partial:[297,304],bias:[221,222],neutral:[305,313]};
    const s = canonicalSpecs[canonical] ? [...canonicalSpecs[canonical]] : specs[key], hb = node.hb ?? Number(id.match(/hb(\d)/)?.[1] || 0);
    const canonicalKey=canonicalSpecs[canonical]?({q_flat:'query',qk_q_tile:'query',qk_raw:'qk',qk_scores:'scale',qk_mi:'row-max',qk_exp:'exponential',qk_li:'row-sum',qk_exp_bf16:'cast',qk_oi:'pv',sparse_blk_oi:'partial',sparse_blk_mi:'partial',sparse_blk_li:'partial',sparse_bias:'bias',qk_oi_zero:'neutral',qk_kv:'reuse',ori_kv_flat:'gather',cmp_kv_flat:'gather'}[canonical]):key;
    if(canonical==='qk_kv'&&(title==='Compressed KV Read'||(title==='qk_kv'&&item.sparseBlock>0))){s[5]='Compressed KV Read';s[6]='cmp_kv_flat';}
    return {id, title, key:canonicalKey, from:s[0], location:s[1], input:s[2], output:s[3], dtype:s[4], op:s[5], prev:s[6], curr:s[7], hb, segment:node.segment??0,
      k:Number(id.match(/:k(\d)/)?.[1] || 0), sb:['ori_kv_flat','Window KV Read'].includes(title)?0:['cmp_kv_flat','Compressed KV Read'].includes(title)?Math.max(1,item.sparseBlock??1):item.sparseBlock ?? 1,
      valid:item.valid === false ? 0 : Math.min(128,item.validKvCount ?? 128),
      role:node.role==='operation'?'OP':['activation','aggregate'].includes(node.role)?'TENSOR':node.role || (node.kind ? 'OP' : 'TENSOR'), file:node.file || 'decode_sparse_attn_csa.py',
      range:node.range||(key==='merge'?[395,477]:ranges[key]), detail:node.detail || node.debugTip || ''};
  }
  function physical(d, input) {
    const shape = input ? d.input : d.output;
    if ((input && /L0A|L0B/.test(d.from)) || (!input && /L0C/.test(d.location))) return `${Math.ceil(shape[0]/16)}×${Math.ceil(shape[1]/16)}×16×16 · FRACTAL_NZ`;
    return `${shape.join('×')} · ND`;
  }
  // All operands use the same logical ruler; no operand is independently fitted.
  function operands(d) {
    const t=(name,shape,dtype=d.dtype,location=d.from,extra={})=>({name,shape,dtype,location,...extra});
    let inputs=[t(d.prev+(['gather','cache','reuse'].includes(d.key)?' · 128 行读取窗口':''),d.input)],outputs=[t(d.curr,d.output,d.dtype,d.location)],mode='copy';
    if(d.key==='query') {
      mode='slice'; inputs=[t('q_flat',[64,512],'BF16')];
      outputs=[0,1].map(h=>t(`qk_q_tile · HB${h}`,[32,512],'BF16',d.location,{rowOffset:h*32}));
    } else if(['qk','pv'].includes(d.key)) {
      mode=d.key;outputs=[t(d.key==='qk'?'qk_raw':'qk_oi',d.output,'FP32',d.location)];inputs=[t(d.key==='qk'?'qk_q_tile · A':'qk_exp_bf16 · A',d.input,'BF16','L1 / A1'),t(d.key==='qk'?'qk_kv · B (b_trans=True)':'qk_kv · B',[128,512],'BF16','L1 / B1')];
    } else if(d.key==='cast') {
      inputs=[t(d.prev,d.input,'FP32')];
    } else if(d.key==='scale') {
      mode='elementwise';inputs=[t('qk_raw',[32,128],'FP32'),t('qk_bias_row',[1,128],'FP32')];
    } else if(d.key==='exponential') {
      mode='elementwise';inputs=[t('qk_scores',[32,128],'FP32'),t('qk_mi',[32,1],'FP32')];
    } else if(d.key==='softmax') {
      mode='softmax';inputs=[t('qk_scores',[32,128],'FP32')];
      outputs=[t('qk_exp_bf16',[32,128],'BF16',d.location),t('qk_mi',[32,1],'FP32',d.location),t('qk_li',[32,1],'FP32',d.location)];
    } else if(['row-max','row-sum'].includes(d.key))mode='reduce';
    else if(d.key==='bias')mode='broadcast';
    else if(d.key==='partial') {
      mode='slice';
      const all=d.role==='OP'&&!/^sparse_blk_/.test(d.title);
      const names=all?['oi','mi','li']:[d.title.includes('_mi')?'mi':d.title.includes('_li')?'li':'oi'];
      inputs=names.map(k=>t('qk_'+k,[32,k==='oi'?512:1],'FP32',k==='oi'?'L0C':'UB'));
      outputs=names.flatMap((k,i)=>[0,1].map(h=>t(`sparse_blk_${k} · H${d.hb*32+h*16}–${d.hb*32+(h+1)*16-1}`,[16,k==='oi'?512:1],'FP32','GM (Out)',{rowOffset:h*16,inputIndex:i})));
    } else if(d.key==='neutral') {
      mode='neutral';inputs=[t('0 · oi / li',[1,1],'FP32','常量'),t('−3e38 · mi',[1,1],'FP32','常量')];
      outputs=[t('sparse_blk_oi',[16,512],'FP32','GM (Out)',{inputIndex:0}),t('sparse_blk_li',[16,1],'FP32','GM (Out)',{inputIndex:0}),t('sparse_blk_mi',[16,1],'FP32','GM (Out)',{inputIndex:1})];
    } else if(d.key==='merge') {
      mode='merge';inputs=[t('sparse_blk_oi · SB0–4',[80,512],'FP32'),t('sparse_blk_mi · SB0–4',[80,1],'FP32'),t('sparse_blk_li · SB0–4',[80,1],'FP32'),t('attn_sink · H_TILE',[16,1],'FP32')];
      inputs.push(t('rope_cos_il · 当前 token',[1,64],'FP32'),t('rope_sin_signed · 当前 token',[1,64],'FP32'),t('rope_swap_idx',[16,64],'INT32'));
      outputs=[t('n_full_bf16 → o_packed_heads · 当前 H_TILE',[16,512],'BF16',d.location)];
    }
    if(d.key==='neutral'||(d.key==='partial'&&d.valid===0)){
      mode='neutral';inputs=[t('0 · oi / li',[1,1],'FP32','常量'),t('−3e38 · mi',[1,1],'FP32','常量')];
      const zero=d.title==='qk_oi_zero',rows=zero?16:64;
      outputs=zero?[t('qk_oi_zero',[16,512],'FP32','UB',{inputIndex:0})]:[t('sparse_blk_oi · H0–63',[rows,512],'FP32','GM (Out)',{inputIndex:0}),t('sparse_blk_li · H0–63',[rows,1],'FP32','GM (Out)',{inputIndex:0}),t('sparse_blk_mi · H0–63',[rows,1],'FP32','GM (Out)',{inputIndex:1})];
    }
    const unitCols=Math.max(...inputs.concat(outputs).map(x=>x.shape[1]))>128?64:16;
    return {inputs,outputs,mode,unitCols};
  }
  function layout(d, side, index=0) {
    const model=operands(d),o=(side==='input'?model.inputs:model.outputs)[index],shape=o.shape;
    const unitRows=shape[0]===1?1:16,unitCols=shape[1]===1?1:model.unitCols;
    return {...o,rows:Math.ceil(shape[0]/unitRows),cols:Math.ceil(shape[1]/unitCols),unitRows,unitCols,
      cellWidth:44*unitCols/model.unitCols,cellHeight:24*unitRows/16};
  }
  // Each output block owns an ordered list of its actual source dependencies.
  function steps(d) {
    const m=operands(d),result=[];
    m.outputs.forEach((out,oi)=>{
      const g=layout(d,'output',oi);
      for(let tile=0;tile<g.rows*g.cols;tile++) {
        const r=Math.floor(tile/g.cols)*g.unitRows,c=tile%g.cols*g.unitCols,refs=[];
        m.inputs.forEach((input,ii)=>{
          if(out.inputIndex!==undefined&&out.inputIndex!==ii)return;
          const a=layout(d,'input',ii);
          for(let j=0;j<a.rows*a.cols;j++) {
            const ar=Math.floor(j/a.cols)*a.unitRows,ac=j%a.cols*a.unitCols;
            const row=ar<r+g.unitRows&&ar+a.unitRows>r,col=ac<c+g.unitCols&&ac+a.unitCols>c;
            let hit;
            if(m.mode==='qk')hit=ii===0?row:ar<c+g.unitCols&&ar+a.unitRows>c;
            else if(m.mode==='pv')hit=ii===0?row:col;
            else if(m.mode==='slice')hit=ar<r+(out.rowOffset||0)+g.unitRows&&ar+a.unitRows>r+(out.rowOffset||0)&&col;
            else if(m.mode==='reduce'||m.mode==='softmax')hit=row;
            else if(m.mode==='merge')hit=ii===0?col:ii<4?true:c+g.unitCols>448;
            else hit=(input.shape[0]===1||row)&&(input.shape[1]===1||col);
            if(hit)refs.push({side:'input',operand:ii,tile:j});
          }
        });
        result.push({target:{side:'output',operand:oi,tile},refs});
      }
    });
    return result;
  }
  function grid(d,side,index) {
    const g=layout(d,side,index),width=g.cols*g.cellWidth,height=g.rows*g.cellHeight;
    return `<div class="tensor-volume" data-side="${side}" data-operand="${index}" data-shape="${g.shape.join('×')}" data-cell-rows="${g.unitRows}" data-cell-cols="${g.unitCols}" data-grid-rows="${g.rows}" data-grid-cols="${g.cols}" style="--tensor-grid-width:${width}px">
      <div class="tensor-volume-title"><b>${esc(g.name)}</b><span>${esc(g.location)}</span></div>
      <div class="tensor-grid-zone"><svg class="tensor-grid" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="group" aria-label="${esc(g.name+' '+g.shape.join('×'))}">${Array.from({length:g.rows*g.cols},(_,i)=>{
        const row=Math.floor(i/g.cols),col=i%g.cols;
        const pad=(side==='input'&&index===1&&['qk','pv'].includes(d.key)&&row*g.unitRows>=d.valid)||(side==='output'&&d.key==='qk'&&col*g.unitCols>=d.valid)||(['gather','reuse','cache'].includes(d.key)&&row*g.unitRows>=d.valid)||(['scale','softmax','exp','scores','bias','exponential','cast'].includes(d.key)&&g.shape[1]>1&&col*g.unitCols>=d.valid);
        const label=`${side==='input'?'输入':'输出'} ${g.name} · 行 ${row*g.unitRows}…${Math.min(g.shape[0],(row+1)*g.unitRows)-1} · 列 ${col*g.unitCols}…${Math.min(g.shape[1],(col+1)*g.unitCols)-1}${pad?' · PAD':''}`;
        return `<g class="tensor-tile${pad?' is-pad':''}" tabindex="0" role="button" aria-label="${esc(label)}" data-tensor-tile="${i}" data-side="${side}" data-operand="${index}" transform="translate(${col*g.cellWidth} ${row*g.cellHeight})"><title>${esc(label)}</title><rect width="${g.cellWidth}" height="${g.cellHeight}" rx="1"/>${g.cellWidth>=24&&g.cellHeight>=16?`<text x="${g.cellWidth/2}" y="${g.cellHeight/2+3}" text-anchor="middle">${pad?'PAD':row+','+col}</text>`:''}</g>`;
      }).join('')}</svg></div><div class="tensor-axis">${g.shape.join(' × ')} · 每格 ${g.unitRows}×${g.unitCols} · ${g.dtype}</div></div>`;
  }

  function mount(container, {onClose, onResize} = {}) {
    const stage=document.createElement('section'); stage.className='csa-tensor-stage';stage.hidden=true;stage.setAttribute('aria-label','Tensor 形变与数值');container.append(stage);
    let d=null,tab='transform',source=false,tile=0,tileSide='output',cellIndex=0,block=0,batch=0,delta=false,progress=0,raf=0,playing=false,sequence=[];
    const lens=()=>global.PtoCsaExplorer?.getState().analysisLens || 'runtime';
    function resize(){requestAnimationFrame(()=>onResize?.());}
    function close(){stop();d=null;stage.hidden=true;container.classList.remove('has-tensor-stage','has-multiple-tensors');container.querySelectorAll('.tensor-anchor').forEach(e=>e.classList.remove('tensor-anchor'));onClose?.();resize();}
    function header(){const outs=operands(d).outputs,bytes=outs.reduce((sum,o)=>sum+o.shape[0]*o.shape[1]*(o.dtype==='BF16'?2:4),0);return `<header class="tensor-stage-header"><div class="tensor-stage-identity"><b title="${esc(d.title)}">${esc(d.title)}</b><div class="tensor-specs"><span>ROLE ${esc(d.role)}</span><span>LOCATION ${esc(d.location)}</span><span>LOGICAL ${outs.length===1?outs[0].shape.join('×'):outs.length+' outputs'}</span><span>PHYSICAL ${/L0C/.test(d.location)?'FRACTAL_NZ':'ND'}</span><span>${[...new Set(outs.map(o=>o.dtype))].join(' / ')}</span><span>${bytes<1024?bytes+' B':(bytes/1024).toFixed(0)+' KB'}</span></div></div><nav aria-label="Tensor 观察方式"><button data-tensor-tab="transform" aria-pressed="${tab==='transform'}">形变与结构</button><button data-tensor-tab="dump" aria-pressed="${tab==='dump'}">数值与精度 (Data Dump)${lens()==='static'?' · Runtime':''}</button></nav><button data-tensor-source aria-expanded="${source}">源码 ↗</button><button data-tensor-close aria-label="关闭 Tensor Stage">×</button></header>`;}
    function sourceHtml(){if(!source)return '';const src=global.PTO_CSA_SOURCE, text=d.file==='decode_csa.py'?src?.text:src?.dependencies?.[d.file];
      const lines=(text||'').split('\n'),start=Math.max(1,d.range[0]-2),end=Math.min(lines.length,d.range[1]+2);
      return `<div class="tensor-source"><b>${esc(d.file)} · L${d.range[0]}–${d.range[1]}</b><pre>${lines.slice(start-1,end).map((line,i)=>`<span class="${start+i>=d.range[0]&&start+i<=d.range[1]?'is-line':''}">${String(start+i).padStart(3)}  ${esc(line)}</span>`).join('')}</pre></div>`;}
    function transform(){const m=operands(d);sequence=steps(d);return `<div class="tensor-transform"><div class="tensor-operands" data-mode="${m.mode}" data-side="input">${m.inputs.map((_,i)=>grid(d,'input',i)).join('')}</div><div class="tensor-choreography"><span class="tensor-transform-arrow">⟶</span><b>${esc(d.op)}</b><small>${['qk','pv'].includes(m.mode)?'按输出格归约 · A 行 × B '+(m.mode==='qk'?'行（转置后为列）':'列'):m.mode==='merge'?'SB0–4 合并 · 归一化 · Inverse RoPE · 当前 H_TILE 写入':m.mode==='slice'?'按源码行范围切片':'按真实依赖逐格推进'}</small><small>${d.key==='query'?'HB0–1':'HB'+d.hb} · SB${d.sb}</small><button data-tensor-play>暂停</button><input data-tensor-progress aria-label="映射进度" type="range" min="0" max="100" step="0.01" value="${progress}"><span class="tensor-progress-label">${progress}%</span></div><div class="tensor-operands" data-mode="${m.mode}" data-count="${m.outputs.length}" data-side="output">${m.outputs.map((_,i)=>grid(d,'output',i)).join('')}</div><svg class="tensor-correspondence" aria-hidden="true"><g data-tensor-hover></g><g data-tensor-arcs></g></svg></div>`;}
    function values(){const entry=dumps.get(d.id),offset=(batch*5+block)*64;
      return Array.from({length:64},(_,i)=>{const golden=entry?.golden?.[offset+i]??(d.key==='neutral'?0:Math.sin((i+1+block*8+batch*11+d.id.length)*.37)*.8);
        const value=entry?.values?.[offset+i]??Math.round(golden*128)/128;return {golden,value,delta:value-golden};});}
    function dump(){if(lens()==='static')return `<div class="tensor-static-state"><b>Static 模式仅含静态形状与形变推导，无实测数值</b><p>切至 Runtime 查看 Data Dump</p><button data-tensor-runtime>切至 Runtime 查看实测数值</button></div>`;
      const vals=values(),numbers=vals.map(v=>v.value),finite=numbers.filter(Number.isFinite),n=finite.length,mean=finite.reduce((a,b)=>a+b,0)/n,maxDelta=Math.max(0,...vals.map(v=>Math.abs(v.delta)).filter(Number.isFinite)),stats={MIN:n?Math.min(...finite).toFixed(3):'—',MAX:n?Math.max(...finite).toFixed(3):'—',MEAN:n?mean.toFixed(3):'—',STD:n?Math.sqrt(finite.reduce((a,b)=>a+(b-mean)**2,0)/n).toFixed(3):'—','MAX Δ':maxDelta.toFixed(6),ZEROS:numbers.filter(v=>v===0).length,NANS:numbers.filter(Number.isNaN).length,INFS:numbers.filter(v=>!Number.isFinite(v)&&!Number.isNaN(v)).length};
      return `<div class="tensor-dump"><div class="tensor-slice-controls"><b>Slice · ${d.output.join(' × ')}</b><div>Batch <button data-tensor-batch="-1">‹</button> ${batch} / 1 <button data-tensor-batch="1">›</button></div><div>Block <button data-tensor-block="-1">‹</button> ${block} / 4 <button data-tensor-block="1">›</button></div><svg viewBox="0 0 180 90" aria-label="切片位置"><path d="M20 30L120 15L160 40L60 56Z M20 30V60L60 80L160 64V40 M60 56V80" fill="none" stroke="currentColor"/><path d="M${24+block*18} 30v28l36 18V53Z" fill="currentColor" opacity=".3"/></svg><div class="tensor-dump-modes"><button data-tensor-delta="false" aria-pressed="${!delta}">实测数值</button><button data-tensor-delta="true" aria-pressed="${delta}">标杆误差 (Δ vs Golden)</button></div><small class="tensor-data-origin">${dumps.has(d.id)?esc(dumps.get(d.id).source || '已载入设备 Data Dump'):'参考切片 · 未载入设备 Data Dump'}</small><button data-tensor-trace>追溯形变来源 →</button></div><div class="tensor-matrix-zone"><div class="tensor-stats">${Object.entries(stats).map(([k,v])=>`<span class="${((k==='MAX Δ'&&maxDelta>.01)||((k==='NANS'||k==='INFS')&&v))?'is-anomaly':''}"><small>${k}</small><b>${v}</b></span>`).join('')}</div><output class="tensor-value-readout" aria-live="polite">悬停单元格查看完整精度、Golden 与坐标</output><div class="tensor-heatmap" role="grid" aria-label="8×8 数值切片">${vals.map((v,i)=>`<button role="gridcell" data-tensor-cell="${i}" class="${!Number.isFinite(v.value)||Math.abs(v.delta)>.01?'is-anomaly':''}" style="--cell-alpha:${.07+(Number.isFinite(v.value)?Math.min(1,Math.abs(delta?v.delta*60:v.value)):.8)*.36}">${(delta?v.delta:v.value).toFixed(2)}</button>`).join('')}</div></div></div>`;}
    function stop(){cancelAnimationFrame(raf);raf=0;playing=false;}
    function render(){if(!d)return;cancelAnimationFrame(raf);stage.innerHTML=header()+`<div class="tensor-stage-body">${tab==='transform'?transform():dump()}${sourceHtml()}</div>`;if(tab==='transform'){paintProgress();if(playing)play();}}
    const selector=p=>`[data-tensor-tile="${p.tile}"][data-side="${p.side}"][data-operand="${p.operand}"]`;
    function arc(a,b){const area=stage.querySelector('.tensor-transform')?.getBoundingClientRect(),ra=stage.querySelector(selector(a))?.getBoundingClientRect(),rb=stage.querySelector(selector(b))?.getBoundingClientRect();
      if(!area?.width||!ra||!rb)return '';
      const x=ra.x+ra.width/2-area.x,y=ra.y+ra.height/2-area.y,X=rb.x+rb.width/2-area.x,Y=rb.y+rb.height/2-area.y;
      return `M${x} ${y} Q${(x+X)/2} ${Math.min(y,Y)-Math.min(80,Math.abs(X-x)*.2)} ${X} ${Y}`;
    }
    function highlight(i,side,operand=0){tile=i;tileSide=side;const selected={tile:i,side,operand},matches=sequence.filter(s=>side==='output'?s.target.tile===i&&s.target.operand===operand:s.refs.some(p=>p.tile===i&&p.operand===operand));
      const points=[selected,...matches.flatMap(s=>side==='output'?s.refs:[s.target])];stage.querySelectorAll('[data-tensor-tile]').forEach(e=>e.classList.toggle('is-corresponding',points.some(p=>e.matches(selector(p)))));
      const hover=stage.querySelector('[data-tensor-hover]');if(hover)hover.innerHTML=matches.flatMap(s=>s.refs.filter(p=>side==='output'||(p.tile===i&&p.operand===operand)).map(p=>`<path d="${arc(p,s.target)}"/>`)).join('');
    }
    function paintProgress(){const group=stage.querySelector('[data-tensor-arcs]');
      if(group&&sequence.length){
        const position=progress/100*sequence.length,index=Math.min(sequence.length-1,Math.floor(position)),step=sequence[index],phase=progress===100?1:position-index;
        const edge=phase*step.refs.length;
        group.innerHTML=step.refs.map((p,j)=>{const t=Math.max(0,Math.min(1,edge-j));return t?`<path d="${arc(p,step.target)}" style="opacity:${t===1?.3:1}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1-t}"/>`:'';}).join('');
        stage.querySelectorAll('[data-tensor-tile]').forEach(e=>{const output=e.dataset.side==='output',n=sequence.findIndex(s=>e.matches(selector(s.target)));e.classList.toggle('is-complete',output&&n>=0&&(n<index||progress===100));e.classList.toggle('is-current',output&&e.matches(selector(step.target))&&progress<100);e.classList.toggle('is-feeding',!output&&step.refs.some((p,j)=>e.matches(selector(p))&&edge>=j&&edge<j+1));});
      }
      const label=stage.querySelector('.tensor-progress-label');if(label)label.textContent=`${Math.round(progress)}%`;
      const input=stage.querySelector('[data-tensor-progress]');if(input)input.value=progress;
      const button=stage.querySelector('[data-tensor-play]');if(button)button.textContent=playing?'暂停':progress>=100?'重播':'播放';
    }
    function play(){cancelAnimationFrame(raf);playing=true;const initial=progress,start=performance.now(),duration=sequence.reduce((n,s)=>n+Math.max(1,s.refs.length),0)*90;
      const tick=now=>{if(!d||tab!=='transform'){stop();return;}if(container.closest('[hidden]')){stop();paintProgress();return;}
        progress=matchMedia('(prefers-reduced-motion: reduce)').matches?100:Math.min(100,initial+Math.max(0,now-start)/Math.max(1,duration)*100);
        if(progress===100)playing=false;paintProgress();if(playing)raf=requestAnimationFrame(tick);else raf=0;};raf=requestAnimationFrame(tick);
    }
    stage.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-tensor-close')){close();return;}
      if(b.dataset.tensorTab){stop();tab=b.dataset.tensorTab;render();return;}
      if(b.hasAttribute('data-tensor-source')){source=!source;render();return;}
      if(b.hasAttribute('data-tensor-runtime')){document.querySelector('[data-global-lens="runtime"]')?.click();return;}
      if(b.dataset.tensorBlock){block=Math.max(0,Math.min(4,block+Number(b.dataset.tensorBlock)));render();return;}
      if(b.dataset.tensorBatch){batch=Math.max(0,Math.min(1,batch+Number(b.dataset.tensorBatch)));render();return;}
      if(b.dataset.tensorDelta){delta=b.dataset.tensorDelta==='true';render();return;}
      if(b.hasAttribute('data-tensor-trace')){const g=layout(d,'output');tile=Math.min(g.rows-1,Math.floor(Math.floor(cellIndex/8)/g.unitRows))*g.cols+Math.min(g.cols-1,Math.floor((block*8+cellIndex%8)/g.unitCols));tileSide='output';tab='transform';render();highlight(tile,tileSide);return;}
      if(b.hasAttribute('data-tensor-play')){if(playing){stop();paintProgress();}else{if(progress>=100)progress=0;play();}}
    });
    stage.addEventListener('input',e=>{if(e.target.hasAttribute('data-tensor-progress')){stop();progress=Number(e.target.value);paintProgress();}});
    const inspect=e=>{const t=e.target.closest('[data-tensor-tile]');if(t)highlight(Number(t.dataset.tensorTile),t.dataset.side,Number(t.dataset.operand));const cell=e.target.closest('[data-tensor-cell]');if(cell){cellIndex=Number(cell.dataset.tensorCell);const v=values()[cellIndex];stage.querySelector('.tensor-value-readout').textContent=`(r=${Math.floor(cellIndex/8)}, c=${block*8+cellIndex%8}) · value ${v.value.toPrecision(9)} · Golden ${v.golden.toPrecision(9)} · Δ ${v.delta.toPrecision(6)}`;}};
    stage.addEventListener('pointerover',inspect);stage.addEventListener('focusin',inspect);stage.addEventListener('click',inspect);
    const onKey=e=>{if(e.key==='Escape'&&d&&!container.closest('[hidden]'))close();},onLens=()=>{if(d)render();};
    document.addEventListener('keydown',onKey);global.addEventListener('csa:tensor-lens',onLens);
    const observer=new ResizeObserver(()=>{if(d&&tab==='transform'){paintProgress();}});observer.observe(stage);
    const api={open(node,item){stop();d=describe(node,item);tab='transform';source=false;progress=0;block=0;tile=0;tileSide='output';stage.hidden=false;container.classList.add('has-tensor-stage');container.classList.toggle('has-multiple-tensors',operands(d).inputs.length>1||operands(d).outputs.length>1);playing=true;render();resize();},close,refresh:render,destroy(){observer.disconnect();cancelAnimationFrame(raf);d=null;controllers.delete(api);document.removeEventListener('keydown',onKey);global.removeEventListener('csa:tensor-lens',onLens);stage.remove();}};controllers.add(api);return api;
  }
  global.PtoCsaTensorStage={mount,describe,registerDump(key,payload){if(!Array.isArray(payload.values)||!Array.isArray(payload.golden)||payload.values.length!==payload.golden.length||payload.values.length<640||!payload.values.every(v=>typeof v==='number')||!payload.golden.every(Number.isFinite))throw new Error('Data Dump requires 2 batches × 5 blocks × 64 numeric values and matching finite Golden');dumps.set(key,payload);controllers.forEach(c=>c.refresh());}};
})(window);
(function(global){
  'use strict';
  function bind(scene){
    if(scene.dataset.tensorLoopBound)return;scene.dataset.tensorLoopBound='true';
    function activate(event){const target=event.target.closest('[data-tensor-loop]');const group=target?.dataset.tensorLoop;
      scene.classList.toggle('has-tensor-loop-hover',!!group);
      scene.querySelectorAll('[data-tensor-loop]').forEach(e=>e.classList.toggle('tensor-loop-focus',!!group&&(e.dataset.tensorLoop===group||group==='hb')));
    }
    scene.addEventListener('pointerover',activate);scene.addEventListener('focusin',activate);
    scene.addEventListener('pointerleave',()=>{scene.classList.remove('has-tensor-loop-hover');scene.querySelectorAll('.tensor-loop-focus').forEach(e=>e.classList.remove('tensor-loop-focus'));});
  }
  function decorate(scene,blocks){
    const groups=new Map();
    blocks.forEach(b=>{const el=scene.querySelector(`[data-csa-pi-uid="${b.uid}"]`);if(!el)return;
      const k=b.uid.match(/:k(\d)/),group=k?`${b.stage}:hb${b.hb}`:'hb';el.dataset.tensorLoop=group;
      el.dataset.tensorHb=String(b.hb??0);if((k&&Number(k[1])>0)||b.hb===1)el.classList.add('tensor-loop-repeat');
      if(k){if(!groups.has(group))groups.set(group,[]);groups.get(group).push(b);}
    });
    groups.forEach((list,id)=>{const x=Math.min(...list.map(b=>b.x)),right=Math.max(...list.map(b=>b.x+b.w)),y=Math.min(...list.map(b=>b.y));scene.insertAdjacentHTML('beforeend',`<div class="tensor-loop-bracket" tabindex="0" data-tensor-loop="${id}" style="left:${x}px;top:${y-5}px;width:${right-x}px"><span>K0–K3 · ×4</span></div>`);});
    if(blocks.some(b=>b.hb===1))scene.insertAdjacentHTML('beforeend','<div class="tensor-loop-bracket" tabindex="0" data-tensor-loop="hb" style="left:170px;top:36px;width:200px"><span>HB0–HB1 · ×2</span></div>');bind(scene);
  }
  global.PtoCsaTensorLoops={bind,decorate};
})(window);
