/* UI-only adapter: no dispatch, camera writes, model edits or gesture handlers. */
(function () {
  'use strict';
  // Original demo vocabulary is authoritative.
  function localizeText(value) {
    // Preserve the original demo vocabulary; presentation never renames domain UI.
    return value;
  }

  function localizeUI(scope) {
    if(!(scope instanceof Element)) return;
    const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())){
      if(node.parentElement?.closest('script,style,pre,code,.viz2-header .pto-ide-frame__pane-title,.viz2-graph-scene,.viz2-graph-stage-title,.viz2-graph-block-rail,.ai-semantic-legend,#dslEditor,#sourceRegionBar,[data-compute-code],[data-intra-code]')) continue;
      const translated=localizeText(node.nodeValue); if(translated!==node.nodeValue) node.nodeValue=translated;
    }
    for(const element of [scope,...scope.querySelectorAll('[aria-label],[data-ai-tip]')].filter(el=>!el.closest('.viz2-graph-scene,.viz2-graph-block-rail'))) for(const attr of ['aria-label','data-ai-tip']){
      const old=element.getAttribute(attr); if(old){const next=localizeText(old);if(next!==old)element.setAttribute(attr,next);}
    }
  }

  function apply(scene, graph, options) {
    const layers = Object.fromEntries(['shape','precision','memory','control'].map(key =>
      [key, scene.dataset['overlay' + key[0].toUpperCase() + key.slice(1)] === 'true']));
    // The approved Pattern renderer changes the node contents only. Keep the
    // original delegated expansion target and routed dimensions intact.
    window.PtoStudioGraphLegendSkin.apply(scene, graph, { layers });
    for (const node of graph.nodes) {
      const element = [...scene.querySelectorAll('[data-pypa-node]')].find(el => el.dataset.pypaNode === node.id);
      if (!element) continue;
      const toggle = element.querySelector('.legend-toggle');
      if (toggle && node.expandable) {
        toggle.dataset.pypaExpandToggle = node.id;
        toggle.textContent = options.expandedStages?.has(node.id) ? '−' : '+';
        toggle.setAttribute('aria-hidden', 'true');
      }
    }
  }
  function semanticRole(node) {
    const data=node.data || node.semantic?.data || node.sourceNode?.data || {};
    const id=String(node.id), label=String(node.title||'');
    const palette=window.VisualSystem.tokens.role;
    if (data.role==='weight') return {key:'weight',color:palette.weight};
    if (data.role==='gradient') return {key:'gradient',color:palette.gradient};
    if (data.role==='optimizer') return {key:'optimizer',color:palette.optimizer};
    if (/sum|max|accum|rescale|context|scores|partial/i.test(id+' '+label)) return {key:'aggregate',color:palette.aggregate};
    if (/aux|metadata|slot_mapping|block_table|seq_lens/i.test(id+' '+label)) return {key:'metadata',color:palette.optimizer};
    return {key:'activation',color:'#80B7F7'};
  }
  function iconFor(node) {
    const label = node.title || '';
    const rules = [['exchange', /all.?gather|all.?to.?all|reduce.?scatter|notify|publish/i], ['norm', /norm/i], ['rope', /rope/i], ['topk', /top.?k|indexer/i], ['compress', /compress/i], ['reshape', /reshape|view|cast/i], ['concat', /concat/i], ['split', /split/i], ['mix', /hc.?pre|hc.?post/i], ['linear', /projection/i]];
    const id = rules.find(([,pattern]) => pattern.test(label))?.[0];
    return window.PtoOpIcons.find(icon => icon.id === id) || null;
  }
  function taskGlyph(id,w,h) {
    // Canonical Task identity, compact representation; capacity stays in the
    // existing segmented encoding. Selection is separate from object identity.
    const source = window.VisualSystem.node('task', 'task-'+id, '', 0, 0);
    const side = Math.min(14, h - 6);
    return `<svg class="ai-task-identity" pointer-events="none" x="4" y="${(h-side)/2}" width="${side}" height="${side}" viewBox="10 12 36 36" preserveAspectRatio="xMidYMid meet" overflow="hidden">${source}</svg>`;
  }

  function operationGlyph(id,label,x,y,w,h,slot,options={}) {
    const shortLabel=label.replace('Context Accumulate','Accumulate');
    const key=options.iconKey||(/QK|PV/.test(label)?'matmul':/Softmax/.test(label)?'softmax':'reduce');
    const icon=window.PtoOpIcons.find(entry=>entry.id===key);
    const node=window.VisualSystem.node('op',id,shortLabel,0,0)
      .replace('width="260"','width="'+w+'"').replace('height="48"','height="34"')
      .replace('rx="24"','rx="17"').replace('x="130"','x="'+(w/2+8)+'"').replace('y="24"','y="17"').replace('font-size="18"','style="font-size:12px"');
    const badge=icon?`<g class="ai-operation-category" ><circle cx="16" cy="17" r="9" fill="#222"/><path transform="translate(10 11) scale(.5)" d="${icon.path}" fill="none" stroke="#eee" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></g>`:'';
    return `<g class="ai-operation-glyph" data-op-category="${key}" pointer-events="none" transform="translate(${x} ${y})">${node}${badge}<circle cx="8" cy="48" r="3" fill="var(--slot-color)"/><text class="ai-operation-slot" x="${w/2}" y="48" text-anchor="middle">${options.metadata||`Slot ${slot}`}</text></g>`;
  }

  window.PtoAIInfraPresentation = Object.freeze({ apply, iconFor, semanticRole, taskGlyph, operationGlyph, localizeText });

  function transport(button, replay=false) {
    const label = replay ? '重播' : button.textContent.trim();
    if (!replay && !['播放','暂停'].includes(label)) return;
    button.classList.add('ai-icon-button');
    button.setAttribute('aria-label',label); button.dataset.aiTip=label;
    button.dataset.playing=String(label==='暂停');
    if (replay) { if (!button.querySelector('svg')) button.innerHTML=window.AIInfraTransportIcons.restart; }
    else { button.setAttribute('aria-pressed',String(label==='暂停')); button.innerHTML=window.AIInfraTransportIcons.playback; }
  }
  function organizeWorkspace() {
    const root=document.querySelector('.viz2:not([hidden])'); if (!root) return;
    const tabs=root.querySelector('.viz2-tabs .tab-control'); if(tabs) tabs.dataset.liquidGlass='control';
    root.querySelectorAll('[data-viz2-scope],[data-pipeline-scope],[data-graph-scope]').forEach(button=>button.parentElement.remove());
    root.querySelectorAll('.viz2-anatomy-card > header h3').forEach(title=>{
      if (title.dataset.aiTaskGlyph) return;
      const label=localizeText(title.textContent.trim());
      let glyph=window.VisualSystem.node('task',label,label,0,0).replace('fill="#9EF04B"','fill="#292929"').replace('fill="#080b05" text-anchor','fill="#e8e8e8" text-anchor');
      title.style.backgroundImage='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 60">'+glyph+'</svg>')+'")';
      title.dataset.aiTaskGlyph='true';
    });
    root.querySelectorAll('#viz2-graph-inter,#viz2-graph-intra').forEach(host=>{
      if(host.querySelector('.ai-semantic-legend')) return;
      const legend=document.createElement('div');legend.className='ai-semantic-legend';legend.setAttribute('aria-label','图元语义色');
      window.PtoPhotoNarrative.html(legend,'<span><i style="--role-color:#80B7F7"></i>Activation / KV Data</span><span><i style="--role-color:#F2C45F"></i>Intermediate / Reduction</span><span><i style="--role-color:#B0B0B0"></i>Metadata</span>');host.append(legend);
    });
    root.querySelectorAll('[data-am-play],[data-p0-play]').forEach(b=>transport(b));
    root.querySelectorAll('[data-am-replay],[data-p0-replay]').forEach(b=>transport(b,true));
    // Reparent only within the owning controller: delegated click handlers,
    // direct listeners and live readouts remain attached to the original nodes.
    root.querySelectorAll('.viz2-am-head').forEach(head=>{
      const owner=head.parentElement, footer=owner.querySelector('.viz2-am-footer'), controls=head.querySelector('.viz2-am-controls');
      if (footer && controls) { controls.setAttribute('role','group'); controls.setAttribute('aria-label','播放与分配'); footer.prepend(controls); }
    });
    for (const panel of root.querySelectorAll('.viz2-canvas:not([hidden])')) {
      if (panel.querySelector('#viz2-graph-intra:not([hidden]) .viz2-instance-graph:not([hidden])') || panel.querySelector('#viz2-pipeline-intra:not([hidden]) .viz2-pipeline-instance:not([hidden])')) {
        const back=panel.querySelector('[data-graph-back],[data-intra-back]');
        if (back && back.parentElement!==panel) { back.classList.add('ai-detail-back'); back.dataset.liquidGlass='control'; panel.prepend(back); }
        continue;
      }
      const footers=[...panel.querySelectorAll('footer')].filter(f=>f.getClientRects().length);
      const footer=footers[0]; if (!footer) continue;
      footer.classList.add('ai-control-bar'); footer.removeAttribute('data-liquid-glass'); footer.setAttribute('aria-label','画布控制栏');
      let dock=footer.querySelector('.ai-operation-dock');
      if(!dock){dock=document.createElement('div');dock.className='ai-operation-dock';dock.setAttribute('role','group');dock.setAttribute('aria-label','操作组件');footer.prepend(dock);}
      dock.dataset.liquidGlass='control';
      const computeToolbar=[...panel.querySelectorAll('[data-compute-toolbar]')].find(n=>n.getClientRects().length);
      if (computeToolbar && !computeToolbar.closest('.viz2-compute') && computeToolbar.parentElement!==dock) dock.prepend(computeToolbar);
      const detail=panel.querySelector('.viz2-compute:not([hidden])');
      const back=[...panel.querySelectorAll('[data-intra-back],[data-anatomy-back],[data-graph-back]')].find(n=>!n.hidden&&(detail||n.getClientRects().length));
      if (back) {
        back.classList.add('ai-detail-back');
        back.dataset.liquidGlass='control';
        const controls = detail?.id === 'viz2-graph-intra' && back.matches('[data-graph-back]')
          ? footer.querySelector('.viz2-graph-footer__controls')
          : null;
        const mount = controls || panel;
        if (back.parentElement !== mount) mount.prepend(back);
      }
      const tasknav=[...panel.querySelectorAll('.viz2-anatomy-task-nav')].find(n=>n.getClientRects().length);
      if (tasknav && tasknav.parentElement!==dock) dock.prepend(tasknav);
      const phase=panel.querySelector('.viz2-phase-toolbar');
      if (phase && phase.parentElement!==dock) dock.prepend(phase);
      footer.querySelectorAll('.kf-pa-map__tools').forEach(tools=>{if(tools.parentElement!==footer)footer.append(tools);tools.dataset.liquidGlass='control';tools.setAttribute('role','group');tools.setAttribute('aria-label','缩放组件');});
      footer.querySelectorAll('.viz2-am-controls,.viz2-graph-footer__controls').forEach(group=>{const mount=detail&&group.matches('.viz2-graph-footer__controls')?footer:dock;if(group.parentElement!==mount)mount.append(group);});
      dock.querySelectorAll('[data-liquid-glass]').forEach(child=>child.removeAttribute('data-liquid-glass'));
      const hideDock=!dock.querySelector('button,select,summary'); if(dock.hidden!==hideDock) dock.hidden=hideDock;
      footer.querySelectorAll('.segmented-control').forEach(group=>{ if (!group.getAttribute('aria-label')) group.setAttribute('aria-label','分配状态'); });
    }
  }
  window.PtoAIInfraWorkspace=Object.freeze({flush:organizeWorkspace});
  let organizing=false;
  function scheduleWorkspace() { if (organizing) return; organizing=true; requestAnimationFrame(()=>{ organizeWorkspace(); organizing=false; }); }
  new MutationObserver(scheduleWorkspace).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  scheduleWorkspace();

  const glassGroups = '.viz2-tabs .tab-control,.segmented-control,.kf-pa-map__tools,.csa-qk-zoom,.csa-qp-footer-tools,.viz2-graph-footer__controls';
  const glassPanels = '.viz2-graph-inspector,.viz2-p0-inspector,.viz2-anatomy-inspector,.csa-qp-inspector,.csa-inspector,.csa-qk-drawer,.viz2-graph-layer-menu__content,.viz2-graph-block-rail';
  function prepare(scope) {
    if (!(scope instanceof Element)) return;
    if (!scope.matches('.viz2,.csa-explorer') && !scope.closest('.viz2,.csa-explorer')) {
      scope.querySelectorAll('.viz2,.csa-explorer').forEach(prepare); return;
    }
    for (const [selector,preset] of [[glassGroups,'control'],[glassPanels,'panel']]) {
      const elements = [...scope.querySelectorAll(selector)];
      if (scope.matches(selector)) elements.push(scope);
      for (const element of elements) {
        // Nested refraction would sample the same pixels twice.
        if (!element.parentElement?.closest('[data-liquid-glass]') && element.dataset.liquidGlass !== preset)
          element.dataset.liquidGlass = preset;
      }
    }
    const titled = [...scope.querySelectorAll('[title]')];
    if (scope.hasAttribute('title')) titled.push(scope);
    for (const element of titled) {
      element.dataset.aiTip = element.getAttribute('title');
      element.removeAttribute('title');
    }
    const named = [...scope.querySelectorAll('[data-viz2-graph-layer],[data-qp-zoom],[data-qp-map-zoom],[data-qp-fit],[data-qp-map-fit]')];
    for (const element of named) {
      const zoom = element.dataset.qpZoom ?? element.dataset.qpMapZoom;
      element.setAttribute('aria-label', zoom != null ? (Number(zoom) < 1 ? '缩小' : '放大') : element.textContent.trim());
    }
  }
  prepare(document.body);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') prepare(record.target);
      else for (const node of record.addedNodes) prepare(node);
    }
  });
  observer.observe(document.body, { childList:true, subtree:true, attributes:true, attributeFilter:['title'] });

  // Chrome uses one shared tooltip, including keyboard focus. Objects that
  // already own a domain tooltip keep that richer preview on pointer hover.
  const tooltip = document.createElement('div'); tooltip.className = 'ai-tooltip';
  tooltip.id = 'ai-ui-tooltip'; tooltip.role = 'tooltip'; tooltip.hidden = true;
  document.body.append(tooltip);
  let described = null;
  function hide() {
    tooltip.hidden = true;
    if (described) {
      const ids = (described.getAttribute('aria-describedby') || '').split(' ').filter(id => id && id !== tooltip.id);
      if (ids.length) described.setAttribute('aria-describedby', ids.join(' '));
      else described.removeAttribute('aria-describedby');
    }
    described = null;
  }
  document.addEventListener('toggle',event=>{if(event.target.matches?.('.viz2-graph-layer-menu')&&event.target.open)hide();},true);
  function show(event) {
    const selector = 'button,summary,select,input,[role="button"],[role="checkbox"]';
    const target = event.target.closest(event.type === 'focusin' ? selector + ',[tabindex][aria-label]' : selector);
    if (!target || target === described) return;
    if(target.matches('.viz2-graph-layer-menu[open] > summary,.operator-switcher[open] > summary')){hide();return;}
    if (document.body.classList.contains('csa-visual') && target.closest('.viz2-tabs,.viz2-header,.csa-t2-strip,.csa-ctx-popover,.csa-rank-popover,.csa-t2-more-popover')) { hide(); return; }
    if (!target.closest('.viz2,.csa-explorer')) return;
    hide();
    // The full-canvas region already has an accessible label. Its focus tooltip
    // would be pinned over the host navigation in the embedded story.
    const root = document.documentElement.dataset;
    if (root.storyUi === 'v2-redesign' && root.csaEmbed === '1' && target.matches('.viz2-instance-viewport')) return;
    if (root.storyUi === 'v2-redesign' && target.closest('.csa-qp-item-picker,.story-zoom,.csa-qp-instance [data-csa-pi-uid]')) return;
    const domainObject = target.closest('.kf-pa-map__viewport,.viz2-graph-viewport,.viz2-anatomy-svg,.viz2-intra-svg,.viz2-pipeline-viewport,.csa-qk-canvas-viewport,.csa-qp-stage,.csa-qp-map-viewport,.csa-cp-strip,.csa-rt-shell,[data-tensor-tile]');
    if (domainObject) return;
    const label = target.textContent.trim() || target.getAttribute('aria-label') || '';
    const layerHelp = {
      data:'显示或隐藏算子之间的张量节点，例如 Q/K/V、得分和概率；隐藏后保留算子及其依赖关系',
      shape:'在张量节点上显示源码声明的维度与有效范围',
      precision:'显示张量和算子输出的数据类型，例如 BF16、FP32',
      memory:'显示数据存储位置及算子所属的 AIC／AIV 执行单元',
      control:'显示状态传递、循环控制等非张量依赖',
      execution:'用堆叠和次数标记显示静态执行次数，不代表耗时',
      sync:'显示计算与搬运之间的同步关系'
    };
    const purpose = target.matches('[data-viz2-graph-layer]') ? layerHelp[target.dataset.viz2GraphLayer]
      : target.matches('.viz2-graph-layer-menu > summary') ? '选择要显示的形状、精度、存储、控制、执行次数和同步信息'
      : target.matches('[data-am-state="generation"]') ? '按 Batch 行与 KV Head 列查看 Task；每个 Task 包含 5 个 Q Head'
      : target.matches('[data-am-state="assignment"]') ? '将同一批 Task 按 Task ID % 24 重排，查看它们归属的执行 Block'
      : target.matches('[data-am-replay]') ? '从任务矩阵开始，重新播放一次分配过程'
      : target.matches('[data-am-play]') ? (label === '暂停' ? '暂停当前分配动画，保留当前位置' : '播放一次任务分配过程')
      : target.matches('[data-am-fit]') ? '恢复默认缩放与位置，显示完整任务布局'
      : target.matches('[data-am-zoom]') ? (Number(target.dataset.amZoom) < 1 ? '缩小布局，查看更多 Task' : '放大布局，查看方格细节')
      : target.matches('[data-am-state]') ? '' : null;
    const helpByLabel = {'Assignment':'查看 Task 生成及其到执行 Block 的映射','Pipeline':'查看各 Block 内任务的流水线与依赖','Graph':'查看计算节点、数据流及源码关联','Phase0':'查看准备阶段的任务分配','Attention+Output':'查看注意力与输出阶段的任务分配','图元':'展开所选 Task 的 Q Head、Stack 和 Page 结构说明'};
    const text = purpose || helpByLabel[label] || Object.entries(helpByLabel).find(([key])=>localizeText(key)===label)?.[1] || target.dataset.aiTip || target.getAttribute('aria-label') || label;
    if (!text) return;
    described = target;
    const previous = target.getAttribute('aria-describedby');
    if (!text || localizeText(text).trim() === localizeText(label).trim()) return;
    target.setAttribute('aria-describedby', [previous,tooltip.id].filter(Boolean).join(' '));
    tooltip.textContent = text; tooltip.hidden = false;
    // A modal dialog is in the top layer; its tooltip must share that layer.
    (target.closest('dialog') || document.body).append(tooltip);
    const box = target.getBoundingClientRect(), tip = tooltip.getBoundingClientRect();
    tooltip.style.left = Math.max(8,Math.min(innerWidth-tip.width-8,box.left+(box.width-tip.width)/2))+'px';
    tooltip.style.top = (box.bottom+tip.height+16<innerHeight?box.bottom+8:Math.max(8,box.top-tip.height-8))+'px';
  }
  document.addEventListener('pointerover',show);
  document.addEventListener('focusin',show);
  document.addEventListener('pointerout',event => { if (!event.relatedTarget || !described?.contains(event.relatedTarget)) hide(); });
  document.addEventListener('focusout',hide);
  document.addEventListener('pointerdown',hide,true);
  document.addEventListener('keydown',event => { if (event.key === 'Escape') hide(); });
// Localize only changed subtrees, once per frame; never rescan hidden views on hover.
(function(){
 let frame=0;const dirty=new Set();
 const add=node=>{const element=node instanceof Element?node:node.parentElement;if(element?.closest('.viz2,.ai-tooltip'))dirty.add(element);};
 const refresh=()=>{frame=0;const scopes=[...dirty];dirty.clear();for(const scope of scopes)if(scope.isConnected&&!scopes.some(other=>other!==scope&&other.contains(scope)))localizeUI(scope);};
 new MutationObserver(records=>{for(const record of records){if(record.type==='characterData')add(record.target);else for(const node of record.addedNodes)add(node);}if(dirty.size&&!frame)frame=requestAnimationFrame(refresh);}).observe(document.body,{subtree:true,childList:true,characterData:true});
 document.querySelectorAll('.viz2,.ai-tooltip').forEach(add);if(dirty.size)frame=requestAnimationFrame(refresh);
})();

})();

if (document.body.classList.contains('ai-extracted')) { window.addEventListener('load', () => document.querySelector('[data-visualization2-open]')?.click()); }

