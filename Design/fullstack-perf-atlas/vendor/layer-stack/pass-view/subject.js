// Only the graph lives inside the panel. Pass navigation uses the Atlas header.
const host=document.getElementById('pass-subject');
const surface=host.attachShadow({mode:'open'});
surface.innerHTML='<style>'+styles+`
 :host{position:relative;flex:1;min-height:0;color:var(--text);font-family:var(--font-sans)}
 .pu-stage{position:absolute;inset:0;background:transparent;touch-action:none}
 .pu-stage::before{content:none}
 .ub-tag{position:absolute;z-index:30;display:flex;align-items:center;gap:5px;padding:0 9px 0 5px;height:22px;border:0;border-radius:11px;background:#ff9800;color:#171717;font:650 12px system-ui;white-space:nowrap;cursor:pointer;transform-origin:0 0}
 .ub-tag[hidden],.memory-base-grid[hidden]{display:none}
 .ub-tag b{display:grid;place-items:center;width:14px;height:14px;border-radius:50%;background:#171717;color:#ff9800;font:bold 11px system-ui}
 .pu-node[data-ub-candidate]{--selection:#23262d;--selection-text:#e8e8e8}
 .ub-life{display:block;width:100%;height:58px;color:inherit}.ub-life text{fill:currentColor;font:12px system-ui}
 </style><div class="pu-stage" tabindex="0" aria-label="QK-PV 编译对象图"><div class="pu-viewport"><svg class="pu-edges-svg"></svg><div class="pu-nodes-layer"></div><button type="button" class="ub-tag" hidden aria-expanded="false"><b aria-hidden="true">i</b><span>生命周期</span></button></div></div>`;
const stage=surface.querySelector('.pu-stage');
const viewport=surface.querySelector('.pu-viewport');
const nodesLayer=surface.querySelector('.pu-nodes-layer');
const edgesSvg=surface.querySelector('.pu-edges-svg');
const state={graph,passes:{passes},edgeRegistry:new Map(graph.edges.map(e=>[e.id,e])),selectedId:null};
let index=35,layout,domain,scale=1,x=0,y=0;
const tag=surface.querySelector('.ub-tag');
let returnCamera=null;
function position(){
 viewport.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
 viewport.classList.toggle('is-overview',scale<.65);
 tag.style.transform='translateY(4px) scale('+1/scale+')';
}
function fit(){
 if(!stage.clientWidth||!stage.clientHeight||returnCamera)return;
 const b=layout.totalBounds;
 scale=Math.min(1,stage.clientWidth/(b.width+40),Math.max(1,stage.clientHeight-30)/(b.height+40));
 x=stage.clientWidth/2-(b.x+b.width/2)*scale;
 y=(stage.clientHeight-30)/2-(b.y+b.height/2)*scale;
 position();
}
const lifeChart=`<svg class="ub-life" viewBox="0 0 280 58" role="img" aria-label="Buffer A，输入输出 Tile 均为 64 × 128。若下一 Tile 在转换结果释放前请求同一槽位，预取需等待。"><title>Buffer A · 若两次访问需要同一槽位，重叠区间需核查复用等待</title>
 <text x="2" y="12">Buffer A · 64 × 128 → 64 × 128</text>
 <text x="2" y="32">转换结果存活</text><rect x="90" y="22" width="119" height="9" rx="2" fill="#8098b0"/>
 <text x="2" y="51">下一 Tile 请求</text><rect x="175" y="41" width="96" height="9" rx="2" fill="#cb975d"/>
 <rect x="175" y="19" width="34" height="34" fill="#ff785d" opacity=".38"/></svg>`;
function restoreCamera(){
 if(!returnCamera)return;
 ({x,y,scale}=returnCamera);returnCamera=null;position();
}
function paint(){
 const id=state.selectedId;
 stage.classList.toggle('has-focus',!!id);
 reconcileNodesLayer(domain,layout,id,getNeighbors(id,domain.edges),null);
 const ub=nodesLayer.querySelector('[data-node-id="memory.ub"]');
 const candidate=index===35 && document.getElementById('scene').classList.contains('layer-timing-active');
 tag.hidden=!(ub && candidate);
 const expanded=candidate && id==='memory.ub';
 tag.setAttribute('aria-expanded',String(expanded));
 tag.querySelector('span').textContent=expanded?'返回容量':'生命周期';
 if(ub){
  ub.toggleAttribute('data-ub-candidate',candidate);
  const box=layout.pos.get('memory.ub'),size=layout.size.get('memory.ub');
  tag.style.left=box.x+'px';tag.style.top=(box.y+size.height)+'px';
  const glyph=ub.querySelector('.memory-glyph');
  const grid=glyph.querySelector('.memory-base-grid');
  grid?.toggleAttribute('hidden',expanded);
  if(expanded && !glyph.querySelector('.ub-life'))glyph.insertAdjacentHTML('beforeend',lifeChart);
  if(!expanded)glyph.querySelector('.ub-life')?.remove();
  if(expanded && scale<.9){
   returnCamera??={x,y,scale};
   scale=Math.min(1.3,stage.clientWidth/(size.width+56));
   x=stage.clientWidth/2-(box.x+size.width/2)*scale;
   y=stage.clientHeight/2-(box.y+size.height/2)*scale;
   position();
  }
 }
 if(!expanded)restoreCamera();
 drawEdges(domain,layout,id);
}
function showPass(next){
 restoreCamera();
 index=next;
 state.showIsa=index>=isaPassIndex();
 domain=buildDomainState(index);
 if(!domain.visibleIds.has(state.selectedId))state.selectedId=null;
 layout=computeCompactLayout(domain);
 const pass=domain.currentPass;
 host.dataset.snapshot=pass.after||'00_frontend.py';
 document.getElementById('pass-current').textContent='P'+pad2(index)+' · '+pass.name;
 document.getElementById('pass-prev').disabled=index===0;
 document.getElementById('pass-next').disabled=index===passes.at(-1).index;
 paint();fit();
}
document.getElementById('pass-prev').onclick=()=>showPass(index-1);
document.getElementById('pass-next').onclick=()=>showPass(index+1);
function select(el){
 const id=el?.closest('[data-node-id]')?.dataset.nodeId;
 state.selectedId=id && id!==state.selectedId?id:null;
 paint();
}
tag.onclick=e=>{e.stopPropagation();select(nodesLayer.querySelector('[data-ub-candidate]'));};
stage.addEventListener('click',e=>{if(!didDrag)select(e.target);});
stage.addEventListener('keydown',e=>{
 if(['Enter',' '].includes(e.key)&&e.target.closest('[data-node-id]')){
  e.preventDefault();e.stopPropagation();select(e.target);
 }
});
stage.addEventListener('wheel',e=>{
 e.preventDefault();
 const rect=stage.getBoundingClientRect(),px=e.clientX-rect.left,py=e.clientY-rect.top;
 const next=Math.max(.05,Math.min(3,scale*Math.exp(-e.deltaY*.0015)));
 x=px-(px-x)*next/scale;y=py-(py-y)*next/scale;scale=next;position();
},{passive:false});
let drag=null,didDrag=false;
stage.addEventListener('pointerdown',e=>{
 didDrag=false;if(e.button!==0)return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:x,top:y};
});
stage.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!didDrag && Math.hypot(dx,dy)<4)return;
 didDrag=true;stage.setPointerCapture(e.pointerId);x=drag.left+dx;y=drag.top+dy;position();
});
for(const event of ['pointerup','pointercancel','pointerleave'])stage.addEventListener(event,()=>{drag=null;});
stage.addEventListener('dblclick',fit);
showPass(index);
new ResizeObserver(fit).observe(stage);
new MutationObserver(paint).observe(document.getElementById('scene'),{attributes:true,attributeFilter:['class']});
