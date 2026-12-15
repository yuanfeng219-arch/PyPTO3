/* Shared open Tensor stage. Geometry follows the bundled CSA source snapshot.
 * Runtime reference slices are explicitly distinguished from imported device dumps.
 * Hosts can supply actual values through PtoCsaTensorStage.registerDump(key, payload).
 */
(function (global) {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dumps = new Map();
  const kvIndexImports = new Map();
  const kvQueryKey=item=>[item.scenarioId||'default',item.rank??0,item.token??0,item.positionId??'unknown','query'].join('/');
  const kvItemKey=(item,sb=item.sparseBlock??0)=>[item.scenarioId||'default',item.rank??0,item.token??0,sb,item.positionId??'unknown'].join('/');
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
    'sparse_bias':['GM','UB',[1,128],[1,128],'FP32','Broadcast Bias','sparse_bias','sparse_bias broadcast'],
    'qk_oi_zero':['UB','GM (Out)',[1,1],[16,512],'FP32','Invalid Block Neutral','valid_block_mask = 0','qk_oi_zero'],
  };
  const opOutput={'Q Tile Slice':'qk_q_tile','Window KV Read':'qk_kv','Compressed KV Read':'qk_kv','QK Matmul':'qk_raw','Scale + Bias':'qk_scores','Row Max':'qk_mi','Exponential':'qk_exp','Row Sum':'qk_li','BF16 Cast':'qk_exp_bf16','PV Matmul':'qk_oi','H_TILE Partial Store':'sparse_blk_oi','Invalid Block Neutral':'qk_oi_zero'};
  // One logical mapping for Read OP, qk_kv and every host. Examples never become device values.
  function resolveKvMapping(item={},sb=item.sparseBlock??0){
    const loaded=kvIndexImports.get(kvItemKey(item,sb))||kvIndexImports.get(kvQueryKey(item));if(loaded)item={...item,...loaded,indexImportProvided:true};
    const constants=global.PtoCsaQkWork?.constants||{WIN:128,ATTN_K_TILE:128,IDX_TOPK:512,COMPRESS_RATIO:4};
    const position=Number.isInteger(item.positionId)&&item.positionId>=0?item.positionId:null;
    const upper=position===null?null:Math.floor((position+1)/constants.COMPRESS_RATIO);
    const explicit=item.indexImportProvided===true||['compressedIndices','cmpSparseIndices','windowSwaIndices','windowIndices'].some(key=>Object.prototype.hasOwnProperty.call(item,key));
    const origin=explicit?'loaded':'example',indices=explicit?(item.compressedIndices??item.cmpSparseIndices):position===null?null:global.PtoCsaQkWork?.syntheticTopk?.(position);
    const win=explicit?(item.windowSwaIndices??item.windowIndices):null;
    const windowRows=Math.min(Math.max(constants.WIN-sb*128,0),128),runRows=position===null?null:Math.min(Math.max(Math.min(position+1,constants.WIN)-sb*128,0),windowRows);
    const rows=Array.from({length:128},(_,r)=>{
      if(r<windowRows){
        if(runRows===null)return {source:null,row:r,index:null,fallback:false};
        const tail=r>=runRows,index=explicit?win?.[r]:position-runRows+1+r;
        if(!tail&&(!Number.isInteger(index)))return {source:null,row:r,index:null,fallback:false};
        const unmapped=!tail&&index<0,head=(position-runRows+1)%32,runStart=Math.max(Math.floor((head+r)/32)*32-head,0);
        return {source:0,row:tail?r-runRows:unmapped?r-runStart:r,index:tail?null:index,fallback:tail||unmapped};
      }
      const slot=sb*128+r-constants.WIN,index=indices?.[indices.length===128?r:slot];
      if(slot>=constants.IDX_TOPK)return {source:0,row:0,index:null,fallback:true};
      const known=Number.isInteger(index)&&(index<0||upper!==null),valid=known&&index>=0&&index<upper;
      return {source:known?(valid?1:0):null,row:valid?r:0,index:known?index:null,fallback:known&&!valid};
    });
    const missing=rows.filter(r=>r.source===null).length,valid=rows.filter(r=>r.source!==null&&!r.fallback).length;
    const empty=item.valid===false||item.validKvCount===0||(sb>0&&missing===0&&valid===0);
    let hash=2166136261;for(const ch of JSON.stringify(rows)){hash=Math.imul(hash^ch.charCodeAt(0),16777619)>>>0;}
    return {rows,origin,explicit,position,missing,valid,empty,indexSource:item.indexSource,key:`${item.rank??0}/Q${item.token??0}/SB${sb}/${position??'unknown'}/${origin}/${hash.toString(16)}`,label:explicit?'已载入索引 · 逻辑行映射':'示例索引 · 示意映射'};
  }
  function kvSourceMap(item,sb){return resolveKvMapping(item,sb).rows;}
  function describe(node, item = {}) {
    const id = node.id || node.uid || '', title = node.title || 'Tensor';
    const readOp=['Window KV Read','Compressed KV Read'].includes(title),canonical=node.families?.includes('mi')?'sparse_blk_mi':opOutput[title]||title,kvSources=title==='qk_kv'||!!node.uid&&/kv-l1/.test(id),sourceSb=item.sparseBlock??0;
    const key = /neutral|mask|空分支|0行/i.test(id+' '+title) ? 'neutral' : /merge/i.test(id+title) ? 'merge'
      : /partial|Store O|Store m|^p-hb/i.test(id+title) ? 'partial' : /load-q|q-in|Query|Load Q/.test(id+title) ? 'query'
      : /kv-src|Cache/.test(id+title) ? 'cache' : /gather/i.test(id+title) ? 'gather' : /kv-l1/.test(id) ? 'reuse'
      : /c2v|Scores|tpop C2V/i.test(id+title) ? 'scores' : /v2c|Exp|tpop V2C/i.test(id+title) ? 'exp'
      : /qk|QK/.test(id+title) ? 'qk' : /pv|PV/.test(id+title) ? 'pv'
      : /sb-hb|Scale/.test(id+title) ? 'scale' : /sm-hb|Softmax/.test(id+title) ? 'softmax' : 'bias';
    const ranges={query:[281,284],cache:[267,272],gather:[264,276],reuse:[225,225],qk:[284,285],scores:[285,286],scale:[286,289],softmax:[290,295],exp:[293,296],pv:[295,296],partial:[297,304],bias:[221,222],neutral:[305,313]};
    const pipeline=!!node.uid, handshake=pipeline&&(/^aiv1:/.test(id)||/skip/i.test(id));
    const transfer=pipeline&&!handshake&&node.transfer;
    const pipelineKey=handshake?'handshake':transfer==='C2V_PIPE'?'scores':transfer==='V2C_PIPE'?'exp':null;
    const s = [...(canonicalSpecs[canonical] || specs[pipelineKey==='handshake'?'neutral':pipelineKey||key])], hb = node.hb ?? Number(id.match(/hb(\d)/)?.[1] || 0);
    const canonicalKey=canonicalSpecs[canonical]?({q_flat:'query',qk_q_tile:'query',qk_raw:'qk',qk_scores:'scale',qk_mi:'row-max',qk_exp:'exponential',qk_li:'row-sum',qk_exp_bf16:'cast',qk_oi:'pv',sparse_blk_oi:'partial',sparse_blk_mi:'partial',sparse_blk_li:'partial',sparse_bias:'bias',qk_oi_zero:'neutral',qk_kv:'reuse',ori_kv_flat:'gather',cmp_kv_flat:'gather'}[canonical]):key;
    if(transfer){
      const raw=transfer==='C2V_PIPE', tensor=raw?'qk_raw':'qk_exp_bf16';
      const slot=(raw?'C2V':'V2C')+' Slot '+node.slot;
      s[0]=node.syncIn?slot:raw?'L0C':'UB';
      s[1]=node.syncOut?slot:raw?'UB':'L1 / A1';
      s[5]=title;
      s[6]=s[7]=tensor;
    }
    if(title==='Compressed KV Read'){s[5]='Compressed KV Read';s[6]='cmp_kv_flat';}
    if(pipeline&&key==='gather'){s[5]=item.sparseBlock===0?'Window KV Read':'Compressed KV Read';s[6]=item.sparseBlock===0?'ori_kv_flat':'cmp_kv_flat';}
    if(kvSources)s[5]='按槽读取 KV';
    if(handshake){s[5]=/skip/i.test(id)?'跳过矩阵计算':'伴随同步';s[1]='—';s[4]='—';}
    const effectiveSb=['ori_kv_flat','Window KV Read'].includes(title)?0:['cmp_kv_flat','Compressed KV Read'].includes(title)?Math.max(1,item.sparseBlock??1):sourceSb;
    const kvContext=kvSources||readOp||canonicalKey==='gather'||!!node.uid&&key==='gather',kvMapping=kvContext?resolveKvMapping(item,effectiveSb):null;
    return {id, title, outputSymbol:canonical, item:{...item}, kvContext, key:readOp?'gather':pipelineKey||canonicalKey, kvSources,kvMapping,sourceRows:kvMapping?.rows||null, pipeline, reductionSegment:pipeline&&/:k[0-3]$/.test(id)?Number(id.match(/:k(\d)/)[1]):null, families:node.families||null, from:s[0], location:s[1], input:s[2], output:s[3], dtype:s[4], op:s[5], prev:s[6], curr:s[7], hb, segment:node.segment??Number(id.match(/neutral:(\d)/)?.[1]||0),
      k:Number(id.match(/:k(\d)/)?.[1] || 0), sb:['ori_kv_flat','Window KV Read'].includes(title)?0:['cmp_kv_flat','Compressed KV Read'].includes(title)?Math.max(1,item.sparseBlock??1):item.sparseBlock ?? 0,
      valid:item.valid === false ? 0 : Math.min(128,item.validKvCount ?? 128),
      role:node.role==='operation'?'OP':['activation','aggregate'].includes(node.role)?'TENSOR':node.role || (node.kind ? 'OP' : 'TENSOR'), file:node.file || 'decode_sparse_attn_csa.py',
      range:kvSources?[225,276]:node.range||(key==='merge'?[395,477]:ranges[key]), detail:node.detail || node.debugTip || ''};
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
    if(d.kvSources){
      mode='gather-context';inputs=['ori_kv_flat','cmp_kv_flat'].map((name,i)=>t(name,[128,512],'BF16','GM (In)',{sourceState:d.sourceRows.some(r=>r.source===i)?'当前来源 · '+d.sourceRows.filter(r=>r.source===i).length+' 槽':d.sourceRows.some(r=>r.source===null)?i===(d.sb===0?0:1)?'当前路径 · 逐槽索引待载入':'可能回退来源 · 槽位待载入':'当前未参与 · 可能来源',inactive:d.sourceRows.some(r=>r.source===null)?i!==(d.sb===0?0:1):!d.sourceRows.some(r=>r.source===i)}));outputs=[t('qk_kv',[128,512],'BF16','L1 / B1')];
    } else if(d.kvContext&&d.key==='gather'){
      mode='gather-read';inputs=[t(d.prev,[128,512],'BF16','GM (In)',{sourceIndex:d.sb===0?0:1})];outputs=[t('qk_kv',[128,512],'BF16',d.location,{sourceState:'当前 Read 写入范围 · 回退行按统一映射标识'})];
    } else if(d.key==='query') {
      mode='slice'; inputs=[t('q_flat',[64,512],'BF16')];
      outputs=(d.pipeline?[d.hb]:[0,1]).map(h=>t(`qk_q_tile · HB${h}`,[32,512],'BF16',d.location,{rowOffset:h*32}));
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
      const names=d.families||(all?['oi','mi','li']:[d.title.includes('_mi')?'mi':d.title.includes('_li')?'li':'oi']);
      inputs=names.map(k=>t('qk_'+k,[32,k==='oi'?512:1],'FP32',k==='oi'?'L0C':'UB'));
      outputs=names.flatMap((k,i)=>[0,1].map(h=>t(`sparse_blk_${k} · H${d.hb*32+h*16}–${d.hb*32+(h+1)*16-1}`,[16,k==='oi'?512:1],'FP32','GM (Out)',{rowOffset:h*16,inputIndex:i})));
    } else if(d.key==='handshake') {
      mode='handshake';inputs=[];outputs=[];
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
      const zero=d.title==='qk_oi_zero',segment=d.pipeline&&/:neutral:\d+$/.test(d.id),rows=zero||segment?16:64,heads=segment?`H${d.segment*16}–${d.segment*16+15}`:'H0–63';
      if(zero)inputs=inputs.slice(0,1);
      outputs=zero?[t('qk_oi_zero',[16,512],'FP32','UB',{inputIndex:0})]:[t('sparse_blk_oi · '+heads,[rows,512],'FP32','GM (Out)',{inputIndex:0}),t('sparse_blk_li · '+heads,[rows,1],'FP32','GM (Out)',{inputIndex:0}),t('sparse_blk_mi · '+heads,[rows,1],'FP32','GM (Out)',{inputIndex:1})];
    }
    const unitCols=Math.max(...inputs.concat(outputs).map(x=>x.shape[1]))>128?64:16;
    return {inputs,outputs,mode,unitCols};
  }
  function layout(d, side, index=0) {
    const model=operands(d),o=(side==='input'?model.inputs:model.outputs)[index],shape=o.shape;
    const unitRows=Math.min(16,shape[0]),unitCols=Math.min(model.unitCols,shape[1]);
    // The story uses one pixel scale for both axes and all operands.
    // The surrounding groups are independent of logical cell dimensions.
    const cell=d.cellSize||44,scale=d.pixelScale||1;
    const rowScale=d.storyShape ? cell/model.unitCols : cell/16;
    return {...o,rows:Math.ceil(shape[0]/unitRows),cols:Math.ceil(shape[1]/unitCols),unitRows,unitCols,
      cellWidth:unitCols*cell/model.unitCols*scale,cellHeight:unitRows*rowScale*scale,width:shape[1]*cell/model.unitCols*scale,height:shape[0]*rowScale*scale};
  }
  // Precision investigation: the real first failing element and every tile that contains one.
  // The predicate is identical to PtoCsaPrecisionEvidence.compare (atol 1e-4, rtol 1/128).
  const precisionAtol=1e-4,precisionRtol=1/128;
  function precisionMarks(d,side,index,g) {
    if(side!=='output')return null;
    const api=global.PtoCsaStoryInvestigation;
    if(!api||typeof api.getTensor!=='function')return null;
    const symbol=String(g.name||'').split(' · ')[0];
    if(!symbol)return null;
    const segment=Number.isFinite(g.rowOffset)?Math.floor(g.rowOffset/16):d.segment;
    const entry=api.getTensor({...d,title:symbol,segment});
    if(!entry||!entry.available||!entry.result||entry.result.first<0)return null;
    if(entry.shape[0]!==g.shape[0]||entry.shape[1]!==g.shape[1])return null;
    const cols=entry.shape[1],tiles=new Set();
    for(let i=0;i<entry.actual.length;i++){
      const v=entry.actual[i],golden=entry.golden[i];
      if(!Number.isFinite(v)||!Number.isFinite(golden)||Math.abs(v-golden)>precisionAtol+precisionRtol*Math.abs(golden))
        tiles.add(Math.floor(i/cols/g.unitRows)*g.cols+Math.floor((i%cols)/g.unitCols));
    }
    const row=Math.floor(entry.result.first/cols),col=entry.result.first%cols;
    return {coord:[row,col],tile:Math.floor(row/g.unitRows)*g.cols+Math.floor(col/g.unitCols),tiles,failed:entry.result.failed,count:entry.result.count,symbol,segment};
  }
  // These groups express output dependencies inside a single input matrix.
  function tiling(d,side,index,g) {
    if(side!=='input')return null;
    let axis='row',size=1,label='R';
    if(d.key==='qk'){size=index===0?1:4;label=index===0?'M':'N';}
    else if(d.key==='pv'){axis=index===0?'row':'col';label=index===0?'M':'N';}
    else if(d.key==='query'){size=2;label='HB';}
    else if(d.key==='partial')label='H';
    else if(!['row-max','row-sum'].includes(d.key))return null;
    const count=Math.ceil((axis==='row'?g.rows:g.cols)/size);
    if(count<2)return null;
    return {axis,size,label,count,gap:axis==='col'?4:8,pad:6};
  }
  // Each output block owns an ordered list of its actual source dependencies.
  function steps(d) {
    const m=operands(d),result=[];
    m.outputs.forEach((out,oi)=>{
      const g=layout(d,'output',oi);
      for(let tile=0;tile<g.rows*g.cols;tile++) {
        const r=Math.floor(tile/g.cols)*g.unitRows,c=tile%g.cols*g.unitCols,refs=[];
        if(['gather-context','gather-read'].includes(m.mode)){
          for(let row=r;row<Math.min(out.shape[0],r+g.unitRows);row++){
            const map=d.sourceRows[row];if(map.source===null)continue;
            const ii=m.inputs.findIndex((input,index)=>(input.sourceIndex??index)===map.source),rowRefs=[];
            if(ii>=0){const a=layout(d,'input',ii);rowRefs.push({side:'input',operand:ii,tile:Math.floor(map.row/a.unitRows)*a.cols+Math.floor(c/a.unitCols),bounds:[map.row,c,map.row+1,Math.min(a.shape[1],c+g.unitCols)]});}
            result.push({target:{side:'output',operand:oi,tile,bounds:[row,c,row+1,Math.min(out.shape[1],c+g.unitCols)]},refs:rowRefs});
          }
          continue;
        }
        m.inputs.forEach((input,ii)=>{
          if(out.inputIndex!==undefined&&out.inputIndex!==ii)return;
          const a=layout(d,'input',ii);
          if(['gather-context','gather-read'].includes(m.mode)){
            for(let row=r;row<Math.min(out.shape[0],r+g.unitRows);row++){
              const map=(d.sourceRows||kvSourceMap(d.item,d.sb))[row];if(map.source!==(input.sourceIndex??ii))continue;
              const sourceTile=Math.floor(map.row/a.unitRows)*a.cols+Math.floor(c/a.unitCols);
              refs.push({side:'input',operand:ii,tile:sourceTile,bounds:[map.row,c,map.row+1,Math.min(input.shape[1],c+g.unitCols)]});
            }
            return;
          }
          for(let j=0;j<a.rows*a.cols;j++) {
            const ar=Math.floor(j/a.cols)*a.unitRows,ac=j%a.cols*a.unitCols;
            const row=ar<r+g.unitRows&&ar+a.unitRows>r,col=ac<c+g.unitCols&&ac+a.unitCols>c;
            let hit;
            if(m.mode==='qk')hit=ii===0?row:ar<c+g.unitCols&&ar+a.unitRows>c;
            else if(m.mode==='pv')hit=ii===0?row:col;
            else if(m.mode==='slice')hit=ar<r+(out.rowOffset||0)+g.unitRows&&ar+a.unitRows>r+(out.rowOffset||0)&&col;
            else if(m.mode==='reduce'||m.mode==='softmax')hit=input.shape[0]===1||row;
            else if(m.mode==='merge')hit=ii===0?col:ii<4?true:c+g.unitCols>448;
            else hit=(input.shape[0]===1||row)&&(input.shape[1]===1||col);
            if(hit){
              let r0=ar,r1=Math.min(input.shape[0],ar+a.unitRows),c0=ac,c1=Math.min(input.shape[1],ac+a.unitCols);
              if(d.reductionSegment!==null&&['qk','pv'].includes(m.mode)){
                const length=m.mode==='qk'?128:32,start=d.reductionSegment*length,end=start+length;
                if(m.mode==='qk'||ii===0){c0=Math.max(c0,start);c1=Math.min(c1,end);}else{r0=Math.max(r0,start);r1=Math.min(r1,end);}
              }
              if(r1>r0&&c1>c0)refs.push({side:'input',operand:ii,tile:j,bounds:[r0,c0,r1,c1]});
            }
          }
        });
        result.push({target:{side:'output',operand:oi,tile},refs});
      }
    });
    return result;
  }
  // Partition edges are derived from the same dependency map as hover/playback.
  // Copies and elementwise arithmetic retain their ordinary grid, never hardware tiles.
  function partitionEdges(d,side,index,sequence) {
    const m=operands(d),g=layout(d,side,index);
    if(['copy','elementwise','neutral','handshake'].includes(m.mode))return '';
    const signatures=Array.from({length:g.rows*g.cols},(_,tile)=>sequence.filter(s=>side==='output'
      ?s.target.operand===index&&s.target.tile===tile
      :s.refs.some(p=>p.operand===index&&p.tile===tile)).map(s=>side==='output'
        ?s.refs.map(p=>`${p.operand}:${p.tile}`).join(',')
        :`${s.target.operand}:${m.mode==='slice'?'slice':s.target.tile}`).join('|'));
    const edges=[];
    for(let r=0;r<g.rows;r++)for(let c=0;c<g.cols;c++){
      const i=r*g.cols+c,x=c*g.cellWidth,y=r*g.cellHeight;
      if(c&&signatures[i]!==signatures[i-1])edges.push(`M${x} ${y}V${Math.min(g.height,y+g.cellHeight)}`);
      if(r&&(signatures[i]!==signatures[i-g.cols]||(m.mode==='merge'&&side==='input'&&index<3)))edges.push(`M${x} ${y}H${Math.min(g.width,x+g.cellWidth)}`);
    }
    if(['gather-context','gather-read'].includes(m.mode)&&side==='output')for(let r=1;r<g.shape[0];r++)if(d.sourceRows[r].source!==d.sourceRows[r-1].source||d.sourceRows[r].fallback!==d.sourceRows[r-1].fallback)edges.push(`M0 ${r/g.unitRows*g.cellHeight}H${g.width}`);
    // Inverse RoPE is restricted to the final 64 columns (source L428–434).
    if(m.mode==='merge'&&g.shape[1]===512)edges.push(`M${448/g.unitCols*g.cellWidth} 0V${g.height}`);
    // Verified compiler reduction chunks: SplitVectorKernel L1872–1883.
    // Keep full source matrices; these boundaries do not create separate tensors.
    if(side==='input'&&['qk','pv'].includes(m.mode)){
      const chunk=m.mode==='qk'?128:32,axis=m.mode==='qk'||index===0?'col':'row',limit=g.shape[axis==='col'?1:0];
      for(let n=chunk;n<limit;n+=chunk)edges.push(axis==='col'?`M${n/g.unitCols*g.cellWidth} 0V${g.height}`:`M0 ${n/g.unitRows*g.cellHeight}H${g.width}`);
    }
    return edges.map(path=>`<path d="${path}"/>`).join('');
  }
  function grid(d,side,index,sequence,broadcast=false) {
    const g=layout(d,side,index),t=tiling(d,side,index,g),marks=precisionMarks(d,side,index,g),width=g.width+(t?12+(t.axis==='col'?(t.count-1)*t.gap:0):0),height=g.height+(t?12+(t.axis==='row'?(t.count-1)*t.gap:0):0);
    const cells=Array.from({length:g.rows*g.cols},(_,i)=>i);
    const partitions=t?'':partitionEdges(d,side,index,sequence),partitioned=!!partitions||!!t;
    const kvRows=d.kvContext?(d.sourceRows||kvSourceMap(d.item,d.sb)):null;
    const unknown=kvRows&&side==='output'?kvRows.map((r,i)=>r.source===null?`<rect x="0" y="${i/g.unitRows*g.cellHeight}" width="${width}" height="${g.cellHeight/g.unitRows}"/>`:'').join(''):'';
    const fills=kvRows&&side==='output'?kvRows.map((r,i)=>r.fallback?`<rect x="0" y="${i/g.unitRows*g.cellHeight}" width="${width}" height="${g.cellHeight/g.unitRows}"/>`:'').join(''):'';
    return `<div class="tensor-volume${partitioned?' tensor-partitioned':''}${g.inactive?' is-inactive-source':''}" data-side="${side}" data-operand="${index}" data-shape="${g.shape.join('×')}" data-cell-rows="${g.unitRows}" data-cell-cols="${g.unitCols}" data-grid-rows="${g.rows}" data-grid-cols="${g.cols}" style="--tensor-grid-width:${width}px">
      <div class="tensor-volume-title"><b>${esc(g.name)}</b><span>${esc(g.location)}</span>${g.sourceState?`<small>${esc(g.sourceState)}</small>`:''}${marks&&!broadcast?`<small class="tensor-precision-hint">首错 (${marks.coord[0]}, ${marks.coord[1]}) · 点击格查看数值 ↗</small>`:''}</div>
      <div class="tensor-grid-zone"><svg class="tensor-grid" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="group" aria-label="${esc(g.name+' '+g.shape.join('×'))}">${(()=>{const cell=i=>{
        const row=Math.floor(i/g.cols),col=i%g.cols;
        const pad=!d.kvContext&&((side==='input'&&index===1&&['qk','pv'].includes(d.key)&&row*g.unitRows>=d.valid)||(side==='output'&&d.key==='qk'&&col*g.unitCols>=d.valid)||(['gather','reuse','cache'].includes(d.key)&&row*g.unitRows>=d.valid)||(['scale','softmax','exp','scores','bias','exponential','cast'].includes(d.key)&&g.shape[1]>1&&col*g.unitCols>=d.valid));
        const label=`${side==='input'?'输入':'输出'} ${g.name} · 行 ${row*g.unitRows}…${Math.min(g.shape[0],(row+1)*g.unitRows)-1} · 列 ${col*g.unitCols}…${Math.min(g.shape[1],(col+1)*g.unitCols)-1}${pad?' · PAD':''}`;
        const w=Math.min(g.cellWidth,width-col*g.cellWidth),h=Math.min(g.cellHeight,height-row*g.cellHeight);
        const first=!!marks&&marks.tile===i,error=!!marks&&marks.tiles.has(i),precision=first?` data-precision-first-error-tile="true" data-precision-first-error-coord="${marks.coord.join(',')}" data-precision-symbol="${esc(marks.symbol)}" data-precision-segment="${marks.segment}"`:error?' data-precision-error-tile="true"':'';
        const aria=label+(first?` · 首错 (${marks.coord[0]}, ${marks.coord[1]}) · 点击查看数值与精度 ↗`:'');
        const gap=broadcast&&w>=16?Math.min(2,h/8):0;
        const inset=gap/2;
        const rect=broadcast?`<rect x="${inset}" y="${inset*h/w}" width="${w-gap}" height="${h-gap*h/w}" rx="${gap||1}"/>`:`<rect width="${w}" height="${h}"/>`;
        const hit=broadcast&&w<16?`<path d="M${w/2} 0v${h}" stroke="transparent" stroke-width="20" pointer-events="stroke"/>`:'';
        return `<g class="tensor-tile${pad?' is-pad':''}${first?' is-precision-first-error':error?' is-precision-error':''}" tabindex="0" role="button" aria-label="${esc(aria)}" data-tensor-tile="${i}" data-side="${side}" data-operand="${index}"${precision} transform="translate(${col*g.cellWidth} ${row*g.cellHeight})">${hit}${rect}${w>=24&&h>=16?`<text x="${w/2}" y="${h/2+3}" text-anchor="middle">${pad?'PAD':row+','+col}</text>`:''}${first&&w>=24&&(h>=16||broadcast)?`<circle class="tensor-precision-error-dot" cx="${w-6}" cy="${Math.min(h/2,6)}" r="2.4"/>`:''}</g>`;
      };return t?Array.from({length:t.count},(_,n)=>{
        const row=t.axis==='row'?n*t.size:0,col=t.axis==='col'?n*t.size:0,rows=t.axis==='row'?Math.min(t.size,g.rows-row):g.rows,cols=t.axis==='col'?Math.min(t.size,g.cols-col):g.cols;
        const x=t.pad+col*g.cellWidth+(t.axis==='col'?n*t.gap:0),y=t.pad+row*g.cellHeight+(t.axis==='row'?n*t.gap:0),w=cols*g.cellWidth,h=rows*g.cellHeight;
        return `<g class="tensor-input-tile" data-input-tile="${n}" data-tile-label="${t.label}${n}" transform="translate(${x} ${y})"><rect class="tensor-input-tile-frame" width="${w}" height="${h}"/><g transform="translate(${-col*g.cellWidth} ${-row*g.cellHeight})">${cells.filter(i=>Math.floor(i/g.cols)>=row&&Math.floor(i/g.cols)<row+rows&&i%g.cols>=col&&i%g.cols<col+cols).map(cell).join('')}</g><text class="tensor-input-tile-label" x="${t.axis==='row'?-3:w/2}" y="${t.axis==='row'?h/2:-2}" text-anchor="${t.axis==='row'?'end':'middle'}">${t.label}${n}</text></g>`;
      }).join(''):cells.map(cell).join('');})()}<g class="tensor-kv-padding" aria-hidden="true">${fills}</g><g class="tensor-partition-lines" aria-hidden="true">${partitions}</g><g class="tensor-participation" aria-hidden="true" data-tensor-participation="${index}" data-side="${side}"></g><g class="tensor-kv-unknown" aria-hidden="true">${unknown}</g><rect class="tensor-matrix-frame" x="0" y="0" width="${width}" height="${height}" aria-hidden="true"/></svg></div><div class="tensor-axis">${broadcast?g.shape.join('×')+' · '+g.dtype:g.shape.join(' × ')+' · 逻辑格 '+g.unitRows+'×'+g.unitCols+' · '+g.dtype}${kvRows&&side==='output'?`<br>${kvRows.some(r=>r.source===null)?'逐槽来源待载入':kvRows.some(r=>r.fallback)?`${kvRows.filter(r=>!r.fallback).length} 有效槽 · ${kvRows.filter(r=>r.fallback).length} 填充槽（浅色）`:'当前 128 槽 · 每槽 512 列'}`:''}</div>${broadcast&&marks&&d.key!=='exponential'?`<span class="broadcast-first"><span>首错 [${marks.coord.join(', ')}]</span>点击格查看数值</span>`:broadcast&&marks?`<button class="broadcast-first" data-tensor-first><span>首错 [${marks.coord.join(', ')}]</span> 查看数值 ↗</button>`:''}</div>`;
  }

  function mount(container, {onClose, onResize, onSelectBlock, onOpenPipeline, getLens, onRuntime} = {}) {
    const stage=document.createElement('section'); stage.className='csa-tensor-stage';stage.hidden=true;stage.setAttribute('aria-label','Tensor 形变与数值');container.append(stage);
    let d=null,tab='transform',source=false,tile=0,tileSide='output',cellIndex=0,block=0,batch=0,delta=false,progress=0,raf=0,playing=false,sequence=[],inspection=false,rendering=false,closeTimer=0,lastInspect=null;
    let precisionFocus=null;
    const lens=()=>{
      if(getLens)return getLens();
      const state=global.PtoCsaExplorer?.getState();
      return state?.tab==='graph' ? 'runtime' : state?.analysisLens || 'runtime';
    };
    function resize(){requestAnimationFrame(()=>onResize?.());}
    function close(){stop();d=null;lastInspect=null;container.classList.remove('has-dump-stage');container.classList.remove('has-tensor-stage','has-multiple-tensors');container.querySelectorAll('.tensor-anchor').forEach(e=>e.classList.remove('tensor-anchor'));stage.classList.remove('is-open');if(closeTimer)clearTimeout(closeTimer);const finish=()=>{closeTimer=0;if(!stage.classList.contains('is-open'))stage.hidden=true;};closeTimer=setTimeout(finish,global.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:280);onClose?.();resize();}
    function header(){
      const outs=operands(d).outputs,bytes=outs.reduce((sum,o)=>sum+o.shape[0]*o.shape[1]*(o.dtype==='BF16'?2:4),0);
      const precisionStory=global.PtoStoryGraph && global.PtoCsaStoryInvestigation?.getContext()?.investigation==='precision';
      const fullSpecs=`<span>ROLE ${esc(d.role)}</span><span>LOCATION ${esc(d.location)}</span><span>LOGICAL ${outs.length===0?'无有效 Tensor 区域':outs.length===1?outs[0].shape.join('×'):outs.length+' outputs'}</span><span>PHYSICAL ${!outs.length?'—':/L0C/.test(d.location)?'FRACTAL_NZ':'ND'}</span><span>${[...new Set(outs.map(o=>o.dtype))].join(' / ')}</span><span>${bytes<1024?bytes+' B':(bytes/1024).toFixed(0)+' KB'}</span>`;
      stage.classList.toggle('is-story-precision', Boolean(precisionStory));
      const compact=precisionStory && outs.length===1;
      const specs=compact
        ? `<span>${outs[0].shape.join('×')}</span><span>${esc(outs[0].dtype)}</span><span>${esc(d.location)}</span><span>${bytes<1024?bytes+' B':(bytes/1024).toFixed(0)+' KB'}</span>`
        : fullSpecs;
      const detail=compact ? ` title="ROLE ${esc(d.role)} · PHYSICAL ${/L0C/.test(d.location)?'FRACTAL_NZ':'ND'}"` : '';
      const icons=precisionStory?global.PtoStoryGraph:null;
      const quick=icons?`<div class="tensor-stage-quick">${onOpenPipeline?'<button data-tensor-pipeline>因果泳道 '+icons.icon('link')+'</button>':''}<button data-tensor-source aria-expanded="${source}">源码 ${icons.icon('expand')}</button></div>`:`<div class="tensor-stage-quick">${onOpenPipeline?'<button data-tensor-pipeline>因果泳道 ↗</button>':''}<button data-tensor-source aria-expanded="${source}">源码 ↗</button></div>`;
      const tabs=`<nav aria-label="Tensor 观察方式"><button data-tensor-tab="transform" aria-pressed="${tab==='transform'}">形变与结构</button><button data-tensor-tab="dump" aria-pressed="${tab==='dump'}">数值与精度${precisionStory?'':' (Data Dump)'}${!precisionStory&&lens()==='static'?' · Runtime':''}</button></nav>`;
      return `<header class="tensor-stage-header">
        <div class="tensor-stage-head-top">
          <div class="tensor-stage-identity"><b title="${esc(d.title)}">${esc(d.title)}</b><div class="tensor-specs"${detail}>${specs}</div></div>
          ${precisionStory?quick:''}
          <button data-tensor-close aria-label="关闭 Tensor 面板">${icons?icons.icon('close'):'×'}</button>
        </div>
        <div class="tensor-stage-head-tools">${tabs}${precisionStory?'':quick}</div>
      </header>`;
    }
    function sourceHtml(){if(!source)return '';const src=global.PTO_CSA_SOURCE, text=d.file==='decode_csa.py'?src?.text:src?.dependencies?.[d.file];
      const graphSource=global.PtoStoryGraph && stage.classList.contains('is-story-precision');
      const lines=(text||'').split('\n'),start=Math.max(1,d.range[0]-2),end=Math.min(lines.length,d.range[1]+2);
      return `<div class="tensor-source"><b>${esc(d.file)} · L${d.range[0]}–${d.range[1]}</b>${global.PtoCsaStoryInvestigation?.sourceDiff?.(d)||''}<pre>${lines.slice(start-1,end).map((line,i)=>`<span class="${start+i>=d.range[0]&&start+i<=d.range[1]?'is-line':''}">${graphSource?`<i>${start+i}</i>`:String(start+i).padStart(3)+'  '}${esc(line)}</span>`).join('')}</pre></div>`;}
    function kvOverview(){
      if(!d.kvContext)return '';
      const p=d.item.positionId,known=Number.isInteger(p)&&p>=0,len=known?Math.min(p+1,128):null,start=known?p-len+1:null;
      const mapping=d.kvMapping||resolveKvMapping(d.item,d.sb),imported=mapping.explicit,rows=mapping.rows;
      const unknown=mapping.missing,fallback=rows.filter(r=>r.fallback).length;
      const sbButtons=Array.from({length:5},(_,sb)=>`<button class="btn btn-ghost btn-sm" data-tensor-sb="${sb}" aria-pressed="${d.sb===sb}" ${!onSelectBlock?'disabled':''}><b>SB${sb}</b><span>${sb===0?'滑动窗口':`选择槽 ${(sb-1)*128}–${sb*128-1}`}</span></button>`).join('');
      const before=known?Math.min(start,128):32,total=known?before+len:128,offset=known?before/total*100:25,visible=known?len/total*100:50;
      const count=mapping.valid;
      return `<section class="tensor-kv-context" aria-label="KV 读取上下文"><div class="tensor-kv-heading"><b>同一 Query · 五个读取 / 计算块</b><span>Q${d.item.token??'—'} · position ${known?p:'待载入'} · 当前 SB${d.sb}</span></div><div class="tensor-kv-overview"><div class="tensor-kv-window ${d.sb!==0?'is-possible-source':''}"><b>原始 KV · SB0 近期窗口，最多 128 槽</b><div class="tensor-kv-time" role="img" aria-label="${known?`时间轴：滑窗 ${start} 至 ${p}，含当前 token，共 ${len} 个位置`:'滑窗位置待载入'}"><i style="left:${offset}%;width:${visible}%"></i><em></em></div><div class="tensor-kv-time-labels"><span>${known?`滑窗起点 ${start}${start>128?' · 历史段省略':''}`:'滑窗起点 —'}</span><span>${known?`终点 ${p} · 当前 token`:'终点 —'}</span></div><div class="tensor-kv-slots" aria-label="SB0 的 128 个目标槽"><i style="width:${known?len/128*100:0}%"></i></div><small>${known?`${len} 窗口位置 · ${128-len} 填充槽`:'有效长度待载入'} · 随 position 增长，最多 WIN=128</small></div><div class="tensor-kv-compressed ${d.sb===0?'is-possible-source':''}"><b>压缩 KV 候选缓存 → 稀疏索引选取</b><p>idx_topk → 范围筛选 → 512 个选择槽</p><p>每 128 槽一组 → SB1 / SB2 / SB3 / SB4</p><small>槽号是选择列表的顺序，具体缓存位置由索引决定；每组有效数量可不同</small></div></div><div class="tensor-kv-blocks" role="group" aria-label="选择当前 Sparse Block">${sbButtons}</div><div class="tensor-kv-reading"><b>↓ 当前 SB${d.sb} → qk_kv · 128×512</b><span><strong class="tensor-kv-origin">${esc(mapping.label)}</strong> · ${mapping.empty?'本块无有效槽 · 跳过读取':`${count}/128 有效槽${unknown?' · '+unknown+' 槽缺失 / 不可用':''}`}</span><details><summary>索引与填充 · ${imported?'已载入':'示例'}</summary><p>${imported?esc(mapping.indexSource||'当前工作项显式提供的索引；缺失范围保留，不以示例覆盖。'):'可复现示例：syntheticTopk(position)，有效槽依次取 (slot×37) mod floor((position+1)/4)，不足 512 槽填 −1。仅用于机制示意，不是设备索引或数值 Dump。'} ${known?`压缩索引需满足 0 ≤ index < ${Math.floor((p+1)/4)}。`:''} ${fallback?`${fallback} 槽有限值回退。`:''} ${d.sb===0?'窗口尾部或未映射页从原始 KV 行 0 起读取一段有限值':'无效压缩槽读取 ori 行 0'}，并由 sparse_bias 屏蔽；空块跳过。源矩阵是按目标槽对齐的逻辑读取窗口，不代表物理地址。</p><p class="mono">映射 ${esc(mapping.key)}</p><p>${rows.slice(0,8).map((r,i)=>`槽${i} → ${r.source===null?'缺失':r.source===1?'cmp['+r.index+']':r.fallback?'ori[0] 回退':'ori['+r.index+']'}`).join(' · ')}</p></details></div></section>`;
    }
    function transform(){
      if(d.kvContext&&d.kvMapping?.empty){sequence=[];return kvOverview()+'<div class="tensor-kv-empty"><b>当前块没有有效槽</b><p>跳过 KV 读取与 QK / PV，写入中性 Partial 结果</p></div>';}
      const m=operands(d);sequence=steps(d);const cell=Number(d.cellSize||44);
      const modeText=m.mode==='gather-context'?'选源 → 写入当前槽':m.mode==='gather-read'?'当前 Read 来源；回退行在统一映射中标识':m.mode==='handshake'?'有效区域 0×0 · 仅同步，无矩阵读写':['qk','pv'].includes(m.mode)?'按输出格归约 · A 行 × B '+(m.mode==='qk'?'行（转置后为列）':'列'):m.mode==='merge'?'SB0–4 → 当前 H_TILE · Inverse RoPE':m.mode==='slice'?'按源码行范围切片':'按真实依赖逐格推进';
      const note=(['qk','pv'].includes(m.mode)?'M 行分块 · N 输出列分块':m.mode==='gather-context'?(d.sourceRows.some(r=>r.source===null)?'缺失范围保留 · 仅播放已知映射':'原始 KV / 压缩 KV · 按槽写入'):m.mode==='handshake'?'无计算分区':['copy','elementwise','neutral'].includes(m.mode)?'普通逻辑网格 · 按依赖对应':'内部逻辑分区 · 按依赖范围')+' · '+(['qk','pv'].includes(m.mode)?'细网格为显示逻辑格':'非硬件 tile');
      const broadcast=d.storyShape;
      const inputs=`<div class="tensor-operands" data-mode="${m.mode}" data-side="input" data-row-broadcast="${d.key==='exponential'}">${m.inputs.map((_,i)=>grid(d,'input',i,sequence,broadcast)).join('')}</div>`;
      const outputs=`<div class="tensor-operands" data-mode="${m.mode}" data-count="${m.outputs.length}" data-side="output">${m.outputs.map((_,i)=>grid(d,'output',i,sequence,broadcast)).join('')}</div>`;
      const links=`<svg class="tensor-correspondence" aria-hidden="true"><g data-tensor-hover></g><g data-tensor-arcs></g></svg><div data-tensor-tooltip role="tooltip" hidden></div>`;
      const ruler=broadcast?'':`<div class="tensor-ruler" aria-label="共享逻辑格与像素比例尺"><span style="width:${cell}px;height:${cell}px"></span><small>16×${m.unitCols} = ${cell}×${cell} px</small></div>`;
      const controls=`<div class="tensor-controls">${ruler}<button data-tensor-play>暂停</button><input data-tensor-progress aria-label="映射进度" type="range" min="0" max="100" step="0.01" value="${progress}"><span class="tensor-progress-label">${progress}%</span></div>`;
      if(broadcast)return global.PtoStoryGraph.broadcast({inputs,outputs,controls,links,key:d.key,op:d.op,hb:d.hb,sb:d.sb,cell,unitCols:m.unitCols});
      return kvOverview()+`<div class="tensor-transform">${inputs}<div class="tensor-choreography"><b>${esc(m.mode==='merge'?'Merge · 归一化与写回':d.op)}</b><div class="tensor-choreography-meta"><small>${modeText} · </small><small>${d.key==='query'&&!d.pipeline?'HB0–1':'HB'+d.hb} · SB${d.sb}${d.reductionSegment!==null?' · K'+d.reductionSegment:''}</small></div>${controls}<div class="tensor-choreography-note"><small>${note}</small></div></div>${outputs}${links}</div>`;
    }
    const dumpView=global.PtoCsaTensorDump.controller(stage,()=>render(),coordinate=>{const g=layout(d,'output'),r=coordinate.at(-2)||0,c=coordinate.at(-1)||0;tile=Math.min(g.rows-1,Math.floor(r/g.unitRows))*g.cols+Math.min(g.cols-1,Math.floor(c/g.unitCols));tileSide='output';tab='transform';render();highlight(tile,tileSide);});
    let sampleDump=null;
    function dump(){
      if(lens()==='static' && global.PtoStoryPipeline)
        return '<div class="tensor-static-state"><b>Static 只展示逻辑形变</b><button data-tensor-runtime>切至 Runtime 查看数值</button></div>';
      if(lens()==='static')return '<div class="tensor-static-state"><b>Static 模式仅含形状与形变推导，无实测数值</b><p>切至 Runtime 查看 Data Dump</p><button data-tensor-runtime>切至 Runtime 查看 Data Dump</button></div>';
      const investigation=global.PtoCsaStoryInvestigation?.getTensor?.(precisionFocus?{...d,title:precisionFocus.title,segment:precisionFocus.segment}:d);
      if(investigation){
        if(!investigation.available)return `<div class="tensor-static-state"><b>未采集</b><p>${esc(investigation.note)}</p></div>`;
        const ctx=global.PtoCsaStoryInvestigation.dumpContext(precisionFocus?{...d,title:precisionFocus.title,segment:precisionFocus.segment}:d);
        const provenance=d.pipeline && global.PtoStoryPipeline?'<p class="story-origin">'+esc(investigation.source)+'</p>':'';
        return provenance+dumpView.render({key:d.id,symbol:investigation.symbol,values:investigation.actual,golden:investigation.golden,shape:investigation.shape,origin:investigation.origin,source:investigation.source,reading:investigation.reading,precision:ctx.model},ctx.html);
      }
      if((d.kvContext||['qk_kv','ori_kv_flat','cmp_kv_flat'].includes(d.title))&&!dumps.has(d.id))return '<div class="tensor-static-state"><b>当前 KV 数值待载入</b><p>载入设备 Data Dump 后查看槽位数值与 Golden 对比；索引示例不生成设备数值。</p></div>';
      if(d.key==='handshake')return '<div class="tensor-static-state"><b>当前分支无有效 Tensor 读写</b><p>有效区域为 0×0，没有可查看的数值区域</p></div>';
      if(dumps.has(d.id)){const entry=dumps.get(d.id);return dumpView.render({...entry,key:d.id,symbol:d.title,traceable:!entry.legacy&&entry.origin.every(n=>n===0)&&entry.shape.join(',')===d.output.join(',')});}
      if(sampleDump?.key!==d.id){const shape=[...d.output],golden=Array.from({length:shape.reduce((a,b)=>a*b,1)},(_,i)=>d.key==='neutral'?0:Math.sin((i+1+d.id.length)*.37)*.8);sampleDump={key:d.id,symbol:d.title,shape,golden,values:golden.map(v=>Math.round(v*128)/128),source:'完整形状数学示例 · 非设备 Dump；不代表算子实际计算'};}
      return dumpView.render(sampleDump);
    }
    function stop(){cancelAnimationFrame(raf);raf=0;playing=false;}
    function render(){if(!d)return;stage.classList.toggle('is-dump',tab==='dump');container.classList.toggle('has-dump-stage',tab==='dump');if(d.kvContext){const mapping=resolveKvMapping(d.item,d.sb);if(d.kvMapping?.key!==mapping.key){stop();progress=0;playing=tab==='transform'&&!mapping.empty&&mapping.missing<128;}d.kvMapping=mapping;d.sourceRows=mapping.rows;}if(d.kvMapping){stage.dataset.kvMapKey=d.kvMapping.key;stage.dataset.kvOrigin=d.kvMapping.origin;stage.dataset.kvMissing=String(d.kvMapping.missing);}else{delete stage.dataset.kvMapKey;delete stage.dataset.kvOrigin;delete stage.dataset.kvMissing;}cancelAnimationFrame(raf);rendering=true;stage.innerHTML=header()+`<div class="tensor-stage-body">${tab==='transform'?transform():dump()}${sourceHtml()}</div>`;rendering=false;if(tab==='transform'){paintProgress();if(playing)play();}}
    const selector=p=>`[data-tensor-tile="${p.tile}"][data-side="${p.side}"][data-operand="${p.operand}"]`;
    function sourceElement(p){const cell=stage.querySelector(selector(p));return cell?.closest('.tensor-input-tile')||cell;}
    function routes(list){const seen=new Set();return list.filter(({a,b})=>{const el=sourceElement(a),key=a.operand+':'+(el?.dataset.inputTile??a.tile)+':'+b.operand+':'+b.tile+':'+(el?.classList.contains('tensor-input-tile')?'':JSON.stringify(a.bounds));if(seen.has(key))return false;seen.add(key);return true;});}
    function arc(a,b){const area=stage.querySelector('.tensor-transform')?.getBoundingClientRect(),el=sourceElement(a),ra=(el?.querySelector('.tensor-input-tile-frame')||el)?.getBoundingClientRect(),rb=stage.querySelector(selector(b))?.getBoundingClientRect();
      if(!area?.width||!ra||!rb)return '';
      const grid=!el.classList.contains('tensor-input-tile')&&a.bounds&&el.closest('svg')?.getBoundingClientRect(),g=grid&&layout(d,a.side,a.operand);
      // Arcs leave the active input tile from its bottom edge midpoint and enter
      // the output cell at its top edge midpoint, matching the vertical drawer.
      const x=grid?grid.x+(a.bounds[1]+a.bounds[3])/2/g.unitCols*g.cellWidth-area.x:ra.x+ra.width/2-area.x;
      const y=grid?grid.y+a.bounds[2]/g.unitRows*g.cellHeight-area.y:ra.y+ra.height-area.y;
      const X=rb.x+rb.width/2-area.x,Y=rb.y-area.y,dy=Math.max(16,Math.min(96,(Y-y)*.46));
      return `M${x} ${y} C${x} ${y+dy} ${X} ${Y-dy} ${X} ${Y}`;
    }
    function paintParticipation(points){
      stage.querySelectorAll('[data-tensor-participation]').forEach(group=>{
        const operand=Number(group.dataset.tensorParticipation),side=group.dataset.side,g=layout(d,side,operand);
        if(tiling(d,side,operand,g)){
          group.innerHTML='';
          group.closest('.tensor-volume').querySelectorAll('.tensor-input-tile').forEach(tile=>tile.classList.toggle('is-active',points.some(p=>p.side===side&&p.operand===operand&&tile.contains(stage.querySelector(selector(p))))));
          return;
        }
        const rects=points.filter(p=>p.side===side&&p.operand===operand).map(p=>{
          const r=Math.floor(p.tile/g.cols)*g.unitRows,c=p.tile%g.cols*g.unitCols;
          return p.bounds||[r,c,Math.min(g.shape[0],r+g.unitRows),Math.min(g.shape[1],c+g.unitCols)];
        });
        // Union exact source ranges, including K segments smaller than one display cell.
        const rows=[...new Set(rects.flatMap(a=>[a[0],a[2]]))].sort((a,b)=>a-b),runs=[];
        for(let i=1;i<rows.length;i++){
          const r0=rows[i-1],r1=rows[i],spans=rects.filter(a=>a[0]<=r0&&a[2]>=r1).map(a=>[a[1],a[3]]).sort((a,b)=>a[0]-b[0]),merged=[];
          spans.forEach(a=>{const last=merged[merged.length-1];if(last&&a[0]<=last[1])last[1]=Math.max(last[1],a[1]);else merged.push([...a]);});
          merged.forEach(([c0,c1])=>{const last=runs.find(a=>a[1]===c0&&a[3]===c1&&a[2]===r0);if(last)last[2]=r1;else runs.push([r0,c0,r1,c1]);});
        }
        group.innerHTML=runs.map(a=>`<rect x="${a[1]/g.unitCols*g.cellWidth}" y="${a[0]/g.unitRows*g.cellHeight}" width="${(a[3]-a[1])/g.unitCols*g.cellWidth}" height="${(a[2]-a[0])/g.unitRows*g.cellHeight}"/>`).join('');
      });
    }
    function highlight(i,side,operand=0){inspection=true;tile=i;tileSide=side;lastInspect={tile:i,side,operand};const selected={tile:i,side,operand},matches=sequence.filter(s=>side==='output'?s.target.tile===i&&s.target.operand===operand:s.refs.some(p=>p.operand===operand&&(p.tile===i||sourceElement(p)===sourceElement(selected))));
      const broadcast=stage.querySelector('.story-broadcast');
      if(broadcast)broadcast.querySelectorAll('.is-feeding,.is-current').forEach(e=>e.classList.remove('is-feeding','is-current'));
      else paintParticipation(matches.flatMap(s=>[...s.refs,s.target]));
      const points=[selected,...matches.flatMap(s=>side==='output'?s.refs:[s.target])];stage.querySelectorAll('[data-tensor-tile]').forEach(e=>e.classList.toggle('is-corresponding',points.some(p=>e.matches(selector(p)))));
      const hover=stage.querySelector('[data-tensor-hover]');
      if(hover){
        const pairs=routes(matches.flatMap(s=>s.refs.filter(p=>side==='output'||(p.operand===operand&&sourceElement(p)===sourceElement(selected))).map(p=>({a:p,b:s.target}))));
        hover.innerHTML=broadcast
          ? global.PtoStoryGraph.broadcastPaths(stage,pairs,selector)
          : pairs.map(({a,b})=>`<path d="${arc(a,b)}"/>`).join('');
      }
      stage.querySelector('[data-tensor-arcs]').innerHTML='';
      const cell=stage.querySelector(selector(selected)),tip=stage.querySelector('[data-tensor-tooltip]');
      if(cell&&tip){tip.textContent=cell.getAttribute('aria-label');tip.hidden=false;if(broadcast)return;
        const area=stage.querySelector('.tensor-transform')?.getBoundingClientRect(),r=cell.getBoundingClientRect();
        if(area){const width=Math.min(340,Math.max(160,area.width-16));tip.style.maxWidth=width+'px';const left=Math.max(8,Math.min(area.width-width-8,r.left-area.left+r.width/2-width/2));const below=r.bottom-area.top+10,top=below+34>area.height?Math.max(4,r.top-area.top-34):below;tip.style.left=left+'px';tip.style.top=top+'px';}}
    }
    function awaitingIndices(){return !!(d.kvContext&&!d.kvMapping?.empty&&d.kvMapping?.missing===128);}
    function paintProgress(){const group=stage.querySelector('[data-tensor-arcs]');
      const broadcast=stage.querySelector('.story-broadcast');
      if(group&&sequence.length&&!awaitingIndices()){
        const position=progress/100*sequence.length,index=Math.min(sequence.length-1,Math.floor(position)),step=sequence[index],phase=progress===100?1:position-index;
        if(!inspection&&!broadcast)paintParticipation([...step.refs,step.target]);
        const activeRoutes=routes(step.refs.map(a=>({a,b:step.target}))),edge=phase*step.refs.length;
        group.innerHTML=inspection?'':broadcast
          ? global.PtoStoryGraph.broadcastPaths(stage,activeRoutes,selector,phase)
          : activeRoutes.map(({a,b},j)=>{const t=Math.max(0,Math.min(1,phase*activeRoutes.length-j));return t?`<path d="${arc(a,b)}" style="opacity:${t===1?.3:1}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1-t}"/>`:'';}).join('');
        stage.querySelectorAll('[data-tensor-tile]').forEach(e=>{
          const output=e.dataset.side==='output',n=sequence.findIndex(s=>e.matches(selector(s.target)));
          e.classList.toggle('is-complete',output&&n>=0&&(n<index||progress===100));
          // A broadcast consumes the score and its row maximum together.
          e.classList.toggle('is-current',output&&e.matches(selector(step.target))&&(broadcast?!inspection:progress<100));
          e.classList.toggle('is-feeding',!output&&step.refs.some((p,j)=>e.matches(selector(p))&&(broadcast?!inspection:edge>=j&&edge<j+1)));
        });
      }
      const label=stage.querySelector('.tensor-progress-label');if(label)label.textContent=awaitingIndices()?'已载入索引缺失，保留未知范围':`${Math.round(progress)}%`;
      const input=stage.querySelector('[data-tensor-progress]');if(input){
        input.value=progress;input.disabled=awaitingIndices();
        if(broadcast)input.style.setProperty('--played',progress+'%');
      }
      const button=stage.querySelector('[data-tensor-play]');
      if(button){
        button.disabled=awaitingIndices();
        const action=button.disabled?'缺失索引':playing?'暂停':progress>=100?'重播':'播放';
        if(broadcast)global.PtoStoryGraph.playbackIcon(button,action);
        else button.textContent=action;
      }
    }
    function play(){if(d.kvMapping?.empty){stop();paintProgress();return;}if(awaitingIndices()){playing=false;paintProgress();return;}cancelAnimationFrame(raf);playing=true;const initial=progress,start=performance.now(),duration=d.kvContext?6000:sequence.reduce((n,s)=>n+Math.max(1,s.refs.length),0)*90;
      const tick=now=>{if(!d||tab!=='transform'){stop();return;}if(container.closest('[hidden]')){stop();paintProgress();return;}
        progress=matchMedia('(prefers-reduced-motion: reduce)').matches?100:Math.min(100,initial+Math.max(0,now-start)/Math.max(1,duration)*100);
        if(progress===100)playing=false;paintProgress();if(playing)raf=requestAnimationFrame(tick);else raf=0;};raf=requestAnimationFrame(tick);
    }
    stage.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-tensor-sb')){onSelectBlock?.(Number(b.dataset.tensorSb));return;}
      if(b.hasAttribute('data-tensor-pipeline')){onOpenPipeline?.();return;}
      if(b.hasAttribute('data-tensor-close')){close();return;}
      if(b.dataset.tensorTab){stop();inspection=false;lastInspect=null;tab=b.dataset.tensorTab;render();return;}
      if(b.hasAttribute('data-tensor-source')){source=!source;render();return;}
      if(b.hasAttribute('data-tensor-runtime')){if(onRuntime)return onRuntime();document.querySelector('[data-global-lens="runtime"]')?.click();return;}
      if(b.dataset.tensorBlock){block=Math.max(0,Math.min(4,block+Number(b.dataset.tensorBlock)));render();return;}
      if(b.dataset.tensorBatch){batch=Math.max(0,Math.min(1,batch+Number(b.dataset.tensorBatch)));render();return;}
      if(b.dataset.tensorDelta){delta=b.dataset.tensorDelta==='true';render();return;}

      if(b.hasAttribute('data-tensor-first')){openFirstError(stage.querySelector('[data-precision-first-error-tile]'));return;}
      if(b.hasAttribute('data-tensor-play')){if(playing){stop();paintProgress();}else{if(progress>=100)progress=0;play();}}
    });
    stage.addEventListener('input',e=>{if(e.target.hasAttribute('data-tensor-progress')){stop();inspection=false;stage.querySelector('[data-tensor-hover]').innerHTML='';stage.querySelector('[data-tensor-tooltip]').hidden=true;progress=Number(e.target.value);paintProgress();}});
    function openFirstError(tileElement){
      const coord=(tileElement.dataset.precisionFirstErrorCoord||'').split(',').map(Number);
      if(coord.length!==2||!coord.every(Number.isFinite)||!d)return;
      precisionFocus=tileElement.dataset.precisionSymbol?{title:tileElement.dataset.precisionSymbol,segment:Number(tileElement.dataset.precisionSegment)||0}:null;
      stop();inspection=false;tab='dump';render();
      if(typeof dumpView.reveal==='function')dumpView.reveal(coord);
    }
    const inspect=e=>{const t=e.target.closest('[data-tensor-tile]');if(!t)return;
      if(e.type==='click'&&tab==='transform'&&t.dataset.precisionFirstErrorTile==='true'){openFirstError(t);return;}
      highlight(Number(t.dataset.tensorTile),t.dataset.side,Number(t.dataset.operand));};
    const clearInspection=e=>{if(rendering||!d||tab!=='transform')return;if(e.relatedTarget?.closest?.('[data-tensor-tile]'))return;inspection=false;lastInspect=null;const tip=stage.querySelector('[data-tensor-tooltip]');if(tip)tip.hidden=true;stage.querySelectorAll('.is-corresponding').forEach(el=>el.classList.remove('is-corresponding'));const hover=stage.querySelector('[data-tensor-hover]');if(hover)hover.innerHTML='';paintProgress();};
    stage.addEventListener('pointerout',e=>{if(e.target.closest('[data-tensor-tile]'))clearInspection(e);});stage.addEventListener('focusout',clearInspection);
    stage.addEventListener('pointerover',inspect);stage.addEventListener('focusin',inspect);stage.addEventListener('click',inspect);
    stage.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const t=e.target.closest('[data-precision-first-error-tile="true"]');if(!t||tab!=='transform'||!d)return;e.preventDefault();openFirstError(t);});
    const onKey=e=>{if(e.key==='Escape'&&d&&!container.closest('[hidden]'))close();},onLens=()=>{if(d)render();};
    document.addEventListener('keydown',onKey);global.addEventListener('csa:tensor-lens',onLens);document.addEventListener('csa:precision-change',onLens);
    const drawerWidth=()=>stage.hidden?0:(stage.getBoundingClientRect().width||stage.clientWidth||0);
    // The widest matrix is eight columns. Other operands share its scale.
    const cellSize=()=>{
      const width=drawerWidth()||parseFloat(getComputedStyle(stage).width)||520;
      if(d.storyShape && ['pv','qk','scale'].includes(d.key)){
        // Fit both input operands, including partition gaps, on one row.
        const columns=d.key==='pv'?10:16;
        const available=d.key==='pv'?Math.min((width-136)/columns,(width-232)/8):(width-136)/columns;
        return Math.max(12,Math.min(44,Math.floor(available)));
      }
      // Reserve the row vector caption and gap before sizing the shared ruler.
      const vectorSpace=d.key==='exponential'?112+12:0;
      return Math.max(34,Math.min(44,Math.floor(Math.max(280,width-56-vectorSpace)/8)));
    };
    const replayInspection=()=>{if(!d||tab!=='transform')return;if(lastInspect)highlight(lastInspect.tile,lastInspect.side,lastInspect.operand);else paintProgress();};
    const observer=new ResizeObserver(()=>{if(d&&tab==='transform'){const next=cellSize();if(d.cellSize!==next){d.cellSize=next;render();}else replayInspection();}});observer.observe(stage);
    stage.addEventListener('transitionend',e=>{if(e.target!==stage||e.propertyName!=='transform')return;replayInspection();resize();});
    const api={open(node,item){
      stop();if(closeTimer){clearTimeout(closeTimer);closeTimer=0;}
      stage.hidden=false;void stage.offsetWidth;
      d=describe(node,item);
      d.storyShape=!!global.PtoStoryGraph && !!container.closest('.viz2-instance-graph,.csa-qp-instance')
        && global.PtoCsaStoryInvestigation?.getContext()?.investigation==='precision'
        && global.PtoStoryGraph.supportsTransform(d.key);
      d.cellSize=cellSize();d.pixelScale=1;
      tab=!(d.pipeline&&global.PtoStoryPipeline)&&(!getLens||lens()!=='static')&&global.PtoCsaStoryInvestigation?.getTensor?.(d)?'dump':'transform';source=false;inspection=false;lastInspect=null;precisionFocus=null;progress=0;block=0;tile=0;tileSide='output';
      stage.classList.toggle('has-kv-context',d.kvContext);stage.classList.add('is-open');
      container.classList.add('has-tensor-stage');container.classList.toggle('has-multiple-tensors',operands(d).inputs.length>1||operands(d).outputs.length>1);playing=!awaitingIndices()&&!d.kvMapping?.empty;render();resize();
    },close,refresh:render,
    isOpen:()=>!stage.hidden&&stage.classList.contains('is-open'),
    getDrawerWidth:drawerWidth,
    destroy(){if(closeTimer)clearTimeout(closeTimer);observer.disconnect();cancelAnimationFrame(raf);d=null;controllers.delete(api);document.removeEventListener('keydown',onKey);global.removeEventListener('csa:tensor-lens',onLens);document.removeEventListener('csa:precision-change',onLens);stage.remove();}};controllers.add(api);return api;
  }
  global.PtoCsaTensorStage={mount,describe,resolveKvMapping,registerKvIndices(item,payload){
    payload=payload&&typeof payload==='object'?payload:{};const data={};
    for(const key of ['compressedIndices','cmpSparseIndices','windowSwaIndices','windowIndices','indexSource'])if(Object.prototype.hasOwnProperty.call(payload,key))data[key]=Array.isArray(payload[key])?[...payload[key]]:payload[key];
    if(Object.prototype.hasOwnProperty.call(data,'cmpSparseIndices')&&!Object.prototype.hasOwnProperty.call(data,'compressedIndices'))data.compressedIndices=data.cmpSparseIndices;delete data.cmpSparseIndices;
    if(Object.prototype.hasOwnProperty.call(data,'windowIndices')&&!Object.prototype.hasOwnProperty.call(data,'windowSwaIndices'))data.windowSwaIndices=data.windowIndices;delete data.windowIndices;
    const query={...kvIndexImports.get(kvQueryKey(item)),indexSource:data.indexSource};
    if(Object.prototype.hasOwnProperty.call(data,'windowSwaIndices'))query.windowSwaIndices=data.windowSwaIndices;
    const full=Array.isArray(data.compressedIndices)&&data.compressedIndices.length>=512;
    if(full)query.compressedIndices=data.compressedIndices;
    kvIndexImports.set(kvQueryKey(item),query);
    if(full){for(let sb=0;sb<5;sb++)kvIndexImports.set(kvItemKey(item,sb),{...query});}
    else kvIndexImports.set(kvItemKey(item),data);
    controllers.forEach(c=>c.refresh());global.dispatchEvent(new CustomEvent('csa:kv-indices-change'));
  },registerDump(key,payload){dumps.set(key,global.PtoCsaTensorDump.normalize(payload));controllers.forEach(c=>c.refresh());}};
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
