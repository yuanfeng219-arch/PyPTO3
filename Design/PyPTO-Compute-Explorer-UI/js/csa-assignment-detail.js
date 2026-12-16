/* qk_pv data placement within one physical core group. */
(function(global){
  'use strict';
  const pad=n=>String(n).padStart(2,'0');
  function mount(outer,{scenario,lane,id,groupOf,rank,getLens,onBack,onPipeline}){
    const trace=global.PTO_CSA_QK_RUNTIME_TRACE?.ranks[rank];
    const groups=scenario.blocks.map(block=>({
      lane:block.index,group:groupOf(block.index),entries:block.entries
    })).sort((a,b)=>a.group-b.group);
    const current=()=>groups.find(g=>g.lane===lane);
    const items=scenario.byId;
    let item=items.get(id)||items.get((current().entries.find(e=>items.get(e.id).valid)||current().entries[0]).id);
    const host=document.createElement('section');
    host.className='csa-assignment-detail';
    host.setAttribute('aria-label','核内 Assignment');
    // Keep other groups one click away without listing all 1,280 slots at once.
    const options=()=>groups.map(g=>{
      const entries=g.lane===lane?g.entries:[g.entries.find(e=>items.get(e.id).valid)||g.entries[0]];
      return entries.map(e=>
      `<option value="${e.id}" data-lane="${g.lane}" ${e.id===item.id?'selected':''}>G${pad(g.group)} · Lane ${pad(g.lane)} · Work Item ${pad(e.id)}</option>`
      ).join('');
    }).join('');
    host.innerHTML=`<nav class="csa-qp-unit-nav" aria-label="核内位置">
      <button data-qp-back>← Assignment</button>
      <label class="csa-qp-item-picker"><span aria-hidden="true">/</span><select aria-label="核组和工作项">${options()}</select></label>
      <button class="ca-timing">在核内 Pipeline 查看时序 ↗</button>
      </nav><div class="ca-plane"></div>`;
    outer.style.visibility='hidden';
    outer.after(host);
    const plane=host.querySelector('.ca-plane');
    const drawer=global.PtoCsaTensorStage.mount(host,{getLens,onOpenPipeline:()=>onPipeline(item)});
    // Source IDs identify logical slices. Multiple physical slots may share a tensor.
    const tile=(id,key,hb,label)=>`<button data-tile="${id}" data-ca-block="${key}" data-hb="${hb}">${label}</button>`;
    const cell=(id,key,tiles,label,hb=0)=>`<button data-cell="${id}" data-ca-block="${key}" data-hb="${hb}" data-tiles="${tiles}">${label}</button>`;
    const heading=(name,detail)=>`<div class="ca-caption"><b>${name}</b><span>${detail}</span></div>`;
    const both='hb0 hb1';
    function tiling(runtime){
      return `${heading('Query','[64, 512] · BF16 · 64 KB')}
        <div class="ca-matrix ca-query">${[0,1].map(i=>tile('hb'+i,'qk_q_tile',i,
          `<b>HB${i}</b><span>Heads ${32*i}–${32*i+31}</span><span>32×512</span><small>4×K=128</small>`)).join('')}</div>
        ${heading('KV','[128, 512] · BF16 · 128 KB')}
        <div class="ca-matrix ca-kv">${tile('kv','qk_kv',0,
          `<b>HB0/HB1 共享 · 4× 复用</b><span>4×K=128</span><small>${runtime&&item.validKvCount!=null?item.validKvCount+' / 128 有效槽':'128×512'}</small>`)}</div>
        ${heading('Output','[64, 512] · FP32 · 128 KB')}
        <div class="ca-matrix ca-output">${[0,1,2,3].map(i=>tile('h'+i,'sparse_blk_oi',i>>1,
          `<b>H${i}</b><span>HB${i>>1}</span><span>16×512</span><small>sparse_blk_oi</small>`)).join('')}</div>`;
    }
    function storage(runtime){
      return `${heading('AIC · L1 (512 KB)',runtime?'qk_q_tile · Slot 0/1 交替':'qk_q_tile 每槽 6.25% · 已用 37.5%')}
        <div class="ca-map ca-l1">
          ${cell('kv','qk_kv','kv',`<b>qk_kv</b>128 KB<small>${runtime?'共享 4× 复用':'25%'}</small>`)}
          ${[0,1].map(i=>cell('slot'+i,'qk_q_tile','hb'+i,`<b>Slot ${i}</b><span>HB${i}</span><small>32 KB</small>`,i)).join('')}
          <div class="ca-free">空闲 320 KB<small>62.5%</small></div>
        </div>
        ${heading('AIC · L0A / L0B / L0C',runtime?'C2V 双槽交替':'K = 128 · H_TILE = 16')}
        <div class="ca-l0">
          <div class="ca-map ca-stream">
            ${cell('a','qk_q_tile',both,'<b>L0A</b>Q · K=128')}
            ${cell('b','qk_kv','kv','<b>L0B</b>KV · K=128')}
          </div>
          <div class="ca-map ca-l0c">
            ${[0,1].map(i=>cell('raw'+i,'qk_raw','hb'+i,`<b>C2V Slot ${i}</b><span>qk_raw</span>16 KB`,i)).join('')}
            ${cell('oi','qk_oi','h0 h1 h2 h3','<b>L0C · qk_oi</b>64 KB · 4×H_TILE')}
          </div>
        </div>
        ${heading('AIV 0 · UB (192 KB)',runtime?'48.75 / 192 KB · V2C Slot 0/1':'48.75 / 192 KB · 25.39%')}
        <div class="ca-map ca-ub" data-ub>
          ${cell('scores','qk_scores',both,'<b>qk_scores</b>16 KB')}
          ${cell('exp','qk_exp',both,'<b>qk_exp</b>16 KB')}
          ${cell('bf16','qk_exp_bf16',both,'<b>qk_exp_bf16</b>16 KB')}
          <div class="ca-micro">${[['sparse_bias',512],['qk_mi',128],['qk_li',128]].map(([key,n])=>
            cell(key,key,both,`<span>${key} ${n} B</span>`)).join('')}</div>
          <div class="ca-free">空闲 143.25 KB<small>192 KB 上限</small></div>
        </div>
        ${heading('AIV 1 · UB (192 KB)',runtime?'0 B 搬运':'0 / 192 KB · 0%')}
        <div class="ca-map ca-free ca-empty" tabindex="0" data-cell="idle">0 / 192 KB · 未分配数据<small>本核组 0 字节数据分配</small></div>`;
    }

    const canvas=global.PtoStoryAssignment?.detail(host,plane);
    let links=[];
    function draw(){
      if(!links.length)return;
      if(canvas)return canvas.route(links);
      const root=plane.getBoundingClientRect();
      const boxes=new Map();
      const entry=plane.querySelector('.ca-right').getBoundingClientRect().left-root.left;
      function edge(el,right){
        if(!boxes.has(el))boxes.set(el,el.getBoundingClientRect());
        const r=boxes.get(el);
        return [r[right?'right':'left']-root.left,r.top+r.height/2-root.top];
      }
      for(const {source,target,path} of links){
        const [x,y]=edge(source,true),[u,v]=edge(target,false);
        // Approach interior slots along the frame so lines never cross tensor labels.
        const inset=u>entry+2;
        const end=inset?entry:u;
        const box=boxes.get(target);
        const row=inset?box[y<v?'top':'bottom']-root.top:v;
        const bend=(end-x)*.48;
        const curve=`M${x} ${y} C${x+bend} ${y} ${end-bend} ${row} ${end} ${row}`;
        path.setAttribute('d',curve+(inset?` H${u} V${v}`:''));
      }
    }
    const observer=new ResizeObserver(draw);
    observer.observe(plane);
    plane.addEventListener('transitionend',e=>{if(e.target===plane)draw();});
    function refresh(){
      const g=current(), measured=trace?.groups.find(t=>t.group===g.group);
      const runtime=getLens()==='runtime';
      const cores=measured&&[measured.aic,measured.aiv0,measured.aiv1];
      const duration=cores?Math.max(...cores.map(c=>c.endUs))-Math.min(...cores.map(c=>c.startUs)):NaN;
      const span=Number.isFinite(duration)?'核组实测跨度 '+duration.toFixed(2)+' µs':'核组暂无实测记录';
      const empty='<div class="ca-free ca-invalid">Invalid<small>0×0 有效数据 · 仅写入中性 Partial</small></div>';
      plane.classList.remove('ca-tracing');
      plane.innerHTML=`<section class="ca-left">${heading('数据切块 · Tiling',item.valid?'H_TILE = 16':'')}
          ${item.valid?tiling(runtime):empty}</section>
        <svg class="ca-links" aria-hidden="true"></svg>
        <section class="ca-right">${heading('核内存储',runtime?span:'各容器内按字节占比显示')}
          ${item.valid?storage(runtime):empty}</section>`;
      const svg=plane.querySelector('svg');
      if(canvas && runtime && item.valid && item.validKvCount!=null){
        const meter=document.createElement('span');
        meter.className='ca-kv-share';
        meter.setAttribute('aria-hidden','true');
        meter.style.setProperty('--valid-share',100*item.validKvCount/128+'%');
        plane.querySelector('.ca-kv button').append(meter);
      }
      links=[];
      for(const target of plane.querySelectorAll('[data-tiles]')){
        const ids=target.dataset.tiles.split(' ');
        if(target.dataset.cell==='kv')ids.push('hb0','hb1');
        for(const id of ids){
          const source=plane.querySelector(`[data-tile="${id}"]`);
          const path=document.createElementNS(svg.namespaceURI,'path');
          if(target.dataset.cell==='kv'&&id!=='kv')path.classList.add('ca-reuse');
          svg.append(path);
          links.push({source,target,path});
        }
      }
      draw();
    }
    function highlight(el){
      const active=new Set();
      if(el)active.add(el);
      for(const {source,target,path} of links){
        const hit=target===el||(source===el&&!path.classList.contains('ca-reuse'))||(!!el&&el.hasAttribute('data-ub')&&el.contains(target));
        path.classList.toggle('ca-active',hit);
        if(hit){active.add(source);active.add(target);}
      }
      plane.classList.toggle('ca-tracing',!!el);
      for(const block of plane.querySelectorAll('[data-tile],[data-cell]')){
        block.classList.toggle('ca-active',active.has(block));
      }
    }
    for(const type of ['pointerover','focusin'])plane.addEventListener(type,e=>highlight(e.target.closest('[data-tile],[data-cell],[data-ub]')));
    for(const type of ['pointerleave','focusout'])plane.addEventListener(type,()=>highlight(null));
    plane.addEventListener('click',e=>{
      const button=e.target.closest('[data-ca-block]');
      if(!button)return;
      highlight(null);
      const {caBlock,hb,cell,tile}=button.dataset;
      drawer.open({title:caBlock,id:`assignment-${item.id}-${cell||tile}`,role:'activation',hb:Number(hb)},item);
    });
    host.querySelector('select').onchange=e=>{
      drawer.close();
      lane=Number(e.target.selectedOptions[0].dataset.lane);
      item=items.get(Number(e.target.value));
      e.target.innerHTML=options();
      refresh();
    };
    host.querySelector('[data-qp-back]').onclick=onBack;
    if(global.PtoStoryAssignment){
      host.querySelector('[data-qp-back]').innerHTML=global.PtoStoryGraph.icon('previous')+'分核总览';
      host.querySelector('.ca-timing').innerHTML='核内时序 '+global.PtoStoryGraph.icon('link');
    }
    host.querySelector('.ca-timing').onclick=()=>onPipeline(item);
    refresh();
    return {refresh,destroy(){
      canvas?.destroy();
      observer.disconnect();
      drawer.destroy();
      host.remove();
      outer.style.removeProperty('visibility');
    }};
  }
  global.PtoCsaAssignmentDetail={mount};
})(window);
