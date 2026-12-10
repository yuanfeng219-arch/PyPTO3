// Run against the repository's HTTP preview with Playwright installed.
const { chromium } = require('playwright');
const path = require('node:path');
const assert=require('node:assert/strict');
const preview = process.argv[2] || 'http://127.0.0.1:8908/';
const screenshots = process.env.PASS_REVIEW_SCREENSHOTS;
const base = new URL('Design/pass-object-inspector/', preview).href;
const url=base+'pass-unified-optimized.html';
const print = (key, value) => console.log(key, JSON.stringify(value));
(async()=>{
 const b=await chromium.launch();
 try {
  for(const [width,height] of [[1440,900],[1280,720]]) {
   const page=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
   const errors=[];
   page.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.stack);});
   page.on('response',r=>{if(r.status()>=400){errors.push(r.status()+' '+r.url()); console.log('http error',r.status(),r.url());}});
   page.setDefaultTimeout(3500);
   const loc=s=>page.locator(s);
   const node=id=>loc(`[data-node-id="${id}"]`);
   const click=s=>loc(s).click();
   const transform=()=>loc('#puViewport').evaluate(e=>e.style.transform);
   const pass=()=>loc('#focusPassNum').innerText();
   const inspector=()=>loc('#puInspBody').innerText();
   await page.goto(url);
   await node('op.qk').waitFor();
   assert.equal(await pass(),'P36');
   assert.equal(await loc('#puPassGuide').count(),0);
   assert.equal(await loc('#puGuideNumber').count(),0);
   const glass = loc('.pu-scenes');
   await page.waitForFunction(() => {
    const filter = getComputedStyle(document.querySelector('.pu-scenes')).backdropFilter;
    const id = filter.match(/#([^")]+)/)?.[1];
    return id && document.getElementById(id)?.querySelector('feDisplacementMap');
   });
   assert.match(await glass.locator('.liquid-b-shine').evaluate(e=>e.style.backgroundImage), /data:image/);
   assert.equal(await glass.evaluate(e=>getComputedStyle(e).backgroundColor), 'rgba(255, 255, 255, 0.05)');
   assert.equal(await loc('#puParamsToggle').count(), 0);
   assert.equal(await loc('#puParamsRail').evaluate(e=>getComputedStyle(e).backdropFilter), 'none');
   assert.equal(await loc('#puParamsRail').evaluate(e=>getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)');
   const scenes=await glass.boundingBox(), bar=await loc('.pu-pass-rail').boundingBox();
   assert.ok(scenes.x < 32 && scenes.y > height-80 && scenes.x+scenes.width < bar.x);
   assert.ok(Math.abs(bar.x+bar.width/2-width/2)<1);
   assert.equal(await loc('.pu-pass-caption #puIrDrawerToggle').innerText(),'对照');
   assert.equal(await loc('.pu-pass-rail').evaluate(e=>getComputedStyle(e).backdropFilter),'none');
   assert.equal(await loc('.pu-pass-rail').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');
   assert.equal(await loc('#puRailMarks [aria-current="step"]').innerText(),'P36');
   assert.deepEqual(await loc('.pu-pass-numbers button').allTextContents(), Array.from({length:52},(_,i)=>'P'+String(i).padStart(2,'0')));
   await loc('.pu-rail-phase').filter({hasText:'内存'}).click();
   assert.equal(await pass(),'P32');
   await loc('.pu-pass-numbers').getByRole('button',{name:'P36',exact:true}).click();
   assert.equal(await pass(),'P36');
   if(screenshots && width===1440){
    const tag=await loc('.pu-pass-caption').boundingBox();
    await page.mouse.move(10,10);
    await page.screenshot({path:path.join(screenshots,'pypto-pass-numbered-marker.png'),clip:{x:bar.x-2,y:Math.floor(tag.y-6),width:bar.width+4,height:Math.ceil(bar.y+bar.height-tag.y+8)}});
   }
   assert.equal(await loc('#puParamsRail').isVisible(),true);
   await page.mouse.click(10,100);
   assert.equal(await loc('#puParamsRail').isVisible(),true);
   assert.ok((await loc('#puParamsRail').boundingBox()).x < 60);
   await page.keyboard.press('Escape');
   assert.equal(await loc('#puParamsRail').isVisible(),true);
   const q = node('value.q');
   assert.ok(await q.locator('[data-tensor-variant="tensor"] .data-tile').count() > 0);
   assert.ok(await node('value.kv-cache').locator('[data-tensor-variant="kv-cache"] circle').count() > 0);
   await q.focus();
   await page.keyboard.press('Enter');
   assert.match(await inspector(), /value.q[\s\S]+T_HEADS × 512[\s\S]+BF16/);
   assert.equal(await q.locator('.data-tile').first().evaluate(e=>getComputedStyle(e).fill), 'rgb(255, 255, 255)');
   await click('#puInspClose');
   await node('op.qk').click();
   const beforeHeight = await loc('[data-node-id="scope.qk-pv"]').evaluate(e => e.offsetHeight);
   await click('#puIrDrawerToggle');
   const compactHeight = await loc('[data-node-id="scope.qk-pv"]').evaluate(e => e.offsetHeight);
   assert.ok(compactHeight < beforeHeight);
   await click('#puZoomFit');
   try { await loc('#puIrCode .is-match').first().waitFor(); } catch(e) { console.log('IR state',await loc('#puIrTitle').innerText(),(await loc('#puIrCode').innerText()).slice(0,400)); throw e; }
   const fillCards=loc('#puIrMeta .pu-ir-metric-card, #puIrMeta .pu-ir-chip');
   assert.ok(await fillCards.count()>=5);
   assert.ok(await fillCards.evaluateAll(nodes=>nodes.every(el=>{
    const css=getComputedStyle(el);
    return css.borderTopWidth==='0px' && css.backgroundColor!=='rgba(0, 0, 0, 0)';
   })));
   const bounds=await page.evaluate(()=>{
    const q=s=>document.querySelector(s).getBoundingClientRect();
    const inspector=q('#puInspector'), rail=q('.pu-pass-rail'), zoom=q('.pu-zoom-tools'), drawer=q('#puIrDrawer'), params=q('#puParamsRail');
    const intersect=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    return {
     unsafe:[...document.querySelectorAll('.pu-node.is-interactive:not(.is-exiting)')].filter(n=>{
      const r=n.getBoundingClientRect();
      return r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||[inspector,rail,zoom,drawer,params].some(a=>intersect(r,a));
     }).map(n=>n.dataset.nodeId),
     hudOverlap:[rail,zoom,drawer].some(a=>intersect(inspector,a))||intersect(rail,zoom),
     fit:document.querySelector('#puZoomReadout').textContent,
     selection:document.querySelector('[data-node-id="op.qk"]').getAttribute('aria-pressed'),
    };
   });
   print(width+' Fit',bounds);
   assert.deepEqual(bounds.unsafe,[]);
   assert.equal(bounds.hudOverlap,false);
   assert.equal(bounds.selection,'true');
   if (screenshots) await page.screenshot({path: path.join(screenshots, `pypto-pass-optimized-${width}.png`)});
   if(screenshots && width===1440){
    await loc('#puIrResizeHandle').focus();
    for(let i=0;i<7;i++) await page.keyboard.press('ArrowUp');
    await loc('#puIrMeta').screenshot({path:path.join(screenshots,'pypto-ir-fill-cards.png')});
    for(let i=0;i<7;i++) await page.keyboard.press('ArrowDown');
   }
   await click('#puIrModeBtn');await loc('.pu-ir-uni-row').first().waitFor();
   await click('#puIrChangesBtn');await loc('.pu-ir-hunk-sep').first().waitFor();
   const camera=await transform();
   await click('#puInspClose');
   assert.equal(await node('op.qk').getAttribute('aria-pressed'),'true');
   assert.equal(await transform(),camera);
   await click('#puInspectSelection');
   assert.match(await inspector(),/op.qk/);
   await click('#puIrCloseBtn');
   assert.equal(await loc('[data-node-id="scope.qk-pv"]').evaluate(e => e.offsetHeight), beforeHeight);
   if(width===1440){
    await click('#puInspClose');
    await click('#puTaskToggle');
    assert.ok(await node('task.qk-pv').isVisible());
    await click('#puIsaToggle');
    assert.equal(await pass(),'P51');
    await node('isa.matmul').click();
    await loc('#puIrCode .is-match').first().waitFor();
    const pto=await loc('#puIrCode .is-match .pu-ir-ln').allTextContents();
    assert.deepEqual(pto.map(Number),[250,252,256,258,283,285,289,291]);
    await click('[data-ir-tab="cpp"]');
    await loc('#puIrTitle').filter({hasText:'qk_pv.cpp'}).waitFor();
    await loc('#puIrCode .is-match').first().waitFor();
    const cpp=await loc('#puIrCode .is-match .pu-ir-ln').allTextContents();
    assert.deepEqual(cpp.map(Number),[487,490,497,500,579,582,589,592]);
    if (screenshots) await page.screenshot({path: path.join(screenshots, 'pypto-pass-optimized-isa.png')});
    await click('[data-ir-tab="ir"]');
    await loc('#puIrCode .is-match').first().waitFor();
    assert.match(await loc('#puIrMeta').innerText(), /QKᵀ[\s\S]+符号匹配/);
    await click('#puZoomFit');
    const acrossPasses=await transform();
    await loc('#puPassScrub').focus();
    await page.keyboard.press('Home');
    assert.equal(await pass(),'P00');
    const automaticFit=await transform();
    assert.notEqual(automaticFit,acrossPasses);
    await click('#puZoomFit');
    assert.equal(await transform(),automaticFit);
    assert.equal(await loc('.pu-pass-caption').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
    await loc('#puPassScrub').focus();
    assert.equal(await node('op.qk').getAttribute('aria-pressed'),'true');
    assert.match(await inspector(),/isa.matmul → op.qk/);
    await loc('#puIrCode .is-match').first().waitFor();
    await page.keyboard.press('ArrowRight');
    assert.equal(await pass(),'P01');
    await click('#puIsaToggle');
    assert.equal(await pass(),'P51');
    assert.equal(await node('isa.matmul').getAttribute('aria-pressed'),'true');
    await page.goto(url+'?pass=36');
    await node('op.qk').waitFor();
    await click('#puDpBandToggle');
    await loc('#puMemBandLayer .pu-mem-band').filter({hasText:'编排节拍'}).waitFor();
    assert.match(await loc('#puMemBandLayer').innerText(),/AIC · Cube[\s\S]+GM Pipe Slots[\s\S]+AIV · Vector/);
    const scrub=loc('#puPassScrub'), track=await scrub.boundingBox();
    const milestone=loc('#puRailMarks button');
    await milestone.nth(1).click();
    assert.equal(await pass(),'P23');
    assert.equal(await scrub.inputValue(),'1');
    await milestone.last().click();
    await click('#puPlayBtn');
    assert.equal(await pass(),'P00');
    await page.mouse.move(track.x+7,track.y+track.height/2);
    await page.mouse.down();
    await page.mouse.move(track.x+track.width/2,track.y+track.height/2,{steps:6});
    assert.equal(await pass(),'P25');
    assert.equal(await loc('#puRailMarks [aria-current="step"]').innerText(),'P25');
    assert.equal(await loc('#puPlayBtn').getAttribute('aria-pressed'),'false');
    await page.mouse.move(track.x+track.width-2,track.y+track.height/2,{steps:6});
    await page.mouse.up();
    assert.equal(await pass(),'P36');
    const slots = loc('.pu-schedule-event.is-transfer');
    assert.equal(await slots.count(), 4);
    assert.equal(await slots.locator('.pu-event-port').count(), 8);
    const outbound = loc('[data-dp-block-id="dp.c2v1"]');
    const inbound = loc('[data-dp-block-id="dp.v2c0"]');
    assert.equal(await outbound.locator('.pu-slot-stamp').innerText(), 'S1');
    assert.equal(await inbound.locator('.pu-slot-stamp').innerText(), 'S0');
    assert.ok((await inbound.locator('.port-in').boundingBox()).x < (await inbound.locator('.port-out').boundingBox()).x);
    const first = await inbound.boundingBox();
    const second = await outbound.boundingBox();
    assert.ok(second.y > first.y + first.height);
    await outbound.click();
    assert.equal(await outbound.getAttribute('aria-pressed'),'true');
    assert.equal(await loc('[data-dp-block-id="dp.c2v0"]').getAttribute('aria-pressed'),'false');
    assert.match(await inspector(), /handoff.c2v-push/);
    await click('#puInspClose');
    await click('#puMemBandToggle');
    assert.equal(await loc('#puDpBandToggle').getAttribute('aria-pressed'),'false');
    assert.ok(await loc('.pu-mem-tier, .pu-mem-ceiling').evaluateAll(es=>es.every(el=>{
      const css=getComputedStyle(el);
      return css.borderTopWidth==='0px' && css.borderBottomWidth==='0px';
    })));
    const memoryBlocks = loc('.pu-mem-block');
    assert.ok(await memoryBlocks.evaluateAll(blocks=>blocks.every(el=>{
      const tier=el.closest('.pu-mem-tier');
      const color=tier.querySelector('.pu-mem-axis-row').style.getPropertyValue('--tier-accent').trim();
      const cells=[...el.querySelectorAll('.data-tile,circle')];
      return cells.length && cells.every(c=>c.getAttribute('fill')===color) && new Set(cells.map(c=>c.getAttribute('y')||c.getAttribute('cy'))).size===3;
    })));
    assert.equal(await memoryBlocks.count(), await memoryBlocks.locator('.ai-role-tensor').count());
    const bias = loc('[data-mem-block-id="lv.v_st"]');
    assert.match(await bias.locator('svg').getAttribute('aria-label'), /bias·mi·li @32K/);
    assert.equal(await bias.locator('.ai-role-outline').getAttribute('fill-opacity'), '.75');
    assert.ok(await bias.locator('.data-tile').count());
    assert.ok(await loc('[data-mem-block-id="lv.d_kv"] [data-tensor-variant="kv-cache"] circle').count());
    const mem=loc('[data-mem-block-id="lv.a0"]');
    await mem.click();
    assert.match(await inspector(),/静态生命周期[\s\S]+3–4.1/);
    assert.match(await inspector(),/0 KiB · 0 B/);
    print('Memory inspector',(await inspector()).slice(0,270));
    const unlinked = loc('.pu-mem-block[data-mem-node=""]').first();
    const localId = await unlinked.getAttribute('data-mem-block-id');
    await unlinked.focus();
    await page.keyboard.press('Enter');
    assert.ok((await inspector()).includes(localId));
    print('ISA match lines',{pto,cpp});
   }
   assert.deepEqual(errors,[]);
   await page.close();
  }
  const zoomPage=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
  await zoomPage.goto(url);
  const op=zoomPage.locator('[data-node-id="op.qk"]');
  await op.waitFor();
  const sample=()=>op.evaluate(el=>{
    const face=el.getBoundingClientRect(),icon=el.querySelector('.op-mark').getBoundingClientRect();
    const edge=document.querySelector('[data-edge-id="data.qk-c2v-push"]');
    const from=edge.getPointAtLength(0).matrixTransform(edge.getScreenCTM());
    return {ratio:face.width/face.height,opacity:Number(getComputedStyle(el.querySelector('strong')).opacity),
      iconOffset:Math.abs(icon.x+icon.width/2-face.x-face.width/2),edgeGap:Math.abs(from.x-face.right)};
  });
  await zoomPage.mouse.move(630,260);
  while(parseInt(await zoomPage.locator('#puZoomReadout').innerText())>37){
    await zoomPage.mouse.wheel(0,90); await zoomPage.waitForTimeout(75);
  }
  await zoomPage.waitForFunction(()=>document.querySelector('#puViewport').style.getPropertyValue('--op-detail')==='0');
  const compact=await sample();
  print('OP Fit',{zoom:await zoomPage.locator('#puZoomReadout').innerText(),...compact});
  assert.ok(Math.abs(compact.ratio-2)<.02 && compact.opacity===0 && compact.iconOffset<1 && compact.edgeGap<1);
  if(screenshots) await zoomPage.screenshot({path:path.join(screenshots,'pypto-pass-compact-graph.png')});
  const camera=()=>zoomPage.locator('#puViewport').evaluate(el=>{
    const m=new DOMMatrix(getComputedStyle(el).transform);
    return {s:m.a,x:m.e,y:m.f};
  });
  const wheelAt={x:640,y:260};
  await zoomPage.mouse.move(wheelAt.x,wheelAt.y);
  const wheelStart=await camera();
  let prev=wheelStart;
  for(const delta of [-60,-8,-2,-1,1,3,12,60]){
    await zoomPage.mouse.wheel(0,delta);
    await zoomPage.waitForFunction(old=>new DOMMatrix(getComputedStyle(document.querySelector('#puViewport')).transform).a!==old,prev.s);
    const curr=await camera();
    assert.equal(Math.sign(curr.s-prev.s),-Math.sign(delta));
    for (const coord of ['x','y']) assert.ok(Math.abs((wheelAt[coord]-curr[coord])/curr.s-(wheelAt[coord]-wheelStart[coord])/wheelStart.s)<.03);
    prev=curr;
  }
  await zoomPage.mouse.wheel(48,0);
  await zoomPage.waitForTimeout(180);
  assert.deepEqual(await camera(),prev);
  const midpoint=await op.boundingBox();
  await zoomPage.mouse.move(midpoint.x+midpoint.width/2,midpoint.y+midpoint.height/2);
  let checkedBelowThreshold=false;
  for (let n=0;n<40;n++){
    await zoomPage.mouse.wheel(0,-12);
    await zoomPage.waitForTimeout(240);
    const sampleNow=await sample();
    assert.ok(sampleNow.edgeGap<1);

    const pct=parseInt(await zoomPage.locator('#puZoomReadout').innerText());
    if(pct>=40) { assert.equal(sampleNow.opacity,1); break; }
    assert.ok(Math.abs(sampleNow.ratio-2)<.02 && sampleNow.opacity===0);
    checkedBelowThreshold=true;
  }
  const full=await sample();
  assert.ok(checkedBelowThreshold && full.ratio>compact.ratio && full.opacity===1 && full.edgeGap<1);
  assert.ok(await op.locator('strong').innerText());
  if(screenshots) await op.screenshot({path:path.join(screenshots,'pypto-pass-full-op.png')});
  print('OP zoom',{compact,full});
  while(parseInt(await zoomPage.locator('#puZoomReadout').innerText())>=40){
    await zoomPage.mouse.wheel(0,70);
    await zoomPage.waitForTimeout(240);
  }
  const collapsed=await sample();
  assert.ok(Math.abs(collapsed.ratio-2)<.02 && collapsed.opacity===0 && collapsed.edgeGap<1);
  await zoomPage.close();
  const mobile=await b.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await mobile.goto(url);
  await mobile.locator('[data-node-id="op.qk"]').waitFor();
  assert.equal(await mobile.locator('#puPassGuide').isVisible(),false);
  assert.equal(await mobile.locator('#puParamsRail').isVisible(),true);
  await mobile.locator('#puParamsToggle').tap();
  await mobile.locator('#puGuideToggle').tap();
  assert.equal(await mobile.locator('#puGuideTitle').innerText(),'分配内存地址');
  await mobile.locator('#puGuideEvidence').tap();
  assert.ok(await mobile.locator('#puIrTitle').isVisible());
  await mobile.locator('#puIrCloseBtn').tap();
  const [scenes,rail,zoom]=await Promise.all(['.pu-scenes','.pu-pass-rail','.pu-zoom-tools'].map(s=>mobile.locator(s).boundingBox()));
  assert.ok(scenes.x+scenes.width < zoom.x && rail.y+rail.height <= Math.min(scenes.y,zoom.y));
  const axis=mobile.locator('#puPassScrub');
  for (const key of ['Home','End']) {
   await axis.focus(); await mobile.keyboard.press(key);
   await mobile.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const tag=await mobile.locator('.pu-pass-caption').boundingBox(), track=await axis.boundingBox();
   const tip=key==='Home'?track.x+4:track.x+track.width-4;
   assert.ok(tag.x<=tip && tag.x+tag.width>=tip && tag.x>=track.x-1 && tag.x+tag.width<=track.x+track.width+1);
  }
  await mobile.locator('#puDpBandToggle').tap();
  await mobile.locator('#puParamsToggle').tap();
  assert.equal(await mobile.locator('#puParamsRail').isVisible(),true);
  await mobile.locator('#puParamsToggle').tap();
  if (screenshots) await mobile.screenshot({path:path.join(screenshots,'pypto-pass-mobile-controls.png')});
  await mobile.close();
  const page=await b.newPage();
  const blocked='**/csa-qk-pv/graph.json';
  await page.route(blocked,route=>route.abort());
  await page.goto(url);
  await page.getByText('数据加载失败',{exact:true}).waitFor();
  assert.equal(await page.locator('#focusPhasePill').innerText(),'不可用');
  assert.equal(await page.locator('#puPlayBtn').isDisabled(),true);
  await page.unroute(blocked);
  await page.getByRole('button',{name:'重试',exact:true}).click();
  await page.locator('[data-node-id="op.qk"]').waitFor();
  assert.equal(await page.locator('#focusPassNum').innerText(),'P36');
  await page.goto(base+'pass-unified.html');
  await page.locator('[data-node-id="op.qk"]').waitFor();
  assert.equal(await page.locator('#focusPassNum').innerText(),'P36');
  await page.goto(new URL('launch.html', preview).href);
  const links=await page.locator('a[href*="pass-unified"]').evaluateAll(es=>es.map(e=>e.getAttribute('href')));
  assert.ok(links.some(link=>link.endsWith('pass-unified-optimized.html')));
  assert.ok(links.some(link=>link.endsWith('pass-unified.html')));
  console.log('Error recovery, original and launcher passed');

  assert.ok(links.some(link => link.endsWith('pass-unified-diagnostics.html')));
  await page.goto(base + 'pass-unified-diagnostics.html');
  await page.locator('[data-node-id="op.qk"]').waitFor();
  assert.equal(await page.locator('#focusPassNum').innerText(), 'P36');
  assert.equal(await page.locator('#puDataFailure').isHidden(), true);
  assert.equal(await page.locator('[data-diag-case]').count(), 5);
  const castWarning = page.locator('[data-diag-case="frontend-cast"]');
  await castWarning.click();
  assert.equal(await page.locator('#focusPassNum').innerText(), 'P11');
  await page.locator('[data-diag-fix]').click();
  assert.match(await castWarning.innerText(), /已修复/);
  console.log('Diagnostics startup and repair passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
