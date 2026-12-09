// Why do the section tops above the viewport move up by 34 px after scrolling?
// Records each section's box metrics and computed style at scrollY 0 and at
// 20000, plus the viewport/scroll offsets. Read-only.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = "http://127.0.0.1:3215";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "ru-RU" });
const page = await context.newPage();
await page.goto(`${base}/films/the-truman-show?spoilers=full`, { timeout: 30000 });
await page.waitForLoadState("networkidle", { timeout: 15000 });
await page.waitForFunction(() => !document.querySelector('#truman-comparison input[type="radio"]')?.disabled, null, { timeout: 15000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
const read = () => page.evaluate(() => {
  const pick = (el, props) => Object.fromEntries(props.map(p => [p, getComputedStyle(el)[p]]));
  const props = ["marginTop", "paddingTop", "transform", "translate", "position", "top", "contain", "contentVisibility", "display", "overflow", "containIntrinsicSize", "scrollMarginTop", "scrollMarginBlockStart"];
  const sections = [...document.querySelectorAll(".articleSection")];
  return {
    scrollY, docScrollTop: document.documentElement.scrollTop, bodyScrollTop: document.body.scrollTop,
    vvPageTop: visualViewport.pageTop, vvOffsetTop: visualViewport.offsetTop, vvScale: visualViewport.scale,
    htmlTransform: getComputedStyle(document.documentElement).transform,
    bodyTransform: getComputedStyle(document.body).transform,
    sections: sections.map(s => {
      const r = s.getBoundingClientRect();
      const prev = s.previousElementSibling;
      const pr = prev ? prev.getBoundingClientRect() : null;
      const first = s.firstElementChild;
      const fr = first ? first.getBoundingClientRect() : null;
      return { id: s.id, cls: s.className, rectTop: Math.round(r.top * 1000) / 1000, docTop: Math.round((r.top + scrollY) * 1000) / 1000, h: Math.round(r.height * 1000) / 1000,
        style: pick(s, props),
        prev: prev ? { tag: prev.tagName.toLowerCase(), cls: String(prev.className).slice(0, 60), bottom: Math.round(pr.bottom * 1000) / 1000, marginBottom: getComputedStyle(prev).marginBottom, h: Math.round(pr.height * 1000) / 1000 } : null,
        firstChild: first ? { tag: first.tagName.toLowerCase(), cls: String(first.className).slice(0, 60), rectTop: Math.round(fr.top * 1000) / 1000, marginTop: getComputedStyle(first).marginTop, h: Math.round(fr.height * 1000) / 1000 } : null,
      };
    }),
  };
});
const a = await read();
await page.evaluate(() => window.scrollTo({ top: 20000, behavior: "instant" }));
await page.waitForTimeout(300);
const b = await read();
const out = { scroll: { a: { scrollY: a.scrollY, docScrollTop: a.docScrollTop, vvPageTop: a.vvPageTop, vvOffsetTop: a.vvOffsetTop, htmlTransform: a.htmlTransform, bodyTransform: a.bodyTransform },
  b: { scrollY: b.scrollY, docScrollTop: b.docScrollTop, vvPageTop: b.vvPageTop, vvOffsetTop: b.vvOffsetTop, htmlTransform: b.htmlTransform, bodyTransform: b.bodyTransform } }, sections: [] };
for (let i = 0; i < a.sections.length; i++) {
  const sa = a.sections[i], sb = b.sections[i];
  const diffs = Object.keys(sa.style).filter(k => sa.style[k] !== sb.style[k]).map(k => `${k}: ${sa.style[k]} -> ${sb.style[k]}`);
  out.sections.push({ id: sa.id, docTopA: sa.docTop, docTopB: sb.docTop, delta: Math.round((sb.docTop - sa.docTop) * 100) / 100, hA: sa.h, hB: sb.h,
    styleDiffs: diffs, marginTopA: sa.style.marginTop, marginTopB: sb.style.marginTop,
    prevA: sa.prev && { tag: sa.prev.tag, bottom: sa.prev.bottom, marginBottom: sa.prev.marginBottom, h: sa.prev.h },
    prevB: sb.prev && { tag: sb.prev.tag, bottom: sb.prev.bottom, marginBottom: sb.prev.marginBottom, h: sb.prev.h },
    firstA: sa.firstChild && { tag: sa.firstChild.tag, rectTop: sa.firstChild.rectTop, marginTop: sa.firstChild.marginTop, h: sa.firstChild.h },
    firstB: sb.firstChild && { tag: sb.firstChild.tag, rectTop: sb.firstChild.rectTop, marginTop: sb.firstChild.marginTop, h: sb.firstChild.h },
  });
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
