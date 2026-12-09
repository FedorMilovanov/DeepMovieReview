"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useHydrated } from "@/lib/use-hydrated";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";

const NAV_LINKS = [
  { href: "/#films", label: "Фильмы" },
  { href: "/methodology", label: "О журнале" },
] as const;

/**
 * Site header: low-contrast at top, gains a solid surface after the first
 * scroll; collapses to an accessible disclosure menu on narrow viewports.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const observatory = pathname === "/";
  const navLinks = NAV_LINKS;
  const hydrated = useHydrated();
  const { ambientMedia } = useExperienceQuality();
  const emblemVideoRef = useRef<HTMLVideoElement>(null);
  const emblemSession = useRef({ generation: 0 });
  const emblemFailed = useRef(false);
  // Save-Data / 2g now lives in the provider's single decision, together with
  // reduced motion, forced colors, Lite and visibility.
  const emblemAllowed = hydrated && ambientMedia;

  function endEmblemHover() {
    emblemSession.current.generation++;
    emblemVideoRef.current?.pause();
  }

  const [emblemPlaying, setEmblemPlaying] = useState(false);

  // Revoking permission (Save-Data toggled, Lite, reduced motion, tab hidden)
  // must stop the bytes, not only the picture: a paused <video> keeps its
  // in-flight request alive and the browser goes on buffering the clip. Only
  // detaching the source aborts that request. The next permitted hover
  // re-attaches it, so this is not the failure path (`emblemFailed` stays).
  function detachEmblemSource(video: HTMLVideoElement) {
    video.pause();
    if (!video.getAttribute("src")) return;
    video.removeAttribute("src");
    video.load();
    setEmblemPlaying(false);
  }

  // One persistent video surface: poster = decoded first frame. Pausing
  // leaves the actual decoded frame on screen, with no image substitution.
  useEffect(() => {
    const video = emblemVideoRef.current;
    const session = emblemSession.current;
    if (!emblemAllowed) {
      emblemSession.current.generation++;
      if (video) detachEmblemSource(video);
    }
    return () => { session.generation++; video?.pause(); };
  }, [emblemAllowed, pathname]);

  function restoreEmblemPoster(video: HTMLVideoElement) {
    emblemFailed.current = true;
    emblemSession.current.generation++;
    video.pause();
    video.removeAttribute("src");
    video.load();
    // `load()` runs the media load algorithm, which drops the queued `pause`
    // event — so `onPause` never fires and the playing state would stay set.
    // The video then has no source while the vector idle face is still hidden,
    // and the mark becomes an empty circle. Clear the state here instead of
    // trusting an event the load algorithm is allowed to cancel.
    setEmblemPlaying(false);
  }
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPathname, setMenuPathname] = useState(pathname);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [pendingAnchor, setPendingAnchor] = useState<{ pathname: string; hash: string } | null>(null);

  if (menuPathname !== pathname) {
    // Navigation resets the disclosure in the same render pass — the
    // render-time adjustment pattern from the React docs, no effect needed.
    setMenuPathname(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    let frame: number | null = null;
    const update = () => {
      frame = null;
      setScrolled(window.scrollY > 24);
    };
    const schedule = () => {
      if (frame === null) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, []);



  useEffect(() => {
    if (!menuOpen) return;
    const dismissOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (menuButtonRef.current?.contains(event.target) || document.getElementById("site-menu")?.contains(event.target)) return;
      setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", dismissOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", dismissOutside);
    };
  }, [menuOpen]);

  function linkProps(href: string) {
    const isCurrent = !href.includes("#") && pathname === href;
    return isCurrent ? { "aria-current": "page" as const } : {};
  }

  // The router may commit a hash after this header closes, or render its target
  // after a cross-route navigation. Wait for both, preserve router history,
  // and stop if the destination never appears.
  useEffect(() => {
    if (!pendingAnchor) return;
    let frame = 0;
    const deadline = performance.now() + 5000;
    const attempt = () => {
      if (window.location.pathname === pendingAnchor.pathname && window.location.hash === pendingAnchor.hash) {
        const target = document.getElementById(pendingAnchor.hash.slice(1));
        if (target) {
          // Next's same-hash navigation may not scroll again after a reader has
          // moved away. Respect the destination's CSS scroll padding/margins.
          target.scrollIntoView({ block: "start", inline: "nearest" });
          target.focus({ preventScroll: true });
        }
        if (target && document.activeElement === target) {
          setPendingAnchor(null);
          return;
        }
      }
      if (performance.now() < deadline) frame = requestAnimationFrame(attempt);
      else setPendingAnchor(null);
    };
    frame = requestAnimationFrame(attempt);
    return () => cancelAnimationFrame(frame);
  }, [pendingAnchor]);

  function closeMenuAfterNavigation(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    setMenuOpen(false);
    const destination = new URL(href, window.location.href);
    // Re-selecting the address the reader is already on is a scroll, not a
    // navigation. Handing it to the router on a request-rendered page appends the
    // fragment a second time — measured `/#films#films` on the home route once it
    // became request-rendered — so the router's commit never matched the address
    // that was asked for and focus stayed on the header link. The anchor effect
    // below already owns re-scrolling; keep the router out of this one.
    if (destination.hash && destination.pathname === window.location.pathname && destination.hash === window.location.hash) {
      event.preventDefault();
    }
    setPendingAnchor(destination.hash ? { pathname: destination.pathname, hash: destination.hash } : null);
  }

  return (
    <header className="siteHeader" data-scrolled={scrolled || undefined} data-observatory={observatory || undefined}>
      <Link className="brand" href="/" aria-label="CAUSTICS Beyond the frame — на главную"
        onPointerEnter={event => {
          if (event.pointerType !== "mouse" || !emblemAllowed || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
          const video = emblemVideoRef.current;
          if (!video || emblemFailed.current) return;
          const session = ++emblemSession.current.generation;
          video.muted = true;
          if (!video.getAttribute("src")) video.src = "/art/caustics-hover.mp4";
          void video.play().catch((error: unknown) => {
            if (session !== emblemSession.current.generation || (error instanceof DOMException && error.name === "AbortError")) return;
            restoreEmblemPoster(video);
          });
        }}
        onPointerLeave={endEmblemHover}
        onPointerCancel={endEmblemHover}
      >
        <span className="brandMark" aria-hidden="true"><video ref={emblemVideoRef} className="brandEmblemVideo"
          poster="/art/caustics-emblem.webp" width={144} height={144} muted loop playsInline preload="none"
          disablePictureInPicture disableRemotePlayback tabIndex={-1} aria-hidden="true"
          data-playing={emblemPlaying || undefined}
          onPlay={() => setEmblemPlaying(true)}
          onPause={() => setEmblemPlaying(false)}
          onError={event => { if (event.currentTarget.getAttribute("src")) restoreEmblemPoster(event.currentTarget); }} />
          {/* Idle face: the owner's chosen variant 1 — the first caustic vortex,
              exactly as picked in the gallery: two paired caustic arcs rotating
              one way, two faint outer whispers trailing against them, and a
              small solid core inside the porthole ring. A lens glint circles
              the ring (the approved 14s etalon). The whispers breathe softly
              and drop on the smallest shell so the mark stays crisp at 30px.
              The hover film cross-fades in over it. */}
          <svg className="brandEmblem" viewBox="0 0 48 48" fill="none" aria-hidden="true"
            data-animated={emblemAllowed || undefined} data-hidden={emblemPlaying || undefined}>
            <circle cx="24" cy="24" r="21.5" stroke="currentColor" strokeWidth="1.5" opacity="0.85" />
            <circle className="brandEmblemGlint" cx="24" cy="24" r="21.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="7 128" />
            <g className="brandEmblemSwirlA" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" fill="none">
              <path d="M15 24 C15 18 19 14 24 14" />
              <path d="M33 24 C33 30 29 34 24 34" />
            </g>
            <g className="brandEmblemSwirlB brandEmblemEcho" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.4" fill="none">
              <path d="M10 21 C12 13 18 8 26 9" />
              <path d="M38 27 C36 35 30 40 22 39" />
            </g>
            <circle cx="24" cy="24" r="2.4" fill="currentColor" />
          </svg></span>
        <span className="brandText"><strong lang="en">CAUSTICS</strong>{" "}<small lang="en">Beyond the frame</small></span>
      </Link>
      <nav className="siteNav" aria-label="Основная навигация">
        {navLinks.map((link) => (
          <Link key={link.href} href={link.href} onClick={(event) => closeMenuAfterNavigation(event, link.href)} {...linkProps(link.href)}>
            {link.label}
          </Link>
        ))}
      </nav>
      {/* The article's hydrated outline uses this reserved header slot. It never
          floats over a line of reading text; no-JS has its own article list. */}
      <div id="reading-outline-slot" className="readingOutlineSlot" />
      {!hydrated ? (
        <details className="siteMenuFallback">
          <summary>Меню</summary>
          <nav aria-label="Меню">
            {navLinks.map((link) => <Link key={link.href} href={link.href} {...linkProps(link.href)}>{link.label}</Link>)}
          </nav>
        </details>
      ) : null}
      {hydrated ? <button
        ref={menuButtonRef}
        type="button"
        className="menuButton"
        aria-expanded={menuOpen}
        aria-controls="site-menu"
        onClick={() => setMenuOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">{menuOpen?<path d="m6 6 12 12M18 6 6 18"/>:<path d="M4 7h16M4 12h16M4 17h11"/>}</svg><span>{menuOpen ? "Закрыть" : "Меню"}</span>
      </button> : null}
      <nav
        id="site-menu"
        className="siteMenu"
        aria-label="Меню"
        data-open={menuOpen || undefined}
        inert={!menuOpen}
      >
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            onClick={(event) => closeMenuAfterNavigation(event, link.href)}
            {...linkProps(link.href)}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
