// W37 — two probes disagreed about the SAME element (orphans 2 vs 3).
// Before believing any census, find out whether the print stylesheet has settled.
// Measure the same elements at increasing delays after emulateMedia, and again
// after forcing a style flush, on a fresh page each time.
import { chromium } from "playwright-core";
const PORT = process.argv[2] || "3225";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const flush of [false, true]) {
  const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show/making`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media: "print" });
  const out = [];
  for (const ms of [0, 100, 400, 900, 1500, 2500]) {
    await page.waitForTimeout(ms === 0 ? 0 : ms - (out.length ? [0,100,400,900,1500][out.length-1] : 0));
    const r = await page.evaluate((doFlush) => {
      if (doFlush) { void document.body.offsetHeight; }
      const sels = [".sectionIntro", ".articleStandfirst", ".productionSpoilerNote"];
      const vals = sels.map((s) => {
        const el = document.querySelector(s);
        return el ? getComputedStyle(el).orphans : "missing";
      });
      let n2 = 0, n3 = 0;
      for (const el of document.querySelectorAll("p, li, dd, td, th, figcaption")) {
        if (!el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true })) continue;
        const o = getComputedStyle(el).orphans;
        if (o === "2") n2++; else if (o === "3") n3++;
      }
      return { vals, n2, n3, printMQ: matchMedia("print").matches };
    }, flush);
    out.push({ ms, ...r });
  }
  console.log(`flush=${flush}`);
  for (const o of out) console.log(`  +${String(o.ms).padStart(4)}ms  vals=${JSON.stringify(o.vals)} orphans2=${o.n2} orphans3=${o.n3} printMQ=${o.printMQ}`);
  await page.close();
}
await br.close();
