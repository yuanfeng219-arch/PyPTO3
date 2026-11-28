const operations = {
  raw:'查看原始记录',
  filter:'按条件筛选',
  rank:'排序取前 N 条',
  group:'按字段分组统计',
  divergence:'定位首个分歧',
  trend:'计算相邻变化'
};

const fieldsFor = dataset => dataset.columns.map((name, index) => ({name,index}));
const asNumber = value => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return NaN;
};

function csvRun(filename, text) {
  const lines = [];
  let parsedLength = 0;
  for (const line of text.matchAll(/("(?:[^"]|"")*"|[^",\r\n]*)([,\r\n]|$)/g)) {
    if (line[0] === '') continue;
    const [token,raw,end] = line;
    if (line.index !== parsedLength) throw Error('CSV 引号格式无效。');
    parsedLength += token.length;
    if (end === '\n' && text[line.index-1] === '\r' && !raw) continue;
    if (!lines.length || lines.at(-1).complete) lines.push([]);
    const current = lines.at(-1);
    current.push(raw.startsWith('"') ? raw.slice(1,-1).replace(/""/g,'"') : raw);
    current.complete = end !== ',';
  }
  if (parsedLength !== text.length) throw Error('CSV 引号格式无效。');
  if (text.endsWith(',')) lines.at(-1).push('');
  const [columns,...records] = lines.filter(line => line.length > 1 || line[0]?.trim());
  if (!columns?.length || columns.some(c => !c.trim()) || !records.length ||
      records.some(record => record.length !== columns.length)) throw Error('CSV 需要表头，每行的字段数须与表头一致。');
  const rows = records.map((record,index) => row('row-' + (index+1),record.map(value => {
    const numeric = value.trim();
    return /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(numeric) && Number.isFinite(Number(numeric)) ? Number(numeric) : value;
  }), ''));
  return run('csv-' + id(),filename,{'来源':'本地 CSV'},[table('csv','CSV 数据',columns.map(c => c.trim()),rows)]);
}

function execute(dataset, spec = {op:'raw'}) {
  const rows = dataset.rows;
  const {
    op, field = 0, second = 1, condition = 'gte', value = '',
    order = 'desc', limit = 5, aggregate = 'count', tolerance = 0
  } = spec;
  const isField = index => Number.isInteger(index) && index >= 0 && index < dataset.columns.length;
  const make = (columns,result,summary,chart) => ({...dataset,columns,rows:result,summary,chart});
  const valuesAt = (list,index) => list.map(record => asNumber(record.cells[index])).filter(Number.isFinite);
  const withExtra = (record,cell) => ({...record,cells:[...record.cells,cell]});

  if (op === 'raw') return make(dataset.columns,rows,'共 ' + rows.length + ' 条记录',dataset.chart);
  if (!Object.hasOwn(operations,op) || !isField(field)) throw Error('请选择有效的分析方法和字段。');
  if (op === 'filter') {
    if (!['gte','lte','contains','eq'].includes(condition)) throw Error('请选择筛选条件。');
    const expected = condition === 'gte' || condition === 'lte' ? asNumber(value) : value;
    if ((condition === 'gte' || condition === 'lte') && !Number.isFinite(expected)) throw Error('请输入数值阈值。');
    if ((condition === 'contains' || condition === 'eq') && !String(value).trim()) throw Error('请输入要匹配的文本。');
    const matched = rows.filter(r => {
      const cell = r.cells[field];
      if (condition === 'contains') return String(cell).toLowerCase().includes(String(value).toLowerCase());
      if (condition === 'eq') return String(cell) === String(value);
      const n = asNumber(cell);
      return Number.isFinite(n) && (condition === 'gte' ? n >= expected : n <= expected);
    });
    return make(dataset.columns,matched,'命中 ' + matched.length + ' / ' + rows.length + ' 条',dataset.chart);
  }
  if (op === 'rank') {
    if (!Number.isInteger(limit) || limit < 1 || limit > 500 || !['asc','desc'].includes(order)) throw Error('条数需在 1–500 内。');
    const factor = order === 'desc' ? -1 : 1;
    const sorted = rows.map(record => ({record,value:asNumber(record.cells[field])}))
      .filter(x => Number.isFinite(x.value)).sort((a,b) => factor * (a.value - b.value));
    return make(dataset.columns,sorted.slice(0,limit).map(x => x.record),
      '显示 ' + Math.min(sorted.length,limit) + ' / ' + sorted.length + ' 条数值记录');
  }
  if (op === 'group') {
    if (!['count','sum','avg','min','max'].includes(aggregate) || (aggregate !== 'count' && !isField(second))) throw Error('请选择统计方式和数值字段。');
    const grouped = new Map();
    for (const entry of rows) {
      const key = String(entry.cells[field]);
      if (!grouped.has(key)) grouped.set(key,[]);
      grouped.get(key).push(entry);
    }
    const summary = [...grouped].map(([key,list]) => {
      const nums = valuesAt(list,second);
      const sum = nums.reduce((total,n) => total + n,0);
      const stats = {
        count:list.length,sum,avg:sum/nums.length,
        min:nums.reduce((min,n) => Math.min(min,n),Infinity),max:nums.reduce((max,n) => Math.max(max,n),-Infinity)
      };
      const answer = aggregate === 'count' || nums.length ? stats[aggregate] : '—';
      return {id:'group:' + key,cells:[key,Number.isFinite(answer) ? answer : '—',list.length],
        sources:list.map(r => r.id),detail:aggregate === 'count' ? '组内共 ' + list.length + ' 条原始记录。' :
          '参与统计 ' + nums.length + ' 条，组内共 ' + list.length + ' 条。'};
    });
    const name = {count:'记录数',sum:'总和',avg:'平均值',min:'最小值',max:'最大值'}[aggregate];
    return make([dataset.columns[field],aggregate === 'count' ? name : name + ' · ' + dataset.columns[second],'来源条数'],summary,
      '将 ' + rows.length + ' 条原始记录归为 ' + grouped.size + ' 组');
  }
  if (op === 'divergence') {
    if (!isField(second) || field === second || !Number.isFinite(tolerance) || tolerance < 0) throw Error('请选择两个不同的字段和非负容差。');
    const index = rows.findIndex(record => {
      const a = record.cells[field], b = record.cells[second];
      const x = asNumber(a), y = asNumber(b);
      return Number.isFinite(x) && Number.isFinite(y) ? Math.abs(y-x) > tolerance : a !== b;
    });
    if (index === -1) return make(dataset.columns,[],'在 ' + rows.length + ' 条记录中未发现分歧');
    const hit = rows[index];
    const a = asNumber(hit.cells[field]), b = asNumber(hit.cells[second]);
    return make([...dataset.columns,'分歧量'],[withExtra(hit,Number.isFinite(a) && Number.isFinite(b) ? b-a : '值不同')],
      '按原始顺序，首个分歧在第 ' + (index+1) + ' 条记录');
  }
  const changes = rows.slice(1).flatMap((record,i) => {
    const before = asNumber(rows[i].cells[field]), after = asNumber(record.cells[field]);
    if (!Number.isFinite(before) || !Number.isFinite(after)) return [];
    return [{...withExtra(record,after-before),sources:[rows[i].id,record.id]}];
  });
  return make([...dataset.columns,'相邻 Δ'],changes,'按原始行顺序计算，共 ' + changes.length + ' 个相邻变化');
}
