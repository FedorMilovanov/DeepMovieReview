import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800 });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3411/films/the-truman-show", { waitUntil: "networkidle" });
  const r = await page.evaluate(() => {
    const y = e => Math.round(e.getBoundingClientRect().top + scrollY);
    const h2 = [...document.querySelectorAll("article h2, main h2")].map(e => `${y(e)} ${e.innerText.trim().slice(0, 70)}`);
    const firstChapterH2 = [...document.querySelectorAll("h2")].find(e => e.innerText.includes("Утро"));
    const ps = firstChapterH2 ? [...document.querySelectorAll("article p")].filter(p => y(p) > y(firstChapterH2)).slice(0, 2).map(p => `${y(p)}: ${p.innerText.slice(0, 70)}`) : [];
    const headerStuff = [...document.querySelectorAll("article > *, main > *")].slice(0, 14).map(e => `${y(e)} ${e.tagName.toLowerCase()}.${(e.className || "").toString().split(" ")[0]} h=${Math.round(e.getBoundingClientRect().height)}`);
    return { h2, firstChapterTop: firstChapterH2 ? y(firstChapterH2) : null, ps, headerStuff };
  });
  console.log(`\n== ${w}×${h}`); console.log(JSON.stringify(r, null, 1));
  await ctx.close();
}
await browser.close();
