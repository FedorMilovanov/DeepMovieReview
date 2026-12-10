"use client";

import { useState } from "react";
import Link from "next/link";
import { LivingFrame } from "@/components/living-frame";
import type { CoverReelEntry } from "@/data/cover-reel";

/** Editorial showcase: one film at a time, no autoplay, no draft links.
 * Reuses the original Living Frame instead of another motion engine. */
export function FeaturedFilm({ films, motion }: { films: CoverReelEntry[]; motion: boolean }) {
  const [index, setIndex] = useState(0);
  const position = index < films.length ? index : 0;
  const film = films[position];
  if (!film) return null;
  const published = Boolean(film.href);
  const artwork = film.featuredArt;
  const label = String(position + 1).padStart(2, "0") + " / " + String(films.length).padStart(2, "0");
  function step(direction: -1 | 1) {
    setIndex(current => ((current < films.length ? current : 0) + direction + films.length) % films.length);
  }
  return <section className="featuredFilm" aria-labelledby="featured-film-title">
    <div className="featuredFilmInner">
      <div className="featuredFilmHead">
        <p className="featuredFilmKicker"><span aria-hidden="true" />ИЗБРАННЫЙ ФИЛЬМ</p>
        <div className="featuredFilmNav" aria-label="Выбор избранного фильма">
          <button type="button" aria-label="Предыдущий избранный фильм" aria-controls="featured-film-content" disabled={films.length < 2} onClick={() => step(-1)}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12H5m6 5-5-5 5-5"/></svg>
          </button>
          <span className="featuredFilmCount" role="status" aria-atomic="true"><span className="visuallyHidden">{film.title} · </span>{label}</span>
          <button type="button" aria-label="Следующий избранный фильм" aria-controls="featured-film-content" disabled={films.length < 2} onClick={() => step(1)}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5"/></svg>
          </button>
        </div>
      </div>
      <div className="featuredFilmGrid" id="featured-film-content" data-availability={published ? "published" : "upcoming"}>
        <div className="featuredFilmVisual">
          <LivingFrame key={film.slug} className="featuredFilmFrame" art={artwork?.src ?? film.poster}
            alt={artwork?.alt ?? ("Иллюстрация к фильму «" + film.title + "», не кадр из фильма")}
            sizes="(max-width: 760px) 90vw, (max-width: 1440px) 55vw, 800px"
            objectPosition={artwork ? (artwork.focalX * 100) + "% " + (artwork.focalY * 100) + "%" : undefined}
            tilt={published && motion} parallax={published && motion}
          />
          <p className="featuredFilmCredit">Редакционная иллюстрация, не кадр из фильма.</p>
        </div>
        <div className="featuredFilmCopy">
          <p className="featuredFilmMeta">{film.year} <span aria-hidden="true">·</span> {film.statusLabel}</p>
          <h2 id="featured-film-title">{film.title}</h2>
          {published && film.teaser ? <p className="featuredFilmTeaser">{film.teaser}</p> : null}
          {film.href
            ? <Link className="featuredFilmRead" href={film.href}>Открыть разбор <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5"/></svg></Link>
            : <p className="featuredFilmPending">Разбор готовится к публикации.</p>}
        </div>
      </div>
    </div>
  </section>;
}
