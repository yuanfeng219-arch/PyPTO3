// Serve the repository at BASE_URL (default http://127.0.0.1:5500) before running.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function run() {
  const base = process.env.BASE_URL || 'http://127.0.0.1:5500';
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await page.goto(`${base}/Design/lab-tour-demo-v3/agent.html#done`);
    const open = page.locator('#lensBtn:not([aria-disabled])');
    await open.waitFor();
    const scroll = await page.locator('.ag-diff .ag-code').evaluate(code => {
      code.scrollTop = 1100;
      return code.scrollTop;
    });
    await page.evaluate(() => {
      window.lensFrames = [];
      function sample() {
        const iframe = document.querySelector('.ag-fly > iframe');
        if (iframe && Number(getComputedStyle(iframe).opacity) > 0) {
          const { left, top, width, height } = iframe.getBoundingClientRect();
          window.lensFrames.push([left, top, width, height]);
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await open.click();
    const lens = page.frameLocator('.ag-fly > iframe');
    const workbench = lens.frameLocator('#view');
    const preview = workbench.locator('.agent-source-preview');
    await lens.locator('#addr').getByText('decode_csa').waitFor();
    await page.waitForFunction(() => {
      const iframe = document.querySelector('.ag-fly.is-ready > iframe');
      return iframe && getComputedStyle(iframe).opacity === '1';
    });
    const frames = await page.evaluate(() => window.lensFrames);
    assert(frames.length > 2, 'Expected to sample the Lens fade-in');
    const settled = frames.at(-1);
    assert(frames.every(frame => frame.every((value, index) => Math.abs(value - settled[index]) < 1)),
      'The Lens moved while the workbench was visible');

    const previewBox = await preview.boundingBox();
    const sourceBox = await workbench.locator('#srcFile').boundingBox();
    assert(previewBox && sourceBox);
    assert.equal(await preview.evaluate(code => code.scrollTop), scroll);
    for (const key of ['x', 'y', 'width', 'height']) {
      assert(Math.abs(previewBox[key] - sourceBox[key]) < 1, `Source preview has a different ${key}`);
    }
    const graph = workbench.frameLocator('#layerFrame');
    await graph.locator('[data-pypa-node="attention"]').hover();
    await preview.waitFor({ state: 'detached' });
    await workbench.locator('#srcFile .is-hot').first().waitFor();

    await lens.locator('#back').click();
    await page.locator('.ag-fly').waitFor({ state: 'hidden' });
    await open.waitFor();
    await page.evaluate(() => history.forward());
    await lens.locator('#addr').getByText('decode_csa').waitFor();
    console.log('Agent → Lens: stable reveal, aligned source, hover linkage, and back/forward passed');
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
