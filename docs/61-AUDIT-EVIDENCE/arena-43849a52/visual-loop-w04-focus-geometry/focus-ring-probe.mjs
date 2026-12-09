// VISUAL LOOP W04 — focus-ring visibility & geometry (keyboard Tab stops).
// Method: Tab through stops; per stop capture focused styles + rect, mark element with data-w04-probe=N,
// then on the NEXT Tab (focus moved away naturally, sequential nav preserved) re-measure the marked
// element unfocused and diff. Observed facts only.
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3215";
const OUT = process.argv[3] || "/tmp/w04-out";
const ROUTES = [
  { id: "home", path: "/" },
  { id: "article", path: "/films/the-truman-show/article?spoilers=full" },
  { id: "reader", path: "/films/the-truman-show/article/reading" },
];
const WIDTHS = [320, 360, 1440];
const MAX_STOPS = 18;

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

const STYLE_KEYS = ["outline", "boxShadow", "background", "color", "borderColor", "transform"];

const grabStyles = (el, cs) => ({
  outline: cs.outlineStyle + "|" + cs.outlineWidth + "|" + cs.outlineColor + "|" + cs.outlineOffset,
  boxShadow: cs.boxShadow, background: cs.backgroundColor, color: cs.color,
  borderColor: cs.borderColor + "|" + cs.borderWidth, transform: cs.transform,
});

const probeFocused = async (page, marker) =>
  await page.evaluate((m) => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const header = document.querySelector("header");
    const headerRect = header ? header.getBoundingClientRect() : null;
    el.setAttribute("data-w04-probe", String(m));
    const grab = (c) => ({
      outline: c.outlineStyle + "|" + c.outlineWidth + "|" + c.outlineColor + "|" + c.outlineOffset,
      boxShadow: c.boxShadow, background: c.backgroundColor, color: c.color,
      borderColor: c.borderColor + "|" + c.borderWidth, transform: c.transform,
    });
    return {
      tag: el.tagName.toLowerCase(),
      text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 32),
      href: el.getAttribute("href"),
      cls: (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || "").toString().slice(0, 40),
      tabIndex: el.tabIndex,
      rect: { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) },
      inViewport: r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1,
      underHeader: headerRect && headerRect.height > 0 ? !(r.bottom <= headerRect.top || r.top >= headerRect.bottom) : false,
      headerH: headerRect ? Math.round(headerRect.height) : 0,
      focused: grab(cs),
      focusedOutlineW: parseFloat(cs.outlineWidth) || 0,
    };
  }, marker);

const probeUnfocused = async (page, marker) =>
  await page.evaluate((m) => {
    const el = document.querySelector(`[data-w04-probe="${m}"]`);
    if (!el) return null;
    const c = getComputedStyle(el);
    return {
      outline: c.outlineStyle + "|" + c.outlineWidth + "|" + c.outlineColor + "|" + c.outlineOffset,
      boxShadow: c.boxShadow, background: c.backgroundColor, color: c.color,
      borderColor: c.borderColor + "|" + c.borderWidth, transform: c.transform,
    };
  }, marker);

for (const route of ROUTES) {
  for (const w of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(BASE + route.path, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.scrollTo(0, 0));
    const stops = [];
    let prevMarker = null;
    for (let i = 0; i < MAX_STOPS; i++) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(120);
      if (prevMarker !== null) {
        const unf = await probeUnfocused(page, prevMarker);
        const st = stops.find((s) => s.i === prevMarker);
        if (unf && st) {
          st.styleDelta = STYLE_KEYS.filter((k) => st.focused[k] !== unf[k]);
          st.ringVisible = st.styleDelta.includes("outline") ? st.focusedOutlineW > 0 : getShadow(st.focused.boxShadow);
          delete st.focused;
        }
        prevMarker = null;
      }
      const focused = await probeFocused(page, i);
      if (!focused) { stops.push({ i, tag: "body-or-none" }); continue; }
      if ((route.id === "home" && w === 320 && i < 3) || (route.id === "reader" && w === 1440 && i < 2) || (route.id === "article" && w === 360 && i < 2)) {
        await page.screenshot({ path: `${OUT}/focus-${route.id}-${w}-stop${i}.png` });
      }
      stops.push({ i, ...focused });
      prevMarker = i;
    }
    if (prevMarker !== null) {
      const unf = await probeUnfocused(page, prevMarker);
      const st = stops.find((s) => s.i === prevMarker);
      if (unf && st) {
        st.styleDelta = STYLE_KEYS.filter((k) => st.focused[k] !== unf[k]);
        st.ringVisible = st.styleDelta.includes("outline") ? st.focusedOutlineW > 0 : getShadow(st.focused.boxShadow);
        delete st.focused;
      }
    }
    runs.push({ route: route.id, w, stops });
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/focus-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  const measured = r.stops.filter((s) => s.styleDelta);
  const noDelta = measured.filter((s) => s.styleDelta.length === 0);
  const clipped = r.stops.filter((s) => s.inViewport === false);
  const under = r.stops.filter((s) => s.underHeader === true);
  console.log(`FOCUS ${r.route}@${r.w}: stops=${r.stops.length} noStyleDelta=${noDelta.length} outOfViewport=${clipped.length} underHeader=${under.length}`);
}
function getShadow(sh) { return sh !== "none"; }
