/**
 * Builds the probe list the spoiler-leak matrix checks against.
 *
 * Reads the registry itself rather than the rendered page: a probe derived from
 * what is printed can only find what is printed. Every probe is a contiguous
 * slice of a real string that belongs to one module, scene reading, evidence
 * record or article section, tagged with that thing's own spoiler level.
 *
 * Compiles the domain TypeScript graph with the pinned @typescript/native tsc —
 * the same compiler `scripts/run-regression-tests.mjs` and
 * `scripts/canonical-inventory.mjs` use — and loads the emitted registry. An
 * `npx tsx` shortcut would have downloaded a runner that is not in the lockfile
 * from the network in the middle of CI.
 *
 * Usage:
 *   node scripts/spoiler-leak-probes.mjs [slug] > probes.json
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const slug = process.argv[2] ?? "the-truman-show";
const buildDir = mkdtempSync(join(tmpdir(), "dmr-spoiler-probes-"));
const tsc = resolve("node_modules", "@typescript", "native", "bin", "tsc");

/** A distinctive slice long enough that an accidental match is impossible. */
function slice(text, min = 45, max = 70) {
  if (!text) return null;
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length < min) return null;
  return clean.slice(0, Math.min(max, clean.length));
}

rmSync(buildDir, { recursive: true, force: true });

try {
  const compile = spawnSync(process.execPath, [tsc, "-p", "tsconfig.tests.json", "--outDir", buildDir], {
    stdio: "pipe",
  });
  if (compile.error) throw compile.error;
  if (compile.status !== 0) {
    if (compile.stderr) process.stderr.write(compile.stderr);
    process.exit(compile.status ?? 1);
  }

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
  const pkg = filmPackages.find((candidate) => candidate.film.slug === slug);
  if (!pkg) throw new Error(`unknown film slug: ${slug}`);

  const probes = [];

  for (const record of pkg.evidence ?? []) {
    const text = slice(record.observation) ?? slice(record.label);
    if (text) probes.push({ kind: `evidence:${record.id}`, level: record.spoilerLevel, text });
  }

  for (const scene of pkg.scenes ?? []) {
    for (const reading of scene.lensReadings ?? []) {
      const text = slice(reading.claim) ?? slice(reading.observation);
      if (text) {
        probes.push({
          kind: `scene/${scene.id}/${reading.lens}`,
          level: reading.spoilerLevel ?? scene.spoilerLevel,
          text,
        });
      }
    }
  }

  for (const filmModule of pkg.modules) {
    for (const key of ["summary", "claim", "thesis", "verdict", "observation", "editorialJudgment"]) {
      const value = filmModule[key];
      const text = typeof value === "string" ? value : value?.text;
      const prepared = slice(text);
      if (prepared) probes.push({ kind: `module:${filmModule.id}/${key}`, level: filmModule.spoilerLevel, text: prepared });
    }
  }

  for (const section of pkg.article?.sections ?? []) {
    const text = slice(section.body?.[0]?.text) ?? slice(section.paragraphs?.[0]?.text);
    if (text) probes.push({ kind: `article:${section.id}`, level: section.spoilerLevel, text });
  }

  process.stdout.write(JSON.stringify({ slug, probed: probes.length, probes }));
} finally {
  rmSync(buildDir, { recursive: true, force: true });
}
