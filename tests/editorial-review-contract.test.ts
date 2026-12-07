import test from "node:test";
import assert from "node:assert/strict";
import { requireFilmPackageBySlug } from "../src/data/film-registry";
import { illustrationFacts } from "../src/data/film-illustrations";
import { trumanMeasurementMetadata, trumanMeasuredDigitStrings } from "../src/data/films/the-truman-show-master-windows";
import { theTrumanShowProductionDossier } from "../src/data/films/the-truman-show-production";
import { validateFilmArticle, type ArticleIntegrityContext } from "../src/lib/film-article-integrity";
import { validateProductionDossier } from "../src/lib/production-dossier";
import type { FilmArticle } from "../src/lib/film-package";

const film = requireFilmPackageBySlug("the-truman-show");
const context: ArticleIntegrityContext = {
  evidenceById: new Map(film.evidence?.map((record) => [record.id, record])),
  sceneById: new Map(film.scenes?.map((scene) => [scene.id, scene])), edition: film.ingest?.edition,
  realFilm: true, published: true, moduleLevels: new Map(film.modules.map((module) => [module.id, module.spoilerLevel])),
  resolveMeasurement: trumanMeasurementMetadata, measuredValues: trumanMeasuredDigitStrings,
  resolveIllustration: illustrationFacts, contextSourceIds: new Set(theTrumanShowProductionDossier.sources.map((source) => source.id)),
};

test("canonical signed article and production remain valid", () => {
  assert.deepEqual(validateFilmArticle(film.article, context), []);
  assert.deepEqual(validateProductionDossier(theTrumanShowProductionDossier), []);
});

for (const value of ["BOT", "human", "", null, false, 1, "constructor", { toString: () => "HUMAN" }]) {
  test(`both editorial gates reject unsupported signature authority ${JSON.stringify(value)}`, () => {
    const article = structuredClone(film.article!);
    const dossier = structuredClone(theTrumanShowProductionDossier);
    article.byline.signatureBasis = value as FilmArticle["byline"]["signatureBasis"];
    dossier.byline.signatureBasis = value as FilmArticle["byline"]["signatureBasis"];
    const articleErrors = validateFilmArticle(article, context);
    const productionErrors = validateProductionDossier(dossier);
    assert.ok(articleErrors.some((error) => error.includes("/byline: signatureBasis must be HUMAN or DELEGATED")), articleErrors.join("\n"));
    assert.ok(productionErrors.some((error) => error.includes("/byline: signatureBasis must be HUMAN or DELEGATED")), productionErrors.join("\n"));
  });
}

test("padded article dates cannot bypass review chronology through raw lexical comparison", () => {
  const article = structuredClone(film.article!);
  article.byline.draftedAt = " 2026-12-05 "; article.byline.reviewedAt = "2026-01-01";
  assert.ok(validateFilmArticle(article, context).some((error) => error.includes("/byline: draftedAt must be a valid YYYY-MM-DD date")));
});

for (const basis of ["HUMAN", "DELEGATED"] as const) {
  test(`both supported signature authorities retain their meaning: ${basis}`, () => {
    const article = structuredClone(film.article!); article.byline.signatureBasis = basis;
    const dossier = structuredClone(theTrumanShowProductionDossier); dossier.byline.signatureBasis = basis;
    assert.deepEqual(validateFilmArticle(article, context), []);
    assert.deepEqual(validateProductionDossier(dossier), []);
  });
}

test("unsigned drafts are allowed but published articles still require a dated signature", () => {
  const article = structuredClone(film.article!);
  delete article.byline.reviewedAt; delete article.byline.signatureBasis;
  assert.deepEqual(validateFilmArticle(article, { ...context, published: false }), []);
  assert.ok(validateFilmArticle(article, context).some((error) => error.includes("published article requires an editorial signature")));
  const dossier = structuredClone(theTrumanShowProductionDossier);
  delete dossier.byline.reviewedAt; delete dossier.byline.signatureBasis;
  assert.deepEqual(validateProductionDossier(dossier), []);
});

test("a review date without authority, and authority without date, still fail", () => {
  const article = structuredClone(film.article!);
  delete article.byline.signatureBasis;
  assert.ok(validateFilmArticle(article, context).some((error) => error.includes("reviewedAt requires signatureBasis")));
  article.byline.signatureBasis = "HUMAN"; delete article.byline.reviewedAt;
  assert.ok(validateFilmArticle(article, { ...context, published: false }).some((error) => error.includes("signatureBasis is meaningless without reviewedAt")));
  const dossier = structuredClone(theTrumanShowProductionDossier);
  delete dossier.byline.signatureBasis;
  assert.ok(validateProductionDossier(dossier).some((error) => error.includes("reviewedAt requires signatureBasis")));
  dossier.byline.signatureBasis = "HUMAN"; delete dossier.byline.reviewedAt;
  assert.ok(validateProductionDossier(dossier).some((error) => error.includes("signatureBasis is meaningless without reviewedAt")));
});

import { validateEditorialReview } from "../src/lib/editorial-review-integrity";

test("shared review date validation rejects padded, impossible and non-string dates without repair", () => {
  for (const value of [" 2026-01-01", "2026-01-01 ", "2026-02-29", "2026-13-01", "2026-04-31", "2026-1-01", "", null, 20260101, { toString: () => "2026-01-01" }]) {
    assert.ok(validateEditorialReview({ draftedAt: value }, "test").some((error) => error.includes("draftedAt must be")), JSON.stringify(value));
    assert.ok(validateEditorialReview({ draftedAt: "2026-01-01", reviewedAt: value, signatureBasis: "HUMAN" }, "test").some((error) => error.includes("reviewedAt must be")), JSON.stringify(value));
  }
});

test("canonical dates support leap days and equal/later review dates, never a prior date", () => {
  for (const reviewedAt of ["2024-02-29", "2024-03-01"]) {
    assert.deepEqual(validateEditorialReview({ draftedAt: "2024-02-29", reviewedAt, signatureBasis: "HUMAN" }, "test"), []);
  }
  assert.ok(validateEditorialReview({ draftedAt: "2026-12-05", reviewedAt: "2026-01-01", signatureBasis: "DELEGATED" }, "test").some((error) => error.includes("cannot precede")));
});

test("review metadata validation reports invalid input without creating or rewriting authority", () => {
  const byline = { draftedAt: " 2026-12-05 ", reviewedAt: "2026-01-01", signatureBasis: "human" };
  const before = structuredClone(byline);
  assert.equal(validateEditorialReview(byline, "test").length, 2);
  assert.deepEqual(byline, before);
});
