"use client";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { EvidenceBasisLine } from "@/components/evidence-basis";
import { LENS_LABELS } from "@/lib/content";
import type { EvidenceLensPayload } from "@/lib/evidence-lens";
import { tallyReviewBasis } from "@/lib/evidence-review";
import { pluralRu } from "@/lib/plural-ru";
import {
  evidenceBasisMaterialLabels,
  evidenceBasisOutcomeLabels,
  researchSourceRoleLabels,
  sourceKindLabels,
} from "@/lib/presentation-labels";
import { formatTimecode } from "@/lib/timecode";

const EvidenceLensPayloadContext = createContext<EvidenceLensPayload | null>(null);

export function useEvidenceLensPayload(): EvidenceLensPayload | null {
  return useContext(EvidenceLensPayloadContext);
}

type OutcomeFilter = "all" | "seen" | "subtitle" | "rewritten" | "pending";

const outcomeFilterLabels: Record<OutcomeFilter, string> = {
  all: "Все",
  seen: "По кадрам",
  subtitle: "Субтитры",
  rewritten: "Переписаны",
  pending: "Ожидают",
};

function matchesOutcomeFilter(
  record: EvidenceLensPayload["records"][number],
  filter: OutcomeFilter,
): boolean {
  if (filter === "all") return true;
  if (filter === "rewritten") return Boolean(record.basis?.refusedAncestor);
  if (filter === "seen") {
    return record.basis?.outcome === "seen" && record.basis.material !== "subtitle-track";
  }
  if (filter === "subtitle") return record.basis?.material === "subtitle-track";
  return !record.basis || record.basis.outcome === "pending" || record.basis.outcome === "refused";
}

export function EvidenceLensProvider({
  payload,
  children,
}: {
  payload: EvidenceLensPayload;
  children?: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const skipFocusRestoreRef = useRef(false);
  const openedFromPendingRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>("all");
  const titleId = useId();
  const searchHintId = useId();

  const recordsById = useMemo(
    () => new Map(payload.records.map((record) => [record.id, record])),
    [payload.records],
  );
  const scenesById = useMemo(
    () => new Map(payload.scenes.map((scene) => [scene.id, scene])),
    [payload.scenes],
  );
  const sourcesById = useMemo(
    () => new Map(payload.sources.map((source) => [source.id, source])),
    [payload.sources],
  );
  const claimLabelsById = useMemo(() => {
    const map = new Map<string, string>();
    for (const refs of Object.values(payload.claimsByEvidenceId)) {
      for (const ref of refs) {
        if (ref.label && !map.has(ref.id)) map.set(ref.id, ref.label);
      }
    }
    return map;
  }, [payload.claimsByEvidenceId]);
  const tally = useMemo(() => tallyReviewBasis(payload.records), [payload.records]);

  const closeDialog = useCallback((restoreFocus = true) => {
    skipFocusRestoreRef.current = !restoreFocus;
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    } else {
      setOpen(false);
    }
  }, []);

  const openRecord = useCallback((id: string, trigger?: HTMLElement | null) => {
    if (!recordsById.has(id)) return false;
    if (trigger) lastTriggerRef.current = trigger;
    setHistory([]);
    setActiveId(id);
    setOpen(true);
    return true;
  }, [recordsById]);

  const openExplorer = useCallback((trigger?: HTMLElement | null) => {
    if (trigger) lastTriggerRef.current = trigger;
    setHistory([]);
    setActiveId(null);
    setOpen(true);
  }, []);

  const drillIntoRecord = useCallback((nextId: string) => {
    if (!recordsById.has(nextId)) return;
    setHistory((prev) => (activeId ? [...prev, activeId] : prev));
    setActiveId(nextId);
  }, [activeId, recordsById]);

  const stepBack = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) {
        setActiveId(null);
        return prev;
      }
      const next = [...prev];
      const previousId = next.pop() ?? null;
      setActiveId(previousId);
      return next;
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      openedFromPendingRef.current = false;
      if (!dialog.open) {
        dialog.showModal();
      } else if (!dialog.matches(":modal")) {
        skipFocusRestoreRef.current = true;
        dialog.close();
        skipFocusRestoreRef.current = false;
        dialog.showModal();
      }
      if (!dialog.contains(document.activeElement)) {
        dialog.querySelector<HTMLElement>(".telescopicCloseButton")?.focus({ preventScroll: true });
      }
    }
  }, [open, activeId]);

  useEffect(() => {
    document.documentElement.dataset.lensReady = "true";
    const pendingId = document.documentElement.dataset.pendingEvidenceLens;
    if (pendingId) {
      delete document.documentElement.dataset.pendingEvidenceLens;
      openedFromPendingRef.current = true;
      const pendingTrigger =
        (window as unknown as { __dmrPendingLensTrigger?: HTMLElement | null }).__dmrPendingLensTrigger ??
        document.querySelector<HTMLElement>(`[data-evidence-lens="${pendingId}"]`);
      queueMicrotask(() => {
        openRecord(pendingId, pendingTrigger);
      });
    }

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;

      const lensTrigger = target.closest<HTMLElement>("[data-evidence-lens]");
      if (lensTrigger) {
        const recordId = lensTrigger.getAttribute("data-evidence-lens");
        if (recordId) {
          const dialog = dialogRef.current;
          if (dialog?.open && !dialog.matches(":modal")) {
            skipFocusRestoreRef.current = true;
            dialog.close();
            skipFocusRestoreRef.current = false;
          }
          if (openRecord(recordId, lensTrigger)) {
            if (dialog && !dialog.open) dialog.showModal();
            event.preventDefault();
          }
        }
        return;
      }

      const explorerTrigger = target.closest<HTMLElement>("[data-evidence-explorer]");
      if (explorerTrigger) {
        event.preventDefault();
        openExplorer(explorerTrigger);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dialogRef.current?.open && !dialogRef.current.matches(":modal")) {
        event.preventDefault();
        closeDialog(true);
      }
    };

    const handleCustomOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail;
      if (detail?.id) {
        openRecord(detail.id);
      }
    };

    for (const chip of document.querySelectorAll<HTMLElement>(".telescopicLensChip[data-evidence-lens]")) {
      if (chip.getAttribute("aria-label")) continue;
      const recordId = chip.getAttribute("data-evidence-lens");
      const record = recordId ? recordsById.get(recordId) : undefined;
      if (record) {
        chip.setAttribute("aria-label", `Карточка опоры: ${record.label}`);
      }
    }

    document.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("dmr:open-evidence-lens", handleCustomOpen);
    return () => {
      document.removeEventListener("click", handleClick);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("dmr:open-evidence-lens", handleCustomOpen);
    };
  }, [closeDialog, openExplorer, openRecord, recordsById]);

  const activeRecord = activeId ? recordsById.get(activeId) ?? null : null;
  const activeScene = activeRecord?.sceneId ? scenesById.get(activeRecord.sceneId) : undefined;
  const activeStill = activeRecord ? payload.stillsByEvidenceId?.[activeRecord.id] : undefined;
  const siblingRecords = useMemo(() => {
    if (!activeRecord?.sceneId) return [];
    return payload.records.filter(
      (item) => item.sceneId === activeRecord.sceneId && item.id !== activeRecord.id,
    );
  }, [activeRecord, payload.records]);
  const linkedClaims = activeRecord
    ? (payload.claimsByEvidenceId[activeRecord.id] ?? []).map((claim) => ({
        ...claim,
        label: claim.label || claimLabelsById.get(claim.id) || claim.id,
      }))
    : [];
  const linkedSources = useMemo(() => {
    if (!activeRecord?.sourceIds?.length) return [];
    return activeRecord.sourceIds.flatMap((sourceId) => {
      const source = sourcesById.get(sourceId);
      return source ? [source] : [];
    });
  }, [activeRecord, sourcesById]);

  const filteredRecords = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return payload.records.filter((record) => {
      if (!matchesOutcomeFilter(record, outcomeFilter)) return false;
      if (!needle) return true;
      const sceneLabel = record.sceneId ? (scenesById.get(record.sceneId)?.shortLabel ?? "") : "";
      const timeText = record.timestampSeconds !== undefined ? formatTimecode(record.timestampSeconds) : "";
      const haystack = `${record.label} ${record.observation} ${sceneLabel} ${timeText}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [outcomeFilter, payload.records, query, scenesById]);

  const previousRecord = history.length > 0 ? recordsById.get(history[history.length - 1]!) : undefined;

  return (
    <EvidenceLensPayloadContext.Provider value={payload}>
      {children}
      <dialog
        ref={dialogRef}
        role="dialog"
        className="telescopicDialog"
        aria-labelledby={titleId}
        suppressHydrationWarning
        onClose={() => {
          setOpen(false);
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
        {open ? (
        <div className="telescopicSurface">
          <div className="telescopicGrabBar" aria-hidden="true" />
          <header className="telescopicHeader">
            <div className="telescopicNavRow">
              {activeRecord ? (
                <button type="button" className="telescopicBackButton" onClick={stepBack}>
                  {previousRecord ? `← Назад: ${previousRecord.label}` : `← Все опоры (${payload.records.length})`}
                </button>
              ) : (
                <span className="telescopicEyebrow">{payload.filmTitle} · опора по слоям</span>
              )}
              <button
                type="button"
                className="telescopicCloseButton"
                onClick={() => closeDialog(true)}
                aria-label="Закрыть карточку опоры"
              >
                Закрыть ✕
              </button>
            </div>

            {activeRecord ? (
              <>
                <div className="telescopicMetaStrip">
                  <span className="telescopicTimePill">
                    {activeRecord.timestampSeconds !== undefined
                      ? formatTimecode(activeRecord.timestampSeconds)
                      : "без таймкода"}
                  </span>
                  {activeScene ? (
                    <span className="telescopicScenePill">
                      Сцена {String(activeScene.sequenceIndex).padStart(2, "0")} · {activeScene.shortLabel}
                    </span>
                  ) : null}
                  <span
                    className="telescopicOutcomeBadge"
                    data-outcome={activeRecord.basis?.outcome ?? "missing"}
                  >
                    {activeRecord.basis
                      ? evidenceBasisOutcomeLabels[activeRecord.basis.outcome]
                      : "без записи в журнале"}
                  </span>
                </div>
                <h2 id={titleId} className="telescopicTitle">{activeRecord.label}</h2>
              </>
            ) : (
              <>
                <h2 id={titleId} className="telescopicTitle">
                  Опоры разбора · {payload.records.length}
                </h2>
                <p className="telescopicLead">
                  {tally.seen} по кадрам · {tally.subtitle} по субтитрам
                  {tally.rewritten > 0 ? ` · ${tally.rewritten} переписано` : ""}
                  {tally.pending + tally.unrecorded > 0 ? ` · ${tally.pending + tally.unrecorded} требуют уточнения` : ""}
                </p>
              </>
            )}
          </header>

          <div className="telescopicBody">
            {activeRecord ? (
              <>
                {activeStill ? (
                  <figure className="telescopicObservation">
                    <picture>
                      <source type="image/avif" srcSet={activeStill.avifSrc} />
                      <img
                        src={activeStill.src}
                        width={activeStill.width}
                        height={activeStill.height}
                        alt={activeStill.alt}
                        loading="lazy"
                        decoding="async"
                      />
                    </picture>
                    <figcaption>{activeStill.caption || activeStill.alt}</figcaption>
                  </figure>
                ) : null}

                <div className="telescopicObservation">
                  <p>{activeRecord.observation}</p>
                </div>

                <div className="telescopicLayers">
                  <details className="telescopicLayer" open>
                    <summary>
                      <span>Уровень 2 · Основа и границы проверки</span>
                      <small>
                        {activeRecord.basis
                          ? evidenceBasisMaterialLabels[activeRecord.basis.material]
                          : "не записана"}
                      </small>
                    </summary>
                    <div className="telescopicLayerBody">
                      <EvidenceBasisLine basis={activeRecord.basis} />
                      {activeScene ? (
                        <p className="telescopicSceneNote">
                          Сцена «{activeScene.shortLabel}» ({formatTimecode(activeScene.startTimestampSeconds)}) · статус:{" "}
                          {activeScene.verificationState === "VERIFIED" ? "проверена в реестре" : "черновая"}.
                        </p>
                      ) : null}
                    </div>
                  </details>

                  {activeScene?.lensReadings?.length ? (
                    <details className="telescopicLayer">
                      <summary>
                        <span>Шесть взглядов на эту сцену</span>
                        <small>{activeScene.lensReadings.length}</small>
                      </summary>
                      <div className="telescopicLayerBody">
                        <ul className="telescopicClaimList">
                          {activeScene.lensReadings.map((reading) => (
                            <li key={reading.lens} data-role="support">
                              <span className="telescopicClaimRole">
                                {LENS_LABELS[reading.lens]}
                              </span>
                              <span>{reading.text}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </details>
                  ) : null}

                  {siblingRecords.length > 0 ? (
                    <details className="telescopicLayer">
                      <summary>
                        <span>Другие опоры этой сцены</span>
                        <small>{siblingRecords.length} {pluralRu(siblingRecords.length, "запись", "записи", "записей")}</small>
                      </summary>
                      <div className="telescopicLayerBody">
                        <ul className="telescopicSiblingList">
                          {siblingRecords.map((sibling) => (
                            <li key={sibling.id}>
                              <button
                                type="button"
                                className="telescopicSiblingButton"
                                onClick={() => drillIntoRecord(sibling.id)}
                              >
                                <span className="telescopicSiblingTime">
                                  {sibling.timestampSeconds !== undefined
                                    ? formatTimecode(sibling.timestampSeconds)
                                    : "—"}
                                </span>
                                <strong>{sibling.label}</strong>
                                <span className="telescopicSiblingArrow" aria-hidden="true">→</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </details>
                  ) : null}

                  {linkedClaims.length > 0 ? (
                    <details className="telescopicLayer">
                      <summary>
                        <span>Тезисы разбора с этой опорой</span>
                        <small>{linkedClaims.length} {pluralRu(linkedClaims.length, "связь", "связи", "связей")}</small>
                      </summary>
                      <div className="telescopicLayerBody">
                        <ul className="telescopicClaimList">
                          {linkedClaims.map((claim) => (
                            <li key={`${claim.role}-${claim.id}`} data-role={claim.role}>
                              <span className="telescopicClaimRole">
                                {claim.role === "counter" ? "Контропора" : "Опора"}
                              </span>
                              <span>{claim.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </details>
                  ) : null}

                  {linkedSources.length > 0 ? (
                    <details className="telescopicLayer">
                      <summary>
                        <span>Источники записи</span>
                        <small>{linkedSources.length}</small>
                      </summary>
                      <div className="telescopicLayerBody">
                        <ul className="telescopicSourceList">
                          {linkedSources.map((source) => (
                            <li key={source.id}>
                              <small>
                                {sourceKindLabels[source.kind]}
                                {source.researchRole ? ` · ${researchSourceRoleLabels[source.researchRole]}` : ""}
                              </small>
                              {source.href ? (
                                <a href={source.href} rel="noreferrer noopener" target="_blank">
                                  {source.label} ↗
                                </a>
                              ) : (
                                <strong>{source.label}</strong>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </details>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="telescopicExplorer">
                <div className="telescopicFilterBar">
                  <label className="visuallyHidden" htmlFor={`${searchHintId}-input`}>
                    Поиск по опорам разбора
                  </label>
                  <input
                    id={`${searchHintId}-input`}
                    type="search"
                    className="telescopicSearchInput"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Найти опору по сцене, таймкоду или слову…"
                    aria-describedby={searchHintId}
                  />
                  <span id={searchHintId} className="visuallyHidden">
                    Фильтрует видимые опоры без перехода со страницы. Показано {filteredRecords.length} из {payload.records.length}.
                  </span>
                  <div className="telescopicChipRow" role="group" aria-label="Фильтр по основе проверки">
                    {(["all", "seen", "subtitle", "rewritten", "pending"] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        className="telescopicFilterChip"
                        aria-pressed={outcomeFilter === key}
                        onClick={() => setOutcomeFilter(key)}
                      >
                        {outcomeFilterLabels[key]}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredRecords.length === 0 ? (
                  <p className="telescopicEmpty">
                    По этому запросу среди видимых записей ничего не найдено.
                  </p>
                ) : (
                  <ul className="telescopicExplorerList">
                    {filteredRecords.map((record) => {
                      const scene = record.sceneId ? scenesById.get(record.sceneId) : undefined;
                      return (
                        <li key={record.id}>
                          <button
                            type="button"
                            className="telescopicExplorerItem"
                            onClick={() => drillIntoRecord(record.id)}
                          >
                            <span className="telescopicExplorerMeta">
                              <span>
                                {record.timestampSeconds !== undefined
                                  ? formatTimecode(record.timestampSeconds)
                                  : "—"}
                              </span>
                              {scene ? <span>{scene.shortLabel}</span> : null}
                              <span data-outcome={record.basis?.outcome ?? "missing"}>
                                {record.basis
                                  ? evidenceBasisOutcomeLabels[record.basis.outcome]
                                  : "без записи"}
                              </span>
                            </span>
                            <strong>{record.label}</strong>
                            <span className="telescopicExplorerPreview">{record.observation}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {activeRecord ? (
            <footer className="telescopicFooter">
              <a
                className="telescopicRegisterLink"
                href={`${payload.registerBaseHref}#evidence-${activeRecord.id}`}
                onClick={() => {
                  closeDialog(false);
                }}
              >
                Открыть запись в полном реестре →
              </a>
            </footer>
          ) : null}
        </div>
        ) : (
          <div className="telescopicSurface" data-telescopic-fallback="true">
            <div className="telescopicGrabBar" aria-hidden="true" />
            <header className="telescopicHeader">
              <div className="telescopicNavRow">
                <button
                  type="button"
                  className="telescopicCloseButton"
                  data-telescopic-fallback-close="true"
                  aria-label="Закрыть карточку опоры"
                >
                  Закрыть ✕
                </button>
              </div>
              <h2 id={titleId} className="telescopicTitle" data-telescopic-fallback-title="true" suppressHydrationWarning>
                {payload.filmTitle}
              </h2>
            </header>
            <div className="telescopicBody">
              <p className="telescopicObservation" data-telescopic-fallback-body="true" suppressHydrationWarning>
                {" "}
              </p>
            </div>
            <footer className="telescopicFooter">
              <a
                className="telescopicRegisterLink"
                data-telescopic-fallback-link="true"
                href={payload.registerBaseHref || `#evidence-${payload.records[0]?.id ?? "register"}`}
                suppressHydrationWarning
              >
                Открыть запись в полном реестре →
              </a>
            </footer>
          </div>
        )}
      </dialog>
    </EvidenceLensPayloadContext.Provider>
  );
}
