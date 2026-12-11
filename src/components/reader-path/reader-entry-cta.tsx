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

export interface ReaderEntryCTAProps {
  filmSlug: string;
  filmTitle: string;
  premise: string;
  firstFrameSrc?: string;
  firstFrameAlt?: string;
}

export function ReaderEntryCTA({
  filmSlug,
  filmTitle,
  premise,
  firstFrameSrc,
  firstFrameAlt = `Кадр из фильма «${filmTitle}»`,
}: ReaderEntryCTAProps) {
  return (
    <section
      className="readerEntryCTA"
      aria-label="Вход в разбор фильма"
    >
      <div className="readerEntryCTA__wrapper">
        <div className="readerEntryCTA__text">
          <h2 className="readerEntryCTA__heading">Начните с разбора</h2>
          <p className="readerEntryCTA__premise">{premise}</p>
          <Link
            href={`/films/${filmSlug}/article`}
            className="readerEntryCTA__button"
          >
            Читать разбор «{filmTitle}»
          </Link>
        </div>
        {firstFrameSrc && (
          <figure className="readerEntryCTA__frame">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={firstFrameSrc}
              alt={firstFrameAlt}
              loading="lazy"
              width="480"
              height="270"
            />
            <figcaption className="readerEntryCTA__frameCaption">
              Первая точка входа — кадр из фильма
            </figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
