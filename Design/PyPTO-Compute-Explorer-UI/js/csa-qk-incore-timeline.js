/* CSA qk_pv intra-core PIPE runtime timeline.
 * Pipeline → 选中一条核泳道 → 进入核内 → Runtime Trace。
 * 与「Runtime Trace / Structure / Instance」同一档：Runtime Trace 显示核内 PIPE 流水，
 * 阶段级 24 核泳道仍是上一级（工序流），通过「看 24 核泳道」回到那里。
 *
 * 数据模型（由 csa 场景展开）：
 *   lanes:  [{core, pipe}]
 *   events: [[start_us, dur_us, laneIndex, name]]
 *   phases: [{name, ts, dur}]
 *   span:   总时长 u
 */
(function (global) {
  'use strict';

  const PIPE_COLOR = {
    V: '#4a9b82',
    M: '#e05c4f',
    MTE2: '#c98a3a',
    MTE1: '#4b74a8',
    MTE3: '#7f9c94',
    FIX: '#8b7fa8',
    S: '#7c8694', SYNC: '#7c8694'
  };

  // 显示名：内部键仍是 'M'（颜色、分组、数据一律按 'M' 走），只在渲染文字时换名
  const PIPE_DISPLAY = { M: 'cube' };
  const pipeName = p => PIPE_DISPLAY[p] || p;

  function buildData(item, detail) {
    const model = global.PtoCsaQkPipelineInstance.getLogicalSchedule(item, detail);
    const lanes = [
      {core:'cube · AIC',pipe:'MTE2'}, {core:'cube · AIC',pipe:'M'}, {core:'cube · AIC',pipe:'FIX'},
      {core:'vector · AIV 0',pipe:'V'}, {core:'vector · AIV 0',pipe:'MTE3'},
      {core:'vector · AIV 1',pipe:'SYNC'}
    ];
    const events=model.events.map(e=>[e.start,e.duration,lanes.findIndex(l=>l.core.endsWith(e.core==='aic'?'AIC':e.core==='aiv0'?'AIV 0':'AIV 1')&&l.pipe===e.pipe),e.name,e.hb,e.slot]).filter(e=>e[2]>=0);
    return {lanes,events,phases:[],span:model.span};
  }
  const BANDS = [];

  const GUT = 208, RULER = 26, PH = 15, GH = 19, LH = 25, PAD = 16;
  const FONT = '-apple-system,BlinkMacSystemFont,"Helvetica Neue","PingFang SC",system-ui,sans-serif';
  const MONO = 'ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,monospace';

  function fmtDur(d) {
    if (d >= 100) return d.toFixed(1);
    if (d >= 10) return d.toFixed(2);
    return d.toFixed(3);
  }
  function fmtTick(t, step) {
    if (step < 0.01) return t.toFixed(3);
    if (step < 0.1) return t.toFixed(2);
    if (step < 1) return t.toFixed(1);
    return String(Math.round(t));
  }
  function niceStep(range, n) {
    const raw = range / Math.max(4, n);
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const c = [1, 2, 5, 10];
    for (let k = 0; k < c.length; k++) if (raw <= c[k] * p) return c[k] * p;
    return 10 * p;
  }
  function occupy(list, from, to) {
    const segs = list.map(e => [Math.max(e[0], from), Math.min(e[0] + e[1], to)])
      .filter(s => s[1] > s[0])
      .sort((a, b) => a[0] - b[0]);
    let total = 0, curS = null, curE = null;
    segs.forEach(s => {
      if (curS === null) { curS = s[0]; curE = s[1]; return; }
      if (s[0] <= curE) { curE = Math.max(curE, s[1]); return; }
      total += curE - curS; curS = s[0]; curE = s[1];
    });
    if (curS !== null) total += curE - curS;
    return total / (to - from);
  }

  function mount(host, options) {
    const opts = options || {};
    const DATA = buildData(opts.item || {valid:true,sparseBlock:0,validKvCount:128},opts.detail);
    const LANE_EVENTS = DATA.lanes.map(()=>[]);
    DATA.events.forEach(e=>LANE_EVENTS[e[2]].push(e));
    LANE_EVENTS.forEach(list=>list.sort((a,b)=>a[0]-b[0]));
    const span = DATA.span;
    let vs = 0, ve = span;
    let W = 0, H = 0, contentH = 0, dpr = 1;
    let rows = [];
    let hover = null, selected = null, drag = null;
    let raf = 0;

    host.innerHTML =
      '<div class="csa-it">' +
        '<div class="csa-it-bar">' +
          '<div class="csa-it-scope">' +
            '<b>核内 PIPE 流水</b>' +
            '<span class="csa-it-path">HB0 / HB1 · C2V / V2C</span>' +
            '<span class="csa-it-kpis" data-csa-it-kpis></span>' +
          '</div>' +
          '<div class="csa-it-tools">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-csa-it-zoom="out" aria-label="缩小时间轴">−</button>' +
            '<output data-csa-it-window></output>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-csa-it-zoom="in" aria-label="放大时间轴">＋</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-csa-it-fit>适应宽度</button>' +
          '</div>' +
        '</div>' +
        '<div class="csa-it-read" data-csa-it-read role="status" aria-live="polite"></div>' +
        '<div class="csa-it-chart" data-csa-it-chart>' +
          '<canvas role="img" aria-label="核内 PIPE 流水时间轴：cube 与 vector 两个核的 S、MTE1、MTE2、cube（矩阵单元）、MTE3、FIX、V 泳道，空白表示等待"></canvas>' +
          '<div class="csa-it-tip" data-csa-it-tip></div>' +
        '</div>' +
        '<div class="csa-it-foot">' +
          '<div class="csa-it-legend" data-csa-it-legend></div>' +
          '<button type="button" class="btn btn-ghost btn-sm csa-it-lanes" data-csa-it-lanes>看 24 核泳道 →</button>' +
        '</div>' +
        '<p class="csa-it-note">逻辑刻度 · 与 Instance 共用计算顺序；区间长度不代表实测耗时。</p>'  +
      '</div>';

    const chart = host.querySelector('[data-csa-it-chart]');
    const canvas = chart.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const tip = host.querySelector('[data-csa-it-tip]');
    const read = host.querySelector('[data-csa-it-read]');
    const kpis = host.querySelector('[data-csa-it-kpis]');
    const legend = host.querySelector('[data-csa-it-legend]');
    const windowOut = host.querySelector('[data-csa-it-window]');

    function X(t) { return GUT + (t - vs) / (ve - vs) * (W - GUT - PAD); }
    function T(px) { return vs + (px - GUT) / (W - GUT - PAD) * (ve - vs); }

    function buildRows() {
      rows = [];
      let y = RULER + 8;
      BANDS.forEach(b => {
        const segs = DATA.phases.filter(p => p.name === b.name);
        const sum = segs.reduce((a, p) => a + p.dur, 0);
        rows.push({ type: 'phase', name: b.name, segs, cover: sum / span, y, h: PH });
        y += PH + 3;
      });
      if (BANDS.length) y += 9;

      const cores = [];
      DATA.lanes.forEach(l => { if (!cores.includes(l.core)) cores.push(l.core); });
      cores.forEach(core => {
        const idxs = [];
        DATA.lanes.forEach((l, i) => { if (l.core === core) idxs.push(i); });
        let merged = [];
        idxs.forEach(i => { merged = merged.concat(LANE_EVENTS[i]); });
        rows.push({ type: 'group', core, util: occupy(merged, 0, span), y, h: GH });
        y += GH;
        idxs.forEach(i => {
          rows.push({ type: 'lane', lane: DATA.lanes[i], idx: i, util: occupy(LANE_EVENTS[i], 0, span), y, h: LH });
          y += LH;
        });
      });
      contentH = y + 26;
    }

    function resize() {
      if (!chart.clientWidth) return;
      dpr = global.devicePixelRatio || 1;
      W = chart.clientWidth;
      // 画布填满面板剩余高度；面板本身不矮于时间线的自然高度
      const used = host.querySelector('.csa-it-bar').offsetHeight
        + read.offsetHeight
        + host.querySelector('.csa-it-foot').offsetHeight
        + host.querySelector('.csa-it-note').offsetHeight
        + 20;
      H = Math.max(contentH, (host.clientHeight || 0) - used);
      chart.style.height = H + 'px';
      H = chart.clientHeight || H;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    }

    function roundRect(x, y, w, h, r) {
      r = Math.min(r, h / 2, w / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    function draw() {
      if (!W) return;
      ctx.clearRect(0, 0, W, H);
      const x0 = GUT, x1 = W - PAD;

      const step = niceStep(ve - vs, (x1 - x0) / 96);
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, RULER - 6, x1 - x0, H - RULER + 6); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.05)';
      ctx.lineWidth = 1;
      for (let g = Math.ceil(vs / step) * step; g <= ve + step * 0.001; g += step) {
        const gx = Math.round(X(g)) + 0.5;
        ctx.beginPath(); ctx.moveTo(gx, RULER - 6); ctx.lineTo(gx, H); ctx.stroke();
      }
      ctx.restore();

      rows.forEach(r => {
        if (r.type === 'group') {
          ctx.fillStyle = 'rgba(255,255,255,.03)';
          ctx.fillRect(0, r.y, W, r.h);
          ctx.strokeStyle = 'rgba(255,255,255,.05)';
          ctx.beginPath(); ctx.moveTo(0, r.y + 0.5); ctx.lineTo(W, r.y + 0.5); ctx.stroke();
        } else if (r.type === 'phase') {
          ctx.fillStyle = 'rgba(255,255,255,.014)';
          ctx.fillRect(x0, r.y + 2, x1 - x0, r.h - 4);
        }
      });

      ctx.save();
      ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, H); ctx.clip();

      rows.forEach(r => {
        if (r.type !== 'phase') return;
        r.segs.forEach(p => {
          const a = Math.max(x0, X(p.ts)), b = Math.min(x1, X(p.ts + p.dur));
          if (b - a < 0.5) return;
          ctx.fillStyle = 'rgba(201,138,58,.14)';
          ctx.fillRect(a, r.y + 4, Math.max(1, b - a), r.h - 8);
          ctx.strokeStyle = 'rgba(201,138,58,.42)';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(a) + 0.5, r.y + 4.5, Math.max(1, Math.round(b - a)) - 1, r.h - 9);
        });
      });

      rows.forEach(r => {
        if (r.type !== 'lane') return;
        const top = r.y + 4, hh = r.h - 9;
        ctx.fillStyle = 'rgba(255,255,255,.03)';
        ctx.fillRect(x0, top + hh - 1, x1 - x0, 1);
        const ev = LANE_EVENTS[r.idx];
        for (let k = 0; k < ev.length; k++) {
          const d = ev[k];
          const s = X(d[0]);
          if (s > x1) break;
          const w = Math.max(1.5, X(d[0] + d[1]) - s);
          ctx.fillStyle = PIPE_COLOR[r.lane.pipe] || '#7c8694';
          roundRect(s, top, w, hh, 2);
          ctx.fill();
          // Reveal labels as the time window expands into readable event widths.
          const left = Math.max(s, x0), right = Math.min(s + w, x1);
          const available = right - left - 10;
          if (ve - vs < span - 0.001 && available >= 30) {
            ctx.save();
            ctx.beginPath(); ctx.rect(left, top, right - left, hh); ctx.clip();
            ctx.font = '500 10px ' + FONT;
            ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillStyle = '#101214';
            let label = String(d[3]);
            if (ctx.measureText(label).width > available) {
              while (label.length && ctx.measureText(label + '…').width > available) label = label.slice(0, -1);
              label += '…';
            }
            ctx.fillText(label, left + 5, top + hh / 2);
            ctx.restore();
          }
        }
      });
      ctx.restore();

      [selected, hover && hover.ev ? { idx: hover.idx, ev: hover.ev } : null].forEach((hit, order) => {
        if (!hit) return;
        const row = rows.find(r => r.type === 'lane' && r.idx === hit.idx);
        if (!row) return;
        const s = X(hit.ev[0]), e = X(hit.ev[0] + hit.ev[1]);
        if (e < GUT || s > x1) return;
        ctx.save();
        ctx.beginPath(); ctx.rect(GUT, 0, x1 - GUT, H); ctx.clip();
        ctx.strokeStyle = order === 0 ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.55)';
        ctx.lineWidth = order === 0 ? 1.6 : 1.2;
        roundRect(s + 0.5, row.y + 4.5, Math.max(1.5, e - s) - 1, row.h - 10, 2);
        ctx.stroke();
        ctx.restore();
      });

      if (hover && !drag) {
        ctx.save();
        ctx.beginPath(); ctx.rect(GUT, 0, x1 - GUT, H); ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(hover.px) + 0.5, RULER - 6);
        ctx.lineTo(Math.round(hover.px) + 0.5, H);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#111214';
      ctx.fillRect(0, 0, GUT, H);
      ctx.strokeStyle = 'rgba(255,255,255,.09)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(GUT - 0.5, RULER - 6); ctx.lineTo(GUT - 0.5, H); ctx.stroke();

      /* ruler */
      ctx.font = '10px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let t = Math.ceil(vs / step) * step; t <= ve + step * 0.001; t += step) {
        const px = X(t);
        if (px < x0 - 0.5 || px > x1) continue;
        ctx.fillStyle = 'rgba(255,255,255,.38)';
        if (px - 12 < x0) {
          ctx.textAlign = 'left';
          ctx.fillText(fmtTick(t, step), x0 + 2, 12);
          ctx.textAlign = 'center';
        } else {
          ctx.fillText(fmtTick(t, step), px, 12);
        }
      }
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      ctx.font = '9.5px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('逻辑刻度', 10, 12);

      /* gutter labels */
      rows.forEach(r => {
        const cy = r.y + r.h / 2;
        if (r.type === 'group') {
          const isCube = r.core.indexOf('cube') === 0;
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = '500 11px ' + FONT;
          ctx.fillStyle = isCube ? 'rgba(232,131,111,.92)' : 'rgba(95,181,157,.95)';
          const name = isCube ? 'cube' : 'vector';
          ctx.fillText(name, 10, cy + 0.5);
          const headW = ctx.measureText(name).width;
          ctx.font = '10px ' + FONT;
          ctx.fillStyle = 'rgba(255,255,255,.4)';
          ctx.fillText(r.core.replace(/^(cube|vector) · /, ''), 13 + headW, cy + 0.5);
          ctx.textAlign = 'right';
          ctx.fillStyle = isCube ? 'rgba(232,131,111,.8)' : 'rgba(95,181,157,.85)';
          ctx.fillText('', GUT - 12, cy + 0.5);
        } else if (r.type === 'phase') {
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = '10px ' + FONT;
          ctx.fillStyle = 'rgba(255,255,255,.42)';
          ctx.fillText(r.name, 10, cy + 0.5);
          ctx.textAlign = 'right';
          ctx.fillStyle = r.cover === 0 ? 'rgba(255,255,255,.26)' : 'rgba(255,255,255,.4)';
          ctx.fillText((r.cover * 100).toFixed(1) + '%', GUT - 12, cy + 0.5);
        } else {
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = '11.5px ' + FONT;
          ctx.fillStyle = 'rgba(226,232,240,.9)';
          ctx.fillText(pipeName(r.lane.pipe), 18, cy);
          ctx.textAlign = 'right';
          ctx.font = '10px ' + FONT;
          ctx.fillStyle = r.util === 0 ? 'rgba(255,255,255,.26)' : 'rgba(255,255,255,.46)';
          ctx.fillText('', GUT - 12, cy);
          ctx.strokeStyle = 'rgba(255,255,255,.04)';
          ctx.beginPath(); ctx.moveTo(0, r.y + r.h - 0.5); ctx.lineTo(GUT, r.y + r.h - 0.5); ctx.stroke();
        }
      });

      rows.forEach(r => {
        if (r.type !== 'phase' || r.segs.length) return;
        ctx.save();
        ctx.beginPath(); ctx.rect(GUT, 0, W - GUT - PAD, H); ctx.clip();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = 'rgba(255,255,255,.1)';
        ctx.beginPath(); ctx.moveTo(GUT + 4, r.y + r.h / 2); ctx.lineTo(W - PAD - 4, r.y + r.h / 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,.3)';
        ctx.font = '10px ' + FONT;
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText('窗口内无装数区间', W - PAD - 8, r.y + r.h / 2);
        ctx.restore();
      });

      windowOut.textContent = (ve - vs >= 100 ? (ve - vs).toFixed(1) : (ve - vs).toFixed(2)) + ' u';
    }

    function laneAt(py) {
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (r.type === 'lane' && py >= r.y && py <= r.y + r.h) return r;
      }
      return null;
    }
    function lowerBound(list, t) {
      let lo = 0, hi = list.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (list[m][0] < t) lo = m + 1; else hi = m; }
      return lo;
    }

    function idleRead() {
      read.innerHTML = '<span>悬停查看单条区间；点击色块锁定一条，点击空白取消。</span>' +
        '<span class="csa-it-mono">' + DATA.events.length + ' 条区间 · HB0 / HB1</span>';
    }

    function hitRead(ev, lane) {
      const color = PIPE_COLOR[lane.pipe] || '#7c8694';
      const batch = ev[4] == null ? '共享 KV' : 'HB' + ev[4] + ' · Slot ' + ev[5];
      read.innerHTML = '<i class="csa-it-swatch" style="background:' + color + '"></i>' +
        '<b>' + pipeName(lane.pipe) + '</b>' +
        '<span class="csa-it-mono">' + fmtDur(ev[1]) + ' u</span>' +
        '<span class="csa-it-mono csa-it-dim">' + ev[0].toFixed(1) + ' → ' + (ev[0] + ev[1]).toFixed(1) + ' u</span>' +
        '<span>' + lane.core + '</span>' +
        '<span class="csa-it-mono csa-it-dim">' + batch + '</span>';
    }

    function onMove(e) {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;

      if (drag) {
        const dt = (drag.px - px) / (W - GUT - PAD) * drag.width;
        const w = drag.width;
        vs = drag.vs + dt;
        if (vs < 0) vs = 0;
        if (vs + w > span) vs = Math.max(0, span - w);
        ve = vs + w;
        canvas.style.cursor = 'grabbing';
        tip.style.opacity = 0;
        hover = null;
        draw();
        return;
      }

      if (px < GUT || px > W - PAD) { clearHover(); return; }
      const row = laneAt(py);
      if (!row) { clearHover(); return; }

      const t = T(px);
      const list = LANE_EVENTS[row.idx];
      const lb = lowerBound(list, t);
      let best = null, bestD = 1e9;
      for (let k = Math.max(0, lb - 3); k < Math.min(list.length, lb + 3); k++) {
        const d = list[k];
        const dist = t < d[0] ? d[0] - t : (t > d[0] + d[1] ? t - d[0] - d[1] : 0);
        if (dist < bestD) { bestD = dist; best = d; }
      }
      const pxPerUs = (W - GUT - PAD) / (ve - vs);
      if (!best || bestD * pxPerUs > 9) { clearHover(); return; }

      hover = { idx: row.idx, ev: best, px, py };
      canvas.style.cursor = 'pointer';
      draw();
      showTip(best, row);
    }

    function clearHover() {
      if (!hover) return;
      hover = null;
      tip.style.opacity = 0;
      canvas.style.cursor = 'default';
      draw();
    }

    function showTip(ev, row) {
      const color = PIPE_COLOR[row.lane.pipe] || '#7c8694';
      tip.innerHTML = '<b>' + ev[3] + ' · ' + fmtDur(ev[1]) + ' u</b>' +
        '<div class="csa-it-tip-line"><span style="color:' + color + '">●</span> ' + row.lane.core + '</div>' +
        '<div class="csa-it-tip-line">起 ' + ev[0].toFixed(1) + ' u · 止 ' + (ev[0] + ev[1]).toFixed(1) + ' u</div>' +
        '<div class="csa-it-tip-line">' + (ev[4]==null?'共享 KV':'HB'+ev[4]+' · Slot '+ev[5]) + '</div>';
      tip.style.opacity = 1;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let lx = hover.px + 14, ly = hover.py - th - 12;
      if (lx + tw > W - 8) lx = hover.px - tw - 14;
      if (lx < 8) lx = 8;
      if (ly < 8) ly = hover.py + 18;
      tip.style.left = lx + 'px';
      tip.style.top = ly + 'px';
    }

    function pick(e) {
      if (drag && drag.moved) return;
      if (!hover || !hover.ev) {
        if (selected) { selected = null; idleRead(); draw(); }
        return;
      }
      selected = { idx: hover.idx, ev: hover.ev };
      const row = rows.find(r => r.type === 'lane' && r.idx === hover.idx);
      if (row) hitRead(hover.ev, row.lane);
      draw();
    }

    function fit() { vs = 0; ve = span; draw(); }
    function zoomBy(k) {
      const c = (vs + ve) / 2;
      const w = Math.min(Math.max((ve - vs) * k, 2), span);
      vs = Math.max(0, c - w / 2);
      ve = vs + w;
      if (ve > span) { ve = span; vs = Math.max(0, span - w); }
      draw();
    }

    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mouseleave', () => { drag = null; clearHover(); });
    canvas.addEventListener('mousedown', e => {
      const rect = canvas.getBoundingClientRect();
      drag = { px: e.clientX - rect.left, vs, width: ve - vs, moved: false, x: e.clientX };
    });
    const onWinMove = e => {
      if (drag && Math.abs(e.clientX - drag.x) > 3) drag.moved = true;
    };
    const onWinUp = e => {
      if (!drag) return;
      const wasDrag = drag.moved, hadHover = hover;
      drag = null;
      canvas.style.cursor = hadHover ? 'pointer' : 'default';
      if (wasDrag) { draw(); return; }
      pick(e);
    };
    global.addEventListener('mousemove', onWinMove);
    global.addEventListener('mouseup', onWinUp);
    canvas.addEventListener('dblclick', fit);
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const frac = Math.min(1, Math.max(0, (px - GUT) / (W - GUT - PAD)));
      const anchor = vs + frac * (ve - vs);
      const k = Math.exp(e.deltaY * 0.0016);
      const w = Math.min(Math.max((ve - vs) * k, 2), span);
      vs = anchor - frac * w;
      if (vs < 0) vs = 0;
      if (vs + w > span) vs = Math.max(0, span - w);
      ve = vs + w;
      draw();
    }, { passive: false });

    host.addEventListener('click', e => {
      const zoomBtn = e.target.closest('[data-csa-it-zoom]');
      if (zoomBtn) { zoomBy(zoomBtn.dataset.csaItZoom === 'in' ? 0.6 : 1 / 0.6); return; }
      if (e.target.closest('[data-csa-it-fit]')) { fit(); return; }
      if (e.target.closest('[data-csa-it-lanes]')) { opts.onOpenLanes && opts.onOpenLanes(); }
    });

    kpis.innerHTML = '';

    const order = ['M', 'V', 'MTE2', 'MTE3', 'FIX', 'SYNC'];
    legend.innerHTML = order.map(p =>
      '<span><i style="background:' + PIPE_COLOR[p] + '"></i>' + pipeName(p) + '</span>'
    ).join('') + '<span class="csa-it-note-inline">实色 = 计算 / 搬运 · SYNC = 协议握手</span>';

    buildRows();
    idleRead();
    resize();

    const ro = global.ResizeObserver ? new global.ResizeObserver(() => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { raf = 0; resize(); });
    }) : null;
    if (ro) ro.observe(host);

    return {
      resize,
      destroy() {
        if (ro) ro.disconnect();
        if (raf) cancelAnimationFrame(raf);
        global.removeEventListener('mousemove', onWinMove);
        global.removeEventListener('mouseup', onWinUp);
      }
    };
  }

  global.PtoCsaQkIncoreTimeline = Object.freeze({ mount });
})(window);
