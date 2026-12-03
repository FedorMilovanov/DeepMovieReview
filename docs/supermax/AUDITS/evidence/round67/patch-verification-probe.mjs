/**
 * R67 / W26 — семантики исправленного патча R64 проверены переписыванием правил
 * в живой странице (продукт не меняется): каскад скоупится, мера снимается,
 * метка становится однострочной на четырёх ширинах, полоса фокуса жива.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r67-patch-"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const rows = [];
for (const width of [320, 390, 768, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  const changed = await page.evaluate(() => {
    let scoped = 0, measure = 0;
    for (const s of [...document.styleSheets]) {
      let rs; try { rs = [...s.cssRules]; } catch { continue; }
      for (const q of rs) {
        if (q.selectorText === ".journalFilms h2" && /font:/.test(q.style.cssText)) { q.selectorText = ".journalFilms:not(.coverReelSection) h2"; scoped++; }
        if (q.selectorText === ".coverReelKicker" && /font:/.test(q.style.cssText)) { q.style.maxWidth = "none"; q.style.whiteSpace = "nowrap"; measure++; }
      }
    }
    return { scoped, measure };
  });
  await page.locator(".coverReelHead").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const k = document.querySelector(".coverReelKicker"), nav = document.querySelector(".coverReelNav"), films = document.querySelector("#films");
    const cs = getComputedStyle(k), kr = k.getBoundingClientRect(), nr = nav.getBoundingClientRect();
    const walker = document.createTreeWalker(k, NodeFilter.SHOW_TEXT);
    let lines = 0, textRight = null;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) { if (!n.textContent.trim()) continue;
      const g = document.createRange(); g.selectNodeContents(n);
      for (const q of g.getClientRects()) { lines++; textRight = Math.max(textRight ?? -Infinity, q.right); } }
    films.focus();
    const before = getComputedStyle(k, "::before");
    return { font: cs.fontSize + " " + cs.fontFamily.split(",")[0], weight: cs.fontWeight, tracking: cs.letterSpacing,
      maxWidth: cs.maxWidth, whiteSpace: cs.whiteSpace, lines, boxHeight: +kr.height.toFixed(2), boxWidth: +kr.width.toFixed(2),
      clearance: +(nr.left - textRight).toFixed(2), navRight: +nr.right.toFixed(2),
      reelRight: +document.querySelector(".coverReel").getBoundingClientRect().right.toFixed(2),
      stripe: before.borderInlineStartWidth + " " + before.borderInlineStartStyle + " " + before.borderInlineStartColor,
      hasJournalClass: films.classList.contains("journalFilms"), activeId: document.activeElement.id };
  });
  rows.push({ width, ...changed, ...r });
  console.log(`${String(width).padStart(4)}px scoped=${changed.scoped} measure=${changed.measure} font=${r.font} lines=${r.lines} box=${r.boxWidth}x${r.boxHeight} clearance=${r.clearance} navRight=${r.navRight}/${r.reelRight} stripe="${r.stripe}"`);
  await ctx.close();
}
await browser.close();
writeFileSync(join(out, "patch-verification.json"), JSON.stringify({
  head: "655645188132e3c8c976fdfac1c79faba3e5642c",
  patch: "65564518-kicker-cascade-and-measure.patch", bases: { "catalog.css": "c85d459d", "cover-reel.css": "0cf48486" },
  engine: "Chromium 153, DPR 1", rows }, null, 2) + "\n");
console.log(`written: ${join(out, "patch-verification.json")}`);
