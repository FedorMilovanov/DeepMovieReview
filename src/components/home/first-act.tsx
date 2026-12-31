"use client";

import Link from "next/link";
import { useState } from "react";
import type { CoverReelEntry } from "@/data/cover-reel";
import { Modal } from "@/components/movie/modal";

export function FirstAct({
  film,
  close,
  offline,
}: {
  film: CoverReelEntry;
  close: () => void;
  offline: boolean;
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
        <details>
          <summary>Проверить основание</summary>
          {study.notes.map((n) => (
            <p key={n.id}>
              <strong>{n.label}.</strong> {n.text}
            </p>
          ))}
          <p>Порядок событий и детали ещё предстоит сверить с копией фильма.</p>
        </details>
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
