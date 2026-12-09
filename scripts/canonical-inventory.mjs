/**
 * Reproducible canonical inventory of the validated film registry.
 *
 * Compiles only the test/domain TypeScript graph into an isolated temporary
 * directory (`.inventory-build`), loads `src/data/film-registry.ts` (which
 * executes `assertValidFilmRegistry`), and emits exact runtime counts for every
 * registered film package and global asset registry.
 *
 * Usage:
 *   node scripts/canonical-inventory.mjs
 *   node scripts/canonical-inventory.mjs --json
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const jsonMode = process.argv.includes("--json");
const buildDir = mkdtempSync(join(tmpdir(), "dmr-inventory-"));
const tsc = resolve("node_modules", "@typescript", "native", "bin", "tsc");

function tally(items, keyFn) {
  const counts = {};
  for (const item of items) {
    const key = keyFn(item);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

rmSync(buildDir, { recursive: true, force: true });

try {
  const compile = spawnSync(
    process.execPath,
    [tsc, "-p", "tsconfig.tests.json", "--outDir", buildDir],
    { stdio: jsonMode ? "pipe" : "inherit" },
  );
  if (compile.error) throw compile.error;
  if (compile.status !== 0) {
    if (jsonMode && compile.stderr) process.stderr.write(compile.stderr);
    process.exitCode = compile.status ?? 1;
  } else {
    const require = createRequire(import.meta.url);
    const Module = require("node:module");
    const sourceRoot = resolve(buildDir, "src");
    const originalResolve = Module._resolveFilename;
    Module._resolveFilename = function resolveWithAlias(request, parent, isMain, options) {
      if (typeof request === "string" && request.startsWith("@/")) {
        return originalResolve.call(this, resolve(sourceRoot, request.slice(2)), parent, isMain, options);
      }
      return originalResolve.call(this, request, parent, isMain, options);
    };

    const { filmPackages } = require(resolve(buildDir, "src/data/film-registry.js"));
    const { articleIllustrations } = require(resolve(buildDir, "src/data/film-illustrations.js"));
    const { trumanArticleStills } = require(resolve(buildDir, "src/data/films/the-truman-show-stills.js"));
    const { getProductionDossier } = require(resolve(buildDir, "src/data/films/production-dossiers.js"));
    const {
      trumanMasterHolds,
      trumanMasterSilences,
      trumanMasterWindows,
    } = require(resolve(buildDir, "src/data/films/the-truman-show-master-windows.js"));

    const films = filmPackages.map((pkg) => {
      const scenes = pkg.scenes ?? [];
      const evidence = pkg.evidence ?? [];
      const characters = pkg.modules.find((m) => m.kind === "characters")?.characters ?? [];
      const relationships = pkg.modules.filter((m) => m.kind === "relationship");
      const autopsies = pkg.modules.filter((m) => m.kind === "autopsy");
      const craft = pkg.modules.find((m) => m.kind === "craft");
      const sourcesModule = pkg.modules.find((m) => m.kind === "sources-method");
      const dossier = getProductionDossier(pkg.film.slug);

      const articleBlocks = pkg.article ? pkg.article.sections.flatMap((s) => s.blocks) : [];
      const timelineItems = articleBlocks
        .filter((b) => b.kind === "timeline")
        .flatMap((b) => b.items);

      return {
        slug: pkg.film.slug,
        title: pkg.film.title,
        status: pkg.film.status,
        editionState: pkg.ingest?.edition.state ?? "FIXTURE",
        researchState: pkg.research?.state ?? null,
        scenes: {
          total: scenes.length,
          byVerificationState: tally(scenes, (s) => s.verificationState),
          bySpoilerLevel: tally(scenes, (s) => s.spoilerLevel),
          withLensReadings: scenes
            .filter((s) => (s.lensReadings?.length ?? 0) > 0)
            .map((s) => ({ id: s.id, lenses: s.lensReadings.map((r) => r.lens) })),
        },
        evidence: {
          total: evidence.length,
          bySpoilerLevel: tally(evidence, (e) => e.spoilerLevel),
          byBasisOutcome: tally(evidence, (e) => e.basis?.outcome ?? "none"),
          byBasisMaterial: tally(evidence, (e) => e.basis?.material ?? "none"),
        },
        modules: {
          total: pkg.modules.length,
          uniqueKinds: new Set(pkg.modules.map((m) => m.kind)).size,
          list: pkg.modules.map((m) => ({ id: m.id, kind: m.kind, spoilerLevel: m.spoilerLevel })),
        },
        characters: {
          total: characters.length,
          withIllustrations: characters.filter((c) => Boolean(c.visual)).length,
        },
        relationships: {
          total: relationships.length,
          events: relationships.reduce((sum, r) => sum + r.events.length, 0),
          eventsWithDimensions: relationships.reduce(
            (sum, r) => sum + r.events.filter((e) => (e.dimensions?.length ?? 0) > 0).length,
            0,
          ),
        },
        autopsies: {
          total: autopsies.length,
          anchors: autopsies.reduce((sum, a) => sum + (a.anchors?.length ?? 0), 0),
          anchorsWithPoints: autopsies.reduce(
            (sum, a) => sum + (a.anchors?.filter((anchor) => Boolean(anchor.point)).length ?? 0),
            0,
          ),
        },
        craft: craft
          ? {
              observations: craft.observations.length,
              observationsWithDetail: craft.observations.filter((o) => Boolean(o.detail)).length,
              pressureAssessments: craft.pressureAssessments?.length ?? 0,
            }
          : null,
        sourcesMethodSources: sourcesModule?.sources.length ?? 0,
        comparison: pkg.comparison
          ? {
              id: pkg.comparison.id,
              spoilerLevel: pkg.comparison.spoilerLevel,
              sides: pkg.comparison.sides.length,
              historicalSources: pkg.comparison.sources.length,
            }
          : null,
        article: pkg.article
          ? {
              sections: pkg.article.sections.length,
              blocksTotal: articleBlocks.length,
              blocksByKind: tally(articleBlocks, (b) => b.kind),
              timelineItems: timelineItems.length,
              embeddedStills: timelineItems.filter((item) => Boolean(item.still)).length,
              illustrations: articleBlocks.filter((b) => b.kind === "illustration").length,
            }
          : null,
        investigation: pkg.investigation
          ? {
              id: pkg.investigation.id,
              schemaVersion: pkg.investigation.schemaVersion,
              actsTotal: pkg.investigation.acts.length,
              acts: pkg.investigation.acts.map((act) => ({
                id: act.id,
                slug: act.slug,
                code: act.code,
                spoilerLevel: act.spoilerLevel,
                mechanic: act.mechanic.kind,
                scenes: act.sceneIds.length,
                lensSceneId: act.lensSceneId ?? null,
                evidence: act.evidenceIds.length,
                modules: act.moduleIds?.length ?? 0,
                articleLinks: act.articleLinks?.length ?? 0,
                visuals: act.visualRefs?.length ?? 0,
                productionContext: act.productionContext?.length ?? 0,
                measurements: act.measurementRefs?.length ?? 0,
                hypotheses: act.hypotheses.length,
                counterpoints: act.counterpoints.length,
              })),
            }
          : null,
        productionDossier: dossier
          ? {
              sections: dossier.sections.length,
              sourcesTotal: dossier.sources.length,
              sourcesByTier: tally(dossier.sources, (s) => s.tier),
              claimsTotal: dossier.claims.length,
              claimsByStatus: tally(dossier.claims, (c) => c.status),
            }
          : null,
      };
    });

    const report = {
      films,
      globalAssets: {
        articleIllustrations: articleIllustrations.length,
        trumanArticleStills: Object.keys(trumanArticleStills).length,
        trumanMasterMeasurements: {
          totals: 1,
          windows: trumanMasterWindows.length,
          holds: trumanMasterHolds.length,
          silences: trumanMasterSilences.length,
        },
      },
    };

    if (jsonMode) {
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    } else {
      console.log("DeepMovieReview — Canonical Registry Inventory");
      console.log("==============================================");
      for (const film of report.films) {
        console.log(
          `\n[${film.slug}] status=${film.status} edition=${film.editionState}${film.researchState ? ` research=${film.researchState}` : ""}`,
        );
        console.log(
          `  scenes: ${film.scenes.total} (${JSON.stringify(film.scenes.byVerificationState)}, ${JSON.stringify(film.scenes.bySpoilerLevel)}, lensScenes=${film.scenes.withLensReadings.length})`,
        );
        console.log(
          `  evidence: ${film.evidence.total} (${JSON.stringify(film.evidence.bySpoilerLevel)}, basis=${JSON.stringify(film.evidence.byBasisOutcome)})`,
        );
        console.log(
          `  modules: ${film.modules.total} (${film.modules.uniqueKinds} kinds), characters=${film.characters.total}, relationships=${film.relationships.total} (${film.relationships.events} events / ${film.relationships.eventsWithDimensions} with dimensions), autopsies=${film.autopsies.total} (${film.autopsies.anchors} anchors)`,
        );
        console.log(
          `  sources-method=${film.sourcesMethodSources}, comparison=${film.comparison ? `${film.comparison.id} (${film.comparison.sides} sides, ${film.comparison.historicalSources} sources)` : "none"}`,
        );
        if (film.article) {
          console.log(
            `  article: ${film.article.sections} sections, ${film.article.blocksTotal} blocks, ${film.article.timelineItems} timeline items (${film.article.embeddedStills} stills), ${film.article.illustrations} illustrations`,
          );
        }
        if (film.investigation) {
          console.log(
            `  investigation: ${film.investigation.id} (${film.investigation.actsTotal} act(s): ${film.investigation.acts.map((a) => `${a.code}[${a.spoilerLevel}:${a.mechanic}, ev=${a.evidence}, visuals=${a.visuals}, prod=${a.productionContext}]`).join(", ")})`,
          );
        }
        if (film.productionDossier) {
          console.log(
            `  production dossier: ${film.productionDossier.sections} sections, ${film.productionDossier.sourcesTotal} sources ${JSON.stringify(film.productionDossier.sourcesByTier)}, ${film.productionDossier.claimsTotal} claims ${JSON.stringify(film.productionDossier.claimsByStatus)}`,
          );
        }
      }
      console.log("\nGlobal asset registries:");
      console.log(`  articleIllustrations: ${report.globalAssets.articleIllustrations}`);
      console.log(`  trumanArticleStills: ${report.globalAssets.trumanArticleStills}`);
      console.log(
        `  trumanMasterMeasurements: ${JSON.stringify(report.globalAssets.trumanMasterMeasurements)}`,
      );
    }
  }
} finally {
  rmSync(buildDir, { recursive: true, force: true });
}
