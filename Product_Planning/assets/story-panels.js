// Local classic-script edition of Design/full-stroy/v2-redesign, with slide-specific component mounting before boot.
(() => {
"use strict";
// src/layouts/lineage.js
const { lineageCurves, pointOnLineage } = (() => {
// Shape-preserving cubic Hermite interpolation. Each run owns one tangent,
// shared by its incoming edge and outgoing branches. A turn gets a flat tangent.
function tangent(a,b,c) {
  const left=(b.y-a.y)/Math.max(1,b.x-a.x);
  const right=(c.y-b.y)/Math.max(1,c.x-b.x);
  if(left*right<=0)return 0;
  return 2*left*right/(left+right);
}

function lineageCurves(nodes,edges) {
  const centers={};
  for(const [id,n] of Object.entries(nodes)) centers[id]={x:n.curCx,y:n.curCy};
  for(const edge of edges){
    const a=centers[edge.from], b=centers[edge.to];
    if(!a.next || edge.primary)a.next=b;
    b.prev=a;
  }
  for(const p of Object.values(centers)){
    p.slope=p.prev&&p.next?tangent(p.prev,p,p.next):null;
  }
  // Skipped runs constrain the arc without adding knots. Adjust the
  // departure handle above a branch, or the arrival handle below it.
  // This keeps the lower branch from flattening between adjacent obstacles.
  for(const edge of edges){
    if(edge.failed || !edge.bypass?.length)continue;
    const a=centers[edge.from], b=centers[edge.to], span=b.x-a.x;
    if(span<=0)continue;
    const slope=(b.y-a.y)/span;
    let start=a.y+(a.slope??slope)*span/3;
    let end=b.y-(b.slope??slope)*span/3;
    for(const id of edge.bypass){
      const p=centers[id], t=(p.x-a.x)/span, u=1-t;
      if(t<=0 || t>=1)continue;
      const clearance=nodes[id].baseR+12;
      const endpoints=u*u*u*a.y+t*t*t*b.y;
      const w1=3*u*u*t, w2=3*u*t*t;
      if(edge.above){
        start=Math.min(start,(p.y-clearance-endpoints-w2*end)/w1);
      }else{
        end=Math.max(end,(p.y+clearance-endpoints-w1*start)/w2);
      }
    }
    if(edge.above)a.slope=3*(start-a.y)/span;
    else b.slope=3*(b.y-end)/span;
  }
  return edges.map(edge=>{
    const a=centers[edge.from], b=centers[edge.to];
    const span=b.x-a.x, rise=b.y-a.y, dx=span/3;
    const secant=rise/Math.max(1,span);
    // Failed builds turn down early to clear the neighboring run, then
    // approach the target gradually without a hard waypoint.
    const x1=a.x+(edge.failed?span*.045:dx);
    const x2=edge.failed?a.x+span*.32:b.x-dx;
    const c=edge.failed?a.y+rise*.72:a.y+dx*(a.slope??secant);
    const e=edge.failed?b.y-rise*.14:b.y-dx*(b.slope??secant);
    const d='M '+a.x+' '+a.y+' C '+x1+' '+c+', '+x2+' '+e+', '+b.x+' '+b.y;
    return {d,segments:[{a,b,c,e,x1,x2,linearX:!edge.failed}]};
  });
}

function cubic(a,c,e,b,t){
  const u=1-t;
  return u*u*u*a+3*u*u*t*c+3*u*t*t*e+t*t*t*b;
}

// Sample the drawn path for both decision diamonds and arrowheads.
function pointOnLineage(curve,x){
  const {a,b,c,e,x1,x2,linearX}=curve.segments[0];
  const px=Math.max(a.x,Math.min(x,b.x));
  let t=(px-a.x)/(b.x-a.x||1);
  if(!linearX && t>0 && t<1){
    let lo=0,hi=1;
    for(let i=0;i<16;i++){
      t=(lo+hi)/2;
      if(cubic(a.x,x1,x2,b.x,t)<px)lo=t;else hi=t;
    }
  }
  return {x:px,y:cubic(a.y,c,e,b.y,t)};
}

return { lineageCurves, pointOnLineage };
})();
// src/views/intervention-preview.js
const { createInterventionPreview } = (() => {
// Historical decisions share the existing card and its action handlers. Only
// canvas anchors use a non-modal surface; audit and pending decisions stay separate.
function createInterventionPreview({card,render,close}) {
  const host=card.parentElement;
  let anchor=null, pinned=false, timer=0, returning=false;
  function reset() {
    clearTimeout(timer);
    if (!anchor) return;
    anchor.setAttribute('aria-expanded','false');
    anchor=null;
    pinned=false;
    host.classList.remove('iv-preview');
    card.setAttribute('aria-modal','true');
    card.style.removeProperty('left');
    card.style.removeProperty('top');
  }
  function place() {
    const a=(anchor.querySelector('rect') || anchor).getBoundingClientRect();
    const w=card.offsetWidth, h=card.offsetHeight;
    const x=(a.left+a.right-w)/2, y=(a.top+a.bottom-h)/2;
    const avoid=[...document.querySelectorAll('#stageEvidenceCard,#alertDockSheet,#composerPopover,#topCenterBar,#topActions,#editorialIdentity')]
      .map(el=>el.getBoundingClientRect()).filter(r=>r.width);
    const overlap=(l,t,r)=>Math.max(0,Math.min(l+w,r.right)-Math.max(l,r.left))*
                           Math.max(0,Math.min(t+h,r.bottom)-Math.max(t,r.top));
    const candidates=[[a.left-w-10,y],[a.right+10,y],[x,a.bottom+10],[x,a.top-h-10],
      [a.left-w-10,a.bottom-h],[a.right+10,a.bottom-h],[a.left-w-10,a.top],[a.right+10,a.top]];
    const [best]=candidates.map(([left,top])=>{
      const l=Math.round(Math.max(12,Math.min(innerWidth-w-12,left)));
      const t=Math.round(Math.max(12,Math.min(innerHeight-h-12,top)));
      const score=overlap(l,t,a)*1000 + avoid.reduce((sum,r)=>sum+overlap(l,t,r),0)+Math.hypot(l-x,t-y);
      return {l,t,score};
    }).sort((a,b)=>a.score-b.score);
    card.style.left=best.l+'px';
    card.style.top=best.t+'px';
  }
  function leave() {
    clearTimeout(timer);
    if (anchor && !pinned) timer=setTimeout(close,200);
  }
  function bind(mark,id) {
    mark.removeAttribute('data-tip');
    mark.setAttribute('aria-controls',card.id);
    mark.setAttribute('aria-expanded','false');
    function show(pin=false) {
      if (returning || (pinned && !pin && anchor!==mark)) return;
      clearTimeout(timer);
      if (anchor!==mark) {
        reset();
        anchor=mark;
        render(id);
        host.classList.add('iv-preview');
        card.setAttribute('aria-modal','false');
        host.hidden=false;
        mark.setAttribute('aria-expanded','true');
        card.scrollTop=0;
        place();
      }
      pinned ||= pin;
    }
    mark.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show();});
    mark.addEventListener('pointerleave',leave);
    mark.addEventListener('focus',()=>{if(mark.matches(':focus-visible'))show();});
    mark.addEventListener('blur',leave);
    mark.addEventListener('click',()=>show(true));
    mark.addEventListener('keydown',e=>{
      if(e.key!=='Enter'&&e.key!==' ')return;
      e.preventDefault();
      show(true);
      card.querySelector('button')?.focus({preventScroll:true});
    });
  }
  card.addEventListener('pointerenter',()=>clearTimeout(timer));
  card.addEventListener('pointerleave',leave);
  card.addEventListener('focusin',()=>{if(anchor)pinned=true;});
  document.addEventListener('pointerdown',e=>{
    if(anchor && !card.contains(e.target) && !anchor.contains(e.target))close();
  },true);
  function dismiss() {
    if (!anchor) return;
    const mark=anchor, restore=card.contains(document.activeElement);
    close();
    if(restore){
      returning=true;
      mark.focus({preventScroll:true});
      returning=false;
    }
  }
  return {bind,reset,dismiss,get active(){return Boolean(anchor);}};
}

return { createInterventionPreview };
})();
// src/layouts/swimlane.js
const { computeSwimlane } = (() => {
function computeSwimlane({w,h,lanes,runs}) {
    const left=w<1350?248:270,right=w-78,top=264;
    const laneIds=['SPINE',...lanes.filter(l=>l.id!=='lane-host'||runs.some(r=>r.laneId===l.id&&r.seq>=12)).map(l=>l.id)];
    const rowH=Math.min(61,Math.max(40,(h-600)/Math.max(1,laneIds.length-1)));
    const lastY=top+(laneIds.length-1)*rowH,trackTop=lastY+49,zero=trackTop+99;
    // Derive the axis from visible runs; Act 2 exposes only R0, so a lone baseline is
    // centred in the track instead of dividing by zero or pinning to the far left.
    const maxRound=Math.max(0,...runs.map(r=>r.round??0));
    const x=round=>maxRound<=0?(left+right)/2:left+(right-left)*round/maxRound,y=id=>top+laneIds.indexOf(id)*rowH;
    const bandW=maxRound<=0?(right-left):(right-left)/maxRound;
  return { left,right,top,laneIds,rowH,lastY,trackTop,zero,maxRound,x,y,bandW };
}

return { computeSwimlane };
})();
// src/layouts/bullseye.js
const { computeDialFrame } = (() => {
function computeDialFrame({w,h,gateBottom,dockTop}) {
    const topSafe = Math.max(122, Math.min(gateBottom, 138));
    // The transient decision sheet never changes the dial frame.
    const bottomSafe = Math.min(h - 30, dockTop - 16);
    const safeH = Math.max(240, bottomSafe - topSafe);
    const cy = (topSafe + bottomSafe) / 2;
    const R = Math.max(90, Math.min(w * 0.34, safeH * 0.455, w / 2 - 118));
    return { cx: w * 0.5, cy, R, topSafe, bottomSafe };
  }

return { computeDialFrame };
})();
// src/layouts/landscape.js
const { computeLandscapeLayout } = (() => {
  const WAVE_BAND_EDGE_PAD=5;      // clear room between a bubble and its band edge
  const WAVE_KISS_RATIO=0.30;      // rim overlap = 30% of the smaller radius (~10–13px on R1–R3)
  const WAVE_BELOW_KISS=8;         // gentle 6–10px rim kiss for #5 × OOM under #7 / #4
  const WAVE_BELOW_LIFT=60;        // keep the unmeasured compile failure above the axis and dock
  const WAVE_SINGLE_WEIGHT=1.0;    // single-column wave base weight
  const WAVE_PARALLEL_WEIGHT=1.48; // 2-column wave weight (within 1.42–1.55)
  // Round 3 separates #7 (left) from the intercepted #5 (right). After the UB ban,
  // #6 → #8 → #9 each occupy their own single-column round (4 → 5 → 6).
  const WAVE_SLOT={
    '#1':0, '#2':1,             // Round 1
    '#3':0, '#4':1,             // Round 2
    '#7':0, '#5':1,             // Round 3
    '#6':0, '#8':0, '#9':0, '#10':0, '#11':0 // Rounds 4–8
  };
  function waveSlotOf(r,fallbackIndex){
    return Object.prototype.hasOwnProperty.call(WAVE_SLOT,r.id)?WAVE_SLOT[r.id]:(fallbackIndex%2);
  }
  // Sculptural kiss: centre-to-centre distance leaves only a 30% smaller-radius rim
  // overlap, so ~85% of every circle stays unobstructed and every #ID / μs stays clear.
  function wavePairCentreDist(rL,rR){
    return (rL+rR)-Math.min(rL,rR)*WAVE_KISS_RATIO;
  }
function computeLandscapeLayout({runs,b,metric,h,measure,landscapeRadius,vecLimitKB,targetUs}) {
    // Round axis upper bound is derived from the actually visible runs, so it grows
    // as experiments are introduced and never reserves phantom R6/R7 columns early.
    const maxRound=Math.max(0,...runs.map(r=>r.round??0));
    // Guard every downstream divisor: a single-baseline act (maxRound===0) still needs
    // a stable, non-NaN column width, so normalise by at least 1 round.
    const roundSpan=Math.max(1,maxRound+1);
    const measured=runs.map(r=>measure(r,metric)).filter(v=>v!=null);
    const target=metric==='vec'?vecLimitKB:metric==='speedup'?482/targetUs:targetUs;
    // Zoom the linear latency axis around the measured range. Include lower
    // targets and faster runs without changing the scale between normal rounds.
    const latencyMin=Math.min(150,Math.floor((Math.min(target,...measured)-30)/50)*50);
    const min=metric==='speedup'?.55:metric==='vec'?-28:latencyMin;
    const max=metric==='vec'?Math.max(256,...measured)*1.06:metric==='speedup'?Math.max(2.6,...measured)*1.10:Math.max(600,Math.ceil((Math.max(target,...measured)+50)/50)*50);
    const y=v=>metric==='speedup'?b.bottom-(v-min)/(max-min)*(b.bottom-b.top):b.top+(v-min)/(max-min)*(b.bottom-b.top);
    const xAxisY=b.bottom+(h<840?40:46);
    const totalW=b.right-b.left;
    const compact=totalW<980;
    const baseRadius={};
    runs.forEach(r=>{baseRadius[r.id]=landscapeRadius(r,b);});

    // Draft the layout at a given bubble scale. If the natural radii cannot all fit
    // side-by-side in [b.left, b.right], scale them together (never individually)
    // so the wave ordering, ratios and band containment stay exact on small screens.
    function buildDraft(fitScale){
      const radiusOf={};
      runs.forEach(r=>{radiusOf[r.id]=baseRadius[r.id]*fitScale;});
      // 1. Resolve Y first: below-slot OOM nodes sit at the very bottom of the band,
      //    latency centres stay on the scale even when a large rim extends above it.
      const positions={};
      runs.forEach(r=>{
        const v=measure(r,metric), radius=radiusOf[r.id];
        let posY=v!=null?y(v):b.bottom-radius*0.5;
        if(v==null && r.isRunning){
          const parent=runs.find(t=>t.id===r.parentId), pv=parent?measure(parent,metric):null;
          posY=pv!=null?y(pv):(b.top+b.bottom)/2;
        }
        if(WAVE_SLOT[r.id]==='below' || r.id==='#5'){
          posY=xAxisY-radius-WAVE_BAND_EDGE_PAD-2-WAVE_BELOW_LIFT;
        }else if(metric!=='latency'){
          posY=Math.max(b.top+radius+6,Math.min(b.bottom-radius-6,posY));
        }
        positions[r.id]={id:r.id,x:0,y:posY,cx:0,cy:posY,bubbleX:0,bubbleY:posY,r:radius,missing:v==null,wave:r.round??0,seq:r.seq??0,tuckNudgeX:0,tuckNudgeY:0,tuckScale:1};
      });
      // 2. Group by wave and count horizontally adjacent parallel nodes (maxSlotCount).
      const rounds=Array.from({length:maxRound+1},(_,i)=>i);
      const byRound={};
      runs.forEach(r=>(byRound[r.round??0] ||= []).push(r));
      const waveInfo=rounds.map(round=>{
        const list=byRound[round]||[];
        const horiz=list.filter(r=>WAVE_SLOT[r.id]!=='below');
        const below=list.filter(r=>WAVE_SLOT[r.id]==='below');
        const slots={};
        horiz.forEach((r,i)=>{slots[r.id]=waveSlotOf(r,i);});
        const slotCount=new Set(horiz.map(r=>slots[r.id])).size>=2?2:1;
        const slotRadii={0:0,1:0}, slotY={0:null,1:null};
        horiz.forEach(r=>{
          const s=slots[r.id], rad=radiusOf[r.id], cy=positions[r.id].cy;
          slotRadii[s]=Math.max(slotRadii[s],rad);
          slotY[s]=slotY[s]==null?cy:Math.max(slotY[s],cy);
        });
        return {round,horiz,below,slots,slotCount,slotRadii,slotY};
      });
      // 3. Minimum width each band needs: a fully-contained parallel pair kissing at
      //    (rL+rR)*1.70+8, or one bubble with edge padding. A below-slot OOM no longer
      //    shoves siblings apart — it just rim-kisses them (6–10px) inside the band.
      const required=waveInfo.map(info=>{
        const rL=info.slotRadii[0]||0, rR=info.slotRadii[1]||0;
        let need=info.slotCount===2
          ? (rL+rR)*1.70+8
          : 2*Math.max(rL,rR)+2*WAVE_BAND_EDGE_PAD;
        if(info.round===3 && info.slotCount===2) need=2*(rL+rR)+100;
        if(compact && info.slotCount===2) need=2*(rL+rR)+16;
        info.below.forEach(o=>{
          const ro=radiusOf[o.id], yo=positions[o.id].cy;
          need=Math.max(need,2*(ro+WAVE_BAND_EDGE_PAD)); // centred OOM fully inside band
          [0,1].forEach(s=>{
            const rs=info.slotRadii[s], ys=info.slotY[s];
            if(!rs||ys==null)return;
            const centreDist=ro+rs-WAVE_BELOW_KISS, dy=Math.abs(yo-ys);
            const dx=Math.sqrt(Math.max(0,centreDist*centreDist-dy*dy));
            need=Math.max(need,2*(WAVE_BAND_EDGE_PAD+rs+dx));
          });
        });
        return need;
      });
      return {positions,waveInfo,required};
    }
    let fitScale=1, draft=buildDraft(1);
    let sumRequired=draft.required.reduce((s,v)=>s+v,0);
    if(sumRequired>totalW){
      fitScale=Math.max(0.55,totalW/(sumRequired*1.01));
      draft=buildDraft(fitScale);
      sumRequired=draft.required.reduce((s,v)=>s+v,0);
      if(sumRequired>totalW){
        fitScale*=Math.max(0.8,totalW/(sumRequired*1.01));
        draft=buildDraft(fitScale);
        sumRequired=draft.required.reduce((s,v)=>s+v,0);
      }
    }
    if(compact && sumRequired>totalW){
      const padding=draft.waveInfo.reduce((sum,info)=>sum+(info.slotCount===2?16:10),0);
      fitScale*=Math.max(0,(totalW-padding)/(sumRequired-padding));
      draft=buildDraft(fitScale);
      sumRequired=draft.required.reduce((sum,value)=>sum+value,0);
    }
    const {positions,waveInfo,required}=draft;

    // 4. Nominal weights (1.0 single / 1.48 parallel) grow only where the real
    //    radii demand it (R2/R3, and the larger R6/R7 spheres), then distribute the
    //    remaining slack proportionally. Bands always partition [b.left, b.right].
    /** @type {number[]} */
    const weights=waveInfo.map(info=>info.slotCount===2?WAVE_PARALLEL_WEIGHT:WAVE_SINGLE_WEIGHT);
    let bandWidths;
    if(compact){
      const slack=Math.max(0,totalW-sumRequired)/roundSpan;
      bandWidths=required.map(width=>width+slack);
    }else if(sumRequired>totalW){
      bandWidths=required.map(v=>v*totalW/sumRequired);
    }else{
      for(let iter=0;iter<18;iter++){
        const unit=totalW/weights.reduce((s,v)=>s+v,0);
        let changed=false;
        weights.forEach((w,i)=>{
          const needW=required[i]/unit;
          if(needW>w+1e-6){weights[i]=needW;changed=true;}
        });
        if(!changed)break;
      }
      const unit=totalW/weights.reduce((s,v)=>s+v,0);
      bandWidths=weights.map(w=>w*unit);
    }

    // 5. Lay bands out left→right; each Round N tick/label uses band.centerX.
    const bands=[]; let cursor=b.left;
    waveInfo.forEach((info,i)=>{
      const width=bandWidths[i];
      bands.push({round:info.round,left:cursor,width,right:cursor+width,centerX:cursor+width/2,slotCount:info.slotCount});
      cursor+=width;
    });
    const bandByRound=Object.fromEntries(bands.map(bd=>[bd.round,bd]));
    const x=round=>{
      const bd=bandByRound[round];
      return bd?bd.centerX:b.left+(round+0.5)*totalW/roundSpan;
    };

    // 6. Same-wave X positioning: the parallel pair is centred in its band at a fixed
    //    sculptural kiss distance (10–13px overlap), so full-lush bubbles stay framed
    //    and every #ID / μs number stays clear. Round 3 leaves a full horizontal
    //    gap between #7 and #5, with #5 retaining its compile-intercept Y position.
    bands.forEach(bd=>{
      const info=waveInfo[bd.round];
      const centreDist=info.slotCount===2
        ? compact ? info.slotRadii[0]+info.slotRadii[1]+6 : (info.round===3 ? info.slotRadii[0]+info.slotRadii[1]+90 : wavePairCentreDist(info.slotRadii[0],info.slotRadii[1])) : 0;
      info.horiz.forEach(r=>{
        const p=positions[r.id], s=info.slots[r.id];
        if(info.slotCount===2 && s===0) p.cx=p.bubbleX=bd.centerX-centreDist/2;
        else if(info.slotCount===2 && s===1) p.cx=p.bubbleX=bd.centerX+centreDist/2;
        else p.cx=p.bubbleX=bd.centerX;
        p.x=p.cx;
      });
      info.below.forEach(r=>{
        const p=positions[r.id];
        p.cx=p.bubbleX=p.x=bd.centerX;
      });
    });

    return {positions,maxRound,target,min,max,y,x,colStep:totalW/roundSpan,bands,bandByRound,xAxisY};
  }

return { computeLandscapeLayout };
})();
// src/scenario/playback.js
const { createPlayback } = (() => {
function createPlayback({ state, loadActSnapshot, renderAll, renderShell, showToast }) {
  let playbackTimer = null;
  function togglePlayback() {
    if (state.isPlaying) { stopPlayback(); return; }
    state.isPlaying = true;
    let cur = state.act >= 4 ? 0 : state.act;
    loadActSnapshot(cur, { defaultView: 'canvas' });
    if (!state.isPlaying) return; // Reduced motion can reach the #4 decision synchronously.
    renderAll();
    showToast('开始演进回放：Act 1 → Act 5');
    playbackTimer = setInterval(() => {
      cur += 1;
      if (cur > 4) { stopPlayback(); showToast('演进完成：#11 已通过 v3 全部 6 项门禁'); return; }
      loadActSnapshot(cur, { defaultView: 'canvas' });
      renderAll();
    }, 5200);
  }

  function stopPlayback() {
    state.isPlaying = false;
    if (playbackTimer) { clearInterval(playbackTimer); playbackTimer = null; }
    renderShell();
  }
  return { togglePlayback, stopPlayback };
}

return { createPlayback };
})();
// src/scenario/snapshot.js
const { applyScenario } = (() => {
function applyScenario(state, actNum, D, syncStoryLanes, syncStoryAnchors) {
    state.lanes = D.BASE_LANES
      .map((l) => ({ ...l, status: l.statusByAct[Math.max(1, actNum - 1)] || 'hidden' }))
      .filter((l) => l.status !== 'hidden');

    state.runs = D.BASE_RUNS
      .filter((r) => r.actIntro <= Math.max(1, actNum - 1) || r.runningInAct === Math.max(1, actNum - 1))
      .map((r) => ({ ...r, isRunning: r.runningInAct === Math.max(1, actNum - 1) && r.actIntro > Math.max(1, actNum - 1) }));
    // #11 是 Act 4 的历史结果；Act 3 未拍板 Fork 前不得出现，也不得伪装成新测。
    if (actNum === 3) state.runs = state.runs.filter((r) => r.id !== '#11');
    // Act 2（data-act=1）未拍板剪枝前不得出现 #10 运行中候选；拍板后也只是“进入 Act 3”加载历史。
    if (actNum === 2) state.runs = state.runs.filter((r) => r.id !== '#10');
    syncStoryLanes();

    state.humanAnchors = [];
    if (actNum >= 3) {
      state.humanAnchors.push({
        id: 'ha-refute',
        x: 6.52,
        laneId: 'lane-dispatch',
        nearRunId: '#10',
        shortLabel: '反证转编排',
        detail: 'Perf Lane 实测 CG 0~11 与 CG 12~23 极差 2.5×，剪枝停滞的 InCore 路径并转向编排与派发。',
        ts: '14:14:20',
      });
    }
    syncStoryAnchors();

    state.reflexionRules = [
      { id: 'rx-1', source: 'Pass 编译观测 · #5 / P36', rule: 'UB 同时驻留不超过 2 槽位；三级预取静态需求 234 KB 超出 192 KB 案例预算 +42 KB。' },
      { id: 'rx-2', source: '失败回退 (#4)', rule: 'QK 送出前保留 FP32；保留算法原有 qk_exp_bf16 Cast，#4 回退 #2，未复测性能。' },
    ];
    if (actNum >= 2) {
      state.reflexionRules.unshift({
        id: 'rx-3',
        source: '手动反证',
        rule: '24 核组极差 >1.5× 时，停止在 InCore 微调预取，优先排查 pl.spmd 分核同余碰撞。',
      });
    }
    if (actNum >= 4) {
      state.reflexionRules.unshift({
        id: 'rx-4',
        source: '约束变更 (v3)',
        rule: '引入 qk_order 轮转表时，必须为 t_dim<=4 保留直通快路径，避免小 Shape 退化。',
      });
    }

    state.auditEvents = [
      { ts: '14:02:08', kind: 'contract', title: '约束 v1 立项生效', detail: '锁定 Ascend 910B2 指纹 910b2-cg24-a5c8e41d，预算上限 30 轮。' },
      { ts: '14:03:12', kind: 'system', title: '#0 基线实测完成', detail: '[32,4096] 482.0μs，Roofline 34.2%，24 核组极差 2.50×。' },
    ];
    if (actNum >= 2) {
      state.auditEvents.push(
        { ts: '14:06:44', kind: 'success', title: '#3 成为当前最优 (398.0μs)', detail: 'InCore 双缓冲预取降延迟 -17.4%。' },
        { ts: '14:11:09', kind: 'system', title: '连续 3 轮集中在 InCore 且无新收益', detail: '#6→#8→#9 耗时 395→396→393μs，核组极差仍 2.46×；#4/#5 失败回退。' }
      );
    }
    if (actNum >= 2) {
      state.auditEvents.push(state.story.refute.choice === 'prune-dispatch'
        ? { ts: '14:14:20', kind: 'human', title: '◆ 已拍板：转向 24 核错峰编排', detail: 'Perf Lane 核间双峰反证，剪枝单核路线。' }
        : { ts: '14:14:20', kind: 'system', title: '单核优化停滞', detail: '连续 3 轮停滞，核极差 2.46×，待确认转向。' });
    }
    if (actNum >= 3) {
      state.auditEvents.push(
        { ts: '14:17:52', kind: 'contract', title: '#10 存在风险挂起 (206.1μs)', detail: '主 Shape -57.2%，但 [1,128] 退化 +5.5%、精度裕度 17%。' }
      );
    }
    if (actNum >= 4) {
      state.auditEvents.push(
        { ts: '14:19:42', kind: 'contract', title: '约束变更 v1 → v3 生效', detail: '锁定 [1,128] ≤2.0% 与裕度 ≥20%，#10 标记为 v3 失效。' },
        { ts: '14:20:05', kind: 'human', title: '◆ 从 #10 Fork 小 Shape 快路径', detail: '保留错峰分核，压缩 Workspace 至 32KB。' },
        { ts: '14:23:18', kind: 'success', title: '#11 全门禁通过 (214.0μs)', detail: '6/6 门禁全通过，[1,128] -1.8%，精度裕度 74%。' }
      );
    }

    if (actNum >= 2) state.auditEvents.splice(2, 0, {ts:'14:08:20',kind:'human',title:'已沉淀 UB 内存禁区（≤2 槽位）',detail:'Pass 编译观测 · #5 / P36：234 KB 超出 192 KB 预算 +42 KB，编译拦截；继续演进。'});

    state.threadMessages = [
      { role: 'system', ts: '14:02', text: `已锁定 ${state.contract.chip} · 指纹 ${state.contract.fingerprint} · 约束 ${state.contract.version}` },
    ];
    if (actNum === 2) {
      state.threadMessages.push(
        { role: 'agent', ts: '14:11', text: '#6 / #8 / #9 耗时 394.6 / 396.2 / 393.1 μs，#9 核间极差 2.46×。停滞告警待核查。' },
        { role: 'agent', ts: '14:12', text: '请先在「核查候选」查看反证原因；1.08× 是 #10 后续历史结果，批准前不作为新测结果。' }
      );
    } else if (actNum === 3) {
      state.threadMessages.push(
        { role: 'agent', ts: '14:18', text: 'v1 有效：#10 主 Shape 206.1 μs 已达 ≤220 μs。边界告警待核查。' },
        { role: 'agent', ts: '14:18', text: 'Agent 复核已采集边界数据：[1,128] +5.5%、+64 尾块 +4.8%（非新跑 Canary）。查看原因仅核查，不会自动升级 v3。' }
      );
    } else {
      state.threadMessages.push(
        { role: 'agent', ts: '14:23', text: `#11 历史记录符合 ${state.contract.version} 全部 6 项门禁：[32,4096] 214.0μs (2.25×)，[1,128] -1.8%，Workspace 32KB。可前往验收门禁核查。` }
      );
    }

    if (actNum === 2) {
      state.selectedRunId = '#9';
      state.bullseyeFocusId = '#9';
      state.gateCandidateId = '#3';
    } else if (actNum === 3) {
      state.selectedRunId = '#10';
      state.bullseyeFocusId = '#10';
      state.gateCandidateId = '#10';
      state.diffRunIds = ['#0', '#3', '#10'];
    } else {
      state.selectedRunId = '#11';
      state.bullseyeFocusId = '#11';
      state.gateCandidateId = '#11';
      state.diffRunIds = ['#0', '#3', '#10', '#11'];
    }

}

return { applyScenario };
})();
// src/scenario/precision.js
const { precisionContext, isPrecisionResult, recordPrecision } = (() => {
// The #4 investigation uses the same context and evidence as full-stroy/v2/story-flow.js.
const EVIDENCE = 'precision-seed-43-full-v2';

function precisionContext(state, run) {
  return {
    schema: 'pto-story-context-v1', scope: run.scope, candidate: run.id,
    run: 'scenario-exp-' + run.seq, version: state.contract.version,
    input: EVIDENCE, workItem: 'rank0/token0/SB0/HB0', tensor: 'operator_output',
    reference: 'same-input-fp64-full-v2', investigation: 'precision',
    sourceKind: 'scenario-record', returnPage: 'v2-redesign',
    returnAct: state.act, returnRound: Math.max(...state.runs.map(r => r.round)),
  };
}

function isPrecisionResult(event, frame) {
  const msg = event.data;
  return event.origin === location.origin && event.source === frame.contentWindow
    && !!frame.dataset.storyContext && msg?.type === 'pto-story-investigation-result'
    && JSON.stringify(msg.context) === frame.dataset.storyContext
    && msg.context.candidate === '#4' && msg.evidence === EVIDENCE
    && msg.disposition === 'rollback-parent' && msg.rollbackTo === '#2'
    && msg.result?.pass === true && msg.performanceRetested === false
    && Number.isInteger(msg.faultResult?.failed) && msg.faultResult.count === msg.result.count;
}

function recordPrecision(state, report = null) {
  const title = report ? '#4 精度调查已处置 → #2' : '#4 专家采用推荐处置 → #2';
  if (!state.auditEvents.some(e => e.title === title)) {
    state.auditEvents.push({
      ts: report ? '调查返回' : '专家处置', kind: 'human', title,
      detail: report
        ? `seed43 全尺寸：${report.firstFailure} 首个超差；qk_oi 故障 ${report.faultResult.failed}/${report.faultResult.count}，修复 ${report.result.failed}/${report.result.count}；块内未归一化中间输出，非设备 Dump，最终输出未采集，无性能复测。`
        : '保留 Ring、撤销提前舍入并回退 #2；记录处置动作，未执行设备精度复验或性能复测。',
    });
  }
  if (!state.reflexionRules.some(r => r.id === 'rx-2')) {
    state.reflexionRules.unshift({
      id: 'rx-2', source: report ? '#4 同输入故障注入演算' : '#4 专家推荐处置',
      rule: '保留 Ring，撤销 QK 送出前的提前 BF16 舍入，回退 #2；保留原有 qk_exp_bf16 Cast。',
    });
  }
}

return { precisionContext, isPrecisionResult, recordPrecision };
})();
// src/views/diff.js
const { createDiffView } = (() => {
function createDiffView({ D, $, state, RADAR_AXES, escapeHtml, inspectorCapabilityProfile, openSingleToolModal, radarPoint, radarPoints, saveViewState }) {
  // AI_Infra generated snapshot visual-system.js SHA256 dfe3ce4b8fef227778dfde20bb5ceb22ab1a5fbd293cec6a7eaca4791f67eee8.
  // Exact source renderer subset; only neutral optimizer data and generic OP variants are selected.
  const compareGlyphs = (() => {
const tokens=Object.freeze({font:14,gap:24,dataWidth:160,dataHeight:64,opWidth:260,opHeight:48,cell:24,role:{activation:'#B1EF6B',weight:'#BCA0F3',aggregate:'#F2C45F',gradient:'#79D4F2',optimizer:'#B0B0B0'},parallel:{DP:'#8CE580',TP:'#B58AF7',SP:'#80B7F7',CP:'#80E5D3',PP:'#E580CF',EP:'#F7B080'}});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=(x,y,s,size=14,color='#E8E8E8',anchor='start')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" dominant-baseline="middle">${esc(s)}</text>`;
const rect=(x,y,w,h,rx=4,stroke='#888',fill='#202020',extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" stroke="${stroke}" fill="${fill}" ${extra}/>`;
function rankBoard(x,y,w,h,fill='#393939'){
const compact=h<64,inset=compact?9:16,r=compact?3:5;
let body=`<rect class="rank-outline outline" x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${fill}"/>`;
for(const px of [x+inset,x+w-inset])for(const py of [y+inset,y+h-inset])body+=`<circle class="rank-pin" cx="${px}" cy="${py}" r="${r}" fill="#2b2b2b"/>`;
return body;
}
function data(o,x,y,opts={}){
 const expanded=opts.expanded,shape=o.shape||[2,4],rows=shape.length===1?1:shape[0],cols=shape.length===1?shape[0]:shape[1],w=expanded?cols*tokens.cell:tokens.dataWidth,h=expanded?rows*tokens.cell:tokens.dataHeight,color=tokens.role[o.role]||'#B0B0B0';
 let body=expanded?'':rect(x,y,w,h,6,'none','#2d2d2d');
 if(expanded){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){body+=rect(x+c*24+2,y+r*24+2,20,20,1,'none',color,'fill-opacity=".18" data-element="true"');if(o.values)body+=text(x+c*24+12,y+r*24+12,o.values[r*cols+c],11,color,'middle')}body+=text(x,y-14,`${o.label} · [${shape}]`,14)}
 else {
  for(let i=0;i<4;i++)body+=rect(x+8,y+8+i*12,10,10,0,'none',color,`fill-opacity="${[1,.8,.6,.4][i]}"`);
  body+=text(x+27,y+22,o.label,16,'#fff')+text(x+27,y+46,`${shape.join(' × ')}  ${o.dtype||'FP16'}`,12,'#ccc');
 }
 if(opts.parallel&&opts.parallel!=='none'){let pc=tokens.parallel[opts.parallel];body+=`<path data-decoration="distribution" d="M${x},${y+h+8}v6h${w}v-6" stroke="${pc}" fill="none"/>`+text(x+w/2,y+h+30,`${opts.parallel} · ${opts.placement||'分片'}`,12,pc,'middle')}
 return `<g data-object="${esc(o.id)}" data-kind="${o.kind||'value'}" data-role="${esc(o.role||'activation')}" data-representation="${expanded?'expanded':'collapsed'}">${body}</g>`;
}
// Memory grid is a surface texture, not an element or capacity scale.
function memory(id,label,detail,x,y,w=300,h=106,physical=false){
 let b=rect(x,y,w,h,12,'none',physical?'#087CFA':'#2d2d2d');
 const cols=17,rows=5,gap=3,pad=9,cw=(w-pad*2-gap*(cols-1))/cols,ch=(h-pad*2-gap*(rows-1))/rows;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)b+=rect(x+pad+c*(cw+gap),y+pad+r*(ch+gap),cw,ch,1.5,physical?'#B3D7FF':'#aaa','#000','fill-opacity=".10" style="stroke-width:.65;stroke-opacity:.30"');
 b+=text(x+24,y+h*.36,label,Math.min(32,w*.09),'#fff')+text(x+24,y+h*.74,detail,Math.min(18,w*.047),'#eee');
 return `<g data-object="${esc(id)}" data-kind="${physical?'storage':'memref'}">${b}</g>`;
}
function node(kind,id,label,x,y){let w=180,h=64,b='';
 if(kind==='op'||kind==='communication'){w=tokens.opWidth;h=tokens.opHeight;b=rect(x,y,w,h,24,'#858585','#505050',kind==='communication'?'stroke-dasharray="5 4"':'')+`<g font-weight="650">${text(x+w/2,y+24,label,18,'#fff','middle')}</g>`}
 else if(kind==='add'||kind==='multiply'){w=h=48;const cx=x+24,cy=y+24;b=`<circle cx="${cx}" cy="${cy}" r="24" stroke="#ddd" fill="#111" style="stroke-width:1.5"/><path d="${kind==='add'?`M${cx-8} ${cy}H${cx+8} M${cx} ${cy-8}V${cy+8}`:`M${cx-6} ${cy-6}L${cx+6} ${cy+6} M${cx-6} ${cy+6}L${cx+6} ${cy-6}`}" stroke="#eee" fill="none" style="stroke-width:2" stroke-linecap="round"/>`}
 else if(kind==='memref'||kind==='storage'){return memory(id,label,kind==='memref'?'MemRef':'内存分配',x,y,w,h,kind==='storage')}
 else if(kind==='instruction'||kind==='task'){
 w=260;h=60;const green='#9EF04B';
 b=rect(x,y,w,h,0,'none',green)+rect(x+10,y+12,36,36,3,'none','#080b05');
 const icon=kind==='instruction'?'M9 9 L16 17 L9 25 M20 25 H29':'M9 10 H27 M9 18 H20 M9 26 H16 M23 22 L28 26 L23 30';
 b+=`<path data-icon="${kind}" transform="translate(${x+10} ${y+12})" d="${icon}" fill="none" stroke="${green}" style="stroke-width:2.6"/>`;
 b+=`<g font-weight="650">${text(x+62,y+30,label,20,'#080b05')}</g>`;
 }
 else if(kind==='rank'){b=rankBoard(x,y,w,h)+text(x+24,y+27,label,14)}
 else if(kind==='pass'){h=32;b=rect(x,y,w,h,0,'#aaa')+text(x+w/2,y+16,label,14,'#eee','middle')}
 else {const purple=['kernel','task','function','loop'].includes(kind),color=purple?'#9B91FF':'#999';b=rect(x,y,w,h,kind==='task'?8:2,color,'#202020',kind==='loop'?'stroke-dasharray="5 4"':'')+text(x+12,y+17,kind.toUpperCase(),10,color)+text(x+12,y+43,label);if(['kernel','function','rank','storage'].includes(kind))b+=`<path d="M${x},${y+28}h${w}" stroke="${color}"/>`;if(kind==='loop')b+=`<path d="M${x},${y}v${h}" stroke="${color}" stroke-width="3"/>`}
 return `<g data-object="${esc(id)}" data-kind="${kind}">${b}</g>`;
}

return {data,memory,node};
  })();

  // AI_Infra snapshot dfe3ce4: data(collapsed, optimizer), node(op), memory grid.
  // 轮次颜色只由编号和明暗主题决定，基准由线型和标签区分。
  function compareRunColor(r,light=document.documentElement.dataset.theme==='light') {
    if(r.id==='#10')return 'var(--ss-anomaly)';
    if(r.id==='#11')return light?'#047857':'#34d399';
    return r.id==='#0'?'#737373':light?'#606060':'#a3a3a3';
  }
  const runLabel=r=>`<span style="color:${compareRunColor(r)}">${r.id}</span>`;
  function renderDiffTip(tip,content) {
    // 提示浮层在两种主题下均使用深色背景。
    tip.replaceChildren(...content.split(/(#\d+\b)/g).map((part,i)=>{
      if(i%2===0)return part;
      const label=document.createElement('span');
      label.style.color=compareRunColor({id:part},false);
      label.textContent=part;
      return label;
    }));
  }
  function compareRunTitle(r) {
    return ({'#0':'基线','#3':'双缓冲预取','#10':'错峰轮转分核','#11':'快路径收敛'})[r.id] || r.shortLabel || r.title || 'Fork 分支';
  }
  // v50: exact 1:1 schematic geometry. viewBox 340×146 + xMidYMid meet keeps every
  // glyph undistorted; CSS width:100% / max-width:360px / height:auto means 1 SVG unit
  // === 1 CSS pixel. Fixed Y bands avoid text-on-grid / line-through-text overlaps:
  // bypass text 14 · bypass line 22 · left boxes 34–70 · pills 42–66 ·
  // down arrow 66–80 · 2×12 core grid 84–102 · return line 118 · caption 135.
  function compareSchematic(r) {
    // 正式复用 ai-infra-glyphs 资产：PtoTensorRoleGlyph (tensor / kv-cache) + PtoOpGlyph (layer-op)
    // 图元与外置标签分离，彻底避免深色文字压在网格/圆点底纹上发闷
    const n=Number(r.id.slice(1));
    const sec='var(--ss-text-secondary)',mut='var(--ss-text-muted)',accent=compareRunColor(r),red='var(--ss-anomaly)';
    const isLight=document.documentElement.dataset.theme==='light';
    const theme=isLight?'light':'dark';
    const label=(xx,yy,s,c=sec,anchor='middle',sz=12)=>`<text x="${xx}" y="${yy}" fill="${c}" text-anchor="${anchor}" font-size="${sz}" class="cmp-sch-label">${escapeHtml(s)}</text>`;
    const mountRoleGlyph=(variant,id,color,x,y,w,h)=>{
      if(window.PtoTensorRoleGlyph){
        // 图元只接受十六进制色值，其他绘图元素仍直接使用主题变量。
        if(color===red){
          const anomaly=getComputedStyle(document.documentElement).getPropertyValue('--ss-anomaly').trim();
          color=/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(anomaly)?anomaly:'#FD5644';
        }
        const inner=window.PtoTensorRoleGlyph.render({variant,id,label:'',color,width:w,height:h});
        return `<g transform="translate(${x} ${y})">${inner}</g>`;
      }
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${color}" fill-opacity="0.2"/>`;
    };
    const mountOpGlyph=(id,category,textStr,x,y,w,h)=>{
      if(window.PtoOpGlyph){
        return window.PtoOpGlyph.render({id,category,label:textStr,x,y,width:w,height:h,theme});
      }
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}" fill="#505050"/>`;
    };
    const dataEdge=(d,c=mut)=>`<path data-glyph="relation-data" d="${d}" stroke="${c}" stroke-width="1.3" fill="none"/>`;
    const head=(x,y,c=sec)=>`<path d="M${x-3.5} ${y-3}L${x} ${y}L${x-3.5} ${y+3}" stroke="${c}" stroke-width="1.3" fill="none"/>`;
    const headDown=(x,y,c=sec)=>`<path d="M${x-3} ${y-3.5}L${x} ${y}L${x+3} ${y-3.5}" stroke="${c}" stroke-width="1.3" fill="none"/>`;
    const barrierGlyph=(cx,cy,textStr)=>`<g data-glyph="logic-barrier"><line x1="${cx-76}" y1="${cy}" x2="${cx-12}" y2="${cy}" stroke="${red}" stroke-opacity="0.5" stroke-dasharray="3 2"/><polygon points="${cx},${cy-6} ${cx+6},${cy} ${cx},${cy+6} ${cx-6},${cy}" fill="${red}" fill-opacity="0.22" stroke="${red}" stroke-width="1.2"/><line x1="${cx+12}" y1="${cy}" x2="${cx+76}" y2="${cy}" stroke="${red}" stroke-opacity="0.5" stroke-dasharray="3 2"/>${label(cx,cy+18,textStr,red,'middle',12)}</g>`;
    const pipeGlyph=(x1,x2,y,textStr)=>`<g data-glyph="logic-pipe"><path d="M${x1} ${y}H${x2}" stroke="${accent}" stroke-width="1.2" stroke-dasharray="4 2" fill="none"/><rect x="${x1}" y="${y-3}" width="6" height="6" rx="1.5" fill="${accent}"/><rect x="${x2-6}" y="${y-3}" width="6" height="6" rx="1.5" fill="${accent}"/>${head(x2-8,y,accent)}${label((x1+x2)/2,y+18,textStr,accent,'middle',12)}</g>`;
    // 重新设计的 24 Cores 硬件底座模块：核块放大至 15×12px 饱满圆角格，配柔和底座托衬
    const grid=(all,accent,topY)=>{
      const gx=106, gw=228, gh=36;
      const tray=`<rect x="${gx-8}" y="${topY-5}" width="${gw+16}" height="${gh+10}" rx="8" fill="var(--ss-text)" fill-opacity="0.04"/>`;
      const lbl=`<text x="${gx-16}" y="${topY+17}" fill="${mut}" text-anchor="end" font-size="12" class="cmp-sch-sub">24 Cores</text>`;
      const cells=Array.from({length:24},(_,i)=>{
        const col=i%12,row=Math.floor(i/12),x=gx+col*19,y=topY+row*16,on=all||i<12;
        return `<rect x="${x}" y="${y}" width="15" height="12" rx="3" fill="${on?accent:'none'}" fill-opacity="${on?0.86:0}" stroke="${on?accent:mut}" stroke-opacity="${on?0.95:0.34}" stroke-width="1"${on?'':' stroke-dasharray="2.5 2"'}/>`;
      }).join('');
      return tray+lbl+cells;
    };
    const fast=n===11||n===12,fail=n===4||n===5,dual=[1,2,3,6,8,9].includes(n),full=n===10||fast;
    const yOff=fast?16:0;
    let b='';
    if(fast)b+=label(190,11,'t_dim ≤ 4 直通快路径',accent,'middle',12)+dataEdge('M52 18H264',accent)+head(264,18,accent);
    if(dual){
      b+=mountRoleGlyph('kv-cache',`cmp-${r.id}-ping`,accent,24,16+yOff,90,20);
      b+=label(69,11+yOff,'Ping UB',sec,'middle',12);
      b+=mountRoleGlyph('kv-cache',`cmp-${r.id}-pong`,accent,24,42+yOff,90,20);
      b+=label(69,75+yOff,'Pong UB',sec,'middle',12);
      b+=dataEdge(`M114 ${26+yOff}H138V${39+yOff}`,accent)+dataEdge(`M114 ${52+yOff}H138V${39+yOff}`,accent)+dataEdge(`M138 ${39+yOff}H204`,accent)+head(204,39+yOff,accent);
      b+=mountOpGlyph(`cmp-${r.id}-op`,'attention','Vector OP',210,22+yOff,140,34)+dataEdge(`M280 ${56+yOff}V${72+yOff}`,mut)+headDown(280,72+yOff,mut);
      b+=grid(false,accent,80+yOff)+label(190,136+yOff,'DMA // Vector 双缓冲',sec,'middle',12);
    }
    else if(fail){
      b+=mountRoleGlyph('tensor',`cmp-${r.id}-tile`,red,32,16+yOff,68,36);
      b+=label(66,66+yOff,'Tile 2×4',sec,'middle',12);
      b+=dataEdge(`M100 ${34+yOff}H204`,red)+head(204,34+yOff,red)+mountOpGlyph(`cmp-${r.id}-op`,'attention','Vector OP',210,17+yOff,140,34);
      b+=barrierGlyph(190,98+yOff,n===4?'#4 Golden 失败 · 根因待核查':'#5 静态 234KB > 预算 192KB');
    }
    else{
      const opCat=full?'attention':'cache';
      const opLabel=full?'Vector OP':'DMA';
      b+=mountRoleGlyph('tensor',`cmp-${r.id}-tile`,accent,32,16+yOff,68,36);
      b+=label(66,66+yOff,'Tile 2×4',sec,'middle',12);
      b+=dataEdge(`M100 ${34+yOff}H204`,accent)+head(204,34+yOff,accent)+mountOpGlyph(`cmp-${r.id}-op`,opCat,opLabel,210,17+yOff,140,34)+dataEdge(`M280 ${51+yOff}V${70+yOff}`,mut)+headDown(280,70+yOff,mut)+grid(full,accent,78+yOff);
      if(n===10)b+=barrierGlyph(190,126+yOff,'小 Shape 同步屏障');
      else if(fast)b+=pipeGlyph(106,334,126+yOff,'Ring 槽位复用');
      else b+=label(190,135+yOff,'12 核活跃 · 单流大块',sec,'middle',12);
    }
    const vbH=fast?162:144;
    return `<svg class="cmp-schematic cmp-formal-glyph" viewBox="0 0 380 ${vbH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${r.id} ${escapeHtml(compareRunTitle(r))} · 结构改动微图">${b}</svg>`;
  }

  function renderDiffView() {
    const container=$('view-diff'), c=state.contract;
    // 合并当前幕与完整历史实验库，确保无论在哪个 Act 下“+ 添加”、里程碑与 #10 vs #11 均可选可用
    const runMap=new Map();
    (D.BASE_RUNS||[]).forEach(r=>{if(!r.isRunning)runMap.set(r.id,{...r,isRunning:false});});
    state.runs.forEach(r=>{if(!r.isRunning)runMap.set(r.id,r);});
    const available=[...runMap.values()];
    if(!available.some(r=>r.id==='#12'))available.push({id:'#12',shortLabel:'Fork 自适应 Tile',isRunning:true,vecKB:null,workspaceKB:null,coreSkew:null});
    let ids=[...new Set(state.diffRunIds)].filter(id=>available.some(r=>r.id===id)).slice(0,4);
    for(const r of available)if(ids.length<2&&!ids.includes(r.id))ids.push(r.id);
    state.diffRunIds=ids;
    const cols=ids.map(id=>available.find(r=>r.id===id));
    if(!ids.includes(state.diffBaseline))state.diffBaseline=ids[0];
    const base=cols.find(r=>r.id===state.diffBaseline), target=D.getTargetLatencyUs(c), reg=c.p1MaxRegressionPct;
    const ev=r=>r.isRunning?{dims:Object.fromEntries(D.GATE_KEYS.map(k=>[k,'pending'])),risks:['候选尚待采集']}:D.evaluateRun(r,c);
    const same=fn=>new Set(cols.map(r=>JSON.stringify(fn(r)))).size===1;
    const fade=fn=>same(fn)?' cmp-identical':' cmp-different';
    const value=v=>Number.isFinite(v)?v:'—';
    const isLight=document.documentElement.dataset.theme==='light';
    const svg=(w,h,b,label)=>`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${label}">${b}</svg>`;
    const text=(x,y,s,cl='',anchor='start')=>`<text x="${x}" y="${y}" fill="var(--ss-text-secondary)" class="${cl}" text-anchor="${anchor}">${escapeHtml(s)}</text>`;
    const line=(x,y,x2,y2,cl='')=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="var(--ss-text-muted)" stroke-width="1" class="${cl}"/>`;

    const rawWidth=container.clientWidth||1100;
    const singleColumn=window.innerWidth<820;
    const splitHero=window.innerWidth>=1080;
    const upperGap=12;
    const heroInnerW=singleColumn?Math.max(320,rawWidth-40):Math.round((rawWidth-upperGap)*0.75-42);
    const leftW=splitHero?Math.max(360,heroInnerW-276):heroInnerW;

    const getPassCount=e=>Object.values(e?.dims||{}).filter(v=>v==='pass').length;
    const bestRun=cols.slice().sort((a,b)=>{
      const ea=D.evaluateRun(a,c),eb=D.evaluateRun(b,c);
      const pa=getPassCount(ea),pb=getPassCount(eb);
      if(pa!==pb)return pb-pa;
      return (a.p0Latency??9999)-(b.p0Latency??9999);
    })[0]||cols[cols.length-1];

    const isBaseRun=r=>r.id===base.id;

    // ---------- Band 1 · 端到端延迟（右栏黄金宽比：加厚 14px 条形 + 2/4 轮自适应行高） ----------
    const rowH=cols.length<=2?42:34, topY=28, plotH=cols.length*rowH;
    const latPadL=76, latReserve=Math.min(168,Math.max(136,Math.round(leftW*0.26)));
    const latPlotW=Math.max(120,leftW-latPadL-latReserve);
    const LAT_MAX=540;
    const lx=v=>latPadL+Math.min(LAT_MAX,Math.max(0,v))/LAT_MAX*latPlotW;
    const latDefs=`<defs>${cols.map(r=>{
      if(r.id==='#10')return '<linearGradient id="cmpGrad10" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="var(--ss-anomaly)"/><stop offset="100%" stop-color="#fb923c"/></linearGradient>';
      const color=compareRunColor(r);
      return `<linearGradient id="cmpGrad${r.id.slice(1)}"><stop offset="0%" stop-color="${color}" stop-opacity=".7"/><stop offset="100%" stop-color="${color}"/></linearGradient>`;
    }).join('')}</defs>`;
    const tx=lx(target);
    const targetBubble=`<g class="cmp-target-callout" transform="translate(${tx.toFixed(1)} 0)">
      <rect x="-34" y="1" width="68" height="19" rx="5.5" fill="${isLight?'#181818':'#242424'}"/>
      <polygon points="-3.5,20 3.5,20 0,24" fill="${isLight?'#181818':'#242424'}"/>
      <text x="0" y="14.5" fill="#f5f5f5" text-anchor="middle" font-size="11.5" font-weight="500">≤ ${Math.round(target)} μs</text>
    </g>`;
    const latency=latDefs
      +[0,520].map(v=>text(lx(v),14.5,v+' μs','cmp-axis-tick','middle')).join('')
      +targetBubble
      +cols.map((r,i)=>{
        const y=topY+Math.round(rowH/2)+i*rowH,range=r.latencyRangeUs,delta=r.p0Latency&&base.p0Latency?((r.p0Latency/base.p0Latency-1)*100).toFixed(1):null;
        const barFill=`url(#cmpGrad${r.id.slice(1)})`, dotFill=compareRunColor(r);
        const isBest=r.id===bestRun.id&&!isBaseRun(r);
        const barW=r.p0Latency?Math.max(0,lx(r.p0Latency)-latPadL):0;
        const barRect=r.p0Latency
          ?(isBaseRun(r)
            ?`<rect x="${latPadL}" y="${y-7}" width="${barW}" height="14" rx="4.5" fill="${barFill}" fill-opacity="0.16" stroke="${dotFill}" stroke-opacity="0.8" stroke-width="1"/>`
            :`<rect x="${latPadL}" y="${y-7}" width="${barW}" height="14" rx="4.5" fill="${barFill}"/>`)
          :'';
        const deltaCls=isBest?'is-best':(delta!==null&&Number(delta)>0?'is-hot':'');
        return `<g style="--run-color:${dotFill}" class="${fade(r=>r.p0Latency)}" data-tip="${r.id} · min–max ${range?range.join('–')+' μs':'尚无样本'} · 基准 ${base.id}"><circle cx="6" cy="${y}" r="3.5" fill="${dotFill}"/>${text(16,y+4,r.id+(r.id===base.id?' 基准':''),'cmp-run-label'+(isBest?' is-best':''))}${barRect}${r.p0Latency&&range?line(lx(range[0]),y,lx(range[1]),y,'cmp-envelope cmp-stem')+line(lx(range[0]),y-5,lx(range[0]),y+5,'cmp-stem')+line(lx(range[1]),y-5,lx(range[1]),y+5,'cmp-stem'):''}${text(leftW-latReserve+10,y+4,Number.isFinite(r.p0Latency)?r.p0Latency+' μs':'待采集',isBest?'is-best':'')}${text(leftW-6,y+4,delta===null?'待采集':r.id===base.id?'基准':(Number(delta)>0?'+':'')+delta+'%',deltaCls,'end')}</g>`;
      }).join('');

    // ---------- Band 1 · 六项门禁轮廓（左侧雷达 + 右侧单列图例 + 基准线框退隐） ----------
    const ordered=[...cols].sort((a,b)=>(a.id===base.id?-1:b.id===base.id?1:0));
    const runRadarOpacity=r=>isBaseRun(r)?0.03:0.17;
    const radarPolys=ordered.map(r=>{
      const prof=inspectorCapabilityProfile(r), neutral=isBaseRun(r), color=compareRunColor(r);
      return `<polygon class="cmp-radar-poly${neutral?' is-baseline':''}" data-run="${r.id}" points="${radarPoints(prof.values)}" fill="${color}" fill-opacity="${runRadarOpacity(r)}" stroke="${color}" stroke-width="${neutral?1.2:1.9}"${neutral?' stroke-dasharray="4 3"':''}/>`;
    }).join('');
    const radarDots=ordered.map(r=>{
      const prof=inspectorCapabilityProfile(r), neutral=isBaseRun(r), color=compareRunColor(r);
      return prof.values.map((v,i)=>{
        const p=radarPoint(v,i), fail=prof.statuses[i]==='fail'&&!neutral;
        if(fail)return `<g class="cmp-radar-fail" data-run="${r.id}"><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="5" fill="none" stroke="var(--ss-anomaly)" stroke-width="1.6"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.2" fill="var(--ss-anomaly)"/></g>`;
        return `<circle class="cmp-radar-dot" data-run="${r.id}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${neutral?2:3}" fill="${color}" opacity="${neutral?0.7:1}"/>`;
      }).join('');
    }).join('');
    const radarGrid=[1/3,2/3,1].map(v=>`<polygon class="cmp-radar-grid" points="${radarPoints(Array(6).fill(v))}"/>`).join('')
      +RADAR_AXES.map((_,i)=>{const p=radarPoint(1,i);return `<line class="cmp-radar-spoke" x1="176" y1="107" x2="${p[0]}" y2="${p[1]}"/>`;}).join('');
    const radarLabels=RADAR_AXES.map(([,label],i)=>
      `<span class="cmp-radar-axis axis-${i}">${escapeHtml(label)}</span>`).join('');
    const radarSvg=`<svg class="cmp-radar" viewBox="56 22 240 170" role="img" aria-label="六项门禁对照雷达">${radarGrid}${radarPolys}${radarDots}</svg>`;
    const verdictOf=r=>{
      if(r.isRunning)return {t:'待采集',c:''};
      const e=ev(r);
      if(Number.isFinite(r.p1RegressionPct)&&r.p1RegressionPct>reg)return {t:`泛化 +${r.p1RegressionPct}% 越界`,c:'cmp-bad'};
      if(e.overall==='pass')return {t:'6/6 全通过',c:'cmp-good'};
      if(e.overall==='progress')return {t:`未达 ${Math.round(target)} μs`,c:''};
      return {t:e.badge||'待核查',c:''};
    };
    const legend=cols.map(r=>{
      const isBase=r.id===base.id, color=compareRunColor(r), vd=verdictOf(r);
      return `<div class="cmp-legend-row" tabindex="0" data-legend-run="${r.id}" style="--run-color:${color}" aria-label="${r.id} ${escapeHtml(vd.t)}"><div class="cmp-legend-top"><span class="cmp-legend-swatch${isBase?' is-dashed':''}"></span><span class="cmp-legend-id">${r.id}${isBase?'<small class="cmp-baseline-tag">基准</small>':''}</span></div><span class="cmp-legend-verdict ${vd.c}">${escapeHtml(vd.t)}</span></div>`;
    }).join('');

    // ---------- Band 2 · 多 Shape 退化（恢复原始分轮次 4 列矩阵，支持悬停同行横向联动） ----------
    const scenarios=[
      {key:'shape-0',name:'[32,4096]',sub:'主场景',kind:'speed',fn:r=>r.p0Latency&&base.p0Latency?(r.p0Latency/base.p0Latency-1)*100:null},
      {key:'shape-1',name:'[1,128]',sub:'小 Shape',kind:'regress',fn:r=>r.p1RegressionPct},
      {key:'shape-2',name:'+64 尾块',sub:'边界',kind:'regress',fn:r=>r.tailRegressionPct},
      {key:'shape-3',name:'[16,2048]',sub:'中场景',kind:'speed',fn:r=>r.p0MidLatency&&base.p0MidLatency?(r.p0MidLatency/base.p0MidLatency-1)*100:null}
    ];
    const SPEED_MAX=65, REG_MIN=-6, REG_MAX=12;
    const posReg=v=>(Math.max(REG_MIN,Math.min(REG_MAX,v))-REG_MIN)/(REG_MAX-REG_MIN)*100;
    const zeroPct=posReg(0), limitPct=posReg(reg);
    const shapeColsHtml=cols.map(r=>{
      const baseNeutral=isBaseRun(r);
      const rowsHtml=scenarios.map(scn=>{
        const regress=scn.kind==='regress';
        const v=scn.fn(r), has=Number.isFinite(v), violate=regress&&has&&v>reg;
        let bar='', txt='—', valCls='';
        if(has){
          txt=(v>0?'+':'')+v.toFixed(1)+'%';
          if(regress){
            const pv=posReg(v), leftPct=Math.min(zeroPct,pv), widthPct=Math.max(v===0?0:2.5,Math.abs(pv-zeroPct));
            const barCls=violate?'is-bad':'is-run';
            if(widthPct>0)bar=`<i class="cmp-shape-bar ${barCls}" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%"></i>`;
          }else if(v!==0){
            const widthPct=Math.min(100,Math.abs(v)/SPEED_MAX*100);
            bar=`<i class="cmp-shape-bar is-run" style="left:0%;width:${widthPct.toFixed(1)}%"></i>`;
          }
          valCls=violate?'cmp-bad':(v>0?'cmp-warn':(v<=-10?'cmp-good':''));
        }
        return `<div class="cmp-shape-row${violate?' is-violate':''}${fade(x=>scn.fn(x))}" data-row-key="${scn.key}" data-tip="${r.id} · ${scn.name} ${scn.sub} · ${has?txt:'待采集'} · ${regress?'相对固定 Shape 基线（红线 +'+reg.toFixed(1)+'%）':'相对 '+base.id}">
          <span class="cmp-shape-row-name">${scn.name}</span>
          <span class="cmp-shape-track">${regress?`<b class="cmp-shape-zero" style="left:${zeroPct.toFixed(1)}%"></b><b class="cmp-shape-limit" style="left:${limitPct.toFixed(1)}%"></b>`:`<b class="cmp-shape-zero" style="left:0%"></b>`}${bar}</span>
          <span class="cmp-shape-val ${valCls}">${txt}</span>
        </div>`;
      }).join('');
      return `<article style="--run-color:${compareRunColor(r)}" class="cmp-card cmp-cell-card cmp-shape-col ${baseNeutral?'is-base-col':'is-cand-col'}">${rowsHtml}</article>`;
    }).join('');

    // ---------- Band 3 · 24 核横向条形图（100% 宽度响应式泳道 + 左侧 68px 对齐 Vec/Workspace） ----------
    const coreChart=r=>{
      if(r.isRunning)return `<div class="cmp-core-empty">等待设备采集</div>`;
      const skew=r.coreSkew;
      if(!Number.isFinite(skew))return `<div class="cmp-core-empty">未获得设备采样</div>`;
      const flat=skew<1.5;
      const loads=Array.from({length:24},(_,i)=>flat?80+(i*7%11)-5:i<12?90+(i*3%8):Math.round(92/(skew||2.46))+(i%4)-2);
      const mean=loads.reduce((a,b)=>a+b,0)/loads.length;
      const baseNeutral=isBaseRun(r);
      const activeColor=compareRunColor(r);
      const renderGroup=(label,slice,startIdx)=>`<div class="cmp-core-group">
        <span class="cmp-core-grp-label">${label}</span>
        <div class="cmp-core-lanes">${slice.map((v,j)=>{
          const lit=flat||(startIdx+j)<12;
          const pct=Math.max(3,Math.min(100,v));
          return `<span class="cmp-core-lane"><i style="width:${pct.toFixed(1)}%;background:${activeColor};opacity:${lit?(baseNeutral?0.85:0.92):0.28}"></i></span>`;
        }).join('')}</div>
      </div>`;
      return `<div class="cmp-core-chart" role="img" aria-label="24 核负载分布">
        ${renderGroup('CG 0–11',loads.slice(0,12),0)}
        ${renderGroup('CG 12–23',loads.slice(12,24),12)}
        <div class="cmp-core-mean-layer"><b class="cmp-core-mean" style="left:${Math.min(100,mean).toFixed(1)}%"></b></div>
      </div>`;
    };
    // 恢复原始单行横向片上内存（左标签 + 中间进度条带红线 + 右侧数值）
    const memory=(r,key,label,limit)=>{
      const n=r[key],bad=Number.isFinite(n)&&n>limit,near=Number.isFinite(n)&&!bad&&n>=limit*0.9;
      const fill=Number.isFinite(n)?Math.min(100,n/limit*100):0;
      const color=bad?'var(--ss-anomaly)':near&&r.id!=='#10'?'#fb923c':compareRunColor(r);
      const cls=bad?'cmp-bad':near?'cmp-warn':'';
      return `<div class="cmp-memory-inline${fade(r=>r[key])}" data-row-key="mem-${key}" data-tip="${r.id} · ${label} ${value(n)} / ${limit} KB · 较 ${base.id} ${n==null||base[key]==null?'待采集':(n-base[key]>0?'+':'')+(n-base[key])+'KB'}"><span class="cmp-memory-label">${label}</span><div class="cmp-capacity"><i style="width:${fill.toFixed(1)}%;background:${color}"></i><b style="left:90%"></b></div><strong class="${cls}">${Number.isFinite(n)?n+' / '+limit+' KB':'待采集'}</strong></div>`;
    };

    const specLine=r=>{
      const acc=r.id==='#4'?'QK 舍入（演算假设）':'Acc FP32';
      const ring=(r.id==='#2'||r.id==='#11')?'Ring 复用 · ':'';
      const fast=r.id==='#11'?'t_dim≤4 · ':'';
      return `${fast}${ring}${acc} · WS ${value(r.workspaceKB)} KB`;
    };
    const bestEval=D.evaluateRun(bestRun,c);
    const bestPassCount=getPassCount(bestEval);
    const bestLat=Number.isFinite(bestRun.p0Latency)?bestRun.p0Latency.toFixed(1):'—';
    const bestDeltaNum=Number.isFinite(bestRun.p0Latency)&&Number.isFinite(base.p0Latency)&&bestRun.id!==base.id?((bestRun.p0Latency-base.p0Latency)/base.p0Latency)*100:null;
    const bestDelta=bestDeltaNum!==null?bestDeltaNum.toFixed(1)+'%':null;
    const bestPassAll=bestPassCount===6;
    const bestStatusText=bestPassAll?'6/6 全通过':`${bestPassCount}/6 门禁通过`;
    const bestSummaryNote=escapeHtml(compareRunTitle(bestRun));
    const heroHeadline=bestDeltaNum!==null&&bestDeltaNum<0
      ?`${runLabel(bestRun)} ${bestSummaryNote}将延迟压低 ${Math.abs(bestDeltaNum).toFixed(1)}%`
      :`端到端延迟 · ${runLabel(bestRun)} ${bestSummaryNote}`;
    const heroTone=bestPassAll?'is-pass':(bestDeltaNum!==null&&bestDeltaNum<0?'is-improve':'');
    const targetGapText=Number.isFinite(bestRun.p0Latency)
      ?(bestRun.p0Latency<=target?`优于目标 ${(target-bestRun.p0Latency).toFixed(1)} μs`:`距 ${Math.round(target)} μs 目标差 ${(bestRun.p0Latency-target).toFixed(1)} μs`)
      :'等待性能采集';

    container.innerHTML=`<div class="cmp-workspace cmp-bento ${state.diffOnly!==false?'cmp-diff-only':''}" style="--compare-count:${cols.length}">
      <div class="cmp-controls">${cols.map(r=>`<span class="cmp-chip ${r.id===base.id?'is-baseline':''}" style="--run-color:${compareRunColor(r)}"><button class="cmp-chip-id" data-baseline="${r.id}" aria-pressed="${r.id===base.id}" data-tip="${r.id===base.id?'当前对比基准':'点击设为对比基准'}"><i aria-hidden="true"></i><b>${r.id}</b></button>${r.id===base.id?'<small class="cmp-chip-base">基准</small>':''}${cols.length>2?`<button class="cmp-chip-x" data-remove="${r.id}" data-tip="移除 ${r.id}" aria-label="移除 ${r.id}">×</button>`:''}</span>`).join('')}<span class="cmp-controls-sep" aria-hidden="true"></span><details class="cmp-picker"><summary>+ 添加</summary><div>${available.map(r=>`<button data-add="${r.id}" ${ids.includes(r.id)||cols.length>=4?'disabled':''}>${runLabel(r)} · ${escapeHtml(r.shortLabel||r.title||'候选')}</button>`).join('')}</div></details><button class="cmp-text-ctl" data-preset="#0,#3,#10,#11" data-tip="关键里程碑 (#0·#3·#10·#11)">里程碑</button><button class="cmp-text-ctl" data-preset="#10,#11" data-tip="终局取舍 (#10 vs #11)"><span>${runLabel({id:'#10'})} vs ${runLabel({id:'#11'})}</span></button><label class="cmp-toggle"><input id="compareDiffOnly" type="checkbox" ${state.diffOnly!==false?'checked':''}/>仅高亮差异项</label></div>

      <div class="cmp-bento-hero" data-band="outcome">
        <article class="cmp-card cmp-card-hero ${heroTone}">
          <div class="cmp-card-head">
            <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M9 1.5 3.5 9h4.2L7 14.5 12.5 7H8.3L9 1.5Z"/></svg></span><span>${heroHeadline}</span></h3>
            <span class="cmp-card-tip" data-tip="端到端延迟 · 目标 ≤${target} μs · 契约 ${c.version}" aria-label="查看口径">i</span>
          </div>
          <div class="cmp-hero-body">
            <div class="cmp-hero-kpi">
              <div class="cmp-hero-metric ${heroTone}">
                <span>${runLabel(bestRun)} 最优</span>
                <strong>${bestLat}<small class="cmp-hero-unit">μs</small>${bestDeltaNum!==null&&bestDeltaNum<0?'<em class="cmp-hero-down">↓</em>':''}</strong>
              </div>
              <div class="cmp-hero-subrow">
                ${bestDelta?`<span class="cmp-hero-delta ${bestDeltaNum<0?'is-good':''}">${bestDelta}</span>`:''}
                ${bestRun.id!==base.id&&Number.isFinite(base.p0Latency)?`<span class="cmp-hero-vs">vs ${runLabel(base)} (${base.p0Latency.toFixed(1)} μs)</span>`:''}
              </div>
              <div class="cmp-hero-status-row">
                <span class="cmp-hero-gate ${bestPassAll?'is-good':'is-warn'}">${bestStatusText}</span>
                <span class="cmp-hero-gap">${escapeHtml(targetGapText)}</span>
              </div>
            </div>
            <div class="cmp-hero-chart">
              ${svg(leftW,topY+plotH+6,latency,'延迟与样本包络')}
            </div>
          </div>
        </article>

        <article class="cmp-card cmp-card-radar">
          <div class="cmp-card-head">
            <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><polygon points="8,1.5 13.8,4.8 13.8,11.2 8,14.5 2.2,11.2 2.2,4.8"/></svg></span>六项门禁轮廓</h3>
            <span class="cmp-card-tip" data-tip="多维取舍 · 泛化退化上限 ≤+${reg.toFixed(1)}%" aria-label="查看口径">i</span>
          </div>
          <div class="cmp-radar-wrap">
            <div class="cmp-radar-stage">${radarSvg}${radarLabels}</div>
            <div class="cmp-legend">${legend}</div>
          </div>
        </article>
      </div>

      <div class="cmp-matrix-head">
        <span class="cmp-matrix-meta">${cols.length} 轮并排 · 悬停同行横向联动</span>
        <div class="cmp-matrix-cols">${cols.map(r=>{
          const title=escapeHtml(compareRunTitle(r));
          return `<div class="cmp-matrix-col ${isBaseRun(r)?'is-base-col':'is-cand-col'}">
            <span class="cmp-matrix-id" style="--run-color:${compareRunColor(r)}"><strong>${r.id}</strong></span>
            <div class="cmp-matrix-details">
              <div class="cmp-matrix-col-row">
                <span class="cmp-matrix-lat">${Number.isFinite(r.p0Latency)?r.p0Latency+' μs':'待采集'}</span>
                ${isBaseRun(r)?'<small>基准</small>':''}
              </div>
              <div class="cmp-matrix-title" data-tip="${title.replace(/"/g,'&quot;')}">${title}</div>
            </div>
          </div>`;
        }).join('')}</div>
      </div>

      <section class="cmp-matrix-band" data-band="shapes">
        <div class="cmp-band-head">
          <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M2 12h12M3.5 9.5 6.5 6l3 2.5L13 4"/></svg></span>多 Shape 退化</h3>
          <div class="cmp-head-actions">
            <span class="cmp-head-meta">边界红线 +${reg.toFixed(1)}%</span>
            <span class="cmp-card-tip" data-tip="泛化边界 · 红线 +${reg.toFixed(1)}% · 条形按轮次着色，橙色表示退化，红色表示越界" aria-label="查看口径">i</span>
          </div>
        </div>
        <div class="cmp-matrix-grid">${shapeColsHtml}</div>
      </section>

      <section class="cmp-matrix-band" data-band="hardware">
        <div class="cmp-band-head">
          <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg></span>核间负载与内存占用</h3>
          <div class="cmp-head-actions">
            <button type="button" class="cmp-head-link" id="cmpCounterToggle" aria-expanded="false">原始 Counter 明细 ▸</button>
            <span class="cmp-card-tip" data-tip="硬件资源 · CG 0–23 归一化负载分布与 Vec / Workspace 占用" aria-label="查看口径">i</span>
          </div>
        </div>
        <div class="cmp-matrix-grid">${cols.map(r=>{
          const skew=r.coreSkew,flat=Number.isFinite(skew)&&skew<1.5,baseNeutral=isBaseRun(r);
          const skewCls=baseNeutral?'is-base':(flat?'is-good':'is-active');
          return `<article class="cmp-card cmp-cell-card cmp-hw-cell ${baseNeutral?'is-base-col':'is-cand-col'}">
            <div class="cmp-hw-skew-row">
              <span class="cmp-hw-skew-label ${skewCls}${fade(r=>r.coreSkew)}">${Number.isFinite(skew)?(flat?'核间均衡':'核间不均'):'待采集'}</span>
              <strong class="cmp-hw-skew-val ${skewCls}${fade(r=>r.coreSkew)}">${Number.isFinite(skew)?skew.toFixed(2)+'×':'—'}</strong>
            </div>
            <div class="cmp-core${fade(r=>r.coreSkew)}" data-tip="${r.id} · Core 0..23 负载分布 · ${flat?'24 核均衡映射':'CG 0–11 满载，CG 12–23 低载不均 '+value(skew)+'×'}">${coreChart(r)}</div>
            <div class="cmp-mem-group">${memory(r,'vecKB','Vec',c.vecLimitKB)}${memory(r,'workspaceKB','Workspace',c.maxWorkspaceKB)}</div>
          </article>`;
        }).join('')}</div>
        <div class="cmp-card cmp-drawer-panel" id="cmpCounterPanel" hidden>
          <div class="cmp-columns">${cols.map(r=>`<div><strong>${runLabel(r)}</strong>${[['MTE2 Stall','mte2'],['MTE3','mte3'],['AIV Time','aiv_time'],['Core Skew','core_skew'],['Vec Conflict','vec_resc_cflt'],['ICache Miss','icache_miss'],['Vector Util',null],['Cube Util',null],['L2 Hit Rate',null],['Scalar Wait',null],['Sync Barrier',null]].map(([l,k])=>`<div class="cmp-counter${fade(r=>r.counters?.[k])}"><span>${l}</span><span>${value(r.counters?.[k])}</span></div>`).join('')}</div>`).join('')}</div>
        </div>
      </section>

      <section class="cmp-matrix-band" data-band="structure">
        <div class="cmp-band-head">
          <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5"/></svg></span>结构改动微图</h3>
          <div class="cmp-head-actions">
            <button type="button" class="cmp-head-link" id="cmpDiffToggle" aria-expanded="false">源码 Diff ▸</button>
            <span class="cmp-card-tip" data-tip="机制演进 · Tensor → OP → Core 正式图元拓扑" aria-label="查看口径">i</span>
          </div>
        </div>
        <div class="cmp-matrix-grid">${cols.map(r=>{
          const baseNeutral=isBaseRun(r);
          return `<article class="cmp-card cmp-cell-card cmp-sch-col ${baseNeutral?'is-base-col':'is-cand-col'}">
            <div class="cmp-sch-stage ${fade(r=>specLine(r))}">${compareSchematic(r)}</div>
            <div class="cmp-sch-foot">
              <span class="cmp-spec-line">${escapeHtml(specLine(r))}</span>
              <div class="cmp-tools-inline">
                <button data-compare-tool="pass-inspector" data-run="${r.id}">Pass ↗</button>
                <button data-compare-tool="perf-lane" data-run="${r.id}">Perf ↗</button>
                <button data-compare-tool="compute-explorer" data-run="${r.id}">Compute ↗</button>
              </div>
            </div>
          </article>`;
        }).join('')}</div>
        <div class="cmp-card cmp-drawer-panel" id="cmpDiffPanel" hidden>
          ${cols.filter(r=>r.id!==base.id).map(r=>`<h4>${runLabel(r)} · ${escapeHtml(r.shortLabel||r.title||'候选')}</h4><pre class="cmp-source">${escapeHtml('- '+(base.codeSnippet||base.summary||'无绑定源码')+'\n+ '+(r.codeSnippet||r.summary||'尚未绑定源码'))}</pre>`).join('')}
          <details><summary>完整 PyPTO 变更依据</summary>${D.CODE_DIFF_HUNKS.map(h=>`<h4>${escapeHtml(h.title)}</h4><pre class="cmp-source">${h.lines.map(l=>escapeHtml((l.type==='add'?'+ ':l.type==='del'?'- ':'  ')+l.text)).join('\n')}</pre>`).join('')}</details>
        </div>
      </section></div>`;
    // v50: verify each structural schematic keeps the exact 340/132 aspect ratio.
    requestAnimationFrame(()=>container.querySelectorAll('.cmp-schematic').forEach(s=>{
      const box=s.getBoundingClientRect();
      if(box.height)s.dataset.aspectDelta=Math.abs(box.width/box.height-340/132).toFixed(3);
    }));
    // Radar ↔ legend focus/hover linkage: thicken the active round, dim the rest.
    const setRadarHighlight=(rid,on)=>{
      const radar=container.querySelector('.cmp-radar');
      if(!radar)return;
      radar.querySelectorAll('.cmp-radar-poly,.cmp-radar-dot,.cmp-radar-fail').forEach(el=>{
        const match=el.getAttribute('data-run')===rid;
        el.classList.toggle('is-dim',on&&!match);
        el.classList.toggle('is-active',on&&match);
      });
    };
    container.querySelectorAll('.cmp-legend-row').forEach(row=>{
      const rid=row.dataset.legendRun;
      row.addEventListener('mouseenter',()=>setRadarHighlight(rid,true));
      row.addEventListener('mouseleave',()=>setRadarHighlight(rid,false));
      row.addEventListener('focus',()=>setRadarHighlight(rid,true));
      row.addEventListener('blur',()=>setRadarHighlight(rid,false));
    });
    // Cross-column horizontal row guide: hovering a shape or memory row highlights
    // the exact same metric row horizontally across all compared rounds.
    const setRowHighlight=(key,on)=>{
      const scope=key.startsWith('shape-')?container.querySelector('[data-band="shapes"]'):container.querySelector('[data-band="hardware"]');
      if(!scope)return;
      scope.classList.toggle('has-row-focus',on);
      scope.querySelectorAll('[data-row-key]').forEach(el=>{
        el.classList.toggle('is-row-focus',on&&el.dataset.rowKey===key);
      });
    };
    container.querySelectorAll('[data-row-key]').forEach(row=>{
      const key=row.dataset.rowKey;
      row.addEventListener('mouseenter',()=>setRowHighlight(key,true));
      row.addEventListener('mouseleave',()=>setRowHighlight(key,false));
    });
    container.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{state.diffRunIds=b.dataset.preset.split(',');state.diffBaseline=state.diffRunIds[0];saveViewState();renderDiffView();});
    container.querySelectorAll('[data-baseline]').forEach(b=>b.onclick=()=>{state.diffBaseline=b.dataset.baseline;saveViewState();renderDiffView();});
    container.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{state.diffRunIds=ids.filter(id=>id!==b.dataset.remove);saveViewState();renderDiffView();});
    container.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{state.diffRunIds.push(b.dataset.add);saveViewState();renderDiffView();});
    $('compareDiffOnly').onchange=e=>{state.diffOnly=e.target.checked;container.querySelector('.cmp-workspace').classList.toggle('cmp-diff-only',state.diffOnly);};
    container.querySelectorAll('[data-compare-tool]').forEach(b=>b.onclick=()=>{state.selectedRunId=b.dataset.run;openSingleToolModal(b.dataset.compareTool,available.find(r=>r.id===b.dataset.run));const iframe=$('toolModalIframe');if(iframe)iframe.dataset.run=b.dataset.run;});
    const bindPanelToggle=(btnId,panelId,labelText)=>{
      const btn=$(btnId),panel=$(panelId);
      if(!btn||!panel)return;
      btn.onclick=()=>{
        const open=panel.hidden;
        panel.hidden=!open;
        btn.setAttribute('aria-expanded',String(open));
        btn.textContent=`${labelText} ${open?'▾':'▸'}`;
      };
    };
    bindPanelToggle('cmpCounterToggle','cmpCounterPanel','Counter');
    bindPanelToggle('cmpDiffToggle','cmpDiffPanel','源码 Diff');
  }

  return { compareRunTitle, renderDiffView, renderDiffTip };
}

return { createDiffView };
})();
// src/views/gate.js
const { createGateView } = (() => {
function createGateView({ D, $, state, cancelEvolution, compareRunTitle, escapeHtml, nowTs, openGenericModal, renderAll, renderShell, saveViewState, showToast }) {
  // ---------- VIEW 3: Acceptance Gate (Scenario A #11 vs Scenario D #10) ----------
  // v47 release console. Metrics stay in the original contract/data vocabulary.
  const GATE_AXES = {
    gen: {label:'延迟 × 泛化退化',title:'小 Shape 退化 (%)',min:-4,max:8,ticks:[-4,-2,0,2,4,6,8],value:r=>r.p1RegressionPct,format:v=>(v>0?'+':'')+v.toFixed(1)+'%'},
    mem: {label:'延迟 × Vec 内存',title:'片上 Vec 占用 (KB)',min:80,max:260,ticks:[80,112,152,192,224,260],value:r=>r.vecKB,format:v=>v+' KB'},
    acc: {label:'延迟 × 精度误差',title:'Golden 误差 · 对数轴',min:-5,max:-1,ticks:[1e-5,1e-4,1e-3,1e-2,1e-1],value:r=>parseFloat(r.maxRelErr),format:v=>v.toExponential(2)},
  };
  let gateMorphFrame=0;
  function gateTarget() {return state.contract.targetUs ?? D.getTargetLatencyUs(state.contract);}
  function gateRegression() {return state.contract.maxRegPct ?? state.contract.p1MaxRegressionPct;}
  function gateHardFail(r) {
    const ev=D.evaluateRun(r,state.contract);
    return !r.buildOk||!r.testsOk||['hardware','correctness','precision','engineering'].some(k=>ev.dims[k]==='fail');
  }
  function gateCoverage(r) {
    const target=gateTarget(),reg=gateRegression(),v=(n,suffix='')=>Number.isFinite(n)?n.toFixed(1)+suffix:'未采集';
    const pct=n=>(n>0?'+':'')+v(n,'%');
    const hardware=!r.buildOk||r.vecKB>state.contract.vecLimitKB;
    const accuracy=!r.testsOk||r.precisionMarginPct<state.contract.minPrecisionMarginPct;
    return D.COVERAGE_SHAPES.map((s,i)=>{
      let status='PASS',metric='',ratio=.88;
      if(!r.buildOk){status='WARN';metric='编译阻断 · 未执行';ratio=.18;}
      switch(i){
        case 0: metric=Number.isFinite(r.p0Latency)?v(r.p0Latency,'μs')+(r.p0Latency>target?' · 未达 '+target+'μs':' · 目标内'):'未计时 · Vec 静态越界';if(!r.buildOk||!r.testsOk)status='FAIL';else if(r.p0Latency>target)status='WARN';ratio=Number.isFinite(r.p0Latency)?Math.min(1,target/r.p0Latency):1;break;
        case 1: if(r.buildOk){metric='Vec '+r.vecKB+' / '+state.contract.vecLimitKB+'KB';if(hardware)status='FAIL';ratio=r.vecKB/state.contract.vecLimitKB;}break;
        case 2: if(r.buildOk){metric=pct(r.p1RegressionPct)+' · ≤+'+reg.toFixed(1)+'%';if(r.p1RegressionPct>reg)status='FAIL';ratio=Math.min(1,Math.abs(r.p1RegressionPct)/Math.max(reg,1));}break;
        case 3: if(r.buildOk){metric=pct(r.tailRegressionPct)+' · ≤+'+reg.toFixed(1)+'%';if(r.tailRegressionPct>reg)status='FAIL';ratio=Math.min(1,Math.abs(r.tailRegressionPct)/Math.max(reg,1));}break;
        case 4: metric='Vec '+r.vecKB+' / '+state.contract.vecLimitKB+'KB';if(hardware)status='FAIL';else if(r.buildOk)metric+=' · 历史覆盖';ratio=Math.min(1,r.vecKB/state.contract.vecLimitKB);break;
        case 5: if(r.buildOk){metric=r.testsOk?'Fixture · 历史 PASS':'Golden 对拍失败';if(!r.testsOk)status='FAIL';}break;
        case 6: if(r.buildOk)metric='8 seeds · 历史覆盖';break;
        case 7: if(r.buildOk){metric='误差 '+r.maxRelErr.split(' ')[0]+' · 裕度 '+r.precisionMarginPct+'%';if(accuracy)status='FAIL';ratio=Math.min(1,parseFloat(r.maxRelErr)/(1/128));}break;
      }
      return {...s,status,metric,ratio};
    });
  }
  function gateVerdict(r) {
    const ev=D.evaluateRun(r,state.contract),hard=gateHardFail(r),coverage=gateCoverage(r);
    const pass=ev.overall==='pass'&&coverage.every(s=>s.status==='PASS');
    const blocked=hard||ev.dims.generalization==='fail'||ev.dims.performance==='fail';
    return {pass,coverage,tone:pass?'pass':blocked?'fail':'warn',
      text:pass?'✓ 可放行 · 约束帕累托唯一前沿解':hard?'✕ 硬约束违规 · 禁止放行':ev.dims.generalization==='fail'?'✕ 红线阻断 · 泛化越界，不可直接放行':ev.dims.performance==='fail'?'✕ 资源契约越界 · 不可放行':'! 未达性能目标 · 仅作保守基线',
      reason:pass?'全部 6 项契约满足，可记录本轮采纳决定。':ev.risks.join('；')||'未达当前主场景性能目标。'};
  }
  function gateRationale(r) {
    const fastest=state.runs.find(x=>x.id==='#10');
    if(r.id==='#11'&&fastest)return `较无约束最快解 #10 仅慢 +${((r.p0Latency/fastest.p0Latency-1)*100).toFixed(1)}% (+${(r.p0Latency-fastest.p0Latency).toFixed(1)}μs)，换回小 Shape ${(r.p1RegressionPct-fastest.p1RegressionPct).toFixed(1)}pp 稳健收益与 ${fastest.vecKB-r.vecKB}KB Vec 裕度。`;
    if(!r.buildOk)return `Vec ${r.vecKB}KB 超出 ${state.contract.vecLimitKB}KB 物理上限，编译中止；尚无设备计时和压力采样。`;
    if(gateHardFail(r))return r.failReason||`精度裕度 ${r.precisionMarginPct}% 低于契约 ≥${state.contract.minPrecisionMarginPct}%，不可用性能收益抵消。`;
    return `主场景 ${r.p0Latency.toFixed(1)}μs；小 Shape ${r.p1RegressionPct>0?'+':''}${r.p1RegressionPct.toFixed(1)}%，尾块 ${r.tailRegressionPct>0?'+':''}${r.tailRegressionPct.toFixed(1)}%；Vec ${r.vecKB}KB。`;
  }
  function renderGateVerdict() {
    const r=state.runs.find(r=>r.id===state.gateCandidateId),v=gateVerdict(r);
    const picks=['#11','#10','#3'];if(!picks.includes(r.id))picks.push(r.id);
    const signed=state.gateSignoffs?.[r.id]===JSON.stringify(state.contract);
    const passCount=v.coverage.filter(s=>s.status==='PASS').length;
    const failCount=v.coverage.filter(s=>s.status==='FAIL').length;
    const shortVerdict=signed?'已签核放行':v.pass?'可放行':gateHardFail(r)?'硬约束违规':v.tone==='fail'?'红线阻断':'保守基线';
    $('gateVerdict').innerHTML=`<header class="gate-card-head"><div class="gate-title-wrap"><svg class="gate-title-ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 2.2 14.5 4.4v4.4c0 3.4-2.3 6.2-5.5 7.2-3.2-1-5.5-3.8-5.5-7.2V4.4L9 2.2Z"/><path d="m6.6 9.1 1.7 1.7 3.3-3.5"/></svg><h3>签核结论</h3></div><div class="gate-head-right"><button id="gateDeepCompare" class="release-deep">多轮对照 ↗</button><button type="button" class="cmp-info-dot" data-tip="硬件 Ascend 910B2 (24 AIC / 48 AIV) · 契约 ${state.contract.version} · 指纹 ${state.contract.fingerprint} · 历史采样记录，原始采集待真机复核" aria-label="查看签核与硬件指纹">i</button></div></header><div class="release-picks">${picks.filter(id=>state.runs.some(x=>x.id===id)).map(id=>`<button data-gate-cand="${id}" aria-pressed="${id===r.id}">${id} ${id==='#11'?'推荐':id==='#10'?'越界':id==='#3'?'保守':'已选'}</button>`).join('')}</div><div class="gate-kpi-block"><div class="gate-kpi-num-row"><strong class="gate-kpi-num mono">${r.p0Latency==null?'未计时':r.p0Latency.toFixed(1)}</strong>${r.p0Latency==null?'':'<span class="gate-kpi-unit mono">μs</span>'}</div><div class="gate-kpi-subrow"><span class="gate-kpi-title">${escapeHtml(r.id==='#3'?'K=128 双缓冲预取':compareRunTitle(r))}</span><span class="gate-tag ${v.tone}">${shortVerdict}</span></div></div><p class="release-rationale">${gateRationale(r)}</p><div class="release-actions"><button id="gateSignoff" class="release-primary" ${!v.pass||signed?'disabled':''}>${signed?'已签核放行 ✓':'确认采纳放行'}</button><button id="generatePrReportBtn" class="release-secondary">验收报告</button></div>`;
    $('gateCoverageCount').textContent=`${r.id} · ${passCount}/8 PASS`;
    $('gateCoverageCount').className=`gate-tag mono ${failCount?'fail':passCount===8?'pass':'warn'}`;
    $('gateBoundaryMatrix').innerHTML=v.coverage.map((s,i)=>`<article class="boundary-cell ${s.status.toLowerCase()}" data-scenario="${i}"><div class="boundary-cell-top"><strong class="mono">${s.shape}</strong>${s.status==='PASS'?'':`<span class="gate-tag ${s.status.toLowerCase()} mono">${s.status}</span>`}</div><p class="boundary-metric mono">${s.metric.replace(/ · (目标内|历史覆盖)/g,'')}</p><div class="boundary-track"><i style="width:${Math.max(.12,s.ratio)*100}%"></i></div></article>`).join('');
    const suffix=r.id.slice(1);
    $('gateArtifacts').innerHTML=`<div class="gate-artifacts-list">${[`decode_sparse_attn_csa_r${suffix}.pto`,`kernel_910b2_r${suffix}.o`,`bench_v3_r${suffix}.json`,`golden_verify_r${suffix}.log`].map((name,i)=>`<span class="gate-artifact-chip mono" data-tip="${r.id} · ${['固定版本源码锚点','Ascend 910B2 编译对象','当前契约压力覆盖摘要','Golden 对拍与误差记录'][i]} · ${!r.buildOk&&i?'编译阻断，产物待生成':'历史产物索引，原始文件待复核'}">${name}</span>`).join('')}</div>`;
    /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('#gateVerdict [data-gate-cand]')).forEach(b=>b.onclick=()=>selectGateRun(b.dataset.gateCand));
    $('gateSignoff').onclick=()=>{if(!gateVerdict(r).pass)return;state.gateSignoffs=state.gateSignoffs||{};state.gateSignoffs[r.id]=JSON.stringify(state.contract);state.auditEvents.push({ts:nowTs(),kind:'human',title:`签核放行 ${r.id} · ${state.contract.version}`,detail:`${gateRationale(r)} 历史记录采纳；原始采集待真机复核。`});renderGateVerdict();showToast(`${r.id} 采纳决定已写入版本流水`);};
    $('generatePrReportBtn').onclick=()=>openGateReport(r);
    $('gateDeepCompare').onclick=()=>{state.diffRunIds=r.id==='#11'?['#10','#11']:[r.id,'#11'];state.activeView='diff';saveViewState();renderAll();};
  }
  function openGateReport(r) {
    cancelEvolution();
    const v=gateVerdict(r),content=[`# 验收报告 · ${r.id} · ${state.contract.version}`,v.text,gateRationale(r),'',`硬件：Ascend 910B2 · 24 AIC / 48 AIV`,`复现指纹：${state.contract.fingerprint}`,`Golden 红线：rtol=1/128；最大相对误差：${r.maxRelErr}`,'数据状态：历史采样记录 · 原始采集待真机复核','',...v.coverage.map(s=>`${s.status.padEnd(4)}  ${s.shape} · ${s.metric}`),'',`签核：${state.gateSignoffs?.[r.id]===JSON.stringify(state.contract)?'已采纳放行':'尚未签核'}`].join('\n');
    openGenericModal(`验收报告 · ${r.id}`,`<pre class="code-editor-area" style="margin:0;white-space:pre-wrap;min-height:240px">${escapeHtml(content)}</pre>`,true,content);
  }
  function selectGateRun(id) {
    state.gateCandidateId=id;state.selectedGateRunId=id;state.selectedRunId=id;
    renderGateVerdict();syncGateSelection();renderShell();
  }
  function syncGateSelection() {
    /** @type {NodeListOf<SVGElement>} */ (document.querySelectorAll('#gatePareto [data-gate-run]')).forEach(g=>g.setAttribute('aria-pressed',String(g.dataset.gateRun===state.gateCandidateId)));
  }
  function renderGateView() {
    if(!state.runs.some(r=>r.id===state.gateCandidateId&&!r.isRunning))state.gateCandidateId=state.runs.find(r=>!r.isRunning)?.id;
    if(!state.gateCandidateId)return;
    state.selectedGateRunId=state.gateCandidateId;
    state.gateAxis=state.gateAxis||'gen';
    const runCount=state.runs.filter(r=>!r.isRunning&&r.evidenceGrade!=='candidate').length;
    $('view-gate').innerHTML=`<div class="release-console gate-bento"><div class="release-top"><section class="pareto-stage gate-card gate-card-hero"><header class="gate-card-head"><div class="gate-title-wrap"><svg class="gate-title-ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 15.5V2.5"/><path d="M2.5 15.5h13"/><path d="M5 12.5c2-1.8 3.6-4.5 7.5-7"/><circle cx="7.2" cy="10.2" r="1.4" fill="currentColor" stroke="none"/><circle cx="11.8" cy="6" r="1.4" fill="currentColor" stroke="none"/></svg><h3>帕累托前沿</h3></div><div class="gate-head-right"><div class="pareto-switch" role="group" aria-label="切换目标轴">${Object.entries(GATE_AXES).map(([key,a])=>`<button data-gate-axis="${key}" aria-pressed="${key===state.gateAxis}">${a.label}</button>`).join('')}</div><button type="button" class="cmp-info-dot" data-tip="共 ${runCount} 轮 · 左下绿色区域为契约可行达标区（越左越下越优）；虚线为无约束前沿，空心灰圆为被支配解，× 为硬约束违例；点击任意点切换右侧签核候选。" aria-label="查看帕累托图例说明">i</button></div></header><div class="pareto-svg-wrap"><svg id="gatePareto" role="group" aria-label="多目标设计空间帕累托前沿"></svg></div><p id="gateAxisNote" class="pareto-note" hidden></p></section><aside id="gateVerdict" class="gate-card gate-card-verdict" aria-live="polite"></aside></div><section class="boundary-section gate-card gate-card-wide"><header class="gate-card-head"><div class="gate-title-wrap"><svg class="gate-title-ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="5" height="5" rx="1"/><rect x="10.5" y="2.5" width="5" height="5" rx="1"/><rect x="2.5" y="10.5" width="5" height="5" rx="1"/><rect x="10.5" y="10.5" width="5" height="5" rx="1"/></svg><h3>极端边界与压力覆盖</h3></div><div class="gate-head-right"><span id="gateCoverageCount" class="gate-tag mono"></span><button type="button" id="gateArtifactsToggle" class="cmp-head-toggle" aria-expanded="false">交付产物 ▸</button></div></header><div id="gateArtifacts" class="gate-artifacts-drawer" hidden></div><div id="gateBoundaryMatrix"></div></section></div>`;
    renderGateVerdict();renderGatePlot(false);
    /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('[data-gate-axis]')).forEach(b=>b.onclick=()=>{if(b.dataset.gateAxis===state.gateAxis)return;state.gateAxis=b.dataset.gateAxis;/** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('[data-gate-axis]')).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderGatePlot(true);});
    const artBtn=$('gateArtifactsToggle'),artPanel=$('gateArtifacts');
    if(artBtn&&artPanel){artBtn.onclick=()=>{const open=artPanel.hidden;artPanel.hidden=!open;artBtn.setAttribute('aria-expanded',String(open));artBtn.textContent=`交付产物 ${open?'▾':'▸'}`;};}
  }
  function renderGatePlot(animate) {
    cancelAnimationFrame(gateMorphFrame);
    const svg=$('gatePareto'),axis=GATE_AXES[state.gateAxis],mode=state.gateAxis;
    // v50: measure the live stage so 1 SVG unit === 1 CSS pixel at every viewport.
    const parent=svg.parentElement,pc=getComputedStyle(parent);
    const avail=parent.clientWidth-parseFloat(pc.paddingLeft||'0')-parseFloat(pc.paddingRight||'0');
    const W=Math.max(580,Math.round(avail||760));
    const H=window.innerHeight>=960?300:268;
    svg.setAttribute('width',W);svg.setAttribute('height',H);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const runs=state.runs.filter(r=>!r.isRunning&&r.evidenceGrade!=='candidate');
    const left=58,right=W-22,top=34,bottom=H-44;
    const x=v=>left+(Math.max(160,Math.min(520,v))-160)/360*(right-left);
    const y=v=>bottom-((mode==='acc'?Math.log10(v):v)-axis.min)/(axis.max-axis.min)*(bottom-top);
    const wall=mode==='gen'?gateRegression():mode==='mem'?state.contract.vecLimitKB:1/128;
    const clampY=v=>Math.max(top,Math.min(bottom,y(v)));
    const points=runs.map(r=>{const val=axis.value(r),measured=Number.isFinite(val)&&Number.isFinite(r.p0Latency);return {r,val,measured,x:measured?x(r.p0Latency):right-10,y:Number.isFinite(val)?clampY(val):top+17};});
    const valid=points.filter(p=>p.measured&&!gateHardFail(p.r));
    const dominates=(a,b)=>a.r.p0Latency<=b.r.p0Latency&&a.val<=b.val&&(a.r.p0Latency<b.r.p0Latency||a.val<b.val);
    const frontier=valid.filter(p=>!valid.some(q=>dominates(q,p))).sort((a,b)=>a.x-b.x);
    const frontierIds=new Set(frontier.map(p=>p.r.id));
    const oldFrontier=svg.querySelector('#gateFrontier')?.getAttribute('d');
    const old={};svg.querySelectorAll('[data-gate-run]').forEach(g=>{const c=g.querySelector('.pareto-dot');old[g.dataset.gateRun]={x:+c.getAttribute('cx'),y:+c.getAttribute('cy')};});
    const txt=(xx,yy,s,cls='',anchor='start')=>`<text x="${xx}" y="${yy}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
    const line=(x1,y1,x2,y2,cls)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
    const wallY=clampY(wall),targetX=x(gateTarget());
    const feasW=Math.max(0,targetX-left),feasH=Math.max(0,bottom-wallY);
    svg.innerHTML=`<defs><pattern id="gateFeasibleGrad" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="8" height="8" fill="#34d399" fill-opacity="0.5"/><line x1="0" y1="0" x2="0" y2="8" stroke="#34d399" stroke-width="1.5" stroke-opacity="0.65"/></pattern></defs>`+
      `<rect class="pareto-plot-band" x="${left}" y="${top}" width="${right-left}" height="${bottom-top}" rx="10"/>`+
      `<rect class="pareto-feasible-zone" x="${left}" y="${wallY}" width="${feasW}" height="${feasH}" rx="10" fill="url(#gateFeasibleGrad)"/>`+
      axis.ticks.map(v=>txt(left-10,clampY(v)+4,mode==='acc'?v.toExponential(0):mode==='gen'?(v>0?'+':'')+v+'%':v,'pareto-axis','end')).join('')+
      [160,220,300,400,520].map(v=>txt(x(v),bottom+19,v,'pareto-axis','middle')).join('')+
      line(targetX,top,targetX,bottom,'pareto-target')+line(left,wallY,right,wallY,'pareto-wall')+
      txt(left,15,axis.title,'pareto-axis-title')+txt(right,bottom+37,'延迟 (μs)','pareto-axis-title','end')+
      `<g transform="translate(${Math.max(left + 150, targetX)}, ${top - 12})"><rect x="-34" y="-10" width="68" height="20" rx="5" class="pareto-callout-bg"/><text x="0" y="4" text-anchor="middle" class="pareto-callout-text">≤ ${gateTarget()} μs</text></g>`+
      txt(right-6,wallY-8,mode==='acc'?'Golden 红线 1/128 ≈ 7.8e−3':mode==='mem'?'Vec 上限 '+wall+'KB':'泛化红线 +'+wall.toFixed(1)+'%','fail','end')+
      `<path id="gateFrontier" class="pareto-frontier"/><path id="gateDropLines" class="pareto-droplines" hidden/>`+
      points.map(p=>{const hard=gateHardFail(p.r),col=hard?'fail':p.r.id==='#11'?'pass':p.r.id==='#10'?'fail':p.r.id==='#3'||p.r.id==='#9'?'warn':'muted';return `<g data-gate-run="${p.r.id}" class="pareto-point ${col}" role="button" tabindex="0" aria-label="选择 ${p.r.id} 为签核候选" aria-pressed="${p.r.id===state.gateCandidateId}"><circle class="pareto-hit" r="${p.r.id==='#11'||p.r.id==='#10'?14:hard?10:7}"/><circle class="pareto-reticle" r="14"/><circle class="pareto-dot" r="${p.r.id==='#11'?5.5:p.r.id==='#10'?5:3.5}" ${hard?'opacity="0"':''}/>${hard?'<path class="pareto-cross"/>':''}<g class="pareto-label"><text class="pareto-run-label"></text></g></g>`;}).join('');
    // Label rectangles are allocated once per axis, avoiding every marker and prior label.
    const labelRects=[],labelPositions={};
    const ordered=[...points].sort((a,b)=>['#11','#10','#3','#9','#5','#0'].indexOf(a.r.id)<0?1:['#11','#10','#3','#9','#5','#0'].indexOf(b.r.id)<0?-1:['#11','#10','#3','#9','#5','#0'].indexOf(a.r.id)-['#11','#10','#3','#9','#5','#0'].indexOf(b.r.id));
    const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
    ordered.forEach(p=>{
      const long=p.r.id==='#11'||p.r.id==='#10',label=p.r.id==='#11'?'#11 推荐':p.r.id==='#10'?'#10 越界':p.r.id==='#5'?'#5 越界':p.r.id;
      const w=long?72:p.r.id==='#5'?62:26,h=18;
      const offsets=[[14,14],[14,-23],[-w-14,14],[-w-14,-23],[14,35],[-w-14,35],[14,-45],[-w-14,-45],[35,58],[-w-20,58]];
      const candidates=offsets.map(([dx,dy])=>({x:Math.max(left+3,Math.min(right-w,p.x+dx)),y:Math.max(top+5,Math.min(bottom-h-3,p.y+dy)),w,h}));
      for(let yy=top+14;yy<bottom-h;yy+=22)for(let xx=left+10;xx<right-w;xx+=45)candidates.push({x:xx,y:yy,w,h});
      const rect=candidates.find(a=>!labelRects.some(b=>intersects(a,b))&&!points.some(q=>intersects(a,{x:q.x-10,y:q.y-10,w:20,h:20})))||candidates[0];
      labelRects.push(rect);labelPositions[p.r.id]={x:rect.x,y:rect.y+13};
      const g=[...svg.querySelectorAll('[data-gate-run]')].find(g=>g.dataset.gateRun===p.r.id),t=g.querySelector('text');t.textContent=label;t.setAttribute('x',rect.x);t.setAttribute('y',rect.y+13);
      const dominator=valid.find(q=>q.r.id==='#11'&&dominates(q,p))||valid.find(q=>dominates(q,p));
      const status=gateHardFail(p.r)?'硬约束失败':p.r.id==='#11'&&gateVerdict(p.r).pass?'约束帕累托膝点':frontierIds.has(p.r.id)?'无约束前沿'+(gateVerdict(p.r).pass?'':' · 契约越界'):dominator?'被 '+dominator.r.id+' 严格支配':'保守基线';
      const tip=`${p.r.id} · ${Number.isFinite(p.r.p0Latency)?p.r.p0Latency.toFixed(1)+'μs':'延迟未采集'} × ${Number.isFinite(p.val)?axis.format(p.val):'未采集'}\n${axis.title} · ${status}\nVec ${p.r.vecKB}KB · Golden ${p.r.maxRelErr}\n点击载入签核结论与 8 项压力覆盖`;
      g.dataset.tip=tip;
      const enter=()=>{svg.querySelectorAll('.is-dominator').forEach(el=>el.classList.remove('is-dominator'));if(dominator)svg.querySelector(`[data-gate-run="${dominator.r.id}"]`)?.classList.add('is-dominator');const c=g.querySelector('.pareto-dot'),xx=c.getAttribute('cx'),yy=c.getAttribute('cy'),drop=$('gateDropLines');drop.hidden=false;drop.removeAttribute('hidden');drop.setAttribute('d',`M${left},${yy}H${xx}V${bottom}`);};
      const leave=()=>{svg.querySelectorAll('.is-dominator').forEach(el=>el.classList.remove('is-dominator'));$('gateDropLines').setAttribute('hidden','');};
      g.onpointerenter=enter;g.onpointerleave=leave;g.onfocus=enter;g.onblur=leave;g.onclick=e=>selectGateRun(closestGatePoint(e)?.dataset.gateRun||p.r.id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectGateRun(p.r.id);}};
    });
    // Coincident error values can put runs just a few pixels apart. Resolve painted
    // marker hits by nearest data coordinate; text labels retain their own identity.
    function closestGatePoint(e) {
      const label=e.target.closest('.pareto-label');if(label)return label.closest('[data-gate-run]');
      const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      return [...svg.querySelectorAll('[data-gate-run]')].sort((a,b)=>{
        const distance=g=>{const c=g.querySelector('.pareto-dot');return Math.hypot(point.x-Number(c.getAttribute('cx')),point.y-Number(c.getAttribute('cy')));};
        return distance(a)-distance(b);
      })[0];
    }
    svg.onpointermove=e=>{
      if(!e.target.closest('[data-gate-run]'))return;
      const near=closestGatePoint(e);near.onpointerenter();
      const tip=$('demoHoverTip');tip.textContent=near.dataset.tip;tip.hidden=false;
      tip.style.left=Math.max(8,Math.min(e.clientX+14,innerWidth-330))+'px';
      tip.style.top=Math.max(8,Math.min(e.clientY+18,innerHeight-125))+'px';
    };
    const pathFor=(positions)=>frontier.map((p,i)=>`${i?'L':'M'}${positions[p.r.id].x},${positions[p.r.id].y}`).join(' ');
    // Resample the two polylines so a frontier with a different number of knees
    // morphs continuously too, rather than adding whole segments on the first frame.
    const samplePath=d=>{
      const numbers=(d||'').match(/[-+]?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number)||[];
      const vertices=[];for(let i=0;i<numbers.length;i+=2)vertices.push({x:numbers[i],y:numbers[i+1]});
      if(!vertices.length)return [];
      const lengths=[0];for(let i=1;i<vertices.length;i++)lengths.push(lengths[i-1]+Math.hypot(vertices[i].x-vertices[i-1].x,vertices[i].y-vertices[i-1].y));
      return Array.from({length:32},(_,i)=>{const distance=lengths[lengths.length-1]*i/31;let j=1;while(j<lengths.length-1&&lengths[j]<distance)j++;if(vertices.length===1)return vertices[0];const t=(distance-lengths[j-1])/(lengths[j]-lengths[j-1]||1),a=vertices[j-1],b=vertices[j];return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};});
    };
    const targetCoords=Object.fromEntries(points.map(p=>[p.r.id,p])),targetPath=pathFor(targetCoords),fromPath=samplePath(oldFrontier),toPath=samplePath(targetPath);
    const start=performance.now(),duration=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?220:0;
    const draw=now=>{if(!svg.isConnected)return;const t=duration?Math.min(1,(now-start)/duration):1,ease=1-Math.pow(1-t,3),coords={};
      points.forEach(p=>{const a=old[p.r.id]||p,xx=a.x+(p.x-a.x)*ease,yy=a.y+(p.y-a.y)*ease;coords[p.r.id]={x:xx,y:yy};const g=svg.querySelector(`[data-gate-run="${p.r.id}"]`);g.querySelectorAll('circle').forEach(c=>{c.setAttribute('cx',xx);c.setAttribute('cy',yy);});const cross=g.querySelector('.pareto-cross');if(cross)cross.setAttribute('d',`M${xx-5},${yy-5}l10,10m-10,0l10,-10`);const label=labelPositions[p.r.id],text=g.querySelector('text');text.setAttribute('x',label.x+(xx-p.x));text.setAttribute('y',label.y+(yy-p.y));});
      const frontierPath=duration&&t<1&&fromPath.length&&toPath.length?toPath.map((p,i)=>{const a=fromPath[i];return `${i?'L':'M'}${a.x+(p.x-a.x)*ease},${a.y+(p.y-a.y)*ease}`;}).join(' '):targetPath;
      $('gateFrontier').setAttribute('d',frontierPath);if(t<1)gateMorphFrame=requestAnimationFrame(draw);
    };draw(start);
    $('gateAxisNote').textContent=mode==='acc'?'真实 maxRelErr · FP16 Golden rtol=1/128 · × 不参与有效前沿；未计时解置于右侧轨道。':'左下更优 · 前沿仅纳入通过硬约束且有实测坐标的解；#5 未计时，置于右侧轨道。';
  }

  return { renderGatePlot, renderGateView };
}

return { createGateView };
})();
// src/core/state.js
const { createState, cloneContract } = (() => {
function cloneContract(c) {
    return { ...c, certainty: { ...(c.certainty || {}) } };
  }

function createState(D) {
  // ---------- Reactive Application State ----------
  return {
    theme: 'dark',
    skin: 'neon-glass',
    act: 0,
    activeView: 'canvas', // 'canvas' | 'diff' | 'gate' (contract lives in the borderless left rail)
    contractDrawerOpen: false,
    drawerFocusGroup: null,
    cdNlOpen: false,
    cdCubeOpen: false,
    budgetPopoverOpen: false,
    globalPaused: false,
    isPlaying: false,

    // Active contract & draft on unified 目标与约束 page
    contract: cloneContract({ ...D.INITIAL_CONTRACT_V1, ...D.CONTRACT_V2_PATCH }),
    contractDraft: cloneContract({ ...D.INITIAL_CONTRACT_V1, ...D.CONTRACT_V2_PATCH }),
    contractEpochX: 7.34,
    contractHistory: [],
    contractTransitions: [],
    activeContractTransition: null,
    nlPromptText: D.DEFAULT_NL_PROMPT,
    nlEditing: false,

    // Graph & Experiments
    lanes: [],
    runs: [],
    humanAnchors: [],
    reflexionRules: [],
    auditEvents: [],
    pendingRefutation: null,

    // Progressive Disclosure Floating Inspector & Canvas Controls
    inspectorOpen: false,
    selectedRunId: '#11',
    selectedLaneId: null,
    activeExceptionId: null,
    canvasScheme: 'landscape', // 'landscape' | 'bullseye' | 'swimlane'
    landscapeLens: 'perf',     // 'perf' | 'gen' | 'mem'
    landscapeAxisFilter: null, // null | 'incore' | 'memory' | 'dispatch' | 'human'
    bullseyeGateFilter: null,  // null | 0..5
    bullseyeLayout: 'spiral',  // 'spiral' (时钟螺旋) | 'sectors' (动态扇区)
    bullseyeFocusId: '#11',
    canvasFilter: 'all', // 'all' | 'valid' | 'alerts'
    canvasZoom: 'fit',   // 'fit' | 'wide'
    lensState: 'compact', // 'compact' | 'expanded' | 'collapsed'

    // Marquee & Multi-Select Compare State
    multiSelectMode: false,
    selectedCompareIds: [],

    // Diff & Gate View States
    gateCandidateId: '#11',
    diffRunIds: ['#0', '#3', '#10', '#11'],
    openHunks: { 'hunk-dispatch': true, 'hunk-incore-fastpath': true, 'hunk-memory-precision': false },

    // Floating Bottom Agent Composer State
    threadOpen: false,
    composerCompact: false,
    attachedChips: [],
    threadMessages: [],

    nextSeq: 12,

    // v59/v60 · 共享专家决策状态机：Act 2 停滞反证 / Act 3 门禁与路线分岔。
    // viewed 只表示“已查看原因”，choice 才表示“已拍板”；查看不会自动批准。
    story: {
      refute: { viewed: false, choice: null }, // null | 'keep-incore' | 'prune-dispatch'
      gate: { viewed: false, choice: null },   // null | 'ship-v1' | 'tighten-v3'
      fork: { viewed: false, choice: null },   // null | 'rollback-base' | 'fork-fastpath'
    },
    alertDockDismissed: false,
    alertEvidenceOpen: false,
    alertHoldMode: false,
    alertDockFeedback: '',
    alertDockDraft: '',
  };
}

return { createState, cloneContract };
})();
// src/core/session.js
const { persistView, loadSavedViewState } = (() => {
  const VIEW_STATE_KEY = 'pypto_deck_story_view_state';
function persistView(state) {
    try {
      sessionStorage.setItem(VIEW_STATE_KEY, JSON.stringify({
        act: state.act,
        activeView: state.activeView,
        theme: state.theme,
        skin: state.skin,
        canvasScheme: state.canvasScheme,
        diffRunIds: Array.isArray(state.diffRunIds) ? state.diffRunIds : undefined,
        diffBaseline: state.diffBaseline,
      }));
    } catch (_) {}
  }
function loadSavedViewState() {
    try {
      const raw = sessionStorage.getItem(VIEW_STATE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }


return { persistView, loadSavedViewState };
})();
/* ==========================================================================
   PyPTO Autonomous Operator Workbench (v2.2 Canvas-First)
   Dark Default · Plain-Spoken Copy · Unified Contract & Budget Page ·
   Visual-Only Stall Expression · Canvas Marquee & Multi-Select Compare
   v64 · Simplified #5 (OOM) Inspector into crisp 1:1 Ascend 910B2 Vector UB
   hardware diagram (Tile -> UB binding + overflow) + essential 3-line readout;
   all v63 collapsed 约束 rail & v62 evidence-card work preserved.
   ========================================================================== */

(function () {
  'use strict';

  const params = new URLSearchParams(location.search);
  const deckScene = params.get('deckScene');
  const deckSlide = params.get('deckSlide');
  const D = window.PTO_V2_DATA;
  const $ = (id) => document.getElementById(id);


  const INTRO_DEFAULT_PROMPT = '从头帮我写一个 decode_sparse_attn_csa 算子，跑在 Ascend 910B2 24 核上。主场景 [32, 4096] 端到端耗时压到 220 μs 以内，精度不能回退，最多自动探索 30 轮。';
  let introSentPrompt = '';
  let evolutionTimer = null;
  let evolutionGeneration = 0;
  let generatingRound = null;
  function cancelEvolution() {
    generatingRound = null;
    evolutionGeneration += 1;
    clearTimeout(evolutionTimer);
    evolutionTimer = null;
  }
  // Act 2 has two decision points: experiment #4 in R2, then #5 in R3.
  function atPrecisionStop() {
    return state.act === 1 && state.evolutionStep === 2;
  }
  function evolutionSettled() {
    return state.act === 1 ? state.evolutionStep >= 2 : state.act !== 2 || state.evolutionStep >= 4;
  }
  function recordStoryRound(round) {
    const url = new URL(location.href);
    if (!round && !url.searchParams.has('round') && !url.searchParams.has('act')) return;
    url.searchParams.set('act', String(state.act + 1));
    if (round) url.searchParams.set('round', String(round));
    else url.searchParams.delete('round');
    url.searchParams.delete('precisionDisposition');
    if (location.protocol !== 'file:') history.replaceState(history.state, '', url);
  }
  function startEvolution(initialRound = 0, continuing = false) {
    cancelEvolution();
    const generation = evolutionGeneration;
    const act = state.act;
    const isAct2 = act === 1;
    const rounds = isAct2 ? [0, 1, 2, 3] : [3, 4, 5, 6, 6];
    const last = isAct2 ? (initialRound === 3 ? 3 : 2) : rounds.length - 1;
    const source = state.runs.map(r => ({...r}));
    const sourceAudit = [...state.auditEvents];
    const sourceThread = [...state.threadMessages];
    function step(n) {
      if (generation !== evolutionGeneration || state.act !== act) return;
      if (n > initialRound && (state.activeView !== 'canvas' || state.inspectorOpen || document.querySelector('.modal-backdrop:not([hidden]),.floating-panel:not([hidden])'))) { cancelEvolution(); return; }
      state.evolutionStep = n;
      const settled = n === last;
      document.body.classList.toggle('evolution-alert-arriving', settled);
      state.runs = source.filter(r => r.round <= rounds[n]);
      state.alertEvidenceOpen = settled;
      if (!isAct2) state.story.refute.viewed = settled;
      const latest = [...state.runs].filter(r=>r.buildOk&&r.testsOk).sort((a,b)=>a.p0Latency-b.p0Latency)[0];
      state.selectedRunId = isAct2 && settled ? (atPrecisionStop() ? '#4' : '#5') : latest?.id || '#0';
      state.bullseyeFocusId = state.selectedRunId;
      state.gateCandidateId = latest?.id || '#0';
      state.auditEvents = sourceAudit.filter(e=>settled || !/停滞|连续 3 轮/.test(e.title));
      state.threadMessages = settled ? [...sourceThread] : [{role:'agent',ts:'14:02',text:rounds[n]===0 ? '#0 基线已完成，开始逐轮探索。' : `Round ${rounds[n]} 实验完成，继续探索下一轮。`}];
      const incore = state.lanes.find(l=>l.id==='lane-incore');
      if (incore) incore.status = settled && !isAct2 ? 'plateau' : 'active';
      if (isAct2 && settled) {
        recordStoryRound(n);
        if (atPrecisionStop()) {
          state.threadMessages = [{role:'agent', ts:'场景记录', text:'#3 stage2：398 μs。#4 从父 #2 的 452 μs 改善至 410 μs（−9.3%），Golden 未通过；先调查精度，再继续 R3。'}];
          if (state.isPlaying) stopPlayback();
        } else {
          state.threadMessages = [{role:'agent', ts:'14:08', text:'#5 三级预取在 P36 分配内存地址阶段超出 UB 预算 42 KB，编译已拦截。'}];
        }
      }
      // Only newly generated Act 2 rounds qualify, never a restored snapshot or the baseline.
      generatingRound = isAct2 && (n > initialRound || continuing) && state.activeView === 'canvas'
        ? { round: rounds[n], since: performance.now() } : null;
      landscapeMorphPending = n > 0 && (isAct2 || !settled);
      renderAll();
      if (n < last) evolutionTimer = setTimeout(()=>step(n+1), isAct2 ? 720 : n===last-1 ? 550 : 700);
      else evolutionTimer = null;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) step(last);
    else step(initialRound);
  }
  let introTransitionId = 0;
  async function launchCodexCanvas() {
    if (state.act !== 0 || document.body.classList.contains('codex-launching')) return;
    stopPlayback();
    const transitionId = ++introTransitionId;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.body.classList.add('codex-launching');
    if (!reduced) await new Promise(resolve => setTimeout(resolve, 180));
    if (transitionId !== introTransitionId || state.act !== 0) return;
    const note = [introSentPrompt, $('composerInput').value.trim()].filter(Boolean).join('\n');
    loadActSnapshot(1, { defaultView: 'canvas' });
    if (note) state.threadMessages.push({role:'user', ts:nowTs(), text:note});
    renderAll();
    if (!reduced) {
      document.body.classList.add('canvas-arriving');
      setTimeout(() => document.body.classList.remove('canvas-arriving'), 220);
    }
  }
  let introReplyTimers = [];
  const clearIntroTimers = () => { introReplyTimers.forEach(clearTimeout); introReplyTimers = []; };
  function sendIntroPrompt() {
    const text = $('composerInput').value.trim();
    if (!$('codexIntroConversation').hidden && !text) return;
    clearIntroTimers();
    introSentPrompt = text || INTRO_DEFAULT_PROMPT;
    const conv = $('codexIntroConversation');
    const thinking = $('codexThinking');
    const thinkingText = $('codexThinkingText');
    const reply = $('codexIntroReply');
    conv.querySelector('.codex-user-prompt').textContent = introSentPrompt;
    $('codexIntroHero').hidden = true;
    conv.hidden = false;
    $('composerInput').value = '';
    updateComposerSendVisual();

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !thinking || !reply) {
      if (thinking) thinking.hidden = true;
      if (reply) { reply.hidden = false; reply.classList.remove('is-entering'); }
      return;
    }

    conv.classList.remove('is-streaming');
    void conv.offsetWidth;
    conv.classList.add('is-streaming');
    reply.hidden = true;
    reply.classList.remove('is-entering');
    thinking.hidden = false;
    thinking.classList.remove('is-done');
    thinkingText.textContent = '正在解析目标算子与硬件规格…';

    introReplyTimers.push(setTimeout(() => {
      thinkingText.textContent = '正在结构化 Ascend 910B2 约束与探索预算…';
    }, 460));

    introReplyTimers.push(setTimeout(() => {
      thinking.classList.add('is-done');
      thinkingText.textContent = '已结构化约束 · 0.9s';
      reply.hidden = false;
      void reply.offsetWidth;
      reply.classList.add('is-entering');
    }, 920));
  }
  function onIntroEvents() {
    $('codexLaunchCanvasBtn').addEventListener('click', () => { clearIntroTimers(); launchCodexCanvas(); });
    $('codexNewChatBtn').addEventListener('click', () => { clearIntroTimers(); goToStoryAct(0); });
  }

  const state = createState(D);

  const IV_TO_STORY = { 'ha-refute': 'refute', 'ha-gate': 'gate', 'ha-fork': 'fork' };
  const STORY_TITLES = { refute: '反证转编排', gate: '收紧门禁', fork: '路线分岔' };
  const CHOICE_LABELS = {
    'keep-incore': '继续单核微调',
    'prune-dispatch': '转向 24 核错峰编排',
    'ship-v1': '按 v1 放行 #10',
    'tighten-v3': '收紧至 v3 门禁 (≤+2%)',
    'rollback-base': '回退 #3/#9 重搜',
    'fork-fastpath': '保留 24 核收益，派生小 Shape 快路径',
  };

  function freshStoryState(actNum) {
    if (actNum >= 4) {
      return {
        refute: { viewed: true, choice: 'prune-dispatch' },
        gate: { viewed: true, choice: 'tighten-v3' },
        fork: { viewed: true, choice: 'fork-fastpath' },
      };
    }
    if (actNum === 3) {
      return {
        refute: { viewed: true, choice: 'prune-dispatch' },
        gate: { viewed: true, choice: null },
        fork: { viewed: true, choice: null },
      };
    }
    if (actNum === 2) {
      return {
        refute: { viewed: true, choice: null },
        gate: { viewed: false, choice: null },
        fork: { viewed: false, choice: null },
      };
    }
    return {
      refute: { viewed: false, choice: null },
      gate: { viewed: false, choice: null },
      fork: { viewed: false, choice: null },
    };
  }

  function getPendingDecisionCount() {
    if (state.act === 0 || !evolutionSettled()) return 0;
    if (state.act === 1) return state.passDecision ? 0 : 1;
    if (state.act === 2) return state.story.refute.choice ? 0 : 1;
    if (state.act === 3) {
      if (!state.story.gate.choice) return 1;
      return state.story.gate.choice === 'tighten-v3' && !state.story.fork.choice ? 1 : 0;
    }
    return 0;
  }

  const orbStarts = new Map();
  let landscapeMorphPending = false;
  let lastLandscapeSnapshot = null;
  let landscapeEngine = null;

  // ---------- v59 Shared Story State Helpers ----------
  function applyV1Contract() {
    state.contract = cloneContract(D.INITIAL_CONTRACT_V1);
    state.contractDraft = cloneContract(D.INITIAL_CONTRACT_V1);
    state.contractEpochX = null;
    state.contractHistory = [
      { version: 'v1', ts: '14:02:08', summary: '立项约束：Ascend 910B2 (24 CG)，主目标 ≥2.0×，小 Shape [1,128] 取默认 ≤10%。' },
    ];
    state.contractTransitions = [];
    state.activeContractTransition = null;
  }

  function applyV3Contract() {
    const merged = { ...D.INITIAL_CONTRACT_V1, ...D.CONTRACT_V2_PATCH };
    state.contract = cloneContract(merged);
    state.contractDraft = cloneContract(merged);
    state.contractEpochX = 7.34;
    state.contractHistory = [
      { version: 'v1', ts: '14:02:08', summary: '立项约束：Ascend 910B2 (24 CG)，主目标 ≥2.0×，小 Shape [1,128] 取默认 ≤10%。' },
      { version: 'v3', ts: '14:19:42', summary: '收紧约束：[1,128] 退化 ≤2.0%、精度裕度 ≥20%、Workspace ≤64KB；#10 / #7 标记为 v3 失效。' },
    ];
    state.contractTransitions = [
      {
        id: 'tr-v1-v3',
        fromVersion: 'v1',
        toVersion: 'v3',
        contextLabel: '#10 后生效',
        isCanonicalV1V3: true,
        before: cloneContract(D.INITIAL_CONTRACT_V1),
        after: cloneContract(merged),
      },
    ];
    state.activeContractTransition = null;
  }

  function syncStoryAnchors() {
    const hasFork = state.act >= 4 || (state.act === 3 && state.story.gate.choice === 'tighten-v3');
    const at = state.humanAnchors.findIndex((a) => a.id === 'ha-fork');
    if (hasFork && at === -1) {
      state.humanAnchors.push({
        id: 'ha-fork', x: 7.68, laneId: 'lane-fork', nearRunId: '#11', shortLabel: '路线分岔',
        detail: '保留 #10 错峰分核，为 t_dim<=4 派生直通快路径并压缩 Workspace 至 32KB。', ts: '14:20:05',
      });
    } else if (!hasFork && at !== -1) {
      state.humanAnchors.splice(at, 1);
    }
  }

  function syncStoryLanes() {
    const dispatchActive = state.act >= 3 || (state.act === 2 && state.story.refute.choice === 'prune-dispatch');
    const di = state.lanes.findIndex((l) => l.id === 'lane-dispatch');
    if (!dispatchActive && di !== -1) state.lanes.splice(di, 1);
    if (dispatchActive && di === -1) {
      const base = D.BASE_LANES.find((l) => l.id === 'lane-dispatch');
      if (base) state.lanes.push({ ...base, status: 'running' });
    }
    if (state.act === 2) {
      const incore = state.lanes.find((l) => l.id === 'lane-incore');
      if (incore) incore.status = state.story.refute.choice === 'prune-dispatch' ? 'pruned' : 'plateau';
    }
    const forkActive = state.act >= 4 || (state.act === 3 && state.story.fork.choice === 'fork-fastpath');
    const fi = state.lanes.findIndex((l) => l.id === 'lane-fork');
    if (!forkActive && fi !== -1) state.lanes.splice(fi, 1);
    if (forkActive && fi === -1) {
      const base = D.BASE_LANES.find((l) => l.id === 'lane-fork');
      if (base) state.lanes.push({ ...base, status: state.act >= 4 ? 'converged' : 'running' });
    }
  }

  function applyGateDecision(choice) {
    if (choice === 'tighten-v3') applyV3Contract();
    else applyV1Contract();
    state.gateCandidateId = '#10';
    syncStoryAnchors();
    syncStoryLanes();
  }

  function markStoryViewed(key) {
    const s = state.story[key];
    if (s) s.viewed = true;
  }

  function choiceLabel(key, choice) {
    return CHOICE_LABELS[choice] || choice;
  }

  function setStoryChoice(key, choice) {
    const s = state.story[key];
    if (!s) return;
    if (state.act >= 4) {
      showToast('当前决策已生效');
      return;
    }
    s.viewed = true;
    s.choice = choice;
    if (key === 'gate') {
      applyGateDecision(choice);
      // 按 v1 放行会撤销 v3 门禁，下游 Fork 决策必须一并清空，不能残留“已 Fork”。
      if (choice !== 'tighten-v3') {
        state.story.fork.choice = null;
        state.story.fork.viewed = false;
      }
    }
    syncStoryAnchors();
    syncStoryLanes();
    state.auditEvents.push({
      ts: nowTs(), kind: 'human',
      title: `专家拍板 · ${STORY_TITLES[key]}`,
      detail: choiceLabel(key, choice),
    });
    renderAll();
    if ($('auditPanel') && !$('auditPanel').hidden) renderDecisionCards();
    const bd = $('interventionBackdrop');
    if (bd && !bd.hidden && state.activeInterventionId) renderInterventionCard(state.activeInterventionId);
    showToast(`已选：${choiceLabel(key, choice)}`);
  }

  function resetStoryChoice(key) {
    const s = state.story[key];
    if (!s || state.act >= 4) return;
    s.choice = null;
    if (key === 'gate') {
      applyV1Contract();
      state.story.fork.choice = null;
      state.story.fork.viewed = false;
    }
    syncStoryAnchors();
    syncStoryLanes();
    renderAll();
    if ($('auditPanel') && !$('auditPanel').hidden) renderDecisionCards();
    const bd = $('interventionBackdrop');
    if (bd && !bd.hidden && state.activeInterventionId) renderInterventionCard(state.activeInterventionId);
  }

  function goToStoryAct(actNum) {
    stopPlayback();
    loadActSnapshot(actNum, { keepView: true, keepPrecision: actNum >= 2 });
    renderAll();
    if (actNum !== 0) showToast(actNum === 3 ? '#10 边界退化待确认' : actNum === 4 ? '#11 达成 214.0 μs · 6/6 门禁通过' : '已切换探索阶段');
  }

  // ---------- Scenario Snapshots (state.act 0..4 · Act 1–5) ----------
  function loadActSnapshot(actNum, options = {}) {
    cancelEvolution();
    document.body.classList.remove('evolution-alert-arriving');
    state.evolutionStep = [1, 2].includes(actNum) ? 0 : 6;
    state.passDecision = actNum >= 2 ? 'ub-ban' : null;
    if(actNum===0)orbStarts.clear();
    lastLandscapeSnapshot = null;
    introTransitionId += 1;
    $('composerPopover').getAnimations().forEach(animation => animation.cancel());
    document.body.classList.remove('codex-launching', 'canvas-arriving', 'cd-focus-on');
    document.querySelectorAll('.modal-backdrop,.floating-panel').forEach(el => el.hidden = true);
    closeBudgetPopover(); closeSchemePickerMenu(); closeStageMetricMenu();
    state.contractDrawerOpen = false;
    state.threadOpen = false;
    state.attachedChips = [];
    $('toastContainer').replaceChildren();
    clearIntroTimers();
    if (actNum === 0) {
      introSentPrompt = '';
      $('composerInput').value = INTRO_DEFAULT_PROMPT;
      $('composerInput').placeholder = '输入任何开发需求或约束...';
      $('codexIntroHero').hidden = false;
      $('codexIntroConversation').hidden = true;
      if ($('codexThinking')) $('codexThinking').hidden = true;
      if ($('codexIntroReply')) { $('codexIntroReply').hidden = false; $('codexIntroReply').classList.remove('is-entering'); }
    } else {
      $('composerInput').value = '';
      $('composerInput').placeholder = '和 PyPTO Agent 一起工作';
    }
    state.act = actNum;
    if (actNum === 0 || options.keepView) state.activeView = 'canvas';
    state.story = freshStoryState(actNum);
    state.alertDockDismissed = false;
    state.alertEvidenceOpen = (actNum === 3);
    state.alertHoldMode = false;
    state.alertDockFeedback = '';
    state.alertDockDraft = '';
    // 切换 Act / 重演时关闭旧决策与约束弹层、抽屉、证据卡与悬浮 tooltip，避免跨阶段串台。
    if ($('interventionBackdrop')) $('interventionBackdrop').hidden = true;
    if ($('contractChangeBackdrop')) $('contractChangeBackdrop').hidden = true;
    if ($('stageEvidenceCard')) $('stageEvidenceCard').hidden = true;
    if ($('stageAlertStrip')) $('stageAlertStrip').hidden = true;
    if ($('alertDockSheet')) $('alertDockSheet').hidden = true;
    if ($('alertReopenPill')) $('alertReopenPill').hidden = true;
    if ($('auditPanel')) $('auditPanel').hidden = true;
    if ($('auditToggle')) $('auditToggle').setAttribute('aria-expanded', 'false');
    if ($('demoHoverTip')) $('demoHoverTip').hidden = true;
    state.activeInterventionId = null;
    state.activeContractTransition = null;
    state.activeExceptionId = null;
    state.landscapeAxisFilter = null;
    state.bullseyeGateFilter = null;
    state.pendingRefutation = null;
    state.selectedLaneId = null;
    state.selectedCompareIds = [];
    if (!options.keepInspector) state.inspectorOpen = false;

    // v59: Act 3（data-act=2）默认保持 v1，v3 只在专家收紧门禁后生效；Act 4 为历史终态。
    if (actNum >= 4) applyV3Contract();
    else applyV1Contract();

    const precisionEvents = options.keepPrecision ? state.auditEvents.filter(e => e.title.startsWith('#4 ')) : [];
    applyScenario(state, actNum, D, syncStoryLanes, syncStoryAnchors);
    state.auditEvents.splice(2, 0, ...precisionEvents);
    if (actNum !== 1) recordStoryRound(null);
    if (actNum === 0) {
      state.runs = []; state.lanes = []; state.humanAnchors = [];
      state.auditEvents = []; state.reflexionRules = []; state.threadMessages = [];
      state.selectedRunId = '#0'; state.bullseyeFocusId = '#0'; state.gateCandidateId = '#0';
    }

    if (!options.keepView) {
      state.activeView = options.defaultView || 'canvas';
    }
    if (actNum === 1) {
      state.runs = state.runs.filter(r => r.round <= 3);
      state.humanAnchors = [];
      state.reflexionRules = state.reflexionRules.filter(r => r.id !== 'rx-1' && (options.round === 3 || r.id !== 'rx-2'));
      state.auditEvents = state.auditEvents.filter(e => !/#11|停滞|连续 3 轮/.test(e.title));
    }
    if ([1, 2].includes(actNum)) startEvolution(actNum === 1 ? options.round : options.showPlateau ? 4 : 0);
  }

  // ---------- Computed Helpers ----------
  function getIncumbentBestRun() {
    const completed = state.runs.filter((r) => !r.isRunning && r.buildOk && r.testsOk);
    let best = completed.find((r) => r.id === '#0') || completed[0];
    completed.forEach((r) => {
      const ev = D.evaluateRun(r, state.contract);
      if (ev.overall === 'pass' || ev.overall === 'progress') {
        if (r.p0Latency < best.p0Latency) best = r;
      }
    });
    return best;
  }

  function getActivePathCount() {
    if (state.globalPaused) return 0;
    return state.lanes.filter((l) => ['active', 'running', 'plateau'].includes(l.status)).length;
  }

  function getRunsUsedCount() { return state.runs.length; }


  function getSpotlightRun() {
    return state.runs.find((r) => r.id === state.gateCandidateId && !r.isRunning) || getIncumbentBestRun();
  }

  function getTopGateDims() {
    const ref = getSpotlightRun();
    if (!ref || ref.id === '#0') {
      return { hardware: 'pass', correctness: 'pass', precision: 'pass', generalization: 'pending', performance: 'pending', engineering: 'pass' };
    }
    return D.evaluateRun(ref, state.contract).dims;
  }

  // Draft targets drive the canvas live whenever edited in the left 约束 zone or X-axis budget popover.
  function activeTargetUs() {
    return (state.contractDrawerOpen || state.budgetPopoverOpen ? state.contractDraft : state.contract).p0TargetLatencyUs;
  }
  function activeRegressionPct() {
    return (state.contractDrawerOpen || state.budgetPopoverOpen ? state.contractDraft : state.contract).p1MaxRegressionPct;
  }
  function isContractDirty() {
    return JSON.stringify(state.contractDraft) !== JSON.stringify(state.contract);
  }
  function drawerOuterWidth() {
    const raw = Math.max(304, Math.min(344, innerWidth * 0.215));
    return Math.round(raw / 2) * 2;
  }
  function navigateToContract(focusGroup) {
    // Structurally dismiss node popover so zero overlap is possible.
    state.inspectorOpen = false;
    if (focusGroup === 'budget') {
      state.activeView = 'canvas';
      renderAll();
      openBudgetPopover();
      return;
    }
    const wasOpen = state.contractDrawerOpen;
    state.activeView = 'canvas';
    state.contractDrawerOpen = true;
    if (!wasOpen) state.contractDraft = cloneContract(state.contract);
    renderAll();
  }

  function showToast(msg) {
    const box = $('toastContainer');
    box.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    clearTimeout(box._timer);
    box._timer = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 180ms ease';
      setTimeout(() => { if (el.parentNode) el.remove(); }, 200);
    }, 5200);
  }

  // The four flat top-left scheme tabs map onto the existing render schemes. Both polar tabs
  // stay on the 'bullseye' scheme so every scheme === 'bullseye' path (gate filters,
  // blank-click dismiss, Fork #12, Act replay, stopBullseyeEngine) is untouched; only
  // bullseyeLayout changes, which keeps the existing 420ms rAF polar morph intact.
  const SCHEME_TAB_TARGETS = {
    landscape: { scheme: 'landscape' },
    'bullseye-spiral': { scheme: 'bullseye', bullseyeLayout: 'spiral' },
    'bullseye-sectors': { scheme: 'bullseye', bullseyeLayout: 'sectors' },
    swimlane: { scheme: 'swimlane' },
  };
  const SCHEME_TAB_LABELS = {
    landscape: '演进地形',
    'bullseye-spiral': '时钟螺旋',
    'bullseye-sectors': '动态扇区',
    swimlane: '分支泳道',
  };
  function activeSchemeTab() {
    if (state.canvasScheme === 'bullseye') return state.bullseyeLayout === 'sectors' ? 'bullseye-sectors' : 'bullseye-spiral';
    return state.canvasScheme;
  }
  function closeSchemePickerMenu() {
    const menu = $('schemePickerMenu'), trigger = $('schemePickerTrigger');
    if (!menu || !trigger) return;
    menu.setAttribute('aria-hidden', 'true');
    trigger.setAttribute('aria-expanded', 'false');
  }

  const saveViewState = () => { if (!document.body.dataset.panel && !deckScene) persistView(state); };
  // ---------- Render: Single Top Rail & Shell ----------
  function renderShell() {
    interventionPreview.dismiss();
    if(state.activeView==='contract'){state.activeView='canvas';state.contractDrawerOpen=true;}
    saveViewState();
    document.documentElement.dataset.theme = state.theme;
    document.body.classList.toggle('codex-intro', state.act === 0);
    document.body.classList.toggle('pass-intercept-act', state.act === 1);
    $('codexIntroStage').hidden = state.act !== 0;
    const canvas = state.activeView === 'canvas';
    $('canvasWorkbench').hidden = !canvas;
    document.body.classList.toggle('cd-drawer-open',canvas&&state.contractDrawerOpen);
    document.body.classList.toggle('cd-collapsed',!(canvas&&state.contractDrawerOpen));
    const expandVer=$('cdExpandVer');if(expandVer)expandVer.textContent=state.contract.version;
    const drawerWidth = drawerOuterWidth();
    document.body.style.setProperty('--cd-drawer-w',canvas&&state.contractDrawerOpen?drawerWidth+'px':'0px');
    $('contractDrawer').setAttribute('aria-hidden',String(!(canvas&&state.contractDrawerOpen)));
    $('contractDrawer').classList.toggle('is-open',canvas&&state.contractDrawerOpen);
    $('contractDrawer').inert = !(canvas && state.contractDrawerOpen);
    if ($('contractExpandBtn')) {
      $('contractExpandBtn').hidden = !(canvas && !state.contractDrawerOpen);
      $('contractExpandBtn').setAttribute('aria-expanded', String(canvas && state.contractDrawerOpen));
    }
    $('canvasMain').hidden = !canvas;
    $('bullseyeGateBar').hidden = !canvas || state.canvasScheme !== 'bullseye';
    $('structuredMain').hidden = canvas;
    $('edFocalRow').hidden = !canvas;
    $('subviewContractBadge').hidden = canvas;
    ['contract','diff','gate'].forEach(v => { $('view-'+v).hidden = state.activeView !== v; });
    document.querySelectorAll('[data-view]').forEach(b => {
      b.classList.toggle('is-active',b.dataset.view === state.activeView);
      b.setAttribute('aria-current',b.dataset.view === state.activeView ? 'page' : 'false');
    });
    const activeScheme = activeSchemeTab();
    if ($('schemePicker')) {
      $('schemePicker').hidden = !canvas;
      $('schemePickerValue').textContent = SCHEME_TAB_LABELS[activeScheme] || '演进地形';
      $('schemePickerMenu').querySelectorAll('[data-canvas-scheme]').forEach(b => {
        const isActive = b.dataset.canvasScheme === activeScheme;
        b.setAttribute('aria-selected', String(isActive));
      });
      if (!canvas) closeSchemePickerMenu();
    }
    $('canvasLegend').hidden = !canvas;
    if (!canvas) {
      if ($('stageEvidenceCard')) $('stageEvidenceCard').hidden = true;
      if ($('stageAlertStrip')) $('stageAlertStrip').hidden = true;
      if ($('alertDockSheet')) $('alertDockSheet').hidden = true;
      if ($('alertReopenPill')) $('alertReopenPill').hidden = true;
    }
    if ($('actSwitcher')) $('actSwitcher').hidden = false;
    if ($('stageBudgetWrap')) $('stageBudgetWrap').hidden = !canvas;
    if (!canvas) closeBudgetPopover();
    const best = getIncumbentBestRun();
    // v59: Act 3 的读数聚焦当前 #10（主场景 206.1 μs），不回退到停滞阶段的最优值。
    const act4Run = state.act === 3 ? state.runs.find((r) => r.id === '#10') : null;
    const focalRun = act4Run || best;
    $('edScopeLine').textContent = `PYPTO · [32, 4096] · 910B2 · FP16/BF16`;
    $('edFocalValue').textContent = focalRun ? focalRun.p0Latency.toFixed(1) : '待采样';
    $('edFocalUnit').hidden = !focalRun;
    if (act4Run) {
      const tightened = state.story.gate.choice === 'tighten-v3' || state.contract.version !== 'v1';
      $('edFocalSpeedup').textContent = tightened ? '主场景达标 · 边界失效' : '主场景达标 · 边界告警';
      $('edFocalClock').textContent = `当前 #10 · ${state.contract.version}`;
    } else {
      $('edFocalSpeedup').textContent = best ? `↗ ${(482/best.p0Latency).toFixed(2)}×` : '待采样';
      $('edFocalClock').textContent = `基线 482.0 μs`;
    }
    $('subviewContractBadge').textContent = state.contract.version;
    $('badgeGateDot').className = 'tab-status-dot';
    const ACT_TIPS = [
      'Act 1 · Codex 从头编写算子',
      'Act 2 · 精度定位与 Pass 编译观测',
      'Act 3 · 继续演进与停滞决策',
      'Act 4 · 边界告警与 Fork 决策',
      'Act 5 · 收敛验收',
    ];
    $('seqTrack').innerHTML = ACT_TIPS.map((tip, i) => {
      const ds = i === 1 ? (state.passDecision ? 'decided' : 'pending')
        : i === 2 ? (state.story.refute.choice ? 'decided' : 'pending')
        : i === 3 ? (state.story.fork.choice ? 'decided' : 'pending')
        : i === 4 ? 'decided' : '';
      return `<button class="seq-step-btn ${state.act===i?'is-active':''}" type="button" data-act="${i}" data-decision="${ds}" aria-current="${state.act===i?'step':'false'}" data-tip="${tip}">${i+1}</button>`;
    }).join('');
    $('playbackBtn').setAttribute('aria-label', state.isPlaying?'暂停故事回放':'播放故事回放');
    $('playbackBtn').setAttribute('data-tip', state.isPlaying?'暂停故事回放':'播放 Act 1–5 故事快照');
    $('playbackBtn').innerHTML = state.isPlaying ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9M11 3.5v9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5 12.5 8 5 12.5Z" fill="currentColor"/></svg>';
    $('auditBadge').textContent = String(getPendingDecisionCount());
    renderStageBudget();
    renderCompareFloatBar(); renderComposerDock();
  }


  function buildHighlightedNlHtml(text) {
    let html = escapeHtml(text);
    D.NL_PHRASES.forEach((ph) => {
      const esc = escapeHtml(ph.text);
      if (html.includes(esc)) {
        html = html.replace(esc, `<span class="nl-phrase" data-nl-key="${ph.key}">${esc}</span>`);
      }
    });
    return html;
  }

  // Feasible-space console: draft controls remain isolated until versioned apply.
  function contractHatch(id) {
    const light=state.theme==='light';
    return `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="${light?'rgba(16,185,129,0.055)':'rgba(16,185,129,0.045)'}"/><line x1="0" y1="0" x2="0" y2="7" stroke="${light?'rgba(5,150,105,0.20)':'rgba(52,211,153,0.22)'}" stroke-width="1.15"/></pattern></defs>`;
  }
  function contractImpact() {
    const d=state.contractDraft,c=state.contract;
    const changes=state.runs.filter(r=>!r.isRunning).map(r=>{
      const a=D.evaluateRun(r,c),b=D.evaluateRun(r,d);
      const eligible=ev=>Object.entries(ev.dims).every(([key,v])=>v==='pass'||(key!=='performance'&&v==='warn'));
      const before=eligible(a),after=eligible(b);
      return before===after?null:`${r.id} ${after?'重新合规'+(Object.values(b.dims).includes('warn')?'（精度等预警待核查）':''):'跌出达标区'}`;
    }).filter(Boolean);
    const dirty=JSON.stringify(d)!==JSON.stringify(c);
    const parts=[];
    if(d.p0TargetLatencyUs!==c.p0TargetLatencyUs)parts.push(`目标 ${d.p0TargetLatencyUs}μs`);
    if(d.p1MaxRegressionPct!==c.p1MaxRegressionPct)parts.push(`泛化 +${d.p1MaxRegressionPct.toFixed(1)}%`);
    if(d.maxRuns!==c.maxRuns)parts.push(`预算 ${d.maxRuns} 轮`);
    if(d.maxWorkers!==c.maxWorkers)parts.push(`并发 ${d.maxWorkers} 路`);
    const summary=dirty?`草稿推演：${parts.join(' · ')} → ${changes.length?changes.join('、')+'（'+changes.length+' 轮受影响）':'历史合规状态不变'}`:'拖动边界，推演历史实验的可行空间';
    if($('contractImpact')){
      $('contractImpact').textContent=summary;
      $('applyContractPageBtn').disabled=!dirty;
      $('resetContractDraft').disabled=!dirty;
      $('contractImpact').classList.toggle('has-draft',dirty);
    }
    if($('cdDraftBar')){
      $('cdDraftBar').hidden=!dirty;
      const shortImpact=changes.length?changes.slice(0,2).map(s=>s.replace(/（.*?）/g,'').replace('跌出达标区','跌出')).join('、'):'合规不变';
      $('cdImpact').textContent=dirty?`${parts.join(' · ')} → ${shortImpact}`:'';
      $('cdImpact').classList.toggle('has-draft',dirty);
      $('cdApply').disabled=!dirty;
      $('cdReset').disabled=!dirty;
      $('cdApply').textContent=`应用`;
      $('cdApply').setAttribute('data-tip',`将草稿生效为契约 v${c.epochNum+1}`);
    }
    if($('budgetPopoverDraftRow')){
      $('budgetPopoverDraftRow').hidden=!dirty;
    }
    renderStageBudget();
  }
  function contractNlMarkup() {
    const fragments=state.nlCustomPrompt
      ? state.nlPromptText.split(/(910B2|Vec[^，。；;]*|\[\s*\d+\s*,\s*\d+\s*\]|\d+\s*(?:μs|us)|(?:≤|不超过)\s*\d+(?:\.\d+)?%|(?:最多跑|预算)?\s*\d+\s*轮)/i).filter(Boolean).map(t=>[/μs|us/i.test(t)?'performance':/%/.test(t)?'generalization':/轮/.test(t)?'budget':/910B2|Vec|\[/.test(t)?'hardware':null,t])
      : [['hardware','910B2 稀疏注意力 [32,4096]'],['performance','提速到 220μs 以内'],['hardware','Vec 不爆 192KB'],['generalization','小 Shape 与尾块退化 ≤2%'],['budget','最多跑 30 轮']];
    return fragments.map(([key,t])=>key?`<button class="nl-phrase" data-link="${key}">${escapeHtml(t)}</button>`:`<span>${escapeHtml(t)}</span>`).join(state.nlCustomPrompt?'':'<span class="fc-muted"> · </span>');
  }
  function renderContractView() {
    const d=state.contractDraft,c=state.contract;
    const confirm=(key,label)=>d.certainty[key]==='explicit'?`<span class="fc-confirmed">已确认 · ${label}</span>`:`<span class="fc-amber">⚠ 推断默认：${label}<button data-confirm-rule="${key}">确认</button></span>`;
    const step=(key,value,min,max,unit)=>`<div class="fc-step"><button data-step="${key}" data-delta="-1" aria-label="减少${unit}">−</button><strong data-readout="${key}">${value}${unit}</strong><button data-step="${key}" data-delta="1" aria-label="增加${unit}">+</button></div>`;
    const head=(label,meta,controls='')=>`<header class="fc-head"><strong>${label}</strong><span>${meta}</span>${controls}</header>`;
    const svg=(id,h,body)=>`<svg id="${id}" viewBox="0 0 620 ${h}" role="img" aria-label="${id==='fcLatency'?'性能阈值与实验耗时':id==='fcRegression'?'多 Shape 泛化退化对比':'对数精度误差轴'}">${body}</svg>`;
    const text=(x,y,str,cls='',anchor='start')=>`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${str}</text>`;
    const line=(x,y,xx,yy,cls='')=>`<line x1="${x}" y1="${y}" x2="${xx}" y2="${yy}" class="${cls}"/>`;
    const px=v=>34+(500-v)/500*552,gx=v=>218+(v+2)/10*330;
    $('view-contract').innerHTML=`<p class="evidence-note">记录来源 data.js · 原始设备采集、硬件与源码声明待核验</p><div class="fc-console">
      <div class="fc-nl"><span class="fc-muted">需求 → 约束</span><div class="fc-phrases">${contractNlMarkup()}</div><button id="editNlBtn">${state.nlEditing?'收起编辑':'编辑需求'}</button></div>
      ${state.nlEditing?`<div class="fc-editor"><textarea id="nlEditTextarea" aria-label="编辑需求">${escapeHtml(state.nlPromptText)}</textarea><button id="reparseNlBtn">重新解析</button></div>`:''}
      <div class="fc-impact-row"><strong id="fcContractVersion">契约 ${c.version}</strong><button id="openAuditFromContractBtn">版本流水 ↗</button><span id="contractImpact" role="status" aria-live="polite"></span><button id="resetContractDraft">重置草稿</button><button class="fc-apply" id="applyContractPageBtn">应用变更 (${c.version}→v${c.epochNum+1})</button></div>
      <div class="fc-stage">
        <section class="fc-widget fc-performance" data-constraint-group="performance">${head('5. 性能','更快 →',step('p0TargetLatencyUs',d.p0TargetLatencyUs,160,320,'μs'))}
        <div class="fc-plot">${svg('fcLatency',152,contractHatch('fcPerfHatch')+`<rect class="fc-safe" x="${px(d.p0TargetLatencyUs)}" y="28" width="${586-px(d.p0TargetLatencyUs)}" height="86" fill="url(#fcPerfHatch)"/>`+[500,400,300,200,100,0].map(v=>line(px(v),26,px(v),115,'fc-grid')+text(px(v),135,v+'','fc-axis','middle')).join('')+line(34,81,586,81)+[[0,482,52,'#0 · 482μs',''],[3,398,103,'★ #3 · 398μs',''],[10,206,43,'#10 · 206μs · v3 失效','fc-bad'],[11,214,104,'✓ #11 · 214μs','fc-good']].map(([id,v,y,label,cl])=>line(px(v),81,px(v),y)+`<circle data-perf-run="#${id}" cx="${px(v)}" cy="81" r="5" class="${cl}"/>`+text(px(v)+(id>9?10:0),y+(id===11?12:-8),label,cl,id>9?'start':'middle')).join('')+`<g class="fc-boundary" data-boundary="p0TargetLatencyUs" role="slider" tabindex="0" aria-label="性能目标 μs" aria-valuemin="160" aria-valuemax="320" aria-valuenow="${d.p0TargetLatencyUs}">${line(px(d.p0TargetLatencyUs),18,px(d.p0TargetLatencyUs),119,'fc-limit')}<path d="M${px(d.p0TargetLatencyUs)-6},18h12l-6,9Z"/>${text(px(d.p0TargetLatencyUs),12,d.p0TargetLatencyUs+'μs','fc-good','middle')}<rect x="${px(d.p0TargetLatencyUs)-12}" y="0" width="24" height="124" fill="transparent"/></g>`)}</div></section>
        <section class="fc-widget fc-generalization" data-constraint-group="generalization">${head('4. 泛化','#11 ● / #10 ◆',step('p1MaxRegressionPct',d.p1MaxRegressionPct.toFixed(1),.5,8,'%'))}
        <div class="fc-plot">${svg('fcRegression',152,contractHatch('fcGenHatch')+`<rect class="fc-safe" x="218" y="22" width="${gx(d.p1MaxRegressionPct)-218}" height="110" fill="url(#fcGenHatch)"/>`+[-2,0,2,4,6,8].map(v=>line(gx(v),22,gx(v),132,v===0?'fc-baseline':'fc-grid')+text(gx(v),145,(v>0?'+':'')+v+'%','fc-axis','middle')).join('')+[['[32,4096] 主场景',-1.2,null],['[1,128] 小 Shape',-1.8,5.5],['valid_shape +64 尾块',.6,4.8],['[16,2048] 中长序列',.3,null]].map(([label,v,fail],i)=>{const y=37+i*28;return text(4,y+4,label)+line(gx(0),y,gx(v),y)+`<circle cx="${gx(v)}" cy="${y}" r="4" class="fc-good"/>`+text(gx(v)-9,y-5,(v>0?'+':'')+v+'%','fc-good','end')+(fail===null?'':line(gx(0),y,gx(fail),y)+`<path class="${fail>d.p1MaxRegressionPct?'fc-bad':'fc-good'} fc-diamond" data-regression="${fail}" d="M${gx(fail)},${y-5}l5,5 -5,5 -5,-5Z"/>`+text(gx(fail)+10,y+4,'+'+fail+'% ◆ 退化',fail>d.p1MaxRegressionPct?'fc-bad':'fc-good'));}).join('')+`<g class="fc-boundary" data-boundary="p1MaxRegressionPct" role="slider" tabindex="0" aria-label="泛化退化红线 %" aria-valuemin="0.5" aria-valuemax="8" aria-valuenow="${d.p1MaxRegressionPct}">${line(gx(d.p1MaxRegressionPct),18,gx(d.p1MaxRegressionPct),132,'fc-limit')}${text(gx(d.p1MaxRegressionPct),12,'+'+d.p1MaxRegressionPct.toFixed(1)+'% 上限','fc-bad','middle')}<rect x="${gx(d.p1MaxRegressionPct)-12}" y="0" width="24" height="136" fill="transparent"/></g>`)}</div></section>
        <section class="fc-widget fc-hardware" data-constraint-group="hardware">${head('1. 硬件','Ascend 910B2 · 24 AIC / 48 AIV · FP16/BF16')}
          <div class="fc-memory-label"><strong>UB / Vec <span class="fc-blue">136</span> / 192 KB（案例预算）</strong><span class="fc-bad">#5 · 静态 234 KB · 超 +42 KB</span></div><div class="fc-ub"><div class="fc-ub-grid" aria-label="64 块 Vec 容量，每块 3 KB">${Array.from({length:64},(_,i)=>`<i class="${i<Math.ceil(136/3)?'is-used':''}" data-tip="Vec ${i*3}–${(i+1)*3} KB · ${i<46?'#11 已用':'可用余量'}"></i>`).join('')}</div><div class="fc-overflow" aria-label="#5 静态需求超出案例预算 42 KB（每块 3 KB）">${'<i></i>'.repeat(14)}</div></div>
          <div class="fc-memory-scales">${[['Workspace',32,64],['Mat L1',128,512],['Left L0A',32,64],['Right L0B',32,64],['Acc L0C',64,128],['Bias',1,4]].map(([label,n,max])=>`<div><span>${label}</span><div class="fc-memory-bar"><i style="width:${n/max*100}%"></i></div><small>${n}/${max} KB</small></div>`).join('')}</div><div class="fc-confirm-line">${confirm('workspace','Workspace ≤ 64KB')}</div>
        </section>
        <section class="fc-widget fc-precision" data-constraint-group="precision">${head('3. 精度','FP16/BF16 · PyTorch Golden 对照')}
          <div class="fc-plot">${svg('fcPrecision',116,contractHatch('fcPrecHatch')+`<rect x="34" y="27" width="368" height="58" fill="url(#fcPrecHatch)"/>`+[34,218,402,586].map((x,i)=>line(x,26,x,86,i===2?'fc-limit':'fc-grid')+text(x,106,['1e-5','1e-4','逐元素容差','1e-2'][i],i===2?'fc-bad':'fc-axis','middle')).join('')+line(34,58,586,58)+`<circle cx="288" cy="58" r="5" class="fc-good"/><circle cx="575" cy="58" r="5" class="fc-bad"/>`+text(288,18,'#11 · 2.0e-3 · PASS','fc-good','middle')+text(580,79,'#4 · maxRelErr 1.9e-2 · FAIL','fc-bad','end'))}</div><div class="fc-confirm-line">${confirm('precisionMargin','极端值精度裕度 ≥20%')}<button class="fc-golden" data-tip="FP16/BF16 与 PyTorch Golden 逐元素对照；同时核对极端值与尾块覆盖" id="fcGolden">Golden 核查 ↗</button></div>
        </section>
      </div>
      <div class="fc-gates">${[['correctness','2. 正确性',['编译通过','无 NaN/Inf','多核同步无死锁','Bitwise 确定性'],'correctness'],['engineering','6. 规范',['PyPTO Tensor/Tile/Block','无硬编码 Shape','零私有算子依赖','可复现构建'],'topology']].map(([group,label,items,key])=>`<section data-constraint-group="${group}"><strong>${label}</strong><div class="fc-gate-dots">${items.map((t,i)=>`<span><i class="${i===3&&d.certainty[key]!=='explicit'?'is-inferred':''}"></i>${t}${i===3&&d.certainty[key]!=='explicit'?`<button data-confirm-rule="${key}">确认</button>`:''}</span>`).join('')}</div></section>`).join('')}</div>
      <section class="fc-budget" data-constraint-group="budget">${head('实验预算','已运行 12 轮 · 70% 警示',step('maxRuns',d.maxRuns,15,60,'轮'))}<div class="fc-budget-row"><div class="fc-budget-main"><div id="fcBudgetTrack" class="fc-slots" role="slider" tabindex="0" aria-label="实验预算上限" aria-valuemin="15" aria-valuemax="60" aria-valuenow="${d.maxRuns}"></div><input id="inlineMaxRuns" type="range" min="15" max="60" value="${d.maxRuns}" aria-label="实验预算上限"/></div><div class="fc-concurrency"><span>并发上限</span>${[1,2,3,4].map(n=>`<button data-workers="${n}" aria-label="并发 ${n} 路" aria-pressed="${d.maxWorkers===n}" class="${d.maxWorkers===n?'is-active':''}"><span class="fc-lane-icon">${'<i></i>'.repeat(n)}</span>${n}</button>`).join('')}</div></div></section>
    </div>`;
    renderContractBudget();bindContractViewEvents();contractImpact();
  }
  function renderContractBudget() {
    const d=state.contractDraft,warning=Math.round(d.maxRuns*.7);
    $('fcBudgetTrack').innerHTML=Array.from({length:d.maxRuns},(_,i)=>{const r=state.runs[i],bad=r&&(!r.buildOk||!r.testsOk||D.evaluateRun(r,d).overall==='invalid');return `<span class="fc-slot ${r?(r.id==='#11'?'adopted':bad?'failed':'used'):''}" data-tip="${r?r.id+' · '+(r.p0Latency?r.p0Latency+'μs':'无有效耗时'):'第 '+(i+1)+' 轮 · 剩余预算'}">${i+1}${i+1===warning?'<i class="fc-warning-marker" data-tip="70% 预算警示"></i>':''}</span>`;}).join('')+'<span class="fc-budget-handle" aria-hidden="true"></span>';
    $('fcBudgetTrack').setAttribute('aria-valuenow',d.maxRuns);
  }
  function updateContractThreshold(key,value) {
    const ranges={p0TargetLatencyUs:[160,320,1],p1MaxRegressionPct:[.5,8,.1],maxRuns:[15,60,1]};
    const [min,max,step]=ranges[key];value=Math.max(min,Math.min(max,Math.round(value/step)*step));
    state.contractDraft[key]=Number(value.toFixed(1));
    if(key==='p0TargetLatencyUs')state.contractDraft.p0TargetSpeedup=482/value;
    if(key==='p1MaxRegressionPct')state.contractDraft.p1GuardrailEnabled=value<=5;
    document.querySelector(`[data-readout="${key}"]`).textContent=(key==='p1MaxRegressionPct'?value.toFixed(1)+'%':value+(key==='maxRuns'?'轮':'μs'));
    if(key==='maxRuns'){$('inlineMaxRuns').value=value;renderContractBudget();}
    else {
      const group=document.querySelector(`[data-boundary="${key}"]`),svg=group.ownerSVGElement;
      const x=key==='p0TargetLatencyUs'?34+(500-value)/500*552:218+(value+2)/10*330;
      const line=group.querySelector('line');line.setAttribute('x1',x);line.setAttribute('x2',x);
      const t=group.querySelector('text');t.setAttribute('x',x);t.textContent=key==='p0TargetLatencyUs'?value+'μs':'+'+value.toFixed(1)+'% 上限';
      group.querySelector('rect').setAttribute('x',x-12);group.setAttribute('aria-valuenow',value);
      if(key==='p0TargetLatencyUs'){group.querySelector('path').setAttribute('d',`M${x-6},18h12l-6,9Z`);svg.querySelector('.fc-safe').setAttribute('x',x);svg.querySelector('.fc-safe').setAttribute('width',586-x);}
      else {svg.querySelector('.fc-safe').setAttribute('width',x-218);svg.querySelectorAll('[data-regression]').forEach(el=>{const bad=Number(el.dataset.regression)>value;el.classList.toggle('fc-bad',bad);el.classList.toggle('fc-good',!bad);const t=el.nextElementSibling;t.setAttribute('class',bad?'fc-bad':'fc-good');t.textContent='+'+el.dataset.regression+'% '+(bad?'◆ 退化':'◆ 合规');});}
    }
    document.querySelectorAll('[data-perf-run]').forEach(el=>{const r=state.runs.find(r=>r.id===el.dataset.perfRun);if(!r)return;const pass=Object.values(D.evaluateRun(r,state.contractDraft).dims).every(v=>v==='pass');el.setAttribute('class',pass?'fc-good':D.evaluateRun(r,state.contractDraft).overall==='invalid'?'fc-bad':'');if(r.id==='#11'){el.nextElementSibling.setAttribute('class',pass?'fc-good':'');el.nextElementSibling.textContent=(pass?'✓ ':'')+'#11 · '+r.p0Latency+'μs';}});
    contractImpact();
  }
  function bindContractViewEvents() {
    $('openAuditFromContractBtn').onclick=openAuditDrawer;
    $('editNlBtn').onclick=()=>{state.nlEditing=!state.nlEditing;renderContractView();};
    if($('reparseNlBtn'))$('reparseNlBtn').onclick=()=>{const t=$('nlEditTextarea').value.trim();state.nlPromptText=t||state.nlPromptText;state.nlCustomPrompt=true;const perf=t.match(/(\d+)\s*(?:μs|us)/i),budget=t.match(/(\d+)\s*轮/),gen=t.match(/(?:≤|不超过)\s*(\d+(?:\.\d+)?)%/);state.nlEditing=false;renderContractView();if(perf)updateContractThreshold('p0TargetLatencyUs',+perf[1]);if(budget)updateContractThreshold('maxRuns',+budget[1]);if(gen)updateContractThreshold('p1MaxRegressionPct',+gen[1]);showToast('需求已解析，约束已更新为草稿');};
    document.querySelectorAll('#view-contract [data-link]').forEach(el=>{const highlight=on=>{document.querySelectorAll('#view-contract [data-constraint-group]').forEach(g=>g.classList.toggle('is-linked',on&&g.dataset.constraintGroup===el.dataset.link));el.classList.toggle('is-active',on);};el.onpointerenter=()=>highlight(true);el.onpointerleave=()=>highlight(false);el.onfocus=()=>highlight(true);el.onblur=()=>highlight(false);el.onclick=()=>{highlight(true);document.querySelector(`[data-constraint-group="${el.dataset.link}"]`).scrollIntoView({block:'nearest',behavior:'smooth'});};});
    document.querySelectorAll('#view-contract [data-confirm-rule]').forEach(btn=>btn.onclick=()=>{const key=btn.dataset.confirmRule;state.contractDraft.certainty[key]='explicit';state.contract.certainty[key]='explicit';showToast('已确认该约束');renderContractView();});
    document.querySelectorAll('#view-contract [data-step]').forEach(btn=>btn.onclick=()=>{const key=btn.dataset.step;updateContractThreshold(key,state.contractDraft[key]+Number(btn.dataset.delta)*(key==='p1MaxRegressionPct'?.1:1));});
    document.querySelectorAll('#view-contract [data-workers]').forEach(btn=>btn.onclick=()=>{state.contractDraft.maxWorkers=+btn.dataset.workers;document.querySelectorAll('[data-workers]').forEach(el=>{el.classList.toggle('is-active',el===btn);el.setAttribute('aria-pressed',String(el===btn));});contractImpact();});
    $('inlineMaxRuns').oninput=e=>updateContractThreshold('maxRuns',+e.target.value);
    const bindDrag=(el,key,fromPoint)=>{let dragging=false,frame=0,latest=null;const move=e=>{latest=e;if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(latest)updateContractThreshold(key,fromPoint(latest));});};el.onpointerdown=e=>{if(e.button!==0)return;dragging=true;el.setPointerCapture(e.pointerId);move(e);e.preventDefault();};el.onpointermove=e=>{if(dragging)move(e);};el.onpointerup=e=>{if(!dragging)return;dragging=false;if(frame)cancelAnimationFrame(frame);frame=0;latest=null;updateContractThreshold(key,fromPoint(e));};el.onpointercancel=()=>{dragging=false;if(frame)cancelAnimationFrame(frame);frame=0;latest=null;};el.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();updateContractThreshold(key,state.contractDraft[key]+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)*(key==='p1MaxRegressionPct'?.1:1));}};};
    document.querySelectorAll('#view-contract [data-boundary]').forEach(el=>bindDrag(el,el.dataset.boundary,e=>{const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(el.ownerSVGElement.getScreenCTM().inverse()).x;return el.dataset.boundary==='p0TargetLatencyUs'?500-(x-34)/552*500:(x-218)/330*10-2;}));
    const budget=$('fcBudgetTrack');let budgetStart=null;budget.addEventListener('pointerdown',e=>{budgetStart={x:e.clientX,value:state.contractDraft.maxRuns};});bindDrag(budget,'maxRuns',e=>budgetStart.value+(e.clientX-budgetStart.x)/12);
    $('resetContractDraft').onclick=()=>{state.contractDraft=cloneContract(state.contract);renderContractView();};
    $('fcGolden').onclick=()=>{state.activeView='gate';state.gateCandidateId='#11';renderAll();};
    $('applyContractPageBtn').onclick=applyContractDraft;
  }

  function applyContractDraft() {
    const prev=cloneContract(state.contract);
    const next=state.contract.epochNum+1;
    state.contract=cloneContract({...state.contractDraft,epochNum:next,version:'v'+next});
    state.contractDraft=cloneContract(state.contract);
    state.contractTransitions.push({
      id: `tr-${prev.version}-${state.contract.version}`,
      fromVersion: prev.version,
      toVersion: state.contract.version,
      contextLabel: '草稿实时生效',
      isCanonicalV1V3: false,
      before: prev,
      after: cloneContract(state.contract),
    });
    state.contractHistory.push({version:state.contract.version,ts:nowTs(),summary:`目标 ≤${state.contract.p0TargetLatencyUs}μs；泛化 ≤${state.contract.p1MaxRegressionPct.toFixed(1)}%；预算 ${state.contract.maxRuns} 轮 / 并发 ${state.contract.maxWorkers} 路。`});
    state.auditEvents.push({ts:nowTs(),kind:'contract',title:`约束变更 ${state.contract.version} 生效`,detail:'阈值与预算已生效，历史实验按新契约重评。'});
    showToast(`契约 ${state.contract.version} 已生效 · 历史实验已重新评估`);
    renderAll();
  }

  // ---------- Architectural 4+2 Left 约束 Instrument Cluster (v57) ----------
  // Inline 需求 + 4 full-width (1 / -1) visual modules + 2 compact side-by-side modules;
  // all SVGs 1:1 pixel matched.
  function drawerInnerWidth() {
    const outer = drawerOuterWidth();
    const padL = innerWidth <= 1360 ? 18 : 26;
    return Math.max(268, outer - padL);
  }
  // Top 4 tiles span both grid columns: SVG viewBox width == rendered tile content width (1:1).
  function drawerFullSvgWidth() {
    return Math.max(200, Math.round(drawerInnerWidth() - 28));
  }
  // Shared 1:1 coordinate maps — used by both render and drag so geometry never drifts.
  function cdPerfX(v, W) { return 4 + (Math.max(0, Math.min(500, v)) / 500) * (W - 8); }
  function cdGenY(v) { return 2 + ((7.5 - Math.max(-2.5, Math.min(7.5, v))) / 10) * 24; }
  function cdPrecX(v, W) { return 4 + ((Math.log10(v) + 5) / 4) * (W - 8); }

  // Canonical inline 需求 phrases (shown directly in the open 约束 panel).
  const CD_INLINE_PHRASES = [
    ['hardware', '910B2 稀疏注意力 [32,4096]'],
    ['performance', '提速到 220μs 以内'],
    ['hardware', 'Vec 不爆 192KB'],
    ['generalization', '小 Shape 与尾块退化 ≤2%'],
    ['budget', '最多跑 30 轮'],
  ];
  function cdInlineNlMarkup() {
    const label={hardware:'硬件',performance:'性能',generalization:'泛化',budget:'预算'};
    return CD_INLINE_PHRASES.map(([key,text])=>
      `<button type="button" class="cd-nl-phrase" data-cd-link="${key}" data-tip="定位到${label[key]}约束卡片">${escapeHtml(text)}</button>`
    ).join('');
  }
  function cdNlMarkup() {
    const chips=state.nlCustomPrompt
      ? state.nlPromptText.split(/(910B2|Vec[^，。；;]*|\[\s*\d+\s*,\s*\d+\s*\]|\d+\s*(?:μs|us)|(?:≤|不超过)\s*\d+(?:\.\d+)?%|(?:最多跑|预算)?\s*\d+\s*轮)/i).filter(Boolean).map(t=>[
          /μs|us/i.test(t)?'performance':/%/.test(t)?'generalization':/轮/.test(t)?'budget':/910B2|Vec|\[/.test(t)?'hardware':null,t])
      : [['hardware','910B2 · [32,4096]'],['performance','提速到 220μs'],['hardware','Vec ≤ 192KB'],['generalization','退化 ≤2%'],['budget','≤30 轮']];
    return chips.map(([key,t])=>key?`<button type="button" data-cd-link="${key}">${escapeHtml(t)}</button>`:`<span class="cd-muted">${escapeHtml(t)}</span>`).join('');
  }
  function renderContractDrawer() {
    const drawer=$('contractDrawer');if(!drawer)return;
    const d=state.contractDraft,c=state.contract,W=drawerFullSvgWidth();
    const svg=(id,body,label,h)=>`<svg id="${id}" class="cd-svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" style="height:${h}px" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${label}">${body}</svg>`;
    const line=(x,y,xx,yy,cls='')=>`<line x1="${x.toFixed(2)}" y1="${y.toFixed(2)}" x2="${xx.toFixed(2)}" y2="${yy.toFixed(2)}" class="cd-line ${cls}"/>`;

    // 1. 性能 · full-width 1:1 latency target bar (0 → 500 μs), 22px jewel track
    const tx=cdPerfX(d.p0TargetLatencyUs,W), marginUs=(214-d.p0TargetLatencyUs).toFixed(1);
    const perfTip=`#11: 214.0 μs (裕度 ${Number(marginUs)>0?'+':''}${marginUs} μs) · 目标 ≤ ${d.p0TargetLatencyUs} μs · 拖动红线推演`;
    const perf=contractHatch('cdPerfHatch')+
      `<rect class="cd-track" x="4" y="4" width="${(W-8).toFixed(2)}" height="14" rx="3.5"/>`+
      `<rect class="cd-safe" x="4" y="4" width="${Math.max(0,tx-4).toFixed(2)}" height="14" rx="3.5" fill="url(#cdPerfHatch)"/>`+
      `<circle class="cd-hist" cx="${cdPerfX(482,W).toFixed(2)}" cy="11" r="2.1" fill="var(--ss-text-muted)" data-tip="#0 基线 · 482.0 μs"/>`+
      `<circle class="cd-hist" cx="${cdPerfX(206.1,W).toFixed(2)}" cy="11" r="2.2" fill="var(--ss-anomaly)" data-tip="#10 · 206.1 μs · 泛化失效"/>`+
      `<circle class="cd-anchor cd-jewel" cx="${cdPerfX(214,W).toFixed(2)}" cy="11" r="3.4" fill="var(--ss-pass)" data-tip="${perfTip}"/>`+
      `<g class="cd-boundary is-ew" data-cd-boundary="p0TargetLatencyUs" role="slider" tabindex="0" aria-label="性能目标 μs" aria-valuemin="160" aria-valuemax="320" aria-valuenow="${d.p0TargetLatencyUs}" data-tip="${perfTip}">`+
        line(tx,1,tx,21,'cd-wall')+
        `<path class="cd-wall-cap" d="M${(tx-3.5).toFixed(2)},1h7l-3.5,4Z"/>`+
        `<rect x="${(tx-11).toFixed(2)}" y="0" width="22" height="22" fill="transparent"/>`+
      `</g>`;

    // 2. 泛化 · full-width 1:1 4-shape envelope (28px), generous horizontal rhythm, draggable ceiling
    const genY=cdGenY(d.p1MaxRegressionPct), zeroY=cdGenY(0);
    const shapes=[
      ['[32, 4096] 主场景',-1.2,null],
      ['[1, 128] 小 Shape',-1.8,5.5],
      ['+64 尾块',0.6,4.8],
      ['[16, 2048] 中长序列',0.3,null],
    ];
    const genCols=shapes.map(([label,v11,v10],i)=>{
      const cx=8+((i+0.5)/4)*(W-16), y11=cdGenY(v11);
      const colTip=`${label} · #11 ${v11>0?'+':''}${v11}% (通过)`+(v10!=null?` · #10 +${v10}% (${v10>d.p1MaxRegressionPct?'超限':'通过'})`:'');
      const m10=v10!=null
        ? `<path class="cd-hist" d="M${cx.toFixed(2)},${(cdGenY(v10)-2.8).toFixed(2)}l2.8,2.8 -2.8,2.8 -2.8,-2.8Z" fill="var(--ss-anomaly)"/>`
        : '';
      return `<g data-tip="${colTip}">`+
        `<rect class="cd-track" x="${(cx-8).toFixed(2)}" y="2" width="16" height="24" rx="4"/>`+
        `<line x1="${cx.toFixed(2)}" y1="${zeroY.toFixed(2)}" x2="${cx.toFixed(2)}" y2="${y11.toFixed(2)}" stroke="var(--ss-pass)" stroke-width="1.6" stroke-linecap="round"/>`+
        `<circle class="cd-anchor" cx="${cx.toFixed(2)}" cy="${y11.toFixed(2)}" r="3.0" fill="var(--ss-pass)"/>`+
        m10+
      `</g>`;
    }).join('');
    const gen=contractHatch('cdGenHatch')+
      `<rect class="cd-safe" x="4" y="${genY.toFixed(2)}" width="${(W-8).toFixed(2)}" height="${Math.max(0,27-genY).toFixed(2)}" rx="3" fill="url(#cdGenHatch)"/>`+
      line(4,zeroY,W-4,zeroY,'cd-zero')+
      genCols+
      `<g class="cd-boundary is-ns" data-cd-boundary="p1MaxRegressionPct" role="slider" tabindex="0" aria-label="泛化退化红线 %" aria-valuemin="0.5" aria-valuemax="8" aria-valuenow="${d.p1MaxRegressionPct}" data-tip="拖动红线设置 4-Shape 泛化退化上限 (当前 ≤ +${d.p1MaxRegressionPct.toFixed(1)}%)">`+
        line(3,genY,W-3,genY,'cd-wall')+
        `<path class="cd-wall-cap" d="M${(W-2).toFixed(2)},${(genY-3).toFixed(2)}v6l-4,-3Z"/>`+
        `<rect x="0" y="${(genY-9).toFixed(2)}" width="${W}" height="18" fill="transparent"/>`+
      `</g>`;

    // 3. 硬件 · Two full-width 24-segment capacity rails (Vec 136/192 KB + Workspace 32/64 KB), ONE right-end ceiling tick each
    const W_HW=Math.max(100,W-122), segN=24, segGap=2, segLeft=1, segW=(W_HW-segLeft-segGap*(segN-1))/segN;
    const hwSvg=(body,label)=>`<svg class="cd-svg cd-svg-hw" viewBox="0 0 ${W_HW} 12" width="${W_HW}" height="12" style="height:12px" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${label}">${body}</svg>`;
    const segRail=(filledCount,tip)=>{
      const rects=Array.from({length:segN},(_,i)=>{
        const sx=segLeft+i*(segW+segGap);
        return `<rect x="${sx.toFixed(2)}" y="2" width="${segW.toFixed(2)}" height="8" rx="1.3" class="${i<filledCount?'cd-seg-fill':'cd-track'}"/>`;
      }).join('');
      return hwSvg(`<g data-tip="${tip}">${rects}${line(W_HW-2.5,0.5,W_HW-2.5,11.5,'cd-wall')}</g>`,tip);
    };
    // v59: Workspace 阈值读取当前契约（v1=128 / v3=64），与 #5 面板口径一致。
    const wsMax = Number.isFinite(state.contract?.maxWorkspaceKB) ? state.contract.maxWorkspaceKB : 128;
    const wsVer = state.contract?.version || 'v1';
    const hwTip=`Ascend 910B2（案例声明）· Vec 136/192 KB（192 为案例预算，物理容量待核验）· #5 静态需求 234 KB · Workspace 32/${wsMax} KB（当前 ${wsVer} 项目预算）`;
    const vecBar=segRail(Math.round((136/192)*segN),'Vec 片上容量 · #11 136 / 案例预算 192 KB（余量 56 KB）· #5 静态需求 234 KB（超 +42 KB / +21.9%，物理容量待核验）');
    const wsBar=segRail(Math.round((32/wsMax)*segN),`Workspace 临时缓冲 · #11 32 / ${wsMax} KB（${wsVer} 项目预算，余量 ${wsMax-32} KB）`);
    const cube=[['Mat L1',128,512],['Left L0A',32,64],['Right L0B',32,64],['Acc L0C',64,128],['Bias',1,4]];

    // 4. 精度 · full-width 1:1 log-margin bar (22px), one red wall + jewel + muted outside dot
    const rtolX=cdPrecX(1/128,W);
    const precTip='历史场景摘要：#11 maxRelErr 2.0e-3、#4 1.9e-2。逐元素按 abs(actual−golden) ≤ atol + rtol×abs(golden) 判定；不以摘要误差直接替代全部元素门禁。';
    const prec=contractHatch('cdPrecHatch')+
      `<rect class="cd-track" x="4" y="4" width="${(W-8).toFixed(2)}" height="14" rx="3.5"/>`+
      `<rect class="cd-safe" x="4" y="4" width="${Math.max(0,rtolX-4).toFixed(2)}" height="14" rx="3.5" fill="url(#cdPrecHatch)"/>`+
      line(rtolX,1,rtolX,21,'cd-wall')+
      `<circle class="cd-anchor cd-jewel" cx="${cdPrecX(2e-3,W).toFixed(2)}" cy="11" r="3.4" fill="var(--ss-pass)" data-tip="#11 · rtol 2.0e-3 · 裕度 74% · 通过"/>`+
      `<circle class="cd-hist" cx="${cdPrecX(1.9e-2,W).toFixed(2)}" cy="11" r="2.6" fill="var(--ss-anomaly)" data-tip="#4 · maxRelErr 1.9e-2 · Golden 未通过"/>`;

    // 5 & 6. Bottom 2 Compact Modules · 正确性 (4/4) & 规范 (3/4 → 4/4)
    const engConfirmed=d.certainty.topology==='explicit';
    const corrTip='正确性 4/4 通过：编译通过无警告 · 输出无 NaN/Inf · 多核同步无死锁 · Bitwise 确定性复现';
    const engTip=engConfirmed
      ? '规范 4/4 通过：标准 PyPTO API · 无硬编码 Shape · 零私有算子 · 可复现构建（已确认）'
      : '规范 3/4 已确认：标准 PyPTO API · 无硬编码 Shape · 零私有算子 · 待确认：可复现构建';
    const segBar=(passCount,pendingLast=false)=>
      `<div class="cd-status-segs" aria-hidden="true">`+
        Array.from({length:4},(_,i)=>`<i class="${i<passCount?'is-pass':(pendingLast&&i===3?'is-pending':'')}"></i>`).join('')+
      `</div>`;

    const dirty=isContractDirty();
    drawer.innerHTML=`<div class="cd-console">
      <div class="cd-head-row">
        <span class="cd-head-title">约束</span>
        <span class="cd-ver mono">${c.version}</span>
        <div class="cd-head-actions">
          <button type="button" class="cd-quiet-link" data-cd-ledger data-tip="查看契约版本演进与历史审计流水">流水 ↗</button>
          <button type="button" class="cd-head-toggle" id="cdHeadToggle" aria-label="收起约束栏" aria-controls="contractDrawer" aria-expanded="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 5v14M14 7l-5 5 5 5M9 12h11"/>
            </svg>
          </button>
        </div>
      </div>

      <div class="cd-inline-nl" aria-label="自然语言需求">
        <div class="cd-inline-nl-head"><span>需求</span><button type="button" class="cd-inline-nl-edit" id="cdNlEditBtn" aria-expanded="${state.cdNlOpen}" data-tip="编辑自然语言需求并重新解析">编辑</button></div>
        ${cdInlineNlMarkup()}
      </div>

      ${state.cdNlOpen?`<div class="cd-popover" id="cdNlPopover" role="dialog" aria-label="自然语言需求">
        <div class="cd-pop-head"><span>自然语言需求</span><button type="button" class="cd-pop-close" id="cdNlClose" aria-label="关闭需求浮层">×</button></div>
        <div class="cd-nl-phrases">${cdNlMarkup()}</div>
        <div class="cd-nl-editor"><textarea id="cdNlText" aria-label="编辑自然语言需求">${escapeHtml(state.nlPromptText)}</textarea><button type="button" id="cdNlReparse">解析</button></div>
      </div>`:''}

      <div class="cd-draft-bar" id="cdDraftBar" ${dirty?'':'hidden'}>
        <strong id="cdImpact" role="status" aria-live="polite"></strong>
        <button type="button" class="cd-apply" id="cdApply">应用</button>
        <button type="button" class="cd-reset" id="cdReset">重置</button>
      </div>

      <div class="cd-grid-primary" role="group" aria-label="核心定量约束">
        <section class="cd-tile cd-tile-perf cd-widget" data-constraint-group="performance" data-tip="${perfTip}">
          <div class="cd-tile-top">
            <span class="cd-dim-label">性能</span>
            <span class="cd-hero-wrap"><strong class="cd-hero-num mono" data-cd-readout="p0TargetLatencyUs">≤ ${d.p0TargetLatencyUs}</strong><span class="cd-hero-unit mono">μs</span></span>
            <span class="cd-step"><button type="button" data-cd-step="p0TargetLatencyUs" data-delta="-1" aria-label="降低目标耗时">−</button><button type="button" data-cd-step="p0TargetLatencyUs" data-delta="1" aria-label="提高目标耗时">+</button></span>
          </div>
          <div class="cd-tile-viz">${svg('cdPerf',perf,'性能阈值与历史耗时',22)}</div>
        </section>

        <section class="cd-tile cd-tile-gen cd-widget" data-constraint-group="generalization" data-tip="4-Shape 泛化包络：主场景 -1.2% · 小 Shape -1.8% · +64 尾块 +0.6% · 中长序列 +0.3%">
          <div class="cd-tile-top">
            <span class="cd-dim-label">泛化</span>
            <span class="cd-hero-wrap"><strong class="cd-hero-num mono" data-cd-readout="p1MaxRegressionPct">≤ +${d.p1MaxRegressionPct.toFixed(1)}</strong><span class="cd-hero-unit mono">%</span></span>
            <span class="cd-step"><button type="button" data-cd-step="p1MaxRegressionPct" data-delta="-1" aria-label="收紧泛化上限">−</button><button type="button" data-cd-step="p1MaxRegressionPct" data-delta="1" aria-label="放宽泛化上限">+</button></span>
          </div>
          <div class="cd-tile-viz">${svg('cdGen',gen,'4-Shape 泛化退化包络',28)}</div>
        </section>

        <section class="cd-tile cd-tile-hw cd-widget" data-constraint-group="hardware" data-tip="${hwTip}">
          <div class="cd-tile-top">
            <span class="cd-dim-label">硬件</span>
            <span class="cd-hw-scope mono">Ascend 910B2</span>
            <button type="button" class="cd-chip-badge mono ${state.cdCubeOpen?'is-active':''}" id="cdCubeBtn" aria-expanded="${state.cdCubeOpen}" data-tip="查看 Ascend 910B2 片上 Cube 存储参考">Cube 参考 ↗</button>
          </div>
          <div class="cd-tile-metric is-hw">
            <div class="cd-hw-row"><span class="cd-hw-key">Vec</span><span class="cd-hw-track">${vecBar}</span><b class="mono">≤ 192 KB</b></div>
            <div class="cd-hw-row"><span class="cd-hw-key">Workspace</span><span class="cd-hw-track">${wsBar}</span><b class="mono">≤ ${wsMax} KB</b></div>
          </div>
          ${state.cdCubeOpen?`<div class="cd-popover cd-cube-popover" id="cdCubePopover" role="dialog" aria-label="片上 Cube 存储参考">
            <div class="cd-pop-head"><span>Ascend 910B2 · 24 AIC / 48 AIV</span><button type="button" class="cd-pop-close" id="cdCubeClose" aria-label="关闭存储参考">×</button></div>
            <div class="cd-cube-rows">${cube.map(([n,v,m])=>`<div class="cd-cube-row"><span>${n}</span><i style="--fill:${Math.min(100,Math.round(v/m*100))}%"></i><b class="mono">${v}/${m} KB</b></div>`).join('')}</div>
          </div>`:''}
        </section>

        <section class="cd-tile cd-tile-prec cd-widget" data-constraint-group="precision" data-tip="${precTip}">
          <div class="cd-tile-top">
            <span class="cd-dim-label">精度</span>
            <strong class="cd-hero-num is-prec mono">≤ 1/128</strong>
            <span class="cd-hero-unit mono">7.8e-3</span>
            <span class="cd-tile-tag mono">FP16/BF16</span>
          </div>
          <div class="cd-tile-viz">${svg('cdPrec',prec,'Golden 对数精度误差裕度',22)}</div>
        </section>
      </div>

      <div class="cd-grid-secondary" role="group" aria-label="基础门禁约束">
        <section class="cd-tile cd-tile-sm cd-widget" data-constraint-group="correctness" data-tip="${corrTip}">
          <div class="cd-tile-top">
            <span class="cd-dim-label">正确性</span>
            <strong class="cd-ratio is-pass mono">4/4</strong>
          </div>
          ${segBar(4,false)}
          <div class="cd-sm-caption">编译·NaN·死锁·确定</div>
        </section>

        <section class="cd-tile cd-tile-sm cd-widget" data-constraint-group="engineering" data-tip="${engTip}">
          <div class="cd-tile-top">
            <span class="cd-dim-label">规范</span>
            <strong class="cd-ratio ${engConfirmed?'is-pass':'is-warn'} mono">${engConfirmed?'4/4':'3/4'}</strong>
          </div>
          ${segBar(engConfirmed?4:3,!engConfirmed)}
          <div class="cd-sm-caption">${engConfirmed
            ? 'API · 动态 · 零私 · 复现'
            : `<button type="button" class="cd-confirm-inline" data-cd-confirm="topology" data-tip="Agent 推断默认：可复现构建 · 点击确认">可复现 · 确认</button>`
          }</div>
        </section>
      </div>
    </div>`;
    bindDrawerEvents();
    contractImpact();
  }

  // Draft edits update the left-rail readouts AND re-render the stage in the same frame.
  function updateDrawerThreshold(key,value) {
    const ranges={p0TargetLatencyUs:[160,320,1],p1MaxRegressionPct:[.5,8,.1],maxRuns:[15,60,1]};
    const [min,max,step]=ranges[key];
    value=Number(Math.max(min,Math.min(max,Math.round(value/step)*step)).toFixed(1));
    state.contractDraft[key]=value;
    if(key==='p0TargetLatencyUs')state.contractDraft.p0TargetSpeedup=482/value;
    if(key==='p1MaxRegressionPct')state.contractDraft.p1GuardrailEnabled=value<=5;
    const readout=document.querySelector(`#contractDrawer [data-cd-readout="${key}"]`);
    if(readout)readout.textContent=key==='p0TargetLatencyUs'?`≤ ${value}`:key==='p1MaxRegressionPct'?`≤ +${value.toFixed(1)}`:`${value} 轮`;
    const group=document.querySelector(`#contractDrawer [data-cd-boundary="${key}"]`);
    if(group){
      const svgElm=group.ownerSVGElement, W=drawerFullSvgWidth();
      if(key==='p0TargetLatencyUs'){
        const x=cdPerfX(value,W);
        const ln=group.querySelector('line');if(ln){ln.setAttribute('x1',x);ln.setAttribute('x2',x);}
        const cap=group.querySelector('.cd-wall-cap');if(cap)cap.setAttribute('d',`M${(x-3.5).toFixed(2)},1h7l-3.5,4Z`);
        const hit=group.querySelector('rect');if(hit)hit.setAttribute('x',x-11);
        const safe=svgElm.querySelector('.cd-safe');if(safe)safe.setAttribute('width',Math.max(0,x-4));
      }else if(key==='p1MaxRegressionPct'){
        const y=cdGenY(value);
        const ln=group.querySelector('line');if(ln){ln.setAttribute('y1',y);ln.setAttribute('y2',y);}
        const cap=group.querySelector('.cd-wall-cap');if(cap)cap.setAttribute('d',`M${(W-2).toFixed(2)},${(y-3).toFixed(2)}v6l-4,-3Z`);
        const hit=group.querySelector('rect');if(hit)hit.setAttribute('y',y-9);
        const safe=svgElm.querySelector('.cd-safe');if(safe){safe.setAttribute('y',y);safe.setAttribute('height',Math.max(0,27-y));}
      }
      group.setAttribute('aria-valuenow',value);
    }
    if(key==='p0TargetLatencyUs'||key==='p1MaxRegressionPct'){
      landscapeMorphPending=true;renderOpenStage();
    }
    if(key==='maxRuns'&&state.budgetPopoverOpen){
      renderBudgetPopover();
    }
    contractImpact();
  }
  function draftImpactFor(run,group) {
    if(!run||run.isRunning)return false;
    const a=D.evaluateRun(run,state.contract),b=D.evaluateRun(run,state.contractDraft);
    const dims={performance:'performance',generalization:'generalization',hardware:'hardware',precision:'precision',correctness:'correctness',engineering:'engineering'};
    const key=dims[group];return Boolean(key&&a.dims[key]!==b.dims[key]);
  }
  function setDrawerFocus(group,on) {
    const canvasRelevant=['performance','generalization','hardware','precision'].includes(group);
    state.drawerFocusGroup=on&&canvasRelevant?group:null;
    document.body.classList.toggle('cd-focus-on',Boolean(state.drawerFocusGroup));
    applyCanvasSpotlight();
  }
  function bindDrawerEvents() {
    const drawer=$('contractDrawer');
    $('cdHeadToggle').onclick=()=>{
      $('cdHeadToggle').setAttribute('aria-expanded','false');
      state.contractDrawerOpen=false;state.cdNlOpen=false;state.cdCubeOpen=false;
      state.drawerFocusGroup=null;document.body.classList.remove('cd-focus-on');renderAll();
      $('contractExpandBtn').focus({preventScroll:true});
    };
    drawer.querySelector('[data-cd-ledger]').onclick=openAuditDrawer;
    $('cdNlEditBtn').onclick=(e)=>{e.stopPropagation();state.cdNlOpen=!state.cdNlOpen;state.cdCubeOpen=false;renderContractDrawer();};
    if($('cdNlClose'))$('cdNlClose').onclick=()=>{state.cdNlOpen=false;renderContractDrawer();};
    if($('cdNlReparse'))$('cdNlReparse').onclick=()=>{
      const t=$('cdNlText').value.trim();if(t){state.nlPromptText=t;state.nlCustomPrompt=true;}
      const perf=t.match(/(\d+)\s*(?:μs|us)/i),budget=t.match(/(\d+)\s*轮/),gen=t.match(/(?:≤|不超过)\s*(\d+(?:\.\d+)?)%/);
      state.cdNlOpen=false;renderContractDrawer();
      if(perf)updateDrawerThreshold('p0TargetLatencyUs',+perf[1]);
      if(budget)updateDrawerThreshold('maxRuns',+budget[1]);
      if(gen)updateDrawerThreshold('p1MaxRegressionPct',+gen[1]);
      showToast('需求已解析，约束已更新为草稿');
    };
    if($('cdCubeBtn'))$('cdCubeBtn').onclick=(e)=>{e.stopPropagation();state.cdCubeOpen=!state.cdCubeOpen;state.cdNlOpen=false;renderContractDrawer();};
    if($('cdCubeClose'))$('cdCubeClose').onclick=()=>{state.cdCubeOpen=false;renderContractDrawer();};
    drawer.querySelectorAll('[data-cd-link]').forEach(el=>{
      const highlight=on=>{drawer.querySelectorAll('[data-constraint-group]').forEach(g=>g.classList.toggle('is-linked',on&&g.dataset.constraintGroup===el.dataset.cdLink));el.classList.toggle('is-active',on);};
      el.onpointerenter=()=>highlight(true);el.onpointerleave=()=>highlight(false);
      el.onfocus=()=>highlight(true);el.onblur=()=>highlight(false);
      el.onclick=()=>{if(el.dataset.cdLink==='budget'){state.cdNlOpen=false;renderContractDrawer();openBudgetPopover();return;}highlight(true);};
    });
    drawer.querySelectorAll('[data-cd-confirm]').forEach(btn=>btn.onclick=()=>{
      const key=btn.dataset.cdConfirm;state.contractDraft.certainty[key]='explicit';state.contract.certainty[key]='explicit';showToast('已确认该推断约束');renderContractDrawer();
    });
    drawer.querySelectorAll('[data-cd-step]').forEach(btn=>btn.onclick=()=>{
      const key=btn.dataset.cdStep;updateDrawerThreshold(key,state.contractDraft[key]+Number(btn.dataset.delta)*(key==='p1MaxRegressionPct'?.1:1));
    });
    const bindDrag=(el,key,fromPoint)=>{
      let dragging=false,frame=0,latest=null;
      const move=e=>{latest=e;if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(latest)updateDrawerThreshold(key,fromPoint(latest));});};
      el.onpointerdown=e=>{
        if(e.button!==0)return;dragging=true;el.setPointerCapture(e.pointerId);
        const group=el.closest('[data-constraint-group]');if(group)group.classList.add('is-active');
        setDrawerFocus(group?.dataset.constraintGroup||null,true);
        move(e);e.preventDefault();
      };
      el.onpointermove=e=>{if(dragging)move(e);};
      el.onpointerup=e=>{
        if(!dragging)return;dragging=false;
        if(frame)cancelAnimationFrame(frame);frame=0;latest=null;
        updateDrawerThreshold(key,fromPoint(e));
        const group=el.closest('[data-constraint-group]');if(group)group.classList.remove('is-active');
      };
      el.onpointercancel=()=>{
        dragging=false;if(frame)cancelAnimationFrame(frame);frame=0;latest=null;
        const group=el.closest('[data-constraint-group]');if(group)group.classList.remove('is-active');
      };
      el.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
        e.preventDefault();updateDrawerThreshold(key,state.contractDraft[key]+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)*(key==='p1MaxRegressionPct'?.1:1));
      };
    };
    drawer.querySelectorAll('[data-cd-boundary]').forEach(el=>{
      const key=el.dataset.cdBoundary;
      bindDrag(el,key,e=>{
        const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(el.ownerSVGElement.getScreenCTM().inverse());
        if(key==='p0TargetLatencyUs')return ((pt.x-4)/(drawerFullSvgWidth()-8))*500;
        return 7.5-((pt.y-2)/24)*10;
      });
    });
    drawer.querySelectorAll('[data-constraint-group]').forEach(group=>{
      group.onpointerenter=()=>{if(!state.drawerFocusGroup)setDrawerFocus(group.dataset.constraintGroup,true);};
      group.onpointerleave=()=>{if(!group.classList.contains('is-active'))setDrawerFocus(null,false);};
    });
    $('cdReset').onclick=()=>{state.contractDraft=cloneContract(state.contract);renderContractDrawer();landscapeMorphPending=true;renderOpenStage();};
    $('cdApply').onclick=applyContractDraft;
    contractImpact();
  }

  // ---------- X-Axis Round Budget Micro-Gauge & Compact Popover (v53) ----------
  function renderStageBudget() {
    const label=$('stageBudgetLabel'), fill=$('stageBudgetFill'), btn=$('stageBudgetBtn');
    if(!label||!fill||!btn)return;
    const used=getRunsUsedCount();
    const maxRuns=(state.contractDrawerOpen||state.budgetPopoverOpen?state.contractDraft:state.contract).maxRuns;
    const pct=Math.min(100,Math.round(used/maxRuns*100));
    label.textContent=`预算 ${used}/${maxRuns} 轮`;
    fill.style.width=pct+'%';
    btn.setAttribute('aria-label',`实验预算 ${used}/${maxRuns} 轮（${pct}%），70% 预警线，点击调整预算与并发`);
    btn.setAttribute('aria-expanded',String(state.budgetPopoverOpen));
    if(state.budgetPopoverOpen)renderBudgetPopover();
  }
  function openBudgetPopover() {
    cancelEvolution();
    state.budgetPopoverOpen=true;
    const pop=$('stageBudgetPopover');if(!pop)return;
    pop.hidden=false;
    renderBudgetPopover();
    renderStageBudget();
  }
  function closeBudgetPopover() {
    if(!state.budgetPopoverOpen)return;
    state.budgetPopoverOpen=false;
    const pop=$('stageBudgetPopover');if(pop)pop.hidden=true;
    if($('stageBudgetBtn'))$('stageBudgetBtn').setAttribute('aria-expanded','false');
  }
  function renderBudgetPopover() {
    const pop=$('stageBudgetPopover');if(!pop||pop.hidden)return;
    const d=state.contractDraft, used=getRunsUsedCount(), dirty=isContractDirty();
    const W=224, slots=30, slotW=(W-4)/slots;
    const warnX=2+Math.round(d.maxRuns*.7)/Math.max(30,d.maxRuns)*(W-4);
    const barSvg=`<svg id="budgetPopoverSvg" class="bp-svg" viewBox="0 0 ${W} 14" width="${W}" height="14" role="img" aria-label="实验预算 30 槽轨迹">`+
      Array.from({length:slots},(_,i)=>{
        const r=state.runs.find(r=>r.seq===i+1)||state.runs.find(r=>Number(r.id.slice(1))===i+1);
        const bad=r&&(!r.buildOk||!r.testsOk||D.evaluateRun(r,d).overall==='invalid');
        const fill=r?(r.id==='#11'?'var(--ss-pass)':bad?'var(--ss-anomaly)':'var(--ss-text-secondary)'):'var(--ss-surface-related)';
        return `<rect x="${(2+i*slotW+0.8).toFixed(2)}" y="3" width="${Math.max(1.5,slotW-1.6).toFixed(2)}" height="8" rx="1" fill="${fill}" opacity="${r?'0.82':'0.55'}" data-tip="${r?r.id+' · '+(r.p0Latency?r.p0Latency+'μs':'无有效耗时'):'第 '+(i+1)+' 轮 · 剩余预算'}"/>`;
      }).join('')+
      `<line x1="${warnX.toFixed(2)}" y1="1" x2="${warnX.toFixed(2)}" y2="13" stroke="var(--ss-warning)" stroke-width="1.5" data-tip="70% 预算预警线"/>`+
      `</svg>`;
    pop.innerHTML=`
      <div class="bp-head"><span>实验预算</span><strong class="mono">${used}/${d.maxRuns} 轮</strong><span class="cd-step"><button type="button" data-bp-step="-1" aria-label="减少预算上限">−</button><button type="button" data-bp-step="1" aria-label="增加预算上限">+</button></span></div>
      ${barSvg}
      <div class="bp-row">
        <span class="bp-label">并发上限</span>
        <div class="bp-workers">${[1,2,3,4].map(n=>`<button type="button" data-bp-workers="${n}" aria-pressed="${d.maxWorkers===n}" class="${d.maxWorkers===n?'is-active':''}">${n}</button>`).join('')}</div>
      </div>
      <div class="bp-draft-row" id="budgetPopoverDraftRow" ${dirty?'':'hidden'}>
        <button type="button" class="cd-reset" id="bpReset">重置</button>
        <button type="button" class="cd-apply" id="bpApply">应用 (${state.contract.version}→v${state.contract.epochNum+1})</button>
      </div>`;
    pop.querySelectorAll('[data-bp-step]').forEach(b=>b.onclick=()=>{
      updateDrawerThreshold('maxRuns',state.contractDraft.maxRuns+Number(b.dataset.bpStep)*5);
    });
    pop.querySelectorAll('[data-bp-workers]').forEach(b=>b.onclick=()=>{
      state.contractDraft.maxWorkers=+b.dataset.bpWorkers;
      contractImpact();
      renderBudgetPopover();
    });
    if($('bpReset'))$('bpReset').onclick=()=>{state.contractDraft=cloneContract(state.contract);if(state.contractDrawerOpen)renderContractDrawer();renderBudgetPopover();landscapeMorphPending=true;renderOpenStage();};
    if($('bpApply'))$('bpApply').onclick=()=>{applyContractDraft();closeBudgetPopover();};
  }

  // ---------- VIEW 1: Full-Width Exploration Canvas (3-Card HUD + Visual-Only Stall + Marquee) ----------
  function renderCanvasView() { renderOpenStage(); }


  function svgEl(tag, attrs = {}, parent = null) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, String(v)));
    if (parent) parent.appendChild(e);
    return e;
  }

  function toggleCompareSelection(runId) {
    const run = state.runs.find((r) => r.id === runId);
    if (!run || run.isRunning || !run.buildOk || !run.testsOk) {
      showToast('仅支持选择已通过编译与校验的实验进行对照');
      return;
    }
    const idx = state.selectedCompareIds.indexOf(runId);
    if (idx >= 0) {
      state.selectedCompareIds.splice(idx, 1);
    } else {
      state.selectedCompareIds.push(runId);
    }
    // Keep sorted by experiment seq
    state.selectedCompareIds.sort((a, b) => {
      const ra = state.runs.find((r) => r.id === a);
      const rb = state.runs.find((r) => r.id === b);
      return (ra?.seq ?? 99) - (rb?.seq ?? 99);
    });
    renderCanvasView();
    renderCompareFloatBar();
  }

  function renderCompareFloatBar() {
    const bar = $('compareSelectionBar');
    if (state.activeView !== 'canvas' || state.selectedCompareIds.length < 2) {
      bar.hidden = true;
      return;
    }
    const n = state.selectedCompareIds.length;
    $('compareSelectionText').innerHTML = `已选 ${n} 轮：<span class="mono" style="color:var(--primary);">${state.selectedCompareIds.join(' · ')}</span>`;
    $('compareSelectedGoBtn').textContent = `进入多轮对照 →`;
    bar.hidden = false;
  }

  // Continuous capability scores describe telemetry; gate dots retain contract verdicts.
  // Only an explicit selection or a change to its evidence may rebuild the panel.
  // Canvas hover, focus, layout and gestures never own inspector content.
  let inspectorRenderedContext = null;
  const RADAR_AXES = [
    ['performance','性能'], ['hardware','硬件'], ['precision','精度'],
    ['generalization','泛化'], ['correctness','核均衡'], ['engineering','规范']
  ];
  const radarPoint = (v,i) => [176+Math.sin(i*Math.PI/3)*76*v,107-Math.cos(i*Math.PI/3)*76*v];
  const radarPoints = values => values.map((v,i)=>radarPoint(v,i).map(n=>n.toFixed(2)).join(',')).join(' ');
  function inspectorCapabilityProfile(r) {
    const c=state.contract, ev=D.evaluateRun(r,c);
    const clamp=v=>Math.max(.12,Math.min(1,v));
    const target=c.targetUs ?? D.getTargetLatencyUs(c);
    const maxReg=c.maxRegPct ?? c.p1MaxRegressionPct;
    const vecLimit=c.vecLimitKB, wsLimit=c.maxWorkspaceKB;
    const candidate=r.isRunning || r.evidenceGrade==='candidate';
    const measured=!candidate && r.buildOk && Number.isFinite(r.p0Latency);
    const baseline=D.CASE_CONTRACT.baselineLatencyUs;
    const progress=measured?(baseline-r.p0Latency)/Math.max(1,baseline-target):0;
    // Latency interpolation is anchored to baseline and the live latency target.
    const perf=measured?clamp(.28+.67*Math.sign(progress)*Math.pow(Math.abs(progress),.85)):.12;
    const ringReuse=/Ring.*复用/.test(r.onChipBind || '');
    const hw=candidate?.12:!r.buildOk?.14:clamp(1.15-.64*(r.vecKB/vecLimit)-.10*(r.workspaceKB/wsLimit)+(ringReuse?.20:0));
    // Precision margin is recorded against this scenario's Golden tolerance, not
    // an invented 1e-3 threshold. Preserve the raw maxRelErr in the tooltip.
    const precision=candidate || r.precisionMarginPct==null?.12:ev.dims.precision==='fail'?.14:clamp(.72+.18*r.precisionMarginPct/100);
    const hasGen=!candidate && Number.isFinite(r.p1RegressionPct) && Number.isFinite(r.tailRegressionPct);
    const worst=hasGen?Math.max(r.p1RegressionPct,r.tailRegressionPct):null;
    const best=hasGen?Math.min(r.p1RegressionPct,r.tailRegressionPct):0;
    const gen=!hasGen?.12:clamp(.78-.12*Math.min(1,worst/Math.max(.1,maxReg))-.48*Math.max(0,(worst-maxReg)/Math.max(.1,maxReg*1.75))+.11*Math.max(0,-best));
    const balance=candidate || !Number.isFinite(r.coreSkew)?.12:ev.dims.correctness==='fail'?.15:clamp(1/Math.pow(r.coreSkew,1.1));
    // Build/test/API health plus reproducible shape coverage and measured balance.
    const engineering=candidate?.12:clamp(.50+.10*Number(r.buildOk)+.05*Number(r.testsOk)+.05*Number(r.topologyOk)+.10*clamp(progress)+.10*balance+(hasGen&&worst<=maxReg?.05:0)-(!r.buildOk?.30:0));
    const values=[perf,hw,precision,gen,balance,engineering];
    const statuses=RADAR_AXES.map(([key])=>candidate?'pending':ev.dims[key]==='pass'?'pass':ev.dims[key]==='fail'?'fail':'pending');
    const fmt=v=>v==null?'未采集':v;
    const signed=v=>v==null?'未采集':`${v>0?'+':''}${v}%`;
    const metrics=[
      measured?`${r.p0Latency} μs · 目标 ≤${target} μs · ${(baseline/r.p0Latency).toFixed(2)}× vs #0`:(!r.buildOk?'编译阶段拦截 · 未执行设备计时':'未获得设备耗时'),
      `静态 Vec ${fmt(r.vecKB)} / ${vecLimit} KB · WS ${fmt(r.workspaceKB)}/${wsLimit} KB${ringReuse?' · Ring 复用':''}`,
      r.precisionMarginPct==null?'精度对拍未执行（编译阶段拦截）':`Golden 相对误差 ${r.maxRelErr || '未采集'} · 裕度 ${r.precisionMarginPct}% / ≥${c.minPrecisionMarginPct}% · rtol ${c.rtol}`,
      !hasGen?'泛化指标未执行（编译阶段拦截）':`[1,128] ${signed(r.p1RegressionPct)} · 尾块 ${signed(r.tailRegressionPct)} · 上限 +${maxReg}%`,
      candidate || !Number.isFinite(r.coreSkew)?'核均衡指标未执行（未上板）':`核间负载不均 ${r.coreSkew}× · 正确性${statuses[4]==='pass'?'通过':statuses[4]==='fail'?'未通过':'待核查'}`,
      !r.buildOk?'编译阶段拦截 · 对拍 / 核均衡 / 多 Shape 覆盖均未执行':`编译${candidate?'待核查':'通过'} · 对拍${candidate?'待核查':r.testsOk?'通过':'未通过'} · PyPTO 规范${candidate?'待核查':r.topologyOk?'通过':'未通过'} · 多 Shape 覆盖${hasGen?'已记录':'待采集'}`
    ];
    return {values,statuses,metrics,ev,candidate};
  }
  // v64 · #5 Ascend 910B2 Vector UB hardware diagram (1:1 320x112 SVG, zero boilerplate).
  function buildAscendConstraintFigure(run) {
    const c = (run && run.scenarioConstraint) || {};
    const budget = Number.isFinite(c.vecBudgetKB) ? c.vecBudgetKB : 192;
    const need = Number.isFinite(c.vecNeededKB) ? c.vecNeededKB : ((run && run.vecKB) || 234);
    const over = Number.isFinite(c.overByKB) ? c.overByKB : (need - budget);
    const overPct = Number.isFinite(c.overByPctOfBudget) ? c.overByPctOfBudget : (over / budget) * 100;
    const wsNeed = Number.isFinite(c.workspaceNeededKB) ? c.workspaceNeededKB : ((run && run.workspaceKB) || 180);
    const v1Budget = Number.isFinite(c.workspaceBudgetV1KB) ? c.workspaceBudgetV1KB : 128;

    const tiles = [
      { label: 'FP32 Tile 0', x: 2, cx: 51, over: false },
      { label: 'FP32 Tile 1', x: 110, cx: 159, over: false },
      { label: 'FP32 Tile 2', x: 218, cx: 267, over: true },
    ];
    const tileSvg = tiles.map((t) => {
      const cls = t.over ? 'as-tile-over' : 'as-tile-ok';
      const lblCls = t.over ? 'as-tile-lbl-over' : 'as-tile-lbl';
      const gx = [t.x + 24.5, t.x + 49, t.x + 73.5];
      return `<g>
        <rect class="${cls}" x="${t.x}" y="4" width="98" height="28" rx="4"/>
        <line class="as-tile-grid" x1="${t.x + 1}" y1="18" x2="${t.x + 97}" y2="18"/>
        ${gx.map((x) => `<line class="as-tile-grid" x1="${x}" y1="5" x2="${x}" y2="31"/>`).join('')}
        <text class="${lblCls}" x="${t.cx}" y="21.5" text-anchor="middle">${t.label}</text>
      </g>`;
    }).join('');

    const cells = [];
    for (let col = 0; col < 24; col++) {
      const cx = (6 + col * 10.5).toFixed(1);
      const cellCls = col < 10 ? 'as-ub-cell-0' : col < 20 ? 'as-ub-cell-1' : 'as-ub-cell-2';
      cells.push(`<rect class="${cellCls}" x="${cx}" y="65" width="8" height="8" rx="1.5"/>`);
      cells.push(`<rect class="${cellCls}" x="${cx}" y="75" width="8" height="8" rx="1.5"/>`);
    }

    const svg = `<svg class="as-fig-svg" width="320" height="112" viewBox="0 0 320 112" role="img" aria-label="Ascend 910B2 单核 Vector UB 映射图：3 份 FP32 得分 Tile 需求 ${need} KB，超出 ${budget} KB 上限 ${over} KB">
      <defs>
        <pattern id="asOverHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" class="as-hatch-line" stroke-width="1.5"/>
        </pattern>
      </defs>
      ${tileSvg}
      <path class="as-bind-ok" d="M 51 32 L 51 60"/>
      <circle class="as-dot-ok" cx="51" cy="32" r="2.2"/><circle class="as-dot-ok" cx="51" cy="60" r="2.2"/>
      <path class="as-bind-ok" d="M 159 32 L 159 60"/>
      <circle class="as-dot-ok" cx="159" cy="32" r="2.2"/><circle class="as-dot-ok" cx="159" cy="60" r="2.2"/>
      <path class="as-bind-over" d="M 267 32 L 267 45 L 289 45 L 289 60"/>
      <circle class="as-dot-over" cx="267" cy="32" r="2.2"/><circle class="as-dot-over" cx="289" cy="60" r="2.2"/>
      <rect class="as-ub-frame" x="2" y="60" width="259" height="28" rx="4"/>
      ${cells.join('')}
      <rect class="as-ub-over-bg" x="261" y="60" width="57" height="28" rx="3"/>
      <rect class="as-ub-over-stroke" x="261" y="60" width="57" height="28" rx="3" fill="url(#asOverHatch)"/>
      <line class="as-ub-limit" x1="261" y1="54" x2="261" y2="93"/>
      <text class="as-axis-muted" x="2" y="106" text-anchor="start">Vector UB</text>
      <text class="as-axis-sec" x="246" y="106" text-anchor="end">${budget} KB UB 上限</text>
      <text class="as-axis-over" x="318" y="106" text-anchor="end">+${over} KB 越界</text>
    </svg>`;

    return `<section class="as-fig" aria-label="Ascend 910B2 单核 Vector UB 硬件约束图">
      <div class="as-fig-head">
        <span class="as-fig-title">Ascend 910B2 · 单核 Vector UB</span>
        <span class="as-fig-stat mono">${need} / ${budget} KB (+${over} KB)</span>
      </div>
      <div class="as-fig-svg-wrap">${svg}</div>
      <div class="as-fig-ws mono">
        <span>Workspace</span>
        <strong>${wsNeed} / ${v1Budget} KB (v1)</strong>
      </div>
      <div class="as-fig-facts">
        <p class="as-fig-fact"><strong>硬件约束：</strong>910B2 单核片上 UB 预算 ${budget} KB，三级预取静态需求 ${need} KB（+${overPct.toFixed(1)}%），编译期直接拦截未上板。</p>
        <p class="as-fig-fact"><strong>回退策略：</strong>自动回退至 #3，改用双缓冲分块以控制驻留峰值。</p>
      </div>
    </section>`;
  }

  function createInspectorRadar() {
    const el=document.createElement('section');el.id='inspectorRadar';el.className='ins-radar';
    el.setAttribute('aria-label','六维能力轮廓');
    el.innerHTML=`<div class="ins-radar-heading"><strong>六维能力轮廓</strong><span id="inspectorRadarPassCount"></span></div>
      <svg id="inspectorRadarSvg" viewBox="0 0 352 214" role="group" aria-label="连续指标轮廓与六项门禁状态">
        ${[1/3,2/3,1].map(v=>`<polygon class="ins-radar-grid" points="${radarPoints(Array(6).fill(v))}"/>`).join('')}
        ${RADAR_AXES.map((_,i)=>{const p=radarPoint(1,i);return `<line class="ins-radar-spoke" x1="176" y1="107" x2="${p[0]}" y2="${p[1]}"/>`;}).join('')}
        <polygon id="inspectorRadarBaseline" class="ins-radar-baseline"/>
        <polygon id="inspectorRadarCurrent" class="ins-radar-current"/>
        ${RADAR_AXES.map(([,label],i)=>{const p=radarPoint(1.25,i);return `<g data-radar-axis="${i}" role="img"><circle class="ins-radar-hit" r="12"/><circle class="ins-radar-dot" r="3.5"/><text x="${p[0]}" y="${p[1]+4}" text-anchor="middle">${label}</text></g>`;}).join('')}
      </svg>
      <div class="ins-radar-legend" aria-label="雷达图例"><span class="ins-radar-legend-item"><i class="ins-radar-swatch is-baseline" aria-hidden="true"></i><span class="mono">#0 基线</span></span><span class="ins-radar-legend-item"><i class="ins-radar-swatch is-current" aria-hidden="true"></i><span id="inspectorRadarLegendCurrent" class="mono"></span></span></div>`;
    return el;
  }
  function updateInspectorRadar(r) {
    const profile=inspectorCapabilityProfile(r), base=state.runs.find(r=>r.id==='#0');
    const color=profile.statuses.includes('fail')?'var(--danger)':r.id==='#11'&&!profile.candidate?'var(--success)':'var(--primary)';
    const block=$('inspectorRadar');block.style.setProperty('--radar-current',color);block.dataset.runId=r.id;
    $('inspectorRadarPassCount').textContent=`${profile.statuses.filter(s=>s==='pass').length}/6 通过`;
    $('inspectorRadarLegendCurrent').textContent=`${r.id} 当前`;
    if(base)$('inspectorRadarBaseline').setAttribute('points',radarPoints(inspectorCapabilityProfile(base).values));
    const axes=[...block.querySelectorAll('[data-radar-axis]')];
    axes.forEach((g,i)=>{
      const status=profile.statuses[i], verdict=status==='pass'?'通过':status==='fail'?'未通过':'待核查';
      g.dataset.status=status;
      const label=`${RADAR_AXES[i][1]} · ${verdict} · ${profile.candidate?'候选尚未采样':profile.metrics[i]} · ${Math.round(profile.values[i]*100)}/100`;
      g.setAttribute('aria-label',label);
    });
    // Render the selected round synchronously: no preview or deferred morph can
    // write stale geometry after the rest of the panel has changed.
    $('inspectorRadarCurrent').setAttribute('points',radarPoints(profile.values));
    axes.forEach((g,i)=>{const p=radarPoint(profile.values[i],i);g.querySelectorAll('circle').forEach(dot=>{dot.setAttribute('cx',p[0].toFixed(2));dot.setAttribute('cy',p[1].toFixed(2));});});
  }

  function renderInspectorPopover() {
    const pop = $('inspectorPanel');
    if (pop.hidden === state.inspectorOpen) pop.hidden = !state.inspectorOpen;
    $('inspectorToggle').setAttribute('aria-expanded', String(state.inspectorOpen));
    if (!state.inspectorOpen) { inspectorRenderedContext=null; return; }
    const r = state.runs.find(r=>r.id===state.selectedRunId) || state.runs[0];
    if (!r) return;
    const lane = state.lanes.find(l=>l.id===r.laneId);
    const context=JSON.stringify({run:r,contract:state.contract,lane,refutation:state.pendingRefutation,act:state.act});
    if(inspectorRenderedContext===context)return;
    inspectorRenderedContext=context;
    const ev = D.evaluateRun(r,state.contract);
    const value = r.isRunning || r.p0Latency == null ? '未采样' : `${r.p0Latency.toFixed(1)} μs`;
    const src = r.sourceRef || {};
    const isOom5 = r.id === '#5' && !r.buildOk;
    $('inspectorPanelContent').innerHTML = `<div class="fp-head"><div><small class="mono">实验 ${r.id} · 波次 ${r.round ?? 0}</small><h2 class="fp-title">${escapeHtml(r.shortLabel || r.title)}</h2></div><button class="text-action-btn" id="closeInsPopBtn">关闭</button></div>
      <p${isOom5 ? ' class="ins-summary-full"' : ''}>${escapeHtml(r.summary || r.title || '')}</p><p class="mono ins-route-line">${r.parentId ? r.parentId+' → '+r.id : '基线'} · ${D.AXIS_META[r.axis]?.name || '基线'}</p>${isOom5 ? '' : `<p class="lane-status">路径状态：${lane?.status==='pruned'?'已剪枝 · 停止后续探索，保留历史记录':lane?.status==='paused'?'已暂停':lane?.status==='archived'?'已归档':lane?.status==='converged'?'已收敛':'可继续核查'}</p>`}
      ${state.pendingRefutation?`<section class="refutation-evidence"><strong>反证 · ${escapeHtml(state.pendingRefutation.sourceTool)}</strong><p>${escapeHtml(state.pendingRefutation.refutedHypothesis)}</p><p>${escapeHtml(state.pendingRefutation.summaryMetrics)}</p><button class="btn" data-action="prune-and-dispatch">剪枝并转向编排</button></section>`:''}
      <div class="ins-reading mono"><strong>${value}</strong>${isOom5 ? `<span class="ins-oom-badge">编译期拦截 · 回退 ${escapeHtml(r.rollbackTo || '#3')}</span>` : `<span>${r.isRunning?'待采样候选':r.buildOk?'历史样本记录':'编译拦截'}</span>`}</div>
      ${isOom5 ? `<p class="mono ins-oom-meta">Ascend 910B2 · Vec UB ${r.vecKB ?? 234} / ${r.scenarioConstraint?.vecBudgetKB ?? 192} KB</p>${buildAscendConstraintFigure(r)}` : `<p class="mono">${r.latencyRangeUs ? 'min–max ['+r.latencyRangeUs.join(', ')+'] μs' : '无耗时包络'}<br>Vec ${r.vecKB ?? '—'} / ${state.contract.vecLimitKB} KB · Workspace ${r.workspaceKB ?? '—'} KB</p>`}
      <div id="inspectorRadarSlot"></div>
      <details><summary>源码与推导依据</summary><pre>${escapeHtml(r.codeSnippet || '未绑定代码片段')}</pre><p>${escapeHtml(JSON.stringify(src))}</p><p>源码锚点为场景声明，尚未验证该版本的索引映射。</p></details>
      <div class="ins-evidence-tools">
        <button class="btn ins-tool-btn" id="inspectPassInspector" type="button">Pass 编译观测&nbsp;↗</button>
        <button class="btn ins-tool-btn" id="inspectPerfLane" type="button" data-tip="打开 Device Perf Lane 核查 ${r.id} 的 24 核组执行时间线">Perf Lane&nbsp;↗</button>
        <button class="btn ins-tool-btn" id="inspectComputeExplorer" type="button" data-tip="打开 Compute Explorer 核查 ${r.id} 的 Graph / Assignment / Pipeline">Compute Explorer&nbsp;↗</button>
      </div>
      <div class="ins-actions-grid">
        ${r.id === '#10' && state.act === 3 ? '<button class="btn" id="inspectGateAlert" type="button">查看报警原因（待核查）</button>' : ''}
        <button class="btn" id="openCandidateFork" type="button">派生分支</button>
        ${lane?`<button class="btn" id="inspectPrune" type="button">${lane.status==='pruned'?'恢复路径':'剪枝路径'}</button>`:''}
      </div>`;
    $('inspectorRadarSlot').replaceWith(createInspectorRadar());
    updateInspectorRadar(r);
    $('closeInsPopBtn').onclick=()=>{state.inspectorOpen=false;syncLandscapeSelection();renderInspectorPopover();};
    if ($('inspectGateAlert')) $('inspectGateAlert').onclick = () => openInterventionCard('ha-gate');
    $('inspectPassInspector').onclick=()=>openSingleToolModal('pass-inspector');
    $('inspectPerfLane').onclick=()=>openSingleToolModal('perf-lane');
    $('inspectComputeExplorer').onclick=()=>openSingleToolModal('compute-explorer');
    $('openCandidateFork').onclick=()=>openForkModal(r.id,r.axis);
    if ($('inspectPrune')) $('inspectPrune').onclick=()=>toggleLanePruning(lane);
  }

  const { compareRunTitle, renderDiffView, renderDiffTip } = createDiffView({ D, $, state, RADAR_AXES, escapeHtml, inspectorCapabilityProfile, openSingleToolModal, radarPoint, radarPoints, saveViewState });

  const { renderGatePlot, renderGateView } = createGateView({ D, $, state, cancelEvolution, compareRunTitle, escapeHtml, nowTs, openGenericModal, renderAll, renderShell, saveViewState, showToast });

  // ---------- Floating Bottom Agent Composer Dock ----------
  function renderComposerDock() {
    $('composerPopover').hidden = false;
    $('composerHistory').hidden = !state.threadOpen;
    $('composerHeaderToggle').setAttribute('aria-expanded',String(state.threadOpen));
    $('composerPopScope').textContent = `${state.selectedRunId} · ${state.contract.version}`;
    $('composerThreadBody').innerHTML = state.threadMessages.map(m=>`<p class="thread-msg"><b>${m.role==='user'?'你':'调优记录'}</b> ${escapeHtml(m.text)}</p>`).join('');
    $('composerChips').innerHTML = state.attachedChips.map(ch=>`<span class="agent-context-chip">${escapeHtml(ch.label)}<button type="button" data-remove-context="${escapeHtml(ch.id)}" aria-label="移除上下文">×</button></span>`).join('');
    updateComposerSendVisual();
  }


  function updateComposerSendVisual() { $('composerSubmitBtn').disabled = !(state.act === 0 && $('codexIntroConversation').hidden) && !$('composerInput').value.trim(); }


  function addComposerChip(chip) {
    if (!state.attachedChips.some((c) => c.id === chip.id)) {
      state.attachedChips.push(chip);
      renderComposerDock();
    }
  }

  function handleComposerSubmit(rawText) {
    const text=rawText.trim();if(!text)return;
    state.threadMessages.push({role:'user',ts:nowTs(),text});
    if(text.includes('剪枝')) executePruneLane('lane-incore','指令止损');
    else if(/预算|约束/.test(text))navigateToContract();
    else {
      const requested=text.match(/#\d+/)?.[0]||state.selectedRunId;
      const axis=/Ring|内存/i.test(text)?'memory':/编排|派发/.test(text)?'dispatch':'incore';
      spawnQuickHypothesisRun(requested,axis,text);
      state.threadMessages.push({role:'agent',ts:nowTs(),text:'已记录分支假设。等待外部编译与设备采样，尚无性能或验收结论。'});
    }
    state.threadOpen=true;renderComposerDock();
  }


  function executePruneLane(laneId, reason) {
    const lane = state.lanes.find((l) => l.id === laneId);
    if (!lane || lane.status === 'pruned') return;
    lane.statusBeforePrune = lane.status;
    lane.status = 'pruned';
    lane.pruneReason = reason;
    state.reflexionRules.unshift({ id: `rx-${Date.now().toString().slice(-3)}`, source: `剪枝 ${lane.name}`, rule: `停止「${lane.name}」（${reason}），释放并发槽位。` });
    state.auditEvents.push({ ts: nowTs(), kind: 'human', title: `◆ 剪枝「${lane.name}」`, detail: `原因：${reason}。` });
    showToast(`已剪枝「${lane.name}」，释放 1 路并发槽位`);
    renderAll();
  }

  function toggleLanePruning(lane) {
    if(lane.status!=='pruned'){executePruneLane(lane.id,'人工核查后止损');return;}
    lane.status=lane.statusBeforePrune||'active';
    state.auditEvents.push({ts:nowTs(),kind:'human',title:`恢复「${lane.name}」`,detail:'恢复后续探索，保留历史剪枝记录。'});
    showToast(`已恢复「${lane.name}」`);renderAll();
  }

  function ensureDispatchLaneRunning() {
    let lane = state.lanes.find((l) => l.id === 'lane-dispatch');
    if (!lane) {
      lane = { ...D.BASE_LANES.find((l) => l.id === 'lane-dispatch'), status: 'running', budgetMode: 'boost' };
      state.lanes.push(lane);
    } else {
      lane.status = 'running';
      lane.budgetMode = 'boost';
    }
    if (!state.humanAnchors.some((a) => a.id === 'ha-refute')) {
      state.humanAnchors.push({ id: 'ha-refute', x: 6.52, laneId: 'lane-dispatch', nearRunId: '#10', shortLabel: '反证转编排', detail: '剪枝停滞路径并转向编排与分核派发。', ts: nowTs() });
    }
    if (!state.runs.some(r=>r.id==='#10')) {
      state.runs.push({...D.BASE_RUNS.find(r=>r.id==='#10'),isRunning:false});
      state.act=Math.max(3,state.act);
      showToast('已载入 #10 历史回放记录，当前未触发设备执行');
    }
  }


  function spawnQuickHypothesisRun(sourceRunId, axis, hyp) {
    if (state.runs.length >= state.contract.maxRuns) {showToast('实验预算已用尽，请先调整预算');return;}
    const src=state.runs.find(r=>r.id===sourceRunId)||getIncumbentBestRun()||state.runs[0];
    const seq=state.nextSeq++, id=`#${seq}`, laneId=({incore:'lane-fork',memory:'lane-memory',dispatch:'lane-dispatch',host:'lane-host'})[axis]||`lane-custom-${seq}`;
    const existingLane=state.lanes.find(l=>l.id===laneId);
    if(existingLane)existingLane.status='running';
    else state.lanes.push({id:laneId,name:D.BASE_LANES.find(l=>l.id===laneId)?.name||`${D.AXIS_META[axis]?.name || '定向'} Fork`,axis,status:'running',hypothesis:hyp});
    state.runs.push({id,seq,round:Math.max(...state.runs.map(r=>r.round??0))+1,parentId:src.id,laneId,axis,shortLabel:hyp,title:hyp,summary:`从 ${src.id} 派生，等待编译与设备采样。`,isRunning:true,isCustom:true,evidenceGrade:'candidate',p0Latency:null,latencyRangeUs:null,vecKB:null,workspaceKB:null,buildOk:true,testsOk:true,x:src.x+1});
    state.selectedRunId=id;state.bullseyeFocusId=id;state.activeView='canvas';state.inspectorOpen=true;
    state.auditEvents.push({ts:nowTs(),kind:'human',title:`派生 ${id}`,detail:'待验证候选；尚未连接设备执行。'});
    showToast(`已从 ${src.id} 派生 ${id}，等待采样`);renderAll();
  }


  function closeContractChangeCard() {
    const bd = $('contractChangeBackdrop');
    if (bd) bd.hidden = true;
    state.activeContractTransition = null;
  }

  function getCanonicalV1V3Transition() {
    const found = state.contractTransitions.find((t) => t.isCanonicalV1V3);
    if (found) return found;
    return {
      id: 'tr-v1-v3',
      fromVersion: 'v1',
      toVersion: 'v3',
      contextLabel: '#10 后生效',
      isCanonicalV1V3: true,
      before: cloneContract(D.INITIAL_CONTRACT_V1),
      after: cloneContract({ ...D.INITIAL_CONTRACT_V1, ...D.CONTRACT_V2_PATCH }),
    };
  }

  function buildContractShiftSvg(tr) {
    const W = 396, H = 82;
    const defs = contractHatch('ccShiftHatch');
    const isLight = state.theme === 'light';
    const dotStroke = isLight ? '#ffffff' : '#181818';
    const isCanon = Boolean(tr.isCanonicalV1V3);
    const b = tr.before || D.INITIAL_CONTRACT_V1;
    const a = tr.after || state.contract;

    // Mode 1: Generalization redline shift (canonical v1->v3 or any p1MaxRegressionPct change)
    if (isCanon || a.p1MaxRegressionPct !== b.p1MaxRegressionPct) {
      const ax = (pct) => 18 + ((Math.max(-2, Math.min(8, pct)) + 2) / 10) * 360;
      const newPct = isCanon ? 2.0 : a.p1MaxRegressionPct;
      const oldPct = isCanon ? 6.0 : Math.min(8, Math.max(-2, b.p1MaxRegressionPct));
      const newX = ax(newPct);
      const oldX = ax(oldPct);
      const tightening = newPct <= oldPct;
      const wallInk = tightening ? 'var(--ss-anomaly)' : 'var(--ss-pass)';
      const arrowFrom = tightening ? oldX - 4 : oldX + 4;
      const arrowTo = tightening ? newX + 6 : newX - 6;
      const arrowMid = (arrowFrom + arrowTo) / 2;
      const arrowHead = tightening
        ? `M${(arrowTo - 4.5).toFixed(1)},20 L${(arrowTo + 1.5).toFixed(1)},16.8 L${(arrowTo + 1.5).toFixed(1)},23.2 Z`
        : `M${(arrowTo + 4.5).toFixed(1)},20 L${(arrowTo - 1.5).toFixed(1)},16.8 L${(arrowTo - 1.5).toFixed(1)},23.2 Z`;

      const oldLabel = isCanon ? 'v1 边界观察' : `${tr.fromVersion} ≤+${oldPct.toFixed(1)}%`;
      const newLabel = `${tr.toVersion} ≤+${newPct.toFixed(1)}%`;
      const shiftWord = tightening ? '← 收紧' : '放宽 →';
      const oldAnchor = oldX > 316 ? 'end' : 'start';
      const oldLblX = oldAnchor === 'end' ? oldX - 5 : oldX + 4;
      const newAnchor = newX < 92 ? 'start' : 'end';
      const newLblX = newAnchor === 'end' ? newX - 5 : newX + 5;

      // v59: #11 是 Act 4 历史结果；Act<4 不画未来点，避免回退时也看到 Fork 成功。
      const markers = [
        ...(state.act >= 4 ? [{ id: '#11', pct: -1.8, lblX: 22, anchor: 'start' }] : []),
        { id: '#7', pct: 4.2, lblX: 236, anchor: 'end' },
        { id: '#10', pct: 5.5, lblX: 300, anchor: 'end' },
      ];
      const ticks = [-2, 0, 2, 4, 6, 8];

      return `<svg class="cc-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="防回退红线从 ${tr.fromVersion} 变更至 ${tr.toVersion}">
        ${defs}
        <rect x="18" y="26" width="${Math.max(0, newX - 18).toFixed(2)}" height="30" rx="2" fill="url(#ccShiftHatch)"/>
        <line x1="18" y1="39" x2="378" y2="39" stroke="var(--ss-divider)" stroke-width="1"/>
        <line x1="${ax(0).toFixed(1)}" y1="26" x2="${ax(0).toFixed(1)}" y2="56" stroke="var(--ss-grid-line)" stroke-width="1" stroke-dasharray="2 3"/>
        <line x1="${oldX.toFixed(1)}" y1="22" x2="${oldX.toFixed(1)}" y2="58" stroke="var(--ss-text-muted)" stroke-width="1.2" stroke-dasharray="3 3"/>
        <line x1="${newX.toFixed(1)}" y1="18" x2="${newX.toFixed(1)}" y2="60" stroke="${wallInk}" stroke-width="2"/>
        ${Math.abs(oldX - newX) > 18 ? `
          <line x1="${arrowFrom.toFixed(1)}" y1="20" x2="${arrowTo.toFixed(1)}" y2="20" stroke="${wallInk}" stroke-width="1.25"/>
          <path d="${arrowHead}" fill="${wallInk}"/>
          <text x="${arrowMid.toFixed(1)}" y="12" text-anchor="middle" fill="${wallInk}" font-size="10" font-weight="600" class="cc-lbl-cn">${shiftWord}</text>
        ` : ''}
        <text x="${newLblX.toFixed(1)}" y="12" text-anchor="${newAnchor}" fill="${wallInk}" font-size="10" font-weight="600">${newLabel}</text>
        <text x="${oldLblX.toFixed(1)}" y="12" text-anchor="${oldAnchor}" fill="var(--ss-text-muted)" font-size="10" class="cc-lbl-cn">${oldLabel}</text>
        ${markers.map((m) => {
          const mx = ax(m.pct);
          const ok = m.pct <= newPct;
          const ink = ok ? 'var(--ss-pass)' : 'var(--ss-anomaly)';
          const sign = m.pct > 0 ? '+' : '';
          return `<g>
            <circle cx="${mx.toFixed(1)}" cy="39" r="4.2" fill="${ink}" stroke="${dotStroke}" stroke-width="1.5"/>
            <text x="${m.lblX.toFixed(1)}" y="53.5" text-anchor="${m.anchor}" fill="${ink}" font-size="9.5" font-weight="600">${m.id} ${sign}${m.pct.toFixed(1)}%</text>
          </g>`;
        }).join('')}
        <line x1="18" y1="62" x2="378" y2="62" stroke="var(--ss-divider)" stroke-width="1"/>
        ${ticks.map((t) => {
          const tx = ax(t);
          const isNewTick = Math.abs(t - newPct) < 0.05;
          const lbl = t > 0 ? `+${t}%` : `${t}%`;
          return `<line x1="${tx.toFixed(1)}" y1="62" x2="${tx.toFixed(1)}" y2="66" stroke="${isNewTick ? wallInk : 'var(--ss-divider)'}" stroke-width="${isNewTick ? 1.4 : 1}"/>
            <text x="${tx.toFixed(1)}" y="77" text-anchor="middle" fill="${isNewTick ? wallInk : 'var(--ss-text-muted)'}" font-size="9.5" font-weight="${isNewTick ? 600 : 400}">${lbl}</text>`;
        }).join('')}
      </svg>`;
    }

    // Mode 2: Performance target shift (500 -> 0 μs)
    if (a.p0TargetLatencyUs !== b.p0TargetLatencyUs) {
      const px = (us) => 18 + ((500 - Math.max(0, Math.min(500, us))) / 500) * 360;
      const oldX = px(b.p0TargetLatencyUs);
      const newX = px(a.p0TargetLatencyUs);
      const tightening = a.p0TargetLatencyUs < b.p0TargetLatencyUs;
      const wallInk = tightening ? 'var(--ss-anomaly)' : 'var(--ss-pass)';
      const arrowFrom = tightening ? oldX + 4 : oldX - 4;
      const arrowTo = tightening ? newX - 6 : newX + 6;
      const arrowMid = (arrowFrom + arrowTo) / 2;
      const arrowHead = tightening
        ? `M${(arrowTo + 4.5).toFixed(1)},20 L${(arrowTo - 1.5).toFixed(1)},16.8 L${(arrowTo - 1.5).toFixed(1)},23.2 Z`
        : `M${(arrowTo - 4.5).toFixed(1)},20 L${(arrowTo + 1.5).toFixed(1)},16.8 L${(arrowTo + 1.5).toFixed(1)},23.2 Z`;
      const runs = [
        { id: '#0', us: 482.0, anchor: 'start' },
        { id: '#3', us: 398.0, anchor: 'middle' },
        { id: '#11', us: 214.0, anchor: 'end' },
        { id: '#10', us: 206.1, anchor: 'start' },
      ];
      return `<svg class="cc-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="主目标耗时从 ${b.p0TargetLatencyUs}μs 变更至 ${a.p0TargetLatencyUs}μs">
        ${defs}
        <rect x="${newX.toFixed(2)}" y="26" width="${Math.max(0, 378 - newX).toFixed(2)}" height="30" rx="2" fill="url(#ccShiftHatch)"/>
        <line x1="18" y1="39" x2="378" y2="39" stroke="var(--ss-divider)" stroke-width="1"/>
        <line x1="${oldX.toFixed(1)}" y1="22" x2="${oldX.toFixed(1)}" y2="58" stroke="var(--ss-text-muted)" stroke-width="1.2" stroke-dasharray="3 3"/>
        <line x1="${newX.toFixed(1)}" y1="18" x2="${newX.toFixed(1)}" y2="60" stroke="${wallInk}" stroke-width="2"/>
        ${Math.abs(oldX - newX) > 16 ? `
          <line x1="${arrowFrom.toFixed(1)}" y1="20" x2="${arrowTo.toFixed(1)}" y2="20" stroke="${wallInk}" stroke-width="1.25"/>
          <path d="${arrowHead}" fill="${wallInk}"/>
          <text x="${arrowMid.toFixed(1)}" y="12" text-anchor="middle" fill="${wallInk}" font-size="10" font-weight="600" class="cc-lbl-cn">${tightening ? '收紧 →' : '← 放宽'}</text>
        ` : ''}
        <text x="${(oldX - 4).toFixed(1)}" y="12" text-anchor="end" fill="var(--ss-text-muted)" font-size="10">${tr.fromVersion} ${b.p0TargetLatencyUs}μs</text>
        <text x="${(newX + 4).toFixed(1)}" y="12" text-anchor="start" fill="${wallInk}" font-size="10" font-weight="600">${tr.toVersion} ≤${a.p0TargetLatencyUs}μs</text>
        ${runs.map((r) => {
          const rx = px(r.us);
          const ok = r.us <= a.p0TargetLatencyUs;
          const ink = ok ? 'var(--ss-pass)' : 'var(--ss-text-secondary)';
          return `<circle cx="${rx.toFixed(1)}" cy="39" r="3.8" fill="${ink}" stroke="${dotStroke}" stroke-width="1.4"/>
            <text x="${rx.toFixed(1)}" y="53.5" text-anchor="${r.anchor}" fill="${ink}" font-size="9.5" font-weight="600">${r.id}</text>`;
        }).join('')}
        <line x1="18" y1="62" x2="378" y2="62" stroke="var(--ss-divider)" stroke-width="1"/>
        ${[500, 400, 300, 200, 100, 0].map((v) => {
          const tx = px(v);
          return `<line x1="${tx.toFixed(1)}" y1="62" x2="${tx.toFixed(1)}" y2="66" stroke="var(--ss-divider)" stroke-width="1"/>
            <text x="${tx.toFixed(1)}" y="77" text-anchor="middle" fill="var(--ss-text-muted)" font-size="9.5">${v}μs</text>`;
        }).join('')}
      </svg>`;
    }

    // Mode 3: Budget / worker shift bar
    const maxCap = Math.max(40, b.maxRuns, a.maxRuns);
    const bx = (n) => 18 + (Math.min(maxCap, n) / maxCap) * 360;
    const oldX = bx(b.maxRuns), newX = bx(a.maxRuns);
    return `<svg class="cc-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="实验预算变更">
      ${defs}
      <rect x="18" y="28" width="${Math.max(0, newX - 18).toFixed(2)}" height="24" rx="3" fill="url(#ccShiftHatch)"/>
      <line x1="${oldX.toFixed(1)}" y1="22" x2="${oldX.toFixed(1)}" y2="56" stroke="var(--ss-text-muted)" stroke-width="1.2" stroke-dasharray="3 3"/>
      <line x1="${newX.toFixed(1)}" y1="20" x2="${newX.toFixed(1)}" y2="58" stroke="var(--ss-pass)" stroke-width="2"/>
      <text x="${oldX.toFixed(1)}" y="13" text-anchor="end" fill="var(--ss-text-muted)" font-size="10">${tr.fromVersion} ${b.maxRuns} 轮</text>
      <text x="${(newX + 5).toFixed(1)}" y="13" text-anchor="start" fill="var(--ss-pass)" font-size="10" font-weight="600">${tr.toVersion} ${a.maxRuns} 轮</text>
      <line x1="18" y1="62" x2="378" y2="62" stroke="var(--ss-divider)" stroke-width="1"/>
      <text x="18" y="77" text-anchor="start" fill="var(--ss-text-muted)" font-size="9.5">0 轮</text>
      <text x="378" y="77" text-anchor="end" fill="var(--ss-text-muted)" font-size="9.5">${maxCap} 轮</text>
    </svg>`;
  }

  function renderContractChangeCard(transition) {
    const tr = transition || getCanonicalV1V3Transition();
    state.activeContractTransition = tr;
    const card = $('contractChangeCard');
    if (!card) return;

    const isCanon = Boolean(tr.isCanonicalV1V3);
    const b = tr.before || D.INITIAL_CONTRACT_V1;
    const a = tr.after || state.contract;

    // Block 1 metadata
    let blockTitle = '4. 泛化 · 防回退红线收紧';
    let shiftReadout = `无硬拦截 → <strong>≤ +2.0%</strong>`;
    let scopeChips = ['[1, 128] 小 Shape', '+64 尾块', '升级为 v3 硬门禁'];

    if (!isCanon) {
      if (a.p1MaxRegressionPct !== b.p1MaxRegressionPct) {
        const tight = a.p1MaxRegressionPct < b.p1MaxRegressionPct;
        blockTitle = tight ? '4. 泛化 · 防回退红线收紧' : '4. 泛化 · 防回退红线放宽';
        shiftReadout = `≤ +${b.p1MaxRegressionPct.toFixed(1)}% → <strong class="${tight ? '' : 'is-pass'}">≤ +${a.p1MaxRegressionPct.toFixed(1)}%</strong>`;
        scopeChips = ['[1, 128] 小 Shape', '+64 尾块', `主目标 ≤${a.p0TargetLatencyUs} μs`];
      } else if (a.p0TargetLatencyUs !== b.p0TargetLatencyUs) {
        const tight = a.p0TargetLatencyUs < b.p0TargetLatencyUs;
        blockTitle = tight ? '5. 性能 · 主目标耗时收紧' : '5. 性能 · 主目标耗时放宽';
        shiftReadout = `≤ ${b.p0TargetLatencyUs} μs → <strong class="${tight ? '' : 'is-pass'}">≤ ${a.p0TargetLatencyUs} μs</strong>`;
        scopeChips = ['[32, 4096] 主 Shape', 'device_wall_us', `泛化 ≤+${a.p1MaxRegressionPct.toFixed(1)}%`];
      } else {
        blockTitle = '预算与并发 · 探索配额调整';
        shiftReadout = `${b.maxRuns} 轮/${b.maxWorkers} 路 → <strong class="is-pass">${a.maxRuns} 轮/${a.maxWorkers} 路</strong>`;
        scopeChips = [`目标 ≤${a.p0TargetLatencyUs} μs`, `泛化 ≤+${a.p1MaxRegressionPct.toFixed(1)}%`, '即时生效'];
      }
    }

    // Block 2 retroactive impact rows
    let impactRows = [];
    if (isCanon) {
      impactRows = [
        { runId: '#10', latency: '206.1 μs', beforeTag: 'v1 达标', afterTag: 'v3 失效', afterFail: true, reason: '+5.5% 越界' },
        { runId: '#7', latency: '422.0 μs', beforeTag: 'v1 合规', afterTag: 'v3 失效', afterFail: true, reason: '尾块超限' },
      ];
    } else {
      const eligible = (ev) => Object.entries(ev.dims).every(([k, v]) => v === 'pass' || (k !== 'performance' && v === 'warn'));
      impactRows = state.runs
        .filter((r) => !r.isRunning && r.p0Latency != null)
        .map((r) => {
          const evB = D.evaluateRun(r, b);
          const evA = D.evaluateRun(r, a);
          const okB = eligible(evB);
          const okA = eligible(evA);
          if (okB === okA) return null;
          return {
            runId: r.id,
            latency: `${r.p0Latency.toFixed(1)} μs`,
            beforeTag: `${tr.fromVersion} ${okB ? '达标' : '失效'}`,
            afterTag: `${tr.toVersion} ${okA ? '合规' : '失效'}`,
            afterFail: !okA,
            reason: okA ? '恢复合规' : (r.p0Latency > a.p0TargetLatencyUs ? '耗时超限' : '泛化越界'),
          };
        })
        .filter(Boolean);
    }

    const impactCountText = impactRows.length
      ? `${impactRows.length} 轮${impactRows.every((r) => r.afterFail) ? '失效' : '状态变化'}`
      : '0 轮状态变化';

    // Block 3 footer
    // v59: 拟议态不显示 #11 成功；Fork 未拍板前只说明其为 Act 4 历史结果。
    const isProposed = state.act === 3 && state.story.gate.choice !== 'tighten-v3';
    const forkDone = state.act >= 4 || state.story.fork.choice === 'fork-fastpath';
    const footerLeftHtml = isProposed
      ? `<span class="cc-ctx mono">待确认 · 当前仍为 v1</span>`
      : isCanon
        ? (forkDone
          ? `<button type="button" class="cc-causal-btn" data-cc-run="#11" data-tip="定位并核查 #11 采纳实验">
              <span>后续触发：</span><span class="cc-causal-diamond">◆</span><span>Fork 快路径 →</span><strong class="mono">#11</strong><span class="cc-causal-pass">(6/6 通过)</span>
            </button>`
          : `<span class="cc-ctx mono">v3 已生效 · 待选恢复方案</span>`)
        : `<span class="cc-ctx mono">${tr.toVersion} 已生效 · 已重判历史实验</span>`;

    card.innerHTML = `
      <header class="cc-head">
        <div class="cc-head-left">
          <h2 class="cc-title" id="ccCardTitle">约束变更</h2>
          <span class="cc-ver-pill mono">${tr.fromVersion} → ${tr.toVersion}</span>
          <span class="cc-ctx">${isProposed ? '待确认' : tr.contextLabel}</span>
        </div>
        <button type="button" class="cc-close" id="closeContractChangeBtn" aria-label="关闭约束变更卡片" data-tip="关闭约束变更卡片 (Esc)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>
        </button>
      </header>

      <div class="cc-block">
        <div class="cc-block-head">
          <span class="cc-block-title">${blockTitle}</span>
          <span class="cc-shift-readout mono">${shiftReadout}</span>
        </div>
        <div class="cc-svg-wrap">${buildContractShiftSvg(tr)}</div>
        <div class="cc-scope-chips">
          ${scopeChips.map((chip) => `<span class="cc-scope-chip mono">${chip}</span>`).join('')}
        </div>
      </div>

      <div class="cc-block">
        <div class="cc-impact-head">
          <span class="cc-block-title">回溯重判</span>
          <span class="cc-impact-count mono ${impactRows.length ? '' : 'is-neutral'}">${impactCountText}</span>
        </div>
        ${impactRows.length
          ? `<div class="cc-impact-list">
              ${impactRows.map((row) => `
                <button type="button" class="cc-impact-row" data-cc-run="${row.runId}" data-tip="点击在右侧检查器核查 ${row.runId}">
                  <span class="cc-run-id mono"><i class="cc-run-dot ${row.afterFail ? '' : 'is-pass'}" aria-hidden="true"></i>${row.runId}</span>
                  <span class="cc-run-lat mono">${row.latency}</span>
                  <span class="cc-flip-group">
                    <span class="cc-state-tag is-before">${row.beforeTag}</span>
                    <span class="cc-flip-arrow" aria-hidden="true">→</span>
                    <span class="cc-state-tag ${row.afterFail ? 'is-fail' : 'is-pass'}">${row.afterTag}</span>
                  </span>
                  <span class="cc-impact-reason mono ${row.afterFail ? '' : 'is-pass'}">${row.reason}</span>
                </button>
              `).join('')}
            </div>`
          : `<div class="cc-impact-empty">已有实验判定无变化。</div>`}
      </div>

      <footer class="cc-foot">
        ${footerLeftHtml}
        <button type="button" class="cc-ledger-link" id="ccOpenFullLedgerBtn" data-tip="切换至完整契约版本演进与历史审计流水">完整流水 ↗</button>
      </footer>
    `;

    const closeBtn = $('closeContractChangeBtn');
    if (closeBtn) closeBtn.onclick = closeContractChangeCard;

    card.querySelectorAll('[data-cc-run]').forEach((btn) => {
      btn.onclick = () => {
        const runId = btn.dataset.ccRun;
        const target = state.runs.find((r) => r.id === runId);
        closeContractChangeCard();
        if (target) selectStageRun(target);
      };
    });

    const ledgerBtn = $('ccOpenFullLedgerBtn');
    if (ledgerBtn) {
      ledgerBtn.onclick = () => {
        closeContractChangeCard();
        openAuditDrawer();
      };
    }
  }

  function openContractChangeCard(transition) {
    cancelEvolution();
    renderContractChangeCard(transition || getCanonicalV1V3Transition());
    const bd = $('contractChangeBackdrop');
    if (bd) bd.hidden = false;
  }

  const interventionPreview=createInterventionPreview({
    card:$('interventionCard'),render:renderInterventionCard,close:closeInterventionCard
  });
  function closeInterventionCard() {
    interventionPreview.reset();
    const bd = $('interventionBackdrop');
    if (bd) bd.hidden = true;
    state.activeInterventionId = null;
  }

  function buildInterventionSvg(id) {
    // 同时接受画布紫节点 id（ha-refute / ha-gate / ha-fork）与内部 key（refute / gate / fork）。
    const key = IV_TO_STORY[id] || (['refute', 'gate', 'fork'].includes(id) ? id : 'refute');
    const W = 396, H = 72;
    const isLight = state.theme === 'light';
    const boxFill = isLight ? '#f8fafc' : '#141519';
    const emFill = isLight ? 'rgba(16, 185, 129, 0.10)' : 'rgba(50, 196, 141, 0.12)';
    const emStroke = isLight ? 'rgba(5, 150, 105, 0.45)' : 'rgba(50, 196, 141, 0.48)';
    const anomStroke = isLight ? 'rgba(253, 86, 68, 0.44)' : 'rgba(253, 86, 68, 0.46)';

    if (key === 'refute') {
      // #9 2.46× 为已采集；#10 1.08× 是后续历史记录，不作为批准前的新测或硬目标证据。
      const leftH = [35, 34, 36, 33, 35, 34, 35, 33, 36, 34, 35, 34, 14, 15, 13, 15, 14, 14, 15, 13, 14, 15, 14, 13];
      const rightH = [20, 21, 20, 19, 21, 20, 20, 19, 21, 20, 20, 21, 20, 19, 21, 20, 20, 21, 19, 20, 21, 20, 20, 19];
      const baseY = 56;
      const leftBars = leftH.map((h, i) => {
        const x = (12 + i * 5.8).toFixed(1);
        const y = (baseY - h).toFixed(1);
        const fill = i < 12 ? 'var(--ss-anomaly)' : 'var(--ss-text-muted)';
        const op = i < 12 ? '0.86' : '0.48';
        return `<rect x="${x}" y="${y}" width="4.2" height="${h}" rx="1" fill="${fill}" opacity="${op}"/>`;
      }).join('');
      const rightBars = rightH.map((h, i) => {
        const x = (244 + i * 5.8).toFixed(1);
        const y = (baseY - h).toFixed(1);
        return `<rect x="${x}" y="${y}" width="4.2" height="${h}" rx="1" fill="var(--ss-text-muted)" opacity="0.34" stroke="var(--ss-text-secondary)" stroke-width="0.6" stroke-dasharray="2 2"/>`;
      }).join('');

      return `<svg class="iv-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="24 核组负载对比：#9 核极差 2.46 倍，转向 24 核错峰编排">
        <text x="12" y="12" text-anchor="start" fill="var(--ss-anomaly)" font-size="10" font-weight="600">#9 · 核极差 2.46×</text>
        <text x="384" y="12" text-anchor="end" fill="var(--ss-text-secondary)" font-size="9.5" font-weight="600">${state.story.refute.choice === 'prune-dispatch' || state.act >= 3 ? '#10 · 核极差 1.08×' : '目标 · 核间均衡'}</text>
        ${leftBars}
        <line x1="10" y1="${baseY}" x2="152" y2="${baseY}" stroke="var(--ss-divider)" stroke-width="1"/>
        <text x="45" y="68" text-anchor="middle" fill="var(--ss-text-muted)" font-size="8.5">CG 0–11</text>
        <text x="117" y="68" text-anchor="middle" fill="var(--ss-text-muted)" font-size="8.5">CG 12–23</text>
        <text x="198" y="29" text-anchor="middle" fill="var(--intervention-ink)" font-size="9.5" font-weight="600" class="cc-lbl-cn">24 核错峰编排</text>
        <line x1="164" y1="39" x2="225" y2="39" stroke="var(--intervention-ink)" stroke-width="1.6"/>
        <path d="M232,39 L224,35.2 L224,42.8 Z" fill="var(--intervention-ink)"/>
        ${rightBars}
        <line x1="242" y1="${baseY}" x2="384" y2="${baseY}" stroke="var(--ss-divider)" stroke-width="1"/>
        <text x="313" y="68" text-anchor="middle" fill="var(--ss-text-muted)" font-size="8.5" class="cc-lbl-cn">${state.story.refute.choice === 'prune-dispatch' || state.act >= 3 ? '#10 错峰后' : '预期均衡'}</text>
      </svg>`;
    }

    if (key === 'gate') {
      // 当前 v1 ≤+10% 有效；v3 ≤+2.0% 只是拟议红线，批准前不得称 #10 失效。
      const applied = state.story.gate.choice === 'tighten-v3';
      const bars = [
        { label: '[1,128]', pct: 5.5, x: 12, warn: true },
        { label: '+64 尾块', pct: 4.8, x: 106, warn: true },
        { label: 'v1 ≤+10%', pct: 10, x: 200, warn: false },
        { label: 'v3 ≤+2%', pct: 2, x: 294, warn: false },
      ];
      const inner = bars.map((b) => {
        const h = Math.round(b.pct / 10 * 36);
        const ink = b.warn ? 'var(--ss-anomaly)' : 'var(--ss-text-secondary)';
        return `<rect x="${b.x}" y="${(48 - h).toFixed(1)}" width="42" height="${h}" rx="2" fill="${ink}" opacity="${b.warn ? '0.86' : '0.42'}"/>
          <text x="${b.x + 21}" y="${(44 - h).toFixed(1)}" text-anchor="middle" fill="${ink}" font-size="10" font-weight="600">+${b.pct.toFixed(1)}%</text>
          <text x="${b.x + 21}" y="68" text-anchor="middle" fill="var(--ss-text-muted)" font-size="8.5" class="cc-lbl-cn">${b.label}</text>`;
      }).join('');
      const v1Y = (48 - 36).toFixed(1), v3Y = (48 - Math.round(2 / 10 * 36)).toFixed(1);
      return `<svg class="iv-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="边界退化实测：小 Shape +5.5%，尾块 +4.8%，v1 门禁 10%，v3 门禁 2%">
        <text x="12" y="11" text-anchor="start" fill="var(--ss-text-secondary)" font-size="10">边界退化实测</text>
        <text x="384" y="11" text-anchor="end" fill="${applied ? 'var(--ss-anomaly)' : 'var(--ss-text-secondary)'}" font-size="9.5" font-weight="600">${applied ? 'v3 已生效 (≤+2%)' : '建议收紧至 v3'}</text>
        <line x1="8" y1="${v1Y}" x2="388" y2="${v1Y}" stroke="var(--ss-pass)" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="8" y1="${v3Y}" x2="388" y2="${v3Y}" stroke="${applied ? 'var(--ss-anomaly)' : 'var(--ss-text-muted)'}" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="8" y1="48" x2="388" y2="48" stroke="var(--ss-divider)" stroke-width="1"/>
        ${inner}
      </svg>`;
    }

    // fork: #10 -> 拟定 #11 分支；#11 只在 Act 4 作为历史结果出现。
    return `<svg class="iv-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="#10 路线分岔：大 Shape 保留 24 核错峰，小 Shape 启用直通快路径与 Ring 复用">
      <rect x="6" y="18" width="122" height="36" rx="6" fill="${boxFill}" stroke="${anomStroke}" stroke-width="1.1"/>
      <text x="16" y="33" fill="var(--ss-text)" font-size="10" font-weight="600">#10 · 206.1 μs</text>
      <text x="16" y="47" fill="var(--ss-anomaly)" font-size="9.5" font-weight="600">${state.story.gate.choice === 'tighten-v3' ? 'v3 失效 (+5.5%)' : '小 Shape +5.5%'}</text>

      <line x1="128" y1="36" x2="147" y2="36" stroke="var(--intervention-ink)" stroke-width="1.4"/>
      <path d="M153,30 L159,36 L153,42 L147,36 Z" fill="var(--intervention-ink)"/>

      <path d="M159,36 C169,36 170,18 180,18" fill="none" stroke="var(--ss-text-muted)" stroke-width="1.25"/>
      <path d="M184,18 L178,15 L178,21 Z" fill="var(--ss-text-muted)"/>
      <rect x="186" y="6" width="204" height="24" rx="5" fill="${boxFill}" stroke="var(--ss-divider)" stroke-width="1"/>
      <text x="196" y="21.5" fill="var(--ss-text-secondary)" font-size="9.5" class="cc-lbl-cn">大 Shape → 保留 24 核错峰</text>

      <path d="M159,36 C169,36 170,54 180,54" fill="none" stroke="var(--ss-pass)" stroke-width="1.5"/>
      <path d="M184,54 L178,51 L178,57 Z" fill="var(--ss-pass)"/>
      <rect x="186" y="42" width="204" height="24" rx="5" fill="${emFill}" stroke="${emStroke}" stroke-width="1.1"/>
      <text x="196" y="57.5" fill="var(--ss-pass)" font-size="9.5" font-weight="600" class="cc-lbl-cn">t_dim ≤ 4 → 直通快路径 + Ring 复用</text>
    </svg>`;
  }

  // Shared 16-unit glyphs for staggered scheduling, a locked gate and a fork.
  const interventionIcons = {
    refute: 'M2 3h6v2H2z M8 7h6v2H8z M4 11h7v2H4z',
    gate: 'M5 7V5a3 3 0 0 1 6 0v2 M4 7h8q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V8q0-1 1-1Z M8 10v1.5',
    fork: 'M8 14v-3C8 7 3 9 3 4V2 M1 4l2-2 2 2 M8 11c0-4 5-2 5-7V2 M11 4l2-2 2 2'
  };
  function interventionIcon(key) {
    return `<svg class="iv-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="${interventionIcons[key]}" fill="none" stroke="#000" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function interventionTag(mark,id,text) {
    const key=IV_TO_STORY[id];
    const group=svgEl('g',{},mark);
    const pad=8, gap=4, height=26;
    const rect=svgEl('rect',{y:-height/2,height,rx:height/2,class:'intervention-pill'},group);
    group.insertAdjacentHTML('beforeend',interventionIcon(key));
    const icon=group.querySelector('svg');
    const size=icon.width.baseVal.value;
    icon.setAttribute('x',pad);
    icon.setAttribute('y',-size/2);
    const label=stageText(group,pad+size+gap,0,text,{class:'intervention-label','font-size':12,'font-family':'inherit'});
    const width=Math.ceil(pad*2+size+gap+label.getComputedTextLength());
    rect.setAttribute('width',width);
    interventionPreview.bind(mark,id);
    return {width,height,place(x,y){
      group.setAttribute('transform',`translate(${x-width/2} ${y})`);
    }};
  }

  // 聚焦介入卡：未确认时提供选择，确认后仅展示证据与结论。
  // 所有选项都写入 state.story；打开卡片或查看原因都不写 choice。
  function renderInterventionCard(id) {
    const key = IV_TO_STORY[id] || (['refute', 'gate', 'fork'].includes(id) ? id : 'refute');
    state.activeInterventionId = key;
    const card = $('interventionCard');
    if (!card) return;
    const { viewed, choice: chosen } = state.story[key];
    const hasDispatch = chosen === 'prune-dispatch' || state.act >= 3;
    const m = {
      refute: {
        pill: '反证转编排', ctx: '#9 → #10',
        title: '单核调优停滞', readout: '#9 核极差 2.46×',
        chips: hasDispatch ? ['3 轮停滞 ~395 μs', '核极差 2.46× → 1.08×'] : ['3 轮停滞 ~395 μs', '核极差 2.46×'],
        reason: chosen === 'prune-dispatch'
          ? '连续 3 轮单核优化停在 395 μs，核间极差 2.46×。已剪枝单核路线，改为 24 核错峰编排。'
          : '连续 3 轮单核优化停在 395 μs，瓶颈在 24 核负载失衡（极差 2.46×），建议转向核间编排。',
        options: [
          { id: 'keep-incore', num: '1', title: '继续单核微调', meta: '保持现状' },
          { id: 'prune-dispatch', num: '2', title: '转向 24 核错峰编排', meta: '推荐' },
        ],
      },
      gate: {
        pill: '收紧门禁',
        ctx: chosen === 'tighten-v3' ? '#10 · v3 生效' : chosen === 'ship-v1' ? '#10 · v1 放行' : '#10 · v1',
        title: '边界退化告警', readout: '[1,128] +5.5% · 尾块 +4.8%',
        chips: [chosen === 'tighten-v3' ? 'v3 ≤ +2.0%' : 'v1 ≤ +10%', '[1,128] +5.5%', '+64 尾块 +4.8%'],
        reason: chosen === 'tighten-v3'
          ? '#10 主场景达标，但小 Shape 退化 +5.5%。已将泛化门禁收紧至 +2.0%，回溯标为失效。'
          : '#10 主场景 206.1 μs 达标，但小 Shape 退化 +5.5%、尾块 +4.8%，超出常规预期。',
        options: [
          { id: 'ship-v1', num: '1', title: '按 v1 放行 #10', meta: '保留风险' },
          { id: 'tighten-v3', num: '2', title: '收紧至 v3 门禁 (≤+2%)', meta: '推荐' },
        ],
      },
      fork: {
        pill: '路线分岔', ctx: '#10 → #11',
        title: 'v3 失效，需选恢复路线', readout: '保留 24 核或回退基线',
        chips: ['保留 24 核收益', '新增快路径分支'],
        reason: chosen === 'fork-fastpath'
          ? '#10 因小 Shape 退化失效。已保留 24 核错峰收益，为小 Shape 派生直通快路径，由 Agent 自动验证。'
          : 'v3 生效后 #10 失效。可回退 #3/#9 保守重搜，或保留 24 核收益并派生小 Shape 快路径。',
        options: [
          { id: 'rollback-base', num: '1', title: '回退 #3/#9 重搜', meta: '保守方案' },
          { id: 'fork-fastpath', num: '2', title: '派生小 Shape 快路径', meta: '推荐' },
        ],
      },
    }[key];
    const outcomes = {
      'keep-incore': ['保持单核优化', '未切换路线'],
      'prune-dispatch': ['已转向核间编排', '剪枝单核 · 24 核错峰'],
      'ship-v1': ['按 v1 放行', '保留边界风险'],
      'tighten-v3': ['已收紧至 v3 门禁', '泛化 ≤ +2.0% · #10 失效'],
      'rollback-base': ['已回退安全基线', '回退 #3 / #9'],
      'fork-fastpath': ['已启用小 Shape 快路径', '保留 24 核 · 新增直通分支'],
    };
    if (chosen && outcomes[chosen]) [m.title, m.readout] = outcomes[chosen];

    let reasonHtml = '<button type="button" class="iv-reason-btn" id="ivRevealBtn" data-tip="展开证据与原因">查看原因</button>';
    let decisionHtml = '';
    if (viewed || chosen) {
      reasonHtml = `<div class="cc-svg-wrap">${buildInterventionSvg(key)}</div>
        <p class="iv-reason-text">${escapeHtml(m.reason)}</p>
        <div class="cc-scope-chips">${m.chips.map((c) => `<span class="cc-scope-chip mono">${escapeHtml(c)}</span>`).join('')}</div>`;
      if (!chosen) {
        const optionsHtml = m.options.map((o) => `<button type="button" class="iv-opt-row" data-iv-key="${key}" data-iv-choice="${o.id}" aria-pressed="false">
          <span class="iv-opt-num mono">${o.num}</span>
          <span class="iv-opt-title">${escapeHtml(o.title)}</span>
          <span class="iv-opt-right"><span class="iv-opt-meta">${escapeHtml(o.meta)}</span></span>
        </button>`).join('');
        decisionHtml = `<div class="cc-block"><div class="cc-block-head"><span class="cc-block-title">选择方案</span><span class="cc-ctx">待确认</span></div>
          <div class="iv-options">${optionsHtml}</div></div>`;
      }
    }
    const footTarget = key === 'fork' ? '#11' : '#10';
    const footRun = state.runs.find((r) => r.id === footTarget);
    const footOutcome = key === 'fork' ? '(214.0 μs · 6/6)' : key === 'refute'
      ? '(206.1 μs · 极差 1.08×)'
      : chosen === 'tighten-v3' ? '(206.1 μs · v3 失效)' : '(206.1 μs · v1 达标)';
    const footLabel = key === 'fork' ? '收敛' : key === 'gate' ? '结论' : '产出';
    const footMissing = key === 'refute' ? '待执行核间编排' : '待生成快路径结果';
    const footerLeft = footRun
      ? `<button type="button" class="cc-causal-btn" data-iv-action="focus-run" data-iv-run="${footTarget}" data-tip="定位 ${footTarget}"><span>${footLabel}</span><strong class="mono">${footTarget}</strong><span class="iv-foot-outcome mono ${key === 'gate' && chosen === 'tighten-v3' ? 'is-fail' : ''}">${footOutcome}</span></button>`
      : `<span class="cc-ctx mono">${footMissing}</span>`;
    const footerRight = key === 'refute'
      ? '<button type="button" class="cc-ledger-link" data-iv-action="perf-lane" data-tip="查看 #9 核间负载">Perf Lane ↗</button>'
      : key === 'fork' && footRun
        ? '<button type="button" class="cc-ledger-link" data-iv-action="diff" data-tip="对比 #10 与 #11">对照 #10 vs #11 ↗</button>'
        : '<button type="button" class="cc-ledger-link" data-iv-action="open-cc" data-tip="查看 v1→v3 约束变更">约束变更 ↗</button>';
    card.innerHTML = `
      <header class="cc-head">
        <div class="cc-head-left">
          <h2 class="cc-title" id="ivCardTitle">专家介入</h2>
          <span class="iv-pill">${interventionIcon(key)}${m.pill}</span>
          <span class="cc-ctx mono">${m.ctx}</span>
        </div>
        <button type="button" class="cc-close" id="closeInterventionBtn" aria-label="关闭" data-tip="关闭 (Esc)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>
        </button>
      </header>
      <div class="cc-block">
        <div class="cc-block-head"><span class="cc-block-title">${m.title}</span><span class="cc-shift-readout mono">${m.readout}</span></div>
        ${reasonHtml}
      </div>
      ${decisionHtml}
      <footer class="cc-foot">${footerLeft}${footerRight}</footer>
    `;
    const closeBtn = $('closeInterventionBtn');
    if (closeBtn) closeBtn.onclick = () => interventionPreview.active ? interventionPreview.dismiss() : closeInterventionCard();
  }

  function openInterventionCard(id) {
    interventionPreview.dismiss();
    cancelEvolution();
    const key = IV_TO_STORY[id] || (['refute', 'gate', 'fork'].includes(id) ? id : 'refute');
    // v60: Act 2 & Act 3 use the unified Bottom Dock Approval Sheet + on-canvas Evidence Card (no Stage-1 center modal).
    if (state.act === 2 && evolutionSettled() && key === 'refute') {
      state.activeView = 'canvas';
      state.story.refute.viewed = true;
      state.alertDockDismissed = false;
      state.alertEvidenceOpen = true;
      state.alertDockFeedback = '';
      if ($('auditPanel')) { $('auditPanel').hidden = true; $('auditToggle')?.setAttribute('aria-expanded', 'false'); }
      renderAll();
      return;
    }
    if (state.act === 3 && (key === 'gate' || key === 'fork')) {
      state.activeView = 'canvas';
      state.story.gate.viewed = true;
      state.alertDockDismissed = false;
      state.alertEvidenceOpen = true;
      state.alertDockFeedback = '';
      if ($('auditPanel')) { $('auditPanel').hidden = true; $('auditToggle')?.setAttribute('aria-expanded', 'false'); }
      renderAll();
      return;
    }
    renderInterventionCard(id);
    const bd = $('interventionBackdrop');
    if (bd) bd.hidden = false;
  }

  function openAuditDrawer() {
    cancelEvolution();
    $('auditDrawerVerPill').textContent = state.contract.version;
    $('auditDrawerBody').innerHTML = `
      <div class="drawer-section">
        <div class="drawer-section-title">
          <span>约束版本记录</span>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-xs" type="button" id="exportAuditJsonBtn">导出 JSON</button>
            <button class="btn btn-xs" type="button" id="exportAuditMdBtn">导出 Markdown</button>
          </div>
        </div>
        <table class="data-table">
          <thead><tr><th>版本</th><th>时间</th><th>变更说明</th></tr></thead>
          <tbody>${state.contractHistory.map((c) => `<tr><td class="mono"><strong>${c.version}</strong></td><td class="mono">${c.ts}</td><td>${c.summary}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="drawer-section">
        <div class="drawer-section-title"><span>决策与手动介入时间线</span><span class="mono">${state.auditEvents.length}</span></div>
        <div>${[...state.auditEvents].reverse().map((ev) => `<div class="timeline-row"><span class="mono" style="color:var(--foreground-muted);">${ev.ts}</span><span class="tl-dot is-${ev.kind}"></span><div><strong>${ev.title}</strong><div style="color:var(--foreground-secondary);font-size:11.5px;margin-top:2px;">${ev.detail}</div></div></div>`).join('')}</div>
      </div>
      <div class="drawer-section">
        <div class="drawer-section-title"><span>已沉淀经验禁区</span><span class="mono">${state.reflexionRules.length}</span></div>
        ${state.reflexionRules.map((rx) => `<div style="padding:7px 0;border-bottom:1px solid var(--border-subtle);font-size:11.5px;"><span class="pill pill-human" style="margin-bottom:4px;">${rx.source}</span><div>${rx.rule}</div></div>`).join('')}
      </div>
    `;
    $('auditDrawerBackdrop').hidden = false;

    $('exportAuditJsonBtn').onclick = () => {
      const payload = JSON.stringify({ operator: 'decode_sparse_attn_csa', contract: state.contract, history: state.contractHistory, events: state.auditEvents }, null, 2);
      openGenericModal('决策记录 JSON', `<pre class="code-editor-area" style="margin:0;white-space:pre-wrap;">${escapeHtml(payload)}</pre>`, true, payload);
    };
    $('exportAuditMdBtn').onclick = () => {
      const md = `# PyPTO 调优记录 · decode_sparse_attn_csa\n- 当前约束：${state.contract.version}\n` + state.contractHistory.map((c) => `- **${c.version}** (${c.ts}): ${c.summary}`).join('\n');
      openGenericModal('决策复盘 Markdown', `<pre class="code-editor-area" style="margin:0;white-space:pre-wrap;">${escapeHtml(md)}</pre>`, true, md);
    };
  }

  function openForkModal(sourceRunId, defaultAxis) {
    cancelEvolution();
    const src = state.runs.find((r) => r.id === sourceRunId) || getIncumbentBestRun() || state.runs[0];
    $('forkSourceBadge').textContent = `${src.id} (${src.p0Latency ? src.p0Latency.toFixed(1) + 'μs' : '基线'})`;
    const initAxis = defaultAxis || (src.id === '#10' ? 'incore' : 'dispatch');

    $('forkModalBody').innerHTML = `
      <div class="form-field">
        <label for="forkAxisSelect">目标 PyPTO 优化方向</label>
        <div id="forkAxisSelect" class="fork-axis-options" role="group" aria-label="调优方向" data-value="${initAxis}">${['dispatch','incore','memory','host'].map(axis=>`<button class="btn ${axis===initAxis?'btn-primary':''}" type="button" data-fork-axis="${axis}">${D.AXIS_META[axis].name}</button>`).join('')}</div>
      </div>
      <div class="form-field" style="margin-bottom:0;">
        <label for="forkHypothesisInput">探索方向说明</label>
        <input id="forkHypothesisInput" type="text" value="${initAxis === 'dispatch' ? '错峰轮转分核映射，消除 24 核组双峰碰撞' : '保留错峰分核，为 t_dim<=4 增加直通快路径并压缩 Workspace'}" />
      </div>
    `;
    $('forkModalBackdrop').hidden = false;
    $('forkAxisSelect').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('forkAxisSelect').dataset.value=b.dataset.forkAxis;$('forkAxisSelect').querySelectorAll('button').forEach(t=>t.classList.toggle('btn-primary',t===b));});

    $('confirmForkBtn').onclick = () => {
      const axis = $('forkAxisSelect').dataset.value;
      const hyp = $('forkHypothesisInput').value.trim() || '定向优化尝试';
      $('forkModalBackdrop').hidden = true;
      spawnQuickHypothesisRun(src.id, axis, hyp);
      showToast(`已从 ${src.id} 派生候选，等待编译与采样`);
    };
  }

  function closeToolModal() {
    if (deckScene === 'precision') $('toolModalTopbar').style.removeProperty('display');
    const backdrop = $('toolModalBackdrop');
    if (backdrop) backdrop.hidden = true;
    const iframe = $('toolModalIframe');
    if (iframe) {
      iframe.hidden = true;
      iframe.onload = null;
      iframe.src = 'about:blank';
      delete iframe.dataset.engine;
      delete iframe.dataset.storyContext;
      delete iframe.dataset.pendingCsaView;
      delete iframe.dataset.loadedCsaView;
      delete iframe.dataset.csaLoaded;
    }
  }

  function formatEvidenceAnchor(run) {
    if (!run) return '#9 · qk_pv';
    const isOom = run.id === '#5' || run.status === 'oom' || (typeof run.vecKB === 'number' && run.vecKB > (D.CASE_CONTRACT?.vecLimitKB || 192));
    if (isOom) return `${run.id} · Vec UB`;
    return `${run.id} · qk_pv`;
  }

  function resolveRunCodeSnippet(run) {
    if (!run) return '';
    if (run.codeSnippet) return run.codeSnippet;
    const seen = new Set([run.id]);
    let cur = run;
    while (cur && cur.parentId && !seen.has(cur.parentId)) {
      seen.add(cur.parentId);
      cur = state.runs.find((r) => r.id === cur.parentId);
      if (cur && cur.codeSnippet) return cur.codeSnippet;
    }
    const base = state.runs.find((r) => r.codeSnippet);
    return base ? base.codeSnippet : '';
  }

  function renderSourceEvidencePane(run) {
    const pane = $('sourceEvidencePane');
    if (!pane || !run) return;
    const ref = run.sourceRef || {};
    const file = ref.file || 'kernels/attn/decode_sparse_attn_csa.py';
    const linesStr = ref.lines || 'L114-L126';
    const startLine = parseInt(String(linesStr).replace(/[^0-9]/g, ' ').trim().split(/\s+/)[0], 10) || 114;
    const rev = ref.revision || D.CASE_CONTRACT?.revision || '910b2-a5c8e41d';
    const snippet = resolveRunCodeSnippet(run) || '# 当前实验尚未绑定源码片段';
    const codeRows = snippet.split('\n').map((line, idx) =>
      `<div class="ed-src-line"><span class="ed-src-ln">${startLine + idx}</span><span>${escapeHtml(line)}</span></div>`
    ).join('');
    const isOom = run.id === '#5' || (typeof run.vecKB === 'number' && run.vecKB > 192);
    const axisName = (D.AXIS_META && D.AXIS_META[run.axis] && D.AXIS_META[run.axis].name) || run.axis || '编排与派发';
    const latencyStr = typeof run.p0Latency === 'number' ? `${run.p0Latency.toFixed(1)} μs` : (isOom ? '编译期静态拦截' : '待采样');
    const vecStr = typeof run.vecKB === 'number' ? `${run.vecKB} KB / ${D.CASE_CONTRACT?.vecLimitKB || 192} KB` : '—';
    pane.innerHTML = `
      <div class="ed-src-wrap">
        <div class="ed-src-head">
          <div>
            <span class="ed-src-kicker mono">FIXED-REVISION SOURCE ANCHOR · ${escapeHtml(rev)}</span>
            <h2 class="ed-src-title">${escapeHtml(run.id)} · ${escapeHtml(run.shortLabel || run.title || '固定版本源码锚点')}</h2>
          </div>
          <div class="ed-src-meta-row mono">
            <span class="ed-src-chip">${escapeHtml(axisName)}</span>
            <span class="ed-src-chip${isOom ? ' is-warn' : ''}">Vec ${escapeHtml(vecStr)}</span>
            <span class="ed-src-chip">${escapeHtml(latencyStr)}</span>
          </div>
        </div>
        ${run.summary ? `<p class="ed-src-summary">${escapeHtml(run.summary)}</p>` : ''}
        <div class="ed-src-card">
          <div class="ed-src-card-bar mono">
            <span>${escapeHtml(file)} : ${escapeHtml(linesStr)}</span>
            <span>${escapeHtml(D.CASE_CONTRACT?.chip || 'Ascend 910B2')} · ${escapeHtml(D.CASE_CONTRACT?.shape || '[32, 4096]')}</span>
          </div>
          <pre class="ed-src-code">${codeRows}</pre>
        </div>
        <div class="ed-src-grid">
          <div class="ed-src-fact"><span class="ed-src-fact-k">核函数与符号</span><span class="ed-src-fact-v mono">${escapeHtml(ref.symbol || 'decode_sparse_attn_csa / qk_pv')}</span></div>
          <div class="ed-src-fact"><span class="ed-src-fact-k">源码版本</span><span class="ed-src-fact-v mono">${escapeHtml(rev)}</span></div>
          <div class="ed-src-fact"><span class="ed-src-fact-k">证据等级</span><span class="ed-src-fact-v mono">${escapeHtml(run.evidenceTier || (isOom ? 'derived' : 'observed'))}</span></div>
        </div>
      </div>`;
  }

  // v68 · Fullscreen drill-down: bulletproof 3-tab Compute Explorer switcher (Graph · Assignment · Pipeline)
  // with direct API -> postMessage(ack) -> src reload fallback across http://, file://, and stale caches.
  // explicit Perf Lane / source-view entry points hide the switcher and show a quiet centered title.
  function openSingleToolModal(toolKey, scopeRun = null, opts = {}) {
    cancelEvolution();
    const CSA_VIEWS = ['graph', 'assignment', 'pipeline'];
    const run = scopeRun || state.runs.find((r) => r.id === state.selectedRunId) || state.runs[0];
    const precision = toolKey === 'compute-explorer' && run?.id === '#4';
    const focusView = precision ? 'graph' : CSA_VIEWS.includes(opts.focusView) ? opts.focusView : null;
    const initialKey = toolKey === 'compute-explorer'
      ? (focusView || 'assignment')
      : (['pass-inspector', 'source-view', 'perf-lane', ...CSA_VIEWS].includes(toolKey) ? toolKey : 'assignment');

    const iframe = $('toolModalIframe');
    const context = precision ? JSON.stringify(precisionContext(state, run)) : '';
    if ((iframe.dataset.storyContext || '') !== context) closeToolModal();
    iframe.dataset.storyContext = context;
    const contextQuery = '&storyUI=v2-redesign' + (context ? '&storyContext=' + encodeURIComponent(context) : '');
    const standaloneLink = $('toolStandaloneLink');
    const titleEl = $('toolModalTitle');
    const dotEl = $('toolContextDot');
    const switchEl = $('toolModalSwitch');
    const modeTitleEl = $('toolModalModeTitle');

    if (titleEl) titleEl.textContent = toolKey === 'pass-inspector' ? `${run?.id || ''} · ${run?.id === '#5' ? 'P36 内存地址分配' : run?.id === '#11' ? 'P36 内存复用' : 'Pass 编译观测'}` : formatEvidenceAnchor(run);
    const passAction = state.act === 1 && run?.id === '#5' ? '沉淀禁区并继续' : '返回画布';
    const action = $('refuteWithEvidenceBtn');
    // Graph owns the precision decision. Back only dismisses the investigation.
    action.hidden = precision;
    action.textContent = precision ? '' : toolKey === 'pass-inspector' ? passAction : '采纳证据并继续';
    const back = $('closeToolModalBtn');
    back.dataset.tip = precision ? '返回画布，不记录回退 (Esc)' : '返回演进画布并保持原视角与选择 (Esc)';
    function styleExplorerHeader(view) {
      const compact = CSA_VIEWS.includes(view);
      document.querySelectorAll('#toolModalSwitch .ed-tab').forEach((b) => {
        const active = compact && b.dataset.tool === view;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });

      if (compact) {
        standaloneLink.hidden = false;
        // A top-level file:// Explorer would return to the ES-module entry.
        // Keep a local receiver around the full Explorer for #4's evidence return.
        standaloneLink.href = deckScene && precision && location.protocol === 'file:'
          ? `./story-panels.html?v=20261222-1&deckScene=precision&act=2&round=2&view=canvas&fullExplorer=${view}`
          : `../../Design/PyPTO-Compute-Explorer-UI/csa.html?view=${view}&v=186${contextQuery}`;
        switchEl.dataset.liquidGlass = 'control';
      } else switchEl.removeAttribute('data-liquid-glass');
      back.querySelector('.ed-back-label').textContent = compact || precision ? '返回画布' : '返回演进画布';
      standaloneLink.querySelector('span').textContent = compact ? '完整版 ↗' : '在完整版中打开 ↗';
    }
    if (dotEl) {
      const isOom = run && (run.id === '#5' || run.status === 'oom' || (typeof run.vecKB === 'number' && run.vecKB > 192));
      const isPass = run && run.id === '#11';
      dotEl.className = 'ed-context-dot' + (isOom ? ' is-oom' : isPass ? ' is-pass' : '');
    }

    // Deck P9 hub-and-spoke state: Graph fills Track 1, Pipeline fills Track 2,
    // Assignment leaves both tracks dark. Called on every tool change so clicks,
    // drags, keyboard and iframe reloads all stay in sync.
    function syncToolModalP9Slider(activeView) {
      if (!switchEl) return;
      const graphPath = switchEl.querySelector('.p9-morph-path[data-path="graph"]');
      const pipelinePath = switchEl.querySelector('.p9-morph-path[data-path="pipeline"]');
      const graphProgress = activeView === 'graph' ? 100 : 0;
      const pipelineProgress = activeView === 'pipeline' ? 100 : 0;
      if (graphPath) {
        graphPath.style.setProperty('--progress', graphProgress + '%');
        graphPath.dataset.active = graphProgress > 0 ? 'true' : 'false';
        const track = graphPath.querySelector('.p9-morph-track');
        if (track) {
          track.setAttribute('aria-valuenow', String(graphProgress));
          track.setAttribute('aria-valuetext', activeView === 'graph' ? 'Graph' : 'Assignment');
        }
      }
      if (pipelinePath) {
        pipelinePath.style.setProperty('--progress', pipelineProgress + '%');
        pipelinePath.dataset.active = pipelineProgress > 0 ? 'true' : 'false';
        const track = pipelinePath.querySelector('.p9-morph-track');
        if (track) {
          track.setAttribute('aria-valuenow', String(pipelineProgress));
          track.setAttribute('aria-valuetext', activeView === 'pipeline' ? 'Pipeline' : 'Assignment');
        }
      }
    }

    function setTool(k) {
      syncToolModalP9Slider(k);
      const isSource = k === 'source-view';
      const isCsa = CSA_VIEWS.includes(k);

      if (switchEl) switchEl.hidden = !isCsa;
      styleExplorerHeader(k);
      if (modeTitleEl) {
        modeTitleEl.hidden = isCsa;
        if (!isCsa) {
          modeTitleEl.textContent = k === 'pass-inspector' ? 'Pass 编译观测 · qk_pv' : isSource ? '源码锚点' : 'Device Perf Lane';
        }
      }

      if (standaloneLink) {
        if (isSource) {
          standaloneLink.hidden = true;
        } else if (k === 'pass-inspector') {
          standaloneLink.hidden = false;
          standaloneLink.href = '../../Design/pass-object-inspector/pass-unified-optimized.html';
        } else if (k === 'perf-lane') {
          standaloneLink.hidden = false;
          standaloneLink.href = '../../Design/device-perf-lane/index.html';
        }
      }

      $('sourceEvidencePane').hidden = !isSource;
      if (isSource) {
        renderSourceEvidencePane(run);
        if (iframe.dataset.engine === 'perf-lane') {
          iframe.onload = null;
          iframe.src = 'about:blank';
          delete iframe.dataset.engine;
        }
        iframe.hidden = true;
        iframe.dataset.tool = 'source-view';
        return;
      }

      iframe.hidden = false;
      iframe.dataset.tool = k;

      if (k === 'pass-inspector') {
        iframe.onload = null;
        delete iframe.dataset.pendingCsaView;
        delete iframe.dataset.loadedCsaView;
        delete iframe.dataset.csaLoaded;
        iframe.src = '../../Design/pass-object-inspector/pass-unified-optimized.html';
        iframe.dataset.engine = 'pass-inspector';
        return;
      }
      if (k === 'perf-lane') {
        if (iframe.dataset.engine !== 'perf-lane') {
          iframe.onload = null;
          delete iframe.dataset.pendingCsaView;
          delete iframe.dataset.loadedCsaView;
          delete iframe.dataset.csaLoaded;
          iframe.src = '../../Design/device-perf-lane/index.html';
          iframe.dataset.engine = 'perf-lane';
        }
        return;
      }

      if (isCsa) {
        const wheelQuery = deckSlide === 'p16' || deckSlide === 'p22' ? '&p22Deck=1' : '';
        const buildCsaUrl = (viewKey) => `../../Design/PyPTO-Compute-Explorer-UI/csa.html?view=${viewKey}&embed=1&v=186${contextQuery}${wheelQuery}`;
        const reloadCsaIframe = (viewKey) => {
          delete iframe.dataset.csaLoaded;
          iframe.dataset.loadedCsaView = viewKey;
          iframe.src = buildCsaUrl(viewKey);
        };
        const switchCsaView = (viewKey) => {
          // Path 1: Same-origin direct API call (instant, zero reload)
          try {
            const api = iframe.contentWindow && iframe.contentWindow.PtoCsaExplorer;
            if (api && typeof api.setView === 'function') {
              api.setView(viewKey);
              iframe.dataset.loadedCsaView = viewKey;
              return true;
            }
          } catch (_) {
            // Cross-origin / file:// SecurityError — fall through to postMessage + src fallback
          }
          // Path 2: postMessage with fast ack; if unacked (e.g. stale cached iframe), cleanly reload src
          try {
            if (iframe.contentWindow && typeof iframe.contentWindow.postMessage === 'function') {
              const reqId = `csa-view-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
              let acked = false;
              const onAck = (ev) => {
                if (ev.source === iframe.contentWindow && ev.data && ev.data.type === 'pto-csa-view-ack' && ev.data.requestId === reqId) {
                  acked = true;
                  iframe.dataset.loadedCsaView = viewKey;
                  window.removeEventListener('message', onAck);
                }
              };
              window.addEventListener('message', onAck);
              iframe.contentWindow.postMessage({ type: 'pto-csa-set-view', view: viewKey, requestId: reqId }, '*');
              window.setTimeout(() => {
                window.removeEventListener('message', onAck);
                if (!acked && iframe.dataset.engine === 'csa' && iframe.dataset.pendingCsaView === viewKey && iframe.dataset.loadedCsaView !== viewKey) {
                  reloadCsaIframe(viewKey);
                }
              }, 140);
              return true;
            }
          } catch (_) {}
          // Path 3: Direct src fallback if postMessage itself is unavailable
          reloadCsaIframe(viewKey);
          return false;
        };

        iframe.dataset.pendingCsaView = k;
        if (iframe.dataset.engine === 'csa') {
          if (iframe.dataset.csaLoaded === '1') {
            switchCsaView(k);
          }
          // If still loading, onload handler below will apply iframe.dataset.pendingCsaView
          return;
        }
        delete iframe.dataset.csaLoaded;
        iframe.onload = () => {
          iframe.dataset.csaLoaded = '1';
          // A drawer link already navigates Explorer. Mirror its committed destination only.
          const doc = iframe.contentDocument;
          doc?.addEventListener('csa-view-change', ({ detail }) => {
            if (iframe.dataset.tool === detail?.tab || !CSA_VIEWS.includes(detail?.tab)
              || doc.querySelector('[data-csa-scrubbing="1"]')) return;
            syncToolModalP9Slider(detail.tab);
            syncToolModalChromeOnly(detail.tab);
          });
          const target = iframe.dataset.pendingCsaView || k;
          if (target !== iframe.dataset.loadedCsaView) {
            switchCsaView(target);
          } else {
            try {
              const api = iframe.contentWindow && iframe.contentWindow.PtoCsaExplorer;
              if (api && typeof api.setView === 'function') api.setView(target);
            } catch (_) {}
          }
        };
        iframe.dataset.loadedCsaView = k;
        iframe.src = buildCsaUrl(k);
        iframe.dataset.engine = 'csa';
      }
    }

    function syncToolModalChromeOnly(viewKey) {
      if (!CSA_VIEWS.includes(viewKey)) return;
      styleExplorerHeader(viewKey);
      iframe.dataset.tool = viewKey;
      iframe.dataset.pendingCsaView = viewKey;
      iframe.dataset.loadedCsaView = viewKey;
    }

    // openToolModal is called repeatedly: keep the freshest setter on the node
    // and attach pointer / click / keyboard listeners exactly once.
    if (switchEl) {
      switchEl._p9SetTool = setTool;
      switchEl._p9SyncChromeOnly = syncToolModalChromeOnly;
      switchEl._p9SyncSlider = syncToolModalP9Slider;
      if (!switchEl._p9Bound) {
        switchEl._p9Bound = true;
        const graphPath = switchEl.querySelector('.p9-morph-path[data-path="graph"]');
        const pipelinePath = switchEl.querySelector('.p9-morph-path[data-path="pipeline"]');
        let drag = null;
        let settleRafId = 0;
        const DRAG_THRESHOLD = 4;
        const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
        const easeOutCubic = (p) => 1 - Math.pow(1 - clamp01(p), 3);
        const setProgress = (path, value) => {
          if (!path) return;
          path.style.setProperty('--progress', value.toFixed(2) + '%');
          path.dataset.active = value > 0.5 ? 'true' : 'false';
        };
        const cancelSliderSettle = () => {
          if (settleRafId) {
            cancelAnimationFrame(settleRafId);
            settleRafId = 0;
          }
          graphPath?.removeAttribute('data-dragging');
          pipelinePath?.removeAttribute('data-dragging');
        };
        const getCsaApi = () => {
          try {
            return iframe.dataset.engine === 'csa' && iframe.contentWindow && iframe.contentWindow.PtoCsaExplorer;
          } catch (_) {
            return null;
          }
        };
        const postCsa = (payload) => {
          try {
            if (iframe.dataset.engine === 'csa' && iframe.contentWindow && typeof iframe.contentWindow.postMessage === 'function') {
              iframe.contentWindow.postMessage(payload, '*');
            }
          } catch (_) {}
        };
        const csaInstantSwitch = (viewKey) => {
          const api = getCsaApi();
          if (api && typeof api.setView === 'function') {
            api.setView(viewKey, { instant: true });
          } else {
            postCsa({ type: 'pto-csa-set-view', view: viewKey, instant: true });
          }
          switchEl._p9SyncChromeOnly?.(viewKey);
        };
        const csaScrubBegin = (fromView, toView) => {
          const api = getCsaApi();
          if (api && typeof api.beginViewScrub === 'function') {
            return !!api.beginViewScrub(fromView, toView);
          }
          postCsa({ type: 'csa:scrub-begin', fromView, toView });
          return true;
        };
        const csaScrubUpdate = (t) => {
          const api = getCsaApi();
          if (api && typeof api.updateViewScrub === 'function') {
            api.updateViewScrub(t);
            return;
          }
          postCsa({ type: 'csa:scrub-update', t });
        };
        const csaScrubEnd = (commitTargetView) => {
          const api = getCsaApi();
          if (api && typeof api.endViewScrub === 'function') {
            api.endViewScrub(commitTargetView, { syncSlider: true });
            return;
          }
          postCsa({ type: 'csa:scrub-end', commitTargetView });
        };
        const computePos = (entry, clientX) => {
          const rect = entry.track.getBoundingClientRect();
          if (!rect.width) return 0;
          return clamp01((clientX - rect.left) / rect.width);
        };
        const updateTrackVisual = (entry, pos) => {
          const prog = entry.view === 'graph' ? 1 - pos : pos;
          setProgress(graphPath, entry.view === 'graph' ? prog * 100 : 0);
          setProgress(pipelinePath, entry.view === 'pipeline' ? prog * 100 : 0);
          entry.track.setAttribute('aria-valuenow', String(Math.round(prog * 100)));
          return prog;
        };
        const posToMorphT = (fromView, toView, pos) => {
          if (fromView === 'assignment' && toView === 'pipeline') return pos;
          if (fromView === 'pipeline' && toView === 'assignment') return 1 - pos;
          if (fromView === 'assignment' && toView === 'graph') return 1 - pos;
          if (fromView === 'graph' && toView === 'assignment') return pos;
          return pos;
        };
        const animateSliderSettle = (entry, fromProg, toProg, remainingDist, finalView) => {
          cancelSliderSettle();
          const duration = Math.max(140, Math.min(420, remainingDist * 460));
          if (remainingDist < 0.002) {
            switchEl._p9SyncSlider?.(finalView);
            return;
          }
          entry.path.setAttribute('data-dragging', '');
          const startTime = performance.now();
          const step = (now) => {
            const p = clamp01((now - startTime) / duration);
            const curProg = fromProg + (toProg - fromProg) * easeOutCubic(p);
            setProgress(graphPath, entry.view === 'graph' ? curProg * 100 : 0);
            setProgress(pipelinePath, entry.view === 'pipeline' ? curProg * 100 : 0);
            entry.track.setAttribute('aria-valuenow', String(Math.round(curProg * 100)));
            if (p < 1) {
              settleRafId = requestAnimationFrame(step);
            } else {
              settleRafId = 0;
              entry.path.removeAttribute('data-dragging');
              switchEl._p9SyncSlider?.(finalView);
            }
          };
          settleRafId = requestAnimationFrame(step);
        };
        const startScrubForDrag = (d, pos) => {
          cancelSliderSettle();
          const entry = d.entry;
          let fromView = CSA_VIEWS.includes(iframe.dataset.tool) ? iframe.dataset.tool : 'assignment';
          if (entry.view === 'pipeline' && fromView === 'graph') {
            csaInstantSwitch('assignment');
            fromView = 'assignment';
          } else if (entry.view === 'graph' && fromView === 'pipeline') {
            csaInstantSwitch('assignment');
            fromView = 'assignment';
          }
          const toView = entry.view === 'pipeline'
            ? (fromView === 'pipeline' ? 'assignment' : 'pipeline')
            : (fromView === 'graph' ? 'assignment' : 'graph');
          d.fromView = fromView;
          d.toView = toView;
          d.scrubStarted = true;
          entry.path.setAttribute('data-dragging', '');
          d.morphActive = csaScrubBegin(fromView, toView);
          const t = posToMorphT(fromView, toView, pos);
          d.t = t;
          d.prog = updateTrackVisual(entry, pos);
          if (d.morphActive) csaScrubUpdate(t);
        };
        const onMove = (event) => {
          if (!drag || event.pointerId !== drag.id) return;
          const pos = computePos(drag.entry, event.clientX);
          if (!drag.scrubStarted) {
            if (Math.abs(event.clientX - drag.startX) < DRAG_THRESHOLD) return;
            startScrubForDrag(drag, pos);
            return;
          }
          drag.prog = updateTrackVisual(drag.entry, pos);
          const t = posToMorphT(drag.fromView, drag.toView, pos);
          drag.t = t;
          if (drag.morphActive) csaScrubUpdate(t);
        };
        const release = () => {
          if (!drag) return null;
          const d = drag;
          drag = null;
          d.entry.path.removeAttribute('data-dragging');
          iframe.style.pointerEvents = '';
          try { if (d.entry.track.hasPointerCapture?.(d.id)) d.entry.track.releasePointerCapture(d.id); } catch (_) {}
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          window.removeEventListener('blur', onBlur);
          return d;
        };
        const onUp = (event) => {
          if (!drag || event.pointerId !== drag.id) return;
          const pos = computePos(drag.entry, event.clientX);
          const d = release();
          if (!d) return;
          if (d.scrubStarted) {
            const t = posToMorphT(d.fromView, d.toView, pos);
            const finalView = t >= 0.5 ? d.toView : d.fromView;
            const endT = finalView === d.toView ? 1 : 0;
            const remainingDist = Math.abs(endT - t);
            const curProg = d.entry.view === 'graph' ? 1 - pos : pos;
            const finalProg = finalView === d.entry.view ? 1 : 0;
            if (d.morphActive) {
              csaScrubEnd(finalView);
              switchEl._p9SyncChromeOnly?.(finalView);
              animateSliderSettle(d.entry, curProg, finalProg, remainingDist, finalView);
            } else {
              switchEl._p9SetTool?.(finalView);
            }
            return;
          }
          // Short click (< 4px): snap to clicked half with unified auto-play Morph.
          const target = d.entry.view === 'graph'
            ? (pos <= 0.5 ? 'graph' : 'assignment')
            : (pos >= 0.5 ? 'pipeline' : 'assignment');
          if (target !== iframe.dataset.tool) switchEl._p9SetTool?.(target);
          else switchEl._p9SyncSlider?.(CSA_VIEWS.includes(iframe.dataset.tool) ? iframe.dataset.tool : 'assignment');
        };
        const onCancel = (event) => {
          if (!drag || (event && event.pointerId != null && event.pointerId !== drag.id)) return;
          const d = release();
          if (!d) return;
          if (d.scrubStarted && d.morphActive) {
            csaScrubEnd(d.fromView);
            switchEl._p9SyncChromeOnly?.(d.fromView);
            const finalProg = d.fromView === d.entry.view ? 1 : 0;
            animateSliderSettle(d.entry, d.prog || 0, finalProg, Math.abs(d.t || 0), d.fromView);
          } else {
            const current = iframe.dataset.tool;
            switchEl._p9SyncSlider?.(CSA_VIEWS.includes(current) ? current : 'assignment');
          }
        };
        const onBlur = () => { if (drag) onCancel(); };
        for (const entry of [
          { view: 'graph', path: graphPath, track: graphPath && graphPath.querySelector('.p9-morph-track') },
          { view: 'pipeline', path: pipelinePath, track: pipelinePath && pipelinePath.querySelector('.p9-morph-track') },
        ]) {
          if (!entry.path || !entry.track) continue;
          entry.track.addEventListener('pointerdown', (event) => {
            if (drag || event.button !== 0) return;
            event.preventDefault();
            cancelSliderSettle();
            iframe.style.pointerEvents = 'none';
            try { entry.track.setPointerCapture(event.pointerId); } catch (_) {}
            drag = {
              entry,
              id: event.pointerId,
              startX: event.clientX,
              startY: event.clientY,
              scrubStarted: false,
              morphActive: false,
              fromView: CSA_VIEWS.includes(iframe.dataset.tool) ? iframe.dataset.tool : 'assignment',
              toView: entry.view,
              t: 0,
              prog: 0
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onCancel);
            window.addEventListener('blur', onBlur);
          });
          entry.track.addEventListener('keydown', (event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            event.stopPropagation();
            const graph = entry.view === 'graph';
            const target = event.key === 'Home' ? 'assignment'
              : event.key === 'End' ? (graph ? 'graph' : 'pipeline')
              : event.key === (graph ? 'ArrowLeft' : 'ArrowRight') ? entry.view
              : 'assignment';
            if (target !== iframe.dataset.tool) switchEl._p9SetTool?.(target);
          });
        }
        switchEl.addEventListener('click', (event) => {
          const tab = event.target.closest?.('.ed-tab[data-tool]');
          if (tab && switchEl.contains(tab)) {
            cancelSliderSettle();
            switchEl._p9SetTool?.(tab.dataset.tool);
          }
        });
      }
    }

    $('demoHoverTip').hidden = true;
    $('toolModalBackdrop').hidden = false;
    setTool(initialKey);

    $('refuteWithEvidenceBtn').onclick = () => {
      const activeTool = iframe.dataset.tool || initialKey;
      closeToolModal();
      if (precision) return;
      if (activeTool === 'pass-inspector') {
        if (state.act === 1 && run?.id === '#5') handleAlertDockOption(1);
        return;
      }
      state.pendingRefutation = {
        sourceTool: activeTool === 'perf-lane' ? 'Perf Lane' : activeTool === 'source-view' ? '源码锚点' : 'Compute Explorer',
        refutedHypothesis: 'InCore 双缓冲未掩盖搬运',
        summaryMetrics: 'CG 0~11: 382μs vs CG 12~23: 153μs（核组极差 2.50×）',
      };
      state.activeView = 'canvas';
      state.selectedLaneId = null;
      state.inspectorOpen = true;
      showToast('已采纳证据并返回画布，可在右侧检查器继续推进');
      renderAll();
    };
  }

  function openCodeAnchorModal(run) {
    cancelEvolution();
    $('codeAnchorNodeBadge').textContent=run.id;
    $('codeEditorTextarea').value=run.codeSnippet||'';
    $('codeModalBackdrop').hidden=false;
    $('saveCodeAnchorBtn').onclick=()=>{
      const text=$('codeEditorTextarea').value, note=$('codeAnchorNote').value.trim()||'代码调整';
      $('codeModalBackdrop').hidden=true;spawnQuickHypothesisRun(run.id,run.axis||'incore',note);
      const created=state.runs.find(r=>r.id===state.selectedRunId);if(created?.isCustom)created.codeSnippet=text;
    };
  }


  function openPrReportModal(cand) {
    cancelEvolution();
    const speedup = (482.0 / cand.p0Latency).toFixed(2);
    const md = [
      `## [PyPTO Agent] decode_sparse_attn_csa — ${cand.id} (${speedup}× · ${state.contract.version} 全通过)`,
      `- 硬件：${state.contract.chip} (${state.contract.topology}) · 指纹 \`${state.contract.fingerprint}\``,
      `- 主场景 \`[32,4096]\`: 482.0μs → **${cand.p0Latency.toFixed(1)}μs** (${speedup}×)`,
      `- 小 Shape \`[1,128]\`: 3.25μs → **${cand.p1Latency.toFixed(2)}μs** (${cand.p1RegressionPct.toFixed(1)}% ✓)`,
      ``,
      `### 核心改动`,
      `1. **编排与派发**：\`qk_pv\` 24 核组错峰轮转映射，核组极差 \`2.50× → ${cand.coreSkew.toFixed(2)}×\`。`,
      `2. **InCore 调优**：\`t_dim <= 4\` 直通快路径消除小 Shape 同步开销。`,
      `3. **内存与 Ring**：复用 \`scope-depth ring\` 压缩 Workspace 至 \`+${cand.workspaceKB}KB\`，保持 \`Acc\` FP32 累加裕度 \`${cand.precisionMarginPct}%\`。`,
    ].join('\n');
    openGenericModal(`PR 与验收摘要 · ${cand.id}`, `<pre class="code-editor-area" style="margin:0;white-space:pre-wrap;min-height:240px;">${escapeHtml(md)}</pre>`, true, md);
  }

  function openWaiverModal(cand) {
    cancelEvolution();
    $('genericModalTitle').textContent = `知情豁免 · ${cand.id}`;
    $('genericModalBody').innerHTML = `
      <div class="impact-preview-box" style="margin-bottom:10px;border-left-color:var(--danger);">
        ${cand.id} 存在 [1,128] +${cand.p1RegressionPct.toFixed(1)}% 退化与精度裕度 ${cand.precisionMarginPct}% 风险，豁免理由将写入决策记录。
      </div>
      <div class="form-field" style="margin-bottom:0;">
        <label for="waiverReasonInput">豁免理由</label>
        <textarea id="waiverReasonInput" rows="3">仅部署于大批量离线集群（B≥16），不覆盖 [1,128] 单请求场景。</textarea>
      </div>
    `;
    $('genericModalFoot').innerHTML = `<button class="btn btn-sm" type="button" id="cancelWaiverBtn">取消</button><button class="btn btn-sm btn-danger-outline" type="button" id="confirmWaiverBtn">确认豁免</button>`;
    $('genericModalBackdrop').hidden = false;
    $('cancelWaiverBtn').onclick = () => { $('genericModalBackdrop').hidden = true; };
    $('confirmWaiverBtn').onclick = () => {
      const reason = $('waiverReasonInput').value.trim();
      if (!reason) return;
      state.auditEvents.push({ ts: nowTs(), kind: 'human', title: `◆ 知情豁免 (${cand.id})`, detail: reason });
      $('genericModalBackdrop').hidden = true;
      showToast(`已记录 ${cand.id} 知情豁免理由`);
      renderAll();
    };
  }

  function openGenericModal(title, bodyHtml, copyable, rawText) {
    cancelEvolution();
    $('genericModalTitle').textContent = title;
    $('genericModalBody').innerHTML = bodyHtml;
    $('genericModalFoot').innerHTML = `${copyable ? `<button class="btn btn-sm btn-primary" type="button" id="copyGenericBtn">复制</button>` : ''}<button class="btn btn-sm" type="button" id="okGenericBtn">关闭</button>`;
    $('genericModalBackdrop').hidden = false;
    $('okGenericBtn').onclick = () => { $('genericModalBackdrop').hidden = true; };
    if (copyable) {
      $('copyGenericBtn').onclick = () => {
        if (navigator.clipboard && rawText) navigator.clipboard.writeText(rawText).catch(() => {});
        showToast('已复制');
      };
    }
  }

  // ---------- Unified Action Dispatcher ----------
  function handleAction(action) {
    switch (action) {
      case 'inspect-stall': state.selectedRunId='#9';state.inspectorOpen=true;renderInspectorPopover();break;
      case 'inspect-run-10': state.selectedRunId='#10';state.inspectorOpen=true;renderInspectorPopover();break;
      case 'start-act2': loadActSnapshot(1); showToast('已启动 3 路并行探索'); renderAll(); break;
      case 'prune-and-dispatch': setStoryChoice('refute', 'prune-dispatch'); break;
      case 'dispatch-assign': openForkModal('#3', 'dispatch'); break;
      case 'focus-rollbacks': state.activeExceptionId = 'exc-rollback'; renderCanvasView(); break;
      case 'open-perf-lane': openSingleToolModal('perf-lane'); break;
      case 'open-compute-explorer': openSingleToolModal('compute-explorer'); break;
      case 'goto-contract': navigateToContract('generalization'); break;
      case 'open-fork-10': openForkModal(state.runs.some((r) => r.id === '#10') ? '#10' : '#3', 'incore'); break;
      case 'open-fork-11': openForkModal('#11', 'incore'); break;
      case 'view-risk-radar': state.gateCandidateId = '#10'; state.activeView = 'gate'; state.inspectorOpen = false; renderAll(); break;
      case 'goto-diff': state.activeView = 'diff'; state.inspectorOpen = false; renderAll(); break;
      case 'goto-gate-best': state.gateCandidateId = '#11'; state.activeView = 'gate'; state.inspectorOpen = false; renderAll(); break;
      default: break;
    }
  }

  // ---------- Live Playback ----------
  const { togglePlayback, stopPlayback } = createPlayback({ state, loadActSnapshot, renderAll, renderShell, showToast });

  // ---------- Master Render ----------
  const _viewRenderCache = { canvas: '', diff: '', gate: '' };
  function invalidateViewCache(view) {
    if (view) _viewRenderCache[view] = '';
    else { _viewRenderCache.canvas = ''; _viewRenderCache.diff = ''; _viewRenderCache.gate = ''; }
  }
  function viewCacheKey(view) {
    if (view === 'diff') return `${state.act}|${state.theme}|${(state.diffRunIds || []).join(',')}|${state.contract.version}|${state.passDecision || ''}`;
    if (view === 'gate') return `${state.act}|${state.theme}|${state.gateCandidateId}|${state.contract.version}|${state.passDecision || ''}`;
    return `${state.act}|${state.theme}|${state.canvasScheme}|${state.evolutionStep}|${state.contractDrawerOpen}|${state.contract.version}|${state.passDecision || ''}`;
  }
  function renderActiveViewContent(force = true) {
    if (state.act === 0) return;
    const view = state.activeView;
    const key = viewCacheKey(view) + '|' + innerWidth + 'x' + innerHeight;
    if (!force && _viewRenderCache[view] === key) {
      if (view === 'canvas') {
        ensureLandscapeLoop();
        ensureBullseyeLoop();
      }
      return;
    }
    invalidateViewCache(view);
    if (view === 'canvas') {
      if (state.contractDrawerOpen) renderContractDrawer();
      renderCanvasView();
    } else if (view === 'diff') {
      renderDiffView();
    } else if (view === 'gate') {
      renderGateView();
    }
    _viewRenderCache[view] = key;
  }
  function renderAll() {
    if (evolutionTimer && (state.activeView !== 'canvas' || state.inspectorOpen)) cancelEvolution();
    renderShell();
    invalidateViewCache();
    if (state.act === 0) { stopLandscapeEngine(); stopBullseyeEngine(); return; }
    renderActiveViewContent(true);
    renderInspectorPopover();
  }
  let _tabSwitchRaf = 0;
  function switchTopView(nextView) {
    if (!nextView || nextView === state.activeView) return;
    state.activeView = nextView;
    state.inspectorOpen = false;
    state.drawerFocusGroup = null;
    document.body.classList.remove('cd-focus-on');
    if (evolutionTimer && state.activeView !== 'canvas') cancelEvolution();
    renderShell();
    if ($('inspectorPanel')) $('inspectorPanel').hidden = true;
    if (_tabSwitchRaf) cancelAnimationFrame(_tabSwitchRaf);
    _tabSwitchRaf = requestAnimationFrame(() => {
      _tabSwitchRaf = 0;
      renderActiveViewContent(false);
    });
  }

  function nowTs() {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ---------- Global Static Wiring ----------
  // Open stage: one shared object model, one camera per scheme, no layout docks.
  let stagePositions = {}, stageSize={w:0,h:0}, activeMetric='latency', embedPanelMode=null;
  const C={neutral:'var(--ss-text-muted)',accent:'var(--primary)',adopted:'var(--ss-pass)',regress:'var(--ss-anomaly)',muted:'var(--ss-text-muted)',text:'var(--ss-text)',line:'var(--ss-boundary)'};
  // Bold editorial round scale: R0 28 → R7 68 → fork 72 (proportionally down-scaled on small stages).
  const WAVE_RADII=[28,33,38,43,48,54,61,68,72];
  const LANDSCAPE_DOT_R = 5.5;

  // ---------- 演进地形 / 发光玻璃球 editorial glass-orb system (theme-aware SVG defs, zero CSS transforms) ----------
  const alertTint=pct=>`color-mix(in srgb, var(--ss-anomaly) ${pct}%, white)`;
  const LS_PALETTES={
    dark:{
      gray:{baseTop:'#1c1c1c',baseMid:'#101010',glowDeep:'#363636',glowMid:'#676767',glowHot:'#848484',glowCore:'#989898',rimBottom:'#929292',bloom:'#858585'},
      best:{baseTop:'#515151',baseMid:'#393939',glowDeep:'#535353',glowMid:'#737373',glowHot:'#898989',glowCore:'#a0a0a0',rimBottom:'#989898',bloom:'#909090'},
      blue:{baseTop:'#121826',baseMid:'#060911',glowDeep:'#16337a',glowMid:'#2563eb',glowHot:'#38bdf8',glowCore:'#e6f7ff',rimBottom:'#bae6fd',bloom:'#38bdf8',warmMid:'#38bdf8',warmHot:'#7dd3fc'},
      green:{baseTop:'#101916',baseMid:'#060b09',glowDeep:'#065236',glowMid:'#18b95c',glowHot:'#a7f342',glowCore:'#f4ffc2',rimBottom:'#e6ffa3',bloom:'#5ee64d'},
      red:{baseTop:'#181316',baseMid:'#080608',glowDeep:'color-mix(in srgb, var(--ss-anomaly) 48%, black)',glowMid:C.regress,glowHot:'#ff9d3b',glowCore:'#fff2cc',rimBottom:'#ffd99e',bloom:C.regress},
      stall:{hi:'rgba(251,191,36,0.20)',lo:'rgba(245,158,11,0.08)'}
    },
    light:{
      gray:{baseTop:'#f3f3f3',baseMid:'#e9e9e9',glowDeep:'#cccccc',glowMid:'#ababab',glowHot:'#a3a3a3',glowCore:'#999999',rimBottom:'#949494',bloom:'#777777'},
      best:{baseTop:'#cccccc',baseMid:'#b8b8b8',glowDeep:'#aaaaaa',glowMid:'#989898',glowHot:'#949494',glowCore:'#898989',rimBottom:'#838383',bloom:'#707070'},
      blue:{baseTop:'#ffffff',baseMid:'#e5ebff',glowDeep:'#b6c6fa',glowMid:'#728ce1',glowHot:'#93afff',glowCore:'#f1f5ff',rimBottom:'#acbffa',bloom:'#526fcb',warmMid:'#658cdb',warmHot:'#9abefa'},
      green:{baseTop:'#ffffff',baseMid:'#dcf5ed',glowDeep:'#98ddc7',glowMid:'#3eb395',glowHot:'#6dd7b4',glowCore:'#edfff7',rimBottom:'#90dfc6',bloom:'#269979'},
      red:{baseTop:'#ffffff',baseMid:alertTint(12),glowDeep:alertTint(44),glowMid:C.regress,glowHot:alertTint(62),glowCore:alertTint(6),rimBottom:alertTint(52),bloom:C.regress},
      stall:{hi:'rgba(245,158,11,0.22)',lo:'rgba(251,191,36,0.09)'}
    }
  };
  function mixHexColor(a,b,t){
    const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
    const [r1,g1,b1]=rgb(a),[r2,g2,b2]=rgb(b);
    const hx=(x,y)=>Math.round(x+(y-x)*t).toString(16).padStart(2,'0');
    return '#'+hx(r1,r2)+hx(g1,g2)+hx(b1,b2);
  }
  function glassOrbDefs(key,spec,isLight){
    const bloomPeak=isLight?0.20:0.72;
    const bloomMid=isLight?0.09:0.34;
    const bloomSoft=isLight?0.025:0.12;
    const haloPeak=isLight?0.18:0.68;
    const haloMid=isLight?0.07:0.28;
    const rimTop=isLight?'rgba(255,255,255,0.42)':'rgba(255,255,255,0.34)';
    const rimUpper=isLight?'rgba(255,255,255,0.26)':'rgba(255,255,255,0.14)';
    const rimMid=isLight?'rgba(255,255,255,0.14)':'rgba(255,255,255,0.06)';
    return [
      // Keep the reading on an opaque face. All offsets scale with the orb's bounding box.
      `<radialGradient id="ls-${key}" cx=".5" cy=".3" r=".7">
        <stop stop-color="${spec.baseTop}"/><stop offset=".44" stop-color="${spec.baseMid}"/>
        <stop offset=".64" stop-color="${spec.baseMid}"/><stop offset=".88" stop-color="${spec.glowDeep}"/>
        <stop offset="1" stop-color="${spec.glowMid}"/>
      </radialGradient>`,
      `<linearGradient id="orb-crescent-${key}" x1="0" y1=".6" x2="0" y2="1">
        <stop stop-color="${spec.glowDeep}" stop-opacity="0"/>
        <stop offset=".18" stop-color="${spec.glowDeep}" stop-opacity=".16"/>
        <stop offset=".54" stop-color="${spec.glowMid}" stop-opacity=".52"/>
        <stop offset=".84" stop-color="${spec.glowHot}" stop-opacity=".68"/>
        <stop offset="1" stop-color="${spec.glowHot}" stop-opacity=".72"/>
      </linearGradient>`,
      `<radialGradient id="orb-core-${key}" cx=".5" cy="1" r=".4">
        <stop stop-color="${spec.glowCore}" stop-opacity=".36"/>
        <stop offset=".32" stop-color="${spec.glowHot}" stop-opacity=".32"/>
        <stop offset=".68" stop-color="${spec.glowMid}" stop-opacity=".17"/>
        <stop offset="1" stop-color="${spec.glowDeep}" stop-opacity="0"/>
      </radialGradient>`,
      `<linearGradient id="orb-rim-${key}" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="${rimTop}"/><stop offset=".18" stop-color="${rimUpper}"/>
        <stop offset=".52" stop-color="${rimMid}"/><stop offset=".78" stop-color="${spec.glowMid}" stop-opacity=".52"/>
        <stop offset=".93" stop-color="${spec.glowHot}" stop-opacity=".64"/>
        <stop offset="1" stop-color="${spec.rimBottom}" stop-opacity=".68"/>
      </linearGradient>`,
      // Wide atmospheric outer bloom radiating below the glowing arc
      `<radialGradient id="orb-bloom-${key}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${spec.bloom}" stop-opacity="${bloomPeak}"/><stop offset="38%" stop-color="${spec.bloom}" stop-opacity="${bloomMid}"/><stop offset="68%" stop-color="${spec.bloom}" stop-opacity="${bloomSoft}"/><stop offset="100%" stop-color="${spec.bloom}" stop-opacity="0"/></radialGradient>`,
      // Tight rim-bleed outer halo right beneath the incandescent bottom edge
      `<radialGradient id="orb-halo-${key}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${spec.glowHot}" stop-opacity="${haloPeak}"/><stop offset="46%" stop-color="${spec.bloom}" stop-opacity="${haloMid}"/><stop offset="78%" stop-color="${spec.bloom}" stop-opacity="0.04"/><stop offset="100%" stop-color="${spec.bloom}" stop-opacity="0"/></radialGradient>`
    ].join('');
  }
  // The base stays opaque over the links. Blend neighbouring hues along the
  // perimeter and soften them behind the readings with a translucent wash.
  function softOrbDefs(light) {
    // Centre, upper right, main hue, lower left, lower right.
    const colors = light ? {
      gray:    ['#cdcdcd','#dedede','#dadada','#bdbdbd','#a7a7a7'],
      best:    ['#a4a4a4','#c0c0c0','#b2b2b2','#999999','#909090'],
      blue:    ['#adbaee','#e0ceff','#c1d7ff','#b4b2ed','#a4eee9'],
      green:   ['#93d4af','#dcf6ad','#b5edc9','#98d6bf','#c2f5e5'],
      red:     [alertTint(47),'#ffd5ac',alertTint(34),C.regress,'#ffe1bc'],
      pending: ['#bebebe','#d4d4d4','#dedede','#bcbcbc','#a7a7a7']
    } : {
      gray:    ['#303030','#686868','#535353','#464646','#888888'],
      best:    ['#5e5e5e','#808080','#727272','#616161','#949494'],
      blue:    ['#283278','#9875eb','#527fe7','#403f98','#5fcae8'],
      green:   ['#135036','#87c960','#43ad78','#18674c','#8fddab'],
      red:     ['color-mix(in srgb, var(--ss-anomaly) 52%, black)','#f78967',C.regress,'color-mix(in srgb, var(--ss-anomaly) 68%, black)','#ffb183'],
      pending: ['#383838','#717171','#5b5b5b','#505050','#898989']
    };
    return Object.entries(colors).map(([kind,[center,upper,main,lower,accent]]) =>
      `<linearGradient id="orb-soft-${kind}" x1=".77" y1=".13" x2=".23" y2=".87">
        <stop stop-color="${upper}"/><stop offset=".48" stop-color="${main}"/><stop offset="1" stop-color="${lower}"/>
      </linearGradient>
      <radialGradient id="orb-accent-${kind}" cx=".7" cy="1" r=".4" gradientTransform="translate(-.35 0) scale(1.5 1)">
        <stop stop-color="${accent}" stop-opacity=".76"/>
        <stop offset=".38" stop-color="${accent}" stop-opacity=".65"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="orb-depth-${kind}" cx=".46" cy=".54" r=".55" fx=".42" fy=".57">
        <stop stop-color="${center}" stop-opacity=".86"/>
        <stop offset=".26" stop-color="${center}" stop-opacity=".79"/>
        <stop offset=".52" stop-color="${center}" stop-opacity=".58"/>
        <stop offset=".8" stop-color="${center}" stop-opacity=".19"/>
        <stop offset="1" stop-color="${center}" stop-opacity="0"/>
      </radialGradient>`
    ).join('') + `
    <linearGradient id="orb-soft-border" x1=".2" y1=".1" x2=".8" y2=".9">
      <stop stop-color="#fff" stop-opacity=".15"/>
      <stop offset=".55" stop-color="#fff" stop-opacity=".06"/>
      <stop offset="1" stop-color="#fff" stop-opacity=".08"/>
    </linearGradient>
    <filter id="orb-grain" x="0" y="0" width="1" height="1">
      <feTurbulence type="fractalNoise" baseFrequency=".83" numOctaves="3" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
    <pattern id="orb-grain-tile" patternUnits="userSpaceOnUse" width="80" height="80">
      <rect width="80" height="80" filter="url(#orb-grain)"/>
    </pattern>`;
  }
  function buildLandscapeGradients(){
    const defs=$('stageDefs');if(!defs)return;
    const isLight=state.theme==='light';
    const pal=LS_PALETTES[isLight?'light':'dark'];
    const out=[];
    // Dense 45-degree architectural green diagonal hatch for sub-target (<220us) regions across all 3 views.
    out.push(`<linearGradient id="ls-stall" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${pal.stall.hi}"/><stop offset="100%" stop-color="${pal.stall.lo}"/></linearGradient>`);
    const hatchBg=isLight?'rgba(16, 185, 129, 0.055)':'rgba(16, 185, 129, 0.045)';
    const hatchStroke=isLight?'rgba(5, 150, 105, 0.20)':'rgba(52, 211, 153, 0.22)';
    out.push(`<pattern id="targetZoneHatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="${hatchBg}"/><line x1="0" y1="0" x2="0" y2="7" stroke="${hatchStroke}" stroke-width="1.15"/></pattern>`);
    out.push(softOrbDefs(isLight));
    // Shared glass dome specular highlight
    out.push(`<radialGradient id="orb-top-spec" cx="50%" cy="4%" r="56%" fx="50%" fy="0%"><stop offset="0%" stop-color="#ffffff" stop-opacity="${isLight?'0.10':'0.13'}"/><stop offset="20%" stop-color="#ffffff" stop-opacity="${isLight?'0.035':'0.045'}"/><stop offset="52%" stop-color="#ffffff" stop-opacity="0.015"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`);
    // Blue: subtle progressive luminance / cyan shift as the round advances.
    for(let wave=0;wave<=8;wave++){
      const t=Math.min(1,wave/7);
      out.push(glassOrbDefs(`blue-${wave}`,{
        ...pal.blue,
        glowMid:mixHexColor(pal.blue.glowMid,pal.blue.warmMid,t*0.36),
        glowHot:mixHexColor(pal.blue.glowHot,pal.blue.warmHot,t*0.32)
      },isLight));
    }
    out.push(glassOrbDefs('gray',pal.gray,isLight));
    out.push(glassOrbDefs('best',pal.best,isLight));
    out.push(glassOrbDefs('green',pal.green,isLight));
    out.push(glassOrbDefs('red',pal.red,isLight));
    out.push(glassOrbDefs('pending',pal.gray,isLight));
    // Fixed-size userSpaceOnUse arrowhead so rollback arcs keep a crisp tip at any stroke width.
    out.push(`<marker id="ls-rollback-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" markerUnits="userSpaceOnUse" orient="auto"><path d="M 0 0 L 8 4 L 0 8 Z" fill="var(--ss-anomaly)"/></marker>`);
    for(const [kind,ink] of Object.entries({gray:C.neutral,red:'var(--ss-anomaly)',green:'var(--ss-pass)',pending:'var(--ss-text-muted)'}))out.push(`<marker id="ls-arrow-${kind}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M 0 0 L 8 4 L 0 8 Z" fill="${ink}"/></marker>`);
    defs.innerHTML=out.join('');
  }
  function isLocalBestOrb(r,adopted){
    return Boolean(r.promotedSpine && r.parentId && !r.isRunning && !adopted);
  }
  function orbLabel(r,adopted){
    return adopted ? `✓ ${r.id}` : isLocalBestOrb(r,adopted) ? `★ ${r.id}` : r.id;
  }
  function orbKindKey(r,adopted){
    if(r.isRunning)return 'pending';
    if(adopted)return 'green';
    if(!r.buildOk||!r.testsOk||['#4','#7'].includes(r.id)||(state.contract.p1GuardrailEnabled&&r.p1RegressionPct>state.contract.p1MaxRegressionPct))return 'red';
    return isLocalBestOrb(r,adopted)?'best':'gray';
  }
  function createGlassOrbOverlays(g,cx,cy,r,kind,alpha){
    const family = kind.split('-')[0];
    g.style.setProperty('--orb-glow', LS_PALETTES.light[family==='pending'?'gray':family].bloom);
    g.style.setProperty('--soft-orb-fill', `url(#orb-soft-${family})`);
    const softFace = svgEl('g', {class:'orb-soft-face', 'pointer-events':'none', 'aria-hidden':'true'},g);
    const softAccent=svgEl('circle',{r:100,fill:`url(#orb-accent-${family})`},softFace);
    const softDepth=svgEl('circle',{r:100,fill:`url(#orb-depth-${family})`},softFace);
    svgEl('circle',{r:100,fill:'url(#orb-grain-tile)',opacity:.045},softFace);
    svgEl('circle',{r:99,fill:'none',stroke:'url(#orb-soft-border)','stroke-width':2},softFace);
    const softPrune = svgEl('path',{class:'orb-soft-prune', fill:'none',stroke:'var(--bubble-ink)',
      transform:'translate(0 12) scale(.84)', 'stroke-width':2.5, 'stroke-linecap':'round',
      d:'M-4 61 a4 4 0 1 1 -8 0 a4 4 0 1 1 8 0 M-4 77 a4 4 0 1 1 -8 0 a4 4 0 1 1 8 0 M-5 64 L11 80 M-5 74 L11 58'},softFace);

    const orbCrescentEl=svgEl('circle',{cx,cy,r,fill:`url(#orb-crescent-${kind})`,opacity:alpha*0.42,class:'orb-crescent','pointer-events':'none'},g);
    const orbCoreEl=svgEl('circle',{cx,cy,r,fill:`url(#orb-core-${kind})`,opacity:alpha*0.30,class:'orb-core','pointer-events':'none'},g);
    const orbSpecEl=svgEl('circle',{cx,cy,r,fill:'url(#orb-top-spec)',opacity:alpha*0.72,class:'orb-spec','pointer-events':'none'},g);
    const orbRimEl=svgEl('circle',{cx,cy,r:Math.max(0,r-0.65),fill:'none',stroke:`url(#orb-rim-${kind})`,'stroke-width':1.15,opacity:alpha*0.72,class:'orb-rim','pointer-events':'none'},g);
    return {softFace,softAccent,softDepth,softPrune,orbCrescentEl,orbCoreEl,orbSpecEl,orbRimEl};
  }
  function formatOrbNumericText(el,rawText){
    const str=String(rawText||'').trim();
    const m=str.match(/^([0-9]+(?:\.[0-9]+)?)\s*(μs|KB|×)$/);
    el.textContent='';
    if(m){
      el.appendChild(document.createTextNode(m[1]));
      const unit=svgEl('tspan',{class:'orb-unit','font-size':'0.46em','font-weight':'600','fill-opacity':'0.84',dx:m[2]==='×'?'0.5':'1.8'},el);
      unit.textContent=m[2];
    } else {
      const span=svgEl('tspan',{'font-size':/[\u3000-\u9fff]/.test(str)?'0.74em':'1em'},el);
      span.textContent=str;
    }
    return el;
  }
  function styleOrbLabels(id,idEl,kickerEl,heroEl,subEl,statusEl) {
    // Keep the symbol, hover title and line-through on the original text element.
    for(const label of [idEl,kickerEl]){
      const text=label.textContent;
      const index=text.indexOf(id);
      if(index<0)continue;
      label.textContent=text.slice(0,index);
      const small = label===idEl && Number(label.getAttribute('font-size'))<=11;
      svgEl('tspan',{class:'orb-run-id','fill-opacity':small ? .75 : .68},label).textContent=id;
      label.append(text.slice(index+id.length));
    }
    // The expanded layout has room for the full gap on either side of the divider.
    kickerEl.setAttribute('dy',-1.5);
    for(const line of [heroEl,subEl,statusEl])line?.setAttribute('dy',1.5);
  }
  function alignCompactOrbLabels(n) {
    const reading = n.valEl || n.metricEl;
    const radius = n.labelRadius ?? n.baseR;
    const halfGap = Math.min(1.5, radius * .04);
    let idShift = -halfGap, readingShift = halfGap;
    if (state.skin === 'soft-gradient') {
      // Retain the extra clearance for the pruning mark.
      const lift = isPrunedRun(n.run) ? .09 : 0;
      idShift += -radius * (.26 + lift) - (n.idY ?? n.idOffsetY);
      readingShift += radius * (.19 - lift) - (n.valY ?? n.metricOffsetY);
    }
    n.idEl.setAttribute('dy',idShift.toFixed(2));
    reading.setAttribute('dy',readingShift.toFixed(2));
  }
  function updateGlassOrbAttrs(n,cx,cy,r,alpha,detailOp){
    const f=v=>v.toFixed(2);
    const a=Math.max(0,Math.min(1,alpha));
    const d=Math.max(0,Math.min(1,detailOp||0));
    n.softFace.setAttribute('transform',`translate(${f(cx)} ${f(cy)}) scale(${r/100})`);
    n.softFace.setAttribute('opacity',f(a));
    n.softPrune.setAttribute('opacity',f(.6*(1-d)));
    const compactRadius = Math.min(n.baseR,r);
    if (n.labelRadius !== compactRadius) {
      n.labelRadius = compactRadius;
      n.g.style.setProperty('--orb-radius',f(compactRadius)+'px');
      alignCompactOrbLabels(n);
    }
    if(n.orbBloomEl){
      const bloomOp=r<14?0:a*(0.26+d*0.74);
      n.orbBloomEl.setAttribute('cx',f(cx));
      n.orbBloomEl.setAttribute('cy',f(cy+r*(0.24+d*0.04)));
      n.orbBloomEl.setAttribute('r',f(r*(1.24+d*0.30)));
      n.orbBloomEl.setAttribute('opacity',bloomOp.toFixed(3));
    }
    if(n.orbHaloEl){
      const haloOp=r<14?0:a*(0.22+d*0.74);
      n.orbHaloEl.setAttribute('cx',f(cx));
      n.orbHaloEl.setAttribute('cy',f(cy+r*(0.14+d*0.03)));
      n.orbHaloEl.setAttribute('r',f(r*(1.08+d*0.14)));
      n.orbHaloEl.setAttribute('opacity',haloOp.toFixed(3));
    }
    if(n.orbCrescentEl){
      n.orbCrescentEl.setAttribute('cx',f(cx));
      n.orbCrescentEl.setAttribute('cy',f(cy));
      n.orbCrescentEl.setAttribute('r',f(r));
      n.orbCrescentEl.setAttribute('opacity',(a*(0.42+d*0.58)).toFixed(3));
    }
    if(n.orbCoreEl){
      n.orbCoreEl.setAttribute('cx',f(cx));
      n.orbCoreEl.setAttribute('cy',f(cy));
      n.orbCoreEl.setAttribute('r',f(r));
      n.orbCoreEl.setAttribute('opacity',(a*(0.30+d*0.70)).toFixed(3));
    }
    if(n.orbSpecEl){
      n.orbSpecEl.setAttribute('cx',f(cx));
      n.orbSpecEl.setAttribute('cy',f(cy));
      n.orbSpecEl.setAttribute('r',f(r));
      n.orbSpecEl.setAttribute('opacity',(a*(0.68+d*0.32)).toFixed(3));
    }
    if(n.orbRimEl){
      n.orbRimEl.setAttribute('cx',f(cx));
      n.orbRimEl.setAttribute('cy',f(cy));
      n.orbRimEl.setAttribute('r',f(Math.max(0,r-0.65)));
      n.orbRimEl.setAttribute('stroke-width',(r<14?0.9:1.15+d*0.60).toFixed(2));
      n.orbRimEl.setAttribute('opacity',(a*(0.72+d*0.28)).toFixed(3));
    }
  }
  function landscapeHoverR(baseR){
    return Math.round(Math.max(86,Math.min(98,baseR*1.45))*10)/10;
  }
  const prefersReducedMotion=()=>Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const numeric=r=>!r.isRunning && Number.isFinite(r.p0Latency) && r.p0Latency>0;
  const measure=(r,key)=>key==='vec'?(Number.isFinite(r.vecKB)?r.vecKB:null):numeric(r)?key==='speedup'?482/r.p0Latency:r.p0Latency:null;
  function runColor(r) {
    if(r.isRunning)return 'var(--bubble-pending-fill)';
    if(r.id==='#11' && D.evaluateRun(r,state.contract).overall==='pass')return C.adopted;
    if(!r.buildOk || !r.testsOk || ['#4','#7'].includes(r.id) || (state.contract.p1GuardrailEnabled && r.p1RegressionPct>state.contract.p1MaxRegressionPct))return C.regress;
    return C.neutral;
  }
  function isAdoptedChampion(r) {
    return !r.isRunning && r.id==='#11' && D.evaluateRun(r,state.contract).overall==='pass';
  }
  function isRunSelected(r) {
    return state.selectedCompareIds.includes(r.id) || (state.inspectorOpen && state.selectedRunId===r.id);
  }
  function stageText(root,x,y,content,options={}) {
    const t=svgEl('text',{x,y,fill:C.muted,'font-size':11,'font-family':'ui-monospace, SFMono-Regular, monospace',...options},root);t.textContent=content;return t;
  }
  function stageLine(root,x1,y1,x2,y2,options={}) {return svgEl('line',{x1,y1,x2,y2,stroke:C.line,'stroke-width':1,...options},root);}
  function promoteOrbNode(nodesLayer,g) {
    if (!nodesLayer || !g || nodesLayer.lastElementChild === g) return;
    // Detaching a focused orb fires blur mid-focus and clears its predecessor chain.
    if (document.activeElement !== g) nodesLayer.appendChild(g);
    else if (nodesLayer.moveBefore) nodesLayer.moveBefore(g, null);
    else while (g.nextElementSibling) nodesLayer.insertBefore(g.nextElementSibling, g);
  }
  function syncLandscapeSelection() {
    if(state.canvasScheme!=='landscape')return;
    const nodes=document.querySelectorAll('#scene .landscape-bubble');
    if(!nodes.length)return;
    const nodesLayer=document.querySelector('#scene .landscape-nodes-layer');
    nodes.forEach(g=>{
      const id=g.dataset.runId, r=state.runs.find(t=>t.id===id);
      if(!r)return;
      const sel=isRunSelected(r);
      g.setAttribute('aria-pressed',String(sel));
      if(sel && nodesLayer)promoteOrbNode(nodesLayer,g);
    });
    if(landscapeEngine && landscapeEngine.hoveredId && landscapeEngine.nodes[landscapeEngine.hoveredId] && nodesLayer){
      promoteOrbNode(nodesLayer, landscapeEngine.nodes[landscapeEngine.hoveredId].g);
    }
  }
  function selectStageRun(r,e={}) {
    if(e.shiftKey||e.metaKey||e.ctrlKey||state.multiSelectMode)toggleCompareSelection(r.id);
    else {
      state.selectedRunId=r.id;state.selectedLaneId=null;state.bullseyeFocusId=r.id;state.inspectorOpen=true;
      if(state.canvasScheme==='landscape'){syncLandscapeSelection();renderCompareFloatBar();renderInspectorPopover();}
      else {renderOpenStage();renderInspectorPopover();}
    }
  }
  function isPrunedRun(r) { return state.lanes.some(l=>l.id===r.laneId && l.status==='pruned'); }

  // ---- Shared business semantics, mirrored natively across all canvas schemes ----
  const INTERVENTION_INK = '#b58aff';
  const AXIS_LANE_IDS = { incore: 'lane-incore', memory: 'lane-memory', dispatch: 'lane-dispatch', host: 'lane-host' };
  const CALLOUT_LANE_IDS = { '#7': 'lane-memory', '#9': 'lane-incore', '#10': 'lane-dispatch', '#11': 'lane-fork' };
  function isContractInvalidated(runId) {
    return state.contract.epochNum >= 3 && (runId === '#7' || runId === '#10');
  }
  function laneForRun(r) {
    if (!r) return null;
    const id = CALLOUT_LANE_IDS[r.id] || r.laneId;
    return state.lanes.find(l => l.id === id) || null;
  }
  function buildLandscapeRollbackPath(a, b) {
    if (!a || !b) return '';
    const sx = a.cx - a.r * 0.24;
    const sy = a.cy - a.r - 8;
    const targetBelow = b.cy >= a.cy - 4;
    // Approach the target from its top (or lower-left) shoulder, never through a same-wave sibling.
    const ex = b.cx - b.r * (targetBelow ? 0.06 : 0.28);
    const ey = b.cy + (targetBelow ? -(b.r + 8) : (b.r + 8));
    const arcY = Math.min(sy, ey) - 26;
    const c1x = sx + (ex - sx) * 0.22, c2x = sx + (ex - sx) * 0.78;
    return `M ${sx.toFixed(2)} ${sy.toFixed(2)} C ${c1x.toFixed(2)} ${arcY.toFixed(2)}, ${c2x.toFixed(2)} ${arcY.toFixed(2)}, ${ex.toFixed(2)} ${ey.toFixed(2)}`;
  }

  function landscapeRadius(r,bounds) {
    const wave=Math.max(0,r.round??0);
    const base=WAVE_RADII[Math.min(wave,WAVE_RADII.length-1)];
    if(!bounds)return base;
    const plotW=bounds.right-bounds.left, plotH=bounds.bottom-bounds.top;
    const scale=Math.min(1,Math.max(.76,Math.min(plotW/960,plotH/360)));
    return Math.round(base*scale*10)/10;
  }
  function formatLandscapeReading(r,metric) {
    if(r.isRunning)return '待采样';
    if(!r.buildOk)return metric==='vec'?'静态越界':'× 拦截';
    const val=measure(r,metric);
    if(val==null)return '—';
    if(metric==='speedup')return val.toFixed(2)+'×';
    if(metric==='vec')return Math.round(val)+'KB';
    return Math.round(val)+'μs';
  }
  function orbDetailStatus(r) {
    if (isPrunedRun(r)) return '已剪枝';
    return isLocalBestOrb(r,isAdoptedChampion(r)) ? '曾任 v1 合规最优' : '';
  }
  function getLandscapeHoverDetail(r,metric) {
    const axisName=r.id==='#11'?'尾块快路径':r.id==='#0'?'基线实现':(D.AXIS_META[r.axis]?.name||'调优分支');
    const kicker=`${r.id} · ${axisName}`;
    let hero='—';
    if(r.isRunning)hero='待采样';
    else if(!r.buildOk)hero=metric==='vec'&&Number.isFinite(r.vecKB)?`${Math.round(r.vecKB)} KB`:'× 拦截';
    else {
      const val=measure(r,metric);
      if(val!=null){
        hero=metric==='speedup'?`${val.toFixed(2)}×`:metric==='vec'?`${Math.round(val)} KB`:`${val.toFixed(1)} μs`;
      }
    }
    let sub='';
    if(r.isRunning)sub='候选分支 · 待采样';
    else if(!r.buildOk)sub=`Vec ${r.vecKB||234}KB 越界拦截`;
    else if(isAdoptedChampion(r))sub='6/6 全门禁通过';
    else if(state.contract.p1GuardrailEnabled && r.p1RegressionPct>state.contract.p1MaxRegressionPct)sub=`泛化 +${r.p1RegressionPct.toFixed(1)}% 违例`;
    else if(r.id==='#0')sub='1.00× · 核组极差 2.50×';
    else if(r.id==='#4')sub='Golden 未过 · 根因待核查';
    else if(r.id==='#7')sub='原位写回 · 性能回退';
    else {
      const sp=numeric(r)?`${(482/r.p0Latency).toFixed(2)}×`:'';
      const base=r.shortLabel||'演进实验';
      sub=sp?`${base} · ${sp}`:base;
    }
    const specialCue=isContractInvalidated(r.id)
      ? (r.id==='#10'?'v3 契约失效 · 泛化 +5.5%':'v3 契约失效 · 性能回退')
      : null;
    if(specialCue)sub=specialCue;
    const visualLen=str=>[...str].reduce((acc,ch)=>acc+(/[\u3000-\u9fff]/.test(ch)?1.8:1),0);
    if(!specialCue&&visualLen(sub)>25){
      let out='', w=0;
      for(const ch of sub){const cw=/[\u3000-\u9fff]/.test(ch)?1.8:1;if(w+cw>23.5)break;out+=ch;w+=cw;}
      sub=out.trimEnd()+'…';
    }
    return {kicker,hero,sub,status:orbDetailStatus(r)};
  }
  function getAncestryIds(runId) {
    const set=new Set([runId]);
    let cur=state.runs.find(r=>r.id===runId);
    while(cur && cur.parentId){set.add(cur.parentId);cur=state.runs.find(r=>r.id===cur.parentId);}
    return set;
  }
  function stopLandscapeEngine() {
    if(landscapeEngine && landscapeEngine.rafId){
      cancelAnimationFrame(landscapeEngine.rafId);
      landscapeEngine.rafId=0;
    }
    landscapeEngine=null;
  }
  // Preserve first appearance across renderAll, resize and metric changes.
  const ORB_ENTER_MS=440;
  function scheduleOrbEntries(){
    if(state.canvasScheme==='swimlane'){generatingRound=null;orbStarts.clear();return;}
    const now=performance.now(), reduced=prefersReducedMotion();
    const ids=new Set(state.runs.map(r=>r.id));
    for(const id of orbStarts.keys())if(!ids.has(id))orbStarts.delete(id);
    const fresh=state.runs.filter(r=>!orbStarts.has(r.id));
    const firstRound=Math.min(...fresh.map(r=>r.round??0));
    for(const r of state.runs){
      if(reduced)orbStarts.set(r.id,-Infinity);
      else if(!orbStarts.has(r.id))orbStarts.set(r.id,now+Math.min(8,(r.round??0)-firstRound)*48);
    }
  }
  function smoothRamp(t){
    const x=Math.max(0,Math.min(1,t));
    return x*x*(3-2*x);
  }
  function paintGeneratingOrb(eng,n,active){
    if(Boolean(n.generating)===active)return;
    n.generating=active;
    const kind=active?`blue-${n.wave}`:orbKindKey(n.run,n.adopted);
    const family=active?'blue':kind;
    n.g.style.setProperty('--orb-glow',LS_PALETTES.light[family==='pending'?'gray':family].bloom);
    n.g.style.setProperty('--soft-orb-fill',`url(#orb-soft-${family})`);
    n.softAccent.setAttribute('fill',`url(#orb-accent-${family})`);
    n.softDepth.setAttribute('fill',`url(#orb-depth-${family})`);
    n.discEl.setAttribute('fill',`url(#ls-${kind})`);
    n.orbRimEl.setAttribute('stroke',`url(#orb-rim-${kind})`);
    for(const [layer,el] of [['bloom',n.orbBloomEl],['halo',n.orbHaloEl],['crescent',n.orbCrescentEl],['core',n.orbCoreEl]]){
      el.setAttribute('fill',`url(#orb-${layer}-${kind})`);
    }
    const ink=active?C.accent:n.color;
    n.guardEl?.setAttribute('stroke',ink);
    const range=eng.whiskerRefs?.find(ref=>ref.id===n.id);
    if(range)for(const el of [range.line,range.cap0,range.cap1])el.setAttribute('stroke',ink);
    for(const edge of eng.edges)if(edge.to===n.id){
      edge.el.setAttribute('stroke',ink);
      edge.arrow?.setAttribute('stroke',ink);
    }
  }
  function enterOrb(eng,n,now){
    const t=(now-orbStarts.get(n.id))/ORB_ENTER_MS;
    const dot=Math.min(3,n.baseR);
    n.curR=t<0?0:t<.56
      ?dot+(n.baseR*1.06-dot)*smoothRamp(t/.56)
      :n.baseR*(1+.06*(1-smoothRamp((t-.56)/.44)));
    n.curAlpha=t<0?0:n.restAlpha*(.7+.3*smoothRamp(t/.24));
    n.entryLabel=smoothRamp((t-.29)/.25);
    n.entryEdge=smoothRamp(t/.5);
    n.entered=t>=1;
    paintGeneratingOrb(eng,n,t>=0 && !n.entered && state.act===1 && state.activeView==='canvas'
      && generatingRound?.round===n.wave && orbStarts.get(n.id)>=generatingRound.since);
  }
  function finishOrbEntries(eng){
    for(const n of Object.values(eng.nodes)){
      paintGeneratingOrb(eng,n,false);
      orbStarts.set(n.id,-Infinity);
      n.entered=true;
      n.entryEdge=1;
    }
  }
  function applyLandscapeNodeAttrs(n) {
    const cx=n.curCx, cy=n.curCy, r=Math.max(0,n.curR);
    const hitR=Math.max(r,12);
    n.hitEl.setAttribute('cx',cx.toFixed(2));
    n.hitEl.setAttribute('cy',cy.toFixed(2));
    n.hitEl.setAttribute('r',hitR.toFixed(2));
    n.discEl.setAttribute('cx',cx.toFixed(2));
    n.discEl.setAttribute('cy',cy.toFixed(2));
    n.discEl.setAttribute('r',r.toFixed(2));
    n.discEl.setAttribute('opacity',n.curAlpha.toFixed(3));
    const detailOp=Math.max(0,Math.min(1,n.curDetailAlpha));
    updateGlassOrbAttrs(n,cx,cy,r,n.curAlpha,detailOp);
    if(n.pulseEl){
      n.pulseEl.setAttribute('cx',cx.toFixed(2));
      n.pulseEl.setAttribute('cy',cy.toFixed(2));
    }
    const compactOp=Math.max(0,Math.min(1,n.curCompactAlpha*n.curAlpha));
    n.compactGroup.setAttribute('opacity',compactOp.toFixed(3));
    n.idEl.setAttribute('x',(cx+n.idX).toFixed(2));
    n.idEl.setAttribute('y',(cy+n.idY).toFixed(2));
    n.valEl.setAttribute('x',(cx+n.valX).toFixed(2));
    n.valEl.setAttribute('y',(cy+n.valY).toFixed(2));
    n.detailGroup.setAttribute('opacity',detailOp.toFixed(3));
    n.kickerEl.setAttribute('x',cx.toFixed(2));
    n.kickerEl.setAttribute('y',(cy+n.detailKickerY).toFixed(2));
    n.dividerEl.setAttribute('x1',(cx-n.detailDivHalf).toFixed(2));
    n.dividerEl.setAttribute('x2',(cx+n.detailDivHalf).toFixed(2));
    n.dividerEl.setAttribute('y1',(cy+n.detailDividerY).toFixed(2));
    n.dividerEl.setAttribute('y2',(cy+n.detailDividerY).toFixed(2));
    n.heroEl.setAttribute('x',cx.toFixed(2));
    n.heroEl.setAttribute('y',(cy+n.detailHeroY).toFixed(2));
    n.subEl.setAttribute('x',cx.toFixed(2));
    n.subEl.setAttribute('y',(cy+n.detailSubY).toFixed(2));
    n.statusEl?.setAttribute('x',cx.toFixed(2));
    n.statusEl?.setAttribute('y',(cy+n.detailStatusY).toFixed(2));
    n.decorGroup.setAttribute('opacity','0');
    n.decorDot.setAttribute('cx',(cx-r*0.34).toFixed(2));
    n.decorDot.setAttribute('cy',(cy-r*0.16).toFixed(2));
    n.decorRect.setAttribute('x',(cx+r*0.24).toFixed(2));
    n.decorRect.setAttribute('y',(cy-r*0.18).toFixed(2));
  }
  function restoreLandscapeDefaultOrder(engine) {
    if(!engine || !engine.nodesLayer || !engine.defaultOrder)return;
    engine.defaultOrder.forEach(id=>{
      const n=engine.nodes[id];
      if(n && n.g)engine.nodesLayer.appendChild(n.g);
    });
    engine.defaultOrder.forEach(id=>{
      const n=engine.nodes[id];
      if(n && n.g && n.run && isRunSelected(n.run))promoteOrbNode(engine.nodesLayer,n.g);
    });
  }
  function updateLandscapeXTickHighlight(engine,runId) {
    const activeNode=runId?engine.nodes[runId]:null;
    Object.entries(engine.xTickEls).forEach(([roundKey,el])=>{
      const match=activeNode && Number(roundKey)===activeNode.wave;
      el.setAttribute('fill',match?activeNode.color:C.muted);
      el.setAttribute('font-weight',match?'600':'400');
    });
    if(engine.waveBandEls){
      Object.entries(engine.waveBandEls).forEach(([roundKey,rect])=>{
        const match=Boolean(activeNode && Number(roundKey)===activeNode.wave);
        rect.classList.toggle('is-hovered',match);
      });
    }
  }
  function landscapeCalloutIdForRun(r,calloutRefs) {
    if(!r || r.id==='#0' || !calloutRefs || !calloutRefs.length)return null;
    if(calloutRefs.some(c=>c.id===r.id))return r.id;
    if(r.laneId){
      const byLane=calloutRefs.find(c=>c.laneId===r.laneId);
      if(byLane)return byLane.id;
    }
    if(r.axis){
      const byAxis=calloutRefs.find(c=>c.axis===r.axis);
      if(byAxis)return byAxis.id;
    }
    return null;
  }
  function sectorLabelActiveFill(run) {
    const isLight=state.theme==='light';
    if(!run || run.isRunning)return isLight?'#0F172A':'#F8FAFC';
    if(isAdoptedChampion(run))return isLight?'#065F46':'#6EE7B7';
    if(runColor(run)===C.regress)return C.regress;
    return 'var(--ss-text-secondary)';
  }
  function applyLandscapeCalloutEmphasis(eng,run) {
    const activeId=run?landscapeCalloutIdForRun(run,eng.calloutRefs):null;
    eng.activeCalloutId=activeId;
    const semCol=run?runColor(run):C.muted;
    eng.calloutRefs.forEach(c=>{
      const isMatch=Boolean(activeId && c.id===activeId);
      c.group.classList.toggle('is-method-active',isMatch);
      c.pathEl.setAttribute('stroke',isMatch?semCol:C.muted);
      c.pathEl.setAttribute('stroke-width',isMatch?'1.8':'0.85');
      c.pathEl.setAttribute('opacity',isMatch?'0.92':'0.68');
      if(c.pillEl){
        c.pillEl.setAttribute('opacity',isMatch?'1':'0');
        c.pillEl.setAttribute('stroke',isMatch?semCol:'var(--callout-pill-border)');
      }
      if(c.dotEl){
        c.dotEl.setAttribute('opacity',isMatch?'1':'0');
        c.dotEl.setAttribute('fill',isMatch?semCol:C.muted);
      }
    });
  }
  function setLandscapeHover(runId) {
    const eng=landscapeEngine;
    if(!eng || state.canvasScheme!=='landscape')return;
    const nextId=runId && eng.nodes[runId]?runId:null;
    if(eng.hoveredId===nextId)return;
    eng.hoveredId=nextId;
    eng.chain=nextId?getPredecessorChain(nextId,Object.values(eng.nodes).map(n=>n.run)):null;
    if(eng.chain){
      eng.chain.chain.forEach((r,i)=>{eng.nodes[r.id].tagTx.textContent=String(i);});
      buildBullseyeBreadcrumb(eng);
    }
    const focusRun=nextId?eng.nodes[nextId].run:null;
    if(nextId){
      eng.lastHoveredId=nextId;
      eng.entering=false;
      finishOrbEntries(eng);
      promoteOrbNode(eng.nodesLayer,eng.nodes[nextId].g);
      const tip=$('demoHoverTip');
      if(tip)tip.hidden=true;
    } else {
      restoreLandscapeDefaultOrder(eng);
    }
    applyLandscapeCalloutEmphasis(eng,focusRun);
    updateLandscapeXTickHighlight(eng,nextId);
    ensureLandscapeLoop();
  }
  function clearLandscapeHoverIfMatch(runId) {
    if(landscapeEngine && landscapeEngine.hoveredId===runId){
      setLandscapeHover(null);
    }
  }
  function ensureLandscapeLoop() {
    const eng=landscapeEngine;
    if(!eng)return;
    if(prefersReducedMotion()){
      stepLandscapeEngine(performance.now(),true);
      return;
    }
    if(!eng.rafId){
      eng.lastNow=performance.now();
      eng.rafId=requestAnimationFrame(landscapeTick);
    }
  }
  function landscapeTick(now) {
    const eng=landscapeEngine;
    if(!eng || state.activeView !== 'canvas'){ if(eng) eng.rafId=0; return; }
    eng.rafId=0;
    const keepRunning=stepLandscapeEngine(now,false);
    if($('stageAlertStrip') && !$('stageAlertStrip').hidden) positionStageAlertStrip();
    if($('stageEvidenceCard') && !$('stageEvidenceCard').hidden) positionStageEvidenceCard();
    if(keepRunning && landscapeEngine===eng){
      eng.rafId=requestAnimationFrame(landscapeTick);
    }
  }
  function stepLandscapeEngine(now,snap) {
    const eng=landscapeEngine;
    if(!eng)return false;
    const dt=snap?1:Math.min(0.05,Math.max(0.001,(now-(eng.lastNow||now))/1000));
    eng.lastNow=now;
    const lerp=(a,b,k)=>a+(b-a)*k;
    let activeMotion=false;

    // 1. Optional Y-axis lens morphing
    if(eng.morph){
      const m=eng.morph;
      const raw=snap?1:Math.min(1,(now-m.t0)/m.dur);
      const k=raw*raw*(3-2*raw);
      const curPos={};
      Object.entries(m.next.positions).forEach(([id,np])=>{
        const pp=m.prev.positions[id]||np;
        const n=eng.nodes[id];
        if(n){
          n.baseCx=lerp(pp.cx,np.cx,k);
          n.baseCy=lerp(pp.cy,np.cy,k);
          n.baseR=lerp(pp.r,np.r,k);
          n.hoverR=landscapeHoverR(n.baseR);
          n.curCx=n.baseCx;
          n.curCy=n.baseCy;
          curPos[id]={cx:n.curCx,cy:n.curCy,r:n.baseR};
        }
      });
      if(eng.stallLabel && curPos['#6'] && curPos['#8'] && curPos['#9']){
        const anchor=buildStallHullPath(curPos['#6'],curPos['#8'],curPos['#9']);
        eng.stallPath.setAttribute('d',anchor.d);
        eng.stallLabel.setAttribute('x',anchor.labelX);
        eng.stallLabel.setAttribute('y',anchor.labelY);
      }
      if(eng.targetLine && m.prev.targetY!=null){
        const ty=lerp(m.prev.targetY,m.next.targetY,k);
        eng.targetLine.setAttribute('y1',ty);eng.targetLine.setAttribute('y2',ty);
        if(eng.targetLabel)eng.targetLabel.setAttribute('y',targetLabelY(eng.targetZoneRect.y.baseVal.value,ty));
      }
      if(eng.targetZoneRect && m.prev.targetHatchH!=null){
        const curH=Math.max(0,lerp(m.prev.targetHatchH,m.next.targetHatchH,k));
        eng.targetZoneRect.setAttribute('height',curH.toFixed(2));
        eng.targetZoneRect.setAttribute('opacity',curH>0.5?'1':'0');
      }
      eng.whiskerRefs.forEach(({id,line,cap0,cap1,toY0,toY1})=>{
        const cp=curPos[id], prevW=m.prev.whiskers[id];
        if(!cp)return;
        const y0=lerp(prevW?prevW[0]:cp.cy,toY0,k), y1=lerp(prevW?prevW[1]:cp.cy,toY1,k);
        line.setAttribute('x1',cp.cx);line.setAttribute('x2',cp.cx);line.setAttribute('y1',y0);line.setAttribute('y2',y1);
        cap0.setAttribute('x1',cp.cx-5);cap0.setAttribute('x2',cp.cx+5);cap0.setAttribute('y1',y0);cap0.setAttribute('y2',y0);
        cap1.setAttribute('x1',cp.cx-5);cap1.setAttribute('x2',cp.cx+5);cap1.setAttribute('y1',y1);cap1.setAttribute('y2',y1);
      });
      eng.calloutRefs.forEach(({id,pathEl,labelGroup,nextCallout})=>{
        const pc=m.prev.callouts[id]||nextCallout;
        const sx=lerp(pc.startX,nextCallout.startX,k), sy=lerp(pc.startY,nextCallout.startY,k);
        const ex=lerp(pc.elbowX,nextCallout.elbowX,k), ly=lerp(pc.labelY,nextCallout.labelY,k);
        const endX=lerp(pc.lx,nextCallout.lx,k)+6;
        pathEl.setAttribute('d',Math.abs(sy-ly)<1?`M ${sx} ${sy} H ${endX}`:`M ${sx} ${sy} L ${ex} ${ly} H ${endX}`);
        labelGroup.setAttribute('transform',`translate(${endX} ${ly})`);
      });
      if(raw>=1)eng.morph=null;
      else activeMotion=true;
    }

    // 2. Nodes: Entrance spring OR Hover choreography interpolation
    const hovId=eng.hoveredId;
    const kNode=snap?1:(hovId?1-Math.exp(-dt*15):1-Math.exp(-dt*14));
    const kText=snap?1:1-Math.exp(-dt*18);
    let stillEntering=false;

    Object.values(eng.nodes).forEach(n=>{
      if(snap && n.generating)paintGeneratingOrb(eng,n,false);
      if(eng.entering && !snap && !n.entered){
        enterOrb(eng,n,now);
        n.curCompactAlpha=n.entryLabel;
        n.curDetailAlpha=0;
        if(!n.entered)stillEntering=activeMotion=true;
      } else {
        const isFocus=hovId===n.id;
        const onChain=Boolean(eng.chain && eng.chain.ids.has(n.id));
        const isOther=Boolean(hovId) && !onChain;
        const targetR=isFocus?n.hoverR:onChain?Math.min(n.baseR,34):isOther?LANDSCAPE_DOT_R:n.baseR;
        const targetAlpha=onChain?1:isOther?0.32:n.restAlpha;
        const targetCompact=isFocus||isOther?0:1;
        const targetDetail=isFocus?1:0;

        let targetCx=n.baseCx,targetCy=n.baseCy;
        if(isFocus && stageSize.w<=1100) targetCy=Math.min(targetCy,eng.xAxisY-targetR-6);
        if(onChain && !isFocus){
          const focus=eng.nodes[hovId],dx=n.baseCx-focus.baseCx,dy=n.baseCy-focus.baseCy;
          const dist=Math.hypot(dx,dy)||1,clear=focus.hoverR+targetR+18;
          if(dist<clear){targetCx+=dx/dist*(clear-dist);targetCy+=dy/dist*(clear-dist);}
        }
        n.curCx=lerp(n.curCx,targetCx,kNode);n.curCy=lerp(n.curCy,targetCy,kNode);
        if(Math.abs(n.curCx-targetCx)<.05)n.curCx=targetCx;else activeMotion=true;
        if(Math.abs(n.curCy-targetCy)<.05)n.curCy=targetCy;else activeMotion=true;
        n.curR=lerp(n.curR,targetR,kNode);
        n.curAlpha=lerp(n.curAlpha,targetAlpha,kNode);
        n.curCompactAlpha=lerp(n.curCompactAlpha,targetCompact,kText);
        n.curDetailAlpha=lerp(n.curDetailAlpha,targetDetail,kText);

        if(Math.abs(n.curR-targetR)<0.05)n.curR=targetR; else activeMotion=true;
        if(Math.abs(n.curAlpha-targetAlpha)<0.005)n.curAlpha=targetAlpha; else activeMotion=true;
        if(Math.abs(n.curCompactAlpha-targetCompact)<0.005)n.curCompactAlpha=targetCompact; else activeMotion=true;
        if(Math.abs(n.curDetailAlpha-targetDetail)<0.005)n.curDetailAlpha=targetDetail; else activeMotion=true;
      }
      const tagTarget=hovId && eng.chain.ids.has(n.id) && hovId!==n.id?1:0;
      n.curTag=lerp(n.curTag,tagTarget,kText);
      if(Math.abs(n.curTag-tagTarget)<.005)n.curTag=tagTarget;else activeMotion=true;
      n.tagGroup.setAttribute('opacity',n.curTag.toFixed(3));
      const tx=n.curCx+n.curR*.76+6,ty=n.curCy-n.curR*.76-6;
      n.tagBg.setAttribute('cx',tx);n.tagBg.setAttribute('cy',ty);
      n.tagTx.setAttribute('x',tx);n.tagTx.setAttribute('y',ty+3.3);
      const labelScale=hovId && eng.chain.ids.has(n.id) && hovId!==n.id?Math.min(1,34/n.baseR):1;
      n.idEl.setAttribute('font-size',Math.max(10,n.idFontSize*labelScale));
      n.valEl.setAttribute('font-size',Math.max(12,n.valFontSize*labelScale));
      applyLandscapeNodeAttrs(n);
    });
    if(eng.entering && !stillEntering)eng.entering=false;

    // 3. Edges opacity choreography
    const ancestry=eng.chain;
    const kFade=snap?1:1-Math.exp(-dt*13);
    const curves=lineageCurves(eng.nodes,eng.edges);
    eng.edges.forEach((edge,index)=>{
      edge.curve=curves[index];
      edge.el.setAttribute('d',edge.curve.d);
      let targetOp=edge.isPruned?0.22:0.68, targetW=1.65;
      if(!eng.nodes[edge.to].entered && !snap){
        edge.curOpacity=targetOp*eng.nodes[edge.to].entryEdge;
      } else {
        if(hovId){
          const onPath=ancestry.edgeSet.has(edge.from+'>'+edge.to);
          targetOp=onPath?0.95:0.08;
          targetW=onPath?2.2:1.5;
        }
        edge.curOpacity=lerp(edge.curOpacity,targetOp,kFade);
        if(Math.abs(edge.curOpacity-targetOp)<0.005)edge.curOpacity=targetOp; else activeMotion=true;
      }
      edge.el.setAttribute('opacity',edge.curOpacity.toFixed(3));
      edge.curWidth=lerp(edge.curWidth??1.65,targetW,kFade);
      edge.el.setAttribute('stroke-width',edge.curWidth.toFixed(2));
      const onPath=ancestry && ancestry.edgeSet.has(edge.from+'>'+edge.to);
      // Draw the arrow on the exposed part without moving the endpoints.
      edge.arrow.setAttribute('visibility',onPath?'visible':'hidden');
      if(onPath){
        const b=eng.nodes[edge.to], a=eng.nodes[edge.from];
        let lo=a.curCx,hi=b.curCx;
        for(let i=0;i<12;i++){
          const p=pointOnLineage(edge.curve,(lo+hi)/2);
          if(Math.hypot(p.x-b.curCx,p.y-b.curCy)>b.curR+8)lo=p.x;else hi=p.x;
        }
        const tip=pointOnLineage(edge.curve,lo), tail=pointOnLineage(edge.curve,lo-2);
        edge.arrow.setAttribute('d',`M ${tail.x} ${tail.y} L ${tip.x} ${tip.y}`);
      }
    });

    const crumbTarget=hovId?1:0;
    eng.crumbOpacity=lerp(eng.crumbOpacity,crumbTarget,kFade);
    if(Math.abs(eng.crumbOpacity-crumbTarget)<.005)eng.crumbOpacity=crumbTarget;else activeMotion=true;
    eng.breadcrumb.setAttribute('opacity',eng.crumbOpacity.toFixed(3));

    // 3b. Business overlays: rollback arcs, epoch curtain and expert diamonds follow the live node geometry.
    eng.rollbackRefs.forEach(ref=>{
      const an=eng.nodes[ref.id], bn=eng.nodes[ref.to];
      if(an&&bn){
        const a={cx:an.curCx,cy:an.curCy,r:an.curR}, b={cx:bn.curCx,cy:bn.curCy,r:bn.curR};
        ref.path.setAttribute('d',buildLandscapeRollbackPath(a,b));
        const targetBelow=b.cy>=a.cy-4;
        const ex=b.cx-b.r*(targetBelow?0.06:0.28), ey=b.cy+(targetBelow?-(b.r+8):(b.r+8));
        ref.label.setAttribute('x',(ex-6).toFixed(2));
        ref.label.setAttribute('y',(ey-7).toFixed(2));
      }
      const isHover=hovId===ref.id;
      const targetOp=isHover?0.95:(hovId?0.05:0.26);
      ref.curOp=lerp(ref.curOp,targetOp,kFade);
      if(Math.abs(ref.curOp-targetOp)<0.005)ref.curOp=targetOp; else activeMotion=true;
      ref.g.setAttribute('opacity',ref.curOp.toFixed(3));
      ref.path.setAttribute('stroke-width',isHover?'2':'1.3');
      const targetLabel=isHover?1:0;
      ref.curLabel=lerp(ref.curLabel,targetLabel,kFade);
      if(Math.abs(ref.curLabel-targetLabel)<0.005)ref.curLabel=targetLabel; else activeMotion=true;
      ref.label.setAttribute('opacity',ref.curLabel.toFixed(3));
    });
    if(eng.curtainRef){
      const c=eng.curtainRef;
      c.l1.setAttribute('y1',c.top);c.l1.setAttribute('y2',c.bottom);
      c.l2.setAttribute('y1',c.top);c.l2.setAttribute('y2',c.bottom);
      if(c.curtainX!=null){
        c.l1.setAttribute('x1',(c.curtainX-1.5).toFixed(2));c.l1.setAttribute('x2',(c.curtainX-1.5).toFixed(2));
        c.l2.setAttribute('x1',(c.curtainX+1.5).toFixed(2));c.l2.setAttribute('x2',(c.curtainX+1.5).toFixed(2));
        const margin=c.tag.width/2+3;
        c.tag.place(Math.max(eng.plotBounds.left+margin,Math.min(eng.plotBounds.right-margin,c.curtainX-c.tag.width/2+4)),c.top-19);
      }
    }
    eng.humanRefs.forEach(m=>{
      const a=eng.nodes[m.fromId], b=eng.nodes[m.toId];
      const onPath=Boolean(ancestry&&ancestry.edgeSet.has(m.fromId+'>'+m.toId));
      if(a&&b){
        const edge=eng.edges.find(e=>e.to===m.toId);
        const x=(a.curCx+a.curR+b.curCx-b.curR)/2;
        const {x:mx,y:my}=pointOnLineage(edge.curve,x);
        m.diamond.setAttribute('d',`M ${mx.toFixed(2)} ${(my-7).toFixed(2)} l 7 7 -7 7 -7 -7 Z`);
        m.hit.setAttribute('cx',mx.toFixed(2));m.hit.setAttribute('cy',my.toFixed(2));
        m.drop.setAttribute('x1',mx.toFixed(2));m.drop.setAttribute('x2',mx.toFixed(2));
        m.drop.setAttribute('y1',(my+8).toFixed(2));m.drop.setAttribute('y2',eng.xAxisY.toFixed(2));
        const {width:pillW,height:pillH}=m.tag;
        let pillX, pillY;
        if(m.a.id==='ha-refute' || m.toId==='#10'){
          // Upper-left of the #9 -> #10 curve midpoint, sitting cleanly in open space.
          pillX=mx-pillW-10;
          pillY=my-pillH/2;
          // Shift the caption only when the tag crosses its row.
          if(eng.stallLabel){
            const labelY=Number(eng.stallLabel.getAttribute('y'));
            const right=Number(eng.stallLabel.getAttribute('x'))+eng.stallTextWidth/2;
            const shift=labelY>pillY-4 && labelY<pillY+pillH+10 ? Math.min(0,pillX-10-right) : 0;
            eng.stallLabel.setAttribute('transform',`translate(${shift} 0)`);
          }
        } else {
          // Clearly right of the blue v1→v3 curtain, perched cleanly above the #10→#11 saddle.
          const minPillX=(eng.curtainRef&&eng.curtainRef.curtainX!=null)?eng.curtainRef.curtainX+10:-Infinity;
          pillX=Math.max(minPillX, mx-pillW/2);
          pillY=Math.min(my-14-pillH, Math.min(a.curCy-a.curR, b.curCy-b.curR)-pillH-4,
            eng.curtainRef ? eng.curtainRef.top-19-pillH/2 : Infinity);
        }
        m.tag.place(pillX+pillW/2,pillY+pillH/2);
      }
      const onEdge=Boolean(hovId)&&(hovId===m.fromId||hovId===m.toId||onPath);
      const targetOp=!hovId||onEdge?1:0.16;
      m.curOp=lerp(m.curOp,targetOp,kFade);
      if(Math.abs(m.curOp-targetOp)<0.005)m.curOp=targetOp; else activeMotion=true;
      m.g.setAttribute('opacity',m.curOp.toFixed(3));
    });

    // 4. Stagnation label, whiskers, and right-side callouts
    if(eng.stallLayer){
      const targetStall=!hovId?1:(['#6','#8','#9'].includes(hovId)?0.45:0.25);
      eng.stallOpacity=lerp(eng.stallOpacity,targetStall,kFade);
      if(Math.abs(eng.stallOpacity-targetStall)<0.005)eng.stallOpacity=targetStall; else activeMotion=true;
      eng.stallLayer.setAttribute('opacity',eng.stallOpacity.toFixed(3));
    }
    if(eng.whiskersLayer){
      const targetW=hovId?0.15:1;
      eng.whiskersOpacity=lerp(eng.whiskersOpacity,targetW,kFade);
      if(Math.abs(eng.whiskersOpacity-targetW)<0.005)eng.whiskersOpacity=targetW; else activeMotion=true;
      eng.whiskersLayer.setAttribute('opacity',eng.whiskersOpacity.toFixed(3));
    }
    eng.calloutRefs.forEach(c=>{
      const targetOp=!hovId?1:(c.id===eng.activeCalloutId?1:0.18);
      c.curOpacity=lerp(c.curOpacity,targetOp,kFade);
      if(Math.abs(c.curOpacity-targetOp)<0.005)c.curOpacity=targetOp; else activeMotion=true;
      c.group.setAttribute('opacity',c.curOpacity.toFixed(3));
    });

    // 5. Vertical dashed drop-line & highlighted X-axis segment
    const kDrop=snap?1:1-Math.exp(-dt*20);
    const targetDrop=hovId?1:0;
    eng.dropAlpha=lerp(eng.dropAlpha,targetDrop,kDrop);
    eng.dropProgress=lerp(eng.dropProgress,targetDrop,kDrop);
    if(Math.abs(eng.dropAlpha-targetDrop)<0.005)eng.dropAlpha=targetDrop; else activeMotion=true;
    if(Math.abs(eng.dropProgress-targetDrop)<0.005)eng.dropProgress=targetDrop; else activeMotion=true;

    const dropNode=eng.nodes[hovId||eng.lastHoveredId];
    if(dropNode && eng.dropAlpha>0.005){
      const col=dropNode.color;
      const startY=dropNode.curCy+dropNode.curR;
      const endY=eng.xAxisY;
      eng.axisDrop.group.setAttribute('opacity',eng.dropAlpha.toFixed(3));
      if(startY<endY-2){
        const curEndY=startY+(endY-startY)*eng.dropProgress;
        eng.axisDrop.line.setAttribute('x1',dropNode.curCx.toFixed(2));
        eng.axisDrop.line.setAttribute('x2',dropNode.curCx.toFixed(2));
        eng.axisDrop.line.setAttribute('y1',startY.toFixed(2));
        eng.axisDrop.line.setAttribute('y2',curEndY.toFixed(2));
        eng.axisDrop.line.setAttribute('stroke',col);
        eng.axisDrop.line.setAttribute('opacity','1');
      } else {
        eng.axisDrop.line.setAttribute('opacity','0');
      }
      const halfBar=26*eng.dropProgress;
      eng.axisDrop.bar.setAttribute('x1',(dropNode.curCx-halfBar).toFixed(2));
      eng.axisDrop.bar.setAttribute('x2',(dropNode.curCx+halfBar).toFixed(2));
      eng.axisDrop.bar.setAttribute('y1',endY.toFixed(2));
      eng.axisDrop.bar.setAttribute('y2',endY.toFixed(2));
      eng.axisDrop.bar.setAttribute('stroke',col);
      if(!dropNode.missing){
        eng.axisDrop.yDot.setAttribute('cx',eng.plotBounds.left.toFixed(2));
        eng.axisDrop.yDot.setAttribute('cy',dropNode.curCy.toFixed(2));
        eng.axisDrop.yDot.setAttribute('fill',col);
        eng.axisDrop.yDot.setAttribute('opacity','0.9');
      } else {
        eng.axisDrop.yDot.setAttribute('opacity','0');
      }
    } else {
      eng.axisDrop.group.setAttribute('opacity','0');
    }

    // 6. Adopted #11 subtle concentric pulse at rest (paused during hover or reduced motion)
    const champ=Object.values(eng.nodes).find(n=>n.adopted && n.pulseEl);
    if(champ){
      if(!hovId && !eng.entering && !snap && !prefersReducedMotion()){
        const phase=((now-eng.pulseStart)%3400)/3400;
        if(phase<0.72){
          const t=phase/0.72;
          const ease=1-Math.pow(1-t,3);
          champ.pulseEl.setAttribute('r',(champ.curR+14*ease).toFixed(2));
          champ.pulseEl.setAttribute('opacity',(0.28*(1-t)).toFixed(3));
        } else {
          champ.pulseEl.setAttribute('opacity','0');
        }
        activeMotion=true;
      } else {
        champ.pulseEl.setAttribute('opacity','0');
      }
    }

    return activeMotion && !snap;
  }
  // Sculptural Option 2 for 演进地形: proportional alternating Wave Bands with a
  // gentle rim "kiss" instead of a gap. Band widths come from maxSlotCount AND the
  // real (scaled) bubble radii, so full-lush circles stay framed inside their own
  // band while every 2-line label stays dead-centre (no tuck nudge, no clipping).
  function buildStallHullPath(pL,pM,pR) {
    if(!pL || !pR) return {d:'',labelX:0,labelY:0};

    const xL=pL.cx, yL=pL.cy, RL=pL.r+22;
    const xR=pR.cx, yR=pR.cy, RR=pR.r+24;
    const xMid=pM ? pM.cx : (xL+xR)*0.5;
    const yMid=pM ? pM.cy : (yL+yR)/2;
    const RM=Math.max((pM ? pM.r+12 : 0), Math.min(RL,RR)*0.90);

    const topL=yL-RL, botL=yL+RL;
    const topM=yMid-RM, botM=yMid+RM;
    const topR=yR-RR, botR=yR+RR;
    const dx1=(xMid-xL)*0.48, dx2=(xR-xMid)*0.48;

    const f=n=>Number(n.toFixed(2));
    const d=[
      `M ${f(xL)} ${f(topL)}`,
      `C ${f(xL+dx1)} ${f(topL)}, ${f(xMid-dx1)} ${f(topM)}, ${f(xMid)} ${f(topM)}`,
      `C ${f(xMid+dx2)} ${f(topM)}, ${f(xR-dx2)} ${f(topR)}, ${f(xR)} ${f(topR)}`,
      `A ${f(RR)} ${f(RR)} 0 0 1 ${f(xR)} ${f(botR)}`,
      `C ${f(xR-dx2)} ${f(botR)}, ${f(xMid+dx2)} ${f(botM)}, ${f(xMid)} ${f(botM)}`,
      `C ${f(xMid-dx1)} ${f(botM)}, ${f(xL+dx1)} ${f(botL)}, ${f(xL)} ${f(botL)}`,
      `A ${f(RL)} ${f(RL)} 0 0 1 ${f(xL)} ${f(topL)}`,
      'Z'
    ].join(' ');
    const labelX=(xL+xR)/2, labelY=Math.min(topL,topM,topR)-12;
    return {d,labelX,labelY};
  }
  function computeLandscapeCallouts(runs,positions,b,w) {
    // Shorten only the leader outside the plot. Keep the label column aligned.
    const reach=Math.min(w-b.right-132,(w<=1100?18:w<1360?68:86)*2/3);
    const lx=b.right+reach-6;
    const ends=[['#7','内存与 Ring · 片上驻留复用'],['#9','InCore 调优 · 双缓冲与切分'],['#10','编排与派发 · 分核细化'],['#11','编排与派发 · 尾块快路径'],...runs.filter(r=>r.isCustom).map(r=>[r.id,`${D.AXIS_META[r.axis]?.name||'定向'} · 待采样分支`])].filter(([id])=>positions[id]);
    const allPos=Object.values(positions);
    const items=ends.map(([id,label])=>{
      const p=positions[id];
      const lane=laneForRun(state.runs.find(r=>r.id===id));
      const blockers=allPos.filter(q=>q.id!==id && q.cx>p.cx+p.r*.5 && q.cx-q.r<lx+4);
      let idealY=p.cy;
      blockers.forEach(q=>{
        if(Math.abs(idealY-q.cy)<q.r+18){
          idealY=p.cy<=q.cy?Math.min(idealY,q.cy-q.r-18):Math.max(idealY,q.cy+q.r+18);
        }
      });
      return {id,label,p,lane,blockers,idealY,labelY:idealY};
    }).sort((a,c)=>a.idealY-c.idealY);
    return items.map(a=>({...a,lx,reach}));
  }
  function positionLandscapeCallouts(items,b,w) {
    // Reserve the entire hover frame even while it is invisible.
    const gap=6;
    const total=items.reduce((sum,a)=>sum+a.height+gap,0)-gap;
    let top=Math.max(8,Math.min(b.top-28,b.bottom+60-total));
    for(const a of items){
      a.labelY=Math.max(a.idealY,top+a.height/2);
      top=a.labelY+a.height/2+gap;
    }
    let bottom=Math.max(b.bottom+60,8+total);
    for(let i=items.length-1;i>=0;i--){
      const a=items[i];
      a.labelY=Math.min(a.labelY,bottom-a.height/2);
      bottom=a.labelY-a.height/2-gap;
    }
    items.forEach(a=>{
      const {lx,reach}=a;
      const startX=a.p.cx+a.p.r+5, startY=a.p.cy;
      const hitBlockers=a.blockers.filter(q=>startY>=q.cy-q.r-10 && startY<=q.cy+q.r+10).sort((u,v)=>u.cx-v.cx);
      let elbowX=Math.max(startX+4,b.right+Math.min(reach-6,(w<=1100?6:56)*2/3));
      if(hitBlockers.length){
        elbowX=Math.max(startX+8,Math.min(elbowX,hitBlockers[0].cx-hitBlockers[0].r-14));
      }
      elbowX=Math.min(elbowX,lx+2);
      a.startX=startX;a.startY=startY;a.elbowX=elbowX;
      a.d=Math.abs(startY-a.labelY)<1?`M ${startX} ${startY} H ${lx+6}`:`M ${startX} ${startY} L ${elbowX} ${a.labelY} H ${lx+6}`;
    });
  }
  function createLandscapeNodeState(nodesLayer,r,p,{selected,entering}) {
    const radius=p.r, cx=p.cx, cy=p.cy, wave=Math.max(0,r.round??0);
    const base=WAVE_RADII[Math.min(wave,WAVE_RADII.length-1)];
    const tWave=Math.min(1,wave/7), rScale=radius/base;
    const tuckScale=p.tuckScale||1;
    const idFontSize=Math.round((10.5+tWave*3.5)*rScale*tuckScale*10)/10;
    const valFontSize=Math.round((14+tWave*8)*rScale*tuckScale*10)/10;
    const tuckX=p.tuckNudgeX||0, tuckY=p.tuckNudgeY||0;
    const idX=tuckX, valX=tuckX*0.75;
    const idY=-(valFontSize*.44)+tuckY, valY=valFontSize*.74+tuckY;
    const reading=formatLandscapeReading(r,activeMetric);
    const detail=getLandscapeHoverDetail(r,activeMetric);
    const adopted=isAdoptedChampion(r);
    const color=runColor(r);
    const hoverR=landscapeHoverR(radius);
    const detailScale=Math.max(1,Math.min(1.14,hoverR/86));
    const status=r.isRunning?' · 待采样':!r.buildOk||!r.testsOk?' · 失败':adopted?' · 采纳':'';
    const restAlpha=1;

    // Zero CSS transform on SVG node: every child uses exact SVG attributes (cx, cy, x, y, r).
    const g=svgEl('g',{
      class:'canvas-node landscape-bubble'+(r.isRunning?' is-pending':''),
      'data-run-id':r.id,
      tabindex:0,
      role:'button',
      'aria-label':`${r.id} ${r.shortLabel||''} ${reading}${status}${isPrunedRun(r)?' · 路径已剪枝':''}`,
      'aria-pressed':String(selected)
    },nodesLayer);

    const orbKind=orbKindKey(r,adopted);
    const hitEl=svgEl('circle',{cx,cy,r:Math.max(radius,12),fill:'transparent',stroke:'none',class:'bubble-hit'},g);
    const orbBloomEl=svgEl('circle',{cx,cy:cy+radius*0.24,r:entering?0:radius*1.24,fill:`url(#orb-bloom-${orbKind})`,opacity:entering?0:restAlpha*0.26,class:'orb-bloom','pointer-events':'none'},g);
    const orbHaloEl=svgEl('circle',{cx,cy:cy+radius*0.14,r:entering?0:radius*1.08,fill:`url(#orb-halo-${orbKind})`,opacity:entering?0:restAlpha*0.22,class:'orb-halo','pointer-events':'none'},g);
    const pulseEl=adopted?svgEl('circle',{cx,cy,r:radius,fill:'none',stroke:'var(--ss-pass)','stroke-width':1.6,opacity:0,class:'bubble-champion-pulse'},g):null;
    const discEl=svgEl('circle',{cx,cy,r:entering?0:radius,fill:`url(#ls-${orbKind})`,opacity:entering?0:restAlpha,class:'bubble-disc'},g);
    const orbLayers=createGlassOrbOverlays(g,cx,cy,entering?0:radius,orbKind,entering?0:restAlpha);

    // Subtle geometric micro-accent inside expanded focus circle (opacity 0.08 at full hover)
    const decorGroup=svgEl('g',{class:'bubble-hover-decor',opacity:0},g);
    const decorDot=svgEl('circle',{cx:cx-radius*0.34,cy:cy-radius*0.16,r:7,fill:'none','stroke-width':1},decorGroup);
    const decorRect=svgEl('rect',{x:cx+radius*0.24,y:cy-radius*0.18,width:11,height:11,rx:1.5,fill:'none','stroke-width':1},decorGroup);

    // Default rest compact 2-line label
    const compactGroup=svgEl('g',{class:'node-compact-label',opacity:entering?0:restAlpha},g);
    const idText=orbLabel(r,adopted);
    const strike=isContractInvalidated(r.id)?'line-through':'none';
    const idEl=stageText(compactGroup,cx+idX,cy+idY,idText,{'text-anchor':'middle',fill:'var(--bubble-id-ink)','font-size':idFontSize,'font-weight':550,'text-decoration':strike,class:'bubble-id'});
    const valEl=formatOrbNumericText(stageText(compactGroup,cx+valX,cy+valY,'',{'text-anchor':'middle',fill:'var(--bubble-ink)','font-family':'var(--ss-font)','font-size':valFontSize,'font-weight':800,'text-decoration':strike,class:'bubble-reading'}),reading);
    // Restrained micro-tag below the sphere: v3-invalidated runs (#7 / #10) keep the reason visible at rest.
    if(isContractInvalidated(r.id))stageText(compactGroup,cx+tuckX*0.5,cy+radius+13,'v3 失效',{'text-anchor':'middle',fill:C.regress,'font-size':9,'font-family':'inherit',class:'bubble-v3-tag'});

    const tagGroup=svgEl('g',{class:'ls-chain-step',opacity:0,'pointer-events':'none'},g);
    const tagBg=svgEl('circle',{r:8.5,fill:'var(--ss-bg)',stroke:'var(--ss-text-muted)','stroke-width':1},tagGroup);
    const tagTx=stageText(tagGroup,0,0,'',{'text-anchor':'middle',fill:'var(--ss-text)','font-size':10,'font-family':'var(--ss-font)'});

    // Expanded 3-tier hover detail (crossfades in on hover) — bold reference-scale hero numeral.
    const detailGroup=svgEl('g',{class:'node-hover-detail',opacity:0},g);
    if(!detail.status)detailGroup.setAttribute('transform',`translate(0 ${8*detailScale})`);
    const kickerEl=stageText(detailGroup,cx,cy-38*detailScale,detail.kicker,{'text-anchor':'middle','font-family':'var(--ss-font)','font-size':(10.5*detailScale).toFixed(1),'font-weight':550,class:'bubble-detail-kicker'});
    const dividerEl=svgEl('line',{x1:cx-13*detailScale,x2:cx+13*detailScale,y1:cy-28*detailScale,y2:cy-28*detailScale,class:'bubble-hover-divider'},detailGroup);
    const heroEl=formatOrbNumericText(stageText(detailGroup,cx,cy+6*detailScale,'',{'text-anchor':'middle','font-family':'var(--ss-font)','font-size':(29*detailScale).toFixed(1),'font-weight':800,class:'bubble-detail-hero'}),detail.hero);
    const subEl=stageText(detailGroup,cx,cy+25*detailScale,detail.sub,{'text-anchor':'middle','font-family':'var(--ss-font)','font-size':(10.5*detailScale).toFixed(1),'font-weight':550,class:'bubble-detail-sub'});
    const statusEl=detail.status?stageText(detailGroup,cx,cy+42*detailScale,detail.status,{'text-anchor':'middle','font-family':'var(--ss-font)','font-size':(9.5*detailScale).toFixed(1),'font-weight':500,class:'bubble-detail-cta'}):null;
    styleOrbLabels(r.id,idEl,kickerEl,heroEl,subEl,statusEl);

    g.addEventListener('click',e=>selectStageRun(r,e));
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectStageRun(r,e);}});
    g.addEventListener('pointerenter',()=>setLandscapeHover(r.id));
    g.addEventListener('pointerleave',()=>clearLandscapeHoverIfMatch(r.id));
    g.addEventListener('focus',()=>setLandscapeHover(r.id));
    g.addEventListener('blur',()=>clearLandscapeHoverIfMatch(r.id));

    return {
      id:r.id,run:r,wave,color,missing:p.missing,adopted,isPending:Boolean(r.isRunning),
      baseCx:cx,baseCy:cy,baseR:radius,hoverR,
      detailKickerY:-38*detailScale,detailDividerY:-28*detailScale,detailDivHalf:13*detailScale,
      detailHeroY:6*detailScale,detailSubY:25*detailScale,detailStatusY:42*detailScale,
      curCx:cx,curCy:cy,curR:entering?0:radius,
      restAlpha,curAlpha:entering?0:restAlpha,
      curCompactAlpha:entering?0:1,curDetailAlpha:0,
      idX,valX,idY,valY,idFontSize,valFontSize,tagGroup,tagBg,tagTx,curTag:0,
      entered:!entering,
      g,hitEl,orbBloomEl,orbHaloEl,discEl,pulseEl,
      ...orbLayers,
      decorGroup,decorDot,decorRect,
      compactGroup,idEl,valEl,
      detailGroup,kickerEl,dividerEl,heroEl,subEl,statusEl
    };
  }
  function drawStageNode(root,r,p,{compact=false,dim=false}={}) {
    const selected=isRunSelected(r);
    const g=svgEl('g',{transform:`translate(${p.x},${p.y})`,class:'canvas-node',tabindex:0,role:'button','aria-label':`${r.id} ${r.shortLabel||''} ${numeric(r)?r.p0Latency+' μs':'无耗时读数'}${isPrunedRun(r)?' · 路径已剪枝':''}`,opacity:dim?.22:isPrunedRun(r)?.5:1},root);
    svgEl('circle',{r:compact?8:10,fill:runColor(r),stroke:'none'},g);
    if(!r.buildOk||!r.testsOk)stageText(g,0,4,'×',{'text-anchor':'middle',fill:'var(--ss-bg)','font-size':16});
    else if(r.id==='#11'&&!r.isRunning)stageText(g,0,4,'✓',{'text-anchor':'middle',fill:'var(--ss-bg)','font-size':13});
    else if(r.isRunning)stageText(g,0,4,'?',{'text-anchor':'middle',fill:'var(--ss-bg)','font-size':12});
    const near=Object.entries(stagePositions).filter(([id,q])=>id!==r.id && Math.abs(q.x-p.x)<12 && Math.abs(q.y-p.y)<76);
    const lower=near.some(([,q])=>q.y<p.y), upper=!lower&&near.length>0;
    stageText(g,0,compact?-16:lower?27:upper?-38:-20,r.id,{'text-anchor':'middle',fill:C.text,'font-size':12,'font-weight':600,'text-decoration':isPrunedRun(r)?'line-through':selected?'underline':'none'});
    if(!compact)stageText(g,0,lower?44:upper?-22:29,measure(r,activeMetric)==null?'无读数':activeMetric==='speedup'?measure(r,activeMetric).toFixed(2)+'×':measure(r,activeMetric).toFixed(activeMetric==='vec'?0:1)+(activeMetric==='vec'?' KB':' μs'),{'text-anchor':'middle','font-size':11});
    g.addEventListener('click',e=>selectStageRun(r,e));
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectStageRun(r,e);}});
    g.addEventListener('pointerenter',e=>showStageTip(r,e));g.addEventListener('pointerleave',()=>{$('demoHoverTip').hidden=true;});
  }
  function showStageTip(r,e) {
    const tip=$('demoHoverTip');tip.textContent=`${r.id} · ${r.shortLabel||r.title} · ${numeric(r)?r.p0Latency.toFixed(1)+' μs':'未获得耗时读数'}`;
    tip.hidden=false;tip.style.left=Math.min(e.clientX+14,innerWidth-310)+'px';tip.style.top=Math.min(e.clientY+14,innerHeight-70)+'px';
  }
  // v60 · ChatGPT/Codex-style Bottom Dock Approval Sheet + Chronologically Simplified Evidence Cards
  function buildStageEvidenceSvg(actNum) {
    const isLight = state.theme === 'light';
    const coral = C.regress;
    const slate = isLight ? 'rgba(100, 116, 139, 0.42)' : 'rgba(148, 163, 184, 0.44)';
    const axisInk = isLight ? '#64748b' : '#94a3b8';
    const labelInk = isLight ? '#334155' : '#cbd5e1';
    const divider = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.12)';
    const passInk = isLight ? '#059669' : '#34d399';

    if (actNum === 2) {
      // Act 2 Stage 3B: ONLY #9's 24 cores (CG 0–11 congested slow vs CG 12–23 idle fast). ZERO #10!
      const W = 360, H = 68, baseY = 50;
      const heights = [36, 35, 37, 34, 36, 35, 36, 34, 37, 35, 36, 35, 14, 15, 13, 15, 14, 14, 15, 13, 14, 15, 14, 13];
      const bars = heights.map((h, i) => {
        const x = i < 12 ? (12 + i * 13.5) : (186 + (i - 12) * 13.5);
        const y = baseY - h;
        const fill = i < 12 ? coral : slate;
        const op = i < 12 ? '0.88' : '0.78';
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="9" height="${h}" rx="2" fill="${fill}" opacity="${op}"/>`;
      }).join('');
      return `<svg class="ev-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="#9 24 核负载分布：CG 0 至 11 拥塞慢核，CG 12 至 23 空闲快核，极差 2.46 倍">
        <line x1="12" y1="26" x2="348" y2="26" stroke="${divider}" stroke-width="1" stroke-dasharray="3 3"/>
        ${bars}
        <line x1="12" y1="${baseY}" x2="348" y2="${baseY}" stroke="${divider}" stroke-width="1"/>
        <text x="90.75" y="63" text-anchor="middle" fill="${axisInk}" font-size="10" class="mono">CG 0–11</text>
        <text x="264.75" y="63" text-anchor="middle" fill="${axisInk}" font-size="10" class="mono">CG 12–23</text>
      </svg>`;
    }

    // Act 3 Stage 4B: ONLY #10's real collected boundary shapes vs v3 +2.0% hard gate redline. ZERO #11!
    const W = 360, H = 72;
    const x0 = 84, scale = 34; // 1% = 34px, 5.5% = 187px -> ends at 271
    const gateX = x0 + 2.0 * scale; // 152
    const rows = [
      { label: '[1, 128]', pct: 5.5, y: 19, warn: true },
      { label: '+64 尾块', pct: 4.8, y: 37, warn: true },
      { label: '常规 Shape', pct: 0.0, y: 55, warn: false },
    ];
    const rowEls = rows.map((r) => {
      const barW = r.pct > 0 ? Math.max(4, r.pct * scale) : 3;
      const fill = r.warn ? coral : passInk;
      const valX = x0 + barW + 7;
      const valText = r.pct > 0 ? `+${r.pct.toFixed(1)}%` : '0.0%';
      return `<text x="76" y="${r.y + 8.5}" text-anchor="end" fill="${labelInk}" font-size="10">${r.label}</text>
        <rect x="${x0}" y="${r.y}" width="${barW.toFixed(1)}" height="10" rx="2" fill="${fill}" opacity="${r.warn ? '0.88' : '0.78'}"/>
        <text x="${valX.toFixed(1)}" y="${r.y + 8.5}" text-anchor="start" fill="${r.warn ? coral : axisInk}" font-size="10" font-weight="600" class="mono">${valText}</text>`;
    }).join('');
    return `<svg class="ev-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="#10 边界 shape 退化对照：[1,128] 退化 +5.5%，+64 尾块退化 +4.8%，常规 Shape 0.0%，仅前两项超过 v3 上限 +2.0%">
      <text x="${gateX}" y="10" text-anchor="middle" fill="${coral}" font-size="9.5" font-weight="600">v3 硬门禁 +2.0%</text>
      <line x1="${x0}" y1="15" x2="${x0}" y2="68" stroke="${divider}" stroke-width="1"/>
      <line x1="${gateX}" y1="14" x2="${gateX}" y2="68" stroke="${coral}" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.85"/>
      ${rowEls}
    </svg>`;
  }

  // v62 · Anchor Act 2 / Act 3 Evidence Card cleanly above stall label / target node with zero overlap
  function positionStageEvidenceCard() {
    const card = $('stageEvidenceCard');
    const pane = $('canvasStagePane');
    document.querySelectorAll('.landscape-callout[data-run-id="#7"]').forEach(n => {
      n.style.display = state.act === 1 && card && !card.hidden ? 'none' : '';
    });
    if (!card || !pane || card.hidden) return;
    const pb = pane.getBoundingClientRect();
    const cardW = card.offsetWidth || 400;
    const cardH = card.offsetHeight || 196;
    const sheet = $('alertDockSheet');
    const sb = (sheet && !sheet.hidden) ? sheet.getBoundingClientRect() : null;
    const maxBottomY = sb ? (sb.top - pb.top - 14) : (pb.height - 150);

    const navEl = $('topCenterBar');
    const navRect = navEl ? navEl.getBoundingClientRect() : null;
    const minTopY = Math.max(72, navRect ? Math.ceil(navRect.bottom - pb.top + 10) : 72);

    const schemeEl = $('schemePicker');
    const schemeRect = schemeEl ? schemeEl.getBoundingClientRect() : null;
    const schemeLeft = schemeRect ? (schemeRect.left - pb.left) : pb.width;
    const schemeBottom = schemeRect ? (schemeRect.bottom - pb.top) : 0;

    const clampX = (rawX, topY) => {
      let maxX = Math.max(16, pb.width - cardW - 16);
      if (schemeRect && topY < schemeBottom + 10) {
        maxX = Math.min(maxX, Math.max(16, schemeLeft - cardW - 12));
      }
      return Math.min(Math.max(16, rawX), maxX);
    };

    const targetIds = state.act === 1 ? [atPrecisionStop() ? '#4' : '#5'] : state.act === 2 ? ['#6', '#8', '#9'] : ['#10'];
    const nodes = [...document.querySelectorAll('#scene .canvas-node')].filter((n) =>
      targetIds.some((id) => n.dataset.runId === id || n.getAttribute('aria-label')?.startsWith(id + ' '))
    );

    if (!nodes.length) {
      const y = Math.max(minTopY, Math.min(Math.round(maxBottomY - cardH), 140));
      const x = clampX(Math.round((pb.width - cardW) / 2), y);
      card.style.left = `${Math.round(x)}px`;
      card.style.top = `${Math.round(y)}px`;
      return;
    }

    let minLeft = Infinity, maxRight = -Infinity, minTop = Infinity, maxBottom = -Infinity;
    nodes.forEach((n) => {
      const r = (n.querySelector('.bubble-disc, .bs-disc, circle') || n).getBoundingClientRect();
      if (!r.width || !r.height) return;
      minLeft = Math.min(minLeft, r.left - pb.left);
      maxRight = Math.max(maxRight, r.right - pb.left);
      minTop = Math.min(minTop, r.top - pb.top);
      maxBottom = Math.max(maxBottom, r.bottom - pb.top);
    });
    if (!Number.isFinite(minLeft)) return;

    const stallEl = document.querySelector('#scene .stage-stall-label');
    const stallRaw = stallEl ? stallEl.getBoundingClientRect() : null;
    const stallRect = (stallRaw && stallRaw.width > 0 && stallRaw.height > 0)
      ? {
          left: stallRaw.left - pb.left,
          right: stallRaw.right - pb.left,
          top: stallRaw.top - pb.top,
          bottom: stallRaw.bottom - pb.top,
        }
      : null;

    const centerX = (minLeft + maxRight) / 2;
    let x, y;
    if (state.act === 1) {
      y = Math.max(minTopY, minTop - cardH - 20);
      const sibling = document.querySelector('#scene .canvas-node[data-run-id="#7"]');
      const siblingRect = sibling?.querySelector('.bubble-disc, .bs-disc, circle')?.getBoundingClientRect();
      const siblingRight = state.canvasScheme === 'landscape' && siblingRect ? siblingRect.right - pb.left + 20 : 16;
      x = clampX(Math.max(centerX - cardW / 2, siblingRight), y);
    } else if (state.act === 2) {
      // Anchor cleanly ABOVE the amber stall label ("停滞 · #6 / #8 / #9 样本包络重叠") and hold alert strip with 16px breathing room.
      let anchorTop = stallRect ? Math.min(minTop, stallRect.top) : minTop;
      const stripEl = $('stageAlertStrip');
      if (stripEl && !stripEl.hidden) {
        const sr = stripEl.getBoundingClientRect();
        if (sr.width > 0 && sr.height > 0) anchorTop = Math.min(anchorTop, sr.top - pb.top);
      }
      const anchorCenterX = stallRect ? ((stallRect.left + stallRect.right) / 2) : centerX;
      const aboveY = anchorTop - cardH - 16;
      if (aboveY >= minTopY) {
        y = aboveY;
        x = clampX(anchorCenterX - cardW / 2, y);
      } else if (maxBottom + 18 + cardH <= maxBottomY) {
        // Fallback for non-landscape schemes when stall cluster sits near the top of the viewport.
        y = maxBottom + 18;
        x = clampX(anchorCenterX - cardW / 2, y);
      } else {
        y = Math.max(minTopY, Math.min(aboveY, maxBottomY - cardH));
        x = clampX(anchorCenterX - cardW / 2, y);
      }
      if (y + cardH > maxBottomY) y = Math.max(minTopY, maxBottomY - cardH);
    } else {
      // Act 3: Anchor cleanly ABOVE #10 with 16px breathing room; fallback to left of #10 or below #10.
      const aboveY = minTop - cardH - 16;
      if (aboveY >= minTopY) {
        y = aboveY;
        x = clampX(centerX - cardW / 2, y);
      } else if (minLeft - cardW - 22 >= 16) {
        y = Math.max(minTopY, Math.min(minTop - 10, maxBottomY - cardH));
        if (stallRect && y + cardH > stallRect.top - 12 && (minLeft - cardW - 22) < stallRect.right + 12) {
          y = Math.max(minTopY, stallRect.top - cardH - 14);
        }
        x = clampX(minLeft - cardW - 22, y);
      } else {
        y = Math.min(maxBottom + 18, Math.max(minTopY, maxBottomY - cardH));
        x = clampX(centerX - cardW / 2, y);
      }
    }
    // Resolve against actual bubbles, not SVG groups whose hidden hover labels
    // and long callouts can extend hundreds of pixels beyond the target.
    const obstacles = [...document.querySelectorAll('#scene .canvas-node, .editorial-identity, #topActions, #schemePicker')].map(n => {
      const r = (n.querySelector('.bubble-disc, .bs-disc, circle') || n).getBoundingClientRect();
      return {left:r.left-pb.left, right:r.right-pb.left, top:r.top-pb.top, bottom:r.bottom-pb.top};
    });
    const clear = (cx, cy) => cy >= minTopY && cy + cardH <= maxBottomY &&
      !obstacles.some(r => cx < r.right+15 && cx+cardW > r.left-15 && cy < r.bottom+15 && cy+cardH > r.top-15);
    if (!clear(x, y)) {
      const preferred = {x, y};
      const xs = [x, centerX-cardW/2, minLeft-cardW-22, maxRight+22, 16, pb.width-cardW-16];
      const ys = [y, minTopY, maxBottomY-cardH, minTop-cardH-16, maxBottom+18];
      obstacles.forEach(r => { xs.push(r.left-cardW-16, r.right+16); ys.push(r.top-cardH-16, r.bottom+16); });
      const candidates = xs.flatMap(rawX => ys.map(rawY => {
        const cy = Math.round(Math.max(minTopY, Math.min(rawY, maxBottomY-cardH)));
        return {x:Math.round(clampX(rawX, cy)), y:cy};
      })).filter(p => clear(p.x, p.y));
      candidates.sort((a,b) => Math.hypot(a.x-preferred.x,a.y-preferred.y)-Math.hypot(b.x-preferred.x,b.y-preferred.y));
      if (candidates.length) ({x,y}=candidates[0]);
    }
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(y)}px`;
  }

  function positionStageAlertStrip() {
    const strip = $('stageAlertStrip');
    const pane = $('canvasStagePane');
    if (!strip || !pane || strip.hidden) return;
    const pb = pane.getBoundingClientRect();
    const stripW = strip.offsetWidth || 92;
    const stripH = strip.offsetHeight || 22;

    if (state.act === 2) {
      const stallEl = document.querySelector('#scene .stage-stall-label');
      const sr = stallEl ? stallEl.getBoundingClientRect() : null;
      if (sr && sr.width > 0 && sr.height > 0 && getComputedStyle(stallEl).opacity !== '0') {
        const left = Math.min(Math.max(12, sr.right - pb.left + 10), Math.max(12, pb.width - stripW - 12));
        const top = Math.max(72, (sr.top + sr.bottom) / 2 - pb.top - stripH / 2);
        strip.style.left = `${Math.round(left)}px`;
        strip.style.top = `${Math.round(top)}px`;
        return;
      }
      // Fallback for schemes without a stall label (e.g. bullseye-sectors)
      const nodes = [...document.querySelectorAll('#scene .canvas-node')].filter((n) =>
        ['#6', '#8', '#9'].includes(n.dataset.runId)
      );
      if (nodes.length) {
        let minL = Infinity, maxR = -Infinity, minT = Infinity;
        nodes.forEach((n) => {
          const r = n.getBoundingClientRect();
          if (!r.width || !r.height) return;
          minL = Math.min(minL, r.left - pb.left);
          maxR = Math.max(maxR, r.right - pb.left);
          minT = Math.min(minT, r.top - pb.top);
        });
        if (Number.isFinite(minL)) {
          const left = Math.min(Math.max(12, (minL + maxR) / 2 - stripW / 2), Math.max(12, pb.width - stripW - 12));
          const top = Math.max(72, minT - stripH - 12);
          strip.style.left = `${Math.round(left)}px`;
          strip.style.top = `${Math.round(top)}px`;
          return;
        }
      }
    } else if (state.act === 3) {
      const n10 = [...document.querySelectorAll('#scene .canvas-node')].find((n) => n.dataset.runId === '#10');
      const r10 = n10 ? n10.getBoundingClientRect() : null;
      if (r10 && r10.width > 0 && r10.height > 0) {
        const rightCandidate = r10.right - pb.left + 12;
        const left = (rightCandidate + stripW <= pb.width - 12)
          ? rightCandidate
          : Math.max(12, r10.left - pb.left - stripW - 12);
        const top = Math.max(72, r10.top - pb.top + 6);
        strip.style.left = `${Math.round(left)}px`;
        strip.style.top = `${Math.round(top)}px`;
        return;
      }
    }
    strip.style.left = `${Math.max(12, Math.round((pb.width - stripW) / 2))}px`;
    strip.style.top = '88px';
  }

  function renderStageAlertStrip() {
    const strip = $('stageAlertStrip');
    if (!strip) return;
    const showAct3 = state.activeView === 'canvas' && state.act === 2 && state.alertHoldMode;
    const showAct4 = state.activeView === 'canvas' && state.act === 3 && state.alertHoldMode;
    if (!showAct3 && !showAct4) {
      strip.hidden = true;
      return;
    }
    const label = showAct3 ? '告警 · 查看' : '边界告警 · 查看';
    const aria = showAct3
      ? '展开 #9 停滞诊断告警与剪枝切换操作'
      : '展开 #10 边界泛化告警与收紧 v3 快路径操作';
    strip.innerHTML = `<span class="sas-dot" aria-hidden="true"></span><span>${label}</span>`;
    strip.setAttribute('aria-label', aria);
    strip.setAttribute('aria-expanded', String(Boolean(state.alertEvidenceOpen)));
    strip.dataset.tip = showAct3 ? '点击展开核间负载失衡诊断卡，可直接剪枝并转向核间调度' : '点击展开边界泛化诊断卡，可直接收紧 v3 并 Fork 快路径';
    strip.classList.toggle('is-open', Boolean(state.alertEvidenceOpen));
    strip.hidden = false;
  }

  function renderStageEvidenceCard() {
    const card = $('stageEvidenceCard');
    if (!card) return;
    card.classList.toggle('is-compile-evidence', state.act === 1);
    document.querySelectorAll('.landscape-callout[data-run-id="#7"]').forEach(n => {
      n.style.display = state.act === 1 && state.alertEvidenceOpen ? 'none' : '';
    });
    if (state.activeView === 'canvas' && atPrecisionStop() && state.alertEvidenceOpen) {
      card.innerHTML = `<header class="ev-head">
        <h3 class="ev-title">Golden 对拍未通过</h3>
        <span class="ev-metric mono">#4 · 410 μs</span>
        <button type="button" class="ads-close" data-ev-action="close" aria-label="关闭精度告警" data-tip="关闭精度告警"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
      </header>
      <p class="ev-cause">耗时比 #2 缩短 <strong>9.3%</strong>，但精度未达标。<br>查看超差 Tensor 的数值与源码，核查原因。</p>
      <footer class="ev-foot">
        <button type="button" class="ev-primary-cta ev-precision-cta" data-investigation-open="precision" data-tip="在计算图中定位首个超差 Tensor">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M10 1v4m0 10v4M1 10h4m10 0h4"/><circle cx="10" cy="10" r="1" fill="currentColor"/></svg>
          在计算图定位精度
        </button>
      </footer>`;
      card.hidden = false;
      return;
    }
    if (state.activeView === 'canvas' && state.act === 1 && state.alertEvidenceOpen) {
      card.innerHTML = `<header class="ev-head"><h3 class="ev-title">编译期 UB 越界拦截</h3><span class="ev-metric mono">#5 · +42 KB</span><button type="button" class="ads-close" data-ev-action="close" aria-label="关闭诊断证据卡"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
        <div class="ev-svg-wrap"><svg width="100%" height="56" viewBox="0 0 400 70" role="img" aria-label="Vec 需求 234 KB，超过 192 KB 预算 42 KB"><text x="10" y="13" fill="var(--ss-text-secondary)" font-size="10">Vec 需求 234 KB</text><text x="292" y="13" text-anchor="middle" fill="var(--ss-anomaly)" font-size="10">192 KB 预算上限</text><rect x="10" y="27" width="282" height="16" fill="var(--ss-text-secondary)" opacity=".5"/><rect x="292" y="27" width="62" height="16" fill="var(--ss-anomaly)"/><path d="M292 20V53" stroke="var(--ss-anomaly)" stroke-dasharray="3 3"/><text x="354" y="65" text-anchor="end" fill="var(--ss-anomaly)" font-size="10">+42 KB · 编译拦截</text></svg></div>
        <p class="ev-cause">三级预取需要 <strong>234 KB</strong>，P36 在分配内存时拦截了 #5。</p>
        <footer class="ev-foot"><a class="ev-card-link" href="../../Design/pass-object-inspector/pass-unified-optimized.html" data-ev-action="open-pass-inspector">查看 P36 内存分配 ↗</a></footer>`;
      card.hidden = false;
      return;
    }
    const isAct3 = state.activeView === 'canvas' && state.act === 2 && state.alertEvidenceOpen;
    const isAct4 = state.activeView === 'canvas' && state.act === 3 && state.alertEvidenceOpen;
    if (!isAct3 && !isAct4) {
      card.hidden = true;
      card.innerHTML = '';
      return;
    }
    const splitFooter = Boolean(state.alertDockDismissed);

    if (isAct3) {
      const footHtml = splitFooter
        ? `<a class="ev-card-link" href="../../Design/PyPTO-Compute-Explorer-UI/csa.html?view=assignment&v=186" data-ev-action="open-compute-assignment" data-tip="直达 Compute Explorer 的核间 Assignment 视图">Compute Explorer · Assignment ↗</a>
           <button type="button" class="ev-primary-cta" data-ev-action="commit-prune-dispatch" data-tip="剪枝当前停滞的 InCore 路径，转向 24 核 SPMD 错峰编排">剪枝并转核间调度 →</button>`
        : `<a class="ev-card-link" href="../../Design/PyPTO-Compute-Explorer-UI/csa.html?view=assignment&v=186" data-ev-action="open-compute-assignment" data-tip="直达 Compute Explorer 的核间 Assignment 视图">在 Compute Explorer 查看分核明细 ↗</a>`;
      card.innerHTML = `
        <header class="ev-head">
          <h3 class="ev-title">核间负载失衡</h3>
          <span class="ev-metric mono">#9 · 极差 2.46×</span>
          <button type="button" class="ads-close" data-ev-action="close" aria-label="关闭诊断证据卡" data-tip="关闭诊断证据卡">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>
          </button>
        </header>
        <div class="ev-svg-wrap">${buildStageEvidenceSvg(2)}</div>
        <p class="ev-cause"><strong>12 个核先跑完。</strong>把部分任务从慢核分给空闲核。</p>
        <footer class="ev-foot">${footHtml}</footer>
      `;
    } else {
      const footHtml = splitFooter
        ? `<button type="button" class="ev-card-link" data-ev-action="open-diff-10" data-tip="在多轮对照查看 #10 的边界 shape 退化明细">多轮对照 · 边界明细 ↗</button>
           <button type="button" class="ev-primary-cta" data-ev-action="commit-fork-fastpath" data-tip="收紧至 v3（≤ +2.0%）并基于 #10 Fork t_dim≤4 快路径">收紧 v3 并 Fork 快路径 →</button>`
        : `<button type="button" class="ev-card-link" data-ev-action="open-diff-10" data-tip="在多轮对照查看 #10 的边界 shape 退化明细">对比各 Shape 的耗时 ↗</button>`;
      card.innerHTML = `
        <header class="ev-head">
          <h3 class="ev-title">小 Shape 和尾块超限</h3>
          <span class="ev-metric mono">#10 · 最大退化 +5.5%</span>
          <button type="button" class="ads-close" data-ev-action="close" aria-label="关闭诊断证据卡" data-tip="关闭诊断证据卡">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>
          </button>
        </header>
        <div class="ev-svg-wrap">${buildStageEvidenceSvg(3)}</div>
        <p class="ev-cause"><strong>#10 未通过 v3。</strong>24 核静态切分下，两组耗时涨幅超过 2%。</p>
        <footer class="ev-foot">${footHtml}</footer>
      `;
    }
    card.hidden = false;
  }

  function getAlertDockConfig() {
    if (state.activeView !== 'canvas' || !evolutionSettled()) return null;
    if (atPrecisionStop()) {
      return {
        stage: 'alert', reopenLabel: '#4 精度告警 · 展开处理方案',
        question: '#4 性能改善但 Golden 未通过，你想如何处理？',
        options: [
          { num: '1', label: '在原计算图诊断精度，核查 Tensor 与源码' },
          { num: '2', label: '采用推荐处置：保留 Ring，撤销提前舍入并回退 #2，继续演进', recommended: true },
        ],
        placeholder: '填写其他精度处理意见...',
      };
    }
    if (state.act === 1) {
      return {stage:'alert',reopenLabel:'#5 编译期内存越界 · 展开诊断与决策', question:'#5 编译期内存越界被拦截，你想如何处理？',options:[{num:'1',label:'保留三级预取，调小分块',selected:state.passDecision==='smaller-tile'},{num:'2',label:'将 UB 限为 2 槽以内，继续演进',recommended:true,selected:false}],placeholder:'填写其他优化方向...'};
    }
    if (state.act === 2) {
      return {
        stage: 'alert',
        reopenLabel: '#9 停滞告警 · 展开诊断与决策',
        question: '#6 / #8 / #9 连续停滞，你想如何继续实验？',
        options: [
          { num: '1', label: '维持当前方向，不演进', selected: state.story.refute.choice === 'keep-incore' },
          { num: '2', label: '剪枝当前路径，转向核间调度', recommended: true, selected: state.story.refute.choice === 'prune-dispatch' },
        ],
        placeholder: '填写其他优化方向...',
      };
    }
    if (state.act === 3) {
      return {
        stage: 'alert',
        reopenLabel: '#10 边界告警 · 展开诊断与决策',
        question: '#10 触发边界泛化告警，收紧为 v3（≤ +2.0%）后如何继续？',
        options: [
          { num: '1', label: '放弃 #10，回到 #3 / #9 重搜', selected: state.story.fork.choice === 'rollback-base' },
          { num: '2', label: '保留 #10，派生 t_dim≤4 快路径', recommended: true, selected: state.story.fork.choice === 'fork-fastpath' },
        ],
        placeholder: '填写其他优化方向...',
      };
    }
    return null;
  }

  function renderAlertDock() {
    const sheet = $('alertDockSheet');
    const pill = $('alertReopenPill');
    if (!sheet || !pill) return;
    const cfg = getAlertDockConfig();
    if (!cfg) {
      sheet.hidden = true;
      pill.hidden = true;
      return;
    }
    if (state.alertDockDismissed) {
      sheet.hidden = true;
      if (state.alertHoldMode) {
        // In holding state, persistent entry moves into context on the canvas (#stageAlertStrip)
        pill.hidden = true;
        return;
      }
      pill.hidden = false;
      pill.dataset.stage = cfg.stage;
      pill.innerHTML = `<span class="ads-dot" aria-hidden="true"></span><span>${escapeHtml(cfg.reopenLabel)}</span>`;
      pill.setAttribute('aria-label', cfg.reopenLabel);
      return;
    }

    pill.hidden = true;
    sheet.hidden = false;
    sheet.dataset.stage = cfg.stage;
    const draft = state.alertDockDraft || '';
    const optsHtml = cfg.options.map((o, idx) => `
      <button type="button" class="ads-opt ${o.selected ? 'is-selected' : ''}" data-ads-opt="${idx}">
        <span class="ads-keycap mono">${o.num}</span>
        <span class="ads-opt-label">${escapeHtml(o.label)}</span>
        ${o.recommended ? '<span class="badge-pill badge-recommend ads-recommend">推荐</span>' : ''}
        <span class="ads-arrow" aria-hidden="true">→</span>
      </button>
    `).join('');
    const feedbackHtml = state.alertDockFeedback
      ? `<div class="ads-feedback" role="status">${escapeHtml(state.alertDockFeedback)}</div>`
      : '';

    sheet.innerHTML = `
      <div class="ads-head">
        <div class="ads-head-main">
          <span class="ads-dot" aria-hidden="true"></span>
          <p class="ads-question">${escapeHtml(cfg.question)}</p>
        </div>
        <button type="button" class="ads-close" data-ads-action="skip" aria-label="暂时收起提示" data-tip="暂时收起提示 (Esc)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>
        </button>
      </div>
      <div class="ads-options" role="group" aria-label="${escapeHtml(cfg.question)}">
        ${optsHtml}
      </div>
      ${feedbackHtml}
      <form class="ads-footer" id="alertDockForm">
        <svg class="ads-pencil" viewBox="0 0 16 16" aria-hidden="true"><path d="M11.5 2.5l2 2-7.5 7.5-2.8.8.8-2.8 7.5-7.5z"/></svg>
        <input class="ads-input" id="alertDockInput" type="text" autocomplete="off" value="${escapeHtml(draft)}" placeholder="${escapeHtml(cfg.placeholder)}" aria-label="填写其他优化方向" />
        <div class="ads-actions">
          <button type="button" class="ads-skip-btn" data-ads-action="skip">跳过</button>
          <button type="submit" class="ads-send-btn" id="alertDockSendBtn" ${draft.trim() ? '' : 'disabled'}>发送</button>
        </div>
      </form>
    `;
  }

  function renderAlertExperience() {
    renderAlertDock();
    renderStageAlertStrip();
    renderStageEvidenceCard();
    const syncOverlayPositions = () => {
      if ($('stageAlertStrip') && !$('stageAlertStrip').hidden) positionStageAlertStrip();
      if ($('stageEvidenceCard') && !$('stageEvidenceCard').hidden) positionStageEvidenceCard();
    };
    syncOverlayPositions();
    requestAnimationFrame(syncOverlayPositions);
  }

  function openPrecision() {
    openSingleToolModal('compute-explorer', state.runs.find(r => r.id === '#4'));
  }

  function showPrecisionFeedback() {
    state.alertDockDismissed = false;
    state.alertEvidenceOpen = true;
    state.alertDockFeedback = '精度处置已记录：回退 #2，同输入复验恢复，未复测性能。请确认继续 R3。';
  }

  function receivePrecision(event) {
    const frame = $('toolModalIframe');
    if (frame.hidden || !isPrecisionResult(event, frame)) return;
    closeToolModal();
    recordPrecision(state, event.data);
    state.inspectorOpen = false;
    if (atPrecisionStop()) showPrecisionFeedback();
    renderAll();
    showToast(atPrecisionStop() ? '已记录 #4 处置，等待专家确认继续 R3' : '已记录 #4 处置');
  }

  function handleAlertDockOption(idx) {
    if (atPrecisionStop()) {
      if (idx === 0) return openPrecision();
      recordPrecision(state);
      state.alertDockDraft = '';
      state.alertDockFeedback = '';
      state.inspectorOpen = false;
      state.runs.push(...D.BASE_RUNS.filter(r => r.round === 3).map(r => ({ ...r, isRunning: false })));
      startEvolution(3, true);
      return;
    }
    if (state.act === 1) {
      state.passDecision = idx === 1 ? 'ub-ban' : 'smaller-tile';
      if (idx === 1) {
        state.reflexionRules.unshift({id:'rx-1',source:'Pass 编译观测 · #5 / P36',rule:'UB 同时驻留不超过 2 槽位；禁止三级预取超出 192 KB 预算。'});
        goToStoryAct(2);
      } else {
        state.alertDockFeedback = '已记录：保持三级预取思路，尝试调小分块。';
        renderAlertExperience();
      }
      return;
    }
    if (state.act === 2) {
      if (idx === 0) {
        state.story.refute.choice = 'keep-incore';
        state.alertDockDismissed = true;
        state.alertEvidenceOpen = false;
        state.alertHoldMode = true;
        state.alertDockFeedback = '';
        renderShell();
        renderAlertExperience();
      } else {
        state.story.refute.choice = 'prune-dispatch';
        state.alertHoldMode = false;
        state.auditEvents.push({
          ts: nowTs(), kind: 'human',
          title: '专家拍板 · 停滞反证',
          detail: '剪枝停滞 InCore，转向 24 核 SPMD 错峰编排',
        });
        goToStoryAct(3);
      }
      return;
    }

    if (state.act === 3) {
      if (idx === 0) {
        applyGateDecision('tighten-v3');
        state.story.gate.choice = 'tighten-v3';
        state.story.fork.viewed = true;
        state.story.fork.choice = 'rollback-base';
        state.alertDockDismissed = true;
        state.alertEvidenceOpen = false;
        state.alertHoldMode = true;
        state.alertDockFeedback = '';
        renderAll();
      } else {
        state.story.gate.choice = 'tighten-v3';
        state.story.fork.viewed = true;
        state.story.fork.choice = 'fork-fastpath';
        state.alertHoldMode = false;
        state.auditEvents.push({
          ts: nowTs(), kind: 'human',
          title: '专家拍板 · 边界收紧与路线分岔',
          detail: '收紧至 v3（≤ +2.0%），保留 #10 24核收益并 Fork t_dim≤4 快路径',
        });
        goToStoryAct(4);
      }
    }
  }

  function handleAlertDockCustomSubmit(rawText) {
    const text = (rawText || '').trim();
    if (!text) return;
    state.alertDockDraft = '';
    state.threadMessages.push({ role: 'user', ts: nowTs(), text });
    state.threadMessages.push({ role: 'agent', ts: nowTs(), text: `已记录：「${text}」，可继续查看证据或选择上方方案。` });
    state.auditEvents.push({ ts: nowTs(), kind: 'human', title: '专家补充方向', detail: text });
    state.alertDockFeedback = `已记录自定义方向：「${text}」`;
    renderComposerDock();
    renderAlertExperience();
    showToast('已记录自定义优化方向');
  }

  function updateStageAlert() {
    renderAlertExperience();
  }

  function renderOpenStage() {
    interventionPreview.dismiss();
    stopLandscapeEngine();
    stopBullseyeEngine();
    const svg=$('stageSvg'), scene=$('scene');if(!svg||!scene)return;
    // The stage is the squeezed right pane, not the whole viewport; every scheme
    // re-lays out against this live width as the drawer slides open/closed.
    const pane=$('canvasStagePane');
    const w=Math.max(320,Math.round(pane?.clientWidth||innerWidth));
    const h=Math.max(360,Math.round(pane?.clientHeight||innerHeight));
    stageSize={w,h};svg.setAttribute('viewBox',`0 0 ${w} ${h}`);scene.innerHTML='';stagePositions={};
    $('canvasMain').dataset.scheme=state.canvasScheme;
    $('bullseyeGateBar').hidden=state.canvasScheme!=='bullseye';
    const draw = { landscape: drawLandscape, bullseye: drawBullseye, swimlane: drawSwimlane };
    if (state.canvasScheme !== 'landscape') lastLandscapeSnapshot = null;
    scheduleOrbEntries();
    (draw[state.canvasScheme] || drawLandscape)(scene,w,h);
    renderInteractiveLegend();applyCanvasSpotlight();
    updateStageCamera();renderStageControls();renderCompareFloatBar();
    $('canvasMain').classList.toggle('is-marquee-mode',state.multiSelectMode);
    updateStageAlert();
  }
  function separateCanvasFooter() {
    return innerWidth<=1100 || (state.contractDrawerOpen && innerWidth<=1480);
  }
  function plotBounds(w,h) {
    if (embedPanelMode === 'landscape-tall') {
      return { left: 92, right: w - 184, top: 72, bottom: h - 126 };
    }
    // Extra breathing room around the enlarged sculptural spheres and the stall label.
    const compact=w<=1100 || separateCanvasFooter();
    const left=compact?76:(state.contractDrawerOpen?84:118);
    const right=w-(compact?144:w<1360?228:290);
    // Place the metric picker just below the fixed constraint trigger.
    const top=innerWidth<760?190:184;
    // The sheet overlays the plot. Only the persistent composer, shortcuts and
    // axis labels need clearance, plus the separate footer on narrow screens.
    const footer=separateCanvasFooter()?42:0;
    const bottom=Math.max(top+86,h-footer-(h<840?262:272));
    return {left,right,top,bottom};
  }
  function targetLabelY(top,line) { return line-top<28 ? line+16 : line-12; }
  function drawLandscape(root,w,h) {
    buildLandscapeGradients();
    const b=plotBounds(w,h);
    const layout=computeLandscapeLayout({runs:state.runs,b,metric:activeMetric,h,measure,landscapeRadius,vecLimitKB:state.contract.vecLimitKB,targetUs:activeTargetUs()});
    const {positions,maxRound,target,y,x,colStep,bandByRound,xAxisY}=layout;
    stagePositions=positions;
    const now=performance.now();
    const entering=id=>now-orbStarts.get(id)<ORB_ENTER_MS;
    const shouldMorph=landscapeMorphPending && Boolean(lastLandscapeSnapshot) && !prefersReducedMotion();
    const prevSnapshot=shouldMorph?lastLandscapeSnapshot:null;
    landscapeMorphPending=false;

    // Explicit Z-order layers: Wave Bands -> Axes -> Axis Drop -> Stagnation Hull -> Edges -> Business Overlays -> Whiskers -> Callouts -> Nodes (topmost)
    const bandsLayer=svgEl('g',{class:'landscape-bands-layer'},root);
    const axesLayer=svgEl('g',{class:'landscape-axes-layer'},root);
    const axisDropLayer=svgEl('g',{class:'landscape-axis-drop',opacity:0},root);
    const stallLayer=svgEl('g',{class:'landscape-stall-layer'},root);
    const edgesLayer=svgEl('g',{class:'landscape-edges-layer'},root);
    const overlayLayer=svgEl('g',{class:'landscape-business-layer'},root);
    const whiskersLayer=svgEl('g',{class:'landscape-whiskers-layer'},root);
    const calloutsLayer=svgEl('g',{class:'landscape-callouts-layer'},root);
    const nodesLayer=svgEl('g',{class:'landscape-nodes-layer'},root);

    const ticks=activeMetric==='vec'?[0,64,128,192,256]:activeMetric==='speedup'?[1,1.5,2,2.5]:[layout.min];
    if(activeMetric==='latency'){
      const step=(b.bottom-b.top)<280?100:50;
      for(let value=Math.ceil((layout.min+1)/step)*step;value<=layout.max;value+=step){
        if(y(value)-y(ticks.at(-1))>=26)ticks.push(value);
      }
    }
    // Y-axis title is now the interactive #stageMetricPicker (pinned above b.top by renderStageControls).
    ticks.forEach(v=>{
      stageLine(axesLayer,b.left,y(v),b.right,y(v),{'stroke-dasharray':'2 6',opacity:.5});
      stageText(axesLayer,b.left-34,y(v)+4,activeMetric==='speedup'?v.toFixed(1):String(v),{'text-anchor':'end'});
    });
    const xLabelY=b.bottom+(h<840?60:68);
    stageLine(axesLayer,b.left,xAxisY,b.right,xAxisY,{opacity:.32});
    const xTickEls={}, waveBandEls={};
    for(let round=0;round<=maxRound;round++) {
      const band=bandByRound[round];
      const rx=band.centerX; // x(round) — exact same computed centre
      waveBandEls[round]=svgEl('rect',{
        x:band.left.toFixed(2),
        y:b.top.toFixed(2),
        width:band.width.toFixed(2),
        height:(xAxisY-b.top).toFixed(2),
        class:'landscape-wave-band',
        'data-round':String(round),
        'data-parity':round%2===1?'odd':'even'
      },bandsLayer);
      stageLine(axesLayer,rx,xAxisY-3,rx,xAxisY+3,{opacity:.45});
      xTickEls[round]=stageText(axesLayer,rx,xLabelY,round===0?'R0 基线':`Round ${round}`,{'text-anchor':'middle',class:'landscape-x-tick'});
    }
    const targetY=y(target);
    const targetHatchH=activeMetric==='vec'?0:Math.max(0,targetY-b.top);
    const targetZoneRect=svgEl('rect',{
      x:b.left.toFixed(2),
      y:b.top.toFixed(2),
      width:(b.right-b.left).toFixed(2),
      height:targetHatchH.toFixed(2),
      fill:'url(#targetZoneHatch)',
      opacity:targetHatchH>0.5?'1':'0',
      class:'ls-target-zone-hatch'
    },bandsLayer);
    const targetLine=stageLine(axesLayer,b.left,targetY,b.right,targetY,{stroke:activeMetric==='vec'?C.regress:C.adopted,'stroke-dasharray':'6 6',opacity:.72});
    const draftTag=state.contractDrawerOpen&&isContractDirty()?' · 草稿':'';
    const targetLabel=stageText(axesLayer,b.left+12,targetLabelY(b.top,targetY),activeMetric==='vec'?`容量上限 ${target} KB`:`${state.contract.version} 耗时目标 ${activeTargetUs().toFixed(1)} μs · ${(482/activeTargetUs()).toFixed(2)}×${draftTag}`,{'text-anchor':'start',fill:activeMetric==='vec'?C.regress:C.adopted});

    // Dedicated vertical dashed drop-line + X-axis highlight bar + left Y-axis tick dot
    const dropLine=svgEl('line',{x1:0,y1:0,x2:0,y2:0,'stroke-dasharray':'3 3','stroke-width':1.5,class:'axis-drop-line'},axisDropLayer);
    const dropBar=svgEl('line',{x1:0,y1:xAxisY,x2:0,y2:xAxisY,'stroke-width':2.5,'stroke-linecap':'round',class:'axis-drop-bar'},axisDropLayer);
    const dropYDot=svgEl('circle',{cx:b.left,cy:0,r:3,opacity:0,class:'axis-drop-ydot'},axisDropLayer);

    let stallPath=null,stallLabel=null;
    if(evolutionSettled() && positions['#6'] && positions['#8'] && positions['#9']) {
      const anchor=buildStallHullPath(positions['#6'],positions['#8'],positions['#9']);
      stallPath=svgEl('path',{d:anchor.d,fill:'url(#ls-stall)',stroke:'none','pointer-events':'none'},stallLayer);
      stallLabel=stageText(stallLayer,anchor.labelX,anchor.labelY,'停滞 · #6 / #8 / #9 样本包络重叠',{class:'stage-stall-label','text-anchor':'middle',fill:'var(--ss-warning)','font-size':10});
    }

    const edges=[];
    state.runs.forEach(r=>{
      const a=positions[r.parentId], p=positions[r.id]; if(!a||!p)return;
      const isDashed=p.missing||r.isRunning||isPrunedRun(r);
      const initOp=entering(r.id)?0:(isPrunedRun(r)?0.22:0.72);
      const edgeEl=svgEl('path',{d:'',fill:'none',stroke:runColor(r),'stroke-width':1.8,'stroke-dasharray':isDashed?'4 5':'none',opacity:initOp,class:'landscape-edge','data-from':r.parentId,'data-to':r.id},edgesLayer);
      const arrow=svgEl('path',{fill:'none',stroke:runColor(r),'stroke-width':2,visibility:'hidden','pointer-events':'none','marker-end':`url(#ls-arrow-${bullseyeArrowKind(r)})`},edgesLayer);
      const bypass=p.missing?[]:state.runs.filter(mid=>mid.round>a.wave && mid.round<p.wave).map(mid=>mid.id);
      edges.push({el:edgeEl,arrow,from:r.parentId,to:r.id,bypass,failed:p.missing,above:!p.missing&&r.axis!=='memory',
        primary:r.buildOk&&r.testsOk&&r.axis!=='memory',curOpacity:initOp,wave:r.round??0,isDashed,isPruned:isPrunedRun(r)});
    });

    // Business overlays native to 演进地形: rollback arcs -> epoch curtain -> expert diamonds.
    const rollbackLayer=svgEl('g',{class:'landscape-rollback-layer'},overlayLayer);
    const curtainLayer=svgEl('g',{class:'landscape-curtain-layer'},overlayLayer);
    const humanLayer=svgEl('g',{class:'ls-interventions-top'},root);
    const breadcrumb=stageText(root,b.left+136,b.top-22,'',{'text-anchor':'start','font-size':11,class:'ls-breadcrumb',opacity:0});

    const rollbackRefs=[];
    state.runs.forEach(r=>{
      if(!r.rollbackTo||!positions[r.id]||!positions[r.rollbackTo])return;
      const g=svgEl('g',{class:'ls-rollback'},rollbackLayer);
      const path=svgEl('path',{d:'',fill:'none',stroke:C.regress,'stroke-width':1.3,'stroke-dasharray':'4 3',opacity:.55,'marker-end':'url(#ls-rollback-arrow)'},g);
      const label=stageText(g,0,0,`回退至 ${r.rollbackTo}`,{'text-anchor':'end',fill:C.regress,'font-size':9.5,opacity:0,'font-family':'inherit'});
      rollbackRefs.push({id:r.id,to:r.rollbackTo,g,path,label,curOp:.55,curLabel:0});
    });

    let curtainRef=null;
    if(state.contractEpochX!=null && positions['#10'] && positions['#11']){
      const g=svgEl('g',{class:'ls-curtain'},curtainLayer);
      const l1=stageLine(g,0,0,0,0,{stroke:C.accent,'stroke-width':1,'stroke-dasharray':'6 5',opacity:.55});
      const l2=stageLine(g,0,0,0,0,{stroke:C.accent,'stroke-width':1,'stroke-dasharray':'6 5',opacity:.55});
      const pill=svgEl('g',{class:'ls-curtain-badge',role:'button',tabindex:0,'data-tip':'查看 v1→v3 约束变更详情'},g);
      const tag=interventionTag(pill,'ha-gate','收紧门禁 v1→'+state.contract.version);
      // Place v1→v3 curtain left of center (~34% of #10→#11 span, clear of #10 bubble edge)
      // so causal order reads cleanly: #10 → 约束变更 v1→v3 → ◆ Fork 快路径 (t=0.68) → #11.
      const p10=positions['#10'], p11=positions['#11'];
      const rawCurtainX=p10.cx+(p11.cx-p10.cx)*0.34;
      const safeCurtainX=Math.min((p10.cx+p11.cx)*0.5-10, Math.max(p10.cx+p10.r+6, rawCurtainX));
      curtainRef={l1,l2,pill,tag,top:b.top-4,bottom:xAxisY,curtainX:safeCurtainX};
    }

    const humanRefs=[];
    state.humanAnchors.forEach(a=>{
      const target=state.runs.find(r=>r.id===a.nearRunId);
      if(!target||!target.parentId||!positions[target.id]||!positions[target.parentId])return;
      const g=svgEl('g',{class:'ls-human-mark','data-intervention-id':a.id,role:'button',tabindex:0,'data-tip':'点击查看专家介入决策','aria-label':`专家介入 ${a.shortLabel}`},humanLayer);
      const drop=stageLine(g,0,0,0,0,{stroke:'var(--intervention-ink)','stroke-dasharray':'2 5','stroke-width':1,opacity:.28,'pointer-events':'none'});
      const hit=svgEl('circle',{cx:0,cy:0,r:11,fill:'transparent','pointer-events':'all'},g);
      const diamond=svgEl('path',{d:'',fill:'var(--intervention-ink)',stroke:'var(--ss-bg)','stroke-width':1.8},g);
      const tag=interventionTag(g,a.id,a.shortLabel);
      humanRefs.push({a,fromId:target.parentId,toId:target.id,g,hit,drop,diamond,tag,curOp:1});
    });

    const whiskerRefs=[], nextWhiskers={};
    state.runs.forEach(r=>{
      const p=positions[r.id];
      if(numeric(r)&&r.latencyRangeUs && activeMetric!=='vec') {
        const range=r.latencyRangeUs.map(v=>activeMetric==='speedup'?482/v:v).map(y);
        nextWhiskers[r.id]=range;
        const line=stageLine(whiskersLayer,p.cx,range[0],p.cx,range[1],{stroke:runColor(r),'stroke-width':2.5,opacity:.45});
        const cap0=stageLine(whiskersLayer,p.cx-5,range[0],p.cx+5,range[0],{stroke:runColor(r),opacity:.62});
        const cap1=stageLine(whiskersLayer,p.cx-5,range[1],p.cx+5,range[1],{stroke:runColor(r),opacity:.62});
        whiskerRefs.push({id:r.id,line,cap0,cap1,toY0:range[0],toY1:range[1]});
      }
    });

    const callouts=computeLandscapeCallouts(state.runs,positions,b,w);
    const calloutRefs=[], nextCallouts={};
    callouts.forEach(a=>{
      const cGroup=svgEl('g',{class:'landscape-callout','data-run-id':a.id},calloutsLayer);
      const pathEl=svgEl('path',{fill:'none',stroke:C.muted,'stroke-width':.85,opacity:.68},cGroup);
      const run=state.runs.find(r=>r.id===a.id);
      const lane=a.lane;
      cGroup.style.setProperty('--callout-color',runColor(run));
      const labelGroup=svgEl('g',{},cGroup);
      const pillEl=svgEl('rect',{x:0,rx:8,fill:'var(--callout-pill-bg)',stroke:'var(--callout-pill-border)','stroke-width':1,opacity:0,class:'ls-callout-pill'},labelGroup);
      const dotEl=svgEl('circle',{cx:0,cy:0,r:3,fill:C.muted,stroke:'var(--ss-bg)','stroke-width':1,opacity:0,class:'ls-callout-dot'},labelGroup);
      const [title,method]=a.label.split(' · ');
      const detail=method+(run && isPrunedRun(run)?' 已剪枝':'')+(lane?' ↗':'');
      const padX=14,padY=10,lineGap=5;
      const titleEl=stageText(labelGroup,padX,0,title,{'font-size':14,'font-weight':600,fill:'var(--ss-text-secondary)'});
      const detailEl=stageText(labelGroup,padX,0,detail,{'font-size':12,opacity:.84});
      const available=w-(a.lx+6)-2*padX-6;
      const lines=[titleEl,detailEl];
      const boxes=lines.map(line=>{
        const length=line.getComputedTextLength();
        if(length>available){
          line.setAttribute('textLength',available);
          line.setAttribute('lengthAdjust','spacingAndGlyphs');
        }
        return line.getBBox();
      });
      a.height=boxes[0].height+lineGap+boxes[1].height+2*padY;
      const top=-a.height/2;
      titleEl.setAttribute('y',top+padY-boxes[0].y);
      detailEl.setAttribute('y',top+padY+boxes[0].height+lineGap-boxes[1].y);
      pillEl.setAttribute('y',top);
      pillEl.setAttribute('height',a.height);
      pillEl.setAttribute('width',Math.ceil(Math.max(...boxes.map(box=>box.width))+2*padX));
      if(lane){
        cGroup.setAttribute('role','button');
        cGroup.setAttribute('tabindex','0');
        cGroup.setAttribute('data-tip',`打开「${lane.name}」路径控制 · 剪枝止损 / 恢复分支`);
        cGroup.setAttribute('data-lane-id',lane.id);
        cGroup.style.cursor='pointer';
        const openLane=()=>openLaneControls(lane);
        cGroup.addEventListener('click',openLane);
        cGroup.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openLane();}});
      }
      calloutRefs.push({id:a.id,laneId:lane?.id||run?.laneId||null,axis:run?.axis||lane?.axis||null,group:cGroup,pathEl,pillEl,dotEl,labelGroup,nextCallout:a,curOpacity:1});
    });

    positionLandscapeCallouts(callouts,b,w);
    for(const {nextCallout:a,pathEl,labelGroup} of calloutRefs){
      nextCallouts[a.id]={startX:a.startX,startY:a.startY,elbowX:a.elbowX,labelY:a.labelY,lx:a.lx};
      pathEl.setAttribute('d',a.d);
      labelGroup.setAttribute('transform',`translate(${a.lx+6} ${a.labelY})`);
    }

    // Smart default Z-order: OOM/failed bottom -> side-branch siblings middle -> primary evolution lineage (#0,#1,#3,#6,#8,#9,#10,#11) on top.
    const primaryLineage=getAncestryIds('#11');
    const zTier=r=>(!r.buildOk?0:(primaryLineage.has(r.id)||r.isCustom?2:1));
    const orderedRuns=[...state.runs].sort((a,b)=>zTier(a)-zTier(b)||(a.seq??0)-(b.seq??0));
    const nodes={};
    orderedRuns.forEach(r=>{
      const p=positions[r.id];
      nodes[r.id]=createLandscapeNodeState(nodesLayer,r,p,{selected:isRunSelected(r),entering:entering(r.id)});
    });

    const nextSnapshot={
      positions:Object.fromEntries(Object.entries(positions).map(([id,p])=>[id,{cx:p.cx,cy:p.cy,r:p.r}])),
      targetY,
      targetHatchH,
      whiskers:nextWhiskers,
      callouts:nextCallouts
    };

    landscapeEngine={
      rafId:0,
      lastNow:now,
      pulseStart:now,
      entering:Object.values(nodes).some(n=>!n.entered),
      morph:shouldMorph && prevSnapshot?{prev:prevSnapshot,next:nextSnapshot,t0:now,dur:420}:null,
      hoveredId:null,
      activeCalloutId:null,
      chain:null,breadcrumb,crumbOpacity:0,
      lastHoveredId:null,
      dropAlpha:0,
      dropProgress:0,
      stallOpacity:1,
      whiskersOpacity:1,
      xAxisY,
      plotBounds:b,
      nodesLayer,
      stallLayer,
      whiskersLayer,
      stallPath,stallLabel,stallTextWidth:stallLabel?.getComputedTextLength()??0,
      targetZoneRect,
      targetLine,
      targetLabel,
      xTickEls,
      waveBandEls,
      defaultOrder:orderedRuns.map(r=>r.id),
      axisDrop:{group:axisDropLayer,line:dropLine,bar:dropBar,yDot:dropYDot},
      nodes,
      edges,
      whiskerRefs,
      calloutRefs,
      rollbackRefs,
      curtainRef,
      humanRefs
    };
    lastLandscapeSnapshot=nextSnapshot;
    ensureLandscapeLoop();
  }
  // ---------- Bullseye: editorial astronomical dial (时钟螺旋 & 动态扇区), all motion via rAF SVG attrs ----------
  const BULLSEYE_SECTOR_ORDER = ['incore', 'memory', 'dispatch', 'host'];
  const BULLSEYE_WAVE_RADII = [20, 23, 26, 29, 32, 35, 39, 43, 45];
  let bullseyeEngine = null;
  let lastBullseyeSnapshot = null;

  // Exact cubic-bezier(0.22, 1, 0.36, 1) evaluator for the ~420ms mode morph.
  function cubicBezierEase(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = t => ((ax * t + bx) * t + cx) * t;
    const sy = t => ((ay * t + by) * t + cy) * t;
    const dx = t => (3 * ax * t + 2 * bx) * t + cx;
    return x => {
      let t = x;
      for (let i = 0; i < 6; i++) {
        const err = sx(t) - x;
        if (Math.abs(err) < 1e-4) break;
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= err / d;
      }
      return sy(Math.max(0, Math.min(1, t)));
    };
  }
  const bullseyeEase = cubicBezierEase(0.22, 1, 0.36, 1);

  // Walk parentId back to #0. Returns the ordered chain and the exact ancestor edge set.
  function getPredecessorChain(runId, visibleRuns) {
    const byId = new Map(visibleRuns.map(r => [r.id, r]));
    const chain = [], edges = [];
    let cur = byId.get(runId);
    while (cur) {
      chain.unshift(cur);
      const parent = cur.parentId ? byId.get(cur.parentId) : null;
      if (!parent) break;
      edges.unshift([parent.id, cur.id]);
      cur = parent;
    }
    return {
      chain,
      edges,
      ids: new Set(chain.map(r => r.id)),
      edgeSet: new Set(edges.map(([from, to]) => from + '>' + to))
    };
  }
  function bullseyeNodeRadius(r, dialR) {
    const w = Math.min(BULLSEYE_WAVE_RADII.length - 1, Math.max(0, r.round ?? 0));
    const scale = dialR ? Math.min(1, Math.max(0.76, dialR / 252)) : 1;
    return Math.round(BULLSEYE_WAVE_RADII[w] * scale * 10) / 10;
  }
  function bullseyeSafeFrame(w, h) {
    const gate = $('bullseyeGateBar'), dock = $('composerPopover');
    const gateBottom = gate && !gate.hidden ? gate.getBoundingClientRect().bottom : 112;
    const dockTop = dock ? dock.getBoundingClientRect().top : h - 136;
    return computeDialFrame({w,h,gateBottom,dockTop});
  }
  function bullseyeArrowKind(r) {
    if (r.isRunning) return 'pending';
    if (isAdoptedChampion(r)) return 'green';
    if (runColor(r) === C.regress) return 'red';
    return 'gray';
  }
  function bullseyeEdgeControl(eng, a, b) {
    const dx = b.curCx - a.curCx, dy = b.curCy - a.curCy;
    const len = Math.hypot(dx, dy) || 1;
    const mx = (a.curCx + b.curCx) / 2, my = (a.curCy + b.curCy) / 2;
    // Check if chord passes close to the center core label (cx, cy + 8).
    const coreX = eng.cx, coreY = eng.cy + 8;
    const proj = ((coreX - a.curCx) * dx + (coreY - a.curCy) * dy) / (len * len);
    let qx, qy;
    if (proj > 0.14 && proj < 0.86) {
      const px = a.curCx + dx * proj, py = a.curCy + dy * proj;
      const ox = px - coreX, oy = py - coreY;
      const distCore = Math.hypot(ox, oy);
      if (distCore < 58) {
        const nx = distCore > 2 ? ox / distCore : -dy / len;
        const ny = distCore > 2 ? oy / distCore : dx / len;
        const push = Math.max(28, 72 - distCore);
        qx = mx + nx * push;
        qy = my + ny * push;
      }
    }
    if (qx === undefined) {
      const tx = eng.cx - mx, ty = eng.cy - my, tl = Math.hypot(tx, ty) || 1;
      const bend = Math.min(22, len * 0.15);
      qx = mx + tx / tl * bend;
      qy = my + ty / tl * bend;
    }
    return { qx, qy };
  }
  function bullseyeEdgePath(eng, a, b, isHighlight) {
    const { qx, qy } = bullseyeEdgeControl(eng, a, b);
    const tanX = b.curCx - qx, tanY = b.curCy - qy, tanL = Math.hypot(tanX, tanY) || 1;
    const inset = Math.max(0, b.curR) + (isHighlight ? 9 : 4);
    const ex = b.curCx - (tanX / tanL) * inset;
    const ey = b.curCy - (tanY / tanL) * inset;
    return `M ${a.curCx.toFixed(2)} ${a.curCy.toFixed(2)} Q ${qx.toFixed(2)} ${qy.toFixed(2)} ${ex.toFixed(2)} ${ey.toFixed(2)}`;
  }
  // Exact midpoint of the quadratic edge curve: (P0 + 2*Control + P2) / 4.
  function bullseyeEdgeMidpoint(eng, a, b) {
    const { qx, qy } = bullseyeEdgeControl(eng, a, b);
    const dx=b.curCx-qx,dy=b.curCy-qy,len=Math.hypot(dx,dy)||1;
    const ex=b.curCx-dx/len*(Math.max(0,b.curR)+4),ey=b.curCy-dy/len*(Math.max(0,b.curR)+4);
    return { x: (a.curCx + 2 * qx + ex) / 4, y: (a.curCy + 2 * qy + ey) / 4, qx, qy };
  }
  function buildBullseyeStallPillow(cx, cy, pts, dialR) {
    if (pts.length < 2) return null;
    const sorted = pts.slice().sort((a, b) => a.angle - b.angle);
    const rad = d => d * Math.PI / 180;
    const a0 = sorted[0].angle, aEnd = sorted[sorted.length - 1].angle;
    const span = Math.max(1, aEnd - a0);
    const tMid = sorted.length === 3 ? (sorted[1].angle - a0) / span : 0.5;
    const r0 = sorted[0].rr, r1 = sorted.length === 3 ? sorted[1].rr : (sorted[0].rr + sorted[1].rr) / 2, r2 = sorted[sorted.length - 1].rr;
    const n0 = sorted[0].r, n2 = sorted[sorted.length - 1].r;
    const pad = 15;
    const rAt = t => {
      if (sorted.length < 3) return r0 + (r2 - r0) * t;
      const l0 = ((t - tMid) * (t - 1)) / ((0 - tMid) * (0 - 1));
      const l1 = ((t - 0) * (t - 1)) / ((tMid - 0) * (tMid - 1));
      const l2 = ((t - 0) * (t - tMid)) / ((1 - 0) * (1 - tMid));
      return r0 * l0 + r1 * l1 + r2 * l2;
    };
    const hAt = t => {
      const base = n0 + (n2 - n0) * t + pad;
      const waist = 1 - 0.09 * Math.pow(Math.sin(t * Math.PI * 2), 2);
      return base * waist;
    };

    const steps = 28, capSteps = 10;
    const ring = [];
    // Outer curve from start (#6) to end (#9)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, a = rad(a0 + span * t);
      const rr = rAt(t) + hAt(t);
      ring.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    // Semicircular C1 end-cap around end node (#9)
    const endA = rad(aEnd), endRc = rAt(1), endH = hAt(1);
    const endCx = cx + Math.cos(endA) * endRc, endCy = cy + Math.sin(endA) * endRc;
    for (let i = 1; i < capSteps; i++) {
      const phi = endA + (Math.PI * i) / capSteps;
      ring.push([endCx + Math.cos(phi) * endH, endCy + Math.sin(phi) * endH]);
    }
    // Inner curve from end (#9) back to start (#6)
    for (let i = steps; i >= 0; i--) {
      const t = i / steps, a = rad(a0 + span * t);
      const rr = rAt(t) - hAt(t);
      ring.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    // Semicircular C1 end-cap around start node (#6)
    const startA = rad(a0), startRc = rAt(0), startH = hAt(0);
    const startCx = cx + Math.cos(startA) * startRc, startCy = cy + Math.sin(startA) * startRc;
    for (let i = 1; i < capSteps; i++) {
      const phi = startA + Math.PI + (Math.PI * i) / capSteps;
      ring.push([startCx + Math.cos(phi) * startH, startCy + Math.sin(phi) * startH]);
    }

    // Closed Catmull-Rom -> cubic Bezier for guaranteed C1 smoothness, zero sharp corners
    const n = ring.length, f = v => v.toFixed(2);
    let d = `M ${f(ring[0][0])} ${f(ring[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = ring[(i - 1 + n) % n], p1 = ring[i], p2 = ring[(i + 1) % n], p3 = ring[(i + 2) % n];
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C ${f(c1x)} ${f(c1y)}, ${f(c2x)} ${f(c2y)}, ${f(p2[0])} ${f(p2[1])}`;
    }
    d += ' Z';
    // Place label cleanly between Round 4 and Round 5 outside the arc so it never overlaps Round 4.
    const labelAngle = sorted.length === 3 ? (sorted[1].angle + sorted[2].angle) / 2 : (a0 + aEnd) / 2;
    const labelR = Math.max(dialR + 22, rAt(0.75) + hAt(0.75) + 18);
    return {
      d,
      labelX: cx + Math.cos(rad(labelAngle)) * labelR,
      labelY: cy + Math.sin(rad(labelAngle)) * labelR
    };
  }
  function getBullseyeHoverDetail(r) {
    const axis = r.id === '#0' ? '基线实现' : (D.AXIS_META[r.axis]?.short || '调优方向');
    const kicker = `${r.id} · ${axis}`;
    let hero, sub;
    if (r.isRunning) { hero = '待采样'; sub = '候选分支 · 等待设备回传'; }
    else if (!numeric(r)) { hero = '× 拦截'; sub = `Vec 静态 ${r.vecKB || 234}KB 超案例预算`; }
    else {
      hero = `${r.p0Latency.toFixed(1)} μs`;
      if (isAdoptedChampion(r)) sub = '6/6 全门禁通过 · 已采纳';
      else if (state.contract.p1GuardrailEnabled && r.p1RegressionPct > state.contract.p1MaxRegressionPct) sub = `泛化 +${r.p1RegressionPct.toFixed(1)}% 违例`;
      else if (r.id === '#4') sub = 'Golden 未过 · 根因待核查';
      else if (r.id === '#7') sub = '原位写回 · 性能回退';
      else if (['#6', '#8', '#9'].includes(r.id)) sub = '同半径原地绕圈 · 停滞';
      else if (r.id === '#0') sub = '1.00× · 基线 482 μs';
      else sub = `${(482 / r.p0Latency).toFixed(2)}× · ${r.shortLabel || '收敛推进'}`;
    }
    // Business cues take precedence and bypass the short-label truncation so the reason stays legible.
    let specialCue = null;
    if (isContractInvalidated(r.id)) specialCue = r.id === '#10' ? 'v3 契约失效 · 泛化 +5.5%' : 'v3 契约失效 · 性能回退';
    if (specialCue) sub = specialCue;
    const visualLen = s => [...s].reduce((a, ch) => a + (/[\u3000-\u9fff]/.test(ch) ? 1.8 : 1), 0);
    if (!specialCue && visualLen(sub) > 15) {
      let out = '', w = 0;
      for (const ch of sub) { const cw = /[\u3000-\u9fff]/.test(ch) ? 1.8 : 1; if (w + cw > 14.2) break; out += ch; w += cw; }
      sub = out.trimEnd() + '…';
    }
    return { kicker, hero, sub, status:orbDetailStatus(r) };
  }
  function ensureBullseyeDefs() {
    buildLandscapeGradients();
    const defs = $('stageDefs');
    if (!defs) return;
    const light = state.theme === 'light';
    const core = svgEl('radialGradient', { id: 'bs-core-glow', cx: '50%', cy: '50%', r: '50%' }, defs);
    svgEl('stop', { offset: '0%', 'stop-color': light ? 'rgba(16,185,129,0.14)' : 'rgba(16,185,129,0.17)' }, core);
    svgEl('stop', { offset: '62%', 'stop-color': light ? 'rgba(16,185,129,0.05)' : 'rgba(16,185,129,0.06)' }, core);
    svgEl('stop', { offset: '100%', 'stop-color': 'rgba(16,185,129,0)' }, core);
    [['bs-arrow-gray', C.neutral], ['bs-arrow-green', 'var(--ss-pass)'], ['bs-arrow-red', 'var(--ss-anomaly)'], ['bs-arrow-pending', 'var(--bubble-pending-fill)'], ['bs-rollback-arrow', 'var(--ss-anomaly)']].forEach(([id, fill]) => {
      const m = svgEl('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto' }, defs);
      svgEl('path', { d: 'M 0 0 L 10 5 L 0 10 Z', fill }, m);
    });
  }
  function createBullseyeNodeState(layer, r, p, { dim, selected }) {
    const baseR = p.r, cx = p.cx, cy = p.cy, wave = Math.max(0, r.round ?? 0);
    const color = runColor(r), adopted = isAdoptedChampion(r);
    const reading = numeric(r) ? `${Math.round(r.p0Latency)}μs` : r.isRunning ? '待采样' : '× 拦截';
    const info = getBullseyeHoverDetail(r);
    const restAlpha = dim ? .22 : 1;
    const rNorm = Math.max(0, Math.min(1, (baseR - 20) / 25));
    const idFontSize = Math.round((9 + rNorm * 3.2) * 10) / 10;
    const metricFontSize = Math.round((11.5 + rNorm * 6.5) * 10) / 10;
    const idOffsetY = -Math.max(4, Math.round(baseR * 0.22 * 10) / 10);
    const metricOffsetY = Math.max(8, Math.round(baseR * 0.30 * 10) / 10);

    const g = svgEl('g', {
      class: 'canvas-node bs-node' + (r.isRunning ? ' is-pending' : ''),
      'data-run-id': r.id, tabindex: 0, role: 'button',
      'aria-label': `${r.id} ${r.shortLabel || ''} ${reading}${selected ? ' · 当前选中' : ''}`,
      'aria-pressed': String(selected)
    }, layer);
    const orbKind = orbKindKey(r, adopted);
    const hitEl = svgEl('circle', { cx, cy, r: Math.max(baseR, 16), fill: 'transparent', stroke: 'none', class: 'bs-hit' }, g);
    const orbBloomEl = svgEl('circle', { cx, cy: cy + baseR * 0.24, r: baseR * 1.24, fill: `url(#orb-bloom-${orbKind})`, opacity: restAlpha * 0.26, class: 'orb-bloom', 'pointer-events': 'none' }, g);
    const orbHaloEl = svgEl('circle', { cx, cy: cy + baseR * 0.14, r: baseR * 1.08, fill: `url(#orb-halo-${orbKind})`, opacity: restAlpha * 0.22, class: 'orb-halo', 'pointer-events': 'none' }, g);
    const discEl = svgEl('circle', { cx, cy, r: baseR, fill: `url(#ls-${orbKind})`, opacity: restAlpha, stroke: 'none', class: 'bs-disc' }, g);
    const orbLayers = createGlassOrbOverlays(g, cx, cy, baseR, orbKind, restAlpha);
    const needsGuard = adopted || (numeric(r) && r.p0Latency <= activeTargetUs() && color === C.regress);
    const guardEl = needsGuard ? svgEl('circle', {
      cx, cy, r: baseR + 5, fill: 'none', stroke: adopted ? 'var(--ss-pass)' : 'var(--ss-anomaly)',
      'stroke-width': 1, 'stroke-dasharray': adopted ? 'none' : '2 3', opacity: adopted ? .42 : .75, class: 'bs-guard'
    }, g) : null;

    const compactGroup = svgEl('g', { class: 'bs-compact', opacity: restAlpha }, g);
    const strike = isContractInvalidated(r.id) ? 'line-through' : 'none';
    const idEl = stageText(compactGroup, cx, cy + idOffsetY, orbLabel(r, adopted), {
      'text-anchor': 'middle', fill: 'var(--bubble-id-ink)', 'font-size': idFontSize,
      'font-weight': 550, 'text-decoration': strike, class: 'bs-id'
    });
    const metricEl = formatOrbNumericText(stageText(compactGroup, cx, cy + metricOffsetY, '', {
      'text-anchor': 'middle', fill: 'var(--bubble-ink)', 'font-size': metricFontSize, 'font-weight': 800,
      'font-family': 'var(--ss-font)', 'text-decoration': strike, class: 'bs-metric'
    }), reading);
    // Tiny v3 cue sits outside the red guard ring so #10 stays legible.
    if (isContractInvalidated(r.id)) stageText(compactGroup, cx, cy + baseR + 17, 'v3 失效', {
      'text-anchor': 'middle', fill: C.regress, 'font-size': 9, 'font-family': 'inherit', class: 'bs-v3-tag'
    });

    const detailGroup = svgEl('g', { class: 'bs-detail', opacity: 0 }, g);
    if (!info.status) detailGroup.setAttribute('transform', 'translate(0 8)');
    const kickerEl = stageText(detailGroup, cx, cy - 37, info.kicker, { 'text-anchor': 'middle', 'font-family': 'var(--ss-font)', 'font-size': 10, 'font-weight': 550, fill: 'var(--bubble-id-ink)', class: 'bs-detail-kicker' });
    const dividerEl = svgEl('line', { x1: cx - 18, x2: cx + 18, y1: cy - 27, y2: cy - 27, stroke: 'var(--bubble-divider)', 'stroke-width': 1, class: 'bs-detail-divider' }, detailGroup);
    const heroEl = formatOrbNumericText(stageText(detailGroup, cx, cy + 4, '', { 'text-anchor': 'middle', 'font-family': 'var(--ss-font)', 'font-size': 25, 'font-weight': 800, fill: 'var(--bubble-ink)', class: 'bs-detail-hero' }), info.hero);
    const subEl = stageText(detailGroup, cx, cy + 23, info.sub, { 'text-anchor': 'middle', 'font-family': 'var(--ss-font)', 'font-size': 10, 'font-weight': 550, fill: 'var(--bubble-sub-ink)', class: 'bs-detail-sub' });
    const statusEl = info.status ? stageText(detailGroup, cx, cy + 40, info.status, { 'text-anchor': 'middle', 'font-family': 'var(--ss-font)', 'font-size': 9, fill: 'var(--bubble-cta-ink)', class: 'bs-detail-cta' }) : null;
    styleOrbLabels(r.id,idEl,kickerEl,heroEl,subEl,statusEl);

    // Understated circular editorial step marker tucked at outer shoulder on hover lineage.
    const tagGroup = svgEl('g', { class: 'bs-step-tag', opacity: 0 }, g);
    const tagBg = svgEl('circle', { cx, cy, r: 8, class: 'bs-step-ring' }, tagGroup);
    const tagTx = stageText(tagGroup, cx, cy + 3, String(wave), { 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, class: 'bs-step-num' });

    g.addEventListener('click', e => selectStageRun(r, e));
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectStageRun(r, e); } });
    g.addEventListener('pointerenter', () => setBullseyeHover(r.id));
    g.addEventListener('pointerleave', () => clearBullseyeHoverIfMatch(r.id));
    g.addEventListener('focus', () => setBullseyeHover(r.id));
    g.addEventListener('blur', () => clearBullseyeHoverIfMatch(r.id));

    return {
      id: r.id, run: r, wave, color, adopted, baseR, hoverR: 72, restAlpha, guardBase: adopted ? .42 : .75,
      angle: p.angle, rr: p.rr, idOffsetY, metricOffsetY,
      baseCx: cx, baseCy: cy, curCx: cx, curCy: cy, curR: baseR,
      curAlpha: restAlpha, curCompact: 1, curDetail: 0, curTag: 0,
      g, hitEl, orbBloomEl, orbHaloEl, discEl, ...orbLayers, guardEl, compactGroup, idEl, metricEl,
      detailGroup, kickerEl, dividerEl, heroEl, subEl, statusEl, tagGroup, tagBg, tagTx
    };
  }
  function applyBullseyeNodeAttrs(n, eng) {
    const cx = n.curCx, cy = n.curCy, r = Math.max(0, n.curR), f = v => v.toFixed(2);
    n.hitEl.setAttribute('cx', f(cx)); n.hitEl.setAttribute('cy', f(cy)); n.hitEl.setAttribute('r', f(Math.max(r, 15)));
    n.discEl.setAttribute('cx', f(cx)); n.discEl.setAttribute('cy', f(cy)); n.discEl.setAttribute('r', f(r));
    n.discEl.setAttribute('opacity', Math.max(0, Math.min(1, n.curAlpha)).toFixed(3));
    updateGlassOrbAttrs(n, cx, cy, r, n.curAlpha, n.curDetail);
    if (n.guardEl) {
      n.guardEl.setAttribute('cx', f(cx)); n.guardEl.setAttribute('cy', f(cy));
      n.guardEl.setAttribute('r', f(r + 5));
      n.guardEl.setAttribute('opacity', (Math.max(0, Math.min(1, n.curAlpha)) * Math.max(0, 1 - n.curDetail) * n.guardBase).toFixed(3));
    }
    const compactOp = Math.max(0, Math.min(1, n.curCompact * n.curAlpha));
    n.compactGroup.setAttribute('opacity', compactOp.toFixed(3));
    n.idEl.setAttribute('x', f(cx)); n.idEl.setAttribute('y', f(cy + n.idOffsetY));
    n.metricEl.setAttribute('x', f(cx)); n.metricEl.setAttribute('y', f(cy + n.metricOffsetY));
    const detailOp = Math.max(0, Math.min(1, n.curDetail));
    n.detailGroup.setAttribute('opacity', detailOp.toFixed(3));
    n.kickerEl.setAttribute('x', f(cx)); n.kickerEl.setAttribute('y', f(cy - 37));
    n.dividerEl.setAttribute('x1', f(cx - 18)); n.dividerEl.setAttribute('x2', f(cx + 18));
    n.dividerEl.setAttribute('y1', f(cy - 27)); n.dividerEl.setAttribute('y2', f(cy - 27));
    n.heroEl.setAttribute('x', f(cx)); n.heroEl.setAttribute('y', f(cy + 4));
    n.subEl.setAttribute('x', f(cx)); n.subEl.setAttribute('y', f(cy + 23));
    n.statusEl?.setAttribute('x', f(cx)); n.statusEl?.setAttribute('y', f(cy + 40));
    const tagOp = Math.max(0, Math.min(1, n.curTag * n.curAlpha));
    n.tagGroup.setAttribute('opacity', tagOp.toFixed(3));
    const outA = eng ? Math.atan2(cy - eng.cy, cx - eng.cx) : -Math.PI / 2;
    const shA = outA + (n.id === '#0' ? 1.12 : 0.68); // outer shoulder, clear of R0 基线 & outer labels
    const tagDist = r + 8;
    const tagCx = cx + Math.cos(shA) * tagDist;
    const tagCy = cy + Math.sin(shA) * tagDist;
    n.tagBg.setAttribute('cx', f(tagCx)); n.tagBg.setAttribute('cy', f(tagCy));
    n.tagTx.setAttribute('x', f(tagCx)); n.tagTx.setAttribute('y', f(tagCy + 3.2));
  }
  function buildBullseyeBreadcrumb(eng) {
    const el = eng.breadcrumb;
    el.textContent = '';
    if (!eng.chain) return;
    const compact = eng.chain.chain.length >= 6;
    const lead = svgEl('tspan', { fill: 'var(--ss-text-muted)' }, el);
    lead.textContent = compact ? '前序链路：' : '前序演进路径：';
    eng.chain.chain.forEach((run, i) => {
      const val = numeric(run) ? (compact ? String(Math.round(run.p0Latency)) : `${Math.round(run.p0Latency)}μs`) : (run.isRunning ? '待采样' : '拦截');
      const label = `${i ? ' → ' : ''}${run.id} ${compact ? val : `(${val})`}`;
      const span = svgEl('tspan', { fill: bullseyeCssColor(run) }, el);
      span.textContent = label;
    });
    if (compact) {
      const unit = svgEl('tspan', { fill: 'var(--ss-text-muted)' }, el);
      unit.textContent = ' μs';
    }
  }
  function bullseyeCssColor(r) {
    return runColor(r);
  }
  function clearBullseyeHoverIfMatch(runId) {
    if (bullseyeEngine && bullseyeEngine.hoveredId === runId) setBullseyeHover(null);
  }
  function setBullseyeHover(runId) {
    const eng = bullseyeEngine;
    if (!eng || state.canvasScheme !== 'bullseye') return;
    const next = runId && eng.nodes[runId] ? runId : null;
    if (eng.hoveredId === next) return;
    eng.hoveredId = next;
    eng.chain = next ? getPredecessorChain(next, state.runs) : null;
    if (next) {
      finishOrbEntries(eng);
      promoteOrbNode(eng.nodesLayer, eng.nodes[next].g);
      const tip = $('demoHoverTip'); if (tip) tip.hidden = true;
      eng.chain.chain.forEach((run, idx) => {
        const node = eng.nodes[run.id];
        if (node) node.tagTx.textContent = String(idx);
      });
      buildBullseyeBreadcrumb(eng);
    } else {
      eng.breadcrumb.textContent = '';
    }
    // Sync wave label highlight (时钟螺旋) & outer sector arc highlight (动态扇区).
    const focusNode = next ? eng.nodes[next] : null;
    const focusColor = focusNode ? bullseyeCssColor(focusNode.run) : null;
    Object.entries(eng.waveLabels || {}).forEach(([wk, el]) => {
      const w = Number(wk), active = focusNode && focusNode.wave === w;
      el.setAttribute('fill', active ? focusColor : (w === 0 ? C.adopted : C.muted));
      el.setAttribute('font-weight', active ? '700' : (w === 0 ? '600' : '400'));
      el.setAttribute('opacity', focusNode ? (active ? '1' : '0.45') : '1');
    });
    Object.entries(eng.sectorArcs || {}).forEach(([key, el]) => {
      const active = focusNode && focusNode.id !== '#0' && focusNode.run.axis === key;
      el.setAttribute('stroke', active ? focusColor : eng.sectorArcRestStroke);
      el.setAttribute('stroke-width', active ? '3.5' : '3');
      el.setAttribute('opacity', focusNode ? (active ? '0.92' : '0.18') : '1');
    });
    const sectorActiveFill = focusNode ? sectorLabelActiveFill(focusNode.run) : null;
    Object.entries(eng.sectorLabels || {}).forEach(([key, el]) => {
      const active = focusNode && focusNode.id !== '#0' && focusNode.run.axis === key;
      if (focusNode) {
        el.setAttribute('fill', active ? sectorActiveFill : 'var(--ss-text-secondary)');
        el.setAttribute('font-weight', active ? '700' : '400');
        el.setAttribute('font-size', active ? '11.5' : '10.5');
        if (active) el.setAttribute('letter-spacing', '0.02em');
        else el.removeAttribute('letter-spacing');
        el.setAttribute('opacity', active ? '1' : '0.25');
        el.classList.toggle('is-sector-active', Boolean(active));
      } else {
        el.setAttribute('fill', 'var(--ss-text-secondary)');
        el.setAttribute('font-weight', '400');
        el.setAttribute('font-size', '10.5');
        el.removeAttribute('letter-spacing');
        el.setAttribute('opacity', '1');
        el.classList.remove('is-sector-active');
      }
    });
    ensureBullseyeLoop();
  }
  function stopBullseyeEngine() {
    if (bullseyeEngine && bullseyeEngine.rafId) cancelAnimationFrame(bullseyeEngine.rafId);
    bullseyeEngine = null;
  }
  function ensureBullseyeLoop() {
    const eng = bullseyeEngine;
    if (!eng) return;
    if (prefersReducedMotion()) { stepBullseyeEngine(performance.now(), true); return; }
    if (!eng.rafId) { eng.lastNow = performance.now(); eng.rafId = requestAnimationFrame(bullseyeTick); }
  }
  function bullseyeTick(now) {
    const eng = bullseyeEngine;
    if (!eng || state.activeView !== 'canvas') { if (eng) eng.rafId = 0; return; }
    eng.rafId = 0;
    const keepRunning = stepBullseyeEngine(now, false);
    if ($('stageAlertStrip') && !$('stageAlertStrip').hidden) positionStageAlertStrip();
    if ($('stageEvidenceCard') && !$('stageEvidenceCard').hidden) positionStageEvidenceCard();
    if (keepRunning && bullseyeEngine === eng) eng.rafId = requestAnimationFrame(bullseyeTick);
  }
  function stepBullseyeEngine(now, snap) {
    const eng = bullseyeEngine;
    if (!eng) return false;
    const dt = snap ? 1 : Math.min(.05, Math.max(.001, (now - (eng.lastNow || now)) / 1000));
    eng.lastNow = now;
    const lerp = (a, b, k) => a + (b - a) * k;
    let active = false;

    // 1. Mode A <-> Mode B polar morph (cx, cy, r only; zero CSS transforms).
    if (eng.morph) {
      const m = eng.morph;
      const raw = snap ? 1 : Math.min(1, (now - m.t0) / m.dur);
      const k = bullseyeEase(raw);
      Object.values(eng.nodes).forEach(n => {
        const p0 = m.prev.positions[n.id] || m.next.positions[n.id], p1 = m.next.positions[n.id];
        n.baseCx = lerp(p0.cx, p1.cx, k); n.baseCy = lerp(p0.cy, p1.cy, k); n.baseR = lerp(p0.r, p1.r, k);
        n.curCx = n.baseCx; n.curCy = n.baseCy; n.curR = n.baseR;
      });
      eng.spiralDecor.setAttribute('opacity', lerp(m.prev.mode === 'spiral' ? 1 : 0, m.next.mode === 'spiral' ? 1 : 0, k).toFixed(3));
      eng.sectorDecor.setAttribute('opacity', lerp(m.prev.mode === 'sectors' ? 1 : 0, m.next.mode === 'sectors' ? 1 : 0, k).toFixed(3));
      if (raw >= 1) eng.morph = null; else active = true;
    }

    // 2. Node choreography: focus expands to ~72px, ancestors stay readable with shoulder step markers, unrelated recede to 5.5px dots.
    const hov = eng.hoveredId, chain = eng.chain;
    const kNode = snap ? 1 : 1 - Math.exp(-dt * 15);
    const kText = snap ? 1 : 1 - Math.exp(-dt * 18);
    Object.values(eng.nodes).forEach(n => {
      if(snap && n.generating)paintGeneratingOrb(eng,n,false);
      if(!snap && !n.entered){
        enterOrb(eng,n,now);
        n.curCompact=n.entryLabel;
        applyBullseyeNodeAttrs(n,eng);
        if(!n.entered)active=true;
        return;
      }
      const isFocus = hov === n.id;
      const onChain = Boolean(chain && chain.ids.has(n.id));
      const targetR = isFocus ? n.hoverR : hov ? (onChain ? n.baseR : 5.5) : n.baseR;
      const targetAlpha = isFocus ? 1 : hov ? (onChain ? 1 : .32) : n.restAlpha;
      const targetCompact = hov ? (isFocus ? 0 : onChain ? 1 : 0) : 1;
      const targetDetail = isFocus ? 1 : 0;
      const targetTag = Boolean(onChain && !isFocus);
      n.curCx = n.baseCx; n.curCy = n.baseCy;
      n.curR = lerp(n.curR, targetR, kNode);
      n.curAlpha = lerp(n.curAlpha, targetAlpha, kNode);
      n.curCompact = lerp(n.curCompact, targetCompact, kText);
      n.curDetail = lerp(n.curDetail, targetDetail, kText);
      n.curTag = lerp(n.curTag, targetTag ? 1 : 0, kText);
      if (Math.abs(n.curR - targetR) < .05) n.curR = targetR; else active = true;
      if (Math.abs(n.curAlpha - targetAlpha) < .005) n.curAlpha = targetAlpha; else active = true;
      if (Math.abs(n.curCompact - targetCompact) < .005) n.curCompact = targetCompact; else active = true;
      if (Math.abs(n.curDetail - targetDetail) < .005) n.curDetail = targetDetail; else active = true;
      if (Math.abs(n.curTag - (targetTag ? 1 : 0)) < .005) n.curTag = targetTag ? 1 : 0; else active = true;
      applyBullseyeNodeAttrs(n, eng);
    });

    // 3. Edges: rest tailored per mode (tapered spiral / quiet cross-sector wisps) -> illuminated 0.92 lineage with arrowheads.
    const kFade = snap ? 1 : 1 - Math.exp(-dt * 15);
    eng.edges.forEach(edge => {
      const a = eng.nodes[edge.from], b = eng.nodes[edge.to];
      const onPath = Boolean(hov && chain && chain.edgeSet.has(edge.from + '>' + edge.to));
      if (a && b) edge.el.setAttribute('d', bullseyeEdgePath(eng, a, b, onPath));
      const targetOp = hov ? (onPath ? .92 : .06) : edge.restOp;
      const targetW = onPath ? 2.2 : edge.restW;
      edge.curOp = !snap && !b.entered ? targetOp*b.entryEdge : lerp(edge.curOp, targetOp, kFade);
      if (Math.abs(edge.curOp - targetOp) < .005) edge.curOp = targetOp; else active = true;
      edge.el.setAttribute('opacity', edge.curOp.toFixed(3));
      edge.el.setAttribute('stroke-width', String(targetW));
      edge.el.setAttribute('stroke-dasharray', onPath ? (edge.isStatusDashed ? '4 5' : 'none') : edge.restDash);
      edge.el.setAttribute('marker-end', onPath ? `url(#bs-arrow-${edge.kind})` : 'none');
    });

    // 3b. Business overlays follow the live polar geometry (including the 420ms morph).
    const radialUnit = (x, y) => {
      const l = Math.hypot(x, y) || 1;
      return { x: x / l, y: y / l };
    };
    eng.rollbackRefs.forEach(ref => {
      const a = eng.nodes[ref.id], b = eng.nodes[ref.to];
      if (a && b) {
        const ctl = bullseyeEdgeMidpoint(eng, a, b);
        const outward = radialUnit(ctl.x - eng.cx, ctl.y - eng.cy);
        const qx = ctl.qx + outward.x * 46, qy = ctl.qy + outward.y * 46;
        const startDir = radialUnit(qx - a.curCx, qy - a.curCy);
        const sx = a.curCx + startDir.x * (a.curR + 4), sy = a.curCy + startDir.y * (a.curR + 4);
        const endDir = radialUnit(b.curCx - qx, b.curCy - qy);
        const ex = b.curCx - endDir.x * (b.curR + 6), ey = b.curCy - endDir.y * (b.curR + 6);
        ref.path.setAttribute('d', `M ${sx.toFixed(2)} ${sy.toFixed(2)} Q ${qx.toFixed(2)} ${qy.toFixed(2)} ${ex.toFixed(2)} ${ey.toFixed(2)}`);
        const mx = (a.curCx + 2 * qx + ex) / 4, my = (a.curCy + 2 * qy + ey) / 4;
        const labelDir = radialUnit(mx - eng.cx, my - eng.cy);
        ref.label.setAttribute('x', (mx + labelDir.x * 15).toFixed(2));
        ref.label.setAttribute('y', (my + labelDir.y * 15).toFixed(2));
      }
      const isHover = hov === ref.id;
      const targetOp = isHover ? .95 : (hov ? .10 : .35);
      ref.curOp = lerp(ref.curOp, targetOp, kFade);
      if (Math.abs(ref.curOp - targetOp) < .005) ref.curOp = targetOp; else active = true;
      ref.g.setAttribute('opacity', ref.curOp.toFixed(3));
      ref.path.setAttribute('stroke-width', isHover ? '2' : '1.2');
      const targetLabel = isHover ? 1 : 0;
      ref.curLabel = lerp(ref.curLabel, targetLabel, kFade);
      if (Math.abs(ref.curLabel - targetLabel) < .005) ref.curLabel = targetLabel; else active = true;
      ref.label.setAttribute('opacity', ref.curLabel.toFixed(3));
    });

    eng.humanRefs.forEach(m => {
      const a = eng.nodes[m.fromId], b = eng.nodes[m.toId];
      if (a && b) {
        const mid = bullseyeEdgeMidpoint(eng, a, b);
        const dir = radialUnit(mid.x-eng.cx,mid.y-eng.cy);
        let mx=mid.x,my=mid.y;
        const size=eng.isSpiral?6:7;
        m.diamond.setAttribute('d', `M ${mx} ${my-size} l ${size} ${size} ${-size} ${size} ${-size} ${-size} Z`);
        m.hit.setAttribute('cx',mx);m.hit.setAttribute('cy',my);
        const lx=eng.isSpiral?mx+dir.x*72:mx,ly=eng.isSpiral?my+dir.y*72:my-19;
        m.tag.place(lx,ly-4);
        if(m.stem)m.stem.setAttribute('d',`M ${mx} ${my} L ${lx} ${ly-4}`);

      }
      const onPredecessorChain = Boolean(chain && chain.ids.has(m.fromId) && chain.ids.has(m.toId));
      let targetOp;
      if (eng.isSpiral) targetOp = !hov || onPredecessorChain ? 1 : .14;
      else {
        const crossTrail = hov === '#10' || hov === '#11';
        targetOp = !hov ? 1 : ((crossTrail || onPredecessorChain) ? 1 : .22);
      }
      m.curOp = lerp(m.curOp, targetOp, kFade);
      if (Math.abs(m.curOp - targetOp) < .005) m.curOp = targetOp; else active = true;
      m.g.setAttribute('opacity', m.curOp.toFixed(3));
    });

    const cr = eng.contractRef;
    if (cr) {
      const ca = Math.cos(cr.angleRad), sa = Math.sin(cr.angleRad), px = -sa, py = ca;
      if (cr.spiral) {
        const r0 = eng.rTarget * 0.72, r1 = eng.R;
        [[cr.l1, -1.5], [cr.l2, 1.5]].forEach(([line, off]) => {
          line.setAttribute('d', `M ${(eng.cx + ca * r0 + px * off).toFixed(2)} ${(eng.cy + sa * r0 + py * off).toFixed(2)} L ${(eng.cx + ca * r1 + px * off).toFixed(2)} ${(eng.cy + sa * r1 + py * off).toFixed(2)}`);
        });
      } else {
        const a=eng.nodes['#10'],b=eng.nodes['#11'];
        const mid=bullseyeEdgeMidpoint(eng,a,b);
        const tangent=radialUnit(b.curCx-a.curCx,b.curCy-a.curCy);
        const nx=-tangent.y,ny=tangent.x;
        cr.markerX=mid.x;cr.markerY=mid.y;
        [[cr.l1,-3],[cr.l2,3]].forEach(([line,off])=>{
          line.setAttribute('d',`M ${mid.x+nx*20+tangent.x*off} ${mid.y+ny*20+tangent.y*off} L ${mid.x-nx*20+tangent.x*off} ${mid.y-ny*20+tangent.y*off}`);
        });
      }
      const badgeAng = cr.badgeAngleRad ?? cr.angleRad;
      const badgeX = Math.max(92,Math.min(eng.viewW-92,cr.spiral?eng.cx+Math.cos(badgeAng)*cr.badgeR:eng.cx-eng.R*.55));
      const badgeY = cr.spiral?eng.cy+Math.sin(badgeAng)*cr.badgeR:eng.cy-eng.R-22;
      cr.tag.place(badgeX,badgeY);
      if(cr.leader)cr.leader.setAttribute('d',`M ${badgeX} ${badgeY+13} H ${eng.cx-160} V ${eng.cy+55} L ${cr.markerX} ${cr.markerY}`);
    }

    // 4. Radial axis projection (时钟螺旋 hover -> outer bezel drop-line + 3px colored bezel arc).
    if (eng.radialDropLine && eng.bezelArcHighlight) {
      const showDrop = Boolean(hov && eng.isSpiral && eng.nodes[hov]);
      const dropTarget = showDrop ? 1 : 0;
      eng.dropOpacity = lerp(eng.dropOpacity, dropTarget, kFade);
      if (Math.abs(eng.dropOpacity - dropTarget) < .005) eng.dropOpacity = dropTarget; else active = true;
      if (showDrop) {
        const hn = eng.nodes[hov];
        const aRad = Math.atan2(hn.curCy - eng.cy, hn.curCx - eng.cx);
        const dist = Math.hypot(hn.curCx - eng.cx, hn.curCy - eng.cy);
        const col = bullseyeCssColor(hn.run);
        const startDist = dist < eng.R ? dist + hn.curR : dist - hn.curR;
        const x1 = eng.cx + Math.cos(aRad) * startDist, y1 = eng.cy + Math.sin(aRad) * startDist;
        const x2 = eng.cx + Math.cos(aRad) * eng.R, y2 = eng.cy + Math.sin(aRad) * eng.R;
        eng.radialDropLine.setAttribute('x1', x1.toFixed(2));
        eng.radialDropLine.setAttribute('y1', y1.toFixed(2));
        eng.radialDropLine.setAttribute('x2', x2.toFixed(2));
        eng.radialDropLine.setAttribute('y2', y2.toFixed(2));
        eng.radialDropLine.setAttribute('stroke', col);
        const aDeg = aRad * 180 / Math.PI;
        const b0 = (aDeg - 12) * Math.PI / 180, b1 = (aDeg + 12) * Math.PI / 180;
        const bx0 = eng.cx + Math.cos(b0) * eng.R, by0 = eng.cy + Math.sin(b0) * eng.R;
        const bx1 = eng.cx + Math.cos(b1) * eng.R, by1 = eng.cy + Math.sin(b1) * eng.R;
        eng.bezelArcHighlight.setAttribute('d', `M ${bx0.toFixed(2)} ${by0.toFixed(2)} A ${eng.R.toFixed(2)} ${eng.R.toFixed(2)} 0 0 1 ${bx1.toFixed(2)} ${by1.toFixed(2)}`);
        eng.bezelArcHighlight.setAttribute('stroke', col);
      }
      eng.radialDropLine.setAttribute('opacity', (eng.dropOpacity * 0.85).toFixed(3));
      eng.bezelArcHighlight.setAttribute('opacity', (eng.dropOpacity * 0.92).toFixed(3));
    }

    // 5. Stagnation underlay + breadcrumb fade.
    const stallTarget = !hov ? 1 : .12;
    eng.stallOpacity = lerp(eng.stallOpacity, stallTarget, kFade);
    if (Math.abs(eng.stallOpacity - stallTarget) < .005) eng.stallOpacity = stallTarget; else active = true;
    if (eng.stallGroup) eng.stallGroup.setAttribute('opacity', eng.stallOpacity.toFixed(3));
    const crumbTarget = hov ? 1 : 0;
    eng.crumbOpacity = lerp(eng.crumbOpacity, crumbTarget, kFade);
    if (Math.abs(eng.crumbOpacity - crumbTarget) < .005) eng.crumbOpacity = crumbTarget; else active = true;
    eng.breadcrumb.setAttribute('opacity', eng.crumbOpacity.toFixed(3));

    return active && !snap;
  }
  function drawBullseye(root,w,h) {
    ensureBullseyeDefs();
    const spiral = state.bullseyeLayout !== 'sectors';
    const light = state.theme === 'light';
    // Polar layout lives in the top-left primary switcher; this contextual bar is strictly the six-gate violation filter.
    $('bullseyeGateBar').innerHTML =
      D.GATE_LABELS.map((label, i) => `<button class="cap-tab ${state.bullseyeGateFilter === i ? 'is-active' : ''}" data-filter-gate="${i}" aria-pressed="${state.bullseyeGateFilter === i}" data-tip="只看在第 ${i + 1} 项门禁 ${label} 上通过的实验">${label}</button>`).join('') +
      `<button class="cap-tab ${state.bullseyeGateFilter === null ? 'is-active' : ''}" data-filter-gate="all" aria-pressed="${state.bullseyeGateFilter === null}">全部</button>`;

    const frame = bullseyeSafeFrame(w, h), cx = frame.cx, cy = frame.cy, R = frame.R;
    const radiusOf = us => R * us / 482, rTarget = radiusOf(activeTargetUs());
    const runs = state.runs, positions = {}, spokes = [], wedges = [];
    // Axis spans only the rounds that are actually visible; a lone R0 baseline yields
    // maxWave===0, so every angle/edge divisor is normalised by at least 1.
    const maxWave = Math.max(0, ...runs.map(r => r.round ?? 0));
    const waveSpan = Math.max(1, maxWave);

    if (spiral) {
      const byWave = {};
      runs.forEach(r => (byWave[r.round ?? 0] ||= []).push(r));
      Object.entries(byWave).forEach(([wk, list]) => {
        const wave = Number(wk), base = -90 + (wave / waveSpan) * 312;
        const sorted = list.slice().sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
        sorted.forEach((r, i) => {
          let offset = 0;
          if (sorted.length === 2) offset = i === 0 ? -11 : 11;
          else if (sorted.length === 3) offset = i === 0 ? -14 : i === 1 ? -1 : 14;
          else if (sorted.length > 3) offset = (i - (sorted.length - 1) / 2) * (28 / (sorted.length - 1));
          const angle = base + offset;
          const rr = numeric(r) ? radiusOf(r.p0Latency) : R + 22;
          positions[r.id] = {
            cx: cx + Math.cos(angle * Math.PI / 180) * rr,
            cy: cy + Math.sin(angle * Math.PI / 180) * rr,
            r: bullseyeNodeRadius(r, R), angle, rr, wave
          };
        });
        spokes.push({ wave, angle: base });
      });
    } else {
      const groups = new Map();
      runs.forEach(r => {
        if (r.id === '#0') return;
        const key = r.axis || 'other';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(r);
      });
      const keys = [...BULLSEYE_SECTOR_ORDER.filter(k => groups.has(k)), ...[...groups.keys()].filter(k => !BULLSEYE_SECTOR_ORDER.includes(k))];
      const total = keys.reduce((s, k) => s + groups.get(k).length, 0);
      const gapDeg = 8, sweepTotal = Math.max(60, 360 - keys.length * gapDeg);
      let cursor = -90 + gapDeg / 2;
      const baseline = runs.find(r => r.id === '#0');
      if (baseline) positions['#0'] = { cx, cy: cy - R, r: bullseyeNodeRadius(baseline, R), angle: -90, rr: R, wave: 0 };
      keys.forEach((key, ki) => {
        const list = groups.get(key).slice().sort((a, b) => (a.round ?? 0) - (b.round ?? 0) || (a.seq ?? 0) - (b.seq ?? 0));
        const sweep = list.length / total * sweepTotal, start = cursor, end = cursor + sweep;
        const pad = Math.min(11, sweep * .16);
        list.forEach((r, i) => {
          const angle = list.length === 1 ? (start + end) / 2 : start + pad + (i + .5) * (sweep - 2 * pad) / list.length;
          const rr = numeric(r) ? radiusOf(r.p0Latency) : R + 22;
          positions[r.id] = {
            cx: cx + Math.cos(angle * Math.PI / 180) * rr,
            cy: cy + Math.sin(angle * Math.PI / 180) * rr,
            r: bullseyeNodeRadius(r, R), angle, rr, wave: r.round ?? 0
          };
        });
        const prunedRuns = list.filter(isPrunedRun);
        wedges.push({
          key, name: D.AXIS_META[key]?.name || (key === 'other' ? '其他方向' : key),
          start, end, count: list.length, pct: total ? list.length / total * 100 : 0, alt: ki % 2 === 0,
          pruned: prunedRuns.length > 0,
          laneId: prunedRuns[0]?.laneId || AXIS_LANE_IDS[key] || null
        });
        cursor = end + gapDeg;
      });
    }

    // Explicit Z-order: 3-layer astronomical dial -> mode decor -> edges -> business overlays -> nodes -> breadcrumb.
    const ringsLayer = svgEl('g', { class: 'bs-rings-layer' }, root);
    const spiralDecor = svgEl('g', { class: 'bs-decor-layer bs-spiral-decor', opacity: spiral ? 1 : 0 }, root);
    const sectorDecor = svgEl('g', { class: 'bs-decor-layer bs-sector-decor', opacity: spiral ? 0 : 1 }, root);
    if (!spiral) stageText(sectorDecor,w-40,154,Array.from({length:maxWave+1},(_,i)=>i===0?'R0 基线':`Round ${i}`).join(' · '),{'text-anchor':'end','font-size':10,fill:C.muted,class:'bs-round-axis'});
    const edgesLayer = svgEl('g', { class: 'bs-edges-layer' }, root);
    const rollbackLayer = svgEl('g', { class: 'bs-rollback-layer' }, root);
    const nodesLayer = svgEl('g', { class: 'bs-nodes-layer' }, root);
    const humanLayer = svgEl('g', { class: 'bs-human-layer bs-interventions-top' }, root);

    const contractLayer = svgEl('g', { class: 'bs-contract-layer' }, root);
    const breadcrumbLayer = svgEl('g', { class: 'bs-breadcrumb-layer' }, root);

    // Layer 3 (deepest): Dense green diagonal hatch inside 220 μs target ring -> soft feathered emerald core -> understated center dot & micro-label.
    svgEl('circle', { cx, cy, r: rTarget, fill: 'url(#targetZoneHatch)', stroke: 'none', class: 'bs-target-zone-hatch' }, ringsLayer);
    svgEl('circle', { cx, cy, r: rTarget, fill: 'url(#bs-core-glow)', stroke: 'none' }, ringsLayer);
    svgEl('circle', { cx, cy, r: 3, fill: C.adopted, opacity: .65 }, ringsLayer);
    stageText(ringsLayer, cx, cy + 18, '6/6 采纳核', { 'text-anchor': 'middle', 'font-size': 9.5, fill: C.adopted, opacity: .68 });

    // Layer 2: Single 220 μs target threshold ring (delicate dashed emerald).
    svgEl('circle', { cx, cy, r: rTarget, fill: 'none', stroke: C.adopted, 'stroke-width': 1, 'stroke-dasharray': '4 5', opacity: .55 }, ringsLayer);

    // Layer 1: Outer precision dial bezel + 5° mechanical-watch minor ticks.
    const bezelStroke = light ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.08)';
    const minorTickStroke = light ? 'rgba(0,0,0,0.20)' : 'rgba(255,255,255,0.18)';
    const majorTickStroke = light ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.34)';
    svgEl('circle', { cx, cy, r: R, fill: 'none', stroke: bezelStroke, 'stroke-width': 1 }, ringsLayer);
    for (let deg = 0; deg < 360; deg += 5) {
      const a = (deg - 90) * Math.PI / 180;
      stageLine(ringsLayer, cx + Math.cos(a) * R, cy + Math.sin(a) * R, cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4), {
        stroke: minorTickStroke, 'stroke-width': 1, opacity: .55
      });
    }

    // Mode A (时钟螺旋): major bezel ticks at wave anchors, quiet perimeter labels, 220 μs gap readout, stall label, hover radial drop-line & bezel highlight.
    const waveLabels = {};
    spokes.forEach(s => {
      const a = s.angle * Math.PI / 180;
      stageLine(spiralDecor, cx + Math.cos(a) * (R - 1), cy + Math.sin(a) * (R - 1), cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8), {
        stroke: s.wave === 0 ? C.adopted : majorTickStroke, 'stroke-width': 1.25, opacity: s.wave === 0 ? .85 : .75
      });
      const labelOffset = s.wave === 0 ? 30 : 20;
      const lx = cx + Math.cos(a) * (R + labelOffset), ly = cy + Math.sin(a) * (R + labelOffset);
      const anchor = Math.cos(a) > .25 ? 'start' : Math.cos(a) < -.25 ? 'end' : 'middle';
      const dy = Math.sin(a) > .4 ? 10 : Math.sin(a) < -.4 ? -3 : 4;
      waveLabels[s.wave] = stageText(spiralDecor, lx, ly + dy, s.wave === 0 ? 'R0 基线' : `Round ${s.wave}`, {
        'text-anchor': anchor, 'font-size': s.wave === 0 ? 11 : 10, fill: s.wave === 0 ? C.adopted : C.muted,
        'font-weight': s.wave === 0 ? 600 : 400, class: 'bs-wave-label'
      });
    });
    // Single quiet 220 μs target readout inside the 48° top-left editorial gap (guaranteed node-free).
    const spTargetA = 256 * Math.PI / 180;
    stageText(spiralDecor, cx + Math.cos(spTargetA) * (rTarget + 14), cy + Math.sin(spTargetA) * (rTarget + 14), `${activeTargetUs()} μs 目标`, {
      'text-anchor': 'middle', 'font-size': 9.5, fill: C.adopted, opacity: .82
    });
    let stallGroup = null;
    const stallPts = ['#6', '#8', '#9'].map(id => positions[id]).filter(Boolean);
    if (evolutionSettled() && stallPts.length === 3) {
      const anchor = buildBullseyeStallPillow(cx, cy, stallPts, R);
      stallGroup = svgEl('g', { class: 'bs-stall-layer' }, spiralDecor);
      svgEl('path',{d:anchor.d,fill:'url(#ls-stall)',stroke:'none','pointer-events':'none'},stallGroup);
      stageText(stallGroup, anchor.labelX, anchor.labelY, '停滞 · 同半径原地绕圈', { class: 'stage-stall-label', 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--ss-warning)', opacity: .9 });
    }
    const radialDropLine = svgEl('line', { class: 'bs-radial-drop', 'stroke-dasharray': '3 3', 'stroke-width': 1.4, opacity: 0 }, spiralDecor);
    const bezelArcHighlight = svgEl('path', { class: 'bs-bezel-highlight', fill: 'none', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0 }, spiralDecor);

    // Mode B (动态扇区): negative-space donut wedges (inner gap -> R), 3px rounded-cap outer proportional arcs, curved editorial titles, single gap-placed 220 μs readout.
    const sectorArcs = {};
    const sectorLabels = {};
    const sectorArcRestStroke = light ? 'rgba(24,24,24,0.22)' : 'rgba(255,255,255,0.22)';
    const rInner = rTarget * 0.52;
    wedges.forEach(s => {
      const rad = d => d * Math.PI / 180;
      const large = s.end - s.start > 180 ? 1 : 0;
      const i0 = [cx + Math.cos(rad(s.start)) * rInner, cy + Math.sin(rad(s.start)) * rInner];
      const o0 = [cx + Math.cos(rad(s.start)) * R, cy + Math.sin(rad(s.start)) * R];
      const o1 = [cx + Math.cos(rad(s.end)) * R, cy + Math.sin(rad(s.end)) * R];
      const i1 = [cx + Math.cos(rad(s.end)) * rInner, cy + Math.sin(rad(s.end)) * rInner];
      svgEl('path', {
        d: `M ${i0[0].toFixed(2)} ${i0[1].toFixed(2)} L ${o0[0].toFixed(2)} ${o0[1].toFixed(2)} A ${R.toFixed(2)} ${R.toFixed(2)} 0 ${large} 1 ${o1[0].toFixed(2)} ${o1[1].toFixed(2)} L ${i1[0].toFixed(2)} ${i1[1].toFixed(2)} A ${rInner.toFixed(2)} ${rInner.toFixed(2)} 0 ${large} 0 ${i0[0].toFixed(2)} ${i0[1].toFixed(2)} Z`,
        fill: light ? (s.alt ? 'rgba(24,24,24,0.048)' : 'rgba(24,24,24,0.024)') : (s.alt ? 'rgba(255,255,255,0.048)' : 'rgba(255,255,255,0.025)'),
        stroke: 'none', opacity: s.pruned ? 0.34 : 1
      }, sectorDecor);
      // Major bezel ticks at sector anchors
      [s.start, s.end].forEach(deg => {
        const a = rad(deg);
        stageLine(sectorDecor, cx + Math.cos(a) * (R - 1), cy + Math.sin(a) * (R - 1), cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8), {
          stroke: majorTickStroke, 'stroke-width': 1.25, opacity: .6
        });
      });
      // 3px rounded-cap proportional outer arc at R + 8px
      const barR = R + 8;
      const b0 = [cx + Math.cos(rad(s.start + 0.8)) * barR, cy + Math.sin(rad(s.start + 0.8)) * barR];
      const b1 = [cx + Math.cos(rad(s.end - 0.8)) * barR, cy + Math.sin(rad(s.end - 0.8)) * barR];
      sectorArcs[s.key] = svgEl('path', {
        d: `M ${b0[0].toFixed(2)} ${b0[1].toFixed(2)} A ${barR.toFixed(2)} ${barR.toFixed(2)} 0 ${large} 1 ${b1[0].toFixed(2)} ${b1[1].toFixed(2)}`,
        fill: 'none', stroke: sectorArcRestStroke, 'stroke-width': 3, 'stroke-linecap': 'round',
        'stroke-dasharray': s.pruned ? '5 4' : 'none', class: 'bs-sector-arc'
      }, sectorDecor);
      // Curved Editorial typography at R + 24px (with gentle span guard for narrow sectors while avoiding #0 at 270°)
      const textR = R + 24, mid = (s.start + s.end) / 2, rev = Math.sin(rad(mid)) > 0;
      const sweep = s.end - s.start;
      let tStart = s.start, tEnd = s.end;
      if (sweep < 56) {
        const extra = (56 - sweep) / 2;
        tStart = s.start - extra;
        tEnd = Math.min(263.5, s.end + extra);
        if (tEnd < s.end + extra) tStart -= (s.end + extra - tEnd);
      }
      const q0a = rev ? tEnd : tStart, q1a = rev ? tStart : tEnd;
      const q0 = [cx + Math.cos(rad(q0a)) * textR, cy + Math.sin(rad(q0a)) * textR];
      const q1 = [cx + Math.cos(rad(q1a)) * textR, cy + Math.sin(rad(q1a)) * textR];
      const tLarge = Math.abs(tEnd - tStart) > 180 ? 1 : 0;
      const arcId = `bs-sector-arc-${s.key}`;
      svgEl('path', {
        id: arcId,
        d: `M ${q0[0].toFixed(2)} ${q0[1].toFixed(2)} A ${textR.toFixed(2)} ${textR.toFixed(2)} 0 ${tLarge} ${rev ? 0 : 1} ${q1[0].toFixed(2)} ${q1[1].toFixed(2)}`
      }, $('stageDefs'));
      const label = stageText(sectorDecor, 0, 0, '', { 'font-size': 10.5, fill: 'var(--ss-text-secondary)', class: 'bs-sector-label' });
      const tp = svgEl('textPath', { href: '#' + arcId, startOffset: '50%', 'text-anchor': 'middle' }, label);
      tp.textContent = `${s.name} · ${s.count} 轮 / ${s.pct.toFixed(1)}%${s.pruned ? ' · 已剪枝' : ''}`;
      sectorLabels[s.key] = label;
      if (s.laneId) {
        const lane = state.lanes.find(l => l.id === s.laneId);
        label.setAttribute('role', 'button');
        label.setAttribute('tabindex', '0');
        label.setAttribute('data-tip', `打开「${lane?.name || s.name}」路径控制 · 剪枝止损 / 恢复分支`);
        const openLane = () => { const l = state.lanes.find(x => x.id === s.laneId); if (l) openLaneControls(l); };
        label.addEventListener('click', openLane);
        label.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLane(); } });
      }
    });
    // Single quiet 220 μs target readout in the open upper-right channel of 动态扇区 (guaranteed node-free).
    const secTargetA = -48 * Math.PI / 180;
    stageText(sectorDecor, cx + Math.cos(secTargetA) * (rTarget + 13), cy + Math.sin(secTargetA) * (rTarget + 13), `${activeTargetUs()} μs 目标`, {
      'text-anchor': 'start', 'font-size': 9.5, fill: C.adopted, opacity: .82
    });

    // Identify primary evolution spine (predecessor chain of adopted champion #11 or latest numeric run) for tapered spiral weight.
    const spineTarget = runs.find(r => r.id === '#11') || runs[runs.length - 1];
    const primaryEdgeSet = spineTarget ? getPredecessorChain(spineTarget.id, runs).edgeSet : new Set();
    const runById = new Map(runs.map(r => [r.id, r]));

    // Parent -> child edges: tapered centripetal spiral in Mode A; quiet dashed cross-sector wisps in Mode B.
    const edges = [];
    runs.forEach(r => {
      if (!r.parentId || !positions[r.parentId] || !positions[r.id]) return;
      const parentRun = runById.get(r.parentId);
      const isStatusDashed = r.isRunning || !numeric(r);
      const isPrimary = primaryEdgeSet.has(r.parentId + '>' + r.id);
      const isCrossSector = parentRun && (parentRun.id === '#0' || parentRun.axis !== r.axis);
      const waveFrac = Math.min(1, Math.max(0, (r.round ?? 0) / waveSpan));
      let restW, restOp, restDash;
      if (spiral) {
        restW = isPrimary ? Math.round((1.4 + waveFrac * 1.0) * 10) / 10 : 1.1;
        restOp = isPrimary ? Math.round((0.46 + waveFrac * 0.28) * 100) / 100 : 0.42;
        restDash = isStatusDashed ? '4 5' : 'none';
      } else {
        restW = isCrossSector ? 1.1 : 1.5;
        restOp = isCrossSector ? 0.14 : 0.48;
        restDash = (isCrossSector || isStatusDashed) ? '3 5' : 'none';
      }
      if (isPrunedRun(r)) { restOp = Math.min(restOp, 0.22); restDash = '4 5'; }
      const el = svgEl('path', {
        d: '', fill: 'none', stroke: runColor(r), 'stroke-width': restW,
        'stroke-dasharray': restDash, opacity: restOp, class: 'bs-edge',
        'data-from': r.parentId, 'data-to': r.id
      }, edgesLayer);
      edges.push({ el, from: r.parentId, to: r.id, kind: bullseyeArrowKind(r), curOp: restOp, restOp, restW, restDash, isStatusDashed, isPruned: isPrunedRun(r) });
    });

    // Business overlays native to the astronomical dial: rollback arcs -> expert diamonds -> contract epoch divider.
    const rollbackRefs = [];
    runs.forEach(r => {
      if (!r.rollbackTo || !positions[r.id] || !positions[r.rollbackTo]) return;
      const g = svgEl('g', { class: 'bs-rollback' }, rollbackLayer);
      const path = svgEl('path', { d: '', fill: 'none', stroke: C.regress, 'stroke-width': 1.2, 'stroke-dasharray': '4 3', opacity: .35, 'marker-end': 'url(#bs-rollback-arrow)' }, g);
      const label = stageText(g, 0, 0, `回退 → ${r.rollbackTo}`, { 'text-anchor': 'middle', fill: C.regress, 'font-size': 9.5, opacity: 0, 'font-family': 'inherit' });
      rollbackRefs.push({ id: r.id, to: r.rollbackTo, g, path, label, curOp: .35, curLabel: 0 });
    });

    const humanRefs = [];
    state.humanAnchors.forEach(a => {
      const target = runs.find(r => r.id === a.nearRunId);
      if (!target || !target.parentId || !positions[target.id] || !positions[target.parentId]) return;
      const g = svgEl('g', { class: 'bs-human-mark', 'data-intervention-id': a.id, role: 'button', tabindex: 0, 'data-tip': '点击查看专家介入决策', 'aria-label': `专家介入 ${a.shortLabel}` }, humanLayer);
      const hit = svgEl('circle', { cx: 0, cy: 0, r: 12, fill: 'transparent', 'pointer-events': 'all' }, g);
      const stem=svgEl('path',{fill:'none',stroke:'var(--intervention-ink)','stroke-width':.8,'stroke-dasharray':'2 3',opacity:.6,'pointer-events':'none'},g);
      const diamond = svgEl('path', { d: '', fill: spiral?INTERVENTION_INK:'var(--intervention-ink)', stroke:spiral?'none':'var(--ss-bg)', 'stroke-width':1.8 }, g);
      const tag=interventionTag(g,a.id,a.shortLabel);
      humanRefs.push({ a, fromId: target.parentId, toId: target.id, g, hit, diamond, tag, stem, curOp: 1 });
    });

    let contractRef = null;
    if (state.contractEpochX != null && positions['#10'] && positions['#11']) {
      const g = svgEl('g', { class: 'bs-contract'+(spiral?'':' bs-contract-sectors') }, contractLayer);
      if (spiral) {
        const midDeg = (positions['#10'].angle + positions['#11'].angle) / 2;
        contractRef = { spiral: true, angleRad: midDeg * Math.PI / 180, badgeR: R + 14, l1: null, l2: null };
      } else {
        const pa = positions['#10'], pb = positions['#11'];
        const mx = (pa.cx + pb.cx) / 2, my = (pa.cy + pb.cy) / 2;
        contractRef = {
          spiral: false,
          angleRad: Math.atan2(my - cy, mx - cx),
          // 徽标移到左上留白，避开「内存与 Ring」「编排与派发」弧文；tick 仍落在 #10→#11 跳变边上。
          badgeAngleRad: -140 * Math.PI / 180,
          tickR: Math.max(28, Math.hypot(mx - cx, my - cy)),
          badgeR: R + 36,
          l1: null, l2: null
        };
      }
      const l1 = svgEl('path', { d: '', fill: 'none', stroke: C.accent, 'stroke-width': 1, 'stroke-dasharray': '6 5', opacity: .55 }, g);
      const l2 = svgEl('path', { d: '', fill: 'none', stroke: C.accent, 'stroke-width': 1, 'stroke-dasharray': '6 5', opacity: .55 }, g);
      const leader=spiral?null:svgEl('path',{fill:'none',stroke:'#60A5FA','stroke-width':1,'stroke-dasharray':'2 4',opacity:.65,'pointer-events':'none'},g);
      if(!spiral)[l1,l2].forEach(l=>{l.setAttribute('stroke','#60A5FA');l.setAttribute('stroke-width','1.4');l.setAttribute('stroke-dasharray','4 3');l.setAttribute('opacity','1');});
      const pill = svgEl('g', { class: 'bs-contract-badge', role: 'button', tabindex: 0, 'data-tip': '查看 v1→v3 约束变更详情' }, g);
      const tag=interventionTag(pill,'ha-gate','收紧门禁 v1→'+state.contract.version);
      Object.assign(contractRef, { l1, l2, tag, leader });
    }

    const nodes = {};
    runs.forEach(r => {
      const p = positions[r.id];
      if (!p) return;
      const dim = state.bullseyeGateFilter !== null && D.evaluateRun(r, state.contract).dims[D.GATE_KEYS[state.bullseyeGateFilter]] === 'pass';
      nodes[r.id] = createBullseyeNodeState(nodesLayer, r, p, { dim, selected: isRunSelected(r) });
    });

    const crumbY = Math.max(112, cy - R - 46);
    const breadcrumb = stageText(breadcrumbLayer, cx, crumbY, '', { 'text-anchor': 'middle', 'font-size': w < 900 ? 9 : 10, fill: 'var(--ss-text-secondary)', class: 'bs-breadcrumb-text' });

    const nextSnapshot = {
      positions: Object.fromEntries(Object.entries(positions).map(([id, p]) => [id, { cx: p.cx, cy: p.cy, r: p.r }])),
      mode: state.bullseyeLayout,
      runKey: runs.map(r => r.id).join(','),
      sizeKey: `${Math.round(w)}x${Math.round(h)}`
    };
    const prev = lastBullseyeSnapshot;
    const shouldMorph = Boolean(prev && prev.sizeKey === nextSnapshot.sizeKey && (prev.mode !== nextSnapshot.mode || prev.runKey !== nextSnapshot.runKey) && !prefersReducedMotion());
    if (shouldMorph) {
      Object.entries(nodes).forEach(([id, n]) => {
        const p0 = prev.positions[id];
        if (p0) { n.baseCx = p0.cx; n.baseCy = p0.cy; n.baseR = p0.r; n.curCx = p0.cx; n.curCy = p0.cy; n.curR = p0.r; }
      });
      spiralDecor.setAttribute('opacity', prev.mode === 'spiral' ? 1 : 0);
      sectorDecor.setAttribute('opacity', prev.mode === 'sectors' ? 1 : 0);
    }

    bullseyeEngine = {
      rafId: 0, lastNow: performance.now(), cx, cy, R, rTarget, isSpiral: spiral, viewW: w,
      spiralDecor, sectorDecor, stallGroup, stallOpacity: 1,
      radialDropLine, bezelArcHighlight, dropOpacity: 0,
      waveLabels, sectorArcs, sectorLabels, sectorArcRestStroke,
      breadcrumb, crumbOpacity: 0, nodesLayer,
      nodes, edges, chain: null, hoveredId: null,
      rollbackRefs, humanRefs, contractRef,
      morph: shouldMorph ? { prev, next: nextSnapshot, t0: performance.now(), dur: 420 } : null
    };
    Object.values(nodes).forEach(n => {
      n.entered=bullseyeEngine.lastNow-orbStarts.get(n.id)>=ORB_ENTER_MS;
      if(!n.entered){
        enterOrb(bullseyeEngine,n,bullseyeEngine.lastNow);
        n.curCompact=n.entryLabel;
      }
      applyBullseyeNodeAttrs(n, bullseyeEngine);
    });
    edges.forEach(edge => edge.el.setAttribute('d', bullseyeEdgePath(bullseyeEngine, nodes[edge.from], nodes[edge.to], false)));
    runs.forEach(r => { const p = positions[r.id]; if (p) stagePositions[r.id] = { x: p.cx, y: p.cy, bubbleX: p.cx, bubbleY: p.cy }; });
    lastBullseyeSnapshot = nextSnapshot;
    ensureBullseyeLoop();

  }
  function drawSwimlane(root,w,h) {
    const { left,right,top,laneIds,rowH,lastY,trackTop,zero,maxRound,x,y,bandW } = computeSwimlane({w,h,lanes:state.lanes,runs:state.runs});
    const defs=svgEl('defs',{},root);
    ['promotion','rollback'].forEach((key,i)=>{const m=svgEl('marker',{id:'sw-'+key,viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:6,markerHeight:6,orient:'auto'},defs);svgEl('path',{d:'M 0 0 L 8 4 L 0 8 Z',fill:i?C.regress:C.adopted},m);});
    for(let round=0;round<=maxRound;round++) {
      if(round%2)svgEl('rect',{x:x(round)-bandW/2,y:top-32,width:bandW,height:zero-top+64,fill:C.text,opacity:.026},root);
      stageText(root,x(round),top-40,round===0?'R0 基线':`Round ${round}`,{'text-anchor':'middle','font-size':10});
    }
    laneIds.forEach(id=>{
      const lane=state.lanes.find(l=>l.id===id),yy=y(id);
      stageLine(root,left,yy,right,yy,{opacity:.4});
      const g=svgEl('g',lane?{role:'button',tabindex:0,class:'sw-lane-header','data-lane-id':id}:{},root);
      if(lane)svgEl('rect',{x:14,y:yy-21,width:left-25,height:43,fill:'transparent','pointer-events':'all'},g);
      const color=id==='lane-incore'?'var(--ss-warning)':id==='lane-fork'?C.adopted:id==='lane-memory'?'var(--ss-text-secondary)':C.accent;
      svgEl('circle',{cx:23,cy:yy-5,r:3,fill:color},g);
      stageText(g,34,yy-2,lane?.name||'主干最优轨',{fill:C.text,'font-size':id==='lane-fork'?11:12,'font-weight':550,'font-family':'inherit'});
      const status=lane?({pruned:'已剪枝',plateau:'停滞',archived:'已归档',converged:'已收敛 ★',running:'待验证',active:'可继续',idle:'未开始',paused:'已暂停'}[lane.status]||lane.status):'当前合规最佳';
      stageText(g,34,yy+16,status+(lane?.budgetMode==='boost'?' · 2×':''),{'font-size':10,fill:lane?.status==='pruned'?C.muted:color,'font-family':'inherit'});
      if(lane){
        stageText(g,left-18,yy+16,lane.status==='pruned'?'恢复 ↗':'剪枝 ↗',{'font-size':10,'text-anchor':'end',fill:C.muted,'font-family':'inherit'});
        g.onclick=()=>openLaneControls(lane);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openLaneControls(lane);}};
      }
    });
    state.runs.forEach(r=>{stagePositions[r.id]={x:x(r.round??0),y:y(laneIds.includes(r.laneId)?r.laneId:'SPINE')};});
    // Keep any user-created same-round, same-lane capsules distinct without shifting round x.
    const collisionCounts={};
    state.runs.forEach(r=>{const key=r.laneId+':'+r.round;(collisionCounts[key]??=[]).push(r);});
    Object.values(collisionCounts).forEach(rs=>{if(rs.length>1)rs.forEach((r,i)=>stagePositions[r.id].y+=(i-(rs.length-1)/2)*46);});
    const stall=state.runs.filter(r=>['#6','#8','#9'].includes(r.id)).map(r=>stagePositions[r.id]);
    if(evolutionSettled() && stall.length===3){
      const a=stall[0].x-49,b=stall[2].x+51,cy=y('lane-incore'),mid=(a+b)/2;
      svgEl('path',{d:`M ${a} ${cy} C ${a} ${cy-35},${mid-60} ${cy-24},${mid} ${cy-24} C ${mid+60} ${cy-24},${b} ${cy-38},${b} ${cy} C ${b} ${cy+38},${mid+50} ${cy+30},${mid} ${cy+30} C ${mid-50} ${cy+30},${a} ${cy+35},${a} ${cy} Z`,fill:'var(--ss-stall-fill)',stroke:'none'},root);
      stageText(root,(a+b)/2,cy-38,'停滞 · 3 轮 <1%',{class:'stage-stall-label','text-anchor':'middle',fill:'var(--ss-warning)','font-size':10});
    }
    state.runs.forEach(r=>{
      const p=stagePositions[r.id],a=stagePositions[r.parentId];if(!a)return;
      const mid=(a.x+p.x)/2;
      svgEl('path',{d:`M ${a.x} ${a.y} C ${mid} ${a.y},${mid} ${p.y},${p.x} ${p.y}`,fill:'none',stroke:runColor(r),'stroke-width':1.4,opacity:.65,'stroke-dasharray':r.isRunning?'4 5':'none',class:'sw-edge','data-from':r.parentId,'data-to':r.id},root);
    });
    const promoted=state.runs.filter(r=>r.promotedSpine&&!r.isRunning);
    stageLine(root,left,top,right,top,{stroke:C.text,'stroke-width':2,opacity:.8});
    promoted.forEach(r=>{
      const p=stagePositions[r.id];
      if(p.y!==top)stageLine(root,p.x,p.y-15,p.x,top+12,{stroke:C.adopted,'stroke-width':1.8,'marker-end':'url(#sw-promotion)',class:'sw-promotion','data-to':r.id});
      const text=r.id==='#0'?'#0 基线 · 482μs':r.id==='#11'?'#11 · 214μs (2.25×)':'★ #3 · 398μs';
      svgEl('circle',{cx:p.x,cy:top,r:4,fill:r.id==='#0'?C.text:C.adopted},root);
      stageText(root,p.x,top-14,text,{'text-anchor':r.id==='#0'?'start':r.id==='#11'?'end':'middle',fill:r.id==='#0'?C.text:C.adopted,'font-size':11});
    });
    state.humanAnchors.forEach(a=>{
      const near=state.runs.find(r=>r.id===a.nearRunId);if(!near)return;
      const isFork=a.nearRunId==='#11';
      const from=stagePositions[near.parentId],to=stagePositions[near.id];
      if(!from||!to)return;
      const t=isFork?.68:.52,u=1-t,mid=(from.x+to.x)/2;
      const xx=u*u*u*from.x+3*u*u*t*mid+3*u*t*t*mid+t*t*t*to.x;
      const yy=u*u*u*from.y+3*u*u*t*from.y+3*u*t*t*to.y+t*t*t*to.y;
      const g=svgEl('g',{class:'sw-human-mark','data-intervention-id':a.id,role:'button',tabindex:0,'data-tip':'点击查看专家介入决策','aria-label':`专家介入 ${a.shortLabel}`},root);
      stageLine(g,xx,yy+10,xx,zero+25,{stroke:'var(--intervention-ink)','stroke-dasharray':'2 5',opacity:.45,'pointer-events':'none'});
      svgEl('circle',{cx:xx,cy:yy,r:13,fill:'transparent','pointer-events':'all'},g);
      svgEl('path',{d:`M ${xx} ${yy-7} l 7 7 -7 7 -7 -7 Z`,fill:'var(--intervention-ink)',stroke:'var(--ss-bg)','stroke-width':1.5,class:'sw-human-diamond'},g);
      const tag=interventionTag(g,a.id,a.shortLabel);
      tag.place(xx+(isFork?1:-1)*(8+tag.width/2),yy-16);
    });
    const curtain=state.contractEpochX;
    const curtainFrom=state.runs.find(r=>r.id==='#10'),curtainTo=state.runs.find(r=>r.id==='#11');
    // Only draw the v1→v3 curtain once both endpoints exist, so Act 3 (no #11 yet) never
    // projects the divider past the right edge of the round axis.
    if(curtain!=null&&curtainFrom&&curtainTo){
      // Place v1→v3 curtain at 34% of #10→#11 span so ◆ Fork 快路径 sits cleanly to its right (68%).
      const before=curtainFrom.round??7,after=curtainTo.round??8;
      const xx=x(before+(after-before)*0.34);
      [-2,2].forEach(dx=>stageLine(root,xx+dx,top-67,xx+dx,zero+28,{stroke:C.accent,'stroke-width':1,'stroke-dasharray':'6 5',opacity:.7}));
      const swBadge=svgEl('g',{class:'sw-contract-badge',role:'button',tabindex:0,'data-tip':'查看 v1→v3 约束变更详情'},root);
      interventionTag(swBadge,'ha-gate','收紧门禁 v1→'+state.contract.version).place(xx,top-59);
    }
    state.runs.forEach(r=>{
      if(!r.rollbackTo)return;const p=stagePositions[r.id],a=stagePositions[r.rollbackTo];if(!p||!a)return;
      svgEl('path',{d:`M ${p.x-12} ${p.y-18} C ${p.x-15} ${p.y-56},${a.x+20} ${a.y-60},${a.x+4} ${a.y-19}`,fill:'none',stroke:C.regress,'stroke-width':1.2,'stroke-dasharray':'4 4','marker-end':'url(#sw-rollback)',class:'sw-rollback'},root);
    });
    state.runs.forEach(r=>{
      const p=stagePositions[r.id],invalid=state.contract.epochNum>=3&&['#7','#10'].includes(r.id),failed=!r.buildOk||!r.testsOk||r.id==='#4';
      const color=invalid||failed?C.regress:runColor(r),selected=isRunSelected(r),label=!r.buildOk?'× '+r.id:`${r.id} ${numeric(r)?Math.round(r.p0Latency)+'μs':'待验证'}`;
      const width=Math.max(62,label.length*6.4+20),g=svgEl('g',{transform:`translate(${p.x},${p.y})`,class:'canvas-node sw-capsule','data-run-id':r.id,tabindex:0,role:'button','aria-label':`${r.id} ${r.shortLabel||''}`,'aria-pressed':String(selected)},root);
      // The baseline is already represented by the champion rail capsule.
      svgEl('rect',{x:-width/2,y:-12,width,height:24,rx:12,fill:selected?color:invalid?'var(--ss-bg)':'var(--ss-surface)',stroke:color,'stroke-width':selected?2:1.2},g);
      stageText(g,0,4,label,{'text-anchor':'middle',fill:selected?'var(--ss-bg)':color,'font-size':11,'font-weight':550,'text-decoration':invalid?'line-through':'none'});
      const note=!r.buildOk?'Vec 静态越界':r.id==='#4'?'精度失败':invalid?'v3 失效':null;
      if(note)stageText(g,0,27,note,{'text-anchor':'middle',fill:C.regress,'font-size':9,'font-family':'inherit'});
      const idx=state.selectedCompareIds.indexOf(r.id);
      if(idx>=0){svgEl('circle',{cx:width/2-2,cy:-14,r:8,fill:C.text},g);stageText(g,width/2-2,-11,String(idx+1),{'text-anchor':'middle',fill:'var(--ss-bg)','font-size':9});}
      g.onclick=e=>selectStageRun(r,e);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectStageRun(r,e);}};
      g.onpointerenter=e=>showStageTip(r,e);g.onpointerleave=()=>{$('demoHoverTip').hidden=true;};
    });
    // Two synchronized evidence tracks retain the same exact Wave x positions.
    const ty=v=>trackTop+45-(482-v)/276*45;
    stageText(root,34,trackTop+13,'最优耗时',{'font-family':'inherit','font-size':11,fill:C.text});
    stageText(root,34,trackTop+28,'μs · 历史最优',{'font-size':9});
    const stepRuns=[];
    for(let round=0;round<=maxRound;round++){
      const best=state.runs.filter(r=>r.round<=round&&numeric(r)&&['pass','progress'].includes(D.evaluateRun(r,state.contract).overall)).sort((a,b)=>a.p0Latency-b.p0Latency)[0];
      if(best&&stepRuns.at(-1)?.id!==best.id)stepRuns.push(best);
    }
    let path='';stepRuns.forEach((r,i)=>{const xx=x(r.round),yy=ty(r.p0Latency);path+=i?` H ${xx} V ${yy}`:`M ${xx} ${yy}`;});
    if(stepRuns.length){path+=` H ${right}`;svgEl('path',{d:path+` V ${trackTop+52} H ${left} Z`,fill:C.accent,opacity:.065},root);svgEl('path',{d:path,fill:'none',stroke:C.text,'stroke-width':1.7,class:'sw-latency-step'},root);}
    const draftTarget=activeTargetUs();
    stageLine(root,left,ty(draftTarget),right,ty(draftTarget),{stroke:C.adopted,'stroke-dasharray':'4 4',opacity:.7});
    stageText(root,right+7,ty(draftTarget)+4,Math.round(draftTarget)+'μs'+(state.contractDrawerOpen&&isContractDirty()?' · 草稿':''),{fill:C.adopted,'font-size':9});
    stepRuns.forEach(r=>{const xx=x(r.round),yy=ty(r.p0Latency),col=r.id==='#10'?C.regress:r.id==='#11'?C.adopted:C.text;svgEl('circle',{cx:xx,cy:yy,r:3,fill:col},root);stageText(root,xx+(r.id==='#10'?-7:0),yy-8,String(Math.round(r.p0Latency)),{'text-anchor':'middle',fill:col,'font-size':10});});
    stageText(root,34,zero,'门禁裕度 / 违例',{'font-family':'inherit','font-size':11,fill:C.text});
    stageText(root,34,zero+15,'通过 ↑ · 违例 ↓',{'font-size':9});
    stageLine(root,left,zero,right,zero,{opacity:.7});
    const waves={};state.runs.forEach(r=>(waves[r.round]??=[]).push(r));
    state.runs.forEach(r=>{
      if(r.isRunning)return;const ev=D.evaluateRun(r,state.contract),pass=ev.overall==='pass',wave=waves[r.round],offset=(wave.indexOf(r)-(wave.length-1)/2)*10;
      const xx=x(r.round)+offset,height=pass?12+Math.min(12,(r.precisionMarginPct||20)/6):Math.min(24,12+Math.max(0,r.p1RegressionPct||0)*2);
      svgEl('rect',{x:xx-3,y:pass?zero-height:zero,width:6,height,rx:1,fill:pass?C.adopted:C.regress,opacity:.85,class:'sw-margin-bar','data-run-id':r.id},root);
      if(r.id==='#10'){
        stageLine(root,x(r.round),stagePositions[r.id].y+31,x(r.round),zero+height,{stroke:C.regress,'stroke-dasharray':'2 4',opacity:.6});
        stageText(root,xx+9,zero+height+4,'+5.5%',{fill:C.regress,'font-size':10});
      }
    });
  }
  function openLaneControls(lane) {
    cancelEvolution();
    openGenericModal(lane.name,`<p>${escapeHtml(lane.hypothesis||'')}</p><p>状态：${escapeHtml(lane.status)}</p><button class="btn" id="lanePauseAction">${lane.status==='paused'?'恢复路径':'暂停路径'}</button><button class="btn" id="lanePruneAction">${lane.status==='pruned'?'恢复分支 (Unprune)':'剪枝止损'}</button><button class="btn" id="laneBudgetAction">调整预算</button>`,false);
    $('lanePauseAction').onclick=()=>{lane.status=lane.status==='paused'?'active':'paused';$('genericModalBackdrop').hidden=true;renderAll();};
    $('lanePruneAction').onclick=()=>{$('genericModalBackdrop').hidden=true;toggleLanePruning(lane);};
    $('laneBudgetAction').onclick=()=>{$('genericModalBackdrop').hidden=true;navigateToContract();};
  }
  function updateStageCamera() { $('scene').removeAttribute('transform'); }
  function positionStageBudget() {
    const wrap=$('stageBudgetWrap');if(!wrap)return;
    const canvas=state.activeView==='canvas';
    wrap.hidden=!canvas;
    if(!canvas)return;
    if(separateCanvasFooter()){
      Object.assign(wrap.style,{left:'16px',right:'auto',top:'auto',bottom:'26px'});
    } else if(state.canvasScheme==='landscape'){
      const b=plotBounds(stageSize.w,stageSize.h);
      const xLabelY=b.bottom+(stageSize.h<840?60:68);
      // Keep the budget outside the centered composer and decision sheet.
      const dockRight=(stageSize.w+$('composerPopover').offsetWidth)/2;
      const leftPx=Math.min(Math.max(b.right+16,dockRight+8),stageSize.w-182);
      wrap.style.left=leftPx+'px';
      wrap.style.right='auto';
      wrap.style.top=(xLabelY-12)+'px';
      wrap.style.bottom='auto';
    } else {
      wrap.style.left='auto';
      wrap.style.right='26px';
      wrap.style.top='auto';
      wrap.style.bottom='56px';
    }
  }
  function renderStageControls() {
    positionStageBudget();
    const picker=$('stageMetricPicker');if(!picker)return;
    // Only 演进地形 carries a quantitative Y-axis selector; hidden cleanly on the other schemes/views.
    const isLandscape=state.activeView==='canvas'&&state.canvasScheme==='landscape';
    picker.hidden=!isLandscape;
    if(!isLandscape){closeStageMetricMenu();return;}
    $('stageMetricValue').textContent=STAGE_METRIC_TRIGGER[activeMetric];
    if(stageMetricMenuKey!==activeMetric){
      stageMetricMenuKey=activeMetric;
      $('stageMetricMenu').innerHTML=Object.entries(STAGE_METRIC_OPTIONS).map(([key,label])=>`<button type="button" role="option" aria-selected="${activeMetric===key}" data-stage-metric="${key}"><span>${label}</span><span class="check" aria-hidden="true">✓</span></button>`).join('');
    }
    // Pin to the live plot on every render frame: left = plot left edge (Y-axis), 24px trigger
    // bottom sits 10px above the top tick / target hatch.
    const b=plotBounds(stageSize.w,stageSize.h);
    picker.style.left=b.left+'px';
    picker.style.top=(b.top-34)+'px';
  }
  const STAGE_METRIC_TRIGGER={latency:'端到端耗时 · μs',vec:'Vec 占用 · KB',speedup:'加速比 · ×'};
  const STAGE_METRIC_OPTIONS={latency:'耗时 · μs',vec:'Vec 占用 · KB',speedup:'加速比 · ×'};
  let stageMetricMenuKey=null;
  function closeStageMetricMenu() {
    const menu=$('stageMetricMenu'),trigger=$('stageMetricTrigger');if(!menu||!trigger)return;
    menu.setAttribute('aria-hidden','true');trigger.setAttribute('aria-expanded','false');
  }
  let legendFilter=null;
  function matchesLegend(r,key) {
    if(key==='adopted')return isAdoptedChampion(r);
    if(key==='alerts')return runColor(r)===C.regress;
    if(key==='stall')return ['#6','#8','#9'].includes(r.id);
    if(key==='normal')return runColor(r)===C.neutral;
    return false;
  }
  function applyCanvasSpotlight() {
    const nodes=[...document.querySelectorAll('#scene .canvas-node')];
    document.querySelectorAll('#scene .cd-draft-ring').forEach(el=>el.remove());
    const focus=state.drawerFocusGroup;
    state.runs.forEach(r=>{
      const node=nodes.find(n=>n.dataset.runId===r.id||n.getAttribute('aria-label')?.startsWith(r.id+' '));
      if(!node)return;
      node.classList.toggle('is-branch-pruned',isPrunedRun(r));
      node.classList.toggle('is-filter-dim',!!legendFilter&&!matchesLegend(r,legendFilter));
      node.removeAttribute('data-cd-impact');
      if(focus&&draftImpactFor(r,focus)){
        node.setAttribute('data-cd-impact','1');
        try{
          const box=node.getBBox();
          svgEl('circle',{cx:(box.x+box.width/2).toFixed(1),cy:(box.y+box.height/2).toFixed(1),r:(Math.max(box.width,box.height)/2+4).toFixed(1),class:'cd-draft-ring'},node);
        }catch{/* SVG not yet laid out */}
      }
    });
    document.querySelectorAll('#scene [data-to]').forEach(edge=>{
      const r=state.runs.find(r=>r.id===edge.dataset.to);
      if(!r)return;edge.classList.toggle('is-branch-pruned',isPrunedRun(r));
      edge.classList.toggle('is-filter-dim',!!legendFilter&&!matchesLegend(r,legendFilter));
    });
  }
  function renderInteractiveLegend() {
    const items = [
      ['normal', '正常演进', C.neutral],
      ['adopted', '最终采纳', 'var(--ui-accent-pass)'],
      ['alerts', '性能回退', 'var(--ui-accent-hot)'],
      ['stall', '停滞', 'var(--ui-accent-warn)']
    ];
    $('canvasLegend').innerHTML =
      '<div class="legend-bar">' +
        '<div class="legend-filters">' + items.map(([key, label, color]) => `<button type="button" data-legend-filter="${key}" aria-pressed="${legendFilter === key}" style="--legend-color:${color}">${label}</button>`).join('') + '</div>' +
      '</div>';
    $('canvasLegend').querySelectorAll('[data-legend-filter]').forEach(b => {
      b.onclick = () => {
        legendFilter = legendFilter === b.dataset.legendFilter ? null : b.dataset.legendFilter;
        renderInteractiveLegend();
        applyCanvasSpotlight();
      };
    });
  }
  const AUDIT_DECISION_CARDS = [
    {
      id: 'dec-orchestrate', title: '单核停滞 → 转核间编排', context: '#9 → #10',
      summary: '3 轮单核优化停在 395 μs，核极差 2.46×，改为 24 核错峰编排。',
      chips: [{ text: '3 轮停滞 ~395 μs', cls: 'is-warn' }, { text: '核极差 2.46×', cls: 'is-anomaly' }],
      options: [
        { id: 'opt-pivot-24core', num: '1', label: '转向 24 核错峰编排', recommended: true },
        { id: 'opt-stay-incore', num: '2', label: '继续单核微调', recommended: false },
      ],
      links: [
        { label: '详情', action: 'open-iv-refute', cls: 'is-primary', tip: '查看反证转编排' },
        { label: 'Perf Lane ↗', action: 'open-perf-lane-9', cls: '', tip: '查看 #9 核间负载' },
      ],
    },
    {
      id: 'dec-tighten-v3', title: '边界退化 → 收紧 v3 门禁', context: '#10 复检',
      summary: '主场景达标，但小 Shape +5.5%、尾块 +4.8%，收紧泛化门禁。',
      deltaVisual: true,
      options: [
        { id: 'opt-tighten-v3', num: '1', label: '收紧至 v3 门禁 (≤+2%)', recommended: true },
        { id: 'opt-ship-v1', num: '2', label: '按 v1 放行 #10', recommended: false },
      ],
      links: [
        { label: '详情', action: 'open-iv-gate', cls: 'is-primary', tip: '查看边界退化' },
        { label: '约束变更 ↗', action: 'open-v1v3-card', cls: 'is-blue', tip: '查看 v1→v3 约束变更' },
      ],
    },
    {
      id: 'dec-fork-fastpath', title: '#10 失效 → 派生快路径', context: '#10 → #11',
      summary: '保留 24 核错峰收益，为小 Shape 新增直通快路径并复用 Ring。',
      options: [
        { id: 'opt-fork-fastpath', num: '1', label: '派生小 Shape 快路径', recommended: true },
        { id: 'opt-rollback-base', num: '2', label: '回退 #3/#9 重搜', recommended: false },
      ],
      links: [
        { label: '详情', action: 'open-iv-fork', cls: 'is-primary', tip: '查看快路径方案' },
        { label: '对照 #10 vs #11 ↗', action: 'compare-10-11', cls: '', tip: '对比 #10 与 #11' },
      ],
    },
  ];
  // v59 · 抽屉三卡不再各自持有 selectedOptionId；它们只是 state.story 的投影。
  const DECISION_KEY_BY_CARD = { 'dec-orchestrate': 'refute', 'dec-tighten-v3': 'gate', 'dec-fork-fastpath': 'fork' };
  const CHOICE_BY_OPTION = {
    'opt-pivot-24core': 'prune-dispatch', 'opt-stay-incore': 'keep-incore',
    'opt-tighten-v3': 'tighten-v3', 'opt-ship-v1': 'ship-v1',
    'opt-fork-fastpath': 'fork-fastpath', 'opt-rollback-base': 'rollback-base',
  };

  function getDecisionCards() {
    return AUDIT_DECISION_CARDS.map((tpl) => {
      const key = DECISION_KEY_BY_CARD[tpl.id];
      const s = state.story[key];
      const chosen = s.choice;
      const selectedOptionId = Object.keys(CHOICE_BY_OPTION).find((o) => CHOICE_BY_OPTION[o] === chosen) || null;
      const locked = state.act >= 4
        || (key === 'refute' && state.act === 3)
        || (key === 'gate' && state.act <= 2)
        || (key === 'fork' && (state.act < 3 || state.story.gate.choice !== 'tighten-v3'));
      const statusNotes = {
        'prune-dispatch': '✓ 已转向 24 核错峰编排',
        'keep-incore': '✓ 保持单核微调',
        'tighten-v3': '✓ v3 硬门禁已生效',
        'ship-v1': '✓ 按 v1 放行',
        'fork-fastpath': state.act >= 4 ? '✓ 已派生快路径 · 收敛至 #11' : '✓ 已派生快路径',
        'rollback-base': '✓ 已回退 #3/#9',
      };
      const statusNote = chosen ? statusNotes[chosen] : key === 'fork' && locked ? '需先确认门禁' : '待确认';
      const links = (tpl.links || []).filter((link) => link.action !== 'compare-10-11' || state.act >= 4);
      const chips = key === 'fork'
        ? [{ text: '保留 24 核收益', cls: 'is-purple' }, state.act >= 4
          ? { text: '→ #11 · 6/6 通过', cls: 'is-pass' } : { text: '新增快路径', cls: '' }]
        : tpl.chips || [];
      return { ...tpl, key, chosen: Boolean(chosen), selectedOptionId, statusNote, locked, links, chips };
    });
  }

  function renderDecisionCards() {
    const cards = getDecisionCards().filter((c) => state.act >= 3 || c.key === 'refute');
    const pending = getPendingDecisionCount();
    $('auditPanelSub').textContent = pending > 0 ? `${pending} 项待确认` : '已全部确认';
    $('auditCardsContainer').innerHTML = cards.map((c, i) => {
      const metricsHtml = c.deltaVisual
        ? `<div class="ad-metrics">
            <span class="ad-chip is-anomaly mono">[1,128] +5.5%</span>
            <span class="ad-chip is-anomaly mono">+64 尾块 +4.8%</span>
            <span class="ad-delta-sep mono">vs</span>
            <span class="ad-chip is-pass mono">v3 ≤ +2.0%</span>
          </div>`
        : `<div class="ad-metrics">
            ${(c.chips || []).map((ch) => `<span class="ad-chip ${ch.cls} mono">${escapeHtml(ch.text)}</span>`).join('')}
          </div>`;

      return `<article class="ad-card ${c.locked ? 'is-locked' : ''}" data-decision="${c.id}">
        <div class="ad-head">
          <div class="ad-title-wrap">
            <span class="ad-index mono">${i + 1}</span>
            <h3 class="ad-title">${escapeHtml(c.title)}</h3>
          </div>
          <span class="ad-ctx mono">${escapeHtml(c.context)}</span>
        </div>
        <p class="ad-summary">${escapeHtml(c.summary)}</p>
        ${metricsHtml}
        ${!c.chosen && !c.locked ? `<div class="ad-options" role="radiogroup" aria-label="${escapeHtml(c.title)}">
          ${c.options.map((o) => `<button type="button" class="ad-opt" role="radio" aria-checked="false" data-ad-card="${c.id}" data-ad-opt="${o.id}">
            <span class="ad-opt-num mono">${o.num}</span>
            <span class="ad-opt-label">${escapeHtml(o.label)}</span>
          </button>`).join('')}
        </div>` : ''}
        <div class="ad-links">
          <div class="ad-links-group">
            ${c.links.map((lk) => `<button type="button" class="ad-link-btn ${lk.cls}" data-ad-action="${lk.action}" data-tip="${escapeHtml(lk.tip)}">${escapeHtml(lk.label)}</button>`).join('')}
          </div>
          <span class="ad-status-note mono">${escapeHtml(c.statusNote)}</span>
        </div>
      </article>`;
    }).join('');

    $('auditCardsContainer').querySelectorAll('[data-ad-opt]').forEach((btn) => {
      btn.onclick = () => {
        const card = getDecisionCards().find((x) => x.id === btn.dataset.adCard);
        if (!card || card.locked) return;
        if (!state.story[card.key].viewed) {
          openInterventionCard({ refute: 'ha-refute', gate: 'ha-gate', fork: 'ha-fork' }[card.key]);
          showToast('请先查看原因');
          return;
        }
        const choice = CHOICE_BY_OPTION[btn.dataset.adOpt];
        if (choice) setStoryChoice(card.key, choice);
      };
    });

    $('auditCardsContainer').querySelectorAll('[data-ad-action]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.dataset.adAction;
        if (act === 'open-iv-refute') {
          openInterventionCard('ha-refute');
        } else if (act === 'open-iv-gate') {
          openInterventionCard('ha-gate');
        } else if (act === 'open-iv-fork') {
          openInterventionCard('ha-fork');
        } else if (act === 'open-v1v3-card') {
          openContractChangeCard(getCanonicalV1V3Transition());
        } else if (act === 'open-perf-lane-9') {
          const run9 = state.runs.find((r) => r.id === '#9') || state.runs.find((r) => r.id === '#10');
          openSingleToolModal('perf-lane', run9);
        } else if (act === 'compare-10-11') {
          $('auditPanel').hidden = true;
          $('auditToggle').setAttribute('aria-expanded', 'false');
          state.diffRunIds = ['#10', '#11'];
          state.diffBaseline = '#10';
          state.activeView = 'diff';
          state.inspectorOpen = false;
          renderAll();
        } else if (act === 'goto-boundary') {
          $('auditPanel').hidden = true;
          $('auditToggle').setAttribute('aria-expanded', 'false');
          goToStoryAct(3);
        } else if (act === 'goto-converged') {
          $('auditPanel').hidden = true;
          $('auditToggle').setAttribute('aria-expanded', 'false');
          goToStoryAct(4);
        } else if (act === 'goto-stagnation') {
          $('auditPanel').hidden = true;
          $('auditToggle').setAttribute('aria-expanded', 'false');
          goToStoryAct(2);
        }
      };
    });
  }

  function wireStaticEvents() {
    onIntroEvents();
    const on=(id,event,fn)=>{if($(id))$(id).addEventListener(event,fn);};
    document.addEventListener('click',e=>{
      const view=e.target.closest('[data-view]');if(view){switchTopView(view.dataset.view);}
      const scheme=e.target.closest('[data-canvas-scheme]');if(scheme){const target=SCHEME_TAB_TARGETS[scheme.dataset.canvasScheme];if(target){const prevScheme=state.canvasScheme;state.canvasScheme=target.scheme;if(target.bullseyeLayout)state.bullseyeLayout=target.bullseyeLayout;closeSchemePickerMenu();if(state.canvasScheme==='landscape'&&prevScheme!=='landscape'){lastLandscapeSnapshot=null;}renderAll();}}
      const act=e.target.closest('[data-act]');if(act){stopPlayback();loadActSnapshot(Number(act.dataset.act),{keepView:true});renderAll();}
      const group=e.target.closest('[data-goto-group]');if(group)navigateToContract(group.dataset.gotoGroup);
      const metric=e.target.closest('[data-stage-metric]');if(metric){const nextMetric=metric.dataset.stageMetric;const changed=nextMetric!==activeMetric;activeMetric=nextMetric;closeStageMetricMenu();if(changed&&state.canvasScheme==='landscape')landscapeMorphPending=true;renderOpenStage();}
      const gate=e.target.closest('[data-filter-gate]');if(gate){const val=gate.dataset.filterGate;state.bullseyeGateFilter=val==='all'||state.bullseyeGateFilter===Number(val)?null:Number(val);renderOpenStage();}
      const action=e.target.closest('[data-action]');if(action)handleAction(action.dataset.action);
      const quick=e.target.closest('[data-quick-cmd]');if(quick){$('composerInput').value=quick.dataset.quickCmd;updateComposerSendVisual();}
      if(!e.target.closest('#stageMetricPicker'))closeStageMetricMenu();
      if(!e.target.closest('#schemePicker'))closeSchemePickerMenu();
      if(!e.target.closest('#stageBudgetWrap'))closeBudgetPopover();
      if(state.cdNlOpen&&!e.target.closest('#cdNlPopover')&&!e.target.closest('#cdNlEditBtn')){state.cdNlOpen=false;renderContractDrawer();}
      if(state.cdCubeOpen&&!e.target.closest('#cdCubePopover')&&!e.target.closest('#cdCubeBtn')){state.cdCubeOpen=false;renderContractDrawer();}
    });
    // macOS dispatches Control-click as contextmenu rather than click.
    document.addEventListener('contextmenu',e=>{
      const node=e.target.closest('.canvas-node');if(!node||!e.ctrlKey)return;
      e.preventDefault();const r=state.runs.find(r=>node.dataset.runId===r.id||node.getAttribute('aria-label')?.startsWith(r.id+' '));
      if(r)selectStageRun(r,e);
    });
    on('schemePickerTrigger','click',()=>{const trigger=$('schemePickerTrigger'),menu=$('schemePickerMenu');const open=trigger.getAttribute('aria-expanded')!=='true';trigger.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-hidden',String(!open));if(open)(menu.querySelector('[aria-selected="true"]')||menu.querySelector('button'))?.focus();});
    on('schemePickerMenu','keydown',e=>{const buttons=[...$('schemePickerMenu').querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();buttons[(i+(e.key==='ArrowDown'?1:buttons.length-1))%buttons.length].focus();}});
    on('stageMetricTrigger','click',()=>{const trigger=$('stageMetricTrigger'),menu=$('stageMetricMenu');const open=trigger.getAttribute('aria-expanded')!=='true';trigger.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-hidden',String(!open));if(open)(menu.querySelector('[aria-selected="true"]')||menu.querySelector('button'))?.focus();});
    on('stageMetricMenu','keydown',e=>{const buttons=[...$('stageMetricMenu').querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();buttons[(i+(e.key==='ArrowDown'?1:buttons.length-1))%buttons.length].focus();}});
    on('stageBudgetBtn','click',(e)=>{e.stopPropagation();if(state.budgetPopoverOpen)closeBudgetPopover();else openBudgetPopover();});
    on('skinPicker','change',({target})=>{
      if (target.name === 'skin') {
        state.skin = target.value;
        document.documentElement.dataset.skin = state.skin;
        const engine = landscapeEngine || bullseyeEngine;
        if (engine) Object.values(engine.nodes).forEach(alignCompactOrbLabels);
        saveViewState();
        return;
      }
      if (target.name !== 'theme') return;
      state.theme = target.value;
      renderShell();
      if (state.activeView === 'diff') renderDiffView();
      else if (state.activeView === 'gate') renderGateView();
      if (state.contractDrawerOpen) renderContractDrawer();
      if (state.canvasScheme === 'landscape' && landscapeEngine) buildLandscapeGradients();
      else if (state.canvasScheme === 'bullseye' && state.activeView === 'canvas') renderOpenStage();
      if (!$('contractChangeBackdrop').hidden) renderContractChangeCard(state.activeContractTransition);
      if (!$('interventionBackdrop').hidden) renderInterventionCard(state.activeInterventionId);
      renderAlertExperience();
    });
    on('contractExpandBtn','click',()=>{
      $('demoHoverTip').hidden=true;
      state.contractDrawerOpen=true;
      state.contractDraft=cloneContract(state.contract);
      renderAll();
      $('contractDrawer').scrollTop=0;
      $('cdHeadToggle').focus({preventScroll:true});
    });
    on('playbackBtn','click',()=>{
      if (!atPrecisionStop()) return togglePlayback();
      state.alertDockDismissed = false;
      state.alertEvidenceOpen = true;
      renderAlertExperience();
    });
    on('alertReopenPill','click',()=>{
      state.alertDockDismissed = false;
      state.alertHoldMode = false;
      if ([1, 2, 3].includes(state.act)) {
        state.alertEvidenceOpen = true;
      }
      renderAlertExperience();
    });
    on('stageAlertStrip','click',()=>{
      if ($('demoHoverTip')) $('demoHoverTip').hidden = true;
      state.alertDockDismissed = true;
      state.alertHoldMode = true;
      state.alertEvidenceOpen = !state.alertEvidenceOpen;
      renderAlertExperience();
    });
    on('alertDockSheet','click',(e)=>{
      const skip = e.target.closest('[data-ads-action="skip"]');
      if (skip) {
        state.alertDockDismissed = true;
        state.alertEvidenceOpen = false;
        renderAlertExperience();
        return;
      }
      const opt = e.target.closest('[data-ads-opt]');
      if (opt) {
        handleAlertDockOption(Number(opt.dataset.adsOpt));
      }
    });
    on('alertDockSheet','input',(e)=>{
      if (e.target && e.target.id === 'alertDockInput') {
        state.alertDockDraft = e.target.value;
        const btn = $('alertDockSendBtn');
        if (btn) btn.disabled = !state.alertDockDraft.trim();
      }
    });
    on('alertDockSheet','submit',(e)=>{
      if (e.target && e.target.id === 'alertDockForm') {
        e.preventDefault();
        const inp = $('alertDockInput');
        handleAlertDockCustomSubmit(inp ? inp.value : state.alertDockDraft);
      }
    });
    window.addEventListener('message', receivePrecision);
    on('stageEvidenceCard','click',(e)=>{
      if (e.target.closest('[data-investigation-open="precision"]')) return openPrecision();
      const btn = e.target.closest('[data-ev-action]');
      if (!btn) return;
      const act = btn.dataset.evAction;
      if (act === 'close') {
        state.alertEvidenceOpen = false;
        renderAlertExperience();
      } else if (act === 'open-pass-inspector') {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        openSingleToolModal('pass-inspector', state.runs.find(r => r.id === '#5'));
      } else if (act === 'open-compute-assignment') {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        const run9 = state.runs.find((r) => r.id === '#9') || state.runs[0];
        openSingleToolModal('compute-explorer', run9, { focusView: 'assignment' });
      } else if (act === 'open-diff-10') {
        state.diffRunIds = ['#3', '#9', '#10'];
        state.diffBaseline = '#9';
        state.activeView = 'diff';
        state.inspectorOpen = false;
        renderAll();
      } else if (act === 'commit-prune-dispatch') {
        handleAlertDockOption(1);
      } else if (act === 'commit-fork-fastpath') {
        handleAlertDockOption(1);
      }
    });
    on('compareSelectedGoBtn','click',()=>{state.diffRunIds=[...state.selectedCompareIds];state.activeView='diff';state.inspectorOpen=false;renderAll();});
    on('compareSelectedClearBtn','click',()=>{state.selectedCompareIds=[];renderOpenStage();renderCompareFloatBar();});
    on('composerHeaderToggle','click',()=>{state.threadOpen=!state.threadOpen;renderComposerDock();});
    on('composerSettingsBtn','click',()=>navigateToContract());
    on('composerAttachBtn','click',()=>{const menu=$('composerAttachMenu');menu.hidden=!menu.hidden;$('composerAttachBtn').setAttribute('aria-expanded',String(!menu.hidden));});
    document.addEventListener('click',e=>{
      const attach=e.target.closest('[data-attach-context]');
      if(attach){const contract=attach.dataset.attachContext==='contract';addComposerChip({id:contract?'active-contract':'node-'+state.selectedRunId,label:contract?'契约 '+state.contract.version:'实验 '+state.selectedRunId});}
      const remove=e.target.closest('[data-remove-context]');if(remove){state.attachedChips=state.attachedChips.filter(ch=>ch.id!==remove.dataset.removeContext);renderComposerDock();}
      if(!e.target.closest('.agent-attach-wrap')){$('composerAttachMenu').hidden=true;$('composerAttachBtn').setAttribute('aria-expanded','false');}
      if(attach){$('composerAttachMenu').hidden=true;$('composerAttachBtn').setAttribute('aria-expanded','false');$('composerInput').focus();}
    });
    on('composerInput','input',updateComposerSendVisual);
    on('composerInput','keydown',e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
        e.preventDefault();
        if(state.act===0){sendIntroPrompt();}
        else{const value=$('composerInput').value;$('composerInput').value='';handleComposerSubmit(value);}
      }
    });
    on('composerForm','submit',e=>{
      e.preventDefault();
      if(state.act===0){sendIntroPrompt();return;}
      const value=$('composerInput').value;$('composerInput').value='';handleComposerSubmit(value);
    });
    const panel=(id,button)=>{const el=$(id);el.hidden=!el.hidden;$(button)?.setAttribute('aria-expanded',String(!el.hidden));};
    on('inspectorToggle','click',()=>{state.inspectorOpen=!state.inspectorOpen;syncLandscapeSelection();renderInspectorPopover();});
    wireInspectorOutsideDismiss();
    // v59 · 聚焦决策卡：查看原因、显式拍板、阶段 CTA 的单一事件入口。
    document.addEventListener('click', (e) => {
      const reveal = e.target.closest('#ivRevealBtn');
      if (reveal) { markStoryViewed(state.activeInterventionId); renderInterventionCard(state.activeInterventionId); showToast('已展开原因'); return; }
      const choice = e.target.closest('[data-iv-choice]');
      if (choice) { setStoryChoice(choice.dataset.ivKey, choice.dataset.ivChoice); return; }
      const actBtn = e.target.closest('[data-iv-action]');
      if (!actBtn) return;
      const key = state.activeInterventionId;
      switch (actBtn.dataset.ivAction) {
        case 'reset': resetStoryChoice(key); break;
        case 'mainline': {
          const next = { refute: 'prune-dispatch', gate: 'tighten-v3', fork: 'fork-fastpath' }[key];
          if (next) setStoryChoice(key, next);
          break;
        }
        case 'goto-boundary': goToStoryAct(3); closeInterventionCard(); break;
        case 'goto-converged': goToStoryAct(4); closeInterventionCard(); break;
        case 'open-cc': closeInterventionCard(); openContractChangeCard(getCanonicalV1V3Transition()); break;
        case 'open-fork': openInterventionCard('ha-fork'); break;
        case 'perf-lane': {
          closeInterventionCard();
          const run9 = state.runs.find((r) => r.id === '#9') || state.runs.find((r) => r.id === '#10');
          openSingleToolModal('perf-lane', run9);
          break;
        }
        case 'diff': {
          closeInterventionCard();
          state.diffRunIds = ['#10', '#11']; state.diffBaseline = '#10';
          state.activeView = 'diff'; state.inspectorOpen = false; renderAll();
          break;
        }
        case 'focus-run': {
          const run = state.runs.find((r) => r.id === actBtn.dataset.ivRun);
          closeInterventionCard();
          if (run) selectStageRun(run);
          break;
        }
        default: break;
      }
    });
    on('auditToggle','click',()=>{renderDecisionCards();panel('auditPanel','auditToggle');});
    on('closeAuditPanelBtn','click',()=>{$('auditPanel').hidden=true;$('auditToggle').setAttribute('aria-expanded','false');});
    on('moreActions','click',e=>{if(e.target.closest('button,a')) $('moreActions').hidePopover();});
    on('infoToggle','click',()=>panel('infoPanel','infoToggle'));on('closeInfoPanelBtn','click',()=>{$('infoPanel').hidden=true;});
    on('sourceToggle','click',()=>openSingleToolModal('source-view'));
    on('proposalQuickBtn','click',()=>openGenericModal('开放舞台设计与证据约定',D.PROPOSAL_HTML,false));
    on('usageOpen','click',()=>$('usageWindow').showModal());on('usageClose','click',()=>$('usageWindow').close());
    document.querySelectorAll('.prompt-copy').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.parentElement.querySelector('pre').textContent);$('usageCopyStatus').textContent='已复制';}catch{$('usageCopyStatus').textContent='请选中文字复制';}});
    on('proposalOpenBtn','click',()=>openGenericModal('开放舞台设计与证据约定',D.PROPOSAL_HTML,false));on('openLedgerBtn','click',openAuditDrawer);
    const closes={closeAuditDrawerBtn:'auditDrawerBackdrop',closeForkModalBtn:'forkModalBackdrop',cancelForkModalBtn:'forkModalBackdrop',closeCodeModalBtn:'codeModalBackdrop',cancelCodeModalBtn:'codeModalBackdrop',closeGenericModalBtn:'genericModalBackdrop'};
    Object.entries(closes).forEach(([id,target])=>on(id,'click',()=>{$(target).hidden=true;}));on('closeToolModalBtn','click',closeToolModal);
    on('contractChangeBackdrop','click',e=>{if(e.target===$('contractChangeBackdrop'))closeContractChangeCard();});
    on('interventionBackdrop','click',e=>{if(e.target===$('interventionBackdrop'))closeInterventionCard();});
    on('auditDrawerBackdrop','click',e=>{if(e.target===$('auditDrawerBackdrop'))$('auditDrawerBackdrop').hidden=true;});
    document.addEventListener('keydown',e=>{
      if ($('skinPicker').matches(':popover-open')) return;
      const ae = document.activeElement;
      const inEditable = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable);
      if(e.key==='Escape' && interventionPreview.active){
        e.preventDefault();
        interventionPreview.dismiss();
        return;
      }
      const dockOpen = $('alertDockSheet') && !$('alertDockSheet').hidden && state.activeView === 'canvas';
      const anyModalOpen = [...document.querySelectorAll('.modal-backdrop')].some((el) => !el.hidden);
      if (!inEditable && dockOpen && !anyModalOpen && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === '1') { e.preventDefault(); handleAlertDockOption(0); return; }
        if (e.key === '2') { e.preventDefault(); handleAlertDockOption(1); return; }
      }
      if(e.key!=='Escape')return;
      if ($('toolModalBackdrop') && !$('toolModalBackdrop').hidden) {
        closeToolModal();
        return;
      }
      if (dockOpen && !anyModalOpen) {
        state.alertDockDismissed = true;
        state.alertEvidenceOpen = false;
        renderAlertExperience();
      }
      closeToolModal();closeInterventionCard();closeContractChangeCard();document.querySelectorAll('.modal-backdrop,.floating-panel').forEach(el=>el.hidden=true);state.inspectorOpen=false;state.threadOpen=false;state.cdNlOpen=false;state.cdCubeOpen=false;closeBudgetPopover();closeSchemePickerMenu();renderComposerDock();closeStageMetricMenu();state.bullseyeGateFilter=null;if(state.contractDrawerOpen)renderContractDrawer();renderOpenStage();
    });
    window.addEventListener('message', (e) => {
      if (e && e.data && e.data.type === 'csa-embed-escape' && $('toolModalBackdrop') && !$('toolModalBackdrop').hidden) {
        closeToolModal();
      }
    });
    wireStageGestures();
    // One tooltip owner; strip native titles on existing and newly rendered fragments.
    const strip=()=>document.querySelectorAll('[title]').forEach(el=>{if(!el.dataset.tip)el.dataset.tip=el.getAttribute('title');el.removeAttribute('title');});
    new MutationObserver(strip).observe(document.body,{childList:true,subtree:true});strip();
    const tip=$('demoHoverTip');
    const setTipContent=el=>{
      if(el.closest('#view-diff .cmp-workspace'))renderDiffTip(tip,el.dataset.tip);
      else tip.textContent=el.dataset.tip;
    };
    document.addEventListener('pointerover',e=>{const el=e.target.closest('[data-tip]');if(!el)return;setTipContent(el);tip.hidden=false;const box=el.getBoundingClientRect();tip.style.left=Math.min(box.left,innerWidth-320)+'px';tip.style.top=(box.bottom+8>innerHeight-60?box.top-48:box.bottom+8)+'px';});
    document.addEventListener('pointerout',e=>{if(e.target.closest('[data-tip]'))tip.hidden=true;});
    document.addEventListener('focusin',e=>{const el=e.target.closest('[data-tip]');if(el){const b=el.getBoundingClientRect();setTipContent(el);tip.hidden=false;tip.style.left=Math.min(b.left,innerWidth-320)+'px';tip.style.top=b.bottom+8+'px';}});document.addEventListener('focusout',()=>tip.hidden=true);
    // v51: the drawer physically squeezes the stage. ResizeObserver on the right pane
    // keeps all four schemes 1:1 pixel-matched through the 320ms width transition.
    let stageFrame=0,lastStageW=0,lastStageH=0,lastDrawerW=drawerInnerWidth();
    const relayout=()=>{
      if(stageFrame||state.activeView!=='canvas')return;
      stageFrame=requestAnimationFrame(()=>{
        stageFrame=0;
        const pane=$('canvasStagePane');if(!pane)return;
        if(state.activeView!=='canvas'||!state.act)return;
        const sw=pane.clientWidth,sh=pane.clientHeight,dw=drawerInnerWidth();
        if(sh===lastStageH&&Math.abs(sw-lastStageW)<1&&dw===lastDrawerW)return;
        const drawerChanged=dw!==lastDrawerW;
        lastStageH=sh;lastStageW=sw;lastDrawerW=dw;
        if(drawerChanged&&state.contractDrawerOpen)renderContractDrawer();
        renderOpenStage();
      });
    };
    if(window.ResizeObserver){
      const ro=new ResizeObserver(relayout);
      // Feedback can resize the sheet. Reposition the evidence card only.
      new ResizeObserver(()=>{
        if(state.activeView==='canvas' && !$('stageEvidenceCard').hidden) positionStageEvidenceCard();
      }).observe($('alertDockSheet'));
      ro.observe($('canvasStagePane'));ro.observe($('contractDrawer'));
    }
    // debounced pixel-matched re-render keeps 1 SVG unit === 1 CSS pixel on resize.
    let structuredResizeTimer;
    window.addEventListener('resize',()=>{
      if(state.activeView==='canvas'){invalidateViewCache();renderShell();relayout();return;}
      invalidateViewCache();
      clearTimeout(structuredResizeTimer);
      structuredResizeTimer=setTimeout(()=>{
        if(state.activeView==='diff')renderDiffView();
        else if(state.activeView==='gate')renderGatePlot(false);
      },120);
    });
  }
  // Dismiss the experiment-detail panel only on a genuine click outside it.
  // A press is a candidate only while the panel is open; a >5px drag is a pan/marquee
  // gesture, while panel content, experiment nodes and the toggle button all own their
  // own click behaviour, so none of them may trigger a dismissal.
  function wireInspectorOutsideDismiss() {
    let press = null;
    document.addEventListener('pointerdown', (e) => {
      press = (state.inspectorOpen && e.button === 0) ? { x: e.clientX, y: e.clientY, target: e.target } : null;
    }, true);
    document.addEventListener('pointerup', (e) => {
      const start = press;
      press = null;
      if (!start || !state.inspectorOpen) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) return;
      const t = start.target;
      if (t && t.closest && (t.closest('#inspectorPanel') || t.closest('#inspectorToggle') || t.closest('#themeToggleBtn, #skinPicker, #schemePicker, #stageMetricPicker, #canvasLegend, #compareSelectionBar') || t.closest('.canvas-node') || t.closest('#contractChangeCard') || t.closest('#interventionCard') || t.closest('#alertDockSheet') || t.closest('#alertReopenPill') || t.closest('#stageEvidenceCard') || t.closest('#stageAlertStrip'))) return;
      state.inspectorOpen = false;
      syncLandscapeSelection();
      renderInspectorPopover();
    }, true);
  }
  function wireStageGestures() {
    const svg=$('stageSvg');let gesture=null;
    // Marquee rects live in SVG space; node hit-testing stays in client space.
    const toSvg=(x,y)=>{const b=svg.getBoundingClientRect();return {x:x-b.left,y:y-b.top};};
    svg.addEventListener('pointerdown',e=>{
      if(e.button!==0||e.target.closest('.canvas-node,[role="button"],a'))return;
      gesture={x:e.clientX,y:e.clientY};svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove',e=>{
      if(!gesture||Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<=5)return;
      const a=toSvg(e.clientX,e.clientY),b=toSvg(gesture.x,gesture.y);
      $('screenOverlay').innerHTML='';
      svgEl('rect',{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y),class:'marquee-box'},$('screenOverlay'));
    });
    svg.addEventListener('pointerup',e=>{
      if(!gesture)return;const start=gesture;gesture=null;$('screenOverlay').innerHTML='';
      if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<=5)return;
      const left=Math.min(e.clientX,start.x),right=Math.max(e.clientX,start.x),top=Math.min(e.clientY,start.y),bottom=Math.max(e.clientY,start.y);
      const nodes=[...document.querySelectorAll('#scene .canvas-node')];
      state.selectedCompareIds=state.runs.filter(r=>{
        if(!numeric(r)||!r.buildOk||!r.testsOk)return false;
        const node=nodes.find(n=>n.dataset.runId===r.id||n.getAttribute('aria-label')?.startsWith(r.id+' '));
        if(!node)return false;const box=node.getBoundingClientRect();
        return box.right>=left&&box.left<=right&&box.bottom>=top&&box.top<=bottom;
      }).map(r=>r.id);
      renderOpenStage();renderCompareFloatBar();
    });
    svg.addEventListener('pointercancel',()=>{gesture=null;$('screenOverlay').innerHTML='';});
    svg.addEventListener('pointerleave',()=>{setLandscapeHover(null);setBullseyeHover(null);});
    window.addEventListener('blur',()=>{setLandscapeHover(null);setBullseyeHover(null);});
  }

  // ---------- Boot ----------
  // Standalone views share the story snapshot and product renderers.

  if (['light','dark'].includes(params.get('theme'))) {
    state.theme = document.documentElement.dataset.theme = params.get('theme');
  }
  const panel = params.get('embedPanel');
  const EMBED_PANELS = ['contract','gates','release','contract-change','landscape','landscape-tall','landscape-stall','landscape-endpoint','landscape-recover'];
  embedPanelMode = panel;
  if (EMBED_PANELS.includes(panel)) {
    const root = document.createElement('div');
    root.id = 'storyPanel';
    document.body.append(root);
    document.body.dataset.panel = panel;
    document.body.classList.remove("codex-intro");
    const act = Number(params.get('act'));
    loadActSnapshot(act >= 1 && act <= 5 && Number.isInteger(act) ? act-1 : 4);
    if (params.get('contract') === 'v1') applyV1Contract();
    else applyV3Contract();
    state.canvasScheme = "landscape";

    const setFittedViewBox = (stage, minX, minY, maxX, maxY, aspect) => {
      let w = Math.max(10, maxX - minX);
      let h = Math.max(10, maxY - minY);
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      if (w / h > aspect) h = w / aspect;
      else w = h * aspect;
      stage.setAttribute('viewBox', `${(cx - w / 2).toFixed(1)} ${(cy - h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
      stage.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    };

    const renderStaticLandscape = (w, h) => {
      const stage = $('stageSvg');
      root.append(stage);
      stageSize = {w,h};
      drawLandscape($('scene'), w, h);
      stepLandscapeEngine(performance.now(), true);
      for (const {id, line, cap0, cap1} of landscapeEngine.whiskerRefs) {
        for (const item of [line, cap0, cap1]) item.dataset.runId = id;
      }
      stopLandscapeEngine();
      stage.setAttribute('inert', '');
      return stage;
    };

    if (panel === 'contract') {
      if (state.contract.version === 'v1') CD_INLINE_PHRASES.find(([key]) => key === 'generalization')[1] = '小 Shape 与尾块退化 ≤10%';
      state.contractDrawerOpen = true;
      root.append($('contractDrawer'), $('stageBudgetWrap'));
      $('contractDrawer').inert = false;
      $('contractDrawer').setAttribute('aria-hidden','false');
      $('contractDrawer').classList.add('is-open');
      $('stageBudgetWrap').hidden = false;
      renderContractDrawer();
      renderStageBudget();
      $('stageBudgetBtn').onclick = () => state.budgetPopoverOpen ? closeBudgetPopover() : openBudgetPopover();
    } else if (panel === 'gates') {
      // Keep the final candidate set identical while evaluating both contracts.
      const verdict = document.createElement('section');
      verdict.className = 'gate-card gate-card-verdict';
      verdict.innerHTML = `<div class="release-picks" role="group" aria-label="切换候选"></div>
        <div class="gate-kpi-num-row"><strong class="gate-kpi-num mono"></strong><span class="gate-kpi-unit">μs</span></div>
        <div class="gate-kpi-subrow"><span class="gate-kpi-title"></span><span class="gate-tag"></span></div>
        <p class="release-rationale"></p>`;
      root.append(createInspectorRadar(),verdict);
      const picks = verdict.querySelector('.release-picks');
      const select = run => {
        state.gateCandidateId = run.id;
        updateInspectorRadar(run);
        const result = D.evaluateRun(run,state.contract);
        const tone = Object.values(result.dims).includes('fail') ? 'fail' : result.overall === 'pass' ? 'pass' : 'warn';
        for (const button of picks.children) button.setAttribute('aria-pressed',String(button.dataset.gateCand === run.id));
        verdict.querySelector('.gate-kpi-num').textContent = run.p0Latency.toFixed(1);
        verdict.querySelector('.gate-kpi-title').textContent = run.shortLabel || run.title;
        const tag = verdict.querySelector('.gate-tag');
        tag.className = 'gate-tag ' + tone;
        tag.textContent = state.contract.version + ' · ' + ({pass:'通过',fail:'越界',warn:'需复核'})[tone];
        const pct = value => (value > 0 ? '+' : '') + value.toFixed(1) + '%';
        verdict.querySelector('.release-rationale').textContent =
          `小 Shape ${pct(run.p1RegressionPct)}，尾块 ${pct(run.tailRegressionPct)}，退化上限 +${state.contract.p1MaxRegressionPct}%。片上内存 ${run.vecKB} KB。`;
      };
      for (const id of ['#11','#10','#3']) {
        const run = state.runs.find(r => r.id === id);
        const pick = document.createElement('button');
        pick.type = 'button';
        pick.className = 'btn';
        pick.dataset.gateCand = id;
        pick.textContent = id;
        pick.onclick = () => select(run);
        picks.append(pick);
      }
      select(state.runs.find(r => r.id === '#10'));
    } else if (panel === 'release') {
      state.activeView = 'gate';
      state.gateCandidateId = '#11';
      state.gateAxis = 'gen';
      const view = $('view-gate');
      root.append(view);
      view.hidden = false;
      renderGateView();
      $('closeGenericModalBtn').onclick = () => { $('genericModalBackdrop').hidden = true; };
    } else if (panel === 'contract-change') {
      const card = $('interventionCard');
      const stage = renderStaticLandscape(1540, 900);
      root.append(card);
      card.removeAttribute('aria-modal');
      state.story.gate.choice = state.contract.version === 'v3' ? 'tighten-v3' : 'ship-v1';
      renderInterventionCard('gate');

      // Frame #10 and #11 strictly inside the right half of the 1240x366 stage so the left popover NEVER covers either sphere.
      const p10 = stagePositions['#10'];
      const p11 = stagePositions['#11'];
      const panelW = 1240, panelH = 366;
      const leftSphereX = Math.min(p10.cx - p10.r, p11.cx - p11.r) - 28;
      const rightContentX = Math.max(p11.cx + p11.r + 315, 1565);
      const rightSpan = rightContentX - leftSphereX;
      const vbW = Math.max(1180, rightSpan / 0.49);
      const vbH = vbW * (panelH / panelW);
      const vbX = leftSphereX - vbW * 0.485;
      const midY = (Math.min(p10.cy - p10.r, p11.cy - p11.r) + Math.max(p10.cy + p10.r, p11.cy + p11.r)) / 2;
      const vbY = midY - vbH * 0.56;
      stage.setAttribute('viewBox', `${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`);
      stage.setAttribute('preserveAspectRatio', 'xMidYMid meet');

      // Hide distant left callouts (#7/#9) so only #10 and #11 stay clean on the right.
      stage.querySelectorAll('.landscape-callout').forEach(el => {
        const txt = el.textContent || '';
        if (!txt.includes('#10') && !txt.includes('#11')) el.style.display = 'none';
      });

      const toggle = document.createElement('button');
      toggle.className = 'iv-pill';
      toggle.dataset.interventionId = 'ha-gate';
      toggle.textContent = state.contract.version === 'v1' ? '原始门禁 v1' : '收紧门禁 v1→v3';
      toggle.setAttribute('aria-controls', card.id);
      toggle.setAttribute('aria-expanded', 'true');
      const midSphereX = ((p10.cx + p11.cx) / 2 - vbX) / vbW * panelW;
      toggle.style.left = Math.round(Math.max(640, Math.min(panelW - 120, midSphereX))) + 'px';
      root.append(toggle);
      card.querySelector('.iv-pill').textContent = state.contract.version === 'v1' ? '原始门禁' : '收紧门禁';
      toggle.onclick = $('closeInterventionBtn').onclick = () => {
        card.hidden = !card.hidden;
        toggle.setAttribute('aria-expanded', String(!card.hidden));
      };
      card.querySelector('.cc-causal-btn').onclick = () => {
        stage.querySelector('.landscape-bubble[data-run-id="#10"] .bubble-disc')
          .animate([{stroke:'white',strokeWidth:4},{stroke:'transparent',strokeWidth:0}],700);
      };
      const link = card.querySelector('.cc-ledger-link');
      const reason = card.querySelector('.iv-reason-text');
      const summary = reason.textContent;
      link.onclick = () => {
        const details = reason.textContent === summary;
        reason.textContent = details
          ? '小 Shape 退化上限从 +10% 收紧到 +2%。#10 实测 +5.5%，按 v1 预警，按 v3 判为失效。'
          : summary;
        link.textContent = details ? '返回结论 ↩' : '约束变更 ↗';
      };
    } else if (panel === 'landscape') {
      const stage = renderStaticLandscape(1540, 740);
      const pts = Object.values(stagePositions);
      const bounds = plotBounds(1540,740);
      const minY = Math.min(bounds.top - 54, ...pts.map(p => p.cy - p.r - 48));
      const maxY = Math.max(bounds.bottom + 84, ...pts.map(p => p.cy + p.r + 58));
      setFittedViewBox(stage, 44, minY, 1528, maxY, 1340 / 388);
    } else if (panel === 'landscape-tall') {
      const w = 1040, h = 720;
      const stage = renderStaticLandscape(w, h);
      const scene = $('scene');
      const boxes = [...scene.children].filter(el => {
        const cs = getComputedStyle(el);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0;
      }).map(el => el.getBBox()).filter(b => b.width > 0 || b.height > 0);
      const pts = Object.values(stagePositions);
      const minX = Math.min(...boxes.map(b => b.x), ...pts.map(p => p.cx - p.r)) - 14;
      const maxX = Math.max(...boxes.map(b => b.x + b.width), ...pts.map(p => p.cx + p.r)) + 14;
      const minY = Math.min(...boxes.map(b => b.y), ...pts.map(p => p.cy - p.r)) - 12;
      const maxY = Math.max(...boxes.map(b => b.y + b.height), ...pts.map(p => p.cy + p.r)) + 12;
      setFittedViewBox(stage, minX, minY, maxX, maxY, w / h);
    } else {
      const stage = renderStaticLandscape(1540, 740);
      const cropFocus = {
        'landscape-stall': ['#6', '#8', '#9'],
        'landscape-endpoint': ['#10', '#11'],
        'landscape-recover': ['#2', '#4'],
      }[panel];
      const focusSet = new Set(cropFocus);

      stage.querySelectorAll('.landscape-callouts-layer, .landscape-business-layer').forEach(el => { el.style.display = 'none'; });
      stage.querySelectorAll('.landscape-bubble').forEach(el => {
        const id = el.dataset.runId;
        if (!focusSet.has(id)) el.style.opacity = '0.08';
      });
      stage.querySelectorAll('.landscape-whiskers-layer [data-run-id]').forEach(el => {
        if (!focusSet.has(el.dataset.runId)) el.style.opacity = '0.06';
      });
      stage.querySelectorAll('.landscape-edges-layer path').forEach(el => {
        const isRollback = el.classList.contains('ls-rollback-edge') || el.getAttribute('stroke-dasharray');
        const fromId = el.dataset.from || el.dataset.parent || '';
        const toId = el.dataset.to || el.dataset.runId || '';
        if (fromId && toId) {
          if (!(focusSet.has(fromId) && focusSet.has(toId))) el.style.opacity = '0.1';
        } else if (panel === 'landscape-recover' && isRollback) {
          el.style.opacity = '0.95';
        } else if (panel !== 'landscape-stall') {
          el.style.opacity = '0.35';
        }
      });
      if (panel !== 'landscape-stall') {
        stage.querySelectorAll('.landscape-stall-layer').forEach(el => { el.style.display = 'none'; });
      }
      if (panel === 'landscape-stall' || panel === 'landscape-recover') {
        stage.querySelectorAll('.landscape-axes-layer text, .landscape-bands-layer').forEach(el => { el.style.opacity = '0.28'; });
      }

      const pts = cropFocus.map(id => stagePositions[id]).filter(Boolean);
      const padX = panel === 'landscape-stall' ? 68 : 76;
      const padTop = panel === 'landscape-stall' ? 54 : panel === 'landscape-endpoint' ? 48 : 42;
      const padBot = panel === 'landscape-recover' ? 64 : 46;
      const minX = Math.min(...pts.map(p => p.cx - p.r)) - padX;
      const maxX = Math.max(...pts.map(p => p.cx + p.r)) + padX;
      const minY = Math.min(...pts.map(p => p.cy - p.r)) - padTop;
      const maxY = Math.max(...pts.map(p => p.cy + p.r)) + padBot;
      setFittedViewBox(stage, minX, minY, maxX, maxY, 440 / 154);
    }
    const fit = () => {
      const card = panel === 'contract-change' && $('interventionCard');
      const height = Math.max(root.offsetHeight, card ? card.offsetHeight + 16 : 0);
      const scale = Math.min(innerWidth/root.offsetWidth, innerHeight/height);
      root.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
    };
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    if (panel === 'contract-change') observer.observe($('interventionCard'));
    window.addEventListener('resize', fit);
    fit();
    return;
  }

  // Wheel events do not bubble through frames. Relay Explorer's existing bridge
  // to the correct slide, including after a view change reloads its document.
  if (parent !== window && (deckSlide === 'p16' || deckSlide === 'p22')) {
    const tool = $('toolModalIframe');
    let expanded = false;
    const syncExpanded = () => tool.contentWindow?.postMessage({type:'pto-p22-state', expanded}, '*');
    const relay = deltaY => parent.postMessage({type:'pto-demo-wheel', slideId:deckSlide, deltaY}, '*');
    tool.addEventListener('load', syncExpanded);
    window.addEventListener('message', event => {
      if (event.source === parent && event.data?.type === 'pto-p22-state') {
        expanded = Boolean(event.data.expanded);
        syncExpanded();
      } else if (event.source === tool.contentWindow && event.data?.type === 'pto-demo-wheel') {
        relay(event.data.deltaY);
      }
    });
    window.addEventListener('wheel', event => {
      if (event.ctrlKey || Math.abs(event.deltaY) < 14) return;
      for (let el = event.target; el && el !== document.body; el = el.parentElement) {
        if (!/(auto|scroll)/.test(getComputedStyle(el).overflowY)) continue;
        if (event.deltaY > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2) return;
      }
      relay(event.deltaY);
    }, { passive:true });
  }
  wireStaticEvents();
  const saved = deckScene ? null : loadSavedViewState();
  const requestedAct = Number(params.get('act'));
  const hasUrlAct = Number.isInteger(requestedAct) && requestedAct >= 1 && requestedAct <= 5;
  const requestedView = params.get('view');
  const validViews = ['canvas', 'diff', 'gate'];
  const restoredView = requestedAct === 1 || (requestedAct === 2 && !requestedView) ? 'canvas' : validViews.includes(requestedView)
    ? requestedView
    : (saved && validViews.includes(saved.activeView) ? saved.activeView : 'canvas');
  let bootAct = hasUrlAct
    ? requestedAct - 1
    : (saved && Number.isInteger(saved.act) && saved.act >= 0 && saved.act <= 4 ? saved.act : 0);
  if (bootAct === 0 && restoredView !== 'canvas') bootAct = 4;
  if (saved && (saved.theme === 'dark' || saved.theme === 'light')) state.theme = saved.theme;
  if (saved?.skin === 'soft-gradient') state.skin = saved.skin;
  document.documentElement.dataset.skin = state.skin;
  $('skinPicker').querySelectorAll('input').forEach(input => {
    input.checked = input.value === state[input.name];
  });
  if (saved && saved.canvasScheme) state.canvasScheme = saved.canvasScheme;
  const round = bootAct === 1 ? Number(params.get('round')) : 0;
  const directRound = round === 2 || round === 3 ? round : 0;
  if (deckScene) state.canvasScheme = 'landscape';
  loadActSnapshot(bootAct, {
    defaultView: restoredView, round: directRound,
    showPlateau: deckScene === 'assignment'
  });
  if (atPrecisionStop() && params.get('precisionDisposition') === 'rollback-2') {
    showPrecisionFeedback();
    state.auditEvents.push({ts:'独立工具返回',kind:'human',title:'#4 精度调查已处置 → #2',detail:'precision-seed-43-full-v2 同输入演算修复恢复；保留 Ring 与 qk_exp_bf16，未复测性能。'});
  }
  if (saved && Array.isArray(saved.diffRunIds) && saved.diffRunIds.length >= 2) {
    state.diffRunIds = saved.diffRunIds;
    if (saved.diffBaseline && saved.diffRunIds.includes(saved.diffBaseline)) state.diffBaseline = saved.diffBaseline;
  }
  renderAll();

  // Use the workbench's own deep dives, including its view switcher and #4 result handler.
  if (deckScene === 'assignment') {
    openSingleToolModal('compute-explorer', state.runs.find(run => run.id === '#9'), {focusView:'assignment'});
  } else if (deckScene === 'precision') {
    const fullView = params.get('fullExplorer');
    if (['graph','assignment','pipeline'].includes(fullView)) {
      const context = JSON.stringify(precisionContext(state, state.runs.find(run => run.id === '#4')));
      const frame = $('toolModalIframe');
      frame.dataset.storyContext = context;
      $('toolModalTopbar').style.display = 'none';
      $('toolModalBackdrop').hidden = false;
      frame.hidden = false;
      frame.src = `../../Design/PyPTO-Compute-Explorer-UI/csa.html?view=${fullView}&v=186&storyUI=v2-redesign&storyContext=${encodeURIComponent(context)}`;
    } else {
      openPrecision();
    }
  }
})();

})();
