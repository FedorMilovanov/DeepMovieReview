"use client";

import type { ReactNode } from "react";

// Keep native disclosure, keyboard and no-JS behaviour. A short screen can
// have a pinned illustration above the answer, a wide one has it alongside.
// Reveal only the part that would be clipped, without changing focus.
function reveal(question: HTMLDetailsElement) {
  if (!question.open) return;
  const box = question.getBoundingClientRect();
  const street = question.closest(".lensWorkshop")?.querySelector(".lensStreet");
  let start = document.querySelector(".siteHeader")?.getBoundingClientRect().bottom ?? 0;
  if (street && getComputedStyle(street).position === "sticky") {
    const art = street.getBoundingClientRect();
    if (art.right > box.left && art.left < box.right) {
      start = Math.max(start, parseFloat(getComputedStyle(street).top) + art.height);
    }
  }
  const space = box.top - start - 8;
  const overflow = Math.max(0, box.bottom - document.documentElement.clientHeight + 8);
  // When the text cannot fit, keep its beginning readable.
  const delta = Math.min(space, overflow);
  if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: "instant" });
}

export function LensQuestion({ children }: { children: ReactNode }) {
  return (
    <details name="movie-lens" onToggle={(event) => reveal(event.currentTarget)}>
      {children}
    </details>
  );
}
