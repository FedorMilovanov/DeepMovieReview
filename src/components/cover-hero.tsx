"use client";

import { useEffect, useRef, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { useNearViewport } from "@/lib/use-near-viewport";

/**
 * The cover, at the top of the page, alive.
 *
 * Three plates, one of them on screen at a time, and a reel in the corner that
 * changes which. That is not decoration: the cover is the one place where the
 * site argues what it is, and there are three honest answers.
 *
 * *Water* is caustics descending a black column — forty-five percent of the frame
 * moving, the copy zone darker than either stone plate, filmed outside and looped
 * palindromically here. *Vortex* is an arch of black stone with light turning
 * inside it: a quarter of the frame alive, and its left third does not change by
 * a single level, which is exactly where the words sit. *Stone* is the drawn
 * plate, four hundred and fifty lines of Python displacing one still — the most
 * printed of the three, and the calmest.
 *
 * The owner's call is to keep them together rather than choose, so each can be
 * judged against the others in one click. None of them is a frame in a gallery;
 * each is the first thing a reader sees, and each is held to the same budgets.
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
 * The plates, in the order the reel lists them.
 *
 * `water` is the Kling take of the owner's caustics prompt, reduced from 2.33 MB
 * to 353 KB by `scripts/brand/loop-from-video.py`: 2.5 seconds forward and 2.5
 * back, so the seam is a palindrome rather than a cut. `vortex` is the Gemini
 * take of the arch, 1.62 MB cropped to the band from the top (its crown already
 * touches the top edge of the source) and 531 KB out, 4 seconds each way. `arch`
 * is the drawn plate from `render-threshold-loop.py --preset=arch`, 8 seconds.
 *
 * Every poster ships, at 73–79 KB each: they are the whole reason the reel is
 * instant instead of a black flash, and they are the entire standing cost of a
 * plate nobody has pressed. The video behind an idle plate is never requested —
 * `preload="none"` plus a source list that is only attached on activation.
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
    id: "vortex",
    label: "Вихрь",
    seconds: 8,
    full: [{ src: "/brand/motion/cover-gemini-full.mp4", type: "video/mp4" }],
    lite: [{ src: "/brand/motion/cover-gemini-lite.mp4", type: "video/mp4" }],
    poster: "/brand/motion/cover-gemini-full.jpg",
    smallPoster: "/brand/motion/cover-gemini-full.jpg",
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

/**
 * What a first visit shows.
 *
 * The vortex, because it is the plate the owner asked to see and because it is
 * the kindest of the three to read on: its left third does not move by a single
 * level, so the copy sits on still stone. One word changes it back.
 */
const OPENING_PLATE = "vortex";

/** Below this width the phone cut wins even when the tier says otherwise. */
const NARROW_VIEWPORT = 760;

/** How long the outgoing plate stays playing while the incoming one fades in. */
const CROSSFADE_MS = 900;

/**
 * The shutter. The band dips towards black for this long, the plate is swapped
 * at the darkest point, and the light comes back up — the way a projector reads
 * as having changed frame rather than as having glitched. Short enough that it
 * is felt and not watched.
 */
const SHUTTER_MS = 180;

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
  const [cut, setCut] = useState(false);
  const cutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    if (cutTimer.current) clearTimeout(cutTimer.current);
  }, []);

  /**
   * Change the plate, through the shutter unless motion was refused. The swap
   * happens while the band is at its darkest, so the two plates never overlap in
   * a way the eye can catch — and a reader who asked for no motion gets the
   * change in one frame, without a transition to sit through.
   */
  const choose = (id: string) => {
    if (id === activeId) return;
    if (reducedMotion) {
      setActiveId(id);
      return;
    }
    if (cutTimer.current) clearTimeout(cutTimer.current);
    setCut(true);
    cutTimer.current = setTimeout(() => {
      setActiveId(id);
      setCut(false);
    }, SHUTTER_MS);
  };

  const step = (direction: 1 | -1) => {
    const index = PLATES.findIndex((plate) => plate.id === activeId);
    const next = PLATES[(index + direction + PLATES.length) % PLATES.length];
    choose(next.id);
    sectionRef.current
      ?.querySelector<HTMLButtonElement>(`[data-plate-button="${next.id}"]`)
      ?.focus();
  };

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
      <span className="coverHeroShutter" data-cut={cut || undefined} aria-hidden="true" />
      <span className="coverHeroShade" aria-hidden="true" />
      {/* The reel: one slot per plate, numbered the way a print run numbers its
          frames, one of them lit. A group rather than a select because the
          plates are named on screen and a reader can see all of them at once;
          `aria-pressed` is the state a screen reader gets, and the arrow keys
          walk the reel for anyone who prefers them. */}
      <div
        className="coverHeroPlates"
        role="group"
        aria-label="Фон обложки"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            step(1);
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            step(-1);
          }
        }}
      >
        {PLATES.map((plate, index) => (
          <button
            key={plate.id}
            type="button"
            className="coverHeroPlate"
            data-plate-button={plate.id}
            aria-pressed={plate.id === active.id}
            onClick={() => choose(plate.id)}
          >
            <span className="coverHeroPlateIndex" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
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
