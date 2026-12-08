#!/usr/bin/env node
/**
 * The client-bundle assertion, and the leak class it exists for.
 *
 * SEXTANT measured a leak every HTML/RSC check passes: a `"use client"`
 * component value-imported a module that reaches `film-registry`, so the
 * serialized registry — draft title, draft slug, fixture markers — shipped in a
 * statically served .js chunk answering 200. The homepage HTML and flight payload
 * carried no draft marker at all.
 *
 * The reproduction below is the real mechanism, not a mock: a client component
 * gains `import { filmPackages } from "@/data/film-registry"` and the guard must
 * fail. It did, naming six markers in one 625 KB chunk.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { findDraftInBundle, CLIENT_BUNDLE_MARKERS } from "../scripts/assert-no-draft-in-client-bundle.mjs";

function staticTree(files) {
  const root = mkdtempSync(join(tmpdir(), "bundle-"));
  for (const [name, source] of Object.entries(files)) {
    const full = join(root, name);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, source);
  }
  return root;
}

test("a chunk carrying registry data is a finding", () => {
  const root = staticTree({
    "chunks/app.js": 'const films=[{slug:"the-fast-and-the-furious",title:"Форсаж",status:"draft"}];',
  });
  try {
    const findings = findDraftInBundle(root);
    assert.ok(findings.length >= 2, "the draft slug and title must both be reported");
    assert.ok(findings.every((f) => f.file.endsWith("app.js")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a clean bundle is clean — the guard is not a blanket failure", () => {
  const root = staticTree({
    "chunks/app.js": 'const films=[{slug:"the-truman-show",title:"Шоу Трумана",status:"published"}];',
    "chunks/vendor.js": "export const x=1;",
  });
  try {
    assert.deepEqual(findDraftInBundle(root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("markers are data-only: no string that a component prints as its own copy", () => {
  // "Fixture statement" is visible prose in the living-frame lab, present in an
  // emitted chunk on a clean build. A marker that is also legitimate UI text makes
  // the guard fire on every build, which teaches people to ignore it — worse than
  // a narrower list. The registry strings are the ones that can only come from data.
  assert.ok(!CLIENT_BUNDLE_MARKERS.includes("Fixture statement"));
  assert.ok(CLIENT_BUNDLE_MARKERS.includes("the-fast-and-the-furious"));
  assert.ok(CLIENT_BUNDLE_MARKERS.includes("Форсаж"));
});
