"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { useHydrated } from "@/lib/use-hydrated";
import { browserReaderPlaceStore, placeForChapter, readReaderPlace, resumeOffer, writeReaderPlace, type ReaderResumeOffer } from "@/lib/reader-place";
import type { SpoilerLevel } from "@/lib/spoilers";
import { pluralRu } from "@/lib/plural-ru";

type ReadingSection = { id: string; number: number; heading: string };

/**
 * One frozen answer per view. `useSyncExternalStore` requires a snapshot that
 * does not change identity between reads without a notification, and the
 * reader's own writes must not make the visible command flicker; so the first
 * read wins and the entry is dropped when the outline unmounts.
 */
const resumeCache = new Map<string, ReaderResumeOffer | null>();

function subscribeResume(onChange: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function resumeSnapshot(key: string, compute: () => ReaderResumeOffer | null): ReaderResumeOffer | null {
  if (!key) return null;
  if (!resumeCache.has(key)) resumeCache.set(key, compute());
  return resumeCache.get(key) ?? null;
}


export type ReadingPlaceProps = {
  filmSlug: string;
  level: SpoilerLevel;
  pathname: string;
};

/**
 * One spoiler-projected contents list: mouse preview, click pin and keyboard
 * access — and the reader's own memory of where they stopped.
 *
 * `total` is how many chapters the article has, while `sections` is only what
 * this spoiler level may show. Printing the real total tells a first-time
 * reader that the piece continues past the gate; printing the visible count
 * (its old behaviour) told them the review was one short section long, which is
 * the opposite of what it is.
 */
export function ReadingOutline({ sections, fullHref, total, place }: { sections: ReadingSection[]; fullHref?: string; total?: number; place?: ReadingPlaceProps }) {
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pendingLanding = useRef<(() => void) | null>(null);
  const placeRef = useRef(place);
  const writtenChapter = useRef("");
  useEffect(() => { placeRef.current = place; }, [place]);
  const filmSlug = place?.filmSlug;
  const level = place?.level;
  const pathname = place?.pathname;

  useEffect(() => {
    // Read the section boundaries, not just the most recent observer batch.
    // A section can span several screens; reverse scroll and hash jumps must
    // still identify the last section that crossed the reading line.
    let frame = 0;
    const update = () => {
      frame = 0;
      const first = document.getElementById(sections[0]?.id ?? "");
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const margin = first ? parseFloat(getComputedStyle(first).scrollMarginBlockStart) || 0 : 0;
      // Native anchors combine scroll-padding and scroll-margin. Honour their
      // real landing line even in a short landscape viewport, not a magic y.
      const line = Math.min(window.innerHeight - 1, Math.max(window.innerHeight * 0.28, padding + margin + 1));
      let current = sections[0]?.id ?? "";
      for (const { id } of sections) {
        const section = document.getElementById(id);
        if (section && section.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
      // Remember the chapter the reader actually reached, at the level they
      // actually chose. Written once per chapter change, never per frame, and
      // never applied automatically on return (see `resumeOffer`).
      const memory = placeRef.current;
      if (memory && current && current !== writtenChapter.current) {
        writtenChapter.current = current;
        const place = placeForChapter(sections, current, memory.level);
        if (place) writeReaderPlace(browserReaderPlaceStore(), memory.filmSlug, place);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    // The control is portalled into the sticky header after hydration; observe
    // the article itself rather than assuming the control is still its child.
    const article = document.querySelector(".articleShell");
    if (article) observer?.observe(article);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [sections]);

  // The stored place is an external store, not React state: it lives in the
  // browser, never in the server-rendered markup, and `getServerSnapshot`
  // keeps hydration deterministic. The offer is frozen per view — a place that
  // changed under the reader's own scroll must not rewrite the command they
  // are about to press.
  const resumeKey = filmSlug && level && pathname ? `${filmSlug}|${level}|${pathname}|${sections.length}` : "";
  const resume = useSyncExternalStore(
    subscribeResume,
    () => resumeSnapshot(resumeKey, () => (filmSlug && level && pathname
      ? resumeOffer(readReaderPlace(browserReaderPlaceStore(), filmSlug), { level, sections }, pathname)
      : null)),
    () => null as ReaderResumeOffer | null,
  );
  useEffect(() => () => { if (resumeKey) resumeCache.delete(resumeKey); }, [resumeKey]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpen(false);
        setPinned(false);
      }
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  useEffect(() => () => pendingLanding.current?.(), []);

  function landAfterFragment(id: string, hash: string, sameHash: boolean) {
    pendingLanding.current?.();
    let frame = 0;
    let timeout = 0;
    function cleanup() {
      window.removeEventListener("hashchange", onHashChange);
      window.clearTimeout(timeout);
      cancelAnimationFrame(frame);
      if (pendingLanding.current === cleanup) pendingLanding.current = null;
    }
    function land() {
      window.removeEventListener("hashchange", onHashChange);
      frame = requestAnimationFrame(() => {
        if (window.location.hash === hash) {
          const section = document.getElementById(id);
          const headingId = section?.getAttribute("aria-labelledby");
          section?.scrollIntoView({ block: "start", inline: "nearest" });
          if (headingId) document.getElementById(headingId)?.focus({ preventScroll: true });
        }
        cleanup();
      });
    }
    function onHashChange() {
      if (window.location.hash === hash) land();
      else cleanup();
    }
    pendingLanding.current = cleanup;
    if (sameHash) land();
    else {
      // Firefox can finish the native fragment navigation after the first
      // animation frame and reset focus. Register before the native link runs,
      // then land after its hashchange; do not replace its history entry.
      window.addEventListener("hashchange", onHashChange);
      timeout = window.setTimeout(cleanup, 5000);
    }
  }

  useEffect(() => {
    if (!open) return;
    const panel = root.current?.querySelector<HTMLElement>('.readingOutlinePanel');
    const current = panel?.querySelector<HTMLElement>('[aria-current="location"]');
    const heading = panel?.querySelector<HTMLElement>('.readingOutlineHeading');
    if (!panel || !current || !heading) return;
    // Scroll only the contents panel, never the document being read.
    const item = current.getBoundingClientRect();
    const top = heading.getBoundingClientRect().bottom;
    const bottom = panel.getBoundingClientRect().bottom - parseFloat(getComputedStyle(panel).paddingBottom);
    if (item.top < top) panel.scrollTop -= top - item.top;
    else if (item.bottom > bottom) panel.scrollTop += item.bottom - bottom;
  }, [open, active]);

  if (!sections.length) return null;
  const activeIndex = Math.max(0, sections.findIndex(section => section.id === active));
  function fullRead(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const line = window.innerHeight * 0.28;
    const paragraphs = Array.from(document.querySelectorAll<HTMLElement>("[data-reading-block]"));
    const target = paragraphs.filter(paragraph => paragraph.getBoundingClientRect().top <= line).at(-1);
    const url = new URL(event.currentTarget.href);
    url.hash = target?.id ?? sections[0]?.id ?? "article-top";
    event.preventDefault();
    window.location.assign(url.toString());
  }
  const position = String(activeIndex + 1).padStart(2, "0");
  const outline = (
    <div
      className="readingOutline"
      ref={root}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setOpen(true); }}
      onPointerLeave={() => {
        if (!pinned && !root.current?.contains(document.activeElement)) setOpen(false);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          setPinned(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          setOpen(false);
          setPinned(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        className="readingOutlineTrigger"
        aria-label={`Разделы ${position} — оглавление статьи`}
        aria-expanded={open}
        aria-controls="reading-outline-panel"
        onClick={() => {
          setOpen(!pinned);
          setPinned(!pinned);
        }}
      >
        <svg className="readingOutlineGlyph" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h11"/><path d="M4 12h6" strokeWidth="3"/></svg><span className="readingOutlineWord">Разделы</span>
        <span className="readingOutlineRail" aria-hidden="true">
          {sections.map(({ id }, index) => <i key={id} data-active={id === active} data-read={index < activeIndex} />)}
        </span>{/* A real separator keeps the visible word and number distinct in label-in-name checks. */}{" "}
        <span className="readingOutlinePosition" aria-hidden="true">{position}</span>
      </button>
      <nav id="reading-outline-panel" className="articleOutline readingOutlinePanel" hidden={!open} aria-label="Разделы статьи">
        <div className="readingOutlineHeading">В этом разборе <span>{activeIndex + 1} / {total && total > sections.length ? total : sections.length}</span></div>
        {sections.map(({ id, number, heading }) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={active === id ? "location" : undefined}
            onClick={(event) => {
              // Keep new-tab/window and other modified link activations native.
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              const hash = event.currentTarget.hash;
              const sameHash = window.location.hash === hash;
              // Repeating the current fragment emits no hashchange. Suppress
              // that redundant native jump so it cannot later steal focus; we
              // perform the scroll and focus without adding a history entry.
              if (sameHash) event.preventDefault();
              setActive(id);
              setOpen(false);
              setPinned(false);
              landAfterFragment(id, hash, sameHash);
            }}
          >
            <span>{String(number).padStart(2, "0")}</span><strong>{heading}</strong>
          </a>
        ))}
        {total && total > sections.length ? (
          <p className="readingOutlineMore">Дальше ещё {total - sections.length} {pluralRu(total - sections.length, "глава", "главы", "глав")} — по ходу чтения откроются.</p>
        ) : null}
        {resume ? <a className="readingOutlineResume" href={resume.href}>{resume.label}</a> : null}
        {fullHref ? <a className="readingOutlineFull" href={fullHref} onClick={fullRead}>Читать всё, включая финал</a> : null}
      </nav>
    </div>
  );
  // The server/failed-hydration view is an ordinary list of hash links, so it
  // works even if scripts are enabled but blocked. The inert button is hidden
  // until hydration moves it into the reserved header slot.
  const slot = hydrated ? document.getElementById("reading-outline-slot") : null;
  if (slot) return createPortal(outline, slot);
  return (
    <>
      <nav className="sectionShell articleOutline" aria-label="Разделы статьи без JavaScript">
        {sections.map(({ id, number, heading }) => (
          <a key={id} href={`#${id}`}><span>{number}</span><strong>{heading}</strong></a>
        ))}
        {fullHref ? <a className="readingOutlineFull" href={fullHref}>Читать всё, включая финал</a> : null}
      </nav>
      {outline}
    </>
  );
}
