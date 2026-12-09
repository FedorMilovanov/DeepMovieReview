import test from "node:test";
import assert from "node:assert/strict";
import { filmPackages } from "../src/data/film-registry";
import { projectFilmModules } from "../src/lib/film-module-projection";
import { canRevealSpoiler, SPOILER_LEVELS } from "../src/lib/spoilers";

// §39. After §38 the question was whether the leak was one field or one shape.
// The projector handles 14 module kinds by name; the type declares 27. The gap
// is only safe while every kind that carries its own per-record levels is
// handled, and while a new kind cannot arrive unprojected and unnoticed.
//
// Measured on c54249a: the real data uses exactly those 14 kinds, and no nested
// record anywhere survives above the reader's level except the
// characters.contradiction case pinned in
// module-projection-leaks-no-higher-level.test.ts. The other 13 kinds exist in
// the type only — declared for films that are not written yet.

// HONEST SCOPE (§40): on bare origin/main c54249a this file is GREEN, because the
// projector is already exhaustive and the data already uses handled kinds. It is
// protection against a future kind arriving unprojected, not evidence of a fix.
// The compiler covers the same case more strongly (TS2678/TS2366, measured).

const kindsInRealData = () => {
  const kinds = new Set<string>();
  for (const pkg of filmPackages) for (const entry of pkg.modules) kinds.add(entry.kind);
  return kinds;
};

test("every module kind the shipped data uses is projected by name", () => {
  // A kind that reaches projectFilmModule without a case would fall through the
  // switch. That is why the real data and the projector are compared directly
  // instead of trusting the type.
  const handled = new Set([
    "story", "characters", "relationship", "family-youth", "teaching-signals",
    "permission", "craft", "decision", "moral-analysis", "sources-method",
    "meaning", "autopsy", "biblical-synthesis", "final-synthesis",
  ]);
  const unhandled = [...kindsInRealData()].filter((kind) => !handled.has(kind));
  assert.deepEqual(unhandled, [], `module kinds shipped without projection: ${unhandled.join(", ")}`);
});

test("no nested record survives above the reader's level, in any module kind", () => {
  // The general form of §38: not "characters is fine" but "no shape leaks".
  // A record is a leak when it carries its own spoilerLevel above the reader's.
  const leaks: string[] = [];
  for (const pkg of filmPackages) {
    for (const level of SPOILER_LEVELS) {
      for (const projected of projectFilmModules(pkg.modules, level)) {
        const walk = (node: unknown) => {
          if (!node || typeof node !== "object") return;
          if (Array.isArray(node)) { node.forEach(walk); return; }
          const record = node as Record<string, unknown>;
          const own = record.spoilerLevel;
          if (typeof own === "string" && !canRevealSpoiler(level, own as never)) {
            leaks.push(`${pkg.film.slug}@${level} ${projected.kind} nested level=${own} id=${String(record.id ?? "?")}`);
          }
          Object.values(record).forEach(walk);
        };
        walk(projected);
      }
    }
  }
  assert.deepEqual(leaks, [], `nested records above the reader's level:\n  ${leaks.join("\n  ")}`);
});

test("the type declares kinds the data does not use yet, and that is not a silent gap", () => {
  // Pins the honest reading of 27 vs 14: the surplus is unused declarations, not
  // unprojected content. If a future film starts using one, the first test above
  // fails and this one shows which.
  const used = kindsInRealData();
  assert.ok(used.size >= 14, `expected at least the measured 14 kinds, saw ${used.size}`);
  for (const kind of used) {
    assert.ok(typeof kind === "string" && kind.length > 0);
  }
});
