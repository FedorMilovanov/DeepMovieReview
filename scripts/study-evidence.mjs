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
      const el = document.querySelector(".siteHeader .brandText");
      const box = el?.getBoundingClientRect();
      const style = el ? getComputedStyle(el) : null;
      return {
        text: (el?.textContent || "").replace(/\s+/g, " ").trim(),
        w: Math.round(box?.width || 0), h: Math.round(box?.height || 0),
        display: style?.display, visibility: style?.visibility,
      };
    });
    record(`publication name stays visible at ${width}px`,
      name.display !== "none" && name.visibility !== "hidden" && name.w > 10 && name.h > 5 && /CAUSTICS/i.test(name.text),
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

// Browser assert: a hover video that fails must leave a readable mark. The
// media load algorithm drops the queued `pause` event, so a handler that trusts
// `onPause` keeps the playing state set: the video has no source and the vector
// idle face stays hidden, and the header shows an empty circle.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  try {
    await page.route("**/caustics-hover.mp4", route => route.abort());
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForSelector(".siteHeader .brand", { timeout: 10000 });
    await page.locator(".siteHeader .brand").hover();
    await page.waitForTimeout(1200);
    const state = await page.evaluate(() => {
      const video = document.querySelector(".brandEmblemVideo");
      const idle = document.querySelector(".brandEmblem");
      return {
        src: video?.getAttribute("src") ?? null,
        playing: video?.hasAttribute("data-playing") ?? false,
        idleHidden: idle?.hasAttribute("data-hidden") ?? true,
        idleBox: idle ? Math.round(idle.getBoundingClientRect().width) : 0,
      };
    });
    record("a failed emblem video leaves the idle face visible",
      !state.src && !state.playing && !state.idleHidden && state.idleBox > 0,
      `src=${state.src} playing=${state.playing} idleHidden=${state.idleHidden} idleWidth=${state.idleBox}`);
  } catch (e) {
    record("a failed emblem video leaves the idle face visible", false, String(e).split("\n")[0]);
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
    record("РЕД.59 hero heading accessible name keeps word spacing: «Look beyond the frame»",
      comp.headline === "Look beyond the frame",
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

// РЕД.58: in forced-colors the scrim gradient is stripped but the poster stays,
// so the reel captions must sit on a solid Canvas plate with system ink to remain
// readable (SEXTANT forced-colors acceptance; IRIS H.3 mandatory branch). Under
// the default emulated palette Canvas resolves to white and CanvasText to black.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", forcedColors: "active" });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForSelector(".coverReelLink", { timeout: 10000 });
    const fc = await page.evaluate(() => {
      const link = document.querySelector('.coverReelLink[href$="the-truman-show"]');
      const cs = (s) => { const e = link?.querySelector(s); return e ? getComputedStyle(e) : null; };
      const caption = cs(".coverReelCaption"), title = cs(".coverReelTitle strong"), cta = cs(".coverReelCta"), index = cs(".coverReelIndex");
      const blend = [...document.querySelectorAll("main *")].filter((e) => {
        const m = getComputedStyle(e).mixBlendMode; return m && m !== "normal";
      }).map((e) => e.className);
      return { active: matchMedia("(forced-colors: active)").matches,
        captionBg: caption?.backgroundColor || "", titleColor: title?.color || "",
        ctaColor: cta?.color || "", indexBg: index?.backgroundColor || "", blend };
    });
    record("РЕД.58 reel captions readable in forced-colors: Canvas plate + system ink",
      fc.active && fc.captionBg === "rgb(255, 255, 255)" && fc.titleColor === "rgb(0, 0, 0)" &&
      fc.indexBg === "rgb(255, 255, 255)" && !!fc.ctaColor && fc.ctaColor !== "rgb(0, 0, 0)",
      JSON.stringify({ ...fc, blend: undefined }));
    record("РЕД.61 homepage forced-colors has no blend-mode elements (SEXTANT scan)",
      fc.active && fc.blend.length === 0, `blend=${JSON.stringify(fc.blend)}`);
  } catch (e) {
    record("РЕД.58 reel captions readable in forced-colors: Canvas plate + system ink", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// РЕД.60 (IRIS P0): on phones the film entry plate stacks the image above a dense
// obsidian panel carrying the thesis question, so the question leaves the bright
// photograph (it read 1.28:1 over the sky). Lock the mobile hierarchy: the copy is
// static (off the photo) on an opaque --surface-1 panel, not an absolute overlay.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/films/the-truman-show?spoilers=none", { waitUntil: "networkidle" });
    await page.waitForSelector(".filmEntryPlate", { timeout: 15000 });
    const plate = await page.evaluate(() => {
      const copy = document.querySelector(".filmEntryPlateCopy");
      const media = document.querySelector(".filmEntryPlateMedia");
      const q = document.querySelector("#film-entry-plate-question");
      const cs = copy ? getComputedStyle(copy) : null;
      return { position: cs?.position || "", bg: cs?.backgroundColor || "",
        mediaPosition: media ? getComputedStyle(media).position : "",
        question: (q?.textContent || "").trim().length > 0 };
    });
    record("РЕД.60 film entry plate: mobile question on a dense panel off the photo",
      plate.position === "static" && plate.bg === "rgb(7, 7, 7)" && plate.mediaPosition === "relative" && plate.question,
      JSON.stringify(plate));
  } catch (e) {
    record("РЕД.60 film entry plate: mobile question on a dense panel off the photo", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// РЕД.62 / РЕД.64: the cover reel's rounded clip must be compositor-safe. On
// hover the card lifts; a playing video texture used to escape overflow:hidden +
// border-radius (and even contain:paint) on hardware GPUs and leak a bright
// slice of the loop below the bottom edge. РЕД.62 added contain:paint and dropped
// the loop's lagging translate3d/backface hints; the owner confirmed the leak
// persisted, so РЕД.64 wraps the media in a hard clip-path rounded clip (a
// compositor clip node every descendant layer must honour). Lock both layers so
// the fix cannot regress (the leak itself is hardware-GPU-specific).
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForSelector(".coverReelLink", { timeout: 10000 });
    await page.locator(".coverReelLink").first().hover();
    await page.waitForTimeout(400);
    const clip = await page.evaluate(() => {
      const link = document.querySelector(".coverReelLink");
      const video = document.querySelector(".coverReelVideo");
      const media = document.querySelector(".coverReelMedia");
      const ls = link ? getComputedStyle(link) : null;
      const vs = video ? getComputedStyle(video) : null;
      const ms = media ? getComputedStyle(media) : null;
      return { contain: ls?.contain || "", overflow: ls?.overflow || "", radius: ls?.borderRadius || "",
        videoBackface: vs?.backfaceVisibility || "", videoTransform: vs?.transform || "",
        mediaPresent: !!media, mediaClip: ms?.clipPath || "", mediaOverflow: ms?.overflow || "",
        videoInMedia: !!(media && video && media.contains(video)) };
    });
    record("РЕД.62 cover reel card clip is compositor-safe (contain:paint; no lagging video layer)",
      clip.contain === "paint" && clip.overflow === "hidden" && clip.radius === "14px" &&
      clip.videoBackface === "visible" && clip.videoTransform === "none",
      JSON.stringify({ contain: clip.contain, overflow: clip.overflow, radius: clip.radius, videoBackface: clip.videoBackface, videoTransform: clip.videoTransform }));
    record("РЕД.64 cover reel media has a hard clip-path rounded clip wrapping the loop",
      clip.mediaPresent && /inset/.test(clip.mediaClip) && /14px/.test(clip.mediaClip) &&
      clip.mediaOverflow === "hidden" && clip.videoInMedia,
      JSON.stringify({ mediaClip: clip.mediaClip, mediaOverflow: clip.mediaOverflow, videoInMedia: clip.videoInMedia }));
  } catch (e) {
    record("РЕД.62 cover reel card clip is compositor-safe (contain:paint; no lagging video layer)", false, String(e).split("\n")[0]);
    record("РЕД.64 cover reel media has a hard clip-path rounded clip wrapping the loop", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// РЕД.63 / РЕД.65 (VERNIER N10 + scripts-blocked regression): the no-JS article
// outline used to be ~791px in flow and unmount on hydration's portal move,
// collapsing the flow above a deep-link reader (CLS ~0.85, anchor ~650px
// off-screen). РЕД.63 hid it with display:none + <noscript>, which fixed CLS but
// hid the list when scripting was on but blocked (JS ignores <noscript>, React
// never hydrates). РЕД.65 makes the fallback a closed native <details>: a slim
// summary row in flow (good deep-link CLS) that stays visible and expandable in
// every non-hydrated mode — scripting off AND scripting on-but-blocked. Lock all
// three: good-CLS deep-link landing, scripting-off outline, scripts-blocked outline.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  try {
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(BASE + "/films/the-truman-show?spoilers=full#truman-article-method", { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);
    const dl = await page.evaluate(() => {
      const t = document.getElementById("truman-article-method");
      return { cls: +window.__cls.toFixed(4), targetTop: t ? Math.round(t.getBoundingClientRect().top) : null,
        fallbackAbsent: !document.querySelector(".articleOutlineFallback") };
    });
    record("РЕД.63 film deep-link: good CLS + on-screen anchor (no outline collapse)",
      dl.cls < 0.1 && dl.targetTop !== null && dl.targetTop >= 0 && dl.targetTop < 900 && dl.fallbackAbsent,
      JSON.stringify(dl));
  } catch (e) {
    record("РЕД.63 film deep-link: good CLS + on-screen anchor (no outline collapse)", false, String(e).split("\n")[0]);
  }
  await ctx.close();

  // Scripting off: the closed <details> outline is present and opens natively.
  const nojs = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const np = await nojs.newPage();
  try {
    await np.goto(BASE + "/films/the-truman-show?spoilers=full", { waitUntil: "networkidle" });
    const det = np.locator("details.articleOutlineFallback");
    const present = (await det.count()) === 1;
    const summary = (await det.locator("> summary").count()) === 1;
    const links = await det.locator("nav.articleOutline a").count();
    const label = await det.locator("nav.articleOutline").getAttribute("aria-label");
    await det.locator("> summary").click();
    const opens = await det.locator("nav.articleOutline").isVisible();
    record("РЕД.63 scripting-off reader keeps an expandable article outline",
      present && summary && links > 0 && label === "Разделы статьи без JavaScript" && opens,
      JSON.stringify({ present, summary, links, label, opens }));
  } catch (e) {
    record("РЕД.63 scripting-off reader keeps an expandable article outline", false, String(e).split("\n")[0]);
  }
  await nojs.close();

  // РЕД.65: scripting on but .js blocked — React never hydrates and <noscript> is
  // ignored, yet the closed <details> must stay visible and openable natively.
  const blocked = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await blocked.route("**/*", (route) => (route.request().resourceType() === "script" ? route.abort() : route.continue()));
  const bp = await blocked.newPage();
  try {
    await bp.goto(BASE + "/films/the-truman-show?spoilers=full", { waitUntil: "domcontentloaded" });
    await bp.waitForLoadState("load");
    const det = bp.locator("details.articleOutlineFallback");
    const present = (await det.count()) === 1;
    const box = present ? await det.boundingBox() : null;
    const visible = !!box && box.height > 0;
    const links = await det.locator("nav.articleOutline a").count();
    // РЕД.66 (VERNIER 7299856270): the summary is a touch control — WCAG 2.5.8
    // asks for at least a 24×24 target; the site standard is 44px high.
    const sumBox = await det.locator("> summary").boundingBox();
    const tapOk = !!sumBox && sumBox.height >= 24 && sumBox.width >= 24;
    await det.locator("> summary").click();
    const opens = await det.locator("nav.articleOutline").isVisible();
    record("РЕД.65 scripts-blocked reader keeps a visible, expandable article outline",
      present && visible && links > 0 && tapOk && opens,
      JSON.stringify({ present, visible, closedHeight: box ? Math.round(box.height) : 0, summaryH: sumBox ? +sumBox.height.toFixed(1) : 0, links, opens }));
  } catch (e) {
    record("РЕД.65 scripts-blocked reader keeps a visible, expandable article outline", false, String(e).split("\n")[0]);
  }
  await blocked.close();
}

// РЕД.66 (VERNIER 7299204248, SEXTANT 7299331977): the header outline trigger
// must never overlap the menu button on phone widths. The collision hides from
// scrollWidth guards — the flex slot shrinks below the button while the button
// overhangs its slot — so assert the rectangles directly at 320/375/390 and
// keep the 44px touch height. Also lock the no-JS summary tap target at 390.
{
  const widths = [320, 375, 390];
  const rows = [];
  for (const width of widths) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 } });
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + "/films/the-truman-show?spoilers=full", { waitUntil: "networkidle" });
      await page.waitForSelector(".readingOutlineTrigger", { state: "visible" });
      const m = await page.evaluate(() => {
        const r = (s) => { const el = document.querySelector(s); if (!el) return null; const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, height: b.height }; };
        const trigger = r(".readingOutlineTrigger"), menu = r(".menuButton");
        return { gap: trigger && menu ? +(menu.left - trigger.right).toFixed(1) : null,
          triggerH: trigger ? Math.round(trigger.height) : 0,
          scrollW: document.documentElement.scrollWidth, innerW: innerWidth };
      });
      rows.push({ width, ...m });
    } catch (e) {
      rows.push({ width, error: String(e).split("\n")[0] });
    }
    await ctx.close();
  }
  const ok = rows.every((r) => r.gap !== null && r.gap !== undefined && r.gap >= 0 && r.triggerH >= 44 && r.scrollW <= r.innerW + 1);
  record("РЕД.66 header outline trigger clears the menu button at 320/375/390 (44px touch)", ok, JSON.stringify(rows));
}

// РЕД.67 (SEXTANT finding 4 / recipe A; experience-contract DoD «reduced-motion
// equivalent»): the verdict-core optics used to run two 12s tweens even under
// prefers-reduced-motion (`repeat: 0` still glided to the rest pose over 12s).
// Lock both directions: reduce → no running optics animation; auto → the 12s
// loop is alive (guards against an `initial={false}`-style kill for everyone).
{
  const opticsProbe = async (reducedMotion) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion });
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + "/films/the-truman-show?spoilers=full", { waitUntil: "load" });
      await page.waitForTimeout(2500);
      return await page.evaluate(() => {
        const el = document.querySelector('[class*="optics"]');
        const running = document.getAnimations().filter((a) => a.playState === "running"
          && a.effect?.target instanceof Element && a.effect.target.matches('[class*="optics"]'));
        return { present: !!el, running: running.length,
          durations: running.map((a) => a.effect?.getTiming?.().duration) };
      });
    } finally {
      await ctx.close();
    }
  };
  try {
    const reduced = await opticsProbe("reduce");
    const auto = await opticsProbe("no-preference");
    record("РЕД.67 verdict-core optics: reduced-motion snaps to rest, auto keeps the 12s loop",
      reduced.present && reduced.running === 0 && auto.present && auto.running >= 1 && auto.durations.includes(12000),
      JSON.stringify({ reduced, auto }));
  } catch (e) {
    record("РЕД.67 verdict-core optics: reduced-motion snaps to rest, auto keeps the 12s loop", false, String(e).split("\n")[0]);
  }
}

// РЕД.68 (РЕД.63 anti-pattern in DIVE): the «interactive choices need JavaScript»
// hint was a <noscript>, which scripts-blocked browsers ignore — leaving 26
// disabled controls with no explanation. Gate on hydration so the hint survives
// no-JS AND scripts-blocked, and unmounts only after real hydration. Lock all three.
{
  const diveHint = async (mode) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: mode !== "nojs" });
    if (mode === "blocked") await ctx.route("**/*", (r) => (r.request().resourceType() === "script" ? r.abort() : r.continue()));
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + "/films/the-truman-show/dive?spoilers=full", { waitUntil: "load" });
      if (mode === "js") await page.waitForTimeout(1200);
      // РЕД.73 / docs/09 §38: the explanation is still served in every non-hydrated
      // mode, but visuallyHidden and bound with aria-describedby so it owns no flow.
      const hint = page.locator("#investigation-scripts-unavailable");
      const count = await hint.count();
      const hidden = count > 0 ? await hint.first().evaluate((el) => el.classList.contains("visuallyHidden")) : false;
      const bound = await page.locator('[aria-describedby="investigation-scripts-unavailable"]').count();
      const disabled = await page.locator("main button:disabled").count();
      return { present: count > 0, hidden, bound, disabled };
    } finally {
      await ctx.close();
    }
  };
  try {
    const nojs = await diveHint("nojs");
    const blocked = await diveHint("blocked");
    const js = await diveHint("js");
    record("РЕД.68/73 DIVE explanation served in no-JS and blocked, zero-flow, unmounts after hydration",
      nojs.present && nojs.hidden && nojs.bound > 0 && blocked.present && blocked.hidden && blocked.bound > 0 && blocked.disabled > 0 && !js.present,
      JSON.stringify({ nojs, blocked, js }));
  } catch (e) {
    record("РЕД.68/73 DIVE explanation served in no-JS and blocked, zero-flow, unmounts after hydration", false, String(e).split("\n")[0]);
  }
}

// РЕД.69 (owner bug, image-12.png): the DIVE channel/lens grids used the default
// align-items:stretch, so opening Канал 01 grew the CLOSED Канал 02 to the same
// height — a huge empty panel the owner read as «Канал 2 открывается пустой».
// align-items:start keeps each <details> at its own height. Lock it: after
// opening channel 1, the closed channel 2 must stay short, not match its neighbour.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/films/the-truman-show/dive?spoilers=full", { waitUntil: "load" });
    await page.waitForTimeout(1200);
    await page.locator("main details summary", { hasText: "Канал 01" }).click();
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => {
      const byTitle = (t) => Array.from(document.querySelectorAll("main details"))
        .find((d) => d.querySelector("summary")?.textContent.includes(t));
      const ch1 = byTitle("Канал 01"), ch2 = byTitle("Канал 02");
      const h = (d) => (d ? Math.round(d.getBoundingClientRect().height) : null);
      return { ch1Open: ch1?.open, ch2Open: ch2?.open, ch1H: h(ch1), ch2H: h(ch2) };
    });
    record("РЕД.69 DIVE open channel does not stretch its closed neighbour into an empty box",
      m.ch1Open === true && m.ch2Open === false && m.ch1H > 400 && m.ch2H !== null && m.ch2H < m.ch1H * 0.5,
      JSON.stringify(m));
  } catch (e) {
    record("РЕД.69 DIVE open channel does not stretch its closed neighbour into an empty box", false, String(e).split("\n")[0]);
  }
  await ctx.close();
}

// РЕД.70 (VERNIER 7301157253, experience-contract Step 1 «Double Exposure»): the
// SceneStudy reading fallback was a <noscript>, so scripts-blocked lost 673 words
// (356 vs 1029) — inert shutter AND hidden text. Gate on hydration: a closed native
// <details> opens without script in no-JS AND scripts-blocked, unmounts after real
// hydration. Lock all three: the full beat corpus is reachable when scripts cannot run.
{
  const studyFallback = async (mode) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: mode !== "nojs" });
    if (mode === "blocked") await ctx.route("**/*", (r) => (r.request().resourceType() === "script" ? r.abort() : r.continue()));
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + "/films/the-truman-show/study/kitchen?spoilers=full", { waitUntil: "load" });
      if (mode === "js") await page.waitForTimeout(1200);
      const det = page.locator("details.studyNoScript");
      const present = (await det.count()) === 1;
      if (!present) return { present, articles: 0, words: 0 };
      await det.locator("> summary").click();
      const articles = await det.locator("article").count();
      const words = await page.evaluate(() => document.querySelector("main").innerText.trim().split(/\s+/).filter(Boolean).length);
      return { present, articles, words };
    } finally {
      await ctx.close();
    }
  };
  try {
    const nojs = await studyFallback("nojs");
    const blocked = await studyFallback("blocked");
    const js = await studyFallback("js");
    // РЕД.73 / docs/09 §38: the reading version is no longer transient. It is a
    // permanent disclosure served in EVERY mode, so hydration removes nothing and
    // the 153px lift is gone. Contract updated from "unmounts in JS" to "present
    // and openable in all three modes" — stronger on availability, not weaker.
    record("РЕД.70/73 SceneStudy reading version served in all modes, opens natively, never unmounts",
      nojs.present && nojs.articles === 5 && nojs.words > 900 && blocked.present && blocked.articles === 5 && blocked.words > 900 && js.present && js.articles === 5 && js.words > 900,
      JSON.stringify({ nojs, blocked, js }));
  } catch (e) {
    record("РЕД.70/73 SceneStudy reading version served in all modes, opens natively, never unmounts", false, String(e).split("\n")[0]);
  }
}

// РЕД.70 (docs/09 §31, OCTANT round 21): the six core faces are self-hosted with
// stable URLs and preloaded so the first paint uses the real fonts (no swap reflow).
// Lock the six preload links and the measured study CLS so the N12 fix cannot regress.
{
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(BASE + "/films/the-truman-show/study/kitchen?spoilers=full", { waitUntil: "load" });
    await page.waitForTimeout(1800);
    const preloads = await page.evaluate(() => Array.from(document.querySelectorAll('link[rel="preload"][as="font"]')).map((l) => l.getAttribute("href")));
    const cls = await page.evaluate(() => +window.__cls.toFixed(4));
    record("РЕД.70 core fonts preloaded (6) and study first-viewport CLS stays ≤0.03 @390",
      preloads.length === 6 && preloads.every((h) => /\/fonts\/(inter|oswald|jetbrains-mono)-(latin|cyrillic)\.woff2$/.test(h)) && cls <= 0.03,
      JSON.stringify({ preloadCount: preloads.length, cls }));
    await ctx.close();
  } catch (e) {
    record("РЕД.70 core fonts preloaded (6) and study first-viewport CLS stays ≤0.03 @390", false, String(e).split("\n")[0]);
  }
}

// РЕД.71 (WORK-ORDER-COPY P1/P3, EDITORIAL-STANDARD §1.1/§1.6): the medium type
// («Авторская иллюстрация», «Кадр фильма ·») is a service label answering the
// editors' question, not the reader's. It must not be printed under pictures,
// while the drawing≠frame provenance MUST survive in alt for screen readers.
// Prose paragraphs are excluded: an article sentence may legitimately discuss a
// frame. Lock both halves so neither the label nor the honesty can regress.
{
  try {
    const probe = async (path) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
      const page = await ctx.newPage();
      try {
        await page.goto(BASE + path, { waitUntil: "load" });
        await page.waitForTimeout(1200);
        return await page.evaluate(() => {
          let labels = 0;
          const walker = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            if (node.parentElement?.closest("p.articleParagraph")) continue;
            if (/Авторская иллюстрация|Кадр фильма\s*·/.test(node.textContent)) labels += 1;
          }
          const alts = Array.from(document.querySelectorAll("main img[alt]")).map((i) => i.alt);
          return { labels, altProvenance: alts.filter((a) => /не кадр из фильма/.test(a)).length };
        });
      } finally {
        await ctx.close();
      }
    };
    const article = await probe("/films/the-truman-show/article?spoilers=full");
    const study = await probe("/films/the-truman-show/study/kitchen?spoilers=full");
    record("РЕД.71 no visible medium-type labels under pictures, provenance kept in alt",
      article.labels === 0 && study.labels === 0 && article.altProvenance >= 17 && study.altProvenance >= 1,
      JSON.stringify({ article, study }));
  } catch (e) {
    record("РЕД.71 no visible medium-type labels under pictures, provenance kept in alt", false, String(e).split("\n")[0]);
  }
}

await browser.close();
const failed = results.filter(r => !r.ok);
writeFileSync(join(OUT, "manifest.json"), JSON.stringify({ base: BASE, generatedAt: new Date().toISOString(), results }, null, 2));
console.log(`STUDY_EVIDENCE ${failed.length === 0 ? "OK" : "FAILURES=" + failed.length} (${results.length} checks)`);
process.exit(failed.length === 0 ? 0 : 1);
