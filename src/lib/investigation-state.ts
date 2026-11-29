import type { LensKey } from "@/lib/content";
import type { InvestigationEpistemicKind } from "@/lib/film-investigation";
import { canRevealSpoiler, isSpoilerLevel, type SpoilerLevel } from "@/lib/spoilers";

/* ------------------------------------------------------------------------- *
 * Local-only research session state
 *
 * Reader hypotheses, explored channels, inspected lenses/evidence, mechanic
 * interactions and personal notes stay strictly in browser-local storage and
 * are never transmitted to the server or serialized into URL query parameters.
 *
 * Key properties:
 * - Versioned (`schemaVersion: 1`) with an explicit migration hook and
 *   strictly additive Wave 2 fields (Wave 1 stored payloads load losslessly).
 * - Isolated per `filmSlug` (`dmr:investigation:v1:<slug>`).
 * - Fail-safe recovery on corrupt JSON, wrong slug or quota errors.
 * - Spoiler-safe projection: lowering `?spoilers=...` or navigating Back hides
 *   notes/progress recorded at higher spoiler levels without destroying them.
 * ------------------------------------------------------------------------- */

export const INVESTIGATION_STATE_SCHEMA_VERSION = 1 as const;
export const INVESTIGATION_STORAGE_PREFIX = "dmr:investigation:v1:";
export const INVESTIGATION_NOTE_MAX_LENGTH = 2000;

const VALID_LENS_KEYS = new Set<LensKey>([
  "story",
  "people",
  "relationships",
  "ideas",
  "moral-world",
  "craft",
]);

const VALID_EPISTEMIC_KINDS = new Set<InvestigationEpistemicKind>([
  "OBSERVATION",
  "REPORT",
  "HYPOTHESIS",
]);

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type ActProgressRecord = {
  actId: string;
  actSlug: string;
  /** Spoiler boundary of this act when recorded; governs visibility on downgrade. */
  recordedSpoilerLevel: SpoilerLevel;
  initialHypothesisId?: string;
  revisedHypothesisId?: string;
  exploredChannelIds: string[];
  inspectedLensKeys: LensKey[];
  classifiedCards: Record<string, InvestigationEpistemicKind>;
  inspectedEvidenceIds: string[];
  /** Wave 2 (craft-telemetry): selected counterfactual state per factorId. */
  exploredFactorStates?: Record<string, string>;
  /** Wave 2 (relationship-observatory): inspected relationship or event IDs. */
  inspectedRelationshipIds?: string[];
  /** Wave 2 (decision-fog): revealed Knowledge Fog layer IDs. */
  revealedFogLayerIds?: string[];
  /** Wave 2 (decision-fog): reader's explored decision option ID (unscored). */
  selectedDecisionOptionId?: string;
  /** Wave 2 (battle-arena): active side pair compared in the arena. */
  comparedBattlePair?: [string, string];
  /** Wave 2 (moral-synthesis): inspected synthesis facets or guardrail IDs. */
  inspectedFacetKeys?: string[];
  /** Local-only reader note (never sent to server). */
  personalNote?: string;
  completedAt?: string;
  updatedAt: string;
};

export type InvestigationSessionState = {
  schemaVersion: typeof INVESTIGATION_STATE_SCHEMA_VERSION;
  filmSlug: string;
  lastActSlug?: string;
  acts: Record<string, ActProgressRecord>;
  updatedAt: string;
};

export type ParsedInvestigationStateResult = {
  state: InvestigationSessionState;
  recoveredFromError: boolean;
  reason?: "invalid-json" | "invalid-shape" | "unsupported-version" | "slug-mismatch";
};

export type ProjectedSessionState = {
  filmSlug: string;
  /** Only references an act visible at the active spoiler level. */
  lastVisibleActSlug?: string;
  visibleActs: Record<string, ActProgressRecord>;
  /** Count of locally saved acts withheld because they exceed the current spoiler level. */
  hiddenHigherLevelActCount: number;
};

export type ActProgressPatch = {
  actId: string;
  actSlug: string;
  recordedSpoilerLevel: SpoilerLevel;
  initialHypothesisId?: string;
  revisedHypothesisId?: string;
  addExploredChannelId?: string;
  addInspectedLensKey?: LensKey;
  classifyCard?: { cardId: string; kind: InvestigationEpistemicKind };
  addInspectedEvidenceId?: string;
  setFactorState?: { factorId: string; stateId: string };
  addInspectedRelationshipId?: string;
  addRevealedFogLayerId?: string;
  selectedDecisionOptionId?: string;
  comparedBattlePair?: [string, string];
  addInspectedFacetKey?: string;
  personalNote?: string;
  markCompleted?: boolean;
};

export function investigationStorageKey(filmSlug: string): string {
  return `${INVESTIGATION_STORAGE_PREFIX}${filmSlug}`;
}

export function createEmptyInvestigationState(
  filmSlug: string,
  now: string = new Date().toISOString(),
): InvestigationSessionState {
  return {
    schemaVersion: INVESTIGATION_STATE_SCHEMA_VERSION,
    filmSlug,
    acts: {},
    updatedAt: now,
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeOptionalString(value: unknown, maxLength = 128): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLength);
}

function sanitizeNote(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.replace(/\r\n?/g, "\n").slice(0, INVESTIGATION_NOTE_MAX_LENGTH);
  return normalized.trim().length > 0 ? normalized : undefined;
}

function sanitizeUniqueStrings(value: unknown, maxItems = 100): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    const clean = sanitizeOptionalString(item);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result;
}

function sanitizeStringRecord(value: unknown, maxEntries = 50): Record<string, string> | undefined {
  if (!isPlainRecord(value)) return undefined;
  const result: Record<string, string> = {};
  let count = 0;
  for (const [key, entry] of Object.entries(value)) {
    const cleanKey = sanitizeOptionalString(key);
    const cleanVal = sanitizeOptionalString(entry);
    if (!cleanKey || !cleanVal) continue;
    result[cleanKey] = cleanVal;
    count += 1;
    if (count >= maxEntries) break;
  }
  return count > 0 ? result : undefined;
}

function sanitizePair(value: unknown): [string, string] | undefined {
  if (!Array.isArray(value) || value.length !== 2) return undefined;
  const first = sanitizeOptionalString(value[0]);
  const second = sanitizeOptionalString(value[1]);
  if (!first || !second || first === second) return undefined;
  return [first, second];
}

function sanitizeLensKeys(value: unknown): LensKey[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<LensKey>();
  const result: LensKey[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !VALID_LENS_KEYS.has(item as LensKey)) continue;
    const key = item as LensKey;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(key);
  }
  return result;
}

function sanitizeClassifiedCards(value: unknown): Record<string, InvestigationEpistemicKind> {
  if (!isPlainRecord(value)) return {};
  const result: Record<string, InvestigationEpistemicKind> = {};
  for (const [cardId, kind] of Object.entries(value)) {
    const cleanId = sanitizeOptionalString(cardId);
    if (!cleanId || typeof kind !== "string" || !VALID_EPISTEMIC_KINDS.has(kind as InvestigationEpistemicKind)) {
      continue;
    }
    result[cleanId] = kind as InvestigationEpistemicKind;
  }
  return result;
}

function sanitizeActRecord(
  actId: string,
  raw: unknown,
  fallbackNow: string,
): ActProgressRecord | undefined {
  if (!isPlainRecord(raw)) return undefined;
  const cleanActId = sanitizeOptionalString(raw.actId) ?? sanitizeOptionalString(actId);
  const cleanSlug = sanitizeOptionalString(raw.actSlug);
  if (!cleanActId || !cleanSlug) return undefined;
  // Fail closed on missing or corrupted spoiler level: default to FULL so an
  // unknown saved record never surfaces on a spoiler-free page.
  const recordedSpoilerLevel: SpoilerLevel = isSpoilerLevel(raw.recordedSpoilerLevel)
    ? (raw.recordedSpoilerLevel.toUpperCase() as SpoilerLevel)
    : "FULL";

  const record: ActProgressRecord = {
    actId: cleanActId,
    actSlug: cleanSlug,
    recordedSpoilerLevel,
    exploredChannelIds: sanitizeUniqueStrings(raw.exploredChannelIds),
    inspectedLensKeys: sanitizeLensKeys(raw.inspectedLensKeys),
    classifiedCards: sanitizeClassifiedCards(raw.classifiedCards),
    inspectedEvidenceIds: sanitizeUniqueStrings(raw.inspectedEvidenceIds),
    updatedAt: sanitizeOptionalString(raw.updatedAt, 64) ?? fallbackNow,
  };

  const initialHypothesisId = sanitizeOptionalString(raw.initialHypothesisId);
  if (initialHypothesisId) record.initialHypothesisId = initialHypothesisId;
  const revisedHypothesisId = sanitizeOptionalString(raw.revisedHypothesisId);
  if (revisedHypothesisId) record.revisedHypothesisId = revisedHypothesisId;

  const exploredFactorStates = sanitizeStringRecord(raw.exploredFactorStates);
  if (exploredFactorStates) record.exploredFactorStates = exploredFactorStates;
  const inspectedRelationshipIds = sanitizeUniqueStrings(raw.inspectedRelationshipIds);
  if (inspectedRelationshipIds.length > 0) record.inspectedRelationshipIds = inspectedRelationshipIds;
  const revealedFogLayerIds = sanitizeUniqueStrings(raw.revealedFogLayerIds);
  if (revealedFogLayerIds.length > 0) record.revealedFogLayerIds = revealedFogLayerIds;
  const selectedDecisionOptionId = sanitizeOptionalString(raw.selectedDecisionOptionId);
  if (selectedDecisionOptionId) record.selectedDecisionOptionId = selectedDecisionOptionId;
  const comparedBattlePair = sanitizePair(raw.comparedBattlePair);
  if (comparedBattlePair) record.comparedBattlePair = comparedBattlePair;
  const inspectedFacetKeys = sanitizeUniqueStrings(raw.inspectedFacetKeys);
  if (inspectedFacetKeys.length > 0) record.inspectedFacetKeys = inspectedFacetKeys;

  const personalNote = sanitizeNote(raw.personalNote);
  if (personalNote) record.personalNote = personalNote;
  const completedAt = sanitizeOptionalString(raw.completedAt, 64);
  if (completedAt) record.completedAt = completedAt;

  return record;
}

/**
 * Migration hook for future schema versions. Returns `null` when an unknown or
 * newer schema version cannot be safely interpreted.
 */
export function migrateInvestigationState(
  raw: unknown,
  expectedFilmSlug: string,
  now: string = new Date().toISOString(),
): InvestigationSessionState | null {
  if (!isPlainRecord(raw)) return null;
  if (raw.schemaVersion !== INVESTIGATION_STATE_SCHEMA_VERSION) return null;
  if (raw.filmSlug !== expectedFilmSlug) return null;

  const acts: Record<string, ActProgressRecord> = {};
  if (isPlainRecord(raw.acts)) {
    for (const [actId, candidate] of Object.entries(raw.acts)) {
      const sanitized = sanitizeActRecord(actId, candidate, now);
      if (sanitized) acts[sanitized.actId] = sanitized;
    }
  }

  const lastActSlug = sanitizeOptionalString(raw.lastActSlug);
  const state: InvestigationSessionState = {
    schemaVersion: INVESTIGATION_STATE_SCHEMA_VERSION,
    filmSlug: expectedFilmSlug,
    acts,
    updatedAt: sanitizeOptionalString(raw.updatedAt, 64) ?? now,
  };
  if (lastActSlug) state.lastActSlug = lastActSlug;
  return state;
}

export function parseInvestigationState(
  serialized: string | null | undefined,
  expectedFilmSlug: string,
  now: string = new Date().toISOString(),
): ParsedInvestigationStateResult {
  if (!serialized) {
    return { state: createEmptyInvestigationState(expectedFilmSlug, now), recoveredFromError: false };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return {
      state: createEmptyInvestigationState(expectedFilmSlug, now),
      recoveredFromError: true,
      reason: "invalid-json",
    };
  }
  if (!isPlainRecord(parsed)) {
    return {
      state: createEmptyInvestigationState(expectedFilmSlug, now),
      recoveredFromError: true,
      reason: "invalid-shape",
    };
  }
  if (parsed.schemaVersion !== INVESTIGATION_STATE_SCHEMA_VERSION) {
    return {
      state: createEmptyInvestigationState(expectedFilmSlug, now),
      recoveredFromError: true,
      reason: "unsupported-version",
    };
  }
  if (parsed.filmSlug !== expectedFilmSlug) {
    return {
      state: createEmptyInvestigationState(expectedFilmSlug, now),
      recoveredFromError: true,
      reason: "slug-mismatch",
    };
  }
  const migrated = migrateInvestigationState(parsed, expectedFilmSlug, now);
  if (!migrated) {
    return {
      state: createEmptyInvestigationState(expectedFilmSlug, now),
      recoveredFromError: true,
      reason: "invalid-shape",
    };
  }
  return { state: migrated, recoveredFromError: false };
}

export function loadInvestigationState(
  storage: StorageLike | null | undefined,
  filmSlug: string,
  now: string = new Date().toISOString(),
): ParsedInvestigationStateResult {
  if (!storage) {
    return { state: createEmptyInvestigationState(filmSlug, now), recoveredFromError: false };
  }
  try {
    const raw = storage.getItem(investigationStorageKey(filmSlug));
    return parseInvestigationState(raw, filmSlug, now);
  } catch {
    return {
      state: createEmptyInvestigationState(filmSlug, now),
      recoveredFromError: true,
      reason: "invalid-shape",
    };
  }
}

export function saveInvestigationState(
  storage: StorageLike | null | undefined,
  state: InvestigationSessionState,
): { ok: boolean; error?: string } {
  if (!storage) return { ok: false, error: "storage-unavailable" };
  try {
    storage.setItem(investigationStorageKey(state.filmSlug), JSON.stringify(state));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "storage-write-failed" };
  }
}

export function clearInvestigationState(
  storage: StorageLike | null | undefined,
  filmSlug: string,
): { ok: boolean } {
  if (!storage) return { ok: false };
  try {
    storage.removeItem(investigationStorageKey(filmSlug));
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

function appendUnique<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? [...list] : [...list, value];
}

export function upsertActProgress(
  state: InvestigationSessionState,
  patch: ActProgressPatch,
  now: string = new Date().toISOString(),
): InvestigationSessionState {
  const previous = state.acts[patch.actId];
  const next: ActProgressRecord = {
    actId: patch.actId,
    actSlug: patch.actSlug,
    recordedSpoilerLevel: patch.recordedSpoilerLevel,
    initialHypothesisId: patch.initialHypothesisId ?? previous?.initialHypothesisId,
    revisedHypothesisId: patch.revisedHypothesisId ?? previous?.revisedHypothesisId,
    exploredChannelIds: patch.addExploredChannelId
      ? appendUnique(previous?.exploredChannelIds ?? [], patch.addExploredChannelId)
      : [...(previous?.exploredChannelIds ?? [])],
    inspectedLensKeys: patch.addInspectedLensKey
      ? appendUnique(previous?.inspectedLensKeys ?? [], patch.addInspectedLensKey)
      : [...(previous?.inspectedLensKeys ?? [])],
    classifiedCards: patch.classifyCard
      ? { ...(previous?.classifiedCards ?? {}), [patch.classifyCard.cardId]: patch.classifyCard.kind }
      : { ...(previous?.classifiedCards ?? {}) },
    inspectedEvidenceIds: patch.addInspectedEvidenceId
      ? appendUnique(previous?.inspectedEvidenceIds ?? [], patch.addInspectedEvidenceId)
      : [...(previous?.inspectedEvidenceIds ?? [])],
    personalNote:
      patch.personalNote !== undefined
        ? sanitizeNote(patch.personalNote)
        : previous?.personalNote,
    completedAt: patch.markCompleted ? (previous?.completedAt ?? now) : previous?.completedAt,
    updatedAt: now,
  };

  if (patch.setFactorState) {
    next.exploredFactorStates = {
      ...(previous?.exploredFactorStates ?? {}),
      [patch.setFactorState.factorId]: patch.setFactorState.stateId,
    };
  } else if (previous?.exploredFactorStates) {
    next.exploredFactorStates = { ...previous.exploredFactorStates };
  }

  if (patch.addInspectedRelationshipId) {
    next.inspectedRelationshipIds = appendUnique(
      previous?.inspectedRelationshipIds ?? [],
      patch.addInspectedRelationshipId,
    );
  } else if (previous?.inspectedRelationshipIds) {
    next.inspectedRelationshipIds = [...previous.inspectedRelationshipIds];
  }

  if (patch.addRevealedFogLayerId) {
    next.revealedFogLayerIds = appendUnique(
      previous?.revealedFogLayerIds ?? [],
      patch.addRevealedFogLayerId,
    );
  } else if (previous?.revealedFogLayerIds) {
    next.revealedFogLayerIds = [...previous.revealedFogLayerIds];
  }

  const selectedDecisionOptionId = patch.selectedDecisionOptionId ?? previous?.selectedDecisionOptionId;
  if (selectedDecisionOptionId) {
    next.selectedDecisionOptionId = selectedDecisionOptionId;
  }

  const sanitizedPair = patch.comparedBattlePair
    ? sanitizePair(patch.comparedBattlePair)
    : previous?.comparedBattlePair;
  if (sanitizedPair) {
    next.comparedBattlePair = sanitizedPair;
  }

  if (patch.addInspectedFacetKey) {
    next.inspectedFacetKeys = appendUnique(
      previous?.inspectedFacetKeys ?? [],
      patch.addInspectedFacetKey,
    );
  } else if (previous?.inspectedFacetKeys) {
    next.inspectedFacetKeys = [...previous.inspectedFacetKeys];
  }

  return {
    ...state,
    lastActSlug: patch.actSlug,
    acts: { ...state.acts, [patch.actId]: next },
    updatedAt: now,
  };
}

export function resetActProgress(
  state: InvestigationSessionState,
  actId: string,
  now: string = new Date().toISOString(),
): InvestigationSessionState {
  if (!(actId in state.acts)) return state;
  const remaining = { ...state.acts };
  const removed = remaining[actId];
  delete remaining[actId];
  return {
    ...state,
    lastActSlug: state.lastActSlug === removed?.actSlug ? undefined : state.lastActSlug,
    acts: remaining,
    updatedAt: now,
  };
}

/**
 * Projects locally saved progress against the active request's spoiler level
 * and currently visible acts. Progress recorded for higher-level acts is
 * withheld from the rendered view without deleting it from localStorage.
 */
export function projectSessionStateForSpoilerLevel(
  state: InvestigationSessionState,
  currentSpoilerLevel: SpoilerLevel,
  visibleActs: ReadonlyArray<{ id: string; slug: string }>,
): ProjectedSessionState {
  const visibleIds = new Set(visibleActs.map((act) => act.id));
  const visibleSlugs = new Set(visibleActs.map((act) => act.slug));
  const visibleRecords: Record<string, ActProgressRecord> = {};
  let hiddenHigherLevelActCount = 0;

  for (const record of Object.values(state.acts)) {
    const allowedByLevel = canRevealSpoiler(currentSpoilerLevel, record.recordedSpoilerLevel);
    const allowedByCatalog = visibleIds.has(record.actId);
    if (allowedByLevel && allowedByCatalog) {
      visibleRecords[record.actId] = record;
    } else if (!allowedByLevel) {
      hiddenHigherLevelActCount += 1;
    }
  }

  return {
    filmSlug: state.filmSlug,
    lastVisibleActSlug:
      state.lastActSlug && visibleSlugs.has(state.lastActSlug) ? state.lastActSlug : undefined,
    visibleActs: visibleRecords,
    hiddenHigherLevelActCount,
  };
}
