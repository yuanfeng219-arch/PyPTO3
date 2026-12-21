// Steps mirror startEvolution. A direct Act link reconstructs earlier rounds.
const rounds = [
  [],
  [
    ['基线已完成', '初版 #0 在 [32, 4096] 上用了 482.0 μs。我会先比较不同的分块和内存复用方式。'],
    ['第一轮', '#1 用时 436.4 μs，#2 用时 452.0 μs。我会继续检查预取和舍入的影响。'],
    ['#4 没通过精度校验', '#3 已降到 398.0 μs。#4 比父版本 #2 快了 9.3%，但不能作为有效候选。', [['#2', '452.0 μs', '父版本'], ['#4', '410.0 μs', '精度失败']]]
  ],
  [
    ['第三轮', '我会检查三级预取能否在片上内存预算内完成编译。'],
    ['#5 在编译时被拦截', '三份得分块同时驻留，P36 分配地址时发现 UB 预算不够，没有生成设备耗时。', [['预计占用', '预算', '超出'], ['234 KB', '192 KB', '42 KB']]]
  ],
  [
    ['继续核内优化', '#7 用时 421.5 μs，没超过 #3。我会继续检查单核流水。'],
    ['第四轮', '#6 把偏置加法折进流水，耗时 394.6 μs。和 #3 的样本区间仍有重叠。'],
    ['第五轮', '#8 调整了分块参数，用时 396.2 μs，暂时没看到稳定收益。'],
    ['第六轮', '#9 调整预取距离后用时 393.1 μs。我正在对照各核组的执行时间。'],
    ['三轮微调都没有明显收益', '三轮均值相差不到 1.5%，样本区间重叠。24 个核组之间仍有 2.46 倍的耗时差距。', [['#6', '#8', '#9'], ['394.6 μs', '396.2 μs', '393.1 μs']]]
  ],
  [['#10 主场景达标，边界退化', '24 核错峰轮转把主场景降到了 206.1 μs。小场景和尾块都变慢了，按 v3 的 2.0% 上限，两项都过不了。', [['[32, 4096]', '[1, 128]', '+64 尾块'], ['206.1 μs', '+5.5%', '+4.8%']]]],
  [['#11 快路径验收', '我保留了错峰调度，给 t_dim ≤ 4 增加直通快路径，并加了尾块保护。按 20 次历史采样，主场景比初版快 2.25 倍。', [['[32, 4096]', '[1, 128]', '+64 尾块'], ['214.0 μs', '−1.8%', '+0.6%']]]]
];

const transitions = [
  null,
  ['保留 Ring，回退到 #2 继续。', '已撤销提前舍入，按 #2 的方案继续探索。'],
  ['把 UB 同时驻留限制在两槽以内。', '已记录两槽上限，后续探索会避开这次超预算的组合。'],
  ['停止单核微调，试试错峰调度。', '已停止这条路径，接下来调整 24 个核组的任务分配。'],
  ['收紧到 v3，保留 #10 并派生快路径。', '已将退化上限收紧到 2.0%，我会单独处理小场景和尾块。']
];

function message([title, text, rows]) {
  const el = document.createElement('article');
  if (title === 'user') el.className = 'codex-user-prompt';
  else if (title) {
    const heading = document.createElement('strong');
    heading.textContent = title;
    el.append(heading);
  }
  const p = document.createElement('p');
  p.textContent = text;
  el.append(p);
  if (rows) {
    const table = document.createElement('table');
    for (const row of rows) {
      const tr = table.insertRow();
      for (const cell of row) tr.insertCell().textContent = cell;
    }
    el.append(table);
  }
  return el;
}

export function mountDesktop() {
  const $ = id => document.getElementById(id);
  const sidebar = document.querySelector('.codex-sidebar');
  const traffic = document.querySelector('.codex-traffic');
  const toggle = document.querySelector('.codex-win-btn');
  const root = document.createElement('main');
  root.className = 'codex-intro-stage desktop-shell opening';
  root.innerHTML = `
    <aside class="desktop-history"><footer><span class="codex-avatar">PY</span>pypto-kernels</footer></aside>
    <section class="desktop-chat" aria-label="Codex 调优会话">
      <header><strong>Decode 稀疏注意力 · PyPTO 算子调优</strong><button id="stepRound" hidden>下一步</button></header>
      <div id="desktopFeed" role="log" aria-label="调优进展"></div>
    </section>
    <section class="desktop-browser" aria-label="内置浏览器">
      <header><strong>PyPTO Spatial Workbench</strong>
        <button id="prevAct" title="上一幕" aria-label="上一幕">←</button>
        <button id="nextAct" title="下一幕" aria-label="下一幕">→</button>
        <button id="reloadAct" title="重新演示当前幕" aria-label="重新演示当前幕">↻</button>
        <span id="desktopAddress"></span>
        <button id="desktopLayout"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="3" width="16" height="14" rx="3"/><path d="M9 3v14"/></svg><span></span></button>
      </header>
      <div id="desktopViewport"><iframe id="workbenchFrame" title="PyPTO Spatial Workbench"></iframe></div>
    </section>`;
  document.body.className = 'desktop-host';
  document.body.replaceChildren(root, $('demoHoverTip'));
  root.querySelector('.desktop-history').prepend(sidebar);
  root.querySelector('.desktop-chat header').prepend(traffic, toggle);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.onclick = () => toggle.setAttribute('aria-expanded', String(root.classList.toggle('history-open')));
  const frame = $('workbenchFrame'), viewport = $('desktopViewport'), feed = $('desktopFeed');
  const layout = $('desktopLayout'), chat = root.querySelector('.desktop-chat');
  const command = (name, value) => frame.runAction?.(name, value);
  let current, full = false, previous = [];
  const extra = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function fit() {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    if (!w || !h) return;
    // Keep the workbench in its desktop breakpoints. Both axes scale together,
    // so SVG hit targets and nested inspectors share the same coordinate system.
    const scale = current?.act ? Math.min(1, w / 1120, h / 720) : 1;
    frame.style.width = Math.ceil(w / scale) + 'px';
    frame.style.height = Math.ceil(h / scale) + 'px';
    frame.style.transform = 'scale(' + scale + ')';
  }
  new ResizeObserver(fit).observe(viewport);

  function setLayout() {
    root.classList.toggle('opening', !current.act);
    root.classList.toggle('expanded', full);
    layout.querySelector('span').textContent = full ? '恢复分屏' : '全屏展开';
    command('layout', current.act && !full ? chat : null);
    fit();
  }
  layout.onclick = () => {
    full = !full;
    setLayout();
    if (!full) feed.scrollTop = feed.scrollHeight;
    layout.classList.remove('unread');
  };
  $('codexNewChatBtn').onclick = () => command('navigate', 0);
  $('prevAct').onclick = () => command('navigate', current.act - 1);
  $('nextAct').onclick = () => command('navigate', current.act + 1);
  $('stepRound').onclick = () => command('step');
  $('reloadAct').onclick = () => command('navigate', current.act);
  function remember(user, reply) {
    const key = current.act + '/' + Math.min(current.step, rounds[current.act].length - 1);
    if (!extra.has(key)) extra.set(key, []);
    if (user) extra.get(key).push(['user', user]);
    extra.get(key).push(['', reply]);
  }
  function paint(s) {
    const messages = [
      ['user', s.prompt],
      ['任务与约束 · v1', '我会从头实现 decode_sparse_attn_csa，先在 Ascend 910B2 的 24 个核组上实测基线，再逐轮优化。精度不能回退，内存不能越界。', [['主场景目标', '泛化退化上限', '探索预算'], ['≤ 220 μs', '+10%', '30 轮']]],
      ['user', '确认约束，打开演进画布。']
    ];
    for (let act = 1; act <= s.act; act++) {
      rounds[act].forEach((entry, step) => {
        if (act === s.act && step > s.step) return;
        messages.push(entry);
        if (act === 5) messages.push(['', s.passed ? '6 项门禁全部通过，建议采纳 #11。' : '当前约束下还不能放行，请核对门禁报告。']);
        messages.push(...(extra.get(act + '/' + step) || []));
      });
      if (act < s.act) {
        const [user, reply] = transitions[act];
        if (messages.at(-1)?.[1] !== reply) messages.push(['user', user], ['', reply]);
      }
    }

    const keys = messages.map(m => JSON.stringify(m));
    let keep = 0;
    while (keep < keys.length && keys[keep] === previous[keep]) keep++;
    const changed = keep !== previous.length || keep !== keys.length;
    while (feed.childElementCount > keep) feed.lastElementChild.remove();
    for (const item of messages.slice(keep)) feed.append(message(item));
    previous = keys;
    if (changed && full) layout.classList.add('unread');
    if (changed && !full) requestAnimationFrame(() => feed.scrollTo({top:feed.scrollHeight, behavior:reduced.matches || !keep ? 'instant' : 'smooth'}));
  }
  frame.recordTurn = (user, reply) => {
    if (!current?.act) return;
    remember(user, reply);
    paint(current);
  };
  frame.updateStory = s => {
    const old = current;
    current = s;
    document.documentElement.dataset.theme = s.theme;
    document.documentElement.dataset.skin = s.skin;
    if (!s.act) {
      full = false;
      extra.clear();
      previous = [];
      layout.classList.remove('unread');
      feed.replaceChildren();
      root.classList.remove('history-open');
      toggle.setAttribute('aria-expanded', 'false');
    }
    if (s.act !== old?.act) {
      const address = new URL(location.href);
      if (address.searchParams.has('act')) {
        address.searchParams.set('act', String(s.act + 1));
        address.searchParams.delete('round');
        address.searchParams.delete('precisionDisposition');
        history.replaceState(history.state, '', address);
      }
      setLayout();
      $('desktopAddress').textContent = location.host + '/pypto-workbench · Act ' + (s.act + 1);
      $('nextAct').disabled = s.act === 5;
    }
    if (!s.act) return;
    $('stepRound').hidden = s.ready;
    if (s.act === 5 && s.signed && !extra.get('5/0')?.some(m => m[1] === '签核放行 #11。')) {
      remember('签核放行 #11。', '已把 #11 的采纳决定写入版本流水。');
    }
    if (old?.act === s.act) {
      if (s.act === 1 && s.investigated && !old.investigated) remember('', '同输入演算修复后恢复了精度，设备性能还没复测。');
      if (s.act === 3 && s.refute && s.refute !== old.refute) {
        if (s.refute === 'keep-incore') remember('暂停，我先核查。', '已暂停演进，保留单核方案供你检查。');
        else remember(...transitions[3]);
      }
      if (s.act === 4 && s.gate !== old.gate && s.gate === 'ship-v1') remember('按 v1 放行。', '已保留 v1，#10 的两处退化仍在。');
      if (s.act === 4 && s.gate === 'tighten-v3' && !s.fork && s.gate !== old.gate) remember('收紧至 v3。', '已把退化上限调整为 2.0%，请决定下一步优化方向。');
      if (s.act === 4 && s.fork && s.fork !== old.fork) {
        if (s.fork === 'rollback-base') remember('收紧约束，回退重搜。', '已收紧至 v3，暂停采用 #10，回到 #3 或 #9 重新搜索。');
        else remember(...transitions[4]);
      }
    }
    paint(s);
  };
  const url = new URL(location.href);
  url.searchParams.set('embedded', '1');
  frame.src = url.href;
  fit();
}
