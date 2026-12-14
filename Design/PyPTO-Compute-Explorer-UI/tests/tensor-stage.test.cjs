const {assertFocus}=require('./graph-focus-helpers.cjs');
const {assertScale,assertCorrespondence,assertTiling}=require('./tensor-scale-helpers.cjs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=path.resolve(__dirname,'../screenshots/tensor');fs.mkdirSync(out,{recursive:true});
const base=process.env.EXPLORER_URL||'http://127.0.0.1:4173/Design/PyPTO-Compute-Explorer-UI/csa.html';
async function run(browser,embedded,width,height){
 const p=await browser.newPage({viewport:{width,height}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const settle=()=>p.waitForTimeout(600),stage=p.locator('.csa-tensor-stage:visible');
 const view=async v=>{if(embedded)await p.evaluate(view=>postMessage({type:'pto-csa-set-view',view},'*'),v);else await p.locator(`[data-csa-tab="${v}"]`).click();await settle();};
 const shot=async name=>{if(width===1440&&!embedded){await p.mouse.move(width-4,height-4);await p.screenshot({path:path.join(out,name)});}};
 const split=async viewport=>{const b=await p.evaluate(v=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {upper:r(v),lower:[...document.querySelectorAll('.csa-tensor-stage')].find(e=>!e.hidden&&e.getBoundingClientRect().width).getBoundingClientRect().toJSON()};},viewport);assert.ok(b.upper.top>90);assert.ok(b.upper.height>100);assert.ok(b.upper.bottom<=b.lower.top+1);assert.ok(b.lower.right<=width);return b;};
 await p.goto(base+(embedded?'?embed=1':''));await p.waitForFunction(()=>window.PtoCsaExplorer?.getState().open);
 await view('graph');
 // Structure uses the official glyphs while sharing the unchanged proportional inspector.
 assert.equal(await p.locator('.csa-structure-node').count(),29);
 for(const [symbol,op,input] of [['ori_kv_flat','Window KV Read','ori_kv_flat'],['Window KV Read','Window KV Read','ori_kv_flat'],['cmp_kv_flat','Compressed KV Read','cmp_kv_flat'],['Compressed KV Read','Compressed KV Read','cmp_kv_flat']]){
  await p.locator(`.csa-structure-node[data-canonical-symbol="${symbol}"]`).evaluate(e=>e.click());await settle();
  await assertFocus(p.locator('.csa-canonical-template-host'));
  assert.equal(await stage.locator('.tensor-choreography>b').innerText(),op);
  assert.match(await stage.locator('.tensor-volume-title').first().innerText(),new RegExp(input));
  assert.ok(!(await stage.locator('.tensor-transform').innerText()).includes(input==='ori_kv_flat'?'cmp_kv_flat':'ori_kv_flat'));
  await stage.locator('[data-tensor-close]').click();await settle();
 }
 await p.locator('.csa-structure-node[data-canonical-symbol="qk_mi"]').click();await settle();
 assert.deepEqual(await stage.locator('.tensor-volume').evaluateAll(es=>es.map(e=>[+e.dataset.gridRows,+e.dataset.gridCols])),[[2,8],[2,1]]);
 await stage.locator('[data-tensor-close]').click();await settle();
 await p.locator('[data-csa-graph-scale="instances"]').click();await settle();
 await p.locator('[data-csa-memory="tiers"]').click();await settle();
 assert.deepEqual(await p.locator('.csa-memory-tier-label').allTextContents(),['GM (In)','L1','L0A / L0B','L0C','UB','GM (Out)']);
 assert.ok(await p.locator('[data-csa-ig-node]').evaluateAll(es=>es.every((a,i)=>es.slice(i+1).every(b=>{a=a.getBoundingClientRect?a:a;b=b.getBoundingClientRect();const r=a.getBoundingClientRect();return r.right<=b.left||b.right<=r.left||r.bottom<=b.top||b.bottom<=r.top;}))));
 await shot('tensor-graph-memory-tier-1440.png');await p.locator('[data-csa-ig-node="kv-l1"]').click();await settle();await split('.viz2-instance-viewport');await p.keyboard.press('Escape');await settle();
 await p.locator('[data-csa-memory="flow"]').click();await settle();await p.locator('[data-csa-ig-node="kv-l1"]').click();await settle();const geometry=await split('.viz2-instance-viewport');
 await stage.locator('[data-side="output"] [data-tensor-tile="10"]').hover();assert.equal(await stage.locator('.tensor-tile.is-corresponding').count(),2);assert.equal(await stage.locator('.tensor-coordinate').count(),0);
 await p.emulateMedia({reducedMotion:'reduce'});if(await stage.locator('[data-tensor-play]').innerText()==='暂停')await stage.locator('[data-tensor-play]').click();await stage.locator('[data-tensor-play]').click();await p.waitForTimeout(100);assert.equal(await stage.locator('[data-tensor-progress]').inputValue(),'100');
 await shot('tensor-graph-transform-1440.png');
 await stage.locator('[data-tensor-tab="dump"]').click();assert.equal(await stage.locator('[data-tensor-cell]').count(),64);
 const overflow=await stage.locator('[data-tensor-cell]').evaluateAll(es=>es.filter(e=>{const r=document.createRange();r.selectNodeContents(e);const t=r.getBoundingClientRect(),b=e.getBoundingClientRect();return t.left<b.left||t.right>b.right||t.top<b.top||t.bottom>b.bottom||e.scrollWidth>e.clientWidth||e.scrollHeight>e.clientHeight;}).length);assert.equal(overflow,0);
 await stage.locator('[data-tensor-cell="18"]').hover();assert.match(await stage.locator('.tensor-value-readout').innerText(),/r=2, c=2.*Golden.*Δ/);
 await shot('tensor-graph-datadump-1440.png');await stage.locator('[data-tensor-source]').click();assert.ok(await stage.locator('.tensor-source .is-line').count());await stage.locator('[data-tensor-source]').click();assert.equal(await stage.locator('.tensor-source').count(),0);
 await stage.locator('[data-tensor-trace]').click();assert.equal(await stage.locator('[data-tensor-tab="transform"]').getAttribute('aria-pressed'),'true');
 await p.locator('[data-global-lens="static"]').click();await settle();assert.equal(await p.evaluate(()=>PtoCsaExplorer.getState().graphScale),'instances');assert.ok(await stage.isVisible());await stage.locator('[data-tensor-tab="dump"]').click();assert.match(await stage.innerText(),/Static 模式仅含静态形状与形变推导，无实测数值/);assert.equal(await stage.locator('[data-tensor-cell]').count(),0);await shot('tensor-graph-static-nodump-1440.png');
 await stage.locator('[data-tensor-tab="transform"]').click();await stage.locator('[data-tensor-play]').click();await p.waitForTimeout(100);assert.equal(await stage.locator('[data-tensor-progress]').inputValue(),'100');await p.keyboard.press('Escape');await settle();assert.equal(await stage.count(),0);
 await p.locator('[data-global-lens="runtime"]').click();
 const allNodes=await p.locator('[data-csa-ig-node]').evaluateAll(es=>es.map(e=>e.dataset.csaIgNode));
 for(const id of allNodes){await p.locator(`[data-csa-ig-node="${id}"]`).evaluate(e=>e.click());assert.ok(await stage.locator('[data-tensor-tile]').count()>0);}
 // Canonical operations and their output tensors must expose identical proportional transforms.
 const canonicalTransforms=[['row-max-hb0',2,8,2,1],['qk-mi-hb0',2,8,2,1],['row-sum-hb0',2,8,2,1],['qk-li-hb0',2,8,2,1],['cast-hb0',2,8,2,8],['qk-exp-bf16-hb0',2,8,2,8],['qk-q-tile-hb0',4,8,2,8]];
 for(const [id,ir,ic,or,oc] of canonicalTransforms){
  await p.locator(`[data-csa-ig-node="${id}"]`).evaluate(e=>e.click());await settle();
  const grids=await stage.locator('.tensor-volume').evaluateAll(es=>es.map(e=>[+e.dataset.gridRows,+e.dataset.gridCols]));assert.deepEqual(grids,id==='qk-q-tile-hb0'?[[ir,ic],[or,oc],[or,oc]]:[[ir,ic],[or,oc]]);
  if(id.includes('cast')||id.includes('bf16')){assert.match(await stage.locator('.tensor-volume').nth(0).innerText(),/FP32/);assert.match(await stage.locator('.tensor-volume').nth(1).innerText(),/BF16/);}
  if(id.includes('mi')||id.includes('max')||id.includes('li')||id.includes('sum')){
   await stage.locator('[data-side="input"][data-tensor-tile="7"]').hover();assert.equal(await stage.locator('[data-side="output"].is-corresponding').count(),1);
   await stage.locator('[data-side="output"][data-tensor-tile="1"]').hover();assert.equal(await stage.locator('[data-side="input"].is-corresponding').count(),8);
  }
  if(id==='qk-mi-hb0'&&width===1440&&!embedded)await p.screenshot({path:path.resolve(out,'../graph-restoration/parity-rowmax-2x8-to-2x1-1440.png')});
 }
 const proportional=[];
 const cases=[['q-in','query-slice'],['sparse-blk-oi-hb0-0','partial'],['qk-raw-hb0','qk-matmul'],['qk-oi-hb0','pv-matmul'],['qk-exp-hb0','exponential'],['qk-mi-hb0','rowmax'],['bias-in','bias'],['kv-l1','kv']];
 for(const [id,name] of cases){
  await p.locator(`[data-csa-ig-node="${id}"]`).evaluate(e=>e.click());await settle();
  const pair=await assertScale(stage);await assertCorrespondence(stage);
  const counts={'query-slice':[2],partial:[2],'qk-matmul':[2,2],'pv-matmul':[2,8],rowmax:[2]};
  if(counts[name]){
   const tiling=await assertTiling(stage,{counts:counts[name],visible:['qk-matmul','pv-matmul'].includes(name)});
   const target=stage.locator('.tensor-tile[data-side="output"][data-tensor-tile="1"]').first();await target.hover();
   const lines=await stage.locator('.tensor-correspondence path').count();if(name==='qk-matmul')assert.ok(lines<=4);
   if(!embedded&&(width===1440||name==='qk-matmul'))await p.screenshot({path:path.join(out,`tiling-${name}-${width}.png`)});
   proportional.push({name,tiling,lines});
  }
  if(['qk-matmul','pv-matmul','query-slice','rowmax','bias'].includes(name))await shot(`scale-${name}-1440.png`);
  proportional.push({name,pair});
 }
 await p.locator('[data-csa-ig-node="qk-raw-hb0"]').evaluate(e=>e.click());await settle();
 await assertCorrespondence(stage);
 await stage.locator('[data-tensor-tab="dump"]').click();
 await p.evaluate(()=>PtoCsaTensorStage.registerDump('qk-raw-hb0',{source:'Device import verification',values:Array(640).fill(1.125),golden:Array(640).fill(1)}));
 assert.match(await stage.locator('.tensor-data-origin').innerText(),/Device import verification/);assert.ok(await stage.locator('.tensor-heatmap .is-anomaly').count()===64);
 await stage.locator('[data-tensor-delta="true"]').click();assert.equal(await stage.locator('[data-tensor-cell="0"]').innerText(),'0.13');
 await p.keyboard.press('Escape');await view('pipeline');await p.locator('[data-rt-group="1"]').click();await p.locator('.csa-rt-incore-entry').click();await settle();
 const loop=p.locator('[data-csa-pi-uid^="aic:qk:hb0:k"]');assert.equal(await loop.count(),4);await p.mouse.move(width-4,height-4);await settle();
 const opacity=()=>loop.evaluateAll(es=>es.map(e=>Number(getComputedStyle(e).opacity)));assert.deepEqual(await opacity(),[1,.51,.51,.51]);
 await p.locator('[data-csa-pi-uid="aic:qk:hb0:k2"]').hover();await settle();assert.deepEqual(await opacity(),[1,1,1,1]);
 await p.locator('[data-csa-pi-uid="aic:qk:hb0:k0"]').click();await settle();await split('.viz2-pi-viewport');await shot('tensor-incore-loop-stage-1440.png');
 await stage.locator('[data-tensor-tab="dump"]').click();assert.equal(await stage.locator('[data-tensor-cell]').count(),64);await stage.locator('[data-tensor-trace]').click();assert.equal(await stage.locator('[data-tensor-tab="transform"]').getAttribute('aria-pressed'),'true');
 // Isolated stage exercises every operation, the second HB, trace bounds and flight endpoints.
 await p.evaluate(()=>{const host=document.createElement('div');host.id='tensor-verification-host';host.style.cssText='position:fixed;inset:0;z-index:10000;background:#101010';document.body.append(host);window.tensorVerification=PtoCsaTensorStage.mount(host);});
 const fixture=p.locator('#tensor-verification-host');
 const transforms=[['query','Query',0],['query','Query',1],['partial','Partial H48–63',1],['cache','Cache',0],['gather','Gather',0],['reuse','Shared L1 KV Tile',0],['qk','QK',0],['scores','Scores',0],['scale','Scale',0],['softmax','Softmax',0],['exp','Exp',0],['pv','PV',0],['merge','Merge',0],['bias','Bias',0],['neutral','Neutral',0]];
 const canonical=['q_flat','qk_q_tile','qk_kv','qk_raw','qk_scores','qk_mi','qk_exp','qk_li','qk_exp_bf16','qk_oi','sparse_blk_oi','sparse_blk_mi','sparse_blk_li','ori_kv_flat','cmp_kv_flat','sparse_bias','qk_oi_zero'];
 const audit=[];
 for(const [key,title,hb] of [...transforms,...canonical.map(t=>[t,t,0])]){
  await p.evaluate(({key,title,hb})=>tensorVerification.open({id:(key==='reuse'?'kv-l1':key)+'-verification-'+hb,title,hb}),{key,title,hb});
  const pair=await assertScale(fixture);await assertCorrespondence(fixture);
  if(key==='qk'||key==='qk_raw')assert.deepEqual(pair.map(g=>[g.rows,g.cols,g.cellRows,g.cellCols]),[[2,8,16,64],[2,2,16,64]]);
  if(key==='pv'||key==='qk_oi')assert.deepEqual(pair.map(g=>[g.rows,g.cols,g.cellRows,g.cellCols]),[[2,2,16,64],[2,8,16,64]]);
  if(key==='query'&&hb===1){await fixture.locator('.tensor-tile[data-side="output"][data-tensor-tile="3"]').last().hover();assert.equal(await fixture.locator('.tensor-tile[data-side="input"][data-tensor-tile="19"].is-corresponding').count(),1);}
  if(key==='partial'){await fixture.locator('.tensor-tile[data-side="output"][data-tensor-tile="3"]').last().hover();assert.equal(await fixture.locator('.tensor-tile[data-side="input"][data-tensor-tile="11"].is-corresponding').count(),1);}
  await fixture.locator('[data-tensor-tab="dump"]').click();await fixture.locator('[data-tensor-cell="63"]').hover();await fixture.locator('[data-tensor-trace]').click();
  assert.equal(await fixture.locator('.tensor-tile[data-side="output"].is-corresponding').count(),1);
  audit.push({key,hb,pair});
 }
 await p.evaluate(()=>{tensorVerification.close();document.querySelector('#tensor-verification-host').remove();});
 await p.locator('[data-qp-back]').click();await settle();assert.equal(await p.locator('.csa-qk-pipeline-host').getAttribute('data-level'),'runtime');assert.deepEqual(errors,[]);
 await p.close();return {embedded,viewport:[width,height],geometry,proportional,audit,heatmapTextOverflow:overflow,loops:'flat 1/.51, group hover 1',errors};
}
async function runTiling(browser,embedded,width,height){
 const p=await browser.newPage({viewport:{width,height}}),errors=[],metrics=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto(base+(embedded?'?embed=1':''));await p.waitForFunction(()=>window.PtoCsaExplorer?.getState().open);
 if(embedded)await p.evaluate(()=>postMessage({type:'pto-csa-set-view',view:'graph'},'*'));else await p.locator('[data-csa-tab="graph"]').click();
 await p.waitForTimeout(700);
 for(const [symbol,name,counts] of [['qk_raw','qk-matmul',[2,2]],['qk_oi','pv-matmul',[2,8]],['q_flat','query-slice',[2]],['sparse_blk_oi','partial',[2]],['qk_mi','rowmax',[2]],['qk_li','rowsum',[2]]]){
  await p.locator(`.csa-structure-node[data-canonical-symbol="${symbol}"]`).evaluate(e=>e.click());await p.waitForTimeout(700);
  const stage=p.locator('.csa-tensor-stage:visible'),pair=await assertScale(stage),tiles=await assertTiling(stage,{counts,visible:true});
  await assertCorrespondence(stage);
  await stage.locator('.tensor-tile[data-side="output"][data-tensor-tile="1"]').first().hover();await p.waitForTimeout(30);
  const lines=await stage.locator('.tensor-correspondence path').count();
  if(name==='qk-matmul'){
   assert.equal(lines,2);assert.equal(await stage.locator('.tensor-input-tile.is-active').count(),2);assert.deepEqual(await stage.locator('.tensor-input-tile.is-active').evaluateAll(es=>es.map(e=>e.dataset.tileLabel)),['M0','N1']);
   assert.equal(await p.locator('[role="tooltip"]:visible,.ai-tooltip:visible,[data-tensor-tooltip]:visible').count(),1);
   assert.match(await stage.locator('[data-tensor-tooltip]').innerText(),/行 0…15 · 列 64…127/);
  }
  if(!embedded&&(width===1440||name==='qk-matmul'))await p.screenshot({path:path.join(out,`tiling-${name}-${width}.png`)});
  metrics.push({name,pair,tiles,lines});await stage.locator('[data-tensor-close]').click();await p.waitForTimeout(450);
 }
 assert.deepEqual(errors,[]);await p.close();return {embedded,viewport:[width,height],metrics,errors};
}
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});try{const tiling=[];for(const embedded of [false,true])for(const [w,h] of [[1440,900],[1280,800]])tiling.push(await runTiling(browser,embedded,w,h));fs.writeFileSync(path.join(out,'tiling-verification.json'),JSON.stringify(tiling,null,2));if(process.env.TILING_ONLY){console.log('Tiling: 4 viewport/embed combinations, 24 scenarios passed');return;}const results=[];for(const embedded of [false,true])for(const [w,h] of [[1440,900],[1280,800]]){try{results.push(await run(browser,embedded,w,h));}catch(error){results.push({embedded,viewport:[w,h],error:error.stack});process.exitCode=1;for(const context of browser.contexts())await context.close();}}fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
