/* CSA qk_pv Instance Causal Hardware Swimlane (AIC / AIV 0 / AIV 1).
 * Reuses the exact visual grammar and CSS of Paged Attention's pipeline-instance view:
 *   - Strictly single-row serial per hardware lane / sub-pipe.
 *   - Grounded in passes_dump/25_after_SplitVectorKernel.py (dual_aiv_dispatch=True,
 *     C2V/V2C 2-slot 16KB pipes, AIV 1 zero-valid-row handshake companion).
 *   - Measured wall reference from _jit_l3_decode_csa_20260903_010617/dfx_outputs. */
(function (global) {
  'use strict';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  const SUB_FILE = 'decode_sparse_attn_csa.py';
  const HEADER_H = 92;
  const UNIT_W = 86;
  const GAP_U = 0.24;

  const EVENT_META = {
    C2V_PIPE: {
      name: 'C2V_PIPE (tpush→tpop)',
      id: 'C2V_PIPE',
      color: '#80B7F7',
      producerCore: 'AIC',
      producerPipe: 'FIX',
      consumerCore: 'AIV 0 (+ AIV 1 协议握手)',
      consumerPipe: 'MTE2',
      buffer: 'qk_pv_c2v_slot_buffer (32 KB = 2 × 16 KB)',
      lineSet: 282,
      lineWait: 284,
      debugTip: 'AIC 完成 32×128 FP32 QK Matmul 后调用 tpush_to_aiv(split=0) 写入 C2V 环形槽位（slot_num=2, slot_size=16 KB）；AIV 0 执行 tpop_from_aic 消费并立刻 tfree_to_aic 释放槽位。',
    },
    V2C_PIPE: {
      name: 'V2C_PIPE (tpush→tpop)',
      id: 'V2C_PIPE',
      color: '#9EF04B',
      producerCore: 'AIV 0 (+ AIV 1 协议握手)',
      producerPipe: 'MTE3',
      consumerCore: 'AIC',
      consumerPipe: 'MTE2',
      buffer: 'qk_pv_v2c_slot_buffer (32 KB = 2 × 16 KB)',
      lineSet: 294,
      lineWait: 295,
      debugTip: 'AIV 0 将 Softmax exp 转为 BF16 [32,128] 后通过 tpush_to_aic(split=0) 写回 V2C 双槽管道；AIC 通过 tpop_from_aiv 取出作为 PV Matmul 左矩阵，4×K=32 累加完成后 tfree_to_aiv。',
    },
  };

  function opIcon(kind) {
    const entry = global.PtoOpIcons?.find(item => item.id === kind);
    if (!entry) return '';
    return `<span class="viz2-pi-op-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${entry.path}"/></svg></span>`;
  }

  function measuredRef() {
    const rt = global.PTO_CSA_RUNTIME_DATA;
    const stage = rt?.stages?.find(s => s.id === 'sparse/attention/qk-pv');
    const aic = stage?.kernels?.find(k => k.name === 'qk_pv_aic')?.ranks?.[0];
    const aiv = stage?.kernels?.find(k => k.name === 'qk_pv_aiv')?.ranks?.[0];
    return { aic, aiv };
  }

  function buildLayout(item, detail, layers) {
    const showPipe = !!layers.pipe;
    const labelW = showPipe ? 226 : 182;
    const xOrigin = labelW + 24;
    const tToX = t => Math.round(xOrigin + t * UNIT_W);
    const uToW = u => Math.max(48, Math.round(u * UNIT_W));

    const aicTop = HEADER_H;
    const aicSubH = showPipe ? 54 : 0;
    const aicH = showPipe ? aicSubH * 3 + 22 : 108;
    const aicAivGap = 56;
    const aivSubH = showPipe ? 48 : 0;
    const aivH = showPipe ? aivSubH * 3 + 20 : 92;
    const aivBetween = 22;

    const aiv0Top = aicTop + aicH + aicAivGap;
    const aiv1Top = aiv0Top + aivH + aivBetween;
    const totalHeight = aiv1Top + aivH + 34;

    const cores = [
      {
        id: 'aic',
        title: 'AIC',
        subtitle: item.valid ? `L1 KV [128, 512] · 2 × HB` : `Valid=0 · 跳过矩阵计算`,
        badge: '1 Core',
        top: aicTop,
        height: aicH,
        pipes: showPipe
          ? [
              { id: 'mte2', label: 'MTE2', desc: 'KV / Q / tpop', top: aicTop + 8, height: aicSubH },
              { id: 'cube', label: 'Cube', desc: 'QK / PV Acc', top: aicTop + 8 + aicSubH + 3, height: aicSubH },
              { id: 'fix', label: 'FIX', desc: 'tpush / Store O', top: aicTop + 8 + (aicSubH + 3) * 2, height: aicSubH },
            ]
          : [],
      },
      {
        id: 'aiv0',
        lane: 0,
        title: 'AIV 0',
        subtitle: item.valid ? 'subblock 0 · 32/32 Heads' : 'subblock 0 · 中性写入',
        badge: '32/32 Rows',
        top: aiv0Top,
        height: aivH,
        pipes: showPipe
          ? [
              { id: 'mte2', label: 'MTE2', desc: 'tpop qk_raw', top: aiv0Top + 7, height: aivSubH },
              { id: 'vec', label: 'Vector', desc: 'Scale → Cast', top: aiv0Top + 7 + aivSubH + 3, height: aivSubH },
              { id: 'mte3', label: 'MTE3', desc: 'tpush / Store m,l', top: aiv0Top + 7 + (aivSubH + 3) * 2, height: aivSubH },
            ]
          : [],
      },
      {
        id: 'aiv1',
        lane: 1,
        title: 'AIV 1',
        subtitle: 'subblock 1 · valid_shape=[0,0]',
        badge: '协议伴随核',
        top: aiv1Top,
        height: aivH,
        pipes: showPipe
          ? [
              { id: 'mte2', label: 'MTE2', desc: 'tpop (0行)', top: aiv1Top + 7, height: aivSubH },
              { id: 'vec', label: 'Vector', desc: 'valid=[0,0]', top: aiv1Top + 7 + aivSubH + 3, height: aivSubH },
              { id: 'mte3', label: 'MTE3', desc: 'tpush (0行)', top: aiv1Top + 7 + (aivSubH + 3) * 2, height: aivSubH },
            ]
          : [],
      },
    ];

    const blocks = [];
    const groups = [];
    const syncEdges = [];
    const reuseArcs = [];
    const highwayTop = aicTop + aicH + 8;

    const register = block => {
      blocks.push(block);
      return block;
    };

    let aicT = 0.35;
    let aiv0T = 0.35;

    if (showPipe) {
      aicT = aiv0T = 0;
      const model = new Map(global.PtoCsaCanonicalQk.nodes.map(n => [n.id, n]));
      const icons = { window:'cache', selected:'cache', 'q-view':'reshape', qk:'matmul',
        score:'gate', 'row-max':'reduce', exp:'activation', 'row-sum':'reduce',
        cast:'reshape', pv:'matmul', 'partial-write':'cache', 'invalid-block':'gate' };

      // Logic steps advance across pipes while labels on separate rows can share horizontal space.
      function card(index, pipe, start, width, hb, fields) {
        const core = cores[index], lane = core.pipes.find(p => p.id === pipe);
        const op = model.get(fields.symbol);
        const range = op?.source.ranges[0];
        return register({
          core:core.id, pipe, hb, slot:hb, x:tToX(start), y:lane.top + 5,
          w:width, h:lane.height - 10, end:start + (width + 6) / UNIT_W,
          kind:op ? 'op-pill' : 'dma-block', icon:icons[fields.symbol],
          title:op?.name, debugTip:op?.description, sourceLine:range?.start,
          range:range && [range.start, range.end], ...fields,
        });
      }

      function transfer(index, pipe, start, hb, uid, event, action) {
        const raw = event === 'C2V_PIPE', companion = index === 2;
        const tensor = raw ? 'qk_raw' : 'qk_exp_bf16';
        const slot = (raw ? 'C2V' : 'V2C') + ' Slot ' + hb;
        const push = action === 'tpush';
        const line = raw ? (push ? 285 : 286) : (push ? 295 : 296);
        return card(index, pipe, start, raw ? 108 : 136, hb, {
          uid:uid + ':hb' + hb, stage:raw ? (push ? 'qk' : 'stats') : (push ? 'write' : 'pv'),
          title:action + ' ' + tensor, subtitle:slot + (companion ? ' · 伴随同步' : ''),
          sourceLine:line, range:[line,line], transfer:event,
          [push ? 'syncOut' : 'syncIn']:event,
          debugTip:companion ? 'AIV 1 仅参与 ' + slot + ' 握手，不搬运数据。'
            : push ? '将 ' + tensor + ' 写入 ' + slot : '从 ' + slot + ' 读取 ' + tensor,
        });
      }

      function connect(from, to) {
        const event = from.syncOut, slot = from.slot, down = event === 'C2V_PIPE';
        syncEdges.push({
          id:'sync:' + (down ? 'C2V' : 'V2C') + ':hb' + slot, event, slot, sourceCore:from.core, fromUid:from.uid, toUid:to.uid,
          from:{x:from.x + from.w - 10, y:from.y + (down ? from.h : 0)},
          to:{x:to.x + 10, y:to.y + (down ? 0 : to.h)},
          busY:highwayTop + (down ? 8 : 28) + slot * 10, color:EVENT_META[event].color,
        });
      }

      if (!item.valid) {
        aiv0T = card(1, 'mte3', aiv0T, 210, undefined, {
          uid:'aiv0:neutral', symbol:'invalid-block', stage:'neutral',
          subtitle:'H0–63 · mi=−3e38 · li=0 · oi=0',
          debugTip:'跳过 KV 读取和矩阵计算，按 4 段 H_TILE=16 写回中性值。',
        }).end;
      } else {
        const kv = card(0, 'mte2', aicT, 164, undefined, {
          uid:'aic:gather-kv', symbol:item.sparseBlock === 0 ? 'window' : 'selected',
          stage:'gather', subtitle:'L1 KV · [128, 512]',
        });
        aicT = kv.end;
        const raw = [], weights = [];
        let nextVector = 0;
        for (const hb of [0, 1]) {
          card(0, 'mte2', aicT, 102, hb, {
            uid:'aic:mte2-q:hb' + hb, symbol:'q-view', stage:'query', subtitle:`HB${hb} · [32, 512]`,
          });
          card(0, 'cube', aicT + .35, 106, hb, {
            uid:'aic:cube-qk:hb' + hb, symbol:'qk', stage:'qk', subtitle:`HB${hb} · 4×K=128`,
          });
          raw[hb] = transfer(0, 'fix', aicT + .70, hb, 'aic:fix-c2v', 'C2V_PIPE', 'tpush');
          aicT = raw[hb].end;
        }

        const vector = [
          ['score', 'qk_scores'], ['row-max', 'qk_mi'], ['exp', 'qk_exp'],
          ['row-sum', 'qk_li'], ['cast', 'qk_exp_bf16'],
        ];
        for (const hb of [0, 1]) {
          const start = Math.max(nextVector, raw[hb].end);
          const pop = transfer(1, 'mte2', start, hb, 'aiv0:mte2-pop', 'C2V_PIPE', 'tpop');
          transfer(2, 'mte2', start, hb, 'aiv1:mte2', 'C2V_PIPE', 'tpop');
          connect(raw[hb], pop);
          let cursor = start + (hb ? .1 : .27);
          for (const [symbol, output] of vector) {
            const width = {score:104, 'row-max':88, exp:108, 'row-sum':88, cast:98}[symbol];
            cursor = card(1, 'vec', cursor, width, hb, {
              uid:`aiv0:${symbol}:hb${hb}`, symbol, stage:'stats', subtitle:`HB${hb} · ${output.replace("qk_", "")}`,
            }).end;
          }
          nextVector = cursor + .06;
          aiv0T = Math.max(aiv0T, cursor - .94);
          weights[hb] = transfer(1, 'mte3', aiv0T, hb, 'aiv0:mte3-push', 'V2C_PIPE', 'tpush');
          transfer(2, 'mte3', aiv0T, hb, 'aiv1:mte3', 'V2C_PIPE', 'tpush');
          aiv0T = card(1, 'mte3', weights[hb].end, 154, hb, {
            uid:'aiv0:store-ml:hb' + hb, symbol:'partial-write', stage:'write',
            subtitle:`HB${hb} · sparse_blk_mi / li`, families:['mi','li'],
          }).end;
        }

        for (const hb of [0, 1]) {
          const start = Math.max(aicT, weights[hb].end);
          const pop = transfer(0, 'mte2', start, hb, 'aic:mte2-pv', 'V2C_PIPE', 'tpop');
          connect(weights[hb], pop);
          card(0, 'cube', start + .36, 104, hb, {
            uid:'aic:cube-pv:hb' + hb, symbol:'pv', stage:'pv', subtitle:`HB${hb} · 4×K=128`,
            debugTip:'沿 K 维分 4 段累加，每段 32，共 128。复用 L1 KV，得到 qk_oi。',
          });
          aicT = card(0, 'fix', start + .72, 154, hb, {
            uid:'aic:fix-o:hb' + hb, symbol:'partial-write', stage:'write',
            subtitle:`HB${hb} · sparse_blk_oi`, families:['oi'],
          }).end;
          if (hb === 0) reuseArcs.push({
            id:'reuse:l1-kv', slot:0, fromX:kv.x + kv.w / 2, toX:pop.x + pop.w / 2,
            y:48, label:'L1 KV [128, 512] · HB0 / HB1 复用', color:'#F2C45F',
          });
        }
      }
      const maxT = Math.max(aicT, aiv0T);
      return {width:Math.max(810, tToX(maxT) + 24), height:totalHeight, labelW, xOrigin, maxT,
        cores, blocks, groups, syncEdges, reuseArcs};
    }

    if (!item.valid) {
      // Invalid branch: AIC skips Gather/QK/PV; AIV 0 writes neutral m/l/o for 4 H_TILE=16 segments.
      register({
        uid: 'aic:skip',
        core: 'aic',
        pipe: 'mte2',
        stage: 'mask',
        slot: 0,
        kind: 'dma-block',
        x: tToX(aicT),
        y: showPipe ? cores[0].pipes[0].top + 6 : cores[0].top + 30,
        w: uToW(2.2),
        h: showPipe ? 42 : 52,
        title: 'Skip Gather / QK / PV',
        subtitle: 'valid_block_mask == 0',
        sourceLine: 223,
        debugTip: 'Invalid Work Item 在 AIC 侧直接跳过 L1 KV Gather、QK Matmul 与 PV Matmul，不触发 C2V/V2C 管道交互。',
      });

      const neutralStart = 0.35;
      for (let hIdx = 0; hIdx < 4; hIdx++) {
        const y = showPipe ? cores[1].pipes[2].top + 5 : cores[1].top + 28;
        register({
          uid: `aiv0:neutral:${hIdx}`,
          core: 'aiv0',
          pipe: 'mte3',
          stage: 'neutral',
          slot: hIdx % 2,
          kind: 'op-pill',
          icon: 'cache',
          x: tToX(aiv0T),
          y,
          w: uToW(1.55) - 4,
          h: showPipe ? 38 : 50,
          title: `Neutral H${hIdx * 16}–${hIdx * 16 + 15}`,
          subtitle: 'mi=−3e38 · li=0 · oi=0',
          sourceLine: 305,
          debugTip: `AIV 0（subblock 0）为 Head ${hIdx * 16}–${hIdx * 16 + 15} 写入中性 Partial（mi=−3.0e38、li=0、oi=0），供下游 csa_merge_pack_publish 安全忽略。`,
        });
        aiv0T += 1.65;
      }
      groups.push({
        core: 'aiv0',
        stage: 'neutral',
        slot: 0,
        x: tToX(neutralStart) - 5,
        y: cores[1].top + 8,
        w: tToX(aiv0T - 0.1) - tToX(neutralStart) + 10,
        h: cores[1].height - 16,
        label: 'Invalid 分支 · 4 × H_TILE=16 中性写回',
      });
      register({
        uid: 'aiv1:idle',
        core: 'aiv1',
        pipe: 'vec',
        stage: 'neutral',
        slot: 0,
        kind: 'dma-block',
        x: tToX(0.35),
        y: showPipe ? cores[2].pipes[1].top + 5 : cores[2].top + 28,
        w: uToW(2.4),
        h: showPipe ? 38 : 50,
        title: 'AIV 1 空分支',
        subtitle: 'dual_aiv_dispatch · 0 行',
        sourceLine: 305,
        debugTip: '编译器 Pass 25 (SplitVectorKernel) 在 dual_aiv_dispatch=True 下对 Invalid 分支不向 AIV 1 分配存储任务。',
      });

      const maxT = Math.max(aicT + 2.8, aiv0T + 0.8);
      return {
        width: tToX(maxT) + 48,
        height: totalHeight,
        labelW,
        xOrigin,
        maxT,
        cores,
        blocks,
        groups,
        syncEdges,
        reuseArcs,
      };
    }

    // Valid Work Item: exact compiler-verified AIC / AIV 0 / AIV 1 causal pipeline
    const isWindow = item.sparseBlock === 0;
    const gatherTitle = isWindow ? 'Gather Window KV' : 'Gather Compressed KV';
    const gatherSub = isWindow
      ? `SB0 · ${item.validKvCount}/128 · 连续页`
      : `SB${item.sparseBlock} · ${item.validKvCount}/128 · 散列`;

    // 1. AIC: Gather shared L1 KV Tile [128, 512] BF16 (once per Work Item, reused by HB0 & HB1)
    const gatherDur = isWindow ? 1.55 : 2.1;
    const kvGatherBlock = register({
      uid: 'aic:gather-kv',
      core: 'aic',
      pipe: 'mte2',
      stage: 'gather',
      slot: 0,
      kind: 'dma-block',
      x: tToX(aicT),
      y: showPipe ? cores[0].pipes[0].top + 6 : cores[0].top + 30,
      w: uToW(gatherDur) - 4,
      h: showPipe ? 42 : 52,
      title: gatherTitle,
      subtitle: `${gatherSub} → L1`,
      sourceLine: isWindow ? 235 : 262,
      debugTip: isWindow
        ? 'SB0 滑窗 KV 按页连续段（SWA_RUNS）多行 Gather 到 L1 [128, 512] BF16，随后被 HB0 和 HB1 的 QK / PV 复用 4 次。'
        : 'SB1–SB4 压缩 KV 依据 cmp_sparse_indices + cmp_block_table 逐行 Gather 到 L1 [128, 512] BF16，无效槽位以有限值填充并由 sparse_bias 屏蔽。',
    });
    const kvReuseOriginX = kvGatherBlock.x + kvGatherBlock.w / 2;
    aicT += gatherDur + GAP_U;

    const c2vReady = new Map();
    const v2cReady = new Map();
    const qkGroupCenters = [];

    // Helper for strict single-row pipe-aware Y
    const yFor = (coreObj, pipeId) => {
      if (!showPipe) return coreObj.id === 'aic' ? coreObj.top + 30 : coreObj.top + 28;
      const p = coreObj.pipes.find(itemPipe => itemPipe.id === pipeId) || coreObj.pipes[0];
      return p.top + 5;
    };
    const hFor = coreObj => (showPipe ? (coreObj.id === 'aic' ? 42 : 38) : (coreObj.id === 'aic' ? 52 : 50));

    if (!showPipe) {
      // OP-LEVEL CAUSAL VIEW: strictly single-row serial on AIC, AIV 0, AIV 1
      // Stage A: HB0 QK -> C2V Slot 0, then HB1 QK -> C2V Slot 1 (pl.pipeline(2, stage=2) double-buffering)
      for (const hb of [0, 1]) {
        const slot = hb;
        const headRange = hb === 0 ? 'H0–31' : 'H32–63';
        const gStart = aicT;
        register({
          uid: `aic:load-q:hb${hb}`,
          core: 'aic',
          pipe: 'mte2',
          stage: 'query',
          hb,
          slot,
          kind: 'dma-block',
          x: tToX(aicT),
          y: yFor(cores[0], 'mte2'),
          w: uToW(0.95) - 4,
          h: hFor(cores[0]),
          title: `Load Q · HB${hb}`,
          subtitle: `[32, 512] · ${headRange}`,
          sourceLine: 280,
          debugTip: `加载 Head Batch ${hb}（${headRange}）的 Q Tile [32, 512] BF16 到 L1，准备与共享 L1 KV 做 QK Matmul。`,
        });
        aicT += 1.02;

        const qkStart = aicT;
        for (let k = 0; k < 4; k++) {
          register({
            uid: `aic:qk:hb${hb}:k${k}`,
            core: 'aic',
            pipe: 'cube',
            stage: 'qk',
            hb,
            slot,
            kind: 'op-pill',
            icon: 'matmul',
            chainedFromPrev: k > 0,
            x: tToX(aicT),
            y: yFor(cores[0], 'cube'),
            w: uToW(0.92) - 4,
            h: hFor(cores[0]),
            title: `QK K${k}`,
            subtitle: k === 0 ? 'matmul' : 'matmul_acc',
            sourceLine: 282,
            debugTip: `AutoTileMatmulL0 将 K=512 拆为 4 段 128（stage=2 流水）：K${k} 计算 [32,128]×[128,128] 累加到 FP32 L0C Acc。`,
          });
          aicT += 0.98;
        }
        const pushEndX = tToX(aicT - 0.06);
        groups.push({
          core: 'aic',
          stage: 'qk',
          hb,
          slot,
          x: tToX(gStart) - 5,
          y: cores[0].top + 8,
          w: pushEndX - tToX(gStart) + 10,
          h: cores[0].height - 16,
          label: `QK · HB${hb} (${headRange}) · C2V`,
          syncOut: 'C2V_PIPE',
        });
        qkGroupCenters.push({ hb, x: tToX(qkStart) + 40 });
        c2vReady.set(hb, { t: aicT + 0.14, x: pushEndX, y: cores[0].top + cores[0].height - 8 });
        aicT += GAP_U + 0.16;
      }

      // Stage B: AIV 0 computes HB0 & HB1 Softmax serially (triggered by C2V_PIPE); AIV 1 mirrors handshake with valid_shape=[0,0]
      for (const hb of [0, 1]) {
        const slot = hb;
        const headRange = hb === 0 ? 'H0–31' : 'H32–63';
        const c2v = c2vReady.get(hb);
        const startT = Math.max(aiv0T, c2v.t);
        const gStartX = tToX(startT);

        // AIV 0: Scale & Bias -> Softmax Stats -> Store m/l & tpush V2C
        const sbDur = 1.25;
        const smDur = 1.65;
        const stDur = 1.05;
        register({
          uid: `aiv0:bias:hb${hb}`,
          core: 'aiv0',
          pipe: 'vec',
          stage: 'stats',
          hb,
          slot,
          kind: 'op-pill',
          icon: 'softmax',
          x: tToX(startT),
          y: yFor(cores[1], 'vec'),
          w: uToW(sbDur) - 4,
          h: hFor(cores[1]),
          title: `Scale & Bias`,
          subtitle: `HB${hb} · [32, 128]`,
          syncIn: 'C2V_PIPE',
          sourceLine: 285,
          debugTip: `AIV 0 tpop_from_aic 取出 Scores [32,128] FP32 后立刻 tfree_to_aic，再执行 muls(scale) + col_expand_add(sparse_bias)。`,
        });
        register({
          uid: `aiv0:sm:hb${hb}`,
          core: 'aiv0',
          pipe: 'vec',
          stage: 'stats',
          hb,
          slot,
          kind: 'op-pill',
          icon: 'softmax',
          chainedFromPrev: true,
          x: tToX(startT + sbDur + 0.08),
          y: yFor(cores[1], 'vec'),
          w: uToW(smDur) - 4,
          h: hFor(cores[1]),
          title: `Softmax · HB${hb}`,
          subtitle: 'row_max · exp · row_sum',
          sourceLine: 289,
          debugTip: `对 HB${hb}（32 行）计算局部最大值 m [32,1]、exp [32,128]、行和 l [32,1]，并将 exp 转为 BF16 准备回推 AIC。`,
        });
        register({
          uid: `aiv0:store-ml:hb${hb}`,
          core: 'aiv0',
          pipe: 'mte3',
          stage: 'write',
          hb,
          slot,
          kind: 'dma-block',
          chainedFromPrev: true,
          x: tToX(startT + sbDur + smDur + 0.16),
          y: yFor(cores[1], 'mte3'),
          w: uToW(stDur) - 4,
          h: hFor(cores[1]),
          title: `Store m,l + tpush`,
          subtitle: '2×H_TILE=16 · V2C',
          syncOut: 'V2C_PIPE',
          sourceLine: 294,
          debugTip: `先通过 tpush_to_aic(split=0) 将 BF16 exp [32,128] 写入 V2C Slot ${slot}，再分两段 [16,1] 写出 sparse_blk_mi / li。`,
        });

        const endT = startT + sbDur + smDur + stDur + 0.16;
        const endX = tToX(endT);
        groups.push({
          core: 'aiv0',
          stage: 'stats',
          hb,
          slot,
          x: gStartX - 4,
          y: cores[1].top + 7,
          w: endX - gStartX + 8,
          h: cores[1].height - 14,
          label: `HB${hb} · ${headRange} (32/32)`,
          syncIn: 'C2V_PIPE',
          syncOut: 'V2C_PIPE',
        });

        // AIV 1 companion handshake block (truth from 25_after_SplitVectorKernel.py L1985-1998)
        register({
          uid: `aiv1:companion:hb${hb}`,
          core: 'aiv1',
          pipe: 'vec',
          stage: 'stats',
          hb,
          slot,
          kind: 'dma-block',
          x: tToX(startT),
          y: yFor(cores[2], 'vec'),
          w: endX - gStartX - 4,
          h: hFor(cores[2]),
          title: `tpop / tfree / tpush · HB${hb}`,
          subtitle: 'valid_shape = [0, 0] · 伴随同步',
          sourceLine: 284,
          debugTip: '编译产物 25_after_SplitVectorKernel.py 核实：dual_aiv_dispatch=True 时 AIV 1 走 else 分支，所有 Tile 携带 valid_shape=[0,0]，仅参与 C2V/V2C 管道握手而不分摊 32 行计算。',
        });

        syncEdges.push({
          id: `sync:C2V:hb${hb}`,
          event: 'C2V_PIPE',
          slot,
          sourceCore: 'aic',
          from: { x: c2v.x, y: c2v.y },
          to: { x: gStartX + 8, y: cores[1].top + 10 },
          busY: highwayTop + 6 + slot * 12,
          color: EVENT_META.C2V_PIPE.color,
        });

        v2cReady.set(hb, {
          t: endT + 0.14,
          x: endX - 10,
          y: cores[1].top + 10,
        });
        aiv0T = endT + GAP_U + 0.14;
      }

      // Stage C: AIC PV Matmul for HB0 & HB1 (waits on V2C_PIPE, reuses same L1 KV Tile!)
      for (const hb of [0, 1]) {
        const slot = hb;
        const headRange = hb === 0 ? 'H0–31' : 'H32–63';
        const v2c = v2cReady.get(hb);
        const startT = Math.max(aicT, v2c.t);
        const startX = tToX(startT);

        syncEdges.push({
          id: `sync:V2C:hb${hb}`,
          event: 'V2C_PIPE',
          slot,
          sourceCore: 'aiv0',
          from: { x: v2c.x, y: v2c.y },
          to: { x: startX + 8, y: cores[0].top + cores[0].height - 8 },
          busY: highwayTop + 28 + slot * 10,
          color: EVENT_META.V2C_PIPE.color,
        });

        aicT = startT;
        for (let k = 0; k < 4; k++) {
          register({
            uid: `aic:pv:hb${hb}:k${k}`,
            core: 'aic',
            pipe: 'cube',
            stage: 'pv',
            hb,
            slot,
            kind: 'op-pill',
            icon: 'matmul',
            chainedFromPrev: k > 0,
            x: tToX(aicT),
            y: yFor(cores[0], 'cube'),
            w: uToW(0.92) - 4,
            h: hFor(cores[0]),
            title: `PV K${k}`,
            subtitle: k === 0 ? 'matmul' : 'matmul_acc',
            sourceLine: 295,
            debugTip: `AutoTileMatmulL0 将 K=128 拆为 4 段 32：tpop_from_aiv 取出 exp BF16 [32,128] × 共享 L1 V [128,512]，K${k} 累加至 FP32 [32,512]。`,
          });
          aicT += 0.98;
        }

        register({
          uid: `aic:store-o:hb${hb}`,
          core: 'aic',
          pipe: 'fix',
          stage: 'write',
          hb,
          slot,
          kind: 'dma-block',
          chainedFromPrev: true,
          x: tToX(aicT),
          y: yFor(cores[0], 'fix'),
          w: uToW(1.15) - 4,
          h: hFor(cores[0]),
          title: `Store O · HB${hb}`,
          subtitle: '2×[16, 512] FP32',
          sourceLine: 297,
          debugTip: `tfree_to_aiv 释放 V2C Slot ${slot} 后，将 Partial O [32,512] 切为两段 [16,512] 写回 sparse_blk_oi。`,
        });
        aicT += 1.22;
        const endX = tToX(aicT - 0.06);
        groups.push({
          core: 'aic',
          stage: 'pv',
          hb,
          slot,
          x: startX - 5,
          y: cores[0].top + 8,
          w: endX - startX + 10,
          h: cores[0].height - 16,
          label: `PV · HB${hb} (${headRange}) · V2C`,
          syncIn: 'V2C_PIPE',
        });
        if (hb === 0) {
          reuseArcs.push({
            id: 'reuse:l1-kv',
            slot: 0,
            fromX: kvReuseOriginX,
            toX: startX + 26,
            y: cores[0].top - 6,
            label: 'L1 KV [128,512] 复用（HB0/HB1 QK & PV 共用）',
            color: '#F2C45F',
          });
        }
        aicT += GAP_U + 0.14;
      }
    }

    const maxT = Math.max(aicT, aiv0T) + 0.6;
    return {
      width: tToX(maxT) + 48,
      height: totalHeight,
      labelW,
      xOrigin,
      maxT,
      cores,
      blocks,
      groups,
      syncEdges,
      reuseArcs,
    };
  }

  // The device trace records whole core intervals across all iterations.
  // Project the compiler schedule into that interval, never label it as a
  // per-instruction sample. K segments and the softmax split are estimates.
  function projectRuntime(layout, item, detail, rank) {
    const ranks = global.PTO_CSA_QK_RUNTIME_TRACE?.ranks;
    const group = (ranks?.[rank] || ranks?.[0])?.groups?.find(g => g.workMix?.logicalLane === detail.block);
    if (!group) return;
    const cores = [group.aic, group.aiv0, group.aiv1];
    const origin = Math.min(...cores.map(c => c.startUs));
    const span = Math.max(...cores.map(c => c.endUs)) - origin;
    const logical = global.PtoCsaQkPipelineInstance.getLogicalSchedule(item, detail);
    const events = new Map(logical.events.map(e => [e.uid, e]));
    const times = new Map();
    function put(uid, start, duration) {
      times.set(uid, {start, duration, end:start + duration});
    }
    function copy(uid, source = uid) {
      const e = events.get(source);
      put(uid, e.start, e.duration);
    }
    if (item.valid) {
      copy('aic:gather-kv');
      for (const hb of [0, 1]) {
        const suffix = ':hb' + hb;
        copy('aic:mte2-q' + suffix, 'aic:load-q' + suffix);
        for (const op of ['qk','pv']) {
          const first = events.get('aic:' + op + suffix + ':k0');
          const last = events.get('aic:' + op + suffix + ':k3');
          put('aic:cube-' + op + suffix, first.start, last.start + last.duration - first.start);
        }
        const qk = times.get('aic:cube-qk' + suffix);
        const bias = events.get('aiv0:bias' + suffix);
        const softmax = events.get('aiv0:sm' + suffix);
        const store = events.get('aiv0:store-ml' + suffix);
        put('aic:fix-c2v' + suffix, qk.end, .16);
        for (const lane of ['aiv0','aiv1']) {
          put(lane + (lane === 'aiv0' ? ':mte2-pop' : ':mte2') + suffix, bias.start, .22);
          put(lane + (lane === 'aiv0' ? ':mte3-push' : ':mte3') + suffix, store.start, .32);
        }
        put('aiv0:score' + suffix, bias.start + .22, bias.duration - .22);
        ['row-max','exp','row-sum','cast'].forEach((op,i) =>
          put('aiv0:' + op + suffix, softmax.start + i * softmax.duration / 4, softmax.duration / 4));
        put('aiv0:store-ml' + suffix, store.start + .32, store.duration - .32);
        put('aic:mte2-pv' + suffix, times.get('aic:cube-pv' + suffix).start - .28, .28);
        copy('aic:fix-o' + suffix, 'aic:store-o' + suffix);
      }
    } else {
      const first = events.get('aiv0:neutral:0'), last = events.get('aiv0:neutral:3');
      put('aiv0:neutral', first.start, last.start + last.duration - first.start);
    }
    const scale = (layout.width - layout.xOrigin - 24) / span;
    const anchor = item.valid ? group.aic : group.aiv0;
    const offset = anchor.startUs + anchor.setupUs - origin;
    const unit = (anchor.endUs - origin - offset) / logical.span;
    for (const b of layout.blocks) {
      const time = times.get(b.uid);
      const start = offset + time.start * unit, end = offset + time.end * unit;
      b.runtime = { x:layout.xOrigin + start * scale, w:(end - start) * scale,
        tip:`${b.title} · ${b.subtitle}\n按核组跨度推算 ${start.toFixed(2)}–${end.toFixed(2)} μs · ${(end-start).toFixed(2)} μs` };
    }
    layout.trace = {span, scale, group:group.group};
    if (item.valid) {
      const firstPop = layout.blocks.find(b => b.uid === 'aiv0:mte2-pop:hb0');
      const left = layout.xOrigin + (group.aiv0.startUs - origin + group.aiv0.setupUs) * scale;
      layout.wait = {x:left, w:firstPop.runtime.x - left - 6, y:firstPop.y, h:firstPop.h};
    }
  }

  function reusePath(x, end, y) {
    return global.PtoStoryPipeline
      ? `M ${x} ${y} V ${y-12} H ${end} V ${y}`
      : `M ${x} ${y} C ${x} ${y-22}, ${end} ${y-22}, ${end} ${y}`;
  }

  function renderSvg(layout, selection) {
    const { width, height, labelW, xOrigin, maxT, cores, blocks, groups, syncEdges, reuseArcs } = layout;
    function axis(runtime) {
      const trace = layout.trace;
      const step = runtime ? (width < 900 ? 200 : trace.span > 600 ? 100 : 50) : 1;
      const marks = [], grid = [];
      for (let t = 0; t <= (runtime ? trace.span : maxT); t += step) {
        const x = t * (runtime ? trace.scale : UNIT_W);
        marks.push(`<span class="viz2-pi-axis__mark" style="left:${x}px">${runtime ? t + ' μs' : 'u' + t}</span>`);
        grid.push(`<i class="viz2-pi-gridline" style="left:${x+xOrigin}px;top:${HEADER_H-12}px;height:${height-HEADER_H+14}px"></i>`);
      }
      const title = runtime ? `核组 ${trace.group} 实测跨度 ${trace.span.toFixed(2)} μs · 单项流程按比例展开，算子时间为推算值` : '逻辑步 →';
      return `<div data-time-axis="${runtime ? 'runtime' : 'static'}"><div class="viz2-pi-axis" style="left:${xOrigin}px;width:${width-xOrigin-24}px">
        <div class="viz2-pi-axis__title">${title}</div>${marks.join('')}</div>${grid.join('')}</div>`;
    }
    const axisHtml = axis(false) + (layout.trace ? axis(true) : '');

    const lanesHtml = cores.map(core => {
      const pipeRail = core.pipes.length
        ? `<div class="viz2-pi-pipe-rail">${core.pipes.map(p =>
            `<div class="viz2-pi-pipe-rail__item" style="top:${p.top - core.top}px;height:${p.height}px"><b>${esc(p.label)}</b><small>${esc(p.desc)}</small></div>`
          ).join('')}</div>`
        : '';
      const subpipes = core.pipes.map(p =>
        `<div class="viz2-pi-subpipe" style="top:${p.top - core.top}px;height:${p.height}px"></div>`
      ).join('');
      const badgeCls = core.id === 'aiv1' ? 'viz2-pi-core-badge is-imbalance' : 'viz2-pi-core-badge';
      return `<div class="viz2-pi-core-row" data-core="${core.id}" style="top:${core.top}px;height:${core.height}px;width:${width - 16}px">
        <div class="viz2-pi-core-label" style="width:${labelW}px">
          <div class="viz2-pi-core-main">
            <div class="viz2-pi-core-title"><strong>${esc(core.title)}</strong><span class="${badgeCls}">${esc(core.badge)}</span></div>
            <small>${esc(core.subtitle)}</small>
          </div>
          ${pipeRail}
        </div>
        <div class="viz2-pi-core-track">${subpipes}</div>
      </div>`;
    }).join('');

    const groupsHtml = groups.map(g => {
      const slotStyle = `--slot-color:var(--intra-slot-${(g.slot ?? 0) % 3})`;
      return `<div class="viz2-pi-stage-frame" style="left:${g.x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px;${slotStyle}">
        <div class="viz2-pi-stage-frame__head">
          <span>${esc(g.label)}</span>
          <span class="viz2-pi-slot-tag" style="${slotStyle}">Slot ${g.slot ?? 0}</span>
        </div>
      </div>`;
    }).join('');

    const selectedUid = selection?.kind === 'block' ? selection.uid : null;
    const selectedSync = selection?.kind === 'sync' ? selection.id : null;

    const blocksHtml = blocks.map(b => {
      const isSelected = selectedUid === b.uid;
      const cls = [
        'viz2-pi-event',
        b.kind === 'op-pill' ? 'viz2-pi-event--op' : 'viz2-pi-event--dma',
        isSelected ? 'is-selected' : '',
        b.core === 'aiv1' ? 'is-tail' : '',
      ].filter(Boolean).join(' ');
      const dot = b.syncOut && EVENT_META[b.syncOut]
        ? `<i class="viz2-pi-ev-dot" style="--ev-color:${EVENT_META[b.syncOut].color}"></i>`
        : '';
      return `<button type="button" class="${cls}" data-csa-pi-uid="${esc(b.uid)}" data-graph-symbol="${esc(b.symbol)}" data-pipe="${esc(b.pipe || '')}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px" title="${esc(b.debugTip)}">
        ${global.PtoStoryPipeline && b.kind==='op-pill' ? '<span class="story-op"></span>' : `<span class="viz2-pi-event__head">${b.icon ? opIcon(b.icon) : ''}<b>${esc(b.title)}</b>${dot}</span>
        <small>${esc(b.subtitle)}</small>`}
        ${b.pipe === 'cube' && !global.PtoStoryPipeline ? '<span class="qk-segments" aria-hidden="true"><i>K0</i><i>K1</i><i>K2</i><i>K3</i></span>' : ''}
      </button>`;
    }).join('');

    let syncSvg = '';
    if (syncEdges.length) {
      const paths = syncEdges.map(edge => {
        const active = selectedSync === edge.id;
        const d = `M ${edge.from.x} ${edge.from.y} V ${edge.busY} H ${edge.to.x} V ${edge.to.y}`;
        return `<g class="viz2-pi-sync-layer" data-csa-pi-sync="${esc(edge.id)}" style="pointer-events:auto;cursor:pointer">
          <path d="${d}" fill="none" stroke="transparent" stroke-width="12"/>
          <path class="viz2-pi-sync-arc${active ? ' is-related' : ''}" d="${d}" stroke="${edge.color}" marker-end="url(#csa-pi-arrow-${edge.event})"/>
          <circle cx="${edge.from.x}" cy="${edge.from.y}" r="3.5" fill="${edge.color}"/>
        </g>`;
      }).join('');
      syncSvg = `<svg class="viz2-pi-overlay" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        <defs>
          <marker id="csa-pi-arrow-C2V_PIPE" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#80B7F7"/></marker>
          <marker id="csa-pi-arrow-V2C_PIPE" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#9EF04B"/></marker>
        </defs>
        ${paths}
      </svg>`;
    }

    let reuseSvg = '';
    if (reuseArcs.length) {
      const arcs = reuseArcs.map(arc => {
        const midX = (arc.fromX + arc.toX) / 2;
        const topY = arc.y - 22;
        const d = reusePath(arc.fromX, arc.toX, arc.y);
        return `<g class="viz2-pi-reuse-layer" style="--slot-color:${arc.color}">
          <path class="viz2-pi-reuse-arc" d="${d}"/>
          <text x="${midX}" y="${topY - 4}" text-anchor="middle" fill="${arc.color}" font-size="11">${esc(arc.label)}</text>
        </g>`;
      }).join('');
      reuseSvg = `<svg class="viz2-pi-overlay" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${arcs}</svg>`;
    }

    const wait = layout.wait;
    const waitHtml = wait?.w > 120
      ? `<span class="qk-wait" style="left:${wait.x}px;top:${wait.y}px;width:${wait.w}px;height:${wait.h}px">wait qk_raw</span>`
      : '';
    return `${axisHtml}${lanesHtml}${groupsHtml}${waitHtml}${blocksHtml}${syncSvg}${reuseSvg}`;
  }

  function inspectorHtml(selection, layout, item, detail) {
    if (!selection) return '';
    if (selection.kind === 'sync') {
      const edge = layout.syncEdges.find(e => e.id === selection.id);
      const meta = edge ? EVENT_META[edge.event] : null;
      if (!meta) return '';
      return `<header class="pto-ide-frame__pane-header">
        <div><b>${esc(meta.name)}</b><small>Slot ${edge.slot} · 跨核环形管道</small></div>
        <button class="btn btn-ghost btn-sm" data-csa-pi-close aria-label="关闭详情">×</button>
      </header>
      <div class="pto-ide-frame__pane-body">
        <p>${esc(meta.debugTip)}</p>
        <dl class="viz2-pi-dl">
          <dt>Producer</dt><dd>${esc(meta.producerCore)} · ${esc(meta.producerPipe)}</dd>
          <dt>Consumer</dt><dd>${esc(meta.consumerCore)} · ${esc(meta.consumerPipe)}</dd>
          <dt>Pipe Buffer</dt><dd>${esc(meta.buffer)}</dd>
          <dt>编译依据</dt><dd>25_after_SplitVectorKernel.py · dir_mask=3, slot_num=2</dd>
        </dl>
        <button type="button" class="btn btn-ghost btn-sm" data-csa-pi-source="${SUB_FILE}:${meta.lineSet}:${meta.lineWait}">查看源码 · ${SUB_FILE} L${meta.lineSet}–${meta.lineWait} ↗</button>
      </div>`;
    }
    const block = layout.blocks.find(b => b.uid === selection.uid);
    if (!block) return '';
    const ref = measuredRef();
    const measuredLine = ref.aic
      ? `整核 24 组实测：AIC 中位 ${ref.aic.medDurUs} µs（最大 ${ref.aic.maxDurUs} µs） · AIV 中位 ${ref.aiv?.medDurUs ?? '—'} µs`
      : '无实测数据';
    return `<header class="pto-ide-frame__pane-header">
      <div><b>${esc(block.title)}</b><small>${esc(block.core.toUpperCase())} · Work Item ${item.id} · Q${item.token} / SB${item.sparseBlock}</small></div>
      <button class="btn btn-ghost btn-sm" data-csa-pi-close aria-label="关闭详情">×</button>
    </header>
    <div class="pto-ide-frame__pane-body">
      <p>${esc(block.debugTip)}</p>
      <dl class="viz2-pi-dl">
        <dt>硬件单元</dt><dd>${esc(block.core.toUpperCase())}${block.pipe ? ' · ' + esc(block.pipe.toUpperCase()) : ''}</dd>
        <dt>管道槽位</dt><dd>Slot ${block.slot ?? 0}${block.hb != null ? ` · Head Batch ${block.hb}` : ''}</dd>
        <dt>队列位置</dt><dd>qk_order[${detail.queuePosition}] · Lane ${detail.block} · Iter ${detail.iteration}</dd>
        <dt>DFX 实测参考</dt><dd>${esc(measuredLine)}</dd>
      </dl>
      ${block.sourceLine ? `<button type="button" class="btn btn-ghost btn-sm" data-csa-pi-source="${SUB_FILE}:${Math.max(1, block.sourceLine - 2)}:${block.sourceLine + 12}">查看源码 · ${SUB_FILE} L${block.sourceLine} ↗</button>` : ''}
    </div>`;
  }

  function mount(host, options) {
    let currentItem = null;
    let kvMode = false;
    let currentDetail = null;
    let layout = null;
    let selection = null;
    let cam = { x: 16, y: 12, scale: 0.85 };
    let drag = null;
    let runtime = !!options.runtime, progress = runtime ? 1 : 0;
    let frame = 0, clock = null, hovered = null;
    let nodes, axes, edges, reuse, wait;


    host.innerHTML = `<div class="viz2-pipeline-instance csa-qp-instance">
      <div class="viz2-pi-viewport" tabindex="0">
        <div class="viz2-pi-scene" data-csa-pi-scene></div>
        ${global.PtoStoryPipeline ? global.PtoStoryGraph.zoomDock('pipeline') : `<div class="viz2-pi-tools csa-qp-footer-tools">
          <button type="button" class="btn btn-ghost btn-sm" data-csa-pi-zoom="0.85" aria-label="缩小">−</button>
          <output data-csa-pi-scale>85%</output>
          <button type="button" class="btn btn-ghost btn-sm" data-csa-pi-zoom="1.18" aria-label="放大">＋</button>
          <button type="button" class="btn btn-ghost btn-sm" data-csa-pi-fit>适应</button>
        </div>`}
      </div>
      <aside class="pto-ide-frame__pane viz2-pi-inspector" data-csa-pi-inspector hidden></aside>
    </div>`;

    const story = global.PtoStoryPipeline?.mount(host, options.stepper);
    if (!story && options.stepper) host.querySelector('.viz2-pi-tools').prepend(options.stepper);
    const instance = host.querySelector('.viz2-pipeline-instance');
    const viewport = host.querySelector('.viz2-pi-viewport');
    const scene = host.querySelector('[data-csa-pi-scene]');
    const scaleOut = host.querySelector('[data-csa-pi-scale]');
    const inspector = host.querySelector('[data-csa-pi-inspector]');

    function applyCamera() {
      scene.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.scale})`;
      story?.scale(scene, nodes, cam.scale);
      scaleOut.textContent = `${Math.round(cam.scale * 100)}%`;
    }

    const minScale = 0.08;
    function zoomAt(factor, x, y) {
      const next = Math.max(minScale, Math.min(2.4, cam.scale * factor));
      const ratio = next / cam.scale;
      cam.x = x - (x - cam.x) * ratio;
      cam.y = y - (y - cam.y) * ratio;
      cam.scale = next;
      applyCamera();
    }

    function fit() {
      if (!layout || !viewport.clientWidth || !viewport.clientHeight) return;
      // Short split views fit beside the floating toolbar, taller views fit above it.
      const compact = viewport.clientHeight < 220;
      const tools = viewport.querySelector('.viz2-pi-tools');
      const left = 14;
      const top = 12;
      const right = compact ? tools.offsetWidth + 32 : 14;
      const bottom = compact ? 6 : tools.offsetHeight + 24;
      const width = viewport.clientWidth - left - right;
      const height = viewport.clientHeight - top - bottom;
      const s = Math.max(minScale, Math.min(1.15, width / layout.width, height / layout.height));
      cam = {
        scale: s,
        x: Math.round(left + (width - layout.width * s) / 2),
        y: top,
      };
      applyCamera();
    }

    function bindTimeline() {
      nodes = new Map(layout.blocks.map(b => [b.uid, {
        block:b, el:scene.querySelector(`[data-csa-pi-uid="${b.uid}"]`)
      }]));
      axes = scene.querySelectorAll('[data-time-axis]');
      wait = scene.querySelector('.qk-wait');
      edges = layout.syncEdges.map(edge => {
        const el = scene.querySelector(`[data-csa-pi-sync="${edge.id}"]`);
        return {edge, el, paths:el.querySelectorAll('path'), dot:el.querySelector('circle')};
      });
      const layer = scene.querySelector('.viz2-pi-reuse-layer');
      reuse = layer && {path:layer.querySelector('path'), text:layer.querySelector('text')};
    }

    // One interpolation drives card bounds, both ends of every edge and the arc.
    // The camera and the rail DOM stay untouched, including during reversals.
    function paintTimeline(t) {
      progress = t;
      const mix = (a,b) => a + (b-a)*t;
      axes.forEach((el,i) => {
        el.style.opacity = i ? t : 1-t;
        el.setAttribute('aria-hidden',String(Boolean(i) !== runtime));
      });
      if (wait) wait.style.width = Math.max(0, mix(0,layout.wait.w,t)) + 'px';
      scene.style.setProperty('--qk-time', t);
      for (const n of nodes.values()) {
        const b = n.block, target = b.runtime || b;
        n.x = mix(b.x,target.x);
        n.w = mix(b.w,target.w);
        n.el.style.left = n.x + 'px';
        n.el.style.width = n.w + 'px';
        n.el.classList.toggle('is-short', t > 0 && n.w < 98);
        if (!story && b.pipe === 'cube') n.el.classList.toggle('show-k', n.w >= 180);
        if (story && t > 0 && t < 1) story.paintEvent(n, cam.scale);
        n.el.classList.toggle('is-narrow', t > 0 && n.w < 44);
      }
      for (const {edge,paths,dot} of edges) {
        const a = nodes.get(edge.fromUid), b = nodes.get(edge.toUid);
        // Route the first return through the gutter before HB1 Vector.
        const cast = nodes.get('aiv0:cast:hb0')?.block;
        const origin = edge.event === 'V2C_PIPE' && edge.slot === 0
          ? cast.x + cast.w + 5 : edge.from.x;
        const target = a.block.runtime;
        const x = target ? mix(origin, target.x + target.w - Math.min(10,target.w/2)) : origin;
        const end = b.x + Math.min(10,b.w/2);
        const d = `M ${x} ${edge.from.y} V ${edge.busY} H ${end} V ${edge.to.y}`;
        paths.forEach(path => path.setAttribute('d',d));
        dot.setAttribute('cx',x);
      }
      if (story && (t === 0 || t === 1)) story.scale(scene, nodes, cam.scale, true);
      if (reuse) {
        const a = nodes.get('aic:gather-kv'), b = nodes.get('aic:mte2-pv:hb0');
        const x = a.x + a.w/2, end = b.x + b.w/2, y = layout.reuseArcs[0].y;
        reuse.path.setAttribute('d',reusePath(x, end, y));
        reuse.text.setAttribute('x',(x+end)/2);
      }
    }

    function highlight() {
      const selected = selection?.uid || edges.find(e => e.edge.id === selection?.id)?.edge.fromUid;
      const active = nodes.get(hovered || selected)?.block;
      story?.describe(nodes.get(hovered), runtime, layout.trace);
      // m/l is a side output of the reductions, independent of PV and O.
      const statsStore = b => b.families?.includes('mi');
      const outputBranch = b => b.stage === 'pv' || b.families?.includes('oi') || b.syncOut === 'V2C_PIPE';
      const related = b => !!active && (b.hb == null || active.hb == null || active.hb === b.hb)
        && !(statsStore(active) && outputBranch(b)) && !(statsStore(b) && outputBranch(active));
      for (const {block,el} of nodes.values()) {
        el.classList.toggle('is-selected',block.uid === selected);
        if (story) el.setAttribute('aria-pressed',String(block.uid === selected));
        el.classList.toggle('is-linked',related(block));
      }
      for (const {el,edge} of edges) {
        el.classList.toggle('is-linked', related(nodes.get(edge.fromUid).block));
      }
      scene.classList.toggle('has-qk-chain',!!active);
    }
    function hover(event) {
      const uid = event.target.closest('[data-csa-pi-uid]')?.dataset.csaPiUid;
      if (uid !== hovered) { hovered = uid; highlight(); }
    }
    scene.addEventListener('pointerover',hover);
    scene.addEventListener('focusin',hover);
    function clearHover(){hovered = null; highlight();}
    scene.addEventListener('pointerleave',clearHover);
    scene.addEventListener('focusout',clearHover);

    function stopMorph() {
      cancelAnimationFrame(frame);
      clock?.cancel();
      clock = null;
    }
    function setRuntime(next, animate = true) {
      stopMorph();
      runtime = next && !!layout.trace;
      scene.classList.toggle('is-runtime',runtime);
      if (story) highlight();
      for (const {block,el} of nodes.values()) {
        const label = runtime ? block.runtime.tip : block.title + ' · ' + (story ? block.subtitle + ' · ' : '') + block.debugTip;
        el.setAttribute('aria-label',label);
        if (story) {
          el.removeAttribute('title');
          if (block.transfer) el.style.setProperty('--transfer-color', EVENT_META[block.transfer].color);
        } else el.title = label;
      }
      if (animate && (selection || kvMode)) tensorStage.refresh();
      const start = progress, end = runtime ? 1 : 0;
      if (!animate || start === end || global.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        paintTimeline(end);
        return;
      }
      clock = scene.animate([{},{}], {duration:390, easing:'cubic-bezier(.22,1,.36,1)', fill:'both'});
      function tick() {
        const t = clock.effect.getComputedTiming().progress ?? 0;
        paintTimeline(start + (end-start)*t);
        if (clock.playState === 'finished') { paintTimeline(end); stopMorph(); }
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }

    // The tensor drawer changes the clipping area, not the camera. Observe
    // the outer canvas so opening it also preserves manual pan and zoom.
    const viewportObserver = new ResizeObserver(fit);
    viewportObserver.observe(instance);

    const tensorStage=global.PtoCsaTensorStage.mount(instance, {
      getLens:()=>runtime ? 'runtime' : 'static', onRuntime:options.onRuntime,
      onClose(){kvMode=false;selection=null;highlight();}, onSelectBlock:sb=>options.onSelectBlock?.(sb),
    });
    function syncInspector() {
      inspector.hidden=true;
      highlight();
      let block=selection?.kind==='block'?layout?.blocks.find(b=>b.uid===selection.uid):null;
      if(selection?.kind==='sync'){
        const edge=layout?.syncEdges.find(e=>e.id===selection.id);
        block=layout?.blocks.find(b=>b.uid===edge?.fromUid);
      }
      scene.querySelectorAll('[data-csa-pi-uid]').forEach(e=>e.classList.toggle('tensor-anchor',e.dataset.csaPiUid===block?.uid));
      if(kvMode)tensorStage.open({uid:'aic:kv-l1',title:'qk_kv'},currentItem);else if(block)tensorStage.open(block,currentItem);else tensorStage.close();
    }

    function redraw(refit = false) {
      if (!currentItem || !currentDetail) return;
      layout = buildLayout(currentItem, currentDetail, { pipe: true });
      projectRuntime(layout, currentItem, currentDetail, options.rank);
      scene.style.width = `${layout.width}px`;
      scene.style.height = `${layout.height}px`;
      scene.innerHTML = renderSvg(layout, selection);
      global.PtoCsaTensorLoops.decorate(scene,layout.blocks);
      bindTimeline();
      setRuntime(runtime, false);
      syncInspector();
      if (refit) requestAnimationFrame(fit);
      else applyCamera();
    }

    host.addEventListener('click', event => {
      if (event.target.closest('.viz2-pi-tools') && !event.target.closest('[data-csa-pi-zoom],[data-csa-pi-fit]')) return;
      if(event.target.closest('[data-csa-pi-uid],[data-csa-pi-sync]'))kvMode=false;
      const zoomBtn = event.target.closest('[data-csa-pi-zoom]');
      if (zoomBtn) {
        zoomAt(Number(zoomBtn.dataset.csaPiZoom), viewport.clientWidth / 2, viewport.clientHeight / 2);
        return;
      }
      if (event.target.closest('[data-csa-pi-fit]')) {
        fit();
        return;
      }
      if (event.target.closest('[data-csa-pi-close]')) {
        selection = null;
        syncInspector();
        return;
      }
      const srcBtn = event.target.closest('[data-csa-pi-source]');
      if (srcBtn) {
        const [file, a, z] = srcBtn.dataset.csaPiSource.split(':');
        options.onSource?.(file, Number(a), Number(z));
        return;
      }
      const blk = event.target.closest('[data-csa-pi-uid]');
      if (blk) {
        const uid = blk.dataset.csaPiUid;
        selection = selection?.uid === uid ? null : { kind: 'block', uid };
        syncInspector();
        return;
      }

      const syncEl = event.target.closest('[data-csa-pi-sync]');
      if (syncEl) {
        const id = syncEl.dataset.csaPiSync;
        selection = selection?.id === id ? null : { kind: 'sync', id };
        syncInspector();
      } else if (!moved && (selection || kvMode) && event.target.closest('.viz2-pi-viewport') &&
                 !event.target.closest('[data-tensor-loop]')) {
        tensorStage.close();
      }
    });

    let moved = false;
    viewport.addEventListener('pointerdown', event => {
      moved = false;
      if (event.button !== 0 || event.target.closest('button,[data-csa-pi-sync],[data-tensor-loop],.viz2-pi-tools')) return;
      drag = { x: event.clientX, y: event.clientY, camX: cam.x, camY: cam.y, pid: event.pointerId };
      viewport.setPointerCapture(event.pointerId);
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag || drag.pid !== event.pointerId) return;
      if (!moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 3) return;
      moved = true;
      cam.x = drag.camX + (event.clientX - drag.x);
      cam.y = drag.camY + (event.clientY - drag.y);
      applyCamera();
    });
    const endDrag = () => { drag = null; };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
    viewport.addEventListener('dblclick', event => {
      if (!moved && !event.target.closest('button,[data-csa-pi-sync],[data-tensor-loop],.viz2-pi-tools')) fit();
    });
    viewport.addEventListener('wheel', event => {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1;
      const delta = -event.deltaY * unit * (event.ctrlKey ? 0.01 : 0.002);
      zoomAt(Math.exp(Math.max(-0.25, Math.min(0.25, delta))), event.clientX - rect.left, event.clientY - rect.top);
    }, { passive: false });

    return {
      update(item, detail) {
        const changed = !currentItem || currentItem.id !== item.id || currentItem.valid !== item.valid;
        currentItem = item;
        currentDetail = detail;
        if (changed) selection = null;
        redraw(true);
      },
      openKv(){kvMode=true;selection={kind:'block',uid:'aic:gather-kv'};syncInspector();},
      setRuntime,
      destroy(){viewportObserver.disconnect();stopMorph();tensorStage.destroy();},
      fit,
    };
  }

  global.PtoCsaQkPipelineInstance = Object.freeze({ mount, getLogicalSchedule(item, detail, options) {
    // `pipes` keeps each event on its real sub-pipe (MTE2 / Cube / FIX / Vector / MTE3),
    // so the outer 9-rail miniature follows the same phases as the in-core view.
    const showPipes = !!options?.pipes;
    const layout = buildLayout(item, detail, {pipe:showPipes});
    const pipeCode = {cube:'M',vec:'V',mte2:'MTE2',mte3:'MTE3',fix:'FIX'};
    return {span:layout.maxT, events:layout.blocks.filter(b=>b.stage!=='mask').map(b=>({
      start:(b.x-layout.xOrigin)/UNIT_W, duration:b.w/UNIT_W,
      core:b.core, pipe:!showPipes&&b.core==='aiv1'?'SYNC':(pipeCode[b.pipe]||b.pipe),
      name:b.title, hb:b.hb, slot:b.slot, uid:b.uid
    }))};
  } });
})(window);
