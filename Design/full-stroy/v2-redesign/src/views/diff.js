export function createDiffView({ D, $, state, RADAR_AXES, escapeHtml, inspectorCapabilityProfile, openSingleToolModal, radarPoint, radarPoints, saveViewState }) {
  // AI_Infra generated snapshot visual-system.js SHA256 dfe3ce4b8fef227778dfde20bb5ceb22ab1a5fbd293cec6a7eaca4791f67eee8.
  // Exact source renderer subset; only neutral optimizer data and generic OP variants are selected.
  const compareGlyphs = (() => {
const tokens=Object.freeze({font:14,gap:24,dataWidth:160,dataHeight:64,opWidth:260,opHeight:48,cell:24,role:{activation:'#B1EF6B',weight:'#BCA0F3',aggregate:'#F2C45F',gradient:'#79D4F2',optimizer:'#B0B0B0'},parallel:{DP:'#8CE580',TP:'#B58AF7',SP:'#80B7F7',CP:'#80E5D3',PP:'#E580CF',EP:'#F7B080'}});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=(x,y,s,size=14,color='#E8E8E8',anchor='start')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" dominant-baseline="middle">${esc(s)}</text>`;
const rect=(x,y,w,h,rx=4,stroke='#888',fill='#202020',extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" stroke="${stroke}" fill="${fill}" ${extra}/>`;
function rankBoard(x,y,w,h,fill='#393939'){
const compact=h<64,inset=compact?9:16,r=compact?3:5;
let body=`<rect class="rank-outline outline" x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${fill}"/>`;
for(const px of [x+inset,x+w-inset])for(const py of [y+inset,y+h-inset])body+=`<circle class="rank-pin" cx="${px}" cy="${py}" r="${r}" fill="#2b2b2b"/>`;
return body;
}
function data(o,x,y,opts={}){
 const expanded=opts.expanded,shape=o.shape||[2,4],rows=shape.length===1?1:shape[0],cols=shape.length===1?shape[0]:shape[1],w=expanded?cols*tokens.cell:tokens.dataWidth,h=expanded?rows*tokens.cell:tokens.dataHeight,color=tokens.role[o.role]||'#B0B0B0';
 let body=expanded?'':rect(x,y,w,h,6,'none','#2d2d2d');
 if(expanded){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){body+=rect(x+c*24+2,y+r*24+2,20,20,1,'none',color,'fill-opacity=".18" data-element="true"');if(o.values)body+=text(x+c*24+12,y+r*24+12,o.values[r*cols+c],11,color,'middle')}body+=text(x,y-14,`${o.label} · [${shape}]`,14)}
 else {
  for(let i=0;i<4;i++)body+=rect(x+8,y+8+i*12,10,10,0,'none',color,`fill-opacity="${[1,.8,.6,.4][i]}"`);
  body+=text(x+27,y+22,o.label,16,'#fff')+text(x+27,y+46,`${shape.join(' × ')}  ${o.dtype||'FP16'}`,12,'#ccc');
 }
 if(opts.parallel&&opts.parallel!=='none'){let pc=tokens.parallel[opts.parallel];body+=`<path data-decoration="distribution" d="M${x},${y+h+8}v6h${w}v-6" stroke="${pc}" fill="none"/>`+text(x+w/2,y+h+30,`${opts.parallel} · ${opts.placement||'分片'}`,12,pc,'middle')}
 return `<g data-object="${esc(o.id)}" data-kind="${o.kind||'value'}" data-role="${esc(o.role||'activation')}" data-representation="${expanded?'expanded':'collapsed'}">${body}</g>`;
}
// Memory grid is a surface texture, not an element or capacity scale.
function memory(id,label,detail,x,y,w=300,h=106,physical=false){
 let b=rect(x,y,w,h,12,'none',physical?'#087CFA':'#2d2d2d');
 const cols=17,rows=5,gap=3,pad=9,cw=(w-pad*2-gap*(cols-1))/cols,ch=(h-pad*2-gap*(rows-1))/rows;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)b+=rect(x+pad+c*(cw+gap),y+pad+r*(ch+gap),cw,ch,1.5,physical?'#B3D7FF':'#aaa','#000','fill-opacity=".10" style="stroke-width:.65;stroke-opacity:.30"');
 b+=text(x+24,y+h*.36,label,Math.min(32,w*.09),'#fff')+text(x+24,y+h*.74,detail,Math.min(18,w*.047),'#eee');
 return `<g data-object="${esc(id)}" data-kind="${physical?'storage':'memref'}">${b}</g>`;
}
function node(kind,id,label,x,y){let w=180,h=64,b='';
 if(kind==='op'||kind==='communication'){w=tokens.opWidth;h=tokens.opHeight;b=rect(x,y,w,h,24,'#858585','#505050',kind==='communication'?'stroke-dasharray="5 4"':'')+`<g font-weight="650">${text(x+w/2,y+24,label,18,'#fff','middle')}</g>`}
 else if(kind==='add'||kind==='multiply'){w=h=48;const cx=x+24,cy=y+24;b=`<circle cx="${cx}" cy="${cy}" r="24" stroke="#ddd" fill="#111" style="stroke-width:1.5"/><path d="${kind==='add'?`M${cx-8} ${cy}H${cx+8} M${cx} ${cy-8}V${cy+8}`:`M${cx-6} ${cy-6}L${cx+6} ${cy+6} M${cx-6} ${cy+6}L${cx+6} ${cy-6}`}" stroke="#eee" fill="none" style="stroke-width:2" stroke-linecap="round"/>`}
 else if(kind==='memref'||kind==='storage'){return memory(id,label,kind==='memref'?'MemRef':'内存分配',x,y,w,h,kind==='storage')}
 else if(kind==='instruction'||kind==='task'){
 w=260;h=60;const green='#9EF04B';
 b=rect(x,y,w,h,0,'none',green)+rect(x+10,y+12,36,36,3,'none','#080b05');
 const icon=kind==='instruction'?'M9 9 L16 17 L9 25 M20 25 H29':'M9 10 H27 M9 18 H20 M9 26 H16 M23 22 L28 26 L23 30';
 b+=`<path data-icon="${kind}" transform="translate(${x+10} ${y+12})" d="${icon}" fill="none" stroke="${green}" style="stroke-width:2.6"/>`;
 b+=`<g font-weight="650">${text(x+62,y+30,label,20,'#080b05')}</g>`;
 }
 else if(kind==='rank'){b=rankBoard(x,y,w,h)+text(x+24,y+27,label,14)}
 else if(kind==='pass'){h=32;b=rect(x,y,w,h,0,'#aaa')+text(x+w/2,y+16,label,14,'#eee','middle')}
 else {const purple=['kernel','task','function','loop'].includes(kind),color=purple?'#9B91FF':'#999';b=rect(x,y,w,h,kind==='task'?8:2,color,'#202020',kind==='loop'?'stroke-dasharray="5 4"':'')+text(x+12,y+17,kind.toUpperCase(),10,color)+text(x+12,y+43,label);if(['kernel','function','rank','storage'].includes(kind))b+=`<path d="M${x},${y+28}h${w}" stroke="${color}"/>`;if(kind==='loop')b+=`<path d="M${x},${y}v${h}" stroke="${color}" stroke-width="3"/>`}
 return `<g data-object="${esc(id)}" data-kind="${kind}">${b}</g>`;
}

return {data,memory,node};
  })();

  // AI_Infra snapshot dfe3ce4: data(collapsed, optimizer), node(op), memory grid.
  // Fixed neutral variants retain geometry; custom dispatch/ring relations are semantic schematics.
  function compareRunColor(r) {
    return r.id==='#11'?'var(--ss-pass)':r.id==='#10'?'var(--ss-anomaly)':r.id==='#3'?'#72a9e8':'var(--ss-text-secondary)';
  }
  function compareRunIdentity(r, baseline=false) {
    return `<span class="cmp-identity" style="--run-color:${compareRunColor(r)}"><i aria-hidden="true"></i><b>${r.id}</b>${baseline?'<small class="cmp-baseline-tag">基准</small>':''}</span>`;
  }
  function compareRunTitle(r) {
    return ({'#0':'基线','#3':'双缓冲预取','#10':'错峰轮转分核','#11':'快路径收敛'})[r.id] || r.shortLabel || r.title || 'Fork 分支';
  }
  // v50: exact 1:1 schematic geometry. viewBox 340×146 + xMidYMid meet keeps every
  // glyph undistorted; CSS width:100% / max-width:360px / height:auto means 1 SVG unit
  // === 1 CSS pixel. Fixed Y bands avoid text-on-grid / line-through-text overlaps:
  // bypass text 14 · bypass line 22 · left boxes 34–70 · pills 42–66 ·
  // down arrow 66–80 · 2×12 core grid 84–102 · return line 118 · caption 135.
  function compareSchematic(r) {
    // 正式复用 ai-infra-glyphs 资产：PtoTensorRoleGlyph (tensor / kv-cache) + PtoOpGlyph (layer-op)
    // 图元与外置标签分离，彻底避免深色文字压在网格/圆点底纹上发闷
    const n=Number(r.id.slice(1));
    const sec='var(--ss-text-secondary)',mut='var(--ss-text-muted)',green='#34d399',red='#fb7185',indigo='#818cf8',orange='#fb923c';
    const isLight=document.documentElement.dataset.theme==='light';
    const theme=isLight?'light':'dark';
    const neutralCore=isLight?'#737373':'#737373';
    const label=(xx,yy,s,c=sec,anchor='middle',sz=12)=>`<text x="${xx}" y="${yy}" fill="${c}" text-anchor="${anchor}" font-size="${sz}" class="cmp-sch-label">${escapeHtml(s)}</text>`;
    const mountRoleGlyph=(variant,id,color,x,y,w,h)=>{
      if(window.PtoTensorRoleGlyph){
        const inner=window.PtoTensorRoleGlyph.render({variant,id,label:'',color,width:w,height:h});
        return `<g transform="translate(${x} ${y})">${inner}</g>`;
      }
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${color}" fill-opacity="0.2"/>`;
    };
    const mountOpGlyph=(id,category,textStr,x,y,w,h)=>{
      if(window.PtoOpGlyph){
        return window.PtoOpGlyph.render({id,category,label:textStr,x,y,width:w,height:h,theme});
      }
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}" fill="#505050"/>`;
    };
    const dataEdge=(d,c=mut)=>`<path data-glyph="relation-data" d="${d}" stroke="${c}" stroke-width="1.3" fill="none"/>`;
    const head=(x,y,c=sec)=>`<path d="M${x-3.5} ${y-3}L${x} ${y}L${x-3.5} ${y+3}" stroke="${c}" stroke-width="1.3" fill="none"/>`;
    const headDown=(x,y,c=sec)=>`<path d="M${x-3} ${y-3.5}L${x} ${y}L${x+3} ${y-3.5}" stroke="${c}" stroke-width="1.3" fill="none"/>`;
    const barrierGlyph=(cx,cy,textStr)=>`<g data-glyph="logic-barrier"><line x1="${cx-76}" y1="${cy}" x2="${cx-12}" y2="${cy}" stroke="${red}" stroke-opacity="0.5" stroke-dasharray="3 2"/><polygon points="${cx},${cy-6} ${cx+6},${cy} ${cx},${cy+6} ${cx-6},${cy}" fill="${red}" fill-opacity="0.22" stroke="${red}" stroke-width="1.2"/><line x1="${cx+12}" y1="${cy}" x2="${cx+76}" y2="${cy}" stroke="${red}" stroke-opacity="0.5" stroke-dasharray="3 2"/>${label(cx,cy+18,textStr,red,'middle',12)}</g>`;
    const pipeGlyph=(x1,x2,y,textStr)=>`<g data-glyph="logic-pipe"><path d="M${x1} ${y}H${x2}" stroke="${green}" stroke-width="1.2" stroke-dasharray="4 2" fill="none"/><rect x="${x1}" y="${y-3}" width="6" height="6" rx="1.5" fill="${green}"/><rect x="${x2-6}" y="${y-3}" width="6" height="6" rx="1.5" fill="${green}"/>${head(x2-8,y,green)}${label((x1+x2)/2,y+18,textStr,green,'middle',12)}</g>`;
    // 重新设计的 24 Cores 硬件底座模块：核块放大至 15×12px 饱满圆角格，配柔和底座托衬
    const grid=(all,accent,topY)=>{
      const gx=106, gw=228, gh=36;
      const tray=`<rect x="${gx-8}" y="${topY-5}" width="${gw+16}" height="${gh+10}" rx="8" fill="var(--ss-text)" fill-opacity="0.04"/>`;
      const lbl=`<text x="${gx-16}" y="${topY+17}" fill="${mut}" text-anchor="end" font-size="12" class="cmp-sch-sub">24 Cores</text>`;
      const cells=Array.from({length:24},(_,i)=>{
        const col=i%12,row=Math.floor(i/12),x=gx+col*19,y=topY+row*16,on=all||i<12;
        return `<rect x="${x}" y="${y}" width="15" height="12" rx="3" fill="${on?accent:'none'}" fill-opacity="${on?0.86:0}" stroke="${on?accent:mut}" stroke-opacity="${on?0.95:0.34}" stroke-width="1"${on?'':' stroke-dasharray="2.5 2"'}/>`;
      }).join('');
      return tray+lbl+cells;
    };
    const fast=n===11||n===12,fail=n===4||n===5,dual=[1,2,3,6,8,9].includes(n),full=n===10||fast;
    const yOff=fast?16:0;
    let b='';
    if(fast)b+=label(190,11,'t_dim ≤ 4 直通快路径',green,'middle',12)+dataEdge('M52 18H264',green)+head(264,18,green);
    if(dual){
      b+=mountRoleGlyph('kv-cache',`cmp-${r.id}-ping`,'#818cf8',24,16+yOff,90,20);
      b+=label(69,11+yOff,'Ping UB',sec,'middle',12);
      b+=mountRoleGlyph('kv-cache',`cmp-${r.id}-pong`,'#38bdf8',24,42+yOff,90,20);
      b+=label(69,75+yOff,'Pong UB',sec,'middle',12);
      b+=dataEdge(`M114 ${26+yOff}H138V${39+yOff}`,indigo)+dataEdge(`M114 ${52+yOff}H138V${39+yOff}`,indigo)+dataEdge(`M138 ${39+yOff}H204`,indigo)+head(204,39+yOff,indigo);
      b+=mountOpGlyph(`cmp-${r.id}-op`,'attention','Vector OP',210,22+yOff,140,34)+dataEdge(`M280 ${56+yOff}V${72+yOff}`,mut)+headDown(280,72+yOff,mut);
      b+=grid(false,indigo,80+yOff)+label(190,136+yOff,'DMA // Vector 双缓冲',sec,'middle',12);
    }
    else if(fail){
      b+=mountRoleGlyph('tensor',`cmp-${r.id}-tile`,'#fb7185',32,16+yOff,68,36);
      b+=label(66,66+yOff,'Tile 2×4',sec,'middle',12);
      b+=dataEdge(`M100 ${34+yOff}H204`,red)+head(204,34+yOff,red)+mountOpGlyph(`cmp-${r.id}-op`,'attention','Vector OP',210,17+yOff,140,34);
      b+=barrierGlyph(190,98+yOff,n===4?'#4 Golden 失败 · 根因待核查':'#5 静态 234KB > 预算 192KB');
    }
    else{
      const accent=fast?green:n===10?orange:neutralCore;
      const opCat=full?'attention':'cache';
      const opLabel=full?'Vector OP':'DMA';
      b+=mountRoleGlyph('tensor',`cmp-${r.id}-tile`,accent,32,16+yOff,68,36);
      b+=label(66,66+yOff,'Tile 2×4',sec,'middle',12);
      b+=dataEdge(`M100 ${34+yOff}H204`,accent)+head(204,34+yOff,accent)+mountOpGlyph(`cmp-${r.id}-op`,opCat,opLabel,210,17+yOff,140,34)+dataEdge(`M280 ${51+yOff}V${70+yOff}`,mut)+headDown(280,70+yOff,mut)+grid(full,accent,78+yOff);
      if(n===10)b+=barrierGlyph(190,126+yOff,'小 Shape 同步屏障');
      else if(fast)b+=pipeGlyph(106,334,126+yOff,'Ring 槽位复用');
      else b+=label(190,135+yOff,'12 核活跃 · 单流大块',sec,'middle',12);
    }
    const vbH=fast?162:144;
    return `<svg class="cmp-schematic cmp-formal-glyph" viewBox="0 0 380 ${vbH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${r.id} ${escapeHtml(compareRunTitle(r))} · 结构改动微图">${b}</svg>`;
  }

  function renderDiffView() {
    const container=$('view-diff'), c=state.contract;
    // 合并当前幕与完整历史实验库，确保无论在哪个 Act 下“+ 添加”、里程碑与 #10 vs #11 均可选可用
    const runMap=new Map();
    (D.BASE_RUNS||[]).forEach(r=>{if(!r.isRunning)runMap.set(r.id,{...r,isRunning:false});});
    state.runs.forEach(r=>{if(!r.isRunning)runMap.set(r.id,r);});
    const available=[...runMap.values()];
    if(!available.some(r=>r.id==='#12'))available.push({id:'#12',shortLabel:'Fork 自适应 Tile',isRunning:true,vecKB:null,workspaceKB:null,coreSkew:null});
    let ids=[...new Set(state.diffRunIds)].filter(id=>available.some(r=>r.id===id)).slice(0,4);
    for(const r of available)if(ids.length<2&&!ids.includes(r.id))ids.push(r.id);
    state.diffRunIds=ids;
    const cols=ids.map(id=>available.find(r=>r.id===id));
    if(!ids.includes(state.diffBaseline))state.diffBaseline=ids[0];
    const base=cols.find(r=>r.id===state.diffBaseline), target=D.getTargetLatencyUs(c), reg=c.p1MaxRegressionPct;
    const ev=r=>r.isRunning?{dims:Object.fromEntries(D.GATE_KEYS.map(k=>[k,'pending'])),risks:['候选尚待采集']}:D.evaluateRun(r,c);
    const same=fn=>new Set(cols.map(r=>JSON.stringify(fn(r)))).size===1;
    const fade=fn=>same(fn)?' cmp-identical':' cmp-different';
    const value=v=>Number.isFinite(v)?v:'—';
    const isLight=document.documentElement.dataset.theme==='light';
    const svg=(w,h,b,label)=>`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${label}">${b}</svg>`;
    const text=(x,y,s,cl='',anchor='start')=>`<text x="${x}" y="${y}" fill="var(--ss-text-secondary)" class="${cl}" text-anchor="${anchor}">${escapeHtml(s)}</text>`;
    const line=(x,y,x2,y2,cl='')=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="var(--ss-text-muted)" stroke-width="1" class="${cl}"/>`;

    const rawWidth=container.clientWidth||1100;
    const singleColumn=window.innerWidth<820;
    const splitHero=window.innerWidth>=1080;
    const upperGap=12;
    const heroInnerW=singleColumn?Math.max(320,rawWidth-40):Math.round((rawWidth-upperGap)*0.75-42);
    const leftW=splitHero?Math.max(360,heroInnerW-276):heroInnerW;

    const getPassCount=e=>Object.values(e?.dims||{}).filter(v=>v==='pass').length;
    const bestRun=cols.slice().sort((a,b)=>{
      const ea=D.evaluateRun(a,c),eb=D.evaluateRun(b,c);
      const pa=getPassCount(ea),pb=getPassCount(eb);
      if(pa!==pb)return pb-pa;
      return (a.p0Latency??9999)-(b.p0Latency??9999);
    })[0]||cols[cols.length-1];

    // 全局统一色码：基准一律纯中性灰，候选按状态点亮（紫蓝优化 / 翡翠绿达标 / 珊瑚橙退化越界）
    const isBaseRun=r=>r.id===base.id;
    const isNeutralBase=r=>r.id===base.id&&r.id==='#0';
    const runAccent=r=>{
      if(isBaseRun(r))return isLight?'#737373':'#737373';
      const e=ev(r);
      if(Number.isFinite(r.p1RegressionPct)&&r.p1RegressionPct>reg)return '#fb7185';
      if(e.overall==='pass')return '#34d399';
      return '#818cf8';
    };
    const runBarFill=r=>{
      if(isBaseRun(r))return 'none';
      const e=ev(r);
      if(Number.isFinite(r.p1RegressionPct)&&r.p1RegressionPct>reg)return 'url(#cmpGradHot)';
      if(e.overall==='pass')return 'url(#cmpGradPass)';
      return 'url(#cmpGradIndigo)';
    };

    // ---------- Band 1 · 端到端延迟（右栏黄金宽比：加厚 14px 条形 + 2/4 轮自适应行高） ----------
    const rowH=cols.length<=2?42:34, topY=28, plotH=cols.length*rowH;
    const latPadL=76, latReserve=Math.min(168,Math.max(136,Math.round(leftW*0.26)));
    const latPlotW=Math.max(120,leftW-latPadL-latReserve);
    const LAT_MAX=540;
    const lx=v=>latPadL+Math.min(LAT_MAX,Math.max(0,v))/LAT_MAX*latPlotW;
    const latDefs=`<defs>
      <linearGradient id="cmpGradIndigo" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient>
      <linearGradient id="cmpGradHot" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#f43f5e"/><stop offset="100%" stop-color="#fb923c"/></linearGradient>
      <linearGradient id="cmpGradPass" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#10b981"/><stop offset="100%" stop-color="#34d399"/></linearGradient>
    </defs>`;
    const tx=lx(target);
    const targetBubble=`<g class="cmp-target-callout" transform="translate(${tx.toFixed(1)} 0)">
      <rect x="-34" y="1" width="68" height="19" rx="5.5" fill="${isLight?'#181818':'#242424'}"/>
      <polygon points="-3.5,20 3.5,20 0,24" fill="${isLight?'#181818':'#242424'}"/>
      <text x="0" y="14.5" fill="#f5f5f5" text-anchor="middle" font-size="11.5" font-weight="500">≤ ${Math.round(target)} μs</text>
    </g>`;
    const latency=latDefs
      +`<rect x="${latPadL}" y="${topY}" width="${Math.max(0,lx(520)-latPadL)}" height="${plotH}" rx="7" fill="var(--ss-text)" fill-opacity="0.025"/>`
      +`<rect x="${latPadL}" y="${topY}" width="${Math.max(0,tx-latPadL)}" height="${plotH}" rx="7" fill="var(--ss-text)" fill-opacity="0.055"/>`
      +[0,520].map(v=>text(lx(v),14.5,v+' μs','cmp-axis-tick','middle')).join('')
      +targetBubble
      +cols.map((r,i)=>{
        const y=topY+Math.round(rowH/2)+i*rowH,range=r.latencyRangeUs,delta=r.p0Latency&&base.p0Latency?((r.p0Latency/base.p0Latency-1)*100).toFixed(1):null;
        const barFill=runBarFill(r), dotFill=runAccent(r);
        const isBest=r.id===bestRun.id&&!isBaseRun(r);
        const barW=r.p0Latency?Math.max(0,lx(r.p0Latency)-latPadL):0;
        const barRect=r.p0Latency
          ?(isBaseRun(r)
            ?`<rect x="${latPadL}" y="${y-7}" width="${barW}" height="14" rx="4.5" fill="var(--ss-text)" fill-opacity="0.06" stroke="var(--ss-text)" stroke-opacity="0.24" stroke-width="1"/>`
            :`<rect x="${latPadL}" y="${y-7}" width="${barW}" height="14" rx="4.5" fill="${barFill}"/>`)
          :'';
        const deltaCls=isBest?'is-best':(delta!==null&&Number(delta)>0?'is-hot':'');
        return `<g class="${fade(r=>r.p0Latency)}" data-tip="${r.id} · min–max ${range?range.join('–')+' μs':'尚无样本'} · 基准 ${base.id}"><circle cx="6" cy="${y}" r="3.5" fill="${dotFill}"/>${text(16,y+4,r.id+(r.id===base.id?' 基准':''),'cmp-run-label'+(isBest?' is-best':''))}${barRect}${r.p0Latency&&range?line(lx(range[0]),y,lx(range[1]),y,'cmp-envelope cmp-stem')+line(lx(range[0]),y-5,lx(range[0]),y+5,'cmp-stem')+line(lx(range[1]),y-5,lx(range[1]),y+5,'cmp-stem'):''}${text(leftW-latReserve+10,y+4,Number.isFinite(r.p0Latency)?r.p0Latency+' μs':'待采集',isBest?'is-best':'')}${text(leftW-6,y+4,delta===null?'待采集':r.id===base.id?'基准':(Number(delta)>0?'+':'')+delta+'%',deltaCls,'end')}</g>`;
      }).join('');

    // ---------- Band 1 · 六项门禁轮廓（放大主体 + 双行无截断图例 + 基准线框退隐） ----------
    const ordered=[...cols].sort((a,b)=>(a.id===base.id?-1:b.id===base.id?1:0));
    const runStroke=r=>{
      if(isBaseRun(r))return isLight?'rgba(0,0,0,0.36)':'rgba(255,255,255,0.38)';
      const e=ev(r);
      if(Number.isFinite(r.p1RegressionPct)&&r.p1RegressionPct>reg)return '#fb7185';
      if(e.overall==='pass')return '#34d399';
      return '#818cf8';
    };
    const runRadarOpacity=r=>isBaseRun(r)?0.03:0.17;
    const radarPolys=ordered.map(r=>{
      const prof=inspectorCapabilityProfile(r), neutral=isBaseRun(r), color=runStroke(r);
      return `<polygon class="cmp-radar-poly${neutral?' is-baseline':''}" data-run="${r.id}" points="${radarPoints(prof.values)}" fill="${color}" fill-opacity="${runRadarOpacity(r)}" stroke="${color}" stroke-width="${neutral?1.2:1.9}"${neutral?' stroke-dasharray="4 3"':''}/>`;
    }).join('');
    const radarDots=ordered.map(r=>{
      const prof=inspectorCapabilityProfile(r), neutral=isBaseRun(r), color=runStroke(r);
      return prof.values.map((v,i)=>{
        const p=radarPoint(v,i), fail=prof.statuses[i]==='fail'&&!neutral;
        if(fail)return `<g class="cmp-radar-fail" data-run="${r.id}"><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="5" fill="none" stroke="#fb7185" stroke-width="1.6"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.2" fill="#fb923c"/></g>`;
        return `<circle class="cmp-radar-dot" data-run="${r.id}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${neutral?2:3}" fill="${color}" opacity="${neutral?0.7:1}"/>`;
      }).join('');
    }).join('');
    const radarGrid=[1/3,2/3,1].map(v=>`<polygon class="cmp-radar-grid" points="${radarPoints(Array(6).fill(v))}"/>`).join('')
      +RADAR_AXES.map((_,i)=>{const p=radarPoint(1,i);return `<line class="cmp-radar-spoke" x1="176" y1="107" x2="${p[0]}" y2="${p[1]}"/>`;}).join('')
      +RADAR_AXES.map(([,label],i)=>{const p=radarPoint(1.26,i);return `<text class="cmp-radar-axis" x="${p[0].toFixed(1)}" y="${(p[1]+4).toFixed(1)}" text-anchor="middle">${label}</text>`;}).join('');
    const radarSvg=`<svg class="cmp-radar" viewBox="22 4 308 206" role="img" aria-label="六项门禁对照雷达">${radarGrid}${radarPolys}${radarDots}</svg>`;
    const verdictOf=r=>{
      if(r.isRunning)return {t:'待采集',c:''};
      const e=ev(r);
      if(Number.isFinite(r.p1RegressionPct)&&r.p1RegressionPct>reg)return {t:`泛化 +${r.p1RegressionPct}% 越界`,c:'cmp-bad'};
      if(e.overall==='pass')return {t:'6/6 全通过',c:'cmp-good'};
      if(e.overall==='progress')return {t:`未达 ${Math.round(target)} μs`,c:''};
      return {t:e.badge||'待核查',c:''};
    };
    const legend=cols.map(r=>{
      const isBase=r.id===base.id, color=runStroke(r), vd=verdictOf(r);
      return `<div class="cmp-legend-row" tabindex="0" data-legend-run="${r.id}" style="--run-color:${color}" aria-label="${r.id} ${escapeHtml(vd.t)}"><div class="cmp-legend-top"><span class="cmp-legend-swatch${isBase?' is-dashed':''}"></span><span class="cmp-legend-id">${r.id}${isBase?'<small class="cmp-baseline-tag">基准</small>':''}</span></div><span class="cmp-legend-verdict ${vd.c}">${escapeHtml(vd.t)}</span></div>`;
    }).join('');

    // ---------- Band 2 · 多 Shape 退化（恢复原始分轮次 4 列矩阵，支持悬停同行横向联动） ----------
    const scenarios=[
      {key:'shape-0',name:'[32,4096]',sub:'主场景',kind:'speed',fn:r=>r.p0Latency&&base.p0Latency?(r.p0Latency/base.p0Latency-1)*100:null},
      {key:'shape-1',name:'[1,128]',sub:'小 Shape',kind:'regress',fn:r=>r.p1RegressionPct},
      {key:'shape-2',name:'+64 尾块',sub:'边界',kind:'regress',fn:r=>r.tailRegressionPct},
      {key:'shape-3',name:'[16,2048]',sub:'中场景',kind:'speed',fn:r=>r.p0MidLatency&&base.p0MidLatency?(r.p0MidLatency/base.p0MidLatency-1)*100:null}
    ];
    const SPEED_MAX=65, REG_MIN=-6, REG_MAX=12;
    const posReg=v=>(Math.max(REG_MIN,Math.min(REG_MAX,v))-REG_MIN)/(REG_MAX-REG_MIN)*100;
    const zeroPct=posReg(0), limitPct=posReg(reg);
    const shapeColsHtml=cols.map(r=>{
      const baseNeutral=isBaseRun(r);
      const rowsHtml=scenarios.map(scn=>{
        const regress=scn.kind==='regress';
        const v=scn.fn(r), has=Number.isFinite(v), violate=regress&&has&&v>reg;
        let bar='', txt='—', valCls='';
        if(has){
          txt=(v>0?'+':'')+v.toFixed(1)+'%';
          if(regress){
            const pv=posReg(v), leftPct=Math.min(zeroPct,pv), widthPct=Math.max(v===0?0:2.5,Math.abs(pv-zeroPct));
            const barCls=violate?'is-bad':(v>0?'is-warn':'is-good');
            if(widthPct>0)bar=`<i class="cmp-shape-bar ${barCls}" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%"></i>`;
          }else if(v!==0){
            const widthPct=Math.min(100,Math.abs(v)/SPEED_MAX*100);
            const barCls=v>0?'is-bad':'is-good';
            bar=`<i class="cmp-shape-bar ${barCls}" style="left:0%;width:${widthPct.toFixed(1)}%"></i>`;
          }
          valCls=violate?'cmp-bad':(v>0?'cmp-warn':(v<=-10?'cmp-good':''));
        }
        return `<div class="cmp-shape-row${violate?' is-violate':''}${fade(x=>scn.fn(x))}" data-row-key="${scn.key}" data-tip="${r.id} · ${scn.name} ${scn.sub} · ${has?txt:'待采集'} · ${regress?'相对固定 Shape 基线（红线 +'+reg.toFixed(1)+'%）':'相对 '+base.id}">
          <span class="cmp-shape-row-name">${scn.name}</span>
          <span class="cmp-shape-track">${regress?`<b class="cmp-shape-zero" style="left:${zeroPct.toFixed(1)}%"></b><b class="cmp-shape-limit" style="left:${limitPct.toFixed(1)}%"></b>`:`<b class="cmp-shape-zero" style="left:0%"></b>`}${bar}</span>
          <span class="cmp-shape-val ${valCls}">${txt}</span>
        </div>`;
      }).join('');
      return `<article class="cmp-card cmp-cell-card cmp-shape-col ${baseNeutral?'is-base-col':'is-cand-col'}">${rowsHtml}</article>`;
    }).join('');

    // ---------- Band 3 · 24 核横向条形图（100% 宽度响应式泳道 + 左侧 68px 对齐 Vec/Workspace） ----------
    const coreChart=r=>{
      if(r.isRunning)return `<div class="cmp-core-empty">等待设备采集</div>`;
      const skew=r.coreSkew;
      if(!Number.isFinite(skew))return `<div class="cmp-core-empty">未获得设备采样</div>`;
      const flat=skew<1.5;
      const loads=Array.from({length:24},(_,i)=>flat?80+(i*7%11)-5:i<12?90+(i*3%8):Math.round(92/(skew||2.46))+(i%4)-2);
      const mean=loads.reduce((a,b)=>a+b,0)/loads.length;
      const baseNeutral=isBaseRun(r);
      const isPass=ev(r).overall==='pass';
      const isHot=Number.isFinite(r.p1RegressionPct)&&r.p1RegressionPct>reg;
      const activeColor=baseNeutral
        ?(isLight?'#737373':'#a3a3a3')
        :(flat?(isPass?'#34d399':isHot?'#fb923c':'#38bdf8'):'#818cf8');
      const renderGroup=(label,slice,startIdx)=>`<div class="cmp-core-group">
        <span class="cmp-core-grp-label">${label}</span>
        <div class="cmp-core-lanes">${slice.map((v,j)=>{
          const lit=flat||(startIdx+j)<12;
          const pct=Math.max(3,Math.min(100,v));
          return `<span class="cmp-core-lane"><i style="width:${pct.toFixed(1)}%;background:${activeColor};opacity:${lit?(baseNeutral?0.85:0.92):0.28}"></i></span>`;
        }).join('')}</div>
      </div>`;
      return `<div class="cmp-core-chart" role="img" aria-label="24 核负载分布">
        ${renderGroup('CG 0–11',loads.slice(0,12),0)}
        ${renderGroup('CG 12–23',loads.slice(12,24),12)}
        <div class="cmp-core-mean-layer"><b class="cmp-core-mean" style="left:${Math.min(100,mean).toFixed(1)}%"></b></div>
      </div>`;
    };
    // 恢复原始单行横向片上内存（左标签 + 中间进度条带红线 + 右侧数值）
    const memory=(r,key,label,limit)=>{
      const n=r[key],bad=Number.isFinite(n)&&n>limit,near=Number.isFinite(n)&&!bad&&n>=limit*0.9;
      const fill=Number.isFinite(n)?Math.min(100,n/limit*100):0;
      const color=bad?'#fb7185':near?'#fb923c':(isBaseRun(r)?'var(--ss-text-muted)':runAccent(r));
      const cls=bad?'cmp-bad':near?'cmp-warn':'';
      return `<div class="cmp-memory-inline${fade(r=>r[key])}" data-row-key="mem-${key}" data-tip="${r.id} · ${label} ${value(n)} / ${limit} KB · 较 ${base.id} ${n==null||base[key]==null?'待采集':(n-base[key]>0?'+':'')+(n-base[key])+'KB'}"><span class="cmp-memory-label">${label}</span><div class="cmp-capacity"><i style="width:${fill.toFixed(1)}%;background:${color}"></i><b style="left:90%"></b></div><strong class="${cls}">${Number.isFinite(n)?n+' / '+limit+' KB':'待采集'}</strong></div>`;
    };

    const specLine=r=>{
      const acc=r.id==='#4'?'QK 舍入（演算假设）':'Acc FP32';
      const ring=(r.id==='#2'||r.id==='#11')?'Ring 复用 · ':'';
      const fast=r.id==='#11'?'t_dim≤4 · ':'';
      return `${fast}${ring}${acc} · WS ${value(r.workspaceKB)} KB`;
    };
    const bestEval=D.evaluateRun(bestRun,c);
    const bestPassCount=getPassCount(bestEval);
    const bestLat=Number.isFinite(bestRun.p0Latency)?bestRun.p0Latency.toFixed(1):'—';
    const bestDeltaNum=Number.isFinite(bestRun.p0Latency)&&Number.isFinite(base.p0Latency)&&bestRun.id!==base.id?((bestRun.p0Latency-base.p0Latency)/base.p0Latency)*100:null;
    const bestDelta=bestDeltaNum!==null?bestDeltaNum.toFixed(1)+'%':null;
    const bestPassAll=bestPassCount===6;
    const bestStatusText=bestPassAll?'6/6 全通过':`${bestPassCount}/6 门禁通过`;
    const bestSummaryNote=compareRunTitle(bestRun);
    const heroHeadline=bestDeltaNum!==null&&bestDeltaNum<0
      ?`${bestRun.id} ${bestSummaryNote}将延迟压低 ${Math.abs(bestDeltaNum).toFixed(1)}%`
      :`端到端延迟 · ${bestRun.id} ${bestSummaryNote}`;
    const heroTone=bestPassAll?'is-pass':(bestDeltaNum!==null&&bestDeltaNum<0?'is-improve':'');
    const targetGapText=Number.isFinite(bestRun.p0Latency)
      ?(bestRun.p0Latency<=target?`优于目标 ${(target-bestRun.p0Latency).toFixed(1)} μs`:`距 ${Math.round(target)} μs 目标差 ${(bestRun.p0Latency-target).toFixed(1)} μs`)
      :'等待性能采集';

    container.innerHTML=`<div class="cmp-workspace cmp-bento ${state.diffOnly!==false?'cmp-diff-only':''}" style="--compare-count:${cols.length}">
      <div class="cmp-controls">${cols.map(r=>`<span class="cmp-chip ${r.id===base.id?'is-baseline':''}" style="--run-color:${runAccent(r)}"><button class="cmp-chip-id" data-baseline="${r.id}" aria-pressed="${r.id===base.id}" data-tip="${r.id===base.id?'当前对比基准':'点击设为对比基准'}"><i aria-hidden="true"></i><b>${r.id}</b></button>${r.id===base.id?'<small class="cmp-chip-base">基准</small>':''}${cols.length>2?`<button class="cmp-chip-x" data-remove="${r.id}" data-tip="移除 ${r.id}" aria-label="移除 ${r.id}">×</button>`:''}</span>`).join('')}<span class="cmp-controls-sep" aria-hidden="true"></span><details class="cmp-picker"><summary>+ 添加</summary><div>${available.map(r=>`<button data-add="${r.id}" ${ids.includes(r.id)||cols.length>=4?'disabled':''}>${r.id} · ${escapeHtml(r.shortLabel||r.title||'候选')}</button>`).join('')}</div></details><button class="cmp-text-ctl" data-preset="#0,#3,#10,#11" data-tip="关键里程碑 (#0·#3·#10·#11)">里程碑</button><button class="cmp-text-ctl" data-preset="#10,#11" data-tip="终局取舍 (#10 vs #11)">#10 vs #11</button><label class="cmp-toggle"><input id="compareDiffOnly" type="checkbox" ${state.diffOnly!==false?'checked':''}/>仅高亮差异项</label></div>

      <div class="cmp-bento-hero" data-band="outcome">
        <article class="cmp-card cmp-card-hero ${heroTone}">
          <div class="cmp-card-head">
            <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M9 1.5 3.5 9h4.2L7 14.5 12.5 7H8.3L9 1.5Z"/></svg></span>${escapeHtml(heroHeadline)}</h3>
            <span class="cmp-card-tip" data-tip="端到端延迟 · 目标 ≤${target} μs · 契约 ${c.version}" aria-label="查看口径">i</span>
          </div>
          <div class="cmp-hero-body">
            <div class="cmp-hero-kpi">
              <div class="cmp-hero-metric ${heroTone}">
                <span>${bestRun.id} 最优</span>
                <strong>${bestLat}<small class="cmp-hero-unit">μs</small>${bestDeltaNum!==null&&bestDeltaNum<0?'<em class="cmp-hero-down">↓</em>':''}</strong>
              </div>
              <div class="cmp-hero-subrow">
                ${bestDelta?`<span class="cmp-hero-delta ${bestDeltaNum<0?'is-good':''}">${bestDelta}</span>`:''}
                ${bestRun.id!==base.id&&Number.isFinite(base.p0Latency)?`<span class="cmp-hero-vs">vs ${base.id} (${base.p0Latency.toFixed(1)} μs)</span>`:''}
              </div>
              <div class="cmp-hero-status-row">
                <span class="cmp-hero-gate ${bestPassAll?'is-good':'is-warn'}">${bestStatusText}</span>
                <span class="cmp-hero-gap">${escapeHtml(targetGapText)}</span>
              </div>
            </div>
            <div class="cmp-hero-chart">
              ${svg(leftW,topY+plotH+6,latency,'延迟与样本包络')}
            </div>
          </div>
        </article>

        <article class="cmp-card cmp-card-radar">
          <div class="cmp-card-head">
            <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><polygon points="8,1.5 13.8,4.8 13.8,11.2 8,14.5 2.2,11.2 2.2,4.8"/></svg></span>六项门禁轮廓</h3>
            <span class="cmp-card-tip" data-tip="多维取舍 · 泛化退化上限 ≤+${reg.toFixed(1)}%" aria-label="查看口径">i</span>
          </div>
          <div class="cmp-radar-wrap">
            <div class="cmp-radar-stage">${radarSvg}</div>
            <div class="cmp-legend">${legend}</div>
          </div>
        </article>
      </div>

      <div class="cmp-matrix-head" aria-label="分轮次细项对照">
        <div class="cmp-matrix-head-top">
          <span class="cmp-matrix-kicker">分轮次细项对照</span>
          <span class="cmp-matrix-meta">${cols.length} 轮并排 · 悬停同行横向联动</span>
        </div>
        <div class="cmp-columns cmp-open-cols cmp-matrix-cols">${cols.map(r=>{
          const baseNeutral=isBaseRun(r);
          return `<div class="cmp-card cmp-matrix-col ${baseNeutral?'is-base-col':'is-cand-col'}">
            <div class="cmp-matrix-col-row">
              <span class="cmp-matrix-id" style="--run-color:${runAccent(r)}"><i aria-hidden="true"></i><strong>${r.id}</strong>${baseNeutral?'<small>基准</small>':''}</span>
              <span class="cmp-matrix-lat">${Number.isFinite(r.p0Latency)?r.p0Latency+' μs':'待采集'}</span>
            </div>
            <div class="cmp-matrix-title">${escapeHtml(compareRunTitle(r))}</div>
          </div>`;
        }).join('')}</div>
      </div>

      <section class="cmp-matrix-band" data-band="shapes">
        <div class="cmp-band-head">
          <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M2 12h12M3.5 9.5 6.5 6l3 2.5L13 4"/></svg></span>多 Shape 退化</h3>
          <div class="cmp-head-actions">
            <span class="cmp-head-meta">边界红线 +${reg.toFixed(1)}%</span>
            <span class="cmp-card-tip" data-tip="泛化边界 · 红线 +${reg.toFixed(1)}% · 蓝为优化，珊瑚橙为退化" aria-label="查看口径">i</span>
          </div>
        </div>
        <div class="cmp-matrix-grid">${shapeColsHtml}</div>
      </section>

      <section class="cmp-matrix-band" data-band="hardware">
        <div class="cmp-band-head">
          <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg></span>核间负载与内存占用</h3>
          <div class="cmp-head-actions">
            <button type="button" class="cmp-head-link" id="cmpCounterToggle" aria-expanded="false">原始 Counter 明细 ▸</button>
            <span class="cmp-card-tip" data-tip="硬件资源 · CG 0–23 归一化负载分布与 Vec / Workspace 占用" aria-label="查看口径">i</span>
          </div>
        </div>
        <div class="cmp-matrix-grid">${cols.map(r=>{
          const skew=r.coreSkew,flat=Number.isFinite(skew)&&skew<1.5,baseNeutral=isBaseRun(r);
          const skewCls=baseNeutral?'is-base':(flat?'is-good':'is-active');
          return `<article class="cmp-card cmp-cell-card cmp-hw-cell ${baseNeutral?'is-base-col':'is-cand-col'}">
            <div class="cmp-hw-skew-row">
              <span class="cmp-hw-skew-label ${skewCls}${fade(r=>r.coreSkew)}">${Number.isFinite(skew)?(flat?'核间均衡':'核间不均'):'待采集'}</span>
              <strong class="cmp-hw-skew-val ${skewCls}${fade(r=>r.coreSkew)}">${Number.isFinite(skew)?skew.toFixed(2)+'×':'—'}</strong>
            </div>
            <div class="cmp-core${fade(r=>r.coreSkew)}" data-tip="${r.id} · Core 0..23 负载分布 · ${flat?'24 核均衡映射':'CG 0–11 满载，CG 12–23 低载不均 '+value(skew)+'×'}">${coreChart(r)}</div>
            <div class="cmp-mem-group">${memory(r,'vecKB','Vec',c.vecLimitKB)}${memory(r,'workspaceKB','Workspace',c.maxWorkspaceKB)}</div>
          </article>`;
        }).join('')}</div>
        <div class="cmp-card cmp-drawer-panel" id="cmpCounterPanel" hidden>
          <div class="cmp-columns">${cols.map(r=>`<div><strong>${r.id}</strong>${[['MTE2 Stall','mte2'],['MTE3','mte3'],['AIV Time','aiv_time'],['Core Skew','core_skew'],['Vec Conflict','vec_resc_cflt'],['ICache Miss','icache_miss'],['Vector Util',null],['Cube Util',null],['L2 Hit Rate',null],['Scalar Wait',null],['Sync Barrier',null]].map(([l,k])=>`<div class="cmp-counter${fade(r=>r.counters?.[k])}"><span>${l}</span><span>${value(r.counters?.[k])}</span></div>`).join('')}</div>`).join('')}</div>
        </div>
      </section>

      <section class="cmp-matrix-band" data-band="structure">
        <div class="cmp-band-head">
          <h3><span class="cmp-head-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5"/></svg></span>结构改动微图</h3>
          <div class="cmp-head-actions">
            <button type="button" class="cmp-head-link" id="cmpDiffToggle" aria-expanded="false">源码 Diff ▸</button>
            <span class="cmp-card-tip" data-tip="机制演进 · Tensor → OP → Core 正式图元拓扑" aria-label="查看口径">i</span>
          </div>
        </div>
        <div class="cmp-matrix-grid">${cols.map(r=>{
          const baseNeutral=isBaseRun(r);
          return `<article class="cmp-card cmp-cell-card cmp-sch-col ${baseNeutral?'is-base-col':'is-cand-col'}">
            <div class="cmp-sch-stage ${fade(r=>specLine(r))}">${compareSchematic(r)}</div>
            <div class="cmp-sch-foot">
              <span class="cmp-spec-line">${escapeHtml(specLine(r))}</span>
              <div class="cmp-tools-inline">
                <button data-compare-tool="pass-inspector" data-run="${r.id}">Pass ↗</button>
                <button data-compare-tool="perf-lane" data-run="${r.id}">Perf ↗</button>
                <button data-compare-tool="compute-explorer" data-run="${r.id}">Compute ↗</button>
              </div>
            </div>
          </article>`;
        }).join('')}</div>
        <div class="cmp-card cmp-drawer-panel" id="cmpDiffPanel" hidden>
          ${cols.filter(r=>r.id!==base.id).map(r=>`<h4>${r.id} · ${escapeHtml(r.shortLabel||r.title||'候选')}</h4><pre class="cmp-source">${escapeHtml('- '+(base.codeSnippet||base.summary||'无绑定源码')+'\n+ '+(r.codeSnippet||r.summary||'尚未绑定源码'))}</pre>`).join('')}
          <details><summary>完整 PyPTO 变更依据</summary>${D.CODE_DIFF_HUNKS.map(h=>`<h4>${escapeHtml(h.title)}</h4><pre class="cmp-source">${h.lines.map(l=>escapeHtml((l.type==='add'?'+ ':l.type==='del'?'- ':'  ')+l.text)).join('\n')}</pre>`).join('')}</details>
        </div>
      </section></div>`;
    // v50: verify each structural schematic keeps the exact 340/132 aspect ratio.
    requestAnimationFrame(()=>container.querySelectorAll('.cmp-schematic').forEach(s=>{
      const box=s.getBoundingClientRect();
      if(box.height)s.dataset.aspectDelta=Math.abs(box.width/box.height-340/132).toFixed(3);
    }));
    // Radar ↔ legend focus/hover linkage: thicken the active round, dim the rest.
    const setRadarHighlight=(rid,on)=>{
      const radar=container.querySelector('.cmp-radar');
      if(!radar)return;
      radar.querySelectorAll('.cmp-radar-poly,.cmp-radar-dot,.cmp-radar-fail').forEach(el=>{
        const match=el.getAttribute('data-run')===rid;
        el.classList.toggle('is-dim',on&&!match);
        el.classList.toggle('is-active',on&&match);
      });
    };
    container.querySelectorAll('.cmp-legend-row').forEach(row=>{
      const rid=row.dataset.legendRun;
      row.addEventListener('mouseenter',()=>setRadarHighlight(rid,true));
      row.addEventListener('mouseleave',()=>setRadarHighlight(rid,false));
      row.addEventListener('focus',()=>setRadarHighlight(rid,true));
      row.addEventListener('blur',()=>setRadarHighlight(rid,false));
    });
    // Cross-column horizontal row guide: hovering a shape or memory row highlights
    // the exact same metric row horizontally across all compared rounds.
    const setRowHighlight=(key,on)=>{
      const scope=key.startsWith('shape-')?container.querySelector('[data-band="shapes"]'):container.querySelector('[data-band="hardware"]');
      if(!scope)return;
      scope.classList.toggle('has-row-focus',on);
      scope.querySelectorAll('[data-row-key]').forEach(el=>{
        el.classList.toggle('is-row-focus',on&&el.dataset.rowKey===key);
      });
    };
    container.querySelectorAll('[data-row-key]').forEach(row=>{
      const key=row.dataset.rowKey;
      row.addEventListener('mouseenter',()=>setRowHighlight(key,true));
      row.addEventListener('mouseleave',()=>setRowHighlight(key,false));
    });
    container.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{state.diffRunIds=b.dataset.preset.split(',');state.diffBaseline=state.diffRunIds[0];saveViewState();renderDiffView();});
    container.querySelectorAll('[data-baseline]').forEach(b=>b.onclick=()=>{state.diffBaseline=b.dataset.baseline;saveViewState();renderDiffView();});
    container.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{state.diffRunIds=ids.filter(id=>id!==b.dataset.remove);saveViewState();renderDiffView();});
    container.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{state.diffRunIds.push(b.dataset.add);saveViewState();renderDiffView();});
    $('compareDiffOnly').onchange=e=>{state.diffOnly=e.target.checked;container.querySelector('.cmp-workspace').classList.toggle('cmp-diff-only',state.diffOnly);};
    container.querySelectorAll('[data-compare-tool]').forEach(b=>b.onclick=()=>{state.selectedRunId=b.dataset.run;openSingleToolModal(b.dataset.compareTool,available.find(r=>r.id===b.dataset.run));const iframe=$('toolModalIframe');if(iframe)iframe.dataset.run=b.dataset.run;});
    const bindPanelToggle=(btnId,panelId,labelText)=>{
      const btn=$(btnId),panel=$(panelId);
      if(!btn||!panel)return;
      btn.onclick=()=>{
        const open=panel.hidden;
        panel.hidden=!open;
        btn.setAttribute('aria-expanded',String(open));
        btn.textContent=`${labelText} ${open?'▾':'▸'}`;
      };
    };
    bindPanelToggle('cmpCounterToggle','cmpCounterPanel','Counter');
    bindPanelToggle('cmpDiffToggle','cmpDiffPanel','源码 Diff');
  }

  return { compareRunTitle, renderDiffView };
}
