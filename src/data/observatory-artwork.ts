import { existsSync } from "node:fs";
import { join } from "node:path";
import { observatoryDesktopAsset, observatoryMobileAsset } from "@/data/observatory-manifests";

/**
 * The entrance artwork the journal loads. Fail-closed: when the approved
 * observatory files are missing from the deploy (partial copy, stripped
 * artifact), the entrance falls back to the static Phase-A hero plate rather
 * than rendering a broken or empty scene.
 */
export type ObservatoryArtwork = {
  src: string;
  desktop?: string;
  mobile?: string;
  original: boolean;
  video?: { desktop: string; mobile: string };
};

export function getObservatoryArtwork(): ObservatoryArtwork {
  const desktop = observatoryDesktopAsset.variants;
  const mobile = observatoryMobileAsset.variants;
  const allVariantsPresent = [...desktop, ...mobile].every((variant) =>
    existsSync(join(process.cwd(), "public", variant.src.slice(1))),
  );
  if (!allVariantsPresent) {
    return { src: "/art/hero-master.jpg", original: false };
  }
  const srcSet = (items: typeof desktop) => items.map((item) => `${item.src} ${item.width}w`).join(", ");
  const video = { desktop: "/art/observatory-desktop.mp4", mobile: "/art/observatory-mobile.mp4" };
  const videoAvailable = Object.values(video).every((src) =>
    existsSync(join(process.cwd(), "public", src.slice(1))),
  );
  return {
    src: desktop[desktop.length - 1].src,
    desktop: srcSet(desktop),
    mobile: srcSet(mobile),
    original: true,
    video: videoAvailable ? video : undefined,
  };
}
