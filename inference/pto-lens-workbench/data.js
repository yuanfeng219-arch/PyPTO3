const types = {
  performance: '性能回归', hang: '挂死分诊', precision: '精度溯源',
  memory: '内存诊断', serving: '服务分析', review: '调查包复核'
};

const table = (id, title, columns, rows, chart) => ({id, title, columns, rows, chart});
const row = (id, cells, detail, alert = false) => ({id, cells, detail, alert});
const run = (id, label, config, artifacts = [], metrics = []) => ({id, label, config, artifacts, metrics});

const functionTimes = [
  ['decode_orch', 538.4, 566.2, 561, 529.7], ['indexer_score', 61.2, 101.3, 98.7, 64.9],
  ['csa_attn', 92, 90.8, 90.8, 90.6], ['o_proj', 48.3, 47.9, 47.9, 48],
  ['moe_gate', 12.1, 12.4, 12.4, 12.3], ['ep_dispatch', 44, 41.2, 41.2, 41],
  ['expert_ffn', 120.4, 118.9, 118.9, 118.7]
];
const perf = (id, label, warmup, version, column, artifacts = []) => run(id, label,
  {'指标': 'effective_us 中位数', '轮次': 100, 'Warmup': warmup, '输入': '同一 golden_data', 'simpler': version},
  artifacts, functionTimes.map(values => ({name: values[0], value: values[column], unit: 'µs'})));
const timeline = (l4) => table('timeline', '关键路径时间线', ['片段', '起点 / µs', '时长 / µs'], [
  row('indexer', ['indexer_score', 112, 99], '沿函数身份链下钻：indexer_score → indexer_topk。'),
  row('gap', ['关键路径间隙', 211, 62], l4
    ? 'L4 区间 211–273 µs。就绪未派发 47 µs，派发与核启动合计 15 µs。当前实现每行派发一次，适合用粒度 A/B 验证。'
    : 'L1 只看得到 62 µs 间隙。可对这一小段补采 L4，区分就绪未派发与启动开销。', true),
  row('attention', ['csa_attn', 273, 91], '关键路径回到 attention 计算。'),
  row('projection', ['o_proj', 364, 48], '输出投影。')
], 'timeline');

const cards = table('cards', '物理卡通过矩阵', ['物理卡', '通过轮次', '超时快照'],
  Array.from({length: 8}, (_, i) => row('card-' + i, [i, i < 4 ? '0 / 6' : '9 / 9', i < 4 ? (i % 2 ? 'S1 · running stalled' : 'S3 · ready but idle') : '全部通过'],
    i >= 4 ? '同一测试、同一软件版本的通过组。' : i % 2 ? '仍有 AICore 任务在运行，检查是否在等待对端 URMA 完成。' :
    'running=0，async_wait=1。需要设备日志区分待派发与 deferred completion。', i < 4)));
const results = (id, title, cells, detail) => table(id, title, ['观测对象', '结果'], [row(id, cells, detail, true)]);

const tokens = table('tokens', '输出 Token 对照', ['位置', '重放 A', '重放 B'],
  [[1,1124,1124],[2,279,279],[3,4741,4741],[4,220,13383],[5,13,1882]].map(([i,a,b]) =>
    row('token-' + i, [i,a,b], i === 4 ? '首个输出分歧。两个候选的 logit 相差 0.0031，微小数值差即可翻转 greedy 结果。' : i === 5 ? '首个输出分歧后的传播。' : '同一输入、同一 KV 字节下两组结果一致。', i === 4)));
const stages = table('stages', '阶段字节比较', ['阶段', '基准误差', '最大绝对误差'], [
  row('emb', ['embedding', 0, 0], '与第 1 次重放逐字节一致。'),
  row('l0', ['layer 0–11', 0, 0], '与第 1 次重放逐字节一致。'),
  row('l12a', ['layer 12 · attention', 0, 0], 'Q/K/V 投影及 attention 均一致。'),
  row('l12o', ['layer 12 · o_proj', 0, 3.1e-5], '该阶段使用 split-K；可比对部分和、原子累加与固定顺序结果。', true),
  row('lm', ['lm_head', 0, 2.2e-3], '分歧传播到输出 logits。')
]);
const memory = (fixed) => table('dispatch', '环堆派发回放', ['派发批次', 'Ring 2 占用 / %', '回收状态'],
  (fixed ? [24,38,41,39,40,41,40] : [18,33,49,64,82,100,100]).map((v, i) => row('d'+(i+1),
    ['d'+(i+1), v, fixed ? '正常回收' : i >= 5 ? '507018' : i >= 2 ? '水位线停滞' : '正常'],
    fixed ? '修复验证中 16/16 请求完成，Ring 2 峰值 41%。' : i < 2 ? '早期派发占用正常。' :
    'moe_scratch_alloc（0x0002000000000611）自 d3 等待 combine 消费者，last_task_alive 停滞。默认、×2、×4 预算分别在 d6、d11、d21 耗尽。', !fixed && i >= 5)), 'percent');
const groups = table('groups', 'DP 分组对比', ['DP 组', 'Attention 关 / µs', 'Attention 开 / µs', '缓存命中 关 / 开', '抢占 关 / 开'], [
  row('dp0', ['dp0',182,151,'71% / 76%','1 / 3'], '关闭 DPLB 时最慢组。'),
  row('dp1', ['dp1',149,147,'74% / 73%','1 / 2'], '逐步统计取最慢 rank。'),
  row('dp2', ['dp2',171,158,'70% / 58%','1 / 5'], '开启后最慢组，attention 上限下降至 158 µs，前缀命中下降且抢占增加。', true),
  row('dp3', ['dp3',138,152,'75% / 74%','1 / 1'], '开启后 attention 耗时上升。')
]);
const requests = table('requests', '请求下钻', ['请求', 'DP 组', 'TTFT 关 / 开', '事件'], [
  row('r1', ['r1','dp0','±3%','无抢占'], '无需抢占。'),
  row('r3', ['r3','dp2','±3%','无抢占'], '与 r6 共享 6.1K token 前缀。'),
  row('r6', ['r6','dp2','1.52 s / 1.84 s','第 11 步抢占'], 'dp2 当时 token 负载最低。共享前缀页已被逐出，第 11 步回收 KV 页后重放 42 token。', true),
  row('r7', ['r7','dp1','±3%','无抢占'], '无需抢占。')
]);
const servingSummary = table('summary', 'DPLB 开关聚合指标', ['指标', '变化'], [
  row('itl', ['ITL（Token 加权）','−5.6%'], '基于同一批 200 请求。'),
  row('throughput', ['生成吞吐','+11.8%'], '服务端生成吞吐提升。'),
  row('ttft', ['匹配请求 TTFT','+3.1%'], '首 Token 延迟变差。可通过采集 DFX 查看放置、前缀命中与逐请求抢占。', true),
  row('preempt', ['抢占次数','4 → 11'], '按相同请求集合统计。', true)
]);
const perfBase = perf('9c1e', '基线', 10, '18e1841', 1);
const perfCurrent = perf('a3f2', '当前', 5, 'a5349f4', 2, [timeline(false)]);
const perfAligned = perf('aligned', '当前 · 同口径', 10, 'a5349f4', 3, [timeline(false)]);
const perfL4 = perf('trace-l4', '当前 · L4 补采', 10, 'a5349f4', 3, [timeline(true)]);
const perfPatch = perf('b71e', '补丁 A/B', 10, 'a5349f4', 4);

const jobs = [
  {id:'INV-27', type:'performance', title:'V4 Flash Decode 单步时延回退', env:'pypto-lib · a2a3 · Daily CI',
    question:'对齐基准口径，定位 Decode 回退集中在哪个函数与执行片段，并验证派发粒度优化。',
    runs:[perfBase,perfCurrent],
    experiments:[
      ['对齐 Warmup','保持输入与轮次，将当前 Run 的 Warmup 从 5 改为 10。',perfAligned,{view:'compare',baselines:['9c1e']}],
      ['补采关键路径 L4','采集 211–273 µs 区间的就绪、派发和启动事件。',perfL4],
      ['仅切换 simpler','保持其他条件，切回 18e1841 做单变量对照。',run('control','simpler 单变量对照',perfBase.config,
        [results('control','版本对照',['切回 18e1841','560.4 µs'],'对照结果接近同口径当前版本的 561.0 µs。')])],
      ['验证派发粒度 A/B','每 8 行派发一次，与同口径当前 Run 比较。',perfPatch,{view:'compare',baselines:['aligned','trace-l4','a3f2']}]
    ]},
  {id:'INV-31', type:'hang', title:'A5 四卡 URMA Exchange 超时', env:'simpler · A5 四卡 · CI',
    question:'区分超时跟随物理卡还是逻辑 Rank，并确定设备端等待状态。',
    runs:[run('timeout','超时原始 Run',{'测试':'test_exchange_values[4]','退出码':100},[cards])],
    experiments:[
      ['互换 Rank 与物理卡','交换卡 0–3 与卡 4–7 上的逻辑 Rank。',run('swap','卡位互换',{},[results('swap','卡位互换结果',['卡 4–7 / 卡 0–3','3/3 / 0/3 通过'],'失败随物理卡组，仍需核对链路与固件。')])],
      ['低并发串行复现','在相同卡组串行运行，检查主机并发影响。',run('serial','低并发串行',{},[results('serial','串行复现',['卡 0–3','0/2 通过'],'低并发下仍失败，证据不支持主机高并发是必要条件。')])],
      ['采集 ASYNC_WAIT 日志','区分就绪未派发与设备异步完成等待。',run('async','设备日志补采',{'log_level':'v0'},[results('async','异步日志',['卡 0 · ASYNC_WAIT','S6 · async completion wait'],'urma_get pending，mailbox 有 1 条未消费记录。证据支持 deferred completion 等待。')])]
    ]},
  {id:'INV-33', type:'precision', title:'Qwen3-14B Greedy 输出不稳定', env:'pypto-lib · A3 · BF16',
    question:'从首个分歧 Token 追溯到算子阶段，验证数值非确定性的来源。',
    runs:[run('tokens','同输入 8 次重放',{'精度':'BF16','输入':'同一请求 / 同一 KV 字节'},[tokens])],
    experiments:[
      ['执行逐阶段字节比较','相对于第 1 次重放寻找最早的分歧。',run('bisect','阶段比较',{},[stages])],
      ['验证确定性归约','比对 split-K 部分和、原子累加和固定 K 顺序。',run('det','归约重放',{},[table('reductions','归约确定性',['方案','8 次重放'],[
        row('partials',['部分和张量','逐字节一致'],'5 个 split-K 部分和张量一致。'),
        row('atomic',['原子累加','3 种取值'],'120 种可能的累加顺序可解释输出差异。',true),
        row('fixed',['固定 K 顺序','逐字节一致'],'Decode 增加 1.8 µs/step（约 +0.4%）。')
      ])])]
    ]},
  {id:'INV-35', type:'memory', title:'长 Prompt 批量生成报 507018', env:'pypto-serving · A5 · DP4 / EP4',
    question:'回放派发与回收水位，定位耗尽的 Ring 和滞留任务。',
    runs:[run('crash','原始派发回放',{'Batch':16,'配置':'整段 Prefill'},[memory(false)])],
    experiments:[
      ['核对 Ring 预算','对照默认、×2 与 ×4 容量下的故障位置。',run('budget','预算对照',{},[table('budget','预算与耗尽位置',['预算','故障位置'],[
        row('1',['默认','d6'],''),row('2',['×2','d11'],''),row('4',['×4','d21'],'故障点随预算近似线性后移，需追踪回收停滞。',true)
      ])])],
      ['验证 Chunked Prefill','在离线生成路径启用分块 Prefill，重放同一批请求。',run('chunked','分块 Prefill',{'Batch':16,'配置':'Chunked Prefill'},[memory(true)])]
    ]},
  {id:'INV-36', type:'serving', title:'DPLB 提升吞吐但 TTFT 变差', env:'pypto-serving · A5 · DP4 / EP16 / TP4',
    question:'把聚合指标拆到 DP 组和请求，判断放置收益与前缀缓存代价。',
    runs:[run('summary','开关聚合对照',{'负载':'同一批 200 请求','DSpark K':7},[servingSummary])],
    experiments:[
      ['采集 DPLB DFX','使用原负载开关各跑一轮，关联放置、请求与 DP 执行。',run('dfx','DPLB DFX 对照',{'负载':'同一批 200 请求'},[groups,requests])]
    ]},
  {id:'REV-2031', type:'review', title:'复核 PR #2031 调查包', env:'pypto-lib · a2a3 · 来自 INV-27',
    question:'核对冻结环境与调查证据，复现粒度优化结果，记录评审意见。',
    runs:[run('review-env','冻结环境',{},[table('environment','环境核对',['依赖','冻结版本','本地版本'],[
      row('pypto',['pypto','4bd5f16','4bd5f16'],'一致。'),
      row('simpler',['simpler','18e1841','a5349f4'],'复现时使用冻结环境，避免版本变量。',true),
      row('lib',['pypto-lib','17d9f29 + 补丁','17d9f29 + 补丁'],'一致。'),
      row('ptoas',['ptoas','0.67','0.67'],'一致。')
    ])]),perfBase,perfL4,perfPatch],
    evidence:[
      {runId:'trace-l4', view:'timeline', rowId:'gap', title:'关键路径间隙 62 µs', detail:'L4 补采确认其中 47 µs 为就绪未派发。'},
      {runId:'b71e', view:'compare', rowId:'decode_orch', against:'trace-l4', title:'补丁 A/B', detail:'同口径 Decode 单步 561.0 → 529.7 µs。'}
    ],
    experiments:[
      ['使用冻结环境重放','采用调查包冻结的软件版本与相同基准输入，复测补丁。',run('replay','冻结环境复现',{'simpler':'18e1841','Warmup':10,'轮次':100},
        [results('replay','复现结果',['Decode 单步','529.9 µs'],'对照调查包的 529.7 µs，偏差约 +0.04%。')])]
    ]}
];
