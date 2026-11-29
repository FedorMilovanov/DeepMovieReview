"use client";

import { useEffect, useRef, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";

/**
 * The journal cover, played as light rather than as a picture.
 *
 * The same eight seconds exist in two weights. A phone gets the 900 px, 24 fps
 * cut where the grain is off: the noise is what the codec pays for, and on a
 * 390 pt screen nobody sees the difference. A desktop gets 1200 px at 60 fps
 * with the grain left in, because that is where the texture is legible.
 *
 * Nothing is decided on the server. The first paint is a single poster frame,
 * which is also the answer for anyone with reduced motion on, for Save-Data
 * requests and for browsers without an intersection observer. Video only
 * arrives once the plate is near the viewport, and it stops playing when it
 * leaves or the tab goes to the background.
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

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

const SLOW_NETWORKS = new Set(["slow-2g", "2g", "3g"]);

export function CausticsPlate({ className }: { className?: string }) {
  const { tier, reducedMotion } = useExperienceQuality();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [inView, setInView] = useState(false);
  /**
   * The tier alone is not the answer. A phone reports MEDIUM on the WebGPU
   * branch of the quality ladder, so width and network decide the cut too.
   */
  const [lightCut, setLightCut] = useState(false);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
    const narrow = window.innerWidth < 760;
    const slow = connection?.effectiveType ? SLOW_NETWORKS.has(connection.effectiveType) : false;
    setLightCut(tier === "LITE" || narrow || slow);
  }, [tier]);

  useEffect(() => {
    if (reducedMotion) return;
    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
    if (connection?.saveData) return;

    const element = videoRef.current;
    if (!element) return;

    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: "240px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [reducedMotion]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || !inView || loaded || reducedMotion) return;

    for (const source of lightCut ? LITE_SOURCES : FULL_SOURCES) {
      const node = document.createElement("source");
      node.src = source.src;
      node.type = source.type;
      element.append(node);
    }
    element.load();
    setLoaded(true);
  }, [inView, loaded, lightCut, reducedMotion]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || !loaded) return;

    const sync = () => {
      if (document.visibilityState !== "visible" || !inView) {
        element.pause();
        return;
      }
      void element.play().catch(() => {
        /* Autoplay refused: the poster stays, and that is a complete picture. */
      });
    };

    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [loaded, inView]);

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
