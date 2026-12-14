"""Run with python3; uses the existing preview without starting/stopping it."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'screenshots' / 'six-act-inspector-isolation'
OUT.mkdir(exist_ok=True)
URL = os.environ.get('FULL_STORY_URL', 'http://127.0.0.1:4173/Design/full-stroy/v2/?act=5')
MODES = ['landscape', 'bullseye-spiral', 'bullseye-sectors', 'swimlane']
SNAPSHOT = """() => {
 const panel=document.querySelector('#inspectorPanel'), svg=document.querySelector('#inspectorRadarSvg');
 return {html:panel.innerHTML,text:panel.innerText,hidden:panel.hidden,
  radar:svg.outerHTML,tag:document.querySelector('#inspectorRadarTag').textContent,
  visuals:[svg,...svg.querySelectorAll('*')].map(e=>{
   const c=getComputedStyle(e);return {tag:e.tagName,points:e.getAttribute('points'),d:e.getAttribute('d'),
    cx:e.getAttribute('cx'),cy:e.getAttribute('cy'),fill:c.fill,stroke:c.stroke,
    strokeWidth:c.strokeWidth,strokeOpacity:c.strokeOpacity,opacity:c.opacity,
    fontWeight:c.fontWeight,transform:c.transform,animation:c.animationName};
  })};
}"""
ARM = """() => {
 window.panelObserver?.disconnect();window.panelMutations=[];
 window.panelObserver=new MutationObserver(ms=>window.panelMutations.push(...ms.map(m=>m.type+':'+m.attributeName)));
 window.panelObserver.observe(document.querySelector('#inspectorPanel'),{subtree:true,attributes:true,childList:true,characterData:true});
}"""

def node(page, run):
    return page.locator(f'#scene .canvas-node[data-run-id="{run}"]')

def select(page, run):
    # An open panel can physically cover nodes: select with a real click after closing it.
    if page.locator('#inspectorPanel').is_visible():
        page.locator('#closeInsPopBtn').click()
    node(page, run).click()
    page.mouse.move(800, 100)
    page.wait_for_timeout(250)
    assert page.locator('#inspectorRadarTag').inner_text().startswith('当前 '+run)

def mode(page, name):
    page.locator('#schemePickerTrigger').click()
    page.locator(f'[data-canvas-scheme="{name}"]').click()
    page.wait_for_timeout(700)

checks = []
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width':1600,'height':1100})
    page.set_default_timeout(6000)
    page.on('console', lambda m: errors.append('console: '+m.text) if m.type=='error' else None)
    page.on('pageerror', lambda e: errors.append('pageerror: '+str(e)))
    page.goto(URL)
    page.wait_for_timeout(1600)
    # Create the requested #12 through the existing panel controls, with no data injection.
    select(page, '#11')
    page.locator('#openCandidateFork').click()
    page.locator('#confirmForkBtn').click()
    page.wait_for_timeout(500)
    assert node(page, '#12').count() == 1
    assert page.locator('.landscape-x-tick').all_text_contents()[-1]=='Round 9'
    assert node(page, '#12').is_visible()
    for scheme in MODES:
        mode(page, scheme)
        for selected in ['#11', '#5', '#12']:
            select(page, selected)
            base = page.evaluate(SNAPSHOT)
            (OUT/f'{scheme}-{selected[1:]}-snapshot.json').write_text(json.dumps(base,ensure_ascii=False,indent=2)+'\n')
            page.evaluate(ARM)
            panel_box=page.locator('#inspectorPanel').bounding_box()
            count = [0]
            def unchanged(label):
                assert page.evaluate(SNAPSHOT) == base, (scheme, selected, label, 'panel changed')
                assert page.evaluate('window.panelMutations') == [], (scheme, selected, label, 'DOM mutation')
                count[0] += 1
            page.screenshot(path=str(OUT/f'{scheme}-{selected[1:]}-before.png'))
            actual_hovers, occluded = [], []
            for other in ['#0','#3','#5','#8','#12']:
                el=node(page, other)
                # Pick a point really owned by the node, excluding the overlaid panel.
                point=el.evaluate("""e=>{const b=e.getBoundingClientRect();
                 for(const fx of [.5,.25,.75])for(const fy of [.5,.25,.75]){
                  const x=b.x+b.width*fx,y=b.y+b.height*fy,t=document.elementFromPoint(x,y);
                  if(t&&e.contains(t))return {x,y};}return null;}""")
                if point:
                    page.mouse.move(point['x'],point['y'])
                    actual_hovers.append(other)
                else:
                    # Covered nodes are not physically reachable; exercise their delegated events too.
                    el.dispatch_event('pointerover', {'bubbles':True})
                    el.dispatch_event('pointerenter', {'bubbles':False})
                    occluded.append(other)
                unchanged('immediate hover '+other)
                page.wait_for_timeout(260)
                unchanged('settled hover '+other)
                if selected=='#11' and other=='#3':
                    page.screenshot(path=str(OUT/f'{scheme}-11-during-hover-3.png'))
                    box=tuple(round(panel_box[k]) for k in ['x','y'])
                    crop=(box[0]+2,box[1]+2,box[0]+round(panel_box['width'])-2,box[1]+round(panel_box['height'])-2)
                    a=Image.open(OUT/f'{scheme}-11-before.png').crop(crop)
                    b=Image.open(OUT/f'{scheme}-11-during-hover-3.png').crop(crop)
                    assert ImageChops.difference(a,b).getbbox() is None, (scheme,'panel pixel difference')
                el.dispatch_event('pointerout', {'bubbles':True})
                el.dispatch_event('pointerleave', {'bubbles':False})
                unchanged('leave '+other)
                el.dispatch_event('focusin', {'bubbles':True})
                unchanged('focus '+other)
                el.dispatch_event('focusout', {'bubbles':True})
                unchanged('blur '+other)
            # Decorative canvas surfaces use different handlers in each renderer.
            for surface in page.locator('#scene path, #scene [class*="band"], #scene [class*="ring"], #scene [class*="intervention"]').all()[::12]:
                for event in ['pointerover','pointerenter','pointermove','pointerout','pointerleave']:
                    surface.dispatch_event(event, {'bubbles':True})
                    unchanged('canvas decorative surface '+event)
            # Radar itself: every axis and vertex is passive, including its computed appearance.
            for axis in page.locator('[data-radar-axis]').all():
                dot=axis.locator(".ins-radar-dot").bounding_box()
                page.mouse.move(dot["x"]+dot["width"]/2,dot["y"]+dot["height"]/2)
                unchanged("radar vertex hover")
                axis.locator("text").hover()
                page.wait_for_timeout(40)
                unchanged('radar hover')
            for x,y in [(70,150),(300,920),(900,900),(20,20),(1595,1095)]:
                page.mouse.move(x,y,steps=6)
                unchanged('empty/outside motion')
            # A real drag on empty canvas exercises the existing marquee gesture (there is no pan handler).
            page.mouse.move(140,900)
            page.mouse.down()
            page.mouse.move(540,920,steps=12)
            unchanged('during canvas drag')
            page.mouse.up()
            page.wait_for_timeout(300)
            unchanged('after canvas drag')
            page.mouse.move(500,400)
            for delta in [-400,400]:
                page.mouse.wheel(0,delta)
                page.wait_for_timeout(100)
                unchanged('wheel '+str(delta))
            page.keyboard.down('Control')
            page.mouse.wheel(0,-250)
            page.keyboard.up('Control')
            page.wait_for_timeout(100)
            unchanged('control-wheel')
            page.locator('#stageSvg').dispatch_event('pointerleave')
            page.evaluate("window.dispatchEvent(new Event('blur'))")
            page.wait_for_timeout(100)
            unchanged('canvas leave/window blur')
            print('PASS',scheme,selected,count[0],flush=True)
            checks.append({'mode':scheme,'selected':selected,'exact_identity_assertions':count[0],
                           'real_hovers':actual_hovers,'covered_nodes_synthetic_events':occluded})
            page.evaluate('window.panelObserver.disconnect()')
            # Explicit internal toggles remain usable, and don't change selected evidence.
            page.locator('#inspectorPanel summary').click()
            assert page.locator('#inspectorPanel details').get_attribute('open') is not None
            assert page.locator('#inspectorRadarSvg').evaluate('(e)=>e.outerHTML') == base['radar']
            page.locator('#inspectorPanel summary').click()
            assert page.locator('#inspectorPanel details').get_attribute('open') is None
            page.locator('#closeInsPopBtn').click()
            assert page.locator('#inspectorPanel').is_hidden()
        # Clicking another visible node explicitly updates the complete selected panel.
        select(page,'#11')
        node(page,'#0').click()
        assert page.locator('#inspectorRadarTag').inner_text()=='当前 #0'
        assert '实验 #0' in page.locator('#inspectorPanel').inner_text()
    # A mode switch while opened must preserve the DOM and any expanded evidence.
    select(page,'#11')
    page.locator('#inspectorPanel summary').click()
    base=page.evaluate(SNAPSHOT)
    page.evaluate(ARM)
    for scheme in MODES:
        mode(page,scheme)
        assert page.evaluate(SNAPSHOT)==base, ('mode switch',scheme)
        assert page.evaluate('window.panelMutations')==[], ('mode switch mutation',scheme)
    page.evaluate('window.panelObserver.disconnect()')
    # Confirm canvas feedback still works, independently of the panel.
    mode(page,'landscape')
    page.mouse.move(800,100)
    page.wait_for_timeout(500)
    canvas_before=node(page,'#3').evaluate('(e)=>e.outerHTML')
    node(page,'#3').hover()
    page.wait_for_timeout(350)
    assert node(page,'#3').evaluate('(e)=>e.outerHTML')!=canvas_before
    assert page.evaluate(SNAPSHOT)==base
    # Open/close both tools; only the launch shell is in scope, not the embedded tools' functionality.
    page.locator('#inspectPerfLane').click()
    assert page.locator('#toolModalBackdrop').is_visible()
    page.locator('#closeToolModalBtn').click()
    if page.locator('#inspectorPanel').is_hidden():
        page.locator('#inspectorToggle').click()
    page.locator('#inspectComputeExplorer').click()
    assert page.locator('#toolModalBackdrop').is_visible()
    page.locator('#closeToolModalBtn').click()
    page.locator('[data-act="2"]').click()
    page.wait_for_timeout(4500)
    if not page.locator('#alertDockSheet').is_visible():
        page.locator('#alertReopenPill').click()
    assert page.locator('#alertDockSheet .ads-recommend').count()==1
    assert page.locator('[data-ads-opt="0"] .ads-recommend').count()==0
    badge=page.locator('[data-ads-opt="1"] .ads-recommend')
    assert badge.inner_text()=='推荐'
    assert badge.evaluate('(e)=>e.scrollWidth<=e.clientWidth')
    page.mouse.move(800,100)
    page.screenshot(path=str(OUT/'stagnation-option-2-recommended.png'))
    page.locator('[data-act="3"]').click()
    assert page.locator('#alertDockSheet .ads-recommend').count()==1
    assert not errors, errors
    report={'url':URL,'engine':browser.version,'checks':checks,'mode_switch_identity':True,
            'recommendation_badge_both_alerts_option_2':True,'canvas_hover_preserved':True,'panel_controls':True,'console_and_page_errors':errors,
            'gesture_note':'Actual drag is marquee selection; current v2 implements no pan or wheel zoom. Wheel/control-wheel inputs were tested without adding zoom behavior.'}
    (OUT/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(report,ensure_ascii=False,indent=2))
    browser.close()
