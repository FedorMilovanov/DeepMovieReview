import { getFilmPackageBySlug } from "@/data/film-registry";
import { isPreviewContentEnabled } from "@/data/site-config";

/** One animated cover on the first-screen reel. Media are the owner's own
 * generated loops (Seedance / MiniMax); the registry stays the only source of
 * titles, years and availability — the reel never invents film facts. */
export type CoverReelEntry = {
  slug: string;
  title: string;
  year: number;
  teaser?: string;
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

export function getCoverReel(): CoverReelEntry[] {
  const previewContentEnabled = isPreviewContentEnabled();
  return reelMedia.flatMap((media) => {
    const filmPackage = getFilmPackageBySlug(media.slug);
    if (!filmPackage) return [];
    // A film that is not published is a draft on every other surface: its routes
    // `notFound()`, the sitemap and the film index leave it out, unless preview
    // content is enabled. The reel was the only surface that printed a draft
    // title into the public build, and ci.yml's public smoke forbids that marker
    // on `/`. Preview/authoring builds keep both cards, so the signed visual is
    // unchanged; the public build shows the published card only.
    if (filmPackage.film.status !== "published" && !previewContentEnabled) return [];
    const published = filmPackage.film.status === "published";
    return [{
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
    }];
  });
}
