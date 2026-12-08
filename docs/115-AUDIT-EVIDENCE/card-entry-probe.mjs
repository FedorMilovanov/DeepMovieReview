// Where does an ordinary in-app entry into the article land? Fresh context, home page,
// a real click on the film card, then the scroll position three and a half seconds later.
// Usage: node card-entry-probe.mjs BASE_URL [runs=5] [width=1280] [height=800] [mode=click|load] [startPath=/]
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://127.0.0.1:3214").replace(/\/$/, "");
const runs = Number(process.argv[3] ?? 5);
const width = Number(process.argv[4] ?? 1280);
const height = Number(process.argv[5] ?? 800);
const mode = process.argv[6] ?? "click";
const startPath = process.argv[7] ?? "/";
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
  await page.goto(`${base}${startPath}`, { waitUntil: "load" });
  if (mode === "click") {
    const selector = startPath === "/" ? '#films a[href="/films/the-truman-show"]' : 'a[href="/films/the-truman-show"]';
    await page.locator(selector).first().click();
    await page.waitForURL(`${base}/films/the-truman-show`);
  } else {
    await page.goto(`${base}/films/the-truman-show`, { waitUntil: "load" });
  }
  await page.waitForLoadState("load");
  const early = await page.evaluate(() => Math.round(window.scrollY));
  await page.waitForTimeout(3500);
  const landing = await page.evaluate(() => {
    const root = document.documentElement;
    const hit = document.elementFromPoint(Math.round(innerWidth / 2), 140);
    const block = hit?.closest("article, details, section, footer, header, nav") ?? hit;
    return {
      scrollY: Math.round(window.scrollY),
      maxScrollY: Math.round(root.scrollHeight - innerHeight),
      scrollHeight: root.scrollHeight,
      atViewport: block ? { tag: block.tagName, id: block.id || null, className: String(block.className).slice(0, 60), text: (block.textContent || "").replace(/\s+/g, " ").trim().slice(0, 70) } : null,
      probe: window.__probe,
    };
  });
  const row = { run, mode, startPath, width, height, early, ...landing, errors: errors.length };
  rows.push(row);
  console.log(JSON.stringify(row));
  await context.close();
}
const atBottom = rows.filter(row => row.scrollY >= row.maxScrollY - 2 && row.maxScrollY > 0).length;
const atTop = rows.filter(row => row.scrollY <= 2).length;
console.log(`mode ${mode} from ${startPath} ${width}x${height}: runs ${rows.length}, at the top ${atTop}, at the bottom ${atBottom}, elsewhere ${rows.length - atTop - atBottom}; page errors ${rows.reduce((sum, row) => sum + row.errors, 0)}`);
await browser.close();
