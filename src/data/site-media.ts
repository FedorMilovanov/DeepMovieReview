/**
 * Site chrome and platform media that lives in `public/art` outside the film
 * illustration registries. Every file under `public/art` is declared here with
 * its role and status so no asset is an orphan: the premium contract (CR12)
 * treats an undeclared file as lost provenance.
 *
 * Media retention rule (docs/59-BRANCHES-AND-IDEAS-AUDIT.md): media is never
 * deleted without a separate owner decision. Superseded plates therefore stay
 * on disk and are declared here as `retained` instead of being removed.
 *
 * `src/components/site-header.tsx` reads its emblem paths from this registry —
 * the declaration and the wiring cannot drift apart.
 */

export type SiteMediaRole = "brand-poster" | "brand-hover-loop" | "hero-plate";

export type SiteMediaRecord = {
  /** Stable id; cross-references use this, never the display path. */
  id: string;
  src: string;
  role: SiteMediaRole;
  /**
   * `active` — referenced by shipped markup.
   * `retained` — superseded but kept on disk under the media retention rule.
   */
  status: "active" | "retained";
  /** Human-readable provenance: what it is and why it is (still) here. */
  note: string;
};

export const CAUSTICS_EMBLEM = "/art/caustics-emblem.png";
export const CAUSTICS_HOVER_LOOP = "/art/caustics-hover.mp4";

export const siteMedia: SiteMediaRecord[] = [
  {
    id: "caustics-emblem",
    src: CAUSTICS_EMBLEM,
    role: "brand-poster",
    status: "active",
    note: "Video poster for the header caustics loop; wired in site-header.tsx (brandMark video poster).",
  },
  {
    id: "caustics-hover",
    src: CAUSTICS_HOVER_LOOP,
    role: "brand-hover-loop",
    status: "active",
    note: "Lazy-loaded hover loop behind the header emblem; wired in site-header.tsx (loaded on first hover intent).",
  },
  {
    id: "observatory-1600",
    src: "/art/observatory-1600.webp",
    role: "hero-plate",
    status: "retained",
    note: "Desktop observatory hero plate (commit 7edf6c68 'Import verified observatory art variants'). The shipped hero now resolves through src/data/observatory-manifests.ts to /covers/kling-hypnotic.webp; this earlier plate is retained under the media retention rule.",
  },
  {
    id: "observatory-960",
    src: "/art/observatory-960.webp",
    role: "hero-plate",
    status: "retained",
    note: "Mid-width observatory hero plate, same import wave as observatory-1600 and superseded the same way; retained under the media retention rule.",
  },
  {
    id: "observatory-mobile-540",
    src: "/art/observatory-mobile-540.webp",
    role: "hero-plate",
    status: "retained",
    note: "Portrait observatory hero plate (small width), superseded by /covers/kling-hypnotic-mobile.webp via observatory-manifests.ts; retained under the media retention rule.",
  },
  {
    id: "observatory-mobile-720",
    src: "/art/observatory-mobile-720.webp",
    role: "hero-plate",
    status: "retained",
    note: "Portrait observatory hero plate (large width), superseded the same way; retained under the media retention rule.",
  },
];

export function getSiteMedia(id: string): SiteMediaRecord {
  const record = siteMedia.find((entry) => entry.id === id);
  if (!record) throw new Error(`Unknown site media id: ${id}`);
  return record;
}
