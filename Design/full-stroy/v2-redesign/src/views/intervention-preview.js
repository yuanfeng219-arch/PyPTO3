// Historical decisions share the existing card and its action handlers. Only
// canvas anchors use a non-modal surface; audit and pending decisions stay separate.
export function createInterventionPreview({card,render,close}) {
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
