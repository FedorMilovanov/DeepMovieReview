// R60 / D85 — изолируем причину изменения контура: одна и та же страница,
// переключается ровно одно объявление (will-change), критерии те же (EDGE_INK).
// Продуктовые файлы не меняются: старое объявление возвращается через addStyleTag
// только внутри зонда. Это измерение причины, а не визуальная приёмка.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "/home/user/DeepMovieReview/node_modules/pngjs/lib/png.js";
import { edgeVerdict } from "/home/user/DeepMovieReview/scripts/lib/visual-acceptance.mjs";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3919";
const out = mkdtempSync(join(tmpdir(), "dmr-r60-contour-ab-"));
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const FRAMES = [0, 200, 400, 800, 1500];
const results = { head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", baseUrl: base, contexts: [] };

const shoot = async (page, width, tag) => {
  const box = await page.locator(".coverReelCard").first().locator(".coverReelLink").boundingBox();
  const clip = { x: Math.max(0, box.x - 4), y: Math.max(0, box.y + box.height - 10), width: Math.min(width - Math.max(0, box.x - 4), box.width + 8), height: 14 };
  const file = join(out, `${tag}.png`);
  const bytes = await page.screenshot({ path: file, clip });
  const verdict = edgeVerdict(PNG.sync.read(bytes));
  return { file, pass: verdict.pass, measured: verdict.measured, reasons: verdict.reasons, row: verdict.row ? { y: verdict.row.y, brightInk: verdict.row.bright?.ink ?? 0, runs: verdict.row.bright?.runs ?? 0, maxGap: verdict.row.bright?.maxGap ?? 0, maxRed: verdict.row.bright?.maxRed ?? 0 } : null };
};

for (const [width, dpr] of [[820, 1.25], [1440, 1.25], [390, 1.25], [820, 1], [1440, 1]]) {
  for (const variant of ["integrated", "oldWillChange"]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: dpr, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "load" });
    await page.waitForTimeout(2200);
    await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(900);
    if (variant === "oldWillChange") {
      await page.addStyleTag({ content: ".coverReelLink{will-change:transform,box-shadow;}" });
      await page.waitForTimeout(600);
    }
    const applied = await page.evaluate(() => getComputedStyle(document.querySelector(".coverReelLink")).willChange);
    const tag = `${width}-dpr${dpr}-${variant}`;
    const rest = [];
    for (const at of FRAMES) {
      if (at) await page.waitForTimeout(at - (rest.length ? FRAMES[rest.length - 1] : 0));
      rest.push({ at, ...(await shoot(page, width, `${tag}-rest-f${at}`)) });
    }
    const card = page.locator(".coverReelCard").first().locator(".coverReelLink");
    await card.hover();
    const hover = [];
    for (const at of FRAMES) {
      if (at) await page.waitForTimeout(at - (hover.length ? FRAMES[hover.length - 1] : 0));
      hover.push({ at, ...(await shoot(page, width, `${tag}-hover-f${at}`)) });
    }
    await page.mouse.move(2, 2);
    const leave = [];
    for (const at of FRAMES) {
      if (at) await page.waitForTimeout(at - (leave.length ? FRAMES[leave.length - 1] : 0));
      leave.push({ at, ...(await shoot(page, width, `${tag}-leave-f${at}`)) });
    }
    const summarise = (frames) => ({
      failed: frames.filter((f) => !f.pass).length,
      persistent: !frames[frames.length - 1].pass,
      worstBrightInk: Math.max(...frames.map((f) => f.row?.brightInk ?? 0)),
      worstMaxGap: Math.max(...frames.map((f) => f.row?.maxGap ?? 0)),
      lastBrightInk: frames[frames.length - 1].row?.brightInk ?? 0,
    });
    results.contexts.push({ width, dpr, variant, appliedWillChange: applied, rest: summarise(rest), hover: summarise(hover), leave: summarise(leave), frames: { rest, hover, leave } });
    console.log(`${tag} willChange="${applied}" rest=${JSON.stringify(summarise(rest))} hover=${JSON.stringify(summarise(hover))} leave=${JSON.stringify(summarise(leave))}`);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, "contour-ab.json"), JSON.stringify(results, null, 2) + "\n");
