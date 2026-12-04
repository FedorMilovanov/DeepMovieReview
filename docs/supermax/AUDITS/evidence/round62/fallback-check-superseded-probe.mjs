// Проверка предложенной страховки: правило :has() инертно + блок @supports not.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-probe-"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const rows = [];
for (const width of [320, 390, 820, 1440]) {
  for (const variant of ["has-only-inert", "fallback-applied"]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto("http://127.0.0.1:3919/", { waitUntil: "load" });
    await page.waitForTimeout(1800);
    await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2); await page.waitForTimeout(400);
    // Модель движка без :has(): правило не применяется.
    await page.addStyleTag({ content: ".coverReelTrack:has(.coverReelLink:focus-visible){margin-inline:0;padding-inline:0;scroll-padding-inline:0;}" });
    if (variant === "fallback-applied") {
      await page.addStyleTag({ content: ".coverReelTrack:focus-within{margin-inline:-5px;padding-inline:5px;scroll-padding-inline:5px;}" });
    }
    await page.waitForTimeout(300);
    let tabs = 0;
    while (tabs < 90) { await page.keyboard.press("Tab"); tabs++; if (await page.evaluate(() => document.activeElement?.classList.contains("coverReelLink"))) break; }
    await page.waitForTimeout(500);
    const f = await page.evaluate(() => {
      const l = document.activeElement, t = document.querySelector(".coverReelTrack"), s = getComputedStyle(l), b = l.getBoundingClientRect(), tb = t.getBoundingClientRect();
      const o = parseFloat(s.outlineOffset) || 0, w = parseFloat(s.outlineWidth) || 0;
      const cardLeftRest = b.left;
      return { pad: getComputedStyle(t).paddingInlineStart, clipped: +Math.max(0, tb.left - (b.left - o - w)).toFixed(2),
        cardLeft: +cardLeftRest.toFixed(2), trackLeft: +tb.left.toFixed(2), docScroll: document.documentElement.scrollWidth, inner: innerWidth };
    });
    // Контроль: жёлоб не должен менять координату карточки относительно трека.
    rows.push({ width, variant, ...f });
    console.log(`${width} ${variant}: pad=${f.pad} clipped=${f.clipped} cardLeft=${f.cardLeft} trackLeft=${f.trackLeft} doc=${f.docScroll}/${f.inner}`);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, "r62-fallback-check.json"), JSON.stringify({ head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", modelling: "правило :has() снято; блок страховки добавлен как @supports not selector(:has(*)) сработал бы", rows }, null, 2) + "\n");
