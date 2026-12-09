// LUMEN e47e0341 — where a client-side navigation lands when the source page sits at scrollY = 0.
//
// Reproduces §28 of docs/61-AUDIT-EVIDENCE/lumen-audit-pr178.md: the film page opens at the
// document end from the films index, the home page opens 682/724 px down from the brand link,
// and the two injected CSS rules that make each landing return to 0.
// Same prerequisites as lumen-entry-focus-order.mjs (Chromium from @sparticuz/chromium + puppeteer-core):
//   LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts BASE=http://127.0.0.1:3217 node lumen-landing-position.mjs
// Read-only: opens pages and clicks links. The CSS rules are injected with addStyleTag for the fix check only.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE ?? "http://127.0.0.1:3217";
const browser = await puppeteer.launch({ args: [...chromium.args, "--hide-scrollbars"], executablePath: await chromium.executablePath(), headless: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const state = page => page.evaluate(() => {
  const first = document.querySelector("article.articleShell, section.observatoryHero");
  return { url: location.pathname, scrollY: Math.round(scrollY), max: document.documentElement.scrollHeight - innerHeight, firstTop: first ? Math.round(first.getBoundingClientRect().top + scrollY) : null, scrollPaddingTop: getComputedStyle(document.documentElement).scrollPaddingTop };
});
const follow = async (page, selector) => {
  const box = await page.evaluate(s => {
    const a = [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0; })[0];
    if (!a) return null;
    const r = a.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, selector);
  if (!box) return false;
  const nav = page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => null);
  await page.mouse.click(box.x, box.y);
  await nav;
  await wait(2200);
  return true;
};
const paths = [
  ["films index (top) → film card", "/films", 'a[href="/films/the-truman-show"]'],
  ["film page (top) → brand → home", "/films/the-truman-show", "a.brand"],
  ["film page (top) → «О журнале»", "/films/the-truman-show", 'a[href="/methodology"]'],
  ["film page (top) → breadcrumb → films index", "/films/the-truman-show", 'a[href="/films"]'],
];
for (const [w, h] of [[390, 844], [1440, 900]]) {
  for (const [label, from, selector] of paths) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
    await page.goto(BASE + from, { waitUntil: "networkidle2" });
    await wait(700);
    const ok = await follow(page, selector);
    console.log(`[${w}x${h}] ${label}: ${ok ? JSON.stringify(await state(page)) : "link not in the first viewport"}`);
    await page.close();
  }
}
for (const [label, from, selector, css] of [
  ["films index → film, baseline", "/films", 'a[href="/films/the-truman-show"]', null],
  ["films index → film, with .articleShell margin", "/films", 'a[href="/films/the-truman-show"]', ".articleShell{margin-top:16px!important}"],
  ["film → home, baseline", "/films/the-truman-show", "a.brand", null],
  ["film → home, with .observatoryHero margin", "/films/the-truman-show", "a.brand", ".observatoryHero{margin-top:16px!important}"],
]) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(BASE + from, { waitUntil: "networkidle2" });
  await wait(700);
  if (css) await page.addStyleTag({ content: css });
  await follow(page, selector);
  console.log(`[fix] ${label}: ${JSON.stringify(await state(page))}`);
  await page.close();
}
await browser.close();
