/**
 * Stated confidence against supported confidence, film by film.
 *
 * The regression suite holds the rule; this script shows the consequence. Every
 * claim in the registry states a confidence by hand, and every claim cites
 * records whose review basis now says what those records actually settle. This
 * prints the distance between the two so the decision about what to do with it
 * — rewrite the stored values, or publish the derived one beside them — is made
 * over the rows, not over a summary somebody typed into an issue.
 *
 * Nothing is written. The script reads the registry and prints.
 *
 * Usage:
 *   node scripts/evidence-confidence-report.mjs            per-film summary
 *   node scripts/evidence-confidence-report.mjs --claims   every claim, one per line
 *   node scripts/evidence-confidence-report.mjs --json     machine-readable
 *   node scripts/evidence-confidence-report.mjs --strict   exit 1 on a defect, not
 *                                                          on the open question
 */
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const tsc = resolve("node_modules", "@typescript", "native", "bin", "tsc");
const args = new Set(process.argv.slice(2));
const asJson = args.has("--json");
const withClaims = args.has("--claims");
const strict = args.has("--strict");

const compiled = spawnSync(process.execPath, [tsc, "-p", "tsconfig.audit.json"], { stdio: "inherit" });
if (compiled.status !== 0) {
  console.error("audit compile failed");
  process.exit(2);
}

// The compiled registry still imports through the `@/` alias, which plain Node
// does not know. Teaching the resolver is eight lines; rewriting every data
// file to relative imports to satisfy one report would not be worth it.
const Module = require("node:module");
const sourceRoot = resolve(".audit-build", "src");
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolveWithAlias(request, parent, isMain, options) {
  if (typeof request === "string" && request.startsWith("@/")) {
    return resolveFilename.call(this, resolve(sourceRoot, request.slice(2)), parent, isMain, options);
  }
  return resolveFilename.call(this, request, parent, isMain, options);
};

const { filmPackages } = await import("../.audit-build/src/data/film-registry.js");
const { auditEvidenceBasis, auditFilmEvidence, formatEvidenceAudit } = await import(
  "../.audit-build/src/lib/evidence-audit.js"
);
const { articleCitingRegionIds, articleReadingsPrinted, articleReadingPressure, articleRegionIds, articleSurfaceReach, diffRegionInventory, mountsBehindClosedDisclosure, overstatementsAreHiddenFromReaders, silentModuleKindsFrom, statedConfidenceReach } = await import(
  "../.audit-build/src/lib/stated-confidence-reach.js"
);

/** The inventory is the suite's, read here so the two never drift apart. */
const readRegionInventory = (slug) => {
  try {
    const doc = JSON.parse(readFileSync("tests/fixtures/article-evidence-regions.json", "utf8"));
    return doc.slug === slug ? doc.regions : [];
  } catch {
    return [];
  }
};

const audits = filmPackages.map((filmPackage) => ({
  ...auditFilmEvidence(filmPackage),
  basisFindings: auditEvidenceBasis(filmPackage.evidence ?? []),
}));

/** Claims whose stored grade is stronger than the records behind it. */
const movesOf = (audit) => {
  const moves = {};
  for (const claim of audit.claims) {
    if (claim.verdict !== "overstated") continue;
    const key = `${claim.stored}->${claim.derived}`;
    moves[key] = (moves[key] ?? 0) + 1;
  }
  return moves;
};

// Which views print a stated grade is read off the views, not remembered. A
// branch that deletes the printed grades changes this answer by itself, which
// is the difference between a report that is late and one that is wrong.
const viewSources = new Map();
for (const file of [
  "src/components/film-modules/module-components.tsx",
  ...readdirSync("src/components/film-modules")
    .filter((name) => name.endsWith("-view.tsx"))
    .map((name) => `src/components/film-modules/${name}`),
]) {
  const text = readFileSync(file, "utf8");
  const starts = [...text.matchAll(/export function (\w+)ModuleView\b/g)];
  starts.forEach((match, index) => {
    const to = index + 1 < starts.length ? starts[index + 1].index : text.length;
    const kind = match[1].replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
    viewSources.set(kind, text.slice(match.index, to));
  });
}
const silentKinds = silentModuleKindsFrom(viewSources);

// And whether the views that do print are reachable at all. A grade printed
// inside a closed <details> is the appendix ruling 7256944353 rejected, so a
// reach figure that ignores the disclosure states a number the reader cannot
// see. Walk the routes that mount the modules, not a remembered list.
const routeSources = new Map();
const walkRoutes = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walkRoutes(path);
    else if (entry.name.endsWith(".tsx")) routeSources.set(path, readFileSync(path, "utf8"));
  }
};
walkRoutes("src/app");
const hiddenMounts = mountsBehindClosedDisclosure(routeSources, ["<FilmModuleList", "<ClaimLedgerNote"]);

if (asJson) {
  console.log(JSON.stringify({ audits: audits.map((audit) => ({ ...audit, moves: movesOf(audit) })) }, null, 2));
} else {
  for (const [index, audit] of audits.entries()) {
    console.log(formatEvidenceAudit(audit));
    const moves = movesOf(audit);
    // How many stated grades a reader can reach at each stop. A data count —
    // claims inside the modules a level reveals — not a render count: two
    // module kinds hold a confidence their view never prints. Pair the audit
    // with its package by position: a FilmPackage carries neither `title` nor
    // `slug` at the top level, so `find` on those fields compares undefined
    // with undefined and silently returns the first fixture.
    if (audit.status === "published") {
      const pkg = filmPackages[index];
      const reach = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"].map((level) => statedConfidenceReach(pkg, level, silentKinds));
      console.log(
        `  stated grades a reader reaches: ${reach.map((row) => `${row.level} ${row.printed}`).join(" · ")}`
          + ` (of ${reach[4].claims} claims; ${reach[4].claims - reach[4].printed} state a grade no view prints)`
          + (hiddenMounts.length === 0
            ? ""
            : `\n    …but none of them is reachable without opening a disclosure first: ${hiddenMounts.join(", ")}`),
      );
      // The dossier page is not the only surface, and the two disagree. The
      // article publishes claims with no reading beside them; that is reported
      // here and nowhere gated, because whether the article should carry a
      // neutral note is the contract ENG asked MAX1/SUPER for (7258619791) and
      // `--strict` may not decide an open editorial question. Counted with a
      // rendered measurement of 0 readings on that surface — see
      // `tests/evidence-reliability.test.ts`, which fails if that stops being
      // true.
      // Measured from the article the views render, not assumed. This was `0`,
      // which reported every citing region as unaccompanied while the page had
      // been printing readings beside them since the reach change landed.
      const article = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"].map((level) =>
        articleSurfaceReach(pkg, level, articleReadingsPrinted(pkg, level)),
      );
      if (article[4].supported > 0) {
        console.log(
          `  article surface: ${article.map((row) => `${row.level} ${row.unaccompanied}`).join(" · ")}`
            + ` claims published with no reading printed beside them (of ${article[4].supported} citing evidence)`,
        );
      }
      if (article[4].supported > 0) {
        // Which regions, not how many. The count above moves for a deletion
        // and for an improvement alike; the inventory tells them apart, and
        // an integrator wants the names before deciding which it is.
        const diff = diffRegionInventory(
          readRegionInventory(pkg.film.slug),
          articleCitingRegionIds(pkg),
          articleRegionIds(pkg),
        );
        const added = diff.added.length === 0 ? "none added" : `added ${diff.added.join(", ")}`;
        const missing = diff.missing.length === 0 ? "none missing" : `MISSING ${diff.missing.join(", ")}`;
        console.log(`  against the recorded inventory: ${added}; ${missing}`);
      }
      if (article[4].supported > 0) {
        // The same question, priced. Printed so the contract is argued against
        // counts: the owner rejected a note on every paragraph, not a note
        // where the record is thin, and those are different sizes.
        const pressure = articleReadingPressure(pkg, "FULL");
        console.log(
          `  if a neutral note were owed, the cut lines are: every citing region ${pressure.citing}`
            + ` · reading LOW ${pressure.low} · LOW on one record ${pressure.lowSingleRecord}`
            + ` · approximate anchor ${pressure.approximate} · approximate on one record ${pressure.approximateSingleRecord}`,
        );
      }
      const whole = reach[4];
      console.log(
        `  of the ${whole.printed} printed: the ledger contradicts ${whole.contradicted}, confirms ${whole.agreeing}`
          + (whole.longestRun
            ? `; longest run of the same stated grade in reading order ${whole.longestRun.length}× ${whole.longestRun.stated} (${whole.longestRun.from} → ${whole.longestRun.to})`
            : ""),
      );
    }
    if (Object.keys(moves).length > 0) {
      console.log(
        `  overstated: ${Object.entries(moves)
          .sort((left, right) => right[1] - left[1])
          .map(([move, count]) => `${count}× ${move}`)
          .join(", ")}`,
      );
    }
    if (audit.ungraded.length > 0) {
      const wouldBe = audit.ungraded.reduce((tally, row) => {
        const key = row.derived ?? "не выводится";
        tally[key] = (tally[key] ?? 0) + 1;
        return tally;
      }, {});
      const byRegion = audit.ungraded.reduce((tally, row) => {
        // Outside `modules` there is no module kind, and a dash tells the
        // reader nothing: name the part of the package the row sits in.
        const region = row.path.startsWith("modules[") ? row.moduleKind : row.path.split(/[.[]/)[0] || "package";
        tally[region] = (tally[region] ?? 0) + 1;
        return tally;
      }, {});
      console.log(
        `  no stated confidence: ${Object.entries(byRegion)
          .sort((left, right) => right[1] - left[1])
          .slice(0, 6)
          .map(([region, count]) => `${count}× ${region}`)
          .join(", ")}`,
      );
      console.log(
        `  the same rule would read them: ${Object.entries(wouldBe)
          .map(([grade, count]) => `${count} ${grade}`)
          .join(", ")}`,
      );
    }
    if (audit.register.uncited.length > 0) {
      console.log(`  cited by nobody: ${audit.register.uncited.join(", ")}`);
    }
    if (audit.register.dangling.length > 0) {
      console.log(`  cited but absent from the register: ${audit.register.dangling.join(", ")}`);
    }
    for (const finding of audit.basisFindings) {
      console.log(`  ${finding.recordId}: ${finding.code} — ${finding.detail}`);
    }
    if (withClaims) {
      for (const claim of [...audit.claims, ...audit.ungraded.map((row) => ({ ...row, verdict: "no grade", stored: "—" }))]) {
        const grade = claim.derived ? `${claim.stored} → ${claim.derived}` : `${claim.stored} → (не выводится)`;
        console.log(
          `    ${claim.verdict.padEnd(11)} ${grade.padEnd(26)} ${String(claim.records)} rec ${(claim.source ?? "-").padEnd(8)} ${claim.path}`,
        );
      }
    }
    console.log("");
  }
}

// What `--strict` refuses is a defect, not a disagreement.
//
// The 43 overstated claims are the editorial reading, now answered by showing
// the derived grade beside the stored one rather than by rewriting it: the
// gap is published, not hidden, so it is not an exit code's business. A claim
// citing a record nobody examined, an id the register does not contain, a
// basis that contradicts itself, or — since the ruling in 7256944353,
// question 5 — a published record no statement cites, are different. Each is
// wrong under every answer, and each is fixable by the person who owns the
// data.
//
// An unread statement is not on this list. `truman-story-exit` cites
// `truman-ev-boat`, whose ledger records no check at that second; the page
// now prints «проверка не записана» there, which is the true thing to print,
// not a defect to fail on.
//
// The first paragraph has a hinge, and it is load-bearing: the overstatements
// are spared *because they are published*. A surface that stops printing
// stated grades — a defensible design, argued for on `arena/e81caa50` — ends
// that exemption on the spot, because the same rows are then visible to
// nobody. So the exemption is checked against the page, not assumed.
const uncitedInPrint = (audit) => (audit.status === "published" ? audit.register.uncited : []);
const buriedGap = (audit, index) =>
  audit.status === "published" &&
  audit.counts.overstated > 0 &&
  overstatementsAreHiddenFromReaders(filmPackages[index], silentKinds);
const defective = audits.filter(
  (audit, index) =>
    audit.status === "published" &&
    (audit.counts.ungradable > 0 ||
      audit.register.dangling.length > 0 ||
      audit.basisFindings.length > 0 ||
      buriedGap(audit, index) ||
      uncitedInPrint(audit).length > 0),
);
if (strict && defective.length > 0) {
  for (const audit of defective) {
    const index = audits.indexOf(audit);
    const reasons = [
      audit.counts.ungradable > 0 ? `${audit.counts.ungradable} claims cite an unexamined record` : "",
      audit.register.dangling.length > 0 ? `${audit.register.dangling.length} ids absent from the register` : "",
      audit.basisFindings.length > 0 ? `${audit.basisFindings.length} incoherent bases` : "",
      buriedGap(audit, index)
        ? `${audit.counts.overstated} overstated claims and no stated grade left on the page — the gap is now`
          + " hidden rather than published, so fix the stored grades or print them again"
        : "",
      uncitedInPrint(audit).length > 0
        ? `${uncitedInPrint(audit).length} published records nothing cites (${uncitedInPrint(audit).join(", ")}) — move to the research layer or declare them held in reserve`
        : "",
    ].filter(Boolean);
    console.error(`${audit.slug}: ${reasons.join("; ")}`);
  }
  process.exitCode = 1;
}
