const assert=require('node:assert/strict');
async function assertScale(scope){
 const result=await scope.evaluate(host=>{
  const pair=[...host.querySelectorAll('.tensor-volume')].map(e=>{
   const rect=e.querySelector('.tensor-tile rect').getBoundingClientRect(),tile=e.querySelector('.tensor-tile').getBoundingClientRect(),svg=e.querySelector('.tensor-grid').getBoundingClientRect();
   return {side:e.dataset.side,shape:e.dataset.shape.split('×').map(Number),rows:+e.dataset.gridRows,cols:+e.dataset.gridCols,cellRows:+e.dataset.cellRows,cellCols:+e.dataset.cellCols,width:rect.width,height:rect.height,tileWidth:tile.width,tileHeight:tile.height,gridWidth:svg.width,gridHeight:svg.height};
  });
  const body=host.querySelector('.tensor-stage-body'),area=host.querySelector('.tensor-transform').getBoundingClientRect();
  const contained=[...host.querySelectorAll('.tensor-volume,.tensor-choreography')].every(e=>{const r=e.getBoundingClientRect();return r.left>=area.left-.5&&r.right<=area.right+.5;});
  return {pair,coordinate:host.querySelectorAll('.tensor-coordinate').length,overflow:body.scrollWidth-body.clientWidth,contained};
 });
 assert.equal(result.coordinate,0,'mapping footer must be absent');assert.ok(result.overflow<=1,'stage horizontal overflow');assert.ok(result.contained,'grids and controls fit');
 const a=result.pair.find(g=>g.side==='input'),b=result.pair.find(g=>g.side==='output');assert.ok(a&&b);
 for(const axis of ['Rows','Cols']){
  const index=axis==='Rows'?0:1,size=axis==='Rows'?'height':'width';
  if(a.shape[index]!==1&&b.shape[index]!==1){assert.equal(a['cell'+axis],b['cell'+axis]);assert.ok(Math.abs(a[size]-b[size])<=.5,`shared ${axis} pixel size`);}
  else if(a.shape[index]!==b.shape[index]){
   const vector=a.shape[index]===1?a:b,matrix=a.shape[index]===1?b:a;
   assert.equal(vector['cell'+axis],1);assert.equal(matrix['cell'+axis],axis==='Rows'?16:matrix.cellCols);
   assert.ok(vector[size]<matrix[size]*.2,'singleton axis stays thin');
   assert.ok(Math.abs(vector[size]/matrix[size]-vector['cell'+axis]/matrix['cell'+axis])<.001,'singleton ratio follows logical shape');
  }
 }
 for(const g of result.pair){assert.ok(Math.abs(g.width/g.cellCols-a.width/a.cellCols)<.01&&Math.abs(g.height/g.cellRows-a.height/a.cellRows)<.01,'all operands share the same logical ruler');assert.ok(Math.abs(g.tileWidth-g.width)<.5&&Math.abs(g.tileHeight-g.height)<.5,'hidden vector text does not enlarge cell');assert.equal(g.rows*g.cellRows,g.shape[0]);assert.equal(g.cols*g.cellCols,g.shape[1]);}
 return [a,b];
}
// Sequential multi-operand stage: audit bidirectional dependency mapping and real
// screen-space arcs instead of the removed simultaneous flying-tile animation.
async function assertCorrespondence(scope){
 const results=await scope.evaluate(host=>{
  const stage=host.matches('.csa-tensor-stage')?host:host.querySelector('.csa-tensor-stage');
  const tiles=[...stage.querySelectorAll('.tensor-tile')],inputs=tiles.filter(e=>e.dataset.side==='input'),outputs=tiles.filter(e=>e.dataset.side==='output');
  const key=e=>e.dataset.side+':'+e.dataset.operand+':'+e.dataset.tensorTile;
  const inverse=new Map(inputs.map(e=>[key(e),new Set()])),errors=[];
  const hover=e=>e.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
  for(const output of outputs){
   hover(output);
   const refs=inputs.filter(e=>e.classList.contains('is-corresponding'));
   if(!refs.length)errors.push('output without dependencies');
   refs.forEach(e=>inverse.get(key(e)).add(key(output)));
   const arcs=[...stage.querySelectorAll('[data-tensor-hover] path')];
   const sources=[...new Set(refs.map(e=>e.closest('.tensor-input-tile')||e))];
   if(arcs.length!==sources.length)errors.push('dependency arc count mismatch');
   for(const [index,p] of arcs.entries()){
    const d=p.getAttribute('d'),nums=d.match(/-?\d+(?:\.\d+)?/g).map(Number),area=stage.querySelector('.tensor-transform').getBoundingClientRect(),source=sources[index],a=(source.querySelector('.tensor-input-tile-frame')||source).getBoundingClientRect(),b=output.getBoundingClientRect();
    const expected=[a.x+(source.classList.contains('tensor-input-tile')?a.width:a.width/2)-area.x,a.y+a.height/2-area.y,b.x+b.width/2-area.x,b.y+b.height/2-area.y];
    if([nums[0],nums[1],nums[4],nums[5]].some((v,i)=>Math.abs(v-expected[i])>.1))errors.push('dependency arc endpoints mismatch');
    if(!/^M[-\d.]+ [-\d.]+ Q[-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+$/.test(d)||/NaN|undefined/.test(d))errors.push('invalid screen-space path');
   }
  }
  for(const input of inputs){
   hover(input);
   const actual=outputs.filter(e=>e.classList.contains('is-corresponding')).map(key).sort();
   const siblings=input.closest('.tensor-input-tile')?.querySelectorAll('.tensor-tile')||[input],expected=[...new Set([...siblings].flatMap(e=>[...inverse.get(key(e))]))].sort();
   if(JSON.stringify(actual)!==JSON.stringify(expected))errors.push('inverse dependency mismatch');
  }
  for(const t of tiles)if(t.hasAttribute('title')||t.querySelector('title')||!t.getAttribute('aria-label'))errors.push('native or missing tooltip');
  const slider=stage.querySelector('[data-tensor-progress]');
  for(const progress of [0,50.25,100]){
   slider.value=progress;slider.dispatchEvent(new Event('input',{bubbles:true}));
   const complete=outputs.filter(e=>e.classList.contains('is-complete')).length,current=outputs.filter(e=>e.classList.contains('is-current')).length;
   if(complete!==Math.floor(progress/100*outputs.length))errors.push('sequential completion mismatch');
   if(current!==(progress===100?0:1))errors.push('sequential current output mismatch');
   if(progress===50.25&&!stage.querySelector('[data-tensor-arcs] path'))errors.push('missing sequential source arc');
   if(stage.querySelector('.tensor-progress-label').textContent!==Math.round(progress)+'%')errors.push('progress label mismatch');
  }
  return {errors,outputs:outputs.length};
 });
 assert.ok(results.outputs>0);assert.deepEqual(results.errors,[]);
 await scope.locator('.tensor-tile[data-side="output"]').last().hover();
}
async function assertTiling(scope,{counts,visible=false}={}){
 const metrics=await scope.evaluate(host=>{
  const volumes=[...host.querySelectorAll('.tensor-volume[data-side="input"]')],area=host.querySelector('.tensor-stage-body').getBoundingClientRect();
  return volumes.map(v=>{const frames=[...v.querySelectorAll('.tensor-input-tile-frame')].map(e=>e.getBoundingClientRect()),r=v.getBoundingClientRect();const cols=+v.dataset.gridCols,blocks=[...v.querySelectorAll('.tensor-input-tile')].map(t=>{const ids=[...t.querySelectorAll('.tensor-tile')].map(e=>+e.dataset.tensorTile);return {rows:new Set(ids.map(i=>Math.floor(i/cols))).size,cols:new Set(ids.map(i=>i%cols)).size,cells:ids.length};});return {shape:v.dataset.shape,cols,blocks,count:frames.length,outer:v.querySelectorAll('.tensor-matrix-frame').length,cells:v.querySelectorAll('.tensor-tile').length,gaps:frames.slice(1).map((r,i)=>Math.max(r.top-frames[i].bottom,r.left-frames[i].right)),visible:r.top>=area.top-.5&&r.bottom<=area.bottom+.5};});
 });
 if(counts)assert.deepEqual(metrics.map(m=>m.count),counts);
 for(const m of metrics){if(m.count){assert.equal(m.outer,1);assert.ok(m.gaps.every(g=>g>0),'visible tile gaps');const rows=m.count===8?8:m.shape.startsWith('128')?4:m.shape.startsWith('64')?2:1,cols=m.count===8?1:m.cols;assert.ok(m.blocks.every(b=>b.rows===rows&&b.cols===cols&&b.cells===rows*cols),'tile follows its real logical axis and range');}if(visible)assert.ok(m.visible,'all input rows fit vertically');}
 assert.equal(await scope.locator('.tensor-tile[title],.tensor-tile title').count(),0);
 return metrics;
}
module.exports={assertScale,assertCorrespondence,assertTiling};
