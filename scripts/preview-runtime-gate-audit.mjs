#!/usr/bin/env node
/**
 * Preview runtime-gate audit (v2). The preview flag is a runtime flag (PR #173
 * made /films honor it at request time), so a preview-built artifact served with
 * DMR_PREVIEW_CONTENT_ENABLED=false must project no fixture/draft content on any
 * route — including statically prerendered ones, where the build-time flag would
 * otherwise freeze draft rows into the served HTML/RSC payload.
 *
 * Usage:
 *   node scripts/preview-runtime-gate-audit.mjs <base-url> --expect=off
 *   node scripts/preview-runtime-gate-audit.mjs <base-url> --expect=on
 *
 * Every route carries an explicit expectation; a status can never turn into a
 * PASS by disappearing:
 *   - 3xx and 5xx always FAIL (a redirect or an error page excuses nothing);
 *   - "content" routes must answer 200 with their identity anchor;
 *   - "absent" routes must be a semantic not-found: HTTP 404, or the streamed
 *     Next.js case of HTTP 200 carrying the canonical not-found boundary
 *     ("404 / Не найдено") — a bare 200 without that boundary FAILs;
 *   - absent-route bodies may echo the requested slug (router state) but must
 *     carry no fixture/draft title marker.
 *
 * --expect=off  asserts public serving: content routes are marker-free,
 *               preview-gated routes are semantically absent.
 * --expect=on   asserts preview serving: the film index and each fixture/draft
 *               route visibly carry their marker — the visibility positive
 *               control, so a green --expect=off is never blind luck.
 *
 * Exit code 0 = all assertions hold; 1 = at least one finding (named per route).
 */

import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

/**
 * Strings only fixture/draft/preview content may print. Title markers are
 * checked on every body (including not-found pages); slug markers are checked
 * only on content routes, because a not-found page echoes the requested path.
 */
export const TITLE_MARKERS = [
  "Форсаж",
  "The Fast and the Furious",
  "Доминик Торетто",
  "Структурный стенд",
  "Pilot Film",
  "Second Fixture",
  "Character A",
  "Character B",
  "Fixture statement",
  "исследовательский черновик",
];

export const SLUG_MARKERS = ["the-fast-and-the-furious", "pilot-film", "second-fixture"];

/** The canonical app not-found boundary (`src/app/not-found.tsx`). */
export const NOT_FOUND_MARKER = "404 / Не найдено";

/** Present on the public pages only through published content. */
export const PUBLISHED_ANCHOR = "Шоу Трумана";

/**
 * Inventory with explicit per-mode expectations:
 *   content  — 200 + identity anchor; in off-mode additionally marker-free.
 *   visible  — 200 + required marker (the visibility positive control).
 *   absent   — semantic not-found in this mode.
 * A route added together with a new preview-gated dataset belongs here.
 */
export const GATED_INVENTORY = [
  { route: "/", kind: { off: "content", on: "content" } },
  { route: "/films", kind: { off: "content", on: "visible:Форсаж" } },
  {
    route: "/films/the-fast-and-the-furious",
    kind: { off: "absent", on: "visible:Форсаж" },
  },
  { route: "/films/pilot-film", kind: { off: "absent", on: "visible:Pilot Film" } },
  { route: "/films/second-fixture", kind: { off: "absent", on: "visible:Second Fixture" } },
  { route: "/films/the-fast-and-the-furious/making", kind: { off: "absent", on: "absent" } },
  { route: "/films/the-fast-and-the-furious/article", kind: { off: "absent", on: "absent" } },
  { route: "/films/pilot-film/making", kind: { off: "absent", on: "absent" } },
  { route: "/films/pilot-film/article", kind: { off: "absent", on: "absent" } },
];

/**
 * Inventory admissibility rule (AXIOM, adopted in wave 4/5):
 * an "absent" expectation is admissible as GATE EVIDENCE only next to a
 * measured on-side observation that the same route is non-absent with the
 * flag open. A route that is "absent" in BOTH modes is still enforced as a
 * content assertion (unexpected content fails the audit) but can never
 * witness flag causality — the dossier guard fires before the flag is read,
 * so the row is structurally incapable of failing on the flag. Such rows are
 * reported as content-assertion-only and do not count toward gate-evidence
 * coverage; an audit whose inventory has zero gate-evidence rows fails by
 * construction, because it would be blind to the flag it claims to guard.
 */
export function classifyRow(kind) {
  if (kind.off === "absent" && kind.on === "absent") return "content-assertion-only";
  return "gate-evidence";
}

export function classifyInventory(inventory = GATED_INVENTORY) {
  return inventory.map(({ route, kind }) => ({ route, role: classifyRow(kind) }));
}

async function fetchPage(baseUrl, route) {
  const response = await fetch(new URL(route, baseUrl), {
    redirect: "manual",
    headers: { accept: "text/html" },
  });
  const body = await response.text();
  return { status: response.status, body };
}

function markerFindings(route, body, { slugs }) {
  const found = [];
  // Only the literal public announcement on the two shelves. The actual
  // draft name, its route and the preview analysis remain forbidden.
  if (route === "/" || route === "/films") body = body.replaceAll("«Форсаж» · 2001", "");
  for (const marker of TITLE_MARKERS) {
    if (body.includes(marker)) found.push(`${route}: body carries preview marker ${JSON.stringify(marker)}`);
  }
  if (slugs) {
    for (const marker of SLUG_MARKERS) {
      if (body.includes(marker)) found.push(`${route}: body carries preview slug marker ${JSON.stringify(marker)}`);
    }
  }
  return found;
}

function isSemanticNotFound({ status, body }) {
  return status === 404 || (status === 200 && body.includes(NOT_FOUND_MARKER));
}

/**
 * @param {string} baseUrl server under audit
 * @param {"off"|"on"} expect which side of the gate the server must show
 * @param {Array} inventory rows to audit (default GATED_INVENTORY)
 * @returns {Promise<{ok: boolean, findings: string[], gateEvidence: string[], contentOnly: string[]}>}
 */
export async function auditPreviewGate(baseUrl, expect, inventory = GATED_INVENTORY) {
  if (expect !== "off" && expect !== "on") {
    throw new Error(`unknown --expect value: ${expect}`);
  }
  const findings = [];
  const gateEvidence = [];
  const contentOnly = [];
  for (const { route, kind } of inventory) {
    const role = classifyRow(kind);
    (role === "gate-evidence" ? gateEvidence : contentOnly).push(route);
    const expectation = kind[expect];
    const page = await fetchPage(baseUrl, route);
    const { status, body } = page;

    if (status >= 300 && status < 400) {
      findings.push(`${route}: expected ${expectation}, got redirect ${status} — a redirect excuses nothing`);
      continue;
    }
    if (status >= 500) {
      findings.push(`${route}: expected ${expectation}, got server error ${status}`);
      continue;
    }

    if (expectation === "absent") {
      if (!isSemanticNotFound(page)) {
        findings.push(`${route}: expected semantic not-found (${NOT_FOUND_MARKER} or HTTP 404), got ${status} without the boundary`);
      }
      findings.push(...markerFindings(route, body, { slugs: false }));
      continue;
    }

    if (expectation === "content") {
      if (status !== 200) {
        findings.push(`${route}: expected 200 content, got ${status}`);
        continue;
      }
      if (!body.includes(PUBLISHED_ANCHOR)) {
        findings.push(`${route}: identity anchor ${JSON.stringify(PUBLISHED_ANCHOR)} missing — an empty or wrong page cannot pass`);
      }
      if (expect === "off") findings.push(...markerFindings(route, body, { slugs: true }));
      continue;
    }

    // visible:<marker>
    const marker = expectation.slice("visible:".length);
    if (status !== 200) {
      findings.push(`${route}: expected 200 with ${JSON.stringify(marker)} while preview content is expected, got ${status} — the audit would be blind to leaks`);
      continue;
    }
    if (!body.includes(marker)) {
      findings.push(`${route}: preview marker ${JSON.stringify(marker)} missing while preview content is expected — the audit would be blind to leaks`);
    }
  }
  if (gateEvidence.length === 0) {
    findings.push(
      "inventory has no admissible gate-evidence route: every row is absent in both modes and cannot witness the flag (an absent row needs a measured on-side non-absent counterpart)",
    );
  }
  return { ok: findings.length === 0, findings, gateEvidence, contentOnly };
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
  const { ok, findings, gateEvidence, contentOnly } = await auditPreviewGate(baseUrl, expect);
  if (ok) {
    console.log(
      `preview runtime-gate audit (${expect}): PASS — ${GATED_INVENTORY.length} routes checked ` +
        `(${gateEvidence.length} gate-evidence, ${contentOnly.length} content-assertion-only)`,
    );
  } else {
    for (const finding of findings) console.error(`preview runtime-gate audit: ${finding}`);
    console.error(`preview runtime-gate audit (${expect}): FAIL — ${findings.length} finding(s)`);
    process.exitCode = 1;
  }
}
