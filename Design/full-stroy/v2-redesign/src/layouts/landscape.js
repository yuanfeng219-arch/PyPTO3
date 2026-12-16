  const WAVE_BAND_EDGE_PAD=5;      // clear room between a bubble and its band edge
  const WAVE_KISS_RATIO=0.30;      // rim overlap = 30% of the smaller radius (~10–13px on R1–R3)
  const WAVE_BELOW_KISS=8;         // gentle 6–10px rim kiss for #5 × OOM under #7 / #4
  const WAVE_BELOW_LIFT=60;        // keep the unmeasured compile failure above the axis and dock
  const WAVE_SINGLE_WEIGHT=1.0;    // single-column wave base weight
  const WAVE_PARALLEL_WEIGHT=1.48; // 2-column wave weight (within 1.42–1.55)
  // Round 3 separates #7 (left) from the intercepted #5 (right). After the UB ban,
  // #6 → #8 → #9 each occupy their own single-column round (4 → 5 → 6).
  const WAVE_SLOT={
    '#1':0, '#2':1,             // Round 1
    '#3':0, '#4':1,             // Round 2
    '#7':0, '#5':1,             // Round 3
    '#6':0, '#8':0, '#9':0, '#10':0, '#11':0 // Rounds 4–8
  };
  function waveSlotOf(r,fallbackIndex){
    return Object.prototype.hasOwnProperty.call(WAVE_SLOT,r.id)?WAVE_SLOT[r.id]:(fallbackIndex%2);
  }
  // Sculptural kiss: centre-to-centre distance leaves only a 30% smaller-radius rim
  // overlap, so ~85% of every circle stays unobstructed and every #ID / μs stays clear.
  function wavePairCentreDist(rL,rR){
    return (rL+rR)-Math.min(rL,rR)*WAVE_KISS_RATIO;
  }
export function computeLandscapeLayout({runs,b,metric,h,measure,landscapeRadius,vecLimitKB,targetUs}) {
    // Round axis upper bound is derived from the actually visible runs, so it grows
    // as experiments are introduced and never reserves phantom R6/R7 columns early.
    const maxRound=Math.max(0,...runs.map(r=>r.round??0));
    // Guard every downstream divisor: a single-baseline act (maxRound===0) still needs
    // a stable, non-NaN column width, so normalise by at least 1 round.
    const roundSpan=Math.max(1,maxRound+1);
    const measured=runs.map(r=>measure(r,metric)).filter(v=>v!=null);
    const target=metric==='vec'?vecLimitKB:metric==='speedup'?482/targetUs:targetUs;
    // Zoom the linear latency axis around the measured range. Include lower
    // targets and faster runs without changing the scale between normal rounds.
    const latencyMin=Math.min(150,Math.floor((Math.min(target,...measured)-30)/50)*50);
    const min=metric==='speedup'?.55:metric==='vec'?-28:latencyMin;
    const max=metric==='vec'?Math.max(256,...measured)*1.06:metric==='speedup'?Math.max(2.6,...measured)*1.10:Math.max(600,Math.ceil((Math.max(target,...measured)+50)/50)*50);
    const y=v=>metric==='speedup'?b.bottom-(v-min)/(max-min)*(b.bottom-b.top):b.top+(v-min)/(max-min)*(b.bottom-b.top);
    const xAxisY=b.bottom+(h<840?40:46);
    const totalW=b.right-b.left;
    const compact=totalW<980;
    const baseRadius={};
    runs.forEach(r=>{baseRadius[r.id]=landscapeRadius(r,b);});

    // Draft the layout at a given bubble scale. If the natural radii cannot all fit
    // side-by-side in [b.left, b.right], scale them together (never individually)
    // so the wave ordering, ratios and band containment stay exact on small screens.
    function buildDraft(fitScale){
      const radiusOf={};
      runs.forEach(r=>{radiusOf[r.id]=baseRadius[r.id]*fitScale;});
      // 1. Resolve Y first: below-slot OOM nodes sit at the very bottom of the band,
      //    latency centres stay on the scale even when a large rim extends above it.
      const positions={};
      runs.forEach(r=>{
        const v=measure(r,metric), radius=radiusOf[r.id];
        let posY=v!=null?y(v):b.bottom-radius*0.5;
        if(v==null && r.isRunning){
          const parent=runs.find(t=>t.id===r.parentId), pv=parent?measure(parent,metric):null;
          posY=pv!=null?y(pv):(b.top+b.bottom)/2;
        }
        if(WAVE_SLOT[r.id]==='below' || r.id==='#5'){
          posY=xAxisY-radius-WAVE_BAND_EDGE_PAD-2-WAVE_BELOW_LIFT;
        }else if(metric!=='latency'){
          posY=Math.max(b.top+radius+6,Math.min(b.bottom-radius-6,posY));
        }
        positions[r.id]={id:r.id,x:0,y:posY,cx:0,cy:posY,bubbleX:0,bubbleY:posY,r:radius,missing:v==null,wave:r.round??0,seq:r.seq??0,tuckNudgeX:0,tuckNudgeY:0,tuckScale:1};
      });
      // 2. Group by wave and count horizontally adjacent parallel nodes (maxSlotCount).
      const rounds=Array.from({length:maxRound+1},(_,i)=>i);
      const byRound={};
      runs.forEach(r=>(byRound[r.round??0] ||= []).push(r));
      const waveInfo=rounds.map(round=>{
        const list=byRound[round]||[];
        const horiz=list.filter(r=>WAVE_SLOT[r.id]!=='below');
        const below=list.filter(r=>WAVE_SLOT[r.id]==='below');
        const slots={};
        horiz.forEach((r,i)=>{slots[r.id]=waveSlotOf(r,i);});
        const slotCount=new Set(horiz.map(r=>slots[r.id])).size>=2?2:1;
        const slotRadii={0:0,1:0}, slotY={0:null,1:null};
        horiz.forEach(r=>{
          const s=slots[r.id], rad=radiusOf[r.id], cy=positions[r.id].cy;
          slotRadii[s]=Math.max(slotRadii[s],rad);
          slotY[s]=slotY[s]==null?cy:Math.max(slotY[s],cy);
        });
        return {round,horiz,below,slots,slotCount,slotRadii,slotY};
      });
      // 3. Minimum width each band needs: a fully-contained parallel pair kissing at
      //    (rL+rR)*1.70+8, or one bubble with edge padding. A below-slot OOM no longer
      //    shoves siblings apart — it just rim-kisses them (6–10px) inside the band.
      const required=waveInfo.map(info=>{
        const rL=info.slotRadii[0]||0, rR=info.slotRadii[1]||0;
        let need=info.slotCount===2
          ? (rL+rR)*1.70+8
          : 2*Math.max(rL,rR)+2*WAVE_BAND_EDGE_PAD;
        if(info.round===3 && info.slotCount===2) need=2*(rL+rR)+100;
        if(compact && info.slotCount===2) need=2*(rL+rR)+16;
        info.below.forEach(o=>{
          const ro=radiusOf[o.id], yo=positions[o.id].cy;
          need=Math.max(need,2*(ro+WAVE_BAND_EDGE_PAD)); // centred OOM fully inside band
          [0,1].forEach(s=>{
            const rs=info.slotRadii[s], ys=info.slotY[s];
            if(!rs||ys==null)return;
            const centreDist=ro+rs-WAVE_BELOW_KISS, dy=Math.abs(yo-ys);
            const dx=Math.sqrt(Math.max(0,centreDist*centreDist-dy*dy));
            need=Math.max(need,2*(WAVE_BAND_EDGE_PAD+rs+dx));
          });
        });
        return need;
      });
      return {positions,waveInfo,required};
    }
    let fitScale=1, draft=buildDraft(1);
    let sumRequired=draft.required.reduce((s,v)=>s+v,0);
    if(sumRequired>totalW){
      fitScale=Math.max(0.55,totalW/(sumRequired*1.01));
      draft=buildDraft(fitScale);
      sumRequired=draft.required.reduce((s,v)=>s+v,0);
      if(sumRequired>totalW){
        fitScale*=Math.max(0.8,totalW/(sumRequired*1.01));
        draft=buildDraft(fitScale);
        sumRequired=draft.required.reduce((s,v)=>s+v,0);
      }
    }
    if(compact && sumRequired>totalW){
      const padding=draft.waveInfo.reduce((sum,info)=>sum+(info.slotCount===2?16:10),0);
      fitScale*=Math.max(0,(totalW-padding)/(sumRequired-padding));
      draft=buildDraft(fitScale);
      sumRequired=draft.required.reduce((sum,value)=>sum+value,0);
    }
    const {positions,waveInfo,required}=draft;

    // 4. Nominal weights (1.0 single / 1.48 parallel) grow only where the real
    //    radii demand it (R2/R3, and the larger R6/R7 spheres), then distribute the
    //    remaining slack proportionally. Bands always partition [b.left, b.right].
    /** @type {number[]} */
    const weights=waveInfo.map(info=>info.slotCount===2?WAVE_PARALLEL_WEIGHT:WAVE_SINGLE_WEIGHT);
    let bandWidths;
    if(compact){
      const slack=Math.max(0,totalW-sumRequired)/roundSpan;
      bandWidths=required.map(width=>width+slack);
    }else if(sumRequired>totalW){
      bandWidths=required.map(v=>v*totalW/sumRequired);
    }else{
      for(let iter=0;iter<18;iter++){
        const unit=totalW/weights.reduce((s,v)=>s+v,0);
        let changed=false;
        weights.forEach((w,i)=>{
          const needW=required[i]/unit;
          if(needW>w+1e-6){weights[i]=needW;changed=true;}
        });
        if(!changed)break;
      }
      const unit=totalW/weights.reduce((s,v)=>s+v,0);
      bandWidths=weights.map(w=>w*unit);
    }

    // 5. Lay bands out left→right; each Round N tick/label uses band.centerX.
    const bands=[]; let cursor=b.left;
    waveInfo.forEach((info,i)=>{
      const width=bandWidths[i];
      bands.push({round:info.round,left:cursor,width,right:cursor+width,centerX:cursor+width/2,slotCount:info.slotCount});
      cursor+=width;
    });
    const bandByRound=Object.fromEntries(bands.map(bd=>[bd.round,bd]));
    const x=round=>{
      const bd=bandByRound[round];
      return bd?bd.centerX:b.left+(round+0.5)*totalW/roundSpan;
    };

    // 6. Same-wave X positioning: the parallel pair is centred in its band at a fixed
    //    sculptural kiss distance (10–13px overlap), so full-lush bubbles stay framed
    //    and every #ID / μs number stays clear. Round 3 leaves a full horizontal
    //    gap between #7 and #5, with #5 retaining its compile-intercept Y position.
    bands.forEach(bd=>{
      const info=waveInfo[bd.round];
      const centreDist=info.slotCount===2
        ? compact ? info.slotRadii[0]+info.slotRadii[1]+6 : (info.round===3 ? info.slotRadii[0]+info.slotRadii[1]+90 : wavePairCentreDist(info.slotRadii[0],info.slotRadii[1])) : 0;
      info.horiz.forEach(r=>{
        const p=positions[r.id], s=info.slots[r.id];
        if(info.slotCount===2 && s===0) p.cx=p.bubbleX=bd.centerX-centreDist/2;
        else if(info.slotCount===2 && s===1) p.cx=p.bubbleX=bd.centerX+centreDist/2;
        else p.cx=p.bubbleX=bd.centerX;
        p.x=p.cx;
      });
      info.below.forEach(r=>{
        const p=positions[r.id];
        p.cx=p.bubbleX=p.x=bd.centerX;
      });
    });

    return {positions,maxRound,target,min,max,y,x,colStep:totalW/roundSpan,bands,bandByRound,xAxisY};
  }
