// R62 — кольцо фокуса на ДАЛЬНЕМ конце ленты и в браузере без поддержки :has().
// Решение владельца W13: контур фокуса обязан оставаться целиком видимым.
// Продукт не меняется; отсутствие :has() моделируется снятием только этого правила.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "/tmp/wt-iris/node_modules/playwright-core/index.mjs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3919";
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-probe-"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/tmp/chromium", headless: true, args: ["--no-sandbox"] });

const ringFacts = () => {
  const link = document.activeElement;
  if (!link?.classList?.contains("coverReelLink")) return { error: "focus is not on a reel card", active: link?.className ?? null };
  const track = document.querySelector(".coverReelTrack");
  const cards = [...document.querySelectorAll(".coverReelLink")];
  const s = getComputedStyle(link);
  const b = link.getBoundingClientRect();
  const t = track.getBoundingClientRect();
  const offset = Number.parseFloat(s.outlineOffset) || 0;
  const width = Number.parseFloat(s.outlineWidth) || 0;
  const index = cards.indexOf(link);
  return {
    index, total: cards.length,
    focusVisible: link.matches(":focus-visible"),
    outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`,
    trackPadding: s ? getComputedStyle(track).paddingInlineStart : null,
    scrollLeft: +track.scrollLeft.toFixed(2),
    maxScroll: +(track.scrollWidth - track.clientWidth).toFixed(2),
    ringLeft: +(b.left - offset - width).toFixed(2),
    ringRight: +(b.right + offset + width).toFixed(2),
    trackLeft: +t.left.toFixed(2),
    trackRight: +t.right.toFixed(2),
    leftClippedPx: +Math.max(0, t.left - (b.left - offset - width)).toFixed(2),
    rightClippedPx: +Math.max(0, (b.right + offset + width) - t.right).toFixed(2),
    docScrollWidth: document.documentElement.scrollWidth,
    innerWidth,
  };
};

const results = { head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", contexts: [] };
for (const width of [320, 390, 820, 1440]) {
  for (const hasSupport of [true, false]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    await page.locator(".coverReelTrack").scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(500);
    if (!hasSupport) {
      // Модель браузера без :has() — правило просто не применяется.
      await page.addStyleTag({ content: ".coverReelTrack:has(.coverReelLink:focus-visible){margin-inline:0;padding-inline:0;scroll-padding-inline:0;}" });
      await page.waitForTimeout(300);
    }
    let tabs = 0;
    while (tabs < 90) {
      await page.keyboard.press("Tab");
      tabs += 1;
      if (await page.evaluate(() => document.activeElement?.classList.contains("coverReelLink"))) break;
    }
    await page.waitForTimeout(400);
    const first = await page.evaluate(ringFacts);
    // Дальний конец: прокручиваем трек до упора и фокусируем последнюю карточку.
    await page.evaluate(() => { const t = document.querySelector(".coverReelTrack"); t.scrollLeft = t.scrollWidth; });
    await page.waitForTimeout(600);
    await page.evaluate(() => { const cards = [...document.querySelectorAll(".coverReelLink")]; cards[cards.length - 1].focus(); });
    await page.waitForTimeout(500);
    const last = await page.evaluate(ringFacts);
    const file = `${out}/${width}-has${hasSupport}-last.png`;
    const box = await page.evaluate(() => { const t = document.querySelector(".coverReelTrack").getBoundingClientRect(); return { x: Math.max(0, t.left - 8), y: Math.max(0, t.top - 8), width: Math.min(innerWidth - Math.max(0, t.left - 8), t.width + 16), height: Math.min(900 - Math.max(0, t.top - 8), t.height + 16) }; });
    if (box.width > 0 && box.height > 0) await page.screenshot({ path: file, clip: box });
    results.contexts.push({ width, hasSupport, tabs, first, last, file });
    console.log(`${width} has=${hasSupport}: FIRST idx=${first.index} clipL=${first.leftClippedPx} clipR=${first.rightClippedPx} pad=${first.trackPadding} | LAST idx=${last.index}/${last.total} scroll=${last.scrollLeft}/${last.maxScroll} clipL=${last.leftClippedPx} clipR=${last.rightClippedPx} ring=${last.ringLeft}..${last.ringRight} track=${last.trackLeft}..${last.trackRight} doc=${last.docScrollWidth}/${last.innerWidth}`);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, "r62-focus.json"), JSON.stringify(results, null, 2) + "\n");
