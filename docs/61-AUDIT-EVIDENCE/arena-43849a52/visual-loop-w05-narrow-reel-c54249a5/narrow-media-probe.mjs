// VISUAL LOOP W05 — narrow widths (320/340/360): hero fiber/road media + cover-reel geometry, scroll states.
// Observed facts only. Re-checks old reel-acceptance (40x40 desktop / 44x44 mobile arrows) on merged c54249a5.
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3216";
const OUT = process.argv[3] || "/tmp/w05-out";
const WIDTHS = [320, 340, 360, 390];
const MILESTONES = [0, 25, 50, 75, 100];

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const runs = [];

const measure = () => {
  const de = document.scrollingElement;
  const rect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top + scrollY), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const q = (s) => document.querySelector(s);
  const qa = (s) => Array.from(document.querySelectorAll(s));
  const overflowLeaves = [];
  for (const el of qa("body *")) {
    if (el.children.length > 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > innerWidth + 1 || r.left < -1)) {
      const cs = getComputedStyle(el);
      if (cs.position === "fixed") continue;
      let clipped = false;
      for (let p = el.parentElement; p; p = p.parentElement) {
        const pc = getComputedStyle(p);
        if (pc.overflowX === "hidden" || pc.overflow === "hidden") { clipped = true; break; }
      }
      if (!clipped) overflowLeaves.push({ tag: el.tagName.toLowerCase(), cls: (el.className || "").toString().slice(0, 32), left: Math.round(r.left), right: Math.round(r.right) });
    }
  }
  const trunc = [];
  for (const sel of [".coverReelTitle", ".coverReelMeta", ".coverReelStatus", ".coverReelCta", ".coverReelIndex"]) {
    for (const el of qa(sel)) {
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
        trunc.push({ sel, scrollW: el.scrollWidth, clientW: el.clientWidth, scrollH: el.scrollHeight, clientH: el.clientHeight, text: (el.textContent || "").trim().slice(0, 24) });
      }
    }
  }
  const navBtns = qa(".coverReelNav button, .coverReelNav a").map((b) => {
    const r = b.getBoundingClientRect();
    return { text: (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), top: Math.round(r.top + scrollY) };
  });
  const cards = qa(".coverReelCard").slice(0, 4).map((c) => rect(c));
  const track = q(".coverReelTrack");
  const trackInfo = track ? { ...rect(track), scrollW: track.scrollWidth, clientW: track.clientWidth, transform: getComputedStyle(track).transform } : null;
  const heroMedia = q(".heroDepthVideo") || q(".observatoryPicture img") || q(".observatoryPicture video");
  const heroPicture = q(".observatoryPicture");
  const mediaEl = heroMedia ? { tag: heroMedia.tagName.toLowerCase(), ...rect(heroMedia), natural: heroMedia.videoWidth ? heroMedia.videoWidth + "x" + heroMedia.videoHeight : (heroMedia.naturalWidth ? heroMedia.naturalWidth + "x" + heroMedia.naturalHeight : "n/a") } : null;
  return {
    scrollY: Math.round(scrollY), scrollMax: de.scrollHeight - de.clientHeight, docOverflowX: de.scrollWidth - de.clientWidth,
    hero: rect(q(".observatoryHero")), heroScene: rect(q(".heroScene")), heroPicture: rect(heroPicture), heroMedia: mediaEl,
    mediaCoversPicture: heroPicture && mediaEl ? (mediaEl.w >= heroPicture.w - 1 && mediaEl.h >= heroPicture.h - 1) : null,
    reel: rect(q(".coverReel")), reelTrack: trackInfo, cards, navBtns,
    trunc, overflowLeaves: overflowLeaves.slice(0, 8),
  };
};

for (const w of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2600);
  const states = [];
  for (const pct of MILESTONES) {
    await page.evaluate((p) => {
      const de = document.scrollingElement;
      window.scrollTo(0, Math.round((de.scrollHeight - de.clientHeight) * (p / 100)));
    }, pct);
    await page.waitForTimeout(500);
    if (pct === 100) {
      // settle to true bottom (lazy growth)
      let prev = -1, stable = 0;
      for (let k = 0; k < 8 && stable < 2; k++) {
        await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
        await page.waitForTimeout(400);
        const y = await page.evaluate(() => window.scrollY);
        if (y === prev) stable++; else stable = 0;
        prev = y;
      }
    }
    const m = await page.evaluate(measure);
    states.push({ pct, ...m });
    if (pct === 0 || pct === 50) await page.screenshot({ path: `${OUT}/narrow-${w}-scroll${pct}.png` });
  }
  runs.push({ w, states });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/narrow-report.json`, JSON.stringify(runs, null, 2));
for (const r of runs) {
  for (const s of r.states) {
    const nav = s.navBtns.map((b) => b.w + "x" + b.h).join(",");
    console.log(`NARROW ${r.w}@${s.pct}%: ovfX=${s.docOverflowX} scrollY=${s.scrollY}/${s.scrollMax} mediaCovers=${s.mediaCoversPicture} navBtns=${nav || "-"} trunc=${s.trunc.length} ovfLeaves=${s.overflowLeaves.length}`);
  }
}
