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
// GAUGE §AR.1: the audit used to be fall-through — the first failing assert
// aborted the whole run, so a flaky cold-anchor landing hid every later arm
// (the evidence block never executed). Failures are now collected per journey
// and reported together. Pass criteria are unchanged: any failure still exits
// non-zero, and `completed` still requires a clean run.
const failures = [];
let completed = false;
function checkpoint() {
  writeFileSync(
    `${out}/report.json`,
    JSON.stringify({ base, completed, results, failures, errors }, null, 2),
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
      // РЕД.60 — the canonical home #films target is the cover reel (.coverReelLink),
      // not the catalog .filmRow list (which lives on /films). Same staleness as the
      // accessibility-audit keyboard assertion fixed in РЕД.57.
      assert.ok((await page.locator("#films .coverReelLink").count()) > 0);
      assert.equal(await page.locator(".articleShell").count(), 0);
      if (width === 390 || width === 1440)
        await page.screenshot({ path: `${out}/home-back-${width}.png` });
      await page.goForward({ waitUntil: "load" });
      await page.waitForURL(`${base}/films/the-truman-show`);
      await page.locator(".articleShell").waitFor();
      await page.goBack({ waitUntil: "load" });
      await page.waitForURL(`${base}/#films`);
      await page.locator("#films .coverReelLink").first().click();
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
    } catch (error) {
      failures.push({ mode: "hydrated-history", width, error: String(error?.message ?? error) });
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
      // Оконный assert (запрошен GAUGE §AI): одного среза на fonts.ready+2rAF
      // недостаточно — он не видит уход цели ПОСЛЕ приземления (рефлов свопа,
      // снятие оглавления над целью). Мерим каждый кадр от первого кадра
      // приземления до конца окна. Допуск тот же — 3px, ничего не ослаблено.
      await page.addInitScript(id => {
        const state = { everArrived: false, arrivedAtMs: null, maxAfterArrival: 0, worstDelta: 0, worstAtMs: null, frames: 0, cls: 0, maxSourceShift: 0 };
        window.__canonicalWindow = state;
        // The apparatus is part of the measurement. GAUGE §AJ5 showed a per-frame
        // sampler perturbs event order; measured here, the direction is not fixed:
        // at 1440px the rAF sampler alone caught the 307px excursion 0/3, while
        // rAF plus this sources observer caught it 3/3. The observer alone caught
        // 0/3 — layout-shift sources do not carry this class at all. So both
        // signals are kept and asserted, and the apparatus is recorded.
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (entry.hadRecentInput) continue;
            state.cls += entry.value;
            const element = document.getElementById(id);
            if (!element) continue;
            for (const source of entry.sources ?? []) {
              const node = source.node;
              if (!node) continue;
              if (node === element || element.contains(node) || (node.contains && node.contains(element))) {
                const moved = Math.abs((source.currentRect?.y ?? 0) - (source.previousRect?.y ?? 0));
                if (moved > state.maxSourceShift) state.maxSourceShift = moved;
              }
            }
          }
        }).observe({ type: "layout-shift", buffered: true });
        const tick = () => {
          const element = document.getElementById(id);
          if (element) {
            const expected = parseFloat(getComputedStyle(element).scrollMarginBlockStart)
              + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
            const delta = element.getBoundingClientRect().top - expected;
            state.frames++;
            if (!state.everArrived) {
              if (Math.abs(delta) <= 3) { state.everArrived = true; state.arrivedAtMs = performance.now(); }
            } else if (Math.abs(delta) > state.maxAfterArrival) {
              state.maxAfterArrival = Math.abs(delta);
              state.worstDelta = delta;
              state.worstAtMs = performance.now();
            }
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, targetId);
      await page.goto(`${base}/films/the-truman-show?spoilers=full#${targetId}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const geometry = await page.locator(`#${targetId}`).evaluate(element => ({
        top: element.getBoundingClientRect().top,
        expected: parseFloat(getComputedStyle(element).scrollMarginBlockStart) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
      }));
      assert.ok(delayedFonts > 0, "cold anchor must exercise actual delayed font requests");
      assert.ok(Math.abs(geometry.top - geometry.expected) <= 3, `cold paragraph landing ${width}px: ${JSON.stringify(geometry)}`);
      await page.waitForTimeout(Number(process.env.CANONICAL_WINDOW_TAIL_MS ?? 2500));
      const landingWindow = await page.evaluate(() => {
        const state = window.__canonicalWindow;
        return {
          everArrived: state.everArrived,
          arrivedAtMs: state.arrivedAtMs === null ? null : +state.arrivedAtMs.toFixed(1),
          frames: state.frames,
          maxAfterArrival: +state.maxAfterArrival.toFixed(4),
          worstDelta: +state.worstDelta.toFixed(4),
          worstAtMs: state.worstAtMs === null ? null : +state.worstAtMs.toFixed(1),
          coldCls: +state.cls.toFixed(4),
          maxSourceShift: +state.maxSourceShift.toFixed(4),
          apparatus: "raf+layout-shift-sources",
        };
      });
      assert.ok(landingWindow.frames > 0, `cold paragraph window sampled no frames ${width}px`);
      assert.ok(landingWindow.everArrived, `cold paragraph never arrived ${width}px @${fontDelayMs}ms: ${JSON.stringify(landingWindow)}`);
      assert.ok(
        landingWindow.maxAfterArrival <= 3,
        `cold paragraph left the landing window ${width}px @${fontDelayMs}ms: ${JSON.stringify(landingWindow)}`,
      );
      assert.ok(
        landingWindow.maxSourceShift <= 3,
        `cold paragraph target was itself shifted ${width}px @${fontDelayMs}ms: ${JSON.stringify(landingWindow)}`,
      );
      results.push({ mode: "cold-anchor", width, height, targetId, fontDelayMs, delayedFonts, geometry, landingWindow });
      checkpoint();
    } catch (error) {
      failures.push({ mode: "cold-anchor", width, fontDelayMs, error: String(error?.message ?? error) });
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
      } catch (error) {
        failures.push({ mode, width, error: String(error?.message ?? error) });
        checkpoint();
      } finally {
        await context.close();
      }
    }
  }
  assert.deepEqual(errors, []);
  if (failures.length > 0) {
    throw new Error(
      `${failures.length} journey(s) failed:\n${failures
        .map(f => `  - ${f.mode} ${f.width}px${f.fontDelayMs ? ` @${f.fontDelayMs}ms` : ""}: ${f.error}`)
        .join("\n")}`,
    );
  }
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
