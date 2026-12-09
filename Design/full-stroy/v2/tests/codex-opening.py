"""Four-act opening and automatic evolution checks against the local preview."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'screenshots'
URL = 'http://127.0.0.1:4173/Design/full-stroy/v2/'
errors, checks = [], []
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width':1440,'height':900})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    clock_active = False
    def shot(name):
        page.mouse.move(20, 20)
        if clock_active: page.clock.run_for(1200)
        else: page.wait_for_timeout(250)
        page.screenshot(path=str(OUT / (name + '.png')), animations='disabled')
    def act(n):
        page.locator(f'#seqTrack [data-act="{n-1}"]').click()
        page.wait_for_timeout(500)
        assert page.locator('#seqTrack .is-active').inner_text() == str(n)
    banned = ['婚礼','2024','individual-economy-atlas','codex-usage-menubar','ascend c','pypto项目','对比大疆','You are working inside Orca','整理微信文章提示词','研究国内创作者商业生态','评估图片网格拉伸工具难度','主导航 Tab','LS','你的 Dot']
    for width, height in [(1440,900),(1280,800)]:
        page.set_viewport_size({'width':width,'height':height})
        page.goto(URL)
        for theme in ['dark','light']:
            if page.locator('html').get_attribute('data-theme') != theme:
                page.locator('#themeToggleBtn').click()
            assert page.locator('#codexIntroHero').is_visible()
            assert page.locator('#codexIntroHero h1').inner_text() == '我们要构建什么？'
            assert not page.locator('#codexIntroConversation').is_visible()
            assert '从头帮我写一个' in page.locator('#codexIntroInput').input_value()
            assert page.locator('#seqTrack button').all_text_contents() == ['1','2','3','4']
            text=page.locator('#codexIntroStage').inner_text()
            assert not any(t in text for t in banned)
            assert 'pypto-kernels' in text and '项目' in text and '最近' in text
            for selector in ['.codex-icon-rail','.codex-sidebar','#codexIntroHero','#codexIntroComposer','#actSwitcher']:
                el=page.locator(selector)
                assert el.is_visible()
                box=el.bounding_box()
                assert 0 <= box['x'] and 0 <= box['y'] and box['x']+box['width'] <= width+1 and box['y']+box['height'] <= height+1, (width,theme,selector,box)
            assert page.evaluate('document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth')
            assert page.locator('#codexIntroStage').evaluate('e=>e.scrollHeight<=e.clientHeight')
            assert page.locator('.codex-sidebar').evaluate('e=>e.scrollHeight<=e.clientHeight')
            assert page.locator('#codexIntroInput').evaluate('e=>e.scrollHeight<=e.clientHeight')
            if theme=='light':
                assert page.locator('#codexIntroStage').evaluate('e=>getComputedStyle(e).backgroundColor') == 'rgb(255, 255, 255)'
            shot(f'act1-codex-start-{theme}-{width}')
            if width==1280 and theme=='dark': shot('act1-codex-start-1280')
            page.locator('#codexSendBtn').click()
            assert page.locator('#codexIntroConversation').is_visible()
            assert '默认 ≤ +10%' in page.locator('.codex-contract').inner_text()
            assert '未单独指定，沿用默认' in page.locator('.codex-contract').inner_text()
            card=page.locator('.codex-contract').bounding_box()
            composer=page.locator('#codexIntroComposer').bounding_box()
            assert card['y']+card['height'] < composer['y'], (width,theme,card,composer)
            assert page.locator('#codexIntroInput').input_value() == ''
            if width==1440 and theme=='dark': shot('act1-codex-constraint-dark-1440')
            page.locator('#codexNewChatBtn').click()
            assert page.locator('#codexIntroHero').is_visible()
            checks.append(f'Act 1 two manual beats, privacy, bounds {theme} {width}×{height}')
    page.set_viewport_size({'width':1440,'height':900})
    page.goto(URL)
    page.locator('#codexIntroInput').press('Enter')
    assert page.locator('#codexIntroConversation').is_visible()
    page.locator('#codexLaunchCanvasBtn').click()
    page.wait_for_timeout(250)
    assert page.locator('#seqTrack .is-active').inner_text() == '2'
    assert page.locator('#edFocalLatency').inner_text() == '482.0 μs'
    shot('act2-after-launch')
    shot('act2-anim-r0')
    # Clock-controlled replay verifies each discrete round without skipping timers.
    page.clock.install(time=0)
    page.clock.pause_at(1000)
    clock_active = True
    for mode in ['landscape','swimlane','bullseye-spiral','bullseye-sectors']:
        page.locator('#seqTrack [data-act="1"]').click()
        if mode != 'landscape':
            page.locator('#schemePickerTrigger').click()
            page.locator(f'[data-canvas-scheme="{mode}"]').click()
        assert page.locator('#scene .canvas-node').count() == 1
        assert not page.locator('#alertDockSheet').is_visible()
        for round_num,count,latency in [(1,3,'436.0'),(2,5,'398.0'),(3,8,'395.0'),(4,9,'395.0'),(5,10,'393.1')]:
            page.clock.run_for(740)
            assert page.locator('#scene .canvas-node').count() == count,(mode,round_num)
            assert page.locator('#edFocalLatency').inner_text() == latency+' μs'
            axis_selector = '.landscape-x-tick' if mode=='landscape' else '.bs-wave-label' if mode.startswith('bullseye') else '.stage-wave-label'
            if mode=='landscape':
                assert page.locator(axis_selector).all_text_contents() == ['R0 基线']+[f'Round {i}' for i in range(1,round_num+1)]
            else:
                text=page.locator('#canvasWorkbench').text_content()
                assert f'Round {round_num}' in text, (mode, round_num, text)
                assert f'Round {round_num+1}' not in text
            assert not page.locator('#alertDockSheet').is_visible()
            assert page.locator('#scene .stage-stall-label').count() == 0
        page.clock.run_for(550)
        assert page.locator('#alertDockSheet').is_visible()
        assert page.locator('#stageEvidenceCard').is_visible()
        badge=page.locator('[data-ads-opt="1"] .ads-recommend')
        assert badge.inner_text()=='推荐'
        assert badge.evaluate('e=>getComputedStyle(e).marginLeft')=='7px'
        assert page.locator('#scene .stage-stall-label').count() >= 1
        if mode=='landscape': shot('act2-settled-alert')
        checks.append(f'Act 2 {mode}: 5 × 740ms + 550ms, progressive axis/nodes/metrics and automatic alert')
    # Expert choices advance through the two remaining acts.
    page.locator('#schemePickerTrigger').click()
    page.locator('[data-canvas-scheme="landscape"]').click()
    page.locator('[data-ads-opt="1"]').click()
    assert page.locator('#seqTrack .is-active').inner_text()=='3'
    assert page.locator('#scene .canvas-node').count()==11
    assert '#10' in page.locator('#stageEvidenceCard').inner_text()
    assert page.locator('#scene [data-intervention-id="ha-refute"]').count()==1
    shot('act3-boundary-alert')
    page.locator('[data-ads-opt="1"]').click()
    assert page.locator('#seqTrack .is-active').inner_text()=='4'
    assert page.locator('#edFocalLatency').inner_text()=='214.0 μs'
    assert page.locator('#cdExpandVer').inner_text()=='v3'
    shot('act4-converged')
    page.locator('#scene [data-intervention-id="ha-fork"] circle').click()
    assert '◆ 路线分岔' in page.locator('#interventionCard').inner_text()
    assert page.locator('#interventionCard .iv-options,.iv-choice-note,.iv-cta-block').count()==0
    page.locator('#closeInterventionBtn').click()
    page.locator('#scene .canvas-node[data-run-id="#11"]').click()
    before=page.locator('#inspectorRadarSvg').evaluate('e=>e.outerHTML')
    page.locator('#scene .canvas-node[data-run-id="#3"]').hover()
    page.clock.run_for(300)
    assert page.locator('#inspectorRadarSvg').evaluate('e=>e.outerHTML')==before
    assert '6/6' in page.locator('#inspectorRadarPassCount').inner_text()
    checks.append('Act 3 decision → Act 4, 214.0 μs, v3, 6/6, streamlined Fork and radar isolation')
    # Cancel pending round timers on act/view/detail/modal changes.
    for target in ['act','view','compare','inspector','modal']:
        page.locator('#seqTrack [data-act="1"]').click()
        if target=='act': page.locator('#seqTrack [data-act="2"]').click()
        elif target=='view': page.locator('#viewBtnGate').click()
        elif target=='compare': page.locator('#viewBtnDiff').click()
        elif target=='inspector': page.locator('#inspectorToggle').click()
        else: page.locator('#auditToggle').click()
        before=page.locator('#scene').inner_html()
        page.clock.run_for(6000)
        if target!='act': assert page.locator('#scene .canvas-node').count()==1, target
        if target=='act': assert page.locator('#seqTrack .is-active').inner_text()=='3'
    checks.append('Pending timers cancel on act, gate/compare view, inspector and audit modal')
    page.locator('#seqTrack [data-act="0"]').click()
    assert page.locator('#codexIntroHero').is_visible()
    assert '从头帮我写一个' in page.locator('#codexIntroInput').input_value()
    assert page.locator('.modal-backdrop:visible,.floating-panel:visible').count()==0
    for n in range(1,5):
        page.goto(URL+f'?act={n}')
        assert page.locator('#seqTrack .is-active').inner_text()==str(n)
    page.emulate_media(reduced_motion='reduce')
    page.goto(URL+'?act=2')
    assert page.locator('#scene .canvas-node').count()==10
    assert page.locator('#alertDockSheet').is_visible()
    checks.append('URL ?act=1..4 and immediate reduced-motion settlement')
    assert not errors, errors
    (OUT/'codex-opening-verification.json').write_text(json.dumps({'checks':checks,'errors':errors},ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'checks':checks,'errors':errors},ensure_ascii=False,indent=2))
    browser.close()
