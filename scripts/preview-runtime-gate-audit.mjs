#!/usr/bin/env node
/**
 * Preview runtime-gate audit: the preview flag is a runtime flag (PR #173 made
 * /films honor it at request time), so a preview-built artifact served with
 * DMR_PREVIEW_CONTENT_ENABLED=false must project no fixture/draft content on
 * any route — including statically prerendered ones, where the build-time flag
 * would otherwise freeze draft rows into the served HTML/RSC payload.
 *
 * Usage:
 *   node scripts/preview-runtime-gate-audit.mjs <base-url> --expect=off
 *   node scripts/preview-runtime-gate-audit.mjs <base-url> --expect=on
 *
 * --expect=off  asserts public serving: every 200 response in the inventory is
 *               free of preview markers, and the film index still shows the
 *               published anchor (so an empty or soft-404 page cannot pass).
 * --expect=on   asserts preview serving: the film index and the Film 002 draft
 *               route visibly carry the draft marker. This is the visibility
 *               positive control — it fails if the audit itself cannot see
 *               draft content, so a green --expect=off is never blind luck.
 *
 * Exit code 0 = all assertions hold; 1 = at least one finding (named per route).
 */

import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

/** Strings that only fixture/draft/preview content may ever print. */
export const PREVIEW_MARKERS = [
  "Форсаж",
  "The Fast and the Furious",
  "the-fast-and-the-furious",
  "Доминик Торетто",
  "Структурный стенд",
  "Pilot Film",
  "Character A",
  "Character B",
  "Fixture statement",
  "исследовательский черновик",
  "second-fixture",
];

/** Present on the public film index only through published content. */
export const PUBLISHED_ANCHOR = "Шоу Трумана";

/**
 * Every surface that the preview gate can hide. A route added together with a
 * new preview-gated dataset belongs here; the audit is inventory-driven.
 */
export const GATED_INVENTORY = [
  "/",
  "/films",
  "/films/pilot-film",
  "/films/second-fixture",
  "/films/the-fast-and-the-furious",
  "/films/pilot-film/making",
  "/films/pilot-film/article",
  "/films/the-fast-and-the-furious/making",
  "/films/the-fast-and-the-furious/article",
];

async function fetchPage(baseUrl, route) {
  const response = await fetch(new URL(route, baseUrl), {
    redirect: "manual",
    headers: { accept: "text/html" },
  });
  const body = await response.text();
  return { status: response.status, body };
}

/**
 * @param {string} baseUrl server under audit
 * @param {"off"|"on"} expect which side of the gate the server must show
 * @returns {Promise<{ok: boolean, findings: string[]}>}
 */
export async function auditPreviewGate(baseUrl, expect) {
  const findings = [];
  const pages = new Map();
  for (const route of GATED_INVENTORY) {
    pages.set(route, await fetchPage(baseUrl, route));
  }

  if (expect === "off") {
    for (const [route, { status, body }] of pages) {
      if (status !== 200) continue;
      for (const marker of PREVIEW_MARKERS) {
        if (body.includes(marker)) {
          findings.push(`${route}: 200 response carries preview marker ${JSON.stringify(marker)}`);
        }
      }
    }
    const index = pages.get("/films");
    if (!index || index.status !== 200 || !index.body.includes(PUBLISHED_ANCHOR)) {
      findings.push(`/films: published anchor ${JSON.stringify(PUBLISHED_ANCHOR)} missing — the audit cannot distinguish a clean index from an empty page`);
    }
    return { ok: findings.length === 0, findings };
  }

  if (expect === "on") {
    const index = pages.get("/films");
    if (!index || index.status !== 200 || !index.body.includes("Форсаж")) {
      findings.push(`/films: preview marker "Форсаж" missing while preview content is expected — the audit would be blind to leaks`);
    }
    const draft = pages.get("/films/the-fast-and-the-furious");
    if (!draft || draft.status !== 200 || !draft.body.includes("Форсаж")) {
      findings.push(`/films/the-fast-and-the-furious: draft route must visibly carry its title while preview content is expected`);
    }
    return { ok: findings.length === 0, findings };
  }

  throw new Error(`unknown --expect value: ${expect}`);
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : "";
if (invokedPath === import.meta.url) {
  const baseUrl = process.argv[2];
  const expectArg = process.argv.find((arg) => arg.startsWith("--expect="));
  const expect = expectArg ? expectArg.slice("--expect=".length) : undefined;
  if (!baseUrl || (expect !== "off" && expect !== "on")) {
    console.error("usage: node scripts/preview-runtime-gate-audit.mjs <base-url> --expect=off|on");
    process.exit(1);
  }
  const { ok, findings } = await auditPreviewGate(baseUrl, expect);
  if (ok) {
    console.log(`preview runtime-gate audit (${expect}): PASS — ${GATED_INVENTORY.length} routes checked`);
  } else {
    for (const finding of findings) console.error(`preview runtime-gate audit: ${finding}`);
    console.error(`preview runtime-gate audit (${expect}): FAIL — ${findings.length} finding(s)`);
    process.exitCode = 1;
  }
}
