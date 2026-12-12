import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// A false sentence can survive a correct one by sitting next to it.
//
// PR #179 and docs/54 measured the same defect twice: the article said «четыре
// пьесы Гласса» and then defended the number as «оба счёта верны … разница не в
// арифметике, а в том, что считать единицей». The second half is the dangerous
// one — it takes a counting error and turns it into a philosophy of counting.
// The documented fact is narrower: the Milan album has seven Glass tracks, and
// the number of musical cues in the film is not established by those credits.
//
// Both files are prose read by a person, so the gate has to name what may not be
// asserted rather than check a hash. Each banned phrase is allowed ONLY when the
// sentence it sits in denies it («Это не „оба счёта верны“»). Measured on the
// applied tree: /making at spoilers=full printed the defended formula until W20.

const files = ["src/data/films/the-truman-show-production.ts", "src/data/films/the-truman-show-production-sources.ts"];

// Phrases that assert the old defence on their own.
const BANNED = [
  "оба счёта верны",
  "не в арифметике",
  "в единице счёта",
  "а не в факте",
];

/** Sentences holding `phrase`, split on sentence enders inside one text literal. */
function sentencesAround(text: string, phrase: string): string[] {
  const out: string[] = [];
  let index = text.indexOf(phrase);
  while (index >= 0) {
    const start = Math.max(0, text.lastIndexOf(". ", index) + 2);
    const end = text.indexOf(". ", index + phrase.length);
    out.push(text.slice(start, end >= 0 ? end : Math.min(text.length, index + 400)));
    index = text.indexOf(phrase, index + 1);
  }
  return out;
}

test("the defended Glass count may not be re-asserted, only quoted to be denied", () => {
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const phrase of BANNED) {
      for (const sentence of sentencesAround(source, phrase)) {
        const denied = /(не|невозможно|неверн|ложн|ошибк)/i.test(sentence) && /(это не|не «|уравнивало|неверн)/i.test(sentence);
        assert.ok(denied, `${file}: «${phrase}» стоит как утверждение, а не как отрицание:\n  ${sentence.trim()}`);
      }
    }
  }
});

test("the documented count is seven tracks, and the limit of that count is stated", () => {
  const source = readFileSync(files[0], "utf8");
  assert.match(source, /семь треков/, "the album count must be stated where the dispute is described");
  // The limit sentence must exist: album credits do not establish the film's cue count.
  assert.match(
    source,
    /(не устанавливается|не устанавливают|по титрам[^.]{0,80}не устанав)/,
    "the text must say the album credits do not establish how many cues the film uses",
  );
});

test("the myth register names the old number as a myth, next to its refusal", () => {
  const source = readFileSync(files[0], "utf8");
  // The claim text may quote «четыре пьесы», but the verdict that follows must refuse it.
  const claim = source.indexOf("в фильме четыре пьесы Гласса");
  assert.ok(claim > 0, "the myth row is expected to quote the popular number");
  const after = source.slice(claim, claim + 1200);
  assert.match(after, /(Ни то, ни другое не точно|не точно)/, "the myth must be refused in the same row");
  assert.match(after, /семь треков/, "the row must carry the documented count");
});
