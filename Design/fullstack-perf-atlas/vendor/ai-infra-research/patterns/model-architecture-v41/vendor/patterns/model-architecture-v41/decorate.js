(function(global){
  const opCategories = new Map([
    ['activation', ['Clamp / SwiGLU', 'SwiGLU MLP']],
    ['attention', ['Sparse Shared-KV Attention', 'QKV / 2D RoPE / SDPA']],
    ['concat', ['Merge Image Embeddings', 'Target Hidden Concat']],
    ['conv', ['Patch Projection']],
    ['embedding', ['Compressed Token Map', 'Token Embedding', 'N-gram Lookup / Dequantize', 'Shared Embedding / HC Expand']],
    ['expand', ['Expand HC Streams']],
    ['gate', ['Normalized Signed-sqrt Gate', 'Route Weight']],
    ['linear', ['Confidence Projection', 'Down Projection', 'Gate / Up Projection',
      'Grouped Low-rank Projection', 'Key / Value Projection', 'KV Projection', 'LM Head',
      'Linear', 'Linear / GELU', 'Linear / SqrtSoftplus', 'Main Projection / RMSNorm',
      'Output Projection / TP Reduce', 'Q LoRA Projection', 'Q Projection / RoPE',
      'Shared KV Projection', 'Shared LM Head']],
    ['matmul', ['Query–Index Score']],
    ['mix', ['Final HC Pre', 'HC Mixes / Sinkhorn', 'HC Pre', 'Initial Draft Pre Mix', 'Initial Pre Mix']],
    ['norm', ['Final RMSNorm', 'KV RMSNorm', 'Latent RMSNorm', 'Normalize / Scale', 'Q RMSNorm', 'RMSNorm', 'Vision RMSNorm']],
    ['reduce', ['Expert Sum / EP Reduce', 'Mean Across HC Streams', 'ReLU / Weight / TP Reduce']],
    ['reshape', ['Pad / Spatial Unfold', 'Resize / Patchify']],
    ['rope', ['Compressed RoPE / FP4', 'Index K / Norm / RoPE / FP4', 'Indexer Q / RoPE / FP4',
      'Inverse RoPE', 'KV RoPE / FP8', 'Main-context KV / RoPE / FP8']],
    ['sample', ['Markov Bias / Autoregressive Sample', 'Sample Token']],
    ['softmax', ['Softmax Gated Pool']],
    ['topk', ['Candidate Block Selection', 'Candidate Filter', 'Top-K / Position Sort', 'Top-K Experts']],
  ].flatMap(([category, names]) => names.map(name => [name, category])));

  const kvCacheNames = new Set(['Window KV Cache', 'Shared Compressed KV']);
  const categoryOf = node => node.presentation?.opCategory || opCategories.get(node.operationName);

  function decorateReportGraph(host, graph) {
    const svg = host.localName === 'g' ? host : host.querySelector('svg');
    if (!svg) return;
    graph.clusters.forEach(cluster => {
      const el = host.querySelector(`[data-cluster-id="${CSS.escape(cluster.id)}"]`);
      if (el) {
        el.dataset.reportFoldable = String(cluster.collapsible !== false);
        let depth = 0, parent = cluster.parent;
        while (parent) { depth++; parent = graph.clusters.find(c => c.id === parent)?.parent; }
        el.dataset.reportDepth = String(depth % 2);
      }
    });
    const ns = 'http://www.w3.org/2000/svg';
    const make = (tag, attrs) => { const el = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k,v]) => el.setAttribute(k,v)); return el; };
    graph.nodes.forEach(node => {
      const el = host.querySelector(`[data-node-id="${CSS.escape(node.id)}"]`);
      if (!el) return;
      const isParameter = node.kind === 'parameter';
      const isValue = ['state','tensor','buffer','input','output'].includes(node.kind);
      el.dataset.reportKind = isParameter ? 'parameter' : isValue ? 'value' : 'compute';
      if (node.role === 'residual-annotation') {
        el.dataset.reportKind = 'annotation';
        el.querySelectorAll('rect, text').forEach(child => child.remove());
        const label = make('text', { x: -18, y: 0, transform: 'rotate(-90 -18 0)',
          class: 'v4-report-residual-label', 'text-anchor': 'middle', 'dominant-baseline': 'middle' });
        label.textContent = 'Mix B · 4→4';
        el.appendChild(label);
      }
      const rect = el.querySelector(':scope > rect');
      if (!rect) return;
      const [x, y, width, height] = ['x', 'y', 'width', 'height'].map(key => Number(rect.getAttribute(key)));
      const graphic = make('g', {class:'v41-formal-glyph', transform:`translate(${x} ${y})`, 'pointer-events':'none'});
      if (node.residualVariant) {
        graphic.innerHTML = global.PtoOpGlyph.renderResidual({
          variant: node.residualVariant, cx: width / 2, cy: height / 2, diameter: height,
        });
        if (node.presentation?.caption) {
          const caption = make('text',{x:width+12,y:height/2+5,fill:'var(--foreground-secondary)','font-size':16});
          caption.textContent = node.presentation.caption;
          graphic.append(caption);
        }
      } else if (['expert-bank','shared-expert'].includes(node.presentation?.glyph)) {
        const bank = node.presentation.glyph === 'expert-bank';
        const {count,topk} = node.presentation;
        const cardWidth = 38, top = (height-cardWidth*91/71)/2;
        graphic.innerHTML = bank
          ? expertGlyph(0,30,top,cardWidth) + expertGlyph(1,74,top,cardWidth)
            + expertGlyph(count-1,149,top,cardWidth)
          : expertGlyph('shared',width/2-54,top,cardWidth,'S');
        const text = (x, value) => {
          const label = make('text',{x,y:height/2,'dominant-baseline':'middle',fill:'var(--foreground)','font-size':18});
          label.textContent = value;
          graphic.append(label);
        };
        if (bank) text(105,'…');
        text(bank ? 185 : width/2-22, bank ? topk+' / '+count+' 路由专家' : '共享专家');
      } else if (node.presentation?.glyph === 'residual-tensor') {
        global.PtoInferenceValueGlyph.append(graphic,{variant:'tensor',id:node.id,width,height,
          label:node.tensorName + ' · ' + node.tensorDetail, color:'#8bd7fc'});
      } else if (isValue || isParameter) {
        const kv = node.stateType === 'cache' && (node.presentation?.glyph === 'kv-cache' || kvCacheNames.has(node.operationName));
        graphic.innerHTML = global.PtoTensorRoleGlyph.render({
          variant: kv ? 'kv-cache' : 'tensor',
          id: node.id, label: node.tensorName || node.label, metadata: node.tensorDetail || '',
          color: kv ? '#AED3F8' : isParameter ? '#BCA0F3' : '#B1EF6B', width, height,
        });
      } else if (node.kind === 'op' || (node.kind === 'module' && node.presentation?.opCategory && node.id.startsWith('flash/'))) {
        const category = categoryOf(node);
        if (!category) {
          el.dataset.glyphResolution = 'unresolved';
          return;
        }
        graphic.innerHTML = global.PtoOpGlyph.render({id:node.id, category, label:node.label, width, height});
      } else {
        return;
      }
      const embedded=graphic.querySelector('svg');
      if(embedded){
        embedded.setAttribute('width',width);
        embedded.setAttribute('height',height);
        const outline=embedded.querySelector('.ai-role-outline');
        if(outline)embedded.style.setProperty('--data-role',outline.getAttribute('stroke'));
      }
      rect.style.opacity = '0';
      el.querySelectorAll(':scope > text').forEach(text => text.remove());
      rect.after(graphic);
    });
    graph.edges.forEach(edge => {
      const lane = edge.streamIndex === undefined ? '' : `[data-stream="${edge.streamIndex}"]`;
      const el = host.querySelector(`${lane}[data-source="${CSS.escape(edge.source)}"][data-target="${CSS.escape(edge.target)}"]`);
      if (el) {
        el.dataset.reportFlow = edge.semanticEdgeType === 'parameter' ? 'parameter' : 'activation';
        if (edge.temporalCarry) el.dataset.temporalCarry = edge.temporalCarry;
        const residual = edge.semanticEdgeType === 'residual' ? {id:edge.id} : null;
        el.dataset.reportResidual = String(Boolean(residual));
        if (edge.streamIndex !== undefined) {
          el.classList.add('pto-dv4-mhc-bundle-line');
          el.removeAttribute('marker-end');
          el.dataset.residualGroup = edge.source + '>' + edge.target;
        } else if (residual) el.dataset.residualGroup = residual.id;
        if (graph.nodes.find(n => n.id === edge.target)?.role === 'residual-annotation') el.removeAttribute('marker-end');
      }
    });
    const visibleNodes = [...svg.querySelectorAll('.pto-model-graphviz-node[data-node-id]')];
    const visibleEdges = [...svg.querySelectorAll('.pto-model-graphviz-edge[data-source][data-target]')];
    const clearHover = () => svg.querySelectorAll('.is-flow-hover').forEach(el => el.classList.remove('is-flow-hover'));
    const highlight = (nodeId, hoveredEdge) => {
      clearHover();
      const ids = new Set(nodeId ? [nodeId] : []);
      visibleEdges.forEach(edge => {
        if (edge === hoveredEdge || (nodeId && [edge.dataset.source,edge.dataset.target].includes(nodeId))) {
          edge.classList.add('is-flow-hover');
          ids.add(edge.dataset.source); ids.add(edge.dataset.target);
        }
      });
      // Both segments around the Mix B annotation are one visual residual path.
      const residualGroups = new Set(visibleEdges.filter(edge => edge.classList.contains('is-flow-hover') && edge.dataset.residualGroup).map(edge => edge.dataset.residualGroup));
      visibleEdges.forEach(edge => {
        if (!residualGroups.has(edge.dataset.residualGroup)) return;
        edge.classList.add('is-flow-hover');
        ids.add(edge.dataset.source); ids.add(edge.dataset.target);
      });
      visibleNodes.forEach(node => node.classList.toggle('is-flow-hover',ids.has(node.dataset.nodeId)));
    };
    visibleNodes.forEach(node => {
      node.addEventListener('pointerenter', () => highlight(node.dataset.nodeId));
      node.addEventListener('pointerleave', clearHover);
    });
    visibleEdges.forEach(edge => {
      // A wider transparent stroke makes thin connectors easy to point at.
      const hit = make('path', {d:edge.getAttribute('d'),class:'v4-flow-hit',fill:'none',stroke:'transparent',
        'stroke-width':12,'vector-effect':'non-scaling-stroke','pointer-events':'stroke'});
      edge.before(hit);
      for (const target of [hit,edge]) {
        target.addEventListener('pointerenter', () => highlight(null,edge));
        target.addEventListener('pointerleave', clearHover);
      }
    });

  }

global.PtoV41Decorate=decorateReportGraph;
global.PtoV41Decorate.categoryOf=categoryOf;
})(window);
