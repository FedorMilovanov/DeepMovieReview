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
      const appendix = document.getElementById("film-evidence-appendix") as HTMLDetailsElement | null;
      if (!appendix) return;
      const target = document.getElementById(id);
      if (!target || !appendix.contains(target)) return;

      // Evidence anchors (or direct appendix links) must reveal the appendix so the cited record is visible.
      // Scene anchors arriving from the homepage preserve the initially collapsed disclosure until the reader reveals it.
      if (!appendix.open && (id.startsWith("evidence-") || id === "film-evidence-appendix")) {
        appendix.open = true;
      }

      if (!appendix.open) return;

      if (target.hasAttribute("tabindex") && document.activeElement !== target) {
        try {
          target.focus({ preventScroll: true });
        } catch {}
      }

      const land = () => {
        const rect = target.getBoundingClientRect();
        if (rect.top < 50 || rect.top >= window.innerHeight - 20) {
          target.scrollIntoView({ block: "center", behavior: "instant" });
        }
        if (target.hasAttribute("tabindex") && document.activeElement !== target) {
          try {
            target.focus({ preventScroll: true });
          } catch {}
        }
      };

      land();
      requestAnimationFrame(land);
    }

    // Only sync on initial mount if already open
    syncAppendixTarget();

    // Listen for in-page hash changes (e.g. from scene table to evidence register)
    window.addEventListener("hashchange", syncAppendixTarget);

    // Listen for toggle on the appendix (when opened by user click or keyboard)
    const appendix = document.getElementById("film-evidence-appendix");
    const onToggle = (e: Event) => {
      const details = e.target as HTMLDetailsElement;
      if (details?.open) {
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
