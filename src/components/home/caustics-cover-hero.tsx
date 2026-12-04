"use client";

import Link from "next/link";
import Image from "next/image";
import { SITE_NAME } from "@/data/site-identity";
import { causticsHeroMasterAsset } from "@/data/visual-assets";

/**
 * Platform Cover Hero: the grand atmospheric entrance of CAUSTICS.
 *
 * Welcomes the reader into the cinema journal with the golden cathedral
 * of light (caustics) refracting through deep oceanic waters.
 *
 * Leaves the single h1 to the featured film in the showcase below (WCAG/audit R02).
 */
export function CausticsCoverHero() {
  return (
    <section className="causticsCover" aria-label="Вход в издание CAUSTICS">
      <div className="causticsCoverMedia" aria-hidden="true">
        <Image
          src="/art/caustics-hero-master.jpg"
          alt={causticsHeroMasterAsset.alt}
          fill
          priority
          sizes="100vw"
          className="causticsCoverImage"
        />
        <span className="causticsCoverShade" />
      </div>

      <div className="causticsCoverContent sectionShell">
        <div className="causticsCoverBadge">
          <span className="causticsBadgeDot" />
          <span>Киножурнал · Издание 2026</span>
        </div>

        <div className="causticsCoverBrand">
          <span className="causticsCoverTitle">{SITE_NAME}</span>
          <span className="causticsCoverSub">— BEYOND THE FRAME —</span>
        </div>

        <p className="causticsCoverLede">
          Исследование мирового кино через библейскую картину мира. Сначала фильм. Доказательства — потом вердикт.
        </p>

        <div className="causticsCoverActions">
          <a className="buttonPrimary" href="#films-showcase">
            Выбрать фильм в каталоге ↓
          </a>
          <Link className="buttonGhost" href="/methodology">
            О методе →
          </Link>
        </div>
      </div>
    </section>
  );
}
