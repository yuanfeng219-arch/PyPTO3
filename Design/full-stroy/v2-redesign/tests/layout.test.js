import test from 'node:test';
import assert from 'node:assert/strict';
import {computeSwimlane} from '../src/layouts/swimlane.js';
import {computeDialFrame} from '../src/layouts/bullseye.js';
import {createState} from '../src/core/state.js';

test('single round stays centred and later rounds reach both ends', () => {
  const input = {w:1440,h:900,lanes:[],runs:[{round:0}]};
  const first = computeSwimlane(input);
  assert.equal(first.x(0),(first.left+first.right)/2);
  const next = computeSwimlane({...input,runs:[...input.runs,{round:8}]});
  assert.equal(next.x(0),next.left);
  assert.equal(next.x(8),next.right);
});
test('decision sheets overlay the same dial frame in every act', () => {
  const frame = act => computeDialFrame({w:1440,h:900,gateBottom:120,dockTop:760,act});
  assert.equal(frame(2).bottomSafe,744);
  assert.deepEqual(frame(2),frame(4));
});
test('contract draft and story decisions are isolated', () => {
  const a=createState({}), b=createState({});
  a.contractDraft.certainty.test=true;
  a.story.gate.viewed=true;
  assert.equal(a.contract.certainty.test,undefined);
  assert.equal(b.story.gate.viewed,false);
});

import {computeLandscapeLayout} from '../src/layouts/landscape.js';

test('compact landscape leaves room between parallel runs and for the branch labels', () => {
  const runs=[0,1,1,2,2,3,3,4,5,6,7,8].map((round,i)=>({id:'#'+[0,1,2,3,4,7,5,6,8,9,10,11][i],round}));
  for(const width of [640,768,900,1024]){
    const b={left:76,right:width-144,top:190,bottom:553};
    const {positions}=computeLandscapeLayout({runs,b,h:975,metric:'latency',targetUs:220,
      measure:()=>400,landscapeRadius:r=>24+3*r.round});
    let edge=b.left;
    for(const run of runs){
      const {cx,r}=positions[run.id];
      assert(cx-r>=edge && cx+r<=b.right);
      edge=cx+r+4;
    }
  }
});

test('latency zoom keeps the target band small and passing centres above the line', () => {
  const b={left:118,right:1100,top:212,bottom:538};
  const runs=[{id:'#0',round:0,us:482},{id:'#10',round:7,us:206.1},{id:'#11',round:8,us:214}];
  const input={b,runs,h:800,metric:'latency',measure:r=>r.us,landscapeRadius:()=>60};
  const {y,positions}=computeLandscapeLayout({...input,targetUs:220});
  assert((y(220)-b.top)/(b.bottom-b.top)<0.18);
  for(const r of runs) assert.equal(positions[r.id].cy,y(r.us));
  assert(positions['#11'].cy<y(220));
  const lower=computeLandscapeLayout({...input,targetUs:160});
  assert(lower.y(160)>b.top);
});

import {lineageCurves,pointOnLineage} from '../src/layouts/lineage.js';

test('lineages pass through centers and share a tangent across uneven rounds',()=>{
  const nodes={a:{curCx:0,curCy:100},b:{curCx:40,curCy:60},c:{curCx:160,curCy:30},d:{curCx:130,curCy:95}};
  const edges=[{from:'a',to:'b'},{from:'b',to:'c',primary:true},{from:'b',to:'d'}];
  const curves=lineageCurves(nodes,edges);
  assert.deepEqual(lineageCurves({},[]),[]);
  assert.deepEqual(pointOnLineage(curves[0],40),{x:40,y:60});
  for(const curve of curves.slice(1)){
    const {a,b,c}=curve.segments[0];
    assert.deepEqual(pointOnLineage(curve,a.x),{x:40,y:60});
    assert.deepEqual(pointOnLineage(curve,b.x),{x:b.x,y:b.y});
    assert.ok(Math.abs((c-a.y)/(b.x-a.x)-(60-curves[0].segments[0].e)/40)<1e-8);
  }
});

test('upper route clears #7 in one cubic and ignores the lower #5',()=>{
  const nodes={a:{curCx:0,curCy:100},b:{curCx:500,curCy:94},
    low:{curCx:380,curCy:270,baseR:60},obstacle:{curCx:190,curCy:140,baseR:55}};
  const route=bypass=>lineageCurves(nodes,[{from:'a',to:'b',above:true,bypass}])[0];
  const curve=route(['obstacle','low']);
  assert.equal(curve.segments.length,1);
  assert.equal(curve.d,route(['obstacle']).d);
  assert.ok(pointOnLineage(curve,190).y<=73.01);
});

test('lower branch bends around two siblings without a flat bridge',()=>{
  const nodes={a:{curCx:0,curCy:55},b:{curCx:360,curCy:0},
    first:{curCx:120,curCy:-12,baseR:44},second:{curCx:224,curCy:-18,baseR:52}};
  const [curve]=lineageCurves(nodes,[{from:'a',to:'b',above:false,bypass:['first','second']}]);
  assert.equal(curve.segments.length,1);
  for(const n of [nodes.first,nodes.second]){
    assert.ok(pointOnLineage(curve,n.curCx).y>=n.curCy+n.baseR+11.99);
  }
});

test('failed branch follows a single bend and samples its actual cubic',()=>{
  const nodes={a:{curCx:0,curCy:0},b:{curCx:400,curCy:100}};
  const [curve]=lineageCurves(nodes,[{from:'a',to:'b',failed:true}]);
  const {x1,x2,c,e}=curve.segments[0];
  const mid=pointOnLineage(curve,(3*x1+3*x2+400)/8);
  assert.ok(Math.abs(mid.y-(3*c+3*e+100)/8)<.01);
  assert.equal(pointOnLineage(curve,400).y,100);
});
