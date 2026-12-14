/* Isolated, deterministic fault-injection evidence. Never registered as a device dump. */
(function (global) {
  'use strict';
  const storage = new ArrayBuffer(4), floats = new Float32Array(storage), bits = new Uint32Array(storage);
  function bf16(x) {
    floats[0] = x;
    if (!Number.isFinite(floats[0])) return floats[0];
    const u = bits[0];
    bits[0] = ((u + 0x7fff + ((u >>> 16) & 1)) & 0xffff0000) >>> 0;
    return floats[0];
  }
  const atol = 1e-4, rtol = 1 / 128;
  function compare(actual, golden) {
    let failed = 0, maxAbs = 0, maxRatio = 0, worst = 0, first = -1, nonfinite = 0;
    actual.forEach((v, i) => {
      const g = golden[i], error = Math.abs(v - g), limit = atol + rtol * Math.abs(g);
      if (!Number.isFinite(v) || !Number.isFinite(g)) { nonfinite++; failed++; if(first < 0) first = i; worst = i; return; }
      if (error > limit) { failed++; if(first < 0) first = i; }
      if (error / limit > maxRatio) { maxRatio = error / limit; worst = i; }
      maxAbs = Math.max(maxAbs, error);
    });
    return { failed, count: actual.length, maxAbs, maxRatio, worst, first, nonfinite, pass: failed === 0 };
  }
  function generate(seed = 43) {
    let randomState = seed >>> 0;
    const random = () => { randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0; return randomState / 4294967296; };
    const M = 32, N = 128, K = 512, D = 512;
    const sample = (size, gain) => Array.from({ length: size }, () => bf16((random() * 2 - 1) * gain));
    const q = sample(M * K, 2), kv = sample(N * K, 2), v = kv;
    // SB0 has 128 valid slots in this example: source sparse_bias is additive zero.
    const bias = Array(N).fill(0), scale = 1 / Math.sqrt(K);
    function path(mode) {
      const f = mode === 'golden' ? x => x : Math.fround;
      const dot = (length, get) => { let sum = 0; for (let k = 0; k < length; k++) sum = f(sum + f(get(k))); return sum; };
      const raw = Array.from({ length: M * N }, (_, i) => dot(K, k => q[Math.floor(i / N) * K + k] * kv[(i % N) * K + k]));
      const sent = raw.map(x => mode === 'fault' ? bf16(x) : x);
      const scores = sent.map((x, i) => f(f(x * scale) + bias[i % N]));
      const max = Array.from({ length: M }, (_, r) => Math.max(...scores.slice(r * N, (r + 1) * N)));
      const exp = scores.map((x, i) => f(Math.exp(f(x - max[Math.floor(i / N)]))));
      const sum = Array.from({ length: M }, (_, r) => dot(N, k => exp[r * N + k]));
      // Preserve the algorithm's intentional cast before PV in every path.
      const expBf16 = exp.map(bf16);
      const oi = Array.from({ length: M * D }, (_, i) => dot(N, k => expBf16[Math.floor(i / D) * N + k] * v[k * D + i % D]));
      const output = oi.map((x, i) => f(x / sum[Math.floor(i / D)]));
      return { q, kv, bias, raw, sent, scores, max, exp, sum, expBf16, oi, output };
    }
    const golden = path('golden'), normal = path('normal'), fault = path('fault');
    const checkpoints = [
      { id: 'q', label: 'Q / KV', name: 'qk_q_tile', shape: [M, K], type: 'BF16 输入', note: 'Q 与 KV 输入不变；PV 直接使用同一完整 KV（128×512）作为 V。' },
      { id: 'raw', label: 'QK · 舍入前', name: 'qk_raw', shape: [M, N], type: 'BF16 × BF16 → FP32', note: '两条路径保留 FP32 累加。此处尚未注入故障。' },
      { id: 'sent', label: 'QK · 送出', name: 'qk_raw_sent', shape: [M, N], type: '正常 FP32 / 故障 BF16 → FP32', note: '唯一注入点：QK 结果送入 Scale + Bias 前，提前进行一次 BF16 舍入。类型链违例与数值超差分别核查。' },
      { id: 'scores', label: 'Scale + Bias', name: 'qk_scores', shape: [M, N], type: 'FP32', note: '同一缩放与偏置，从各自 QK 送出数据派生；误差继续传播。' },
      { id: 'exp', label: 'Softmax', name: 'qk_exp', shape: [M, N], type: 'FP32 → qk_exp_bf16', note: '稳定 Softmax：减行最大值再取指数；保留算法原有 BF16 Cast，不归因为指数溢出或分母下溢。' },
      { id: 'oi', label: 'PV', name: 'qk_oi', shape: [M, D], type: 'BF16 × BF16 → FP32', note: 'qk_oi 是块内未归一化加权和，并非整个算子的最终输出。' },
      { id: 'output', label: '块输出', name: 'block_normalized', shape: [M, D], type: 'FP32', note: '仅此单块归一化输出；未覆盖多块 Merge、inverse-RoPE 或输出投影。' },
      { id: 'final', label: '最终输出', name: 'operator_output', shape: null, type: '未采集', note: '历史场景 #4 Golden 失败；此输入没有完整算子最终输出 Dump，不能由单块演算认定其已通过。' }
    ];
    const order = ['raw', 'sent', 'scores', 'max', 'exp', 'sum', 'expBf16', 'oi', 'output'];
    const firstFailure = order.find(key => !compare(fault[key], golden[key]).pass) || null;
    return { firstFailure, id: `precision-seed-${seed}-full-v2`, seed, dimensions: { M, N, K, D }, atol, rtol, golden, normal, fault, checkpoints };
  }
  const api = Object.freeze({ bf16, compare, generate });
  global.PtoCsaPrecisionEvidence = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
