import { variantAllowedForTier, type VisualAssetManifest, type VisualAssetVariant } from "./visual-assets";

/**
 * A static server projection cannot evaluate device tier or browser media.
 * Share this eligibility rule across heroes and article/character illustrations
 * rather than silently stripping restrictions when constructing picture URLs.
 */
export function universalDisplayVariants(manifest: VisualAssetManifest): VisualAssetVariant[] {
  return manifest.variants.filter((variant) => variant.purpose === "display" &&
    variantAllowedForTier(variant, "LITE") && variant.media === undefined);
}

export type IllustrationView = {
  src: string;
  srcSet: string;
  sizes: string;
  width: number;
  height: number;
  alt: string;
  sources: Array<{ srcSet: string; type: string }>;
};

/** A srcset may declare each width once; stable input order breaks encode ties. */
function uniqueWidths(variants: readonly VisualAssetVariant[]): VisualAssetVariant[] {
  const widths = new Set<number>();
  return variants.filter((variant) => {
    if (widths.has(variant.width)) return false;
    widths.add(variant.width);
    return true;
  });
}

/** Responsive static illustration with a universal JPEG/PNG fallback. */
export function buildIllustrationView(asset: VisualAssetManifest): IllustrationView | undefined {
  if (!asset.alt.trim()) return undefined;
  const display = universalDisplayVariants(asset).sort((a, b) => a.width - b.width);
  // At equal widths prefer JPEG to PNG, without mixing duplicate descriptors.
  const raster = uniqueWidths(display.filter((variant) => variant.format === "jpg" || variant.format === "png")
    .sort((a, b) => a.width - b.width || Number(a.format === "png") - Number(b.format === "png")));
  const fallback = raster[0];
  if (!fallback) return undefined;
  const srcSetOf = (variants: readonly VisualAssetVariant[]) =>
    variants.map((variant) => `${variant.src} ${variant.width}w`).join(", ");
  const sources = (["avif", "webp"] as const).flatMap((format) => {
    const variants = uniqueWidths(display.filter((variant) => variant.format === format));
    return variants.length ? [{ srcSet: srcSetOf(variants), type: `image/${format}` }] : [];
  });
  return {
    src: fallback.src,
    srcSet: srcSetOf(raster),
    sizes: "(max-width: 820px) 100vw, 760px",
    width: fallback.width,
    height: fallback.height,
    alt: asset.alt,
    sources,
  };
}
