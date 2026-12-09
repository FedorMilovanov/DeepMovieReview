// W04 follow-up: settled scroll + :focus/:focus-visible matching (resolve probe-1 artifacts).
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3215";
const OUT = process.argv[3] || "/tmp/w04-out";
const ROUTES = [
  { id: "home", path: "/" },
  { id: "article", path: "/films/the-truman-show/article?spoilers=full" },
  { id: "reader", path: "/films/the-truman-show/article/reading" },
];
const WIDTHS = [320, 1440];
const MAX_STOPS = 18;
const STYLE_KEYS = ["outline", "boxShadow", "background", "color", "borderColor", "transform"];

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

const settle = async (page) => {
  let prev = -1, stable = 0;
  for (let k = 0; k < 10 && stable < 2; k++) {
    await page.waitForTimeout(150);
    const y = await page.evaluate(() => window.scrollY);
    if (y === prev) stable++; else stable = 0;
    prev = y;
  }
};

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
      await settle(page);
      if (prevMarker !== null) {
        const unf = await page.evaluate((m) => {
          const el = document.querySelector(`[data-w04b="${m}"]`);
          if (!el) return null;
          const c = getComputedStyle(el);
          return {
            outline: c.outlineStyle + "|" + c.outlineWidth + "|" + c.outlineColor + "|" + c.outlineOffset,
            boxShadow: c.boxShadow, background: c.backgroundColor, color: c.color,
            borderColor: c.borderColor + "|" + c.borderWidth, transform: c.transform,
          };
        }, prevMarker);
        const st = stops.find((s) => s.i === prevMarker);
        if (unf && st) { st.styleDelta = STYLE_KEYS.filter((k) => st.focused[k] !== unf[k]); delete st.focused; }
        prevMarker = null;
      }
      const focused = await page.evaluate((m) => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const header = document.querySelector("header");
        const hr = header ? header.getBoundingClientRect() : null;
        el.setAttribute("data-w04b", String(m));
        return {
          tag: el.tagName.toLowerCase(),
          text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 32),
          href: el.getAttribute("href"),
          cls: (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || "").toString().slice(0, 48),
          isFocus: el.matches(":focus"), isFocusVisible: el.matches(":focus-visible"),
          rect: { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) },
          inViewport: r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1,
          underHeader: hr && hr.height > 0 ? !(r.bottom <= hr.top || r.top >= hr.bottom) : false,
          focused: {
            outline: cs.outlineStyle + "|" + cs.outlineWidth + "|" + cs.outlineColor + "|" + cs.outlineOffset,
            boxShadow: cs.boxShadow, background: cs.backgroundColor, color: cs.color,
            borderColor: cs.borderColor + "|" + cs.borderWidth, transform: cs.transform,
          },
        };
      }, i);
      if (!focused) { stops.push({ i, tag: "body-or-none" }); continue; }
      stops.push({ i, ...focused });
      prevMarker = i;
    }
    if (prevMarker !== null) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(150);
      const unf = await page.evaluate((m) => {
        const el = document.querySelector(`[data-w04b="${m}"]`);
        if (!el) return null;
        const c = getComputedStyle(el);
        return {
          outline: c.outlineStyle + "|" + c.outlineWidth + "|" + c.outlineColor + "|" + c.outlineOffset,
          boxShadow: c.boxShadow, background: c.backgroundColor, color: c.color,
          borderColor: c.borderColor + "|" + c.borderWidth, transform: c.transform,
        };
      }, prevMarker);
      const st = stops.find((s) => s.i === prevMarker);
      if (unf && st) { st.styleDelta = STYLE_KEYS.filter((k) => st.focused[k] !== unf[k]); delete st.focused; }
    }
    runs.push({ route: route.id, w, stops });
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/focus-settled-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  const m = r.stops.filter((s) => s.styleDelta);
  const nd = m.filter((s) => s.styleDelta.length === 0);
  const nv = m.filter((s) => !s.isFocusVisible);
  const ov = r.stops.filter((s) => s.inViewport === false);
  const uh = r.stops.filter((s) => s.underHeader === true);
  console.log(`SETTLED ${r.route}@${r.w}: stops=${r.stops.length} noDelta=${nd.length} notFocusVisible=${nv.length} outOfViewport=${ov.length} underHeader=${uh.length}`);
}
