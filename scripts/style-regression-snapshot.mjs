#!/usr/bin/env node
/**
 * Rendered-style snapshot: the gate that can see CSS breakage.
 *
 * The selector-level audits check what the stylesheet *says*. The style
 * contract checks composition, size, identity, data boundary and imports.
 * Neither can see a selector that parses but matches nothing, a rule whose
 * head was merged into the previous one, or a declaration lost inside a media
 * block. Those failures are invisible to lint, typecheck and every test in
 * this repo, and they are invisible to any check that does not render.
 *
 * So this does the only thing that actually works: it renders a route, walks
 * every element, and records the computed style and box geometry of each. Two
 * runs over the same route with different stylesheets produce different
 * digests if any visible element changed, and identical digests if none did.
 *
 * Usage:
 *   node scripts/style-regression-snapshot.mjs --base URL --out FILE [--routes ...]
 *   node scripts/style-regression-snapshot.mjs --base URL --compare BEFORE.json
 *
 * `--compare` exits non-zero and prints the elements whose style moved.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { chromium } from "playwright-core";

const PROPS = [
  "display", "position", "flexDirection", "gridTemplateColumns", "gap",
  "marginTop", "marginBottom", "paddingTop", "paddingLeft",
  "fontSize", "fontWeight", "lineHeight", "letterSpacing",
  "color", "backgroundColor", "borderTopWidth", "borderLeftColor",
  "width", "height", "overflowX",
];

const DEFAULT_ROUTES = [
  "/",
  "/films",
  "/films/the-truman-show",
  "/films/the-truman-show?spoilers=full",
  "/films/the-truman-show/making?spoilers=full",
  "/films/the-truman-show/dive?spoilers=full",
  "/methodology",
  "/making",
];

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const base = arg("base", process.env.BASE_URL ?? "http://127.0.0.1:3100");
const out = arg("out");
const compare = arg("compare");
const widths = (arg("widths", "390,1280") ?? "390,1280").split(",").map(Number);
const mediaTypes = (arg("media", "screen") ?? "screen").split(",");
const routes = arg("routes") ? arg("routes").split(",") : DEFAULT_ROUTES;

// Playwright's own Chromium is the default; CHROME_BIN overrides it. Both this
// sandbox and CI have the bundled browser, so an explicit path that only exists
// on one machine must not be the fallback.
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ["--no-sandbox"],
});

/** Stable identity for an element: tag + class list + DOM path, so the same
 *  node compares against itself across runs even if siblings change count. */
const COLLECT = (props) => {
  const path = (el) => {
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement) {
      const parent = n.parentElement;
      const idx = parent ? [...parent.children].indexOf(n) : 0;
      parts.unshift(`${n.tagName.toLowerCase()}:${idx}`);
    }
    return parts.join("/");
  };
  const result = {};
  for (const el of document.querySelectorAll("body *")) {
    const rect = el.getBoundingClientRect();
    // Only elements a reader can actually see contribute. A closed <details>
    // and a hidden panel are legitimately 0x0; recording them would make the
    // snapshot noisy about things the design intends to be collapsed.
    if (rect.width === 0 && rect.height === 0) continue;
    const style = getComputedStyle(el);
    const rec = { w: Math.round(rect.width), h: Math.round(rect.height) };
    for (const p of props) rec[p] = style[p];
    result[path(el)] = rec;
  }
  return result;
};

async function snapshot() {
  const data = {};
  for (const media of mediaTypes) {
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      // Print rules are ordinary screen rules until emulated, and they are
      // where a selector-list edit does its quietest damage: dropping the head
      // of a `body:has(...) :is(...)` list silently stops hiding the header in
      // print, which no screen probe can observe.
      if (media !== "screen") await page.emulateMedia({ media });
      for (const route of routes) {
        await page.goto(base + route, { waitUntil: "load" });
        // Let lazy components and the outline portal settle.
        await page.waitForTimeout(400);
        data[`${media}/${width}${route}`] = await page.evaluate(COLLECT, PROPS);

        // Collapsed content is 0x0 and therefore absent from the pass above —
        // which is precisely how a broken `.articleSupport a` rule survived a
        // full gate run. Open every <details>, which is a state the design
        // already supports (a fragment link does the same thing), and snapshot
        // that too so rules for collapsed content are covered.
        await page.evaluate(() => {
          for (const d of document.querySelectorAll("details")) d.open = true;
        });
        await page.waitForTimeout(250);
        data[`${media}/${width}${route}#expanded`] = await page.evaluate(COLLECT, PROPS);
      }
      await context.close();
    }
  }
  return data;
}

const current = await snapshot();

if (out) {
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(current, null, 1));
  const nodes = Object.values(current).reduce((n, r) => n + Object.keys(r).length, 0);
  console.log(`style snapshot: ${Object.keys(current).length} route/width pairs, ${nodes} rendered nodes -> ${out}`);
}

if (compare) {
  const before = JSON.parse(await readFile(compare, "utf8"));
  const diffs = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(current)])) {
    const a = before[key];
    const b = current[key];
    if (!a || !b) { diffs.push(`${key}: route missing in ${!a ? "before" : "after"}`); continue; }
    for (const node of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = a[node];
      const y = b[node];
      if (!x) { diffs.push(`${key} ${node}: appeared`); continue; }
      if (!y) { diffs.push(`${key} ${node}: disappeared`); continue; }
      for (const p of Object.keys(x)) {
        if (x[p] !== y[p]) diffs.push(`${key} ${node} ${p}: ${x[p]} -> ${y[p]}`);
      }
    }
  }
  if (diffs.length === 0) {
    console.log("style regression: none — every rendered node matches");
  } else {
    console.error(`style regression: ${diffs.length} difference(s)`);
    for (const d of diffs.slice(0, 60)) console.error("  " + d);
    if (diffs.length > 60) console.error(`  … ${diffs.length - 60} more`);
  }
  await browser.close();
  process.exit(diffs.length === 0 ? 0 : 1);
}

await browser.close();
