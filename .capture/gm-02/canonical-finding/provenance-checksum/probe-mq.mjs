// W38 — why the existing responsive guard does not fire on paper.
// responsive.css already carries `.filmSourceList li > div {overflow-wrap:anywhere}`
// and `.filmMethodMeta strong {overflow-wrap:anywhere}` — but inside
// `@media (max-width:720px)`. The A4 print measure is ~794px, so on a real sheet
// that query is FALSE and the guard is inert. Measure the same element at the
// width the DOM probe used (680) and at the width the printer uses (794).
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const HASH = "E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const [label, width, media] of [
  ["screen390", 390, "screen"], ["screen720", 720, "screen"], ["screen721", 721, "screen"],
  ["screen768", 768, "screen"], ["screen1024", 1024, "screen"], ["screen1440", 1440, "screen"],
  ["print680", 680, "print"], ["print721", 721, "print"], ["print794", 794, "print"],
]) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show`, { waitUntil: "load" });
  await page.waitForTimeout(2100);
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  await page.emulateMedia({ media });
  await page.waitForTimeout(1400);
  await page.evaluate(() => { void document.body.offsetHeight; });
  await page.waitForTimeout(300);
  const r = await page.evaluate(({ HASH, label, width, media }) => {
    const els = [...document.querySelectorAll("p, strong")].filter((e) => e.textContent.includes(HASH));
    return {
      label, width, media,
      mq720: matchMedia("(max-width:720px)").matches,
      innerWidth: window.innerWidth,
      elements: els.map((el) => {
        const cs = getComputedStyle(el);
        const par = el.parentElement;
        const pcs = getComputedStyle(par);
        const li = el.closest("li");
        return {
          tag: el.tagName,
          inList: !!li,
          overflowWrap: cs.overflowWrap, wordBreak: cs.wordBreak,
          parentWrap: pcs.overflowWrap,
          cols: li ? getComputedStyle(li).gridTemplateColumns : getComputedStyle(par).gridTemplateColumns,
          clientW: el.clientWidth, scrollW: el.scrollWidth,
          over: el.scrollWidth - el.clientWidth,
        };
      }),
    };
  }, { HASH, label, width, media });
  out.push(r);
  console.log(`${label.padEnd(11)} mq720=${String(r.mq720).padEnd(5)} ` +
    r.elements.map((e) => `${e.tag}${e.inList ? "(list)" : "(meta)"} wrap=${e.overflowWrap} over=${e.over} cols=${e.cols}`).join("  |  "));
  await page.close();
}
writeFileSync("/tmp/w38/mq.json", JSON.stringify(out, null, 1));
await br.close();
