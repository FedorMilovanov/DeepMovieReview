import test from "node:test";
import assert from "node:assert/strict";
import { requireFilmPackageBySlug } from "../src/data/film-registry";
import { illustrationFacts } from "../src/data/film-illustrations";
import { trumanMeasurementMetadata, trumanMeasuredDigitStrings } from "../src/data/films/the-truman-show-master-windows";
import { theTrumanShowProductionDossier } from "../src/data/films/the-truman-show-production";
import { validateFilmArticle, type ArticleIntegrityContext } from "../src/lib/film-article-integrity";
import { validateProductionDossier } from "../src/lib/production-dossier";
import { formatTimecode } from "../src/lib/timecode";

const film = requireFilmPackageBySlug("the-truman-show");
const context: ArticleIntegrityContext = {
  evidenceById: new Map(film.evidence?.map((record) => [record.id, record])),
  sceneById: new Map(film.scenes?.map((scene) => [scene.id, scene])),
  edition: film.ingest?.edition,
  realFilm: true,
  published: true,
  moduleLevels: new Map(film.modules.map((module) => [module.id, module.spoilerLevel])),
  resolveMeasurement: trumanMeasurementMetadata,
  measuredValues: trumanMeasuredDigitStrings,
  resolveIllustration: illustrationFacts,
  contextSourceIds: new Set(theTrumanShowProductionDossier.sources.map((source) => source.id)),
};

test("timecode controls retain valid canonical article and production baselines", () => {
  assert.deepEqual(validateFilmArticle(film.article, context), []);
  assert.deepEqual(validateProductionDossier(theTrumanShowProductionDossier), []);
});

for (const clock of [formatTimecode(1234), "0:20:34", "120:20:34", "20:34", "00:20:34.125", "20:34,125"]) {
  test(`article prose rejects unlinked clock ${clock}`, () => {
    const article = structuredClone(film.article!);
    const paragraph = article.sections[0]!.blocks.find((block) => block.kind === "paragraph")!;
    assert.equal(paragraph.kind, "paragraph");
    paragraph.text += ` Отметка ${clock} без ссылки на запись.`;
    const errors = validateFilmArticle(article, context);
    assert.ok(errors.some((error) => error.includes(`${paragraph.id}: prose contains the clock reading`)), errors.join("\n"));
  });

  test(`production prose and claim reject canonical-film clock ${clock}`, () => {
    const dossier = structuredClone(theTrumanShowProductionDossier);
    const paragraph = dossier.sections.flatMap((section) => section.blocks).find((block) => block.kind === "paragraph")!;
    assert.equal(paragraph.kind, "paragraph");
    paragraph.text += ` Отметка ${clock} без привязки к evidence.`;
    dossier.claims[0]!.text += ` На отметке ${clock}.`;
    const errors = validateProductionDossier(dossier);
    assert.ok(errors.some((error) => error.includes(`/${paragraph.id}: prose may not contain a timecode`)), errors.join("\n"));
    assert.ok(errors.some((error) => error.includes(`/claim/${dossier.claims[0]!.id}: production claims may not carry a timecode`)), errors.join("\n"));
  });
}

test("Scripture exemption does not exempt an adjacent film timecode", () => {
  const article = structuredClone(film.article!);
  const paragraph = article.sections[0]!.blocks.find((block) => block.kind === "paragraph")!;
  assert.equal(paragraph.kind, "paragraph");
  paragraph.text = "Текст отсылает к Ин. 12:34, а не измеряет время сцены.";
  paragraph.scriptureRefs = ["Ин. 12:34"];
  assert.deepEqual(validateFilmArticle(article, context), []);
  paragraph.text += ` Но здесь указано ${formatTimecode(1234)}.`;
  assert.ok(validateFilmArticle(article, context).some((error) => error.includes(`${paragraph.id}: prose contains the clock reading`)));
});

test("production decimal master-second prohibition remains active", () => {
  const dossier = structuredClone(theTrumanShowProductionDossier);
  dossier.claims[0]!.text += " Измеренное время 1234.567.";
  assert.ok(validateProductionDossier(dossier).some((error) => error.includes(`/claim/${dossier.claims[0]!.id}: production claims may not carry a timecode`)));
});
