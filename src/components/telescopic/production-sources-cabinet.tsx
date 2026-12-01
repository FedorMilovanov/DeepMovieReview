"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type {
  ProductionClaim,
  ProductionSource,
  ProductionSourceTier,
} from "@/lib/production-dossier";

const tierOrder: readonly ProductionSourceTier[] = ["PRIMARY", "SECONDARY", "TERTIARY"];

const tierLabels: Record<ProductionSourceTier, string> = {
  PRIMARY: "Первичные",
  SECONDARY: "Вторичные",
  TERTIARY: "Третичные",
};

const tierNotes: Record<ProductionSourceTier, string> = {
  PRIMARY:
    "Люди, делавшие фильм, и студия: интервью, отраслевой журнал, оригинальные авторские тексты и официальные документы.",
  SECONDARY:
    "Редакционная проверка: справочные и отраслевые издания, кассовые сводки, газетные рецензии.",
  TERTIARY:
    "Наводки и пересказы: вики, списки, любительские разборы. Никогда не держат утверждение в одиночку.",
};

const claimStatusLabels: Record<ProductionClaim["status"], string> = {
  CONFIRMED: "подтверждено",
  DISPUTED: "оспаривается",
  UNVERIFIED: "не проверено",
};

function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}

export function ProductionSourcesCabinet({
  sources,
  claims,
}: {
  sources: ProductionSource[];
  claims: ProductionClaim[];
}) {
  const [query, setQuery] = useState("");
  const [activeTier, setActiveTier] = useState<ProductionSourceTier | "ALL">("ALL");
  const [activeSourceId, setActiveSourceId] = useState<string | null>(null);
  const [revealedTier, setRevealedTier] = useState<ProductionSourceTier | null>(null);
  const [revealedSourceId, setRevealedSourceId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const skipFocusRestoreRef = useRef(false);
  const tierRefs = useRef<Record<ProductionSourceTier, HTMLDetailsElement | null>>({
    PRIMARY: null,
    SECONDARY: null,
    TERTIARY: null,
  });
  const searchInputId = useId();
  const searchHintId = useId();
  const dialogTitleId = useId();

  const sourceNumbers = useMemo(
    () => new Map(sources.map((source, index) => [source.id, index + 1])),
    [sources],
  );
  const sourcesById = useMemo(
    () => new Map(sources.map((source) => [source.id, source])),
    [sources],
  );
  const claimsBySourceId = useMemo(() => {
    const map = new Map<string, ProductionClaim[]>();
    for (const claim of claims) {
      for (const sourceId of claim.sourceIds) {
        const list = map.get(sourceId) ?? [];
        list.push(claim);
        map.set(sourceId, list);
      }
    }
    return map;
  }, [claims]);

  const countsByTier = useMemo(() => {
    return {
      PRIMARY: sources.filter((source) => source.tier === "PRIMARY").length,
      SECONDARY: sources.filter((source) => source.tier === "SECONDARY").length,
      TERTIARY: sources.filter((source) => source.tier === "TERTIARY").length,
    };
  }, [sources]);

  const revealSourceAnchor = useCallback((sourceId: string) => {
    const source = sourcesById.get(sourceId);
    if (source) {
      setRevealedTier(source.tier);
      setRevealedSourceId(sourceId);
    }
    const target = document.getElementById(`source-${sourceId}`);
    if (!target) return;
    let parent = target.parentElement;
    while (parent) {
      if (parent instanceof HTMLDetailsElement) {
        parent.open = true;
      }
      parent = parent.parentElement;
    }
    const card = target.querySelector<HTMLDetailsElement>("details.productionSourceCard");
    if (card) card.open = true;
  }, [sourcesById]);

  const closeDialog = useCallback((restoreFocus = true) => {
    skipFocusRestoreRef.current = !restoreFocus;
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    } else {
      setActiveSourceId(null);
    }
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (activeSourceId && !dialog.open) {
      dialog.showModal();
    }
  }, [activeSourceId]);

  useEffect(() => {
    const revealFromHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith("#source-")) {
        revealSourceAnchor(hash.slice("#source-".length));
      }
    };
    revealFromHash();
    window.addEventListener("hashchange", revealFromHash);

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;

      const lensTrigger = target.closest<HTMLElement>("[data-source-lens]");
      if (lensTrigger) {
        const sourceId = lensTrigger.getAttribute("data-source-lens");
        if (sourceId && sourcesById.has(sourceId)) {
          event.preventDefault();
          lastTriggerRef.current = lensTrigger;
          setActiveSourceId(sourceId);
        }
        return;
      }

      const anchor = target.closest<HTMLAnchorElement>('a[href^="#source-"]');
      if (anchor) {
        const href = anchor.getAttribute("href");
        if (href && href.startsWith("#source-")) {
          const id = href.slice("#source-".length);
          setQuery("");
          setActiveTier("ALL");
          revealSourceAnchor(id);
        }
      }
    };

    document.addEventListener("click", handleClick);
    return () => {
      window.removeEventListener("hashchange", revealFromHash);
      document.removeEventListener("click", handleClick);
    };
  }, [revealSourceAnchor, sourcesById]);

  const needle = query.trim().toLowerCase();
  const isSearching = needle.length > 0 || activeTier !== "ALL";

  const filteredByTier = useMemo(() => {
    const filterList = (tier: ProductionSourceTier) =>
      sources.filter((source) => {
        if (source.tier !== tier) return false;
        if (activeTier !== "ALL" && tier !== activeTier) return false;
        if (!needle) return true;
        const number = sourceNumbers.get(source.id) ?? "";
        const haystack = `${number} ${source.label} ${source.publisher} ${source.supports}`.toLowerCase();
        return haystack.includes(needle);
      });
    return {
      PRIMARY: filterList("PRIMARY"),
      SECONDARY: filterList("SECONDARY"),
      TERTIARY: filterList("TERTIARY"),
    };
  }, [activeTier, needle, sourceNumbers, sources]);

  const totalMatches =
    filteredByTier.PRIMARY.length +
    filteredByTier.SECONDARY.length +
    filteredByTier.TERTIARY.length;

  const safeTotal = Math.max(1, sources.length);
  const primaryPct = Math.round((countsByTier.PRIMARY / safeTotal) * 100);
  const secondaryPct = Math.round((countsByTier.SECONDARY / safeTotal) * 100);
  const tertiaryPct = Math.max(0, 100 - primaryPct - secondaryPct);

  const activeSource = activeSourceId ? sourcesById.get(activeSourceId) ?? null : null;
  const activeSourceNumber = activeSource ? sourceNumbers.get(activeSource.id) : undefined;
  const activeClaims = activeSource ? (claimsBySourceId.get(activeSource.id) ?? []) : [];

  const focusTier = (tier: ProductionSourceTier | "ALL") => {
    setActiveTier(tier);
    if (tier !== "ALL") {
      const details = tierRefs.current[tier];
      if (details) details.open = true;
    }
  };

  return (
    <div className="productionCabinet">
      <div className="productionCabinetHead">
        <div className="registerMeter" aria-hidden="true">
          {primaryPct > 0 ? <span className="registerMeterSeen" style={{ width: `${primaryPct}%` }} /> : null}
          {secondaryPct > 0 ? <span className="registerMeterSubtitle" style={{ width: `${secondaryPct}%` }} /> : null}
          {tertiaryPct > 0 ? <span className="registerMeterPending" style={{ width: `${tertiaryPct}%` }} /> : null}
        </div>

        <div className="registerControlsRow">
          <div className="registerFilterChips" role="group" aria-label="Уровни источников">
            <button
              type="button"
              className="telescopicFilterChip"
              aria-pressed={activeTier === "ALL"}
              onClick={() => focusTier("ALL")}
            >
              <span>Все уровни</span>
              <small>{sources.length}</small>
            </button>
            {tierOrder.map((tier) => {
              if (countsByTier[tier] === 0) return null;
              return (
                <button
                  key={tier}
                  type="button"
                  className="telescopicFilterChip"
                  aria-pressed={activeTier === tier}
                  onClick={() => focusTier(tier)}
                >
                  <span>{tierLabels[tier]}</span>
                  <small>{countsByTier[tier]}</small>
                </button>
              );
            })}
          </div>

          <div className="registerSearchWrap">
            <label className="visuallyHidden" htmlFor={searchInputId}>
              Поиск по реестру источников
            </label>
            <input
              id={searchInputId}
              type="search"
              className="telescopicSearchInput"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Поиск среди ${sources.length} источников, изданий и фактов…`}
              aria-describedby={searchHintId}
            />
            <span id={searchHintId} className="visuallyHidden">
              Раскрывает подходящие уровни реестра без перезагрузки. Без скриптов все три группы раскрываются вручную.
            </span>
            {isSearching ? (
              <span className="registerLiveCount" aria-live="polite">
                {totalMatches} / {sources.length}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {isSearching && totalMatches === 0 ? (
        <p className="telescopicEmpty">По этому запросу в реестре источников ничего не найдено.</p>
      ) : null}

      {tierOrder.map((tier) => {
        const allInTier = sources.filter((source) => source.tier === tier);
        if (allInTier.length === 0) return null;
        const visibleInTier = filteredByTier[tier];
        const visibleSet = new Set(visibleInTier.map((source) => source.id));
        const shouldOpen =
          (isSearching && visibleInTier.length > 0) || revealedTier === tier;

        return (
          <details
            key={tier}
            id={`sources-tier-${tier.toLowerCase()}`}
            className="productionSourceGroup"
            open={shouldOpen || undefined}
            hidden={isSearching && visibleInTier.length === 0}
            ref={(element) => {
              tierRefs.current[tier] = element;
            }}
          >
            <summary className="productionSourceGroupSummary">
              <div className="productionSourceGroupTitle">
                <h3>
                  {tierLabels[tier]} · {isSearching ? `${visibleInTier.length} из ${allInTier.length}` : allInTier.length}
                </h3>
                <p className="microLabel">{tierNotes[tier]}</p>
              </div>
              <span className="productionSourceGroupAction" aria-hidden="true">
                Раскрыть список
              </span>
            </summary>

            <ol>
              {allInTier.map((source) => {
                const number = sourceNumbers.get(source.id);
                const hiddenByFilter = isSearching && !visibleSet.has(source.id);
                const relatedClaims = claimsBySourceId.get(source.id) ?? [];
                const openCard =
                  (Boolean(needle) && !hiddenByFilter) || revealedSourceId === source.id;
                return (
                  <li key={source.id} id={`source-${source.id}`} hidden={hiddenByFilter}>
                    <details className="productionSourceCard" open={openCard || undefined}>
                      <summary className="productionSourceCardSummary">
                        <h4>
                          <span className="productionSourceNumber">{number}.</span> {source.label}
                        </h4>
                        <span className="productionSourcePublisher">{source.publisher}</span>
                      </summary>
                      <div className="productionSourceEntry">
                        <small>
                          {source.publisher} · проверено{" "}
                          <time dateTime={source.checkedOn}>{formatDate(source.checkedOn)}</time>
                        </small>
                        <p>{source.supports}</p>
                        {relatedClaims.length > 0 ? (
                          <div className="productionSourceClaims">
                            <span className="microLabel">
                              Связанные утверждения досье · {relatedClaims.length}
                            </span>
                            <ul>
                              {relatedClaims.map((claim) => (
                                <li key={claim.id}>
                                  <span>{claim.text}</span>
                                  <small>{claimStatusLabels[claim.status]}</small>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                        <a href={source.url} rel="noreferrer noopener" target="_blank">
                          Открыть источник: {source.publisher} ↗
                        </a>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          </details>
        );
      })}

      <dialog
        ref={dialogRef}
        className="telescopicDialog"
        aria-labelledby={dialogTitleId}
        onClose={() => {
          setActiveSourceId(null);
          if (!skipFocusRestoreRef.current) {
            lastTriggerRef.current?.focus();
          }
          skipFocusRestoreRef.current = false;
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            closeDialog(true);
          }
        }}
      >
        {activeSource ? (
          <div className="telescopicSurface">
            <div className="telescopicGrabBar" aria-hidden="true" />
            <header className="telescopicHeader">
              <div className="telescopicNavRow">
                <span className="telescopicEyebrow">
                  Источник №{activeSourceNumber} · {tierLabels[activeSource.tier].toLowerCase()}
                </span>
                <button
                  type="button"
                  className="telescopicCloseButton"
                  onClick={() => closeDialog(true)}
                  aria-label="Закрыть карточку источника"
                >
                  Закрыть ✕
                </button>
              </div>
              <div className="telescopicMetaStrip">
                <span className="telescopicTimePill">{activeSource.publisher}</span>
                <span className="telescopicScenePill">
                  Проверено {formatDate(activeSource.checkedOn)}
                </span>
              </div>
              <h2 id={dialogTitleId} className="telescopicTitle">
                {activeSource.label}
              </h2>
            </header>

            <div className="telescopicBody">
              <div className="telescopicObservation">
                <p>{activeSource.supports}</p>
              </div>

              <div className="telescopicLayers">
                <details className="telescopicLayer" open>
                  <summary>
                    <span>Уровень источника</span>
                    <small>{tierLabels[activeSource.tier]}</small>
                  </summary>
                  <div className="telescopicLayerBody">
                    <p className="telescopicSceneNote">{tierNotes[activeSource.tier]}</p>
                  </div>
                </details>

                {activeClaims.length > 0 ? (
                  <details className="telescopicLayer" open>
                    <summary>
                      <span>Утверждения досье с этим источником</span>
                      <small>{activeClaims.length}</small>
                    </summary>
                    <div className="telescopicLayerBody">
                      <ul className="telescopicClaimList">
                        {activeClaims.map((claim) => (
                          <li key={claim.id}>
                            <span className="telescopicClaimRole">
                              {claimStatusLabels[claim.status]}
                            </span>
                            <span>{claim.text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </details>
                ) : null}
              </div>
            </div>

            <footer className="telescopicFooter telescopicFooterSplit">
              <a
                className="telescopicRegisterLink"
                href={activeSource.url}
                rel="noreferrer noopener"
                target="_blank"
              >
                Открыть источник: {activeSource.publisher} ↗
              </a>
              <a
                className="telescopicSecondaryLink"
                href={`#source-${activeSource.id}`}
                onClick={() => {
                  setQuery("");
                  setActiveTier("ALL");
                  revealSourceAnchor(activeSource.id);
                  closeDialog(false);
                }}
              >
                Показать в реестре №{activeSourceNumber} ↓
              </a>
            </footer>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
