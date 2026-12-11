"use client";

import { useEffect } from "react";

/** Transfer focus to an arrived-at fragment without owning scroll position.
 * Native fragment navigation and <ReaderInitialAnchor /> own scrolling.
 * No delayed corrections may pull a reader back after they start reading.
 */
export function HashTarget() {
  useEffect(() => {
    // A scripted landing focus and a keyboard landing focus are not the same
    // event. A reader who pressed Enter on a CTA, or picked an outline entry
    // with the keyboard, is navigating the way a keyboard user does and must
    // keep a visible marker where they landed. A reader who clicked is not.
    // So pointer intent is observed rather than assumed, and only a landing
    // that follows a real interaction with a pointer declines the box.
    let landAfterPointer = false;
    const onPointerDown = () => { landAfterPointer = true; };
    const onKeyDown = () => { landAfterPointer = false; };
    // The marker exists only while the scripted landing owns the focus. Once the
    // element blurs, it is removed, so a later keyboard focus on the very same
    // node cannot inherit a suppressed ring.
    const scriptedNodes = new Set<HTMLElement>();
    const clearMarkers = () => {
      for (const node of scriptedNodes) node.removeAttribute("data-scripted-focus");
      scriptedNodes.clear();
    };
    const onBlur = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && scriptedNodes.has(target)) {
        target.removeAttribute("data-scripted-focus");
        scriptedNodes.delete(target);
      }
    };

    const focusTarget = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      if (!id) return;
      const element = document.getElementById(id);
      if (!element || element === document.activeElement) return;
      if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
      // Only non-interactive landing containers decline the box. If a fragment
      // ever names a real control, that control keeps its own focus ring: it is
      // a keyboard stop in its own right, whatever brought the reader there.
      const interactive = element.matches(
        "a[href], button, input, select, textarea, summary, [role='button'], [role='link'], [role='tab'], [role='menuitem']",
      );
      clearMarkers();
      if (!interactive && landAfterPointer) {
        // The UA paints `outline: auto` here because a fresh document has no
        // pointer history for :focus-visible to reason about — the reader
        // clicked, so the box around a whole section is decoration, not an
        // affordance. PULSE 7630971435 / 7632741665 measured both cases.
        element.setAttribute("data-scripted-focus", "true");
        scriptedNodes.add(element);
      }
      element.focus({ preventScroll: true });
      landAfterPointer = false;
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusout", onBlur, true);
    focusTarget();
    window.addEventListener("hashchange", focusTarget);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusout", onBlur, true);
      window.removeEventListener("hashchange", focusTarget);
      clearMarkers();
    };
  }, []);

  return null;
}
