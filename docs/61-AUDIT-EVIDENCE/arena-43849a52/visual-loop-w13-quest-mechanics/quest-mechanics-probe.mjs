// VISUAL LOOP W13 — quest-engine act mechanics: evidence-card inspect, step completion, choices.
// Target: main 8abd5639 (CI-only delta vs c54249a5 — product code unchanged). Observed facts only.
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3224";
const OUT = process.argv[3] || "/tmp/w13-out";

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

const snap = async (page, tag) => {
  const s = await page.evaluate(() => {
    const de = document.scrollingElement;
    const heads = Array.from(document.querySelectorAll("h1,h2,h3")).slice(0, 8).map((h) => h.tagName + ":" + (h.textContent || "").trim().slice(0, 32));
    const btns = Array.from(document.querySelectorAll("button")).map((b, i) => ({
      i, text: (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 44),
      disabled: b.disabled, expanded: b.getAttribute("aria-expanded"), pressed: b.getAttribute("aria-pressed"),
    }));
    return {
      url: location.pathname + location.search,
      ovfX: de.scrollWidth - de.clientWidth, scrollH: de.scrollHeight,
      heads, btns,
    };
  });
  await page.screenshot({ path: `${OUT}/${tag}.png` });
  return s;
};

for (const w of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/films/the-truman-show/dive?act=sirius`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2500);
  const states = [];
  states.push({ state: "act-entry", ...(await snap(page, `quest-${w}-entry`)) });
  // click first non-disabled button (likely inspect/card) — capture after
  for (let i = 0; i < 3; i++) {
    const clicked = await page.evaluate((idx) => {
      const btns = Array.from(document.querySelectorAll("button")).filter((b) => !b.disabled);
      const b = btns[idx];
      if (!b) return null;
      const t = (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 44);
      b.click();
      return t;
    }, i);
    if (!clicked) break;
    await page.waitForTimeout(800);
    states.push({ state: `click-${i + 1}`, clicked, ...(await snap(page, `quest-${w}-click${i + 1}`)) });
  }
  runs.push({ w, states });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/quest-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  for (const s of r.states) {
    console.log(`QUEST@${r.w} [${s.state}] ovfX=${s.ovfX} scrollH=${s.scrollH} btns=${s.btns.length} heads=${JSON.stringify((s.heads || []).slice(0, 2))}${s.clicked ? " click=" + JSON.stringify(s.clicked) : ""}`);
  }
}
