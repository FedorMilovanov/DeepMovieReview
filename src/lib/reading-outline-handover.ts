/** Static early bootstrap: no data, hash or source text is interpolated into JS.
 *
 * The article's plain contents list exists for the reader whose scripts are
 * absent or blocked. For a reader whose scripts really execute, hydration moves
 * the control into the reserved header slot — but only after the server list has
 * already been painted, so the list was rendered and then taken away over the
 * reader. This script marks *actual execution* while parsing, so the stylesheet
 * can take the list out of the flow before the first paint.
 *
 * `noscript` cannot express the protected class: it fires when scripts are
 * switched off, not when they are on but blocked. Hence a marker set by a script
 * that ran, and withdrawn when the page's own script fails:
 *  - a `SCRIPT` element that fails to load fires `error` on the element, which is
 *    caught in the capture phase (it does not bubble);
 *  - a bundle that loaded and then threw fires nothing on its element, so the
 *    control itself is checked for — at `load + 5s`, and at `parse + 15s` in case
 *    `load` never arrives. If the header control is missing, the marker is
 *    withdrawn and the plain list stays visible.
 * Every step is idempotent: withdrawing an absent attribute changes nothing.
 */
export const readingOutlineHandoverScript = String.raw`(() => {
  const root = document.documentElement;
  const marker = 'data-scripting-reader';
  const slotId = 'reading-outline-slot';
  function withdraw() { root.removeAttribute(marker); }
  function verify() {
    const slot = document.getElementById(slotId);
    if (!slot || !slot.querySelector('.readingOutlineTrigger')) withdraw();
  }
  root.setAttribute(marker, '1');
  addEventListener('error', event => {
    if (event.target instanceof HTMLScriptElement) withdraw();
  }, true);
  setTimeout(verify, 15000);
  const onLoad = () => setTimeout(verify, 5000);
  if (document.readyState === 'complete') onLoad();
  else addEventListener('load', onLoad, { once: true });
})();`;
