import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, firefox, webkit } from "playwright-core";
import axe from "axe-core";
import { calibrateRenderedContrast } from "./lib/contrast-calibration.mjs";
import { renderedContrast, restrictContrastToTargets } from "./lib/rendered-contrast.mjs";
import { workflowError } from "./lib/audit-report.mjs";

const require = createRequire(import.meta.url);
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const out = "a11y-report";
const engines = { chromium, firefox, webkit };
const selected = (process.env.A11Y_BROWSERS ?? "chromium,firefox,webkit").split(",");
const routes = ["/", "/films", "/films/the-truman-show?spoilers=ENDING", "/films/the-truman-show?spoilers=full", "/films/the-truman-show/making"];
// Every navigation and networkidle wait below previously inherited Playwright's
// DEFAULT_PLAYWRIGHT_TIMEOUT of 30 s (verified in playwright-core's
// TimeoutSettings, not assumed). With 3 engines x 2 widths x 5 routes that is up
// to 15 minutes of stalls on top of a normal 5-6 minute scan — and on CI
// 48088536282 this job was killed at its 20-minute cap having never finished,
// after every earlier run of the same commit range completed in 5-6 minutes.
// The cap ate the whole job, including the `if: always()` steps that publish the
// evidence, so the failure retained nothing.
//
// A lower idle bound makes a stalled page fail fast and SAY so, instead of
// consuming the budget quietly. It is not a relaxation: nothing that used to
// pass can now fail, because 30 s of networkidle was never a passing state in
// this app — it is local, and every normal scan settles in seconds.
// 15 s navigation / 8 s idle: against the 30 page-loads in this matrix the
// pathological worst case is 30 x 23 s = 11.5 min, which fits the 20-minute job
// with room to publish. Both are far above any observed success — the whole
// three-engine scan finishes in 5-6 minutes, so no individual page takes seconds.
const NAVIGATION_TIMEOUT_MS = 15000;
const IDLE_TIMEOUT_MS = 8000;
// Interaction waits: 60 s. The reading-outline scroll-spy on the full-article
// route twice outgrew its ceiling under hosted load (8 s then 30 s —
// waitForFunction for aria-current=location after scrolling to the last
// section; runs 48190382927 and 48237682419). The ceiling names hangs; it must
// sit above the healthy tail like every other bound in this audit. Residual
// suspicion if it fires again at 60 s: the observer-latch class LOGOS §25-26
// audited elsewhere in the tree (bottom-of-page scroll can't reach the target),
// which would be a product fix in reading-outline, not a bound.
const INTERACTION_TIMEOUT_MS = 60000;
// A single browser+width pass must not outlive its share of the job. 3 engines x
// 2 widths x 5 routes normally finish in 5-6 minutes total; this bounds the
// pathological case so the job can still publish what it learned.
const CONTEXT_BUDGET_MS = 150000;

// The job that runs this has a 20-minute cap, and on CI 48088536282 and
// 48098158248 it hit that cap — which killed the `if: always()` publish and
// upload steps too, so the failure retained NOTHING. Bounding the navigation
// (commit 0bb15ff) did not stop it: page.evaluate ignores setDefaultTimeout
// entirely, so the per-route assertion and scan awaits are unbounded, and any
// one of them can stall.
//
// Rather than guess which await hangs, this watchdog guarantees the audit
// FINISHES with evidence: it writes whatever it has, names the route it was on,
// and exits non-zero. Exiting is not passing — the job stays red — but the next
// run will say which engine, width and route was in flight.
const AUDIT_BUDGET_MS = Number(process.env.A11Y_BUDGET_MS ?? 330 * 60 * 1000);
// A route may not exceed this. The calibration ladder against hosted truth:
// 20 s redlined healthy routes (48164999538); 60 s redlined the heavy
// projections in rendered-contrast mode (48175895286); 180 s still redlined
// the full-article visit on webkit, the slowest engine (48190382927 and the
// 1cac012b sweep: webkit's healthy contrast sweep measures ~20 min where
// chromium's and firefox's measure ~10, implying a ~300-400 s heaviest visit).
// A route VISIT here is goto + settle + ~10 state scans + interaction asserts,
// not one scan. 600 s sits ~2x above the healthy envelope and names a genuine
// hang within ten minutes instead of ending the audit. 30 routes x 600 s stays
// under the audit budget (the axe-audit-budget test pins that arithmetic).
const ROUTE_BUDGET_MS = Number(process.env.A11Y_ROUTE_BUDGET_MS ?? 600000);

/** Reject if `work` outlives its budget. The work keeps running and is abandoned. */
function withRouteBudget(label, work, budgetMs) {
  let timer;
  const expiry = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label}: route exceeded its ${budgetMs} ms budget`)), budgetMs);
  });
  return Promise.race([work(), expiry]).finally(() => clearTimeout(timer));
}
const auditStarted = Date.now();
let currentEngine = null, currentTarget = null;

const report = { requestedBrowsers: selected, revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(), axe: axe.version,
  playwright: require("playwright-core/package.json").version, results: [], failures: [] };
mkdirSync(out, { recursive: true });

function failure(message) {
  report.failures.push(message);
  console.error(process.env.GITHUB_ACTIONS === "true" ? workflowError(message) : message);
}

function writeEvidence() {
  clearTimeout(watchdog);
  writeFileSync(`${out}/summary.json`, JSON.stringify(report, null, 2));
}
const watchdog = setTimeout(() => {
  const elapsedMs = Date.now() - auditStarted;
  const where = `${currentEngine ?? "startup"} / ${currentTarget ?? "between routes"}`;
  const message = `axe audit exceeded its ${AUDIT_BUDGET_MS} ms budget after ${elapsedMs} ms, in flight: ${where}. ` +
    `Exiting non-zero with the results collected so far so the job can publish them instead of losing them to the cap.`;
  report.failures.push(message);
  try { writeEvidence(); } catch { /* the exit code below is what matters */ }
  console.error(process.env.GITHUB_ACTIONS === "true" ? workflowError(message) : message);
  // A hung browser is a failed audit, never a pass: exit non-zero explicitly
  // rather than letting the event loop drain.
  process.exit(1);
}, AUDIT_BUDGET_MS);
// The timer MUST stay ref'd. Measured while writing this: with `.unref()` a
// process whose only remaining work is a hung await exits on "unsettled
// top-level await" (exit 13) and records no failure at all — strictly worse than
// the cap it was meant to survive, because it fails without evidence. It is
// cleared on the clean path below, so it never delays a successful run.

for (const name of selected) {
  currentEngine = name;
  let browser;
  try {
    assert.ok(engines[name], `Unknown browser: ${name}`);
    browser = await engines[name].launch({
      ...(name === "chromium" && process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
    });
    if (process.env.A11Y_RENDERED_CONTRAST === "true") {
      report.results.push({ browser: name, version: browser.version(), width: 390, route: "synthetic harness only", state: "rendered-calibration",
        scope: "synthetic fixtures, not product scans", file: `${name}-calibration.json` });
      await calibrateRenderedContrast(browser, out, name);
    }
    for (const width of [1440, 390]) {
      for (const [index, route] of routes.entries()) {
        const id = `${name}-${width}-${index}`;
        currentTarget = `${width}px ${route}`;
        const context = await browser.newContext({ viewport: { width, height: 900 }, locale: "ru-RU" });
        // Explicit bounds rather than Playwright's invisible defaults: the same
        // numbers everywhere, and a stall names itself. Navigation and the
        // networkidle settle keep their tight bounds; INTERACTION waits keep the
        // 30 s default the audit historically passed with — bounding them at the
        // settle-timeout (8 s) cut real interactions short (run 48190382927:
        // the reading-outline scroll-spy on ?spoilers=full needs longer than a
        // settle wait under load). The outer hang detector is the route budget.
        context.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT_MS);
        context.setDefaultTimeout(INTERACTION_TIMEOUT_MS);
        const contextStarted = Date.now();
        const page = await context.newPage();
        const errors = [];
        const failuresBefore = report.failures.length;
        page.on("pageerror", error => errors.push(error.message));
        // Each route is bounded as a unit. Measured on 48136086616 and
        // 48123150060: the audit hung on `/films/the-truman-show/making` at 390px
        // in BOTH webkit and chromium, and /making is the one route that runs the
        // 390px menu block — where waitForFunction waits for a frame that a busy
        // page may never deliver. page.evaluate and waitForFunction ignore
        // setDefaultTimeout, so without this a single route can consume the whole
        // budget. Timing out here turns a silent hang into a named failure and the
        // audit continues to the remaining routes.
        try {
          await withRouteBudget(`${id} ${route}`, async () => {
          const response = await page.goto(base + route, { timeout: NAVIGATION_TIMEOUT_MS });
          assert.ok(response?.ok(), `${route}: HTTP ${response?.status()}`);
          assert.ok(Date.now() - contextStarted < CONTEXT_BUDGET_MS,
            `${route}: this context exceeded its ${CONTEXT_BUDGET_MS} ms budget before settling`);
          await page.waitForLoadState("networkidle", { timeout: IDLE_TIMEOUT_MS });
          await page.evaluate(() => document.fonts.ready);
          if (route.includes("/films/the-truman-show?")) {
            // Audit the settled interactive state; the no-script fallback is
            // independently exercised by reader-regression.mjs.
            await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
          }
          assert.equal(await page.locator("main h1").count(), 1, "one main heading");
          assert.equal(await page.locator("html").getAttribute("lang"), "ru");
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "page reflow");

          // Scan the whole document, not just main. Preserve every axe result.
          const scan = async (state, scope = "document") => {
            // Axe samples computed colors at one instant. A disclosure that is
            // still fading in would be judged mid-transition at ~1.9:1. Wait for
            // finite entrance animations to finish, never for infinite ones and
            // never by forcing styles; the settled colors are the real ones.
            await page.waitForFunction(root => {
              const element = root === "document" ? document.documentElement : document.querySelector(root);
              if (!element) return true;
              const running = element.getAnimations({ subtree: true }).filter(animation =>
                animation.playState === "running" && Number.isFinite(animation.effect?.getComputedTiming().endTime));
              return running.length === 0;
            }, scope, { timeout: 5000 }).catch(() => {});
            await page.addScriptTag({ content: axe.source });
            const result = await page.evaluate(async scope => window.axe.run(scope === "document" ? document : document.querySelector(scope), {
              runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
              // In axe 4.11 this WCAG 2.5.3 rule is tagged experimental and
              // omitted by default even when wcag21a is selected. Keep it
              // enabled explicitly on both old and new axe versions.
              rules: { "label-content-name-mismatch": { enabled: true } },
            }), scope);
            if (scope === "document") {
              assert.ok([...(result.passes ?? []), ...(result.violations ?? []), ...(result.incomplete ?? []), ...(result.inapplicable ?? [])]
                .some(rule => rule.id === "label-content-name-mismatch"), "label-in-name rule must actually be selected");
            }
            writeFileSync(`${out}/${id}-${state}.json`, JSON.stringify(result, null, 2));
            const review = result.incomplete.map(rule => ({ rule: rule.id, nodes: rule.nodes.length,
              reasons: [...new Set(rule.nodes.flatMap(node => [...node.any, ...node.all, ...node.none].map(check => check.message)))] }));
            report.results.push({ browser: name, version: browser.version(), width, route, url: page.url(), state, scope,
              violations: result.violations.length, review, file: `${id}-${state}.json` });
            for (const rule of result.violations) failure(`${id}/${state}: ${rule.id}: ${JSON.stringify(rule.nodes.map(node => ({ target: node.target, summary: node.failureSummary })))}`);
            if (process.env.A11Y_RENDERED_CONTRAST === "true") {
              const comparisonOnly = route.endsWith("?spoilers=ENDING") && scope === "document" && state === "appendix-open";
              // The full film page is axe-scanned above. Its additional rendered
              // assessment is explicitly limited to the new comparison so a
              // multi-hour full-page sweep is not misreported as completed.
              const contrastResult = comparisonOnly ? await page.evaluate(async () => window.axe.run(document.querySelector("#truman-comparison"), {
                runOnly: { type: "rule", values: ["color-contrast"] },
              })) : result;
              if (comparisonOnly) writeFileSync(`${out}/${id}-${state}-comparison-axe.json`, JSON.stringify(contrastResult, null, 2));
              const nodes = contrastResult.incomplete.filter(rule => rule.id === "color-contrast").flatMap(rule => rule.nodes);
              if (nodes.length) {
                const bounded = restrictContrastToTargets(scope, comparisonOnly);
                const assessment = await renderedContrast(page, nodes, `${out}/paint-pairs`, `${id}-${state}`, { restrictToTargetBounds: bounded });
                const file = `${id}-${state}-rendered.json`;
                writeFileSync(`${out}/${file}`, JSON.stringify({ violations: [], incomplete: [], actions: [{ label: "finite rendered contrast assessment", assessment }] }, null, 2));
                const coverage = comparisonOnly ? "comparison section only" : scope === "document" ? "whole-document targets" : `${scope} only`;
                report.results.push({ browser: name, version: browser.version(), width, route, state: `${state}-rendered-contrast`, scope: `${coverage}: paired native renderer text-range backgrounds`, file, needsReview: !assessment.pass });
                if (!assessment.pass) failure(`${id}/${state}: rendered contrast requires review: ${assessment.ranges.filter(range => !range.pass).length} ranges, ${assessment.missing.length} missing owners, tileLimit=${assessment.tileLimit}`);
              }
            }
          };
          await scan("page");
          await page.screenshot({ path: `${out}/${id}.png` });

          if (route.endsWith("?spoilers=ENDING")) {
            const appendix = page.locator(".filmReadingAppendix");
            await appendix.locator(":scope > summary").focus();
            await page.keyboard.press("Enter");
            assert.ok(await appendix.evaluate(el=>el.open), "appendix opens by keyboard");
            await scan("appendix-open");
            // These newly navigable controls lie outside the comparison-only
            // rendered assessment of the long film page. Audit their real,
            // keyboard-open state separately, without claiming the whole page.
            await scan("reading-paths", ".filmReadingPaths");
            const wrap = page.locator(".filmSceneTableWrap");
            await wrap.evaluate(el => { el.scrollLeft = 0; });
            const row = page.locator("#scene-truman-sc-day-10909");
            const disclosure = row.locator(".filmSceneSupports");
            await disclosure.locator("summary").focus();
            await page.keyboard.press("Enter");
            assert.ok(await disclosure.evaluate(el => el.open), "scene evidence opens by keyboard");
            assert.ok(await disclosure.locator("a").first().isVisible(), "visible scene has a reachable evidence link");
            // The disclosure now lives in the row header, visible on mobile
            // without scrolling. Assess this open control itself, not the full row.
            await scan("scene-links-open", "#scene-truman-sc-day-10909 .filmSceneSupports");
            await disclosure.locator("summary").focus();
            await page.keyboard.press("Enter");
            await wrap.evaluate(el => { el.scrollLeft = 0; });
          }
          if (route.endsWith("/making")) {
            const citation = page.locator(".productionParagraph a.textRef").first();
            await citation.focus();
            await page.keyboard.press("Enter");
            const note = page.locator("dialog.readingNote[open]");
            await note.waitFor();
            assert.ok(await note.locator('a[href^="https:"]').first().isVisible(), "the original is reachable");
            await scan("production-claim-open", ".readingNote[open]");
            await page.keyboard.press("Escape");
            await note.waitFor({ state: "hidden" });
            assert.ok(await citation.evaluate(el => el === document.activeElement));
          }

          if (route === "/") {
            assert.equal(await page.locator(".siteHeader a[href$='/dive']").count(),0,"no film-specific global navigation");
            assert.equal(await page.locator(".lensStageSection,.characterGrid,.articleSection").count(),0,"journal is not a film dossier");
            const choose = page.getByRole("link",{name:/Выбрать фильм/});
            await choose.focus();
            await page.keyboard.press("Enter");
            await page.waitForURL(url=>url.hash==="#films");
            assert.ok(await page.locator("#films a.filmRow").first().isVisible(),"published film can be selected by keyboard");
            await scan("journal-selection","#films");
          }
          if (width === 390) {
            const menu = page.locator(".menuButton");
            await menu.focus();
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => document.querySelector(".menuButton")?.getAttribute("aria-expanded") === "true");
            await scan("menu-open", ".siteHeader");
            await page.keyboard.press("Escape");
            assert.equal(await menu.getAttribute("aria-expanded"), "false");
            assert.ok(await menu.evaluate(el => el === document.activeElement), "menu focus restored");
          }

          if (route.endsWith("?spoilers=full")) {
            const sectionCount = await page.locator(".articleSection").count();
            const hiddenId = await page.locator(".articleSection").last().getAttribute("id");
            const outline = page.getByRole("button", { name: /^Разделы \d{2,} — оглавление статьи$/ });
            assert.ok(await outline.locator(".readingOutlineWord").isVisible());
            assert.equal((await outline.locator(".readingOutlineWord").textContent())?.trim(), "Разделы");
            const position = await outline.locator(".readingOutlinePosition").textContent();
            assert.equal((await outline.textContent())?.replace(/\s+/g, " ").trim(), `Разделы ${position}`);
            assert.equal(await outline.getAttribute("aria-label"), `Разделы ${position} — оглавление статьи`);
            assert.ok(await page.evaluate(() => {
              const title = document.querySelector('.articleTitle');
              const controls = document.querySelector('.filmReadingAppendix .spoilerControl');
              return Boolean(title && controls && (title.compareDocumentPosition(controls) & Node.DOCUMENT_POSITION_FOLLOWING));
            }), "reading opens with the title, not five spoiler buttons");
            // Check both directions across long sections, not a forced active state.
            for (const index of [sectionCount - 1, 0]) {
              const section = page.locator('.articleSection').nth(index);
              const id = await section.getAttribute('id');
              await section.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
              await page.waitForFunction(id => document.querySelector(`.readingOutlinePanel a[href="#${id}"]`)?.getAttribute('aria-current') === 'location', id);
            }
            if (width === 1440) {
              await page.setViewportSize({ width: 900, height: 320 });
              for (const index of [sectionCount - 1, Math.floor(sectionCount / 2), 0]) {
                const section = page.locator('.articleSection').nth(index);
                const id = await section.getAttribute('id');
                await section.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
                await page.waitForFunction(id => document.querySelector(`.readingOutlinePanel a[href="#${id}"]`)?.getAttribute('aria-current') === 'location', id);
              }
              await outline.focus(); await page.keyboard.press('Enter');
              await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true');
              assert.ok(await page.locator('.readingOutlinePanel').evaluate(el => {
                const r = el.getBoundingClientRect();
                return r.x >= 0 && r.y >= document.querySelector(".siteHeader").getBoundingClientRect().bottom && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
              }), "landscape contents panel fits the viewport");
              await page.screenshot({ path: `${out}/${id}-landscape-outline.png` });
              await page.keyboard.press('Escape');
              await page.setViewportSize({ width, height: 900 });
            }
            const analysis = page.locator('.articleAnalysis');
            if (await analysis.count()) {
              await analysis.locator('summary').focus();
              await page.keyboard.press('Enter');
              assert.ok(await analysis.evaluate(el => el.open), "canonical decision map opens natively");
              assert.ok(await analysis.locator('.filmDecisionOptions article').count());
              const counter = analysis.locator('.filmCounterevidence');
              if (await counter.count()) {
                assert.equal(await counter.evaluate(el => getComputedStyle(el).color),
                  await page.locator('.articleStandfirst').evaluate(el => getComputedStyle(el).color),
                  'counterevidence computed ink-2 survives the module paragraph cascade');
              }
              await scan('decision-open', '.articleAnalysis');
              await page.keyboard.press('Enter');
              assert.equal(await analysis.evaluate(el => el.open), false);
            }
            const context = page.locator('#article-verdict .articleQualifications');
            if (await context.count()) {
              await context.locator('summary').focus();
              await page.keyboard.press('Enter');
              assert.ok(await context.evaluate(el => el.open), "native qualifications disclosure opens by keyboard");
              assert.ok(await context.locator('li').count(), "canonical qualifications rendered");
              await page.keyboard.press('Enter');
              assert.equal(await context.evaluate(el => el.open), false);
            }
            await page.locator('.articleSection').last().evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
            await page.waitForFunction(() => document.querySelector('.readingOutlinePanel a:last-child')?.getAttribute('aria-current') === 'location');
            const readingPosition = await page.evaluate(() => scrollY);
            // Playwright's programmatic focus() can itself scroll a sticky
            // header's original flow box into view. Focus without scrolling so
            // this assertion measures opening, not that setup side effect.
            await outline.evaluate(el => el.focus({ preventScroll: true }));
            assert.ok(await outline.evaluate(el => document.activeElement === el), "contents trigger received focus");
            await page.keyboard.press('Enter');
            await page.waitForFunction(() => {
              const panel = document.querySelector('.readingOutlinePanel');
              const item = panel.querySelector('[aria-current="location"]');
              const heading = panel.querySelector('.readingOutlineHeading');
              return !panel.hidden && item.getBoundingClientRect().top >= heading.getBoundingClientRect().bottom - 1 &&
                item.getBoundingClientRect().bottom <= panel.getBoundingClientRect().bottom + 1;
            });
            const afterOpening = await page.evaluate(() => scrollY);
            assert.ok(Math.abs(afterOpening - readingPosition) <= 3,
              `opening contents must not noticeably move the article: ${readingPosition} → ${afterOpening}`);
            await page.keyboard.press('Escape');
            // Also exercise a real mouse input at the already-visible sticky
            // control, without a locator's automatic scrolling.
            const triggerBox = await outline.boundingBox();
            assert.ok(triggerBox, "contents trigger is visible after the jump");
            await page.mouse.click(triggerBox.x + triggerBox.width / 2, triggerBox.y + triggerBox.height / 2);
            await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true');
            const afterClick = await page.evaluate(() => scrollY);
            assert.ok(Math.abs(afterClick - readingPosition) <= 3,
              `clicking contents must not noticeably move the article: ${readingPosition} → ${afterClick}`);
            await page.keyboard.press('Escape');
            await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));

            if (width === 1440) {
              // Escape correctly restores keyboard focus. Move it naturally
              // before testing mouse-only dismissal; focused contents stay open.
              await page.keyboard.press("Tab");
              assert.ok(await outline.evaluate(el => !el.closest(".readingOutline").contains(document.activeElement)));
              // The preceding physical click left the pointer over the trigger;
              // leave first so hover below genuinely emits pointerenter.
              await page.mouse.move(1, 100);
              await outline.hover();
              await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true');
              await page.mouse.move(1, 100);
              await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'false');
            }
            await outline.focus();
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true');
            assert.equal(await outline.getAttribute("aria-expanded"), "true");
            await page.keyboard.press("Escape");
            await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'false');
            assert.equal(await outline.getAttribute("aria-expanded"), "false");
            assert.ok(await outline.evaluate(el => el === document.activeElement), "outline focus restored");
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => document.querySelector('.readingOutlineTrigger')?.getAttribute('aria-expanded') === 'true');
            assert.ok(await page.locator('.readingOutlinePanel').evaluate(el => {
              const rect = el.getBoundingClientRect();
              return rect.left >= 0 && rect.right <= innerWidth + 1 && rect.top >= 0 && rect.bottom <= innerHeight + 1;
            }), "open outline fits the actual viewport");
            await scan("outline-open", ".readingOutline");
            const link = page.locator(".articleOutline a").first();
            await link.focus();
            await page.keyboard.press("Enter");
            await page.waitForFunction(() => {
              const section = document.getElementById(location.hash.slice(1));
              const heading = section?.querySelector("h2");
              if (!heading) return false;
              const top = heading.getBoundingClientRect().top;
              return top >= document.querySelector(".siteHeader").getBoundingClientRect().bottom - 1 && top < innerHeight;
            });
            const measurements = page.locator("#truman-article-craft-windows");
            await measurements.locator(":scope > summary").focus();
            await page.keyboard.press("Enter");
            assert.ok(await measurements.evaluate(el=>el.open),"native measurement disclosure opens by keyboard");
            await scan("measurements-open", "#truman-article-craft-windows");
            const viewport = measurements.locator(".articleTableViewport").first();
            assert.equal(await viewport.getAttribute("role"), "region");
            assert.ok(await viewport.locator('th[scope="col"]').count());
            assert.ok(await viewport.locator('th[scope="row"]').count());
            const cell = viewport.locator("td").first();
            const originalCell = await cell.evaluate(el => ({ text: el.textContent, whiteSpace: el.style.getPropertyValue("white-space"), priority: el.style.getPropertyPriority("white-space") }));
            // A deliberately unbreakable synthetic value must create overflow on
            // wide screens too; ordinary article data is now allowed to wrap.
            await cell.evaluate(el => { el.textContent = "1234567890".repeat(30); el.style.setProperty("white-space", "nowrap"); });
            assert.ok(await viewport.evaluate(el => el.scrollWidth > el.clientWidth), "synthetic input actually overflows the local region");
            await page.mouse.click(1, 100);
            await viewport.focus();
            await page.keyboard.press("Shift+Tab");
            assert.ok(await viewport.evaluate(el => el !== document.activeElement), "Tab leaves viewport");
            await page.keyboard.press("Tab");
            assert.ok(await viewport.evaluate(el => el === document.activeElement && getComputedStyle(el).outlineStyle !== "none"), "visible native keyboard focus");
            await page.keyboard.press("ArrowRight");
            await page.waitForFunction(() => document.querySelector(".articleTableViewport").scrollLeft > 0);
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "wide data scrolls locally");
            await page.screenshot({ path: `${out}/${id}-table-input-stress.png` });
            await cell.evaluate((el, original) => {
              el.textContent = original.text;
              if (original.whiteSpace) el.style.setProperty("white-space", original.whiteSpace, original.priority);
              else el.style.removeProperty("white-space");
            }, originalCell);
            const appendix = page.locator(".filmReadingAppendix");
            if (!(await appendix.evaluate(el=>el.open))) {
              await appendix.locator(":scope > summary").focus();
              await page.keyboard.press("Enter");
              assert.ok(await appendix.evaluate(el=>el.open),"appendix opens by keyboard");
            }
            await appendix.locator(".spoilerOption").first().click();
            await page.waitForFunction(count => document.querySelectorAll(".articleSection").length < count, sectionCount);
            await page.waitForLoadState("networkidle");
            assert.equal(await page.locator(`[id="${hiddenId}"]`).count(), 0, "hidden spoiler section absent from DOM");
            await scan("spoilers-none");
          }
          assert.deepEqual(errors, [], "no runtime errors");
          }, ROUTE_BUDGET_MS);
          console.log(`${report.failures.length === failuresBefore ? "PASS" : "FAIL"} ${id} ${route}`);
        } catch (error) {
          failure(`${id} ${route}: ${error.stack ?? error}`);
          await page.screenshot({ path: `${out}/${id}-failure.png` }).catch(() => {});
        } finally {
          await context.close();
        }
      }
    }
  } catch (error) {
    // Missing engines and launch failures are failures, never silently skipped.
    failure(`${name}: ${error.stack ?? error}`);
  } finally {
    await browser?.close();
  }
}
writeEvidence();
const axeScans = report.results.filter(result => Number.isInteger(result.violations)).length;
const renderedScans = report.results.filter(result => result.state.endsWith("-rendered-contrast")).length;
console.log(`axe: ${axeScans} scans; ${renderedScans} separate rendered assessments; ${report.failures.length} failures. Raw incomplete results retained; see ${out}/summary.json.`);
process.exitCode = report.failures.length ? 1 : 0;
