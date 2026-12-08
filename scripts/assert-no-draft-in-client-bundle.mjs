#!/usr/bin/env node
/**
 * Build-time assertion: draft and fixture content must not reach the client
 * bundle.
 *
 * Why this exists
 * ---------------
 * SEXTANT measured a leak that every HTML/RSC check passes: a `"use client"`
 * component imported a value from a module that pulls in `film-registry`, so the
 * serialized registry — draft title, draft slug, fixture markers — shipped in a
 * statically served .js chunk that answered 200. The homepage HTML and flight
 * payload carried no draft marker at all.
 *
 * Checking the rendered bytes cannot see this, because the leak is not in the
 * rendered bytes. Only the emitted static JS can answer "did the client receive
 * what the server withheld".
 *
 * Scope: `_next/static/**` after a build. Marker list is the same one the
 * preview-gate audit uses, so a new fixture is caught here by being named there.
 *
 * Usage: node scripts/assert-no-draft-in-client-bundle.mjs [.next]
 * Exit 0 = clean, 1 = at least one chunk carries a marker.
 */

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

/** Same markers as the preview runtime-gate audit. */
export const CLIENT_BUNDLE_MARKERS = [
  // Only strings that can arrive from the registry, never from a component's own
  // copy. A marker that also exists as visible prose in some component (e.g. the
  // illustrative caption in the living-frame lab) would fire on every build and
  // teach people to ignore the check — which is worse than a narrower list.
  "the-fast-and-the-furious",
  "second-fixture",
  "pilot-film",
  "Форсаж",
  "The Fast and the Furious",
  "Доминик Торетто",
  "Структурный стенд",
];

function jsFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) jsFiles(full, out);
    else if (name.endsWith(".js")) out.push(full);
  }
  return out;
}

export function findDraftInBundle(staticDir) {
  const findings = [];
  if (!existsSync(staticDir)) return findings;
  for (const file of jsFiles(staticDir)) {
    const source = readFileSync(file, "utf8");
    for (const marker of CLIENT_BUNDLE_MARKERS) {
      if (source.includes(marker)) {
        findings.push({ file, marker, bytes: source.length });
      }
    }
  }
  return findings;
}

const invokedDirectly = process.argv[1]?.endsWith("assert-no-draft-in-client-bundle.mjs");
if (invokedDirectly) {
  const nextDir = process.argv[2] ?? ".next";
  const findings = findDraftInBundle(join(nextDir, "static"));
  if (findings.length === 0) {
    console.log("client-bundle draft assertion: PASS — no draft or fixture marker in static JS");
  } else {
    for (const { file, marker, bytes } of findings) {
      console.error(
        `client-bundle draft assertion: ${file} (${bytes} bytes) carries ${JSON.stringify(marker)}.\n` +
          `  A client component is importing a module that reaches the film registry.\n` +
          `  HTML/RSC checks cannot see this: the leak is in the bytes the browser fetches.\n` +
          `  Pass the selected entry as a prop or a type-only import instead.`,
      );
    }
    process.exitCode = 1;
  }
}
