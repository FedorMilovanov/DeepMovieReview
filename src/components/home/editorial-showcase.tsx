"use client";

import Link from "next/link";
import { useState } from "react";
import { LivingFrame } from "@/components/living-frame";
import {
  planShowcaseSelection,
  type ShowcaseEntry,
} from "@/data/editorial-showcase";

/**
 * Editorial Film Showcase (owner-approved exploration, 2026-12-08).
 *
 * The strong editorial hero returns BELOW the cinematic entrance and the
 * animated cover reel, as a universal multi-film spread — not a hardcoded
 * Truman block. The spread is a projection over the validated registry: a film
 * without ready media still appears (honest fallback credit), and a draft is
 * labelled but never linked.
 *
 * Interaction contract (owner): hover/focus is a delicate preview only; an
 * explicit click/tap/keyboard activates a film; opening the review is always
 * an explicit link; no autoplay flipping and no scroll capture. The reel's
 * direct card links are untouched.
 *
 * Two comparable compositions (owner's A/B):
 *   variant="cards"    — (A) a row of shared selection cards + one large panel;
 *   variant="controls" — (B) a compact index/title/arrows nav inside the spread.
 */

type Props = {
  films: ShowcaseEntry[];
  variant?: "cards" | "controls";
};

function ShowcasePanel({ entry }: { entry: ShowcaseEntry }) {
  return (
    <div className="heroGrid" key={entry.slug}>
      <div className="heroCopy" data-long-title={entry.title.length > 28 || undefined}>
        <p className="kicker">
          {entry.year} · {entry.director}
          {entry.genre.length ? ` · ${entry.genre.join(", ")}` : null}
        </p>
        <h2 id="editorial-showcase-title">{entry.title}</h2>
        <p className="lede">{entry.premise}</p>
        <p className="heroFilmQuestion">{entry.thesisQuestion}</p>
        <div className="heroActions">
          {entry.href ? (
            <>
              <Link className="buttonPrimary" href={entry.href}>Открыть разбор</Link>
              {entry.hasArticle ? (
                <Link className="buttonGhost" href={`${entry.href}/article`}>Читать текст</Link>
              ) : null}
            </>
          ) : (
            <span className="showcaseStatus" data-state="draft">{entry.statusLabel}</span>
          )}
        </div>
      </div>
      <div className="heroVisual">
        <LivingFrame
          art={entry.art.src}
          alt={entry.art.alt}
          metaLeft="Иллюстрация"
          metaRight={entry.art.credit === "editorial" ? "редакционная" : "платформенная"}
          label={`Иллюстрация к разбору «${entry.title}»: рисунок, не кадр фильма`}
          className="heroFilmFrame"
          sizes="(max-width: 900px) 100vw, 52vw"
          tilt
        />
        <p className="heroArtCredit">
          {entry.art.credit === "editorial"
            ? "Редакционная ИИ-иллюстрация, не кадр фильма."
            : "Платформенная иллюстрация, не кадр фильма."}
        </p>
      </div>
    </div>
  );
}

export function EditorialShowcase({ films, variant = "cards" }: Props) {
  const plan = planShowcaseSelection(films.length);
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<number | null>(null);
  const visible = films.slice(0, plan.visibleCount);
  const activeIndex = Math.min(preview ?? selected, films.length - 1);
  const active = films[activeIndex];

  if (plan.mode === "prelaunch" || !active) {
    return (
      <section className="editorialShowcase heroFilmSection sectionShell" data-mode="prelaunch"
        aria-labelledby="editorial-showcase-title">
        <p className="sectionIndex">Избранный разбор</p>
        <h2 id="editorial-showcase-title">Первый проверенный разбор готовится.</h2>
        <p className="sectionIntro">
          Незавершённые фильмы и рабочие гипотезы остаются в предпросмотре; статус публикации
          и основания каждого разбора указаны в реестре.
        </p>
      </section>
    );
  }

  return (
    <section
      className={`editorialShowcase heroSection heroFilmSection sectionShell${variant === "controls" ? " showcaseVariantControls" : " showcaseVariantCards"}`}
      data-mode={plan.mode}
      data-variant={variant}
      data-active-slug={active.slug}
      aria-labelledby="editorial-showcase-title"
    >
      <div className="eyebrow">Исследование кино через библейскую картину мира · избранный разбор</div>

      {plan.mode !== "single" && variant === "cards" ? (
        <ul className="showcasePicker" aria-label="Выбор фильма для редакционного разворота">
          {visible.map((film, index) => (
            <li key={film.slug}>
              <button
                type="button"
                className="showcaseCard"
                aria-pressed={index === selected}
                data-active={index === activeIndex || undefined}
                onClick={() => { setPreview(null); setSelected(index); }}
                onMouseEnter={() => setPreview(index)}
                onMouseLeave={() => setPreview(null)}
                onFocus={() => setPreview(index)}
                onBlur={() => setPreview(null)}
              >
                <span className="showcaseCardIndex" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className="showcaseCardTitle">{film.title}</span>
                <span className="showcaseCardMeta">
                  <small>{film.year}</small>
                  <small data-state={film.status}>{film.statusLabel}</small>
                </span>
              </button>
            </li>
          ))}
          {plan.overflow > 0 ? (
            <li className="showcaseOverflow">
              <Link href="/films">Все фильмы<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5" /></svg></Link>
            </li>
          ) : null}
        </ul>
      ) : null}

      {plan.mode !== "single" && variant === "controls" ? (
        <div className="showcaseControls">
          <p className="showcaseControlsLabel" aria-live="polite">
            <span aria-hidden="true">{String(activeIndex + 1).padStart(2, "0")} / {String(films.length).padStart(2, "0")}</span>
            <strong>{active.title}</strong>
          </p>
          <div className="showcaseControlsNav">
            <button
              type="button"
              aria-label="Предыдущий разбор"
              disabled={activeIndex <= 0}
              onClick={() => { setPreview(null); setSelected(Math.max(0, activeIndex - 1)); }}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12H5m6 5-5-5 5-5" /></svg>
            </button>
            <button
              type="button"
              aria-label="Следующий разбор"
              disabled={activeIndex >= films.length - 1}
              onClick={() => { setPreview(null); setSelected(Math.min(films.length - 1, activeIndex + 1)); }}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5" /></svg>
            </button>
          </div>
          {plan.overflow > 0 ? (
            <Link className="showcaseOverflowLink" href="/films">Все фильмы →</Link>
          ) : null}
        </div>
      ) : null}

      <ShowcasePanel entry={active} />
    </section>
  );
}
