/* Orthogonal routes through the space between rendered graph nodes. */
((root) => {
  function routeEdges(width, height, rectangles, connections) {
    const gap = 9;
    const boxes = rectangles.map(r => ({ left: r.left - gap, right: r.right + gap, top: r.top - gap, bottom: r.bottom + gap }));
    const clamp = (n, max) => Math.max(1, Math.min(max - 1, n));
    const ports = connections.map(([from, to]) => {
      const a = rectangles[from], b = rectangles[to];
      const ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2;
      const bx = (b.left + b.right) / 2, by = (b.top + b.bottom) / 2;
      const vertical = b.top >= a.bottom && (b.left < a.right && b.right > a.left || bx <= ax);
      return vertical
        ? { start: [ax, a.bottom], startOut: [ax, a.bottom + gap], endOut: [bx, b.top - gap], end: [bx, b.top] }
        : { start: [a.right, ay], startOut: [a.right + gap, ay], endOut: [b.left - gap, by], end: [b.left, by] };
    });
    const unique = (v, max) => [...new Set(v.map(x => clamp(Math.round(x * 10) / 10, max)))].sort((a, b) => a - b);
    const xs = unique([1, width - 1, ...boxes.flatMap(b => [b.left, b.right]), ...ports.flatMap(p => [p.startOut[0], p.endOut[0]])], width);
    const ys = unique([1, height - 1, ...boxes.flatMap(b => [b.top, b.bottom]), ...ports.flatMap(p => [p.startOut[1], p.endOut[1]])], height);
    const pointOpen = (x, y) => !boxes.some(b => x > b.left + .05 && x < b.right - .05 && y > b.top + .05 && y < b.bottom - .05);
    const segmentOpen = (x1, y1, x2, y2) => !boxes.some(b => x1 === x2
      ? x1 > b.left + .05 && x1 < b.right - .05 && Math.max(y1, y2) > b.top + .05 && Math.min(y1, y2) < b.bottom - .05
      : y1 > b.top + .05 && y1 < b.bottom - .05 && Math.max(x1, x2) > b.left + .05 && Math.min(x1, x2) < b.right - .05);
    const close = (v, max) => clamp(Math.round(v * 10) / 10, max);
    return ports.map(p => {
      const sx = xs.indexOf(close(p.startOut[0], width)), sy = ys.indexOf(close(p.startOut[1], height));
      const ex = xs.indexOf(close(p.endOut[0], width)), ey = ys.indexOf(close(p.endOut[1], height));
      const heap = [], distances = new Map(), previous = new Map();
      const key = (x, y, direction) => `${x},${y},${direction}`;
      function push(entry) { heap.push(entry); let i = heap.length - 1; while (i) { const n = (i - 1) >> 1; if (heap[n].score <= entry.score) break; heap[i] = heap[n]; i = n; } heap[i] = entry; }
      function pop() { const first = heap[0], last = heap.pop(); if (heap.length) { let i = 0; while (i * 2 + 1 < heap.length) { let j = i * 2 + 1; if (j + 1 < heap.length && heap[j + 1].score < heap[j].score) j++; if (heap[j].score >= last.score) break; heap[i] = heap[j]; i = j; } heap[i] = last; } return first; }
      const start = key(sx, sy, 0); distances.set(start, 0); push({ x: sx, y: sy, dir: 0, cost: 0, score: 0 });
      let endKey;
      while (heap.length) {
        const current = pop(), id = key(current.x, current.y, current.dir);
        if (current.cost !== distances.get(id)) continue;
        if (current.x === ex && current.y === ey) { endKey = id; break; }
        for (const [dx, dy, dir] of [[1, 0, 1], [-1, 0, 1], [0, 1, 2], [0, -1, 2]]) {
          const x = current.x + dx, y = current.y + dy;
          if (x < 0 || y < 0 || x >= xs.length || y >= ys.length || !pointOpen(xs[x], ys[y]) || !segmentOpen(xs[current.x], ys[current.y], xs[x], ys[y])) continue;
          const cost = current.cost + Math.abs(xs[x] - xs[current.x]) + Math.abs(ys[y] - ys[current.y]) + (current.dir && current.dir !== dir ? 22 : 0);
          const next = key(x, y, dir);
          if (cost >= (distances.get(next) ?? Infinity)) continue;
          distances.set(next, cost); previous.set(next, id);
          push({ x, y, dir, cost, score: cost + Math.abs(xs[x] - xs[ex]) + Math.abs(ys[y] - ys[ey]) });
        }
      }
      if (!endKey) return null;
      const points = [];
      for (let id = endKey; id; id = previous.get(id)) { const [x, y] = id.split(',').map(Number); points.push([xs[x], ys[y]]); }
      points.reverse();
      return [p.start, ...points, p.end];
    });
  }
  function collapseEdges(count, connections, visible) {
    const outgoing = Array.from({ length: count }, () => []);
    for (const [from, to] of connections) outgoing[from].push(to);
    const result = [], seenEdges = new Set();
    for (let from = 0; from < count; from++) {
      if (!visible[from]) continue;
      const visited = new Set([from]), pending = [...outgoing[from]];
      while (pending.length) {
        const to = pending.pop();
        if (visited.has(to)) continue;
        visited.add(to);
        if (!visible[to]) { pending.push(...outgoing[to]); continue; }
        const id = `${from},${to}`;
        if (!seenEdges.has(id)) { seenEdges.add(id); result.push([from, to]); }
      }
    }
    return result;
  }
  if (typeof module !== 'undefined') { module.exports = routeEdges; module.exports.collapseEdges = collapseEdges; }
  else { root.routeGraphEdges = routeEdges; root.collapseGraphEdges = collapseEdges; }
})(typeof window === 'undefined' ? globalThis : window);
