/** Static early bootstrap: no data, hash or source text is interpolated into JS.
 * Install while parsing SSR, before load/font completion and before hydration.
 */
export const readerInitialAnchorScript = String.raw`(() => {
  const hash = location.hash;
  if (!hash) return;
  let id;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
  if (!id) return;
  let active = true;
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange', 'pagehide'];
  const options = { capture: true, passive: true };
  function stop() {
    active = false;
    removeEventListener('load', loaded);
    events.forEach(event => removeEventListener(event, stop, options));
  }
  function loaded() {
    document.fonts.ready.then(() => {
      if (!active) return;
      const target = document.getElementById(id);
      if (location.hash === hash && target && target.closest('.articleSection') && !target.closest('details:not([open])')) {
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
      stop();
    }, stop);
  }
  events.forEach(event => addEventListener(event, stop, options));
  if (document.readyState === 'complete') loaded();
  else addEventListener('load', loaded, { once: true });
})();`;
