import { relationshipMasterAsset } from "@/data/visual-assets";
import type { Metadata } from "next";
import { hasScreening, publication } from "@/data/movie/project";
import { getObservatoryArtwork } from "@/data/observatory-artwork";
import { ObservatoryHero } from "@/components/home/observatory-hero";
import { portraitIndex } from "@/data/movie/long-portraits";
import { PortraitFeature } from "@/components/portraits/feature";
import { SixLenses } from "@/components/home/six-lenses";
import { getCoverReel } from "@/data/cover-reel";

// Keep the runtime visibility contract. Only published covers enter the
// server document. The optional draft layer arrives through a separate,
// request-gated endpoint and never determines the opening film.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// The cover issue is selected from published editions only. The reader's
// text, film frames and later acts never cross this client boundary.
export default function HomePage() {
  const films = getCoverReel();
  const selected = films.find((f) => f.href && hasScreening(f.slug));
  const issue = selected
    ? { slug: selected.slug, title: selected.title, year: selected.year, director: publication().director }
    : null;
  return (
    <>
      <ObservatoryHero artwork={getObservatoryArtwork()} films={films} issue={issue}
        portraits={issue && portraitIndex(issue.slug).length > 0 ? <PortraitFeature slug={issue.slug} /> : null} />
      <SixLenses illustration={{ src: relationshipMasterAsset.variants[0].src, alt: relationshipMasterAsset.alt }} />
    </>
  );
}
