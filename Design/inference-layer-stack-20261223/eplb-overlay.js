(() => {
  const data = window.EplbAtlasData;
  const html = (tag, className = '', text = '') => Object.assign(document.createElement(tag), {className, textContent: text});

  function mount(host) {
    const svg = host.svg;

    const pins = html('div', 'eplb-pins');
    pins.setAttribute('aria-label', 'MoE 负载均衡叠层');
    const evidence = html('aside', 'eplb-evidence');
    evidence.id = 'eplb-evidence';
    evidence.hidden = true;
    document.body.append(pins, evidence);

    let isOpen = false;
    let original = null;
    let focus = null;
    let evidenceKey = null;
    let pinFrame = 0;
    let mode = 'after'; // 'before' | 'after'
    let stepIdx = 'mean'; // 0 | 1 | 2 | 'mean'
    let selectedExpert = 0; // 0..7 or null

    const anchors = new Map();
    const revealDuration = 280;
    let openedAt = -Infinity;

    function text(g, x, y, value, cls = '') {
      g.append(svg('text', {x, y, class: cls}, value));
    }
    function line(g, d, cls = 'eplb-wire') {
      const edge = svg('path', {d, class: cls});
      g.append(edge);
      return edge;
    }
    function rect(g, x, y, width, height, cls, rx = 0) {
      const node = svg('rect', {x, y, width, height, rx, class: cls});
      g.append(node);
      return node;
    }
    function group(parent, x = 0, y = 0, cls = 'eplb-overlay') {
      const g = svg('g', {transform: `translate(${x} ${y})`, class: cls});
      parent.append(g);
      return g;
    }

    function repaint(key, apply) {
      apply();
      host.refresh();
      if (key) document.querySelector(`[data-eplb-action="${key}"]`)?.focus({preventScroll: true});
    }

    function control(g, key, x, y, width, height, label, hint, action, pressed, icon, rx = 14) {
      const node = group(g, x, y, 'eplb-action');
      node.dataset.eplbAction = key;
      node.dataset.tooltip = hint;
      node.setAttribute('role', 'button');
      node.setAttribute('tabindex', '0');
      node.setAttribute('aria-label', label);
      if (pressed !== undefined) node.setAttribute('aria-pressed', String(pressed));
      rect(node, 0, 0, width, height, 'eplb-control', rx);
      if (icon) {
        node.append(svg('path', {d: icon, class: 'eplb-control-icon'}));
      } else {
        text(node, width / 2, height / 2 + 4.5, label, 'eplb-control-label');
      }
      node.onclick = event => {
        event.stopPropagation();
        action();
      };
      node.onkeydown = event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          action();
        }
      };
      return node;
    }

    const pinButton = html('button', '');
    pinButton.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7.5" fill="#121212"/><path d="M8 7.2v4.1M8 4.6v.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span>EPLB 均衡</span>';
    pinButton.type = 'button';
    pinButton.dataset.id = 'eplb';
    pinButton.dataset.tooltip = '查看 MoE 如何复制热点专家并均衡各 Rank 负载';
    pinButton.setAttribute('aria-expanded', 'false');
    pinButton.onclick = () => (isOpen ? back() : open());
    pins.append(pinButton);

    const dirty = () => {
      cancelAnimationFrame(pinFrame);
      pinFrame = requestAnimationFrame(placePins);
    };

    function placePins() {
      const front = document.getElementById('inference-front').hidden === false;
      pins.hidden = !host.available();
      if (pins.hidden) return;
      const anchor = anchors.get('eplb');
      const isFront = anchor?.node.ownerSVGElement?.id === 'front-graph';
      const matrix = anchor?.node.isConnected && anchor.node.getScreenCTM();
      pinButton.hidden = !matrix || front !== isFront;
      if (pinButton.hidden) return;
      const coords = anchor.point(anchor.node.getBBox());
      const point = new DOMPoint(...coords).matrixTransform(matrix);
      const inView = point.x >= -24 && point.x <= innerWidth + 24 && point.y >= 45 && point.y <= innerHeight - 40;
      pinButton.hidden = !inView;
      if (!pinButton.hidden) {
        const w = pinButton.offsetWidth, h = pinButton.offsetHeight;
        pinButton.style.left = Math.max(8, Math.min(innerWidth - w - 8, point.x - w / 2)) + 'px';
        pinButton.style.top = (isOpen && innerWidth > 600 ? point.y - h / 2 : point.y + 4) + 'px';
      }
    }

    const track = new MutationObserver(dirty);
    for (const id of ['scene', 'front-graph', 'inference-front']) {
      track.observe(document.getElementById(id), {attributes: true, attributeFilter: ['viewBox', 'hidden', 'data-view']});
    }
    window.addEventListener('resize', () => {
      dirty();
      if (isOpen && host.available()) {
        host.refresh();
        if (focus) host.frame(true, focus);
      }
    });

    let animTimer = 0;
    function glidePins() {
      pins.classList.add('is-animating');
      clearTimeout(animTimer);
      animTimer = setTimeout(() => pins.classList.remove('is-animating'), 320);
    }

    function syncActive() {
      document.body.classList.toggle('eplb-focus', isOpen);
      pinButton.setAttribute('aria-expanded', String(isOpen));
      dirty();
    }

    function open() {
      if (host.onBeforeOpen) host.onBeforeOpen();
      if (!original) original = host.capture();
      host.ensureAvailable();
      closeEvidence(false);
      glidePins();
      isOpen = true;
      openedAt = performance.now();
      syncActive();
      host.locate(true, 'eplb');
      requestAnimationFrame(() => document.querySelector('[data-eplb-action="eplb-close"]')?.focus({preventScroll: true}));
    }

    function back(restoreCamera = true) {
      if (!isOpen) return;
      glidePins();
      isOpen = false;
      focus = null;
      closeEvidence(false);
      const state = original;
      original = null;
      syncActive();
      if (restoreCamera && state) host.restore(state);
      else host.refresh();
      if (restoreCamera) {
        requestAnimationFrame(() => {
          const fallback = document.getElementById('scene-selector');
          (pinButton && !pinButton.hidden ? pinButton : fallback).focus({preventScroll: true});
        });
      }
    }

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || (!isOpen && evidence.hidden) || document.getElementById('info-panel').hidden === false) return;
      event.preventDefault();
      event.stopPropagation();
      if (!evidence.hidden) closeEvidence();
      else back();
    }, true);

    function syncModel() {
      if (!host.available()) {
        isOpen = false;
        original = null;
        focus = null;
        closeEvidence(false);
        syncActive();
      } else {
        dirty();
      }
    }

    function closeEvidence(restoreFocus = true) {
      evidence.hidden = true;
      if (restoreFocus && evidenceKey) {
        document.querySelector(`[data-eplb-action="${evidenceKey}"]`)?.focus({preventScroll: true});
      }
      evidenceKey = null;
    }

    function showEvidence(key) {
      evidenceKey = key;
      const title = html('h2', '', 'EPLB · 专家副本复制与物理放置');
      const close = html('button', '', '×');
      close.type = 'button';
      close.setAttribute('aria-label', '关闭证据');
      close.dataset.tooltip = '返回当前叠层';
      close.onclick = () => closeEvidence();
      const header = html('header');
      header.append(title, close);

      const summary = html('p', '', 'MoE Gate 输出逻辑专家后，EPLB 通过 logical_to_physical_map 与 logical_count 将热点专家路由分散到多个物理副本上，避免单张卡成为整层最慢瓶颈。');
      const prod = html('p', 'eplb-meta', `${data.production.decode.summary}\n${data.production.prefill.summary}\nDeepInfer commit: ${data.rev.slice(0, 7)}`);
      const links = html('nav');
      for (const ref of data.refs) {
        const link = html('a', '', ref.label);
        link.href = ref.url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.dataset.tooltip = `打开 GitHub: ${ref.path}`;
        links.append(link);
      }
      evidence.replaceChildren(header, summary, prod, links);
      evidence.hidden = false;
      close.focus({preventScroll: true});
    }

    function renderPanel(parent) {
      const g = group(parent, 0, 0);
      const elapsed = performance.now() - openedAt;
      if (elapsed < revealDuration) {
        g.classList.add('eplb-panel-enter');
        g.style.setProperty('--eplb-enter-duration', revealDuration + 'ms');
        g.style.animationDelay = -elapsed + 'ms';
      }

      const activeRanks = mode === 'before' ? data.beforeRanks : data.afterRanks;
      const beforeM = data.rankMetrics(data.beforeRanks, 'mean');
      const afterM = data.rankMetrics(data.afterRanks, 'mean');
      const currM = mode === 'before' ? beforeM : afterM;
      const dropPct = ((beforeM.peak - afterM.peak) / beforeM.peak * 100).toFixed(1);

      // Header
      text(g, 0, 20, 'EPLB · MoE 专家负载均衡', 'eplb-heading');
      control(g, 'eplb-evidence', 344, 0, 32, 32, '查看来源', '查看 EPLB 算法口径与 DeepInfer 源码',
        () => showEvidence('eplb-evidence'), undefined, 'M11 8h7l4 4v12H11zM18 8v5h4m-8 4h5m-5 3h5', 16);
      control(g, 'eplb-close', 386, 0, 32, 32, '关闭 EPLB', '收起叠层，返回原视角',
        () => back(), undefined, 'M11 11l10 10m0-10L11 21', 16);

      // Layer 1: Value Banner
      rect(g, -18, 42, 456, 66, 'eplb-measurement-card', 12);
      text(g, 0, 64, '最慢 Rank 峰值负载（消除 All-to-All 长尾）', 'eplb-small eplb-muted');
      text(g, 418, 64, '均衡比 moe_lb', 'eplb-readout eplb-muted');
      text(g, 0, 92, `${beforeM.peak.toFixed(1)} → ${afterM.peak.toFixed(1)}`, 'eplb-kpi');
      text(g, 162, 92, `-${dropPct}%`, 'eplb-delta');
      text(g, 418, 92, `${beforeM.lb.toFixed(2)} → ${afterM.lb.toFixed(2)} (EP64: 1.09)`, 'eplb-readout');

      // Layer 2: Same-frame Before vs After Rank load bars + physical slot map
      rect(g, -18, 116, 456, 292, 'eplb-mechanism-card', 12);
      text(g, 0, 140, '各 Rank 负载同框对比（浅灰 重排前 · 白条 EPLB 后）', 'eplb-small eplb-muted');

      const maxScale = 36;
      const laneX = 36;
      const barW = 248;
      const meanX = laneX + (beforeM.mean / maxScale) * barW;
      line(g, `M${meanX} 152V244`, 'eplb-mean-line');
      text(g, meanX + 5, 160, `均值 ${beforeM.mean.toFixed(0)}`, 'eplb-mono eplb-muted');

      for (let r = 0; r < 4; r++) {
        const y = 166 + r * 20;
        text(g, 0, y + 7, `R${r}`, 'eplb-mono eplb-muted');
        rect(g, laneX, y - 3, (beforeM.loads[r] / maxScale) * barW, 4, 'eplb-base', 2);
        rect(g, laneX, y + 3, (afterM.loads[r] / maxScale) * barW, 5, 'eplb-on', 2);
        text(g, 418, y + 7, `${beforeM.loads[r].toFixed(1)} → ${afterM.loads[r].toFixed(1)}`, 'eplb-readout');
      }

      line(g, 'M0 254H418', 'eplb-divider');

      // Compact mode switch + 4-Rank physical replica distribution
      control(g, 'mode-before', 0, 264, 204, 28, '重排前（热点 E0 仅占 2 槽）', '查看重排前物理槽分布',
        () => repaint('mode-before', () => { mode = 'before'; }), mode === 'before', undefined, 14);
      control(g, 'mode-after', 214, 264, 204, 28, 'EPLB 后（E0 复制 ×5 均摊）', '查看复制并重排后的物理槽分布',
        () => repaint('mode-after', () => { mode = 'after'; }), mode === 'after', undefined, 14);

      for (let r = 0; r < 4; r++) {
        const rx = r * 106;
        rect(g, rx, 302, 100, 96, 'eplb-rank-frame', 6);
        activeRanks[r].forEach((e, sIdx) => {
          const sy = 308 + sIdx * 29;
          const match = selectedExpert !== null && selectedExpert === e;
          const dim = selectedExpert !== null && selectedExpert !== e;
          const slot = group(g, rx + 6, sy, `eplb-action${match ? ' is-match' : dim ? ' is-dim' : ''}`);
          const share = currM.eLoads[e] / currM.counts[e];
          slot.dataset.eplbAction = `slot-${r}-${sIdx}`;
          slot.dataset.tooltip = `Rank ${r} 槽位 ${sIdx}: E${e} (均摊 ${share.toFixed(1)})`;
          slot.setAttribute('role', 'button');
          slot.setAttribute('tabindex', '0');
          slot.setAttribute('aria-label', `Rank ${r} 槽位 ${sIdx} E${e}`);
          rect(slot, 0, 0, 88, 24, 'eplb-slot-bg', 5);
          text(slot, 8, 16, `E${e}`, 'eplb-slot-label');
          text(slot, 80, 16, share.toFixed(1), 'eplb-slot-share');
          slot.onclick = ev => {
            ev.stopPropagation();
            repaint(`slot-${r}-${sIdx}`, () => { selectedExpert = selectedExpert === e ? null : e; });
          };
          slot.onkeydown = ev => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              ev.stopPropagation();
              repaint(`slot-${r}-${sIdx}`, () => { selectedExpert = selectedExpert === e ? null : e; });
            }
          };
        });
      }

      // Layer 3: Single-line CTA
      rect(g, -18, 416, 456, 44, 'eplb-measurement-card', 12);
      text(g, 0, 443, '行动建议：Decode EP64 启用 1,000 步窗口 / 10,000 步重排（7 槽/卡）', 'eplb-small');
    }

    function annotateFront(graph) {
      for (const node of graph.querySelectorAll('.eplb-overlay')) node.remove();
      for (const node of graph.querySelectorAll('[data-eplb-marked]')) delete node.dataset.eplbMarked;
      if (!host.available()) return;

      if (isOpen && host.isOtherActive && host.isOtherActive()) {
        isOpen = false;
        focus = null;
        closeEvidence(false);
        original = null;
        document.body.classList.remove('eplb-focus');
        pinButton.setAttribute('aria-expanded', 'false');
        dirty();
        return;
      }

      const moe = graph.querySelector('[data-node-id="moe"]');
      if (!moe) return;
      const m = moe.getBBox();
      const narrow = innerWidth <= 600;
      anchors.set('eplb', {
        node: moe,
        point: b => (isOpen && !narrow)
          ? [b.x + b.width + 160, b.y + b.height / 2]
          : [b.x + b.width * 0.76, b.y + b.height]
      });
      dirty();

      if (!isOpen) return;
      moe.dataset.eplbMarked = '';
      const frame = graph.querySelector('.layer-architecture-frame rect').getBBox();
      const x = frame.x+frame.width+40;
      const y = m.y+m.height/2-64;
      const g = group(graph, x, y);
      const startX = m.x + m.width - x;
      const startY = m.y + m.height / 2 - y;
      line(
        g,
        `M${startX} ${startY}H-24V64H0`,
        'eplb-wire eplb-selected-wire'
      );
      renderPanel(g);
      focus = {
        x: 12,
        y: y-120,
        width: x+440,
        height: 890,
        narrow: {x:x-30, y:y-90, width:500, height:720}
      };
    }

    syncModel();
    return {
      open,
      back,
      annotateFront,
      syncModel,
      focusBox: () => focus,
      visible: () => host.available(),
      active: () => isOpen
    };
  }

  window.EplbAtlasOverlay = {mount};
})();
