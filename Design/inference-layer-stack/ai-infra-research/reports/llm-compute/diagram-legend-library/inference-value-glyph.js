/* Tensor role glyph: dataTiles copied from AI Infra training report P02.
 * Source: reports/llm-compute/training-parallel-communication-v1.html
 * Formal library variant: system-value / data-1 (数据角色).
 * Uses the host role palette; texture does not encode element count. */
(function(root){
'use strict';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dataTiles(x,y,w,h,color){
 const pad=4,gap=1.2,rows=4,cell=(h-2*pad-(rows-1)*gap)/rows;
 const cols=Math.max(1,Math.round((w-2*pad+gap)/(cell+gap)));
 const cw=(w-2*pad-(cols-1)*gap)/cols;let tiles='';
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)tiles+=`<rect class="data-tile" x="${x+pad+c*(cw+gap)}" y="${y+pad+r*(cell+gap)}" width="${cw}" height="${cell}" fill="${color}"/>`;
 return `<g pointer-events="none">${tiles}</g>`;
}
function render({id,label,metadata='',color,width=280,height}){
 const w=width,h=height??(metadata?64:56);
 // Four rows of square cells; the texture remains independent of tensor shape.
 const fit=(value,size)=>Math.min(size,(w-24)/Math.max(1,[...String(value)].reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.56),0)));
 const text=(value,y,size)=>`<text x="${w/2}" y="${y}" text-anchor="middle" fill="${color}" style="font-size:${size===15 ? `var(--compute-graph-label-size, ${fit(value,size)}px)` : fit(value,size)+'px'};paint-order:stroke;stroke:#131313;stroke-width:2px;stroke-linejoin:round">${esc(value)}</text>`;
 return `<svg class="ai-role-tensor" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc([label,metadata].filter(Boolean).join(' · '))}"><g data-object="${esc(id)}"><rect class="ai-role-outline" x="0" y="0" width="${w}" height="${h}" rx="6" fill="#131313" stroke="${color}" stroke-width="1.2"/>${dataTiles(0,0,w,h,color)}${text(label,metadata?29:h/2+5,15)}${metadata?text(metadata,46,12):''}</g></svg>`;
}
function el(tag,attrs,text){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
 if(text!==undefined)node.textContent=text;
 return node;
}
function appendCacheGlyph(parent,x,y,width,height,label,endInset){
 parent.append(el('rect',{x,y,width,height,rx:6,class:'cache-body'}));
 const rows=2;
 const rowPitch=(height-8)/rows;
 const usableWidth=Math.max(1,width-8-endInset);
 const columns=Math.max(1,Math.round(usableWidth/rowPitch));
 const pitch=usableWidth/columns;
 const radius=Math.min(pitch,rowPitch)*.36;
 for(let row=0;row<rows;row++){
  for(let col=0;col<columns;col++){
   parent.append(el('circle',{cx:x+4+(col+.5)*pitch,cy:y+4+rowPitch*(row+.5),r:radius,class:'cache-dot'}));
  }
 }
 parent.append(el('text',{x:x+width/2,y:y+height/2,'text-anchor':'middle',
  'dominant-baseline':'middle','font-size':width<80?14:'var(--compute-graph-label-size, 16px)',class:'cache-label'},label));
}
// Shapes in the architecture graph are part of the centered label, as in the layer stack.
function append(parent,{variant,id,x=0,y=0,width=330,height=56,label,endInset=0,color='#8BD7FC'}){
 const group=el('g',{'data-inference-value':variant,'data-object':id});
 if(variant==='kv-cache'){
  appendCacheGlyph(group,x,y,width,height,label,endInset);
 }else if(variant==='tensor'){
  group.style.setProperty('--data-role',color);
  const host=el('svg',{x,y,width,height,viewBox:`0 0 ${width} ${height}`,overflow:'visible'});
  host.innerHTML=render({id,label,color,width,height});
  group.append(host);
 }else{
  throw new TypeError('Unknown inference value variant: '+variant);
 }
 parent.append(group);
 return group;
}
root.PtoInferenceValueGlyph=Object.freeze({render,append});
})(window);
