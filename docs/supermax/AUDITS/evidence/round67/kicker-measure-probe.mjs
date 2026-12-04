/**
 * R67 / W26 — вторая причина, которую я пропустил в R64, и расхождение двух замеров.
 *
 * GM-02 (РЕД.95) и VERNIER (W25) независимо нашли `shell/shared.css` → `h2 { max-width: 20ch }`:
 * после устранения каскада метка всё равно ломается на две строки. GM-02 сообщает
 * потолок 140 px, VERNIER — 130.6 px. Здесь измеряется, чему равен `ch` и потолок,
 * сколько строк занимает метка и что даёт `max-width:none` — на четырёх ширинах.
 *
 * Заодно проверяется различие двух подходов: мой патч R64 скоупит селектор и
 * класс остаётся (полоса фокуса жива), подход GM-02 класс снимает и полосу надо
 * переносить. Продукт не меняется.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r67-measure-"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

const facts = `(() => {
  const k = document.querySelector(".coverReelKicker");
  const nav = document.querySelector(".coverReelNav");
  const cs = getComputedStyle(k);
  const kr = k.getBoundingClientRect(), nr = nav.getBoundingClientRect();
  const range = document.createRange(); range.selectNodeContents(k);
  const textRects = [...range.getClientRects()];
  // Count distinct line boxes of the text node itself, not of the flex box.
  const walker = document.createTreeWalker(k, NodeFilter.SHOW_TEXT);
  let lines = 0, textWidth = 0, textRight = null;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const rects = [...r.getClientRects()];
    lines += rects.length;
    for (const q of rects) { textWidth += q.width; textRight = Math.max(textRight ?? -Infinity, q.right); }
  }
  // What does one '0' advance to in the kicker's own font? That is the ch unit.
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font:" + cs.font;
  probe.textContent = "0";
  document.body.appendChild(probe);
  const chPx = probe.getBoundingClientRect().width;
  probe.remove();
  const span = k.querySelector("span");
  return {
    font: cs.fontSize + " " + cs.fontFamily.split(",")[0],
    maxWidth: cs.maxWidth, whiteSpace: cs.whiteSpace,
    chPx: +chPx.toFixed(4), computedCapPx: +(parseFloat(cs.maxWidth) || 0).toFixed(2),
    boxWidth: +kr.width.toFixed(2), boxHeight: +kr.height.toFixed(2),
    textLines: lines, textWidth: +textWidth.toFixed(2),
    textRight: textRight === null ? null : +textRight.toFixed(2),
    navLeft: +nr.left.toFixed(2), navRight: +nr.right.toFixed(2),
    clearance: textRight === null ? null : +(nr.left - textRight).toFixed(2),
    hairlinePx: span ? +getComputedStyle(span).width.replace("px","") : null,
    gapPx: cs.gap, textRangeRects: textRects.length,
    inkOverflowsBox: textRight !== null && textRight > kr.right + 0.01,
  };
})()`;

const rows = [];
for (const width of [320, 390, 768, 1440]) {
  for (const variant of ["head-as-is", "r64-scope-only", "r64-scope+max-width-none"]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "load" });
    await page.waitForTimeout(2200);
    if (variant !== "head-as-is") {
      await page.evaluate(() => {
        for (const s of [...document.styleSheets]) {
          let rs; try { rs = [...s.cssRules]; } catch { continue; }
          for (const q of rs) if (q.selectorText === ".journalFilms h2" && /font:/.test(q.style.cssText))
            q.selectorText = ".journalFilms:not(.coverReelSection) h2";
        }
      });
    }
    if (variant === "r64-scope+max-width-none")
      await page.addStyleTag({ content: ".coverReelKicker{max-width:none;white-space:nowrap;}" });
    await page.locator(".coverReelHead").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const row = { width, variant, ...(await page.evaluate(facts)) };
    rows.push(row);
    console.log(`${String(width).padStart(4)}px ${variant.padEnd(26)} font=${row.font.padEnd(28)} ch=${row.chPx} cap=${row.maxWidth} box=${row.boxWidth}x${row.boxHeight} lines=${row.textLines} textW=${row.textWidth} clearance=${row.clearance} inkOut=${row.inkOverflowsBox}`);
    await page.screenshot({ path: join(out, `measure-${width}-${variant}.png`), clip: await page.locator(".coverReelHead").boundingBox().then(b => ({ x: Math.max(0, b.x - 8), y: Math.max(0, b.y - 10), width: Math.min(width - Math.max(0, b.x - 8), b.width + 16), height: b.height + 20 })) });
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, "kicker-measure.json"), JSON.stringify({
  head: "655645188132e3c8c976fdfac1c79faba3e5642c",
  serverProductIdenticalTo: "9bd677f (catalog.css c85d459d, cover-reel.css 0cf48486, shared.css unchanged)",
  secondCause: "src/styles/shell/shared.css h2 { max-width: 20ch }",
  engine: "Chromium 153, DPR 1", rows,
}, null, 2) + "\n");
console.log(`written: ${join(out, "kicker-measure.json")}`);
