/* Graph ↔ qk_pv Static. Coordinates stay in the current document's viewport,
 * including when Full Story scales the entire iframe. */
(function(global){
  'use strict';
  // Pipe cards carry the same operation symbols as Graph. Shared reads and
  // the invalid branch have no head batch, even in the Structure template.
  const shared = new Set(['window','selected','invalid-block']);
  const graphOps={
    window:'window',selected:'selected','q-view':'q-slice',qk:'qk-matmul',
    score:'scale-bias','row-max':'row-max',exp:'exponential','row-sum':'row-sum',
    cast:'bf16-cast',pv:'pv-matmul','partial-write':'partial-store','invalid-block':'invalid-block'
  };
  const reduced=()=>global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const key=(op,hb)=>hb==null?op:op+'-hb'+hb;
  let active=null;

  function viewportFor(root,view,template){
    return root.querySelector(view==='pipeline'
      ?'.csa-qk-pipeline-host[data-level="item"]:not([hidden]) .csa-qp-instance-host:not([hidden]) .viz2-pi-viewport'
      :(template?'.csa-canonical-template-host':'.csa-graph-instance-host')+' .viz2-instance-viewport');
  }

  function sample(viewport,view,template){
    const graph=view==='graph',clip=viewport.getBoundingClientRect(),groups=new Map();
    if(!clip.width||!clip.height)return [];
    const selector=graph?'[data-csa-ig-node][data-canonical-role="OP"]':'[data-csa-pi-uid]';
    for(const el of viewport.querySelectorAll(selector)){
      const id=graph?el.dataset.csaIgNode:el.dataset.csaPiUid;
      const match=graph?/^(.+?)(?:-hb([01]))?$/.exec(id):/^([^:]+:[^:]+)(?::hb([01]))?(?::k[0-3])?$/.exec(id);
      if(!match)continue;
      const symbol=graph?match[1]:el.dataset.graphSymbol, hb=match[2];
      const op=graphOps[symbol];
      if(!op)continue;
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height||r.right<=Math.max(0,clip.left)||r.bottom<=Math.max(0,clip.top)||
        r.left>=Math.min(innerWidth,clip.right)||r.top>=Math.min(innerHeight,clip.bottom))continue;
      const css=getComputedStyle(el);
      if(css.visibility==='hidden'||Number(css.opacity)===0)continue;
      const group=graph?id:id.replace(/:k[0-3]$/,'');
      let node=groups.get(group);
      if(!node){
        const heads=graph&&template&&!shared.has(symbol)?['0','1']:[hb];
        node={keys:heads.map(h=>key(op,h)),elements:[],
          label:el.querySelector('b')?.textContent||symbol,
          left:r.left,top:r.top,right:r.right,bottom:r.bottom,
          radius:(parseFloat(css.borderTopLeftRadius)||0)*r.width/(el.offsetWidth||r.width),
          selected:el.matches('.is-selected,[aria-pressed="true"],.tensor-anchor')};
        groups.set(group,node);
      }
      node.elements.push(el);
      node.left=Math.min(node.left,r.left);
      node.right=Math.max(node.right,r.right);
      node.top=Math.min(node.top,r.top);
      node.bottom=Math.max(node.bottom,r.bottom);
    }
    return [...groups.values()];
  }

  function capture(root,view,template){
    if(reduced()||!document.body.animate)return null;
    const viewport=viewportFor(root,view,template);
    if(!viewport?.querySelector('.viz2-instance-scene,.viz2-pi-scene')?.style.transform)return null;
    const nodes=sample(viewport,view,template);
    return nodes.length?{view,nodes}:null;
  }

  function cancel(){
    if(!active)return;
    const {events,animations,stage,frame}=active;
    active=null;
    events.abort();
    cancelAnimationFrame(frame);
    animations.forEach(animation=>animation.cancel());
    stage.remove();
  }

  function geometry(node,graph){
    const w=node.right-node.left,h=node.bottom-node.top;
    return {transform:'translate3d('+node.left+'px,'+node.top+'px,0)',width:w+'px',height:h+'px',
      borderRadius:Math.min(h/2,node.radius)+'px',fontSize:Math.min(12,h*.48,w*.12)+'px',
      backgroundColor:node.selected?'#44474b':graph?'#303236':'#25272a',
      borderColor:node.selected?'#bbbcc0':graph?'#66696d':'#505357'};
  }

  function play(source,root,view,template,controller){
    cancel();
    if(!source||source.view===view||reduced())return;
    const viewport=viewportFor(root,view,template);
    if(!viewport)return;
    const stage=document.createElement('div'),events=new AbortController(),animations=[];
    const run=active={stage,events,animations,frame:0};
    for(const type of ['pointerdown','wheel','keydown','resize','pagehide']){
      global.addEventListener(type,cancel,{capture:true,passive:true,signal:events.signal});
    }
    // The pipeline registers fit() while mounting, before this animation frame.
    // Hold the scene until its transformed boxes are measurable.
    const hold=viewport.animate([{opacity:0},{opacity:0}],{duration:500,fill:'both'});
    animations.push(hold);
    run.frame=requestAnimationFrame(()=>{
      if(active!==run)return;
      try{
        if(!viewport.isConnected||reduced())return cancel();
        for(const transition of viewport.getAnimations()){
          if(transition.transitionProperty==='bottom')transition.finish();
        }
        if(view==='graph')controller?.prepareMorphFrame?.();
        const scene=viewport.querySelector('.viz2-instance-scene,.viz2-pi-scene');
        if(!scene?.style.transform)return cancel();
        for(const transition of scene.getAnimations()){
          if(transition.transitionProperty==='transform')transition.finish();
        }
        const targets=sample(viewport,view,template),pairs=[];
        for(const dst of targets){
          for(const src of source.nodes){
            const morphKey=src.keys.find(k=>dst.keys.includes(k));
            if(morphKey)pairs.push({src,dst,morphKey});
          }
        }
        if(!pairs.length)return cancel();
        hold.cancel();
        const duration=460;
        animations.push(viewport.animate([{opacity:0},{opacity:1}],{delay:100,duration:280,fill:'backwards'}));
        stage.className='csa-incore-morph';
        stage.setAttribute('aria-hidden','true');
        stage.style.cssText='position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:2147483646';
        document.body.append(stage);
        const seenFrom=new Set(),seenTo=new Set();
        for(const {src,dst,morphKey} of pairs){
          const ghost=document.createElement('div');
          ghost.dataset.morphKey=morphKey;
          ghost.style.cssText='position:absolute;left:0;top:0;box-sizing:border-box;display:grid;place-items:center;overflow:hidden;white-space:nowrap;border:1px solid;color:#eee;font:500 11px system-ui';
          ghost.textContent=dst.label;
          stage.append(ghost);
          animations.push(ghost.animate([geometry(src,source.view==='graph'),geometry(dst,view==='graph')],
            {duration,easing:'cubic-bezier(0.22, 1, 0.36, 1)',fill:'both'}));
          // Keep a single legible label at either end of a split or merge.
          animations.push(ghost.animate([{opacity:seenFrom.has(src)?0:1},{offset:.22,opacity:1},
            {offset:.78,opacity:seenTo.has(dst)?0:1},{opacity:0}],{duration,fill:'both'}));
          seenFrom.add(src);
          if(seenTo.has(dst))continue;
          seenTo.add(dst);
          for(const el of dst.elements){
            animations.push(el.animate([{opacity:0,visibility:'hidden'},{offset:.78,opacity:0,visibility:'hidden'},
              {opacity:getComputedStyle(el).opacity,visibility:'visible'}],
              {duration,fill:'both'}));
          }
        }
        const last=animations.at(-1);
        last.onfinish=last.oncancel=()=>{if(active===run)cancel();};
      }catch(error){
        cancel();
        console.warn('CSA Graph ↔ Static',error);
      }
    });
  }
  global.PtoCsaIncoreMorph={capture,play,cancel};
})(window);
