// The overview belongs to csa-qk-work. Detail has its own canvas coordinates.
(function (global) {
  'use strict';

  function canvas(host, isStatic, byType, measured) {
    const shell = host.querySelector('.csa-qk-canvas-shell');
    if (!shell) return;
    const zoom = shell.querySelector('.csa-qk-zoom');
    if (zoom) zoom.outerHTML = global.PtoStoryGraph.zoomDock('assignment');
    shell.querySelectorAll('.csa-qk-canvas-controls, .segmented-control').forEach(group => {
      group.dataset.storyFlat = '';
    });
    const phases = {generation:'生成', ordering:'排序', assignment:'分核'};
    shell.querySelectorAll('[data-qk-phase]').forEach(button => {
      button.title = button.textContent;
      button.textContent = phases[button.dataset.qkPhase];
    });

    const types = isStatic || !byType
      ? '<span class="story-valid">有效任务</span>'
      : '<span class="story-sb">SB0 滑窗</span><span class="story-cmp">CMP 压缩</span>';
    const note = isStatic ? '条长按有效任务数等权计算'
      : byType ? '色条按 1∶5 估算代价 · ' + (measured ? 'AIC 实测 µs' : '耗时估算 µs') : '';
    shell.insertAdjacentHTML('afterbegin',
      '<div class="story-work-key"><b>每格 1 项</b>' + types +
      '<span class="story-empty">无效槽</span><small>' + note + '</small></div>');
  }

  function costSummary(block) {
    const total = block.sb0Count + 5 * block.cmpCount;
    if (!total) return '';
    const row = (label, count, weight) => '<tr><th scope="row">' + label + '</th><td>' + count +
      '</td><td>' + (100 * count / block.validCount).toFixed(1) + '%</td><td>' +
      (100 * count * weight / total).toFixed(1) + '%</td></tr>';
    return '<table class="story-cost"><thead><tr><th>有效任务</th><th>数量</th><th>数量占比</th><th>估算代价占比</th></tr></thead><tbody>' +
      row('SB0',block.sb0Count,1) + row('CMP',block.cmpCount,5) + '</tbody></table>';
  }

  function drawer(panel, block, isStatic) {
    if (!panel) return;
    const {icon} = global.PtoStoryGraph;
    panel.dataset.storyGlass = '';
    panel.dataset.liquidGlass = 'panel';
    panel.querySelector('[data-qk-close]').innerHTML = icon('close');
    if (block && !isStatic) {
      panel.querySelector('.csa-qk-drawer-head').insertAdjacentHTML('afterend',costSummary(block));
      for (const label of panel.querySelectorAll('dt')) {
        if (label.textContent === '分配总量') {
          label.nextElementSibling.textContent = block.entries.length + ' 槽 · ' + block.validCount + ' 有效 · ' + block.invalidCount + ' 无效';
        }
      }
    }
    panel.querySelectorAll('.csa-qk-cross-actions button').forEach(button => {
      const {qkOpenPipeline: group, qkOpenGraph: graph, qkViewMode: mode} = button.dataset;
      if (group != null) button.textContent = 'Pipeline · G' + group.padStart(2,'0') + (isStatic ? '' : ' 实测时间轴');
      else if (graph) button.textContent = 'Graph · ' + (block ? isStatic ? 'qk_pv 拓扑' : 'SB0 / CMP 访存对照' : '执行路径');
      else if (mode) button.textContent = '查看 Runtime 实测';
      else return;
      button.insertAdjacentHTML('beforeend',icon('link'));
    });
    panel.querySelectorAll('[data-qk-source]').forEach(button => {
      button.textContent = button.textContent.replace(/\s*↗$/, '');
      button.insertAdjacentHTML('beforeend',icon('link'));
      const pre = button.parentElement.nextElementSibling;
      if (pre?.tagName !== 'PRE') return;
      const lines = pre.textContent.split('\n');
      pre.replaceChildren();
      for (const line of lines) {
        const code = document.createElement('code');
        const parts = line.match(/^(\d+)  (.*)$/);
        code.dataset.line = parts?.[1] || '';
        code.textContent = parts?.[2] || line;
        pre.append(code);
      }
    });
  }
  function detail(host, plane) {
    const viewport = document.createElement('div');
    viewport.className = 'ca-viewport';
    viewport.tabIndex = 0;
    viewport.setAttribute('aria-label','切块与存储映射，拖动平移，滚轮缩放，按 0 适应画布');
    plane.before(viewport);
    viewport.append(plane);
    host.insertAdjacentHTML('beforeend', global.PtoStoryGraph.zoomDock('assignment'));
    const dock = host.querySelector('.story-zoom');
    const output = dock.querySelector('output');
    let x = 0, y = 0, scale = 1, auto = true;
    function paint() {
      plane.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
      output.textContent = Math.round(scale * 100) + '%';
    }
    function fit() {
      auto = true;
      const w = viewport.clientWidth, h = viewport.clientHeight;
      if (w <= 28 || h <= 20) return;
      scale = Math.min((w - 28) / plane.offsetWidth, (h - 20) / plane.offsetHeight, 1.35);
      x = (w - plane.offsetWidth * scale) / 2;
      y = (h - plane.offsetHeight * scale) / 2;
      paint();
    }
    function zoom(factor, cx = viewport.clientWidth / 2, cy = viewport.clientHeight / 2) {
      auto = false;
      const next = Math.max(.15, Math.min(4, scale * factor));
      x = cx - (cx - x) * next / scale;
      y = cy - (cy - y) * next / scale;
      scale = next;
      paint();
    }
    let width = viewport.clientWidth, height = viewport.clientHeight, worldWidth = plane.offsetWidth;
    const resize = new ResizeObserver(() => {
      if (auto) fit();
      else {
        x += (viewport.clientWidth - width - scale * (plane.offsetWidth - worldWidth)) / 2;
        y += (viewport.clientHeight - height) / 2;
        paint();
      }
      width = viewport.clientWidth;
      height = viewport.clientHeight;
      worldWidth = plane.offsetWidth;
    });
    resize.observe(viewport);
    fit();
    dock.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (button?.hasAttribute('data-qk-fit')) fit();
      else if (button?.dataset.qkZoom) zoom(Number(button.dataset.qkZoom));
    });
    viewport.addEventListener('wheel', event => {
      event.preventDefault();
      const r = viewport.getBoundingClientRect();
      const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode ? r.height : 1);
      zoom(Math.exp(-dy * (event.ctrlKey ? .01 : .002)), event.clientX - r.left, event.clientY - r.top);
    }, {passive:false});
    let drag;
    viewport.addEventListener('pointerdown', event => {
      if (event.button || !event.isPrimary) return;
      drag = {id:event.pointerId, left:event.clientX, top:event.clientY, x, y};
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id || !(event.buttons & 1)) return;
      const dx = event.clientX - drag.left, dy = event.clientY - drag.top;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (!drag.moved) {
        drag.moved = true;
        viewport.setPointerCapture(event.pointerId);
        viewport.classList.add('is-panning');
      }
      auto = false;
      x = drag.x + dx;
      y = drag.y + dy;
      paint();
    });
    function stop() {
      drag = null;
      viewport.classList.remove('is-panning');
    }
    viewport.addEventListener('pointerup', stop);
    viewport.addEventListener('pointercancel', stop);
    viewport.addEventListener('keydown', event => {
      const offset = {ArrowLeft:[48,0], ArrowRight:[-48,0], ArrowDown:[0,-48], ArrowUp:[0,48]}[event.key];
      if (event.ctrlKey || event.metaKey) return;
      if (offset) {
        auto = false;
        x += offset[0]; y += offset[1]; paint();
      } else if (event.key === '0') fit();
      else if (['+','='].includes(event.key)) zoom(1.25);
      else if (event.key === '-') zoom(.8);
      else return;
      event.preventDefault();
    });
    // Convert screen bounds only when the contents change. Lines then travel with the plane.
    function route(links) {
      const root = plane.getBoundingClientRect();
      const boxes = new Map();
      function box(node) {
        if (!boxes.has(node)) {
          const r = node.getBoundingClientRect();
          boxes.set(node, {
            left:(r.left-root.left)/scale, right:(r.right-root.left)/scale,
            top:(r.top-root.top)/scale, bottom:(r.bottom-root.top)/scale,
            mid:(r.top+r.height/2-root.top)/scale
          });
        }
        return boxes.get(node);
      }
      const entry = box(plane.querySelector('.ca-right')).left;
      const tracks = {hb0:.18, hb1:.26, kv:.44, h0:.61, h1:.69, h2:.77, h3:.85};
      for (const {source,target,path} of links) {
        const a = box(source), b = box(target), id = source.dataset.tile;
        const lane = a.right + (entry-a.right)*tracks[id];
        const inset = b.left > entry + 2;
        // Enter the two slots around the full KV block, never through its label.
        const row = target.dataset.cell === 'slot1' ? b.bottom :
          inset ? (a.mid < b.mid ? b.top : b.bottom) : b.mid;
        path.dataset.from = id;
        path.setAttribute('d',`M${a.right} ${a.mid} H${lane} V${row} H${b.left}` + (inset ? ` V${b.mid}` : ''));
      }
    }
    return {route, destroy:() => resize.disconnect()};
  }
  global.PtoStoryAssignment = Object.freeze({canvas, drawer, detail});
})(window);
