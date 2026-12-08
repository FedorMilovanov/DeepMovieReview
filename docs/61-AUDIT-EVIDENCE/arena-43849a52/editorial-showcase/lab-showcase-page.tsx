import { notFound } from "next/navigation";
import { isPreviewContentEnabled } from "@/data/site-config";
import { getShowcaseFilms, type ShowcaseEntry } from "@/data/editorial-showcase";
import { EditorialShowcase } from "@/components/home/editorial-showcase";

/**
 * ISOLATED VISUAL LAB — never shipped, never public (404 outside preview).
 *
 * Owner Visual Loop requires 1/2/5/20+ synthetic entries, long titles and
 * missing assets to be checked in an isolated lab/test surface, not in public
 * HTML. This harness is the lab: synthetic entries exist only here. The
 * committed evidence keeps a copy under docs/61-AUDIT-EVIDENCE as a recipe;
 * this route file itself is worktree-local and is deleted before delivery.
 */

export const dynamic = "force-dynamic";

function synthetic(count: number, options: { longTitles?: boolean; noArt?: boolean } = {}): ShowcaseEntry[] {
  return Array.from({ length: count }, (_, index) => {
    const title = options.longTitles
      ? `Очень длинное синтетическое название фильма номер ${index + 1}, которое не влезает в карточку и не должно обрезаться данными`
      : `Синтетический фильм ${index + 1}`;
    return {
      slug: `synthetic-${index + 1}`,
      title,
      year: 1980 + index,
      director: index % 2 ? "Акира Куросава-Длинное Имя" : "Режиссёр",
      genre: index % 3 ? ["драма", "триллер"] : [],
      premise: "Синтетическая завязка без спойлеров для проверки вёрстки редакционного разворота.",
      thesisQuestion: "Синтетический центральный вопрос фильма для проверки композиции?",
      href: index % 4 === 3 ? undefined : `/films/synthetic-${index + 1}`,
      status: index % 4 === 3 ? "draft" : "published",
      statusLabel: index % 4 === 3 ? "В разработке" : "Опубликовано",
      hasArticle: index % 2 === 0,
      art: options.noArt && index % 2 === 1
        ? { src: "/art/hero-master.jpg", alt: "Платформенная иллюстрация, не кадр фильма", credit: "platform" as const }
        : { src: "/art/truman-home-hero.jpg", alt: "Иллюстрация ИИ, не кадр из фильма", credit: "editorial" as const },
    };
  });
}

const cases: Record<string, { films: ShowcaseEntry[]; variant: "cards" | "controls" }> = {
  "cards-real": { films: getShowcaseFilms(), variant: "cards" },
  "controls-real": { films: getShowcaseFilms(), variant: "controls" },
  "cards-0": { films: [], variant: "cards" },
  "cards-1": { films: synthetic(1), variant: "cards" },
  "controls-1": { films: synthetic(1), variant: "controls" },
  "cards-2": { films: synthetic(2), variant: "cards" },
  "controls-2": { films: synthetic(2), variant: "controls" },
  "cards-5": { films: synthetic(5), variant: "cards" },
  "controls-5": { films: synthetic(5), variant: "controls" },
  "cards-20": { films: synthetic(20), variant: "cards" },
  "controls-20": { films: synthetic(20), variant: "controls" },
  "cards-long": { films: synthetic(5, { longTitles: true }), variant: "cards" },
  "controls-long": { films: synthetic(5, { longTitles: true }), variant: "controls" },
  "cards-noart": { films: synthetic(4, { noArt: true }), variant: "cards" },
};

export default async function ShowcaseLabPage({ searchParams }: { searchParams: Promise<{ case?: string }> }) {
  if (!isPreviewContentEnabled()) notFound();
  const { case: caseId = "cards-real" } = await searchParams;
  const entry = cases[caseId];
  if (!entry) notFound();
  return (
    <main data-lab-case={caseId}>
      <EditorialShowcase films={entry.films} variant={entry.variant} />
    </main>
  );
}
