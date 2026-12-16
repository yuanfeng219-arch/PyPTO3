const {assertFocus,assertFit}=require('./graph-focus-helpers.cjs');
const {assertScale,assertCorrespondence,assertTiling}=require('./tensor-scale-helpers.cjs');
// PLAYWRIGHT_MODULE=/path/to/playwright node tests/pipeline-incore.test.cjs
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const out = path.resolve(__dirname, '../screenshots/incore-restoration');
const base = process.env.EXPLORER_URL || 'http://127.0.0.1:4173/Design/PyPTO-Compute-Explorer-UI/csa.html';
const settle = page => page.waitForTimeout(850);
async function geometry(page) {
  return page.evaluate(() => {
    const box = s => document.querySelector(s).getBoundingClientRect();
    return {start:box('[data-rt-qk-start]').x, mean:box('.csa-rt-static-line').x,
      rows:[...document.querySelectorAll('.csa-rt-row')].map(e=>e.getBoundingClientRect().y),
      cp:box('.csa-rt-cp-strip').height};
  });
}
async function run(browser, embedded, width, height) {
  const page = await browser.newPage({ viewport:{width,height}, deviceScaleFactor:1 });
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(base + (embedded ? '?embed=1' : ''));
  await page.waitForFunction(()=>window.PtoCsaExplorer?.getState().open);
  // The embedded document's tabs are intentionally owned by its host.
  const view = async name => {
    if(embedded)await page.evaluate(view=>window.postMessage({type:'pto-csa-set-view',view},'*'),name);
    else await page.locator(`[data-csa-tab="${name}"]`).click();
    await settle(page);
  };
  await view('pipeline');
  assert.equal(await page.locator('.csa-rt-row').count(),24);
  const runtime=await geometry(page);
  // Visiting the restored Structure graph must not disturb Pipeline layout or lens state.
  await view('graph');assert.equal(await page.locator('.csa-structure-node').count(),29);
  await page.locator('.csa-structure-node[data-canonical-symbol="QK Matmul"]').click();await settle(page);
  // At 1280 the camera fits the input and operation. The output stays visible outside the fit set.
  const graphFocus=await assertFocus(page.locator('.csa-canonical-template-host'),['QK Matmul',width===1280?'qk_q_tile':'qk_raw']);
  assert.ok(graphFocus.related.some(n=>n.symbol==='qk_raw'&&n.visible),'QK output remains visible');
  await page.locator('.csa-canonical-template-host [data-tensor-close]').click();await settle(page);
  await page.mouse.move(width-2,2);await assertFit(page.locator('.csa-canonical-template-host'));
  assert.equal(await page.locator('[data-structure-loop-layer]').count(),4);
  await view('pipeline');assert.deepEqual(await geometry(page),runtime);

  await page.locator('[data-global-lens="static"]').click();await settle(page);
  const stat=await geometry(page);
  const alignment={start:Math.abs(runtime.start-stat.start),mean:Math.abs(runtime.mean-stat.mean),
    rowY:Math.max(...runtime.rows.map((y,i)=>Math.abs(y-stat.rows[i]))),cp:Math.abs(runtime.cp-stat.cp)};
  assert.deepEqual(alignment,{start:0,mean:0,rowY:0,cp:0});
  const snapshots=[];
  async function screenshot(name){
    if(width!==1440 || (embedded && name!=='static-pipeline-entered-incore-structure'))return;
    const file=(embedded?'embed-static-entered-incore-structure':name)+'-1440.png';
    await page.mouse.move(width-8,height-8);
    await page.screenshot({path:path.join(out,file)});
    snapshots.push(file);
  }
  const overview=()=>page.evaluate(()=>({
    focus:PtoCsaExplorer.getState().focus,sort:document.querySelector('.csa-rt-shell').dataset.sort,
    expanded:[...document.querySelectorAll('[data-rt-expanded="true"]')].map(e=>e.dataset.rtGroup),
    scroll:document.querySelector('.csa-rt-rows').scrollTop,
    group:document.querySelector('[data-rt-incore-panel]').dataset.rtOpenInstance
  }));
  async function checkLens(lens){
    assert.equal(await page.evaluate(()=>PtoCsaExplorer.getState().analysisLens),lens);
    assert.equal(await page.locator('[data-global-lens][aria-pressed="true"]:visible').getAttribute('data-global-lens'),lens);
  }
  async function checkItem(scale){
    assert.equal(await page.locator('[data-global-lens]:visible, button[data-qp-scale]:visible').count(),0);
    assert.equal(await page.evaluate(()=>PtoCsaExplorer.getState().pipelineScale),scale);
    assert.equal(await page.locator('[data-global-incore-scale][aria-pressed="true"]:visible').getAttribute('data-global-incore-scale'),scale);
    assert.equal(await page.locator('.csa-qp-incore-host:visible').count(),scale==='runtime'?1:0);
    if(scale==='structure'){
      assert.ok(await page.locator('.csa-qp-stage:visible [data-qp-operation]').count()>0);
      assert.equal(await page.locator('.csa-qp-instance-host:visible, [data-csa-pi-uid], .csa-tensor-stage:visible').count(),0);
      assert.doesNotMatch(await page.locator('.csa-qp-shell').innerText(),/Data Dump|\d\s*(?:µs|μs|us|ms)\b/i);
    }else if(scale==='instances')assert.ok(await page.locator('[data-csa-pi-uid]:visible').count()>20);
  }
  for(const lens of ['runtime','static']) {
    await page.locator(`[data-global-lens="${lens}"]`).click();await settle(page);
    assert.equal(await page.locator('.csa-rt-stat-tasks').evaluateAll(es=>es.filter(e=>/^\d+ tasks$/.test(e.textContent)).length),24);
    await page.locator('.csa-rt-inline-sort [data-rt-sort="group"]').click();
    if(lens==='runtime')for(const g of [2,3,4,5,6]){await page.locator(`[data-rt-group="${g}"]`).click();await page.waitForTimeout(300);}
    await page.locator('[data-rt-group="1"]').click();await settle(page);
    assert.equal(await page.locator('[data-rt-group="1"] + .csa-rt-incore-panel .csa-rt-incore-rail').count(),9);
    assert.equal(await page.locator('[data-rt-group="1"].is-single-track .csa-rt-sc-bar').count(),1);
    const lane=await page.locator('[data-rt-group="1"]').getAttribute('data-rt-lane');
    await page.locator('.csa-rt-rows').evaluate(el=>el.scrollTop=36);
    const before=await overview();
    assert.equal(before.sort,'group');
    assert.equal(before.group,'1');
    assert.ok(before.scroll>0 && before.expanded.length>1,JSON.stringify(before));
    if(lens==='static')await screenshot('static-pipeline-before-incore');
    await page.locator('[data-rt-group="1"] + .csa-rt-incore-panel').click();await settle(page);
    assert.equal(await page.locator('.csa-qk-pipeline-host').getAttribute('data-level'),'item');
    assert.equal(await page.evaluate(()=>PtoCsaExplorer.getState().focus.laneId),Number(lane));
    await checkItem(lens==='static'?'structure':'runtime');
    await screenshot(lens==='static'?'static-pipeline-entered-incore-structure':'runtime-pipeline-entered-incore');
    if(lens==='runtime'){
      await page.locator('[data-global-incore-scale="instances"]').click();await settle(page);
      await checkItem('instances');
      assert.ok(await page.locator('[data-csa-pi-uid]').count()>20);
      assert.ok(await page.locator('.viz2-pi-summary').innerText().then(t=>t.includes('Work Item')));
      const bounds=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect().toJSON();
        return {header:rect('.csa-explorer > .viz2-header'),nav:rect('.csa-qp-unit-nav'),top:rect('.csa-qp-item-top'),viewport:rect('.viz2-pi-viewport'),events:[...document.querySelectorAll('[data-csa-pi-uid]')].map(e=>e.getBoundingClientRect().toJSON())};
      });
      assert.ok(bounds.nav.top>=bounds.header.bottom && bounds.nav.bottom<=bounds.top.top,'navigation overlaps header or item toolbar');
      assert.ok(bounds.top.bottom<=bounds.viewport.top,'toolbar overlaps canvas');
      assert.ok(bounds.viewport.bottom<=height && bounds.viewport.left>=0 && bounds.viewport.right<=width);
      assert.ok(bounds.events.every(e=>e.left>=bounds.viewport.left-1&&e.right<=bounds.viewport.right+1&&e.top>=bounds.viewport.top-1&&e.bottom<=bounds.viewport.bottom+1),'fitted event clipped');
      for(let i=0;i<bounds.events.length;i++)for(let j=i+1;j<bounds.events.length;j++){
        const a=bounds.events[i],b=bounds.events[j];
        assert.ok(a.right<=b.left+.5||b.right<=a.left+.5||a.bottom<=b.top+.5||b.bottom<=a.top+.5,'event overlap');
      }
      for(const id of ['aic:qk:hb0:k0','aic:pv:hb0:k0']){
        await page.locator(`[data-csa-pi-uid="${id}"]`).evaluate(e=>e.click());await settle(page);
        const tensor=page.locator('.csa-tensor-stage:visible');await assertScale(tensor);await assertCorrespondence(tensor);await assertTiling(tensor,{counts:id.includes(':qk:')?[2,2]:[2,8],visible:true});
        await tensor.locator('[data-tensor-close]').click();await settle(page);
      }
      await page.locator('.csa-qp-item-stepper [data-qp-next]').click();await settle(page);
    }else{
      for(const next of ['instances','structure','runtime']){
        await page.locator(`[data-global-incore-scale="${next}"]`).click();await settle(page);
        await checkItem(next);
      }
    }
    await page.locator('[data-qp-back]').click();await settle(page);
    assert.equal(await page.locator('.csa-qk-pipeline-host').getAttribute('data-level'),'runtime');
    await checkLens(lens);
    assert.equal(await page.locator('.csa-rt-shell').evaluate(el=>el.classList.contains('is-static-lens')),lens==='static');
    assert.deepEqual(await overview(),before);
    assert.equal(await page.locator('.csa-rt-inspector:visible').count(),0);
    if(lens==='static')await screenshot('static-pipeline-back-from-incore');
    await page.locator('[data-rt-group="1"]').click();await settle(page);
  }
  // Collapse the remaining expanded groups so the morph starts with all 24 single lanes.
  for(const g of [2,3,4,5,6]){
    const row=page.locator(`[data-rt-group="${g}"]`);
    await row.click();
    await row.click();
  }
  await settle(page);
  await view('assignment');
  // Real pointer scrubbing in standalone; host messages drive the same embedded engine.
  const barState=()=>page.locator('.csa-morph-stage [data-morph-role="lane-sc-bar"]').evaluateAll(es=>es.map(e=>{
    const sel=`[data-morph-role="lane-sc-bar"][data-morph-lane="${e.dataset.morphLane}"]`;
    const r=e=>{const b=e.getBoundingClientRect();return {x:b.x,w:b.width}};
    return {ghost:r(e),src:r(document.querySelector('[data-scrub-layer="from"] '+sel)),dst:r(document.querySelector('[data-scrub-layer="to"] '+sel))};
  }));
  const track=page.locator('.p9-morph-path[data-path="pipeline"] .p9-morph-track');
  let box;
  async function start(fromView,toView){
    if(embedded)await page.evaluate(v=>window.postMessage({type:'csa:scrub-begin',...v},'*'),{fromView,toView});
    else {box=await track.boundingBox();await page.mouse.move(box.x+(fromView==='assignment'?1:box.width-1),box.y+box.height/2);await page.mouse.down();}
  }
  async function scrub(t,reverse=false){
    if(embedded)await page.evaluate(t=>window.postMessage({type:'csa:scrub-update',t},'*'),t);
    else await page.mouse.move(box.x+box.width*(reverse?1-t:t),box.y+box.height/2,{steps:6});
    await page.waitForTimeout(80);
  }
  async function end(view){
    if(embedded)await page.evaluate(commitTargetView=>window.postMessage({type:'csa:scrub-end',commitTargetView},'*'),view);
    else await page.mouse.up();
    await settle(page);
    assert.equal(await page.evaluate(()=>PtoCsaExplorer.getState().tab),view);
    assert.equal(await page.locator('.csa-morph-stage,[data-scrub-layer]').count(),0);
  }
  await start('assignment','pipeline');await scrub(.5);
  let bars=await barState();assert.equal(bars.length,24);
  assert.ok(bars.every(b=>Math.abs(b.ghost.x-b.dst.x)<.2&&Math.abs(b.ghost.w-b.src.w)<.2),'first morph phase');
  await scrub(.85);bars=await barState();assert.ok(bars.every(b=>Math.abs(b.ghost.x-b.dst.x)<.2),'second morph phase');await end('pipeline');
  await start('pipeline','assignment');await scrub(.45,true);bars=await barState();assert.equal(bars.length,24);
  assert.ok(bars.every(b=>Math.abs(b.ghost.x-b.src.x)<2),'reverse contraction anchor');
  await scrub(.85,true);await end('assignment');
  await view('graph');
  assert.equal(await page.evaluate(()=>PtoCsaExplorer.getState().graphStage),'sparse/attention/qk-pv');
  const canonical=await page.locator('.csa-stage [data-canonical-symbol]').evaluateAll(es=>Object.fromEntries(es.map(e=>[e.dataset.canonicalSymbol,e.dataset.canonicalRole])));
  assert.equal(canonical['Row Max'],'OP');assert.equal(canonical.qk_mi,'TENSOR');assert.equal(canonical['BF16 Cast'],'OP');assert.equal(canonical.qk_exp_bf16,'TENSOR');
  assert.equal(errors.length,0,errors.join('\n'));
  await page.close();
  return {embedded,viewport:[width,height],alignment,drilldown:['runtime','static'],mappedGroup:1,logicalLane:8,morph:'two-stage, bidirectional',errors,snapshots};
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const results=[];
    await Promise.all([false,true].flatMap(embedded=>[[1440,900],[1280,800]].map(async ([w,h])=>{
      try{results.push(await run(browser,embedded,w,h));}
      catch(error){results.push({embedded,viewport:[w,h],error:error.stack});process.exitCode=1;}
    })));
    fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(results,null,2));
    console.log(JSON.stringify(results,null,2));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
