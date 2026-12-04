// R60 — уточняем утверждение РЕД.84 «neighbour slivers are 0.00 px».
// Меряем не «виден ли сосед вообще» (лента так и задумана), а ровно то, что
// добавляет жёлоб: ширину видимой части соседа с жёлобом и без него при одном и
// том же scrollLeft. Плюс счёт золотых пикселей левого контура при фокусе.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "/home/user/DeepMovieReview/node_modules/pngjs/lib/png.js";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3919";
const out = mkdtempSync(join(tmpdir(), "dmr-r60-gutter-"));
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const results = { head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", contexts: [] };

const exposure = () => {
  const track = document.querySelector(".coverReelTrack");
  const t = track.getBoundingClientRect();
  const links = [...document.querySelectorAll(".coverReelLink")];
  const visible = links.map((l) => {
    const b = l.getBoundingClientRect();
    return +Math.max(0, Math.min(b.right, t.right) - Math.max(b.left, t.left)).toFixed(2);
  });
  return { scrollLeft: +track.scrollLeft.toFixed(2), padding: getComputedStyle(track).paddingInlineStart, neighbourVisible: visible.slice(1), firstVisible: visible[0], trackLeft: +t.left.toFixed(2), trackRight: +t.right.toFixed(2) };
};

// Золотой контур: та же семья, что EDGE_INK (r>g>b, r-b>=8), порог яркости 90.
const goldCount = (png, floor = 90) => {
  let n = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    const r = png.data[i], g = png.data[i + 1], b = png.data[i + 2];
    if (r > g && g > b && r - b >= 8 && r >= floor) n += 1;
  }
  return n;
};

for (const width of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "load" });
  await page.waitForTimeout(2000);
  await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);
  await page.waitForTimeout(600);
  const restNoFocus = await page.evaluate(exposure);
  let tabs = 0;
  while (tabs < 60) {
    await page.keyboard.press("Tab");
    tabs += 1;
    if (await page.evaluate(() => document.activeElement?.classList.contains("coverReelLink"))) break;
  }
  await page.waitForTimeout(400);
  // Прокручиваем трек так, чтобы сосед был у правой кромки, фокус остаётся внутри.
  await page.evaluate(() => { const t = document.querySelector(".coverReelTrack"); t.scrollLeft = 200; });
  await page.waitForTimeout(700);
  const focusedWithGutter = await page.evaluate(exposure);
  const leftStrip = async (name) => {
    const box = await page.locator(".coverReelLink").first().boundingBox();
    const full = PNG.sync.read(await page.screenshot());
    const x0 = Math.max(0, Math.round(box.x - 8));
    const y0 = Math.max(0, Math.round(box.y + 4));
    const w = Math.min(14, full.width - x0);
    const h = Math.min(Math.max(10, Math.round(box.height - 8)), full.height - y0);
    if (w <= 0 || h <= 0) return { gold: 0, file: null, note: "strip outside the viewport" };
    const strip = new PNG({ width: w, height: h });
    PNG.bitblt(full, strip, x0, y0, w, h, 0, 0);
    const file = join(out, `${name}.png`);
    writeFileSync(file, PNG.sync.write(strip));
    return { gold: goldCount(strip), file, box: { x: +box.x.toFixed(2), y: +box.y.toFixed(2) } };
  };
  const leftFocused = await leftStrip(`${width}-left-contour-focused`);
  const leftGold = leftFocused.gold;
  const leftFile = leftFocused.file;
  // Тот же scrollLeft, но жёлоб нейтрализован — разница и есть вклад жёлоба.
  await page.addStyleTag({ content: ".coverReelTrack:has(.coverReelLink:focus-visible){margin-inline:0;padding-inline:0;scroll-padding-inline:0;}" });
  await page.evaluate(() => { const t = document.querySelector(".coverReelTrack"); t.scrollLeft = 200; });
  await page.waitForTimeout(700);
  const focusedNoGutter = await page.evaluate(exposure);
  const leftNoGutter = await leftStrip(`${width}-left-contour-focused-no-gutter`);
  const leftGoldNoGutter = leftNoGutter.gold;
  const leftNoGutterFile = leftNoGutter.file;
  const delta = focusedWithGutter.neighbourVisible.map((v, i) => +(v - (focusedNoGutter.neighbourVisible[i] ?? 0)).toFixed(2));
  results.contexts.push({ width, tabs, restNoFocus, focusedWithGutter, focusedNoGutter, gutterInducedNeighbourDelta: delta, leftGoldFocused: leftGold, leftGoldNoGutter, leftFile, leftNoGutterFile });
  console.log(`${width}: rest padding=${restNoFocus.padding} neighbour=${JSON.stringify(restNoFocus.neighbourVisible)} | focused gutter=${focusedWithGutter.padding} neighbour=${JSON.stringify(focusedWithGutter.neighbourVisible)} | no gutter neighbour=${JSON.stringify(focusedNoGutter.neighbourVisible)} | delta=${JSON.stringify(delta)} | leftGold ${leftGold} vs ${leftGoldNoGutter}`);
  await ctx.close();
}
await browser.close();
writeFileSync(join(out, "gutter-precision.json"), JSON.stringify(results, null, 2) + "\n");
