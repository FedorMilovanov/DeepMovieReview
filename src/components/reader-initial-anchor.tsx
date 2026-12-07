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

function hashId(): string | null {
  const raw = window.location.hash.slice(1);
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
export function ReaderInitialAnchor() {
  useEffect(() => {
    const id = hashId();
    if (!id) return;

    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    // Entry is a jump to a chosen section, not a tour of the whole page.
    // Suppress the smooth animation while holding the line, then hand it back
    // for ordinary in-page navigation.
    root.style.scrollBehavior = "auto";
    // The hold is published, not inferred. Anything that needs the settled end
    // state — the canonical-reader audit — used to guess it from "top and
    // scrollY stopped changing for 320 ms", which is also true of the wrong
    // landing while hydration is still running: under CPU load 2 of 6 cold
    // landings were measured 234 px short, and the product corrected 390 ms
    // later. `holding` is set before the first aim, `settled` when the hold
    // ends for any reason (deadline, reader input, a new fragment, unmount).
    root.dataset.readerAnchor = "holding";

    let frame = 0;
    let startedAt = 0;
    let stopped = false;

    const inputEvents = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

    const stop = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      root.style.scrollBehavior = previousBehavior;
      root.dataset.readerAnchor = "settled";
      for (const type of inputEvents) window.removeEventListener(type, stop);
      window.removeEventListener("hashchange", stop);
    };

    const land = () => {
      // A different fragment means the reader navigated again; the spoiler
      // guard may also have cleared a fragment it is forbidden to render.
      if (hashId() !== id) {
        stop();
        return;
      }
      const target = document.getElementById(id);
      if (!target) return;
      // A target inside a closed disclosure is unreachable until it opens.
      for (let node = target.parentElement; node; node = node.parentElement) {
        if (node instanceof HTMLDetailsElement && !node.open) node.open = true;
      }
      const expected =
        (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) +
        (parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0);
      if (Math.abs(target.getBoundingClientRect().top - expected) <= TOLERANCE_PX) return;
      target.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
    };

    const hold = () => {
      if (stopped) return;
      land();
      // The deadline is measured in frames, not wall clock: a background tab
      // runs no frames, and its first frame back must still land.
      if (performance.now() - startedAt > SETTLE_MS) {
        stop();
        return;
      }
      frame = requestAnimationFrame(hold);
    };

    // Landing into a document that is still being rebuilt is what costs the
    // reader a shift: the outline handover used to remove 44px above the target
    // a few frames after we had already aimed at it. Wait for the structure to
    // go quiet first. Text-only updates (a reading position ticking over during
    // the native scroll) are not structure and must not delay the landing.
    const requestedAt = performance.now();
    let lastStructuralChange = requestedAt;
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) if (node.nodeType === 1) lastStructuralChange = performance.now();
        for (const node of record.removedNodes) if (node.nodeType === 1) lastStructuralChange = performance.now();
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    const wait = () => {
      if (stopped) return;
      const now = performance.now();
      if (now - lastStructuralChange >= QUIET_MS || now - requestedAt > MAX_WAIT_MS) {
        startedAt = now;
        frame = requestAnimationFrame(hold);
        return;
      }
      frame = requestAnimationFrame(wait);
    };

    const start = () => {
      if (stopped) return;
      frame = requestAnimationFrame(wait);
    };

    for (const type of inputEvents) window.addEventListener(type, stop, { passive: true });
    window.addEventListener("hashchange", stop);

    // Fonts change the height of every heading above the target.
    document.fonts.ready.then(start, start);

    return () => {
      mutations.disconnect();
      stop();
    };
  }, []);

  return null;
}
