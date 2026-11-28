(() => {
  const byId = id => document.getElementById(id);
  const run = window.CSA_OBJECT_RUN;
  if (!run) {
    byId('load-error').hidden = false;
    return;
  }

  const cases = {
    qk: { title: 'QK PV', callable: 'qk_pv', workers: ['qk_pv_aic_spmd', 'qk_pv_aiv_spmd'], objects: {
      raw: { label: 'qk_pv', type: '计算过程', context: 'QK 矩阵乘 · 局部 Softmax · PV 矩阵乘', events: ['qkFrontend', 'qkTensor', 'qkTile', 'qkL0', 'qkSplit'], initial: 'qkFrontend' },
      kernel: { label: 'qk_pv', type: '计算单元', context: '混合 InCore → AIC / AIV', events: ['qkSplit'], initial: 'qkSplit' },
      pipe: { label: 'C2V 槽位', type: '缓冲区', context: 'qk_pv_c2v_slot_buffer · 2 × 16 KiB', events: ['qkSlots'], initial: 'qkSlots' },
      handoff: { label: 'push / pop', type: '跨核依赖', context: 'AIC 生产 → AIV 消费 → 释放槽位', events: ['qkSplit', 'qkSlots'], initial: 'qkSplit' },
    } },
    merge: { title: 'CSA Merge', callable: run.kernel, workers: [run.wrapper], objects: {
      tile: { label: 'oi Tile', type: '数据块', context: '局部注意力输出 · 16 × 512 · FP32 · Vec', events: ['tile', 'expand', 'bind', 'reuse'], initial: 'reuse' },
      kernel: { label: '发布 Kernel', type: '计算单元', context: run.kernel, events: ['outline', 'submit'], initial: 'outline' },
      buffer: { label: 'Vec 缓冲区', type: '缓冲区', context: 'mem_vec_15 / mem_vec_18 · 32 KiB / 槽', events: ['bind', 'reuse', 'address'], initial: 'bind' },
      deps: { label: '发布依赖', type: '依赖关系', context: 'qk_pv、rope_cs 及发布 Kernel 内的通信顺序', events: ['deps', 'fence'], initial: 'deps' },
    } },
  };

  const node = (title, detail, tone = '', anchor, kind = '') => ({ title, detail, tone, anchor, kind });
  const inputs = (...items) => ({ inputs: items });
  const tensorInputs = () => inputs(node('Q', '[32, 512] BF16', 'value', 'qk_q_tile_inline2338__ssa_v0:', 'Tensor'), node('K', '[128, 512] BF16 · 转置参与计算', 'value', 'qk_kv_inline2415__rv_v15:', 'Tensor'));
  const tileInputs = () => inputs(node('Q', '[32, 512] BF16 · Mat', 'value', 'qk_q_tile_inline2338__tile:', 'Tile'), node('Kᵀ', '[512, 128] BF16 · Mat', 'value', 'pl.tile.transpose_view', 'Tile'));
  const blockInputs = () => inputs(node('Q 分块', '[32, 128] BF16 · Left', 'value', 'pl.Mem.Left', 'Tile'), node('Kᵀ 分块', '[128, 128] BF16 · Right', 'value', 'pl.Mem.Right', 'Tile'), node('qk_raw 累加器', '[32, 128] FP32 · Acc', 'value', 'pl.tile.matmul_acc', 'Tile'));
  const group = (title, tone, ...nodes) => ({ title, tone, nodes });
  const softmaxNodes = (prefix, kind, tone = '') => [
    node(`${prefix}.row_max`, 'qk_scores → qk_mi', tone, `pl.${prefix}.row_max`),
    inputs(node('qk_scores', '[32, 128] FP32 · 引用', 'value', `pl.${prefix}.col_expand_add`, kind), node('qk_mi', '[32, 1] FP32', 'value', `pl.${prefix}.row_max`, kind)),
    node(`${prefix}.row_expand_sub`, 'qk_scores − qk_mi', tone, `pl.${prefix}.row_expand_sub`),
    node('row_expand_sub result', '[32, 128] FP32', 'value', `pl.${prefix}.row_expand_sub`, kind),
    node(`${prefix}.exp`, 'FP32', tone, `pl.${prefix}.exp`),
    node('qk_exp', '[32, 128] FP32', 'value', `pl.${prefix}.exp`, kind),
    node(`${prefix}.row_sum`, 'qk_exp → qk_li', tone, `pl.${prefix}.row_sum`),
    node('qk_li', '[32, 1] FP32', 'value', `pl.${prefix}.row_sum`, kind),
    node(`${prefix}.cast`, 'FP32 → BF16', tone, `pl.${prefix}.cast`),
    node('qk_exp_bf16', '[32, 128] BF16', 'value', `pl.${prefix}.cast`, kind),
  ];
  const scoresNodes = (prefix, kind, tone = '') => [
    inputs(node('qk_scaled', '[32, 128] FP32', 'value', `pl.${prefix}.muls`, kind), node('qk_bias_row', '[1, 128] FP32', 'value', `pl.${prefix}.col_expand_add`, kind)),
    node(`${prefix}.col_expand_add`, 'qk_scaled + bias', tone, `pl.${prefix}.col_expand_add`),
    node('qk_scores', '[32, 128] FP32', 'value', `pl.${prefix}.col_expand_add`, kind),
  ];
  const pvInputs = (prefix, kind) => inputs(
    node('qk_exp_bf16', '[32, 128] BF16 · 引用', 'value', `pl.${prefix}.cast`, kind),
    node('qk_kv', '[128, 512] BF16', 'value', 'qk_kv', kind));
  const pvBlockInputs = () => inputs(
    node('PV 左分块', '[32, 32] BF16 · Left', 'value', 'qk_oi_inline2335__tile_l0_a:', 'Tile'),
    node('PV 右分块', '[32, 512] BF16 · Right', 'value', 'qk_oi_inline2335__tile_l0_b:', 'Tile'),
    node('PV 累加器', '[32, 512] FP32 · Acc', 'value', 'qk_oi_inline2335__tile_l0_c_acc:', 'Tile'));
  const downstream = (kind) => {
    const tile = kind !== 'tensor';
    const prefix = tile ? 'tile' : 'tensor';
    const suffix = tile ? 'tile' : 'ssa_v0';
    return [group('局部 Softmax', 'mixed', ...softmaxNodes(prefix, tile ? 'Tile' : 'Tensor')),
    group('PV 加权', 'mixed',
      kind === 'block' ? pvBlockInputs() : pvInputs(prefix, tile ? 'Tile' : 'Tensor'),
      node(kind === 'block' ? 'tile.matmul_acc' : `${prefix}.matmul`, '概率 × KV', '', kind === 'block' ? 'qk_oi_inline2335__tile_l0_c_acc:' : `qk_oi_inline2335__${suffix}:`),
      node('qk_oi', '32 × 512 FP32', 'value', `qk_oi_inline2335__${suffix}:`, tile ? 'Tile' : 'Tensor'))];
  };
  const graphs = {
    qkFrontend: [null, [
      group('QK 打分', 'mixed',
        inputs(node('Q', '[32, 512] BF16', 'value', 'qk_q_tile:', 'Tensor'), node('K', '[128, 512] BF16 · 参与转置计算', 'value', 'qk_kv:', 'Tensor')),
        node('tensor.matmul', 'Q × Kᵀ', '', 'qk_raw:'),
        node('qk_raw', '[32, 128] FP32', 'value', 'qk_raw:', 'Tensor'),
        node('tensor.muls', 'qk_raw × scale', '', 'qk_scaled:'),
        ...scoresNodes('tensor', 'Tensor')),
      group('局部 Softmax', 'mixed', ...softmaxNodes('tensor', 'Tensor')),
      group('PV 加权', 'mixed',
        pvInputs('tensor', 'Tensor'),
        node('tensor.matmul', '概率 × KV', '', 'qk_oi:'),
        node('qk_oi', '[32, 512] FP32', 'value', 'qk_oi:', 'Tensor'),
        node('tensor.assemble', '写回 oi', '', 'sparse_blk_oi:')),
    ]],
    qkTensor: [
      [group('qk_pv · InCore', 'mixed', node('tensor.matmul', 'Q × Kᵀ'), node('qk_raw', '32 × 128 FP32', 'value', 'pl.tensor.matmul', 'Tensor'))],
      [group('QK 打分', 'mixed', tensorInputs(), node('tensor.matmul', 'Q × Kᵀ', '', 'pl.tensor.matmul'), node('qk_raw', '32 × 128 FP32', 'value', 'pl.tensor.matmul', 'Tensor'), node('tensor.muls', '缩放分数', '', 'pl.tensor.muls'), ...scoresNodes('tensor', 'Tensor')), ...downstream('tensor')],
    ],
    qkTile: [
      [group('qk_pv · InCore', 'mixed', node('tensor.matmul', 'Q × Kᵀ'), node('qk_raw', '32 × 128 FP32 · Tensor', 'value', 'pl.tensor.matmul'), node('tensor.muls', '缩放分数'))],
      [group('QK 打分', 'mixed', tileInputs(), node('tile.matmul', 'Q × Kᵀ', '', 'pl.tile.matmul'), node('qk_raw', '32 × 128 FP32 · Acc', 'value', 'pl.tile.matmul', 'Tile'), node('tile.muls', '缩放分数', '', 'pl.tile.muls'), ...scoresNodes('tile', 'Tile')), ...downstream('tile')],
    ],
    qkL0: [
      [group('qk_pv · InCore', 'mixed', node('tile.matmul', '单条矩阵乘'), node('qk_raw', '32 × 128 FP32 · Acc', 'value'))],
      [group('QK 打分', 'mixed', tileInputs(), node('tile.extract', 'K 维按 128 切分', 'aic', 'pl.tile.extract'), blockInputs(), node('tile.matmul_acc', '分块累加', 'aic', 'pl.tile.matmul_acc'), node('qk_raw', '32 × 128 FP32 · Acc', 'value', 'pl.yield_', 'Tile'), node('tile.muls', '缩放分数', '', 'pl.tile.muls'), ...scoresNodes('tile', 'Tile')), ...downstream('block')],
    ],
    qkSplit: [
      [group('qk_pv · 混合 InCore', 'mixed',
        node('matmul_acc', 'Cube 累加', 'aic', 'pl.tile.matmul_acc'),
        node('qk_raw', '32 × 128 FP32 · Acc', 'value', 'pl.yield_', 'Tile'),
        node('tile.move', 'Acc → Vec', '', 'pl.tile.move'),
        node('tile.muls', '向量缩放', 'aiv', 'pl.tile.muls'))],
      [group('qk_pv_aic · Cube', 'aic',
        tileInputs(),
        node('tile.extract', 'K 维按 128 切分', 'aic', 'pl.tile.extract'),
        blockInputs(),
        node('matmul_acc', 'Cube 累加', 'aic', 'pl.tile.matmul_acc'),
        node('qk_raw', '32 × 128 FP32 · Acc', 'value', 'pl.yield_', 'Tile'),
        node('tpush_to_aiv', '发送 · split=0', 'aic', 'tpush_to_aiv')),
      group('C2V pipe', 'pipe', node('qk_raw', '32 × 128 FP32 · 16 KiB', 'value', 'tpush_to_aiv', 'Tile'), node('C2V 槽位', '2 × 16 KiB', 'value', 'slot_size=16384')),
      group('qk_pv_aiv · Vector', 'aiv',
        node('tpop_from_aic', '接收 · Vec', 'aiv', 'tpop_from_aic'),
        node('qk_raw', '32 × 128 FP32 · Vec', 'value', 'tpop_from_aic', 'Tile'),
        node('tile.muls', '缩放', 'aiv', 'pl.tile.muls'),
        node('tfree_to_aic', '释放 C2V 槽位', 'aiv', 'tfree_to_aic'),
        ...scoresNodes('tile', 'Tile', 'aiv'),
        ...softmaxNodes('tile', 'Tile', 'aiv'),
        node('tpush_to_aic', '概率交回 AIC', 'aiv', 'pl.tile.tpush_to_aic')),
      group('qk_pv_aic · Cube', 'aic',
        node('tpop_from_aiv', '接收概率', 'aic', 'pl.tile.tpop_from_aiv'),
        pvBlockInputs(),
        node('tile.matmul_acc', '概率 × KV', 'aic', 'qk_oi_inline2335__tile_l0_c_acc:'),
        node('oi', '32 × 512 FP32 · Acc', 'value', 'qk_oi_inline2335__tile:', 'Tile'))],
    ],
    qkSlots: [
      [group('qk_pv · 混合 InCore', 'mixed', node('qk_raw · Acc', '32 × 128 FP32', 'value'), node('tile.move', 'Acc → Vec', '', 'pl.tile.move'))],
      [group('qk_pv_aic', 'aic', node('import', '导入对端缓冲', 'aic', "peer_func='qk_pv_aiv'")),
        group('C2V pipe', 'pipe', node('slot 0', '16 KiB', 'value', 'slot_num=2'), node('slot 1', '16 KiB', 'value', 'slot_num=2')),
        group('qk_pv_aiv', 'aiv', node('reserve_buffer', '合计 32 KiB', 'aiv', 'size=32768'))],
    ],
  };

  const mergeGraphs = {
    tile: [['tensor.slice'], ['tile.load · Vec']],
    expand: [['oi 加载'], ['阶段 0:0 · oi 加载', '阶段 0:1 · oi 加载']],
    bind: [['阶段 0:0', '阶段 0:1'], ['mem_vec_15 · 32 KiB', 'mem_vec_18 · 32 KiB']],
    address: [['mem_vec_15 / 18'], ['mem_vec_15 · 0 B', 'mem_vec_18 · 32832 B']],
    outline: [['SPMD 内联区域'], ['csa_merge_pack_publish']],
    submit: [['区域内 Kernel 调用'], ['SPMD wrapper', 'spmd_submit · 48 blocks']],
    deps: [['qk_pv + rope_cs', '发布任务'], ['qk_pv + rope_cs', '发布任务']],
    fence: [['两处 Put', '循环外 Notify'], ['两处 Put + Fence', '循环外 Notify']],
  };

  const root = `../../${run.sourceRoot}/`;
  const passLabel = number => number === 0 ? '前端' : `P${String(number).padStart(2, '0')}`;
  const fileName = path => path.split('/').at(-1);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
  const vectorColor = (lane) => lane.startsWith('AIC') ? 'aic' : 'aiv';
  const us = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const time = value => `${us.format(value)} µs`;
  const trace = byId('trace');
  const evidence = byId('evidence');
  let caseId = 'qk';
  let objectId = 'raw';
  let eventId;
  let activeRank = 0;
  let activeCore;
  let activeView = 'compile';
  let irTrigger;
  let irAnchor;
  let evidenceLayer = 'compare';
  let showIntermediates = true;

  const layerLabels = {
    final: 'P51 · 最终 IR',
    pto: 'PTO · 后端输入',
    cce: 'CCE C++ · 生成代码',
  };

  function highlight(code) {
    return escape(code).replace(/\b(?:qk_raw\w*|tpush_to_aiv|tpop_from_aic|tfree_to_aic|TPUSH|TPOP|slot_size|slot_num|mem_vec_(?:15|18|28|29)|pl\.system\.fence|pl\.tile\.load|pl\.tensor\.slice|pipeline_membership|pl\.spmd_submit)\b/g, '<mark>$&</mark>');
  }

  function snapshot(snapshot, side, anchor) {
    const { pass, source, lines } = snapshot;
    const indent = Math.min(...lines.map(({ code }) => code.length - code.trimStart().length));
    const code = lines.map(({ number, code }, index) => {
      const elision = index > 0 && number > lines[index - 1].number + 1
        ? '<div class="ellipsis" title="省略无关行">…</div>' : '';
      const text = highlight(code.slice(indent));
      const focused = anchor && code.includes(anchor) ? ' ir-match' : '';
      return `${elision}<div class="code-line${focused}"><span class="line-number">${number}</span><code>${text}</code></div>`;
    }).join('');
    return `<article class="snapshot">
      <header><strong>${side} · ${passLabel(pass)}</strong><a href="${escape(root + source)}" target="_blank" rel="noopener">${escape(fileName(source))}</a></header>
      <div class="code-scroll" tabindex="0" role="region" aria-label="${side} IR 摘录"><div class="code-table">${code}</div></div>
    </article>`;
  }

  function loweringSnapshot({ source, lines }) {
    const sites = lines.map(({ number, code }) => `<li class="snapshot call-site">
      <div class="code-scroll" tabindex="0" role="region" aria-label="第 ${number} 行代码">
        <div class="code-table"><div class="code-line"><span class="line-number">${number}</span><code>${highlight(code)}</code></div></div>
      </div></li>`).join('');
    return `<section class="lowering-snapshot">
      <header><a href="${escape(root + source)}" target="_blank" rel="noopener">${escape(fileName(source))}</a><span>${lines.length} 处调用</span></header>
      <ol class="call-sites" aria-label="调用点，按源文件行号排序">${sites}</ol>
      ${evidenceLayer === 'cce' ? '<p class="layer-note">对应生成的模板调用。机器指令地址需另外通过反汇编验证。</p>' : ''}
    </section>`;
  }

  function renderEvidence() {
    const event = run.events[eventId];
    const lowering = event.lowering?.[irAnchor];
    const layer = lowering?.[evidenceLayer];
    const stages = byId('lowering-stages');
    stages.hidden = !lowering;
    for (const button of stages.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', button.dataset.layer === evidenceLayer);
    }
    byId('evidence-pass').textContent = layer ? layerLabels[evidenceLayer] : event.before ?
      `${passLabel(event.after.pass)} · ${fileName(event.after.source).replace(/^\d+_after_|\.py$/g, '')}`
      : '前端 IR';
    byId('evidence-title').textContent = layer ? '交接调用点' : event.before ? '前后 IR' : '前端 IR';
    byId('ir-focus').textContent = irAnchor || '所选事件的 IR 摘录';
    byId('snapshots').classList.toggle('show-lowering', Boolean(layer));
    byId('snapshots').innerHTML = layer ? loweringSnapshot(layer) : event.before ?
      snapshot(event.before, '变换前', irAnchor) + snapshot(event.after, '变换后', irAnchor) : snapshot(event.after, '前端', irAnchor);
  }

  function openEvidence(trigger, anchor) {
    evidenceLayer = 'compare';
    irAnchor = anchor;
    irTrigger = trigger;
    evidence.hidden = false;
    byId('open-ir').setAttribute('aria-expanded', 'true');
    renderEvidence();
    const match = evidence.querySelector('.ir-match');
    if (match) match.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    byId('close-ir').focus({ preventScroll: true });
  }

  function closeEvidence(restoreFocus = false) {
    evidence.hidden = true;
    byId('open-ir').setAttribute('aria-expanded', 'false');
    irAnchor = undefined;
    if (restoreFocus) (irTrigger?.isConnected ? irTrigger : byId('open-ir')).focus();
  }

  function graphNode(item) {
    const { title, detail, tone, anchor, kind } = item;
    const isTensor = kind === 'Tensor' || kind === 'Tile';
    const dataRole = isTensor ? (/^(Q|K|Kᵀ|qk_bias_row|qk_kv)$/.test(title) ? 'input' : /^(qk_oi|oi)$/.test(title) ? 'output' : 'intermediate') : '';
    const dataRoleLabel = { input: '输入', intermediate: '中间结果', output: 'PV 输出' }[dataRole];
    const isOperation = caseId === 'qk' && tone !== 'value';
    const icon = /matmul/.test(title) ? '▦' : /extract|move/.test(title) ? '▤' : /muls/.test(title) ? '×' : /push|pop|free/.test(title) ? '↔' : '◆';
    const text = `<span class="node-copy"><span class="node-label">${escape(title)}</span>${detail ? `<small>${escape(detail)}</small>` : ''}</span>`;
    const body = isOperation ? `<span class="op-icon" aria-hidden="true">${icon}</span>${text}`
      : `${kind ? `<span class="data-kind">${escape(kind)}${dataRoleLabel ? ` · ${dataRoleLabel}` : ''}</span>` : ''}<span class="node-label">${escape(title)}</span>${detail ? `<small>${escape(detail)}</small>` : ''}`;
    const inputClass = item.inputTone ? ` input-tensor ${item.inputTone}` : '';
    const changed = caseId === 'qk' && objectId === 'raw' && (
      eventId === 'qkTile' && ['Q', 'Kᵀ', 'tile.matmul', 'qk_raw', 'tile.muls', 'qk_scaled', 'qk_bias_row', 'tile.col_expand_add', 'qk_scores', 'tile.row_max', 'qk_mi', 'tile.row_expand_sub', 'row_expand_sub result', 'tile.exp', 'qk_exp', 'tile.row_sum', 'qk_li', 'tile.cast', 'qk_exp_bf16', 'qk_oi'].includes(title) ||
      eventId === 'qkL0' && ['tile.extract', 'Q 分块', 'Kᵀ 分块', 'tile.matmul_acc'].includes(title) ||
      eventId === 'qkSplit' && /^(tpush_to_aiv|tpop_from_aic|tfree_to_aic|tpush_to_aic|tpop_from_aiv|C2V 槽位)$/.test(title));
    return `<button class="graph-node ${tone}${inputClass}${isTensor ? ` tensor-grid data-${dataRole}` : ''}${isOperation ? ' operation' : ''}${changed ? ' changed' : ''}" type="button" data-graph-node
      data-title="${escape(title)}" data-anchor="${escape(anchor || '')}" aria-label="${escape([title, kind, dataRoleLabel, detail, changed ? '此 Pass 的变化' : '', '查看 IR'].filter(Boolean).join(' · '))}">${body}${changed ? '<span class="change-badge">变化</span>' : ''}</button>`;
  }

  function graphTrack(nodes) {
    const result = [];
    for (let i = 0; i < nodes.length; i++) {
      const item = nodes[i];
      if (!item.inputs) {
        result.push(graphNode(item));
        continue;
      }
      const operands = item.inputs.map((input, index) => graphNode({ ...input, inputTone: index ? 'key-input' : 'query-input' })).join('');
      const operation = nodes[++i];
      result.push(`<div class="input-cluster"><div class="input-branch" style="--operand-count:${item.inputs.length}" aria-label="${escape(operation.title)} 的输入">${operands}</div>
        <div class="operand-links" aria-hidden="true"><i></i><i></i></div>
        ${graphNode(operation)}</div>`);
    }
    return result.join('');
  }

  function graphRow(groups, pass, heading) {
    return `<section class="graph-row">
      <div class="row-caption"><strong>${heading}</strong><code>${passLabel(pass)}</code></div>
      <div class="graph-groups">${groups.map(({ title, tone, nodes }) => `<div class="graph-group ${tone}">
        <div class="group-name">${escape(title)}</div><div class="node-track">${graphTrack(nodes)}</div>
      </div>`).join('')}</div></section>`;
  }

  function renderGraph(event) {
    byId('toggle-intermediates').hidden = caseId !== 'qk';
    const binding = event.bindings;
    if (binding) {
      byId('graph-body').innerHTML = `<div class="binding-map" aria-label="缓冲区复用对照">
        <div class="binding-head"><span>逻辑值</span><span>P34 · 独立槽位</span><span>P35 · 共享槽位</span></div>
        ${binding.rows.map(({ label, before }, index) => `<div class="binding-row">
          <strong>${escape(label)}</strong>${graphNode(node(before, 'Vec', '', before))}
          ${index === 0 ? graphNode(node(binding.shared, `${binding.bytes / 1024} KiB · Vec`, 'value', binding.shared)) : '<span aria-hidden="true" class="binding-line"></span>'}
        </div>`).join('')}</div>`;
      return;
    }
    const rows = graphs[eventId] || mergeGraphs[eventId].map((labels, index) => [
      group(cases[caseId].callable, index ? 'aiv' : 'mixed', ...labels.map(label => node(label, '', index ? 'aiv' : ''))),
    ]);
    const current = graphRow(rows[1], event.after.pass, '当前快照');
    const previousScroll = byId('graph-body').querySelector('.graph-groups')?.scrollLeft || 0;
    byId('graph-body').innerHTML = caseId === 'qk'
      ? `<div class="logic-scope"><div class="scope-heading"><b>SPMD</b><span>qk_pv · 24 个 block</span></div>
          <div class="logic-loop"><div class="scope-heading"><b>FOR</b><span>qk_it · 每个 work item</span></div>
            <div class="logic-pipeline"><svg class="graph-edges" aria-hidden="true"></svg><div class="scope-heading"><b>PIPELINE</b><span>QK · Softmax · PV</span></div>${current}</div>
          </div></div><div class="data-legend" aria-label="Tensor 和 Tile 颜色图例"><span><i class="legend-input"></i>输入</span><span><i class="legend-intermediate"></i>中间结果</span><span><i class="legend-output"></i>PV 输出</span></div>`
      : graphRow(rows[0], event.before.pass, '变换前') + graphRow(rows[1], event.after.pass, '变换后');
    const scroller = byId('graph-body').querySelector('.graph-groups');
    if (scroller) scroller.scrollLeft = previousScroll;
    applyIntermediateVisibility();
  }

  function applyIntermediateVisibility() {
    byId('toggle-intermediates').setAttribute('aria-pressed', String(showIntermediates));
    byId('graph-body').querySelectorAll('.graph-node.data-intermediate').forEach(node => { node.hidden = !showIntermediates; });
    byId('graph-body').querySelectorAll('.input-cluster').forEach(cluster => {
      const branch = cluster.querySelector('.input-branch');
      const count = branch.querySelectorAll('.graph-node:not([hidden])').length;
      branch.hidden = count === 0;
      branch.style.setProperty('--operand-count', count || 1);
      cluster.classList.toggle('no-visible-operands', count === 0);
      cluster.querySelector('.operand-links').hidden = count === 0;
    });
    requestAnimationFrame(drawGraphEdges);
  }

  function drawGraphEdges() {
    const area = byId('graph-body').querySelector('.logic-pipeline');
    if (!area) return;
    const svg = area.querySelector('.graph-edges');
    const bounds = area.getBoundingClientRect();
    const all = [...area.querySelectorAll('[data-graph-node]')];
    const get = (name, occurrence = 0) => all.filter(el => el.dataset.title === name)[occurrence];
    const links = [];
    const chain = (...names) => { for (let i = 1; i < names.length; i++) links.push([names[i - 1], names[i]]); };
    const input = (op) => { links.push([['Q', 0], op], [[eventId === 'qkFrontend' || eventId === 'qkTensor' ? 'K' : 'Kᵀ', 0], op]); };
    const tile = eventId !== 'qkFrontend' && eventId !== 'qkTensor';
    const prefix = tile ? 'tile' : 'tensor';
    if (['qkFrontend', 'qkTensor', 'qkTile'].includes(eventId)) {
      input([`${prefix}.matmul`, 0]);
      chain([`${prefix}.matmul`, 0], ['qk_raw', 0], [`${prefix}.muls`, 0]);
      chain([`${prefix}.muls`, 0], ['qk_scaled', 0], [`${prefix}.col_expand_add`, 0], ['qk_scores', 0]);
      links.push([['qk_bias_row', 0], [`${prefix}.col_expand_add`, 0]]);
      chain(['qk_scores', 0], [`${prefix}.row_max`, 0], ['qk_mi', 0], [`${prefix}.row_expand_sub`, 0], ['row_expand_sub result', 0], [`${prefix}.exp`, 0], ['qk_exp', 0]);
      links.push([['qk_scores', 1], [`${prefix}.row_expand_sub`, 0]]);
      chain(['qk_exp', 0], [`${prefix}.row_sum`, 0], ['qk_li', 0]);
      chain(['qk_exp', 0], [`${prefix}.cast`, 0], ['qk_exp_bf16', 0]);
      chain(['qk_exp_bf16', 1], [`${prefix}.matmul`, 1], ['qk_oi', 0]);
      links.push([['qk_kv', 0], [`${prefix}.matmul`, 1]]);
      if (eventId === 'qkFrontend') links.push([['qk_oi', 0], ['tensor.assemble', 0]]);
    } else if (eventId === 'qkL0' || eventId === 'qkSplit') {
      input(['tile.extract', 0]);
      links.push([['tile.extract', 0], ['Q 分块', 0]], [['tile.extract', 0], ['Kᵀ 分块', 0]], [['Q 分块', 0], [eventId === 'qkSplit' ? 'matmul_acc' : 'tile.matmul_acc', 0]], [['Kᵀ 分块', 0], [eventId === 'qkSplit' ? 'matmul_acc' : 'tile.matmul_acc', 0]]);
      links.push([['qk_raw 累加器', 0], [eventId === 'qkSplit' ? 'matmul_acc' : 'tile.matmul_acc', 0]]);
      links.push([[eventId === 'qkSplit' ? 'matmul_acc' : 'tile.matmul_acc', 0], ['qk_raw', 0]]);
      if (eventId === 'qkSplit') {
        chain(['qk_raw', 0], ['tpush_to_aiv', 0], ['qk_raw', 1], ['tpop_from_aic', 0], ['qk_raw', 2], ['tile.muls', 0], ['qk_scaled', 0]);
        chain(['qk_exp_bf16', 0], ['tpush_to_aic', 0], ['tpop_from_aiv', 0]);
        chain(['tile.matmul_acc', 0], ['oi', 0]);
      } else {
        chain(['qk_raw', 0], ['tile.muls', 0], ['qk_scaled', 0]);
        chain(['tile.matmul_acc', 1], ['qk_oi', 0]);
      }
      for (const name of ['PV 左分块', 'PV 右分块', 'PV 累加器']) links.push([[name, 0], ['tile.matmul_acc', eventId === 'qkSplit' ? 0 : 1]]);
      chain(['qk_scaled', 0], ['tile.col_expand_add', 0], ['qk_scores', 0], ['tile.row_max', 0], ['qk_mi', 0], ['tile.row_expand_sub', 0], ['row_expand_sub result', 0], ['tile.exp', 0], ['qk_exp', 0]);
      links.push([['qk_bias_row', 0], ['tile.col_expand_add', 0]], [['qk_scores', 1], ['tile.row_expand_sub', 0]]);
      chain(['qk_exp', 0], ['tile.row_sum', 0], ['qk_li', 0]);
      chain(['qk_exp', 0], ['tile.cast', 0], ['qk_exp_bf16', 0]);
    }
    const rawLinks = links.map(([a, b]) => [all.indexOf(get(...a)), all.indexOf(get(...b))]).filter(([a, b]) => a >= 0 && b >= 0);
    const visible = all.map(el => !el.hidden);
    if (!showIntermediates) {
      // References denote the same value; bridge them only while the value is hidden.
      for (const name of ['qk_scores', 'qk_exp_bf16']) {
        const from = all.indexOf(get(name, 0)), to = all.indexOf(get(name, 1));
        if (from >= 0 && to >= 0) rawLinks.push([from, to]);
      }
    }
    const collapsed = showIntermediates ? rawLinks : window.collapseGraphEdges(all.length, rawLinks, visible);
    const visibleNodes = all.filter((_, index) => visible[index]);
    const indexMap = new Map(visibleNodes.map((node, index) => [node, index]));
    const resolved = collapsed.map(([a, b]) => [indexMap.get(all[a]), indexMap.get(all[b])]);
    const rectangles = visibleNodes.map(el => { const r = el.getBoundingClientRect(); return { left: r.left - bounds.left, right: r.right - bounds.left, top: r.top - bounds.top, bottom: r.bottom - bounds.top }; });
    const paths = window.routeGraphEdges(area.clientWidth, area.clientHeight, rectangles, resolved);
    svg.setAttribute('viewBox', `0 0 ${area.clientWidth} ${area.clientHeight}`);
    svg.innerHTML = `<defs><marker id="edge-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#aaa3b4"/></marker></defs>` + paths.map(points => points ? `<polyline points="${points.map(p => p.join(',')).join(' ')}" fill="none" stroke="#aaa3b4" stroke-width="1.5" stroke-linejoin="round" marker-end="url(#edge-arrow)"/>` : '').join('');
  }
  window.addEventListener('resize', () => requestAnimationFrame(drawGraphEdges));
  if ('ResizeObserver' in window) new ResizeObserver(() => requestAnimationFrame(drawGraphEdges)).observe(byId('graph-body'));

  function selectEvent(id) {
    eventId = id;
    irAnchor = undefined;
    evidenceLayer = 'compare';
    for (const button of byId('milestones').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', button.dataset.event === id);
    }
    const event = run.events[id];
    byId('event-pass').textContent = event.before ? `${passLabel(event.after.pass)} · ${fileName(event.after.source).replace(/^\d+_after_|\.py$/g, '')}` : '前端 IR · Pass 执行前';
    byId('open-ir').textContent = event.before ? '前后 IR' : '查看前端 IR';
    byId('event-title').textContent = event.title;
    byId('event-delta').textContent = event.delta;
    renderGraph(event);
    if (!evidence.hidden) renderEvidence();
  }

  function selectObject(id) {
    objectId = id;
    const object = cases[caseId].objects[objectId];
    byId('object-type').textContent = object.type;
    byId('object-title').textContent = object.label;
    byId('object-context').textContent = object.context;
    byId('milestones').innerHTML = object.events.map(id => {
      const event = run.events[id];
      return `<button type="button" data-event="${id}"><code>${passLabel(event.after.pass)}</code><span>${escape(event.title)}</span></button>`;
    }).join('');
    selectEvent(object.initial);
  }

  function selectCase(id) {
    caseId = id;
    activeCore = undefined;
    const item = cases[caseId];
    byId('callable').textContent = item.callable;
    byId('object-selector').hidden = caseId === 'qk';
    document.title = `对象演化 · ${item.title} · PyPTO`;
    byId('object-select').innerHTML = Object.entries(item.objects).map(([id, obj]) =>
      `<option value="${id}">${escape(obj.label)}</option>`).join('');
    selectObject(Object.keys(item.objects)[0]);
    if (activeView === 'runtime') renderTrace();
  }

  function selectView(view) {
    activeView = view;
    for (const button of document.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-pressed', button.dataset.view === view);
    }
    byId('compile').hidden = view !== 'compile';
    byId('runtime').hidden = view !== 'runtime';
    byId('milestones').hidden = view !== 'compile';
    if (view === 'runtime') {
      closeEvidence();
      renderTrace();
    }
  }

  function selectCore(core, events) {
    activeCore = core;
    const event = events.find(item => item.core === core);
    for (const button of trace.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', Number(button.dataset.core) === core);
    }
    byId('trace-detail').innerHTML = `<strong>${escape(event.lane)} · ${escape(event.task)}</strong>
      <span>开始 ${time(event.start)}</span><span>事件时长 ${time(event.duration)}</span>
      <span>Kernel ${time(event.kernelDuration)}</span><span>Local setup ${time(event.localSetup)}</span>`;
  }

  const rankEvents = () => run.ranks[activeRank].events.filter(event => cases[caseId].workers.includes(event.kernel));

  function traceBounds(events) {
    return { start: Math.min(...events.map(event => event.start)), end: Math.max(...events.map(event => event.start + event.duration)) };
  }

  function renderTrace() {
    const events = rankEvents();
    const { source } = run.ranks[activeRank];
    const { callable, workers } = cases[caseId];
    const all = run.ranks.flatMap(rank => rank.events.filter(event => workers.includes(event.kernel)));
    const { start: min, end: max } = traceBounds(all);
    const { start, end } = traceBounds(events);
    const tickStep = 200;
    const left = Math.floor(min / tickStep) * tickStep;
    const right = Math.ceil(max / tickStep) * tickStep;
    const ticks = Array.from({ length: (right - left) / tickStep + 1 }, (_, index) => left + index * tickStep);
    const percent = value => 100 * (value - left) / (right - left);
    const markers = ticks.map(tick => `<i class="gridline" style="left:${percent(tick)}%" aria-hidden="true"></i>`).join('');
    const labels = ticks.map((tick, index) =>
      `<span class="tick" style="left:${percent(tick)}%">${tick}${index === ticks.length - 1 ? ' µs' : ''}</span>`).join('');

    byId('trace-kernel').textContent = callable;
    byId('trace-task').textContent = `· ${events[0].task}`;
    byId('trace-count').textContent = `${events.length} 个 Worker 事件`;
    byId('trace-span').textContent = `任务首尾跨度 ${time(end - start)}`;
    byId('trace-source').href = root + source;
    for (const button of byId('ranks').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', Number(button.dataset.rank) === activeRank);
    }
    trace.innerHTML = workers.map(kernel => {
      const group = events.filter(event => event.kernel === kernel);
      const tone = vectorColor(group[0].lane);
      const rows = group.map(event => {
        const label = `${event.lane} · 开始 ${time(event.start)} · 时长 ${time(event.duration)}`;
        const width = 100 * event.duration / (right - left);
        return `<div class="lane-row"><span class="lane-name">${escape(event.lane)}</span>
          <div class="track">${markers}<button class="bar ${tone}" type="button" data-core="${event.core}"
          style="left:${percent(event.start)}%;width:${width}%" aria-label="${escape(label)}" title="${escape(label)}"></button></div></div>`;
      }).join('');
      return `<section class="trace-group ${tone}">
        <header><strong>${tone.toUpperCase()}</strong><code>${escape(kernel)}</code><span>${group.length} 核</span></header>
        <div class="time-axis"><span>核号</span><div class="ticks">${labels}</div></div>
        <div class="trace-rows" tabindex="0" role="region" aria-label="${tone.toUpperCase()} 每核事件">${rows}</div>
      </section>`;
    }).join('');
    selectCore(events.some(event => event.core === activeCore) ? activeCore : events[0].core, events);
  }

  byId('run-source').href = `${root}passes_dump/00_frontend.py`;
  byId('case-select').innerHTML = Object.entries(cases).map(([id, item]) => `<option value="${id}">${escape(item.title)}</option>`).join('');
  byId('case-select').addEventListener('change', event => selectCase(event.target.value));
  byId('toggle-intermediates').addEventListener('click', () => { showIntermediates = !showIntermediates; applyIntermediateVisibility(); });
  byId('object-select').addEventListener('change', event => {
    selectObject(event.target.value);
    if (activeView !== 'compile') selectView('compile');
  });
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => selectView(button.dataset.view)));
  byId('milestones').addEventListener('click', event => {
    const button = event.target.closest('[data-event]');
    if (button) selectEvent(button.dataset.event);
  });
  byId('graph-body').addEventListener('click', event => {
    const button = event.target.closest('[data-graph-node]');
    if (button) openEvidence(button, button.dataset.anchor);
  });
  byId('open-ir').addEventListener('click', event => evidence.hidden ? openEvidence(event.currentTarget) : closeEvidence(true));
  byId('close-ir').addEventListener('click', () => closeEvidence(true));
  byId('lowering-stages').addEventListener('click', event => {
    const button = event.target.closest('[data-layer]');
    if (!button) return;
    evidenceLayer = button.dataset.layer;
    renderEvidence();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !evidence.hidden) closeEvidence(true);
  });
  byId('wrap-code').addEventListener('click', event => {
    const button = event.currentTarget;
    const wrapped = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', wrapped);
    byId('snapshots').classList.toggle('wrap', wrapped);
  });
  byId('ranks').addEventListener('click', event => {
    const button = event.target.closest('[data-rank]');
    if (!button) return;
    activeRank = Number(button.dataset.rank);
    renderTrace();
  });
  trace.addEventListener('click', event => {
    const button = event.target.closest('[data-core]');
    if (button) selectCore(Number(button.dataset.core), rankEvents());
  });

  selectCase(caseId);
  byId('workspace').hidden = false;
})();
