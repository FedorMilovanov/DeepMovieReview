/**
 * What a reader actually meets, level by level.
 *
 * Two different questions get confused in review, and the confusion has cost
 * two rounds: how many stated grades a package *contains*, and how many a
 * reader *reaches*. A claim is reachable only if the spoiler level reveals the
 * module it sits in, and only if that module's view prints the grade at all.
 *
 * The counts below are therefore not a summary of the data. They are a
 * statement about the page, and the regression suite proves the one part of
 * them that lives outside this file — which views print a stated grade — by
 * rendering every module twice with different grades and diffing the markup.
 */
import { auditFilmEvidence } from "@/lib/evidence-audit";
import { projectFilmModules } from "@/lib/film-module-projection";
import type { Confidence, FilmPackage } from "@/lib/film-package";
import type { SpoilerLevel } from "@/lib/spoilers";

/**
 * Module kinds whose claims state a confidence their view never prints.
 *
 * `permission` prints the narrative state of a scene and `autopsy` its
 * anchors; neither surfaces the grade stored beside them. Seven claims on the
 * published film are silent this way, which is why an inventory counted from
 * the data overstates what the reader is shown.
 *
 * Proven by `tests/evidence-reliability.test.ts`, not by inspection.
 */
export const moduleKindsWithoutPrintedConfidence: ReadonlySet<string> = new Set(["permission", "autopsy"]);

export type StatedConfidenceReach = {
  level: SpoilerLevel;
  /** Stated grades inside the modules this level reveals. */
  claims: number;
  /** Of those, the ones a view prints to the reader. */
  printed: number;
  /** Printed grades the ledger reads differently. */
  contradicted: number;
  /** Printed grades the ledger confirms. */
  agreeing: number;
  /** The longest stretch of identical stated grades in reading order. */
  longestRun: { length: number; stated: Confidence; from: string; to: string } | null;
};

/**
 * Whether the distance between stated and supported grades has left the page.
 *
 * Ruling 7256944353 kept the stored grades in place for one reason: the gap
 * must be *visible* — «разрыв, видимый только в приложении на 42 строках, для
 * читателя не существует». The report therefore refuses to treat 43
 * overstatements as a failure: they are published, not hidden.
 *
 * That reasoning has a hinge. If a surface stops printing stated grades
 * altogether — a defensible design, and the one `arena/e81caa50` argues for —
 * then nothing is published any more, and the same 43 rows become a silent
 * data defect. The gate has to move the moment the surface does, or the
 * decision to show the gap quietly becomes a decision to bury it.
 */
export function overstatementsAreHiddenFromReaders(pkg: FilmPackage): boolean {
  return statedConfidenceReach(pkg, "FULL").printed === 0;
}

export function statedConfidenceReach(pkg: FilmPackage, level: SpoilerLevel): StatedConfidenceReach {
  const modules = projectFilmModules(pkg.modules ?? [], level);
  const claims = auditFilmEvidence({ ...pkg, modules }).claims;
  const printed = claims.filter((row) => !moduleKindsWithoutPrintedConfidence.has(row.moduleKind));

  // A run is counted across sections on purpose: the reader scrolls, and
  // eleven identical grades split over three modules still read as a wall.
  let longestRun: StatedConfidenceReach["longestRun"] = null;
  let run = 0;
  let previous: Confidence | null = null;
  let from = "";
  for (const row of printed) {
    if (row.stored === previous) run += 1;
    else { run = 1; previous = row.stored; from = row.moduleKind; }
    if (run > (longestRun?.length ?? 0)) longestRun = { length: run, stated: row.stored, from, to: row.moduleKind };
  }

  return {
    level,
    claims: claims.length,
    printed: printed.length,
    contradicted: printed.filter((row) => row.verdict === "overstated" || row.verdict === "understated").length,
    agreeing: printed.filter((row) => row.verdict === "agrees").length,
    longestRun,
  };
}
