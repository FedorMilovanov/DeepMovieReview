import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { FilmMediaFrame } from "@/components/film-media-frame";
import type { ShellFilm } from "@/lib/content";
import styles from "./film-dossier-entry.module.css";

type FilmDossierEntryProps = {
  film: ShellFilm;
  articleHref?: string;
  makingHref?: string;
  startHref: string;
};

/** An entry into the canonical dossier, not another editorial summary. */
export function FilmDossierEntry({ film, articleHref, makingHref, startHref }: FilmDossierEntryProps) {
  return (
    <section className={`sectionShell ${styles.entry}`} aria-labelledby="film-title">
      <Breadcrumbs trail={[{ label: "Фильмы", href: "/films" }, { label: film.title }]} />
      <div className={styles.cover}>
        <div className={styles.copy}>
          <div className={styles.eyebrow}><span className={styles.dot} aria-hidden="true" />Кино / Интерактивное досье</div>
          <p className={styles.original}>{film.originalTitle ?? film.director} · {film.year}</p>
          <h1 id="film-title">{film.title}</h1>
          <p className={styles.premise}>{film.premise}</p>
          <dl className={styles.facts}>
            <div><dt>Режиссёр</dt><dd>{film.director}</dd></div>
            <div><dt>Хронометраж</dt><dd>{film.runtime}</dd></div>
            <div><dt>Жанр</dt><dd>{film.genre.join(" / ")}</dd></div>
          </dl>
          <div className={styles.actions}>
            <a className={styles.primary} href={startHref}>Начать исследование <span aria-hidden="true">↗</span></a>
            {articleHref ? <Link className={styles.secondary} href={articleHref}>Читать эссе <span aria-hidden="true">→</span></Link> : null}
          </div>
          {makingHref ? <Link className={styles.making} href={makingHref}>Как создавался фильм ↗</Link> : null}
        </div>
        <div className={styles.art}>
          <FilmMediaFrame slug={film.slug} variant="hero" />
          <span className={styles.artLabel}>Редакционная ИИ-иллюстрация · не кадр фильма</span>
        </div>
      </div>
      <div className={styles.question}>
        <span>Вопрос фильма</span>
        <p>{film.thesisQuestion}</p>
        <span className={styles.questionArrow} aria-hidden="true">↓</span>
      </div>
    </section>
  );
}
