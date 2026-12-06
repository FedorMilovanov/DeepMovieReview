import { ReaderInitialAnchor } from "../src/components/reader-initial-anchor";
import { ArticleContextSources } from "../src/components/film-article/article-context-sources";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArticleTable } from "../src/components/film-article/article-table";
import { StudyReadingFallback } from "../src/components/film-study/study-reading-fallback";
import { CoverReel } from "../src/components/home/cover-reel";
import { ArticleCorrectionTable } from "../src/components/film-article/article-correction-table";
import { ReadingOutline } from "../src/components/film-article/reading-outline";
import { ProductionDossierView } from "../src/components/film-article/production-view";
import { GET as getFilmStill } from "../src/app/film-stills/[file]/route";
import { EvidenceBasisLine } from "../src/components/evidence-basis";
import { FilmEvidenceMap } from "../src/components/film-modules/evidence-map";
import { SourcesMethodModuleView } from "../src/components/film-modules/module-components";
import { requireFilmPackageBySlug } from "../src/data/film-registry";
import { FilmSceneTable } from "../src/components/film-modules/scene-table";
import { FilmComparisonView } from "../src/components/film-comparison";
import { theFastAndTheFuriousDraftPackage } from "../src/data/films/the-fast-and-the-furious";
import { createRequire } from "node:module";
import test from "node:test";
// Load the same CSS import reader used by the audits from the repository root,
// not the temporary TypeScript test output directory.
const { readStylesheet } = createRequire(`${process.cwd()}/package.json`)(
  "./scripts/lib/style-sources.mjs",
) as { readStylesheet: (path: string) => string };
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { projectFilmComparison, projectFilmModule } from "../src/lib/film-module-projection";
import { filmStillsServable, publishedFilmStillsEnabled } from "../src/data/site-config";
import { trumanArticleStills } from "../src/data/films/the-truman-show-stills";
import { getFilmHomeAsset } from "../src/data/film-home-assets";
import { projectHomepage } from "../src/lib/homepage-projection";
import { validateFilmPackage } from "../src/lib/film-package-integrity";
import { productionClaimValidationMap } from "../src/lib/film-investigation-integrity";
import {
  prepareLockedFilmPromotion,
  type LockedFilmPromotionInput,
} from "../src/lib/film-package-promotion";
import {
  articlePageMetadata,
  filmPageMetadata,
  fitDescription,
  fitTitle,
  heroImageFromAsset,
  productionPageMetadata,
  shareImageFromAsset,
} from "../src/lib/page-metadata";
import {
  PRODUCTION_SOURCE_MINIMUM,
  PRODUCTION_TERTIARY_MAX_SHARE,
  validateProductionDossier,
  validateProductionDossierRegistry,
} from "../src/lib/production-dossier";
import { productionDossiers, getProductionDossier } from "../src/data/films/production-dossiers";
import { theTrumanShowProductionDossier } from "../src/data/films/the-truman-show-production";
import { articleIllustrations, illustrationFacts, illustrationView } from "../src/data/film-illustrations";
import {
  arcCredibilityLabels,
  characterPresentationLabels,
  identificationLabels,
} from "../src/lib/presentation-labels";
import { validateFilmArticle } from "../src/lib/film-article-integrity";
import { reviewBasis, tallyReviewBasis } from "../src/lib/evidence-review";
import { evidenceBasisMaterialLabels, evidenceBasisOutcomeLabels } from "../src/lib/presentation-labels";
import {
  canIndexSite,
  resolveIndexingRequest,
  resolveSiteOrigin,
} from "../src/lib/site-publication-policy";
import { validateVisualAssetManifest } from "../src/lib/visual-assets";
import { downgradeTier, lowerOfTier, selectInitialTier } from "../src/lib/experience-quality";
import { continueIntervalBenchmark, intervalP95, validInterval } from "../src/lib/interval-benchmark";
import { canRevealSpoiler, filterBySpoilerLevel, parseSpoilerLevel, withSpoilerQuery } from "../src/lib/spoilers";
import { filterFilmIndex, filmIndexStatusLabel, projectFilmIndex } from "../src/lib/film-index";
import { pluralRu } from "../src/lib/plural-ru";
import { COMPARISON_DIMENSIONS, type ArticleBlock, type EvidenceRecord, type FilmPackage, type CharactersModule } from "../src/lib/film-package";
import { theTrumanShowDraftPackage } from "../src/data/films/the-truman-show";
import {
  TRUMAN_MASTER_RUNTIME_SECONDS,
  trumanEvidenceReanchors,
  trumanMasterChapters,
} from "../src/data/films/the-truman-show-master-reanchor";
import { trumanMasterSegmentation } from "../src/data/films/the-truman-show-master-segmentation";
import {
  trumanCanonicalScenesWithoutResearchOrigin,
  trumanResearchSceneRewire,
  TRUMAN_CREDITS_START_SECONDS,
  TRUMAN_INVENTORY_RUNTIME_SECONDS,
  trumanCanonicalSceneSummary,
  trumanCanonicalScenes,
  trumanNonSceneChapters,
} from "../src/data/films/the-truman-show-scene-inventory";
import {
  trumanPostLockEvidenceSummary,
  trumanPostLockEvidenceVerifications,
  trumanVisualVerificationSummary,
  trumanVisualVerifications,
} from "../src/data/films/the-truman-show-visual-verification";
import {
  TRUMAN_LOCKED_EDITION_SOURCE_ID,
  trumanCanonicalEvidence,
  trumanCanonicalEvidenceSummary,
} from "../src/data/films/the-truman-show-canonical-evidence";
import { theTrumanShowCanonicalPackage } from "../src/data/films/the-truman-show-canonical";
import { theTrumanShowArticle } from "../src/data/films/the-truman-show-article";
import { projectSceneStudy, isStudySynthesisUnlocked, EPISTEMIC_LABELS, type SceneStudyConfig } from "../src/lib/scene-study";
import { trumanKitchenStudy, trumanMorningStudy, trumanSceneStudies } from "../src/data/films/the-truman-show-scene-studies";
import { formatTimecode } from "../src/lib/timecode";
import {
  filmShareAssets,
  getFilmShareAsset,
  getProductionCoverAsset,
} from "../src/data/film-share-assets";
import {
  describeTrumanMeasurement,
  formatMasterTimecode,
  trumanMasterHolds,
  trumanMasterSilences,
  trumanMasterTimingTotals,
  trumanMasterWindows,
  trumanMeasuredDigitStrings,
  trumanMeasurementMetadata,
} from "../src/data/films/the-truman-show-master-windows";
import { projectArticleSections, articleReadingMinutes, countArticleWords } from "../src/lib/film-article";
import {
  trumanEvidenceMigrationWave1,
  trumanEvidenceMigrationWave2,
  trumanEvidenceMigrationWave3,
} from "../src/data/films/the-truman-show-evidence-migration";
import {
  TRUMAN_MASTER_ENGLISH_SUBTITLE_CUES,
  TRUMAN_MASTER_SCENE_CHANGE_CANDIDATES,
  TRUMAN_SCENE_CHANGE_THRESHOLD,
  deriveTrumanMasterChapterMetrics,
  trumanMasterChapterMetrics,
} from "../src/data/films/the-truman-show-master-metrics";
import {
  trumanEvidenceAlreadyAtomicIds,
  trumanEvidenceRewriteCandidates,
} from "../src/data/films/the-truman-show-evidence-rewrite";
import {
  trumanEvidencePromotionReadiness,
  trumanEvidencePromotionSummary,
} from "../src/data/films/the-truman-show-promotion-readiness";

test("site indexing is allowed only for a published non-preview public build", () => {
  const statuses = ["fixture", "draft", "published"] as const;

  for (const homepageStatus of statuses) {
    for (const siteIndexingRequested of [false, true]) {
      for (const previewContentEnabled of [false, true]) {
        const actual = canIndexSite({
          siteIndexingRequested,
          previewContentEnabled,
          homepageStatus,
        });
        const expected =
          homepageStatus === "published" &&
          siteIndexingRequested &&
          !previewContentEnabled;
        assert.equal(
          actual,
          expected,
          JSON.stringify({ homepageStatus, siteIndexingRequested, previewContentEnabled }),
        );
      }
    }
  }
});

test("the frozen research draft is not a second source of truth", () => {
  // Two packages for one film is how a site comes to have two answers. The canonical
  // package is served; the research draft is an archive, and the rule that keeps it
  // an archive is that nothing under src/ imports it.
  // grep exits 1 when nothing matches, which is the passing result here.
  const hits = spawnSync("grep", ["-rl", 'from "@/data/films/the-truman-show"', "src"], {
    encoding: "utf8",
  }).stdout.trim();
  assert.equal(hits, "", `the frozen draft must not be imported: ${hits}`);
  const draft = readFileSync("src/data/films/the-truman-show.ts", "utf8");
  assert.match(draft, /ЗАМОРОЖЕННЫЙ ИССЛЕДОВАТЕЛЬСКИЙ ЧЕРНОВИК/);
  assert.match(draft, /the-truman-show-canonical\.ts/);
});

test("a page's own robots tag never contradicts robots.txt", () => {
  // The film routes wrote `robots: undefined` for any published film, which drops the
  // layout's noindex at the page level while robots.txt still says Disallow: /. On a
  // preview deployment that made a published page indexable by its own tag.
  const filmRoutes = [
    readFileSync("src/app/films/[slug]/page.tsx", "utf8"),
    readFileSync("src/app/films/[slug]/making/page.tsx", "utf8"),
  ];
  for (const source of filmRoutes) {
    assert.match(source, /film\.status === "published" && siteIndexingEnabled\(\)/);
  }
  // The site-wide consumers read the switch from one place too.
  for (const route of ["src/app/robots.ts", "src/app/sitemap.ts", "src/app/layout.tsx"]) {
    const source = readFileSync(route, "utf8");
    assert.match(source, /siteIndexingEnabled\(\)/, route);
    assert.doesNotMatch(source, /resolveIndexingRequest\(/, `${route} must not re-derive the switch`);
  }
});

test("a deployment indexes itself without anyone setting a variable", () => {
  // Zero-config: a real host means a public site; a Vercel preview deployment never
  // competes with the production host in an index; and an explicit flag still wins.
  assert.equal(resolveIndexingRequest({}), false, "no host and no flag stays closed");
  assert.equal(resolveIndexingRequest({ VERCEL_PROJECT_PRODUCTION_URL: "deep.vercel.app" }), true);
  assert.equal(
    resolveIndexingRequest({ VERCEL_PROJECT_PRODUCTION_URL: "deep.vercel.app", VERCEL_ENV: "preview" }),
    false,
    "a preview deployment is not the site",
  );
  assert.equal(
    resolveIndexingRequest({ VERCEL_PROJECT_PRODUCTION_URL: "deep.vercel.app", VERCEL_ENV: "production" }),
    true,
  );
  assert.equal(resolveIndexingRequest({ DMR_SITE_INDEXING_ENABLED: "false", VERCEL_ENV: "production", DMR_SITE_URL: "https://a.example" }), false);
  assert.equal(resolveIndexingRequest({ DMR_SITE_INDEXING_ENABLED: "true" }), true);

  // A preview deployment is a hard floor: the flag cannot open one.
  assert.equal(
    resolveIndexingRequest({
      DMR_SITE_INDEXING_ENABLED: "true",
      DMR_SITE_URL: "https://a.example",
      VERCEL_ENV: "preview",
    }),
    false,
    "no variable may open a preview deployment to crawlers",
  );

  // Origin: explicit URL, then the platform's production host, then localhost.
  // The third argument is the environment, injected so a test that passes
  // `undefined` exercises the fallback instead of inheriting the CI job's variables.
  const noEnv = {};
  assert.equal(resolveSiteOrigin("https://a.example/path", "b.vercel.app", noEnv), "https://a.example");
  assert.equal(resolveSiteOrigin(undefined, "deep.vercel.app", noEnv), "https://deep.vercel.app");
  assert.equal(resolveSiteOrigin(undefined, undefined, noEnv), "http://localhost:3000");
  assert.equal(
    resolveSiteOrigin(undefined, undefined, { DMR_SITE_URL: "https://from-env.example/x" }),
    "https://from-env.example",
  );
  assert.equal(
    resolveSiteOrigin(undefined, undefined, { VERCEL_PROJECT_PRODUCTION_URL: "prod.vercel.app" }),
    "https://prod.vercel.app",
  );
});

test("site origin normalization keeps only a safe http(s) origin", () => {
  assert.equal(resolveSiteOrigin("https://example.com/path?query=1#hash"), "https://example.com");
  assert.equal(resolveSiteOrigin("http://localhost:3000/preview"), "http://localhost:3000");
  assert.throws(() => resolveSiteOrigin("file:///tmp/site"), /DMR_SITE_URL must use http\(s\)/);
});

test("film slugs must be route-safe lowercase kebab-case", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "../Unsafe Slug",
      title: "Invalid Slug Fixture",
      year: 2026,
      director: "Fixture",
      runtime: "—",
      genre: ["Drama"],
      premise: "Fixture",
      thesisQuestion: "Fixture?",
      status: "fixture",
    },
    modules: [],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("film: slug must use lowercase kebab-case URL-safe segments."));
});

test("ambiguous backslash source URLs are rejected before URL normalization", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "url-fixture",
      title: "URL Fixture",
      year: 2026,
      director: "Fixture",
      runtime: "—",
      genre: ["Drama"],
      premise: "Fixture",
      thesisQuestion: "Fixture?",
      status: "fixture",
    },
    modules: [
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "fixture",
        editorialRevision: "fixture",
        analyzedEdition: "fixture",
        sources: [
          {
            id: "bad-source",
            label: "Bad source",
            kind: "reference",
            href: "https:\\evil.example/path",
          },
          {
            id: "ambiguous-source",
            label: "Ambiguous source",
            kind: "reference",
            href: "https:evil.example/path",
          },
          {
            id: "protocol-relative-source",
            label: "Protocol-relative source",
            kind: "reference",
            href: "//evil.example/path",
          },
          {
            id: "credentialed-source",
            label: "Credentialed source",
            kind: "reference",
            href: "https://user:password@example.com/path",
          },
          {
            id: "good-source",
            label: "Good source",
            kind: "reference",
            href: "https://example.com/path",
          },
          {
            id: "good-internal",
            label: "Internal source",
            kind: "reference",
            href: "/methodology",
          },
        ],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.equal(errors.filter((error) => error.includes("bad-source")).length, 1);
  assert.equal(errors.filter((error) => error.includes("ambiguous-source")).length, 1);
  assert.equal(errors.filter((error) => error.includes("protocol-relative-source")).length, 1);
  assert.equal(errors.filter((error) => error.includes("credentialed-source")).length, 1);
  assert.equal(errors.some((error) => error.includes("good-source")), false);
  assert.equal(errors.some((error) => error.includes("good-internal")), false);
});

test("character profile spoiler level removes protected wants/fears/contradiction before render", () => {
  const charactersModule: CharactersModule = {
    id: "characters",
    kind: "characters",
    heading: "Characters",
    spoilerLevel: "NONE",
    characters: [
      {
        id: "safe",
        name: "Safe Character",
        wants: "A spoiler-safe goal",
        fears: "A spoiler-safe fear",
        contradiction: "A spoiler-safe contradiction",
        interpretiveSpoilerLevel: "MINOR",
        believes: "Protected belief",
        selfDeception: "Protected self-deception",
      },
      {
        id: "hidden",
        name: "Hidden Character",
        wants: "Spoiler goal",
        fears: "Spoiler fear",
        contradiction: "Spoiler contradiction",
        profileSpoilerLevel: "MINOR",
      },
    ],
  };

  const projected = projectFilmModule(charactersModule, "NONE");
  assert.ok(projected && projected.kind === "characters");
  assert.equal(projected.characters.length, 1);
  assert.equal(projected.characters[0]?.id, "safe");
  assert.equal(projected.characters[0]?.believes, undefined);
  assert.equal(projected.characters[0]?.selfDeception, undefined);
});

test("homepage omits optional sections when NONE projection leaves them with no usable content", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "homepage-projection-test",
      title: "Homepage Projection Test",
      year: 2026,
      director: "Fixture",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Fixture",
      thesisQuestion: "Can optional slices disappear cleanly?",
      status: "published",
    },
    modules: [
      {
        id: "story",
        kind: "story",
        heading: "Story",
        spoilerLevel: "NONE",
        summary: "Safe story",
        beats: [{ id: "beat", label: "Premise", summary: "Safe beat", spoilerLevel: "NONE" }],
      },
      {
        id: "characters",
        kind: "characters",
        heading: "Characters",
        spoilerLevel: "NONE",
        characters: [{
          id: "character-a",
          name: "Character A",
          wants: "Truth",
          fears: "Loss",
          contradiction: "Protective but controlling",
        }],
      },
      {
        id: "relationship",
        kind: "relationship",
        heading: "Relationship",
        spoilerLevel: "NONE",
        label: "A / B",
        summary: "Safe relationship summary",
        events: [{
          id: "rel-event",
          label: "Opening",
          change: "Trust is provisional.",
          tone: "trust",
          spoilerLevel: "NONE",
        }],
      },
      {
        id: "family",
        kind: "family-youth",
        heading: "Family",
        spoilerLevel: "NONE",
        summary: "A wrapper summary that is not rendered by the homepage read model.",
        observations: [{
          id: "family-hidden",
          domain: "AUTHORITY",
          subject: "Authority",
          claim: "Protected observation",
          confidence: "MEDIUM",
          spoilerLevel: "MINOR",
        }],
      },
      {
        id: "meaning",
        kind: "meaning",
        heading: "Meaning",
        spoilerLevel: "NONE",
        theme: "Truth",
        question: "What does truth cost?",
        apparentClaim: "Truth matters.",
        counterevidence: "Truth can hurt.",
        confidence: "MEDIUM",
      },
      {
        id: "permission",
        kind: "permission",
        heading: "Permission",
        spoilerLevel: "NONE",
        assessments: [{
          id: "permission-safe",
          subject: "Deception",
          state: "QUESTIONED",
          rationale: "It carries relational cost.",
          spoilerLevel: "NONE",
        }],
      },
      {
        id: "craft",
        kind: "craft",
        heading: "Craft",
        spoilerLevel: "NONE",
        observations: [{
          id: "craft-safe",
          mechanism: "CAMERA_DISTANCE",
          observation: "Close framing",
          interpretiveEffect: "Maintains empathy.",
          confidence: "MEDIUM",
          spoilerLevel: "NONE",
        }],
      },
      {
        id: "decision",
        kind: "decision",
        heading: "Decision",
        spoilerLevel: "NONE",
        prompt: "Reveal the truth?",
        options: [{
          id: "option-hidden",
          label: "Reveal",
          availableAtDecisionTime: true,
          spoilerLevel: "MINOR",
        }],
        facts: [{
          id: "fact-hidden",
          text: "Protected fact",
          knowledgeState: "KNOWN_TO_CHARACTER",
          spoilerLevel: "MINOR",
        }],
        pressures: [{
          id: "pressure-hidden",
          kind: "EMOTIONAL",
          summary: "Protected pressure",
          spoilerLevel: "MINOR",
        }],
        dutiesOrGoods: [{
          id: "duty-hidden",
          label: "Truthfulness",
          spoilerLevel: "MINOR",
        }],
      },
    ],
  };

  const homepage = projectHomepage(filmPackage);
  assert.equal(homepage.familyYouth, null);
  assert.equal(homepage.decision, null);
});

test("visual asset paths stay app-rooted and protocol-relative paths are rejected", () => {
  const errors = validateVisualAssetManifest({
    schemaVersion: 1,
    id: "visual-test",
    role: "hero",
    title: "Visual test",
    alt: "Fixture visual",
    aspectRatio: 2,
    focalPoint: { x: 0.5, y: 0.5 },
    provenance: { sourceKind: "fixture" },
    variants: [
      {
        id: "lite",
        purpose: "display",
        src: "/assets/lite.webp",
        format: "webp",
        width: 1200,
        height: 600,
      },
      {
        id: "bad",
        purpose: "gpu-texture",
        src: "//cdn.example.com/hero.webp",
        format: "webp",
        width: 1200,
        height: 600,
        minTier: "HIGH",
      },
    ],
  });

  assert.ok(errors.some((error) => error.includes("bad") && error.includes("app-root")));
});

test("generated visual assets require reproducible provenance metadata", () => {
  const baseManifest = {
    schemaVersion: 1 as const,
    id: "generated-visual-test",
    role: "hero" as const,
    title: "Generated visual test",
    alt: "Generated fixture visual",
    aspectRatio: 2,
    focalPoint: { x: 0.5, y: 0.5 },
    variants: [{
      id: "display",
      purpose: "display" as const,
      src: "/assets/generated.webp",
      format: "webp" as const,
      width: 1200,
      height: 600,
    }],
  };

  const missing = validateVisualAssetManifest({
    ...baseManifest,
    provenance: { sourceKind: "generated" },
  });
  assert.ok(missing.includes("Generated assets require provenance.generator."));
  assert.ok(missing.includes("Generated assets require provenance.promptVersion."));
  assert.ok(missing.includes("Generated assets require provenance.createdAt."));

  const invalidDate = validateVisualAssetManifest({
    ...baseManifest,
    provenance: {
      sourceKind: "generated",
      generator: "Test generator",
      promptVersion: "test-v1",
      createdAt: "2026-02-30",
    },
  });
  assert.ok(invalidDate.includes("provenance.createdAt must be a real YYYY-MM-DD calendar date."));

  const valid = validateVisualAssetManifest({
    ...baseManifest,
    provenance: {
      sourceKind: "generated",
      generator: "Test generator",
      promptVersion: "test-v1",
      createdAt: "2026-09-14",
    },
  });
  assert.deepEqual(valid, []);
});

test("experience quality selection is deterministic across fallback scenarios", () => {
  assert.equal(selectInitialTier({
    backend: "none",
    dpr: 1,
    viewportWidth: 1440,
    hardwareConcurrency: 16,
    reducedMotion: false,
    forcedColors: false,
  }), "LITE");

  assert.equal(selectInitialTier({
    backend: "webgl2",
    dpr: 1,
    viewportWidth: 1440,
    hardwareConcurrency: 8,
    reducedMotion: false,
    forcedColors: false,
  }), "MEDIUM");

  assert.equal(selectInitialTier({
    backend: "webgl2",
    dpr: 3,
    viewportWidth: 390,
    hardwareConcurrency: 8,
    reducedMotion: false,
    forcedColors: false,
  }), "LITE");

  assert.equal(selectInitialTier({
    backend: "webgpu",
    dpr: 2,
    viewportWidth: 1440,
    hardwareConcurrency: 12,
    reducedMotion: false,
    forcedColors: false,
  }), "ULTRA");

  assert.equal(selectInitialTier({
    backend: "webgpu",
    dpr: 2,
    viewportWidth: 1440,
    hardwareConcurrency: 12,
    reducedMotion: true,
    forcedColors: false,
  }), "HIGH");

  assert.equal(selectInitialTier({
    backend: "webgpu",
    dpr: 3,
    viewportWidth: 390,
    hardwareConcurrency: 12,
    reducedMotion: false,
    forcedColors: false,
  }), "MEDIUM");

  assert.equal(selectInitialTier({
    backend: "webgpu",
    dpr: 1,
    viewportWidth: 1440,
    hardwareConcurrency: 12,
    reducedMotion: false,
    forcedColors: true,
  }), "LITE");
});

test("quality downgrade helpers never raise an already-lower tier", () => {
  assert.equal(downgradeTier("ULTRA"), "HIGH");
  assert.equal(downgradeTier("HIGH"), "MEDIUM");
  assert.equal(downgradeTier("MEDIUM"), "LITE");
  assert.equal(downgradeTier("LITE"), "LITE");
  assert.equal(lowerOfTier("MEDIUM", "ULTRA"), "MEDIUM");
  assert.equal(lowerOfTier("ULTRA", "MEDIUM"), "MEDIUM");
});

test("spoiler helpers normalize URL state and preserve monotonic reveal permissions", () => {
  assert.equal(parseSpoilerLevel("minor"), "MINOR");
  assert.equal(parseSpoilerLevel(["ENDING", "FULL"]), "ENDING");
  assert.equal(parseSpoilerLevel("not-a-level"), "NONE");
  assert.equal(canRevealSpoiler("NONE", "MINOR"), false);
  assert.equal(canRevealSpoiler("FULL", "ENDING"), true);
  for (const level of ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"] as const) {
    const suffix = level === "NONE" ? "" : `?spoilers=${level.toLowerCase()}`;
    assert.equal(withSpoilerQuery("/films/example", level), `/films/example${suffix}`);
    const scoped = withSpoilerQuery("/films/example?lang=ru&spoilers=full&spoilers=ending#anchor", level);
    const parsed = new URL(scoped, "https://example.test");
    assert.equal(parsed.searchParams.get("lang"), "ru");
    assert.deepEqual(parsed.searchParams.getAll("spoilers"), level === "NONE" ? [] : [level.toLowerCase()]);
    assert.equal(parsed.hash, "#anchor");
    assert.equal(parseSpoilerLevel(parsed.searchParams.getAll("spoilers")), level);
  }
  const scoped = [
    { id: "safe", spoilerLevel: "NONE" },
    { id: "minor", spoilerLevel: "MINOR" },
    { id: "ending", spoilerLevel: "ENDING" },
  ] as const;
  assert.deepEqual(
    filterBySpoilerLevel(scoped, "MINOR").map((item) => item.id),
    ["safe", "minor"],
  );
  assert.deepEqual(filterBySpoilerLevel(scoped, "NONE").map((item) => item.id), ["safe"]);
});

test("provenance verification and review dates require valid calendar dates", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "date-integrity",
      title: "Date Integrity",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "published",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-02-30",
      },
    },
    evidence: [],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "v1",
      editorialRevision: "r1",
      analyzedEdition: "Edition",
      lastReviewedAt: "not-a-date",
      sources: [{
        id: "film-master",
        label: "Film edition",
        kind: "film-edition",
      }],
    }],
  };

  const invalidErrors = validateFilmPackage(filmPackage);
  assert.ok(invalidErrors.includes(
    "film: LOCKED edition verifiedAt must use a valid YYYY-MM-DD calendar date.",
  ));
  assert.ok(invalidErrors.includes(
    "sources: lastReviewedAt must use a valid YYYY-MM-DD calendar date.",
  ));

  if (filmPackage.ingest?.edition.state !== "LOCKED") {
    throw new Error("date regression fixture must use a locked edition");
  }
  filmPackage.ingest.edition.verifiedAt = "2024-02-29";
  const sourcesModule = filmPackage.modules[0];
  if (sourcesModule.kind !== "sources-method") {
    throw new Error("date regression fixture must use a sources-method module");
  }
  sourcesModule.lastReviewedAt = "2024-02-29";

  const validDateErrors = validateFilmPackage(filmPackage);
  assert.ok(!validDateErrors.some((error) => error.includes("verifiedAt must use")));
  assert.ok(!validDateErrors.some((error) => error.includes("lastReviewedAt must use")));
});

test("published character profiles require canonical evidence support", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "published-character-support",
      title: "Published Character Support",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "published",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "source-1",
        editionIdentity: "Regression test editorial master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "00:00:00 starts at first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-1",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 160,
      shortLabel: "Verified scene",
      spoilerLevel: "NONE",
      verificationState: "VERIFIED",
    }],
    evidence: [{
      id: "evidence-1",
      label: "Evidence",
      observation: "Observed behavior",
      sceneId: "scene-1",
      timestampSeconds: 120,
      sourceIds: ["source-1"],
      spoilerLevel: "NONE",
    }],
    modules: [
      {
        id: "characters",
        kind: "characters",
        heading: "Characters",
        spoilerLevel: "NONE",
        characters: [{
          id: "character-a",
          name: "Character A",
          wants: "Control",
          fears: "Loss",
          contradiction: "Protective and controlling",
        }],
      },
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "v1",
        editorialRevision: "r1",
        analyzedEdition: "Edition",
        lastReviewedAt: "2026-09-10",
        sources: [{
          id: "source-1",
          label: "Film edition",
          kind: "film-edition",
        }],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.some((error) =>
    error.includes("characters/character-a/profile") &&
    error.includes("real-film interpretive claims require canonical evidence support")
  ));
});

test("character profile and interpretation support obey independent spoiler ceilings", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "character-support-split",
      title: "Character Support Split",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-safe",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 180,
      shortLabel: "Safe scene",
      spoilerLevel: "NONE",
      verificationState: "VERIFIED",
    }],
    evidence: [
      {
        id: "evidence-none",
        label: "Safe evidence",
        observation: "Safe observation",
        sceneId: "scene-safe",
        timestampSeconds: 110,
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
      {
        id: "evidence-major",
        label: "Protected evidence",
        observation: "Protected observation",
        sceneId: "scene-safe",
        timestampSeconds: 120,
        sourceIds: ["film-master"],
        spoilerLevel: "MAJOR",
      },
    ],
    modules: [
      {
        id: "characters",
        kind: "characters",
        heading: "Characters",
        spoilerLevel: "NONE",
        characters: [{
          id: "character-a",
          name: "Character A",
          wants: "Truth",
          fears: "Loss",
          contradiction: "Protective but controlling",
          profileSpoilerLevel: "NONE",
          interpretiveSpoilerLevel: "MAJOR",
          believes: "A protected interpretation",
          profileSupport: { evidenceIds: ["evidence-major"] },
          interpretiveSupport: { evidenceIds: ["evidence-major"] },
        }, {
          id: "character-b",
          name: "Character B",
          wants: "Truth",
          fears: "Loss",
          contradiction: "Contradiction",
          profileSpoilerLevel: "MAJOR",
          interpretiveSpoilerLevel: "NONE",
          profileSupport: { evidenceIds: ["evidence-none"] },
        }],
      },
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "draft",
        editorialRevision: "draft",
        analyzedEdition: "Locked master",
        sources: [{
          id: "film-master",
          label: "Locked master",
          kind: "film-edition",
        }],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes(
    'characters/character-a/profile: support evidence "evidence-major" spoiler level "MAJOR" exceeds claim level "NONE".'
  ));
  assert.equal(errors.some((error) => error.startsWith("characters/character-a/interpretation: support evidence")), false);
  assert.ok(errors.includes(
    'characters/character-b: interpretiveSpoilerLevel "NONE" cannot be lower than profile level "MAJOR".'
  ));
});

test("published character deep fields require interpretive support separately from profile support", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "published-character-deep-support",
      title: "Published Character Deep Support",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "published",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-1",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 160,
      shortLabel: "Verified scene",
      spoilerLevel: "NONE",
      verificationState: "VERIFIED",
    }],
    evidence: [{
      id: "evidence-1",
      label: "Evidence",
      observation: "Observed behavior",
      sceneId: "scene-1",
      timestampSeconds: 120,
      sourceIds: ["film-master"],
      spoilerLevel: "NONE",
    }],
    modules: [{
      id: "characters",
      kind: "characters",
      heading: "Characters",
      spoilerLevel: "NONE",
      characters: [{
        id: "character-a",
        name: "Character A",
        wants: "Truth",
        fears: "Loss",
        contradiction: "Contradiction",
        believes: "Deep interpretation",
        profileSupport: { evidenceIds: ["evidence-1"] },
      }],
    }, {
      id: "final",
      kind: "final-synthesis",
      heading: "Final",
      spoilerLevel: "NONE",
      thesis: "Thesis",
      verdict: "Verdict",
      qualifications: [],
      confidence: "HIGH",
      facets: [
        { key: "CRAFT", label: "Craft", value: "Value" },
        { key: "MORAL_CLARITY", label: "Moral clarity", value: "Value" },
        { key: "DEPICTED_EVIL", label: "Depicted evil", value: "Value" },
        { key: "ROMANTICIZATION", label: "Romanticization", value: "Value" },
        { key: "DECISION_COMPLEXITY", label: "Decision complexity", value: "Value" },
        { key: "REDEMPTIVE_DIRECTION", label: "Redemptive direction", value: "Value" },
      ],
      support: { evidenceIds: ["evidence-1"] },
    }, {
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "v1",
      editorialRevision: "r1",
      analyzedEdition: "Locked master",
      lastReviewedAt: "2026-09-11",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.some((error) =>
    error.includes("characters/character-a/interpretation") &&
    error.includes("real-film interpretive claims require canonical evidence support")
  ));
});

test("LOCKED real-film Story summary and beats require canonical evidence support", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "story-evidence-support",
      title: "Story Evidence Support",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    modules: [{
      id: "story",
      kind: "story",
      heading: "Story",
      spoilerLevel: "NONE",
      summary: "Unsupported story synthesis.",
      beats: [{
        id: "beat-1",
        label: "Beat",
        summary: "Unsupported plot beat.",
        spoilerLevel: "NONE",
      }],
    }, {
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked master",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes(
    "story/summary: real-film interpretive claims require canonical evidence support."
  ));
  assert.ok(errors.includes(
    "story/beat-1: real-film interpretive claims require canonical evidence support."
  ));
});

test("LOCKED real-film Story module requires at least one plot beat", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "story-empty",
      title: "Story Empty",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    modules: [{
      id: "story",
      kind: "story",
      heading: "Story",
      spoilerLevel: "NONE",
      summary: "Summary",
      summarySupport: { evidenceIds: ["missing"] },
      beats: [],
    }, {
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked master",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("story: real-film story module requires at least one plot beat."));
});

test("LOCKED real-film Decision context records require canonical support", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "decision-evidence-support",
      title: "Decision Evidence Support",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-1",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 180,
      shortLabel: "Decision scene",
      spoilerLevel: "NONE",
      verificationState: "VERIFIED",
    }],
    evidence: [
      {
        id: "evidence-none",
        label: "Safe decision evidence",
        observation: "Safe observation",
        sceneId: "scene-1",
        timestampSeconds: 110,
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
      {
        id: "evidence-minor",
        label: "Protected decision evidence",
        observation: "Protected observation",
        sceneId: "scene-1",
        timestampSeconds: 120,
        sourceIds: ["film-master"],
        spoilerLevel: "MINOR",
      },
    ],
    modules: [
      {
        id: "decision",
        kind: "decision",
        heading: "Decision",
        spoilerLevel: "NONE",
        prompt: "What could the character reasonably choose?",
        options: [{
          id: "option-supported",
          label: "Supported option",
          availableAtDecisionTime: true,
          support: { evidenceIds: ["evidence-none"] },
          spoilerLevel: "NONE",
        }, {
          id: "option-downgrade",
          label: "Spoiler-downgraded option",
          availableAtDecisionTime: true,
          support: { evidenceIds: ["evidence-minor"] },
          spoilerLevel: "NONE",
        }],
        facts: [{
          id: "fact-unsupported",
          text: "Unsupported knowledge claim",
          knowledgeState: "KNOWN_TO_CHARACTER",
          spoilerLevel: "NONE",
        }],
        pressures: [{
          id: "pressure-unsupported",
          kind: "EMOTIONAL",
          summary: "Unsupported pressure claim",
          spoilerLevel: "NONE",
        }],
        dutiesOrGoods: [{
          id: "duty-unsupported",
          label: "Unsupported duty/good claim",
          spoilerLevel: "NONE",
        }],
      },
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "draft",
        editorialRevision: "draft",
        analyzedEdition: "Locked master",
        sources: [{
          id: "film-master",
          label: "Locked master",
          kind: "film-edition",
        }],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes(
    'decision/option/option-downgrade: support evidence "evidence-minor" spoiler level "MINOR" exceeds claim level "NONE".'
  ));
  assert.ok(errors.includes(
    "decision/fact/fact-unsupported: real-film interpretive claims require canonical evidence support."
  ));
  assert.ok(errors.includes(
    "decision/pressure/pressure-unsupported: real-film interpretive claims require canonical evidence support."
  ));
  assert.ok(errors.includes(
    "decision/duty/duty-unsupported: real-film interpretive claims require canonical evidence support."
  ));
  assert.equal(errors.some((error) => error.startsWith("decision/option/option-supported:")), false);
});

test("decision modules disappear when the current spoiler level removes every usable nested item", () => {
  const projected = projectFilmModule({
    id: "decision-empty-at-none",
    kind: "decision",
    heading: "Decision",
    spoilerLevel: "NONE",
    prompt: "A spoiler-safe framing question",
    options: [{
      id: "option",
      label: "Protected option",
      availableAtDecisionTime: true,
      spoilerLevel: "MINOR",
    }],
    facts: [{
      id: "fact",
      text: "Protected fact",
      knowledgeState: "KNOWN_TO_CHARACTER",
      spoilerLevel: "MINOR",
    }],
    pressures: [{
      id: "pressure",
      kind: "EMOTIONAL",
      summary: "Protected pressure",
      spoilerLevel: "MINOR",
    }],
    dutiesOrGoods: [{
      id: "duty",
      label: "Protected duty",
      spoilerLevel: "MINOR",
    }],
  }, "NONE");

  assert.equal(projected, null);
});


test("real-film drafts require methodology revision and analyzed-edition metadata", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "source-metadata-required",
      title: "Source Metadata Required",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "TARGET_ONLY",
        sourceId: "film-master",
        note: "Target selected.",
      },
    },
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "",
      editorialRevision: "",
      analyzedEdition: "",
      sources: [{
        id: "film-master",
        label: "Target master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("sources: methodologyVersion is required for real-film analysis."));
  assert.ok(errors.includes("sources: editorialRevision is required for real-film analysis."));
  assert.ok(errors.includes("sources: analyzedEdition is required for real-film analysis."));
});

test("real-film drafts require machine-readable edition ingest state", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "real-draft-without-ingest",
      title: "Real Draft",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Target only",
      sources: [{
        id: "film-master",
        label: "Target master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("film: real-film package requires ingest.edition metadata."));
});

test("TARGET_ONLY real-film edition blocks canonical evidence", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "target-only-draft",
      title: "Target Only Draft",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "TARGET_ONLY",
        sourceId: "film-master",
        note: "Target selected; exact master not acquired.",
      },
    },
    evidence: [{
      id: "premature-evidence",
      label: "Premature evidence",
      observation: "This must not be accepted before the exact master is locked.",
      sourceIds: ["film-master"],
      spoilerLevel: "NONE",
    }],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Target only",
      sources: [{
        id: "film-master",
        label: "Target master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("film: canonical evidence requires a LOCKED edition, not TARGET_ONLY."));
});

function buildResearchTierPackage(): FilmPackage {
  return {
    schemaVersion: 1,
    film: {
      slug: "research-tier-draft",
      title: "Research Tier Draft",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "TARGET_ONLY",
        sourceId: "film-master",
        note: "Target selected; exact master not acquired.",
      },
    },
    research: {
      state: "SECONDARY_SOURCES",
      note: "Assembled from secondary sources while the master is not locked.",
      assembledAt: "2026-09-12",
    },
    scenes: [{
      id: "research-scene",
      sequenceIndex: 1,
      shortLabel: "Opening",
      startTimestampSeconds: 10,
      endTimestampSeconds: 120,
      verificationState: "DRAFT",
      spoilerLevel: "NONE",
    }],
    evidence: [{
      id: "research-evidence",
      label: "Secondary evidence",
      observation: "Documented by a published reference, not by the un-locked master.",
      sceneId: "research-scene",
      timestampSeconds: 30,
      sourceIds: ["reference-source"],
      spoilerLevel: "NONE",
    }],
    modules: [
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "research-draft",
        editorialRevision: "research-1",
        analyzedEdition: "Target only; research tier.",
        sources: [
          { id: "film-master", label: "Target master", kind: "film-edition" },
          { id: "reference-source", label: "Published reference", kind: "reference", researchRole: "professional-reference" },
        ],
      },
      {
        id: "story",
        kind: "story",
        heading: "Story",
        spoilerLevel: "NONE",
        summary: "A summary assembled from secondary sources.",
        summarySupport: { evidenceIds: ["research-evidence"] },
        beats: [{
          id: "beat",
          label: "Opening beat",
          summary: "Opening beat documented by the reference.",
          spoilerLevel: "NONE",
          support: { evidenceIds: ["research-evidence"] },
        }],
      },
    ],
  };
}

test("SECONDARY_SOURCES research tier admits draft scenes, secondary evidence and analysis modules", () => {
  const errors = validateFilmPackage(buildResearchTierPackage());
  assert.deepEqual(errors, []);
});

test("MASTER_IDENTIFIED keeps the research tier fail-closed while recording measured master identity", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.ingest = {
    edition: {
      state: "MASTER_IDENTIFIED",
      sourceId: "film-master",
      editionIdentity: "Exact file-based viewing master",
      measuredRuntimeSeconds: 6000,
      timestampConvention: "Matroska PTS from 00:00:00.000",
      identifiedAt: "2026-09-15",
      note: "Master measured; canonical evidence re-verification still in progress.",
      frameRate: "24000/1001",
      audioTrack: "English Original",
      subtitleTrack: "Embedded English SubRip",
      masterDigest: "sha256:test-master",
    },
  };

  const errors = validateFilmPackage(filmPackage);
  assert.deepEqual(errors, []);
});

test("MASTER_IDENTIFIED requires complete measured identity metadata", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.ingest = {
    edition: {
      state: "MASTER_IDENTIFIED",
      sourceId: "film-master",
      editionIdentity: "   ",
      measuredRuntimeSeconds: 0,
      timestampConvention: "",
      identifiedAt: "2026-13-99",
      note: "",
    },
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("film: MASTER_IDENTIFIED edition requires editionIdentity."));
  assert.ok(errors.includes("film: MASTER_IDENTIFIED edition requires positive measuredRuntimeSeconds."));
  assert.ok(errors.includes("film: MASTER_IDENTIFIED edition requires timestampConvention."));
  assert.ok(errors.includes("film: MASTER_IDENTIFIED edition state requires a note."));
  assert.ok(errors.includes("film: MASTER_IDENTIFIED edition identifiedAt must use a valid YYYY-MM-DD calendar date."));
});

test("MASTER_IDENTIFIED measured runtime constrains research scene and evidence timestamps", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.ingest = {
    edition: {
      state: "MASTER_IDENTIFIED",
      sourceId: "film-master",
      editionIdentity: "Exact file-based viewing master",
      measuredRuntimeSeconds: 100,
      timestampConvention: "Matroska PTS from 00:00:00.000",
      identifiedAt: "2026-09-15",
      note: "Measured master under re-verification.",
    },
  };
  filmPackage.scenes = [{
    id: "research-scene",
    sequenceIndex: 1,
    shortLabel: "Opening",
    startTimestampSeconds: 10,
    verificationState: "DRAFT",
    spoilerLevel: "NONE",
  }];
  filmPackage.evidence = [{
    id: "research-evidence",
    label: "Secondary evidence",
    observation: "Timestamp deliberately outside measured runtime.",
    sceneId: "research-scene",
    timestampSeconds: 101,
    sourceIds: ["reference-source"],
    spoilerLevel: "NONE",
  }];

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("evidence/research-evidence: timestampSeconds must be inside the measured edition runtime."));
});

test("MASTER_IDENTIFIED still blocks canonical evidence outside the research tier", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.research = undefined;
  filmPackage.ingest = {
    edition: {
      state: "MASTER_IDENTIFIED",
      sourceId: "film-master",
      editionIdentity: "Exact file-based viewing master",
      measuredRuntimeSeconds: 6000,
      timestampConvention: "Matroska PTS from 00:00:00.000",
      identifiedAt: "2026-09-15",
      note: "Master measured; canonical promotion not complete.",
    },
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("film: canonical evidence requires a LOCKED edition, not MASTER_IDENTIFIED."));
  assert.ok(errors.includes("film: canonical scene registry requires a LOCKED edition, not MASTER_IDENTIFIED."));
});

test("research tier cannot stay in place once the package is published", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.film.status = "published";
  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("research: a published package cannot remain in the SECONDARY_SOURCES research tier."));
});

test("research tier is rejected once the edition is LOCKED", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.ingest = {
    edition: {
      state: "LOCKED",
      sourceId: "film-master",
      editionIdentity: "Edition identity",
      measuredRuntimeSeconds: 6000,
      timestampConvention: "start-of-first-frame",
      verifiedAt: "2026-09-12",
    },
  };
  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("research: the SECONDARY_SOURCES tier is only valid before the edition is LOCKED."));
});

test("research-tier scenes must stay DRAFT until the master is locked", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.scenes = [{
    id: "research-scene",
    sequenceIndex: 1,
    shortLabel: "Opening",
    startTimestampSeconds: 10,
    endTimestampSeconds: 120,
    verificationState: "VERIFIED",
    spoilerLevel: "NONE",
  }];
  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("scene/research-scene: research-tier scenes must stay DRAFT until the viewing master is LOCKED."));
});

test("research-tier evidence must not cite the active pre-lock film-edition source", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.evidence = [{
    id: "research-evidence",
    label: "Secondary evidence",
    observation: "Falsely anchored to the un-locked master.",
    sceneId: "research-scene",
    timestampSeconds: 30,
    sourceIds: ["film-master"],
    spoilerLevel: "NONE",
  }];
  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.some((error) => error.includes("research-tier evidence must not cite the active pre-lock film-edition source \"film-master\".")));
});

test("research-tier evidence rejects any film-edition source before master lock", () => {
  const filmPackage = buildResearchTierPackage();
  const sourcesModule = filmPackage.modules.find((module) => module.kind === "sources-method");
  assert.ok(sourcesModule && sourcesModule.kind === "sources-method");
  sourcesModule.sources.push({
    id: "alternate-film-edition",
    label: "Another release that has not been locked",
    kind: "film-edition",
  });
  filmPackage.evidence = [{
    id: "research-evidence",
    label: "Invalid edition-backed research evidence",
    observation: "This must not be treated as secondary-source evidence.",
    sceneId: "research-scene",
    timestampSeconds: 30,
    sourceIds: ["alternate-film-edition"],
    spoilerLevel: "NONE",
  }];
  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes(
    'evidence/research-evidence: research-tier evidence must not cite film-edition source "alternate-film-edition" before the viewing master is LOCKED.',
  ));
});

test("research-tier evidence requires secondary source references", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.evidence = [{
    id: "research-evidence",
    label: "Secondary evidence",
    observation: "No sources cited.",
    sceneId: "research-scene",
    timestampSeconds: 30,
    spoilerLevel: "NONE",
  }];
  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("evidence/research-evidence: research-tier evidence requires at least one secondary source reference."));
});

test("SECONDARY_SOURCES references require an explicit research role", () => {
  const filmPackage = buildResearchTierPackage();
  const sourcesModule = filmPackage.modules.find((module) => module.kind === "sources-method");
  assert.ok(sourcesModule && sourcesModule.kind === "sources-method");
  const reference = sourcesModule.sources.find((source) => source.id === "reference-source");
  assert.ok(reference);
  delete reference.researchRole;
  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("sources/reference-source: SECONDARY_SOURCES reference requires researchRole."));
});

test("researchRole is rejected on non-reference sources", () => {
  const filmPackage = buildResearchTierPackage();
  const sourcesModule = filmPackage.modules.find((module) => module.kind === "sources-method");
  assert.ok(sourcesModule && sourcesModule.kind === "sources-method");
  const edition = sourcesModule.sources.find((source) => source.id === "film-master");
  assert.ok(edition);
  edition.researchRole = "primary-material";
  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("sources/film-master: researchRole is valid only for reference sources."));
});

test("research tier without a note or valid assembledAt date is rejected", () => {
  const filmPackage = buildResearchTierPackage();
  filmPackage.research = { state: "SECONDARY_SOURCES", note: "   ", assembledAt: "2026-13-99" };
  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("research: SECONDARY_SOURCES tier requires a note."));
  assert.ok(errors.includes("research: assembledAt must use a valid YYYY-MM-DD calendar date."));
});

test("LOCKED real-film evidence must cite the locked film-edition source", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "locked-draft",
      title: "Locked Draft",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Disc / region / file identity",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "00:00:00 starts at first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    evidence: [{
      id: "secondary-only",
      label: "Secondary-only claim",
      observation: "A web source cannot stand in for observation of the locked film.",
      sourceIds: ["secondary-source"],
      spoilerLevel: "NONE",
    }],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked master",
      sources: [
        {
          id: "film-master",
          label: "Locked master",
          kind: "film-edition",
        },
        {
          id: "secondary-source",
          label: "Secondary research",
          kind: "reference",
          href: "https://example.com/research",
        },
      ],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.some((error) =>
    error.includes("evidence/secondary-only") &&
    error.includes('must reference locked film-edition source "film-master"')
  ));
});

test("LOCKED real-film draft interpretive claims require canonical support", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "locked-draft-unsupported-meaning",
      title: "Locked Draft Unsupported Meaning",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    modules: [
      {
        id: "meaning",
        kind: "meaning",
        heading: "Meaning",
        spoilerLevel: "NONE",
        theme: "Theme",
        question: "Question?",
        apparentClaim: "An unsupported draft interpretation",
        counterevidence: "None yet",
        confidence: "LOW",
      },
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "draft",
        editorialRevision: "draft",
        analyzedEdition: "Locked master",
        sources: [{
          id: "film-master",
          label: "Locked master",
          kind: "film-edition",
        }],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes(
    "meaning: real-film interpretive claims require canonical evidence support."
  ));
});

test("LOCKED real-film analytical summaries require canonical support", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "unsupported-module-summaries",
      title: "Unsupported Module Summaries",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    modules: [
      {
        id: "relationship",
        kind: "relationship",
        heading: "Relationship",
        spoilerLevel: "NONE",
        label: "A / B",
        summary: "Unsupported relationship synthesis.",
        events: [],
      },
      {
        id: "family",
        kind: "family-youth",
        heading: "Family",
        spoilerLevel: "NONE",
        summary: "Unsupported family/social-formation synthesis.",
        observations: [],
      },
      {
        id: "moral",
        kind: "moral-analysis",
        heading: "Moral",
        spoilerLevel: "NONE",
        summary: "Unsupported moral synthesis.",
        events: [],
      },
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "draft",
        editorialRevision: "draft",
        analyzedEdition: "Locked master",
        sources: [{
          id: "film-master",
          label: "Locked master",
          kind: "film-edition",
        }],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes(
    "relationship/summary: real-film interpretive claims require canonical evidence support."
  ));
  assert.ok(errors.includes(
    "family/summary: real-film interpretive claims require canonical evidence support."
  ));
  assert.ok(errors.includes(
    "moral/summary: real-film interpretive claims require canonical evidence support."
  ));
});

test("LOCKED real-film draft evidence requires verified scene and numeric timestamp locators", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "locked-draft-unlocated-evidence",
      title: "Locked Draft Unlocated Evidence",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    evidence: [{
      id: "unlocated",
      label: "Unlocated",
      observation: "Canonical real-film evidence must be reproducibly locatable even before publication.",
      sourceIds: ["film-master"],
      spoilerLevel: "NONE",
    }],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked master",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("evidence/unlocated: real-film evidence requires a canonical sceneId."));
  assert.ok(errors.includes("evidence/unlocated: real-film evidence requires timestampSeconds."));
});

test("LOCKED edition source must resolve to a film-edition source", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "wrong-lock-source-kind",
      title: "Wrong Lock Source Kind",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "metadata-page",
        editionIdentity: "Not actually a viewing master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "00:00:00",
        verifiedAt: "2026-09-11",
      },
    },
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Bad lock",
      sources: [{
        id: "metadata-page",
        label: "Metadata page",
        kind: "reference",
        href: "https://example.com/metadata",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes('film: ingest edition source "metadata-page" must have kind "film-edition".'));
});


test("TARGET_ONLY real-film edition blocks canonical scene registry", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "target-only-scenes",
      title: "Target Only Scenes",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "TARGET_ONLY",
        sourceId: "film-master",
        note: "Exact master is not locked.",
      },
    },
    scenes: [{
      id: "scene-1",
      sequenceIndex: 0,
      startTimestampSeconds: 0,
      endTimestampSeconds: 60,
      shortLabel: "Premature scene",
      spoilerLevel: "NONE",
      verificationState: "DRAFT",
    }],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Target only",
      sources: [{
        id: "film-master",
        label: "Target master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("film: canonical scene registry requires a LOCKED edition, not TARGET_ONLY."));
});

test("TARGET_ONLY real-film packages reject analytical modules before master lock", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "target-only-analysis",
      title: "Target Only Analysis",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "TARGET_ONLY",
        sourceId: "film-master",
        note: "Target selected; exact master not acquired.",
      },
    },
    modules: [
      {
        id: "premature-meaning",
        kind: "meaning",
        heading: "Premature meaning",
        spoilerLevel: "NONE",
        theme: "Speculative theme",
        question: "Question?",
        apparentClaim: "A claim written before viewing the locked film.",
        counterevidence: "None verified.",
        confidence: "LOW",
      },
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "draft",
        editorialRevision: "draft",
        analyzedEdition: "Target only",
        sources: [{
          id: "film-master",
          label: "Target master",
          kind: "film-edition",
        }],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes(
    "module/premature-meaning: TARGET_ONLY real-film packages may contain only sources-method modules until the viewing master is LOCKED."
  ));
});

test("scene registry validates ids, sequence indexes and verified time ranges", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "bad-scenes",
      title: "Bad Scenes",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [
      {
        id: "scene-1",
        sequenceIndex: 0,
        startTimestampSeconds: 10,
        shortLabel: "Verified without end",
        spoilerLevel: "NONE",
        verificationState: "VERIFIED",
      },
      {
        id: "scene-1",
        sequenceIndex: 0,
        startTimestampSeconds: 6100,
        endTimestampSeconds: 6200,
        shortLabel: "Outside runtime",
        spoilerLevel: "MINOR",
        verificationState: "DRAFT",
      },
    ],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes('scenes: duplicate scene id "scene-1".'));
  assert.ok(errors.includes('scenes: duplicate sequence index "0".'));
  assert.ok(errors.includes("scene/scene-1: VERIFIED scene requires endTimestampSeconds."));
  assert.ok(errors.includes("scene/scene-1: startTimestampSeconds must be inside the measured edition runtime."));
  assert.ok(errors.includes("scene/scene-1: endTimestampSeconds exceeds the measured edition runtime."));
});

test("real-film evidence scene references must resolve to verified canonical scenes", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "scene-evidence-links",
      title: "Scene Evidence Links",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-draft",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 160,
      shortLabel: "Draft scene",
      spoilerLevel: "NONE",
      verificationState: "DRAFT",
    }],
    evidence: [
      {
        id: "unknown-scene",
        label: "Unknown scene",
        observation: "Unknown scene reference.",
        sceneId: "scene-missing",
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
      {
        id: "draft-scene",
        label: "Draft scene",
        observation: "Draft scene reference.",
        sceneId: "scene-draft",
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
    ],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes('evidence/unknown-scene: unknown scene id "scene-missing".'));
  assert.ok(errors.includes('evidence/draft-scene: canonical evidence cannot reference unverified scene "scene-draft".'));
});

test("real-film evidence timestampSeconds must fall inside its verified scene", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "scene-time-range",
      title: "Scene Time Range",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-verified",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 160,
      shortLabel: "Verified scene",
      spoilerLevel: "NONE",
      verificationState: "VERIFIED",
    }],
    evidence: [
      {
        id: "before",
        label: "Before scene",
        observation: "Timestamp is before scene.",
        sceneId: "scene-verified",
        timestampSeconds: 99,
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
      {
        id: "after",
        label: "After scene",
        observation: "Timestamp is after scene.",
        sceneId: "scene-verified",
        timestampSeconds: 161,
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
      {
        id: "legacy",
        label: "Legacy locator",
        observation: "Real-film evidence must not use free-form timestamp text.",
        sceneId: "scene-verified",
        timestamp: "00:02:00",
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
      {
        id: "no-scene",
        label: "No scene",
        observation: "Numeric timestamp without scene container.",
        timestampSeconds: 120,
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
    ],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes('evidence/before: timestampSeconds falls before scene "scene-verified".'));
  assert.ok(errors.includes('evidence/after: timestampSeconds falls at or after scene end "scene-verified".'));
  assert.ok(errors.includes("evidence/legacy: real-film evidence must use timestampSeconds instead of legacy timestamp text."));
  assert.ok(errors.includes("evidence/no-scene: timestampSeconds requires a canonical sceneId."));
});

test("valid locked real-film scene and evidence chain passes scene/time integrity", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "valid-scene-chain",
      title: "Valid Scene Chain",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-verified",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 160,
      shortLabel: "Verified scene",
      spoilerLevel: "NONE",
      verificationState: "VERIFIED",
    }],
    evidence: [{
      id: "valid-evidence",
      label: "Valid evidence",
      observation: "Observed directly in the locked master.",
      sceneId: "scene-verified",
      timestampSeconds: 130,
      sourceIds: ["film-master"],
      spoilerLevel: "NONE",
    }],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.deepEqual(errors, []);
});


test("canonical scene sequence cannot move backward or overlap", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "scene-overlap",
      title: "Scene Overlap",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [
      {
        id: "scene-a",
        sequenceIndex: 0,
        startTimestampSeconds: 100,
        endTimestampSeconds: 180,
        shortLabel: "Scene A",
        spoilerLevel: "NONE",
        verificationState: "VERIFIED",
      },
      {
        id: "scene-b",
        sequenceIndex: 1,
        startTimestampSeconds: 170,
        endTimestampSeconds: 220,
        shortLabel: "Scene B",
        spoilerLevel: "NONE",
        verificationState: "VERIFIED",
      },
      {
        id: "scene-c",
        sequenceIndex: 2,
        startTimestampSeconds: 90,
        endTimestampSeconds: 99,
        shortLabel: "Scene C",
        spoilerLevel: "NONE",
        verificationState: "VERIFIED",
      },
    ],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes('scene/scene-b: scene range overlaps previous scene "scene-a".'));
  assert.ok(errors.includes('scene/scene-c: startTimestampSeconds must not precede earlier sequence scene "scene-b".'));
});

test("scene autopsy anchors cannot point to evidence from another scene", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "cross-scene-autopsy",
      title: "Cross Scene Autopsy",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [
      {
        id: "scene-a",
        sequenceIndex: 0,
        startTimestampSeconds: 100,
        endTimestampSeconds: 160,
        shortLabel: "Scene A",
        spoilerLevel: "NONE",
        verificationState: "VERIFIED",
      },
      {
        id: "scene-b",
        sequenceIndex: 1,
        startTimestampSeconds: 160,
        endTimestampSeconds: 220,
        shortLabel: "Scene B",
        spoilerLevel: "NONE",
        verificationState: "VERIFIED",
      },
    ],
    evidence: [{
      id: "evidence-b",
      label: "Evidence from B",
      observation: "Observed in scene B.",
      sceneId: "scene-b",
      timestampSeconds: 180,
      sourceIds: ["film-master"],
      spoilerLevel: "NONE",
    }],
    modules: [
      {
        id: "autopsy-a",
        kind: "autopsy",
        heading: "Autopsy",
        spoilerLevel: "NONE",
        sceneId: "scene-a",
        sceneLabel: "Scene A",
        act: "Act",
        motive: "Motive",
        knowledge: "Knowledge",
        pressure: "Pressure",
        consequence: "Consequence",
        claim: "Claim",
        anchors: [{
          id: "anchor-b",
          label: "Wrong scene",
          evidenceId: "evidence-b",
          point: { x: 0.5, y: 0.5 },
        }],
      },
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "draft",
        editorialRevision: "draft",
        analyzedEdition: "Locked",
        sources: [{
          id: "film-master",
          label: "Locked master",
          kind: "film-edition",
        }],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes('autopsy-a/anchor-b: anchor evidence must belong to autopsy scene "scene-a".'));
});


test("real-film evidence cannot downgrade the spoiler level of its canonical scene", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "scene-spoiler-downgrade",
      title: "Scene Spoiler Downgrade",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-major",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 160,
      shortLabel: "Major scene",
      spoilerLevel: "MAJOR",
      verificationState: "VERIFIED",
    }],
    evidence: [{
      id: "evidence-none",
      label: "Downgraded evidence",
      observation: "Evidence from a protected scene.",
      sceneId: "scene-major",
      timestampSeconds: 120,
      sourceIds: ["film-master"],
      spoilerLevel: "NONE",
    }],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "draft",
      editorialRevision: "draft",
      analyzedEdition: "Locked",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes(
    'evidence/evidence-none: spoiler level "NONE" cannot be lower than scene "scene-major" level "MAJOR".'
  ));
});

test("scene autopsy cannot downgrade the spoiler level of its canonical scene", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "autopsy-spoiler-downgrade",
      title: "Autopsy Spoiler Downgrade",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-ending",
      sequenceIndex: 0,
      startTimestampSeconds: 5000,
      endTimestampSeconds: 5100,
      shortLabel: "Ending scene",
      spoilerLevel: "ENDING",
      verificationState: "VERIFIED",
    }],
    modules: [
      {
        id: "autopsy-none",
        kind: "autopsy",
        heading: "Autopsy",
        spoilerLevel: "NONE",
        sceneId: "scene-ending",
        sceneLabel: "Ending scene",
        act: "Act",
        motive: "Motive",
        knowledge: "Knowledge",
        pressure: "Pressure",
        consequence: "Consequence",
        claim: "Claim",
      },
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "draft",
        editorialRevision: "draft",
        analyzedEdition: "Locked",
        sources: [{
          id: "film-master",
          label: "Locked master",
          kind: "film-edition",
        }],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes(
    'autopsy-none: spoiler level "NONE" cannot be lower than scene "scene-ending" level "ENDING".'
  ));
});


test("published real-film packages reject draft scenes and unlocated evidence", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "published-scene-location-gate",
      title: "Published Scene Location Gate",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "published",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-draft",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 160,
      shortLabel: "Draft scene",
      spoilerLevel: "NONE",
      verificationState: "DRAFT",
    }],
    evidence: [{
      id: "unlocated-evidence",
      label: "Unlocated evidence",
      observation: "Published film evidence must be reproducibly locatable.",
      sourceIds: ["film-master"],
      spoilerLevel: "NONE",
    }],
    modules: [{
      id: "sources",
      kind: "sources-method",
      heading: "Sources",
      spoilerLevel: "NONE",
      methodologyVersion: "v1",
      editorialRevision: "r1",
      analyzedEdition: "Locked test master",
      lastReviewedAt: "2026-09-11",
      sources: [{
        id: "film-master",
        label: "Locked master",
        kind: "film-edition",
      }],
    }],
  };

  const errors = validateFilmPackage(filmPackage);
  assert.ok(errors.includes("scene/scene-draft: published real-film scenes must be VERIFIED."));
  assert.ok(errors.includes("evidence/unlocated-evidence: real-film evidence requires a canonical sceneId."));
  assert.ok(errors.includes("evidence/unlocated-evidence: real-film evidence requires timestampSeconds."));
});


test("real-film claim support cannot depend on more revealing evidence", () => {
  const filmPackage: FilmPackage = {
    schemaVersion: 1,
    film: {
      slug: "claim-support-spoiler-gate",
      title: "Claim Support Spoiler Gate",
      year: 2026,
      director: "Director",
      runtime: "100 min",
      genre: ["Drama"],
      premise: "Premise",
      thesisQuestion: "Question?",
      status: "draft",
    },
    ingest: {
      edition: {
        state: "LOCKED",
        sourceId: "film-master",
        editionIdentity: "Locked test master",
        measuredRuntimeSeconds: 6000,
        timestampConvention: "Seconds from first film frame",
        verifiedAt: "2026-09-11",
      },
    },
    scenes: [{
      id: "scene-safe",
      sequenceIndex: 0,
      startTimestampSeconds: 100,
      endTimestampSeconds: 180,
      shortLabel: "Safe scene",
      spoilerLevel: "NONE",
      verificationState: "VERIFIED",
    }],
    evidence: [
      {
        id: "evidence-none",
        label: "Safe evidence",
        observation: "Safe observation",
        sceneId: "scene-safe",
        timestampSeconds: 110,
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
      {
        id: "evidence-minor",
        label: "Protected evidence",
        observation: "Protected observation",
        sceneId: "scene-safe",
        timestampSeconds: 120,
        sourceIds: ["film-master"],
        spoilerLevel: "MINOR",
      },
    ],
    modules: [
      {
        id: "meaning-low",
        kind: "meaning",
        heading: "Meaning",
        spoilerLevel: "NONE",
        theme: "Theme",
        question: "Question?",
        apparentClaim: "Low-level claim",
        counterevidence: "Counterevidence",
        confidence: "MEDIUM",
        support: { evidenceIds: ["evidence-minor"] },
      },
      {
        id: "meaning-safe",
        kind: "meaning",
        heading: "Meaning safe",
        spoilerLevel: "MINOR",
        theme: "Theme",
        question: "Question?",
        apparentClaim: "Protected claim",
        counterevidence: "Counterevidence",
        confidence: "MEDIUM",
        support: { evidenceIds: ["evidence-none"] },
      },
      {
        id: "craft",
        kind: "craft",
        heading: "Craft",
        spoilerLevel: "NONE",
        observations: [{
          id: "craft-minor",
          mechanism: "LIGHTING",
          observation: "Protected craft observation",
          interpretiveEffect: "Protected effect",
          confidence: "MEDIUM",
          spoilerLevel: "MINOR",
        }],
        pressureAssessments: [{
          id: "pressure-none",
          kind: "EMPATHY",
          rationale: "Low-level pressure assessment",
          craftObservationIds: ["craft-minor"],
          confidence: "MEDIUM",
          spoilerLevel: "NONE",
        }],
      },
      {
        id: "autopsy-low",
        kind: "autopsy",
        heading: "Autopsy",
        spoilerLevel: "NONE",
        sceneId: "scene-safe",
        sceneLabel: "Safe scene",
        act: "Act",
        motive: "Motive",
        knowledge: "Knowledge",
        pressure: "Pressure",
        consequence: "Consequence",
        claim: "Low-level autopsy claim",
        anchors: [{
          id: "anchor-minor",
          label: "Protected anchor",
          evidenceId: "evidence-minor",
          point: { x: 0.5, y: 0.5 },
        }],
      },
      {
        id: "sources",
        kind: "sources-method",
        heading: "Sources",
        spoilerLevel: "NONE",
        methodologyVersion: "draft",
        editorialRevision: "draft",
        analyzedEdition: "Locked master",
        sources: [{
          id: "film-master",
          label: "Locked master",
          kind: "film-edition",
        }],
      },
    ],
  };

  const errors = validateFilmPackage(filmPackage);

  assert.ok(errors.includes(
    'meaning-low: support evidence "evidence-minor" spoiler level "MINOR" exceeds claim level "NONE".'
  ));
  assert.equal(errors.some((error) => error.startsWith("meaning-safe: support evidence")), false);
  assert.ok(errors.includes(
    'craft/pressure-none: craft observation "craft-minor" spoiler level "MINOR" exceeds assessment level "NONE".'
  ));
  assert.ok(errors.includes(
    'autopsy-low/anchor-minor: anchor evidence "evidence-minor" spoiler level "MINOR" exceeds autopsy level "NONE".'
  ));
});

test("documentation preserves the SECONDARY_SOURCES pre-lock exception", () => {
  const readme = readFileSync("README.md", "utf8");
  const agentRules = readFileSync("AGENTS.md", "utf8");
  const domainModules = readFileSync("docs/26-FILM-DOMAIN-MODULES-V0.md", "utf8");
  const ingestStatus = readFileSync("docs/29-FILM-001-INGEST-STATUS.md", "utf8");

  assert.ok(readme.includes("SECONDARY_SOURCES"));
  assert.ok(readme.includes("MASTER_IDENTIFIED"));
  assert.ok(!readme.includes(
    "`TARGET_ONLY` packages cannot contain analytical modules beyond `sources-method`, canonical scenes or evidence"
  ));
  assert.ok(agentRules.includes("MASTER_IDENTIFIED"));
  assert.ok(agentRules.includes("Research-tier evidence may reference only `DRAFT` scene estimates"));
  assert.ok(domainModules.includes("Outside the explicit `SECONDARY_SOURCES` research tier"));
  assert.ok(ingestStatus.includes(
    "`claim → evidence record → declared secondary source + DRAFT scene estimate`"
  ));
});

test("documentation concrete repository file references resolve", () => {
  const markdownFiles = [
    "README.md",
    "AGENTS.md",
    ...readdirSync("docs")
      .filter((name) => name.endsWith(".md"))
      .map((name) => "docs/" + name),
  ];
  const concreteRepoPath =
    /`((?:src|scripts|tests|docs|\.github)\/[^`\n]+?\.(?:ts|tsx|md|mjs|cjs|js|jsx|json|yml|yaml|css))`/g;
  const missing: string[] = [];

  for (const markdownFile of markdownFiles) {
    const markdown = readFileSync(markdownFile, "utf8");

    for (const match of markdown.matchAll(concreteRepoPath)) {
      const reference = match[1];
      if (reference && !existsSync(reference)) {
        missing.push(markdownFile + ": " + reference);
      }
    }
  }

  assert.deepEqual(missing, []);
});

test("russian pluralization follows the one/few/many rule with the 11-14 exception", () => {
  const cases: Array<[number, string]> = [
    [0, "many"],
    [1, "one"],
    [2, "few"],
    [4, "few"],
    [5, "many"],
    [10, "many"],
    [11, "many"],
    [12, "many"],
    [14, "many"],
    [21, "one"],
    [22, "few"],
    [25, "many"],
    [101, "one"],
    [102, "few"],
    [111, "many"],
    [112, "many"],
    [114, "many"],
    [121, "one"],
    [122, "few"],
    [125, "many"],
  ];

  for (const [count, expected] of cases) {
    assert.equal(pluralRu(count, "one", "few", "many"), expected, `count=${count}`);
  }
});

test("film index filter matches localized/original title, year and status and keeps the full list on empty query", () => {
  const films = [
    { title: "Пилотный фильм", year: 2024, status: "фикстура" },
    { title: "Шоу Трумана", originalTitle: "The Truman Show", year: 1998, status: "черновик" },
    { title: "Форсаж", originalTitle: "The Fast and the Furious", year: 2001, status: "черновик" },
  ];

  assert.deepEqual(filterFilmIndex(films, ""), films);
  assert.deepEqual(filterFilmIndex(films, "   "), films);
  assert.deepEqual(
    filterFilmIndex(films, "truman").map((film) => film.title),
    ["Шоу Трумана"],
  );
  assert.deepEqual(
    filterFilmIndex(films, "1998").map((film) => film.title),
    ["Шоу Трумана"],
  );
  assert.deepEqual(
    filterFilmIndex(films, "ЧЕРНОВИК").map((film) => film.title),
    ["Шоу Трумана", "Форсаж"],
  );
  assert.deepEqual(
    filterFilmIndex(films, "  форсаж  ").map((film) => film.title),
    ["Форсаж"],
  );
  assert.deepEqual(
    filterFilmIndex(films, "The\t\tTruman   Show").map((film) => film.title),
    ["Шоу Трумана"],
  );
  assert.deepEqual(filterFilmIndex(films, "несуществующий фильм"), []);
});


test("Film 001 re-anchor ledger exactly covers the research evidence inventory", () => {
  const evidenceIds = [...(theTrumanShowDraftPackage.evidence ?? []).map((item) => item.id)].sort();
  const ledgerIds = [...trumanEvidenceReanchors.map((item) => item.evidenceId)].sort();

  assert.equal(trumanEvidenceReanchors.length, 39);
  assert.equal(new Set(ledgerIds).size, ledgerIds.length);
  assert.deepEqual(ledgerIds, evidenceIds);
});

test("Film 001 embedded master chapters form one exact continuous timeline", () => {
  assert.equal(trumanMasterChapters.length, 24);
  assert.equal(trumanMasterChapters[0]?.startTimestampSeconds, 0);
  assert.equal(
    trumanMasterChapters[trumanMasterChapters.length - 1]?.endTimestampSeconds,
    TRUMAN_MASTER_RUNTIME_SECONDS,
  );

  for (const [index, chapter] of trumanMasterChapters.entries()) {
    assert.equal(chapter.sequenceIndex, index + 1);
    assert.ok(chapter.endTimestampSeconds > chapter.startTimestampSeconds);

    const next = trumanMasterChapters[index + 1];
    if (next) {
      assert.equal(
        chapter.endTimestampSeconds,
        next.startTimestampSeconds,
        `chapter boundary drift between ${chapter.id} and ${next.id}`,
      );
    }
  }
});

test("Film 001 re-anchor timestamps stay inside their declared master chapters", () => {
  const chaptersById = new Map(trumanMasterChapters.map((chapter) => [chapter.id, chapter]));

  for (const record of trumanEvidenceReanchors) {
    const referencedChapterIds = [
      ...record.candidateChapterIds,
      ...record.anchors.map((anchor) => anchor.chapterId),
    ];

    for (const chapterId of referencedChapterIds) {
      assert.ok(chaptersById.has(chapterId), `${record.evidenceId}: unknown chapter ${chapterId}`);
    }

    if (record.status === "TRANSCRIPT_ANCHORED") {
      assert.ok(record.anchors.length > 0, `${record.evidenceId}: transcript state requires anchors`);
      assert.equal(record.candidateChapterIds.length, 0);
    }

    if (record.status === "MIXED_REVIEW_REQUIRED") {
      assert.ok(record.anchors.length > 0, `${record.evidenceId}: mixed state requires a grounded cue`);
      assert.ok(
        record.candidateChapterIds.length > 0,
        `${record.evidenceId}: mixed state must preserve the visual-review boundary`,
      );
    }

    if (record.status === "VISUAL_REVIEW_REQUIRED") {
      assert.equal(
        record.anchors.length,
        0,
        `${record.evidenceId}: visual-only state must not masquerade as transcript verification`,
      );
      assert.ok(
        record.candidateChapterIds.length > 0,
        `${record.evidenceId}: visual-review record needs at least one bounded search chapter`,
      );
    }

    for (const anchor of record.anchors) {
      assert.equal(anchor.basis, "EMBEDDED_ENGLISH_SUBTITLE");
      const chapter = chaptersById.get(anchor.chapterId);
      assert.ok(chapter);
      assert.ok(
        anchor.timestampSeconds >= chapter.startTimestampSeconds &&
          anchor.timestampSeconds < chapter.endTimestampSeconds,
        `${record.evidenceId}: ${anchor.timestampSeconds} must stay inside ${anchor.chapterId}`,
      );
    }
  }
});


test("Film 001 evidence migration wave 1 is dependency-safe", () => {
  const currentEvidenceIds = new Set(
    (theTrumanShowDraftPackage.evidence ?? []).map((item) => item.id),
  );
  const source = readFileSync("src/data/films/the-truman-show.ts", "utf8");
  const replacementIds: string[] = [];

  assert.equal(trumanEvidenceMigrationWave1.length, 7);
  assert.equal(
    trumanEvidenceMigrationWave1.reduce(
      (total, plan) => total + plan.expectedSupportReferences,
      0,
    ),
    14,
  );

  for (const plan of trumanEvidenceMigrationWave1) {
    assert.ok(
      currentEvidenceIds.has(plan.retiringEvidenceId),
      `${plan.retiringEvidenceId}: retiring evidence must still exist`,
    );

    const occurrences = source.split(`"${plan.retiringEvidenceId}"`).length - 1;
    assert.equal(
      occurrences - 1,
      plan.expectedSupportReferences,
      `${plan.retiringEvidenceId}: support fan-out drifted`,
    );

    assert.ok(
      plan.expectedSupportReferences <= 3,
      `${plan.retiringEvidenceId}: wave 1 must remain low-fan-out`,
    );

    const reanchor = trumanEvidenceReanchors.find(
      (record) => record.evidenceId === plan.retiringEvidenceId,
    );
    assert.ok(reanchor, `${plan.retiringEvidenceId}: missing master re-anchor record`);

    for (const replacement of plan.replacements) {
      replacementIds.push(replacement.id);
      assert.ok(
        !currentEvidenceIds.has(replacement.id),
        `${replacement.id}: replacement ID already exists in Film 001`,
      );

      assert.ok(replacement.chapterIds.length > 0);
      for (const chapterId of replacement.chapterIds) {
        assert.ok(
          trumanMasterChapters.some((chapter) => chapter.id === chapterId),
          `${replacement.id}: unknown chapter ${chapterId}`,
        );
      }

      if (replacement.grounding === "TRANSCRIPT") {
        assert.notEqual(
          replacement.anchorTimestampSeconds,
          undefined,
          `${replacement.id}: transcript replacement requires a master cue`,
        );
      }

      if (replacement.grounding === "VISUAL") {
        assert.equal(
          replacement.anchorTimestampSeconds,
          undefined,
          `${replacement.id}: visual-only replacement must not fake a transcript timestamp`,
        );
      }

      if (replacement.anchorTimestampSeconds !== undefined) {
        const containingChapter = trumanMasterChapters.find(
          (chapter) =>
            replacement.chapterIds.includes(chapter.id) &&
            replacement.anchorTimestampSeconds! >= chapter.startTimestampSeconds &&
            replacement.anchorTimestampSeconds! < chapter.endTimestampSeconds,
        );
        assert.ok(
          containingChapter,
          `${replacement.id}: anchor must fall inside one declared master chapter`,
        );

        assert.ok(
          reanchor?.anchors.some(
            (anchor) => anchor.timestampSeconds === replacement.anchorTimestampSeconds,
          ),
          `${replacement.id}: anchor must come from the measured re-anchor ledger`,
        );
      }
    }
  }

  assert.equal(new Set(replacementIds).size, replacementIds.length);
});


test("Film 001 master-derived metrics reconcile to the measured scan", () => {
  assert.equal(TRUMAN_SCENE_CHANGE_THRESHOLD, 0.32);
  assert.equal(trumanMasterChapterMetrics.length, 24);

  const ids = trumanMasterChapterMetrics.map((metric) => metric.chapterId);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(
    ids,
    trumanMasterChapters.map((chapter) => chapter.id),
  );

  for (const metric of trumanMasterChapterMetrics) {
    assert.ok(Number.isInteger(metric.sceneChangeCandidates));
    assert.ok(metric.sceneChangeCandidates >= 0);
    assert.ok(Number.isInteger(metric.embeddedEnglishSubtitleCues));
    assert.ok(metric.embeddedEnglishSubtitleCues >= 0);
  }

  assert.equal(
    trumanMasterChapterMetrics.reduce(
      (total, metric) => total + metric.sceneChangeCandidates,
      0,
    ),
    TRUMAN_MASTER_SCENE_CHANGE_CANDIDATES,
  );
  assert.equal(TRUMAN_MASTER_SCENE_CHANGE_CANDIDATES, 1036);

  assert.equal(
    trumanMasterChapterMetrics.reduce(
      (total, metric) => total + metric.embeddedEnglishSubtitleCues,
      0,
    ),
    TRUMAN_MASTER_ENGLISH_SUBTITLE_CUES,
  );
  assert.equal(TRUMAN_MASTER_ENGLISH_SUBTITLE_CUES, 695);
});

test("Film 001 derived chapter rates stay reproducible and bounded", () => {
  const derived = deriveTrumanMasterChapterMetrics();
  assert.equal(derived.length, 24);

  for (const metric of derived) {
    assert.ok(metric.durationSeconds > 0);
    assert.ok(Number.isFinite(metric.sceneChangeCandidatesPerMinute));
    assert.ok(Number.isFinite(metric.embeddedEnglishSubtitleCuesPerMinute));
    assert.ok(Number.isFinite(metric.meanSecondsPerCandidateSegment));
    assert.ok(metric.sceneChangeCandidatesPerMinute >= 0);
    assert.ok(metric.embeddedEnglishSubtitleCuesPerMinute >= 0);
    assert.ok(metric.meanSecondsPerCandidateSegment > 0);
  }

  const byId = new Map(derived.map((metric) => [metric.chapterId, metric]));
  assert.equal(byId.get("truman-ch-11")?.sceneChangeCandidatesPerMinute, 23.47);
  assert.equal(byId.get("truman-ch-20")?.sceneChangeCandidatesPerMinute, 19.74);
  assert.equal(byId.get("truman-ch-20")?.embeddedEnglishSubtitleCuesPerMinute, 4.82);
  assert.equal(byId.get("truman-ch-15")?.sceneChangeCandidatesPerMinute, 4.35);
  assert.equal(byId.get("truman-ch-15")?.embeddedEnglishSubtitleCuesPerMinute, 8.52);
  assert.equal(byId.get("truman-ch-21")?.embeddedEnglishSubtitleCues, 0);
  assert.equal(byId.get("truman-ch-24")?.sceneChangeCandidates, 1);
  assert.equal(byId.get("truman-ch-24")?.embeddedEnglishSubtitleCues, 0);
});


test("Film 001 evidence migration wave 2 is dependency-safe", () => {
  const currentEvidenceIds = new Set(
    (theTrumanShowDraftPackage.evidence ?? []).map((item) => item.id),
  );
  const source = readFileSync("src/data/films/the-truman-show.ts", "utf8");
  const wave1ReplacementIds = new Set(
    trumanEvidenceMigrationWave1.flatMap((plan) =>
      plan.replacements.map((replacement) => replacement.id),
    ),
  );
  const wave2ReplacementIds: string[] = [];

  assert.equal(trumanEvidenceMigrationWave2.length, 4);
  assert.equal(
    trumanEvidenceMigrationWave2.reduce(
      (total, plan) => total + plan.expectedSupportReferences,
      0,
    ),
    24,
  );

  const wave1RetiringIds = new Set(
    trumanEvidenceMigrationWave1.map((plan) => plan.retiringEvidenceId),
  );

  for (const plan of trumanEvidenceMigrationWave2) {
    assert.ok(
      currentEvidenceIds.has(plan.retiringEvidenceId),
      `${plan.retiringEvidenceId}: retiring evidence must still exist`,
    );
    assert.ok(
      !wave1RetiringIds.has(plan.retiringEvidenceId),
      `${plan.retiringEvidenceId}: retiring ID cannot appear in two migration waves`,
    );

    const occurrences = source.split(`"${plan.retiringEvidenceId}"`).length - 1;
    assert.equal(
      occurrences - 1,
      plan.expectedSupportReferences,
      `${plan.retiringEvidenceId}: support fan-out drifted`,
    );
    assert.ok(
      plan.expectedSupportReferences >= 4 &&
        plan.expectedSupportReferences <= 7,
      `${plan.retiringEvidenceId}: wave 2 must remain medium-fan-out`,
    );

    const reanchor = trumanEvidenceReanchors.find(
      (record) => record.evidenceId === plan.retiringEvidenceId,
    );
    assert.ok(reanchor, `${plan.retiringEvidenceId}: missing master re-anchor record`);

    for (const replacement of plan.replacements) {
      wave2ReplacementIds.push(replacement.id);
      assert.ok(
        !currentEvidenceIds.has(replacement.id),
        `${replacement.id}: replacement ID already exists in Film 001`,
      );
      assert.ok(
        !wave1ReplacementIds.has(replacement.id),
        `${replacement.id}: replacement ID collides with wave 1`,
      );
      assert.ok(replacement.chapterIds.length > 0);

      for (const chapterId of replacement.chapterIds) {
        assert.ok(
          trumanMasterChapters.some((chapter) => chapter.id === chapterId),
          `${replacement.id}: unknown chapter ${chapterId}`,
        );
      }

      if (replacement.grounding === "TRANSCRIPT") {
        assert.notEqual(
          replacement.anchorTimestampSeconds,
          undefined,
          `${replacement.id}: transcript replacement requires a master cue`,
        );
      }

      if (replacement.grounding === "VISUAL") {
        assert.equal(
          replacement.anchorTimestampSeconds,
          undefined,
          `${replacement.id}: visual-only replacement must remain untimestamped until visual review`,
        );
      }

      if (replacement.anchorTimestampSeconds !== undefined) {
        const containingChapter = trumanMasterChapters.find(
          (chapter) =>
            replacement.chapterIds.includes(chapter.id) &&
            replacement.anchorTimestampSeconds! >= chapter.startTimestampSeconds &&
            replacement.anchorTimestampSeconds! < chapter.endTimestampSeconds,
        );
        assert.ok(
          containingChapter,
          `${replacement.id}: anchor must fall inside a declared master chapter`,
        );
        assert.ok(
          reanchor?.anchors.some(
            (anchor) => anchor.timestampSeconds === replacement.anchorTimestampSeconds,
          ),
          `${replacement.id}: anchor must come from the measured re-anchor ledger`,
        );
      }
    }
  }

  assert.equal(new Set(wave2ReplacementIds).size, wave2ReplacementIds.length);
});


test("Film 001 evidence migration wave 3 guards high-fan-out and direct consumers", () => {
  const currentEvidenceIds = new Set(
    (theTrumanShowDraftPackage.evidence ?? []).map((item) => item.id),
  );
  const source = readFileSync("src/data/films/the-truman-show.ts", "utf8");

  const priorRetiringIds = new Set(
    [...trumanEvidenceMigrationWave1, ...trumanEvidenceMigrationWave2].map(
      (plan) => plan.retiringEvidenceId,
    ),
  );
  const priorReplacementIds = new Set(
    [...trumanEvidenceMigrationWave1, ...trumanEvidenceMigrationWave2].flatMap(
      (plan) => plan.replacements.map((replacement) => replacement.id),
    ),
  );
  const wave3ReplacementIds: string[] = [];

  assert.equal(trumanEvidenceMigrationWave3.length, 3);
  assert.equal(
    trumanEvidenceMigrationWave3.reduce(
      (total, plan) => total + plan.expectedSupportReferences,
      0,
    ),
    33,
  );

  for (const plan of trumanEvidenceMigrationWave3) {
    assert.ok(
      currentEvidenceIds.has(plan.retiringEvidenceId),
      `${plan.retiringEvidenceId}: retiring evidence must still exist`,
    );
    assert.ok(
      !priorRetiringIds.has(plan.retiringEvidenceId),
      `${plan.retiringEvidenceId}: retiring ID cannot appear in multiple waves`,
    );
    assert.ok(
      plan.expectedSupportReferences >= 8,
      `${plan.retiringEvidenceId}: wave 3 is reserved for high-fan-out evidence`,
    );

    const occurrences = source.split(`"${plan.retiringEvidenceId}"`).length - 1;
    assert.equal(
      occurrences - 1,
      plan.expectedSupportReferences,
      `${plan.retiringEvidenceId}: support/direct-reference fan-out drifted`,
    );

    const reanchor = trumanEvidenceReanchors.find(
      (record) => record.evidenceId === plan.retiringEvidenceId,
    );
    assert.ok(reanchor, `${plan.retiringEvidenceId}: missing master re-anchor record`);

    const replacementIdsForPlan = new Set(
      plan.replacements.map((replacement) => replacement.id),
    );

    for (const replacement of plan.replacements) {
      wave3ReplacementIds.push(replacement.id);
      assert.ok(
        !currentEvidenceIds.has(replacement.id),
        `${replacement.id}: replacement ID already exists in Film 001`,
      );
      assert.ok(
        !priorReplacementIds.has(replacement.id),
        `${replacement.id}: replacement ID collides with an earlier wave`,
      );
      assert.ok(replacement.chapterIds.length > 0);

      for (const chapterId of replacement.chapterIds) {
        assert.ok(
          trumanMasterChapters.some((chapter) => chapter.id === chapterId),
          `${replacement.id}: unknown chapter ${chapterId}`,
        );
      }

      if (replacement.grounding === "TRANSCRIPT") {
        assert.notEqual(
          replacement.anchorTimestampSeconds,
          undefined,
          `${replacement.id}: transcript replacement requires a master cue`,
        );
      }

      if (replacement.grounding === "VISUAL") {
        assert.equal(
          replacement.anchorTimestampSeconds,
          undefined,
          `${replacement.id}: visual-only replacement must remain untimestamped until visual review`,
        );
      }

      if (replacement.anchorTimestampSeconds !== undefined) {
        assert.ok(
          trumanMasterChapters.some(
            (chapter) =>
              replacement.chapterIds.includes(chapter.id) &&
              replacement.anchorTimestampSeconds! >= chapter.startTimestampSeconds &&
              replacement.anchorTimestampSeconds! < chapter.endTimestampSeconds,
          ),
          `${replacement.id}: anchor must fall inside a declared master chapter`,
        );
        assert.ok(
          reanchor?.anchors.some(
            (anchor) => anchor.timestampSeconds === replacement.anchorTimestampSeconds,
          ),
          `${replacement.id}: anchor must come from the measured re-anchor ledger`,
        );
      }
    }

    for (const directRewire of plan.directEvidenceRewires ?? []) {
      assert.ok(
        replacementIdsForPlan.has(directRewire.replacementId),
        `${directRewire.consumerId}: direct rewire must target a replacement from the same plan`,
      );

      const consumerNeedle = `id: "${directRewire.consumerId}"`;
      const consumerIndex = source.indexOf(consumerNeedle);
      assert.ok(
        consumerIndex >= 0,
        `${directRewire.consumerId}: direct evidence consumer must still exist`,
      );
      const consumerBlock = source.slice(consumerIndex, consumerIndex + 320);
      assert.ok(
        consumerBlock.includes(`evidenceId: "${plan.retiringEvidenceId}"`),
        `${directRewire.consumerId}: expected retiring evidence direct reference drifted`,
      );
    }
  }

  assert.equal(new Set(wave3ReplacementIds).size, wave3ReplacementIds.length);

  const exitPlan = trumanEvidenceMigrationWave3.find(
    (plan) => plan.retiringEvidenceId === "truman-ev-exit",
  );
  assert.deepEqual(exitPlan?.directEvidenceRewires, [
    {
      consumerId: "truman-anchor-bow",
      replacementId: "truman-ev-final-exit",
      note: "Scene Autopsy bow/door anchor must point specifically to the physical exit observation.",
    },
  ]);
});


test("Film 001 factual rewrite candidates preserve stable IDs and provenance boundaries", () => {
  const currentEvidenceIds = new Set(
    (theTrumanShowDraftPackage.evidence ?? []).map((item) => item.id),
  );
  const retiringEvidenceIds = new Set(
    [
      ...trumanEvidenceMigrationWave1,
      ...trumanEvidenceMigrationWave2,
      ...trumanEvidenceMigrationWave3,
    ].map((plan) => plan.retiringEvidenceId),
  );
  const source = readFileSync("src/data/films/the-truman-show.ts", "utf8");

  assert.equal(trumanEvidenceRewriteCandidates.length, 23);
  assert.equal(
    trumanEvidenceRewriteCandidates.reduce(
      (total, candidate) => total + candidate.expectedSupportReferences,
      0,
    ),
    92,
  );

  const counts = {
    TRANSCRIPT_ONLY: 0,
    TRANSCRIPT_PLUS_VISUAL: 0,
    VISUAL_ONLY: 0,
  };

  const ids: string[] = [];

  for (const candidate of trumanEvidenceRewriteCandidates) {
    ids.push(candidate.evidenceId);
    counts[candidate.verification] += 1;

    assert.ok(
      currentEvidenceIds.has(candidate.evidenceId),
      `${candidate.evidenceId}: stable rewrite ID must still exist in Film 001`,
    );
    assert.ok(
      !retiringEvidenceIds.has(candidate.evidenceId),
      `${candidate.evidenceId}: stable rewrite cannot overlap a retiring compound ID`,
    );

    const occurrences = source.split(`"${candidate.evidenceId}"`).length - 1;
    assert.equal(
      occurrences - 1,
      candidate.expectedSupportReferences,
      `${candidate.evidenceId}: support fan-out drifted`,
    );

    const reanchor = trumanEvidenceReanchors.find(
      (record) => record.evidenceId === candidate.evidenceId,
    );
    assert.ok(reanchor, `${candidate.evidenceId}: missing master re-anchor record`);
    assert.equal(
      reanchor?.status,
      candidate.sourceReanchorStatus,
      `${candidate.evidenceId}: rewrite verification must track re-anchor state`,
    );

    for (const chapterId of candidate.chapterIds) {
      assert.ok(
        trumanMasterChapters.some((chapter) => chapter.id === chapterId),
        `${candidate.evidenceId}: unknown chapter ${chapterId}`,
      );
    }

    if (candidate.verification === "TRANSCRIPT_ONLY") {
      assert.equal(candidate.sourceReanchorStatus, "TRANSCRIPT_ANCHORED");
      assert.notEqual(candidate.anchorTimestampSeconds, undefined);
      assert.ok(candidate.candidateObservation?.trim());
      assert.equal(candidate.visualReviewTarget, undefined);
    }

    if (candidate.verification === "TRANSCRIPT_PLUS_VISUAL") {
      assert.equal(candidate.sourceReanchorStatus, "MIXED_REVIEW_REQUIRED");
      assert.notEqual(candidate.anchorTimestampSeconds, undefined);
      assert.ok(candidate.candidateObservation?.trim());
      assert.ok(candidate.visualReviewTarget?.trim());
    }

    if (candidate.verification === "VISUAL_ONLY") {
      assert.equal(candidate.sourceReanchorStatus, "VISUAL_REVIEW_REQUIRED");
      assert.equal(candidate.anchorTimestampSeconds, undefined);
      assert.equal(candidate.candidateObservation, null);
      assert.ok(candidate.visualReviewTarget?.trim());
    }

    if (candidate.anchorTimestampSeconds !== undefined) {
      assert.ok(
        candidate.chapterIds.some((chapterId) => {
          const chapter = trumanMasterChapters.find(
            (item) => item.id === chapterId,
          );
          return (
            chapter !== undefined &&
            candidate.anchorTimestampSeconds! >= chapter.startTimestampSeconds &&
            candidate.anchorTimestampSeconds! < chapter.endTimestampSeconds
          );
        }),
        `${candidate.evidenceId}: candidate anchor must stay inside a declared chapter`,
      );

      assert.ok(
        reanchor?.anchors.some(
          (anchor) => anchor.timestampSeconds === candidate.anchorTimestampSeconds,
        ),
        `${candidate.evidenceId}: candidate anchor must come from the measured re-anchor ledger`,
      );
    }
  }

  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(counts, {
    TRANSCRIPT_ONLY: 9,
    TRANSCRIPT_PLUS_VISUAL: 6,
    VISUAL_ONLY: 8,
  });

  const alreadyAtomicIds = new Set(trumanEvidenceAlreadyAtomicIds);
  assert.equal(alreadyAtomicIds.size, 2);
  for (const evidenceId of alreadyAtomicIds) {
    assert.ok(currentEvidenceIds.has(evidenceId));
    assert.ok(!retiringEvidenceIds.has(evidenceId));
    assert.ok(!ids.includes(evidenceId));
  }

  assert.equal(
    ids.length + retiringEvidenceIds.size + alreadyAtomicIds.size,
    (theTrumanShowDraftPackage.evidence ?? []).length,
    "rewrite candidates, retiring compound IDs and already-atomic records must partition all 39 research evidence records",
  );
});

test("Film 001 factual rewrite contract keeps visual-only prose fail-closed", () => {
  for (const candidate of trumanEvidenceRewriteCandidates) {
    if (candidate.verification === "VISUAL_ONLY") {
      assert.equal(candidate.candidateObservation, null);
      assert.ok(candidate.visualReviewTarget);
      continue;
    }

    assert.ok(candidate.candidateObservation);
  }
});


test("master segmentation requires a measured edition and complete contiguous coverage", () => {
  const targetOnly = buildResearchTierPackage();
  targetOnly.ingest = {
    edition: {
      state: "TARGET_ONLY",
      sourceId: "film-master",
      note: "Target only.",
    },
    masterSegmentation: {
      basis: "EMBEDDED_CHAPTERS",
      coverage: "COMPLETE",
      segments: [
        {
          id: "segment-1",
          sequenceIndex: 1,
          startTimestampSeconds: 0,
          endTimestampSeconds: 6000,
        },
      ],
    },
  };

  assert.ok(
    validateFilmPackage(targetOnly).includes(
      "film: masterSegmentation requires an identified/measured viewing master.",
    ),
  );

  const identified = buildResearchTierPackage();
  identified.ingest = {
    edition: {
      state: "MASTER_IDENTIFIED",
      sourceId: "film-master",
      editionIdentity: "Measured fixture master",
      measuredRuntimeSeconds: 6000,
      timestampConvention: "PTS from 00:00:00.000",
      identifiedAt: "2026-09-16",
      note: "Measured fixture.",
    },
    masterSegmentation: {
      basis: "EMBEDDED_CHAPTERS",
      coverage: "COMPLETE",
      segments: [
        {
          id: "segment-1",
          sequenceIndex: 1,
          startTimestampSeconds: 0,
          endTimestampSeconds: 3000,
        },
        {
          id: "segment-2",
          sequenceIndex: 2,
          startTimestampSeconds: 3000,
          endTimestampSeconds: 6000,
        },
      ],
    },
  };

  assert.deepEqual(validateFilmPackage(identified), []);

  identified.ingest.masterSegmentation!.segments[1]!.startTimestampSeconds = 3001;
  const gapErrors = validateFilmPackage(identified);
  assert.ok(
    gapErrors.includes(
      'masterSegmentation/segment-2: COMPLETE coverage must be gapless and non-overlapping with "segment-1".',
    ),
  );

  identified.ingest.masterSegmentation!.segments[1]!.startTimestampSeconds = 3000;
  identified.ingest.masterSegmentation!.segments[1]!.sequenceIndex = 3;
  assert.ok(
    validateFilmPackage(identified).includes(
      "masterSegmentation/segment-2: sequenceIndex must match one-based array order.",
    ),
  );

  identified.ingest.masterSegmentation!.segments[1]!.sequenceIndex = 2;
  identified.ingest.masterSegmentation!.segments[1]!.endTimestampSeconds = 5999;
  assert.ok(
    validateFilmPackage(identified).includes(
      "masterSegmentation: COMPLETE coverage must end at measuredRuntimeSeconds.",
    ),
  );
});

test("Film 001 ingest exposes the exact master segmentation without promoting scenes", () => {
  assert.deepEqual(
    theTrumanShowDraftPackage.ingest?.masterSegmentation,
    trumanMasterSegmentation,
  );
  assert.equal(trumanMasterSegmentation.basis, "EMBEDDED_CHAPTERS");
  assert.equal(trumanMasterSegmentation.coverage, "COMPLETE");
  assert.equal(trumanMasterSegmentation.segments.length, 24);
  assert.equal(
    trumanMasterSegmentation.segments[0]?.startTimestampSeconds,
    0,
  );
  assert.equal(
    trumanMasterSegmentation.segments[23]?.endTimestampSeconds,
    TRUMAN_MASTER_RUNTIME_SECONDS,
  );

  assert.equal(theTrumanShowDraftPackage.ingest?.edition.state, "MASTER_IDENTIFIED");
  assert.ok(
    (theTrumanShowDraftPackage.scenes ?? []).every(
      (scene) => scene.verificationState === "DRAFT",
    ),
    "master segmentation must not promote research scenes",
  );

  assert.deepEqual(validateFilmPackage(theTrumanShowDraftPackage), []);
});


test("Film 001 promotion readiness exhaustively covers the live research evidence graph", () => {
  const evidence = theTrumanShowDraftPackage.evidence ?? [];
  const currentEvidenceIds = evidence.map((item) => item.id).sort();
  const readinessIds = trumanEvidencePromotionReadiness
    .map((item) => item.evidenceId)
    .sort();
  const source = readFileSync("src/data/films/the-truman-show.ts", "utf8");

  assert.equal(evidence.length, 39);
  assert.equal(trumanEvidencePromotionReadiness.length, 39);
  assert.equal(new Set(readinessIds).size, readinessIds.length);
  assert.deepEqual(readinessIds, currentEvidenceIds);

  const pathCounts = trumanEvidencePromotionReadiness.reduce(
    (counts, item) => {
      counts[item.path] += 1;
      return counts;
    },
    {
      SPLIT_REQUIRED: 0,
      FACTUAL_REWRITE: 0,
      ALREADY_ATOMIC: 0,
    },
  );

  assert.deepEqual(pathCounts, {
    SPLIT_REQUIRED: 14,
    FACTUAL_REWRITE: 23,
    ALREADY_ATOMIC: 2,
  });

  const pathSupportTotals = trumanEvidencePromotionReadiness.reduce(
    (totals, item) => {
      totals[item.path] += item.currentSupportReferences;
      return totals;
    },
    {
      SPLIT_REQUIRED: 0,
      FACTUAL_REWRITE: 0,
      ALREADY_ATOMIC: 0,
    },
  );

  assert.deepEqual(pathSupportTotals, {
    SPLIT_REQUIRED: 71,
    FACTUAL_REWRITE: 92,
    ALREADY_ATOMIC: 19,
  });

  assert.deepEqual(trumanEvidencePromotionSummary, {
    evidenceRecords: 39,
    splitRequired: 14,
    factualRewrite: 23,
    alreadyAtomic: 2,
    currentSupportReferences: 182,
    visualReviewBlocked: 25,
  });
  assert.equal(trumanEvidencePromotionSummary.currentSupportReferences, 182);

  for (const item of trumanEvidencePromotionReadiness) {
    const occurrences = source.split(`"${item.evidenceId}"`).length - 1;
    assert.equal(
      occurrences - 1,
      item.currentSupportReferences,
      `${item.evidenceId}: live support fan-out drifted`,
    );

    assert.ok(
      item.blockers.includes("EDITORIAL_SCENE_VERIFICATION"),
      `${item.evidenceId}: pre-lock record must remain scene-verification blocked`,
    );
    assert.ok(
      item.blockers.includes("LOCKED_FILM_EDITION"),
      `${item.evidenceId}: pre-lock record must remain locked-source blocked`,
    );

    if (item.path === "SPLIT_REQUIRED") {
      assert.ok(item.blockers.includes("CONSUMER_REWIRE"));
      assert.ok(!item.blockers.includes("FACTUAL_REWRITE"));
    }

    if (item.path === "FACTUAL_REWRITE") {
      assert.ok(item.blockers.includes("FACTUAL_REWRITE"));
      assert.ok(!item.blockers.includes("CONSUMER_REWIRE"));
    }

    if (item.path === "ALREADY_ATOMIC") {
      assert.deepEqual(item.blockers, [
        "EDITORIAL_SCENE_VERIFICATION",
        "LOCKED_FILM_EDITION",
      ]);
    }
  }
});

test("Film 001 promotion readiness visual blockers derive from source contracts", () => {
  const readinessById = new Map(
    trumanEvidencePromotionReadiness.map((item) => [item.evidenceId, item]),
  );

  for (const candidate of trumanEvidenceRewriteCandidates) {
    const readiness = readinessById.get(candidate.evidenceId);
    assert.ok(readiness);

    assert.equal(
      readiness.blockers.includes("VISUAL_REVIEW"),
      candidate.verification !== "TRANSCRIPT_ONLY",
      `${candidate.evidenceId}: rewrite visual gate drifted`,
    );
  }

  for (const plan of [
    ...trumanEvidenceMigrationWave1,
    ...trumanEvidenceMigrationWave2,
    ...trumanEvidenceMigrationWave3,
  ]) {
    const readiness = readinessById.get(plan.retiringEvidenceId);
    assert.ok(readiness);

    const requiresPicture = plan.replacements.some(
      (replacement) =>
        replacement.grounding === "VISUAL" ||
        replacement.grounding === "MIXED",
    );
    assert.equal(
      readiness.blockers.includes("VISUAL_REVIEW"),
      requiresPicture,
      `${plan.retiringEvidenceId}: migration visual gate drifted`,
    );
  }

  for (const evidenceId of trumanEvidenceAlreadyAtomicIds) {
    const readiness = readinessById.get(evidenceId);
    assert.ok(readiness);
    assert.equal(readiness.blockers.includes("VISUAL_REVIEW"), false);
  }
});

test("Film 001 canonical scene inventory is contiguous and master-bounded", () => {
  assert.ok(trumanCanonicalScenes.length > 0);

  const ids = trumanCanonicalScenes.map((scene) => scene.id);
  assert.equal(new Set(ids).size, ids.length, "scene ids must be unique");

  const chapterIds = new Set(trumanMasterChapters.map((chapter) => chapter.id));
  const epsilon = 1e-6;

  trumanCanonicalScenes.forEach((scene, index) => {
    assert.equal(scene.sequenceIndex, index + 1, `${scene.id}: sequenceIndex must match array order`);
    assert.ok(scene.startTimestampSeconds >= 0, `${scene.id}: negative start`);
    assert.ok(
      scene.endTimestampSeconds > scene.startTimestampSeconds,
      `${scene.id}: end must exceed start`,
    );
    assert.ok(
      scene.endTimestampSeconds <= TRUMAN_INVENTORY_RUNTIME_SECONDS + epsilon,
      `${scene.id}: exceeds measured runtime`,
    );
    assert.ok(scene.chapterIds.length > 0, `${scene.id}: must be chapter-anchored`);
    for (const chapterId of scene.chapterIds) {
      assert.ok(chapterIds.has(chapterId), `${scene.id}: unknown chapter ${chapterId}`);
    }

    const previous = trumanCanonicalScenes[index - 1];
    if (!previous) {
      assert.ok(Math.abs(scene.startTimestampSeconds) <= epsilon, "inventory must start at 0");
      return;
    }
    assert.ok(
      Math.abs(previous.endTimestampSeconds - scene.startTimestampSeconds) <= epsilon,
      `${scene.id}: inventory must be gapless with ${previous.id}`,
    );
  });

  const finalScene = trumanCanonicalScenes[trumanCanonicalScenes.length - 1];
  assert.equal(finalScene.endTimestampSeconds, TRUMAN_CREDITS_START_SECONDS);
  assert.equal(trumanCanonicalSceneSummary.coveredUntilSeconds, TRUMAN_CREDITS_START_SECONDS);
  assert.equal(
    trumanCanonicalSceneSummary.verified + trumanCanonicalSceneSummary.pending,
    trumanCanonicalScenes.length,
  );

  assert.deepEqual(
    trumanNonSceneChapters.map((entry) => entry.chapterId),
    ["truman-ch-24"],
    "only the credits chapter is excluded from the editorial inventory",
  );
});

test("Film 001 visual verification covers the live evidence graph exactly once", () => {
  const liveEvidenceIds = (theTrumanShowDraftPackage.evidence ?? []).map((item) => item.id);
  const verifiedIds = trumanVisualVerifications.map((record) => record.evidenceId);

  assert.equal(verifiedIds.length, liveEvidenceIds.length);
  assert.equal(new Set(verifiedIds).size, verifiedIds.length, "duplicate verification record");
  assert.deepEqual([...verifiedIds].sort(), [...liveEvidenceIds].sort());

  assert.equal(trumanVisualVerificationSummary.records, liveEvidenceIds.length);
  assert.equal(
    trumanVisualVerificationSummary.visualConfirmed +
      trumanVisualVerificationSummary.transcriptConfirmed +
      trumanVisualVerificationSummary.pendingLocalReview +
      trumanVisualVerificationSummary.contradicted,
    liveEvidenceIds.length,
  );
});

test("Film 001 visual verification frames sit inside their scene and the master", () => {
  const scenesById = new Map(trumanCanonicalScenes.map((scene) => [scene.id, scene]));

  for (const record of trumanVisualVerifications) {
    const scene = scenesById.get(record.sceneId);
    assert.ok(scene, `${record.evidenceId}: unknown scene ${record.sceneId}`);
    assert.ok(record.frames.length > 0, `${record.evidenceId}: no observed frame`);

    for (const observed of record.frames) {
      assert.ok(
        Number.isFinite(observed.frameTimeSeconds) && observed.frameTimeSeconds >= 0,
        `${record.evidenceId}: invalid frame time`,
      );
      assert.ok(
        observed.frameTimeSeconds <= TRUMAN_INVENTORY_RUNTIME_SECONDS,
        `${record.evidenceId}: frame time beyond measured runtime`,
      );
      assert.ok(
        observed.frameTimeSeconds >= scene.startTimestampSeconds &&
          observed.frameTimeSeconds <= scene.endTimestampSeconds,
        `${record.evidenceId}: frame at ${observed.frameTimeSeconds}s is outside ${scene.id}`,
      );
      assert.ok(
        observed.observation.trim().length > 0,
        `${record.evidenceId}: empty observation`,
      );
    }
  }
});

test("Film 001 contradicted research records stay fail-closed", () => {
  const contradicted = trumanVisualVerifications.filter(
    (record) => record.status === "CONTRADICTED",
  );

  // The research ledger places a localized-rain beat in chapter 08. Picture review
  // and the embedded English subtitle track both fail to find it, so the record may
  // not be promoted as written.
  assert.deepEqual(
    contradicted.map((record) => record.evidenceId),
    ["truman-ev-raincloud"],
  );
  assert.equal(trumanVisualVerificationSummary.contradicted, 1);

  for (const record of contradicted) {
    assert.ok(
      record.note.toLowerCase().includes("may not be promoted"),
      `${record.evidenceId}: contradicted record must state its promotion block`,
    );
  }
});

test("Film 001 research scene rewire bridges the old registry to the canonical inventory", () => {
  const canonicalIds = new Set(trumanCanonicalScenes.map((scene) => scene.id));
  const researchIds = new Set((theTrumanShowDraftPackage.scenes ?? []).map((scene) => scene.id));

  assert.equal(researchIds.size, 15, "research registry size changed");
  assert.deepEqual(
    [...Object.keys(trumanResearchSceneRewire)].sort(),
    [...researchIds].sort(),
    "every research scene must be rewired exactly once",
  );

  const targets = new Set<string>();
  for (const [researchId, rewired] of Object.entries(trumanResearchSceneRewire)) {
    assert.ok(rewired.length > 0, `${researchId}: rewire must target at least one scene`);
    for (const targetId of rewired) {
      assert.ok(canonicalIds.has(targetId), `${researchId}: unknown canonical target ${targetId}`);
      targets.add(targetId);
    }
  }

  for (const sceneId of trumanCanonicalScenesWithoutResearchOrigin) {
    assert.ok(canonicalIds.has(sceneId), `${sceneId}: declared new coverage is not canonical`);
    assert.equal(targets.has(sceneId), false, `${sceneId}: cannot be both new and rewired`);
  }

  assert.equal(
    targets.size + trumanCanonicalScenesWithoutResearchOrigin.length,
    trumanCanonicalScenes.length,
    "every canonical scene must be either rewired or explicitly new",
  );
});

test("Film 001 canonical package satisfies the full integrity graph", () => {
  const errors = validateFilmPackage(theTrumanShowCanonicalPackage, {
    resolveArticleMeasurement: (ref, slug) => slug === "the-truman-show" ? trumanMeasurementMetadata(ref) : undefined,
    articleMeasuredValues: trumanMeasuredDigitStrings,
    resolveArticleContextSources: () => new Set(theTrumanShowProductionDossier.sources.map((source) => source.id)),
    resolveProductionClaims: () => productionClaimValidationMap(theTrumanShowProductionDossier),
    resolveIllustration: illustrationFacts,
  });
  assert.deepEqual(errors, [], `canonical package errors:\n${errors.join("\n")}`);
});

test("Film 001 canonical package is LOCKED, published, and free of the research tier", () => {
  const edition = theTrumanShowCanonicalPackage.ingest?.edition;
  assert.ok(edition);
  assert.equal(edition.state, "LOCKED");
  assert.equal(edition.sourceId, TRUMAN_LOCKED_EDITION_SOURCE_ID);
  assert.equal(theTrumanShowCanonicalPackage.research, undefined);
  // Published is an editorial decision taken on top of the evidence lock; the lock
  // itself is what the rest of this test holds.
  assert.equal(theTrumanShowCanonicalPackage.film.status, "published");

  const scenes = theTrumanShowCanonicalPackage.scenes ?? [];
  assert.equal(scenes.length, trumanCanonicalScenes.length);
  for (const scene of scenes) {
    assert.equal(scene.verificationState, "VERIFIED", `${scene.id}: canonical scenes must be VERIFIED`);
  }

  for (const item of theTrumanShowCanonicalPackage.evidence ?? []) {
    assert.ok(
      (item.sourceIds ?? []).includes(TRUMAN_LOCKED_EDITION_SOURCE_ID),
      `${item.id}: canonical evidence must cite the locked film-edition source`,
    );
    assert.ok(item.sceneId, `${item.id}: canonical evidence requires a sceneId`);
    assert.ok(
      typeof item.timestampSeconds === "number",
      `${item.id}: canonical evidence requires a numeric timestamp`,
    );
  }
});

test("Film 001 canonical evidence retires, splits and adds exactly as declared", () => {
  const canonicalIds = new Set(trumanCanonicalEvidence.map((item) => item.id));
  const researchIds = new Set((theTrumanShowDraftPackage.evidence ?? []).map((item) => item.id));
  const { retired, split, added, rewritten } = trumanCanonicalEvidenceSummary;

  // Retired records disappear from the canonical graph. The rain record is the
  // one that came back under a new id — see `rewritten` below and docs/47 §8; it
  // was retired for its placement, not because the beat is absent.
  for (const retiredId of retired) {
    assert.ok(researchIds.has(retiredId), `${retiredId}: must be an existing research record`);
    assert.equal(canonicalIds.has(retiredId), false, `${retiredId}: retired records cannot survive`);
  }

  // Compound research records were split into scene-accurate halves.
  for (const [researchId, replacements] of Object.entries(split)) {
    assert.ok(researchIds.has(researchId), `${researchId}: must exist in research tier`);
    for (const replacementId of replacements) {
      assert.ok(canonicalIds.has(replacementId), `${replacementId}: missing canonical replacement`);
    }
  }

  // New canonical records have no research-era counterpart.
  for (const addedId of added) {
    assert.ok(canonicalIds.has(addedId), `${addedId}: missing canonical record`);
    assert.equal(researchIds.has(addedId), false, `${addedId}: must be new, not inherited`);
  }

  // A rewritten record keeps a lineage: one retired research id comes back under
  // a new canonical id, and the count moves by exactly one.
  for (const [researchId, replacements] of Object.entries(rewritten)) {
    assert.ok(researchIds.has(researchId), `${researchId}: must exist in research tier`);
    assert.equal(canonicalIds.has(researchId), false, `${researchId}: rewritten records are retired`);
    for (const replacementId of replacements) {
      assert.ok(canonicalIds.has(replacementId), `${replacementId}: missing rewritten record`);
      assert.equal(researchIds.has(replacementId), false, `${replacementId}: must be a new id`);
    }
  }

  const inherited = [...researchIds].filter((id) => !(retired as readonly string[]).includes(id));
  const expected =
    inherited.length -
    Object.keys(split).length +
    Object.values(split).reduce((total, ids) => total + ids.length, 0) +
    added.length +
    Object.values(rewritten).reduce((total, ids) => total + ids.length, 0);
  assert.equal(canonicalIds.size, expected, "canonical evidence count drifted");
});

test("Film 001 article metrics agree with the recorded master measurements", () => {
  // docs/49-FILM-001-ARTICLE-V1.md quotes these numbers; the article must not
  // drift away from the recorded scan it claims to reproduce.
  assert.equal(TRUMAN_MASTER_ENGLISH_SUBTITLE_CUES, 695);
  assert.equal(TRUMAN_MASTER_SCENE_CHANGE_CANDIDATES, 1036);
  assert.equal(TRUMAN_SCENE_CHANGE_THRESHOLD, 0.32);

  const metrics = deriveTrumanMasterChapterMetrics();
  const silentWall = metrics.find((metric) => metric.chapterId === "truman-ch-21");
  assert.ok(silentWall);
  // The wall/stairs sequence: 28 cuts and not one line of dialogue.
  assert.equal(silentWall.sceneChangeCandidates, 28);
  assert.equal(silentWall.embeddedEnglishSubtitleCues, 0);

  const busiest = [...metrics].sort(
    (a, b) => b.sceneChangeCandidatesPerMinute - a.sceneChangeCandidatesPerMinute,
  )[0];
  assert.ok(busiest.sceneChangeCandidatesPerMinute > 0);
});

/* ------------------------------------------------------------------------- *
 * Film 001 — the article layer.
 *
 * The article is data, so it can be attacked like data: these tests mutate the
 * real text and assert that the validator refuses the mutation. A rule that is
 * never tested is a comment.
 * ------------------------------------------------------------------------- */

function trumanArticleContext(overrides: Record<string, unknown> = {}) {
  const filmPackage = theTrumanShowCanonicalPackage;
  const sourcesModule = filmPackage.modules.find(
    (filmModule) => filmModule.kind === "sources-method",
  );
  return {
    evidenceById: new Map((filmPackage.evidence ?? []).map((item) => [item.id, item])),
    sceneById: new Map((filmPackage.scenes ?? []).map((scene) => [scene.id, scene])),
    edition: filmPackage.ingest?.edition,
    realFilm: true,
    published: false,
    // The article may only place illustrations the registry declares, and only
    // generated ones: the resolver is what lets the integrity check ask.
    resolveIllustration: illustrationFacts,
    editorialRevision:
      sourcesModule?.kind === "sources-method" ? sourcesModule.editorialRevision : undefined,
    resolveMeasurement: trumanMeasurementMetadata,
    measuredValues: trumanMeasuredDigitStrings,
    moduleLevels: new Map(filmPackage.modules.map((filmModule) => [filmModule.id, filmModule.spoilerLevel])),
    contextSourceIds: new Set(theTrumanShowProductionDossier.sources.map((source) => source.id)),
    ...overrides,
  };
}

function firstParagraph(article: typeof theTrumanShowArticle) {
  const section = article.sections[0];
  const block = section.blocks.find((candidate) => candidate.kind === "paragraph");
  assert.ok(block && block.kind === "paragraph");
  return block;
}

test("Film 001 article is bound to the exact locked edition it names", () => {
  const base = structuredClone(theTrumanShowArticle);
  assert.deepEqual(validateFilmArticle(base, trumanArticleContext()), []);

  const wrongSource = structuredClone(base);
  wrongSource.edition.sourceId = "truman-src-some-other-file";
  assert.match(
    validateFilmArticle(wrongSource, trumanArticleContext()).join("\n"),
    /does not match the locked source/,
  );

  const wrongRuntime = structuredClone(base);
  wrongRuntime.edition.measuredRuntimeSeconds = 6000;
  assert.match(
    validateFilmArticle(wrongRuntime, trumanArticleContext()).join("\n"),
    /does not match the locked master/,
  );

  // A pre-lock edition cannot carry a public article at all.
  const unlocked = validateFilmArticle(base, trumanArticleContext({
    edition: {
      state: "MASTER_IDENTIFIED",
      sourceId: "truman-src-master-bdrip",
      editionIdentity: "test",
      measuredRuntimeSeconds: 6177.792,
      timestampConvention: "test",
      identifiedAt: "2026-09-15",
      note: "test",
    },
  }));
  assert.match(unlocked.join("\n"), /requires a LOCKED edition/);
});

test("Film 001 article prose may not carry a clock reading or a measured number", () => {
  const withClock = structuredClone(theTrumanShowArticle);
  firstParagraph(withClock).text = "Библиотечная сцена начинается на 22:00 и не режется.";
  assert.match(
    validateFilmArticle(withClock, trumanArticleContext()).join("\n"),
    /clock reading "22:00"/,
  );

  const withMeasurement = structuredClone(theTrumanShowArticle);
  firstParagraph(withMeasurement).text = "Детектор нашёл в фильме 1019 переходов.";
  assert.match(
    validateFilmArticle(withMeasurement, trumanArticleContext()).join("\n"),
    /measured value "1019"/,
  );

  // The escape hatch is narrow by design: a declared Scripture reference may
  // contain a colon, an undeclared one may not.
  const scripture = structuredClone(theTrumanShowArticle);
  const biblical = scripture.sections.find((section) => section.id === "truman-article-biblical");
  assert.ok(biblical);
  const paragraph = biblical.blocks.find((block) => block.kind === "paragraph");
  assert.ok(paragraph && paragraph.kind === "paragraph");
  paragraph.text = "Апостол говорит о пределах обитания (Деяния 17:26–27).";
  paragraph.scriptureRefs = ["Деяния 17:26–27"];
  assert.deepEqual(validateFilmArticle(scripture, trumanArticleContext()), []);

  paragraph.scriptureRefs = undefined;
  assert.match(
    validateFilmArticle(scripture, trumanArticleContext()).join("\n"),
    /clock reading "17:26"/,
  );
});

test("Film 001 article cannot quote a timestamp its evidence does not support", () => {
  const article = structuredClone(theTrumanShowArticle);
  const section = article.sections.find((candidate) => candidate.id === "truman-article-props");
  assert.ok(section);
  const timeline = section.blocks.find((block) => block.kind === "timeline");
  assert.ok(timeline && timeline.kind === "timeline");
  timeline.items[0].timestampSeconds = 1699;

  const errors = validateFilmArticle(article, trumanArticleContext()).join("\n");
  assert.match(errors, /does not match evidence "truman-ev-fingers"/);

  const unknownEvidence = structuredClone(theTrumanShowArticle);
  const section2 = unknownEvidence.sections.find(
    (candidate) => candidate.id === "truman-article-props",
  );
  assert.ok(section2);
  const timeline2 = section2.blocks.find((block) => block.kind === "timeline");
  assert.ok(timeline2 && timeline2.kind === "timeline");
  timeline2.items[0].evidenceId = "truman-ev-invented";
  assert.match(
    validateFilmArticle(unknownEvidence, trumanArticleContext()).join("\n"),
    /unknown evidence id "truman-ev-invented"/,
  );
});

test("Film 001 article measurement references must resolve against the dataset", () => {
  const article = structuredClone(theTrumanShowArticle);
  const section = article.sections.find((candidate) => candidate.id === "truman-article-craft");
  assert.ok(section);
  const figure = section.blocks.find((block) => block.kind === "measurement");
  assert.ok(figure && figure.kind === "measurement");
  figure.measurement = { table: "hold", id: "hold-99" };
  assert.match(
    validateFilmArticle(article, trumanArticleContext()).join("\n"),
    /unknown hold measurement "hold-99"/,
  );

  // Without the dataset an article cannot be validated at all: it would be a
  // page of numbers nobody can trace.
  assert.match(
    validateFilmArticle(theTrumanShowArticle, trumanArticleContext({
      resolveMeasurement: undefined,
    })).join("\n"),
    /require a measurement dataset/,
  );
});

test("Film 001 article is signed, and the publish gate still needs a signature", () => {
  // The shipped text carries a signature issued on delegated authority: the
  // editor authorised the date, the data says so, and the two never separate.
  assert.equal(theTrumanShowArticle.byline.reviewedAt, "2026-10-28");
  assert.equal(theTrumanShowArticle.byline.signatureBasis, "DELEGATED");
  assert.deepEqual(
    validateFilmArticle(theTrumanShowArticle, trumanArticleContext({ published: true })),
    [],
    "a signed article passes the publication gate",
  );

  // The gate is real: an unsigned text cannot be published.
  const unsigned = structuredClone(theTrumanShowArticle);
  delete unsigned.byline.reviewedAt;
  delete unsigned.byline.signatureBasis;
  assert.match(
    validateFilmArticle(unsigned, trumanArticleContext({ published: true })).join("\n"),
    /requires an editorial signature \(reviewedAt\)/,
  );

  // A date with no stated authority is an anonymous date, not a signature.
  const anonymous = structuredClone(theTrumanShowArticle);
  delete anonymous.byline.signatureBasis;
  assert.match(
    validateFilmArticle(anonymous, trumanArticleContext()).join("\n"),
    /reviewedAt requires signatureBasis/,
  );

  // A basis with no date is a promise, not a signature.
  const promised = structuredClone(theTrumanShowArticle);
  delete promised.byline.reviewedAt;
  assert.match(
    validateFilmArticle(promised, trumanArticleContext()).join("\n"),
    /signatureBasis is meaningless without reviewedAt/,
  );

  // And a signature cannot predate the draft it signs.
  const backdated = structuredClone(theTrumanShowArticle);
  backdated.byline.reviewedAt = "2026-10-01";
  assert.match(
    validateFilmArticle(backdated, trumanArticleContext()).join("\n"),
    /reviewedAt cannot precede draftedAt/,
  );
});

test("Film 001 article spoiler gating hides a suffix, never a hole", () => {
  const none = projectArticleSections(theTrumanShowArticle, "NONE");
  assert.deepEqual(none.visibleSections.map((section) => section.number), [1]);
  assert.equal(none.nextHiddenLevel, "MINOR");
  assert.equal(none.hiddenSections, theTrumanShowArticle.sections.length - 1);

  // Derive the expectation from the levels themselves: the rule is "a suffix
  // is hidden", not "these exact numbers". Adding a section must not need a
  // test edit, and a level regression must fail here.
  const readableAt = (limit: "MINOR" | "ENDING") =>
    theTrumanShowArticle.sections
      .filter((section) => canRevealSpoiler(limit, section.spoilerLevel))
      .map((section) => section.number);

  const minor = projectArticleSections(theTrumanShowArticle, "MINOR");
  assert.deepEqual(minor.visibleSections.map((section) => section.number), readableAt("MINOR"));

  const ending = projectArticleSections(theTrumanShowArticle, "ENDING");
  assert.deepEqual(ending.visibleSections.map((section) => section.number), readableAt("ENDING"));
  assert.equal(
    ending.hiddenSections,
    theTrumanShowArticle.sections.length - readableAt("ENDING").length,
  );

  const full = projectArticleSections(theTrumanShowArticle, "FULL");
  assert.equal(full.hiddenSections, 0);
  assert.equal(full.visibleSections.length, theTrumanShowArticle.sections.length);
  assert.equal(full.nextHiddenLevel, undefined);

  assert.ok(articleReadingMinutes(theTrumanShowArticle) >= 5);
});

test("article reading estimate measures only projected main prose", () => {
  const article = structuredClone(theTrumanShowArticle);
  const none = projectArticleSections(article, "NONE");
  const full = projectArticleSections(article, "FULL");
  const visibleWords = countArticleWords(article, none);
  assert.ok(visibleWords > 0 && visibleWords < countArticleWords(article, full));
  assert.ok(articleReadingMinutes(article, none) < articleReadingMinutes(article, full));
  assert.equal(countArticleWords(article, full), countArticleWords(article));

  // Changing hidden prose and the closing must not change the NONE estimate.
  const hidden = article.sections.find((section) => section.spoilerLevel !== "NONE");
  assert.ok(hidden);
  hidden.blocks.push({ kind: "paragraph", id: "test-hidden-prose", text: "hidden ".repeat(1000) });
  assert.ok(article.closing);
  article.closing.text = "hidden ".repeat(1000);
  assert.equal(countArticleWords(article, projectArticleSections(article, "NONE")), visibleWords);
  assert.ok(countArticleWords(article, projectArticleSections(article, "FULL")) > countArticleWords(theTrumanShowArticle));
});

test("Film 001 article prose carries no claim the module audit refuted", () => {
  const prose: string[] = [];
  for (const section of theTrumanShowArticle.sections) {
    for (const block of section.blocks) {
      if (block.kind === "paragraph" || block.kind === "pullquote" || block.kind === "subhead") {
        prose.push(block.text);
      }
    }
  }
  const text = prose.join(" ");
  for (const refuted of ["наушник", "булавк", "личный дождь"]) {
    assert.equal(
      text.toLowerCase().includes(refuted),
      false,
      `article prose still carries the refuted claim "${refuted}"`,
    );
  }
});

test("Film 001 article keeps the five disputed topics inside the corrections table", () => {
  const corrections = theTrumanShowArticle.sections
    .flatMap((section) => section.blocks)
    .find((block) => block.kind === "corrections");
  assert.ok(corrections && corrections.kind === "corrections");
  assert.equal(corrections.rows.length, 7, "five topics; the kitchen topic is separated into three checkable parts");

  // The piece may *discuss* a corrected claim in prose (that is the point of the
  // section), but the correction itself must live in the table, with a source:
  // evidence for a rewritten fact and nothing hanging unsupported.
  //
  // This test used to require exactly one `absentFromMaster` row. That row was
  // the rain, and it was wrong: the beat is in the film. A correction may still
  // declare a beat absent, but nothing in this article does, and a new absence
  // claim has to bring its own reason — so the count is asserted at zero.
  assert.equal(
    corrections.rows.filter((row) => row.absentFromMaster).length,
    0,
    "no correction declares a beat absent: the last one was a misreading",
  );
  for (const row of corrections.rows) {
    assert.ok(row.commonClaim.length > 0 && row.onScreen.length > 0);
    assert.ok(
      Boolean(row.evidenceId || row.evidenceIds?.length || row.measurement) !== Boolean(row.absentFromMaster),
      `${row.id}: a correction cites evidence or declares absence, never both`,
    );
  }

  // The rain row is the regression this file exists for: it used to say the
  // episode does not exist. It must now point at a canonical record that does.
  const rainRow = corrections.rows.find((row) => row.id === "truman-article-correction-rain");
  assert.ok(rainRow, "the rain correction must stay in the table");
  assert.equal(rainRow.evidenceId, "truman-ev-rain");
  assert.equal(/нет ни в одной|отсутству/i.test(rainRow.onScreen), false, "the rain row must not claim absence");

  const claims = corrections.rows.map((row) => row.commonClaim.toLowerCase()).join(" | ");
  for (const marker of ["дождь", "нож", "полос", "пальц", "подкоп"]) {
    assert.ok(claims.includes(marker), `corrections table lost the "${marker}" claim`);
  }

  // Every row points to a record that states what the available material can
  // and cannot establish; a pointer is not proof of a film-wide absence.
  const evidenceIds = new Set((theTrumanShowCanonicalPackage.evidence ?? []).map((item) => item.id));
  for (const row of corrections.rows) {
    for (const id of [...(row.evidenceId ? [row.evidenceId] : []), ...(row.evidenceIds ?? [])]) {
      assert.ok(evidenceIds.has(id), `${row.id}: unknown evidence ${id}`);
    }
  }
});

test("Film 001 measured timing dataset is internally consistent", () => {
  assert.equal(trumanMasterTimingTotals.detectedTransitions, 1019);
  assert.equal(trumanMasterTimingTotals.subtitleCues, 695);
  assert.equal(trumanMasterTimingTotals.runtimeSecondsPerDetectedTransition, 6.06);
  assert.equal(trumanMasterTimingTotals.adjacentTransitionGapCount, 1018);
  assert.equal(trumanMasterTimingTotals.meanSecondsBetweenTransitions, 5.64);
  const totalsView = describeTrumanMeasurement({ table: "totals", id: "master" });
  assert.ok(totalsView);
  assert.match(totalsView.secondary, /695 записей субтитров/);
  assert.match(totalsView.detail, /длительность файла \/ число обнаружений: 6,06 с/);
  assert.match(totalsView.detail, /1 018 промежуткам между соседними обнаружениями: 5,64 с/);
  assert.doesNotMatch(totalsView.secondary, /строк|реплик/);
  const windowView = describeTrumanMeasurement({ table: "window", id: "library" });
  assert.match(windowView?.secondary ?? "", /начавшихся записей субтитров/);
  const silenceView = describeTrumanMeasurement({ table: "silence", id: "silence-01" });
  assert.match(silenceView?.detail ?? "", /нет действующих записей субтитров; звук не проверен/);

  for (const window of trumanMasterWindows) {
    assert.ok(window.to > window.from, `${window.id}: window must move forward`);
    assert.ok(
      Math.abs(window.to - window.from - window.durationSeconds) < 0.001,
      `${window.id}: duration must match its bounds`,
    );
    assert.ok(window.startSceneId, `${window.id}: window must resolve to a scene`);
  }

  // Ranked longest-first: the article's "longest hold" claim depends on it.
  for (let index = 1; index < trumanMasterHolds.length; index += 1) {
    assert.ok(
      trumanMasterHolds[index - 1].durationSeconds >= trumanMasterHolds[index].durationSeconds,
      "holds must stay sorted by duration",
    );
  }
  assert.equal(trumanMasterHolds[0].id, "hold-01");
  assert.ok(trumanMasterHolds[0].durationSeconds > 120);
  assert.ok(trumanMasterSilences[0].durationSeconds > 240);
  assert.ok(trumanMasterSilences[0].detectedTransitions > 0);

  // Every measurement the article points at must render.
  for (const section of theTrumanShowArticle.sections) {
    for (const block of section.blocks) {
      if (block.kind === "measurement") {
        assert.ok(describeTrumanMeasurement(block.measurement), `${block.id}: no view`);
      }
      if (block.kind === "measurement-table") {
        for (const row of block.rows) {
          assert.ok(describeTrumanMeasurement(row.measurement), `${row.id}: no view`);
        }
      }
    }
  }

  // The generated dataset must still describe the template its article assumes.
  const library = trumanMasterWindows.find((window) => window.id === "library");
  assert.ok(library);
  assert.equal(library.detectedTransitions, 0);
  assert.equal(library.startSceneId, "truman-sc-lauren-sylvia");

  assert.equal(formatMasterTimecode(1320), "22:00");
  assert.equal(formatMasterTimecode(5755.382), "95:55");
});

test("a measured window is described by what was measured, not by the chapter it sits in", () => {
  const hold = trumanMasterHolds[0];
  const reunion = theTrumanShowCanonicalPackage.evidence?.find(
    (record) => record.id === "truman-ev-reunion",
  );
  assert.ok(hold && reunion?.timestampSeconds);
  // The sampled embrace is approximately at 59:51; the longest hold ends at 57:27.
  // Naming that hold «возвращение отца» was an attribution the data contradicts.
  assert.ok(
    reunion.timestampSeconds > hold.to,
    "the reunion sits outside the longest hold; the article may not name the hold after it",
  );
  const holdView = describeTrumanMeasurement({ table: "hold", id: hold.id });
  assert.equal(holdView?.title, "Самый длинный отрезок без обнаруженного перехода");

  // The 46:29–47:34 window is the repeating-street beat inside the scene the
  // inventory itself names for the flowers and the dented beetle — not a manhunt.
  const panic = trumanMasterWindows.find((window) => window.id === "panic");
  assert.ok(panic);
  assert.equal(panic.startSceneId, "truman-sc-lady-flowers-dented-beetle");
  const panicView = describeTrumanMeasurement({ table: "window", id: panic.id });
  assert.ok(panicView);
  assert.ok(!/идёт|переполох/i.test(panicView.title), "the label may not invent a manhunt");

  // Figures the prose prints must be the figures the dataset holds.
  const wall = trumanMasterWindows.find((window) => window.id === "wall");
  assert.ok(wall);
  const perMinute = (transitions: number, seconds: number) =>
    (transitions / seconds) * 60;
  const panicRate = perMinute(panic.detectedTransitions, panic.durationSeconds);
  const wallRate = perMinute(wall.detectedTransitions, wall.durationSeconds);
  assert.ok(panicRate / wallRate > 4 && panicRate / wallRate < 4.3, "the ratio is ~4.2");
  // The rates are derived in the view, not typed into prose: prose may not carry a
  // measured number, and a reader comparing a 65-second window with a 4-minute one
  // should not have to divide.
  const panicDetail = describeTrumanMeasurement({ table: "window", id: "panic" })?.detail ?? "";
  const wallDetail = describeTrumanMeasurement({ table: "window", id: "wall" })?.detail ?? "";
  assert.match(panicDetail, /28,6 перехода в минуту/);
  assert.match(wallDetail, /6,8 перехода в минуту/);
  const articleText = JSON.stringify(theTrumanShowArticle);
  assert.ok(!/\d,\d перехода в минуту/.test(articleText), "rates are rendered, not typed");
  // Four chosen windows cannot establish the film's maximum cutting rate.
  assert.ok(!articleText.includes("максимальный темп"));
  // Nor may a detection count be reported as a continuously moving camera.
  assert.ok(!articleText.includes("одна камера, один план"));
  assert.ok(!articleText.includes("монтаж не вмешивается"));

  // What the script counted is subtitle cues, and the interface now says so.
  assert.match(panicView.secondary, /начавшихся записей субтитров/);
  const silenceView = describeTrumanMeasurement({ table: "silence", id: "silence-01" });
  assert.match(silenceView?.detail ?? "", /нет действующих записей субтитров; звук не проверен/);
});

test("Film 001 measurement figures add up: end minus start equals the printed length", () => {
  const toSeconds = (timecode: string) => {
    const [minutes, seconds] = timecode.split(":").map(Number);
    return minutes * 60 + seconds;
  };

  const holdsAndSilences = [
    ...trumanMasterHolds.map((hold) => ({ table: "hold" as const, id: hold.id })),
    ...trumanMasterSilences.map((silence) => ({ table: "silence" as const, id: silence.id })),
  ];

  for (const ref of holdsAndSilences) {
    const view = describeTrumanMeasurement(ref);
    assert.ok(view, `${ref.table}/${ref.id}: no view`);
    const bounds = view.detail.match(/^(\d+:\d{2})–(\d+:\d{2})/);
    assert.ok(bounds, `${ref.table}/${ref.id}: detail has no span`);
    assert.equal(
      toSeconds(bounds[2]) - toSeconds(bounds[1]),
      toSeconds(view.primary),
      `${ref.table}/${ref.id}: printed span and printed length disagree`,
    );
  }

  for (const window of trumanMasterWindows) {
    const view = describeTrumanMeasurement({ table: "window", id: window.id });
    assert.ok(view && /^\d+:\d{2}–\d+:\d{2}/.test(view.detail), `${window.id}: window has no span`);
    assert.ok(!/undefined|NaN/.test(`${view.primary} ${view.secondary} ${view.detail}`));
  }
});

/* ------------------------------------------------------------------------- *
 * Film 001 — module prose audit.
 *
 * The article layer has structural guards; the module layer needs editorial
 * ones. These tests encode what the audit in docs/51 found: research-era
 * garbling, a prop misidentified as a knife, a lapel button attributed to the
 * wrong character, and an «earpiece» nobody could source.
 * ------------------------------------------------------------------------- */

type ProseString = { path: string; moduleKind: string; key: string; text: string };

function collectModuleStrings(
  value: unknown,
  moduleKind: string,
  path: string,
  out: ProseString[],
): void {
  if (typeof value === "string") {
    const key = path.split(".").at(-1) ?? "";
    out.push({ path, moduleKind, key, text: value });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectModuleStrings(item, moduleKind, `${path}[${index}]`, out));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      collectModuleStrings(item, moduleKind, `${path}.${key}`, out);
    }
  }
}

function packageProse(): ProseString[] {
  const out: ProseString[] = [];
  for (const filmModule of theTrumanShowCanonicalPackage.modules) {
    collectModuleStrings(filmModule, filmModule.kind, filmModule.id, out);
  }
  return out;
}

test("Film 001 module prose carries no research-era garbling", () => {
  // Typos and half-words that survived the promotion untouched.
  const garbled = ["вшейт", "немошен", "переназ", "сопережевании", "Аланис", "Ханна Гилл", "Omnicom"];
  const offenders = packageProse().filter((item) =>
    garbled.some((needle) => item.text.toLowerCase().includes(needle.toLowerCase())),
  );
  assert.deepEqual(
    offenders.map((item) => `${item.path}: ${item.text.slice(0, 80)}`),
    [],
  );
});

test("Film 001 modules attribute disputed details without claiming global absence", () => {
  // A sample is not a continuous master review. The tunnel and headline are
  // attributed to sources and qualified by the actual coverage, not declared
  // absent from the entire film. Other disputed details cannot become facts.
  const disputed = ["наушник", "подкоп", "кто нуждается в европе", "who needs europe", "личный дождь", "булавк"];
  const offenders = packageProse().filter((item) => {
    const text = item.text.toLowerCase();
    if (!disputed.some((needle) => text.includes(needle))) return false;
    if (item.moduleKind !== "sources-method") return true;
    if (item.key === "href" || item.key === "label") return false;
    if (text.includes("подкоп")) {
      return !/пересказ утверждает.*выборочные наблюдения.*не подтверждают.*не доказывают отсутствия/.test(text);
    }
    if (text.includes("who needs europe") || text.includes("кто нуждается в европе")) {
      return !/конспект перечисляет.*выборочном кадре.*не исключает/.test(text);
    }
    return !/в источнике.*не подтверждено/.test(text);
  });

  assert.deepEqual(
    offenders.map((item) => `${item.path}: ${item.text.slice(0, 90)}`),
    [],
  );
});

test("Film 001 modules attribute the lapel button and the grater to the right people", () => {
  const prose = packageProse();
  const byId = (id: string) => prose.filter((item) => item.path.includes(id));

  const sylvia = byId("truman-ch-sylvia").map((item) => item.text).join(" ");
  assert.equal(
    /как всё это закончится|how's it going to end/i.test(sylvia),
    false,
    "the «HOW'S IT GOING TO END?» button belongs to Truman's basement, not to Sylvia",
  );

  const merylRelationship = byId("truman-rel-knife").map((item) => item.text).join(" ");
  assert.equal(/нож/i.test(merylRelationship), false, "the selected tool frames do not establish a knife or its absence in the whole scene");
});

test("Film 001 post-lock evidence additions are ledgered and counted", () => {
  const canonicalIds = new Set((theTrumanShowCanonicalPackage.evidence ?? []).map((item) => item.id));
  const ledgered = new Map(
    trumanPostLockEvidenceVerifications.map((record) => [record.evidenceId, record]),
  );

  assert.deepEqual(
    [...trumanCanonicalEvidenceSummary.postLock].sort(),
    [...ledgered.keys()].sort(),
    "every post-lock record must have a post-lock ledger entry and vice versa",
  );

  for (const id of trumanCanonicalEvidenceSummary.postLock) {
    assert.ok(canonicalIds.has(id), `${id}: post-lock record is missing from the package`);
    assert.ok(
      (trumanCanonicalEvidenceSummary.added as readonly string[]).includes(id),
      `${id}: post-lock records are also records without a research counterpart`,
    );
    const record = ledgered.get(id);
    assert.ok(record);
    assert.equal(record.status, id === "truman-ev-sail-139" ? "VISUAL_CONFIRMED" : "TRANSCRIPT_CONFIRMED", `${id}: material-specific post-lock proof`);
    assert.ok(record.frames.length > 0, `${id}: no observed second`);
  }

  // The research-era ledger stays pinned to its own 39 records.
  assert.equal(trumanVisualVerificationSummary.records, 39);
  assert.equal(trumanPostLockEvidenceSummary.visualConfirmed, 1);
  assert.equal(trumanPostLockEvidenceSummary.records, trumanPostLockEvidenceSummary.transcriptConfirmed + trumanPostLockEvidenceSummary.visualConfirmed);
});

test("Film 001 characters answer every docs/03 §5 question for a locked edition", () => {
  const charactersModule = theTrumanShowCanonicalPackage.modules.find(
    (module): module is CharactersModule => module.kind === "characters",
  );
  assert.ok(charactersModule, "the canonical package has a characters module");

  const presentations = Object.keys(characterPresentationLabels);
  const identifications = Object.keys(identificationLabels);
  const credibilities = Object.keys(arcCredibilityLabels);

  for (const character of charactersModule.characters) {
    assert.ok(character.presentation, `${character.id}: presentation`);
    assert.ok(character.identification, `${character.id}: identification`);
    assert.ok(character.loyalties?.trim(), `${character.id}: loyalties`);
    assert.ok(character.unchanged?.trim(), `${character.id}: unchanged`);

    const arc = character.arcCredibility;
    if (!arc) assert.fail(`${character.id}: arcCredibility`);
    assert.ok(arc.note.trim(), `${character.id}: arcCredibility.note`);

    assert.ok(presentations.includes(character.presentation), `${character.id}: unknown presentation`);
    assert.ok(identifications.includes(character.identification), `${character.id}: unknown identification`);
    assert.ok(credibilities.includes(arc.level), `${character.id}: unknown credibility`);
  }

  // Every label has to render, or the card silently prints an enum value.
  for (const value of presentations) assert.ok(characterPresentationLabels[value as never]);
  for (const value of identifications) assert.ok(identificationLabels[value as never]);
  for (const value of credibilities) assert.ok(arcCredibilityLabels[value as never]);
});

test("Film 001 spoiler projection keeps the profile measurements and drops the interpretation", () => {
  const charactersModule = theTrumanShowCanonicalPackage.modules.find(
    (module): module is CharactersModule => module.kind === "characters",
  );
  assert.ok(charactersModule);

  const projected = projectFilmModule(charactersModule, "NONE");
  assert.ok(projected && projected.kind === "characters");

  for (const character of projected.characters) {
    assert.ok(character.presentation, `${character.id}: presentation survives the spoiler gate`);
    assert.ok(character.identification, `${character.id}: identification survives the spoiler gate`);
    assert.ok(character.loyalties, `${character.id}: loyalties survive the spoiler gate`);
    assert.equal(character.believes, undefined, `${character.id}: interpretation stays hidden`);
    assert.equal(character.unchanged, undefined, `${character.id}: arc reading stays hidden`);
    assert.equal(character.arcCredibility, undefined, `${character.id}: arc verdict stays hidden`);
  }
});

test("Film 001 module order follows the analytical order of docs/03 §3", () => {
  const order = [
    "story",
    "characters",
    "relationship",
    "family-youth",
    "meaning",
    "teaching-signals",
    "craft",
    "autopsy",
    "decision",
    "moral-analysis",
    "permission",
    "biblical-synthesis",
    "final-synthesis",
    "sources-method",
  ];

  // Repeats (one module per relationship) are allowed; the first appearance is what orders.
  const actual = [...new Set(theTrumanShowCanonicalPackage.modules.map((module) => module.kind))];
  const expected = order.filter((kind) => actual.includes(kind as never));
  assert.deepEqual(actual, expected, "modules read in the documented order: analysis, then norms, then synthesis");

  const numbers = theTrumanShowCanonicalPackage.modules.map((module) => {
    const match = /^(\d+)\s*\//.exec(module.eyebrow ?? "");
    assert.ok(match, `${module.id}: eyebrow carries its reading position`);
    return Number(match[1]);
  });
  assert.deepEqual(
    numbers,
    [...numbers].sort((a, b) => a - b),
    "eyebrow numbers never run backwards",
  );
});

test("Film 001 article sections link only to modules the reader can open", () => {
  const article = structuredClone(theTrumanShowArticle);
  const method = article.sections.find((section) => section.id === "truman-article-method");
  assert.ok(method);
  assert.deepEqual(method.moduleIds, ["truman-mod-sources"]);
  assert.deepEqual(validateFilmArticle(article, trumanArticleContext()), []);

  // A section may not point at a module that sits behind a higher spoiler gate.
  method.moduleIds = ["truman-mod-final"];
  assert.match(
    validateFilmArticle(article, trumanArticleContext()).join("\n"),
    /truman-article-method: module "truman-mod-final" needs spoiler level "FULL", above the section's "NONE"/,
  );

  // Nor at a module that does not exist.
  method.moduleIds = ["truman-mod-does-not-exist"];
  assert.match(
    validateFilmArticle(article, trumanArticleContext()).join("\n"),
    /unknown module id "truman-mod-does-not-exist"/,
  );

  // And without a module index the check fails closed instead of passing silently.
  method.moduleIds = ["truman-mod-sources"];
  assert.match(
    validateFilmArticle(article, trumanArticleContext({ moduleLevels: undefined })).join("\n"),
    /module links require the package's module levels/,
  );

  // An empty list is a silent way of saying nothing: rejected rather than ignored.
  method.moduleIds = [];
  assert.match(
    validateFilmArticle(article, trumanArticleContext()).join("\n"),
    /moduleIds must name at least one module/,
  );

  // The same module twice would render as two identical links.
  method.moduleIds = ["truman-mod-sources", "truman-mod-sources"];
  assert.match(
    validateFilmArticle(article, trumanArticleContext()).join("\n"),
    /module "truman-mod-sources" is linked twice/,
  );

  // One bad id among good ones is still a broken link, not a warning.
  method.moduleIds = ["truman-mod-sources", "truman-mod-does-not-exist"];
  const mixed = validateFilmArticle(article, trumanArticleContext()).join("\n");
  assert.match(mixed, /unknown module id "truman-mod-does-not-exist"/);
  assert.doesNotMatch(mixed, /module "truman-mod-sources"/);

  // A section may read alongside more than one module: the shipped comparison of
  // marriage and friendship names both, and both open at the section's level.
  const bonds = theTrumanShowArticle.sections.find((section) => section.id === "truman-article-bonds");
  assert.ok(bonds);
  assert.deepEqual(bonds.moduleIds, ["truman-mod-relationship", "truman-mod-friendship"]);

  // Every shipped section that names modules names real ones, and never repeats.
  const levels = trumanArticleContext().moduleLevels as Map<string, string>;
  for (const section of theTrumanShowArticle.sections) {
    const ids = section.moduleIds ?? [];
    assert.equal(new Set(ids).size, ids.length, `${section.id}: module links must be unique`);
    for (const moduleId of ids) {
      assert.ok(levels.has(moduleId), `${section.id}: ${moduleId} is not a module of this package`);
    }
  }
});

test("Film 001 page metadata describes the page, not the site, and cannot spoil the ending", () => {
  const shareAsset = getFilmShareAsset("the-truman-show");
  assert.ok(shareAsset, "Film 001 has its own share art");
  const shareImage = shareImageFromAsset(shareAsset);
  assert.ok(shareImage);
  assert.equal(shareImage.url, "/og/truman-show-share.jpg");
  assert.equal(shareImage.width, 1200);
  assert.equal(shareImage.height, 630);
  assert.ok(shareImage.alt.length > 40, "share art carries a real alternative text");

  const filmPage = filmPageMetadata(theTrumanShowCanonicalPackage, shareImage);
  assert.equal(filmPage.title, "Шоу Трумана");
  assert.equal(filmPage.openGraph.url, "/films/the-truman-show");
  assert.equal(filmPage.openGraph.type, "article");
  assert.equal(
    filmPage.description,
    `Шоу Трумана (1998) — ${theTrumanShowCanonicalPackage.film.premise}`,
  );
  // A published description may not carry the ending: the premise stops at the first
  // anomaly, before the sea, the wall and the door.
  assert.doesNotMatch(filmPage.description, /финал|дверь|стен|море|уходит|выбирается/i);
  assert.equal(filmPage.twitter.title, filmPage.openGraph.title);
  // A page-level openGraph replaces the layout's object, images included: the
  // card must still carry artwork, or shares go out with no picture at all.
  assert.equal(filmPage.openGraph.images.length, 1);
  assert.equal(filmPage.openGraph.images[0].url, "/og/truman-show-share.jpg");
  assert.equal(filmPage.twitter.images[0], "/og/truman-show-share.jpg");
  assert.equal(filmPage.openGraph.siteName, "Глубокие воды");

  // A film without its own art still gets a card: the site image, never nothing.
  const siteFallback = filmPageMetadata(theTrumanShowCanonicalPackage);
  assert.equal(siteFallback.openGraph.images[0].url, "/og-home.png");
  assert.equal(siteFallback.twitter.images[0], "/og-home.png");

  const articlePage = articlePageMetadata(theTrumanShowCanonicalPackage, shareImage);
  assert.ok(articlePage);
  assert.equal(articlePage.openGraph.url, "/films/the-truman-show");
  assert.equal(
    articlePage.openGraph.images[0].url,
    "/og/truman-show-share.jpg",
    "the readable layer shares the film's own card",
  );
  // The snippet is either the standfirst fitted to the search result, or the
  // article's own declared snippet — never a summary written somewhere else.
  assert.equal(
    articlePage.description,
    fitDescription(theTrumanShowArticle.seoDescription ?? theTrumanShowArticle.standfirst),
    "the share card carries the standfirst (or its declared snippet) and nothing else",
  );
  assert.equal(articlePage.description.length <= 160, true);
  assert.equal(articlePage.title.length <= 49, true);
  // The film is named once. The old title said "Шоу Трумана" twice and ran 90
  // characters, which is two failures in one string.
  assert.equal(
    articlePage.title.split("Шоу Трумана").length - 1,
    1,
    "the film is named once in the title",
  );

  // A share card has no spoiler control next to it, so nothing above MINOR may
  // reach it: not a heading, not a section standfirst, not a block.
  const readableAtMinor = theTrumanShowArticle.sections
    .filter((section) => canRevealSpoiler("MINOR", section.spoilerLevel))
    .map((section) => section.id);
  const hiddenText = theTrumanShowArticle.sections
    .filter((section) => !readableAtMinor.includes(section.id))
    .flatMap((section) => [section.heading, section.standfirst ?? ""])
    .filter((value) => value.length > 24);
  for (const value of hiddenText) {
    assert.equal(
      articlePage.description.includes(value),
      false,
      `share card must not quote the hidden section "${value.slice(0, 40)}…"`,
    );
  }

  // A package without an article has no article card at all.
  assert.equal(articlePageMetadata(theTrumanShowDraftPackage), undefined);
});

test("dark palette keeps every text token above WCAG AA contrast", () => {
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  const value = (name: string): string => {
    const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(tokens);
    assert.ok(match, `token --${name} must be a hex colour so contrast is checkable`);
    return match[1].toLowerCase();
  };

  const luminance = (hex: string): number => {
    const channels = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
    const linear = channels.map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const contrast = (foreground: string, background: string): number => {
    const [a, b] = [luminance(foreground), luminance(background)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };

  // Every ink step is used for text at 0.68–1rem (meta labels, timecodes, table
  // heads), so the normal-text threshold applies to all four.
  const surfaces = ["surface-canvas", "surface-1", "surface-2", "surface-3", "surface-warm"];
  for (const ink of ["ink-1", "ink-2", "ink-3", "ink-4"]) {
    for (const surface of surfaces) {
      const ratio = contrast(value(ink), value(surface));
      assert.ok(
        ratio >= 4.5,
        `--${ink} on --${surface} is ${ratio.toFixed(2)}:1, below the 4.5:1 needed for normal text`,
      );
    }
  }

  // Media is not a token-coloured canvas: bound every possible source-image pixel.
  const scrim = /--surface-media-caption:\s*rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(tokens);
  assert.ok(scrim, "media caption scrim must expose its actual RGBA for verification");
  const alpha = Number(scrim[4]);
  assert.ok(alpha > 0 && alpha <= 1);
  const worstBackground = "#" + scrim.slice(1, 4).map(channel =>
    Math.ceil(Number(channel) * alpha + 255 * (1 - alpha)).toString(16).padStart(2, "0"),
  ).join("");
  for (const ink of ["ink-1", "ink-2", "ink-3"]) {
    assert.ok(contrast(value(ink), worstBackground) >= 4.5, `--${ink} over brightest possible media caption`);
  }
  const heroCss = readFileSync("src/styles/home/hero.css", "utf8");
  const workbenchCss = readFileSync("src/components/analysis-workbench.module.css", "utf8");
  for (const [css, selector] of [[heroCss, "frameMeta"], [heroCss, "frameCaption"], [workbenchCss, "frameMeta"]]) {
    const block = new RegExp(`\\.${selector}\\s*\\{([^}]+)\\}`).exec(css);
    assert.ok(block?.[1].includes("background: var(--surface-media-caption)"), `${selector} keeps image-independent text backing`);
  }

  // Accents: restoration is a text colour, fracture is not — it is far too dark
  // for text on this palette and may only be used for lines and fills.
  for (const surface of surfaces) {
    const ratio = contrast(value("accent-restoration"), value(surface));
    assert.ok(ratio >= 4.5, `--accent-restoration on --${surface} is ${ratio.toFixed(2)}:1`);
  }
  assert.ok(
    contrast(value("accent-fracture"), value("surface-canvas")) < 3,
    "--accent-fracture is a structural colour: if it ever becomes legible as text, this guard should be revisited along with a contrast fix",
  );

  const stylesheets = readdirSync("src/styles", { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".css"))
    .map((file) => [file, readFileSync(`src/styles/${file}`, "utf8")] as const);
  // `(?<![-a-z])` keeps `border-color`/`background-color` out of the text check.
  const fractureAsText = stylesheets.filter(([, css]) =>
    /(?<![-a-z])color:\s*var\(--accent-fracture\)/.test(css),
  );
  assert.deepEqual(
    fractureAsText.map(([file]) => file),
    [],
    "--accent-fracture must not be used as a text colour: it fails contrast on the dark palette",
  );
});

test("Film 001 share art is declared, validated and shaped like a card", () => {
  // One declaration feeds two readers: the visual-asset registry (validation)
  // and the page metadata (og:image). The suite reads the same module, so a
  // broken manifest fails here rather than at share time.
  assert.equal(filmShareAssets.length, 2, "the film has a card and the dossier has a cover");
  const asset = getFilmShareAsset("the-truman-show");
  assert.ok(asset);
  assert.deepEqual(validateVisualAssetManifest(asset), []);
  assert.equal(asset.role, "social");
  assert.equal(asset.filmSlug, "the-truman-show");
  assert.equal(asset.decorative, undefined, "share art is informative, so it carries alt text");
  assert.ok(asset.alt.length > 40);

  const shareCard = asset.variants.find((variant) => variant.purpose === "share-card");
  assert.ok(shareCard, "a share card variant is what og:image may point at");
  assert.equal(shareCard.width, 1200);
  assert.equal(shareCard.height, 630);
  assert.equal(shareCard.format, "jpg");

  // Every variant shares one aspect ratio, and the declared one is the card's.
  for (const variant of asset.variants) {
    assert.ok(
      Math.abs(variant.width / variant.height - asset.aspectRatio) / asset.aspectRatio <= 0.015,
      `${variant.id} must keep the manifest aspect ratio`,
    );
  }
  assert.ok(
    asset.variants.some((variant) => variant.purpose === "display" && !variant.minTier),
    "the static fallback needs a display variant open to LITE",
  );

  // Generated art must be able to say where it came from.
  assert.equal(asset.provenance.sourceKind, "generated");
  assert.ok(asset.provenance.promptVersion);
  assert.ok(asset.provenance.createdAt);

  // A film without art resolves to nothing and falls back to the site card.
  assert.equal(getFilmShareAsset("no-such-film"), undefined);
});

// The days this dossier's sources were actually opened, in order. Adding a
// source from a new session means adding its date here first.
// Variety, Gutenberg and the current archive page were reopened on 2026-10-30 UTC.
// The 2026-11-03 sitting rechecked only these sources (docs/71).
const RESEARCH_SITTINGS = ["2026-10-28", "2026-10-29", "2026-10-30", "2026-11-03", "2026-11-04"];
const RECHECKED_ON_NOVEMBER_3 = new Set(["src-lozier", "src-markpshea"]);

const RECHECKED_ON_NOVEMBER_4 = new Set(["src-niccol-2002-interview","src-dga-weir-carrey","src-latimes-hopper-1997","src-index-hopper-1999","src-denofgeek-harris-role","src-glass-weir-1998-notes","src-glass-bfi-film-notes","src-bafta-1999-results","src-acmi-weir-2023","src-filmgent-10909"]);

test("Film 001 source tiers and confirmed claims use independent research", () => {
  const dossier = theTrumanShowProductionDossier;
  const map = new Map(dossier.sources.map((source) => [source.id, source]));
  const wikipedia = dossier.sources.filter((source) => source.id.startsWith("src-wikipedia-"));
  assert.equal(wikipedia.length, 8);
  for (const source of wikipedia) {
    assert.equal(source.tier, "TERTIARY", source.id + " is a tertiary lead");
  }
  const nov4 = dossier.sources.filter((source) => source.checkedOn === "2026-11-04");
  assert.equal(nov4.length, RECHECKED_ON_NOVEMBER_4.size);
  for (const source of nov4) {
    assert.ok(RECHECKED_ON_NOVEMBER_4.has(source.id), source.id + " must be documented");
  }
  const audited = ["claim-niccol-direct","claim-robin-williams","claim-hopper-cast","claim-hopper-two-days","claim-harris-hunchback","claim-cgi-upper-floors","claim-dallwitz-hired","claim-glass-cameo","claim-bafta-wins","claim-weir-irony","claim-day-count"];
  for (const id of audited) {
    const claim = dossier.claims.find((item) => item.id === id);
    assert.ok(claim, "retained claim " + id);
    assert.equal(claim.status, "CONFIRMED");
    assert.ok(claim.sourceIds.some((sourceId) => {
      const source = map.get(sourceId);
      return source && source.tier !== "TERTIARY" && !/(^|\.)wikipedia\.org$/u.test(new URL(source.url).hostname);
    }), id + " must have independently credible support");
  }
  const hopper = dossier.claims.find((claim) => claim.id === "claim-hopper-two-days");
  assert.ok(hopper?.text.includes("одном съёмочном дне"));
  assert.ok(!dossier.sections.some((section) => section.heading === "Семь имён на одну режиссёрскую ставку"));
  assert.doesNotMatch(JSON.stringify(dossier.sections), /пресс-джуне/);
});

test("Film 001 production dossier holds its own register", () => {
  const dossier = theTrumanShowProductionDossier;
  assert.deepEqual(validateProductionDossier(dossier), []);

  // The request was 50+ links, and a register that big has to stay honest:
  // mostly primary or secondary, with tertiary material capped.
  assert.ok(
    dossier.sources.length >= PRODUCTION_SOURCE_MINIMUM,
    `register carries ${dossier.sources.length} sources, floor is ${PRODUCTION_SOURCE_MINIMUM}`,
  );
  const tertiary = dossier.sources.filter((source) => source.tier === "TERTIARY").length;
  const primary = dossier.sources.filter((source) => source.tier === "PRIMARY").length;
  assert.ok(primary >= 3, "a production history needs people who were there");
  assert.ok(tertiary / dossier.sources.length <= PRODUCTION_TERTIARY_MAX_SHARE);

  // Every URL is a real https document, and none of them is our own site or a
  // search engine — a "source" that finds sources is not a source.
  const hosts = new Set<string>();
  for (const source of dossier.sources) {
    const url = new URL(source.url);
    assert.equal(url.protocol, "https:");
    hosts.add(url.host);
    assert.equal(/google|bing|duckduckgo|yandex|localhost|127\.0\.0\.1/.test(url.host), false);
    // Each entry records the day it was actually opened.
    assert.ok(
      RESEARCH_SITTINGS.includes(source.checkedOn),
      `${source.id} claims a check on ${source.checkedOn}, which is not a recorded sitting`,
    );
    if (source.checkedOn === "2026-11-03") {
      assert.ok(RECHECKED_ON_NOVEMBER_3.has(source.id), `${source.id} was not in the documented recheck`);
    }
    assert.ok(source.supports.length > 30, `${source.id}: supports must say what it backs`);
  }
  assert.ok(hosts.size > 25, "a register of 75 sources should not be 25 sites");

  // Sections read in order and each one carries something.
  assert.deepEqual(
    dossier.sections.map((section) => section.number),
    dossier.sections.map((_, index) => index + 1),
  );
  assert.equal(dossier.claims.filter((claim) => claim.status === "CONFIRMED").length > 60, true);
});

test("Film 001 production dossier never borrows the film's authority", () => {
  const dossier = theTrumanShowProductionDossier;
  const timecode = /(?<![\d:.])(\d{3,4}\.\d{3})(?![\d])/;

  // Production facts and measured film facts are different kinds of proof. The
  // guard is mechanical: no timecode may appear anywhere in this document.
  for (const claim of dossier.claims) {
    assert.equal(timecode.test(claim.text), false, `${claim.id}: timecode in a production claim`);
  }
  for (const section of dossier.sections) {
    const text = section.blocks
      .map((block) => JSON.stringify(block))
      .join(" ");
    assert.equal(timecode.test(text), false, `${section.id}: timecode in prose`);
  }

  // Nothing here may point at the evidence graph — that is the article's job.
  const serialized = JSON.stringify(dossier);
  assert.equal(serialized.includes("evidenceId"), false);
  assert.equal(serialized.includes("timestampSeconds"), false);

  // And the structure has no spoiler levels at all: the piece is written at a
  // single, spoiler-free level, which is a property of the data, not a promise.
  assert.equal(serialized.includes("spoilerLevel"), false);
});

test("Film 001 production dossier shows every claim it could not settle", () => {
  const dossier = theTrumanShowProductionDossier;
  const surfaced = new Map<string, string>();
  for (const section of dossier.sections) {
    for (const block of section.blocks) {
      if (block.kind !== "myths") continue;
      for (const row of block.rows) {
        assert.equal(surfaced.has(row.claimId), false, `${row.claimId} is surfaced twice`);
        surfaced.set(row.claimId, row.verdict);
      }
    }
  }

  const unsettled = dossier.claims.filter((claim) => claim.status !== "CONFIRMED");
  assert.ok(unsettled.length >= 5, "the dossier should admit at least a few unknowns");
  for (const claim of unsettled) {
    assert.ok(surfaced.has(claim.id), `${claim.id} (${claim.status}) is hidden from the reader`);
    assert.ok((surfaced.get(claim.id) ?? "").length > 40, `${claim.id}: a verdict, not a shrug`);
  }
  // A settled claim may not be smuggled into the myth register.
  for (const claimId of surfaced.keys()) {
    const claim = dossier.claims.find((candidate) => candidate.id === claimId);
    assert.ok(claim);
    assert.notEqual(claim.status, "CONFIRMED");
  }
});

test("Film 001 production dossier fails closed on the mistakes that matter", () => {
  const dossier = theTrumanShowProductionDossier;
  const errorsOf = (mutate: (copy: typeof dossier) => void): string => {
    const copy = structuredClone(dossier);
    mutate(copy);
    return validateProductionDossier(copy).join("\n");
  };

  // A timecode is the one thing a production text may never carry.
  assert.match(
    errorsOf((copy) => {
      const claim = copy.claims[0];
      claim.text = `Сцена на 3226.152 выглядит иначе.`;
    }),
    /may not carry a timecode/,
  );

  // An unsourced claim is a rumour.
  assert.match(
    errorsOf((copy) => {
      copy.claims[0].sourceIds = [];
    }),
    /a claim needs at least one source/,
  );

  // CONFIRMED cannot rest on a wiki alone.
  assert.match(
    errorsOf((copy) => {
      copy.claims[0].sourceIds = ["src-simple-wiki"];
    }),
    /CONFIRMED needs at least one primary or secondary source/,
  );

  // A number in a table without a source.
  assert.match(
    errorsOf((copy) => {
      const facts = copy.sections.flatMap((section) => section.blocks).find((block) => block.kind === "facts");
      assert.ok(facts && facts.kind === "facts");
      facts.rows[0].sourceIds = [];
    }),
    /a number without a source is a rumour/,
  );

  // A disputed claim that is not shown to the reader.
  assert.match(
    errorsOf((copy) => {
      copy.sections = copy.sections.map((section) => ({
        ...section,
        blocks: section.blocks.filter((block) => block.kind !== "myths"),
      }));
    }),
    /must be surfaced in a myths block/,
  );

  // A settled claim cannot be presented as a myth.
  assert.match(
    errorsOf((copy) => {
      const myths = copy.sections.flatMap((section) => section.blocks).find((block) => block.kind === "myths");
      assert.ok(myths && myths.kind === "myths");
      myths.rows[0].claimId = "claim-treatment-1991";
    }),
    /is CONFIRMED — a settled claim does not belong in the myth register/,
  );

  // A URL that is not a document.
  assert.match(
    errorsOf((copy) => {
      copy.sources[0].url = "http://example.com/truman";
    }),
    /url must be an absolute https URL/,
  );
  assert.match(
    errorsOf((copy) => {
      copy.sources[1].url = copy.sources[0].url;
    }),
    /duplicate url/,
  );

  // A register that shrinks below the floor.
  assert.match(
    errorsOf((copy) => {
      copy.sources = copy.sources.slice(0, 10);
    }),
    new RegExp(`needs at least ${PRODUCTION_SOURCE_MINIMUM} sources`),
  );

  // And a source nobody cites is decoration, not a register.
  assert.match(
    errorsOf((copy) => {
      copy.claims = copy.claims.map((claim) => ({
        ...claim,
        sourceIds: claim.sourceIds.filter((id) => id !== "src-bfi-niccol"),
      }));
    }),
    /no claim uses this source|unknown source id/,
  );
});

test("the production registry and its page metadata agree with the data", () => {
  assert.deepEqual(validateProductionDossierRegistry(productionDossiers), []);
  assert.equal(productionDossiers.length, 1);
  assert.equal(getProductionDossier("the-truman-show")?.id, "truman-production-dossier");
  assert.equal(getProductionDossier("no-such-film"), undefined);

  const filmPackage = theTrumanShowCanonicalPackage;
  const dossier = theTrumanShowProductionDossier;
  const shareImage = shareImageFromAsset(getFilmShareAsset("the-truman-show")!);
  const page = productionPageMetadata(filmPackage, dossier, shareImage);

  assert.equal(page.openGraph.url, "/films/the-truman-show/making");
  assert.equal(page.openGraph.type, "article");
  assert.equal(
    page.description,
    fitDescription(dossier.seoDescription ?? dossier.standfirst),
    "the card carries the standfirst (or its declared snippet) and nothing else",
  );
  assert.equal(page.description.length <= 160, true);
  assert.equal(page.title.length <= 49, true);
  assert.equal(page.title.includes("история создания"), true, "the tab shows the short title");
  assert.equal(page.openGraph.images[0].url, "/og/truman-show-share.jpg");
  assert.equal(page.twitter.images[0], "/og/truman-show-share.jpg");
  assert.match(page.title, /Шоу Трумана/);

  // The standfirst is the share description, so it must not describe the film's
  // plot at all: it is the one string that travels without a spoiler control.
  assert.equal(/Труман (выходит|покидает|умирает)/.test(dossier.standfirst), false);
});

test("Film 001 production cover is a 16:9 hero that shares as the dossier", () => {
  const cover = getProductionCoverAsset("the-truman-show");
  assert.ok(cover, "the production dossier has its own cover");
  assert.equal(cover.role, "hero");
  assert.equal(cover.id, "truman-making-cover-01");
  assert.deepEqual(validateVisualAssetManifest(cover), []);
  assert.equal(cover.aspectRatio, 16 / 9);
  for (const variant of cover.variants) {
    assert.equal(
      Math.abs(variant.width / variant.height - 16 / 9) < 0.001,
      true,
      `${variant.id} must be exactly 16:9: ${variant.width}×${variant.height}`,
    );
  }

  // The film card and the dossier cover are different pictures for different
  // documents: one query returning the other would be the quiet kind of mistake.
  const filmCard = getFilmShareAsset("the-truman-show");
  assert.ok(filmCard);
  assert.notEqual(filmCard.id, cover.id);
  assert.notEqual(
    shareImageFromAsset(filmCard)?.url,
    shareImageFromAsset(cover)?.url,
  );

  const hero = heroImageFromAsset(cover);
  assert.ok(hero);
  // The `<img>` is the guaranteed fallback — never AVIF-only.
  assert.equal(hero.src, "/og/truman-making-wide.jpg");
  assert.equal(hero.width, 1280);
  assert.equal(hero.height, 720);
  assert.ok(hero.alt.length > 40);

  // …and the `<picture>` offers the smaller format first, at the same pixels.
  assert.deepEqual(
    hero.sources.map((source) => [source.type, source.width, source.height]),
    [["image/avif", 1280, 720]],
  );
  const avif = cover.variants.find((variant) => variant.format === "avif");
  assert.ok(avif);
  const jpegTwin = cover.variants.find(
    (variant) => variant.format === "jpg" && variant.purpose === avif.purpose,
  );
  assert.ok(jpegTwin);
  assert.ok(
    (avif.byteSize ?? 0) > 0 && (avif.byteSize ?? 0) < (jpegTwin.byteSize ?? 0) * 0.6,
    "AVIF must actually be substantially smaller, or it is only decoration",
  );

  // The dossier's own card is 1200×675 — 16:9, not the 1.91:1 of the film card.
  const card = shareImageFromAsset(cover);
  assert.ok(card);
  assert.equal(card.url, "/og/truman-making-share.jpg");
  assert.equal(card.width, 1200);
  assert.equal(card.height, 675);
  // The share card stays JPEG on purpose: scrapers do not read AVIF reliably.
  assert.equal(card.url.endsWith(".jpg"), true);

  // And the metadata for the dossier page uses it, while the analysis page keeps
  // its own artwork.
  const filmPackage = theTrumanShowCanonicalPackage;
  const dossier = theTrumanShowProductionDossier;
  const makingPage = productionPageMetadata(filmPackage, dossier, card);
  assert.equal(makingPage.openGraph.images[0].url, "/og/truman-making-share.jpg");
  assert.equal(makingPage.twitter.images[0], "/og/truman-making-share.jpg");
  assert.equal(
    filmPageMetadata(filmPackage, shareImageFromAsset(filmCard)).openGraph.images[0].url,
    "/og/truman-show-share.jpg",
  );

  // A hero without a display variant is not a hero — refuse rather than guess.
  const noDisplay = structuredClone(cover);
  noDisplay.variants = noDisplay.variants.filter((variant) => variant.purpose !== "display");
  assert.equal(heroImageFromAsset(noDisplay), undefined);
  // As is an image with no alternative text: it cannot be informative.
  const noAlt = structuredClone(cover);
  noAlt.alt = "";
  assert.equal(heroImageFromAsset(noAlt), undefined);
});

test("Film 001 production dossier records the arguments about the film, not just its facts", () => {
  const dossier = theTrumanShowProductionDossier;
  const readings = dossier.sections.find((section) => section.id === "prod-readings");
  assert.ok(readings, "the dossier has a section on other people's readings");

  // Reception is data too: each named critic is a claim with a source, so an
  // opinion can never enter the text as if it were the film's own voice.
  const ids = ["claim-ebert-review", "claim-rosenbaum", "claim-knox", "claim-bishop", "claim-thomson"];
  for (const id of ids) {
    const claim = dossier.claims.find((candidate) => candidate.id === id);
    assert.ok(claim, `${id} is declared`);
    assert.equal(claim.status, "CONFIRMED", `${id} is a documented position, not a rumour`);
    assert.ok(claim.sourceIds.length > 0);
    const attributed = dossier.sections
      .flatMap((section) => section.blocks)
      .some((block) => block.kind === "paragraph" && (block.claimIds ?? []).includes(id));
    assert.ok(attributed, `${id} is actually cited in the prose`);
  }

  // The dissenting reading must be present — a dossier that only lists praise is
  // an advertisement. Rosenbaum is the one voice against the film.
  const text = readings.blocks.map((block) => JSON.stringify(block)).join(" ");
  assert.match(text, /Розенбаум/);
  assert.match(text, /умный, и глупый|и умный, и глупый/);

  // And the register must contain the actual documents behind those readings:
  // two peer-reviewed articles and a major daily review, not summaries of them.
  const hosts = dossier.sources.map((source) => new URL(source.url).host);
  for (const host of ["www.semanticscholar.org", "chicagoreader.com", "www.rogerebert.com", "www.theguardian.com"]) {
    assert.ok(hosts.includes(host), `the register cites ${host}`);
  }
  assert.ok(
    dossier.sources.filter((source) => source.tier === "SECONDARY").length >= 25,
    "a reception section needs actual criticism, not study-guide paraphrases",
  );
});

test("Metadata fits the places it is shown: tabs truncate at 60, snippets at 160", () => {
  // Budgets come from the medium, not from taste: a 127-character title is not
  // a longer title, it is a title whose second half nobody sees.
  assert.equal(fitTitle("Короткий заголовок"), "Короткий заголовок");
  const long = fitTitle("Как снимали «Шоу Трумана»: восемь лет, семь режиссёров и один город");
  assert.ok(long.length <= 49, `${long.length} characters`);
  assert.equal(long.endsWith("…"), true);
  assert.equal(long.includes("  "), false);
  // Never cut inside a word: the character after the ellipsis must not exist,
  // and the character before it must not be half a word.
  assert.equal(/[а-яa-z]$/i.test(long.slice(0, -1)), true);

  assert.equal(fitDescription("Коротко."), "Коротко.");
  const twoSentences =
    "Первое предложение целиком и полностью помещается в сниппет. " +
    "Второе предложение длинное, оно уже не помещается в сниппет целиком, и поэтому его окончание отбрасывается при сборке карточки.";
  assert.ok(twoSentences.length > 160);
  const fitted = fitDescription(twoSentences);
  assert.equal(fitted, "Первое предложение целиком и полностью помещается в сниппет.");
  const cut = fitDescription("слово ".repeat(80));
  assert.ok(cut.length <= 160);
  assert.equal(cut.endsWith("…"), true);

  // The declared snippet is validated where it lives, so a blank or an
  // over-long one fails the build rather than the search result.
  const dossier = theTrumanShowProductionDossier;
  assert.deepEqual(validateProductionDossier(dossier), []);
  assert.equal(
    validateProductionDossier({ ...dossier, seoTitle: " ".repeat(5) }).some((error) =>
      error.includes("seoTitle"),
    ),
    true,
  );
  assert.equal(
    validateProductionDossier({ ...dossier, seoDescription: "я".repeat(161) }).some((error) =>
      error.includes("seoDescription"),
    ),
    true,
  );
});

test("An aside may speak for the site's conviction, but never as a reading of the film", () => {
  const biblical = theTrumanShowArticle.sections.find(
    (section) => section.id === "truman-article-biblical",
  );
  assert.ok(biblical);
  const asides = biblical.blocks.filter((block) => block.kind === "aside");
  assert.equal(asides.length, 1, "the section carries exactly one note of this kind");
  const [aside] = asides;
  assert.ok(aside.label.trim().length > 0, "an aside says where it stands");
  assert.match(aside.label, /не про фильм/);

  // The distinction is structural, not tonal: an aside names no evidence, so it
  // cannot be read as a claim about what happens on screen or how to read it.
  assert.equal("support" in aside, false);

  // Every Scripture reference is declared, appears verbatim, and is resolved by
  // the same prose rules as the rest of the article.
  const refs = aside.scriptureRefs ?? [];
  assert.equal(refs.length >= 2, true);
  for (const ref of refs) assert.ok(aside.text.includes(ref), `${ref} appears in the text`);

  // Fail closed: the moment an aside starts citing the master, it stops being an
  // aside. The validator must refuse rather than quietly downgrade the claim.
  // The type itself refuses the field, which is the first line of defence; the
  // validator is the second, for data that arrives without a type.
  const smuggled = structuredClone(biblical);
  const index = smuggled.blocks.findIndex((block) => block.kind === "aside");
  smuggled.blocks[index] = {
    ...smuggled.blocks[index],
    support: { evidenceIds: ["truman-ev-dialog"] },
  } as unknown as (typeof smuggled.blocks)[number];
  const errors = validateFilmArticle(
    { ...theTrumanShowArticle, sections: [smuggled] },
    trumanArticleContext(),
  );
  assert.equal(
    errors.some((error) => error.includes("an aside may not carry evidence")),
    true,
    "citing the master inside an aside is an error",
  );
});

test("Moral judgement is grounded in Scripture inside the argument, not only in the aside", () => {
  const morality = theTrumanShowArticle.sections.find(
    (section) => section.id === "truman-article-morality",
  );
  assert.ok(morality, "the moral section exists");
  const refs = morality.blocks.flatMap((block) =>
    block.kind === "paragraph" ? (block.scriptureRefs ?? []) : [],
  );
  assert.ok(refs.length >= 2, `the moral account cites Scripture: ${refs.length}`);
  for (const ref of refs) {
    assert.match(
      ref,
      /^(Бытие|Марк|Лука|Иоанн|Исход|Деяния|Псалом|Второзаконие|Иона|Притчи|Иаков)\s/,
      `unexpected Scripture reference format: "${ref}"`,
    );
  }

  // Every citation is load-bearing: the paragraph carrying it must judge a
  // concrete act in the story and cite the moment it judges, otherwise the verse
  // is decoration in a section that is supposed to keep accounts.
  for (const block of morality.blocks) {
    if (block.kind !== "paragraph" || !block.scriptureRefs?.length) continue;
    assert.ok(block.support?.evidenceIds?.length, `${block.id} cites the film it judges`);
    for (const ref of block.scriptureRefs) assert.ok(block.text.includes(ref));
  }

  // The section's last word hands the reader to the next section rather than
  // stopping dead, so the labelled aside that follows does not read as an
  // appendix bolted onto the article.
  const lastParagraph = morality.blocks.filter((block) => block.kind === "paragraph").at(-1);
  assert.ok(lastParagraph && lastParagraph.kind === "paragraph");
  assert.match(lastParagraph.text, /следующий раздел/i);
});

test("An in-article illustration must be a generated drawing, captioned as not a frame", () => {
  const context = trumanArticleContext();
  const withRegistry = {
    ...context,
    resolveIllustration: (id: string) =>
      // The real registry stays visible, so the illustrations actually placed in
      // the article resolve here too; the stubs below are the negatives.
      illustrationFacts(id) ??
      (id === "illu-ok"
        ? { alt: "Зрительный зал: ряд пустых кресел и много рук с попкорном", sourceKind: "generated", role: "illustration" }
        : id === "illu-still"
          ? { alt: "Кадр из фильма", sourceKind: "frame-grab", role: "illustration" }
          : id === "illu-card"
            ? { alt: "Карточка", sourceKind: "generated", role: "social" }
            : id === "illu-noalt"
              ? { alt: "   ", sourceKind: "generated", role: "illustration" }
              : undefined),
  };

  // Placed into the real article rather than into a two-line stub, so the check
  // also proves the block type coexists with the rules on section count and
  // evidence coverage.
  const articleWith = (block: Record<string, unknown>) => ({
    ...theTrumanShowArticle,
    sections: [
      {
        ...theTrumanShowArticle.sections[0],
        blocks: [...theTrumanShowArticle.sections[0].blocks, block as never],
      },
      ...theTrumanShowArticle.sections.slice(1),
    ],
  });

  const caption = "Иллюстрация: как выглядит соучастие. Это рисунок, не кадр из фильма.";
  const valid = validateFilmArticle(
    articleWith({ kind: "illustration", id: "illu-valid", assetId: "illu-ok", caption }),
    withRegistry,
  );
  assert.deepEqual(valid, []);

  const cases: Array<[Record<string, unknown>, string]> = [
    [{ assetId: "illu-unknown" }, 'unknown illustration "illu-unknown"'],
    [{ assetId: "illu-still" }, "stills require the scene-quotation path"],
    [{ assetId: "illu-card" }, 'has role "social"'],
    [{ assetId: "illu-noalt" }, "has no alternative text"],
    [{ assetId: "illu-ok", caption: "" }, "an illustration needs a caption"],
    [{ assetId: "illu-ok", caption: "Просто красивая картинка" }, "must say the picture is not a frame"],
  ];
  for (const [override, expected] of cases) {
    const errors = validateFilmArticle(
      articleWith({ kind: "illustration", id: "illu-case", assetId: "illu-ok", caption, ...override }),
      withRegistry,
    );
    assert.equal(
      errors.some((error) => error.includes(expected)),
      true,
      `expected an error containing "${expected}", got: ${errors.join(" | ")}`,
    );
  }

  // Without the registry the validator refuses rather than skipping the picture.
  const withoutRegistry = validateFilmArticle(
    articleWith({ kind: "illustration", id: "illu-x", assetId: "illu-ok", caption }),
    { ...context, resolveIllustration: undefined },
  );
  assert.equal(withoutRegistry.some((error) => error.includes("requires the illustration registry")), true);

  // And every picture actually placed in the article is declared in the registry.
  const placed = theTrumanShowArticle.sections
    .flatMap((section) => section.blocks)
    .filter((block) => block.kind === "illustration");
  for (const block of placed) {
    assert.ok(illustrationFacts(block.assetId), `${block.assetId} resolves`);
    const view = illustrationView(block.assetId);
    assert.ok(view, `${block.assetId} renders`);
    // A wide screen must actually reach the larger file: one source per format,
    // each carrying every width. Two sources would keep only the first.
    assert.equal(view.sources.length, 1, `${block.assetId}: one AVIF source`);
    assert.ok(view.sources.every((source) => source.srcSet.includes("800w") && source.srcSet.includes("1200w")));
    assert.ok(view.srcSet.includes("800w") && view.srcSet.includes("1200w"), `${block.assetId}: JPEG srcset`);
    assert.ok(view.sizes.includes("vw"), `${block.assetId}: sizes are declared`);
  }
});

test("Every registered illustration is placed, and a vignette stays a vignette", () => {
  const placed = theTrumanShowArticle.sections
    .flatMap((section) => section.blocks)
    .filter((block) => block.kind === "illustration");

  // No orphan artwork: a picture registered here but never placed would be a
  // file the build ships and no reader sees, and a silent place to hide a draft.
  for (const asset of articleIllustrations) {
    assert.ok(
      placed.some((block) => block.kind === "illustration" && block.assetId === asset.id),
      `${asset.id} is placed in the article`,
    );
    assert.equal(asset.provenance.sourceKind, "generated");
    // Alt text is prose about the drawing, not a filename with a capital letter.
    assert.ok(asset.alt.trim().length >= 80, `${asset.id} alt text describes the picture`);
  }

  const insets = placed.filter((block) => block.kind === "illustration" && block.layout === "inset");
  assert.ok(insets.length >= 5, `caricatures sit inside the text: ${insets.length}`);
  for (const block of insets) {
    assert.ok(block.caption.includes("не кадр"), `${block.id} says it is not a frame`);
  }
});

test("The moral account names the grey zones and the complicity of watching", () => {
  const morality = theTrumanShowArticle.sections.find(
    (section) => section.id === "truman-article-morality",
  );
  assert.ok(morality);
  const subheads = morality.blocks.filter((block) => block.kind === "subhead").map((block) => block.text);
  assert.deepEqual(subheads, ["Серые зоны", "Созерцание вместо помощи"]);

  const paragraphs = morality.blocks.filter((block) => block.kind === "paragraph");
  assert.ok(paragraphs.length >= 12, `the section grew: ${paragraphs.length} paragraphs`);

  const text = paragraphs.map((block) => (block.kind === "paragraph" ? block.text : "")).join(" ");
  // Named thinkers, so the argument is attributable rather than ventriloquised.
  for (const name of ["Бауман", "Бонхёффер", "Гавел", "Солженицын", "Милгрэм"]) {
    assert.ok(text.includes(name), `the section names ${name}`);
  }
  // And the two things the reader must not miss: feeling is not helping, and a
  // person is judged by acts without being reduced to them.
  assert.match(text, /сочувствие как способ не помогать|не переходит в действие|заменой/);
  assert.match(text, /оценивай поступок, не перечёркивая человека|не перечёркивая/);

  // The register behind it carries the actual documents, not paraphrases of them.
  const dossierHosts = theTrumanShowProductionDossier.sources.map((source) => new URL(source.url).host);
  for (const host of ["pmc.ncbi.nlm.nih.gov", "www.bps.org.uk", "history.hanover.edu"]) {
    assert.ok(dossierHosts.includes(host), `the dossier cites ${host}`);
  }
});

test("a breadcrumb names the film, never the edition's state", () => {
  // The trail is what a reader who lands from search uses to understand where
  // they are; "залоченное издание" is an editorial status, not a place in the
  // catalogue, and the schema markup on the same page already said "Шоу Трумана".
  const articleView = readFileSync("src/components/film-article/article-view.tsx", "utf8");
  const productionView = readFileSync("src/components/film-article/production-view.tsx", "utf8");
  for (const [name, source] of [
    ["article-view", articleView],
    ["production-view", productionView],
  ] as const) {
    assert.ok(
      !/kicker\.split/.test(source),
      `${name} must not build a crumb out of the kicker`,
    );
    assert.match(source, /filmTitle: string/, `${name} receives the film title explicitly`);
    assert.ok(
      source.includes(name === "article-view"
        ? "label: filmTitle"
        : "label: filmTitle, href: `/films/${filmSlug}`"),
      `${name} links the film crumb by title; the article preserves its spoiler level`,
    );
  }

  for (const page of ["src/components/film-article/film-article-reading.tsx", "src/app/films/[slug]/making/page.tsx"]) {
    const source = readFileSync(page, "utf8");
    assert.match(
      source,
      /filmTitle=\{filmPackage\.film\.title\}/,
      `${page} passes the film title from the package rather than prose`,
    );
  }
});

test("one film reading route preserves the spoiler query on old article addresses", () => {
  const route = readFileSync("src/app/films/[slug]/article/page.tsx", "utf8");
  assert.match(route, /permanentRedirect\(withSpoilerQuery/);
  assert.match(route, /parseSpoilerLevel\(query.spoilers\)/);
  assert.doesNotMatch(route, /ArticleView/);
  const source = readFileSync("src/components/film-article/article-view.tsx", "utf8");
  assert.ok(source.includes('href={`/films/${filmSlug}/making`}>Как это снимали'));
  assert.ok(source.includes('fullHref={complete ? undefined : withSpoilerQuery(pathname, "FULL")}'));
});

test("tilt never keeps a position the pointer no longer holds", () => {
  // Scrolling moves a card out from under a stationary pointer. Both surfaces
  // must recompute (or let go) instead of holding the pre-scroll angle, and the
  // work must stay inside a single animation frame.
  for (const file of ["src/components/tilt-surface.tsx", "src/components/living-frame.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.match(
      source,
      /addEventListener\("scroll", onViewportShift, \{ passive: true \}\)/,
      `${file} listens for scroll passively`,
    );
    assert.match(
      source,
      /addEventListener\("resize", onViewportShift, \{ passive: true \}\)/,
      `${file} listens for resize`,
    );
    assert.match(
      source,
      /removeEventListener\("scroll", onViewportShift\)/,
      `${file} removes the scroll listener on unmount`,
    );
    assert.match(
      source,
      /localX < 0 \|\| localY < 0 \|\| localX > bounds\.width \|\| localY > bounds\.height/,
      `${file} releases the effect when the pointer is outside the surface`,
    );
    assert.match(
      source,
      /requestAnimationFrame/,
      `${file} batches work into an animation frame`,
    );
  }
});

test("a deep link's own section stands still while the reader is aimed at it", () => {
  const css = readFileSync("src/styles/optics/entrance.css", "utf8");
  // The entrance rise is scroll-linked: `animation-timeline: view()` resolves
  // against scroll position, so the target is still displaced by up to 34px when
  // the browser aims the fragment at it. The jump is computed against that
  // displaced geometry, then the timeline re-resolves and the displacement
  // collapses — the heading ends ABOVE the declared line. Measured without
  // scripting on the article deep link: -34.20px at 768 (4/4 runs) and -34.33px
  // at 1440 (2/4 runs, timing dependent), -33.59px at 390, and -34.06px on the
  // evidence anchor at 1440. With the exception: |delta| <= 0.41px everywhere.
  const supports = /@supports \(animation-timeline: view\(\)\) \{([\s\S]*?)\n\}/.exec(css)?.[1];
  assert.ok(supports, "the scroll-reveal lives in a view-timeline support block");
  const exception = /\.sectionRule:is\(:target,\s*:has\(:target\)\)\s*\{([^}]*)\}/.exec(supports!);
  assert.ok(exception, "the section that holds the fragment target is exempt from the rise");
  assert.ok(/animation:\s*none/.test(exception![1]), "the exemption must stop the animation, not slow it down");
  // The exemption is scoped to the target. Killing the rise everywhere would
  // also "fix" the landing, and would quietly delete the owner's choreography.
  const base = /\.sectionRule\s*\{([^}]*)\}/.exec(supports!);
  assert.ok(base && /animation:\s*dmrSectionReveal both/.test(base[1]), "every other section keeps the rise");
  assert.ok(/animation-timeline:\s*view\(\)/.test(base![1]), "the rise stays scroll-linked, not time-based");
  assert.ok(/@keyframes dmrSectionReveal \{[\s\S]*?translateY\(34px\)/.test(css), "the rise itself is unchanged");
  // Paper and reduced motion must still stop it for every section. Read the
  // whole block, not a lazy span: a regex that can run past the closing brace
  // accepts a print block that no longer lists the sections at all.
  const blockAfter = (marker: string) => {
    const start = css.indexOf(marker);
    if (start < 0) return "";
    let depth = 0;
    for (let i = css.indexOf("{", start); i < css.length; i += 1) {
      if (css[i] === "{") depth += 1;
      else if (css[i] === "}" && (depth -= 1) === 0) return css.slice(start, i + 1);
    }
    return "";
  };
  const print = blockAfter("@media print");
  assert.ok(/\.sectionRule\b/.test(print) && /animation:\s*none/.test(print), "print stops the rise everywhere");
  const reduced = blockAfter('html[data-reduced-motion="true"] .sectionRule');
  assert.ok(/animation:\s*none/.test(reduced), "reduced motion stops the rise everywhere");
});

test("the opening plate declares the box it actually paints", () => {
  // РЕД.97. `sizes` is a promise about the painted box, and the browser buys a
  // raster with it. The plate used to promise 1100px while its frame is
  // min(100% - 2 * gutter, --container-max) minus a 1px border each side: the
  // real media box is 1351.59px at 1440 and 1438px at 1920. Believing 1100, the
  // browser took the 1200w candidate and the opening image was upscaled —
  // delivered coverage 88.8% at 1440 and 83.4% at 1600/1920 on a 1x screen.
  // With the truthful declaration: 101.8% and 95.7%, and 1024 drops from the
  // 1200w raster to 1080w (-19,704 bytes) because it no longer over-declares.
  const tsx = readFileSync("src/components/film-article/film-entry-plate.tsx", "utf8");
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  const plate = readFileSync("src/styles/article/entry-plate.css", "utf8");
  const sizes = /sizes="([^"]+)"/.exec(tsx)?.[1];
  assert.ok(sizes, "the plate image declares sizes");
  // The narrow branch stays conservative: below 720px the gutter token has its
  // own clamp, and 100vw never under-declares the frame.
  const branches = sizes!.split(",").map((part) => part.trim());
  assert.equal(branches[0], "(max-width: 900px) 100vw", "the narrow branch keeps the conservative 100vw");
  const wide = sizes!.slice(sizes!.indexOf(",") + 1).trim();
  // Read the geometry out of the stylesheets instead of hardcoding it, so a
  // token change fails here rather than silently softening the plate.
  const gutter = /--gutter:\s*clamp\(([\d.]+)rem,\s*([\d.]+)vw,\s*([\d.]+)rem\)/.exec(tokens);
  const container = /--container-max:\s*([\d.]+)px/.exec(tokens);
  assert.ok(gutter && container, "the layout tokens the plate is built from are readable");
  const frame = /\.filmEntryPlate\s*\{([\s\S]*?)\n\}/.exec(plate)?.[1];
  assert.ok(frame, "the plate frame rule is readable");
  assert.ok(/width:\s*min\(calc\(100%\s*-\s*2 \* max\(var\(--gutter\)/.test(frame!), "the frame is still gutter-inset");
  assert.ok(/var\(--container-max\)\)/.test(frame!), "the frame is still capped by the container token");
  const border = /border:\s*([\d.]+)px/.exec(frame!);
  assert.ok(border, "the frame border is readable");
  const borderPx = Number(border![1]) * 2;
  // The declaration must mirror that geometry: min(100vw - 2 * gutter - border, cap).
  const declared = /^min\(calc\(100vw - 2 \* clamp\(([\d.]+)rem, ([\d.]+)vw, ([\d.]+)rem\) - ([\d.]+)px\), ([\d.]+)px\)$/.exec(wide);
  assert.ok(declared, `the wide branch states the real box, got "${wide}"`);
  const [, gMin, gVw, gMax, inset, cap] = declared!.map(Number);
  assert.equal(gMin, Number(gutter![1]), "the declared gutter floor is the token's");
  assert.equal(gVw, Number(gutter![2]), "the declared gutter slope is the token's");
  assert.equal(gMax, Number(gutter![3]), "the declared gutter ceiling is the token's");
  assert.equal(inset, borderPx, "the declaration subtracts both borders");
  assert.equal(cap, Number(container![1]) - borderPx, "the cap is the container minus both borders");
  // Arithmetic, not string equality: at every desktop width the promise must
  // equal the box the frame computes, within half a pixel.
  const rem = 16;
  for (const width of [901, 1024, 1280, 1440, 1600, 1920, 2560]) {
    const tokenGutter = Math.min(Math.max(gMin * rem, (gVw / 100) * width), gMax * rem);
    const box = Math.min(width - 2 * tokenGutter - borderPx, Number(container![1]) - borderPx);
    const promise = Math.min(width - 2 * tokenGutter - inset, cap);
    assert.ok(Math.abs(promise - box) <= 0.5, `sizes must match the painted box at ${width}px: ${promise} vs ${box}`);
    assert.ok(promise >= box - 0.5, `sizes must never under-declare at ${width}px`);
  }
});

test("paper reaches the rest of the journal without touching the article", () => {
  // РЕД.98. Only the article route owned a paper surface. Printing anything else
  // sent the screen theme to a printer that drops backgrounds: 115 of 116
  // methodology text elements (99.1%) below 3:1 on white, 52 of 53 in the film
  // index, 31 of 33 in a scene study, 68 of 69 in a lab, 92 of 93 on the
  // Observatory. The index sheet also carried the sticky header, a dead search
  // field and the skip link. After: 0 of N everywhere, and the article and
  // production dossier PDFs are page-for-page identical (5 and 70 pages,
  // 0.000% changed, max 0).
  const css = readFileSync("src/styles/shell/paper.css", "utf8");
  const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/!important/.test(code), "paper never resolves the cascade by force");
  // Everything lives inside print: a leaked rule would repaint the screen.
  const trimmed = code.trim();
  assert.ok(trimmed.startsWith("@media print {") && trimmed.endsWith("}"), "the whole sheet is print-only");
  const inner = trimmed.slice("@media print {".length, -1);
  // Walk top-level blocks and check each selector's scope.
  const selectors: string[] = [];
  let depth = 0, cursor = 0;
  for (let i = 0; i < inner.length; i += 1) {
    if (inner[i] === "{") {
      if (depth === 0) selectors.push(inner.slice(cursor, i).trim().replace(/\s+/g, " "));
      depth += 1;
    } else if (inner[i] === "}") {
      depth -= 1;
      if (depth === 0) cursor = i + 1;
    }
  }
  assert.ok(selectors.length > 10, "the paper grammar is present");
  const shared = new Set(["@page", "html, body"]);
  for (const selector of selectors) {
    if (shared.has(selector)) continue;
    assert.ok(selector.includes(":not(:has(.articleShell))"),
      `every paper rule must exclude the article shell, got "${selector}"`);
  }
  // The reset has to outrank authored screen rules such as
  // `.observatoryHero h1 em` and `.coverReelAvailability[data-state="published"]`,
  // which otherwise keep their screen cream at 1.41:1 and 1.56:1 on paper.
  const reset = /html body:not\(:has\(\.articleShell\)\) \.appShell :where\(\*\)\s*\{([^}]*)\}/.exec(code);
  assert.ok(reset, "the ink reset carries two classes and two types, not a bare body *");
  assert.ok(/color:\s*#161616/.test(reset![1]), "the reset writes dark ink");
  assert.ok(/background:\s*transparent/.test(reset![1]), "the reset drops screen surfaces");
  // Half the palette is var-driven; a colour reset alone leaves gold numbers
  // at 1.76:1. The tokens the screen uses for text must be redefined for paper.
  for (const token of ["--ink-1", "--instrument-gold", "--accent-restoration", "--surface-canvas"]) {
    const declared = new RegExp(`${token}:\\s*(#[0-9a-f]{3,6}|rgb[^;]*)`).exec(code);
    assert.ok(declared, `${token} is redefined for paper`);
    const value = declared![1];
    const hex = /^#([0-9a-f]{6})$/i.exec(value);
    if (hex) {
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
      assert.ok(0.2126 * r + 0.7152 * g + 0.0722 * b < 160, `${token} must be paper-dark, got ${value}`);
    }
  }
  // Screen chrome and dead controls never reach the sheet.
  const hidden = /:where\(([^)]*\.skipLink[^)]*)\)/.exec(code);
  assert.ok(hidden, "the chrome list exists");
  // Exact members, not substrings: `.filmFilterCount` would otherwise stand in
  // for a deleted `.filmFilter` and let the dead search field reach paper.
  const members = hidden![1].split(",").map((item) => item.trim());
  for (const item of [".siteHeader", ".siteFooter", ".filmFilter", ".filmFilterCount", ".experienceDiagnostics"]) {
    assert.ok(members.includes(item), `${item} is dropped on paper`);
  }
  // A closed disclosure hides content in the UA slot; display alone cannot
  // undo it. Print only, so screen focus and the open attribute never change.
  assert.ok(/details::details-content\s*\{[^}]*content-visibility:\s*visible/.test(code),
    "closed disclosures reach paper");
  // Order matters: a print rule must outlive every screen sheet, CSS Modules
  // included. The paper import has to be the last style import in the layout.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import\s+"([^"]+\.css)";/g)].map((m) => m[1]);
  assert.equal(imports.filter((path) => path.endsWith("shell/paper.css")).length, 1,
    "paper is imported exactly once");
  // РЕД.99, РЕД.101 and РЕД.102 append further print-only sheets after this one.
  // The invariant is unchanged and stated so it survives the next paper sheet:
  // the paper block is a contiguous tail of the import list, and its first two
  // members keep their order. A screen sheet after any paper sheet fails.
  const paperStart = imports.findIndex((path) => path.endsWith("shell/paper.css"));
  assert.ok(paperStart > 0, "the journal's paper sheet is imported");
  assert.ok(imports.slice(paperStart).every((path) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(path)),
    "both paper sheets are imported last, after every screen sheet");
  assert.deepEqual(imports.slice(paperStart, paperStart + 2),
    ["../styles/shell/paper.css", "../styles/article/paper-apparatus.css"],
    "both paper sheets are imported last, after every screen sheet");
});

test("the page survives paper, anchors and the sticky header", () => {
  // Three failures that only a browser shows, and that are cheap to keep out:
  // a print render with no scroll timeline, a jump link that lands under the
  // header, and a grid that clips instead of wrapping.
  const optics = readStylesheet("src/styles/homepage-optics.css");
  assert.match(
    optics,
    /@media print \{[\s\S]*?\.sectionRule[\s\S]*?animation: none/,
    "print must turn the scroll-reveal off: a view() timeline never advances on paper",
  );

  const globals = readStylesheet("src/app/globals.css");
  assert.match(
    globals,
    /main :is\(\[id\]\)[\s\S]{0,80}scroll-margin-block-start/,
    "anchored targets need a scroll margin equal to the sticky header",
  );

  const header = readFileSync("src/components/site-header.tsx", "utf8");
  const label = /className="brand"[^>]*aria-label="([^"]+)"/.exec(header)?.[1] ?? "";
  // The wordmark is read as text, not as a fixed pair of nodes: the brand branch
  // renames the publication, and a guard that hard-codes the old bilingual shape
  // reports a false failure on a correct rename. What must survive any name is
  // the contract — the visible phrase sits contiguously in the accessible name.
  const wordmark = /className="brandText">([\s\S]*?)<\/span>/.exec(header)?.[1] ?? "";
  const visible = wordmark
    .replace(/\{" "\}/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  assert.ok(visible, "the brand has a visible wordmark");
  assert.ok(
    label.toLocaleLowerCase().includes(visible.toLocaleLowerCase()),
    `the brand's accessible name («${label}») must contain its visible text («${visible}»): WCAG 2.5.3`,
  );
  // A wordmark clipped to 1px for an outlined lockup is invisible while the
  // markup still reads correctly. The brand merge clips it in the base rule, so
  // reading the component alone would pass a header with no readable name.
  const brandTextRule = /\.brandText\s*\{([^}]*)\}/.exec(readStylesheet("src/styles/shell/header.css"))?.[1] ?? "";
  assert.ok(brandTextRule.trim(), "the shell styles the wordmark");
  assert.ok(
    !/clip-path|position:\s*absolute|width:\s*1px/.test(brandTextRule),
    "the wordmark must not be clipped: it is the only visible name the header carries",
  );
  // The owner's canon: the publication is CAUSTICS, and the retired name must
  // not come back in shipped text. The shell is checked as source because a
  // renamed header can still leave the old name on the first screen below it.
  for (const file of ["src/components/site-header.tsx", "src/components/home/observatory-hero.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.ok(
      !/DEEP WATERS|Deep Waters|Глубокие воды/.test(source),
      `${file}: the retired publication name must not return to shipped text`,
    );
  }
  // The name is never hidden to save room: a narrow shell shrinks the type.
  // `display:none` on the wordmark is the exact regression the owner rejected.
  // Comments are stripped first: a comment explaining the rejected rule would
  // otherwise be reported as the rule itself.
  const shellCss = readStylesheet("src/styles/shell/header.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const hidden = shellCss
    .split("\n")
    .map((line, index) => ({ line: line.trim(), index: index + 1 }))
    .filter(({ line }) => /\.brandText\b[^{]*\{[^}]*display:\s*none/.test(line));
  assert.deepEqual(hidden, [], "the publication name must stay visible at every width");
  assert.match(
    header,
    /className="brandMark" aria-hidden="true"><video[\s\S]*?poster="\/art\/caustics-emblem\.png"/,
    "the decorative video emblem must not enter the accessible link name",
  );

  // A bare `1fr` track grows to its widest child's min-content; the shell clips
  // the result instead of scrolling, so the text simply disappears.
  for (const file of ["src/styles/homepage.css", "src/styles/film-modules.css"]) {
    const css = readStylesheet(file);
    const bad = css
      .split("\n")
      .map((line, index) => ({ line: line.trim(), index }))
      .filter(({ line }) => /^\.(discoverySection|filmMethodMeta|filmSourceList li|permissionField)\b/.test(line))
      .flatMap(({ index }) => {
        const block = css.split("\n").slice(index, index + 8).join("\n");
        return /grid-template-columns: 1fr;/.test(block) ? [`${file}:${index + 1}`] : [];
      });
    assert.deepEqual(bad, [], `${file}: these grids need minmax(0, 1fr), not 1fr`);
  }
});

test("the homepage is complete without scripting", () => {
  // A root `loading.tsx` makes every route stream, including the statically
  // prerendered homepage: its HTML then carries a skeleton instead of content,
  // so a reader without JavaScript gets "Готовим следующий кадр…" and nothing
  // else. Loading states belong to the segments that really stream.
  assert.equal(
    existsSync("src/app/loading.tsx"),
    false,
    "a root loading.tsx turns the static homepage into a streamed skeleton",
  );
  for (const file of ["src/app/films/loading.tsx", "src/app/films/[slug]/loading.tsx"]) {
    assert.equal(existsSync(file), false, `${file} would strand direct readers in a streamed fallback`);
  }
  assert.match(readFileSync("src/components/film-transition-link.tsx", "utf8"), /useLinkStatus/, "slow client navigation still has a pending state");

  // And the entrance choreography starts from opacity 0, so without scripting
  // the hero has to be released explicitly.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /<noscript>/, "the layout declares a no-script fallback");
  assert.match(
    layout,
    /\.heroEnter \.heroCopy > \*,[\s\S]{0,160}animation: none !important/,
    "the no-script fallback releases the hero entrance",
  );
});

test("film index distinguishes an existing article from secondary-source research", () => {
  assert.ok(theTrumanShowCanonicalPackage.article);
  assert.equal(filmIndexStatusLabel(theTrumanShowCanonicalPackage), "опубликовано");
  const research = theFastAndTheFuriousDraftPackage;
  assert.equal(research.article, undefined);
  assert.equal(research.research?.state, "SECONDARY_SOURCES");
  assert.equal(research.ingest?.edition?.state, "TARGET_ONLY");
  assert.match(filmIndexStatusLabel(research), /исследовательский черновик · статьи нет/);
  assert.notEqual(research.film.status, "published");
});

test("article tables share an escaped caption with their native table and keyboard viewport", () => {
  for (const corrections of [false, true]) {
    const html = renderToStaticMarkup(createElement(ArticleTable, {
      blockId: corrections ? "corrections" : "measurements",
      caption: "Long caption <script> & evidence",
      corrections,
    }, createElement("tbody", null, createElement("tr", null,
        createElement("th", { scope: "row" }, "Evidence"),
        createElement("td", null, "123"),
      ))));
    const captionId = `article-table-${corrections ? "corrections" : "measurements"}-caption`;
    assert.ok(html.includes(`<figcaption id="${captionId}">Long caption &lt;script&gt; &amp; evidence</figcaption>`));
    assert.ok(html.includes(`role="region" aria-labelledby="${captionId}" aria-describedby="article-table-${corrections ? "corrections" : "measurements"}-hint" tabindex="0"`));
    assert.match(html, /стрелку вправо/);
    assert.ok(html.includes(`<table class="articleTable" aria-labelledby="${captionId}">`));
    assert.equal((html.match(/<figcaption/g) ?? []).length, 1);
    assert.ok(html.includes('<th scope="row">Evidence</th>'));
    assert.equal(html.includes("articleCorrections"), corrections);
    assert.ok(!html.includes("<script>"));
  }
});


test("browser failures retain measured details in escaped workflow annotations", () => {
  const { failureMessage, workflowError } = createRequire(`${process.cwd()}/package.json`)(
    "./scripts/lib/audit-report.mjs",
  ) as {
    failureMessage: (check: { name: string; details?: unknown }) => string;
    workflowError: (message: string) => string;
  };
  const message = failureMessage({ name: "table focus", details: { focused: false, width: 390 } });
  assert.equal(message, 'table focus\n{"focused":false,"width":390}');
  assert.equal(failureMessage({ name: "missing table" }), "missing table");
  assert.equal(workflowError("100%\r\n::error::injected"),
    "::error title=Browser audit::100%25%0D%0A::error::injected");
  assert.ok(!workflowError(message).includes("\n"));
  assert.ok(workflowError(message).includes('"focused":false'));
});

test("scene quotations disclose grid, clip or direct-master provenance without exact PTS claims", () => {
  const article = structuredClone(theTrumanShowArticle);
  const items = article.sections.flatMap(section => section.blocks.flatMap(block =>
    block.kind === "timeline" ? block.items.filter(item => item.still) : []));
  assert.deepEqual(items.map((item) => item.evidenceId).sort(), [
    "truman-ev-exit", "truman-ev-knife", "truman-ev-knife-tools", "truman-ev-light",
    "truman-ev-meryl-held", "truman-ev-rain", "truman-ev-reunion",
    "truman-ev-ghost", "truman-ev-europe", "truman-ev-setting-sail", "truman-ev-sail-139", "truman-ev-wall",
    "truman-ev-sylvia", "truman-ev-elevator", "truman-ev-mococoa", "truman-ev-nothing-left", "truman-ev-seahaven-design",
  ].sort(), "each selected frame should illustrate a distinct evidence anchor");
  // The radio record's canonical basis is subtitle-track, not a certified audio transcript.
  const radioAnchor = article.sections.flatMap(section => section.blocks.flatMap(block =>
    block.kind === "timeline" ? block.items : [])).find(item => item.id === "truman-article-anchor-radio");
  assert.ok(radioAnchor);
  assert.equal(radioAnchor.still, undefined, "a subtitle-only claim must not carry an unrelated frame");
  assert.match(radioAnchor.label, /субтитр/i);
  assert.doesNotMatch(radioAnchor.label, /оригинальн.{0,12}звук/i);
  assert.equal(items.filter((item) => item.still?.samplingKind === "grid").length, 4);
  const clips = items.filter((item) => item.still?.samplingKind === "clip");
  assert.equal(clips.length, 3);
  const direct = items.filter((item) => item.still?.samplingKind === "direct");
  assert.equal(direct.length, 10);
  const observed = direct.map((item) => [item.evidenceId, item.still?.sampleTimeSeconds]);
  assert.deepEqual(observed.sort((a,b) => String(a[0]).localeCompare(String(b[0]))), [
    ["truman-ev-ghost", 913], ["truman-ev-europe", 1842],
    ["truman-ev-setting-sail", 4981], ["truman-ev-sail-139", 5235],
    ["truman-ev-wall", 5510],
    ["truman-ev-sylvia", 1605], ["truman-ev-elevator", 2110],
    ["truman-ev-mococoa", 3230], ["truman-ev-nothing-left", 3848], ["truman-ev-seahaven-design", 4052],
  ].sort((a,b) => String(a[0]).localeCompare(String(b[0]))));
  assert.deepEqual(clips.map((item) => {
    assert.ok(item.still?.samplingKind === "clip");
    return [item.evidenceId, item.still.clip.file, item.still.clip.sha256, item.still.clip.sourceStartSeconds, item.still.clip.offsetSeconds];
  }), [
    ["truman-ev-knife-tools", "04-meryl-kitchen.mp4", "f4adfa6e7ffabeccab4f8d98633f8ed9b5b6715c062f286a8ca457dcc3738b4f", 3205, 60],
    ["truman-ev-meryl-held", "04-meryl-kitchen.mp4", "f4adfa6e7ffabeccab4f8d98633f8ed9b5b6715c062f286a8ca457dcc3738b4f", 3205, 70],
    ["truman-ev-reunion", "07-father-reunion.mp4", "5d4d696d6240124b86e287be108aab70bb2938caf064d742af4b8e8abb4dab18", 3585, 6],
  ]);
  assert.deepEqual(validateFilmArticle(article, trumanArticleContext()), []);
  const { createHash } = createRequire(`${process.cwd()}/package.json`)("node:crypto");
  for (const item of items) {
    const still = item.still!;
    // The bytes live outside `public` on purpose: a still in `public` is a public
    // URL, reachable even when the draft route is closed. The app serves them
    // through `src/app/film-stills/[file]/route.ts`, behind the preview gate.
    assert.equal(createHash("sha256").update(readFileSync(`assets${still.src}`)).digest("hex"), still.imageSha256);
    assert.equal(createHash("sha256").update(readFileSync(`assets${still.avifSrc}`)).digest("hex"), still.avifSha256);
    assert.equal(existsSync(`public${still.src}`), false, `${still.src}: a still must not be a public file`);
    assert.ok(Math.abs(still.sampleTimeSeconds - item.timestampSeconds) <= 15);
    assert.match(still.caption, /\S/);
    assert.equal(still.use, "critical-review");
    if (still.samplingKind === "clip") {
      assert.match(still.clip.sha256, /^[a-f0-9]{64}$/);
      assert.equal(still.sampleTimeSeconds, still.clip.sourceStartSeconds + still.clip.offsetSeconds);
    } else if (still.samplingKind === "direct") {
      assert.equal(still.clip, undefined);
      assert.equal(still.samplingIntervalSeconds, undefined);
    }
  }
  for (const [override, expected] of [
    [{ masterDigest: "sha256:" + "0".repeat(64) }, /locked edition/],
    [{ sourceId: "other-edition" }, /locked edition/],
    [{ sampleTimeSeconds: -1 }, /cited scene/],
    [{ sampleTimeSeconds: items[0].timestampSeconds + 120 }, /cited scene/],
    [{ src: "/film-stills/../private.jpg" }, /local JPEG/],
    [{ imageSha256: "invalid" }, /SHA-256/],
    [{ avifSrc: "/other.avif" }, /local JPEG/],
    [{ avifSha256: "invalid" }, /SHA-256/],
    [{ width: 1920 }, /bounded dimensions/],
    [{ samplingIntervalSeconds: 0 }, /sampling/],
    [{ sampleTimeSeconds: 211 }, /sampling/],
    [{ samplingKind: "unknown" }, /sampling kind/],
    [{ credit: "" }, /credit/],
    [{ caption: "" }, /caption/],
    [{ alt: "" }, /alt/],
    [{ use: "decoration" }, /critical-review/],
  ] as const) {
    const copy = structuredClone(article);
    const first = copy.sections.flatMap(section => section.blocks.flatMap(block =>
      block.kind === "timeline" ? block.items.filter(item => item.still) : []))[0];
    Object.assign(first.still!, override);
    assert.match(validateFilmArticle(copy, trumanArticleContext()).join("\n"), expected);
  }

  for (const override of [
    { file: "../private.mp4" }, { sha256: "invalid" }, { sourceStartSeconds: -1 },
    { sourceEndSeconds: 3205 }, { offsetSeconds: -1 }, { offsetSeconds: 125 },
    { offsetSeconds: 61 },
  ]) {
    const copy = structuredClone(article);
    const clipItem = copy.sections.flatMap(section => section.blocks.flatMap(block =>
      block.kind === "timeline" ? block.items : [])).find((item) => item.evidenceId === "truman-ev-knife-tools");
    assert.ok(clipItem?.still?.samplingKind === "clip");
    Object.assign(clipItem.still.clip, override);
    assert.match(validateFilmArticle(copy, trumanArticleContext()).join("\n"), /clip still needs/);
  }
  for (const override of [
    { sampleTimeSeconds: 913.5 }, { samplingIntervalSeconds: 30 },
    { clip: { file: "incorrect.mp4" } },
  ]) {
    const copy = structuredClone(article);
    const record = copy.sections.flatMap(s => s.blocks.flatMap(b =>
      b.kind === "timeline" ? b.items : [])).find(i => i.evidenceId === "truman-ev-ghost");
    assert.ok(record?.still?.samplingKind === "direct");
    Object.assign(record.still, override);
    assert.match(validateFilmArticle(copy, trumanArticleContext()).join("\n"), /direct-master still needs/);
  }
});

test("Film 001 comparison panels refuse a verdict, an unsupported side and a clock reading", () => {
  // The duel block exists so that a comparison cannot become a scoreboard. These
  // three mutations are the ones that would turn it back into one.
  const base = structuredClone(theTrumanShowArticle);
  assert.deepEqual(validateFilmArticle(base, trumanArticleContext()), []);

  const duels = base.sections.flatMap((section) => section.blocks).filter((block) => block.kind === "duel");
  assert.equal(duels.length, 3, "the article carries three comparison panels");

  const noOpen = structuredClone(theTrumanShowArticle);
  const openless = noOpen.sections
    .flatMap((section) => section.blocks)
    .find((block) => block.kind === "duel");
  assert.ok(openless && openless.kind === "duel");
  openless.open = "   ";
  assert.match(
    validateFilmArticle(noOpen, trumanArticleContext()).join("\n"),
    /must state what the film leaves open/,
  );

  const unsupported = structuredClone(theTrumanShowArticle);
  const unsupportedDuel = unsupported.sections
    .flatMap((section) => section.blocks)
    .find((block) => block.kind === "duel");
  assert.ok(unsupportedDuel && unsupportedDuel.kind === "duel");
  unsupportedDuel.sides[0]!.evidenceIds = ["truman-ev-not-a-record"];
  assert.match(
    validateFilmArticle(unsupported, trumanArticleContext()).join("\n"),
    /unknown evidence id "truman-ev-not-a-record"/,
  );

  const oneSided = structuredClone(theTrumanShowArticle);
  const oneSidedDuel = oneSided.sections
    .flatMap((section) => section.blocks)
    .find((block) => block.kind === "duel");
  assert.ok(oneSidedDuel && oneSidedDuel.kind === "duel");
  oneSidedDuel.sides = [oneSidedDuel.sides[0]!];
  assert.match(
    validateFilmArticle(oneSided, trumanArticleContext()).join("\n"),
    /a duel needs at least two sides/,
  );
});

test("Film 001 every evidence anchor on the film page resolves", () => {
  // Character cards and the map itself link to `#evidence-<id>`. Only the records a
  // claim happened to cite got a card, so 39 of 47 anchors landed on nothing. The
  // register now gives every record an anchor, and this test holds that line.
  const filmPackage = theTrumanShowCanonicalPackage;
  const sourcesModule = filmPackage.modules.find((module) => module.kind === "sources-method");
  const html = renderToStaticMarkup(
    createElement(FilmEvidenceMap, {
      evidence: filmPackage.evidence ?? [],
      modules: filmPackage.modules,
      researchDraft: false,
      scenes: filmPackage.scenes ?? [],
      sources: sourcesModule?.kind === "sources-method" ? sourcesModule.sources : [],
      spoilerLevel: "FULL",
    }),
  );

  const idList = [...html.matchAll(/id="evidence-([a-z0-9-]+)"/g)].map((match) => match[1]!);
  const ids = new Set(idList);
  const toolsRow = /<tr[^>]*id="evidence-truman-ev-knife-tools"[^>]*>[\s\S]*?<\/tr>/.exec(html)?.[0] ?? "";
  assert.match(toolsRow, /<details class="evidenceRegisterBasis">/);
  assert.match(toolsRow, /кадры предоставленного фрагмента/);
  assert.match(toolsRow, /манифеста/, "the article's link must lead to the full review basis");
  // The anchors come from the character cards and the claim cards, which link to
  // `#evidence-<id>`. Rendering the module list here would pull the WebGL verdict
  // component into a CommonJS test build, so the same guarantee is checked against
  // the data the cards are built from: every id any module cites is a record.
  const cited = new Set(
    [...JSON.stringify(filmPackage.modules).matchAll(/"(truman-ev-[a-z0-9-]+)"/g)].map(
      (match) => match[1]!,
    ),
  );
  assert.ok(cited.size > 0, "modules must cite evidence");
  assert.deepEqual(
    [...cited].filter((id) => !ids.has(id)),
    [],
    "every cited evidence id must render an anchor target",
  );

  const noneHtml = renderToStaticMarkup(
    createElement(FilmEvidenceMap, {
      evidence: filmPackage.evidence ?? [],
      modules: filmPackage.modules,
      researchDraft: false,
      scenes: filmPackage.scenes ?? [],
      sources: sourcesModule?.kind === "sources-method" ? sourcesModule.sources : [],
      spoilerLevel: "NONE",
    }),
  );
  const noneIds = new Set(
    [...noneHtml.matchAll(/id="evidence-([a-z0-9-]+)"/g)].map((match) => match[1]!),
  );
  const endingRecords = (filmPackage.evidence ?? []).filter(
    (record) => record.spoilerLevel === "ENDING" || record.spoilerLevel === "FULL",
  );
  assert.ok(endingRecords.length > 0);
  for (const record of endingRecords) {
    assert.ok(!noneIds.has(record.id), `${record.id}: a level-NONE reader must not see this record`);
  }
});

test("a level-NONE reader is not told how the film ends", () => {
  // The first section is marked NONE, but one of its paragraphs described the set the
  // hero reaches only at the end, and a NONE evidence record spelled out the same
  // thing in its observation. A level is a promise about the text, not a label.
  const none = projectArticleSections(theTrumanShowArticle, "NONE");
  const text = JSON.stringify(none);
  for (const token of ["декораци", "нарисованн", "увидит только в", "Край неба", "EXIT"]) {
    assert.ok(!text.includes(token), `NONE projection leaked: ${token}`);
  }

  for (const record of theTrumanShowCanonicalPackage.evidence ?? []) {
    if (record.spoilerLevel !== "NONE") continue;
    assert.ok(
      !/декораци|нарисованн|шторм|дверь EXIT/i.test(record.observation ?? ""),
      `${record.id}: a NONE record may not describe the ending`,
    );
  }
});

test("Film 001 spoilers=NONE renders no scene from the last act", () => {
  const filmPackage = theTrumanShowCanonicalPackage;
  const render = (spoilerLevel: "NONE" | "FULL") =>
    renderToStaticMarkup(
      createElement(FilmSceneTable, {
        evidence: filmPackage.evidence ?? [],
        researchDraft: false,
        scenes: filmPackage.scenes ?? [],
        spoilerLevel,
      }),
    );

  // «Край неба и дверь» is the last scene of the film. It was in the table for every
  // reader, because the table was handed every scene and filtered none.
  const noneHtml = render("NONE");
  const fullHtml = render("FULL");
  assert.ok(fullHtml.includes("Край неба"), "the full level must show the ending scene");
  assert.ok(!noneHtml.includes("Край неба"), "level NONE must not show the ending scene");
  assert.match(noneHtml, /скрыто до выбранного уровня спойлеров/);
});

test("scene navigation counts only visible evidence and always reaches a register", () => {
  const film = theTrumanShowCanonicalPackage;
  const safe = film.evidence?.find((record) => record.id === "truman-ev-light");
  assert.ok(safe?.sceneId);
  const scene = film.scenes?.find((item) => item.id === safe.sceneId);
  assert.ok(scene && scene.spoilerLevel === "NONE");
  const hidden = { ...safe, id: "test-hidden-evidence", label: "HIDDEN EVIDENCE SENTINEL", spoilerLevel: "FULL" as const };
  const evidence = [safe, hidden];
  const table = renderToStaticMarkup(createElement(FilmSceneTable, {
    evidence, scenes: [scene], researchDraft: false, spoilerLevel: "NONE",
  }));
  assert.match(table, new RegExp(`id="scene-${scene.id}"`));
  assert.match(table, /Сцены фильма: начало, название, состояние проверки и число опор/);
  assert.doesNotMatch(table, /Сцены фильма: начало, длительность/);
  assert.match(table, /отмечено, что он не записан/);
  assert.ok(table.includes(`aria-label="Опоры · 1 — сцена «${scene.shortLabel}»"`));
  assert.match(table, />Опоры · 1<\/summary>/);
  assert.match(table, new RegExp(`href="#evidence-${safe.id}"`));
  assert.doesNotMatch(table, /HIDDEN EVIDENCE SENTINEL|test-hidden-evidence/);

  // A package can have records but no module claims. The scene link must still
  // land on the one canonical register row, and that row links back to the scene.
  const register = renderToStaticMarkup(createElement(FilmEvidenceMap, {
    modules: [], evidence, scenes: [scene], sources: [], researchDraft: false, spoilerLevel: "NONE",
  }));
  assert.match(register, new RegExp(`id="evidence-${safe.id}"`));
  assert.match(register, new RegExp(`href="#scene-${scene.id}"`));
  assert.doesNotMatch(register, /HIDDEN EVIDENCE SENTINEL|test-hidden-evidence/);
  assert.equal((register.match(new RegExp(`id="evidence-${safe.id}"`, "g")) ?? []).length, 1);
});

test("visible control labels remain in contextual accessible names", () => {
  const outline = renderToStaticMarkup(createElement(ReadingOutline, {
    sections: [{ id: "first", number: 1, heading: "Первый раздел" }, { id: "second", number: 2, heading: "Второй раздел" }],
  }));
  assert.match(outline, /aria-label="Разделы статьи без JavaScript"/);
  assert.match(outline, /href="#first"/);
  assert.match(outline, /href="#second"/);
  assert.match(outline, /aria-label="Разделы 01 — оглавление статьи"/);
  assert.match(outline, /class="readingOutlineWord">Разделы<\/span>/);
  assert.match(outline, /<\/span> <span class="readingOutlinePosition" aria-hidden="true">01<\/span>/);

  const film = theTrumanShowCanonicalPackage;
  for (const spoilerLevel of ["NONE", "FULL"] as const) {
    const table = renderToStaticMarkup(createElement(FilmSceneTable, {
      evidence: film.evidence ?? [], scenes: film.scenes ?? [], researchDraft: false, spoilerLevel,
    }));
    const summaries = [...table.matchAll(/<summary aria-label="([^"]+)">([^<]+)<\/summary>/g)];
    assert.ok(summaries.length > 0, `${spoilerLevel}: scene supports must exist`);
    for (const [, name, visible] of summaries) {
      assert.ok(name.startsWith(`${visible} — сцена «`) && name.endsWith("»"), `${spoilerLevel}: ${name} vs ${visible}`);
    }
  }

  const production = renderToStaticMarkup(createElement(ProductionDossierView, {
    dossier: theTrumanShowProductionDossier, filmSlug: "the-truman-show", filmTitle: "Шоу Трумана",
  }));
  const references = [...production.matchAll(/<a href="#source-[^"]+" aria-label="([^"]+)">([^<]+)<\/a>/g)];
  assert.ok(references.length > 2, "production links must reference the registry");
  for (const [, name, visible] of references) {
    const prefix = `${visible} — источник: `;
    assert.ok(name.startsWith(prefix) && name.length > prefix.length, `${name} vs ${visible}`);
  }
  const wikipedia = references.filter(([, , visible]) => visible.startsWith("Wikipedia · "));
  assert.ok(new Set(wikipedia.map(([, name]) => name)).size >= 2, "same-publisher references remain distinct");
});

test("Homepage projection keeps the spoiler budget instead of filling the page", () => {
  // The homepage projects at NONE. The published film's relationship, permission,
  // meaning and craft modules carry higher levels, so their panels are absent —
  // the projection returns null/empty rather than a module that would spoil the
  // film, and the page renders what is left without inventing a placeholder.
  const projection = projectHomepage(theTrumanShowCanonicalPackage);
  assert.equal(projection.relationship, null);
  assert.deepEqual(projection.permissions, []);
  assert.deepEqual(projection.craft, []);
  assert.ok(projection.storyBeats.length > 0, "the safe tier still carries the story");
  assert.ok(projection.characters.length > 0, "and the people");
  for (const beat of projection.storyBeats) {
    assert.equal(beat.spoilerSafe, true, `${beat.label}: homepage beats must be spoiler-safe`);
  }
});

test("the stills off switch cannot be bypassed by preview content", async () => {
  const previousSwitch = process.env.DMR_FILM_STILLS_ENABLED;
  const previousPreview = process.env.DMR_PREVIEW_CONTENT_ENABLED;
  try {
    for (const preview of ["true", "false"]) {
      process.env.DMR_PREVIEW_CONTENT_ENABLED = preview;
      process.env.DMR_FILM_STILLS_ENABLED = "false";
      assert.equal(filmStillsServable(), false, `preview=${preview} must not override the off switch`);
      const response = await getFilmStill(new Request("https://example.test/film-stills/truman-light-210.jpg"), {
        params: Promise.resolve({ file: "truman-light-210.jpg" }),
      });
      assert.equal(response.status, 404, `preview=${preview} must not serve still bytes`);
      const home = projectHomepage(theTrumanShowCanonicalPackage, { stills: filmStillsServable() });
      assert.doesNotMatch(JSON.stringify(home), /film-stills\/truman-light/);
      const article = projectArticleSections(theTrumanShowArticle, "FULL", { stills: filmStillsServable() });
      assert.doesNotMatch(JSON.stringify(article), /film-stills\//);
      delete process.env.DMR_FILM_STILLS_ENABLED;
      assert.equal(filmStillsServable(), publishedFilmStillsEnabled);
    }
  } finally {
    if (previousSwitch === undefined) delete process.env.DMR_FILM_STILLS_ENABLED;
    else process.env.DMR_FILM_STILLS_ENABLED = previousSwitch;
    if (previousPreview === undefined) delete process.env.DMR_PREVIEW_CONTENT_ENABLED;
    else process.env.DMR_PREVIEW_CONTENT_ENABLED = previousPreview;
  }
});

test("Film 001 is published, and the stills carry their provenance", () => {
  // The editorial switch and the edition's publication are separate. The stills
  // carry an edition reference, image digests, approximate times and captions;
  // the supplied material does not independently prove the master association.
  // A page that cannot serve frames drops the picture and keeps the anchor.
  assert.equal(theTrumanShowCanonicalPackage.film.status, "published");
  assert.equal(publishedFilmStillsEnabled, true);

  for (const still of Object.values(trumanArticleStills)) {
    assert.match(still.credit, /Шоу Трумана.*1998.*Питер Уир/, "a still must identify the film and director");
    assert.equal(still.use, "critical-review");
    assert.ok(still.sampleTimeSeconds > 0);
    assert.match(still.imageSha256, /^[a-f0-9]{64}$/);
    assert.match(still.alt, /\S/);
  }

  const withFrames = projectArticleSections(theTrumanShowCanonicalPackage.article!, "FULL", { stills: true });
  const withoutFrames = projectArticleSections(theTrumanShowCanonicalPackage.article!, "FULL", { stills: false });

  const stillsOf = (projection: ReturnType<typeof projectArticleSections>) =>
    projection.visibleSections.flatMap((section) =>
      section.blocks.flatMap((block) => (block.kind === "timeline" ? block.items.filter((item) => item.still) : [])),
    );

  assert.equal(stillsOf(withFrames).length, 17);
  // Audio/subtitle claims remain linked to evidence, but do not acquire unrelated film frames.
  for (const id of ["truman-ev-radio", "truman-ev-marlon-retake"]) {
    assert.equal(stillsOf(withFrames).some((item) => item.evidenceId === id), false,
      `${id}: an audio or dialogue claim must not imply that its words are visible in a still`);
  }
  assert.equal(stillsOf(withoutFrames).length, 0, "a page with stills disabled must not cite a frame");
  for (const [level, expected] of [
    ["NONE", ["truman-ev-light"]],
    ["MINOR", ["truman-ev-light", "truman-ev-rain", "truman-ev-ghost", "truman-ev-europe", "truman-ev-elevator"]],
    ["MAJOR", ["truman-ev-light", "truman-ev-rain", "truman-ev-ghost", "truman-ev-europe", "truman-ev-knife-tools", "truman-ev-meryl-held", "truman-ev-reunion", "truman-ev-elevator", "truman-ev-sylvia"]],
  ] as const) {
    const projected = projectArticleSections(theTrumanShowCanonicalPackage.article!, level, { stills: true });
    assert.deepEqual(stillsOf(projected).map((item) => item.evidenceId).sort(), [...expected].sort(), `${level}: no higher-spoiler frame may leak`);
  }

  // Dropping the picture must not drop the anchor: the reader still gets the second.
  const anchorsOf = (projection: ReturnType<typeof projectArticleSections>) =>
    projection.visibleSections.flatMap((section) =>
      section.blocks.flatMap((block) => (block.kind === "timeline" ? block.items.map((item) => item.id) : [])),
    );
  assert.deepEqual(anchorsOf(withoutFrames), anchorsOf(withFrames));
});

test("Homepage never presents a generated illustration as a film frame", () => {
  // docs/54 §7: the cover is an illustration and is labelled as one. The page used
  // to print «Кадр фильма» over it and a «Кадр · 0001» meta chip — the one caption
  // this site cannot afford, because it is the same error the article spends a
  // section correcting.
  for (const file of ["src/components/film-index-filter.tsx", "src/components/film-media-frame.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.ok(!source.includes("Кадр фильма"), `${file}: the cover must not be called a frame of the film`);
    assert.ok(!source.includes('metaLeft="Кадр'), `${file}: no art chip may claim a frame number`);
    assert.ok(!source.includes("Живой кадр"), `${file}: generated art is not a live frame`);
    assert.ok(source.includes("не кадр фильма"), `${file}: the cover must state that it is a drawing`);
  }
});

test("Film 001 every evidence card states the basis of its own verification", () => {
  // «Verified» is not a description. Each record must state the material and
  // scope, derived from its ledger or an explicitly documented later check.
  const ledgerStatus = new Map(
    [...trumanVisualVerifications, ...trumanPostLockEvidenceVerifications].map((record) => [
      record.evidenceId,
      record.status,
    ]),
  );
  const expectedMaterial = {
    VISUAL_CONFIRMED: "frames",
    CONTRADICTED: "frames",
    TRANSCRIPT_CONFIRMED: "subtitle-track",
    PENDING_LOCAL_REVIEW: "frames",
  } as const;

  for (const record of theTrumanShowCanonicalPackage.evidence ?? []) {
    assert.ok(record.basis, `${record.id}: no review basis`);
    assert.ok(record.basis.observations > 0, `${record.id}: basis with no observations`);
    assert.deepEqual(
      record.basis.unrecorded,
      ["reviewer", "date"],
      `${record.id}: the ledger records neither reviewer nor date; say so`,
    );

    if (record.basis.window && record.timestampSeconds !== undefined) {
      assert.ok(
        record.timestampSeconds >= record.basis.window.from &&
          record.timestampSeconds <= record.basis.window.to,
        `${record.id}: the cited second is outside the reviewed window`,
      );
    } else {
      assert.ok(
        record.basis.inheritedFrom,
        `${record.id}: only a half of a split record may lack its own window`,
      );
    }

    const status = ledgerStatus.get(record.id);
    if (status) {
      if (record.basis.material === "clip-frames") {
        assert.ok(["truman-ev-knife", "truman-ev-reunion"].includes(record.id), `${record.id}: only a documented new clip check may supersede the ledger`);
        assert.equal(record.basis.windowApproximate, true);
        assert.match(record.basis.note ?? "", /предоставленного фрагмента/);
      } else if (record.id === "truman-ev-escape") {
        // A later SRT check replaces the mixed picture/text ledger for this claim.
        assert.equal(record.basis.material, "subtitle-track");
        assert.match(record.basis.note ?? "", /SRT, блоки 603–604/);
      } else {
        assert.equal(record.basis.material, expectedMaterial[status], `${record.id}: material drifted`);
      }
      assert.equal(record.basis.outcome === "refused", status !== "VISUAL_CONFIRMED" && status !== "TRANSCRIPT_CONFIRMED",
        `${record.id}: a record the ledger refused cannot read as seen`);
    }
  }

  // A window is not a continuous review: 4840 lies between the two individual
  // 4830/4850 observations and must not inherit "seen" at 4840.
  const boat = theTrumanShowCanonicalPackage.evidence?.find((record) => record.id === "truman-ev-boat");
  assert.ok(boat?.basis);
  assert.equal(boat.basis.anchorRelation, "between");
  assert.equal(boat.basis.outcome, "pending");
  assert.deepEqual(boat.basis.observationTimes, [4830, 4850]);
  assert.equal(boat.basis.inheritedFrom, "truman-ev-boat");
  const boatMarkup = renderToStaticMarkup(createElement(EvidenceBasisLine, { basis: boat.basis }));
  assert.match(boatMarkup, /01:20:30, 01:20:50/);
  assert.match(boatMarkup, /между отметками, а не отдельный проверенный кадр/);
  assert.match(boatMarkup, /не отдельная проверка/);
  assert.doesNotMatch(boatMarkup, /наблюдение подтверждено/);

  // The earlier parent boat scan remains pending at 4840s. The later independent
  // full-resolution source frames establish the SANTA MARIA stern title near
  // 4981s without pretending that the old 4830/4850 samples established it.
  const sail = theTrumanShowCanonicalPackage.evidence?.find((record) => record.id === "truman-ev-setting-sail");
  assert.ok(sail?.basis);
  assert.equal(sail.timestampSeconds, 4981);
  assert.equal(sail.basis.inheritedFrom, undefined);
  assert.deepEqual(sail.basis.window, { from: 4980, to: 4982 });
  assert.equal(sail.basis.material, "frames");
  assert.equal(sail.basis.observations, 3);
  assert.equal(sail.basis.outcome, "seen");
  assert.match(sail.observation, /4980–4982.*SANTA MARIA.*не доказывает.*создатели задумывали.*Колумба.*библейскую аллюзию/i);

  // A tally over linked records, not over links: the map renders one card per
  // claim–record link, and counting those is how «47 опор» comes to read as
  // 47 separate truths.
  const tally = tallyReviewBasis(theTrumanShowCanonicalPackage.evidence ?? []);
  const records = theTrumanShowCanonicalPackage.evidence ?? [];
  assert.equal(tally.records, records.length);
  assert.equal(
    tally.seen + tally.subtitle + tally.refused + tally.pending + tally.unrecorded,
    tally.records,
    "every record lands in exactly one bucket",
  );
  assert.equal(
    tally.unrecorded,
    records.filter((record) => !record.basis).length,
    "a record with no ledger entry must be counted as unrecorded, not as checked",
  );
  // The edition keeps a record its own review refused; a tally that cannot show
  // that is not a tally. The rain record is a rewrite, so the refusal is carried
  // on the replacement rather than dropped with the retired record.
  assert.ok(
    tally.refused + tally.rewritten >= 1,
    "a refused check must be visible either as a refused record or as a carried ancestor",
  );

  const rain = theTrumanShowCanonicalPackage.evidence?.find((record) => record.id === "truman-ev-rain");
  assert.equal(rain?.basis?.refusedAncestor, "truman-ev-raincloud");
  assert.equal(tally.rewritten, 1);
  assert.ok(rain?.basis);
  assert.deepEqual(rain.basis.window, { from: 750, to: 750 });
  assert.equal(rain.basis.windowApproximate, true);
  assert.equal(rain.basis.observations, 1);
  assert.equal(rain.basis.outcome, "seen");
});

test("review basis never upgrades a record the ledger did not confirm", () => {
  const frame = (frameTimeSeconds: number) => ({ frameTimeSeconds });

  assert.equal(reviewBasis(undefined), undefined);
  assert.equal(reviewBasis({ status: "VISUAL_CONFIRMED", frames: [] }), undefined);

  const pending = reviewBasis({ status: "PENDING_LOCAL_REVIEW", frames: [frame(10), frame(40)] });
  assert.ok(pending);
  // «Not checked yet» and «checked and did not hold» are different answers.
  assert.equal(pending.outcome, "pending");
  assert.match(evidenceBasisOutcomeLabels[pending.outcome], /не записана/);
  assert.deepEqual(pending.window, { from: 10, to: 40 });

  const ledger = { status: "VISUAL_CONFIRMED" as const, frames: [frame(10), frame(40)] };
  const listed = reviewBasis(ledger, 10);
  const between = reviewBasis(ledger, 25);
  const outside = reviewBasis(ledger, 41);
  assert.equal(listed?.anchorRelation, "listed");
  assert.equal(listed?.outcome, "seen");
  assert.equal(between?.anchorRelation, "between");
  assert.equal(between?.outcome, "pending");
  assert.deepEqual(between?.observationTimes, [10, 40]);
  assert.equal(outside?.anchorRelation, "outside");
  assert.equal(outside?.outcome, "pending");

  const transcript = reviewBasis({ status: "TRANSCRIPT_CONFIRMED", frames: [frame(3459.2), frame(3464.3)] });
  assert.ok(transcript);
  assert.equal(transcript.material, "subtitle-track");
  assert.equal(transcript.outcome, "subtitle");
  assert.equal(transcript.observations, 2);
});

test("the phone timeline keeps its basis, stills and captions in the one column", () => {
  const css = readStylesheet("src/styles/article/body.css");

  // Pinned to column 2 inside a one-column grid the basis created an implicit
  // track: the explicit 1fr track kept a character, so at 390px the timecode
  // stacked five lines high and every still rendered as a sliver.
  const pinned = css.indexOf(".articleTimelineBasis {\n  grid-column: 2;");
  const phone = css.lastIndexOf("  .articleTimelineBasis {\n    grid-column: 1 / -1;");
  assert.ok(pinned >= 0, "the split layout pins the basis to the evidence column");
  assert.ok(phone > pinned, "the phone override follows the pinned rule, so it wins on equal specificity");
  const phoneBlock = css.lastIndexOf("@media (max-width: 45em)", phone);
  assert.ok(phoneBlock >= 0 && !css.slice(phoneBlock, phone).includes("}"), "the override sits inside the phone block");
});


test("comparison is source-bound, symmetric, static without scripts and server-projected", () => {
  const film = theTrumanShowCanonicalPackage;
  const comparison = film.comparison;
  assert.ok(comparison);
  for (const level of ["NONE", "MINOR", "MAJOR"] as const) assert.equal(projectFilmComparison(comparison, level), null);
  for (const level of ["ENDING", "FULL"] as const) assert.equal(projectFilmComparison(comparison, level), comparison);
  for (const side of comparison.sides) {
    assert.deepEqual(Object.keys(side.cells), [...COMPARISON_DIMENSIONS]);
    for (const cell of Object.values(side.cells)) {
      assert.ok(cell.text.length > 50);
      assert.ok(side.kind === "FICTIONAL" ? cell.evidenceIds?.length : cell.sourceIds?.length);
    }
  }
  const markup = renderToStaticMarkup(createElement(FilmComparisonView, { comparison, evidence: film.evidence ?? [] }));
  assert.match(markup, /Труман Бёрбанк/);
  assert.match(markup, /Вацлав Гавел/);
  // РЕД.73 / docs/09 §38 (declared contract change, same shape as OCTANT round 27):
  // the explanation must still be SERVED, but it may no longer own layout — the
  // paragraph used to sit in the flow and hydration deleted it, lifting the
  // comparison by 84px at spoilers=full. The requirement is kept and strengthened:
  // wording present AND visuallyHidden AND bound to the controls via aria-describedby.
  assert.match(markup, /<p id="truman-comparison-controls-unavailable" class="visuallyHidden">[^<]*Выбор сторон недоступен, пока не загружены скрипты/);
  assert.match(markup, /aria-describedby="truman-comparison-controls-unavailable"/);
  assert.match(markup, /Сила бессильных/);
  assert.equal((markup.match(/scope="row"/g) ?? []).length, 7);
  assert.match(markup, /id="truman-comparison"/);

  const broken = structuredClone(film);
  assert.ok(broken.comparison);
  broken.comparison.sides[0].cells.decision.evidenceIds = ["not-evidence"];
  broken.comparison.sides[1].cells.counterpoint.sourceIds = ["not-source"];
  const errors = validateFilmPackage(broken).join("\n");
  assert.match(errors, /unknown evidence "not-evidence"/);
  assert.match(errors, /unknown historical source "not-source"/);
});

test("article context sources resolve separately from film evidence", () => {
  const article = structuredClone(theTrumanShowArticle);
  const blocks = article.sections.flatMap((section) => section.blocks).filter((block) => block.kind === "paragraph" && block.contextSourceIds?.length);
  assert.ok(blocks.length >= 3);
  for (const block of blocks) {
    assert.ok(block.kind === "paragraph" && block.support?.evidenceIds?.length);
    assert.ok(block.contextSourceIds?.every((id) => theTrumanShowProductionDossier.sources.some((source) => source.id === id)));
  }
  const block = blocks[0];
  assert.ok(block.kind === "paragraph");
  block.contextSourceIds = ["missing-context-source", "missing-context-source"];
  const errors = validateFilmArticle(article, trumanArticleContext()).join("\n");
  assert.match(errors, /unknown context source id "missing-context-source"/);
  assert.match(errors, /duplicate context source id "missing-context-source"/);
});

test("character art and counter-readings remain registered and spoiler-scoped", () => {
  const source = theTrumanShowCanonicalPackage.modules.find((module) => module.kind === "characters");
  assert.ok(source && source.kind === "characters");
  assert.ok(source.characters.every((character) => character.counterpoint));
  for (const character of source.characters.filter((item) => item.visual)) {
    const visual = character.visual;
    assert.ok(visual);
    const asset = illustrationFacts(visual.assetId);
    assert.equal(asset?.sourceKind, "generated");
    assert.equal(asset?.role, "illustration");
    assert.match(visual.caption, /не кадр/i);
  }
  const none = projectFilmModule(source, "NONE");
  assert.ok(none && none.kind === "characters");
  assert.equal(none.characters.find((character) => character.id === "truman-ch-truman")?.counterpoint, undefined);
  assert.equal(none.characters.some((character) => character.id === "truman-ch-christof"), false);
  const major = projectFilmModule(source, "MAJOR");
  assert.ok(major && major.kind === "characters");
  assert.ok(major.characters.find((character) => character.id === "truman-ch-christof")?.visual);
  assert.ok(!JSON.stringify(source.characters).includes("вторым дублем"));
});

test("dossier deal and pending reunion do not overclaim the available records", () => {
  const dossier = theTrumanShowProductionDossier;
  assert.match(dossier.standfirst, /сделку.*включала условие о режиссуре/i);
  assert.doesNotMatch(dossier.seoDescription ?? "", /сценарий купили за миллион/i);
  const relationships = theTrumanShowCanonicalPackage.modules.filter((module) => module.kind === "relationship");
  const reunion = relationships.flatMap((module) => module.events).find((event) => event.id === "truman-friend-reunion");
  assert.ok(reunion);
  assert.match(reunion.change, /ещё нужно проверить/i);
  assert.match(reunion.dimensions?.[0].after ?? "", /остаётся на проверке/i);
});

test("scene clip findings distinguish sampled evidence from the original master", () => {
  const records = theTrumanShowCanonicalPackage.evidence ?? [];
  const find = (id: string) => {
    const record = records.find((item) => item.id === id);
    assert.ok(record, `${id} is required`);
    return record;
  };
  const packageFrame = find("truman-ev-knife");
  const tools = find("truman-ev-knife-tools");
  const holding = find("truman-ev-meryl-held");
  const reunion = find("truman-ev-reunion");
  assert.match(packageFrame.observation, /этот кадр.*не показывает/i);
  assert.match(tools.observation, /инструменты перед собой/i);
  assert.match(holding.observation, /удерживает Мэрил/i);
  assert.match(reunion.observation, /ограждения моста/i);
  assert.doesNotMatch(reunion.observation, /в дверях дома/i);
  for (const record of [packageFrame, tools, holding, reunion]) {
    assert.equal(record.basis?.material, "clip-frames");
    assert.equal(record.basis?.outcome, "seen");
    assert.equal(record.basis?.windowApproximate, true);
    assert.match(record.basis?.note ?? "", /манифест/);
  }
  const html = renderToStaticMarkup(createElement(EvidenceBasisLine, { basis: reunion.basis }));
  assert.match(html, /кадры предоставленного фрагмента/);
  assert.match(html, /пределы отметок ≈/);
  assert.match(html, /исходный мастер независимо не пересчитан/);
  assert.match(html, /звук не проверен/);

  const blocks = theTrumanShowArticle.sections.flatMap((section) => section.blocks);
  const block = (id: string) => {
    const item = blocks.find((candidate) => candidate.id === id);
    assert.ok(item, `${id} is required`);
    return item;
  };
  const longest = block("truman-article-craft-hold-father");
  assert.ok(longest.kind === "measurement");
  assert.match(longest.text, /детектор действительно пропустил смены/i);
  const library = block("truman-article-craft-hold-library");
  assert.ok(library.kind === "measurement");
  assert.match(library.text, /не описание каждого момента/i);
  const verdict = block("truman-article-verdict-craft");
  assert.ok(verdict.kind === "paragraph");
  assert.match(verdict.text, /у моста.*аппаратной.*зрителями/i);
  const timeline = block("truman-article-bonds-anchors");
  assert.ok(timeline.kind === "timeline");
  assert.ok(timeline.items.find((item) => item.evidenceId === tools.id && /приблизительна/.test(item.label)));
  assert.ok(timeline.items.find((item) => item.evidenceId === holding.id && /приблизительна/.test(item.label)));
  assert.equal(timeline.items.find((item) => item.still === trumanArticleStills.merylTools)?.evidenceId, tools.id);
  assert.equal(timeline.items.find((item) => item.still === trumanArticleStills.merylHeld)?.evidenceId, holding.id);
  assert.equal(timeline.items.find((item) => item.still === trumanArticleStills.reunion)?.evidenceId, reunion.id);
  const props = block("truman-article-props-anchors");
  assert.ok(props.kind === "timeline");
  assert.equal(props.items.find((item) => item.still === trumanArticleStills.kitchen)?.evidenceId, packageFrame.id,
    "the packaging still cannot illustrate the later tools-in-hand moment");
});

test("light, subtitles and friendship keep observations separate from interpretation", () => {
  const records = theTrumanShowCanonicalPackage.evidence ?? [];
  const byId = (id: string) => {
    const record = records.find((item) => item.id === id);
    assert.ok(record, `${id} is required`);
    return record;
  };
  const light = byId("truman-ev-light");
  assert.match(light.observation, /крупном плане.*Sirius.*закрыто/i);
  assert.equal(light.basis?.material, "frames");
  assert.equal(light.basis?.windowApproximate, true);
  assert.match(trumanArticleStills.light.alt, /Sirius.*продолжение закрыто/i);
  assert.match(trumanArticleStills.light.caption, /Крупный план/);
  for (const id of ["truman-ev-light-explanation", "truman-ev-marlon", "truman-ev-marlon-retake"]) {
    assert.equal(byId(id).basis?.material, "subtitle-track");
    assert.equal(byId(id).basis?.outcome, "subtitle");
  }
  const friendship = theTrumanShowCanonicalPackage.modules.find((module) => module.id === "truman-mod-friendship");
  assert.ok(friendship && friendship.kind === "relationship");
  assert.match(friendship.summary, /не позволяют установить чувства/i);
  const autopsy = theTrumanShowCanonicalPackage.modules.find((module) => module.kind === "autopsy");
  assert.ok(autopsy && autopsy.kind === "autopsy");
  assert.match(autopsy.counterevidence ?? "", /фильм не доказывает/i);
  const blocks = theTrumanShowArticle.sections.flatMap((section) => section.blocks);
  for (const id of ["truman-article-machine-rain", "truman-article-rain-form", "truman-article-rain-meaning", "truman-article-rain-limits"]) {
    const block = blocks.find((item) => item.id === id);
    assert.ok(block && block.kind === "paragraph" && block.support?.evidenceIds.includes("truman-ev-rain"));
  }
  const camera = blocks.find((block) => block.id === "truman-article-camera-show");
  assert.ok(camera && camera.kind === "paragraph");
  assert.match(camera.text, /не устанавливает расположение конкретной камеры/);
  assert.ok(camera.support?.evidenceIds.includes("truman-ev-meryl-held"));
  const duel = blocks.find((block) => block.id === "truman-article-duel-promise");
  assert.ok(duel && duel.kind === "duel");
  assert.doesNotMatch(JSON.stringify(duel), /Что слышит Труман|между записями показана аппаратная/);
});

test("published methodology does not turn supplied metadata into a viewing or audio claim", () => {
  const sources = theTrumanShowCanonicalPackage.modules.find((module) => module.kind === "sources-method");
  assert.ok(sources && sources.kind === "sources-method");
  assert.match(sources.analyzedEdition, /фильм опубликован/i);
  assert.match(sources.analyzedEdition, /SHA-256 всего MKV.*повторно измерены.*совпали/i);
  assert.doesNotMatch(sources.analyzedEdition, /хеш повторно не пересчитан|исходный файл при этой проверке недоступен/i);
  assert.match(sources.analyzedEdition, /не непрерывное прослушивание фильма.*не удостоверение голоса/i);
  assert.doesNotMatch(sources.analyzedEdition, /remains draft|scene-by-scene|Dialogue basis/i);
  const master = sources.sources.find((source) => source.kind === "film-edition");
  assert.match(master?.locator ?? "", /выборочно декодирована.*офлайн-ASR.*не было/i);
  assert.doesNotMatch(master?.locator ?? "", /Дорожка не прослушана в этой проверке/i);
  assert.equal(evidenceBasisMaterialLabels.frames, "отдельные кадры");
  assert.match(evidenceBasisOutcomeLabels.subtitle, /тексту субтитров/);

  const verdict = theTrumanShowCanonicalPackage.modules.find((module) => module.kind === "final-synthesis");
  assert.ok(verdict && verdict.kind === "final-synthesis");
  assert.ok(verdict.qualifications.some((item) => /не заменяют просмотр со звуком/.test(item)));
  assert.doesNotMatch(verdict.qualifications.join(" "), /фильм при этом остаётся черновиком/);
  assert.match(theTrumanShowArticle.closing?.text ?? "", /4 ноября 2026 года.*независимо пересчитан по SHA-256.*полного непрерывного просмотра со звуком это не заменяет/i);
  assert.doesNotMatch(theTrumanShowArticle.closing?.text ?? "", /исходный файл здесь повторно не проверялся/i);
  assert.doesNotMatch(theTrumanShowArticle.standfirst, /на измеренном файле/i);
  const productionMethod = theTrumanShowProductionDossier.sections.flatMap((section) => section.blocks)
    .find((block) => block.id === "prod-met-1");
  assert.ok(productionMethod?.kind === "paragraph");
  assert.doesNotMatch(productionMethod.text, /просмотренному мастеру/i);
  const productionLimits = theTrumanShowProductionDossier.sections.flatMap((section) => section.blocks)
    .find((block) => block.id === "prod-met-4");
  assert.ok(productionLimits?.kind === "paragraph");
  assert.match(productionLimits.text, /не заменяет повторной проверки исходного файла/i);
  assert.match(productionLimits.text, /отмечено, что он не записан/i);
  assert.doesNotMatch(productionLimits.text, /каждая сцена привязана к мастеру/i);
  const articleLimits = theTrumanShowArticle.sections.flatMap((section) => section.blocks)
    .find((block) => block.id === "truman-article-method-4");
  assert.ok(articleLimits?.kind === "paragraph");
  assert.match(articleLimits.text, /независимой возможности проверить/i);
  assert.match(theTrumanShowArticle.closing?.text ?? "", /полного непрерывного просмотра со звуком это не заменяет/i);
  assert.match(theTrumanShowArticle.standfirst, /доверять собственным глазам/i);
  assert.doesNotMatch(theTrumanShowArticle.standfirst, /у каждой опоры указан материал/i);
});

test("Film 001 reader distinguishes local master verification from detector reruns and sampled dialogue from voice attribution", () => {
  const blocks = theTrumanShowArticle.sections.flatMap((section) => section.blocks);
  const paragraph = (id: string) => {
    const block = blocks.find((item) => item.id === id);
    assert.ok(block && block.kind === "paragraph", `Expected paragraph: ${id}`);
    return block.text;
  };
  const cast = paragraph("truman-article-cast-marlon");
  assert.match(cast, /выборочная машинная сверка оригинальной английской дорожки.*повтор близких фраз/i);
  assert.match(cast, /не удостоверила голоса.*интонации.*не проверялся/);
  assert.doesNotMatch(cast, /звук и непрерывный монтаж мы не проверяли/);

  const relationship = paragraph("truman-article-bonds-friendship-2");
  assert.match(relationship, /машинное распознавание исходной английской дорожки.*не установило личность говорящего/i);
  assert.match(relationship, /не удостоверило интонацию/);
  const duel = blocks.find((item) => item.id === "truman-article-duel-promise");
  assert.ok(duel && duel.kind === "duel");
  assert.match(duel.open, /исходного английского звука.*не удостоверяет.*интонацией/);

  const totals = blocks.find((item) => item.id === "truman-article-craft-totals");
  assert.ok(totals && totals.kind === "measurement");
  assert.match(totals.text, /SHA-256 исходного файла независимо пересчитан.*детектор кадровой разницы заново не запускался/);
  const craftLimit = paragraph("truman-article-craft-4");
  assert.match(craftLimit, /повторная проверка SHA-256.*не означает повторного запуска самого детектора/);
  assert.doesNotMatch([totals.text, craftLimit].join(" "), /сам файл здесь повторно не проверялся|повторно сам мастер мы не проверяли/);
});

test("NONE character profile does not reveal the later Sylvia, Fiji or father plot", () => {
  const film = theTrumanShowCanonicalPackage;
  const characters = film.modules.find((module): module is CharactersModule => module.kind === "characters");
  assert.ok(characters);
  const none = projectFilmModule(characters, "NONE");
  const ending = projectFilmModule(characters, "ENDING");
  assert.ok(none && none.kind === "characters" && ending && ending.kind === "characters");
  const safe = none.characters.find((character) => character.id === "truman-ch-truman");
  const later = ending.characters.find((character) => character.id === "truman-ch-truman");
  assert.ok(safe && later);
  assert.doesNotMatch([safe.wants, safe.fears, safe.loyalties, safe.contradiction].join(" "), /Фиджи|Сильви|отц|тонущ/i);
  assert.match(later.arcSummary ?? "", /Фиджи.*Сильви|Сильви.*Фиджи/i);
  const home = projectHomepage(film);
  assert.doesNotMatch(JSON.stringify(home.characters), /Фиджи|Сильви|отц|тонущ/i);
});

test("scene-specific lens readings stay spoiler-scoped and use the gated article still", () => {
  const film = theTrumanShowCanonicalPackage;
  const scene = film.scenes?.find((item) => item.id === "truman-sc-day-10909");
  assert.ok(scene?.lensReadings && scene.lensReadings.length === 6);
  assert.equal(new Set(scene.lensReadings.map((reading) => reading.lens)).size, 6);
  const home = projectHomepage(film, { stills: true });
  assert.equal(home.sceneExample?.sceneId, scene.id);
  assert.equal(home.sceneExample?.readings.length, 6);
  assert.deepEqual(home.sceneExample?.still, trumanArticleStills.light);
  assert.match(home.sceneExample!.readings.find((reading) => reading.lens === "story")!.text, /субтитр.*звук не сверялся/i);
  assert.match(home.sceneExample!.readings.find((reading) => reading.lens === "craft")!.text, /Sirius.*закрыто/i);
  for (const reading of home.sceneExample!.readings) {
    assert.ok(reading.evidence.length > 0);
    for (const link of reading.evidence) {
      const record = film.evidence?.find((item) => item.id === link.id);
      assert.equal(record?.sceneId, scene.id);
      assert.equal(record?.spoilerLevel, "NONE");
    }
  }
  assert.equal(projectHomepage(film).sceneExample?.still, undefined, "unspecified picture policy must fail closed");
  const withoutPictures = projectHomepage(film, { stills: false });
  assert.equal(withoutPictures.sceneExample?.still, undefined);
  assert.doesNotMatch(JSON.stringify(withoutPictures), /film-stills\/truman-light/);

  const withCounter = structuredClone(film);
  withCounter.scenes!.find((item) => item.id === scene.id)!.lensReadings![1]!.support.counterevidenceIds = ["truman-ev-light-explanation"];
  assert.equal(projectHomepage(withCounter).sceneExample?.readings[1]?.counterevidence[0]?.id, "truman-ev-light-explanation");
  const counterHtml = renderToStaticMarkup(createElement(FilmSceneTable, {
    scenes: withCounter.scenes!, evidence: withCounter.evidence!, researchDraft: false, spoilerLevel: "NONE",
  }));
  assert.match(counterHtml, /Контропора: Объяснение в тексте субтитров/);

  const protectedFilm = structuredClone(film);
  const protectedScene = protectedFilm.scenes!.find((item) => item.id === scene.id)!;
  protectedScene.lensReadings![0]!.spoilerLevel = "FULL";
  protectedScene.lensReadings![0]!.text = "HIDDEN LENS SENTINEL";
  assert.equal(projectHomepage(protectedFilm).sceneExample, null, "an incomplete safe example is not filled with protected text");
  const render = (level: "NONE" | "FULL") => renderToStaticMarkup(createElement(FilmSceneTable, {
    scenes: protectedFilm.scenes!, evidence: protectedFilm.evidence!, researchDraft: false, spoilerLevel: level,
  }));
  assert.doesNotMatch(render("NONE"), /HIDDEN LENS SENTINEL/);
  assert.match(render("FULL"), /HIDDEN LENS SENTINEL/);
  assert.match(render("NONE"), /id="scene-lenses-truman-sc-day-10909"/);
});

test("scene lens integrity rejects duplicates, unsupported or cross-scene claims and spoiler inversions", () => {
  const film = structuredClone(theTrumanShowCanonicalPackage);
  const scene = film.scenes!.find((item) => item.id === "truman-sc-day-10909")!;
  const readings = scene.lensReadings!;
  readings[0]!.text = " ";
  readings[0]!.support.evidenceIds = ["truman-ev-exit"];
  readings.push({ ...readings[1]!, lens: readings[1]!.lens, support: { evidenceIds: [] } });
  const errors = validateFilmPackage(film).join("\n");
  assert.match(errors, /reading text is required/);
  assert.match(errors, /duplicate lens reading/);
  assert.match(errors, /evidenceIds must not be empty/);
  assert.match(errors, /evidence "truman-ev-exit" must belong to this scene/);
  assert.match(errors, /support evidence "truman-ev-exit" spoiler level .* exceeds claim level/);
  scene.spoilerLevel = "MINOR";
  assert.match(validateFilmPackage(film).join("\n"), /reading cannot be less spoiler-restricted than its scene/);
});

test("film-specific home art is registered as generated illustration, never evidence", () => {
  const asset = getFilmHomeAsset("the-truman-show");
  assert.ok(asset);
  assert.deepEqual(validateVisualAssetManifest(asset), []);
  assert.equal(asset.provenance.sourceKind, "generated");
  assert.match(asset.provenance.editorialNotes ?? "", /not a film frame/i);
  const display = asset.variants.find((variant) => variant.purpose === "display");
  assert.ok(display && display.src.startsWith("/art/"));
  assert.equal(readFileSync(`public${display.src}`).length, display.byteSize);
  assert.equal(getFilmHomeAsset("unknown-film"), undefined);
});

test("corrections reject every excessive evidence level and expose all permitted citations", () => {
  const evidence = theTrumanShowCanonicalPackage.evidence ?? [];
  const low = evidence.find((item) => item.id === "truman-ev-greeting");
  const high = evidence.find((item) => item.id === "truman-ev-wall");
  assert.ok(low && high && high.spoilerLevel === "ENDING");
  for (const level of ["NONE", "MINOR", "MAJOR"] as const) {
    const article = structuredClone(theTrumanShowArticle);
    const section = article.sections.find((item) => item.spoilerLevel === level);
    assert.ok(section);
    section.blocks.push({
      kind: "corrections", id: `synthetic-${level}`, contentSpoilerLevel: "NONE", caption: "Проверка",
      rows: [{ id: `row-${level}`, contentSpoilerLevel: "NONE", commonClaim: "Тезис", onScreen: "Поправка",
        evidenceId: low.id, evidenceIds: [high.id] }],
    });
    const errors = validateFilmArticle(article, trumanArticleContext()).join("\n");
    assert.match(errors, new RegExp(`synthetic-${level}.*evidence "truman-ev-wall".*exceeds section level "${level}"`));
  }

  const block = theTrumanShowArticle.sections.flatMap((section) => section.blocks).find((item) => item.kind === "corrections");
  assert.ok(block && block.kind === "corrections");
  const html = renderToStaticMarkup(createElement(ArticleCorrectionTable, {
    block, filmSlug: "the-truman-show", spoilerLevel: "FULL", describeMeasurement: describeTrumanMeasurement,
    evidenceById: new Map(evidence.map((record) => [record.id, record])),
  }));
  for (const id of ["truman-ev-knife", "truman-ev-knife-tools", "truman-ev-cocoa-subtitles", "truman-ev-tools-subtitles"]) {
    assert.ok(html.includes(`/films/the-truman-show?spoilers=full#evidence-${id}`), `missing visible correction link ${id}`);
  }
  // Defense in depth if a caller bypasses the registry: neither the URL nor the
  // label of an excessive evidence record enters the rendered correction.
  const unsafe = structuredClone(block);
  unsafe.rows = [{ id: "mixed", commonClaim: "тезис", onScreen: "поправка", contentSpoilerLevel: "NONE",
    evidenceIds: [low.id, high.id] }];
  const noneHtml = renderToStaticMarkup(createElement(ArticleCorrectionTable, {
    block: unsafe, filmSlug: "the-truman-show", spoilerLevel: "NONE", describeMeasurement: describeTrumanMeasurement,
    evidenceById: new Map(evidence.map((record) => [record.id, record])),
  }));
  assert.ok(noneHtml.includes(`#evidence-${low.id}`));
  assert.equal(noneHtml.includes(`#evidence-${high.id}`), false);
  assert.equal(noneHtml.includes(high.label), false);
});

test("measurement, table and correction validate authored and dataset display ceilings", () => {
  const measurement: ArticleBlock = { kind: "measurement", id: "synthetic-measurement", contentSpoilerLevel: "NONE",
    measurement: { table: "window", id: "wall" }, text: "Проверка" };
  const table: ArticleBlock = { kind: "measurement-table", id: "synthetic-table", contentSpoilerLevel: "NONE", caption: "Таблица",
    columns: ["Момент", "Переходы", "Субтитры"], rows: [{ id: "synthetic-row", contentSpoilerLevel: "NONE",
      label: "Момент", measurement: { table: "window", id: "wall" } }] };
  const corrections: ArticleBlock = { kind: "corrections", id: "synthetic-correction", contentSpoilerLevel: "NONE", caption: "Поправка",
    rows: [{ id: "synthetic-correction-row", contentSpoilerLevel: "NONE", commonClaim: "Тезис", onScreen: "Проверка",
      measurement: { table: "window", id: "wall" } }] };
  for (const level of ["NONE", "MINOR", "MAJOR"] as const) {
    const article = structuredClone(theTrumanShowArticle);
    const section = article.sections.find((item) => item.spoilerLevel === level);
    assert.ok(section);
    section.blocks.push(structuredClone(measurement), structuredClone(table), structuredClone(corrections));
    const errors = validateFilmArticle(article, trumanArticleContext()).join("\n");
    for (const id of ["synthetic-measurement", "synthetic-table", "synthetic-correction"]) {
      assert.match(errors, new RegExp(`${id}.*content spoiler level "ENDING" exceeds section level "${level}"`), id);
      assert.match(errors, new RegExp(`${id}.*context scene.*exceeds section level "${level}"`), id);
    }
  }
  // Even a generic aggregate view cannot downgrade an independently authored
  // caption, row label or correction text that declares a higher level.
  const article = structuredClone(theTrumanShowArticle);
  const section = article.sections[0];
  assert.equal(section.spoilerLevel, "NONE");
  if (measurement.kind !== "measurement" || table.kind !== "measurement-table" || corrections.kind !== "corrections") assert.fail("bad test fixture");
  measurement.measurement = { table: "totals", id: "master" }; measurement.contentSpoilerLevel = "ENDING";
  table.rows[0].measurement = { table: "totals", id: "master" }; table.rows[0].contentSpoilerLevel = "MAJOR";
  corrections.rows[0].measurement = { table: "totals", id: "master" }; corrections.contentSpoilerLevel = "MINOR";
  corrections.rows[0].contentSpoilerLevel = "ENDING";
  section.blocks.push(measurement, table, corrections);
  const errors = validateFilmArticle(article, trumanArticleContext()).join("\n");
  for (const pattern of [/synthetic-measurement\/content.*ENDING/, /synthetic-row\/content.*MAJOR/,
    /synthetic-correction\/content.*MINOR/, /synthetic-correction-row\/content.*ENDING/]) assert.match(errors, pattern);
});

test("measurement span metadata checks intermediate scenes, not only its endpoints", () => {
  const article = structuredClone(theTrumanShowArticle);
  article.sections[0].blocks.push({ kind: "measurement", id: "cross-three-scenes", contentSpoilerLevel: "NONE",
    measurement: { table: "hold", id: "synthetic" }, text: "Окно" });
  const scene = (id: string, start: number, end: number, spoilerLevel: "NONE" | "ENDING") => ({
    id, sequenceIndex: start + 1, startTimestampSeconds: start, endTimestampSeconds: end,
    shortLabel: id, spoilerLevel, verificationState: "VERIFIED" as const,
  });
  const sceneById = new Map([scene("start", 0, 2, "NONE"), scene("middle-ending", 2, 4, "ENDING"), scene("end", 4, 6, "NONE")].map((item) => [item.id, item]));
  const context = trumanArticleContext({ sceneById, resolveMeasurement: (ref: { id: string }) =>
    ref.id === "synthetic" ? { spoilerLevel: "NONE", context: { kind: "span", from: 1, to: 5 } } : undefined });
  assert.match(validateFilmArticle(article, context).join("\n"), /cross-three-scenes.*context scene "middle-ending".*exceeds section level "NONE"/);
});

test("ranked subtitle gaps have a neutral title and complete spoiler context", () => {
  for (const id of ["silence-01", "silence-02", "silence-06"]) {
    const ref = { table: "silence" as const, id };
    const view = describeTrumanMeasurement(ref);
    const metadata = trumanMeasurementMetadata(ref);
    assert.equal(view?.title, "Промежуток без записей субтитров");
    assert.match(view?.detail ?? "", /звук не проверен/);
    assert.ok(metadata?.context.kind === "span");
    const record = trumanMasterSilences.find((item) => item.id === id);
    assert.ok(record);
    assert.equal(metadata.context.from, record.from);
    assert.equal(metadata.context.to, record.to);
  }
  const longest = trumanMasterSilences[0];
  assert.notEqual(longest.startSceneId, longest.endSceneId, "first gap crosses a scene boundary");
});

test("kitchen and rain claims preserve separate visual and subtitle grounds", () => {
  const records = new Map((theTrumanShowCanonicalPackage.evidence ?? []).map((record) => [record.id, record]));
  assert.equal(records.get("truman-ev-knife")?.basis?.material, "clip-frames");
  assert.equal(records.get("truman-ev-knife-tools")?.basis?.material, "clip-frames");
  assert.equal(records.get("truman-ev-cocoa-subtitles")?.basis?.material, "subtitle-track");
  assert.equal(records.get("truman-ev-tools-subtitles")?.basis?.material, "subtitle-track");
  assert.match(records.get("truman-ev-tools-subtitles")?.observation ?? "", /не устанавливает говорящего.*интонацию/i);
  const rain = records.get("truman-ev-rain");
  assert.match(rain?.observation ?? "", /не устанавливает дальнейшее движение/i);
  assert.match(rain?.basis?.note ?? "", /номиналом 750.*PTS не установлен/i);
  const corrections = theTrumanShowArticle.sections.flatMap((section) => section.blocks).find((block) => block.kind === "corrections");
  assert.ok(corrections && corrections.kind === "corrections");
  assert.deepEqual(corrections.rows.find((row) => row.id === "truman-article-correction-knife")?.evidenceIds, ["truman-ev-knife"]);
  assert.deepEqual(corrections.rows.find((row) => row.id === "truman-article-correction-tools")?.evidenceIds, ["truman-ev-knife-tools"]);
  assert.deepEqual(corrections.rows.find((row) => row.id === "truman-article-correction-kitchen-text")?.evidenceIds,
    ["truman-ev-cocoa-subtitles", "truman-ev-tools-subtitles"]);
});

test("radio subtitle cue is not a verified radio frequency, speaker or audio", () => {
  const radio = theTrumanShowCanonicalPackage.evidence?.find((record) => record.id === "truman-ev-radio");
  assert.equal(radio?.basis?.material, "subtitle-track");
  assert.equal(radio?.basis?.outcome, "subtitle");
  assert.deepEqual(radio?.basis?.window, { from: 1798.265, to: 1805.098 });
  assert.match(radio?.observation ?? "", /по нему нельзя установить частоту, говорящего/i);
  assert.match(radio?.basis?.note ?? "", /не проверка звука или точного PTS/i);
  assert.doesNotMatch(radio?.observation ?? "", /92\.5/);
  const newspaper = theTrumanShowCanonicalPackage.evidence?.find((record) => record.id === "truman-ev-europe");
  assert.equal(newspaper?.basis?.windowApproximate, true);
  assert.match(newspaper?.basis?.note ?? "", /контактная сетка.*другой кадр/i);
  assert.match(newspaper?.observation ?? "", /нельзя установить.*тот ли это человек/i);
  const interviews = theTrumanShowCanonicalPackage.evidence?.find((record) => record.id === "truman-ev-interviews");
  assert.equal(interviews?.basis?.material, "subtitle-track");
  assert.deepEqual(interviews?.basis?.window, { from: 19.1, to: 24.474 });
  assert.equal(interviews?.basis?.outcome, "subtitle");
  assert.match(interviews?.observation ?? "", /имя говорящего.*не указано.*звук/i);
  const dialogue = theTrumanShowCanonicalPackage.evidence?.find((record) => record.id === "truman-ev-dialog");
  assert.equal(dialogue?.basis?.material, "subtitle-track");
  assert.deepEqual(dialogue?.basis?.window, { from: 5544.206, to: 5593.579 });
  assert.match(dialogue?.observation ?? "", /настоящим был ты/i);
  const design = theTrumanShowCanonicalPackage.evidence?.find((record) => record.id === "truman-ev-seahaven-design");
  assert.deepEqual(design?.basis?.window, { from: 4048.332, to: 4057.924 });
  assert.match(design?.observation ?? "", /имя говорящего и интонация.*не указаны/i);
});

test("craft context sources are linked, scoped and distinct from screen evidence", () => {
  const pkg = structuredClone(theTrumanShowCanonicalPackage);
  const craft = pkg.modules.find((module) => module.kind === "craft");
  const sources = pkg.modules.find((module) => module.kind === "sources-method");
  assert.ok(craft && craft.kind === "craft" && sources && sources.kind === "sources-method");
  const seaside = craft.observations.find((observation) => observation.id === "truman-craft-seaside");
  const vignette = craft.observations.find((observation) => observation.id === "truman-craft-vignette");
  assert.ok(seaside && vignette?.detail);
  assert.deepEqual(seaside.contextSourceIds, ["truman-src-asc"]);
  assert.deepEqual(vignette.contextSourceIds, ["truman-src-asc"]);
  assert.equal(seaside.support?.evidenceIds.includes("truman-ev-greeting"), false);
  assert.match(vignette.detail.postProduction, /цифровые индикаторы/i);
  assert.equal(sources.sources.find((source) => source.id === "truman-src-asc")?.href, "https://theasc.com/article/the-truman-show-cinematography/");
  assert.equal(sources.sources.find((source) => source.id === "truman-src-delusion")?.label.includes("Kirk Tjalas"), true);
  vignette.contextSourceIds = ["unknown-source"];
  const context = { resolveArticleMeasurement: (ref: { table: "totals" | "window" | "hold" | "silence"; id: string }) => trumanMeasurementMetadata(ref),
    resolveArticleContextSources: () => new Set(theTrumanShowProductionDossier.sources.map((source) => source.id)),
    resolveIllustration: illustrationFacts };
  assert.match(validateFilmPackage(pkg, context).join("\n"), /unknown context source "unknown-source"/);
  vignette.contextSourceIds = ["truman-src-asc"];
  const asc = sources.sources.find((source) => source.id === "truman-src-asc");
  assert.ok(asc);
  asc.spoilerLevel = "ENDING";
  assert.match(validateFilmPackage(pkg, context).join("\n"), /context source "truman-src-asc" exceeds observation spoiler level/);
});

test("living-frame benchmarks retain slow intervals and do not invent zero samples", () => {
  assert.equal(validInterval(450), true);
  assert.equal(validInterval(0), false);
  assert.equal(validInterval(-1), false);
  assert.equal(validInterval(Infinity), false);
  assert.equal(validInterval(NaN), false);
  assert.equal(intervalP95([]), null);
  assert.equal(intervalP95([0, -1, NaN, Infinity]), null);
  assert.equal(intervalP95([16, 17, 450, 500]), 500);
  assert.equal(intervalP95([16.1234]), 16.12);
  assert.equal(continueIntervalBenchmark(1199, 2), true);
  assert.equal(continueIntervalBenchmark(1200, 1), false);
  assert.equal(continueIntervalBenchmark(1200, 0), true);
  assert.equal(continueIntervalBenchmark(4999, 0), true);
  assert.equal(continueIntervalBenchmark(5000, 0), false);
});

test("split claims have their own matching material, or an explicitly pending shared basis", () => {
  const expectedByParent = {
    "truman-ev-knife": ["truman-ev-knife", "truman-ev-knife-tools", "truman-ev-knife-call", "truman-ev-meryl-held"],
    "truman-ev-reunion": ["truman-ev-reunion", "truman-ev-reunion-amnesia"],
    "truman-ev-boat": ["truman-ev-boat", "truman-ev-setting-sail"],
  };
  assert.deepEqual(trumanCanonicalEvidenceSummary.split, expectedByParent, "new split records need a ground-by-ground audit");
  const records = new Map((requireFilmPackageBySlug("the-truman-show").evidence ?? []).map((record) => [record.id, record]));
  const expectBasis = (record: EvidenceRecord | undefined, expected: {
    material: "frames" | "clip-frames" | "subtitle-track";
    outcome: "seen" | "subtitle" | "pending";
    observations: number;
    inheritedFrom?: string;
    window?: { from: number; to: number };
  }) => {
    assert.ok(record?.basis);
    assert.equal(record.basis.material, expected.material, `${record.id}: claim uses a different kind of material`);
    assert.equal(record.basis.outcome, expected.outcome, `${record.id}: wrong conclusion`);
    assert.equal(record.basis.observations, expected.observations, `${record.id}: wrong observation count`);
    assert.equal(record.basis.inheritedFrom, expected.inheritedFrom, `${record.id}: wrong lineage`);
    assert.deepEqual(record.basis.window, expected.window, `${record.id}: wrong observation window`);
  };
  const expectations: Array<[string, Parameters<typeof expectBasis>[1]]> = [
    ["truman-ev-knife", { material: "clip-frames", outcome: "seen", observations: 1, window: { from: 3255, to: 3255 } }],
    ["truman-ev-knife-tools", { material: "clip-frames", outcome: "seen", observations: 2, window: { from: 3265, to: 3270 } }],
    ["truman-ev-meryl-held", { material: "clip-frames", outcome: "seen", observations: 1, window: { from: 3275, to: 3275 } }],
    ["truman-ev-knife-call", { material: "subtitle-track", outcome: "subtitle", observations: 1, window: { from: 3272.199, to: 3275.236 } }],
    ["truman-ev-reunion", { material: "clip-frames", outcome: "seen", observations: 2, window: { from: 3591, to: 3611 } }],
    ["truman-ev-reunion-amnesia", { material: "subtitle-track", outcome: "subtitle", observations: 4, window: { from: 3865.143, to: 3882.947 } }],
    ["truman-ev-boat", { material: "frames", outcome: "pending", observations: 2, inheritedFrom: "truman-ev-boat", window: { from: 4830, to: 4850 } }],
    ["truman-ev-setting-sail", { material: "frames", outcome: "seen", observations: 3, window: { from: 4980, to: 4982 } }],
  ];
  assert.deepEqual([...expectations.map(([id]) => id)].sort(), Object.values(expectedByParent).flat().sort());
  for (const [id, expected] of expectations) expectBasis(records.get(id), expected);

  const call = records.get("truman-ev-knife-call");
  const amnesia = records.get("truman-ev-reunion-amnesia");
  assert.ok(call?.basis && amnesia?.basis);
  assert.match(call.label, /субтитрах/i);
  assert.doesNotMatch(call.label, /крик|пустот/i);
  assert.match(call.observation, /Do something!.*оригинальной звуковой дорожки.*не установлено/i);
  assert.doesNotMatch(call.observation, /не прослушан|произнёс Мэрил|обращена к Кристофу/i);
  assert.match(call.basis.note ?? "", /блок 391.*исходной английской дорожки.*ASR не удостоверяет говорящего/i);
  assert.match(amnesia.observation, /Amnesia.*Brilliant.*не называют говорящих.*не прослушан/i);
  assert.doesNotMatch(amnesia.observation, /утонул, но выжил/i);
  assert.match(amnesia.basis.note ?? "", /блоки 487–490/);
  assert.match(records.get("truman-ev-setting-sail")?.observation ?? "", /4980–4982.*SANTA MARIA.*не доказывает.*создатели задумывали/i);
  const rendered = renderToStaticMarkup(createElement(EvidenceBasisLine, { basis: call.basis }));
  assert.match(rendered, /встроенные субтитры.*не проверяет звук.*1 наблюдение/i);
  assert.doesNotMatch(rendered, /общая основа родительской записи/i);

  // Negative control: recreating the former inherited visual basis must fail
  // the claim-to-material test even though it has a valid-looking window.
  const counterfeit = structuredClone(call);
  assert.ok(counterfeit.basis);
  counterfeit.basis.material = "frames";
  counterfeit.basis.outcome = "seen";
  assert.throws(() => expectBasis(counterfeit, expectations.find(([id]) => id === call.id)![1]), /different kind of material/);
});

test("corrected sources and absence claims stay within the public registry and spoiler boundary", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  assert.equal(pkg, theTrumanShowCanonicalPackage);
  const sourceModule = pkg.modules.find((module) => module.kind === "sources-method");
  const draftModule = theTrumanShowDraftPackage.modules.find((module) => module.kind === "sources-method");
  assert.ok(sourceModule && sourceModule.kind === "sources-method");
  assert.ok(draftModule && draftModule.kind === "sources-method");
  const paramountUrl = "https://www.paramount.com/movies/the-truman-show";
  for (const list of [sourceModule, draftModule]) {
    const paramount = list.sources.find((source) => source.id === "truman-src-paramount");
    assert.equal(paramount?.href, paramountUrl);
    assert.match(paramount?.locator ?? "", /104 мин.*округлённ/i);
  }
  assert.ok(pkg.ingest?.edition.state === "LOCKED");
  assert.equal(pkg.ingest.edition.measuredRuntimeSeconds, 6177.792);
  assert.notEqual(pkg.ingest.edition.measuredRuntimeSeconds, 104 * 60);

  for (const level of ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"] as const) {
    const projected = projectFilmModule(sourceModule, level);
    assert.ok(projected && projected.kind === "sources-method");
    const markup = renderToStaticMarkup(createElement(SourcesMethodModuleView, { module: projected }));
    assert.match(markup, /href="https:\/\/www\.paramount\.com\/movies\/the-truman-show"/);
    assert.equal(markup.includes("paramountpictures.com/movies/the-truman-show"), false);
    assert.equal(projected.sources.some((source) => source.id === "truman-src-filmplothub"), level === "FULL");
    assert.equal(projected.sources.some((source) => source.id === "truman-src-englishlit"), level === "FULL");
    assert.equal(markup.includes("FilmPlotHub"), level === "FULL");
  }
  const tunnel = sourceModule.sources.find((source) => source.id === "truman-src-filmplothub");
  const headlines = sourceModule.sources.find((source) => source.id === "truman-src-englishlit");
  assert.match(tunnel?.locator ?? "", /пересказ утверждает.*выборочные наблюдения.*не подтверждают.*не доказывают/i);
  assert.match(headlines?.locator ?? "", /Who Needs Europe.*Crackdown on Homeless.*выборочном кадре.*не исключает/i);
  assert.doesNotMatch(pkg.scenes?.find((scene) => scene.id === "truman-sc-hes-gone")?.summary ?? "", /подкоп/i);

  const escape = pkg.evidence?.find((record) => record.id === "truman-ev-escape");
  assert.equal(escape?.basis?.material, "subtitle-track");
  assert.deepEqual(escape?.basis?.window, { from: 4642.986, to: 4650.235 });
  assert.equal(escape?.basis?.observations, 2);
  assert.match(escape?.observation ?? "", /Независимая выборка.*английской дорожки.*не доказывают точный путь побега.*личности говорящих/i);
  assert.doesNotMatch(escape?.observation ?? "", /прорыл подкоп|вырыл тоннель|звук отдельно не прослушан/i);
  assert.match(escape?.basis?.note ?? "", /блоки 603–604/);

  for (const level of ["NONE", "MINOR", "MAJOR", "ENDING"] as const) {
    const projection = projectArticleSections(pkg.article!, level);
    assert.equal(JSON.stringify(projection.visibleSections).includes("truman-article-correction-tunnel"), false);
  }
  const full = projectArticleSections(pkg.article!, "FULL");
  const corrections = full.visibleSections.flatMap((section) => section.blocks).find((block) => block.kind === "corrections");
  assert.ok(corrections && corrections.kind === "corrections");
  const row = corrections.rows.find((item) => item.id === "truman-article-correction-tunnel");
  const newspaper = corrections.rows.find((item) => item.id === "truman-article-correction-headline");
  assert.match(row?.commonClaim ?? "", /FilmPlotHub.*подкоп/i);
  assert.match(row?.onScreen ?? "", /не подтверждают.*не доказывают отсутствия/i);
  assert.match(newspaper?.onScreen ?? "", /отдельном кадре.*не исключает.*не устанавливает личность/i);
  const markup = renderToStaticMarkup(createElement(ArticleCorrectionTable, {
    block: corrections, filmSlug: "the-truman-show", spoilerLevel: "FULL",
    evidenceById: new Map((pkg.evidence ?? []).map((record) => [record.id, record])),
    describeMeasurement: describeTrumanMeasurement,
  }));
  assert.match(markup, /spoilers=full#evidence-truman-ev-escape/);
  assert.match(markup, /встроенные субтитры.*подтверждено по тексту субтитров/i);
});

test("confirmed sail number and stern name do not prove authorial Psalm intent or subtitle speakers", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const blocks = pkg.article!.sections.flatMap((section) => section.blocks);
  const sail = blocks.find((block) => block.id === "truman-article-biblical-sail");
  const voice = blocks.find((block) => block.id === "truman-article-biblical-voice");
  assert.ok(sail && sail.kind === "paragraph");
  assert.ok(voice && voice.kind === "paragraph");
  assert.match(sail.text, /Lozier Institute.*Псалом 138:9–10.*SANTA MARIA.*4981 с.*139.*5235 с.*авторский замысел.*не установлены/i);
  assert.doesNotMatch(sail.text, /надписи отдельно не проверены|установленная отсылка/i);
  assert.deepEqual(sail.contextSourceIds, ["src-lozier"]);
  assert.deepEqual(sail.support?.evidenceIds, ["truman-ev-setting-sail", "truman-ev-sail-139"]);
  const direct = pkg.evidence?.find((record) => record.id === "truman-ev-sail-139");
  assert.ok(direct);
  assert.equal(direct.sceneId, "truman-sc-cue-the-storm");
  assert.equal(direct.timestampSeconds, 5235);
  assert.deepEqual(direct.basis?.window, { from: 5234, to: 5236 });
  assert.equal(direct.basis?.material, "frames");
  assert.equal(direct.basis?.outcome, "seen");
  assert.equal(direct.basis?.observations, 3);
  assert.match(direct.observation, /139.*отдельно подтверждают кадры 4980–4982 с.*не доказывают намеренную отсылку/i);
  assert.match(voice.text, /субтитрах.*не устанавливает говорящего или звучание.*если сцена подтвердит/i);
  assert.equal(pkg.evidence?.find((record) => record.id === "truman-ev-setting-sail")?.basis?.outcome, "seen");
  assert.equal(pkg.evidence?.find((record) => record.id === "truman-ev-dialog")?.basis?.material, "subtitle-track");

  const dossier = getProductionDossier("the-truman-show");
  assert.ok(dossier);
  const productionBlocks = dossier.sections.flatMap((section) => section.blocks);
  const reading = productionBlocks.find((block) => block.id === "prod-read-13");
  const myths = productionBlocks.flatMap((block) => block.kind === "myths" ? block.rows : []);
  assert.ok(reading && reading.kind === "paragraph");
  assert.match(reading.text, /Lozier Institute.*139.*SANTA MARIA.*4981 с.*139.*5235 с.*авторского намерения/i);
  assert.match(myths.find((row) => row.id === "prod-myth-row-12")?.verdict ?? "", /139.*5235 с.*SANTA MARIA.*4981 с.*не устанавливают авторский замысел/i);
  const sailNumber = dossier.claims.find((claim) => claim.id === "claim-psalm-139-sail");
  assert.match(sailNumber?.text ?? "", /Lozier Institute сообщает.*139.*независимо подтверждён.*замысел авторов отдельно не доказан/i);
  const nameClaim = dossier.claims.find((claim) => claim.id === "claim-santa-maria");
  assert.match(nameClaim?.text ?? "", /Lozier Institute.*SANTA MARIA.*4980–4982 с.*замысел.*не доказан/i);
  const intent = dossier.claims.find((claim) => claim.id === "claim-psalm-139-intent");
  assert.match(intent?.text ?? "", /139.*проверен на кадрах.*интенция/i);
  assert.ok(!sailNumber?.sourceIds.includes("src-markpshea"));
  assert.match(dossier.sources.find((source) => source.id === "src-markpshea")?.supports ?? "", /номер 139 не упомянут/i);
  assert.match(dossier.sources.find((source) => source.id === "src-moviefone")?.supports ?? "", /текст статьи не получен/i);
});

function buildIdentifiedPromotionFixture(): FilmPackage {
  const filmPackage = buildResearchTierPackage();
  filmPackage.ingest = {
    edition: {
      state: "MASTER_IDENTIFIED",
      sourceId: "film-master",
      editionIdentity: "Exact file-based viewing master",
      measuredRuntimeSeconds: 6000,
      timestampConvention: "Matroska PTS from 00:00:00.000",
      identifiedAt: "2026-09-15",
      note: "Measured master; canonical migration still pending.",
      frameRate: "24000/1001",
      audioTrack: "English Original",
      subtitleTrack: "Embedded English SubRip",
      masterDigest: "sha256:test-master",
    },
    masterSegmentation: {
      basis: "EMBEDDED_CHAPTERS",
      coverage: "COMPLETE",
      segments: [
        {
          id: "segment-1",
          sequenceIndex: 1,
          startTimestampSeconds: 0,
          endTimestampSeconds: 3000,
        },
        {
          id: "segment-2",
          sequenceIndex: 2,
          startTimestampSeconds: 3000,
          endTimestampSeconds: 6000,
        },
      ],
    },
  };
  return filmPackage;
}

function buildValidPromotionInput(
  sourcePackage: FilmPackage,
): LockedFilmPromotionInput {
  const sourcesModule = sourcePackage.modules.find(
    (module) => module.kind === "sources-method",
  );
  if (!sourcesModule || sourcesModule.kind !== "sources-method") {
    throw new Error("promotion fixture requires sources-method");
  }

  return {
    verifiedAt: "2026-09-17",
    scenes: [
      {
        id: "canonical-scene",
        sequenceIndex: 1,
        shortLabel: "Verified scene",
        startTimestampSeconds: 10,
        endTimestampSeconds: 120,
        verificationState: "VERIFIED",
        spoilerLevel: "NONE",
      },
    ],
    evidence: [
      {
        id: "canonical-evidence",
        label: "Canonical evidence",
        observation: "Observed directly in the locked viewing master.",
        sceneId: "canonical-scene",
        timestampSeconds: 30,
        sourceIds: ["film-master"],
        spoilerLevel: "NONE",
      },
    ],
    modules: [
      {
        ...structuredClone(sourcesModule),
        editorialRevision: "canonical-1",
        analyzedEdition: "Exact file-based viewing master; locked canonical pass.",
      },
    ],
  };
}

test("atomic FilmPackage promotion validates a complete LOCKED candidate without mutating research", () => {
  const source = buildIdentifiedPromotionFixture();
  const sourceSnapshot = structuredClone(source);
  const input = buildValidPromotionInput(source);

  const result = prepareLockedFilmPromotion(source, input);
  assert.equal(result.ok, true);

  if (!result.ok) return;

  assert.deepEqual(validateFilmPackage(result.filmPackage), []);
  assert.equal(result.filmPackage.research, undefined);
  assert.equal(Object.hasOwn(result.filmPackage, "research"), false);
  assert.equal(result.filmPackage.ingest?.edition.state, "LOCKED");

  const lockedEdition = result.filmPackage.ingest?.edition;
  assert.ok(lockedEdition && lockedEdition.state === "LOCKED");
  assert.equal(lockedEdition.sourceId, "film-master");
  assert.equal(lockedEdition.editionIdentity, "Exact file-based viewing master");
  assert.equal(lockedEdition.measuredRuntimeSeconds, 6000);
  assert.equal(lockedEdition.timestampConvention, "Matroska PTS from 00:00:00.000");
  assert.equal(lockedEdition.verifiedAt, "2026-09-17");
  assert.equal(lockedEdition.frameRate, "24000/1001");
  assert.equal(lockedEdition.audioTrack, "English Original");
  assert.equal(lockedEdition.subtitleTrack, "Embedded English SubRip");
  assert.equal(lockedEdition.masterDigest, "sha256:test-master");

  assert.deepEqual(
    result.filmPackage.ingest?.masterSegmentation,
    source.ingest?.masterSegmentation,
  );
  assert.notEqual(
    result.filmPackage.ingest?.masterSegmentation,
    source.ingest?.masterSegmentation,
  );

  assert.deepEqual(source, sourceSnapshot);
  assert.equal(source.research?.state, "SECONDARY_SOURCES");
  assert.equal(source.ingest?.edition.state, "MASTER_IDENTIFIED");
  assert.equal(source.scenes?.[0]?.verificationState, "DRAFT");
  assert.deepEqual(source.evidence?.[0]?.sourceIds, ["reference-source"]);
});

test("atomic FilmPackage promotion fails closed on DRAFT scenes and secondary-source evidence", () => {
  const source = buildIdentifiedPromotionFixture();
  const input = buildValidPromotionInput(source);
  input.scenes[0] = {
    ...input.scenes[0]!,
    verificationState: "DRAFT",
  };
  input.evidence[0] = {
    ...input.evidence[0]!,
    sourceIds: ["reference-source"],
  };

  const result = prepareLockedFilmPromotion(source, input);
  assert.equal(result.ok, false);
  if (result.ok) return;

  assert.ok(
    result.errors.includes(
      'evidence/canonical-evidence: real-film canonical evidence must reference locked film-edition source "film-master".',
    ),
  );
  assert.ok(
    result.errors.includes(
      'evidence/canonical-evidence: canonical evidence cannot reference unverified scene "canonical-scene".',
    ),
  );
  assert.equal(source.ingest?.edition.state, "MASTER_IDENTIFIED");
  assert.equal(source.research?.state, "SECONDARY_SOURCES");
});

test("atomic FilmPackage promotion accepts only MASTER_IDENTIFIED as its source transition state", () => {
  const targetOnly = buildResearchTierPackage();
  const targetInput: LockedFilmPromotionInput = {
    verifiedAt: "2026-09-17",
    scenes: [],
    evidence: [],
    modules: [],
  };

  const targetResult = prepareLockedFilmPromotion(targetOnly, targetInput);
  assert.deepEqual(targetResult, {
    ok: false,
    errors: [
      "promotion: source edition must be MASTER_IDENTIFIED; received TARGET_ONLY.",
    ],
  });

  const identified = buildIdentifiedPromotionFixture();
  const successful = prepareLockedFilmPromotion(
    identified,
    buildValidPromotionInput(identified),
  );
  assert.equal(successful.ok, true);
  if (!successful.ok) return;

  const lockedResult = prepareLockedFilmPromotion(successful.filmPackage, {
    verifiedAt: "2026-09-18",
    scenes: successful.filmPackage.scenes ?? [],
    evidence: successful.filmPackage.evidence ?? [],
    modules: successful.filmPackage.modules,
  });
  assert.deepEqual(lockedResult, {
    ok: false,
    errors: [
      "promotion: source edition must be MASTER_IDENTIFIED; received LOCKED.",
    ],
  });
});

test("atomic FilmPackage promotion delegates verifiedAt validity to the canonical validator", () => {
  const source = buildIdentifiedPromotionFixture();
  const input = buildValidPromotionInput(source);
  input.verifiedAt = "2026-13-40";

  const result = prepareLockedFilmPromotion(source, input);
  assert.equal(result.ok, false);
  if (result.ok) return;

  assert.ok(
    result.errors.includes(
      "film: LOCKED edition verifiedAt must use a valid YYYY-MM-DD calendar date.",
    ),
  );
  assert.equal(source.ingest?.edition.state, "MASTER_IDENTIFIED");
});


test("journal catalogue projects zero, one and two published entries without leaking analysis", () => {
  const film = theTrumanShowCanonicalPackage;
  const draft = theFastAndTheFuriousDraftPackage;
  const second = { ...film, film: {...film.film, slug:"second-test-only", title:"Второй тестовый выпуск", catalogTeaser:"Безопасная завязка"} };
  assert.deepEqual(projectFilmIndex([draft]), []);
  const one = projectFilmIndex([draft,film]);
  assert.equal(one.length,1);
  assert.equal(one[0].slug,film.film.slug);
  assert.equal(one[0].teaser,film.film.catalogTeaser);
  assert.equal(one[0].coverSrc,"/art/truman-home-hero.jpg");
  assert.deepEqual(Object.keys(one[0]).sort(), ["coverSrc","originalTitle","position","published","slug","status","teaser","title","year"]);
  assert.deepEqual(projectFilmIndex([draft,film,second]).map(item=>item.slug),[film.film.slug,second.film.slug]);
  const preview = projectFilmIndex([draft,film],true);
  assert.equal(preview.length,2);
  assert.equal(preview[0].published,false);
  assert.equal(preview[0].teaser,undefined);
  assert.equal(projectFilmIndex([film, {...second,film:{...second.film,catalogTeaser:undefined,premise:"PROTECTED TEST CONTENT"}}])[1].teaser,undefined);
});


test("article contextual bibliography is visible, resolved and not scene-proof disclosure content", () => {
  const source = theTrumanShowProductionDossier.sources.find(source => source.id === "src-lozier")!;
  assert.ok(source);
  const sources = new Map([[source.id, source]]);
  const html = renderToStaticMarkup(createElement(ArticleContextSources, { ids: [source.id, source.id, "missing"], sources }));
  assert.match(html, /Контекстный источник, не экранная опора:/);
  assert.ok(html.includes(source.url)); assert.ok(html.includes(source.publisher));
  assert.equal((html.match(/<a /g) ?? []).length, 1);
  assert.doesNotMatch(html, /<details|hidden=|missing/);
  assert.equal(renderToStaticMarkup(createElement(ArticleContextSources, { ids: ["missing"], sources })), "");
  assert.equal(renderToStaticMarkup(createElement(ArticleContextSources, { ids: [source.id] })), "");
  const view = readFileSync("src/components/film-article/article-view.tsx", "utf8");
  assert.match(view, /<\/details>\s*\) : null}\s*<ArticleContextSources ids={block.contextSourceIds}/,
    "contextual source stays outside the scene-proof disclosure");
});


test("a deep link holds its landing line, and the landing has exactly one owner", () => {
  // Ported from OCTANT round 26 (5710a02) with the РЕД.74 single-owner rule.
  // The old VM-mocked bootstrap test is re-pointed here: its behavioural
  // guarantees (land after fonts, reader input wins, scroll-behavior restored)
  // now live in the runnable gates scripts/deep-link-landing-audit.mjs and
  // scripts/reader-input-wins-audit.mjs, measured in a real browser.
  const anchor = readFileSync("src/components/reader-initial-anchor.tsx", "utf8");
  assert.match(anchor, /behavior: "instant"/);
  assert.match(anchor, /HTMLDetailsElement/);
  assert.match(anchor, /scrollPaddingTop/);
  assert.match(anchor, /scrollMarginBlockStart/);
  // The reader's own input ends the hold; so does navigating to another fragment.
  for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    assert.ok(anchor.includes(`"${event}"`), `${event} must stop the hold`);
  }
  assert.match(anchor, /window\.addEventListener\("hashchange", stop\)/);
  assert.match(anchor, /root\.style\.scrollBehavior = previousBehavior/);
  assert.match(anchor, /document\.fonts\.ready\.then\(start, start\)/);

  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.equal((layout.match(/<ReaderInitialAnchor \/>/g) ?? []).length, 1, "one mount in the root layout covers every route");

  // РЕД.74 retired the early SSR bootstrap: it aimed once, only inside
  // .articleSection, and could not hold a landing that moved afterwards.
  // Two scroll owners must never race; the reference hold is the single owner.
  assert.ok(!existsSync("src/lib/reader-initial-anchor.ts"), "the retired SSR bootstrap must not return");
  const reading = readFileSync("src/components/film-article/film-article-reading.tsx", "utf8");
  assert.doesNotMatch(reading, /reader-initial-anchor|scrollIntoView/);

  // The hold is client-only and SSR-neutral: no markup, no inline script.
  assert.equal(renderToStaticMarkup(createElement(ReaderInitialAnchor)), "");

  // The no-JS contents stays an open list (docs/09 §37, reading-quality audit):
  // landing order, not a collapsed disclosure, makes the handover harmless.
  const outline = renderToStaticMarkup(createElement(ReadingOutline, {
    sections: [{ id: "first", number: 1, heading: "Первый раздел" }, { id: "second", number: 2, heading: "Второй раздел" }],
  }));
  assert.match(outline, /<nav class="sectionShell articleOutline" aria-label="Разделы статьи без JavaScript">/);
  assert.doesNotMatch(outline, /<details/);
  assert.doesNotMatch(outline, /articleOutlineFallback/);
  const outlineCss = readFileSync("src/styles/article/outline.css", "utf8");
  assert.match(outlineCss, /@media print \{ \.readingOutline \{ display: none; \} \}/);
  assert.doesNotMatch(outlineCss, /articleOutlineFallback/, "the retired fallback's CSS must not linger");
});

// --- Scene Study: the double-exposure research instrument -------------------

function studyContext(overrides: Partial<Parameters<typeof projectSceneStudy>[3]> = {}) {
  return {
    formatTimecode,
    stillsEnabled: true,
    stillsByKey: trumanArticleStills,
    resolveIllustration: illustrationView,
    articleHref: "/films/the-truman-show",
    evidenceHrefBase: "/films/the-truman-show",
    ...overrides,
  };
}

test("scene study resolves every beat from canonical evidence at its ceiling", () => {
  const projection = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "MAJOR", studyContext());
  assert.equal(projection.state, "ready");
  if (projection.state !== "ready") return;
  const { study } = projection;
  assert.equal(study.beats.length, trumanKitchenStudy.beats.length);
  assert.equal(study.positions.length, 3);
  assert.equal(study.sceneId, "truman-sc-mococoa");
  const evidenceById = new Map((theTrumanShowCanonicalPackage.evidence ?? []).map(r => [r.id, r]));
  for (const beat of study.beats) {
    const evidence = evidenceById.get(beat.evidenceId);
    assert.ok(evidence, `beat ${beat.id} must cite canonical evidence`);
    assert.equal(beat.timestampSeconds, evidence!.timestampSeconds);
    assert.equal(beat.timecode, formatTimecode(evidence!.timestampSeconds));
    assert.equal(beat.timecodeApproximate, evidence!.basis?.windowApproximate === true,
      `beat ${beat.id} must state the record's own binding precision, not assume a measured PTS`);
    assert.equal(beat.observation, evidence!.observation);
    for (const position of study.positions) {
      assert.ok(beat.readings[position.id]?.text.trim(), `beat ${beat.id} needs a ${position.id} reading`);
    }
  }
  // The two still-bearing beats resolve their frames only because rights allow.
  assert.ok(study.beats.find(b => b.id === "kitchen-tools")?.still);
  assert.ok(study.beats.find(b => b.id === "kitchen-held")?.still);
  assert.ok(study.illustration, "the authorial anchor illustration resolves");
});

test("cover reel states the draft status once, in the right slot", () => {
  const films = [
    { slug: "the-truman-show", title: "Шоу Трумана", year: 1998, href: "/films/the-truman-show", statusLabel: "Опубликовано", poster: "/covers/a.webp", video: "/covers/a.mp4", width: 1568, height: 672 },
    { slug: "the-fast-and-the-furious", title: "Форсаж", year: 2001, statusLabel: "В разработке", poster: "/covers/b.webp", video: "/covers/b.mp4", width: 1470, height: 630 },
  ];
  const html = renderToStaticMarkup(createElement(CoverReel, { films, motion: false }));
  // MAX SOLO W9: the draft's status belongs to the right slot, once.
  assert.equal((html.match(/coverReelStatus/g) ?? []).length, 1, "exactly one right-slot status");
  assert.equal((html.match(/В разработке/g) ?? []).length, 1, "the draft status must not be duplicated under the title");
  assert.equal((html.match(/coverReelAvailability/g) ?? []).length, 1, "only the published card keeps the left availability");
  assert.ok(html.includes('data-state="published"'), "the left availability is the published one");
  assert.ok(!html.includes('data-state="draft"'), "the draft no longer states availability on the left");
  assert.ok(html.includes('class="coverReelCta"'), "the published card keeps its action");
  // The accessible group label and the upcoming marker survive the move.
  assert.ok(html.includes('role="group"'), "the draft stays a labelled group");
  assert.ok(html.includes("Форсаж (2001) — в разработке"), "the group label still carries the status");
  // The upcoming marker differs between lines (the candidate carries
  // data-upcoming on the group); it is verified in the browser probe, not here.
});

test("optical seal stays a decoration: gated by room, forced-colors and pointer", () => {
  const svg = readFileSync("public/art/optical-seal.svg", "utf8");
  assert.ok(svg.startsWith("<svg"), "the seal is a standalone SVG");
  assert.ok(!/<script|<image|href=/.test(svg), "no scripts, no embedded rasters, no external references");
  assert.ok(svg.length < 12000, "the authored seal stays small enough to inline in a background");
  for (const file of ["src/styles/article/body.css", "src/styles/study/base.css"]) {
    const css = readFileSync(file, "utf8");
    const rule = css.split("\n").find(line => line.includes("optical-seal.svg"));
    assert.ok(rule, `${file} places the seal`);
    assert.ok(/pointer-events:none/.test(rule!), "the seal never takes pointer events");
    assert.ok(/content:""/.test(rule!), "the seal is a pseudo-element, not DOM content");
    // An oversized mark needs negative space; below 900px it is dropped, not shrunk.
    const gate = css.slice(0, css.indexOf(rule!));
    assert.ok(/@media \(min-width:900px\)/.test(gate.slice(gate.lastIndexOf("@media"))), "the seal is gated by available room");
    assert.ok(/@media \(forced-colors:active\)[^\n]*::after\s*\{\s*display:none/.test(css), "forced-colors drops the decoration");
  }
});

test("cover reel column obeys its box instead of the heading's min-content", () => {
  const css = readFileSync("src/styles/home/cover-reel.css", "utf8");
  const rule = css.split("\n").find(line => /^\.coverReel\s*\{/.test(line));
  assert.ok(rule, "the reel container rule exists");
  // An implicit grid column sizes to its widest item's min-content. At 320 the
  // heading pushed it to 302.75px inside a 284.16px box, so the track ran to
  // 320.67 and the last card ended at 320.86 — past the viewport, with no right
  // inset. minmax(0,1fr) lets the column shrink to the box (last card 302.39,
  // inset 17.61px). Guard the mechanism, not the measured number.
  assert.ok(/grid-template-columns:\s*minmax\(\s*0\s*,/.test(rule!), "the reel column must be allowed to shrink below min-content");
});

test("cover reel media is clipped inside the scrim's opaque band, never in forced-colors", () => {
  const css = readFileSync("src/styles/home/cover-reel.css", "utf8");
  const rule = css.split("\n").find(line => line.includes(".coverReelPoster") && line.includes("clip-path"));
  assert.ok(rule, "the media layers carry a clip");
  // The hover scale makes the media taller than the card, and the composited
  // media clip rounds the fractional bottom differently from the parent scrim,
  // leaving one raster row of poster below the card. The clip must stay inside
  // the band the scrim already makes opaque (95%), so it cannot cut picture.
  assert.ok(/clip-path:\s*inset\(0 0 4% 0\)/.test(rule!), "the clip removes only the bottom 4%, inside the opaque scrim floor");
  assert.ok(/\.coverReelVideo/.test(rule!), "the video is constrained too, not only the poster");
  // A gradient mask fixes the same row but cost ~2.3x the raster time per hover
  // cycle in a measured head-to-head; keep the cheaper mechanism.
  assert.ok(!/mask-image:\s*linear-gradient/.test(css), "no alpha-mask texture where a clip suffices");
  const guard = css.split("\n").find(line => /forced-colors:active/.test(line) && /clip-path:\s*none/.test(line));
  assert.ok(guard, "forced-colors drops the media clip");
  assert.ok(/\.coverReelPoster/.test(guard!) && /\.coverReelVideo/.test(guard!), "the guard covers both media layers");
});

test("cover reel never pairs an aspect ratio with a px height floor", () => {
  const css = readFileSync("src/styles/home/cover-reel.css", "utf8");
  // ANY px height combined with aspect-ratio sets a WIDTH: 220px at 16/11
  // demands 320px. On the integrated head that overflowed the grid column at
  // 320/360 (card overlapped the next by 31.53px, ran 17.92px past the viewport,
  // «next» stuck at 288 of 305). The column must drive the width.
  // OCTANT §17-XL found the first version of this guard watched only
  // `min-height`, so `height:220px` — same defect, same arithmetic — passed
  // silently. The invariant is the mechanism, not one property name.
  const rules = css.split("\n").filter(line => /^\s*\.coverReelLink\s*\{/.test(line));
  assert.ok(rules.length > 0, "the card rule exists");
  const heightProps = /(?:^|[;{\s])(?:min-|max-)?(?:height|block-size)\s*:\s*\d/;
  for (const rule of rules) {
    if (!/aspect-ratio:/.test(rule)) continue;
    assert.ok(!heightProps.test(rule), `aspect-ratio plus a px height forces a width: ${rule.slice(0, 80)}`);
  }
});

test("cover reel gives the focus ring room without exposing neighbours at rest", () => {
  const css = readFileSync("src/styles/home/cover-reel.css", "utf8");
  const scoped = css.split("\n").find(line => line.startsWith(".coverReelTrack:has(.coverReelLink:focus-visible)"));
  assert.ok(scoped, "the gutter is scoped to keyboard focus inside the reel");
  // 5px = 2px outline + 3px offset; the negative margin cancels the padding so
  // the card coordinate does not move when focus enters.
  assert.ok(/margin-inline:-5px/.test(scoped!), "the inline margin compensates the gutter");
  assert.ok(/padding-inline:5px/.test(scoped!), "the gutter matches outline + offset");
  assert.ok(/scroll-padding-inline:5px/.test(scoped!), "snap alignment accounts for the gutter");
  const track = css.split("\n").find(line => line.startsWith(".coverReelTrack {"));
  assert.ok(track && !/padding-inline:5px/.test(track), "no permanent gutter: neighbours stay unexposed at rest");
  const card = css.split("\n").find(line => line.startsWith(".coverReelLink:focus-visible"));
  assert.ok(card && /outline-offset:3px/.test(card), "the ring keeps its 3px offset (the -3px shortcut is rejected)");
  assert.ok(card && /outline:2px solid/.test(card), "the ring keeps its 2px width");
});

test("cover reel does not promote the card layer permanently", () => {
  const css = readFileSync("src/styles/home/cover-reel.css", "utf8");
  const card = css.split("\n").find(line => line.startsWith(".coverReelLink {"));
  assert.ok(card, "the card rule exists");
  // MAX SOLO W10: persistent will-change:transform on the card leaked a coloured
  // bottom row at DPR 1.25. The hover transition and the inset shadow stay.
  assert.ok(!/will-change:[^;]*transform/.test(card!), "the card must not keep a permanent transform promotion");
  assert.ok(/will-change:box-shadow/.test(card!), "the shadow hint remains");
  assert.ok(/transition:transform/.test(card!), "the hover animation is preserved");
  // РЕД.90: the inset ring moved to `.coverReelLink::after`, above the media.
  // On the card it painted under the poster and only its antialiasing escaped
  // below the box. The invariant this line protected — an active card carries a
  // gold ring — is now asserted on that layer by the hover-ring test below; the
  // card keeps its depth shadow, which is what this rule still owns.
  assert.ok(/box-shadow:0 4px 16px rgba\(0,0,0,\.35\)/.test(card!), "the resting depth shadow is preserved");
  const activeCard = css.split("\n").find(line => line.startsWith(".coverReelLink:is(:hover,:focus-visible) {"));
  assert.ok(activeCard && /box-shadow:0 20px 44px -8px rgba\(0,0,0,\.75\)/.test(activeCard), "the lifted depth shadow is preserved");
  assert.ok(/border-radius:14px/.test(card!), "the corner geometry is unchanged");
  const focus = css.split("\n").find(line => line.startsWith(".coverReelLink:focus-visible"));
  assert.ok(focus && /outline:2px solid/.test(focus), "the visible focus ring is preserved");
});

test("morning study reads without spoilers and resolves every beat inside its scene", () => {
  assert.ok(trumanSceneStudies.includes(trumanMorningStudy), "the morning vertical is registered");
  const projection = projectSceneStudy(theTrumanShowCanonicalPackage, trumanMorningStudy, "NONE", studyContext());
  assert.equal(projection.state, "ready", "the opening morning must be readable at NONE");
  if (projection.state !== "ready") return;
  const { study } = projection;
  const scene = theTrumanShowCanonicalPackage.scenes!.find(s => s.id === "truman-sc-day-10909")!;
  assert.equal(study.beats.length, trumanMorningStudy.beats.length);
  assert.equal(study.positions.length, 3);
  assert.ok(study.illustration, "the rights-safe anchor illustration resolves");
  const evidenceById = new Map(theTrumanShowCanonicalPackage.evidence!.map(record => [record.id, record]));
  for (const beat of study.beats) {
    const record = evidenceById.get(beat.evidenceId)!;
    assert.equal(record.sceneId, "truman-sc-day-10909", `${beat.id} must cite the morning scene`);
    assert.ok(
      beat.timestampSeconds >= scene.startTimestampSeconds && beat.timestampSeconds <= scene.endTimestampSeconds!,
      `${beat.id} timecode must fall inside the scene`,
    );
    for (const position of study.positions) {
      assert.ok(beat.readings[position.id]?.text.trim(), `${beat.id} needs a reading for ${position.id}`);
    }
  }
  const lamp = study.beats.find(b => b.id === "morning-light")!;
  assert.ok(lamp.still, "the fixture beat carries the verified still when rights allow");
  assert.equal(lamp.timecodeApproximate, true, "the nominal grid time must stay marked approximate");
  const off = projectSceneStudy(theTrumanShowCanonicalPackage, trumanMorningStudy, "NONE", studyContext({ stillsEnabled: false }));
  assert.equal(off.state, "ready");
  if (off.state === "ready") assert.ok(off.study.beats.every(b => !b.still), "no still may survive the rights switch");
});

test("morning study keeps the event apart from the account of it", () => {
  const projection = projectSceneStudy(theTrumanShowCanonicalPackage, trumanMorningStudy, "NONE", studyContext());
  assert.equal(projection.state, "ready");
  if (projection.state !== "ready") return;
  const { study } = projection;
  const lamp = study.beats.find(b => b.id === "morning-light")!;
  // A single approximate frame shows the fixture, not a fall: the viewer's
  // reading of it must stay an inference, never an observation.
  assert.equal(lamp.readings.viewer.status, "INFERRED");
  const account = study.beats.find(b => b.id === study.decisiveBeatId)!;
  assert.equal(account.readings.truman.status, "REPORTED");
  assert.equal(account.readings.viewer.status, "REPORTED");
  assert.ok(account.counter?.text.trim(), "the decisive beat carries the alternative reading");
  assert.ok(account.sourceLimit?.trim(), "the decisive beat states what the source cannot establish");
  assert.ok(study.synthesis.open.trim(), "the synthesis leaves the speaker question open");
});

test("study prose path carries the objection, the source limit and the conclusion", () => {
  for (const config of [trumanKitchenStudy, trumanMorningStudy]) {
    const projection = projectSceneStudy(theTrumanShowCanonicalPackage, config, "FULL", studyContext());
    assert.equal(projection.state, "ready");
    if (projection.state !== "ready") continue;
    const { study } = projection;
    const html = renderToStaticMarkup(createElement(StudyReadingFallback, { study, articleHref: "/films/the-truman-show" }));
    for (const beat of study.beats) {
      assert.ok(html.includes(beat.delta), `${config.id}/${beat.id}: prose must say what changes with the position`);
      if (beat.counter) assert.ok(html.includes(beat.counter.text), `${config.id}/${beat.id}: prose must carry the strongest objection`);
      if (beat.sourceLimit) assert.ok(html.includes(beat.sourceLimit), `${config.id}/${beat.id}: prose must state the source limit`);
    }
    assert.ok(html.includes(study.synthesis.text), `${config.id}: prose must carry the conclusion`);
    assert.ok(html.includes(study.synthesis.open), `${config.id}: prose must carry what stays open`);
    // The disclosure is permanent and closed: transient state must cost no layout.
    assert.ok(html.startsWith("<details"), "the reading version stays a native disclosure");
    assert.ok(!html.includes(" open="), "it must not be served open");
  }
});

test("morning study fails closed on a dead path back into the article", () => {
  const deadSection: SceneStudyConfig = {
    ...trumanMorningStudy,
    synthesis: { ...trumanMorningStudy.synthesis, articleSectionId: "truman-article-does-not-exist" },
  };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, deadSection, "NONE", studyContext()).state, "missing");
  const deadBeatAnchor: SceneStudyConfig = {
    ...trumanMorningStudy,
    beats: trumanMorningStudy.beats.map((b, i) => i === 0 ? { ...b, articleBlockId: "truman-article-nope" } : b),
  };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, deadBeatAnchor, "NONE", studyContext()).state, "missing");
});

test("verdict core keeps its rest pose without scripting and its motion without a GPU", () => {
  // Comments are stripped first: the rejected `container-type: size` is named
  // in the comment that explains why it was rejected, and a guard that reads
  // comments would report the explanation as the rule.
  const css = readFileSync("src/components/experience/verdict-core.module.css", "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  // Anchor at the start of a line: `.optics` also appears as the last member
  // of the shared positioning group, which is not the rule that owns opacity.
  const rule = (selector: string) => {
    const source = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = [...css.matchAll(new RegExp(`^${source} \\{[^}]*\\}`, "gm"))];
    return matches.map((m) => m[0]).join("\n");
  };
  // РЕД.91: the rest opacity used to exist only inside the Framer animate
  // object, so the server render, the no-script reader and the first paint
  // before hydration painted this screen-blend overlay at opacity 1. Measured
  // on the film appendix at 390 with the same static core in both states
  // (noise floor 0): the no-script panel averaged 8.196 against 8.106 with
  // scripting, 1.66% of pixels differing. Declaring the rest value in CSS
  // brought that to 0.00% (max delta 2).
  const optics = rule(".optics");
  assert.ok(optics, "the optics overlay rule exists");
  assert.ok(/opacity:\s*0?\.68/.test(optics), "the overlay declares the rest opacity, so no-script and SSR match the animated rest pose");
  assert.ok(/mix-blend-mode:\s*screen/.test(optics), "the overlay keeps its screen blend");
  // РЕД.92: LITE is what phones on WebGL2, a missing backend and forced colors
  // get, and it switches the GPU core off. Those readers had a frozen diagram:
  // two frames 4.5s apart differed by 0 pixels. The static core keeps a slow
  // drift instead — transform and opacity only, so it costs no raster work.
  const drift = rule('.shell[data-render-visible="true"] .fallback::after');
  const breathe = rule('.shell[data-render-visible="true"] .fallback::before');
  assert.ok(/animation:\s*verdictCoreDrift/.test(drift), "the static core drifts for readers without the GPU loop");
  assert.ok(/animation:\s*verdictRingBreathe/.test(breathe), "the ring breathes with it");
  assert.ok(/data-render-visible="true"/.test(drift) && /data-render-visible="true"/.test(breathe), "the drift pauses when the panel leaves the viewport");
  for (const name of ["verdictCoreDrift", "verdictRingBreathe"]) {
    const start = css.indexOf(`@keyframes ${name} {`);
    assert.ok(start >= 0, `${name} is defined`);
    let depth = 0, body = "";
    for (let i = css.indexOf("{", start); i < css.length; i += 1) {
      if (css[i] === "{") depth += 1;
      else if (css[i] === "}" && (depth -= 1) === 0) { body = css.slice(start, i + 1); break; }
    }
    // A keyframe that animates layout or paint properties would undo the whole
    // point of doing this on the compositor instead of the GPU.
    assert.ok(!/(?:^|[\s{;])(?:width|height|top|left|margin|padding|border-width|background|box-shadow|filter)\s*:/.test(body), `${name} must only animate transform and opacity`);
  }
  // РЕД.93: the static diagram was capped in rem, so a 1446px plate showed a
  // 112px core (7.7%) where the GPU core fills ~80% of the same plate. Both
  // shapes are sized against the plate's own inline size now. The container
  // must stay inline-size: `container-type: size` made every container unit
  // resolve to 0 on the single-column layout at 390 and collapsed the core to
  // its 2px border.
  const shell = rule(".shell");
  assert.ok(/container-type:\s*inline-size/.test(shell), "the plate is an inline-size query container");
  assert.ok(!/container-type:\s*size/.test(shell), "size containment collapses the container units on a single column");
  assert.ok(/width:\s*min\(72cqi,\s*40rem\)/.test(rule(".fallback::before")), "the ring is sized against the plate");
  assert.ok(/width:\s*min\(32cqi,\s*18rem\)/.test(rule(".fallback::after")), "the core is sized against the plate");
  for (const query of ["prefers-reduced-motion: reduce", "forced-colors: active"]) {
    const start = css.indexOf(`@media (${query})`);
    assert.ok(start >= 0, `${query} block exists`);
    let depth = 0, body = "";
    for (let i = css.indexOf("{", start); i < css.length; i += 1) {
      if (css[i] === "{") depth += 1;
      else if (css[i] === "}" && (depth -= 1) === 0) { body = css.slice(start, i + 1); break; }
    }
    assert.ok(/\.fallback::after[\s\S]*?animation:\s*none/.test(body) || /animation:\s*none/.test(body), `${query} stops the static drift`);
    assert.ok(body.includes(".fallback::after") && body.includes(".fallback::before"), `${query} covers both drifting layers`);
  }
});

test("cover reel hover ring paints above the media, never as a leak under the card", () => {
  const css = readFileSync("src/styles/home/cover-reel.css", "utf8");
  const lines = css.split("\n");
  // Read whole @media blocks, not one line: the forced-colors guards are one
  // line on the integrated head and split across two blocks on this one.
  const mediaBlock = (name: string) => {
    const marker = `@media (${name})`;
    const blocks: string[] = [];
    for (let start = css.indexOf(marker); start >= 0; start = css.indexOf(marker, start + 1)) {
      let depth = 0;
      for (let i = css.indexOf("{", start); i < css.length; i += 1) {
        if (css[i] === "{") depth += 1;
        else if (css[i] === "}" && (depth -= 1) === 0) { blocks.push(css.slice(start, i + 1)); break; }
      }
    }
    return blocks.join("\n");
  };
  // An inset ring on the link sits BELOW the positioned poster/video/scrim, so
  // it draws no frame on any side; only its antialiasing survives in the
  // fractional row the rounded clip leaves outside the media. Measured on
  // 9bd67f + the media clip at 820/DPR1.25: that row read #2f2a24 (max 47) and
  // fell to #050607 when the inset shadow was removed, while hiding the media
  // left it in place. The ring must therefore not live on the link.
  const linkRules = lines.filter(line => /^\.coverReelLink(?::is\(:hover,:focus-visible\))?\s*\{/.test(line));
  assert.ok(linkRules.length >= 2, "both the resting and the active card rule exist");
  for (const rule of linkRules) {
    assert.ok(!/box-shadow:[^;]*inset/.test(rule), `an inset ring on the card itself paints under the media and leaks: ${rule.slice(0, 70)}`);
  }
  const ring = lines.find(line => /^\.coverReelLink::after\s*\{/.test(line));
  assert.ok(ring, "the ring is its own layer above the media");
  // Above the media (z-index auto), below the caption, inside the same radius,
  // and never a hit target: the whole card stays one link.
  assert.ok(/position:\s*absolute/.test(ring!) && /inset:\s*0/.test(ring!), "the ring follows the card box");
  assert.ok(/border-radius:\s*inherit/.test(ring!), "the ring keeps the card's rounded corners");
  assert.ok(/pointer-events:\s*none/.test(ring!), "the ring must not intercept the hover it reports");
  const z = Number(/z-index:\s*(\d+)/.exec(ring!)?.[1] ?? 0);
  assert.ok(z >= 1, "the ring paints above the poster/video/scrim, not under them");
  const caption = lines.find(line => /^\.coverReelCaption\s*\{[^}]*z-index/.test(line));
  assert.ok(caption && Number(/z-index:\s*(\d+)/.exec(caption)?.[1] ?? 0) > z, "the caption stays above the ring");
  // Resting cinematic cards carry no edge decoration: the ring is hover/focus
  // feedback only, so the resting frame is pixel-identical to a ring-free build.
  assert.ok(/box-shadow:\s*inset 0 0 0 1px rgba\(232,203,161,\.85\)/.test(ring!), "the ring keeps the declared gold");
  assert.ok(/opacity:\s*0/.test(ring!), "no ring at rest — resting cinematic cards carry no edge decoration");
  // The fade must animate opacity. A box-shadow transition on this pseudo
  // repainted the card every frame: 247-259 RasterTask / 37.9-38.8ms per 3s
  // hover against 140-146 / 19.8-23.6ms without it (820/DPR1.25, paired runs).
  assert.ok(/transition:\s*opacity/.test(ring!) && !/transition:[^;]*box-shadow/.test(ring!), "the ring fades on the compositor, not by repainting a shadow");
  const active = lines.find(line => /^\.coverReelLink:is\(:hover,:focus-visible\)::after\s*\{/.test(line));
  assert.ok(active && /opacity:\s*1/.test(active), "hover and keyboard focus reveal the ring");
  // Forced colors replaces the ring with a real system border; a painted
  // pseudo-element would keep the author's colour over the user's palette.
  const fc = mediaBlock("forced-colors:active");
  assert.ok(/\.coverReelLink::after\s*\{\s*display:\s*none/.test(fc), "forced-colors drops the painted ring");
  assert.ok(/border:\s*1px solid CanvasText/.test(fc), "forced-colors keeps a system-coloured card border");
  // Reduced motion suppresses the lift, so the ring is the only hover cue there:
  // it must still appear, just without a transition.
  const rm = mediaBlock("prefers-reduced-motion:reduce");
  assert.ok(/\.coverReelLink::after\s*\{\s*transition:\s*none/.test(rm), "reduced motion keeps the ring but stops animating it");
  assert.ok(!/:is\(:hover,:focus-visible\)::after\s*\{[^}]*opacity:\s*0/.test(rm), "reduced motion must not remove the hover cue along with the motion");
});

// РЕД.94/95 — read whole @media blocks; the forced-colors guards are one line on
// the integrated head and split across blocks on the authoring branch.
function reelMediaBlock(css: string, name: string) {
  const marker = `@media (${name})`;
  const blocks: string[] = [];
  for (let start = css.indexOf(marker); start >= 0; start = css.indexOf(marker, start + 1)) {
    let depth = 0;
    for (let i = css.indexOf("{", start); i < css.length; i += 1) {
      if (css[i] === "{") depth += 1;
      else if (css[i] === "}" && (depth -= 1) === 0) { blocks.push(css.slice(start, i + 1)); break; }
    }
  }
  return blocks.join("\n");
}

test("reel kicker keeps its declared mono face, with no legacy journal cascade above it", () => {
  const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  // The wrapper carried the pre-РЕД.49 `journalFilms` class, and `.journalFilms h2`
  // (0,1,1) outranks `.coverReelKicker` (0,1,0): the label rendered 32px Georgia
  // at 320 (57.6px at 1440) and its min-content pushed the nav to 320.67, outside
  // the viewport. Guard the cascade, not the pixels: no stylesheet may resurrect
  // a descendant rule that outranks the reel's own heading.
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = `${dir}/${entry.name}`;
    return entry.isDirectory() ? walk(path) : /\.(css|tsx|ts)$/.test(entry.name) ? [path] : [];
  });
  for (const path of [...walk("src/styles"), ...walk("src/components")]) {
    const body = strip(readFileSync(path, "utf8"));
    assert.ok(!body.includes("journalFilms"), `the dead journal container must not come back: ${path}`);
  }
  const hero = strip(readFileSync("src/components/home/observatory-hero.tsx", "utf8"));
  assert.ok(/id="films"[^>]*className="coverReelSection"/.test(hero), "the fragment target is the reel section alone");
  const css = readFileSync("src/styles/home/cover-reel.css", "utf8");
  const kicker = css.split("\n").find(line => /^\.coverReelKicker\s*\{/.test(line));
  assert.ok(kicker, "the reel declares its own heading");
  assert.ok(/font:\s*500 \.68rem var\(--font-meta\)/.test(kicker!), "the kicker is the instrument mono register, not a serif journal title");
  assert.ok(!/Georgia|serif/.test(strip(css)), "no serif heading face is declared for the reel");
});

test("reel kicker stays one line inside its own box and keeps the heading focus bar", () => {
  const css = readFileSync("src/styles/home/cover-reel.css", "utf8");
  const kicker = css.split("\n").find(line => /^\.coverReelKicker\s*\{/.test(line));
  assert.ok(kicker, "the kicker rule exists");
  // shell/shared.css caps every h2 at 20ch — a reading measure for display
  // headings. On the integration head the label is an h2: in its mono face ch is
  // 7px, so the cap was 140px against the 145.78px the label needs, two lines at
  // every width, ink 5.77px outside its own box. This branch declares a <p>, so
  // the guarantee is kept identical on both lines rather than left to the tag.
  assert.ok(/white-space:\s*nowrap/.test(kicker!), "a fixed label is not a paragraph and must not wrap");
  assert.ok(/max-width:\s*none/.test(kicker!), "the display-heading measure must not cap the instrument label");
  assert.ok(/position:\s*relative/.test(kicker!), "the kicker anchors its own focus bar, not the whole section");
  // Removing the legacy class must not remove the keyboard affordance it drew:
  // the fragment destination keeps a 3px bar at the heading, never a viewport frame.
  assert.ok(/^\.coverReelSection:focus\s*\{[^}]*outline:\s*none/m.test(css), "the landmark itself is not framed");
  const bar = css.split("\n").find(line => /^\.coverReelSection:focus-visible \.coverReelKicker::before\s*\{/.test(line));
  assert.ok(bar, "keyboard focus on #films still marks the heading");
  assert.ok(/position:\s*absolute/.test(bar!), "the bar is out of flow, so it cannot shift the kicker's flex row");
  assert.ok(/border-inline-start:\s*3px solid var\(--focus-color\)/.test(bar!), "the bar keeps the declared focus colour");
  assert.ok(/pointer-events:\s*none/.test(bar!), "the bar is never a hit target");
  const fc = reelMediaBlock(css, "forced-colors:active");
  assert.ok(/\.coverReelSection:focus-visible \.coverReelKicker::before\s*\{[^}]*border-color:\s*Highlight/.test(fc), "forced-colors hands the bar to the user's palette");
});

test("scene study gates below its ceiling and never sends protected beats", () => {
  for (const level of ["NONE", "MINOR"] as const) {
    const projection = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, level, studyContext());
    assert.equal(projection.state, "gated", `level ${level} must gate`);
    if (projection.state === "gated") assert.equal(projection.requiredLevel, "MAJOR");
  }
  const full = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "FULL", studyContext());
  assert.equal(full.state, "ready");
});

test("scene study fails closed on broken references and spoiler downgrades", () => {
  const badEvidence: SceneStudyConfig = { ...trumanKitchenStudy, beats: trumanKitchenStudy.beats.map((b, i) => i === 0 ? { ...b, evidenceId: "truman-ev-does-not-exist" } : b) };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, badEvidence, "MAJOR", studyContext()).state, "missing");
  const badScene: SceneStudyConfig = { ...trumanKitchenStudy, sceneId: "truman-sc-nope" };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, badScene, "MAJOR", studyContext()).state, "missing");
  // A beat that cites more-revealing evidence than the study ceiling must not leak.
  const downgrade: SceneStudyConfig = { ...trumanKitchenStudy, beats: trumanKitchenStudy.beats.map((b, i) => i === 0 ? { ...b, evidenceId: "truman-ev-escape" } : b) };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, downgrade, "MAJOR", studyContext()).state, "missing");
  // A missing position reading fails closed rather than rendering a partial bench.
  const missingReading: SceneStudyConfig = { ...trumanKitchenStudy, beats: trumanKitchenStudy.beats.map((b, i) => i === 0 ? { ...b, readings: { truman: b.readings.truman, viewer: b.readings.viewer } } : b) };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, missingReading, "MAJOR", studyContext()).state, "missing");
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, undefined, "MAJOR", studyContext()).state, "missing");
});

test("scene study respects the stills rights switch and the discovery rule", () => {
  const off = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "MAJOR", studyContext({ stillsEnabled: false }));
  assert.equal(off.state, "ready");
  if (off.state === "ready") {
    assert.ok(off.study.beats.every(b => !b.still), "no film frame may be sent when stills are disabled");
    assert.ok(off.study.illustration, "the authorial drawing remains as the anchor");
  }
  const ready = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "MAJOR", studyContext());
  assert.equal(ready.state, "ready");
  if (ready.state !== "ready") return;
  const { study } = ready;
  const divergence = study.divergenceBeatId;
  assert.equal(isStudySynthesisUnlocked(study, new Set([`${divergence}:truman`])), false);
  assert.equal(isStudySynthesisUnlocked(study, new Set([`${divergence}:truman`, `${divergence}:viewer`])), true);
  assert.equal(isStudySynthesisUnlocked(study, new Set(["kitchen-held:truman", "kitchen-held:viewer"])), false, "other beats do not unlock the divergence discovery");
});

test("scene study configuration stays anchored to the signed article", () => {
  const blockIds = new Set(theTrumanShowArticle.sections.flatMap(s => s.blocks.map(b => b.id)));
  const sectionIds = new Set(theTrumanShowArticle.sections.map(s => s.id));
  assert.ok(trumanKitchenStudy.articleAnchorBlockId && blockIds.has(trumanKitchenStudy.articleAnchorBlockId));
  assert.ok(sectionIds.has(trumanKitchenStudy.synthesis.articleSectionId));
  for (const beat of trumanKitchenStudy.beats) {
    if (beat.articleBlockId) assert.ok(blockIds.has(beat.articleBlockId), `beat ${beat.id} links to a real article block`);
  }
});

test("scene study projection fails closed on dead article anchors", () => {
  const badEntry: SceneStudyConfig = { ...trumanKitchenStudy, articleAnchorBlockId: "truman-article-nope" };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, badEntry, "MAJOR", studyContext()).state, "missing");
  const badBeat: SceneStudyConfig = { ...trumanKitchenStudy, beats: trumanKitchenStudy.beats.map((b, i) => i === 0 ? { ...b, articleBlockId: "truman-article-nope" } : b) };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, badBeat, "MAJOR", studyContext()).state, "missing");
  const badSynthesis: SceneStudyConfig = { ...trumanKitchenStudy, synthesis: { ...trumanKitchenStudy.synthesis, articleSectionId: "truman-article-nope" } };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, badSynthesis, "MAJOR", studyContext()).state, "missing");
  // The signed kitchen configuration still resolves after the anchor guard.
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "MAJOR", studyContext()).state, "ready");
});

test("observatory journal CTA routes through Next Link so back/forward restoration survives", () => {
  const source = readFileSync("src/components/home/observatory-hero.tsx", "utf8");
  // A bare <a href="#films"> creates a history entry with null state and breaks
  // App Router back-restoration; the CTA must stay a router Link with focus move.
  assert.ok(/<Link[^>]*href="#films"/.test(source), "journal CTA must be a Next Link to #films");
  assert.ok(!/<a[^>]*href="#films"/.test(source), "no bare anchor to #films may reintroduce the null-state history entry");
  assert.ok(source.includes("focusJournal"), "focus must move to the journal on arrival");
});

test("scene study decisive gesture carries the strongest counter-argument and source limit", () => {
  const projection = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "MAJOR", studyContext());
  assert.equal(projection.state, "ready");
  if (projection.state !== "ready") return;
  const { study } = projection;
  assert.equal(study.decisiveBeatId, "kitchen-tools");
  const decisive = study.beats.find(b => b.id === study.decisiveBeatId);
  assert.ok(decisive, "the decisive gesture is a projected beat");
  assert.ok(decisive!.counter?.text.trim(), "the decisive gesture carries a counter-argument");
  assert.ok(decisive!.counter!.status in EPISTEMIC_LABELS, "the counter-argument is status-marked, not a verdict");
  assert.ok(decisive!.sourceLimit?.trim(), "the decisive gesture states what the source cannot establish");
  assert.ok(decisive!.articleBlockId, "the counter-argument leads back to a concrete article paragraph");
});

test("scene study projection fails closed on an unknown decisive gesture", () => {
  const badDecisive: SceneStudyConfig = { ...trumanKitchenStudy, decisiveBeatId: "kitchen-nope" };
  assert.equal(projectSceneStudy(theTrumanShowCanonicalPackage, badDecisive, "MAJOR", studyContext()).state, "missing");
});

test("NONE kitchen study contains no MAJOR text (case-insensitive leak guard)", () => {
  const none = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "NONE", studyContext());
  assert.equal(none.state, "gated", "NONE must gate the kitchen study");
  // Structural proof: the gated payload carries only gate metadata, no study content.
  assert.deepEqual(Object.keys(none).sort(), ["filmTitle", "requiredLevel", "state", "title"]);

  const major = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "MAJOR", studyContext());
  assert.equal(major.state, "ready");
  if (major.state !== "ready" || none.state !== "gated") return;

  // Collect every distinctive protected string from the MAJOR content (readings,
  // counter-argument, source limit, synthesis) and assert none survives into NONE.
  const strings = new Set<string>();
  const walk = (value: unknown) => {
    if (typeof value === "string") { if (value.trim().length >= 16) strings.add(value.trim()); return; }
    if (Array.isArray(value)) { value.forEach(walk); return; }
    if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(major.study.beats);
  walk(major.study.synthesis);
  // The gate legitimately shows the study title and film title; a protected
  // string that is part of those titles (e.g. the synthesis heading echoes the
  // title) is not a leak. Anything else must be absent from the NONE payload.
  const gateTitle = none.title.toLowerCase();
  const gateFilm = none.filmTitle.toLowerCase();
  const noneBlob = JSON.stringify(none).toLowerCase();
  let checked = 0;
  for (const s of strings) {
    const needle = s.toLowerCase();
    if (gateTitle.includes(needle) || gateFilm.includes(needle)) continue;
    assert.ok(!noneBlob.includes(needle), `NONE leaks MAJOR text: «${s.slice(0, 70)}»`);
    checked++;
  }
  assert.ok(checked >= 10, `the leak guard must inspect protected MAJOR strings (checked ${checked})`);
});

test("scene study declares the analyst frame distinct from the in-scene positions", () => {
  // The three positions are knowledge states inside the film's world; the third
  // is the control room that produces the broadcast, not the Weir-film viewer.
  assert.deepEqual(trumanKitchenStudy.positions.map(p => p.id), ["truman", "viewer", "control"]);
  assert.equal(trumanKitchenStudy.positions[2].label, "Аппаратная");
  // The in-scene viewer position must not speak as the external "we".
  assert.ok(!/^мы\b/i.test(trumanKitchenStudy.positions[1].role), "the show-viewer role is an in-scene stance, not the analyst's «мы»");
  // The instrument's own voice is declared explicitly and passes through the projection.
  assert.ok(trumanKitchenStudy.analystFrame && trumanKitchenStudy.analystFrame.trim().length > 40, "the analyst frame is declared");
  const projection = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "MAJOR", studyContext());
  assert.equal(projection.state, "ready");
  if (projection.state === "ready") assert.equal(projection.study.analystFrame, trumanKitchenStudy.analystFrame);
  // Every kitchen anchor lives in the BONDS chapter (MAJOR), at or below the study ceiling.
  const bonds = theTrumanShowArticle.sections.find(s => s.id === "truman-article-bonds");
  assert.ok(bonds && bonds.spoilerLevel === "MAJOR", "the kitchen anchors resolve in the MAJOR BONDS chapter");
  const blockIds = new Set(bonds!.blocks.map(b => b.id));
  for (const anchor of [trumanKitchenStudy.articleAnchorBlockId, trumanKitchenStudy.synthesis.articleSectionId]) {
    assert.ok(anchor, "anchor declared");
  }
  assert.ok(blockIds.has("truman-article-duel-kitchen") && blockIds.has("truman-article-camera-film"), "kitchen entry and counter-return blocks are in BONDS");
});

test("scene study marks a manifest-offset timecode approximate and leaves a measured one exact", () => {
  const projection = projectSceneStudy(theTrumanShowCanonicalPackage, trumanKitchenStudy, "MAJOR", studyContext());
  assert.equal(projection.state, "ready");
  if (projection.state !== "ready") return;
  const evidenceById = new Map((theTrumanShowCanonicalPackage.evidence ?? []).map(r => [r.id, r]));
  const approximate = projection.study.beats.filter(beat => beat.timecodeApproximate);
  const exact = projection.study.beats.filter(beat => !beat.timecodeApproximate);
  // Both sides must be exercised, otherwise the flag could be a constant.
  assert.ok(approximate.length > 0, "the kitchen study cites clip-manifest offsets");
  assert.ok(exact.length > 0, "the kitchen study also cites an exact subtitle window");
  for (const beat of approximate) {
    assert.equal(evidenceById.get(beat.evidenceId)?.basis?.windowApproximate, true);
  }
  for (const beat of exact) {
    assert.notEqual(evidenceById.get(beat.evidenceId)?.basis?.windowApproximate, true);
  }
  // The readout states the limit beside the timecode, not only in the closed
  // basis disclosure: a reader who never opens it still sees the caveat.
  const view = readFileSync("src/components/film-study/scene-study.tsx", "utf8");
  assert.match(view, /studyTimecode" data-approximate=\{beat\.timecodeApproximate/,
    "the timecode carries the approximation state");
  assert.match(view, /привязка приблизительная/,
    "the approximation is spelled out next to the timecode");
  assert.match(view, /beat\.timecodeApproximate \? \(/,
    "the caveat is conditional on the record, not always printed");
});

test("scene study addresses an unrecorded or pending check beside the claim, not as a grade", () => {
  const base = theTrumanShowCanonicalPackage;
  const citedIds = new Set(trumanKitchenStudy.beats.map(beat => beat.evidenceId));
  const withEvidence = (transform: (record: EvidenceRecord) => EvidenceRecord) => ({
    ...base,
    evidence: (base.evidence ?? []).map(record => citedIds.has(record.id) ? transform(record) : record),
  });

  // No basis at all: the journal never recorded the check.
  const unrecorded = projectSceneStudy(
    withEvidence(record => ({ ...record, basis: undefined })),
    trumanKitchenStudy, "MAJOR", studyContext(),
  );
  assert.equal(unrecorded.state, "ready", "an unrecorded check is an address, not a missing study");
  if (unrecorded.state === "ready") {
    assert.ok(unrecorded.study.beats.every(beat => beat.verificationState === "unrecorded"));
  }

  // A pending outcome: the compound record owns the basis, this second was never looked at.
  const pending = projectSceneStudy(
    withEvidence(record => record.basis ? { ...record, basis: { ...record.basis, outcome: "pending" as const } } : record),
    trumanKitchenStudy, "MAJOR", studyContext(),
  );
  assert.equal(pending.state, "ready");
  if (pending.state === "ready") {
    assert.ok(pending.study.beats.every(beat => beat.verificationState === "pending"));
  }

  // The published kitchen records are all reviewed, so no beat may cry wolf.
  const recorded = projectSceneStudy(base, trumanKitchenStudy, "MAJOR", studyContext());
  assert.equal(recorded.state, "ready");
  if (recorded.state === "ready") {
    assert.ok(recorded.study.beats.every(beat => beat.verificationState === "recorded"),
      "a reviewed support must not be labelled unrecorded");
  }

  // The address stands in the readout, before the reading, outside the closed
  // basis disclosure — and it is conditional, never a permanent banner.
  const view = readFileSync("src/components/film-study/scene-study.tsx", "utf8");
  const addressAt = view.indexOf('className="studyVerification"');
  const readingAt = view.indexOf('className="studyReading"');
  const basisAt = view.indexOf('className="studyBasis"');
  assert.ok(addressAt > 0 && addressAt < readingAt && addressAt < basisAt,
    "the verification address precedes the reading and sits outside the basis disclosure");
  assert.match(view, /beat\.verificationState !== "recorded" \? \(/,
    "the address is conditional on the record's own state");
  assert.match(view, /Проверка не записана в журнале/);
  assert.match(view, /На этом таймкоде проверка не записана/);
});

test("scene study announces the whole statement, not only the prose, when the beat changes", () => {
  const view = readFileSync("src/components/film-study/scene-study.tsx", "utf8");
  const liveAt = view.indexOf('className="studyReadoutLive" aria-live="polite" aria-atomic="true"');
  const headAt = view.indexOf('className="studyReadoutHead"');
  const timecodeAt = view.indexOf('className="studyTimecode"');
  const addressAt = view.indexOf('className="studyVerification"');
  const readingAt = view.indexOf('className="studyReading"');
  const deltaAt = view.indexOf('className="studyDelta"');
  assert.ok(liveAt > 0, "the readout declares one atomic live region");
  assert.ok(liveAt < headAt && liveAt < timecodeAt && liveAt < addressAt && liveAt < readingAt,
    "timecode, approximation, verification address and prose all sit inside the live region");
  assert.ok(deltaAt > readingAt, "the delta and counter stay outside the announced statement");
  // The prose must not keep its own live region inside the wrapper: nesting
  // double-announces. The coverage panel keeps its separate region.
  assert.doesNotMatch(view, /className="studyReading" aria-live/,
    "the prose no longer declares a nested live region");
  const readoutSlice = view.slice(liveAt, deltaAt);
  assert.equal((readoutSlice.match(/aria-live=/g) ?? []).length, 1,
    "exactly one live region spans the statement");
  assert.match(view, /className="studyCoverage" aria-live="polite"/,
    "the coverage panel keeps its own separate announcement");
});

test("the essay's citations resolve on paper, and the apparatus stays off the screen", () => {
  // РЕД.99. The essay printed, its evidence did not. `reading-apparatus.css`
  // drops `.filmReadingAppendix` on paper, so every citation became a live PDF
  // link with no destination: 6 printed citations at spoilers NONE, 24 at
  // MINOR, 162 at FULL — 0 resolvable in every case. The PDF /Dests tree held
  // three names while 46 were cited, and the source register never reached the
  // sheet. After: 0 dead links at every level, and the leading essay pages stay
  // pixel-identical (4/4, 14/14, 73/73 at 100 dpi, 0.000%, max channel 0).
  const css = readFileSync("src/styles/article/paper-apparatus.css", "utf8");
  const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/!important/.test(code), "the apparatus paper never resolves the cascade by force");

  // Print-only. A single leaked rule would repaint the reading surface.
  const trimmed = code.trim();
  assert.ok(trimmed.startsWith("@media print {") && trimmed.endsWith("}"), "the whole sheet is print-only");
  const inner = trimmed.slice("@media print {".length, -1);
  const selectors: string[] = [];
  let depth = 0, cursor = 0;
  for (let i = 0; i < inner.length; i += 1) {
    if (inner[i] === "{") {
      if (depth === 0) selectors.push(inner.slice(cursor, i).trim().replace(/\s+/g, " "));
      depth += 1;
    } else if (inner[i] === "}") {
      depth -= 1;
      if (depth === 0) cursor = i + 1;
    }
  }
  assert.ok(selectors.length > 10, "the apparatus paper grammar is present");
  for (const selector of selectors) {
    // Exact prefix, not a substring: `:not(:has(.articleShell))` contains
    // `:has(.articleShell)` and would invert the scope onto every other route.
    assert.ok(selector.includes("body:has(.articleShell)"),
      `every rule must be scoped to a page that has the article shell, got "${selector}"`);
    assert.ok(!selector.includes(":not(:has("),
      `the apparatus paper must not invert its scope, got "${selector}"`);
    assert.ok(selector.includes(".filmReadingAppendix"),
      `every rule must stay inside the appendix, got "${selector}"`);
  }

  // The appendix is re-admitted, and its OWN ::details-content is opened. A
  // descendant-only selector leaves the whole apparatus skipped by
  // content-visibility: the DOM looks visible while the PDF does not grow.
  assert.match(code, /\.filmReadingAppendix\s*\{[^}]*display:\s*block/,
    "the appendix is admitted on paper");
  assert.match(code, /\.filmReadingAppendix::details-content\s*\{[^}]*content-visibility:\s*visible/,
    "the appendix opens its own UA slot, not only its descendants'");
  assert.match(code, /\.filmReadingAppendix :where\(details\)::details-content\s*\{[^}]*content-visibility:\s*visible/,
    "nested disclosures reach paper too");

  // The apparatus is built from instrument vars; a colour reset alone leaves
  // gold labels at 1.76:1 on white.
  const reset = /\.filmReadingAppendix :where\(\*\)\s*\{([^}]*)\}/.exec(code);
  assert.ok(reset, "the ink reset is scoped to the appendix subtree");
  assert.ok(/color:\s*#161616/.test(reset![1]), "the reset writes dark ink");
  assert.ok(/background:\s*transparent/.test(reset![1]), "the reset drops screen surfaces");
  for (const token of ["--ink-1", "--instrument-gold", "--accent-restoration", "--surface-canvas"]) {
    const declared = new RegExp(`${token}:\\s*(#[0-9a-f]{3,6})`).exec(code);
    assert.ok(declared, `${token} is redefined for paper`);
    const hex = /^#([0-9a-f]{6})$/i.exec(declared![1]);
    if (hex) {
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
      assert.ok(0.2126 * r + 0.7152 * g + 0.0722 * b < 160, `${token} must be paper-dark, got ${declared![1]}`);
    }
  }

  // Screen-only surfaces are dropped — and the dropped list must never contain
  // an ancestor of a citation target. The register row owns `#evidence-<id>`,
  // the scene table owns `#scene-<id>`, the sources module owns its own id.
  const hidden = /:where\(([^)]*\.filmPageHero[^)]*)\)/.exec(code);
  assert.ok(hidden, "the screen-only list exists");
  const members = hidden![1].split(",").map((item) => item.trim());
  for (const item of [".filmPageHero", ".filmOutlineSection", ".filmComparison", ".evidenceMapList", "button", "input", "select", "video"]) {
    assert.ok(members.includes(item), `${item} is dropped on paper`);
  }
  for (const target of [".filmEvidenceMap", ".evidenceRegister", ".evidenceRegisterWrap", ".filmSceneTable", ".filmSourcesMethod", ".filmModule"]) {
    assert.ok(!members.includes(target), `${target} carries citation targets and must reach paper`);
  }

  // The register scrolls sideways on screen; paper has no scrollbar, so
  // whatever stays clipped is lost. The merged record layout is deterministic
  // on paper rather than dependent on the page width, and it keeps every field.
  assert.match(code, /\.filmReadingAppendix :where\(\.evidenceRegisterWrap, \.articleTableViewport\)\s*\{[^}]*overflow:\s*visible/,
    "the register viewport opens on paper");
  assert.match(code, /:where\(\.evidenceRegisterExtra\)\s*\{[^}]*display:\s*none/,
    "the wide columns yield to the merged record layout");
  assert.match(code, /:where\(\.evidenceRegisterMobileMeta\)\s*\{[^}]*display:\s*grid/,
    "the merged record keeps timecode, scene, basis and outcome");
  // A summary is a control on screen. On paper the disclosure is already open:
  // the underline read as a link that goes nowhere.
  assert.match(code, /:where\(details\) > summary\s*\{[^}]*text-decoration:\s*none/,
    "an open disclosure is not dressed as a link on paper");
  // The lone column header stranded at the foot of a page; the records already
  // label their own fields, so the redundant header goes.
  assert.match(code, /:where\(\.evidenceRegisterWrap\) thead\s*\{[^}]*display:\s*none/,
    "the redundant single-column header does not orphan");
  // The narrow-screen instruction is a screen affordance, not content.
  assert.ok(members.includes(".evidenceRegisterIntro + .microLabel"),
    "the narrow-screen hint stays off the sheet");

  // The spoiler gate is untouched: the reveal is still hidden on paper, and the
  // essay's own paper grammar still belongs to `reading.css` alone.
  const apparatus = readFileSync("src/styles/article/reading-apparatus.css", "utf8");
  assert.match(apparatus, /@media print \{ \.filmReadingAppendix, \.articleReveal \{ display: none; \} \}/,
    "the reveal keeps its paper spoiler gate");
  assert.ok(!/\.articleReveal/.test(code), "the apparatus sheet never unhide the spoiler gate");

  // Order: one import, inside the paper block at the tail, right after the
  // journal's paper sheet. РЕД.101 appends the film-art sheet after this one;
  // the invariant is that no screen sheet follows any paper sheet.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import\s+"([^"]+\.css)";/g)].map((m) => m[1]);
  assert.equal(imports.filter((path) => path.endsWith("article/paper-apparatus.css")).length, 1,
    "the apparatus paper is imported exactly once");
  const at = imports.indexOf("../styles/article/paper-apparatus.css");
  assert.ok(at > 0 && imports[at - 1] === "../styles/shell/paper.css",
    "the apparatus paper follows the journal's paper sheet");
  assert.ok(imports.slice(at).every((path) => /\/paper-[a-z-]+\.css$/.test(path)),
    "the apparatus paper outlives every screen sheet");
});

test("the labs print their entries, not their controls or their empty fixtures", () => {
  // РЕД.100. The journal's paper grammar (РЕД.98) drops every button, because a
  // control that only acts means nothing on a sheet. In the labs the buttons are
  // the content: each carries a numbered entry with its title and description.
  // Measured on A4, printBackground:false, the printed labs kept their headings
  // and lost their substance — 5 of 29 entries survived across the six labs.
  // The decorative fixtures, whose gradients the reset already strips, printed
  // as empty outlined boxes: 501,992 px2 in total, 344,521 of it on living-frame
  // alone. After: 29 of 29 entries, 0 empty frames, and the screen is untouched
  // (0.0000%, max channel 0, on 16 route x width pairs with motion settled).
  const labs = [
    { file: "living-frame", entry: ".labShell .comparison .variantControls .variantButton",
      hides: [".layer", ".opticalLayer"], collapse: ".frame", stack: ".variantControls" },
    { file: "six-lenses", entry: ".labShell .experience .lensRail .lensButton",
      hides: [".scene", ".annotationPoint"], collapse: ".frame", stack: ".lensRail" },
    { file: "moral-lens", entry: ".labShell .stage .targetGrid .target",
      hides: [".lensCursor", ".stageNoise"], stack: ".targetGrid" },
    { file: "narrative-permission", entry: ".labShell .field .assessmentGrid .subjectList button",
      hides: [], stack: ".subjectList" },
    { file: "relationship-observatory", entry: ".labShell .traceWrap .eventRail .eventButton",
      hides: [], stack: ".eventRail" },
    { file: "scene-autopsy", entry: ".labShell .autopsy .evidenceList button",
      hides: [".doorway", ".personA", ".personB", ".letter", ".sceneLight", ".anchor"],
      collapse: ".sceneArt", stack: ".evidenceList" },
  ] as const;

  for (const lab of labs) {
    const path = `src/components/labs/${lab.file}-lab.module.css`;
    const source = readFileSync(path, "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "");

    // Everything new lives inside print. A rule outside would repaint the lab.
    const at = code.indexOf("@media print {");
    // Only the paper block is governed here: the lab's screen sheets carry
    // their own pre-existing reduced-motion overrides.
    assert.ok(!/!important/.test(code.slice(at)), `${path}: paper never resolves the cascade by force`);
    assert.ok(at > 0, `${path}: the lab owns a paper block`);
    const before = code.slice(0, at);
    assert.ok(!before.includes(lab.entry), `${path}: the entry rule must not exist on screen`);
    const inner = code.slice(at + "@media print {".length);

    // The entry selector must outrank the journal reset's two classes; four
    // classes do it without force. A bare `.target` loses and stays hidden.
    const entryRule = new RegExp(`${lab.entry.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(inner);
    assert.ok(entryRule, `${path}: the content control is re-admitted as prose`);
    assert.ok((lab.entry.match(/\./g) ?? []).length >= 3,
      `${path}: the entry selector needs at least three classes plus its tail`);
    assert.match(entryRule![1], /display:\s*block/, `${path}: the entry becomes a block`);
    assert.match(entryRule![1], /break-inside:\s*avoid/, `${path}: an entry is never split across pages`);
    assert.match(entryRule![1], /pointer-events:\s*none/, `${path}: a printed entry is not a control`);

    // Children stack, and `justify-self` is reset: it still aligns a block box
    // in block layout, so the category otherwise lands against the right margin.
    const kids = new RegExp(`${lab.entry.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} > \\*\\s*\\{([^}]*)\\}`).exec(inner);
    assert.ok(kids, `${path}: the entry's children stack`);
    assert.match(kids![1], /display:\s*block/, `${path}: children become blocks`);
    assert.match(kids![1], /justify-self:\s*start/, `${path}: inherited end-alignment is reset`);

    // The rail stops being a grid, or the entries squeeze into columns.
    assert.ok(inner.includes(`${lab.stack} { display: block;`), `${path}: the rail stacks on paper`);

    for (const sel of lab.hides) {
      assert.ok(inner.includes(sel), `${path}: ${sel} is decoration and leaves the sheet`);
    }
    if ("collapse" in lab && lab.collapse) {
      const box = new RegExp(`${lab.collapse.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(inner);
      assert.ok(box, `${path}: the fixture box collapses`);
      assert.match(box![1], /min-height:\s*0/, `${path}: the fixture keeps no enforced height`);
      assert.match(box![1], /overflow:\s*visible/, `${path}: nothing is clipped on paper`);
    }
  }

  // A pure-action control never becomes prose: it would print a dead instruction.
  const living = readFileSync("src/components/labs/living-frame-lab.module.css", "utf8");
  const livingPrint = living.slice(living.indexOf("@media print {"));
  assert.ok(!/\.depthToggle[^{]*\{[^}]*display:\s*block/.test(livingPrint),
    "the benchmark and depth toggles stay off the sheet");

  // Specificity trap: the entry rule sets `display: block` on every direct child
  // at four classes, so hiding the trace dot needs five. At one class the lab's
  // own rule silently lost and the dots printed.
  const ro = readFileSync("src/components/labs/relationship-observatory-lab.module.css", "utf8");
  const roPrint = ro.slice(ro.indexOf("@media print {"));
  assert.match(roPrint, /\.labShell \.traceWrap \.eventRail \.eventButton \.eventDot \{ display: none; \}/,
    "the trace dot is hidden with enough specificity to beat the entry rule");
  assert.match(roPrint, /\.eventText \{ display: contents; \}/,
    "the category joins the number instead of stranding on its own line");

  // The numbered scene markers are pointer targets; the evidence list prints the
  // same numbers with their labels, so the sheet loses no cross-reference.
  const sa = readFileSync("src/components/labs/scene-autopsy-lab.module.css", "utf8");
  const saPrint = sa.slice(sa.indexOf("@media print {"));
  assert.match(saPrint, /\.anchor \{ display: none; \}/, "the pointer markers leave the sheet");
  assert.ok(saPrint.includes(".labShell .autopsy .evidenceList button"),
    "the evidence list carries the numbers instead");
});

test("the film's art prints with its caption below it, not on top of it", () => {
  // РЕД.101. A caption over a picture needs its scrim, and a scrim is a
  // background: `printBackground:false` drops it. The film's opening plate and
  // the dossier hero both set their credits over the artwork, so on paper the
  // essay's dark ink landed straight on the picture. Measured on A4 by
  // rasterising a second copy of the same layout with the ink removed and
  // sampling what is actually behind each glyph box: 48 fragments sat on art
  // across the four films, 31 below 3:1, the worst 1.02:1. After: 0 and 0.
  const path = "src/styles/article/paper-plate.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/!important/.test(code), `${path}: paper never resolves the cascade by force`);

  // Print only. One rule outside would repaint the film page on screen.
  const at = code.indexOf("@media print {");
  assert.ok(at > 0, `${path}: the sheet owns a paper block`);
  assert.equal(code.slice(0, at).trim(), "", `${path}: nothing lives outside print`);
  const inner = code.slice(at + "@media print {".length);

  const rule = (selector: string) => {
    const hit = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(inner);
    assert.ok(hit, `${path}: missing rule for ${selector}`);
    return hit![1];
  };

  // The plate is the essay's first child, so it is scoped to pages that have
  // the article shell; three classes and two types outrank the essay's
  // `body:has(.articleShell) .articleShell *` colour reset without force.
  const plateScope = "html body:has(.articleShell) .appShell .filmEntryPlate";
  const plate = rule(plateScope);
  assert.match(plate, /aspect-ratio:\s*auto/, `${path}: the plate keeps no enforced screen ratio`);
  assert.match(plate, /min-height:\s*0/, `${path}: the plate keeps no viewport floor`);
  assert.match(plate, /overflow:\s*visible/, `${path}: nothing is clipped on paper`);
  assert.match(plate, /break-inside:\s*avoid/, `${path}: art and caption stay together`);
  assert.ok((plateScope.match(/\./g) ?? []).length >= 3, `${path}: the plate scope outranks the essay reset`);

  // `next/image fill` carries inline position:absolute/inset:0/100%, which no
  // stylesheet can outrank without force. The wrapper must therefore stay
  // positioned and own a definite box, or the picture collapses to nothing.
  const media = rule(`${plateScope} .filmEntryPlateMedia`);
  assert.match(media, /position:\s*relative/, `${path}: the media wrapper stays positioned for the fill image`);
  assert.match(media, /aspect-ratio:\s*16 \/ 7/, `${path}: the editor's crop is preserved`);
  assert.match(media, /overflow:\s*hidden/, `${path}: the crop still clips`);

  // The caption leaves the overlay. This is the whole fix: static, in flow.
  assert.match(rule(`${plateScope} .filmEntryPlateCopy`), /position:\s*static/,
    `${path}: the plate caption prints below the art`);
  assert.match(rule(`${plateScope} .filmEntryPlateQuestion`), /max-width:\s*none/,
    `${path}: the thesis question is not held to its screen measure`);

  // Scrim and hairline are decoration; neither carries meaning. Presence of the
  // selector is not enough — a mutant that keeps the selector and flips the
  // declaration to `block` must fail, so the declaration itself is asserted.
  const hidden = inner.slice(inner.indexOf(`${plateScope} .filmEntryPlateShade`));
  const hideRule = hidden.slice(0, hidden.indexOf("}") + 1);
  assert.ok(hideRule.includes(`${plateScope} .filmEntryPlateShade`), `${path}: the scrim leaves the sheet`);
  assert.ok(hideRule.includes(`${plateScope} .filmEntryPlateRing`), `${path}: the hairline leaves the sheet`);
  assert.match(hideRule, /display:\s*none/, `${path}: scrim and hairline are actually hidden`);
  assert.ok(!/display:\s*(block|inline|flex|grid)/.test(hideRule), `${path}: no decoration is re-admitted`);

  // The hero frame appears on every film page, including the three without an
  // essay, so its scope must NOT require the article shell.
  const heroScope = "html body .appShell .filmMediaFrameHero";
  assert.ok(inner.includes(heroScope), `${path}: the dossier hero is covered on every film page`);
  assert.ok(!inner.includes("html body:has(.articleShell) .appShell .filmMediaFrameHero"),
    `${path}: the hero must not be scoped to the essay's presence`);
  const heroMedia = rule(`${heroScope} .lfMedia`);
  assert.match(heroMedia, /position:\s*relative/, `${path}: the hero media owns its box`);
  assert.match(heroMedia, /transform:\s*none/, `${path}: the pointer plane rests flat on paper`);
  assert.match(rule(`${heroScope} .frameMeta`), /position:\s*static/,
    `${path}: the provenance label prints below the art, not on it`);

  // The label is aria-hidden but it is NOT decoration: it says the picture is
  // an editorial illustration and not a film frame. Hiding it would be wrong.
  const heroBlock = inner.slice(inner.indexOf(heroScope));
  assert.ok(!/\.frameMeta\s*\{[^}]*display:\s*none/.test(heroBlock),
    `${path}: the provenance label must never be hidden`);
  const graded = inner.slice(inner.indexOf(`${heroScope} .lfGrade`));
  const gradeRule = graded.slice(0, graded.indexOf("}") + 1);
  for (const sel of [".lfGrade", ".lfLight", ".lfGrain", ".lfVignette"]) {
    assert.ok(gradeRule.includes(`${heroScope} ${sel}`), `${path}: ${sel} is a screen grade and leaves the sheet`);
  }
  assert.match(gradeRule, /display:\s*none/, `${path}: the screen grades are actually hidden`);

  // The sheet is imported last: a paper rule has to outlive every screen sheet.
  // Written to hold on the integration head too, where the journal's and the
  // apparatus' paper sheets have not landed yet.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import "\.\.\/styles\/([^"]+)";/g)].map((m) => m[1]);
  const plateAt = imports.indexOf("article/paper-plate.css");
  assert.ok(plateAt > 0, `${path}: the film-art sheet is imported`);
  assert.ok(imports.slice(plateAt).every((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p)),
    `${path}: imported after every other sheet`);
  const apparatus = imports.indexOf("article/paper-apparatus.css");
  if (apparatus >= 0) {
    assert.ok(apparatus < imports.indexOf("article/paper-plate.css"),
      `${path}: the apparatus sheet keeps its place`);
  }

  // The essay's own paper grammar and the journal's stay untouched.
  const reading = readFileSync("src/styles/article/reading.css", "utf8");
  assert.ok(!reading.includes("filmEntryPlate"), `${path}: the essay's grammar is not edited`);
  if (existsSync("src/styles/shell/paper.css")) {
    const journal = readFileSync("src/styles/shell/paper.css", "utf8");
    assert.ok(!journal.includes("filmEntryPlate") && !journal.includes("filmMediaFrameHero"),
      `${path}: the journal's grammar is not edited`);
  }
});

test("the specification instrument prints as a list, not as a panel of cards", () => {
  // РЕД.102. `.meaningGrid` is a label/value instrument. On screen it is a grid
  // of cards with a 150px floor. On paper the sheet's 180mm measure falls under
  // the 720px breakpoint, the grid becomes one column, and every row keeps that
  // floor and its 24px padding: eight short facts spent 325.9mm — more than the
  // height of an A4 sheet — with 57% of it empty card. After: 93.2mm, and the
  // only remaining slack is the row's own 3.2mm of padding.
  const path = "src/styles/shell/paper-instruments.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/!important/.test(code), `${path}: paper never resolves the cascade by force`);

  const at = code.indexOf("@media print {");
  assert.ok(at > 0, `${path}: the sheet owns a paper block`);
  assert.equal(code.slice(0, at).trim(), "", `${path}: nothing lives outside print`);
  const inner = code.slice(at + "@media print {".length);

  const rule = (selector: string) => {
    const hit = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(inner);
    assert.ok(hit, `${path}: missing rule for ${selector}`);
    return hit![1];
  };

  // The grid is printed wherever the journal puts it. The film page's grid lives
  // outside `.articleShell`, so a scope that required the shell would miss it —
  // and `shell/paper.css` opts out of that page entirely.
  const scope = "html body .appShell .meaningGrid";
  assert.ok(inner.includes(scope), `${path}: the instrument is scoped to the shell, not to a route`);
  assert.ok(!/:has\(/.test(inner), `${path}: the scope must not depend on the essay's presence`);
  assert.ok((scope.match(/\./g) ?? []).length >= 2, `${path}: the scope outranks the screen card rule`);

  const grid = rule(scope);
  assert.match(grid, /display:\s*block/, `${path}: the panel becomes a list`);
  assert.match(grid, /background:\s*transparent/, `${path}: the hairline-by-background trick cannot print`);
  assert.match(grid, /border-top:\s*1px solid/, `${path}: the list keeps a rule of its own`);

  // The floor is the defect. A row is as tall as its value.
  const row = rule(`${scope} > div`);
  assert.match(row, /min-height:\s*0/, `${path}: the 150px card floor is gone`);
  assert.match(row, /display:\s*grid/, `${path}: label and value share a row`);
  assert.match(row, /grid-template-columns:\s*42mm 1fr/, `${path}: the label column is a fixed measure`);
  assert.match(row, /align-items:\s*baseline/, `${path}: label and value sit on one baseline`);
  assert.match(row, /border-bottom:\s*1px solid/, `${path}: each row carries its own hairline`);
  assert.match(row, /break-inside:\s*avoid/, `${path}: a label never separates from its value`);
  assert.ok(!/padding:\s*24px/.test(row), `${path}: the screen padding is not carried onto paper`);

  // Nothing is dropped: both the label and the value still print, at read sizes.
  assert.match(rule(`${scope} span`), /font-size:\s*8\.5pt/, `${path}: the label prints at a meta size`);
  const value = rule(`${scope} strong`);
  assert.match(value, /font-size:\s*10\.5pt/, `${path}: the value prints at body size`);
  assert.match(value, /max-width:\s*none/, `${path}: the value is not held to its screen measure`);
  const listed = inner.slice(inner.indexOf(scope));
  assert.ok(!/\.meaningGrid[^{]*\{[^}]*display:\s*none/.test(listed),
    `${path}: no part of the instrument may be hidden`);

  // Imported inside the paper tail, after the film-art sheet: a paper rule
  // outlives every screen sheet. РЕД.103 appends a further paper sheet after this
  // one, so the invariant is the order within the paper block, not a fixed last
  // member — naming the last sheet would fail the next correct paper wave.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import "\.\.\/styles\/([^"]+)";/g)].map((m) => m[1]);
  const mine = imports.indexOf("shell/paper-instruments.css");
  const paperStart = imports.findIndex((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p));
  assert.ok(mine > 0, `${path}: the instrument sheet is imported`);
  assert.ok(paperStart >= 0 && mine >= paperStart,
    `${path}: imported inside the paper tail, after every screen sheet`);
  assert.ok(imports.slice(paperStart).every((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p)),
    `${path}: no screen sheet follows any paper sheet`);
  // Written to hold on the integration head too, where the earlier paper sheets
  // have not landed yet.
  const plate = imports.indexOf("article/paper-plate.css");
  if (plate >= 0) {
    assert.ok(plate < imports.indexOf("shell/paper-instruments.css"),
      `${path}: the film-art sheet keeps its place`);
  }

  // The screen instrument and the earlier paper grammars are not edited.
  const screen = readFileSync("src/styles/home/discovery.css", "utf8");
  assert.match(screen, /\.meaningGrid > div \{\n  min-height: 150px;/,
    `${path}: the screen card keeps its floor`);
  for (const other of ["src/styles/shell/paper.css", "src/styles/article/paper-plate.css"]) {
    if (!existsSync(other)) continue;
    assert.ok(!readFileSync(other, "utf8").includes("meaningGrid"), `${path}: ${other} is not edited`);
  }
});

test("paper: a heading keeps its lines, its label and its citation on one sheet", () => {
  // РЕД.103. The paper grammars already said `break-after: avoid` on headings,
  // but nothing said `break-inside`, so a heading that wraps broke inside its own
  // phrase, and the eyebrow that names a section is not a heading at all. The
  // strict census (last block on a page is a heading or a lone label, with no
  // body after it on that page) found 21 stranded headings and labels on six of
  // thirteen routes; after this sheet, 0 on all thirteen, with every word still
  // printed. The cost is 6 sheets over 148 — pagination, not content.
  const path = "src/styles/shell/paper-breaks.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/!important/.test(code), `${path}: paper never resolves the cascade by force`);

  const at = code.indexOf("@media print {");
  assert.ok(at > 0, `${path}: the sheet owns a paper block`);
  assert.equal(code.slice(0, at).trim(), "", `${path}: nothing lives outside print`);
  const inner = code.slice(at + "@media print {".length);
  assert.ok(!/:has\(/.test(inner), `${path}: the scope must not depend on the essay's presence`);

  // Every rule is scoped to the shell, never to a route, and outranks the screen
  // rule it corrects. A one-class selector would lose to the carrier.
  const selectors = [...inner.matchAll(/(?:^|\})\s*([^{}]+)\{/g)].map((m) => m[1].trim()).filter(Boolean);
  assert.ok(selectors.length >= 10, `${path}: the sheet keeps its full set of rules`);
  for (const selector of selectors) {
    assert.ok(selector.startsWith("html body .appShell"),
      `${path}: «${selector}» is scoped to the shell, not to a route`);
  }

  // A selector may carry more than one rule (a summary keeps its lines AND may
  // not end a page). Read every body for it, so a presence-only guard cannot be
  // satisfied by the wrong declaration.
  const bodies = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hits = [...inner.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[1]);
    assert.ok(hits.length > 0, `${path}: missing rule for ${selector}`);
    return hits.join("\n");
  };

  const heading = bodies("html body .appShell :where(h1, h2, h3, h4, h5, h6)");
  assert.match(heading, /(?:^|[\s;{])break-inside:\s*avoid/, `${path}: a heading's own lines stay together`);
  assert.match(heading, /page-break-inside:\s*avoid/, `${path}: the legacy property is kept for older engines`);

  const label = bodies("html body .appShell :where(.sectionIndex, .microLabel, .coverReelKicker)");
  assert.match(label, /(?:^|[\s;{])break-after:\s*avoid/, `${path}: the eyebrow may not end a page`);
  assert.match(label, /page-break-after:\s*avoid/, `${path}: the legacy property is kept`);

  const head = bodies("html body .appShell :where(.articleSectionHead, .coverReelHead, .articleSectionHead h2)");
  assert.match(head, /(?:^|[\s;{])break-inside:\s*avoid/, `${path}: number and title are one group`);
  const group = bodies("html body .appShell :where(.coverReelHead, .articleSectionHead)");
  assert.match(group, /(?:^|[\s;{])break-after:\s*avoid/, `${path}: the group carries the rule, not only its last child`);

  const entry = bodies("html body .appShell :where(.productionSourceEntry)");
  assert.match(entry, /(?:^|[\s;{])break-inside:\s*avoid/, `${path}: a citation prints whole`);
  assert.match(bodies("html body .appShell :where(.productionSourceEntry) > :where(h4, small)"),
    /(?:^|[\s;{])break-after:\s*avoid/, `${path}: a publisher keeps its description`);
  assert.match(bodies("html body .appShell :where(.productionRefs)"),
    /(?:^|[\s;{])break-before:\s*avoid/, `${path}: reference chips stay with the claim they cite`);

  const summary = bodies("html body .appShell :where(summary)");
  assert.match(summary, /(?:^|[\s;{])break-inside:\s*avoid/, `${path}: a disclosure title keeps its counter`);
  assert.match(summary, /(?:^|[\s;{])break-after:\s*avoid/, `${path}: a disclosure title is the heading of its cards`);

  // Chromium does not carry `break-after` across a grid boundary. At the paper
  // measure this grid is already one track, so block flow prints the same order
  // and the same hairline while letting the heading rule reach the first card.
  assert.match(bodies("html body .appShell :where(.filmCraftGrid)"), /display:\s*block/,
    `${path}: the craft grid becomes block flow on paper`);
  assert.match(bodies("html body .appShell :where(.filmCraftGrid) > * + *"), /margin-top:\s*1px/,
    `${path}: block flow keeps the grid's 1px separator`);
  assert.match(bodies("html body .appShell :where(.characterGrid, .coverReel)"), /(?:^|[\s;{])break-inside:\s*avoid/,
    `${path}: a short card grid prints whole`);
  assert.match(bodies("html body .appShell :where(.evidenceMapClaim)"), /(?:^|[\s;{])break-inside:\s*avoid/,
    `${path}: a claim keeps its summary and its cards together`);

  // The rejected values may not come back. `auto` anywhere re-opens the defect;
  // the sibling form of the heading rule set `break-before` on blocks taller
  // than a page and cost sheets without fixing a single strand.
  assert.ok(!/break-inside:\s*auto|break-after:\s*auto/.test(inner),
    `${path}: no rule may hand the break back to the engine`);
  assert.ok(!/\+\s*\*\s*\{[^}]*break-before/.test(inner),
    `${path}: the rejected «heading + *» rule must not return`);
  assert.ok(!/\.sectionShell|\.labShell/.test(inner),
    `${path}: a whole section is taller than a page and must never be made unbreakable`);

  // §26.2: only where the sheet may break changes. Nothing is hidden, resized,
  // recoloured or re-spaced beyond the 1px separator the grid already drew.
  assert.ok(!/display:\s*none|visibility:\s*hidden|content-visibility/.test(inner),
    `${path}: no part of the page may be hidden to fix pagination`);
  assert.ok(!/(?:^|[\s;{])(color|background|border|font-size|font-family|padding|opacity|transform|min-height|max-width)\s*:/m.test(inner),
    `${path}: the printed appearance is not edited`);

  // A CSS-module class is unreachable from a global sheet: the lab's own print
  // block has to carry its label rule, at a specificity that beats the module.
  const labPath = "src/components/labs/relationship-observatory-lab.module.css";
  const lab = readFileSync(labPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const labAt = lab.lastIndexOf("@media print {");
  assert.ok(labAt > 0, `${labPath}: the module owns a paper block`);
  const labPrint = lab.slice(labAt);
  assert.match(labPrint, /\.labShell \.rules \.kicker\s*\{[^}]*(?:^|[\s;{])break-after:\s*avoid/,
    `${labPath}: the rules kicker may not end a page`);
  assert.match(labPrint, /\.labShell \.rules \.kicker \+ h2\s*\{[^}]*(?:^|[\s;{])break-inside:\s*avoid/,
    `${labPath}: the heading that follows the kicker keeps its lines`);
  assert.ok(!/\.rules\s*\{[^}]*break-inside:\s*avoid/.test(lab),
    `${labPath}: the rules block is taller than a page and must stay breakable`);

  // Imported in the paper tail, after the instrument sheet. Written to hold on
  // an integration head where the earlier paper sheets have not landed yet.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import "\.\.\/styles\/([^"]+)";/g)].map((m) => m[1]);
  const mine = imports.indexOf("shell/paper-breaks.css");
  const paperStart = imports.findIndex((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p));
  assert.ok(mine > 0, `${path}: the sheet is imported`);
  assert.ok(paperStart >= 0 && mine >= paperStart,
    `${path}: imported inside the paper tail, after every screen sheet`);
  assert.ok(imports.slice(paperStart).every((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p)),
    `${path}: no screen sheet follows any paper sheet`);
  const instruments = imports.indexOf("shell/paper-instruments.css");
  if (instruments >= 0) {
    assert.ok(instruments < mine, `${path}: the instrument sheet keeps its place`);
  }

  // The carriers are not edited: the journal keeps its heading grammar and the
  // screen keeps its two-column card grid.
  const journal = "src/styles/shell/paper.css";
  if (existsSync(journal)) {
    const paper = readFileSync(journal, "utf8");
    assert.match(paper, /:where\(h1, h2, h3, h4, summary, figcaption, \.sectionIndex\) \{\n    break-after: avoid;/,
      `${path}: the journal's heading grammar is not rewritten`);
    assert.ok(!paper.includes("evidenceMapClaim"), `${path}: ${journal} is not edited`);
  }
  const screen = readFileSync("src/styles/home/discovery.css", "utf8");
  assert.match(screen, /\.characterGrid \{\n  display: grid;\n  grid-template-columns: repeat\(2, 1fr\);/,
    `${path}: the screen card grid keeps its two columns`);
});

test("paper: the film-choice reel prints whole, not as a cut-off scroller", () => {
  // РЕД.104. On screen the reel is a horizontal carousel. A sheet cannot be
  // swiped: at the paper measure the track measured clientWidth 604 against
  // scrollWidth 1079, eight boxes reached past the sheet edge, the second film's
  // cover printed as 52pt of its 390pt (13.4%), and its availability label
  // «В разработке» was in the print DOM but absent from the PDF. After: 0 words
  // lost, 0 boxes past the edge, both covers at the full 454pt measure, and the
  // page count unchanged on all 14 routes (158 sheets before and after).
  const path = "src/styles/shell/paper-reel.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/!important/.test(code), `${path}: paper never resolves the cascade by force`);

  const at = code.indexOf("@media print {");
  assert.ok(at > 0, `${path}: the sheet owns a paper block`);
  assert.equal(code.slice(0, at).trim(), "", `${path}: nothing lives outside print`);
  const inner = code.slice(at + "@media print {".length);
  assert.ok(!/:has\(/.test(inner), `${path}: the scope must not depend on a focus state`);

  const selectors = [...inner.matchAll(/(?:^|\})\s*([^{}]+)\{/g)].map((m) => m[1].trim()).filter(Boolean);
  assert.ok(selectors.length >= 3, `${path}: the sheet keeps its full set of rules`);
  for (const selector of selectors) {
    assert.ok(selector.startsWith("html body .appShell"),
      `${path}: «${selector}» is scoped to the shell, not to a route`);
  }

  const bodies = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hits = [...inner.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[1]);
    assert.ok(hits.length > 0, `${path}: missing rule for ${selector}`);
    return hits.join("\n");
  };

  const track = bodies("html body .appShell :where(.coverReelTrack)");
  assert.match(track, /(?:^|[\s;{])display:\s*block/, `${path}: the track lays out in the reading direction`);
  assert.match(track, /(?:^|[\s;{])overflow-x:\s*visible/, `${path}: a sheet has no scroll offset to hide content behind`);
  assert.match(track, /(?:^|[\s;{])scroll-snap-type:\s*none/, `${path}: snapping has no meaning on paper`);
  assert.match(track, /(?:^|[\s;{])margin:\s*0/, `${path}: the hover-lift buffer is a screen affordance`);
  assert.match(bodies("html body .appShell :where(.coverReelTrack) > * + *"), /(?:^|[\s;{])margin-top:\s*1rem/,
    `${path}: the grid's gap is kept as a margin`);
  const card = bodies("html body .appShell :where(.coverReelCard)");
  assert.match(card, /(?:^|[\s;{])break-inside:\s*avoid/, `${path}: a cover prints whole`);
  assert.match(card, /page-break-inside:\s*avoid/, `${path}: the legacy property is kept`);

  // The rejected values may not come back: any clipping overflow re-opens the
  // defect, and a column flow rebuilds the scroller.
  assert.ok(!/overflow-x:\s*(auto|scroll|hidden|clip)/.test(inner),
    `${path}: the track must not become a clipping box again`);
  assert.ok(!/grid-auto-flow:\s*column/.test(inner), `${path}: the column flow is the defect`);
  assert.ok(!/visibility:\s*hidden|content-visibility/.test(inner),
    `${path}: no cover may be made invisible instead of printed`);
  // РЕД.104 part 3: the caption cannot stay on the photograph. A gradient scrim
  // does not print and the paper reset darkens every ink, so the title landed as
  // near-black on the picture: measured against a text-free raster at DPI 144,
  // nine of ten spans under 4.5:1, the second film's title at 1.09:1. Printing
  // the second cover whole would have printed MORE unreadable text (ten of
  // fourteen), so the caption moves under the art — the plate's own grammar
  // (РЕД.101). After: every span on the paper's white, 18.1:1 and 10.37:1, none
  // below threshold.
  const link = bodies("html body .appShell :where(.coverReelLink)");
  assert.match(link, /(?:^|[\s;{])aspect-ratio:\s*auto/, `${path}: the cover grows to hold its caption`);
  assert.match(link, /(?:^|[\s;{])overflow:\s*visible/, `${path}: the caption is not clipped by the art's frame`);
  assert.match(link, /(?:^|[\s;{])contain:\s*none/, `${path}: paint containment would clip the caption`);
  const media = bodies("html body .appShell :where(.coverReelMedia)");
  assert.match(media, /(?:^|[\s;{])position:\s*relative/, `${path}: the poster inside still has a box to fill`);
  assert.match(media, /(?:^|[\s;{])aspect-ratio:\s*2\.39\s*\/\s*1/, `${path}: the art keeps the owner's scope ratio`);
  const caption = bodies("html body .appShell :where(.coverReelCaption)");
  assert.match(caption, /(?:^|[\s;{])position:\s*static/, `${path}: the caption leaves the overlay`);
  assert.match(caption, /(?:^|[\s;{])display:\s*block/, `${path}: the caption reads in order under the art`);
  assert.match(bodies("html body .appShell :where(.coverReelIndex)"), /(?:^|[\s;{])position:\s*static/,
    `${path}: the index prints as a number, not as an empty pill`);

  // §26.2: the art's own appearance is the owner's. The only ratio declarations
  // are the link's `auto` and the media's scope ratio; the only thing hidden is
  // the scrim, which is a gradient and cannot print at all.
  assert.ok(!/(?:^|[\s;{])(color|border-radius|font-size|font-family|opacity|transform|min-height|max-width)\s*:/m.test(inner),
    `${path}: the cover's type, colour and corners are not edited`);
  const ratios = [...inner.matchAll(/aspect-ratio:\s*([^;]+);/g)].map((m) => m[1].trim()).sort();
  assert.deepEqual(ratios, ["2.39 / 1", "auto"], `${path}: no other scope ratio is introduced`);
  const hidden = [...inner.matchAll(/([^{}]+)\{[^}]*display:\s*none[^}]*\}/g)].map((m) => m[1].trim());
  assert.deepEqual(hidden, ["html body .appShell :where(.coverReelScrim)"],
    `${path}: only the unprintable gradient may be hidden, never content`);
  assert.ok(!/\.coverReelPoster|\.coverReelTitle strong|\.coverReelAvailability/.test(inner),
    `${path}: the poster and the journal's own ink reset are left alone`);

  // The screen keeps its carousel, and the cover keeps its scope ratio.
  const screen = readFileSync("src/styles/home/cover-reel.css", "utf8");
  const screenTrack = /\.coverReelTrack \{([^}]*)\}/.exec(screen)?.[1] ?? "";
  assert.match(screenTrack, /grid-auto-flow:\s*column/, `${path}: the screen track keeps its column flow`);
  assert.match(screenTrack, /overflow-x:\s*auto/, `${path}: the screen track keeps its scroll`);
  assert.match(screenTrack, /scroll-snap-type:\s*x mandatory/, `${path}: the screen track keeps its snapping`);
  assert.match(screen, /\.coverReelLink \{[^}]*aspect-ratio:\s*2\.39\/1/,
    `${path}: the cover keeps the owner's scope ratio`);

  // РЕД.104 part 2: under prefers-reduced-motion the living-frame lab prints one
  // more paragraph, which pushed its experiment topline to the foot of a sheet.
  // The title is a <strong>, so the journal's heading rules never reached it.
  // The class belongs to a CSS module and is unreachable from a global sheet.
  const labPath = "src/components/labs/living-frame-lab.module.css";
  const lab = readFileSync(labPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const labAt = lab.lastIndexOf("@media print {");
  assert.ok(labAt > 0, `${labPath}: the module owns a paper block`);
  const labPrint = lab.slice(labAt);
  assert.match(labPrint, /\.labShell \.experimentTopline\s*\{[^}]*(?:^|[\s;{])break-after:\s*avoid/,
    `${labPath}: the experiment topline may not end a sheet`);
  assert.match(labPrint, /\.labShell \.experimentTopline\s*\{[^}]*page-break-after:\s*avoid/,
    `${labPath}: the legacy property is kept`);
  assert.ok(!/\.experiment\s*\{[^}]*break-inside:\s*avoid/.test(lab),
    `${labPath}: the experiment is taller than a sheet and must stay breakable`);

  // Imported in the paper tail. Written to hold on an integration head where the
  // earlier paper sheets have not landed yet.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import "\.\.\/styles\/([^"]+)";/g)].map((m) => m[1]);
  const mine = imports.indexOf("shell/paper-reel.css");
  const paperStart = imports.findIndex((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p));
  assert.ok(mine > 0, `${path}: the sheet is imported`);
  assert.ok(paperStart >= 0 && mine >= paperStart,
    `${path}: imported inside the paper tail, after every screen sheet`);
  assert.ok(imports.slice(paperStart).every((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p)),
    `${path}: no screen sheet follows any paper sheet`);
  const breaks = imports.indexOf("shell/paper-breaks.css");
  if (breaks >= 0) assert.ok(breaks < mine, `${path}: the heading sheet keeps its place`);

  // The heading sheet is not edited: the reel's track and cards belong here.
  const heading = "src/styles/shell/paper-breaks.css";
  if (existsSync(heading)) {
    const text = readFileSync(heading, "utf8");
    assert.ok(!/coverReelTrack|coverReelCard/.test(text), `${path}: ${heading} is not edited`);
  }
});

test("screen: a standalone action link owns the rectangle it paints", () => {
  // РЕД.105. A press lands on a point. An inline link that wraps onto two lines
  // does not own the gap between its fragments: on the making-of register twelve
  // source links measured 29.6–48.6 % of their own box dead to a press, all twelve
  // dead at the centre, and the 5 px band between their two text lines was
  // 87.5–96.9 % dead. Vertical padding on a non-replaced inline box is not part of
  // the line box, so six pixels close the band with one pixel of overlap and lift
  // a one-line action link from a 14 px press height to 26 px. After: 0 dead
  // centres across 14 routes x 3 widths, 60/60 screen pairs at 0 px, print census
  // identical on 14/14.
  const path = "src/styles/shell/press-targets.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/!important/.test(code), `${path}: the cascade is not resolved by force`);

  const at = code.indexOf("@media screen {");
  assert.ok(at > 0, `${path}: the sheet is a screen sheet`);
  assert.equal(code.slice(0, at).trim(), "", `${path}: nothing lives outside the screen block`);
  assert.ok(!/@media\s+print/.test(code), `${path}: paper has no pointer`);
  const inner = code.slice(at + "@media screen {".length);
  assert.ok(!/:has\(/.test(inner), `${path}: the scope must not depend on a state`);

  // Exactly two families, and the article header row is excluded by name: it
  // already carries its own deliberate 44 px treatment.
  const groups = [...inner.matchAll(/(?:^|\})\s*([^{}]+)\{/g)].map((m) => m[1].trim()).filter(Boolean);
  assert.equal(groups.length, 1, `${path}: one rule, so the two families cannot drift apart`);
  const selectors = groups[0].split(",").map((s) => s.trim()).sort();
  assert.deepEqual(selectors, [
    "html body .appShell :where(.productionSourceEntry) > a",
    "html body .appShell a:where(.microLabel):not(:where(.articleHeaderLinks a))",
  ].sort(), `${path}: the press area belongs to standalone action links only`);

  const body = inner.slice(inner.indexOf("{") + 1);
  assert.match(body, /(?:^|[\s;{])padding-block:\s*6px/,
    `${path}: six pixels close the measured 5 px band with one pixel of overlap`);
  assert.ok(!/padding-block:\s*(0|1|2|3|4|5)px/.test(body),
    `${path}: five pixels leave a one-pixel seam at the fragment boundary`);

  // The lever is padding on an inline box. Anything that changes the box the
  // layout sees, or the ring the shell paints, is a different change.
  for (const banned of [
    /(?:^|[\s;{])padding-inline/, /(?:^|[\s;{])padding:/, /(?:^|[\s;{])margin/,
    /(?:^|[\s;{])display/, /(?:^|[\s;{])position/, /(?:^|[\s;{])min-height/,
    /(?:^|[\s;{])height/, /(?:^|[\s;{])line-height/, /(?:^|[\s;{])outline/,
    /(?:^|[\s;{])content/, /(?:^|[\s;{])inset/, /::after/, /::before/,
  ]) {
    assert.ok(!banned.test(body), `${path}: ${banned} is not the lever — it moves pixels or the focus contour`);
  }

  // A screen sheet may not follow a paper sheet: the print grammars must outlive
  // the cascade of every screen sheet above them.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import "\.\.\/styles\/([^"]+)";/g)].map((m) => m[1]);
  const mine = imports.indexOf("shell/press-targets.css");
  assert.ok(mine > 0, `${path}: the sheet is imported`);
  const paperStart = imports.findIndex((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p));
  if (paperStart >= 0) {
    assert.ok(mine < paperStart, `${path}: a screen sheet may not follow the paper tail`);
    assert.ok(imports.slice(paperStart).every((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p)),
      `${path}: no screen sheet follows any paper sheet`);
  }

  // The two screen carriers are not edited: the fix is additive.
  const production = "src/styles/article/production.css";
  if (existsSync(production)) {
    const text = readFileSync(production, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const entry = /\.productionSourceEntry a\s*\{([^}]*)\}/.exec(text);
    assert.ok(entry, `${production}: the source link keeps its own rule`);
    assert.ok(!/padding/.test(entry[1]), `${production}: the source link's screen rule is not edited`);
    const header = /\.articleHeaderLinks a\s*\{([^}]*)\}/.exec(text);
    assert.ok(header, `${production}: the article header row keeps its own rule`);
    assert.match(header[1], /min-height:\s*2\.75rem/,
      `${production}: the header row's deliberate 44 px target is not weakened`);
    assert.match(header[1], /padding-block:\s*var\(--space-2\)/,
      `${production}: the header row keeps its own padding`);
  }
});

test("print: a cited source prints the address it points at", () => {
  // РЕД.106. The journal asks a reader to check its verdicts against the sources.
  // On paper that ask ended at an arrow: A4, printBackground:false, 680 px — 121
  // external citations reach the sheet (108 in the making-of register, 13 in the
  // article bibliography) and 0 printed their address. The PDF kept 457 link
  // annotations, so a reader on screen could click and a reader at a desk could
  // not. After: 121/121 addresses in ink, 0 clipped, 0 past the edge, one extra
  // sheet on the register (72 -> 73) and the other 13 routes byte-identical.
  const path = "src/styles/shell/paper-sources.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/!important/.test(code), `${path}: the cascade is not resolved by force`);

  const at = code.indexOf("@media print {");
  assert.ok(at > 0, `${path}: the sheet is a paper sheet`);
  assert.equal(code.slice(0, at).trim(), "", `${path}: nothing lives outside the print block`);
  assert.ok(!/@media\s+screen/.test(code), `${path}: the screen never grows an address`);
  const inner = code.slice(at + "@media print {".length);

  const groups = [...inner.matchAll(/(?:^|\})\s*([^{}]+)\{/g)].map((m) => m[1].trim()).filter(Boolean);
  const bodies = [...inner.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
  assert.equal(groups.length, 2, `${path}: the addresses and the label that owns them`);
  assert.equal(bodies.length, 2, `${path}: two rules, no nested grammar`);

  // A pseudo-element on a comma list binds to the LAST selector only. The first
  // carrier measured 13/121 for exactly that reason while el.matches() said the
  // whole family was covered. Each family carries its own `::after`.
  const family = groups[0].split(",").map((s) => s.trim()).sort();
  assert.deepEqual(family, [
    "html body .appShell :where(.productionSourceEntry) > a::after",
    "html body .appShell :where(.filmSourceList) a::after",
  ].sort(), `${path}: the two citation families, and only they`);
  assert.ok(family.every((s) => s.endsWith("::after")),
    `${path}: every selector in the list carries the pseudo-element itself`);
  assert.ok(family.every((s) => /:where\(\.(productionSourceEntry|filmSourceList)\)/.test(s)),
    `${path}: navigation keeps its silence on paper — every selector is scoped to a citation family`);

  const address = bodies[0];
  assert.match(address, /content:\s*"\s*—\s*"\s*attr\(href\)/,
    `${path}: the address is the link's own href, appended to its own line`);
  assert.ok(!/attr\((?!href\))/.test(address), `${path}: nothing but href can name the destination`);
  assert.ok(!/https?:\/\//.test(address), `${path}: no address is written into the sheet by hand`);
  assert.match(address, /(?:^|[\s;{])word-break:\s*break-all/,
    `${path}: the longest address in the register is 227 characters and must wrap`);
  assert.match(address, /(?:^|[\s;{])overflow-wrap:\s*anywhere/,
    `${path}: a single unbroken token still fits the measure`);

  // The address is ink at the citation's own size and colour: measured 8.16–10.5 pt
  // at 11.18:1 against the stock. A carrier that shrank or recoloured it, or moved
  // it into a box of its own, cost two or three sheets instead of one.
  for (const banned of [
    /(?:^|[\s;{])display/, /(?:^|[\s;{])position/, /(?:^|[\s;{])color/,
    /(?:^|[\s;{])font-size/, /(?:^|[\s;{])font-family/, /(?:^|[\s;{])margin/,
    /(?:^|[\s;{])padding/, /(?:^|[\s;{])visibility/, /(?:^|[\s;{])content-visibility/,
    /(?:^|[\s;{])text-decoration/, /(?:^|[\s;{])white-space/,
  ]) {
    assert.ok(!banned.test(address), `${path}: ${banned} is not the lever — the address inherits the citation`);
  }

  // РЕД.103 gave the tier label `break-after` but not `break-inside`. Once the
  // addresses moved the pagination, a two-line label split across sheets 52/53.
  assert.equal(groups[1], "html body .appShell :where(.productionSourceGroup) > :where(.microLabel)",
    `${path}: the label above a source group keeps its own lines`);
  const label = bodies[1];
  assert.match(label, /(?:^|[\s;{])break-inside:\s*avoid/, `${path}: a label does not split`);
  assert.match(label, /(?:^|[\s;{])page-break-inside:\s*avoid/, `${path}: the legacy alias travels with it`);
  assert.ok(!/break-before|break-after/.test(label), `${path}: the label's place in the flow is not changed`);

  // Paper tail: the address sheet follows every screen sheet and the heading sheet.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import "\.\.\/styles\/([^"]+)";/g)].map((m) => m[1]);
  const mine = imports.indexOf("shell/paper-sources.css");
  const paperStart = imports.findIndex((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p));
  assert.ok(mine > 0, `${path}: the sheet is imported`);
  assert.ok(paperStart >= 0 && mine >= paperStart, `${path}: imported inside the paper tail`);
  assert.ok(imports.slice(paperStart).every((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p)),
    `${path}: no screen sheet follows any paper sheet`);
  const breaks = imports.indexOf("shell/paper-breaks.css");
  if (breaks >= 0) assert.ok(breaks < mine, `${path}: the heading sheet keeps its place`);
  const press = imports.indexOf("shell/press-targets.css");
  if (press >= 0) assert.ok(press < mine, `${path}: the press sheet keeps its place`);

  // The screen carriers are not edited: the fix is additive, print only.
  for (const [file, rule] of [
    ["src/styles/modules/analysis.css", ".filmSourceList a"],
    ["src/styles/article/production.css", ".productionSourceEntry a"],
  ] as const) {
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const own = new RegExp(`${rule.replace(".", "\\.")}\\s*\\{([^}]*)\\}`).exec(text);
    assert.ok(own, `${file}: the citation keeps its own rule`);
    assert.ok(!/content:/.test(own[1]), `${file}: the citation's screen rule grows no address`);
    assert.ok(!new RegExp(`${rule.replace(".", "\\.")}[^{]*::after`).test(text),
      `${file}: no pseudo-element is added to the citation family here`);
  }

  // `attr(href)` can only print what the data holds. A relative or empty href
  // would put an unfindable string on the sheet, so the register's own addresses
  // are part of the contract.
  const urls = theTrumanShowProductionDossier.sources.map((s) => s.url);
  assert.ok(urls.length > 100, "the register keeps its measured size");
  for (const url of urls) {
    assert.match(url, /^https:\/\/[^\s/]+\.[^\s/]+(?:\/[^\s]*)?$/,
      `${url}: a printed address must be absolute and complete`);
  }
  const register = renderToStaticMarkup(createElement(ProductionDossierView, {
    dossier: theTrumanShowProductionDossier, filmSlug: "the-truman-show", filmTitle: "Шоу Трумана",
  }));
  const unescape = (v: string) => v.replace(/&#x27;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const printed = [...register.matchAll(/<div class="productionSourceEntry">[\s\S]*?<a href="([^"]+)"/g)]
    .map((m) => unescape(m[1]));
  assert.equal(printed.length, urls.length, "every register entry prints one address");
  assert.deepEqual(new Set(printed), new Set(urls), "the sheet prints the href the entry links to");
});

test("print: a sheet carries its own number and the size of the document", () => {
  // РЕД.107. The journal prints as an offprint a reader keeps and cites. Measured
  // on A4, printBackground:false, 680 px, reduced motion: 177 sheets over fifteen
  // addresses (159 on the fourteen census routes) and not one carried a number.
  // A dropped stack could not be reordered, a claim could not be cited by sheet,
  // and a printout that stopped early looked complete. After: 177/177 sheets
  // numbered, every content line identical in text and position on 15/15 routes.
  const path = "src/styles/shell/paper-folio.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/!important/.test(code), `${path}: the cascade is not resolved by force`);

  const at = code.indexOf("@media print {");
  assert.ok(at > 0, `${path}: the folio is a paper construct`);
  assert.equal(code.slice(0, at).trim(), "", `${path}: nothing lives outside the print block`);
  assert.ok(!/@media\s+screen/.test(code), `${path}: a screen has no pages to number`);
  const inner = code.slice(at + "@media print {".length).replace(/\}\s*$/, "");

  // The folio is a page-margin box, not an element. An element in the flow would
  // re-paginate the document; a fixed-position one would overprint the text.
  const pageAt = inner.indexOf("@page");
  assert.ok(pageAt >= 0, `${path}: the number belongs to the page, not to the DOM`);
  const open = inner.indexOf("{", pageAt);
  let depth = 0, end = -1;
  for (let i = open; i < inner.length; i++) {
    if (inner[i] === "{") depth++;
    else if (inner[i] === "}") { depth--; if (depth === 0) { end = i; break; } }
  }
  assert.ok(end > open, `${path}: the page rule is closed`);
  const pageBlock = inner.slice(open + 1, end);
  assert.equal((inner.slice(0, pageAt) + inner.slice(end + 1)).trim(), "",
    `${path}: nothing but the page rule — no element, pseudo-element or fixed box is added to the document`);
  const boxes = [...pageBlock.matchAll(/@(top|bottom)-(left|center|right)\s*\{/g)].map((m) => `${m[1]}-${m[2]}`);
  assert.deepEqual(boxes, ["bottom-right"],
    `${path}: one folio in one corner — two numbers cannot both be the sheet's number`);
  for (const banned of [
    /(?:^|[\s;{])position/, /(?:^|[\s;{])display/, /(?:^|[\s;{])content-visibility/,
    /(?:^|[\s;{])visibility/, /string\(/, /string-set/, /@top-left/, /@top-center/, /@top-right/,
  ]) {
    assert.ok(!banned.test(inner), `${path}: ${banned} is not the carrier — the running title was measured and resolves to nothing here`);
  }

  const box = /@bottom-right\s*\{([^}]*)\}/.exec(inner);
  assert.ok(box, `${path}: the folio sits at the foot of the sheet, aligned with the measure`);
  const folio = box[1];
  assert.match(folio, /content:\s*counter\(page\)\s*"\s*\/\s*"\s*counter\(pages\)/,
    `${path}: position and total — the total is what makes a truncated printout detectable`);
  assert.ok(!/counter\(page\)(?![\s\S]*counter\(pages\))/.test(folio),
    `${path}: a position without the total cannot reveal a missing last sheet`);
  assert.match(folio, /(?:^|[\s;{])font-size:\s*8pt/, `${path}: a folio is metadata, not a heading`);
  assert.match(folio, /(?:^|[\s;{])color:\s*#404040/, `${path}: 10.37:1 on the stock, the paper reset's secondary ink`);
  assert.match(folio, /(?:^|[\s;{])font-variant-numeric:\s*tabular-nums/,
    `${path}: the number must not shift as the digits change`);

  // The page area is not touched. Measured: raising the margin from 14mm to 20mm
  // turns 18 sheets into 19 — a folio that moves the text is a different change.
  for (const banned of [/(?:^|[\s;{])margin/, /(?:^|[\s;{])size\s*:/, /(?:^|[\s;{])padding/]) {
    assert.ok(!banned.test(inner), `${path}: ${banned} would re-paginate the document`);
  }
  // The margin the folio lives in must survive in both paper grammars.
  for (const file of ["src/styles/shell/paper.css", "src/styles/article/reading.css"]) {
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const page = /@page\s*\{([^}]*)\}/.exec(text);
    assert.ok(page, `${file}: the paper grammar keeps its @page`);
    assert.match(page[1], /margin:\s*14mm\s+15mm/,
      `${file}: the 14mm foot is the room the folio prints in`);
  }

  // Paper tail, after the citation addresses: the folio is the last thing said
  // about a sheet.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import "\.\.\/styles\/([^"]+)";/g)].map((m) => m[1]);
  const mine = imports.indexOf("shell/paper-folio.css");
  const paperStart = imports.findIndex((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p));
  assert.ok(mine > 0, `${path}: the sheet is imported`);
  assert.ok(paperStart >= 0 && mine >= paperStart, `${path}: imported inside the paper tail`);
  assert.ok(imports.slice(paperStart).every((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p)),
    `${path}: no screen sheet follows any paper sheet`);
  const sources = imports.indexOf("shell/paper-sources.css");
  if (sources >= 0) assert.ok(sources < mine, `${path}: the addresses keep their place`);
  assert.equal(imports.filter((p) => p === "shell/paper-folio.css").length, 1,
    `${path}: one folio, so two numbers cannot fight over the same corner`);
});

test("print: a record is never cut in two by the sheet boundary", () => {
  // РЕД.108. РЕД.103 kept headings, labels and citations whole; the records under
  // them were never covered. Measured on A4, printBackground:false, 680px, over
  // fourteen routes: 337 records located, 12 cut by a page boundary, 11 of them
  // shorter than a sheet. After: 0 fixable cuts, the ordered (x,text) line
  // sequence identical on 14/14 routes, 159 -> 161 sheets. The twelfth cut is the
  // methodology lens list, taller than a sheet, whose nine lens articles already
  // print whole — it is deliberately not wrapped.
  const path = "src/styles/shell/paper-breaks.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const at = code.indexOf("@media print {");
  assert.ok(at > 0, `${path}: the sheet owns a paper block`);
  const inner = code.slice(at + "@media print {".length);

  const bodies = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hits = [...inner.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[1]);
    assert.ok(hits.length > 0, `${path}: missing rule for ${selector}`);
    return hits.join("\n");
  };

  // The five record families. Each is one assertion: a claim, a dated event, a
  // myth and its verdict, a lens note, a source row. Losing any one of them
  // re-opens a measured cut, so the list is asserted member by member rather
  // than by a substring that a shorter list would still satisfy.
  const families = [
    ".productionParagraphClaims) li",
    ".productionTimeline) li",
    ".productionMyth)",
    ".sceneLensDetails) li",
    ".filmSourceList) > li",
  ];
  const recordRule = /([^{}]+)\{[^}]*break-inside:\s*avoid[^}]*\}/g;
  const covered = new Set<string>();
  for (const m of inner.matchAll(recordRule)) {
    for (const sel of m[1].split(",")) {
      const t = sel.trim();
      for (const f of families) if (t === `html body .appShell :where(${f}`) covered.add(f);
    }
  }
  assert.deepEqual([...covered].sort(), [...families].sort(),
    `${path}: every record family keeps its own lines on one sheet`);

  // The container rule alone was measured insufficient for a source row: it is
  // a single grid row, so `break-inside` on the container has no inter-row break
  // to prevent and the cut falls inside the tall cell. With the container alone
  // the split moved to the editorial note (175px, p18->19). The cells must carry
  // the rule too, and this is the declaration that closes the last cut.
  const cells = bodies("html body .appShell :where(.filmSourceList) > li > *");
  assert.match(cells, /(?:^|[\s;{])break-inside:\s*avoid/,
    `${path}: a source row's cells stay whole — the container rule alone leaves one cut`);
  assert.match(cells, /page-break-inside:\s*avoid/, `${path}: the legacy property is kept`);

  // The record rules may not be bought with layout. Blockifying a source row
  // stacks its two columns on paper (label and body both at x0=42.8pt instead of
  // 42.8/174.5); blockifying a myth moves its SourceRefs 574.41 -> 422.89px.
  // Print evaluates media queries at the paper width (~794px), so the 720px
  // single-column rule does NOT apply and the columns are real on the sheet.
  // These selectors are members of a comma list, so the body is found by
  // membership in the list, not by adjacency to the brace.
  const bodiesOf = (selector: string) => {
    const hits = [...inner.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter((m) => m[1].split(",").some((s) => s.trim() === selector))
      .map((m) => m[2]);
    assert.ok(hits.length > 0, `${path}: missing rule for ${selector}`);
    return hits.join("\n");
  };
  for (const sel of families) {
    const body = bodiesOf(`html body .appShell :where(${sel}`);
    assert.ok(!/(?:^|[\s;{])display\s*:/.test(body),
      `${path}: ${sel} keeps its layout — only where the sheet may break changes`);
    assert.ok(!/(?:^|[\s;{])(float|position|overflow|contain|font-size)\s*:/.test(body),
      `${path}: ${sel} is not carried by a layout hack`);
  }
  assert.ok(!/(?:^|[\s;{])display\s*:/.test(cells), `${path}: the cells keep their layout too`);

  // Nothing is hidden to make a record fit, and no record is resized.
  for (const banned of [/visibility\s*:\s*hidden/, /content-visibility/, /(?:^|[\s;{])height\s*:/, /!important/]) {
    assert.ok(!banned.test(inner), `${path}: ${banned} is not how a record is kept whole`);
  }

  // The methodology lens list is a container of nine articles that already carry
  // `avoid` in paper.css. Wrapping the list costs a sheet and fixes nothing.
  assert.ok(!/methodologyLensList/.test(inner),
    `${path}: the lens list is left alone — its nine articles already print whole`);
  // The nine articles get `avoid` from paper.css's generic card rule, which is
  // scoped `body:not(:has(.articleShell))` and so applies on the methodology
  // route. That same scope is why the records above were unprotected: the essay
  // routes DO carry `.articleShell`, so the generic rule never reached them.
  const paperPath = "src/styles/shell/paper.css";
  if (existsSync(paperPath)) {
    const paper = readFileSync(paperPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.match(paper, /:where\(article, li, \.filmRow, \.sixLensCard\)\s*\{[^}]*break-inside:\s*avoid/,
      `${path}: the lens articles keep the rule that makes wrapping the list unnecessary`);
    assert.match(paper, /body:not\(:has\(\.articleShell\)\)[^{}]*:where\(article, li,/,
      `${path}: that rule is scoped away from the essay, which is why РЕД.108 is needed`);
  }

  // The label rule from РЕД.103 stays as it is. Resetting `break-after` on the
  // source label also closes the cut, but it would undo a shipped guarantee;
  // the cells are the additive fix.
  assert.ok(!/break-after:\s*auto/.test(inner), `${path}: РЕД.103's label rule is not undone`);

  // Paper tail, and the sheet is imported exactly once.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const imports = [...layout.matchAll(/import "\.\.\/styles\/([^"]+)";/g)].map((m) => m[1]);
  const mine = imports.indexOf("shell/paper-breaks.css");
  assert.ok(mine > 0, `${path}: the sheet is imported`);
  assert.equal(imports.filter((p) => p === "shell/paper-breaks.css").length, 1,
    `${path}: one carrier, so the rules cannot be duplicated`);
  const paperStart = imports.findIndex((p) => /(^|\/)paper(-[a-z-]+)?\.css$/.test(p));
  assert.ok(paperStart >= 0 && mine >= paperStart, `${path}: imported inside the paper tail`);
});

test("print: a paragraph never leaves a two-line widow on the next sheet", () => {
  // РЕД.109. Both paper grammars declare `orphans: 3; widows: 3`. The declaration
  // is in force — computed 3 on 1105 of 1106 blocks — and the sheet still breaks
  // it: 794 paragraphs, 5 crossing a boundary, 3 leaving only TWO lines on the
  // arriving sheet (making-of p15→16, p22→23, p48→49).
  //
  // The cause is arithmetic. All three are FIVE lines; 3 + 3 = 6 > 5, so no legal
  // split exists and the paragraph must move whole. Chromium keeps orphans and
  // breaks anyway. A controlled sweep of 3..8-line paragraphs confirms it:
  // 4→3|1, 5→3|2, 6→3|3, 7→3|4. Six and up are honoured exactly.
  //
  // After: 5 crossing → 0, 3 violations → 0, one sheet of cost (161 → 162).
  const path = "src/styles/shell/paper-breaks.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const at = code.indexOf("@media print {");
  assert.ok(at > 0, `${path}: the sheet owns a paper block`);
  const inner = code.slice(at + "@media print {".length);

  // Split a selector list on TOP-LEVEL commas only. `:where(p, li, dd, …)` has
  // commas of its own; a naive split cuts it into fragments and a guard written
  // against the fragments silently matches nothing. A mutant that extended the
  // rule to the whole promise set survived the first version of this guard for
  // exactly that reason.
  const splitSelectors = (list: string) => {
    const out: string[] = [];
    let depth = 0, cur = "";
    for (const ch of list) {
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  };
  const rules = [...inner.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .map((m) => ({ sels: splitSelectors(m[1]), body: m[2] }));
  const bodiesOf = (selector: string) => {
    const hits = rules.filter((r) => r.sels.includes(selector)).map((r) => r.body);
    assert.ok(hits.length > 0, `${path}: missing rule for ${selector}`);
    return hits.join("\n");
  };

  const para = bodiesOf("html body .appShell p");
  assert.match(para, /(?:^|[\s;{])break-inside:\s*avoid/,
    `${path}: a paragraph is one unit on paper — the orphans/widows promise is unsatisfiable below six lines`);
  assert.match(para, /page-break-inside:\s*avoid/, `${path}: the legacy property is kept`);

  // The two rejected carriers. Raising the promise leaves the same three
  // violations and makes MORE paragraphs unsatisfiable; lowering it to 2/2
  // reports 8 violations against the published 3-line standard, which is
  // weakening a guarantee to pass a test. Neither may come back.
  assert.ok(!/(?:^|[\s;{])(orphans|widows)\s*:\s*[0-9]/.test(inner),
    `${path}: the fix is not a different number — 4/4 keeps the defects and 2/2 abandons the promise`);

  // Scope is `p` alone. Extending the rule to the whole promise set also clears
  // the violations but moves a table row and reprints the table header on the
  // next sheet: added ink, and the line sequence changes on truman.
  for (const sel of ["html body .appShell :where(p, li, dd, td, th, figcaption)",
                     "html body .appShell td", "html body .appShell th",
                     "html body .appShell li", "html body .appShell dd"]) {
    for (const r of rules.filter((r) => r.sels.includes(sel))) {
      assert.ok(!/break-inside:\s*avoid/.test(r.body),
        `${path}: «${sel}» must not carry the paragraph rule — it reprints table headers`);
    }
  }
  // And no rule may reach a table cell through a list that merely contains it.
  for (const r of rules) {
    if (!/break-inside:\s*avoid/.test(r.body)) continue;
    for (const s of r.sels) {
      assert.ok(!/\b(td|th)\b/.test(s),
        `${path}: «${s}» reaches a table cell — the paragraph rule must not reprint table headers`);
    }
  }

  // A paragraph is kept whole, not resized or hidden to make it fit.
  assert.ok(!/(?:^|[\s;{])(display|height|font-size|overflow|contain|float|position)\s*:/.test(para),
    `${path}: the paragraph keeps its layout and its measure`);
  assert.ok(!/!important/.test(para), `${path}: the cascade is not resolved by force`);

  // The promise itself must survive in both grammars: this sheet makes it
  // achievable, it does not replace it.
  const reading = "src/styles/article/reading.css";
  if (existsSync(reading)) {
    const text = readFileSync(reading, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.match(text, /\.articleShell :where\(p, li, dd, td, th, figcaption\)\s*\{[^}]*orphans:\s*3[^}]*widows:\s*3/,
      `${reading}: the essay keeps its three-line promise`);
  }
  const paperPath = "src/styles/shell/paper.css";
  if (existsSync(paperPath)) {
    const text = readFileSync(paperPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.match(text, /:where\(p, li, dd, td, th\)\s*\{[^}]*orphans:\s*3[^}]*widows:\s*3/,
      `${paperPath}: the shell keeps its three-line promise`);
  }
});

test("a checksum prints every character it owes, on paper and on screen", () => {
  // РЕД.110. The edition record carries a SHA-256 — 64 hex characters, no space,
  // no hyphen, no break opportunity. It exists to be compared character by
  // character against a file on disk. Measured on A4, printBackground:false, the
  // Truman source locator printed 58 of 64 characters; the tail `B3B575` appeared
  // nowhere on that sheet, and the line's ink ended at 553.98pt against a measure
  // edge of 553.4pt.
  //
  // A guard already existed and is why this survived: responsive.css granted
  // `overflow-wrap:anywhere` to both cells, but inside `@media (max-width:720px)`.
  // Marker rules printed on the sheet prove A4 evaluates media queries at the
  // FULL page width (794px) while the content box is 680px. Paper therefore gets
  // the wide-screen cascade in a narrow box — a combination no viewport
  // reproduces, which is why every earlier probe reported a clean sheet.
  //
  // The grant must be UNCONDITIONAL. This guard reads the declaration, not a
  // rendered page, so it holds on any machine.
  const path = "src/styles/modules/provenance.css";
  const source = readFileSync(path, "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "");

  // Collect every rule with the media context it sits in, so a grant that only
  // exists inside a breakpoint cannot satisfy this guard.
  const rules: { sels: string[]; body: string; media: string }[] = [];
  const walk = (text: string, media: string) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf("{", i);
      if (open < 0) break;
      const head = text.slice(i, open).trim();
      let depth = 1, j = open + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth++;
        else if (text[j] === "}") depth--;
        j++;
      }
      const body = text.slice(open + 1, j - 1);
      if (/^@media/.test(head)) walk(body, `${media}${head} `);
      else if (/^@/.test(head)) walk(body, media);
      else if (head) {
        rules.push({ sels: head.split(",").map((s) => s.trim()).filter(Boolean), body, media: media.trim() });
      }
      i = j;
    }
  };
  walk(code, "");

  // Both cells that carry the edition string must break a long token at any width.
  for (const selector of [".filmSourceList li > div", ".filmMethodMeta > div"]) {
    const grants = rules.filter((r) =>
      r.sels.includes(selector) && /(?:^|[\s;{])overflow-wrap:\s*anywhere/.test(r.body));
    assert.ok(grants.length > 0,
      `${path}: «${selector}» must let an unbreakable token wrap — a clipped checksum cannot be verified`);
    assert.ok(grants.some((r) => r.media === ""),
      `${path}: «${selector}» wraps only inside «${grants.map((r) => r.media).join(" / ")}». ` +
      `A4 evaluates media queries at 794px, so a max-width:720px grant is inert on paper`);
  }

  // The token must be wrapped, not hidden, shrunk or scrolled out of reach.
  // Scope this to the GRANTING rules: the cells' own layout rule legitimately
  // declares `display:flex`, and a guard that banned `display` on every rule
  // touching these selectors would fail on the authored layout, not on the fix.
  const granting = rules.filter((r) =>
    r.sels.some((s) => /^\.film(SourceList li|MethodMeta) > div$/.test(s)) &&
    /(?:^|[\s;{])overflow-wrap:/.test(r.body));
  assert.ok(granting.length > 0, `${path}: the wrap grant is missing`);
  for (const r of granting) {
    assert.ok(!/(?:^|[\s;{])(display|visibility|content-visibility|font-size|text-overflow|white-space)\s*:/.test(r.body),
      `${path}: «${r.sels.join(", ")}» keeps its text visible and at its authored size`);
    assert.ok(!/!important/.test(r.body), `${path}: the cascade is not resolved by force`);
    // `word-break:break-all` would break EVERY word in the cell, including
    // ordinary Russian prose. `anywhere` breaks only a token that would overflow.
    assert.ok(!/word-break:\s*break-all/.test(r.body),
      `${path}: the cell holds prose too — break-all would shatter ordinary words`);
  }

  // The breakpoint-scoped grants may stay (they are harmless), but they must not
  // be the ONLY grant. Assert the responsive sheet still scopes its own copy to
  // the breakpoint, so nobody "fixes" this by widening that query to 794px and
  // silently changing every other narrow-screen rule in the file.
  // The owner must actually be loaded, and AFTER responsive.css so the
  // unconditional grant is not shadowed by the breakpoint-scoped copy.
  const entry = "src/styles/film-modules.css";
  const imports = readFileSync(entry, "utf8");
  const own = imports.indexOf('./modules/provenance.css');
  const resp = imports.indexOf('./modules/responsive.css');
  assert.ok(own > 0, `${entry}: the provenance owner must be imported`);
  assert.ok(resp > 0 && own > resp,
    `${entry}: provenance.css must follow responsive.css so the unconditional grant wins`);

  const responsive = "src/styles/modules/responsive.css";
  if (existsSync(responsive)) {
    const text = readFileSync(responsive, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const wide = [...text.matchAll(/@media[^{]*\{/g)].map((m) => m[0]);
    assert.ok(wide.every((q) => !/max-width:\s*(7[3-9][0-9]|8[0-9][0-9])px/.test(q)),
      `${responsive}: the paper fix belongs in the unconditional grant, not in a widened breakpoint`);
  }
});

test("a source list that hides every source prints no separator", () => {
  // РЕД.111. The sources-method projection fails closed on purpose: titles,
  // locators and even URLs can disclose a twist, so at a low spoiler level it
  // can filter out every source (film-module-projection.ts, case "sources-method").
  // The view rendered <ol className="filmSourceList"> unconditionally, and that
  // list owns `border-top:1px solid` plus `margin:clamp(2rem,5vw,4rem) 0 0`.
  // With zero items it therefore painted a full-width rule over an empty box.
  //
  // Measured at the default level NONE: fast/pilot/second each drew a 680px rule
  // on paper and a 746.36px rule on screen with 0 items under it. On A4 the rule
  // was the last ink on a trailing sheet that carried 85 characters — fast p20
  // and second p4 filled 4.9% of the measure. 12 of 20 route x level cases
  // dangled. An empty <ol> is also a list landmark with no list items for AT.
  //
  // The fix is the convention the rest of this file already follows
  // (`anchors.length === 0`, `pressureAssessments.length > 0`): render the
  // collection only when it has members. Guard the conditional itself, not a
  // CSS patch — hiding the rule with `:empty{display:none}` would leave the
  // empty landmark in the accessibility tree and the margin in the flow.
  const viewPath = "src/components/film-modules/module-components.tsx";
  const view = readFileSync(viewPath, "utf8");

  const start = view.indexOf("export function SourcesMethodModuleView");
  assert.ok(start > 0, `${viewPath}: SourcesMethodModuleView must exist`);
  const next = view.indexOf("\nexport function ", start + 1);
  const body = view.slice(start, next > 0 ? next : undefined);

  const olAt = body.indexOf('<ol className="filmSourceList">');
  assert.ok(olAt > 0, `${viewPath}: the source list must still be an ordered list`);

  // The guard must dominate the <ol>, and must test the same collection the
  // list maps over. A length check on some other array would pass a naive
  // "is there a .length nearby" assertion while leaving the defect alive.
  const before = body.slice(0, olAt);
  const guard = /\{\s*module\.sources\.length\s*>\s*0\s*\?\s*\(\s*$/;
  assert.match(before, guard,
    `${viewPath}: the source list must be rendered only when module.sources.length > 0`);

  // The ternary must close with a null branch, not an empty fragment that
  // would still mount a wrapper.
  const after = body.slice(olAt);
  const closeAt = after.indexOf("</ol>");
  assert.ok(closeAt > 0, `${viewPath}: the source list must be closed`);
  assert.match(after.slice(closeAt), /^<\/ol>\s*\)\s*:\s*null\s*\}/,
    `${viewPath}: the empty branch must render null`);

  // The list must still map the very collection that was tested.
  const inner = after.slice(0, closeAt);
  assert.match(inner, /module\.sources\.map\(/,
    `${viewPath}: the list must map module.sources`);

  // The separator stays on the list, so a populated list is unchanged. This is
  // what makes the fix a render condition and not a restyle.
  const stylesPath = "src/styles/modules/analysis.css";
  const styles = readFileSync(stylesPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = styles.match(/\.filmSourceList\s*\{[^}]*\}/);
  assert.ok(rule, `${stylesPath}: .filmSourceList must keep its own rule`);
  assert.match(rule[0], /border-top:\s*1px solid/,
    `${stylesPath}: a populated source list keeps its separator`);
  assert.ok(!/\.filmSourceList:empty/.test(styles),
    `${stylesPath}: do not paper over an empty list with :empty — remove it at the owner`);
});

test("the living frame fills its track instead of inventing a width from its height floor", () => {
  // РЕД.112. `.frame` pairs `aspect-ratio` with a definite `min-height`. With
  // `width:auto` the ratio is free to transfer that height back into the WIDTH
  // once the track is too narrow to reach the height at the ratio:
  //   below 720px: 390px * 4/3   = 520px
  //   above 720px: 310px * 2.39  = 740.9px
  // The frame then overflows its own section — measured 232px at a 320px
  // viewport — and `.appShell{overflow:clip}` cuts it with no scrollbar, so
  // document.scrollWidth equals clientWidth and every page-level spill check
  // reports clean. Measured character loss against the viewport edge:
  //   320px  caption lost "hority" (…AUTHORITY)
  //   360px  caption lost "ty"
  //   721px  caption lost "rity", meta line lost "TION"
  //   740px  caption lost "y",    meta line lost "N"
  // 721px is a breakpoint cliff: at 720 the frame fits exactly (675.2 in 675.2),
  // at 721 it jumps to 740.9 inside 677.8.
  //
  // home/hero.css already documents this exact mechanism and its cure for
  // .livingFrame. The lab's own frame was missed. The invariant is the one the
  // hero states: a frame that keeps a height floor must declare a definite
  // inline size, so the ratio can only ever derive the height.
  const path = "src/components/labs/living-frame-lab.module.css";
  const raw = readFileSync(path, "utf8");
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");

  // Every rule whose selector is exactly `.frame` (the base and any media
  // override), collected with its body. A selector list or a descendant
  // selector is not the frame itself.
  const rules = [];
  for (const m of css.matchAll(/(^|[}\s,])\.frame\s*\{([^}]*)\}/g)) {
    rules.push(m[2]);
  }
  assert.ok(rules.length > 0, `${path}: the .frame rule must exist`);

  const base = rules.find((body) => /aspect-ratio:\s*2\.39\s*\/\s*1/.test(body));
  assert.ok(base, `${path}: the base .frame rule keeps the owner's 2.39:1 crop`);

  // The definite inline size must be on the base rule, so every breakpoint
  // override inherits it. Putting width:100% only inside the narrow media query
  // would leave the 721-787px band transferring.
  assert.match(base, /(?:^|[;\s])width:\s*100%/,
    `${path}: .frame must pin its used width to the track (width:100%)`);
  assert.match(base, /(?:^|[;\s])min-width:\s*0/,
    `${path}: .frame must not carry an auto minimum that reopens the transfer`);

  // The height floor is deliberate art direction and must survive; the fix is
  // not "delete min-height".
  assert.match(base, /min-height:\s*310px/,
    `${path}: the base height floor is preserved`);
  const narrow = rules.find((body) => /aspect-ratio:\s*4\s*\/\s*3/.test(body));
  assert.ok(narrow, `${path}: the narrow crop override must still exist`);
  assert.match(narrow, /min-height:\s*390px/,
    `${path}: the narrow height floor is preserved`);

  // No .frame rule may reintroduce an auto inline size, which would hand the
  // ratio back the freedom to set the width.
  for (const body of rules) {
    assert.ok(!/(?:^|[;\s])(?:width|inline-size):\s*auto/.test(body),
      `${path}: .frame must never return to width:auto — the ratio would set the width again`);
    assert.ok(!/(?:^|[;\s])(?:max-width|inline-size):\s*none/.test(body),
      `${path}: .frame must not be left unbounded`);
  }

  // The sibling that established the convention must still honour it, so the
  // two frames cannot drift apart.
  const heroPath = "src/styles/home/hero.css";
  const hero = readFileSync(heroPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const heroRule = hero.match(/\.livingFrame\s*\{[^}]*\}/);
  assert.ok(heroRule, `${heroPath}: .livingFrame must exist`);
  assert.match(heroRule[0], /(?:^|[;\s{])width:\s*100%/,
    `${heroPath}: the shared cinematic frame keeps the same pinned width`);
});

test("the six-lenses diagram scales its height floor with the type it carries", () => {
  // РЕД.113. A box that clips its overflow must not hold an absolute height
  // floor while the type inside it is in rem. Text-only zoom (WCAG 1.4.4) then
  // grows the label and leaves the box behind, and `overflow:hidden` cuts the
  // tail with no scrollbar. `.annotation` is absolutely positioned at a
  // percentage `top`, so it can never push the frame taller.
  //
  // Measured on the running build, per character, against BOTH padding edges:
  // 6 lens tabs x 11 widths x 5 zoom levels = 330 cases, 87 losing text, 3622
  // characters, every one inside 681-1080px and at zoom 1.5 or above. At
  // 768/z2 the CHOICE annotation lost "continued concealment."; at z3 the
  // frame needed 768px and was held at 560px.
  //
  // The cure is a floor in the same unit as the type, chosen to be exactly the
  // shipped pixel value at the 16px root, so nothing moves until the reader
  // enlarges the text. Verified: all 66 zoom-1 cases identical in min-height
  // AND used height, and 87 -> 0 losing cases after the change.
  //
  // The sibling .coverReelLink belongs to the same disease class (21/90 cases,
  // 505 chars, from zoom 1.25) but is NOT fixed here: the guard "cover reel
  // never pairs an aspect ratio with a px height floor" bans any numeric height
  // beside its aspect-ratio, and that guard is not weakened to accommodate this
  // wave. It is recorded for the integrator instead.
  const ROOT = 16;
  const remOf = (body: string) => {
    const m = body.match(/(?:^|[;\s])min-height:\s*([0-9.]+)rem/);
    return m ? Number(m[1]) : null;
  };
  const rulesOf = (css: string, selector: string) => {
    const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return [...css.matchAll(new RegExp(`(^|[}\\s,])${esc}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[2]);
  };

  const sixPath = "src/components/labs/six-lenses-lab.module.css";
  const six = readFileSync(sixPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const sixRules = rulesOf(six, ".frame");
  assert.ok(sixRules.length >= 3, `${sixPath}: the base .frame and its breakpoint overrides must exist`);

  const sixBase = sixRules.find((b) => /overflow:\s*hidden/.test(b) && /isolation:\s*isolate/.test(b));
  assert.ok(sixBase, `${sixPath}: the clipping .frame rule must still be identifiable`);
  const baseRem = remOf(sixBase);
  assert.equal(baseRem, 38.75,
    `${sixPath}: the base floor must stay in rem so it scales with the annotation type`);
  assert.equal(baseRem! * ROOT, 620,
    `${sixPath}: the rem floor must still equal the owner's 620px at the shipped root`);

  const otherFloors = sixRules.map(remOf).filter((v) => v !== null && v !== baseRem);
  assert.ok(otherFloors.includes(35),
    `${sixPath}: the <=1080px override keeps a rem floor too`);
  assert.equal(35 * ROOT, 560,
    `${sixPath}: the <=1080px rem floor must still equal 560px at the shipped root`);

  // The <=680px breakpoint is exempt ONLY because it hides the annotation text
  // outright. Tie the exemption to that fact: if the text ever comes back at
  // that width, the px floor becomes a defect again and this must fail.
  const phone = six.match(/@media\s*\(max-width:\s*680px\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(phone, `${sixPath}: the <=680px block must exist`);
  const phoneHidesText = rulesOf(phone![1], ".annotation > div")
    .some((b) => /display:\s*none/.test(b));
  if (/min-height:\s*470px/.test(phone![1])) {
    assert.ok(phoneHidesText,
      `${sixPath}: a px floor at <=680px is only safe while .annotation > div stays display:none`);
  }

  // No .frame rule may reintroduce an absolute floor other than that one.
  for (const body of sixRules) {
    if (/min-height:\s*[0-9.]+px/.test(body) && !/min-height:\s*0/.test(body)) {
      assert.ok(/min-height:\s*470px/.test(body),
        `${sixPath}: only the text-free phone breakpoint may keep a px height floor`);
    }
  }

  // The annotations must stay absolutely positioned, which is the reason the
  // floor cannot be left absolute: they never contribute to the frame height.
  const ann = rulesOf(six, ".annotation");
  assert.ok(ann.some((b) => /position:\s*absolute/.test(b)),
    `${sixPath}: the annotation overlay is still out of flow, so the floor must scale`);
});

test("a lab intro grid takes its track from the container, not from the longest word", () => {
  // РЕД.114. `.intro` is a single-column grid, so its implicit column is `auto`.
  // A grid item's automatic minimum size is its min-content contribution, and
  // for the H1 that is its longest unbreakable word. The track therefore cannot
  // shrink below that word, and the container's own definite width
  // (`min(100%, var(--container-max))`) is ignored. Every item overflows right;
  // `.appShell{overflow:clip}` cuts it, so scrollWidth == clientWidth and every
  // page-level spill check reports clean.
  //
  // Text-only zoom (WCAG 1.4.4) squeezes from both sides: the word grows with the
  // root font size while the container SHRINKS, because --gutter is
  // `clamp(1rem, 5vw, 1.4rem)` and its rem floor grows too. Observatory at 320px:
  //   zoom 1     track 288.0 in 288  -> fits
  //   zoom 1.25  track 331.9 in 280  -> 11 characters cut
  //   zoom 2     track 523.8 in 256  -> 88
  //   zoom 3     track 790.8 in 224  -> 154
  // Measured across all six labs, 8 widths x 6 zooms = 288 cases: 69 lost text,
  // 3545 characters. After pinning the track: 0 and 0, with all 48 zoom-1 cases
  // identical in both track and intro width.
  //
  // This is the grid analogue of РЕД.112: there an aspect-ratio transferred a
  // height floor into the width, here an auto track transfers a word's
  // min-content into the track. Both are cured by removing the auto minimum.
  const dir = "src/components/labs";
  const modules = readdirSync(dir).filter((f) => f.endsWith(".module.css"));
  const withIntro: string[] = [];

  for (const file of modules) {
    const path = `${dir}/${file}`;
    const css = readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = [...css.matchAll(/(^|[}\s,])\.intro\s*\{([^}]*)\}/g)].map((m) => m[2]);
    if (rules.length === 0) continue;
    withIntro.push(file);

    const grid = rules.find((b) => /display:\s*(inline-)?grid/.test(b));
    assert.ok(grid, `${path}: .intro is a grid; the track rule must be on that same rule`);

    // The track must be pinned to the container. `1fr` alone is NOT enough:
    // a bare 1fr still has an automatic minimum of min-content.
    const track = grid!.match(/grid-template-columns:\s*([^;]+)/);
    assert.ok(track, `${path}: .intro must declare grid-template-columns explicitly`);
    assert.match(track![1], /minmax\(\s*0\s*,\s*1fr\s*\)/,
      `${path}: the track must be minmax(0, 1fr) — a bare 1fr keeps the min-content floor`);
    assert.ok(!/grid-template-columns:\s*auto/.test(grid!),
      `${path}: .intro must never return to an auto track`);

    // Pinning the track stops the grid widening; a single word longer than the
    // track still has to break, or it overflows the item instead.
    assert.match(grid!, /overflow-wrap:\s*(break-word|anywhere)/,
      `${path}: an over-long word must be allowed to break inside the pinned track`);

    // The container must keep a definite inline size, or there is nothing for
    // the track to be pinned to.
    const widthRule = rules.find((b) => /width:\s*min\(/.test(b)) ??
      [...css.matchAll(/(^|[}\s,])\.intro\s*,[\s\S]{0,120}?\{([^}]*)\}/g)]
        .map((m) => m[2]).find((b) => /width:\s*min\(/.test(b));
    assert.ok(widthRule, `${path}: .intro must keep width: min(100%, var(--container-max))`);

    // nowrap on the heading would defeat both declarations.
    const h1 = [...css.matchAll(/(^|[}\s,])\.intro h1\s*\{([^}]*)\}/g)].map((m) => m[2]);
    for (const b of h1) {
      assert.ok(!/white-space:\s*nowrap/.test(b),
        `${path}: the intro heading must stay wrappable`);
    }
  }

  // Every lab that has an intro is covered, and the family cannot silently
  // shrink: a new lab module with an unpinned .intro fails above, and removing
  // the rule from an existing one fails here.
  assert.ok(withIntro.length >= 6,
    `${dir}: expected the six lab intros to be governed, found ${withIntro.length}: ${withIntro.join(", ")}`);
});

test("residual article and lab grids pin collapsed tracks and keep their text wrappable", () => {
  // РЕД.115/W43. The last whole-page census found the same automatic minimum
  // outside the lab intros: article owners and lab grids that collapse to a
  // single column. `1fr` retains that automatic minimum, so the track can grow
  // to a long token and `.appShell{overflow:clip}` hides the overhang without
  // increasing page scrollWidth. Guard each owner rule where it is defined.
  const rules = (source: string, selector: string) => {
    const css = source.replace(/\/\*[\s\S]*?\*\//g, "");
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return [...css.matchAll(new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^}]*)\\}`, "g"))]
      .map((match) => match[1]);
  };
  const assertPinned = (file: string, selector: string) => {
    const css = readStylesheet(file);
    const bodies = rules(css, selector);
    assert.ok(bodies.length, `${file}: ${selector} must keep an owner rule`);
    assert.ok(
      bodies.some((body) => /grid-template-columns:\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*;/.test(body)),
      `${file}: ${selector} must pin its single column to minmax(0, 1fr), not 1fr`,
    );
    assert.ok(
      !bodies.some((body) => /grid-template-columns:\s*1fr\s*;/.test(body)),
      `${file}: ${selector} must not restore a bare 1fr track`,
    );
    assert.ok(
      bodies.some((body) => /overflow-wrap:\s*(break-word|anywhere)/.test(body)),
      `${file}: ${selector} must let an overlong token wrap inside the pinned track`,
    );
  };

  for (const [file, selector] of [
    ["src/styles/article/body.css", ".articleHeader"],
    ["src/styles/article/entry.css", ".articleEntryLink"],
    ["src/styles/modules/analysis.css", ".relationshipDimensions"],
    ["src/styles/modules/evidence.css", ".evidenceMapMeta"],
    ["src/styles/spoilers.css", ".spoilerHeading"],
    ["src/styles/modules/responsive.css", ".filmOutlineSection"],
    ["src/styles/methodology.css", ".methodologyEvidence"],
    ["src/styles/methodology.css", ".methodologyBiblicalQuestions"],
  ] as const) {
    assertPinned(file, selector);
  }

  const moral = readStylesheet("src/components/labs/moral-lens-lab.module.css");
  const targetRules = rules(moral, ".target");
  assert.ok(
    targetRules.some((body) => /overflow-wrap:\s*anywhere/.test(body)),
    "moral-lens target cards must break long labels when the viewport is extremely narrow",
  );
  const targetChildren = rules(moral, ".target > *");
  assert.ok(targetChildren.some((body) => /overflow-wrap:\s*anywhere/.test(body)),
    "moral-lens target grid items must let long text wrap inside their automatic minimum");

  const labDir = "src/components/labs";
  const modules = readdirSync(labDir).filter((file) => file.endsWith(".module.css"));
  const carriers = { ruleGrid: 0, targetGrid: 0, detailGrid: 0, assessmentGrid: 0 };
  for (const file of modules) {
    const path = `${labDir}/${file}`;
    const css = readStylesheet(path);
    for (const key of Object.keys(carriers) as (keyof typeof carriers)[]) {
      const selector = `.${key}`;
      if (!rules(css, selector).length) continue;
      assertPinned(path, selector);
      carriers[key] += 1;
    }
  }
  assert.ok(carriers.ruleGrid >= 5, `all lab rule grids must be covered: ${carriers.ruleGrid}`);
  assert.ok(carriers.targetGrid >= 1, "the moral-lens target grid must be covered");
  assert.ok(carriers.detailGrid >= 1, "the observatory detail grid must be covered");
  assert.ok(carriers.assessmentGrid >= 1, "the narrative assessment grid must be covered");
  const narrativePath = `${labDir}/narrative-permission-lab.module.css`;
  assertPinned(narrativePath, ".stateGroups");
  assertPinned(narrativePath, ".signalGrid");
});
