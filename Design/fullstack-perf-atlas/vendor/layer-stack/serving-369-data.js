(() => {
  const serving = 'https://github.com/hw-native-sys/pypto-serving/';
  const lib = 'https://github.com/hw-native-sys/pypto-lib/';
  const source = {
    issue: serving + 'issues/369', 355: serving + 'pull/355', 364: serving + 'pull/364',
    387: serving + 'pull/387', 1916: lib + 'pull/1916', 1970: lib + 'pull/1970',
    1902: lib + 'pull/1902', 1951: lib + 'pull/1951'
  };
  const experiments = [];
  function add(id, name, status, targets, before, after, readings, evidence, refs = []) {
    experiments.push({id, name, status, targets: targets.split(' '), before, after, readings, evidence, refs});
  }
  const ttft = (a,b) => ['TTFT','ms',a,b];
  const tpot = (a,b) => ['TPOT','ms/token',a,b];
  const first = '四卡 TP1/DP4/EP4 · K5 · chunk 128 · 请求中位数';
  const combined = '18881 A5 · V4.1-Flash-1017 · TP1、DP=EP=卡数 · K5 · chunk 512 · 请求中位数。AgentX 每档 96 条，服务槽位上限 32。';
  add('1','Prefill 滑窗地址复用','保留','swa input','分别生成每个 query 的地址窗口','一条地址序列，按 query 切片',
    [['地址准备','ms/请求',46.20,9.86],ttft(970.05,957.38),tpot(26.27,26.11)],
    first+'。地址准备为每请求累计耗时的中位数。逐题配对 TTFT 中位数快 31.42 ms，14/16 更快；288 组 CPU 元数据一致。触发条件为 scratch 段且 query 数 > 1；短窗口左对齐，以 −1 补齐。读地址由已缓存历史位置和当前 scratch 位置拼接。',[355]);
  add('B1','空闲 Rank 的本地 Attention','保留 · 待设备复测','attention moe','本地 Attention + 专家交换','双零时绕过本地 Attention，专家交换保留',
    [['历史配对 TPOT 节省 · 轮 1','ms/token',0.392],['历史配对 TPOT 节省 · 轮 2','ms/token',0.331]],
    '历史四卡 K5、chunk 512、并发 1，两轮均 16/16 更快，输出和接受轨迹一致。当前 d5d6bb1f 以 Attention token 和源 MoE token 双零为条件，绕过本地 Attention 与 Engram，交替复用残差缓冲。EP8 Decode 已编译，缺当前版本独立设备计时。',[1970]);
  add('A5','DSpark 动态验证头','保留','head','固定投影 80 行','本地有效行按 16 对齐，按有效行采样',[],
    'Lib #1916 的 TP1 l3_decode_fwd_dspark 路径。TP>1 独立入口用组内最大有效行对齐，采样仍取本地行。TP2 用例两 rank 为 0、18，有效输出一致，80 → 32 行。服务端对照来自移除开关前，四卡 TP1/DP4/EP4、K5、chunk 512，两侧均启用方向 1、4。串行完整预热 16 题；并发 9 每侧一次。并发 12 在 Prefill 回放起点检查失败。',[1916,355]);
  add('X3','Prefill 预算按 DP Rank 分配','舍弃','input','全局 Prefill 预算','各 DP Rank 独立预算',
    [['TTFT','s',43.60,20.82],tpot(289.20,1103.33),['输出逐 token 一致','请求', '73/96']],
    '八卡 K5 · AgentX 并发 32 · 96 请求 · 热机基线。Issue 给出预算归属和汇总结果，未公开单 Rank 配额或运行分配。');
  add('364','#364 组合增量','候选 · 同机实测','upload graph slab decode','B：#387 + #355','C：B + #364 及修复',[],
    combined+' B → C。C 每 DP Decode 容量 4，MoE slab 上限 192。四卡用 512 图处理尾块，八卡满足条件时使用 192 短尾图。串行输出一致，AgentX 有跨版本差异。硬件数据来自变基前集成树；变基运行时文件与测量实现一致，复查了 Python 编译与 diff。',[364,387,1951]);
  add('355','#355 两项改动同栈对照','保留 · 同机实测','swa drafter','A：#384 + #387（32bcfa208908）','B：A + #355（6528e0502364）',[],
    combined+' A → B。Lib Prefill 6983b7729724，Decode 37cfe40d7f64；PyPTO cb8de0ecc7bc，CANN 9.3.0。组合读数覆盖滑窗地址和 RoPE 绑定。AgentX 输出差异原因待查。',[355,387]);
  add('2','压缩 KV 地址批量生成','舍弃','compressed','按 token 准备地址','C1A/C2A 写地址与 RoPE 位置批量生成',[['地址准备','ms',8.95,3.14],ttft(1001.26,999.02),tpot(26.13,26.61)],first+'。576 组元数据一致，TTFT、TPOT 配对区间跨零。');
  add('3','共享 packed embedding','舍弃','upload','元数据与上传各自打包','同拓扑共用一次打包',[['begin_step 配对节省','ms',13.25],ttft(996.39,994.05),tpot(26.05,26.88)],first+'。两项端到端配对区间跨零。');
  add('4','复用 drafter RoPE 表','保留','drafter','重复绑定并传入 RoPE 表','原始 cos/sin 绑定设备常驻表，自定义表沿旧路径',[ttft(1026.73,1020.91),tpot(27.13,26.48)],first+'。TPOT 配对差 −0.15，95% 区间 [−1.31, +1.05] ms/token。',[355]);
  add('A4','固定 K5 小验证头（方向 5）','历史 · 已替换','head','完整图投影 80 / 采样 72 行','各 DP rank 仅首槽活跃时，使用独立小图 16 / 6 行',[ttft(1038.18,1085.35),tpot(31.40,28.20)],first+'。ABBA 两对方向相反；额外启动和常驻成本。',[355,1916]);
  add('1+2+3','三项 Prefill 组合','历史','swa compressed upload','原 Prefill','方向 1、2、3 同开',[ttft(1027.56,967.90)],'Decode 使用完整验证头。',[355]);
  add('1+4+5','早期固定小头整网组合','历史 · 异栈','swa drafter head','官方历史基线 37578bb / eac6fb1','c75ce52 / 00deb150',[ttft(760.46,730.84),tpot(19.61,19.31)],'四卡 K5、chunk 512、并发 1；两侧各 32 请求。卡组、预热、ABI 与接受率不同。候选两轮 TTFT 717.77 / 737.02、TPOT 19.28 / 19.35。',[355]);
  add('A2','C1A Q-A 短行分块','保留','query','M80','≤16 活跃行用 M16',[['算子','µs',229.810,225.592]],'f1515e4c · A5 · 6 行 · 位置 8192 · 单项中位数，数值通过。',[1970]);
  add('A3','TP1 最终词表投影短行分块','保留','head','原词表投影分块','短行 M16',[['设备中位数 · 1','µs',581.59,552.08],['设备中位数 · 2','µs',584.51,549.73],['历史四卡 TPOT','ms/token',13.934,13.658]],'dcc4c731 · 16 输出行、6 有效。两组设备对照，logits 校验通过；历史 16/16 更快。',[1970]);
  add('E1','专家提交与 HC Sinkhorn','保留','moe ffnpost','独立 HC 工作在前','先提交融合专家，再执行独立 HC Sinkhorn',[['单层 EP8 · 1','ms',2.060,1.946],['单层 EP8 · 2','ms',2.142,2.044]],'401c1d86 · 物理容量 80，6 token 集中于一张卡，三项参考输出通过。当前 PR 范围以提交为准。',[1970]);
  add('G3','Prefill Q / 输出工作区','保留 · 待整网复测','attention output','固定 Q 与输出暂存容量','以编译容量向上对齐至 256 行，保持既有 query tile 与 stride',[['192 尾块','MiB',128,32],['512 满块','MiB',128,64]],'f8ca4a46 · CP2 SWA、EP8 完整图通过编译。有效区域写入 550.78 → 549.19 µs / 1427.25 → 1430.63 µs。当前 PR 另有单卡 C2A 层耗时，缺独立 TTFT。',[1970]);
  add('1970','#1970 五项筛选组合','保留 · 待整网复测','query attention moe head','各实验基线','A2、A3、B1、E1、G3',[],'五项局部、历史或编译证据分别见单项。组合 TTFT、TPOT 待测。',[1970]);

  // Direction records share the same object binding and before/after layout.
  const directions = [
    ['A1','索引候选池 worker','removed','indexer','按原任务范围归约','按活跃行分配，上限 32，只归约已写标志','6 行 229.81 → 227.27 µs，分布重叠。'],
    ['A6','投影小行块','removed','query kvproj output','原行块与循环范围','缩小 Q/KV、O 行块与逆旋转量化循环','小行 O 候选 TPOT 16.230 ms/token；进一步收缩后 16/16 变慢。'],
    ['A7','Q-A 与 KV 混合任务','trial','query kvproj','独立投影任务','同一混合任务','四卡候选 TPOT 14.566 ms/token；16/16 输出与轨迹一致。'],
    ['A8','索引规划移至设备','trial','indexer attention','主机侧规划','设备规划分组、标志与暂存','设备路径跑通；单独规划候选 TPOT 16.936 ms/token。'],
    ['A9','C1A 重排运行时','trial','indexer','Ring','HBG','同算子 585.61 → 229.81 µs。'],
    ['B2','跳整个 MoE gate','trial','moe','执行 gate','空闲 Rank 跳 gate','稀疏 EP8 单层 2.118 → 2.410 ms。'],
    ['B3','跳路由数组填充','trial','moe','填充路由数组','空闲 Rank 跳填充','同 B2 基线，2.118 → 2.153 ms。'],
    ['B4','空闲 Rank 的专家输入','removed','moe','共享专家计算与本地传输','分别测试跳共享专家、跳本地传输','后者四卡 TPOT 14.442 → 14.422 ms/token。'],
    ['B5','空闲分区裁剪草稿与采样','removed','drafter head','草稿、门控、采样原范围','裁剪空闲分区，另试裁剪 TP1 目标采样','门控配对节省 0.045 ms/token、区间跨零；采样变体慢约 0.10 ms/token。'],
    ['B6','按位图跳空专家','removed','moe','遍历专家','跳过无 token 专家','四卡 TPOT 14.442 → 14.378 ms/token，配对区间跨零。'],
    ['C1','持久化融合专家','upstream','moe','分离专家执行','持久化融合；另做 BF16 移植','原生投影配置 TPOT 16.997 → 13.385 ms/token，worker 52.88 → 40.87 ms/轮；BF16 候选 TPOT 14.442 ms/token。'],
    ['C2','专家入口吸收量化','trial','moe','独立 BF16 输入量化','融合入口内量化','四卡 TPOT 14.442 → 14.628 ms/token。'],
    ['C3','流式读取 W1/W3','removed','moe','现有权重与 scale 读取','流式读并检查 FP4 溢出','四卡 TPOT 14.442 → 14.379 ms/token，配对中位数省 0.024。'],
    ['C4','W13 半块缓存','trial','moe','重复读相邻半块','缓存相邻半块','四卡 TPOT 14.442 → 14.542 ms/token。'],
    ['C5','交错 gate/up 上传','removed','upload moe','原 gate/up 布局','交错 64 字节半块，两端对齐','四卡候选 TPOT 14.472 ms/token，输出与轨迹通过。'],
    ['C6','专家任务游标','removed','moe','原 W13/W2 任务','重排分块游标与任务','游标候选四卡 TPOT 16.162 ms/token，16/16 一致。'],
    ['C7','共享专家 K 面板','history','moe','历史原面板','512 宽面板，调整打包和上传','单项配对曾省 0.101 ms/token；叠加 HC 后 13.0215 → 12.7400、12.7914 → 13.0851 ms/token。'],
    ['C8','融合专家计算簇','removed','moe','原计算簇','16 簇','初版报 507018；修复后 EP8 四轮 1.980 → 1.892、1.811 → 2.254、1.977 → 2.281、2.288 → 2.090 ms。'],
    ['C9','专家调度边界','removed','moe','内层 scope 与原等待点','移除 scope，分别试合并等待','去 scope 候选四卡 TPOT 16.207 ms/token；合并等待无稳定收益。'],
    ['C10','Prefill 专家内部 slab','trial','slab','外层 512、内部 80（历史四卡）','内部 256；融合另测 64/128/512','历史 TTFT 714.35 → 430.30 ms。普通 runtime 融合 64 行为 462.26 ms；其他组合出现超时。',364],
    ['D1','Gate 投影计算簇','upstream','moe','上限 16 簇','上限 32 簇','旧单卡 6 行 100.163 → 99.927 µs；72 行 120.637 → 110.431 µs。上游已按任务和可用簇分配。'],
    ['D2','SIMT 直接发目标槽','history','moe','原路由发布','一个 SIMT 块容纳时直接发槽位','曾 16/16 更快；叠加快 Prefill 后两轮配对快 0.130、慢 0.069 ms/token。'],
    ['D3','向量发布路由元数据','trial','moe','逐元素发布','连续段向量拷贝；另试复用输出缓冲','向量版跑通，复用遇到物理 16 行与逻辑 6 行冲突。'],
    ['D4','空源分区头部','removed','moe','原头部发布范围','每目的 Rank 只写一条空头部','四卡候选 TPOT 16.136 ms/token，接近同期对照。'],
    ['D5','按 Rank 合并到达通知','trial','moe','逐行通知和计数','展平或并行发布','有布局和设备实验，端到端收益未稳定。'],
    ['D6','接收等待依赖','removed','moe','原等待注册和同步点','提前注册、缩到单来源依赖','四卡多项 TPOT 约 16.16–16.25 ms/token。'],
    ['D7','专家通信屏障','removed','moe','本地发布与跨卡通知各自同步','共用屏障','保存了独立变体及时间线，整网收益未确认。'],
    ['D8','HC 直接写专家窗口','trial','ffnpre moe','中间输出再写专家窗口','HC 直写，保留发布计数与栅栏','通用 scale 版数值不符；恢复后 EP8 单层 2.1817 ms，基线 2.0763 / 2.0898 ms。'],
    ['E2','专家尾部融合 HC 残差','trial','moe ffnpost','专家输出与 HC 展开分离','专家尾部融合展开','四卡 TPOT 14.442 → 13.852，八卡容量 4 为 14.688 → 14.793 ms/token。'],
    ['E3','逆 RoPE 量化与 O-A 融合','removed','output','分离执行','原生融合；另试纯 DSL','最优组合 TPOT 12.4218 ms/token；纯 DSL 局部变慢，原生新增 kernel 撤回。',1951],
    ['E4','合并 O-A / O-B','trial','output','两个投影','合并投影','独立候选编译失败。'],
    ['E5','HC 投影与 Sinkhorn 形状','trial','ffnpre ffnpost','原 tile、行范围及形状','M16、活跃行、调整 Sinkhorn','有正确性及四卡结果，整网收益未稳定。'],
    ['E6','HC RMS 与混合任务','trial','ffnpre','原 RMS 归约和缓冲','调整流水；另试 RMS/线性混合','EP8 RMS 2.053 ms，基线 2.020 / 2.059 ms；四卡混合任务配对慢 0.484 ms/token。'],
    ['E7','Prefill HC 输入广播','trial','input pre','重复展开','用广播表达','组合 TTFT 323.45 → 318.17 ms，Lib 单项未隔离。'],
    ['F1','Bootstrap 提交合并','history','drafter','每 Rank 五次提交','原顺序合为一次','四卡独立 bootstrap 19.92 → 12.93 ms。'],
    ['F2','Prefill 写 draft context KV','tracked','drafter','旧 terminal bootstrap 准备','hidden taps → 归一化 / 量化 → draft 滑窗 KV','active_count 4、0 局部无行差异，缺单项 TTFT。',1902,387],
    ['F3','Proposal-first 与 KV 写入','tracked','drafter head','原轮次提交路径','拆 propose / verify / KV 写入，按有效 token 写','两轮设备局部核对 token、metadata、接受数与 cache slot 一致，Serving 单项性能待测。',1902,387],
    ['F4','草稿投影 MXFP8','trial','drafter','BF16','原生 MXFP8 与 accept-state 改动','最终 token 16/16 相同，逐轮草稿轨迹 3/16。'],
    ['G1','Host Build Graph 移植','trial','graph','原图执行','重建 recurrent、backbone、prefill 和辅助图','可生成图；整网曾 OOM 或设备等待超时。'],
    ['G2','跨层复用专家工作区','history','moe','层循环内分配','循环外建接收区并跨层复用','历史最大 arena 57.2 → 20.65 GiB，完整请求仍失败。单卡微测 1920 → 960 MiB、232.09 → 114.52 ms。'],
    ['G4','设备侧初始化','trial','graph indexer','主机读设备产物','设备初始化索引、打分和同步区','可生成图或子图；整网稳定性待确认。'],
    ['G5','主图与尾图配套','trial','graph slab','512 主图','搭配 128/176/192/256 尾图与内部 MoE 分块','192 尾图组合 TTFT 297.09 / 296.15 ms。',364],
    ['S-上传','去掉分段上传','保留','upload','分段上传','全图跳过无用上传','四卡 chunk 512，16 题 TTFT 391.10 → 323.45 ms，输出与逐轮接受数一致。',364],
    ['S-容量','每 DP Decode 容量特化','待满载复测','decode','12 请求槽 / DP','1 请求槽 / DP','四卡并发 1，TPOT 18.00 → 16.23 ms/token，16/16 更快。',364],
    ['S-尾图','尾图与内部 MoE 块','组合实测','graph slab','容量 / 内部块 256 / 256','容量 / 内部块 192 / 192','四卡同一 Decode 图：TTFT 300.14 → 297.09 ms，TPOT 16.131 → 16.163 ms/token。',364],
    ['S-视图','Rank 参数复用','局部实测','runtime','逐 rank 准备','按列准备、复用分片和 CPU 描述符','八卡 202 轮交替。编排 10.014 → 8.317 → 6.592 ms/轮；worker 44.270 → 42.565 → 40.747 ms/轮，五题输出与接受轨迹一致。'],
    ['S-装箱','CPU 控制张量装箱','局部实测','runtime','热循环重复导入','移出热循环','基于描述符缓存；八 rank、24 CPU 控制张量 479.5 → 230.3 µs。'],
    ['S-提交','Rank 分组提交','局部实测','runtime','逐 Rank 提交','八 Rank 分组','提交 1.834 → 1.516 ms/轮；worker 43.241 → 43.392 ms/轮。'],
    ['S-Engram','活跃行清零与 FP8 打包','历史 CPU 路径','engram','全部行清零','仅清活跃行，简化打包','真实权重 CPU 路径：Prefill 6.648 → 4.862 ms/块，Decode 容量 32 为 0.672 → 0.582 ms/步。',387],
    ['S-八卡','八卡 Decode 容量','组合实测','decode graph moe','每 DP 容量 4','容量 1，重编 Prefill，启用融合残差','五题 TPOT 14.6879 → 13.6527 ms/token，TTFT 6289 → 9602 ms。'],
    ['S-历史','历史最佳与 12 月 1 日复核','history','decode attention moe output','旧栈实验图 · 每 DP 1','新栈 #387 Decode 图 · 每 DP 4','旧最佳 296.46 ms / 12.4218 ms/token（单轮）；新栈 399.17 ms / 15.1735 ms/token。卡组与输出不同，跨版本逐题 4/16 一致。',364,387],
    ['X2','提前提交 MoE dispatch_push','removed','moe','共享专家 → Dispatch','Dispatch → 共享专家','四卡 TPOT 19.91 → 20.33 ms/token。'],
    ['X5','只读回活跃 Rank','removed','readback','读回全部 Rank','读回活跃 Rank','四卡 K5、chunk 128，TPOT 25.74 → 26.83 ms/token，配对区间跨零。'],
    ['X6','CPU Engram 广播量化 scale','removed','engram','原 scale 读取','按块广播 FP8 scale','四卡 K5、chunk 128；6 行局部 52.44 → 46.55 µs，TPOT 25.55 → 26.26 ms/token，配对区间跨零。'],
    ['X8','CPU Engram 冷热文件页','removed','engram','冷读','热读','仅保留历史诊断；#387 的 K5 Decode 已在设备查表。',387]
  ];
  const statuses = {removed:'舍弃',history:'历史',trial:'未入选 · 实验记录',tracked:'其他 PR 跟踪',upstream:'上游已有'};
  directions.forEach(([id,name,status,targets,before,after,result,...refs]) =>
    add(id,name,statuses[status] || status,targets,before,after,[],result,refs));
  add('X4','独立预算 + 连续四步 Decode','舍弃','input decode','全局预算','X3 加连续四步 Decode',
    [['TTFT','s',43.60,34.75],tpot(289.20,359.21),['输出逐 token 一致','请求','75/96']],
    '与 X3 同负载，比较对象为原版热机基线。');

  const loads = ['4-card GSM8K','8-card 8K','AgentX ×8','AgentX ×16','AgentX ×32','AgentX ×48'];
  const runRows = [
    [667.66,647.72,399.17,16.13,15.81,15.17,null,null,null,'32/32'],
    [7760.48,7455.02,3956.94,17.29,18.49,16.75,null,null,null,'5/5'],
    [7742.57,6997.16,4739.78,280.93,253.36,173.47,12.27,13.80,20.12,'95/96'],
    [21350.58,18989.27,12799.27,269.13,237.85,163.51,12.16,13.63,20.12,'84/96'],
    [46880.46,42360.76,28547.50,282.51,262.55,178.67,12.27,13.63,20.16,'74/96'],
    [71002.59,64793.82,43822.68,290.07,254.67,180.88,12.42,13.70,20.17,'73/96']
  ];
  function combinedReadings(id, index) {
    const row = runRows[index], offset = Number(id === '364');
    return [ttft(row[offset],row[offset+1]), tpot(row[3+offset],row[4+offset]),
      ...(row[6] === null ? [] : [['整轮输出','tok/s',row[6+offset],row[7+offset]]]),
      ['输出逐 token 一致','',offset && index > 1 ? '有差异，未列计数' : row[9]]];
  }
  const dynamic = [
    [ttft(753.78,751.11),tpot(19.46,19.57),['输出与接受','请求','16/16']],
    [ttft(8283.98,8356.03),tpot(59.43,56.93),['输出与接受','请求','9/9']]
  ];
  window.ServingExperiments369 = {experiments,source,loads,combinedReadings,dynamic};
})();
