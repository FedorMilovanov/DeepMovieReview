import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, deviceScaleFactor: w < 800 ? 3 : 1 });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3411/films/the-truman-show", { waitUntil: "networkidle" });
  const r = await page.evaluate(() => {
    const H = innerHeight;
    const vis = e => { const b = e.getBoundingClientRect(); return b.height > 0 && b.top < H && b.bottom > 0 && getComputedStyle(e).visibility !== "hidden"; };
    const blocks = [...document.querySelectorAll("header, nav, h1, h2, h3, p, button, a[role=button], figure, table, aside, [role=note], [role=status], details, section > div")].filter(vis);
    const seen = new Set(); const out = [];
    for (const e of blocks) {
      const t = (e.innerText || "").trim().replace(/\s+/g, " ");
      if (!t || seen.has(t.slice(0, 40))) continue; seen.add(t.slice(0, 40));
      const b = e.getBoundingClientRect();
      out.push(`${Math.round(b.top)}px ${e.tagName.toLowerCase()}${e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : ""}: ${t.slice(0, 90)}`);
    }
    const firstP = [...document.querySelectorAll("article p, main p")].find(vis);
    const firstPTop = firstP ? Math.round(firstP.getBoundingClientRect().top) : null;
    const h2 = [...document.querySelectorAll("h2")].filter(vis).map(e => e.innerText.trim().slice(0, 60));
    const buttons = [...document.querySelectorAll("button, [role=button], select")].filter(vis).length;
    return { out: out.slice(0, 22), firstPTop, h2, buttons, bodyScroll: document.documentElement.scrollHeight };
  });
  console.log(`\n== ${w}×${h}: first article paragraph top=${r.firstPTop}px, visible buttons/controls=${r.buttons}, visible h2=${JSON.stringify(r.h2)}, scrollH=${r.bodyScroll}`);
  for (const l of r.out) console.log("  ", l);
  await ctx.close();
}
await browser.close();
