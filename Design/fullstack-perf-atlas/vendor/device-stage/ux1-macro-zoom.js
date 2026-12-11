/* M2: L3 Macro Semantic Zoom (Prefill Chunk / Decode Step / MTP Draft-Verify + 40-Layer Folding & Chunked Streaming) */
(() => {
  const STAGES = {
    prefill: { label: 'Prefill Chunk (2048 tok)', totalMs: 68.4, rawMb: 452, focusLayer: 3, desc: '长序列首字计算，Attention 与 FFN GEMM 占主导' },
    decode:  { label: 'Decode Step #17 (当前)',   totalMs: 214.6, rawMb: 452, focusLayer: 3, desc: '单步自回归解码，40 层折叠，Layer 03 为当前真实 CSA Trace' },
    mtp:     { label: 'MTP Draft-Verify (K=3)',  totalMs: 26.8, rawMb: 128, focusLayer: 1, desc: '多 Token 投机草稿与验证阶段，含轻量校验分支' }
  };

  // Deterministic 40-layer profile for DeepSeek-V4 style stack
  const LAYERS = Array.from({ length: 40 }, (_, i) => {
    const base = 4.65 + ((i * 17) % 11) * 0.08;
    const isHot = i === 3 || i === 18 || i === 31;
    const ms = i === 3 ? 5.49 : +(base + (isHot ? 0.92 : 0)).toFixed(2);
    const scope = i === 3 ? 'Decode CSA (真实 Trace)' : (i % 4 === 0 ? 'Dense Attn + FFN' : 'MLA + MoE Top-8');
    return { index: i, ms, isHot, scope, chunkMb: +(1.1 + ((i * 7) % 5) * 0.12).toFixed(1) };
  });

  function mount() {
    const e2eBar = document.getElementById('ux1-e2e-bar');
    if (!e2eBar || document.getElementById('ux1-macro')) return;

    const UX1 = window.UX1State;
    const panel = document.createElement('section');
    panel.id = 'ux1-macro';
    panel.className = 'ux1-macro';
    panel.setAttribute('aria-label', 'L3 Macro 语义缩放与 40 层折叠视图');
    e2eBar.insertAdjacentElement('afterend', panel);

    let collapsed = false;
    let loadingLayer = null;

    function selectLayer(idx) {
      if (UX1.loadedChunks.has(idx)) {
        UX1.activeLayer = idx;
        UX1.zoomLevel = 'L2';
        UX1.emit('macro-layer');
        syncViewportForLayer(idx);
        return;
      }
      loadingLayer = idx;
      render();
      setTimeout(() => {
        UX1.loadedChunks.add(idx);
        UX1.activeLayer = idx;
        loadingLayer = null;
        UX1.emit('macro-layer');
        syncViewportForLayer(idx);
      }, 180);
    }

    function syncViewportForLayer(idx) {
      const rank = window.UX1Bridge?.getRank?.();
      if (!rank || !window.UX1Bridge?.setRange) return;
      const w = rank.kpi.windowUs;
      if (idx === 3) {
        window.UX1Bridge.setRange(0, w);
      } else {
        // Focus a proportional sub-window to visually indicate layer scope change while keeping real trace interactive
        const startRatio = ((idx * 13) % 60) / 100;
        window.UX1Bridge.setRange(w * startRatio, Math.min(w, w * (startRatio + 0.42)));
      }
    }

    function render() {
      const stage = STAGES[UX1.macroStage] || STAGES.decode;
      const active = LAYERS[UX1.activeLayer] || LAYERS[3];
      const loadedMb = [...UX1.loadedChunks].reduce((acc, idx) => acc + LAYERS[idx].chunkMb, 0).toFixed(1);
      const maxMs = Math.max(...LAYERS.map(l => l.ms));

      panel.classList.toggle('is-collapsed', collapsed);
      panel.innerHTML = `
        <div class="ux1-macro-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <div class="ux1-zoom-levels" role="group" aria-label="三级语义缩放">
              <button type="button" class="ux1-zoom-pill" data-ux1-zoom="L3" aria-pressed="${UX1.zoomLevel === 'L3'}">L3 Macro 模型/层</button>
              <button type="button" class="ux1-zoom-pill" data-ux1-zoom="L2" aria-pressed="${UX1.zoomLevel === 'L2'}">L2 Meso 核间泳道</button>
              <button type="button" class="ux1-zoom-pill" data-ux1-zoom="L1" aria-pressed="${UX1.zoomLevel === 'L1'}">L1 Micro 核内流水</button>
            </div>
            <div class="ux1-stage-tabs" role="group" aria-label="推理阶段">
              ${Object.entries(STAGES).map(([key, s]) => `
                <button type="button" class="ux1-stage-btn" data-ux1-stage="${key}" aria-pressed="${UX1.macroStage === key}">${s.label}</button>
              `).join('')}
            </div>
          </div>
          <div class="ux1-stream-meta">
            <span>流式分块加载：<b>${loadedMb} MB</b> / ${stage.rawMb} MB（已折叠 ${40 - UX1.loadedChunks.size} 层）</span>
            <button type="button" class="ux1-macro-toggle" data-ux1-macro-toggle>${collapsed ? '展开 40 层' : '收起 40 层'}</button>
          </div>
        </div>
        <div class="ux1-layers-strip" role="listbox" aria-label="40 层模型折叠总览">
          ${LAYERS.map(l => {
            const h = Math.max(22, Math.round((l.ms / maxMs) * 100));
            return `
              <button type="button" class="ux1-layer-cell ${l.isHot ? 'is-hot' : ''} ${UX1.activeLayer === l.index ? 'is-active' : ''}"
                data-ux1-layer="${l.index}" role="option" aria-selected="${UX1.activeLayer === l.index}"
                title="Layer ${String(l.index).padStart(2, '0')} · ${l.scope} · ${l.ms} ms${UX1.loadedChunks.has(l.index) ? ' (已加载分块)' : ' (点击流式按需加载)'}">
                <span class="ux1-layer-bar" style="height:${h}%"></span>
              </button>
            `;
          }).join('')}
        </div>
        <div class="ux1-macro-status">
          <div>
            ${loadingLayer !== null
              ? `<span class="ux1-macro-loading">⟳ 正在流式分块加载 Layer ${String(loadingLayer).padStart(2, '0')} (${LAYERS[loadingLayer].chunkMb} MB)…</span>`
              : `当前展开：<strong>Layer ${String(active.index).padStart(2, '0')} · ${active.scope}</strong>（${active.ms} ms）· ${stage.desc}`
            }
          </div>
          <div>
            ${active.index !== 3
              ? `<button type="button" class="ux1-macro-toggle" data-ux1-return-l3>回到 Layer 03 真实 Trace</button>`
              : `<span>缩放联动：L3 选中层 ↔ L2 核间泳道</span>`
            }
          </div>
        </div>
      `;

      panel.querySelector('[data-ux1-macro-toggle]')?.addEventListener('click', () => {
        collapsed = !collapsed;
        render();
      });

      panel.querySelectorAll('[data-ux1-stage]').forEach(btn => {
        btn.addEventListener('click', () => {
          UX1.macroStage = btn.dataset.ux1Stage;
          UX1.emit('macro-stage');
        });
      });

      panel.querySelectorAll('[data-ux1-layer]').forEach(btn => {
        btn.addEventListener('click', () => selectLayer(Number(btn.dataset.ux1Layer)));
      });

      panel.querySelector('[data-ux1-return-l3]')?.addEventListener('click', () => selectLayer(3));

      panel.querySelectorAll('[data-ux1-zoom]').forEach(btn => {
        btn.addEventListener('click', () => {
          const z = btn.dataset.ux1Zoom;
          UX1.zoomLevel = z;
          if (z === 'L3') {
            collapsed = false;
            const rank = window.UX1Bridge?.getRank?.();
            if (rank && window.UX1Bridge?.setRange) window.UX1Bridge.setRange(0, rank.kpi.windowUs);
          } else if (z === 'L1') {
            const rank = window.UX1Bridge?.getRank?.();
            if (rank && !UX1Bridge.getSelected()) {
              const first = rank.launches.find(l => l.leaf === 'qk_pv_aic') || rank.launches[0];
              if (first) window.UX1Bridge.selectTaskById(first.id);
            }
          }
          UX1.emit('zoom-level');
        });
      });
    }

    UX1.subscribe(render);
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else setTimeout(mount, 0);
})();
