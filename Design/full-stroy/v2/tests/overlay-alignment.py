"""Verify decision-dock alignment and evidence anchoring across modes and resizes."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'screenshots'
URL = 'http://127.0.0.1:4173/Design/full-stroy/v2/'
MEASURE = r'''() => {
  const rect = e => { const r=e.getBoundingClientRect(); return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,centerX:(r.left+r.right)/2}; };
  const box = s => rect(document.querySelector(s));
  const overlaps = (a,b) => a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
  const nodes=[...document.querySelectorAll('#scene .canvas-node')].map(n=>({id:n.dataset.runId||n.getAttribute('aria-label').split(' ')[0],...rect(n.querySelector('.bubble-disc,.bs-disc,circle')||n)}));
  const sheet=box('#alertDockSheet'),dock=box('#composerPopover'),card=box('#stageEvidenceCard'),pane=box('#canvasStagePane');
  const targetId=['#5','#9','#10'][Number(document.querySelector('#seqTrack .is-active').dataset.act)-1];
  const target=nodes.find(n=>n.id===targetId);
  return {sheet,dock,card,pane,target,centerDelta:Math.abs(sheet.centerX-dock.centerX),widthDelta:Math.abs(sheet.width-dock.width),dockGap:dock.top-sheet.bottom,
    cardSheetGap:sheet.top-card.bottom,cardHits:nodes.filter(n=>overlaps(card,n)).map(n=>n.id),sheetHits:nodes.filter(n=>overlaps(sheet,n)).map(n=>n.id),
    controlHits:['#topCenterBar','#schemePicker','.editorial-identity','#topActions'].filter(s=>document.querySelector(s)&&overlaps(card,box(s))),
    axisSheetHits:[...document.querySelectorAll('.landscape-x-tick')].filter(n=>overlaps(rect(n),sheet)).map(n=>n.textContent),
    anchorGap:Math.hypot(Math.max(0,target.left-card.right,card.left-target.right),Math.max(0,target.top-card.bottom,card.top-target.bottom))};
}'''
motion = "--motion" in sys.argv
errors,checks=[],[]
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(reduced_motion='no-preference' if motion else 'reduce')
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    for act in [2,3,4]:
        page.goto(URL+f'?act={act}')
        if motion: page.wait_for_timeout(3500)
        for mode in ['landscape','swimlane','bullseye-spiral','bullseye-sectors']:
            page.locator('#schemePickerTrigger').click()
            page.locator(f'[data-canvas-scheme="{mode}"]').click()
            for width,height in [(1280,800),(1440,900),(1600,900),(1440,900)]:
                page.set_viewport_size({'width':width,'height':height})
                page.wait_for_timeout(1100 if motion else 350)
                m=page.evaluate(MEASURE)
                context=(act,mode,width,height,m)
                assert m['centerDelta']==0 and m['widthDelta']==0,context
                assert m['dockGap']>=7,context
                assert not m['sheetHits'] and not m['axisSheetHits'],context
                assert not m['cardHits'] and not m['controlHits'],context
                assert m['cardSheetGap']>=12,context
                c,pane=m['card'],m['pane']
                assert c['left']>=pane['left']+12 and c['right']<=pane['right']-12,context
                assert c['top']>=pane['top']+72 and c['bottom']<=pane['bottom']-12,context
                assert m['anchorGap']<=240,context
                checks.append({'act':act,'mode':mode,'viewport':[width,height],**m})
                if mode=='landscape' and (act==2 or width==1440):
                    page.screenshot(path=str(OUT/f'act{act}-aligned-{width}.png'))
    # Full-screen Pass controls stay unobstructed; stepper remains in DOM for navigation.
    page.goto(URL+'?act=2')
    if motion: page.wait_for_timeout(3500)
    page.locator('[data-ev-action="open-pass-inspector"]').click()
    page.frame_locator('#toolModalIframe').get_by_text('分配内存地址',exact=True).wait_for()
    assert page.locator('#actSwitcher').evaluate('e=>Number(getComputedStyle(e).zIndex)') < page.locator('#toolModalBackdrop').evaluate('e=>Number(getComputedStyle(e).zIndex)')
    page.locator('#closeToolModalBtn').click()
    assert page.locator('#seqTrack [data-act="2"]').is_visible()
    assert not errors,errors
    result={'checks':checks,'errors':errors}
    (OUT/('overlay-alignment-motion-verification.json' if motion else 'overlay-alignment-verification.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'cases':len(checks),'maxCenterDelta':max(c['centerDelta'] for c in checks),'dockGaps':sorted(set(c['dockGap'] for c in checks)),'minimumCardSheetGap':min(c['cardSheetGap'] for c in checks),'maximumAnchorGap':max(c['anchorGap'] for c in checks),'errors':errors},ensure_ascii=False,indent=2))
    browser.close()
