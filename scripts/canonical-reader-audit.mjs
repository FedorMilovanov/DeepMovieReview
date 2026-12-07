/** Unified reader smoke coverage. Supplements, never replaces, reader-regression
 * and native AT gates. Run against a production server. */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { validateProjectedReadingTimes } from "./lib/reader-reading-time.mjs";

const base = (process.argv[2] ?? "http://127.0.0.1:3219").replace(/\/$/, "");
const out =
  process.env.CANONICAL_READER_AUDIT_DIR ?? "browser-audit/canonical-reader";
mkdirSync(out, { recursive: true });
const results = [];
const errors = [];
const knownDefects = [];
let completed = false;
function checkpoint() {
  writeFileSync(
    `${out}/report.json`,
    JSON.stringify({ base, completed, results, errors, knownDefects }, null, 2),
  );
}
checkpoint();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox"],
});
try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      page.on("pageerror", (error) =>
        errors.push({ mode: "hydrated-history", width, error: error.message }),
      );
      await page.goto(base, { waitUntil: "load" });
      await page.waitForFunction(() => history.state?.__NA === true);
      if (width === 390 || width === 1440)
        await page.screenshot({ path: `${out}/home-${width}.png` });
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
      assert.equal(
        await page.locator("#films").count(),
        1,
        "Back must restore journal DOM, not just its URL",
      );
      assert.ok((await page.locator("#films .filmRow").count()) > 0);
      assert.equal(await page.locator(".articleShell").count(), 0);
      if (width === 390 || width === 1440)
        await page.screenshot({ path: `${out}/home-back-${width}.png` });
      await page.goForward({ waitUntil: "load" });
      await page.waitForURL(`${base}/films/the-truman-show`);
      await page.locator(".articleShell").waitFor();
      await page.goBack({ waitUntil: "load" });
      await page.waitForURL(`${base}/#films`);
      await page.locator("#films a[href=\"/films/the-truman-show\"], #films .filmRow").first().click();
      await page.waitForURL(`${base}/films/the-truman-show`);
      await page.locator(".articleShell").waitFor();
      results.push({
        mode: "hydrated-history",
        width,
        height,
        keyboardFocus: "passed",
        backForwardAndReentry: "passed",
      });
      checkpoint();
    } finally {
      await context.close();
    }
  }
  for (const fontDelayMs of [300, 700]) for (const [width, height] of [[320,568], [390,844], [430,932], [768,1024], [1280,800], [1440,900], [1920,1080]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    let delayedFonts = 0;
    try {
      await context.route("**/*.woff2", async route => {
        delayedFonts++;
        await new Promise(resolve => setTimeout(resolve, fontDelayMs));
        await route.continue();
      });
      const page = await context.newPage();
      page.on("pageerror", error => errors.push({ mode: "cold-anchor", width, error: error.message }));
      const targetId = "truman-article-camera-film";
      await page.goto(`${base}/films/the-truman-show?spoilers=full#${targetId}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      // The landing is a held line, not a single scroll: the product waits for the
      // document to stop being rebuilt and keeps re-aiming for up to 2.5 s, and
      // publishes the end of that hold as `data-reader-anchor="settled"` on the
      // root element. Wait for that, never for a guess: "top and scrollY stopped
      // changing for 320 ms" is equally true of the *wrong* landing while
      // hydration is still running. Measured on this head with three busy loops
      // on two cores, 1920x1080, 300 ms font delay: 2 of 6 runs were sampled
      // 234 px short at ~1.56 s and corrected at ~1.95 s, and the audit failed
      // although the reader ended exactly on the target.
      await page.waitForFunction(() => document.documentElement.dataset.readerAnchor === "settled", null, { timeout: 15000 })
        .catch(() => { throw new Error(`cold paragraph landing ${width}px: the initial anchor never published a settled landing (data-reader-anchor)`); });
      // `settled` is a state, not a verdict: read why the hold ended. A cold
      // landing whose hold ended on reader input, on a changed fragment or on
      // unmount is not the untouched landing this pass means to measure,
      // whatever the final geometry says.
      const signal = await page.evaluate(() => {
        const data = document.documentElement.dataset;
        return { state: data.readerAnchor, reason: data.readerAnchorReason ?? null, input: data.readerAnchorInput ?? null, aims: Number(data.readerAnchorAims ?? 0) };
      });
      assert.equal(signal.reason, "deadline", `cold paragraph landing ${width}px: the hold ended as ${JSON.stringify(signal)}, not on its deadline`);
      // Measure the settled end state, not a frame in the middle of the approach —
      // a frame sampled mid-approach says nothing about where the reader ends up.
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
      const geometry = await page.locator(`#${targetId}`).evaluate(element => ({
        top: element.getBoundingClientRect().top,
        expected: parseFloat(getComputedStyle(element).scrollMarginBlockStart) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
      }));
      assert.ok(delayedFonts > 0, "cold anchor must exercise actual delayed font requests");
      const drift = geometry.top - geometry.expected;
      // Known, tracked defect: the reader bootstrap scrolls in the same task that
      // resolves document.fonts.ready, before the font swap reaches layout, so the
      // paragraph can land above the viewport. Only that exact signature (scroll
      // stuck short of the target, i.e. negative drift) may be quarantined, and only
      // with an explicit issue reference. Underscroll stays fatal: it is not this defect.
      const defect = process.env.DMR_COLD_ANCHOR_DEFECT;
      if (Math.abs(drift) > 3 && defect && drift < 0) {
        knownDefects.push({ mode: "cold-anchor", width, height, fontDelayMs, drift, issue: defect, geometry });
        console.warn(
          `cold paragraph landing ${width}px matches known defect ${defect}: ${JSON.stringify(geometry)}`,
        );
        results.push({ mode: "cold-anchor", width, height, targetId, fontDelayMs, delayedFonts, geometry, signal, knownDefect: defect });
      } else {
        assert.ok(Math.abs(drift) <= 3, `cold paragraph landing ${width}px: ${JSON.stringify(geometry)}`);
        results.push({ mode: "cold-anchor", width, height, targetId, fontDelayMs, delayedFonts, geometry, signal });
      }
      checkpoint();
    } finally { await context.close(); }
  }
  for (const mode of ["no-js", "scripts-blocked"]) {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [768, 1024],
      [1280, 800],
      [1440, 900],
      [1920, 1080],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        javaScriptEnabled: mode !== "no-js",
        reducedMotion: "reduce",
      });
      let blocked = 0;
      if (mode === "scripts-blocked") {
        await context.route("**/*", (route) => {
          if (route.request().resourceType() === "script") {
            blocked++;
            return route.abort();
          }
          return route.continue();
        });
      }
      try {
        const page = await context.newPage();
        page.on("pageerror", (error) =>
          errors.push({ mode, width, error: error.message }),
        );
        const home = await page.goto(base, { waitUntil: "load" });
        assert.equal(home.status(), 200);
        assert.ok(await page.locator(".observatoryPromise").isVisible());
        assert.ok(await page.locator(".observatoryIntro").isVisible());
        const rawHome = await home.text();
        assert.doesNotMatch(
          rawHome,
          /Фиджи|Сильви|Край неба и дверь|\/film-stills\//,
        );
        const choose = page.getByRole("link", { name: /Выбрать фильм/ });
        assert.equal(await choose.getAttribute("href"), "#films");
        await choose.click();
        const film = page.locator('#films a[href="/films/the-truman-show"]');
        assert.ok(await film.isVisible());
        await film.click();
        await page.waitForURL(`${base}/films/the-truman-show`);
        await page.locator(".articleShell").waitFor();
        assert.equal(new URL(page.url()).search, "");
        assert.equal(await page.locator(".articleSection").count(), 1);
        let previousCount = 0;
        const readingTimes = [];
        for (const level of ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"]) {
          const suffix =
            level === "NONE" ? "" : `?spoilers=${level.toLowerCase()}`;
          const canonical = `${base}/films/the-truman-show${suffix}`;
          // Follow the real legacy redirect, including fragment inheritance.
          const response = await page.goto(
            `${base}/films/the-truman-show/article?spoilers=${level}#article-top`,
            { waitUntil: "load" },
          );
          assert.equal(response.status(), 200);
          assert.equal(page.url(), `${canonical}#article-top`);
          assert.equal(await page.locator("main h1").count(), 1);
          const sections = await page.locator(".articleSection").count();
          assert.ok(
            sections > previousCount,
            `${level}: more consent must open more chapters`,
          );
          previousCount = sections;
          const readingTime = { level, sections,
            byline: await page.locator(".articleByline").innerText(),
            readingNote: await page.locator(".articleReadingNote").innerText() };
          readingTimes.push(readingTime);
          assert.ok(await page.locator(".articleStandfirst").isVisible());
          assert.equal(
            await page
              .locator(".articleHeaderLinks a")
              .first()
              .getAttribute("href"),
            `/films/the-truman-show/dive${level === "NONE" ? "" : `?act=sirius&spoilers=${level.toLowerCase()}`}`,
          );
          const contextSources = page.locator(".articleContextSources");
          for (const source of await contextSources.all()) {
            assert.ok(await source.isVisible(), "contextual bibliography is visible without opening proof details");
            assert.ok(await source.locator("a[href]").count() > 0, "context source resolves to a real bibliography link");
            assert.equal(await source.evaluate(element => Boolean(element.closest("details"))), false,
              "context is separate from collapsed scene evidence");
          }
          // Exercise the real route -> FilmArticleReading -> ArticleView boundary.
          // Stable reviewed claims, not a count that can stay green with an empty
          // evidence map. The original NONE paragraph must resolve at every level;
          // the MAJOR paragraph must appear only after the reader grants consent.
          const evidenceCases = [
            { paragraph: "truman-article-method-1", ids: ["truman-ev-light"], allowed: true },
            { paragraph: "truman-article-cast-meryl", ids: ["truman-ev-cocoa-subtitles", "truman-ev-knife-call"],
              allowed: ["MAJOR", "ENDING", "FULL"].includes(level) },
          ];
          for (const { paragraph, ids, allowed } of evidenceCases) {
            assert.equal(await page.locator(`#${paragraph}`).count(), allowed ? 1 : 0,
              `${level}: projected paragraph ${paragraph}`);
            if (!allowed) continue;
            const support = page.locator(`#${paragraph} + .claimLedger + details.articleSupport`);
            assert.equal(await support.count(), 1,
              `${level}: ${paragraph} must retain its adjacent evidence disclosure`);
            const hrefs = await support.locator("a[href]").evaluateAll(links =>
              links.map(link => link.getAttribute("href")).filter(href => href && href.includes("#evidence-")));
            const targets = hrefs.map(href => new URL(href, base));
            assert.deepEqual(targets.map(url => url.hash.slice("#evidence-".length)).sort(), [...ids].sort(),
              `${level}: ${paragraph} must expose its exact reviewed support IDs`);
            for (const url of targets) {
              assert.equal(url.origin, new URL(base).origin);
              assert.equal(url.pathname, "/films/the-truman-show");
              assert.deepEqual(url.searchParams.getAll("spoilers"), level === "NONE" ? [] : [level.toLowerCase()],
                `${level}: evidence link must preserve consent`);
              assert.equal(await page.locator(`[id="${url.hash.slice(1)}"]`).count(), 1,
                `${level}: evidence target must exist exactly once`);
            }
          }
          const raw = await response.text();
          const hasKitchen = ["MAJOR", "ENDING", "FULL"].includes(level);
          const hasEnding = ["ENDING", "FULL"].includes(level);
          for (const [id, allowed] of [
            ["truman-ev-knife-call", hasKitchen],
            ["truman-ev-escape", hasEnding],
          ]) {
            assert.equal(
              raw.includes(id),
              allowed,
              `${level}: ${id} payload boundary`,
            );
          }
          assert.equal(raw.includes("FilmPlotHub"), level === "FULL");
          const comparison = page.locator("#truman-comparison");
          assert.equal(await comparison.count(), hasEnding ? 1 : 0);
          const appendix = page.locator("#film-evidence-appendix");
          assert.equal(await appendix.getAttribute("open"), null);
          // Native disclosure remains reachable even without any scripts.
          await appendix.locator(":scope > summary").click();
          assert.equal(await appendix.getAttribute("open"), "");
          if (hasEnding) {
            assert.ok(await comparison.isVisible());
            assert.match(await comparison.innerText(), /Вацлав Гавел/);
            assert.equal(
              await comparison.locator('input[type="radio"]:disabled').count(),
              6,
            );
          }
          const geometry = await page.evaluate(() => ({
            width: innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
          }));
          assert.ok(
            geometry.scrollWidth <= geometry.width + 1,
            JSON.stringify(geometry),
          );
          results.push({
            mode,
            width,
            height,
            level,
            sections,
            readingTime,
            legacyRedirect: "passed",
            appendix: "passed",
            overflow: false,
          });
          checkpoint();
        }
        validateProjectedReadingTimes(readingTimes);
        if (mode === "scripts-blocked")
          assert.ok(blocked > 0, "script blocking was not exercised");
      } finally {
        await context.close();
      }
    }
  }
  assert.deepEqual(errors, []);
  completed = true;
} catch (error) {
  errors.push({ error: String(error?.stack ?? error) });
  throw error;
} finally {
  await browser.close();
  checkpoint();
}
console.log(
  `Canonical reader: ${results.length} level/viewport/mode journeys passed. Native AT not tested.`,
);
if (knownDefects.length > 0)
  console.log(
    `Canonical reader: ${knownDefects.length} cold-anchor landing(s) quarantined under ${knownDefects[0].issue}: ${knownDefects.map(item => `${item.width}px drift ${Math.round(item.drift)}`).join(", ")}`,
  );
