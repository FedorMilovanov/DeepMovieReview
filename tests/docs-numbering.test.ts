import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";

/**
 * One number, one document.
 *
 * `docs/NN-TITLE.md` is how every document in this repository is addressed —
 * in prose («см. docs/77»), in commit messages and in review comments. The
 * number is only an address if it points at one thing.
 *
 * Six branches are being merged into `main` in sequence, and they were
 * numbered independently: at 18:40Z three different documents claimed `77`
 * (`EVIDENCE-BASIS-AND-CONFIDENCE`, `GOLD-SOURCES-20261129`,
 * `INVESTIGATION-ARCHITECTURE-CONTRACT`), and 78–81 were claimed twice each.
 * None of that is a git conflict — the filenames differ, so both files land
 * quietly and every «see docs/77» written before the merge becomes ambiguous
 * afterwards. This registry's document moved to the free number 73 for that
 * reason.
 *
 * The check says nothing about which number anyone should take; it only
 * refuses to let one number address two documents in the same tree, and it
 * fires at the merge that collides them — the moment someone can still
 * renumber cheaply.
 *
 * It is a ratchet, not a zero. `4fc661b` already ships two collisions (25 and
 * 47) that every branch inherits; they are not this registry's documents to
 * renumber, and a gate that is red on the base is a gate nobody can act on.
 * So the inherited pair is allowed by name and anything new fails.
 */
test("a document number addresses exactly one document", () => {
  const byNumber = new Map<string, string[]>();
  for (const name of readdirSync("docs")) {
    const match = /^(\d+)-(.+)\.md$/.exec(name);
    if (!match) continue;
    const number = String(Number(match[1]));
    byNumber.set(number, [...(byNumber.get(number) ?? []), name]);
  }
  assert.ok(byNumber.size > 20, `sanity: only ${byNumber.size} numbered documents were found`);

  // Inherited from the release commit 4fc661b, unchanged by this branch.
  const inherited = new Set(["25", "47"]);
  const collisions = [...byNumber.entries()]
    .filter(([number, names]) => names.length > 1 && !inherited.has(number))
    .map(([number, names]) => `${number}: ${names.sort().join(" + ")}`);
  assert.deepEqual(
    collisions,
    [],
    "two documents answer to one number. Renumber the newcomer to a free number and update the "
      + `references to it:\n  ${collisions.join("\n  ")}`,
  );

  // And the inherited pair must stay a pair: if a third document joins 25 or
  // 47 the allowance would quietly cover it.
  for (const number of inherited) {
    assert.ok(
      (byNumber.get(number) ?? []).length <= 2,
      `${number} now addresses ${byNumber.get(number)?.length} documents; the allowance covers the two in 4fc661b`,
    );
  }
});
