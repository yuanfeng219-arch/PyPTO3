  const VIEW_STATE_KEY = 'pypto_v2_redesign_view_state';
export function persistView(state) {
    try {
      sessionStorage.setItem(VIEW_STATE_KEY, JSON.stringify({
        act: state.act,
        activeView: state.activeView,
        theme: state.theme,
        skin: state.skin,
        canvasScheme: state.canvasScheme,
        diffRunIds: Array.isArray(state.diffRunIds) ? state.diffRunIds : undefined,
        diffBaseline: state.diffBaseline,
      }));
    } catch (_) {}
  }
export function loadSavedViewState() {
    try {
      const raw = sessionStorage.getItem(VIEW_STATE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }

