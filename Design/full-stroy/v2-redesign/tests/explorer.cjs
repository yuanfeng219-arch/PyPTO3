const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }),
      errors = [];
    page.on('pageerror', (e) => {
      console.log(e.stack.slice(0, 450));
      errors.push(e.message);
    });
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    page.setDefaultTimeout(10000);
    const wait = (ms) => page.waitForTimeout(ms);
    await page.goto(
      (process.env.FULL_STORY_URL || 'http://127.0.0.1:8796/Design/full-stroy/v2-redesign/') +
        'index.html?act=2&round=2',
      { timeout: 20000 }
    );
    await page.click('[data-investigation-open=precision]', { timeout: 30000 });
    const f = page.frameLocator('#toolModalIframe'),
      el = (s) => f.locator(s),
      click = async (s) => el(s).first().click(),
      tab = async (t) => {
        await page.click('#toolModalSwitch [data-tool=' + t + ']');
        await wait(900);
      };
    await el('[data-precision-locate]').waitFor({ timeout: 30000 });
    await wait(600);
    const lens = (mode) => click('.csa-global-lens button:has-text("' + mode + '")');
    await tab('pipeline');
    const dock = el('.story-zoom:visible'),
      picker = el('.csa-qp-item-picker .explorer-dropdown-trigger');
    async function shell(name) {
      const nav = page.locator('#toolModalSwitch');
      assert.equal(await nav.locator('[aria-selected=true]').getAttribute('data-tool'), name);
      assert.equal(await el('#csaExplorer').getAttribute('data-active-tab'), name);
      assert.match(
        await page.locator('#toolStandaloneLink').getAttribute('href'),
        new RegExp('view=' + name + '&')
      );
      assert.match(await nav.evaluate((e) => getComputedStyle(e).backdropFilter), /liquid-slab/);
      assert.equal(await nav.locator('[role=slider]').count(), 2);
      if (await dock.count()) {
        const bounds = await dock.boundingBox();
        assert.equal(Math.round(bounds.x + bounds.width), page.viewportSize().width - 16);
        assert.equal(Math.round(bounds.y + bounds.height), page.viewportSize().height - 16);
        assert.match(await dock.evaluate((e) => getComputedStyle(e).backdropFilter), /liquid-slab/);
      }
    }
    await shell('pipeline');
    async function checkOpGeometry() {
      const faces = await el('.story-transport .pu-handoff-terminal').evaluateAll(items =>
        items.map(face => {
          const box = face.getBoundingClientRect(), lane = face.parentElement.getBoundingClientRect();
          const arrow = face.firstElementChild.getBoundingClientRect();
          const channel = face.querySelector('strong').getBoundingClientRect();
          const action = face.querySelector('small').getBoundingClientRect();
          const fits = box.left >= lane.left - .5 && box.right <= lane.right + .5;
          if (face.classList.contains('is-marker')) {
            return fits && Math.abs(box.width - box.height) < .5 && !channel.width && !action.width;
          }
          return fits && Math.abs(arrow.width / box.height - 28 / 32) < .02 &&
            channel.width > 0 && action.width > 0 && action.left > channel.right && action.right <= box.right;
        })
      );
      assert.equal(faces.filter(Boolean).length, 12, 'UX3 terminal proportions and single-line labels');
      const ops = el('.viz2-pi-event--op');
      assert.equal(await ops.count(), 21);
      const heights = await ops.evaluateAll(events => events.map(event => {
        const surface = event.querySelector('[data-op-surface="capsule"]').getBoundingClientRect();
        const badge = event.querySelector('[data-op-surface="badge"]').getBoundingClientRect();
        const interval = event.getBoundingClientRect();
        if (badge.width <= 0 || badge.left < surface.left || badge.right > surface.right ||
            Math.abs(surface.width - interval.width) > 0.5) return 0;
        return Math.round(surface.height * 10);
      }));
      assert.ok(heights[0] > 0 && heights.every(h => h === heights[0]), 'OP heights and time intervals');
      assert.equal(await el('.viz2-pi-event--op .qk-segments').count(), 0);
      assert.match(await el('.viz2-pi-reuse-arc').getAttribute('d'), /^M [\d.]+ [\d.]+ V [\d.]+ H [\d.]+ V [\d.]+$/);
    }
    async function checkOpColors() {
      const palette = await el('.csa-qp-instance-host').evaluate(host => {
        const entries = [...host.querySelectorAll('.story-op-key span')].map(key =>
          [key.dataset.opCategory, getComputedStyle(key, '::before').backgroundColor]
        );
        const events = [...host.querySelectorAll('.story-op [data-kind="op"]')].map(op => [
          op.dataset.opCategory, getComputedStyle(op.querySelector('rect')).fill,
          getComputedStyle(op.closest('.viz2-pi-event')).opacity,
        ]);
        return { entries, events };
      });
      assert.equal(new Set(palette.entries.map(([, color]) => color)).size, 5);
      const byRole = Object.fromEntries(palette.entries);
      assert.equal(palette.events.length, 21);
      for (const [category, fill, opacity] of palette.events) {
        assert.equal(opacity, '1', 'No default dimming on repeated ' + category);
        assert.equal(fill, 'rgb(80, 80, 80)', 'Idle ' + category);
      }
      return byRole;
    }
    await checkOpGeometry();
    const opColors = await checkOpColors();
    const capsuleFill = loc => loc.locator('[data-op-surface="capsule"]').evaluate(node => getComputedStyle(node).fill);
    for (const category of [...Object.keys(opColors), 'gate']) {
      const item = el('.viz2-pi-event--op:has([data-op-category="' + category + '"])').first();
      await item.hover();
      const color = opColors[category === 'gate' ? 'activation' : category];
      assert.equal(await capsuleFill(item), color, 'Hovered ' + category);
      assert.equal(await capsuleFill(el('.story-event-tip')), color);
      const others = el('.viz2-pi-event--op:not(:hover) [data-op-surface="capsule"]');
      assert.deepEqual(await others.evaluateAll(nodes => nodes.map(n => getComputedStyle(n).fill)),
        Array(20).fill('rgb(80, 80, 80)'), 'Only the hovered OP is colored');
    }
    const push = el('[data-csa-pi-uid="aic:fix-c2v:hb0"]');
    const transfers = await el('.story-transport').evaluateAll(items => items.map(item => [
      getComputedStyle(item.querySelector('.pu-handoff-terminal')).backgroundColor, getComputedStyle(item.querySelector('strong')).color,
    ]));
    assert.deepEqual(new Set(transfers.map(([fill]) => fill)), new Set(['rgb(128, 183, 247)', 'rgb(158, 240, 75)']));
    assert.ok(transfers.every(([, ink]) => ink === 'rgb(17, 17, 17)'));
    await push.hover();
    for (const direction of ['C2V', 'V2C']) {
      const endpoints = el('.story-transport .pu-handoff-terminal[data-direction="' + direction + '"]');
      assert.equal(await endpoints.count(), 6);
      assert.deepEqual(new Set(await endpoints.locator('small').allTextContents()), new Set(['push', 'pop']));
      assert.equal(await endpoints.first().locator('svg').evaluate(svg => getComputedStyle(svg).transform === 'none'), direction === 'C2V');
    }
    assert.match(await el('.story-event-tip').innerText(), /C2V Slot 0/);
    assert.ok(await el('.story-op-key').isVisible());
    await picker.hover();
    assert.ok(await el('.story-event-tip').isHidden());
    await el('.viz2-pi-scene:not(.has-qk-chain)').waitFor();
    await el('.viz2-pi-event--op').evaluateAll(ops =>
      Promise.all(ops.flatMap(op => op.getAnimations().filter(a => a.transitionProperty === 'opacity')
        .map(a => a.finished)))
    );
    await checkOpColors();
    assert.equal(await el('.story-op [data-op-surface="capsule"][stroke=none]').count(), 21);
    assert.equal(await el('.story-op [data-op-surface="badge"]').count(), 21);
    assert.equal(await el('.viz2-pi-event--dma [data-kind=op]').count(), 0);
    for (const [uid, category] of [
      ['aic:gather-kv', 'cache'],
      ['aic:cube-qk:hb0', 'matmul'],
      ['aiv0:exp:hb0', 'activation'],
    ]) {
      const item = el('[data-csa-pi-uid="' + uid + '"]');
      assert.equal(await item.locator('[data-op-category]').getAttribute('data-op-category'), category);
      assert.equal(await item.evaluate((e) => getComputedStyle(e).borderTopWidth), '0px');
    }
    const syncStyle = () => el('.viz2-pi-sync-arc').first().evaluate(path => {
      const scale = path.closest('.viz2-pi-scene').getBoundingClientRect().width / path.closest('.viz2-pi-scene').offsetWidth;
      return [Math.round(parseFloat(getComputedStyle(path).strokeWidth) * scale * 10), getComputedStyle(path.parentNode).opacity];
    });
    const staticSync = await syncStyle();
    assert.deepEqual(staticSync, [20, '0.86']);
    const glyph = await el('.story-op [data-kind=op]').first().elementHandle();
    await lens('Runtime');
    await wait(650);
    await checkOpGeometry();
    assert.deepEqual(await syncStyle(), staticSync);
    assert.deepEqual(await checkOpColors(), opColors);
    await el('[data-csa-pi-uid="aic:cube-qk:hb0"]').hover();
    assert.match(await el('.story-event-tip').innerText(), /K0–K3/);
    assert.equal(await capsuleFill(el('[data-csa-pi-uid="aic:cube-qk:hb0"]')), opColors.matmul);
    assert.equal(await capsuleFill(el('.story-event-tip')), opColors.matmul);
    await lens('Static');
    await wait(650);
    assert.ok(await glyph.evaluate(node => node.isConnected), 'lens switch keeps OP nodes');
    await click('[data-csa-pi-zoom="1.18"]');
    await click('[data-csa-pi-fit]');
    assert.ok(await glyph.evaluate((node) => node.isConnected), 'camera keeps OP nodes');
    await glyph.dispose();
    await picker.press('Enter');
    await wait(450);
    assert.equal(await picker.getAttribute('aria-expanded'), 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await wait(250);
    assert.equal(await picker.getAttribute('aria-expanded'), 'false');
    await picker.click();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await wait(550);
    assert.match(await picker.innerText(), /Work Item 24/);
    await click('[data-qp-prev]');
    await wait(500);
    await picker.click();
    await el('.viz2-pi-viewport').click({ position: { x: 2, y: 2 } });
    assert.equal(await picker.getAttribute('aria-expanded'), 'false');
    const panel = el('.csa-qp-instance .csa-tensor-stage:visible');
    const close = async () => {
      await panel.locator('[data-tensor-close]').click();
      await wait(350);
    };
    const dump = async () => {
      await panel.locator('[data-tensor-tab="dump"]').click();
      await wait(200);
    };
    const key = async (uid) => {
      await el('[data-csa-pi-uid="' + uid + '"]').press('Enter');
      await wait(500);
    };
    for (const [id, op, ratio] of [
      ['aiv0:exp:hb0', 'Exponential', 1],
      ['aiv0:cast:hb0', 'BF16 Cast', 1],
      ['aiv0:row-sum:hb0', 'Row Sum', 1 / 16],
      ['aic:cube-pv:hb0', 'PV Matmul', 4],
    ]) {
      await key(id);
      assert.equal(await el('.viz2-pi-event.is-selected').count(), 1);
      const selected = el('.viz2-pi-event.is-selected');
      const category = await selected.locator('[data-kind="op"]').getAttribute('data-op-category');
      assert.equal(await capsuleFill(selected), 'rgb(240, 240, 240)');
      assert.equal(await capsuleFill(panel.locator('.broadcast-op')), opColors[category]);
      assert.match(await panel.locator('.broadcast-op').innerText(), new RegExp(op));
      assert.equal(await panel.locator('.broadcast-op [data-op-surface=badge]').count(), 1);
      assert.equal(await panel.locator('[data-tensor-play] svg').count(), 1);
      const geo = await panel.locator('[data-side=output] .tensor-tile rect').first().boundingBox();
      assert.ok(Math.abs(geo.width / geo.height - ratio) < 0.01, op + ' logical tile');
      await dump();
      assert.equal(await panel.locator('[data-tensor-tab=dump]').innerText(), '数值与精度');
      if (op === 'Exponential') {
        assert.equal(await panel.locator('[data-tensor-runtime]').count(), 1);
        await panel.locator('[data-tensor-runtime]').click();
        await wait(700);
        assert.match(await panel.innerText(), /132 \/ 4,096.*1, 113/);
        assert.match(await el('.story-time').innerText(), /498.50/);
        assert.match(await panel.innerText(), /非设备 Dump/);
        const reads = [];
        for (const mode of ['ratio', 'abs', 'rel', 'actual', 'golden']) {
          await panel.locator('[data-precision-mode=' + mode + ']').click();
          reads.push(await panel.locator('.precision-ratio').innerText());
        }
        console.log('metrics', reads);
        assert.deepEqual(reads.slice(0, 3), ['1.171×tol', '5.55e-3', '0.9344%']);
        assert.equal(new Set(reads).size, 5);
        for (const width of [768, 935, 1440]) {
          await page.setViewportSize({ width, height: width === 1440 ? 900 : width === 935 ? 720 : 700 });
          await wait(420);
          await shell('pipeline');
          await checkOpGeometry();
          const inside = await el('.story-op:not([hidden]) svg').evaluateAll((list) =>
            list.every((svg) => {
              const text = svg.querySelector('text');
              if (!text.textContent) return true;
              const r = text.getBoundingClientRect(),
                icon = svg.querySelector('circle').getBoundingClientRect();
              return r.left >= icon.right && r.right <= svg.getBoundingClientRect().right + 1;
            })
          );
          assert.ok(inside, 'glyph label clears badge at ' + width);
        }
      }
      assert.equal(await panel.locator('.precision-dump').count(), 1);
      await close();
    }
    await key('aiv0:exp:hb1');
    await dump();
    assert.match(await panel.innerText(), /未采集/);
    await close();
    await click('[data-qp-back]');
    await wait(850);
    await shell('pipeline');
    await lens('Static');
    await wait(900);
    assert.equal(await el('.csa-rt-row[data-rt-group]').count(), 24);
    assert.match(await el('.csa-rt-micro-bar').innerText(), /25–26/);
    await lens('Runtime');
    await wait(850);
    assert.match(await el('.csa-rt-micro-bar').innerText(), /1∶5/);
    await el('[data-rt-group="0"]').first().hover();
    await wait(350);
    assert.match(await el('.csa-rt-hover-tip:visible').innerText(), /31.0% \/ 69.0%/);
    // Switch the selected lane before opening L00, since clicking a selected row clears it.
    await click('.csa-rt-row[data-rt-group="3"]');
    await click('.csa-rt-row[data-rt-group="0"]');
    await click('[data-rt-open-instance="0"]');
    await wait(900);
    await shell('pipeline');
    await tab('assignment');
    await shell('assignment');
    await wait(800);
    for (const width of [935, 768, 1440]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : width === 935 ? 720 : 700 });
      await wait(450);
      await shell('assignment');
      const group = await el('.csa-qk-canvas-controls').boundingBox(),
        zoom = await dock.boundingBox();
      assert.ok(
        group.x + group.width <= zoom.x || group.y + group.height <= zoom.y,
        'Assignment buttons at ' + width
      );
    }
    await el('.csa-qk-canvas-lane[data-qk-lane="0"]').press('Enter');
    const detail = el('.csa-assignment-detail'), plane = detail.locator('.ca-plane');
    const controls = detail.locator('.story-zoom');
    await controls.waitFor();
    await detail.locator('select').selectOption('190', {force:true});
    await wait(300);
    assert.match(await plane.innerText(), /14 \/ 128 有效槽/);
    const initial = await plane.boundingBox();
    const anchor = detail.locator('[data-tile="hb0"]');
    const position = await anchor.boundingBox();
    await page.mouse.move(position.x + 40, position.y + 20);
    await page.mouse.wheel(0, -100);
    await wait(200);
    const enlarged = await plane.boundingBox();
    assert.ok(enlarged.width > initial.width);
    const start = await anchor.boundingBox();
    await page.mouse.down();
    await page.mouse.move(position.x + 115, position.y + 45, {steps:6});
    await page.mouse.up();
    assert.ok(Math.abs((await anchor.boundingBox()).x - start.x - 75) < 1);
    assert.equal(await detail.locator('.csa-tensor-stage:visible').count(), 0);
    await lens('Static');
    await wait(400);
    assert.ok(Math.abs((await plane.boundingBox()).width - enlarged.width) < 1);
    assert.ok(await plane.evaluate(root => {
      const source = root.querySelector('[data-tile=hb0]').getBoundingClientRect();
      const path = root.querySelector('path[data-from=hb0]');
      const point = path.getPointAtLength(0).matrixTransform(path.getScreenCTM());
      return Math.abs(point.x - source.right) < 1 && Math.abs(point.y - source.top - source.height / 2) < 1;
    }), 'Assignment sync after lens switch');
    await controls.locator('[data-qk-fit]').click();
    assert.ok(Math.abs((await plane.boundingBox()).x - initial.x) < 1);
    await anchor.click();
    const inspector = detail.locator('.csa-tensor-stage:visible');
    await inspector.waitFor();
    await wait(400);
    const panelBounds = await inspector.boundingBox();
    assert.ok(panelBounds.y + panelBounds.height <= (await controls.boundingBox()).y);
    await inspector.locator('[data-tensor-close]').click();
    await lens('Runtime');
    await detail.locator('[data-qp-back]').click();
    await wait(500);
    await click('[data-qk-phase=ordering]');
    await wait(1800);
    await el('[data-qk-item="0"]').first().press('Enter');
    await wait(900);
    const item = el('[data-qk-item="0"]').first();
    assert.equal(await item.getAttribute('aria-pressed'), 'true');
    assert.ok(
      await item.locator('rect').evaluate((r) => {
        const style = getComputedStyle(r),
          probe = r.ownerDocument.createElement('span');
        probe.style.color = style.getPropertyValue('--ss-selection');
        return probe.style.color && style.fill === probe.style.color && style.stroke === 'none';
      }),
      'selected item uses selection fill without stroke'
    );
    const ix = await item.boundingBox(),
      num = await item.locator('.story-current').boundingBox();
    assert.ok(Math.abs(ix.x + ix.width / 2 - num.x - num.width / 2) < 1, 'selected item index');
    await click('[data-qk-open-pipeline]:visible');
    await wait(1200);
    await shell('pipeline');
    assert.equal(await el('.csa-rt-row.is-selected').getAttribute('data-rt-lane'), '0');
    await tab('graph');
    await shell('graph');
    await click('[data-csa-graph-scale="instances"]');
    await wait(850);
    assert.ok((await el('.story-instance [data-op-surface="badge"]').count()) > 0);
    await el('.story-instance[data-canonical-symbol=qk_exp]').first().press('Enter');
    await wait(500);
    assert.equal(await el('.story-instance[data-canonical-symbol=qk_exp][aria-pressed=true]').count(), 1);
    assert.equal(await el('.story-instance[data-csa-ig-node=qk-exp-hb0] [data-op-surface]').count(), 0);
    assert.ok(await el('.story-instance[data-csa-ig-node=qk-exp-hb0] .ai-role-tensor').count());
    assert.match(await el('.csa-tensor-stage:visible').innerText(), /132 \/ 4,096/);
    console.log('Graph, Assignment, Pipeline and evidence identity passed.');
    console.log('errors', errors);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
