const {assertFocus,assertFit}=require('./graph-focus-helpers.cjs');
const {assertScale,assertCorrespondence}=require('./tensor-scale-helpers.cjs');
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
  await assertFocus(page.locator('.csa-canonical-template-host'),['QK Matmul','qk_raw']);
  await page.locator('.csa-canonical-template-host [data-tensor-close]').click();await settle(page);
  await page.mouse.move(width-2,2);await assertFit(page.locator('.csa-canonical-template-host'));
  assert.equal(await page.locator('[data-structure-loop-layer]').count(),4);
  await view('pipeline');assert.deepEqual(await geometry(page),runtime);

  await page.locator('[data-global-lens="static"]').click();await settle(page);
  const stat=await geometry(page);
  const alignment={start:Math.abs(runtime.start-stat.start),mean:Math.abs(runtime.mean-stat.mean),
    rowY:Math.max(...runtime.rows.map((y,i)=>Math.abs(y-stat.rows[i]))),cp:Math.abs(runtime.cp-stat.cp)};
  assert.deepEqual(alignment,{start:0,mean:0,rowY:0,cp:0});
  const prefix=`${embedded?'embed':'standalone'}-${width}`;
  const snapshots=[];
  async function screenshot(name){const file=`${prefix}-${name}.png`;await page.mouse.move(width-8,height-8);await page.screenshot({path:path.join(out,file)});snapshots.push(file);}
  for(const lens of ['runtime','static']) {
    await page.locator(`[data-global-lens="${lens}"]`).click();await settle(page);
    assert.equal(await page.locator('.csa-rt-stat-tasks').evaluateAll(es=>es.filter(e=>/^\d+ tasks$/.test(e.textContent)).length),24);
    await screenshot(`${lens}-before`);
    await page.locator('[data-rt-group="1"]').click();await settle(page);
    assert.equal(await page.locator('[data-rt-group="1"] .csa-rt-sublane').count(),3);
    const lane=await page.locator('[data-rt-group="1"]').getAttribute('data-rt-lane');
    const before=await page.evaluate(()=>({focus:PtoCsaExplorer.getState().focus,sort:document.querySelector('.csa-rt-shell').dataset.sort,expanded:[...document.querySelectorAll('[data-rt-expanded="true"]')].map(e=>e.dataset.rtGroup),scroll:document.querySelector('.csa-rt-rows').scrollTop}));
    await screenshot(`${lens}-expanded`);
    await page.locator('.csa-rt-incore-entry').click();await settle(page);
    assert.equal(await page.locator('.csa-qk-pipeline-host').getAttribute('data-level'),'item');
    assert.equal(await page.evaluate(()=>PtoCsaExplorer.getState().focus.laneId),Number(lane));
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
    await screenshot(`${lens}-incore`);
    for(const id of ['aic:qk:hb0:k0','aic:pv:hb0:k0']){
      await page.locator(`[data-csa-pi-uid="${id}"]`).evaluate(e=>e.click());await settle(page);
      const tensor=page.locator('.csa-tensor-stage:visible');await assertScale(tensor);await assertCorrespondence(tensor);
      await tensor.locator('[data-tensor-close]').click();await settle(page);
    }
    // Exercise item stepping, then both available overview-return controls.
    await page.locator('.csa-qp-item-stepper [data-qp-next]').click();await settle(page);
    await page.locator(lens==='runtime'?'[data-qp-back]':'[data-qp-scale="runtime"]').click();await settle(page);
    assert.equal(await page.locator('.csa-qk-pipeline-host').getAttribute('data-level'),'runtime');
    const after=await page.evaluate(()=>({focus:PtoCsaExplorer.getState().focus,sort:document.querySelector('.csa-rt-shell').dataset.sort,expanded:[...document.querySelectorAll('[data-rt-expanded="true"]')].map(e=>e.dataset.rtGroup),scroll:document.querySelector('.csa-rt-rows').scrollTop}));
    assert.deepEqual(after,before);
    assert.equal(await page.locator('.csa-rt-inspector:visible').count(),0);
    await screenshot(`${lens}-back`);
    await page.locator('[data-rt-group="1"]').click();await settle(page);
  }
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
    for(const embedded of [false,true])for(const [w,h] of [[1440,900],[1280,800]])results.push(await run(browser,embedded,w,h));
    fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(results,null,2));
    console.log(JSON.stringify(results,null,2));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
