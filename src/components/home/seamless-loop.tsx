"use client";

import { useEffect, useRef } from "react";

/** A seamless ambient loop that preserves the owner's exact file. A single
 * <video loop> hard-cuts from the last frame back to the first, which reads as a
 * twitch on a locked-off shot. Here two stacked copies of the same source
 * crossfade across the seam: ~1s before the front copy ends, the back copy
 * starts at 0 and dissolves in while the front dissolves out, so the boundary is
 * a gentle blend instead of a jump. The file itself is never re-encoded.
 *
 * Playback is fully gated by `playing`: when false no source is attached and no
 * bytes are fetched (lite / reduced-motion / save-data readers stay on the
 * poster). The poster is rendered separately underneath, so these copies start
 * transparent and only the active one is ever visible. */
const FADE = 1.0;

export function SeamlessLoop({ src, poster, width, height, playing, className }: {
  src: string; poster: string; width: number; height: number; playing: boolean; className: string;
}) {
  const aRef = useRef<HTMLVideoElement>(null);
  const bRef = useRef<HTMLVideoElement>(null);
  const frontRef = useRef(0);
  const fadingRef = useRef(false);

  useEffect(() => {
    const a = aRef.current, b = bRef.current;
    if (!a || !b) return;
    const vids: [HTMLVideoElement, HTMLVideoElement] = [a, b];
    const front = () => vids[frontRef.current];
    const back = () => vids[1 - frontRef.current];

    const onTimeUpdate = () => {
      const f = front();
      if (!f.duration || fadingRef.current) return;
      if (f.currentTime >= f.duration - FADE) {
        fadingRef.current = true;
        const g = back();
        g.currentTime = 0;
        void g.play().catch(() => {});
        f.style.opacity = "0";
        f.removeAttribute("data-playing");
        g.style.opacity = "1";
        g.setAttribute("data-playing", "");
      }
    };
    const onEnded = () => {
      const f = front(), g = back();
      f.pause();
      f.style.opacity = "0";
      f.removeAttribute("data-playing");
      g.style.opacity = "1";
      g.setAttribute("data-playing", "");
      frontRef.current = 1 - frontRef.current;
      fadingRef.current = false;
    };
    vids.forEach(v => {
      v.addEventListener("timeupdate", onTimeUpdate);
      v.addEventListener("ended", onEnded);
    });

    if (playing) {
      vids.forEach(v => { if (!v.getAttribute("src")) v.src = src; v.muted = true; });
      const f = front(), g = back();
      fadingRef.current = false;
      f.currentTime = 0;
      f.style.opacity = "1";
      f.setAttribute("data-playing", "");
      g.style.opacity = "0";
      g.removeAttribute("data-playing");
      g.pause();
      void f.play().catch(() => {});
    } else {
      vids.forEach(v => { v.pause(); v.removeAttribute("data-playing"); });
    }

    return () => {
      vids.forEach(v => {
        v.removeEventListener("timeupdate", onTimeUpdate);
        v.removeEventListener("ended", onEnded);
        v.pause();
      });
    };
  }, [playing, src]);

  const common = {
    poster, width, height, muted: true, playsInline: true, preload: "none" as const,
    disablePictureInPicture: true, disableRemotePlayback: true, tabIndex: -1, "aria-hidden": true,
    loop: false,
  };
  return <>
    <video ref={aRef} className={className} style={{ opacity: 0 }} {...common} />
    <video ref={bRef} className={className} style={{ opacity: 0 }} {...common} />
  </>;
}
