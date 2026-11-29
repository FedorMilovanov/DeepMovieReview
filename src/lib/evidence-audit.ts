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

export type FilmEvidenceAudit = {
  slug: string;
  status: FilmPackage["film"]["status"];
  claims: ClaimConfidenceRow[];
  counts: Record<ClaimConfidenceVerdict, number>;
  register: EvidenceRegisterAudit;
};

/** HIGH is the strongest, so the strongest rank is the smallest number. */
const RANK: Record<Confidence, number> = { HIGH: 1, MEDIUM: 2, LOW: 3 };

type ClaimNode = { confidence?: Confidence; support?: ClaimSupport; kind?: string };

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
 * A claim is any object carrying a `confidence`; the `support` beside it names
 * the records it leans on. Both are read where they sit, so the reported path
 * points at the object an editor would open.
 */
export function auditFilmEvidence(pkg: FilmPackage): FilmEvidenceAudit {
  const records: EvidenceRecord[] = pkg.evidence ?? [];
  const byId = new Map(records.map((record) => [record.id, record]));
  const claims: ClaimConfidenceRow[] = [];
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
    const kind = typeof claim.kind === "string" ? claim.kind : moduleKind;

    for (const id of [...(claim.support?.evidenceIds ?? []), ...(claim.support?.counterevidenceIds ?? [])]) {
      cited.add(id);
      if (!byId.has(id)) dangling.add(id);
    }

    if (claim.confidence) {
      const reliability = claimReliability(claim.support, byId);
      claims.push({
        path,
        moduleKind: kind,
        stored: claim.confidence,
        derived: reliability?.confidence ?? null,
        verdict: verdictFor(claim.confidence, reliability?.confidence ?? null),
        records: claim.support?.evidenceIds.length ?? 0,
        source: reliability?.source ?? null,
        counterevidence: reliability?.counterevidence ?? claim.support?.counterevidenceIds?.length ?? 0,
      });
    }

    for (const [key, value] of Object.entries(node)) walk(value, path ? `${path}.${key}` : key, kind);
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
    register: {
      total: records.length,
      withBasis: records.filter((record) => record.basis).length,
      uncited: records.filter((record) => !cited.has(record.id)).map((record) => record.id),
      dangling: [...dangling].sort(),
    },
  };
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
    `register ${register.withBasis}/${register.total} examined,`,
    `${register.uncited.length} uncited,`,
    `${register.dangling.length} dangling`,
  ].join(" ");
}
