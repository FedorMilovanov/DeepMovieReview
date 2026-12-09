"use client";

// Ported from candidate OCTANT (`origin/octant`, commit 5710a02, round 26) after
// independent measurement reproduced the miss on this branch: see issue #167.
// The design is theirs, not re-invented here: wait for the document to stop
// being rebuilt, land instantly, then hold the landing line until the layout
// settles. The previous single-shot inline bootstrap landed against the pre-swap
// layout and was never corrected.

import { useEffect } from "react";

/** How long the layout is allowed to keep settling after entry. */
const SETTLE_MS = 2500;
/** The document must stop being rebuilt before we aim at it. */
const QUIET_MS = 120;
/** Never wait for quiet longer than this: a live page may never be silent. */
const MAX_WAIT_MS = 1200;
/** Sub-pixel rounding and scrollbar geometry are not a miss. */
const TOLERANCE_PX = 2;

function hashId(win: Window & typeof globalThis): string | null {
  const raw = win.location.hash.slice(1);
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * A deep link must finish on its target, not near it.
 *
 * The browser aims at the fragment while the page is still settling: fonts
 * swap, and hydrated controls replace their server fallbacks. A smooth scroll
 * started against the old geometry then ends hundreds of pixels away — measured
 * at 266px above the viewport on the article at 390 and 286px at 1440, in every
 * run. So: land instantly, and hold the landing line until the layout stops
 * moving. The reader's own input always wins and ends the hold immediately.
 */
export function installReaderInitialAnchor(
  win: Window & typeof globalThis,
  doc: Document,
): () => void {
  const id = hashId(win);
  if (!id) return () => {};

  const root = doc.documentElement;
  const previousBehavior = root.style.scrollBehavior;
  // Entry is a jump to a chosen section, not a tour of the whole page.
  // Suppress the smooth animation while holding the line, then hand it back
  // for ordinary in-page navigation.
  root.style.scrollBehavior = "auto";

  let frame = 0;
  let startedAt = 0;
  let stopped = false;

  const inputEvents = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

  // The observer is created before `stop` so that every exit path — the
  // reader's cancel included — can disconnect it. Leaving it connected after
  // a user cancel kept a subtree observer alive for the rest of the page's
  // life (PR #174, runtime observation 2).
  let lastStructuralChange = 0;
  const mutations = new win.MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) if (node.nodeType === 1) lastStructuralChange = win.performance.now();
      for (const node of record.removedNodes) if (node.nodeType === 1) lastStructuralChange = win.performance.now();
    }
  });
  mutations.observe(doc.body, { childList: true, subtree: true });

  const stop = () => {
    if (stopped) return;
    stopped = true;
    mutations.disconnect();
    win.cancelAnimationFrame(frame);
    root.style.scrollBehavior = previousBehavior;
    for (const type of inputEvents) win.removeEventListener(type, stop);
    win.removeEventListener("hashchange", stop);
  };

  const land = () => {
    // A different fragment means the reader navigated again; the spoiler
    // guard may also have cleared a fragment it is forbidden to render.
    if (hashId(win) !== id) {
      stop();
      return;
    }
    const target = doc.getElementById(id);
    if (!target) return;
    // A target inside a closed disclosure is unreachable until it opens.
    for (let node = target.parentElement; node; node = node.parentElement) {
      if (node instanceof win.HTMLDetailsElement && !node.open) node.open = true;
    }
    const expected =
      (parseFloat(win.getComputedStyle(root).scrollPaddingTop) || 0) +
      (parseFloat(win.getComputedStyle(target).scrollMarginBlockStart) || 0);
    if (Math.abs(target.getBoundingClientRect().top - expected) <= TOLERANCE_PX) return;
    target.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
  };

  const hold = () => {
    if (stopped) return;
    land();
    // The deadline is measured in frames, not wall clock: a background tab
    // runs no frames, and its first frame back must still land.
    if (win.performance.now() - startedAt > SETTLE_MS) {
      stop();
      return;
    }
    frame = win.requestAnimationFrame(hold);
  };

  // Landing into a document that is still being rebuilt is what costs the
  // reader a shift: the outline handover used to remove 44px above the target
  // a few frames after we had already aimed at it. Wait for the structure to
  // go quiet first. Text-only updates (a reading position ticking over during
  // the native scroll) are not structure and must not delay the landing.
  const requestedAt = win.performance.now();
  lastStructuralChange = requestedAt;

  const wait = () => {
    if (stopped) return;
    const now = win.performance.now();
    if (now - lastStructuralChange >= QUIET_MS || now - requestedAt > MAX_WAIT_MS) {
      startedAt = now;
      frame = win.requestAnimationFrame(hold);
      return;
    }
    frame = win.requestAnimationFrame(wait);
  };

  const start = () => {
    if (stopped) return;
    frame = win.requestAnimationFrame(wait);
  };

  for (const type of inputEvents) win.addEventListener(type, stop, { passive: true });
  win.addEventListener("hashchange", stop);

  // Fonts change the height of every heading above the target.
  doc.fonts.ready.then(start, start);

  return () => {
    stop();
  };
}

export function ReaderInitialAnchor() {
  useEffect(() => installReaderInitialAnchor(window, document), []);
  return null;
}
