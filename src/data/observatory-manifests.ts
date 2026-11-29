import type { VisualAssetManifest } from "@/lib/visual-assets";
import { assertValidVisualAssetRegistry } from "@/lib/visual-asset-integrity";

/**
 * Platform entrance artwork: «Обсерватория глубин».
 *
 * Original, text-free generated platform illustration of an underwater cinema
 * observatory (contemplative figure, whale, projector, reading lamps). It is
 * the visual foundation of DEEP WATERS and is deliberately not a film still:
 * it carries no scene, actor or frame from any analysed work. The desktop and
 * mobile crops are the same art direction, re-encoded and re-cropped — never
 * two independently generated scenes presented as one.
 */
const provenance = {
  sourceKind: "generated" as const,
  generator: "ChatGPT image generation",
  createdAt: "2026-11-28",
  promptVersion: "observatory-v1",
  sourceReference: "sha256:abeeefd70519b7cd02fb4a6951d2e65c3bb1096b9c101a61c789118af5189565",
  editorialNotes:
    "Original text-free platform illustration; contemplative figure in an imagined underwater cinema observatory. Not a film frame. Portrait art direction is a centered crop of the same original, not an independently generated scene.",
};

export const observatoryDesktopAsset: VisualAssetManifest = {
  schemaVersion: 1,
  id: "platform-observatory-desktop",
  role: "background",
  title: "Обсерватория глубин — широкий экран",
  alt: "",
  decorative: true,
  aspectRatio: 16 / 9,
  focalPoint: { x: 0.54, y: 0.62 },
  textSafeZones: [{ x: 0.22, y: 0.08, width: 0.56, height: 0.42 }],
  subjectSafeZone: { x: 0.42, y: 0.5, width: 0.23, height: 0.35 },
  variants: [
    { id: "observatory-desktop-960", purpose: "display", src: "/art/observatory-960.webp", format: "webp", width: 960, height: 540, byteSize: 59322 },
    { id: "observatory-desktop-1600", purpose: "display", src: "/art/observatory-1600.webp", format: "webp", width: 1600, height: 900, byteSize: 127114 },
  ],
  provenance,
};

export const observatoryMobileAsset: VisualAssetManifest = {
  schemaVersion: 1,
  id: "platform-observatory-mobile",
  role: "background",
  title: "Обсерватория глубин — портретная композиция",
  alt: "",
  decorative: true,
  aspectRatio: 9 / 16,
  focalPoint: { x: 0.49, y: 0.63 },
  textSafeZones: [{ x: 0.04, y: 0.05, width: 0.92, height: 0.42 }],
  subjectSafeZone: { x: 0.19, y: 0.52, width: 0.62, height: 0.32 },
  variants: [
    { id: "observatory-mobile-540", purpose: "display", src: "/art/observatory-mobile-540.webp", format: "webp", width: 540, height: 960, byteSize: 28390 },
    { id: "observatory-mobile-720", purpose: "display", src: "/art/observatory-mobile-720.webp", format: "webp", width: 720, height: 1280, byteSize: 39904 },
  ],
  provenance,
};

// The entrance artwork passes through the same fail-closed integrity contract
// as the film illustrations: a malformed manifest fails the build loudly here
// rather than shipping a broken or mislabelled entrance.
assertValidVisualAssetRegistry([observatoryDesktopAsset, observatoryMobileAsset]);
