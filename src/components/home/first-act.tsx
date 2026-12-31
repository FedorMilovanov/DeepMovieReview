"use client";

import Link from "next/link";
import { useState } from "react";
import type { CoverReelEntry } from "@/data/cover-reel";
import { Modal } from "@/components/movie/modal";
import { StudyNotes } from "./parallel";

export function FirstAct({
  film,
  close,
  offline,
  onPeople,
}: {
  film: CoverReelEntry;
  close: () => void;
  offline: boolean;
  onPeople?: (slug: string) => void;
}) {
  const [selected, setSelected] = useState(0);
  const study = film.parallel;
  if (!study?.essay) return null;
  const { essay } = study;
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
          {essay.views.map((v, i) => (
            <button key={v.label} type="button" aria-pressed={i === selected} onClick={() => setSelected(i)}>
              {v.label}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <h3>{essay.views[selected].heading}</h3>
          <p>{essay.views[selected].text}</p>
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
        {!offline && (
          <Link prefetch={false} href={study.dive}>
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
