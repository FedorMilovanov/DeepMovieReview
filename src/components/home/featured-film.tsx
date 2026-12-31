"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LivingFrame } from "@/components/living-frame";
import { WatchLink } from "@/components/movie/watch-link";
import type { CoverReelEntry } from "@/data/cover-reel";
import { watchPath } from "@/lib/movie-path";
import { accessibleImageAlt } from "@/lib/presentation-labels";

/** Editorial showcase: one film at a time, no autoplay, no draft links.
 * Reuses the original Living Frame instead of another motion engine. */
export function FeaturedFilm({ films, motion }: { films: CoverReelEntry[]; motion: boolean }) {
  const [index, setIndex] = useState(0);
  const [attemptedSlug, setAttemptedSlug] = useState<string | null>(null);
  const artworkRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<HTMLParagraphElement>(null);
  const feedbackAnimations = useRef<Animation[]>([]);
  const position = index < films.length ? index : 0;
  const film = films[position];
  // Cancel feedback if motion policy changes, a slide changes, or we unmount.
  useEffect(() => {
    const animations = feedbackAnimations;
    return () => {
      animations.current.forEach(animation => animation.cancel());
      animations.current = [];
    };
  }, [film?.slug, motion]);
  if (!film) return null;
  const published = Boolean(film.href);
  const watchHref = published ? watchPath(film.slug) : null;
  const artwork = film.featuredArt;
  const label = String(position + 1).padStart(2, "0") + " / " + String(films.length).padStart(2, "0");
  function showUnavailable() {
    if (!film || film.href) return;
    setAttemptedSlug(film.slug);
    feedbackAnimations.current.forEach(animation => animation.cancel());
    feedbackAnimations.current = [];
    if (!motion || window.matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)").matches) return;
    // One finite, repeatable refusal gesture. No remount, timers, reflow,
    // autoplay, or changes to the Living Frame's internal media transform.
    const frames = [0, -5, 5, -3, 3, -1, 0].map(x => ({ transform: `translateX(${x}px)` }));
    for (const element of [artworkRef.current, pendingRef.current]) {
      if (element && typeof element.animate === "function") {
        feedbackAnimations.current.push(element.animate(frames, { duration: 360, easing: "ease-out" }));
      }
    }
  }
  function step(direction: -1 | 1) {
    setAttemptedSlug(null);
    setIndex(current => ((current < films.length ? current : 0) + direction + films.length) % films.length);
  }
  return <section className="featuredFilm" aria-labelledby="featured-film-title">
    <div className="featuredFilmInner">
      <div className="featuredFilmHead">
        <p className="featuredFilmKicker"><span aria-hidden="true" />ИЗБРАННЫЙ ФИЛЬМ</p>
      </div>
      <div className="featuredFilmGrid" id="featured-film-content" data-availability={published ? "published" : "upcoming"} data-feedback={!published && attemptedSlug === film.slug ? "true" : undefined}>
        <div className="featuredFilmVisual">
          <div className="featuredFilmArtwork" ref={artworkRef}>
          <LivingFrame key={film.slug} className="featuredFilmFrame" art={artwork?.src ?? film.poster}
            alt={accessibleImageAlt(artwork?.alt ?? `Обложка фильма «${film.title}».`)}
            sizes="(max-width: 760px) 90vw, (max-width: 1440px) 55vw, 800px"
            objectPosition={artwork ? (artwork.focalX * 100) + "% " + (artwork.focalY * 100) + "%" : undefined}
            tilt={published && motion} parallax={published && motion}
          />
          {!published ? <button type="button" className="featuredFilmUnavailable" aria-describedby="featured-film-pending" onClick={showUnavailable}>
            <span className="visuallyHidden">Проверить доступность разбора «{film.title}»</span>
          </button> : null}
          </div>
          <p className="featuredFilmCredit" aria-hidden="true">Редакционная иллюстрация, не кадр из фильма.</p>
        </div>
        <div className="featuredFilmCopy">
          <p className="featuredFilmMeta">{film.year} <span aria-hidden="true">·</span> {film.statusLabel}</p>
          <h2 id="featured-film-title">{film.title}</h2>
          {published && film.teaser ? <p className="featuredFilmTeaser">{film.teaser}</p> : null}
          {film.href
            ? <div className="featuredFilmActions">
                {watchHref ? <WatchLink href={watchHref} title={film.title} /> : null}
                <Link className="featuredFilmRead" href={film.href}>{watchHref ? "Читать статью" : "Открыть разбор"} <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5"/></svg></Link>
              </div>
            : <p id="featured-film-pending" ref={pendingRef} className="featuredFilmPending">Разбор готовится к публикации.</p>}
          <span className="visuallyHidden" role="status">{!published && attemptedSlug === film.slug ? "Разбор пока недоступен." : ""}</span>
          <div className="featuredFilmNav" role="group" aria-label="Выбор избранного фильма">
            <button type="button" aria-label="Предыдущий избранный фильм" aria-controls="featured-film-content" disabled={films.length < 2} onClick={() => step(-1)}>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12H5m6 5-5-5 5-5"/></svg>
            </button>
            <span className="featuredFilmCount" role="status" aria-atomic="true"><span className="visuallyHidden">{film.title} · </span>{label}</span>
            <button type="button" aria-label="Следующий избранный фильм" aria-controls="featured-film-content" disabled={films.length < 2} onClick={() => step(1)}>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5"/></svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>;
}
