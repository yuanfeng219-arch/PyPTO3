"""v77 browser acceptance: run with python3 tests/spatial-v77.spec.py."""
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:4173/Design/'
OUT = Path('/Users/songchenfei/.gemini/antigravity-cli/brain/9bd31143-daa4-4bbf-9655-8ab742b4adc4/scratch')
OUT.mkdir(parents=True, exist_ok=True)

async def settle(page, ms=800):
    await page.wait_for_timeout(ms)

async def rect(frame, selector):
    return await frame.locator(selector).first.evaluate('(e)=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height}}')

async def rows(frame):
    return await frame.locator('.csa-rt-row').evaluate_all('(es)=>es.map(e=>e.getBoundingClientRect().top)')

async def morph_bars(frame):
    return await frame.locator('.csa-morph-stage [data-morph-role="lane-sc-bar"]').evaluate_all("""es=>es.map(e=>{
        const selector='[data-morph-role="lane-sc-bar"][data-morph-lane="'+e.dataset.morphLane+'"]';
        const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height,cy:r.top+r.height/2}};
        return {lane:e.dataset.morphLane,ghost:rect(e),src:rect(document.querySelector('[data-scrub-layer="from"] '+selector)),dst:rect(document.querySelector('[data-scrub-layer="to"] '+selector))};
    })""")

async def run_case(browser, width, height, embedded):
    print('Checking', 'embedded' if embedded else 'standalone', width, height, flush=True)
    page = await browser.new_page(viewport={'width': width, 'height': height}, device_scale_factor=1)
    errors = []
    page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
    page.on('pageerror', lambda error: errors.append(str(error)))
    if embedded:
        await page.goto(BASE + 'full-stroy/v2/index.html?v=77')
        await page.locator('#scene .canvas-node[data-run-id="#9"]').click()
        await page.locator('#inspectComputeExplorer').click()
        iframe = await page.locator('#toolModalIframe').element_handle()
        frame = await iframe.content_frame()
        await frame.wait_for_function('window.PtoCsaExplorer?.getState().open')
        tabs = page.locator('#toolModalSwitch')
        tab_attr = 'data-tool'
    else:
        await page.goto(BASE + 'PyPTO-Compute-Explorer-UI/csa.html?view=pipeline&v=77')
        frame = page
        tabs = page.locator('.csa-explorer > .viz2-tabs')
        tab_attr = 'data-csa-tab'
    async def view(name):
        await tabs.locator(f'[{tab_attr}="{name}"]').click()
        await settle(page)
    await view('pipeline')
    assert await frame.locator('.csa-rt-row').count() == 24
    await frame.locator('[data-global-lens="runtime"]').click()
    await settle(page)
    initial = await rows(frame)
    runtime_start = (await rect(frame, '[data-rt-qk-start]'))['left']
    runtime_mean = (await rect(frame, '.csa-rt-static-line'))['left']
    canvas = await rect(frame, '.csa-rt-shell')
    cp = await rect(frame, '.csa-rt-cp-strip')
    assert canvas['left'] == cp['left'] == 48
    assert canvas['width'] == cp['width'] == width - 96
    sort = await rect(frame, '.csa-rt-inline-sort')
    finding = await rect(frame, '.csa-rt-slow-heading')
    assert sort['left'] + sort['width'] < finding['left']
    assert await frame.locator('.csa-rt-inline-sort [data-rt-sort]').count() == 3
    assert await frame.locator('.csa-rt-inline-sort button').evaluate_all('es=>es.every(e=>getComputedStyle(e).borderWidth==="0px"&&getComputedStyle(e).backgroundColor==="rgba(0, 0, 0, 0)")')
    if width == 1440:
        await page.screenshot(path=str(OUT / ('v77-06-full-story-pipeline-1440.png' if embedded else 'v77-01-pipeline-runtime-1440.png')))
    await frame.locator('[data-global-lens="static"]').click()
    await settle(page)
    static = await rows(frame)
    drift = [abs(initial[i] - static[i]) for i in [0, 23]]
    x_start_drift=abs(runtime_start-(await rect(frame,'.csa-rt-sc-bar.is-static'))['left'])
    x_mean_drift=abs(runtime_mean-(await rect(frame,'.csa-rt-static-line'))['left'])
    assert x_start_drift <= 1
    assert x_mean_drift <= .5
    assert abs(runtime_start-(await rect(frame,'.csa-rt-axis-tick'))['left']) <= 1
    assert max(drift) <= .5, (initial, static)
    assert await frame.locator('.csa-rt-cp-strip').evaluate('(e)=>getComputedStyle(e).visibility==="hidden"&&getComputedStyle(e).display!=="none"')
    if width == 1440 and not embedded:
        await page.screenshot(path=str(OUT / 'v77-02-pipeline-static-1440.png'))
    await frame.locator('[data-global-lens="runtime"]').click()
    await settle(page)
    # Space peek uses identical row geometry and restores the persistent lens.
    await frame.locator('.csa-rt-main').evaluate('(e)=>{e.tabIndex=-1;e.focus()}')
    await page.keyboard.down('Space')
    await settle(page, 160)
    peek = await rows(frame)
    assert max(abs(initial[i] - peek[i]) for i in [0, 23]) <= .5
    assert await frame.evaluate('PtoCsaExplorer.getState().peekStatic')
    await page.keyboard.up('Space')
    await settle(page)
    # A press-and-hold on Static provides the same temporary preview.
    static_button = await frame.locator('[data-global-lens="static"]').bounding_box()
    await page.mouse.move(static_button['x'] + 24, static_button['y'] + 12)
    await page.mouse.down()
    await settle(page, 310)
    assert await frame.evaluate('PtoCsaExplorer.getState().peekStatic')
    await page.mouse.up()
    await settle(page, 150)
    assert await frame.evaluate('PtoCsaExplorer.getState().analysisLens') == 'runtime'
    assert not await frame.evaluate('PtoCsaExplorer.getState().peekStatic')
    await frame.locator('.csa-rt-row').first.click()
    await settle(page)
    assert await frame.locator('.csa-rt-row[data-rt-expanded="true"]').count() == 1
    assert await frame.locator('.csa-rt-row.is-expanded-tracks .csa-rt-sublane').count() == 3
    assert await frame.locator('.csa-rt-inspector:visible,.csa-inspector:visible').count() == 0
    assert await rect(frame, '.csa-rt-shell') == canvas
    assert (await rect(frame, '.csa-rt-cp-strip'))['width'] == cp['width']
    if width == 1440 and not embedded:
        await page.mouse.move(20, 80)
        await page.screenshot(path=str(OUT / 'v77-03-pipeline-expanded-1440.png'))
    await frame.locator('.csa-rt-row[data-rt-expanded="true"]').click()
    await settle(page)
    # Diagnose and configure through working global controls.
    await frame.locator('.csa-global-diag').click()
    diag = frame.locator('.csa-hdr-right .csa-hdr-popover:visible')
    assert await diag.locator('button').count() >= 4
    await diag.locator('button').last.click()
    assert await frame.locator('.csa-diag-diff-content').count() == 1
    assert (await rect(frame, '.csa-rt-shell'))['width'] == canvas['width']
    toggle = frame.locator('.csa-diag-diff-content [data-rt-opt-toggle]').first
    await toggle.uncheck()
    assert not await frame.locator('.csa-diag-diff-content [data-rt-opt-toggle]').first.is_checked()
    await frame.locator('.csa-diag-diff-content [data-rt-close-opt]').click()
    await frame.locator('[data-csa-settings-toggle]').click()
    assert 'Static 等权预期参考线' in await frame.locator('[data-csa-settings-popover]').inner_text()
    await frame.locator('[data-csa-settings-toggle]').click()
    anchor = await rect(frame, '.csa-global-lens')
    switch = await rect(page if embedded else frame, '#toolModalSwitch' if embedded else '.csa-explorer > .viz2-tabs')
    for name in ['assignment', 'graph', 'pipeline', 'assignment']:
        await view(name)
        assert await rect(frame, '.csa-global-lens') == anchor
        assert await rect(page if embedded else frame, '#toolModalSwitch' if embedded else '.csa-explorer > .viz2-tabs') == switch
    if not embedded:
        await frame.locator('[data-sk-kernel-toggle]').click()
        assert await frame.locator('[data-sk-kernel-popover] [data-sk-pick-stage]').count() >= 4
        await frame.locator('[data-sk-kernel-toggle]').click()
    assert await frame.locator('.csa-qk-lane-it').count() == 0
    assert await frame.locator('.csa-qk-canvas-lane [data-morph-role="lane-count"]').count() == 24
    assert await frame.locator('.csa-qk-canvas-lane [data-morph-role="lane-sc-bar"]').count() == 24
    if width == 1440 and not embedded:
        await page.screenshot(path=str(OUT / 'v77-04-assignment-1440.png'))
    # Real pointer scrubbing: all 48 identities move synchronously before release.
    track = tabs.locator('.p9-morph-path[data-path="pipeline"] .p9-morph-track')
    box = await track.bounding_box()
    await page.mouse.move(box['x'] + 1, box['y'] + box['height'] / 2)
    await page.mouse.down()
    await page.mouse.move(box['x'] + box['width'] * .3, box['y'] + box['height'] / 2, steps=6)
    await settle(page, 40)
    ghosts = frame.locator('.csa-morph-stage .csa-morph-ghost')
    assert await ghosts.count() == 48
    before = await ghosts.evaluate_all('(es)=>es.map(e=>e.getBoundingClientRect().left)')
    await page.mouse.move(box['x'] + box['width'] * .45, box['y'] + box['height'] / 2, steps=6)
    await settle(page, 40)
    after = await ghosts.evaluate_all('(es)=>es.map(e=>e.getBoundingClientRect().left)')
    assert sum(abs(a-b) > .1 for a,b in zip(before,after)) >= 40
    at45 = await morph_bars(frame)
    assert len(at45) == 24
    for bar in at45:
        ghost,src,dst=bar['ghost'],bar['src'],bar['dst']
        assert abs(ghost['width']/src['width']-1) < .05
        distance=((dst['left']-src['left'])**2+(dst['cy']-src['cy'])**2)**.5
        remaining=((dst['left']-ghost['left'])**2+(dst['cy']-ghost['cy'])**2)**.5
        assert remaining/max(distance,1) < .15
    await page.mouse.move(box['x'] + box['width'] * .5, box['y'] + box['height'] / 2)
    await settle(page, 80)
    at50=await morph_bars(frame)
    assert all(abs(bar['ghost']['left']-bar['dst']['left']) < .1 and abs(bar['ghost']['width']-bar['src']['width']) < .1 for bar in at50)
    if width == 1440 and not embedded:
        await page.screenshot(path=str(OUT / 'v77-07-morph-twostage-t50-1440.png'))

    await page.mouse.move(box['x'] + box['width'] * .85, box['y'] + box['height'] / 2, steps=6)
    await settle(page, 60)
    at85=await morph_bars(frame)
    for bar in at85:
        ghost,src,dst=bar['ghost'],bar['src'],bar['dst']
        assert abs(ghost['left']-dst['left']) < .1
        assert abs(ghost['width']-dst['width'])/max(abs(src['width']-dst['width']),1) < .25
    await page.mouse.up()
    await settle(page, 850)
    assert await frame.locator('.csa-morph-stage,.csa-morph-ghost,[data-scrub-layer]').count() == 0
    assert await frame.evaluate('PtoCsaExplorer.getState().tab') == 'pipeline'
    # The reverse timeline contracts at the Pipeline anchor before travelling.
    await page.mouse.move(box['x']+box['width']-1,box['y']+box['height']/2)
    await page.mouse.down()
    await page.mouse.move(box['x']+box['width']*.55,box['y']+box['height']/2,steps=8)
    await settle(page,60)
    reverse45=await morph_bars(frame)
    assert len(reverse45)==24
    for bar in reverse45:
        ghost,src,dst=bar['ghost'],bar['src'],bar['dst']
        assert abs(ghost['left']-src['left']) < 2
        assert abs(ghost['width']-dst['width'])/max(abs(src['width']-dst['width']),1) < .05
    await page.mouse.move(box['x']+box['width']*.15,box['y']+box['height']/2,steps=8)
    await page.mouse.up()
    await settle(page,850)
    assert await frame.evaluate('PtoCsaExplorer.getState().tab')=='assignment'
    # Click playback uses the same 640ms, two-phase geometry.

    assert await frame.locator('.csa-morph-stage').count() == 0
    await view('pipeline')
    assert await frame.locator('.csa-morph-stage').count() == 0
    await view('graph')
    # Explicit All Stages resets the focus introduced by row selection.
    await frame.evaluate('PtoCsaExplorer.selectStage("all")')
    await settle(page)
    assert await frame.locator('[data-csa-return]:visible').count() == 0
    labels = await frame.locator('[data-pypa-edge-label]:visible').evaluate_all('es=>es.map(e=>({text:e.textContent,...e.getBoundingClientRect().toJSON()})).filter(e=>e.width&&e.height)')
    overlaps = [(a['text'], b['text']) for i,a in enumerate(labels) for b in labels[i+1:] if a['left'] < b['right'] and a['right'] > b['left'] and a['top'] < b['bottom'] and a['bottom'] > b['top']]
    assert not overlaps, overlaps
    assert any('Compressed candidate read' in label['text'] for label in labels)
    node_boxes = await frame.locator('[data-pypa-node]').evaluate_all('es=>es.map(e=>e.getBoundingClientRect().toJSON()).filter(e=>e.width&&e.height)')
    graph_height = max(box['bottom'] for box in node_boxes) - min(box['top'] for box in node_boxes)
    graph_viewport_height = await frame.locator('.viz2-graph-viewport').evaluate('e=>e.clientHeight')
    assert .65 <= graph_height / graph_viewport_height <= .75, graph_height
    if width == 1440 and not embedded:
        await page.screenshot(path=str(OUT / 'v77-05-graph-1440.png'))
    assert not errors, errors
    result = {'embedded': embedded, 'viewport': [width,height], 'rowTopDrift': drift, 'qkStartDrift': x_start_drift, 'meanLineDrift': x_mean_drift, 'twoStageMorph': {'forward45WidthChangeMax':max(abs(b['ghost']['width']/b['src']['width']-1) for b in at45),'forward45RemainingDistanceMax':max((((b['dst']['left']-b['ghost']['left'])**2+(b['dst']['cy']-b['ghost']['cy'])**2)/max((b['dst']['left']-b['src']['left'])**2+(b['dst']['cy']-b['src']['cy'])**2,1))**.5 for b in at45),'forward50AnchorMaxPx':max(abs(b['ghost']['left']-b['dst']['left']) for b in at50),'forward85AnchorMaxPx':max(abs(b['ghost']['left']-b['dst']['left']) for b in at85),'reverse45AnchorMaxPx':max(abs(b['ghost']['left']-b['src']['left']) for b in reverse45),'reverse45WidthRemainingMax':max(abs(b['ghost']['width']-b['dst']['width'])/max(abs(b['src']['width']-b['dst']['width']),1) for b in reverse45)}, 'controlsDrift': 0, 'canvasWidth': canvas['width'], 'ghostsDuringScrub': 48, 'ghostsAfterSettle': 0, 'graphLabelOverlap': overlaps, 'graphHeight': graph_height, 'consoleErrors': errors}
    await page.close()
    return result

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        results = []
        for embedded in [False, True]:
            for width,height in [(1440,900),(1920,1080)]:
                results.append(await run_case(browser,width,height,embedded))
        await browser.close()
    (OUT / 'v77-acceptance.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
    print(json.dumps(results,ensure_ascii=False,indent=2))

asyncio.run(main())
