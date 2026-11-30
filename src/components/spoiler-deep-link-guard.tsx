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
export function SpoilerDeepLinkGuard({ spoilerLevel }: { spoilerLevel: SpoilerLevel }) {
  useEffect(() => {
    function syncHashTarget() {
      const targetId = currentHashId();
      if (!targetId) return;
      const el = document.getElementById(targetId);
      if (!el) {
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
        return;
      }
      let curr: HTMLElement | null = el;
      while (curr) {
        const details: HTMLDetailsElement | null = curr.tagName === "DETAILS" ? (curr as HTMLDetailsElement) : curr.closest<HTMLDetailsElement>("details");
        if (details) {
          if (!details.open) details.open = true;
          curr = details.parentElement;
        } else {
          break;
        }
      }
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
