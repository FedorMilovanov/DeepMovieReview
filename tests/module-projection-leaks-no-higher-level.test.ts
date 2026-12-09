import test from "node:test";
import assert from "node:assert/strict";
import { filmPackages } from "../src/data/film-registry";
import { projectFilmModules } from "../src/lib/film-module-projection";
import { canRevealSpoiler, SPOILER_LEVELS, type SpoilerLevel } from "../src/lib/spoilers";

// §38. The leak that no gate covered: a reader at NONE received the film's
// central premise through a character card. spoiler-contract.test.ts checks the
// article's sections and prose; spoiler-ladder.test.mjs checks the raise link.
// Nothing projected a film's modules on real data at every level.
//
// Measured on c54249a, ?spoilers=none, in HTML:
//   <p class="characterThesis">Зрители следят за его повседневной жизнью, а сам он
//   не знает, что стал героем телешоу.</p>
// The profile register around it is careful — wants, fears and loyalties all say
// "not yet knowable" — and contradiction alone names the premise.

const RANK: Record<SpoilerLevel, number> = { NONE: 0, MINOR: 1, MAJOR: 2, ENDING: 3, FULL: 4 };

// HONEST SCOPE (§40): run on bare origin/main c54249a this file is GREEN — the 16
// records below are data my patch does not touch, so nothing here fails without
// it. What it does catch was measured on that same bare tree: removing the
// interpretation gate in film-module-projection.ts makes the second test fail.
// So this is protection against code changes plus a pin on the known data, not
// proof of a fix. The fix is an editorial decision (SS38.6).

// A field may survive a projection only if its own gate allows it. This is the
// general rule; the specific defect is just one record that breaks it.
test("no list record inside a module survives above its own gate", () => {
  const LISTS = ["beats", "events", "observations", "signals", "assessments"] as const;
  const offenders: string[] = [];
  for (const pkg of filmPackages) {
    for (const level of SPOILER_LEVELS) {
      for (const projected of projectFilmModules(pkg.modules, level)) {
        for (const field of LISTS) {
          const list = (projected as unknown as Record<string, unknown>)[field];
          if (!Array.isArray(list)) continue;
          for (const item of list) {
            const record = item as { id?: string; spoilerLevel?: SpoilerLevel };
            if (record.spoilerLevel && !canRevealSpoiler(level, record.spoilerLevel)) {
              offenders.push(`${pkg.film.slug}@${level}: ${projected.kind}.${field}[${record.id}] = ${record.spoilerLevel}`);
            }
          }
        }
      }
    }
  }
  assert.deepEqual(offenders, [], `records visible above their gate:\n  ${offenders.join("\n  ")}`);
});

test("a character's interpretation text never survives below its own interpretive gate", () => {
  // The projection keeps a profile when only the interpretation is hidden, on
  // purpose ("the profile keeps its own support"). So the fields checked here are
  // the interpretive ones, not the whole record.
  const INTERPRETIVE = ["believes", "selfDeception", "arcSummary", "unchanged", "roleInArgument", "counterpoint"] as const;
  const offenders: string[] = [];
  for (const pkg of filmPackages) {
    for (const level of SPOILER_LEVELS) {
      for (const projected of projectFilmModules(pkg.modules, level)) {
        if (projected.kind !== "characters") continue;
        for (const character of projected.characters) {
          const gate = character.interpretiveSpoilerLevel ?? character.profileSpoilerLevel ?? projected.spoilerLevel;
          if (canRevealSpoiler(level, gate)) continue;
          for (const field of INTERPRETIVE) {
            if (character[field]) offenders.push(`${pkg.film.slug}@${level}: ${character.id}.${field} (gate ${gate})`);
          }
        }
      }
    }
  }
  assert.deepEqual(offenders, [], `interpretation below its gate:\n  ${offenders.join("\n  ")}`);
});

test("a character card's printed thesis is allowed at the reader's level", () => {
  // The specific field the leak came through: rendered as .characterThesis, so it
  // is what the reader actually reads. Its profile gate must therefore cover it —
  // a profile kept at NONE whose contradiction names the premise is the defect
  // this test pins, and it names the record instead of a sentence.
  const offenders: string[] = [];
  for (const pkg of filmPackages) {
    for (const level of SPOILER_LEVELS) {
      for (const projected of projectFilmModules(pkg.modules, level)) {
        if (projected.kind !== "characters") continue;
        for (const character of projected.characters) {
          const gate = character.interpretiveSpoilerLevel ?? character.profileSpoilerLevel ?? projected.spoilerLevel;
          if (!character.contradiction) continue;
          // Allowed at the profile level, and the thesis is shown; that is fine.
          if (RANK[level] >= RANK[gate]) continue;
          offenders.push(`${pkg.film.slug}@${level}: ${character.id}.contradiction (interpretive gate ${gate})`);
        }
      }
    }
  }
  // Not an empty list, and that is the finding: these records print a thesis
  // whose text the package itself gates higher. Measured on c54249a; the browser
  // confirmed the Truman one in HTML at ?spoilers=none. Pinning the exact set
  // means fixing the data has to update this list, and a new leak turns it red.
  assert.deepEqual(
    offenders,
    [
      "pilot-film@NONE: character-a.contradiction (interpretive gate MAJOR)",
      "pilot-film@NONE: character-b.contradiction (interpretive gate MINOR)",
      "pilot-film@MINOR: character-a.contradiction (interpretive gate MAJOR)",
      "the-truman-show@NONE: truman-ch-truman.contradiction (interpretive gate ENDING)",
      "the-truman-show@MINOR: truman-ch-truman.contradiction (interpretive gate ENDING)",
      "the-truman-show@MINOR: truman-ch-mother.contradiction (interpretive gate MAJOR)",
      "the-truman-show@MAJOR: truman-ch-truman.contradiction (interpretive gate ENDING)",
      "the-truman-show@MAJOR: truman-ch-christof.contradiction (interpretive gate ENDING)",
      "the-fast-and-the-furious@NONE: ff-ch-brian.contradiction (interpretive gate ENDING)",
      "the-fast-and-the-furious@MINOR: ff-ch-dom.contradiction (interpretive gate MAJOR)",
      "the-fast-and-the-furious@MINOR: ff-ch-brian.contradiction (interpretive gate ENDING)",
      "the-fast-and-the-furious@MINOR: ff-ch-mia.contradiction (interpretive gate ENDING)",
      "the-fast-and-the-furious@MINOR: ff-ch-letty.contradiction (interpretive gate MAJOR)",
      "the-fast-and-the-furious@MAJOR: ff-ch-brian.contradiction (interpretive gate ENDING)",
      "the-fast-and-the-furious@MAJOR: ff-ch-mia.contradiction (interpretive gate ENDING)",
      "the-fast-and-the-furious@MAJOR: ff-ch-jesse.contradiction (interpretive gate ENDING)",
    ],
    "the known set of printed theses gated above the reader's level changed",
  );
});

// §41. The second shipped package, measured in the browser for the first time:
// at ?spoilers=none the card prints
//   <h3>Брайан О’Коннер / «Брайан Спилнер»</h3>
// so the alias sits in `name`, and `name` has no level of its own — it prints at
// every level by construction. `contradiction` beside it names the premise.
//
// This test pins the character-level fact rather than the sentence: a character
// whose name carries an alternate identity must not do so at a level below the
// one where that identity is revealed.
test("a character's name does not carry an alias below the level that reveals it", () => {
  // An alias is not detectable from text reliably, so the rule is stated where it
  // can be: the name must not contain a second identity delimiter («…» or " / ")
  // while the record is gated at NONE. That is the shape the defect had.
  const offenders: string[] = [];
  for (const pkg of filmPackages) {
    if (pkg.film.status === "draft") continue; // drafts are gated below, not ignored
    for (const projected of projectFilmModules(pkg.modules, "NONE")) {
      if (projected.kind !== "characters") continue;
      for (const character of projected.characters) {
        if (/[«»]|\s\/\s/.test(character.name)) {
          offenders.push(`${pkg.film.slug}: ${character.id} name=${character.name}`);
        }
      }
    }
  }
  assert.deepEqual(
    offenders,
    [],
    "a published film must not print a second identity in the name at NONE:\n  " + offenders.join("\n  "),
  );
});

test("a draft that would leak if published is named, so publishing cannot happen quietly", () => {
  // §41.3: the draft is unreachable in production, so its leaks are not visible to
  // a reader today. That is precisely why they must be written down here: the day
  // someone flips status to "published", this test is the one that says no.
  const draftLeaks: string[] = [];
  for (const pkg of filmPackages) {
    if (pkg.film.status !== "draft") continue;
    for (const projected of projectFilmModules(pkg.modules, "NONE")) {
      if (projected.kind !== "characters") continue;
      for (const character of projected.characters) {
        if (/[«»]|\s\/\s/.test(character.name)) {
          draftLeaks.push(`${pkg.film.slug}: ${character.id} name=${character.name}`);
        }
      }
    }
  }
  assert.deepEqual(
    draftLeaks,
    ["the-fast-and-the-furious: ff-ch-brian name=Брайан О’Коннер / «Брайан Спилнер»"],
    "the known draft leak changed: fix it and update this list, or a new one appeared",
  );
});
