"use client";

import { studyHash } from "@/lib/movie/bookmark";
import { focusAnchor } from "./focus-anchor";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ObservatoryArtwork } from "@/data/observatory-artwork";
import type { CoverReelEntry } from "@/data/cover-reel";
import { SeamlessLoop } from "./seamless-loop";

export function Prologue({ artwork, films, motion, covered, onRead }: {
  artwork: ObservatoryArtwork;
  films: CoverReelEntry[];
  motion: boolean;
  covered: boolean;
  onRead: (film: CoverReelEntry) => void;
}) {
  const opening = useRef<HTMLElement>(null);
  const [present, setPresent] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!opening.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setPresent(entry.intersectionRatio >= 0.28),
      { threshold: [0, 0.28] });
    observer.observe(opening.current);
    return () => observer.disconnect();
  }, []);
  return (
    <section className="prologue" ref={opening} aria-labelledby="hero-title">
      <div className="prologueLight" aria-hidden="true">
        <picture>
          {artwork.mobile && <source media="(max-width: 700px)" srcSet={artwork.mobile} />}
          <img alt="" fetchPriority="high" src={artwork.src} srcSet={artwork.desktop} width={1280} height={720} />
        </picture>
        {artwork.video && <SeamlessLoop {...artwork.video} poster={artwork.src}
          className="openingLoop" playing={motion && present && !covered && !paused} />}
      </div>
      <div className="openingCopy">
        <p className="openingRubric">Кино · Психология · Вера</p>
        <h1 id="hero-title">На чьей <em>мы стороне?</em></h1>
        <p className="openingLead">Может ли друг искренне заботиться о тебе и годами тебя обманывать?</p>
        <div className="openingStories" aria-label="Исследовать отношения героев" role="group">
          {films.map(film => (
            <a key={film.slug} href={studyHash({ slug: film.slug, key: "friend", moment: 0, side: 0 })} aria-haspopup="dialog" onClick={event => {
              if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
              event.preventDefault();
              onRead(film);
            }}>
              <picture><img src={film.poster} width={film.width} height={film.height} alt="" /></picture>
              <span>
                <strong>{film.title}</strong>
                <small>{film.parallel?.pairTitle}{!film.href && " · Черновик"}</small>
              </span>
              <span className="takeArrow" aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </div>
      <div className="openingRail">
        <Link onClick={focusAnchor} href="#studio"><span aria-hidden="true">↓</span> В киностудию</Link>
        <Link onClick={focusAnchor} href="#loyalty">Атлас дилемм</Link>
        {motion && artwork.video && (
          <button type="button" className="openingPause" onClick={() => setPaused(!paused)}
            aria-label={paused ? "Включить заставку" : "Остановить заставку"}>
            <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d={paused ? "M6 3l11 7-11 7Z" : "M5 4h3v12H5zM12 4h3v12h-3z"} />
            </svg>
          </button>
        )}
      </div>
    </section>
  );
}
