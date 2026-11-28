import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const runId = '_jit_l3_decode_csa_20260903_010617';
const sourceRoot = `Data/DeepseekV4/${runId}`;
const run = fileURLToPath(new URL(`../../${sourceRoot}/`, import.meta.url));
const passes = readdirSync(join(run, 'passes_dump')).filter(name => /^\d\d_.*\.py$/.test(name)).sort();
const kernel = 'csa_merge_pack_publish';
const wrapper = `${kernel}_spmd`;
const backend = 'next_levels/decode_csa_test';

function passSource(pass) {
  const file = passes.find(name => Number(name.slice(0, 2)) === pass);
  assert.ok(file, `Missing pass ${pass}`);
  return `passes_dump/${file}`;
}

const sourceLines = source => readFileSync(join(run, source), 'utf8').split(/\r?\n/);

function excerpt(pass, ...anchors) {
  const source = passSource(pass);
  const lines = sourceLines(source);
  const selected = anchors.map(([number, expected]) => {
    const code = lines[number - 1];
    assert.ok(code?.includes(expected), `${source}:${number} expected ${expected}`);
    return { number, code };
  });
  return { pass, source, lines: selected };
}

const data = { runId, sourceRoot, kernel, wrapper, passCount: passes.length };
const [oi, oi1, weighted, accumulated] = [
  'm_cur_oi_inline1216__tile', 'm_cur_oi_inline1216__tile_1', 't__tile_5', 'm_oi_inline1220__tile_1',
];

const bindBefore = excerpt(32, [363, oi + ':'], [366, oi1 + ':']);
const bindAfter = excerpt(33, [561, 'MemRef(mem_vec_15,'], [564, 'MemRef(mem_vec_18,']);
const reuseBefore = excerpt(34, [561, oi + ':'], [564, oi1 + ':'], [597, 'MemRef(mem_vec_28,'], [598, 'MemRef(mem_vec_29,']);
const reuseAfter = excerpt(35, [400, oi + ':'], [403, 'MemRef(mem_vec_18,'], [436, weighted + ':'], [437, accumulated + ':']);
for (const index of [0, 2, 3]) assert.match(reuseAfter.lines[index].code, /MemRef\(mem_vec_15,.*32768\)/);
const memref = line => line.code.match(/pl\.MemRef\((mem_vec_\d+), pl\.const\(\d+, pl\.INT64\), (\d+)\)/);
const reuseRows = [[0, '加载 oi'], [2, '加权结果'], [3, '累积结果']];
const [, shared, bytes] = memref(reuseAfter.lines[0]);
const bindings = {
  rows: reuseRows.map(([index, label]) => ({ label, before: memref(reuseBefore.lines[index])[1] })),
  shared,
  bytes: Number(bytes),
};
assert.equal(new Set(bindings.rows.map(row => row.before)).size, reuseRows.length);
const scopeBefore = excerpt(8, [2145, `name_hint="${wrapper}"`]);
const scopeAfter = excerpt(9, [241, `def ${kernel}(`], [2762, `name_hint="${wrapper}"`], [2763, `self.${kernel}(`]);
const submitAfter = excerpt(10, [411, `def ${wrapper}(`], [412, `self.${kernel}(`], [2973, `pl.spmd_submit(self.${wrapper}`]);
const depsBefore = excerpt(39, [5030, 'deps=[qk_tid_inline1229__ssa_v0, attn_rope_tid_inline1294__ssa_v0]']);
const depsAfter = excerpt(40, [5030, 'deps=[qk_tid_inline1229__ssa_v0, attn_rope_tid_inline1294__ssa_v0]']);

data.events = {
  qkFrontend: {
    title: '前端计算过程', delta: 'Tensor 计算',
    description: '前端 IR 中，Q 与 K 计算分数，经过缩放、加偏置和局部 Softmax，再与 KV 相乘得到输出。',
    after: excerpt(0, [1521, 'qk_bias_row:'], [1552, 'qk_kv:'], [1558, 'qk_q_tile:'], [1559, 'qk_raw:'], [1560, 'qk_scaled:'], [1561, 'qk_scores:'], [1562, 'qk_mi:'], [1563, 'qk_exp:'], [1564, 'qk_li:'], [1565, 'qk_exp_bf16:'], [1566, 'qk_oi:'], [1572, 'sparse_blk_mi:'], [1573, 'sparse_blk_li:'], [1574, 'sparse_blk_oi:']),
  },
  qkTensor: {
    title: 'QK 分数以 Tensor 表达', delta: 'Tensor · FP32',
    description: 'P10 后 qk_raw 是矩阵乘产生的 [32, 128] FP32 Tensor，并由后续缩放操作读取。',
    before: excerpt(9, [1439, 'pl.tensor.matmul']),
    after: excerpt(10, [1538, 'qk_kv_inline2415__rv_v15:'], [1542, 'qk_q_tile_inline2338__ssa_v0:'], [1543, 'pl.tensor.matmul'], [1544, 'pl.tensor.muls'], [1545, 'pl.tensor.col_expand_add'], [1546, 'qk_mi_inline2360__ssa_v0:'], [1547, 'pl.tensor.row_expand_sub'], [1548, 'pl.tensor.exp'], [1549, 'pl.tensor.row_sum'], [1550, 'qk_exp_bf16_inline2322__ssa_v0:'], [1551, 'qk_oi_inline2335__ssa_v0:']),
  },
  qkTile: {
    title: 'QK 分数进入 Acc Tile', delta: 'Tensor → Acc Tile',
    description: 'P11 将 QK 矩阵乘的 [32, 128] FP32 结果降为 Acc Tile。同一混合 Kernel 内，向量缩放继续消费该结果。',
    before: excerpt(10, [1538, 'qk_kv_inline2415__rv_v15:'], [1542, 'qk_q_tile_inline2338__ssa_v0:'], [1543, 'pl.tensor.matmul'], [1544, 'pl.tensor.muls'], [1545, 'pl.tensor.col_expand_add'], [1546, 'qk_mi_inline2360__ssa_v0:'], [1547, 'pl.tensor.row_expand_sub'], [1548, 'pl.tensor.exp'], [1549, 'pl.tensor.row_sum'], [1550, 'qk_exp_bf16_inline2322__ssa_v0:'], [1551, 'qk_oi_inline2335__ssa_v0:']),
    after: excerpt(11, [1659, 'qk_q_tile_inline2338__tile:'], [1660, 'pl.tile.transpose_view'], [1661, 'pl.tile.matmul'], [1662, 'pl.tile.muls'], [1663, 'pl.tile.col_expand_add'], [1665, 'qk_mi_inline2360__tile:'], [1666, 'pl.tile.row_expand_sub'], [1667, 'pl.tile.exp'], [1669, 'pl.tile.row_sum'], [1670, 'qk_exp_bf16_inline2322__tile:'], [1671, 'qk_oi_inline2335__tile:']),
  },
  qkL0: {
    title: '分块累加生成 qk_raw', delta: 'K = 512 · 每步 128',
    description: 'P17 将一次 QK Tile 矩阵乘改为沿 K 维分块累加。输出仍为 [32, 128] FP32 Acc Tile。',
    before: excerpt(16, [1660, 'pl.tile.matmul']),
    after: excerpt(17, [1698, 'qk_q_tile_inline2338__tile:'], [1699, 'pl.tile.transpose_view'], [1701, 'pl.pipeline(0, 512, 128'], [1702, 'pl.Mem.Left'], [1703, 'pl.Mem.Right'], [1704, 'pl.tile.matmul_acc'], [1705, 'pl.yield_'], [1706, 'pl.tile.muls'], [1707, 'pl.tile.col_expand_add'], [1709, 'qk_mi_inline2360__tile:'], [1710, 'pl.tile.row_expand_sub'], [1711, 'pl.tile.exp'], [1713, 'pl.tile.row_sum'], [1714, 'qk_exp_bf16_inline2322__tile:'], [1718, 'qk_oi_inline2335__tile_l0_a:'], [1719, 'qk_oi_inline2335__tile_l0_b:'], [1720, 'qk_oi_inline2335__tile_l0_c_acc:'], [1721, 'qk_oi_inline2335__tile:']),
  },
  qkSplit: {
    title: '混合 Kernel 拆分与交接', delta: 'Acc → push/pop → Vec',
    description: 'P23 将 qk_pv 拆为 AIC 和 AIV。AIC 将 Acc 上的 qk_raw 推入跨核 pipe，AIV 取出 Vec Tile，执行缩放后释放槽位。',
    before: excerpt(22, [1670, 'FunctionType.InCore'], [1777, 'pl.tile.matmul_acc'], [1778, 'pl.yield_'], [1779, 'pl.tile.move'], [1780, 'pl.tile.muls']),
    after: excerpt(23, [1713, 'FunctionType.AIC'], [1717, 'slot_size=16384'], [1816, 'qk_q_tile_inline2338__tile:'], [1817, 'pl.tile.transpose_view'], [1820, 'pl.Mem.Left'], [1821, 'pl.Mem.Right'], [1822, 'pl.tile.matmul_acc'], [1823, 'pl.yield_'], [1824, 'tpush_to_aiv'], [1826, 'pl.tile.tpop_from_aiv'], [1828, 'qk_oi_inline2335__tile_l0_a:'], [1829, 'qk_oi_inline2335__tile_l0_b:'], [1830, 'qk_oi_inline2335__tile_l0_c_acc:'], [1831, 'qk_oi_inline2335__tile:'], [1850, 'FunctionType.AIV'], [1854, 'size=32768'], [1855, 'slot_size=16384'], [1870, 'tpop_from_aic'], [1871, 'pl.tile.muls'], [1872, 'tfree_to_aic'], [1873, 'pl.tile.col_expand_add'], [1875, 'pl.tile.row_max'], [1876, 'pl.tile.row_expand_sub'], [1877, 'pl.tile.exp'], [1879, 'pl.tile.row_sum'], [1880, 'qk_exp_bf16_inline2322__tile:'], [1881, 'pl.tile.tpush_to_aic'], [1916, 'FunctionType.Group']),
  },
  qkSlots: {
    title: '为 Cube → Vector 交接建立槽位', delta: '2 × 16 KiB',
    description: 'P23 在 AIV 侧保留 32 KiB 的 C2V 缓冲，由 AIC 侧导入。初始化声明两个 16 KiB 的槽，每槽能容纳一块 qk_raw。',
    before: excerpt(22, [1779, 'pl.tile.move']),
    after: excerpt(23, [1716, "peer_func='qk_pv_aiv'"], [1717, 'slot_size=16384, slot_num=2'], [1854, 'size=32768'], [1855, 'slot_size=16384, slot_num=2']),
  },
  outline: {
    title: '计算区域外提为 Kernel', delta: 'SPMD 区域 → Kernel 调用',
    description: 'P09 将发布区域里的计算外提为 csa_merge_pack_publish，原 SPMD 区域改为调用这个函数。',
    before: scopeBefore, after: scopeAfter,
  },
  submit: {
    title: '形成 SPMD 提交', delta: '区域调用 → 48 blocks',
    description: 'P10 生成 SPMD wrapper 和提交点，设备泳道可按这个 wrapper 定位。',
    before: excerpt(9, [2762, `name_hint="${wrapper}"`], [2763, `self.${kernel}(`]), after: submitAfter,
  },
  tile: {
    title: 'Tensor 切片降为 Tile', delta: 'Tensor slice → Vec load',
    description: '两段 IR 按输入、索引和形状建立对应关系。16 × 512 FP32 保留，读取变为显式 tile.load。',
    before: excerpt(10, [284, 'pl.tensor.slice']), after: excerpt(11, [293, 'pl.tile.load']),
  },
  expand: {
    title: '展开为两个阶段实例', delta: '1 → 2 个 oi 加载实例',
    description: 'P30 展开循环，两个加载分别带有 0:0 与 0:1 的阶段标记。实际执行重叠需由设备记录确认。',
    before: excerpt(29, [297, 'pl.pipeline(1, 5, stage=2'], [301, oi + ':']),
    after: excerpt(30, [358, 'pl.pipeline(1, 5, 2, stage=1'], [362, '"0:0"'], [400, '"0:1"']),
  },
  bind: {
    title: '为两个实例绑定槽位', delta: '绑定 mem_vec_15 / 18',
    description: 'P33 让阶段 0:0 与 0:1 的 oi 加载分别引用 mem_vec_15 和 mem_vec_18，每个槽位 32 KiB。',
    before: bindBefore, after: bindAfter,
  },
  reuse: {
    title: '三个值开始共享缓冲', delta: '3 → 1 个槽位',
    description: '阶段 0:0 的加载、加权和累积结果改为共用 mem_vec_15（32 KiB）。阶段 0:1 的对应加载仍引用 mem_vec_18。',
    before: reuseBefore, after: reuseAfter, bindings,
  },
  address: {
    title: '分配两个加载槽的地址', delta: 'mem_vec_18 · 地址 32832 B',
    description: 'P36 给槽位分配地址。mem_vec_15 留在 Vec 起始的 0 B，另一阶段加载的 mem_vec_18 落在 32832 B。',
    before: excerpt(35, [400, 'MemRef(mem_vec_15, pl.const(0,'], [403, 'MemRef(mem_vec_18, pl.const(0,']),
    after: excerpt(36, [400, 'MemRef(mem_vec_15, pl.const(0,'], [403, 'MemRef(mem_vec_18, pl.const(32832,']),
  },
  deps: {
    title: '提交点保留显式前驱', delta: '2 → 2 条显式依赖',
    description: 'qk_pv 和 rope_cs 两个显式前驱在前端已经声明。P40 前后检查同一个提交点，两条边都保留。',
    before: depsBefore, after: depsAfter,
  },
  fence: {
    title: '通信写入后插入 Fence', delta: '0 → 2 处 GM Fence',
    description: 'P50 在该 Kernel 的两处 Put 之后各插入一个 Fence。Notify 位于循环之外。这是同一 Kernel 的通信顺序变化。',
    before: excerpt(49, [602, 'pld.tile.put'], [606, 'pld.tile.put'], [610, 'pld.system.notify']),
    after: excerpt(50, [606, 'pld.tile.put'], [607, 'pl.system.fence'], [611, 'pld.tile.put'], [612, 'pl.system.fence'], [616, 'pld.system.notify']),
  },
};

function callSites(source, pattern, expected, block) {
  const lines = sourceLines(source);
  const start = block ? lines.findIndex(line => line.trim() === `#if defined(${block})`) + 1 : 0;
  const end = block ? lines.findIndex((line, index) => index >= start && line.trim() === `#endif // ${block}`) : lines.length;
  assert.ok(!block || (start > 0 && end > start), `Missing ${block} in ${source}`);
  const matches = lines.slice(start, end).flatMap((code, index) => pattern.test(code)
    ? [{ number: start + index + 1, code: code.trim().replace(/loc\("[^"]*[\\/]([^"\\/]+)"/g, 'loc("$1"') }]
    : []);
  assert.deepEqual(matches.map(line => line.number), expected, `QK handoff call sites changed in ${source}`);
  return { source, lines: matches };
}

data.events.qkSplit.lowering = {
  tpush_to_aiv: {
    final: callSites(passSource(51), /pl\.tile\.tpush_to_aiv\(qk_raw\w*, split=0\)/, [2754, 2768]),
    pto: callSites(`${backend}/ptoas/qk_pv.pto`, /\bpto\.tpush_to_aiv\b/, [261, 294]),
    cce: callSites(`${backend}/kernels/aic/qk_pv_aic.cpp`, /\bTPUSH<.*Tile<TileType::Acc, float, 32, 128,/, [535, 626], '__DAV_CUBE__'),
  },
  tpop_from_aic: {
    final: callSites(passSource(51), /qk_raw\w*:.*pl\.tile\.tpop_from_aic\(split=0\)/, [2849, 2908]),
    pto: callSites(`${backend}/ptoas/qk_pv.pto`, /\bpto\.tpop_from_aic\b/, [454, 552]),
    cce: callSites(`${backend}/kernels/aiv/qk_pv_aiv.cpp`, /\bTPOP<.*Tile<TileType::Vec, float, 32, 128,/, [986, 1275], '__DAV_VEC__'),
  },
};

const qkWorkers = ['qk_pv_aic_spmd', 'qk_pv_aiv_spmd'];
const workerCounts = { [wrapper]: 48, [qkWorkers[0]]: 24, [qkWorkers[1]]: 48 };

data.ranks = [0, 1].map(rank => {
  const directory = `dfx_outputs/rank${rank}/d0`;
  const files = readdirSync(join(run, directory)).filter(name => /^merged_swimlane_.*\.json$/.test(name));
  assert.equal(files.length, 1, `Expected one merged trace for rank ${rank}`);
  const source = `${directory}/${files[0]}`;
  const { traceEvents } = JSON.parse(readFileSync(join(run, source), 'utf8'));
  const worker = traceEvents.find(event => event.name === 'process_name' && event.args?.name === 'Worker View');
  assert.ok(worker, `Worker View missing for rank ${rank}`);
  const threadNames = new Map(traceEvents.filter(event => event.pid === worker.pid && event.name === 'thread_name')
    .map(event => [event.tid, event.args.name]));
  const events = traceEvents.filter(event => event.ph === 'X' && event.pid === worker.pid && Object.hasOwn(workerCounts, event.name.split('(')[0]))
    .map(event => ({
      kernel: event.name.split('(')[0],
      task: event.name.slice(event.name.indexOf('(') + 1, -1),
      core: Number(event.args['event-hint'].match(/CoreId:(\d+)/)[1]),
      lane: threadNames.get(event.tid),
      start: event.ts,
      duration: event.dur,
      kernelDuration: event.args['kernel-duration-us'],
      localSetup: event.args.local_setup_us,
    })).sort((a, b) => a.core - b.core);
  for (const [kernel, count] of Object.entries(workerCounts)) {
    const matching = events.filter(event => event.kernel === kernel);
    assert.equal(matching.length, count, `Unexpected worker count for ${kernel} on rank ${rank}`);
    assert.equal(new Set(matching.map(event => event.core)).size, count);
  }
  assert.equal(new Set(events.filter(event => qkWorkers.includes(event.kernel)).map(event => event.task)).size, 1);
  for (const event of events) {
    assert.ok(event.lane && Number.isFinite(event.start) && event.duration > 0);
    assert.ok(Math.abs(event.duration - event.kernelDuration - event.localSetup) < 0.001);
  }
  return { rank, source, events };
});

const output = `// Generated by build-data.mjs from the local run.\nwindow.CSA_OBJECT_RUN = ${JSON.stringify(data, null, 2)};\n`;
const destination = new URL('./run-data.js', import.meta.url);
if (process.argv.includes('--check')) {
  assert.equal(readFileSync(destination, 'utf8'), output, 'Run node build-data.mjs to refresh run-data.js');
} else {
  writeFileSync(destination, output);
}
console.log(`${data.passCount} snapshots, ${Object.keys(data.events).length} evidence pairs, ${data.ranks.map(rank => rank.events.length).join('/')} worker events across both cases`);

