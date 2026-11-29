"use client";

import { useEffect, useRef, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { useNearViewport } from "@/lib/use-near-viewport";

/**
 * The cover, at the top of the page, alive.
 *
 * Two plates, one of them on screen at a time, and a switch between them in the
 * corner. That is not decoration: the cover is the one place where the site
 * argues what it is, and there are two honest answers. *Stone* is an entrance
 * of black stone over still water with light crawling on its inner surface,
 * four hundred and fifty lines of Python displacing one still — it looks
 * printed, and it breathes about as much as print does. *Water* is a filmed
 * take: caustics descending a black column, forty-five percent of the frame
 * moving, generated outside the repository and looped palindromically here.
 *
 * The owner's call is to keep both rather than choose, so the cover carries a
 * small switch and each plate can be judged against the other in one click.
 * Neither is a frame in a gallery; both are the first thing a reader sees, and
 * both are held to the same budgets below.
 *
 * Nothing is fetched before the band is near the viewport, only the active
 * plate is ever attached, and reduced motion, Save-Data or an explicit pause
 * leaves the posters — which are complete pictures, not first frames.
 *
 * No heading here on purpose: the page has exactly one h1 and it belongs to the
 * issue below. This band is announced by its label, its copy and the switch.
 */
type Source = { src: string; type: string };

type Plate = {
  /** Stable name, also the `data-plate` hook the stylesheet crops with. */
  id: string;
  /** What the switch says. Two words at most: it sits in a corner. */
  label: string;
  /** Printed beside the loop, and it is a promise — see LOOP note below. */
  seconds: number;
  full: Source[];
  lite: Source[];
  poster: string;
  smallPoster: string;
};

/**
 * The plates, in the order the switch lists them.
 *
 * `water` is the Kling take of the owner's caustics prompt, reduced from 2.33 MB
 * to 353 KB by `scripts/brand/loop-from-video.py`: 2.5 seconds forward and 2.5
 * back, so the seam is a palindrome rather than a cut. `arch` is the drawn
 * plate from `render-threshold-loop.py --preset=arch`, 8 seconds, both cuts
 * 1200×630.
 *
 * Both posters are 1200×630 and both are shipped: the second one is 80 KB and
 * it is the whole reason the switch is instant instead of a black flash. The
 * video behind an inactive plate is never requested — `preload="none"` plus a
 * source list that is only attached on activation.
 */
const PLATES: Plate[] = [
  {
    id: "water",
    label: "Вода",
    seconds: 5,
    full: [{ src: "/brand/motion/cover-kling-full.mp4", type: "video/mp4" }],
    lite: [{ src: "/brand/motion/cover-kling-lite.mp4", type: "video/mp4" }],
    poster: "/brand/motion/cover-kling-full.jpg",
    smallPoster: "/brand/motion/cover-kling-full.jpg",
  },
  {
    id: "arch",
    label: "Камень",
    seconds: 8,
    full: [{ src: "/brand/motion/cover-arch-full.mp4", type: "video/mp4" }],
    lite: [{ src: "/brand/motion/cover-arch-lite.mp4", type: "video/mp4" }],
    poster: "/brand/motion/cover-arch-full.jpg",
    smallPoster: "/brand/motion/cover-arch-full.jpg",
  },
];

/** What a first visit shows. The filmed take, because that is the one in doubt. */
const OPENING_PLATE = "water";

/** Below this width the phone cut wins even when the tier says otherwise. */
const NARROW_VIEWPORT = 760;

/** How long the outgoing plate stays playing while the incoming one fades in. */
const CROSSFADE_MS = 700;

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

const SLOW_NETWORKS = new Set(["slow-2g", "2g", "3g"]);

export function CoverHero() {
  const { tier, reducedMotion, viewportWidth } = useExperienceQuality();
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const attached = useRef<Set<string>>(new Set());
  const handover = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inView = useNearViewport(sectionRef);
  const [paused, setPaused] = useState(false);
  const [activeId, setActiveId] = useState(OPENING_PLATE);

  // A phone reports MEDIUM on the WebGPU branch of the quality ladder, so width
  // decides the cut as well as the tier does.
  const lightCut = tier === "LITE" || (viewportWidth > 0 && viewportWidth < NARROW_VIEWPORT);
  const still = reducedMotion || paused;
  const active = PLATES.find((plate) => plate.id === activeId) ?? PLATES[0];

  useEffect(() => {
    const element = videoRefs.current[active.id];
    if (!element) return;

    // The outgoing plate keeps playing for the length of the fade, then stops:
    // freezing it mid-motion would be visible through a 700 ms crossfade.
    if (handover.current) clearTimeout(handover.current);
    for (const plate of PLATES) {
      if (plate.id === active.id) continue;
      const other = videoRefs.current[plate.id];
      if (!other || other.paused) continue;
      handover.current = setTimeout(() => other.pause(), CROSSFADE_MS);
    }

    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
    if (still || connection?.saveData || !inView) {
      element.pause();
      return;
    }

    if (!attached.current.has(active.id)) {
      const slow = connection?.effectiveType ? SLOW_NETWORKS.has(connection.effectiveType) : false;
      for (const source of lightCut || slow ? active.lite : active.full) {
        const node = document.createElement("source");
        node.src = source.src;
        node.type = source.type;
        element.append(node);
      }
      attached.current.add(active.id);
      element.load();
    }

    const resume = () => {
      if (document.visibilityState === "visible") {
        void element.play().catch(() => {
          /* Autoplay refused: the poster is a complete picture, so nothing is lost. */
        });
      } else {
        element.pause();
      }
    };

    resume();
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [active, inView, lightCut, still]);

  useEffect(() => () => {
    if (handover.current) clearTimeout(handover.current);
  }, []);

  return (
    <section
      ref={sectionRef}
      className="coverHero"
      aria-label="Обложка выпуска"
      data-still={still || undefined}
    >
      {PLATES.map((plate) => (
        <video
          key={plate.id}
          ref={(node) => {
            videoRefs.current[plate.id] = node;
          }}
          className="coverHeroMedia"
          data-plate={plate.id}
          data-active={plate.id === active.id || undefined}
          poster={lightCut ? plate.smallPoster : plate.poster}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
        />
      ))}
      <span className="coverHeroShade" aria-hidden="true" />
      {/* The switch: two plates, one pressed. It is a group rather than a
          select because there are exactly two and both are already named on
          screen; `aria-pressed` is the state a screen reader gets. */}
      <div className="coverHeroPlates" role="group" aria-label="Фон обложки">
        {PLATES.map((plate) => (
          <button
            key={plate.id}
            type="button"
            className="coverHeroPlate"
            aria-pressed={plate.id === active.id}
            onClick={() => setActiveId(plate.id)}
          >
            {plate.label}
          </button>
        ))}
      </div>
      <div className="coverHeroFurniture sectionShell" aria-hidden="true">
        <span>Обложка · выпуск 01</span>
        <span className="coverHeroFurnitureNote">Свет движется · {active.seconds} секунд</span>
      </div>
      <div className="coverHeroCopy sectionShell">
        {/* The lockup is the header's own vector mark, painted by CSS, so the
            wordmark has no raster step and no second copy of the paths. */}
        <span className="coverHeroLockup" aria-hidden="true" />
        <p className="coverHeroLine">
          Исследование кино через библейскую картину мира. Сначала фильм, доказательства — потом вердикт.
        </p>
        <div className="coverHeroActions">
          <a className="coverHeroCue" href="#hero-title">
            Избранный разбор <span aria-hidden="true">↓</span>
          </a>
          {reducedMotion ? null : (
            <button
              type="button"
              className="coverHeroToggle"
              aria-pressed={paused}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? "Оживить свет" : "Остановить свет"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
