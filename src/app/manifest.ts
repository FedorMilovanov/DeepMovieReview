import type { MetadataRoute } from "next";

/**
 * Installable-app metadata for Caustics.
 *
 * The pool shipped a `manifest.webmanifest` with the old name and the old
 * monogram; this route replaces it, so the installed icon and the tab icon are
 * the same emblem (ring and one caustic wave) and the name is the one the
 * owner chose.
 *
 * Maskable is a separate file with 18 % padding: Android crops maskable icons
 * to its own shape, and the ring must survive that crop.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Caustics — исследование кино",
    short_name: "Caustics",
    description:
      "Сначала фильм, доказательства — потом вердикт: история, люди, отношения, идеи, форма и моральная структура фильма.",
    start_url: "/",
    display: "standalone",
    background_color: "#030303",
    theme_color: "#030303",
    lang: "ru",
    icons: [
      { src: "/brand/app/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/app/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/app/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
