'use strict';
// Same-origin decks, paired by presentation page (hidden slides are excluded).
const $ = selector => document.querySelector(selector);
const decks = ['before','after'].map(id => ({
  id, frame: $('#' + id + ' iframe'), view: $('#' + id + ' .viewport')
}));
const query = new URLSearchParams(location.search);
let theme = query.get('theme') === 'light' ? 'light' : 'dark';
let mode = ['before','after'].includes(query.get('mode')) ? query.get('mode') : 'split';
let current = Number(location.hash.slice(2)) || 1;
let total = 0, zoom = 1, holding = false;
const pad = n => String(n).padStart(2,'0');
function save() {
  const url = new URL(location.href);
  url.searchParams.set('theme',theme);
  url.searchParams.set('mode',mode);
  url.hash = 'p'+current;
  history.replaceState(null,'',url);
  $('#back').href = 'ux-review.html?theme='+theme+url.hash;
}
function paint() {
  document.documentElement.dataset.theme = theme;
  $('#theme').textContent = theme === 'dark' ? '浅色' : '深色';
  for (const d of decks) {
    if (d.doc) d.doc.documentElement.dataset.theme = theme;
  }
  save();
}
// A constant viewport also keeps interactive prototypes at the same breakpoint.
function fit() {
  for (const {frame,view} of decks) {
    const scale = Math.min(view.clientWidth/1440,view.clientHeight/810)*zoom;
    view.parentElement.style.setProperty('--gap',Math.max(0,(view.clientHeight-810*scale)/2)+'px');
    view.parentElement.style.setProperty('--indent',Math.max(0,(view.clientWidth-1440*scale)/2)+'px');
    frame.style.transform = 'scale('+scale+')';
    frame.parentElement.style.width = 1440*scale+'px';
    frame.parentElement.style.height = 810*scale+'px';
  }
}
function layout() {
  $('main').classList.toggle('peek',holding && mode==='split');
  const shown = holding && mode!=='split' ? (mode==='before'?'after':'before') : mode;
  $('main').dataset.mode = shown;
  for (const button of document.querySelectorAll('#layout button'))
    button.setAttribute('aria-pressed',button.dataset.mode===shown);
  for (const d of decks) {
    $('#'+d.id+' button').textContent = shown==='split'?'放大 ↗':'恢复并排';
  }
  $('#tip').textContent = mode==='split' ? '← → 翻页　·　按住空格交换位置，松开返回' : '← → 翻页　·　按住空格查看'+(mode==='before'?'优化版':'原稿')+'，松开返回';
  fit();
  save();
}
function resize(factor) {
  zoom = Math.min(4,Math.max(1,factor));
  $('#minus').disabled = zoom<=1;
  $('#plus').disabled = zoom>=4;
  $('#reset').textContent = zoom===1?'适应':Math.round(zoom*100)+'%';
  fit();
  for (const {view} of decks) {
    view.scrollLeft = (view.scrollWidth-view.clientWidth)/2;
    view.scrollTop = (view.scrollHeight-view.clientHeight)/2;
  }
}
function go(n) {
  if (!total) return;
  current = Math.max(1,Math.min(total,Math.trunc(n)||current));
  for (const d of decks) {
    const win = d.frame.contentWindow;
    const hash = '#p'+current;
    if (win.location.hash!==hash) win.location.replace(new URL(hash,win.location.href).href);
  }
  $('#page').value = pad(current);
  $('#prev').disabled = current===1;
  $('#next').disabled = current===total;
  $('#title').textContent = decks[1].slides[current-1].dataset.title;
  $('nav [aria-current]')?.removeAttribute('aria-current');
  const active = $('nav').children[current-1];
  active.setAttribute('aria-current','page');
  active.scrollIntoView({block:'nearest',inline:'nearest'});
  save();
}
function keys(e) {
  if (e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,textarea,select,[contenteditable=true]')) return;
  if (e.target.ownerDocument?.querySelector('dialog[open]')) return;
  if (e.key===' ' && e.target.closest?.('button,a,summary') && e.target.ownerDocument!==document) return;
  const key = e.key.toLowerCase();
  if (['arrowleft','arrowright','pageup','pagedown',' ','t','f','d','home','end'].includes(key)) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (key===' ') {
      if (!holding) {holding=true; layout()}
    } else if (key==='arrowleft'||key==='pageup') go(current-1);
    else if (key==='arrowright'||key==='pagedown') go(current+1);
    else if (key==='home') go(1);
    else if (key==='end') go(total);
    else if (!e.repeat) $('#'+({t:'theme',f:'full',d:'back'})[key]).click();
  } else if (['g','n'].includes(key) && e.currentTarget!==window) {
    e.stopImmediatePropagation();
  }
}
function release() {
  if (holding) {holding=false; layout()}
}
function bind(w) {
  w.addEventListener('keydown',keys,true);
  w.addEventListener('keyup',e=>{if(e.key===' ')release()},true);
  w.addEventListener('blur',release);
}
bind(window);
window.addEventListener('hashchange',()=>go(Number(location.hash.slice(2))));
$('#prev').onclick = ()=>go(current-1);
$('#next').onclick = ()=>go(current+1);
$('#page').onfocus = e=>e.target.select();
$('#page').onchange = e=>go(Number(e.target.value));
$('#page').onkeydown = e=>{
  if(e.key==='Enter') e.target.blur();
  if(e.key==='Escape') {e.target.value=pad(current); e.target.blur()}
};
$('#theme').onclick = ()=>{theme=theme==='dark'?'light':'dark';paint()};
$('#full').onclick = ()=>document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
document.onfullscreenchange = ()=>$('#full').textContent=document.fullscreenElement?'退出全屏':'全屏';
$('#minus').onclick = ()=>resize(zoom-.25);
$('#plus').onclick = ()=>resize(zoom+.25);
$('#reset').onclick = ()=>resize(1);
for (const button of document.querySelectorAll('#layout button')) {
  button.onclick = ()=>{mode=button.dataset.mode;layout()};
}
for (const d of decks) {
  $('#'+d.id+' button').onclick = ()=>{mode=mode===d.id?'split':d.id;layout()};
  new ResizeObserver(fit).observe(d.view);
  d.view.onscroll = ()=>{
    const other=decks.find(v=>v!==d).view;
    if(Math.abs(other.scrollLeft-d.view.scrollLeft)>1)other.scrollLeft=d.view.scrollLeft;
    if(Math.abs(other.scrollTop-d.view.scrollTop)>1)other.scrollTop=d.view.scrollTop;
  };
}
function load(d) {
  return new Promise((resolve,reject)=>{
    d.frame.onload=()=>{
      const doc=d.doc=d.frame.contentDocument;
      d.slides=[...doc.querySelectorAll('#deckStage > .slide-wrap:not([data-presentation="hidden"])')];
      if (!d.slides.length) return reject(new Error('未能载入 '+d.id+'.html，请检查预览服务'));
      const style=doc.createElement('style');
      style.textContent=`.topbar,.dock {display:none!important}
html[data-view="slide"] .slide-wrap:not(.is-current):has(#iframe-layer-stack-inline[src],#iframe-lane[src],#iframe-p19-stage[src]) {
  display:flex;position:absolute;visibility:hidden;pointer-events:none
}`;
      doc.head.append(style);
      doc.documentElement.dataset.theme=theme;
      bind(d.frame.contentWindow);
      // Internal chapter buttons update the counter with replaceState, without a hashchange event.
      new MutationObserver(()=>{
        const n=d.slides.findIndex(s=>s.classList.contains('is-current'))+1;
        if (n && n!==current && d.frame.contentWindow.location.hash==='#p'+n) go(n);
      }).observe(doc.getElementById('slideCounter'),{childList:true});
      resolve();
    };
    d.frame.src=(d.id==='before'?'PyPTO_可观测UX体验设计汇报_新版.html':'ux-review.html')+'?theme='+theme+'#p'+current;
  });
}
layout();paint();resize(1);
Promise.all(decks.map(load)).then(()=>{
  const [a,b]=decks.map(d=>d.slides);
  if(a.length!==b.length || a.some((s,i)=>s.dataset.title!==b[i].dataset.title))
    throw new Error('两版页序不一致，请先核对可见页标题');
  total=b.length;
  $('#total').textContent=total;
  b.forEach((s,i)=>{
    const item=document.createElement('button');
    item.textContent=pad(i+1);
    item.title=s.dataset.title;
    if(i&&s.dataset.chapter!==b[i-1].dataset.chapter)item.className='start';
    item.onclick=()=>go(i+1);
    $('nav').append(item);
  });
  go(current);
}).catch(err=>$('#title').textContent=err.message);

