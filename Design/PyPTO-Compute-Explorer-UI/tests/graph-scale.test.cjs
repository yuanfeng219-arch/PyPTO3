const {exerciseFocus}=require('./graph-focus-helpers.cjs');
const {assertScale,assertTiling}=require('./tensor-scale-helpers.cjs');
// PLAYWRIGHT_MODULE=/path/to/playwright CHROME_PATH=/path/to/chromium node tests/graph-scale.test.cjs
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve(__dirname,'../screenshots/graph-restoration');
const base=process.env.EXPLORER_URL||'http://127.0.0.1:4173/Design/PyPTO-Compute-Explorer-UI/csa.html';
const settle=p=>p.waitForTimeout(850);
const expectedCore=['Q Tile Slice','qk_q_tile','qk_kv','QK Matmul','qk_raw','Scale + Bias','qk_scores','Row Max','qk_mi','Exponential','qk_exp','Row Sum','qk_li','BF16 Cast','qk_exp_bf16','PV Matmul','qk_oi','H_TILE Partial Store'];
const symbols=scope=>scope.locator('[data-canonical-symbol]').evaluateAll(es=>Object.fromEntries(es.map(e=>[e.dataset.canonicalSymbol,e.dataset.canonicalRole])));
const topology=scope=>scope.locator('[data-canonical-from]').evaluateAll(es=>[...new Set(es.map(e=>e.dataset.canonicalFrom+' → '+e.dataset.canonicalTo))].sort());
async function assertNoOverlap(scope){assert.ok(await scope.locator('[data-csa-ig-node]').evaluateAll(es=>es.every((a,i)=>es.slice(i+1).every(b=>{const r=a.getBoundingClientRect(),s=b.getBoundingClientRect();return r.right<=s.left+.1||s.right<=r.left+.1||r.bottom<=s.top+.1||s.bottom<=r.top+.1;}))));}
async function parity(p,template,templateEdges,width,embedded){
 const host=p.locator('.csa-graph-instance-host');
 const results=[];
 for(const branch of ['valid-window','valid-cmp','invalid'])for(const layout of ['flow','tiers']){
  await host.locator(`[data-csa-ig-preset="${branch}"]`).click();await host.locator(`[data-csa-memory="${layout}"]`).click();await settle(p);
  const actual=await symbols(host),invalid=branch==='invalid';
  const excluded=invalid?Object.keys(template).filter(k=>!['Invalid Block Neutral','qk_oi_zero','sparse_blk_oi','sparse_blk_mi','sparse_blk_li'].includes(k)):
   ['Invalid Block Neutral','qk_oi_zero',...(branch==='valid-window'?['Compressed KV Read','cmp_kv_flat']:['Window KV Read','ori_kv_flat'])];
  const expected=Object.fromEntries(Object.entries(template).filter(([k])=>!excluded.includes(k)));
  assert.deepEqual(actual,expected,`${branch}/${layout} canonical symbol + role parity`);
  if(!invalid)for(const symbol of expectedCore)assert.ok(symbol in actual,symbol);
  const actualEdges=await topology(host),expectedEdges=templateEdges.filter(e=>e.split(' → ').every(n=>n in expected));
  assert.deepEqual(actualEdges,expectedEdges,`${branch}/${layout} topology parity`);
  assert.ok(await host.locator('[data-canonical-from]').evaluateAll(es=>es.every(e=>!e.dataset.fromHb||!e.dataset.toHb||e.dataset.fromHb===e.dataset.toHb)),'no cross-HB data edges');
  await assertNoOverlap(host);
  if(!invalid){
   const counts=await host.locator('[data-csa-ig-node]').evaluateAll(es=>[0,1].map(h=>es.filter(e=>e.dataset.csaIgNode.includes('hb'+h)).length));assert.deepEqual(counts,[23,23]);
   assert.ok(await host.locator('[data-csa-ig-node*="hb1"]').evaluateAll(es=>es.every(e=>Number(getComputedStyle(e).opacity)===.51)));
  }
  if(width===1440&&!embedded&&branch==='valid-cmp')await p.screenshot({path:path.join(out,layout==='flow'?'parity-instance-flow-1440.png':'parity-instance-memory-1440.png')});
  results.push({branch,layout,nodes:Object.keys(actual).length,edges:actualEdges.length,parity:true,overlap:0});
 }
 await host.locator('[data-csa-ig-preset="valid-cmp"]').click();await host.locator('[data-csa-memory="flow"]').click();await settle(p);
 return results;
}
async function run(browser,embedded,width,height){
 const p=await browser.newPage({viewport:{width,height}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto(base+(embedded?'?embed=1':''));await p.waitForFunction(()=>window.PtoCsaExplorer?.getState().open);
 const view=async name=>{if(embedded)await p.evaluate(view=>postMessage({type:'pto-csa-set-view',view},'*'),name);else await p.locator(`[data-csa-tab="${name}"]`).click();await settle(p);};
 await view('graph');
 assert.equal(await p.evaluate(()=>PtoCsaExplorer.getState().graphStage),'sparse/attention/qk-pv');
 const bar=p.locator('[data-csa-graph-scale-bar]');
 const geometry=await bar.evaluate(e=>{
  const r=e.getBoundingClientRect(),h=document.querySelector('.viz2-header').getBoundingClientRect();
  return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,headerBottom:h.bottom,buttons:[...e.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();return {x:r.x,right:r.right,y:r.y,bottom:r.bottom,hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};})};
 });
 assert.ok(await bar.isVisible());assert.ok(geometry.y>=geometry.headerBottom&&geometry.x>=0&&geometry.right<=width);
 assert.ok(geometry.buttons.every(b=>b.hit));assert.ok(geometry.buttons[0].right<=geometry.buttons[1].x);
 const focusResults=await exerciseFocus(p,{width,embedded,out});
 const signatures=[];let parityResults=[];
 for(const scope of ['sparse/attention/qk-pv','all']){
  await p.evaluate(id=>PtoCsaExplorer.selectStage(id),scope);await settle(p);
  assert.equal(await p.locator('[data-csa-graph-scale="structure"]').getAttribute('aria-pressed'),'true');
  assert.ok(await p.locator('.csa-workspace').isVisible());
  const structure=await p.locator('.csa-stage').innerHTML();assert.ok(structure.includes('<svg'));
  const template=scope!=='all'?await symbols(p.locator('.csa-stage')):null,templateEdges=scope!=='all'?await topology(p.locator('.csa-stage')):null;
  if(scope!=='all'){
   for(const symbol of expectedCore)assert.ok(symbol in template,symbol);await assertNoOverlap(p.locator('.csa-stage'));
   const structureHost=p.locator('.csa-canonical-template-host');
   const sourceVocabulary=await p.evaluate(()=>Object.fromEntries(PtoCsaCanonicalQk.nodes.map(n=>[n.name,n.type==='operation'?'OP':'TENSOR'])));
   assert.deepEqual(template,sourceVocabulary,'every canonical source symbol is present once');
   const sourceEdges=await p.evaluate(()=>{const names=new Map(PtoCsaCanonicalQk.nodes.map(n=>[n.id,n.name]));return [...new Set(PtoCsaCanonicalQk.edges.map(e=>names.get(e.s)+' → '+names.get(e.t)))].sort();});
   assert.deepEqual(templateEdges,sourceEdges,'all source edges are preserved');
   const inspected=await structureHost.evaluate(host=>[...host.querySelectorAll('[data-canonical-symbol]')].map(node=>{node.click();const ok=!!host.querySelector('.csa-tensor-stage:not([hidden]) [data-tensor-tile]');host.querySelector('[data-tensor-close]').click();return {symbol:node.dataset.canonicalSymbol,ok};}));
   assert.ok(inspected.every(n=>n.ok),'every Structure OP and Tensor opens its inspector');
   assert.equal(await structureHost.locator('.viz2-instance-node').count(),0,'Structure never uses Instance cards');
   assert.equal(await structureHost.locator('[data-glyph-item="system-op"]').count(),12);
   assert.equal(await structureHost.locator('[data-glyph-item="system-value"]').count(),17);
   assert.equal(await structureHost.locator('[data-structure-loop-layer]').count(),4);
   assert.equal(await structureHost.locator('[data-structure-op-layer]').count(),12);
   assert.equal(await structureHost.locator('.csa-structure-repeat').count(),4);
   assert.equal(await structureHost.locator('.ai-role-tensor .data-tile').count()>100,true);
   assert.equal(await structureHost.locator('[data-canonical-symbol="qk_scores"] .ai-role-outline').getAttribute('stroke'),'#c69b42');
   const order=await structureHost.locator('[data-canonical-symbol]').evaluateAll(es=>Object.fromEntries(es.map(e=>[e.dataset.canonicalSymbol,e.getBoundingClientRect().top])));
   for(const [a,b] of [['QK Matmul','qk_raw'],['qk_raw','Scale + Bias'],['Scale + Bias','qk_scores'],['qk_scores','Row Max'],['BF16 Cast','qk_exp_bf16'],['qk_exp_bf16','PV Matmul']])assert.ok(order[b]>order[a],a+' → '+b+' flows down');
   const counts=await structureHost.locator('[data-canonical-symbol]').evaluateAll(es=>es.map(e=>e.dataset.canonicalSymbol));assert.equal(new Set(counts).size,counts.length,'no unrolled duplicate nodes');
   if(width===1440&&!embedded){
    await p.mouse.move(1400,880);await p.screenshot({path:path.join(out,'structure-ai-infra-1440.png')});
    const pivot=await structureHost.locator('[data-canonical-symbol="Exponential"]').boundingBox();await p.mouse.move(pivot.x+pivot.width/2,pivot.y+pivot.height/2);
    for(let i=0;i<2;i++)await p.mouse.wheel(0,-120);await settle(p);
    await p.mouse.move(1400,880);await p.screenshot({path:path.join(out,'structure-ai-infra-closeup-1440.png')});
    await structureHost.locator('[data-csa-ig-fit]').click();await settle(p);
   }
   const toolbar=await p.locator('.csa-canonical-template-host .viz2-instance-toolbar').boundingBox();assert.ok(toolbar.y>=geometry.bottom,'template toolbar must clear global header and scale controls');
   await p.locator('.csa-stage [data-canonical-symbol="Row Max"]').click();await settle(p);
   const tensor=p.locator('.csa-stage .csa-tensor-stage');await assertScale(tensor);assert.equal(await tensor.locator('[data-side="output"].tensor-volume').getAttribute('data-grid-cols'),'1');
   await p.locator('[data-global-lens="static"]').click();await settle(p);assert.ok(await tensor.isVisible());await tensor.locator('[data-tensor-tab="dump"]').click();assert.equal(await tensor.locator('[data-tensor-cell]').count(),0);
   await p.locator('[data-global-lens="runtime"]').click();await tensor.locator('[data-tensor-close]').click();await settle(p);
  }
  if(scope!=='all'&&width===1440&&!embedded)await p.screenshot({path:path.join(out,'parity-structure-1440.png')});
  await p.locator('[data-csa-graph-scale="instances"]').click();await settle(p);
  assert.equal(await p.evaluate(()=>PtoCsaExplorer.getState().graphScale),'instances');
  // The original All Stages Instance action drills into qk_pv's Work Item graph.
  assert.equal(await p.evaluate(()=>PtoCsaExplorer.getState().graphStage),'sparse/attention/qk-pv');
  assert.ok(await p.locator('.csa-graph-instance-host').isVisible());assert.ok(!await p.locator('.csa-workspace').isVisible());
  assert.ok(await p.locator('[data-csa-ig-node]').count()>20);
  if(scope!=='all')parityResults=await parity(p,template,templateEdges,width,embedded);
  assert.ok(await p.locator('[data-csa-ig-scene] svg').count()>0);
  assert.equal(await p.locator('[data-csa-graph-scale="instances"]').getAttribute('aria-pressed'),'true');
  const instance=await p.locator('[data-csa-ig-scene]').innerHTML();assert.notEqual(instance,structure);
  signatures.push({scope,structureBytes:structure.length,instanceBytes:instance.length,nodes:await p.locator('[data-csa-ig-node]').count()});
  if(scope!=='all'&&width===1440)await p.screenshot({path:path.join(out,embedded?'graph-embed-toggle.png':'graph-instance-1440.png')});
  // A proportional Tensor stage preserves the graph's instance scope.
  await p.locator('[data-csa-ig-node="q-in"]').evaluate(e=>e.click());await settle(p);
  const tensor=p.locator('.csa-tensor-stage:visible');await assertScale(tensor);await assertTiling(tensor,{counts:[2]});
  assert.equal(await tensor.locator('.tensor-tile[data-side="input"]').count(),32);
  assert.equal(await tensor.locator('.tensor-volume[data-side="output"]').count(),2);
  assert.deepEqual(await tensor.locator('.tensor-volume[data-side="output"]').evaluateAll(es=>es.map(e=>e.querySelectorAll('[data-tensor-tile]').length)),[16,16]);
  assert.equal(await p.evaluate(()=>PtoCsaExplorer.getState().graphScale),'instances');
  if(width===1440&&!embedded&&scope!=='all')await p.screenshot({path:path.join(out,'instance-flow-preserved-1440.png')});
  await tensor.locator('[data-tensor-close]').click();await settle(p);
  assert.equal(await tensor.count(),0);
  await p.locator('[data-csa-graph-scale="structure"]').click();await settle(p);
  assert.equal(await p.evaluate(()=>PtoCsaExplorer.getState().graphScale),'structure');
  assert.ok(await p.locator('.csa-workspace').isVisible());assert.ok(!await p.locator('.csa-graph-instance-host').isVisible());
 }
 for(const name of ['assignment','pipeline']){await view(name);assert.ok(!await bar.isVisible());assert.equal(await p.locator('.csa-toolbar:visible').count(),0);}
 assert.deepEqual(errors,[]);await p.close();return {embedded,viewport:[width,height],geometry,signatures,parityResults,focusResults,errors};
}
(async()=>{fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});try{const results=[];for(const embedded of [false,true])for(const [w,h] of [[1440,900],[1280,800]]){try{results.push(await run(browser,embedded,w,h));}catch(error){results.push({embedded,viewport:[w,h],error:error.stack});process.exitCode=1;for(const context of browser.contexts())await context.close();}}fs.writeFileSync(path.join(out,'graph-verification.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
