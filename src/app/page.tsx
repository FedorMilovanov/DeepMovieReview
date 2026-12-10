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
// This costs throughput on the most-visited route. Re-measured on the guard head:
// 181 RPS / p50 107.6 ms at 20 concurrency, against 1000 RPS / p50 18.2 ms for a
// static route on the same server — about 5.5x. That is the real price of the flag
// being honest here.
//
// A cheaper fix was previously written into this comment: "render the published
// projection statically and hydrate gated content at runtime". That is NOT available,
// and saying so is the correction: `isPreviewContentEnabled()` reads `process.env` at
// request time and is not `NEXT_PUBLIC_`, so `next.config` exposes nothing to the
// browser. Moving the filter into the already-client `ObservatoryHero` would either
// see `undefined` on the client (wrong) or require inlining the flag at build time
// (the exact defect this line removes). The only cheap version would be to gate the
// draft card on a build-time constant AND prove the build/serve flags never differ —
// which CI deliberately makes false (it builds with preview on and serves with it off).
//
// So this is not a patch to be cheapened later without changing the contract. What
// keeps it a fix rather than a patch is the assertion beside it: any other static
// route that reaches the preview flag fails the build.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// РЕД.49: the home is a single decisive entrance. Depth is the one start cover
// (the Arch moved to the methodology page); directly below it, the one animated
// film-choice reel, then the restored editorial film showcase (Living Frame).
// Below that, the method itself — the six MOVIE lenses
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
