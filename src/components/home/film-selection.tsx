"use client";

import { useEffect, useState } from "react";
import { CoverReel } from "@/components/home/cover-reel";

import type { CoverReelEntry } from "@/data/cover-reel";

/** A single list gives each film one place in the journal. The public
 * server markup still contains published films only; no draft analysis travels
 * through the gated endpoint. */
export function useReel(films: CoverReelEntry[], preview?: CoverReelEntry[]) {
  // Shape-(1) preview fix (docs/77): `films` is the static published projection
  // — a draft card can never be frozen into the served bytes. The draft layer
  // arrives per request through the runtime-gated handler and is appended here,
  // after hydration, and only while the runtime gate is open. An opt-out reader
  // (or any public deployment) receives the empty list and never sees a draft
  // card, a draft title or its slug.
  const [draftFilms, setDraftFilms] = useState<CoverReelEntry[]>([]);
  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    fetch("/api/preview-cover-reel", { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { entries: [] }))
      .then((data: { entries?: CoverReelEntry[] }) => {
        if (Array.isArray(data.entries) && data.entries.length) setDraftFilms(data.entries);
      })
      .catch(() => {
        /* no draft layer without an explicit open gate */
      });
    return () => controller.abort();
  }, [preview]);
  const extra = preview ?? draftFilms;
  return extra.length ? [...films, ...extra] : films;
}

export function FilmSelection({
  films: allFilms,
  offline,
  motion,
  onRead,
}: {
  films: CoverReelEntry[];
  offline?: boolean;
  motion: boolean;
  onRead: (film: CoverReelEntry) => void;
}) {
  if (!allFilms.length) return null;
  // The announcement contains only public artwork and title. A gated
  // preview replaces it in place, without exposing a draft route.
  const films = !offline && allFilms.length === 1 && allFilms[0].slug === "the-truman-show"
    ? [...allFilms, {
        slug: "announcement", title: "«Форсаж» · 2001", year: 2001, statusLabel: "Готовим разбор",
        poster: "/covers/cinematic-nocturnal-poster.webp", video: "/covers/cinematic-nocturnal-light.mp4",
        width: 1470, height: 630,
      }]
    : allFilms;
  return (
    <div id="films" tabIndex={-1} className="journalFilms coverReelSection" aria-label="Выбор фильма">
      <CoverReel onRead={onRead} films={films} motion={motion} />
    </div>
  );
}
