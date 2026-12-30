(() => {
  const button = get("layer-timing");
  const scene = get("scene");
  const overlay = el("g", {id: "layer-timing-bars"});
  scene.append(overlay);
  const timingSummary = document.createElement("div");
  timingSummary.id = "timing-summary";
  timingSummary.hidden = true;
  timingSummary.setAttribute("aria-label", "整体耗时统计与异常卡片");
  get("identity")?.append(timingSummary);
  const style = document.createElement("style");
  style.textContent = "#scene.layer-timing-active [data-matrix] { filter: grayscale(1); }";
  document.head.append(style);
  style.textContent += `
    body:has(#scene.layer-timing-active) .s369-pins {display:none}
    body:has(#scene.layer-timing-active) #identity {top:96px}
    body:has(#scene.layer-timing-active) #identity > h2,
    body:has(#scene.layer-timing-active) #identity > h3 {display:none}
    body.front-view #timing-summary,
    body:has(#inference-front:not([hidden])) #timing-summary {display:none !important}
    #timing-summary {pointer-events:auto;width:214px;display:flex;flex-direction:column;gap:14px;font-family:var(--font-sans);color:var(--ink)}
    #timing-summary .ts-stats {display:flex;flex-direction:column}
    #timing-summary .ts-stats strong {font:500 32px/1.1 var(--font-mono);font-variant-numeric:tabular-nums;letter-spacing:-.03em;color:var(--ink)}
    #timing-summary .ts-stats strong small {font:400 13px/1 var(--font-sans);color:var(--muted);margin-left:3px;letter-spacing:0}
    #timing-summary .ts-bar {display:flex;gap:2px;height:3px;margin:10px 0 9px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--ink) 10%,transparent)}
    #timing-summary .ts-bar i {display:block;height:100%}
    #timing-summary .ts-bar .seg-base {background:color-mix(in srgb,var(--ink) 32%,transparent)}
    #timing-summary .ts-bar .seg-hot {background:#f36249;min-width:6px}
    #timing-summary .ts-kv {display:flex;flex-direction:column;gap:2px;font-size:11.5px;line-height:1.6}
    #timing-summary .ts-kv > div {display:flex;align-items:center;justify-content:space-between;gap:8px}
    #timing-summary .ts-kv span {color:var(--muted)}
    #timing-summary .ts-kv b {font:500 11.5px/1.4 var(--font-mono);font-variant-numeric:tabular-nums;color:var(--ink)}
    #timing-summary .ts-kv b.is-hot {color:#ff836c}
    :root[data-theme="light"] #timing-summary .ts-kv b.is-hot {color:#d13d24}
    #timing-summary button.ts-anom-card {
      --anom-accent:#f36249;--anom-ink:#ff836c;
      display:flex;flex-direction:column;gap:7px;width:100%;text-align:left;
      padding:11px 12px 10px;border-radius:10px;cursor:pointer;
      border:1px solid color-mix(in srgb,var(--anom-accent) 30%,var(--line));
      background:linear-gradient(160deg,color-mix(in srgb,var(--anom-accent) 11%,var(--panel)) 0%,color-mix(in srgb,var(--panel) 92%,transparent) 68%);
      box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 8px 20px rgba(0,0,0,.22);
      backdrop-filter:blur(10px);color:var(--ink);
      transition:border-color .16s ease,transform .16s ease,box-shadow .16s ease;
    }
    :root[data-theme="light"] #timing-summary button.ts-anom-card {--anom-ink:#d13d24;box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 4px 14px rgba(0,0,0,.06)}
    #timing-summary button.ts-anom-card:hover {
      border-color:color-mix(in srgb,var(--anom-accent) 68%,var(--ink));
      transform:translateY(-1px);box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 10px 24px rgba(0,0,0,.28);
    }
    #timing-summary .ts-head,#timing-summary .ts-main,#timing-summary .ts-foot {display:flex;align-items:center;justify-content:space-between;gap:8px;line-height:1.2}
    #timing-summary .ts-kicker {display:inline-flex;align-items:center;gap:6px;font-size:10.5px;font-weight:600;letter-spacing:.03em;color:var(--anom-ink)}
    #timing-summary .ts-dot {width:6px;height:6px;border-radius:50%;background:var(--anom-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--anom-accent) 24%,transparent)}
    #timing-summary .ts-arrow {width:13px;height:13px;flex:none;fill:none;stroke:var(--muted);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;transition:transform .16s ease,stroke .16s ease}
    #timing-summary button.ts-anom-card:hover .ts-arrow {stroke:var(--ink);transform:translate(1.5px,-1.5px)}
    #timing-summary .ts-layer {display:inline-flex;align-items:baseline;gap:5px;font:600 14px/1 var(--font-mono);color:var(--ink);letter-spacing:-.02em}
    #timing-summary .ts-layer em {font-style:normal;font-size:9.5px;font-weight:600;padding:2px 5px;border-radius:4px;background:color-mix(in srgb,var(--ink) 8%,transparent);color:var(--muted)}
    #timing-summary .ts-val {font:600 14.5px/1 var(--font-mono);font-variant-numeric:tabular-nums;color:var(--anom-ink)}
    #timing-summary .ts-val small {font-size:10px;font-weight:500;margin-left:2px;color:var(--muted)}
    #timing-summary .ts-meter {position:relative;height:3px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--ink) 10%,transparent)}
    #timing-summary .ts-base {position:absolute;left:0;top:0;bottom:0;width:30%;background:color-mix(in srgb,var(--ink) 32%,transparent);border-radius:999px}
    #timing-summary .ts-peak {position:absolute;left:30%;right:0;top:0;bottom:0;background:linear-gradient(90deg,color-mix(in srgb,var(--anom-accent) 45%,transparent),var(--anom-accent));border-radius:0 999px 999px 0}
    #timing-summary .ts-foot {padding-top:1px;font-size:10.5px;color:var(--muted);font-variant-numeric:tabular-nums}
    #timing-summary .ts-cta {color:var(--ink);font-weight:500;opacity:.85}
    #timing-summary button.ts-anom-card:hover .ts-cta {opacity:1}
    .timing-strip {display:none}
    #scene[data-view="2.5d"] .timing-strip {display:inline}
    #scene[data-view="front"] #layer-timing-bars {display:none}
    #scene:not([data-view="side"]) #layer-timing-bars > g > :is(rect,text) {display:none}
  `;
  // Durations transcribed from the supplied Decode example, with the spike assigned to the model’s L36 CSA layer.
  const referenceMs = [1.5, 1.6, 1.5, 4.8, 1.7, 1.6, 1.5, 1.6];
  const exampleMs = [1.5, 1.6, 1.5, 1.7, 1.6];
  const minMs = Math.min(...referenceMs, ...exampleMs);
  const maxMs = Math.max(...referenceMs, ...exampleMs);
  const spikeLayer = 36;
  // Match sample attribution to existing architecture objects at their own granularity.
  const readings = [
    ['[data-node-id="attention"]', 4.80, "CSA 分解合计"],
    ['[data-csa-node="cache/indexer"]', 0.93, "Indexer 与 Top-K 合计"],
    ['[data-csa-node="cache/indexer/topk"]', 0.38, "Top-K"],
    ['[data-csa-node="sparse/attention/qk-pv"]', 2.05, "QK-PV"],
    ['[data-csa-node="sparse/attention/qk-pv/selected"]', 1.42, "KV Gather"]
  ];
  const rankTimes = [[4.1,1.6],[4.2,1.6],[4.2,1.7],[4.3,1.7],
    [6.2,3.5],[4.1,1.6],[4.2,1.6],[4.2,1.7]];
  let rankTimingOpen = false;
  style.textContent += "body:has(#scene.layer-timing-active) .eplb-pins {display:none}";
  window.rankTimingSample = () => rankTimingOpen ? rankTimes : null;
  window.labelRankTiming = (group, id) => {
    const [csa, qkpv] = rankTimes[id];
    const bounds = group.getBBox();
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height + 14;
    const hot = id === 4;
    const label = el("g", {"data-rank-timing":id, transform:`translate(${x} ${y})`,
      "text-anchor":"middle", "font-size":32, "font-weight":600, fill:hot ? "#171717" : "var(--ink)"});
    label.append(el("rect",{x:-124,width:248,height:92,rx:12,fill:hot ? "#f36249" : "var(--surface)"}),
      el("text",{y:35},`CSA ${csa.toFixed(1)} ms`),
      el("text",{y:74},`QK-PV ${qkpv.toFixed(1)} ms`));
    group.append(label);
    group.dataset.tooltip = `L36 · TP8 · R${id} · CSA ${csa} ms · QK-PV ${qkpv} ms`;
    group.setAttribute("aria-label", group.dataset.tooltip);
  };
  // Synthetic Step 384 comparison. Activity counters are independent and may overlap.
  const perfRows = [
    ["CSA",rankTimes[0][0],rankTimes[4][0]],
    ["QK-PV",rankTimes[0][1],rankTimes[4][1]],
    ["MTE 活跃",0.42,1.65],["Cube 活跃",0.76,0.72],["Sync Wait",0.12,0.76]
  ];
  function makeQkpvTrace(){
    // Device activity windows in integer microseconds, relative to QK-PV entry.
    // Two groups of 32 tiles; gaps are intentionally unattributed.
    const windows=[
      [[0,210,490,700],[210,590,1100,1480],[1480,1600]],
      [[0,850,1530,2330],[1170,1530,2920,3280],[850,1170,2480,2700,3280,3500]]
    ];
    const tracks=[],records=[];
    [0,4].forEach((rank,i)=>{
      const duration=rankTimes[rank][1];
      const add=(name,color,intervals)=>{
        const track='R'+rank+'/'+name;
        tracks.push({id:track,label:'R'+rank+' · '+name,color,ink:name==='QK-PV'?'#fff':'#111'});
        for(let j=0;j<intervals.length;j+=2){
          const group=j/2;
          const args={source:'synthetic',rank,layer:36,step_id:384,operator:'QK-PV'};
          if(name==='MTE2'||name==='Cube')args.tiles=group===0?'0–31':'32–63';
          records.push({id:track+'/'+group,track,name:name+(args.tiles?' · T'+args.tiles:''),pid:rank,tid:name,
            start:intervals[j]/1000,end:intervals[j+1]/1000,args});
        }
      };
      add('QK-PV','#666',[0,Math.round(duration*1000)]);
      ['MTE2','Cube','Wait'].forEach((name,j)=>add(name,['#ffb000','#478fff','#ff6175'][j],windows[i][j]));
    });
    return {eventTracks:tracks,run:{title:'L36 · QK-PV · R0 / R4',request:{end:3.5},
      sourceNote:'构造的设备活动区间，时间相对各 Rank 的 QK-PV 入口。空白区间尚未归因。'},
      steps:[{id:'D384',label:'Decode Step 384',absoluteStart:0,absoluteEnd:3.5,rawEventIds:records.map(r=>r.id)}],
      evidence:{scope:'qkpv-synthetic',records,requests:[],links:[]}};
  }
  const qkpvTrace=makeQkpvTrace();
  function compareRanks(host,x,y,detail){
    const chart=el("g",{transform:`translate(${x} ${y})`,"data-rank-comparison":detail?"rank":"front",
      role:"group","aria-label":"Decode Step 384 · R0 与 R4 的输入规模及耗时对比"});
    host.append(chart);
    function text(x,y,value,attrs={}){
      chart.append(el("text",{x,y,fill:"var(--ink)","font-size":12,...attrs},value));
    }
    const hot="#f36249",base="#999";
    text(0,15,"QK-PV · Decode Step 384",{"font-size":16,"font-weight":650});
    text(0,39,"R0 = R4    ·    Query Shape 相同    ·    Top-K 512    ·    KV Gather 96 MB    ·    64 tiles");
    const r4Center=391;
    const rows=detail?perfRows:[perfRows[1]];
    const scale=detail?29:54;
    for(const [i,[label,r0,r4]] of rows.entries()){
      const top=80+i*29;
      text(0,top+7,label);
      chart.append(el("rect",{x:95,y:top-5,width:r0*scale,height:5,rx:2,fill:base}),
        el("rect",{x:95,y:top+2,width:r4*scale,height:5,rx:2,fill:hot}));
      for(const [j,v] of [r0,r4,r4-r0].entries()){
        text(!detail&&j===1?r4Center:338+j*65,top+7,(j===2&&v>0?"+":"")+v.toFixed(2),{"text-anchor":!detail&&j===1?"middle":"end", ...(j===1?{"data-rank-value":"4"}:{})});
      }
    }
    ["R0","R4","差值"].forEach((v,i)=>text(338+i*65,65,v,{"text-anchor":"end",fill:i===1?hot:"var(--muted)"}));
    text(95,65,"耗时（ms）",{fill:"var(--muted)"});
    if(!detail)appendRankTag(chart,r4Center-85/2,95);
    if(detail){
      text(0,237,"优先排查 KV 搬运与同步等待",{"font-size":14,"font-weight":600});
      text(0,257,"活跃与等待指标独立计时，可重叠。",{fill:"var(--muted)"});
      const traceButton=el("g",{role:"button",tabindex:0,"aria-label":"打开 QK-PV Traceview 示例",transform:"translate(325 221)",style:"cursor:pointer"});
      traceButton.append(el("rect",{width:145,height:25,rx:12,fill:"var(--surface)"}),
        el("text",{x:72,y:17,"text-anchor":"middle",fill:"var(--ink)","font-size":12},"查看 Traceview ↗"));
      traceButton.onclick=()=>setTracePanel(true,qkpvTrace);
      traceButton.onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();traceButton.onclick();}};
      chart.append(traceButton);
      chart.append(el("title",{},"PMU 事件定义与计时边界需按芯片、Profiler 和 Trace 确认。"));
    }
  }
  window.appendLayerTimingInline = (svg,center,y) => {
    if(!origin || selected!==spikeLayer)return 0;
    compareRanks(svg,center-238,y,false);
    return 125;
  };
  window.appendRankInvestigation = world => {
    const bounds=world.getBBox();
    compareRanks(world,bounds.x+bounds.width+28,bounds.y,true);
  };
  function showRankTiming() {
    rankTimingOpen = true;
    rankDetail = false;
    rankOverviewCamera = null;
    if (selectedRank >= rankTimes.length) selectedRank = 0;
    if (rankPrimary || rankSplit) renderKVMemory();
    else setRankPrimary(true, false);
    updateViewportReadout();
  }
  function appendRankTag(parent, x, y) {
    const tag = el("g", {role:"button", tabindex:0, "aria-label":"查看 Rank 耗时",
      transform:`translate(${x} ${y})`, "data-tooltip":"比较 TP8的 CSA 与 QK-PV 耗时"});
    tag.style.cursor = "pointer";
    tag.append(el("rect",{width:85,height:22,rx:11,fill:"#ff9800"}),
      el("circle",{cx:12,cy:11,r:7,fill:"#171717"}),
      el("text",{x:12,y:15,"text-anchor":"middle",fill:"#ff9800","font-size":12},"i"),
      el("text",{x:24,y:15,fill:"#171717","font-size":12,"font-weight":650},"Rank 耗时"));
    const open = event => {
      event.preventDefault();
      event.stopPropagation();
      showRankTiming();
    };
    tag.onclick = open;
    tag.onkeydown = event => {if (["Enter"," "].includes(event.key)) open(event);};
    // Keep the tag above graph edges and outside the expandable operator button.
    const graph = get("front-graph");
    const transforms = [];
    for (; parent !== graph; parent = parent.parentNode) {
      if (parent.hasAttribute("transform")) transforms.unshift(parent.getAttribute("transform"));
    }
    const anchor = el("g", {transform: transforms.join(" "), "data-rank-timing-entry": ""});
    tag.style.pointerEvents = "all";
    tag.onpointerdown = event => {suppressFrontClick = false; event.stopPropagation();};
    anchor.append(tag);
    graph.append(anchor);
  }
  new MutationObserver(() => {
    if (!rankPrimary && !rankSplit) rankTimingOpen = false;
  }).observe(document.body, {attributes:true, attributeFilter:["class"]});
  window.tintLayerTimingFront = svg => {
    if (!origin || selected !== spikeLayer) return;
    svg.dataset.timingFront = "true";
    for (const [selector, ms, name] of readings) {
      const node = svg.querySelector(selector);
      if (!node) continue;
      const surface = node.querySelector('[data-op-surface="capsule"]') ||
        node.querySelector(':scope > rect');
      if (!surface) continue;
      surface.style.fill = "#f36249";
      const icon = node.querySelector('[data-op-surface="badge"]');
      if (icon) icon.style.fill = "#d3d3d3";
      if (icon && (name === "CSA 分解合计" || name === "KV Gather")) {
        const width = Number(surface.getAttribute("width"));
        const badge = el("g", {transform: `translate(${width - 48} -9)`, "pointer-events": "none", "data-timing-badge": ""});
        badge.append(el("rect", {width: 48, height: 14, rx: 7, fill: "#353535"}),
          el("text", {x: 24, y: 10, "text-anchor": "middle", fill: "#fff", "font-size": 10}, ms.toFixed(2) + " ms"));
        surface.parentNode.append(badge);
        if (!svg.querySelector('[data-rank-comparison="front"]')) appendRankTag(surface.parentNode,width+8,6);
      }
      if (node.getAttribute("aria-expanded") === "true") surface.style.fillOpacity = "0.16";
      node.style.setProperty("--op-glyph-ink", "#171717");
      node.dataset.tooltip = [node.dataset.tooltip, name + " · Decode " + ms.toFixed(2) + " ms"].filter(Boolean).join(" · ");
    }
  };
  let origin;
  function renderTimingSummary() {
    const frontOpen = Boolean(get("inference-front") && !get("inference-front").hidden);
    const show = Boolean(origin) && viewIndex !== 1 && !frontOpen;
    timingSummary.hidden = !show;
    if (!show) {
      timingSummary.replaceChildren();
      return;
    }
    const allMs = layers.map(l => referenceMs[l - 33] ?? exampleMs[l % exampleMs.length]);
    const totalMs = allMs.reduce((a, b) => a + b, 0);
    const spikeMs = allMs[spikeLayer] ?? maxMs;
    const avgBase = (totalMs - spikeMs) / Math.max(1, allMs.length - 1);
    const basePct = (((totalMs - spikeMs) / totalMs) * 100).toFixed(1);
    const hotPct = ((spikeMs / totalMs) * 100).toFixed(1);
    timingSummary.innerHTML = `
      <div class="ts-stats">
        <strong>${totalMs.toFixed(1)} <small>ms</small></strong>
        <div class="ts-bar" aria-hidden="true"><i class="seg-base" style="width:${basePct}%"></i><i class="seg-hot" style="width:${hotPct}%"></i></div>
        <div class="ts-kv">
          <div><span>整网层数</span><b>${allMs.length} 层</b></div>
          <div><span>均层基准</span><b>${avgBase.toFixed(1)} ms</b></div>
          <div><span>峰值尖峰</span><b class="is-hot">L${spikeLayer} (${spikeMs.toFixed(1)} ms)</b></div>
        </div>
      </div>
      <button type="button" class="ts-anom-card" data-tooltip="点击进入 L${spikeLayer} 层内图查看 CSA 耗时分解">
        <div class="ts-head"><span class="ts-kicker"><i class="ts-dot"></i>异常尖峰</span><svg class="ts-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg></div>
        <div class="ts-main"><span class="ts-layer">L${spikeLayer}<em>CSA</em></span><b class="ts-val">${spikeMs.toFixed(2)}<small>ms</small></b></div>
        <div class="ts-meter" aria-hidden="true"><i class="ts-base"></i><i class="ts-peak"></i></div>
        <div class="ts-foot"><span>基准 ~${avgBase.toFixed(1)} ms</span><span class="ts-cta">进入排查</span></div>
      </button>`;
    timingSummary.querySelector(".ts-anom-card")?.addEventListener("click", (e) => {
      e.stopPropagation();
      selectRequest(requestIndex, spikeLayer);
      draw();
      openArchitecture();
    });
  }
  new MutationObserver(() => { if (origin) renderTimingSummary(); }).observe(scene, {attributes: true, attributeFilter: ["data-view"]});
  const timingFrontHost = get("inference-front");
  if (timingFrontHost) {
    new MutationObserver(() => { if (origin) renderTimingSummary(); }).observe(timingFrontHost, {attributes: true, attributeFilter: ["hidden"]});
  }
  function close(keepRank = false) {
    if (!origin) return;
    const previous = origin;
    if(traceData?.eventTracks)setTracePanel(false);
    origin = null;
    rankTimingOpen = false;
    if (rankPrimary && keepRank !== true) setRankPrimary(false, false);
    scene.classList.remove("layer-timing-active");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-pressed","false");
    get("issue-tags").setAttribute("aria-pressed","true");
    overlay.replaceChildren();
    renderTimingSummary();
    renderFront(kinds[ratios[selected]]);
    setViewInstant(previous.view);
    scene.setAttribute("viewBox", previous.camera);
    sceneZoom = previous.zoom;
    if (rankPrimary) {
      rankOverviewCamera = null;
      renderKVMemory();
    }
    updateViewportReadout();
  }
  function draw() {
    overlay.replaceChildren();
    layers.forEach((layer, index) => {
      const ms = referenceMs[layer - 33] ?? exampleMs[layer % exampleMs.length];
      const sideWidth = 15;
      const height = ms * 30;
      const mark = el("g", {transform: `translate(${position(layer).x} ${position(layer).y})`, tabindex: 0, role: "button", "aria-label": "L" + layer + "，" + ms + " ms"});
      const heat = (ms - minMs) / (maxMs - minMs);
      const color = `hsl(${42 - 32 * heat} ${28 + 60 * heat}% ${62 - 4 * heat}%)`;
      const bar = el("rect", {x:-sideWidth/2, y:-height-80, width:sideWidth, height, fill: color});
      const label = el("text", {x:0, y:-height-86, fill: "var(--ink)", "font-size": 19, "text-anchor": "middle"});
      label.textContent = ms.toFixed(1);
      const source = layer === spikeLayer ? "CSA · 查看耗时分解" : "Decode";
      mark.append(el("title", {}, "L" + layer + " · " + ms + " ms · " + source), bar, label);
      const spatial = viewPresets[0];
      const strip = el("g",{class:"timing-strip",transform:`translate(${18*spatial.px} ${18*spatial.py})`});
      // Project a single flat rectangle onto the layer's plane.
      const halfWidth = 6;
      strip.append(
        el("rect",{x:-15,y:-height-halfWidth,width:30,height:height+2*halfWidth,fill:"transparent"}),
        el("rect",{x:-halfWidth,y:-height,width:2*halfWidth,height,fill:color,
          transform:`matrix(${spatial.px} ${spatial.py} 0 1 0 0)`})
      );
      if(layer===spikeLayer)strip.append(el("text",{x:0,y:-height-halfWidth*spatial.py-9,"text-anchor":"middle",fill:"var(--ink)","font-size":22,"font-weight":600},ms.toFixed(1)+" ms"));
      mark.append(strip);
      mark.style.cursor = "pointer";
      function choose() {
        selectRequest(requestIndex, layer);
        draw();
        overlay.querySelectorAll("[role=button]")[index].focus();
        if (layer === spikeLayer) openArchitecture();
      }
      mark.onclick = choose;
      mark.onkeydown = event => {
        if (["Enter", " "].includes(event.key)) {event.preventDefault(); choose();}
      };
      overlay.append(mark);
    });
  }
  window.positionLayerTimingBars = () => {
    if (!origin && !window.profileAtlas?.heat()) return;
    if(!origin)window.profileAtlas?.scheduleLabels();
    for (const [index, mark] of Array.from(overlay.children).entries()) {
      const {x, y} = displayedPositions[layers[index]];
      mark.setAttribute("transform", `translate(${x} ${y})`);
    }
  };
  function openTiming(initialView = 2) {
    if (origin || button.hidden) return;
    if(servingAtlas369?.active())servingAtlas369.back();
    if(eplbAtlasOverlay?.active())eplbAtlasOverlay.back();
    pausePlayback();
    origin = {view: viewIndex, camera: scene.getAttribute("viewBox"), zoom: sceneZoom};
    if (!rankPrimary) setViewInstant(initialView);
    scene.classList.add("layer-timing-active");
    button.setAttribute("aria-expanded", "true");
    button.setAttribute("aria-pressed","true");
    get("issue-tags").setAttribute("aria-pressed","false");
    draw();
    renderTimingSummary();
    if (rankPrimary) showRankTiming();
    renderFront(kinds[ratios[selected]]);
  }
  window.closeExampleTiming = () => close();
  button.onclick = () => origin ? close(rankPrimary) : openTiming();
  document.addEventListener("click", event => {
    if (event.target.closest("#play")) close();
  }, true);
  get("issue-tags").onclick=()=>{if(origin)close(rankPrimary);};
  const dock=get("scene-selector").closest(".observation-dock");
  const selectors=[get("view-selector"),get("scene-selector")];
  function dismissMenus(){
    for(const selector of selectors){
      selector.setAttribute("aria-expanded","false");
      get(selector.getAttribute("aria-controls")).hidden=true;
    }
  }
  for(const selector of selectors){
    const options=get(selector.getAttribute("aria-controls"));
    selector.onclick=()=>{
      const open=selector.getAttribute("aria-expanded")!=="true";
      dismissMenus();
      if(open){
        options.hidden=false;
        selector.setAttribute("aria-expanded","true");
        options.querySelector("button:not([hidden])")?.focus();
      }
    };
    options.addEventListener("click",event=>{
      if(!event.target.closest("button"))return;
      dismissMenus();
      if(options.contains(document.activeElement))selector.focus();
    });
  }
  document.addEventListener("pointerdown",event=>{if(!dock.contains(event.target))dismissMenus();});
  dock.addEventListener("keydown",event=>{
    const open=selectors.find(selector=>selector.getAttribute("aria-expanded")==="true");
    if(event.key==="Escape" && open){event.preventDefault();event.stopPropagation();dismissMenus();open.focus();}
  });
  const model = get("model-select");
  model.addEventListener("change", close, true);
  function sync() {button.hidden = modelId !== "deepseek" || atlasV41Page;get("scene-selector").hidden=isQwen();if(get("scene-selector").hidden)dismissMenus();}
  model.addEventListener("change", sync);
  sync();
})();
