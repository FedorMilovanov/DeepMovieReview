"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { FilmSelection, useReel } from "@/components/home/film-selection";
import { focusAnchor as focusJournal } from "./focus-anchor";
import { IssueShelf } from "./issue-shelf";
import { Prologue } from "./prologue";
import type { ObservatoryArtwork } from "@/data/observatory-artwork";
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
  artwork,
  portraits,
  preview,
  prints,
  films,
  issue,
}: {
  artwork: ObservatoryArtwork;
  portraits?: React.ReactNode;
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
  function selectFilm(film: CoverReelEntry) {
    if (film.slug === slug) return;
    setSlug(film.slug);
    setPose({ object: film.parallel?.instrument === "dial" ? "dial" : "camera", detail: false });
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
    // Loading the 3D scene while just the top of the studio is visible
    // competes with the two films playing directly above it.
    const table = root.current.querySelector(".boothTable") ?? root.current;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.4),
      { threshold: [0, 0.4] });
    observer.observe(table);
    return () => observer.disconnect();
  }, [current?.slug]);
  return (
    <>
      <Prologue artwork={artwork} motion={motion && documentVisible} covered={!!(people || linked || reading)} articles={!preview} heroes={!!portraits} />
      <FilmSelection offline={!!preview} onRead={openEssay} films={reel} motion={motion && documentVisible} />
      {portraits}
      <section
        ref={root}
        className="observatoryHero"
        id="studio"
        tabIndex={-1}
        data-art={racing ? "garage" : "studio"}
        data-scene="studio"
        data-motion={motion ? "on" : "off"}
        data-visible={inView}
        aria-labelledby="studio-title"
      >
        <div className="observatoryScene" aria-hidden="true">
          <div className="heroGrain" />
        </div>
        <div className="observatoryMain">
          <div className="boothTitle">
            <p className="observatoryKicker">Киностудия</p>
            <h2 id="studio-title">Внутри <em>сцены</em></h2>
            {choices.length > 1 && (
              <div className="filmPicker" role="group" aria-label="Выберите фильм">
                {choices.map((f, index) => (
                  <button
                    type="button"
                    key={f.slug}
                    aria-pressed={current === f}
                    onClick={() => selectFilm(f)}
                  >
                    <span className="filmNumber" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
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
                <Link href="#parallel" onClick={focusJournal} className="observatoryCta">
                  Сравнить фильмы ↓
                </Link>
              ) : (
                <Link className="observatoryCta" href="#films" onClick={focusJournal}>
                  Выбрать фильм
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M10 17V3m-6 6 6-6 6 6" />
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
      {!preview && <IssueShelf announce={false} />}
      {hydrated && <Dilemma films={choices} onSelect={setDestination} />}
      <Parallel films={reel} offline={!!preview} onPeople={setPeople} onStory={film => {
        selectFilm(film);
        setDestination({ slug: film.slug, key: "friend", moment: 0, side: 0 });
      }} />
      {linked ? (
        <People key={JSON.stringify(linked)} slug={linked.slug} close={dismiss} destination={linked} />
      ) : people && <People slug={people} close={dismiss} />}
    </>
  );
}
