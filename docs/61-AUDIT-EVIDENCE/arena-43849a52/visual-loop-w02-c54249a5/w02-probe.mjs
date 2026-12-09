// PRISM-43849a52 — VISUAL LOOP W02 on merged production head c54249a5:
// hover/focus-visible states, spoiler-level visual deltas, study-door font voice.
// Usage: CHROME_BIN=/tmp/chromium node w02-probe.mjs <baseUrl> <outDir>
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3214";
const OUT = process.argv[3] || "/tmp/w02-out";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const report = { base: BASE, hover: [], fonts: {}, spoilers: [] };

function styleOf() {
  return (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const s = getComputedStyle(el);
    return {
      borderColor: s.borderColor, backgroundColor: s.backgroundColor, opacity: s.opacity,
      color: s.color, transform: s.transform, boxShadow: s.boxShadow.slice(0, 60), outline: s.outlineStyle,
    };
  };
}

// ---- 1. hover + focus-visible states at 390 and 1440 on home + reader
const TARGETS = [
  ["home-cta", "/", 'a:has-text("Выбрать фильм")'],
  ["home-about", "/", 'a:has-text("О журнале")'],
  ["home-nav", "/", 'header a:has-text("ФИЛЬМЫ")'],
  ["home-reel-next", "/", 'button[aria-label="Следующая обложка"]'],
  ["reader-sections", "/films/the-truman-show/article", 'button:has-text("Разделы")'],
  ["study-door-cta", "/films/the-truman-show/study/kitchen", 'a:has-text("Открыть исследование")'],
];
for (const w of [390, 1440]) {
  for (const [name, path, sel] of TARGETS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(2400);
      await page.waitForSelector(sel, { timeout: 12000, state: "visible" }).catch(() => {});
      const el = await page.$(sel);
      if (!el) { report.hover.push({ name, w, error: "not found" }); await ctx.close(); continue; }
      const styleOfNode = (node) => {
        const st = getComputedStyle(node);
        return { borderColor: st.borderColor, backgroundColor: st.backgroundColor, opacity: st.opacity, color: st.color, transform: st.transform, boxShadow: st.boxShadow.slice(0, 60), outline: st.outlineStyle };
      };
      const before2 = await el.evaluate(styleOfNode);
      await el.screenshot({ path: `${OUT}/hov-${name}-${w}-rest.png` });
      await el.hover();
      await page.waitForTimeout(450);
      const hover = await el.evaluate(styleOfNode);
      await el.screenshot({ path: `${OUT}/hov-${name}-${w}-hover.png` });
      // focus-visible via keyboard: blur, Tab until match
      await page.mouse.move(2, 2);
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      let focused = false;
      for (let i = 0; i < 10; i++) {
        await page.keyboard.press("Tab");
        const isIt = await el.evaluate((node) => document.activeElement === node);
        if (isIt) { focused = true; break; }
      }
      let focusStyle = null;
      if (focused) {
        await page.waitForTimeout(350);
        focusStyle = await el.evaluate(styleOfNode);
        await el.screenshot({ path: `${OUT}/hov-${name}-${w}-focus.png` });
      }
      report.hover.push({ name, w, before: before2, hover, focusStyle, keyboardFocused: focused });
    } catch (e) {
      report.hover.push({ name, w, error: String(e).slice(0, 120) });
    }
    await ctx.close();
  }
}

// ---- 2. display voice fonts: study door + article + home h1
for (const [name, path] of [["study-door", "/films/the-truman-show/study/kitchen"], ["article", "/films/the-truman-show/article"], ["home", "/"], ["films", "/films"]]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2200);
  report.fonts[name] = await page.evaluate(() => {
    const out = [];
    for (const sel of ["h1", "h2"]) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const s = getComputedStyle(el);
      out.push({ sel, text: (el.textContent || "").trim().slice(0, 32), family: s.fontFamily, weight: s.fontWeight, transform: s.textTransform, tracking: s.letterSpacing });
    }
    return out;
  });
  await ctx.close();
}

// ---- 3. spoiler-level visual deltas: article none vs full
for (const w of [390, 1440]) {
  for (const level of ["none", "full"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/films/the-truman-show/article?spoilers=${level}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2600);
    const m = await page.evaluate(() => {
      const de = document.scrollingElement;
      return {
        scrollHeight: de.scrollHeight,
        overflowX: de.scrollWidth - de.clientWidth,
        h2count: document.querySelectorAll("h2").length,
        h3count: document.querySelectorAll("h3").length,
        hiddenMarkers: document.querySelectorAll('[data-spoiler-hidden], [hidden]').length,
      };
    });
    await page.screenshot({ path: `${OUT}/spoiler-article-${w}-${level}-top.png` });
    await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight * 0.5));
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/spoiler-article-${w}-${level}-mid.png` });
    report.spoilers.push({ route: "article", w, level, ...m });
    await ctx.close();
  }
}

await browser.close();
fs.writeFileSync(`${OUT}/w02-report.json`, JSON.stringify(report, null, 2));
console.log("hover rows:", report.hover.length, "spoiler rows:", report.spoilers.length);
for (const h of report.hover) console.log("HOV", h.name, h.w, h.error ? h.error : (JSON.stringify({ d: h.before && h.hover && h.before.borderColor !== h.hover.borderColor, bg: h.before && h.hover && h.before.backgroundColor !== h.hover.backgroundColor, focus: h.keyboardFocused })));
for (const s of report.spoilers) console.log("SPO", s.route, s.w, s.level, "h2=" + s.h2count, "h3=" + s.h3count, "hidden=" + s.hiddenMarkers, "scrollH=" + s.scrollHeight, "ovf=" + s.overflowX);
