/** Supplemental real-link journeys; does not replace canonical/reader/native AT gates. */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

// BASE_URL wins, then argv, then the old default. These scripts used to ignore
// BASE_URL entirely and navigate to a port nothing was serving, which turned
// every check into an error page that "passed" more often than it failed.
const base = (process.env.BASE_URL ?? process.argv[2] ?? "http://127.0.0.1:3219").replace(/\/$/, "");
const directory = process.env.CONTINUATION_AUDIT_DIR ?? "browser-audit/reader-continuation";
const report = { base, completed: false, results: [], errors: [] };
mkdirSync(directory, { recursive: true });
const save = () => writeFileSync(`${directory}/report.json`, JSON.stringify(report, null, 2));
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
save();
try {
  for (const javaScriptEnabled of [false, true]) {
    for (const [width, height] of [[320,568], [390,844], [430,932], [768,1024], [1280,800], [1440,900], [1920,1080]]) {
      const context = await browser.newContext({ javaScriptEnabled, viewport: { width, height }, reducedMotion: "reduce" });
      try {
        const page = await context.newPage();
        const response = await page.goto(`${base}/films/the-truman-show`, { waitUntil: "load" });
        assert.equal(response.status(), 200);
        assert.equal(await page.locator(".articleSection").count(), 1);
        const transitions = [];
        for (const level of ["minor", "major", "ending", "full"]) {
          const reveal = page.locator(".articleReveal");
          assert.equal(await reveal.count(), 1, "exactly one continuation threshold");
          const link = reveal.getByRole("link");
          assert.equal(await link.count(), 1, "one explicit consent link, no duplicate action");
          const href = await link.getAttribute("href");
          const destination = new URL(href, base);
          assert.equal(destination.origin, new URL(base).origin);
          assert.equal(destination.pathname, "/films/the-truman-show");
          assert.equal(destination.search, `?spoilers=${level}`);
          assert.match(destination.hash, /^#truman-article-[a-z0-9-]+$/);
          const targetId = destination.hash.slice(1);
          assert.equal(await page.locator(`[id="${targetId}"]`).count(), 0, "next chapter is absent before consent, not CSS-hidden");
          const before = await page.locator(".articleSection").count();
          const label = await link.innerText();
          assert.ok(label.trim().length > 0);
          if (level === "ending") assert.match(label, /финальн/i);
          // Ordinary user activation; never force-click a hidden control or set location ourselves.
          await Promise.all([page.waitForURL(destination.href, { waitUntil: "load" }), link.click()]);
          await page.locator(".articleShell").waitFor();
          const target = page.locator(`[id="${targetId}"]`);
          assert.ok(await target.isVisible(), "the newly consented chapter is rendered");
          const after = await page.locator(".articleSection").count();
          assert.ok(after > before, "consent opens additional chapters");
          assert.equal(page.url(), destination.href);
          transitions.push({ level, href, label, before, after, targetId });
        }
        assert.equal(await page.locator(".articleReveal").count(), 0, "complete reading has no dead-end continuation prompt");
        assert.ok(await page.locator("#article-verdict").isVisible());
        report.results.push({ javaScriptEnabled, width, height, transitions });
        save();
      } finally { await context.close(); }
    }
  }
  report.completed = true;
} catch (error) {
  report.errors.push(error.stack);
  throw error;
} finally { save(); await browser.close(); }
console.log(`Continuation journeys: ${report.results.length} PASS; ${report.results.reduce((sum, row) => sum + row.transitions.length, 0)} real consent-link transitions. Chromium only.`);
