import test from "node:test";
import assert from "node:assert/strict";
import { requireFilmPackageBySlug } from "../src/data/film-registry";
import { illustrationFacts } from "../src/data/film-illustrations";
import { trumanMeasurementMetadata, trumanMeasuredDigitStrings } from "../src/data/films/the-truman-show-master-windows";
import { theTrumanShowProductionDossier } from "../src/data/films/the-truman-show-production";
import { validateFilmArticle, type ArticleIntegrityContext } from "../src/lib/film-article-integrity";

const film = requireFilmPackageBySlug("the-truman-show");
const context: ArticleIntegrityContext = {
  evidenceById: new Map(film.evidence?.map((record) => [record.id, record])), sceneById: new Map(film.scenes?.map((scene) => [scene.id, scene])),
  edition: film.ingest?.edition, realFilm: true, published: true, moduleLevels: new Map(film.modules.map((module) => [module.id, module.spoilerLevel])),
  resolveMeasurement: trumanMeasurementMetadata, measuredValues: trumanMeasuredDigitStrings, resolveIllustration: illustrationFacts,
  contextSourceIds: new Set(theTrumanShowProductionDossier.sources.map((source) => source.id)),
};
function check(text: string, scriptureRefs: string[]): string[] {
  const article = structuredClone(film.article!);
  const paragraph = article.sections[0]!.blocks.find((block) => block.kind === "paragraph")!;
  assert.equal(paragraph.kind, "paragraph");
  paragraph.text = text; paragraph.scriptureRefs = scriptureRefs;
  return validateFilmArticle(article, context);
}

for (const ref of ["20:34", "Отметка 20:34", "На отметке 00:20:34 показана сцена."]) {
  test(`Scripture metadata cannot exempt arbitrary prose or a film clock: ${ref}`, () => {
    const errors = check(ref, [ref]);
    assert.ok(errors.some((error) => error.includes("declared Scripture reference") && error.includes("supported book-and-verse locator")), errors.join("\n"));
    assert.ok(errors.some((error) => error.includes("prose contains the clock reading")), errors.join("\n"));
  });
}

for (const [text, ref] of [["Ин. 12:34:56", "Ин. 12:34"], ["Ин. 12:34.125", "Ин. 12:34"], ["Ин. 12:34,125", "Ин. 12:34"], ["Ин. 12:34–35:56", "Ин. 12:34–35"]]) {
  test(`a declared Scripture prefix cannot mask a longer clock: ${text}`, () => {
    const errors = check(`Текст указывает ${text}.`, [ref!]);
    assert.ok(errors.some((error) => error.includes("prose contains the clock reading")), errors.join("\n"));
  });
}

test("real declared references remain valid at punctuation boundaries and repeated occurrences", () => {
  assert.deepEqual(check("Ссылка (Деяния 17:26–27); снова Деяния 17:26–27. Сопоставление с Ин. 12:34.", ["Деяния 17:26–27", "Ин. 12:34"]), []);
});

test("valid declared reference does not exempt adjacent undeclared film timecode", () => {
  const errors = check("Ин. 12:34. Затем отметка 00:20:34.", ["Ин. 12:34"]);
  assert.ok(errors.some((error) => error.includes('clock reading "00:20:34"')), errors.join("\n"));
});

test("a standalone occurrence cannot mask a second prefix occurrence of the same reference", () => {
  const errors = check("Ин. 12:34; а затем Ин. 12:34:56.", ["Ин. 12:34"]);
  assert.ok(errors.some((error) => error.includes("prose contains the clock reading")), errors.join("\n"));
});

test("canonical article baseline retains every committed Scripture declaration", () => {
  assert.deepEqual(validateFilmArticle(film.article, context), []);
});

import { isScriptureReference, maskDeclaredScriptureReferences } from "../src/lib/scripture-reference";

test("explicit Russian book aliases accept only complete positive chapter/verse locators", () => {
  for (const ref of ["Бытие 1:27", "Марк 10:43–44", "Лука 10:31–32", "Ин. 12:34", "1 Кор. 13:12", "Песнь песней 2:10", "Псалом 138:9–10", "Деяния 17:26–27"]) assert.equal(isScriptureReference(ref), true, ref);
  for (const ref of ["20:34", "Отметка 20:34", "Ин. 12:34:56", "Ин. 12:34.125", "Ин. 0:34", "Ин. 12:0", "Ин. 12:35–34", " Ин. 12:34", "Ин. 12:34 ", "Ин.\n12:34", null, 1234]) assert.equal(isScriptureReference(ref), false, String(ref));
});

test("missing declarations and embedded book substrings do not delete text", () => {
  const text = "ТекстИн. 12:34 и другая отметка 20:34.";
  const result = maskDeclaredScriptureReferences(text, ["Ин. 12:34", "Деяния 17:26"]);
  assert.equal(result.text, text);
  assert.ok(result.errors.some((error) => error.includes("complete standalone locator")));
  assert.ok(result.errors.some((error) => error.includes("does not appear")));
});

test("masking changes only safe full occurrences and preserves longer occurrences verbatim", () => {
  const text = "(Ин. 12:34), Ин. 12:34:56; Ин. 12:34.125; Ин. 12:34–35:56.";
  const result = maskDeclaredScriptureReferences(text, ["Ин. 12:34", "Ин. 12:34–35"]);
  assert.equal(result.text, "( ), Ин. 12:34:56; Ин. 12:34.125; Ин. 12:34–35:56.");
});

test("Scripture exceptions cannot hide independently prohibited measured values", () => {
  const errors = check("Деяния 17:26–27. Число 6177.792 приведено без dataset.", ["Деяния 17:26–27"]);
  assert.ok(errors.some((error) => error.includes('measured value "6177.792"')), errors.join("\n"));
});
