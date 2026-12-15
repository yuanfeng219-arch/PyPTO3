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
    const width = w * scale,
      height = b.h * scale;
    if (b.kind !== 'op-pill') {
      const label = el.querySelector('b');
      const text =
        width < 70
          ? b.title.startsWith('tpush')
            ? '↑'
            : '↓'
          : width < 124
          ? b.title.split(' ')[0]
          : b.title;
      if (label && label.textContent !== text) label.textContent = text;
      el.classList.toggle('story-transport', width < 124);
      return;
    }
    // Layout is in world units. A camera-only change must not rebuild the SVG.
    const h = Math.min(b.h, w * 0.52);
    const slot = el.querySelector('.story-op');
    const tick = h * scale < 12;
    el.classList.toggle('story-tick', tick);
    slot.hidden = tick;
    if (tick) return;
    if (n.glyphWidth !== w) {
      const svg = global.PtoOpGlyph.render({
        id: b.uid,
        category: b.icon,
        label: b.title,
        width: w,
        height: h,
      });
      slot.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${svg}</svg>`;
      n.glyphWidth = w;
      n.label = b.title;
      n.title = slot.querySelector('text');
      n.title.setAttribute('x', w / 2 + h * 0.37);
      n.icon = Array.from(slot.querySelectorAll('circle,path'), (part) => [
        part,
        part.getAttribute('transform') || '',
      ]);
    }
    const available = (w - h) * scale - 5;
    const short = names[b.symbol] || '';
    const label = [b.title, short].find((name) => textWidth(name) * 10.5 <= available) || '';
    if (n.label !== label) {
      n.label = label;
      n.title.textContent = label;
      for (const [part, transform] of n.icon) {
        part.setAttribute('transform', label ? transform : `translate(${(w - h) / 2} 0) ` + transform);
      }
    }
    if (label) {
      const size = Math.min(13, Math.max(10.5, (height * 5) / 16), available / textWidth(label));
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
    info.innerHTML = '<span></span><output aria-live="polite"></output>';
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
    }
    function describe(active, runtime, trace) {
      const summary = info.firstElementChild,
        readout = info.lastElementChild;
      const group = trace ? 'G' + String(trace.group).padStart(2, '0') + ' · ' : '';
      const caption =
        group + (runtime && trace ? `实测跨度 ${trace.span.toFixed(2)} μs · 算子时长推算` : '逻辑步');
      if (summary.textContent !== caption) summary.textContent = caption;
      readout.replaceChildren();
      if (!active) return;
      if (active.kind === 'op-pill') {
        readout.innerHTML = global.PtoStoryGraph.glyph(
          { symbol: active.uid, title: active.title, role: 'operation', w: 220, h: 36 },
          active.icon
        );
      } else readout.textContent = active.title;
      readout.append(
        ' ' +
          active.subtitle +
          (runtime && active.runtime ? ' · ' + active.runtime.tip.split('推算 ').at(-1) : '')
      );
    }
    return { scale, describe };
  }

  global.PtoStoryPipeline = Object.freeze({ mount, covered, legend, mix, reveal });
})(window);
