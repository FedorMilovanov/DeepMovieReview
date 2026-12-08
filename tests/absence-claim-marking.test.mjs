import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// SEXTANT 7525514231, addressed to LOGOS: an ArticleCorrectionTable row with
// absentFromMaster=true renders under the column «Что удалось проверить» and
// looks exactly like a verified correction. The component never reads
// absentFromMaster, so the reader is told that a beat is absent as though the
// material had been checked and the absence found.
//
// A claim of absence is the weakest kind of claim: no scan of the master proves
// that something is not there. It must say so on screen — «заявлено, не
// проверено» — instead of borrowing the authority of the column above it.

const table = readFileSync("src/components/film-article/article-correction-table.tsx", "utf8");

test("an absence row is marked as a claim, not a checked result", () => {
  assert.ok(
    /absentFromMaster/.test(table),
    "the correction table must read absentFromMaster; today it prints the row as verified",
  );

  // The marker must be visible text, not only an attribute or aria label.
  const marker = table.match(/<small className="articleTableAbsence"[^>]*>\s*([^<]+)</);
  assert.ok(marker, "a visible absence marker must exist as rendered text");
  assert.match(
    marker[1],
    /заявлен[оа]?,?\s*но не проверен/i,
    `the marker must say the claim is not verified, got: ${marker[1]}`,
  );
});

test("the absence marker is emitted only for absence rows", () => {
  // SEXTANT cd53a366: matching `{row.absentFromMaster ?` and `: null}` separately
  // also matched the INVERTED component
  //     {row.absentFromMaster ? null : (<small …>)}
  // which prints the notice on cited rows and on no absence row. The operator
  // and its branches must be read together, in one expression.
  assert.match(
    table,
    /\{row\.absentFromMaster\s*\?\s*\(?\s*<small className="articleTableAbsence"/,
    "the marker must be the ABSENT branch of absentFromMaster, not its negation",
  );
  assert.doesNotMatch(
    table,
    /\{row\.absentFromMaster\s*\?\s*null\s*:/,
    "the inverted form prints the notice on cited corrections",
  );
});

test("the column header does not claim the absence was verified", () => {
  // «Что удалось проверить» promises a check. An absence row has none, so the
  // visible marker has to contradict that promise explicitly.
  const header = table.match(/<th scope="col">([^<]+)<\/th>/g) ?? [];
  assert.ok(header.length >= 2, "both columns must exist");
  assert.ok(
    /заявлено, но не проверено/i.test(table),
    "the table must contain the disclaimer text somewhere for absence rows",
  );
});

test("the check is not vacuous: the old component would be caught", () => {
  const old = '<span>{row.onScreen}</span>';
  assert.equal(/absentFromMaster/.test(old), false, "a row printed without reading the flag must be reported");
});
