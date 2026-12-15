import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function render(redesign, checkStory, checkLayout) {
  const window = {PtoCsaCanonicalQk: {nodes: []}};
  const run = path => runInNewContext(readFileSync(new URL(path, import.meta.url), 'utf8'), {window, globalThis: window});
  run('../../../PyPTO-Compute-Explorer-UI/assets/ai-infra/visual-system.js');
  if (redesign) {
    run('../glyphs/op-icons.js');
    run('../glyphs/op-glyph.js');
    run('../glyphs/tensor-role-glyph.js');
    run('../src/views/compute-graph.js');
    checkStory?.(window.PtoStoryGraph, window.VisualSystem.tokens.role);
  } else {
    run('../../../PyPTO-Compute-Explorer-UI/assets/ai-infra/op-icons.js');
    run('../../../PyPTO-Compute-Explorer-UI/assets/ai-infra/tensor-role-glyph.js');
  }
  run('../../../PyPTO-Compute-Explorer-UI/js/csa-structure-graph.js');
  const scene = window.PtoCsaStructureGraph;
  const operations = new Set(['window','selected','q-view','qk','score','row-max','exp','row-sum','cast','pv','partial-write','invalid-block']);
  const nodes = Object.keys(scene.positions).map(symbol => ({
    symbol, role: operations.has(symbol) ? 'operation' : 'activation',
    hb: symbol.startsWith('qk-') && !['qk-kv','qk-oi-zero'].includes(symbol)
      || operations.has(symbol) && !['window','selected','invalid-block'].includes(symbol) ? 0 : null,
  }));
  for (const node of nodes) {
    node.id = node.title = node.symbol;
    window.PtoCsaCanonicalQk.nodes.push(node);
  }
  const graph = scene.layout({nodes, edges: []});
  checkLayout?.(graph, scene);
  return scene.render(graph);
}

test('story fills step equally on top and left, enclosing the last repeated OP and sparse_bias', () => {
  let first, last;
  const svg = render(true, null, graph => {
    first = graph.nodes.find(n => n.symbol === 'q-view');
    last = graph.nodes.find(n => n.symbol === 'partial-write');
  });
  const layers = [...svg.matchAll(/<rect data-structure-loop-layer="\d" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"[^>]+>/g)];
  assert.equal(layers.length, 4);
  for (const [i, [markup, x, y, width, height]] of layers.entries()) {
    assert.match(markup, /stroke="none"/);
    assert.ok(markup.includes(`data-structure-loop-layer="${i}"`));
    assert.match(markup, i ? /fill="#fff" fill-opacity="\.05"/ : /fill="#000" fill-opacity="1"/);
    assert.equal(+x, 2 + 6*i);
    assert.equal(+y, first.y - 26 - (3-i)*6);
    assert.equal(+x + +width, 1200);
    assert.equal(+y + +height, last.y + last.h + 21 + 6);
  }
  assert.match(svg, /data-op-surface="capsule"/);
  assert.match(svg, /data-tensor-variant="tensor"/);
});

test('Structure spaces node surfaces evenly and routes branches above the badges', () => {
  render(true, null, (graph, scene) => {
    const byId = Object.fromEntries(graph.nodes.map(n => [n.symbol, n]));
    for (const chain of [
      ['qk','qk-raw','score','qk-scores'],
      ['qk-scores','row-max','qk-mi'],
      ['exp','qk-exp','cast','qk-exp-bf16','pv','qk-oi','partial-write'],
      ['qk-exp','row-sum','qk-li'],
    ]) {
      for (let i=1; i<chain.length; i++) {
        const a = byId[chain[i-1]], b = byId[chain[i]];
        assert.equal(b.y - a.y - a.h, 48, b.symbol);
      }
    }
    const from = byId['qk-exp'], to = byId['row-sum'];
    assert(scene.route({from, to}, 0).includes(`Q665 ${to.y-32} `));
    assert.equal(graph.height, byId['sparse-blk-oi'].y + 64 + 32);
  });
});

test('tensor tiles and surface use the role palette for intermediates and row reductions', () => {
  render(true, (story, palette) => {
    const groups = {
      activation: ['qk-raw', 'qk-scores', 'qk-exp', 'qk-oi', 'sparse-blk-oi'],
      aggregate: ['qk-mi', 'qk-li', 'sparse-blk-mi', 'sparse-blk-li'],
    };
    for (const [role, ids] of Object.entries(groups)) {
      for (const symbol of ids) {
        const node = {symbol, title: symbol.replaceAll('-', '_'), w: 260, h: 64};
        const svg = story.glyph(node, null, role === 'aggregate' ? '[32, 1] · FP32' : '[32, 128] · FP32');
        const tiles = svg.match(/<rect class="data-tile"[^>]+>/g);
        assert(tiles?.every(tile => tile.includes(`fill="${palette[role]}"`)), symbol);
        assert(svg.includes(`fill="${palette[role]}" fill-opacity=".75" stroke="${palette[role]}"`), symbol);
        assert.match(svg, /font-weight:600;font-size:15px/);
        assert.match(svg, /font-weight:600;font-size:12px/);
      }
    }
  });
});

test('Explorer without the story presentation retains its original outline', () => {
  const html = render(false, null, graph => {
    assert.equal(graph.height, 1490);
    assert.equal(graph.nodes.find(n => n.symbol === 'cast').y, 970);
  });
  assert.match(html, /fill="none" stroke="#b6bbc5"/);
});

test('precision overview uses logical tile shapes, including clipped edge tiles', () => {
  const source = readFileSync(new URL('../../../PyPTO-Compute-Explorer-UI/js/csa-tensor-dump.js', import.meta.url), 'utf8');
  function renderTiles(storyUi, rows, cols) {
    const window = {document: {documentElement: {dataset: {storyUi}}}};
    runInNewContext(source, {window});
    const controller = window.PtoCsaTensorDump.controller({addEventListener() {}});
    const values = new Array(rows * cols).fill(1);
    return controller.render({shape: [rows, cols], precision: {}, values, golden: values});
  }
  const ratios = (rows, cols) => [...renderTiles('v2-redesign', rows, cols)
    .matchAll(/aspect-ratio:(\d+ \/ \d+)/g)].map(match => match[1]);
  assert.deepEqual(ratios(32, 128), Array(16).fill('16 / 16'));
  assert.deepEqual(ratios(32, 512), Array(16).fill('64 / 16'));
  assert.deepEqual(ratios(32, 1), ['1 / 16', '1 / 16']);
  assert.deepEqual(ratios(19, 20), ['16 / 16', '4 / 16', '16 / 3', '4 / 3']);
  assert.match(renderTiles('v2-redesign', 19, 20), /grid-template-columns:16fr 4fr/);
  assert.doesNotMatch(renderTiles(undefined, 32, 128), /aspect-ratio|--tensor-cols/);
});

test('row broadcast uses the activation glyph and connects both sources to a single output', () => {
  render(true, story => {
    const html=story.broadcast({op:'Exponential', hb:0, sb:0, cell:35, unitCols:16,
      inputs:'scores', outputs:'result', controls:'play', links:'links'});
    assert.match(html, /data-op-category="activation"/);
    assert.match(html, /data-op-surface="capsule"/);
    assert(html.indexOf('result') < html.indexOf('play'));
    assert.doesNotMatch(html,/broadcast-figure|broadcast-transport|映射进度/);
    const button={getAttribute(){return this.label;},setAttribute(_,value){this.label=value;}};
    for(const action of ['播放','暂停','重播']){
      story.playbackIcon(button,action);
      assert.equal(button.label,action);
      assert.match(button.innerHTML,/^<svg /);
    }
    const box = rect => ({getBoundingClientRect: () => rect});
    const cell = (left,top,bottom,row) => ({
      querySelector: () => box({left:left+1,right:left+39,width:38,top:top+40*row+1,bottom:top+40*row+39}),
      closest: selector => selector==='svg'?box({top,bottom}):null
    });
    const elements={
      '.story-broadcast':box({left:0,top:0}),
      '.broadcast-op':box({left:118,width:164,top:160,bottom:200}),
      scores:cell(20,40,120,1), max:cell(340,40,120,1), output:cell(80,240,320,0)
    };
    const stage={querySelector:key=>elements[key]};
    const pairs=['scores','max'].map((id,operand)=>({
      a:{side:'input',id,operand}, b:{side:'output',id:'output',operand:0}
    }));
    const paths=story.broadcastPaths(stage,pairs,p=>p.id,1);
    assert.equal(paths.match(/<path /g).length,3);
    assert.match(paths,/M40 119V[\d.]+H168V160/);
    assert.match(paths,/M360 119V[\d.]+H232V160/);
    assert.match(paths,/M200 200V220H100V241/);
    elements.output=cell(80,240,320,1);
    const second=story.broadcastPaths(stage,pairs,p=>p.id,1);
    assert.match(second,/M200 200V220H120V280H100V281/);
  });
});

test('metric changes recolor the graph dump without changing selection, failures or value limits', () => {
  const window={document:{documentElement:{dataset:{storyUi:'v2-redesign'}}}};
  runInNewContext(readFileSync(new URL('../../../PyPTO-Compute-Explorer-UI/js/csa-tensor-dump.js',import.meta.url),'utf8'),{window});
  const payload={shape:[1,3],precision:{},values:[2,11,20],golden:[1,10,20],atol:.1,rtol:.01};
  const clicks=[];
  let html;
  const draw=()=>html=view.render(payload);
  const view=window.PtoCsaTensorDump.controller({addEventListener(name,fn){if(name==='click')clicks.push(fn);}},draw);
  const change=mode=>{
    const button={dataset:{precisionMode:mode},closest(){return null;}};
    for(const handler of clicks)handler({target:{closest:sel=>sel==='button'?button:null}});
    assert.match(html,/1×3 · 选中 \[0, 0\]/);
    assert.match(html,/1 \/ 2/);
    return Array.from(html.matchAll(/--el-fill:([^"]+)/g),m=>m[1]);
  };
  draw();
  const ratio=change('ratio');
  assert.match(html,/9.091×tol/);
  const abs=change('abs');
  assert.notDeepEqual(abs,ratio);
  assert.equal(abs[0],abs[1]);
  assert.doesNotMatch(html,/class="precision-scale-bar".*?<em style=/);
  const rel=change('rel');
  assert.notEqual(rel[0],rel[1]);
  assert.match(html,/最大相对差 100%/);
  const actual=change('actual');
  const golden=change('golden');
  assert.equal(actual[2],golden[2]);
  assert.deepEqual(change('ratio'),ratio);
});

test('matrix, reduction and cast use the same controls and their own OP categories', () => {
  render(true, story=>{
    for (const [key,op,category] of [['pv','PV Matmul','matmul'],['row-sum','Row Sum','reduce'],['cast','BF16 Cast','reshape']]){
      const html=story.broadcast({key,op,hb:0,sb:0,cell:40,unitCols:key==='pv'?64:16,inputs:'inputs',outputs:'outputs',controls:'controls',links:'links'});
      assert(html.includes(`data-op-category="${category}"`));
      assert(html.indexOf('outputs')<html.indexOf('controls'));
      if(key==='pv')assert(html.includes('16×64 · 40×10 px'));
    }
    assert.equal(story.supportsTransform('handshake'),false);
    assert.match(story.zoomDock(),/data-csa-ig-fit/);
  });
});
