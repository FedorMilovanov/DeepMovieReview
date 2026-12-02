// R61 — расхождение с GAUGE §BF на 1440: меряю ОБЕ карточки, покой и наведение,
// с профилем строк и состоянием видео, чтобы расхождение можно было свести.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "/home/user/DeepMovieReview/node_modules/pngjs/lib/png.js";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3919";
const out = mkdtempSync(join(tmpdir(), "dmr-r61-bothcards-"));
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const SAT = 24;
const rowStats = (png, y) => {
  const colours = new Set();
  let saturated = 0, minRed = 255, maxRed = 0;
  for (let x = 0; x < png.width; x += 1) {
    const i = (png.width * y + x) << 2;
    const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
    colours.add((r << 16) | (g << 8) | b);
    if (Math.max(r, g, b) - Math.min(r, g, b) > SAT) saturated += 1;
    if (r < minRed) minRed = r;
    if (r > maxRed) maxRed = r;
  }
  return { y, distinctRgb: colours.size, redRange: maxRed - minRed, saturated, share: +(saturated / png.width).toFixed(4) };
};
const results = { head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", chromium: browser.version(), rows: [] };
for (const width of [820, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1.25, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "load" });
  await page.waitForTimeout(2400);
  await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);
  await page.waitForTimeout(900);
  for (const index of [0, 1]) {
    const link = page.locator(".coverReelLink").nth(index);
    await link.scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(700);
    for (const state of ["rest", "hover"]) {
      if (state === "hover") { await link.hover(); await page.waitForTimeout(850); }
      const facts = await page.evaluate((i) => {
        const el = document.querySelectorAll(".coverReelLink")[i];
        const card = el.closest(".coverReelCard");
        const poster = el.querySelector(".coverReelPoster");
        const video = el.querySelector("video");
        const b = el.getBoundingClientRect();
        return {
          title: card.querySelector(".coverReelTitle strong")?.textContent ?? "",
          cardBottom: +b.bottom.toFixed(3), cardLeft: +b.left.toFixed(2), cardWidth: +b.width.toFixed(2),
          posterBottom: +poster.getBoundingClientRect().bottom.toFixed(3),
          overhang: +(poster.getBoundingClientRect().bottom - b.bottom).toFixed(3),
          videoPaused: video ? video.paused : null,
          videoTime: video ? +video.currentTime.toFixed(2) : null,
          videoOpacity: video ? getComputedStyle(video).opacity : null,
        };
      }, index);
      const clipY = Math.floor(facts.cardBottom) - 4;
      const clip = { x: Math.max(0, Math.floor(facts.cardLeft)), y: clipY, width: Math.min(Math.ceil(facts.cardWidth), width - Math.max(0, Math.floor(facts.cardLeft))), height: 12 };
      const file = join(out, `${width}-card${index}-${state}.png`);
      const png = PNG.sync.read(await page.screenshot({ path: file, clip }));
      const first = Math.ceil((facts.cardBottom - clipY) * 1.25);
      const profile = [];
      for (let y = Math.max(0, first - 3); y < Math.min(png.height, first + 3); y += 1) {
        profile.push({ ...rowStats(png, y), position: y < first ? "inside" : (y === first ? "FIRST_OUTSIDE" : "below") });
      }
      const leak = profile.find((r) => r.position === "FIRST_OUTSIDE");
      results.rows.push({ width, index, state, facts, firstOutsideRow: first, leak, profile, file });
      console.log(`${width} card${index} «${facts.title}» ${state}: overhang=${facts.overhang} videoPaused=${facts.videoPaused} opacity=${facts.videoOpacity} | firstOutside sat=${leak.saturated} share=${leak.share} rgb=${leak.distinctRgb} | inside rows sat=${profile.filter((r) => r.position === "inside").map((r) => r.saturated).join(",")}`);
      if (state === "hover") { await page.mouse.move(2, 2); await page.waitForTimeout(700); }
    }
  }
  await ctx.close();
}
await browser.close();
writeFileSync(join(out, "both-cards.json"), JSON.stringify(results, null, 2) + "\n");
