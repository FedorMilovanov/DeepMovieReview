// VISUAL LOOP W12 — dive flow states: entry/rooms (sirius/fear/memory) × spoiler levels on c54249a5.
// Visual state/geometry capture; input semantics = VECTOR. Observed facts only.
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3223";
const OUT = process.argv[3] || "/tmp/w12-out";

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

const snap = async (page, tag) => {
  const s = await page.evaluate(() => {
    const de = document.scrollingElement;
    const heads = Array.from(document.querySelectorAll("h1,h2")).slice(0, 6).map((h) => h.tagName + ":" + (h.textContent || "").trim().slice(0, 36));
    const btns = Array.from(document.querySelectorAll("button,a[href]")).map((el) => ({
      tag: el.tagName.toLowerCase(),
      text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 44),
      href: el.getAttribute("href"),
      disabled: el.disabled === true,
    }));
    const room = document.querySelector("[data-room]");
    return {
      url: location.pathname + location.search,
      ovfX: de.scrollWidth - de.clientWidth, scrollH: de.scrollHeight,
      dataRoom: room ? room.getAttribute("data-room") : null,
      heads, btns,
    };
  });
  await page.screenshot({ path: `${OUT}/${tag}.png` });
  return s;
};

for (const level of ["default", "full"]) {
  for (const w of [390, 1440]) {
    const q = level === "default" ? "" : `?spoilers=${level}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 1440 ? 900 : 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/films/the-truman-show/dive${q}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2500);
    const states = [];
    states.push({ state: "entry", ...(await snap(page, `dive-${level}-${w}-entry`)) });
    // click room-like controls (buttons whose text mentions SIRIUS/FEAR/MEMORY/комнат), up to 3
    for (let i = 0; i < 3; i++) {
      const clicked = await page.evaluate((idx) => {
        const btns = Array.from(document.querySelectorAll("button")).filter((b) => !b.disabled && /SIRIUS|FEAR|MEMORY|погруж|комнат|продолж/i.test(b.textContent || ""));
        const b = btns[idx];
        if (!b) return null;
        const t = (b.textContent || "").trim().slice(0, 44);
        b.click();
        return t;
      }, i);
      if (!clicked) break;
      await page.waitForTimeout(900);
      states.push({ state: `room-click-${i + 1}`, clicked, ...(await snap(page, `dive-${level}-${w}-click${i + 1}`)) });
    }
    runs.push({ level, w, states });
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/dive-states-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  for (const s of r.states) {
    console.log(`DIVE ${r.level}@${r.w} [${s.state}] ovfX=${s.ovfX} scrollH=${s.scrollH} room=${JSON.stringify(s.dataRoom)} heads=${JSON.stringify((s.heads || []).slice(0, 2))}${s.clicked ? " click=" + JSON.stringify(s.clicked) : ""}`);
  }
}
