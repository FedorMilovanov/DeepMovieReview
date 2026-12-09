// VISUAL LOOP W08 — session sections (#plate/#vantage/#threshold) + study threshold doors on c54249a5.
// Sections are in-page anchors (not tabs). Observed facts only.
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3219";
const OUT = process.argv[3] || "/tmp/w08-out";

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

const snap = async (page, tag) => {
  const s = await page.evaluate(() => {
    const de = document.scrollingElement;
    const heads = Array.from(document.querySelectorAll("h1,h2,h3")).slice(0, 10).map((h) => h.tagName + ":" + (h.textContent || "").trim().slice(0, 36));
    return { url: location.pathname + location.search + location.hash, ovfX: de.scrollWidth - de.clientWidth, scrollH: de.scrollHeight, scrollY: Math.round(scrollY), heads };
  });
  await page.screenshot({ path: `${OUT}/${tag}.png` });
  return s;
};

// ---- 1. session sections ----
for (const w of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2500);
  const states = [];
  for (const id of ["plate", "vantage", "threshold"]) {
    const found = await page.evaluate((sid) => {
      const el = document.getElementById(sid);
      if (!el) return null;
      el.scrollIntoView({ block: "start" });
      const r = el.getBoundingClientRect();
      return { id: sid, tag: el.tagName.toLowerCase(), h: Math.round(r.height), childCount: el.children.length };
    }, id);
    await page.waitForTimeout(600);
    states.push({ section: id, found, ...(await snap(page, `sess-${w}-${id}`)) });
  }
  runs.push({ route: "session-sections", w, states });
  await ctx.close();
}
// ---- 2. study threshold doors ----
for (const w of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/films/the-truman-show/study/kitchen`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2500);
  const states = [];
  states.push({ state: "gate", ...(await snap(page, `study-${w}-gate`)) });
  const doors = await page.evaluate(() => Array.from(document.querySelectorAll("a[href]")).map((a) => ({ text: (a.textContent || "").trim().slice(0, 44), href: a.getAttribute("href") })).filter((d) => /spoil|spoiler|исследован|стат/i.test(d.text + d.href)).slice(0, 4));
  // click each door in turn (reload between)
  for (let i = 0; i < Math.min(2, doors.length); i++) {
    await page.goto(`${BASE}/films/the-truman-show/study/kitchen`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1800);
    const clicked = await page.evaluate((di) => {
      const links = Array.from(document.querySelectorAll("a[href]")).filter((a) => /spoil|spoiler|исследован|стат/i.test((a.textContent || "") + a.getAttribute("href")));
      const a = links[di];
      if (!a) return null;
      const t = (a.textContent || "").trim().slice(0, 44);
      a.click();
      return t;
    }, i);
    await page.waitForTimeout(1600);
    states.push({ state: `door-${i + 1}`, doorLabel: clicked, doorHref: doors[i] ? doors[i].href : null, ...(await snap(page, `study-${w}-door${i + 1}`)) });
  }
  runs.push({ route: "study-threshold", w, states });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/w08-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  for (const s of r.states) {
    console.log(`${r.route}@${r.w} [${s.section || s.state}] ovfX=${s.ovfX} scrollH=${s.scrollH} heads=${JSON.stringify((s.heads || []).slice(0, 2))}${s.found ? " found=" + JSON.stringify(s.found) : ""}${s.doorLabel ? " door=" + JSON.stringify(s.doorLabel) + "->" + s.doorHref : ""}`);
  }
}
