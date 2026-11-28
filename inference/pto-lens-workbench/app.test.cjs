const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function sandbox() {
  const node = {addEventListener() {}, value:'', innerHTML:''};
  const context = vm.createContext({
    document:{querySelector() { return node; },addEventListener() {}},
    localStorage:{getItem() { return null; },setItem() {}},
    setTimeout() {},clearTimeout() {}
  });
  for (const name of ['data.js','analysis.js','app.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,name),'utf8'),context,{filename:name});
  }
  return source => vm.runInContext(source,context);
}

test('all sample runs and validation results use the same import schema', () => {
  const evaluate = sandbox();
  assert.doesNotThrow(() => evaluate('jobs.flatMap(j => [...j.runs, ...j.experiments.map(e => e[2])]).forEach(cleanRun)'));
  assert.throws(() => evaluate("cleanRun({id:'invalid', label:'Invalid', metrics:[{name:'step',value:'NaN',unit:'µs'}]})"), /value/);
});

test('A/B computes changes and retains run configuration differences', () => {
  const evaluate = sandbox();
  assert.equal(evaluate("selectView('compare', 'a3f2', '9c1e'); compareData(job()).rows[0].cells[3].toFixed(1)"), '27.8');
  assert.equal(evaluate("compareData(job()).config.find(([key]) => key === 'Warmup').join('/')"), 'Warmup/10/5');
});

test('a saved metric still has an address after adding a second run and importing the analysis package', () => {
  const evaluate = sandbox();
  assert.equal(evaluate(`
    workspace.push({id:'JOB',type:'performance',title:'Test',runs:[perfBase],evidence:[],tasks:[],conclusion:''});
    openJob('JOB');
    actions.pin();
    addResult(job(), perfAligned);
    const snapshot = job();
    importPackage({format:'pto-lens/analysis-v1',job:snapshot});
    actions.source(0);
    [job().type,view,selectedRun,selectedRow].join('/');
  `), 'review/metrics/9c1e/decode_orch');
});

test('CSV supports quoted cells and provenance for a grouped result', () => {
  const evaluate = sandbox();
  assert.equal(evaluate(String.raw`
    const csv = csvRun('runs.csv','DP,Latency,Note\r\ndp2,40,"retry, prefill"\r\ndp2,20,"two ""quotes"""\r\ndp1,10,');
    const grouped = execute(csv.artifacts[0],{op:'group',field:0,second:1,aggregate:'avg'});
    [grouped.rows[0].cells.join('/'),grouped.rows[0].sources.join('/'),csv.artifacts[0].rows[1].cells[2]].join('|');
  `), 'dp2/30/2|row-1/row-2|two "quotes"');
  assert.throws(() => evaluate(String.raw`csvRun('bad.csv','A,B\n1,"bad')`), /CSV/);
});

test('threshold, ranking, token divergence and dispatch deltas are computed on the selected data', () => {
  const evaluate = sandbox();
  assert.equal(evaluate("execute(timeline(false),{op:'filter',field:2,condition:'gte',value:'90'}).rows.map(r => r.id).join(',')"), 'indexer,attention');
  assert.equal(evaluate("execute(groups,{op:'rank',field:2,limit:1}).rows[0].id"), 'dp2');
  assert.equal(evaluate("execute(tokens,{op:'divergence',field:1,second:2,tolerance:0}).rows[0].id"), 'token-4');
  assert.equal(evaluate("execute(memory(true),{op:'trend',field:1}).rows[2].cells.at(-1)"), -2);
});
