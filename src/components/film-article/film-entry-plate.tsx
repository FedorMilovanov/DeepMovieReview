import Image from "next/image";
import { getFilmHomeAsset } from "@/data/film-home-assets";
import type { FilmPackage } from "@/lib/film-package";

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
  const runtimeSeconds = filmPackage.article?.edition.measuredRuntimeSeconds;
  const runtime = runtimeSeconds
    ? `${Math.floor(runtimeSeconds / 60)} мин ${Math.round(runtimeSeconds % 60)} с издания`
    : film.runtime;

  return (
    <figure className="filmEntryPlate" aria-labelledby="film-entry-plate-question">
      <div className="filmEntryPlateMedia" aria-hidden="true">
        {/* РЕД.97 — sizes must describe the box the plate actually paints.
            The frame is min(100% - 2 * gutter, --container-max) with a 1px
            border each side, so at 1440 the media box is 1351.59px, not the
            1100px this used to declare. The browser believed 1100 and took the
            1200w candidate: the opening image was upscaled 11.2% at 1440 and
            16.5% at 1920 on a 1x screen. Declaring the real box picks 1920w,
            which the optimizer serves at the art's own 1376px — pixel-exact at
            1440. Below 900px the conservative 100vw stays: the narrow gutter
            override lives at 720px and 100vw never under-declares there. */}
        <Image
          src={art.src}
          alt=""
          fill
          sizes="(max-width: 900px) 100vw, min(calc(100vw - 2 * clamp(1.1rem, 3vw, 3rem) - 2px), 1438px)"
          priority
        />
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
      </figcaption>
    </figure>
  );
}
