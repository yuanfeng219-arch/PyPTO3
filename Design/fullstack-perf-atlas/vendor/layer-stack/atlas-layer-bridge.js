/* Host-mode bridge for inference-layer-stack inside Full-Stack Performance Atlas
 * Clean model identity + native single-click + direct double-click drill-down to L2 Device Swimlane.
 */
(() => {
  if (!new URLSearchParams(location.search).has('host')) return;
  document.documentElement.classList.add('atlas-hosted');

  const style = document.createElement('style');
  style.textContent = `
    html.atlas-hosted .top-actions { display: none !important; }
    html.atlas-hosted .compact-header { display: none !important; }
    html.atlas-hosted #inference-front .architecture-nav { display: none !important; }
    html.atlas-hosted .identity { top: 148px !important; left: 32px !important; }
    html.atlas-hosted .identity h2 { font: 300 32px/1.15 Inter, ui-sans-serif, -apple-system, sans-serif !important; letter-spacing: -0.03em !important; margin-bottom: 6px !important; }
    html.atlas-hosted .identity h3 { font: 400 12.5px/1.4 ui-monospace, monospace !important; color: #8c8c94 !important; }
    html.atlas-hosted:not(.atlas-layer-picked) #identity { display: none !important; }
    html.atlas-hosted.atlas-layer-picked #atlas-model-identity { display: none !important; }
    html.atlas-hosted .view-dial { top: 82px !important; }
    html.atlas-hosted .canvas-tools { bottom: 18px !important; }
  `;
  document.head.append(style);

  function currentModelName() {
    const sel = document.getElementById('model-select');
    const txt = sel?.options?.[sel.selectedIndex]?.textContent?.trim();
    return txt ? txt.split('·')[0].trim() : 'DeepSeek V4 Flash';
  }

  function currentLayerInfo() {
    const layer = document.getElementById('identity-layer')?.textContent?.trim() || 'L03';
    const name = document.getElementById('identity-name')?.textContent?.trim() || 'Decode CSA';
    const frontOpen = !document.getElementById('inference-front')?.hidden;
    return { model: currentModelName(), layer, name, frontOpen };
  }

  function postLayer() {
    const info = currentLayerInfo();
    window.parent?.postMessage({
      type: 'atlas:layer-change',
      model: info.model,
      layer: info.layer,
      name: info.name,
      frontOpen: info.frontOpen
    }, '*');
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
    const lEl = document.getElementById('identity-layer');
    const nEl = document.getElementById('identity-name');
    const frontEl = document.getElementById('inference-front');
    const modelSel = document.getElementById('model-select');
    const sceneEl = document.getElementById('scene');

    let modelIdentity = document.getElementById('atlas-model-identity');
    if (!modelIdentity) {
      modelIdentity = document.createElement('section');
      modelIdentity.id = 'atlas-model-identity';
      modelIdentity.className = 'identity';
      modelIdentity.innerHTML = '<h2></h2><h3></h3>';
      document.body.append(modelIdentity);
    }

    function syncModelIdentity() {
      const sel = document.getElementById('model-select');
      const full = sel?.options?.[sel.selectedIndex]?.textContent?.trim() || 'DeepSeek V4 Flash · 43 层';
      const parts = full.split('·').map(s => s.trim());
      modelIdentity.querySelector('h2').textContent = parts[0] || 'DeepSeek V4 Flash';
      modelIdentity.querySelector('h3').textContent = (parts[1] ? parts[1] + ' · ' : '') + '2.5D Layer Atlas';
    }
    syncModelIdentity();

    if (lEl) new MutationObserver(postLayer).observe(lEl, { childList: true, characterData: true, subtree: true });
    if (nEl) new MutationObserver(postLayer).observe(nEl, { childList: true, characterData: true, subtree: true });
    if (frontEl) new MutationObserver(postLayer).observe(frontEl, { attributes: true, attributeFilter: ['hidden'] });

    if (sceneEl) {
      sceneEl.addEventListener('pointerdown', e => {
        if (e.target.closest('.plane[data-layer], .external-layer-number')) {
          document.documentElement.classList.add('atlas-layer-picked');
        }
      }, true);
      // Direct double-click on any 2.5D layer plane zooms straight into L2 Device Swimlane
      sceneEl.addEventListener('dblclick', e => {
        const plane = e.target.closest('.plane[data-layer], .external-layer-number');
        if (!plane) return;
        e.stopPropagation();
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

    // Direct double-click on any operator node in #front-graph zooms straight into L2 Device Swimlane
    const frontGraph = document.getElementById('front-graph');
    if (frontGraph) {
      frontGraph.addEventListener('dblclick', e => {
        const node = e.target.closest('g[tabindex], g[role="button"], .cache-inspect-node');
        if (!node || node.classList.contains('layer-frame-close')) return;
        e.stopPropagation();
        const label = (node.getAttribute('aria-label') || node.textContent || 'Operator').trim().replace(/\s+/g, ' ').slice(0, 36);
        drillToDevice(label, e.clientX, e.clientY);
      }, true);
    }

    modelSel?.addEventListener('change', () => {
      document.documentElement.classList.remove('atlas-layer-picked');
      syncModelIdentity();
      setTimeout(postLayer, 50);
    });
    setTimeout(postLayer, 120);
  }

  window.addEventListener('message', event => {
    const d = event.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'atlas:theme') {
      document.documentElement.dataset.theme = d.theme === 'light' ? 'light' : 'dark';
    } else if (d.type === 'atlas:close-front') {
      document.documentElement.classList.remove('atlas-layer-picked');
      document.getElementById('architecture-model')?.click();
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initObjectDrillDown);
  else initObjectDrillDown();
})();
