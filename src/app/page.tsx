import type { Metadata } from "next";
import { ObservatoryHero } from "@/components/home/observatory-hero";
import { SixLenses } from "@/components/home/six-lenses";
import { getObservatoryArtwork } from "@/data/observatory-artwork";
import { getCoverReel } from "@/data/cover-reel";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// РЕД.49: the home is a single decisive entrance. Depth is the one start cover
// (the Arch moved to the methodology page); directly below it, the one animated
// film-choice reel. Below the reel, the method itself — the six CAUSTICS lenses
// in the owner's epic black-and-white instrument style — with the biblical view
// set to the side as a plain note (РЕД.52: no verse for now), explaining the
// biblical lens in the same voice, not a monument, plaque or quoted verse.
export default function HomePage() {
  return (
    <>
      <ObservatoryHero artwork={getObservatoryArtwork()} films={getCoverReel()} />
      <SixLenses />
    </>
  );
}
