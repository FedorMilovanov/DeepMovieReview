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
    function revealTarget(): boolean {
      const targetId = currentHashId();
      if (!targetId) return true;
      const target = document.getElementById(targetId);
      if (target) {
        let revealed = false;
        for (let ancestor: HTMLElement | null = target; ancestor; ancestor = ancestor.parentElement) {
          if (ancestor instanceof HTMLDetailsElement && !ancestor.open) {
            if (ancestor.id === "film-evidence-appendix" && !targetId.startsWith("evidence-") && targetId !== "film-evidence-appendix") {
              continue;
            }
            ancestor.open = true;
            revealed = true;
          }
        }
        if (revealed) {
          const appendix = document.getElementById("film-evidence-appendix");
          if (!appendix || !appendix.contains(target)) {
            requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
          }
        }
        return true;
      }
      return false;
    }

    function syncHashTarget() {
      if (revealTarget()) return;
      requestAnimationFrame(() => {
        if (revealTarget()) return;
        const timer = setTimeout(() => {
          if (revealTarget()) return;
          const targetId = currentHashId();
          if (!targetId || document.getElementById(targetId)) return;
          window.history.replaceState(
            window.history.state,
            "",
            `${window.location.pathname}${window.location.search}`,
          );
        }, 120);
        return () => clearTimeout(timer);
      });
    }

    function handleClick(e: MouseEvent) {
      const anchor = (e.target as HTMLElement | null)?.closest?.("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || !href.includes("#")) return;
      const hash = href.slice(href.indexOf("#") + 1);
      if (!hash) return;
      setTimeout(() => {
        try {
          const decoded = decodeURIComponent(hash);
          const el = document.getElementById(decoded);
          if (el) {
            for (let p: HTMLElement | null = el; p; p = p.parentElement) {
              if (p instanceof HTMLDetailsElement && !p.open) {
                if (p.id === "film-evidence-appendix" && !decoded.startsWith("evidence-") && decoded !== "film-evidence-appendix") {
                  continue;
                }
                p.open = true;
              }
            }
          }
        } catch { /* ignore malformed URI */ }
      }, 0);
    }

    syncHashTarget();
    window.addEventListener("hashchange", syncHashTarget);
    window.addEventListener("popstate", syncHashTarget);
    document.addEventListener("click", handleClick, true);
    return () => {
      window.removeEventListener("hashchange", syncHashTarget);
      window.removeEventListener("popstate", syncHashTarget);
      document.removeEventListener("click", handleClick, true);
    };
  }, [spoilerLevel]);

  return null;
}
