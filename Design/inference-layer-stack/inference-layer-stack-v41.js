// V4.1 bindings for the shared Layer Atlas. All navigation and cameras belong to the host.
const V41Atlas = (() => {
  const cfg = window.PtoV41OfflineData.graph.metadata.config;
  const params = new URLSearchParams(location.search);
  const requested = Number(params.get('layer') ?? 24);
  const initialLayer = Number.isInteger(requested) && requested >= 0 && requested < cfg.n_layers ? requested : 24;
  const model = {name:'DeepSeek V4.1-Flash', ratios:cfg.compress_ratios.slice(0,cfg.n_layers), ffn:'MoE', decoder:'V4.1'};
  const steps = ['Prefill','Decode'].map(label => ({label,phase:label.toLowerCase(),input:null,layered:true,status:'按主干层序浏览 · 静态架构'}));
  const owner = (sources,l) => sources.filter(i=>i<=l).at(-1);
  const stageName = l => (l<cfg.candidate_source_layer?'Encoder':'Decoder')+' · '+(model.ratios[l]?'r'+model.ratios[l]:'窗口');
  const graphPath = 'ai-infra-research/patterns/model-architecture-v41/vendor/patterns/model-architecture-v41/pattern.html';
  const graphUrl = l => graphPath+'?level=l0&layer='+l+'&phase='+phase+'&theme='+document.documentElement.dataset.theme;
  function identity(l) {
    const items=sources(l);
    return stageName(l)+(items.length?' · '+items.slice(0,2).map(([name,from])=>name+' L'+from).join(' / '):'');
  }
  function sources(l) {
    if(!model.ratios[l])return [];
    const kv=owner(cfg.kv_source_layers,l),idx=owner(cfg.index_source_layers,l);
    const entries=[['压缩 KV',kv],['Top-K',idx]];
    if(idx===l && l>cfg.candidate_source_layer){
      entries.push(['索引 K',cfg.candidate_source_layer],['候选块',cfg.candidate_source_layer]);
    }
    return entries;
  }
  function relations(parent,l,side=false){
    if(location.protocol!=='file:' && location.search!=='?atlasModel=v41&layer='+l)history.replaceState(null,'','index.html?atlasModel=v41&layer='+l);
    const edges=sources(l);
    const g=el('g',{'data-reuse-diagram':'','pointer-events':'none'});
    parent.append(g);
    const port=(layer,offset)=>side?layerPort(layer,0,-offset):layerPort(layer,offset,0);
    const label=(x,y,value,align='start')=>g.append(el('text',{x,y,'text-anchor':align,fill:'var(--ink)','font-size':17,style:'paint-order:stroke;stroke:var(--bg,#111);stroke-width:5px;stroke-linejoin:round'},value));
    const wire=(d,dashed=false)=>g.append(el('path',{d,fill:'none',stroke:'var(--ink)','stroke-width':2,'stroke-dasharray':dashed?'6 5':'none','stroke-linejoin':'round'}));
    const dot=p=>g.append(el('circle',{cx:p.x,cy:p.y,r:4,fill:'var(--ink)'}));
    const arrow=p=>wire(`M${p.x-4} ${p.y-8} l4 8 4 -8`);
    const target=port(l,0), top=target.y-70;
    edges.slice(0,2).forEach(([name,from],i)=>{
      const a=port(from,i?92:32),b=port(l,i?92:32);
      const y=top-44*i;
      g.setAttribute('data-'+(i?'index':'kv')+'-source',from);
      dot(a);
      if(from===l){
        wire(`M${a.x} ${a.y} V${y} h14`,!!i);
        label(a.x+19,y+5,`L${l} 生成 ${name}`);
      }else{
        // Route each dependency above both end points in either camera.
        const row=Math.min(a.y-32,y);
        const sx=side?a.x-13:a.x, dx=side?b.x+11*i:b.x;
        wire(`M${a.x} ${a.y} H${sx} V${row} H${dx} V${b.y-12} L${b.x} ${b.y-8} V${b.y}`,!!i);
        arrow(b);
        label(sx,row-7,`L${from} · ${name}`);
      }
    });
    if(edges.length>2){
      const a=port(edges[2][1],150),b=port(l,92);
      const y=top-101,fork=b.x-92;
      dot(a);
      wire(`M${a.x} ${a.y} h-18 V${y} H${fork}`,true);
      label(a.x-18,y-8,'L'+edges[2][1]);
      for(const [i,[name]] of edges.slice(2).entries()){
        const row=y-22+i*44;
        wire(`M${fork} ${y} V${row} H${b.x} V${top-44}`,true);
        label(fork+6,row-6,name);
      }
    }
    if(edges.length && servingAtlas369?.active()==='reuse'){
      const indexSource=edges[1][1], local=indexSource===l;
      const lines=g.getBBox(), p=port(l,92);
      const x=p.x-204, y=lines.y-150;
      const detail=el('g',{'data-reuse-detail':local?'indexer':'shared-positions',transform:`translate(${x} ${y})`});
      g.append(detail);
      const caption=(xx,yy,str)=>detail.append(el('text',{x:xx,y:yy,fill:'var(--ink)','font-size':18,
        style:'paint-order:stroke;stroke:var(--bg,#111);stroke-width:4px'},str));
      const path=(d,dashed=false)=>detail.append(el('path',{d,fill:'none',stroke:'var(--ink)','stroke-width':1.8,'stroke-dasharray':dashed?'5 4':'none'}));
      const strip=(yy,indexes,masked=false)=>indexes.forEach((v,i)=>{
        detail.append(el('rect',{x:i*19,y:yy,width:16,height:16,rx:2,fill:v?'var(--ink)':'var(--muted)',opacity:v?1:.42}));
        if(masked&&!v)path(`M${i*19+3} ${yy+13}l10 -10`);
      });
      let branchX=32;
      if(local){
        caption(0,0,`L${l} · 本层 Q × 索引 K`);
        strip(12,[1,1,1,1,1,1,1,1]);
        const mask=edges.length>2;
        if(mask){
          path('M68 30v14');
          strip(47,[1,1,0,0,1,1,0,0],true);
          caption(159,61,'候选掩码');
        }else if(l===cfg.candidate_source_layer){
          caption(159,27,'→ 生成候选块');
        }
        path(`M68 ${mask?65:31}v12 H32 V89`);
        strip(91,[1,1,1,1]);
        caption(85,105,`按位置排序 · ≤${cfg.index_topk} 项`);
      }else{
        const next=cfg.index_source_layers.find(i=>i>indexSource);
        const end=next??(cfg.n_layers-1);
        const step=300/(end-indexSource);
        branchX=(l-indexSource)*step;
        caption(0,0,'Top-K 位置 · 逐层去向');
        caption(0,34,'生成');
        const lastReader=next===undefined?end:end-1;
        path(`M0 56 H${(lastReader-indexSource)*step}`);
        caption(step,34,'复用');
        if(next!==undefined)caption(278,34,'重算');
        for(let layer=indexSource;layer<=end;layer++){
          const xx=(layer-indexSource)*step;
          const producer=layer===indexSource||layer===next;
          if(producer){
            detail.append(el('path',{d:`M${xx} 48 l8 8 -8 8 -8 -8z`,fill:'var(--ink)'}));
          }else{
            detail.append(el('circle',{cx:xx,cy:56,r:layer===l?7:4,fill:layer===l?'var(--ink)':'var(--muted)'}));
          }
          caption(xx-13,83,'L'+layer);
        }
        path(`M${branchX-5} 98 l5 -6 5 6`);

      }
      const junction=local?top-44:Math.min(port(indexSource,92).y-32,top-44);
      const outlet=side&&!local?11:0;
      path(`M${branchX} ${local?110:98} V123 H${p.x-x+outlet} V${junction-y}`,true);
    }
    return g;
  }
  const graph=window.PtoV41OfflineData.graph;
  const backbone=graph.roots[0].children.find(n=>n.id==='v41/backbone');
  function face(l){
    const layer=backbone.children[l],group=el('g',{class:'face'});
    const visible=layer.children;
    const gap=visible.length===6?65:78;
    visible.forEach((n,index)=>{
      const y=index*gap;
      if(index)group.append(el('path',{d:`M181 ${y-gap+34} V${y}`,stroke:'var(--muted)',fill:'none'}));
      const module=n.children.length>0;
      const role=module?(n.id.endsWith('/ffn')?'router':n.id.endsWith('/attention')?'attention':'linear'):'activation';
      const glyph=appendGlyph(group,72,y,218,34,n.label,role);
      glyph.dataset.nodeId=n.id;
    });
    return group;
  }
  let frontLayer,openModules;
  
  function front(svg,l){
    const layer=backbone.children[l];
    const local={roots:[{...graph.roots[0],children:[layer]}],
      edges:graph.edges.filter(e=>e.target.startsWith(layer.id+'/'))};
    const binding={...PtoArchitectureModels.v41,placeRoots({place}){place(layer.id,0,0);}};
    if(frontLayer!==l){
      frontLayer=l;
      openModules=PtoArchitectureProjection.defaults(local,l,'l1',binding);
    }
    const projected=PtoArchitectureProjection.project(local,{layer:l,level:'l1',open:openModules},binding);
    const host=el('g',{class:'v41-native-graph','aria-label':'L'+l+' 层内结构'});svg.append(host);
    const native=PtoModelGraphvizPattern.render(host,projected,{
      ariaLabel:'L'+l+' 层内计算图',reportOverlays:false,metricOverlays:false,
      colormap:PtoModelGraphvizPattern.modelArchitectureColormap(projected,{theme:document.documentElement.dataset.theme}),
      edgeRouting:'orthogonal',edgeCornerRadius:12,edgeMarkerSize:6
    });
    PtoV41Decorate(host,projected);
    const bounds=projected.clusters.find(c=>c.id===layer.id);
    const bends=projected.edges.flatMap(edge=>edge.waypoints||[]);
    const left=Math.min(bounds.x,...bends.map(p=>p.x)),right=Math.max(bounds.x+bounds.width,...bends.map(p=>p.x));
    const top=Math.min(bounds.y,...bends.map(p=>p.y)),bottom=Math.max(bounds.y+bounds.height,...bends.map(p=>p.y));
    const scale=Math.min(790/(right-left),650/(bottom-top));
    const width=(right-left)*scale,height=(bottom-top)*scale,x=425-width/2;
    native.setAttribute('transform',`translate(${x} 24) scale(${scale}) translate(${-left} ${-top})`);
    const frame=svg.querySelector('.layer-architecture-frame rect');
    frame.setAttribute('x',x-14);
    frame.setAttribute('width',width+28);
    frame.setAttribute('height',height+58);
    svg.querySelector(':scope > text').setAttribute('x',x);
    svg.querySelector('#layer-frame-close').setAttribute('transform',`translate(${x+width+14-850} 0)`);
    host.querySelector(`[data-cluster-id="${CSS.escape(layer.id)}"] .pto-model-graphviz-toggle-control`)?.remove();
    const toggle=id=>{
      if(openModules.has(id))openModules.delete(id);else openModules.add(id);
      renderFront(kinds[ratios[l]]);
    };
    for(const item of [...projected.nodes,...projected.clusters]){
      if((!item.collapsed&&!projected.clusters.includes(item))||item.id===layer.id)continue;
      const node=host.querySelector(`[data-node-id="${CSS.escape(item.id)}"],[data-cluster-id="${CSS.escape(item.id)}"]`);
      if(!node)continue;
      node.setAttribute('role','button');node.setAttribute('tabindex','0');node.style.cursor='pointer';
      node.setAttribute('aria-expanded',String(openModules.has(item.id)));
      node.onclick=e=>{e.stopPropagation();toggle(item.id);};
      node.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();toggle(item.id);}};
    }

  }
  function drawKvCube(container, l, primary) {
    const g=window.RankMemoryView.geometry;
    const ownerLayer=owner(cfg.kv_source_layers,l);
    let svg=primary ? null : container.querySelector('.rank-overview > svg');
    if(!svg){
      svg=el('svg',{viewBox:'335 220 505 610','aria-label':'KV 缓存结构'});
      if(primary){
        svg.id='parallel-rank-scene';
        svg.style.cssText='display:block;width:100%;height:min(50dvh,480px);margin:auto';
        container.replaceChildren(svg);
      }else{
        const button=document.createElement('button');button.className='rank-overview';button.type='button';
        button.setAttribute('aria-label','展开单 Rank 下钻');button.dataset.tooltip='点击进入单 Rank 下钻（Platform / Reticle / Core / PE）';button.onclick=()=>setRankPrimary(true);
        button.append(svg);container.replaceChildren(button);
      }
    }
    const blocks=cfg.kv_source_layers.map((source,i)=>g.block(32+i*69,46,source===ownerLayer?'#eeeeee':'#626972')).join('');
    const body=el('g',{'data-rank-body-scale':'.8',transform:'translate(575 510) scale(.8) translate(-575 -510)'});
    svg.replaceChildren(body);
    body.innerHTML=blocks+g.block(325,62,'#3187ec')+g.frame(429,'var(--ink)');
    const wall=g.P(0,140,429);
    body.append(el('text',{transform:`matrix(.866 -.5 0 1 ${wall[0]} ${wall[1]-60})`,fill:'var(--ink)','font-size':28},'Rank · KV'));
    const label=(z,str)=>{
      const [x,y]=g.P(14,149,z);
      body.append(el('text',{transform:'matrix(.866 .5 0 1 '+x+' '+y+')',fill:z>315 || z===47+cfg.kv_source_layers.indexOf(ownerLayer)*69?'#111':'#fff','font-size':19,'font-weight':600},str));
    };
    label(350,'窗口 · L'+l);
    cfg.kv_source_layers.forEach((source,i)=>label(47+i*69,'压缩 KV · L'+source));
    if(primary)svg.append(el('text',{x:575,y:751,'text-anchor':'middle',fill:'var(--muted)','font-size':15},'缓存归属 · 静态结构'));
  }
  function memory(l,primary) {
    const target=get('kv-memory-graphic');
    const ownerLayer=owner(cfg.kv_source_layers,l);
    const kvStatus='L'+l+' 窗口'+(ownerLayer===undefined?'':' · 压缩 KV 源 L'+ownerLayer);
    target.dataset.primary=String(primary);
    if(primary && typeof WseRankDrilldown!=='undefined'){
      WseRankDrilldown.render(target,{
        layer:l,
        onStatus:text=>{get('kv-memory-status').textContent=text;},
        renderKvCube:wrap=>{
          drawKvCube(wrap,l,true);
          get('kv-memory-status').textContent=kvStatus;
        }
      });
      return;
    }
    get('kv-memory-status').textContent=kvStatus;
    drawKvCube(target,l,primary);
  }
  function tokens(l){
    for(const id of ['observation-modes','paged-context','profile-token-sequence','token-evidence','block-workspace'])get(id).hidden=true;
    get('token-title').textContent='窗口位置';
    const caption=get('token-caption');
    caption.hidden=false;
    const count=cfg.window_size;
    caption.textContent='L'+l+' · '+count+' 个逻辑位置 · 相对当前 token';
    const grid=get('token-grid');
    grid.hidden=false;
    if(grid.dataset.model==='v41')return;
    grid.dataset.model='v41';
    grid.replaceChildren();
    for(let offset=1-count;offset<=0;offset++){
      const cell=document.createElement('span');
      cell.className='token-cell';
      cell.textContent=offset;
      cell.dataset.tooltip=offset?'窗口位置 t'+offset:'当前 token · t';
      grid.append(cell);
    }
  }
  function setup(){
    document.title='Layer Atlas · DeepSeek V4.1-Flash';
    document.body.classList.add('v41-atlas');
    const info=get('info-panel'),items=info.querySelectorAll('p');
    items[0].textContent='选层查看窗口、压缩 KV 与 Top-K 的来源。右下角切换 KV 内存。';
    items[1].textContent='内存图中蓝色为当前层窗口，白色为当前层使用的压缩 KV。';
    items[2].textContent='播放轴按层展示 Prefill 与 Decode。内存块表示逻辑来源，设备分配和实测字节数未知。';
    get('model-source').textContent='V4.1-Flash 1017 · 40 层主干 · 128 位置窗口。来源为 inference/config.json 和 Attention 实现。';
    const link=info.querySelector('a');link.textContent='完整架构与源码 ↗';link.href=graphUrl(initialLayer);
    info.addEventListener('focusin',()=>link.href=graphUrl(selected));
    for(const id of ['trace-mode','lingqu-mode']){
      const b=get(id);b.disabled=true;b.dataset.tooltip='当前版本缺少配对的运行记录';
    }
    get('token-mode').dataset.tooltip='查看当前层的逻辑窗口位置';
    get('token-mode').querySelector('span').textContent='Token / 窗口';
    get('request-axis').setAttribute('aria-label','架构阶段与层');
    if(location.protocol!=='file:')history.replaceState(null,'','index.html?atlasModel=v41&layer='+initialLayer);
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!event.defaultPrevented&&rankPrimary&&get('info-panel').hidden){
        event.preventDefault();
        if(!window.WseRankDrilldown?.stepUp())setRankPrimary(false);
      }
    });
  }
  return {initialLayer,model,steps,setup,identity,sources,relations,face,front,memory,tokens};
})();
