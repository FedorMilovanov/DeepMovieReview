"use client";

import { useEffect, useRef } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { useNearViewport } from "@/lib/use-near-viewport";

/**
 * The threshold: a still that keeps its light moving.
 *
 * The film index opens with a doorway of light because that is what the page is
 * — the way in, not the review itself. The picture is a photograph, and the loop
 * was not generated: `scripts/brand/render-threshold-loop.py` displaces the light
 * in the same frame, eight seconds, seam measured against an ordinary step. So
 * the plinth does not move, the doorframe does not move, and only the caustics on
 * the wall and the floor travel.
 *
 * Rules are the cover's, because they were paid for once: nothing is fetched
 * until the band is near the viewport; a phone gets the 960×540 cut; reduced
 * motion, Save-Data or Lite leave the poster, which is a complete picture.
 * There is no pause control here — the plate carries no claim, so there is
 * nothing to stop reading.
 */
const FULL_SOURCES = [{ src: "/brand/motion/threshold-full.mp4", type: "video/mp4" }];
const LITE_SOURCES = [{ src: "/brand/motion/threshold-lite.mp4", type: "video/mp4" }];

const FULL_POSTER = "/brand/motion/threshold-full.jpg";
const SMALL_POSTER = "/brand/motion/threshold-lite.jpg";

const NARROW_VIEWPORT = 760;

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

const SLOW_NETWORKS = new Set(["slow-2g", "2g", "3g"]);

export function ThresholdPlate() {
  const { tier, reducedMotion, viewportWidth } = useExperienceQuality();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const attached = useRef(false);
  const inView = useNearViewport(videoRef);

  const lightCut = tier === "LITE" || (viewportWidth > 0 && viewportWidth < NARROW_VIEWPORT);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;

    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
    if (reducedMotion || connection?.saveData || !inView) {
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
  }, [inView, lightCut, reducedMotion]);

  return (
    <div className="thresholdPlate" aria-hidden="true" data-still={reducedMotion || undefined}>
      <video
        ref={videoRef}
        className="thresholdPlateMedia"
        poster={lightCut ? SMALL_POSTER : FULL_POSTER}
        muted
        loop
        playsInline
        preload="none"
        tabIndex={-1}
      />
    </div>
  );
}
