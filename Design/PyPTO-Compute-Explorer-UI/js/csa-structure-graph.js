/* Structure-only presentation. Canonical nodes/edges come unchanged from Instance's source template.
 * Official grammar: ai-infra-glyphs system-value/data-1 + system-op; see docs/structure-ai-infra.md. */
(function(global){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const positions={
    'q-flat':[40,32],'ori-kv-flat':[370,32],'cmp-kv-flat':[700,32],
    window:[370,120],selected:[700,120],'qk-kv':[535,208],
    'q-view':[40,302],'qk-q-tile':[40,382],qk:[535,382],'qk-raw':[535,466],
    'sparse-bias':[920,466],score:[535,550],'qk-scores':[535,634],
    'row-max':[205,718],'qk-mi':[205,802],exp:[535,802],'qk-exp':[535,886],
    'row-sum':[865,970],'qk-li':[865,1054],cast:[535,970],'qk-exp-bf16':[535,1054],
    pv:[535,1138],'qk-oi':[535,1222],'partial-write':[535,1306],
    'invalid-block':[1220,1138],'qk-oi-zero':[1220,1222],
    'sparse-blk-oi':[535,1400],'sparse-blk-mi':[205,1400],'sparse-blk-li':[865,1400]
  };
  const icons={window:'cache',selected:'cache','invalid-block':'gate','q-view':'reshape',qk:'matmul',score:'gate','row-max':'reduce',exp:'activation','row-sum':'reduce',cast:'reshape',pv:'matmul','partial-write':'cache'};
  const repeats={qk:'×K',pv:'×K',selected:'×R','partial-write':'×2'};
  // Head-batch loop count = H // QK_M_TILE (H=64, QK_M_TILE=32), matching the
  // Instance view's "HB0–HB1 · ×2"; ×R / ×K stay symbolic until runtime.
  const loopRepeat=2;
  function layout(graph){
    if(global.PtoStoryGraph)global.PtoStoryGraph.markLoopMembers(graph);
    graph.nodes.forEach(n=>{[n.x,n.y]=positions[n.symbol];n.w=260;n.h=n.role==='operation'?48:64;n.hb=null;n.segment=null;});
    graph.width=1515;graph.height=1490;graph.bands=[];
    global.PtoStoryGraph?.spaceRows(graph);
    return graph;
  }
  function route(e,index){
    const a=e.from,b=e.to;
    if(e.kind==='fallback')return `M${a.x} ${a.y+a.h/2}H${a.x-24}V${b.y+b.h/2}H${b.x}`;
    const sx=a.x+130,sy=a.y+a.h,tx=b.x+130,ty=b.y;
    if(sx===tx)return `M${sx} ${sy}V${ty}`;
    if(global.PtoStoryGraph && sy===b.y+b.h && a.x+a.w<b.x){
      return `M${a.x+a.w} ${b.y+b.h/2}H${b.x}`;
    }
    // Leave the annotation strip immediately above the destination clear.
    const clearance=global.PtoStoryGraph?32:16;
    if(ty>=sy&&ty-sy<=120){
      const mid=(sy+ty)/2-(global.PtoStoryGraph?Math.min(8,(ty-sy)/4):0);
      const r=Math.min(8,(ty-sy)/4),sign=Math.sign(tx-sx);
      return `M${sx} ${sy}V${mid-r}Q${sx} ${mid} ${sx+sign*r} ${mid}H${tx-sign*r}Q${tx} ${mid} ${tx} ${mid+r}V${ty}`;
    }
    // Side buses carry reuse and reduction dependencies around the central spine.
    const left=a.symbol==='qk-mi',right=a.symbol==='qk-li'||a.symbol==='qk-kv'||a.symbol==='sparse-bias';
    const lane=left?495:right?(global.PtoStoryGraph?1190:1170):Math.max(a.x+a.w,b.x+b.w)+26+(index%3)*10;
    return `M${a.x+a.w} ${a.y+24}H${lane}V${b.y-clearance}H${tx}V${ty}`;
  }
  function render(graph){
    const loopMarkup=global.PtoStoryGraph
      ? global.PtoStoryGraph.loop(graph,repeats,loopRepeat)
      : defaultLoop();
    function defaultLoop(){
      const frame=[3,2,1,0].map(i=>`<rect data-structure-loop-layer="${i}" x="${16+i*9}" y="${260+i*9}" width="1170" height="${1116-i*9}" rx="18" fill="none" stroke="#b6bbc5" stroke-opacity="${i?.055:.19}"/>`).join('');
      return `<g class="csa-structure-loop">${frame}<text x="46" y="284" fill="#a5aab4" font-size="13">for qk_hb in pl.pipeline(H // QK_M_TILE)</text><rect x="1125" y="264" width="46" height="26" rx="7" fill="#dce7ac"/><text x="1148" y="282" text-anchor="middle" fill="#20251b" font-size="16" font-weight="600">×${loopRepeat}</text><text x="46" y="1352" fill="#a5aab4" font-size="11">×N = 重复次数（×${loopRepeat} 已确定；×R / ×K 由运行时决定）</text></g>`;
    }
    const edges=graph.edges.map((e,i)=>`<path data-csa-edge-idx="${i}" data-kind="${e.kind}" data-canonical-from="${esc(e.from.title)}" data-canonical-to="${esc(e.to.title)}" d="${route(e,i)}" marker-end="url(#${graph.markerId})"><title>${esc(e.label||'')}</title></path>`).join('');
    const nodes=graph.nodes.map(n=>{
      const op=n.role==='operation',source=global.PtoCsaCanonicalQk.nodes.find(t=>t.id===n.symbol),d=source.data;
      const metadata=d?`[${d.shape.allocated.join(', ')}] · ${d.dtype}`:'';
      const echoes=repeats[n.symbol]?[3,2,1].map(i=>`<span class="csa-structure-op-echo" data-structure-op-layer="${i}" style="transform:translate(${i*8}px,${i*7}px);opacity:${.2-i*.04}"></span>`).join(''):'';
      let glyph;
      if(global.PtoStoryGraph){
        glyph=global.PtoStoryGraph.glyph(n,icons[n.symbol],metadata);
      }else if(op){
        const icon=global.PtoOpIcons.find(i=>i.id===icons[n.symbol]);
        glyph=`<svg class="csa-structure-op" viewBox="0 0 260 48" aria-hidden="true">${global.VisualSystem.node('op',n.symbol,'',0,0)}<circle cx="26" cy="24" r="15" fill="#252729"/><svg x="17" y="15" width="18" height="18" viewBox="0 0 24 24"><path d="${icon.path}" fill="none" stroke="#e2e5e9" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><text x="51" y="29" font-size="15" fill="#f3f3f4">${esc(n.title)}</text></svg>`;
      }else glyph=global.PtoTensorRoleGlyph.render({id:n.symbol,label:n.title,metadata,color:n.symbol==='qk-scores'?'#c69b42':'#6b8cc7',width:260});
      return `<button type="button" class="csa-structure-node" data-glyph-item="${op?'system-op':'system-value'}" data-csa-ig-node="${esc(n.id)}" data-canonical-symbol="${esc(n.title)}" data-canonical-role="${op?'OP':'TENSOR'}" aria-pressed="false" aria-label="${esc(n.title+' '+metadata)}" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px">${echoes}${glyph}${repeats[n.symbol]?`<span class="csa-structure-repeat">${repeats[n.symbol]}</span>`:''}</button>`;
    }).join('');
    return `<svg class="csa-structure-edges" width="${graph.width}" height="${graph.height}" aria-hidden="true"><defs><marker id="${graph.markerId}" viewBox="0 0 8 8" refX="7" refY="4" ${global.PtoStoryGraph?'markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8"':'markerWidth="5" markerHeight="5"'} orient="auto"><path d="M1 1L7 4L1 7" fill="none" stroke="${global.PtoStoryGraph?'context-stroke':'#8c929c'}"/></marker></defs>${loopMarkup}<g class="csa-structure-data-edges">${edges}</g></svg>${nodes}`;
  }
  global.PtoCsaStructureGraph=Object.freeze({layout,render,route,positions,repeats,icons});
})(window);
