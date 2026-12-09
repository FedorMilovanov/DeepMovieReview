"use client";

import { useEffect } from "react";

/** Transfer focus to an arrived-at fragment without owning scroll position.
 * Native fragment navigation and <ReaderInitialAnchor /> own scrolling.
 * No delayed corrections may pull a reader back after they start reading.
 *
 * Focus moves only when the fragment is actually navigated to (`hashchange`).
 * Mount never moves focus: after hydration the reader may already have placed
 * it by keyboard, and stealing it — reproduced on the #160 candidate in
 * PR #174 (runtime observation 3) — yanks a reader out of where they are.
 */
export function installHashTarget(
  win: Window & typeof globalThis,
  doc: Document,
): () => void {
  const focusTarget = () => {
    let id: string;
    try { id = decodeURIComponent(win.location.hash.slice(1)); } catch { return; }
    if (!id) return;
    const element = doc.getElementById(id);
    if (!element || element === doc.activeElement) return;
    if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
    element.focus({ preventScroll: true });
  };
  win.addEventListener("hashchange", focusTarget);
  return () => win.removeEventListener("hashchange", focusTarget);
}

export function HashTarget() {
  useEffect(() => installHashTarget(window, document), []);
  return null;
}
