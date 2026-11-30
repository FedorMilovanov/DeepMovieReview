import type { Metadata } from "next";
import { ObservatoryHero } from "@/components/home/observatory-hero";
import { getObservatoryArtwork, getMainCover } from "@/data/observatory-artwork";
import { getCoverReel } from "@/data/cover-reel";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// The home is a single decisive entrance: one start cover and, directly below
// it, the one animated film-choice reel. The full searchable catalogue lives on
// /films and the journal ethos on /methodology — the entrance never duplicates
// the film choice with a second list.
export default function HomePage() {
  return (
    <ObservatoryHero artwork={getObservatoryArtwork()} mainCover={getMainCover()} films={getCoverReel()} />
  );
}
