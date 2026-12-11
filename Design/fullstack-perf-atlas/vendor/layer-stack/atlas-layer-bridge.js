/* Host-mode bridge for inference-layer-stack inside Full-Stack Performance Atlas
 * Enables true object-centric drill-down from 2.5D layer planes & front-graph operators -> L2 Device Swimlane.
 */
(() => {
  if (!new URLSearchParams(location.search).has('host')) return;
  document.documentElement.classList.add('atlas-hosted');

  const style = document.createElement('style');
  style.textContent = `
    html.atlas-hosted .top-actions { display: none !important; }
    html.atlas-hosted .compact-header { top: 132px !important; left: 28px !important; }
    html.atlas-hosted .compact-header h1 { display: none !important; }
    html.atlas-hosted .identity { top: 176px !important; left: 28px !important; }
    html.atlas-hosted .view-dial { top: 82px !important; }
    html.atlas-hosted .canvas-tools { bottom: 18px !important; }
    .atlas-inline-drill {
      margin-left: 8px;
      padding: 5px 11px !important;
      border-radius: 999px !important;
      background: #3187ec !important;
      color: #ffffff !important;
      font: 500 11.5px/1 ui-monospace, monospace !important;
      white-space: nowrap;
      cursor: pointer;
    }
    .atlas-inline-drill:hover { background: #4695f5 !important; }
    .atlas-op-lens {
      position: fixed;
      z-index: 95;
      display: flex;
      flex-direction: column;
      gap: 7px;
      min-width: 210px;
      max-width: 290px;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(24, 24, 27, 0.94);
      backdrop-filter: blur(18px);
      border: 1px solid #3c3c42;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
      color: #eeeeee;
      font: 11.5px/1.4 ui-monospace, monospace;
    }
    :root[data-theme="light"] .atlas-op-lens {
      background: rgba(255, 255, 255, 0.95);
      border-color: #d4d4d8;
      color: #1c1c1e;
    }
    .atlas-op-lens[hidden] { display: none !important; }
    .atlas-op-lens-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 10px; color: #9a9aa2; }
    .atlas-op-lens-title { font: 600 12.5px/1.3 ui-monospace, monospace; }
    .atlas-op-lens-btn {
      padding: 6px 11px;
      border-radius: 999px;
      background: #3187ec;
      color: #fff;
      font: 500 11.5px/1 ui-monospace, monospace;
      text-align: center;
      cursor: pointer;
    }
    .atlas-op-lens-btn:hover { background: #4695f5; }
    .atlas-op-lens-hint { font-size: 10px; color: #8a8a92; }
  `;
  document.head.append(style);

  function currentLayerInfo() {
    const layer = document.getElementById('identity-layer')?.textContent?.trim() || 'L03';
    const name = document.getElementById('identity-name')?.textContent?.trim() || 'Decode CSA';
    return { layer, name };
  }

  function postLayer() {
    const info = currentLayerInfo();
    window.parent?.postMessage({ type: 'atlas:layer-change', layer: info.layer, name: info.name }, '*');
  }

  function drillToDevice(operator, clientX, clientY) {
    const info = currentLayerInfo();
    window.parent?.postMessage({
      type: 'atlas:drill-device',
      layer: info.layer,
      name: info.name,
      operator: operator || null,
      originX: clientX,
      originY: clientY
    }, '*');
  }

  function initObjectDrillDown() {
    // 1. Observe layer identity changes
    const lEl = document.getElementById('identity-layer');
    const nEl = document.getElementById('identity-name');
    if (lEl) new MutationObserver(postLayer).observe(lEl, { childList: true, characterData: true, subtree: true });
    if (nEl) new MutationObserver(postLayer).observe(nEl, { childList: true, characterData: true, subtree: true });
    setTimeout(postLayer, 200);

    // 2. Add direct "下钻 L2 设备泳道" action inside the layer architecture header (#inference-front .architecture-nav)
    const archNav = document.querySelector('#inference-front .architecture-nav');
    if (archNav && !archNav.querySelector('.atlas-inline-drill')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'atlas-inline-drill';
      btn.textContent = '下钻 L2 72 核设备泳道 ↘';
      btn.title = '从当前层对象直接下钻至 L2 72 核物理泳道';
      btn.addEventListener('click', e => {
        const rect = btn.getBoundingClientRect();
        drillToDevice(null, rect.left + rect.width / 2, rect.top + rect.height / 2);
      });
      archNav.append(btn);
    }

    // 3. Create anchored operator lens for clicked objects in #front-graph and 2.5D #scene
    const lens = document.createElement('div');
    lens.className = 'atlas-op-lens';
    lens.hidden = true;
    document.body.append(lens);

    function showOpLens(x, y, opTitle, eyebrow) {
      lens.innerHTML = `
        <div class="atlas-op-lens-head"><span>${eyebrow}</span><button type="button" data-close style="padding:0 4px">×</button></div>
        <div class="atlas-op-lens-title">${opTitle}</div>
        <button type="button" class="atlas-op-lens-btn" data-go>下钻 L2 72 核设备泳道 ↘</button>
        <div class="atlas-op-lens-hint">双击任意 2.5D 层平面或层内算子可直接进入 L2 泳道</div>
      `;
      lens.hidden = false;
      const w = lens.offsetWidth || 240;
      const h = lens.offsetHeight || 110;
      lens.style.left = Math.max(16, Math.min(x + 14, window.innerWidth - w - 16)) + 'px';
      lens.style.top = Math.max(82, Math.min(y + 14, window.innerHeight - h - 16)) + 'px';
      lens.querySelector('[data-close]')?.addEventListener('click', () => { lens.hidden = true; });
      lens.querySelector('[data-go]')?.addEventListener('click', () => {
        lens.hidden = true;
        drillToDevice(opTitle, x, y);
      });
    }

    // 4. Double-clicking any 2.5D layer plane (.plane[data-layer]) drills directly to L2 Device Swimlane!
    const scene = document.getElementById('scene');
    if (scene) {
      scene.addEventListener('dblclick', e => {
        const plane = e.target.closest('.plane[data-layer], .external-layer-number');
        if (!plane) return;
        e.stopPropagation();
        lens.hidden = true;
        const lNum = plane.dataset.layer;
        const layerLabel = lNum != null ? 'L' + String(lNum).padStart(2, '0') : currentLayerInfo().layer;
        window.parent?.postMessage({
          type: 'atlas:drill-device',
          layer: layerLabel,
          name: currentLayerInfo().name,
          operator: null,
          originX: e.clientX,
          originY: e.clientY
        }, '*');
      }, true);
    }

    // 5. Clicking or double-clicking any operator node in #front-graph shows anchored lens / drills to L2!
    const frontGraph = document.getElementById('front-graph');
    if (frontGraph) {
      frontGraph.addEventListener('click', e => {
        const node = e.target.closest('g[tabindex], g[role="button"], .cache-inspect-node');
        if (!node || node.classList.contains('layer-frame-close')) { lens.hidden = true; return; }
        const label = (node.getAttribute('aria-label') || node.textContent || 'Operator').trim().replace(/\s+/g, ' ').slice(0, 36);
        const info = currentLayerInfo();
        showOpLens(e.clientX, e.clientY, label, `${info.layer} · 层内算子对象`);
      });
      frontGraph.addEventListener('dblclick', e => {
        const node = e.target.closest('g[tabindex], g[role="button"], .cache-inspect-node');
        if (!node || node.classList.contains('layer-frame-close')) return;
        e.stopPropagation();
        lens.hidden = true;
        const label = (node.getAttribute('aria-label') || node.textContent || 'Operator').trim().replace(/\s+/g, ' ').slice(0, 36);
        drillToDevice(label, e.clientX, e.clientY);
      }, true);
    }

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') lens.hidden = true;
    });
  }

  window.addEventListener('message', event => {
    const d = event.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'atlas:theme') {
      document.documentElement.dataset.theme = d.theme === 'light' ? 'light' : 'dark';
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initObjectDrillDown);
  else initObjectDrillDown();
})();
