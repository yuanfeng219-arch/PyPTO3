const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const url=process.env.FULL_STORY_URL || 'http://127.0.0.1:8796/Design/full-stroy/v2-redesign/';
const dir=process.argv[2] || fs.mkdtempSync(require('node:os').tmpdir()+'/pto-stages-');
console.log(dir);
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
 const errors=[];
 for(const [width,height] of [[1440,900],[1280,800],[1152,800]]){
 const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
 p.setDefaultTimeout(3000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type==='error')errors.push(m.text())});
 await p.clock.install({time:new Date('2026-12-14T01:00:00Z')});
 await p.clock.pauseAt(new Date('2026-12-14T01:00:02Z'));
 const shot=async name=>{
 await p.mouse.move(1,1);
 await p.clock.fastForward(1500);
 await p.clock.runFor(160);
 const file=dir+'/'+width+'-'+name;
 const boxes=await p.evaluate(()=>Array.from(document.querySelectorAll('#scene .canvas-node,#stageEvidenceCard,#contractDrawer,#gatePareto,#inspectorPanel,.cap-tab,#seqTrack')).map(n=>[n.id||n.dataset.runId,...['x','y','width','height'].map(k=>n.getBoundingClientRect()[k])]));
 fs.writeFileSync(file+'.json',JSON.stringify(boxes));
 await p.screenshot({path:file+'.png',animations:'disabled'});
 };
 const click=async s=>{await p.locator(s).first().click();await p.clock.runFor(450)};
 for(let a=1;a<=5;a++){
 await p.goto(url+'?act='+a);
 await shot('act'+a);
 assert.equal(await p.locator('#seqTrack .is-active').innerText(),String(a));
 if(a===4){
   // A pruned path must not expose the links underneath its historical readings.
   await click('#themeToggleBtn');
   await click('#skinPicker input[value="soft-gradient"]');
   for(const id of ['#6','#8','#9']){
     const orb=p.locator(`.landscape-bubble.is-branch-pruned[data-run-id="${id}"]`);
     assert.deepEqual(await orb.evaluate(g=>[g,g.querySelector('.bubble-disc'),g.querySelector('.node-compact-label')]
       .map(el=>getComputedStyle(el).opacity)),['1','1','1']);
     assert.equal(await orb.locator('.bubble-reading').evaluate(el=>getComputedStyle(el).textDecorationLine),'none');
     assert(await orb.locator('.orb-soft-prune').isVisible());
   }
   const ten=p.locator('.landscape-bubble[data-run-id="#10"]');
   assert(await ten.locator('.orb-soft-face').isVisible());
   assert.equal(await ten.locator('.orb-soft-face [stroke-dasharray]').count(),0);
   assert.equal(await ten.locator('.bubble-reading').evaluate(el=>getComputedStyle(el).fontWeight),'300');
   await click('#skinPicker input[value="neon-glass"]');
   await p.keyboard.press('Escape');
 }
 }
 await click('#contractExpandBtn');await shot('drawer');
 await click('#cdHeadToggle');
 for(const mode of ['bullseye-spiral','bullseye-sectors','swimlane','landscape']){
 await click('#schemePickerTrigger');await click('[data-canvas-scheme="'+mode+'"]');await shot(mode);
 if(mode!=='swimlane'){
   const orb=p.locator('#scene .canvas-node[data-run-id="#9"]');
   await orb.focus();
   assert(await orb.evaluate(el=>el===document.activeElement));
   assert.equal(await orb.locator('.node-hover-detail,.bs-detail').getAttribute('opacity'),'1.000');
   await p.locator('#schemePickerTrigger').focus();
 }
 }
 await click('#scene .canvas-node[data-run-id="#11"]');await shot('inspect');
 assert(await p.locator('#inspectorPanel').isVisible());
 await click('#themeToggleBtn');
 await click('#skinPicker input[value="soft-gradient"]');
 await p.keyboard.press('Escape');
 assert(await p.locator('#inspectorPanel').isVisible());
 assert.equal(await p.locator('.landscape-bubble[data-run-id="#11"]').getAttribute('aria-pressed'),'true');
 await click('#themeToggleBtn');
 await click('#skinPicker input[value="neon-glass"]');
 await p.keyboard.press('Escape');
 const titleMetrics=()=>p.locator('.ed-title > span:first-child').evaluate(el=>{
  const {x,y,height}=el.getBoundingClientRect();
  const {fontSize,fontWeight}=getComputedStyle(el);
  return {x,y,height,fontSize,fontWeight};
 });
 const canvasTitle=await titleMetrics();
 assert.equal(canvasTitle.fontSize,'19px');
 for(const tab of ['Diff','Gate','Canvas']){
 await click('#viewBtn'+tab);await shot(tab);
 assert(await p.locator('#viewBtn'+tab+'.is-active').count());
 assert.deepEqual(await titleMetrics(),canvasTitle);
 assert.equal(await p.locator('#edFocalRow').isVisible(),tab==='Canvas');
 }
 const node=await p.locator('#scene .canvas-node').first().elementHandle();
 await click('#composerHeaderToggle');
 assert(await node.evaluate(el=>el.isConnected));
 await click('#composerHeaderToggle');
 await click('#themeToggleBtn');
 const appearance=()=>p.locator('html').evaluate(h=>[h.dataset.skin,h.dataset.theme]);
 const disc=p.locator('.landscape-bubble[data-run-id="#9"] .bubble-disc');
 const initialPosition=await disc.boundingBox();
 assert.deepEqual(await appearance(),['neon-glass','dark']);
 await click('#skinPicker input[value="soft-gradient"]');
 assert.deepEqual(await appearance(),['soft-gradient','dark']);
 assert.match(await disc.evaluate(el=>getComputedStyle(el).fill),/#orb-soft-blue/);
 assert.deepEqual(await disc.boundingBox(),initialPosition);
 assert(await node.evaluate(el=>el.isConnected));
 await click('#skinPicker input[value="light"]');
 assert.deepEqual(await appearance(),['soft-gradient','light']);
 await click('#skinPicker input[value="neon-glass"]');
 assert.deepEqual(await appearance(),['neon-glass','light']);
 const glassColors=()=>p.evaluate(()=>({
   face:document.querySelector('#ls-blue-0 stop:nth-child(2)').getAttribute('stop-color'),
   text:getComputedStyle(document.querySelector('.bubble-reading')).fill
 }));
 assert.deepEqual(await glassColors(),{face:'#e5ebff',text:'rgb(16, 30, 54)'});
 await click('#skinPicker input[value="dark"]');
 assert.deepEqual(await glassColors(),{face:'#060911',text:'rgb(255, 255, 255)'});
 await click('#skinPicker input[value="light"]');
 assert.deepEqual(await disc.boundingBox(),initialPosition);
 assert.match(await disc.evaluate(el=>getComputedStyle(el).fill),/#ls-blue-/);
 await p.keyboard.press('Escape');
 assert(!await p.locator('#skinPicker').isVisible());
 await shot('glass-light');
 await click('#viewBtnGate');
 await click('#viewBtnCanvas');
 await p.setViewportSize({width:width===1152?1440:1152,height:800});
 await p.clock.runFor(600);
 await click('#viewBtnGate');
 assert(await p.locator('#gatePareto').evaluate(svg=>svg.viewBox.baseVal.width===svg.clientWidth));
 await click('#viewBtnDiff');
 await p.goto(url+'?act=1');
 assert(await p.locator('#codexIntroStage').isVisible());
 console.log(width,errors);await p.close();
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();
