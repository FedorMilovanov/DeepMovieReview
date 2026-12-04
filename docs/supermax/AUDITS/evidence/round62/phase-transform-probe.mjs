// R62 — независимая проверка объяснения GM-02: на 1440 утечка скрыта ФАЗОЙ
// (дробная часть физического низа карты), а не средой. Мой D89 назвал расхождение
// средовым; если сдвиг на доли пикселя открывает утечку, моя атрибуция неверна.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "/home/user/DeepMovieReview/node_modules/pngjs/lib/png.js";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";
const SAT = 24;
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-probe-")); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const rowStats = (png, y) => {
  const colours = new Set(); let saturated = 0;
  for (let x = 0; x < png.width; x++) { const i = (png.width * y + x) << 2;
    const r = png.data[i], g = png.data[i+1], b = png.data[i+2];
    colours.add((r<<16)|(g<<8)|b);
    if (Math.max(r,g,b) - Math.min(r,g,b) > SAT) saturated++; }
  return { y, saturated, distinctRgb: colours.size, share: +(saturated/png.width).toFixed(4) };
};
const rows = [];
for (const width of [1440, 820]) {
  for (const shift of [0, 0.2, 0.4]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1.25, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto("http://127.0.0.1:3919/", { waitUntil: "load" });
    await page.waitForTimeout(2200);
    await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2); await page.waitForTimeout(700);
    if (shift > 0) await page.addStyleTag({ content: `.coverReel{transform:translateY(${shift}px);}` });
    await page.waitForTimeout(400);
    const link = page.locator(".coverReelLink").first();
    await link.hover(); await page.waitForTimeout(900);
    const g = await page.evaluate(() => { const l = document.querySelector(".coverReelLink"), b = l.getBoundingClientRect();
      return { bottom: +b.bottom.toFixed(4), top: +b.top.toFixed(4), left: +b.left.toFixed(2), width: +b.width.toFixed(2),
        posterBottom: +document.querySelector(".coverReelPoster").getBoundingClientRect().bottom.toFixed(4) }; });
    const dpr = 1.25;
    const phase = +((g.bottom * dpr) % 1).toFixed(4);
    const clipTop = Math.max(0, g.bottom - 12), clipLeft = Math.max(0, g.left);
    const full = PNG.sync.read(await page.screenshot());
    const x0 = Math.round(clipLeft * dpr), y0 = Math.round(clipTop * dpr);
    const w = Math.min(Math.round(g.width * dpr), full.width - x0), h = Math.min(Math.round(24 * dpr), full.height - y0);
    const crop = new PNG({ width: w, height: h });
    PNG.bitblt(full, crop, x0, y0, w, h, 0, 0);
    const firstOutside = Math.ceil((g.bottom - clipTop) * dpr);
    const profile = [];
    for (let y = Math.max(0, firstOutside - 3); y < Math.min(h, firstOutside + 6); y++)
      profile.push({ ...rowStats(crop, y), position: y < firstOutside ? "inside" : y === firstOutside ? "FIRST_OUTSIDE" : "below" });
    const worst = Math.max(...profile.filter(p => p.position !== "inside").map(p => p.saturated));
    const f = `${out}/${width}-shift${String(shift).replace(".","_")}.png`;
    writeFileSync(f, PNG.sync.write(crop));
    rows.push({ width, shiftCss: shift, cardBottomCss: g.bottom, physicalBottom: +(g.bottom*dpr).toFixed(4), phase, posterOverhang: +(g.posterBottom-g.bottom).toFixed(3), firstOutsideRow: firstOutside, worstOutsideSaturated: worst, profile, file: f });
    console.log(`${width} shift=${shift}: phase=${phase} firstOutside=${firstOutside} worstOutsideSat=${worst} overhang=${(g.posterBottom-g.bottom).toFixed(3)}`);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, "r62-phase.json"), JSON.stringify({ head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", dpr: 1.25, saturationThreshold: SAT,
  question: "Скрыта ли утечка на 1440 фазой растеризации, а не средой?", rows }, null, 2) + "\n");
