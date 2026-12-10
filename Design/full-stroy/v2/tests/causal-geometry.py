"""Audit causal rounds and edge anchors in all four canvas renderers."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:4173/Design/full-stroy/v2/'
MODES = ['landscape','swimlane','bullseye-spiral','bullseye-sectors']
MEASURE = r'''() => {
 const edges=[...document.querySelectorAll('#scene path[data-from]')];
 const point=(node)=>{const c=node.querySelector(':scope > circle');return {x:+c.getAttribute('cx'),y:+c.getAttribute('cy')};};
 const anchors=[...document.querySelectorAll('#scene [data-intervention-id]')].map(mark=>{
  const to=mark.dataset.interventionId==='ha-refute'?'#10':'#11';
  const edge=edges.find(e=>e.dataset.to===to),p=point(mark),len=edge.getTotalLength();
  let distance=Infinity;
  for(let i=0;i<=2000;i++){const q=edge.getPointAtLength(len*i/2000);distance=Math.min(distance,Math.hypot(p.x-q.x,p.y-q.y));}
  return {id:mark.dataset.interventionId,from:edge.dataset.from,to,distance,point:p};
 });
 const axis=[...document.querySelectorAll('#scene text')].map(n=>n.textContent).filter(t=>t==='R0 基线'||/^Round \d+$/.test(t));
 const bands=[...document.querySelectorAll('.landscape-wave-band')].map(n=>({round:+n.dataset.round,left:+n.getAttribute('x'),width:+n.getAttribute('width')}));
 const curtain=document.querySelector('.ls-curtain line');
 return {anchors,axis,bands,curtainX:curtain?+curtain.getAttribute('x1')+1.5:null,
  edges:edges.map(e=>[e.dataset.from,e.dataset.to]),margins:document.querySelectorAll('.sw-margin-bar').length};
}'''
errors,checks=[],[]
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    for act,round_num,count,latency in [(2,3,7,'398.0'),(3,6,10,'393.1'),(4,7,11,'206.1'),(5,8,12,'214.0')]:
        page.goto(URL+f'?act={act}')
        for mode in MODES:
            page.locator('#schemePickerTrigger').click()
            page.locator(f'[data-canvas-scheme="{mode}"]').click()
            page.wait_for_timeout(120)
            ids=page.locator('#scene .canvas-node').evaluate_all('(ns)=>ns.map(n=>n.dataset.runId)')
            expected=['#0','#1','#2','#3','#4','#5','#7'] if act==2 else [f'#{n}' for n in range(count)]
            assert sorted(ids)==sorted(expected),(act,mode,ids)
            assert page.locator('#edFocalLatency').inner_text()==latency+' μs'
            assert page.locator('#stageBudgetLabel').inner_text()==f'预算 {count}/30 轮'
            m=page.evaluate(MEASURE)
            if mode!='bullseye-sectors':assert m['axis']==['R0 基线']+[f'Round {n}' for n in range(1,round_num+1)],(act,mode,m)
            else:assert page.locator('.bs-round-axis').text_content()==' · '.join(['R0 基线']+[f'Round {n}' for n in range(1,round_num+1)])
            for anchor in m['anchors']:assert anchor['distance']<0.5,(act,mode,anchor)
            assert len(m['anchors'])==max(0,act-3),(act,mode,m)
            if act>=3:assert ['#3','#6'] in m['edges'] and ['#6','#8'] in m['edges'] and ['#8','#9'] in m['edges']
            if mode=='swimlane':assert m['margins']==count
            if mode=='landscape':
                bands={b['round']:b for b in m['bands']}
                def center(n):return bands[n]['left']+bands[n]['width']/2
                for anchor in m['anchors']:
                    lo,hi=(6,7) if anchor['to']=='#10' else (7,8)
                    assert center(lo)<anchor['point']['x']<center(hi)
                if act==5:assert center(7)<m['curtainX']<center(8)
            if mode=='landscape' or (mode=='swimlane' and act==5):
                name=f'causal-act{act}-r{round_num}-1440.png' if mode=='landscape' else 'causal-act5-swimlane-1440.png'
                page.mouse.move(20,20)
                page.screenshot(path=str(ROOT/'screenshots'/name),animations='disabled')
            checks.append({'act':act,'mode':mode,'round':round_num,'nodes':count,**m})
    # Every parent's round must precede its child's, including rollback origins.
    runs=page.evaluate('window.PTO_V2_DATA.BASE_RUNS')
    by_id={r['id']:r for r in runs}
    for r in runs:
        if r.get('parentId'):assert by_id[r['parentId']]['round']<r['round'],r
        if r.get('rollbackTo'):assert by_id[r['rollbackTo']]['round']<r['round'],r
    # Validate all three new round reveals in every renderer using the real Pass action.
    page.emulate_media(reduced_motion='no-preference')
    page.clock.install(time=0)
    page.clock.pause_at(1000)
    for mode in MODES:
        page.goto(URL+'?act=2')
        page.clock.run_for(2710)
        page.locator('#schemePickerTrigger').click()
        page.locator(f'[data-canvas-scheme="{mode}"]').click()
        page.clock.run_for(600)
        page.locator('[data-ev-action="open-pass-inspector"]').click()
        page.frame_locator('#toolModalIframe').get_by_text('分配内存地址',exact=True).wait_for()
        page.locator('#refuteWithEvidenceBtn').click()
        assert page.locator('#scene .canvas-node').count()==7
        for round_num,run,count in [(4,'#6',8),(5,'#8',9),(6,'#9',10)]:
            page.clock.run_for(699)
            assert page.locator('#scene .canvas-node').count()==count-1
            page.clock.run_for(1)
            assert page.locator('#scene .canvas-node').count()==count
            assert page.locator(f'#scene .canvas-node[data-run-id="{run}"]').count()==1
            assert page.locator('#scene .stage-stall-label').count()==0
            assert page.locator('#alertDockSheet').is_hidden()
        page.clock.run_for(549)
        assert page.locator('#alertDockSheet').is_hidden()
        page.clock.run_for(1)
        assert page.locator('#alertDockSheet').is_visible()
        assert page.locator('#scene .stage-stall-label').count()>0
        checks.append({'mode':mode,'sequential_reveals_ms':[700,1400,2100],'stagnation_ms':2650})
    assert not errors,errors
    (ROOT/'screenshots/causal-geometry-verification.json').write_text(json.dumps({'checks':checks,'errors':errors},ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'cases':len(checks),'maximumDiamondCurveDistance':max(a['distance'] for c in checks for a in c.get('anchors',[])),'errors':errors},ensure_ascii=False,indent=2))
    browser.close()
