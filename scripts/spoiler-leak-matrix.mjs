/**
 * Spoiler projection, measured on the product rather than argued from the type.
 *
 * The projection functions are unit-tested, but a rendered page is what a reader
 * (and a crawler, and a chat-card preview) actually receives. This gate takes
 * distinctive strings from the film package, records the level each one belongs
 * to, and then refuses to find it anywhere below that level — in the rendered
 * text *and* in the streamed payload, because a hidden paragraph that reaches the
 * RSC flight data is disclosed to anyone who reads the network response.
 *
 * Run against a production build:
 *   node scripts/spoiler-leak-matrix.mjs http://127.0.0.1:3219
 *
 * Control, so a green run means something: every probe must be *present* at
 * FULL. A probe that the page never prints anywhere would make the matrix pass
 * by measuring nothing, which is the failure mode this kind of gate usually has.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://127.0.0.1:3219").replace(/\/$/, "");
const out = process.env.SPOILER_LEAK_DIR ?? "browser-audit/spoiler-leaks";
mkdirSync(out, { recursive: true });

const RANK = { NONE: 0, MINOR: 1, MAJOR: 2, ENDING: 3, FULL: 4 };
const LEVELS = Object.keys(RANK);
const ROUTES = [
  "/films/the-truman-show",
  "/films/the-truman-show/article",
  "/films/the-truman-show/dive",
  "/films/the-truman-show/making",
  "/films/the-truman-show/session",
  "/films/the-truman-show/session/truman-session-01",
  "/films/the-truman-show/study/kitchen",
];

/**
 * Probes come from `scripts/spoiler-leak-probes.ts`, which reads the registry.
 * Passing them in beats re-deriving them here: this file is a gate, and a gate
 * that invents its own inputs can be tuned by accident.
 */
const probesUrl = process.env.SPOILER_LEAK_PROBES ?? "/tmp/dmr-spoiler-probes.json";
const { probes } = JSON.parse(await import("node:fs").then((fs) => fs.readFileSync(probesUrl, "utf8")));

const report = { base, probes: probes?.length ?? 0, checks: 0, leaks: [], unreachable: [], completed: false };
const save = () => writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
save();

const squash = (value) => value.replace(/\s+/g, " ");

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
try {
  // Control first: a probe the page never prints would silently pass every check.
  const full = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await full.goto(`${base}/films/the-truman-show?spoilers=FULL`, { waitUntil: "networkidle" });
  await full.evaluate(() => document.querySelectorAll("details").forEach((node) => { node.open = true; }));
  await full.waitForTimeout(500);
  const fullText = squash(await full.locator("body").innerText());
  const fullPayload = await full.content();
  await full.close();
  report.unreachable = probes
    .filter((probe) => !fullText.includes(squash(probe.text)) && !fullPayload.includes(squash(probe.text)))
    .map((probe) => ({ kind: probe.kind, level: probe.level }));
  save();

  for (const route of ROUTES) {
    for (const level of LEVELS) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      const response = await page.goto(`${base}${route}?spoilers=${level}`, { waitUntil: "networkidle", timeout: 30000 });
      assert.equal(response?.status(), 200, `${route} at ${level} must render`);
      await page.waitForTimeout(350);
      const rendered = squash(await page.locator("body").innerText());
      const payload = await page.content();
      for (const probe of probes) {
        if (RANK[probe.level] <= RANK[level]) continue;
        report.checks++;
        const needle = squash(probe.text);
        if (rendered.includes(needle) || payload.includes(needle)) {
          report.leaks.push({ route, level, hiddenAt: probe.level, kind: probe.kind, text: needle.slice(0, 80) });
        }
      }
      save();
      await page.close();
    }
  }
  report.completed = true;
} finally {
  save();
  await browser.close();
}

console.log(JSON.stringify({
  completed: report.completed,
  probes: report.probes,
  checks: report.checks,
  unreachable: report.unreachable.length,
  leaks: report.leaks.slice(0, 20),
}, null, 2));
if (!report.completed || report.leaks.length || report.unreachable.length) process.exitCode = 1;
