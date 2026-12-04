/**
 * R64 / W23 — независимая проверка заявления о столкновении «ФИЛЬМА» с кнопкой «←».
 *
 * VERNIER (#160 issuecomment-7361838059) сообщает на 320×640 DPR 1 шрифт
 * «32px Georgia» и зазор −4.53 px. Авторское правило в интегрированной голове
 * задаёт `.coverReelKicker { font: 500 .68rem var(--font-meta) }`, поэтому первым
 * делом измеряется, какой шрифт действительно применён: 32px Georgia — это
 * признак НЕприменённой таблицы стилей, а не состояния продукта.
 *
 * Продукт не меняется. Варианты C32 и minimal-no-type применяются только внутри
 * зонда как отдельные контексты, чтобы отделить эффект патча от состояния головы.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r64-kicker-"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

const facts = `(() => {
  const kicker = document.querySelector(".coverReelKicker");
  const nav = document.querySelector(".coverReelNav");
  const reel = document.querySelector(".coverReel");
  const head = document.querySelector(".coverReelHead");
  if (!kicker || !nav || !reel || !head) return { error: "cover reel head is absent" };
  const cs = getComputedStyle(kicker);
  const navRect = nav.getBoundingClientRect();
  const kickerRect = kicker.getBoundingClientRect();
  // Правая граница НАСТОЯЩЕГО текстового диапазона, а не коробки флекс-элемента.
  const walker = document.createTreeWalker(kicker, NodeFilter.SHOW_TEXT);
  let textRight = null, textContent = "";
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) textRight = Math.max(textRight ?? -Infinity, r.right);
    textContent += node.textContent;
  }
  const sheets = [...document.styleSheets].map((s) => { try { return s.cssRules.length; } catch { return -1; } });
  return {
    fontSize: cs.fontSize, fontFamily: cs.fontFamily.slice(0, 60), fontWeight: cs.fontWeight,
    letterSpacing: cs.letterSpacing, minWidth: cs.minWidth, overflowX: cs.overflowX,
    headGap: getComputedStyle(head).gap, kickerGap: cs.gap,
    spanWidth: kicker.querySelector("span") ? getComputedStyle(kicker.querySelector("span")).width : null,
    text: textContent.trim(),
    kickerBoxWidth: +kickerRect.width.toFixed(2), kickerScrollWidth: kicker.scrollWidth,
    kickerRight: +kickerRect.right.toFixed(2),
    textRight: textRight === null ? null : +textRight.toFixed(2),
    navLeft: +navRect.left.toFixed(2),
    clearanceBox: +(navRect.left - kickerRect.right).toFixed(2),
    clearanceText: textRight === null ? null : +(navRect.left - textRight).toFixed(2),
    reelClientWidth: reel.clientWidth, reelScrollWidth: reel.scrollWidth,
    styleSheetRuleCounts: sheets, loadedSheets: sheets.filter((n) => n > 0).length,
    viewport: innerWidth,
  };
})()`;

const variants = {
  integrated: "",
  c32Only: ".coverReelKicker{min-width:0;} .coverReel{grid-template-columns:minmax(0,1fr);}",
  minimalNoType: ".coverReelKicker{min-width:0;} .coverReel{grid-template-columns:minmax(0,1fr);} @media (max-width:420px){.coverReelKicker>span{width:1.1rem;} .coverReelHead{gap:.5rem;} .coverReelKicker{gap:.45rem;}}",
};

const report = { head: "ef7ed599a0f21151723fba1766902ed2c8ad10c5", productIdenticalTo: "9bd677f", baseUrl: base, viewport: "320x640", dpr: 1, rows: [] };
for (const [name, css] of Object.entries(variants)) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  if (css) { await page.addStyleTag({ content: css }); await page.waitForTimeout(400); }
  await page.locator(".coverReelHead").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const row = { variant: name, ...(await page.evaluate(facts)) };
  report.rows.push(row);
  console.log(`${name}: font=${row.fontSize} ${row.fontFamily} text="${row.text}" textRight=${row.textRight} navLeft=${row.navLeft} clearanceText=${row.clearanceText} clearanceBox=${row.clearanceBox} kickerBox=${row.kickerBoxWidth}/${row.kickerScrollWidth} sheets=${row.loadedSheets}`);
  await page.screenshot({ path: join(out, `320-${name}.png`) });
  await ctx.close();
}
await browser.close();
writeFileSync(join(out, "kicker-nav-clearance.json"), JSON.stringify(report, null, 2) + "\n");
console.log(`written: ${join(out, "kicker-nav-clearance.json")}`);
