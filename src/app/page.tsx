import type { Metadata } from "next";
import { ObservatoryHero } from "@/components/home/observatory-hero";
import { EditorialShowcase } from "@/components/home/editorial-showcase";
import { SixLenses } from "@/components/home/six-lenses";
import { getObservatoryArtwork } from "@/data/observatory-artwork";
import { getCoverReel } from "@/data/cover-reel";
import { getShowcaseFilms } from "@/data/editorial-showcase";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// РЕД.49: the home is a single decisive entrance. Depth is the one start cover
// (the Arch moved to the methodology page); directly below it, the one animated
// film-choice reel. Below the reel, the method itself — the six CAUSTICS lenses
// in the owner's epic black-and-white instrument style — with the biblical view
// set to the side as a plain note (РЕД.52: no verse for now), explaining the
// biblical lens in the same voice, not a monument, plaque or quoted verse.
//
// Owner-approved exploration (2026-12-08): the editorial film showcase sits
// BELOW the reel — the strong old FilmHero, returned as a universal multi-film
// spread over the validated registry (see EditorialShowcase). The reel keeps
// its compact cards and direct links (homepage-audit D03 unchanged: no teaser
// or analysis on the reel — editorial depth lives in this separate spread).
export default function HomePage() {
  return (
    <>
      <ObservatoryHero artwork={getObservatoryArtwork()} films={getCoverReel()} />
      <EditorialShowcase films={getShowcaseFilms()} />
      <SixLenses />
    </>
  );
}
