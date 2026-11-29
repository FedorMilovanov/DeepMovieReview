import Image from "next/image";
import Link from "next/link";
import type { FilmIndexEntry } from "@/lib/film-index";
import styles from "./journal-lead.module.css";

/**
 * The journal's cover story, not a second catalogue: one issue, one entrance,
 * and a second door for the reader who wants to begin with the instrument.
 * Every string comes from the validated index projection; the cover is marked
 * as an editorial illustration, never as a frame of the film.
 */
export function JournalLead({
  film,
  session,
  showIndexNote = false,
}: {
  film: FilmIndexEntry;
  session?: { href: string; number: string; title: string };
  /** With one published issue there is no catalogue yet; say so instead of an empty list. */
  showIndexNote?: boolean;
}) {
  return (
    <article className={styles.lead} aria-labelledby="journal-lead-title">
      {film.coverSrc ? (
        <Link className={styles.cover} href={`/films/${film.slug}`} tabIndex={-1} aria-hidden="true">
          <Image
            src={film.coverSrc}
            alt=""
            fill
            priority={false}
            sizes="(max-width: 860px) calc(100vw - 2.2rem), 58vw"
          />
          <span className={styles.coverRule} />
        </Link>
      ) : null}
      <div className={styles.copy}>
        <p className={styles.kicker}>
          Выпуск 01 <span aria-hidden="true">·</span> {film.year}
        </p>
        <h3 id="journal-lead-title" className={styles.title}>
          <Link href={`/films/${film.slug}`}>{film.title}</Link>
        </h3>
        {film.originalTitle && film.originalTitle !== film.title ? (
          <p className={styles.original}>{film.originalTitle}</p>
        ) : null}
        {film.teaser ? <p className={styles.teaser}>{film.teaser}</p> : null}
        <div className={styles.actions}>
          <Link className={styles.enter} href={`/films/${film.slug}`}>
            Войти в выпуск <span aria-hidden="true">→</span>
          </Link>
          {session ? (
            <Link className={styles.session} href={session.href}>
              {session.number} · {session.title}
            </Link>
          ) : null}
        </div>
        <p className={styles.note}>Обложка — редакционная иллюстрация, не кадр фильма.</p>
        {showIndexNote ? (
          <p className={styles.nextIssue}>
            Индекс выпусков откроется со следующим номером. Сейчас в журнале один разбор и один сеанс.
          </p>
        ) : null}
      </div>
    </article>
  );
}
