// R62 — точная модель движка без :has(): правило УДАЛЯЕТСЯ из CSSOM, а не
// перебивается сбросом. Сброс тем же селектором имел бы большую специфичность
// (0,3,0 против 0,2,0 у :focus-within) и ложно «опроверг» бы страховку.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-probe-"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const rows = [];
for (const width of [320, 390, 820, 1440]) {
  for (const variant of ["rule-removed", "rule-removed-plus-fallback"]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto("http://127.0.0.1:3919/", { waitUntil: "load" });
    await page.waitForTimeout(1800);
    await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2); await page.waitForTimeout(400);
    const removed = await page.evaluate(() => {
      let n = 0;
      for (const sheet of [...document.styleSheets]) {
        let rules; try { rules = sheet.cssRules; } catch { continue; }
        for (let i = rules.length - 1; i >= 0; i--) {
          const r = rules[i];
          if (r.selectorText && r.selectorText.includes(".coverReelTrack:has(")) { sheet.deleteRule(i); n++; }
        }
      }
      return n;
    });
    if (variant === "rule-removed-plus-fallback") {
      await page.addStyleTag({ content: ".coverReelTrack:focus-within{margin-inline:-5px;padding-inline:5px;scroll-padding-inline:5px;}" });
    }
    await page.waitForTimeout(300);
    let tabs = 0;
    while (tabs < 90) { await page.keyboard.press("Tab"); tabs++; if (await page.evaluate(() => document.activeElement?.classList.contains("coverReelLink"))) break; }
    await page.waitForTimeout(500);
    const f = await page.evaluate(() => {
      const l = document.activeElement, t = document.querySelector(".coverReelTrack"), s = getComputedStyle(l), b = l.getBoundingClientRect(), tb = t.getBoundingClientRect();
      const o = parseFloat(s.outlineOffset) || 0, w = parseFloat(s.outlineWidth) || 0;
      return { pad: getComputedStyle(t).paddingInlineStart, marginInlineStart: getComputedStyle(t).marginInlineStart,
        clippedLeft: +Math.max(0, tb.left - (b.left - o - w)).toFixed(2),
        cardOffsetInTrack: +(b.left - tb.left).toFixed(2), trackLeft: +tb.left.toFixed(2),
        docScroll: document.documentElement.scrollWidth, inner: innerWidth };
    });
    rows.push({ width, variant, removedRules: removed, ...f });
    console.log(`${width} ${variant}: removed=${removed} pad=${f.pad} clipL=${f.clippedLeft} cardOffsetInTrack=${f.cardOffsetInTrack} doc=${f.docScroll}/${f.inner}`);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, "r62-fallback-check2.json"), JSON.stringify({ head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5",
  modelling: "правило :has() удалено из CSSOM (как это делает движок без поддержки селектора); страховка добавлена отдельным листом",
  firstAttemptNote: "первая попытка перебивала правило сбросом с тем же селектором — специфичность 0,3,0 против 0,2,0 у :focus-within, поэтому страховка ложно выглядела неработающей; ошибка модели, не продукта",
  rows }, null, 2) + "\n");
