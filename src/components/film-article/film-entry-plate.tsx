import Image from "next/image";
import { WatchLink } from "@/components/movie/watch-link";
import { getFilmHomeAsset } from "@/data/film-home-assets";
import type { FilmPackage } from "@/lib/film-package";
import { watchPath } from "@/lib/movie-path";

export function FilmEntryPlate({ filmPackage }: { filmPackage: FilmPackage }) {
  const { film } = filmPackage;
  const asset = getFilmHomeAsset(film.slug);
  const art = asset?.variants.find((variant) => variant.purpose === "display");
  if (!art || !asset) return null;
  const watchHref = film.status === "published" ? watchPath(film.slug) : null;
  return (
    <figure className="filmEntryPlate">
      <Image src={art.src} alt={asset.alt} fill sizes="(max-width: 760px) 100vw, 560px"
        style={{ objectPosition: `${asset.focalPoint.x * 100}% ${asset.focalPoint.y * 100}%` }}
        priority fetchPriority="high" />
      <figcaption className="filmEntryPlateCopy">
        <span>Иллюстрация MOVIE</span>
        {watchHref ? <WatchLink inArticle href={watchHref} title={film.title} /> : null}
      </figcaption>
    </figure>
  );
}
