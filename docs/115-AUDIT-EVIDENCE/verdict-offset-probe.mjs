// Where do the 34 px come from? The verdict's document offset is 46805 near the
// top of the article and 46771 at the bottom, with the same scrollHeight.
// Snapshot every element (document offset, height, offsetTop, margins,
// transform, position) in three states and diff.
import { chromium } from "playwright-core";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
const page = await context.newPage();
await page.goto(`${base}/films/the-truman-show?spoilers=full`);
await page.waitForLoadState("networkidle");
await page.evaluate(() => document.fonts.ready);
await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled);
await page.evaluate(() => {
  window.__ids = new WeakMap();
  window.__nextId = 0;
  window.__snap = label => {
    const rows = new Map();
    let index = 0;
    for (const el of document.querySelectorAll("body *")) {
      if (!window.__ids.has(el)) window.__ids.set(el, ++window.__nextId);
      const rect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      rows.set(window.__ids.get(el), {
        index: index++, tag: el.tagName.toLowerCase(), id: el.id, cls: String(el.className).slice(0, 70),
        top: rect.top + scrollY, height: rect.height, offsetTop: el.offsetTop,
        marginTop: cs.marginTop, marginBottom: cs.marginBottom, transform: cs.transform, translate: cs.translate, scale: cs.scale,
        position: cs.position, display: cs.display, overflow: cs.overflow,
      });
    }
    const verdict = document.querySelector("#article-verdict");
    const meta = { label, scrollY, scrollHeight: document.documentElement.scrollHeight, bodyScrollHeight: document.body.scrollHeight,
      verdictTop: verdict.getBoundingClientRect().top + scrollY, headerClass: document.querySelector(".siteHeader")?.className,
      headerHeight: document.querySelector(".siteHeader")?.getBoundingClientRect().height };
    return { meta, rows };
  };
  window.__diff = (a, b) => {
    const scrollDelta = b.scrollY - a.scrollY;
    const moved = [], resized = [], layoutMoved = [];
    for (const [id, rowB] of b.rows) {
      const rowA = a.rows.get(id);
      if (!rowA) continue;
      const dTop = rowB.top - rowA.top, dHeight = rowB.height - rowA.height, dOffset = rowB.offsetTop - rowA.offsetTop;
      const entry = { id, index: rowB.index, tag: rowB.tag, domId: rowB.id, cls: rowB.cls, top: Math.round(rowB.top * 10) / 10,
        dTop: Math.round(dTop * 10) / 10, dOffset: Math.round(dOffset * 10) / 10, dHeight: Math.round(dHeight * 10) / 10,
        before: { top: Math.round(rowA.top * 10) / 10, height: Math.round(rowA.height * 10) / 10, offsetTop: rowA.offsetTop, marginTop: rowA.marginTop, marginBottom: rowA.marginBottom, transform: rowA.transform, translate: rowA.translate, position: rowA.position, display: rowA.display },
        after: { height: Math.round(rowB.height * 10) / 10, offsetTop: rowB.offsetTop, marginTop: rowB.marginTop, marginBottom: rowB.marginBottom, transform: rowB.transform, translate: rowB.translate, position: rowB.position, display: rowB.display } };
      if (Math.abs(dTop) >= 1) moved.push(entry);
      if (Math.abs(dHeight) >= 1) resized.push(entry);
      // Layout moved: offsetTop changed by something other than the document scroll (sticky/fixed artefacts move by scrollDelta).
      if (Math.abs(dOffset) >= 1 && Math.abs(dOffset - scrollDelta) > 1) layoutMoved.push(entry);
    }
    const histogram = {};
    for (const m of moved) histogram[m.dTop] = (histogram[m.dTop] || 0) + 1;
    const byTop = value => moved.filter(m => m.dTop === value).sort((x, y) => x.index - y.index).slice(0, 6).map(m => `${m.tag}${m.domId ? "#" + m.domId : ""}.${m.cls} @${m.top}`);
    return { scrollDelta, movedCount: moved.length, histogram,
      resized: resized.sort((x, y) => Math.abs(y.dHeight) - Math.abs(x.dHeight)).slice(0, 14).map(m => `${m.tag}${m.domId ? "#" + m.domId : ""}.${m.cls} @${m.top} height ${m.before.height} -> ${m.after.height}`),
      firstLayoutMoved: layoutMoved.sort((x, y) => x.index - y.index).slice(0, 8),
      groupMinus34: byTop(-34), groupMinus48: byTop(-48.4), group8: byTop(8) };
  };
});
const settle = () => page.evaluate(() => new Promise(resolve => {
  let timer = 0;
  const finish = () => { window.removeEventListener("scroll", onScroll); setTimeout(resolve, 150); };
  const onScroll = () => { clearTimeout(timer); timer = setTimeout(finish, 150); };
  window.addEventListener("scroll", onScroll, { passive: true });
  timer = setTimeout(finish, 150);
}));
const summary = s => `${s.label}: scrollY ${Math.round(s.scrollY)} scrollHeight ${s.scrollHeight} verdictTop ${Math.round(s.verdictTop)} header ${s.headerHeight}px [${s.headerClass}]`;
const top = await page.evaluate(() => { window.__a = window.__snap("section 0 (first visit)"); return window.__a.meta; });
console.log(summary(top));
await page.locator(".articleSection").last().evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
await settle();
const bottom = await page.evaluate(() => { window.__b = window.__snap("bottom (first visit)"); return window.__b.meta; });
console.log(summary(bottom));
const first = await page.evaluate(() => window.__diff(window.__a, window.__b));
console.log("diff section0 -> bottom:", JSON.stringify(first, null, 1).slice(0, 9000));
await page.locator(".articleSection").first().evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
await settle();
const again = await page.evaluate(() => { window.__c = window.__snap("section 0 (after the bottom)"); return window.__c.meta; });
console.log(summary(again));
const second = await page.evaluate(() => window.__diff(window.__b, window.__c));
console.log("diff bottom -> section0:", JSON.stringify(second, null, 1).slice(0, 4000));
await browser.close();
