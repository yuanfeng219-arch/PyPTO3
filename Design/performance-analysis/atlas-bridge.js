/* Unified UX Polish & Layer Atlas Bridge for Device Perf Lane (result.html).
 * Implements all 6 UX refinements (P0 + P1 + P2):
 *   1. Tool-authentic 3-column single-row header (no demo script buttons; native rank0/rank1 + Diff toggle).
 *   2. Unified monochrome + single-warning-red palette (calms noisy Idle Gaps / AICPU colors).
 *   3. Unified default Spotlight (#atlas-lead-finding) aligned with Layer Atlas's +1.07 ms rank0 tail.
 *   4. Pixel-aligned time axes (syncs .ux1-aux-label width to laneLeft()) + 3-layer vertical Crosshair.
 *   5. Inline rank0 vs rank1 Diff strip computed live from #lane-data.
 *   6. Unified right-side Inspector Drawer with Tabs ("概览与块分布" | "L1 核内流水 & PMU"),
 *      eliminating the bottom #ux1-micro-dock viewport jump.
 */
(() => {
  'use strict';

  const ATLAS_URL = '../inference-layer-stack/index.html';
  const PASS_UX3_URL = '../pass-object-inspector-visual/pass-unified-ux3.html';
  const HANDOFF_KEY = 'pto-investigation-story-v2';

  const state = {
    comparedRank: false,
    checkedPass: false,
    showIdleArea: false,
    showAicpuTrack: false,
    idleFilter: 'all', // 'all' | 'pred' | 'aicpu' | 'barrier' | 'memory'
    drawerTab: 'overview', // 'overview' | 'micro'
    compileOpen: false,
    compileLayout: 'split', // 'split' | 'full'
    compileHeight: 58, // vh in split mode
    compileQuery: ''
  };

  function readContext() {
    const qs = new URLSearchParams(location.search);
    if (qs.get('full') === '1') return { enabled: false };
    let stored = null;
    try { stored = JSON.parse(sessionStorage.getItem(HANDOFF_KEY) || 'null'); } catch {}

    return {
      enabled: true,
      story: qs.get('story') || stored?.storyId || 'csa-common-compute',
      layer: Number(qs.get('layer') ?? stored?.layer ?? 36),
      kind: qs.get('kind') || stored?.kind || 'CSA',
      step: qs.get('step') || stored?.step || 'D17',
      rank: qs.get('rank') || 'rank0',
      task: qs.get('task') || '8589934645|qk_pv_aiv',
      openPass: qs.get('openPass') === '1'
    };
  }

  function parseLaneData() {
    try {
      const el = document.getElementById('lane-data');
      return el ? JSON.parse(el.textContent) : null;
    } catch {
      return null;
    }
  }

  function injectStyles() {
    if (document.getElementById('atlas-bridge-css')) return;
    const style = document.createElement('style');
    style.id = 'atlas-bridge-css';
    style.textContent = `
      /* === P0: Streamlined chrome & monochrome + single-red warning palette === */
      body.from-atlas #ux1-e2e-bar,
      body.from-atlas #ux1-macro,
      body.from-atlas #ux1-meso-aux,
      body.from-atlas .demo-home,
      body.from-atlas #rank,
      body.from-atlas #lead-finding,
      body.from-atlas #ux1-micro-dock {
        display: none !important;
      }
      body.from-atlas.ux1-micro-open .trace-pair {
        padding-bottom: 12px !important;
      }

      /* Clean 3-column single-row header */
      :root body.from-atlas #run-header .top {
        display: grid !important;
        grid-template-columns: auto minmax(0, 1fr) auto !important;
        align-items: center !important;
        height: 74px !important;
        min-height: 74px !important;
        padding: 12px var(--inset, 24px) !important;
        gap: 14px !important;
      }
      :root body.from-atlas #run-header .top > .lane-toolbar-group {
        justify-self: center;
      }
      :root body.from-atlas .lane-toolbar #lane-ovl {
        gap: 6px !important;
      }
      :root body.from-atlas #run-header .result-identity {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        overflow: visible;
      }
      .inv-back-link {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 28px;
        padding: 0 11px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.04);
        color: #e4e4e4;
        text-decoration: none;
        font: 500 12px/1 var(--font, Inter, sans-serif);
        white-space: nowrap;
        transition: background .15s ease, border-color .15s ease;
      }
      .inv-back-link:hover {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.32);
      }
      .inv-ctx-pill {
        padding: 3px 8px;
        border-radius: 5px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #bbb;
        font: 11.5px/1.2 var(--mono, ui-monospace, monospace);
        white-space: nowrap;
      }
      .inv-top-right {
        display: inline-flex;
        align-items: center;
        justify-self: end;
        gap: 8px;
        white-space: nowrap;
      }
      .inv-rank-seg {
        display: inline-flex;
        align-items: center;
        padding: 2px;
        border-radius: 999px;
        background: #1b1b1e;
        border: 1px solid #323236;
      }
      .inv-rank-seg button {
        height: 24px;
        padding: 0 9px;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: #9e9e9e;
        font: 11.5px/1 var(--mono, ui-monospace, monospace);
        cursor: pointer;
        white-space: nowrap;
        transition: background .14s ease, color .14s ease;
      }
      .inv-rank-seg button:hover { color: #eee; }
      .inv-rank-seg button[aria-pressed="true"] {
        background: #e8e8e8;
        color: #111;
        font-weight: 600;
      }
      .inv-diff-btn {
        height: 28px;
        padding: 0 10px;
        border: 1px solid #36363b;
        border-radius: 999px;
        background: #1b1b1e;
        color: #bbb;
        font: 500 11.5px/1 var(--mono, ui-monospace, monospace);
        cursor: pointer;
        white-space: nowrap;
      }
      .inv-diff-btn:hover { border-color: #666; color: #fff; }
      .inv-diff-btn[aria-pressed="true"] {
        background: rgba(253, 86, 68, 0.16);
        border-color: rgba(253, 86, 68, 0.55);
        color: #ff8678;
      }
      :root body.from-atlas #run-header .top #stats-toggle {
        margin-left: 0;
        padding-left: 0;
        border-left: 0;
      }

      /* === On-demand Idle Cores Telemetry Ribbon & AICPU Track (Spatial Systems UI native) === */
      .atlas-meso-panel {
        flex: none;
        margin: 0 0 2px;
        padding: 6px 0 8px;
        border-top: 1px solid #222226;
        border-bottom: 1px solid #242424;
        display: flex;
        flex-direction: column;
        gap: 6px;
        background: var(--bg, #111111);
      }
      .atlas-meso-panel[hidden] { display: none !important; }
      .atlas-meso-head {
        display: flex;
        align-items: baseline;
        gap: 14px;
        flex-wrap: wrap;
        font: 12px/1.3 var(--font, Inter, sans-serif);
      }
      .atlas-meso-title {
        font-size: 13px;
        font-weight: 500;
        color: #d8d8d8;
        letter-spacing: -0.01em;
      }
      .atlas-meso-readout {
        color: #7e7e86;
        font: 11.5px/1 var(--mono, ui-monospace, monospace);
        white-space: nowrap;
      }
      .atlas-meso-readout b { color: #cfcfd6; font-weight: 500; }
      .atlas-meso-filters {
        margin-left: auto;
        display: inline-flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .atlas-meso-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 22px;
        padding: 0 2px;
        border: 0;
        border-bottom: 1.5px solid transparent;
        border-radius: 0;
        background: transparent;
        color: #84848c;
        font: 11.5px/1 var(--mono, ui-monospace, monospace);
        cursor: pointer;
        white-space: nowrap;
        transition: color .14s ease, border-color .14s ease;
      }
      .atlas-meso-pill i {
        width: 7px;
        height: 7px;
        border-radius: 1.5px;
        flex: none;
      }
      .atlas-meso-pill:hover { color: #e2e2e8; }
      .atlas-meso-pill[aria-pressed="true"] {
        color: #f0f0f4;
        border-bottom-color: #e8e8e8;
        font-weight: 500;
      }
      .atlas-meso-row {
        display: grid;
        grid-template-columns: var(--atlas-lane-left, 92px) minmax(0, 1fr);
        padding-right: 12px;
        align-items: stretch;
      }
      .atlas-meso-axis-lbl {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: flex-end;
        padding: 1px 10px 1px 0;
        color: #66666e;
        font: 10px/1 var(--mono, ui-monospace, monospace);
        user-select: none;
      }
      .atlas-meso-axis-lbl b {
        color: #8c8c94;
        font-family: var(--mono, ui-monospace, monospace);
        font-weight: 400;
        font-size: 10.5px;
      }
      .atlas-meso-svg {
        display: block;
        width: 100%;
        background: transparent;
        border: 0;
        cursor: crosshair;
        overflow: visible;
      }
      /* === Visual Salience Hierarchy:
         ONLY the TOP #1 bottleneck (qk_pv_aic + qk_pv_aiv) is red (#fd5644)
         across Spotlight, Critical Path, and 72-Core Swimlane bars;
         feature callouts (块负载不均) keep their native purple color;
         non-TOP wait blocks & Idle Gaps stay calm neutral grey. === */
      :root body.from-atlas {
        --lead-color: #fd5644;
      }
      /* === Tier-2 Elevation for Critical Path (#path-analysis-lane):
         clearly above the raw 72-core swimlane, while subordinate to Tier-1 red Spotlight === */
      body.from-atlas #path-analysis-lane {
        margin: 4px 0 6px;
        padding: 8px 0 6px;
        border: 1px solid #282830;
        border-radius: 8px;
        background: linear-gradient(180deg, #18181c 0%, #141417 100%);
      }
      body.from-atlas #path-analysis-lane .sec-h {
        padding: 0 12px 4px;
      }
      body.from-atlas #path-analysis-lane .sec-h h2 {
        color: #eaeaf0 !important;
        font-size: 13px !important;
        font-weight: 500 !important;
        letter-spacing: -0.01em;
      }
      body.from-atlas #path-analysis-lane .sec-h h2 svg {
        color: #b4b4c0;
      }
      body.from-atlas #path-analysis-lane .view-tag {
        color: #9c9ca8 !important;
        border-color: #34343e !important;
        background: #202026 !important;
      }
      body.from-atlas #path-analysis-lane #cp-sub {
        color: #90909c !important;
      }
      /* Compute segments on Critical Path: crisp elevated neutral grey */
      body.from-atlas #cp .cp-seg rect {
        rx: 3px;
        ry: 3px;
      }
      body.from-atlas #cp .cp-seg:not(.cp-lead) rect[fill="#8e8e8e"] {
        fill: #54545d !important;
        opacity: 0.92 !important;
        stroke: #6e6e7a;
        stroke-width: 0.6px;
      }
      body.from-atlas #cp .cp-seg:not(.cp-lead):hover rect[fill="#8e8e8e"] {
        fill: #64646f !important;
        stroke: #9494a2;
      }
      /* Non-TOP communication / wait segments on Critical Path:
         stay 100% within the monochrome Spatial Systems UI palette —
         hollow dark fill (#1b1b20) + neutral dashed border (#7a7a86) visually reads as
         "waiting / non-compute" vs solid compute bars, with crisp light grey text */
      body.from-atlas #cp .cp-seg:not(.cp-lead) rect[fill="#fd5644"],
      body.from-atlas #cp .cp-seg:not(.cp-lead) rect[fill="var(--accent)"] {
        fill: #1b1b20 !important;
        stroke: #7a7a86 !important;
        stroke-width: 1px !important;
        stroke-dasharray: 4 3 !important;
      }
      body.from-atlas #cp .cp-seg:not(.cp-lead):has(rect[fill="#fd5644"]) text,
      body.from-atlas #cp .cp-seg:not(.cp-lead):has(rect[fill="var(--accent)"]) text {
        fill: #e0e0e8 !important;
      }
      body.from-atlas #lane .task-event:not([data-id*="qk_pv"]) rect[fill="#fd5644"],
      body.from-atlas #lane .task-event:not([data-id*="qk_pv"]) rect[fill="var(--accent)"] {
        fill: #5a5a60 !important;
      }
      /* ONLY the TOP #1 bottleneck (qk_pv) uses red on Critical Path + Swimlane tag & contour outline;
         all swimlane task bars stay their normal grey, and non-TOP callouts keep their native colors */
      body.from-atlas #cp .cp-lead rect {
        fill: #fd5644 !important;
        stroke: #ff9e92 !important;
        filter: drop-shadow(0 0 6px rgba(253, 86, 68, 0.28));
      }
      body.from-atlas #cp .cp-lead text {
        fill: #ffffff !important;
        font-weight: 600 !important;
      }
      body.from-atlas #lane [data-result-region*="qk_pv"][fill="none"] {
        stroke: #fd5644 !important;
        stroke-width: 1.8px !important;
        stroke-opacity: 0.95 !important;
      }
      body.from-atlas #lane [data-result-region*="qk_pv"]:not([fill="none"]) {
        fill: #fd5644 !important;
        fill-opacity: 0.14 !important;
      }
      body.from-atlas #lane [data-result-tag*="qk_pv"] rect:first-of-type,
      body.from-atlas #lane [data-result-tag*="qk_pv"] [fill="#7759FF"],
      body.from-atlas #lane [data-result-tag*="qk_pv"] [fill="#7759ff"],
      body.from-atlas #lane [data-result-tag*="qk_pv"] [fill="#bca0f3"] {
        fill: #fd5644 !important;
      }

      /* === P0: Focused Spotlight banner — unified warning red (#fd5644) matching #1 bottleneck === */
      .atlas-spotlight {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 22px;
        margin: 0 var(--inset, 24px) 10px;
        padding: 10px 16px;
        border: 1px solid rgba(253, 86, 68, 0.38);
        border-left: 4px solid #fd5644;
        border-radius: 10px;
        background: linear-gradient(90deg, rgba(253, 86, 68, 0.14) 0%, rgba(253, 86, 68, 0.03) 45%, #161619 100%);
        color: #eaeaea;
        font: 12px/1.4 var(--font, Inter, sans-serif);
        cursor: pointer;
        transition: border-color .15s ease, background .15s ease;
      }
      .atlas-spotlight:hover {
        border-color: rgba(253, 86, 68, 0.65);
      }
      .atlas-spot-left {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex: 0 1 auto;
      }
      .atlas-spot-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(253, 86, 68, 0.2);
        border: 1px solid rgba(253, 86, 68, 0.45);
        color: #ff9488;
        font: 600 11px/1.3 var(--mono, ui-monospace, monospace);
        white-space: nowrap;
      }
      .atlas-spot-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #fd5644;
        box-shadow: 0 0 8px rgba(253, 86, 68, 0.9);
      }
      .atlas-spot-title {
        font: 700 15px/1.2 var(--mono, ui-monospace, monospace);
        color: #ffffff;
        cursor: pointer;
        background: none;
        border: 0;
        padding: 0;
        text-align: left;
        letter-spacing: -0.01em;
        white-space: nowrap;
      }
      .atlas-spot-title:hover { text-decoration: underline; text-underline-offset: 3px; }
      .atlas-spot-kpis {
        display: flex;
        align-items: center;
        gap: 18px;
        flex: none;
        padding-left: 18px;
        border-left: 1px solid rgba(255, 255, 255, 0.1);
      }
      .atlas-spot-kpi {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .atlas-spot-kpi span {
        color: #8f8f98;
        font-size: 11.5px;
        white-space: nowrap;
      }
      .atlas-spot-kpi-val {
        display: flex;
        align-items: baseline;
        gap: 5px;
        font-family: var(--mono, ui-monospace, monospace);
      }
      .atlas-spot-kpi-val strong {
        font-size: 15px;
        font-weight: 600;
        color: #ffffff;
        letter-spacing: -0.02em;
      }
      .atlas-spot-kpi-val strong.is-hot { color: #ff8274; }
      .atlas-spot-kpi-val em {
        font-style: normal;
        font-size: 11px;
        color: #999;
      }
      .atlas-spot-bar {
        width: 44px;
        height: 4px;
        border-radius: 2px;
        background: rgba(255, 255, 255, 0.12);
        overflow: hidden;
      }
      .atlas-spot-bar i {
        display: block;
        height: 100%;
        border-radius: 2px;
        background: #fd5644;
      }
      .atlas-spot-pair {
        display: flex;
        flex-direction: column;
        gap: 2px;
        width: 36px;
      }
      .atlas-spot-pair i {
        display: block;
        height: 3px;
        border-radius: 2px;
        background: #5a5a62;
      }
      .atlas-spot-pair i.is-hot { background: #fd5644; }
      .atlas-spot-actions {
        margin-left: auto;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        flex: none;
      }
      .atlas-spot-link {
        height: 30px;
        padding: 0 11px;
        border: 1px solid #383840;
        border-radius: 7px;
        background: #1e1e23;
        color: #d4d4dc;
        font: 500 12px/1 var(--font, Inter, sans-serif);
        cursor: pointer;
        white-space: nowrap;
        transition: background .15s ease, border-color .15s ease, color .15s ease;
      }
      .atlas-spot-link:hover { border-color: #6c6c76; color: #fff; background: #28282f; }
      .atlas-spot-link[aria-pressed="true"] {
        border-color: rgba(253, 86, 68, 0.55);
        background: rgba(253, 86, 68, 0.14);
        color: #ff9a8e;
      }
      .atlas-spot-link.is-primary {
        background: #fd5644;
        border-color: #fd5644;
        color: #ffffff;
        font-weight: 600;
      }
      .atlas-spot-link.is-primary:hover {
        background: #e64938;
        border-color: #e64938;
      }
      @media (max-width: 1180px) {
        .atlas-spot-kpis { display: none; }
      }

      /* === P1: Inline Rank Diff Strip === */
      .atlas-diff-strip {
        flex: none;
        margin: 0 var(--inset, 24px) 8px;
        padding: 10px 14px;
        border: 1px solid #2f2f34;
        border-radius: 8px;
        background: #151517;
        font: 12px/1.4 var(--mono, ui-monospace, monospace);
      }
      .atlas-diff-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
        color: #aaa;
        font-family: var(--font, Inter, sans-serif);
        font-size: 12px;
      }
      .atlas-diff-head b { color: #f0f0f0; font-weight: 600; }
      .atlas-diff-head .hot { color: #ff8274; font-family: var(--mono, ui-monospace, monospace); }
      .atlas-diff-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
      }
      @media (max-width: 1100px) {
        .atlas-diff-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      .atlas-diff-item {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 8px 10px;
        border: 1px solid #2b2b30;
        border-radius: 6px;
        background: #1a1a1d;
        color: #ccc;
        text-align: left;
        cursor: pointer;
        font: inherit;
        transition: border-color .14s ease, background .14s ease;
      }
      .atlas-diff-item:hover { border-color: #5a5a62; background: #212125; }
      .atlas-diff-item.is-hot { border-color: rgba(253, 86, 68, 0.45); background: rgba(253, 86, 68, 0.06); }
      .atlas-diff-name {
        color: #ececec;
        font-size: 11.5px;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .atlas-diff-nums {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 6px;
        font-size: 11px;
        color: #999;
      }
      .atlas-diff-delta { font-weight: 600; color: #999; }
      .atlas-diff-item.is-hot .atlas-diff-delta { color: #ff7c6e; }
      .atlas-diff-bar {
        height: 4px;
        border-radius: 2px;
        background: #2c2c30;
        overflow: hidden;
      }
      .atlas-diff-bar i {
        display: block;
        height: 100%;
        background: #777;
      }
      .atlas-diff-item.is-hot .atlas-diff-bar i { background: #fd5644; }

      /* === P0 + P1: Calm monochrome Idle Gaps + pixel-aligned left axis === */
      body.from-atlas #ux1-meso-strip {
        padding: 4px var(--inset, 24px) 6px !important;
        border-bottom: 1px solid #252528 !important;
        background: transparent !important;
      }
      body.from-atlas .ux1-meso-controls {
        justify-content: flex-start;
        margin-bottom: 4px;
      }
      body.from-atlas .ux1-aux-row {
        grid-template-columns: var(--atlas-lane-left, 92px) minmax(0, 1fr) !important;
        gap: 0 !important;
      }
      body.from-atlas .ux1-aux-label {
        width: var(--atlas-lane-left, 92px) !important;
        padding-right: 10px;
        text-align: right;
        font-size: 11px !important;
        color: #888 !important;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      body.from-atlas .ux1-aux-event {
        background: #48484e !important;
        color: #d8d8d8 !important;
        border: 1px solid #5e5e66 !important;
      }
      body.from-atlas .ux1-gap-bar {
        background: #3f3f46 !important;
        opacity: 0.72 !important;
      }
      body.from-atlas .ux1-gap-bar.is-selected {
        background: #d8d8e0 !important;
        opacity: 0.95 !important;
      }
      body.from-atlas.atlas-gap-filtered .ux1-gap-bar {
        background: var(--gap-c, #fd5644) !important;
        opacity: 0.9 !important;
      }

      /* === P1: Synchronized 3-layer vertical Crosshair === */
      .atlas-crosshair {
        position: fixed;
        top: 0;
        bottom: 0;
        width: 1px;
        background: rgba(255, 255, 255, 0.34);
        pointer-events: none;
        z-index: 35;
        display: none;
      }
      .atlas-crosshair-tip {
        position: absolute;
        top: 0;
        left: 6px;
        padding: 2px 6px;
        border-radius: 4px;
        background: #1f1f22;
        border: 1px solid #4a4a52;
        color: #f0f0f0;
        font: 11px/1.2 var(--mono, ui-monospace, monospace);
        white-space: nowrap;
      }

      /* === P2: Unified Right-Side Inspector Drawer Tabs (Overview | L1 Micro) === */
      .atlas-drawer-tabs {
        display: flex;
        gap: 4px;
        padding: 6px 0 10px;
        border-bottom: 1px solid #303035;
        margin-bottom: 4px;
        flex: none;
      }
      .atlas-drawer-tabs button {
        flex: 1;
        height: 28px;
        border: 1px solid transparent;
        border-radius: 6px;
        background: transparent;
        color: #9a9a9a;
        font: 500 12px/1 var(--font, Inter, sans-serif);
        cursor: pointer;
      }
      .atlas-drawer-tabs button:hover { color: #eee; background: rgba(255, 255, 255, 0.05); }
      .atlas-drawer-tabs button[aria-selected="true"] {
        background: #27272b;
        border-color: #44444a;
        color: #f2f2f2;
      }
      .atlas-micro-tab-body {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding-top: 8px;
      }
      .atlas-micro-tab-body[hidden] { display: none !important; }
      .atlas-micro-tab-body .ux1-pipes { display: flex; flex-direction: column; gap: 7px; }
      .atlas-micro-tab-body .ux1-pipe-row {
        display: grid;
        grid-template-columns: 96px minmax(0, 1fr) 36px;
        align-items: center;
        gap: 8px;
        font: 11px/1.3 var(--mono, ui-monospace, monospace);
      }
      .atlas-micro-tab-body .ux1-pipe-track {
        position: relative;
        height: 12px;
        border-radius: 3px;
        background: #232327;
        overflow: hidden;
      }
      .atlas-micro-tab-body .ux1-pipe-seg {
        position: absolute;
        top: 1px;
        bottom: 1px;
        border-radius: 2px;
        background: #8a8a92;
      }
      .atlas-micro-tab-body .ux1-pipe-seg.is-stall {
        background: #fd5644;
      }
      .atlas-micro-tab-body .ux1-pmu-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        margin: 0;
      }
      .atlas-micro-tab-body .ux1-pmu-card {
        padding: 8px 9px;
        border-radius: 6px;
        background: #202024;
        border: 1px solid #303036;
      }
      .atlas-micro-tab-body .ux1-pmu-card dt { color: #8c8c94; font-size: 11px; }
      .atlas-micro-tab-body .ux1-pmu-card dd { margin: 3px 0 2px; color: #f0f0f0; font: 600 15px/1.2 var(--mono, ui-monospace, monospace); }
      .atlas-micro-tab-body .ux1-pmu-card small { display: block; color: #888; font-size: 10.5px; line-height: 1.4; }
      .atlas-micro-mode-row {
        display: flex;
        gap: 4px;
      }
      .atlas-micro-mode-row button {
        flex: 1;
        height: 26px;
        border: 1px solid #38383e;
        border-radius: 5px;
        background: #1b1b1e;
        color: #aaa;
        font-size: 11px;
        cursor: pointer;
      }
      .atlas-micro-mode-row button[aria-pressed="true"] {
        background: #e8e8e8;
        color: #111;
        border-color: #e8e8e8;
        font-weight: 600;
      }
      .atlas-micro-note {
        color: #888;
        font-size: 11px;
        line-height: 1.5;
      }

      /* === Integrated Compiler Inspector Workspace (pass-unified-ux3.html) === */
      .atlas-compile-workspace {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: 58vh;
        min-height: 280px;
        max-height: calc(100vh - 74px);
        z-index: 42;
        display: flex;
        flex-direction: column;
        background: #111111;
        border-top: 1px solid #2e2e34;
        box-shadow: 0 -16px 40px rgba(0, 0, 0, 0.55);
      }
      .atlas-compile-workspace[hidden] { display: none !important; }
      .atlas-compile-workspace.is-full {
        top: 74px;
        height: auto !important;
        max-height: none;
        border-top-color: #242428;
        box-shadow: none;
      }
      .atlas-compile-resize {
        flex: none;
        height: 7px;
        cursor: ns-resize;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #141416;
      }
      .atlas-compile-resize::after {
        content: "";
        width: 36px;
        height: 3px;
        border-radius: 99px;
        background: #383840;
        transition: background .15s ease;
      }
      .atlas-compile-resize:hover::after { background: #6c6c76; }
      .atlas-compile-workspace.is-full .atlas-compile-resize { display: none; }
      .atlas-compile-head {
        flex: none;
        height: 36px;
        padding: 0 16px;
        display: flex;
        align-items: center;
        gap: 12px;
        background: #141416;
        border-bottom: 1px solid #242428;
        font: 12px/1 var(--font, Inter, sans-serif);
      }
      .atlas-compile-title {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: #ececef;
        font-weight: 500;
        white-space: nowrap;
      }
      .atlas-compile-tag {
        padding: 2px 7px;
        border-radius: 4px;
        border: 1px solid #303038;
        background: #1c1c20;
        color: #a6a6b0;
        font: 11px/1.2 var(--mono, ui-monospace, monospace);
      }
      .atlas-compile-controls {
        margin-left: auto;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .atlas-compile-btn {
        height: 24px;
        padding: 0 9px;
        border: 1px solid #32323a;
        border-radius: 5px;
        background: #1a1a1e;
        color: #b8b8c2;
        font: 11.5px/1 var(--font, Inter, sans-serif);
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        cursor: pointer;
        transition: background .14s ease, color .14s ease, border-color .14s ease;
      }
      .atlas-compile-btn:hover { background: #26262c; color: #ffffff; border-color: #52525c; }
      .atlas-compile-btn[aria-pressed="true"] {
        background: #e8e8ec;
        color: #111111;
        border-color: #e8e8ec;
        font-weight: 600;
      }
      .atlas-compile-frame-wrap {
        flex: 1;
        min-height: 0;
        position: relative;
        background: #111111;
      }
      .atlas-compile-frame {
        display: block;
        width: 100%;
        height: 100%;
        border: 0;
        background: #111111;
      }
      body.atlas-compile-resizing .atlas-compile-frame {
        pointer-events: none;
      }

      /* === Unified Spatial Systems UI Polish for 单依赖分析 Menu & Panel === */
      body.from-atlas #lane-ovl .single-menu {
        min-width: 296px;
        max-width: 340px;
        padding: 10px 8px 8px;
        gap: 4px;
      }
      body.from-atlas #lane-ovl .single-menu > strong {
        padding: 2px 8px 6px;
        margin-bottom: 2px;
        border-bottom: 1px solid #26262c;
        color: #8c8c96;
        font-size: 11px;
        font-weight: 500;
        letter-spacing: 0.02em;
      }
      body.from-atlas #lane-ovl .single-menu .single-menu-item {
        min-height: 0 !important;
        padding: 8px 10px !important;
        gap: 4px !important;
        border: 1px solid transparent !important;
        border-radius: 7px !important;
        background: transparent !important;
        text-align: left !important;
        transition: background .14s ease, border-color .14s ease;
      }
      body.from-atlas #lane-ovl .single-menu .single-menu-item:hover {
        background: rgba(255, 255, 255, 0.05) !important;
        border-color: #2e2e36 !important;
      }
      body.from-atlas #lane-ovl .single-menu .single-menu-item[aria-pressed="true"] {
        background: #232328 !important;
        border-color: #4c4c56 !important;
        color: #f4f4f8 !important;
      }
      body.from-atlas #lane-ovl .single-menu .single-menu-item .result-name {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        gap: 8px;
        font: 500 12.5px/1.3 var(--font, Inter, sans-serif);
        color: #ececf0;
        padding: 0 !important;
        margin: 0 !important;
      }
      body.from-atlas #lane-ovl .single-menu .single-chain-tag {
        flex: none;
        font-style: normal;
        padding: 2px 6px;
        border-radius: 4px;
        font: 500 10.5px/1.2 var(--font, Inter, sans-serif);
        letter-spacing: 0.01em;
        white-space: nowrap;
      }
      body.from-atlas #lane-ovl .single-menu .single-chain-tag.is-hot {
        color: #ff9c90;
        border: 1px solid rgba(253, 86, 68, 0.36);
        background: rgba(253, 86, 68, 0.11);
      }
      body.from-atlas #lane-ovl .single-menu .single-chain-tag.is-rec {
        color: #d6d6de;
        border: 1px solid #3c3c46;
        background: #23232a;
      }
      body.from-atlas #lane-ovl .single-menu .single-chain-tag.is-muted {
        color: #8f8f99;
        border: 1px solid #2c2c34;
        background: #1a1a1f;
      }
      body.from-atlas #lane-ovl .single-menu .single-menu-item small {
        display: block;
        padding: 0 !important;
        margin: 0 !important;
        font: 11px/1.45 var(--mono, ui-monospace, monospace) !important;
        color: #8c8c96 !important;
        overflow-wrap: anywhere;
      }
      body.from-atlas #lane-ovl .single-menu .single-menu-item[aria-pressed="true"] small {
        color: #c2c2cc !important;
      }
      /* Also align compile menu items cleanly without orphan left indent */
      body.from-atlas #lane-ovl [data-menu="compile"] .menu-panel .result-item {
        min-height: 0 !important;
        padding: 8px 10px !important;
        gap: 4px !important;
        border: 1px solid transparent !important;
        border-radius: 7px !important;
      }
      body.from-atlas #lane-ovl [data-menu="compile"] .menu-panel .result-item:hover {
        background: rgba(255, 255, 255, 0.05) !important;
        border-color: #2e2e36 !important;
      }
      body.from-atlas #lane-ovl [data-menu="compile"] .menu-panel .result-item[aria-pressed="true"] {
        background: #232328 !important;
        border-color: #4c4c56 !important;
      }
      body.from-atlas #lane-ovl [data-menu="compile"] .menu-panel .result-item small {
        padding: 0 !important;
        margin: 0 !important;
        color: #8c8c96 !important;
        font-size: 11px !important;
      }

      /* === Spotlight Focus Mode when Inline L1 Core Pipeline is Expanded === */
      body.from-atlas.core-pipeline-active #atlas-lead-finding {
        opacity: 0.48;
        transition: opacity .2s ease;
      }
      body.from-atlas.core-pipeline-active #atlas-lead-finding:hover {
        opacity: 1;
      }
      body.from-atlas.core-pipeline-active #lane > :not(.qk-inline-pipeline):not(defs) {
        opacity: 0.22;
        transition: opacity .2s ease;
      }
      body.from-atlas.core-pipeline-active #lane > .qk-inline-pipeline {
        opacity: 1;
        filter: drop-shadow(0 12px 32px rgba(0, 0, 0, 0.55));
      }
    `;
    document.head.appendChild(style);
  }

  function findTask(query) {
    const rank = window.UX1Bridge?.getRank?.();
    if (!rank || !Array.isArray(rank.launches)) return null;
    return rank.launches.find(l => l.id === query)
      || rank.launches.find(l => l.leaf === query)
      || rank.launches.find(l => (l.leaf || '').toLowerCase().includes(String(query).toLowerCase()));
  }

  function focusTask(query, { openPass = false, inline = false } = {}) {
    const rank = window.UX1Bridge?.getRank?.();
    const task = findTask(query);
    if (!rank || !task) return null;

    const win = rank.kpi?.windowUs || 4823.6;
    const pad = Math.max((task.spanUs || 100) * 0.45, 200);
    window.UX1Bridge?.setRange?.(Math.max(0, task.startUs - pad), Math.min(win, task.endUs + pad));
    if (inline) window.UX1Bridge?.selectTaskById?.(task.id);
    else (window.UX1Bridge?.inspectTaskById || window.UX1Bridge?.selectTaskById)?.(task.id);

    if (openPass) {
      setTimeout(() => {
        const passBtn = document.getElementById('pass-analysis-open');
        if (passBtn && !passBtn.hidden) {
          passBtn.click();
          state.checkedPass = true;
        }
      }, 180);
    }
    return task;
  }

  function switchRank(targetRank) {
    const sel = document.getElementById('rank');
    if (!sel) return;
    if ([...sel.options].some(o => o.value === targetRank) && sel.value !== targetRank) {
      sel.value = targetRank;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function collapseInitialStats() {
    const header = document.getElementById('run-header');
    if (header) header.classList.remove('stats-initial', 'stats-open', 'stats-pinned');
    const toggle = document.getElementById('stats-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }

  function syncAxisAlignment() {
    const left = window.UX1Bridge?.getLaneLeft?.();
    if (Number.isFinite(left) && left > 40) {
      document.documentElement.style.setProperty('--atlas-lane-left', Math.round(left) + 'px');
    }
  }

  function mountCrosshair() {
    if (document.getElementById('atlas-crosshair')) return;
    const line = document.createElement('div');
    line.id = 'atlas-crosshair';
    line.className = 'atlas-crosshair';
    const tip = document.createElement('span');
    tip.className = 'atlas-crosshair-tip';
    line.appendChild(tip);
    document.body.appendChild(line);

    const hide = () => { line.style.display = 'none'; };

    document.addEventListener('pointermove', (e) => {
      const target = e.target.closest('.atlas-meso-svg, #lane-wrap, #cp');
      if (!target) { hide(); return; }
      const laneWrap = document.getElementById('lane-wrap');
      const mesoPanel = document.getElementById('atlas-meso-area');
      const mesoSvg = mesoPanel && !mesoPanel.hidden ? mesoPanel.querySelector('.atlas-meso-svg') : null;
      const laneLeft = window.UX1Bridge?.getLaneLeft?.() || 92;
      const laneRect = laneWrap?.getBoundingClientRect();
      const refLeft = mesoSvg ? mesoSvg.getBoundingClientRect().left : (laneRect ? laneRect.left + laneLeft : 0);
      const refWidth = mesoSvg ? mesoSvg.getBoundingClientRect().width : (laneRect ? laneRect.width - laneLeft - 24 : 0);
      if (refWidth <= 0) { hide(); return; }

      const ratio = (e.clientX - refLeft) / refWidth;
      if (ratio < 0 || ratio > 1) { hide(); return; }

      const range = window.UX1Bridge?.getRange?.();
      if (!range) { hide(); return; }
      const tUs = range[0] + ratio * (range[1] - range[0]);

      const topBound = mesoSvg ? mesoSvg.getBoundingClientRect().top : (document.getElementById('cp')?.getBoundingClientRect().top || laneRect.top);
      const bottomBound = laneRect ? laneRect.bottom : topBound + 300;
      line.style.display = 'block';
      line.style.left = Math.round(e.clientX) + 'px';
      line.style.top = Math.round(topBound) + 'px';
      line.style.height = Math.max(80, Math.round(bottomBound - topBound)) + 'px';
      tip.textContent = (tUs / 1000).toFixed(3) + ' ms';
      tip.style.left = ratio > 0.88 ? '-76px' : '6px';
    }, { passive: true });

    document.addEventListener('pointerleave', hide);
  }

  function mountUnifiedDrawerTabs() {
    const drawer = document.getElementById('task-drawer');
    const content = drawer?.querySelector('.drawer-content');
    if (!drawer || !content || document.getElementById('atlas-drawer-tabs')) return;

    const tabs = document.createElement('div');
    tabs.id = 'atlas-drawer-tabs';
    tabs.className = 'atlas-drawer-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.innerHTML = `
      <button type="button" role="tab" data-drawer-tab="overview" aria-selected="true">概览与块分布</button>
      <button type="button" role="tab" data-drawer-tab="micro" aria-selected="false">L1 核内流水 & PMU</button>
    `;
    content.before(tabs);

    const microBody = document.createElement('div');
    microBody.id = 'atlas-micro-tab-body';
    microBody.className = 'atlas-micro-tab-body';
    microBody.hidden = true;
    content.after(microBody);

    function syncMicroContent() {
      const dock = document.getElementById('ux1-micro-dock');
      if (!dock || !dock.innerHTML.trim()) {
        microBody.innerHTML = '<p class="atlas-micro-note">请先在泳道中选中一个任务以查看核内 5 级流水与 PMU 指标。</p>';
        return;
      }
      const pipes = dock.querySelector('.ux1-pipes')?.outerHTML || '';
      const pmu = dock.querySelector('.ux1-pmu-grid')?.outerHTML || '';
      const note = dock.querySelector('.ux1-micro-note')?.textContent || '';
      const mode = window.UX1State?.microMode || 'sampled';
      microBody.innerHTML = `
        <div class="atlas-micro-mode-row" role="group" aria-label="Micro 数据模式">
          <button type="button" data-sync-micro="sampled" aria-pressed="${mode === 'sampled'}">轻量采样 (PMU)</button>
          <button type="button" data-sync-micro="simulated" aria-pressed="${mode === 'simulated'}">模拟推演 (Cycle)</button>
        </div>
        ${pipes}
        ${pmu}
        <div class="atlas-micro-note">${note}</div>
      `;
      microBody.querySelectorAll('[data-sync-micro]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (window.UX1State) {
            window.UX1State.microMode = btn.dataset.syncMicro;
            window.UX1State.emit('micro-mode');
            setTimeout(syncMicroContent, 40);
          }
        });
      });
    }

    function setTab(next) {
      state.drawerTab = next;
      tabs.querySelectorAll('[data-drawer-tab]').forEach(b => {
        b.setAttribute('aria-selected', String(b.dataset.drawerTab === next));
      });
      content.hidden = next !== 'overview';
      microBody.hidden = next !== 'micro';
      if (next === 'micro') syncMicroContent();
    }

    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-drawer-tab]');
      if (btn) setTab(btn.dataset.drawerTab);
    });

    // Redirect #ux1-open-micro-btn inside drawer to switch tab instead of opening bottom dock
    drawer.addEventListener('click', (e) => {
      if (e.target.closest('#ux1-open-micro-btn')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setTab('micro');
      }
    }, true);

    // Keep micro tab synced when a new task is selected
    const dock = document.getElementById('ux1-micro-dock');
    if (dock) {
      new MutationObserver(() => {
        if (state.drawerTab === 'micro') syncMicroContent();
      }).observe(dock, { childList: true, subtree: true });
    }
    window.UX1Bridge?.onPaint?.(() => {
      if (state.drawerTab === 'micro') syncMicroContent();
    });
  }

  function buildRankDiffRows(laneData) {
    if (!laneData || (laneData.ranks || []).length < 2) return [];
    const r0 = laneData.ranks.find(r => r.rank === 'rank0') || laneData.ranks[0];
    const r1 = laneData.ranks.find(r => r.rank === 'rank1') || laneData.ranks[1];
    const m0 = new Map(), m1 = new Map();
    r0.launches.forEach(l => m0.set(l.leaf, Math.max(m0.get(l.leaf) || 0, l.spanUs || 0)));
    r1.launches.forEach(l => m1.set(l.leaf, Math.max(m1.get(l.leaf) || 0, l.spanUs || 0)));

    const keys = ['qk_pv_aiv', 'qk_pv_aic', 'csa_merge_pack_publish', 'csa_rope_interleave'];
    return keys.map(leaf => {
      const v0 = m0.get(leaf) || 0;
      const v1 = m1.get(leaf) || 0;
      const diff = v0 - v1;
      const hasPass = Boolean(window.PERF_PASS_ANALYSIS?.cases?.[leaf]);
      return { leaf, v0, v1, diff, hasPass };
    });
  }

  function mount(ctx) {
    injectStyles();
    if (!ctx.enabled) return;

    const laneData = parseLaneData();
    const runHeader = document.getElementById('run-header');
    const idBox = document.querySelector('.result-identity');
    const topHeader = runHeader?.querySelector('.top');
    const statsToggle = document.getElementById('stats-toggle');
    if (!runHeader || !idBox || !topHeader) return;

    document.body.classList.add('from-atlas');
    collapseInitialStats();

    // 1. Left identity: Back link + Device Perf Lane + L36 CSA pill
    const backLink = document.createElement('a');
    backLink.className = 'inv-back-link';
    backLink.id = 'atlas-back-link';
    backLink.textContent = '← Layer Atlas';
    idBox.prepend(backLink);

    const ctxPill = document.createElement('span');
    ctxPill.className = 'inv-ctx-pill';
    ctxPill.textContent = `L${ctx.layer} ${ctx.kind}`;
    idBox.appendChild(ctxPill);

    // 2. Right column: keep #stats-toggle clean without redundant rank switcher / Diff button
    const rightGroup = document.createElement('div');
    rightGroup.className = 'inv-top-right';
    if (statsToggle) {
      topHeader.insertBefore(rightGroup, statsToggle);
      rightGroup.appendChild(statsToggle);
    } else {
      topHeader.appendChild(rightGroup);
    }

    // 3. Unified monochrome + red Spotlight banner right under #run-header
    const spotlight = document.createElement('section');
    spotlight.id = 'atlas-lead-finding';
    spotlight.className = 'atlas-spotlight';
    spotlight.setAttribute('aria-label', '当前 Rank 核心瓶颈');
    runHeader.insertAdjacentElement('afterend', spotlight);

    // 4. On-demand Idle Cores Area Chart + AICPU Tick Track (directly below Critical Path #path-analysis-lane, above #lane-axis)
    const mesoPanel = document.createElement('section');
    mesoPanel.id = 'atlas-meso-area';
    mesoPanel.className = 'atlas-meso-panel';
    mesoPanel.hidden = true;
    mesoPanel.setAttribute('aria-label', '空转核数面积图与 AICPU 调度刻度');
    function attachMesoBelowCriticalPath() {
      const pathLane = document.getElementById('path-analysis-lane');
      const laneAxis = document.getElementById('lane-axis');
      if (pathLane && pathLane.parentElement) {
        if (mesoPanel.previousElementSibling !== pathLane) {
          pathLane.insertAdjacentElement('afterend', mesoPanel);
        }
      } else if (laneAxis && laneAxis.parentElement) {
        if (mesoPanel.nextElementSibling !== laneAxis) {
          laneAxis.insertAdjacentElement('beforebegin', mesoPanel);
        }
      } else if (!mesoPanel.isConnected) {
        spotlight.insertAdjacentElement('afterend', mesoPanel);
      }
    }
    attachMesoBelowCriticalPath();

    // Allow Ctrl/wheel zoom directly on the Idle Cores / AICPU strip, synced with swimlane
    mesoPanel.addEventListener('wheel', (e) => {
      const svg = e.target.closest('.atlas-meso-svg');
      if (!svg) return;
      const rank = window.UX1Bridge?.getRank?.();
      const range = window.UX1Bridge?.getRange?.();
      if (!rank || !range) return;
      e.preventDefault();
      const full = rank.kpi?.windowUs || 1;
      const [v0, v1] = range;
      const span = Math.max(1e-6, v1 - v0);
      const rect = svg.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const anchor = v0 + ratio * span;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) {
        const shift = (e.deltaX / Math.max(1, rect.width)) * span;
        const start = Math.max(0, Math.min(full - span, v0 + shift));
        window.UX1Bridge.setRange(start, start + span);
      } else {
        const factor = e.deltaY < 0 ? 0.78 : 1.28;
        const nextSpan = Math.min(full, Math.max(full / 256, span * factor));
        const start = Math.max(0, Math.min(full - nextSpan, anchor - ratio * nextSpan));
        window.UX1Bridge.setRange(start, start + nextSpan);
      }
    }, { passive: false });

    const IDLE_CAUSES = {
      pred:    { label: '等待前驱', color: '#d4a24c' },
      aicpu:   { label: 'AICPU 解依赖', color: '#b392f0' },
      barrier: { label: '通信 Barrier', color: '#fd5644' },
      memory:  { label: 'Heap / Window', color: '#64b5f6' }
    };
    const IDLE_FILTERS = [
      ['all', '全部空转', null],
      ['pred', IDLE_CAUSES.pred.label, IDLE_CAUSES.pred.color],
      ['aicpu', IDLE_CAUSES.aicpu.label, IDLE_CAUSES.aicpu.color],
      ['barrier', IDLE_CAUSES.barrier.label, IDLE_CAUSES.barrier.color],
      ['memory', IDLE_CAUSES.memory.label, IDLE_CAUSES.memory.color]
    ];

    function computeIdleProfile(rank, v0, v1, bins = 120) {
      const totalCores = rank.kpi?.totalCores || 72;
      const span = Math.max(1, v1 - v0);
      const dt = span / bins;
      const commWins = [], memWins = [], slowSetupWins = [];
      for (const l of (rank.launches || [])) {
        const nm = (l.leaf || '').toLowerCase();
        if (/allgather|barrier|wait|a2a|rs_wait/.test(nm)) commWins.push([l.startUs, l.endUs, l.id, l.leaf]);
        if (/cache|writeback|pack|merge|scatter|gather/.test(nm)) memWins.push([l.startUs, l.endUs, l.id, l.leaf]);
        if ((l.setupUs || 0) / Math.max(1, l.blocks?.n || 1) >= 3.5) slowSetupWins.push([l.startUs - 18, l.startUs + 12, l.id, l.leaf]);
      }
      const result = [];
      for (let i = 0; i < bins; i++) {
        const t = v0 + (i + 0.5) * dt;
        const activeSet = new Set();
        let activeTask = null;
        for (const l of (rank.launches || [])) {
          if (l.endUs < t || l.startUs > t) continue;
          for (const b of (l.blocks?.items || [])) {
            if (b.startUs <= t && b.endUs >= t) {
              activeSet.add(b.core);
              if (!activeTask) activeTask = l;
            }
          }
        }
        const idle = Math.max(0, totalCores - activeSet.size);
        let cause = 'pred';
        let focusId = activeTask?.id || null;
        const cHit = commWins.find(([a, b]) => t >= a && t <= b);
        const sHit = slowSetupWins.find(([a, b]) => t >= a && t <= b);
        const mHit = memWins.find(([a, b]) => t >= a && t <= b);
        if (cHit) { cause = 'barrier'; focusId = cHit[2]; }
        else if (sHit) { cause = 'aicpu'; focusId = sHit[2]; }
        else if (mHit && idle > 24) { cause = 'memory'; focusId = mHit[2]; }
        result.push({ t, idle, cause, focusId });
      }
      return { totalCores, bins: result };
    }

    function renderMesoPanel() {
      attachMesoBelowCriticalPath();
      const open = state.showIdleArea || state.showAicpuTrack;
      mesoPanel.hidden = !open;
      if (!open) return;

      const rank = window.UX1Bridge?.getRank?.();
      if (!rank) return;
      const fullW = rank.kpi?.windowUs || 4823.6;
      const [v0, v1] = window.UX1Bridge?.getRange?.() || [0, fullW];
      const span = Math.max(1, v1 - v0);

      let html = '';

      if (state.showIdleArea) {
        const { totalCores, bins } = computeIdleProfile(rank, v0, v1, 120);
        const avgIdle = Math.round(bins.reduce((s, b) => s + b.idle, 0) / bins.length);
        const maxIdle = Math.max(...bins.map(b => b.idle));
        const W = 1000, H = 48;
        const yOf = idle => H - (idle / totalCores) * (H - 6) - 1;
        const xOf = i => (i / bins.length) * W;

        // Group contiguous bins of the same cause into smooth gradient-filled area ribbons
        const causeBins = { pred: 0, aicpu: 0, barrier: 0, memory: 0 };
        const runs = [];
        bins.forEach((b, i) => {
          if (b.idle > 0) causeBins[b.cause] = (causeBins[b.cause] || 0) + 1;
          const prev = runs[runs.length - 1];
          if (prev && prev.cause === b.cause) prev.items.push({ ...b, i });
          else runs.push({ cause: b.cause, items: [{ ...b, i }] });
        });

        const defs = Object.entries(IDLE_CAUSES).map(([k, info]) => `
          <linearGradient id="atlas-grad-${k}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${info.color}" stop-opacity="0.46"/>
            <stop offset="100%" stop-color="${info.color}" stop-opacity="0.04"/>
          </linearGradient>
        `).join('') + `
          <linearGradient id="atlas-grad-dim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#666670" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#666670" stop-opacity="0.02"/>
          </linearGradient>
        `;

        const vGrid = Array.from({ length: 7 }, (_, idx) => {
          const x = ((idx + 1) / 8 * W).toFixed(1);
          return `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#202024" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
        }).join('');

        const ribbons = runs.map(run => {
          const info = IDLE_CAUSES[run.cause] || IDLE_CAUSES.pred;
          const active = state.idleFilter === 'all' || state.idleFilter === run.cause;
          const firstI = run.items[0].i;
          const lastI = run.items[run.items.length - 1].i;
          const xStart = xOf(firstI).toFixed(1);
          const xEnd = xOf(lastI + 1).toFixed(1);
          const pts = [];
          run.items.forEach(item => {
            const xMid = ((item.i + 0.5) / bins.length * W).toFixed(1);
            pts.push(`${xMid},${yOf(item.idle).toFixed(1)}`);
          });
          const firstY = yOf(run.items[0].idle).toFixed(1);
          const lastY = yOf(run.items[run.items.length - 1].idle).toFixed(1);
          const topPath = `M${xStart},${firstY} L${pts.join(' L')} L${xEnd},${lastY}`;
          const fillPath = `${topPath} L${xEnd},${H} L${xStart},${H} Z`;
          const peak = run.items.reduce((a, b) => b.idle > a.idle ? b : a, run.items[0]);
          const tip = `${(peak.t / 1000).toFixed(3)} ms · 峰值空转 ${peak.idle}/${totalCores} 核 · ${info.label}`;
          return `
            <g data-bin-task="${peak.focusId || ''}" style="cursor:pointer">
              <path d="${fillPath}" fill="url(#${active ? 'atlas-grad-' + run.cause : 'atlas-grad-dim'})"><title>${tip}</title></path>
              <path d="${topPath}" fill="none" stroke="${active ? info.color : '#44444a'}" stroke-opacity="${active ? 0.92 : 0.35}" stroke-width="${active ? 1.5 : 1}" vector-effect="non-scaling-stroke"><title>${tip}</title></path>
            </g>
          `;
        }).join('');

        html += `
          <div class="atlas-meso-head">
            <span class="atlas-meso-title">空泡归因</span>
            <span class="atlas-meso-readout">均空转 <b>${avgIdle}/${totalCores}</b> 核 · 峰值 <b>${maxIdle}</b> 核</span>
            <div class="atlas-meso-filters" role="group" aria-label="空转归因筛选">
              ${IDLE_FILTERS.map(([k, lbl, col]) => {
                const pctTxt = k === 'all' ? '' : ` ${Math.round((causeBins[k] || 0) / bins.length * 100)}%`;
                return `<button type="button" class="atlas-meso-pill" data-idle-filter="${k}" aria-pressed="${state.idleFilter === k}">${col ? `<i style="background:${col}"></i>` : ''}${lbl}${pctTxt}</button>`;
              }).join('')}
            </div>
          </div>
          <div class="atlas-meso-row">
            <div class="atlas-meso-axis-lbl"><span>${totalCores}</span><b>空转核</b><span>0</span></div>
            <svg class="atlas-meso-svg" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="72 核空转数量与归因面积图">
              <defs>${defs}</defs>
              ${vGrid}
              <line x1="0" y1="${(H * 0.5).toFixed(1)}" x2="${W}" y2="${(H * 0.5).toFixed(1)}" stroke="#222226" stroke-dasharray="2 4" vector-effect="non-scaling-stroke"/>
              <line x1="0" y1="${H}" x2="${W}" y2="${H}" stroke="#2a2a2e" vector-effect="non-scaling-stroke"/>
              ${ribbons}
            </svg>
          </div>
        `;
      }

      if (state.showAicpuTrack) {
        const W = 1000, H = 20;
        const ticks = (rank.launches || []).filter(l => l.startUs >= v0 && l.startUs <= v1).map(l => {
          const x = ((l.startUs - v0) / span * W).toFixed(1);
          const avgSetup = (l.setupUs || 0) / Math.max(1, l.blocks?.n || 1);
          const slow = avgSetup >= 4.0 || (l.setupUs || 0) >= 180;
          return slow
            ? `<g data-tick-task="${l.id}" style="cursor:pointer"><line x1="${x}" y1="2" x2="${x}" y2="${H - 2}" stroke="#fd5644" stroke-width="1.4" vector-effect="non-scaling-stroke"/><circle cx="${x}" cy="10" r="3" fill="#fd5644"><title>${l.leaf} · dispatch ${(l.startUs / 1000).toFixed(3)} ms · setup ${(l.setupUs || 0).toFixed(1)} µs</title></circle></g>`
            : `<line x1="${x}" y1="4" x2="${x}" y2="${H - 4}" stroke="#6c6c75" stroke-width="1" vector-effect="non-scaling-stroke" data-tick-task="${l.id}" style="cursor:pointer"><title>${l.leaf} · dispatch ${(l.startUs / 1000).toFixed(3)} ms · setup ${(l.setupUs || 0).toFixed(1)} µs</title></line>`;
        }).join('');
        html += `
          <div class="atlas-meso-row">
            <div class="atlas-meso-axis-lbl"><b>AICPU</b></div>
            <svg class="atlas-meso-svg" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="AICPU 任务派发刻度轨">
              <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#222226" vector-effect="non-scaling-stroke"/>
              ${ticks}
            </svg>
          </div>
        `;
      }

      mesoPanel.innerHTML = html;
      mesoPanel.querySelectorAll('[data-idle-filter]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.idleFilter = btn.dataset.idleFilter;
          renderMesoPanel();
        });
      });
      mesoPanel.querySelectorAll('[data-bin-task],[data-tick-task]').forEach(el => {
        el.addEventListener('click', () => {
          const tid = el.getAttribute('data-bin-task') || el.getAttribute('data-tick-task');
          if (tid) focusTask(tid);
        });
      });
    }

    window.__atlasLayersActive = () => Boolean(state.showIdleArea || state.showAicpuTrack);

    function syncLayerPillState() {
      const pathMenuWrap = document.querySelector('#lane-ovl [data-menu="path"]');
      const pill = pathMenuWrap?.querySelector('summary.mode-pill');
      if (!pathMenuWrap || !pill) return;
      const hasNativeOvl = Boolean(pathMenuWrap.querySelector('[data-ovl][aria-pressed="true"]'));
      const hasColor = Boolean(pathMenuWrap.querySelector('[data-color]:not([data-color="none"])[aria-checked="true"]'));
      const active = hasNativeOvl || hasColor || Boolean(state.showIdleArea || state.showAicpuTrack);
      pill.classList.toggle('on', active);
      pill.setAttribute('aria-pressed', String(active));
    }

    function injectLayerMenuToggles() {
      const pathMenu = document.querySelector('#lane-ovl [data-menu="path"] .path-menu');
      if (!pathMenu || pathMenu.querySelector('[data-atlas-layer-toggle]')) return;
      const divider = document.createElement('div');
      divider.className = 'menu-divider';
      const title = document.createElement('strong');
      title.textContent = '空泡与调度';
      const mkBtn = (key, label, pressed) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ctl';
        b.dataset.atlasLayerToggle = key;
        b.setAttribute('aria-pressed', String(pressed));
        b.textContent = label;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          if (key === 'idle') state.showIdleArea = !state.showIdleArea;
          else state.showAicpuTrack = !state.showAicpuTrack;
          b.setAttribute('aria-pressed', String(key === 'idle' ? state.showIdleArea : state.showAicpuTrack));
          renderMesoPanel();
          syncLayerPillState();
        });
        return b;
      };
      pathMenu.append(
        divider,
        title,
        mkBtn('idle', '空泡归因（空转核数）', state.showIdleArea),
        mkBtn('aicpu', 'AICPU 调度刻度', state.showAicpuTrack)
      );
      syncLayerPillState();
    }

    // === Integrated Compiler Inspector Workspace (pass-unified-ux3.html) ===
    const compileWorkspace = document.createElement('section');
    compileWorkspace.id = 'atlas-compile-workspace';
    compileWorkspace.className = 'atlas-compile-workspace';
    compileWorkspace.hidden = true;
    compileWorkspace.setAttribute('aria-label', '编译分析工作台 · Code ↔ IR ↔ Memory');
    compileWorkspace.innerHTML = `
      <div class="atlas-compile-resize" id="atlas-compile-resize" role="separator" aria-orientation="horizontal" aria-label="拖动调整编译视图高度" title="拖动调整高度"></div>
      <header class="atlas-compile-head">
        <span class="atlas-compile-title">编译分析 · qk_pv <span class="atlas-compile-tag">Code ↔ IR ↔ Memory · UX-3</span></span>
        <div class="atlas-compile-controls">
          <button type="button" class="atlas-compile-btn" data-compile-layout="split" aria-pressed="true">分屏</button>
          <button type="button" class="atlas-compile-btn" data-compile-layout="full" aria-pressed="false">全屏</button>
          <a class="atlas-compile-btn" id="atlas-compile-popout" href="${PASS_UX3_URL}" target="_blank" rel="noopener">新窗口 ↗</a>
          <button type="button" class="atlas-compile-btn" id="atlas-compile-close" aria-label="收起编译分析">收起 ×</button>
        </div>
      </header>
      <div class="atlas-compile-frame-wrap">
        <iframe class="atlas-compile-frame" id="atlas-compile-frame" src="about:blank" title="Code ↔ IR ↔ Memory Inspector (UX-3)"></iframe>
      </div>
    `;
    document.body.appendChild(compileWorkspace);

    const compileFrame = compileWorkspace.querySelector('#atlas-compile-frame');
    const compilePopout = compileWorkspace.querySelector('#atlas-compile-popout');
    const compileResize = compileWorkspace.querySelector('#atlas-compile-resize');
    const isDeckP26 = new URLSearchParams(location.search).get('deckEmbed') === 'p26' && window.parent !== window;
    if (isDeckP26 && compilePopout) {
      compilePopout.title = '平滑下钻至 P27 Pass 编译诊断工作台';
      compilePopout.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          window.parent.postMessage({
            type: 'ppt-p26:drill-p27',
            query: state.compileQuery || '',
            href: compilePopout.getAttribute('href') || PASS_UX3_URL
          }, '*');
        } catch {}
      });
    }
    if (isDeckP26) {
      let lastP26SceneKey = '';
      let p26SceneTimer = null;
      const detectP26Scene = () => {
        if (compileWorkspace && !compileWorkspace.hidden) {
          return { key: 'compile', tone: 'emerald', badge: '编译穿透 · Code ↔ IR', title: '内联编译分析工作台', desc: '已关联 qk_pv 编译切片，点击右上角「新窗口 ↗」可平滑下钻 P27 Pass 编译诊断' };
        }
        const passDlg = document.getElementById('pass-dialog');
        if (passDlg && passDlg.open) {
          return { key: 'pass-dialog', tone: 'emerald', badge: '编译证据链 · Pass 切片', title: '运行态直钻编译证据', desc: '核对当前瓶颈任务的 Pass 变换切片与实测耗时指标' };
        }
        const drawer = document.querySelector('.drawer.open, aside.drawer:not([hidden])');
        const selName = document.getElementById('selection-name')?.textContent?.trim();
        if (drawer && selName) {
          return { key: 'drawer', tone: 'violet', badge: '因果归因 · 任务详情', title: '三口径拆解与任务证据', desc: `正在检视 ${selName} 的槽位占用 / 真正计算 / 等待拆解与核间分布` };
        }
        const panel = document.getElementById('analysis-panel-anchor');
        if (panel && panel.classList.contains('is-open')) {
          return { key: 'analysis', tone: 'blue', badge: '性能分析 · 瓶颈排序', title: '关键路径优先 + 分布异常补位', desc: '按贡献度排序优化候选并核算尾块浪费与空泡归因' };
        }
        return { key: 'lane', tone: 'blue', badge: '72 核泳道 · 结论前置', title: '开屏 3 秒直出 Top 1 主谋', desc: '承接 L30 CSA 线索，首屏直出 qk_pv (1.55 ms · 28% · 2.3× 偏斜) 与分位明度热区' };
      };
      const scheduleP26Scene = () => {
        clearTimeout(p26SceneTimer);
        p26SceneTimer = setTimeout(() => {
          const s = detectP26Scene();
          if (s.key === lastP26SceneKey) return;
          lastP26SceneKey = s.key;
          try { window.parent.postMessage({ type: 'ppt-p26:scene', ...s }, '*'); } catch {}
        }, 90);
      };
      document.addEventListener('click', scheduleP26Scene, true);
      document.addEventListener('change', scheduleP26Scene, true);
      setTimeout(scheduleP26Scene, 280);
    }

    function syncCompilePillState() {
      const compileWrap = document.querySelector('#lane-ovl [data-menu="compile"]');
      const pill = compileWrap?.querySelector('summary.mode-pill');
      if (!pill) return;
      pill.classList.toggle('on', state.compileOpen);
      pill.setAttribute('aria-pressed', String(state.compileOpen));
    }

    function openCompileWorkspace(query = '', layout = state.compileLayout) {
      state.compileOpen = true;
      state.compileLayout = layout || 'split';
      state.compileQuery = query;
      state.checkedPass = true;
      const qs = new URLSearchParams(query || '');
      if (!qs.has('diag')) qs.set('diag', '0');
      const targetUrl = `${PASS_UX3_URL}?${qs.toString()}`;
      if (compileFrame.getAttribute('src') !== targetUrl) {
        compileFrame.setAttribute('src', targetUrl);
      }
      compilePopout.setAttribute('href', targetUrl);
      compileWorkspace.classList.toggle('is-full', state.compileLayout === 'full');
      if (state.compileLayout === 'split') {
        compileWorkspace.style.height = `${state.compileHeight}vh`;
      }
      compileWorkspace.querySelectorAll('[data-compile-layout]').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.dataset.compileLayout === state.compileLayout));
      });
      compileWorkspace.hidden = false;
      const compileMenu = document.querySelector('#lane-ovl [data-menu="compile"]');
      if (compileMenu) compileMenu.open = false;
      syncCompilePillState();
      enhanceCompileMenu(true);
    }
    window.__openAtlasCompileWorkspace = openCompileWorkspace;

    function closeCompileWorkspace() {
      if (!state.compileOpen) return;
      state.compileOpen = false;
      compileWorkspace.hidden = true;
      syncCompilePillState();
      enhanceCompileMenu(true);
    }

    compileWorkspace.querySelectorAll('[data-compile-layout]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.compileLayout = btn.dataset.compileLayout;
        compileWorkspace.classList.toggle('is-full', state.compileLayout === 'full');
        if (state.compileLayout === 'split') compileWorkspace.style.height = `${state.compileHeight}vh`;
        compileWorkspace.querySelectorAll('[data-compile-layout]').forEach(b => {
          b.setAttribute('aria-pressed', String(b.dataset.compileLayout === state.compileLayout));
        });
      });
    });
    compileWorkspace.querySelector('#atlas-compile-close').addEventListener('click', closeCompileWorkspace);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.compileOpen) closeCompileWorkspace();
    });

    if (compileResize) {
      compileResize.addEventListener('pointerdown', (e) => {
        if (state.compileLayout === 'full') return;
        e.preventDefault();
        document.body.classList.add('atlas-compile-resizing');
        const onMove = (ev) => {
          const vh = Math.max(28, Math.min(86, ((window.innerHeight - ev.clientY) / window.innerHeight) * 100));
          state.compileHeight = Math.round(vh);
          compileWorkspace.style.height = `${state.compileHeight}vh`;
        };
        const onUp = () => {
          document.body.classList.remove('atlas-compile-resizing');
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    }

    function enhanceCompileMenu(force = false) {
      const compileWrap = document.querySelector('#lane-ovl [data-menu="compile"]');
      if (!compileWrap) return;
      const summary = compileWrap.querySelector('summary');
      if (summary && summary.hasAttribute('data-compile-menu')) {
        summary.removeAttribute('data-compile-menu');
      }
      const panel = compileWrap.querySelector('.menu-panel');
      if (!panel) return;
      if (!force && panel.dataset.atlasUx3Bound === '1') {
        syncCompilePillState();
        return;
      }
      panel.dataset.atlasUx3Bound = '1';
      panel.innerHTML = `
        <strong>qk_pv · Code ↔ IR ↔ Memory</strong>
        <button type="button" class="ctl result-item" data-atlas-compile-q="" aria-pressed="${state.compileOpen && state.compileQuery === ''}">
          <span class="result-name">编译全景 · Pass 演化画布</span>
          <small>源码 ↔ IR ↔ 核内存储与跨核流水对照（UX-3）</small>
        </button>
        <button type="button" class="ctl result-item" data-atlas-compile-q="pass=28" aria-pressed="${state.compileOpen && state.compileQuery === 'pass=28'}">
          <span class="result-name">P28–P30 · 关键 Pass 变化</span>
          <small>直达 Pass 28 核内切分与同步边界</small>
        </button>
        <button type="button" class="ctl result-item" data-atlas-compile-q="view=memory" aria-pressed="${state.compileOpen && state.compileQuery === 'view=memory'}">
          <span class="result-name">存储与搬运 · L1 / L0 / UB 水位</span>
          <small>查看片上存储复用、32B 对齐与 DMA 搬运路径</small>
        </button>
        ${state.compileOpen ? '<div class="menu-divider"></div><button type="button" class="ctl" data-atlas-compile-close>收起编译工作台</button>' : ''}
      `;
      panel.querySelectorAll('[data-atlas-compile-q]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openCompileWorkspace(btn.dataset.atlasCompileQ || '');
        });
      });
      const closeBtn = panel.querySelector('[data-atlas-compile-close]');
      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeCompileWorkspace();
          compileWrap.open = false;
        });
      }
      syncCompilePillState();
    }

    const passDialog = document.getElementById('pass-dialog');
    if (passDialog) {
      new MutationObserver(() => {
        if (passDialog.open) state.checkedPass = true;
      }).observe(passDialog, { attributes: true, attributeFilter: ['open'] });
    }

    function buildReturnUrl() {
      const rank = window.UX1Bridge?.getRank?.();
      const selId = window.UX1Bridge?.getSelected?.();
      const selTask = rank?.launches?.find(l => l.id === selId);
      const qs = new URLSearchParams({
        returnFrom: 'perf-lane',
        story: ctx.story,
        rank: rank?.rank || 'rank0'
      });
      if (selTask?.leaf) qs.set('lastTask', selTask.leaf);
      if (state.comparedRank) qs.set('comparedRank', '1');
      if (state.checkedPass) qs.set('checkedPass', '1');
      return `${ATLAS_URL}?${qs.toString()}`;
    }

    function renderTopAndSpotlight() {
      const curRank = window.UX1Bridge?.getRank?.()?.rank || 'rank0';
      backLink.setAttribute('href', buildReturnUrl());

      spotlight.classList.remove('is-baseline');
      const qkpvSpan = curRank === 'rank0' ? '886 µs' : '949 µs';
      const mergeSpan = curRank === 'rank0' ? '711 µs' : '797 µs';
      spotlight.setAttribute('role', 'button');
      spotlight.tabIndex = 0;
      spotlight.title = '点击定位 qk_pv_aic + qk_pv_aiv 块分布与执行区间';
      spotlight.innerHTML = `
        <div class="atlas-spot-left">
          <span class="atlas-spot-badge"><i class="atlas-spot-dot" aria-hidden="true"></i>首要瓶颈 · 负载均衡差</span>
          <span class="atlas-spot-title">qk_pv_aic + qk_pv_aiv</span>
        </div>
        <div class="atlas-spot-kpis" aria-label="核心瓶颈指标">
          <div class="atlas-spot-kpi">
            <span>关键路径</span>
            <div class="atlas-spot-kpi-val"><strong>1.55 ms</strong><em>28%</em></div>
            <div class="atlas-spot-bar"><i style="width:28%"></i></div>
          </div>
          <div class="atlas-spot-kpi">
            <span>最慢 / 平均块</span>
            <div class="atlas-spot-kpi-val"><strong class="is-hot">2.3×</strong></div>
            <div class="atlas-spot-pair"><i style="width:43%"></i><i class="is-hot" style="width:100%"></i></div>
          </div>
        </div>
      `;
      spotlight.onclick = () => focusTask('qk_pv_aiv');
      spotlight.onkeydown = (e) => {
        if (['Enter', ' '].includes(e.key)) { e.preventDefault(); focusTask('qk_pv_aiv'); }
      };

      document.body.classList.toggle('atlas-gap-filtered', Boolean(window.UX1State?.gapFilter && window.UX1State.gapFilter !== 'all'));
      syncAxisAlignment();
    }

    window.UX1State?.subscribe?.(() => {
      document.body.classList.toggle('atlas-gap-filtered', Boolean(window.UX1State?.gapFilter && window.UX1State.gapFilter !== 'all'));
    });

    window.UX1Bridge?.onPaint?.(() => {
      backLink.setAttribute('href', buildReturnUrl());
      syncAxisAlignment();
      injectLayerMenuToggles();
      enhanceCompileMenu();
      renderMesoPanel();
    });

    window.UX1Bridge?.onLaneRender?.(() => {
      syncAxisAlignment();
      renderMesoPanel();
    });

    const laneOvl = document.getElementById('lane-ovl');
    if (laneOvl) {
      new MutationObserver(() => {
        injectLayerMenuToggles();
        enhanceCompileMenu();
      }).observe(laneOvl, { childList: true, subtree: true });
    }

    mountCrosshair();
    mountUnifiedDrawerTabs();
    renderTopAndSpotlight();
    injectLayerMenuToggles();
    enhanceCompileMenu();
    renderMesoPanel();

    setTimeout(() => {
      collapseInitialStats();
      syncAxisAlignment();
      if (ctx.rank && ctx.rank !== window.UX1Bridge?.getRank?.()?.rank) {
        switchRank(ctx.rank);
      }
      if (ctx.openPass) {
        setTimeout(() => {
          focusTask(ctx.task, { openPass: true });
          renderTopAndSpotlight();
        }, 120);
      } else {
        renderTopAndSpotlight();
      }
    }, 150);
  }

  function init() {
    mount(readContext());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
