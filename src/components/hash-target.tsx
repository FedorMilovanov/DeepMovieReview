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
      const element = document.getElementById(id);
      if (!element || element === document.activeElement) return;
      if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
      // A fresh document has no pointer history, so Chromium's :focus-visible
      // heuristic treats this scripted focus as keyboard-like and paints the UA
      // default ring around a whole section. That ring is not a keyboard
      // affordance: the reader arrived by clicking a CTA, or by opening a link.
      // The element still takes focus so a screen reader starts at the heading —
      // only the decorative box is declined, and it is declined in CSS through
      // this marker rather than by disabling focus-visible for real controls.
      // PULSE 7630971435 measured the mechanism; PRISM W21 §5 reported the box.
      element.setAttribute("data-scripted-focus", "true");
      element.focus({ preventScroll: true });
    };
    focusTarget();
    window.addEventListener("hashchange", focusTarget);
    return () => window.removeEventListener("hashchange", focusTarget);
  }, []);

  return null;
}
