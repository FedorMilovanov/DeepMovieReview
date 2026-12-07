"use client";

// One owner for arriving at a fragment.
//
// There used to be three, each with part of the rule:
//   - <ReaderInitialAnchor /> (root layout) landed after structural quiet and
//     held the line for 2.5s, on the *entry* path only;
//   - <SpoilerDeepLinkGuard /> removed a fragment whose target the spoiler
//     contract had projected out, on the article route only;
//   - <HashTarget /> moved focus to the target, which turned out to be the
//     third scroll owner: an element that is not yet rendered leaves
//     `focus({ preventScroll: true })` to fall back to a real scroll.
// IRIS documented the split (docs/supermax/CANDIDATES/IRIS.md, defect 5) and
// the rule that the trunk must keep one; the measurement below is why it
// matters.
//
// Measured on `/films/the-truman-show?spoilers=FULL`, production build, clicking
// an evidence citation in the reading column:
//   1280×900, default motion   cited row 34 px above the geometry the shell
//                              declares (56.2 px at 390 px width)
//   1280×900, reduced motion   exact, 0 px  — `scroll-behavior: auto`
// The whole difference is `html { scroll-behavior: smooth }` racing a layout
// that grows mid-animation: the row lives in
// `<details id="film-evidence-appendix">`, which is closed by default, and
// opening it adds 76 187 px to a 47 537 px document. A smooth scroll computes
// its destination when it starts and rides a delta; the document then grows
// 2.6× under it. (An earlier revision of this comment cited 24 268 px. That was
// a measurement artifact: the target row's document position moves when the
// appendix opens, so the pre-open scroll offset minus the post-open position
// counts the disclosure's own growth as a miss. The gate compares `top` against
// the declared offset once the layout is settled, which is why it reports 34 px
// for the same defect.)
//
// The cause is not the widget, it is the *combination*: a delta-riding scroll
// animation over a document whose height changes underneath it.
//
// So the rule this module implements, in this order:
//   1. the fragment names a target that exists after spoiler projection — if
//      not, drop it, never keep a URL pointing at withheld content;
//   2. open every closed disclosure above the target *before* the browser
//      computes a destination;
//   3. land instantly, against final geometry;
//   4. keep it there while the document settles, unless the reader moves,
//      scrolls, or navigates again.
//
// Opening a disclosure is not the same as reading it: the appendix is the same
// section a reader reaches by scrolling, and the fragment asked for it.

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { SpoilerLevel } from "@/lib/spoilers";
import {
  closedDetailsAncestors,
  expectedLandingOffset,
  fragmentTarget,
  fragmentIdFromHref,
} from "@/lib/fragment-landing";

/** How long the layout may keep settling after entry. */
const SETTLE_MS = 2500;
/** The document must stop being rebuilt before we aim at it. */
const QUIET_MS = 120;
/** Never wait for quiet longer than this: a live page may never be silent. */
const MAX_WAIT_MS = 1200;
/** Sub-pixel rounding and scrollbar geometry are not a miss. */
const TOLERANCE_PX = 2;
/**
 * A smooth scroll the reader started (a wheel flick, a trackpad glide) must not
 * be mistaken for a miss and overridden. Scroll events arrive for our own
 * landings too, so one alone proves nothing; only a run of them after the
 * animation was supposed to be over does.
 */
const READER_SCROLL_QUIET_MS = 250;

function currentHashId(): string | null {
  const raw = window.location.hash.slice(1);
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function HashLanding({ spoilerLevel }: { spoilerLevel?: SpoilerLevel }) {
  const pathname = usePathname();
  // The hold is created per landing; a ref keeps the cleanup reachable from
  // event handlers without re-running the effect on every commit.
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    // Suppress the browser's own smooth animation while we own the landing and
    // hand it back afterwards, so ordinary in-page links keep their animation.
    root.style.scrollBehavior = "auto";

    let frame = 0;
    let stopped = true;
    let startedAt = 0;
    let landingId: string | null = null;

    const readerInput = ["wheel", "touchstart", "pointerdown", "keydown", "hashchange"] as const;

    const stop = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      root.style.scrollBehavior = previousBehavior;
      for (const type of readerInput) window.removeEventListener(type, stop);
      window.removeEventListener("scroll", onScroll);
      stopRef.current = null;
    };

    let focusedFor: string | null = null;
    // The control that caused the current navigation: the anchor a keyboard
    // reader activated, or null for an entry/deep link.
    let activatedFor: Element | null = null;

    const land = (id: string, activated?: Element | null) => {
      const target = fragmentTarget(document, id);
      if (!target) return false;
      for (const disclosure of closedDetailsAncestors(target)) disclosure.open = true;
      const expected = expectedLandingOffset(target);
      if (Math.abs(target.getBoundingClientRect().top - expected) <= TOLERANCE_PX) {
        handOverFocus(id, target, activated);
        return true;
      }
      // `instant` is the point: a smooth landing computes its destination from
      // the geometry we have just finished repairing, and any growth during the
      // animation invalidates it again.
      target.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
      handOverFocus(id, target, activated);
      return true;
    };

    /**
     * The reader arrives *in* the cited row, not merely beside it.
     *
     * This used to be a separate component (`HashTarget`) whose
     * `focus({ preventScroll: true })` was the third scroll owner: called while
     * the target was still unrendered, focus falls back to a real scroll. Here
     * it runs only after the disclosure is open and the landing has been
     * computed, so it cannot move the page — measured: scrollY unchanged across
     * the focus, and the cited row keeps focus.
     *
     * Once per navigation: re-focusing on every held frame would fight a reader
     * who has already tabbed away from the row he asked for.
     */
    function handOverFocus(id: string, target: HTMLElement, activated?: Element | null) {
      if (focusedFor === id) return;
      focusedFor = id;
      const active = document.activeElement;
      // The reader who follows a citation with the keyboard is standing on the
      // anchor he just activated, and that anchor is now behind the scroll. The
      // first version gave way to any non-body focus owner and so handed focus to
      // nobody: measured, a keyboard click on the evidence register left focus on
      // the link at the top of the appendix while the cited row sat 168 px down.
      // A pointer click leaves focus on body, which is why the mouse path worked
      // and hid this. Respect a reader who has genuinely tabbed away; only the
      // control that caused this navigation gives way.
      const ownsFocus =
        !active ||
        active === document.body ||
        active === target ||
        active === activated ||
        (active instanceof Node && activated instanceof Node && activated.contains(active));
      if (!ownsFocus) return;
      // A section's accessible name lives on its heading, so a reader who arrives
      // in it should hear the section title, not an unnamed region. Focus the
      // labelled heading when there is one; the row itself is the fallback.
      const labelledBy = target.getAttribute("aria-labelledby");
      const heading = labelledBy ? document.getElementById(labelledBy) : null;
      const landingTarget = heading instanceof HTMLElement ? heading : target;
      if (!landingTarget.hasAttribute("tabindex")) landingTarget.setAttribute("tabindex", "-1");
      landingTarget.focus({ preventScroll: true });
    }

    const hold = () => {
      if (stopped || landingId === null) return;
      if (currentHashId() !== landingId) {
        stop();
        return;
      }
      land(landingId, activatedFor);
      // The deadline is measured in frames, not wall clock: a background tab
      // runs no frames, and its first frame back must still land.
      if (performance.now() - startedAt > SETTLE_MS) {
        stop();
        return;
      }
      frame = requestAnimationFrame(hold);
    };

    const onScroll = () => {
      if (performance.now() - startedAt < READER_SCROLL_QUIET_MS) return;
      stop();
    };

    const begin = (id: string, activated?: Element | null) => {
      stop();
      stopped = false;
      landingId = id;
      focusedFor = null;
      activatedFor = activated ?? null;
      for (const type of readerInput) window.addEventListener(type, stop, { passive: true });

      // Aiming at a document that is still being rebuilt is what the old
      // single-shot bootstrap did: it landed against the pre-swap layout and
      // was never corrected. So wait for fonts, then for the structure to go
      // quiet (text-only updates are not structure and must not delay a
      // landing), then hold the line. The quiet wait is bounded, because a
      // live page is allowed to never be silent.
      const requestedAt = performance.now();
      let lastStructuralChange = requestedAt;
      const mutations = new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) if (node.nodeType === 1) lastStructuralChange = performance.now();
          for (const node of record.removedNodes) if (node.nodeType === 1) lastStructuralChange = performance.now();
        }
      });
      mutations.observe(document.body, { childList: true, subtree: true });

      const startHolding = () => {
        if (stopped || landingId !== id) {
          mutations.disconnect();
          return;
        }
        startedAt = performance.now();
        window.addEventListener("scroll", onScroll, { passive: true });
        frame = requestAnimationFrame(hold);
      };

      // The first landing happens immediately, before the quiet wait: the
      // reader clicked and must arrive now, not in a second.
      land(id, activated);

      const wait = () => {
        if (stopped || landingId !== id) {
          mutations.disconnect();
          return;
        }
        const now = performance.now();
        if (now - lastStructuralChange >= QUIET_MS || now - requestedAt > MAX_WAIT_MS) {
          mutations.disconnect();
          startHolding();
          return;
        }
        frame = requestAnimationFrame(wait);
      };

      document.fonts.ready.then(() => {
        frame = requestAnimationFrame(wait);
      }, () => {
        frame = requestAnimationFrame(wait);
      });
      stopRef.current = stop;
    };

    /**
     * A same-document fragment link the browser has already scrolled for.
     *
     * The default action ran before this handler: the browser computed its
     * destination against geometry that is about to change when we open the
     * disclosure, and it may still be animating towards it. Re-landing here is
     * what makes the guarantee hold for in-page citations, which are the common
     * case — the entry path was the only covered one.
     */
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href^='#']");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      const id = fragmentIdFromHref(anchor.getAttribute("href"));
      if (!id || !fragmentTarget(document, id)) return;
      // Take the navigation instead of racing it. Left to the browser, the
      // default action starts a smooth scroll towards the *closed* appendix
      // before this handler can open it, and the two scrolls then fight. The
      // URL and the history entry are what a reader expects from the click:
      // same document, new fragment, back returns to where he was.
      event.preventDefault();
      window.history.pushState(null, "", `#${anchor.getAttribute("href")!.slice(1)}`);
      begin(id, anchor);
    };

    const onHashChange = () => {
      const id = currentHashId();
      if (!id) {
        stop();
        return;
      }
      // A fragment naming content the spoiler contract withholds is removed by
      // <SpoilerDeepLinkGuard /> on the route that knows the contract; this
      // component only lands, so it must not also delete.
      if (!fragmentTarget(document, id)) return;
      begin(id);
    };

    // Entry: the browser has already attempted the fragment against the
    // pre-hydration document. Redo it against the settled one.
    const entryId = currentHashId();
    if (entryId && fragmentTarget(document, entryId)) begin(entryId);

    document.addEventListener("click", onClick);
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onHashChange);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onHashChange);
      stop();
    };
    // `pathname` is a dependency on purpose. A singleton in the root layout is
    // not remounted by a client-side navigation, so a citation click that
    // crosses routes (`/films/[slug]/dive` → `/films/[slug]`, a Next <Link>)
    // re-ran this effect only if the route is in it. Without that, the landing
    // never ran on the article at all: measured, the appendix stayed closed and
    // the row sat 96 428 px below the viewport after a citation click from the
    // dive, where the candidate — whose guard was mounted per article page —
    // landed it at 168 px in 252 ms.
  }, [spoilerLevel, pathname]);

  return null;
}
