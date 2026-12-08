import type { ClaimSupport, Confidence, EvidenceRecord, FilmPackage } from "./film-package";
import { claimReliability, type EvidenceSourceClass } from "./evidence-reliability";

/**
 * What the ledger says about itself, measured instead of asserted.
 *
 * `claimReliability` answers one question for one claim. This module asks it of
 * a whole package and reports the distance between the confidence a claim
 * *states* and the confidence its records *support*. The distance is reported,
 * never silently closed: rewriting the stored values is an editorial act, and
 * an editorial act should be visible in a diff, not performed by a getter.
 *
 * Pure, like the rest of the module: a package in, a report out. No registry,
 * no filesystem, no clock.
 */

/** How a stored confidence stands against the records the claim cites. */
export type ClaimConfidenceVerdict =
  /** Stored and derived agree. */
  | "agrees"
  /** The claim states more certainty than its records carry. */
  | "overstated"
  /** The claim states less certainty than its records carry. */
  | "understated"
  /** Nothing to compare against: no support, or a cited record with no basis. */
  | "ungradable";

export type ClaimConfidenceRow = {
  /** Where the claim sits in the package, for a diff a human can follow. */
  path: string;
  /** The module kind it belongs to, or `"-"` outside any module. */
  moduleKind: string;
  stored: Confidence;
  derived: Confidence | null;
  verdict: ClaimConfidenceVerdict;
  /** How many records the claim cites. `0` means it cites nothing at all. */
  records: number;
  source: EvidenceSourceClass | null;
  /** At least one cited record is anchored on an approximate second. */
  approximate: boolean;
  counterevidence: number;
};

export type EvidenceRegisterAudit = {
  total: number;
  /** Records a reviewer actually examined. The rest are unknown, not weak. */
  withBasis: number;
  /** Records no claim cites, as evidence or as counter-evidence. */
  uncited: string[];
  /** Ids claims cite that the register does not contain. */
  dangling: string[];
};

/**
 * A statement that cites evidence and states no confidence at all.
 *
 * Article paragraphs, story beats, decision facts, scene readings: all of them
 * lean on named records, and none of them carries a grade. They are not
 * defects — nobody decided they should be graded — but they are the larger
 * half of the registry's evidential surface, and a report that counted only
 * the graded claims would describe a third of the building.
 */
export type UngradedSupportRow = {
  path: string;
  /**
   * The editor's name for this region, when the data carries one.
   *
   * A path says where a statement sits today; an id says which statement it
   * is. The difference decides whether a merge reads as damage or as work:
   * comparing two editions of the article by path reported dozens of changes
   * where ENG's comparison by id (7262709346) found four regions added and
   * none removed — the rest were the same regions, moved. Null when the node
   * is anonymous, which is why every consumer has to tolerate its absence.
   */
  id: string | null;
  moduleKind: string;
  records: number;
  /** What the same rule would say, if anybody asked it. */
  derived: Confidence | null;
  source: EvidenceSourceClass | null;
  approximate: boolean;
};

export type FilmEvidenceAudit = {
  slug: string;
  status: FilmPackage["film"]["status"];
  claims: ClaimConfidenceRow[];
  counts: Record<ClaimConfidenceVerdict, number>;
  /** Supported statements carrying no stated confidence. */
  ungraded: UngradedSupportRow[];
  register: EvidenceRegisterAudit;
};

/** HIGH is the strongest, so the strongest rank is the smallest number. */
const RANK: Record<Confidence, number> = { HIGH: 1, MEDIUM: 2, LOW: 3 };

type ClaimNode = { confidence?: Confidence; support?: ClaimSupport; kind?: string; id?: unknown };

/** `support`, and every `…Support` beside it. */
const isSupportKey = (key: string): boolean => key === "support" || key.endsWith("Support");

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/**
 * Every way this object cites the register.
 *
 * Five shapes exist in the data and all of them mean the same thing — these
 * records stand behind this statement. Reading one of them and calling the
 * result an audit is how `truman-ev-quota` came to be reported as cited by
 * nobody while a module summary leaned on it.
 */
function citationsOf(node: object): Array<{ key: string; support: ClaimSupport }> {
  const citations: Array<{ key: string; support: ClaimSupport }> = [];

  for (const [key, value] of Object.entries(node)) {
    if (!isSupportKey(key) || !value || typeof value !== "object") continue;
    const support = value as ClaimSupport;
    if (isStringArray(support.evidenceIds) && support.evidenceIds.length > 0) citations.push({ key, support });
  }

  const record = node as { evidenceIds?: unknown; counterevidenceIds?: unknown; evidenceId?: unknown };
  if (isStringArray(record.evidenceIds) && record.evidenceIds.length > 0) {
    citations.push({
      key: "evidenceIds",
      support: {
        evidenceIds: record.evidenceIds,
        counterevidenceIds: isStringArray(record.counterevidenceIds) ? record.counterevidenceIds : undefined,
      },
    });
  }
  if (typeof record.evidenceId === "string") {
    citations.push({ key: "evidenceId", support: { evidenceIds: [record.evidenceId] } });
  }

  return citations;
}

function verdictFor(stored: Confidence, derived: Confidence | null): ClaimConfidenceVerdict {
  if (!derived) return "ungradable";
  if (derived === stored) return "agrees";
  return RANK[stored] < RANK[derived] ? "overstated" : "understated";
}

/**
 * Every claim-level confidence in a package, with the grade its records carry.
 *
 * The package is walked structurally rather than module by module. That is
 * deliberate: a new module kind with a `confidence` field is audited the day it
 * is written, without anyone remembering to add it to a list here. A registry
 * of shapes that must be kept in sync by hand is exactly how a value ends up
 * unexamined for a year.
 *
 * A claim is any object carrying a `confidence`; the citation beside it names
 * the records it leans on. There is more than one way to write that citation —
 * `support`, `summarySupport`, `profileSupport`, `interpretiveSupport`, a bare
 * `evidenceIds` on an article row, a singular `evidenceId` on an anchor or a
 * legacy correction — and an audit that knew only `support` reported three
 * records as cited by nobody while the article and a module summary were
 * leaning on two of them. Every shape is read, wherever it sits, and the
 * reported path points at the object an editor would open.
 */
export function auditFilmEvidence(pkg: FilmPackage): FilmEvidenceAudit {
  const records: EvidenceRecord[] = pkg.evidence ?? [];
  const byId = new Map(records.map((record) => [record.id, record]));
  const claims: ClaimConfidenceRow[] = [];
  const ungraded: UngradedSupportRow[] = [];
  const cited = new Set<string>();
  const dangling = new Set<string>();
  const visited = new Set<object>();

  const walk = (node: unknown, path: string, moduleKind: string): void => {
    if (!node || typeof node !== "object") return;
    // A package is a graph, not a tree: shared objects must not be counted twice.
    if (visited.has(node)) return;
    visited.add(node);

    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}[${index}]`, moduleKind));
      return;
    }

    const claim = node as ClaimNode;
    // `kind` is not reserved for modules in this data: a craft pressure
    // assessment carries `kind: "EMPATHY"`, an article paragraph `"paragraph"`,
    // a scene `"FICTIONAL"`. Adopting any nested `kind` made the report name
    // modules that do not exist — 135 rows across the published packages.
    // Only a direct child of `pkg.modules` names a module, so attribute by
    // position in the package, not by the presence of a field.
    const kind = /^modules\[\d+\]$/.test(path) && typeof claim.kind === "string" ? claim.kind : moduleKind;
    const citations = citationsOf(node);

    for (const citation of citations) {
      for (const id of [...citation.support.evidenceIds, ...(citation.support.counterevidenceIds ?? [])]) {
        cited.add(id);
        if (!byId.has(id)) dangling.add(id);
      }
    }

    // The primary citation is the one a stated confidence refers to; any other
    // on the same object — a module summary beside its observations — is a
    // separate statement with its own evidence.
    const primary = citations.find((citation) => citation.key === "support") ?? citations[0];

    if (claim.confidence) {
      const reliability = claimReliability(primary?.support, byId);
      claims.push({
        path,
        moduleKind: kind,
        stored: claim.confidence,
        derived: reliability?.confidence ?? null,
        verdict: verdictFor(claim.confidence, reliability?.confidence ?? null),
        records: primary?.support.evidenceIds.length ?? 0,
        source: reliability?.source ?? null,
        approximate: reliability?.approximate ?? false,
        counterevidence: reliability?.counterevidence ?? 0,
      });
    }

    // Cites evidence, states no confidence. Counted, never graded here: what a
    // paragraph of prose should claim about its own certainty is an editorial
    // decision, and this module does not get to make it quietly.
    for (const citation of citations) {
      if (claim.confidence && citation === primary) continue;
      const reliability = claimReliability(citation.support, byId);
      // The id follows the same suffix rule as the path: two citations on one
      // node are two statements, and an identity they share would make one of
      // them invisible to anything that keys on it.
      const direct = citation.key === "support" || citation.key === "evidenceIds" || citation.key === "evidenceId";
      const ownId = typeof claim.id === "string" ? claim.id : null;
      ungraded.push({
        path: direct ? path : `${path}.${citation.key}`,
        id: ownId === null ? null : direct ? ownId : `${ownId}.${citation.key}`,
        moduleKind: kind,
        records: citation.support.evidenceIds.length,
        derived: reliability?.confidence ?? null,
        source: reliability?.source ?? null,
        approximate: reliability?.approximate ?? false,
      });
    }

    for (const [key, value] of Object.entries(node)) {
      // A citation container is a leaf: descending into it would count the
      // same statement a second time, as a row of its own.
      if (isSupportKey(key)) continue;
      walk(value, path ? `${path}.${key}` : key, kind);
    }
  };

  // The whole package, not only `modules`: an article or a scene registry cites
  // records too, and a record cited by the prose is not a forgotten one.
  walk(pkg, "", "-");

  const counts: Record<ClaimConfidenceVerdict, number> = {
    agrees: 0,
    overstated: 0,
    understated: 0,
    ungradable: 0,
  };
  for (const claim of claims) counts[claim.verdict] += 1;

  return {
    slug: pkg.film.slug,
    status: pkg.film.status,
    claims,
    counts,
    ungraded,
    register: {
      total: records.length,
      withBasis: records.filter((record) => record.basis).length,
      uncited: records.filter((record) => !cited.has(record.id)).map((record) => record.id),
      dangling: [...dangling].sort(),
    },
  };
}

/**
 * Ways a single basis can contradict itself.
 *
 * Every one of these is a statement the ledger makes about its own check, set
 * against another statement the same ledger makes. No external truth is
 * consulted: the registry is only asked to mean one thing at a time.
 */
export type BasisFindingCode =
  /** A check with no observations behind it. */
  | "observations-not-positive"
  /** The examined window ends before it starts. */
  | "window-reversed"
  /** The listed frame times do not number as many as the observations claim. */
  | "observation-times-mismatch"
  /** A listed frame time sits outside the window it supposedly came from. */
  | "observation-time-outside-window"
  /** The second the record cites is outside the window that was examined. */
  | "timestamp-outside-window"
  /** `anchorRelation` says one thing, the recorded times say another. */
  | "anchor-relation-contradicted"
  /** `seen` on something that is not a picture, or `subtitle` on something that is. */
  | "outcome-material-mismatch"
  /** An approximate time with no recorded reason for the approximation. */
  | "approximate-without-note"
  /** A signature that is present but not readable as one: blank name, bad date. */
  | "signature-malformed"
  /** The record says a reviewer/date is missing while the field is populated. */
  | "unrecorded-contradicted";

export type BasisFinding = {
  recordId: string;
  code: BasisFindingCode;
  detail: string;
};

const PICTURE_MATERIALS = new Set(["frames", "clip-frames"]);

/** A name or date that is only whitespace is not a record. */
function isBlank(value: string | undefined): boolean {
  return value === undefined || value.trim().length === 0;
}

/**
 * The same calendar rule the article byline enforces, kept local so this module
 * does not import the article validator for two lines. A signature that says
 * `2026-02-30` names a date that does not exist.
 */
function isIsoCalendarDate(value: string): boolean {
  const normalized = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return false;
  const [year, month, day] = normalized.split("-").map(Number);
  const parsed = new Date(Date.UTC(year!, month! - 1, day!));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month! - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * The register read against itself.
 *
 * `auditFilmEvidence` asks whether a claim deserves its grade. This asks
 * something earlier and cheaper: whether the check behind it is internally
 * coherent. A record that says it watched two frames and lists three, or cites
 * a second outside the window it examined, is not weak evidence — it is a
 * typo wearing the clothes of evidence, and the grade computed from it means
 * nothing at all.
 *
 * Not checked on purpose:
 *
 * - `refusedAncestor` pointing outside the register. A refused formulation is
 *   refused precisely so that it is not published, so the dangling reference
 *   is the design working, not failing.
 * - `inheritedFrom` naming the record's own id. This looked like a cycle and
 *   was reported as one for two commits; it is not. The canonical registry
 *   declares `split: { "truman-ev-boat": ["truman-ev-boat", …] }`, so a child
 *   of a split keeps its parent's id, and the field says the true thing: the
 *   check belongs to the research-era compound record, not to this second. A
 *   check that calls a declared shape a defect teaches people to ignore it.
 */
export function auditEvidenceBasis(records: readonly EvidenceRecord[]): BasisFinding[] {
  const findings: BasisFinding[] = [];
  const report = (recordId: string, code: BasisFindingCode, detail: string) =>
    findings.push({ recordId, code, detail });

  for (const record of records) {
    const basis = record.basis;
    if (!basis) continue;
    const { window, observationTimes, observations } = basis;

    if (!(observations >= 1)) {
      report(record.id, "observations-not-positive", `observations = ${observations}`);
    }
    const reversed = Boolean(window && window.from > window.to);
    if (window && reversed) {
      report(record.id, "window-reversed", `${window.from} → ${window.to}`);
    }
    // Once the window is reversed every second lies outside it, so the
    // containment checks below would only repeat the same defect in three
    // more voices. One record, one finding.
    const bounds = window && !reversed ? window : undefined;
    if (observationTimes && observationTimes.length !== observations) {
      report(
        record.id,
        "observation-times-mismatch",
        `${observationTimes.length} times listed, ${observations} observations claimed`,
      );
    }
    if (bounds && observationTimes) {
      const strays = observationTimes.filter((time) => time < bounds.from || time > bounds.to);
      if (strays.length > 0) {
        report(
          record.id,
          "observation-time-outside-window",
          `${strays.join(", ")} outside ${bounds.from}–${bounds.to}`,
        );
      }
    }

    const second = record.timestampSeconds;
    if (bounds && second !== undefined && (second < bounds.from || second > bounds.to)) {
      report(record.id, "timestamp-outside-window", `${second} outside ${bounds.from}–${bounds.to}`);
    }

    if (basis.anchorRelation && second !== undefined) {
      const listed = observationTimes?.includes(second) ?? false;
      const inside = bounds ? second >= bounds.from && second <= bounds.to : undefined;
      const implied = listed ? "listed" : inside === false ? "outside" : inside === true ? "between" : undefined;
      if (implied && implied !== basis.anchorRelation) {
        report(
          record.id,
          "anchor-relation-contradicted",
          `declared ${basis.anchorRelation}, the recorded times imply ${implied}`,
        );
      }
    }

    if (basis.outcome === "subtitle" && basis.material !== "subtitle-track") {
      report(record.id, "outcome-material-mismatch", `read as subtitle, examined ${basis.material}`);
    }
    if (basis.outcome === "seen" && !PICTURE_MATERIALS.has(basis.material)) {
      report(record.id, "outcome-material-mismatch", `recorded as seen, examined ${basis.material}`);
    }

    if (basis.windowApproximate && !basis.note) {
      report(record.id, "approximate-without-note", "approximate time with no recorded reason");
    }

    // A signature the register claims to carry has to survive being read.
    // `unrecorded` is now derived from the data rather than fixed, so a record
    // may legitimately arrive with a reviewer and a date; when it does, they are
    // held to the same standard as every other field here. A blank name or a
    // date that is not a calendar date is not a signature, and reporting it as
    // `unsigned` would be the confusion this audit exists to prevent.
    if (basis.reviewedBy !== undefined && basis.reviewedBy.trim() === "") {
      report(record.id, "signature-malformed", "reviewedBy is blank");
    }
    if (basis.reviewedAt !== undefined && !isIsoCalendarDate(basis.reviewedAt)) {
      report(record.id, "signature-malformed", `reviewedAt = ${JSON.stringify(basis.reviewedAt)}`);
    }
    // A signature dated before the observation it signs is not a signature; it
    // is a second event the ledger never explained. Only checked when the ledger
    // records observation dates, which today it does not — the check exists so
    // that the first ledger that does record them cannot slip past.
    if (basis.reviewedAt && isIsoCalendarDate(basis.reviewedAt) && basis.observedAt) {
      if (basis.reviewedAt < basis.observedAt) {
        report(
          record.id,
          "signature-malformed",
          `reviewedAt ${basis.reviewedAt} precedes observedAt ${basis.observedAt}`,
        );
      }
    }
    const claimsMissingReviewer = basis.unrecorded?.includes("reviewer") ?? false;
    if (claimsMissingReviewer && !isBlank(basis.reviewedBy)) {
      report(
        record.id,
        "unrecorded-contradicted",
        `unrecorded says reviewer is missing, reviewedBy = ${JSON.stringify(basis.reviewedBy)}`,
      );
    }
    const claimsMissingDate = basis.unrecorded?.includes("date") ?? false;
    if (claimsMissingDate && !isBlank(basis.reviewedAt)) {
      report(
        record.id,
        "unrecorded-contradicted",
        `unrecorded says date is missing, reviewedAt = ${JSON.stringify(basis.reviewedAt)}`,
      );
    }
  }

  return findings;
}

/**
 * One line per audited film, for a report a person reads rather than parses.
 *
 * Kept next to the audit so the numbers in a commit message, a test failure and
 * an issue comment are produced by the same code and cannot drift apart.
 */
export function formatEvidenceAudit(audit: FilmEvidenceAudit): string {
  const { counts, register } = audit;
  return [
    `${audit.slug} (${audit.status}):`,
    `${audit.claims.length} claims —`,
    `${counts.overstated} overstated,`,
    `${counts.understated} understated,`,
    `${counts.agrees} agree,`,
    `${counts.ungradable} ungradable;`,
    `${audit.ungraded.length} supported statements state no confidence;`,
    `register ${register.withBasis}/${register.total} examined,`,
    `${register.uncited.length} uncited,`,
    `${register.dangling.length} dangling`,
  ].join(" ");
}
