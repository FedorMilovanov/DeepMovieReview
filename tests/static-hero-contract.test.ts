import test from "node:test";
import assert from "node:assert/strict";
import { heroImageFromAsset } from "../src/lib/page-metadata";
import { getProductionCoverAsset } from "../src/data/film-share-assets";
import { validateVisualAssetManifest, type VisualAssetVariant, type VisualAssetManifest } from "../src/lib/visual-assets";

function variant(id: string, width: number, format: VisualAssetVariant["format"], extra: Partial<VisualAssetVariant> = {}): VisualAssetVariant {
  return { id, purpose: "display", src: `/art/${id}.${format}`, format, width, height: width * 9 / 16, ...extra };
}
function manifest(variants: VisualAssetVariant[]): VisualAssetManifest {
  const cover = structuredClone(getProductionCoverAsset("the-truman-show")!);
  cover.variants = variants;
  assert.deepEqual(validateVisualAssetManifest(cover), [], "witness must satisfy the existing manifest gate");
  return cover;
}

test("static hero must not promote a high-tier display into universal LITE markup", () => {
  const cover = manifest([variant("lite", 640, "jpg"), variant("ultra", 2560, "jpg", { minTier: "ULTRA" })]);
  assert.equal(heroImageFromAsset(cover)?.src, "/art/lite.jpg");
});

test("static hero must not erase a conditional media restriction", () => {
  const cover = manifest([variant("unconditional", 640, "jpg"), variant("conditional", 1280, "jpg", { media: "(min-width: 1200px)" })]);
  assert.equal(heroImageFromAsset(cover)?.src, "/art/unconditional.jpg");
});

test("largest AVIF does not become the fallback when a smaller JPEG exists", () => {
  const cover = manifest([variant("jpeg", 640, "jpg"), variant("avif", 1280, "avif")]);
  const hero = heroImageFromAsset(cover);
  assert.equal(hero?.src, "/art/jpeg.jpg");
  assert.equal(hero.width, 640); assert.equal(hero.height, 360);
});

test("an AVIF-only declaration is not a universally decodable static hero", () => {
  const cover = manifest([variant("avif-only", 1280, "avif")]);
  assert.equal(heroImageFromAsset(cover), undefined);
});

test("picture sources obey the same universal tier and media boundary as img", () => {
  const cover = manifest([
    variant("jpeg", 1280, "jpg"), variant("avif", 1280, "avif"),
    variant("high", 1280, "webp", { minTier: "HIGH" }),
    variant("mobile", 1280, "avif", { media: "(max-width: 600px)" }),
  ]);
  assert.deepEqual(heroImageFromAsset(cover)?.sources.map((source) => source.src), ["/art/avif.avif"]);
});

test("widest eligible JPEG or PNG wins independently of larger restricted variants", () => {
  const cover = manifest([
    variant("small", 640, "jpg"), variant("png", 1280, "png", { minTier: "LITE" }),
    variant("huge", 2560, "jpg", { minTier: "HIGH" }), variant("webp", 1280, "webp"),
  ]);
  const snapshot = structuredClone(cover);
  const hero = heroImageFromAsset(cover)!;
  assert.equal(hero.src, "/art/png.png");
  assert.deepEqual(hero.sources.map((source) => source.src), ["/art/webp.webp"]);
  assert.deepEqual(cover, snapshot, "projection may not reorder or rewrite the manifest");
});

test("current production cover output and format negotiation remain unchanged", () => {
  const hero = heroImageFromAsset(getProductionCoverAsset("the-truman-show")!)!;
  assert.equal(hero.src, "/og/truman-making-wide.jpg");
  assert.equal(hero.width, 1280); assert.equal(hero.height, 720);
  assert.deepEqual(hero.sources.map((source) => [source.src, source.type]), [["/og/truman-making-wide.avif", "image/avif"]]);
});
