/* Presentation only. The Explorer owns graph data, positions, links and selection. */
(function (global) {
  'use strict';

  function markLoopMembers(graph) {
    // Capture HB membership before the structure view flattens the instance indices.
    for (const node of graph.nodes) {
      node.inHeadFrame = (node.hb != null && node.segment == null) || node.symbol === 'sparse-bias';
    }
  }

  // Preserve the Explorer's column and row assignments. Align mixed rows
  // at the bottom so both 48px OPs and 64px tensors have the same exit gap.
  function spaceRows(graph) {
    const rows = new Map();
    for (const node of graph.nodes) {
      if (!rows.has(node.y)) rows.set(node.y, []);
      rows.get(node.y).push(node);
    }
    const gap = 48;
    let top = 32;
    let inside = false;
    for (const [, row] of [...rows].sort(([a], [b]) => a - b)) {
      const inLoop = row.some(node => node.inHeadFrame);
      if (inLoop !== inside) top += 16; // room for the stacked loop boundary
      inside = inLoop;
      const bottom = top + Math.max(...row.map(node => node.h));
      for (const node of row) node.y = bottom - node.h;
      top = bottom + gap;
    }
    graph.height = top - gap + 32;
  }

  function loop(graph, repeats, loopRepeat) {
    // Compute the front face first. The three backing sheets only extend outward.
    // Include sparse_bias at the right edge and the three repeated OP silhouettes.
    const members=graph.nodes.filter(n=>n.inHeadFrame);
    const left=Math.min(...members.map(n=>n.x))-20;
    const right=Math.max(...members.map(n=>n.x+n.w+(repeats[n.symbol]?24:0)))+20;
    const top=Math.min(...members.map(n=>n.y))-26;
    const bottom=Math.max(...members.map(n=>n.y+n.h+(repeats[n.symbol]?21:0)))+6;
    // Paint the outer surface first so each inset adds 5% white over black.
    const frame=[0,1,2,3].map(i=>{
      const offset=(3-i)*6;
      return `<rect data-structure-loop-layer="${i}" x="${left-offset}" y="${top-offset}" width="${right-left+offset}" height="${bottom-top+offset}" rx="18" fill="${i ? '#fff' : '#000'}" fill-opacity="${i ? '.05' : '1'}" stroke="none"/>`;
    }).join('');
    return `<g class="csa-structure-loop">${frame}<text x="${left+20}" y="${top+17}" fill="#a5aab4" font-size="12" textLength="204" lengthAdjust="spacingAndGlyphs">for qk_hb in pl.pipeline(H // QK_M_TILE)</text>
      <rect x="${right-64}" y="${top+6}" width="46" height="24" rx="7" fill="#dce7ac"/>
      <text x="${right-41}" y="${top+23}" text-anchor="middle" fill="#20251b" font-size="16" font-weight="600">×${loopRepeat}</text>
      <text x="${left+20}" y="${bottom-20}" fill="#a5aab4" font-size="11">×N = 重复次数（×${loopRepeat} 已确定；×R / ×K 由运行时决定）</text></g>`;
  }

  // Row maxima and sums keep their aggregate role when written to sparse blocks.
  const aggregateTensors = new Set(['qk-mi', 'qk-li', 'sparse-blk-mi', 'sparse-blk-li']);

  function glyph(node, category, metadata) {
    const {symbol: id, title: label, w: width, h: height} = node;
    if (node.role === 'operation') {
      const op = global.PtoOpGlyph.render({id, category, label, width, height});
      return `<svg class="csa-structure-op" viewBox="0 0 ${width} ${height}" aria-hidden="true">${op}</svg>`;
    }
    return global.PtoTensorRoleGlyph.render({
      variant: 'tensor', id, label, metadata, width, height,
      color: global.VisualSystem.tokens.role[aggregateTensors.has(id) ? 'aggregate' : 'activation']
    });
  }

  function icon(name) {
    const paths = {
      previous:'M14.5 6l-6 6 6 6', next:'M9.5 6l6 6-6 6',
      close:'M6 6l12 12M6 18L18 6', out:'M5 12h14', in:'M5 12h14M12 5v14',
      expand:'M6 9l6 6 6-6', link:'M6 18L18 6M6 6h12v12'
    };
    return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  }

  // Keep the host's zoom selectors and event delegation intact.
  function zoomDock(view = 'graph') {
    const [attr, dock, out, zoomIn] = {
      graph: ['data-csa-ig', 'graph-zoom-dock kf-pa-map__tools', 'out', 'in'],
      assignment: ['data-qk', 'csa-qk-zoom', '0.8', '1.25'],
      pipeline: ['data-csa-pi', 'viz2-pi-tools csa-qp-footer-tools', '0.85', '1.18']
    }[view];
    return `<nav class="${dock} story-zoom" data-story-glass data-liquid-glass="control" aria-label="画布缩放">
      <button type="button" ${attr}-zoom="${out}" aria-label="缩小" title="缩小画布">${icon('out')}</button>
      <output ${attr}-scale aria-label="缩放比例"></output>
      <button type="button" ${attr}-zoom="${zoomIn}" aria-label="放大" title="放大画布">${icon('in')}</button>
      <span aria-hidden="true"></span><button type="button" ${attr}-fit aria-label="Fit to View" title="适应画布">适应</button>
    </nav>`;
  }

  // Only the skin is shared. Operand groups and links come from the stage's
  // original per-operation dependency sequence.
  const transforms={
    exponential:['activation','按行广播'], cast:['reshape','逐元素转换'],
    'row-max':['reduce','按行取最大值'], 'row-sum':['reduce','按行求和'],
    scale:['gate','缩放与偏置'], pv:['matmul','A 行 × B 列'], qk:['matmul','A 行 × B 行（转置）']
  };
  const supportsTransform=key=>Object.hasOwn(transforms,key);
  function broadcast({inputs,outputs,controls,links,key='exponential',op,hb,sb,cell,unitCols}) {
    const [category,heading]=transforms[key];
    const symbol=glyph({symbol:key,title:op,role:'operation',w:164,h:40},category);
    return `<div class="tensor-transform story-broadcast">
      <div class="broadcast-heading"><b title="逻辑格 16×${unitCols} · ${cell}×${cell*16/unitCols} px">${heading}</b><span>HB${hb} · SB${sb}</span></div>
      ${inputs}
      <div class="broadcast-op" role="img" aria-label="${op}">${symbol}</div>
      ${outputs}
      ${controls}
      ${links}
    </div>`;
  }

  function playbackIcon(button, label) {
    if (button.getAttribute('aria-label')===label) return;
    const icon=label==='暂停'
      ? '<path d="M5 4h5v16H5zm9 0h5v16h-5z"/>'
      : label==='重播'
        ? '<path d="M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
        : '<path d="M6 4.7a1 1 0 0 1 1.5-.87l12 7.3a1 1 0 0 1 0 1.74l-12 7.3A1 1 0 0 1 6 19.3Z"/>';
    button.setAttribute('aria-label',label);
    button.title=label;
    button.innerHTML=`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="currentColor">${icon}</svg>`;
  }

  // Route the far row through a gutter so the wire never crosses a cell label.
  function broadcastPaths(stage, pairs, selector, phase) {
    const box=stage.querySelector('.story-broadcast').getBoundingClientRect();
    const op=stage.querySelector('.broadcast-op').getBoundingClientRect();
    const mid=op.left+op.width/2-box.left;
    const paths=new Map();
    const single=stage.querySelector('.tensor-operands[data-side="input"]')?.childElementCount===1;
    const link=(d,t)=>{
      const line=`<path d="${d}"/>`;
      if (t===undefined || t>=1) return line;
      return `<path class="broadcast-trace" d="${d}"/>`+(t>0?`<path d="${d}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1-t}"/>`:'');
    };
    for(const {a,b} of pairs) {
      for(const point of [a,b]) {
        const key=selector(point);
        if (paths.has(key)) continue;
        const tile=stage.querySelector(key);
        const group=tile.closest('.tensor-input-tile');
        const cell=(group?.querySelector('.tensor-input-tile-frame')||tile.querySelector('rect')).getBoundingClientRect();
        const grid=tile.closest('svg').getBoundingClientRect();
        const input=point.side==='input';
        const y=(input?grid.bottom:grid.top)-box.top;
        const end=(input?cell.bottom:cell.top)-box.top;
        const far=Math.abs(y-end)>2;
        const x=cell.left+cell.width/2-box.left;
        const gutter=cell.right-box.left+(group?3:cell.width<8?7:1);
        const lane=far?gutter:x;
        const port=single?mid:mid+(point.operand===0?-32:32);
        // Stagger the two input elbows. Outputs share a horizontal bus.
        const top=op.top-box.top, bottom=op.bottom-box.top;
        const elbow=input?y+(top-y)*(point.operand===0 ? .58 : .42):(bottom+y)/2;
        const start=far?`M${x} ${end}V${end+1}H${lane}`:`M${x} ${end}`;
        const finish=far?`V${end-1}H${x}V${end}`:`V${end}`;
        const path=input
          ? `${start}V${elbow}H${port}V${top}`
          : `M${mid} ${bottom}V${elbow}H${lane}${finish}`;
        paths.set(key,link(path,phase===undefined?undefined:phase*2-(input?0:1)));
      }
    }
    return [...paths.values()].join('');
  }

  global.PtoStoryGraph = Object.freeze({markLoopMembers, spaceRows, loop, glyph, icon, zoomDock, supportsTransform, broadcast, playbackIcon, broadcastPaths});
})(window);
