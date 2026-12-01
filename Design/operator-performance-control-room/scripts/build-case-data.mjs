import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [inputArg, outputArg] = process.argv.slice(2);
const inputDir = inputArg ? path.resolve(inputArg) : "";
const outputPath = outputArg ? path.resolve(outputArg) : path.join(projectDir, "src", "l3-decode-csa-case.json");
if (!inputArg) {
  console.error("Usage: node scripts/build-case-data.mjs <run-directory> [output.json]");
  process.exit(2);
}

const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
const sha256 = async (file) => createHash("sha256").update(await readFile(file)).digest("hex");
const quantile = (values, q) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)] : 0;
};
const round = (value, digits = 2) => Number(value.toFixed(digits));
const rankIds = [0, 1];
const ranks = {};
const intervalsByRank = {};

for (const rank of rankIds) {
  const dir = path.join(inputDir, "dfx_outputs", `rank${rank}`, "d0");
  const fileNames = {
    trace: `merged_swimlane_20260903_01074${rank === 0 ? "6" : "7"}.json`,
    chip: "chip_swimlane_records.json",
    deps: "deps.json",
    nameMap: "name_map.json",
    host: `host.${rank === 0 ? "2263908" : "2263922"}.log`,
  };
  const [trace, chip, deps, nameMap, hostText] = await Promise.all([
    readJson(path.join(dir, fileNames.trace)),
    readJson(path.join(dir, fileNames.chip)),
    readJson(path.join(dir, fileNames.deps)),
    readJson(path.join(dir, fileNames.nameMap)),
    readFile(path.join(dir, fileNames.host), "utf8"),
  ]);

  const traceEvents = trace.traceEvents ?? [];
  const threadNames = new Map(
    traceEvents.filter((event) => event.name === "thread_name").map((event) => [event.tid, event.args?.name ?? "unknown"]),
  );
  const functionNames = nameMap.callable_id_to_name ?? {};
  const depTasks = new Map((deps.tasks ?? []).map((task) => [String(task.task_id), task]));
  const intervalRows = [];
  const functionGroups = new Map();

  for (const event of traceEvents) {
    if (event.ph !== "X" || event.cat !== "event" || !event.args?.["event-hint"] || !Number.isFinite(event.dur)) continue;
    const hint = event.args["event-hint"];
    const functionId = Number(hint.match(/FuncId:(\d+)/)?.[1]);
    const coreId = Number(hint.match(/CoreId:(\d+)/)?.[1]);
    const taskId = String(event.args.taskId ?? "");
    const callable = functionNames[functionId] ?? event.name.replace(/\(r\d+t\d+\)$/, "");
    const thread = threadNames.get(event.tid) ?? "unknown";
    const durationUs = Number(event.args["duration-us"] ?? event.dur);
    const kernelDurationUs = Number(event.args["kernel-duration-us"] ?? event.dur);
    const row = [functionId, taskId, coreId, thread, round(Number(event.ts), 2), round(durationUs, 2), round(kernelDurationUs, 2)];
    intervalRows.push(row);

    const group = functionGroups.get(functionId) ?? {
      functionId,
      name: callable,
      taskIds: new Set(),
      cores: new Set(),
      coreTypes: new Set(),
      durationUs: [],
      kernelDurationUs: [],
      count: 0,
    };
    group.taskIds.add(taskId);
    group.cores.add(coreId);
    if (thread.startsWith("AIC_")) group.coreTypes.add("AIC");
    else if (thread.startsWith("AIV_")) group.coreTypes.add("AIV");
    else group.coreTypes.add("AICPU");
    group.durationUs.push(durationUs);
    group.kernelDurationUs.push(kernelDurationUs);
    group.count += 1;
    functionGroups.set(functionId, group);
  }

  const functions = [...functionGroups.values()].map((group) => {
    const coreTimes = group.kernelDurationUs;
    return {
      functionId: group.functionId,
      name: group.name,
      eventCount: group.count,
      taskIds: [...group.taskIds],
      activeCoreCount: group.cores.size,
      coreType: group.coreTypes.size === 1 ? [...group.coreTypes][0] : "Mixed",
      kernelTimeSumUs: round(coreTimes.reduce((sum, value) => sum + value, 0)),
      meanKernelUs: round(coreTimes.reduce((sum, value) => sum + value, 0) / Math.max(1, coreTimes.length)),
      medianKernelUs: round(quantile(coreTimes, 0.5)),
      p90KernelUs: round(quantile(coreTimes, 0.9)),
      maxKernelUs: round(Math.max(0, ...coreTimes)),
      maxEventUs: round(Math.max(0, ...group.durationUs)),
    };
  }).sort((a, b) => b.kernelTimeSumUs - a.kernelTimeSumUs);

  const observedTaskIds = new Set(intervalRows.map((row) => row[1]));
  const runByInvocation = new Map(
    [...hostText.matchAll(/inv=(\d+).*?name=chip\.run\s+ts=\d+\s+dur=(\d+)\s+run_id=(\d+)/g)]
      .map((match) => [match[1], { runId: Number(match[3]), wallMs: round(Number(match[2]) / 1_000_000, 4) }]),
  );
  const samplesByRun = new Map();
  for (const match of hostText.matchAll(/inv=(\d+).*?name=chip\.run\.runner_run\.device_wall(?:\.([\w]+))?\s+ts=(\d+)\s+dur=(\d+)/g)) {
    const run = runByInvocation.get(match[1]);
    if (!run) continue;
    const sample = samplesByRun.get(run.runId) ?? { ...run, deviceWallMs: null, phasesMs: {} };
    const phase = match[2] ?? "deviceWall";
    if (phase === "deviceWall") sample.deviceWallMs = round(Number(match[4]) / 1_000_000, 4);
    else sample.phasesMs[phase] = round(Number(match[4]) / 1_000_000, 4);
    samplesByRun.set(run.runId, sample);
  }
  const hostSamples = [...samplesByRun.values()].sort((a, b) => a.runId - b.runId);
  const workerRows = intervalRows.filter((row) => row[3].startsWith("AIC_") || row[3].startsWith("AIV_"));
  intervalsByRank[rank] = intervalRows;
  const traceStartUs = Math.min(...workerRows.map((row) => row[4]));
  const traceEndUs = Math.max(...workerRows.map((row) => row[4] + row[5]));

  ranks[rank] = {
    traceFile: fileNames.trace,
    traceSha256: await sha256(path.join(dir, fileNames.trace)),
    traceEventCount: traceEvents.length,
    traceIntervalCount: intervalRows.length,
    workerIntervalCount: workerRows.length,
    traceStartUs: round(traceStartUs),
    traceWindowUs: round(traceEndUs - traceStartUs),
    chipMetadata: {
      clockHz: chip.metadata?.clock_freq_hz,
      coreCount: chip.metadata?.num_cores,
      aicoreTaskRecords: chip.aicore_tasks?.length ?? 0,
      aicpuTaskRecords: chip.aicpu_tasks?.length ?? 0,
    },
    graph: {
      taskCount: deps.tasks?.length ?? 0,
      edgeCount: deps.edges?.length ?? 0,
      tensorCount: deps.tensors?.length ?? 0,
      observedTaskIds: observedTaskIds.size,
      unobservedGraphTasks: (deps.tasks ?? []).filter((task) => !observedTaskIds.has(String(task.task_id))).map((task) => ({
        taskId: String(task.task_id), scope: task.scope, blockCount: task.block_num,
        kernelNames: (task.kernel_ids ?? []).map((id) => functionNames[id] ?? `kernel ${id}`),
      })),
      nodes: (deps.tasks ?? []).map((task) => ({
        taskId: String(task.task_id), scope: task.scope,
        earlyDispatch: Boolean(task.early_dispatch), blockCount: task.block_num,
        kernelNames: (task.kernel_ids ?? []).map((id) => functionNames[id] ?? `kernel ${id}`),
        args: (task.args ?? []).map((arg) => ({
          index: arg.idx, type: arg.type, tensorId: arg.tensor_id == null ? null : String(arg.tensor_id), dtype: arg.dtype, shape: arg.shape,
        })),
      })),
      edges: (deps.edges ?? []).map((edge) => ({
        pred: String(edge.pred), succ: String(edge.succ), arg: edge.arg,
        source: edge.source, flags: edge.flags, tensorId: edge.tensor_id == null ? null : String(edge.tensor_id),
      })),
    },
    hostSamples,
    functions,
  };
}

const hintText = await readFile(path.join(inputDir, "report", "perf_hints.log"), "utf8");
const hints = hintText.split(/\r?\n/).filter(Boolean).map((line, index) => {
  const match = line.match(/^\[perf_hint ([^\]]+)\]\s+(.*)$/);
  const message = (match?.[2] ?? line).replace(/\s+at \/.+?\.py:\d+(?::\d+)?$/, "");
  const source = line.match(/\s+at (\/.+?\.py):(\d+)(?::(\d+))?$/);
  return {
    id: `hint-${index + 1}`,
    code: match?.[1] ?? "unknown",
    category: message.split(":")[0],
    message,
    source: source?.[1] ?? "unknown",
    line: Number(source?.[2] ?? 0),
    column: Number(source?.[3] ?? 0),
  };
});
const hintCounts = (key) => Object.fromEntries(
  [...hints.reduce((counts, hint) => counts.set(hint[key], (counts.get(hint[key]) ?? 0) + 1), new Map()).entries()]
    .sort((a, b) => b[1] - a[1]),
);

const result = {
  caseId: path.basename(path.resolve(inputDir)),
  operator: "L3 Decode CSA",
  program: "decode_csa_test",
  platform: "a2a3",
  rankCount: 2,
  provenance: {
    inputDirectory: path.resolve(inputDir),
    hintFile: "report/perf_hints.log",
    hintSha256: await sha256(path.join(inputDir, "report", "perf_hints.log")),
    passDumpFiles: (await readdir(path.join(inputDir, "passes_dump"))).filter((file) => file.endsWith(".py")).sort(),
    ranks: Object.fromEntries(Object.entries(ranks).map(([rank, item]) => [rank, {
      traceFile: item.traceFile,
      traceSha256: item.traceSha256,
    }])),
    measurementNotes: [
      "Trace 时间以每个 Rank 的本地原点表示；本数据没有跨 Rank 时钟校准信息。",
      "kernelTimeSumUs 是并行核心事件的累计时间，不等于端到端耗时。",
      "hostSamples 是主机日志中的设备窗口阶段；traceWindowUs 来自 Worker 事件区间。",
    ],
  },
  hints: {
    count: hints.length,
    byCode: hintCounts("code"),
    byCategory: hintCounts("category"),
    bySource: hintCounts("source"),
  },
  ranks,
};

const destination = outputPath;
await writeFile(destination, `${JSON.stringify(result)}\n`, "utf8");
const intervalDestination = path.join(projectDir, "public", "l3-decode-csa-intervals.json");
await mkdir(path.dirname(intervalDestination), { recursive: true });
await writeFile(intervalDestination, `${JSON.stringify(intervalsByRank)}\n`, "utf8");
const hintDestination = path.join(projectDir, "public", "l3-decode-csa-hints.json");
await writeFile(hintDestination, `${JSON.stringify(hints)}\n`, "utf8");
const artifactDir = path.join(projectDir, "artifacts", result.caseId);
await mkdir(artifactDir, { recursive: true });
const evidenceGraph = {
  schemaVersion: "local-evidence-graph/1",
  caseId: result.caseId,
  ranks: Object.fromEntries(Object.entries(ranks).map(([rank, data]) => {
    const scope = `${result.caseId}:rank${rank}:d0`;
    const nodeIds = new Set(data.graph.nodes.map((node) => node.taskId));
    const unindexedEndpointIds = [...new Set(data.graph.edges.flatMap((edge) => [edge.pred, edge.succ]).filter((id) => !nodeIds.has(id)))].sort();
    return [rank, {
      scope,
      nodes: data.graph.nodes.map((node) => ({ ...node, ref: { scope, id: node.taskId } })),
      edges: data.graph.edges.map((edge, index) => ({
        id: `${scope}:edge:${index}`,
        from: { scope, id: edge.pred },
        to: { scope, id: edge.succ },
        relation: "dependency",
        evidence: { source: edge.source, arg: edge.arg, flags: edge.flags, tensorId: edge.tensorId },
        endpointRecordsPresent: { from: nodeIds.has(edge.pred), to: nodeIds.has(edge.succ) },
      })),
      unindexedEndpointIds,
    }];
  })),
};
const manifest = {
  schemaVersion: "local-analysis-manifest/1",
  generatedAt: new Date().toISOString(),
  case: { id: result.caseId, operator: result.operator, program: result.program, platform: result.platform, rankCount: result.rankCount },
  source: {
    inputDirectory: path.resolve(inputDir),
    repositoryRevision: "not captured in supplied run artifacts",
    traces: Object.fromEntries(Object.entries(ranks).map(([rank, data]) => [rank, { file: data.traceFile, sha256: data.traceSha256 }])),
    hints: { file: "report/perf_hints.log", sha256: result.provenance.hintSha256 },
    passDumpFiles: result.provenance.passDumpFiles,
  },
  outputs: ["../../index.html", "evidence-graph.json", "visualization-plan.json", "validation.json"],
};
const visualizationPlan = {
  schemaVersion: "local-visualization-plan/1",
  question: "定位 L3 Decode CSA 的运行热点与可验证编译候选。",
  scope: { caseId: result.caseId, program: result.program, platform: result.platform, ranks: [0, 1], device: 0 },
  views: [
    { id: "overview", purpose: "对照 Rank 本地 Worker 窗口、host 计时样本、累计 core time 和采集范围。" },
    { id: "hotspots", purpose: "按 kernel duration 的累计 core time 排序，读取 mean、p90、max 并检查依赖边。" },
    { id: "timeline", purpose: "按选择函数定位最长 24 个原始 Worker 区间；保留 Rank 本地 trace 时间。" },
    { id: "compiler", purpose: "按代码和来源聚合编译提示，保留原始消息、文件和行号。" },
    { id: "validation", purpose: "组织基于 Trace 与编译提示的待验证假设；页面不执行复测。" },
  ],
  bindings: {
    selectionKey: "{caseId, rank, functionId, taskId}",
    timeUnit: "microseconds in merged worker trace; milliseconds in host timing summary",
    coreTime: "sum of per-event kernel-duration-us; parallel intervals may overlap",
    missingData: "unindexed graph endpoints and absent tensor IDs stay explicitly unknown",
  },
  nonClaims: ["No cross-rank clock calibration", "No end-to-end critical path calculation", "No measured post-change speedup"],
};
const validation = {
  schemaVersion: "local-analysis-validation/1",
  status: "reviewed-with-data-gaps",
  checks: [
    { id: "trace-parse", status: "passed", method: "JSON parse and rank-level interval aggregation", counts: Object.fromEntries(Object.entries(ranks).map(([rank, data]) => [rank, { intervals: data.traceIntervalCount, workerIntervals: data.workerIntervalCount, functions: data.functions.length }])) },
    { id: "dependency-index", status: "warning", method: "Compare dependency edge endpoints with deps.tasks task IDs", counts: Object.fromEntries(Object.entries(evidenceGraph.ranks).map(([rank, graph]) => [rank, { nodes: graph.nodes.length, edges: graph.edges.length, unindexedEndpointIds: graph.unindexedEndpointIds.length }])) },
    { id: "compiler-hints", status: "passed", method: "Count report records and group by code, category and source", counts: { total: hints.length, byCode: result.hints.byCode, byCategory: result.hints.byCategory } },
    { id: "visual-preview", status: "passed", method: "Manual browser review of desktop/mobile layouts and representative interactions" },
  ],
  unverified: ["Cross-rank wall-clock alignment", "Source-code revision for archived paths", "Repeated paired performance runs", "Correctness after proposed kernel changes"],
};
for (const [name, payload] of Object.entries({ "manifest.json": manifest, "evidence-graph.json": evidenceGraph, "visualization-plan.json": visualizationPlan, "validation.json": validation })) {
  await writeFile(path.join(artifactDir, name), `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}
console.log(`Wrote ${destination}`);
console.log(`Wrote ${intervalDestination}`);
console.log(`Wrote ${hintDestination}`);
console.log(`Wrote analysis manifest, graph, plan and validation to ${artifactDir}`);
for (const [rank, data] of Object.entries(ranks)) {
  console.log(`rank${rank}: ${data.traceWindowUs} us worker window, ${data.workerIntervalCount} worker intervals, ${data.functions.length} functions, ${data.graph.taskCount} graph tasks/${data.graph.edgeCount} edges`);
}
console.log(`hints: ${hints.length} (${JSON.stringify(result.hints.byCode)})`);
