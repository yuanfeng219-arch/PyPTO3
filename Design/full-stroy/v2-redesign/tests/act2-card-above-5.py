"""Compile-intercept card belongs directly to #5 in both stage layouts."""
import json
import math
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:4173/Design/full-stroy/v2/'
MEASURE = r"""() => {
 const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,centerX:(r.left+r.right)/2,width:r.width};};
 const box=s=>rect(document.querySelector(s));
 const hit=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 const nodes=[...document.querySelectorAll('#scene .canvas-node')].map(n=>({id:n.dataset.runId,...rect(n.querySelector('.bubble-disc,.bs-disc,circle')||n)}));
 const five=nodes.find(n=>n.id==='#5'),seven=nodes.find(n=>n.id==='#7'),card=box('#stageEvidenceCard'),sheet=box('#alertDockSheet'),dock=box('#composerPopover');
 const clearance=Math.hypot(Math.max(0,seven.left-card.right,card.left-seven.right),Math.max(0,seven.top-card.bottom,card.top-seven.bottom));
 return {card,five,seven,nodes,gap:five.top-card.bottom,sevenClearance:clearance,
  cardHits:nodes.filter(n=>hit(n,card)).map(n=>n.id),
  controlHits:['#topCenterBar','#schemePicker','#topActions','.editorial-identity'].filter(s=>hit(box(s),card)),
  sheetHit:hit(card,sheet),centerDelta:Math.abs(sheet.centerX-dock.centerX),widthDelta:Math.abs(sheet.width-dock.width),
  calloutVisible:[...document.querySelectorAll('.landscape-callout[data-run-id="#7"]')].some(n=>getComputedStyle(n).display!=='none')};
}"""
errors, checks = [], []
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(reduced_motion='reduce')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    for width,height in [(1280,800),(1440,900),(1600,900)]:
        page.set_viewport_size(dict(width=width,height=height))
        for act in [2,3,4,5]:
            page.goto(URL+f'?act={act}')
            for mode in (['landscape','swimlane'] if act==2 else ['landscape']):
                page.locator('#schemePickerTrigger').click()
                page.locator(f'[data-canvas-scheme="{mode}"]').click()
                page.wait_for_timeout(350)
                m = page.evaluate(MEASURE)
                context = (width,act,mode,m)
                if act==2:
                    assert m['card']['left']<=m['five']['centerX']<=m['card']['right'],context
                    assert 14<=m['gap']<=24,context
                    assert not m['cardHits'] and not m['controlHits'] and not m['sheetHit'],context
                    assert m['centerDelta']==m['widthDelta']==0,context
                    if mode=='landscape':
                        assert m['seven']['right']<m['five']['left'],context
                        assert not m['calloutVisible'],context
                    name=f'act2-card-above-5-{width}.png' if mode=='landscape' else f'act2-card-above-5-swimlane-{width}.png'
                    page.screenshot(path=str(ROOT/'screenshots'/name))
                if mode=='landscape':
                    # Round 3 pair and adjacent #4/#6 must remain fully separated.
                    nodes={n['id']:n for n in m['nodes']}
                    for first,second in [('#7','#5'),('#4','#7'),('#4','#5'),('#7','#6'),('#5','#6')]:
                        if first not in nodes or second not in nodes: continue
                        a,b=nodes[first],nodes[second]
                        distance=math.hypot(a['centerX']-b['centerX'],(a['top']+a['bottom']-b['top']-b['bottom'])/2)
                        assert distance>(a['width']+b['width'])/2,context
                    if act==5 and width==1440:
                        page.screenshot(path=str(ROOT/'screenshots/act5-landscape-after-r3-split.png'))
                checks.append(dict(act=act,mode=mode,viewport=[width,height],**m))
    assert not errors,errors
    (ROOT/'screenshots/act2-card-above-5-verification.json').write_text(json.dumps(dict(checks=checks,errors=errors),ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'cases':len(checks),'act2':[dict(viewport=c['viewport'],mode=c['mode'],centerX=c['five']['centerX'],cardBounds=[c['card']['left'],c['card']['right']],gap=c['gap'],sevenClearance=c['sevenClearance']) for c in checks if c['act']==2],'errors':errors},ensure_ascii=False,indent=2))
    browser.close()
