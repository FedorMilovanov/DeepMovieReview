/** A browser can re-land on the original chapter fragment the first time a
 * same-URL dialog entry is popped. Restore the actual line, accounting for
 * reflow, only in that traversal's frame. Never keep pulling on later scrolls. */
export function readingPlace(link: HTMLAnchorElement) {
  const offset = link.getBoundingClientRect().top;
  const page = location.href;
  return () => {
    requestAnimationFrame(() => {
      if (!link.isConnected || location.href !== page || document.querySelector("dialog[open]")) return;
      const rect = link.getBoundingClientRect();
      if (!rect.height) return;
      const top = Math.min(offset, innerHeight - 48);
      const shift = rect.top - top;
      if (Math.abs(shift) > 0.5) window.scrollBy({ top: shift, behavior: "instant" });
      link.focus({ preventScroll: true });
    });
  };
}
