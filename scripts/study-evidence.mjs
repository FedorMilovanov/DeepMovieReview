// GM-02 study evidence capture — runs in CI to publish auditor-accessible
// artifacts (screenshots + browser asserts + manifest) instead of relying on
// ephemeral sandbox URLs. Uses the playwright-core chromium installed by CI.
// Local override: CHROMIUM_PATH=/path/to/chrome BASE_URL=http://127.0.0.1:3000
import { chromium } from "playwright-core";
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
    await page.waitForSelector("#films", { timeout: 8000 });
    await page.locator('#films a[href*="/films/the-truman-show"]').first().click();
    await page.waitForURL("**/films/the-truman-show**", { timeout: 8000 });
    await page.waitForSelector(".articleShell", { timeout: 8000 });
    await page.goBack();
    await page.waitForTimeout(800);
    const films = await page.locator("#films").count();
    const cards = await page.locator('#films a[href*="/films/the-truman-show"]').count();
    const article = await page.locator(".articleShell").count();
    const title = await page.title();
    record("back-nav restores #films", films === 1 && cards >= 1 && article === 0 && !/Шоу Трумана/.test(title), `films=${films} cards=${cards} article=${article}`);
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
        text: (el?.textContent || "").replace(/\s+/g, " ").trim(),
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
        w: Math.round(box?.width || 0), h: Math.round(box?.height || 0),
        display: style?.display, visibility: style?.visibility,
      };
    });
    record(`publication name stays visible at ${width}px`,
      name.display !== "none" && name.visibility !== "hidden" && name.w > 10 && name.h > 5 && /MOVIE/i.test(name.text) && /КИНО · ЧЕЛОВЕК · ИСТИНА/.test(name.text),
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

// РЕД.49 composition contract (owner's design decisions, guarded so a future
// edit cannot quietly revert them): Depth is the one start cover, the Arch and
// the scene switch are gone from the homepage, the headline carries no trailing
// period, the biblical view (РЕД.54) is a plain side note stating the position —
// no verse, no monument, no defensive caveats («если разбирать нечего», «чаще,
// чем тяжёлые» are both struck) — the judgment chain shows the order of judgment
// (observation first, synthesis last), and the six lenses keep the epic
// black-and-white board.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForSelector(".observatoryHero", { timeout: 10000 });
    const comp = await page.evaluate(() => {
      const hero = document.querySelector(".observatoryHero");
      const title = document.querySelector("#six-lenses-title");
      const grid = document.querySelector(".sixLensesGrid");
      const h1 = document.querySelector("#hero-title");
      const aside = document.querySelector(".proverbsAside");
      return {
        arch: document.querySelectorAll(".heroSceneArch").length,
        switch: document.querySelectorAll(".heroSceneSwitch").length,
        scene: hero?.getAttribute("data-scene"),
        depthCopies: document.querySelectorAll(".heroDepthVideo").length,
        headline: (h1?.textContent || "").replace(/\s+/g, " ").trim(),
        monument: document.querySelectorAll(".proverbsSection").length,
        aside: !!aside,
        asideWhy: [...(aside?.querySelectorAll(".proverbsAsideWhy") || [])].map((p) => p.textContent).join(" "),
        verseElements: document.querySelectorAll(".proverbsCell,.proverbsQuote,.proverbsRef,.proverbsRivet").length,
        lensCards: document.querySelectorAll(".sixLensCard").length,
        lensTitleColor: title ? getComputedStyle(title).color : "",
        lensTitleFont: title ? getComputedStyle(title).fontFamily : "",
        gridGap: grid ? getComputedStyle(grid).rowGap : "",
        chainSteps: [...document.querySelectorAll(".methodChainStep")].map((li) => (li.textContent || "").trim()),
        chainHref: document.querySelector(".methodChainLink")?.getAttribute("href") || "",
        chainPresent: (() => { const c = document.querySelector(".methodChain"); if (!c) return null; const s = getComputedStyle(c); return { opacity: s.opacity, animation: s.animationName }; })(),
        asidePresent: (() => { const a = document.querySelector(".proverbsAside"); if (!a) return null; const s = getComputedStyle(a); return { opacity: s.opacity, animation: s.animationName }; })(),
        reelAvailability: [...document.querySelectorAll(".coverReelAvailability")].map((el) => ({ state: el.getAttribute("data-state"), text: (el.textContent || "").trim() })),
      };
    });
    record("РЕД.49 Depth is the only start cover (no Arch, no switch)",
      comp.arch === 0 && comp.switch === 0 && comp.scene === "depth" && comp.depthCopies === 2,
      `arch=${comp.arch} switch=${comp.switch} scene=${comp.scene} depthCopies=${comp.depthCopies}`);
    record("РЕД.49 headline carries no trailing period",
      /the frame/i.test(comp.headline) && !/frame\./.test(comp.headline),
      `headline="${comp.headline}"`);
    record("РЕД.54 biblical view: position, not excuses — no verse, no defensive caveats",
      comp.monument === 0 && comp.aside && comp.verseElements === 0 &&
      /не скрываем библейскую оценку/i.test(comp.asideWhy) &&
      /по Писанию, а не по настроению/i.test(comp.asideWhy) &&
      /двусмысленным/i.test(comp.asideWhy) &&
      /сначала то, что видно в кадре/i.test(comp.asideWhy) &&
      !/если разбирать нечего/i.test(comp.asideWhy) && !/чаще, чем тяж/i.test(comp.asideWhy),
      `monument=${comp.monument} aside=${comp.aside} verseElements=${comp.verseElements}`);
    record("РЕД.54 judgment chain shows the order: observation first, synthesis last",
      comp.chainSteps.length === 7 && comp.chainSteps[0] === "Наблюдение" && comp.chainSteps[6] === "Синтез" && comp.chainHref === "/methodology",
      `steps=${comp.chainSteps.join("→")} href=${comp.chainHref}`);
    record("РЕД.55 method block reveals safely: chain + position fully present under reduced-motion",
      !!comp.chainPresent && comp.chainPresent.opacity === "1" && comp.chainPresent.animation === "none" &&
      !!comp.asidePresent && comp.asidePresent.opacity === "1" && comp.asidePresent.animation === "none",
      `chain=${JSON.stringify(comp.chainPresent)} aside=${JSON.stringify(comp.asidePresent)}`);
    record("РЕД.56 reel states honest availability: published «Опубликовано», draft «В разработке»",
      comp.reelAvailability.some((a) => a.state === "published" && /Опубликовано/i.test(a.text)) &&
      comp.reelAvailability.some((a) => a.state === "draft" && /В разработке/i.test(a.text)),
      JSON.stringify(comp.reelAvailability));
    record("РЕД.49 six lenses keep the epic black-and-white board",
      comp.lensCards === 6 && comp.lensTitleColor === "rgb(244, 240, 233)" && /Oswald/i.test(comp.lensTitleFont) && comp.gridGap === "1px",
      `cards=${comp.lensCards} color=${comp.lensTitleColor} gap=${comp.gridGap}`);
  } catch (e) {
    record("РЕД.49 homepage composition contract", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}
// W06: the unpublished feature responds to a deliberate activation, not navigation.
for (const reducedMotion of ["no-preference", "reduce"]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const next = page.getByRole("button", { name: "Следующий избранный фильм" });
    const navLayout = await page.evaluate(() => {
      const nav = document.querySelector(".featuredFilmNav");
      const copy = document.querySelector(".featuredFilmCopy");
      const action = document.querySelector(".featuredFilmRead");
      if (!nav || !copy || !action || nav.parentElement !== copy) return false;
      const n = nav.getBoundingClientRect(), c = copy.getBoundingClientRect(), a = action.getBoundingClientRect();
      return n.top >= a.bottom && Math.abs(n.left - c.left) <= 1 && n.right <= c.right + 1 &&
        [...nav.querySelectorAll("button")].every(button => {
          const box = button.getBoundingClientRect();
          return box.width >= 44 && box.height >= 44 && button.querySelector("svg")?.getBoundingClientRect().width <= 16;
        });
    });
    record("W08 compact featured navigation inside editorial copy (" + reducedMotion + ")", navLayout);
    await next.click({ timeout: 10000 });
    const trigger = page.locator(".featuredFilmUnavailable");
    await trigger.waitFor({ timeout: 8000 });
    const before = page.url();
    const allowed = await page.locator(".observatoryHero").getAttribute("data-motion") === "on" && reducedMotion !== "reduce";
    const snapshot = () => page.evaluate(() => {
      const area = document.querySelector(".featuredFilmGrid");
      return {
        poster: area?.querySelector(".featuredFilmArtwork")?.getAnimations().length ?? 0,
        text: area?.querySelector(".featuredFilmPending")?.getAnimations().length ?? 0,
        feedback: area?.getAttribute("data-feedback"),
        links: area?.querySelectorAll('a[href]').length,
      };
    });
    await trigger.click();
    const first = await snapshot();
    await page.waitForTimeout(450);
    await trigger.focus();
    await page.keyboard.press("Enter");
    const repeated = await snapshot();
    const valid = value => value.feedback === "true" && value.links === 0 &&
      (allowed ? value.poster > 0 && value.text > 0 : value.poster === 0 && value.text === 0);
    const stayed = page.url() === before;
    await next.click();
    const reset = await page.locator(".featuredFilmGrid").getAttribute("data-feedback") === null;
    record("W06 unavailable featured film feedback (" + reducedMotion + ")",
      valid(first) && valid(repeated) && stayed && reset,
      JSON.stringify({ allowed, first, repeated, stayed, reset }));
  } catch (e) {
    record("W06 unavailable featured film feedback (" + reducedMotion + ")", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// W09: slide copy may shorten, but the heading and image stay anchored.
for (const width of [1440, 1024, 390, 320]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const next = page.getByRole("button", { name: "Следующий избранный фильм" });
    const previous = page.getByRole("button", { name: "Предыдущий избранный фильм" });
    const title = page.locator("#featured-film-title");
    const geometry = () => page.evaluate(() => {
      const rect = selector => {
        const box = document.querySelector(selector).getBoundingClientRect();
        return { x: box.x + window.scrollX, y: box.y + window.scrollY, w: box.width, h: box.height };
      };
      return { title: rect("#featured-film-title"), image: rect(".featuredFilmArtwork"),
        meta: rect(".featuredFilmMeta"), nav: rect(".featuredFilmNav") };
    });
    const before = await geometry();
    await next.click({ timeout: 10000 });
    await page.locator(".featuredFilmUnavailable").waitFor({ timeout: 8000 });
    const upcoming = await geometry();
    await previous.click();
    await page.locator(".featuredFilmRead").waitFor({ timeout: 8000 });
    const after = await geometry();
    const stable = (a, b) => ["title", "image", "meta"].every(key =>
      Math.abs(a[key].x - b[key].x) <= 1 && Math.abs(a[key].y - b[key].y) <= 1);
    const imageStable = [upcoming, after].every(g =>
      Math.abs(g.image.w - before.image.w) <= 1 && Math.abs(g.image.h - before.image.h) <= 1);
    const navFollows = upcoming.nav.y <= before.nav.y + 1 &&
      Math.abs(after.nav.y - before.nav.y) <= 1;
    record("W09 fixed feature title, natural pagination (" + width + "px)",
      stable(before, upcoming) && stable(before, after) && imageStable && navFollows,
      JSON.stringify({ before, upcoming, after, title: await title.innerText() }));
  } catch (e) {
    record("W09 fixed feature title (" + width + "px)", false, String(e).split("\n")[0]);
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
