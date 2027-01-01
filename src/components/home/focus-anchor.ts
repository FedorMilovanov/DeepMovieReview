import type { MouseEvent } from "react";

/** A same-document jump has exactly one fragment. Next's route transition
 * can append the new hash to the old one on a request-rendered page.
 * Use its integrated History API for mounted sections only. */
export function focusAnchor(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.altKey || event.shiftKey) return false;
  const { hash, origin, pathname } = event.currentTarget;
  if (!hash || origin !== location.origin || pathname !== location.pathname) return false;
  const section = document.getElementById(hash.slice(1));
  if (!section) return false;

  event.preventDefault();
  if (location.hash !== hash) history.pushState({ movieAnchor: section.id }, "", hash);
  section.scrollIntoView({ block: "start", inline: "nearest" });
  section.focus({ preventScroll: true });
  return true;
}
