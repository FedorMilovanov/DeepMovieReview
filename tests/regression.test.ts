import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArticleTable } from "../src/components/film-article/article-table";
import { ArticleCorrectionTable } from "../src/components/film-article/article-correction-table";
import { ArticleView } from "../src/components/film-article/article-view";
import { ReadingOutline } from "../src/components/film-article/reading-outline";
import { getArticleMeasurementBundle } from "../src/data/article-measurements";
import { ProductionDossierView } from "../src/components/film-article/production-view";
import { GET as getFilmStill } from "../src/app/film-stills/[file]/route";
import { EvidenceBasisLine } from "../src/components/evidence-basis";
import { FilmEvidenceMap } from "../src/components/film-modules/evidence-map";
import {
  CharactersModuleView,
  CraftModuleView,
  RelationshipModuleView,
  SourcesMethodModuleView,
} from "../src/components/film-modules/module-components";
import { filmPackages, requireFilmPackageBySlug } from "../src/data/film-registry";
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
import { existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { projectFilmComparison, projectFilmModule, projectFilmModules } from "../src/lib/film-module-projection";
import { buildEvidenceLensPayload, collectArticleStills } from "../src/lib/evidence-lens";
import { filmStillsServable, publishedFilmStillsEnabled } from "../src/data/site-config";
import { trumanArticleStills } from "../src/data/films/the-truman-show-stills";
import { getFilmHomeAsset } from "../src/data/film-home-assets";
import { projectHomepage } from "../src/lib/homepage-projection";
import { validateFilmPackage } from "../src/lib/film-package-integrity";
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
import { formatTimecode } from "../src/lib/timecode";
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
import { SPOILER_LEVELS, canRevealSpoiler, filterBySpoilerLevel, parseSpoilerLevel, withSpoilerQuery, type SpoilerLevel } from "../src/lib/spoilers";
import { filterFilmIndex, filmIndexStatusLabel } from "../src/lib/film-index";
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
    readFileSync("src/app/films/[slug]/article/page.tsx", "utf8"),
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

test("an indexable build refuses to guess its own public origin", () => {
  // The localhost fallback is correct for a developer machine, where indexing is
  // off. With indexing on it would publish canonical URLs, sitemap entries and
  // share cards pointing at a laptop, so that one combination must fail closed.
  assert.throws(
    () => resolveSiteOrigin(undefined, undefined, { DMR_SITE_INDEXING_ENABLED: "true" }),
    /no public origin is configured/,
  );
  assert.throws(
    () => resolveSiteOrigin(undefined, undefined, { DMR_SITE_INDEXING_ENABLED: "true", DMR_SITE_URL: "   " }),
    /no public origin is configured/,
  );
  // Every honest way of naming the origin still works.
  assert.equal(
    resolveSiteOrigin(undefined, undefined, { DMR_SITE_INDEXING_ENABLED: "true", DMR_SITE_URL: "https://public.example/x" }),
    "https://public.example",
  );
  assert.equal(
    resolveSiteOrigin(undefined, undefined, { DMR_SITE_INDEXING_ENABLED: "true", VERCEL_PROJECT_PRODUCTION_URL: "public.vercel.app" }),
    "https://public.vercel.app",
  );
  // A preview deployment stays closed and still resolves, so local work and
  // preview builds are not broken by the new guard.
  assert.equal(
    resolveSiteOrigin(undefined, undefined, { VERCEL_ENV: "preview", DMR_SITE_INDEXING_ENABLED: "true", VERCEL_URL: "p.vercel.app" }),
    "https://p.vercel.app",
  );
  assert.equal(resolveSiteOrigin(undefined, undefined, {}), "http://localhost:3000");
});

test("a noindex route may only follow links when the build itself is public", () => {
  // Auxiliary research surfaces (labs, session, study, dive, spoiler projections)
  // are noindex by design. `follow` is the half that leaks: on a closed build it
  // invites a crawler to walk from a preview host into the rest of the site.
  // One rule for all of them, so a new route cannot invent its own policy.
  const offenders: string[] = [];
  const pages = globSync("src/app/**/*.tsx");
  assert.ok(pages.length > 0, "the walk actually finds route files");
  for (const page of pages) {
    const source = readFileSync(page, "utf8");
    // Every robots object that turns indexing off, however it is written.
    for (const match of source.matchAll(/\{[^{}]*index:\s*false[^{}]*\}/g)) {
      const object = match[0];
      const follow = /follow:\s*([^,}]+)/.exec(object);
      if (!follow) continue;
      const value = follow[1].trim();
      if (value === "false") continue;
      if (value.includes("siteIndexingEnabled()")) continue;
      offenders.push(`${page}: follow: ${value}`);
    }
  }
  assert.deepEqual(offenders, []);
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

// Paths a document names *because* they are missing or stale in another branch.
// Declared here, with the reason, so a new broken reference still fails. Each
// entry expires by itself: once the path exists, or the citation is gone, the
// leftover declaration is a failure too. Nothing is silently skipped.
const documentedAbsentPaths = new Map<string, string>();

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
  const citedAbsent = new Set<string>();

  for (const markdownFile of markdownFiles) {
    const markdown = readFileSync(markdownFile, "utf8");

    for (const match of markdown.matchAll(concreteRepoPath)) {
      const reference = match[1];
      if (!reference) continue;
      // A glob is a pattern, not a concrete path. It must still match something:
      // an empty glob is a broken reference just like a missing file.
      if (reference.includes("*")) {
        if (globSync(reference).length === 0) missing.push(markdownFile + ": " + reference);
        continue;
      }
      if (existsSync(reference)) continue;
      if (documentedAbsentPaths.has(reference)) {
        citedAbsent.add(reference);
        continue;
      }
      missing.push(markdownFile + ": " + reference);
    }
  }

  // A declaration that no longer describes reality must be removed, not kept.
  for (const [path] of documentedAbsentPaths) {
    if (existsSync(path)) missing.push("stale absent-path declaration, the file now exists: " + path);
    else if (!citedAbsent.has(path)) missing.push("stale absent-path declaration, no document cites it: " + path);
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
  assert.equal(articlePage.openGraph.url, "/films/the-truman-show/article");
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
  const audited = ["claim-niccol-direct","claim-robin-williams","claim-hopper-cast","claim-hopper-one-day","claim-harris-hunchback","claim-cgi-upper-floors","claim-dallwitz-hired","claim-glass-cameo","claim-bafta-wins","claim-weir-irony","claim-day-count"];
  for (const id of audited) {
    const claim = dossier.claims.find((item) => item.id === id);
    assert.ok(claim, "retained claim " + id);
    assert.equal(claim.status, "CONFIRMED");
    assert.ok(claim.sourceIds.some((sourceId) => {
      const source = map.get(sourceId);
      return source && source.tier !== "TERTIARY" && !/(^|\.)wikipedia\.org$/u.test(new URL(source.url).hostname);
    }), id + " must have independently credible support");
  }
  const hopper = dossier.claims.find((claim) => claim.id === "claim-hopper-one-day");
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
  assert.match(lastParagraph.text, /следующий раздел/);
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

/**
 * Collect string and template literals, skipping comments.
 *
 * A regex for "..." pairs quotes left to right, so a quotation mark inside a
 * comment shifts every later pairing and real prose gets skipped: the first
 * version of this gate reported 0 SHA-256 hits in a file that contained three.
 * A gate that silently under-reports is worse than a loud one.
 */
function stringLiterals(source: string): string[] {
  const out: string[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (char === "/" && next === "/") {
      const end = source.indexOf("\n", index);
      index = end === -1 ? source.length : end + 1;
      continue;
    }
    if (char === "/" && next === "*") {
      const end = source.indexOf("*/", index + 2);
      index = end === -1 ? source.length : end + 2;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      let cursor = index + 1;
      let value = "";
      while (cursor < source.length) {
        if (source[cursor] === "\\") {
          value += source[cursor + 1] ?? "";
          cursor += 2;
          continue;
        }
        if (source[cursor] === char) break;
        value += source[cursor];
        cursor += 1;
      }
      out.push(value);
      index = cursor + 1;
      continue;
    }
    index += 1;
  }
  return out;
}

/**
 * Source with comments removed, string literals kept verbatim.
 *
 * JSX text is not a string literal, so a literal-only walk misses a reader-visible
 * caption written directly between tags — the homepage carried "залоченное издание"
 * that way and the first prose gate never saw it. Comments are removed so an
 * explanatory note about a banned word is not itself a defect.
 */
function withoutComments(source: string): string {
  let out = "";
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (char === "/" && next === "/") {
      const end = source.indexOf("\n", index);
      index = end === -1 ? source.length : end + 1;
      out += "\n";
      continue;
    }
    if (char === "/" && next === "*") {
      const end = source.indexOf("*/", index + 2);
      index = end === -1 ? source.length : end + 2;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      let cursor = index + 1;
      out += char;
      while (cursor < source.length) {
        if (source[cursor] === "\\") {
          out += source.slice(cursor, cursor + 2);
          cursor += 2;
          continue;
        }
        out += source[cursor];
        if (source[cursor] === char) {
          cursor += 1;
          break;
        }
        cursor += 1;
      }
      index = cursor;
      continue;
    }
    out += char;
    index += 1;
  }
  return out;
}

test("reader-facing prose carries no internal process tokens", () => {
  // Two independent editors found the same class on the candidate: a tracker id,
  // a hash algorithm, an editorial status word and a note about how numbers are
  // produced, all inside text a reader reads. The registry is where method
  // belongs; the article is where the reading belongs. This walks the surfaces a
  // reader actually sees, so a new film package cannot reintroduce the leak.
  const forbidden: Array<[RegExp, string]> = [
    [/задач[аеи]\s*№\s*\d+/i, "a tracker issue number"],
    [/\bSHA-?256\b/i, "a hash algorithm name"],
    [/залоченн/i, "the internal status word instead of «зафиксированное»"],
    [/не набираются руками/i, "a note about how the numbers are produced"],
    [/на делегированных полномочиях/i, "the delegation behind the byline"],
    // No \b here: it is ASCII-only and never fires before a Cyrillic letter, which
    // silently dropped the breadcrumb from the walk.
    [/Схема\s*\{?\s*(?:filmPackage\.)?schemaVersion/i, "the package schema serial"],
    [/\bMatroska\b|\bDTS-HD\b/i, "container/codec identifiers"],
  ];
  // Prove the literal scanner first. A comment containing quotation marks used to
  // shift every later quote pairing, so the gate reported zero hits in a file that
  // carried three. Under-reporting is the dangerous direction: it looks green.
  const scannerFixture = [
    '// a comment with "quotes" that must not swallow the next literal',
    'const note = "пересчитан по SHA-256 и совпал с реестром издания";',
    '/* another "quoted" comment */ const clean = "обычная читательская фраза без служебных слов";',
  ].join("\n");
  // JSX text is a reader surface as well; a comment about a banned word is not.
  const jsxFixture = [
    '// the crumb once read "залоченное издание" — that wording is banned',
    '<div className="sectionIndex">Разбор · залоченное издание</div>',
    '<div className="sectionIndex">Разбор · издание зафиксировано</div>',
  ].join("\n");
  const jsxText = withoutComments(jsxFixture);
  assert.ok(/залоченн/.test(jsxText), "JSX text is visible to the walk");
  assert.equal((jsxText.match(/залоченн/g) ?? []).length, 1, "the comment about the banned word is not counted");

  const scanned = stringLiterals(scannerFixture).filter((text) => text.length >= 25);
  assert.ok(scanned.some((text) => /SHA-256/.test(text)), "the scanner sees a literal after a quoted comment");
  assert.ok(scanned.some((text) => /обычная читательская фраза/.test(text)), "the scanner sees a literal after a block comment");

  const offenders: string[] = [];
  // Reader-facing data: the article, the dossier and the interactive sessions.
  const surfaces = globSync("src/data/films/*.ts").filter((file) =>
    /-(article|production|kitchen-session|session|scene-studies)\.ts$/.test(file));
  assert.ok(surfaces.length > 0, "the walk finds reader-facing packages");
  for (const file of surfaces) {
    const source = readFileSync(file, "utf8");
    for (const text of stringLiterals(source)) {
      if (text.length < 25) continue;
      for (const [pattern, label] of forbidden) {
        if (pattern.test(text)) offenders.push(`${file}: ${label} — ${text.slice(0, 70)}…`);
      }
    }
  }
  // Routes and components are reader surfaces too, and JSX text is not a string
  // literal: the homepage said "FILM 001 · залоченное издание, черновик" straight
  // between tags, which a literal-only walk cannot see. Comments are stripped, so
  // a note explaining a banned word is not itself a defect.
  const surfacesJsx = [...globSync("src/app/**/*.tsx"), ...globSync("src/components/**/*.tsx")];
  assert.ok(surfacesJsx.length > 0, "the walk finds routes and components");
  for (const file of surfacesJsx) {
    const text = withoutComments(readFileSync(file, "utf8"));
    for (const [pattern, label] of forbidden) {
      const hit = pattern.exec(text);
      if (!hit) continue;
      const at = hit.index ?? 0;
      offenders.push(`${file}: ${label} — ${text.slice(Math.max(0, at - 40), at + 50).replace(/\s+/g, " ")}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test("a claim id that encodes a quantity agrees with its own text", () => {
  // Stable ids own cross-entity references, so an id is read as a fact by everyone
  // who cites it. `claim-hopper-two-days` carried a text about ONE shooting day —
  // the content had been corrected and the id had not, so the ledger kept
  // republishing the refuted number to anyone writing new prose against it.
  // Regex literals, not RegExp-from-string: \w and \b are ASCII-only and never
  // match Cyrillic, and building the pattern from a string doubled the escapes on
  // top of that. Both mistakes made the first version of this gate match nothing.
  const dayCount: Record<string, RegExp> = {
    one: /одн[а-яё]*\s+(?:съёмочн[а-яё]*\s+)?дн/i,
    two: /дв[а-яё]*\s+(?:съёмочн[а-яё]*\s+)?дн/i,
    three: /тр[а-яё]*\s+(?:съёмочн[а-яё]*\s+)?дн/i,
    four: /четыр[а-яё]*\s+(?:съёмочн[а-яё]*\s+)?дн/i,
    five: /пят[а-яё]*\s+(?:съёмочн[а-яё]*\s+)?дн/i,
    six: /шест[а-яё]*\s+(?:съёмочн[а-яё]*\s+)?дн/i,
    seven: /сем[а-яё]*\s+(?:съёмочн[а-яё]*\s+)?дн/i,
    ten: /десят[а-яё]*\s+(?:съёмочн[а-яё]*\s+)?дн/i,
  };
  const scan = (claims: Array<{ id: string; text: string }>): string[] => {
    const found: string[] = [];
    for (const claim of claims) {
      const match = /-([a-z]+)-days?$/.exec(claim.id);
      if (!match || !dayCount[match[1]]) continue;
      if (!dayCount[match[1]].test(claim.text)) {
        found.push(`${claim.id}: id says ${match[1]}, text disagrees — ${claim.text.slice(0, 70)}…`);
      }
    }
    return found;
  };

  assert.equal(
    scan([{ id: "claim-x-two-days", text: "рассказывал об одном съёмочном дне" }]).length,
    1,
    "an id whose number contradicts the text is caught",
  );
  assert.deepEqual(
    scan([
      { id: "claim-x-one-day", text: "рассказывал об одном съёмочном дне" },
      { id: "claim-x-two-days", text: "пересказы называют два дня" },
      { id: "claim-x-cast", text: "без числа в id" },
    ]),
    [],
    "agreeing ids and ids without a number are left alone",
  );

  assert.deepEqual(scan(theTrumanShowProductionDossier.claims ?? []), []);
});

test("an institution named as the authority is a declared source, not a mention inside another one", () => {
  // Film 002 said «по данным NHTSA» while the only declared source carrying that
  // number was an AskMen overview relaying it. researchRole is provenance
  // classification: naming the agency as the data owner upgrades a secondary relay
  // to a primary authority the package never declared.
  const scan = (
    texts: string[],
    sources: Array<{ label?: string; publisher?: string; href?: string; url?: string; locator?: string }>,
  ): string[] => {
    const declared = sources
      .map((source) => `${source.label ?? ""} ${source.publisher ?? ""} ${source.href ?? source.url ?? ""}`)
      .join(" ")
      .toLowerCase();
    const found: string[] = [];
    for (const text of texts) {
      for (const match of text.matchAll(/по данным\s+([A-ZА-Я][A-Za-zА-Яа-яЁё]{2,})/g)) {
        const name = match[1];
        if (declared.includes(name.toLowerCase())) continue;
        const relayed = sources.some((source) => (source.locator ?? "").includes(name));
        found.push(
          `«по данным ${name}» is not a declared source${relayed ? " — it appears only inside another source's locator" : ""}`,
        );
      }
    }
    return found;
  };

  const relay = [{ label: "AskMen — хроника последствий", href: "https://www.askmen.com/x", locator: "NHTSA: не менее 135 погибших" }];
  assert.equal(scan(["по данным NHTSA, погибло 135 человек"], relay).length, 1, "a relayed authority is caught");
  assert.deepEqual(
    scan(["по данным NHTSA, погибло 135 человек"], [{ label: "NHTSA — отчёт", href: "https://www.nhtsa.gov/report" }]),
    [],
    "a declared primary source is left alone",
  );
  assert.deepEqual(scan(["обзор AskMen со ссылкой на NHTSA сообщает"], relay), [], "an honest relay attribution is left alone");

  const offenders: string[] = [];
  for (const pkg of filmPackages) {
    const sources: Array<{ label?: string; publisher?: string; href?: string; url?: string; locator?: string }> = [];
    const texts: string[] = [];
    for (const filmModule of pkg.modules ?? []) {
      const record = filmModule as unknown as Record<string, unknown>;
      for (const source of (record.sources as typeof sources | undefined) ?? []) sources.push(source);
      for (const item of (record.qualifications as string[] | undefined) ?? []) texts.push(item);
      if (typeof record.summary === "string") texts.push(record.summary);
    }
    for (const finding of scan(texts, sources)) offenders.push(`${pkg.film.slug}: ${finding}`);
  }
  assert.deepEqual(offenders, []);
});

test("a claim may not assert what its own cited evidence says it cannot establish", () => {
  // Film 001's evidence record for the kitchen frame states outright that the
  // gesture's intent cannot be determined from stills. Two claims citing that very
  // record asserted it anyway: the moral summary called the tools "a threat", and a
  // character field said they "betray panic". The corrections table in the article
  // already ruled the opposite. A summary is an interpretive claim, so its support
  // has to carry it — this walks the real registry, not the source text.
  const disclaimed = /нельзя определить намерение|не доказывает намерений|нельзя установить|не устанавливают|не устанавливает|не доказывает отсутствие/i;
  const asserts = /угроза|угрожает|выдают панику|намеренно|собирается ударить|заносит для удара/i;

  const scan = (
    evidence: Map<string, string>,
    claims: Array<{ where: string; text: string; ids: readonly string[] }>,
  ): string[] => {
    const found: string[] = [];
    for (const claim of claims) {
      const limits = claim.ids.filter((id) => disclaimed.test(evidence.get(id) ?? ""));
      if (!limits.length || !asserts.test(claim.text)) continue;
      found.push(`${claim.where} cites ${limits.join(",")}: ${claim.text.slice(0, 80)}…`);
    }
    return found;
  };

  // Self-proof: the detector must catch an overreach and must leave alone both a
  // claim that stays inside the limit and one whose evidence carries no limit.
  const fixtureEvidence = new Map([
    ["limited", "Мэрил держит инструменты перед собой. По отдельным кадрам нельзя определить намерение этого жеста."],
    ["plain", "На столе лежит упаковка."],
  ]);
  assert.equal(
    scan(fixtureEvidence, [{ where: "overreach", text: "инструменты — тоже угроза", ids: ["limited"] }]).length,
    1,
    "an assertion beyond a disclaiming record is caught",
  );
  assert.deepEqual(
    scan(fixtureEvidence, [
      { where: "inside", text: "намерение жеста по кадрам не установить", ids: ["limited"] },
      { where: "unlimited", text: "упаковка — угроза", ids: ["plain"] },
    ]),
    [],
    "a claim inside the limit, and one whose evidence sets no limit, are left alone",
  );

  const offenders: string[] = [];
  for (const pkg of filmPackages) {
    const evidence = new Map<string, string>();
    for (const record of pkg.evidence ?? []) evidence.set(record.id, record.observation ?? "");
    const claims: Array<{ where: string; text: string; ids: readonly string[] }> = [];
    for (const filmModule of pkg.modules ?? []) {
      const record = filmModule as unknown as Record<string, unknown>;
      if (typeof record.summary === "string") {
        const support = record.summarySupport as { evidenceIds?: string[] } | undefined;
        claims.push({ where: `${pkg.film.slug} ${filmModule.kind}.summary`, text: record.summary, ids: support?.evidenceIds ?? [] });
      }
      for (const character of (record.characters as Array<Record<string, unknown>> | undefined) ?? []) {
        const support = (character.interpretiveSupport ?? character.profileSupport) as { evidenceIds?: string[] } | undefined;
        for (const field of ["selfDeception", "believes", "contradiction", "arcSummary", "wants", "fears"] as const) {
          const value = character[field];
          if (typeof value !== "string") continue;
          claims.push({
            where: `${pkg.film.slug} ${String(character.id ?? "?")}.${field}`,
            text: value,
            ids: support?.evidenceIds ?? [],
          });
        }
      }
    }
    offenders.push(...scan(evidence, claims));
  }
  assert.deepEqual(offenders, []);
});

test("Scripture is cited for what the cited text actually says", () => {
  // R35. Three defects of one class, all in the biblical surfaces: a crowd was
  // asserted to be one and the same crowd that shouted both «осанна» and
  // «распни» (the Gospels do not report that, and no entry/Passion verse was
  // declared at all); «Бытие 1:3» was quoted inline but never declared; and a
  // purpose — «чтобы очнуться и вернуться» — rested on Иона 1:4, which reports
  // the storm, not its goal. The outcome verses (1:16, 3:10) carry the purpose;
  // the event verse alone does not.
  //
  // Book abbreviations are normalised because the prose writes «Ин 8:31–32»
  // while scriptureRefs writes «Иоанна 8:31–32»: a gate comparing raw strings
  // would report every abbreviation as an undeclared citation.
  const books: Record<string, string> = {
    "бытие": "gen", "быт": "gen",
    "исход": "exod", "исх": "exod",
    "псалом": "ps", "псал": "ps", "пс": "ps",
    "деяния": "acts", "деян": "acts",
    "иоанна": "john", "иоанн": "john", "ин": "john",
    "римлянам": "rom", "рим": "rom",
    "галатам": "gal", "гал": "gal",
    "матфея": "matt", "матфе": "matt", "мф": "matt",
    "марка": "mark", "марк": "mark", "мк": "mark",
    "луки": "luke", "лука": "luke", "лк": "luke",
    "коринфянам": "cor", "кор": "cor",
    "иона": "jonah", "ионы": "jonah", "ион": "jonah",
    "притчи": "prov", "притч": "prov",
    "иаков": "james", "иак": "james",
    "судей": "judg", "суд": "judg",
    "тимофею": "tim", "тим": "tim",
    "ефесянам": "eph", "еф": "eph",
    "второзаконие": "deut", "втор": "deut",
    "евреям": "heb", "евр": "heb",
  };
  const citations = (text: string): string[] => {
    const found: string[] = [];
    for (const match of text.matchAll(/([А-Я][а-яё]+)\s(\d+):(\d+(?:[–-]\d+)?)/g)) {
      const id = books[match[1].toLowerCase()];
      if (id) found.push(`${id} ${match[2]}:${match[3].replace(/-/g, "–")}`);
    }
    return found;
  };

  // A quoted cry needs a verse for that cry, not merely a Gospel reference.
  const cries: Record<string, string[]> = {
    "осанна": ["matt 21:9", "mark 11:9", "john 12:13"],
    "распни": ["luke 23:21", "john 19:15", "matt 27:22"],
  };
  // Verses that report an act without stating its purpose. A purpose claimed
  // from one of these needs a second verse from the same book that carries it.
  const eventOnly = new Set(["jonah 1:4"]);
  const purpose = /с другой целью|чтобы очнуться и вернуться/i;
  // Two crowds, one identity: the wording that asserts what the text leaves open.
  const sameCrowd = /та толпа, что кричала/i;

  type Surface = { where: string; text: string; refs: string[] };
  const scan = (surfaces: Surface[]): string[] => {
    const found: string[] = [];
    for (const surface of surfaces) {
      const declared = new Set(surface.refs.flatMap(citations));
      for (const cite of new Set(citations(surface.text))) {
        if (!declared.has(cite)) found.push(`${surface.where}: inline ${cite} is not declared`);
      }
      for (const [cry, allowed] of Object.entries(cries)) {
        if (!new RegExp(`«${cry}»`, "i").test(surface.text)) continue;
        if (!allowed.some((ref) => declared.has(ref))) {
          found.push(`${surface.where}: «${cry}» is quoted without a verse for it`);
        }
      }
      if (purpose.test(surface.text)) {
        const events = surface.refs.flatMap(citations).filter((cite) => eventOnly.has(cite));
        const eventBooks = new Set(events.map((cite) => cite.split(" ")[0]));
        const carries = surface.refs.flatMap(citations)
          .some((cite) => eventBooks.has(cite.split(" ")[0]) && !eventOnly.has(cite));
        if (events.length && !carries) {
          found.push(`${surface.where}: a purpose rests on ${events.join(",")} alone`);
        }
      }
      if (sameCrowd.test(surface.text)) {
        found.push(`${surface.where}: asserts one crowd shouted both cries`);
      }
    }
    return found;
  };

  // Self-proof, both directions, one fixture per rule. Without this the gate
  // could be green because it matches nothing at all — the R33 §50 failure.
  // One fixture per rule, asserted separately: a single total would let one
  // rule go silent while another double-counted and kept the sum right.
  const rules: Array<[string, Surface, RegExp]> = [
    ["undeclared citation", { where: "undeclared", text: "эхо «да будет свет» (Бытие 1:3)", refs: ["Бытие 1:26–27"] }, /is not declared/],
    ["cry without a verse", { where: "cry", text: "толпа кричала «распни»", refs: ["Иоанна 8:31–32"] }, /without a verse for it/],
    ["purpose on an event verse", { where: "purpose", text: "буря посылается с другой целью", refs: ["Иона 1:4"] }, /purpose rests on/],
    ["one crowd, two cries", { where: "crowd", text: "та толпа, что кричала «распни» и «осанна»", refs: ["Матфея 21:9", "Луки 23:21"] }, /one crowd shouted both/],
  ];
  for (const [name, fixture, expected] of rules) {
    const found = scan([fixture]);
    assert.equal(found.length, 1, `${name}: exactly one finding, got ${found.join(" | ")}`);
    assert.match(found[0], expected, `${name}: the finding names its own rule`);
  }
  assert.deepEqual(
    scan([
      { where: "declared", text: "эхо «да будет свет» (Быт 1:3)", refs: ["Бытие 1:3"] },
      { where: "cry-cited", text: "кричала «распни» (Луки 23:21)", refs: ["Луки 23:21"] },
      { where: "purpose-carried", text: "буря посылается с другой целью", refs: ["Иона 1:4", "Иона 3:10"] },
      { where: "no-purpose", text: "Господь воздвигнул ветер (Иона 1:4)", refs: ["Иона 1:4"] },
      { where: "two-crowds", text: "и те, кто кричал «осанна», и те, кто кричал «распни»", refs: ["Матфея 21:9", "Луки 23:21"] },
    ]),
    [],
    "an abbreviated citation, a cited cry, a carried purpose and two distinct crowds are left alone",
  );

  const surfaces: Surface[] = [];
  for (const pkg of filmPackages) {
    for (const filmModule of pkg.modules ?? []) {
      const record = filmModule as unknown as Record<string, unknown>;
      if (record.kind !== "biblical-synthesis") continue;
      surfaces.push({
        where: `${pkg.film.slug}/${filmModule.id}`,
        text: ["observation", "principle", "application", "qualification"]
          .map((field) => (typeof record[field] === "string" ? (record[field] as string) : ""))
          .join("\n"),
        refs: (record.scriptureRefs as string[] | undefined) ?? [],
      });
    }
    const article = (pkg as unknown as Record<string, unknown>).article as
      | { sections?: Array<{ blocks?: Array<Record<string, unknown>> }> }
      | undefined;
    for (const section of article?.sections ?? []) {
      for (const block of section.blocks ?? []) {
        if (typeof block.text !== "string") continue;
        const refs = (block.scriptureRefs as string[] | undefined) ?? [];
        if (!refs.length) continue;
        surfaces.push({ where: `${pkg.film.slug}/${String(block.id)}`, text: block.text, refs });
      }
    }
  }
  // Coverage must be real: the walk has to reach the surfaces it claims to guard.
  assert.ok(surfaces.length >= 3, `the walk reaches the biblical surfaces: ${surfaces.length}`);
  assert.deepEqual(scan(surfaces), []);
});

test("no surface denies a verification the registry records", () => {
  // Film 001's registry records an independent re-count of the master on
  // 2026-11-04. Three other surfaces still told the reader the file had not been
  // re-checked or was unavailable — each well written, together contradictory.
  // The denial phrases are the defect class, so the walk covers every surface of
  // this package, not just the one an editor happened to quote.
  const denials = [
    /повторно не проверялся/i,
    /в этой проверке недоступен/i,
    /исходный файл здесь повторно не/i,
    /повторно сам мастер мы не проверяли/i,
    /хеш повторно не пересчитан/i,
  ];
  const files = globSync("src/data/films/the-truman-show*.ts");
  assert.ok(files.length >= 3, "the walk covers the article, the card and the dossier");
  const offenders: string[] = [];
  for (const file of files) {
    for (const text of stringLiterals(readFileSync(file, "utf8"))) {
      for (const denial of denials) {
        if (denial.test(text)) offenders.push(`${file}: ${text.slice(0, 90)}…`);
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test("a timecode written next to a measured second count agrees with it", () => {
  // The kitchen session labelled frame 3265.943 s as 53:46, which is the neighbouring
  // plate's time: 3265.943 s is 54:25. A reader who seeks by that label lands on the
  // wrong shot. Arithmetic catches this without anyone re-watching the film.
  const measurementOf = (text: string): number | null => {
    const field = /timecodeSeconds:\s*([0-9]+(?:\.[0-9]+)?)/.exec(text);
    if (field) return Number(field[1]);
    // A plate may carry its measurement as prose ("Отметка 3265 с") instead of a
    // field. That is still a measured second count.
    const prose = /Отметка\s*([0-9]+(?:[.,][0-9]+)?)\s*с/.exec(text);
    return prose ? Number(prose[1].replace(",", ".")) : null;
  };
  const scan = (source: string, file: string): string[] => {
    const found: string[] = [];
    const spans: Array<{ start: number; end: number }> = [];
    const stack: number[] = [];
    for (let index = 0; index < source.length; index += 1) {
      if (source[index] === "{") stack.push(index);
      else if (source[index] === "}" && stack.length) spans.push({ start: stack.pop()!, end: index });
    }
    for (const owner of spans) {
      // This object's own text, with nested objects cut out. A child plate's
      // measurement is not this label's alibi, and a parent session's time is not
      // a cross-reference's verdict — both directions produced false defects.
      const nested = spans.filter((span) => span.start > owner.start && span.end < owner.end);
      let own = source.slice(owner.start, owner.end + 1);
      for (const child of nested.sort((a, b) => b.start - a.start)) {
        own = own.slice(0, child.start - owner.start) + " " + own.slice(child.end - owner.start + 1);
      }
      const seconds = measurementOf(own);
      if (seconds === null) continue;
      for (const label of own.matchAll(/\b(\d{1,3}:\d{2}(?::\d{2})?)\b/g)) {
        // "Марк 10:43–44" is scripture, not a timecode.
        const before = own.slice(Math.max(0, (label.index ?? 0) - 24), label.index ?? 0);
        if (/(?:Марк|Матфе|Мф|Лук[аи]|Лк|Иоанн|Ин|Псал|Пс|Быт|Исх|Ион[аы]|Рим|Кор|Евр)[\s.]*$/i.test(before)) continue;
        const parts = label[1].split(":").map(Number);
        const labelled = parts.length === 3
          ? parts[0] * 3600 + parts[1] * 60 + parts[2]
          : parts[0] * 60 + parts[1];
        // Labels are whole seconds, so allow the truncation, never a minute.
        if (Math.abs(labelled - Math.floor(seconds)) > 1) {
          found.push(`${file}: ${seconds}s, label ${label[1]} points at ${labelled}s`);
        }
      }
    }
    return found;
  };

  // Prove the detector on a fixture first, so a tree without sessions still
  // exercises it instead of passing by having nothing to look at. The fixture
  // reproduces the real defect: a plate whose label was copied from its neighbour.
  const fixture = [
    'const bad = { label: "Кадр 53:46 · инструменты", sourceLine: "Отметка 3265 с по журналу",',
    '  markers: [{ id: "k", x: 50 }] };',
    'const good = { timecodeSeconds: 3226.152, label: "Реклама какао · 53:46" };',
    'const hours = { timecodeSeconds: 2110, label: "Сеанс 00:35:10" };',
    'const crossRef = { timecodeSeconds: 3265.943, next: { text: "кадр 35:10 в первом сеансе" } };',
    'const scripture = { timecodeSeconds: 2110, text: "кто хочет быть первым (Марк 10:43–44)" };',
  ].join("\n");
  const fixtureFindings = scan(fixture, "fixture");
  assert.equal(fixtureFindings.length, 1, "the copied label is caught");
  assert.match(fixtureFindings[0], /3265s, label 53:46/);

  const offenders: string[] = [];
  for (const file of globSync("src/data/films/*.ts")) {
    offenders.push(...scan(readFileSync(file, "utf8"), file));
  }
  assert.deepEqual(offenders, []);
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
        ? "label: filmTitle, href: withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)"
        : "label: filmTitle, href: `/films/${filmSlug}`"),
      `${name} links the film crumb by title; the article preserves its spoiler level`,
    );
  }

  for (const page of ["src/app/films/[slug]/article/page.tsx", "src/app/films/[slug]/making/page.tsx"]) {
    const source = readFileSync(page, "utf8");
    assert.match(
      source,
      /filmTitle=\{filmPackage\.film\.title\}/,
      `${page} passes the film title from the package rather than prose`,
    );
  }
});

test("both article return links use the selected spoiler level; making is separate", () => {
  const source = readFileSync("src/components/film-article/article-view.tsx", "utf8");
  assert.ok(source.includes("label: filmTitle, href: withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)"));
  assert.ok(source.includes("href={withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}>← Разбор фильма"));
  assert.ok(source.includes("href={`/films/${filmSlug}/making`}>Как это снимали"));
  // All five values, existing queries, duplicate spoiler keys and fragments are
  // separately checked above; the real links are also exercised in the browser.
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
  const visible = /className="brandText">([^<]+)</.exec(header)?.[1]?.trim() ?? "";
  assert.ok(visible.length > 0, "the brand has visible text");
  assert.ok(
    label.includes(visible),
    `the brand's accessible name («${label}») must contain its visible text («${visible}»): WCAG 2.5.3`,
  );
  assert.match(
    header,
    /className="brandMark" aria-hidden="true" \/>/,
    "the monogram must be drawn by CSS, not typed into the link's name",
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
  for (const file of ["src/app/page.tsx", "src/components/film-media-frame.tsx"]) {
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
  // The no-script explanation must still be served, but it may not own the
  // reading flow: a paragraph deleted at hydration lifts the table below it.
  assert.match(markup, /Выбор сторон недоступен, пока не загружены скрипты/);
  assert.match(markup, /id="truman-comparison-controls-unavailable" class="visuallyHidden"/);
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
  // The substance is enforced, not the algorithm's name: the reader is told when
  // the file was re-counted, that it was independent, and what selective checks
  // do not replace. The method itself stays in the registry, asserted above, so
  // dropping "SHA-256" from reader prose loses no evidence and no guarantee.
  assert.match(theTrumanShowArticle.closing?.text ?? "", /4 ноября 2026 года.*независимо пересчитан.*полного непрерывного просмотра со звуком это не заменяет/i);
  assert.match(theTrumanShowArticle.closing?.text ?? "", /30 октября 2026 года/);
  assert.doesNotMatch(theTrumanShowArticle.closing?.text ?? "", /исходный файл здесь повторно не проверялся/i);
  // The same fact must not be told two ways on two surfaces. The registry and the
  // closing both record the independent re-count of 2026-11-04; the canonical
  // card's editorial note still said the file "was not re-checked here", so a
  // reader who trusted the card reached the opposite conclusion.
  const canonicalNote = theTrumanShowCanonicalPackage.modules
    .flatMap((module) => ("sources" in module ? module.sources : []))
    .find((source) => source.id === "truman-src-note-research");
  assert.ok(canonicalNote, "the card keeps its editorial note");
  assert.doesNotMatch(canonicalNote?.locator ?? "", /повторно не проверялся|здесь повторно не/i);
  assert.match(canonicalNote?.locator ?? "", /4 ноября 2026 года/);
  assert.doesNotMatch(canonicalNote?.locator ?? "", /\bLOCKED\b|\bSHA-?256\b/);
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
  assert.match(articleLimits.text, /прямо сказано, что он не записан/i);
  assert.match(articleLimits.text, /не заменяет просмотра всей сцены со звуком/i);
  assert.match(theTrumanShowArticle.standfirst, /отмечено, что он не записан/i);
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
  assert.match(cast, /выборочная машинная сверка оригинальной английской дорожки.*повтор близких фраз/);
  assert.match(cast, /не удостоверила голоса.*интонации.*не проверялся/);
  assert.doesNotMatch(cast, /звук и непрерывный монтаж мы не проверяли/);

  const relationship = paragraph("truman-article-bonds-friendship-2");
  assert.match(relationship, /машинное распознавание исходной английской дорожки.*не установило личность говорящего/);
  assert.match(relationship, /не удостоверило интонацию/);
  const duel = blocks.find((item) => item.id === "truman-article-duel-promise");
  assert.ok(duel && duel.kind === "duel");
  assert.match(duel.open, /исходного английского звука.*не удостоверяет.*интонацией/);

  const totals = blocks.find((item) => item.id === "truman-article-craft-totals");
  assert.ok(totals && totals.kind === "measurement");
  assert.match(totals.text, /исходный файл независимо пересчитан.*детектор кадровой разницы заново не запускался/i);
  const craftLimit = paragraph("truman-article-craft-4");
  // The limitation is the requirement, not the algorithm's name: a re-count of the
  // file is not a re-run of the detector. The method itself is asserted in the
  // registry, so reader prose keeps the caveat without the plumbing.
  assert.match(craftLimit, /повторная проверка исходного файла.*не означает повторного запуска самого детектора/);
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

test("entry path keeps its geometry: critical font subsets are self-hosted and preloaded", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const faces = readFileSync("src/styles/fonts.css", "utf8");
  const preloads = readFileSync("src/lib/self-hosted-fonts.ts", "utf8");
  const hrefs = [...faces.matchAll(/src:\s*url\("([^"]+)"\)/g)].map((match) => match[1]);

  // A hashed bundler URL cannot be named in a preload, and without the preload
  // the first paint uses fallback metrics: the article title collapsed 242->145px
  // on swap, CLS 0.0896 at 390. Stable same-origin URLs are the contract.
  assert.ok(hrefs.length >= 12, `only ${hrefs.length} faces declared`);
  for (const href of hrefs) {
    assert.ok(href.startsWith("/fonts/"), `${href} must be same-origin`);
    assert.ok(existsSync(`public${href}`), `${href} is declared but not shipped`);
  }
  for (const href of hrefs.filter((name) => /-(latin|cyrillic)\.woff2$/.test(name))) {
    assert.ok(preloads.includes(`"${href}"`), `${href} must be preloaded`);
  }
  // Real elements in the served head: react-dom's preload() only reached the
  // flight payload on a prerendered route, where the preload scanner never looks.
  assert.match(layout, /<link key=\{href\} rel="preload" as="font" type="font\/woff2" href=\{href\} crossOrigin="anonymous" \/>/);
  assert.match(layout, /fontPreloads\.map/);
  assert.doesNotMatch(layout, /fonts\.googleapis|@import url\(http/);

  // The families and weight ranges the tokens ask for must still be declared.
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  for (const family of ["Inter Variable", "Oswald Variable", "JetBrains Mono Variable"]) {
    assert.ok(tokens.includes(family), `${family} lost from tokens`);
    assert.ok(faces.includes(`font-family: "${family}"`), `${family} lost from faces`);
  }
});

test("no-JS contents stays an open list, and a deep link holds its landing line", () => {
  const outline = renderToStaticMarkup(createElement(ReadingOutline, {
    sections: [{ id: "first", number: 1, heading: "Первый раздел" }, { id: "second", number: 2, heading: "Второй раздел" }],
  }));
  // The fallback stays an open, ordinary list: a reader whose scripts are absent
  // or blocked must see the contents without interacting (reading-quality audit).
  // It is not hidden from the readers who depend on it.
  //
  // Measured correction (OCTANT R34): the handover is 446px, not 412px, and
  // landing after the structure settles does NOT make it harmless. Landing and
  // stability are separate contracts — under CPU throttling the target still
  // settles 194px from the top in every run while CLS reaches 0.2365, because the
  // list is painted and then removed above the reader. Reproduce with
  // `node scripts/reader-handover-audit.mjs`; the fix is an open reader decision.
  // The assertions below are unchanged: they protect the list, not the shift.
  assert.match(outline, /<nav class="sectionShell articleOutline" aria-label="Разделы статьи без JavaScript">/);
  assert.doesNotMatch(outline, /<details/);
  assert.doesNotMatch(outline, /articleOutlineFallback/);

  const outlineCss = readStylesheet("src/styles/article/outline.css");
  // Print keeps the no-JS contents: it is the only outline on that page.
  assert.match(outlineCss, /@media print \{ \.readingOutline \{ display: none; \} \}/);
  assert.doesNotMatch(outlineCss, /articleOutlineFallback/);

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
  assert.match(layout, /<ReaderInitialAnchor \/>/);
});

test("pre-hydration notices never own the reading flow", () => {
  const filter = readFileSync("src/components/film-index-filter.tsx", "utf8");
  const comparison = readFileSync("src/components/film-comparison.tsx", "utf8");

  // A service sentence rendered in the flow and deleted at hydration lifts
  // everything below it: the index list moved 92px, CLS 0.0399 at 390. The
  // explanation must live where it costs no layout, and stay reachable.
  assert.match(filter, /<(?:p|span) id="film-filter-unavailable" className="visuallyHidden">/);
  assert.match(filter, /placeholder=\{hydrated \? "Название, год, статус…" : "Поиск пока недоступен"\}/);
  assert.match(filter, /aria-describedby=\{!hydrated \? "film-filter-unavailable" : undefined\}/);
  assert.match(comparison, /className="visuallyHidden"/);
  assert.match(comparison, /aria-describedby=\{!hydrated \? `\$\{comparison\.id\}-controls-unavailable` : undefined\}/);

  // The visible wording is gone from both, and no orphan class is left behind.
  assert.doesNotMatch(filter + comparison, /доступен после загрузки скриптов|доступна после загрузки скриптов/);
  assert.doesNotMatch(filter + comparison, /comparisonFallback/);
  const comparisonCss = readStylesheet("src/styles/modules/comparison.css");
  assert.doesNotMatch(comparisonCss, /comparisonFallback/);

  // The hidden helper must really be out of the flow, not merely small.
  const primitives = readStylesheet("src/styles/primitives.css");
  assert.match(primitives, /\.visuallyHidden \{[^}]*position: absolute;/);
});

test("art orphan detection sees component references, not only data files", () => {
  const { collectArtReferences, orphanArtFiles } = createRequire(`${process.cwd()}/package.json`)(
    "./scripts/lib/art-references.mjs",
  ) as {
    collectArtReferences: (root: string) => Set<string>;
    orphanArtFiles: (artDir: string, root: string) => string[];
  };
  const root = mkdtempSync(join(tmpdir(), "art-refs-"));
  try {
    mkdirSync(join(root, "src", "data"), { recursive: true });
    mkdirSync(join(root, "src", "components"), { recursive: true });
    mkdirSync(join(root, "public", "art"), { recursive: true });
    writeFileSync(join(root, "src", "data", "registry.ts"), 'export const a = "/art/from-data.jpg";');
    // The three shapes a component actually uses. The old detector walked only
    // src/data/*.ts and called all of them orphans, blocking a candidate over
    // media that the rules forbid deleting.
    writeFileSync(join(root, "src", "components", "header.tsx"),
      'export const H = () => <video poster="/art/from-poster.png" src="/art/from-video.mp4" />;');
    writeFileSync(join(root, "src", "components", "imported.tsx"),
      'import master from "../../public/art/from-import.jpg";\nexport const I = () => <img src={master} />;');
    for (const name of ["from-data.jpg", "from-poster.png", "from-video.mp4", "from-import.jpg", "truly-orphan.webp"]) {
      writeFileSync(join(root, "public", "art", name), "fixture");
    }
    assert.deepEqual([...collectArtReferences(join(root, "src"))].sort(),
      ["from-data.jpg", "from-import.jpg", "from-poster.png", "from-video.mp4"]);
    assert.deepEqual(orphanArtFiles(join(root, "public", "art"), join(root, "src")), ["truly-orphan.webp"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a visual baseline carries authorship and a mismatch names its age", () => {
  const script = readFileSync("scripts/style-fingerprint.mjs", "utf8");
  // A baseline is the owner's sign: it must point at a commit, and a mismatch
  // must not be blamed on the candidate when the sign predates the work.
  assert.match(script, /revision: git\(\["rev-parse", "HEAD"\]\)/);
  assert.match(script, /recordedAt: new Date\(\)\.toISOString\(\)/);
  assert.match(script, /dirty: dirtyTree/);
  assert.match(script, /--allow-dirty/);
  assert.match(script, /git\(\["log", "-1", "--format=%H", "--", BASELINE\]\)/);
  assert.match(script, /rev-list", "--count", `\$\{sha\}\.\.HEAD`/);
  assert.match(script, /расхождение не атрибутируется/);
  // The gate is not weakened: a mismatch still exits non-zero.
  assert.match(script, /process\.exit\(problems\.length === 0 \? 0 : 1\)/);
});

test("telescopic evidence lens payload obeys spoiler boundaries and reverse-indexes claims", () => {
  const film = theTrumanShowCanonicalPackage;
  const visibleNone = film.modules
    .map((filmModule) => projectFilmModule(filmModule, "NONE"))
    .filter((filmModule): filmModule is NonNullable<typeof filmModule> => filmModule !== null);
  const visibleFull = film.modules
    .map((filmModule) => projectFilmModule(filmModule, "FULL"))
    .filter((filmModule): filmModule is NonNullable<typeof filmModule> => filmModule !== null);

  const nonePayload = buildEvidenceLensPayload({
    filmPackage: film,
    visibleModules: visibleNone,
    spoilerLevel: "NONE",
    samePageRegister: true,
  });
  const fullPayload = buildEvidenceLensPayload({
    filmPackage: film,
    visibleModules: visibleFull,
    spoilerLevel: "FULL",
    samePageRegister: false,
  });

  assert.ok(nonePayload.records.length > 0 && nonePayload.records.length < fullPayload.records.length);
  for (const record of nonePayload.records) {
    assert.equal(record.spoilerLevel, "NONE");
  }
  assert.equal(nonePayload.records.some((record) => record.id === "truman-ev-exit"), false);
  assert.equal(nonePayload.scenes.some((scene) => /Край неба/i.test(scene.shortLabel)), false);
  assert.equal(nonePayload.claimsByEvidenceId["truman-ev-exit"], undefined);

  assert.equal(fullPayload.registerBaseHref, "/films/the-truman-show?spoilers=full");
  assert.ok(fullPayload.records.some((record) => record.id === "truman-ev-exit"));
  assert.ok((fullPayload.claimsByEvidenceId["truman-ev-light"]?.length ?? 0) >= 1);
});

test("production sources cabinet renders three collapsed tiers with all source anchors intact", () => {
  const html = renderToStaticMarkup(
    createElement(ProductionDossierView, {
      dossier: theTrumanShowProductionDossier,
      filmSlug: "the-truman-show",
      filmTitle: "Шоу Трумана",
    }),
  );

  const tierTags = [...html.matchAll(/<details id="sources-tier-(primary|secondary|tertiary)" class="productionSourceGroup"([^>]*)>/g)];
  assert.equal(tierTags.length, 3, "all three source tiers render as telescopic details");
  for (const [, tier, attrs] of tierTags) {
    assert.doesNotMatch(attrs ?? "", /\bopen\b/, `${tier} tier starts collapsed at first glance`);
  }

  for (const [index, source] of theTrumanShowProductionDossier.sources.entries()) {
    assert.ok(html.includes(`id="source-${source.id}"`), `missing source anchor ${source.id}`);
    assert.ok(
      html.includes(`<span class="productionSourceNumber">${index + 1}.</span>`),
      `missing numbered heading for source ${index + 1}`,
    );
  }
  assert.match(html, /class="telescopicSearchInput"/);
  assert.match(html, /aria-describedby="/);
});

test("telescopic lens triggers stay distinct from canonical evidence anchors", () => {
  const film = theTrumanShowCanonicalPackage;
  const sceneHtml = renderToStaticMarkup(
    createElement(FilmSceneTable, {
      evidence: film.evidence ?? [],
      scenes: film.scenes ?? [],
      researchDraft: false,
      spoilerLevel: "NONE",
    }),
  );

  assert.match(sceneHtml, /data-evidence-lens="truman-ev-daycount"/);
  const canonicalLinks = sceneHtml.match(/href="#evidence-truman-ev-daycount"/g) ?? [];
  assert.equal(
    canonicalLinks.length,
    1,
    "telescopic button must not duplicate the canonical evidence anchor inside scene supports",
  );
});

test("article lightbox stills strictly obey spoiler projection", () => {
  const noneProjection = projectArticleSections(theTrumanShowArticle, "NONE", { stills: true });
  const fullProjection = projectArticleSections(theTrumanShowArticle, "FULL", { stills: true });
  const noneStills = collectArticleStills(noneProjection.visibleSections, (s) => `${s}s`);
  const fullStills = collectArticleStills(fullProjection.visibleSections, (s) => `${s}s`);

  assert.equal(noneStills.length, 1);
  assert.equal(fullStills.length, 17);
  assert.equal(noneStills.some((still) => /wall|storm|exit/i.test(still.src)), false);
});

test("pre-hydration notices stay visually hidden and evidence claim map starts collapsed", () => {
  const indexFilterSource = readFileSync(
    `${process.cwd()}/src/components/film-index-filter.tsx`,
    "utf8",
  );
  assert.match(indexFilterSource, /<p id="film-filter-unavailable" className="visuallyHidden">/);

  const comparison = projectFilmComparison(theTrumanShowCanonicalPackage.comparison, "FULL");
  assert.ok(comparison);
  const compHtml = renderToStaticMarkup(
    createElement(FilmComparisonView, { comparison, evidence: theTrumanShowCanonicalPackage.evidence ?? [] }),
  );
  assert.match(compHtml, /class="visuallyHidden">Выбор сторон недоступен, пока не загружены скрипты/);
  assert.doesNotMatch(compHtml, /class="comparisonFallback"/);

  const mapHtml = renderToStaticMarkup(
    createElement(FilmEvidenceMap, {
      modules: theTrumanShowCanonicalPackage.modules,
      evidence: theTrumanShowCanonicalPackage.evidence ?? [],
      scenes: theTrumanShowCanonicalPackage.scenes ?? [],
      sources: [],
      researchDraft: false,
      spoilerLevel: "FULL",
    }),
  );
  assert.match(mapHtml, /<details class="evidenceMapDrawer">/);
  assert.doesNotMatch(mapHtml, /<details class="evidenceMapDrawer"[^>]*\bopen\b/);
});

test("geometrically neutral outline handover and frame-locked deep-link anchor", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.ok(layout.includes('document.documentElement.dataset.js="on"'), "layout marks scripting active before paint");
  assert.ok(layout.includes('tagName==="SCRIPT")delete document.documentElement.dataset.js'), "script load failure restores no-JS fallback");
  const timerMatch = layout.match(/setTimeout\([^]*?reading-outline-slot[^]*?,\s*(\d+)\)/);
  assert.ok(timerMatch && Number(timerMatch[1]) >= 3000, "layout script has a >=3s unhydrated-outline backstop");
  assert.equal((layout.match(/<ReaderInitialAnchor \/>/g) ?? []).length, 1);

  const outlineCss = readFileSync("src/styles/article/outline.css", "utf8");
  assert.ok(outlineCss.includes('html[data-js="on"] .articleShell > .articleOutline:has(+ .readingOutline)'), "in-flow outline is suppressed pre-hydration when JS is active");
  assert.doesNotMatch(outlineCss, /articleOutlineFallback/);

  const headerCss = readFileSync("src/styles/shell/header.css", "utf8");
  assert.ok(headerCss.includes('html[data-js="on"] body:has(.articleShell > .readingOutline) .readingOutlineSlot:empty'), "header outline slot reserves trigger dimensions pre-hydration");

  const fontsCss = readFileSync("src/styles/fonts.css", "utf8");
  const tokensCss = readFileSync("src/styles/tokens.css", "utf8");
  for (const fallback of ["Inter Fallback", "Oswald Fallback", "JetBrains Mono Fallback"]) {
    assert.ok(fontsCss.includes(`font-family: "${fallback}"`), `${fallback} missing from fonts.css`);
    assert.ok(tokensCss.includes(`"${fallback}"`), `${fallback} missing from tokens.css`);
  }
  assert.match(fontsCss, /size-adjust:\s*92\.4%/);
  assert.match(fontsCss, /ascent-override:\s*104\.9%/);

  const outlineTsx = readFileSync("src/components/film-article/reading-outline.tsx", "utf8");
  assert.match(
    outlineTsx,
    /event\.relatedTarget instanceof Node && !event\.currentTarget\.contains\(event\.relatedTarget\)/,
  );

  const anchor = readFileSync("src/components/reader-initial-anchor.tsx", "utf8");
  assert.match(anchor, /behavior: "instant"/);
  assert.match(anchor, /HTMLDetailsElement/);
  assert.match(anchor, /scrollPaddingTop/);
  assert.match(anchor, /scrollMarginBlockStart/);
  for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    assert.ok(anchor.includes(`"${event}"`), `${event} must stop the hold`);
  }
  assert.match(anchor, /window\.addEventListener\("hashchange", stop\)/);
  assert.match(anchor, /root\.style\.scrollBehavior = previousBehavior/);
  assert.match(anchor, /document\.fonts\.ready\.then\(start, start\)/);
  assert.equal((anchor.match(/\bland\(\);/g) ?? []).length, 4);
});

test("a module render context without a spoiler level reveals nothing above NONE", () => {
  const views: Record<string, unknown> = {
    characters: CharactersModuleView,
    relationship: RelationshipModuleView,
    craft: CraftModuleView,
  };
  let pairs = 0;
  let rendered = 0;
  let hiddenSeen = 0;
  for (const pkg of filmPackages) {
    const evidenceById = new Map((pkg.evidence ?? []).map((record) => [record.id, record]));
    for (const level of SPOILER_LEVELS) {
      const hidden = (pkg.evidence ?? []).filter((record) => !canRevealSpoiler(level, record.spoilerLevel));
      const visible = projectFilmModules(pkg.modules, level).filter((module) => views[module.kind]);
      if (visible.length === 0) continue;
      pairs += 1;
      rendered += visible.length;
      hiddenSeen += hidden.length;
      for (const context of [
        { evidenceById, spoilerLevel: level, formatTimecode },
        { evidenceById, formatTimecode },
      ]) {
        const html = renderToStaticMarkup(createElement("div", null,
          visible.map((module) => createElement(views[module.kind] as never, { key: module.id, module, context }))));
        for (const record of hidden) {
          assert.equal(html.includes(record.label), false,
            `${pkg.film.slug} ${level} (level ${"spoilerLevel" in context ? "present" : "omitted"}): label of ${record.id} (${record.spoilerLevel}) rendered`);
          assert.equal(html.includes(record.observation), false,
            `${pkg.film.slug} ${level} (level ${"spoilerLevel" in context ? "present" : "omitted"}): observation of ${record.id} (${record.spoilerLevel}) rendered`);
          assert.equal(html.includes(`#evidence-${record.id}`), false,
            `${pkg.film.slug} ${level}: anchor href of hidden ${record.id} rendered`);
        }
      }
    }
  }
  assert.ok(pairs >= 9, `expected at least 9 package×level pairs with a context view, saw ${pairs}`);
  assert.ok(rendered >= 20, `expected at least 20 rendered modules, saw ${rendered}`);
  assert.ok(hiddenSeen > 0, "the fixtures must actually carry records above the boundary");
});

test("article gating hides a suffix because the integrity rule forbids a level drop", () => {
  const base = structuredClone(theTrumanShowArticle);
  assert.deepEqual(validateFilmArticle(base, trumanArticleContext()), []);

  const ranks = SPOILER_LEVELS as readonly string[];
  const monotone = base.sections.every((section, index) =>
    index === 0 || ranks.indexOf(section.spoilerLevel) >= ranks.indexOf(base.sections[index - 1].spoilerLevel));
  assert.ok(monotone, "the shipped article is monotone by spoiler level");

  const dropping = structuredClone(base);
  const first = dropping.sections.findIndex((section) => section.spoilerLevel !== "NONE");
  assert.ok(first > 0, "the fixture has a boundary to break");
  dropping.sections[first - 1].spoilerLevel = dropping.sections[first].spoilerLevel;
  dropping.sections[first].spoilerLevel = "NONE";
  const errors = validateFilmArticle(dropping, trumanArticleContext()).join("\n");
  assert.match(errors, /may not drop below the previous section's/);
  assert.match(errors, /gating hides a suffix/);

  for (const level of SPOILER_LEVELS) {
    const projection = projectArticleSections(base, level);
    const hidden = base.sections.filter((section) => !canRevealSpoiler(level, section.spoilerLevel));
    assert.equal(projection.hiddenSections, hidden.length, `${level}: withheld count`);
    assert.equal(projection.visibleSections.length + projection.hiddenSections, base.sections.length,
      `${level}: visible + withheld covers the article`);
    assert.equal(projection.nextHiddenLevel, hidden[0]?.spoilerLevel, `${level}: offered level`);
  }
});

test("print drops every outline surface, and the two stylesheets agree about it", () => {
  const outline = readStylesheet("src/styles/article/outline.css");
  const reading = readStylesheet("src/styles/article/reading.css");

  const printBlock = (css: string): string => {
    const start = css.indexOf("@media print");
    assert.ok(start >= 0, "a print block exists");
    let depth = 0;
    for (let index = css.indexOf("{", start); index < css.length; index += 1) {
      if (css[index] === "{") depth += 1;
      else if (css[index] === "}") {
        depth -= 1;
        if (depth === 0) return css.slice(start, index + 1);
      }
    }
    throw new Error("unbalanced print block");
  };

  const fixture = printBlock("@media print { .a { display: none; } }\n.b { display: grid; }");
  assert.ok(fixture.includes(".a"), "the block's own rule is inside");
  assert.ok(!fixture.includes(".b"), "rules after the block are outside");

  const readingPrint = printBlock(reading);
  for (const surface of [".articleOutline", ".readingOutline"]) {
    assert.ok(readingPrint.includes(surface), `reading.css hides ${surface} on paper`);
  }
  assert.match(readingPrint, /display: none;/);
  assert.match(printBlock(outline), /\.readingOutline \{ display: none; \}/);
  assert.match(outline, /zero visible outline links on paper/i);
});

test("the PDF inspector's required qualifications exist in the shipped verdict", () => {
  const inspector = readFileSync("scripts/inspect-reading-pdf.py", "utf8");
  const block = /required = \[([\s\S]*?)\]/.exec(inspector);
  assert.ok(block, "the inspector declares a required-qualifications list");
  const required = [...block[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);

  const fixture = /required = \[([\s\S]*?)\]/.exec('required = [\n "a",\n "b",\n]\nx = "not required"');
  assert.deepEqual([...(fixture?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]), ["a", "b"]);

  assert.ok(required.length >= 4, `expected at least 4 required qualifications, found ${required.length}`);
  const synthesis = theTrumanShowCanonicalPackage.modules.find((m) => m.kind === "final-synthesis");
  assert.ok(synthesis && synthesis.kind === "final-synthesis");
  const verdictText = [synthesis.verdict, ...synthesis.qualifications].join(" ");
  for (const item of required) {
    assert.ok(
      verdictText.includes(item),
      `inspect-reading-pdf.py requires "${item.slice(0, 80)}" in a FULL print, which the shipped verdict does not contain`,
    );
  }

  const refuted = "Исходный файл в этой проверке недоступен";
  const code = (source: string): string =>
    source
      .split(/\r?\n/)
      .filter((line) => !line.trimStart().startsWith("#"))
      .join("\n");
  assert.equal(code(`# ${refuted}\nx = 1`).includes(refuted), false, "a comment quoting the claim is allowed");
  assert.equal(code(`required = ["${refuted}"]`).includes(refuted), true, "an executable requirement is still seen");
  assert.equal(verdictText.includes(refuted), false, "the refuted availability claim is back in the verdict");
  assert.equal(code(inspector).includes(refuted), false, "the refuted availability claim is back in the inspector");
});

test("the reader instrument's prose expectations match the shipped article and method text", () => {
  const reader = readFileSync("scripts/reader-regression.mjs", "utf8");
  const closingText = theTrumanShowArticle.closing?.text ?? "";
  assert.ok(closingText.length > 0, "the shipped article has a closing");

  const sourcesMethod = theTrumanShowCanonicalPackage.modules.find((m) => m.kind === "sources-method");
  assert.ok(sourcesMethod && sourcesMethod.kind === "sources-method");
  const methodText = [
    `Методология ${sourcesMethod.methodologyVersion}`,
    `Редакционная ревизия ${sourcesMethod.editorialRevision}`,
    `Издание / статус ${sourcesMethod.analyzedEdition}`,
    `Дата редакционной ревизии ${sourcesMethod.lastReviewedAt ?? "Не опубликовано"}`,
  ].join(" ");

  const patterns = (
    source: string,
    locator = "closing",
    assertion: "match" | "doesNotMatch" = "match",
  ): { source: string; flags: string }[] => {
    const found: { source: string; flags: string }[] = [];
    const marker = `assert.${assertion}(${locator},`;
    let at = source.indexOf(marker);
    while (at !== -1) {
      let index = at + marker.length;
      while (index < source.length && /\s/.test(source[index])) index += 1;
      if (source[index] === "/") {
        index += 1;
        const start = index;
        while (index < source.length) {
          if (source[index] === "\\") index += 2;
          else if (source[index] === "/") break;
          else index += 1;
        }
        const body = source.slice(start, index);
        const flags = /^[a-z]*/.exec(source.slice(index + 1))?.[0] ?? "";
        found.push({ source: body, flags });
      }
      at = source.indexOf(marker, at + marker.length);
    }
    return found;
  };

  const fixture = patterns('assert.match(closing, /a\\/b/i); assert.match(closing, /c/);');
  assert.equal(fixture.length, 2, "both patterns are found");
  assert.equal(fixture[0].source, "a\\/b", "an escaped slash does not end the pattern");
  assert.equal(fixture[0].flags, "i");
  assert.equal(patterns("assert.match(other, /x/);").length, 0, "only the closing locator is read");

  const surfaces: { locator: string; text: string; minPositive: number; minNegative: number }[] = [
    { locator: "closing", text: closingText, minPositive: 3, minNegative: 0 },
    { locator: "method", text: methodText, minPositive: 3, minNegative: 1 },
  ];
  for (const surface of surfaces) {
    const positive = patterns(reader, surface.locator, "match");
    assert.ok(
      positive.length >= surface.minPositive,
      `expected at least ${surface.minPositive} positive ${surface.locator} expectations, found ${positive.length}`,
    );
    for (const check of positive) {
      assert.match(
        surface.text,
        new RegExp(check.source, check.flags),
        `reader-regression.mjs expects /${check.source}/${check.flags} in .${surface.locator}, which the data does not satisfy`,
      );
    }
    const negative = patterns(reader, surface.locator, "doesNotMatch");
    assert.ok(
      negative.length >= surface.minNegative,
      `expected at least ${surface.minNegative} negative ${surface.locator} expectations, found ${negative.length}`,
    );
    for (const check of negative) {
      assert.doesNotMatch(
        surface.text,
        new RegExp(check.source, check.flags),
        `reader-regression.mjs forbids /${check.source}/${check.flags} in .${surface.locator}, which the data contains`,
      );
    }
  }
});

test("ArticleView behavioral evidenceById contract: real spoiler-filtered map renders expected evidence links whereas an empty Map() fails closed (GAUGE §AP.2)", () => {
  const article = theTrumanShowCanonicalPackage.article!;
  const bundle = getArticleMeasurementBundle(theTrumanShowCanonicalPackage.film.slug)!;
  const allEvidence = theTrumanShowCanonicalPackage.evidence ?? [];

  const renderAtLevel = (
    spoilerLevel: SpoilerLevel,
    overrideEvidenceMap?: ReadonlyMap<string, (typeof allEvidence)[number]>,
    evidenceBasePath?: string,
  ) => {
    const projection = projectArticleSections(article, spoilerLevel);
    const evidenceById =
      overrideEvidenceMap ??
      new Map(
        allEvidence
          .filter((record) => canRevealSpoiler(spoilerLevel, record.spoilerLevel))
          .map((record) => [record.id, record] as const),
      );
    return renderToStaticMarkup(
      createElement(ArticleView, {
        article,
        filmSlug: theTrumanShowCanonicalPackage.film.slug,
        filmTitle: theTrumanShowCanonicalPackage.film.title,
        projection,
        spoilerLevel,
        describeMeasurement: bundle.describe,
        evidenceById,
        formatTimecode: bundle.formatTimecode,
        evidenceBasePath,
      }),
    );
  };

  // 1. Positive contract across NONE, MAJOR, FULL:
  const fullHtml = renderAtLevel("FULL");
  const fullEvidenceLinks = fullHtml.match(/#evidence-truman-ev-[a-z0-9-]+/g) ?? [];
  const fullLensChips = fullHtml.match(/data-evidence-lens="truman-ev-[a-z0-9-]+"/g) ?? [];
  assert.ok(
    fullEvidenceLinks.length >= 120,
    `FULL ArticleView must render >= 120 #evidence-truman-ev-* links, got ${fullEvidenceLinks.length}`,
  );
  assert.equal(
    fullLensChips.length,
    fullEvidenceLinks.length,
    "every rendered article evidence citation must have a paired L1/L2 telescopic lens trigger",
  );

  // 2. Negative mutation control (GAUGE §AP.2 Мутация Б — passing an empty Map()):
  const emptyMapHtml = renderAtLevel("FULL", new Map());
  const emptyMapLinks = emptyMapHtml.match(/#evidence-truman-ev-[a-z0-9-]+/g) ?? [];
  const emptyMapSupports = emptyMapHtml.match(/class="articleSupport(?:Single)?"/g) ?? [];
  assert.equal(
    emptyMapLinks.length,
    0,
    "Mutation B control: an empty evidenceById Map() drops all rendered #evidence-truman-ev-* links to 0",
  );
  assert.equal(
    emptyMapSupports.length,
    0,
    "Mutation B control: an empty evidenceById Map() drops all rendered articleSupport panels to 0",
  );

  // 3. Spoiler boundary control at NONE and MAJOR:
  for (const level of ["NONE", "MAJOR"] as const) {
    const html = renderAtLevel(level);
    const links = html.match(/#evidence-truman-ev-[a-z0-9-]+/g) ?? [];
    assert.ok(links.length > 0, `${level} ArticleView must render allowed evidence links`);
    for (const record of allEvidence) {
      if (!canRevealSpoiler(level, record.spoilerLevel)) {
        assert.equal(
          html.includes(`#evidence-${record.id}`),
          false,
          `${level} ArticleView must not render withheld evidence ${record.id} (${record.spoilerLevel})`,
        );
      }
    }
  }

  // 4. Dedicated L3 /evidence base path support (#161 PR B):
  const dedicatedL3Html = renderAtLevel("FULL", undefined, "/films/the-truman-show/evidence");
  assert.ok(
    dedicatedL3Html.includes('/films/the-truman-show/evidence?spoilers=full#evidence-truman-ev-light'),
    "ArticleView with evidenceBasePath='/films/the-truman-show/evidence' must point L3 links to /evidence",
  );
});

test("VerdictCore gates ambient optics WAAPI animation on ExperienceQualityProvider reducedMotion and LITE tier (SEXTANT)", () => {
  const source = readFileSync("src/components/experience/verdict-core.tsx", "utf8");
  assert.match(source, /const \[inViewport,\s*setInViewport\]\s*=\s*useState\(false\)/);
  assert.match(source, /const shouldAnimateOptics\s*=/);
  assert.match(source, /backend !== "unknown"\s*&&\s*tier !== "LITE"\s*&&\s*motionPreference !== "reduced"\s*&&\s*!reducedMotion\s*&&\s*!forcedColors/);
  assert.match(source, /shouldAnimateOptics\s*\?\s*\(\s*<motion\.div/);
  assert.doesNotMatch(
    source,
    /repeat:\s*reducedMotion\s*\?\s*0\s*:\s*Infinity/,
    "VerdictCore must not run a 12s repeat:0 WAAPI transition when reducedMotion is true",
  );
});

test("dedicated L3 /films/[slug]/evidence route ships compact spoiler-projected register, fail-closed non-NONE metadata, filmstrip and complete lens payload (#161 PR A/B/D)", () => {
  const source = readFileSync("src/app/films/[slug]/evidence/page.tsx", "utf8");
  assert.match(source, /export const dynamicParams = false/);
  assert.match(source, /export function generateStaticParams/);
  assert.match(source, /siteIndexingEnabled\(\)/);
  assert.match(source, /const isDefaultProjection = spoilerLevel === "NONE"/);
  assert.match(source, /getVisibleFilmModules\(modules,\s*spoilerLevel\)/);
  assert.match(source, /buildEvidenceLensPayload/);
  assert.match(source, /<EvidenceLensProvider/);
  assert.match(source, /<FilmEvidenceMap/);
  assert.match(source, /<FilmSceneTable/);
  assert.doesNotMatch(
    source,
    /<FilmModuleList/,
    "/films/[slug]/evidence must be a compact scene-grouped register without duplicating the 16 FilmModuleList sections",
  );

  for (const routeFile of [
    "src/app/films/[slug]/page.tsx",
    "src/app/films/[slug]/article/page.tsx",
    "src/app/films/[slug]/evidence/page.tsx",
  ]) {
    const routeSource = readFileSync(routeFile, "utf8");
    assert.match(routeSource, /const isDefaultProjection = spoilerLevel === "NONE"/, `${routeFile} must gate indexable metadata on NONE spoiler projection`);
    assert.match(routeSource, /\(isDefaultProjection \? undefined : \{ index: false, follow: siteIndexingEnabled\(\) \}\)/, `${routeFile} must noindex non-NONE spoiler projections`);
  }

  const providerSource = readFileSync("src/components/telescopic/evidence-lens-provider.tsx", "utf8");
  assert.doesNotMatch(
    providerSource,
    /document\.createElement\("button"\)/,
    "EvidenceLensProvider must use explicit React data-evidence-lens triggers instead of DOM-injecting buttons",
  );

  const filmstripSource = readFileSync("src/components/film-article/article-filmstrip.tsx", "utf8");
  assert.match(filmstripSource, /export function ArticleFilmstrip/);
  assert.match(filmstripSource, /className="articleFilmstrip"/);

  const payloadFull = buildEvidenceLensPayload({
    filmPackage: theTrumanShowCanonicalPackage,
    visibleModules: theTrumanShowCanonicalPackage.modules,
    spoilerLevel: "FULL",
    samePageRegister: false,
    registerRoutePath: "/films/the-truman-show/evidence",
  });
  assert.ok(
    payloadFull.scenes.some((scene) => (scene.lensReadings?.length ?? 0) === 6),
    "buildEvidenceLensPayload must project six-lens scene readings into LensSceneItem",
  );
  assert.ok(
    Object.keys(payloadFull.stillsByEvidenceId ?? {}).length >= 10,
    "buildEvidenceLensPayload must project frame stills by evidenceId",
  );
});




