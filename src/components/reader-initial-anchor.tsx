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

/**
 * Why the hold ended. `settled` alone cannot tell a gate whether the reader
 * was still in control: a hold that ran out its deadline after overriding the
 * reader's own scrolling publishes the same end state as one the reader ended.
 */
type ReleaseReason = "deadline" | "input" | "hashchange" | "unmount";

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
    // The reason and the number of corrective aims are published with it: a
    // gate that only sees `settled` cannot tell a landing the reader ended
    // from one that ran out its deadline. Input that precedes the hold leaves
    // no trace here; proving reader control needs the input scenarios of
    // scripts/reader-control-audit.mjs, not the signal alone.
    root.dataset.readerAnchor = "holding";
    // Every corrective aim is counted, so a gate can tell an untouched landing
    // from one that moved the page. Sticky user activation was measured and
    // rejected as an early-input witness: it is already true after a plain
    // navigation in the audit harness (a data: page with no input at all), so
    // it cannot stand for "the reader interacted before this hold".
    root.dataset.readerAnchorAims = "0";

    let frame = 0;
    let startedAt = 0;
    let stopped = false;
    let aims = 0;

    const inputEvents = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

    const stop = (reason: ReleaseReason, input?: string) => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      root.style.scrollBehavior = previousBehavior;
      root.dataset.readerAnchor = "settled";
      root.dataset.readerAnchorReason = reason;
      if (input) root.dataset.readerAnchorInput = input;
      else delete root.dataset.readerAnchorInput;
      for (const type of inputEvents) window.removeEventListener(type, onInput);
      window.removeEventListener("hashchange", onHashChange);
    };

    const onInput = (event: Event) => stop("input", event.type);
    const onHashChange = () => stop("hashchange");

    const land = () => {
      // A different fragment means the reader navigated again; the spoiler
      // guard may also have cleared a fragment it is forbidden to render.
      if (hashId() !== id) {
        stop("hashchange");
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
      aims += 1;
      root.dataset.readerAnchorAims = String(aims);
      target.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
    };

    const hold = () => {
      if (stopped) return;
      land();
      // The deadline is measured in frames, not wall clock: a background tab
      // runs no frames, and its first frame back must still land.
      if (performance.now() - startedAt > SETTLE_MS) {
        stop("deadline");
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

    for (const type of inputEvents) window.addEventListener(type, onInput, { passive: true });
    window.addEventListener("hashchange", onHashChange);

    // Fonts change the height of every heading above the target.
    document.fonts.ready.then(start, start);

    return () => {
      mutations.disconnect();
      stop("unmount");
    };
  }, []);

  return null;
}
