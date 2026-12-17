// Local file frames have separate origins. Relay navigation only when the
// presentation opts in, including the nested analysis and Pass views.
(() => {
  if (window === parent) return;
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  let enabled = false;
  const send = (target, active) => target.postMessage({ type: 'pypto:deck-mode', active }, origin);
  window.addEventListener('message', event => {
    if (event.source === parent && event.data?.type === 'pypto:deck-mode') {
      enabled = event.data.active === true;
      for (const frame of document.querySelectorAll('iframe')) send(frame.contentWindow, enabled);
    } else if (enabled && event.data?.type === 'pypto:deck-key' &&
               document.activeElement?.contentWindow === event.source) {
      parent.postMessage(event.data, origin);
    }
  });
  document.addEventListener('load', event => {
    if (enabled && event.target instanceof HTMLIFrameElement) send(event.target.contentWindow, true);
  }, true);
  window.addEventListener('keydown', event => {
    if (!enabled || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.isComposing || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown'].includes(event.key)) return;
    if (event.target.isContentEditable || event.target.closest?.('input,textarea,select,[role="textbox"],[role="slider"]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    parent.postMessage({ type: 'pypto:deck-key', key: event.key }, origin);
  }, true);
})();
