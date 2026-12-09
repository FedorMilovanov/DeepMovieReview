// LUMEN e47e0341 — the reader's own jump: open the outline on a freshly loaded page and click a chapter.
// This is the first scroll of the page, so whatever changes above the first chapter during it is part of
// the landing. Records where the section's top edge and the first line of its title end up against the
// bottom of the sticky header.
//
// Same prerequisites as lumen-entry-focus-order.mjs (Chromium from @sparticuz/chromium + puppeteer-core):
//   LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts BASE=http://127.0.0.1:3219 LABEL=unpatched node lumen-outline-jump.mjs
// WINDOWS=1024x400,1440x900 (default 390x844,1024x400,1440x900) · LEVEL=full|none|minor… (default full)
// PICKS=1,5 (default) — positions in the outline to click, zero-based.
// Read-only: opens pages, opens the outline, clicks its links, reads the DOM.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE ?? "http://127.0.0.1:3219";
const LABEL = process.env.LABEL ?? "";
const LEVEL = process.env.LEVEL ?? "full";
const ROUTE = `/films/the-truman-show${LEVEL === "none" ? "" : `?spoilers=${LEVEL}`}`;
const WINDOWS = (process.env.WINDOWS ?? "390x844,1024x400,1440x900").split(",").map(s => s.split("x").map(Number));
const PICKS = (process.env.PICKS ?? "1,5").split(",").map(Number);
const wait = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ args: [...chromium.args, "--hide-scrollbars"], executablePath: await chromium.executablePath(), headless: true });
console.log("browser:", await browser.version());

async function open(w, h) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
  await page.goto(BASE + ROUTE, { waitUntil: "networkidle2", timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await wait(1200);
  return page;
}

const measure = (page, id) => page.evaluate(id => {
  const section = document.getElementById(id);
  if (!section) return null;
  const hd = document.querySelector("header.siteHeader").getBoundingClientRect().bottom;
  const heading = document.getElementById(section.getAttribute("aria-labelledby") ?? "");
  const firstText = el => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let top = Infinity;
    while (w.nextNode()) {
      const t = w.currentNode;
      if (!t.textContent.trim()) continue;
      const rg = document.createRange();
      rg.selectNodeContents(t);
      for (const q of rg.getClientRects()) if (q.height > 0 && q.top < top) top = q.top;
    }
    return Number.isFinite(top) ? Math.round(top) : null;
  };
  return {
    hash: location.hash, scrollY: Math.round(scrollY), headerBottom: Math.round(hd),
    sectionTop: Math.round(section.getBoundingClientRect().top),
    titleTop: heading ? Math.round(heading.getBoundingClientRect().top) : null,
    titleTextTop: heading ? firstText(heading) : null,
    titleTextClearance: heading && firstText(heading) != null ? Math.round(firstText(heading) - hd) : null,
    focus: document.activeElement?.id || document.activeElement?.tagName.toLowerCase(),
  };
}, id);

for (const [w, h] of WINDOWS) {
  const seed = await open(w, h);
  await seed.click(".readingOutlineTrigger");
  await wait(500);
  const items = await seed.evaluate(() => [...document.querySelectorAll("#reading-outline-panel a[href^='#']")].map(a => a.getAttribute("href").slice(1)));
  await seed.close();
  for (const pick of PICKS) {
    const id = items[pick];
    if (!id) { console.log(`[${LABEL}] ${w}x${h}: no outline item at position ${pick} (${items.length} items)`); continue; }
    const page = await open(w, h);
    await page.click(".readingOutlineTrigger");
    await wait(500);
    const p = await page.evaluate(id => {
      const a = document.querySelector(`#reading-outline-panel a[href="#${id}"]`);
      if (!a) return null;
      const b = a.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, top: b.top, bottom: b.bottom };
    }, id);
    const inView = !!p && p.top >= 0 && p.bottom <= h;
    if (inView) await page.mouse.click(p.x, p.y);
    else await page.evaluate(id => document.querySelector(`#reading-outline-panel a[href="#${id}"]`).click(), id);
    await wait(2800);
    const r = await measure(page, id);
    console.log(`[${LABEL}] ${w}x${h} outline item ${pick + 1}/${items.length} → #${id} (${inView ? "mouse" : "element.click()"}): ${JSON.stringify(r)}`);
    await page.close();
  }
}
await browser.close();
