// Single-Rank WSE 2.5D Isometric Hardware Drill-down:
// Platform (wse_120 / wse_144) -> Reticle (0..3) -> Row x Column -> Core (owner) -> PE (0..3) -> Compute Units (Cube / Vector / Scalar)
const WseRankDrilldown = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const COS30 = Math.sqrt(3) / 2;

  const PLATFORMS = Object.freeze({
    wse_120: Object.freeze({ id: 'wse_120', label: 'wse_120', reticles: 4, rows: 5, cols: 6, coresPerReticle: 30, totalCores: 120 }),
    wse_144: Object.freeze({ id: 'wse_144', label: 'wse_144', reticles: 4, rows: 6, cols: 6, coresPerReticle: 36, totalCores: 144 })
  });

  const PES_PER_CORE = 4;

  const COMPUTE_UNITS = Object.freeze([
    {
      id: 'cube',
      name: 'Cube 矩阵单元',
      short: 'Cube',
      role: '矩阵乘累加',
      color: '#7ad7f0',
      lightColor: '#2c9ec4',
      colorVar: 'var(--wse-cube)',
      desc: '高吞吐二维脉动矩阵引擎，从 Shared Tile (SharedMatrixLeft/Right) 读取操作数，输出直接落入本 PE 的 Local CUBE_M32 寄存器，供同 PE Vector 融合后处理。',
      specs: [
        ['输入来源', 'Shared Tile (Left / Right)'],
        ['输出落点', 'PE Local (CUBE_M32 / Acc)'],
        ['典型算子', 'MatMul / QK / PV / FFN']
      ]
    },
    {
      id: 'vector',
      name: 'Vector 向量单元',
      short: 'Vector',
      role: '128B SIMD',
      color: '#9ee05a',
      lightColor: '#5ca62d',
      colorVar: 'var(--wse-vector)',
      desc: '每 PE 128B 宽向量引擎，直接读写本 PE 私有 Local TileReg (CellReg M32/M16)，执行归约、归一化、RoPE、Softmax 与在线量化，尽量避免中间结果写回 SRAM。',
      specs: [
        ['向量宽度', '128B / PE (M32 / M16)'],
        ['直接访存', 'PE 私有 Local / CellReg'],
        ['典型算子', 'RMSNorm / RoPE / Softmax / Quant']
      ]
    },
    {
      id: 'scalar',
      name: 'Scalar 标量控制单元',
      short: 'Scalar',
      role: '控制流与调度',
      color: '#eab84d',
      lightColor: '#d4941a',
      colorVar: 'var(--wse-scalar)',
      desc: 'PE 内标量控制处理器，负责循环与分片索引、SRAM 偏移寻址、TLSU (TLOAD/TSTORE) 访存发射、SYNC.CORE 核内同步及向 Cube/Vector 派发指令。',
      specs: [
        ['核心职责', 'Loop / 地址计算 / 指令派发'],
        ['同步控制', 'SYNC.CORE / Barrier / TLSU'],
        ['协同关系', '调度 Cube / Vector / DMA']
      ]
    },
    {
      id: 'local-mem',
      name: 'PE 私有 Local / TileReg',
      short: 'PE Local',
      role: 'PE 私有高速层',
      color: '#5ea8e6',
      lightColor: '#3684c8',
      colorVar: 'var(--wse-local)',
      desc: 'PE 内部私有高速缓冲与 CellReg Tile 寄存器层（M32/M16/N8），直接承接 Cube 累加输出与 Vector 计算；支持通过 GMOV 与同核其他 PE 直接搬运，无需回落 Core SRAM。',
      specs: [
        ['归属范围', '单 PE 私有（每核 4 份独立）'],
        ['核内直连', 'GMOV 跨 PE Local 搬运'],
        ['典型载体', 'CellReg (M32 / M16 / CUBE_M32)']
      ]
    },
    {
      id: 'shared-mem',
      name: 'Shared Tile / ShareTileReg',
      short: 'Shared',
      role: '核内共享高速层',
      color: '#6b7de0',
      lightColor: '#4c5ec2',
      colorVar: 'var(--wse-shared)',
      desc: '位于 Core SRAM 与 PE Local 之间的核内共享高速层，存放 TLOAD 载入的 SharedMatrixLeft/Right 及共享 Tile，供 4 个 PE 共享读取或通过 TMOV 做核内 PE 交接。',
      specs: [
        ['归属范围', 'Core 内 4 PE 共享'],
        ['载入方式', 'TLOAD (Core SRAM → Shared)'],
        ['典型载体', 'SharedMatrixLeft / Right / ND']
      ]
    },
    {
      id: 'core-sram',
      name: 'Core 共享 SRAM (GM)',
      short: 'Core SRAM',
      role: '核级片上主存',
      color: '#2a6ec0',
      lightColor: '#2875d1',
      colorVar: 'var(--wse-sram)',
      desc: '物理 Core 本地大容量片上 SRAM（local_sram_base），供本核 4 个 PE 共享访问，同时可通过 remote_sram_base 支持跨核读写与集合通信缓冲。',
      specs: [
        ['归属范围', '物理 Core 本地（4 PE 共享）'],
        ['访存接口', 'TLOAD / TSTORE (TLSU)'],
        ['跨核访问', 'local_sram_base / remote_sram_base']
      ]
    }
  ]);

  const state = {
    tab: 'hardware',     // 'hardware' | 'kv'
    projection: '2.5d',  // '2.5d' | 'ortho' (platform/reticle -> top, core/pe -> front)
    platformId: 'wse_120',
    level: 'platform',   // 'platform' | 'reticle' | 'core' | 'pe'
    reticle: 0,
    row: 0,
    col: 0,
    pe: 0,
    selectedUnit: 'cube'
  };

  let lastHost = null;
  let lastOptions = null;

  const platform = () => PLATFORMS[state.platformId];
  const ownerOf = (p, reticle, row, col) => reticle * (p.rows * p.cols) + row * p.cols + col;
  const isLight = () => document.documentElement.dataset.theme === 'light';
  const isStackedLevel = () => state.level === 'core' || state.level === 'pe';
  const effectiveProjection = () => {
    if (state.projection === '2.5d') return '2.5d';
    return isStackedLevel() ? 'front' : 'top';
  };

  function clampCoords() {
    const p = platform();
    state.reticle = Math.max(0, Math.min(p.reticles - 1, state.reticle));
    state.row = Math.max(0, Math.min(p.rows - 1, state.row));
    state.col = Math.max(0, Math.min(p.cols - 1, state.col));
    state.pe = Math.max(0, Math.min(PES_PER_CORE - 1, state.pe));
  }

  // Same shading and isometric projection grammar as rank-memory-view.js.
  function shade(hex, factor) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
    const b = Math.min(255, Math.round((n & 255) * factor));
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  function makeProjector(mode) {
    if (mode === 'top') {
      return (x, y) => [x, y];
    }
    return (x, y, z = 0) => [(x - y) * COS30, (x + y) * 0.5 - z];
  }

  function ptsStr(P, vertices) {
    return vertices.map(v => P(v[0], v[1], v[2]).map(n => n.toFixed(1)).join(',')).join(' ');
  }

  function isoTextTransform(P, x, y, z, plane = 'top') {
    const [px, py] = P(x, y, z);
    if (effectiveProjection() === 'top') {
      return `translate(${px.toFixed(1)} ${py.toFixed(1)})`;
    }
    if (plane === 'left') {
      // Aligned along +x axis (front-left wall)
      return `matrix(0.866 0.5 0 1 ${px.toFixed(1)} ${py.toFixed(1)})`;
    }
    if (plane === 'right') {
      // Aligned along -y axis (front-right wall)
      return `matrix(0.866 -0.5 0 1 ${px.toFixed(1)} ${py.toFixed(1)})`;
    }
    // Top face aligned along +x (col) and +y (row)
    return `matrix(0.866 0.5 -0.866 0.5 ${px.toFixed(1)} ${py.toFixed(1)})`;
  }

  function blockMarkup(P, x, y, z, w, d, h, color, opts = {}) {
    const stroke = opts.stroke || 'none';
    const sw = opts.strokeWidth || 0.8;
    const clsTop = opts.topClass ? ` class="${opts.topClass}"` : '';
    const clsLeft = opts.leftClass ? ` class="${opts.leftClass}"` : '';
    const clsRight = opts.rightClass ? ` class="${opts.rightClass}"` : '';
    const op = opts.opacity != null ? ` fill-opacity="${opts.opacity}"` : '';
    if (effectiveProjection() === 'top') {
      return `<polygon${clsTop} points="${ptsStr(P, [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])}" fill="${shade(color, 0.96)}"${op} stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    }
    const leftFace = `<polygon${clsLeft} points="${ptsStr(P, [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]])}" fill="${shade(color, 0.80)}"${op} stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    const rightFace = `<polygon${clsRight} points="${ptsStr(P, [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]])}" fill="${shade(color, 1.04)}"${op} stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    const topFace = `<polygon${clsTop} points="${ptsStr(P, [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])}" fill="${shade(color, 0.94)}"${op} stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    return leftFace + rightFace + topFace;
  }

  function wireframeMarkup(P, x, y, z, w, d, h, stroke, sw = 1.6, dash = '') {
    const da = dash ? ` stroke-dasharray="${dash}"` : '';
    if (effectiveProjection() === 'top') {
      return `<polygon points="${ptsStr(P, [[x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]])}" fill="none" stroke="${stroke}" stroke-width="${sw}"${da} pointer-events="none"/>`;
    }
    const p = (dx, dy, dz) => P(x + dx, y + dy, z + dz).map(n => n.toFixed(1)).join(',');
    const dStr = `M${p(0, d, h)}L${p(0, 0, h)}L${p(w, 0, h)}L${p(w, d, h)}Z ` +
      `M${p(0, d, h)}L${p(0, d, 0)}L${p(w, d, 0)}L${p(w, 0, 0)}L${p(w, 0, h)} ` +
      `M${p(w, d, h)}L${p(w, d, 0)}`;
    return `<path class="wse-focus-ring" d="${dStr}" fill="none" stroke="${stroke}" stroke-width="${sw}"${da} stroke-linejoin="round" pointer-events="none"/>`;
  }

  function line3D(P, a, b, stroke, sw = 1.4, dash = '', markerEnd = '') {
    const [x1, y1] = P(a[0], a[1], a[2]);
    const [x2, y2] = P(b[0], b[1], b[2]);
    const da = dash ? ` stroke-dasharray="${dash}"` : '';
    const me = markerEnd ? ` marker-end="${markerEnd}"` : '';
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${sw}"${da}${me} pointer-events="none"/>`;
  }

  function polyPath3D(P, pts, stroke, sw = 1.6, dash = '', markerEnd = '') {
    const d = pts.map((pt, i) => {
      const [px, py] = P(pt[0], pt[1], pt[2]);
      return (i ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1);
    }).join(' ');
    const da = dash ? ` stroke-dasharray="${dash}"` : '';
    const me = markerEnd ? ` marker-end="${markerEnd}"` : '';
    return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"${da}${me} pointer-events="none"/>`;
  }

  function h(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'className') node.className = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, String(v));
    }
    for (const child of children.flat()) {
      if (child === undefined || child === null || child === false) continue;
      node.append(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
    }
    return node;
  }

  function svgEl(tag, attrs = {}, inner = '') {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    }
    if (inner) node.innerHTML = inner;
    return node;
  }

  function rerender() {
    if (lastHost && lastOptions) render(lastHost, lastOptions);
  }

  function stepUp() {
    if (state.tab !== 'hardware') {
      state.tab = 'hardware';
      rerender();
      return true;
    }
    if (state.level === 'pe') { state.level = 'core'; rerender(); return true; }
    if (state.level === 'core') { state.level = 'reticle'; rerender(); return true; }
    if (state.level === 'reticle') { state.level = 'platform'; rerender(); return true; }
    return false;
  }

  function resetToPlatform() {
    state.tab = 'hardware';
    state.level = 'platform';
    rerender();
  }

  function statusSummary(layer) {
    const p = platform();
    const owner = ownerOf(p, state.reticle, state.row, state.col);
    const prefix = layer !== undefined ? `L${layer} · ` : '';
    if (state.tab === 'kv') return `${prefix}单 Rank · KV 缓存结构`;
    if (state.level === 'platform') {
      return `${prefix}Platform ${p.id} · ${p.reticles} Reticles × (${p.rows}×${p.cols}) = ${p.totalCores} 核 · ${p.totalCores * PES_PER_CORE} PE`;
    }
    if (state.level === 'reticle') {
      const start = state.reticle * p.coresPerReticle;
      return `${prefix}${p.id} · Reticle ${state.reticle} · ${p.rows}×${p.cols}=${p.coresPerReticle} 核 (owner ${start}–${start + p.coresPerReticle - 1})`;
    }
    if (state.level === 'core') {
      return `${prefix}${p.id} · Reticle ${state.reticle} · Core #${owner} (r${state.row}, c${state.col}) · 4 PE + 共享 SRAM`;
    }
    return `${prefix}${p.id} · Reticle ${state.reticle} · Core #${owner} (r${state.row}, c${state.col}) · PE${state.pe} · Cube / Vector / Scalar`;
  }

  function palette() {
    const light = isLight();
    return {
      light,
      ink: light ? '#222222' : '#eeeeee',
      muted: light ? '#666666' : '#aaaaaa',
      die: light ? '#d8dce0' : '#26292e',
      reticle: light ? '#c7cdd4' : '#333840',
      reticleStroke: light ? '#8d96a0' : '#58606d',
      core: light ? '#aeb6c0' : '#4d5561',
      coreAlt: light ? '#a3acb7' : '#57606e',
      sram: light ? '#2875d1' : '#2a6ec0',
      sharedMem: light ? '#4c5ec2' : '#6373cf',
      localMem: light ? '#3684c8' : '#539ad6',
      pe: light ? '#cfd5dc' : '#3f4652',
      wire: light ? '#555555' : '#dddddd',
      bus: light ? '#7a8490' : '#8590a0',
      mesh: light ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.14)',
      cube: light ? '#2c9ec4' : '#7ad7f0',
      vector: light ? '#5ca62d' : '#9ee05a',
      scalar: light ? '#d4941a' : '#eab84d'
    };
  }

  function makeInteractive(g, label, tooltip, onActivate) {
    g.setAttribute('role', 'button');
    g.setAttribute('tabindex', '0');
    g.setAttribute('aria-label', label);
    g.dataset.tooltip = tooltip;
    g.addEventListener('click', e => { e.stopPropagation(); onActivate(); });
    g.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onActivate(); }
    });
    return g;
  }

  // ---------- Level 0: Platform (Wafer -> 4 Reticles -> rows x cols Cores) ----------
  function buildPlatformScene(world, P, pal) {
    const p = platform();
    const cell = 24, gap = 5;
    const padX = 16, padY = 16;
    const retW = p.cols * cell + (p.cols - 1) * gap + padX * 2;
    const retD = p.rows * cell + (p.rows - 1) * gap + padY * 2;
    const retGap = 32;
    const diePad = 24;
    const dieW = retW * 2 + retGap + diePad * 2;
    const dieD = retD * 2 + retGap + diePad * 2;

    // Platform substrate slab
    world.append(svgEl('g', { 'data-layer-part': 'platform-die' },
      blockMarkup(P, 0, 0, 0, dieW, dieD, 14, pal.die, { stroke: pal.reticleStroke, strokeWidth: 0.9 }) +
      wireframeMarkup(P, 0, 0, 0, dieW, dieD, 46, pal.wire, 1.3, '6 5')
    ));

    // Inter-reticle stitch links on die surface
    const midX = diePad + retW + retGap / 2;
    const midY = diePad + retD + retGap / 2;
    world.append(svgEl('g', { 'data-layer-part': 'reticle-stitches' },
      line3D(P, [diePad, midY, 14.5], [dieW - diePad, midY, 14.5], pal.bus, 1.4, '5 4') +
      line3D(P, [midX, diePad, 14.5], [midX, dieD - diePad, 14.5], pal.bus, 1.4, '5 4')
    ));

    // Platform title on upper-left wall (matches Rank · KV typography)
    world.append(svgEl('g', { transform: isoTextTransform(P, 0, dieD * 0.88, 56, 'right'), 'pointer-events': 'none' },
      `<text font-size="22" font-weight="700" fill="${pal.ink}">Platform · ${p.id}</text>` +
      `<text y="20" font-size="11.5" fill="${pal.muted}">${p.reticles} Reticles × (${p.rows}×${p.cols}) = ${p.totalCores} Cores · ${p.totalCores * PES_PER_CORE} PEs</text>`
    ));

    // 4 Reticles in 2x2 physical quadrant order (painter's order: back to front -> qRow, qCol)
    const quads = [
      { id: 0, qx: 0, qy: 0 },
      { id: 1, qx: 1, qy: 0 },
      { id: 2, qx: 0, qy: 1 },
      { id: 3, qx: 1, qy: 1 }
    ];

    for (const q of quads) {
      const rx = diePad + q.qx * (retW + retGap);
      const ry = diePad + q.qy * (retD + retGap);
      const start = q.id * p.coresPerReticle;
      const end = start + p.coresPerReticle - 1;

      const retGroup = svgEl('g', { class: 'wse-iso-hit', 'data-reticle': q.id },
        blockMarkup(P, rx, ry, 14, retW, retD, 12, pal.reticle, { stroke: pal.reticleStroke, strokeWidth: 0.9 }) +
        `<g transform="${isoTextTransform(P, rx + 6, ry + retD + 12, 20, 'left')}" pointer-events="none">` +
          `<text font-size="12" font-weight="600" fill="${pal.ink}">Reticle ${q.id}</text>` +
          `<text x="64" font-size="10" fill="${pal.muted}">owner ${start}–${end}</text>` +
        `</g>`
      );
      makeInteractive(
        retGroup,
        `展开 Reticle ${q.id}`,
        `Reticle ${q.id} · ${p.rows}×${p.cols}=${p.coresPerReticle} 核 (owner ${start}–${end}) · 点击进入 Reticle 核阵列`,
        () => { state.reticle = q.id; state.level = 'reticle'; rerender(); }
      );
      world.append(retGroup);

      // Cores inside this Reticle (painter's order: row 0..rows-1, col 0..cols-1)
      const coresGroup = svgEl('g', { 'data-reticle-cores': q.id });
      for (let row = 0; row < p.rows; row++) {
        for (let col = 0; col < p.cols; col++) {
          const owner = ownerOf(p, q.id, row, col);
          const cx = rx + padX + col * (cell + gap);
          const cy = ry + padY + row * (cell + gap);
          const tone = (row + col) % 2 === 0 ? pal.core : pal.coreAlt;
          const cg = svgEl('g', { class: 'wse-iso-core', 'data-owner': owner },
            blockMarkup(P, cx, cy, 26, cell, cell, 12, tone, {
              topClass: 'wse-core-top-face',
              leftClass: 'wse-core-left-face',
              rightClass: 'wse-core-right-face'
            }) +
            `<text transform="${isoTextTransform(P, cx + cell * 0.5, cy + cell * 0.56, 38.4, 'top')}" text-anchor="middle" dominant-baseline="central" font-size="8.5" font-weight="600" font-family="var(--font-mono)" fill="${pal.ink}" pointer-events="none">${owner}</text>`
          );
          makeInteractive(
            cg,
            `Core ${owner}`,
            `Core #${owner} · Reticle ${q.id} · Row ${row}, Col ${col} · 点击直接下钻到 Core`,
            () => { state.reticle = q.id; state.row = row; state.col = col; state.level = 'core'; rerender(); }
          );
          coresGroup.append(cg);
        }
      }
      world.append(coresGroup);
    }
  }

  // ---------- Level 1: Reticle -> Row x Column 2D Core Array ----------
  function buildReticleScene(world, P, pal) {
    const p = platform();
    const cell = 52, gap = 14;
    const padX = 40, padY = 40;
    const retW = p.cols * cell + (p.cols - 1) * gap + padX * 2;
    const retD = p.rows * cell + (p.rows - 1) * gap + padY * 2;
    const start = state.reticle * p.coresPerReticle;
    const end = start + p.coresPerReticle - 1;

    // Reticle substrate slab + wireframe
    world.append(svgEl('g', { 'data-layer-part': 'reticle-base' },
      blockMarkup(P, 0, 0, 0, retW, retD, 18, pal.reticle, { stroke: pal.reticleStroke, strokeWidth: 1.1 }) +
      wireframeMarkup(P, 0, 0, 0, retW, retD, 54, pal.wire, 1.3, '6 5')
    ));

    // On-reticle 2D NoC mesh lines connecting rows & columns
    let meshMarkup = '';
    for (let row = 0; row < p.rows; row++) {
      const y = padY + row * (cell + gap) + cell / 2;
      meshMarkup += line3D(P, [padX, y, 18.5], [retW - padX, y, 18.5], pal.mesh, 1.5);
    }
    for (let col = 0; col < p.cols; col++) {
      const x = padX + col * (cell + gap) + cell / 2;
      meshMarkup += line3D(P, [x, padY, 18.5], [x, retD - padY, 18.5], pal.mesh, 1.5);
    }
    world.append(svgEl('g', { 'data-layer-part': 'noc-mesh' }, meshMarkup));

    // Axis labels: Columns along top-right/front-left, Rows along left/right
    let axisMarkup = '';
    for (let col = 0; col < p.cols; col++) {
      const x = padX + col * (cell + gap) + cell * 0.5;
      axisMarkup += `<text transform="${isoTextTransform(P, x, retD + 16, 14, 'left')}" text-anchor="middle" font-size="12" font-family="var(--font-mono)" fill="${pal.muted}">C${col}</text>`;
    }
    for (let row = 0; row < p.rows; row++) {
      const y = padY + row * (cell + gap) + cell * 0.5;
      axisMarkup += `<text transform="${isoTextTransform(P, retW + 18, y, 14, 'right')}" text-anchor="middle" font-size="12" font-family="var(--font-mono)" fill="${pal.muted}">R${row}</text>`;
    }
    world.append(svgEl('g', { 'pointer-events': 'none' }, axisMarkup));

    // Title
    world.append(svgEl('g', { transform: isoTextTransform(P, 0, retD * 0.92, 68, 'right'), 'pointer-events': 'none' },
      `<text font-size="22" font-weight="700" fill="${pal.ink}">Reticle ${state.reticle} · ${p.rows}×${p.cols} 核阵列</text>` +
      `<text y="20" font-size="11.5" fill="${pal.muted}">${p.id} · ${p.coresPerReticle} Cores · owner ${start}–${end} · 每核含 PE0..PE3</text>`
    ));

    // Cores with miniature 2x2 PE tiles on top
    for (let row = 0; row < p.rows; row++) {
      for (let col = 0; col < p.cols; col++) {
        const owner = ownerOf(p, state.reticle, row, col);
        const cx = padX + col * (cell + gap);
        const cy = padY + row * (cell + gap);
        const tone = (row + col) % 2 === 0 ? pal.core : pal.coreAlt;

        // 4 mini PE caps on the core top face (z = 40..45)
        const peSize = 14, peGap = 4, peOff = (cell - (peSize * 2 + peGap)) / 2;
        let miniPes = '';
        for (let py = 0; py < 2; py++) {
          for (let px = 0; px < 2; px++) {
            miniPes += blockMarkup(
              P,
              cx + peOff + px * (peSize + peGap),
              cy + peOff + py * (peSize + peGap),
              40, peSize, peSize, 4.5,
              pal.light ? '#8893a0' : '#6c7787'
            );
          }
        }

        const cg = svgEl('g', { class: 'wse-iso-core', 'data-owner': owner },
          blockMarkup(P, cx, cy, 18, cell, cell, 22, tone, {
            topClass: 'wse-core-top-face',
            leftClass: 'wse-core-left-face',
            rightClass: 'wse-core-right-face',
            stroke: pal.light ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)',
            strokeWidth: 0.7
          }) +
          miniPes +
          `<text transform="${isoTextTransform(P, cx + cell * 0.5, cy + cell + 0.5, 29, 'left')}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" font-family="var(--font-mono)" fill="${pal.ink}" pointer-events="none">#${owner}</text>` +
          `<text transform="${isoTextTransform(P, cx + cell + 0.5, cy + cell * 0.5, 29, 'right')}" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-family="var(--font-mono)" fill="${pal.muted}" pointer-events="none">r${row}c${col}</text>`
        );

        makeInteractive(
          cg,
          `Core ${owner}`,
          `Core #${owner} = ${state.reticle}×${p.coresPerReticle} + ${row}×${p.cols} + ${col} · 含 PE0..PE3 · 点击进入 Core`,
          () => { state.row = row; state.col = col; state.level = 'core'; rerender(); }
        );
        world.append(cg);
      }
    }
  }

  // ---------- Level 2: Core -> 3D Stacked Packaging (Logic Die 4 PEs at bottom -> Shared Tile -> 3D SRAM Die on top) ----------
  function buildCoreScene(world, P, pal) {
    const p = platform();
    const owner = ownerOf(p, state.reticle, state.row, state.col);
    const W = 290, D = 250, H = 266;

    // Logic Die substrate at bottom (z = 0..10)
    world.append(svgEl('g', { 'data-layer-part': 'logic-die-base' },
      blockMarkup(P, 4, 4, 0, W - 8, D - 8, 10, pal.die, { stroke: pal.reticleStroke, strokeWidth: 0.9 }) +
      `<text transform="${isoTextTransform(P, 18, D - 3.5, 5, 'left')}" font-size="9.5" font-family="var(--font-mono)" fill="${pal.muted}" pointer-events="none">Logic Die · Core #${owner} 计算基片</text>`
    ));

    // 4 PEs on the Logic Die (z = 12..82), arranged 2x2
    const peW = 112, peD = 94, peGapX = 24, peGapY = 20;
    const startX = (W - (peW * 2 + peGapX)) / 2;
    const startY = (D - (peD * 2 + peGapY)) / 2;

    const pePositions = [
      { id: 0, gx: 0, gy: 0 },
      { id: 1, gx: 1, gy: 0 },
      { id: 2, gx: 0, gy: 1 },
      { id: 3, gx: 1, gy: 1 }
    ];

    // Peer GMOV links between adjacent PEs on Logic Die
    const midY0 = startY + peD * 0.5;
    const midY1 = startY + peD + peGapY + peD * 0.5;
    const midX0 = startX + peW * 0.5;
    const midX1 = startX + peW + peGapX + peW * 0.5;
    world.append(svgEl('g', { 'data-layer-part': 'pe-gmov-links' },
      line3D(P, [startX + peW, midY0, 66], [startX + peW + peGapX, midY0, 66], pal.localMem, 1.8, '3 3') +
      line3D(P, [startX + peW, midY1, 66], [startX + peW + peGapX, midY1, 66], pal.localMem, 1.8, '3 3') +
      line3D(P, [midX0, startY + peD, 66], [midX0, startY + peD + peGapY, 66], pal.localMem, 1.8, '3 3') +
      line3D(P, [midX1, startY + peD, 66], [midX1, startY + peD + peGapY, 66], pal.localMem, 1.8, '3 3')
    ));

    for (const pos of pePositions) {
      const px = startX + pos.gx * (peW + peGapX);
      const py = startY + pos.gy * (peD + peGapY);

      // PE compute deck (z = 12..34) + Cube/Vector/Scalar micro-blocks (z = 34..56) + PE Local cap (z = 60..74)
      const uPad = 8;
      const peDeck = blockMarkup(P, px, py, 12, peW, peD, 22, pal.pe, { stroke: pal.reticleStroke, strokeWidth: 0.8 });
      const cubeBlk = blockMarkup(P, px + uPad, py + uPad, 34, 48, 44, 22, pal.cube);
      const vecBlk = blockMarkup(P, px + uPad + 54, py + uPad, 34, 40, 44, 18, pal.vector);
      const scaBlk = blockMarkup(P, px + uPad, py + uPad + 50, 34, 94, 26, 14, pal.scalar);
      const peLocalSlab = blockMarkup(P, px + 4, py + 4, 62, peW - 8, peD - 8, 12, pal.localMem, { opacity: 0.78, stroke: pal.light ? '#256096' : '#8bc4f7', strokeWidth: 0.7 });

      // Vertical TSV / Hybrid Bonding pillars going UP to Shared Tile (z = 74..166)
      const tsvLines =
        line3D(P, [px + peW * 0.35, py + peD * 0.5, 74], [px + peW * 0.35, py + peD * 0.5, 166], pal.localMem, 1.5, '3 3') +
        line3D(P, [px + peW * 0.65, py + peD * 0.5, 74], [px + peW * 0.65, py + peD * 0.5, 166], pal.sharedMem, 1.5, '3 3');

      const peGroup = svgEl('g', { class: 'wse-iso-hit', 'data-pe': pos.id },
        peDeck +
        cubeBlk + vecBlk + scaBlk +
        peLocalSlab +
        wireframeMarkup(P, px, py, 12, peW, peD, 64, pal.wire, 1.0) +
        tsvLines +
        `<text transform="${isoTextTransform(P, px + 8, py + peD + 0.5, 24, 'left')}" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="${pal.ink}" pointer-events="none">PE${pos.id}</text>` +
        `<text transform="${isoTextTransform(P, px + 8, py + peD - 3.5, 68, 'left')}" font-size="8.5" font-family="var(--font-mono)" fill="#ffffff" pointer-events="none">PE Local</text>` +
        `<text transform="${isoTextTransform(P, px + peW + 0.5, py + peD - 10, 24, 'right')}" font-size="9" font-family="var(--font-mono)" fill="${pal.muted}" pointer-events="none">Cube·Vec·Sca</text>`
      );

      makeInteractive(
        peGroup,
        `PE${pos.id}`,
        `Core #${owner} · PE${pos.id} · 底层逻辑单元 + PE Local · 点击下钻`,
        () => { state.pe = pos.id; state.level = 'pe'; rerender(); }
      );
      world.append(peGroup);
    }

    // Upper Stacked Layer 1: Shared Tile / ShareTileReg (z = 166..186, semi-transparent so Logic Die PEs stay visible)
    world.append(svgEl('g', { 'data-layer-part': 'core-shared-tile', 'pointer-events': 'none' },
      blockMarkup(P, 18, 18, 166, W - 36, D - 36, 18, pal.sharedMem, { opacity: 0.72, stroke: pal.light ? '#374596' : '#9aa7f5', strokeWidth: 0.9 }) +
      `<text transform="${isoTextTransform(P, 28, D - 17.5, 176, 'left')}" font-size="11" font-weight="600" fill="#ffffff">L1 · Shared Tile / ShareTileReg</text>` +
      `<text transform="${isoTextTransform(P, W - 17.5, D - 26, 176, 'right')}" font-size="9.5" fill="rgba(255,255,255,0.88)">核内 4 PE 共享</text>`
    ));

    // TSV links between L1 Shared Tile and L2 3D SRAM Die (z = 184..216)
    world.append(svgEl('g', { 'data-layer-part': 'sram-tsvs', 'pointer-events': 'none' },
      line3D(P, [76, 76, 184], [76, 76, 216], pal.sram, 1.8, '3 2') +
      line3D(P, [W - 76, 76, 184], [W - 76, 76, 216], pal.sram, 1.8, '3 2') +
      line3D(P, [76, D - 76, 184], [76, D - 76, 216], pal.sram, 1.8, '3 2') +
      line3D(P, [W - 76, D - 76, 184], [W - 76, D - 76, 216], pal.sram, 1.8, '3 2')
    ));

    // Top 3D-Stacked Layer 2: Core Shared SRAM Die (z = 216..248)
    world.append(svgEl('g', { 'data-layer-part': 'core-sram', 'pointer-events': 'none' },
      blockMarkup(P, 12, 12, 216, W - 24, D - 24, 30, pal.sram, { opacity: 0.76, stroke: pal.light ? '#1b5399' : '#7ec0ff', strokeWidth: 1.0 }) +
      `<text transform="${isoTextTransform(P, 24, D - 11.5, 232, 'left')}" font-size="12" font-weight="700" fill="#ffffff">L2 · Core #${owner} 3D 堆叠 SRAM Die</text>` +
      `<text transform="${isoTextTransform(P, W - 11.5, D - 24, 232, 'right')}" font-size="10" fill="rgba(255,255,255,0.88)">Hybrid Bonding / TSV</text>`
    ));

    // Outer Core 3D package wireframe
    world.append(svgEl('g', { 'pointer-events': 'none' },
      wireframeMarkup(P, 0, 0, 0, W, D, H, pal.wire, 1.8) +
      `<g transform="${isoTextTransform(P, 0, D * 0.86, H + 12, 'right')}">` +
        `<text font-size="21" font-weight="700" fill="${pal.ink}">Core #${owner}</text>` +
        `<text y="19" font-size="11" fill="${pal.muted}">${p.id} · R${state.reticle}(r${state.row},c${state.col}) · 3D 封装：Logic Die(4 PE) 在下 · SRAM 堆叠在上</text>` +
      `</g>`
    ));
  }

  // ---------- Level 3: PE -> 3D Physical Packaging (Logic Compute at bottom -> L0 PE Local -> L1 Shared -> L2 3D SRAM on top) ----------
  function buildPeScene(world, P, pal) {
    const p = platform();
    const owner = ownerOf(p, state.reticle, state.row, state.col);
    const W = 310, D = 250, H = 314;

    // Arrowhead markers
    world.append(svgEl('defs', {},
      `<marker id="wse-arrow-scalar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${pal.scalar}"/></marker>` +
      `<marker id="wse-arrow-sram" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${pal.localMem}"/></marker>`
    ));

    // Bottom Logic Die Substrate (z = 0..10)
    world.append(svgEl('g', { 'data-layer-part': 'pe-logic-die', 'pointer-events': 'none' },
      blockMarkup(P, 6, 6, 0, W - 12, D - 12, 10, pal.die, { stroke: pal.reticleStroke, strokeWidth: 0.9 }) +
      `<text transform="${isoTextTransform(P, 20, D - 5.5, 5, 'left')}" font-size="9.5" font-family="var(--font-mono)" fill="${pal.muted}">Logic Die · PE${state.pe} 计算硅片（底层）</text>`
    ));

    // Bottom Compute Layer (z = 12..82): Cube, Vector, Scalar
    const zBase = 12;

    // Unit 1: Cube Matrix Unit (back-left)
    const cubeSpec = COMPUTE_UNITS[0];
    const cubeSelected = state.selectedUnit === 'cube';
    let cubeGrid = '';
    for (let i = 1; i < 4; i++) {
      cubeGrid += line3D(P, [26 + i * 29.5, 28, zBase + 66.5], [26 + i * 29.5, 138, zBase + 66.5], 'rgba(0,0,0,0.22)', 1);
      cubeGrid += line3D(P, [26, 28 + i * 27.5, zBase + 66.5], [144, 28 + i * 27.5, zBase + 66.5], 'rgba(0,0,0,0.22)', 1);
    }
    const cubeGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'cube' },
      blockMarkup(P, 26, 28, zBase, 118, 110, 66, pal.cube, { stroke: cubeSelected ? pal.ink : 'none', strokeWidth: cubeSelected ? 2.2 : 0 }) +
      cubeGrid +
      `<text transform="${isoTextTransform(P, 85, 83, zBase + 67.5, 'top')}" text-anchor="middle" dominant-baseline="central" font-size="13.5" font-weight="700" fill="#101820" pointer-events="none">CUBE</text>` +
      `<text transform="${isoTextTransform(P, 34, 138.5, zBase + 38, 'left')}" font-size="11.5" font-weight="700" fill="#101820" pointer-events="none">Cube 矩阵单元</text>` +
      `<text transform="${isoTextTransform(P, 34, 138.5, zBase + 23, 'left')}" font-size="9.5" fill="rgba(16,24,32,0.78)" pointer-events="none">MatMul / MMA</text>`
    );
    makeInteractive(cubeGroup, cubeSpec.name, `${cubeSpec.name} · ${cubeSpec.desc}`, () => { state.selectedUnit = 'cube'; rerender(); });
    world.append(cubeGroup);

    // Unit 2: Vector SIMD Unit (back-right)
    const vecSpec = COMPUTE_UNITS[1];
    const vecSelected = state.selectedUnit === 'vector';
    let vecLanes = '';
    for (let i = 1; i < 5; i++) {
      vecLanes += line3D(P, [168, 28 + i * 22, zBase + 54.5], [284, 28 + i * 22, zBase + 54.5], 'rgba(0,0,0,0.22)', 1);
    }
    const vecGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'vector' },
      blockMarkup(P, 168, 28, zBase, 116, 110, 54, pal.vector, { stroke: vecSelected ? pal.ink : 'none', strokeWidth: vecSelected ? 2.2 : 0 }) +
      vecLanes +
      `<text transform="${isoTextTransform(P, 226, 83, zBase + 55.5, 'top')}" text-anchor="middle" dominant-baseline="central" font-size="13.5" font-weight="700" fill="#101a0b" pointer-events="none">VECTOR</text>` +
      `<text transform="${isoTextTransform(P, 284.5, 130, zBase + 32, 'right')}" font-size="11" font-weight="700" fill="#101a0b" pointer-events="none">Vector 向量</text>` +
      `<text transform="${isoTextTransform(P, 284.5, 130, zBase + 18, 'right')}" font-size="9" fill="rgba(16,26,11,0.78)" pointer-events="none">128B SIMD</text>`
    );
    makeInteractive(vecGroup, vecSpec.name, `${vecSpec.name} · ${vecSpec.desc}`, () => { state.selectedUnit = 'vector'; rerender(); });
    world.append(vecGroup);

    // Control dispatch conduits from Scalar -> Cube & Vector
    world.append(svgEl('g', { 'data-layer-part': 'scalar-dispatch' },
      polyPath3D(P, [[110, 168, zBase + 38], [110, 152, zBase + 38], [84, 152, zBase + 38], [84, 140, zBase + 38]], pal.scalar, 2.2, '5 3', 'url(#wse-arrow-scalar)') +
      polyPath3D(P, [[200, 168, zBase + 38], [200, 152, zBase + 38], [226, 152, zBase + 38], [226, 140, zBase + 38]], pal.scalar, 2.2, '5 3', 'url(#wse-arrow-scalar)')
    ));

    // Unit 3: Scalar Control Unit (front)
    const scaSpec = COMPUTE_UNITS[2];
    const scaSelected = state.selectedUnit === 'scalar';
    const scaGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'scalar' },
      blockMarkup(P, 26, 168, zBase, 258, 54, 40, pal.scalar, { stroke: scaSelected ? pal.ink : 'none', strokeWidth: scaSelected ? 2.2 : 0 }) +
      `<text transform="${isoTextTransform(P, 155, 195, zBase + 41, 'top')}" text-anchor="middle" dominant-baseline="central" font-size="12.5" font-weight="700" fill="#1e1505" pointer-events="none">SCALAR · 控制 / 寻址 / 派发</text>` +
      `<text transform="${isoTextTransform(P, 36, 222.5, zBase + 21, 'left')}" font-size="11.5" font-weight="700" fill="#1e1505" pointer-events="none">Scalar 标量控制单元</text>` +
      `<text transform="${isoTextTransform(P, 284.5, 214, zBase + 21, 'right')}" font-size="9.5" fill="rgba(30,21,5,0.82)" pointer-events="none">Dispatch</text>`
    );
    makeInteractive(scaGroup, scaSpec.name, `${scaSpec.name} · ${scaSpec.desc}`, () => { state.selectedUnit = 'scalar'; rerender(); });
    world.append(scaGroup);

    // Vertical TSV / Hybrid Bonding data conduits from Logic Compute (z = 78) UP to L0 PE Local (z = 160)
    world.append(svgEl('g', { 'data-layer-part': 'sram-conduits' },
      line3D(P, [84, 86, zBase + 66], [84, 86, 160], pal.localMem, 2.0, '4 3', 'url(#wse-arrow-sram)') +
      line3D(P, [226, 86, zBase + 54], [226, 86, 160], pal.localMem, 2.0, '4 3', 'url(#wse-arrow-sram)') +
      line3D(P, [155, 195, zBase + 40], [155, 195, 160], pal.bus, 1.6, '4 3')
    ));

    // Stacked Memory Layer 0 (above Compute): PE-private Local SRAM / CellReg (z = 160..182)
    const localSpec = COMPUTE_UNITS.find(u => u.id === 'local-mem');
    const localSel = state.selectedUnit === 'local-mem';
    const localGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'local-mem' },
      blockMarkup(P, 22, 22, 160, W - 44, D - 44, 22, pal.localMem, { opacity: 0.72, stroke: localSel ? pal.ink : (pal.light ? '#256096' : '#9bd1ff'), strokeWidth: localSel ? 2.2 : 0.9 }) +
      `<text transform="${isoTextTransform(P, 32, D - 21.5, 172, 'left')}" font-size="11.5" font-weight="600" fill="#ffffff" pointer-events="none">L0 · PE${state.pe} 私有 Local / CellReg</text>` +
      `<text transform="${isoTextTransform(P, W - 21.5, D - 26, 172, 'right')}" font-size="9.5" fill="rgba(255,255,255,0.88)" pointer-events="none">GMOV / M32·M16</text>`
    );
    makeInteractive(localGroup, localSpec.name, `${localSpec.name} · ${localSpec.desc}`, () => { state.selectedUnit = 'local-mem'; rerender(); });
    world.append(localGroup);

    // Stacked Memory Layer 1: Shared Tile / ShareTileReg (z = 210..232)
    const sharedSpec = COMPUTE_UNITS.find(u => u.id === 'shared-mem');
    const sharedSel = state.selectedUnit === 'shared-mem';
    const sharedGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'shared-mem' },
      line3D(P, [84, 125, 182], [84, 125, 210], pal.sharedMem, 1.8, '3 2') +
      line3D(P, [226, 125, 182], [226, 125, 210], pal.sharedMem, 1.8, '3 2') +
      blockMarkup(P, 18, 18, 210, W - 36, D - 36, 22, pal.sharedMem, { opacity: 0.72, stroke: sharedSel ? pal.ink : (pal.light ? '#374596' : '#9aa7f5'), strokeWidth: sharedSel ? 2.2 : 0.9 }) +
      `<text transform="${isoTextTransform(P, 28, D - 17.5, 222, 'left')}" font-size="11.5" font-weight="600" fill="#ffffff" pointer-events="none">L1 · Shared Tile / ShareTileReg</text>` +
      `<text transform="${isoTextTransform(P, W - 17.5, D - 24, 222, 'right')}" font-size="9.5" fill="rgba(255,255,255,0.88)" pointer-events="none">核内 4 PE 共享</text>`
    );
    makeInteractive(sharedGroup, sharedSpec.name, `${sharedSpec.name} · ${sharedSpec.desc}`, () => { state.selectedUnit = 'shared-mem'; rerender(); });
    world.append(sharedGroup);

    // Top Stacked Memory Layer 2: Core 3D Stacked SRAM Die (GM) (z = 262..290)
    const sramSpec = COMPUTE_UNITS.find(u => u.id === 'core-sram');
    const sramSel = state.selectedUnit === 'core-sram';
    const sramGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'core-sram' },
      line3D(P, [84, 125, 232], [84, 125, 262], pal.sram, 1.8, '3 2') +
      line3D(P, [226, 125, 232], [226, 125, 262], pal.sram, 1.8, '3 2') +
      blockMarkup(P, 14, 14, 262, W - 28, D - 28, 28, pal.sram, { opacity: 0.76, stroke: sramSel ? pal.ink : (pal.light ? '#1b5399' : '#7ec0ff'), strokeWidth: sramSel ? 2.2 : 1.0 }) +
      `<text transform="${isoTextTransform(P, 26, D - 13.5, 277, 'left')}" font-size="12" font-weight="700" fill="#ffffff" pointer-events="none">L2 · Core #${owner} 3D 堆叠 SRAM Die</text>` +
      `<text transform="${isoTextTransform(P, W - 13.5, D - 24, 277, 'right')}" font-size="9.5" fill="rgba(255,255,255,0.88)" pointer-events="none">TLOAD / TSTORE · TSV</text>`
    );
    makeInteractive(sramGroup, sramSpec.name, `${sramSpec.name} · ${sramSpec.desc}`, () => { state.selectedUnit = 'core-sram'; rerender(); });
    world.append(sramGroup);

    // Outer PE 3D package wireframe
    world.append(svgEl('g', { 'pointer-events': 'none' },
      wireframeMarkup(P, 0, 0, 0, W, D, H, pal.wire, 1.8) +
      `<g transform="${isoTextTransform(P, 0, D * 0.84, H + 12, 'right')}">` +
        `<text font-size="20" font-weight="700" fill="${pal.ink}">Core #${owner} · PE${state.pe}</text>` +
        `<text y="19" font-size="10.5" fill="${pal.muted}">${p.id} · R${state.reticle}(r${state.row},c${state.col}) · 3D 封装：Logic 在下 · 多层 SRAM 堆叠在上</text>` +
      `</g>`
    ));
  }

  // ---------- Level 2 (Front Cross-Section): Core 3D Stacked Packaging ----------
  function buildCoreFrontScene(world, pal) {
    const p = platform();
    const owner = ownerOf(p, state.reticle, state.row, state.col);
    const W = 680;
    const x0 = 24;
    const innerW = W - x0 * 2;
    const yTitle = 28;
    const yPkgTop = 58;

    const yL2 = 76, hL2 = 54;
    const yL1 = 166, hL1 = 44;
    const yPeTop = 250, hPe = 128;
    const yDie = 384, hDie = 24;
    const yPkgBot = 420;

    // Title
    world.append(svgEl('g', { 'pointer-events': 'none' },
      `<text x="${x0}" y="${yTitle}" font-size="20" font-weight="700" fill="${pal.ink}">Core #${owner} · 正视剖面图</text>` +
      `<text x="${x0}" y="${yTitle + 18}" font-size="11" fill="${pal.muted}">${p.id} · Reticle ${state.reticle} (r${state.row}, c${state.col}) · 3D 物理封装正视图：Logic Die(4 PE) 在下 · SRAM Die 堆叠在上</text>`
    ));

    // Outer 3D package outline
    world.append(svgEl('rect', {
      x: x0 - 12, y: yPkgTop, width: innerW + 24, height: yPkgBot - yPkgTop, rx: 10,
      fill: 'none', stroke: pal.wire, 'stroke-width': 1.5, 'stroke-dasharray': '6 4', 'pointer-events': 'none'
    }));

    // Top Layer: L2 Core Shared SRAM Die
    world.append(svgEl('g', { 'data-layer-part': 'core-sram', 'pointer-events': 'none' },
      `<rect x="${x0}" y="${yL2}" width="${innerW}" height="${hL2}" rx="6" fill="${pal.sram}" stroke="${pal.light ? '#1b5399' : '#7ec0ff'}" stroke-width="1.2"/>` +
      `<text x="${x0 + 16}" y="${yL2 + 24}" font-size="13.5" font-weight="700" fill="#ffffff">L2 · Core #${owner} 3D 堆叠 SRAM Die (GM)</text>` +
      `<text x="${x0 + 16}" y="${yL2 + 42}" font-size="10.5" fill="rgba(255,255,255,0.88)">local_sram_base / remote_sram_base · TLOAD / TSTORE</text>` +
      `<text x="${x0 + innerW - 14}" y="${yL2 + 31}" text-anchor="end" font-size="10.5" font-family="var(--font-mono)" fill="rgba(255,255,255,0.9)">SRAM Die（顶层）</text>`
    ));

    // TSV / Hybrid Bonding pillars between L2 and L1
    let tsvL2L1 = '';
    for (let i = 0; i < 8; i++) {
      const tx = x0 + 44 + i * ((innerW - 88) / 7);
      tsvL2L1 += `<line x1="${tx.toFixed(1)}" y1="${yL2 + hL2}" x2="${tx.toFixed(1)}" y2="${yL1}" stroke="${pal.sram}" stroke-width="2" stroke-dasharray="4 3"/>`;
      tsvL2L1 += `<circle cx="${tx.toFixed(1)}" cy="${(yL2 + hL2 + yL1) / 2}" r="2.6" fill="${pal.sram}"/>`;
    }
    world.append(svgEl('g', { 'data-layer-part': 'sram-tsvs', 'pointer-events': 'none' },
      tsvL2L1 +
      `<text x="${x0 + innerW / 2}" y="${(yL2 + hL2 + yL1) / 2 + 4}" text-anchor="middle" font-size="10" font-family="var(--font-mono)" fill="${pal.muted}">Hybrid Bonding / TSV 垂直互连</text>`
    ));

    // Middle Layer: L1 Shared Tile / ShareTileReg
    world.append(svgEl('g', { 'data-layer-part': 'core-shared-tile', 'pointer-events': 'none' },
      `<rect x="${x0 + 10}" y="${yL1}" width="${innerW - 20}" height="${hL1}" rx="6" fill="${pal.sharedMem}" stroke="${pal.light ? '#374596' : '#9aa7f5'}" stroke-width="1.1"/>` +
      `<text x="${x0 + 26}" y="${yL1 + 20}" font-size="12.5" font-weight="600" fill="#ffffff">L1 · Shared Tile / ShareTileReg</text>` +
      `<text x="${x0 + 26}" y="${yL1 + 35}" font-size="10" fill="rgba(255,255,255,0.86)">SharedMatrixLeft / Right · 核内 4 PE 共享高速层</text>` +
      `<text x="${x0 + innerW - 24}" y="${yL1 + 26}" text-anchor="end" font-size="10" font-family="var(--font-mono)" fill="rgba(255,255,255,0.9)">4 PE Shared</text>`
    ));

    // 4 PEs side-by-side on Logic Die (all directly visible & clickable)
    const peGap = 14;
    const peW = (innerW - peGap * 3) / 4;
    for (let i = 0; i < PES_PER_CORE; i++) {
      const px = x0 + i * (peW + peGap);
      const tsvX1 = px + peW * 0.34;
      const tsvX2 = px + peW * 0.66;

      // Vertical TSV links from L1 down to this PE's L0 Local
      const tsvMarkup =
        `<line x1="${tsvX1.toFixed(1)}" y1="${yL1 + hL1}" x2="${tsvX1.toFixed(1)}" y2="${yPeTop}" stroke="${pal.sharedMem}" stroke-width="1.8" stroke-dasharray="3 3" pointer-events="none"/>` +
        `<line x1="${tsvX2.toFixed(1)}" y1="${yL1 + hL1}" x2="${tsvX2.toFixed(1)}" y2="${yPeTop}" stroke="${pal.localMem}" stroke-width="1.8" stroke-dasharray="3 3" pointer-events="none"/>`;

      // GMOV horizontal link to next PE
      const gmovMarkup = i < PES_PER_CORE - 1
        ? `<line x1="${(px + peW).toFixed(1)}" y1="${yPeTop + 21}" x2="${(px + peW + peGap).toFixed(1)}" y2="${yPeTop + 21}" stroke="${pal.localMem}" stroke-width="2" stroke-dasharray="3 2" pointer-events="none"/>`
        : '';

      const pad = 8;
      const unitY = yPeTop + 44;
      const unitH = 54;
      const unitW = (peW - pad * 2 - 8) / 3;

      const peGroup = svgEl('g', { class: 'wse-iso-hit', 'data-pe': i },
        tsvMarkup +
        gmovMarkup +
        `<rect class="wse-focus-ring" x="${px.toFixed(1)}" y="${yPeTop}" width="${peW.toFixed(1)}" height="${hPe}" rx="6" fill="${pal.pe}" stroke="${pal.wire}" stroke-width="1.1"/>` +
        // L0 PE Local band on top of PE
        `<rect x="${(px + 5).toFixed(1)}" y="${yPeTop + 6}" width="${(peW - 10).toFixed(1)}" height="30" rx="4" fill="${pal.localMem}" stroke="${pal.light ? '#256096' : '#8bc4f7'}" stroke-width="0.9"/>` +
        `<text x="${(px + peW / 2).toFixed(1)}" y="${yPeTop + 20}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#ffffff" pointer-events="none">L0 · PE${i} Local</text>` +
        `<text x="${(px + peW / 2).toFixed(1)}" y="${yPeTop + 32}" text-anchor="middle" font-size="8.5" font-family="var(--font-mono)" fill="rgba(255,255,255,0.88)" pointer-events="none">CellReg / GMOV</text>` +
        // Compute units row inside PE
        `<rect x="${(px + pad).toFixed(1)}" y="${unitY}" width="${unitW.toFixed(1)}" height="${unitH}" rx="3.5" fill="${pal.cube}"/>` +
        `<text x="${(px + pad + unitW / 2).toFixed(1)}" y="${unitY + 31}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#101820" pointer-events="none">Cube</text>` +
        `<rect x="${(px + pad + unitW + 4).toFixed(1)}" y="${unitY}" width="${unitW.toFixed(1)}" height="${unitH}" rx="3.5" fill="${pal.vector}"/>` +
        `<text x="${(px + pad + unitW + 4 + unitW / 2).toFixed(1)}" y="${unitY + 31}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#101a0b" pointer-events="none">Vec</text>` +
        `<rect x="${(px + pad + (unitW + 4) * 2).toFixed(1)}" y="${unitY}" width="${unitW.toFixed(1)}" height="${unitH}" rx="3.5" fill="${pal.scalar}"/>` +
        `<text x="${(px + pad + (unitW + 4) * 2 + unitW / 2).toFixed(1)}" y="${unitY + 31}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1e1505" pointer-events="none">Sca</text>` +
        // PE footer label
        `<text x="${(px + peW / 2).toFixed(1)}" y="${yPeTop + hPe - 10}" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="${pal.ink}" pointer-events="none">PE${i}</text>`
      );

      makeInteractive(
        peGroup,
        `PE${i}`,
        `Core #${owner} · PE${i} · 底层逻辑单元 + PE Local · 点击下钻`,
        () => { state.pe = i; state.level = 'pe'; rerender(); }
      );
      world.append(peGroup);
    }

    // Bottom Logic Die Substrate
    world.append(svgEl('g', { 'data-layer-part': 'logic-die-base', 'pointer-events': 'none' },
      `<rect x="${x0}" y="${yDie}" width="${innerW}" height="${hDie}" rx="4" fill="${pal.die}" stroke="${pal.reticleStroke}" stroke-width="1"/>` +
      `<text x="${x0 + innerW / 2}" y="${yDie + 16}" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="${pal.muted}">Logic Die · Core #${owner} 计算硅片（底层）</text>`
    ));

    // Right-side Z-axis physical stack ruler
    const rx = x0 + innerW + 28;
    world.append(svgEl('g', { 'pointer-events': 'none' },
      `<line x1="${rx}" y1="${yDie + hDie}" x2="${rx}" y2="${yL2}" stroke="${pal.muted}" stroke-width="1.3"/>` +
      `<polygon points="${rx},${yL2 - 6} ${rx - 4},${yL2 + 3} ${rx + 4},${yL2 + 3}" fill="${pal.muted}"/>` +
      `<text x="${rx + 10}" y="${yL2 + 12}" font-size="10.5" font-weight="700" fill="${pal.ink}">+Z 3D 堆叠</text>` +
      `<text x="${rx + 10}" y="${yL2 + 32}" font-size="10" fill="${pal.sram}">L2 SRAM Die</text>` +
      `<text x="${rx + 10}" y="${yL1 + 26}" font-size="10" fill="${pal.sharedMem}">L1 Shared</text>` +
      `<text x="${rx + 10}" y="${yPeTop + 24}" font-size="10" fill="${pal.localMem}">L0 PE Local</text>` +
      `<text x="${rx + 10}" y="${yPeTop + 82}" font-size="10" fill="${pal.muted}">PE Logic</text>` +
      `<text x="${rx + 10}" y="${yDie + 16}" font-size="10" fill="${pal.muted}">Logic Die</text>`
    ));
  }

  // ---------- Level 3 (Front Cross-Section): PE 3D Stacked Packaging ----------
  function buildPeFrontScene(world, pal) {
    const p = platform();
    const owner = ownerOf(p, state.reticle, state.row, state.col);
    const W = 680;
    const x0 = 24;
    const innerW = W - x0 * 2;
    const yTitle = 28;
    const yPkgTop = 56;

    const yL2 = 72, hL2 = 48;
    const yL1 = 148, hL1 = 44;
    const yL0 = 220, hL0 = 44;
    const yComp = 302, hComp = 84;
    const yDie = 394, hDie = 24;
    const yPkgBot = 430;

    world.append(svgEl('defs', {},
      `<marker id="wse-front-arrow-scalar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${pal.scalar}"/></marker>` +
      `<marker id="wse-front-arrow-sram" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${pal.localMem}"/></marker>`
    ));

    // Title
    world.append(svgEl('g', { 'pointer-events': 'none' },
      `<text x="${x0}" y="${yTitle}" font-size="20" font-weight="700" fill="${pal.ink}">Core #${owner} · PE${state.pe} · 正视剖面图</text>` +
      `<text x="${x0}" y="${yTitle + 18}" font-size="11" fill="${pal.muted}">${p.id} · Reticle ${state.reticle} (r${state.row}, c${state.col}) · 3D 物理封装正视图：点击任意计算单元或存储层查看详情</text>`
    ));

    // Outer 3D package outline
    world.append(svgEl('rect', {
      x: x0 - 12, y: yPkgTop, width: innerW + 24, height: yPkgBot - yPkgTop, rx: 10,
      fill: 'none', stroke: pal.wire, 'stroke-width': 1.5, 'stroke-dasharray': '6 4', 'pointer-events': 'none'
    }));

    // L2: Core 3D Stacked SRAM Die
    const sramSpec = COMPUTE_UNITS.find(u => u.id === 'core-sram');
    const sramSel = state.selectedUnit === 'core-sram';
    const sramGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'core-sram' },
      `<rect class="wse-focus-ring" x="${x0}" y="${yL2}" width="${innerW}" height="${hL2}" rx="6" fill="${pal.sram}" stroke="${sramSel ? pal.ink : (pal.light ? '#1b5399' : '#7ec0ff')}" stroke-width="${sramSel ? 2.6 : 1.1}"/>` +
      `<text x="${x0 + 16}" y="${yL2 + 21}" font-size="13" font-weight="700" fill="#ffffff" pointer-events="none">L2 · Core #${owner} 3D 堆叠 SRAM Die (GM)</text>` +
      `<text x="${x0 + 16}" y="${yL2 + 38}" font-size="10" fill="rgba(255,255,255,0.88)" pointer-events="none">TLOAD / TSTORE (TLSU) · local_sram_base / remote_sram_base</text>` +
      `<text x="${x0 + innerW - 14}" y="${yL2 + 28}" text-anchor="end" font-size="10" font-family="var(--font-mono)" fill="rgba(255,255,255,0.9)" pointer-events="none">SRAM Die</text>`
    );
    makeInteractive(sramGroup, sramSpec.name, `${sramSpec.name} · ${sramSpec.desc}`, () => { state.selectedUnit = 'core-sram'; rerender(); });
    world.append(sramGroup);

    // TSV links L2 <-> L1
    world.append(svgEl('g', { 'pointer-events': 'none' },
      `<line x1="${x0 + 150}" y1="${yL2 + hL2}" x2="${x0 + 150}" y2="${yL1}" stroke="${pal.sram}" stroke-width="2" stroke-dasharray="4 3"/>` +
      `<line x1="${x0 + innerW / 2}" y1="${yL2 + hL2}" x2="${x0 + innerW / 2}" y2="${yL1}" stroke="${pal.sram}" stroke-width="2" stroke-dasharray="4 3"/>` +
      `<line x1="${x0 + innerW - 150}" y1="${yL2 + hL2}" x2="${x0 + innerW - 150}" y2="${yL1}" stroke="${pal.sram}" stroke-width="2" stroke-dasharray="4 3"/>` +
      `<text x="${x0 + innerW / 2 + 10}" y="${(yL2 + hL2 + yL1) / 2 + 4}" font-size="9.5" font-family="var(--font-mono)" fill="${pal.muted}">TSV / TLOAD·TSTORE</text>`
    ));

    // L1: Shared Tile / ShareTileReg
    const sharedSpec = COMPUTE_UNITS.find(u => u.id === 'shared-mem');
    const sharedSel = state.selectedUnit === 'shared-mem';
    const sharedGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'shared-mem' },
      `<rect class="wse-focus-ring" x="${x0 + 12}" y="${yL1}" width="${innerW - 24}" height="${hL1}" rx="6" fill="${pal.sharedMem}" stroke="${sharedSel ? pal.ink : (pal.light ? '#374596' : '#9aa7f5')}" stroke-width="${sharedSel ? 2.6 : 1.1}"/>` +
      `<text x="${x0 + 28}" y="${yL1 + 19}" font-size="12.5" font-weight="600" fill="#ffffff" pointer-events="none">L1 · Shared Tile / ShareTileReg</text>` +
      `<text x="${x0 + 28}" y="${yL1 + 35}" font-size="10" fill="rgba(255,255,255,0.86)" pointer-events="none">SharedMatrixLeft / Right · 核内 4 PE 共享</text>` +
      `<text x="${x0 + innerW - 26}" y="${yL1 + 26}" text-anchor="end" font-size="10" font-family="var(--font-mono)" fill="rgba(255,255,255,0.9)" pointer-events="none">4 PE Shared</text>`
    );
    makeInteractive(sharedGroup, sharedSpec.name, `${sharedSpec.name} · ${sharedSpec.desc}`, () => { state.selectedUnit = 'shared-mem'; rerender(); });
    world.append(sharedGroup);

    // Links L1 <-> L0
    world.append(svgEl('g', { 'pointer-events': 'none' },
      `<line x1="${x0 + 150}" y1="${yL1 + hL1}" x2="${x0 + 150}" y2="${yL0}" stroke="${pal.sharedMem}" stroke-width="2" stroke-dasharray="4 3"/>` +
      `<line x1="${x0 + innerW - 150}" y1="${yL1 + hL1}" x2="${x0 + innerW - 150}" y2="${yL0}" stroke="${pal.sharedMem}" stroke-width="2" stroke-dasharray="4 3"/>` +
      `<text x="${x0 + innerW / 2}" y="${(yL1 + hL1 + yL0) / 2 + 4}" text-anchor="middle" font-size="9.5" font-family="var(--font-mono)" fill="${pal.muted}">TMOV / 核内共享高速通路</text>`
    ));

    // L0: PE Private Local / CellReg
    const localSpec = COMPUTE_UNITS.find(u => u.id === 'local-mem');
    const localSel = state.selectedUnit === 'local-mem';
    const localGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'local-mem' },
      `<rect class="wse-focus-ring" x="${x0 + 24}" y="${yL0}" width="${innerW - 48}" height="${hL0}" rx="6" fill="${pal.localMem}" stroke="${localSel ? pal.ink : (pal.light ? '#256096' : '#9bd1ff')}" stroke-width="${localSel ? 2.6 : 1.1}"/>` +
      `<text x="${x0 + 40}" y="${yL0 + 19}" font-size="12.5" font-weight="600" fill="#ffffff" pointer-events="none">L0 · PE${state.pe} 私有 Local / CellReg</text>` +
      `<text x="${x0 + 40}" y="${yL0 + 35}" font-size="10" fill="rgba(255,255,255,0.88)" pointer-events="none">CellReg (M32 / M16 / CUBE_M32) · GMOV 跨 PE 直连</text>` +
      `<text x="${x0 + innerW - 38}" y="${yL0 + 26}" text-anchor="end" font-size="10" font-family="var(--font-mono)" fill="rgba(255,255,255,0.9)" pointer-events="none">PE${state.pe} Private</text>`
    );
    makeInteractive(localGroup, localSpec.name, `${localSpec.name} · ${localSpec.desc}`, () => { state.selectedUnit = 'local-mem'; rerender(); });
    world.append(localGroup);

    // 3 Compute Units side-by-side on Logic Die
    const compGap = 18;
    const cubeW = 206, vecW = 206, scaW = innerW - cubeW - vecW - compGap * 2;
    const xCube = x0;
    const xVec = xCube + cubeW + compGap;
    const xSca = xVec + vecW + compGap;

    // Vertical conduits from Compute Units UP to L0 Local
    world.append(svgEl('g', { 'data-layer-part': 'sram-conduits', 'pointer-events': 'none' },
      `<line x1="${xCube + cubeW / 2}" y1="${yComp}" x2="${xCube + cubeW / 2}" y2="${yL0 + hL0 + 2}" stroke="${pal.localMem}" stroke-width="2.2" stroke-dasharray="4 3" marker-end="url(#wse-front-arrow-sram)"/>` +
      `<line x1="${xVec + vecW / 2}" y1="${yComp}" x2="${xVec + vecW / 2}" y2="${yL0 + hL0 + 2}" stroke="${pal.localMem}" stroke-width="2.2" stroke-dasharray="4 3" marker-end="url(#wse-front-arrow-sram)"/>` +
      `<line x1="${xSca + scaW / 2}" y1="${yComp}" x2="${xSca + scaW / 2}" y2="${yL0 + hL0}" stroke="${pal.bus}" stroke-width="1.6" stroke-dasharray="4 3"/>` +
      // Scalar dispatch conduit across top of compute units
      `<path d="M${xSca + scaW * 0.3} ${yComp} L${xSca + scaW * 0.3} ${yComp - 16} L${xCube + cubeW * 0.72} ${yComp - 16} L${xCube + cubeW * 0.72} ${yComp - 2}" fill="none" stroke="${pal.scalar}" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#wse-front-arrow-scalar)"/>` +
      `<path d="M${xVec + vecW * 0.72} ${yComp - 16} L${xVec + vecW * 0.72} ${yComp - 2}" fill="none" stroke="${pal.scalar}" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#wse-front-arrow-scalar)"/>`
    ));

    // Cube
    const cubeSpec = COMPUTE_UNITS[0];
    const cubeSel = state.selectedUnit === 'cube';
    let cubeGrid = '';
    for (let i = 1; i < 4; i++) {
      cubeGrid += `<line x1="${xCube + i * (cubeW / 4)}" y1="${yComp + 6}" x2="${xCube + i * (cubeW / 4)}" y2="${yComp + hComp - 6}" stroke="rgba(0,0,0,0.12)" stroke-width="1"/>`;
    }
    const cubeGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'cube' },
      `<rect class="wse-focus-ring" x="${xCube}" y="${yComp}" width="${cubeW}" height="${hComp}" rx="6" fill="${pal.cube}" stroke="${cubeSel ? pal.ink : 'none'}" stroke-width="${cubeSel ? 2.6 : 0}"/>` +
      cubeGrid +
      `<text x="${xCube + cubeW / 2}" y="${yComp + 32}" text-anchor="middle" font-size="14" font-weight="700" fill="#101820" pointer-events="none">CUBE 矩阵单元</text>` +
      `<text x="${xCube + cubeW / 2}" y="${yComp + 52}" text-anchor="middle" font-size="10.5" fill="rgba(16,24,32,0.82)" pointer-events="none">MatMul / QK / PV / FFN</text>` +
      `<text x="${xCube + cubeW / 2}" y="${yComp + 70}" text-anchor="middle" font-size="9.5" font-family="var(--font-mono)" fill="rgba(16,24,32,0.72)" pointer-events="none">Shared → CUBE_M32</text>`
    );
    makeInteractive(cubeGroup, cubeSpec.name, `${cubeSpec.name} · ${cubeSpec.desc}`, () => { state.selectedUnit = 'cube'; rerender(); });
    world.append(cubeGroup);

    // Vector
    const vecSpec = COMPUTE_UNITS[1];
    const vecSel = state.selectedUnit === 'vector';
    let vecLanes = '';
    for (let i = 1; i < 4; i++) {
      vecLanes += `<line x1="${xVec + 8}" y1="${yComp + i * (hComp / 4)}" x2="${xVec + vecW - 8}" y2="${yComp + i * (hComp / 4)}" stroke="rgba(0,0,0,0.12)" stroke-width="1"/>`;
    }
    const vecGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'vector' },
      `<rect class="wse-focus-ring" x="${xVec}" y="${yComp}" width="${vecW}" height="${hComp}" rx="6" fill="${pal.vector}" stroke="${vecSel ? pal.ink : 'none'}" stroke-width="${vecSel ? 2.6 : 0}"/>` +
      vecLanes +
      `<text x="${xVec + vecW / 2}" y="${yComp + 32}" text-anchor="middle" font-size="14" font-weight="700" fill="#101a0b" pointer-events="none">VECTOR 向量单元</text>` +
      `<text x="${xVec + vecW / 2}" y="${yComp + 52}" text-anchor="middle" font-size="10.5" fill="rgba(16,26,11,0.82)" pointer-events="none">128B SIMD / Norm / Softmax</text>` +
      `<text x="${xVec + vecW / 2}" y="${yComp + 70}" text-anchor="middle" font-size="9.5" font-family="var(--font-mono)" fill="rgba(16,26,11,0.72)" pointer-events="none">CellReg M32 / M16</text>`
    );
    makeInteractive(vecGroup, vecSpec.name, `${vecSpec.name} · ${vecSpec.desc}`, () => { state.selectedUnit = 'vector'; rerender(); });
    world.append(vecGroup);

    // Scalar
    const scaSpec = COMPUTE_UNITS[2];
    const scaSel = state.selectedUnit === 'scalar';
    const scaGroup = svgEl('g', { class: 'wse-iso-hit', 'data-unit': 'scalar' },
      `<rect class="wse-focus-ring" x="${xSca}" y="${yComp}" width="${scaW}" height="${hComp}" rx="6" fill="${pal.scalar}" stroke="${scaSel ? pal.ink : 'none'}" stroke-width="${scaSel ? 2.6 : 0}"/>` +
      `<text x="${xSca + scaW / 2}" y="${yComp + 32}" text-anchor="middle" font-size="13.5" font-weight="700" fill="#1e1505" pointer-events="none">SCALAR 标量控制</text>` +
      `<text x="${xSca + scaW / 2}" y="${yComp + 52}" text-anchor="middle" font-size="10.5" fill="rgba(30,21,5,0.84)" pointer-events="none">寻址 / 派发 / SYNC</text>` +
      `<text x="${xSca + scaW / 2}" y="${yComp + 70}" text-anchor="middle" font-size="9.5" font-family="var(--font-mono)" fill="rgba(30,21,5,0.74)" pointer-events="none">TLSU / Dispatch</text>`
    );
    makeInteractive(scaGroup, scaSpec.name, `${scaSpec.name} · ${scaSpec.desc}`, () => { state.selectedUnit = 'scalar'; rerender(); });
    world.append(scaGroup);

    // Bottom Logic Die Substrate
    world.append(svgEl('g', { 'data-layer-part': 'pe-logic-die', 'pointer-events': 'none' },
      `<rect x="${x0}" y="${yDie}" width="${innerW}" height="${hDie}" rx="4" fill="${pal.die}" stroke="${pal.reticleStroke}" stroke-width="1"/>` +
      `<text x="${x0 + innerW / 2}" y="${yDie + 16}" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="${pal.muted}">Logic Die · PE${state.pe} 计算硅片（底层）</text>`
    ));

    // Right-side Z-axis physical stack ruler
    const rx = x0 + innerW + 28;
    world.append(svgEl('g', { 'pointer-events': 'none' },
      `<line x1="${rx}" y1="${yDie + hDie}" x2="${rx}" y2="${yL2}" stroke="${pal.muted}" stroke-width="1.3"/>` +
      `<polygon points="${rx},${yL2 - 6} ${rx - 4},${yL2 + 3} ${rx + 4},${yL2 + 3}" fill="${pal.muted}"/>` +
      `<text x="${rx + 10}" y="${yL2 + 12}" font-size="10.5" font-weight="700" fill="${pal.ink}">+Z 3D 堆叠</text>` +
      `<text x="${rx + 10}" y="${yL2 + 30}" font-size="10" fill="${pal.sram}">L2 SRAM Die</text>` +
      `<text x="${rx + 10}" y="${yL1 + 26}" font-size="10" fill="${pal.sharedMem}">L1 Shared</text>` +
      `<text x="${rx + 10}" y="${yL0 + 26}" font-size="10" fill="${pal.localMem}">L0 PE Local</text>` +
      `<text x="${rx + 10}" y="${yComp + 46}" font-size="10" fill="${pal.muted}">Compute</text>` +
      `<text x="${rx + 10}" y="${yDie + 16}" font-size="10" fill="${pal.muted}">Logic Die</text>`
    ));
  }

  function attachPanZoom(svg) {
    let zoom = 1;
    let pan = null;
    let moved = false;

    const fit = () => {
      const world = svg.querySelector('[data-wse-world]');
      if (!world) return;
      const b = world.getBBox();
      if (!(b.width > 0 && b.height > 0)) return;
      const padX = Math.max(54, b.width * 0.12);
      const padTop = Math.max(66, b.height * 0.16);
      const padBottom = Math.max(44, b.height * 0.11);
      svg.setAttribute('viewBox', `${(b.x - padX).toFixed(1)} ${(b.y - padTop).toFixed(1)} ${(b.width + padX * 2).toFixed(1)} ${(b.height + padTop + padBottom).toFixed(1)}`);
      zoom = 1;
    };

    svg.addEventListener('wheel', e => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? svg.clientHeight : 1);
      const next = Math.max(0.55, Math.min(4.5, zoom * Math.exp(-Math.max(-160, Math.min(160, delta)) * 0.0016)));
      if (next === zoom) return;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      const box = svg.viewBox.baseVal;
      const ratio = zoom / next;
      svg.setAttribute('viewBox', `${pt.x + (box.x - pt.x) * ratio} ${pt.y + (box.y - pt.y) * ratio} ${box.width * ratio} ${box.height * ratio}`);
      zoom = next;
    }, { passive: false });

    svg.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
      pan = { id: e.pointerId, x: e.clientX, y: e.clientY, vb };
      moved = false;
    });

    svg.addEventListener('pointermove', e => {
      if (!pan || e.pointerId !== pan.id) return;
      const dx = e.clientX - pan.x;
      const dy = e.clientY - pan.y;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        svg.setPointerCapture(e.pointerId);
        svg.classList.add('is-panning');
      }
      if (!moved) return;
      const scale = svg.getScreenCTM()?.a || 1;
      svg.setAttribute('viewBox', `${pan.vb[0] - dx / scale} ${pan.vb[1] - dy / scale} ${pan.vb[2]} ${pan.vb[3]}`);
    });

    const endPan = e => {
      if (!pan || e.pointerId !== pan.id) return;
      pan = null;
      svg.classList.remove('is-panning');
      if (moved) {
        svg.addEventListener('click', ev => ev.stopPropagation(), { once: true, capture: true });
      }
    };
    svg.addEventListener('pointerup', endPan);
    svg.addEventListener('pointercancel', endPan);

    return { fit };
  }

  function buildBreadcrumbs() {
    const p = platform();
    const owner = ownerOf(p, state.reticle, state.row, state.col);
    const nav = h('nav', { className: 'wse-breadcrumbs', 'aria-label': '单 Rank 硬件层级导航' });

    const items = [{ id: 'platform', label: `Platform · ${p.id}` }];
    if (state.tab === 'hardware') {
      if (['reticle', 'core', 'pe'].includes(state.level)) items.push({ id: 'reticle', label: `Reticle ${state.reticle}` });
      if (['core', 'pe'].includes(state.level)) items.push({ id: 'core', label: `Core #${owner} (r${state.row}, c${state.col})` });
      if (state.level === 'pe') items.push({ id: 'pe', label: `PE${state.pe}` });
    } else {
      items.push({ id: 'kv', label: 'KV 缓存结构' });
    }

    items.forEach((item, idx) => {
      if (idx) nav.append(h('span', { className: 'wse-crumb-sep', 'aria-hidden': 'true' }, '›'));
      const current = idx === items.length - 1;
      nav.append(h('button', {
        type: 'button',
        className: 'wse-crumb',
        'aria-current': current ? 'location' : undefined,
        onclick: () => {
          if (item.id === 'kv') return;
          state.tab = 'hardware';
          state.level = item.id;
          rerender();
        }
      }, item.label));
    });
    return nav;
  }

  function buildTopBar() {
    const controls = h('div', { className: 'wse-controls' });

    if (state.tab === 'hardware') {
      const platSeg = h('div', { className: 'wse-seg', role: 'group', 'aria-label': '选择 WSE 平台配置' });
      for (const p of Object.values(PLATFORMS)) {
        platSeg.append(h('button', {
          type: 'button',
          'aria-pressed': String(state.platformId === p.id),
          dataset: { tooltip: `${p.id}：${p.reticles} Reticles × ${p.rows}×${p.cols} = ${p.totalCores} 核` },
          onclick: () => {
            if (state.platformId === p.id) return;
            state.platformId = p.id;
            clampCoords();
            rerender();
          }
        }, `${p.label} (${p.totalCores}核)`));
      }

      const stacked = isStackedLevel();
      const projSeg = h('div', { className: 'wse-seg', role: 'group', 'aria-label': '切换视角' });
      projSeg.append(
        h('button', {
          type: 'button',
          'aria-pressed': String(state.projection === '2.5d'),
          dataset: { tooltip: '2.5D 等轴测立体视角' },
          onclick: () => { state.projection = '2.5d'; rerender(); }
        }, '2.5D'),
        h('button', {
          type: 'button',
          'aria-pressed': String(state.projection !== '2.5d'),
          dataset: { tooltip: stacked ? '正视剖面图：直观查看 Logic Die 在下、SRAM Die 3D 堆叠在上的分层关系' : '二维俯视图：直观查看平面阵列坐标分布' },
          onclick: () => { state.projection = 'ortho'; rerender(); }
        }, stacked ? '正视' : '俯视')
      );

      controls.append(platSeg, projSeg);
    }

    const tabSeg = h('div', { className: 'wse-seg', role: 'group', 'aria-label': '单 Rank 视图切换' });
    tabSeg.append(
      h('button', {
        type: 'button',
        'aria-pressed': String(state.tab === 'hardware'),
        onclick: () => { state.tab = 'hardware'; rerender(); }
      }, 'WSE 2.5D'),
      h('button', {
        type: 'button',
        'aria-pressed': String(state.tab === 'kv'),
        onclick: () => { state.tab = 'kv'; rerender(); }
      }, 'KV 缓存')
    );

    controls.append(tabSeg);
    return h('div', { className: 'wse-drill-bar' }, buildBreadcrumbs(), controls);
  }

  function buildSubBar() {
    const p = platform();
    const owner = ownerOf(p, state.reticle, state.row, state.col);
    const left = h('div', { className: 'wse-formula-pill' });
    const right = h('div', { className: 'wse-quick-strip' });

    if (state.level === 'platform') {
      left.append(
        h('code', {}, `owner = reticle×(${p.rows}×${p.cols}) + row×${p.cols} + col`),
        h('span', {}, '点击 Reticle 基座展开阵列，或直接点击任意 Core 块下钻；滚轮缩放、拖拽平移')
      );
    } else if (state.level === 'reticle') {
      left.append(
        h('code', {}, `owner = ${state.reticle}×${p.coresPerReticle} + row×${p.cols} + col`),
        h('span', {}, '点击任意物理 Core 下钻查看 PE0..PE3')
      );
      for (let rIdx = 0; rIdx < p.reticles; rIdx++) {
        right.append(h('button', {
          type: 'button',
          'aria-pressed': String(state.reticle === rIdx),
          onclick: () => { state.reticle = rIdx; rerender(); }
        }, `Reticle ${rIdx}`));
      }
    } else if (state.level === 'core') {
      left.append(
        h('code', {}, `owner = ${state.reticle}×${p.coresPerReticle} + ${state.row}×${p.cols} + ${state.col} = ${owner}`),
        h('span', {}, '点击任意 PE0..PE3 下钻查看 Cube / Vector / Scalar')
      );
      right.append(
        h('button', {
          type: 'button',
          disabled: owner <= 0,
          onclick: () => {
            const prev = Math.max(0, owner - 1);
            state.reticle = Math.floor(prev / p.coresPerReticle);
            const rem = prev % p.coresPerReticle;
            state.row = Math.floor(rem / p.cols);
            state.col = rem % p.cols;
            rerender();
          }
        }, '‹ 上一核'),
        h('button', {
          type: 'button',
          disabled: owner >= p.totalCores - 1,
          onclick: () => {
            const next = Math.min(p.totalCores - 1, owner + 1);
            state.reticle = Math.floor(next / p.coresPerReticle);
            const rem = next % p.coresPerReticle;
            state.row = Math.floor(rem / p.cols);
            state.col = rem % p.cols;
            rerender();
          }
        }, '下一核 ›')
      );
    } else {
      left.append(
        h('code', {}, `Core #${owner} · PE${state.pe}`),
        h('span', {}, '点击 Cube / Vector / Scalar 块查看单元职责与数据通路')
      );
      for (let peIdx = 0; peIdx < PES_PER_CORE; peIdx++) {
        right.append(h('button', {
          type: 'button',
          'aria-pressed': String(state.pe === peIdx),
          onclick: () => { state.pe = peIdx; rerender(); }
        }, `PE${peIdx}`));
      }
    }

    return h('div', { className: 'wse-subbar' }, left, right);
  }

  function buildUnitInspector() {
    const u = COMPUTE_UNITS.find(item => item.id === state.selectedUnit) || COMPUTE_UNITS[0];
    const dl = h('dl');
    for (const [k, v] of u.specs) dl.append(h('dt', {}, k), h('dd', {}, v));
    return h('aside', {
      className: 'wse-unit-inspector',
      style: `--unit-color:${u.colorVar}`,
      'aria-label': u.name
    },
      h('div', { className: 'wse-unit-inspector-head' },
        h('h4', {}, u.name),
        h('span', { className: 'wse-unit-inspector-badge' }, `${u.short.toUpperCase()} · ${u.role}`)
      ),
      h('p', {}, u.desc),
      dl
    );
  }

  function render(host, options = {}) {
    lastHost = host;
    lastOptions = options;
    clampCoords();

    const root = h('div', { className: 'wse-drill', dataset: { platform: state.platformId, level: state.level } });
    root.append(buildTopBar());

    if (state.tab === 'kv' && typeof options.renderKvCube === 'function') {
      const kvWrap = h('div', { className: 'wse-kv-wrap' });
      options.renderKvCube(kvWrap);
      root.append(kvWrap);
    } else {
      root.append(buildSubBar());
      const stage = h('div', { className: 'wse-iso-stage' });
      const svg = svgEl('svg', {
        id: 'wse-rank-iso-scene',
        class: 'wse-iso-svg',
        role: 'group',
        'aria-label': statusSummary(options.layer)
      });
      const world = svgEl('g', { 'data-wse-world': state.level });
      const proj = effectiveProjection();
      const P = makeProjector(proj);
      const pal = palette();

      if (state.level === 'platform') buildPlatformScene(world, P, pal);
      else if (state.level === 'reticle') buildReticleScene(world, P, pal);
      else if (state.level === 'core') {
        if (proj === 'front') buildCoreFrontScene(world, pal);
        else buildCoreScene(world, P, pal);
      } else {
        if (proj === 'front') buildPeFrontScene(world, pal);
        else buildPeScene(world, P, pal);
      }

      svg.append(world);
      stage.append(svg);

      if (state.level === 'core' || state.level === 'pe') {
        stage.append(h('div', { className: 'wse-iso-legend', 'aria-hidden': 'true' },
          h('span', {}, h('i', { style: 'background:var(--wse-cube)' }), 'Cube'),
          h('span', {}, h('i', { style: 'background:var(--wse-vector)' }), 'Vector'),
          h('span', {}, h('i', { style: 'background:var(--wse-scalar)' }), 'Scalar'),
          h('span', {}, h('i', { style: 'background:var(--wse-local)' }), 'L0 PE Local'),
          h('span', {}, h('i', { style: 'background:var(--wse-shared)' }), 'L1 Shared Tile'),
          h('span', {}, h('i', { style: 'background:var(--wse-sram)' }), 'L2 Core SRAM')
        ));
      }

      if (state.level === 'pe') {
        stage.append(buildUnitInspector());
      }

      root.append(stage);
      host.replaceChildren(root);

      const camera = attachPanZoom(svg);
      camera.fit();
      if (typeof options.onStatus === 'function') options.onStatus(statusSummary(options.layer));
      return;
    }

    host.replaceChildren(root);
    if (typeof options.onStatus === 'function') {
      options.onStatus(statusSummary(options.layer));
    }
  }

  return {
    PLATFORMS,
    render,
    stepUp,
    resetToPlatform,
    getState: () => ({ ...state, owner: ownerOf(platform(), state.reticle, state.row, state.col) })
  };
})();
window.WseRankDrilldown = WseRankDrilldown;
