"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useHydrated } from "@/lib/use-hydrated";
import { createFrameLatch, currentSectionId, isAtDocumentEnd, readingLine } from "@/lib/reading-outline-position";

type ReadingSection = { id: string; number: number; heading: string };

/** One spoiler-projected contents list: mouse preview, click pin and keyboard access. */
export function ReadingOutline({ sections, fullHref }: { sections: ReadingSection[]; fullHref?: string }) {
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pendingLanding = useRef<(() => void) | null>(null);
  // A pointer landing and a keyboard landing are different events: only the
  // pointer one declines the landing box. PULSE 7632741665 corrected my first
  // version, which declined it for both.
  const pointerInOutline = useRef(false);

  useEffect(() => {
    // Read the section boundaries, not just the most recent observer batch.
    // A section can span several screens; reverse scroll and hash jumps must
    // still identify the last section that crossed the reading line.
    let frame = 0;
    const update = () => {
      const first = document.getElementById(sections[0]?.id ?? "");
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const margin = first ? parseFloat(getComputedStyle(first).scrollMarginBlockStart) || 0 : 0;
      // Native anchors combine scroll-padding and scroll-margin. Honour their
      // real landing line even in a short landscape viewport, not a magic y.
      const line = readingLine(window.innerHeight, padding, margin);
      setActive(currentSectionId(
        sections.flatMap(({ id }) => {
          const section = document.getElementById(id);
          return section ? [{ id, top: section.getBoundingClientRect().top }] : [];
        }),
        line,
        // At the end there is nowhere further to read: the clamp can leave the
        // last section short of the line (measured 0.9px on 273ead87 at 2000px
        // height), and no scroll is left to cross it.
        isAtDocumentEnd(window.scrollY, window.innerHeight, document.documentElement.scrollHeight),
      ));
    };
    const schedule = createFrameLatch({
      requestFrame: (callback) => (frame = requestAnimationFrame(callback)),
      cancelFrame: (id) => cancelAnimationFrame(id),
      setTimer: (callback, ms) => window.setTimeout(callback, ms),
      clearTimer: (id) => window.clearTimeout(id),
    }, update);
    // Clear the latch inside the callback, not inside `update`. A browser may
    // drop an animation-frame callback entirely — a throttled or occluded tab
    // does — and if `frame` is only reset by the work itself, one dropped frame
    // wedges every later scroll, resize and ResizeObserver callback forever.
    // Measured: with callbacks staved off for one scroll, the outline named
    // "01" at the end of the article and never recovered, even after the frames
    // came back. Resetting here makes the next event schedule normally.
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    // The control is portalled into the sticky header after hydration; observe
    // the article itself rather than assuming the control is still its child.
    const article = document.querySelector(".articleShell");
    if (article) observer?.observe(article);
    // First paint of the settled document: the effect runs before the first
    // frame, so this is the same instant as before, just not latched.
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [sections]);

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
          const heading = headingId ? document.getElementById(headingId) : null;
          if (heading) {
            // Same rule as HashTarget: the box is declined only when the reader
            // arrived by pointer. Picking an outline entry with the keyboard is
            // keyboard navigation, and then the landing marker is wanted.
            // PULSE 7632741665: my first version suppressed it for both.
            if (pointerInOutline.current) {
              heading.setAttribute("data-scripted-focus", "true");
              const drop = () => heading.removeAttribute("data-scripted-focus");
              heading.addEventListener("blur", drop, { once: true });
            }
            heading.focus({ preventScroll: true });
          }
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
  // The counter reads the data's own section numbers, not the array length.
  // They diverge on purpose: the projection hides a whole suffix of chapters,
  // so at ENDING the outline lists ten sections but the article still has
  // eleven, and `sections.length` printed "1 / 10" — an article that says it
  // has ten chapters while sitting in the tenth of eleven. The synthesis
  // section (article-view) is numbered `length + 1`, so the maximum is the
  // right total at every level, and it keeps counting up rather than back.
  const lastNumber = sections.reduce((max, section) => Math.max(max, section.number), 0);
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
        <div className="readingOutlineHeading">В этом разборе <span>{sections[activeIndex]?.number ?? activeIndex + 1} / {lastNumber}</span></div>
        {sections.map(({ id, number, heading }) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={active === id ? "location" : undefined}
            onClick={(event) => {
              // Keep new-tab/window and other modified link activations native.
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              // A real click carries pointer intent; keyboard activation does
              // not (`detail === 0` on Enter/Space activation of a link).
              pointerInOutline.current = event.detail > 0;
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
