"use client";

import { useEffect } from "react";

/**
 * A deep link into a long article is only a deep link if the paragraph is
 * actually on screen. The browser scrolls to the anchor before fonts, stills and
 * the reading layout have settled, so on a long chapter it lands hundreds of
 * pixels away. This re-checks the target after layout and corrects the position,
 * respecting the sticky-header offset declared by `scroll-margin-block-start`.
 *
 * It does nothing when the anchor is already in place — no second jump for the
 * ordinary case.
 */
export function HashTarget({ offset = 78, settleScroll = true }: { offset?: number; settleScroll?: boolean }) {
  useEffect(() => {
    const settle = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      if (!settleScroll) return;
      const element = document.getElementById(id);
      if (!element) return;
      const top = element.getBoundingClientRect().top;
      if (Math.abs(top - offset) <= 24) return;
      element.scrollIntoView({ block: "start", behavior: "auto" });
    };
    // A skip link promises the reader a place, not just a scroll position:
    // after the jump the focus has to travel with them, or the next Tab starts
    // again from the site header. Focus the target once, only on arrival.
    // Once the reader touches the page, the page stops steering the focus.
    let touched = false;
    const markTouched = () => {
      touched = true;
    };
    const focusTarget = () => {
      if (touched) return;
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const element = document.getElementById(id);
      if (!element || element === document.activeElement) return;
      if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
      element.focus({ preventScroll: true });
    };
    const timers = [250, 700, 1400, 2400, 3200].map((delay) =>
      window.setTimeout(() => {
        settle();
        focusTarget();
      }, delay),
    );
    window.addEventListener("keydown", markTouched, { once: true, capture: true });
    window.addEventListener("pointerdown", markTouched, { once: true, capture: true });
    // Moving between sections of one page changes only the fragment, so the
    // effect never re-runs: without this the reader jumps but the focus stays.
    const onHashChange = () => {
      touched = false;
      settle();
      focusTarget();
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("load", settle);
    window.addEventListener("pageshow", settle);
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("keydown", markTouched, { capture: true } as EventListenerOptions);
      window.removeEventListener("pointerdown", markTouched, { capture: true } as EventListenerOptions);
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("load", settle);
      window.removeEventListener("pageshow", settle);
    };
  }, [offset, settleScroll]);

  return null;
}
