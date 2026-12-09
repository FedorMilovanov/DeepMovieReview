// LUMEN e47e0341 — browser measurement of chapter 1 (320 px overflow, reduced motion, reading map by block kind).
//
// Reproduces §27 of docs/61-AUDIT-EVIDENCE/lumen-audit-pr178.md. Same prerequisites as lumen-entry-focus-order.mjs:
//   LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts BASE=http://127.0.0.1:3215 LABEL=pilot node lumen-entry-reading-map.mjs
// Read-only: opens pages and reads the DOM.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
const BASE = process.env.BASE ?? "http://127.0.0.1:3215";
const LABEL = process.env.LABEL ?? "pilot";
const browser = await puppeteer.launch({ args: [...chromium.args, "--hide-scrollbars"], executablePath: await chromium.executablePath(), headless: true });

async function open(width, height, reduce) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: width < 700, hasTouch: width < 700 });
  if (reduce) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto(BASE + "/films/the-truman-show/article", { waitUntil: "networkidle2", timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await new Promise(r => setTimeout(r, 1200));
  return page;
}

// 1) 320 px overflow
{
  const page = await open(320, 568, false);
  const r = await page.evaluate(() => {
    const wide = [...document.querySelectorAll("body *")].filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.right > innerWidth + 1; }).slice(0, 6).map(el => `${el.tagName.toLowerCase()}.${(el.className || "").toString().split(" ")[0]} right=${Math.round(el.getBoundingClientRect().right)}`);
    return { overflowX: document.documentElement.scrollWidth - innerWidth, scrollWidth: document.documentElement.scrollWidth, wide };
  });
  console.log(`[${LABEL}] 320x568: overflowX ${r.overflowX} px (scrollWidth ${r.scrollWidth}); elements past the right edge: ${JSON.stringify(r.wide)}`);
  await page.close();
}

// 2) reduced motion
for (const reduce of [false, true]) {
  const page = await open(390, 844, reduce);
  const r = await page.evaluate(() => {
    const anims = document.getAnimations();
    const running = anims.filter(a => a.playState === "running");
    const names = [...new Set(anims.map(a => a.animationName || a.constructor.name))];
    const videos = [...document.querySelectorAll("video")].map(v => ({ src: (v.currentSrc || v.src).split("/").pop(), paused: v.paused, autoplay: v.autoplay, loop: v.loop }));
    const html = getComputedStyle(document.documentElement);
    const smooth = [...document.querySelectorAll("*")].filter(el => getComputedStyle(el).scrollBehavior === "smooth").length;
    return { matches: matchMedia("(prefers-reduced-motion: reduce)").matches, animations: anims.length, running: running.length, names, videos, htmlScrollBehavior: html.scrollBehavior, smoothElements: smooth };
  });
  console.log(`[${LABEL}] 390x844 prefers-reduced-motion=${reduce}: ${JSON.stringify(r)}`);
  await page.close();
}

// 3) reading map of chapter 1 on the phone
{
  const page = await open(390, 844, false);
  const r = await page.evaluate(() => {
    const firstP = document.querySelector("p.articleParagraph");
    const section = firstP.closest("section.articleSection");
    const sr = section.getBoundingClientRect();
    const kind = el => {
      const c = (el.className || "").toString();
      if (el.tagName === "H2") return "h2";
      if (el.tagName === "H3") return "h3";
      if (el.tagName === "H4") return "h4";
      if (c.includes("sectionIntro")) return "intro";
      if (c.includes("articleParagraph")) return "story";
      if (c.includes("claimLedger")) return "ledger";
      if (el.tagName === "DETAILS") return el.className.includes("articleSupport") ? "support" : "details";
      if (el.tagName === "FIGURE") return "figure";
      if (el.tagName === "ASIDE") return "dive";
      if (c.includes("articleDuelLabel")) return "duel-label";
      if (c.includes("articlePerspectiveHint")) return "duel-hint";
      if (c.includes("articleDuelQuestion")) return "duel-question";
      if (c.includes("articleDuelSide")) return "duel-side";
      if (c.includes("articleDuelOpen")) return "duel-open";
      return null;
    };
    const blocks = [...section.querySelectorAll("h2,h3,h4,p,details,figure,aside,section.articleDuelSide")].filter(el => kind(el)).map(el => { const b = el.getBoundingClientRect(); return { kind: kind(el), top: Math.round(b.top + scrollY), h: Math.round(b.height), text: (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 58) }; });
    const sum = k => blocks.filter(b => b.kind === k).reduce((n, b) => n + b.h, 0);
    const ledger = [...section.querySelectorAll(".claimLedger")].map(el => ({ top: Math.round(el.getBoundingClientRect().top + scrollY), h: Math.round(el.getBoundingClientRect().height), text: el.innerText.replace(/\s+/g, " ").trim() }));
    const storyWords = [...section.querySelectorAll("p.articleParagraph")].reduce((n, p) => n + p.innerText.trim().split(/\s+/).length, 0);
    const total = Math.round(sr.height);
    return { top: Math.round(sr.top + scrollY), total, storyWords, sums: { story: sum("story"), intro: sum("intro"), ledger: sum("ledger"), support: sum("support"), figure: sum("figure"), dive: sum("dive"), duel: sum("duel-label") + sum("duel-hint") + sum("duel-question") + sum("duel-side") + sum("duel-open"), headings: sum("h2") + sum("h3") + sum("h4") }, ledger, blocks };
  });
  console.log(`\n[${LABEL}] chapter 1 on 390x844: top ${r.top}, height ${r.total} px, story words ${r.storyWords}`);
  console.log(`  height by kind (px): ${JSON.stringify(r.sums)}  → story ${(100 * r.sums.story / r.total).toFixed(1)}% of the chapter, ledger ${(100 * r.sums.ledger / r.total).toFixed(1)}%, support ${(100 * r.sums.support / r.total).toFixed(1)}%`);
  console.log("  ledger lines (visible text):");
  r.ledger.forEach((l, i) => console.log(`    ${i + 1}. y=${l.top} h=${l.h} «${l.text}»`));
  console.log("  reading map:");
  r.blocks.forEach(b => console.log(`    y=${String(b.top).padStart(5)} h=${String(b.h).padStart(4)} ${b.kind.padEnd(12)} «${b.text}»`));
  await page.close();
}
await browser.close();
