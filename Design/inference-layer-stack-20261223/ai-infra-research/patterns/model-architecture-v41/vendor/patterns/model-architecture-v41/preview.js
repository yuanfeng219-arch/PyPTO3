(async function(){
'use strict';
const $=id=>document.getElementById(id),root=$('graph'),viewport=$('viewport'),canvas=$('canvas');
const params = new URLSearchParams(location.search);
const modelKey = params.get('model');
const model = PtoArchitectureModels[Object.hasOwn(PtoArchitectureModels,modelKey)?modelKey:'v41'];
const guideEnabled = model.id === 'v41' && params.get('guide') === 'architecture';
const flashGuide = model.id === 'v4flash';
if (guideEnabled || flashGuide) {
  if (guideEnabled) root.classList.add('v41-guide-graph');
  const assets = flashGuide ? [
    'training-graph/expert-glyph.js?v=flash-experts',
    '../reports/llm-compute/diagram-legend-library/inference-value-glyph.css',
    '../reports/llm-compute/diagram-legend-library/inference-value-glyph.js',
    'deepseek-v41-walkthrough/op-styles.js',
    'model-architecture-v41/vendor/patterns/model-architecture-v41/flash-sources.js',
    'training-graph/playback-track.js', 'training-graph/model-switcher.css?v=model-links', 'training-graph/model-switcher.js?v=model-links-2',
    'deepseek-v41-walkthrough/guide.css', 'deepseek-v41-walkthrough/guide.js?v=visual-input'
  ] : ['../reports/llm-compute/diagram-legend-library/inference-value-glyph.css', '../reports/llm-compute/diagram-legend-library/inference-value-glyph.js', 'training-graph/playback-track.js', 'training-graph/model-switcher.css?v=model-links', 'training-graph/model-switcher.js?v=model-links-2', 'deepseek-v41-walkthrough/guide.css',
    'training-graph/graph-layout.js', 'training-graph/graph-renderer.js', 'training-graph/expert-glyph.js',
    'npu-memory-atlas/variants/index_comm/approved-glyphs.js',
    'npu-memory-atlas/variants/index_training/expert-layout.js',
    'model-architecture-v4/vendor/patterns/model-architecture-training-sidecar/pattern.dv4.js',
    'deepseek-v41-walkthrough/atlas-moe-source.js', 'deepseek-v41-walkthrough/atlas-moe.js',
    'deepseek-v41-walkthrough/cache-scenes.css','deepseek-v41-walkthrough/cache-scenes.js','deepseek-v41-walkthrough/cache-controls.js',
    'deepseek-v41-walkthrough/architecture-details.js', 'deepseek-v41-walkthrough/op-styles.js', 'deepseek-v41-walkthrough/progression.js?v=visual-input', 'deepseek-v41-walkthrough/scene-renderer.js', 'deepseek-v41-walkthrough/stages.js?v=visual-input', 'deepseek-v41-walkthrough/guide.js?v=visual-input'];
  for (const path of assets) await new Promise((resolve,reject) => {
    const css = path.split('?')[0].endsWith('.css');
    const tag = document.createElement(css ? 'link' : 'script');
    if (css) { tag.rel='stylesheet'; tag.href='../../../../'+path; }
    else tag.src='../../../../'+path;
    tag.onload=resolve;
    tag.onerror=()=>reject(new Error('缺少讲解资源 '+path));
    document.head.append(tag);
  });
}
const projection = PtoArchitectureProjection;
const {graph:data,sources} = await loadModelAsset(model.id);
const selectionPrompt = $('selection').textContent;
const escape=s=>String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function loadModelAsset(id) {
  return new Promise((resolve, reject) => {
    const catalog = $('model-data-assets').content;
    const entry = [...catalog.querySelectorAll('[data-model]')].find(item => item.dataset.model === id);
    if (!entry) { reject(new Error('缺少模型资产 '+id)); return; }
    const script = document.createElement('script');
    script.src = entry.getAttribute('src');
    script.onload = () => {
      const asset = window[entry.dataset.bundle];
      if (asset?.graph && asset.sources) resolve(asset);
      else reject(new Error('模型资产无效 '+id));
    };
    script.onerror = () => reject(new Error('无法载入模型资产 '+id));
    document.head.append(script);
  });
}
const {map,parents}=projection.index(data);
const layers=data.metadata.layerIds.map(id => Number(String(id).split('/').at(-1)));
const requestedLayer = params.has('layer') ? Number(params.get('layer')) : data.metadata.defaultLayer;
const layer = layers.includes(requestedLayer) ? requestedLayer : data.metadata.defaultLayer;
const level = ['l0','l1','l2'].includes(params.get('level')) ? params.get('level') : 'l0';
const initialOpen = i => projection.defaults(data,i,state.level,model);
const selectedLayerId = () => model.layerId(state.layer);
const currentScopes = () => model.scopes.filter(scope => !scope.layers || scope.layers.includes(state.layer));
function setScopeOptions() {
  $('scope').replaceChildren(new Option('当前层','layer'),
    ...currentScopes().map(scope => new Option(scope.label,scope.id)));
}
const isOverview = level==='l0' && model.fitOnOpen==='overview' && params.get('view')!=='layer';
const state={layer,level,open:projection.defaults(data,layer,level,model),theme:params.get('theme')==='light'?'light':'dark',zoom:1,x:0,y:0,selected:null,infoLayers:PtoV41InformationLayers.normalize((params.get('infoLayers')??params.get('infoLayer')??(guideEnabled?'':'shape,precision,storage,control,count,sync')).split(','))};
if (isOverview) state.open.delete(model.backbone);
let atlasLayer=Number(params.get('atlasLayer') ?? 24);
if (!layers.includes(atlasLayer)) atlasLayer=24;
let draftTour;
let flashFocus;
let graph,drag=null,suppress=false,guide,guideView,cacheControls;
const layerCapabilities=PtoV41InformationLayers.capabilities(data);
state.infoLayers=state.infoLayers.filter(key=>layerCapabilities[key]);
document.querySelectorAll('[data-info-layer]').forEach(button=>{
  const key=button.dataset.infoLayer;
  button.disabled=!layerCapabilities[key];
  button.dataset.controlTip=layerCapabilities[key]?PtoV41InformationLayers.names[key]:'当前模型资产未绑定'+PtoV41InformationLayers.names[key];
});
document.title=model.title+' · 模型架构';
document.querySelector('.v41-identity h1').textContent=model.title;
document.querySelector('.v41-identity .version').textContent=model.version;
viewport.setAttribute('aria-label',model.title+' 架构画布，可拖拽移动和滚轮缩放');
$('layer').replaceChildren(...layers.map(i=>new Option(model.layerOption(i,data),String(i))));
$('layer').value=String(layer);
setScopeOptions();
$('source-files').replaceChildren(...data.sources.map(item=>new Option(item.path,item.path)));
if (model.legend) {
  const legend=$('legend');
  [...legend.children].slice(5).forEach(child=>child.remove());
  legend.firstElementChild.textContent=model.title+' · 源码架构';
  if (model.residualLegend) legend.children[4].textContent=model.residualLegend;
  for (const line of model.legend) {
    const p=document.createElement('p');
    p.textContent=line;
    legend.append(p);
  }
  const link=document.createElement('a');
  link.href=model.validationHref;
  link.target='_blank';
  link.rel='noopener';
  link.textContent='解析与验证记录 ↗';
  legend.append(link);
}
function transform(){$('zoom-status').textContent=Math.round(state.zoom*100)+'%';canvas.style.transform=`translate(${state.x}px,${state.y}px) scale(${state.zoom})`;}
function box(id){const n=graph.nodes.find(n=>n.id===id);if(n)return {x:n.x-n.width/2,y:n.y-n.height/2,width:n.width,height:n.height};return graph.clusters.find(c=>c.id===id);}
function fit(id, contain = false) {
  if (model.fitLayerHeight && id === selectedLayerId() && state.level === 'l0') contain = true;
  let bounds = Array.isArray(id) ? boundsFor(id) : id ? box(id) : {x: 0, y: 0, width: graph.width, height: graph.height};
  if (!bounds) return;
  if (id === selectedLayerId()) {
    const context = graph.nodes.filter(node => node.id.startsWith('view/reference/'));
    const left = Math.min(bounds.x, ...context.map(node => node.x - node.width / 2));
    const right = Math.max(bounds.x + bounds.width, ...context.map(node => node.x + node.width / 2));
    bounds = {...bounds, x: left, width: right - left};
  }
  const {width, height} = viewport.getBoundingClientRect();
  const style = getComputedStyle(viewport);
  const top = parseFloat(style.getPropertyValue('--v41-safe-top'));
  const bottom = parseFloat(style.getPropertyValue('--v41-safe-bottom'));
  const gutter = 2 * parseFloat(style.getPropertyValue('--v41-inset'));
  const aside = guideView || flashGuide ? parseFloat(style.getPropertyValue('--guide-aside')) || 0 : 0;
  const safeHeight = Math.max(1, height - top - bottom);
  state.zoom = Math.min(.85, Math.max(1, width - gutter - aside) / bounds.width,
    id && !contain ? Infinity : safeHeight / bounds.height);
  state.x = (width + aside - bounds.width * state.zoom) / 2 - bounds.x * state.zoom;
  state.y = top + (id && !contain ? 0 : (safeHeight - bounds.height * state.zoom) / 2) - bounds.y * state.zoom;
  transform();
}
function boundsFor(ids) {
  const boxes = ids.map(box).filter(Boolean);
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map(b => b.x));
  const top = Math.min(...boxes.map(b => b.y));
  const right = Math.max(...boxes.map(b => b.x + b.width));
  const bottom = Math.max(...boxes.map(b => b.y + b.height));
  return {x:left-48, y:top-36, width:right-left+96, height:bottom-top+72};
}
function sync(){document.querySelectorAll('[data-info-layer]').forEach(b=>{const on=state.infoLayers.includes(b.dataset.infoLayer);b.checked=on;b.setAttribute('aria-checked',String(on));b.classList.toggle('is-on',on);});document.documentElement.dataset.theme=state.theme;const nextThemeLabel=state.theme==='dark'?'切换浅色模式':'切换深色模式';$('theme').dataset.controlTip=nextThemeLabel;$('theme').setAttribute('aria-label',nextThemeLabel);document.querySelectorAll('[data-level]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.level===state.level)));const p=new URLSearchParams({level:state.level,layer:String(state.layer),theme:state.theme,infoLayers:state.infoLayers.join(',')});if (model.id !== 'v41') p.set('model',model.id);if(model.fitOnOpen==='overview'&&state.level==='l0'&&state.open.has(model.backbone))p.set('view','layer');try { history.replaceState(null,'','?'+p); } catch (error) { if (location.protocol !== 'file:' || error.name !== 'SecurityError') throw error; }$('summary').textContent=model.summary(data,state.layer);}
function render(transition = false){
 graph=guideView ? DeepSeekProgression.build(data,{map,parents},guideView) : projection.project(data,state,model);
 canvas.style.width=graph.width+'px';canvas.style.height=graph.height+'px';
 if (state.selected && !box(state.selected)) {
   state.selected=null;
   $('inspector').hidden=true;
 }
 if (!state.selected) $('selection').textContent=selectionPrompt;
 if (guideView) {
   DeepSeekSceneRenderer.draw(canvas,graph,guideView,state,data,id=>{
     state.selected=id; render(); inspect(id);
   },transition,(svg,scene)=>{
     FlashCacheScenes.decorate(svg,scene);
     FlashArchitectureDetails.decorate(svg,scene,atlasLayer);
     FlashOpStyles.apply(svg);
   });
   cacheControls.afterDraw(guideView);
 } else {
 PtoModelGraphvizPattern.render(canvas,graph,{width:graph.width,height:graph.height,ariaLabel:model.title+' 全模型架构',autoFit:false,initialTransform:{tx:0,ty:0,zoom:1},reportOverlays:false,metricOverlays:false,performanceHeatmap:{enabled:false},colormap:PtoModelGraphvizPattern.modelArchitectureColormap(graph,{theme:state.theme}),interaction:{panZoom:false,selectable:true,selectableClusters:true},selectable:true,selectableClusters:true,activeNodeId:state.selected,edgeRouting:'orthogonal',edgeCornerRadius:12,edgeMarkerSize:6,onToggle({nodeId}){const before=box(nodeId);if(state.open.has(nodeId))state.open.delete(nodeId);else state.open.add(nodeId);render();const after=box(nodeId);if(before&&after){state.x+=(before.x+before.width/2-after.x-after.width/2)*state.zoom;state.y+=(before.y-after.y)*state.zoom;transform();}},onSelect(s){if(!s.nodeId||!['graph','cluster','keyboard'].includes(s.source))return;state.selected=s.nodeId;inspect(s.nodeId);}});
 PtoV41Decorate(canvas,graph);
 if (flashGuide) FlashOpStyles.apply(canvas);
 PtoV41InformationLayers.decorate(canvas,graph,data,state.infoLayers);
 const svg=canvas.querySelector('svg');for(const e of graph.edges.filter(e=>e.residualLabel)){const t=document.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('class','v4-report-residual-label');t.setAttribute('transform',`translate(${e.residualLabel.x} ${e.residualLabel.y}) rotate(-90)`);t.setAttribute('text-anchor','middle');t.setAttribute('pointer-events','none');t.textContent=e.residualLabel.text;svg.append(t);}
 }
 transform();sync();$('loading').hidden=true;
 if (guide) {
   const locationParams = new URLSearchParams(location.search);
   locationParams.set('guide','architecture');
   locationParams.set('step',String(guide.state.step+1));
   locationParams.set('choice',String(guide.state.choice));
   locationParams.set('phase',guide.state.mode);
   if(guideView?.overview)locationParams.set('atlasLayer',atlasLayer);
   if(guideView?.lens && FlashCacheScenes.available(guideView).length){
     locationParams.set('part',guideView.lens);
     if(guideView.lensOption)locationParams.set('variant',guideView.lensOption);
   }
   for(const [key,value] of [['attnLayer',guideView?.attentionLayer],['kvLayer',guideView?.cacheLayer]]) {
     if(value !== undefined && value !== 24) locationParams.set(key,String(value));
   }
   try { history.replaceState(null,'','?'+locationParams); }
   catch (error) { if (location.protocol !== 'file:' || error.name !== 'SecurityError') throw error; }
 }
}
function showSource(path, from = 1, to = 1) {
  const code = $('source-code');
  $('source-files').value = path;
  $('source-location').textContent = `${path} · ${from}–${to}`;
  try {
    if (!Object.hasOwn(sources,path)) throw new Error(path);
    code.innerHTML = sources[path].split('\n').map((line, i) =>
      `<span class="${i + 1 >= from && i + 1 <= to ? 'source-active' : ''}" data-line="${i + 1}">${String(i + 1).padStart(4, ' ')}  ${escape(line)}</span>`
    ).join('');
    const first = code.querySelector(`[data-line="${from}"]`);
    if (first) code.scrollTop = first.offsetTop - code.offsetTop - 24;
  } catch (error) {
    code.textContent = `源码载入失败：${path}`;
    console.error(error);
  }
}
function showInspector(id){const n=map.get(id)||graph.nodes.find(n=>n.id===id)||graph.clusters.find(n=>n.id===id);if(!n)return;$('selection').textContent=n.label+' · '+(n.sourceRefs?.[0]?.symbol||id);setLegend(false);$('inspector').hidden=false;$('inspector-title').textContent=n.displayLabel||n.label;const links=data.edges.filter(e=>e.source===id||e.target===id);$('details').innerHTML=`<p>${escape(n.kind)} · ${escape(n.id)}</p><dl>${Object.entries(n.attrs||{}).map(([k,v])=>`<dt>${escape(k)}</dt><dd>${escape(typeof v==='object'?JSON.stringify(v):v)}</dd>`).join('')}</dl>${n.sourceRefs.map((r,i)=>`<button class="btn btn-ghost btn-sm" data-ref="${i}">${escape(r.symbol)} · ${r.line_start}–${r.line_end} ↗</button>`).join('')}<details><summary>输入 / 输出张量（${links.length}）</summary>${links.map(e=>`<p>${e.source===id?'→':'←'} ${escape(e.tensor.name)} · ${escape(e.tensor.shape)}<br>${escape(e.semanticEdgeType)} · ${escape((map.get(e.source===id?e.target:e.source)||{}).label||'')}</p>`).join('')}</details>`;$('details').insertAdjacentHTML('afterbegin',PtoV41InformationLayers.details(n,data,state.infoLayers));$('details').querySelectorAll('[data-ref]').forEach(b=>b.onclick=()=>{const r=n.sourceRefs[Number(b.dataset.ref)];showSource(r.path.replace(/^sources\//,''),r.line_start,r.line_end);});$('details').querySelectorAll('[data-evidence-path]').forEach(b=>b.onclick=()=>showSource(b.dataset.evidencePath.replace(/^sources\//,''),Number(b.dataset.evidenceFrom),Number(b.dataset.evidenceTo)));const r=n.sourceRefs[0];if(r)showSource(r.path.replace(/^sources\//,''),r.line_start,r.line_end);}
function inspect(id) {
  guide?.stop();
  showInspector(id);
  if(guideView?.step===3 && !guideView.overview && /\/attn\/(shared_kv|cache)$/.test(id)){
    const open=document.createElement('button');
    open.className='deepseek-guide-pill';open.textContent='前缀复用';open.dataset.controlTip='跟随此缓存查看存储与跨请求复用';
    open.onclick=()=>cacheControls.openPrefix();$('details').prepend(open);
  }
  if(guideView && id.endsWith('/mixes') && graph.nodes.some(n=>n.id===id)) {
    const attention=id.endsWith('/attention/mixes');
    const next=attention?'L24 FFN':'L25 Attention';
    $('inspector-title').textContent='HC Mixes / Sinkhorn';
    const info=document.createElement('p');
    info.textContent='当前子层的 HC Post 用 post（4 个权重）分配子层输出，用 comb（4×4 矩阵）混合原有四路残差。Sinkhorn 对 comb 做行、列归一化。另有 4 个 pre 权重传给 '+next+' 的 HC Pre，将四路读成一路。';
    $('details').prepend(info);
  }
  if (!guideView?.trace) return;
      const reference = graph.edges.find(edge=>edge.target===id && edge.crossLayer && edge.semanticEdgeType==='state');
      if (reference) {
        const source = document.createElement('button');
        source.className='btn btn-ghost btn-sm';
        source.type='button';
        const prior = graph.nodes.find(node=>node.id===reference.source);
        source.textContent=(prior.displayLabel || '来自 L'+prior.canonical.split('/')[2]+' · '+prior.label)+' ↗';
        source.onclick=()=>{ state.selected=prior.id; render(); inspect(prior.id); };
        $('details').prepend(source);
      }
}
const analysisLink=$('view-analysis');
if (!model.analysisHref) analysisLink.hidden=true;
else analysisLink.addEventListener('click',()=>{
  const target=new URL(model.analysisHref,location.href);
  target.searchParams.set('returnTo',location.href);
  analysisLink.href=target.href;
});
$('info-layers').addEventListener('change',event=>{const button=event.target.closest('[data-info-layer]');if(!button||button.disabled)return;state.infoLayers=PtoV41InformationLayers.normalize(button.checked?[...state.infoLayers,button.dataset.infoLayer]:state.infoLayers.filter(key=>key!==button.dataset.infoLayer));const inspectorOpen=!$('inspector').hidden;render();if(state.selected&&inspectorOpen)inspect(state.selected);});
$('source-files').onchange=e=>showSource(e.target.value);$('close-source').onclick=()=>$('inspector').hidden=true;$('source').onclick=()=>{
  $('source').closest('details').open=false;
  inspect(state.selected||selectedLayerId());
};
function setLegend(open) {
  $('legend').hidden = !open;
  $('info').setAttribute('aria-expanded', String(open));
}
$('info').onclick = () => {
  const open = $('legend').hidden;
  if (open) $('inspector').hidden = true;
  setLegend(open);
};
document.addEventListener('pointerdown', event => {
  for (const menu of document.querySelectorAll('.v41-toolbar-menu[open]')) {
    if (!menu.contains(event.target)) menu.open = false;
  }
});

function zoomAtCenter(factor){const r=viewport.getBoundingClientRect(),x=r.width/2,y=r.height/2,z=Math.max(.035,Math.min(2,state.zoom*factor));state.x=x-(x-state.x)*z/state.zoom;state.y=y-(y-state.y)*z/state.zoom;state.zoom=z;transform();}
$('zoom-out').onclick=()=>zoomAtCenter(1/1.2);$('zoom-in').onclick=()=>zoomAtCenter(1.2);
$('theme').onclick=()=>{state.theme=state.theme==='dark'?'light':'dark';render();};$('fit').onclick=()=>fitGuideView();$('focus').onclick=()=>jump($('scope').value);
function fitGuideView() {
  if (flashGuide) { fit(flashFocus, true); return; }
  if (guideView && graph.metadata.focus) { fit(graph.metadata.focus,true); return; }
  if (!guideView?.focus) { fit(); return; }
  const related = new Set(guideView.highlight);
  const refs = guideView.trace ? graph.edges.filter(edge => edge.source.startsWith('view/reference/') && related.has(edge.target)).map(edge => edge.source) : [];
  fit([...guideView.focus, ...refs], true);
}
function leaveGuideOverview() {
  if (!guide) return;
  guide.stop();
  state.guideOverview = false;
  guideView = undefined;
}
function jump(scope){
  if (state.guideOverview) {
    leaveGuideOverview();
    state.open=initialOpen(state.layer);
  }
  const entry=currentScopes().find(item=>item.id===scope);
  if (entry?.layer) {
    state.layer=entry.layer(state.layer);
    $('layer').value=String(state.layer);
    state.level='l1';
    state.open=initialOpen(state.layer);
    setScopeOptions();
    $('scope').value=entry.id;
  }
  const id=entry?entry.node(state.layer):selectedLayerId();
  if (entry) for (const target of [id, ...(entry.open || [])]) {
    for (let part=target;part;part=parents.get(part)) state.open.add(part);
  }
  else if (!box(id)) {
    state.level='l1';
    state.open=initialOpen(state.layer);
  }
  const inspectorOpen = !$('inspector').hidden;
  if (entry?.tokenStep !== undefined) {
    const step = entry.tokenStep;
    const current = state.selected;
    const attrs = map.get(current)?.attrs;
    if (attrs?.state_key && attrs.token_step !== step) {
      // Traverse the canonical carry relation before matching the same phase in the destination token.
      const carry = data.edges.find(edge => edge.temporalCarry &&
        ((edge.source === current && map.get(edge.target)?.attrs?.token_step === step) ||
         (edge.target === current && map.get(edge.source)?.attrs?.token_step === step)));
      if (carry) {
        state.selected = carry.source === current ? carry.target : carry.source;
      } else {
        const pending = [...(map.get(id)?.children || [])];
        let peer;
        while (pending.length && !peer) {
          const node = pending.shift();
          if (node.attrs?.token_step === step && node.attrs.state_key === attrs.state_key &&
              node.attrs.state_phase === attrs.state_phase) peer = node;
          else pending.push(...node.children);
        }
        state.selected = peer?.id || id;
      }
    } else if (attrs?.token_step !== step) {
      state.selected = id;
    }
  }
  render();
  if (entry?.tokenStep !== undefined && state.selected) {
    if (inspectorOpen) inspect(state.selected);
    else $('selection').textContent = map.get(state.selected)?.label || selectionPrompt;
  }
  fit(id,entry?.fitHeight);
}
$('scope').onchange=()=>jump($('scope').value);
$('layer').onchange=()=>{
  if (flashGuide) {
    state.layer = Number($('layer').value);
    guide.stop();
    guide.update();
    return;
  }
  leaveGuideOverview();
  state.layer=Number($('layer').value);
  state.open=initialOpen(state.layer);
  state.selected=null;
  $('inspector').hidden=true;
  setScopeOptions();
  render();
  fit(selectedLayerId());
};
document.querySelectorAll('[data-level]').forEach(button=>button.onclick=()=>{
  leaveGuideOverview();
  state.level=button.dataset.level;
  $('scope').value='layer';
  const others=state.level==='l0'?[]:[...state.open].filter(id=>!id.startsWith(selectedLayerId()));
  state.open=initialOpen(state.layer);
  others.forEach(id=>state.open.add(id));
  const overview=state.level==='l0'&&model.fitOnOpen==='overview';
  if (overview) state.open.delete(model.backbone);
  render();
  fit(overview?undefined:selectedLayerId());
});
viewport.addEventListener('pointerdown',e=>{suppress=false;if(e.button!==0||e.target.closest('.pto-model-graphviz-node,.pto-model-graphviz-toggle-control'))return;drag={x:e.clientX,y:e.clientY,px:state.x,py:state.y,id:e.pointerId};viewport.setPointerCapture(e.pointerId);});
viewport.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4)suppress=true;if(suppress){state.x=drag.px+dx;state.y=drag.py+dy;viewport.classList.add('is-dragging');transform();}});
function end(){drag=null;viewport.classList.remove('is-dragging');}viewport.addEventListener('pointerup',end);viewport.addEventListener('pointercancel',end);viewport.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}},true);
viewport.addEventListener('wheel',e=>{e.preventDefault();const r=viewport.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const z=Math.max(.035,Math.min(2,state.zoom*Math.exp(-e.deltaY*.0015)));state.x=x-(x-state.x)*z/state.zoom;state.y=y-(y-state.y)*z/state.zoom;state.zoom=z;transform();},{passive:false});viewport.addEventListener('dblclick',e=>{if(!e.target.closest('.pto-model-graphviz-node,.pto-model-graphviz-toggle-control'))fit();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('inspector').hidden=true;setLegend(false);}});
const tooltip = $('architecture-control-tooltip');
const controlSelector = '[data-control-tip],button, select, summary, a[href], input[type="checkbox"], .pto-model-graphviz-toggle-control';
let tooltipTarget;
function hideControlTip() {
  if (tooltipTarget) tooltipTarget.removeAttribute('aria-describedby');
  tooltipTarget=undefined;
  tooltip.hidden=true;
}
function showControlTip(event) {
  const target=event.composedPath().find(el=>el.matches?.(controlSelector));
  if (!target || !event.composedPath().some(el=>el.classList?.contains('v41-workspace')) || target===tooltipTarget) return;
  const text=target.dataset.controlTip || target.dataset.tip || target.getAttribute('aria-label') || target.textContent.trim();
  if (!text) return;
  hideControlTip();
  tooltipTarget=target;
  target.setAttribute('aria-describedby',tooltip.id);
  tooltip.textContent=text;
  tooltip.hidden=false;
  const {left,top,bottom}=target.getBoundingClientRect();
  const margin=6;
  tooltip.style.left=Math.max(margin,Math.min(left,innerWidth-tooltip.offsetWidth-margin))+'px';
  tooltip.style.top=(bottom+tooltip.offsetHeight+margin*2>innerHeight?top-tooltip.offsetHeight-margin:bottom+margin)+'px';
}
function leaveControlTip(event) {
  if (tooltipTarget && event.composedPath().includes(tooltipTarget) && !tooltipTarget.contains(event.relatedTarget)) hideControlTip();
}
document.addEventListener('pointerover',showControlTip);
document.addEventListener('focusin',showControlTip);
document.addEventListener('pointerout',leaveControlTip);
document.addEventListener('focusout',leaveControlTip);
document.addEventListener('pointerdown',hideControlTip);
document.addEventListener('keydown',event=>{if (event.key==='Escape') hideControlTip();});

if (flashGuide) {
  const workspace = document.querySelector('.v41-workspace');
  workspace.classList.add('flash-native-guide');
  ArchitectureModelSwitcher.mount(workspace.querySelector('h1'), 'v4flash');
  const choice = (label, focus, note) => ({label, view: mode => ({
    layer:state.layer, focus, note:typeof note === 'function' ? note(mode) : note
  })});
  const overview = choice('整网', 'model', 'Token Embedding 展开为四路残差。43 层主干之后，HC Head 合流，再经归一化与词表投影得到 logits。');
  const stages = [
    {title:'模型主干', choices:[choice('当前层', 'layer', '每层依次执行 Attention 和 MoE。前后层按范围折叠。'), overview]},
    {title:'多流残差', choices:[choice('Attention','attention','HC Pre 将四路残差混成一路。HC Post 使用 post 和 comb 将子层输出与旁路合回四路。'),choice('FFN','ffn','V4 Flash 的 FFN 自己计算 pre、post 和 comb。pre 用于本次 FFN 读入，post 和 comb 用于本次写回。')]},
    {title:'注意力', phase:true, choices:[choice('Attention','attention/attn',mode => {
      const kind = data.metadata.layerKinds[state.layer];
      const branch = {SWA:'使用最近 128 个位置。', CSA:'按 4 个位置压缩 KV，Indexer 选择压缩块。', HCA:'按 128 个位置压缩 KV，按位置生成压缩块索引。'}[kind];
      return 'L' + state.layer + ' · ' + kind + '。' + branch + (mode==='decode'?' 单 token 写入环形窗口，再读取缓存。':' 首块 Prefill 使用当前块 KV，同时写入窗口。');
    })]},
    {title:'专家计算', choices:[choice('MoE','ffn/moe','每个 token 选中 256 位路由专家中的 6 位，再加上共享专家的输出。前三层按 token ID 路由。')]}
  ];
  guide = DeepSeekArchitectureGuide.mount(workspace,params,{
    apply(view) {
      state.phase = view.mode;
      const id = model.layerId(state.layer);
      state.open = initialOpen(state.layer);
      state.selected = null;
      $('inspector').hidden = true;
      flashFocus = view.focus === 'layer' ? id : id + '/' + view.focus;
      if (view.focus === 'model') {
        state.open.delete(model.backbone);
        flashFocus = undefined;
      } else state.open.add(flashFocus);
      render();
      fitGuideView();
    }
  }, stages);
  guide.update();
} else if (guideEnabled) {
  ArchitectureModelSwitcher.mount(document.querySelector('.v41-identity h1'), 'flash');
  document.querySelector('.v41-identity .version').textContent = model.version.replace(/^Flash · /, '');
  guide=DeepSeekArchitectureGuide.mount(document.querySelector('.v41-workspace'),params,{
    node: id => map.get(id),
    apply(view) {
      const from=guideView ? getComputedStyle(canvas).transform : null;
      guideView=cacheControls.apply(view);
      state.guideOverview=Boolean(view.overview);
      state.layer=view.layer;
      state.level='l0';
      state.open=initialOpen(state.layer);
      if (view.overview) { state.open.add(model.backbone); state.open.delete('v41/vision'); }
      for (const target of view.open || []) {
        for (let part=target;part;part=parents.get(part)) state.open.add(part);
      }
      state.selected=null;
      $('layer').value=String(state.layer);
      $('inspector').hidden=true;
      setLegend(false);
      setScopeOptions();
      render(Boolean(from));
      fitGuideView();
      DeepSeekSceneRenderer.moveCamera(canvas,from);
      draftTour.enter(Boolean(!view.overview && view.step===6 && view.open?.includes('v41/dspark')));
      if(view.overview) refreshAtlasLink(); else atlasLink.hidden=true;
    },
    inspect(id) {
      state.selected=id;
      render();
      inspect(id);

    },
  });
  const browse=document.createElement('a');
  browse.textContent='自由浏览架构 ↗';
  browse.className='btn btn-ghost btn-sm';
  browse.href='?level=l0&layer=24';
  document.querySelector('.v41-more').append(browse);
  const deployment=document.createElement('section');
  deployment.innerHTML='<strong>DeepInfer · Prefix Cache</strong><p>分页主 KV 和 Indexer K 写入 3FS；SWA 快照保留在产出节点内存。前缀按 128 个 token 对齐匹配。如果分页块命中但窗口快照已失效，可以复用分页块，通过有界重放重建窗口。</p><a href="https://mp.weixin.qq.com/s/MTXrCCTyCUckAN7krYPF9g" target="_blank" rel="noopener">文章 · DS V4.1-Flash 模型的 KV Cache ↗</a>';
  $('legend').append(deployment);
  const opKey=document.createElement('section');
  opKey.innerHTML='<strong>算子图标底托</strong><p class="v41-op-key"><span data-badge-role="transform">投影与矩阵运算</span><span data-badge-role="normalize">归一化</span><span data-badge-role="position">位置编码</span><span data-badge-role="aggregate">汇聚与混合</span><span data-badge-role="choice">选择与路由</span><span data-badge-role="state">状态读写</span><span data-badge-role="neutral">其他操作</span></p>';
  $('legend').prepend(opKey);
  for (const event of ['pointerdown','wheel']) viewport.addEventListener(event,()=>DeepSeekSceneRenderer.moveCamera(canvas,null),{capture:true,passive:true});
  const atlasLink=document.createElement('button');
  atlasLink.className='deepseek-guide-pill';
  function refreshAtlasLink(){
    const attrs=map.get(model.layerId(atlasLayer)).attrs;
    const choice=attrs.kv_source_layer===20 && [20,24].includes(attrs.index_source_layer) ? 1
      : attrs.kv_source_layer===2 && attrs.index_source_layer===2 ? 0 : null;
    atlasLink.hidden=choice===null;
    if(choice===null)return;
    const example=choice?'L20 → L24':'L2 → L3';
    atlasLink.textContent='KV 共享 · '+example+' ↗';
    atlasLink.dataset.controlTip='进入第四步，展开 '+example+' 的计算';
    atlasLink.onclick=()=>{guide.openChoice(3,choice);};
    // The guide rebuilds its choice buttons after applying the view.
    document.querySelector('.deepseek-guide-copy').append(atlasLink);
  }
  function chooseLayer(event){
    const tile=event.target.closest('[data-layer-slot]');
    if(!tile || (event.type==='keydown' && !['Enter',' '].includes(event.key)))return;
    event.preventDefault();event.stopPropagation();
    atlasLayer=Number(tile.dataset.layerSlot);guide.stop();render();refreshAtlasLink();
    if(event.type==='keydown')canvas.querySelector('[data-layer-slot="'+atlasLayer+'"]')?.focus({preventScroll:true});
  }
  canvas.addEventListener('click',chooseLayer,true);
  canvas.addEventListener('keydown',chooseLayer,true);
  draftTour=FlashArchitectureDetails.tour(canvas, ids=>{
    const from=getComputedStyle(canvas).transform;
    fit(ids,true);DeepSeekSceneRenderer.moveCamera(canvas,from);
  });
  for(const event of ['pointerdown','wheel','keydown']) viewport.addEventListener(event,()=>draftTour.stop(),{capture:true,passive:true});
  $('fit').addEventListener('click',()=>draftTour.stop());
  cacheControls=FlashCacheControls.mount(document.querySelector('.v41-workspace'),canvas,params,()=>{guide.stop();guide.update();});
  guide.update();
} else {
  render();
  fit(isOverview?undefined:selectedLayerId());
}
window.ModelArchitecturePreview={modelId:model.id,getState:()=>({...state,open:[...state.open]}),getGraph:()=>graph,canonical:data};
if (model.id==='v41') window.V41Preview=window.ModelArchitecturePreview;
})().catch(error=>{document.getElementById('loading').textContent='架构载入失败：'+error.message;console.error(error);});
