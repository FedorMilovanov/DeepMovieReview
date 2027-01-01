"use client";

import { focusAnchor } from "./focus-anchor";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ObservatoryArtwork } from "@/data/observatory-artwork";
import { SeamlessLoop } from "./seamless-loop";

export function Prologue({ artwork, motion, covered, articles, heroes }: {
  artwork: ObservatoryArtwork;
  motion: boolean;
  covered: boolean;
  articles: boolean;
  heroes: boolean;
}) {
  const opening = useRef<HTMLElement>(null);
  const [present, setPresent] = useState(false);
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
          <img alt="" fetchPriority="high" src={artwork.src} srcSet={artwork.desktop} width={1280} height={720} />
        </picture>
        {artwork.video && <SeamlessLoop {...artwork.video} poster={artwork.src}
          className="openingLoop" playing={motion && present && !covered} />}
      </div>
      <div className="openingCopy">
        <p className="openingRubric">Кино под капотом</p>
        <h1 id="hero-title">За пределами <em>кадра</em></h1>
        <p className="openingLead">Экран гаснет. Что остаётся с нами?</p>
        <p className="openingAbout">
          MOVIE — журнал о кино и человеке. Разбираем фильмы по сценам, спорим о мотивах героев
          и размышляем о добре и зле в свете Писания.
        </p>
        <nav className="openingRail" aria-label="Разделы журнала">
          <Link onClick={focusAnchor} href="#films"><span aria-hidden="true">↓</span> Разборы по сценам</Link>
          {heroes && <Link onClick={focusAnchor} href="#heroes">Герои</Link>}
          <Link onClick={focusAnchor} href="#studio">Киностудия</Link>
          {articles && <Link onClick={focusAnchor} href="#articles">Статьи</Link>}
        </nav>
      </div>
    </section>
  );
}
