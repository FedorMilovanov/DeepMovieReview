// LUMEN e47e0341 — where the skip link «Перейти к содержимому» lands, and what the four descendant anchors do,
// on three builds of the same tree: as is, with PULSE's cold-entry patch (root `scroll-padding-top` removed),
// and with that patch plus NEXUS's two lines (`main:is([id])` in shell/base.css).
//
// Reproduces §30 of docs/61-AUDIT-EVIDENCE/lumen-audit-pr178.md. Same prerequisites as lumen-entry-focus-order.mjs:
//   LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts BASE=http://127.0.0.1:3219 LABEL=unpatched node lumen-skip-link-landing.mjs
// BASE must point at a running `next start` of the checkout under test.
// Read-only: opens pages, focuses the skip link, presses Enter, reads the DOM.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE ?? "http://127.0.0.1:3219";
const LABEL = process.env.LABEL ?? "";
const ROUTE = "/films/the-truman-show";
const wait = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ args: [...chromium.args, "--hide-scrollbars"], executablePath: await chromium.executablePath(), headless: true });
console.log("browser:", await browser.version());

const measure = page => page.evaluate(() => {
  const main = document.getElementById("main");
  const header = document.querySelector("header.siteHeader");
  const mb = main.getBoundingClientRect(), hb = header.getBoundingClientRect();
  const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const firstFocusable = [...main.querySelectorAll('a[href], button, summary, [tabindex]:not([tabindex="-1"])')].filter(vis)[0];
  const ffb = firstFocusable ? firstFocusable.getBoundingClientRect() : null;
  return {
    scrollY: Math.round(scrollY), hash: location.hash || "(none)",
    mainTop: Math.round(mb.top), headerBottom: Math.round(hb.bottom), coveredPx: Math.max(0, Math.round(hb.bottom - mb.top)),
    focus: document.activeElement ? (document.activeElement.id || document.activeElement.className || document.activeElement.tagName.toLowerCase()) : null,
    mainScrollMarginTop: getComputedStyle(main).scrollMarginTop, htmlScrollPaddingTop: getComputedStyle(document.documentElement).scrollPaddingTop,
    firstFocusableInMain: firstFocusable ? `«${(firstFocusable.innerText || "").replace(/\s+/g, " ").trim().slice(0, 22)}» top ${Math.round(ffb.top)}` : null,
  };
});

for (const [w, h] of [[390, 844], [1440, 900]]) {
  const open = async hash => {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
    await page.goto(BASE + ROUTE + hash, { waitUntil: "networkidle2", timeout: 120000 });
    await page.evaluate(() => document.fonts.ready);
    await wait(1500);
    return page;
  };
  {
    const page = await open("");
    const before = await measure(page);
    await page.focus("a.skipLink");
    await wait(400);
    await page.keyboard.press("Enter");
    await wait(2000);
    const after = await measure(page);
    console.log(`[${LABEL}] ${w}x${h} A) Enter on the skip link: before ${JSON.stringify(before)}\n      after  ${JSON.stringify(after)}`);
    await page.close();
  }
  {
    const page = await open("#main");
    console.log(`[${LABEL}] ${w}x${h} B) fresh load …#main: ${JSON.stringify(await measure(page))}`);
    await page.close();
  }
  const rows = [];
  for (const id of ["spoiler-title", "truman-mod-sources", "truman-article-method", "film-evidence-appendix"]) {
    const page = await open(`#${id}`);
    const r = await page.evaluate(id => {
      const t = document.getElementById(id);
      const hd = document.querySelector("header.siteHeader");
      return { top: t ? Math.round(t.getBoundingClientRect().top) : null, headerBottom: hd ? Math.round(hd.getBoundingClientRect().bottom) : null };
    }, id);
    rows.push(`#${id} ${r.top} (header ${r.headerBottom})`);
    await page.close();
  }
  console.log(`[${LABEL}] ${w}x${h} C) descendant anchors, distance from the top: ${rows.join(" | ")}`);
}
await browser.close();
