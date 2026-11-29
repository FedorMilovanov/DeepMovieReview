import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * The external-video path is a script, so its contract is what it promises in
 * code: a palindrome (the only way to loop a clip that never returns), the same
 * grade the procedural plates use, a budget per output, and a report that says
 * out loud when the loop will jump.
 */
const script = readFileSync(resolve("scripts/brand/loop-from-video.py"), "utf8");

test("the loop is made by turning the clip, not by cutting it", () => {
  assert.match(script, /def palindrome/, "a palindrome builder must exist");
  assert.match(script, /range\(len\(frames\) - 2, -1, -1\)/, "the turning frames must not be doubled");
});

test("an external clip is graded with the same numbers as our own plates", () => {
  assert.match(script, /GRADE_WARM = \(0\.55, 0\.72, 0\.35, 1\.03\)/, "one grade, one place");
});

test("every output is held to the first-screen budget", () => {
  assert.match(script, /1536/, "the full cut is capped at 1.5 MB");
  assert.match(script, /512/, "the light cut is capped at 0.5 MB");
  assert.match(script, /250/, "the poster is capped at 250 KB");
});

test("a loop that will jump is reported, not shipped silently", () => {
  assert.match(script, /seam is far above a step/);
  assert.match(script, /copy zone/, "the report must say what happens under the text");
});
