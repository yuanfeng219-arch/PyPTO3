/* Product-specific titles, navigation and root layout; graph facts remain in each asset. */
(function (global) {
  'use strict';
  const v41 = {
    id: 'v41',
    title: 'DeepSeek V4.1',
    version: 'Flash · 1017',
    backbone: 'v41/backbone',
    layerPrefix: 'v41/layer/',
    layerId: index => 'v41/layer/' + index,
    alwaysOpen: ['v41/vision', 'v41/backbone', 'view/encoder', 'view/decoder'],
    nodeLabel(n) {
      const match = n.id.match(/^v41\/layer\/(\d+)(\/attn)?$/);
      if (!match) return;
      if (!match[2]) return (Number(match[1]) < 20 ? 'Causal Encoder' : 'Decoder') + ' Layer · L' + match[1];
      const a = n.attrs;
      return 'Attention · ' + (a.compress_ratio ? 'CSA2 · r' + a.compress_ratio + ' · ' + (a.kv_source ? 'Full' : a.index_source ? 'Reindex' : 'Reuse') : 'SWA');
    },
    backboneLabel: index => index < 20 ? 'Causal Encoder' : 'Decoder',
    layerOption(index) {
      return 'L' + index + ([1,14].includes(index) ? ' · Engram' : '') + ([2,8,14,20].includes(index) ? ' · KV 源' : [24,28,32,36].includes(index) ? ' · 索引源' : '');
    },
    scopes: [
      {id:'vision', label:'视觉编码器', node:()=>'v41/vision'},
      {id:'engram', label:'Engram', node:i=>'v41/layer/'+i+'/engram', layer:i=>[1,14].includes(i)?i:14},
      {id:'dspark', label:'DSpark', node:()=>'v41/dspark'},
    ],
    summary(data, layer) {
      const ratio = data.metadata.config.compress_ratios[layer];
      return 'L' + layer + ' · ' + (ratio ? '压缩比 ' + ratio : '窗口注意力') + ' · 40 主干层 / 32 层 ViT / 3 阶段 DSpark';
    },
    analysisHref: '../../../../../reports/llm-compute/deepseek-v41-architecture/index.html',
    residualLabel: 'Mix B · 4→4',
    placeRoots({boxes,place,backbone,H,W,GAP}) {
      const vision=boxes.get('v41/vision');
      const axis=vision.width+240+backbone.flowX,visionAxis=vision.flowX+80;
      place('v41/images',visionAxis,80);place('v41/vision',visionAxis,80+H+GAP);
      place('v41/tokens',axis,80);place('v41/embed',axis,80+H+GAP);
      place('v41/embed_weight',axis+W/2+GAP+boxes.get('v41/embed_weight').width/2,80+H+GAP);
      place('v41/hash',axis+W/2+GAP+boxes.get('v41/hash').width/2,80);
      place('v41/merge',axis,80+2*(H+GAP));place('v41/expand',axis,80+3*(H+GAP));
      place('v41/identity',axis+W/2+GAP+boxes.get('v41/identity').width/2,80+3*(H+GAP));
      let y=80+4*(H+GAP);place('v41/backbone',axis,y);y+=backbone.height+GAP;
      for(const id of ['v41/collapse','v41/norm','v41/head','v41/logits','v41/sample','v41/output']){place(id,axis,y);if(id==='v41/head')place('v41/head_weight',axis+W/2+GAP+boxes.get('v41/head_weight').width/2,y);y+=boxes.get(id).height+GAP;}
      const side=axis+backbone.width-backbone.flowX+160+boxes.get('v41/dspark').flowX;
      place('v41/main_hidden',side,80+4*(H+GAP));place('v41/dspark',side,80+5*(H+GAP));
      return {references:['v41/vision','v41/images'],visionAxis,visionHeight:vision.height};
    },
  };
  const pangu = {
    id: 'pangu',
    title: 'OpenPanGu V2',
    version: '92B · 配置样本',
    backbone: 'pangu/backbone',
    layerPrefix: 'pangu/layer/',
    layerId: index => 'pangu/layer/' + index,
    alwaysOpen: ['pangu/backbone'],
    foldLayerRanges: true,
    fitOnOpen: 'overview',
    nodeLabel: n => n.displayLabel,
    layerOption: (index, data) => 'L' + index + ' · ' + data.metadata.layerKinds[index].join(' / '),
    scopes: [
      {id:'attention', label:'当前层 · Attention', fitHeight:true, node:i=>'pangu/layer/'+i+'/attention'},
      {id:'ffn', label:'当前层 · FFN', fitHeight:true, node:i=>'pangu/layer/'+i+'/ffn'},
      {id:'mtp', label:'MTP 预测分支', node:()=>'pangu/mtp'},
    ],
    summary(data, layer) {
      return this.layerOption(layer, data) + ' · ' + data.metadata.layerIds.length + ' 主干层 / ' + data.metadata.config.num_nextn_predict_layers + ' 个 MTP 预测层';
    },
    legend: [
      '输入 → Embedding → 主干 → LM Head → Logits。选择主干层查看 Attention 和 FFN。',
      'L0–L1 使用 Dense FFN，L2 起使用 MoE。DSA／SWA 及 Block Post Norm 按配置选层。',
      'mHC 旁路连接残差与 HC Post。点击节点核对源码，融合与调度条件见 Inspector。',
      'MTP 为单独的推测解码分支。此图依据仓库中的 92B 测试配置与实现源码。',
    ],
    validationHref: '../../../../model-architecture-pangu/model_architecture_validation.md',
    residualLabel: 'mHC 残差流',
    placeRoots({boxes,place,backbone,GAP}) {
      const axis = backbone.flowX + 80;
      let top = 60;
      for (const key of ['tokens','embed','expand','backbone','collapse','norm','head','logits']) {
        const id = 'pangu/' + key;
        place(id, axis, top);
        if (key === 'embed' || key === 'head') {
          const parameter = id + '_weight';
          place(parameter, axis + boxes.get(id).width / 2 + GAP + boxes.get(parameter).width / 2, top);
        }
        if (key === 'backbone') {
          const branch = boxes.get('pangu/mtp');
          place('pangu/mtp', axis + backbone.width - backbone.flowX + GAP * 2 + branch.flowX, top + 64);
        }
        top += boxes.get(id).height + GAP * .7;
      }
    },
  };
  const qwen = {
    id: 'qwen',
    title: 'Qwen3-14B',
    version: 'Dense · GQA',
    backbone: 'qwen/backbone',
    layerPrefix: 'qwen/layer/',
    layerId: index => 'qwen/layer/' + index,
    alwaysOpen: ['qwen/backbone'],
    foldLayerRanges: true,
    fitOnOpen: 'overview',
    fitLayerHeight: true,
    nodeLabel: n => n.kind === 'module' && n.attrs.layer_index !== undefined
      ? 'Decoder Layer · L' + n.attrs.layer_index : n.displayLabel,
    layerOption: index => 'L' + index,
    scopes: [
      {id:'attention', label:'当前层 · Attention', node:i=>'qwen/layer/'+i+'/attn'},
      {id:'ffn', label:'当前层 · SwiGLU', fitHeight:true, node:i=>'qwen/layer/'+i+'/mlp'},
    ],
    summary(data, layer) {
      const {num_attention_heads:q, num_key_value_heads:kv, head_dim:d, num_hidden_layers:count} = data.metadata.config;
      return 'L' + layer + ' · ' + count + ' 层 · GQA ' + q + 'Q / ' + kv + 'KV · D ' + d + ' · Dense SwiGLU';
    },
    legend: [
      'Token IDs → Embedding → 40 层 Decoder → Final RMSNorm → LM Head → Logits。',
      '选择主干层后可展开 GQA 和 SwiGLU。两条残差旁路分别跨越 Attention 和 FFN。',
      'Attention 内部按 eager 路径展开。KV Cache 按层更新，实际注意力后端取决于运行配置。',
      '点选节点核对源码和张量。B 为批次，T 为当前序列长度，S 为参与注意力的 KV 序列长度。',
    ],
    residualLegend: '加重连线表示残差旁路。圆形 + 表示逐元素相加。悬停查看关联节点与连线。',
    validationHref: '../../../../model-architecture-qwen3-14b/model_architecture_validation.md',
    residualLabel: 'Residual',
    placeRoots({boxes,place,backbone,GAP}) {
      const axis = backbone.flowX + 80;
      let top = 60;
      for (const key of ['tokens','embed','backbone','norm','head','logits']) {
        const id = 'qwen/' + key;
        const box = boxes.get(id);
        place(id, axis, top);
        const weight = boxes.get(id + '_weight');
        if (weight) place(id + '_weight', axis + box.width / 2 + GAP + weight.width / 2, top);
        top += box.height + GAP * .7;
      }
    },
  };
  const gemma2 = {
    id: 'gemma2',
    title: 'Gemma 2 2B',
    version: 'PyTorch · 2b-v2',
    backbone: 'gemma2/backbone',
    layerPrefix: 'gemma2/layer/',
    layerId: index => 'gemma2/layer/' + index,
    alwaysOpen: ['gemma2/backbone'],
    foldLayerRanges: true,
    fitOnOpen: 'overview',
    fitLayerHeight: true,
    nodeLabel: n => n.displayLabel,
    layerOption: (index, data) => 'L' + index + ' · ' + data.metadata.layerKinds[index],
    scopes: [
      {id:'attention', label:'当前层 · GQA', node:i=>'gemma2/layer/'+i+'/attn'},
      {id:'ffn', label:'当前层 · GeGLU', fitHeight:true, node:i=>'gemma2/layer/'+i+'/mlp'},
      {id:'shared-weight', label:'共享 Embedding 权重', node:()=>'gemma2/embed_weight'},
    ],
    summary(data, layer) {
      const config = data.metadata.config;
      return this.layerOption(layer, data) + ' · ' + config.num_hidden_layers
        + ' 层 · GQA ' + config.num_attention_heads + 'Q / ' + config.num_key_value_heads + 'KV';
    },
    legend: [
      '偶数层使用局部因果注意力（窗口 4096），奇数层使用全局因果注意力。可分别选择 L0、L1 查看 Mask 来源。',
      'Attention soft-cap 50 在加 Mask 之前，词表 logits soft-cap 30 在采样之前。',
      'Embedding lookup 与词表投影共用 embedder.weight。沿参数虚线可核对两个消费者。',
      'B 为批次，T 为本轮输入长度，S 为缓存序列长度。点选节点查看源码与张量。',
    ],
    residualLegend: '加重连线表示残差旁路。圆形 + 表示逐元素相加。悬停查看关联节点与连线。',
    validationHref: '../../../../model-architecture-gemma2-2b/model_architecture_validation.md',
    residualLabel: 'Residual',
    placeRoots({boxes,place,backbone,GAP}) {
      const axis = backbone.flowX + 80;
      let top = 60;
      for (const key of ['tokens','embed','scale','backbone','norm','positions','head','final_cap','sample','logits']) {
        const id = 'gemma2/' + key;
        const box = boxes.get(id);
        place(id, axis, top);
        if (key === 'embed') {
          const weight = boxes.get('gemma2/embed_weight');
          place('gemma2/embed_weight', axis + backbone.width - backbone.flowX + GAP + weight.width / 2, top);
        }
        if (key === 'logits') {
          const output = boxes.get('gemma2/output');
          place('gemma2/output', axis + box.width / 2 + GAP + output.width / 2, top);
        }
        top += box.height + GAP * .7;
      }
    },
  };
  const qnext = {
    id: 'qnext',
    title: 'Qwen3-Next 80B A3B',
    version: 'Instruct · Decode',
    backbone: 'qnext/backbone',
    layerPrefix: 'qnext/layer/',
    layerId: index => 'qnext/layer/' + index,
    alwaysOpen: ['qnext/backbone'],
    foldLayerRanges: true,
    fitOnOpen: 'overview',
    fitLayerHeight: true,
    nodeLabel: n => n.displayLabel,
    layerOption: (index, data) => 'L' + index + (data.metadata.layerKinds[index] === 'linear_attention'
      ? ' · Gated DeltaNet' : ' · Full Attention'),
    scopes: [
      {id:'decode-pair', label:'L2 · 两步状态交接', layers:[2], fitHeight:true, node:()=> 'qnext/layer/2/attn',
        open:['qnext/layer/2/attn/t','qnext/layer/2/attn/t1']},
      {id:'decode-t', label:'L2 · Decode token t', layers:[2], tokenStep:0, fitHeight:true, node:()=> 'qnext/layer/2/attn/t',
        open:['qnext/layer/2/attn/t','qnext/layer/2/attn/t1']},
      {id:'decode-t1', label:'L2 · Decode token t+1', layers:[2], tokenStep:1, fitHeight:true, node:()=> 'qnext/layer/2/attn/t1',
        open:['qnext/layer/2/attn/t','qnext/layer/2/attn/t1']},
      {id:'kv', label:'L3 · Full Attention / KV', layer:()=>3, fitHeight:true, node:i=> 'qnext/layer/'+i+'/attn'},
    ],
    summary(data, layer) {
      return this.layerOption(layer, data) + ' · ' + data.metadata.layerIds.length + ' 层 · 3 Linear / 1 Full';
    },
    legend: [
      '选 L2 后，在「更多」定位两步状态交接、Decode token t 或 t+1。选择已更新状态，再切到 t+1，画布会定位该状态的读取端。',
      '两条加重虚线分别连接 Conv Window 与 Recurrent Matrix 的同一状态槽。L3 Full Attention 走独立的 K/V Cache。',
      '适用条件为缓存已初始化的普通单 token Decode，卷积缓存不记录回滚历史。B 为批次，S 为 Full Attention 缓存长度。',
    ],
    residualLegend: '加重连线表示残差旁路。圆形 + 表示逐元素相加。悬停查看关联节点与连线。',
    validationHref: '../../../../model-architecture-qwen3-next/model_architecture_validation.md',
    residualLabel: 'Residual',
    placeRoots({boxes,place,backbone,GAP}) {
      const axis = backbone.flowX + 80;
      let top = 60;
      for (const name of ['tokens','embed','backbone','norm','head','logits']) {
        const id = 'qnext/' + name;
        place(id, axis, top);
        top += boxes.get(id).height + GAP * .7;
      }
    },
  };
  const v4flash = {
    id: 'v4flash', title: 'DeepSeek V4 Flash', version: '43 层 · mHC ×4',
    layerPrefix: 'flash/layer/', layerId: i => 'flash/layer/' + i,
    backbone: 'flash/backbone', alwaysOpen: ['flash/backbone'], foldLayerRanges: true,
    nodeLabel(n, state) {
      if (n.id.endsWith('/kv-input')) return state.phase === 'decode' ? '读取本层 KV Cache' : '当前块 KV';
      return n.displayLabel;
    },
    scopes: [],
    layerOption: (i, data) => 'L' + i + ' · ' + data.metadata.layerKinds[i],
    summary(data, i) { return this.layerOption(i, data) + ' · 43 层 · hidden 4096'; },
    legend: ['L0–1 使用 SWA。后续偶数层使用 CSA，奇数层使用 HCA。', '每层包含 mHC–Attention 与 mHC–MoE，路由激活 6 位专家，另有 1 位共享专家。'],
    validationHref: 'https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/tree/main/inference',
    residualLabel: 'Mix B · 4→4',
    placeRoots({boxes, place, backbone, GAP}) {
      let y = 60;
      for (const id of ['tokens','embed','expand','backbone','collapse','norm','head','logits']) {
        place('flash/' + id, backbone.flowX + 80, y);
        y += boxes.get('flash/' + id).height + GAP;
      }
    },
  };
  global.PtoArchitectureModels = {v4flash, v41, pangu, qwen, gemma2, qnext};
})(window);
