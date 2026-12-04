// R61 / D86 — проверяю независимо поправку GAUGE §BF: утечка живёт на первой
// растровой строке ЗА пределами карты, а не на тёплых строках внутри.
// Продукт не меняется; старое объявление возвращается только внутри зонда.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "/home/user/DeepMovieReview/node_modules/pngjs/lib/png.js";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3919";
const out = mkdtempSync(join(tmpdir(), "dmr-r61-leak-"));
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const SAT = 24; // порог насыщенности GAUGE: max(r,g,b) - min(r,g,b) > 24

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

const geometry = () => {
  const bottom = (selector) => {
    const el = document.querySelector(selector);
    return el ? +el.getBoundingClientRect().bottom.toFixed(2) : null;
  };
  const link = document.querySelector(".coverReelLink");
  const box = link.getBoundingClientRect();
  return {
    cardBottom: bottom(".coverReelLink"),
    scrimBottom: bottom(".coverReelScrim"),
    videoBottom: bottom(".coverReelVideo"),
    posterBottom: bottom(".coverReelPoster"),
    posterOverhang: +(bottom(".coverReelPoster") - bottom(".coverReelLink")).toFixed(2),
    maskImage: getComputedStyle(document.querySelector(".coverReelPoster")).maskImage,
    willChange: getComputedStyle(link).willChange,
    cardLeft: +box.left.toFixed(2),
    cardWidth: +box.width.toFixed(2),
    cardTop: +box.top.toFixed(2),
  };
};

const results = { head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", baseUrl: base, saturationThreshold: SAT, contexts: [] };

for (const [width, dpr] of [[820, 1.25], [1440, 1.25], [820, 1], [1440, 2]]) {
  for (const variant of ["integrated", "oldWillChange"]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: dpr, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "load" });
    await page.waitForTimeout(2200);
    await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(800);
    if (variant === "oldWillChange") {
      await page.addStyleTag({ content: ".coverReelLink{will-change:transform,box-shadow;}" });
      await page.waitForTimeout(600);
    }
    const measure = async (state) => {
      const geo = await page.evaluate(geometry);
      // Срез начинается на целой CSS-строке выше края карты и захватывает 8 строк ниже.
      const clipY = Math.floor(geo.cardBottom) - 4;
      const clip = { x: Math.max(0, Math.floor(geo.cardLeft)), y: clipY, width: Math.min(Math.ceil(geo.cardWidth), width - Math.max(0, Math.floor(geo.cardLeft))), height: 12 };
      const tag = `${width}-dpr${dpr}-${variant}-${state}`;
      const file = join(out, `${tag}.png`);
      const png = PNG.sync.read(await page.screenshot({ path: file, clip }));
      const firstOutside = Math.ceil((geo.cardBottom - clipY) * dpr);
      const profile = [];
      for (let y = Math.max(0, firstOutside - 3); y < Math.min(png.height, firstOutside + 4); y += 1) {
        profile.push({ ...rowStats(png, y), position: y < firstOutside ? "inside" : (y === firstOutside ? "FIRST_OUTSIDE" : "below") });
      }
      const leak = profile.find((row) => row.position === "FIRST_OUTSIDE");
      const control = profile.find((row) => row.y === firstOutside + 1);
      return { state, geo, clip, imageHeight: png.height, firstOutsideRow: firstOutside, leak, positionControl: control ?? null, profile, file };
    };
    const rest = await measure("rest");
    await page.locator(".coverReelLink").first().hover();
    await page.waitForTimeout(850);
    const hover = await measure("hover");
    results.contexts.push({ width, dpr, variant, rest, hover });
    console.log(`${width}/dpr${dpr} ${variant}: overhang=${rest.geo.posterOverhang} mask=${rest.geo.maskImage} willChange="${rest.geo.willChange}" | REST firstOutside sat=${rest.leak.saturated} share=${rest.leak.share} rgb=${rest.leak.distinctRgb} redRange=${rest.leak.redRange} next=${rest.positionControl?.saturated} | HOVER sat=${hover.leak.saturated} share=${hover.leak.share} rgb=${hover.leak.distinctRgb} next=${hover.positionControl?.saturated}`);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, "leak-row-ab.json"), JSON.stringify(results, null, 2) + "\n");
