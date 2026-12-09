const assert=require('node:assert/strict');
async function assertScale(scope){
 const result=await scope.evaluate(host=>{
  const pair=[...host.querySelectorAll('.tensor-volume')].map(e=>{
   const rect=e.querySelector('.tensor-tile rect').getBoundingClientRect(),tile=e.querySelector('.tensor-tile').getBoundingClientRect(),svg=e.querySelector('.tensor-grid').getBoundingClientRect();
   return {shape:e.dataset.shape.split('×').map(Number),rows:+e.dataset.gridRows,cols:+e.dataset.gridCols,cellRows:+e.dataset.cellRows,cellCols:+e.dataset.cellCols,width:rect.width,height:rect.height,tileWidth:tile.width,tileHeight:tile.height,gridWidth:svg.width,gridHeight:svg.height};
  });
  const body=host.querySelector('.tensor-stage-body'),area=host.querySelector('.tensor-transform').getBoundingClientRect();
  const contained=[...host.querySelectorAll('.tensor-volume,.tensor-choreography')].every(e=>{const r=e.getBoundingClientRect();return r.left>=area.left-.5&&r.right<=area.right+.5;});
  return {pair,coordinate:host.querySelectorAll('.tensor-coordinate').length,overflow:body.scrollWidth-body.clientWidth,contained};
 });
 assert.equal(result.coordinate,0,'mapping footer must be absent');assert.ok(result.overflow<=1,'stage horizontal overflow');assert.ok(result.contained,'grids and controls fit');
 const [a,b]=result.pair;assert.ok(a&&b);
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
 for(const g of result.pair){assert.ok(Math.abs(g.tileWidth-g.width)<.5&&Math.abs(g.tileHeight-g.height)<.5,'hidden vector text does not enlarge cell');assert.equal(g.rows*g.cellRows,g.shape[0]);assert.equal(g.cols*g.cellCols,g.shape[1]);}
 return result.pair;
}
async function assertCorrespondence(scope){
 const results=await scope.evaluate(host=>{
  const stage=host.matches('.csa-tensor-stage')?host:host.querySelector('.csa-tensor-stage');
  const flights=[...stage.querySelectorAll('[data-flight-tile]')].map(e=>[+e.dataset.flightTile,+e.dataset.flightOutput]);
  const tiles=[...stage.querySelectorAll('.tensor-tile')];
  const errors=[];
  for(const tile of tiles){
   const side=tile.dataset.side,index=+tile.dataset.tensorTile,other=side==='input'?'output':'input';
   tile.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
   const expected=[...new Set(flights.filter(pair=>pair[side==='input'?0:1]===index).map(pair=>pair[side==='input'?1:0]))].sort((a,b)=>a-b);
   const actual=tiles.filter(e=>e.dataset.side===other&&e.classList.contains('is-corresponding')).map(e=>+e.dataset.tensorTile).sort((a,b)=>a-b);
   if(JSON.stringify(expected)!==JSON.stringify(actual))errors.push(`${side}:${index} mapping mismatch`);
   const path=stage.querySelector('.tensor-correspondence path').getAttribute('d');
   if((path.match(/M/g)||[]).length!==expected.length||/NaN|undefined/.test(path))errors.push(`${side}:${index} invalid path`);
   if(!tile.querySelector('title')?.textContent)errors.push('missing tooltip');
  }
  const input=stage.querySelector('[data-tensor-progress]');
  for(const progress of [0,50,100]){
   input.value=progress;input.dispatchEvent(new Event('input',{bubbles:true}));
   const area=stage.querySelector('.tensor-transform').getBoundingClientRect();
   for(const e of stage.querySelectorAll('[data-flight-tile]')){
    const point=side=>{const index=side==='input'?e.dataset.flightTile:e.dataset.flightOutput,rect=stage.querySelector(`.tensor-tile[data-side="${side}"][data-tensor-tile="${index}"]`)?.getBoundingClientRect();return rect?{x:(rect.x+rect.width/2-area.x)/area.width*1000,y:(rect.y+rect.height/2-area.y)/area.height*220}:null;};
    const a=point('input'),b=point('output'),t=progress/100;
    if(!a||!b||Math.abs(+e.getAttribute('x')+9-(a.x+(b.x-a.x)*t))>.01||Math.abs(+e.getAttribute('y')+5-(a.y+(b.y-a.y)*t))>.01)errors.push('flight endpoint or midpoint mismatch');
   }
   if(progress===50&&stage.querySelector('[data-tensor-flight]').style.opacity!=='1')errors.push('flight hidden during animation');
  }
  return {errors,flights:flights.length};
 });
 assert.ok(results.flights>0);assert.deepEqual(results.errors,[]);
 // Real pointer targeting also reaches very thin singleton cells.
 await scope.locator('.tensor-tile[data-side="output"]').last().hover();
}
module.exports={assertScale,assertCorrespondence};
