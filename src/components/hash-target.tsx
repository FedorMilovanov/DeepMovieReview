"use client";

import { useEffect } from "react";

/** Transfer focus to an arrived-at fragment without owning scroll position.
 * Native fragment navigation and readerInitialAnchorScript own scrolling.
 * No delayed corrections may pull a reader back after they start reading.
 */
export function HashTarget() {
  useEffect(() => {
    const focusTarget = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      if (!id) return;
      const element = document.getElementById(id);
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
