// VISUAL LOOP W07 v2 — session gate → unlock link (spoiler query) → experience → marker states.
// Gate CTAs are <Link> anchors (not buttons) — v1 clicked nothing. Observed facts only.
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3218";
const OUT = process.argv[3] || "/tmp/w07-out";

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

const snapshot = async (page, tag) => {
  const snap = await page.evaluate(() => {
    const de = document.scrollingElement;
    const heads = Array.from(document.querySelectorAll("h1,h2")).slice(0, 6).map((h) => h.tagName + ":" + (h.textContent || "").trim().slice(0, 40));
    const interactives = Array.from(document.querySelectorAll("button,a[href],[role=button],[aria-pressed],[aria-current]")).map((el) => ({
      tag: el.tagName.toLowerCase(),
      text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 44),
      href: el.getAttribute("href"),
      pressed: el.getAttribute("aria-pressed"),
      current: el.getAttribute("aria-current"),
      expanded: el.getAttribute("aria-expanded"),
      disabled: el.disabled === true,
    }));
    return { url: location.pathname + location.search, ovfX: de.scrollWidth - de.clientWidth, scrollH: de.scrollHeight, heads, interactives };
  });
  await page.screenshot({ path: `${OUT}/session-${tag}.png` });
  return snap;
};

for (const w of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/films/the-truman-show/session`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2500);
  const states = [];
  const gate = await snapshot(page, `${w}-gate`);
  states.push({ state: "gate", ...gate });
  // unlock link = anchor with spoilers query
  const unlock = gate.interactives.find((i) => i.href && i.href.includes("spoilers"));
  if (unlock) {
    await page.click(`a[href="${unlock.href}"]`);
    await page.waitForTimeout(1500);
  }
  const exp = await snapshot(page, `${w}-experience`);
  states.push({ state: "experience", unlockHref: unlock ? unlock.href : null, ...exp });
  // marker-like controls: aria-pressed / aria-current elements
  const markerEls = exp.interactives.filter((i) => i.pressed !== null || (i.current !== null && i.current !== undefined));
  for (let i = 0; i < Math.min(3, markerEls.length); i++) {
    const m = markerEls[i];
    const clicked = await page.evaluate((t) => {
      const els = Array.from(document.querySelectorAll("[aria-pressed],[aria-current]"));
      const el = els.find((x) => (x.getAttribute("aria-label") || x.textContent || "").trim().slice(0, 44) === t);
      if (!el) return null;
      el.click();
      return (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 44);
    }, m.text);
    await page.waitForTimeout(700);
    states.push({ state: `marker-${i + 1}`, markerLabel: clicked, ...(await snapshot(page, `${w}-marker${i + 1}`)) });
  }
  runs.push({ w, flow: "default", states });
  await ctx.close();
}
for (const w of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=none`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2200);
  runs.push({ w, flow: "spoilers-none", states: [{ state: "closed-gate", ...(await snapshot(page, `${w}-spoilers-none`)) }] });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/session-states-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  for (const s of r.states) {
    console.log(`SESS ${r.flow}@${r.w} [${s.state}] ovfX=${s.ovfX} scrollH=${s.scrollH} heads=${JSON.stringify(s.heads.slice(0, 2))} ints=${s.interactives.length}${s.unlockHref ? " unlock=" + s.unlockHref : ""}${s.markerLabel ? " marker=" + JSON.stringify(s.markerLabel) : ""}`);
  }
}
