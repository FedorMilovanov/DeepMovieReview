import type { VisualAssetManifest } from "../lib/visual-assets";

/** Film-specific homepage art is conceptual illustration, never film evidence. */
export const trumanHomeAsset: VisualAssetManifest = {
  schemaVersion: 1,
  id: "truman-home-illustration",
  filmSlug: "the-truman-show",
  role: "hero",
  title: "Улица под студийным светом",
  alt: "Редакционная иллюстрация: человек с портфелем идёт по тихой улице, над домами виден студийный осветительный прибор.",
  aspectRatio: 1376 / 768,
  focalPoint: { x: 0.65, y: 0.5 },
  mobileFocalPoint: { x: 0.65, y: 0.5 },
  variants: [{
    id: "truman-home-display",
    purpose: "display",
    src: "/art/truman-home-hero.jpg",
    format: "jpg",
    width: 1376,
    height: 768,
    byteSize: 182387,
  }],
  provenance: {
    sourceKind: "generated",
    generator: "Arena.ai image generation; the agent commissioned and corrected the image",
    promptVersion: "truman-home-street-v1",
    createdAt: "2026-10-31",
    editorialNotes: "An anonymous figure in an invented suburb beneath studio lighting. The generated sign lettering was removed, then the image was compressed to JPEG. Not a film frame, actor portrait, set reconstruction or evidence.",
  },
};

export const fastFuriousHomeAsset: VisualAssetManifest = {
  schemaVersion: 1,
  id: "fast-furious-home-illustration",
  filmSlug: "the-fast-and-the-furious",
  role: "hero",
  title: "Уличные огни и ночной старт",
  alt: "Редакционная картина: чёрный маслкар на мокром ночном асфальте Лос-Анджелеса в свете огней",
  aspectRatio: 2.39,
  focalPoint: { x: 0.5, y: 0.5 },
  mobileFocalPoint: { x: 0.5, y: 0.5 },
  variants: [{
    id: "fast-furious-home-display",
    purpose: "display",
    src: "/art/fast-furious-home-hero.jpg",
    format: "jpg",
    width: 1600,
    height: 672,
    byteSize: 180000,
  }],
  provenance: {
    sourceKind: "generated",
    generator: "Arena.ai image generation",
    promptVersion: "fast-furious-night-street-v1",
    createdAt: "2026-11-29",
    editorialNotes: "Atmospheric street racing setting in nocturnal LA. Clean editorial artwork.",
  },
};

export const filmHomeAssets: VisualAssetManifest[] = [trumanHomeAsset, fastFuriousHomeAsset];

export function getFilmHomeAsset(slug: string): VisualAssetManifest | undefined {
  return filmHomeAssets.find((asset) => asset.filmSlug === slug);
}
