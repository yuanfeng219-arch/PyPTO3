/* Shared logical Tensor Dump: coordinates describe the payload, windows never reshape data. */
(function(global){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=x=>typeof x==='number'?String(x):'—';
  const short=x=>!Number.isFinite(x)?String(x):x===0?'0':Math.abs(x)>=1e4||Math.abs(x)<.001?x.toExponential(2):Number(x.toPrecision(5)).toString();
  const product=a=>a.reduce((p,n)=>p*n,1);
  function strides(shape){return shape.map((_,i)=>product(shape.slice(i+1)));}
  function normalize(payload){
    const values=payload.values, golden=payload.golden;
    const numeric=a=>(Array.isArray(a)||ArrayBuffer.isView(a))&&Array.from(a).every(v=>typeof v==='number');
    if(!numeric(values)||golden!=null&&(!numeric(golden)||golden.length!==values.length))throw Error('Dump values / Golden 必须是匹配的数值数组');
    const legacy=!payload.shape,shape=legacy?[2,5,8,8]:Array.from(payload.shape);
    if(!shape.length||!shape.every(n=>Number.isInteger(n)&&n>0))throw Error('Dump shape 必须是正整数维度');
    if(legacy&&values.length<640)throw Error('旧接口仅支持 640 元素切片；其他数据请提供实际 shape');
    const layout=payload.strides?Array.from(payload.strides):strides(shape),offset=payload.offset??0;
    if(layout.length!==shape.length||!layout.every(Number.isInteger)||!Number.isInteger(offset))throw Error('Dump strides / offset 无效');
    let lo=offset,hi=offset;layout.forEach((s,i)=>{lo+=Math.min(0,s*(shape[i]-1));hi+=Math.max(0,s*(shape[i]-1));});
    if(lo<0||hi>=values.length)throw Error('Dump shape / strides 超出实际存储');
    if(![payload.atol??1e-4,payload.rtol??1/128].every(v=>Number.isFinite(v)&&v>=0))throw Error('Dump 容差必须是非负有限数');
    const origin=payload.origin?Array.from(payload.origin):shape.map(()=>0);
    if(origin.length!==shape.length||!origin.every(Number.isInteger))throw Error('Dump origin 必须与 shape 对齐');
    return {...payload,values,golden,shape,strides:layout,offset,origin,legacy,atol:payload.atol??1e-4,rtol:payload.rtol??1/128,source:legacy?(payload.source||'已载入旧切片')+' · 2×5 个 8×8 切片，不代表完整 Tensor'+(values.length>640?'；旧接口仅显示前 640 值，更多值需提供 shape':''):payload.source||'已载入 Data Dump'};
  }
  function stats(values){
    let count=0,mean=0,m2=0,min=Infinity,max=-Infinity,zeros=0,nans=0,infs=0;
    for(const v of values){if(Number.isNaN(v)){nans++;continue;}if(!Number.isFinite(v)){infs++;continue;}if(v===0)zeros++;count++;min=Math.min(min,v);max=Math.max(max,v);const dx=v-mean;mean+=dx/count;m2+=dx*(v-mean);}
    return {MIN:count?min:null,MAX:count?max:null,MEAN:count?mean:null,'STD DEV':count?Math.sqrt(Math.max(0,m2/count)):null,ZEROS:zeros,NANS:nans,INFS:infs,finite:count,count:values.length};
  }
  function controller(stage,refresh,onTrace){
    let entry,state={},all=[],visible=[],lastKey;
    const address=c=>entry.offset+c.reduce((v,n,i)=>v+n*entry.strides[i],0);
    const aAt=c=>entry.values[address(c)],gAt=c=>entry.golden?.[address(c)];
    const val=c=>state.mode==='golden'?gAt(c):state.mode==='delta'?aAt(c)-gAt(c):aAt(c);
    const bad=c=>entry.golden?(!Number.isFinite(aAt(c))||!Number.isFinite(gAt(c))||Math.abs(aAt(c)-gAt(c))>entry.atol+entry.rtol*Math.abs(gAt(c))):!Number.isFinite(aAt(c));
    const absError=c=>!Number.isFinite(aAt(c))||!Number.isFinite(gAt(c))?Infinity:Math.abs(aAt(c)-gAt(c));
    const label=c=>'['+c.map((n,i)=>n+entry.origin[i]).join(', ')+']';
    function reading(c){const a=aAt(c),g=gAt(c);return label(c)+' · '+fmt(a)+(entry.golden?' · Golden '+fmt(g)+' · Δ '+fmt(a-g)+(bad(c)?' · 超差':''):'');}
    function windowSelection(){state.selected=[...state.fixed];state.selected[state.rowAxis]=state.row;if(state.colAxis>=0)state.selected[state.colAxis]=state.col;}
    function reveal(c){state.fixed=[...c];state.row=Math.floor(c[state.rowAxis]/8)*8;state.col=state.colAxis<0?0:Math.floor(c[state.colAxis]/8)*8;state.selected=[...c];refresh();stage.querySelector('[data-dump-cell=\"'+c.join(',')+'\"]')?.scrollIntoView({block:'nearest',inline:'nearest'});}
    function select(c){state.selected=[...c];const out=stage.querySelector('[data-dump-readout]');if(out){out.hidden=false;out.textContent=reading(c);}stage.querySelectorAll('[data-dump-cell]').forEach(b=>b.classList.toggle('is-selected',b.dataset.dumpCell===c.join(',')));}
    function render(payload,extra=''){
      entry=payload.strides&&payload.origin?payload:normalize(payload);
      const key=(entry.key||entry.symbol||entry.source)+'/'+entry.shape.join('x');
      if(lastKey!==key){lastKey=key;state={mode:entry.golden?'delta':'actual',scope:'all',rowAxis:Math.max(0,entry.shape.length-2),colAxis:entry.shape.length>1?entry.shape.length-1:-1,row:0,col:0,fixed:entry.shape.map(()=>0),selected:entry.shape.map(()=>0)};}
      if(!entry.golden)state.mode='actual';
      all=[];const visit=(axis,c)=>{if(axis===entry.shape.length){all.push(c);return;}for(let n=0;n<entry.shape[axis];n++)visit(axis+1,[...c,n]);};visit(0,[]);
      const rows=entry.shape[state.rowAxis],cols=state.colAxis<0?1:entry.shape[state.colAxis];
      visible=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const at=[...state.fixed];at[state.rowAxis]=r;if(state.colAxis>=0)at[state.colAxis]=c;visible.push(at);}
      const bound=visible.reduce((m,c)=>Number.isFinite(val(c))?Math.max(m,Math.abs(val(c))):m,0),failures=all.filter(bad);
      const selectedFailure=failures.findIndex(c=>c.join(',')===state.selected.join(','));
      let grid='<table class="tensor-dump-grid" role="grid" aria-label="'+esc(entry.symbol||'Tensor')+' '+entry.shape.join(' × ')+'"><tbody>';
      for(let r=0;r<rows;r++){grid+='<tr>';for(let c=0;c<cols;c++){
        const at=[...state.fixed];at[state.rowAxis]=r;if(state.colAxis>=0)at[state.colAxis]=c;
        const v=val(at),t=bound&&Number.isFinite(v)?Math.abs(v)/bound:0;
        const color=!Number.isFinite(v)?'var(--danger,#ed4875)':v<0?'rgb('+(48+t*40)+','+(48+t*100)+','+(56+t*180)+')':'rgb('+(48+t*180)+','+(48+t*100)+','+(56-t*30)+')';
        grid+='<td><button role="gridcell" data-dump-cell="'+at.join(',')+'" class="'+(bad(at)?'is-error ':'')+(state.selected.join(',')===at.join(',')?'is-selected':'')+'" aria-label="'+esc(reading(at))+'" style="background-color:'+color+'"></button></td>';
      }grid+='</tr>';}grid+='</tbody></table>';
      return '<div class="tensor-dump tensor-dump-shared tensor-dump-minimal" style="--dump-cols:'+cols+';--dump-rows:'+rows+'"><div class="tensor-dump-minimal-tools"><b>'+failures.length+' 个异常</b><span class="tensor-dump-position">'+(selectedFailure>=0?(selectedFailure+1)+' / '+failures.length:'')+'</span><button class="btn btn-ghost btn-sm" data-dump-jump="previous" aria-label="上一个异常" '+(failures.length?'':'disabled')+'>←</button><button class="btn btn-ghost btn-sm" data-dump-jump="next" aria-label="下一个异常" '+(failures.length?'':'disabled')+'>→</button><button class="btn btn-ghost btn-sm" data-dump-jump="worst" '+(entry.golden?'':'disabled')+'>定位最大误差</button></div><div class="tensor-dump-grid-scroll">'+grid+'</div><output class="tensor-value-readout" data-dump-readout hidden></output></div>';
    }
    stage.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!entry)return;
      if(b.dataset.dumpMode){state.mode=b.dataset.dumpMode;refresh();}
      if(b.dataset.dumpPage){const [axis,step]=b.dataset.dumpPage.split(':');const size=entry.shape[axis==='row'?state.rowAxis:state.colAxis];state[axis]=Math.max(0,Math.min(Math.floor((size-1)/8)*8,state[axis]+Number(step)*8));windowSelection();refresh();}
      if(b.dataset.dumpJump){const failed=all.filter(bad);let c;if(b.dataset.dumpJump==='worst')c=entry.golden?all.reduce((best,c)=>absError(c)>absError(best)?c:best,all[0]):failed[0];else if(b.dataset.dumpJump==='first')c=failed[0];else if(b.dataset.dumpJump==='previous'){const n=all.findIndex(c=>c.join(',')===state.selected.join(','));c=all.slice(0,n).reverse().find(bad)||failed.at(-1);}else{const n=all.findIndex(c=>c.join(',')===state.selected.join(','));c=all.slice(n+1).find(bad)||failed[0];}if(c)reveal(c);}
      if(b.hasAttribute('data-dump-trace'))onTrace?.(state.selected,entry);
    });
    stage.addEventListener('change',e=>{const t=e.target;if(!entry)return;
      if(t.hasAttribute('data-dump-scope'))state.scope=t.value;
      else if(t.dataset.dumpPageSelect){state[t.dataset.dumpPageSelect]=Number(t.value);windowSelection();}
      else if(t.dataset.dumpAxis){const other=t.dataset.dumpAxis==='rowAxis'?'colAxis':'rowAxis',prev=state[t.dataset.dumpAxis];state[t.dataset.dumpAxis]=Number(t.value);if(state[other]===Number(t.value))state[other]=prev;state.row=state.col=0;}
      else if(t.hasAttribute('data-dump-fixed')){const i=Number(t.dataset.dumpFixed);state.fixed[i]=Math.max(0,Math.min(entry.shape[i]-1,(Number(t.value)||0)-entry.origin[i]));state.selected=[...state.fixed];}
      else return;refresh();
    });
    function inspect(e){const t=e.target.closest('[data-dump-cell]');if(t&&entry)select(t.dataset.dumpCell.split(',').map(Number));}
    stage.addEventListener('pointermove',e=>{const out=stage.querySelector('[data-dump-readout]');if(!out||out.hidden)return;const rect=out.getBoundingClientRect();out.style.left=Math.max(8,Math.min(innerWidth-rect.width-8,e.clientX+14))+'px';out.style.top=Math.max(8,Math.min(innerHeight-rect.height-8,e.clientY+18))+'px';});
    stage.addEventListener('pointerout',e=>{if(e.target.closest('[data-dump-cell]')&&!e.relatedTarget?.closest?.('[data-dump-cell]')){const out=stage.querySelector('[data-dump-readout]');if(out)out.hidden=true;}});
    stage.addEventListener('pointerover',inspect);stage.addEventListener('focusin',inspect);stage.addEventListener('click',inspect);
    stage.addEventListener('keydown',e=>{if(!e.target.closest('[data-dump-cell]')||!entry)return;let c=[...state.selected],handled=true;
      if(e.key==='ArrowDown')c[state.rowAxis]++;else if(e.key==='ArrowUp')c[state.rowAxis]--;else if(e.key==='ArrowRight'&&state.colAxis>=0)c[state.colAxis]++;else if(e.key==='ArrowLeft'&&state.colAxis>=0)c[state.colAxis]--;else if(e.key==='PageDown')c[state.rowAxis]+=8;else if(e.key==='PageUp')c[state.rowAxis]-=8;else if(e.key==='Home')c=entry.shape.map(()=>0);else if(e.key==='End')c=entry.shape.map(n=>n-1);else handled=false;
      if(!handled)return;e.preventDefault();c=c.map((n,i)=>Math.max(0,Math.min(entry.shape[i]-1,n)));reveal(c);stage.querySelector(`[data-dump-cell="${c.join(',')}"]`)?.focus({preventScroll:true});
    });
    return {render,getSelection:()=>state.selected};
  }
  global.PtoCsaTensorDump=Object.freeze({normalize,stats,controller});
  if(typeof module!=='undefined')module.exports=global.PtoCsaTensorDump;
})(typeof window!=='undefined'?window:globalThis);
