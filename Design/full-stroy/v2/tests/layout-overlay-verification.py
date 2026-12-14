"""Measure overlay invariance: expert decision sheet open/closed/reopened must not move the drawing."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'screenshots'
BASE = 'http://127.0.0.1:4186/Design/full-stroy/v2/'

MEASURE = r'''() => {
  const r = e => { if (!e) return null; const b = e.getBoundingClientRect();
    return {l:+b.left.toFixed(2),t:+b.top.toFixed(2),r:+b.right.toFixed(2),b:+b.bottom.toFixed(2),w:+b.width.toFixed(2),h:+b.height.toFixed(2)}; };
  const svg = document.getElementById('stageSvg');
  const ctm = svg.getScreenCTM();
  const toUser = e => {
    const b = (e.querySelector('.bubble-disc,.bs-disc,circle')||e).getBoundingClientRect();
    const p = new DOMPoint(b.left + b.width/2, b.top + b.height/2).matrixTransform(ctm.inverse());
    return {x:+p.x.toFixed(2), y:+p.y.toFixed(2)};
  };
  const nodes = {};
  document.querySelectorAll('#scene .canvas-node').forEach(n => {
    const id = n.dataset.runId || (n.getAttribute('aria-label')||'').split(' ')[0];
    nodes[id] = {screen:r(n.querySelector('.bubble-disc,.bs-disc,circle')||n), user:toUser(n)};
  });
  const ticks = [...document.querySelectorAll('.landscape-x-tick')]
    .map(t => ({text:t.textContent, x:+t.getAttribute('x'), y:+t.getAttribute('y')}));
  const ylabels = [...document.querySelectorAll('.landscape-axes-layer text')]
    .filter(t => /^-?\d+(\.\d+)?$/.test(t.textContent.trim()))
    .map(t => ({text:t.textContent.trim(), x:+t.getAttribute('x'), y:+t.getAttribute('y')}));
  const bands = [...document.querySelectorAll('.landscape-wave-band')]
    .map(b => ({round:b.dataset.round, x:+b.getAttribute('x'), y:+b.getAttribute('y'),
                w:+b.getAttribute('width'), h:+b.getAttribute('height')}));
  const axis = [...document.querySelectorAll('.landscape-axes-layer line')]
    .map(l => ({x1:+l.getAttribute('x1'), y1:+l.getAttribute('y1'), x2:+l.getAttribute('x2'), y2:+l.getAttribute('y2')}));
  const swim = [...document.querySelectorAll('#scene .sw-lane-header')].map(g => {
    const rect = g.querySelector('rect'); return rect ? {y:+rect.getAttribute('y')} : null;
  }).filter(Boolean);
  const dials = [...document.querySelectorAll('#scene circle')].map(c => ({cx:+c.getAttribute('cx'), cy:+c.getAttribute('cy'), r:+c.getAttribute('r')}));
  return {
    viewBox: svg.getAttribute('viewBox'),
    svg: r(svg), pane: r(document.getElementById('canvasStagePane')),
    dock: r(document.getElementById('composerPopover')),
    sheet: r(document.querySelector('#alertDockSheet:not([hidden])')),
    pill: r(document.querySelector('#alertReopenPill:not([hidden])')),
    card: r(document.querySelector('#stageEvidenceCard:not([hidden])')),
    legend: r(document.getElementById('canvasLegend')),
    budget: r(document.getElementById('stageBudgetWrap')),
    ticks, ylabels, bands, axis, swim, dials, nodes,
    scheme: document.getElementById('canvasMain')?.dataset.scheme,
    metric: document.getElementById('stageMetricValue')?.textContent,
  };
}'''


def pick_scheme(page, scheme):
    page.evaluate("document.querySelector('#schemePickerTrigger')?.click()")
    page.wait_for_timeout(120)
    page.evaluate("(m)=>{const b=document.querySelector(`[data-canvas-scheme=\"${m}\"]`);if(b)b.click();}", scheme)
    page.wait_for_timeout(650)


def delta(a, b):
    """Max absolute positional delta of any shared numeric field."""
    out = {'nodes': 0.0, 'ticks': 0.0, 'bands': 0.0, 'axis': 0.0}
    for k, va in (a.get('nodes') or {}).items():
        vb = (b.get('nodes') or {}).get(k)
        if not vb:
            continue
        for p in ('user',):
            out['nodes'] = max(out['nodes'], abs(va[p]['x']-vb[p]['x']), abs(va[p]['y']-vb[p]['y']))
        out['nodes'] = max(out['nodes'], abs(va['screen']['l']-vb['screen']['l']), abs(va['screen']['t']-vb['screen']['t']))
    for group, keys in (('ticks', ('x', 'y')),):
        sa, sb = a.get(group) or [], b.get(group) or []
        if len(sa) == len(sb):
            for x, y in zip(sa, sb):
                if x.get('text') != y.get('text'):
                    out[group] = 9999
                    continue
                for kk in keys:
                    out[group] = max(out[group], abs(x[kk]-y[kk]))
    for group, keys in (('bands', ('x', 'y', 'w', 'h')), ('axis', ('x1', 'y1', 'x2', 'y2'))):
        sa, sb = a.get(group) or [], b.get(group) or []
        if len(sa) == len(sb):
            for x, y in zip(sa, sb):
                for kk in keys:
                    out[group] = max(out[group], abs(x[kk]-y[kk]))
    out['viewBox'] = 0 if a.get('viewBox') == b.get('viewBox') else 9999
    return {k: round(v, 2) for k, v in out.items()}


CASES = [
    ('R2-#4', '?act=2&round=2&paused=1'),
    ('R3-#5', '?act=2&round=3&paused=1'),
    ('R6-#9', '?act=3&round=6&paused=1'),
    ('R7-#10', '?act=4&round=7&paused=1'),
]
SCHEMES = ['landscape', 'bullseye-spiral', 'bullseye-sectors', 'swimlane']
VIEWPORTS = [(1280, 800), (1440, 900), (1600, 900)]
SHOTS = {('R2-#4', 'landscape', 1440), ('R2-#4', 'landscape', 1280),
         ('R3-#5', 'landscape', 1440), ('R6-#9', 'landscape', 1440),
         ('R7-#10', 'landscape', 1440), ('R3-#5', 'bullseye-spiral', 1440),
         ('R3-#5', 'swimlane', 1440), ('R3-#5', 'landscape', 1280)}


def main():
    results, errors = {}, []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(reduced_motion='reduce')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        for name, qs in CASES:
            page.set_viewport_size({'width': 1440, 'height': 900})
            page.goto(BASE + qs, wait_until='load')
            page.wait_for_timeout(700)
            for scheme in SCHEMES:
                pick_scheme(page, scheme)
                for w, h in VIEWPORTS:
                    page.set_viewport_size({'width': w, 'height': h})
                    page.wait_for_timeout(600)
                    open_m = page.evaluate(MEASURE)
                    had_sheet = open_m['sheet'] is not None
                    if (name, scheme, w) in SHOTS:
                        page.screenshot(path=str(OUT / f'overlay-{name.lower().replace("#","")}-{scheme}-{w}-open.png'))
                    if had_sheet:
                        # close the sheet through its own dismiss affordance
                        page.evaluate("document.querySelector('#alertDockSheet .ads-close')?.click()")
                        page.wait_for_timeout(500)
                        closed_m = page.evaluate(MEASURE)
                        if (name, scheme, w) in SHOTS:
                            page.screenshot(path=str(OUT / f'overlay-{name.lower().replace("#","")}-{scheme}-{w}-closed.png'))
                        # reopen from the pill
                        page.evaluate("document.querySelector('#alertReopenPill:not([hidden])')?.click()")
                        page.wait_for_timeout(500)
                        reopened_m = page.evaluate(MEASURE)
                    else:
                        closed_m = reopened_m = None
                    key = f'{name}|{scheme}|{w}x{h}'
                    results[key] = {
                        'hadSheet': had_sheet,
                        'open': open_m,
                        'closed': closed_m,
                        'reopened': reopened_m,
                        'deltaClosed': delta(open_m, closed_m) if closed_m else None,
                        'deltaReopened': delta(open_m, reopened_m) if reopened_m else None,
                    }
                    print('done', key, 'sheet', had_sheet, flush=True)
        browser.close()
    (OUT / 'layout-overlay-verification.json').write_text(
        json.dumps({'cases': results, 'errors': errors}, ensure_ascii=False, indent=2))
    print('errors', len(errors))
    for e in errors[:8]:
        print(' ERR', e)

    # compact report
    print('\ncase | sheet | dClosed | dReopened | plotB | dockT | legendT | ticksY | nodesBelowDock | nodesUnderSheet')
    for k, v in results.items():
        o = v['open']
        dockT = o['dock']['t'] if o['dock'] else None
        sheet = o['sheet']
        below = [i for i, n in (o['nodes'] or {}).items() if dockT and n['screen']['b'] > dockT]
        under = []
        if sheet:
            under = [i for i, n in (o['nodes'] or {}).items()
                     if n['screen']['l'] < sheet['r'] and n['screen']['r'] > sheet['l']
                     and n['screen']['t'] < sheet['b'] and n['screen']['b'] > sheet['t']]
        ticksy = ', '.join(str(t['y']) for t in (o['ticks'] or [])[:2])
        print(f"{k} | {v['hadSheet']} | {v['deltaClosed']} | {v['deltaReopened']} | "
              f"{max([b['y']+b['h'] for b in (o['bands'] or [])] or [0]):.0f} | {dockT} | "
              f"{o['legend']['t'] if o['legend'] else None} | {ticksy} | {below} | {under}")


if __name__ == '__main__':
    main()
