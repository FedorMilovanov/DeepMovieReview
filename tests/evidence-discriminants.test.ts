import test from "node:test";
import assert from "node:assert/strict";
import { validateEvidenceReviewBasis } from "../src/lib/evidence-review-integrity";
import { reviewBasis, type LedgerEntryLike } from "../src/lib/evidence-review";
import type { EvidenceReviewBasis } from "../src/lib/film-package";
import { requireFilmPackageBySlug } from "../src/data/film-registry";
import { validateFilmPackage } from "../src/lib/film-package-integrity";

function basisWithMaterial(value: unknown): EvidenceReviewBasis {
  return { material: value as EvidenceReviewBasis["material"], outcome: "seen", observations: 1, window: { from: 10, to: 10 } };
}

for (const value of ["audio", "FRAMES", "", undefined, null, 1, "constructor", { toString: () => "frames" }]) {
  test(`review basis rejects unknown material ${JSON.stringify(value)}`, () => {
    assert.ok(validateEvidenceReviewBasis(basisWithMaterial(value), 20, 30).some((error) => error.includes("material must name")));
  });
}

test("unknown material cannot disguise a seen result outside the recorded window at the package gate", () => {
  const film = structuredClone(requireFilmPackageBySlug("the-truman-show"));
  const record = film.evidence!.find((item) => item.id === "truman-ev-daycount")!;
  assert.ok(record.timestampSeconds! > 10);
  record.basis = basisWithMaterial("unreviewed-video");
  const prefix = `evidence/${record.id}/basis:`;
  assert.ok(validateFilmPackage(film).some((error) => error.startsWith(prefix) && error.includes("material must name")));
});

for (const status of ["UNREVIEWED", "visual_confirmed", "constructor", "__proto__", "toString", undefined, null, { toString: () => "VISUAL_CONFIRMED" }]) {
  test(`ledger derivation refuses unknown status ${JSON.stringify(status)} before deriving a basis`, () => {
    const entry = { status, frames: [{ frameTimeSeconds: 10 }] } as LedgerEntryLike;
    assert.throws(() => reviewBasis(entry, 10), /status must name a recorded ledger result/);
  });
}

test("unknown ledger status is rejected even when its observation list is empty", () => {
  assert.throws(() => reviewBasis({ status: "UNREVIEWED", frames: [] } as unknown as LedgerEntryLike), /status must name a recorded ledger result/);
});

test("all supported ledger statuses retain their distinct outcomes", () => {
  const expectations = [
    ["VISUAL_CONFIRMED", "frames", "seen"],
    ["TRANSCRIPT_CONFIRMED", "subtitle-track", "subtitle"],
    ["PENDING_LOCAL_REVIEW", "frames", "pending"],
    ["CONTRADICTED", "frames", "refused"],
  ] as const;
  for (const [status, material, outcome] of expectations) {
    const basis = reviewBasis({ status, frames: [{ frameTimeSeconds: 10 }] }, 10)!;
    assert.equal(basis.material, material); assert.equal(basis.outcome, outcome);
    assert.deepEqual(validateEvidenceReviewBasis(basis, 10, 30), []);
    assert.equal(reviewBasis({ status, frames: [] }, 10), undefined);
  }
  assert.equal(reviewBasis(undefined), undefined);
  assert.deepEqual(validateEvidenceReviewBasis(undefined), []);
});

test("supported clip-frame and subtitle bases are not reclassified or promoted", () => {
  const clip: EvidenceReviewBasis = { material: "clip-frames", outcome: "seen", observations: 1, window: { from: 10, to: 10 }, windowApproximate: true };
  const subtitle: EvidenceReviewBasis = { material: "subtitle-track", outcome: "subtitle", observations: 1, window: { from: 9, to: 11 } };
  assert.deepEqual(validateEvidenceReviewBasis(clip, 10, 30), []);
  assert.deepEqual(validateEvidenceReviewBasis(subtitle, 10, 30), []);
  assert.ok(validateEvidenceReviewBasis(clip, 20, 30).some((error) => error.includes("outside the recorded window")));
});
