"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Screen } from "@/components/movie/screen";
import { People } from "@/components/movie/people";
import { loadEdition } from "@/components/movie/load-edition";
import type { Edition, Publication } from "@/data/movie/project";
import { SPOILER_LEVELS, type SpoilerLevel } from "@/lib/spoilers";
import "@/styles/movie/fonts.css";
import "@/styles/movie.css";

type Scene = { part: number; view: number };
export type Destination = Scene | { person: string } | { meeting: string; moment: number; side: number; backstage?: boolean };
type StageProps = {
  book: Publication;
  level: SpoilerLevel;
  target: Destination;
  scene?: Scene;
  close: () => void;
  visit?: (part: number, view: number) => void;
};

function SceneVisit({ book, level, point, close, nested }: Pick<StageProps, "book" | "level" | "close"> & {
  point: Scene; nested: boolean;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const [edition, setEdition] = useState<Edition>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const access = SPOILER_LEVELS.indexOf(level);
  const { part, view } = point;
  useLayoutEffect(() => {
    const dialog = box.current!;
    const prior = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    loadEdition(book.slug, access, controller.signal).then(result => {
      if (!result.stops[part]?.cues[view]) throw Error("Unavailable viewpoint");
      if (!controller.signal.aborted) setEdition(result);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [access, book.slug, part, view, attempt]);
  const label = nested ? "К героям" : "К тексту";
  return (
    <dialog className="cinemaVisit" ref={box} aria-label={book.title + " · Разбор по сценам"}
      onCancel={event => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        close();
      }}>
      <div className="movieReader">
        {edition ?
          <Screen book={book} initial={edition} localChapters visit={{ position: { part, view, access }, back: close, label }} /> :
          <div className="cinemaCurtain">
            <p role="status">{error ? "Сцена не загрузилась" : "Открываем сцену…"}</p>
            {error && <button type="button" onClick={() => { setError(false); setAttempt(n => n + 1); }}>Попробовать ещё раз</button>}
            <button type="button" className="backToArticle" onClick={close}>← {label}</button>
          </div>}
      </div>
    </dialog>
  );
}

export function CinemaStage({ book, level, target, scene, close, visit }: StageProps) {
  const direct = "part" in target;
  const point = direct ? target : scene;
  return <>
    {!direct && <People slug={book.slug} level={level} close={close} visit={visit}
      {...("meeting" in target ? target : {})}
      initialPerson={"person" in target ? target.person : undefined} />}
    {point && <SceneVisit book={book} level={level} point={point} close={close} nested={!direct} />}
  </>;
}
