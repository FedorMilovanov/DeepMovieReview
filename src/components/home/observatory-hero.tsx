"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { FilmSelection } from "@/components/home/film-selection";
import { SeamlessLoop } from "@/components/home/seamless-loop";
import { useHydrated } from "@/lib/use-hydrated";
import type { ObservatoryArtwork } from "@/data/observatory-artwork";
import type { CoverReelEntry } from "@/data/cover-reel";

import { Bench } from "./booth/bench";
import type { BoothFilm, Prop } from "./booth/types";
import { SLATE_NUMBER, SLATE_SCENE, watchPath } from "@/lib/movie-path";
import { WatchLink } from "@/components/movie/watch-link";

type Issue = BoothFilm & { slug: string };

const opening = {
  camera: [
    "С неба падает прожектор. Труман смотрит вверх. А куда смотрим мы?",
    "В объективе виден прожектор. Кто направил его на обычную улицу?",
  ],
  lamp: [
    "На тротуаре лежит прожектор. На синем корпусе кто-то оставил надпись. Что она значит?",
    "Sirius. Почему у прожектора имя звезды? Проверим объяснение, которое услышит Труман.",
  ],
  slate: [
    "Для съёмочной группы это первый дубль. А для человека по ту сторону объектива?",
    "Снято. За столом двое. Как заметить в кадре третьего?",
  ],
};

export function ObservatoryHero({
  artwork,
  films,
  issue,
}: {
  artwork: ObservatoryArtwork;
  films: CoverReelEntry[];
  issue: Issue | null;
}) {
  const [line, setLine] = useState<{ object: Prop; detail: boolean }>({ object: "camera", detail: false });
  const watch = issue && watchPath(issue.slug);
  const inscription = line.object === "lamp" && line.detail;
  const clapped = line.object === "slate" && line.detail;
  const hydrated = useHydrated();
  // One owner for optional video: the experience provider folds reduced
  // motion, Lite, forced colors, visibility AND Save-Data / 2g into
  // `ambientMedia`. The hero never re-derives that decision locally.
  const { ambientMedia, documentVisible } = useExperienceQuality();
  // Start off-screen until the IntersectionObserver confirms visibility: this
  // also lets the experience provider settle reduced-motion before any loop is
  // allowed to fetch a frame, so a reduce reader never downloads video bytes.
  const [visible, setVisible] = useState(false);
  const root = useRef<HTMLElement>(null);
  // Motion is governed by the reader's system preference, the site-wide
  // quality widget (lite stops it) and the connection — no per-hero pause
  // button is needed. `ambientMedia` is false until the provider has read
  // the connection, so no bytes move in the hydration gap.
  const motion = hydrated && ambientMedia;
  const inView = visible && documentVisible;
  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => setVisible(entries[0].isIntersecting));
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  // Navigation fix adapted from GM-02 bc5c4f7; retain the current artwork.
  const journalFocusFrame = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (journalFocusFrame.current !== null) cancelAnimationFrame(journalFocusFrame.current);
    },
    [],
  );
  function focusJournal(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    if (journalFocusFrame.current !== null) cancelAnimationFrame(journalFocusFrame.current);
    if (window.location.hash === "#films") {
      event.preventDefault();
      const journal = document.getElementById("films");
      journal?.scrollIntoView({ block: "start", behavior: motion ? "smooth" : "instant" });
      journal?.focus({ preventScroll: true });
      return;
    }
    const deadline = performance.now() + 5000;
    const attempt = () => {
      journalFocusFrame.current = null;
      if (window.location.hash === "#films") {
        const target = document.getElementById("films");
        target?.focus({ preventScroll: true });
        if (target && document.activeElement === target) return;
      }
      if (performance.now() < deadline) journalFocusFrame.current = requestAnimationFrame(attempt);
    };
    journalFocusFrame.current = requestAnimationFrame(attempt);
  }
  return (
    <>
      <section
        ref={root}
        className="observatoryHero"
        data-art={artwork.original ? "observatory" : "fallback"}
        data-scene="studio"
        data-motion={motion ? "on" : "off"}
        data-visible={inView}
        aria-labelledby="hero-title"
      >
        <div className="observatoryScene" aria-hidden="true">
          <div className="heroScene heroSceneDepth" data-active="true">
            <picture className="observatoryPicture">
              {artwork.mobile ? (
                <source media="(max-width:760px)" srcSet={artwork.mobile} sizes="100vw" />
              ) : null}
              {/* Native art direction: each WebP is already encoded and sized; do not generate a second optimization or preload both crops. */}
              <img
                src={artwork.src}
                srcSet={artwork.desktop}
                sizes="100vw"
                alt=""
                fetchPriority="high"
                decoding="async"
              />
            </picture>
            {artwork.video ? (
              <SeamlessLoop
                className="heroDepthVideo"
                src={artwork.video.src}
                poster={artwork.src}
                width={artwork.video.width}
                height={artwork.video.height}
                playing={motion && inView}
              />
            ) : null}
            <div className="observatoryShade" />
          </div>
          {/* Cinematic finishing: a gentle vignette deepens the frame and a fine
          film-grain texture gives the image analog body. Both are static
          textures (the owner's film supplies the motion), so they never
          substitute for the footage and cost no extra bytes. */}
          <div className="heroVignette" />
          <div className="heroGrain" />
        </div>
        <div className="observatoryMain">
          <div className="boothTitle">
            <p className="observatoryKicker">Журнал о кино</p>
            <h1 id="hero-title">
              За пределами <em>кадра</em>
            </h1>
          </div>
          {issue && (
            <Bench film={issue} visible={inView} onPose={(object, detail) => setLine({ object, detail })} />
          )}
          <div className="observatoryEditorial">
            <p className="observatoryPromise">
              {issue ? (
                <>
                  <strong>{issue.title}</strong>
                  <span>
                    {issue.director} · {issue.year}
                  </span>
                </>
              ) : (
                "Кино. Человек. Истина."
              )}
            </p>
            <p aria-live="polite" aria-atomic="true" className="observatoryIntro">
              {issue
                ? opening[line.object][Number(line.detail)]
                : "Как устроена сцена и почему мы верим герою?"}
            </p>
            <div className="observatoryActions">
              {issue && watch && (
                <WatchLink
                  href={watch + (inscription ? "#scene-1-2" : clapped ? `#scene-${SLATE_SCENE}-1` : "")}
                  label={inscription ? "Сверить версию" : clapped ? `К сцене ${SLATE_NUMBER}` : undefined}
                  title={issue.title}
                />
              )}
              <Link className="observatoryCta" href="#films" onClick={focusJournal}>
                Выбрать фильм
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M10 3v14m-6-6 6 6 6-6" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </section>
      <FilmSelection films={films} motion={motion && documentVisible} />
    </>
  );
}
