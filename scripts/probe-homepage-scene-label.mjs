#!/usr/bin/env node
/**
 * Probe: does the homepage scene example obey a scene's *label* level?
 *
 * A scene carries two independent spoiler facts. `spoilerLevel` says where the
 * unit sits in the film; `labelSpoilerLevel` says what the name gives away.
 * Anything that prints a scene name must ask the second question. This probe
 * answers it for `projectHomepage`, which builds its own read model outside the
 * article projection and therefore does not inherit the article's gating.
 *
 * Usage:
 *   node scripts/probe-homepage-scene-label.mjs <path-to-checkout>
 *
 * The target checkout is not modified except for a temporary build directory
 * under the system temp folder. Two facts are printed:
 *
 *   1. fixture — a package whose first eligible scene carries a gated label
 *      (`spoilerLevel: "NONE"`, `labelSpoilerLevel: "MAJOR"`). If `sceneLabel`
 *      comes back as the gated name, the projection reads the scene level where
 *      the label level is the answer.
 *   2. live — the canonical Truman package in that checkout: which scenes are
 *      even eligible to become the homepage example, and what the winner's name
 *      would give away. This is what separates a live leak from a latent one.
 *
 * Exit code is 0 in every case that produces an answer; 1 only when the probe
 * itself cannot run. This is an instrument, not a gate.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";

const target = resolve(process.argv[2] ?? ".");
const tsc = resolve(target, "node_modules", "@typescript", "native", "bin", "tsc");
const buildDir = mkdtempSync(join(tmpdir(), "probe-homepage-label-"));

function build() {
  const result = spawnSync(
    process.execPath,
    [tsc, "-p", join(target, "tsconfig.tests.json"), "--outDir", buildDir],
    { cwd: target, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`tsc exited ${result.status}`);
}

const LENS_KEYS = ["story", "people", "relationships", "ideas", "moral-world", "craft"];

/** Same filter `projectSceneExample` applies when choosing its scene. */
function eligibleScenes(filmPackage) {
  return (filmPackage.scenes ?? []).filter((scene) => {
    const noneLenses = new Set(
      (scene.lensReadings ?? [])
        .filter((reading) => reading.spoilerLevel === "NONE")
        .map((reading) => reading.lens),
    );
    const allowed = scene.spoilerLevel === "NONE";
    return allowed && [...noneLenses].filter((lens) => LENS_KEYS.includes(lens)).length === LENS_KEYS.length;
  });
}

function fixture() {
  const lensReadings = (tag) =>
    LENS_KEYS.map((lens) => ({
      lens,
      text: `reading ${tag}`,
      spoilerLevel: "NONE",
      support: { evidenceIds: [`ev-${tag}`] },
    }));
  return {
    schemaVersion: 1,
    film: {
      slug: "probe-homepage-label",
      title: "Probe",
      year: 2026,
      director: "fixture",
      runtime: "1 min",
      genre: ["Drama"],
      premise: "fixture",
      thesisQuestion: "fixture",
      status: "published",
    },
    modules: [
      {
        id: "story",
        kind: "story",
        heading: "Story",
        spoilerLevel: "NONE",
        summary: "s",
        beats: [{ id: "beat", label: "Premise", summary: "b", spoilerLevel: "NONE" }],
      },
      {
        id: "characters",
        kind: "characters",
        heading: "Characters",
        spoilerLevel: "NONE",
        characters: [{ id: "c", name: "C", wants: "w", fears: "f", contradiction: "x" }],
      },
    ],
    scenes: [
      {
        // First in array order *and* first by sequenceIndex, with a full set of
        // NONE lenses: this is the scene `projectSceneExample` picks.
        id: "gated",
        sequenceIndex: 1,
        shortLabel: "Память об отце",
        summary: "s",
        startTimestampSeconds: 0,
        endTimestampSeconds: 10,
        spoilerLevel: "NONE",
        labelSpoilerLevel: "MAJOR",
        verificationState: "VERIFIED",
        lensReadings: lensReadings("gated"),
      },
      {
        id: "plain",
        sequenceIndex: 2,
        shortLabel: "День 10 909",
        summary: "s",
        startTimestampSeconds: 20,
        endTimestampSeconds: 30,
        spoilerLevel: "NONE",
        verificationState: "VERIFIED",
        lensReadings: lensReadings("plain"),
      },
    ],
    evidence: [
      { id: "ev-gated", sceneId: "gated", label: "e", spoilerLevel: "NONE" },
      { id: "ev-plain", sceneId: "plain", label: "e", spoilerLevel: "NONE" },
    ],
  };
}

async function main() {
  build();
  const load = (relative) => import(pathToFileURL(join(buildDir, relative)).href);
  const { projectHomepage } = await load("src/lib/homepage-projection.js");

  // 1. Fixture: a gated label on an otherwise NONE-eligible scene.
  const home = projectHomepage(fixture());
  const example = home.sceneExample;
  const leaked = example?.sceneLabel === "Память об отце";
  console.log("fixture:");
  console.log(`  picked          ${example ? example.sceneId : "(nothing)"}`);
  console.log(`  printed label   ${example ? JSON.stringify(example.sceneLabel) : "—"}`);
  console.log(`  gated name out  ${leaked ? "YES — the label level was not consulted" : "no"}`);

  // 2. Live: the canonical package in this checkout.
  let live = null;
  try {
    const { theTrumanShowCanonicalPackage: pkg } = await load(
      "src/data/films/the-truman-show-canonical.js",
    );
    const eligible = eligibleScenes(pkg);
    const winner = projectHomepage(pkg).sceneExample;
    const winnerScene = (pkg.scenes ?? []).find((scene) => scene.id === winner?.sceneId);
    live = {
      eligible: eligible.map((scene) => ({
        id: scene.id,
        label: scene.shortLabel,
        labelLevel: scene.labelSpoilerLevel ?? scene.spoilerLevel,
        gated: Boolean(scene.labelSpoilerLevel) && scene.labelSpoilerLevel !== "NONE",
      })),
      winner: winner && winner.sceneId,
      winnerLabel: winner && winner.sceneLabel,
      winnerLabelLevel: winnerScene?.labelSpoilerLevel ?? winnerScene?.spoilerLevel,
    };
  } catch (error) {
    console.log(`live: unavailable (${error.message})`);
  }

  if (live) {
    console.log("live:");
    console.log(`  eligible scenes ${live.eligible.length}`);
    for (const scene of live.eligible) {
      console.log(`    ${scene.id} ${JSON.stringify(scene.label)} labelLevel=${scene.labelLevel}${scene.gated ? " (gated)" : ""}`);
    }
    console.log(`  homepage picks  ${live.winner ?? "(nothing)"} → ${JSON.stringify(live.winnerLabel)} labelLevel=${live.winnerLabelLevel}`);
    const liveLeak = live.eligible.some((scene) => scene.gated);
    console.log(`  leak status     ${liveLeak ? "LIVE — an eligible scene carries a gated label" : "latent — no eligible scene carries a gated label today"}`);
  }

  return leaked;
}

main()
  .then((leaked) => {
    rmSync(buildDir, { recursive: true, force: true });
    console.log(`\nresult: ${leaked ? "projection prints a gated scene name" : "projection withheld or avoided the gated name"}`);
  })
  .catch((error) => {
    rmSync(buildDir, { recursive: true, force: true });
    console.error(error);
    process.exit(1);
  });
