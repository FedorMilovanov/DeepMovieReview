import { SITE_NAME } from "@/data/site-identity";
import type { Metadata } from "next";
import { projectFilmIndex } from "@/lib/film-index";
import { IssueShelf } from "@/components/home/issue-shelf";
import { FilmIndexFilter } from "@/components/film-index-filter";
import { filmPackages } from "@/data/film-registry";
import { isPreviewContentEnabled } from "@/data/site-config";

// The preview gate may differ between build and runtime environments. Do not
// prerender this index: a preview build could otherwise freeze draft rows into
// both the visible HTML and the serialized Next.js payload served publicly.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Фильмы",
  description: `Разборы фильмов ${SITE_NAME}.`,
  alternates: { canonical: "/films" },
};

export default function FilmsPage() {
  const publishedPackages = filmPackages.filter((filmPackage) => filmPackage.film.status === "published");
  const previewContentEnabled = isPreviewContentEnabled();
  const isPrelaunch = publishedPackages.length === 0;
  const visiblePackages = projectFilmIndex(filmPackages, previewContentEnabled);

  return (
    <section className="sectionShell filmIndexHero" aria-labelledby="films-title">
      <div className="sectionIndex">Киножурнал MOVIE</div>
      <h1 id="films-title">Фильмы</h1>
      <p className="sectionIntro">
        {previewContentEnabled
          ? "Индекс предпросмотра: статьи, исследовательские черновики и тестовые материалы отмечены отдельно. Наличие страницы фильма не означает, что статья уже написана или опубликована."
          : isPrelaunch
            ? "Опубликованных разборов пока нет."
            : "Можно прочитать статью целиком или войти в отдельную сцену и посмотреть на неё глазами разных героев."}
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
      {publishedPackages.some(p => p.film.slug === "the-truman-show") &&
        <IssueShelf catalogue announce={!visiblePackages.some(f => f.title === "Форсаж")} />}
    </section>
  );
}
