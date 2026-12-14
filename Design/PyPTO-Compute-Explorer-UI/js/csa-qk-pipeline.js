/* qk_pv Pipeline projection. Scenario and qk_order belong to Assignment. */
(function(global){
  'use strict';
  const work=global.PtoCsaQkWork;
  function runtimeReady(rank){
    const ranks=global.PTO_CSA_QK_RUNTIME_TRACE?.ranks;
    return !!(global.PtoCsaQkRuntimeTrace && global.PtoCsaQkPipelineInstance && (ranks?.[rank]||ranks?.[0]));
  }
  // Static keeps the existing 'instances' key, including for legacy 'structure' links.
  const normalizeScale=(scale,rank)=>scale==='runtime'&&runtimeReady(rank)?'runtime':'instances';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function create(host,options){
    let focus=null,context=null,scenario=null,lane=0,level='lane',overviewMode=global.PtoCsaQkRuntimeTrace?'runtime':'lane',analysisLens=options.lens==='static'?'static':'runtime',rtCtrl=null,selectedGroup=null,selectedAct=null,mapMode='path',lastItemId=null,mapCamera=null,mapDrag=null,intraScale=normalizeScale(options.scale);
    let runtimeViewState=null, itemReturn=null, kvContinue=false, incoreCtrl=null;
    const moduleId=options.moduleId;
    const scenarioId=()=>scenario?.items[0]?.scenarioId;
    const detail=item=>work.getWorkItemDetails(item.id,scenario.queue,scenario.blockCount);
    function itemFocus(item){const d=detail(item);return {kind:'work-item',rank:context.rank,scenarioId:scenarioId(),moduleId,operationId:moduleId+'/dispatch',workItemId:item.id,requestIndex:item.requestIndex,tokenIndex:item.token,positionId:item.positionId,sparseBlockIndex:item.sparseBlock,valid:item.valid,validKvCount:item.validKvCount,queuePosition:d.queuePosition,laneId:d.block,laneIteration:d.iteration};}
    const laneFocus=index=>({kind:'lane',rank:context.rank,scenarioId:scenarioId(),moduleId,operationId:moduleId+'/dispatch',blockId:index,laneId:index});
    const currentItem=()=>focus?.kind==='work-item'&&focus.scenarioId===scenarioId()&&focus.rank===context.rank?scenario.byId.get(focus.workItemId):null;
    function pickItem(id,entryScale=analysisLens){
      const item=scenario.byId.get(id);
      if(!item)return;
      if(level!=='item'){
        itemReturn={overviewMode,selectedGroup,lane,focus};
        intraScale=normalizeScale(entryScale,context.rank);
        options.onScaleChange?.(intraScale);
      }
      focus=itemFocus(item);lane=focus.laneId;lastItemId=id;
      level='item';
      options.onFocus(focus);render();
    }
    function returnToPipeline(){
      const previous=itemReturn;
      itemReturn=null;
      overviewMode=previous?.overviewMode||'runtime';
      lane=previous?.lane??lane;
      if(previous)selectedGroup=previous.selectedGroup;
      level='lane';focus=previous?.focus||laneFocus(lane);
      options.onFocus(focus);render();
      host.querySelector('[data-rt-open-instance]')?.focus({preventScroll:true});
    }
    function pickLane(index){if(index<0||index>=scenario.blockCount)return;if(level!=='item')lastItemId=null;lane=index;selectedGroup=index;level='lane';focus=laneFocus(index);options.onFocus(focus);render();}
    function pickRequest(index){lastItemId=null;focus=index<0?{kind:'module',rank:context.rank,semanticId:moduleId,moduleId}:{kind:'request',rank:context.rank,scenarioId:scenarioId(),moduleId,requestIndex:index};level='lane';options.onFocus(focus);render();}
    function pickQuery(index){lastItemId=null;focus={kind:'query',rank:context.rank,scenarioId:scenarioId(),moduleId,requestIndex:Math.floor(index/8),tokenIndex:index};level='lane';options.onFocus(focus);render();}
    function mapSvg(){return host.querySelector('.csa-qp-map-svg');}
    function applyMapCamera(){const svg=mapSvg();if(!svg)return;const fullWidth=Number(svg.dataset.mapWidth),fullHeight=Number(svg.dataset.mapHeight);if(!mapCamera)mapCamera={x:0,y:0,width:fullWidth,height:fullHeight};mapCamera.width=Math.min(fullWidth,mapCamera.width);mapCamera.height=Math.min(fullHeight,mapCamera.height);mapCamera.x=Math.max(0,Math.min(fullWidth-mapCamera.width,mapCamera.x));mapCamera.y=Math.max(0,Math.min(fullHeight-mapCamera.height,mapCamera.y));svg.setAttribute('viewBox',[mapCamera.x,mapCamera.y,mapCamera.width,mapCamera.height].join(' '));}
    function zoomMap(factor){const svg=mapSvg();if(!svg)return;applyMapCamera();const fullWidth=Number(svg.dataset.mapWidth),fullHeight=Number(svg.dataset.mapHeight),scale=Math.max(1,Math.min(6,fullWidth/mapCamera.width*factor)),cx=mapCamera.x+mapCamera.width/2,cy=mapCamera.y+mapCamera.height/2;mapCamera.width=fullWidth/scale;mapCamera.height=fullHeight/scale;mapCamera.x=cx-mapCamera.width/2;mapCamera.y=cy-mapCamera.height/2;applyMapCamera();}
    function mapScale(){return scenario?scenario.blockCount+' Lanes × '+Math.max(...scenario.blocks.map(block=>block.entries.length))+' Iterations':'';}
    function mapToolbar(){if(!scenario)return '';
      const visual=!!global.document?.body?.classList?.contains('csa-visual');
      const rankOptions=[0,1].map(r=>'<option value="'+r+'"'+(context.rank===r?' selected':'')+'>'+r+'</option>').join('');
      const causalLabel=visual?'AIC/AIV 泳道 →':'AIC / AIV 因果泳道 →';
      if(overviewMode==='runtime'&&global.PtoCsaQkRuntimeTrace){
        return '<label>Rank <select data-qp-rank>'+rankOptions+'</select></label><button type="button" class="btn btn-sm" data-qp-open-causal>'+causalLabel+'</button><div class="csa-qp-diag-slot" data-qp-diag-slot></div>';
      }
      const active=focus?.scenarioId===scenarioId()&&focus?.rank===context.rank?focus:null;
      const request=active?.kind==='request'?active.requestIndex:null,query=active?.kind==='query'?active.tokenIndex:null,requestValue=request??(query!=null?Math.floor(query/8):'');
      const requestOptions=Array.from({length:Math.ceil(scenario.items.length/40)},(_,i)=>'<option value="'+i+'"'+(requestValue===i?' selected':'')+'>Request '+i+'</option>').join('');
      const queryOptions=Array.from({length:scenario.items.length/5},(_,i)=>'<option value="'+i+'"'+(query===i?' selected':'')+'>Q'+i+'</option>').join('');
      return '<label>Rank <select data-qp-rank>'+rankOptions+'</select></label><label>Request <select data-qp-map-request><option value="">全部</option>'+requestOptions+'</select></label><label>Query <select data-qp-map-query><option value="">全部</option>'+queryOptions+'</select></label><label class="csa-qp-map-mode'+(mapMode==='rows'?' is-on':'')+'"><input type="checkbox" data-qp-map-rows'+(mapMode==='rows'?' checked':'')+'><span>Valid KV Rows</span></label><button type="button" class="btn btn-sm" data-qp-open-causal>'+causalLabel+'</button>';
    }
    function contextBar(){const itemMode=level==='item'&&currentItem();
      const isRt=overviewMode==='runtime'&&!!global.PtoCsaQkRuntimeTrace;
      const isStatic=analysisLens==='static';
      const isPeeking=!!global.PtoCsaExplorer?.getState?.()?.peekStatic;
      const title='<b class="csa-qp-context-title">'+(isRt?'qk_plan → qk_pv → Merge':'qk_pv · 迭代矩阵')+'</b>';
      const lensSwitch=global.PtoCsaQkRuntimeTrace&&isRt
        ? '<div class="csa-t2-seg csa-qp-lens-switch" role="group" aria-label="观察视角"><button type="button" class="csa-t2-btn'+(!isStatic?' is-selected':'')+'" data-qp-lens="runtime" aria-pressed="'+(!isStatic)+'">Runtime</button><button type="button" class="csa-t2-btn'+(isStatic?' is-selected':'')+'" data-qp-lens="static" aria-pressed="'+isStatic+'">Static</button></div>'+
          ((!isStatic||isPeeking)?'<button type="button" class="csa-peek-btn'+(isPeeking?' is-peeking':'')+'" data-csa-peek-static aria-pressed="'+isPeeking+'" title="按住临时对比 Static 等权视图（松开即恢复 Runtime）">按住看 Static</button>':'')
        : (global.PtoCsaQkRuntimeTrace?'<button type="button" class="csa-t2-more-btn" data-qp-overview="runtime">← 返回 24 核泳道</button>':'');
      const rtSlot=isRt?'<div class="csa-qp-rt-slot" data-qp-rt-slot></div>':'';
      const meta=isRt?'':'<span class="csa-qp-context-meta">'+mapScale()+'</span>';
      return itemMode?'':'<div class="csa-qp-context">'+title+lensSwitch+rtSlot+meta+'<div class="csa-qp-context-tools"><span class="csa-qp-context-sep" aria-hidden="true">|</span>'+mapToolbar()+'</div></div>';}
    function laneView(){
      const columns=Math.max(...scenario.blocks.map(block=>block.entries.length)),cell=19,gap=3,row=25,left=73,top=43,summaryX=left+columns*(cell+gap)+9,width=summaryX+150,height=top+scenario.blockCount*row+27;
      const active=focus?.scenarioId===scenarioId()&&focus?.rank===context.rank?focus:null;
      const request=active?.kind==='request'?active.requestIndex:null,query=active?.kind==='query'?active.tokenIndex:null,selectedLane=active?.kind==='lane'?active.laneId:null;
      const ticks=Array.from({length:columns},(_,i)=>i%5===0||i===columns-1?'<text x="'+(left+i*(cell+gap)+cell/2)+'" y="27" text-anchor="middle">'+i+'</text>':'').join('');
      const rows=scenario.blocks.map(block=>{
        let original=0,compressed=0,invalid=0;
        const cells=block.entries.map(entry=>{
          const item=scenario.byId.get(entry.id);if(!item)return '';
          const type=!item.valid?'invalid':item.sparseBlock===0?'original':'compressed';
          if(type==='invalid')invalid++;else if(type==='original')original++;else compressed++;
          const related=request!=null?item.requestIndex===request:query!=null?item.token===query:selectedLane!=null?block.index===selectedLane:true;
          const note='Work Item '+item.id+' · Q'+item.token+' / SB'+item.sparseBlock+' · qk_order['+entry.queuePosition+'] · Lane '+block.index+' / iteration '+entry.iteration+' · '+(item.valid?type==='original'?'Original KV':'Compressed KV':'Invalid Skip')+' · '+item.validKvCount+' / 128 valid rows';
          const intensity=item.valid?Math.max(.18,Math.min(1,item.validKvCount/128)):0;
          return '<rect class="csa-qp-map-cell is-'+type+(related?'':' is-dimmed')+(item.id===lastItemId?' is-last':'')+'" x="'+(left+entry.iteration*(cell+gap))+'" y="'+(top+block.index*row)+'" width="'+cell+'" height="18" rx="2" data-qp-item="'+item.id+'" role="button" tabindex="0" aria-label="'+esc(note)+'" style="--kv-intensity:'+intensity+'"><title>'+esc(note)+'</title></rect>';
        }).join('');
        const y=top+block.index*row;
        return '<g class="csa-qp-map-row'+(selectedLane!=null&&selectedLane!==block.index?' is-dimmed':'')+'"><text class="csa-qp-map-lane" x="5" y="'+(y+14)+'" data-qp-lane="'+block.index+'" role="button" tabindex="0">Lane '+String(block.index).padStart(2,'0')+'</text>'+cells+'<text class="csa-qp-map-count" x="'+summaryX+'" y="'+(y+14)+'">'+original+' O · '+compressed+' C · '+invalid+' I</text></g>';
      }).join('');
      const block=selectedLane==null?null:scenario.blocks[selectedLane];
      const summary=block?'Lane '+selectedLane+' · '+block.entries.length+' Work Items · '+block.validCount+' Valid / '+block.invalidCount+' Invalid · qk_order['+selectedLane+'] + iteration × '+scenario.blockCount:request!=null?'Request '+request+' · '+scenario.items.filter(item=>item.requestIndex===request).length+' Work Items':query!=null?'Q'+query+' · 5 Sparse Block Work Items':'按 qk_order 的 Lane 迭代位置排列；列不表示时间或跨 Lane 等待';
      return '<div class="csa-qp-map"><div class="csa-qp-map-viewport" tabindex="0" role="group" aria-label="Lane Workload Map，拖拽平移，选择单元格查看 Work Item"><svg class="csa-qp-map-svg mode-'+mapMode+'" viewBox="0 0 '+width+' '+height+'" data-map-width="'+width+'" data-map-height="'+height+'" aria-label="SPMD Lane 与 Work Item 迭代矩阵"><text class="csa-qp-map-axis" x="'+left+'" y="14">Iteration →</text>'+ticks+rows+'</svg></div><div class="csa-qp-map-footer"><span>'+esc(summary)+'</span><span class="csa-qp-map-legend"><i class="is-original"></i>Original KV <i class="is-compressed"></i>Compressed KV <i class="is-invalid"></i>Invalid Skip'+(mapMode==='rows'?' · 颜色强度 = 有效 KV 行数 / 128':'')+'</span><div><button class="btn btn-ghost btn-sm" data-qp-map-zoom="0.8">−</button><button class="btn btn-ghost btn-sm" data-qp-map-fit>适应</button><button class="btn btn-ghost btn-sm" data-qp-map-zoom="1.25">＋</button></div></div></div>';
    }
    function itemView(){const item=currentItem();if(!item)return laneView();const entries=scenario.blocks[lane].entries,position=entries.findIndex(entry=>entry.id===item.id);
      const itemNav='<label class="csa-qp-item-picker"><span aria-hidden="true">/</span><select data-qp-select-item aria-label="Lane '+String(lane).padStart(2,'0')+' 工作项">'+entries.map(entry=>'<option value="'+entry.id+'"'+(entry.id===item.id?' selected':'')+'>Lane '+String(lane).padStart(2,'0')+' · Work Item '+entry.id+'</option>').join('')+'</select></label>';
      const incoreReady=runtimeReady(context.rank);
      const scaleToggle='<div class="segmented-control segmented-control-muted viz2-pipeline-scale csa-scale-bar" role="group" aria-label="核内 Pipeline 视图">'+
        (incoreReady?['runtime','instances']:['instances']).map(scale=>{
          const active=intraScale===scale;
          return '<button type="button" class="btn btn-sm'+(active?' is-selected':'')+'" data-qp-scale="'+scale+'" aria-pressed="'+active+'">'+(scale==='runtime'?'Runtime':'Static')+'</button>';
        }).join('')+'</div>';
      const itemStepper='<div class="csa-qp-item-stepper"><button class="btn btn-ghost btn-sm" data-qp-prev aria-label="上一个 Work Item" '+(position<=0?'disabled':'')+'>←</button><output>'+(position+1)+' / '+entries.length+'</output><button class="btn btn-ghost btn-sm" data-qp-next aria-label="下一个 Work Item" '+(position>=entries.length-1?'disabled':'')+'>→</button></div>';
      return '<nav class="csa-qp-unit-nav" aria-label="核内位置"><button type="button" data-qp-back>← Pipeline</button>'+itemNav+'</nav>'+
      '<div class="csa-qp-item-top"><div class="csa-qp-item-top-left">'+scaleToggle+'</div>'+itemStepper+'</div>'+
      '<div class="csa-qp-instance-host"></div>';}
    function render(){if(!scenario)return;
      if(incoreCtrl){incoreCtrl.destroy();incoreCtrl=null;}
      if(host.querySelector('.csa-qp-runtime-host')&&rtCtrl){const saved=rtCtrl.getViewState();if(saved.state.rank===context.rank)runtimeViewState=saved;}
      const visual=global.document?.body.classList.contains('csa-visual'),reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const itemMode=level==='item'&&currentItem(),runtimeMode=!itemMode&&overviewMode==='runtime'&&!!global.PtoCsaQkRuntimeTrace,oldMode=host.dataset.level,oldItem=host.dataset.item;
      const source=oldMode==='lane'?host.querySelector('[data-qp-item="'+(focus?.workItemId??lastItemId)+'"]'):host.querySelector('.csa-qp-item-top');
      const from=source?.getBoundingClientRect();
      host.innerHTML='<div class="csa-qp-shell">'+contextBar()+(itemMode?itemView():runtimeMode?'<div class="csa-qp-runtime-host"></div>':laneView())+'</div>';
      host.dataset.level=itemMode?'item':runtimeMode?'runtime':'lane';host.dataset.item=String(focus?.workItemId??'');
      if(visual&&!reduced&&(!from||(from.width&&from.height))&&oldMode&&oldMode!=='runtime'&&!runtimeMode&&(oldMode!==host.dataset.level||oldItem!==host.dataset.item)){
        const content=host.querySelector(itemMode?'.csa-qp-instance-host':'.csa-qp-map');content?.animate([{opacity:.15},{opacity:1}],{duration:420});
        const dest=itemMode?host.querySelector('.csa-qp-item-top'):host.querySelector('[data-qp-item="'+lastItemId+'"]');
        if(from&&dest){const to=dest.getBoundingClientRect(),ghost=document.createElement('div');ghost.className='csa-motion-identity';ghost.textContent='Work Item '+(itemMode?focus.workItemId:lastItemId);Object.assign(ghost.style,{position:'fixed',left:from.x+'px',top:from.y+'px',width:Math.max(16,from.width)+'px',height:Math.max(16,from.height)+'px',pointerEvents:'none',zIndex:30,background:'#80b7f7',color:'#111',borderRadius:'4px',font:'12px monospace',overflow:'hidden'});document.body.append(ghost);const animation=ghost.animate([{transform:'translate(0,0)',opacity:.9},{transform:'translate('+(to.x-from.x)+'px,'+(to.y-from.y)+'px)',width:Math.max(16,to.width)+'px',height:Math.max(16,to.height)+'px',opacity:0}],{duration:480,easing:'cubic-bezier(.2,.7,.2,1)'});animation.onfinish=()=>ghost.remove();animation.oncancel=()=>ghost.remove();}
      }
      if(itemMode){
        const instHost=host.querySelector('.csa-qp-instance-host');
        if(instHost&&global.PtoCsaQkPipelineInstance){
          const item=currentItem();
          incoreCtrl=global.PtoCsaQkPipelineInstance.mount(instHost,{
            rank:context.rank, runtime:intraScale==='runtime',
            onRuntime:()=>host.querySelector('[data-qp-scale="runtime"]')?.click(),
            stepper:host.querySelector('.csa-qp-item-stepper'),onSource:options.onSource,onSelectBlock:sb=>{const found=scenario.items.find(it=>it.token===currentItem()?.token&&it.sparseBlock===sb);if(found){kvContinue=true;pickItem(found.id);}}});
          incoreCtrl.update(item,detail(item));
          if(kvContinue){kvContinue=false;incoreCtrl.openKv();}
        }
      }else if(runtimeMode){
        const rtHost=host.querySelector('.csa-qp-runtime-host');
        if(rtHost&&global.PtoCsaQkRuntimeTrace){
          rtCtrl=global.PtoCsaQkRuntimeTrace.mount(rtHost,{
            viewState:runtimeViewState,
            row2Slot:host.querySelector('[data-qp-rt-slot]'),
            diagSlot:host.querySelector('[data-qp-diag-slot]'),
            onSource:options.onSource,
            onSelectGroup:g=>{
              selectedGroup=g;
              if(g!=null){lane=g;focus=laneFocus(g);}
              else if(focus?.kind==='lane'){focus={kind:'module',rank:context.rank,semanticId:moduleId,moduleId};}
              options.onFocus(focus);
            },
            onSelectAct:actId=>{
              selectedAct=actId;
              options.onSelectAct?.(actId);
            },
            onOpenAssignment:payload=>{
              if(payload?.actId)selectedAct=payload.actId;
              options.onOpenAssignment?.(payload);
            },
            onOpenGraph:(targetId,actId)=>{
              if(actId)selectedAct=actId;
              options.onSelectAct?.(actId||null);
              options.onNavigate?.(targetId);
            },
            onOpenLane:g=>{overviewMode='lane';selectedGroup=g;pickLane(g);},
            onOpenInstance:(g,itemId,physicalGroup)=>{selectedGroup=physicalGroup;const targetId=itemId??scenario?.blocks?.[g]?.entries?.[0]?.id;if(targetId!=null)pickItem(targetId);}
          });
          rtCtrl.update({rank:context.rank,scenario,selectedGroup,selectedAct,lens:analysisLens});
        }
      }else{rtCtrl=null;applyMapCamera();}
    }
    function setLens(nextLens){
      const next=nextLens==='static'?'static':'runtime';
      analysisLens=next;
      const isStatic=next==='static';
      const isPeeking=!!global.PtoCsaExplorer?.getState?.()?.peekStatic;
      host.querySelectorAll('[data-qp-lens]').forEach(btn=>{
        const active=btn.dataset.qpLens===next;
        btn.classList.toggle('is-selected',active);
        btn.setAttribute('aria-pressed',String(active));
      });
      const peekBtn=host.querySelector('[data-csa-peek-static]');
      if(peekBtn){
        peekBtn.hidden=isStatic&&!isPeeking;
        peekBtn.classList.toggle('is-peeking',isPeeking);
        peekBtn.setAttribute('aria-pressed',String(isPeeking));
      }
      if(overviewMode==='runtime'&&level!=='item'&&rtCtrl){
        rtCtrl.update({lens:next});
      }
    }
    function update(nextFocus,nextContext,sharedScenario,nextScale,nextAct,nextLens){
      intraScale=normalizeScale(nextScale||intraScale,nextContext.rank??nextFocus?.rank);
      if(nextScale&&nextScale!==intraScale)options.onScaleChange?.(intraScale);
      if(nextAct!==undefined)selectedAct=nextAct||null;if(nextLens==='static'||nextLens==='runtime')analysisLens=nextLens;const previousScenario=scenarioId(),previousRank=context?.rank;context={mode:nextContext.mode||'source',workload:nextContext.workload||'mixed',position:nextContext.position??8192,rank:nextContext.rank??nextFocus?.rank??0};scenario=sharedScenario||work.deriveScenario(context);const rankChanged=previousRank!=null&&previousRank!==context.rank;if(previousScenario!==scenarioId()||rankChanged){mapCamera=null;lastItemId=null;if(rankChanged){selectedGroup=null;runtimeViewState=null;itemReturn=null;}}const same=nextFocus?.kind==='work-item'&&nextFocus.scenarioId===scenarioId()&&nextFocus.rank===context.rank&&scenario.byId.has(nextFocus.workItemId);focus=same?itemFocus(scenario.byId.get(nextFocus.workItemId)):nextFocus;if(!same)itemReturn=null;
      if(same){
        lane=focus.laneId;
        if(!itemReturn)selectedGroup=focus.laneId;
        lastItemId=focus.workItemId;
        level='item';
      }else if(nextFocus?.kind==='lane'&&nextFocus.scenarioId===scenarioId()&&nextFocus.rank===context.rank){lane=nextFocus.laneId;selectedGroup=nextFocus.laneId;level='lane';}else{if(nextFocus?.kind==='request'||nextFocus?.kind==='query')overviewMode='lane';lane=Math.min(lane,scenario.blockCount-1);level='lane';}render();}
    host.addEventListener('click',event=>{const target=event.target.closest('button,[data-qp-item],[data-qp-lane]');if(!target)return;
      if(target.dataset.qpLens){const next=target.dataset.qpLens==='static'?'static':'runtime';if(next!==analysisLens){analysisLens=next;options.onLensChange?.(next);setLens(next);}return;}
      if(target.dataset.qpOverview){const next=target.dataset.qpOverview;if(next!==overviewMode){const fromRuntime=overviewMode==='runtime';overviewMode=next;if(fromRuntime&&next==='lane'){const synced=options.onSyncRuntimeInput?.();if(synced){context={...context,workload:'trace'};scenario=synced;}}if(next==='runtime'){if(focus?.kind==='lane'||focus?.kind==='work-item')selectedGroup=focus.laneId;}else if(next==='lane'&&selectedGroup!=null&&!['lane','work-item','request','query'].includes(focus?.kind)){lane=selectedGroup;focus=laneFocus(selectedGroup);options.onFocus(focus);}render();}return;}
      if(target.hasAttribute('data-qp-open-causal')){const targetLane=overviewMode==='runtime'&&selectedGroup!=null?selectedGroup:lane;const candidate=scenario?.blocks?.[targetLane]?.entries?.find(e=>scenario.byId.get(e.id)?.valid)?.id??scenario?.blocks?.[targetLane]?.entries?.[0]?.id??scenario?.items?.find(it=>it.valid)?.id??scenario?.items?.[0]?.id;if(candidate!=null)pickItem(candidate,'instances');return;}
      if(target.dataset.qpScale){
        const next=normalizeScale(target.dataset.qpScale,context.rank);
        if(next===intraScale)return;
        intraScale=next;
        options.onScaleChange?.(next);
        host.closest('.csa-explorer')?.querySelectorAll('[data-qp-scale],[data-global-incore-scale]').forEach(button=>{
          const active=(button.dataset.qpScale||button.dataset.globalIncoreScale)===next;
          button.classList.toggle('is-selected',active);
          button.setAttribute('aria-pressed',String(active));
        });
        incoreCtrl?.setRuntime(next==='runtime');
        return;
      }
      if(target.dataset.qpLane!=null)return pickLane(Number(target.dataset.qpLane));
      if(target.dataset.qpItem!=null)return pickItem(Number(target.dataset.qpItem));
      if(target.dataset.qpMapZoom){zoomMap(Number(target.dataset.qpMapZoom));return;}
      if(target.hasAttribute('data-qp-map-fit')){mapCamera=null;applyMapCamera();return;}
      if(target.dataset.qpNav)return options.onNavigate?.(target.dataset.qpNav);
      if(target.hasAttribute('data-qp-back')){returnToPipeline();return;}
      if(target.hasAttribute('data-qp-prev')||target.hasAttribute('data-qp-next')){const index=focus.laneIteration+(target.hasAttribute('data-qp-next')?1:-1),entry=scenario.blocks[lane].entries[index];if(entry)pickItem(entry.id);return;}
      if(target.dataset.qpGotoItem!=null)return pickItem(Number(target.dataset.qpGotoItem));
    });
    host.addEventListener('change',event=>{if(event.target.matches('[data-qp-select-item]')){pickItem(Number(event.target.value));return;}if(event.target.matches('[data-qp-rank]')){const rank=Number(event.target.value);if(rank!==context.rank)options.onRankChange?.(rank);}else if(event.target.matches('[data-qp-map-request]')){const value=event.target.value;value===''?pickRequest(-1):pickRequest(Number(value));}else if(event.target.matches('[data-qp-map-query]')){const value=event.target.value;value===''?pickRequest(-1):pickQuery(Number(value));}else if(event.target.matches('[data-qp-map-rows]')){mapMode=event.target.checked?'rows':'path';render();}});
    host.addEventListener('keydown',event=>{const target=event.target;if((event.key==='Enter'||event.key===' ')&&(target.dataset.qpItem!=null||target.dataset.qpLane!=null)){event.preventDefault();target.click();}});
    host.addEventListener('pointerdown',event=>{const view=event.target.closest('.csa-qp-map-viewport');if(event.button!==0||!view||event.target.closest('[data-qp-item],[data-qp-lane]'))return;applyMapCamera();mapDrag={x:event.clientX,y:event.clientY,camera:{...mapCamera},pointerId:event.pointerId};view.setPointerCapture(event.pointerId);view.classList.add('is-panning');});
    host.addEventListener('pointermove',event=>{if(!mapDrag||!mapCamera)return;const view=host.querySelector('.csa-qp-map-viewport'),box=view.getBoundingClientRect();if(!box.width||!box.height)return;mapCamera.x=mapDrag.camera.x-(event.clientX-mapDrag.x)*mapDrag.camera.width/box.width;mapCamera.y=mapDrag.camera.y-(event.clientY-mapDrag.y)*mapDrag.camera.height/box.height;applyMapCamera();});
    const endMapPan=()=>{mapDrag=null;host.querySelector('.csa-qp-map-viewport')?.classList.remove('is-panning');};host.addEventListener('pointerup',endMapPan);host.addEventListener('pointercancel',endMapPan);
    return {update,setLens,getLocalSelection:()=>null,getOperationDescriptor:()=>null};
  }
  global.PtoCsaQkPipeline=Object.freeze({create,normalizeScale});
})(window);
