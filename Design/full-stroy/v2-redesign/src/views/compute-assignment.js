// Presentation only. Selection, playback, camera and navigation belong to csa-qk-work.
(function (global) {
  'use strict';

  function canvas(host, isStatic, byType, measured) {
    const shell = host.querySelector('.csa-qk-canvas-shell');
    if (!shell) return;
    const zoom = shell.querySelector('.csa-qk-zoom');
    if (zoom) zoom.outerHTML = global.PtoStoryGraph.zoomDock('assignment');
    shell.querySelectorAll('.csa-qk-canvas-controls, .segmented-control').forEach(group => {
      group.dataset.storyFlat = '';
    });
    const phases = {generation:'生成', ordering:'排序', assignment:'分核'};
    shell.querySelectorAll('[data-qk-phase]').forEach(button => {
      button.title = button.textContent;
      button.textContent = phases[button.dataset.qkPhase];
    });

    const types = isStatic || !byType
      ? '<span class="story-valid">有效任务</span>'
      : '<span class="story-sb">SB0 滑窗</span><span class="story-cmp">CMP 压缩</span>';
    const note = isStatic ? '条长按有效任务数等权计算'
      : byType ? '色条按 1∶5 估算代价 · ' + (measured ? 'AIC 实测 µs' : '耗时估算 µs') : '';
    shell.insertAdjacentHTML('afterbegin',
      '<div class="story-work-key"><b>每格 1 项</b>' + types +
      '<span class="story-empty">无效槽</span><small>' + note + '</small></div>');
  }

  function costSummary(block) {
    const total = block.sb0Count + 5 * block.cmpCount;
    if (!total) return '';
    const row = (label, count, weight) => '<tr><th scope="row">' + label + '</th><td>' + count +
      '</td><td>' + (100 * count / block.validCount).toFixed(1) + '%</td><td>' +
      (100 * count * weight / total).toFixed(1) + '%</td></tr>';
    return '<table class="story-cost"><thead><tr><th>有效任务</th><th>数量</th><th>数量占比</th><th>估算代价占比</th></tr></thead><tbody>' +
      row('SB0',block.sb0Count,1) + row('CMP',block.cmpCount,5) + '</tbody></table>';
  }

  function drawer(panel, block, isStatic) {
    if (!panel) return;
    const {icon} = global.PtoStoryGraph;
    panel.dataset.storyGlass = '';
    panel.dataset.liquidGlass = 'panel';
    panel.querySelector('[data-qk-close]').innerHTML = icon('close');
    if (block && !isStatic) {
      panel.querySelector('.csa-qk-drawer-head').insertAdjacentHTML('afterend',costSummary(block));
      for (const label of panel.querySelectorAll('dt')) {
        if (label.textContent === '分配总量') {
          label.nextElementSibling.textContent = block.entries.length + ' 槽 · ' + block.validCount + ' 有效 · ' + block.invalidCount + ' 无效';
        }
      }
    }
    panel.querySelectorAll('.csa-qk-cross-actions button').forEach(button => {
      const {qkOpenPipeline: group, qkOpenGraph: graph, qkViewMode: mode} = button.dataset;
      if (group != null) button.textContent = 'Pipeline · G' + group.padStart(2,'0') + (isStatic ? '' : ' 实测时间轴');
      else if (graph) button.textContent = 'Graph · ' + (block ? isStatic ? 'qk_pv 拓扑' : 'SB0 / CMP 访存对照' : '执行路径');
      else if (mode) button.textContent = '查看 Runtime 实测';
      else return;
      button.insertAdjacentHTML('beforeend',icon('link'));
    });
    panel.querySelectorAll('[data-qk-source]').forEach(button => {
      button.textContent = button.textContent.replace(/\s*↗$/, '');
      button.insertAdjacentHTML('beforeend',icon('link'));
      const pre = button.parentElement.nextElementSibling;
      if (pre?.tagName !== 'PRE') return;
      const lines = pre.textContent.split('\n');
      pre.replaceChildren();
      for (const line of lines) {
        const code = document.createElement('code');
        const parts = line.match(/^(\d+)  (.*)$/);
        code.dataset.line = parts?.[1] || '';
        code.textContent = parts?.[2] || line;
        pre.append(code);
      }
    });
  }
  global.PtoStoryAssignment = Object.freeze({canvas, drawer});
})(window);
