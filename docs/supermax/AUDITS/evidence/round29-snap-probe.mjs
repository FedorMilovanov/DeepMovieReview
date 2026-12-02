import { join } from "node:path";
import { tmpdir } from "node:os";
// R29 A/B: does suspending scroll-snap during measurement close the 4 missing
// owners on the candidate homepage, without touching any WCAG threshold?
// Same browser, same page, same axe-incomplete node set, two library copies.
import { chromium } from "/tmp/wt-r29/node_modules/playwright-core/index.mjs";
import { createRequire } from "node:module";
const require = createRequire("/tmp/wt-r29/package.json");
const axe = require("axe-core");
import { writeFileSync, mkdtempSync } from "node:fs";
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3818";
const OLD = process.env.OLD_LIB ?? "/tmp/wt-r29/scripts/lib/rendered-contrast.before.mjs";
const NEW = process.env.NEW_LIB ?? "/tmp/wt-r29/scripts/lib/rendered-contrast.mjs";
const oldLib = await import(OLD);
const newLib = await import(NEW);

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const results = [];

for (const [label, lib] of [["before", oldLib], ["after", newLib]]) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  // The snap track as the reader actually gets it.
  const track = await page.evaluate(() => {
    const el = document.querySelector(".coverReelTrack");
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { snapType: cs.scrollSnapType, overflowX: cs.overflowX, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
  });

  await page.addScriptTag({ content: axe.source });
  const scan = await page.evaluate(async () => window.axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
    rules: { "label-content-name-mismatch": { enabled: true } },
  }));
  const nodes = scan.incomplete.filter(r => r.id === "color-contrast").flatMap(r => r.nodes);

  const assessment = await lib.renderedContrast(page, nodes, `/tmp/r29-snap-ab/${label}`, `home-${label}`, {
    restrictToTargetBounds: lib.restrictContrastToTargets("document", false),
  });

  // Did the reader's CSS survive the measurement?
  const restored = await page.evaluate(() => {
    const el = document.querySelector(".coverReelTrack");
    return el ? { snapType: getComputedStyle(el).scrollSnapType, inline: el.style.scrollSnapType || null } : null;
  });

  const failing = assessment.ranges.filter(r => !r.pass);
  results.push({
    label, track, restored,
    axeIncompleteColorContrast: nodes.length,
    violations: scan.violations.map(v => v.id),
    ranges: assessment.ranges.length,
    failingRanges: failing.length,
    failingDetail: failing.slice(0, 6).map(r => ({ ratio: r.ratio, required: r.required, text: (r.text || "").slice(0, 60) })),
    missing: assessment.missing.length,
    missingTargets: assessment.missing.map(m => m.target),
    tileLimit: assessment.tileLimit,
    horizontalRevisits: assessment.horizontalRevisits,
    verticalRevisits: assessment.verticalRevisits,
    pass: assessment.pass,
  });
  await context.close();
}
await browser.close();
writeFileSync(join(outDir, "r29-snap-ab.json"), JSON.stringify({ base: BASE, oldLib: OLD, newLib: NEW, results }, null, 2));
for (const r of results) {
  console.log(`${r.label}: axeIncomplete=${r.axeIncompleteColorContrast} ranges=${r.ranges} failing=${r.failingRanges} missing=${r.missing} pass=${r.pass}`);
  console.log(`  track=${JSON.stringify(r.track)} restored=${JSON.stringify(r.restored)}`);
  for (const t of r.missingTargets) console.log(`  MISSING ${JSON.stringify(t)}`);
  for (const f of r.failingDetail) console.log(`  LOW ${f.ratio} < ${f.required} :: ${f.text}`);
}
