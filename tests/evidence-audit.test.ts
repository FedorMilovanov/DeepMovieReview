import test from "node:test";
import assert from "node:assert/strict";
import { auditEvidenceBasis, auditFilmEvidence, formatEvidenceAudit } from "../src/lib/evidence-audit";
import { filmPackages, requireFilmPackageBySlug } from "../src/data/film-registry";
import { projectFilmModules } from "../src/lib/film-module-projection";
import type { SpoilerLevel } from "../src/lib/spoilers";
import { trumanCanonicalEvidenceSummary } from "../src/data/films/the-truman-show-canonical-evidence";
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
            // Cites evidence, states nothing: counted apart, never graded.
            { support: { evidenceIds: ["subtitle"] } },
            // Neither evidence nor confidence: not a supported statement at all.
            { prose: "а это просто текст" },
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
  assert.deepEqual(
    audit.ungraded.map((row) => `${row.path}:${row.derived}`),
    ["modules[0].observations[7]:MEDIUM"],
    "a statement with support and no confidence is reported, with the grade nobody asked for",
  );
  assert.equal(audit.claims.length, 7, "an ungraded statement is not a claim");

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
  // Re-based from 42 to 43 when the rulings in 7256944353 were applied: an
  // approximate anchor is now a ceiling of LOW, which moves three claims one
  // step weaker and turns one of the two agreements into an overstatement.
  // The ratchet still forbids what it was written to forbid — a new claim
  // typed HIGH over records that do not carry it — and the number only moves
  // again when a decision moves it.
  assert.ok(
    audit.counts.overstated <= 43,
    `overstated claims must not grow beyond the 43 measured on 8a6bbda, found ${audit.counts.overstated}`,
  );
  assert.equal(audit.register.withBasis, audit.register.total);
  assert.deepEqual(audit.register.dangling, [], "a claim may not cite a record the register lacks");

  // The graded claims are the smaller half. Article paragraphs, story beats,
  // decision facts and scene readings cite records and state no confidence at
  // all, and the same rule must be able to speak about every one of them: on a
  // published film there is no supported statement resting on a record nobody
  // examined.
  assert.ok(
    audit.ungraded.length > audit.claims.length,
    `most supported statements state no confidence — ${audit.ungraded.length} against ${audit.claims.length}`,
  );

  // Every record in the register was examined (`withBasis === total`, above),
  // so nothing here rests on an unexamined record. One statement still has no
  // derivable reading: the ENDING beat `truman-story-exit` cites six records,
  // and `truman-ev-boat` is `pending` — the ledger recorded no check at that
  // second. Since 7256944353 that reads «не записана» instead of «низкая», so
  // the count is a named ratchet rather than a zero.
  //
  // W12 added a second statement on the same pending record: the article now
  // carries `truman-ev-boat` as its own timeline anchor, and a timeline item
  // states no confidence — so it joins the beat that already cited the record.
  // The ratchet moves 1 → 2 for a measured reason, not to make a test pass:
  // both statements rest on the one record whose second the ledger never
  // checked, and the moment that record stops being `pending` both fall.
  const unreadable = audit.ungraded.filter((row) => !row.derived);
  assert.deepEqual(unreadable.map((row) => row.path), [
    "article.sections[7].blocks[9].items[0]",
    "modules[0].beats[7]",
  ]);
  assert.ok(
    unreadable.length <= 2,
    `unreadable supported statements must not grow beyond the 2 pending statements, found ${unreadable.length}`,
  );

  // Records the analysis carries but never leans on. Listed, not forbidden: an
  // unused record is a loose end, not an error — so this too is a ratchet.
  // Three on this branch; one of them, `truman-ev-tools-subtitles`, is already
  // cited on the app-shell branch, and a test that failed because somebody
  // tied up a loose end would be a tripwire, not a guard.
  assert.ok(
    audit.register.uncited.length <= 3,
    `uncited records must not grow beyond the 3 measured on 4aa3a4d, found ${audit.register.uncited.length}`,
  );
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
    assert.equal(
      audit.register.withBasis,
      audit.register.total,
      `${slug} is published, so every record behind a statement must have been examined`,
    );
  }
});

test("the report line a human reads is produced by the audited numbers", () => {
  const line = formatEvidenceAudit(auditFilmEvidence(requireFilmPackageBySlug("the-truman-show")));

  assert.match(line, /^the-truman-show \(published\): 44 claims —/);
  assert.match(line, /supported statements state no confidence/);
  // 55 since W11 added two declared records (the caller's line and who opens
  // the album); the shape of the line, not the number, is what this guards.
  assert.match(line, /register 55\/55 examined/);
  assert.match(line, /0 dangling$/);
});

test("a basis that contradicts itself is reported before anything is graded", () => {
  const findings = auditEvidenceBasis([
    { ...record("ok", basis({ observations: 2, window: { from: 10, to: 20 }, observationTimes: [10, 20] })), timestampSeconds: 10 },
    { ...record("no-observations", basis({ observations: 0 })), timestampSeconds: 5 },
    { ...record("reversed", basis({ window: { from: 90, to: 10 } })), timestampSeconds: 90 },
    { ...record("miscount", basis({ observations: 3, observationTimes: [10, 20] })), timestampSeconds: 10 },
    { ...record("stray-time", basis({ observations: 2, window: { from: 10, to: 20 }, observationTimes: [10, 99] })), timestampSeconds: 10 },
    { ...record("cited-outside", basis({ window: { from: 10, to: 20 } })), timestampSeconds: 40 },
    { ...record("read-not-seen", basis({ material: "secondary", outcome: "seen" })), timestampSeconds: 1 },
    { ...record("seen-not-read", basis({ material: "frames", outcome: "subtitle" })), timestampSeconds: 1 },
    { ...record("approx", basis({ windowApproximate: true })), timestampSeconds: 1 },
  ] as unknown as EvidenceRecord[]);

  assert.deepEqual(
    findings.map((finding) => `${finding.recordId}:${finding.code}`),
    [
      "no-observations:observations-not-positive",
      "reversed:window-reversed",
      "miscount:observation-times-mismatch",
      "stray-time:observation-time-outside-window",
      "cited-outside:timestamp-outside-window",
      "read-not-seen:outcome-material-mismatch",
      "seen-not-read:outcome-material-mismatch",
      "approx:approximate-without-note",
    ],
    "a coherent record produces nothing; every incoherent one is named once",
  );
  assert.match(findings[2].detail, /2 times listed, 3 observations claimed/);
});

test("a declared anchor relation must agree with the times that were recorded", () => {
  const anchored = (id: string, overrides: Partial<EvidenceReviewBasis>, second: number) =>
    ({ ...record(id, basis({ window: { from: 100, to: 200 }, observations: 2, observationTimes: [100, 200], ...overrides })), timestampSeconds: second }) as unknown as EvidenceRecord;

  // Honest declarations: nothing reported.
  assert.deepEqual(auditEvidenceBasis([anchored("a", { anchorRelation: "listed" }, 100)]), []);
  assert.deepEqual(auditEvidenceBasis([anchored("b", { anchorRelation: "between" }, 150)]), []);
  assert.deepEqual(
    auditEvidenceBasis([anchored("c", { anchorRelation: "outside", window: { from: 100, to: 120 }, observationTimes: [100, 120] }, 300)]),
    [{ recordId: "c", code: "timestamp-outside-window", detail: "300 outside 100–120" }],
    "an outside anchor is still an outside anchor; only the window check speaks",
  );

  // «listed» for a second nobody listed is the claim that matters most here:
  // it is how an unverified moment acquires the look of a verified one.
  const lie = auditEvidenceBasis([anchored("d", { anchorRelation: "listed" }, 150)]);
  assert.deepEqual(lie.map((finding) => finding.code), ["anchor-relation-contradicted"]);
  assert.match(lie[0].detail, /declared listed, the recorded times imply between/);

  // A window with no listed times is the common case the published register
  // does not happen to contain: «between» is then the only thing the times
  // can imply, and absent frame times must not be read as a listed second.
  assert.deepEqual(
    auditEvidenceBasis([anchored("e", { anchorRelation: "between", observationTimes: undefined }, 150)]),
    [],
  );
  assert.deepEqual(
    auditEvidenceBasis([anchored("f", { anchorRelation: "listed", observationTimes: undefined }, 150)]).map(
      (finding) => finding.detail,
    ),
    ["declared listed, the recorded times imply between"],
  );
});

test("the published register is coherent", () => {
  const records = requireFilmPackageBySlug("the-truman-show").evidence ?? [];
  const findings = auditEvidenceBasis(records);

  assert.deepEqual(findings, [], "53 records, nothing contradicting itself");

  // `truman-ev-boat` names itself in `inheritedFrom`, and that is legal: the
  // canonical registry splits the research record `truman-ev-boat` into
  // `["truman-ev-boat", "truman-ev-setting-sail"]`, so a child keeps its
  // parent's id. The field is saying the check belongs to the compound record
  // rather than to this second — which is also why the outcome is `pending`.
  const boat = records.find((item) => item.id === "truman-ev-boat");
  assert.equal(boat?.basis?.inheritedFrom, "truman-ev-boat");
  assert.equal(boat?.basis?.outcome, "pending");

  // The exemption is only as good as the declaration it rests on, so the
  // declaration is checked here (requested in 7256944353, question 6). A
  // self-reference whose split disappeared would be the cycle the removed
  // code was looking for, and the same shape would then be a hiding place.
  const ids = new Set(records.map((item) => item.id));
  const split: Readonly<Record<string, readonly string[]>> = trumanCanonicalEvidenceSummary.split;
  for (const record of records) {
    const parent = record.basis?.inheritedFrom;
    if (parent === undefined) continue;
    assert.ok(ids.has(parent), `${record.id}: inherits from ${parent}, which the register does not contain`);
    if (parent !== record.id) continue;
    assert.ok(
      split[parent]?.includes(record.id),
      `${record.id}: names itself as its own basis without a declared split`,
    );
  }

  // And the declaration itself may not outlive its records: a split pointing
  // at a parent or a replacement nobody publishes is a dangling edge.
  for (const [parent, replacements] of Object.entries(split)) {
    assert.ok(ids.has(parent), `split declares ${parent}, which the register does not contain`);
    for (const id of replacements) {
      assert.ok(ids.has(id), `split ${parent} names ${id}, which the register does not contain`);
    }
  }

  // Not a finding, and deliberately so: the refused formulation behind
  // `truman-ev-rain` is absent from the register because it was refused.
  const rain = (requireFilmPackageBySlug("the-truman-show").evidence ?? []).find((item) => item.id === "truman-ev-rain");
  assert.equal(rain?.basis?.refusedAncestor, "truman-ev-raincloud");
  assert.equal(
    (requireFilmPackageBySlug("the-truman-show").evidence ?? []).some((item) => item.id === "truman-ev-raincloud"),
    false,
    "a refused record stays out of the published register",
  );
});

test("every approximate time in the published register says why it is approximate", () => {
  // Eight records anchor on a nominal grid second rather than a measured one.
  // Four of them examined clip frames: three inspected master frames, so the
  // field is not clip-only, and the type comment that calls it a clip manifest
  // detail is too narrow. The eighth is `truman-ev-mother-album` (W11): the
  // frame shows who opens the album, and its second comes from the clip
  // manifest rather than from a measured PTS.
  const records = requireFilmPackageBySlug("the-truman-show").evidence ?? [];
  const approximate = records.filter((item) => item.basis?.windowApproximate);

  assert.equal(approximate.length, 8);
  assert.equal(approximate.filter((item) => item.basis?.material === "clip-frames").length, 5);
  assert.equal(approximate.filter((item) => item.basis?.material === "frames").length, 3);
  for (const item of approximate) {
    assert.ok(item.basis?.note, `${item.id}: an approximation without a stated reason is an unexplained one`);
  }
});

test("every shape a citation is written in is read", () => {
  // Five shapes mean the same thing in this data. An audit that knew only
  // `support` reported records as cited by nobody while a module summary and
  // an article row were leaning on them.
  const audit = auditFilmEvidence(
    packageOf(
      [
        record("by-support", basis()),
        record("by-summary", basis()),
        record("by-profile", basis()),
        record("by-ids", basis()),
        record("by-id", basis()),
        record("by-counter", basis()),
      ],
      [
        {
          kind: "family-youth",
          summarySupport: { evidenceIds: ["by-summary"] },
          profileSupport: { evidenceIds: ["by-profile"] },
          observations: [{ confidence: "HIGH", support: { evidenceIds: ["by-support"], counterevidenceIds: ["by-counter"] } }],
          corrections: [{ evidenceIds: ["by-ids"] }],
          anchors: [{ evidenceId: "by-id" }],
        },
      ],
    ),
  );

  assert.deepEqual(audit.register.uncited, [], "every record is cited through some shape");
  assert.equal(audit.claims.length, 1, "only the object stating a confidence is a claim");
  assert.deepEqual(
    audit.ungraded.map((row) => row.path).sort(),
    ["modules[0].anchors[0]", "modules[0].corrections[0]", "modules[0].profileSupport", "modules[0].summarySupport"],
    "a named support beside a claim is a statement of its own, at its own path",
  );

  // A support object is a leaf: descending into it would count the same
  // statement twice, once as the claim and once as a bare `evidenceIds`.
  assert.equal(audit.claims.length + audit.ungraded.length, 5);

  // A stated confidence is graded by whichever citation the object carries,
  // even when that citation is not spelled `support`. Otherwise a module whose
  // only evidence is its summary reads as ungradable — unknown — when it is
  // nothing of the kind.
  const bySummaryOnly = auditFilmEvidence(
    packageOf([record("by-summary", basis({ material: "subtitle-track", outcome: "subtitle" }))], [
      { kind: "family-youth", confidence: "HIGH", summarySupport: { evidenceIds: ["by-summary"] } },
    ]),
  );
  assert.equal(bySummaryOnly.claims.length, 1);
  assert.equal(bySummaryOnly.claims[0].derived, "MEDIUM", "a signed subtitle reading settles less than a frame, not nothing");
  assert.equal(bySummaryOnly.claims[0].verdict, "overstated");
  assert.equal(bySummaryOnly.ungraded.length, 0, "the citation a claim was graded by is not also a separate statement");
});

test("a dangling id is caught in any shape, not only under support", () => {
  const audit = auditFilmEvidence(
    packageOf(
      [record("real", basis())],
      [
        {
          kind: "autopsy",
          support: { evidenceIds: ["real"] },
          anchors: [{ evidenceId: "ghost-anchor" }],
          corrections: [{ evidenceIds: ["ghost-row"] }],
          summarySupport: { evidenceIds: ["ghost-summary"] },
        },
      ],
    ),
  );

  assert.deepEqual(audit.register.dangling, ["ghost-anchor", "ghost-row", "ghost-summary"]);
});

test("a reported module kind is a module that exists", () => {
  // `kind` is not reserved for modules in this data. A craft pressure
  // assessment carries `kind: "EMPATHY"`, an article paragraph `"paragraph"`,
  // a scene `"FICTIONAL"`, a comparison cell its own word. The walk used to
  // adopt any nested `kind` it passed, so the published report named modules
  // that do not exist — `14× FICTIONAL` in a line an editor was asked to act
  // on. The rule is positional: only a direct child of `pkg.modules` names a
  // module, and every row must be attributed to the module it sits in.
  for (const filmPackage of filmPackages) {
    const audit = auditFilmEvidence(filmPackage);
    const kinds = (filmPackage.modules ?? []).map((item) => (item as { kind?: string }).kind);
    for (const row of [...audit.claims, ...audit.ungraded]) {
      const under = /^modules\[(\d+)\]/.exec(row.path);
      assert.equal(
        row.moduleKind,
        under ? kinds[Number(under[1])] : "-",
        `${row.path} is attributed to "${row.moduleKind}"`,
      );
    }
  }
});

test("a nested kind does not rename the module it sits in", () => {
  const audit = auditFilmEvidence(
    packageOf(
      [record("signed", basis({ material: "secondary" }))],
      [
        {
          kind: "craft",
          observations: [{ confidence: "HIGH", support: { evidenceIds: ["signed"] } }],
          // The shape that caused it: a nested object with its own `kind`.
          pressureAssessments: [{ kind: "EMPATHY", confidence: "HIGH", support: { evidenceIds: ["signed"] } }],
        },
      ],
    ),
  );

  assert.equal(audit.claims.length, 2);
  assert.deepEqual(
    audit.claims.map((row) => row.moduleKind),
    ["craft", "craft"],
    "both claims belong to the craft module, whatever the nested object calls itself",
  );
});

test("the audit sees every claim the last spoiler level reveals, and fewer at every stop before it", () => {
  // The count a reader can reach is a product decision, and it was quoted
  // wrongly in review — 23 stated grades at NONE, against 1 in the data. The
  // suite holds the shape of the curve so the number can be read off the
  // report instead of counted by hand.
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const levels: SpoilerLevel[] = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"];
  const reach = levels.map(
    (level) => auditFilmEvidence({ ...pkg, modules: projectFilmModules(pkg.modules ?? [], level) }).claims.length,
  );

  assert.deepEqual([...reach].sort((left, right) => left - right), reach, "a later stop never reveals fewer");
  assert.equal(reach[4], auditFilmEvidence(pkg).claims.length, "the last stop reveals every claim the audit knows");
  assert.ok(reach[0] <= 2, `the opening page states ${reach[0]} grades to a reader who has not seen the film`);
});
