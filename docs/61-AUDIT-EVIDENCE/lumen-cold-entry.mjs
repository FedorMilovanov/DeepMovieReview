// LUMEN e47e0341 — cold entry: where the page opens after a client navigation started at scrollY = 0.
// Four transitions on one build: /films → the Truman row → the film page; film page → brand → home;
// film page → «О журнале» → /methodology (desktop only, on the phone the link lives in the menu);
// film page → breadcrumb → /films.
//
// Same prerequisites as lumen-entry-focus-order.mjs (Chromium from @sparticuz/chromium + puppeteer-core):
//   LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts BASE=http://127.0.0.1:3219 LABEL=unpatched node lumen-cold-entry.mjs
// BASE must point at a running `next start` of the checkout under test.
// Read-only: opens pages, clicks links, reads the DOM. A link inside the viewport is clicked with the mouse;
// one outside it is clicked programmatically (the scroll handler under test runs after the navigation either way).
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE ?? "http://127.0.0.1:3219";
const LABEL = process.env.LABEL ?? "";
const FILM = "/films/the-truman-show";
const wait = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ args: [...chromium.args, "--hide-scrollbars"], executablePath: await chromium.executablePath(), headless: true });
console.log("browser:", await browser.version());

const state = page => page.evaluate(() => {
  const h1 = document.querySelector("h1");
  return {
    path: location.pathname, scrollY: Math.round(scrollY),
    maxScroll: Math.round(document.documentElement.scrollHeight - innerHeight),
    h1Top: h1 ? Math.round(h1.getBoundingClientRect().top) : null,
  };
});

async function open(route, w, h) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
  await page.goto(BASE + route, { waitUntil: "networkidle2", timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await wait(1000);
  return page;
}

// The first element matching `selector` that has a box, as a point to click.
const pointOf = (page, selector) => page.evaluate(selector => {
  for (const el of document.querySelectorAll(selector)) {
    const b = el.getBoundingClientRect();
    if (b.width > 0 && b.height > 0) return { x: b.left + b.width / 2, y: b.top + Math.min(b.height / 2, 24), top: b.top, bottom: b.bottom };
  }
  return null;
}, selector);

async function go(page, selector, path) {
  const p = await pointOf(page, selector);
  const inView = !!p && p.top >= 0 && p.bottom <= page.viewport().height;
  if (inView) await page.mouse.click(p.x, p.y);
  else await page.evaluate(selector => document.querySelector(selector).click(), selector);
  await page.waitForFunction(pathname => location.pathname === pathname, { timeout: 30000 }, path);
  await wait(900);
  return { ...(await state(page)), via: inView ? "mouse" : "element.click()" };
}

for (const [w, h] of [[390, 844], [1440, 900]]) {
  const out = [];
  {
    const page = await open("/films", w, h);
    const before = await state(page);
    out.push(`/films (scrollY ${before.scrollY}) → Truman row → ${JSON.stringify(await go(page, 'a.filmRow[href="/films/the-truman-show"]', FILM))}`);
    await page.close();
  }
  {
    const page = await open(FILM, w, h);
    out.push(`film → brand → ${JSON.stringify(await go(page, "header.siteHeader a.brand", "/"))}`);
    await page.close();
  }
  if (w >= 700) {
    const page = await open(FILM, w, h);
    out.push(`film → «О журнале» → ${JSON.stringify(await go(page, 'header.siteHeader a[href="/methodology"]', "/methodology"))}`);
    await page.close();
  }
  {
    const page = await open(FILM, w, h);
    out.push(`film → breadcrumb → ${JSON.stringify(await go(page, 'nav.breadcrumbs a[href="/films"]', "/films"))}`);
    await page.close();
  }
  console.log(`\n[${LABEL}] ${w}x${h}`);
  for (const line of out) console.log("  " + line);
}
await browser.close();
