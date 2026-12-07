import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { landingVerdict } from "../scripts/lib/fragment-landing.mjs";

// The browser gate (scripts/reader-fragment-landing-audit.mjs) is the proof
// that a citation lands on its row. This test covers the part that must not
// drift underneath it: what "landed" means, and that the offsets come from the
// shell rather than from a constant somebody typed twice.

test("fragment landing: overshoot and undershoot are both misses, and signed", () => {
  // Measured values, so the fixture is the defect rather than a guess: before
  // the fix a citation in the article body landed with the cited row 24 268 px
  // above the viewport, and the readout reported the miss as a positive number.
  const overshoot = { top: -24086, expected: 182 };
  const exact = { top: 182, expected: 182 };
  const undershoot = { top: 260, expected: 182 };
  const missing = { missing: true };

  assert.deepEqual(landingVerdict(exact), { pass: true, missBy: 0, reason: null });
  assert.equal(landingVerdict(overshoot).pass, false);
  assert.equal(landingVerdict(overshoot).missBy, -24268, "overshoot stays negative: the row is above the viewport");
  assert.equal(landingVerdict(undershoot).pass, false);
  assert.equal(landingVerdict(undershoot).missBy, 78);
  assert.equal(landingVerdict(missing).pass, false);
  assert.equal(landingVerdict(missing).missBy, null);
  // Tolerance is inclusive: 4 px of rounding is not a miss, 5 px is.
  assert.equal(landingVerdict({ top: 186, expected: 182 }, 4).pass, true);
  assert.equal(landingVerdict({ top: 187, expected: 182 }, 4).pass, false);
});

test("fragment landing: the shell owns the offsets, and one component aims", () => {
  const geometry = readFileSync("src/lib/fragment-landing.ts", "utf8");
  const landing = readFileSync("src/components/hash-landing.tsx", "utf8");

  // Both numbers are read from computed style. The header is 78 px and the
  // register rows carry a 96 px scroll margin today; a lander that hard-coded
  // either would drift silently the first time the shell changed, so the module
  // may not contain the constant at all.
  assert.match(geometry, /scrollPaddingTop/);
  assert.match(geometry, /scrollMarginBlockStart/);
  const code = geometry.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /\b(?:78|86|96)\b/, "offsets belong to the shell, not to this module");

  // One component calls scrollIntoView. Three used to, in different ways, and
  // the disagreement is what put the reader 24 268 px past the row.
  const aiming = [
    "src/components/hash-landing.tsx",
    "src/components/spoiler-deep-link-guard.tsx",
    "src/components/film-article/film-article-reading.tsx",
    "src/components/film-session/session-experience.tsx",
  ].filter((file) => readFileSync(file, "utf8").includes("scrollIntoView"));
  assert.deepEqual(aiming, ["src/components/hash-landing.tsx"]);

  // The landing runs with the shell's smooth scrolling suppressed, and hands
  // the previous value back exactly once.
  assert.match(landing, /scrollBehavior = "auto"/);
  assert.equal(landing.match(/scrollBehavior = previousBehavior/g)?.length, 1);
});
