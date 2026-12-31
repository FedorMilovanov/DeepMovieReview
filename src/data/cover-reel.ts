import { projectParallel } from "@/data/movie/parallel";
import { getFilmPackageBySlug } from "@/data/film-registry";
import { getFilmHomeAsset } from "@/data/film-home-assets";

/** One animated cover on the first-screen reel. Media are the owner's own
 * generated loops (Seedance / MiniMax); the registry stays the only source of
 * titles, years and availability — the reel never invents film facts. */
export type CoverReelEntry = {
  parallel?: ReturnType<typeof projectParallel>;
  slug: string;
  title: string;
  year: number;
  teaser?: string;
  featuredArt?: { src: string; alt: string; focalX: number; focalY: number };
  href?: string;
  statusLabel: string;
  poster: string;
  video: string;
  width: number;
  height: number;
};

const reelMedia = [
  {
    slug: "the-truman-show",
    poster: "/covers/truman-show-poster.webp",
    video: "/covers/truman-show-motion.mp4",
    width: 1568,
    height: 672,
  },
  {
    slug: "the-fast-and-the-furious",
    poster: "/covers/cinematic-nocturnal-poster.webp",
    video: "/covers/cinematic-nocturnal-light.mp4",
    width: 1470,
    height: 630,
  },
] as const;

/** Build the reel entries for one media row against the film registry. */
function reelEntry(media: (typeof reelMedia)[number], published: boolean): CoverReelEntry {
  const filmPackage = getFilmPackageBySlug(media.slug);
  if (!filmPackage) throw new Error(`reel media names an unknown film: ${media.slug}`);
  const artwork = published ? getFilmHomeAsset(media.slug) : undefined;
  const display = artwork?.variants.find(variant => variant.purpose === "display");
  return {
    ...(artwork && display ? { featuredArt: {
      src: display.src, alt: artwork.alt,
      focalX: artwork.focalPoint.x, focalY: artwork.focalPoint.y,
    } } : {}),
    parallel: projectParallel(media.slug),
    slug: media.slug,
    title: filmPackage.film.title,
    year: filmPackage.film.year,
    teaser: published ? filmPackage.film.catalogTeaser : undefined,
    href: published ? `/films/${media.slug}` : undefined,
    statusLabel: published ? "Опубликовано" : "В разработке",
    poster: media.poster,
    video: media.video,
    width: media.width,
    height: media.height,
  };
}

/** The static published projection of the reel.
 *
 * Shape-(1) preview fix (docs/77): this function must stay free of the preview
 * flag. A static route renders once, at build time, so a flag read here freezes
 * the build value into the served bytes — the whole `/`-leak class. Draft cards
 * never travel through this projection; they arrive per request through
 * `getDraftCoverReelEntries()` behind the runtime gate
 * (`src/app/api/preview-cover-reel/route.ts`). */
export function getCoverReel(): CoverReelEntry[] {
  return reelMedia
    .filter((media) => getFilmPackageBySlug(media.slug)?.film.status === "published")
    .map((media) => reelEntry(media, true));
}

/** The draft half of the reel, for request-time delivery only.
 *
 * Deliberately does not read the flag either: the gate is read at request time
 * by the route handler, so the same module cannot freeze a build value even if
 * imported from the wrong place. */
export function getDraftCoverReelEntries(): CoverReelEntry[] {
  return reelMedia
    .filter((media) => getFilmPackageBySlug(media.slug)?.film.status !== "published")
    .map((media) => reelEntry(media, false));
}
