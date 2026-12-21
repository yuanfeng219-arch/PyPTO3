(() => {
  const button = get("precision-mode");
  if (!button) return;
  const scene = get("scene");
  const overlay = el("g", { id: "precision-layer-bars" });
  scene.append(overlay);
  const summaryEl = document.createElement("div");
  summaryEl.id = "precision-summary";
  summaryEl.className = "prec-summary";
  summaryEl.hidden = true;
  summaryEl.setAttribute("aria-label", "精度统计与异常列表");
  get("identity")?.append(summaryEl);

  const TOTAL_LAYERS = 43;
  const DEFAULT_ROOT_LAYER = 30; // L30 is CSA (even index in deepseekRatios)
  const PRESETS = {
    strict: { cos: 0.9997, rel: 1e-3, label: "严格" },
    std: { cos: 0.999, rel: 1e-2, label: "标准" },
    loose: { cos: 0.992, rel: 5e-2, label: "宽松" },
  };

  // Compatibility gate (5 elements extracted from precision-debugger)
  const COMPAT = [
    { k: "input", label: "输入 input", ok: true, detail: "同一 batch/seq · md5 a1b2c3", badDetail: "md5 失配 (a1b2c3 vs 9f8e7d) · 输入不同则逐层 diff 无意义" },
    { k: "weight", label: "权重 weight", ok: true, detail: "safetensors sha 3c4d5e 一致", badDetail: "权重 sha 失配 · 属权重加载/转换问题，非精度 bug" },
    { k: "config", label: "配置 config", ok: true, detail: "rope_theta / eps / head_dim 一致", badDetail: "rope_theta 不一致 (1e6 vs 5e5) · 混入无关配置差异" },
    { k: "seed", label: "随机种子 seed", ok: true, detail: "seed=42 · deterministic 开", badDetail: "seed 失配 (42 vs 1234) · 随机噪声冒充精度误差" },
    { k: "version", label: "版本 version", ok: true, detail: "PyPTO / CANN commit 已对齐", badDetail: "算子库版本不一致 · 实现差异非目标 bug" },
  ];

  // Operator micro-graph (extracted from precision-debugger OPDRILL.attention_core)
  const MICRO_GRAPH = {
    title: "Sparse FlashAttention · QK-PV online-softmax",
    root: "sm",
    nodes: {
      q:     { type: "incast", op: "query",      sym: "q_rope",        mt: "L1",  mag: 3171, anom: null,   l: 12,  t: 18 },
      k:     { type: "incast", op: "key",        sym: "k_nope",        mt: "L1",  mag: 3172, anom: null,   l: 12,  t: 112 },
      v:     { type: "incast", op: "value",      sym: "v_in",          mt: "L1",  mag: 3173, anom: null,   l: 12,  t: 206 },
      idx:   { type: "op",     op: "OP_GATHER",  sym: "dsa_topk_idx",  mt: "L0A", mag: 3174, anom: null,   l: 184, t: 38 },
      qk:    { type: "op",     op: "OP_BMM",     sym: "qk_scores",     mt: "L0C", mag: 3175, anom: null,   l: 184, t: 132 },
      scale: { type: "op",     op: "OP_MUL",     sym: "scaled_masked", mt: "UB",  mag: 3176, anom: null,   l: 184, t: 226 },
      sm:    { type: "op",     op: "OP_SOFTMAX", sym: "row_sum_bf16",  mt: "UB",  mag: 3182, anom: "crit", l: 356, t: 132 },
      pv:    { type: "op",     op: "OP_BMM",     sym: "attn_ctx",      mt: "L0C", mag: 3184, anom: "high", l: 528, t: 132 },
      out:   { type: "outcast",op: "OUTCAST",    sym: "attn_out",      mt: "L1",  mag: 3186, anom: "high", l: 696, t: 132 },
    },
    edges: [
      ["q", "qk"], ["k", "idx"], ["idx", "qk"], ["qk", "scale"],
      ["scale", "sm"], ["v", "pv"], ["sm", "pv"], ["pv", "out"],
    ],
  };
  const MT_COLOR = { L1: "#4d88ff", L0A: "#a855f7", L0C: "#14b8a6", UB: "#ffab3d" };

  // 16-Rank cosine at first-bad CSA layer (Rank 4 hits first-bad; others stay within threshold)
  const RANK_METRICS = [
    { cos: 0.99992, rel: 0.0011, maxAbs: 0.0032 },
    { cos: 0.99989, rel: 0.0014, maxAbs: 0.0039 },
    { cos: 0.99991, rel: 0.0012, maxAbs: 0.0034 },
    { cos: 0.99986, rel: 0.0018, maxAbs: 0.0046 },
    { cos: 0.99120, rel: 0.0485, maxAbs: 0.1420 }, // Rank 4: first-bad
    { cos: 0.99988, rel: 0.0015, maxAbs: 0.0041 },
    { cos: 0.99990, rel: 0.0013, maxAbs: 0.0036 },
    { cos: 0.99987, rel: 0.0016, maxAbs: 0.0043 },
    { cos: 0.99991, rel: 0.0012, maxAbs: 0.0035 },
    { cos: 0.99988, rel: 0.0015, maxAbs: 0.0040 },
    { cos: 0.99990, rel: 0.0013, maxAbs: 0.0037 },
    { cos: 0.99987, rel: 0.0016, maxAbs: 0.0042 },
    { cos: 0.99992, rel: 0.0011, maxAbs: 0.0033 },
    { cos: 0.99989, rel: 0.0014, maxAbs: 0.0038 },
    { cos: 0.99986, rel: 0.0017, maxAbs: 0.0045 },
    { cos: 0.99990, rel: 0.0013, maxAbs: 0.0036 },
  ];

  // Golden baseline options: default to PyTorch Eager / native torch_npu, switchable to GPU A100
  const BASELINES = {
    npu_eager: {
      id: "npu_eager",
      short: "torch_npu",
      full: "PyTorch Eager / 原生 torch_npu",
      cand: "PyPTO 融合算子",
      legendGold: "torch_npu Golden (绿)",
      legendCand: "PyPTO Cand (蓝框)",
      goldCol: "原生 torch_npu",
      compatTitle: "可比性前置门禁（PyPTO 融合 vs 原生 torch_npu）",
      versionDetail: "PyPTO / CANN / torch_npu 版本与 commit 已对齐",
      layerNoise: 0.000003,
      rootCos: 0.9946,
      opCos: 0.9918,
      opRel: "4.62%",
    },
    gpu_a100: {
      id: "gpu_a100",
      short: "GPU A100",
      full: "GPU A100 (fp32 参考)",
      cand: "昇腾 910B (PyPTO)",
      legendGold: "A100 fp32 Golden (绿)",
      legendCand: "910B Cand (蓝框)",
      goldCol: "GPU A100 fp32",
      compatTitle: "可比性前置门禁（昇腾 910B vs GPU A100 fp32）",
      versionDetail: "PyPTO / CANN 与 A100 CUDA / PyTorch 版本记录在案",
      layerNoise: 0.000006,
      rootCos: 0.9942,
      opCos: 0.9912,
      opRel: "4.85%",
    },
  };

  // State
  let origin = null;
  let baselineId = "npu_eager";
  let frontDiffOpen = false; // Default false: open native layer graph first; user toggles dual compare on demand
  let lastFocusedKey = ""; // Track when anomaly detail graph is newly entered so we auto-center once
  let thresholdCos = PRESETS.std.cos;
  let activePreset = "std";
  let focusOnly = false;
  let fixed = false;
  let compatOpen = false;
  let rankPrecisionOpen = false;
  let drillOpen = false;
  let drillSel = "sm";
  let drillTab = "judge";
  let drillLock = true;
  let simLayout = "NZ";

  const curBaseline = () => BASELINES[baselineId];

  // Deterministic per-layer cosine curve across 43 layers
  function buildLayerCos() {
    const b = curBaseline();
    const out = [];
    for (let l = 0; l < TOTAL_LAYERS; l++) {
      if (fixed) {
        out.push(0.99996 - l * b.layerNoise * 0.5 - (l % 2 === 0 ? 0.000004 : 0));
      } else if (l < 26) {
        out.push(0.99996 - l * b.layerNoise - ((l * 7) % 5) * 0.000003);
      } else if (l < DEFAULT_ROOT_LAYER) {
        // Gentle pre-drift so strict threshold (0.9997) moves first-bad earlier to L26
        out.push(0.99964 - (l - 26) * 0.00011 - (baselineId === "gpu_a100" ? 0.00002 : 0));
      } else if (l === DEFAULT_ROOT_LAYER) {
        out.push(b.rootCos);
      } else {
        // Downstream residual propagation
        out.push(Math.max(0.9865, (b.rootCos - 0.0006) - (l - DEFAULT_ROOT_LAYER - 1) * 0.00055));
      }
    }
    return out;
  }

  function isComparable() {
    return COMPAT.every((c) => c.ok);
  }

  function getFirstBadLayer(cosList) {
    if (!isComparable() || fixed) return -1;
    for (let l = 0; l < cosList.length; l++) {
      if (cosList[l] < thresholdCos - 1e-9) return l;
    }
    return -1;
  }

  function layerState(l, fb, cosList) {
    if (!isComparable()) return "gated";
    if (fb < 0) return "ok";
    if (l === fb) return "root";
    if (l > fb && cosList[l] < thresholdCos - 1e-9) return "prop";
    return "ok";
  }

  // Render precision statistics (frameless) + single precision anomaly card in the top-left #identity slot
  function renderPrecisionSummary() {
    if (!summaryEl) return;
    const frontOpen = Boolean(get("inference-front") && !get("inference-front").hidden);
    const show = Boolean(origin) && viewIndex !== 1 && !frontOpen;
    summaryEl.hidden = !show;
    if (!show) {
      summaryEl.replaceChildren();
      return;
    }

    const cosList = buildLayerCos();
    const fb = getFirstBadLayer(cosList);
    const comp = isComparable();
    const states = cosList.map((_, l) => layerState(l, fb, cosList));
    const okCount = states.filter((s) => s === "ok").length;
    const rootCount = states.filter((s) => s === "root").length;
    const propCount = states.filter((s) => s === "prop").length;
    const badCount = rootCount + propCount;

    let minCos = Infinity;
    let minLayer = 0;
    cosList.forEach((c, l) => {
      if (c < minCos) {
        minCos = c;
        minLayer = l;
      }
    });

    const badRanks = RANK_METRICS
      .map((m, idx) => ({ ...m, rank: idx }))
      .filter((m) => !fixed && m.cos < thresholdCos);
    const worstRank = badRanks.length
      ? badRanks.reduce((a, c) => (c.cos < a.cos ? c : a), badRanks[0])
      : null;

    const passCompat = COMPAT.filter((c) => c.ok).length;
    const okPct = ((okCount / TOTAL_LAYERS) * 100).toFixed(1);
    const rootPct = ((rootCount / TOTAL_LAYERS) * 100).toFixed(1);
    const propPct = ((propCount / TOTAL_LAYERS) * 100).toFixed(1);

    const arrowSvg = '<svg class="prec-anom-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg>';

    const totalSpanMs = 44.458;
    const totalAttMs = 24.354;
    const totalMoeMs = 20.054;
    const attPct = ((totalAttMs / totalSpanMs) * 100).toFixed(1);
    const moePct = ((totalMoeMs / totalSpanMs) * 100).toFixed(1);

    let cardHtml = "";
    if (!comp) {
      const failedItems = COMPAT.filter((c) => !c.ok).map((c) => c.label).join(" · ");
      cardHtml = `
        <div class="prec-anom-card is-warn" role="status">
          <div class="prec-anom-head"><span class="prec-anom-kicker"><i class="prec-anom-dot"></i>可比门禁未通过</span></div>
          <div class="prec-anom-main"><span class="prec-anom-title">${failedItems || "前置条件失配"}</span></div>
          <div class="prec-anom-foot"><span>对齐输入/权重/版本后再定位</span></div>
        </div>
      `;
    } else if (badCount === 0) {
      cardHtml = `
        <div class="prec-anom-card is-ok" role="status">
          <div class="prec-anom-head"><span class="prec-anom-kicker"><i class="prec-anom-dot"></i>精度验证通过</span></div>
          <div class="prec-anom-main"><span class="prec-anom-title">43 层<em>全达标</em></span><b class="prec-anom-val">${minCos.toFixed(4)}<small>min</small></b></div>
          <div class="prec-anom-foot"><span>16 Rank 一致 · 阈值 ${thresholdCos.toFixed(3)}</span><span class="prec-anom-cta">已收敛</span></div>
        </div>
      `;
    } else {
      const rootKind = kinds[ratios[fb]] || "CSA";
      const rootCos = cosList[fb];
      const dropPct = Math.max(12, Math.min(86, ((1 - rootCos) / 0.014) * 100)).toFixed(0);
      const rankHint = worstRank ? `R${worstRank.rank} 漂移` : `阈值 ${thresholdCos.toFixed(3)}`;
      cardHtml = `
        <button type="button" class="prec-anom-card is-danger" data-prec-action="layer:${fb}" data-tooltip="点击进入 L${fb} 层内图排查精度首错根因">
          <div class="prec-anom-head"><span class="prec-anom-kicker"><i class="prec-anom-dot"></i>精度异常</span>${arrowSvg}</div>
          <div class="prec-anom-main"><span class="prec-anom-title">L${fb}<em>${rootKind}</em></span><b class="prec-anom-val">${rootCos.toFixed(4)}<small>cos</small></b></div>
          <div class="prec-anom-meter" aria-hidden="true"><i class="prec-anom-base"></i><i class="prec-anom-drop" style="width:${dropPct}%"></i></div>
          <div class="prec-anom-foot"><span>OP_SOFTMAX · ${rankHint}</span><span class="prec-anom-cta">进入排查</span></div>
        </button>
      `;
    }

    summaryEl.innerHTML = `
      <div class="prec-sum-stats">
        <strong>${totalSpanMs.toFixed(3)} <small>ms</small></strong>
        <div class="p-stack" aria-hidden="true"><i style="width:${attPct}%"></i><i style="width:${moePct}%"></i></div>
        <div class="prec-sum-kv">
          <div><span>整网层数</span><b>${TOTAL_LAYERS} 层</b></div>
          <div><span>Attention</span><b>${totalAttMs.toFixed(3)} ms</b></div>
          <div><span>MoE</span><b>${totalMoeMs.toFixed(3)} ms</b></div>
        </div>
      </div>
      ${cardHtml}
    `;

    summaryEl.querySelectorAll("[data-prec-action]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const [kind, raw] = btn.dataset.precAction.split(":");
        const val = Number(raw);
        if (kind === "layer" && Number.isFinite(val)) {
          jumpToLayerFront(val);
        }
      });
    });
  }

  // Top HUD bar removed per user request — keep canvas clean and rely on native controls
  function renderHud() {
    syncCompareBtn();
    renderPrecisionSummary();
  }

  // Draw 43-layer precision overlay on Side & 2.5D views
  function drawLayerBars() {
    overlay.replaceChildren();
    if (!origin) return;
    const cosList = buildLayerCos();
    const fb = getFirstBadLayer(cosList);
    const comp = isComparable();
    const danger = "#ff4b7b";
    const warn = "#ffab3d";
    const okCol = "rgba(180, 188, 196, 0.55)";
    const isIso = viewIndex === 0;
    const sp = viewPresets[0];

    // Higher cosine stays near baseline (dy=0); lower cosine drops downward below threshold
    const cosToDy = (c) => {
      const hi = 1.0002, lo = 0.986;
      const drop = Math.max(0, Math.min(1, (hi - c) / (hi - lo)));
      return drop * 155;
    };
    const thrDy = cosToDy(thresholdCos);

    const pts = [];
    const thrPts = [];
    const errAreaTop = [];
    const errAreaBot = [];

    layers.forEach((layer) => {
      const cos = cosList[layer];
      const st = layerState(layer, fb, cosList);
      const pos = displayedPositions[layer] || position(layer);
      // Anchor directly beneath each slab's bottom-right corner so every layer maps strictly vertically to its curve dot
      const rx = isIso ? pos.x + planeWidth * sp.px : pos.x;
      const ry = isIso ? pos.y + planeHeight + planeWidth * sp.py : pos.y + planeHeight;
      const bx = rx;
      const by = ry + (isIso ? 42 : 44);
      const dy = cosToDy(cos);
      pts.push({ layer, cos, st, pos, rx, ry, x: bx, y: by + dy, by, ty: by + thrDy });
      thrPts.push(`${bx.toFixed(1)},${(by + thrDy).toFixed(1)}`);

      if (st === "root" || st === "prop") {
        errAreaTop.push(`${bx.toFixed(1)},${(by + thrDy).toFixed(1)}`);
        errAreaBot.unshift(`${bx.toFixed(1)},${(by + dy).toFixed(1)}`);
      }
    });

    // 1. Clean 1-to-1 vertical alignment stems from each slab corner to the cosine curve
    const edgeG = el("g", { "pointer-events": "none" });
    pts.forEach(({ pos, rx, ry, st, x, y }) => {
      if (st !== "root" && st !== "prop") return;
      if (st === "root") {
        // Emphasize only the first-bad slab's bottom edge & a single clean vertical drop to its curve dot
        if (isIso) {
          edgeG.append(el("line", {
            x1: pos.x, y1: pos.y + planeHeight, x2: rx, y2: ry,
            stroke: danger, "stroke-width": 3.5, "stroke-linecap": "round", opacity: 0.95,
          }));
        }
        edgeG.append(
          el("line", {
            x1: rx, y1: ry, x2: x, y2: y,
            stroke: danger, "stroke-width": 2.4, "stroke-dasharray": "5 4", opacity: 0.92,
          }),
          el("circle", { cx: rx, cy: ry, r: 4, fill: danger })
        );
      } else {
        // Subtle vertical alignment ticks for downstream layers so each dot clearly belongs to its slab
        edgeG.append(
          el("line", {
            x1: rx, y1: ry, x2: x, y2: y,
            stroke: warn, "stroke-width": 1.2, "stroke-dasharray": "3 4", opacity: 0.32,
          }),
          el("circle", { cx: rx, cy: ry, r: 2.2, fill: warn, opacity: 0.65 })
        );
      }
    });
    overlay.append(edgeG);

    // 2. Threshold dashed baseline & shaded drift area below threshold
    if (pts.length > 1) {
      if (errAreaTop.length > 1) {
        overlay.append(el("polygon", {
          points: [...errAreaTop, ...errAreaBot].join(" "),
          fill: warn,
          "fill-opacity": 0.1,
          "pointer-events": "none",
        }));
      }
      overlay.append(el("polyline", {
        points: thrPts.join(" "),
        fill: "none",
        stroke: warn,
        "stroke-width": 1.8,
        "stroke-dasharray": "8 6",
        opacity: comp ? 0.72 : 0.25,
        "pointer-events": "none",
      }));
      const lastP = pts[pts.length - 1];
      const thrLabel = el("g", {
        "data-prec-fixed": "thr", "data-ax": lastP.x, "data-ay": lastP.ty,
        transform: `translate(${lastP.x} ${lastP.ty})`, "pointer-events": "none",
      });
      thrLabel.append(el("text", {
        x: 12, y: 4,
        fill: warn, "font-size": 11.5, "font-weight": 600, "font-family": "var(--font-mono)", opacity: 0.95,
      }, `阈值 cos ≥ ${thresholdCos.toFixed(4)}`));
      overlay.append(thrLabel);

      // Split continuous Cosine polyline into clean segment (ok) and degraded segment (root -> end)
      const okPts = [];
      const badPts = [];
      pts.forEach((p, idx) => {
        const str = `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        if (p.st === "ok" || p.st === "gated") {
          okPts.push(str);
          // Connect smoothly into the first-bad drop
          if (pts[idx + 1] && pts[idx + 1].st === "root") badPts.push(str);
        } else {
          badPts.push(str);
        }
      });
      if (okPts.length > 1) {
        overlay.append(el("polyline", {
          points: okPts.join(" "),
          fill: "none", stroke: okCol, "stroke-width": 2.4,
          "stroke-linecap": "round", "stroke-linejoin": "round", "pointer-events": "none",
        }));
      }
      if (badPts.length > 1) {
        overlay.append(el("polyline", {
          points: badPts.join(" "),
          fill: "none", stroke: warn, "stroke-width": 3.4,
          "stroke-linecap": "round", "stroke-linejoin": "round", "pointer-events": "none",
        }));
      }
    }

    // 3. Per-layer interactive nodes along the Cosine curve + prominent readable callouts
    pts.forEach(({ layer, cos, st, x, y }) => {
      const col = st === "root" ? danger : st === "prop" ? warn : okCol;
      const mark = el("g", {
        transform: `translate(${x} ${y})`,
        tabindex: 0,
        role: "button",
        "data-prec-layer": layer,
        "aria-label": `L${layer} · ${kinds[ratios[layer]]} · cos ${cos.toFixed(4)}`,
      });
      mark.style.cursor = "pointer";

      // Invisible generous hit target + visible node dot
      mark.append(
        el("circle", { cx: 0, cy: 0, r: 18, fill: "transparent" }),
        el("circle", {
          cx: 0, cy: 0,
          r: st === "root" ? 9 : st === "prop" ? 4.8 : 3.2,
          fill: col,
          stroke: "var(--bg)",
          "stroke-width": st === "root" ? 2.6 : 1.5,
          ...(st === "root" ? { class: "prec-alert-ring" } : {}),
        })
      );

      if (st === "root") {
        const callout = el("g", { "data-prec-fixed": "root", "data-ax": 0, "data-ay": 0 });
        callout.append(
          el("line", { x1: 0, y1: 7, x2: 0, y2: 20, stroke: danger, "stroke-width": 1.6 }),
          el("rect", { x: -72, y: 20, width: 144, height: 26, rx: 13, fill: "var(--panel)", stroke: danger, "stroke-width": 1.6 }),
          el("text", {
            x: 0, y: 37,
            "text-anchor": "middle", fill: danger, "font-size": 12, "font-weight": 700, "font-family": "var(--font-mono)",
          }, `L${layer} 首错 · ${cos.toFixed(4)}`)
        );
        mark.append(callout);
      } else if (st === "prop" && layer === TOTAL_LAYERS - 1) {
        const callout = el("g", { "data-prec-fixed": "prop", "data-ax": 0, "data-ay": 0 });
        callout.append(
          el("line", { x1: 6, y1: 0, x2: 14, y2: 0, stroke: warn, "stroke-width": 1.5 }),
          el("rect", { x: 14, y: -12, width: 128, height: 24, rx: 12, fill: "var(--panel)", stroke: warn, "stroke-width": 1.5 }),
          el("text", {
            x: 78, y: 4,
            "text-anchor": "middle", fill: warn, "font-size": 11.5, "font-weight": 650, "font-family": "var(--font-mono)",
          }, `L${layer} 传播 · ${cos.toFixed(4)}`)
        );
        mark.append(callout);
      }

      const stateLabel = st === "root" ? "首错层 · 点击进入层内图" : st === "prop" ? "下游传播" : "精度达标";
      mark.append(el("title", {}, `L${layer} (${kinds[ratios[layer]]}) · cos ${cos.toFixed(5)} · ${stateLabel}`));

      const choose = () => jumpToLayerFront(layer);
      mark.onclick = choose;
      mark.onkeydown = (e) => {
        if (["Enter", " "].includes(e.key)) {
          e.preventDefault();
          choose();
        }
      };
      overlay.append(mark);
    });
    syncPrecisionFixedLabels();
  }

  function syncPrecisionFixedLabels() {
    if (!origin || !overlay.isConnected) return;
    const ctm = scene.getScreenCTM?.();
    if (!ctm || ctm.a <= 0) return;
    const inv = Math.max(0.35, Math.min(24, 1 / ctm.a));
    overlay.querySelectorAll("[data-prec-fixed]").forEach((g) => {
      const ax = Number(g.dataset.ax || 0), ay = Number(g.dataset.ay || 0);
      g.setAttribute("transform", `translate(${ax} ${ay}) scale(${inv})`);
      const rect = g.querySelector("rect"), text = g.querySelector("text");
      if (rect && text) {
        const w = Math.ceil(text.getComputedTextLength() + 20);
        if (g.dataset.precFixed === "root") {
          rect.setAttribute("width", String(w));
          rect.setAttribute("x", String(-w / 2));
        } else if (g.dataset.precFixed === "prop") {
          rect.setAttribute("width", String(w));
          text.setAttribute("x", String(14 + w / 2));
        }
      }
    });
  }
  new MutationObserver(syncPrecisionFixedLabels).observe(scene, { attributes: true, attributeFilter: ["viewBox"] });
  if (window.ResizeObserver) new ResizeObserver(syncPrecisionFixedLabels).observe(scene);

  function syncFrontFixedLabels() {
    const fg = get("front-graph");
    if (!fg || !fg.isConnected) return;
    const badges = fg.querySelectorAll("[data-prec-front-fixed]");
    if (!badges.length) return;
    const fgCtm = fg.getScreenCTM?.();
    if (!fgCtm || fgCtm.a <= 0) return;
    badges.forEach((g) => {
      const parentCtm = g.parentNode?.getScreenCTM?.();
      const scaleA = (parentCtm && parentCtm.a > 0) ? parentCtm.a : fgCtm.a;
      const inv = Math.max(0.25, Math.min(24, 1 / scaleA));
      const ax = Number(g.dataset.ax || 0);
      const ay = Number(g.dataset.ay || 0);
      g.setAttribute("transform", `translate(${ax} ${ay}) scale(${inv.toFixed(4)})`);
    });
  }
  const frontGraphEl = get("front-graph");
  if (frontGraphEl) {
    new MutationObserver(syncFrontFixedLabels).observe(frontGraphEl, { attributes: true, attributeFilter: ["viewBox"] });
    if (window.ResizeObserver) new ResizeObserver(syncFrontFixedLabels).observe(frontGraphEl);
  }

  function jumpToLayerFront(layer) {
    selectRequest(requestIndex, layer);
    if (frontDiffOpen) FlashFront?.expandAll?.();
    if (viewIndex !== 1) openArchitecture();
    else renderFront(kinds[ratios[selected]]);
  }

  // Front view (Layer Architecture + CSA Explorer) precision tinting
  function appendActionPill(parent, x, y, width, bg, fg, label, tip, onClick) {
    const ay = y + 11;
    const tag = el("g", {
      role: "button",
      tabindex: 0,
      "aria-label": label,
      transform: `translate(${x} ${ay})`,
      "data-prec-front-fixed": "left-center",
      "data-ax": x,
      "data-ay": ay,
      "data-tooltip": tip,
    });
    tag.style.cursor = "pointer";
    tag.style.pointerEvents = "all";
    tag.append(
      el("rect", { x: 0, y: -11, width, height: 22, rx: 11, fill: bg }),
      el("text", { x: width / 2, y: 4, "text-anchor": "middle", fill: fg, "font-size": 11.5, "font-weight": 650 }, label)
    );
    const run = (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    };
    tag.onclick = run;
    tag.onkeydown = (e) => { if (["Enter", " "].includes(e.key)) run(e); };
    tag.onpointerdown = (e) => { e.stopPropagation(); };

    const graph = get("front-graph");
    const transforms = [];
    for (let cur = parent; cur && cur !== graph; cur = cur.parentNode) {
      if (cur.hasAttribute?.("transform")) transforms.unshift(cur.getAttribute("transform"));
    }
    const anchor = el("g", { transform: transforms.join(" "), "data-precision-entry": "" });
    anchor.append(tag);
    graph.append(anchor);
  }

  // Fixed compare & baseline controls in .architecture-nav (never moves with pan/zoom)
  const archNav = document.querySelector("#inference-front .architecture-nav");
  let compareBtn = null;
  let baselineBtn = null;
  if (archNav) {
    compareBtn = document.createElement("button");
    compareBtn.id = "precision-compare-btn";
    compareBtn.type = "button";
    compareBtn.hidden = true;
    compareBtn.onclick = () => {
      frontDiffOpen = !frontDiffOpen;
      if (frontDiffOpen) FlashFront?.expandAll?.();
      renderFront(kinds[ratios[selected]]);
      if (!frontDiffOpen && typeof fitFrontGraph === "function") {
        fitFrontGraph(true);
        updateViewportReadout?.();
      }
      renderHud();
    };
    baselineBtn = document.createElement("button");
    baselineBtn.id = "precision-baseline-btn";
    baselineBtn.type = "button";
    baselineBtn.hidden = true;
    baselineBtn.onclick = () => {
      baselineId = baselineId === "npu_eager" ? "gpu_a100" : "npu_eager";
      refreshAll();
    };
    const closeBtn = archNav.querySelector("#architecture-close");
    if (closeBtn) {
      archNav.insertBefore(compareBtn, closeBtn);
      archNav.insertBefore(baselineBtn, closeBtn);
    } else {
      archNav.append(compareBtn, baselineBtn);
    }
  }

  function syncCompareBtn() {
    if (!compareBtn) return;
    const show = Boolean(origin && !get("inference-front").hidden && isComparable());
    document.body.classList.toggle("prec-dual-open", Boolean(show && frontDiffOpen));
    compareBtn.hidden = !show;
    if (baselineBtn) baselineBtn.hidden = true;
    if (!show) return;
    compareBtn.setAttribute("aria-pressed", String(frontDiffOpen));
    compareBtn.className = frontDiffOpen ? "prec-nav-cmp is-on" : "prec-nav-cmp";
    compareBtn.textContent = frontDiffOpen ? "关闭对比 ×" : `对比 ${curBaseline().short} ⇄`;
    compareBtn.dataset.tooltip = frontDiffOpen
      ? "关闭双层对比，返回单层计算图"
      : `并排对比整层 ${curBaseline().full} 与 PyPTO 融合实现`;
  }

  function mountFullLayerDualCompare(svg, goldenClone, cosList, fb, st) {
    const b = curBaseline();
    const isRoot = st === "root";
    const isProp = st === "prop";
    const opCos = b.opCos.toFixed(4);
    const layerCos = cosList[selected].toFixed(4);

    // Collect candidate children (everything except <defs>)
    const defs = svg.querySelector("defs");
    const candNodes = Array.from(svg.children).filter((n) => n !== defs);

    // Measure native full-layer width before shifting
    const candGroup = el("g", { "data-compare-side": "candidate" });
    candNodes.forEach((n) => candGroup.append(n));
    svg.append(candGroup);
    const cb = candGroup.getBBox();
    const gap = Math.max(220, Math.min(340, cb.width * 0.28));
    const shiftX = cb.width + gap;

    // Build Golden full-layer group on the left (clean, neutral reference)
    const goldenGroup = el("g", { "data-compare-side": "golden" });
    goldenClone.forEach((n) => goldenGroup.append(n));
    // Prefix ids in golden clone to avoid SVG id collisions
    goldenGroup.querySelectorAll("[id]").forEach((n) => n.setAttribute("id", "gcmp-" + n.getAttribute("id")));
    // Make golden read-only so interactions stay clean on candidate side
    goldenGroup.style.pointerEvents = "none";

    // Shift candidate group to the right
    candGroup.setAttribute("transform", `translate(${shiftX} 0)`);

    // Column headers matching native typography
    const hdrY = cb.y - 24;
    const headers = el("g", { "data-compare-headers": "", "pointer-events": "none" });
    headers.append(
      el("text", { x: cb.x + 12, y: hdrY, fill: "var(--ink)", "font-size": 15, "font-weight": 650 }, `Golden · ${b.full}`),
      el("text", { x: cb.x + 12, y: hdrY + 16, fill: "var(--muted)", "font-size": 11 }, `L${selected} · ${kinds[ratios[selected]]} · 参考语义图（无融合降精）`),
      el("text", { x: cb.x + shiftX + 12, y: hdrY, fill: "var(--ink)", "font-size": 15, "font-weight": 650 }, `Candidate · ${b.cand}`),
      el("text", { x: cb.x + shiftX + 12, y: hdrY + 16, fill: isRoot ? "#ff4b7b" : isProp ? "#ffab3d" : "#22c68a", "font-size": 11, "font-weight": 600 },
        isRoot ? `L${selected} · 首错层 · cos ${layerCos}（右侧可继续展开算子）`
          : isProp ? `L${selected} · 下游传播 · cos ${layerCos}`
            : `L${selected} · 精度达标 · cos ${layerCos}`)
    );

    const linkLayer = el("g", { "data-compare-links": "", "pointer-events": "none" });
    svg.insertBefore(goldenGroup, candGroup);
    svg.append(headers, linkLayer);

    // Helper: get node center-right / center-left in SVG root coordinate space
    const anchorOf = (rootGroup, selector, side) => {
      const node = rootGroup.querySelector(selector);
      if (!node) return null;
      const box = node.getBBox();
      if (!box.width && !box.height) return null;
      const ctm = node.getCTM();
      const svgCtm = svg.getCTM();
      if (!ctm || !svgCtm) return null;
      const rel = svgCtm.inverse().multiply(ctm);
      const px = side === "right" ? box.x + box.width : box.x;
      const py = box.y + box.height / 2;
      return new DOMPoint(px, py).matrixTransform(rel);
    };

    // Cross-graph correspondence anchors across the entire expanded layer (aligned to Exponential/qk_exp first-bad)
    const linkSpecs = [
      ['[data-node-id="norm"]', isProp ? "prop" : "ok", ""],
      ['[data-csa-node="sparse/attention/qk-pv/exp"]', isRoot ? "crit" : isProp ? "prop" : "ok", isRoot ? `▲ 首次差异 · cos ${opCos}` : ""],
      ['[data-node-id="attention"]', isRoot ? "crit" : isProp ? "prop" : "ok", isRoot ? `▲ 首次差异 · cos ${layerCos}` : isProp ? `上游传播 · ${layerCos}` : "cos 0.9999+"],
      ['[data-node-id="post"]', isRoot || isProp ? "prop" : "ok", ""],
      ['[data-node-id="ffnnorm"]', isRoot || isProp ? "prop" : "ok", ""],
      ['[data-node-id="router"]', isRoot || isProp ? "prop" : "ok", ""],
      ['[data-node-id="expert-sum"]', isRoot || isProp ? "prop" : "ok", isRoot || isProp ? `传播 · ${layerCos}` : ""],
      ['[data-node-id="ffn"]', isRoot || isProp ? "prop" : "ok", isRoot || isProp ? `传播 · ${layerCos}` : ""],
      ['[data-node-id="hidden"]', isRoot || isProp ? "prop" : "ok", ""],
    ];

    const hasExpandedExp = Boolean(candGroup.querySelector('[data-csa-node="sparse/attention/qk-pv/exp"]'));
    const hasExpandedMoE = Boolean(candGroup.querySelector('[data-node-id="expert-sum"]'));
    for (const [sel, linkSt, label] of linkSpecs) {
      // Anchor to inner expanded nodes when available, otherwise fallback to outer capsule
      if (hasExpandedExp && sel === '[data-node-id="attention"]') continue;
      if (!hasExpandedExp && sel.includes("/exp")) continue;
      if (hasExpandedMoE && sel === '[data-node-id="ffn"]') continue;
      if (!hasExpandedMoE && (sel === '[data-node-id="router"]' || sel === '[data-node-id="expert-sum"]')) continue;
      const p1 = anchorOf(goldenGroup, sel, "right");
      const p2 = anchorOf(candGroup, sel, "left");
      if (!p1 || !p2) continue;

      const mx = (p1.x + p2.x) / 2;
      const col = linkSt === "crit" ? "#ff4b7b" : linkSt === "prop" ? "#ffab3d" : "var(--muted)";
      const op = linkSt === "crit" ? 0.95 : linkSt === "prop" ? 0.8 : 0.45;
      linkLayer.append(el("path", {
        d: `M${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C${mx.toFixed(1)} ${p1.y.toFixed(1)} ${mx.toFixed(1)} ${p2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
        fill: "none",
        stroke: col,
        "stroke-width": linkSt === "crit" ? 2.2 : 1.2,
        "stroke-dasharray": linkSt === "crit" ? "none" : "5 4",
        opacity: op,
      }));
      linkLayer.append(
        el("circle", { cx: p1.x, cy: p1.y, r: linkSt === "crit" ? 3.5 : 2.5, fill: col, opacity: op }),
        el("circle", { cx: p2.x, cy: p2.y, r: linkSt === "crit" ? 3.5 : 2.5, fill: col, opacity: op })
      );

      if (label) {
        const ly = (p1.y + p2.y) / 2;
        const bw = Math.max(82, label.length * 7.2 + 16);
        const bgCol = linkSt === "crit" ? "#ff4b7b" : linkSt === "prop" ? "#ffab3d" : "var(--surface)";
        const fgCol = linkSt === "crit" ? "#fff" : linkSt === "prop" ? "#141414" : "var(--ink)";
        const pillGroup = el("g", {
          transform: `translate(${mx} ${ly})`,
          "data-prec-front-fixed": "center",
          "data-ax": mx,
          "data-ay": ly,
        });
        pillGroup.append(
          el("rect", { x: -bw / 2, y: -10, width: bw, height: 20, rx: 10, fill: bgCol }),
          el("text", { x: 0, y: 4, "text-anchor": "middle", fill: fgCol, "font-size": 10.5, "font-weight": 700 }, label)
        );
        linkLayer.append(pillGroup);
      }
    }

    // Center viewport on the anomaly correspondence (between Golden and Candidate Exponential) or fit dual graph
    const focusDualAnomaly = () => {
      if (!frontDiffOpen || !origin) return;
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const p1 = anchorOf(goldenGroup, '[data-csa-node="sparse/attention/qk-pv/exp"]', "right");
      const p2 = anchorOf(candGroup, '[data-csa-node="sparse/attention/qk-pv/exp"]', "left");
      if (isRoot && p1 && p2) {
        const cx = (p1.x + p2.x) / 2;
        const cy = (p1.y + p2.y) / 2;
        const spanW = Math.max(1850, Math.abs(p2.x - p1.x) + 1280);
        const spanH = spanW * (rect.height / rect.width);
        svg.setAttribute("viewBox", `${(cx - spanW / 2).toFixed(1)} ${(cy - spanH / 2).toFixed(1)} ${spanW.toFixed(1)} ${spanH.toFixed(1)}`);
        if (typeof frontBaseWidth === "number" && frontBaseWidth > 0) frontZoom = frontBaseWidth / spanW;
        updateViewportReadout?.();
        return;
      }
      if (typeof fitFrontGraph === "function") {
        const total = svg.getBBox();
        if (!total.width || !total.height) return;
        fitFrontGraph(true, { x: total.x - 24, y: total.y - 20, width: total.width + 48, height: total.height + 40 });
        updateViewportReadout?.();
      }
    };
    focusDualAnomaly();
    requestAnimationFrame(focusDualAnomaly);
  }

  function centerFrontOnAnomaly(svg, node) {
    const focusSingle = () => {
      if (!origin || frontDiffOpen || !node?.isConnected) return;
      const rect = svg.getBoundingClientRect();
      const box = node.getBBox();
      const ctm = node.getCTM();
      const svgCtm = svg.getCTM();
      if (!rect.width || !rect.height || !box.width || !ctm || !svgCtm) return;
      const rel = svgCtm.inverse().multiply(ctm);
      const center = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(rel);
      const viewW = 1380;
      const viewH = viewW * (rect.height / rect.width);
      svg.setAttribute("viewBox", `${(center.x - viewW / 2).toFixed(1)} ${(center.y - viewH / 2).toFixed(1)} ${viewW.toFixed(1)} ${viewH.toFixed(1)}`);
      if (typeof frontBaseWidth === "number" && frontBaseWidth > 0) frontZoom = frontBaseWidth / viewW;
      updateViewportReadout?.();
    };
    requestAnimationFrame(focusSingle);
  }

  window.tintPrecisionFront = (svg) => {
    syncCompareBtn();
    if (!origin || !isComparable()) return;
    const cosList = buildLayerCos();
    const fb = getFirstBadLayer(cosList);
    const st = fb < 0 ? "ok" : layerState(selected, fb, cosList);

    // Clone pristine native full layer BEFORE tinting if user opened dual compare
    let goldenClone = null;
    if (frontDiffOpen) {
      const defs = svg.querySelector("defs");
      goldenClone = Array.from(svg.children)
        .filter((n) => n !== defs)
        .map((n) => n.cloneNode(true));
    }

    if (fb >= 0 && st !== "ok") {
      svg.dataset.precisionFront = "true";
      svg.dataset.precisionFocus = String(focusOnly);
      const isRootLayer = st === "root";
      const danger = "#ff4b7b";
      const warn = "#ffab3d";

      const targets = isRootLayer
        ? [
            // Outer attention node (when CSA is folded)
            ['[data-node-id="attention"]', danger, `▲ 首错 · cos ${cosList[selected].toFixed(4)}`, true, cosList[selected], false],
            // First-bad op (Exponential) and its output tensor (qk_exp [32, 128] FP32)
            ['[data-csa-node="sparse/attention/qk-pv/exp"]', danger, `▲ 首错 · cos ${curBaseline().opCos.toFixed(4)}`, true, curBaseline().opCos, false],
            ['[data-csa-node="sparse/attention/qk-pv/qk-exp"]', danger, "", true, curBaseline().opCos, true],
            // True downstream branch 1: qk_exp -> row-sum -> qk_li
            ['[data-csa-node="sparse/attention/qk-pv/row-sum"]', warn, "", false, 0.9926, false],
            ['[data-csa-node="sparse/attention/qk-pv/qk-li"]', warn, "", false, 0.9926, true],
            // True downstream branch 2: qk_exp -> cast -> qk_exp_bf16 -> pv -> qk_oi
            ['[data-csa-node="sparse/attention/qk-pv/cast"]', warn, "", false, 0.9924, false],
            ['[data-csa-node="sparse/attention/qk-pv/qk-exp-bf16"]', warn, "", false, 0.9924, true],
            ['[data-csa-node="sparse/attention/qk-pv/pv"]', warn, "", false, 0.9936, false],
            ['[data-csa-node="sparse/attention/qk-pv/qk-oi"]', warn, "", false, 0.9936, true],
            // Merged downstream: partial-write -> publish -> post -> add1 -> FFN -> hidden
            ['[data-csa-node="sparse/attention/qk-pv/partial-write"]', warn, "", false, 0.9942, false],
            ['[data-csa-node="sparse/publish"]', warn, "", false, 0.9942, false],
            ['[data-node-id="post"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="add1"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="after-attention"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="ffnpre"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="ffnnorm"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="ffn"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="router"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="routed"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="shared"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="expert-sum"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="ffnpost"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="add2"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="hidden"]', warn, "", false, cosList[selected], false],
          ]
        : [
            ['[data-node-id="attention"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="post"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="after-attention"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="ffn"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="expert-sum"]', warn, "", false, cosList[selected], false],
            ['[data-node-id="hidden"]', warn, "", false, cosList[selected], false],
          ];

      const highlightedNodes = new Set();
      let attachedPills = false;
      const hasExpandedExp = Boolean(svg.querySelector('[data-csa-node="sparse/attention/qk-pv/exp"]'));

      for (const [selector, fillColor, badgeText, isCrit, nodeCos, isTensor] of targets) {
        const node = svg.querySelector(selector);
        if (!node) continue;
        highlightedNodes.add(node);
        node.dataset.precAlert = isCrit ? "crit" : "prop";
        node.dataset.tooltip = [
          node.dataset.tooltip,
          `${isCrit ? "▲ 首错根因" : "上游误差传播"} · cos ${Number(nodeCos).toFixed(4)}`,
        ].filter(Boolean).join(" · ");

        if (isTensor) {
          // Preserve tensor grid texture; frame with alert stroke (matching full-stroy/v2 tensor highlight)
          const box = node.querySelector("rect");
          if (box) {
            box.style.stroke = fillColor;
            box.style.strokeWidth = isCrit ? "2.4px" : "1.8px";
          }
          if (selector.includes("qk-exp") && !selector.includes("bf16")) {
            node.style.cursor = "pointer";
            node.onclick = (e) => { e.stopPropagation(); setPrecisionDrawer(true); };
            node.dataset.tooltip += " · 点击打开 Data Dump 详情";
          }
          continue;
        }

        const surface = node.querySelector('[data-op-surface="capsule"]') || node.querySelector(":scope > rect");
        if (!surface) continue;
        surface.style.fill = fillColor;
        if (node.getAttribute("aria-expanded") === "true") surface.style.fillOpacity = "0.18";
        node.style.setProperty("--op-glyph-ink", "#141414");
        const icon = node.querySelector('[data-op-surface="badge"]');
        if (icon) icon.style.fill = "#e6e6e6";

        const width = Number(surface.getAttribute("width")) || 140;
        // Show prominent clickable callout ONLY on the active first-bad node (skip outer attention badge if exp is expanded)
        const showCritCallout = isCrit && badgeText && (!hasExpandedExp || selector.includes("/exp"));
        if (showCritCallout) {
          const calloutText = `${badgeText} ↗`;
          const bw = Math.max(146, calloutText.length * 7.6 + 24);
          const ax = width / 2;
          const ay = -1;
          const badge = el("g", {
            class: "prec-crit-callout",
            role: "button",
            tabindex: 0,
            transform: `translate(${ax} ${ay})`,
            "data-prec-front-fixed": "bottom-center",
            "data-ax": ax,
            "data-ay": ay,
            "aria-label": `${calloutText}，点击打开精度详情`,
            "data-tooltip": "点击打开 qk_exp 数值与精度详情 (Data Dump)",
            "data-precision-badge": "",
          });
          badge.style.cursor = "pointer";
          badge.style.pointerEvents = "all";
          badge.append(
            el("rect", { x: -bw / 2, y: -25, width: bw, height: 20, rx: 10, fill: "#141414", stroke: "#ff4b7b", "stroke-width": 1.8 }),
            el("path", { d: "M-4.5 -5 L0 0 L4.5 -5 Z", fill: "#ff4b7b" }),
            el("text", { x: 0, y: -11.2, "text-anchor": "middle", fill: "#ff4b7b", "font-size": 11, "font-weight": 800 }, calloutText)
          );
          const openDetails = (event) => {
            event.preventDefault();
            event.stopPropagation();
            setPrecisionDrawer(true);
          };
          badge.onpointerdown = (e) => e.stopPropagation();
          badge.onclick = openDetails;
          badge.onkeydown = (e) => { if (["Enter", " "].includes(e.key)) openDetails(e); };
          surface.parentNode.append(badge);
        }

        if (!attachedPills && (
          (isCrit && (selector.includes("/exp") || !hasExpandedExp)) ||
          (!isRootLayer && selector === '[data-node-id="attention"]')
        )) {
          attachedPills = true;
          if (isRootLayer) {
            appendActionPill(surface.parentNode, width + 10, 6, 82, "#ffab3d", "#141414", "Rank 差异", "查看 TP8 各 Rank 的精度漂移", () => showRankPrecision());
          } else if (fb >= 0) {
            appendActionPill(surface.parentNode, width + 10, 6, 108, "#ff4b7b", "#ffffff", `跳转首错 L${fb} →`, "跳转到首错层计算图", () => jumpToLayerFront(fb));
          }
        }
      }

      // Desaturate all non-alert leaf nodes so only red (first-bad) and amber (propagation) carry color
      svg.querySelectorAll("[data-csa-node], [data-node-id]").forEach((node) => {
        if (highlightedNodes.has(node) || node.querySelector("[data-prec-alert]")) return;
        node.dataset.precDesat = "1";
      });
    } else if (origin) {
      // On clean/fixed layers in precision mode, softly desaturate non-alert nodes as well
      svg.dataset.precisionFront = "true";
      svg.dataset.precisionFocus = "false";
      svg.querySelectorAll("[data-csa-node], [data-node-id]").forEach((node) => {
        if (!node.querySelector("[data-csa-node], [data-node-id]")) node.dataset.precDesat = "1";
      });
    }

    if (frontDiffOpen && goldenClone) {
      lastFocusedKey = `dual:${selected}:${st}`;
      mountFullLayerDualCompare(svg, goldenClone, cosList, fb, st);
    } else if (fb >= 0 && st === "root") {
      // When user expands into the detailed CSA graph on the first-bad layer, auto-center on Exponential / qk_exp
      const expNode = svg.querySelector('[data-csa-node="sparse/attention/qk-pv/exp"]');
      const key = expNode ? `exp:${selected}` : `layer:${selected}`;
      if (expNode && lastFocusedKey !== key) {
        lastFocusedKey = key;
        centerFrontOnAnomaly(svg, expNode);
      } else if (!expNode) {
        lastFocusedKey = key;
      }
    }
    requestAnimationFrame(syncFrontFixedLabels);
  };

  // Rank precision view integration (16-Rank scene, auto-synced in split-screen)
  function showRankPrecision() {
    rankPrecisionOpen = true;
    rankDetail = false;
    rankOverviewCamera = null;
    if (selectedRank >= RANK_METRICS.length) selectedRank = 4;
    if (rankPrimary || rankSplit) {
      rankSceneKey = "";
      renderKVMemory();
    } else toggleRankSplit();
    updateViewportReadout();
  }

  window.rankPrecisionSample = () => (origin && rankPrecisionOpen ? RANK_METRICS : null);

  window.labelRankPrecision = (group, id) => {
    const m = RANK_METRICS[id];
    if (!m) return;
    const bounds = group.getBBox();
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height + 14;
    const hot = !fixed && m.cos < thresholdCos;
    const cosVal = fixed ? 0.99993 : m.cos;
    const relVal = fixed ? 0.0011 : m.rel;
    const label = el("g", {
      "data-rank-precision": id,
      "data-anchor-x": x,
      "data-anchor-y": y,
      "data-full-label": `cos ${cosVal.toFixed(4)}`,
      "data-compact-label": cosVal.toFixed(4),
      transform: `translate(${x} ${y})`,
      "text-anchor": "middle",
      "font-size": 28,
      "font-weight": 650,
      fill: hot ? "#ffffff" : "var(--ink)",
    });
    label.append(
      el("rect", { x: -105, width: 210, height: 84, rx: 12, fill: hot ? "#ff4b7b" : "var(--surface)" }),
      el("text", { y: 34 }, `cos ${cosVal.toFixed(4)}`),
      el("text", { y: 68, "font-size": 24 }, hot ? `rel ${(relVal * 100).toFixed(1)}%` : `rel ${(relVal * 100).toFixed(2)}%`)
    );
    group.append(label);
    const rootLayer = DEFAULT_ROOT_LAYER;
    group.dataset.tooltip = `L${rootLayer} · 16 Rank · R${id} · cos ${cosVal.toFixed(5)} · rel-p99 ${(relVal * 100).toFixed(2)}%`;
    group.setAttribute("aria-label", group.dataset.tooltip);
  };

  window.appendRankPrecisionPanel = (world) => {
    const bounds = world.getBBox();
    const chart = el("g", {
      transform: `translate(${bounds.x + bounds.width + 72} ${bounds.y})`,
      role: "group",
      "aria-label": "R0 与 R4 精度指标对比",
    });
    world.append(chart);
    const txt = (x, y, v, attrs = {}) => chart.append(el("text", { x, y, fill: "var(--ink)", "font-size": 12, ...attrs }, v));
    const b = curBaseline();
    const hot = fixed ? "#22c68a" : "#ff4b7b";
    txt(0, 16, `L${DEFAULT_ROOT_LAYER} · QK-PV (qk_exp) · R0 vs R4`, { "font-size": 16, "font-weight": 700 });
    txt(0, 38, `16 Rank 分片 · Rank 4 承载 Head 20–24（含 Outlier Head #21，max logit 28.4）`, { fill: "var(--muted)" });

    const rows = [
      ["Head 分片 / Max Logit", "H0–4 / 11.2", "H20–24 / 28.4", "Outlier 尖峰"],
      ["qk_exp Output Cosine", "0.99992", fixed ? "0.99994" : b.opCos.toFixed(5), fixed ? "+0.00002" : (b.opCos - 0.99992).toFixed(5)],
      ["超容差元素 (32×128)", "0 / 4,096", fixed ? "0 / 4,096" : "132 / 4,096", fixed ? "已清零" : "+3.22%"],
      ["最大容差比 / 首错格", "0.28×tol / 无", fixed ? "0.24×tol / 无" : "2.09×tol / [1,113]", fixed ? "通过" : "tile (0,7)"],
    ];
    const cols = [256, 396, 500];
    ["R0", "R4", "对比"].forEach((h, i) => txt(cols[i], 66, h, { "text-anchor": "end", fill: i === 1 ? hot : "var(--muted)" }));
    rows.forEach(([k, r0, r4, diff], i) => {
      const y = 92 + i * 28;
      txt(0, y, k);
      txt(cols[0], y, r0, { "text-anchor": "end", "font-family": "var(--font-mono)" });
      txt(cols[1], y, r4, { "text-anchor": "end", "font-family": "var(--font-mono)", fill: i === 0 ? "var(--ink)" : hot, "font-weight": 650 });
      txt(cols[2], y, diff, { "text-anchor": "end", "font-family": "var(--font-mono)", fill: i > 0 ? hot : "var(--muted)" });
    });

    txt(0, 214, fixed ? "已保留 FP32 中间链，Outlier Head #21 不再发生 BF16 ULP 截断" : "L30 Head #21 大 logit 下 BF16 舍入步长放大，经 Exponential 触发超容差", { "font-size": 12.5, "font-weight": 600 });
    const btn = el("g", { role: "button", tabindex: 0, transform: "translate(0 232)", style: "cursor:pointer" });
    btn.append(
      el("rect", { width: 220, height: 28, rx: 14, fill: fixed ? "#22c68a" : "#ff4b7b" }),
      el("text", { x: 110, y: 18, "text-anchor": "middle", fill: "#fff", "font-size": 12, "font-weight": 650 }, "打开 qk_exp 精度详情 (Dump) ↗")
    );
    btn.onclick = () => setPrecisionDrawer(true);
    btn.onkeydown = (e) => { if (["Enter", " "].includes(e.key)) { e.preventDefault(); setPrecisionDrawer(true); } };
    chart.append(btn);
  };

  function syncRankPrecisionState() {
    const shouldEnable = Boolean(origin && (rankPrimary || rankSplit));
    if (shouldEnable === rankPrecisionOpen) return;
    rankPrecisionOpen = shouldEnable;
    if (shouldEnable) {
      rankDetail = false;
      rankOverviewCamera = null;
    }
    rankSceneKey = "";
    requestAnimationFrame(() => {
      renderKVMemory();
      updateViewportReadout();
    });
  }
  new MutationObserver(syncRankPrecisionState).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  // Bottom drawer -> Right-side Data Dump Precision Inspector (1:1 aligned with full-stroy/v2)
  const drawer = get("precision-workspace");
  const drawerRoot = get("precision-root");
  let ddTab = "dump"; // "dump" | "semantic"
  let ddMode = "ratio"; // "ratio" | "abs" | "rel" | "actual" | "golden"
  let ddTileIdx = 7; // Default tile (0, 7) matching first-bad element [1, 113]
  let ddSelGlobal = 1 * 128 + 113; // [1, 113]

  // Deterministic 32x128 (4,096) tensor snapshot using real tol = atol + rtol * |golden|
  function buildDumpSnapshot(isFixed) {
    const rows = 32, cols = 128, total = rows * cols;
    const atol = 1e-4, rtol = 1 / 128;
    const values = new Float64Array(total);
    const golden = new Float64Array(total);
    const err = new Float64Array(total);
    const tol = new Float64Array(total);
    const ratio = new Float64Array(total);
    const fails = [];
    const tiles = Array.from({ length: 16 }, () => ({ fail: 0, maxRatio: 0, maxAbs: 0, maxActual: 0, maxGolden: 0, first: -1 }));
    let tiny = 0, mid = 0, over = 0, maxRatio = 0, maxAbs = 0, worst = 0;

    // Seeded deterministic pseudo-random generator (mulberry32)
    let seed = 43;
    const rand = () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // Physically realistic spatial distribution:
    // Over-tolerance elements cluster in high-score sparse KV slots (tiles (0,6), (0,7), (1,7))
    // triggered by L30 Rank 4 Outlier Head #21 (max logit 28.4) under premature BF16 rounding.
    const hotTile = (r, c) => (c >= 96 && r < 16) || (c >= 112 && r >= 16);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const inHot = hotTile(r, c);
        const g = inHot ? (0.35 + rand() * 0.62) : (0.04 + rand() * 0.42);
        golden[i] = g;
        const limit = atol + rtol * Math.abs(g);
        tol[i] = limit;

        let e;
        if (isFixed) {
          e = limit * (0.01 + rand() * 0.22);
        } else if (r === 1 && c === 113) {
          // Canonical first-bad element [1, 113] in tile (0, 7)
          golden[i] = 0.5939685;
          const lim = atol + rtol * Math.abs(golden[i]);
          tol[i] = lim;
          values[i] = 0.5884285;
          e = Math.abs(values[i] - golden[i]);
        } else if (inHot) {
          const u = rand();
          // High-score KV slot cluster: ~17% of hot-tile elements breach 1×tol (~132 total)
          if (u < 0.172) e = limit * (1.03 + rand() * 1.06);
          else if (u < 0.85) e = limit * (0.28 + rand() * 0.69);
          else e = limit * (0.02 + rand() * 0.08);
        } else {
          // Cold KV slots stay safely within tolerance
          const u = rand();
          if (u < 0.34) e = limit * (0.002 + rand() * 0.09);
          else e = limit * (0.10 + rand() * 0.68);
        }
        if (!(r === 1 && c === 113 && !isFixed)) {
          const sign = (i % 2 === 0 ? -1 : 1);
          values[i] = golden[i] + sign * e;
        }
        err[i] = e;
        const rt = e / tol[i];
        ratio[i] = rt;

        if (rt > 1) { over++; fails.push(i); }
        else if (rt >= 0.1) mid++;
        else tiny++;

        if (rt > maxRatio) { maxRatio = rt; worst = i; }
        if (e > maxAbs) maxAbs = e;

        const ti = Math.floor(r / 16) * 8 + Math.floor(c / 16);
        const slot = tiles[ti];
        if (rt > 1) { slot.fail++; if (slot.first < 0) slot.first = i; }
        if (rt > slot.maxRatio) slot.maxRatio = rt;
        if (e > slot.maxAbs) slot.maxAbs = e;
        if (Math.abs(values[i]) > slot.maxActual) slot.maxActual = Math.abs(values[i]);
        if (Math.abs(golden[i]) > slot.maxGolden) slot.maxGolden = Math.abs(golden[i]);
      }
    }

    // 24 equal log bins from 1e-4*tol to 1e2*tol (bin 16 is exact 1.0*tol boundary)
    const bins = Array.from({ length: 24 }, (_, k) => ({
      lo: Math.pow(10, -4 + k / 4),
      hi: Math.pow(10, -4 + (k + 1) / 4),
      count: 0,
    }));
    for (let i = 0; i < total; i++) {
      const r = ratio[i];
      const b = r < 1e-4 ? 0 : r >= 100 ? 23 : Math.min(23, Math.floor((Math.log10(r) + 4) * 4));
      bins[b].count++;
    }
    const maxBin = Math.max(1, ...bins.map((b) => b.count));
    return { rows, cols, total, values, golden, err, tol, ratio, fails, tiles, tiny, mid, over, maxRatio, maxAbs, worst, bins, maxBin };
  }

  function ddMix(a, b, t) {
    const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const x = p(a), y = p(b), k = Math.max(0, Math.min(1, t));
    return `rgb(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(x[1] + (y[1] - x[1]) * k)},${Math.round(x[2] + (y[2] - x[2]) * k)})`;
  }
  function ddHeatColor(r, isLight) {
    if (r > 1) return ddMix("#a83a3e", "#f05a54", Math.min(1, Math.log10(Math.max(r, 1.001)) / Math.log10(2.4)));
    if (isLight) {
      if (r < 0.1) return ddMix("#eceef2", "#dfe3ea", r / 0.1);
      return ddMix("#d1d7e2", "#a9b4c7", Math.max(0, Math.min(1, Math.log10(r) + 1)));
    }
    if (r < 0.1) return ddMix("#181b21", "#222630", r / 0.1);
    return ddMix("#272d38", "#414a5c", Math.max(0, Math.min(1, Math.log10(r) + 1)));
  }
  function ddMetricColor(snap, idx, mode, isLight) {
    if (mode === "ratio") return ddHeatColor(snap.ratio[idx], isLight);
    if (mode === "abs") return ddHeatColor(snap.err[idx] / Math.max(snap.tol[idx], 1e-9), isLight);
    if (mode === "rel") {
      const rel = snap.err[idx] / Math.max(Math.abs(snap.golden[idx]), 1e-6);
      return ddHeatColor(rel / (1 / 128), isLight);
    }
    const v = mode === "golden" ? snap.golden[idx] : snap.values[idx];
    const k = Math.max(0, Math.min(1, v));
    return isLight ? ddMix("#e6ebf4", "#6b84b5", k) : ddMix("#1a202c", "#4d6d9e", k);
  }
  const fmtSci = (v) => (v === 0 ? "0" : Math.abs(v) < 1e-2 ? v.toExponential(2) : v.toPrecision(7));

  function setPrecisionDrawer(open) {
    drillOpen = !!open;
    if (!drawer) return;
    drawer.hidden = !drillOpen;
    if (drillOpen) renderDrawer();
  }

  function renderDrawer() {
    if (!drawerRoot || !drillOpen) return;
    const snap = buildDumpSnapshot(fixed);
    const isLight = document.documentElement.dataset.theme === "light";
    const b = curBaseline();
    const cosList = buildLayerCos();
    const fb = getFirstBadLayer(cosList);
    const activeLayer = fb >= 0 ? fb : DEFAULT_ROOT_LAYER;

    const selR = Math.floor(ddSelGlobal / snap.cols);
    const selC = ddSelGlobal % snap.cols;
    ddTileIdx = Math.floor(selR / 16) * 8 + Math.floor(selC / 16);
    const tr = Math.floor(ddTileIdx / 8), tc = ddTileIdx % 8;

    const failPos = snap.fails.indexOf(ddSelGlobal);
    const curFailRank = failPos >= 0 ? failPos + 1 : (snap.fails.length ? 1 : 0);

    let bodyHtml = "";
    {
      // 1. 2x8 Tile overview
      const tilesHtml = snap.tiles.map((t, idx) => {
        const bg = ddHeatColor(t.maxRatio, isLight);
        const r0 = Math.floor(idx / 8), c0 = idx % 8;
        return `<button type="button" class="dd-tile ${idx === ddTileIdx ? "is-sel" : ""}" data-dd-tile="${idx}" style="background:${bg}" title="tile (${r0}, ${c0}) · 超差 ${t.fail} · max ${t.maxRatio.toFixed(2)}×tol"></button>`;
      }).join("");

      // 2. 16x16 Element Matrix for selected tile
      let cellsHtml = "";
      for (let lr = 0; lr < 16; lr++) {
        for (let lc = 0; lc < 16; lc++) {
          const gr = tr * 16 + lr, gc = tc * 16 + lc;
          const idx = gr * snap.cols + gc;
          const bg = ddHeatColor(snap.ratio[idx], isLight);
          cellsHtml += `<button type="button" class="dd-cell ${idx === ddSelGlobal ? "is-sel" : ""}" data-dd-cell="${idx}" style="background:${bg}" title="[${gr}, ${gc}] · ${snap.ratio[idx].toFixed(2)}×tol"></button>`;
        }
      }

      // 3. 24-bin log histogram SVG
      const W = 490, H = 104, padL = 28, padR = 10, padT = 22, padB = 18;
      const pw = W - padL - padR, ph = H - padT - padB, bw = pw / 24;
      const tolX = padL + 16 * bw;
      let histBars = `
        <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="var(--prec-border-strong)" stroke-width="1"/>
        <rect x="${tolX.toFixed(1)}" y="${padT}" width="${(W - padR - tolX).toFixed(1)}" height="${ph}" fill="rgba(255,75,123,0.08)"/>
      `;
      snap.bins.forEach((bn, k) => {
        const h = bn.count ? Math.max(2, (bn.count / snap.maxBin) * ph) : 0;
        const x = padL + k * bw + 1.5;
        const y = padT + ph - h;
        const fill = k >= 16 ? "#f05a54" : isLight ? "#9aa5b8" : "#5e6778";
        histBars += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 3).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${fill}"><title>${bn.lo.toExponential(0)}–${bn.hi.toExponential(0)}×tol: ${bn.count}</title></rect>`;
      });
      const histSvg = `
        <svg class="dd-hist" viewBox="0 0 ${W} ${H}">
          ${histBars}
          <line x1="${tolX.toFixed(1)}" y1="${padT - 4}" x2="${tolX.toFixed(1)}" y2="${padT + ph}" stroke="#f05a54" stroke-width="1.3" stroke-dasharray="3 2"/>
          <rect x="${(tolX - 36).toFixed(1)}" y="2" width="72" height="15" rx="7.5" fill="rgba(240,90,84,0.16)" stroke="#f05a54" stroke-width="0.9"/>
          <text x="${tolX.toFixed(1)}" y="12.5" text-anchor="middle" fill="#f05a54" font-size="9" font-weight="700" font-family="var(--font-mono)">容差线 1×tol</text>
          <text x="${padL}" y="${H - 3}" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">1e-4×tol</text>
          <text x="${tolX.toFixed(1)}" y="${H - 3}" text-anchor="middle" fill="#f05a54" font-size="9" font-weight="600" font-family="var(--font-mono)">1×tol</text>
          <text x="${W - padR}" y="${H - 3}" text-anchor="end" fill="var(--muted)" font-size="9" font-family="var(--font-mono)">100×tol</text>
        </svg>
      `;

      const pTiny = ((snap.tiny / snap.total) * 100).toFixed(1);
      const pMid = ((snap.mid / snap.total) * 100).toFixed(1);
      const pOver = ((snap.over / snap.total) * 100).toFixed(2);
      const isBad = snap.ratio[ddSelGlobal] > 1;
      const rStart = tr * 16, cStart = tc * 16;

      bodyHtml = `
        <div class="dd-summary ${fixed ? "is-ok" : ""}">
          <span class="dd-dot ${fixed ? "ok" : ""}"></span>
          <div>${fixed
            ? `已回退 <b>FP32 中间链</b> · <b>0 / 4,096</b> 元素超容差`
            : `QK 提前 BF16 舍入经 Exponential 放大 · <b>${snap.over} / 4,096</b> 超容差（首错 [1, 113]）`
          }</div>
        </div>
        <div class="dd-block">
          <div class="dd-sec-bar">
            <span class="dd-sec-title">Tile 定位 <span class="dd-sec-sub">(${tr}, ${tc})</span></span>
            <span class="dd-sec-sub">按容差比着色</span>
          </div>
          <div class="dd-tiles">${tilesHtml}</div>
        </div>
        <div class="dd-block">
          <div class="dd-sec-bar">
            <span class="dd-sec-title">元素矩阵 <span class="dd-sec-sub">16×16 · 行 ${rStart}–${rStart + 15} · 列 ${cStart}–${cStart + 15}</span></span>
          </div>
          <div class="dd-matrix-split">
            <div class="dd-matrix-wrap">
              <div class="dd-col-axis"><span></span><span>${cStart}</span><span>${cStart + 4}</span><span>${cStart + 8}</span><span>${cStart + 12}</span></div>
              <div class="dd-matrix-inner">
                <div class="dd-row-axis"><span>${rStart}</span><span>${rStart + 5}</span><span>${rStart + 10}</span><span>${rStart + 15}</span></div>
                <div class="dd-matrix">${cellsHtml}</div>
              </div>
            </div>
            <div class="dd-inspector-card">
              <div class="dd-insp-coord">
                <span>[${selR}, ${selC}]</span>
                <span class="dd-badge-st ${isBad ? "bad" : "ok"}">${isBad ? "超容差" : "通过"}</span>
              </div>
              <div class="dd-kv-list">
                <div class="dd-kv"><span>实测</span><b>${fmtSci(snap.values[ddSelGlobal])}</b></div>
                <div class="dd-kv"><span>Golden</span><b>${fmtSci(snap.golden[ddSelGlobal])}</b></div>
                <div class="dd-kv"><span>容差比</span><b class="${isBad ? "bad" : "ok"}">${snap.ratio[ddSelGlobal].toFixed(2)}×tol</b></div>
              </div>
              <div class="dd-nav-row">
                <button type="button" class="dd-step-btn" id="dd-prev-fail" ${snap.fails.length ? "" : "disabled"} title="上一个超差元素">‹</button>
                <span>${curFailRank}/${snap.fails.length}</span>
                <button type="button" class="dd-step-btn" id="dd-next-fail" ${snap.fails.length ? "" : "disabled"} title="下一个超差元素">›</button>
                <button type="button" class="dd-max-btn" id="dd-max-err">最大误差</button>
              </div>
            </div>
          </div>
        </div>
        <div class="dd-block">
          <div class="dd-sec-bar">
            <span class="dd-sec-title">误差分布</span>
            <span class="dd-sec-sub ${snap.over ? "bad" : ""}">超容差 ${pOver}% (${snap.over}/4,096)</span>
          </div>
          <div class="dd-dist-bar">
            <span style="width:${pTiny}%;background:#3a404d"></span>
            <span style="width:${pMid}%;background:#6b7485"></span>
            <span style="width:${pOver}%;background:#f05a54"></span>
          </div>
          ${histSvg}
        </div>
      `;
    }

    drawerRoot.innerHTML = `
      <div class="dd-head">
        <div class="dd-head-top">
          <div class="dd-title-wrap">
            <h2 id="precision-title">qk_exp</h2>
            <span class="dd-pill-role">L${activeLayer} · Rank 4 · FP32</span>
          </div>
          <div class="dd-title-wrap">
            <button type="button" class="dd-fix-mini ${fixed ? "is-fixed" : ""}" id="dd-fix-btn">${fixed ? "已回退 FP32 ↺" : "回退 FP32 中间链"}</button>
            <button type="button" class="dd-close" id="dd-close-btn" aria-label="关闭精度详情">×</button>
          </div>
        </div>
      </div>
      <div class="dd-body">${bodyHtml}</div>
    `;

    drawerRoot.querySelector("#dd-close-btn").onclick = () => setPrecisionDrawer(false);
    drawerRoot.querySelector("#dd-fix-btn").onclick = () => {
      fixed = !fixed;
      refreshAll();
    };
    drawerRoot.querySelectorAll("[data-dd-tab]").forEach((btn) => {
      btn.onclick = () => { ddTab = btn.dataset.ddTab; renderDrawer(); };
    });
    drawerRoot.querySelectorAll("[data-dd-mode]").forEach((btn) => {
      btn.onclick = () => { ddMode = btn.dataset.ddMode; renderDrawer(); };
    });
    drawerRoot.querySelectorAll("[data-dd-tile]").forEach((btn) => {
      btn.onclick = () => {
        const ti = Number(btn.dataset.ddTile);
        const slot = snap.tiles[ti];
        ddSelGlobal = slot.first >= 0 ? slot.first : (Math.floor(ti / 8) * 16) * snap.cols + (ti % 8) * 16;
        renderDrawer();
      };
    });
    drawerRoot.querySelectorAll("[data-dd-cell]").forEach((btn) => {
      btn.onclick = () => { ddSelGlobal = Number(btn.dataset.ddCell); renderDrawer(); };
    });
    drawerRoot.querySelector("#dd-prev-fail")?.addEventListener("click", () => {
      if (!snap.fails.length) return;
      const idx = failPos >= 0 ? (failPos - 1 + snap.fails.length) % snap.fails.length : 0;
      ddSelGlobal = snap.fails[idx];
      renderDrawer();
    });
    drawerRoot.querySelector("#dd-next-fail")?.addEventListener("click", () => {
      if (!snap.fails.length) return;
      const idx = failPos >= 0 ? (failPos + 1) % snap.fails.length : 0;
      ddSelGlobal = snap.fails[idx];
      renderDrawer();
    });
    drawerRoot.querySelector("#dd-max-err")?.addEventListener("click", () => {
      ddSelGlobal = snap.worst;
      renderDrawer();
    });
  }
  function refreshAll() {
    renderHud();
    drawLayerBars();
    renderFront(kinds[ratios[selected]]);
    if ((rankPrimary || rankSplit) && rankPrecisionOpen) {
      rankSceneKey = "";
      renderKVMemory();
    }
    if (drillOpen) renderDrawer();
  }

  window.positionPrecisionBars = () => {
    if (!origin) return;
    drawLayerBars();
  };

  function openPrecision(initialView = 0) {
    if (origin || button.hidden) return;
    if (window.closeExampleTiming) window.closeExampleTiming();
    if (window.profileAtlas?.close) window.profileAtlas.close();
    if (window.servingAtlas369?.active?.()) window.servingAtlas369.back();
    if (window.eplbAtlasOverlay?.active?.()) window.eplbAtlasOverlay.back();
    pausePlayback();
    origin = { view: viewIndex, camera: scene.getAttribute("viewBox"), zoom: sceneZoom };
    if (!rankPrimary && viewIndex !== initialView && viewIndex !== 2) setViewInstant(initialView);
    scene.classList.add("precision-active");
    button.setAttribute("aria-expanded", "true");
    button.setAttribute("aria-pressed", "true");
    get("issue-tags").setAttribute("aria-pressed", "false");
    refreshAll();
    syncRankPrecisionState();
  }

  // Sync HUD view switcher when user cycles view via the top-left dial or opens/closes front layer view
  new MutationObserver(() => {
    if (origin) renderHud();
  }).observe(scene, { attributes: true, attributeFilter: ["data-view"] });
  const frontHost = get("inference-front");
  if (frontHost) {
    new MutationObserver(() => {
      if (frontHost.hidden) { frontDiffOpen = false; lastFocusedKey = ""; document.body.classList.remove("prec-dual-open"); }
      if (origin) renderHud();
    }).observe(frontHost, { attributes: true, attributeFilter: ["hidden"] });
  }

  function close(keepRank = false) {
    if (!origin) return;
    const previous = origin;
    setPrecisionDrawer(false);
    origin = null;
    frontDiffOpen = false;
    rankPrecisionOpen = false;
    compatOpen = false;
    if (rankPrimary && keepRank !== true) setRankPrimary(false, false);
    scene.classList.remove("precision-active");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-pressed", "false");
    get("issue-tags").setAttribute("aria-pressed", "true");
    overlay.replaceChildren();
    renderHud();
    syncCompareBtn();
    renderFront(kinds[ratios[selected]]);
    setViewInstant(previous.view);
    scene.setAttribute("viewBox", previous.camera);
    sceneZoom = previous.zoom;
    if (rankPrimary || rankSplit) {
      rankSceneKey = "";
      rankOverviewCamera = null;
      renderKVMemory();
    }
    updateViewportReadout();
  }

  window.closePrecisionInvestigation = () => close();
  window.openPrecisionInvestigation = () => openPrecision();

  button.onclick = () => (origin ? close(rankPrimary) : openPrecision());
  document.addEventListener("click", (e) => {
    if (e.target.closest("#play")) close();
  }, true);
  get("issue-tags").addEventListener("click", () => {
    if (origin) close(rankPrimary);
  });
  get("layer-timing")?.addEventListener("click", () => {
    if (origin) close(rankPrimary);
  }, true);
  get("profile-mode")?.addEventListener("click", () => {
    if (origin) close(rankPrimary);
  }, true);

  const model = get("model-select");
  model.addEventListener("change", () => close(), true);
  function syncModel() {
    button.hidden = modelId !== "deepseek" || atlasV41Page;
  }
  model.addEventListener("change", syncModel);
  syncModel();

  if (new URLSearchParams(location.search).get("scene") === "precision") {
    const openDefaultPrecision = () => {
      if (button.hidden || origin) return;
      if (typeof restoringScene !== "undefined" && restoringScene) {
        requestAnimationFrame(openDefaultPrecision);
        return;
      }
      openPrecision();
    };
    openDefaultPrecision();
  }
})();


