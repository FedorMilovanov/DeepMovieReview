"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";

/**
 * The cover, at the top of the page, alive.
 *
 * This is the same eight seconds of light as the share card, with the painted
 * typography removed: the words here are real text and the wordmark is the
 * site's own vector lockup, so nothing goes soft at any zoom or pixel density.
 * The plate with drawn letters still exists — it is the social card.
 *
 * Two weights, decided after mount: a phone gets 24 fps without grain, a
 * desktop gets 60 fps with grain. Nothing is fetched before the band is near
 * the viewport, and reduced motion, Save-Data or an explicit pause leaves the
 * poster, which is a complete picture.
 *
 * No heading here on purpose: the page has exactly one h1 and it belongs to the
 * issue below. This band is announced by its label and its one line of text.
 */
type Source = { src: string; type: string };

const FULL_SOURCES: Source[] = [
  { src: "/brand/motion/cover-light.webm", type: "video/webm" },
  { src: "/brand/motion/cover-light.mp4", type: "video/mp4" },
];

const LITE_SOURCES: Source[] = [
  { src: "/brand/motion/cover-light-lite.webm", type: "video/webm" },
  { src: "/brand/motion/cover-light-lite.mp4", type: "video/mp4" },
];

const FULL_POSTER = "/brand/motion/cover-light.jpg";
const SMALL_POSTER = "/brand/motion/cover-light-lite.jpg";

const NEAR_VIEWPORT = "200px 0px";
const NARROW_VIEWPORT = 760;

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

const SLOW_NETWORKS = new Set(["slow-2g", "2g", "3g"]);
const hasObserver = typeof IntersectionObserver !== "undefined";

/** Visibility read as an external store: no state is written from an effect. */
function useNearViewport(ref: RefObject<HTMLVideoElement | null>) {
  const visible = useRef(false);

  return useSyncExternalStore(
    (notify) => {
      const element = ref.current;
      if (!element || !hasObserver) return () => {};
      const observer = new IntersectionObserver(
        (entries) => {
          visible.current = entries.some((entry) => entry.isIntersecting);
          notify();
        },
        { rootMargin: NEAR_VIEWPORT },
      );
      observer.observe(element);
      return () => observer.disconnect();
    },
    () => (hasObserver ? visible.current : true),
    () => false,
  );
}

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
        <span className="coverHeroFurnitureNote">Свет, посчитанный заново · 8 секунд</span>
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
