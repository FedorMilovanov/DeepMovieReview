import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Owner report (PR #153 comment 7506066722, ASTRO W01 point 1):
//   src/data/film-registry.ts:20-21 addresses the measurement resolver to
//   Truman's slug only, but passes trumanMeasuredDigitStrings to every film.
//   With the same correct context, adding "Документ упоминает 1019 год." to
//   another film's text fails only because of Truman's limits.
//
// The measured digits are part of ONE film's dataset. A number that Film 001
// measured is unverified prose in any other package, and a second film's own
// measured number must not be rejected because Film 001 never measured it.
// So the set is a function of the slug, exactly like resolveArticleMeasurement.

const registry = readFileSync("src/data/film-registry.ts", "utf8");
const integrity = readFileSync("src/lib/film-package-integrity.ts", "utf8");

test("the registry scopes measured values by film slug", () => {
  const assignment = registry.match(/articleMeasuredValues:\s*([^,\n]+)/);
  assert.ok(assignment, "the registry must declare articleMeasuredValues");
  const value = assignment[1].trim();

  // Either a per-slug function, or nothing at all — never one bare array
  // handed to every package.
  const isPerSlugFunction = /=>/.test(value) || /function\s*\(/.test(value);
  assert.ok(
    isPerSlugFunction,
    `articleMeasuredValues is not scoped by slug; the registry passes "${value}" to every package`,
  );
  assert.ok(
    /slug/.test(value),
    `articleMeasuredValues does not mention the slug, so it cannot be per-film: "${value}"`,
  );
});

test("the validator asks its caller for the slug's own values", () => {
  const calls = integrity.match(/measuredValues:\s*options\.articleMeasuredValues[^,]*/g) ?? [];
  assert.ok(calls.length > 0, "the validator must pass measured values into article checks");
  for (const call of calls) {
    assert.ok(
      /articleMeasuredValues\?\.\(filmPackage\.film\.slug\)/.test(call),
      `a measured-values call site is not scoped by slug: "${call}"`,
    );
  }
});

test("the check is not vacuous: a bare array would be caught", () => {
  // Negative control. Without it the regexes could match anything.
  const badAssignment = 'articleMeasuredValues: trumanMeasuredDigitStrings,';
  const badValue = badAssignment.match(/articleMeasuredValues:\s*([^,\n]+)/)[1].trim();
  assert.equal(/=>/.test(badValue), false, "a bare array must not count as per-slug");
  assert.equal(/slug/.test(badValue), false, "a bare array names no slug");

  const badCall = "measuredValues: options.articleMeasuredValues,";
  assert.equal(
    /articleMeasuredValues\?\.\(filmPackage\.film\.slug\)/.test(badCall),
    false,
    "an unscoped call site must be reported",
  );
});
