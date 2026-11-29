import type { VisualAssetManifest } from "../lib/visual-assets";

/** Film-specific homepage art is conceptual illustration, never film evidence. */
export const trumanHomeAsset: VisualAssetManifest = {
  schemaVersion: 1,
  id: "truman-home-illustration",
  filmSlug: "the-truman-show",
  role: "hero",
  title: "Улица под студийным светом",
  alt: "Редакционная картина: человек с портфелем идёт по тихой улице, над домами виден студийный осветительный прибор.",
  aspectRatio: 2.39,
  focalPoint: { x: 0.65, y: 0.5 },
  mobileFocalPoint: { x: 0.65, y: 0.5 },
  variants: [{
    id: "truman-home-display",
    purpose: "display",
    src: "/art/truman-home-hero-239.jpg",
    format: "jpg",
    width: 1600,
    height: 672,
    byteSize: 213508,
  }],
  provenance: {
    sourceKind: "generated",
    generator: "Arena Battle selection",
    promptVersion: "truman-home-street-239-v1",
    createdAt: "2026-11-29",
    editorialNotes: "An anonymous figure in an invented suburb beneath studio lighting. 2.39:1 cinema standard. Not a film frame.",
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
    byteSize: 197630,
  }],
  provenance: {
    sourceKind: "generated",
    generator: "Arena.ai image generation",
    promptVersion: "fast-furious-night-street-v1",
    createdAt: "2026-11-29",
    editorialNotes: "Atmospheric street racing setting in nocturnal LA. Clean editorial artwork. Not a film frame.",
  },
};

export const filmHomeAssets: VisualAssetManifest[] = [trumanHomeAsset, fastFuriousHomeAsset];

export function getFilmHomeAsset(slug: string): VisualAssetManifest | undefined {
  return filmHomeAssets.find((asset) => asset.filmSlug === slug);
}
