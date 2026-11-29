"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { useHydrated } from "@/lib/use-hydrated";
import type { ObservatoryArtwork } from "@/data/observatory-artwork";

/**
 * The journal entrance: an underwater cinema observatory. This is the one
 * moment of the product that is allowed to be a spectacle; everything after
 * it is reading and investigation. The video is enhancement — the artefact
 * underneath (poster + copy) is complete on its own, and stays static when
 * motion is reduced, the tab is hidden, the reader asks for less, the
 * connection signals data-saver, or the file cannot play.
 */
export function ObservatoryHero({ artwork }: { artwork: ObservatoryArtwork }) {
  const hydrated = useHydrated();
  const { reducedMotion, experienceMode, documentVisible, forcedColors } = useExperienceQuality();
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [videoLive, setVideoLive] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // An MP4 decoded by the platform decoder is not the GPU tier the 3D scenes
  // depend on, so only the reader's own motion/data choices gate it.
  const mayMove = hydrated && !reducedMotion && experienceMode !== "lite" && !forcedColors;
  const playing = mayMove && !paused;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setOnScreen(entries[0]?.isIntersecting ?? true),
      { threshold: 0.05 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const sources = artwork.video;
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !sources) return;
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    const constrained = connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType ?? "");
    const allowed = playing && onScreen && documentVisible && !constrained;
    if (!allowed) {
      video.pause();
      return;
    }
    const media = window.matchMedia("(max-width: 47.5rem)");
    let active = true;
    const syncSource = () => {
      if (!video || !active) return;
      const wanted = media.matches ? sources.mobile : sources.desktop;
      if (video.getAttribute("src") !== wanted) {
        video.setAttribute("src", wanted);
        video.load();
      }
      video.muted = true;
      void video.play().catch(() => {
        if (active) setVideoLive(false);
      });
    };
    syncSource();
    media.addEventListener("change", syncSource);
    return () => {
      active = false;
      media.removeEventListener("change", syncSource);
      video.pause();
    };
  }, [playing, onScreen, documentVisible, sources]);

  const showVideo = mayMove && videoLive;

  return (
    <section
      ref={rootRef}
      className="observatory"
      aria-labelledby="observatory-title"
      data-motion={playing ? "on" : "off"}
      data-video-live={showVideo ? "true" : "false"}
    >
      <div className="observatoryBackdrop" aria-hidden="true">
        <picture className="observatoryPlate">
          {artwork.mobile ? <source media="(max-width: 47.5rem)" srcSet={artwork.mobile} sizes="100vw" /> : null}
          <img
            src={artwork.src}
            srcSet={artwork.desktop}
            sizes="100vw"
            alt=""
            fetchPriority="high"
            decoding="async"
            width={1600}
            height={900}
          />
        </picture>
        {sources ? (
          <video
            ref={videoRef}
            className="observatoryWater"
            muted
            loop
            playsInline
            preload="none"
            aria-hidden="true"
            disablePictureInPicture
            disableRemotePlayback
            onPlaying={() => setVideoLive(true)}
            onPause={() => setVideoLive(false)}
            onError={() => setVideoLive(false)}
          />
        ) : null}
        <div className="observatoryGrade" />
      </div>

      <div className="observatoryCopy">
        <p className="observatoryKicker" lang="en">
          Deep Waters <span aria-hidden="true">/</span> Underwater Observatory <span aria-hidden="true" className="observatoryKickerEst"><span aria-hidden="true">/</span> Est. 2026</span>
        </p>
        <h1 id="observatory-title" lang="en" className="observatoryTitle">
          The film is
          <span> never only</span>
          <em>a film.</em>
        </h1>
        <p className="observatoryLede">
          Мы читаем кино как историю о человеке: что герой знает, чего не видит,
          чем он платит и что фильм оставляет после титров. Один выпуск — один
          фильм, прочтённый до дна.
        </p>
        <div className="observatoryActions">
          <a className="observatoryCta" href="#issues">
            <span className="observatoryCtaMark" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none">
                <path d="M16 3v22m0 0 7-7m-7 7-7-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>
              <strong>Смотреть выпуски</strong>
              <small lang="en">Browse the issues</small>
            </span>
          </a>
          <Link className="observatoryGhost" href="/methodology">
            Как устроено исследование
          </Link>
        </div>
      </div>

      <div className="observatoryRail">
        <p className="observatoryRailNote" lang="en">Reflection is evidence</p>
        {mayMove ? (
          <button type="button" className="observatoryStill" onClick={() => setPaused((value) => !value)} aria-pressed={paused}>
            {paused ? (
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none"><path d="M9 5v14M15 5v14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            )}
            <span>{paused ? "Оживить воду" : "Остановить воду"}</span>
          </button>
        ) : null}
        <a className="observatoryCue" href="#issues">
          <span className="observatoryCueLine" aria-hidden="true" />
          К выпуску № 001 <span aria-hidden="true">↓</span>
        </a>
      </div>
    </section>
  );
}
