"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SeamlessLoop } from "@/components/home/seamless-loop";
import type { CoverReelEntry } from "@/data/cover-reel";

/** One cover card: the owner's poster is the always-present face; a seamless
 * crossfade loop fades in over it only while the card is on screen and motion is
 * allowed. preload="none" + a lazily attached src keep lite/reduced-motion
 * readers and save-data connections on the still poster — no video bytes. */
function ReelCard({ film, motion, index }: { film: CoverReelEntry; motion: boolean; index: number }) {
  const cardRef = useRef<HTMLLIElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => setInView(entries[0].isIntersecting), { threshold: 0.55 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const body = <>
    {/* The owner's WebP is already encoded and sized; a picture wrapper keeps
        native art direction without a second optimization pass. The cover is
        decorative inside the labelled link/group: the film title carries the
        accessible name, so the alt stays empty (WCAG 2.5.3 label-content). */}
    <span className="coverReelMediaViewport" aria-hidden="true">
      <span className="coverReelMediaContent">
        <picture className="coverReelPoster"><img src={film.poster} alt="" width={film.width} height={film.height} loading="lazy" decoding="async" /></picture>
        <SeamlessLoop className="coverReelVideo" src={film.video} poster={film.poster}
          width={film.width} height={film.height} playing={motion && inView} />
      </span>
      <span className="coverReelScrim" aria-hidden="true" />
    </span>
    <span className="coverReelIndex" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
    <span className="coverReelCaption">
      <span className="coverReelTitle">
        <strong>{film.title}</strong>
        {/* РЕД.56 — honest availability at a glance (SUPER MAX candidates VERNIER H1 /
            OCTANT V1): the published flagship states «Опубликовано» beside its action,
            the pair of the draft's «В разработке». Public card status only — the reel
            stays minimal (homepage-audit D03 allows status, never teaser/analysis). */}
        <span className="coverReelMeta">
          <small>{film.year}</small>
          {film.href
            ? <small className="coverReelAvailability" data-state="published">{film.statusLabel}</small>
            : null}
        </span>
      </span>
      {film.href
        ? <span className="coverReelCta">Открыть разбор<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5" /></svg></span>
        : <span className="coverReelStatus">{film.statusLabel}</span>}
    </span>
  </>;
  return <li ref={cardRef} className="coverReelCard">
    {film.href
      ? <Link className="coverReelLink filmRow" href={film.href}>{body}</Link>
      : <div className="coverReelLink filmRow" data-upcoming="true" role="group" aria-label={`${film.title} (${film.year}) — ${film.statusLabel.toLowerCase()}`}>{body}</div>}
  </li>;
}

/** The first-screen film choice: a 2.39:1 reel of animated covers. Desktop
 * scrolls (buttons or wheel), mobile swipes; scroll-snap keeps cards aligned.
 * Posters render without scripting, so the choice survives a no-JS reader. */
export function CoverReel({ films, motion }: { films: CoverReelEntry[]; motion: boolean }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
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
  const updateEdges = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setEdges({
      start: track.scrollLeft <= 4,
      end: track.scrollLeft >= track.scrollWidth - track.clientWidth - 4,
    });
  }, []);
  // The edges depend on the track's content, not only on the viewport: the
  // draft layer arrives after hydration and widens the track without any
  // resize/scroll event, which left "Следующая обложка" disabled over an
  // overflowing reel (SEXTANT, #160). Recompute whenever the card list changes
  // and whenever the track itself is resized (fonts, images, orientation).
  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    const track = trackRef.current;
    const observer = typeof ResizeObserver === "function" && track ? new ResizeObserver(updateEdges) : null;
    observer?.observe(track as HTMLUListElement);
    return () => {
      window.removeEventListener("resize", updateEdges);
      observer?.disconnect();
    };
  }, [updateEdges, allFilms.length]);
  function nudge(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".coverReelCard");
    const step = card ? card.getBoundingClientRect().width + 16 : track.clientWidth * 0.8;
    track.scrollBy({ left: direction * step, behavior: motion ? "smooth" : "auto" });
  }
  return <section className="coverReel" aria-label="Выбор фильма — оживлённые обложки">
    <div className="coverReelHead">
      <h2 className="coverReelKicker"><span aria-hidden="true" />ВЫБОР ФИЛЬМА</h2>
      <div className="coverReelNav">
        <button type="button" tabIndex={-1} aria-label="Предыдущая обложка" disabled={edges.start} onClick={() => nudge(-1)}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12H5m6 5-5-5 5-5" /></svg>
        </button>
        <button type="button" tabIndex={-1} aria-label="Следующая обложка" disabled={edges.end} onClick={() => nudge(1)}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5" /></svg>
        </button>
      </div>
    </div>
    <ul ref={trackRef} className="coverReelTrack" tabIndex={-1} onScroll={updateEdges}
      aria-label="Обложки фильмов — листайте стрелками или свайпом">
      {allFilms.map((film, index) => <ReelCard key={film.slug} film={film} motion={motion} index={index} />)}
    </ul>
  </section>;
}
