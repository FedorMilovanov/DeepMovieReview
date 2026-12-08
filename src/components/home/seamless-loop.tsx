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
 * transparent and only the active one is ever visible.
 *
 * Source identity: when `src` changes on a mounted player (a content-version
 * bump, a different cut), BOTH copies are re-pointed and the front/back state
 * is re-initialised — the player never keeps a stale source. A failed load or
 * a rejected play falls back to the poster plate instead of a frozen frame. */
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

    const show = (v: HTMLVideoElement) => { v.style.opacity = "1"; v.setAttribute("data-playing", ""); };
    const hide = (v: HTMLVideoElement) => { v.style.opacity = "0"; v.removeAttribute("data-playing"); };

    const onTimeUpdate = () => {
      const f = front();
      if (!f.duration || fadingRef.current) return;
      if (f.currentTime >= f.duration - FADE) {
        fadingRef.current = true;
        const g = back();
        g.currentTime = 0;
        void g.play().catch(() => {
          // Seam play rejected: keep the front copy alive instead of fading
          // into a frozen back copy; the next timeupdate retries the seam.
          fadingRef.current = false;
          show(f); hide(g);
        });
        hide(f); show(g);
      }
    };
    const onEnded = () => {
      const f = front(), g = back();
      f.pause(); hide(f); show(g);
      frontRef.current = 1 - frontRef.current;
      fadingRef.current = false;
      // Guarantee the new front plays even if its seam start was rejected.
      void g.play().catch(() => { hide(g); });
    };
    const onError = (ev: Event) => {
      // A failed source falls back to the poster plate underneath.
      hide(ev.currentTarget as HTMLVideoElement);
    };
    vids.forEach(v => {
      v.addEventListener("timeupdate", onTimeUpdate);
      v.addEventListener("ended", onEnded);
      v.addEventListener("error", onError);
    });

    if (playing) {
      // Re-point BOTH copies whenever the source identity changes. The old
      // `!getAttribute("src")` guard kept a stale src on prop updates
      // (ENG negative control, issue #154): a version bump never reached DOM.
      vids.forEach(v => { if (v.getAttribute("src") !== src) v.src = src; v.muted = true; });
      const f = front(), g = back();
      fadingRef.current = false;
      f.currentTime = 0;
      show(f); hide(g);
      g.pause();
      void f.play().catch(() => { hide(f); });
    } else {
      // Honour the contract in the header comment literally: while playback is
      // not allowed no copy keeps a source. A paused element with a src may
      // still fill its buffer, which is exactly the traffic a Save-Data or
      // Lite reader asked us not to spend. `load()` with no src resets the
      // element to its poster without raising a media error.
      vids.forEach(v => {
        v.pause(); v.removeAttribute("data-playing");
        if (v.getAttribute("src") !== null) { v.removeAttribute("src"); v.load(); }
      });
    }

    return () => {
      vids.forEach(v => {
        v.removeEventListener("timeupdate", onTimeUpdate);
        v.removeEventListener("ended", onEnded);
        v.removeEventListener("error", onError);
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
