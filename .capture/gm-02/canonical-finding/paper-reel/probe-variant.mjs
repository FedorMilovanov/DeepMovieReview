// РЕД.104 variants: how the film-choice reel should print.
// usage: node w32-variant.mjs PORT VARIANT TAG NAME PATH
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const [port, variant, tag, name, path] = process.argv.slice(2);
const T = "html body .appShell :where(.coverReelTrack)";
const C = "html body .appShell :where(.coverReelCard)";
const common = `
    ${T} { overflow-x: visible; scroll-snap-type: none; margin: 0; padding: 0 0 1rem; }
    ${C} { break-inside: avoid; page-break-inside: avoid; }
`;
const V = {
  none: "",
  // two columns: both posters whole, one row, no page cost
  two: `@media print{ ${common}
    ${T} { display: grid; grid-auto-flow: row; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
  }`,
  // block list: full measure, cards stacked
  list: `@media print{ ${common}
    ${T} { display: block; }
    ${T} > * + * { margin-top: 1rem; }
  }`,
  // one grid column at full measure
  wide: `@media print{ ${common}
    ${T} { display: grid; grid-auto-flow: row; grid-template-columns: minmax(0, 1fr); }
  }`,
  // two columns without the card integrity rule
  twonocard: `@media print{
    ${T} { overflow-x: visible; scroll-snap-type: none; margin: 0; padding: 0 0 1rem;
           display: grid; grid-auto-flow: row; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
  }`,
};
const css = V[variant];
if (css === undefined) throw new Error("unknown variant " + variant);

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
await page.waitForTimeout(2200);
if (css) await page.addStyleTag({ content: css });
await page.emulateMedia({ media: "print" });
await page.waitForTimeout(500);
const pdf = await page.pdf({ format: "A4", printBackground: false });
mkdirSync("/tmp/w32/pdf", { recursive: true });
writeFileSync(`/tmp/w32/pdf/${tag}-${name}.pdf`, pdf);
const dom = await page.evaluate(() => {
  const vis = (el) => el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true });
  const docW = document.documentElement.clientWidth;
  let clipped = 0, pastEdge = 0;
  for (const el of document.querySelectorAll("body *")) {
    if (!vis(el)) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const ox = s.overflowX;
    if ((ox === "hidden" || ox === "clip" || ox === "auto" || ox === "scroll") && el.scrollWidth - el.clientWidth > 1 && el.clientWidth > 0) clipped++;
    if (r.right > docW + 1) pastEdge++;
  }
  const track = document.querySelector(".coverReelTrack");
  const cards = [...document.querySelectorAll(".coverReelCard")].map((c) => {
    const r = c.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) };
  });
  const clone = document.body.cloneNode(true);
  for (const el of clone.querySelectorAll(".visuallyHidden")) el.remove();
  const holder = document.createElement("div");
  holder.style.cssText = "position:absolute;left:-99999px;top:0;width:" + docW + "px";
  holder.appendChild(clone); document.body.appendChild(holder);
  const textPaper = clone.innerText; holder.remove();
  return { docW, clipped, pastEdge, text: document.body.innerText, textPaper,
    track: track ? { w: Math.round(track.getBoundingClientRect().width), sw: track.scrollWidth, cw: track.clientWidth,
      display: getComputedStyle(track).display, cols: getComputedStyle(track).gridTemplateColumns } : null,
    cards };
});
writeFileSync(`/tmp/w32/dom-${name}-${tag}.json`, JSON.stringify(dom, null, 1));
console.log(`${tag}-${name}: clipped ${dom.clipped} pastEdge ${dom.pastEdge} track ${JSON.stringify(dom.track)} cards ${JSON.stringify(dom.cards)}`);
await browser.close();
