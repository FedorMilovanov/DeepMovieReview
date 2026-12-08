import { filmPackages } from "@/data/film-registry";
import { isPreviewContentEnabled } from "@/data/site-config";
import { getFilmHomeAsset } from "@/data/visual-assets";

/**
 * Editorial Film Showcase — the homepage spread below the cover reel.
 *
 * This is a projection over the validated film registry, never a second
 * catalogue: every title, year and premise is read from `film-registry`, and
 * the spread only decides how a film is presented. Owner-approved exploration
 * (2026-12-08): bring the strong editorial hero back below the cinematic
 * entrance and the animated covers, as a universal multi-film showcase.
 *
 * Publication contract (the same one the reel follows): a draft or fixture is
 * absent from public HTML/RSC/payload entirely; in preview builds a draft may
 * appear labelled "В разработке" without a link into its (404) routes.
 * Fixtures are test data and never appear on any homepage surface.
 */

export type ShowcaseSource = {
  slug: string;
  title: string;
  year: number;
  director: string;
  genre: string[];
  premise: string;
  thesisQuestion: string;
  status: "fixture" | "draft" | "published";
  hasArticle?: boolean;
};

export type ShowcaseEntry = {
  slug: string;
  title: string;
  year: number;
  director: string;
  genre: string[];
  /** Spoiler-safe premise straight from the registry (ShellFilm.premise). */
  premise: string;
  /** The film's central question (ShellFilm.thesisQuestion). */
  thesisQuestion: string;
  /** Deep link into the canonical review — published films only. */
  href?: string;
  status: "published" | "draft";
  statusLabel: string;
  hasArticle: boolean;
  art: {
    src: string;
    alt: string;
    /** "editorial" = the film's own approved illustration; "platform" = the
     * honest fallback master. The credit line under the frame says which. */
    credit: "editorial" | "platform";
  };
};

/** The platform master used when a film has no editorial illustration yet —
 * exactly the old FilmHero fallback (`homeArtSrc ?? heroMaster`). A film
 * without ready art or video must not disappear from the showcase. */
const PLATFORM_FALLBACK_SRC = "/art/hero-master.jpg";

/**
 * Pure projection used by the registry-backed getter and by tests with
 * synthetic sources (1/2/5/20+ entries, long titles, missing art).
 */
export function projectShowcaseEntries(
  sources: readonly ShowcaseSource[],
  options: { preview: boolean },
): ShowcaseEntry[] {
  return sources.flatMap((source) => {
    if (source.status === "fixture") return [];
    const published = source.status === "published";
    if (!published && !options.preview) return [];
    const homeAsset = getFilmHomeAsset(source.slug);
    const displayVariant = homeAsset?.variants.find((variant) => variant.purpose === "display");
    return [{
      slug: source.slug,
      title: source.title,
      year: source.year,
      director: source.director,
      genre: [...source.genre],
      premise: source.premise,
      thesisQuestion: source.thesisQuestion,
      href: published ? `/films/${source.slug}` : undefined,
      status: published ? "published" : "draft",
      statusLabel: published ? "Опубликовано" : "В разработке",
      hasArticle: Boolean(source.hasArticle),
      art: displayVariant && homeAsset
        ? { src: displayVariant.src, alt: homeAsset.alt, credit: "editorial" }
        : {
            src: PLATFORM_FALLBACK_SRC,
            alt: `Иллюстрация к разбору «${source.title}», не кадр фильма`,
            credit: "platform",
          },
    }];
  });
}

/** Registry-backed projection for the homepage. Runs on the server: the RSC
 * payload of a public build physically contains only published entries. */
export function getShowcaseFilms(): ShowcaseEntry[] {
  const sources: ShowcaseSource[] = filmPackages.map((filmPackage) => ({
    slug: filmPackage.film.slug,
    title: filmPackage.film.title,
    year: filmPackage.film.year,
    director: filmPackage.film.director,
    genre: filmPackage.film.genre,
    premise: filmPackage.film.premise,
    thesisQuestion: filmPackage.film.thesisQuestion,
    status: filmPackage.film.status,
    hasArticle: Boolean(filmPackage.article),
  }));
  return projectShowcaseEntries(sources, { preview: isPreviewContentEnabled() });
}

export type ShowcasePlan = {
  /** prelaunch = honest "готовится" block; single = one rich spread, no
   * selection chrome; simple = every film pickable; bounded = a compact
   * selection window plus the /films index link (never 100 images in DOM). */
  mode: "prelaunch" | "single" | "simple" | "bounded";
  /** How many selector controls are shown. */
  visibleCount: number;
  /** How many entries exist beyond the visible window. */
  overflow: number;
};

/** 0 → honest prelaunch; 1 → full composition without pointless arrows;
 * 2–5 → simple selection; more → bounded window (5) + overflow to /films. */
export const SHOWCASE_VISIBLE_LIMIT = 5;

export function planShowcaseSelection(count: number): ShowcasePlan {
  if (count <= 0) return { mode: "prelaunch", visibleCount: 0, overflow: 0 };
  if (count === 1) return { mode: "single", visibleCount: 1, overflow: 0 };
  if (count <= SHOWCASE_VISIBLE_LIMIT) return { mode: "simple", visibleCount: count, overflow: 0 };
  return {
    mode: "bounded",
    visibleCount: SHOWCASE_VISIBLE_LIMIT,
    overflow: count - SHOWCASE_VISIBLE_LIMIT,
  };
}
