"use client";

import { useHydrated } from "@/lib/use-hydrated";
import { focusAnchor } from "./focus-anchor";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ObservatoryArtwork } from "@/data/observatory-artwork";
import { SeamlessLoop } from "./seamless-loop";

export function Prologue({ artwork, motion, covered }: {
  artwork: ObservatoryArtwork;
  motion: boolean;
  covered: boolean;
}) {
  const interactive = useHydrated();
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
          {artwork.mobile && <source media="(max-width: 700px)" srcSet={artwork.mobile} />}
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
          MOVIE — журнал о кино и человеке. В статьях и разборах сцен мы исследуем мотивы героев,
          сравниваем фильмы и размышляем о добре и зле в свете Писания.
        </p>
        <nav className="openingRail" aria-label="Разделы журнала">
          <Link onClick={focusAnchor} href="#studio"><span aria-hidden="true">↓</span> В киностудию</Link>
          <Link onClick={focusAnchor} href="#films">Статьи</Link>
          {interactive && <Link onClick={focusAnchor} href="#loyalty">Атлас дилемм</Link>}
        </nav>
      </div>
    </section>
  );
}
