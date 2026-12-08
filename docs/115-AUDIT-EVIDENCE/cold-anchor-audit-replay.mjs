// Replay of the head's canonical-reader cold-anchor pass (scripts/canonical-reader-audit.mjs
// on 45284b9, lines 28-144) with a trace: the same seven history journeys first, in the
// same browser, then the same cold landings at a 300 ms font delay for all seven viewports.
// After the audit's own measurement the page is left alone for three more seconds and the
// geometry is read again, together with every scrollIntoView call the page made.
// Usage: node cold-anchor-audit-replay.mjs BASE_URL [rounds=8] [fontDelayMs=300] [coldWidths]
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://127.0.0.1:3214").replace(/\/$/, "");
const rounds = Number(process.argv[3] ?? 8);
// argv[4]: font delay in ms (the audit uses 300 and 700). argv[5]: comma-separated viewport
// widths for the cold pass; the seven history journeys always run in full. Empty = all seven.
const fontDelayMs = Number(process.argv[4] ?? 300);
const coldWidths = (process.argv[5] ?? "").split(",").filter(Boolean).map(Number);
const targetId = "truman-article-camera-film";
const viewports = [[320, 568], [390, 844], [430, 932], [768, 1024], [1280, 800], [1440, 900], [1920, 1080]];
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];

for (let round = 0; round < rounds; round += 1) {
  for (const [width, height] of viewports) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      await page.goto(base, { waitUntil: "load" });
      await page.waitForFunction(() => history.state?.__NA === true);
      const choose = page.getByRole("link", { name: /Выбрать фильм/ });
      await choose.focus();
      await page.keyboard.press("Enter");
      await page.waitForURL(`${base}/#films`);
      await page.waitForFunction(() => document.activeElement?.id === "films");
      const card = page.locator('#films a[href="/films/the-truman-show"]');
      await card.click();
      await page.waitForURL(`${base}/films/the-truman-show`);
      await page.locator(".articleShell").waitFor();
      await page.goBack({ waitUntil: "load" });
      await page.waitForURL(`${base}/#films`);
      await page.goForward({ waitUntil: "load" });
      await page.waitForURL(`${base}/films/the-truman-show`);
      await page.locator(".articleShell").waitFor();
      await page.goBack({ waitUntil: "load" });
      await page.waitForURL(`${base}/#films`);
      await page.locator('#films a[href="/films/the-truman-show"], #films .filmRow').first().click();
      await page.waitForURL(`${base}/films/the-truman-show`);
      await page.locator(".articleShell").waitFor();
    } finally {
      await context.close();
    }
  }
  for (const [width, height] of viewports.filter(([w]) => coldWidths.length === 0 || coldWidths.includes(w))) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    let delayedFonts = 0;
    try {
      await context.route("**/*.woff2", async route => {
        delayedFonts += 1;
        await new Promise(resolve => setTimeout(resolve, fontDelayMs));
        await route.continue();
      });
      await context.addInitScript(() => {
        const log = { aims: [], ready: null };
        window.__trace = log;
        const native = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function scrollIntoView(...args) {
          const before = Math.round(window.scrollY);
          const result = native.apply(this, args);
          log.aims.push({ t: Math.round(performance.now()), id: this.id || this.tagName, before, after: Math.round(window.scrollY) });
          return result;
        };
        document.addEventListener("DOMContentLoaded", () => {
          document.fonts.ready.then(() => { log.ready = Math.round(performance.now()); });
        });
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(`${base}/films/the-truman-show?spoilers=full#${targetId}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => new Promise(resolve => {
        const anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (!anchor) return resolve();
        const deadline = performance.now() + 4000;
        let previous = "";
        let stable = 0;
        const sample = () => {
          const now = `${Math.round(anchor.getBoundingClientRect().top)}:${Math.round(window.scrollY)}`;
          stable = now === previous ? stable + 1 : 0;
          previous = now;
          if (stable >= 4 || performance.now() > deadline) return resolve();
          setTimeout(sample, 80);
        };
        sample();
      }));
      const read = () => page.locator(`#${targetId}`).evaluate(element => ({
        top: element.getBoundingClientRect().top,
        expected: parseFloat(getComputedStyle(element).scrollMarginBlockStart) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
        now: Math.round(performance.now()),
        y: Math.round(window.scrollY),
      }));
      const measured = await read();
      await page.waitForTimeout(3000);
      const later = await read();
      const trace = await page.evaluate(() => window.__trace);
      const row = {
        round, width, height, delayedFonts, errors: errors.length,
        drift: +(measured.top - measured.expected).toFixed(2), measuredAt: measured.now, measuredY: measured.y, top: +measured.top.toFixed(2), expected: measured.expected,
        driftLater: +(later.top - later.expected).toFixed(2), laterAt: later.now, laterY: later.y,
        firstAim: trace.aims[0]?.t ?? null, aims: trace.aims.length, fontsReady: trace.ready,
      };
      rows.push(row);
      console.log(JSON.stringify(row));
    } finally {
      await context.close();
    }
  }
}
const failed = rows.filter(row => Math.abs(row.drift) > 3);
console.log(`rounds ${rounds}, font delay ${fontDelayMs}ms, cold viewports ${coldWidths.length ? coldWidths.join("/") : "all"}, cold landings ${rows.length}, failed at the audit's measurement ${failed.length}, failed three seconds later ${rows.filter(row => Math.abs(row.driftLater) > 3).length}`);
await browser.close();
