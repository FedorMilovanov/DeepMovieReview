/** Production browser checks for readable, spoiler-safe and progressively
 * enhanced film routes. No device emulation is claimed to be a physical iOS
 * or assistive-technology test. Run against an already-started production app.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, firefox, webkit } from "playwright-core";
import { parseArticleSectionIds } from "./lib/ios-spoiler-observation.mjs";
import { waitForImagePaint, waitForImageResource } from "./lib/reader-image.mjs";
import { workflowError } from "./lib/audit-report.mjs";
import { openReaderAppendix, openReaderCraftWindows } from "./lib/reader-disclosures.mjs";
import { verifyJournalSelection } from "./lib/journal-audit.mjs";
import { verifyProjectedReadingTime } from "./lib/reader-reading-time.mjs";

const engines = { chromium, firefox, webkit };
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3212").replace(/\/$/, "");
const requested = (process.env.READER_BROWSERS ?? "chromium").split(",").map((s) => s.trim()).filter(Boolean);
const dir = resolve(process.env.READER_AUDIT_DIR ?? "browser-audit/reader");
mkdirSync(dir, { recursive: true });
const results = [];
const stillsAtLevel = {
  NONE: ["truman-light-210.jpg"],
  MINOR: ["truman-light-210.jpg", "truman-rain-750.jpg",
    "truman-ghost-913.jpg", "truman-newspaper-1842.jpg", "truman-elevator-2110.jpg"],
  MAJOR: ["truman-light-210.jpg", "truman-rain-750.jpg",
    "truman-meryl-tools-3265.jpg", "truman-kitchen-screen-3275.jpg", "truman-reunion-3591.jpg",
    "truman-ghost-913.jpg", "truman-newspaper-1842.jpg", "truman-elevator-2110.jpg", "truman-sylvia-1605.jpg"],
};
stillsAtLevel.ENDING = [...stillsAtLevel.MAJOR, "truman-kitchen-3240.jpg", "truman-exit-5700.jpg",
  "truman-santa-maria-4981.jpg", "truman-sail-139-5235.jpg", "truman-wall-stairs-5510.jpg",
  "truman-mococoa-3230.jpg", "truman-school-3848.jpg", "truman-christof-monitor-4052.jpg"];
stillsAtLevel.FULL = stillsAtLevel.ENDING;
let failures = 0;
function checkpoint(inProgress = null, completed = false) {
  // A killed runner must leave an explicitly incomplete report, never an empty
  // artifact or a partial set that could be mistaken for a successful audit.
  writeFileSync(`${dir}/results.json`, JSON.stringify({ base, results, failures, inProgress, completed }, null, 2));
}
checkpoint();
async function waitForCharacterArt(image) {
  await image.scrollIntoViewIfNeeded();
  const loaded = await waitForImageResource(() => image.evaluate((element) => ({
    complete: element.complete, width: element.naturalWidth, height: element.naturalHeight,
  })));
  assert.ok(loaded.width > 0 && loaded.height > 0, 'character artwork needs intrinsic pixels');
  const paint = await waitForImagePaint(() => image.screenshot({ timeout: 15000 }));
  assert.ok(paint.varied, `character artwork remained a uniform placeholder: ${JSON.stringify(paint)}`);
}

async function verifyArticleReturnNavigation(page) {
  const slug = "/films/the-truman-show";
  for (const level of ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"]) {
    const query = level === "NONE" ? "" : `?spoilers=${level.toLowerCase()}`;
    await page.goto(`${base}${slug}/article?spoilers=${level}`, { waitUntil: "load" });
    // The breadcrumb leaves the reader apparatus for the shelf, so it carries
    // no level on purpose: a level on a shelf address would be a promise the
    // shelf does not keep. The last crumb is the current page, not a link.
    const shelf = page.locator(".articleHeader .breadcrumbs a").first();
    assert.equal(await shelf.getAttribute("href"), "/films",
      `${level}: the breadcrumb returns to the films shelf`);
    assert.equal(await page.locator(".articleHeader .breadcrumbs a").count(), 1,
      `${level}: the current page is text, not a link back to itself`);
    // Every header link into a sibling reader surface keeps the reader's level.
    // `/making` is exempt on purpose: the production dossier has one projection
    // and reads no spoiler level, so a query there would claim a difference it
    // does not implement.
    const siblings = (await page.locator(".articleHeaderLinks a").evaluateAll((links) => links.map((link) => link.getAttribute("href"))))
      .filter((href) => href.startsWith(`${slug}/`) && !href.startsWith(`${slug}/making`));
    assert.ok(siblings.some(href => href.startsWith(slug + "/dive")), `${level}: the header offers the projector study`);
    assert.equal(await page.locator(".filmEntryPlate a[href='" + slug + "/watch']").count(), 1);
    assert.equal(await page.locator(".articleHeaderLinks a[href='" + slug + "/making']").count(), 1);
    for (const href of siblings) {
      assert.ok(href.includes(`spoilers=${level.toLowerCase()}`) || level === "NONE",
        `${level}: ${href} loses the reader's choice`);
    }
    // A native link is still useful if the dialog code never arrives. A
    // scene or portrait cannot be advertised ahead of its projected chapter.
    const cues = { NONE: [], MINOR: [2], MAJOR: [2,3], ENDING: [2,3,6,7,8], FULL: [2,3,6,7,8] };
    const sceneLinks = await page.locator("a.sceneInvitation").evaluateAll(links => links.map(link => link.getAttribute("href")));
    assert.deepEqual(sceneLinks, cues[level].map(n => slug + "/watch#scene-" + n + "-1"), level + ": unexpected scene");
    assert.equal(await page.locator(".castChoices a").count(), level === "FULL" ? 6 : 0);
    assert.equal(await page.locator(".bridgeMeeting").count(), cues[level].includes(3) ? 1 : 0);
    // The apparatus still reports the level that arrived, and says so accessibly.
    const active = page.locator(".spoilerControl .spoilerOptionActive");
    assert.equal(await active.getAttribute("href"), `${slug}${query}`, `${level}: the level control marks the arriving level`);
    assert.equal(await active.getAttribute("aria-current"), "true");
    // …and the promise is kept when the reader follows a sibling, not only in
    // the href. Followed last, because it leaves the article.
    await page.locator(".articleHeaderLinks a").first().click();
    await page.waitForURL(`${base}${siblings[0]}`);
  }
}

async function verifyCorrectedEvidenceNavigation(page, hydrated = false) {
  async function visitRecord(link, href) {
    if (!hydrated) {
      await link.click();
    } else {
      await page.locator('article[data-notes="ready"]').waitFor();
      await link.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const start = await page.evaluate(() => scrollY);
      await link.click();
      const note = page.locator(".readingNote[open]");
      await note.waitFor();
      assert.equal(await page.evaluate(() => scrollY), start);
      assert.equal(await note.locator("a[href='" + base + href + "'][target=_blank]").count(), 1);
      await page.keyboard.press("Escape");
      await note.waitFor({ state: "hidden" });
      assert.ok(await link.evaluate(el => el === document.activeElement));
      await page.goto(base + href);
    }
    await page.waitForURL(base + href);
  }
  const film = `${base}/films/the-truman-show`;
  await page.goto(`${film}/article?spoilers=MAJOR`, { waitUntil: "load" });
  const call = page.locator('.articleParagraph a.textRef[href*="#evidence-truman-ev-knife-call"]').first();
  await reveal(page, call);
  const callHref = await call.getAttribute("href");
  assert.match(callHref ?? "", /spoilers=major#evidence-truman-ev-knife-call/);
  await visitRecord(call, callHref);
  const callRecord = page.locator("#evidence-truman-ev-knife-call");
  await callRecord.waitFor({ state: "visible" });
  const callBasis = await readEvidenceBasis(page, callRecord);
  // The basis line names the material, the limit and the span it covers by
  // clock, not by block number (the block index was a subtitle artefact).
  assert.match(callBasis, /встроенные субтитры.*не проверяет звук и интонацию.*пределы отметок 00:54:32–00:54:35.*1 наблюдение/i);
  assert.doesNotMatch(callBasis, /общая основа родительской записи/i);
  const amnesia = page.locator("#evidence-truman-ev-reunion-amnesia");
  await reveal(page, amnesia);
  assert.match(await readEvidenceBasis(page, amnesia),
    /встроенные субтитры.*пределы отметок 01:04:25–01:04:42.*4 наблюдения/i);

  await page.goto(`${film}/article?spoilers=FULL`, { waitUntil: "load" });
  // The corrections table is one row per claim, each with its own id, inside a
  // native disclosure; addressing the row by id keeps the check independent of
  // how many rows the table grows to.
  const correction = page.locator("#truman-article-correction-tunnel");
  await reveal(page, correction);
  assert.match(await correction.innerText(), /как именно.*не узнаём/i);
  const link = correction.locator('a[href*="#evidence-truman-ev-escape"]');
  const href = await link.getAttribute("href");
  assert.match(href ?? "", /spoilers=full#evidence-truman-ev-escape/);
  await visitRecord(link, href);
  const escape = page.locator("#evidence-truman-ev-escape");
  await escape.waitFor({ state: "visible" });
  assert.match(await readEvidenceBasis(page, escape),
    /встроенные субтитры.*пределы отметок 01:17:22–01:17:30/i);
}

// The reader apparatus (scene table, comparison, corrections, level control) is
// native <details>, often nested. Every check that interacts below a disclosure
// must open it the way a reader can — keyboard on the summary — instead of
// touching `open` from script. Added after PR #152 put the evidence appendix,
// the corrections table and the level control behind disclosures: the audit had
// been clicking into closed markup and reporting "element is not visible".
async function reveal(page, locator) {
  const disclosures = locator.locator("xpath=ancestor-or-self::details");
  const count = await disclosures.count();
  for (let index = 0; index < count; index++) {
    const disclosure = disclosures.nth(index);
    if (await disclosure.evaluate((element) => element.open)) continue;
    await disclosure.locator(":scope > summary").focus();
    await page.keyboard.press("Enter");
    assert.equal(await disclosure.evaluate((element) => element.open), true,
      "a reader can open this disclosure with the keyboard");
  }
}

// The register prints the review basis twice per record: once inside the phone
// meta block and once in a desktop cell. Only one copy is laid out at a given
// width, and each is its own <details>. Reading it used to mean a blind click on
// «.evidenceRegisterBasis:visible > summary» followed by an unguarded wait for
// «.evidenceBasis:visible»; when the click lands while the hash anchor is still
// scrolling, the disclosure stays shut and the read blocks for thirty seconds with
// nothing in the report to say why (observed as a webkit timeout on
// #evidence-truman-ev-escape). This opens the visible disclosure the way reveal()
// opens every other one — keyboard on its summary, then an assertion that it is
// open — and only then reads the copy that is actually laid out.
async function readEvidenceBasis(page, record) {
  const disclosure = record.locator(".evidenceRegisterBasis:visible").first();
  await reveal(page, disclosure);
  return record.locator(".evidenceBasis:visible").first().innerText();
}

async function check(name, page, action) {
  const trace = process.env.GITHUB_ACTIONS === "true" && name.includes(" no-js ") && !name.includes("px /films/");
  checkpoint(name);
  if (trace) console.log(`::notice title=Reader detail::Starting ${name}`);
  try {
    await action();
    results.push({ name, pass: true });
    if (trace) console.log(`::notice title=Reader detail::Completed ${name}`);
  } catch (error) {
    failures++;
    const details = String(error?.stack ?? error);
    results.push({ name, pass: false, details });
    const message = `FAIL ${name}\n${details}`;
    console.error(process.env.GITHUB_ACTIONS === "true" ? workflowError(message) : message);
    try { await page.screenshot({ path: `${dir}/failure-${failures}.png` }); } catch { /* preserve original error */ }
  } finally {
    checkpoint();
  }
}

for (const engine of requested) {
  if (!engines[engine]) throw new Error(`Unknown reader browser: ${engine}`);
  const browser = await engines[engine].launch({
    ...(engine === "chromium" && process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
    ...(engine === "chromium" ? { args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}),
  });
  try {
    for (const mode of ["no-js", "scripts-blocked"]) {
      for (const width of [320, 390, 1440]) {
        const context = await browser.newContext({ viewport: { width, height: 850 }, javaScriptEnabled: mode !== "no-js", reducedMotion: "reduce" });
        let blocked = 0;
        let delayedStyles = 0;
        if (mode === "no-js" && width === 320) {
          // DOMContentLoaded can precede CSS when scripting is disabled. Exercise
          // a slow stylesheet so layout checks cannot accidentally measure FOUC.
          await context.route("**/*.css", async (route) => {
            delayedStyles++;
            await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
            await route.continue();
          });
        }
        if (mode === "scripts-blocked") {
          await context.route("**/*", (route) => {
            if (route.request().resourceType() === "script") { blocked++; return route.abort(); }
            return route.continue();
          });
        }
        const page = await context.newPage();
        for (const level of ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"]) {
          for (const route of ["", "/article"]) {
            const path = `/films/the-truman-show${route}?spoilers=${level}`;
            await check(`${engine} ${mode} ${width}px ${path}`, page, async () => {
              const response = await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded" });
              assert.equal(response?.status(), 200);
              // The heading must already be in the initial DOM, not inserted by
              // hydration. Firefox reported it invisible while a delayed sheet
              // was pending; styled visibility and geometry belong after load.
              assert.equal(await page.locator("main h1").count(), 1, "initial response must contain one heading");
              await page.waitForLoadState("load");
              const unloadedStyles = await page.locator('link[rel="stylesheet"]').evaluateAll((links) =>
                links.filter((link) => !link.sheet).map((link) => link.href),
              );
              assert.deepEqual(unloadedStyles, [], `stylesheets failed to load: ${unloadedStyles.join(", ")}`);
              assert.ok(await page.locator("main h1").isVisible(), "heading must be visible with styles loaded");
              assert.equal(await page.locator(".routeLoading:visible").count(), 0, "no permanent loading skeleton");
              assert.ok((await page.locator("main").innerText()).length > 500, "page needs substantive visible content");
              const geometry = await page.evaluate(() => ({ documentWidth: document.documentElement.scrollWidth, viewport: innerWidth }));
              assert.ok(geometry.documentWidth <= geometry.viewport + 1, `global horizontal overflow ${JSON.stringify(geometry)}`);
              if (route === "/article") {
                // /article is a permanent redirect onto the film page (PR #152
                // merged the reader into it): the fragment and the reader's
                // level have to survive the hop, and what lands has to be the
                // article rather than a shelf or a 404.
                const filmHref = `/films/the-truman-show${level === "NONE" ? "" : `?spoilers=${level.toLowerCase()}`}`;
                assert.equal(new URL(page.url()).pathname, "/films/the-truman-show", "/article must forward to the film page");
                assert.equal(`${new URL(page.url()).pathname}${new URL(page.url()).search}`, filmHref,
                  "/article must forward at the reader's level, not at the default one");
                assert.equal(await page.locator(".articleHeader .articleStandfirst").count(), 1, "the forwarded page is the article");
                // The page declares the level it is showing, in the one control
                // that changes it, and states it in words beside the title.
                const activeOption = page.locator(".spoilerControl .spoilerOptionActive");
                assert.equal(await activeOption.getAttribute("href"), filmHref,
                  "the level control must mark the level the reader asked for");
                assert.ok((await page.locator(".articleReadingNote").innerText()).length > 20,
                  "the article must tell the reader which level is in effect");
                assert.ok(await page.locator(".articleSection:visible").count() > 0, "article sections must render without scripts");
                assert.equal(await page.locator(".articleSceneStill img").count(), stillsAtLevel[level].length);
                const raw = await response.text();
                for (const file of stillsAtLevel.FULL) {
                  assert.equal(raw.includes(file), stillsAtLevel[level].includes(file), `${file}: spoiler projection must hold in HTML and RSC`);
                }
                assert.equal(raw.includes("FilmPlotHub"), level === "FULL", "correction must not leak into lower-level HTML or RSC");
                assert.equal(raw.includes("truman-ev-knife-call"), ["MAJOR", "ENDING", "FULL"].includes(level));
                // The escape record carries spoilerLevel ENDING in the data, so
                // ENDING shows it too; only the lower two levels must not.
                assert.equal(raw.includes("truman-ev-escape"), ["ENDING", "FULL"].includes(level));
                const sailVisible = level === "ENDING" || level === "FULL";
                assert.equal(raw.includes("Автор обзора Lozier Institute услышал здесь отголосок стихов"), sailVisible, "verified sail source must follow the article spoiler level");
                assert.equal(raw.includes("На корме можно прочесть «SANTA MARIA», на парусе видно число 139"), sailVisible,
                  "both distinct visual witnesses must stay within the ENDING spoiler budget");
                if (sailVisible) {
                  assert.match(raw, /4980–4982 с на корме лодки.*SANTA MARIA/);
                  assert.match(raw, /139.*отдельно подтверждают кадры 4980–4982 с/);
                  assert.match(raw, /Намерение режиссёра так сослаться на псалом остаётся недоказанным/);
                  assert.equal(await page.locator('.articleContextSources a[href="https://lozierinstitute.org/movie-reviews/the-truman-show-1998/"]').count(), 1);
                }
              }
              if (!route) {
                const paths = await page.locator('.filmReadingPaths a[href*="#"]').evaluateAll((links) =>
                  links.map((link) => link.getAttribute("href")),
                );
                assert.ok(paths.length >= 1, "quick paths must lead to visible sections");
                for (const href of paths) {
                  assert.equal(await page.locator(`[id="${href.split("#")[1]}"]`).count(), 1, `path ${href} has no unique visible target`);
                  if (level !== "NONE") assert.ok(href.includes(`spoilers=${level.toLowerCase()}`), `${href} loses the spoiler level`);
                }
                const shouldReveal = level === "ENDING" || level === "FULL";
                const raw = await response.text();
                assert.equal(await page.locator('.filmSourceList a[href="https://www.paramount.com/movies/the-truman-show"]').count(), 1);
                assert.equal(raw.includes("FilmPlotHub"), level === "FULL", "source locator must not leak into lower-level HTML or RSC");
                for (const [id, visible] of [
                  ["truman-ev-knife-call", ["MAJOR", "ENDING", "FULL"].includes(level)],
                  ["truman-ev-reunion-amnesia", ["MAJOR", "ENDING", "FULL"].includes(level)],
                  ["truman-ev-escape", shouldReveal],
                ]) {
                  assert.equal(raw.includes(id), visible, `${id}: HTML and RSC spoiler projection`);
                  assert.equal(await page.locator(`#evidence-${id}`).count(), visible ? 1 : 0, `${id}: DOM spoiler projection`);
                }
                assert.equal(raw.includes("Он отвечает привычным приветствием"), shouldReveal, "ending data must not appear in lower-level HTML or RSC payload");
                assert.equal(await page.locator("#truman-comparison").count(), shouldReveal ? 1 : 0);
                if (shouldReveal) {
                  assert.equal(await page.locator('#truman-comparison input[type="radio"]:disabled').count(), 6);
                  await openReaderAppendix(page);
                  assert.ok((await page.locator("#truman-comparison").innerText()).includes("Вацлав Гавел"));
                }
              }
            });
          }
        }
        await check(`${engine} ${mode} ${width}px journal keyboard admission without spoilers`, page, async () => {
          await verifyJournalSelection(page, base);
        });
        if (width === 390 && mode === "no-js") {
          await check(`${engine} no-js article return links preserve all spoiler levels`, page, async () => {
            await verifyArticleReturnNavigation(page);
          });
          await check(`${engine} no-js journal admission and native scene readings`, page, async () => {
            await verifyJournalSelection(page, base);
            await page.goto(`${base}/films/the-truman-show#scene-lenses-truman-sc-day-10909`, { waitUntil: 'load' });
            await openReaderAppendix(page);
            const detail = page.locator('#scene-lenses-truman-sc-day-10909');
            assert.equal(await detail.getAttribute('open'), '', 'readings are visible on arrival');
            await detail.locator('summary').click();
            assert.equal(await detail.getAttribute('open'), null);
            await detail.locator('summary').click();
            assert.equal(await detail.locator('li').count(), 6);
            await detail.locator('a[href="#evidence-truman-ev-light"]').first().click();
            const target = page.locator('#evidence-truman-ev-light');
            await target.waitFor({ state: 'visible' });
            await target.locator('.evidenceRegisterBasis:visible > summary').click();
            assert.match(await target.locator('.evidenceBasis:visible').innerText(), /номинальн|точный PTS/i);
          });
          await check(`${engine} no-js scene stills and provenance`, page, async () => {
            await page.goto(`${base}/films/the-truman-show/article?spoilers=FULL`, { waitUntil: "load" });
            const figures = page.locator(".articleSceneStill");
            assert.equal(await figures.count(), 17, "only seventeen critically necessary direct, grid and clip stills render");
            let grid = 0;
            let clips = 0;
            let direct = 0;
            for (let i = 0; i < await figures.count(); i++) {
              const figure = figures.nth(i);
              const image = figure.locator("img");
              assert.match(await image.getAttribute("alt") ?? "", /\S/);
              await image.scrollIntoViewIfNeeded();
              const loaded = await waitForImageResource(() => image.evaluate((element) => ({
                complete: element.complete, width: element.naturalWidth, height: element.naturalHeight,
              })));
              assert.deepEqual({ width: loaded.width, height: loaded.height }, { width: 800, height: 450 });
              assert.ok(await image.isVisible(), "the still must be visible without scripts");
              const jpeg = await image.getAttribute("src");
              // A loaded resource can precede its compositor paint. Re-observe the
              // real pixels briefly; a persistently blank frame still fails.
              const paint = await waitForImagePaint(() => image.screenshot({ timeout: 15000 }));
              assert.ok(paint.varied, `${jpeg}: rendered still remained a uniform placeholder: ${JSON.stringify(paint)}`);
              const caption = await figure.locator("figcaption").innerText();
              // PR #152 replaced the three printed provenance sentences with a
              // per-still disclosure: the frame states that it is a frame, the
              // picture it belongs to, and a "timecode and basis" record the
              // reader can open. The audit follows the reader, so it opens it.
              assert.match(caption, /^Кадр фильма · \S/, `${jpeg}: the still names itself a film frame`);
              assert.match(await figure.locator("figcaption").textContent(), /«Шоу Трумана» \(1998\), реж\. Питер Уир/, `${jpeg}: the still names its picture`);
              assert.match(caption, /Около .*О кадре/, `${jpeg}: the still offers its timecode and basis`);
              const basisDisclosure = figure.locator("details").first();
              await reveal(page, basisDisclosure);
              const basisText = await basisDisclosure.innerText();
              assert.match(basisText, /\d{1,2}:\d{2}/, `${jpeg}: the basis prints a timecode`);
              if (/Кадр из оригинальной версии фильма/.test(basisText)) direct++;
              else if (/фрагмент/i.test(basisText)) clips++;
              else grid++;
              const avif = await figure.locator('source[type="image/avif"]').getAttribute("srcset");
              for (const [path, type] of [[jpeg, "image/jpeg"], [avif, "image/avif"]]) {
                const response = await page.request.get(`${base}${path}`);
                assert.equal(response.status(), 200, `${path} must be served`);
                assert.match(response.headers()["content-type"] ?? "", new RegExp(`^${type}`));
                assert.ok((await response.body()).length > 1000, `${path} must contain image bytes`);
              }
            }
            assert.equal(grid + clips + direct, 17, "every still is classified by the basis it prints");
          });
          await check(`${engine} no-js article paragraph evidence link`, page, async () => {
            await page.goto(`${base}/films/the-truman-show/article?spoilers=FULL`, { waitUntil: "load" });
            const link = page.locator('.articleParagraph a.textRef[href*="#evidence-"]').first();
            assert.ok(await link.isVisible(), "paragraph citations work without JavaScript");
            const href = await link.getAttribute("href");
            assert.match(href ?? "", /spoilers=full#evidence-truman-ev-/);
            await link.click();
            await page.waitForURL(`${base}${href}`);
            const target = page.locator(`[id="${href.split("#")[1]}"]`);
            await target.waitFor({ state: "visible" });
            await target.locator(".evidenceRegisterBasis:visible > summary").click();
            assert.ok(await target.locator(".evidenceBasis:visible").isVisible());
          });
          await check(`${engine} no-js reading time follows all five projected articles`, page, async () => {
            await verifyProjectedReadingTime(page, base);
          });
          await check(`${engine} no-js scene to evidence and back`, page, async () => {
            await page.goto(`${base}/films/the-truman-show?spoilers=NONE`, { waitUntil: "load" });
            const scene = page.locator("#scene-truman-sc-day-10909");
            await reveal(page, scene);
            const disclosure = scene.locator(".filmSceneSupports");
            await reveal(page, disclosure);
            assert.ok(await disclosure.locator("summary").isVisible(), "the scene shows its support without scripts");
            const link = disclosure.locator('a[href="#evidence-truman-ev-light"]');
            assert.ok(await link.isVisible());
            await link.click();
            await page.waitForURL('**/films/the-truman-show?spoilers=NONE#evidence-truman-ev-light');
            const record = page.locator("#evidence-truman-ev-light");
            await record.waitFor({ state: "visible" });
            await record.locator(".evidenceRegisterBasis:visible > summary").click();
            assert.match(await record.locator(".evidenceBasis:visible").innerText(), /номинальн|точный PTS/i);
            await record.locator('a[href="#scene-truman-sc-day-10909"]:visible').click();
            await page.waitForURL('**/films/the-truman-show?spoilers=NONE#scene-truman-sc-day-10909');
            assert.ok(await scene.isVisible());
          });
          await check(`${engine} no-js duel reaches the exact subtitle record`, page, async () => {
            await page.goto(`${base}/films/the-truman-show/article?spoilers=MAJOR`, { waitUntil: "load" });
            const link = page.locator('.articleDuelEvidence a[href*="#evidence-truman-ev-marlon"]').first();
            await reveal(page, link);
            assert.ok(await link.isVisible(), "the duel offers its record without scripts");
            const href = await link.getAttribute("href");
            assert.match(href ?? "", /spoilers=major#evidence-truman-ev-marlon/);
            await link.click();
            await page.waitForURL(`${base}${href}`);
            const row = page.locator(`[id="${href.split("#")[1]}"]`);
            await row.waitFor({ state: "visible" });
            await row.locator(".evidenceRegisterBasis:visible > summary").click();
            assert.match(await row.locator(".evidenceBasis:visible").innerText(), /субтитр.*эта основа не проверяет звук и интонацию/i);
          });
          await check(`${engine} no-js article evidence link and detailed basis`, page, async () => {
            await page.goto(`${base}/films/the-truman-show/article?spoilers=FULL`, { waitUntil: "load" });
            const link = page.locator('.articleParagraph a.textRef[href*="#evidence-truman-ev-knife-tools"]').first();
            await reveal(page, link);
            assert.ok(await link.count(), "a paragraph cites the tools record");
            assert.match(await link.getAttribute("href") ?? "", /spoilers=full#evidence-truman-ev-knife-tools/);
            await link.click();
            await page.waitForURL('**/films/the-truman-show?spoilers=full#evidence-truman-ev-knife-tools');
            const row = page.locator("#evidence-truman-ev-knife-tools");
            await row.waitFor({ state: "visible" });
            await row.locator(".evidenceRegisterBasis:visible > summary").click();
            assert.match(await row.locator(".evidenceBasis:visible").innerText(),
              /кадры предоставленного фрагмента.*не непрерывный просмотр/);
          });
          await check(`${engine} no-js corrected evidence links keep spoiler level and material`, page, async () => {
            await verifyCorrectedEvidenceNavigation(page);
          });
          await check(`${engine} no-js methodology states publication and review limits`, page, async () => {
            await page.goto(`${base}/films/the-truman-show?spoilers=NONE`, { waitUntil: "load" });
            await reveal(page, page.locator(".filmMethodMeta"));
            const method = await page.locator(".filmMethodMeta").innerText();
            assert.match(method, /фильм опубликован/i);
            assert.match(method, /SHA-256 всего MKV и размер повторно измерены и совпали с реестром/i);
            assert.match(method, /не непрерывное прослушивание фильма и не удостоверение голоса каждого говорящего/i);
            assert.doesNotMatch(method, /хеш повторно не пересчитан|не означает, что её прослушали|remains draft|scene-by-scene|Dialogue basis/i);
            await page.goto(`${base}/films/the-truman-show/article?spoilers=FULL`, { waitUntil: "load" });
            // The editorial note is itself a native disclosure now; the reader
            // opens it before the limits are in front of them.
            const closingNote = page.locator(".articleClosing p").first();
            await reveal(page, closingNote);
            const closing = await closingNote.innerText();
            assert.doesNotMatch(closing, /MKV|SHA-256|задаче №/i);
            assert.match(closing, /Реплики переведены с английского/i);
          });
        }
        if (width === 390) {
          await check(`${engine} ${mode} spoiler control loads projected article`, page, async () => {
            const article = `${base}/films/the-truman-show/article`;
            const baseline = await page.request.get(article);
            assert.equal(baseline.status(), 200);
            const expectedIds = parseArticleSectionIds(await baseline.text());
            await page.goto(`${article}?spoilers=FULL`, { waitUntil: "load" });
            assert.ok(await page.locator(".articleSection").count() > expectedIds.length);
            // The level control is part of the reader apparatus, which is a
            // native disclosure: a reader opens it before changing the level.
            const noneOption = page.locator(".spoilerOption").first();
            await reveal(page, noneOption);
            assert.ok(await noneOption.isVisible(), "the level control is reachable without scripts");
            await noneOption.click();
            await page.waitForURL(`${base}/films/the-truman-show`);
            await page.waitForLoadState("load");
            assert.deepEqual(await page.locator(".articleSection").evaluateAll((sections) => sections.map((section) => section.id)), expectedIds);
            assert.equal(await page.locator(".spoilerOption").first().getAttribute("aria-current"), "true");
          });
          await check(`${engine} ${mode} native mobile menu`, page, async () => {
            const details = page.locator("details.siteMenuFallback");
            assert.ok(await details.isVisible());
            await details.locator("summary").click();
            // The nav entry points at the films shelf on the home page; the
            // shelf anchor has to exist or the menu link leads nowhere.
            const shelf = details.locator('a[href="/#films"]');
            assert.ok(await shelf.isVisible(), "the menu offers the films shelf");
            await page.goto(`${base}/`, { waitUntil: "load" });
            assert.equal(await page.locator("#films a[href=\"/films/the-truman-show/watch\"]").count() > 0, true,
              "the shelf anchor the menu promises exists");
          });
        }
        if (mode === "scripts-blocked") assert.ok(blocked > 0, `${engine}: blocked-script scenario did not block scripts`);
        if (mode === "no-js" && width === 320) assert.ok(delayedStyles > 0, `${engine}: slow-CSS scenario did not delay a stylesheet`);
        const progress = `Reader progress: ${engine} ${mode} ${width}px completed; ${failures} failures so far.`;
        console.log(process.env.GITHUB_ACTIONS === "true" ? `::notice title=Reader progress::${progress}` : progress);
        await context.close();
      }
    }

    const context = await browser.newContext({ viewport: { width: 390, height: 850 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await check(`${engine} hydrated article return links preserve all spoiler levels`, page, async () => {
      await verifyArticleReturnNavigation(page);
    });
    await check(`${engine} hydrated corrected evidence links keep spoiler level and material`, page, async () => {
      await verifyCorrectedEvidenceNavigation(page, true);
    });
    await check(`${engine} journal selection works by keyboard`, page, async () => {
      await verifyJournalSelection(page, base, { hydrated: true });
      await page.goBack({ waitUntil: "load" });
      await page.waitForURL(`${base}/#films`);
      assert.ok(await page.locator('#films a[href="/films/the-truman-show/watch"]').isVisible(), "Back restores actual journal cards");
      assert.equal(await page.locator(".articleShell").count(), 0, "Back must not leave a film under the home URL");
    });
    await check(`${engine} spoiler change loads the exact projected document`, page, async () => {
      const article = `${base}/films/the-truman-show/article`;
      const baseline = await page.request.get(article);
      assert.equal(baseline.status(), 200);
      const expectedIds = parseArticleSectionIds(await baseline.text());
      await page.goto(`${article}?spoilers=FULL`, { waitUntil: "load" });
      const fullIds = await page.locator(".articleSection").evaluateAll((sections) => sections.map((section) => section.id));
      assert.ok(fullIds.length > expectedIds.length);
      await page.evaluate(() => { window.__spoilerDocumentMarker = true; });
      const noneOption = page.locator(".spoilerOption").first();
      await reveal(page, noneOption);
      await noneOption.click();
      await page.waitForURL(`${base}/films/the-truman-show`);
      await page.waitForLoadState("load");
      assert.deepEqual(await page.locator(".articleSection").evaluateAll((sections) => sections.map((section) => section.id)), expectedIds);
      assert.equal(await page.locator(".spoilerOption").first().getAttribute("aria-current"), "true");
      assert.equal(await page.locator(`[id="${fullIds.at(-1)}"]`).count(), 0);
      assert.equal(await page.evaluate(() => window.__spoilerDocumentMarker), undefined, "a fresh document, not a stale client projection");
    });
    await check(`${engine} interactive comparison and keyboard`, page, async () => {
      await page.goto(`${base}/films/the-truman-show?spoilers=ENDING`, { waitUntil: "domcontentloaded" });
      await openReaderAppendix(page);
      const section = page.locator("#truman-comparison");
      await section.locator('input[type="radio"]').first().waitFor({ state: "visible" });
      // Wait for hydration rather than assuming an enabled-JS browser has it.
      await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
      assert.equal(await section.locator("tbody tr").count(), 7);
      assert.ok(await section.locator(".comparisonCellName").filter({ hasText: "Вацлав Гавел" }).first().isVisible());
      await section.getByRole("group", { name: "Вторая сторона" }).getByRole("radio", { name: "Кристоф" }).check();
      assert.match(await section.locator('[role="status"]').innerText(), /Труман Бёрбанк и Кристоф/);
      await section.getByRole("button", { name: "Поменять местами" }).focus();
      await page.keyboard.press("Enter");
      assert.match(await section.locator('[role="status"]').innerText(), /Кристоф и Труман Бёрбанк/);
      await section.getByRole("group", { name: "Вторая сторона" }).getByRole("radio", { name: "Вацлав Гавел" }).check();
      assert.match(await section.locator('[role="status"]').innerText(), /Кристоф и Вацлав Гавел/);
      assert.ok(await section.locator('a[href*="vaclavhavel.cz"]').first().isVisible());
      // At phone widths, the semantic matrix is presented as labelled pairs,
      // not a 40rem-wide clipped text column.
      assert.equal(await section.locator(".comparisonCellName:visible").count(), 14);
      assert.ok(await section.locator(".comparisonViewport").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    });
    await check(`${engine} character evidence and mobile art`, page, async () => {
      await page.goto(`${base}/films/the-truman-show?spoilers=MAJOR`, { waitUntil: "domcontentloaded" });
      await openReaderAppendix(page);
      const cards = page.locator("#truman-mod-characters");
      assert.equal(await cards.locator(".characterCard").count(), 6);
      assert.equal(await cards.locator(".characterVisual").count(), 4);
      assert.ok(await cards.getByText("Другая перспектива").count() >= 4);
      assert.ok(await cards.getByText("Другая перспектива").first().isVisible(), "the counter-reading must be visible without opening a disclosure");
      const image = cards.locator(".characterVisual img").first();
      await waitForCharacterArt(image);
      const dimensions = await image.evaluate((element) => ({ width: element.clientWidth, height: element.clientHeight }));
      assert.ok(dimensions.width <= 300 && Math.abs(dimensions.width / dimensions.height - 1.5) < 0.05,
        `mobile character art must not crowd the analysis: ${JSON.stringify(dimensions)}`);
      assert.match(await cards.locator(".characterVisual figcaption").first().innerText(), /не кадр/);
    });
    await check(`${engine} article source and keyboard table`, page, async () => {
      await page.goto(`${base}/films/the-truman-show/article?spoilers=FULL`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await openReaderCraftWindows(page);
      const viewport = page.locator(".articleTableViewport").first();
      assert.equal(await viewport.count(), 1, "the labelled table viewport is present");
      // Wrapping may make this real table fit at 390px on one engine or font.
      // Exercise keyboard overflow deliberately, without assuming it must exist.
      const cell = viewport.locator("td").first();
      const original = await cell.evaluate(el => ({ text: el.textContent, whiteSpace: el.style.getPropertyValue("white-space"), priority: el.style.getPropertyPriority("white-space") }));
      await cell.evaluate(el => { el.textContent = "1234567890".repeat(30); el.style.setProperty("white-space", "nowrap"); });
      assert.ok(await viewport.evaluate(el => el.scrollWidth > el.clientWidth), "synthetic wide input must overflow locally");
      await viewport.focus();
      const before = await viewport.evaluate(el => el.scrollLeft);
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(({ el, before }) => el.scrollLeft > before, { el: await viewport.elementHandle(), before });
      await cell.evaluate((el, saved) => {
        el.textContent = saved.text;
        if (saved.whiteSpace) el.style.setProperty("white-space", saved.whiteSpace, saved.priority);
        else el.style.removeProperty("white-space");
      }, original);
      assert.ok(await page.locator(".articleContextSources").getByText("Для чтения").first().isVisible());
    });
    await check(`${engine} production dossier source anchor`, page, async () => {
      const response = await page.goto(`${base}/films/the-truman-show/making`, { waitUntil: "domcontentloaded" });
      assert.ok(await page.locator(".productionSpoilerNote").isVisible());
      const raw = await response.text();
      assert.match(raw, /Обзор Lozier Institute называет лодку героя/);
      assert.match(raw, /Независимая проверка исходного MKV показала.*SANTA MARIA.*4981 с.*139.*5235 с/);
      assert.match(raw, /источник предлагает прочтение, а не доказательство авторского намерения/);
      assert.doesNotMatch(raw, /В доступном журнале надписи отдельно не проверены|Наблюдение верное: номер в кадре есть/);
      const refs = await page.locator('.productionRefs a[href^="#source-"]').evaluateAll((links) =>
        links.map((link) => {
          const href = link.getAttribute("href");
          const target = document.getElementById(href.slice(1));
          return { href, text: link.textContent, aria: link.getAttribute("aria-label"), heading: target?.querySelector("h4")?.textContent };
        }),
      );
      assert.ok(refs.length > 0);
      for (const ref of refs) {
        const number = /(?:·\s*|^\[)(\d+)\]?\s*$/.exec(ref.text ?? "")?.[1];
        assert.ok(number && ref.heading?.startsWith(`${number}.`), `reference and registry number differ: ${JSON.stringify(ref)}`);
        assert.ok(ref.aria?.startsWith(`${ref.text} `) && ref.aria.includes(ref.heading.slice(number.length + 1).trim()),
          `visible publisher and number, and the registry title, must be in the accessible name: ${JSON.stringify(ref)}`);
      }
      const wiki = refs.filter((ref) => ref.aria?.includes("Wikipedia ·"));
      assert.ok(new Set(wiki.map((ref) => ref.href)).size >= 2, "distinct Wikipedia sources must be reachable");
      assert.ok(new Set(wiki.map((ref) => ref.text)).size >= 2, "distinct sources from one publisher need distinct visible labels");
      const inline = page.locator(".productionParagraph .textRef").first();
      const bounds = await inline.boundingBox();
      assert.ok(bounds && bounds.width >= 24 && bounds.height >= 24);
      await inline.click();
      const note = page.locator(".readingNote[open]");
      await note.waitFor();
      assert.ok(await note.locator('a[href^="https:"]').first().isVisible());
      await page.keyboard.press("Escape");
      await note.waitFor({state:"hidden"});
      const firstLink = page.locator('a[href^="#source-"]:not(.textRef)').first();
      assert.ok(await firstLink.count());
      const parentDisclosure = firstLink.locator("xpath=ancestor::details[1]");
      if (await parentDisclosure.count() && !(await parentDisclosure.evaluate((el) => el.open))) {
        await parentDisclosure.locator("summary").first().click();
      }
      const targetSize = await firstLink.boundingBox();
      assert.ok(targetSize && targetSize.width >= 44 && targetSize.height >= 44,
        `source link must be a usable touch target: ${JSON.stringify(targetSize)}`);
      const href = await firstLink.getAttribute("href");
      await firstLink.click();
      assert.ok(await page.locator(href).isVisible(), `source target ${href} must not be hidden inside closed details`);
    });
    await check(`${engine} print comparison is not clipped`, page, async () => {
      await page.goto(`${base}/films/the-truman-show?spoilers=FULL`, { waitUntil: "domcontentloaded" });
      await page.emulateMedia({ media: "print" });
      const metric = await page.locator(".comparisonViewport").evaluate((el) => ({ width: el.clientWidth, scroll: el.scrollWidth, overflow: getComputedStyle(el).overflowX }));
      assert.ok(metric.scroll <= metric.width + 1, `print table is clipped: ${JSON.stringify(metric)}`);
      assert.notEqual(metric.overflow, "auto");
    });
    await context.close();

    const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 850 }, reducedMotion: "reduce" });
    const desktop = await desktopContext.newPage();
    await check(`${engine} character art leaves room for analysis on desktop`, desktop, async () => {
      await desktop.goto(`${base}/films/the-truman-show?spoilers=MAJOR`, { waitUntil: "domcontentloaded" });
      await openReaderAppendix(desktop);
      const image = desktop.locator("#truman-mod-characters .characterVisual img").first();
      await waitForCharacterArt(image);
      const dimensions = await image.evaluate((element) => ({ width: element.clientWidth, height: element.clientHeight }));
      assert.ok(dimensions.width <= 300 && Math.abs(dimensions.width / dimensions.height - 1.5) < 0.05,
        `desktop character art must not crowd the analysis: ${JSON.stringify(dimensions)}`);
    });
    await desktopContext.close();

    // Simulate an older engine's @supports result while keeping the shipped CSS
    // declarations intact. This tests the fallback cascade, not an old browser.
    const fallbackContext = await browser.newContext({ viewport: { width: 320, height: 850 }, javaScriptEnabled: false });
    const fallbackPage = await fallbackContext.newPage();
    let hashedStyles = 0;
    // The lens board stopped being a `:has()`-driven state machine: PR #152
    // replaced it with six static cards. The property that still matters is the
    // one the old fallback existed to protect — no lens content may depend on
    // `:has()` being supported. Simulate its absence by making every `:has()`
    // rule inert (`:not(*)` never matches) and read the board.
    await fallbackContext.route('**/*.css', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replaceAll(':has(', ':not(*');
      if (body.includes(':not(*')) hashedStyles++;
      await route.fulfill({ response, body });
    });
    await check(`${engine} lens board survives an engine without :has`, fallbackPage, async () => {
      await fallbackPage.goto(`${base}/`, { waitUntil: 'load' });
      assert.ok(hashedStyles > 0, 'the run must actually serve stylesheets');
      const cards = fallbackPage.locator('.sixLensCard');
      assert.equal(await cards.count(), 6, 'six lenses, none hidden behind :has()');
      for (let index = 0; index < 6; index++) {
        const card = cards.nth(index);
        assert.ok(await card.isVisible(), `lens ${index + 1} stays visible`);
        assert.match(await card.locator(".sixLensTitle").innerText(), /\S/, `lens ${index + 1} keeps its name`);
        assert.match(await card.locator(".sixLensQuestion").innerText(), /\S/, `lens ${index + 1} keeps its question`);
      }
      const geometry = await fallbackPage.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: innerWidth }));
      assert.ok(geometry.width <= geometry.viewport + 1, `no sideways scroll without :has() ${JSON.stringify(geometry)}`);
    });
    await fallbackContext.close();

    for (const motion of ["reduce", "no-preference"]) {
      const slowContext = await browser.newContext({ viewport: { width: 390, height: 850 }, reducedMotion: motion });
      const slowPage = await slowContext.newPage();
      let release;
      const hold = new Promise((resolveHold) => { release = resolveHold; });
      try {
        await slowPage.route("**/films/the-truman-show**", async (route) => {
          if (route.request().resourceType() === "fetch") await hold;
          await route.continue().catch(() => {});
        });
        await check(`${engine} slow client navigation (${motion})`, slowPage, async () => {
          await slowPage.goto(`${base}/films`, { waitUntil: "domcontentloaded" });
          // A single published film has no search field to initialise.
          await slowPage.locator('.filmList[data-hydrated="true"]').waitFor();
          const link = slowPage.locator('a.filmRow[href="/films/the-truman-show"]');
          await link.click({ noWaitAfter: true });
          try {
            await link.locator(".filmLinkPending").getByText("Открываем разбор…").waitFor({ state: "visible", timeout: 5000 });
          } finally { release(); }
          await slowPage.waitForURL("**/films/the-truman-show**", { timeout: 15000 });
          assert.ok(await slowPage.locator("main h1").isVisible());
        });
      } finally { release(); await slowContext.close(); }
    }
  } finally {
    await browser.close();
  }
}
checkpoint(null, true);
console.log(`Reader checks: ${results.length - failures}/${results.length} passed; ${failures} failed. Engines: ${requested.join(", ")}.`);
if (failures) process.exitCode = 1;
