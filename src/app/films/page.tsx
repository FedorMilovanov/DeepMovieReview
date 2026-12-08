import type { Metadata } from "next";
import { projectFilmIndex } from "@/lib/film-index";
import { FilmIndexFilter } from "@/components/film-index-filter";
import { filmPackages } from "@/data/film-registry";
import { isPreviewContentEnabled } from "@/data/site-config";

// The preview gate may differ between build and runtime environments. Do not
// prerender this index: a preview build could otherwise freeze draft rows into
// both the visible HTML and the serialized Next.js payload served publicly.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Фильмы",
  // The catalogue is the only indexable way in, and its description used to be
  // 25 characters — «Разборы фильмов Caustics.» — against 110-152 on every
  // sibling page. It says what a reader gets and how each entry is argued
  // rather than naming the films, so it stays true when the catalogue is empty
  // and needs no rewrite when a review is added.
  description:
    "Каталог разборов Caustics: что фильм утверждает и на чём это держится — сюжет, люди, отношения, форма и библейский синтез.",
  alternates: { canonical: "/films" },
};

export default function FilmsPage() {
  const publishedPackages = filmPackages.filter((filmPackage) => filmPackage.film.status === "published");
  const previewContentEnabled = isPreviewContentEnabled();
  const isPrelaunch = publishedPackages.length === 0;
  const visiblePackages = projectFilmIndex(filmPackages, previewContentEnabled);

  return (
    <section className="sectionShell filmIndexHero" aria-labelledby="films-title">
      <div className="sectionIndex">Фильмы / Индекс</div>
      <h1 id="films-title">Фильмы</h1>
      <p className="sectionIntro">
        {previewContentEnabled
          ? "Индекс предпросмотра: статьи, исследовательские черновики и тестовые материалы отмечены отдельно. Наличие страницы фильма не означает, что статья уже написана или опубликована."
          : isPrelaunch
            ? "Опубликованных разборов пока нет."
            : "Опубликованные разборы связывают историю, людей, отношения, идеи, форму, моральную аргументацию и библейский синтез."}
      </p>
      {isPrelaunch && previewContentEnabled ? (
        <p className="fixtureNotice">
          Предпросмотр включает структурные фикстуры и исследовательские черновики реальных фильмов. Черновики по вторичным источникам не являются каноническими разборами и остаются закрытыми от публичной индексации до блокировки мастера и кадровой проверки.
        </p>
      ) : null}
      {visiblePackages.length === 0 ? (
        <p className="fixtureNotice">Опубликованных разборов пока нет.</p>
      ) : (
        <FilmIndexFilter
          films={visiblePackages}
        />
      )}
    </section>
  );
}
