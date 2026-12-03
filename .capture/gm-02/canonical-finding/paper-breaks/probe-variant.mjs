// W31: try candidate print rules on a live page and write the resulting PDF.
// usage: node w31-variant.mjs PORT VARIANT TAG NAME PATH
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const [port, variant, tag, name, path] = process.argv.slice(2);
const V = {
  none: "",
  // A: grids that carry a heading become block flow on paper
  block: `@media print{
    html body .appShell :where(.characterGrid,.filmCraftGrid){display:block}
    html body .appShell :where(.characterGrid,.filmCraftGrid) > *{break-inside:avoid;page-break-inside:avoid;margin-bottom:.65rem}
  }`,
  // B: keep the grid, but treat a short one as one unbreakable unit
  unit: `@media print{
    html body .appShell :where(.characterGrid){break-inside:avoid;page-break-inside:avoid}
  }`,
  r1: `@media print{html body .appShell :where(h2,h3,h4,h5,h6){break-inside:avoid;page-break-inside:avoid}
       html body .appShell h1{break-inside:auto;page-break-inside:auto}}`,
  m1: `@media print{html body .appShell :where(.coverReelHead,.articleSectionHead){break-after:auto;page-break-after:auto}}`,
  n1: `@media print{html body .appShell :where(.sectionIntro){break-before:avoid;page-break-before:avoid}}`,
  core: `@media print{
    html body .appShell :where(.filmCraftGrid,.evidenceMapCards){display:grid}
    html body .appShell :where(.filmCraftGrid,.evidenceMapCards) > * + *{margin-top:0}
    html body .appShell :where(.characterGrid,.coverReel){break-inside:auto;page-break-inside:auto}
    html body .appShell :where(summary){break-after:auto;page-break-after:auto}
  }`,
  q1: `@media print{
    html body .appShell .evidenceMapCards{display:grid}
    html body .appShell .evidenceMapCards > * + *{margin-top:0}
    html body .appShell .evidenceMapClaim{break-inside:avoid;page-break-inside:avoid}
  }`,
  q2: `@media print{
    html body .appShell .evidenceMapCards{display:grid}
    html body .appShell .evidenceMapCards > * + *{margin-top:0}
    html body .appShell .evidenceMapClaim{break-inside:avoid;page-break-inside:avoid}
    html body .appShell figcaption{break-after:auto;page-break-after:auto}
  }`,
  p4: `@media print{
    html body .appShell .evidenceMapCards{display:grid}
    html body .appShell .evidenceMapClaim{break-inside:avoid;page-break-inside:avoid}
  }`,
  o8: `@media print{html body .appShell :where(summary){break-after:auto;page-break-after:auto}}`,
  o6: `@media print{html body .appShell :where(h1,h2,h3,h4,h5,h6){break-after:auto;page-break-after:auto}}`,
  o7: `@media print{html body .appShell :where(.sectionShell){display:block}
       html body .appShell :where(h1,h2,h3,h4,h5,h6){break-after:auto;page-break-after:auto}}`,
  min: `@media print{
    html body .appShell .evidenceMapCards{display:grid}
    html body .appShell summary{break-after:auto;page-break-after:auto}
    html body .appShell .evidenceMapClaim{break-inside:avoid;page-break-inside:avoid}
  }`,
  min2: `@media print{
    html body .appShell .evidenceMapCards{display:grid}
    html body .appShell summary{break-after:auto;page-break-after:auto}
    html body .appShell .evidenceMapClaim > summary{break-inside:avoid;page-break-inside:avoid}
    html body .appShell .evidenceMapCards{break-inside:avoid;page-break-inside:avoid}
  }`,
  o5: `@media print{html body .appShell :where(.sectionShell){display:block}}`,
  o1: `@media print{html body .appShell .coverReel{break-inside:auto;page-break-inside:auto;display:block}
       html body .appShell .coverReel > * + *{margin-top:.85rem}}`,
  o2: `@media print{html body .appShell .characterGrid{break-inside:auto;page-break-inside:auto;display:block}
       html body .appShell .characterGrid > * + *{margin-top:1px}}`,
  o3: `@media print{html body .appShell :where(h1,h2,h3,h4,h5,h6){break-inside:auto;page-break-inside:auto}}`,
  o4: `@media print{html body .appShell :where(.coverReelHead,.articleSectionHead){break-after:auto;page-break-after:auto}}`,
  g7: `@media print{html body .appShell .evidenceMapCards{display:block}
       html body .appShell .evidenceMapCards > * + *{margin-top:1px}
       html body .appShell summary{break-after:avoid;page-break-after:avoid}}`,
  g8: `@media print{
       html body .appShell .characterGrid{break-inside:avoid;page-break-inside:avoid}
       html body .appShell :where(.filmCraftGrid,.evidenceMapCards){display:block}
       html body .appShell :where(.filmCraftGrid,.evidenceMapCards) > * + *{margin-top:1px}
       html body .appShell summary{break-after:avoid;page-break-after:avoid}}`,
  g5: `@media print{html body .appShell .evidenceMapCards{break-inside:avoid;page-break-inside:avoid}}`,
  g6: `@media print{html body .appShell summary{break-after:avoid;page-break-after:avoid}}`,
  h1: `@media print{html body .appShell .coverReel{break-inside:avoid;page-break-inside:avoid}}`,
  g1: `@media print{html body .appShell .characterGrid{break-inside:avoid;page-break-inside:avoid}}`,
  g2: `@media print{html body .appShell .filmCraftGrid{display:block}
       html body .appShell .filmCraftGrid > * + *{margin-top:1px}}`,
  g3: `@media print{html body .appShell .evidenceMapCards{display:block}
       html body .appShell .evidenceMapCards > * + *{margin-top:1px}}`,
  g4: `@media print{html body .appShell .evidenceMapClaim{break-inside:avoid;page-break-inside:avoid}}`,
  // G: block flow only (no child unbreakability) — cheapest page cost
  bare: `@media print{
    html body .appShell :where(.characterGrid,.filmCraftGrid,.evidenceMapCards){display:block}
    html body .appShell :where(.characterGrid,.filmCraftGrid,.evidenceMapCards) > * + *{margin-top:1px}
    html body .appShell .productionParagraphClaims ul{display:block}
    html body .appShell .productionParagraphClaims li + li{margin-top:.75rem}
  }`,
  // H: home only — head must not end the page
  home: `@media print{
    html body .appShell :where(.coverReel){display:block}
    html body .appShell .coverReel > * + *{margin-top:.85rem}
    html body .appShell .coverReelHead{display:block}
    html body .appShell .coverReelNav{margin-top:.4rem}
  }`,
  // F: paper-width single-column grids become block flow, gaps preserved exactly
  flow: `@media print{
    html body .appShell :where(.characterGrid,.filmCraftGrid,.evidenceMapCards){display:block}
    html body .appShell :where(.characterGrid,.filmCraftGrid,.evidenceMapCards) > *{break-inside:avoid;page-break-inside:avoid}
    html body .appShell :where(.characterGrid,.filmCraftGrid,.evidenceMapCards) > * + *{margin-top:1px}
    html body .appShell .productionParagraphClaims ul{display:block}
    html body .appShell .productionParagraphClaims li{break-inside:avoid;page-break-inside:avoid}
    html body .appShell .productionParagraphClaims li + li{margin-top:.75rem}
    html body .appShell :where(.coverReel){display:block}
    html body .appShell .coverReel > * + *{margin-top:.85rem}
    html body .appShell .coverReelTrack{break-before:avoid;page-break-before:avoid}
  }`,
  // D: summary internals + cover reel kept as one unit
  sum: `@media print{
    html body .appShell summary > *{break-inside:avoid;page-break-inside:avoid}
    html body .appShell summary > * + *{break-before:avoid;page-break-before:avoid}
    html body .appShell :where(.coverReel){display:block;break-inside:avoid;page-break-inside:avoid}
    html body .appShell .coverReel > * + *{margin-top:.85rem}
  }`,
  // E: block flow for the card grids AND the claim lists AND the reel
  all: `@media print{
    html body .appShell :where(.characterGrid,.filmCraftGrid){display:block}
    html body .appShell :where(.characterGrid,.filmCraftGrid) > *{break-inside:avoid;page-break-inside:avoid;margin-bottom:.65rem}
    html body .appShell .productionParagraphClaims ul{display:block}
    html body .appShell .productionParagraphClaims li{break-inside:avoid;page-break-inside:avoid}
    html body .appShell .productionParagraphClaims li + li{margin-top:.75rem}
    html body .appShell summary > *{break-inside:avoid;page-break-inside:avoid}
    html body .appShell summary > * + *{break-before:avoid;page-break-before:avoid}
    html body .appShell :where(.coverReel){display:block;break-inside:avoid;page-break-inside:avoid}
    html body .appShell .coverReel > * + *{margin-top:.85rem}
  }`,
  // C: single-column list grids become block flow (appearance preserved by margin)
  lists: `@media print{
    html body .appShell .productionParagraphClaims ul{display:block}
    html body .appShell .productionParagraphClaims li{break-inside:avoid;page-break-inside:avoid}
    html body .appShell .productionParagraphClaims li + li{margin-top:.75rem}
    html body .appShell :where(.coverReel){display:block}
    html body .appShell .coverReel > * + *{margin-top:.85rem}
  }`,
  // nc: is the character grid's integrity worth its pages?
  nc: `@media print{
    html body .appShell .characterGrid{break-inside:auto;page-break-inside:auto}
  }`,
  // nh: does the section head need to be one unbreakable unit?
  nh: `@media print{
    html body .appShell .articleSectionHead{break-inside:auto;page-break-inside:auto}
  }`,
  // ow: keep heading lines together through orphans/widows instead of a monolith
  ow: `@media print{
    html body .appShell :where(h1,h2,h3,h4,h5,h6){break-inside:auto;page-break-inside:auto;orphans:9;widows:9}
  }`,
  // ncard: each character card whole, the grid itself may fragment
  ncard: `@media print{
    html body .appShell .characterGrid{break-inside:auto;page-break-inside:auto}
    html body .appShell .characterGrid > *{break-inside:avoid;page-break-inside:avoid}
  }`,
  // ncb: cards whole, grid fragmentable, but the head still binds to the first card
  ncb: `@media print{
    html body .appShell .characterGrid{break-inside:auto;page-break-inside:auto;break-before:avoid;page-break-before:avoid}
    html body .appShell .characterGrid > *{break-inside:avoid;page-break-inside:avoid}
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
await page.waitForTimeout(400);
const pdf = await page.pdf({ format: "A4", printBackground: false });
mkdirSync("/tmp/w31/pdf", { recursive: true });
writeFileSync(`/tmp/w31/pdf/${tag}-${name}.pdf`, pdf);
console.log(`${tag}-${name}: pdf written (${variant})`);
await browser.close();
