/**
 * ReaderEntryCTA — изолированный прототип «входа читателя» в разбор фильма.
 *
 * Назначение:primary CTA на главной, ведущий напрямую в статью (не на досье),
 * с визуальным мостом — одной строкой смысла и одним кадром.
 *
 * Не конфликтует с существующим кодом: новый файл, не меняет page.tsx,
 * не зависит от новых пакетов. Может быть смонтирован на главной независимо.
 *
 * Версия: omega-w01 / Reader Path prototype
 */

import Link from "next/link";
import styles from "./reader-entry-cta.module.css";

export interface ReaderEntryCTAProps {
  filmSlug: string;
  filmTitle: string;
  premise: string;
  firstFrameSrc?: string;
  // Альтернативный текст кадра должен поставляться из зарегистрированной
  // записи ассета/происхождения (provenance record), а не изобретаться здесь.
  firstFrameAlt?: string;
}

export function ReaderEntryCTA({
  filmSlug,
  filmTitle,
  premise,
  firstFrameSrc,
  firstFrameAlt,
}: ReaderEntryCTAProps) {
  return (
    <section className={styles.readerEntryCTA} aria-label="Вход в разбор фильма">
      <div className={styles.wrapper}>
        <div className={styles.text}>
          <h2 className={styles.heading}>Начните с разбора</h2>
          <p className={styles.premise}>{premise}</p>
          <Link
            href={`/films/${filmSlug}/article`}
            className={styles.button}
          >
            Читать разбор «{filmTitle}»
          </Link>
        </div>
        {firstFrameSrc && (
          <figure className={styles.frame}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={firstFrameSrc}
              alt={firstFrameAlt ?? ""}
              loading="lazy"
              width="480"
              height="270"
            />
            <figcaption className={styles.frameCaption}>
              Первая точка входа — кадр из фильма
            </figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
