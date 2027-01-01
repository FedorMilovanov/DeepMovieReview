"use client";

import { useEffect } from "react";

/** Transfer focus to an arrived-at fragment without owning scroll position.
 * Native fragment navigation and <ReaderInitialAnchor /> own scrolling.
 * No delayed corrections may pull a reader back after they start reading.
 */
export function HashTarget() {
  useEffect(() => {
    const focusTarget = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      if (!id) return;
      const target = document.getElementById(id);
      // A section can span dozens of screens. Focus the heading that names
      // the destination, as the article outline does, not the whole column.
      const heading = target?.getAttribute("aria-labelledby");
      const element = heading && target?.matches(".articleSection, .castGallery, .bridgeReading")
        ? document.getElementById(heading) ?? target : target;
      if (!element || element === document.activeElement) return;
      if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
      element.focus({ preventScroll: true });
    };
    focusTarget();
    window.addEventListener("hashchange", focusTarget);
    return () => window.removeEventListener("hashchange", focusTarget);
  }, []);

  return null;
}
