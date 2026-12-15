export function createPlayback({ state, loadActSnapshot, renderAll, renderShell, showToast }) {
  let playbackTimer = null;
  function togglePlayback() {
    if (state.isPlaying) { stopPlayback(); return; }
    state.isPlaying = true;
    let cur = state.act >= 4 ? 0 : state.act;
    loadActSnapshot(cur, { defaultView: 'canvas' });
    if (!state.isPlaying) return; // Reduced motion can reach the #4 decision synchronously.
    renderAll();
    showToast('开始演进回放：Act 1 → Act 5');
    playbackTimer = setInterval(() => {
      cur += 1;
      if (cur > 4) { stopPlayback(); showToast('演进完成：#11 已通过 v3 全部 6 项门禁'); return; }
      loadActSnapshot(cur, { defaultView: 'canvas' });
      renderAll();
    }, 5200);
  }

  function stopPlayback() {
    state.isPlaying = false;
    if (playbackTimer) { clearInterval(playbackTimer); playbackTimer = null; }
    renderShell();
  }
  return { togglePlayback, stopPlayback };
}
