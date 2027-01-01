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

    let active = true;
    // Leave the bottom video opaque throughout the dissolve. Fading both
    // layers at once exposes the poster at every seam.
    const transition = () => {
      if (!active || fadingRef.current) return;
      const f = front(), g = back();
      fadingRef.current = true;
      g.currentTime = 0;
      void g.play().then(() => {
        if (!active || front() !== f) return;
        show(g);
        if (f === b) hide(b);
        else f.removeAttribute("data-playing");
        frontRef.current = 1 - frontRef.current;
        fadingRef.current = false;
      }).catch(() => {
        if (!active) return;
        fadingRef.current = false;
        if (f.ended) void f.play().catch(() => { if (active) vids.forEach(hide); });
      });
    };
    const onTimeUpdate = (event: Event) => {
      const f = front();
      if (event.currentTarget === f && f.duration > FADE && f.currentTime >= f.duration - FADE) transition();
    };
    const onEnded = (event: Event) => {
      if (event.currentTarget === front()) transition();
    };
    const onError = (ev: Event) => {
      if (ev.currentTarget === front()) vids.forEach(hide);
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
      frontRef.current = 0;
      const f = front(), g = back();
      fadingRef.current = false;
      f.currentTime = 0;
      hide(g);
      g.pause();
      void f.play().then(() => { if (active) show(f); }).catch(() => { if (active) hide(f); });
    } else {
      // Honour the contract in the header comment literally: while playback is
      // not allowed no copy keeps a source. A paused element with a src may
      // still fill its buffer, which is exactly the traffic a Save-Data or
      // Lite reader asked us not to spend. `load()` with no src resets the
      // element to its poster without raising a media error.
      vids.forEach(v => {
        v.pause(); hide(v);
        if (v.getAttribute("src") !== null) { v.removeAttribute("src"); v.load(); }
      });
    }

    return () => {
      active = false;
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
