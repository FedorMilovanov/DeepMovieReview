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
        for (let ancestor: HTMLElement | null = target; ancestor; ancestor = ancestor.parentElement) {
          if (ancestor instanceof HTMLDetailsElement && !ancestor.open) {
            ancestor.open = true;
          }
        }
        if (target.hasAttribute("tabindex")) {
          try {
            target.focus({ preventScroll: true });
          } catch {}
        }
        const land = () => {
          const rect = target.getBoundingClientRect();
          if (rect.top < 50 || rect.top >= window.innerHeight - 20) {
            target.scrollIntoView({ block: "start", behavior: "instant" });
          }
        };
        land();
        requestAnimationFrame(land);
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
          const targetId = decodeURIComponent(hash);
          const el = document.getElementById(targetId);
          if (el) {
            for (let p: HTMLElement | null = el; p; p = p.parentElement) {
              if (p instanceof HTMLDetailsElement && !p.open) {
                p.open = true;
              }
            }
            if (el.hasAttribute("tabindex")) {
              try {
                el.focus({ preventScroll: true });
              } catch {}
            }
            const land = () => {
              const rect = el.getBoundingClientRect();
              if (rect.top < 50 || rect.top >= window.innerHeight - 20) {
                el.scrollIntoView({ block: "start", behavior: "instant" });
              }
            };
            land();
            requestAnimationFrame(land);
          }
        } catch { /* ignore malformed URI */ }
      }, 0);
    }

    function handleToggle(e: Event) {
      const details = e.target as HTMLDetailsElement;
      if (!details?.open) return;
      const targetId = currentHashId();
      if (!targetId) return;
      const target = document.getElementById(targetId);
      if (target && details.contains(target)) {
        if (target.hasAttribute("tabindex")) {
          try {
            target.focus({ preventScroll: true });
          } catch {}
        }
        const land = () => {
          const rect = target.getBoundingClientRect();
          if (rect.top < 50 || rect.top >= window.innerHeight - 20) {
            target.scrollIntoView({ block: "start", behavior: "instant" });
          }
        };
        land();
        requestAnimationFrame(land);
      }
    }

    syncHashTarget();
    window.addEventListener("hashchange", syncHashTarget);
    window.addEventListener("popstate", syncHashTarget);
    document.addEventListener("click", handleClick, true);
    document.addEventListener("toggle", handleToggle, true);
    return () => {
      window.removeEventListener("hashchange", syncHashTarget);
      window.removeEventListener("popstate", syncHashTarget);
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("toggle", handleToggle, true);
    };
  }, [spoilerLevel]);

  return null;
}
