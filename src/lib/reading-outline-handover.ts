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
 * that ran, and withdrawn only when hydration demonstrably is not coming:
 *  - a `SCRIPT` element that fails to load fires `error` on the element, which is
 *    caught in the capture phase (it does not bubble);
 *  - a bundle that loaded and then threw fires nothing on its element, so the
 *    control itself is checked for at `load + 5s`. If the header control is
 *    missing, the marker is withdrawn and the plain list stays visible.
 * The last resort is counted from parsing and is deliberately late — 30 s. An
 * earlier 15 s fired while scripts were still in flight: measured on this head
 * with every external script delayed 17 s, it painted the list at 15.2 s and the
 * hydration it was waiting for removed it at 17.3 s, giving two shifts — 0.49875
 * twice at 390 and 0.26141 / 0.26239 at 1440 (SEXTANT measured the same commit
 * independently and got the same numbers; reproduced here). At 30 s the same run
 * has no late shift at all. The timer is kept, rather than dropped, so that a
 * document whose `load` never fires — a script request that hangs instead of
 * failing — still gets its contents list back; the residual is that scripts
 * resolving after 30 s show the double shift, which is the documented bound.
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
  setTimeout(verify, 30000);
  addEventListener('error', event => {
    if (event.target instanceof HTMLScriptElement) withdraw();
  }, true);
  const onLoad = () => setTimeout(verify, 5000);
  if (document.readyState === 'complete') onLoad();
  else addEventListener('load', onLoad, { once: true });
})();`;
