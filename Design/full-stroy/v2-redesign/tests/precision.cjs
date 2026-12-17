const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.FULL_STORY_URL || 'http://127.0.0.1:8796/Design/full-stroy/v2-redesign/';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    const graphRequests = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
      if (r.url().includes('/csa.html?')) graphRequests.push(r.url());
    });
    const card = page.locator('#stageEvidenceCard');
    const frame = page.frameLocator('#toolModalIframe');
    const diagnostic = '[data-investigation-open="precision"]';
    const screenshot = async name => {
      if (process.env.PRECISION_SHOTS) {
        await page.screenshot({path: process.env.PRECISION_SHOTS + '/' + name + '.png', animations: 'disabled'});
      }
    };
    await page.goto(url + 'index.html?act=2');
    await page.locator(diagnostic).waitFor();
    assert.equal(await page.locator('#scene .canvas-node').count(), 5);
    assert.match(await card.innerText(), /#4 · 410 μs/);
    await page.waitForURL(/round=2/);
    await page.click('[data-ads-action="skip"]');
    await page.click('#alertReopenPill');
    await screenshot('alert');
    // Reproduce a cold start where the optional graph adapter arrives after DOMContentLoaded.
    const adapter = '**/src/views/compute-graph.js*';
    await page.route(adapter, async route => {
      await route.request().frame().waitForLoadState('domcontentloaded');
      await route.continue();
    }, {times:1});
    await page.click(diagnostic);
    await frame.locator('[data-precision-locate]').waitFor();
    assert(await page.locator('#refuteWithEvidenceBtn').isHidden());
    assert(await frame.locator('[data-precision-return]').isHidden());
    assert(await frame.locator('[data-precision-fix]').isVisible());
    const boxes = nodes => nodes.filter(el => el.offsetWidth).map(el => el.getBoundingClientRect().toJSON());
    for (const width of [937, 700, 699, 520, 519, 400, 320, 1440]) {
      await page.setViewportSize({width, height:900});
      const nav = await page.locator('#toolModalTopbar :is(button, a, [role=slider], .ed-context-anchor)').evaluateAll(boxes);
      const tools = await frame.locator('.precision-graph-actions, [data-csa-graph-scale-bar]').evaluateAll(boxes);
      const header = page.locator('#toolModalTopbar');
      assert.deepEqual(await header.locator('button:visible, a:visible, [role=slider]:visible').evaluateAll(
        nodes => nodes.map(el => el.id || el.dataset.tool || el.getAttribute('role'))
      ), ['closeToolModalBtn','graph','slider','assignment','slider','pipeline','toolStandaloneLink'], 'single exit at '+width);
      assert.equal(tools.length, 2);
      const dock = await frame.locator('.story-zoom').boundingBox();
      assert.equal(Math.round(dock.x + dock.width), width - 16, 'zoom right inset at '+width);
      assert.equal(Math.round(dock.y + dock.height), 884, 'zoom bottom inset at '+width);
      const controls = [...nav, ...tools]; // Graph iframe covers the complete viewport.
      for (const [i, rect] of controls.entries()) {
        assert(rect.left >= 0 && rect.right <= width, 'toolbar within viewport at '+width);
        for (const other of controls.slice(i+1)) {
          assert(rect.right <= other.left || rect.left >= other.right ||
            rect.bottom <= other.top || rect.top >= other.bottom, 'toolbar overlap at '+width);
        }
      }
    }
    await page.click('#closeToolModalBtn');
    assert.match(await card.innerText(), /Golden/);
    assert.equal(await page.locator('.ads-feedback').count(), 0);
    await page.click('#scene .canvas-node[data-run-id="#4"]');
    await page.click('#inspectComputeExplorer');
    await frame.locator('[data-precision-locate]').waitFor();
    await page.click('#closeToolModalBtn');
    assert(await page.locator('#inspectorPanel').isHidden());
    assert.match(await card.innerText(), /#4 · 410 μs/);
    await page.click('[data-ads-opt="0"]');
    await frame.locator('[data-precision-locate]').waitFor();
    const standalone = new URL(await page.locator('#toolStandaloneLink').getAttribute('href'), page.url());
    assert.equal(standalone.searchParams.get('view'), 'graph');
    assert.equal(JSON.parse(standalone.searchParams.get('storyContext')).candidate, '#4');
    await frame.locator('[data-canonical-symbol="qk_exp"][data-precision-status="超差"]').first().waitFor();
    const dump = frame.locator('.precision-dump[data-precision-symbol="qk_exp"]');
    await dump.waitFor();
    const counts = () => frame.locator('body').evaluate(() =>
      ['qk_exp', 'qk_oi'].map(symbol => {
        const { failed, count } = window.PtoCsaStoryInvestigation.getTensor(symbol).result;
        return [failed, count];
      }));
    assert.deepEqual(await counts(), [[132, 4096], [4821, 16384]]);
    const panel = frame.locator('.csa-tensor-stage:visible');
    const bounds = await panel.boundingBox();
    assert(bounds.x > 720 && bounds.x + bounds.width >= 1380, 'Tensor drawer on the right');
    assert.match(await dump.locator('.precision-dump-verdict').innerText(), /132 \/ 4,096.*tile \(0, 7\).*\[1, 113\]/);
    assert.equal(await dump.locator('[data-precision-tile]').count(), 16);
    assert.equal(await dump.locator('[data-precision-el]').count(), 256);
    assert.equal(await dump.locator('[data-precision-mode]').count(), 5);
    assert.match(await dump.locator('[data-precision-coord]').innerText(), /16×16.*\[1, 113\]/);
    assert.match(await dump.locator('[data-precision-readout]').innerText(), /1.171×tol/);
    assert(await dump.getByText('误差分布', {exact:true}).isVisible());
    assert(await frame.locator('[data-precision-return]').isDisabled());
    const drawerLayout = () => panel.evaluate(el => {
      const rect = node => {
        const {x, y, width, height} = node.getBoundingClientRect();
        return {x, y, width, height};
      };
      return {
        panel: rect(el),
        specs: el.querySelector('.tensor-specs').innerText,
        links: rect(el.querySelector('.tensor-stage-quick')),
        tabs: rect(el.querySelector('nav')),
        header: rect(el.querySelector('.tensor-stage-header'))
      };
    });
    // Sample only after the opening transform has settled, including on slow GPUs.
    await panel.evaluate(async node => {
      await new Promise(requestAnimationFrame);
      await Promise.allSettled(node.getAnimations().map(animation => animation.finished));
    });
    const layout = await drawerLayout();
    assert(layout.links.y + layout.links.height <= layout.tabs.y, 'Tensor links above the tabs');
    assert.equal(await dump.locator(':scope > .precision-module').count(), 3);
    await screenshot('graph');
    await dump.locator('[data-precision-jump="next"]').click();
    assert.match(await dump.locator('[data-precision-count]').innerText(), /^2 \/ 132$/);
    await frame.locator('[data-tensor-tab="transform"]').click();
    const firstTile = frame.locator('[data-precision-first-error-tile="true"]');
    assert.equal(await firstTile.getAttribute('data-precision-first-error-coord'), '1,113');
    assert.deepEqual(await drawerLayout(), layout, 'stable Tensor drawer on tab switch');
    await screenshot('transform');
    await firstTile.click();
    await dump.waitFor();
    assert.match(await dump.locator('[data-precision-coord]').innerText(), /\[1, 113\]/);
    await frame.locator('[data-precision-locate]').click();
    await frame.locator('[data-precision-fix]').click();
    assert.deepEqual(await counts(), [[0, 4096], [0, 16384]]);
    assert.equal(await dump.locator('[data-precision-tile].is-fail').count(), 0);
    assert.equal(await dump.locator('[data-precision-el].is-fail').count(), 0);
    assert(await frame.locator('[data-precision-fix]').isHidden());
    assert.equal(await frame.locator('[data-precision-return]').innerText(), '确认回退至 #2');
    await frame.locator('[data-precision-return]').click();
    await page.locator('#toolModalBackdrop').waitFor({state:'hidden'});
    assert.match(await page.locator('.ads-feedback').innerText(), /请确认继续 R3/);
    assert.equal(await page.locator('#scene .canvas-node').count(), 5);
    await page.click('[data-ads-opt="1"]');
    await page.waitForURL(/act=3/);
    await page.locator('[data-ev-action="open-pass-inspector"]').waitFor();
    assert.match(await card.innerText(), /#5 · \+42 KB/);
    assert.equal(await page.locator('#seqTrack .is-active').innerText(), '3');
    await page.reload();
    await page.locator('[data-ev-action="open-pass-inspector"]').waitFor();
    assert.equal(await page.locator('#scene .canvas-node').count(), 7);
    console.log('Precision alert, Graph, Tensor Dump, recheck and #5 Act 3 handoff passed.');

    await page.goto(url + '?act=2&round=2');
    const before = graphRequests.length;
    await page.click('[data-ads-opt="1"]');
    await page.locator('[data-ev-action="open-pass-inspector"]').waitFor();
    assert.match(await card.innerText(), /#5 · \+42 KB/);
    assert.equal(await page.locator('#seqTrack .is-active').innerText(), '3');
    assert.equal(graphRequests.length, before);
    await page.click('[data-ads-opt="1"]');
    await page.locator('[data-ev-action="open-compute-assignment"]').first().waitFor();
    assert.equal(await page.locator('#seqTrack .is-active').innerText(), '4');
    await page.locator('[data-ev-action="open-compute-assignment"]').first().click();
    await frame.locator('#csaExplorer').waitFor();
    assert.equal(await frame.locator('.precision-graph-actions').count(), 0);
    assert.equal(await frame.locator('.precision-node-badge').count(), 0);
    await page.click('#closeToolModalBtn');
    console.log('Direct recommendation and ordinary #9 Explorer passed.');

    await page.goto(standalone.href);
    await page.click('[data-precision-fix]');
    await page.click('[data-precision-return]');
    await page.waitForURL(/v2-redesign\/index.html\?act=2&round=2/);
    assert.match(await page.locator('.ads-feedback').innerText(), /请确认继续 R3/);
    assert.deepEqual(errors, []);
    console.log('Standalone Graph returned to redesign. No page errors or failed responses.');
  } finally {
    await browser.close();
  }
})();
