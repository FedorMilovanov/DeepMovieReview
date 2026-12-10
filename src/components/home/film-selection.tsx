"use client";

import { useEffect, useState } from "react";
import { CoverReel } from "@/components/home/cover-reel";
import { FeaturedFilm } from "@/components/home/featured-film";
import type { CoverReelEntry } from "@/data/cover-reel";

/** Both film-choice surfaces consume one request-time projection. The public
 * server markup still contains published films only; no draft analysis travels
 * through the gated endpoint. */
export function FilmSelection({ films, motion }: { films: CoverReelEntry[]; motion: boolean }) {
  // Shape-(1) preview fix (docs/77): `films` is the static published projection
  // — a draft card can never be frozen into the served bytes. The draft layer
  // arrives per request through the runtime-gated handler and is appended here,
  // after hydration, and only while the runtime gate is open. An opt-out reader
  // (or any public deployment) receives the empty list and never sees a draft
  // card, a draft title or its slug.
  const [draftFilms, setDraftFilms] = useState<CoverReelEntry[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/preview-cover-reel", { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { entries: [] }))
      .then((data: { entries?: CoverReelEntry[] }) => {
        if (Array.isArray(data.entries) && data.entries.length) setDraftFilms(data.entries);
      })
      .catch(() => { /* no draft layer without an explicit open gate */ });
    return () => controller.abort();
  }, []);
  const allFilms = draftFilms.length ? [...films, ...draftFilms] : films;
  if (!allFilms.length) return null;
  return <>
    <div id="films" tabIndex={-1} className="journalFilms coverReelSection" aria-label="Выбор фильма">
      <CoverReel films={allFilms} motion={motion} />
    </div>
    <FeaturedFilm films={allFilms} motion={motion} />
  </>;
}
