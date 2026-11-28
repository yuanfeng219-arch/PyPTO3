const $ = (selector) => document.querySelector(selector);
const storageKey = 'pto-lens-workspace-v1';
const defaults = () => jobs.map(job => ({...job, demo:true, evidence:job.evidence || [], tasks:[], conclusion:''}));
let workspace;
try { workspace = JSON.parse(localStorage.getItem(storageKey)) || defaults(); }
catch { workspace = defaults(); }
let active = workspace[0]?.id;
let panel = 'analysis';
let view;
let selectedRun;
let against;
let selectedRow;
const lastSelection = new Map();
let importMode;
let noticeTimer;
const job = () => workspace.find(item => item.id === active);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const button = (action, label, arg = '', style = '') => '<button class="' + style + '" data-action="' + action + '" data-arg="' + escape(arg) + '">' + escape(label) + '</button>';
const num = value => value !== 0 && Math.abs(value) < 0.001 ? Number(value.toPrecision(4)).toExponential() :
  Number(value).toLocaleString('en-US', {maximumFractionDigits:3});
const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '') + num(Math.abs(value));
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const scalar = value => typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value));
const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);

function notify(message) {
  $('#notice').textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $('#notice').textContent = ''; }, 4600);
}
function save(message) {
  try { localStorage.setItem(storageKey, JSON.stringify(workspace)); }
  catch { notify('当前浏览器无法保存到本地。可导出分析包备份。'); return; }
  if (message) notify(message);
}
function viewsOf(item) {
  const views = new Map();
  if (item.runs.filter(r => r.metrics.length).length > 1) views.set('compare', 'A/B 对比');
  for (const current of item.runs) for (const artifact of current.artifacts) views.set(artifact.id, artifact.title);
  if (item.runs.some(r => r.metrics.length)) views.set('metrics', '运行指标');
  return views;
}
function candidates(item, key) {
  return item.runs.filter(r => ['compare','metrics'].includes(key) ? r.metrics.length : r.artifacts.some(a => a.id === key));
}
function selectView(key, runId, baselineId, rowId) {
  const item = job();
  view = key;
  const options = candidates(item, key);
  selectedRun = options.find(r => r.id === runId)?.id || (key === 'compare' ? options.at(-1)?.id : options[0]?.id);
  against = options.find(r => r.id === baselineId && r.id !== selectedRun)?.id || options.find(r => r.id !== selectedRun)?.id;
  selectedRow = rowId;
  inspectedQuery = undefined;
}
function openJob(jobId) {
  if (view) lastSelection.set(active,[view,selectedRun,against,selectedRow]);
  active = jobId;
  panel = 'analysis';
  selectView(...(lastSelection.get(jobId) || [viewsOf(job()).keys().next().value]));
  render();
}
function option(value, label, chosen) {
  return '<option value="' + escape(value) + '"' + (value === chosen ? ' selected' : '') + '>' + escape(label) + '</option>';
}
function renderJobs() {
  const term = $('#search').value.toLowerCase().trim();
  const results = workspace.filter(item => [item.id,item.title,types[item.type],item.env].join(' ').toLowerCase().includes(term));
  $('#job-count').textContent = workspace.length;
  $('#jobs').innerHTML = results.map(item => '<button class="job ' + (item.id === active ? 'active' : '') + '" data-action="job" data-arg="' + escape(item.id) + '"' +
    (item.id === active ? ' aria-current="true"' : '') + '><span class="job-meta"><span class="job-dot ' + item.type + '"></span>' + escape(types[item.type]) + '<code>' + escape(item.id) + '</code></span><strong>' + escape(item.title) + '</strong></button>').join('') ||
    '<p class="sidebar-empty">没有匹配作业</p>';
}
function render() {
  renderJobs();
  const item = job();
  if (!item) return;
  const panels = [
    ['analysis','分析视图',''], ['runs','Run',item.runs.length], ['evidence','证据',item.evidence.length], ['tasks','验证任务',item.tasks.length]
  ];
  const body = panel === 'analysis' ? analysis(item) : panel === 'runs' ? runPanel(item) : panel === 'evidence' ? evidencePanel(item) : tasksPanel(item);
  $('#workspace').innerHTML = '<section class="job-header"><div class="context"><code>' + escape(item.id) + '</code><span>' + escape(types[item.type]) + '</span>' +
    (item.demo ? '<span class="sample">示例数据</span>' : '') + '</div><div class="heading"><h1>' + escape(item.title) + '</h1><div class="actions">' +
    button('conclusion','编辑结论') + button('export','导出分析包') + '</div></div><p class="question">' + escape(item.question || '暂无分析目标') + '</p>' +
    (item.env ? '<p class="env">' + escape(item.env) + '</p>' : '') + '</section>' +
    '<nav class="tabs" aria-label="作业视图">' + panels.map(([key,label,count]) => '<button data-action="panel" data-arg="' + key + '" aria-pressed="' + (key === panel) +
      '">' + label + (count === '' ? '' : '<span>' + count + '</span>') + '</button>').join('') + '</nav>' +
    '<div class="body">' + body + '</div>';
}
function compareData(item, baseline = against, target = selectedRun) {
  const lhs = item.runs.find(r => r.id === baseline);
  const rhs = item.runs.find(r => r.id === target);
  if (!lhs || !rhs) return null;
  const config = [...new Set([...Object.keys(lhs.config),...Object.keys(rhs.config)])]
    .map(key => [key, lhs.config[key], rhs.config[key]]);
  const rows = lhs.metrics.flatMap(metric => {
    const other = rhs.metrics.find(m => m.name === metric.name && m.unit === metric.unit);
    if (!other) return [];
    const delta = other.value - metric.value;
    const percent = metric.value ? delta / metric.value * 100 : null;
    return [{id:metric.name,cells:[metric.name,metric.value,other.value,delta],unit:metric.unit,percent,
      detail:metric.name + ' 从 ' + num(metric.value) + ' 到 ' + num(other.value) + ' ' + metric.unit + '，差值 ' +
        signed(delta) + ' ' + metric.unit + (percent === null ? '。' : '（' + signed(percent) + '%）。'),alert:delta > 0}];
  });
  return {lhs, rhs, config, rows};
}

function comparisonSource(item, data) {
  if (!data) return '';
  const config = data.config;
  const mismatches = config.filter(([,a,b]) => a !== b);
  return '<div class="data-source"><div class="compare-controls">' +
    picker('against','基线 Run',candidates(item,'compare').filter(r => r.id !== selectedRun),against) +
    '<span class="versus">vs</span>' + picker('run','比较 Run',candidates(item,'compare').filter(r => r.id !== against),selectedRun) +
    '</div><details class="checks"' + (mismatches.length ? ' open' : '') + '><summary>口径核对' +
    (mismatches.length ? ' · ' + mismatches.length + ' 项不同' : config.length ? ' · 已提供字段一致' : ' · 无口径字段') + '</summary>' +
    '<div>' + config.map(([key,a,b]) => '<span class="check ' + (a !== b ? 'warn' : '') + '">' +
      escape(key) + ' ' + (a === b ? escape(a ?? '缺失') : escape((a ?? '缺失') + ' / ' + (b ?? '缺失'))) + '</span>').join('') +
    '</div>' + (mismatches.length ? '<p>差值可用于筛查，归因前请核对运行条件。</p>' : '') + '</details></div>';
}
function picker(action, label, options, value) {
  return '<label class="picker">' + label + '<select data-select="' + action + '">' +
    options.map(r => option(r.id,r.label + ' · #' + r.id,value)).join('') + '</select></label>';
}
function makeComparison(data) {
  return data && {id:'compare',title:'A/B 差值',columns:['函数 / 指标','基线值','比较值','差值','变化 / %','单位'],chart:'delta',
    rows:data.rows.map(r => ({...r,cells:[...r.cells,r.percent ?? '—',r.unit]}))};
}
function analysisDataset(item, key, target = selectedRun, baseline = against) {
  const current = item.runs.find(r => r.id === target);
  return key === 'compare' ? makeComparison(compareData(item,baseline,target)) : artifactOf(current,key);
}
function fieldPicker(name, label, fields, value) {
  return '<label>' + label + '<select name="' + name + '">' +
    fields.map(f => option(String(f.index),f.name,String(value))).join('') + '</select></label>';
}
function choicesPicker(name,label,choices,chosen) {
  return '<label>' + label + '<select name="' + name + '">' +
    Object.entries(choices).map(([key,label]) => option(key,label,String(chosen))).join('') + '</select></label>';
}
function paramInput(name,label,value,type = 'text') {
  return '<label>' + label + '<input name="' + name + '" type="' + type + '" value="' + escape(value) +
    '"' + (type === 'number' ? ' step="any"' : '') + ' required></label>';
}
function formFields(dataset,spec) {
  const fields = fieldsFor(dataset);
  const numeric = fields.find(f => dataset.rows.some(r => Number.isFinite(asNumber(r.cells[f.index]))))?.index ?? 0;
  const pick = (label = '字段', fallback = 0) => fieldPicker('field',label,fields,spec.field ?? fallback);
  const second = (label = '数值字段', fallback = numeric) => fieldPicker('second',label,fields,spec.second ?? fallback);
  const filter = {gte:'大于或等于',lte:'小于或等于',contains:'包含',eq:'等于'};
  const aggregate = {count:'计数',sum:'求和',avg:'平均值',min:'最小值',max:'最大值'};
  return choicesPicker('op','分析方法',operations,spec.op) + ({
    raw:() => '',
    filter:() => pick('字段',['contains','eq'].includes(spec.condition) ? 0 : numeric) + choicesPicker('condition','条件',filter,spec.condition || 'gte') +
      paramInput('value',['contains','eq'].includes(spec.condition) ? '匹配值' : '阈值',spec.value ?? '',['contains','eq'].includes(spec.condition) ? 'text' : 'number'),
    rank:() => pick('数值字段',numeric) + choicesPicker('order','排序',{desc:'从高到低',asc:'从低到高'},spec.order || 'desc') +
      paramInput('limit','取前 N 条',spec.limit ?? 5,'number'),
    group:() => pick('分组字段') + choicesPicker('aggregate','统计方式',aggregate,spec.aggregate || 'count') +
      (spec.aggregate && spec.aggregate !== 'count' ? second() : ''),
    divergence:() => pick('参考字段') + second('比较字段',1) + paramInput('tolerance','绝对容差',spec.tolerance ?? 0,'number'),
    trend:() => pick('数值字段',numeric)
  }[spec.op]?.() || '');
}
function readQuery(form) {
  const values = Object.fromEntries(new FormData(form));
  for (const key of ['field','second','limit','tolerance']) {
    if (key in values) values[key] = values[key].trim() ? Number(values[key]) : NaN;
  }
  return values;
}
const suggestions = {
  compare:['按差值取前 3 条',{op:'rank',field:3,limit:3,order:'desc'}],
  timeline:['保留 ≥ 50 µs 的片段',{op:'filter',field:2,condition:'gte',value:'50'}],
  cards:['按超时类型计数',{op:'group',field:2,aggregate:'count'}],
  tokens:['找输出 Token 的首个分歧',{op:'divergence',field:1,second:2,tolerance:0}],
  stages:['找首个误差非零阶段',{op:'divergence',field:1,second:2,tolerance:0}],
  dispatch:['计算每次派发占用变化',{op:'trend',field:1}],
  groups:['找开启后 Attention 最慢组',{op:'rank',field:2,limit:1,order:'desc'}],
  requests:['按 DP 组统计请求数',{op:'group',field:1,aggregate:'count'}],
  environment:['找首项版本差异',{op:'divergence',field:1,second:2,tolerance:0}]
};
function resultTable(result) {
  const {chart,rows} = result;
  const timeline = chart === 'timeline';
  const percent = chart === 'percent';
  const delta = chart === 'delta';
  const extent = rows.reduce((max,r) => Math.max(max,Number(r.cells[1])+Number(r.cells[2]) || 0),1);
  const magnitudes = new Map();
  if (delta) for (const r of rows) magnitudes.set(r.unit,Math.max(magnitudes.get(r.unit) || 0,Math.abs(r.cells[3])));
  const clamp = v => Math.max(0, Math.min(Number(v) || 0, 100));
  function bar(r) {
    if (!chart) return '';
    const change = Number(r.cells[3]);
    const size = delta ? Math.abs(change) / (magnitudes.get(r.unit) || 1) * 50 :
      timeline ? clamp(Number(r.cells[2])/extent*100) : clamp(r.cells[1]);
    const left = delta ? (change < 0 ? 50-size : 50) : timeline ? clamp(Number(r.cells[1])/extent*100) : 0;
    return '<td><div class="' + (delta ? 'delta' : 'track') + '" aria-hidden="true"><i class="' +
      (r.alert ? 'positive' : 'negative') + '" style="left:' + left + '%;width:' + size + '%"></i></div></td>';
  }
  return rows.length ? '<div class="overflow"><table><thead><tr>' + result.columns.map(c => '<th scope="col">' + escape(c) + '</th>').join('') +
    (timeline || percent || delta ? '<th scope="col">' + (timeline ? '执行区间' : percent ? '占用' : '差值分布') + '</th>' : '') + '</tr></thead><tbody>' +
    rows.map(r => '<tr class="' + (selectedRow === r.id ? 'selected' : '') + '"><th scope="row">' +
      button('row',r.cells[0],r.id,'row-link') + (r.alert ? '<span class="alert-dot" aria-label="关注项"></span>' : '') +
      r.cells.slice(1).map(cell => '<td>' + (typeof cell === 'number' ? num(cell) : escape(cell)) + '</td>').join('') +
      bar(r) + '</tr>').join('') + '</tbody></table></div>' : empty('当前分析结果为空。可调整条件或查看原始记录。');
}
const rawQuery = {op:'raw'};
const queryOf = (item,key) => item.queries?.find(entry => entry.view === key)?.spec || rawQuery;
let inspectedQuery;
const specKey = spec => JSON.stringify(Object.entries(spec || rawQuery).sort(([a],[b]) => a.localeCompare(b)));

function analysis(item) {
  const views = viewsOf(item);
  if (!views.size) return '<section class="card empty-state">' + empty('导入 CSV 或 Run JSON 后，即可选择字段并运行分析。') + button('import-run','导入数据','','primary') +
    button('template','下载 Run 模板') + '</section>';
  if (!views.has(view)) selectView(views.keys().next().value);
  const current = item.runs.find(r => r.id === selectedRun);
  const data = view === 'compare' ? compareData(item) : null;
  const dataset = analysisDataset(item,view);
  if (!dataset) return empty('请为当前分析选择 Run。');
  const stored = inspectedQuery || queryOf(item,view);
  let spec = stored;
  let result;
  let error;
  try { result = execute(dataset,spec); }
  catch (err) { error = err.message; spec = rawQuery; result = execute(dataset,spec); }
  const detail = result.rows.find(r => r.id === selectedRow) || result.rows.find(r => r.alert) || result.rows[0];
  selectedRow = detail?.id;
  const sourceIds = detail?.sources || (detail ? [detail.id] : []);
  const exists = item.evidence.some(e => e.runId === selectedRun && e.view === view && e.rowId === selectedRow &&
    e.against === (data ? against : undefined) && specKey(e.query) === specKey(spec));
  const choices = candidates(item,view);
  const source = data ? comparisonSource(item,data) : '<div class="data-source">' +
    picker('run','分析 Run',choices,selectedRun) + '</div>';
  const example = item.demo && (Object.hasOwn(suggestions,view) ? suggestions[view] : null);
  return '<section class="card workbench"><div class="card-head"><h2>分析条件</h2>' + button('import-run','导入数据','','quiet') + '</div>' +
    '<div class="builder"><div class="data-choice">' + choicesPicker('dataset','数据对象',Object.fromEntries(views),view) + source + '</div>' +
    '<form id="analysis-form"><div id="analysis-fields">' + formFields(dataset,spec) + '</div><button type="submit" class="primary">运行分析</button></form>' +
    '<div class="builder-tools">' + (example ? button('example',example[0],'','quiet') : '') +
    (spec.op !== 'raw' ? button('reset-query','查看原始记录','','quiet') : '') + '</div>' +
    '<p id="analysis-error" class="form-error" role="alert">' + escape(error) + '</p></div></section>' +
    '<div class="analysis-grid"><section class="card analysis-output" tabindex="-1"><div class="card-head"><h2>分析结果</h2><span>' + escape(dataset.title) +
    ' · ' + escape(operations[spec.op]) + ' · ' + escape(result.summary) + '</span></div>' + resultTable(result) + '</section>' +
    '<aside class="analysis-aside"><section class="card inspector"><div class="card-head"><h2>结果详情</h2></div>' +
    (detail ? '<div class="inspector-body"><h3>' + escape(detail.cells[0]) + '</h3><dl class="result-values">' +
      detail.cells.slice(1).map((cell,i) => '<dt>' + escape(result.columns[i+1]) + '</dt><dd>' +
        (typeof cell === 'number' ? num(cell) : escape(cell)) + '</dd>').join('') + '</dl>' +
      (detail.detail ? '<p>' + escape(detail.detail) + '</p>' : '') +
      '<details class="provenance"><summary>原始记录 · ' + sourceIds.length + ' 条</summary>' +
      '<p><code>#' + escape(current?.id) + (data ? ' / #' + escape(against) : '') + '</code></p>' +
      '<ul>' + sourceIds.map(key => dataset.rows.find(r => r.id === key)).filter(Boolean)
        .map(r => '<li>' + escape(r.cells.join(' · ')) + '</li>').join('') + '</ul></details>' +
      (exists ? '<span class="saved">已保存为证据</span>' : button('pin','保存为证据')) + '</div>' : empty('结果生成后，可核对来源和保存证据。')) + '</section></aside></div>';
}
function empty(message) { return '<p class="empty">' + escape(message) + '</p>'; }
function runPanel(item) {
  return '<div class="section-bar"><h2>运行产物</h2><div class="actions">' + button('template','下载 Run 模板') + button('import-run','导入 CSV / JSON','','primary') + '</div></div>' +
    (item.runs.length ? '<div class="records">' + item.runs.map(r => '<section class="card record"><code>#' + escape(r.id) + '</code><h3>' + escape(r.label) +
    '</h3><div class="chips">' + Object.entries(r.config).map(([k,v]) => '<span>' + escape(k) + ' ' + escape(v) + '</span>').join('') + '</div><div class="actions">' +
    r.artifacts.map(a => button('run-view',a.title,JSON.stringify([a.id,r.id]))).join('') +
    (r.metrics.length && viewsOf(item).has('compare') ? button('run-view','A/B 对比',JSON.stringify(['compare',r.id])) : '') +
    (r.metrics.length ? button('run-view','运行指标',JSON.stringify(['metrics',r.id])) : '') +
    button('export-run','导出 Run',r.id,'quiet') + '</div></section>').join('') + '</div>' : empty('当前作业还没有 Run。'));
}
function evidencePanel(item) {
  return '<div class="section-bar"><h2>证据</h2>' + button('panel','返回分析视图','analysis') + '</div>' +
    (item.evidence.length ? '<div class="records">' + item.evidence.map((e,i) => '<section class="card record"><code>#' + escape(e.runId) +
      '</code><h3>' + escape(e.title) + '</h3><p>' + escape(e.detail) + '</p><div class="actions">' + button('source','回到分析位置',i) +
      (item.type === 'review' ? button('review-evidence',e.reviewed ? '取消已核对' : '标为已核对',i) : '') + '</div></section>').join('') + '</div>' :
      empty('在分析视图选择指标、时间片段或其他对象，即可保存证据。')) +
    '<div class="section-bar"><h2>结论</h2>' + button('conclusion','编辑结论') + '</div><section class="card">' +
    (item.conclusion ? '<div class="record conclusion">' + escape(item.conclusion) + '</div>' : empty('还没有结论。')) + '</section>';
}
function tasksPanel(item) {
  const templates = (item.experiments || []).filter(([, , result]) => !item.runs.some(r => r.id === result.id));
  return '<div class="section-bar"><h2>验证任务</h2>' + button('new-task','＋ 新建验证任务','','primary') + '</div>' +
    (item.tasks.length ? '<div class="records">' + item.tasks.map(t => '<section class="card record"><span class="task-status">' + (t.runId ? '已回填结果' : '待回填') +
      '</span><h3>' + escape(t.title) + '</h3><p>' + escape(t.description) + '</p>' + (t.runId ? button('run-result','查看结果 · #' + t.runId,t.runId) :
        button('attach','导入结果 Run',t.id)) + '</section>').join('') + '</div>' : empty('还没有验证记录。')) +
    (templates.length ? '<div class="section-bar"><h2>演示实验</h2></div><div class="records">' +
      templates.map(([title,description,r]) => '<section class="card record"><h3>' + escape(title) + '</h3><p>' + escape(description) +
        '</p>' + button('demo','载入演示结果',r.id) + '</section>').join('') + '</div>' : '');
}

function editForm(title, fields, onSubmit) {
  const dialog = $('#dialog');
  dialog.innerHTML = '<form><div class="dialog-head"><h2>' + title + '</h2><button type="button" data-action="close" aria-label="关闭">×</button></div>' +
    fields.map(([name,label,value,kind]) => '<label>' + label + (kind === 'select' ? '<select name="' + name + '">' +
      Object.entries(types).map(([key,text]) => option(key,text,value)).join('') + '</select>' :
      kind === 'textarea' ? '<textarea name="' + name + '" rows="5" maxlength="12000">' + escape(value) + '</textarea>' :
        '<input name="' + name + '" value="' + escape(value) + '" maxlength="180"' + (kind === 'required' ? ' required' : '') + '>') + '</label>').join('') +
    '<div class="actions"><button type="button" data-action="close">取消</button><button class="primary" type="submit">保存</button></div></form>';
  dialog.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const values = Object.fromEntries([...new FormData(event.target)].map(([key,value]) => [key,value.trim()]));
    if (fields.some(([key, , , kind]) => kind === 'required' && !values[key])) return notify('请填写标题。');
    dialog.close();
    onSubmit(values);
  };
  dialog.showModal();
}
function openFile(mode, taskId) {
  importMode = {mode, jobId:active, taskId};
  const input = $('#file');
  input.value = '';
  input.accept = mode === 'package' ? '.json,application/json' : '.json,.csv,application/json,text/csv';
  input.click();
}
function download(name, value) {
  const blob = new Blob([JSON.stringify(value,null,2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function cleanRun(value) {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id.trim() ||
      typeof value.label !== 'string' || !value.label.trim()) throw Error('Run 需要有效的 id 和 label。');
  const config = value.config ?? {};
  const artifacts = value.artifacts ?? [];
  const metrics = value.metrics ?? [];
  if (!isRecord(config) || !Object.values(config).every(scalar)) throw Error('Run 的 config 仅支持文本和有限数值。');
  if (!Array.isArray(artifacts) || !Array.isArray(metrics)) throw Error('artifacts 和 metrics 必须是数组。');
  const artifactIds = new Set();
  for (const a of artifacts) {
    if (!isRecord(a) || typeof a.id !== 'string' || !a.id || ['compare','metrics'].includes(a.id) || artifactIds.has(a.id) ||
        typeof a.title !== 'string' || !a.title || !Array.isArray(a.columns) || !a.columns.length ||
        !a.columns.every(c => typeof c === 'string') || !Array.isArray(a.rows) ||
        (a.chart !== undefined && !['timeline','percent'].includes(a.chart))) throw Error('产物需要唯一 id、title、columns 和 rows。');
    artifactIds.add(a.id);
    const rowIds = new Set();
    for (const r of a.rows) {
      if (!isRecord(r) || typeof r.id !== 'string' || !r.id || rowIds.has(r.id) ||
          !Array.isArray(r.cells) || r.cells.length !== a.columns.length || !r.cells.every(scalar) ||
          (r.detail !== undefined && typeof r.detail !== 'string')) throw Error('产物行需要唯一 id，且 cells 数量应与 columns 一致。');
      rowIds.add(r.id);
    }
  }
  const metricNames = new Set();
  for (const metric of metrics) {
    if (!isRecord(metric) || typeof metric.name !== 'string' || !metric.name ||
        !Number.isFinite(metric.value) || typeof metric.unit !== 'string' || metricNames.has(metric.name)) throw Error('指标需要唯一 name、数值 value 和文本 unit。');
    metricNames.add(metric.name);
  }
  if (!artifacts.length && !metrics.length) throw Error('Run 至少需要一项分析产物或指标。');
  return {id:value.id,label:value.label,config,artifacts,metrics};
}
function importPackage(value) {
  if (!isRecord(value) || value.format !== 'pto-lens/analysis-v1' || !isRecord(value.job) ||
      typeof value.job.title !== 'string' || !Array.isArray(value.job.runs) || !Array.isArray(value.job.evidence)) throw Error('请选择从 PTO Lens 导出的分析包。');
  const source = value.job;
  const runs = source.runs.map(cleanRun);
  if (new Set(runs.map(r => r.id)).size !== runs.length) throw Error('分析包含有重复的 Run ID。');
  const evidence = source.evidence.filter(e => {
    if (!isRecord(e) || typeof e.title !== 'string' || typeof e.detail !== 'string') return false;
    if (typeof e.runId !== 'string' || (e.view === 'compare' && (typeof e.against !== 'string' || e.against === e.runId))) return false;
    const dataset = analysisDataset({runs},e.view,e.runId,e.against);
    if (!dataset) return false;
    try { return execute(dataset,e.query || rawQuery).rows.some(r => r.id === e.rowId); }
    catch { return false; }
  });
  if (evidence.length !== source.evidence.length) throw Error('分析包内部分证据无法定位到原始记录。');
  const review = {id:'REV-' + id(),type:'review',title:'复核 · ' + source.title,demo:source.demo === true,
    env:'来自 ' + String(source.id ?? '导入分析包'),question:typeof source.conclusion === 'string' && source.conclusion.trim() ?
      '原作业结论：' + source.conclusion : '核对原作业证据并记录复核意见。',
    runs,evidence:evidence.map(e => ({...e,reviewed:false})),tasks:[],conclusion:''};
  workspace.push(review);
  openJob(review.id);
  if (evidence.length) {
    panel = 'evidence';
    render();
  }
  save('已导入复核作业。');
}
function addResult(item, result, task, target = {}) {
  if (item.runs.some(r => r.id === result.id)) throw Error('此作业已有相同的 Run ID。');
  item.runs.push(result);
  if (task) task.runId = result.id;
  if (item.id !== active) return;
  panel = 'analysis';
  const key = target.view || result.artifacts[0]?.id || (viewsOf(item).has('compare') ? 'compare' : 'metrics');
  const baseline = target.baselines?.find(runId => item.runs.some(r => r.id === runId)) || against;
  selectView(key, result.id, baseline);
  render();
}
$('#file').addEventListener('change', async event => {
  const request = importMode;
  const file = event.target.files[0];
  if (!file || !request) return;
  try {
    const content = (await file.text()).replace(/^\uFEFF/, '');
    if (request.mode === 'package') return importPackage(JSON.parse(content));
    const data = file.name.toLowerCase().endsWith('.csv') ? csvRun(file.name,content) : JSON.parse(content);
    const item = workspace.find(j => j.id === request.jobId);
    const task = item.tasks.find(t => t.id === request.taskId);
    addResult(item, cleanRun(data), task);
    save(task ? '验证任务已回填结果。' : '已导入 Run。');
  } catch (error) {
    notify(error instanceof SyntaxError ? 'JSON 无法读取，请检查文件格式。' : error.message);
  }
});

const actions = {
  job: openJob,
  panel(key) { panel = key; render(); },
  row(key) {
    selectedRow = key;
    render();
    [...document.querySelectorAll('[data-action="row"]')].find(control => control.dataset.arg === key)?.focus({preventScroll:true});
  },
  'run-view'(value) {
    selectView(...JSON.parse(value));
    panel = 'analysis';
    render();
  },
  'run-result'(runId) {
    const result = job().runs.find(r => r.id === runId);
    const key = result.artifacts[0]?.id || (viewsOf(job()).has('compare') ? 'compare' : 'metrics');
    selectView(key,runId);
    panel = 'analysis';
    render();
  },
  pin() {
    const item = job();
    const dataset = analysisDataset(item,view);
    let query = inspectedQuery || queryOf(item,view);
    let result;
    try { result = execute(dataset,query); }
    catch { query = rawQuery; result = execute(dataset,query); }
    const record = result.rows.find(r => r.id === selectedRow);
    if (!record) return;
    item.evidence.push({runId:selectedRun,view,rowId:selectedRow,against:view === 'compare' ? against : undefined,
      query,title:String(record.cells[0]),detail:record.cells.slice(1).map((cell,i) => result.columns[i+1] + ' ' +
        (typeof cell === 'number' ? num(cell) : cell)).join(' · ')});
    save('已保存分析结果、条件和数据来源。');
    render();
  },
  source(index) {
    const e = job().evidence[index];
    selectView(e.view,e.runId,e.against,e.rowId);
    inspectedQuery = e.query || rawQuery;
    panel = 'analysis';
    render();
  },
  'review-evidence'(index) {
    const e = job().evidence[index];
    e.reviewed = !e.reviewed;
    save();
    render();
  },
  example() {
    const [, spec] = suggestions[view];
    $('#analysis-fields').innerHTML = formFields(analysisDataset(job(),view),spec);
    $('#analysis-form').querySelector('[type="submit"]').focus();
  },
  'reset-query'() { applyQuery(rawQuery); },
  new() {
    editForm('新建分析作业', [['title','作业名称','','required'],['type','分析类型','performance','select'],
      ['env','运行环境',''],['question','分析目标','','textarea']], values => {
      const item = {...values,id:'JOB-' + id(),runs:[],evidence:[],tasks:[],conclusion:''};
      workspace.unshift(item);
      $('#search').value = '';
      openJob(item.id);
      save('分析作业已创建。');
    });
  },
  conclusion() {
    const item = job();
    editForm('编辑结论', [['conclusion','结论与待确认问题',item.conclusion,'textarea']], values => {
      item.conclusion = values.conclusion;
      save('结论已保存。');
      render();
    });
  },
  'new-task'() {
    const item = job();
    editForm('新建验证任务', [['title','验证什么','','required'],['description','验证方法与预期','','textarea']], values => {
      item.tasks.unshift({...values,id:id()});
      save('已记录验证任务。');
      if (panel !== 'analysis') panel = 'tasks';
      render();
    });
  },
  attach(taskId) { openFile('run',taskId); },
  demo(resultId) {
    const item = job();
    const experiment = item.experiments.find(([, , result]) => result.id === resultId);
    if (!experiment || item.runs.some(r => r.id === resultId)) return;
    const [title,description,result,target] = experiment;
    const task = {id:id(),title,description};
    item.tasks.unshift(task);
    addResult(item,result,task,target);
    save('演示结果已载入，并关联至验证任务。');
  },
  close() { $('#dialog').close(); },
  import() { openFile('package'); },
  'import-run'() { openFile('run'); },
  export() {
    const {experiments, ...snapshot} = job();
    download(snapshot.id + '.analysis.json',{format:'pto-lens/analysis-v1',job:snapshot});
    notify('已导出分析包。');
  },
  'export-run'(runId) {
    download('Run-' + runId + '.json',job().runs.find(r => r.id === runId));
  },
  template() {
    download('pto-lens-run-template.json',run('my-run','当前运行',{'Warmup':10,'输入':'同一负载'},
      [table('observations','观测记录',['对象','结果'],[row('row-1',['示例对象','示例结果'],'填写观测背景。')])],
      [{name:'decode_orch',value:538.4,unit:'µs'}]));
  }
};

function artifactOf(current,key) {
  if (key === 'metrics' && current?.metrics.length) {
    return table('metrics','运行指标',['指标','数值','单位'],current.metrics.map(m => row(m.name,[m.name,m.value,m.unit],'')));
  }
  return current?.artifacts.find(a => a.id === key);
}
function applyQuery(spec) {
  const item = job();
  try { execute(analysisDataset(item,view),spec); }
  catch (error) { $('#analysis-error').textContent = error.message; return; }
  const queries = item.queries || [];
  item.queries = [...queries.filter(entry => entry.view !== view), {view,spec}];
  inspectedQuery = undefined;
  selectedRow = undefined;
  save();
  render();
  $('.analysis-output').focus({preventScroll:true});
}

document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (target && Object.hasOwn(actions,target.dataset.action)) actions[target.dataset.action](target.dataset.arg);
});
$('#workspace').addEventListener('change', event => {
  const field = event.target;
  if (field.name === 'dataset') {
    selectView(field.value);
    render();
    $('[name="dataset"]').focus();
    return;
  }
  if (field.form?.id === 'analysis-form' && ['op','condition','aggregate'].includes(field.name)) {
    const query = readQuery(field.form);
    $('#analysis-fields').innerHTML = formFields(analysisDataset(job(),view),query);
    $('#analysis-fields').querySelector('[name="' + field.name + '"]').focus();
    return;
  }
  if (field.dataset.select === 'run') selectView(view,field.value,against);
  else if (field.dataset.select === 'against') selectView(view,selectedRun,field.value);
  else return;
  render();
  $('#workspace').querySelector('[data-select="' + field.dataset.select + '"]')?.focus({preventScroll:true});
});
$('#workspace').addEventListener('submit', event => {
  if (event.target.id !== 'analysis-form') return;
  event.preventDefault();
  applyQuery(readQuery(event.target));
});
$('#search').addEventListener('input',renderJobs);
if (active) openJob(active);
