"use client";

import { useEffect } from "react";

function getHashTargetId(): string | null {
  const hash = window.location.hash.slice(1);
  if (!hash) return null;
  try {
    return decodeURIComponent(hash);
  } catch {
    return hash;
  }
}

export function FilmAppendixHashSync() {
  useEffect(() => {
    function syncAppendixTarget() {
      const id = getHashTargetId();
      if (!id) return;
      const target = document.getElementById(id);
      const appendix = document.getElementById("film-evidence-appendix") as HTMLDetailsElement | null;
      if (!target || !appendix || !appendix.contains(target)) return;

      if (!appendix.open) {
        appendix.open = true;
      }

      if (target.hasAttribute("tabindex") && document.activeElement !== target) {
        try {
          target.focus({ preventScroll: true });
        } catch {}
      }

      const land = () => {
        const header = document.querySelector(".siteHeader");
        const headerHeight = header ? header.getBoundingClientRect().height : 78;
        const rect = target.getBoundingClientRect();
        if (rect.top < 50 || rect.top >= window.innerHeight - 20) {
          const targetY = window.scrollY + rect.top - (headerHeight + 16);
          window.scrollTo({ top: Math.max(0, targetY), behavior: "instant" });
        }
        if (target.hasAttribute("tabindex") && document.activeElement !== target) {
          try {
            target.focus({ preventScroll: true });
          } catch {}
        }
      };

      land();
      requestAnimationFrame(land);
      setTimeout(land, 60);
      setTimeout(land, 150);
    }

    // Run on initial mount (for direct or client-side navigation to an appendix fragment)
    syncAppendixTarget();

    // Listen for in-page hash changes (e.g. from scene table to evidence register)
    window.addEventListener("hashchange", syncAppendixTarget);

    // Listen for toggle on the appendix (when opened by keyboard or click)
    const appendix = document.getElementById("film-evidence-appendix");
    const onToggle = (e: Event) => {
      if ((e.target as HTMLDetailsElement)?.open) {
        syncAppendixTarget();
        requestAnimationFrame(syncAppendixTarget);
      }
    };
    appendix?.addEventListener("toggle", onToggle);

    return () => {
      window.removeEventListener("hashchange", syncAppendixTarget);
      appendix?.removeEventListener("toggle", onToggle);
    };
  }, []);

  return null;
}
