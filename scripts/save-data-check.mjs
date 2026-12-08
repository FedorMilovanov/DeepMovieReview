#!/usr/bin/env node
/**
 * Prove the Save-Data contract on a real browser against a running build.
 *
 * Three conditions, one of them a positive control:
 *   Save-Data on  -> no optional media may be requested
 *   Save-Data off -> the hero may load its video (otherwise "zero" proves nothing)
 *   2g, no flag   -> treated as constrained
 *
 * The connection object is stubbed before product code runs. That is deliberate:
 * CDP emulateNetworkConditions`saveData` does NOT reach navigator.connection in
 * Chromium 92 or 158, so emulating at the network layer silently tests nothing.
 * We replace the browser API the product reads, never the product's decision.
 *
 *   node scripts/save-data-check.mjs --base http://127.0.0.1:3100
 */
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";

const args = process.argv.slice(2);
const baseIndex = args.indexOf("--base");
const base = baseIndex >= 0 ? args[baseIndex + 1] : "http://127.0.0.1:3100";
const exe = process.env.CHROMIUM158_BIN || "/tmp/chromium/chrome";
if (!existsSync(exe)) {
  console.error(`save-data-check: no browser at ${exe}; run scripts/lib/real-chromium.sh --version first`);
  process.exit(2);
}
const libPath = `${process.env.CHROMIUM158_ROOT || "/tmp/chromium"}/al/lib`;

const CASES = [
  { label: "save-data on", conn: { saveData: true, effectiveType: "4g" }, expectMedia: false },
  { label: "save-data off (positive control)", conn: { saveData: false, effectiveType: "4g" }, expectMedia: true },
  { label: "2g without the flag", conn: { saveData: false, effectiveType: "2g" }, expectMedia: false },
];

const browser = await chromium.launch({
  executablePath: exe,
  env: { ...process.env, LD_LIBRARY_PATH: libPath },
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
});

let failures = 0;
for (const testCase of CASES) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript((conn) => {
    Object.defineProperty(navigator, "connection", {
      value: { ...conn, addEventListener() {}, removeEventListener() {}, onchange: null },
      configurable: true,
    });
  }, testCase.conn);
  const page = await context.newPage();
  const media = [];
  page.on("request", (r) => {
    if (/\.(mp4|webm|mov)(\?|$)/.test(r.url())) media.push(r.url());
  });
  await page.goto(base, { waitUntil: "load" });
  await page.waitForTimeout(4000);
  const state = await page.evaluate(() => ({
    dataSaver: document.documentElement.dataset.dataSaver,
    hydrated: document.querySelector(".menuButton") !== null,
  }));
  await context.close();

  const gotMedia = media.length > 0;
  const ok = gotMedia === testCase.expectMedia;
  // An unhydrated page requests nothing for the wrong reason; say so instead of
  // recording a pass.
  if (!state.hydrated) {
    console.error(`✖ ${testCase.label}: page never hydrated — the result means nothing`);
    failures++;
    continue;
  }
  if (!ok) failures++;
  console.log(
    `${ok ? "✔" : "✖"} ${testCase.label}: ${media.length} media request(s)` +
      `${gotMedia ? ` [${[...new Set(media.map((u) => u.split("/").pop()))].join(", ")}]` : ""}` +
      `, dataSaver=${state.dataSaver}, hydrated=${state.hydrated}`,
  );
}
await browser.close();
if (failures) {
  console.error(`save-data-check: ${failures} condition(s) failed`);
  process.exit(1);
}
console.log("save-data-check: all conditions hold");
