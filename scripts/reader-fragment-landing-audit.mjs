/**
 * Fragment landing: a citation must finish on the row it cites.
 *
 * This gate exists because every other browser audit in the repo runs with
 * `reducedMotion: "reduce"`, and the defect lives precisely in the difference.
 * Measured before the fix, `/films/the-truman-show?spoilers=FULL`, clicking an
 * evidence citation in the reading column:
 *
 *   reduced motion (scroll-behavior: auto)     → exact, 0 px
 *   default motion   (scroll-behavior: smooth) → cited row 34 px above the
 *                                                declared landing line at 1280
 *                                                (56 px at 390); the appendix
 *                                                opens and the document grows
 *                                                47 537 → 123 724 px under a
 *                                                scroll that had already aimed
 *
 * The number is small and the mechanism is not: a smooth scroll rides a delta,
 * and any growth during the animation is left behind. It was invisible to every
 * existing audit because every existing audit suppresses that animation.
 *
 * So the default is the case under test, and reduced motion is kept as the
 * control that proves the harness measures the right thing.
 *
 * Run against a production build:  node scripts/reader-fragment-landing-audit.mjs http://127.0.0.1:3219
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { landingVerdict } from "./lib/fragment-landing.mjs";

const base = (process.argv[2] ?? "http://127.0.0.1:3219").replace(/\/$/, "");
const out = process.env.FRAGMENT_LANDING_AUDIT_DIR ?? "browser-audit/fragment-landing";
mkdirSync(out, { recursive: true });

const TOLERANCE_PX = 4;
const results = [];
const failures = [];
let completed = false;
const save = () => writeFileSync(`${out}/report.json`, JSON.stringify({ base, completed, tolerancePx: TOLERANCE_PX, results, failures }, null, 2));
save();

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });

/** Where the target row sits, and where it is supposed to sit. */
const probe = () => {
  const id = decodeURIComponent(window.location.hash.slice(1));
  const element = document.getElementById(id);
  if (!element) return { missing: true, id };
  const view = getComputedStyle(element);
  return {
    id,
    top: Math.round(element.getBoundingClientRect().top),
    scrollY: Math.round(window.scrollY),
    docHeight: document.documentElement.scrollHeight,
    expected: Math.round(
      (Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
        (Number.parseFloat(view.scrollMarginBlockStart) || 0),
    ),
    appendixOpen: document.querySelector("#film-evidence-appendix")?.open ?? null,
    visible: element.getBoundingClientRect().height > 0,
  };
};

/** Wait for the landing to stop moving, then report its final position. */
async function settle(page) {
  let last = null;
  let stable = 0;
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(120);
    const sample = await page.evaluate(probe);
    if (last && sample.scrollY === last.scrollY && sample.top === last.top) {
      if (++stable >= 3) return { ...sample, settledMs: (i + 1) * 120 };
    } else {
      stable = 0;
    }
    last = sample;
  }
  return { ...(last ?? { missing: true }), settledMs: 7200 };
}

async function scenario({ label, path, level, click, reducedMotion, hash, width = 1280 }) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error.message).slice(0, 300)));
  try {
    const response = await page.goto(`${base}${path}?spoilers=${level}${hash ?? ""}`, { waitUntil: "load" });
    assert.equal(response?.status(), 200, `${label}: route must render`);
    await page.waitForTimeout(700);
    const before = await page.evaluate(probe);
    if (click) {
      // A real click on a citation whose box exists: the anchor the reader uses.
      const clicked = await page.evaluate((href) => {
        const anchor = [...document.querySelectorAll(`a[href="${href}"]`)].find((candidate) => candidate.getBoundingClientRect().height > 0);
        if (!anchor) return false;
        anchor.click();
        return true;
      }, click);
      assert.ok(clicked, `${label}: no visible citation for ${click} — the scenario cannot measure anything`);
    }
    const after = await settle(page);
    const verdict = landingVerdict(after, TOLERANCE_PX);
    const record = { label, path, level, click: click ?? null, reducedMotion, before, after, missBy: verdict.missBy, errors };
    results.push(record);
    if (!verdict.pass) failures.push({ ...record, reason: `landed ${verdict.reason} the geometry the shell declares` });
    else if (after.docHeight <= before.docHeight && click) failures.push({ ...record, reason: "the appendix did not open; the case under test did not occur" });
    if (errors.length) failures.push({ ...record, reason: `page errors: ${errors.join(" | ")}` });
  } finally {
    await context.close();
    save();
  }
}

try {
  // The case that was broken: a citation inside the article body, whose row
  // lives in a collapsed appendix far below.
  await scenario({ label: "article citation, default motion", path: "/films/the-truman-show", level: "FULL", click: "#evidence-truman-ev-dialog", reducedMotion: "no-preference" });
  // The control: the same click with motion suppressed must also be exact.
  await scenario({ label: "article citation, reduced motion", path: "/films/the-truman-show", level: "FULL", click: "#evidence-truman-ev-dialog", reducedMotion: "reduce" });
  // A deep link into the same collapsed appendix, entered cold.
  await scenario({ label: "cold deep link into the appendix, default motion", path: "/films/the-truman-show", level: "FULL", click: null, reducedMotion: "no-preference", hash: "#evidence-truman-ev-dialog" });
  // A fragment that lives in the open page, not in a disclosure: the fix must
  // not regress the ordinary case.
  await scenario({ label: "in-page fragment outside any disclosure", path: "/films/the-truman-show", level: "FULL", click: "#scene-truman-sc-aquaphobia", reducedMotion: "no-preference" });
  // And the same at the smallest supported width.
  await scenario({ label: "article citation at 390px", path: "/films/the-truman-show", level: "FULL", click: "#evidence-truman-ev-dialog", reducedMotion: "no-preference", width: 390 });
  completed = true;
} finally {
  save();
  await browser.close();
}

const summary = results.map((result) => ({
  label: result.label,
  expected: result.after?.expected,
  landedTop: result.after?.top,
  missBy: result.missBy,
  docHeight: result.after?.docHeight,
  appendixOpen: result.after?.appendixOpen,
  settledMs: result.after?.settledMs,
}));
console.log(JSON.stringify({ completed, tolerancePx: TOLERANCE_PX, results: summary, failures: failures.map((failure) => ({ label: failure.label, reason: failure.reason })) }, null, 2));
if (failures.length) process.exitCode = 1;
