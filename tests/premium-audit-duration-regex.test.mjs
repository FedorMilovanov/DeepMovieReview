// The MO04 duration scanner must read `.35s` as 350 ms, not 35 seconds.
//
// Found while checking this branch's premium audit against `main`'s: the scan
// report claimed cover-reel.css had 25 s and 35 s animations. It has neither —
// those came from `\b(\d*\.?\d+)(m?s)\b` matching INSIDE `.35s` and `.25s`,
// because `.` is a word boundary, so the capture began after the dot and the
// leading-dot duration was multiplied by 100. Every hand-typed fade in this
// codebase is written with a leading dot, so the bug was latent on main (whose
// six offending values are all `NNNms`) and fired the moment real CSS arrived.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const OLD = /\b(\d*\.?\d+)(m?s)\b/;
const FIXED = /(?<![\d.])(\d*\.?\d+)(m?s)\b/;

const msOf = (match) => (match[2] === "s" ? Number(match[1]) * 1000 : Number(match[1]));

test("a leading-dot duration is not multiplied by 100", () => {
  const cases = [
    [".35s", 350], [".8s", 800], [".25s", 250], [".3s", 300], [".6s", 600],
    ["350ms", 350], ["1.1s", 1100], ["1100ms", 1100],
  ];
  for (const [text, expected] of cases) {
    const fixed = FIXED.exec(text);
    assert.ok(fixed, `the fixed regex must still match ${text}`);
    assert.equal(msOf(fixed), expected, `${text} must read as ${expected} ms`);
  }
  // The specific defect this pins, so the assertion documents the bug itself.
  assert.equal(msOf(OLD.exec(".35s")), 35000, "the old shape really did read .35s as 35 s");
  assert.equal(msOf(OLD.exec(".8s")), 8000, "and .8s as 8 s");
});

test("a duration is still found after real CSS punctuation", () => {
  const lines = [
    "transition:opacity .8s ease;",
    "animation: heroRise .7s var(--ease-standard) both;",
    "transition: transform 1.1s var(--ease-quiet);",
    "animation: x 350ms var(--ease-quiet);",
    "transition:transform .35s cubic-bezier(.16,1,.3,1),box-shadow .35s;",
  ];
  for (const line of lines) {
    assert.ok(FIXED.exec(line), `must still scan: ${line}`);
  }
  // And the lookbehind must not swallow a duration that follows a number.
  assert.equal(msOf(FIXED.exec("translate3d(0,0,0) .35s")), 350);
});

test("the audit uses the corrected pattern", () => {
  const source = readFileSync(new URL("../scripts/premium-audit.mjs", import.meta.url), "utf8");
  assert.match(source, /\(\?<!\[\\d\.\]\)\(\\d\*\\\.\?\\d\+\)\(m\?s\)/,
    "premium-audit.mjs must scan durations with the lookbehind, not a bare \\b");
});
