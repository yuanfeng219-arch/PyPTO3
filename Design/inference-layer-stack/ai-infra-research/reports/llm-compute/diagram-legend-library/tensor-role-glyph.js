/* Filled Tensor role glyph for AI Infra. Grid cells express role, independent of shape. */
(function(root){
'use strict';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=4,cell=12,gap=2,pitch=cell+gap;
function minHeight(rows){return 2*pad+rows*pitch-gap;}
function dataTiles(w,h,color,variant){
 const cols=Math.floor((w-2*pad+gap)/pitch);
 const rows=Math.floor((h-2*pad+gap)/pitch);
 const dx=cols>1?(w-2*pad-cell)/(cols-1):0;
 const dy=rows>1?(h-2*pad-cell)/(rows-1):0;
 const left=cols>1?pad:(w-cell)/2;
 const top=rows>1?pad:(h-cell)/2;
 let tiles='';
 for(let row=0;row<rows;row++){
  for(let col=0;col<cols;col++){
   if(variant==='kv-cache'){
    tiles+=`<circle cx="${left+col*dx+cell/2}" cy="${top+row*dy+cell/2}" r="${cell/2}" fill="${color}"/>`;
    continue;
   }
   tiles+=`<rect class="data-tile" x="${left+col*dx}" y="${top+row*dy}" width="${cell}" height="${cell}" fill="${color}"/>`;
  }
 }
 return `<g pointer-events="none">${tiles}</g>`;
}
function render({variant,id,label,metadata='',color,width=280,height=metadata?64:35}){
 if(variant!=='tensor'&&variant!=='kv-cache')throw new TypeError(`Unknown tensor glyph variant: ${variant}`);
 if(!id||typeof label!=='string'||!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)||![width,height].every(n=>Number.isFinite(n)&&n>=20)){
  throw new TypeError(`Invalid tensor glyph parameters for ${id}`);
 }
 const w=width,h=height;
 const fit=(value,size)=>Math.min(size,(w-24)/Math.max(1,[...String(value)].reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.56),0)));
 const text=(value,y,size)=>`<text x="${w/2}" y="${y}" text-anchor="middle" style="fill:#080b0b;font-weight:600;font-size:${fit(value,size)}px">${esc(value)}</text>`;
 return `<svg class="ai-role-tensor" data-tensor-variant="${variant}" style="--data-role:${color}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" width="${w}" height="${h}" role="img" aria-label="${esc([label,metadata].filter(Boolean).join(' · '))}"><g data-object="${esc(id)}"><rect class="ai-role-outline" x=".6" y=".6" width="${w-1.2}" height="${h-1.2}" rx="6" fill="${color}" fill-opacity=".75" stroke="${color}" stroke-width="1.2"/>${dataTiles(w,h,color,variant)}${text(label,metadata?h/2-3:h/2+5,15)}${metadata?text(metadata,h/2+14,12):''}</g></svg>`;
}
root.PtoTensorRoleGlyph=Object.freeze({render,minHeight});
})(typeof window==='undefined'?globalThis:window);
