"use client";

import Link from "next/link";
import { withView } from "@/lib/movie/bookmark";
import type { CoverReelEntry } from "@/data/cover-reel";
import { Modal } from "@/components/movie/modal";
import { StudyNotes } from "./parallel";

export function FirstAct({
  film,
  view,
  select,
  close,
  offline,
  onPeople,
}: {
  film: CoverReelEntry;
  view: string;
  select: (id: string) => void;
  close: () => void;
  offline: boolean;
  onPeople?: (slug: string) => void;
}) {
  const study = film.parallel;
  if (!study?.essay) return null;
  const { essay } = study;
  const angle = essay.views.find((v) => v.id === view);
  if (!angle) return null;
  return (
    <Modal label={film.title + " · " + film.year} variant="firstAct" close={close}>
      <picture>
        <img src={film.poster} alt="" />
      </picture>
      <article>
        <p className="actStatus">Черновик по вторичным источникам · Без финала</p>
        <h2>{essay.title}</h2>
        <p>{essay.lead}</p>
        <div className="parallelSteps" role="group" aria-label="Две точки зрения">
          {essay.views.map((v) => (
            <button key={v.label} type="button" aria-pressed={angle === v} onClick={() => select(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <h3>{angle.heading}</h3>
          <p>{angle.text}</p>
        </div>
        <p>{essay.conclusion}</p>
        <StudyNotes evidence={essay} provisional={study.provisional} summary="Проверить основание" />
        {onPeople && (
          <button
            type="button"
            className="peopleLink"
            onClick={() => {
              onPeople(film.slug);
            }}
          >
            Герои и выбор
          </button>
        )}
        {offline ? (
          <p className="actStatus">В этой копии доступен разбор гонки. Четыре части исследования открываются на сайте предпросмотра.</p>
        ) : (
          <Link prefetch={false} href={withView(study.dive, angle.id)}>
            Все четыре части исследования ↗
          </Link>
        )}
        <button type="button" className="boothAction" onClick={close}>
          Вернуться к фильмам
        </button>
      </article>
    </Modal>
  );
}
