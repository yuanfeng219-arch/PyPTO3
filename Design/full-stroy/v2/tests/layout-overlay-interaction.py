"""Hit-test and interaction checks for the floating decision sheet over the open canvas."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'screenshots'
BASE = 'http://127.0.0.1:4186/Design/full-stroy/v2/'

PROBE = r'''(pts) => {
  const name = e => e ? (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '')) : null;
  const at = (x, y) => { const e = document.elementFromPoint(x, y); return {tag: name(e), inSvg: !!(e && e.closest && e.closest('#stageSvg')), inSheet: !!(e && e.closest && e.closest('#alertDockSheet')), inDock: !!(e && e.closest && e.closest('#composerPopover'))}; };
  return pts.map(p => ({label: p[2], x: p[0], y: p[1], hit: at(p[0], p[1])}));
}'''


def run():
    out, errors = {}, []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(reduced_motion='reduce')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

        page.set_viewport_size({'width': 1440, 'height': 900})
        page.goto(BASE + '?act=2&round=3&paused=1', wait_until='load')
        page.wait_for_timeout(1100)

        box = page.evaluate("""()=>{const i=document.querySelector('#alertDockInput').getBoundingClientRect();
          const d=document.querySelector('#alertDockSendBtn').getBoundingClientRect();
          return {input:[i.left+i.width/2,i.top+i.height/2], send:[d.left+d.width/2,d.top+d.height/2]};}""")
        pts = [
            [720, 160, 'upper canvas'],
            [200, 300, 'left canvas'],
            [300, 600, 'canvas under no overlay'],
            [round(box['input'][0]), round(box['input'][1]), 'sheet input'],
            [round(box['send'][0]), round(box['send'][1]), 'sheet send'],
        ]
        out['hitTest'] = page.evaluate(PROBE, pts)

        page.click('#alertDockInput')
        page.type('#alertDockInput', '检查精度超差的 Tensor', delay=8)
        out['sheetTyping'] = page.evaluate(
            "()=>({value:document.querySelector('#alertDockInput').value, sendDisabled:document.querySelector('#alertDockSendBtn').disabled, focused:document.activeElement.id})")

        # marquee over a canvas region that contains #0/#1/#2 while the sheet is open
        page.mouse.move(140, 500)
        page.mouse.down()
        page.mouse.move(540, 660, steps=14)
        page.mouse.up()
        page.wait_for_timeout(450)
        out['marquee'] = page.evaluate(
            "()=>({bar:!document.getElementById('compareSelectionBar').hidden, text:document.getElementById('compareSelectionText')?.textContent})")
        page.evaluate("document.getElementById('compareSelectedClearBtn')?.click()")
        page.wait_for_timeout(250)

        # node click on uncovered canvas opens the inspector
        nb = page.evaluate("""()=>{const n=[...document.querySelectorAll('#scene .canvas-node')].map(n=>{const r=(n.querySelector('.bubble-disc,.bs-disc,circle')||n).getBoundingClientRect();return {id:n.dataset.runId,l:r.left,t:r.top,r:r.right,b:r.bottom}}).filter(n=>n.id==='#0');return n[0]}""")
        if nb:
            page.mouse.click((nb['l']+nb['r'])/2, (nb['t']+nb['b'])/2)
            page.wait_for_timeout(500)
            out['nodeClick'] = page.evaluate(
                "()=>({inspector:!document.getElementById('inspectorPanel')?.hidden, title:document.querySelector('#inspectorPanel')?.textContent?.trim().slice(0,24)})")
            page.keyboard.press('Escape')
            page.wait_for_timeout(300)

        # sheet close / reopen keeps the drawing untouched
        page.keyboard.press('Escape')
        page.wait_for_timeout(400)
        out['escClose'] = page.evaluate(
            "()=>({sheetHidden:document.getElementById('alertDockSheet').hidden, pillVisible:!document.getElementById('alertReopenPill').hidden})")
        page.evaluate("document.querySelector('#alertReopenPill').click()")
        page.wait_for_timeout(400)
        out['reopen'] = page.evaluate("()=>({sheetHidden:document.getElementById('alertDockSheet').hidden})")

        # short viewports: the sheet scrolls inside itself
        out['shortViewports'] = []
        for h in (620, 520, 400, 340):
            page.set_viewport_size({'width': 1280, 'height': h})
            page.wait_for_timeout(500)
            rec = page.evaluate("""()=>{const s=document.querySelector('#alertDockSheet').getBoundingClientRect();
              const o=document.querySelector('.ads-options');
              return {sheetTop:+s.top.toFixed(0), sheetBottom:+s.bottom.toFixed(0), sheetH:+s.height.toFixed(0),
                      optionsScroll:o.scrollHeight, optionsClient:o.clientHeight,
                      overflow:getComputedStyle(o).overflowY,
                      dockTop:+document.querySelector('#composerPopover').getBoundingClientRect().top.toFixed(0),
                      viewBox:document.getElementById('stageSvg').getAttribute('viewBox')};}""")
            rec['height'] = h
            out['shortViewports'].append(rec)
            page.screenshot(path=str(OUT / f'overlay-short-{h}.png'))

        browser.close()
    (OUT / 'layout-overlay-interaction.json').write_text(json.dumps({'checks': out, 'errors': errors}, ensure_ascii=False, indent=2))
    print(json.dumps(out, ensure_ascii=False, indent=2))
    print('errors', len(errors), errors[:5])


if __name__ == '__main__':
    run()
