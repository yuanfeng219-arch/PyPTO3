/* PyPTO observability deck helpers. Content belongs to the HTML; tools belong here. */
(() => {
  'use strict';
  if(document.documentElement.classList.contains('ppto-assist-enabled'))return;
  const stageRoot=document.getElementById('deckStage');
  if(!stageRoot||!stageRoot.querySelector(':scope > .slide-wrap'))return;
  const sourceTemplate=document.documentElement.cloneNode(true);
  function canonicalSource(element){
    const clone=element.cloneNode(true);
    clone.querySelectorAll('[data-ppto-assist-entry],[data-ppto-assist-state],[data-ppto-assist-ui]').forEach(n=>n.remove());
    clone.querySelectorAll('#deckStage > .slide-wrap').forEach(n=>n.classList.remove('is-current'));
    return clone.outerHTML;
  }
  const contentRevision=canonicalSource(sourceTemplate);
  document.documentElement.classList.add('ppto-assist-enabled');stageRoot.classList.add('ppto-assist-content');
  const shell=document.createElement('template');
  shell.innerHTML="  <!-- Reference deck shell: one footer, no top overlay or duplicate navigation. -->\n  <footer data-ppto-assist-ui=\"\" id=\"ppto-assist-deck-nav\" class=\"ppto-assist-deck-footer\" aria-label=\"演示控制\">\n    <div class=\"ppto-assist-local-nav\" role=\"group\" aria-label=\"页内导航\">\n      <span id=\"ppto-assist-deck-current-chapter\" class=\"ppto-assist-chapter-label\"></span>\n      <div class=\"ppto-assist-local-actions\"><button id=\"ppto-assist-deckBack\" type=\"button\" title=\"当前页上一步\">上一段</button><span id=\"ppto-assist-deckStep\"></span><button id=\"ppto-assist-deckForward\" type=\"button\" title=\"当前页下一步\">下一段</button><button id=\"ppto-assist-deckReplay\" type=\"button\">重置</button><div id=\"ppto-assist-deckEditActions\" class=\"ppto-assist-control-group\"></div></div>\n    </div>\n    <div class=\"ppto-assist-control-bar\">\n      <div id=\"ppto-assist-deckTools\" class=\"ppto-assist-control-group ppto-assist-deck-editor-controls\"><button id=\"ppto-assist-deckPresenter\" type=\"button\" title=\"演讲者模式（P）\">演讲者模式</button><button id=\"ppto-assist-deckEdit\" type=\"button\" title=\"开启编辑模式\" aria-pressed=\"false\">编辑</button><button id=\"ppto-assist-deckSave\" type=\"button\" hidden>保存原文件</button><details id=\"ppto-assist-deckMore\" class=\"ppto-assist-deck-menu\"><summary>更多</summary><div class=\"ppto-assist-deck-menu-panel\"><strong>章节导航</strong><nav class=\"ppto-assist-chapter-nav\" id=\"ppto-assist-chapterNav\" aria-label=\"章节导航\"></nav><hr><button id=\"ppto-assist-draftRestore\" type=\"button\" hidden>恢复同版本草稿</button><button id=\"ppto-assist-draftDownload\" type=\"button\" hidden>下载隔离草稿</button><button id=\"ppto-assist-btnNotes\" type=\"button\" title=\"讲稿（N）\">讲稿</button><button id=\"ppto-assist-btnView\" type=\"button\">长文审阅</button><button id=\"ppto-assist-btnFullscreen\" type=\"button\" title=\"全屏（F）\">全屏</button><button id=\"ppto-assist-btnTheme\" type=\"button\">深色</button><button id=\"ppto-assist-deckLaser\" type=\"button\" title=\"激光笔（L）\">激光笔</button><button id=\"ppto-assist-deckExport\" type=\"button\">导出 HTML</button><button id=\"ppto-assist-deckPdf\" type=\"button\">打印 / PDF</button><button id=\"ppto-assist-deckHelpBtn\" type=\"button\">快捷键 ?</button></div></details><span id=\"ppto-assist-deckStatus\" role=\"status\" aria-live=\"polite\"></span></div>\n      <div class=\"ppto-assist-global-nav ppto-assist-control-group\" role=\"navigation\" aria-label=\"幻灯片定位\"><div id=\"ppto-assist-deck-page-dots\" class=\"ppto-assist-deck-page-dots\"></div><button id=\"ppto-assist-btnOverview\" type=\"button\" title=\"看片台（G）\" aria-controls=\"ppto-assist-overviewModal\" aria-expanded=\"false\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" aria-hidden=\"true\"><rect x=\"1.5\" y=\"2.5\" width=\"5\" height=\"4\"/><rect x=\"9.5\" y=\"2.5\" width=\"5\" height=\"4\"/><rect x=\"1.5\" y=\"9.5\" width=\"5\" height=\"4\"/><rect x=\"9.5\" y=\"9.5\" width=\"5\" height=\"4\"/></svg>看片台</button></div>\n      <div class=\"ppto-assist-control-group\"><button id=\"ppto-assist-btnPrev\" type=\"button\" title=\"上一页（←）\" aria-label=\"上一页\">←</button><button id=\"ppto-assist-btnNext\" type=\"button\" title=\"下一页（→）\" aria-label=\"下一页\">→</button><output id=\"ppto-assist-dockCounter\" aria-live=\"polite\"></output><span id=\"ppto-assist-slideCounter\" hidden></span></div>\n    </div>\n  </footer>\n  <section data-ppto-assist-ui=\"\" class=\"ppto-assist-overview\" id=\"ppto-assist-overviewModal\" role=\"dialog\" aria-modal=\"true\" aria-label=\"看片台\" aria-hidden=\"true\">\n    <header class=\"ppto-assist-overview-head\"><h2>Slide Overview</h2><span id=\"ppto-assist-light-table-count\"></span><button id=\"ppto-assist-btnCloseOverview\" type=\"button\" title=\"返回演讲（Esc）\">返回演讲</button></header>\n    <div id=\"ppto-assist-light-table-scroll\"><div class=\"ppto-assist-overview-grid\" id=\"ppto-assist-overviewGrid\"></div></div>\n  </section>\n\n";
  document.body.append(shell.content);
  let deckApi;
    (() => {
      const html = document.documentElement;
      let slides = Array.from(document.querySelectorAll('#deckStage > .slide-wrap'));
      const isHiddenSlide = (slide) => slide?.dataset.presentation === 'hidden';
      function nearestVisibleIndex(index, prefer = 1) {
        let i = Math.max(0, Math.min(slides.length - 1, index));
        if (!isHiddenSlide(slides[i])) return i;
        const start = i;
        for (let step = 1; step < slides.length; step++) {
          const f = start + step * prefer;
          if (f >= 0 && f < slides.length && !isHiddenSlide(slides[f])) return f;
          const b = start - step * prefer;
          if (b >= 0 && b < slides.length && !isHiddenSlide(slides[b])) return b;
        }
        return 0;
      }
      function stepVisibleIndex(from, direction) {
        let i = from + direction;
        while (i >= 0 && i < slides.length && isHiddenSlide(slides[i])) i += direction;
        return (i >= 0 && i < slides.length) ? i : from;
      }
      function firstVisibleIndex() {
        for (let i = 0; i < slides.length; i++) if (!isHiddenSlide(slides[i])) return i;
        return 0;
      }
      function lastVisibleIndex() {
        for (let i = slides.length - 1; i >= 0; i--) if (!isHiddenSlide(slides[i])) return i;
        return slides.length - 1;
      }
      const chapterNames = {
        '0': '封面', 'toc': '目录', '1': '01 战略与痛点', '2': '02 顶层架构',
        '3': '03 三层穿透', '4': '04 旗舰实战', '4b': '基础工具串联 · Compute Explorer',
        '5': '05 全栈底座', '6': '06 体系落地协同'
      };
      const chapterNav = document.getElementById('ppto-assist-chapterNav');
      const chapterSeen = new Set();
      slides.forEach((slide,index)=>{
        const chapter=slide.dataset.chapter || 'page-'+index;if(chapterSeen.has(chapter))return;if(isHiddenSlide(slide))return;chapterSeen.add(chapter);
        const button=document.createElement('button');button.type='button';button.className='ppto-assist-chap-btn';button.dataset.goto=String(index);
        button.textContent=chapterNames[chapter] || slide.querySelector('.s-kicker')?.textContent.trim() || slide.dataset.title || '第 '+(index+1)+' 页';chapterNav.append(button);
      });
      const chapBtns = Array.from(chapterNav.querySelectorAll('.ppto-assist-chap-btn'));
      const counterTop = document.getElementById('ppto-assist-slideCounter');
      const counterDock = document.getElementById('ppto-assist-dockCounter');
      const btnPrev = document.getElementById('ppto-assist-btnPrev');
      const btnNext = document.getElementById('ppto-assist-btnNext');
      const btnView = document.getElementById('ppto-assist-btnView');
      const btnNotes = document.getElementById('ppto-assist-btnNotes');
      const btnTheme = document.getElementById('ppto-assist-btnTheme');
      const btnFullscreen = document.getElementById('ppto-assist-btnFullscreen');
      
      
      const btnOverview = document.getElementById('ppto-assist-btnOverview');
      const btnCloseOverview = document.getElementById('ppto-assist-btnCloseOverview');
      const overviewModal = document.getElementById('ppto-assist-overviewModal');
      const overviewGrid = document.getElementById('ppto-assist-overviewGrid');

      const BASE_W = 1440;
      const BASE_H = 810;



      function scaleIframes() {
        stageRoot.querySelectorAll('.proto-viewport').forEach((vp) => {
          const iframe = vp.querySelector('.proto-iframe');
          if (!iframe) return;
          const w = vp.clientWidth || 1320;
          const h = vp.clientHeight || 520;
          const sx = w / 1600;
          const sy = h / 960;
          const s = Math.min(sx, sy);
          iframe.style.width = Math.round(w / s) + 'px';
          iframe.style.height = Math.round(h / s) + 'px';
          iframe.style.transform = `scale(${s})`;
        });
      }

      function updateScale() {
        const speaker = document.documentElement.classList.contains('ppto-assist-deck-speaker');
        const canvas = document.getElementById('deckStage');
        const width = html.dataset.view === 'slide' ? canvas.clientWidth : window.innerWidth;
        const height = html.dataset.view === 'slide' ? canvas.clientHeight : window.innerHeight;
        const scale = Math.min(width / BASE_W, height / BASE_H);
        html.style.setProperty('--slide-scale', String(scale));
        scaleIframes();
      }
      updateScale();
      window.addEventListener('resize', updateScale);

      // Lazy-load live prototype iframes only when their slide is shown (or in scroll view)
      function ensureIframes(scopeEl) {
        scopeEl.querySelectorAll('iframe[data-src]').forEach((f) => {
          if (!f.getAttribute('src')) f.setAttribute('src', f.dataset.src);
        });
        setTimeout(scaleIframes, 30);
      }

      // Delegate prototype and gallery actions so draft restore and undo retain interaction.
      document.getElementById('deckStage').addEventListener('click', (e) => {
        const button = e.target.closest('[data-iframe-target]');
        if (button) {
          const frame = document.getElementById(button.dataset.iframeTarget);
          if (frame) frame.setAttribute('src', button.dataset.iframeSrc);
        }
        const thumb = e.target.closest('#v2Gallery .shot-thumb');
        if (thumb) {
          const image = document.getElementById('v2MainImg');
          const caption = document.getElementById('v2MainCap');
          const oldSrc = image.getAttribute('src'), oldCaption = caption.textContent;
          image.setAttribute('src', thumb.dataset.shot); caption.textContent = thumb.dataset.cap;
          thumb.dataset.shot = oldSrc; thumb.dataset.cap = oldCaption;
          thumb.querySelector('img').setAttribute('src', oldSrc);
          thumb.querySelector('span').textContent = oldCaption.split('·')[0].trim();
        }
        const agenda = e.target.closest('.agenda-card[data-goto]');
        if (agenda) go(Number(agenda.dataset.goto), true);
      });

      let current = 0;
      const pad = (n) => String(n).padStart(2, '0');

      function renderOverview() { deckApi?.renderOverview?.(); }

      function go(idx, scrollInto = false) {
        current = nearestVisibleIndex(idx, 1);
        slides.forEach((s, i) => s.classList.toggle('is-current', i === current));
        ensureIframes(slides[current]);
        const text = `${pad(current + 1)} / ${pad(slides.length)}`;
        counterTop.textContent = text;
        counterDock.textContent = text;
        btnPrev.disabled = stepVisibleIndex(current, -1) === current;
        btnNext.disabled = stepVisibleIndex(current, 1) === current;

        const ch = slides[current].dataset.chapter;
        chapBtns.forEach((b) => {
          b.classList.toggle('is-active', slides[Number(b.dataset.goto)]?.dataset.chapter === ch);
        });

        if (html.dataset.view === 'scroll' && scrollInto) {
          slides[current].scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        history.replaceState(null, '', `#p${current + 1}`);
        if (overviewModal.classList.contains('is-open')) renderOverview();
        window.dispatchEvent(new Event('ppto-assist-page-change'));
      }

      btnPrev.addEventListener('click', () => deckApi?.navigate ? deckApi.navigate('prev') : go(stepVisibleIndex(current, -1)));
      btnNext.addEventListener('click', () => deckApi?.navigate ? deckApi.navigate('next') : go(stepVisibleIndex(current, 1)));
      chapBtns.forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.goto), true)));
      btnView.addEventListener('click', () => {
        const next = html.dataset.view === 'slide' ? 'scroll' : 'slide';
        html.dataset.view = next;
        btnView.textContent = next === 'slide' ? '长文审阅' : '放映模式';
        btnView.classList.toggle('ppto-assist-is-on', next === 'scroll');
        if (next === 'scroll') {
          ensureIframes(stageRoot);
          slides[current].scrollIntoView({ behavior: 'auto', block: 'start' });
        }
        setTimeout(updateScale, 40);
      });

      btnNotes.addEventListener('click', () => {
        const on = html.dataset.notes === 'on';
        html.dataset.notes = on ? 'off' : 'on';
        btnNotes.classList.toggle('ppto-assist-is-on', !on);
      });

      btnTheme.addEventListener('click', () => {
        const dark = html.dataset.theme === 'dark';
        html.dataset.theme = dark ? 'light' : 'dark';
        btnTheme.textContent = dark ? '深色' : '浅色';
      });

      function toggleFullscreen() {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
      }
      function syncFs() {
        const isFs = Boolean(document.fullscreenElement);
        btnFullscreen.textContent = isFs ? '退出全屏' : '全屏';

        btnFullscreen.classList.toggle('ppto-assist-is-on', isFs);
        setTimeout(updateScale, 60);
      }
      btnFullscreen.addEventListener('click', toggleFullscreen);


      document.addEventListener('fullscreenchange', syncFs);

      function toggleOverview(force) {
        if (deckApi?.toggleOverview) return deckApi.toggleOverview(force);
        const open = typeof force === 'boolean' ? force : !overviewModal.classList.contains('is-open');
        overviewModal.classList.toggle('is-open', open);
        overviewModal.setAttribute('aria-hidden', String(!open));
        if (open) renderOverview();
      }
      btnOverview.addEventListener('click', () => toggleOverview(true));
      btnCloseOverview.addEventListener('click', () => toggleOverview(false));
      overviewModal.addEventListener('click', (e) => {
        if (e.target === overviewModal) toggleOverview(false);
        const item = e.target.closest('[data-ov]');
        if (item && !item.disabled) { if (deckApi?.selectOverview) deckApi.selectOverview(Number(item.dataset.ov)); else { toggleOverview(false); go(Number(item.dataset.ov), true); } }
      });

      deckApi = {
        get slides() { return slides; }, get current() { return current; }, go,
        isHiddenSlide, nearestVisible: nearestVisibleIndex, stepVisible: stepVisibleIndex,
        firstVisibleIndex, lastVisibleIndex,
        refresh(index = current) {
          slides = Array.from(document.querySelectorAll('#deckStage > .slide-wrap'));
          go(index); updateScale();
        },
        fit: updateScale
      };
      const m = location.hash.match(/^#p(\d+)$/i);
      go(m ? Number(m[1]) - 1 : 0);
    })();

/* Copy edits are stored in the deck HTML. Story renderers still own their markup and state. */
const DeckLocalEditor = (() => {
  const chrome = 'script,style,template,pre,code,input,textarea,select,output,.deck-mast,[data-deck-control-source],.ppto-assist-controls,.transport,.local-navigation,[data-opening-controls]';
  const copy = 'h1,h2,h3,h4,h5,h6,p,li,dt,dd,figcaption,th,td,summary,span,strong,b,em,small,label,div,button,text,tspan,[data-p11-copy]';

  function mountSurface(root, onEdit) {
    const doc = root.ownerDocument;
    const previous = new WeakMap();
    let entries = [];
    let enabled = false;
    let input;
    function textNodes(element) {
      return [...element.childNodes].filter(node => node.nodeType === 3);
    }

    function locator(element) {
      if (element.dataset.p11Copy) return element.dataset.p11Copy;
      const path = [];
      for (let node = element; node !== root; node = node.parentElement) {
        path.unshift([node.localName,[...node.parentElement.children].indexOf(node)]);
      }
      return path;
    }

    function locate(path) {
      if (typeof path === 'string') return [...root.querySelectorAll('[data-p11-copy="' + path + '"]')];
      let element = root;
      for (const [tag,index] of path) {
        element = element.children[index];
        if (element?.localName !== tag) return [];
      }
      return [element];
    }

    function apply() {
      for (const {path,part,original,value} of entries) {
        for (const element of locate(path)) {
          const node = textNodes(element)[part];
          if (!node || node.data === value) continue;
          const last = previous.get(node);
          const source = last?.value === node.data ? last.original : node.data;
          if (source !== original) continue;
          previous.set(node,{original,value});
          node.data = value;
        }
      }
    }

    // Captions may be recreated as the story advances. Attributes and animation frames
    // that only change style do not trigger this observer.
    const observer = new MutationObserver(apply);
    function sync(nextEnabled, edits) {
      enabled = nextEnabled;
      root.classList.toggle('ppto-assist-deck-copy-enabled',enabled);
      if (!enabled) {
        hovered?.classList.remove('ppto-assist-deck-copy-hover');
        hovered = null;
        input?.blur();
      }
      observer.disconnect();
      entries = Object.values(edits);
      apply();
      if (entries.length) observer.observe(root,{subtree:true,childList:true,characterData:true});
    }

    function editable(event) {
      if (!enabled) return;
      const element = event.target.closest?.(copy);
      if (!element || !root.contains(element) || element.closest(chrome) ||
          element.closest('[hidden],[inert]') || !textNodes(element).some(node => node.data.trim())) return;
      if (!element.hasAttribute('data-p11-copy') && element.closest('a,button,[role="button"]')) return;
      return element;
    }

    let hovered;
    root.addEventListener('pointermove',event => {
      const next = editable(event);
      if (next === hovered) return;
      hovered?.classList.remove('ppto-assist-deck-copy-hover');
      hovered = next;
      hovered?.classList.add('ppto-assist-deck-copy-hover');
    });
    root.addEventListener('pointerleave',() => {
      hovered?.classList.remove('ppto-assist-deck-copy-hover');
      hovered = null;
    });

    root.addEventListener('dblclick',event => {
      const element = editable(event);
      if (!element) return;
      const nodes = textNodes(element);
      const caret = doc.caretRangeFromPoint?.(event.clientX,event.clientY)?.startContainer;
      const node = nodes.includes(caret) && caret.data.trim() ? caret : nodes.find(item => item.data.trim());
      const path = locator(element);
      const part = nodes.indexOf(node);
      event.preventDefault();
      event.stopPropagation();
      const bounds = doc.createRange();
      bounds.selectNode(node);
      const textRect = bounds.getBoundingClientRect();
      const rect = textRect.width ? textRect : element.getBoundingClientRect();
      const computed = doc.defaultView.getComputedStyle(element);
      const field = doc.createElement('input');
      field.type = 'text';
      field.className = 'ppto-assist-deck-copy-input';field.dataset.pptoAssistUi='';
      field.setAttribute('aria-label','编辑文字');
      const before = node.data;
      const last = previous.get(node);
      const original = last?.value === before ? last.original : before;
      field.value = before.trim();
      const width = Math.min(Math.max(180,rect.width + 18),doc.documentElement.clientWidth - 16);
      Object.assign(field.style,{
        left:Math.max(8,Math.min(rect.left - 4,doc.documentElement.clientWidth - width - 8))+'px',
        top:Math.max(0,rect.top - 3)+'px',width:width+'px',height:Math.max(26,rect.height + 6)+'px',
        fontFamily:computed.fontFamily,fontSize:Math.max(13,rect.height * .75)+'px',
      });
      function finish(commit) {
        if (input !== field) return;
        input = null;
        const content = field.value.trim();
        field.remove();
        if (!commit || !content || content === before.trim()) return;
        const value = before.match(/^\s*/)[0] + content + before.match(/\s*$/)[0];
        onEdit({path,part,original,value});
      }
      field.addEventListener('blur',() => finish(true));
      field.addEventListener('keydown',event => {
        event.stopPropagation();
        if (event.isComposing || event.keyCode === 229) return;
        if (!['Enter','Escape'].includes(event.key) &&
            !((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's')) return;
        event.preventDefault();
        finish(event.key !== 'Escape');
      });
      doc.body.append(field);
      input = field;
      field.focus({preventScroll:true});
      field.select();
    },true);
    return {sync};
  }

  return {mountSurface};
})();

/* === 可编辑演示运行时：不改动原有内容网格，文字与布局分别编辑 === */
(() => {
  'use strict';
  const api = deckApi;
  const root = document.documentElement, stage = document.getElementById('deckStage');
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const speaker = params.get('deckRole') === 'presenter' && !!window.opener;
  const session = params.get('session') || (crypto.randomUUID?.() || String(Date.now()));
  const draftKey = 'ppto-deck-assist:v2:' + location.pathname;
  let editing = false, layout = false, selection = [], step = 0, popup = null;
  let pageEntry = 'start';
  let applying = false, dirty = false, saveHandle = null, savedFileText = null, busy = false;
  let changeVersion=0;
  let undo = [], redo = [], pendingInput = null, drag = null, timerStart = Date.now();
  let draftAvailable = true, storageConflict = false;
  const sourceRevision=contentRevision;
  const fingerprint = text => { let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return (h>>>0).toString(16); };
  let sourceConflict=false,availableDraft=null;
  let noteDrafts = {};
  try { noteDrafts = JSON.parse($('ppto-assist-deck-persisted-state')?.textContent || '{}').notes || {}; } catch {}
  const tools = $('ppto-assist-deckTools');
  $('ppto-assist-deckEditActions').innerHTML='<button id="ppto-assist-deckLayout" hidden>调整布局</button><button id="ppto-assist-deckUndo" hidden>撤销</button><button id="ppto-assist-deckRedo" hidden>重做</button><button id="ppto-assist-deckAdd" hidden>添加文字</button><button id="ppto-assist-deckDone" hidden>完成</button>';
  const help = document.createElement('div'); help.id = 'ppto-assist-deckHelp'; help.dataset.pptoAssistUi = ''; help.hidden = true; help.setAttribute('role','dialog'); help.setAttribute('aria-modal','true'); help.setAttribute('aria-label','操作说明');
  help.innerHTML = `<button id="ppto-assist-deckHelpClose" class="ppto-assist-ctrl-btn">关闭 (Esc)</button><h3>演示与编辑</h3><p>← / →：直接上一页 / 下一页，完整显示内容；PageUp / PageDown：上一页 / 下一页；↑ / ↓：上一步 / 下一步，页首回到上一页末步，末步后进入下一页；整页显示的页面直接翻页；Space：下一步，末步后翻页；Home / End：首尾页；R：重播当前页。</p><p>G：看片台（四个方向键选择缩略图、Enter 跳转、Esc 返回；看片台中不推进动画步骤）；P：演讲者窗口；F：全屏；L：激光笔；N：原有讲稿；E：编辑；?：本说明。</p><p>编辑时双击文字输入，Enter 确认，Esc 取消，点击空白确认。调整布局后拖动内容块，Ctrl / Cmd + 点击多选，拖右下角调整大小。Ctrl / Cmd + Z 撤销，Ctrl / Cmd + Shift + Z 或 Ctrl / Cmd + Y 重做。</p><p>关联原文件按钮或 Ctrl / Cmd + S 保存浏览器草稿，并在支持的浏览器中选择 HTML 文件写入；其他浏览器下载更新文件。导出 HTML 保留修改和讲稿，并通过相对路径加载独立辅助文件、原型与截图；请放在原目录打开，移动时需一同保留资源目录结构。打印 / PDF 导出全部页面的完整步骤。</p><p>滚轮逐步推进，编辑和看片台中不接管滚轮。原型内的键盘由原型处理，点击页面空白后可继续控制汇报。</p>`;
  document.body.append(help);
  const panel = document.createElement('aside'); panel.id = 'ppto-assist-speakerPanel'; panel.dataset.pptoAssistUi = ''; panel.hidden = !speaker;
  panel.innerHTML = `<header id="ppto-assist-speakerToolbar"><strong>演讲者模式</strong><span id="ppto-assist-speakerSync" role="status">观众屏未连接</span><span id="ppto-assist-speakerTimer" aria-label="演讲计时">00:00</span><button id="ppto-assist-speakerReset">计时归零</button><button id="ppto-assist-speakerAudience">切到观众屏</button><button id="ppto-assist-speakerImport">导入演讲词</button><input id="ppto-assist-speakerNotesFile" type="file" accept=".json,application/json" hidden><button id="ppto-assist-speakerExport">下载演讲词备份</button><button id="ppto-assist-speakerExit">退出演讲者模式</button></header><span id="ppto-assist-speakerTitle"></span><div id="ppto-assist-speakerSide"><span id="ppto-assist-speakerNextLabel"></span><div id="ppto-assist-speakerNext"></div><label for="ppto-assist-speakerNotes">本页演讲词</label><textarea id="ppto-assist-speakerNotes" aria-describedby="ppto-assist-speakerSaveStatus"></textarea><span id="ppto-assist-speakerSaveStatus">演讲词保存在当前浏览器，由观众屏保存或导出 HTML</span></div>`;
  document.body.append(panel);
  function status(message) { $('ppto-assist-deckStatus').textContent = message; }
  function slides() { return api.slides; }
  function active() { return slides()[api.current]; }
  function cleanStage() {
    const clone=stage.cloneNode(true);
    clone.querySelectorAll('[data-ppto-assist-ui]').forEach(n=>n.remove());
    clone.querySelectorAll('*').forEach(n=>{
      if(n.dataset.pptoAssistGeneratedId!==undefined)n.removeAttribute('id');
      if(n.dataset.pptoAssistOriginalFlags){const flags=JSON.parse(n.dataset.pptoAssistOriginalFlags);for(const attr of ['inert','aria-hidden']){if(flags[attr]===null)n.removeAttribute(attr);else n.setAttribute(attr,flags[attr]);}}
      for(const attr of [...n.attributes])if(attr.name.startsWith('data-ppto-assist-'))n.removeAttribute(attr.name);
      for(const cls of [...n.classList])if(cls.startsWith('ppto-assist-'))n.classList.remove(cls);
      if(n.matches('.slide-wrap'))n.classList.remove('is-current');
    });
    const originals=[...sourceTemplate.querySelectorAll('#deckStage iframe[data-src]')];
    clone.querySelectorAll('iframe[data-src]').forEach((frame,index)=>{
      const original=(frame.id?originals.find(n=>n.id===frame.id):null)||originals[index];
      if(!original)return;
      for(const attr of ['src','style']){const value=original.getAttribute(attr);if(value===null)frame.removeAttribute(attr);else frame.setAttribute(attr,value);}
    });
    return clone.innerHTML;
  }
  function snapshot() { return {html:cleanStage(),notes:{...noteDrafts},page:api.current}; }
  function checkpoint() { commitText(); undo.push(snapshot()); if(undo.length>60)undo.shift(); redo=[]; updateButtons(); }
  function writeDraft() {
    if(speaker || !draftAvailable || storageConflict)return;
    try { localStorage.setItem(draftKey,JSON.stringify({...snapshot(),sourceRevision})); }
    catch { draftAvailable=false;status('浏览器草稿不可用，请导出 HTML 保存'); }
  }
  function changed() { changeVersion++;dirty=true;writeDraft();updateButtons();publish(true);if(saveHandle&&!busy)void save(); }
  function restore(state) { selection=[];stage.innerHTML=state.html;noteDrafts={...state.notes};api.refresh(state.page);prepare();step=0;renderSteps();changed(); }
  function commitText() {
    if(pendingInput){if(cleanStage()!==pendingInput.html){undo.push(pendingInput);redo=[];pendingInput=null;changed();}else pendingInput=null;}
  }
  function updateButtons() {
    ['ppto-assist-deckLayout','ppto-assist-deckUndo','ppto-assist-deckRedo','ppto-assist-deckAdd','ppto-assist-deckDone'].forEach(id=>$(id).hidden=!editing);
    $('ppto-assist-deckSave').hidden=speaker||Boolean(saveHandle);$('ppto-assist-deckSave').textContent=window.showSaveFilePicker?'关联原文件':'保存 HTML';
    $('ppto-assist-deckEdit').setAttribute('aria-pressed',String(editing));$('ppto-assist-deckLayout').setAttribute('aria-pressed',String(layout));
    $('ppto-assist-deckUndo').disabled=!undo.length;$('ppto-assist-deckRedo').disabled=!redo.length;
  }
  function setEdit(on) {
    if(speaker)return; commitText();editing=on;layout=false;clearSelection();root.classList.toggle('ppto-assist-deck-editing',on);root.classList.remove('ppto-assist-deck-layout');
    copyEditor.sync(on,{});
    if(on){laserOff();if(root.dataset.view!=='slide')$('ppto-assist-btnView').click();}updateButtons();renderSteps();
    status(on?'双击文字编辑，Enter 确认':dirty?'有修改，请保存或导出':'');
  }
  /* === 保留原始结构：文字槽与可移动语义块 === */
  function prepare() {
    slides().forEach((wrap,i)=>{
      if(!wrap.id){wrap.id='ppto-page-'+fingerprint(wrap.dataset.title||String(i))+'-'+i;wrap.dataset.pptoAssistGeneratedId='';}
      wrap.querySelectorAll('h1,h2,h3,h4,h5,p,li,dt,dd,figcaption,th,td,span,strong,b,em,small,label,div,a,code,text,tspan').forEach(n=>{
        if(!n.closest('script,style,svg,button,.notes-label') && [...n.childNodes].some(c=>c.nodeType===3&&c.data.trim()))n.dataset.pptoAssistSlot='';
      });
      const article=wrap.querySelector('article');
      const body=article.querySelector('.s-body') || article.querySelector('.cover-layout');
      const groups=body?[...body.children]:[];
      let blocks=[];
      groups.forEach(g=>{const kids=[...g.children].filter(n=>!n.matches('script,style'));if(kids.length>=2 && kids.length<=6 && !g.matches('svg,.proto-viewport,.proto-frame,.shot-gallery'))blocks.push(...kids);else blocks.push(g);});
      blocks=blocks.filter(n=>!n.closest('svg')&&!n.matches('svg path,defs'));
      blocks.forEach((n,j)=>{n.dataset.pptoAssistObject='';n.dataset.pptoAssistOid ||= wrap.id+'-object-'+j;});
      const contentGroups=groups.filter(n=>!n.matches('style,script'));
      // A single content block (and the cover) is a complete page, not an entrance step.
      const steps=body?.matches('.cover-layout')||contentGroups.length<2?[]:contentGroups;
      wrap.querySelectorAll('[data-ppto-assist-step]').forEach(n=>{setStepHidden(n,false);delete n.dataset.pptoAssistStep;});
      // Reveal semantic blocks in their authored order; hide without changing layout geometry.
      steps.forEach((n,j)=>{n.dataset.pptoAssistOriginalFlags ||= JSON.stringify({'inert':n.getAttribute('inert'),'aria-hidden':n.getAttribute('aria-hidden')});n.dataset.pptoAssistStep=String(j+1);});
    });
  }
  function maxStep(){return active()?.querySelectorAll('[data-ppto-assist-step]').length||0;}
  function setStepHidden(node,hidden){
    node.classList.toggle('ppto-assist-step-hidden',hidden);
    const flags=JSON.parse(node.dataset.pptoAssistOriginalFlags||'{"inert":null,"aria-hidden":null}');
    for(const attr of ['inert','aria-hidden']){const value=hidden?(attr==='inert'?'':'true'):flags[attr];if(value===null)node.removeAttribute(attr);else node.setAttribute(attr,value);}
  }
  function renderSteps(instant=false){
    const wrap=active();
    if(instant)wrap?.classList.add('ppto-assist-step-instant');
    step=Math.max(0,Math.min(maxStep(),step));
    if(editing||root.dataset.view!=='slide')stage.querySelectorAll('[data-ppto-assist-step]').forEach(n=>setStepHidden(n,false));
    active()?.querySelectorAll('[data-ppto-assist-step]').forEach(n=>{const hidden=!editing&&root.dataset.view==='slide'&&Number(n.dataset.pptoAssistStep)>step;setStepHidden(n,hidden);});
    $('ppto-assist-deckStep').textContent=maxStep()?`步骤 ${step} / ${maxStep()}`:'整页显示';
    updateShell();if(speaker)updateSpeaker();
    if(instant&&wrap){void wrap.offsetWidth;wrap.classList.remove('ppto-assist-step-instant');}
  }
  function goWithSteps(index,entry){
    if(index<0||index>=slides().length)return;
    pageEntry=entry;
    try{api.go(index,true);}finally{pageEntry='start';}
  }
  function action(kind){
    if(speaker){send(opener,'action',{kind});return;}
    commitText();
    if(kind.startsWith('goto:'))api.go(Number(kind.slice(5)),true);
    else if(kind==='prev'||kind==='next'){const next=api.stepVisible?api.stepVisible(api.current,kind==='prev'?-1:1):api.current+(kind==='prev'?-1:1);if(next!==api.current)api.go(next,true);}
    else if(kind==='prev-full'||kind==='next-full'){const next=api.stepVisible?api.stepVisible(api.current,kind==='prev-full'?-1:1):api.current;if(next!==api.current)goWithSteps(next,'end');}
    else if(kind==='first')api.go(api.firstVisibleIndex?api.firstVisibleIndex():0,true);else if(kind==='last')api.go(api.lastVisibleIndex?api.lastVisibleIndex():slides().length-1,true);
    else if(kind==='forward'){step=Math.min(maxStep(),step+1);renderSteps();publish();}
    else if(kind==='back'){step=Math.max(0,step-1);renderSteps();publish();}
    else if(kind==='advance'){if(step<maxStep())action('forward');else{const next=api.stepVisible?api.stepVisible(api.current,1):api.current+1;if(next!==api.current)goWithSteps(next,'start');}}
    else if(kind==='retreat'){if(step>0)action('back');else{const prev=api.stepVisible?api.stepVisible(api.current,-1):api.current-1;if(prev!==api.current)goWithSteps(prev,'end');}}
    else if(kind==='replay'){step=0;renderSteps();publish();}
  }
  api.navigate=action;
  /* === 看片台：静态缩略图，避免复制活动原型控制器 === */
  function thumbnail(wrap,index){
    const frame=document.createElement('div');frame.className='ppto-assist-deck-thumb';
    const source=wrap.querySelector(':scope > article.slide') || wrap.querySelector('article');
    if(!source){const empty=document.createElement('div');empty.className='ppto-assist-deck-proto-label';empty.textContent='该页暂无可预览的版式';frame.append(empty);return frame;}
    const clone=source.cloneNode(true);
    if(wrap.classList.contains('has-demo-expand')){
      clone.classList.add('has-demo-expand');
      clone.style.setProperty('--demo-t','142px');clone.style.setProperty('--demo-r','56px');
      clone.style.setProperty('--demo-b','66px');clone.style.setProperty('--demo-l','56px');
    }
    clone.querySelectorAll('script,style,.ppto-assist-deck-resize,.shortcut-help').forEach(n=>n.remove());
    clone.querySelectorAll('video').forEach(v=>{
      const poster=v.getAttribute('poster');
      if(poster){const img=document.createElement('img');img.src=poster;img.alt='';img.className=v.className;img.style.cssText='display:block;width:100%;height:auto;object-fit:cover;';img.loading='lazy';img.decoding='async';v.replaceWith(img);}
      else{v.removeAttribute('autoplay');v.removeAttribute('src');v.pause?.();}
    });
    const idMap=new Map();
    clone.querySelectorAll('[id]').forEach((n,i)=>idMap.set(n.id,'thumb-'+index+'-'+i));
    clone.querySelectorAll('*').forEach(n=>[...n.attributes].forEach(a=>{let v=a.value;idMap.forEach((next,old)=>{v=v.split('url(#'+old+')').join('url(#'+next+')');if(v==='#'+old)v='#'+next;});if(v!==a.value)n.setAttribute(a.name,v);}));
    idMap.forEach((next,old)=>{const node=clone.querySelector('[id="'+old.replace(/"/g,'\\"')+'"]');if(node)node.id=next;});
    clone.querySelectorAll('[contenteditable]').forEach(n=>n.removeAttribute('contenteditable'));
    clone.querySelectorAll('a,button,summary,input,select,textarea').forEach(n=>{if(n.namespaceURI==='http://www.w3.org/2000/svg'){['href','xlink:href','target','rel'].forEach(a=>n.removeAttribute(a));return;}const span=document.createElement('span');span.className=n.className;span.innerHTML=n.innerHTML;n.replaceWith(span);});
    const slot=clone.querySelector('.p12-slot-hint');
    if(slot){slot.style.opacity='1';slot.style.color='#c9d6f7';slot.style.background='#11141c';slot.style.border='0';slot.style.fontSize='30px';slot.style.lineHeight='1.5';slot.textContent='Layer Atlas 实机原型 · 层栈空间锚点与四级穿透';}
    const painPane=clone.querySelector('.p13-pain-pane');
    if(painPane&&painPane.parentElement){const body=painPane.parentElement;body.style.position='relative';const dock=document.createElement('div');dock.className='ppto-assist-deck-proto-label';dock.style.cssText='position:absolute;left:0;top:0;right:auto;bottom:auto;width:844px;height:100%;border-radius:16px;font-size:30px;display:grid;place-items:center;padding:8%;text-align:center';dock.textContent='Layer Atlas 实机原型 · 演示时停靠为左侧画布';body.insertBefore(dock,painPane);}
    clone.querySelectorAll('iframe').forEach(n=>{const label=document.createElement('div');label.className='ppto-assist-deck-proto-label';label.textContent='实机原型 · '+(n.title || '交互原型');n.replaceWith(label);});
    clone.querySelectorAll('.ppto-assist-step-hidden,.ppto-assist-deck-selected').forEach(n=>n.classList.remove('ppto-assist-step-hidden','ppto-assist-deck-selected'));
    clone.querySelectorAll('[inert],[aria-hidden],[tabindex]').forEach(n=>{n.removeAttribute('inert');n.removeAttribute('aria-hidden');n.removeAttribute('tabindex');});
    clone.inert=true;clone.setAttribute('aria-hidden','true');frame.append(clone);
    return frame;
  }
  function scaleThumbnails(){
    document.querySelectorAll('.ppto-assist-deck-thumb').forEach(frame=>{
      const clone=frame.querySelector('.slide');
      const width=frame.clientWidth;
      if(!clone||!width)return;
      clone.style.transform='scale('+width/1440+')';
    });
  }

  let overviewSelection=0, overviewFocus=null, overviewPhase='', overviewFlight=null, overviewOrigin=0, overviewPending=null;
  const overview=$('ppto-assist-overviewModal'), grid=$('ppto-assist-overviewGrid'), nav=$('ppto-assist-deck-nav');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function normalizeOverviewIndex(index,prefer=1){
    let i=Math.max(0,Math.min(slides().length-1,index));
    return api.isHiddenSlide?.(slides()[i])&&api.nearestVisible?api.nearestVisible(i,prefer):i;
  }
  function selectOverview(index,focus=true,prefer=1){
    overviewSelection=normalizeOverviewIndex(index,prefer);
    grid.querySelectorAll('.ppto-assist-light-table-tile').forEach((b,i)=>b.tabIndex=i===overviewSelection?0:-1);
    const button=grid.querySelectorAll('.ppto-assist-light-table-tile')[overviewSelection];
    button?.scrollIntoView({block:'nearest',inline:'nearest'});if(focus)button?.focus({preventScroll:true});
  }
  api.renderOverview=()=>{
    grid.replaceChildren();
    slides().forEach((slide,i)=>{
      const hidden=Boolean(api.isHiddenSlide?.(slide));
      const card=document.createElement('div');card.className='ppto-assist-light-table-card'+(hidden?' is-presentation-hidden':'');
      const button=document.createElement('button');button.type='button';button.className='ppto-assist-light-table-tile';button.dataset.ov=String(i);
      if(hidden){button.disabled=true;button.setAttribute('aria-disabled','true');}
      if(i===api.current&&!hidden)button.setAttribute('aria-current','page');
      const caption=document.createElement('span');caption.className='ppto-assist-light-table-caption';
      const number=document.createElement('span');const insertedBefore=slides().slice(0,i).filter(s=>s.dataset.pageLabel).length;number.textContent=slide.dataset.pageLabel || String(i+1-insertedBefore).padStart(2,'0');
      const title=document.createElement('span');title.textContent=slide.dataset.title;
      const chapter=document.createElement('small');chapter.className='ppto-assist-light-table-chapter';chapter.textContent=chapterName(slide);
      caption.append(number,title,chapter);button.append(caption);button.title=hidden?slide.dataset.title+' · 放映隐藏（仅看片台可见）':slide.dataset.title;
      const frame=document.createElement('div');frame.className='ppto-assist-light-table-frame';frame.setAttribute('aria-hidden','true');frame.append(thumbnail(slide,i));
      card.append(button,frame);
      if(hidden){const badge=document.createElement('span');badge.className='ppto-assist-light-table-hidden-tag';badge.textContent='放映隐藏';card.append(badge);}
      grid.append(card);
    });
    $('ppto-assist-light-table-count').textContent=slides().length+' 页';
    requestAnimationFrame(scaleThumbnails);
  };
  async function flyOverview(index,entering){
    if(reduced.matches||root.dataset.view!=='slide')return;
    const slide=slides()[index], frame=grid.children[index]?.querySelector('.ppto-assist-light-table-frame');if(!frame)return;
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const full=slide.getBoundingClientRect(),thumb=frame.getBoundingClientRect();if(!full.width||!thumb.width)return;
    const base=getComputedStyle(slide).transform;
    const dx=thumb.left+thumb.width/2-full.left-full.width/2,dy=thumb.top+thumb.height/2-full.top-full.height/2;
    const small=`translate(${dx}px, ${dy}px) ${base==='none'?'':base} scale(${thumb.width/full.width})`;
    const frames=[{transform:base},{transform:small}];frame.dataset.flight='';
    const flight=slide.animate(entering?frames:frames.reverse(),{duration:540,easing:'cubic-bezier(.45,0,.25,1)',fill:'both'});overviewFlight=flight;
    await flight.finished.catch(()=>{});flight.cancel();overviewFlight=null;delete frame.dataset.flight;
  }
  api.toggleOverview=async(force,index)=>{
    const open=typeof force==='boolean'?force:!overview.classList.contains('is-open');
    if(overviewPhase==='opening'||overviewPhase==='closing'){overviewPending={open,index};overviewFlight?.finish();return;}
    if(open){
      if(overview.classList.contains('is-open'))return;
      commitText();$('ppto-assist-deckMore').open=false;overviewOrigin=api.current;overviewFocus=document.activeElement;
      api.renderOverview();overview.classList.add('is-open');overview.dataset.phase='opening';overviewPhase='opening';overview.setAttribute('aria-hidden','false');$('ppto-assist-btnOverview').setAttribute('aria-expanded','true');
      stage.inert=true;nav.inert=true;panel.inert=true;document.body.classList.add('ppto-assist-light-table-flight');selectOverview(api.current);
      await flyOverview(api.current,true);
      document.body.classList.replace('ppto-assist-light-table-flight','ppto-assist-light-table-open');overviewPhase='open';overview.dataset.phase='open';
      if(overviewPending){const pending=overviewPending;overviewPending=null;void api.toggleOverview(pending.open,pending.index);}
    }else{
      if(!overview.classList.contains('is-open'))return;
      const target=normalizeOverviewIndex(Number.isInteger(index)?index:api.current,1);selectOverview(target,false);
      if(target!==api.current)api.go(target,true);
      overviewPhase='closing';overview.dataset.phase='closing';document.body.classList.replace('ppto-assist-light-table-open','ppto-assist-light-table-flight');
      await flyOverview(target,false);
      overview.classList.remove('is-open');overview.setAttribute('aria-hidden','true');delete overview.dataset.phase;overviewPhase='';
      document.body.classList.remove('ppto-assist-light-table-flight','ppto-assist-light-table-open');stage.inert=false;nav.inert=false;panel.inert=false;$('ppto-assist-btnOverview').setAttribute('aria-expanded','false');
      (api.current===overviewOrigin&&overviewFocus?.isConnected?overviewFocus:$('ppto-assist-btnOverview')).focus({preventScroll:true});
      if(overviewPending){const pending=overviewPending;overviewPending=null;void api.toggleOverview(pending.open,pending.index);}
    }
  };
  api.selectOverview=index=>api.toggleOverview(false,index);
  window.addEventListener('resize',()=>{overviewFlight?.finish();scaleThumbnails();});
  function chapterName(slide){if(slide.dataset.chapter){const btn=[...document.querySelectorAll('.ppto-assist-chap-btn')].find(b=>slides()[Number(b.dataset.goto)]?.dataset.chapter===slide.dataset.chapter);if(btn)return btn.textContent;}return (slide.dataset.title||'').split('：')[0];}
  function updateShell(){
    $('ppto-assist-deck-current-chapter').textContent=chapterName(active());
    $('ppto-assist-deckBack').disabled=editing||step===0;$('ppto-assist-deckForward').disabled=editing||step===maxStep();$('ppto-assist-deckReplay').disabled=editing;
    $('ppto-assist-deck-page-dots').querySelectorAll('button').forEach((b)=>{if(Number(b.dataset.slideIndex)===api.current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  }
  const pageDots=$('ppto-assist-deck-page-dots');pageDots.replaceChildren();
  slides().forEach((slide,index)=>{if(api.isHiddenSlide?.(slide))return;const dot=document.createElement('button');dot.type='button';dot.dataset.slideIndex=String(index);dot.title=String(index+1).padStart(2,'0')+' · '+slide.dataset.title;dot.setAttribute('aria-label',dot.title);dot.onclick=()=>action('goto:'+index);pageDots.append(dot);});
  /* === 编辑：文字、撤销重做、布局移动与缩放 === */
  function clearSelection(){selection.forEach(n=>{n.classList.remove('ppto-assist-deck-selected');n.querySelectorAll('.ppto-assist-deck-resize').forEach(h=>h.remove());});selection=[];}
  function select(node,multi){if(!multi)clearSelection();if(selection.includes(node)){node.classList.remove('ppto-assist-deck-selected');node.querySelector('.ppto-assist-deck-resize')?.remove();selection=selection.filter(n=>n!==node);return;}selection.push(node);node.classList.add('ppto-assist-deck-selected');const h=document.createElement('span');h.className='ppto-assist-deck-resize';h.dataset.pptoAssistUi='';node.append(h);}
  // Reference DeckLocalEditor edits one direct text node and preserves nested markup.
  const copyEditor=DeckLocalEditor.mountSurface(stage,edit=>{
    checkpoint();let element=stage;
    for(const [tag,index] of edit.path){element=element.children[index];if(element?.localName!==tag)return;}
    const node=[...element.childNodes].filter(n=>n.nodeType===3)[edit.part];
    if(node){node.data=edit.value;changed();}
  });
  document.addEventListener('pointerdown',e=>{if(!stage.contains(e.target)&&!tools.contains(e.target))commitText();},true);
  stage.addEventListener('click',e=>{if(editing&&e.target.closest('a,button,[data-goto],[data-iframe-target]')){e.preventDefault();e.stopPropagation();}},true);
  stage.addEventListener('pointerdown',e=>{
    if(!editing||!layout||e.button!==0)return;const node=e.target.closest('[data-ppto-assist-object]');if(!node){clearSelection();return;}
    e.preventDefault();checkpoint();const resize=e.target.classList.contains('ppto-assist-deck-resize');if(!selection.includes(node)||e.ctrlKey||e.metaKey)select(node,e.ctrlKey||e.metaKey);
    const scale=active().getBoundingClientRect().width/1440;
    drag={x:e.clientX,y:e.clientY,scale,resize,node,items:selection.map(n=>({n,x:Number(n.dataset.pptoAssistX||0),y:Number(n.dataset.pptoAssistY||0),w:n.offsetWidth,h:n.offsetHeight})),moved:false};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(!drag)return;const dx=(e.clientX-drag.x)/drag.scale,dy=(e.clientY-drag.y)/drag.scale;drag.moved ||= Math.abs(dx)+Math.abs(dy)>2;
    drag.items.forEach(({n,x,y,w,h})=>{if(drag.resize&&n===drag.node){n.style.width=Math.max(40,w+dx)+'px';n.style.height=Math.max(24,h+dy)+'px';n.style.flex='none';}else if(!drag.resize){const nx=x+dx,ny=y+dy;n.dataset.pptoAssistX=String(nx);n.dataset.pptoAssistY=String(ny);n.style.translate=nx+'px '+ny+'px';}});
  });
  stage.addEventListener('pointerup',()=>{if(drag?.moved)changed();else if(drag)undo.pop();drag=null;updateButtons();});
  stage.addEventListener('pointercancel',()=>{if(drag?.moved)changed();drag=null;});
  $('ppto-assist-deckEdit').onclick=()=>setEdit(!editing);$('ppto-assist-deckDone').onclick=()=>setEdit(false);
  $('ppto-assist-deckLayout').onclick=()=>{commitText();layout=!layout;copyEditor.sync(editing&&!layout,{});clearSelection();root.classList.toggle('ppto-assist-deck-layout',layout);updateButtons();status(layout?'拖动内容块；Ctrl / Cmd + 点击多选；右下角调整大小':'双击文字编辑');};
  $('ppto-assist-deckUndo').onclick=()=>{commitText();if(!undo.length)return;redo.push(snapshot());restore(undo.pop());};
  $('ppto-assist-deckRedo').onclick=()=>{commitText();if(!redo.length)return;undo.push(snapshot());restore(redo.pop());};
  $('ppto-assist-deckAdd').onclick=()=>{checkpoint();const n=document.createElement('div');n.dataset.pptoAssistObject='';n.dataset.pptoAssistOid='added-'+Date.now();n.dataset.pptoAssistSlot='';n.style.cssText='position:absolute;left:80px;top:160px;width:400px;font-size:24px;z-index:5';n.textContent='新增文字';active().querySelector('article').append(n);changed();};
  /* === 本机草稿、便携导出与原文件变更保护 === */
  function exportHtml(){
    commitText();const clone=sourceTemplate.cloneNode(true);
    clone.querySelector('#deckStage').innerHTML=cleanStage();
    clone.querySelector('[data-ppto-assist-state]')?.remove();
    const data=document.createElement('script');data.type='application/json';data.dataset.pptoAssistState='';data.id='ppto-assist-deck-persisted-state';
    data.textContent=JSON.stringify({notes:noteDrafts}).replace(/</g,'\\u003c');clone.querySelector('head').append(data);
    return '<!doctype html>\n'+clone.outerHTML;
  }
  function download(text){const url=URL.createObjectURL(new Blob([text],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=decodeURIComponent(location.pathname.split('/').pop())||'PyPTO-report.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  async function save(){
    if(busy||speaker)return;if(sourceConflict){status('源文件版本冲突，只能导出副本，不能覆盖原文件');return;}busy=true;
    try{
      commitText();writeDraft();const text=exportHtml(),version=changeVersion;
      if(window.showSaveFilePicker){
        if(!saveHandle){
          const candidate=await showSaveFilePicker({suggestedName:decodeURIComponent(location.pathname.split('/').pop()),types:[{description:'HTML 演示文稿',accept:{'text/html':['.html']}}]});
          const candidateText=await(await candidate.getFile()).text();
          if(candidateText){
            const doc=new DOMParser().parseFromString(candidateText,'text/html');
            const savedStage=doc.getElementById('deckStage');
            if(!savedStage || canonicalSource(doc.documentElement)!==sourceRevision){sourceConflict=true;throw new Error('正文、版式或源文件版本已变化；只可导出副本，不能覆盖原文件');}
          }
          saveHandle=candidate;savedFileText=candidateText;
        }
        if(await(await saveHandle.getFile()).text()!==savedFileText){sourceConflict=true;throw new Error('文件已被其他程序修改；只可导出副本，不能覆盖');}
        const stream=await saveHandle.createWritable({mode:'exclusive'});
        try{if(await(await saveHandle.getFile()).text()!==savedFileText){sourceConflict=true;throw new Error('保存时文件发生变化，只可导出副本');}await stream.write(text);await stream.close();savedFileText=text;}catch(e){await stream.abort().catch(()=>{});throw e;}
        status('已保存 HTML 文件');
      }else{download(text);status('已下载更新的 HTML，请保存在原目录');}
      dirty=changeVersion!==version;
    }catch(e){if(e.name!=='AbortError')status('保存失败：'+e.message);else status('已取消文件保存；草稿保留在此浏览器');}finally{busy=false;updateButtons();if(!sourceConflict&&saveHandle&&dirty&&savedFileText)status('有未保存的修改，请按 Ctrl / Cmd + S');}
  }
  $('ppto-assist-deckSave').onclick=save;$('ppto-assist-deckExport').onclick=()=>{download(exportHtml());dirty=false;status('已导出 HTML；请保存在原目录并保留辅助目录、原型和图片资源');};
  $('ppto-assist-deckPdf').onclick=()=>{commitText();window.print();};
  
  let helpFocus;
  $('ppto-assist-deckHelpBtn').onclick=()=>{helpFocus=document.activeElement;help.hidden=false;$('ppto-assist-deckHelpClose').focus();};$('ppto-assist-deckHelpClose').onclick=()=>{help.hidden=true;helpFocus?.focus();};
  let laser=null;
  function laserOff(){laser?.remove();laser=null;$('ppto-assist-deckLaser').setAttribute('aria-pressed','false');}
  $('ppto-assist-deckLaser').onclick=()=>{if(laser){laserOff();return;}if(editing)return;laser=document.createElement('div');laser.className='ppto-assist-deck-laser';laser.dataset.pptoAssistUi='';laser.hidden=true;document.body.append(laser);$('ppto-assist-deckLaser').setAttribute('aria-pressed','true');};
  window.addEventListener('pointermove',e=>{if(laser){laser.hidden=false;laser.style.left=e.clientX+'px';laser.style.top=e.clientY+'px';}});
  window.addEventListener('blur',()=>{if(laser)laser.hidden=true;});
  document.addEventListener('pointerdown',e=>{const menu=$('ppto-assist-deckMore');if(menu.open&&!menu.contains(e.target))menu.open=false;});
  $('ppto-assist-deckMore').addEventListener('click',e=>{if(e.target.closest('button'))$('ppto-assist-deckMore').open=false;});
  /* === 演讲者与观众屏：来源窗口 + 随机会话验证 === */
  function send(target,type,data={}){if(target&&!target.closed)target.postMessage({pyptoUxDeck:1,session,type,...data},'*');}
  function publish(content=false){if(!speaker&&popup&&!popup.closed)send(popup,'state',{page:api.current,step,theme:root.dataset.theme,notes:noteDrafts,...(content?{html:cleanStage()}:{})});}
  function defaultNotes(wrap){const clone=wrap.querySelector('.notes')?.cloneNode(true);clone?.querySelector('.notes-label')?.remove();return clone?.textContent.trim()||'';}
  function updateSpeaker(){
    $('ppto-assist-speakerTitle').textContent=`当前页 ${api.current+1} / ${slides().length} · ${active().dataset.title} · 步骤 ${step} / ${maxStep()}`;
    const id=active().id;if($('ppto-assist-speakerNotes').dataset.page!==id){$('ppto-assist-speakerNotes').dataset.page=id;$('ppto-assist-speakerNotes').value=noteDrafts[id]??defaultNotes(active());}
    const nextIndex=api.stepVisible?api.stepVisible(api.current,1):api.current+1;const next=nextIndex!==api.current?slides()[nextIndex]:null;$('ppto-assist-speakerNextLabel').textContent=next?'下一页 · '+next.dataset.title:'已到最后一页';
    if($('ppto-assist-speakerNext').dataset.page!==(next?.id||'')){$('ppto-assist-speakerNext').dataset.page=next?.id||'';$('ppto-assist-speakerNext').replaceChildren(...(next?[thumbnail(next)]:[]));}
  }
  const tableHome=$('ppto-assist-btnOverview').parentElement;
  function audienceMode(on){
    root.classList.toggle('ppto-assist-deck-audience',on);$('ppto-assist-deckPresenter').textContent=on?'演讲者小窗':'演讲者模式';
    if(on)document.querySelector('#ppto-assist-deck-nav .ppto-assist-local-actions').append($('ppto-assist-btnOverview'),$('ppto-assist-deckPresenter'));
    else{tools.prepend($('ppto-assist-deckPresenter'));tableHome.append($('ppto-assist-btnOverview'));}
    api.fit();
  }
  setInterval(()=>{if(!speaker&&popup?.closed){popup=null;audienceMode(false);}},500);
  $('ppto-assist-deckPresenter').onclick=()=>{
    commitText();if(popup&&!popup.closed){popup.focus();return;}if(editing)setEdit(false);if(root.dataset.view!=='slide')$('ppto-assist-btnView').click();
    const url=new URL(location.href);url.searchParams.set('deckRole','presenter');url.searchParams.set('session',session);url.hash='#p'+(api.current+1);
    popup=window.open(url.href,'pypto-ux-presenter-'+session,'popup,width=1280,height=800');
    if(popup)audienceMode(true);
    status(popup?'演讲者窗口已打开，当前窗口用于观众屏':'弹窗被拦截，请允许弹窗后重试');
  };
  $('ppto-assist-deckBack').onclick=()=>action('back');$('ppto-assist-deckForward').onclick=()=>action('forward');$('ppto-assist-deckReplay').onclick=()=>action('replay');
  $('ppto-assist-speakerAudience').onclick=()=>opener?.focus();
  $('ppto-assist-speakerReset').onclick=()=>timerStart=Date.now();$('ppto-assist-speakerExit').onclick=()=>window.close();
  function backupNotes(){const allNotes=Object.fromEntries(slides().map(slide=>[slide.id,noteDrafts[slide.id]??defaultNotes(slide)]));const url=URL.createObjectURL(new Blob([JSON.stringify(allNotes,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='PyPTO-observability-speaker-notes.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  $('ppto-assist-speakerExport').onclick=backupNotes;
  let notesHandle=null,notesOriginal=null,notesTimer;
  async function importNotes(file){
    const next=JSON.parse(await file.text());if(!next||typeof next!=='object'||Array.isArray(next))throw new Error('请选择演讲词 JSON 文件');
    for(const [id,value] of Object.entries(next)){if(slides().some(s=>s.id===id)&&typeof value==='string'){noteDrafts[id]=value;send(opener,'notes',{id,value});}}
    $('ppto-assist-speakerNotes').dataset.page='';updateSpeaker();$('ppto-assist-speakerSaveStatus').textContent='已载入演讲词；观众屏已暂存';
  }
  $('ppto-assist-speakerImport').textContent=window.showOpenFilePicker?'绑定演讲词文件':'导入演讲词';
  $('ppto-assist-speakerImport').onclick=async()=>{
    if(!window.showOpenFilePicker){$('ppto-assist-speakerNotesFile').click();return;}
    try{const [handle]=await showOpenFilePicker({types:[{description:'演讲词 JSON',accept:{'application/json':['.json']}}]});const file=await handle.getFile();await importNotes(file);if(await handle.requestPermission({mode:'readwrite'})==='granted'){notesHandle=handle;notesOriginal=await file.text();$('ppto-assist-speakerSaveStatus').textContent='已绑定演讲词文件，输入后自动保存';}}
    catch(e){if(e.name!=='AbortError')$('ppto-assist-speakerSaveStatus').textContent='载入失败：'+e.message;}
  };
  $('ppto-assist-speakerNotesFile').onchange=async e=>{if(e.target.files[0])try{await importNotes(e.target.files[0]);}catch(error){$('ppto-assist-speakerSaveStatus').textContent='载入失败：'+error.message;}};
  $('ppto-assist-speakerNotes').addEventListener('input',()=>{
    noteDrafts[active().id]=$('ppto-assist-speakerNotes').value;send(opener,'notes',{id:active().id,value:$('ppto-assist-speakerNotes').value});
    clearTimeout(notesTimer);if(!notesHandle)return;
    notesTimer=setTimeout(async()=>{let stream;try{const text=JSON.stringify(noteDrafts,null,2);if(await(await notesHandle.getFile()).text()!==notesOriginal)throw new Error('演讲词文件已被其他程序修改，请下载备份');stream=await notesHandle.createWritable({mode:'exclusive'});if(await(await notesHandle.getFile()).text()!==notesOriginal)throw new Error('保存时文件发生变化，请下载备份');await stream.write(text);await stream.close();notesOriginal=text;$('ppto-assist-speakerSaveStatus').textContent='演讲词已保存到绑定文件';}catch(error){await stream?.abort().catch(()=>{});notesHandle=null;$('ppto-assist-speakerSaveStatus').textContent='未写入文件：'+error.message;}},500);
  });
  window.addEventListener('message',e=>{
    const m=e.data;if(m?.pyptoUxDeck!==1||m.session!==session)return;
    if(speaker&&e.source===opener&&m.type==='state'){
      const pageChanged=api.current!==m.page||Boolean(m.html);applying=true;if(m.html){stage.innerHTML=m.html;api.refresh(m.page);prepare();}noteDrafts=m.notes||{};root.dataset.theme=m.theme;api.go(m.page);step=m.step;renderSteps(pageChanged);applying=false;$('ppto-assist-speakerSync').textContent='已同步观众屏';
    }else if(!speaker&&e.source===popup){
      if(m.type==='ready')publish(true);
      else if(m.type==='action')action(m.kind);
      else if(m.type==='notes'&&slides().some(s=>s.id===m.id)&&typeof m.value==='string'){noteDrafts[m.id]=m.value;changeVersion++;dirty=true;writeDraft();if(saveHandle&&!busy)void save();}
    }
  });
  if(speaker){root.classList.add('ppto-assist-deck-speaker');root.dataset.view='slide';root.dataset.notes='off';api.fit();setInterval(()=>{const seconds=Math.floor((Date.now()-timerStart)/1000);$('ppto-assist-speakerTimer').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');if(!opener||opener.closed)$('ppto-assist-speakerSync').textContent='观众屏已关闭，讲稿尚可复制';},1000);send(opener,'ready');}
  /* === 快捷键：编辑与模态窗口优先，方向键遵循本稿约定 === */
  window.addEventListener('keydown',e=>{
    const typing=e.target.closest?.('input,textarea,select,[contenteditable=true]');const mod=e.ctrlKey||e.metaKey;
    if(e.isComposing)return;
    if(mod&&e.key.toLowerCase()==='s'){e.preventDefault();if(!speaker)save();return;}
    if(typing){if(e.key==='Escape'){e.preventDefault();e.target.blur();commitText();}return;}
    if(mod&&['z','y'].includes(e.key.toLowerCase())&&!speaker){e.preventDefault();(e.key.toLowerCase()==='y'||e.shiftKey?$('ppto-assist-deckRedo'):$('ppto-assist-deckUndo')).click();return;}
    if(mod||e.altKey)return;
    if(!help.hidden){if(e.key==='Escape')$('ppto-assist-deckHelpClose').click();if(e.key==='Tab'){e.preventDefault();$('ppto-assist-deckHelpClose').focus();}return;}
    if($('ppto-assist-overviewModal').classList.contains('is-open')){
      const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key];
      if(delta){e.preventDefault();selectOverview(overviewSelection+delta,true,Math.sign(delta)||1);}
      else if(e.key==='Enter'&&e.target!==$('ppto-assist-btnCloseOverview')){e.preventDefault();api.selectOverview(normalizeOverviewIndex(overviewSelection,1));}
      else if(e.key==='Escape'||e.key.toLowerCase()==='g'){e.preventDefault();$('ppto-assist-btnCloseOverview').click();}
      else if(e.key==='Home'){e.preventDefault();selectOverview(api.firstVisibleIndex?api.firstVisibleIndex():0);}else if(e.key==='End'){e.preventDefault();selectOverview(api.lastVisibleIndex?api.lastVisibleIndex():slides().length-1);}else if(e.key==='Tab'){e.preventDefault();(document.activeElement===$('ppto-assist-btnCloseOverview')?grid.querySelectorAll('.ppto-assist-light-table-tile')[overviewSelection]:$('ppto-assist-btnCloseOverview')).focus({preventScroll:true});}return;
    }
    if(e.key==='Escape'){$('ppto-assist-deckMore').open=false;laserOff();if(editing){setEdit(false);}return;}
    const key=e.key.toLowerCase();
    if(key==='e'){e.preventDefault();setEdit(!editing);return;}if(key==='g'){e.preventDefault();$('ppto-assist-btnOverview').click();return;}
    if(key==='p'){e.preventDefault();if(speaker)window.close();else $('ppto-assist-deckPresenter').click();return;}
    if(key==='f'){e.preventDefault();$('ppto-assist-btnFullscreen').click();return;}if(key==='l'){e.preventDefault();$('ppto-assist-deckLaser').click();return;}
    if(key==='n'&&!speaker){$('ppto-assist-btnNotes').click();return;}if(key==='?'){e.preventDefault();$('ppto-assist-deckHelpBtn').click();return;}
    if(editing||root.dataset.view!=='slide')return;
    if(e.target.closest?.('button,a')&&(e.key===' '||e.key==='Enter'))return;
    const kind={ArrowLeft:'prev-full',PageUp:'prev',ArrowRight:'next-full',PageDown:'next',ArrowUp:'retreat',ArrowDown:'advance',' ':'advance',Home:'first',End:'last',r:'replay'}[e.key==='R'?'r':e.key];
    if(kind){e.preventDefault();action(kind);}
  });
  let wheelAt=0;
  window.addEventListener('wheel',e=>{if(editing||speaker||root.dataset.view!=='slide'||!help.hidden||$('ppto-assist-overviewModal').classList.contains('is-open')||e.target.closest('button,input,textarea,#ppto-assist-deck-nav,.proto-viewport'))return;if(Math.abs(e.deltaY)<12)return;e.preventDefault();if(Date.now()-wheelAt<650)return;wheelAt=Date.now();action(e.deltaY>0?'advance':'retreat');},{passive:false});
  let touchX=null;
  stage.addEventListener('touchstart',e=>{touchX=editing?null:e.touches[0].clientX;},{passive:true});
  stage.addEventListener('touchend',e=>{if(touchX===null||editing||root.dataset.view!=='slide')return;const dx=touchX-e.changedTouches[0].clientX;if(Math.abs(dx)>60)action(dx>0?'next':'prev');touchX=null;},{passive:true});
  window.addEventListener('ppto-assist-page-change',()=>{if(!api.slides.length)return;clearSelection();prepare();step=pageEntry==='end'?maxStep():0;renderSteps(true);if(!applying)publish();});
  window.addEventListener('beforeunload',e=>{if(dirty&&!speaker){e.preventDefault();e.returnValue='';}});
  window.addEventListener('storage',e=>{if(e.key===draftKey&&e.newValue){storageConflict=true;status('另一窗口更新了草稿；请导出本窗口副本后再继续');}});
  window.addEventListener('hashchange',()=>{const match=location.hash.match(/^#p(\d+)$/i);if(match)api.go(Number(match[1])-1);});
  new ResizeObserver(()=>scaleThumbnails()).observe(document.body);
  if(!speaker){
    try{
      availableDraft=JSON.parse(localStorage.getItem(draftKey)||localStorage.getItem('pypto-observability-editable:'+location.pathname)||'null');
      if(availableDraft?.sourceRevision===sourceRevision&&typeof availableDraft.html==='string'){
        $('ppto-assist-draftRestore').hidden=false;status('发现同版本草稿；可在“更多”中手动恢复');
      }else if(availableDraft){storageConflict=true;$('ppto-assist-draftDownload').hidden=false;status('正文源码已变化，旧草稿已隔离，请下载后手动合并');}
    }catch{draftAvailable=false;}
  }
  $('ppto-assist-draftRestore').onclick=()=>{
    if(!availableDraft||availableDraft.sourceRevision!==sourceRevision){status('草稿版本不同，不能恢复覆盖当前正文');return;}
    checkpoint();restore(availableDraft);$('ppto-assist-draftRestore').hidden=true;status('已手动恢复草稿，写回前仍检查源文件版本');
  };
  $('ppto-assist-draftDownload').onclick=()=>{
    if(!availableDraft)return;const url=URL.createObjectURL(new Blob([JSON.stringify(availableDraft,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='PyPTO-isolated-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  prepare();step=0;renderSteps(true);updateButtons();api.fit();
  document.querySelectorAll('#ppto-assist-btnTheme,#ppto-assist-btnView').forEach(b=>b.addEventListener('click',()=>{renderSteps();publish();}));
  window.addEventListener('resize',()=>{if(speaker)api.fit();});
  // Keep the original deck navigation and prototype behavior in its own controller.
})();


})();
