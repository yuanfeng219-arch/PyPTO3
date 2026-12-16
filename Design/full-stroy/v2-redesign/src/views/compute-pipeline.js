/* Story presentation adapter. The Explorer retains ownership of timing, camera and focus. */
(function (global) {
  'use strict';
  const names = {
    window: 'Window KV',
    selected: 'CMP KV',
    'q-view': 'Q',
    qk: 'QK',
    score: 'Scale',
    'row-max': 'Max',
    exp: 'Exp',
    'row-sum': 'Sum',
    cast: 'BF16',
    pv: 'PV',
    'partial-write': 'Store',
    'invalid-block': 'Skip',
  };

  // Only a canonical operation with the same output and sample may reuse Graph evidence.
  function covered(context, d, shape) {
    return (
      context.candidate === '#4' &&
      context.input === 'precision-seed-43-full-v2' &&
      context.workItem === 'rank0/token0/SB0/HB0' &&
      context.reference === 'same-input-fp64-full-v2' &&
      d.item?.id === 0 &&
      d.item.token === 0 &&
      d.item.sparseBlock === 0 &&
      d.item.valid &&
      (d.item.rank ?? 0) === 0 &&
      d.hb === 0 &&
      d.sb === 0 &&
      d.key !== 'handshake' &&
      d.outputSymbol === d.curr &&
      shape?.join(',') === d.output.join(',')
    );
  }

  function legend(lens, infos) {
    const { minValid, maxValid } = infos;
    const items =
      lens === 'static'
        ? `<span><i class="is-task-ruler"></i>每组 ${minValid}–${maxValid} 个有效任务</span><span><i class="is-static-ref"></i>等权均值</span>`
        : '<span><i class="is-sc-sb0"></i>SB0 滑窗</span><span><i class="is-sc-cmp"></i>CMP 压缩</span><span>色段按代价估算 1∶5 · AIC 耗时实测</span><span><i class="is-static-ref"></i>等权预期</span>';
    return `<div class="csa-rt-micro-bar"><div class="csa-rt-legend">${items}</div></div>`;
  }

  function mix(row, sb, cmp, sw, cw) {
    const share = (a, b) =>
      a + b ? [a, b].map((v) => ((100 * v) / (a + b)).toFixed(1) + '%').join(' / ') : '—';
    return (
      row('有效任务', `SB0 ${sb} · CMP ${cmp}`) +
      row('任务占比', share(sb, cmp)) +
      row('估算代价占比', share(sw, cw))
    );
  }

  function reveal(rows) {
    const selected = rows.querySelector('.csa-rt-row.is-selected');
    if (!selected) return;
    const box = selected.getBoundingClientRect(),
      area = rows.getBoundingClientRect();
    if (box.top < area.top || box.bottom > area.bottom) {
      rows.scrollTop += box.top - area.top - (area.height - box.height) / 2;
    }
  }

  // Use screen pixels for type decisions. The button remains the exact interval.
  function paintEvent(n, scale) {
    const { block: b, el, w } = n;
    const width = w * scale;
    if (b.transfer) {
      // UX3 handoff terminal: channel determines direction, operation determines the endpoint.
      if (!n.terminal) {
        const direction = b.transfer.split('_')[0];
        el.classList.add('story-transport');
        el.innerHTML = `<span class="pu-handoff-terminal">
          <span class="pu-channel-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v18M4 13l8 8 8-8"/></svg></span>
          <strong></strong><small>${b.syncOut ? 'push' : 'pop'}</small>
        </span>`;
        n.terminal = el.firstElementChild;
        n.terminal.dataset.direction = direction;
        n.terminal.querySelector('strong').textContent = direction;
      }
      // Scale the whole face, never collapse the labels into a vertical stack.
      const compact = w < 92 || width < 57;
      // Short transfers are point markers. Keep the time anchor and leave the adjacent Store clear.
      const size = compact ? Math.max(Math.min(w, 32), Math.min(38, 24 / scale)) : w;
      el.style.minWidth = size > w ? size + 'px' : '';
      el.style.marginLeft = (w - size) * (b.syncOut && b.core === 'aiv0' ? 1 : .5) + 'px';
      const factor = compact ? Math.min(38, size) / 32 : Math.min(1, w / 110);
      n.terminal.classList.toggle('is-marker', compact);
      n.terminal.style.width = (compact ? 32 : w / factor) + 'px';
      n.terminal.style.transform = 'scale(' + factor + ')';
      return;
    }
    if (b.kind !== 'op-pill') return;
    // All OPs share one height. The button and surface keep the projected time interval.
    const h = 34;
    if (!n.surface) {
      const slot = el.querySelector('.story-op');
      const glyph = global.PtoOpGlyph.render({
        id: b.uid,
        category: b.icon,
        label: b.title,
        width: b.w,
        height: h,
      });
      slot.style.height = h + 'px';
      slot.innerHTML = `<svg aria-hidden="true">${glyph}</svg>`;
      n.surface = slot.querySelector('[data-op-surface="capsule"]');
      n.title = slot.querySelector('text');
      n.icon = Array.from(slot.querySelectorAll('circle,path'), part => [
        part, part.getAttribute('transform') || '',
      ]);
    }
    const resized = n.glyphWidth !== w;
    if (resized) {
      n.glyphWidth = w;
      n.surface.setAttribute('rx', Math.min(w, h) / 2);
      n.surface.setAttribute('width', w);
      n.title.setAttribute('x', w / 2 + h * 0.37);
    }
    const available = (w - h) * scale - 5;
    const label = [b.title, names[b.symbol]].find(name => name && textWidth(name) * 10.5 <= available) || '';
    if (n.label !== label || (resized && !label)) {
      n.label = label;
      n.title.textContent = label;
      // Center the original badge when text cannot fit, shrinking only the icon group.
      const center = `translate(${w / 2} ${h / 2}) scale(${Math.min(1.25, w / 25)}) translate(${-h / 2} ${-h / 2}) `;
      for (const [part, transform] of n.icon) {
        part.setAttribute('transform', label ? transform : center + transform);
      }
    }
    if (label) {
      const size = Math.min(13, Math.max(12, (h * scale * 5) / 16), available / textWidth(label));
      n.title.setAttribute('font-size', size / scale);
    }
  }

  // Measure each distinct name once, without forcing layout between SVG writes.
  const widths = new Map();
  let measure;
  function textWidth(label) {
    if (!measure) {
      measure = document.createElement('canvas').getContext('2d');
      measure.font = '500 100px Arial, sans-serif';
    }
    if (!widths.has(label)) widths.set(label, measure.measureText(label).width / 100);
    return widths.get(label);
  }

  function mount(host, stepper) {
    const info = document.createElement('div');
    const back = host.parentElement.querySelector('[data-qp-back]');
    if (back) back.innerHTML = global.PtoStoryGraph.icon('previous') + '核间总览';
    info.className = 'story-time';
    info.innerHTML = `<span></span>
      <span class="story-op-key" aria-label="算子图例">
        <span data-op-category="cache">读写</span>
        <span data-op-category="reshape">切片与转换</span>
        <span data-op-category="matmul">矩阵乘</span>
        <span data-op-category="activation">逐元素</span>
        <span data-op-category="reduce">归约</span>
      </span>`;
    const viewport = host.querySelector('.viz2-pi-viewport');
    const tip = document.createElement('div');
    tip.className = 'story-event-tip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    viewport.append(tip);
    let anchor;
    function placeTip() {
      if (!anchor || tip.hidden) return;
      const box = anchor.getBoundingClientRect(), area = viewport.getBoundingClientRect();
      const x = box.left - area.left + (box.width - tip.offsetWidth) / 2;
      const above = box.top - area.top - tip.offsetHeight - 8;
      const y = above >= 8 ? above : box.bottom - area.top + 8;
      tip.style.left = Math.max(8, Math.min(x, area.width - tip.offsetWidth - 8)) + 'px';
      tip.style.top = Math.max(8, Math.min(y, area.height - tip.offsetHeight - 8)) + 'px';
    }
    viewport.addEventListener('keydown', e => { if (e.key === 'Escape') tip.hidden = true; });
    host.append(info);
    if (stepper) {
      stepper.querySelector('[data-qp-prev]').innerHTML = global.PtoStoryGraph.icon('previous');
      stepper.querySelector('[data-qp-next]').innerHTML = global.PtoStoryGraph.icon('next');
      host.append(stepper);
    }
    let previous;
    function scale(scene, nodes, factor, force = false) {
      if (!nodes || (!force && previous === factor)) return;
      previous = factor;
      scene.style.setProperty('--unit', 1 / factor + 'px');
      scene.classList.toggle('story-overview', factor < 0.85);
      scene.classList.toggle('story-mini', factor < 0.5);
      for (const axis of scene.querySelectorAll('[data-time-axis]')) {
        let last = -Infinity;
        for (const mark of axis.querySelectorAll('.viz2-pi-axis__mark')) {
          const x = parseFloat(mark.style.left) * factor;
          mark.hidden = x - last < (axis.dataset.timeAxis === 'runtime' ? 52 : 30);
          if (!mark.hidden) last = x;
        }
      }
      for (const node of nodes.values()) paintEvent(node, factor);
      placeTip();
    }
    function describe(node, runtime, trace) {
      const group = trace ? 'G' + String(trace.group).padStart(2, '0') + ' · ' : '';
      const caption = group + (runtime && trace ? `实测跨度 ${trace.span.toFixed(2)} μs · 算子时长推算` : '逻辑步');
      if (info.firstElementChild.textContent !== caption) info.firstElementChild.textContent = caption;
      anchor = node?.el;
      tip.hidden = !anchor;
      if (!anchor) return;
      const active = node.block;
      tip.replaceChildren();
      if (!node.terminal) {
        tip.innerHTML = global.PtoStoryGraph.glyph(
          { symbol: active.uid, title: active.title, role: 'operation', w: 220, h: 36 },
          active.icon
        );
      } else {
        const face = node.terminal.cloneNode(true);
        face.classList.remove('is-marker');
        face.removeAttribute('style');
        face.style.setProperty('--transfer-color', anchor.style.getPropertyValue('--transfer-color'));
        tip.append(face, active.title);
      }
      const details = document.createElement('div');
      details.textContent = active.core.toUpperCase() + ' · ' + active.pipe.toUpperCase() + ' · ' +
        active.subtitle + (runtime && active.pipe === 'cube' ? ' · K0–K3' : '');
      tip.append(details);
      if (active.debugTip) tip.append(active.debugTip);
      if (runtime && active.runtime) {
        const time = document.createElement('div');
        time.textContent = active.runtime.tip.split('\n').at(-1);
        tip.append(time);
      }
      placeTip();
    }
    return { scale, describe, paintEvent };
  }

  global.PtoStoryPipeline = Object.freeze({ mount, covered, legend, mix, reveal });
})(window);
