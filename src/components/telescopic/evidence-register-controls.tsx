"use client";

import { useId, useState } from "react";

type RegisterFilter = "all" | "seen" | "subtitle" | "rewritten" | "pending";

type RegisterCounts = {
  total: number;
  seen: number;
  subtitle: number;
  rewritten: number;
  pending: number;
  refused: number;
  unrecorded: number;
};

const filterLabels: Record<RegisterFilter, string> = {
  all: "Все",
  seen: "По кадрам",
  subtitle: "Субтитры",
  rewritten: "Переписаны",
  pending: "Ожидают / без записи",
};

function applyTableFilter(tableId: string, filter: RegisterFilter, query: string): number | null {
  const table = document.getElementById(tableId);
  if (!table) return null;
  const rows = table.querySelectorAll<HTMLTableRowElement>("tbody tr[data-evidence-row]");
  const needle = query.trim().toLowerCase();
  let shown = 0;

  for (const row of rows) {
    const material = row.getAttribute("data-material") ?? "";
    const outcome = row.getAttribute("data-outcome") ?? "missing";
    const rewritten = row.getAttribute("data-rewritten") === "true";

    let matchesFilter = true;
    if (filter === "seen") {
      matchesFilter = outcome === "seen" && material !== "subtitle-track";
    } else if (filter === "subtitle") {
      matchesFilter = material === "subtitle-track";
    } else if (filter === "rewritten") {
      matchesFilter = rewritten;
    } else if (filter === "pending") {
      matchesFilter = outcome === "pending" || outcome === "missing" || outcome === "refused";
    }

    const matchesQuery =
      !needle || (row.textContent ?? "").toLowerCase().includes(needle);

    const visible = matchesFilter && matchesQuery;
    row.hidden = !visible;
    if (visible) shown += 1;
  }

  return shown;
}

export function EvidenceRegisterControls({
  tableId,
  counts,
}: {
  tableId: string;
  counts: RegisterCounts;
}) {
  const [filter, setFilter] = useState<RegisterFilter>("all");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(counts.total);
  const inputId = useId();
  const hintId = useId();

  const updateFilter = (nextFilter: RegisterFilter, nextQuery: string) => {
    setFilter(nextFilter);
    setQuery(nextQuery);
    const shown = applyTableFilter(tableId, nextFilter, nextQuery);
    if (shown !== null) setVisibleCount(shown);
  };

  const safeTotal = Math.max(1, counts.total);
  const seenPct = Math.round((counts.seen / safeTotal) * 100);
  const subtitlePct = Math.round((counts.subtitle / safeTotal) * 100);
  const pendingPct = Math.max(0, 100 - seenPct - subtitlePct);
  const isFiltered = filter !== "all" || query.trim().length > 0;

  return (
    <div className="registerTelescopicBar">
      <div className="registerMeter" aria-hidden="true">
        {seenPct > 0 ? <span className="registerMeterSeen" style={{ width: `${seenPct}%` }} /> : null}
        {subtitlePct > 0 ? <span className="registerMeterSubtitle" style={{ width: `${subtitlePct}%` }} /> : null}
        {pendingPct > 0 ? <span className="registerMeterPending" style={{ width: `${pendingPct}%` }} /> : null}
      </div>

      <div className="registerControlsRow">
        <div className="registerFilterChips" role="group" aria-label="Отбор записей реестра">
          {(["all", "seen", "subtitle", "rewritten", "pending"] as const).map((key) => {
            const count =
              key === "all"
                ? counts.total
                : key === "seen"
                  ? counts.seen
                  : key === "subtitle"
                    ? counts.subtitle
                    : key === "rewritten"
                      ? counts.rewritten
                      : counts.pending + counts.unrecorded + counts.refused;
            if (key !== "all" && count === 0) return null;
            return (
              <button
                key={key}
                type="button"
                className="telescopicFilterChip"
                aria-pressed={filter === key}
                onClick={() => updateFilter(key, query)}
              >
                <span>{filterLabels[key]}</span>
                <small>{count}</small>
              </button>
            );
          })}
        </div>

        <div className="registerSearchWrap">
          <label className="visuallyHidden" htmlFor={inputId}>
            Фильтр реестра проверок
          </label>
          <input
            id={inputId}
            type="search"
            className="telescopicSearchInput"
            value={query}
            onChange={(event) => updateFilter(filter, event.target.value)}
            placeholder="Поиск по записи, сцене или таймкоду…"
            aria-describedby={hintId}
          />
          <span id={hintId} className="visuallyHidden">
            Фильтрует строки таблицы ниже без перезагрузки страницы; без скриптов показаны все {counts.total} записей.
          </span>
          {isFiltered ? (
            <span className="registerLiveCount" aria-live="polite">
              {visibleCount} / {counts.total}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
