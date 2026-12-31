import Image from "next/image";
import { WatchLink } from "@/components/movie/watch-link";
import { getFilmHomeAsset } from "@/data/film-home-assets";
import type { FilmPackage } from "@/lib/film-package";
import { watchPath } from "@/lib/movie-path";

/**
 * The film's opening image: a cinematic plate that carries the reader from the
 * journal's Observatory into the world of the film. It uses the film's own
 * editorial illustration (never a film still) — the same picture the journal
 * index shows as the cover — quotes the film's thesis question and records the
 * analyzed edition. Reusing the index artwork gives the arrival a visual rhyme
 * without a script-driven shared-element morph, so back/forward navigation and
 * deep links stay robust.
 *
 * The entrance choreography is CSS-only and reduced-motion aware; the content is
 * present in the server DOM regardless of scripting.
 */
export function FilmEntryPlate({ filmPackage }: { filmPackage: FilmPackage }) {
  const { film } = filmPackage;
  const asset = getFilmHomeAsset(film.slug);
  const art = asset?.variants.find((variant) => variant.purpose === "display");
  if (!art) return null;
  const watchHref = film.status === "published" ? watchPath(film.slug) : null;
  const runtimeSeconds = filmPackage.article?.edition.measuredRuntimeSeconds;
  const runtime = runtimeSeconds
    ? `${Math.floor(runtimeSeconds / 60)} мин ${Math.round(runtimeSeconds % 60)} с издания`
    : film.runtime;

  return (
    <figure className="filmEntryPlate" aria-labelledby="film-entry-plate-question">
      <div className="filmEntryPlateMedia" aria-hidden="true">
        <Image src={art.src} alt="" fill sizes="(max-width: 900px) 100vw, 1100px" priority fetchPriority="high" />
        <div className="filmEntryPlateShade" />
        <div className="filmEntryPlateRing" />
      </div>
      <figcaption className="filmEntryPlateCopy">
        <p className="filmEntryPlateKicker">Разбор · {film.year} · {film.director}</p>
        <p className="filmEntryPlateQuestion" id="film-entry-plate-question">{film.thesisQuestion}</p>
        <p className="filmEntryPlateMeta">
          <span>{runtime}</span>
          <span>Редакционная иллюстрация · не кадр фильма</span>
        </p>
        {watchHref ? <WatchLink href={watchHref} title={film.title} /> : null}
      </figcaption>
    </figure>
  );
}
