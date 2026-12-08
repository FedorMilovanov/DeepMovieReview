// Where does the reader land when returning to the article from a sub-page with real clicks?
// Fresh context, article at ?spoilers=full, a real click on the forward link, a real click on
// the return link, then the scroll position three and a half seconds later.
// Usage: node return-landing-probe.mjs BASE_URL [runs=5] [width=1280] [height=800] [path=study|dive]
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://127.0.0.1:3214").replace(/\/$/, "");
const runs = Number(process.argv[3] ?? 5);
const width = Number(process.argv[4] ?? 1280);
const height = Number(process.argv[5] ?? 800);
const path = process.argv[6] ?? "study";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (let run = 0; run < runs; run += 1) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addInitScript(() => {
    const log = [];
    window.__probe = log;
    const native = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoView(...args) {
      const before = Math.round(window.scrollY);
      const result = native.apply(this, args);
      log.push({ t: Math.round(performance.now()), target: this.id || this.tagName, before, after: Math.round(window.scrollY) });
      return result;
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`${base}/films/the-truman-show?spoilers=full`, { waitUntil: "load" });
  const forward = path === "study" ? page.locator('a[href*="/study/"]').first() : page.locator('a[href*="/dive"]').first();
  const forwardHref = await forward.getAttribute("href");
  await forward.click();
  await page.waitForURL(url => url.pathname.includes(path === "study" ? "/study/" : "/dive"));
  await page.waitForLoadState("load");
  await page.waitForTimeout(1500);
  const back = path === "study"
    ? page.getByRole("link", { name: /Читать главу в статье/ })
    : page.locator('a[href^="/films/the-truman-show"]').first();
  const backHref = await back.getAttribute("href");
  await back.click();
  await page.waitForURL(url => url.pathname === "/films/the-truman-show");
  await page.waitForLoadState("load");
  const early = await page.evaluate(() => ({ t: Math.round(performance.now()), y: Math.round(window.scrollY) }));
  await page.waitForTimeout(3500);
  const landing = await page.evaluate(anchorId => {
    const root = document.documentElement;
    const hit = document.elementFromPoint(Math.round(innerWidth / 2), 140);
    const block = hit?.closest("article, details, section, footer, header, nav") ?? hit;
    const chapter = document.getElementById(anchorId);
    return {
      url: location.href,
      hash: location.hash || null,
      scrollY: Math.round(window.scrollY),
      maxScrollY: Math.round(root.scrollHeight - innerHeight),
      chapterOffset: chapter ? Math.round(chapter.getBoundingClientRect().top + window.scrollY) : null,
      atViewport: block ? { tag: block.tagName, id: block.id || null, className: String(block.className).slice(0, 60), text: (block.textContent || "").replace(/\s+/g, " ").trim().slice(0, 70) } : null,
      probe: window.__probe,
    };
  }, "truman-article-duel-kitchen");
  const row = { run, path, width, height, forwardHref, backHref, early, ...landing, errors: errors.length };
  rows.push(row);
  console.log(JSON.stringify(row));
  await context.close();
}
const atBottom = rows.filter(row => row.scrollY >= row.maxScrollY - 2 && row.maxScrollY > 0).length;
const atTop = rows.filter(row => row.scrollY <= 2).length;
console.log(`path ${path} ${width}x${height}: runs ${rows.length}, at the top ${atTop}, at the bottom ${atBottom}, elsewhere ${rows.length - atTop - atBottom}; page errors ${rows.reduce((sum, row) => sum + row.errors, 0)}`);
await browser.close();
