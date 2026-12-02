"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ArticleLightboxStill } from "@/lib/evidence-lens";
import { formatTimecode } from "@/lib/timecode";

function parseTimecodeToSeconds(raw: string): number {
  const parts = raw.trim().split(":").map((part) => Number(part));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] ?? 0;
}

function collectStillsFromDom(): ArticleLightboxStill[] {
  if (typeof document === "undefined") return [];
  const figures = Array.from(document.querySelectorAll<HTMLElement>(".articleSceneStill"));
  return figures.flatMap((figure, index) => {
    const img = figure.querySelector<HTMLImageElement>("img");
    if (!img) return [];
    const source = figure.querySelector<HTMLSourceElement>('source[type="image/avif"]');
    const li = figure.closest("li");
    const timecodeRaw = li?.querySelector(".articleTimecode")?.textContent ?? "00:00";
    const momentLabel = li?.querySelector("p")?.textContent?.trim() ?? "";
    const basisLink = li?.querySelector<HTMLAnchorElement>('.articleTimelineBasis a[href*="#evidence-"]');
    const href = basisLink?.getAttribute("href") ?? "";
    const evidenceId = href.includes("#evidence-") ? href.slice(href.indexOf("#evidence-") + "#evidence-".length) : "";
    const caption = figure.querySelector("figcaption > span")?.textContent?.trim() ?? "";
    const smalls = figure.querySelectorAll("figcaption > small");
    const provenanceNote = smalls[0]?.textContent?.trim() ?? "";
    const credit = smalls[1]?.textContent?.trim() ?? "";
    const src = img.getAttribute("src") ?? "";
    const avifSrc = source?.getAttribute("srcset") ?? src;
    const zoomBtn = figure.querySelector<HTMLButtonElement>(".articleStillZoomBtn");
    if (zoomBtn && momentLabel && !zoomBtn.getAttribute("aria-label")) {
      zoomBtn.setAttribute("aria-label", `Увеличить кадр: ${momentLabel}`);
    }
    return [
      {
        id: `${evidenceId || "still"}-${index}`,
        evidenceId,
        timestampSeconds: parseTimecodeToSeconds(timecodeRaw),
        momentLabel,
        src,
        avifSrc,
        width: Number(img.getAttribute("width") || 1280),
        height: Number(img.getAttribute("height") || 690),
        alt: img.getAttribute("alt") ?? "",
        caption,
        credit,
        provenanceNote,
      },
    ];
  });
}

export function ArticleStillLightbox({
  stills: initialStills,
}: {
  stills?: ArticleLightboxStill[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const skipFocusRestoreRef = useRef(false);
  const [domStills, setDomStills] = useState<ArticleLightboxStill[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (initialStills && initialStills.length > 0) return;
    collectStillsFromDom();
  }, [initialStills]);

  const stills = initialStills && initialStills.length > 0 ? initialStills : domStills;

  const closeLightbox = useCallback((restoreFocus = true) => {
    skipFocusRestoreRef.current = !restoreFocus;
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    } else {
      setActiveIndex(null);
    }
  }, []);

  const step = useCallback(
    (delta: number) => {
      if (stills.length === 0) return;
      setActiveIndex((prev) => {
        if (prev === null) return 0;
        return (prev + delta + stills.length) % stills.length;
      });
    },
    [stills.length],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (activeIndex !== null && !dialog.open) {
      dialog.showModal();
    }
  }, [activeIndex]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;

      const stillTrigger = target.closest<HTMLElement>("[data-still-open]");
      if (stillTrigger) {
        const raw = stillTrigger.getAttribute("data-still-open");
        const index = raw !== null ? Number(raw) : -1;
        const resolved = stills.length > 0 ? stills : collectStillsFromDom();
        if (stills.length === 0 && resolved.length > 0) {
          setDomStills(resolved);
        }
        if (Number.isInteger(index) && index >= 0 && index < resolved.length) {
          event.preventDefault();
          lastTriggerRef.current = stillTrigger;
          setActiveIndex(index);
        }
        return;
      }

      const galleryTrigger = target.closest<HTMLElement>("[data-still-gallery]");
      if (galleryTrigger) {
        const resolved = stills.length > 0 ? stills : collectStillsFromDom();
        if (stills.length === 0 && resolved.length > 0) {
          setDomStills(resolved);
        }
        if (resolved.length > 0) {
          event.preventDefault();
          lastTriggerRef.current = galleryTrigger;
          setActiveIndex(0);
        }
      }
    };

    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [stills]);

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeIndex, step]);

  const active = activeIndex !== null ? stills[activeIndex] ?? null : null;

  return (
    <dialog
      ref={dialogRef}
      className="telescopicLightbox"
      aria-labelledby={titleId}
      onClose={() => {
        setActiveIndex(null);
        if (!skipFocusRestoreRef.current) {
          lastTriggerRef.current?.focus();
        }
        skipFocusRestoreRef.current = false;
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          closeLightbox(true);
        }
      }}
    >
      {active ? (
        <div className="lightboxSurface">
          <header className="lightboxHeader">
            <div className="telescopicMetaStrip">
              <span className="telescopicTimePill">
                {formatTimecode(active.timestampSeconds)}
              </span>
              <span className="telescopicScenePill">
                Кадр {(activeIndex ?? 0) + 1} из {stills.length}
              </span>
            </div>
            <button
              type="button"
              className="telescopicCloseButton"
              onClick={() => closeLightbox(true)}
              aria-label="Закрыть просмотр кадра"
            >
              Закрыть ✕
            </button>
          </header>

          <div className="lightboxStage">
            <figure className="lightboxFigure">
              <picture>
                <source type="image/avif" srcSet={active.avifSrc} />
                <img
                  src={active.src}
                  width={active.width}
                  height={active.height}
                  alt={active.alt}
                  decoding="async"
                />
              </picture>
              <figcaption className="lightboxCaption">
                <h2 id={titleId}>{active.momentLabel}</h2>
                <p>{active.caption}</p>
                <small>{active.provenanceNote}</small>
                <small>{active.credit}</small>
              </figcaption>
            </figure>

            {stills.length > 1 ? (
              <nav className="lightboxRail" aria-label="Лента кадров разбора">
                {stills.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    className="lightboxThumb"
                    aria-current={index === activeIndex ? "true" : undefined}
                    aria-label={`Кадр ${index + 1}: ${item.momentLabel}`}
                    onClick={() => setActiveIndex(index)}
                  >
                    <picture>
                      <source type="image/avif" srcSet={item.avifSrc} />
                      <img
                        src={item.src}
                        width={item.width}
                        height={item.height}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                    </picture>
                    <span>{formatTimecode(item.timestampSeconds)}</span>
                  </button>
                ))}
              </nav>
            ) : null}
          </div>

          <footer className="lightboxFooter">
            <div className="lightboxStepGroup">
              <button
                type="button"
                className="telescopicSecondaryLink"
                onClick={() => step(-1)}
                disabled={stills.length <= 1}
              >
                ← Предыдущий
              </button>
              <button
                type="button"
                className="telescopicSecondaryLink"
                onClick={() => step(1)}
                disabled={stills.length <= 1}
              >
                Следующий →
              </button>
            </div>
            <button
              type="button"
              className="telescopicRegisterLink"
              onClick={() => {
                const evidenceId = active.evidenceId;
                closeLightbox(false);
                window.dispatchEvent(
                  new CustomEvent("dmr:open-evidence-lens", { detail: { id: evidenceId } }),
                );
              }}
            >
              Открыть карточку опоры →
            </button>
          </footer>
        </div>
      ) : null}
    </dialog>
  );
}
