"use client";

import { useEffect } from "react";
import type { SpoilerLevel } from "@/lib/spoilers";

function currentHashId(): string | null {
  const raw = window.location.hash.slice(1);
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * A hash can survive a spoiler-level navigation even when its target is projected
 * out of the DOM. Remove that stale fragment so the URL never advertises a hidden
 * section that the current spoiler contract forbids rendering.
 */
/**
 * Only "the target does not exist" is this component's business now.
 *
 * It used to open every closed disclosure above the target and scroll to it,
 * while <ReaderInitialAnchor /> held the landing line and <HashTarget /> moved
 * focus — three observers of one fragment, which is how the evidence
 * citation landed 24 268 px past its row. Opening and aiming moved to
 * <HashLanding />, which must do both *before* the browser computes a
 * destination; removing a fragment the spoiler contract withholds stays here,
 * because it is the route that knows the contract.
 */
export function SpoilerDeepLinkGuard({ spoilerLevel }: { spoilerLevel: SpoilerLevel }) {
  useEffect(() => {
    function syncHashTarget() {
      const targetId = currentHashId();
      if (!targetId) return;
      const target = document.getElementById(targetId);
      if (!target) {
        // A hash can survive a spoiler-level navigation even when its target is
        // projected out of the DOM. Drop the fragment rather than advertise a
        // hidden section the current spoiler contract forbids rendering.
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
        return;
      }
      // Present, therefore not ours: <HashLanding /> owns opening and aiming.
    }

    syncHashTarget();
    window.addEventListener("hashchange", syncHashTarget);
    window.addEventListener("popstate", syncHashTarget);
    return () => {
      window.removeEventListener("hashchange", syncHashTarget);
      window.removeEventListener("popstate", syncHashTarget);
    };
  }, [spoilerLevel]);

  return null;
}
