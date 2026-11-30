import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";

/**
 * One number, one document.
 *
 * `docs/NN-TITLE.md` is how every document in this repository is addressed — in
 * prose («см. docs/80 §9»), in commit messages, in review comments. A number is
 * only an address if it points at one thing.
 *
 * This branch and five others were numbered independently. Five numbers collide
 * across branches right now (77–81): our cover, gold and briefs documents sit on
 * numbers that the engineering wave already uses for investigation, observatory,
 * SIRIUS, reader triage and team review. None of that is a git conflict — the
 * filenames differ, so both files land quietly and every «see docs/77» written
 * before the merge becomes ambiguous afterwards.
 *
 * Not written here: an invented doctrine. It is a port of
 * `tests/docs-numbering.test.ts` from `arena/f834eeb3`, whose agent found the same
 * collision at 18:40Z, moved their own document to a free number, and left behind
 * this check. Taking their gate and crediting it is cheaper than writing a second
 * one and disagreeing about it later.
 *
 * What it does not do: it says nothing about which number anyone should take. It
 * refuses to let one number address two documents in the same tree, and it fires
 * at the merge that collides them — the moment renumbering is still cheap.
 *
 * It is a ratchet, not a zero. `4fc661b` already ships two collisions (25 and 47)
 * that every branch inherits; a gate that is red on the base is a gate nobody can
 * act on, so the inherited pair is allowed by name and anything new fails.
 */
const numbered = new Map();

for (const name of readdirSync("docs")) {
  const match = /^(\d+)-(.+)\.md$/.exec(name);
  if (!match) continue;
  const number = String(Number(match[1]));
  numbered.set(number, [...(numbered.get(number) ?? []), name]);
}

test("a document number addresses exactly one document", () => {
  assert.ok(numbered.size > 20, `sanity: only ${numbered.size} numbered documents were found`);

  // Inherited from the release commit 4fc661b, unchanged by this branch.
  const inherited = new Set(["25", "47"]);
  const collisions = [...numbered.entries()]
    .filter(([number, names]) => names.length > 1 && !inherited.has(number))
    .map(([number, names]) => `${number}: ${names.sort().join(" + ")}`);
  assert.deepEqual(
    collisions,
    [],
    "two documents answer to one number. Renumber the newcomer to a free number and update the "
      + `references to it:\n  ${collisions.join("\n  ")}`,
  );

  // And the inherited pair must stay a pair: if a third document joins 25 or 47,
  // the allowance would quietly cover it.
  for (const number of inherited) {
    assert.ok(
      (numbered.get(number) ?? []).length <= 2,
      `${number} now addresses ${numbered.get(number)?.length} documents; the allowance covers the two in 4fc661b`,
    );
  }
});

test("the plate documents we cite by number still exist", () => {
  // Our own references point at these three by number; a renumbering that moves
  // them without updating the prose would pass the test above and break the
  // reading. This is the cheap half of the same promise.
  const cited = {
    80: "80-COVER-PLATE.md",
    81: "81-ART-POOL-AND-PLATES.md",
    103: "103-AUDIT-REPO-20261129.md",
  };
  for (const [number, name] of Object.entries(cited)) {
    assert.deepEqual(
      numbered.get(String(Number(number))) ?? [],
      [name],
      `docs/${number} is cited by number and must stay ${name}`,
    );
  }
});
