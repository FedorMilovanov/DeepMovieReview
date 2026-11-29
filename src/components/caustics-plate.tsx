"use client";

import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";

/**
 * The journal cover, played as light rather than as a picture.
 *
 * The same eight seconds exist in two weights. A phone gets the 24 fps cut where
 * the grain is off: noise is what the codec pays for, and on a 390 pt screen
 * nobody sees the difference. A desktop gets 1200 px at 60 fps with the grain
 * left in, because that is where the texture is legible.
 *
 * Nothing is decided on the server. The first paint is a single poster frame,
 * which is also the answer for anyone with reduced motion on, for Save-Data
 * requests and for browsers without an intersection observer. Video only
 * arrives once the plate is near the viewport, and it stops when it leaves or
 * when the tab goes to the background.
 */
type Source = { src: string; type: string };

const FULL_SOURCES: Source[] = [
  { src: "/brand/motion/cover-v6.webm", type: "video/webm" },
  { src: "/brand/motion/cover-v6.mp4", type: "video/mp4" },
];

const LITE_SOURCES: Source[] = [
  { src: "/brand/motion/cover-v6-lite.webm", type: "video/webm" },
  { src: "/brand/motion/cover-v6-lite.mp4", type: "video/mp4" },
];

const SMALL_POSTER = "/brand/motion/cover-v6-lite.jpg";
const FULL_POSTER = "/brand/motion/cover-v6.jpg";

const NEAR_VIEWPORT = "240px 0px";
const NARROW_VIEWPORT = 760;

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

const SLOW_NETWORKS = new Set(["slow-2g", "2g", "3g"]);
const hasObserver = typeof IntersectionObserver !== "undefined";

function connectionInfo(): NetworkInformation | undefined {
  return (navigator as Navigator & { connection?: NetworkInformation }).connection;
}

/**
 * Visibility, read as an external store rather than copied into state: the
 * observer already is the source of truth, and copying it would mean writing
 * state from an effect on every scroll tick.
 */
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

export function CausticsPlate({ className }: { className?: string }) {
  const { tier, reducedMotion, viewportWidth } = useExperienceQuality();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const attached = useRef(false);
  const inView = useNearViewport(videoRef);

  // A phone reports MEDIUM on the WebGPU branch of the quality ladder, so width
  // decides the cut as well as the tier does.
  const lightCut = tier === "LITE" || (viewportWidth > 0 && viewportWidth < NARROW_VIEWPORT);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;

    const stop = () => element.pause();
    const connection = connectionInfo();
    if (reducedMotion || connection?.saveData || !inView) {
      stop();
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
          /* Autoplay refused: the poster stays, and that is a complete picture. */
        });
      } else {
        stop();
      }
    };

    resume();
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [inView, lightCut, reducedMotion]);

  return (
    <figure className={className ? `coverPlate ${className}` : "coverPlate"}>
      <video
        ref={videoRef}
        className="coverPlateMedia"
        poster={lightCut ? SMALL_POSTER : FULL_POSTER}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
      />
      <figcaption className="coverPlateCaption">
        <span className="coverPlateRule" aria-hidden="true" />
        Обложка Caustics · каустики, 8 секунд
        {/* The headline is painted into the frame, so it is announced here instead. */}
        <span className="visuallyHidden">На обложке: исследование кино через библейскую картину мира.</span>
      </figcaption>
    </figure>
  );
}
