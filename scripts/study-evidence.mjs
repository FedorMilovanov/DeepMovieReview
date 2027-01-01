// GM-02 study evidence capture — runs in CI to publish auditor-accessible
// artifacts (screenshots + browser asserts + manifest) instead of relying on
// ephemeral sandbox URLs. Uses the playwright-core chromium installed by CI.
// Local override: CHROMIUM_PATH=/path/to/chrome BASE_URL=http://127.0.0.1:3000
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = process.env.EVIDENCE_DIR || "study-evidence";
mkdirSync(OUT, { recursive: true });
const exe = process.env.CHROMIUM_PATH || undefined;
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ["--no-sandbox"] });
const results = [];
const record = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`); };

async function shot(path, w, h, mobile, name, actions) {
  const ctx = await browser.newContext({ colorScheme: "dark", reducedMotion: "reduce", viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 });
    for (const a of actions || []) {
      if (a.click) await page.locator(a.click).first().click({ timeout: 8000 });
      if (a.eval) await page.evaluate(a.eval);
      if (a.waitMs) await page.waitForTimeout(a.waitMs);
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    await page.screenshot({ path: join(OUT, name + ".png"), fullPage: false });
    record(`capture ${name}`, overflow, `${w}x${h} overflowOK=${overflow}`);
  } catch (e) {
    record(`capture ${name}`, false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// Core views (new emblem + viewfinder CTA + concentric entry-plate ring).
await shot("/", 1440, 900, false, "home-1440");
await shot("/", 390, 844, true, "home-390");
await shot("/films/the-truman-show", 1440, 900, false, "film-entry-1440");
await shot("/films/the-truman-show", 390, 844, true, "film-entry-390");
const unlock = [
  { click: '.studyBeat[data-divergence="true"]', waitMs: 200 },
  { click: '.studyPosition[aria-pressed="false"]' },
  { click: '.studyPosition[aria-pressed="false"]', waitMs: 200 },
];
await shot("/films/the-truman-show/study/kitchen?spoilers=major", 1440, 900, false, "study-after-1440", unlock);
await shot("/films/the-truman-show/study/kitchen?spoilers=major", 390, 844, true, "study-after-390", unlock);
await shot("/films/the-truman-show/study/kitchen?spoilers=major", 1440, 900, false, "study-counter-1440", [{ click: '.studyBeat[data-decisive="true"]', waitMs: 300 }, { eval: "document.querySelector('.studyReadout')?.scrollIntoView({block:'center'})" }]);

// Browser assert: back from film restores the journal #films (GM-02 fix).
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.locator(".observatoryCta").click();
    await page.waitForURL(BASE + "/#films", { timeout: 8000 });
    await page.locator('#films a.filmRow[href="/films/the-truman-show/watch"]').click();
    await page.waitForURL(BASE + "/films/the-truman-show/watch", { timeout: 8000 });
    await page.waitForSelector(".hall[data-ready=true]", { timeout: 8000 });
    await page.goBack();
    await page.waitForURL(BASE + "/#films", { timeout: 8000 });
    await page.locator("#films .filmRow").first().waitFor();
    const films = await page.locator("#films").count();
    const cards = await page.locator('#films a.filmRow[href="/films/the-truman-show/watch"]').count();
    const article = await page.locator(".articleShell").count();
    record("back-nav restores #films", films === 1 && cards === 1 && article === 0, `films=${films} cards=${cards} article=${article}`);
  } catch (e) {
    record("back-nav restores #films", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// Browser assert: NONE kitchen renders no MAJOR text (case-insensitive).
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/films/the-truman-show/study/kitchen?spoilers=none", { waitUntil: "networkidle" });
    const text = (await page.evaluate(() => document.body.innerText)).toLowerCase();
    const majorNeedles = ["мэрил держит инструменты", "разворот инструмента к камере не доказывает", "выборка кадров и субтитры не устанавливают"];
    const leaked = majorNeedles.filter(n => text.includes(n));
    record("NONE kitchen has no MAJOR text", leaked.length === 0, leaked.length ? "leaked: " + leaked.join("; ") : "gate only");
  } catch (e) {
    record("NONE kitchen has no MAJOR text", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// Browser assert: GM-02 study controls meet WCAG 2.5.8 Target Size (Minimum) —
// every visible study-owned control is >=24x24 CSS px at narrow width and at 2x
// zoom. Scoped to the study surface; the global experience panel and the shared
// breadcrumbs belong to other owners and are deliberately not asserted here.
const STUDY_CONTROLS = ".studyLinks a, .studyMeta a, .studyBasis summary, .studyPosition, .studyPrimary, .studyGateActions a";
async function tapTargets(w, dsf, level, name) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: dsf, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  try {
    await page.goto(`${BASE}/films/the-truman-show/study/kitchen?spoilers=${level}`, { waitUntil: "networkidle" });
    await page.waitForSelector(".studyShell, .studyGate", { timeout: 10000 });
    const small = await page.evaluate((sel) => {
      const out = [];
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none") continue;
        if (r.width < 24 || r.height < 24) out.push(`${el.tagName.toLowerCase()}.${(el.className || "").toString().split(" ")[0]} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return out;
    }, STUDY_CONTROLS);
    record(`study tap targets >=24px ${name}`, small.length === 0, small.length ? "small: " + small.join("; ") : `${w}@${dsf} ${level}`);
  } catch (e) {
    record(`study tap targets >=24px ${name}`, false, String(e).split("\n")[0]);
  }
  await ctx.close();
}
await tapTargets(320, 1, "major", "320");
await tapTargets(640, 2, "major", "640@2");
await tapTargets(320, 1, "none", "320-gate");

// Browser assert: a manifest-offset timecode says so in the readout itself, with
// the basis disclosure still closed. The kitchen study cites four clip-manifest
// offsets and one exact subtitle window, so both states must be observable.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/films/the-truman-show/study/kitchen?spoilers=major", { waitUntil: "networkidle" });
    await page.waitForSelector(".studyBench", { timeout: 10000 });
    const count = await page.locator(".studyBeat").count();
    let approximate = 0, exact = 0, missingCaveat = 0, basisOpened = 0;
    for (let i = 0; i < count; i++) {
      await page.locator(".studyBeat").nth(i).click();
      await page.waitForTimeout(150);
      const state = await page.evaluate(() => {
        const el = document.querySelector(".studyTimecode");
        const basis = document.querySelector(".studyBasis");
        return {
          approximate: el?.hasAttribute("data-approximate") ?? false,
          text: (el?.textContent || "").replace(/\s+/g, " ").trim(),
          basisOpen: basis?.hasAttribute("open") ?? false,
        };
      });
      if (state.basisOpen) basisOpened++;
      if (state.approximate) {
        approximate++;
        if (!/привязка приблизительная/.test(state.text)) missingCaveat++;
      } else {
        exact++;
        if (/привязка приблизительная/.test(state.text)) missingCaveat++;
      }
    }
    // Both states must occur (otherwise the marker could be a constant), every
    // approximate timecode must spell the limit out, and no basis may be opened
    // to do it — the caveat lives in the readout, not behind the disclosure.
    const ok = approximate > 0 && exact > 0 && missingCaveat === 0 && basisOpened === 0;
    record("approximate timecode states its limit while basis stays closed", ok,
      `approximate=${approximate} exact=${exact} mismatched=${missingCaveat} basisOpened=${basisOpened}`);

    // Every published kitchen record carries a review, so the neutral address
    // must stay absent: an instrument that cries wolf on verified support is
    // worse than one that says nothing. (The unrecorded/pending branches are
    // exercised in the domain suite, where a record can be constructed.)
    const alarms = await page.locator(".studyVerification").count();
    record("verified support raises no unrecorded-check address", alarms === 0, `addresses=${alarms}`);

    // The announced statement must carry the cited second and its precision,
    // not only the prose: a screen-reader user switching beats has to hear that
    // the support changed. Verify the live region actually contains both and
    // that its text follows the selected beat.
    const live = await page.evaluate(() => {
      const el = document.querySelector(".studyReadoutLive");
      const tc = document.querySelector(".studyTimecode");
      const prose = document.querySelector(".studyReadingText");
      return {
        atomic: el?.getAttribute("aria-atomic") === "true",
        polite: el?.getAttribute("aria-live") === "polite",
        hasTimecode: !!(el && tc && el.contains(tc)),
        hasProse: !!(el && prose && el.contains(prose)),
        nested: el ? el.querySelectorAll("[aria-live]").length : -1,
        // The name is drawn by five SVG paths. Only the subtitle is a text node.
        text: el?.querySelector(".movieTag")?.textContent ?? "",
      };
    });
    const before = live.text;
    await page.locator('.studyBeat').first().click();
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => (document.querySelector(".studyReadoutLive")?.textContent || "").replace(/\s+/g, " ").trim());
    const liveOk = live.atomic && live.polite && live.hasTimecode && live.hasProse && live.nested === 0 && after !== before;
    record("live statement carries the timecode and follows the beat", liveOk,
      `atomic=${live.atomic} timecode=${live.hasTimecode} prose=${live.hasProse} nested=${live.nested} changed=${after !== before}`);
  } catch (e) {
    record("approximate timecode states its limit while basis stays closed", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// Browser assert: the publication name stays on screen at phone widths. The
// owner rejected hiding it to save room; a `display:none` inherited from a
// shared primitive is invisible in source review and obvious here.
for (const width of [390, 320]) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: "reduce", isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/films/the-truman-show", { waitUntil: "networkidle" });
    await page.waitForSelector(".siteHeader .brand", { timeout: 10000 });
    const name = await page.evaluate(() => {
      const el = document.querySelector(".siteHeader .movieWordmark");
      const box = el?.getBoundingClientRect();
      const style = el ? getComputedStyle(el) : null;
      return {
        text: (el?.textContent || "").replace(/\s+/g, " ").trim(),
        label: el?.closest("a")?.getAttribute("aria-label") ?? "",
        letters: el?.querySelectorAll(".movieLetterFace").length ?? 0,
        w: Math.round(box?.width || 0), h: Math.round(box?.height || 0),
        display: style?.display, visibility: style?.visibility,
      };
    });
    record(`publication name stays visible at ${width}px`,
      name.display !== "none" && name.visibility !== "hidden" && name.w >= 100 && name.h > 5 &&
      name.letters === 5 && name.text === "КИНО · ЧЕЛОВЕК · ИСТИНА" && name.label.startsWith("MOVIE " + name.text),
      `text="${name.text}" ${name.w}x${name.h} display=${name.display}`);
  } catch (e) {
    record(`publication name stays visible at ${width}px`, false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// Browser assert: the scrolled header is a full-bleed bar. The owner saw the
// page texture show through beside the bar because the opaque surface only
// covered a narrowed, centred box. The surface must span the viewport on every
// page (not just the observatory home, which has its own width override).
for (const width of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", isMobile: width < 700, hasTouch: width < 700 });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/films/the-truman-show", { waitUntil: "networkidle" });
    await page.waitForSelector(".siteHeader", { timeout: 10000 });
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForFunction(() => document.querySelector(".siteHeader")?.hasAttribute("data-scrolled"), { timeout: 5000 });
    const bar = await page.evaluate(() => {
      const r = document.querySelector(".siteHeader").getBoundingClientRect();
      return { gapL: Math.round(r.left), gapR: Math.round(innerWidth - r.right), w: Math.round(r.width) };
    });
    record(`scrolled header is full-bleed at ${width}px`,
      bar.gapL <= 1 && bar.gapR <= 1,
      `gapL=${bar.gapL} gapR=${bar.gapR} width=${bar.w}`);
  } catch (e) {
    record(`scrolled header is full-bleed at ${width}px`, false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// The replacement vector mark must stay visible, never request the retired
// emblem video, preserve its geometry, and move only when policy permits.
for (const reducedMotion of ["no-preference", "reduce"]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion });
  const page = await ctx.newPage();
  const oldRequests = [];
  page.on("request", request => { if (request.url().includes("caustics-hover.mp4")) oldRequests.push(request.url()); });
  try {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const brand = page.locator(".siteHeader .movieBrand");
    const mark = brand.locator(".movieBrandMark");
    await brand.waitFor();
    const before = await brand.boundingBox();
    const allowed = await mark.getAttribute("data-motion-allowed") !== null;
    const angle = () => mark.locator(".movieReel").first().getAttribute("transform");
    const angleBefore = await angle();
    await brand.hover();
    await page.waitForTimeout(650);
    const during = await angle();
    const after = await brand.boundingBox();
    const visible = await page.evaluate(() => {
      const word = document.querySelector(".movieWordmark");
      const letters = word?.querySelector(".movieLetters");
      const tag = word?.querySelector(".movieTag");
      if (!word || !letters || !tag) return false;
      const a = letters.getBBox(), b = tag.getBBox();
      const label = word.closest("a")?.getAttribute("aria-label") ?? "";
      return word.getBoundingClientRect().width > 0 && b.x >= a.x && b.x + b.width <= a.x + a.width
        && label.includes("MOVIE КИНО · ЧЕЛОВЕК · ИСТИНА");
    });
    const active = await mark.getAttribute("data-active") !== null;
    await page.mouse.move(900, 600);
    await page.waitForTimeout(1800);
    const settled = await angle();
    await page.waitForTimeout(250);
    const stopped = await angle() === settled;
    record(`MOVIE vector mark: visible, bounded, policy-aware and settled (${reducedMotion})`,
      visible && oldRequests.length === 0 && !!before && !!after && before.width === after.width && before.height === after.height
        && (allowed ? active && during !== angleBefore : !active && during === angleBefore)
        && (reducedMotion !== "reduce" || !allowed) && stopped,
      `visible=${visible} allowed=${allowed} active=${active} stopped=${stopped} oldRequests=${oldRequests.length}`);
  } catch (e) {
    record(`MOVIE vector mark (${reducedMotion})`, false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// The camera sits on a static studio background. The two entrances lead to
// different places: the opening scene and the complete film selection.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForSelector(".observatoryHero", { timeout: 10000 });
    const response = await page.request.get(BASE + "/api/preview-cover-reel");
    assert.ok(response.ok(), "preview availability endpoint responded");
    const { entries } = await response.json();
    const comp = await page.evaluate(() => {
      const hero = document.querySelector(".observatoryHero");
      const h1 = document.querySelector("#hero-title");
      const aside = document.querySelector(".proverbsAside");
      return {
        arch: document.querySelectorAll(".heroSceneArch").length,
        switch: document.querySelectorAll(".heroSceneSwitch").length,
        art: hero?.getAttribute("data-art"),
        backgroundVideos: hero.querySelectorAll("video").length,
        headline: (h1?.innerText || "").replace(/\s+/g, " ").trim(),
        watch: hero.querySelector(".movieWatchLink")?.getAttribute("href"),
        choose: hero.querySelector(".observatoryCta")?.getAttribute("href"),
        copy: [".observatoryPromise", ".observatoryIntro"].every(selector => {
          const el = hero.querySelector(selector);
          return el && el.getClientRects().length && el.innerText.trim().length > 0;
        }),
        monument: document.querySelectorAll(".proverbsSection").length,
        aside: !!aside,
        asideWhy: [...(aside?.querySelectorAll(".proverbsAsideWhy") || [])].map((p) => p.textContent).join(" "),
        verseElements: document.querySelectorAll(".proverbsCell,.proverbsQuote,.proverbsRef,.proverbsRivet").length,
        chainSteps: [...document.querySelectorAll(".methodChainStep")].map((li) => (li.textContent || "").trim()),
        chainHref: document.querySelector(".methodChainLink")?.getAttribute("href") || "",
        chainPresent: (() => { const c = document.querySelector(".methodChain"); if (!c) return null; const s = getComputedStyle(c); return { opacity: s.opacity, animation: s.animationName }; })(),
        asidePresent: (() => { const a = document.querySelector(".proverbsAside"); if (!a) return null; const s = getComputedStyle(a); return { opacity: s.opacity, animation: s.animationName }; })(),
        published: [...document.querySelectorAll("#films a.filmRow")].map(el => ({
          href: el.getAttribute("href"),
          status: el.querySelector('.coverReelAvailability[data-state="published"]')?.innerText.trim(),
        })),
        drafts: [...document.querySelectorAll('#films .coverReelLink[data-upcoming="true"]')].map(el => ({
          title: el.querySelector(".coverReelTitle strong")?.textContent.trim(),
          status: el.querySelector(".coverReelStatus, .coverReelMeta small:last-child")?.innerText.trim(),
          statusCount: el.querySelectorAll(".coverReelStatus,.coverReelMeta small + small").length,
          links: el.closest(".coverReelCard").querySelectorAll("a[href]").length,
          local: el.matches("button"),
        })),
      };
    });
    record("MOVIE studio has no background video",
      comp.arch === 0 && comp.switch === 0 && comp.art === "studio" && comp.backgroundVideos === 0);
    record("MOVIE cover: headline, introduction and two entrances",
      comp.headline === "За пределами кадра" && comp.copy && comp.choose === "#films" &&
      comp.watch === "/films/the-truman-show/watch", comp.headline);
    record("РЕД.54 biblical view: position, not excuses — no verse, no defensive caveats",
      comp.monument === 0 && comp.aside && comp.verseElements === 0 &&
      /не скрываем библейскую оценку/i.test(comp.asideWhy) &&
      /по Писанию, а не по настроению/i.test(comp.asideWhy) &&
      /двусмысленным/i.test(comp.asideWhy) &&
      /сначала то, что видно в кадре/i.test(comp.asideWhy) &&
      !/если разбирать нечего/i.test(comp.asideWhy) && !/чаще, чем тяж/i.test(comp.asideWhy),
      `monument=${comp.monument} aside=${comp.aside} verseElements=${comp.verseElements}`);
    record("РЕД.54 judgment chain shows the order: observation first, synthesis last",
      comp.chainSteps.length === 7 && comp.chainSteps[0] === "Замечаем деталь" && comp.chainSteps[6] === "Делаем вывод" && comp.chainHref === "/methodology",
      `steps=${comp.chainSteps.join("→")} href=${comp.chainHref}`);
    record("РЕД.55 method block reveals safely: chain + position fully present under reduced-motion",
      !!comp.chainPresent && comp.chainPresent.opacity === "1" && comp.chainPresent.animation === "none" &&
      !!comp.asidePresent && comp.asidePresent.opacity === "1" && comp.asidePresent.animation === "none",
      `chain=${JSON.stringify(comp.chainPresent)} aside=${JSON.stringify(comp.asidePresent)}`);
    // Both endpoints can be broken at once. The preview workflow must prove
    // the known draft was actually delivered before accepting the UI result.
    const preview = process.env.DMR_PREVIEW_CONTENT_ENABLED;
    if (preview === "true") assert.ok(entries.some(e => e.slug === "the-fast-and-the-furious"));
    if (preview === "false") assert.equal(entries.length, 0);
    record("РЕД.56 published cover links to the scene reader; each permitted draft has one status and no public link",
      comp.published.some(a => a.href === "/films/the-truman-show/watch" && /опубликовано/i.test(a.status)) &&
      comp.drafts.length === Math.max(1, entries.length) &&
      (entries.length || comp.drafts.every(d => d.title === "«Форсаж» · 2001" && !d.local && !d.links && d.statusCount === 1)) &&
      entries.every(e => comp.drafts.some(d =>
        d.title === e.title && /в разработке|черновик/i.test(d.status) && d.statusCount === 1 && d.links === 0 && d.local === !!e.parallel?.essay)),
      JSON.stringify({ published: comp.published, drafts: comp.drafts }));
  } catch (e) {
    record("MOVIE homepage composition", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}
// A failed script must leave a picture and two real entrances. The
// native disclosures also work on this version of the page.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/", { waitUntil: "load" });
    const still = page.locator("img.boothPrint");
    await still.evaluate(img => img.decode());
    assert.equal(await still.getAttribute("src"), "/movie/booth/camera.webp");
    assert.ok(await still.isVisible());
    assert.equal(await page.locator(".boothAction,.boothChoice").count(), 0);
    for (const href of ["/films/the-truman-show/watch", "#films"]) {
      assert.ok(await page.locator('.observatoryHero a[href="' + href + '"]').isVisible(), href);
    }
    const summaries = page.locator(".sixLenses .sixLensCard summary");
    assert.equal(await summaries.count(), 6);
    const answers = new Set(), views = new Set();
    const glass = page.locator(".lensGlass img");
    await glass.scrollIntoViewIfNeeded();
    await glass.evaluate(img => img.decode());
    for (const summary of await summaries.all()) {
      for (const selector of [".sixLensTitle", ".sixLensQuestion"]) {
        const part = summary.locator(selector);
        assert.ok(await part.isVisible() && (await part.innerText()).trim(), selector);
      }
      const details = summary.locator("..");
      const wasOpen = await details.evaluate(el => el.open);
      if (wasOpen) await summary.press("Enter");
      assert.ok(!await details.evaluate(el => el.open));
      await summary.press("Enter");
      assert.ok(await details.evaluate(el => el.open));
      const answer = details.locator(".sixLensSummary");
      assert.ok(await answer.isVisible() && (await answer.innerText()).trim(), "the answer is readable");
      answers.add((await answer.innerText()).trim());
      const view = await glass.evaluate(img => {
        const css = getComputedStyle(img);
        const active = getComputedStyle(img.parentElement).opacity === "1";
        return active && css.transform !== "none" && css.clipPath !== "none" ? css.transformOrigin : "";
      });
      assert.ok(view, "the open lens enlarges part of the editorial illustration");
      views.add(view);
      if (!wasOpen) await summary.press("Enter");
    }
    assert.equal(answers.size, 6);
    assert.equal(views.size, 6, "each lens examines a different detail");
    record("No JavaScript: camera, both entrances and six keyboard disclosures", true);
  } catch (e) {
    record("No JavaScript: camera, both entrances and six keyboard disclosures", false, String(e));
  }
  await ctx.close();
}

// Navigate all three objects in the static rendition. A pressed button
// without the corresponding decoded picture cannot pass this test.
for (const width of [1440, 1024, 390, 320]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  try {
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const choices = page.locator("button.boothChoice");
    const action = page.locator("button.boothAction");
    await action.waitFor();
    assert.equal(await choices.count(), 3);
    const introductions = new Set();
    const current = async () => {
      const still = page.locator("img.boothPrint");
      const line = page.locator(".observatoryIntro[aria-live=polite]");
      const text = (await line.innerText()).trim();
      assert.ok(text && await line.isVisible());
      introductions.add(text);
      return still.evaluate(async img => {
        await img.decode();
        const r = img.getBoundingClientRect();
        if (!img.naturalWidth || !img.alt.trim() || !r.width || !r.height || getComputedStyle(img).opacity === "0") {
          throw new Error("Missing object illustration or description");
        }
        return img.currentSrc;
      });
    };
    const seen = new Set();
    for (const [index, choice] of (await choices.all()).entries()) {
      await choice.click();
      const pressed = await choices.evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-pressed")));
      assert.deepEqual(pressed, [0, 1, 2].map(n => String(n === index)));
      const front = await current();
      const initial = await action.getAttribute("aria-pressed");
      assert.match(initial, /^(true|false)$/);
      await action.press("Enter");
      assert.equal(await action.getAttribute("aria-pressed"), String(initial !== "true"));
      const other = await current();
      assert.notEqual(other, front);
      seen.add(front);
      seen.add(other);
      await action.click();
      assert.equal(await action.getAttribute("aria-pressed"), initial);
      assert.equal(await current(), front);
      assert.equal(await choice.getAttribute("aria-pressed"), "true");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.equal(await page.locator(".observatoryHero .movieWatchLink").getAttribute("href"),
        "/films/the-truman-show/watch", "the film entrance survives an angle change");
    }
    assert.equal(seen.size, 6, "each object has two distinct illustrations");
    assert.equal(introductions.size, 6, "every view changes the question for the viewer");
    await choices.first().click();
    assert.equal(new URL(await current()).pathname, "/movie/booth/camera.webp");
    assert.equal(page.url(), BASE + "/");
    record("MOVIE cover: three objects, six reversible views at " + width + "px", true);
  } catch (e) {
    record("MOVIE cover at " + width + "px", false, String(e));
  }
  await ctx.close();
}

// РЕД.49: the article voice keeps the editorial serif, and the Arch relocated
// from the homepage opens the methodology page as a gateway plate.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/films/the-truman-show", { waitUntil: "networkidle" });
    await page.waitForSelector(".articleTitle", { timeout: 10000 });
    const ff = await page.locator(".articleTitle").first().evaluate(el => getComputedStyle(el).fontFamily);
    record("РЕД.49 article voice keeps the editorial serif", /Georgia/i.test(ff), `font=${ff}`);
  } catch (e) {
    record("РЕД.49 article voice keeps the editorial serif", false, String(e).split("\n")[0]);
  }
  try {
    await page.goto(BASE + "/methodology", { waitUntil: "networkidle" });
    await page.waitForSelector(".methodologyArchPlate img", { timeout: 10000 });
    const src = await page.locator(".methodologyArchPlate img").getAttribute("src");
    record("РЕД.49 Arch opens the methodology page", (src || "").includes("gemini-locked-off-poster"), `src=${src}`);
  } catch (e) {
    record("РЕД.49 Arch opens the methodology page", false, String(e).split("\n")[0]);
  }
  try {
    const mb = await page.evaluate(() => {
      const blocks = [...document.querySelectorAll(".methodologyBiblical")];
      const text = blocks.map((b) => b.textContent || "").join(" ");
      const questions = [...document.querySelectorAll(".methodologyBiblicalQuestions li")].map((li) => (li.textContent || "").trim());
      const lensCopy = [...document.querySelectorAll(".methodologyLensList p")].map((p) => p.textContent || "").join(" ");
      return {
        count: blocks.length,
        position: /не скрываем библейскую оценку/i.test(text) && /по Писанию, а не по настроению/i.test(text),
        questions,
        scopeFrame: /Рамка для редакторов/i.test(text) && /наравне с крайним/i.test(text),
        noCaveats: !/если разбирать нечего/i.test(text) && !/чаще, чем тяж/i.test(text) && !/оговорки/i.test(lensCopy),
        verse: document.querySelectorAll(".methodologyBiblical blockquote,.methodologyBiblical cite").length,
      };
    });
    record("РЕД.54 methodology: position once + three questions + editor scope frame, no caveats",
      mb.count === 1 && mb.position && mb.questions.length === 3 &&
      /добром и злом/i.test(mb.questions[0]) && /щадит/i.test(mb.questions[1]) && /привычку/i.test(mb.questions[2]) &&
      mb.scopeFrame && mb.noCaveats && mb.verse === 0,
      `blocks=${mb.count} questions=${mb.questions.length} position=${mb.position} scope=${mb.scopeFrame} noCaveats=${mb.noCaveats}`);
  } catch (e) {
    record("РЕД.54 methodology: position once + three questions + editor scope frame, no caveats", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

await browser.close();
const failed = results.filter(r => !r.ok);
writeFileSync(join(OUT, "manifest.json"), JSON.stringify({ base: BASE, generatedAt: new Date().toISOString(), results }, null, 2));
console.log(`STUDY_EVIDENCE ${failed.length === 0 ? "OK" : "FAILURES=" + failed.length} (${results.length} checks)`);
process.exit(failed.length === 0 ? 0 : 1);
