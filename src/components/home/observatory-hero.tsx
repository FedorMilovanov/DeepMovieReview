"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { FilmSelection, useReel } from "@/components/home/film-selection";
import { FirstAct } from "./first-act";
import { Parallel } from "./parallel";
import { Dilemma } from "./dilemma";
import { essayHash, parseEssayHash, parseStudyHash, type StudyBookmark } from "@/lib/movie/bookmark";
import { People } from "@/components/movie/people";
import { useHydrated } from "@/lib/use-hydrated";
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
  preview,
  prints,
  films,
  issue,
}: {
  preview?: CoverReelEntry[];
  prints?: Record<string, string>;
  films: CoverReelEntry[];
  issue: Issue | null;
}) {
  const [essay, setEssay] = useState<ReturnType<typeof parseEssayHash>>(null);
  const [people, setPeople] = useState<string | null>(null);
  const [destination, setDestination] = useState<StudyBookmark | null>(null);
  const reel = useReel(films, preview);
  // A hash is a location, never consent. Wait for the gated reel before
  // resolving a private title. Invalid links cannot trigger a draft request.
  useEffect(() => {
    function locate() {
      if (location.hash === "#loyalty") document.getElementById("loyalty")?.scrollIntoView();
      setDestination(parseStudyHash(location.hash));
      setEssay(parseEssayHash(location.hash));
    }
    const start = requestAnimationFrame(locate);
    window.addEventListener("popstate", locate);
    window.addEventListener("hashchange", locate);
    return () => {
      cancelAnimationFrame(start);
      window.removeEventListener("popstate", locate);
      window.removeEventListener("hashchange", locate);
    };
  }, []);
  const linked = destination && reel.some((f) => f.slug === destination.slug && f.parallel)
    ? destination : undefined;
  function dismiss() {
    if (location.hash.startsWith("#study/"))
      history.replaceState(history.state, "", location.pathname + location.search);
    setDestination(null);
    setPeople(null);
  }
  const choices = reel.filter((f) => f.slug === issue?.slug || f.parallel?.instrument === "dial");
  const [slug, setSlug] = useState(issue?.slug);
  const reading = essay && choices.find((f) =>
    f.slug === essay.slug && f.parallel?.essay?.views.some((v) => v.id === essay.view));
  function openEssay(film: CoverReelEntry, view = film.parallel?.essay?.views[0].id) {
    if (!view) return;
    history.replaceState(history.state, "", essayHash(film.slug, view));
    setEssay({ slug: film.slug, view });
  }
  function closeEssay() {
    history.replaceState(history.state, "", location.pathname + location.search);
    if (reading) setSlug(reading.slug);
    setEssay(null);
  }
  const current = reading ?? choices.find((f) => f.slug === slug) ?? choices[0];
  const racing = current?.parallel?.instrument === "dial";
  const [pose, setPose] = useState<{ object: Prop | "dial"; detail: boolean }>({
    object: "camera",
    detail: false,
  });
  const watch = current && watchPath(current.slug);
  const inscription = pose.object === "lamp" && pose.detail;
  const clapped = pose.object === "slate" && pose.detail;
  const hydrated = useHydrated();
  const { ambientMedia, documentVisible } = useExperienceQuality();
  const [visible, setVisible] = useState(false);
  const root = useRef<HTMLElement>(null);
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
        id="studio"
        tabIndex={-1}
        data-art={racing ? "garage" : "studio"}
        data-scene="studio"
        data-motion={motion ? "on" : "off"}
        data-visible={inView}
        aria-labelledby="hero-title"
      >
        <div className="observatoryScene" aria-hidden="true">
          <div className="heroGrain" />
        </div>
        <div className="observatoryMain">
          <div className="boothTitle">
            <p className="observatoryKicker">Разборы фильмов · Поступки и вера</p>
            <h1 id="hero-title">
              На чьей <em>мы стороне?</em>
            </h1>
            {choices.length > 1 && (
              <div className="filmPicker" role="group" aria-label="Выберите фильм">
                {choices.map((f) => (
                  <button
                    type="button"
                    key={f.slug}
                    aria-pressed={current === f}
                    onClick={() => {
                      if (current === f) return;
                      setSlug(f.slug);
                      setPose({
                        object: f.parallel?.instrument === "dial" ? "dial" : "camera",
                        detail: false,
                      });
                    }}
                  >
                    <picture>
                      <img src={f.poster} width={74} height={48} alt="" />
                    </picture>
                    <span>
                      {f.title}
                      <small>
                        {f.year}
                        {!f.href && " · Черновик"}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            )}
            {current && (
              <div className="observatoryPromise" aria-live="polite">
                {choices.length < 2 && (
                  <strong>
                    {current.title} · {current.year}
                  </strong>
                )}
                <p>{current.parallel?.subject ?? current.teaser}</p>
              </div>
            )}
          </div>
          {issue && (
            <Bench
              key={current?.slug}
              film={issue}
              racing={racing}
              prints={prints}
              visible={inView && !people && !linked && !reading}
              onPose={(object, detail) => setPose({ object, detail })}
            />
          )}
          <div className="observatoryEditorial">
            <p aria-live="polite" aria-atomic="true" className="observatoryIntro">
              {issue
                ? (pose.object === "dial" ? current?.parallel?.prompts : opening[pose.object])?.[
                    Number(pose.detail)
                  ]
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
              {racing && current && (
                <button className="movieWatchLink" type="button" onClick={() => openEssay(current)}>
                  Первая гонка
                </button>
              )}
              {hydrated && current && (
                <button className="peopleLink" type="button" onClick={() => setPeople(current.slug)}>
                  Герои и выбор <span aria-hidden="true">↗</span>
                </button>
              )}
              {racing ? (
                <a href="#parallel" className="observatoryCta">
                  Сравнить фильмы ↓
                </a>
              ) : (
                <Link className="observatoryCta" href="#films" onClick={focusJournal}>
                  Выбрать фильм
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M10 3v14m-6-6 6 6 6-6" />
                  </svg>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
      {reading && essay && (
        <FirstAct film={reading} offline={!!preview} close={closeEssay} onPeople={setPeople}
          view={essay.view} select={(view) => openEssay(reading, view)} />
      )}
      {hydrated && <Dilemma films={choices} onSelect={setDestination} />}
      <FilmSelection offline={!!preview} onRead={openEssay} films={reel} motion={motion && documentVisible} />
      <Parallel films={reel} offline={!!preview} onPeople={setPeople} />
      {linked ? (
        <People key={JSON.stringify(linked)} slug={linked.slug} close={dismiss} destination={linked} />
      ) : people && <People slug={people} close={dismiss} />}
    </>
  );
}
