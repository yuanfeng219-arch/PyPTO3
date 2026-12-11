const assert=require('node:assert/strict');
const path=require('node:path');
async function focusGeometry(host){
 return host.evaluate(h=>{
  const scene=h.querySelector('[data-csa-ig-scene]'),viewport=h.querySelector('.viz2-instance-viewport').getBoundingClientRect(),m=new DOMMatrix(getComputedStyle(scene).transform);
  const ids=JSON.parse(scene.dataset.focusContext||'[]');
  const nodes=[...h.querySelectorAll('[data-csa-ig-node]')].map(n=>{const r=n.getBoundingClientRect(),text=n.querySelector('text,b');return {id:n.dataset.csaIgNode,symbol:n.dataset.canonicalSymbol,selected:n.getAttribute('aria-pressed')==='true',core:ids.includes(n.dataset.csaIgNode),related:n.classList.contains('is-related'),opacity:Number(getComputedStyle(n).opacity),visible:r.left>=viewport.left-1&&r.right<=viewport.right+1&&r.top>=viewport.top+1&&r.bottom<=viewport.bottom-1,rect:r.toJSON(),font:text?parseFloat(getComputedStyle(text).fontSize)*m.a:0};});
  return {scale:m.a,percent:h.querySelector('[data-csa-ig-scale]').textContent,viewport:viewport.toJSON(),nodes:nodes.filter(n=>n.core||n.selected),related:nodes.filter(n=>n.related).map(n=>({symbol:n.symbol,visible:n.visible})),tx:m.e,ty:m.f};
 });
}
async function assertFocus(host,expected=[]){
 const g=await focusGeometry(host);
 assert.ok(g.scale>=.80&&g.scale<=1.15,`readable focus scale: ${g.scale}`);
 assert.equal(g.percent,`${Math.round(g.scale*100)}%`);
 assert.ok(g.nodes.some(n=>n.selected),'selection retained');
 assert.ok(g.nodes.length>=2,'nearest context retained');
 assert.ok(g.nodes.every(n=>n.visible),`context clipped: ${JSON.stringify(g)}`);
 assert.ok(g.nodes.every(n=>n.related&&n.opacity>=.99),'focused context highlighted at full opacity');
 for(const symbol of expected)assert.ok(g.nodes.some(n=>n.symbol===symbol),`nearest context includes ${symbol}`);
 assert.ok(g.nodes.every(n=>n.font>=9),'rendered node labels remain readable');
 return g;
}
async function assertFit(host){
 const g=await host.evaluate(h=>{const v=h.querySelector('.viz2-instance-viewport').getBoundingClientRect(),s=h.querySelector('[data-csa-ig-scene]'),r=s.getBoundingClientRect(),m=new DOMMatrix(getComputedStyle(s).transform);return {scale:m.a,visible:r.left>=v.left-1&&r.right<=v.right+1&&r.top>=v.top-1&&r.bottom<=v.bottom+1,focus:s.classList.contains('has-focus'),stage:!h.querySelector('.csa-tensor-stage').hidden};});
 assert.ok(g.visible,'closed stage fits entire graph');assert.equal(g.focus,false);assert.equal(g.stage,false);return g;
}
async function exerciseFocus(p,{width,embedded,out}){
 const settle=()=>p.waitForTimeout(850),host=p.locator('.csa-canonical-template-host'),results=[];
 const choose=async(symbol,expected)=>{await host.locator(`[data-canonical-symbol="${symbol}"]`).evaluate(e=>e.click());await p.mouse.move(width-2,2);await settle();const g=await assertFocus(host,expected);results.push({symbol,...g});return g;};
 const first=await choose('ori_kv_flat',['ori_kv_flat','Window KV Read','qk_kv']);
 if(width===1440)await p.screenshot({path:path.join(out,embedded?'focus-embed-1440.png':'focus-structure-kv-1440.png')});
 await host.locator('[data-csa-ig-zoom="out"]').click();await settle();let manual=await focusGeometry(host);assert.ok(manual.scale<first.scale);await p.waitForTimeout(450);assert.equal((await focusGeometry(host)).scale,manual.scale,'manual zoom not stolen');
 await host.locator('[data-csa-ig-fit]').click();await settle();manual=await focusGeometry(host);assert.ok(manual.scale<.8,'manual fit wins while stage remains open');await p.waitForTimeout(450);assert.equal((await focusGeometry(host)).scale,manual.scale);
 await host.locator('[data-csa-ig-zoom="in"]').click();await settle();const plus=await focusGeometry(host);assert.ok(plus.scale>manual.scale,'plus takes effect');
 const upper=await host.locator('.viz2-instance-viewport').boundingBox();
 await p.mouse.move(upper.x+8,upper.y+8);await p.mouse.wheel(0,-110);await settle();const wheel=await focusGeometry(host);assert.ok(wheel.scale>plus.scale,'wheel takes effect');
 await p.mouse.move(upper.x+8,upper.y+8);await p.mouse.down();await p.mouse.move(upper.x+68,upper.y+38,{steps:5});await p.mouse.up();await settle();const pan=await focusGeometry(host);assert.ok(Math.abs(pan.tx-wheel.tx-60)<1&&Math.abs(pan.ty-wheel.ty-30)<1,'drag pans without auto recenter');await p.waitForTimeout(400);assert.equal((await focusGeometry(host)).tx,pan.tx);
 await choose('Window KV Read',['ori_kv_flat','Window KV Read','qk_kv']);
 const qk=await choose('qk_scores',['Scale + Bias','qk_scores','Row Max']);assert.ok(Math.abs(qk.ty-first.ty)>200,'camera follows middle node');
 if(width===1440&&!embedded)await p.screenshot({path:path.join(out,'focus-structure-qk-1440.png')});
 await choose('QK Matmul',['QK Matmul','qk_raw']);
 await choose('q_flat',['q_flat','Q Tile Slice']);
 await choose('PV Matmul',['PV Matmul','qk_oi']);
 await choose('sparse_blk_oi',['H_TILE Partial Store','sparse_blk_oi']);
 // Resize recalculates the selected context, then restores the original viewport.
 const h=width===1440?900:800;await p.setViewportSize({width:width-80,height:h-40});await settle();await assertFocus(host);await p.setViewportSize({width,height:h});await settle();await assertFocus(host);
 await host.locator('[data-tensor-close]').click();await settle();results.push({closed:await assertFit(host)});
 if(width===1440&&!embedded)await p.screenshot({path:path.join(out,'focus-structure-closed-1440.png')});
 // The SB1 default must not discard an explicitly selected Window branch.
 await choose('Window KV Read',['Window KV Read','ori_kv_flat','qk_kv']);
 await p.locator('[data-csa-graph-scale="instances"]').click();await settle();
 await assertFocus(p.locator('.csa-graph-instance-host'),['Window KV Read','ori_kv_flat','qk_kv']);
 await p.locator('[data-csa-graph-scale="structure"]').click();await settle();await assertFocus(host,['Window KV Read']);
 // Selection survives the Structure / Instance boundary and both instance layouts.
 await choose('QK Matmul',['QK Matmul','qk_raw']);
 await p.locator('[data-csa-graph-scale="instances"]').click();await settle();
 const inst=p.locator('.csa-graph-instance-host');results.push({instanceFlow:await assertFocus(inst,['QK Matmul','qk_raw'])});
 await inst.locator('[data-canonical-symbol="qk_kv"]').evaluate(e=>e.click());await settle();results.push({instanceClick:await assertFocus(inst,['qk_kv'])});
 await inst.locator('[data-canonical-symbol="QK Matmul"]').first().evaluate(e=>e.click());await settle();await assertFocus(inst);
 if(width===1440&&!embedded)await p.screenshot({path:path.join(out,'focus-instance-1440.png')});
 await inst.locator('[data-canonical-symbol="QK Matmul"]').last().evaluate(e=>e.click());await settle();await assertFocus(inst);
 await inst.locator('[data-csa-memory="tiers"]').click();await settle();results.push({instanceTiers:await assertFocus(inst)});
 await inst.locator('[data-canonical-symbol="qk_scores"]').first().evaluate(e=>e.click());await settle();results.push({instanceSwitch:await assertFocus(inst)});
 await p.locator('[data-csa-graph-scale="structure"]').click();await settle();await assertFocus(host,['qk_scores']);
 const viewport=await host.locator('.viz2-instance-viewport').boundingBox();await p.mouse.click(viewport.x+3,viewport.y+3);await settle();await assertFit(host);
 return results;
}
module.exports={assertFocus,assertFit,focusGeometry,exerciseFocus};
