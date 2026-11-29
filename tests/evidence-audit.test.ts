import test from "node:test";
import assert from "node:assert/strict";
import { auditFilmEvidence, formatEvidenceAudit } from "../src/lib/evidence-audit";
import { requireFilmPackageBySlug } from "../src/data/film-registry";
import type { EvidenceRecord, EvidenceReviewBasis, FilmPackage } from "../src/lib/film-package";

const basis = (overrides: Partial<EvidenceReviewBasis> = {}): EvidenceReviewBasis => ({
  material: "frames",
  outcome: "seen",
  observations: 1,
  ...overrides,
});

const record = (id: string, recordBasis?: EvidenceReviewBasis): EvidenceRecord =>
  ({ id, label: `Запись ${id}`, basis: recordBasis }) as unknown as EvidenceRecord;

/** A package reduced to what the audit reads: a register and claims. */
const packageOf = (evidence: EvidenceRecord[], modules: unknown[]): FilmPackage =>
  ({
    schemaVersion: 1,
    film: { slug: "fixture", title: "Фикстура", year: 2000, status: "draft" },
    evidence,
    modules,
  }) as unknown as FilmPackage;

test("the audit reports the distance between a stated and a supported grade", () => {
  const audit = auditFilmEvidence(
    packageOf(
      [
        record("signed", basis()),
        record("unsigned", basis({ unrecorded: ["reviewer", "date"] })),
        record("subtitle", basis({ material: "subtitle-track", outcome: "subtitle" })),
        record("unexamined"),
        record("nobody-cites-me", basis()),
      ],
      [
        {
          kind: "craft",
          observations: [
            // Stated HIGH, one signed frame behind it: the ledger agrees.
            { confidence: "HIGH", support: { evidenceIds: ["signed"] } },
            // Stated HIGH, the only record is unsigned: one step too confident.
            { confidence: "HIGH", support: { evidenceIds: ["unsigned"] } },
            // Stated LOW with a signed frame behind it: needlessly modest.
            { confidence: "LOW", support: { evidenceIds: ["signed"] } },
            // Stated HIGH, cites a record nobody examined: unknown, not weak.
            { confidence: "HIGH", support: { evidenceIds: ["unexamined"] } },
            // Stated HIGH, cites nothing at all.
            { confidence: "HIGH" },
            // Stated HIGH, cites an id the register does not contain.
            { confidence: "HIGH", support: { evidenceIds: ["ghost"] } },
            // Stated HIGH over two records: the subtitle track is the weakest.
            { confidence: "HIGH", support: { evidenceIds: ["signed", "subtitle"] } },
          ],
        },
      ],
    ),
  );

  assert.deepEqual(audit.counts, { agrees: 1, overstated: 2, understated: 1, ungradable: 3 });
  assert.deepEqual(
    audit.claims.map((claim) => claim.verdict),
    ["agrees", "overstated", "understated", "ungradable", "ungradable", "ungradable", "overstated"],
  );
  assert.equal(audit.claims[6].derived, "MEDIUM", "the weakest cited record sets the grade");
  assert.equal(audit.claims[6].records, 2);
  assert.equal(audit.claims[1].derived, "MEDIUM", "an unsigned record carries MEDIUM, not HIGH");
  assert.equal(audit.claims[2].derived, "HIGH");
  assert.equal(audit.claims[4].records, 0, "a claim that cites nothing is reported as citing nothing");

  // The path points at the object an editor would open, not at an index into
  // a flattened list.
  assert.equal(audit.claims[0].path, "modules[0].observations[0]");
  assert.equal(audit.claims[0].moduleKind, "craft");

  // Register-side facts the claim loop cannot see.
  assert.equal(audit.register.total, 5);
  assert.equal(audit.register.withBasis, 4);
  assert.deepEqual(audit.register.uncited, ["nobody-cites-me"]);
  assert.deepEqual(audit.register.dangling, ["ghost"]);
});

test("counter-evidence counts as a citation but never as a grade", () => {
  const audit = auditFilmEvidence(
    packageOf(
      [record("for", basis()), record("against", basis())],
      [{ kind: "craft", observations: [{ confidence: "HIGH", support: { evidenceIds: ["for"], counterevidenceIds: ["against"] } }] }],
    ),
  );

  assert.equal(audit.claims[0].verdict, "agrees", "a contradiction is not an automatic downgrade");
  assert.equal(audit.claims[0].counterevidence, 1);
  // Cited as counter-evidence is still cited: the record is not reported as
  // forgotten merely because it argues the other way.
  assert.deepEqual(audit.register.uncited, []);
});

test("a module kind nobody listed here is audited anyway", () => {
  // The walk is structural on purpose. A module invented next year, with a
  // confidence nested three levels down, is measured the day it is written.
  const audit = auditFilmEvidence(
    packageOf(
      [record("signed", basis({ material: "secondary" }))],
      [{ kind: "module-invented-later", sections: [{ rows: [{ confidence: "HIGH", support: { evidenceIds: ["signed"] } }] }] }],
    ),
  );

  assert.equal(audit.claims.length, 1);
  assert.equal(audit.claims[0].moduleKind, "module-invented-later");
  assert.equal(audit.claims[0].path, "modules[0].sections[0].rows[0]");
  // A signed secondary record still settles what it settles, so the grade is
  // HIGH and the distance from the film is reported beside it, not subtracted
  // from it. One word cannot carry two answers — that is the whole module.
  assert.equal(audit.claims[0].verdict, "agrees");
  assert.equal(audit.claims[0].source, "reported");
});

test("a shared object is audited once, not once per reference", () => {
  const shared = { confidence: "HIGH" as const, support: { evidenceIds: ["signed"] } };
  const audit = auditFilmEvidence(
    packageOf([record("signed", basis())], [{ kind: "craft", observations: [shared], alsoHere: [shared] }]),
  );

  assert.equal(audit.claims.length, 1, "a package is a graph, not a tree");
});

test("the published film's stated confidence is measured against its own register", () => {
  // Not a snapshot of 44 values — a ratchet. The gap may close; it may not grow.
  // Both answers to the open question (rewrite the stored values, or show the
  // derived one beside them) make this number fall, so the guard is neutral
  // between them. What it forbids is a new claim typed HIGH over records that
  // do not carry it.
  const audit = auditFilmEvidence(requireFilmPackageBySlug("the-truman-show"));

  assert.equal(audit.status, "published");
  assert.equal(audit.claims.length, 44);
  assert.equal(audit.counts.ungradable, 0, "every claim in the published film cites an examined record");
  assert.equal(audit.counts.understated, 0);
  assert.ok(
    audit.counts.overstated <= 42,
    `overstated claims must not grow beyond the 42 measured on 2fc444b, found ${audit.counts.overstated}`,
  );
  assert.equal(audit.register.withBasis, audit.register.total);
  assert.deepEqual(audit.register.dangling, [], "a claim may not cite a record the register lacks");

  // The three records the analysis carries but never leans on. Listed, not
  // forbidden: an unused record is a loose end, not an error.
  assert.equal(audit.register.uncited.length, 3);
});

test("a film may not be published while the records behind its claims are unexamined", () => {
  // The second film states HIGH on 42 of its 44 claims over 32 records that
  // nobody has examined. That is legitimate in a draft and a lie in print, so
  // the condition is tied to the status rather than to the film.
  const drafted = auditFilmEvidence(requireFilmPackageBySlug("the-fast-and-the-furious"));
  assert.equal(drafted.status, "draft");
  assert.equal(drafted.register.withBasis, 0);
  assert.equal(drafted.counts.ungradable, drafted.claims.length);

  for (const slug of ["the-truman-show", "the-fast-and-the-furious"]) {
    const audit = auditFilmEvidence(requireFilmPackageBySlug(slug));
    if (audit.status !== "published") continue;
    assert.equal(
      audit.counts.ungradable,
      0,
      `${slug} is published, so every claim must cite a record a reviewer examined`,
    );
  }
});

test("the report line a human reads is produced by the audited numbers", () => {
  const line = formatEvidenceAudit(auditFilmEvidence(requireFilmPackageBySlug("the-truman-show")));

  assert.match(line, /^the-truman-show \(published\): 44 claims —/);
  assert.match(line, /register 53\/53 examined/);
  assert.match(line, /0 dangling$/);
});
