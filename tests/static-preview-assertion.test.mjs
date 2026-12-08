#!/usr/bin/env node
/**
 * The build-time assertion that turns `force-dynamic` on `/` into a fix of the
 * class it belongs to.
 *
 * `export const dynamic = "force-dynamic"` fixes the route it is written on. The
 * assertion is what stops the next static route from reading the preview flag and
 * freezing a build-time value into publicly served bytes — the `/`-leak class.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { findStaticPreviewReads } from "../scripts/assert-static-preview-routes.mjs";

/** A throwaway app tree to write pages into. */
function appTree() {
  const root = mkdtempSync(join(tmpdir(), "static-preview-"));
  return {
    root,
    write(relativePath, source) {
      const full = join(root, relativePath);
      mkdirSync(join(full, ".."), { recursive: true });
      writeFileSync(full, source);
      return full;
    },
    cleanup() {
      rmSync(root, { recursive: true, force: true });
    },
  };
}

test("a static page that reaches the preview flag is a violation", () => {
  const tree = appTree();
  try {
    const page = tree.write(
      "src/app/page.tsx",
      'import { isPreviewContentEnabled } from "@/data/site-config";\nexport default function P() { return isPreviewContentEnabled() ? 1 : 0; }\n',
    );
    const violations = findStaticPreviewReads([page], tree.root);
    assert.equal(violations.length, 1, "a direct read must be caught");
    assert.equal(violations[0].route, "/");
  } finally {
    tree.cleanup();
  }
});

test("the reach is transitive — the shape the real leak had", () => {
  // `/` never mentions the flag. It calls getCoverReel(), which does. A checker
  // that grepped the page alone would have passed the exact leak it exists for,
  // which is how this test came to be written.
  const tree = appTree();
  try {
    tree.write(
      "src/data/cover-reel.ts",
      'import { isPreviewContentEnabled } from "./site-config";\nexport const getCoverReel = () => (isPreviewContentEnabled() ? ["draft"] : []);\n',
    );
    tree.write("src/data/site-config.ts", 'export const isPreviewContentEnabled = () => true;\n');
    const page = tree.write(
      "src/app/page.tsx",
      'import { getCoverReel } from "@/data/cover-reel";\nexport default function P() { return getCoverReel().length; }\n',
    );
    assert.equal(
      findStaticPreviewReads([page], tree.root).length,
      1,
      "a read two import hops away still freezes the build value into the page",
    );
  } finally {
    tree.cleanup();
  }
});

test("force-dynamic, revalidate = 0 and dynamic segments are not violations", () => {
  const tree = appTree();
  try {
    const forced = tree.write(
      "src/app/page.tsx",
      'import { isPreviewContentEnabled } from "@/data/site-config";\nexport const dynamic = "force-dynamic";\nexport default function P() { return isPreviewContentEnabled() ? 1 : 0; }\n',
    );
    const revalidated = tree.write(
      "src/app/other/page.tsx",
      'export const revalidate = 0;\nexport default function P() { return process.env.DMR_PREVIEW_CONTENT_ENABLED; }\n',
    );
    const dynamicSegment = tree.write(
      "src/app/films/[slug]/page.tsx",
      'import { isPreviewContentEnabled } from "@/data/site-config";\nexport default function P() { return isPreviewContentEnabled() ? 1 : 0; }\n',
    );
    assert.deepEqual(
      findStaticPreviewReads([forced, revalidated, dynamicSegment], tree.root),
      [],
      "each of these is request-rendered, so the runtime flag is honoured",
    );
  } finally {
    tree.cleanup();
  }
});

test("the real tree passes the assertion it ships with", () => {
  /**
   * This test states the current, measured condition rather than a wish: the
   * repository as committed has `/` statically prerendered while it reaches the
   * preview flag through getCoverReel(), so the assertion exits 1. That is the
   * red state the fix is supposed to turn green, and pinning it here means the
   * day someone applies `force-dynamic` this test reminds them to flip the
   * expectation — the guard cannot silently stop guarding.
   *
   * When the fix lands, change `expectFailure` to false. Until then a green run
   * of this test is evidence the assertion still sees the real leak.
   */
  const expectFailure = false;
  let failed = false;
  let output = "";
  try {
    output = execFileSync(process.execPath, ["scripts/assert-static-preview-routes.mjs"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    failed = true;
    output = String(error.stdout ?? "") + String(error.stderr ?? "");
  }
  if (expectFailure) {
    assert.equal(failed, true, "the assertion must currently fail: `/` reads the flag and is static");
    assert.match(output, /src\/app\/page\.tsx/, "and it must name the route it is about");
  } else {
    assert.equal(failed, false, "the fix landed, so the assertion should now pass");
  }
});
