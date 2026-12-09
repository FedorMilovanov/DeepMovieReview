import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800 });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3411/films/the-truman-show", { waitUntil: "networkidle" });
  const ids = await page.evaluate(() => [...document.querySelectorAll("main [id]")].filter(e => e.getBoundingClientRect().height > 0).map(e => e.id).filter((v, i, a) => a.indexOf(v) === i));
  const pick = [ids[1], ids[Math.floor(ids.length / 2)], ids[ids.length - 1], "film-evidence-appendix"].filter(Boolean);
  const out = [];
  for (const id of pick) {
    await page.goto("about:blank"); await page.goto(`http://127.0.0.1:3411/films/the-truman-show#${id}`, { waitUntil: "load" }); await page.waitForTimeout(600);
    const r = await page.evaluate((id) => { const e = document.getElementById(id); const hdr = document.querySelector("header.siteHeader").getBoundingClientRect(); return { top: Math.round(e.getBoundingClientRect().top), headerBottom: Math.round(hdr.bottom) }; }, id);
    out.push(`#${id}: target top ${r.top}px, header bottom ${r.headerBottom}px → ${r.top >= r.headerBottom ? "below header ✓" : "BEHIND HEADER ✗"}`);
  }
  // footer ids outside main?
  const outside = await page.evaluate(() => [...document.querySelectorAll("[id]")].filter(e => !e.closest("main") && e.getBoundingClientRect().height > 0).map(e => e.tagName.toLowerCase() + "#" + e.id).slice(0, 8));
  console.log(`== ${w}\n  ${out.join("\n  ")}\n  ids outside <main>: ${outside.join(", ") || "none"}`);
  await ctx.close();
}
await browser.close();
