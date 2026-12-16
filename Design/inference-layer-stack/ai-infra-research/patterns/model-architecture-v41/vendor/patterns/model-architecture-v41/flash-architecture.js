// Project the official Flash forward into the architecture page's native graph schema.
(() => {
  const sources = window.FlashArchitectureSources;
  const config = JSON.parse(sources['inference-config.json']);
  const edges = [];
  const roles = {
    expand:'expand', collapse:'mix', pre:'mix', q:'linear', kv:'linear',
    sparse:'attention', window:'topk', compress:'compress', index:'topk',
    output:'linear', router:'router', sum:'reduce',
    attn:'attention', moe:'router'
  };
  function node(id, label, kind, symbol, first, last, attrs = {}) {
    return {id, label, kind, attrs, presentation:{opCategory:roles[id.split('/').at(-1)]}, children: [], sourceRefs: [
      {path: 'model.py', symbol, line_start: first, line_end: last}
    ]};
  }
  function edge(a, b, name, role = 'activation', extra = {}) {
    edges.push({id: a.id + '>' + b.id, source: a.id, target: b.id, semanticEdgeType: role,
      tensor: {name, shape: a.attrs.shape || '', dtype: ''}, ...extra});
  }
  function child(parent, key, ...args) {
    const n = node(parent.id + '/' + key, ...args);
    parent.children.push(n);
    return n;
  }
  const root = node('flash', 'DeepSeek V4 Flash', 'module', 'Transformer', 769, 809);
  const top = (key, ...args) => child(root, key, ...args);
  const tokens = top('tokens','Input Tokens','input','Transformer.forward',802,803);
  const embed = top('embed','Token Embedding','op','Transformer.forward',803,803);
  const expand = top('expand','展开 4 路残差','op','Transformer.forward',804,805);
  const backbone = top('backbone','Transformer · 43 层','module','Transformer.forward',806,807);
  const kinds = [];
  let previous = expand;
  edge(tokens, embed, 'input_ids');
  edge(embed, expand, 'h');
  for (let i = 0; i < config.n_layers; i++) {
    const ratio = config.compress_ratios[i];
    const kind = ratio === 0 ? 'SWA' : ratio === 4 ? 'CSA' : 'HCA';
    kinds.push(kind);
    const layer = node('flash/layer/' + i, 'Decoder Layer · L' + i, 'module', 'Block.forward',688,700,{index:i, compress_ratio:ratio});
    backbone.children.push(layer);
    const shape = '[B,T,' + config.hc_mult + ',' + config.dim + ']';
    const stream = (key,label,line) => {
      const tensor = child(layer,key,label,'state','Block.forward',line,line,{shape});
      tensor.presentation = {glyph:'residual-tensor'};
      return tensor;
    };
    const input = stream('input','X · L' + i + ' Input',689);
    edge(previous,input,'residual');
    previous = input;
    for (const attention of [true, false]) {
      const sub = child(layer, attention ? 'attention' : 'ffn', 'L' + i + (attention ? ' · Attention Sublayer' : ' · FFN Sublayer'),'module','Block.forward',attention?689:695,attention?693:699);
      sub.presentation.sidePadding = 160;
      const op = (id,label,symbol,start,end) => child(sub,id,label,'op',symbol,start,end);
      const pre = op('pre','HC Pre · 4→1','Block.hc_pre',673,682);
      const norm = op('norm','RMSNorm','Block.forward',attention?691:697,attention?691:697);
      const core = child(sub,attention?'attn':'moe',attention?kind+' Attention':'DeepSeekMoE','module',attention?'Attention.forward':'MoE.forward',attention?484:629,attention?543:644);
      const leaf = (id,label,symbol,start,end) => child(core,id,label,'op',symbol,start,end);
      edge(previous,pre,'residual','activation',{streamCount:config.hc_mult}); edge(pre,norm,'x');
      let result;
      if (attention) {
        const q = leaf('q','Query Projection / RoPE','Attention.forward',495,499);
        const kv = leaf('kv','Window KV / RoPE','Attention.forward',502,506);
        const windowIdx = leaf('window','Window Indices · 128','Attention.forward',507,507);
        const kvInput = child(core,'kv-input','KV 输入','state','Attention.forward',518,533);
        kvInput.stateType = 'cache';
        kvInput.presentation = {glyph:'kv-cache'};
        const attn = leaf('sparse','Sparse Attention','Attention.forward',518,534);
        edge(norm,q,'x'); edge(norm,kv,'x'); edge(kv,kvInput,'window KV'); edge(kvInput,attn,'attention KV','state'); edge(q,attn,'q');
        edge(windowIdx,attn,'window indices','control');
        if (ratio) {
          const comp = leaf('compress','KV Compressor · ×'+ratio,'Compressor.forward',316,378);
          const idx = leaf('index',ratio===4?'Indexer · Top-K':'Compressed Block Indices','Attention.forward',508,515);
          edge(norm,comp,'x'); edge(comp,kvInput,'compressed KV','state'); edge(idx,attn,'compressed indices','control');
          if (ratio===4) { edge(norm,idx,'x'); edge(q,idx,'low-rank query'); }
          core.layout = {rows:[[q.id,kv.id],[windowIdx.id,idx.id,comp.id],[kvInput.id],[attn.id]]};
        } else core.layout = {rows:[[q.id,kv.id,windowIdx.id],[kvInput.id],[attn.id]]};
        result = leaf('output','Output Projection','Attention.forward',534,543);
        edge(attn,result,'attention output');
      } else {
        const router = leaf('router',i<config.n_hash_layers?'Hash Router':'Router · Top-6','Gate.forward',564,585);
        const routed = leaf('routed','6 / 256 Routed Experts','MoE.forward',632,642);
        const shared = leaf('shared','Shared Expert','MoE.forward',643,643);
        routed.presentation = {glyph:'expert-bank', count:config.n_routed_experts, topk:config.n_activated_experts};
        shared.presentation = {glyph:'shared-expert'};
        result = leaf('sum','Expert Sum','MoE.forward',643,644);
        edge(norm,router,'x'); if(i<config.n_hash_layers) edge(tokens,router,'input_ids','control');
        edge(norm,shared,'x'); edge(norm,routed,'x'); edge(router,routed,'weights / indices','control');
        edge(routed,result,'routed output'); edge(shared,result,'shared output');
        core.layout = {rows:[[router.id],[routed.id,shared.id],[result.id]]};
      }
      const post = op('post','HC Post · 1→4','Block.hc_post',683,686);
      post.presentation = {residualVariant:'add', caption:'HC Post'};
      edge(result,post,'sublayer output'); edge(pre,post,'post / comb','control');
      edge(previous,post,'residual','residual',{residualScope:sub.id, streamCount:config.hc_mult});
      const output = attention ? stream('middle','Y · Residual',695) : stream('output','Z · L' + i + ' Output',700);
      edge(post,output,'residual','activation',{streamCount:config.hc_mult});
      previous = output;
    }
  }
  for (const [key,label,first,last] of [
    ['collapse','HC Head · 4→1',728,736], ['norm','Final RMSNorm',721,722],
    ['head','LM Head',714,716], ['logits','Logits',722,726]
  ]) {
    const n = top(key,label,key==='logits'?'output':'op','ParallelHead',first,last);
    edge(previous,n,'hidden / logits'); previous = n;
  }
  window.PtoV4FlashData = {sources, graph:{roots:[root], edges,
    sources:Object.keys(sources).map(path=>({path})), metadata:{
      config, layerIds:backbone.children.map(n=>n.id), defaultLayer:2, layerKinds:kinds
    }}};
})();
