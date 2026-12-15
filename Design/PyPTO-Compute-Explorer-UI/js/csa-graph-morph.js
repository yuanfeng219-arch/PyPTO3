/* Structure <-> Instance motion layer.
 *
 * Both views render the same canonical qk_pv objects. This layer never swaps
 * snapshots or cross-fades two finished graphs: every item below is one
 * canonical object (or one concrete hb/segment instance of it) that keeps its
 * own box, glyph and card across the transition. One template object may grow
 * into several concrete instances; several instances gather back into one
 * template object. Edges are re-routed every frame from the moving endpoints.
 *
 * Identity is the canonical id in PtoCsaCanonicalQk (`node.symbol`), not the
 * screen label or proximity. See docs/graph-structure-instance-morph.md.
 */
(function (global) {
  'use strict';

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const smooth = (a, b, t) => {
    const x = clamp((t - a) / (b - a || 1), 0, 1);
    return x * x * (3 - 2 * x);
  };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reducedMotion = () => !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

  let active = null;
  let lastMapping = null;

  function vocab() {
    const map = new Map();
    (global.PtoCsaCanonicalQk?.nodes || []).forEach(n => map.set(n.id, { name: n.name, type: n.type }));
    return map;
  }

  function box(n) {
    return { x: n.x, y: n.y, w: n.w, h: n.h };
  }

  function boxAt(item, e) {
    return {
      x: lerp(item.fromBox.x, item.toBox.x, e),
      y: lerp(item.fromBox.y, item.toBox.y, e),
      w: lerp(item.fromBox.w, item.toBox.w, e),
      h: lerp(item.fromBox.h, item.toBox.h, e),
    };
  }

  function frameStyle(frame) {
    return frame?.template ? 'structure' : 'instance';
  }

  function prepareMapping(from, to) {
    const canonical = vocab();
    const mapping = { style: { from: frameStyle(from), to: frameStyle(to) }, pairs: 0, expansions: [], gathers: [], enters: [], exits: [], rejected: [] };
    const srcBy = new Map(), tgtBy = new Map();
    const push = (map, key, value) => { if (!map.has(key)) map.set(key, []); map.get(key).push(value); };
    from.nodes.forEach(n => push(srcBy, n.key, n));
    to.nodes.forEach(n => push(tgtBy, n.key, n));

    const valid = (s, t) => {
      const entry = canonical.get(s.key);
      const tEntry = canonical.get(t.key);
      if (!entry || !tEntry) { mapping.rejected.push({ key: s.key || t.key, reason: 'not in PtoCsaCanonicalQk' }); return false; }
      // A canonical id is the key. Title/role are cross-checks so a renamed or
      // visually adjacent node can never be silently paired.
      if (s.title !== entry.name || t.title !== tEntry.name) {
        mapping.rejected.push({ key: s.key, reason: 'canonical name mismatch', source: s.title, target: t.title });
        return false;
      }
      const sRole = s.role === 'operation' ? 'operation' : 'activation';
      const tRole = t.role === 'operation' ? 'operation' : 'activation';
      if (sRole !== tRole) { mapping.rejected.push({ key: s.key, reason: 'role mismatch' }); return false; }
      return true;
    };

    const items = [];
    const usedSrc = new Set();
    const byTargetId = new Map();
    const bySourceId = new Map();
    let seq = 0;

    const addItem = (source, target, opts = {}) => {
      const item = {
        id: 'cgm-' + (seq++),
        key: (target || source).key,
        title: (target || source).title,
        role: (target || source).role,
        hb: (target || source).hb,
        segment: (target || source).segment,
        fromId: source?.id || null,
        toId: target?.id || null,
        fromBox: source ? box(source) : box(target),
        toBox: target ? box(target) : box(source),
        fromHtml: source?.html || '',
        toHtml: target?.html || '',
        enter: !!opts.enter,
        exit: !!opts.exit,
        duplicate: !!opts.duplicate,
        targetNode: target || null,
        sourceNode: source || null,
      };
      items.push(item);
      if (target) {
        if (!byTargetId.has(target.id)) byTargetId.set(target.id, []);
        byTargetId.get(target.id).push(item);
      }
      if (source) {
        if (!bySourceId.has(source.id)) bySourceId.set(source.id, []);
        bySourceId.get(source.id).push(item);
      }
      return item;
    };

    // Every concrete target owns one item. Extra sources of a many-to-one
    // group gather into that same target and are retired at the end.
    for (const target of to.nodes) {
      const sources = (srcBy.get(target.key) || []).filter(s => valid(s, target));
      if (!sources.length) {
        addItem(null, target, { enter: true });
        mapping.enters.push({ key: target.key, title: target.title });
        continue;
      }
      sources.sort((a, b) => (a.hb ?? 0) - (b.hb ?? 0) || (a.segment ?? 0) - (b.segment ?? 0) || String(a.id).localeCompare(String(b.id)));
      sources.forEach((source, index) => {
        usedSrc.add(source.id);
        addItem(source, target, { duplicate: index > 0 });
        if (index === 0 && sources.length > 1) mapping.gathers.push({ key: target.key, title: target.title, sources: sources.map(s => s.id), target: target.id });
      });
      if (sources.length === 1 && (tgtBy.get(target.key) || []).length > 1) {
        const entry = mapping.expansions.find(x => x.key === target.key);
        if (entry) entry.targets.push(target.id);
        else mapping.expansions.push({ key: target.key, title: target.title, source: sources[0].id, targets: [target.id] });
      } else if (sources.length === 1) mapping.pairs += 1;
    }

    // Context that has no counterpart (e.g. the inactive KV read branch on a
    // valid item) leaves gently in place; it is never merged into another
    // object.
    for (const source of from.nodes) {
      if (usedSrc.has(source.id)) continue;
      addItem(source, null, { exit: true });
      mapping.exits.push({ key: source.key, title: source.title, id: source.id });
    }

    // Edges are grouped by canonical endpoint ids. One template edge may
    // duplicate into per-hb/per-segment edges; several instance edges may
    // gather into the template edge.
    const srcEdgesByPair = new Map();
    const pairKey = (a, b) => a + '\u0000' + b;
    for (const e of from.edges) {
      const k = pairKey(e.fromKey, e.toKey);
      if (!srcEdgesByPair.has(k)) srcEdgesByPair.set(k, []);
      srcEdgesByPair.get(k).push(e);
    }
    const usedSrcEdges = new Set();
    const edgeItems = [];
    const primaryTarget = id => (byTargetId.get(id) || [])[0];
    const primarySource = id => (bySourceId.get(id) || [])[0];
    const targetEdgeCounts = new Map();
    for (const te of to.edges) {
      const k = pairKey(te.fromKey, te.toKey);
      targetEdgeCounts.set(k, (targetEdgeCounts.get(k) || 0) + 1);
    }

    for (const te of to.edges) {
      const pair = pairKey(te.fromKey, te.toKey);
      const fromItem = primaryTarget(te.fromId) || null;
      const toItem = primaryTarget(te.toId) || null;
      if (!fromItem || !toItem) continue;
      const candidates = (srcEdgesByPair.get(pair) || []).filter(se => {
        const source = from.nodes.find(n => n.id === se.fromId);
        const target = to.nodes.find(n => n.id === te.toId);
        return !source || !target || source.hb == null || target.hb == null || source.hb === target.hb;
      });
      // One source edge expanding into several concrete edges follows the
      // target endpoints. Several instance edges gathering into one template
      // edge follows the converging source instances.
      const gather = candidates.length > (targetEdgeCounts.get(pair) || 0);
      if (!candidates.length) {
        edgeItems.push({ id: 'cgme-' + edgeItems.length, fromItem, toItem, sourceEdge: null, targetEdge: te, enter: true, duplicate: false });
      } else {
        candidates.forEach((se, index) => {
          const sFrom = primarySource(se.fromId), sTo = primarySource(se.toId);
          usedSrcEdges.add(se.idx);
          edgeItems.push({
            id: 'cgme-' + edgeItems.length,
            fromItem: gather && sFrom ? sFrom : fromItem,
            toItem: gather && sTo ? sTo : toItem,
            sourceEdge: se,
            targetEdge: te,
            enter: false,
            duplicate: index > 0,
          });
        });
      }
    }
    for (const se of from.edges) {
      if (usedSrcEdges.has(se.idx)) continue;
      const fromItem = primarySource(se.fromId), toItem = primarySource(se.toId);
      if (!fromItem || !toItem) continue;
      edgeItems.push({ id: 'cgme-' + edgeItems.length, fromItem, toItem, sourceEdge: se, targetEdge: null, enter: false, duplicate: false, exit: true });
    }

    mapping.nodes = { source: from.nodes.length, target: to.nodes.length, items: items.length };
    mapping.edges = { source: from.edges.length, target: to.edges.length, items: edgeItems.length };
    return { items, edgeItems, mapping };
  }

  function edgePathFromBoxes(style, fromBox, toBox, edge, index, allBoxes) {
    if (style === 'structure' && global.PtoCsaStructureGraph) {
      const from = { ...fromBox, symbol: edge.fromKey };
      const to = { ...toBox, symbol: edge.toKey };
      return global.PtoCsaStructureGraph.route({ from, to, kind: edge.kind || 'data' }, index || 0);
    }
    if (global.PtoCsaInstanceGraph) {
      const from = { ...fromBox, symbol: edge.fromKey };
      const to = { ...toBox, symbol: edge.toKey };
      return global.PtoCsaInstanceGraph.edgePath({ from, to, kind: edge.kind || 'data' }, allBoxes || []);
    }
    return `M${fromBox.x} ${fromBox.y}H${toBox.x}`;
  }

  function frameRect(frame) {
    return frame?.clip || frame?.viewport || { left: 0, top: 0, width: 0, height: 0 };
  }

  function buildChrome(frame, name) {
    const wrap = document.createElement('div');
    wrap.className = 'cgm-chrome-layer';
    const chrome = frame.chrome || {};
    if (chrome.raw) {
      wrap.innerHTML = chrome.raw;
      wrap.dataset.chrome = name;
      return wrap;
    }
    const groups = [chrome.loop ? `<svg class="cgm-chrome-svg" width="${frame.width}" height="${frame.height}" viewBox="0 0 ${frame.width} ${frame.height}">${chrome.loop}</svg>` : '',
      (chrome.trunks || []).length ? `<svg class="cgm-chrome-svg" width="${frame.width}" height="${frame.height}" viewBox="0 0 ${frame.width} ${frame.height}">${chrome.trunks.join('')}</svg>` : '',
      ...(chrome.brackets || []), ...(chrome.bands || []), ...(chrome.ranks || [])];
    wrap.innerHTML = groups.join('');
    wrap.dataset.chrome = name;
    return wrap;
  }

  function play(from, to, options = {}) {
    cancel();
    if (!from || !to) { options.onDone?.(); return null; }
    if (reducedMotion()) { options.onDone?.(); return null; }

    const { items, edgeItems, mapping } = prepareMapping(from, to);
    lastMapping = mapping;

    const root = document.createElement('div');
    root.className = 'csa-graph-morph';
    root.setAttribute('aria-hidden', 'true');
    root.dataset.morphFrom = from.kind;
    root.dataset.morphTo = to.kind;

    const scene = document.createElement('div');
    scene.className = 'cgm-scene';
    root.append(scene);

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'cgm-edges');
    svg.setAttribute('width', '1');
    svg.setAttribute('height', '1');
    svg.innerHTML = `<defs>
      <marker id="cgm-arrow-structure" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M1 1L7 4L1 7" fill="none" stroke="#8c929c"/></marker>
      <marker id="cgm-arrow-instance" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0 0L8 4L0 8Z" fill="context-stroke"/></marker>
    </defs>`;
    scene.append(svg);

    const chromeFrom = buildChrome(from, 'from');
    const chromeTo = buildChrome(to, 'to');
    chromeTo.style.opacity = '0';
    scene.append(chromeFrom, chromeTo);

    const nodeLayer = document.createElement('div');
    nodeLayer.className = 'cgm-nodes';
    scene.append(nodeLayer);

    const nodeEls = new Map();
    const frag = document.createDocumentFragment();
    for (const item of items) {
      const el = document.createElement('div');
      el.className = 'cgm-node';
      el.dataset.key = item.key;
      if (item.duplicate) el.dataset.gather = 'duplicate';
      if (item.enter) el.dataset.enter = '1';
      if (item.exit) el.dataset.exit = '1';
      const fromLayer = document.createElement('div');
      fromLayer.className = 'cgm-layer cgm-layer-from';
      fromLayer.innerHTML = item.fromHtml;
      const toLayer = document.createElement('div');
      toLayer.className = 'cgm-layer cgm-layer-to';
      toLayer.innerHTML = item.toHtml;
      toLayer.style.opacity = item.enter ? '1' : '0';
      el.append(fromLayer, toLayer);
      frag.append(el);
      nodeEls.set(item.id, { el, fromLayer, toLayer });
    }
    nodeLayer.append(frag);

    const edgeEls = [];
    for (const edge of edgeItems) {
      const sourcePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      sourcePath.setAttribute('class', 'cgm-edge');
      sourcePath.dataset.style = mapping.style.from;
      sourcePath.setAttribute('marker-end', mapping.style.from === 'structure' ? 'url(#cgm-arrow-structure)' : 'url(#cgm-arrow-instance)');
      const targetPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      targetPath.setAttribute('class', 'cgm-edge');
      targetPath.dataset.style = mapping.style.to;
      targetPath.setAttribute('marker-end', mapping.style.to === 'structure' ? 'url(#cgm-arrow-structure)' : 'url(#cgm-arrow-instance)');
      targetPath.style.opacity = '0';
      if (edge.sourceEdge?.precisionType) sourcePath.dataset.precisionTypeEdge = edge.sourceEdge.precisionType;
      if (edge.targetEdge?.precisionType) targetPath.dataset.precisionTypeEdge = edge.targetEdge.precisionType;
      svg.append(sourcePath, targetPath);
      edgeEls.push({ edge, sourcePath, targetPath });
    }

    const duration = Number.isFinite(options.duration) ? options.duration : (Number(global.__CGM_DURATION__) || 460);
    const state = {
      root, scene, chromeFrom, chromeTo,
      items, edgeItems, edgeEls, nodeEls, mapping,
      from, to, duration, start: 0, raf: 0, e: 0, held: false,
      onDone: options.onDone, finish: null,
    };
    state.finish = () => finish(state);
    active = state;

    const currentBoxes = e => {
      const boxes = [];
      for (const item of items) boxes.push(boxAt(item, e));
      for (const edge of edgeItems) {
        boxes.push(boxAt(edge.fromItem, e));
        boxes.push(boxAt(edge.toItem, e));
      }
      return boxes;
    };

    const paint = e => {
      state.e = e;
      const scale = lerp(from.camera.scale, to.camera.scale, e);
      const tx = lerp(from.viewport.left + from.camera.x, to.viewport.left + to.camera.x, e);
      const ty = lerp(from.viewport.top + from.camera.y, to.viewport.top + to.camera.y, e);
      scene.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
      // Clip the flying objects to the canvas beside the shared Tensor drawer so
      // an open inspector is never covered or torn down during the transition.
      const fr = frameRect(from), tr = frameRect(to);
      const cl = lerp(fr.left, tr.left, e), ct = lerp(fr.top, tr.top, e);
      let cr = lerp(fr.left + fr.width, tr.left + tr.width, e);
      let cb = lerp(fr.top + fr.height, tr.top + tr.height, e);
      // The shared Tensor panel is a sibling of the graph viewport and now docks
      // to the right edge; clip horizontally instead of shortening the canvas.
      const panel = global.document.querySelector('.csa-graph-instance-host .csa-tensor-stage:not([hidden]),.csa-canonical-template-host .csa-tensor-stage:not([hidden])');
      const panelRect = panel?.getBoundingClientRect();
      if (panelRect && panelRect.height > 0) {
        const side = panelRect.width < global.innerWidth * .62 && panelRect.height > global.innerHeight * .5;
        if (side) cr = Math.min(cr, panelRect.left - 1);
        else cb = Math.min(cb, panelRect.top - 1);
      }
      root.style.clipPath = `inset(${Math.max(0, ct)}px ${Math.max(0, global.innerWidth - cr)}px ${Math.max(0, global.innerHeight - cb)}px ${Math.max(0, cl)}px)`;
      root.dataset.progress = e.toFixed(3);

      chromeFrom.style.opacity = String(1 - smooth(0.05, 0.5, e));
      chromeTo.style.opacity = String(smooth(0.5, 0.95, e));

      const boxes = currentBoxes(e);
      for (const item of items) {
        const ui = nodeEls.get(item.id);
        const b = boxAt(item, e);
        ui.el.style.left = b.x + 'px';
        ui.el.style.top = b.y + 'px';
        ui.el.style.width = b.w + 'px';
        ui.el.style.height = b.h + 'px';
        let opacity = 1;
        if (item.enter) opacity = smooth(0, 0.45, e);
        else if (item.exit) opacity = 1 - smooth(0.55, 1, e);
        else if (item.duplicate) opacity = 1 - smooth(0.25, 0.6, e);
        ui.el.style.opacity = String(opacity);
        // The two representations keep one moving box. Their content changes
        // in a very short window at the midpoint so labels do not double for
        // most of the flight, while the geometry itself stays continuous.
        const blend = item.enter ? 1 : item.exit ? 0 : smooth(0.46, 0.54, e);
        if (item.enter) {
          ui.fromLayer.style.opacity = '0';
          ui.toLayer.style.opacity = '1';
        } else if (item.exit) {
          ui.fromLayer.style.opacity = '1';
          ui.toLayer.style.opacity = '0';
        } else {
          ui.fromLayer.style.opacity = String(1 - blend);
          ui.toLayer.style.opacity = String(blend);
        }
      }

      for (const { edge, sourcePath, targetPath } of edgeEls) {
        const fb = boxAt(edge.fromItem, e), tb = boxAt(edge.toItem, e);
        const sourceBox = edge.sourceEdge ? fb : boxAt(edge.fromItem, e);
        const targetBox = tb;
        let opacity = Math.min(
          edge.fromItem ? (edge.fromItem.duplicate ? 1 - smooth(0.25, 0.6, e) : edge.fromItem.exit ? 1 - smooth(0.45, 1, e) : 1) : 1,
          edge.toItem ? (edge.toItem.enter ? smooth(0, 0.55, e) : 1) : 1
        );
        const sourceStyle = edge.sourceEdge ? mapping.style.from : mapping.style.to;
        const targetStyle = edge.targetEdge ? mapping.style.to : mapping.style.from;
        const dSource = edge.sourceEdge ? edgePathFromBoxes(sourceStyle, sourceBox, targetBox, edge.sourceEdge, edge.sourceEdge.idx, boxes) : '';
        const dTarget = edge.targetEdge ? edgePathFromBoxes(targetStyle, sourceBox, targetBox, edge.targetEdge, edge.targetEdge.idx, boxes) : '';
        sourcePath.setAttribute('d', dSource || dTarget);
        targetPath.setAttribute('d', dTarget || dSource);
        const sourceOpacity = edge.enter ? 0 : (1 - smooth(0.46, 0.54, e));
        const targetOpacity = edge.exit ? 0 : smooth(0.46, 0.54, e);
        sourcePath.style.opacity = String(sourceOpacity * opacity);
        targetPath.style.opacity = String(targetOpacity * opacity);
        if (edge.duplicate) {
          sourcePath.style.opacity = String(Number(sourcePath.style.opacity) * (1 - smooth(0.25, 0.6, e)));
          targetPath.style.opacity = String(Number(targetPath.style.opacity) * (1 - smooth(0.25, 0.6, e)));
        }
      }
    };

    document.body.append(root);
    // Paint the exact source state before the first browser paint so hiding the
    // source viewport never leaves an empty or shifted frame.
    paint(0);

    const tick = now => {
      if (!active || active !== state) return;
      if (!state.start) state.start = now;
      const t = clamp((now - state.start) / duration, 0, 1);
      const held = Number(global.__CGM_HOLD__);
      if (held > 0 && easeOut(t) >= held) {
        paint(held);
        state.held = true;
        root.dataset.held = '1';
        return;
      }
      paint(easeOut(t));
      if (t < 1) state.raf = requestAnimationFrame(tick);
      else finish(state);
    };

    const finish = st => {
      if (!st) return;
      paint(1);
      if (active === st) active = null;
      cancelAnimationFrame(st.raf);
      let done = st.onDone;
      try { if (done) done(); } finally { st.root.remove(); }
    };

    state.raf = requestAnimationFrame(tick);

    return {
      root,
      finish: () => finish(state),
      interrupt: () => interrupt(),
      getMapping: () => state.mapping,
    };
  }

  function currentFrame(state, e) {
    const scale = lerp(state.from.camera.scale, state.to.camera.scale, e);
    const tx = lerp(state.from.viewport.left + state.from.camera.x, state.to.viewport.left + state.to.camera.x, e);
    const ty = lerp(state.from.viewport.top + state.from.camera.y, state.to.viewport.top + state.to.camera.y, e);
    const nodes = [];
    for (const item of state.items) {
      const ui = state.nodeEls.get(item.id);
      const b = boxAt(item, e);
      nodes.push({
        id: item.id, key: item.key, title: item.title, role: item.role, hb: item.hb, segment: item.segment,
        x: b.x, y: b.y, w: b.w, h: b.h, html: ui.el.innerHTML,
      });
    }
    const fr = frameRect(state.from), tr = frameRect(state.to);
    const clip = {
      left: lerp(fr.left, tr.left, e), top: lerp(fr.top, tr.top, e),
      width: lerp(fr.width, tr.width, e), height: lerp(fr.height, tr.height, e),
    };
    const edges = [];
    state.edgeEls.forEach(({ edge, sourcePath, targetPath }) => {
      const d = Number(targetPath.style.opacity || 0) >= Number(sourcePath.style.opacity || 0) ? targetPath.getAttribute('d') : sourcePath.getAttribute('d');
      const sourceEdge = edge.sourceEdge, targetEdge = edge.targetEdge;
      edges.push({
        idx: edges.length, kind: (targetEdge || sourceEdge)?.kind || 'data', label: (targetEdge || sourceEdge)?.label || '',
        fromKey: (targetEdge || sourceEdge).fromKey, toKey: (targetEdge || sourceEdge).toKey,
        fromId: edge.fromItem.id, toId: edge.toItem.id, d: d || '',
      });
    });
    return {
      kind: e < 0.5 ? state.from.kind : state.to.kind,
      template: e < 0.5 ? state.from.template : state.to.template,
      memory: e < 0.5 ? state.from.memory : state.to.memory,
      viewport: { left: 0, top: 0, width: 0, height: 0 },
      camera: { x: tx, y: ty, scale },
      clip,
      width: Math.max(state.from.width, state.to.width),
      height: Math.max(state.from.height, state.to.height),
      nodes, edges,
      chrome: { raw: state.chromeFrom.outerHTML },
    };
  }

  function interrupt() {
    if (!active) return null;
    const state = active;
    const now = performance.now();
    const t = state.start ? clamp((now - state.start) / state.duration, 0, 1) : 0;
    const e = easeOut(t);
    const frame = currentFrame(state, e);
    active = null;
    cancelAnimationFrame(state.raf);
    state.root.remove();
    return frame;
  }

  function cancel() {
    if (!active) return;
    const state = active;
    active = null;
    cancelAnimationFrame(state.raf);
    state.root.remove();
  }

  function isActive() {
    return !!active;
  }

  function finishActive() {
    if (active?.finish) active.finish();
  }

  global.PtoCsaGraphMorph = Object.freeze({
    play, interrupt, cancel, isActive, finishActive,
    getLastMapping: () => lastMapping,
    reducedMotion,
    // Exposed for evidence and deterministic review.
    _prepareMapping: prepareMapping,
    _frameStyle: frameStyle,
  });
})(window);
