"""Five-act opening and automatic evolution checks against the local preview."""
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
            assert page.locator('#seqTrack button').all_text_contents() == ['1','2','3','4','5']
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
    responses=[]
    page.on('response',lambda r: responses.append({'url':r.url,'status':r.status}))
    for mode in ['landscape','swimlane','bullseye-spiral','bullseye-sectors']:
        page.locator('#seqTrack [data-act="1"]').click()
        if mode != 'landscape':
            page.locator('#schemePickerTrigger').click()
            page.locator(f'[data-canvas-scheme="{mode}"]').click()
        assert page.locator('#scene .canvas-node').count() == 1
        assert not page.locator('#alertDockSheet').is_visible()
        for round_num,count,latency in [(1,3,'436.4'),(2,5,'398.0'),(3,7,'398.0')]:
            page.clock.run_for(720)
            assert page.locator('#scene .canvas-node').count() == count,(mode,round_num)
            assert page.locator('#edFocalLatency').inner_text() == latency+' μs'
            if mode=='landscape':
                assert page.locator('.landscape-x-tick').all_text_contents() == ['R0 基线']+[f'Round {i}' for i in range(1,round_num+1)]
            else:
                text=page.locator('#canvasWorkbench').text_content()
                assert f'Round {round_num}' in text
                assert f'Round {round_num+1}' not in text
            assert not page.locator('#alertDockSheet').is_visible()
            assert page.locator('#scene .stage-stall-label').count() == 0
        page.clock.run_for(550)
        assert sorted(page.locator('#scene .canvas-node').evaluate_all('(ns)=>ns.map(n=>n.dataset.runId)')) == ['#0','#1','#2','#3','#4','#5','#7']
        assert page.locator('#edFocalLatency').inner_text()=='398.0 μs'
        assert '7/30' in page.locator('#canvasWorkbench').inner_text()
        assert '#5 · +42 KB' in page.locator('#stageEvidenceCard').inner_text()
        assert '编译期 UB 越界拦截' in page.locator('#stageEvidenceCard').inner_text()
        assert page.locator('#alertDockSheet').is_visible()
        badge=page.locator('[data-ads-opt="1"] .ads-recommend')
        assert badge.inner_text()=='推荐'
        assert badge.evaluate('e=>getComputedStyle(e).marginLeft')=='7px'
        assert page.locator('#scene .canvas-node[data-run-id="#5"]').is_visible()
        checks.append(f'Act 2 {mode}: 3 × 720ms + 550ms, R0 → Round 3, 7 exact runs, no #6, automatic UB intercept')
    page.locator('#schemePickerTrigger').click()
    page.locator('[data-canvas-scheme="landscape"]').click()
    page.clock.run_for(1200)
    node5=page.locator('#scene .canvas-node[data-run-id="#5"]')
    n5=node5.bounding_box(); dock=page.locator('#alertDockSheet').bounding_box()
    assert n5['y']+n5['height'] < dock['y'],(n5,dock)
    shot('act2-pass-intercept')
    shot('causal-act2-r3-1440')
    page.locator('[data-ev-action="open-pass-inspector"]').click()
    frame=page.frame_locator('#toolModalIframe')
    assert page.locator('#toolModalSwitch').is_hidden()
    assert page.locator('#toolModalModeTitle').inner_text()=='Pass 编译观测 · qk_pv'
    assert page.locator('#toolModalTitle').inner_text()=='#5 · P36 内存地址分配'
    assert page.locator('#refuteWithEvidenceBtn').inner_text()=='沉淀禁区并继续'
    frame.get_by_text('分配内存地址',exact=True).wait_for()
    assert 'qk_pv' in frame.locator('body').inner_text()
    shot('act2-pass-modal-open')
    page.locator('#closeToolModalBtn').click()
    assert page.locator('#seqTrack .is-active').inner_text()=='2'
    assert page.locator('#stageEvidenceCard').is_visible()
    page.locator('[data-ev-action="open-pass-inspector"]').click()
    frame.get_by_text('分配内存地址',exact=True).wait_for()
    page.locator('#refuteWithEvidenceBtn').click()
    assert page.locator('#seqTrack .is-active').inner_text()=='3'
    assert page.locator('#scene .canvas-node').count()==7
    for round_num,count in [(4,8),(5,9),(6,10)]:
        page.clock.run_for(700)
        assert page.locator('#scene .canvas-node').count()==count
        assert page.locator(f'#scene .canvas-node[data-run-id="#{ {4:6,5:8,6:9}[round_num] }"]').count()==1
        assert page.locator('#edFocalLatency').inner_text()==('393.1 μs' if round_num==6 else '394.6 μs')
        assert page.locator('#scene .stage-stall-label').count()==0
        assert page.locator('.landscape-x-tick').all_text_contents()==['R0 基线']+[f'Round {i}' for i in range(1,round_num+1)]
        assert not page.locator('#alertDockSheet').is_visible()
    page.clock.run_for(550)
    assert '#9' in page.locator('#stageEvidenceCard').inner_text()
    assert '10/30' in page.locator('#canvasWorkbench').inner_text()
    assert page.locator('#stageEvidenceCard svg[role="img"]').get_attribute('aria-label').startswith('#9 24 核负载分布')
    assert page.locator('#scene .stage-stall-label').count()>=1
    assert page.locator('[data-ads-opt="1"] .ads-recommend').evaluate('e=>getComputedStyle(e).marginLeft')=='7px'
    shot('act3-stagnation-settled')
    shot('causal-act3-r6-1440')
    checks.append('Pass iframe HTTP 200 with qk_pv / P36; back preserves Act 2; modal commit → Act 3: 3 × 700ms + 550ms')
    page.locator('[data-ads-opt="1"]').click()
    assert page.locator('#seqTrack .is-active').inner_text()=='4'
    assert page.locator('#scene .canvas-node').count()==11
    assert '#10' in page.locator('#stageEvidenceCard').inner_text()
    shot('causal-act4-r7-1440')
    assert page.locator('#scene [data-intervention-id="ha-refute"]').count()==1
    assert 'Round 7' in page.locator('.landscape-x-tick').all_text_contents()
    page.locator('[data-ads-opt="1"]').click()
    assert page.locator('#seqTrack .is-active').inner_text()=='5'
    assert page.locator('#edFocalLatency').inner_text()=='214.0 μs'
    assert page.locator('#cdExpandVer').inner_text()=='v3'
    assert 'Round 8' in page.locator('.landscape-x-tick').all_text_contents()
    shot('act5-converged')
    shot('causal-act5-r8-1440')
    page.locator('#schemePickerTrigger').click()
    page.locator('[data-canvas-scheme="swimlane"]').click()
    shot('causal-act5-swimlane-1440')
    page.locator('#schemePickerTrigger').click()
    page.locator('[data-canvas-scheme="landscape"]').click()
    page.clock.run_for(1200)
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
    page.locator('#inspectPassInspector').click()
    assert page.locator('#toolModalTitle').inner_text()=='#11 · P36 内存复用'
    assert page.locator('#refuteWithEvidenceBtn').inner_text()=='返回画布'
    page.locator('#refuteWithEvidenceBtn').click()
    assert page.locator('#seqTrack .is-active').inner_text()=='5'
    checks.append('Act 4 Round 7 #10 → Act 5 Round 8 #11, 214.0 μs, v3, 6/6, streamlined Fork and radar isolation')
    page.locator('#viewBtnDiff').click()
    page.clock.run_for(1000)
    assert page.locator('.cmp-tools [data-compare-tool="pass-inspector"]').count()>=2
    # Band boundaries align exactly with the sticky round header.
    alignment=page.locator('.cmp-columns').evaluate_all('(rows)=>rows.map(r=>[...r.children].map(c=>Math.round(c.getBoundingClientRect().left*100)/100))')
    assert alignment and all(row==alignment[0] for row in alignment),alignment
    assert page.locator('.cmp-columns>article').evaluate_all('(ns)=>ns.every(n=>["0px","0px"].every((v,i)=>getComputedStyle(n)[i?"borderRightWidth":"borderLeftWidth"]===v))')
    assert '184 / 192 KB' in page.locator('#view-diff').inner_text()
    assert page.locator('.cmp-col-header').evaluate('e=>getComputedStyle(e).position')=='sticky'
    memory_row=page.locator('[data-row-key="mem-vecKB"]').first
    memory_row.hover()
    assert page.locator('[data-row-key="mem-vecKB"].is-row-focus').count()==len(alignment[0])
    assert page.locator('[data-band="hardware"].has-row-focus').count()==1
    shot('five-act-compare-pass-tools')
    compare_button=page.locator('.cmp-tools [data-compare-tool="pass-inspector"]').last
    compare_button.click()
    frame.get_by_text('分配内存地址',exact=True).wait_for()
    assert page.locator('#toolModalSwitch').is_hidden()
    page.locator('#closeToolModalBtn').click()
    checks.append('Compare: 0px cross-band column misalignment, zero cage borders, 184 / 192 KB, live Pass entry')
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
    for n in range(1,6):
        page.goto(URL+f'?act={n}')
        assert page.locator('#seqTrack .is-active').inner_text()==str(n)
    page.emulate_media(reduced_motion='reduce')
    page.goto(URL+'?act=2')
    assert page.locator('#scene .canvas-node').count()==7
    assert page.locator('#alertDockSheet').is_visible()
    page.goto(URL+'?act=3')
    assert page.locator('#scene .canvas-node').count()==10
    assert '#9' in page.locator('#stageEvidenceCard').inner_text()
    assert any(r['status']==200 and 'pass-unified-optimized.html' in r['url'] for r in responses)
    assert not [r for r in responses if r['status']>=400],responses
    checks.append('URL ?act=1..5 and immediate reduced-motion settlement for both animated acts')
    assert not errors, errors
    (OUT/'codex-opening-verification.json').write_text(json.dumps({'checks':checks,'errors':errors},ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'checks':checks,'errors':errors},ensure_ascii=False,indent=2))
    browser.close()
