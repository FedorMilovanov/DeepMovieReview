import test from "node:test";
import assert from "node:assert/strict";
import { articleIllustrations, illustrationView } from "../src/data/film-illustrations";
import { validateVisualAssetManifest, type VisualAssetManifest, type VisualAssetVariant } from "../src/lib/visual-assets";

function variant(id: string, width: number, format: VisualAssetVariant["format"], extra: Partial<VisualAssetVariant> = {}): VisualAssetVariant {
  return { id, purpose: "display", src: `/art/${id}.${format}`, format, width, height: width * 2 / 3, ...extra };
}
function project(variants: VisualAssetVariant[]) {
  const fixture: VisualAssetManifest = { ...structuredClone(articleIllustrations[0]!), id: "illustration-contract-fixture", aspectRatio: 1.5, variants };
  assert.deepEqual(validateVisualAssetManifest(fixture), [], "witness must pass the real manifest gate");
  // Exercise the actual registry wrapper. Restore its inventory even on failure.
  articleIllustrations.push(fixture);
  try { return illustrationView(fixture.id); }
  finally { assert.equal(articleIllustrations.pop(), fixture); }
}

test("illustration wrapper does not expose higher-tier files in img srcset or picture sources", () => {
  const view = project([variant("lite", 600, "jpg"), variant("high-jpeg", 2400, "jpg", { minTier: "HIGH" }), variant("high-avif", 2400, "avif", { minTier: "HIGH" })])!;
  assert.equal(view.srcSet, "/art/lite.jpg 600w");
  assert.deepEqual(view.sources, []);
});

test("illustration wrapper does not erase media conditions when building unconditional URLs", () => {
  const view = project([variant("lite", 600, "jpg"), variant("conditional-jpeg", 1200, "jpg", { media: "(min-width: 2000px)" }), variant("conditional-avif", 1200, "avif", { media: "(min-width: 2000px)" })])!;
  assert.equal(view.srcSet, "/art/lite.jpg 600w");
  assert.deepEqual(view.sources, []);
});

test("an illustration without a universal JPEG/PNG does not promise an AVIF-only fallback", () => {
  assert.equal(project([variant("avif-only", 1200, "avif")]), undefined);
});

test("a restricted JPEG cannot serve as the universal fallback beside a Lite AVIF", () => {
  assert.equal(project([variant("lite-avif", 600, "avif"), variant("ultra-jpeg", 1200, "jpg", { minTier: "ULTRA" })]), undefined);
});

test("each srcset has unique width descriptors even with alternate rasters and repeated encodes", () => {
  const view = project([
    variant("png", 600, "png"), variant("jpeg", 600, "jpg"), variant("large", 1200, "jpg"),
    variant("avif", 600, "avif"), variant("avif-repeat", 600, "avif"),
  ])!;
  assert.equal(view.src, "/art/jpeg.jpg");
  assert.equal(view.srcSet, "/art/jpeg.jpg 600w, /art/large.jpg 1200w");
  assert.deepEqual(view.sources, [{ srcSet: "/art/avif.avif 600w", type: "image/avif" }]);
});

test("eligible mixed-size JPEG/PNG and optimized formats retain responsive selection", () => {
  const view = project([
    variant("large-jpeg", 1200, "jpg"), variant("small-jpeg", 600, "jpg", { minTier: "LITE" }),
    variant("large-avif", 1200, "avif"), variant("small-avif", 600, "avif"), variant("small-webp", 600, "webp"),
  ])!;
  assert.equal(view.src, "/art/small-jpeg.jpg");
  assert.equal(view.srcSet, "/art/small-jpeg.jpg 600w, /art/large-jpeg.jpg 1200w");
  assert.equal(view.sizes, "(max-width: 820px) 100vw, 760px");
  assert.deepEqual(view.sources, [
    { type: "image/avif", srcSet: "/art/small-avif.avif 600w, /art/large-avif.avif 1200w" },
    { type: "image/webp", srcSet: "/art/small-webp.webp 600w" },
  ]);
});

test("unknown illustration IDs remain absent and existing registry is unchanged by projection", () => {
  const before = structuredClone(articleIllustrations);
  assert.equal(illustrationView("unknown-illustration"), undefined);
  for (const asset of articleIllustrations) assert.ok(illustrationView(asset.id));
  assert.deepEqual(articleIllustrations, before);
});

import { buildIllustrationView, universalDisplayVariants } from "../src/lib/static-image";
import { heroImageFromAsset } from "../src/lib/page-metadata";

test("hero and illustration builders share universal eligibility without mutating input", () => {
  const fixture = { ...structuredClone(articleIllustrations[0]!), aspectRatio: 1.5, variants: [
    variant("lite", 600, "jpg", { minTier: "LITE" }),
    variant("high", 2400, "jpg", { minTier: "HIGH" }),
    variant("conditional", 1200, "avif", { media: "(min-width: 2000px)" }),
    variant("master", 2400, "jpg", { purpose: "editorial-master" }),
  ] };
  const before = structuredClone(fixture);
  assert.deepEqual(universalDisplayVariants(fixture).map((item) => item.id), ["lite"]);
  assert.equal(heroImageFromAsset(fixture)?.src, "/art/lite.jpg");
  assert.equal(buildIllustrationView(fixture)?.srcSet, "/art/lite.jpg 600w");
  assert.deepEqual(fixture, before);
});

test("registry wrapper and pure builder agree for every current illustration", () => {
  for (const asset of articleIllustrations) assert.deepEqual(illustrationView(asset.id), buildIllustrationView(asset));
});
