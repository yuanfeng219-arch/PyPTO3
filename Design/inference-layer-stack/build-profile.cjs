// Run with Node from any directory. Only relative times and anonymous request ordinals leave the source files.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {gzipSync} = require('node:zlib');
const {createHash} = require('node:crypto');
const hashes = {};
function read(kind) {
  const file = 'trace_view_'+kind+'_tp1_dp16_8k_16b.json';
  const bytes = fs.readFileSync(path.join(__dirname,'../../Data/DeepseekV4/推理数据prof',file));
  hashes[kind] = createHash('sha256').update(bytes).digest('hex');
  return JSON.parse(bytes);
}
const pto = read('pto').traceEvents;
const html = fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const ds = JSON.parse(html.split('const dsProfile=')[1].split(';')[0]);
assert.equal(hashes.pto, ds.source.sha256);
const start = Math.min(...pto.filter(e=>e.ts>0).map(e=>e.ts));
const requests = ds.requests.map(r=>{
  const events = pto.filter(e=>e.args?.request_id===r.id);
  const time = name=>events.find(e=>e.name===name).ts-start;
  const q = time('request.queued'), end = time('http.stream_completion.finished');
  assert.equal(q,r.queuedUs);
  assert(end>q);
  return [q,end];
});
const device = read('vllm');
const names=[], types=[], events=[], windows=[], comm=[];
function intern(list,value){
  const i=list.indexOf(value);
  return i<0 ? list.push(value)-1 : i;
}
// Decimal timestamp strings have fractional microseconds at epoch scale.
function ns(ts){
  const [whole,fraction=''] = String(ts).split('.');
  return BigInt(whole)*1000n + BigInt(fraction.padEnd(3,'0').slice(0,3));
}
const zero = ns(device.find(e=>e.args?.['Task Type']).ts);
const links = new Map();
for(const e of device) if(e.args?.['src rank']!=null){
  links.set([e.args['stream id'],e.args['task id'],e.ts].join('/'),e.name);
}
device.forEach((e,i)=>{
  const a=e.args, type=a?.['Task Type'];
  if(e.ph!=='X'||!type)return;
  const stream=a['Physic Stream Id'], task=a['Task Id'];
  const name=links.get([stream,task,e.ts].join('/'))||e.name;
  events.push([Number(ns(e.ts)-zero),Math.round(e.dur*1000),stream,intern(names,name),intern(types,type),task,i]);
});
events.sort((a,b)=>a[0]-b[0]);
const offset=events[0][0];
let markers=[];
for(const [i,e] of events.entries()){
  e[0]-=offset;
  const name=names[e[3]];
  if(types[e[4]]==='COMMUNICATION') comm.push(i);
  if(name==='MODEL_EXECUTE'){
    markers=[];
    windows.push({start:e[0],layers:markers});
  }
  if(!windows.length||e[2]!==195)continue;
  const key=name.split('_')[0];
  if(['HcPre','HcPost','MoeDistributeDispatchV2','MoeDistributeCombineV2'].includes(key)){
    if(!markers.length||markers.at(-1).length===6)markers.push([]);
    markers.at(-1).push(i);
  }
}
assert.equal(windows.length,30);
for(const w of windows){
  assert.equal(w.layers.length,43);
  for(const indices of w.layers){
    assert.deepEqual(indices.map(i=>names[events[i][3]].split('_')[0]),
      ['HcPre','HcPost','HcPre','MoeDistributeDispatchV2','MoeDistributeCombineV2','HcPost']);
  }
}
assert.equal(events.length,182166);
assert.equal(new Set(events.map(e=>e[2])).size,11);
assert.equal(requests.length,16);
assert.equal(comm.length,344);
assert.equal(comm.filter(i=>names[events[i][3]]==='allgatherAivKernel').length,86);
assert.equal(comm.filter(i=>names[events[i][3]]==='alltoallvAivKernel').length,258);
assert(comm.every(i=>events[i][0]+events[i][1]<windows[0].start));
console.log('Communication', [...new Set(comm.map(i=>names[events[i][3]]))]);
const data={hashes,requests,names,types,events,windows,comm};
const payload=gzipSync(JSON.stringify(data),{level:9}).toString('base64');
const output='window.atlasProfileGzip="'+payload+'";\n';
const target=path.join(__dirname,'profile-data.js');
if(process.argv.includes('--check'))assert(fs.readFileSync(target,'utf8').trim()===output.trim());
else fs.writeFileSync(target,output);
console.log(events.length,'tasks,',windows.length*43,'layers,',requests.length,'requests');
