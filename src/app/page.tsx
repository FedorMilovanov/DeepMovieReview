import type { Metadata } from "next";
import { ObservatoryHero } from "@/components/home/observatory-hero";
import { SixLenses } from "@/components/home/six-lenses";
import { getObservatoryArtwork } from "@/data/observatory-artwork";
import { getCoverReel } from "@/data/cover-reel";

// The preview flag is a runtime flag (PR #173), but this page is prerendered
// once at build time — so a build made with DMR_PREVIEW_CONTENT_ENABLED=true
// froze the draft card into the served HTML and RSC payload even when the
// runtime flag was off. Serving it request-time makes the flag honest here.
//
// This costs throughput on the most-visited route (measured: ~1170 → ~220 RPS,
// p50 15 → 84–98 ms at 20 concurrency). The cheaper fix is to render the
// published projection statically and hydrate gated content at runtime; that is
// a render-model change, tracked separately. What keeps this one line from being
// a patch instead of a fix is the build-time assertion beside it: any other
// static route that reaches the preview flag now fails the build.
export const dynamic = "force-dynamic";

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
