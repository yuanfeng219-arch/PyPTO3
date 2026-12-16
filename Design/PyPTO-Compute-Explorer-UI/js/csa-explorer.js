/* CSA scene adapter. The shared graph pattern owns node rendering, selection and camera input. */
(function (global) {
  'use strict';
  const model=global.PtoCsaModel, objects=model.objects;
  const qkPvId='sparse/attention/qk-pv';
  const compressorId='cache/main', qProjectionId='input/q', qkPlanId='sparse/attention/plan';
  const isKernelStageId=id=>id===compressorId||id===qProjectionId||(id===qkPlanId&&!!global.PtoCsaQkPlanModel);
  const stageControllers=new Map(), stageRanks=new Map();
  let activeKernelStage=null;
  // 各视图分别保存展示阶段；Shared Focus 只记录明确选中的计算对象。
  const state={open:false,tab:'assignment',focus:null,rank:0,activeStoryAct:null,analysisLens:'runtime',peekStatic:false,assignmentStage:qkPvId,pipelineStage:qkPvId,graphStage:qkPvId,graphScale:'structure',pipelineScale:'instances',
    views:{assignment:{scope:'overall',topic:'gather',camera:null},pipeline:{scope:'overall',topic:'gather',camera:null},graph:{scope:'local',camera:null,expanded:[],overlays:{data:true,control:true},nodeId:null,edgeId:null,inspectorOpen:false,projectedFocusKey:null}}};
  const effectiveLens=()=>state.peekStatic?'static':state.analysisLens;
  const tabs=['graph','assignment','pipeline'];
  let root, controller, semanticController, qkController, qkPipelineController, stageViewsController, graphInstanceController, trigger, previousInert=[], graph;
  // Remembers the concrete hb/segment behind a canonical symbol while the
  // structure view (which has no multiplicity) is showing.
  let retainedInstanceSelection=null;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const titles={assignment:'Rank / Data Assignment',pipeline:'Distributed Execution',graph:'CSA Graph'};

  // ---- Unified Scrubbable Morph Engine (Assignment <-> Pipeline & Graph <-> Assignment) ----
  // Exactly one morph/scrub may be in flight. Both live slider scrubbing and click-triggered
  // auto-play share the same applyMorphProgress(t) renderer for 100% consistent visual curves.
  let activeMorph=null;
  const incoreMorph=global.PtoCsaIncoreMorph;
  let scrubOrigin=null;
  function captureIncore(view){
    if(activeKernelStage||!incoreMorph)return null;
    if(view==='graph'?state.graphStage!==qkPvId:
      view!=='pipeline'||state.pipelineStage!==qkPvId||state.pipelineScale!=='instances')return null;
    return incoreMorph.capture(root,view,state.graphScale==='structure');
  }
  function playIncore(source){
    if(!source||activeKernelStage||state.tab==='assignment')return;
    const template=state.graphScale==='structure';
    incoreMorph.play(source,root,state.tab,template,template?semanticController:graphInstanceController);
  }
  function openStaticItem(itemId,selectItem){
    cancelActiveMorph();
    const source=captureIncore('graph');
    selectItem(itemId);
    state.tab='pipeline';
    state.pipelineStage=qkPvId;
    state.pipelineScale='instances';
    render();
    playIncore(source);
  }
  const clamp01=v=>v<0?0:v>1?1:v;
  const lerp=(a,b,t)=>a+(b-a)*t;
  const easeOutCubic=p=>1-Math.pow(1-clamp01(p),3);
  const easeInOut=p=>{const u=clamp01(p);return u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;};
  function parseRgba(str){
    const m=String(str||'').match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
    if(!m)return [140,150,165,1];
    return [Number(m[1]),Number(m[2]),Number(m[3]),m[4]==null?1:Number(m[4])];
  }
  function lerpRgba(a,b,t){
    const r=Math.round(lerp(a[0],b[0],t));
    const g=Math.round(lerp(a[1],b[1],t));
    const bl=Math.round(lerp(a[2],b[2],t));
    const al=lerp(a[3],b[3],t);
    return al>=0.999?`rgb(${r},${g},${bl})`:`rgba(${r},${g},${bl},${al.toFixed(3)})`;
  }
  function clearMorphLayers(m){
    [m.fromHost,m.toHost].forEach(h=>{
      if(!h)return;
      h.style.opacity='';
      h.style.transform='';
      h.style.willChange='';
      delete h.dataset.scrubLayer;
    });
    if(root){
      delete root.dataset.csaScrubbing;
      root.querySelectorAll('.p9-morph-path[data-settling]').forEach(p=>p.removeAttribute('data-settling'));
      root.querySelectorAll('.p9-morph-path[data-dragging]').forEach(p=>p.removeAttribute('data-dragging'));
    }
  }
  function cancelActiveMorph(restoreTab){
    incoreMorph?.cancel();
    scrubOrigin=null;
    if(!activeMorph)return;
    const m=activeMorph;activeMorph=null;
    m.settled=true;
    if(m.rafId){try{cancelAnimationFrame(m.rafId);}catch(_){}}
    if(m.settleRafId){try{cancelAnimationFrame(m.settleRafId);}catch(_){}}
    (m.hiddenTargets||[]).forEach(el=>{try{el.style.visibility='';}catch(_){}});
    try{m.stage?.remove();}catch(_){}
    clearMorphLayers(m);
    if(restoreTab&&tabs.includes(restoreTab)){
      state.tab=restoreTab;
      if(m.fromHost&&m.toHost){
        const keepFrom=restoreTab===m.fromView;
        m.fromHost.hidden=!keepFrom;
        m.toHost.hidden=keepFrom;
      }
    }
    try{delete document.documentElement.dataset.csaMorphActive;}catch(_){}
  }
  function sampleMorphNodes(host){
    if(!host)return [];
    const out=[];
    host.querySelectorAll('[data-morph-lane][data-morph-role]').forEach(el=>{
      const r=el.getBoundingClientRect();
      if(!(r.width>0&&r.height>0))return;
      const cs=getComputedStyle(el);
      const rawColor=(el instanceof SVGElement&&cs.fill&&cs.fill!=='none'&&cs.fill.startsWith('rgb'))?cs.fill:(cs.color||'#8c96a5');
      const maxBr=Math.min(r.width,r.height)/2;
      const br=Math.min(parseFloat(cs.borderRadius)||0,maxBr);
      out.push({
        el,
        key:(el.dataset.morphRole||'')+':'+(el.dataset.morphLane||''),
        lane:el.dataset.morphLane,role:el.dataset.morphRole,
        count:el.dataset.morphCount,sbRatio:el.dataset.morphSbRatio,mode:el.dataset.morphMode,
        rect:{left:r.left,top:r.top,width:r.width,height:r.height},
        borderRadius:br,
        font:{size:parseFloat(cs.fontSize)||11,rgba:parseRgba(rawColor)},
      });
    });
    return out;
  }
  function syncP9SliderProgress(fromView,toView,t){
    if(!root)return;
    const graphPath=root.querySelector('.p9-morph-path[data-path="graph"]');
    const pipelinePath=root.querySelector('.p9-morph-path[data-path="pipeline"]');
    let gProg=0,pProg=0;
    if(fromView==='assignment'&&toView==='pipeline')pProg=t*100;
    else if(fromView==='pipeline'&&toView==='assignment')pProg=(1-t)*100;
    else if(fromView==='assignment'&&toView==='graph')gProg=t*100;
    else if(fromView==='graph'&&toView==='assignment')gProg=(1-t)*100;
    if(graphPath){
      graphPath.style.setProperty('--progress',gProg.toFixed(2)+'%');
      graphPath.dataset.active=gProg>0.5?'true':'false';
      const tr=graphPath.querySelector('.p9-morph-track');
      if(tr)tr.setAttribute('aria-valuenow',String(Math.round(gProg)));
    }
    if(pipelinePath){
      pipelinePath.style.setProperty('--progress',pProg.toFixed(2)+'%');
      pipelinePath.dataset.active=pProg>0.5?'true':'false';
      const tr=pipelinePath.querySelector('.p9-morph-track');
      if(tr)tr.setAttribute('aria-valuenow',String(Math.round(pProg)));
    }
  }
  function applyMorphProgress(t){
    const m=activeMorph;
    if(!m||m.settled)return;
    const clamped=clamp01(t);
    m.t=clamped;
    if(m.kind==='pairs'){
      const forward=m.fromView==='assignment';
      // The same timeline drives scrubbing and clicks. Geometry is time-reversed
      // exactly: compact travel then growth, or contraction then compact travel.
      if(m.fromHost)m.fromHost.style.opacity=String(1-easeInOut(clamped/.5));
      if(m.toHost)m.toHost.style.opacity=String(easeInOut((clamped-.5)/.5));
      for(const it of m.items){
        const localT=clamped;
        const posT=forward?easeInOut(localT/.5):easeInOut((localT-.5)/.5);
        const sizeT=forward?easeInOut((localT-.5)/.5):easeInOut(localT/.5);
        const x=lerp(it.src.rect.left,it.dst.rect.left,posT);
        const h=lerp(it.src.rect.height,it.dst.rect.height,sizeT);
        const cy=lerp(it.src.rect.top+it.src.rect.height/2,it.dst.rect.top+it.dst.rect.height/2,posT);
        const y=cy-h/2;
        it.ghost.style.transform=`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
        it.ghost.style.height=h.toFixed(2)+'px';
        if(it.role==='lane-sc-bar'){
          const w=lerp(it.src.rect.width,it.dst.rect.width,sizeT);
          it.ghost.style.width=w.toFixed(2)+'px';
          it.ghost.style.borderRadius=lerp(it.src.borderRadius,it.dst.borderRadius,sizeT).toFixed(2)+'px';
        }else if(it.role==='lane-count'){
          it.ghost.style.fontSize=lerp(it.src.font.size,it.dst.font.size,sizeT).toFixed(2)+'px';
          it.ghost.style.color=lerpRgba(it.src.font.rgba,it.dst.font.rgba,sizeT);
          if(it.fromSuffix)it.fromSuffix.style.opacity=String(1-easeInOut((localT-.32)/.18));
          if(it.toSuffix)it.toSuffix.style.opacity=String(easeInOut((localT-.5)/.18));
        }
      }
    }else if(m.kind==='crossfade'){
      if(m.fromHost){
        m.fromHost.style.opacity=String(clamp01(1-clamped));
        m.fromHost.style.transform=`scale(${(1-0.015*clamped).toFixed(4)})`;
      }
      if(m.toHost){
        m.toHost.style.opacity=String(clamp01(clamped));
        m.toHost.style.transform=`scale(${(0.985+0.015*clamped).toFixed(4)})`;
      }
    }
    if(typeof m.onProgress==='function')m.onProgress(clamped);
  }
  function finalizeMorph(finalView){
    const m=activeMorph;
    if(!m)return;
    activeMorph=null;
    m.settled=true;
    if(m.rafId){try{cancelAnimationFrame(m.rafId);}catch(_){}}
    if(m.settleRafId){try{cancelAnimationFrame(m.settleRafId);}catch(_){}}
    (m.hiddenTargets||[]).forEach(el=>{try{el.style.visibility='';}catch(_){}});
    try{m.stage?.remove();}catch(_){}
    clearMorphLayers(m);
    const target=tabs.includes(finalView)?finalView:m.fromView;
    const prevTab=state.tab;
    state.tab=target;
    if(root)root.dataset.csaMorphJustSettled='1';
    const needsFullRender=!!m.incoreSource||(target==='graph'&&!semanticController)||(m.kind==='crossfade'&&m.fromView==='graph'&&target==='assignment')||(m.kind==='crossfade'&&m.toView==='graph'&&target==='assignment');
    if(needsFullRender){
      try{delete document.documentElement.dataset.csaMorphActive;}catch(_){}
      render();
    }else{
      const keepFrom=target===m.fromView;
      if(m.fromHost)m.fromHost.hidden=!keepFrom;
      if(m.toHost)m.toHost.hidden=keepFrom;
      if(target!=='assignment')qkController?.pause();
      if(target==='assignment')navigationReturn=null;
      syncP9Slider(state.tab);
      chrome();
      try{delete document.documentElement.dataset.csaMorphActive;}catch(_){}
    }
    if(target===m.toView)playIncore(m.incoreSource);
    if(typeof m.onDone==='function'){try{m.onDone(target,prevTab);}catch(_){}}
  }
  function beginViewScrub(fromView,toView,opts){
    leaveAssignment();
    if(!root||!tabs.includes(fromView)||!tabs.includes(toView)||fromView===toView)return false;
    const reduced=!!(global.matchMedia&&global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if(reduced)return false;
    // Both slider hosts pivot through an instant Assignment switch. Only
    // consume that origin for the immediately following cross-track drag.
    const origin=scrubOrigin;
    cancelActiveMorph();
    const incoreSource=fromView==='assignment'&&origin?.view!==toView&&
      (toView==='graph'||toView==='pipeline')?origin:null;
    const isApPair=(fromView==='assignment'&&toView==='pipeline')||(fromView==='pipeline'&&toView==='assignment');
    const isGaPair=(fromView==='graph'&&toView==='assignment')||(fromView==='assignment'&&toView==='graph');
    if(!isApPair&&!isGaPair)return false;
    if(isApPair&&!incoreSource){
      const qkReady=state.assignmentStage===qkPvId&&state.pipelineStage===qkPvId&&!activeKernelStage;
      if(!qkReady)return false;
      const fromHost=root.querySelector(fromView==='assignment'?'.csa-qk-host':'.csa-qk-pipeline-host');
      const toHost=root.querySelector(toView==='assignment'?'.csa-qk-host':'.csa-qk-pipeline-host');
      if(!fromHost||!toHost)return false;
      // Ensure source host is mounted and visible before sampling.
      if(fromHost.hidden){
        if(fromView==='assignment')ensureQkController(fromHost);
        else ensureQkPipelineController(fromHost);
        fromHost.hidden=false;
      }
      const first=sampleMorphNodes(fromHost);
      if(!first.length)return false;
      document.documentElement.dataset.csaMorphActive='1';
      root.dataset.csaScrubbing='1';
      if(toView==='assignment')ensureQkController(toHost);
      else ensureQkPipelineController(toHost);
      fromHost.hidden=false;
      toHost.hidden=false;
      fromHost.dataset.scrubLayer='from';
      toHost.dataset.scrubLayer='to';
      fromHost.style.willChange='opacity';
      toHost.style.willChange='opacity';
      void toHost.offsetHeight;
      const dstMap=new Map(sampleMorphNodes(toHost).map(n=>[n.key,n]));
      const pairs=[];
      first.forEach(src=>{const dst=dstMap.get(src.key);if(dst)pairs.push({src,dst,role:src.role,lane:src.lane});});
      if(!pairs.length){
        toHost.hidden=true;
        delete fromHost.dataset.scrubLayer;
        delete toHost.dataset.scrubLayer;
        delete root.dataset.csaScrubbing;
        delete document.documentElement.dataset.csaMorphActive;
        return false;
      }
      const stage=document.createElement('div');
      stage.className='csa-morph-stage';
      stage.setAttribute('aria-hidden','true');
      document.body.appendChild(stage);
      const hiddenTargets=[],items=[];
      pairs.forEach(pair=>{
        const {src,dst}=pair;
        src.el.style.visibility='hidden';
        dst.el.style.visibility='hidden';
        hiddenTargets.push(src.el,dst.el);
        const stagger=0;
        if(pair.role==='lane-sc-bar'){
          const ghost=document.createElement('div');
          ghost.className='csa-morph-ghost csa-morph-sc-bar';
          ghost.dataset.morphLane=pair.lane;
          ghost.dataset.morphRole=pair.role;
          const mode=dst.mode||src.mode||'runtime';
          if(mode==='static'){
            ghost.classList.add('is-static');
          }else{
            const ratio=Number(dst.sbRatio??src.sbRatio??0);
            const sb=document.createElement('span');sb.className='is-sb0';sb.style.width=(ratio*100).toFixed(3)+'%';
            const cmp=document.createElement('span');cmp.className='is-cmp';cmp.style.width=((1-ratio)*100).toFixed(3)+'%';
            ghost.append(sb,cmp);
          }
          stage.appendChild(ghost);
          items.push({role:pair.role,lane:pair.lane,stagger,src,dst,ghost,fromSuffix:null,toSuffix:null});
        }else if(pair.role==='lane-count'){
          const ghost=document.createElement('div');
          ghost.className='csa-morph-ghost csa-morph-count';
          ghost.dataset.morphLane=pair.lane;
          ghost.dataset.morphRole=pair.role;
          const num=document.createElement('span');num.className='csa-morph-count-num';num.textContent=String(dst.count??src.count??'0');
          const suffix=document.createElement('span');suffix.className='csa-morph-count-suffix';
          const fromSuffix=document.createElement('span');fromSuffix.className='is-from';fromSuffix.textContent=fromView==='assignment'?'valid':'tasks';
          const toSuffix=document.createElement('span');toSuffix.className='is-to';toSuffix.textContent=fromView==='assignment'?'tasks':'valid';
          suffix.append(fromSuffix,toSuffix);
          ghost.append(num,suffix);
          stage.appendChild(ghost);
          items.push({role:pair.role,lane:pair.lane,stagger,src,dst,ghost,fromSuffix,toSuffix});
        }
      });
      activeMorph={
        kind:'pairs',fromView,toView,fromHost,toHost,stage,items,hiddenTargets,
        t:0,targetT:0,rafId:0,settleRafId:0,settled:false,
        onProgress:opts?.onProgress||null,onDone:opts?.onDone||null
      };
      applyMorphProgress(0);
      return true;
    }
    // Graph <-> Assignment lightweight crossfade + subtle scale scrub
    const graphHost=root.querySelector(incoreSource&&toView==='pipeline'?'.csa-qk-pipeline-host':
      incoreSource&&state.graphScale==='instances'?'.csa-graph-instance-host':'.csa-workspace');
    const assignHost=state.assignmentStage===qkPvId&&!activeKernelStage?root.querySelector('.csa-qk-host'):root.querySelector('.csa-stage-host:not(.csa-kvsp-host)');
    if(!graphHost||!assignHost)return false;
    const fromHost=fromView==='graph'?graphHost:assignHost;
    const toHost=toView==='graph'?graphHost:assignHost;
    document.documentElement.dataset.csaMorphActive='1';
    root.dataset.csaScrubbing='1';
    if(toView==='assignment'&&state.assignmentStage===qkPvId&&!activeKernelStage){
      ensureQkController(assignHost);
    }else if(incoreSource&&toView==='pipeline'){
      state.pipelineStage=qkPvId;
      ensureQkPipelineController(toHost);
    }else if(toView==='graph'){
      // Render graph into .csa-workspace without destroying assignment host DOM.
      // Sync the shared stage scope before render so the scoped model, camera fit
      // and edge-label placement all measure a real (unhidden) container.
      state.graphStage=(fromView==='assignment'?state.assignmentStage:state.pipelineStage)||qkPvId;
      activeKernelStage=isKernelStageId(state.graphStage)?state.graphStage:null;
      const v=state.views.graph,shared=sharedGraphStages[state.graphStage];
      v.camera=null;
      v.expanded=state.graphStage==='all'?[]:shared?shared.baseExpanded.slice():[];
      const savedTab=state.tab;
      state.tab='graph';
      graphHost.hidden=false;
      render();
      state.tab=savedTab;
      if(root)root.dataset.activeTab=savedTab;
    }
    fromHost.hidden=false;
    toHost.hidden=false;
    fromHost.dataset.scrubLayer='from';
    toHost.dataset.scrubLayer='to';
    fromHost.style.willChange='opacity, transform';
    toHost.style.willChange='opacity, transform';
    activeMorph={
      kind:'crossfade',incoreSource,fromView,toView,fromHost,toHost,stage:null,items:[],hiddenTargets:[],
      t:0,targetT:0,rafId:0,settleRafId:0,settled:false,
      onProgress:opts?.onProgress||null,onDone:opts?.onDone||null
    };
    applyMorphProgress(0);
    return true;
  }
  function updateViewScrub(t){
    const m=activeMorph;
    if(!m||m.settled)return;
    if(m.settleRafId){try{cancelAnimationFrame(m.settleRafId);}catch(_){}m.settleRafId=0;}
    m.targetT=clamp01(Number(t)||0);
    if(!m.rafId){
      m.rafId=requestAnimationFrame(()=>{
        if(!activeMorph||activeMorph!==m||m.settled)return;
        m.rafId=0;
        applyMorphProgress(m.targetT);
      });
    }
  }
  function endViewScrub(commitTargetView,opts){
    const m=activeMorph;
    if(!m||m.settled)return;
    if(m.rafId){
      try{cancelAnimationFrame(m.rafId);}catch(_){}
      m.rafId=0;
      applyMorphProgress(m.targetT);
    }
    if(m.settleRafId){try{cancelAnimationFrame(m.settleRafId);}catch(_){}m.settleRafId=0;}
    const finalView=tabs.includes(commitTargetView)?commitTargetView:(m.t>=0.5?m.toView:m.fromView);
    const endT=finalView===m.toView?1:0;
    const startT=m.t;
    const remainingDist=Math.abs(endT-startT);
    const duration=opts?.duration!=null?opts.duration:Math.max(140,Math.min(420,remainingDist*460));
    if(opts?.onProgress)m.onProgress=opts.onProgress;
    if(opts?.onDone)m.onDone=opts.onDone;
    const syncSlider=opts?.syncSlider!==false;
    if(remainingDist<0.002||duration<=0){
      applyMorphProgress(endT);
      if(syncSlider)syncP9SliderProgress(m.fromView,m.toView,endT);
      finalizeMorph(finalView);
      return;
    }
    const startTime=performance.now();
    if(syncSlider&&root){
      const pathKey=(m.fromView==='graph'||m.toView==='graph')?'graph':'pipeline';
      const pathEl=root.querySelector('.p9-morph-path[data-path="'+pathKey+'"]');
      if(pathEl)pathEl.setAttribute('data-dragging','');
    }
    const step=now=>{
      if(!activeMorph||activeMorph!==m||m.settled)return;
      const p=clamp01((now-startTime)/duration);
      const curT=lerp(startT,endT,opts?.linearProgress?p:easeOutCubic(p));
      applyMorphProgress(curT);
      if(syncSlider)syncP9SliderProgress(m.fromView,m.toView,curT);
      if(p<1){
        m.settleRafId=requestAnimationFrame(step);
      }else{
        m.settleRafId=0;
        finalizeMorph(finalView);
      }
    };
    m.settleRafId=requestAnimationFrame(step);
  }
  function playMorph(fromView,toView,duration=640){
    if(!beginViewScrub(fromView,toView))return false;
    endViewScrub(toView,{duration,syncSlider:true,linearProgress:true});
    return true;
  }
  function renderWithMorph(fromTab,toTab,renderFn){
    cancelActiveMorph();
    const paired=(fromTab==='assignment'&&toTab==='pipeline')||(fromTab==='pipeline'&&toTab==='assignment');
    const reduced=!!(global.matchMedia&&global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if(!paired||reduced||!root){renderFn();return;}
    // If target stage stays on qk_pv, use the unified scrubbable morph engine for 100% visual parity.
    const canScrub=state.assignmentStage===qkPvId&&state.pipelineStage===qkPvId&&!activeKernelStage;
    if(canScrub&&beginViewScrub(fromTab,toTab)){
      endViewScrub(toTab,{duration:640,syncSlider:true,linearProgress:true});
      return;
    }
    renderFn();
  }
  // Deck P9 three-perspective slider: exact inline SVG glyphs and hub-and-spoke track markup.
  const p9Icons={
    graph:'<svg class="p9-view-icon" viewBox="-2 -2 54 54" width="15" height="15" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1" y="1" width="48" height="48" rx="4"/><path d="M10 15h10m-5-5v10m13-5h10M11 29l7 7m0-7-7 7m17-3h10m-5-5v.2m0 9.6v.2"/></svg>',
    assignment:'<svg class="p9-view-icon" viewBox="-2 -2 54 54" width="15" height="15" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1" y="1" width="28" height="14" rx="2"/><rect x="35" y="1" width="14" height="14" rx="2"/><rect x="1" y="21" width="11" height="28" rx="2"/><rect x="18" y="21" width="11" height="28" rx="2"/><rect x="35" y="21" width="14" height="11" rx="2"/><rect x="35" y="38" width="14" height="11" rx="2"/></svg>',
    pipeline:'<svg class="p9-view-icon" viewBox="-2 -2 54 54" width="15" height="15" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h9m10 0h16a10 10 0 0 1 0 20H10a10 10 0 0 0 0 20h16m10 0h9"/><circle cx="17" cy="5" r="5"/><circle cx="31" cy="45" r="5"/></svg>',
  };
  function p9TabsHtml(){
    const tab=(id,label)=>'<button class="tab-control-item p9-perspective" role="tab" id="csa-tab-'+id+'" data-csa-tab="'+id+'" aria-controls="csa-panel">'+p9Icons[id]+label+'</button>';
    const track=(path,aria)=>'<div class="p9-morph-path" data-path="'+path+'"><div class="p9-morph-track" role="slider" tabindex="0" aria-label="'+aria+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-valuetext="Assignment"><i class="p9-morph-thumb" aria-hidden="true"></i></div></div>';
    return '<div class="pto-ide-frame__tabstrip viz2-tabs"><div class="tab-control" role="tablist" aria-label="CSA 可视化视图">'+
      tab('graph','Graph')+track('graph','左端 Graph，右端 Assignment')+
      tab('assignment','Assignment')+track('pipeline','左端 Assignment，右端 Pipeline')+
      tab('pipeline','Pipeline')+'</div></div>';
  }
  const alias={rows0:'full',rows1:'full',group0:'publish',group1:'publish',mainstate:'main',innerstate:'idxcomp',gather:'push',local:'pre',full:'gather',original:'write',compressed:'main',indexcache:'idxcomp',window:'publish',group:'publish',push:'gather',payload:'gather',readback:'gather',rope:'ready'};
  // Explicit adapters between the older Rank diagrams and semantic graph IDs.
  const objectToGraph={pre:'input/hc-pre',gather:'input/allgather',q:'input/q',kv:'input/kv',main:'cache/main',idxcomp:'cache/idxcomp',write:'cache/write',indexer:'cache/indexer',attention:'sparse/attention',publish:'redistribute/publish',a2a:'redistribute/a2a',oproj:'output/oproj',rs:'output/oproj/rs',post:'output/post',local:'input/local',full:'input/full',original:'cache/original',compressed:'cache/compressed',indexcache:'cache/indexcache',ready:'cache/ready'};
  const graphToObject=Object.fromEntries(Object.entries(objectToGraph).map(([object,id])=>[id,object]));
  const compressorBase=global.PtoCsaCompressorSemantic.getModel();
  const qProjBase=global.PtoCsaQProjectionSemantic?global.PtoCsaQProjectionSemantic.getModel({base:compressorBase}):compressorBase;
  const semantic=global.PtoCsaQkPlanSemantic?global.PtoCsaQkPlanSemantic.getModel({base:qProjBase}):qProjBase;
  const sharedGraphStages={
    [compressorId]:{
      id:compressorId,rootId:'cache',label:'Compressor',scopeLabel:'Main + Indexer',
      branches:['cache/main','cache/idxcomp'],
      baseExpanded:['cache','cache/main','cache/idxcomp'],
      defaultInstanceKernel:'cache/main/kv_score_proj',
      matches:id=>id.startsWith('cache/main')||id.startsWith('cache/idxcomp'),
      getModel:instances=>global.PtoCsaCompressorSemantic.getModel({focused:true,instances}),
      kernelPath:info=>`cache/${info.branch==='main'?'main':'idxcomp'}/${info.name}`,
      model:global.PtoCsaCompressorModel,
    },
    ...(global.PtoCsaQProjectionSemantic?{[qProjectionId]:{
      id:qProjectionId,rootId:'input',label:'Q Projection',scopeLabel:'Q LoRA + RoPE',
      branches:['input/q','input/rope-kv'],
      baseExpanded:['input','input/q','input/rope-kv'],
      defaultInstanceKernel:'input/q/qr_proj_matmul',
      matches:id=>id.startsWith('input/q')||id.startsWith('input/rope-kv'),
      getModel:instances=>global.PtoCsaQProjectionSemantic.getModel({base:semantic,focused:true,instances}),
      kernelPath:info=>`input/${info.type==='kvrope'?'rope-kv':'q'}/${info.name}`,
      model:global.PtoCsaQProjectionModel,
    }}:{}),
    ...(global.PtoCsaQkPlanSemantic?{[qkPlanId]:{
      id:qkPlanId,rootId:'sparse',label:'qk_plan',scopeLabel:'Candidate Planning + Inverse RoPE',
      branches:['sparse/plan','sparse/rope'],
      baseExpanded:['sparse','sparse/plan','sparse/rope'],
      defaultInstanceKernel:'sparse/plan/csa_slots_build_valid_qk_plan',
      matches:id=>id.startsWith('sparse/plan')||id.startsWith('sparse/rope'),
      getModel:instances=>global.PtoCsaQkPlanSemantic.getModel({base:semantic,focused:true,instances}),
      kernelPath:info=>`sparse/${info.branch==='ropecs'?'rope':'plan'}/${info.name}`,
      model:global.PtoCsaQkPlanModel,
    }}:{}),
  };
  const activeSharedStage=()=>state.tab==='graph'?sharedGraphStages[activeKernelStage]||null:null;
  const sharedStageForNode=id=>Object.values(sharedGraphStages).find(cfg=>cfg.matches(id))||null;
  // Promoting a composite subtree to a top-level graph must never leak the
  // outer stages: only the composite's own nodes and internal edges are kept.
  const scopedGraphCache=new Map();
  function scopedGraphModel(stageId){
    const id=stageId||qkPvId;
    const key=id+(state.graphScale==='instances'?':instances':':structure');
    if(scopedGraphCache.has(key))return scopedGraphCache.get(key);
    let model;
    if(id==='all'){
      model=semantic;
    }else{
      const cfg=sharedGraphStages[id];
      if(cfg){
        model=cfg.getModel(state.graphScale==='instances');
      }else{
        const host=findSemanticNode(id),sub=host?.composite?.subgraph;
        if(!sub||!sub.nodes?.length){
          model=semantic;
        }else{
          const scopedId=id===qkPvId?'csa-qk-pv':'csa-scope-'+id.replace(/\//g,'-');
          model={...semantic,id:scopedId,nodes:structuredClone(sub.nodes),edges:structuredClone(sub.edges),groups:[]};
          global.PTO_SEMANTIC_COMPUTATION_GRAPH.validate(model);
        }
      }
    }
    scopedGraphCache.set(key,model);
    return model;
  }
  const activeGraphModel=()=>{
    const cfg=activeSharedStage();
    return cfg?cfg.getModel(state.graphScale==='instances'):scopedGraphModel(state.graphStage||qkPvId);
  };
  function enterSharedStage(stageId){
    const cfg=sharedGraphStages[stageId];if(!cfg)return;
    activeKernelStage=stageId;state.graphStage=stageId;state.graphScale='structure';
    setFocus(null);Object.assign(state.views.graph,{expanded:cfg.baseExpanded.slice(),camera:null});
  }
  function openStageSelection(stageId,selected){
    const cfg=sharedGraphStages[stageId];if(!cfg)return selectStage(stageId);
    const info=cfg.model?.kernels?.get(selected.kernel);if(!info)return selectStage(stageId);
    stageRanks.set(stageId,selected.rank);state.rank=selected.rank;
    state.graphScale=selected.scale||'structure';
    const prefix=cfg.kernelPath(info);
    const operation=selected.operation?'/'+selected.operation:'';
    const target=semanticNodes.has(prefix+operation)?prefix+operation:prefix;
    navigateToGraph(target);
    state.views.graph.stageSelectionKey=selected.key;
    if(stageControllers.has(stageId))stageControllers.get(stageId).graphFocusKey=state.views.graph.projectedFocusKey;
  }
  const fullGraphStages=semantic.nodes.map(node=>node.id);
  const fullGraphQk=[...fullGraphStages,'sparse/attention','sparse/attention/qk-pv'];
  const urlParams=new URLSearchParams(global.location.search);
  if(urlParams.get('graph')==='full'){
    state.tab='graph';
    // ?graph=full is the only opt-in to the complete 5-stage semantic graph.
    state.graphStage='all';
    state.views.graph.expanded=[];
  }else{
    const viewParam=(urlParams.get('view')||'').toLowerCase();
    if(tabs.includes(viewParam))state.tab=viewParam;
    if(viewParam==='pipeline')applyPipelineScale(Object.fromEntries(urlParams));
  }
  const semanticNodes=new Map();
  function indexSemantic(nodes,parentId=null){for(const n of nodes){const id=parentId?parentId+'/'+n.id:n.id;semanticNodes.set(id,{...n,parentId});if(n.composite?.subgraph)indexSemantic(n.composite.subgraph.nodes,id);}}
  indexSemantic(semantic.nodes);
  indexSemantic(global.PtoCsaCompressorSemantic.getModel({instances:true}).nodes);
  if(global.PtoCsaQProjectionSemantic){
    indexSemantic(global.PtoCsaQProjectionSemantic.getModel({base:semantic,focused:true,instances:false}).nodes);
    indexSemantic(global.PtoCsaQProjectionSemantic.getModel({base:semantic,focused:true,instances:true}).nodes);
  }
  if(global.PtoCsaQkPlanSemantic){
    indexSemantic(global.PtoCsaQkPlanSemantic.getModel({base:semantic,focused:true,instances:false}).nodes);
    indexSemantic(global.PtoCsaQkPlanSemantic.getModel({base:semantic,focused:true,instances:true}).nodes);
  }
  // Resolve semantic nodes by full path from the primary 5-stage model; used for
  // scoped graph promotion and for focus/inspector lookups inside a subtree.
  function findSemanticNode(id){
    if(!id)return null;
    if(semanticNodes.has(id))return semanticNodes.get(id);
    let list=semantic.nodes,found=null;
    for(const part of id.split('/')){
      found=list.find(node=>node.id===part);
      if(!found)return null;
      list=found.composite?.subgraph?.nodes||[];
    }
    return found||null;
  }
  // A scoped graph renders subtree nodes at top level (e.g. 'window' inside
  // qk_pv), so a plain semanticNodes.get(id) can miss. Fall back to the current
  // scoped prefix and then to a trailing-segment match so click, hover, tooltip
  // and focus keep pointing at the same semantic object.
  function semanticNodeFor(id){
    if(!id)return null;
    const direct=semanticNodes.get(id);
    if(direct)return direct;
    const stage=state.graphStage;
    if(stage&&stage!=='all'){
      const scoped=semanticNodes.get(stage+'/'+id);
      if(scoped)return scoped;
      const suffix='/'+id;
      for(const [key,node] of semanticNodes)if(key.endsWith(suffix))return node;
    }
    return null;
  }
  function nearestObject(id){while(id){if(graphToObject[id])return graphToObject[id];id=id.slice(0,id.lastIndexOf('/'));}return null;}
  function isQkFocus(focus){return !!focus&&(['request','query','work-item','lane'].includes(focus.kind)||focus.semanticId===qkPvId);}
  function setFocus(focus){state.focus=focus;state.rank=focus?.rank??state.rank;if(focus){const stage=stageForAssignment(focus);state.assignmentStage=stage;state.pipelineStage=stage;}state.views.graph.nodeId=null;state.views.graph.edgeId=null;state.views.graph.inspectorOpen=false;if(qkController)qkController.setSelection(qkSelection());}
  function qkSelection(){const f=state.focus;return f?.kind==='request'?{type:'request',requestIndex:f.requestIndex}:f?.kind==='query'?{type:'query',tokenIndex:f.tokenIndex,requestIndex:f.requestIndex}:f?.kind==='work-item'||(global.PtoStoryAssignment&&f?.kind==='lane'&&f.workItemId!=null)?{type:'item',id:f.workItemId}:f?.kind==='lane'?{type:'block',block:f.blockId}:null;}
  // Pipeline 工具栏的 Rank 下拉：只改 Assignment 的 Scenario 状态（qkController.setRank），
  // 由它的 onContext 回写 Shared Focus 的 rank，再按新 Context / Scenario 重渲染当前 Tab。
  function qkSetRank(rank){
    if(rank==null)return;
    if(qkController)qkController.setRank(rank);
    else{state.rank=rank;setFocus({kind:'module',rank,scenarioId:null,semanticId:qkPvId,moduleId:qkPvId,objectId:'attention'});}
    render();
  }
  function graphIdForFocus(){const f=state.focus;if(!f||f.kind==='rank')return null;if(['request','query','work-item','lane'].includes(f.kind))return qkPvId;if(f.semanticId)return f.semanticId;return objectToGraph[f.objectId]||null;}
  function focusKey(){const f=state.focus;return f?JSON.stringify([f.kind,f.semanticId,f.objectId,f.requestIndex,f.tokenIndex,f.workItemId,f.blockId,f.rank,f.scenarioId]):null;}
  function objectForFocus(){const f=state.focus;if(!f)return null;if(f.kind==='rank')return 'rank';if(['request','query','work-item','lane'].includes(f.kind))return 'attention';return f.objectId||nearestObject(f.semanticId)||nearestObject(f.moduleId);}
  function graphFocus(id){
    const n=semanticNodeFor(id);if(!n)return null;
    // Inside a scoped graph the renderer addresses a node by its local id; keep
    // the semantic id fully qualified so focus/Inspector/tooltip stay consistent.
    const resolvedId=n.parentId&&!semanticNodes.has(id)?n.parentId+'/'+id:id;
    const parent=n.parentId&&semanticNodes.get(n.parentId);
    const moduleId=n.composite?.category==='module'?resolvedId:parent?.composite?.category==='module'?n.parentId:null;
    const shared=sharedGraphStages[activeKernelStage];
    return {kind:n.composite?.category==='stage'?'stage':n.type==='composite'?'module':n.type==='operation'?'operation':n.type==='data'?'data':n.type==='state'?'state':'module',rank:shared?(stageRanks.get(shared.id)??state.rank):null,semanticId:resolvedId,moduleId,objectId:nearestObject(resolvedId)};
  }
  function legacyFocus(object,rank){return object==='rank'?{kind:'rank',rank}:{kind:['tensor','state'].includes(objects[object]?.kind)?'data':'module',rank,objectId:object,moduleId:objectToGraph[object]||null};}
  function focusCrumbs(){const f=state.focus,items=[{id:'',label:'Decode CSA'}];
    // 非 qk_pv 阶段（含 All Stages）只展示阶段名，不把其他 Tab 的 Work Item / qk_pv 焦点残留当作当前页面标题。
    const visibleStage=state.tab==='assignment'?state.assignmentStage:state.tab==='pipeline'?state.pipelineStage:state.graphStage;
    if(state.tab!=='graph'&&visibleStage&&visibleStage!==qkPvId){const s=assignmentStages.find(x=>x.id===visibleStage);return [...items,{label:'Rank '+state.rank},{label:s?s.full:visibleStage}];}
    if(state.tab!=='graph'&&visibleStage===qkPvId&&!isQkFocus(f))return [...items,{label:assignmentStages.find(x=>x.id===qkPvId).full}];
    const shared=activeSharedStage();
    if(!f)return shared?[...items,{id:shared.rootId,label:shared.label}]:items;if(f.kind==='rank')return [...items,{label:'Rank '+f.rank}];if(f.rank!=null)items.push({label:'Rank '+f.rank});const id=graphIdForFocus(),path=id?.split('/')||[];path.forEach((_,index)=>{const key=path.slice(0,index+1).join('/'),node=semanticNodes.get(key);if(node&&!(key==='sparse/attention'))items.push({id:key,label:shared&&key===shared.rootId?shared.label:node.name});});if(['request','query','work-item'].includes(f.kind)&&f.requestIndex!=null)items.push({label:'Request '+f.requestIndex});if(['query','work-item'].includes(f.kind)&&f.tokenIndex!=null)items.push({label:'Q'+f.tokenIndex});if(f.kind==='work-item')items.push({label:'Work Item '+f.workItemId});if(f.kind==='lane')items.push({label:'SPMD Lane '+f.blockId});if(path.length===0&&f.objectId)items.push({label:objects[f.objectId]?.label||f.objectId});return items;}
  function node(g,object,rank,x,y,label){const o=objects[object],id='r'+rank+':'+object;
    g.nodes.push({id,object,rank,x,y,width:242,height:62,label:label||o.label,kind:['tensor','state'].includes(o.kind)?'tensor':'module',typeLabel:model.kindLabels[o.kind],colorKey:o.sem,parent:'rank-'+rank});
    return id;
  }
  function edge(g,a,b,type='data'){g.edges.push({source:a,target:b,type:type==='sync'?'control':type==='comm'?'communication':'activation',dashed:type==='sync',color:type==='comm'?'var(--primary)':undefined});}
  function link(g,r,a,b,type){edge(g,'r'+r+':'+a,'r'+r+':'+b,type);}
  function rank(g,r,x,y,w,h,label){g.clusters.push({id:'rank-'+r,label:label||'Rank '+r+' · device '+r,x,y,width:w,height:h,colorKey:'module:decoder',collapsible:false});}
  function blank(w,h){return {width:w,height:h,nodes:[],edges:[],clusters:[]};}
  function assignment(topic){
    const g=blank(1500,topic==='cache'?850:700);
    for(let r=0;r<2;r++){
      const x=30+r*750;rank(g,r,x,25,710,g.height-50,'Rank '+r+' · '+(topic==='output'?'O Groups '+(r?'4–7':'0–3'):'本地 token '+(r?'R1':'R0')));
      if(topic==='gather'){
        node(g,'local',r,x+355,100,'x_normed_t · [T,4096]');
        node(g,'gather',r,x+355,260);
        node(g,'full',r,x+355,410,'x_normed_full · [2T,4096]');
        node(g,'q',r,x+145,570,'Q · 本地 T 行');
        node(g,'kv',r,x+545,570,'KV · 整组 2T 行');
        link(g,r,'local','gather');link(g,r,'gather','full');link(g,r,'local','q');link(g,r,'full','kv');
      } else if(topic==='cache'){
        node(g,'full',r,x+355,105);
        [['kv',145],['main',355],['idxcomp',565]].forEach(([o,c])=>{node(g,o,r,x+c,280);link(g,r,'full',o);});
        [['original',145],['compressed',355],['indexcache',565]].forEach(([o,c])=>node(g,o,r,x+c,460));
        link(g,r,'kv','original');link(g,r,'main','compressed');link(g,r,'idxcomp','indexcache');
        node(g,'attention',r,x+245,690);node(g,'indexer',r,x+555,690);
        link(g,r,'original','attention');link(g,r,'compressed','attention');link(g,r,'indexcache','indexer');link(g,r,'indexer','attention');
      } else {
        node(g,'group',r,x+355,105,'本地 T tokens × 全部 8 Groups');
        node(g,'publish',r,x+355,250);
        node(g,'window',r,x+355,420,'4 Groups × 来自 R0 / R1 的行');
        node(g,'a2a',r,x+355,585,'attention_local_groups');
        link(g,r,'group','publish');link(g,r,'publish','window','comm');link(g,r,'window','a2a','sync');
      }
    }
    if(topic==='gather'){edge(g,'r0:local','r1:gather','comm');edge(g,'r1:local','r0:gather','comm');}
    if(topic==='output'){edge(g,'r0:publish','r1:window','comm');edge(g,'r1:publish','r0:window','comm');}
    return g;
  }
  function pipeline(){
    const g=blank(2070,1040);
    for(let r=0;r<2;r++){
      const y=25+r*515;rank(g,r,25,y,2020,490);
      const positions={pre:[155,120],gather:[440,120],q:[740,70],kv:[740,190],main:[740,310],idxcomp:[740,420],write:[1025,190],indexer:[1025,420],ready:[1290,290],attention:[1510,100],publish:[1800,100],a2a:[1800,230],oproj:[1800,345],rs:[1510,345],post:[1510,450]};
      Object.entries(positions).forEach(([o,[x,dy]])=>node(g,o,r,x,y+dy));
      model.relations.pipeline.forEach(([a,b,t])=>link(g,r,a,b,t));
    }
    edge(g,'r0:gather','r1:gather','comm');edge(g,'r1:gather','r0:gather','comm');
    edge(g,'r0:publish','r1:a2a','comm');edge(g,'r1:publish','r0:a2a','comm');
    edge(g,'r0:oproj','r1:rs','comm');edge(g,'r1:oproj','r0:rs','comm');
    return g;
  }
  function localGraph(topic){
    if(topic==='gather'){
      const g=blank(1500,800);
      for(let r=0;r<2;r++){const x=30+r*750;rank(g,r,x,25,710,750);
        ['local','push','payload','readback','full'].forEach((o,i)=>node(g,o,r,x+355,110+i*145));
        [['local','push'],['push','payload','sync'],['payload','readback','sync'],['readback','full']].forEach(([a,b,t])=>link(g,r,a,b,t));}
      edge(g,'r0:push','r1:payload','comm');edge(g,'r1:push','r0:payload','comm');return g;
    }
    if(topic==='output'){
      const g=blank(1500,1080);
      for(let r=0;r<2;r++){const x=30+r*750;rank(g,r,x,25,710,1030);
        ['attention','publish','window','a2a','oproj','rs','post'].forEach((o,i)=>node(g,o,r,x+355,105+i*145));
        [['attention','publish','sync'],['publish','window','comm'],['window','a2a','sync'],['a2a','oproj'],['oproj','rs','comm'],['rs','post']].forEach(([a,b,t])=>link(g,r,a,b,t));}
      edge(g,'r0:publish','r1:window','comm');edge(g,'r1:publish','r0:window','comm');edge(g,'r0:oproj','r1:rs','comm');edge(g,'r1:oproj','r0:rs','comm');return g;
    }
    const r=state.rank,g=blank(1450,1060);rank(g,r,25,25,1400,1005,'Rank '+r+' · 三条 Cache 分支与两种就绪路径');
    const pos={full:[730,100],local:[160,100],rope:[1150,100],q:[160,305],kv:[460,305],main:[760,305],idxcomp:[1150,305],write:[460,500],compressed:[760,500],indexcache:[1150,500],original:[420,690],ready:[730,690],indexer:[1150,690],attention:[730,930]};
    Object.entries(pos).forEach(([o,[x,y]])=>node(g,o,r,x,y));
    model.relations.cache.forEach(([a,b,t])=>link(g,r,a,b,t));return g;
  }

  function anatomy(topic){
    const r=state.rank;
    if(topic==='gather'){
      const g=blank(1500,800);
      rank(g,0,25,35,440,310,'Source Rank 0 · 本地行');
      rank(g,1,25,430,440,310,'Source Rank 1 · 本地行');
      g.clusters.push({id:'target-rank',label:'目标 Rank '+r+' · 整组副本',x:850,y:35,width:625,height:705,collapsible:false});
      node(g,'local',0,245,185,'R0 · x_normed_t [T,D]');node(g,'local',1,245,580,'R1 · x_normed_t [T,D]');
      node(g,'gather',r,650,380);
      node(g,'full',r,1165,200,'x_normed_full · [2T,D]');
      node(g,'rows0',r,1030,370);node(g,'rows1',r,1300,370);
      node(g,'kv',r,1165,600,'KV / Compressor · 读取整组行');
      edge(g,'r0:local','r'+r+':gather','comm');edge(g,'r1:local','r'+r+':gather','comm');
      link(g,r,'gather','full');link(g,r,'full','kv');
      // Two row-segment marks are a structural decomposition, not two extra copy Tasks.
      g.nodes.filter(n=>['full','rows0','rows1','kv'].includes(n.object)).forEach(n=>n.parent='target-rank');
      return g;
    }
    if(topic==='output'){
      const g=blank(1500,840);
      g.clusters.push({id:'source-attention',label:'Source Rank '+r+' · 本地 T tokens 的全部 8 个 Groups',x:30,y:25,width:1440,height:295,collapsible:false});
      node(g,'group',r,750,105,'64 Heads → 8 O Groups');
      node(g,'group0',r,390,245);node(g,'group1',r,1110,245);
      link(g,r,'group','group0');link(g,r,'group','group1');
      for(let target=0;target<2;target++){const x=30+target*750;rank(g,target,x,405,690,405,'Destination Rank '+target+' · Groups '+(target?'4–7':'0–3'));
        node(g,'window',target,x+345,505,'Window · 4 Groups × 2T_PAD');
        node(g,'a2a',target,x+345,700,'每 Group · [R0 行 | R1 行]');
        link(g,target,'window','a2a');
        edge(g,'r'+r+':group'+target,'r'+target+':window','comm');
      }
      return g;
    }
    const g=blank(1500,900);rank(g,r,25,25,1450,850,'Rank '+r+' · 三种独立 Cache；逻辑 Shape 示意');
    const pos={kv:[260,130],main:[750,130],idxcomp:[1240,130],original:[260,405],compressed:[750,405],indexcache:[1240,405],attention:[500,720],indexer:[1240,720]};
    Object.entries(pos).forEach(([o,[x,y]])=>node(g,o,r,x,y,
      ({original:'Original · [N_ori,128,1,512]',compressed:'Compressed · [N_cmp,128,1,512]',indexcache:'Indexer · INT8 + FP32 scale'})[o]));
    [['kv','original'],['main','compressed'],['idxcomp','indexcache'],['original','attention'],['compressed','attention'],['indexcache','indexer'],['indexer','attention']].forEach(([a,b])=>link(g,r,a,b));
    return g;
  }

  // The Tensor stage is per-graph; these helpers carry its visible tab, dump
  // mode and paging across a Structure <-> Instance transition instead of
  // reopening every stage at its default page.
  function captureTensorStage(host){
    const stage=host?.querySelector('.csa-tensor-stage:not([hidden])');
    if(!stage)return null;
    const tab=stage.querySelector('[data-tensor-tab][aria-pressed="true"]')?.dataset.tensorTab||'transform';
    const saved={tab,symbol:stage.querySelector('.tensor-stage-identity b')?.textContent||null};
    if(tab!=='dump')return saved;
    saved.mode=stage.querySelector('[data-dump-mode][aria-pressed="true"]')?.dataset.dumpMode||null;
    saved.scope=stage.querySelector('[data-dump-scope]')?.value||null;
    saved.rowAxis=stage.querySelector('[data-dump-axis="rowAxis"]')?.value||null;
    saved.colAxis=stage.querySelector('[data-dump-axis="colAxis"]')?.value||null;
    saved.row=stage.querySelector('[data-dump-page-select="row"]')?.value||null;
    saved.col=stage.querySelector('[data-dump-page-select="col"]')?.value||null;
    saved.fixed=[...stage.querySelectorAll('[data-dump-fixed]')].map(i=>i.value);
    saved.selected=stage.querySelector('[data-dump-cell].is-selected')?.dataset.dumpCell||null;
    return saved;
  }
  function restoreTensorStage(host,saved){
    if(!saved)return;
    const stage=host?.querySelector('.csa-tensor-stage:not([hidden])');
    if(!stage)return;
    if(saved.symbol&&stage.querySelector('.tensor-stage-identity b')?.textContent!==saved.symbol)return;
    if(saved.tab==='dump')stage.querySelector('[data-tensor-tab="dump"]')?.click();
    if(saved.tab!=='dump')return;
    if(saved.mode)stage.querySelector(`[data-dump-mode="${saved.mode}"]`)?.click();
    const setSelect=(selector,value)=>{if(value==null)return;const el=stage.querySelector(selector);if(!el||el.value===String(value))return;el.value=String(value);el.dispatchEvent(new Event('change',{bubbles:true}));};
    setSelect('[data-dump-scope]',saved.scope);
    setSelect('[data-dump-axis="rowAxis"]',saved.rowAxis);
    setSelect('[data-dump-axis="colAxis"]',saved.colAxis);
    (saved.fixed||[]).forEach((value,index)=>{setSelect(`[data-dump-fixed="${index}"]`,value);});
    setSelect('[data-dump-page-select="row"]',saved.row);
    setSelect('[data-dump-page-select="col"]',saved.col);
    if(saved.selected)stage.querySelector(`[data-dump-cell="${saved.selected}"]`)?.click();
  }
  function setGraphHostVisibility(hidden){
    // Keep the shared Tensor stage mounted and visible below the graph; only
    // the graph viewport itself is handed to the motion layer.
    root?.querySelectorAll('.csa-graph-instance-host .viz2-instance-viewport,.csa-canonical-template-host .viz2-instance-viewport').forEach(el=>{el.style.visibility=hidden?'hidden':'';});
  }

  function mount(){
    root=document.createElement('section');root.id='csaExplorer';root.className='pto-ide-frame__pane viz2 csa-explorer';root.hidden=true;
    root.setAttribute('aria-label','DeepSeek V4 CSA Compute Explorer');
    root.innerHTML='<header class="pto-ide-frame__pane-header viz2-header"><button class="btn btn-ghost btn-sm" data-csa-back>← 返回代码</button><span class="pto-ide-frame__pane-title">PyPTO Compute Explorer</span><span class="pto-ide-frame__pane-meta">decode_csa.py · TP=2</span></header>'+
    p9TabsHtml()+
    '<div class="csa-toolbar"><nav data-csa-breadcrumb aria-label="当前对象"></nav><div class="csa-t2-seg csa-graph-lens-bar" data-csa-graph-lens-bar role="group" aria-label="观察视角" hidden><button type="button" class="csa-t2-btn is-selected" data-csa-graph-lens="runtime" aria-pressed="true">Runtime</button><button type="button" class="csa-t2-btn" data-csa-graph-lens="static" aria-pressed="false">Static</button></div><button type="button" class="csa-peek-btn" data-csa-peek-static data-csa-graph-peek hidden title="按住临时对比 Static 视图（松开即恢复 Runtime）">按住看 Static</button><div class="segmented-control segmented-control-muted viz2-graph-scale csa-scale-bar" data-csa-graph-scale-bar role="group" aria-label="Graph 观察尺度" hidden><button type="button" class="btn btn-sm is-selected" data-csa-graph-scale="structure" aria-pressed="true">Structure</button><button type="button" class="btn btn-sm" data-csa-graph-scale="instances" aria-pressed="false">Instance</button></div><button class="btn btn-sm csa-navreturn" data-csa-navreturn hidden></button><button class="btn btn-ghost btn-sm" data-csa-return hidden>← 返回上级</button><button class="btn btn-ghost btn-sm" data-csa-kernel-stage="input/q" hidden>Q Proj</button><button class="btn btn-ghost btn-sm" data-csa-kernel-stage="cache/main" hidden>Compressor</button><button class="btn btn-ghost btn-sm" data-csa-kernel-stage="sparse/attention/plan" hidden>qk_plan</button><button class="btn btn-ghost btn-sm" data-csa-full-graph hidden>完整计算图</button><button class="btn btn-ghost btn-sm" data-csa-qk-graph hidden>展开 QK / PV</button><div class="csa-graph-cause-wrap" data-csa-graph-cause-wrap hidden><button type="button" class="csa-t2-more-btn csa-graph-cause-btn" data-csa-graph-cause-toggle aria-haspopup="menu" aria-expanded="false"><span>根因定位</span><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="csa-hdr-popover csa-graph-cause-popover" data-csa-graph-cause-popover role="menu" hidden></div></div></div>'+
    '<div class="csa-stagebar" hidden>'+stageBarHtml()+'</div>'+
    '<div class="csa-focusbar" aria-label="关键路径焦点"></div>'+
    '<div class="csa-workspace" id="csa-panel" role="tabpanel"><div class="csa-canvas-column"><div class="csa-caption"></div><div class="csa-graph-storybar" data-csa-graph-storybar hidden></div><div class="csa-stage pto-model-graphviz-pattern-page" role="group" aria-label="CSA 数据与任务关系，拖拽平移，按住 Command 或 Ctrl 滚轮缩放"></div><footer class="csa-footer"><div class="csa-legend"><span>中性矩形 · Tensor / Cache</span><span>彩色模块 · 计算 / 通信 / 同步</span><span>实线 · 数据</span><span class="csa-comm-legend">蓝线 · 跨 Rank</span><span>虚线 · 控制 / 同步</span></div><button class="btn btn-ghost btn-sm" data-csa-fit>全览</button><button class="btn btn-ghost btn-sm" data-csa-read>阅读</button><button class="btn btn-ghost btn-sm" data-csa-zoom="0.8" aria-label="缩小 CSA">−</button><button class="btn btn-ghost btn-sm" data-csa-zoom="1.25" aria-label="放大 CSA">＋</button></footer></div>'+
    '<aside class="pto-ide-frame__pane csa-inspector" aria-label="CSA 对象详情"><header class="pto-ide-frame__pane-header"><span class="pto-ide-frame__pane-title">对象详情</span><button class="btn btn-ghost btn-sm" data-csa-clear>清除选择</button></header><div class="pto-ide-frame__pane-body csa-detail"></div></aside></div>'+
    '<div class="csa-stage-host csa-kvsp-host" data-csa-kernel-host="cache/main" hidden></div><div class="csa-stage-host csa-kvsp-host" data-csa-kernel-host="input/q" hidden></div><div class="csa-stage-host csa-kvsp-host" data-csa-kernel-host="sparse/attention/plan" hidden></div><div class="csa-graph-instance-host" hidden></div><div class="csa-stage-host" hidden></div><div class="csa-qk-host" hidden></div><div class="csa-qk-pipeline-host" hidden></div>';
    document.getElementById('ideWorkarea').append(root);
    root.addEventListener('click',event=>{
      const b=event.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-csa-graph-cause-toggle')){
        event.stopPropagation();
        const pop=root.querySelector('[data-csa-graph-cause-popover]');
        if(!pop)return;
        const opening=pop.hidden;
        document.querySelectorAll('.csa-hdr-popover').forEach(other=>{
          if(other===pop)return;
          other.hidden=true;
          const prev=other.previousElementSibling;
          if(prev?.hasAttribute('aria-expanded'))prev.setAttribute('aria-expanded','false');
        });
        pop.hidden=!opening;
        b.setAttribute('aria-expanded',String(opening));
        return;
      }
      if(b.dataset.csaGraphAct){
        const pop=root.querySelector('[data-csa-graph-cause-popover]');
        const toggle=root.querySelector('[data-csa-graph-cause-toggle]');
        if(pop)pop.hidden=true;
        if(toggle)toggle.setAttribute('aria-expanded','false');
        const actId=b.dataset.csaGraphAct;
        state.activeStoryAct=state.activeStoryAct===actId?null:actId;
        const targetMap={
          'act1-qk-plan-barrier':'sparse/attention/plan',
          'act2-qk-pv-parity':'sparse/attention/qk-pv/selected',
          'act3-invalid-zero-flow':'redistribute/publish/merge'
        };
        if(state.activeStoryAct&&targetMap[state.activeStoryAct]){
          navigateToGraph(targetMap[state.activeStoryAct]);
        }else{
          render();
        }
        return;
      }
      if(b.dataset.csaGraphLens){setAnalysisLens(b.dataset.csaGraphLens);return;}
      if(b.dataset.csaObjectView){state.tab=b.dataset.csaObjectView;render();return;}
      if(b.dataset.csaKernelStage){if(sharedGraphStages[b.dataset.csaKernelStage])enterSharedStage(b.dataset.csaKernelStage);else{activeKernelStage=b.dataset.csaKernelStage;}render();return;}
      if(b.dataset.csaGraphScale){
        const next=b.dataset.csaGraphScale;
        if(next===state.graphScale)return;
        const fromScale=state.graphScale,morph=global.PtoCsaGraphMorph;
        const sourceController=fromScale==='instances'?graphInstanceController:semanticController;
        const selectionDetail=sourceController?.getSelectionDetail?.()||null;
        const graphSelection=selectionDetail?.symbol||sourceController?.getSelection?.()||null;
        const graphCamera=sourceController?.getCamera?.();
        const sourceHost=fromScale==='instances'?root.querySelector('.csa-graph-instance-host'):root.querySelector('.csa-canonical-template-host');
        const tensorState=captureTensorStage(sourceHost||root);
        // Capture the objects that are on screen right now. If a previous
        // transition is still running, its current interpolation is the
        // start frame, so a rapid second click continues instead of jumping.
        let sourceFrame=null;
        if(morph?.isActive()){sourceFrame=morph.interrupt();setGraphHostVisibility(false);}
        else if(sourceController?.getMorphFrame)sourceFrame=sourceController.getMorphFrame();
        if(fromScale==='instances'&&selectionDetail)retainedInstanceSelection=selectionDetail;
        else if(next==='structure'&&retainedInstanceSelection&&retainedInstanceSelection.symbol!==graphSelection)retainedInstanceSelection=null;

        const shared=activeSharedStage();
        state.graphScale=next;
        if(next==='instances')state.graphStage=shared?shared.id:qkPvId;
        if(shared){
          const v=state.views.graph;
          v.camera=null;
          if(next==='instances'&&!v.expanded.some(id=>id.split('/').length>=3)){
            const cur=semanticNodes.get(graphIdForFocus());
            const ctx=cur?.stageContext||cur?.compressor;
            const info=ctx?.kernel?shared.model?.kernels?.get(ctx.kernel):null;
            const focusKernel=info?shared.kernelPath(info):null;
            const targetKernel=focusKernel&&semanticNodes.has(focusKernel)?focusKernel:shared.defaultInstanceKernel;
            v.expanded=[...new Set([...shared.baseExpanded,...ancestorsOf(targetKernel),targetKernel])];
            v.scope='local';
          }
          const id=graphIdForFocus();
          if(id){
            let normalized=id;
            if(next==='structure'){
              const zeroed=id.replace(/:([sq]\d*):(\d+)(?=-acc$|$)/,':$1:0');
              const stripped=id.replace(/:(\d+)(?=-acc$|$)/,'');
              normalized=semanticNodes.has(zeroed)?zeroed:semanticNodes.has(stripped)?stripped:id;
            }else{
              normalized=semanticNodes.has(id+':0')?id+':0':id;
            }
            if(semanticNodes.has(normalized)){const open=v.inspectorOpen;setFocus(graphFocus(normalized));v.nodeId=normalized;v.inspectorOpen=open;}
          }
        }
        render();
        const targetController=next==='instances'?graphInstanceController:semanticController;
        if(graphSelection){
          const wanted=next==='instances'&&retainedInstanceSelection&&retainedInstanceSelection.symbol===graphSelection?retainedInstanceSelection:null;
          targetController?.selectSymbol?.(graphSelection,{
            hb:wanted?.hb,segment:wanted?.segment,
            precisionEntry:global.PtoCsaStoryInvestigation?.getContext?.().investigation==='precision'&&!graphCamera?.manual,
            precisionScale:global.PtoCsaStoryInvestigation?.getContext?.().investigation==='precision'&&graphCamera?.manual?graphCamera.scale:undefined
          });
        }
        const targetFrame=targetController?.prepareMorphFrame?.()||targetController?.getMorphFrame?.()||null;
        const targetHost=next==='instances'?root.querySelector('.csa-graph-instance-host'):root.querySelector('.csa-canonical-template-host');
        if(tensorState)restoreTensorStage(targetHost||root,tensorState);
        if(morph&&sourceFrame&&targetFrame&&global.PtoCsaCanonicalQk){
          setGraphHostVisibility(true);
          morph.play(sourceFrame,targetFrame,{onDone:()=>setGraphHostVisibility(false)});
          chrome();
        }else{
          setGraphHostVisibility(false);
        }
        return;
      }
      if(b.hasAttribute('data-csa-full-graph')||b.hasAttribute('data-csa-qk-graph')){
        activeKernelStage=null;state.graphScale='structure';
        state.graphStage=b.hasAttribute('data-csa-qk-graph')?qkPvId:'all';
        const v=state.views.graph;setFocus(null);v.expanded=(b.hasAttribute('data-csa-qk-graph')?fullGraphQk:fullGraphStages).slice();v.scope='local';v.camera=null;render();return;
      }
      if(b.hasAttribute('data-csa-back'))return close();
      if(b.hasAttribute('data-csa-navreturn')){returnFromNavigation();return;}
      if(b.dataset.csaStage){selectStage(b.dataset.csaStage);return;}
      if(b.hasAttribute('data-csa-crumb')){
        const id=b.dataset.csaCrumb, v=state.views.graph, shared=activeSharedStage();
        if(!id){
          activeKernelStage=null;state.graphScale='structure';state.graphStage='all';setFocus(null);
          v.expanded=[];v.scope='overall';v.camera=null;render();return;
        }
        if(shared){
          if(id===shared.rootId){
            setFocus(null);v.expanded=shared.baseExpanded.slice();v.scope='local';v.camera=null;render();return;
          }
          const nextFocus=graphFocus(id);setFocus(nextFocus);state.graphStage=shared.id;
          v.expanded=id.split('/').length>=3?[...new Set([...shared.baseExpanded,...ancestorsOf(id),id])]:shared.baseExpanded.slice();
          v.scope='local';v.nodeId=id;v.camera=null;render();return;
        }
        setFocus(graphFocus(id));state.graphStage=stageForAssignment(graphFocus(id));
        v.expanded=id.split('/').slice(0,-1).map((_,i)=>id.split('/').slice(0,i+1).join('/'));v.scope=v.expanded.length?'local':'overall';v.camera=null;render();return;
      }
      if(b.dataset.csaTab){switchTab(b.dataset.csaTab);return;}
      if(b.hasAttribute('data-csa-return')){
        const v=state.views.graph,focusId=graphIdForFocus()||'',shared=activeSharedStage();
        if(shared){
          const kernels=v.expanded.filter(id=>id.split('/').length>=3);
          if(kernels.length){
            const match=kernels.filter(id=>focusId.startsWith(id)).sort((a,b)=>b.length-a.length)[0]||kernels.at(-1);
            v.expanded=v.expanded.filter(id=>id!==match&&!id.startsWith(match+'/'));
            v.scope='local';v.camera=null;setFocus(graphFocus(match));v.nodeId=match;render();return;
          }
          if(focusId&&focusId!==shared.rootId){
            setFocus(null);v.expanded=shared.baseExpanded.slice();v.scope='local';v.camera=null;render();return;
          }
          activeKernelStage=null;state.graphStage='all';state.graphScale='structure';setFocus(null);
          v.expanded=[shared.rootId];v.scope='local';v.camera=null;render();return;
        }
        const branch=v.expanded.filter(id=>focusId.startsWith(id)).sort((a,b)=>b.length-a.length);
        const last=branch[0]||v.expanded.at(-1);
        if(last){v.expanded=v.expanded.filter(id=>id!==last&&!id.startsWith(last+'/'));v.scope=v.expanded.length?'local':'overall';v.camera=null;}
        if(!v.expanded.length){state.graphStage='all';setFocus(null);}
        render();return;
      }
      if(b.dataset.csaFocus){const topic=b.dataset.csaFocus,v=state.views[state.tab];v.topic=topic;v.camera=null;setFocus(legacyFocus({gather:'gather',cache:'ready',output:'publish'}[topic],state.rank));render();return;}
      if(b.hasAttribute('data-csa-clear')){setFocus(null);state.views.graph.nodeId=null;controller?.clearSelection();details();chrome();return;}
      if(b.hasAttribute('data-csa-drill')){const v=state.views[state.tab];v.scope='local';v.topic=selectedTopic(v.topic);v.camera=null;render();return;}
      if(b.hasAttribute('data-csa-fit')){controller?.fit();return;}if(b.hasAttribute('data-csa-read')){controller?.setTransform({zoom:.85,tx:24,ty:24});return;}
      if(b.dataset.csaZoom){const t=controller?.getTransform();if(t)controller.setTransform({...t,zoom:t.zoom*Number(b.dataset.csaZoom)});return;}
      if(b.dataset.csaSourceFile){const [f,a,z]=b.dataset.csaSourceFile.split(':');global.PtoComputeIDE.openSource({file:f,start:Number(a),end:Number(z)});return;}
      if(b.dataset.csaSource){const [a,z]=b.dataset.csaSource.split(':').map(Number);global.PtoComputeIDE.openSource({file:'decode_csa.py',start:a,end:z});}
    });
    root.querySelector('[role="tablist"]').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const at=tabs.indexOf(state.tab),i=e.key==='Home'?0:e.key==='End'?2:(at+(e.key==='ArrowRight'?1:2))%3;root.querySelector('[data-csa-tab="'+tabs[i]+'"]').click();root.querySelector('[data-csa-tab="'+tabs[i]+'"]').focus();});
    bindP9Slider();
    const startPeek=e=>{
      const btn=e.target.closest?.('[data-csa-peek-static]');
      if(!btn||state.analysisLens!=='runtime')return;
      if(e.type==='mousedown'&&e.button!==0)return;
      setPeekStatic(true);
    };
    const endPeek=()=>{if(state.peekStatic)setPeekStatic(false);};
    root.addEventListener('mousedown',startPeek);
    root.addEventListener('pointerdown',startPeek);
    global.addEventListener('mouseup',endPeek);
    global.addEventListener('pointerup',endPeek);
    global.addEventListener('pointercancel',endPeek);
    global.addEventListener('blur',endPeek);
    global.addEventListener('keydown',e=>{
      if(!state.open||state.analysisLens!=='runtime'||e.repeat)return;
      if(e.code==='Space'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
        const tag=e.target?.tagName;
        if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||tag==='BUTTON'||e.target?.isContentEditable)return;
        e.preventDefault();
        setPeekStatic(true);
      }
    });
    global.addEventListener('keyup',e=>{
      if(e.code==='Space'&&state.peekStatic)setPeekStatic(false);
    });
  }
  function applyLensToViews(){
    assignmentDetail?.refresh();
    const lens=effectiveLens();
    if(root){
      root.dataset.analysisLens=lens;
      root.dataset.peekStatic=state.peekStatic?'1':'0';
    }
    if(qkController&&qkController.getState?.()?.viewMode!==lens){
      qkController.setViewMode?.(lens,{silent:true});
    }
    if(qkPipelineController){
      qkPipelineController.setLens?.(lens);
    }
    chrome();
    if(state.tab==='graph'&&semanticController){
      const storyBar=root.querySelector('[data-csa-graph-storybar]');
      if(storyBar&&lens==='static')storyBar.hidden=true;
      semanticController.update(null,state.views.graph,{active:true});
    }
  }
  function setAnalysisLens(next){
    const normalized=next==='static'?'static':'runtime';
    if(normalized===state.analysisLens&&!state.peekStatic)return;
    state.analysisLens=normalized;
    state.peekStatic=false;
    global.dispatchEvent(new CustomEvent('csa:tensor-lens'));
    applyLensToViews();
  }
  function setPeekStatic(active){
    const next=Boolean(active)&&state.analysisLens==='runtime';
    if(next===state.peekStatic)return;
    state.peekStatic=next;
    applyLensToViews();
  }
  function selectedTopic(fallback){const object=objectForFocus();return object==='rank'?(fallback||'gather'):objects[object]?.topic||(fallback||'gather');}
  // Assignment / Pipeline 计算阶段：顺序体现计算链路，全部由真实 DFX 编译/运行产物与源码驱动。
  const assignmentStages=[
    {id:'all',label:'All Stages',full:'整层实测总览 · 8 Stages · 64 Kernels',ready:true},
    {id:'input/q',label:'Q Proj',full:'Pre-Norm · AllGather · Q Projection',ready:true},
    {id:'input/kv',label:'KV Proj',full:'KV Projection · Original KV Writeback',ready:true},
    {id:'cache/main',label:'Compressor',full:'Main & Indexer Compressors (Ratio-4)',ready:true},
    {id:'cache/indexer',label:'Indexer',full:'Indexer Query · Leaf Wave · Top-K',ready:true},
    {id:'sparse/attention/plan',label:'qk_plan',full:'Candidate Planning · qk_plan',ready:true},
    {id:'sparse/attention/qk-pv',label:'qk_pv',full:'Sparse Attention · qk_pv',ready:true},
    {id:'redistribute/publish',label:'Merge',full:'Merge / Inverse RoPE / O-Group A2A',ready:true},
    {id:'output/oproj',label:'O Proj',full:'Grouped O Projection · ReduceScatter · Post',ready:true}
  ];
  // 落在阶段之间但属于该阶段的节点（Cache、Partial、A2A 等）映射回所属阶段；未命中退回 qk_pv。
  const stageAlias={input:'input/q','input/hc-pre':'input/q','input/local':'input/q','input/rope-kv':'input/q',
    'input/q-tensor':'input/q','input/qr-tensor':'input/q','input/qr-scale':'input/q',
    'input/full':'input/kv','input/allgather':'input/kv','cache/write':'input/kv','cache/original':'input/kv',
    cache:'cache/main','cache/main-state':'cache/main','cache/compressed':'cache/main','cache/ready':'cache/main',
    'cache/idxcomp':'cache/main','cache/idx-state':'cache/main','cache/indexcache':'cache/indexer','cache/topk-positions':'cache/indexer',
    'sparse/plan':'sparse/attention/plan','sparse/rope':'sparse/attention/plan',
    redistribute:'redistribute/publish','redistribute/a2a':'redistribute/publish',
    output:'output/oproj','output/post':'output/oproj'};
  // Focus 决定 Assignment 应该展示哪个阶段；null 或 qk 对象统一落到 qk_pv。
  function stageForAssignment(focus){
    if(!focus||isQkFocus(focus))return qkPvId;
    const ids=[focus.semanticId,focus.moduleId,objectToGraph[focus.objectId]].filter(Boolean);
    for(const raw of ids){
      let id=raw;
      while(id){
        if(stageAlias[id])return stageAlias[id];
        const hit=assignmentStages.find(stage=>id===stage.id||id.startsWith(stage.id+'/'));
        if(hit)return hit.id;
        id=id.includes('/')?id.slice(0,id.lastIndexOf('/')):null;
      }
    }
    return qkPvId;
  }
  function stageBarHtml(){
    return '<div class="segmented-control segmented-control-muted" role="group" aria-label="计算阶段">'+assignmentStages.map(stage=>
      '<button type="button" class="btn btn-sm" data-csa-stage="'+stage.id+'" aria-pressed="false">'+esc(stage.label)+'</button>').join('')+'</div>';
  }
  // Stage Picker 在所有 Tab 可用；Graph 通过共享 renderer 展开对应阶段。
  function selectStage(id){
    if(!assignmentStages.some(stage=>stage.id===id))return;
    state.assignmentStage=id;
    state.pipelineStage=id;
    state.graphStage=id;
    const previous=activeKernelStage;
    activeKernelStage=isKernelStageId(id)?id:null;
    if(previous!==activeKernelStage)state.views.graph.stageSelectionKey=null;
    if(state.tab==='graph'){
      const shared=sharedGraphStages[id];
      if(shared&&previous===id&&state.views.graph.expanded.includes(shared.rootId)){render();return;}
      const v=state.views.graph;
      if(id!==qkPvId)state.graphScale='structure';
      setFocus(null);
      // 'all' shows the full 5-stage semantic graph; every other stage is
      // already a standalone scoped subgraph whose nodes are top-level.
      v.expanded=shared?shared.baseExpanded.slice():[];
      v.scope='local';v.camera=null;v.bookmarkedNodeId=null;v.projectedFocusKey=null;
    }
    render();
  }
  // P5：跨模块探索只保存对象身份，Work Item / Scenario 数据仍由 QK Work Controller 派生。
  let navigationReturn=null;
  const ancestorsOf=id=>{const parts=id.split('/');return parts.slice(0,-1).map((_,i)=>parts.slice(0,i+1).join('/'));};
  const returnTabs={assignment:'Assignment',pipeline:'Pipeline',graph:'Graph'};
  function returnLabel(focus){
    if(focus?.kind==='work-item')return '← 返回 Work Item '+focus.workItemId;
    if(focus?.kind==='lane')return '← 返回 Lane '+focus.blockId;
    if(focus?.kind==='query')return '← 返回 Q'+(focus.tokenIndex??'');
    if(focus?.kind==='request')return '← 返回 Request '+focus.requestIndex;
    return '← 返回 '+(returnTabs[navigationReturn?.tab]||'Pipeline');
  }
  function navigateToGraph(targetNodeId){
    if(!targetNodeId||!semanticNodes.has(targetNodeId))return false;
    if(state.tab!=='graph')navigationReturn={tab:state.tab,kernelStage:activeKernelStage,focus:state.focus?{...state.focus}:null};
    saveCamera();
    const targetShared=sharedStageForNode(targetNodeId);
    activeKernelStage=targetShared?targetShared.id:null;
    state.graphScale='structure';
    setFocus(graphFocus(targetNodeId));
    // 只展开目标路径的祖先，避免整图展开；setFocus 会清空 Graph 选中态，因此在其后写回。
    const v=state.views.graph;
    v.expanded=targetShared?[...new Set([...targetShared.baseExpanded,...ancestorsOf(targetNodeId)])]:ancestorsOf(targetNodeId);
    v.scope=v.expanded.length?'local':'overall';
    v.camera=null;v.nodeId=targetNodeId;v.edgeId=null;v.bookmarkedNodeId=null;v.inspectorOpen=true;v.projectedFocusKey=focusKey();
    state.tab='graph';
    state.graphStage=targetShared?targetShared.id:stageForAssignment(graphFocus(targetNodeId));
    render();
    return true;
  }
  function returnFromNavigation(){
    const back=navigationReturn;if(!back)return;
    navigationReturn=null;
    const scenarioId=qkController?.getScenario?.()?.items?.[0]?.scenarioId;
    let focus=back.focus?{...back.focus}:null;
    // Scenario 变化后相同数字 ID 不再指同一个 Work Item，退回 qk_pv 而不按 ID 强行恢复。
    const detached=focus&&['request','query','work-item','lane'].includes(focus.kind)&&scenarioId&&focus.scenarioId&&focus.scenarioId!==scenarioId;
    if(detached)focus={kind:'module',rank:focus.rank??state.rank,semanticId:qkPvId,moduleId:qkPvId,objectId:'attention'};
    state.tab=back.tab||'pipeline';
    activeKernelStage=back.kernelStage??null;
    // setFocus 会按恢复的对象重新推导 Assignment 阶段，无需另存层级。
    setFocus(focus);
    render();
  }
  function saveCamera(){if(controller&&state.tab!=='graph')state.views[state.tab].camera=controller.getTransform();}
  function chrome(){
    const visibleStage=activeKernelStage||(state.tab==='graph'?state.graphStage:state.tab==='pipeline'?state.pipelineStage:state.assignmentStage);
    const lens=effectiveLens();
    root.dataset.activeTab=state.tab;
    root.dataset.activeStage=visibleStage||'';
    root.dataset.analysisLens=lens;
    root.dataset.peekStatic=state.peekStatic?'1':'0';
    if(document.body.classList.contains('csa-visual'))document.dispatchEvent(new CustomEvent('csa-view-change',{detail:structuredClone(state)}));
    root.querySelectorAll('[data-csa-peek-static]').forEach(btn=>{
      btn.classList.toggle('is-peeking',state.peekStatic);
      btn.setAttribute('aria-pressed',String(state.peekStatic));
    });
    const graphLensBar=root.querySelector('[data-csa-graph-lens-bar]');
    if(graphLensBar){
      graphLensBar.hidden=state.tab!=='graph';
      graphLensBar.querySelectorAll('[data-csa-graph-lens]').forEach(b=>{
        const on=b.dataset.csaGraphLens===lens;
        b.classList.toggle('is-selected',on);
        b.setAttribute('aria-pressed',String(on));
      });
    }
    const graphPeekBtn=root.querySelector('[data-csa-graph-peek]');
    if(graphPeekBtn){
      graphPeekBtn.hidden=state.tab!=='graph'||state.analysisLens!=='runtime';
    }
    root.querySelectorAll('[data-csa-tab]').forEach(b=>{const active=b.dataset.csaTab===state.tab;b.classList.toggle('is-selected',active);b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;});
    root.querySelector('#csa-panel').setAttribute('aria-labelledby','csa-tab-'+state.tab);
    const stagebar=root.querySelector('.csa-stagebar');
    if(stagebar)stagebar.hidden=false;
    root.querySelectorAll('[data-csa-stage]').forEach(b=>{const active=b.dataset.csaStage===visibleStage;b.classList.toggle('is-selected',active);b.setAttribute('aria-pressed',String(active));});
    // Graph 层级完全由 expanded 推导：没有展开节点 = 整体，存在展开节点 = 局部。
    const scope=state.tab==='graph'?(state.views.graph.expanded.length?'local':'overall'):state.views[state.tab].scope;
    if(state.tab==='graph')state.views.graph.scope=scope;
    const shared=activeSharedStage();
    const graphScaleBar=root.querySelector('[data-csa-graph-scale-bar]');
    if(graphScaleBar){
      graphScaleBar.hidden=state.tab!=='graph'||(!!activeKernelStage&&!shared)||!global.PtoCsaInstanceGraph;
      graphScaleBar.querySelectorAll('[data-csa-graph-scale]').forEach(b=>{
        const on=b.dataset.csaGraphScale===state.graphScale;
        b.classList.toggle('is-selected',on);
        b.setAttribute('aria-pressed',String(on));
      });
    }
    const causeWrap=root.querySelector('[data-csa-graph-cause-wrap]');
    if(causeWrap){
      const traceActs=global.PTO_CSA_QK_RUNTIME_TRACE?.storyChain?.acts||[];
      const graphRootActs=traceActs.filter(act=>act.graphRole!=='cost-context');
      const showCause=state.tab==='graph'&&effectiveLens()==='runtime'&&!shared&&state.graphScale!=='instances'&&graphRootActs.length>0;
      causeWrap.hidden=!showCause;
      if(showCause){
        const activeAct=graphRootActs.some(a=>a.id===state.activeStoryAct);
        const toggleBtn=causeWrap.querySelector('[data-csa-graph-cause-toggle]');
        if(toggleBtn)toggleBtn.classList.toggle('is-active',activeAct);
        const pop=causeWrap.querySelector('[data-csa-graph-cause-popover]');
        if(pop){
          pop.innerHTML='<div class="csa-pop-heading">计算图结构根因</div><div class="csa-pop-list">'+graphRootActs.map(act=>{
            const active=state.activeStoryAct===act.id;
            const shortLabel=act.id==='act1-qk-plan-barrier'?'Act 1 · qk_plan 单核边界':'Act 3 · 缺失 valid_block_mask 边';
            const sub=act.id==='act1-qk-plan-barrier'?'32 向量块与标量压缩合在同一 pl.at 节点':'valid_block_mask 止步于 sparse_attn_csa，未传入 Merge';
            return '<button type="button" class="csa-pop-row'+(active?' is-active':'')+'" data-csa-graph-act="'+esc(act.id)+'" aria-pressed="'+active+'"><span class="csa-sk-row-main"><b>'+esc(shortLabel)+'</b><small>'+esc(sub)+'</small></span>'+(active?'<span class="csa-pop-check" aria-hidden="true">✓</span>':'')+'</button>';
          }).join('')+'</div>';
        }
      }
    }
    const focusbar=root.querySelector('.csa-focusbar');if(focusbar)focusbar.hidden=true;
    root.querySelector('[data-csa-return]').hidden=state.tab!=='graph'||(!!activeKernelStage&&!shared)||(!shared&&state.graphScale==='instances')||scope!=='local';root.querySelector('[data-csa-return]').textContent='← 返回上级';
    const navReturn=root.querySelector('[data-csa-navreturn]');
    if(navReturn){navReturn.hidden=!navigationReturn;if(navigationReturn)navReturn.textContent=returnLabel(navigationReturn.focus);}
    const crumbs=activeKernelStage&&!shared?[{label:'Decode CSA'},{label:sharedGraphStages[activeKernelStage]?.label||(activeKernelStage===qProjectionId?'Q Projection':activeKernelStage===qkPlanId?'qk_plan':'Compressor')}]:state.tab==='pipeline'&&state.pipelineStage===qkPvId&&state.focus?.kind==='work-item'?focusCrumbs().filter(item=>!/^Request |^Q\d+$|^Work Item /.test(item.label)):focusCrumbs();
    const expandedList=state.views.graph.expanded;
    const sharedScope=()=>{
      const kernels=expandedList.filter(id=>id.split('/').length>=3);
      if(kernels.length){
        const focusId=graphIdForFocus()||'';
        const hit=kernels.find(id=>focusId.startsWith(id))||kernels.at(-1);
        return semanticNodes.get(hit)?.name||null;
      }
      const openBranches=shared.branches.filter(id=>expandedList.includes(id));
      if(openBranches.length>=2)return shared.scopeLabel;
      if(openBranches.length===1)return semanticNodes.get(openBranches[0])?.name||shared.label;
      return shared.label;
    };
    const scopeId=expandedList.at(-1),scopeName=shared?sharedScope():activeKernelStage?null:semanticNodes.get(scopeId)?.name;
    root.querySelector('[data-csa-breadcrumb]').innerHTML=crumbs.map((item,index)=>'<span class="csa-crumb">'+(index?'<span class="csa-crumb-separator" aria-hidden="true">/</span>':'')+(item.id!==undefined&&index<crumbs.length-1?'<button type="button" data-csa-crumb="'+esc(item.id)+'">'+esc(item.label)+'</button>':'<span aria-current="location">'+esc(item.label)+'</span>')+'</span>').join('')+(state.tab==='graph'&&scopeName?'<span class="csa-scope-context">视图层级：'+esc(scopeName)+'</span>':'');
    const drill=root.querySelector('[data-csa-drill]');if(drill)drill.disabled=state.tab==='graph';
  }
  // Jumping to a source line only reads correctly once the explorer releases the workarea,
  // so leave the local scene first and then scroll the editor to the range.
  function qkSource(file,a,z){
    // 始终按文件定位：主文件也可能不是当前打开的文件。
    const go=()=>global.PtoComputeIDE.openSource({file,start:a,end:z});
    if(state.open){close();requestAnimationFrame(go);}else go();
  }
  function details(){
    const host=root.querySelector('.csa-detail'),selection=state.focus,o=selection&&objects[objectForFocus()];
    if(!o){host.innerHTML='<span class="csa-eyebrow">DEEPSEEK V4 · CSA</span><h2>从数据归属理解计算</h2><p>选择 Rank、Tensor 或任务查看解释；点击“进入局部”查看它所属的关键关系。</p><dl><dt>Assignment</dt><dd>本地输入 → 全组 KV → 按 O Group 重分布</dd><dt>Pipeline</dt><dd>计算分支、Cache 就绪与跨 Rank 通信</dd><dt>默认容量</dt><dd>TP=2，T=256，整组 512 token 行</dd></dl><p class="csa-note">运行时 T 可变。图中两个 Rank 是同一程序的两个设备实例，源码中的 host rank 循环不表示设备串行执行。</p>';host.scrollTop=0;return;}
    host.innerHTML='<span class="csa-eyebrow">'+(selection.rank==null?'跨 Rank':'RANK '+selection.rank)+' · '+model.kindLabels[o.kind]+'</span><h2>'+esc(o.label)+'</h2><dl>'+[['What',o.what],['Why · 静态解释',o.why],['Data · 源码 Shape',o.data],['How · 源码组织',o.how]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl><button class="btn btn-sm" data-csa-drill>进入局部 →</button><section class="csa-sources"><h3>Source · 本地源码</h3>'+o.source.map(([f,a,z])=>{
      if(f==='decode_csa.py')return '<button class="btn btn-ghost btn-sm" data-csa-source="'+a+':'+z+'">'+f+' : '+a+'–'+z+' ↗</button>';
      // 子模块现在可以真正打开，用与主文件一致的入口，不再内联一段只读摘录。
      return '<button class="btn btn-ghost btn-sm" data-csa-source-file="'+esc(f)+':'+a+':'+z+'">'+esc(f)+' : '+a+'–'+z+' ↗</button>';
    }).join('')+'</section><p class="csa-note">源码事实与静态依赖示意。布局为简化示意，不代表实际调度、耗时或通信带宽。</p>';host.scrollTop=0;
  }
  // Deck P9 hub-and-spoke state: Graph fills Track 1, Pipeline fills Track 2,
  // Assignment leaves both tracks dark. All view changes pass through render().
  function syncP9Slider(activeTab){
    if(!root)return;
    const graphPath=root.querySelector('.p9-morph-path[data-path="graph"]');
    const pipelinePath=root.querySelector('.p9-morph-path[data-path="pipeline"]');
    const graphProgress=activeTab==='graph'?100:0;
    const pipelineProgress=activeTab==='pipeline'?100:0;
    if(graphPath){
      graphPath.style.setProperty('--progress',graphProgress+'%');
      graphPath.dataset.active=graphProgress>0?'true':'false';
      const track=graphPath.querySelector('.p9-morph-track');
      if(track){
        track.setAttribute('aria-valuenow',String(graphProgress));
        track.setAttribute('aria-valuetext',activeTab==='graph'?'Graph':'Assignment');
      }
    }
    if(pipelinePath){
      pipelinePath.style.setProperty('--progress',pipelineProgress+'%');
      pipelinePath.dataset.active=pipelineProgress>0?'true':'false';
      const track=pipelinePath.querySelector('.p9-morph-track');
      if(track){
        track.setAttribute('aria-valuenow',String(pipelineProgress));
        track.setAttribute('aria-valuetext',activeTab==='pipeline'?'Pipeline':'Assignment');
      }
    }
  }
  // Dual interaction: pointer drag scrubs live with real-time Morph progress & velocity;
  // short click (< 4px) or keyboard triggers unified auto-play Morph.
  function bindP9Slider(){
    const graphPath=root.querySelector('.p9-morph-path[data-path="graph"]');
    const pipelinePath=root.querySelector('.p9-morph-path[data-path="pipeline"]');
    if(!graphPath||!pipelinePath)return;
    let drag=null;
    const DRAG_THRESHOLD=4;
    const setProgress=(path,value)=>{
      if(!path)return;
      path.style.setProperty('--progress',value.toFixed(2)+'%');
      path.dataset.active=value>0.5?'true':'false';
    };
    const computePos=(entry,clientX)=>{
      const rect=entry.track.getBoundingClientRect();
      if(!rect.width)return 0;
      return clamp01((clientX-rect.left)/rect.width);
    };
    const updateTrackVisual=(entry,pos)=>{
      const prog=entry.view==='graph'?1-pos:pos;
      setProgress(graphPath,entry.view==='graph'?prog*100:0);
      setProgress(pipelinePath,entry.view==='pipeline'?prog*100:0);
      entry.track.setAttribute('aria-valuenow',String(Math.round(prog*100)));
      return prog;
    };
    const posToMorphT=(fromView,toView,pos)=>{
      if(fromView==='assignment'&&toView==='pipeline')return pos;
      if(fromView==='pipeline'&&toView==='assignment')return 1-pos;
      if(fromView==='assignment'&&toView==='graph')return 1-pos;
      if(fromView==='graph'&&toView==='assignment')return pos;
      return pos;
    };
    const startScrubForDrag=(d,pos)=>{
      const entry=d.entry;
      let fromView=state.tab;
      // Cross-track drag: pivot to Assignment first so scrub always runs between adjacent views.
      if((entry.view==='pipeline'&&fromView==='graph')||(entry.view==='graph'&&fromView==='pipeline')){
        switchTab('assignment',{instant:true});
        fromView='assignment';
      }
      const toView=entry.view==='pipeline'
        ?(fromView==='pipeline'?'assignment':'pipeline')
        :(fromView==='graph'?'assignment':'graph');
      d.fromView=fromView;
      d.toView=toView;
      d.scrubStarted=true;
      entry.path.setAttribute('data-dragging','');
      d.morphActive=beginViewScrub(fromView,toView);
      const t=posToMorphT(fromView,toView,pos);
      d.t=t;
      updateTrackVisual(entry,pos);
      if(d.morphActive)updateViewScrub(t);
    };
    const onMove=event=>{
      if(!drag||event.pointerId!==drag.id)return;
      const pos=computePos(drag.entry,event.clientX);
      if(!drag.scrubStarted){
        if(Math.abs(event.clientX-drag.startX)<DRAG_THRESHOLD)return;
        startScrubForDrag(drag,pos);
        return;
      }
      updateTrackVisual(drag.entry,pos);
      const t=posToMorphT(drag.fromView,drag.toView,pos);
      drag.t=t;
      if(drag.morphActive)updateViewScrub(t);
    };
    const release=()=>{
      if(!drag)return null;
      const d=drag;
      drag=null;
      d.entry.path.removeAttribute('data-dragging');
      try{if(d.entry.track.hasPointerCapture?.(d.id))d.entry.track.releasePointerCapture(d.id);}catch(_){}
      window.removeEventListener('pointermove',onMove);
      window.removeEventListener('pointerup',onUp);
      window.removeEventListener('pointercancel',onCancel);
      window.removeEventListener('blur',onBlur);
      return d;
    };
    const onUp=event=>{
      if(!drag||event.pointerId!==drag.id)return;
      const pos=computePos(drag.entry,event.clientX);
      const d=release();
      if(!d)return;
      if(d.scrubStarted){
        const t=posToMorphT(d.fromView,d.toView,pos);
        const finalView=t>=0.5?d.toView:d.fromView;
        if(d.morphActive){
          endViewScrub(finalView,{syncSlider:true});
        }else if(finalView!==state.tab){
          switchTab(finalView);
        }else{
          syncP9Slider(state.tab);
        }
        return;
      }
      // Short click (< 4px): snap to clicked half with unified auto-play Morph.
      const target=d.entry.view==='graph'?(pos<=0.5?'graph':'assignment'):(pos>=0.5?'pipeline':'assignment');
      if(target!==state.tab)switchTab(target);
      else syncP9Slider(state.tab);
    };
    const onCancel=event=>{
      if(!drag||(event&&event.pointerId!=null&&event.pointerId!==drag.id))return;
      const d=release();
      if(!d)return;
      if(d.scrubStarted&&d.morphActive){
        endViewScrub(d.fromView,{syncSlider:true});
      }else{
        syncP9Slider(state.tab);
      }
    };
    const onBlur=()=>{if(drag)onCancel();};
    for(const entry of [
      {view:'graph',path:graphPath,track:graphPath.querySelector('.p9-morph-track')},
      {view:'pipeline',path:pipelinePath,track:pipelinePath.querySelector('.p9-morph-track')},
    ]){
      if(!entry.track)continue;
      entry.track.addEventListener('pointerdown',event=>{
        if(drag||event.button!==0)return;
        event.preventDefault();
        try{entry.track.setPointerCapture(event.pointerId);}catch(_){}
        drag={entry,id:event.pointerId,startX:event.clientX,startY:event.clientY,scrubStarted:false,morphActive:false,fromView:state.tab,toView:entry.view,t:0};
        window.addEventListener('pointermove',onMove);
        window.addEventListener('pointerup',onUp);
        window.addEventListener('pointercancel',onCancel);
        window.addEventListener('blur',onBlur);
      });
      entry.track.addEventListener('keydown',event=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
        event.preventDefault();
        event.stopPropagation();
        const graph=entry.view==='graph';
        const target=event.key==='Home'?'assignment'
          :event.key==='End'?(graph?'graph':'pipeline')
          :event.key===(graph?'ArrowLeft':'ArrowRight')?entry.view:'assignment';
        if(target!==state.tab)switchTab(target);
      });
    }
  }
  let assignmentDetail=null;
  function leaveAssignment(){
    assignmentDetail?.destroy();
    assignmentDetail=null;
  }
  function ensureQkController(qkHost){
    if(!qkHost)return;
    if(qkController){
      qkController.setViewMode?.(effectiveLens(),{silent:true});
      qkController.setSelection(qkSelection());
      qkController.setStoryAct?.(state.activeStoryAct);
      return;
    }
    qkController=global.PtoCsaQkWork.create(qkHost,{
      onDrill:(scenario,lane,id,groupOf)=>{
        if(state.tab!=='assignment'||assignmentDetail)return;
        cancelActiveMorph();
        assignmentDetail=global.PtoCsaAssignmentDetail.mount(qkHost,{
          scenario,lane,id,groupOf,rank:qkController.getState().rank,getLens:effectiveLens,
          onBack:leaveAssignment,
          onPipeline:item=>{
            const d=global.PtoCsaQkWork.getWorkItemDetails(item.id,scenario.queue,scenario.blockCount);
            setFocus({kind:'work-item',rank:qkController.getState().rank,scenarioId:item.scenarioId,
              moduleId:qkPvId,operationId:qkPvId+'/dispatch',workItemId:item.id,requestIndex:item.requestIndex,
              tokenIndex:item.token,positionId:item.positionId,sparseBlockIndex:item.sparseBlock,valid:item.valid,
              validKvCount:item.validKvCount,queuePosition:d.queuePosition,laneId:d.block,laneIteration:d.iteration});
            state.tab='pipeline';
            state.pipelineStage=qkPvId;
            state.pipelineScale=effectiveLens()==='runtime'?'runtime':'instances';
            render();
          }
        });
      },
      onSource:qkSource,
      rank:state.focus?.rank??state.rank,
      viewMode:effectiveLens(),
      onViewModeChange:next=>{setAnalysisLens(next);},
      selection:qkSelection(),
      activeAct:state.activeStoryAct,
      onSelectAct:actId=>{state.activeStoryAct=actId||null;},
      onOpenPipeline:payload=>{
        cancelActiveMorph();
        if(payload?.actId!==undefined)state.activeStoryAct=payload.actId;
        if(payload?.rank!=null)state.rank=payload.rank;
        activeKernelStage=null;
        const fromTab=state.tab;
        state.pipelineStage=qkPvId;
        if(payload?.lane!=null){
          const sc=qkController?.getScenario?.();
          // The lane drives the overview. Keep the item's identity on the return trip.
          const origin=global.PtoStoryAssignment && state.focus?.kind==='work-item' &&
            sc?.byId.has(state.focus.workItemId) && state.focus.rank===state.rank ? state.focus : null;
          setFocus({kind:'lane',rank:state.rank,scenarioId:sc?.items?.[0]?.scenarioId||null,moduleId:qkPvId,
            operationId:qkPvId+'/dispatch',blockId:payload.lane,laneId:payload.lane,
            ...(origin?{workItemId:origin.workItemId}:{})});
        }
        renderWithMorph(fromTab,'pipeline',()=>{
          state.tab='pipeline';
          render();
        });
      },
      onOpenGraph:(targetId,actId)=>{
        if(actId)state.activeStoryAct=actId;
        navigateToGraph(targetId);
      },
      onContext:context=>{
        setFocus({kind:'module',rank:context.rank,scenarioId:context.scenarioId,semanticId:qkPvId,moduleId:qkPvId,objectId:'attention'});chrome();
      },
      onSelection:selection=>{
        navigationReturn=null;
        if(selection.type==='item')setFocus({kind:'work-item',rank:selection.rank,scenarioId:selection.scenarioId,moduleId:qkPvId,operationId:qkPvId+'/dispatch',workItemId:selection.id,requestIndex:selection.requestIndex,tokenIndex:selection.tokenIndex,positionId:selection.positionId,sparseBlockIndex:selection.sparseBlockIndex,valid:selection.valid,validKvCount:selection.validKvCount,queuePosition:selection.queuePosition,laneId:selection.laneId,laneIteration:selection.laneIteration});
        else if(selection.type==='request')setFocus({kind:'request',rank:selection.rank,scenarioId:selection.scenarioId,moduleId:qkPvId,requestIndex:selection.requestIndex});
        else if(selection.type==='query')setFocus({kind:'query',rank:selection.rank,scenarioId:selection.scenarioId,moduleId:qkPvId,requestIndex:selection.requestIndex,tokenIndex:selection.tokenIndex});
        else setFocus({kind:'lane',rank:selection.rank,scenarioId:selection.scenarioId,moduleId:qkPvId,operationId:qkPvId+'/dispatch',blockId:selection.block,laneId:selection.laneId});
        chrome();
      }
    });
  }
  function ensureQkPipelineController(qkPipelineHost){
    if(!qkPipelineHost)return;
    const context=qkController?.getState()||{mode:'source',workload:global.PTO_CSA_QK_RUNTIME_TRACE?'trace':'mixed',position:8192,rank:state.focus?.rank??state.rank};
    if(!qkPipelineController)qkPipelineController=global.PtoCsaQkPipeline.create(qkPipelineHost,{
      scale:state.pipelineScale,
      lens:effectiveLens(),
      onLensChange:next=>{setAnalysisLens(next);},
      onScaleChange:next=>{state.pipelineScale=next;},
      onFocus:focus=>{navigationReturn=null;setFocus(focus);chrome();},
      onSelectAct:actId=>{state.activeStoryAct=actId||null;},
      onOpenAssignment:payload=>{
        cancelActiveMorph();
        if(payload?.actId)state.activeStoryAct=payload.actId;
        if(payload?.rank!=null){state.rank=payload.rank;qkController?.setRank?.(payload.rank);}
        const fromTab=state.tab;
        if(payload?.actId==='act1-qk-plan-barrier'&&isKernelStageId(qkPlanId)){
          activeKernelStage=qkPlanId;
          state.assignmentStage=qkPlanId;
          stageRanks.set(qkPlanId,state.rank);
          state.tab='assignment';
          render();
          return;
        }
        activeKernelStage=null;
        state.assignmentStage=qkPvId;
        if(payload?.lane!=null){
          const sc=qkController?.getScenario?.();
          setFocus({kind:'lane',rank:state.rank,scenarioId:sc?.items?.[0]?.scenarioId||null,moduleId:qkPvId,operationId:qkPvId+'/dispatch',blockId:payload.lane,laneId:payload.lane});
        }
        renderWithMorph(fromTab,'assignment',()=>{
          state.tab='assignment';
          render();
        });
      },
      onSource:qkSource,
      onNavigate:navigateToGraph,
      onRankChange:qkSetRank,
      onSyncRuntimeInput:()=>qkController?.syncRuntimeInput?.()||global.PtoCsaQkWork.deriveScenario({mode:'source',workload:global.PTO_CSA_QK_RUNTIME_TRACE?'trace':'mixed',position:8192,rank:state.rank}),
      moduleId:qkPvId
    });
    qkPipelineController.update(isQkFocus(state.focus)?state.focus:null,context,qkController?.getScenario(),state.pipelineScale,state.activeStoryAct,effectiveLens());
  }
  function render(){
    leaveAssignment();
    incoreMorph?.cancel();
    if(global.PtoCsaGraphMorph?.isActive())global.PtoCsaGraphMorph.cancel();
    setGraphHostVisibility(false);
    syncP9Slider(state.tab);
    controller?.destroy();controller=null;semanticController?.destroy();semanticController=null;const stage=root.querySelector('.csa-stage'),view=state.views[state.tab];stage.replaceChildren();
    const kernelStageModel=activeKernelStage===qProjectionId?global.PtoCsaQProjectionModel
      :activeKernelStage===compressorId?global.PtoCsaCompressorModel
      :activeKernelStage===qkPlanId?global.PtoCsaQkPlanModel:null;
    const shared=activeSharedStage();
    const kernelStageActive=!!kernelStageModel&&!!global.PtoCsaKernelStage&&!shared;
    root.querySelectorAll('[data-csa-kernel-host]').forEach(host=>{host.hidden=!kernelStageActive||host.dataset.csaKernelHost!==activeKernelStage;});
    root.querySelectorAll('[data-csa-kernel-stage]').forEach(button=>{button.hidden=document.body.classList.contains('csa-visual')||state.tab!=='graph'||kernelStageActive;});
    const graphInstanceActive=!kernelStageActive&&!shared&&state.tab==='graph'&&state.graphScale==='instances'&&!!global.PtoCsaInstanceGraph;
    root.querySelector('[data-csa-full-graph]').hidden=document.body.classList.contains('csa-visual')||state.tab!=='graph'||graphInstanceActive||kernelStageActive;
    root.querySelector('[data-csa-qk-graph]').hidden=document.body.classList.contains('csa-visual')||state.tab!=='graph'||graphInstanceActive||kernelStageActive;
    const qkHost=root.querySelector('.csa-qk-host'),qkActive=state.tab==='assignment'&&state.assignmentStage===qkPvId;
    const stageHost=root.querySelector('.csa-stage-host:not(.csa-kvsp-host)'),stageHostActive=state.tab!=='graph'&&(state.tab==='assignment'?state.assignmentStage:state.pipelineStage)!==qkPvId;
    const qkPipelineHost=root.querySelector('.csa-qk-pipeline-host'),qkPipelineActive=state.tab==='pipeline'&&state.pipelineStage===qkPvId;
    const graphInstanceHost=root.querySelector('.csa-graph-instance-host');
    if(!qkActive)qkController?.pause();
    root.querySelector('.csa-workspace').hidden=state.tab!=='graph'||graphInstanceActive||kernelStageActive;
    if(graphInstanceHost)graphInstanceHost.hidden=!graphInstanceActive;
    qkHost.hidden=!qkActive||kernelStageActive;stageHost.hidden=!stageHostActive||kernelStageActive;qkPipelineHost.hidden=!qkPipelineActive||kernelStageActive;
    for(const [id,stageController] of stageControllers)if(id!==activeKernelStage||!kernelStageActive)stageController.pause();
    if(kernelStageActive){
      qkController?.pause();
      const id=activeKernelStage;
      if(!stageControllers.has(id)){
        const host=root.querySelector('[data-csa-kernel-host="'+id+'"]');
        stageControllers.set(id,global.PtoCsaKernelStage.mount(host,{
          model:kernelStageModel,
          renderTiles:id===qProjectionId?global.PtoCsaQProjectionTiles.render:undefined,
          pipelineFactory:(id===compressorId||id===qProjectionId||id===qkPlanId)?global.PtoCsaCompressorPipeline:undefined,
          onSource:qkSource,
          onRank:rank=>{stageRanks.set(id,rank);if(sharedGraphStages[id])state.rank=rank;},
          onTab:(tab,selected)=>{if(tab==='graph'&&sharedGraphStages[id]&&selected){state.views.graph.stageSelectionKey=selected.key;openStageSelection(id,selected);return;}state.tab=tab;if(tab==='graph'){selectStage(id);return;}render();},
          onExit:()=>{selectStage('all');},
        }));
      }
      const focused=semanticNodes.get(graphIdForFocus());
      const focusCtx=focused?.stageContext||focused?.compressor;
      if(sharedGraphStages[id]&&focusCtx&&state.views.graph.projectedFocusKey!==stageControllers.get(id).graphFocusKey){
        stageControllers.get(id).setGraphSelection?.(focusCtx);
        stageControllers.get(id).graphFocusKey=state.views.graph.projectedFocusKey;
        state.views.graph.stageSelectionKey=stageControllers.get(id).getSelection?.().key;
      }
      stageControllers.get(id).update(state.tab,stageRanks.get(id)??state.rank);
      chrome();return;
    }
    if(stageHostActive){
      const currentStage=state.tab==='pipeline'?state.pipelineStage:state.assignmentStage;
      if(!stageViewsController&&global.PtoCsaStageViews){
        stageViewsController=global.PtoCsaStageViews.mount(stageHost,{
          onSource:qkSource,
          onNavigateGraph:id=>{state.graphScale='structure';navigateToGraph(id);},
          onRankChange:r=>{state.rank=r;if(qkController)qkController.setRank(r);chrome();},
          onOpenQkPv:targetMode=>{
            state.tab=targetMode==='pipeline'?'pipeline':'assignment';
            if(state.tab==='pipeline'){state.pipelineStage=qkPvId;state.pipelineScale='instances';}
            else state.assignmentStage=qkPvId;
            render();
          }
        });
      }
      stageViewsController?.update(state.tab,currentStage,state.rank);
      chrome();return;
    }
    if(graphInstanceActive){
      const defaultWorkload=global.PTO_CSA_QK_RUNTIME_TRACE?'trace':'mixed';
      const context=qkController?.getState()||{mode:'source',workload:defaultWorkload,position:8192,rank:state.focus?.rank??state.rank};
      const sc=qkController?.getScenario()||global.PtoCsaQkWork.deriveScenario(context);
      if(!graphInstanceController){
        const syncInstanceItem=itemId=>{
          const curCtx=qkController?.getState()||{mode:'source',workload:defaultWorkload,position:8192,rank:state.focus?.rank??state.rank};
          const curSc=qkController?.getScenario()||global.PtoCsaQkWork.deriveScenario(curCtx);
          const it=curSc.byId.get(itemId);
          if(it){
            const d=global.PtoCsaQkWork.getWorkItemDetails(it.id,curSc.queue,curSc.blockCount);
            setFocus({kind:'work-item',rank:curCtx.rank,scenarioId:curSc.items[0]?.scenarioId,moduleId:qkPvId,operationId:qkPvId+'/dispatch',workItemId:it.id,requestIndex:it.requestIndex,tokenIndex:it.token,positionId:it.positionId,sparseBlockIndex:it.sparseBlock,valid:it.valid,validKvCount:it.validKvCount,queuePosition:d.queuePosition,laneId:d.block,laneIteration:d.iteration});
          }
        };
        graphInstanceController=global.PtoCsaInstanceGraph.mount(graphInstanceHost,{
          onSource:qkSource,
          onSelectItem:itemId=>{syncInstanceItem(itemId);chrome();},
          onOpenPipeline:itemId=>openStaticItem(itemId,syncInstanceItem)
        });
      }
      graphInstanceController.update(sc,state.focus?.workItemId);
      chrome();return;
    }
    if(state.tab==='graph'&&state.graphStage===qkPvId&&state.graphScale==='structure'){
      root.querySelector('.csa-footer').hidden=true;
      root.querySelector('.csa-inspector').hidden=true;
      const templateHost=document.createElement('div');templateHost.className='csa-canonical-template-host';stage.append(templateHost);
      const sc=qkController?.getScenario()||global.PtoCsaQkWork.deriveScenario({mode:'source',workload:global.PTO_CSA_QK_RUNTIME_TRACE?'trace':'mixed',position:8192,rank:state.rank});
      const selectTemplateItem=itemId=>{const it=sc.byId.get(itemId);if(!it)return;const d=global.PtoCsaQkWork.getWorkItemDetails(it.id,sc.queue,sc.blockCount);setFocus({kind:'work-item',rank:state.rank,scenarioId:it.scenarioId,moduleId:qkPvId,operationId:qkPvId+'/dispatch',workItemId:it.id,requestIndex:it.requestIndex,tokenIndex:it.token,positionId:it.positionId,sparseBlockIndex:it.sparseBlock,valid:it.valid,validKvCount:it.validKvCount,queuePosition:d.queuePosition,laneId:d.block,laneIteration:d.iteration});chrome();};
      semanticController=global.PtoCsaInstanceGraph.mount(templateHost,{template:true,onSource:qkSource,onSelectItem:selectTemplateItem,onOpenPipeline:itemId=>openStaticItem(itemId,selectTemplateItem)});
      semanticController.update(sc,state.focus?.workItemId);chrome();return;
    }
    if(qkActive){
      ensureQkController(qkHost);
      chrome();return;
    }
    if(qkPipelineActive){
      ensureQkPipelineController(qkPipelineHost);
      root.querySelector('.csa-focusbar').innerHTML='';chrome();return;
    }
    // Decode CSA 的 Assignment / Pipeline 均在上方返回；旧版 Distributed Execution 不再进入渲染分支。
    if(state.tab!=='graph'){chrome();return;}
    root.querySelector('.csa-focusbar').innerHTML=state.tab==='graph'?'':Object.entries(model.topics).map(([key,label])=>'<button class="btn btn-ghost btn-sm '+(view.topic===key?'is-selected':'')+'" data-csa-focus="'+key+'" aria-pressed="'+(view.topic===key)+'">'+label+'</button>').join('');
    if(state.tab==='graph'){
      root.querySelector('.csa-footer').hidden=true;
      root.querySelector('.csa-inspector').hidden=true;
      root.querySelector('.csa-caption').innerHTML='<b>CSA Compute Graph</b><span>Stage 为语义分组；Module 可用 + 逐层展开。Tensor / Cache 表示数据与状态；连线区分数据与 Task / Control 依赖，不表示执行时长。</span>';
      const storyBar=root.querySelector('[data-csa-graph-storybar]');
      const traceActs=global.PTO_CSA_QK_RUNTIME_TRACE?.storyChain?.acts||[];
      const graphRootActs=traceActs.filter(act=>act.graphRole!=='cost-context');
      if(storyBar){
        if(effectiveLens()==='runtime'&&!shared&&graphRootActs.length){
          storyBar.hidden=false;
          storyBar.innerHTML='<span class="csa-gsb-kicker">计算图结构根因</span>'+graphRootActs.map(act=>{
            const active=state.activeStoryAct===act.id;
            const shortLabel=act.id==='act1-qk-plan-barrier'?'Act 1 · qk_plan 单核边界':'Act 3 · 缺失 valid_block_mask 边';
            return '<button type="button" class="btn btn-sm csa-gsb-chip'+(active?' is-active':'')+'" data-csa-graph-act="'+esc(act.id)+'" aria-pressed="'+active+'" title="'+esc(act.graphCause||'')+'">'+esc(shortLabel)+'</button>';
          }).join('');
        }else{
          storyBar.hidden=true;
          storyBar.innerHTML='';
        }
      }
      stage.classList.add('csa-semantic-stage');
      const graphActForNode=nodeId=>{
        if(!nodeId||activeSharedStage())return null;
        if(/(^|\/)(plan|order|qk-plan-tid)$/.test(nodeId))return 'act1-qk-plan-barrier';
        if(/(^|\/)(window|selected)$/.test(nodeId))return 'act2-qk-pv-parity';
        if(/(^|\/)(valid-block-mask|invalid-block|partial-write|partial-oi|publish|merge)$/.test(nodeId))return 'act3-invalid-zero-flow';
        if(nodeId==='sparse'||nodeId==='sparse/attention')return state.activeStoryAct==='act1-qk-plan-barrier'||state.activeStoryAct==='act3-invalid-zero-flow'?state.activeStoryAct:null;
        return null;
      };
      semanticController=global.PtoVisualization2Graph.mount(stage,{onSelect:()=>{},onView:patch=>{
        if(patch.expanded){
          const opened=new Set(patch.expanded);
          patch.expanded=patch.expanded.filter(id=>id.split('/').slice(0,-1).every((_,i)=>opened.has(id.split('/').slice(0,i+1).join('/'))));
          const focusId=graphIdForFocus();
          if(focusId){
            const ancestors=ancestorsOf(focusId);
            const collapsed=ancestors.find(id=>!opened.has(id));
            if(collapsed){
              const nextFocus=graphFocus(collapsed);
              if(nextFocus){state.focus=nextFocus;state.views.graph.nodeId=collapsed;state.views.graph.projectedFocusKey=focusKey();}
            }
          }
        }
        if(patch.expanded){delete patch.nodeId;delete patch.inspectorOpen;}
        if(patch.nodeId)state.views.graph.edgeId=null;
        Object.assign(state.views.graph,patch);
        if(!semanticController)return;
        if(patch.expanded)state.views.graph.scope=patch.expanded.length?'local':'overall';
        semanticController.update(null,state.views.graph,{active:true});chrome();
      },adapter:{
        getModel:activeGraphModel,executionData:()=>null,fitOnEnter:true,fitHeightRatio:.72,fitPadding:()=>document.body.classList.contains('csa-visual')?{top:64,right:56,bottom:96,left:56}:(global.innerWidth<=800?{top:192,right:48,bottom:90,left:48}:{top:136,right:48,bottom:90,left:48}),layoutOptions:{rootLayerGap:90,childLayerGap:56,...(shared?{parallelBranches:true}:{})},labelMinWidth:96,autoFitExpanded:document.body.classList.contains('csa-visual'),focusExpandedTop:false,stageLabel:g=>'<b>'+esc(g.label)+'</b>',
        // Runtime-only hot-node marks: decoration never touches node geometry,
        // so Runtime <-> Static keeps an exact 0px layout.
        decorateKey:()=>effectiveLens()+':'+state.graphStage,
        decorate:(scene,nodes,graph)=>{
          const hot=effectiveLens()==='runtime'&&state.graphStage===qkPvId?new Set(['window','selected','invalid-block']):null;
          scene.querySelectorAll('[data-pypa-node]').forEach(el=>{
            if(hot&&hot.has(el.dataset.pypaNode))el.setAttribute('data-csa-rt-hot','');
            else el.removeAttribute('data-csa-rt-hot');
          });
        },
        context:()=> '源码静态数据、状态和 Task ID 依赖；Stage 不表示严格串行。',
        resolveFocus:(g,selection,v)=>{
          const fullId=graphIdForFocus(),path=fullId?.split('/')||[];
          let nodeId=null;
          while(path.length&&!nodeId){const candidate=path.join('/');if(g.nodes.some(n=>n.id===candidate))nodeId=candidate;else path.pop();}
          // Scoped subgraphs expose subtree nodes at top level; match the leaf.
          if(!nodeId&&fullId){const leaf=fullId.split('/').at(-1);if(g.nodes.some(n=>n.id===leaf))nodeId=leaf;}
          return {nodeId,edgeId:v.edgeId,related:nodeId?[nodeId]:[],kind:'node'};
        },
        hasInspector:()=>!!(state.views.graph.nodeId||state.views.graph.edgeId),
        onNode:id=>{const matchedAct=graphActForNode(id);if(matchedAct)state.activeStoryAct=matchedAct;const gf=graphFocus(id);setFocus(gf);state.graphStage=shared?shared.id:stageForAssignment(gf);state.views.graph.projectedFocusKey=focusKey();state.views.graph.nodeId=id;state.views.graph.bookmarkedNodeId=null;state.views.graph.edgeId=null;state.views.graph.inspectorOpen=true;semanticController.update(null,state.views.graph,{active:true});chrome();},
        onEdge:id=>{setFocus(null);state.views.graph.edgeId=id;state.views.graph.bookmarkedNodeId=null;state.views.graph.inspectorOpen=true;semanticController.update(null,state.views.graph,{active:true});chrome();},
        onSync:()=>{},
        onAction:tab=>{
          if(['assignment','pipeline'].includes(tab)){
            const curId=state.views.graph.nodeId||graphIdForFocus();
            const cur=semanticNodeFor(curId);
            const ctx=cur?.stageContext||cur?.compressor;
            const matchedAct=graphActForNode(curId);
            if(matchedAct){
              state.activeStoryAct=matchedAct;
              if(tab==='assignment'&&matchedAct==='act1-qk-plan-barrier'&&isKernelStageId(qkPlanId)){
                activeKernelStage=qkPlanId;
                state.assignmentStage=qkPlanId;
                stageRanks.set(qkPlanId,state.rank);
              }else{
                activeKernelStage=null;
                state.assignmentStage=qkPvId;
                state.pipelineStage=qkPvId;
              }
            }else if(ctx?.stage){
              activeKernelStage=ctx.stage;
            }else if(cur?.compressor){
              activeKernelStage=compressorId;
            }
            state.tab=tab;
            render();
          }
        },
        onSource:range=>{const [file,a,z]=range.split(':');qkSource(file,Number(a),Number(z));},
        inspector:(node,sync,g)=>{
          const selectedEdge=g.edges.find(edge=>edge.id===state.views.graph.edgeId);
          const semanticNode=node?.semantic||semanticNodeFor(node?.id)||semantic.nodes.find(item=>item.id===node?.id?.split('/')[0]);
          const byId=new Map(g.nodes.map(item=>[item.id,item]));
          const label=id=>byId.get(id)?.title||id;
          const semanticLabel=id=>g.nodes.find(item=>item.id===id||item.id.endsWith('/'+id))?.title||id;
          const kind=edge=>edge.communication?'跨 Rank Communication':({data:'Data',state:'State',feedback:'跨 Decode Step State',control:'Control',computation:'Computation'}[edge.type]||edge.type);
          const connection=edge=>`${label(edge.s)} → ${label(edge.t)} · ${kind(edge)}${edge.label?' · '+edge.label:''}`;
          const section=(title,rows)=>rows.length?'<section><h3>'+esc(title)+'</h3><dl>'+rows.map(([key,value])=>'<dt>'+esc(key)+'</dt><dd>'+esc(value)+'</dd>').join('')+'</dl></section>':'';
          if(selectedEdge){
            const sourceNode=byId.get(selectedEdge.s)?.semantic,targetNode=byId.get(selectedEdge.t)?.semantic;
            const html=section('Dependency',[["Type",kind(selectedEdge)],["What",selectedEdge.label||'源码静态关系'],["Producer",label(selectedEdge.s)],["Consumer",label(selectedEdge.t)]])+
              section('Source',[["Producer",sourceNode?.source?.file+' : '+(sourceNode?.source?.ranges||[]).map(range=>range.start+'–'+range.end).join('、')],["Consumer",targetNode?.source?.file+' : '+(targetNode?.source?.ranges||[]).map(range=>range.start+'–'+range.end).join('、')]].filter(([,value])=>value&&!value.startsWith('undefined')));
            return {title:selectedEdge.label||'依赖',html};
          }
          const item=semanticNode,payload=item?.[item.type]||{},incoming=node?g.edges.filter(edge=>edge.t===node.id):[],outgoing=node?g.edges.filter(edge=>edge.s===node.id):[];
          const loc=item?.source?.ranges?.[0],file=item?.source?.file;
          const shapeView=global.PTO_COMPUTATION_PRESENTATION.shapeLine(global.PTO_COMPUTATION_PRESENTATION.shapeAxes(semantic,payload));
          const shape=shapeView?.text&&(shapeView.symbol!==shapeView.text?shapeView.symbol+' = '+shapeView.text:shapeView.text);
          const facts=(item?.provenance||[]).filter(entry=>entry.kind==='fact');
          const resolved=(item?.provenance||[]).filter(entry=>entry.kind==='resolved');
          const descriptions={sparse:'qk_plan 生成候选与 qk_order；qk_pv 按 Work Item 执行 QK、Softmax 和 PV，写出 Partial m/l/o。跨 Sparse Block 的合并与归一化由下游 csa_merge_pack_publish 完成。'};
          const context=item?.stageContext||item?.compressor;
          const contextStageId=context?.stage||compressorId;
          const contextBranch=context?.branchLabel||(context?.branch==='main'?'Main Compressor':'Indexer Compressor');
          const contextHtml=context?section('计算上下文',[['Rank',String(stageRanks.get(contextStageId)??state.rank)],['Branch',contextBranch],['Kernel',context.kernel],...(context.split!=null?[['Split','Split '+context.split]]:[]),...(context.iteration!=null?[['Iteration',String(context.iteration)]]:[]),...(context.kRange?[['K input',context.kRange]]:[])])+['assignment','pipeline'].map(tab=>'<button class="btn btn-ghost btn-sm" data-viz2-graph-action="'+tab+'">'+(tab==='assignment'?'Assignment':'Pipeline')+' ↗</button>').join(''):'';
          const matchedActId=graphActForNode(node?.id);
          const matchedAct=matchedActId?traceActs.find(a=>a.id===matchedActId):null;
          const traceRd=global.PTO_CSA_QK_RUNTIME_TRACE?.ranks?.[String(state.rank)]||global.PTO_CSA_QK_RUNTIME_TRACE?.ranks?.['0']||null;
          let runtimeCauseHtml='';
          if(effectiveLens()==='runtime'&&matchedAct&&traceRd?.chain){
            const c=traceRd.chain, wp=c.workProfile, proj=c.projectedAfterFix;
            const isCostContext=matchedAct.graphRole==='cost-context';
            const rows=matchedAct.id==='act1-qk-plan-barrier'
              ? [['实测瓶颈',c.qkPlan.durUs.toFixed(1)+' µs · 1/72 核（'+c.qkPlan.coreName+'）'],['图结构根因','32 个独立向量块与 1,280 标量压缩合在同一 pl.at 节点'],['直修预期','拆分为 pl.spmd(32) + 轻量压缩，预计省 ~'+Math.round(proj.qkPlanSavingUs)+' µs']]
              : isCostContext
              ? [['路径代价差','SB0 '+wp.fittedCostUs.sb0Us+' µs (2×连续DMA) vs CMP '+wp.fittedCostUs.cmpUs+' µs (128×标量Gather · '+wp.fittedCostUs.costRatio+'×)'],['与双峰关系','计算图拓扑无缺陷（改排不改图）；代价差仅为前提，2.5× 奇偶双峰源于 Assignment 层 qk_order 同余碰撞'],['实测双峰',traceRd.summary.aicMaxMinRatio.toFixed(2)+'×（12 慢 '+traceRd.summary.slowAicMeanUs.toFixed(0)+' µs vs 12 快 '+traceRd.summary.fastAicMeanUs.toFixed(0)+' µs）']]
              : [['实测浪费',wp.invalidPct+'% 无效块 · 写零 '+wp.invalidZeroMiB+' MiB + 读零 '+wp.invalidZeroMiB+' MiB'],['缺失语义边','valid_block_mask 止步于 sparse_attn_csa，未传入 Merge（'+wp.mergeLoopInvalidPct+'% 空算）'],['直修预期','传出 mask 并去零写/跳过空块，预计省 ~'+Math.round(proj.qkAiv0TailSavingUs+proj.mergeSavingUs)+' µs']];
            const srcRef=isCostContext?(matchedAct.sourceRefs?.[1]||matchedAct.sourceRefs?.[0]):matchedAct.sourceRefs?.[0];
            const cardHeading=isCostContext
              ? '访存分支代价对照 · 辅助理解 ACT 0'+matchedAct.order+'（非图拓扑问题）'
              : '计算图结构归因 · ACT 0'+matchedAct.order+'（Rank '+traceRd.rank+'）';
            runtimeCauseHtml='<section class="csa-graph-cause-card'+(isCostContext?' is-context':'')+'"><h3>'+esc(cardHeading)+'</h3>'+
              '<dl>'+rows.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+
              '<div class="csa-graph-cause-actions">'+
                (isCostContext
                  ? '<button type="button" class="btn btn-ghost btn-sm" data-viz2-graph-action="assignment">Assignment 24-Lane（主定位）↗</button><button type="button" class="btn btn-ghost btn-sm" data-viz2-graph-action="pipeline">Pipeline 实测泳道 ↗</button>'
                  : '<button type="button" class="btn btn-ghost btn-sm" data-viz2-graph-action="pipeline">Pipeline 实测泳道 ↗</button><button type="button" class="btn btn-ghost btn-sm" data-viz2-graph-action="assignment">Assignment 24-Lane ↗</button>')+
                (srcRef?'<button type="button" class="btn btn-ghost btn-sm" data-viz2-graph-source="'+esc(srcRef.file+':'+srcRef.start+':'+srcRef.end)+'">'+esc(srcRef.file+':'+srcRef.start+'–'+srcRef.end)+' ↗</button>':'')+
              '</div></section>';
          }
          const overview='<section class="graph-detail-overview"><p>'+esc(descriptions[item?.id]||node?.detail||item?.description||'源码静态关系')+'</p></section>'+runtimeCauseHtml+contextHtml;
          const grouped=(edges,direction)=>{const groups=new Map();edges.filter(edge=>edge.type==='data').forEach(edge=>{const peer=label(direction==='in'?edge.s:edge.t);if(!groups.has(peer))groups.set(peer,[]);if(edge.label)groups.get(peer).push(edge.label.replace(/ read$/,''));});return [...groups].map(([peer,labels])=>peer+(labels.length?'：'+[...new Set(labels)].join('、'):'' )).join('；');};
          const inputText=grouped(incoming,'in'),outputText=grouped(outgoing,'out');
          const io=section('数据关系',[
            ...(inputText?[['输入',inputText]]:[]),...(outputText?[['输出',outputText]]:[]),
            ...(payload.producer?[['生产者',semanticLabel(payload.producer)]]:[]),...(payload.consumers?.length?[['消费者',payload.consumers.map(semanticLabel).join('、')]]:[])
          ]);
          const metrics=section('张量属性',[
            ...(shape?[['Shape',shape]]:[]),...(payload.dtype?[['Dtype',payload.dtype]]:[]),
            ...(payload.storage?.space?[['Storage',payload.storage.space]]:[]),...(payload.symbol?[['Symbol',payload.symbol]]:[])
          ]);
          const dependencies=section('控制与状态',[...incoming,...outgoing].filter(edge=>['state','feedback','control'].includes(edge.type)||edge.communication).map(edge=>[kind(edge),edge.label||label(edge.s)+' → '+label(edge.t)]));
          const lifecycle=item?.type==='state'?section('State lifecycle',[
            ...(payload.initial?[['跨 Step / 调用前',payload.initial]]:[]),
            ...(payload.update?[['当前调用更新',payload.update]]:[]),
            ...(payload.feedback?[['后续 Decode Step',payload.feedback]]:[])
          ]):'';
          const sourceText=file==='decode_csa.py'?global.PTO_CSA_SOURCE.text:(global.PTO_CSA_SOURCE.dependencies[file]||global.PtoProjectFiles?.get?.(file)?.content);
          const excerpt=loc&&sourceText?sourceText.split('\n').slice(loc.start-1,loc.end).map((line,index)=>`${loc.start+index}  ${line}`).join('\n'):'';
          const sourceHtml=loc?'<section><h3>源码依据</h3><button class="btn btn-ghost btn-sm" data-viz2-graph-source="'+esc(file)+':'+loc.start+':'+loc.end+'">'+esc(file)+' : '+loc.start+'–'+loc.end+' ↗</button>'+
            (excerpt?'<details><summary>查看本地源码行段</summary><pre>'+esc(excerpt)+'</pre></details>':'')+'</section>':'';
          const provenance=section('依据',[
            ...facts.filter(entry=>entry.origin&&entry.origin!=='source').map(entry=>['源码事实',entry.origin+(entry.fields.length?' · '+entry.fields.join('、'): '')]),
            ...resolved.map(entry=>['静态推导',entry.origin+(entry.note?' · '+entry.note:'')])
          ]);
          return {title:node?.title||item?.name||'CSA',html:overview+metrics+io+lifecycle+dependencies+sourceHtml+(provenance?'<details class="graph-evidence-details"><summary>更多依据</summary>'+provenance+'</details>':'')};
        },tooltip:(id,edgeId,syncId,g)=>id?(g.nodes.find(n=>n.id===id)?.detail||id):(g.edges.find(e=>e.id===edgeId)?.label||'依赖')
      }});
      semanticController.update(null,view,{active:true});
    }else{
      stage.classList.remove('csa-semantic-stage','viz2-graph');
      root.querySelector('.csa-inspector').hidden=false;
      root.querySelector('.csa-footer').hidden=false;
      graph=view.scope==='local'?(state.tab==='assignment'?anatomy(view.topic):localGraph(view.topic)):state.tab==='assignment'?assignment(view.topic):pipeline();
      const qkContext=graphIdForFocus()?.startsWith(qkPvId);
      root.querySelector('.csa-caption').innerHTML='<b>'+esc(qkContext?'qk_pv · '+titles[state.tab]:view.scope==='local'?(state.tab==='assignment'?'Tensor / Cache Anatomy · ':'Task / Communication Dependency · ')+model.topics[view.topic]:titles[state.tab])+'</b><span>'+esc(qkContext?(state.tab==='assignment'?'当前图显示 Sparse Attention 所属 Rank 与数据归属；通过上方入口查看 qk_order、Work Item 和 SPMD Block 分配。':'当前图以 Sparse Attention 定位 qk_pv 所属静态依赖；qk_plan 与 cache_ready_dep 是派发前置条件，图形位置不表示执行时间。'):state.tab==='assignment'?'T 为本地 token 行；数据块仅示意归属与分组。':'主要静态依赖 · 分支不保证同时执行 · 拖拽平移 / Ctrl 或 ⌘ 滚轮缩放')+'</span>';
      const object=objectForFocus(),focusRank=state.focus?.rank??state.rank;let selectedId=object&&object!=='rank'?'r'+focusRank+':'+object:null;
      if(selectedId&&!graph.nodes.some(n=>n.id===selectedId)){let mapped=object;for(let i=0;i<4&&!graph.nodes.some(n=>n.id==='r'+focusRank+':'+mapped);i++)mapped=alias[mapped];selectedId=mapped?'r'+focusRank+':'+mapped:null;}
      if(state.focus?.kind==='rank')selectedId='rank-'+state.focus.rank;
      controller=global.PtoModelGraphvizPattern.renderController(stage,graph,{fitMode:'full',viewportPadding:24,reportOverlays:false,overlays:{evidence:false,edgeTags:false,edgeHover:false},activeNodeId:selectedId,initialTransform:view.camera||undefined,
        onSelect:({nodeId,source})=>{if(source==='init')return;const n=graph.nodes.find(x=>x.id===nodeId);if(n)setFocus(legacyFocus(n.object,n.rank));else if(nodeId.startsWith('rank-'))setFocus(legacyFocus('rank',Number(nodeId.split('-')[1])));details();chrome();},
        onClearSelection:()=>{setFocus(null);details();chrome();}});
    }
    if(controller){controller.svg.ptoModelGraphviz.metadata.clusterEntries.forEach(({el,cluster})=>{if(cluster.id.startsWith('rank-')){const label=el.querySelector('.pto-model-graphviz-cluster-label');if(label){label.style.pointerEvents='auto';label.style.cursor='pointer';}}});controller.svg.ptoModelGraphviz.metadata.edgeEntries.forEach(({el,edge})=>{if(edge.type==='communication')el.style.stroke='var(--primary)';});}
    if(state.tab!=='graph')details();chrome();
  }
  function open(button){if(!root)mount();if(state.open)return;trigger=button;state.open=true;root.hidden=false;const area=document.getElementById('ideWorkarea');area.dataset.visualization2='open';previousInert=[...area.children].filter(el=>el!==root).map(el=>[el,el.inert]);previousInert.forEach(([el])=>el.inert=true);render();root.querySelector('[data-csa-tab="'+state.tab+'"]').focus();}
  function close(){
    leaveAssignment();if(!state.open)return;global.PtoCsaGraphMorph?.cancel();setGraphHostVisibility(false);cancelActiveMorph();saveCamera();navigationReturn=null;qkController?.pause();stageControllers.get(activeKernelStage)?.pause();semanticController?.destroy();semanticController=null;state.open=false;root.hidden=true;delete document.getElementById('ideWorkarea').dataset.visualization2;previousInert.forEach(([el,inert])=>el.inert=inert);previousInert=[];trigger?.isConnected&&trigger.focus({preventScroll:true});}
  document.addEventListener('click',e=>{const b=e.target.closest('[data-visualization2-open]');if(b&&global.PtoComputeIDE.getScene()==='csa')open(b);});
  function getActiveKernel(){
    const visibleStage=activeKernelStage||(state.tab==='graph'?state.graphStage:state.tab==='pipeline'?state.pipelineStage:state.assignmentStage);
    if(isKernelStageId(visibleStage)&&stageControllers.has(visibleStage)){
      const ks=stageControllers.get(visibleStage).getKernelState?.();
      if(ks)return {...ks,stageId:visibleStage};
    }
    if(visibleStage===qkPvId)return {kernel:'qk_pv',filter:'qk_pv',stageId:qkPvId};
    if(state.tab!=='graph'&&stageViewsController){
      const sk=stageViewsController.getSelectedKernel?.()||null;
      return {kernel:sk||'all',filter:sk||'all',stageId:visibleStage};
    }
    return {kernel:'all',filter:'all',stageId:visibleStage};
  }
  function selectStageKernel(stageId,kernelName){
    if(!assignmentStages.some(s=>s.id===stageId))return;
    const currentVisible=activeKernelStage||(state.tab==='graph'?state.graphStage:state.tab==='pipeline'?state.pipelineStage:state.assignmentStage);
    if(currentVisible!==stageId)selectStage(stageId);
    if(isKernelStageId(stageId)){
      if(state.tab==='graph'){
        if(kernelName&&kernelName!=='all'&&sharedGraphStages[stageId]){
          openStageSelection(stageId,{kernel:kernelName,rank:state.rank,scale:state.graphScale,key:'sk:'+stageId+':'+kernelName});
        }else{
          selectStage(stageId);
        }
      }else{
        stageControllers.get(stageId)?.selectKernel?.(kernelName||'all');
      }
    }else if(stageId!==qkPvId&&state.tab!=='graph'){
      stageViewsController?.selectKernel?.(kernelName||'all');
    }
    chrome();
  }
  function switchTab(nextTab,opts){
    leaveAssignment();
    if(!tabs.includes(nextTab))return;
    cancelActiveMorph();
    saveCamera();
    const fromTab=state.tab;
    if(fromTab===nextTab){syncP9Slider(state.tab);return;}
    const prevStage=activeKernelStage||(fromTab==='assignment'?state.assignmentStage:fromTab==='pipeline'?state.pipelineStage:state.graphStage);
    const instant=!!opts?.instant;
    const cross=(fromTab==='graph'&&nextTab==='pipeline')||(fromTab==='pipeline'&&nextTab==='graph');
    const pivot=instant&&nextTab==='assignment';
    const source=((cross&&!instant)||pivot)&&state.pipelineScale==='instances'&&state.focus?.kind==='work-item'
      ?captureIncore(fromTab):null;
    const canUnifiedMorph=!instant&&((fromTab==='assignment'&&nextTab==='pipeline')||(fromTab==='pipeline'&&nextTab==='assignment'));
    if(canUnifiedMorph&&state.assignmentStage===qkPvId&&state.pipelineStage===qkPvId&&!activeKernelStage){
      navigationReturn=null;
      if(playMorph(fromTab,nextTab,640))return;
    }
    state.tab=nextTab;
    const renderTarget=()=>{
      // One computation scope across all three perspectives: the graph opens on
      // the stage the user was just looking at, and returning carries that scope
      // back to Assignment / Pipeline.
      if(nextTab==='graph'){
        const targetStage=prevStage||state.assignmentStage||qkPvId;
        const changed=fromTab!=='graph'||state.graphStage!==targetStage;
        state.graphStage=targetStage;
        activeKernelStage=isKernelStageId(targetStage)?targetStage:null;
        if(changed){
          const v=state.views.graph,shared=sharedGraphStages[targetStage];
          v.camera=null;
          v.expanded=targetStage==='all'?[]:shared?shared.baseExpanded.slice():[];
        }
      }else if(fromTab==='graph'){
        if(nextTab==='assignment')state.assignmentStage=state.graphStage;
        else state.pipelineStage=state.graphStage;
      }
      if(state.tab==='graph'&&activeKernelStage){
        if(sharedGraphStages[activeKernelStage]){
          const selected=stageControllers.get(activeKernelStage)?.getSelection?.();
          if(selected&&selected.key!==state.views.graph.stageSelectionKey&&(selected.explicit||state.views.graph.stageSelectionKey!=null)){
            state.views.graph.stageSelectionKey=selected.key;
            openStageSelection(activeKernelStage,selected);
            return;
          }
        }
        selectStage(activeKernelStage);
        return;
      }
      if(state.tab!=='graph'){
        navigationReturn=null;
        const targetStage=state.tab==='assignment'?state.assignmentStage:state.pipelineStage;
        activeKernelStage=isKernelStageId(targetStage)?targetStage:null;
      }
      if(state.tab==='graph'){
        const v=state.views.graph,key=focusKey();
        if(key&&key!==v.projectedFocusKey){
          const path=graphIdForFocus()?.split('/')||[],ancestors=path.slice(0,-1).map((_,i)=>path.slice(0,i+1).join('/'));
          v.expanded=[...new Set([...v.expanded,...ancestors])];
          v.scope=v.expanded.length?'local':'overall';
          v.projectedFocusKey=key;
        }else if(key&&prevStage&&prevStage!==state.graphStage){
          selectStage(prevStage);
          return;
        }
      }
      render();
      if(pivot&&source){
        scrubOrigin=source;
        // postMessage delivers the embedded scrub-begin in a separate task.
        setTimeout(()=>{if(scrubOrigin===source)scrubOrigin=null;},150);
      }else playIncore(source);
    };
    if(instant)renderTarget();
    else renderWithMorph(fromTab,nextTab,renderTarget);
  }
  function applyPipelineScale(opts){
    const scale=opts?.pipelineScale??opts?.intraScale??opts?.scale;
    if(!['runtime','static','instances','structure'].includes(scale))return false;
    const next=global.PtoCsaQkPipeline.normalizeScale(scale,state.rank);
    if(next===state.pipelineScale)return false;
    state.pipelineScale=next;
    return true;
  }
  function setView(view,opts){
    const next=tabs.includes(view)?view:null;
    if(!next)return;
    const scaleChanged=next==='pipeline'&&applyPipelineScale(opts);
    if(!state.open){
      state.tab=next;
      open();
      return;
    }
    if(state.tab===next){
      if(activeMorph)cancelActiveMorph(next);
      if(root)root.dataset.activeTab=state.tab;
      if(scaleChanged&&state.pipelineStage===qkPvId&&state.focus?.kind==='work-item')render();
      syncP9Slider(state.tab);
      return;
    }
    switchTab(next,opts);
  }
  global.addEventListener('message',event=>{
    const msg=event&&event.data;
    if(!msg||typeof msg.type!=='string')return;
    if(msg.type==='pto-csa-set-view'&&typeof msg.view==='string'){
      if(tabs.includes(msg.view)){
        setView(msg.view,{instant:!!msg.instant,pipelineScale:msg.pipelineScale??msg.intraScale??msg.scale});
        try{
          const target=event.source||global.parent;
          if(target&&target!==global&&typeof target.postMessage==='function'){
            target.postMessage({type:'pto-csa-view-ack',view:state.tab,requestId:msg.requestId||null},'*');
          }
        }catch(_){}
      }
      return;
    }
    if(msg.type==='csa:scrub-begin'){
      if(msg.fromView&&msg.toView)beginViewScrub(msg.fromView,msg.toView);
      return;
    }
    if(msg.type==='csa:scrub-update'){
      if(typeof msg.t==='number')updateViewScrub(msg.t);
      return;
    }
    if(msg.type==='csa:scrub-end'){
      endViewScrub(msg.commitTargetView,{syncSlider:true});
    }
  });
  global.PtoCsaExplorer=Object.freeze({
    open,
    close,
    setView,
    beginViewScrub,
    updateViewScrub,
    endViewScrub,
    playMorph,
    cancelActiveMorph,
    isScrubbing:()=>!!activeMorph,
    getAnalysisLens:effectiveLens,
    setAnalysisLens,
    setPeekStatic,
    getState:()=>structuredClone(state),
    setRank:qkSetRank,
    selectStage,
    selectStageKernel,
    getActiveKernel,
    getStages:()=>assignmentStages.map(s=>({...s})),
    selectCanonicalTensor:(symbol,selectionOptions)=>{(state.graphScale==='instances'?graphInstanceController:semanticController)?.selectSymbol?.(symbol,selectionOptions);},
    focusWorkItem:itemId=>{
      const sc=qkController?.getScenario()||global.PtoCsaQkWork.deriveScenario({mode:'source',workload:global.PTO_CSA_QK_RUNTIME_TRACE?'trace':'mixed',position:8192,rank:state.rank});
      const item=sc.byId.get(itemId);if(!item)return false;
      const d=global.PtoCsaQkWork.getWorkItemDetails(itemId,sc.queue,sc.blockCount);
      setFocus({kind:'work-item',rank:state.rank,scenarioId:item.scenarioId,moduleId:qkPvId,operationId:qkPvId+'/dispatch',workItemId:item.id,requestIndex:item.requestIndex,tokenIndex:item.token,positionId:item.positionId,sparseBlockIndex:item.sparseBlock,valid:item.valid,validKvCount:item.validKvCount,queuePosition:d.queuePosition,laneId:d.block,laneIteration:d.iteration});
      render();return true;
    },
    getQkState:()=>qkController?.getState?.()||null,
    getQkScenario:()=>qkController?.getScenario?.()||null,
    setQkWorkload:w=>{qkController?.setWorkload?.(w);},
    setQkPosition:p=>{qkController?.setPosition?.(p);}
  });
  // Opt-in wheel bridge when embedded inside presentation deck P22 (?p22Deck=1)
  if(global.parent!==global&&new URLSearchParams(global.location.search).get('p22Deck')==='1'){
    let deckExpanded=false;
    global.addEventListener('message',e=>{
      if(e.data?.type==='pto-p22-state')deckExpanded=Boolean(e.data.expanded);
    });
    global.addEventListener('wheel',e=>{
      if(e.ctrlKey||Math.abs(e.deltaY)<6)return;
      if(!deckExpanded){
        if(e.deltaY>0){
          e.preventDefault();
          e.stopPropagation();
          global.parent.postMessage({type:'pto-demo-wheel',slideId:'p22',deltaY:e.deltaY},'*');
        }
        return;
      }
      // When expanded: swipe down on top bar or when inner scroll container is at top collapses back to P22
      if(e.deltaY<0){
        let el=e.target;
        while(el&&el!==document.body&&el!==document.documentElement){
          const st=getComputedStyle(el);
          if(/(auto|scroll)/.test(st.overflowY)&&el.scrollHeight>el.clientHeight+2&&el.scrollTop>2)return;
          el=el.parentElement;
        }
        e.preventDefault();
        e.stopPropagation();
        global.parent.postMessage({type:'pto-demo-wheel',slideId:'p22',deltaY:e.deltaY},'*');
      }
    },{capture:true,passive:false});
  }
})(window);
