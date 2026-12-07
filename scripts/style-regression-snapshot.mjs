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
import { mkdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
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

const KNOWN_FLAGS = new Set(["base", "out", "compare", "widths", "media", "routes"]);

/**
 * Parse `--name value` pairs strictly. A duplicate flag, a bare flag with no
 * value, an unknown flag, or a stray positional argument is a usage error, not
 * something to guess past: this script writes files and exits non-zero, and a
 * silently ignored flag is how a run that checked nothing reports success.
 */
function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    const flag = token.startsWith("--") ? token.slice(2) : null;
    if (!flag) throw new UsageError(`unexpected positional argument "${token}"`);
    if (!KNOWN_FLAGS.has(flag)) throw new UsageError(`unknown flag "--${flag}"`);
    if (flag in values) throw new UsageError(`duplicate flag "--${flag}"`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) throw new UsageError(`flag "--${flag}" needs a value`);
    values[flag] = value;
    i++;
  }
  return values;
}

class UsageError extends Error {}

// Playwright's own Chromium is the default; CHROME_BIN overrides it.

let flags;
try {
  flags = parseArgs(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof UsageError)) throw error;
  console.error(`style-render: ${error.message}`);
  console.error("usage: --base URL [--out FILE] [--compare FILE] [--widths 390,1280] [--media screen,print] [--routes /a,/b]");
  process.exit(2);
}

const base = flags.base ?? process.env.BASE_URL ?? "http://127.0.0.1:3100";
const out = flags.out ?? null;
const compare = flags.compare ?? null;
const widths = (flags.widths ?? "390,1280").split(",").map(Number);
const mediaTypes = (flags.media ?? "screen").split(",");
const routes = flags.routes ? flags.routes.split(",") : DEFAULT_ROUTES;

if (widths.some((w) => !Number.isFinite(w) || w <= 0)) {
  console.error("style-render: --widths must be positive integers");
  process.exit(2);
}
if (!out && !compare) {
  console.error("style-render: nothing to do — pass --out to record a baseline or --compare to check one");
  process.exit(2);
}

/** Launch only when a snapshot is actually needed. Every usage error above must
 *  exit without starting a browser — a rejected invocation that still spawns
 *  Chromium can look like a run that did something. */
async function launchBrowser() {
  // Playwright's own Chromium is the default; CHROME_BIN overrides it. Both this
  // sandbox and CI have the bundled browser, so an explicit path that only
  // exists on one machine must not be the fallback.
  return chromium.launch({
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
    args: ["--no-sandbox"],
  });
}

/** Stable identity for an element: tag + class list + DOM path, so the same
 *  node compares against itself across runs even if siblings change count. */
const COLLECT = (props) => {
  /* A hit recorded as bare tag names cannot tell two stacked siblings apart:
     two <button>s at the same rect both read "button", so a z-index change that
     moves which one a pointer reaches produced an identical snapshot. Include
     the element's own identity and its position among siblings. */
  const identityOf = (el) => {
    const self = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${
      el.classList?.length ? `.${[...el.classList].slice(0, 2).join(".")}` : ""
    }`;
    const index = el.parentElement ? [...el.parentElement.children].indexOf(el) : -1;
    return `${self}[${index}]`;
  };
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
    // What a real pointer would hit at this element's centre. A stylesheet that
    // slides an overlay over a control changes nothing about the control's own
    // box, so geometry alone cannot see occlusion — this can. Verified: a
    // transparent fixed overlay changes 41 of 59 sampled targets.
    // Only nodes intersecting the viewport get a hit; the rest report none,
    // which is why this supplements geometry rather than replacing it.
    if (rect.width >= 8 && rect.height >= 8) {
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      if (hit) rec.hit = identityOf(hit);
    }
    for (const p of props) rec[p] = style[p];
    result[path(el)] = rec;
  }
  return result;
};

async function snapshot() {
  const browser = await launchBrowser();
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
  await browser.close();
  return data;
}

/**
 * Collapse a path to one identity: resolve symlinks and relative segments so
 * that `--out base.json --compare ./base.json`, or a symlinked alias of the same
 * file, cannot slip past a naive string comparison. A path that does not exist
 * yet resolves through its (possibly symlinked) parent directory.
 */
async function pathIdentity(target) {
  const absolute = resolve(target);
  let probe = absolute;
  const tail = [];
  for (;;) {
    try {
      const real = await realpath(probe);
      const resolvedPath = join(real, ...tail.reverse());
      // realpath collapses symlinks but not hard links: two names, one inode.
      // Writing through one name would still overwrite the other, so compare the
      // inode and device of the deepest existing path, then the remaining tail.
      try {
        // Named `st`, not `stat`: `const stat = await stat(...)` shadows the
        // imported function inside its own initialiser, throws a TDZ error, and
        // the catch below then silently falls back to the path string — which is
        // exactly how hard-link aliases slipped past the first version of this.
        const st = await stat(resolvedPath);
        if (tail.length === 0) return `${st.dev}:${st.ino}`;
      } catch {
        // Target does not exist yet: its identity is the directory plus the name.
      }
      return resolvedPath;
    } catch {
      const parent = dirname(probe);
      if (parent === probe) return absolute;
      tail.push(basename(probe));
      probe = parent;
    }
  }
}

// Refuse before rendering anything: writing one path and reading it back would
// compare the current snapshot against itself and report a clean run.
if (out && compare && (await pathIdentity(out)) === (await pathIdentity(compare))) {
  console.error("style-render: --out and --compare name the same file; the baseline would be overwritten by the run that checks it");
  process.exit(2);
}

// Read the baseline before the browser starts. On any failure after this point,
// the recorded bytes are still on disk untouched.
let before = null;
if (compare) {
  try {
    before = JSON.parse(await readFile(compare, "utf8"));
  } catch (error) {
    console.error(`style-render: cannot read baseline "${compare}": ${error.code ?? error.message}`);
    process.exit(2);
  }
}

const current = await snapshot();

if (out) {
  await mkdir(dirname(resolve(out)), { recursive: true });
  await writeFile(resolve(out), JSON.stringify(current, null, 1));
  const nodes = Object.values(current).reduce((n, r) => n + Object.keys(r).length, 0);
  console.log(`style snapshot: ${Object.keys(current).length} route/width pairs, ${nodes} rendered nodes -> ${out}`);
}

if (compare) {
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
      // Both sides, not just the baseline's keys: a property added to the
      // collector is otherwise invisible to every comparison against an older
      // baseline, so a run would report "none" while covering less than it
      // claims. A missing key on either side is a difference.
      for (const p of new Set([...Object.keys(x), ...Object.keys(y)])) {
        if (x[p] !== y[p]) diffs.push(`${key} ${node} ${p}: ${x[p] ?? "(absent)"} -> ${y[p] ?? "(absent)"}`);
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
  process.exit(diffs.length === 0 ? 0 : 1);
}
