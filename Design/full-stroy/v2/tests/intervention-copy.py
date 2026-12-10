"""Check intervention copy against the running local preview; no external app writes."""
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'screenshots' / 'six-act-intervention-copy'
OUT.mkdir(exist_ok=True)
URL = 'http://127.0.0.1:4173/Design/full-stroy/v2/?act=5'
BANNED = re.compile(r'策略分岔|阶段动作|返回 Act|历史终态|历史故事转场|后续历史记录|非已验证结果|（拟定）|尚未拍板的选项不会自动生效|进入 Act|Act\s*[1-5]|重演|查看原因不等于批准|未产生新结果')
errors, checks = [], []
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width':1600,'height':1100})
    page.set_default_timeout(6000)
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_timeout(1500)

    def clean(selector, name, decided=False):
        panel = page.locator(selector)
        assert panel.is_visible(), name
        text = panel.inner_text()
        attrs = panel.evaluate("e=>[...e.querySelectorAll('[aria-label],[data-tip],[title],[placeholder]')].map(x=>[x.getAttribute('aria-label'),x.getAttribute('data-tip'),x.title,x.getAttribute('placeholder')].filter(Boolean).join(' ')).join(' ')")
        assert not BANNED.search(text + attrs), (name, text, attrs)
        if decided:
            assert panel.locator('.iv-options,.iv-choice-note,.iv-cta-block,.iv-view-note,.ad-options,#ivRevealBtn').count() == 0, name
        checks.append({'name':name,'text':text,'height':panel.bounding_box()['height']})
        return panel

    def shot(name):
        page.wait_for_function("document.querySelector('#toastContainer').childElementCount === 0")
        page.mouse.move(800,100)
        page.wait_for_timeout(150)
        page.screenshot(path=str(OUT / (name + '.png')))

    # Keep legacy fixture names; map their historical stages to the five-act story.
    def act(n):
        page.locator(f'[data-act="{ {4:3,3:2,1:1}[n] }"]').click()
        page.wait_for_timeout(4500 if n==3 else 350)

    # Actual diamond clicks exercise the normal historical routing.
    for key, name in [('ha-fork','act5-fork'),('ha-refute','act5-refute')]:
        page.locator(f'#scene [data-intervention-id="{key}"] circle').click()
        panel = clean('#interventionCard',name,True)
        assert panel.locator('.iv-pill').inner_text() == ('◆ 路线分岔' if key == 'ha-fork' else '◆ 反证转编排')
        assert panel.locator('.cc-ctx').first.inner_text() == ('#10 → #11' if key == 'ha-fork' else '#9 → #10')
        shot(name)
        page.locator('#closeInterventionBtn').click()

    page.locator('#auditToggle').click()
    clean('#auditPanel','act5-audit',True)
    assert page.locator('#auditPanelSub').inner_text() == '已全部确认'
    assert page.locator('#auditPanel .ad-card').count() == 3
    shot('act5-audit')
    # Gate modal is also decided and must contain no choices.
    page.locator('[data-ad-action="open-iv-gate"]').click()
    clean('#interventionCard','act5-gate',True)
    page.locator('#closeInterventionBtn').click()
    page.locator('[data-ad-action="open-v1v3-card"]').click()
    clean('#contractChangeCard','act5-contract')
    shot('act5-contract')
    page.locator('#closeContractChangeBtn').click()
    page.locator('#openLedgerBtn').click()
    clean('#auditDrawerBody','act5-ledger')
    page.locator('#closeAuditDrawerBtn').click()

    act(4)
    page.locator('#scene [data-intervention-id="ha-refute"] circle').click()
    clean('#interventionCard','act4-refute',True)
    shot('act4-refute')
    page.locator('#closeInterventionBtn').click()
    clean('#alertDockSheet','act4-dock')
    assert page.locator('#alertDockSheet .ads-recommend').count() == 1
    shot('act4-dock')
    page.locator('#auditToggle').click()
    clean('#auditPanel','act4-audit')
    assert page.locator('[data-decision="dec-orchestrate"] .ad-options').count() == 0
    assert page.locator('[data-decision="dec-tighten-v3"] .ad-options').count() == 1
    assert page.locator('[data-decision="dec-fork-fastpath"] .ad-options').count() == 0
    assert page.locator('[data-decision="dec-fork-fastpath"] .ad-status-note').inner_text() == '需先确认门禁'
    page.locator('[data-ad-action="open-v1v3-card"]').click()
    clean('#contractChangeCard','act4-contract-pending')
    assert '待确认 · 当前仍为 v1' in page.locator('#contractChangeCard').inner_text()
    page.locator('#closeContractChangeBtn').click()
    # A real option changes gate state and removes its options, while unlocking fork.
    page.locator('[data-ad-opt="opt-tighten-v3"]').click()
    assert page.locator('[data-decision="dec-tighten-v3"] .ad-options').count() == 0
    assert page.locator('[data-decision="dec-fork-fastpath"] .ad-options').count() == 1
    page.locator('[data-ad-action="open-v1v3-card"]').click()
    clean('#contractChangeCard','act4-contract-applied')
    assert 'v3 已生效 · 待选恢复方案' in page.locator('#contractChangeCard').inner_text()
    page.locator('#closeContractChangeBtn').click()
    # Current fork details route to the stage evidence/dock; #11 is not on canvas yet.
    page.locator('[data-ad-action="open-iv-fork"]').click()
    clean('#stageEvidenceCard','act4-evidence')
    clean('#alertDockSheet','act4-fork-dock')

    act(3)
    clean('#alertDockSheet','act3-dock')
    assert page.locator('#scene .canvas-node').count()==10
    assert page.locator('.landscape-x-tick').all_text_contents()[-1]=='Round 6'
    assert page.locator('#alertDockSheet .ads-recommend').count() == 1
    assert page.locator('[data-ads-opt="0"] .ads-recommend').count() == 0
    assert page.locator('[data-ads-opt="1"] .ads-recommend').inner_text() == '推荐'
    shot('act3-dock')
    page.locator('#auditToggle').click()
    page.locator('[data-ad-action="open-iv-refute"]').click()
    clean('#stageEvidenceCard','act3-evidence')
    shot('act3-evidence')
    # Custom feedback must not disclose presentation stage.
    page.locator('#alertDockInput').fill('检查核间分配')
    page.locator('#alertDockSendBtn').click()
    clean('#alertDockSheet','act3-custom-feedback')
    # Recommendation remains one line at both requested widths.
    for width in [1280,1600]:
        page.set_viewport_size({'width':width,'height':1100})
        badge=page.locator('[data-ads-opt="1"] .ads-recommend')
        assert badge.evaluate('(e)=>e.scrollWidth<=e.clientWidth')
        shot(f'act3-dock-{width}')
    page.set_viewport_size({'width':1600,'height':1100})

    # Undecided classic modal retains a working reveal/choice path.
    act(1)
    page.locator('#auditToggle').click()
    page.locator('[data-ad-action="open-iv-refute"]').click()
    clean('#interventionCard','act1-refute-unviewed')
    assert page.locator('#ivRevealBtn').inner_text() == '查看原因'
    page.locator('#ivRevealBtn').click()
    clean('#interventionCard','act1-refute-viewed')
    assert page.locator('#interventionCard .iv-opt-row').count() == 2
    assert '选择方案' in page.locator('#interventionCard').inner_text()
    page.locator('[data-iv-choice="prune-dispatch"]').click()
    clean('#interventionCard','act1-refute-decided',True)
    assert page.locator('#interventionCard .cc-block-title').inner_text() == '已转向核间编排'
    assert not errors, errors
    report={'url':URL,'engine':browser.version,'checks':checks,'console_and_page_errors':errors,
            'screenshots':sorted(x.name for x in OUT.glob('*.png'))}
    if (OUT/'verification.json').exists():
        previous = json.loads((OUT/'verification.json').read_text())
        if 'height_comparison' in previous:
            report['height_comparison'] = previous['height_comparison']
    (OUT/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'checks':len(checks),'errors':errors,'heights':{c['name']:c['height'] for c in checks},'screenshots':report['screenshots']},ensure_ascii=False,indent=2))
    browser.close()
