"use client";

import { useEffect, useRef, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { useNearViewport } from "@/lib/use-near-viewport";

/**
 * The cover, at the top of the page, alive.
 *
 * One frame of the arch: black stone over still water, an entrance with light
 * behind it. Eight seconds of that light moving — the frame is a still, the
 * movement is computed, not filmed and not generated per frame: see
 * `scripts/brand/render-threshold-loop.py --preset=arch`. The words on the band
 * are real text and the wordmark is the site's own vector lockup, so nothing
 * goes soft at any zoom or pixel density.
 *
 * Two weights, decided after mount: a phone gets the 24 fps cut, a desktop the
 * 30 fps one; both are 1200×630 and share one poster. Nothing is fetched before
 * the band is near the viewport, and reduced motion, Save-Data or an explicit
 * pause leaves the poster, which is a complete picture.
 *
 * No heading here on purpose: the page has exactly one h1 and it belongs to the
 * issue below. This band is announced by its label and its one line of text.
 */
type Source = { src: string; type: string };

/**
 * One still of the arch — a ring of black stone over still water, gold crawling
 * on its inner surface — and the light in it displaced for eight seconds by
 * `scripts/brand/render-threshold-loop.py --preset=arch`. No WebM companion: at
 * 434 KB the H.264 file is already smaller than the poster budget of most
 * sites, and a second encode would only be a second thing to keep in sync.
 */
const FULL_SOURCES: Source[] = [{ src: "/brand/motion/cover-arch-full.mp4", type: "video/mp4" }];

const LITE_SOURCES: Source[] = [{ src: "/brand/motion/cover-arch-lite.mp4", type: "video/mp4" }];

/* Both cuts are 1200×630, so one poster serves both: a second file would be the
   same pixels under a different name. */
const FULL_POSTER = "/brand/motion/cover-arch-full.jpg";
const SMALL_POSTER = FULL_POSTER;

/** Below this width the phone cut wins even when the tier says otherwise. */
const NARROW_VIEWPORT = 760;

/**
 * The length of the loop, printed on the band. It is a constant because the
 * sentence under the plate is a promise: a five-second loop that says "eight
 * seconds" is the kind of small lie a reader never reports but always notices.
 */
const LOOP_SECONDS = 8;

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

const SLOW_NETWORKS = new Set(["slow-2g", "2g", "3g"]);

export function CoverHero() {
  const { tier, reducedMotion, viewportWidth } = useExperienceQuality();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const attached = useRef(false);
  const inView = useNearViewport(videoRef);
  const [paused, setPaused] = useState(false);

  // A phone reports MEDIUM on the WebGPU branch of the quality ladder, so width
  // decides the cut as well as the tier does.
  const lightCut = tier === "LITE" || (viewportWidth > 0 && viewportWidth < NARROW_VIEWPORT);
  const still = reducedMotion || paused;

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;

    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
    if (still || connection?.saveData || !inView) {
      element.pause();
      return;
    }

    if (!attached.current) {
      const slow = connection?.effectiveType ? SLOW_NETWORKS.has(connection.effectiveType) : false;
      for (const source of lightCut || slow ? LITE_SOURCES : FULL_SOURCES) {
        const node = document.createElement("source");
        node.src = source.src;
        node.type = source.type;
        element.append(node);
      }
      attached.current = true;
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
  }, [inView, lightCut, still]);

  return (
    <section className="coverHero" aria-label="Обложка выпуска" data-still={still || undefined}>
      <video
        ref={videoRef}
        className="coverHeroMedia"
        poster={lightCut ? SMALL_POSTER : FULL_POSTER}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
      />
      <span className="coverHeroShade" aria-hidden="true" />
      <div className="coverHeroFurniture sectionShell" aria-hidden="true">
        <span>Обложка · выпуск 01</span>
        <span className="coverHeroFurnitureNote">Свет движется · {LOOP_SECONDS} секунд</span>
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
