import { useEffect, useMemo, useState } from "react";
import caseData from "./l3-decode-csa-case.json";

const navItems = [
  ["overview", "运行概览", "Measured run"],
  ["hotspots", "热点函数", "Core time ranking"],
  ["timeline", "核内时间线", "Trace intervals"],
  ["compiler", "编译信号", "Hints & evidence"],
  ["validation", "验证假设", "Next measurements"],
];

const formatMs = (us, digits = 2) => `${(us / 1000).toFixed(digits)} ms`;
const formatCount = (value) => new Intl.NumberFormat("zh-CN").format(value ?? 0);
const filename = (file) => file?.split(/[\\/]/).at(-1) ?? "unknown";

function Metric({ label, value, note, tone = "" }) {
  return <article className={`metric ${tone}`}><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</article>;
}

function PanelTitle({ eyebrow, title, extra }) {
  return <div className="panel-head"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>{extra}</div>;
}

function RankSwitch({ rank, onChange }) {
  return <div className="rank-switch" aria-label="选择 Rank">
    {[0, 1].map((id) => <button key={id} className={rank === id ? "active" : ""} aria-pressed={rank === id} onClick={() => onChange(id)}>rank {id}</button>)}
  </div>;
}

function KernelBars({ functions, selectedId, onSelect, limit = 8 }) {
  const list = functions.filter((item) => item.name !== "dummy").slice(0, limit);
  const max = Math.max(1, ...list.map((item) => item.kernelTimeSumUs));
  return <div className="kernel-bars">{list.map((item) => <button className={`kernel-bar-row ${selectedId === item.functionId ? "selected" : ""}`} key={item.functionId} onClick={() => onSelect(item.functionId)}>
    <span className="kernel-bar-label"><b>{`${item.name}_spmd`}</b><small>{item.coreType} · {item.eventCount} trace intervals</small></span>
    <span className="kernel-bar-track"><i style={{ width: `${Math.max(1, item.kernelTimeSumUs / max * 100)}%` }} /></span>
    <strong>{formatMs(item.kernelTimeSumUs)}</strong>
  </button>)}</div>;
}

function HotspotTable({ functions, selectedId, onSelect, filter }) {
  const visible = functions.filter((item) => item.name !== "dummy" && item.name.toLowerCase().includes(filter.toLowerCase()));
  return <div className="hotspot-table">
    <div className="table-head"><span>Callable</span><span>Core</span><span>Intervals</span><span>Active cores</span><span>Mean</span><span>P90</span><span>Max</span><span>累计 core time</span></div>
    {visible.map((item) => <button key={item.functionId} className={`hotspot-row ${selectedId === item.functionId ? "selected" : ""}`} onClick={() => onSelect(item.functionId)}>
      <span><b>{`${item.name}_spmd`}</b><small>FuncId {item.functionId} · task {item.taskIds.map((id) => id.slice(-5)).join(", ")}</small></span>
      <span className={`core ${item.coreType.toLowerCase()}`}>{item.coreType}</span>
      <span>{formatCount(item.eventCount)}</span><span>{item.activeCoreCount}</span>
      <span>{formatMs(item.meanKernelUs, 3)}</span><span>{formatMs(item.p90KernelUs, 3)}</span>
      <span>{formatMs(item.maxKernelUs, 3)}</span><span className="core-sum">{formatMs(item.kernelTimeSumUs)}</span>
    </button>)}
    {!visible.length && <p className="empty-state">没有匹配的 callable。</p>}
  </div>;
}

function TimingSamples({ ranks }) {
  return <div className="sample-table-wrap"><table className="sample-table">
    <thead><tr><th>Rank</th><th>run_id</th><th>chip.run wall</th><th>device wall</th><th>graph_build</th><th>sched</th></tr></thead>
    <tbody>{[0, 1].flatMap((rankId) => ranks[String(rankId)].hostSamples.map((sample) => <tr key={`${rankId}-${sample.runId}`}>
      <td><span className={`rank-pill rank-${rankId}`}>rank {rankId}</span></td><td>{sample.runId}</td>
      <td>{sample.wallMs.toFixed(2)} ms</td><td className="measure-value">{sample.deviceWallMs.toFixed(3)} ms</td>
      <td>{(sample.phasesMs.graph_build ?? 0).toFixed(3)} ms</td><td>{(sample.phasesMs.sched ?? 0).toFixed(3)} ms</td>
    </tr>))}</tbody>
  </table></div>;
}

function GraphEvidence({ rankData, selected }) {
  const ids = new Set(selected?.taskIds ?? []);
  const incoming = rankData.graph.edges.filter((edge) => ids.has(edge.succ));
  const outgoing = rankData.graph.edges.filter((edge) => ids.has(edge.pred));
  const relatedIds = new Set([...incoming.map((edge) => edge.pred), ...outgoing.map((edge) => edge.succ)]);
  const indexedIds = new Set(rankData.graph.nodes.map((node) => node.taskId));
  const unindexedIds = new Set([...incoming, ...outgoing].flatMap((edge) => [edge.pred, edge.succ]).filter((id) => !indexedIds.has(id)));
  const selectedTask = rankData.graph.nodes.find((node) => node.taskId === selected?.taskIds?.[0]);
  const taskNames = new Map(rankData.graph.nodes.map((node) => [node.taskId, node.kernelNames.filter((name) => !name.startsWith("kernel ")).join(" / ") || `task ${node.taskId.slice(-5)}`]));
  const edges = [...incoming.slice(0, 4).map((edge) => ({ ...edge, direction: "in" })), ...outgoing.slice(0, 4).map((edge) => ({ ...edge, direction: "out" }))];
  return <div className="graph-evidence">
    <div className="graph-counts"><span><b>{incoming.length}</b> incoming</span><span><b>{outgoing.length}</b> outgoing</span><span><b>{relatedIds.size}</b> adjacent tasks</span></div>
    {selectedTask && <div className="graph-task"><span>DEPENDENCY TASK</span><code>{selectedTask.taskId}</code><small>{selectedTask.kernelNames.join(" → ")} · scope {selectedTask.scope} · {selectedTask.args.length} tensor args</small></div>}
    <div className="edge-list">{edges.map((edge, index) => {
      const endpointId = edge.direction === "in" ? edge.pred : edge.succ;
      const endpointName = taskNames.get(endpointId) ?? `unindexed task ${endpointId.slice(-6)}`;
      const tensorLabel = edge.tensorId ? `tensor ${edge.tensorId.slice(0, 9)}…` : "tensor ID not present";
      return <div className="edge-row" key={`${edge.direction}-${edge.pred}-${edge.succ}-${index}`}>
        <span className={edge.direction === "in" ? "edge-in" : "edge-out"}>{edge.direction === "in" ? "← input" : "output →"}</span>
        <b title={endpointId}>{endpointName}</b>
        <small>{tensorLabel} · {edge.flags?.join(", ") || edge.source || "dependency"}</small>
      </div>;
    })}</div>
    <p className="note">Relations are read from deps.json. Up to 4 incoming and 4 outgoing edges are shown; {unindexedIds.size} adjacent endpoint IDs have no task record. No critical path is calculated.</p>
  </div>;
}

function Timeline({ rankData, selected, intervals }) {
  const rows = useMemo(() => intervals
    .filter((row) => row[0] === selected?.functionId && (row[3].startsWith("AIC_") || row[3].startsWith("AIV_")))
    .sort((a, b) => b[5] - a[5]).slice(0, 24), [intervals, selected]);
  const start = rankData.traceStartUs;
  const span = rankData.traceWindowUs;
  return <>
    <div className="timeline-axis"><span>{formatMs(start, 2)} local</span><span>{formatMs(start + span * 0.25, 2)}</span><span>{formatMs(start + span * 0.5, 2)}</span><span>{formatMs(start + span * 0.75, 2)}</span><span>{formatMs(start + span, 2)}</span></div>
    <div className="event-list">{rows.map((row, index) => {
      const left = Math.max(0, Math.min(99.5, (row[4] - start) / span * 100));
      const width = Math.max(0.4, Math.min(100 - left, row[5] / span * 100));
      return <div className="event-row" key={`${row[1]}-${row[2]}-${row[4]}-${index}`}>
        <span className="event-core">{row[3]}</span>
        <div className="event-track"><i className={row[3].startsWith("AIC_") ? "cube-event" : "vec-event"} style={{ left: `${left}%`, width: `${width}%` }} title={`${row[3]} · ${formatMs(row[5])}`} /></div>
        <b>{formatMs(row[5], 3)}</b>
      </div>;
    })}</div>
    <div className="timeline-foot"><span>显示当前 callable 中最长的 24 个 Worker 区间</span><span>共 {formatCount(intervals.filter((row) => row[0] === selected?.functionId).length)} 条区间</span></div>
  </>;
}

function HintDistribution({ hints, onSelect }) {
  const categories = Object.entries(hints.byCategory);
  const max = Math.max(1, ...categories.map(([, count]) => count));
  const sources = Object.entries(hints.bySource).slice(0, 8);
  return <>
    <div className="hint-categories">{categories.map(([category, count]) => <button className="hint-category" key={category} onClick={() => onSelect(category)}>
      <span><b>{category}</b><strong>{count}</strong></span><i><em style={{ width: `${count / max * 100}%` }} /></i>
    </button>)}</div>
    <div className="hint-sources">{sources.map(([source, count]) => <div className="source-row" key={source}><span title={source}>{filename(source)}</span><i><em style={{ width: `${count / Math.max(1, sources[0][1]) * 100}%` }} /></i><b>{count}</b></div>)}</div>
  </>;
}

const validationIdeas = [
  {
    id: "merge-tail", title: "先复测 CSA merge/publish 的长尾区间", tag: "运行 Trace · 优先",
    evidence: "csa_merge_pack_publish 的单区间最大值在 rank0 / rank1 为 1.074 / 1.144 ms；96 条区间累计 core time 57.38 / 60.57 ms。",
    check: "用相同输入重复采样，比较 p90、max 和 device window；保持核心语义与 rank 配置一致。累计 core time 不作为端到端节省量。",
  },
  {
    id: "buffer-pressure", title: "检查软件流水缓冲的共存压力", tag: "PH-MR-001 · 编译提示",
    evidence: "33 条 MemoryReuse 提示指出 Vec / Right / Left 中请求深度 2 或 4，但仅 1 组 buffer 可用，阶段会共享存储并序列化。",
    check: "从提示定位 pass 与源行，减少 co-live tile 或尝试较小 tile 后重新编译；先确认 pipeline depth 实际变化，再对照同一 trace。",
  },
  {
    id: "tile-width", title: "核查低于建议粒度的 innermost tile", tag: "PH001 · 编译提示",
    evidence: "197 条 TileInnermostDimGranularity 提示覆盖 32–256 B 的末维 load/store；编译器给出的 a2a3 建议阈值是 512 B。",
    check: "逐个核对 dtype、末维形状和 load/store 语义；在保持数值结果正确后测量同一 Rank 的窗口和目标 kernel。",
  },
];

export function App() {
  const [active, setActive] = useState("overview");
  const [rank, setRank] = useState(0);
  const [selectedFunction, setSelectedFunction] = useState(49);
  const [filter, setFilter] = useState("");
  const [selectedHintCategory, setSelectedHintCategory] = useState("MemoryReuse");
  const [candidate, setCandidate] = useState("merge-tail");
  const [intervalsByRank, setIntervalsByRank] = useState(null);
  const [intervalsError, setIntervalsError] = useState("");
  const [hintEntries, setHintEntries] = useState(null);
  const [hintsError, setHintsError] = useState("");
  useEffect(() => {
    if (active !== "timeline" || intervalsByRank) return undefined;
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}l3-decode-csa-intervals.json`)
      .then((response) => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.json(); })
      .then((data) => { if (!cancelled) setIntervalsByRank(data); })
      .catch((error) => { if (!cancelled) setIntervalsError(String(error)); });
    return () => { cancelled = true; };
  }, [active, intervalsByRank]);
  useEffect(() => {
    if (active !== "compiler" || hintEntries) return undefined;
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}l3-decode-csa-hints.json`)
      .then((response) => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.json(); })
      .then((data) => { if (!cancelled) setHintEntries(data); })
      .catch((error) => { if (!cancelled) setHintsError(String(error)); });
    return () => { cancelled = true; };
  }, [active, hintEntries]);
  const rankData = caseData.ranks[String(rank)];
  const functions = rankData.functions.filter((item) => item.name !== "dummy");
  const selected = functions.find((item) => item.functionId === selectedFunction) ?? functions[0];
  const sortedFunctions = [...functions].sort((a, b) => b.kernelTimeSumUs - a.kernelTimeSumUs);
  const currentSample = rankData.hostSamples.find((sample) => sample.runId === 2) ?? rankData.hostSamples.at(-1);
  const selectedHints = (hintEntries ?? []).filter((hint) => hint.category === selectedHintCategory).slice(0, 6);
  const currentCandidate = validationIdeas.find((item) => item.id === candidate) ?? validationIdeas[0];
  const exportCase = () => {
    const blob = new Blob([JSON.stringify(caseData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${caseData.caseId}-analysis.json`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const chooseFunction = (functionId) => { setSelectedFunction(functionId); setActive("timeline"); };

  return <div className="shell">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">P</span><span>PyPTO <b>Performance Control</b></span></div>
      <div className="run-crumb"><span>DeepSeek V4</span><i>/</i><strong>{caseData.caseId}</strong></div>
      <div className="top-status"><span className="live-dot evidence-dot" />本地采集证据 <button className="quiet" onClick={exportCase}>导出分析 JSON</button></div>
    </header>
    <aside className="sidebar">
      <div className="run-card"><span className="eyebrow">CAPTURED CASE</span><strong>{caseData.program}</strong><small>{caseData.platform} · {caseData.rankCount} ranks</small><div><span>offline trace</span><b>indexed</b></div></div>
      <nav><span className="nav-label">ANALYSIS</span>{navItems.map(([id, title, sub], index) => <button key={id} className={`nav-item ${active === id ? "active" : ""}`} onClick={() => setActive(id)}><span className="nav-index">0{index + 1}</span><span><b>{title}</b><small>{sub}</small></span></button>)}</nav>
      <div className="side-foot"><span>FIXED CAPTURE</span><b>DeepSeek V4 · 2026-09-03</b></div>
    </aside>
    <main className="main">
      <section className="page-head">
        <div><span className="eyebrow cyan">L3 DECODE · CSA</span><h1>{navItems.find(([id]) => id === active)?.[1]}</h1><p>用设备 Worker Trace、Rank 本地计时、依赖图与编译诊断定位观测信号。并行 core time 与设备窗口分别统计，不把累计时长误认为端到端延迟。</p></div>
        <RankSwitch rank={rank} onChange={setRank} />
      </section>

      {active === "overview" && <>
        <section className="metrics">
          <Metric label={`rank ${rank} worker trace span`} value={formatMs(rankData.traceWindowUs)} note={`${formatCount(rankData.workerIntervalCount)} 个 AIC/AIV 区间`} tone={rank === 0 ? "warn" : ""} />
          <Metric label="当 Rank 的设备窗口 · run 2" value={`${currentSample.deviceWallMs.toFixed(3)} ms`} note={`sched ${currentSample.phasesMs.sched.toFixed(3)} ms`} />
          <Metric label="运行时依赖图" value={`${rankData.graph.taskCount} / ${rankData.graph.edgeCount}`} note="Tasks / edges" />
          <Metric label="编译提示" value={formatCount(caseData.hints.count)} note="197 粒度 · 33 缓冲复用" tone="warn" />
        </section>
        <section className="layout two-one">
          <article className="panel hotspot-panel overview-hotspots">
          <PanelTitle eyebrow={`MEASURED CORE TIME · RANK ${rank}`} title="累计 core time 排名前列" extra={<button className="text-button" onClick={() => setActive("hotspots")}>查看 64 个函数 →</button>} />
            <KernelBars functions={sortedFunctions} selectedId={selectedFunction} onSelect={chooseFunction} />
            <p className="note">每条 bar 是所有 Worker 区间 kernel duration 的求和；并行任务会重叠，因此这些值不可直接相加，也不是端到端时长。</p>
          </article>
          <article className="panel evidence-panel">
            <span className="eyebrow">TRACE CONTEXT</span><h2>两个 Rank 的 Worker 窗口对照</h2>
            <div className="rank-compare">
              {[0, 1].map((id) => { const item = caseData.ranks[String(id)]; const scale = Math.max(caseData.ranks["0"].traceWindowUs, caseData.ranks["1"].traceWindowUs); return <div className="rank-compare-row" key={id}><span>rank {id}</span><i><b className={`rank-fill rank-fill-${id}`} style={{ width: `${item.traceWindowUs / scale * 100}%` }} /></i><strong>{formatMs(item.traceWindowUs)}</strong></div>; })}
            </div>
            <dl><dt>Host sample</dt><dd>run_id 2 · device wall</dd><dt>Worker files</dt><dd>{caseData.ranks["0"].traceFile}<br />{caseData.ranks["1"].traceFile}</dd><dt>Pass snapshots</dt><dd>00–51 · {caseData.provenance.passDumpFiles.length} files</dd><dt>Compile hints</dt><dd>PH001 + PH-MR-001</dd></dl>
            <p className="note">Trace 时间各自从 Rank 本地原点开始；没有跨 Rank 时钟校准，图中只比较窗口长度。Trace 与 host run_id 之间没有显式关联键。</p>
          </article>
        </section>
        <section className="panel sample-panel">
          <PanelTitle eyebrow="HOST TIMING · TWO SAMPLES PER RANK" title="run 1 与 run 2 的计时层次" />
          <TimingSamples ranks={caseData.ranks} />
          <p className="note">chip.run wall、device wall、graph_build 与 sched 是不同范围的计时项；graph_build 与 sched 区间重叠，不应相加。rank0 run 1 的 device window 明显高于 run 2，单组数据尚不能判断其原因。Worker trace 的窗口长度接近 run 2 sched，但采集里没有显式关联键，所以页面分开展示。</p>
        </section>
      </>}

      {active === "hotspots" && <section className="layout kernel-layout">
        <article className="panel hotspot-panel"><PanelTitle eyebrow={`HOTSPOT INVENTORY · RANK ${rank}`} title="按累计 kernel core time 排序" extra={<input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="过滤函数名" aria-label="过滤函数名" />} />
          <HotspotTable functions={sortedFunctions} selectedId={selectedFunction} onSelect={setSelectedFunction} filter={filter} />
        </article>
        <aside className="panel kernel-inspector"><span className="eyebrow">SELECTED FUNCTION</span><h2>{selected?.name}_spmd</h2>
          <div className="big-number">{formatMs(selected?.kernelTimeSumUs ?? 0)}<small>累积 kernel core time · rank {rank}</small></div>
          <dl><dt>FuncId</dt><dd>{selected?.functionId}</dd><dt>Core type</dt><dd>{selected?.coreType}</dd><dt>Trace intervals</dt><dd>{selected?.eventCount}</dd><dt>Active cores</dt><dd>{selected?.activeCoreCount}</dd><dt>Mean / p90 / max</dt><dd>{formatMs(selected?.meanKernelUs ?? 0, 3)} / {formatMs(selected?.p90KernelUs ?? 0, 3)} / {formatMs(selected?.maxKernelUs ?? 0, 3)}</dd></dl>
          <GraphEvidence rankData={rankData} selected={selected} />
          <button className="primary" onClick={() => setActive("timeline")}>在 Worker Trace 中定位 →</button>
        </aside>
      </section>}

      {active === "timeline" && <section className="layout critical-layout">
        <article className="panel trace-panel"><PanelTitle eyebrow={`WORKER INTERVALS · RANK ${rank}`} title={`${selected?.name}_spmd 的实测事件区间`} extra={<button className="text-button" onClick={() => setActive("hotspots")}>更换函数 →</button>} />
          <div className="timeline-legend"><span><i className="legend-aiv" />AIV</span><span><i className="legend-aic" />AIC</span><em>横轴为本 Rank 的 trace 时间，单位 ms</em></div>
          {intervalsByRank ? <Timeline rankData={rankData} selected={selected} intervals={intervalsByRank[String(rank)] ?? []} /> : <div className="empty-state" role="status">{intervalsError ? `Trace 区间加载失败：${intervalsError}` : "正在载入完整 Trace 区间…"}</div>}
          <div className="trace-callout"><b>选择：{selected?.name}_spmd</b><span>显示最长 24 条真实 Worker 区间；悬停可读 core 与 event duration。区间横向位置保持 Trace 原始时间比例。</span></div>
        </article>
        <aside className="panel inspector"><span className="eyebrow">DURATION DISTRIBUTION</span><h2>每区间 kernel duration</h2>
          <div className="duration-stat"><strong>{formatMs(selected?.maxKernelUs ?? 0, 3)}</strong><span>max</span></div><div className="duration-stat"><strong>{formatMs(selected?.p90KernelUs ?? 0, 3)}</strong><span>p90</span></div><div className="duration-stat"><strong>{formatMs(selected?.medianKernelUs ?? 0, 3)}</strong><span>median</span></div>
          <dl><dt>Event count</dt><dd>{selected?.eventCount}</dd><dt>Core type</dt><dd>{selected?.coreType}</dd><dt>Trace source</dt><dd>{rankData.traceFile}</dd><dt>Trace SHA256</dt><dd title={rankData.traceSha256}>{rankData.traceSha256.slice(0, 16)}…</dd></dl>
          <p className="note">event duration 包含本地 setup；kernel duration 从 trace 参数读取。统计使用所有此函数区间，图中只抽出最长 24 条供定位。</p>
        </aside>
      </section>}

      {active === "compiler" && <section className="layout compiler-layout">
        <article className="panel pass-panel"><PanelTitle eyebrow="COMPILER DIAGNOSTICS · FIXED REPORT" title={`${caseData.hints.count} 条可定位的性能提示`} />
          <HintDistribution hints={caseData.hints} onSelect={setSelectedHintCategory} />
          <div className="hint-detail"><div className="hint-category-switch">{Object.keys(caseData.hints.byCategory).map((category) => <button className={selectedHintCategory === category ? "active" : ""} key={category} onClick={() => setSelectedHintCategory(category)}>{category}</button>)}</div>
            {hintsError ? <p className="empty-state" role="alert">提示记录加载失败：{hintsError}</p> : !hintEntries ? <p className="empty-state" role="status">正在载入提示详情…</p> : selectedHints.map((hint) => <button className="hint-evidence" key={hint.id} onClick={() => { setCandidate(hint.category === "MemoryReuse" ? "buffer-pressure" : "tile-width"); setActive("validation"); }}><span>{hint.code}</span><b>{hint.message}</b><small>{filename(hint.source)}:{hint.line}{hint.column ? `:${hint.column}` : ""}</small></button>)}
          </div>
        </article>
        <aside className="panel artifact-panel"><span className="eyebrow">EVIDENCE INDEX</span><h2>采集文件与范围</h2><dl><dt>Run</dt><dd>{caseData.caseId}</dd><dt>Platform</dt><dd>{caseData.platform} · rank0 / rank1 · d0</dd><dt>Runtime</dt><dd>2 × merged worker trace</dd><dt>Dependencies</dt><dd>{rankData.graph.taskCount} tasks · {rankData.graph.edgeCount} edges</dd><dt>Task records</dt><dd>{rankData.chipMetadata.aicoreTaskRecords.toLocaleString()} AICore / {rankData.chipMetadata.aicpuTaskRecords.toLocaleString()} AICPU</dd><dt>Pass dumps</dt><dd>52 snapshots · 00–51</dd><dt>Hints</dt><dd>report/perf_hints.log · {caseData.hints.count}</dd></dl><p className="note">性能提示引用采集环境中的 Linux 源路径；本工作台保留原始文件名、行号与消息，不把源码未随附的内容补写成事实。</p></aside>
      </section>}

      {active === "validation" && <section className="layout queue-layout">
        <article className="panel candidate-list"><PanelTitle eyebrow="EVIDENCE-BASED NEXT CHECKS" title="选择下一条要验证的假设" extra={<span className="badge">候选 · 未验证</span>} />
          {validationIdeas.map((item, index) => <button key={item.id} className={`candidate ${candidate === item.id ? "selected" : ""}`} onClick={() => setCandidate(item.id)}><span className="candidate-id">0{index + 1}</span><div><small>{item.tag}</small><b>{item.title}</b><p>{item.evidence}</p></div></button>)}
        </article>
        <aside className="panel candidate-detail"><span className="eyebrow cyan">VALIDATION PLAN</span><h2>{currentCandidate.title}</h2><p className="detail-evidence">{currentCandidate.evidence}</p><div className="spec"><span>基线</span><b>{caseData.caseId} · run 2</b><span>保持不变</span><b>输入、dtype、Rank 配置</b><span>先检查</span><b>正确性与编译结果</b><span>测量</span><b>同口径重复 device window + Trace</b><span>判断</span><b>检查 p90 / max 及重复性</b></div><div className="validation-step"><b>执行建议</b><p>{currentCandidate.check}</p></div><p className="footnote">当前候选来自实测 Trace 或编译提示。页面没有执行新编译、上板或复测，也不预报 speedup。</p></aside>
      </section>}
    </main>
  </div>;
}
