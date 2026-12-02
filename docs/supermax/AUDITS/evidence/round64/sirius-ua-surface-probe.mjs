/**
 * R64 / W23 — структурная проверка заявления VERNIER о «palette race» в SIRIUS.
 *
 * Заявление: в Firefox элементы управления получают UA-фон `#222128`
 * (rgb(34,33,40), разброс 7 > 2) и гейт neutral-surface падает. Бинарника Firefox
 * в песочнице НЕТ, поэтому сам цвет в Firefox НЕ проверяется (NOT RUN).
 *
 * Проверяется другое, не зависящее от движка: существуют ли внутри <main> на
 * /dive элементы, у которых фон рисует UA, а не авторское правило. Если такие
 * есть, то ЛЮБОЙ движок с не-нейтральным UA ButtonFace/Field уронит гейт, и
 * guard нулевой специфичности закрывает причину, не ослабляя порог <= 2.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r64-sirius-"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
const page = await ctx.newPage();

// Reach /dive by the same soft navigation the audit uses: home -> article -> dive.
await page.goto(`${base}/`, { waitUntil: "load" });
await page.waitForTimeout(1800);
const article = await page.evaluate(() => {
  const a = document.querySelector('.coverReelLink[href^="/films/"]') ?? document.querySelector('a[href^="/films/"]');
  return a ? new URL(a.getAttribute("href"), location.origin).pathname : null;
});
if (!article) throw new Error("no article link on the homepage");
await page.goto(`${base}${article}`, { waitUntil: "load" });
await page.waitForTimeout(1500);
await page.locator(`.articleHeaderLinks a[href^="${article}/dive"]`).click();
await page.waitForURL(u => u.pathname === article + "/dive");
await page.locator("#investigation-title").waitFor({ state: "visible" });

const probe = `(() => {
  const main = document.querySelector("main");
  // Collect every author declaration that can paint a background, with the
  // selector that carries it, so UA-painted elements can be told apart.
  const authorBg = [];
  const collect = (sheet, href) => {
    let rules; try { rules = [...sheet.cssRules]; } catch { return; }
    for (const rule of rules) {
      // CSS nesting: read selectorText BEFORE recursing, otherwise plain style
      // rules that also expose cssRules are silently dropped.
      if (rule.selectorText && /background/.test(rule.style?.cssText ?? ""))
        authorBg.push({ href, selector: rule.selectorText, css: rule.style.cssText });
      if (rule.styleSheet) { collect(rule.styleSheet, href); continue; }
      if (rule.cssRules && rule.cssRules.length) collect({ cssRules: rule.cssRules }, href);
    }
  };
  for (const s of [...document.styleSheets]) collect(s, String(s.href ?? "inline").split("/").pop().slice(0, 26));
  const controls = [];
  for (const el of main.querySelectorAll("button, input, textarea, select")) {
    const css = getComputedStyle(el);
    const matches = authorBg.filter(r => { try { return el.matches(r.selector); } catch { return false; } });
    controls.push({
      kind: el.tagName.toLowerCase() + (el.getAttribute("type") ? "[type=" + el.getAttribute("type") + "]" : "")
        + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\\s+/)[0] : ""),
      computedBackground: css.backgroundColor,
      colorScheme: css.colorScheme,
      authorBackgroundRules: matches.map(r => ({ selector: r.selector.slice(0, 70), href: r.href })),
      uaPainted: matches.length === 0 && css.backgroundColor !== "rgba(0, 0, 0, 0)" && css.backgroundColor !== "transparent",
    });
  }
  return { route: location.pathname, controlCount: controls.length,
    uaPaintedCount: controls.filter(c => c.uaPainted).length, controls,
    authorBackgroundRuleCount: authorBg.length };
})()`;

const before = await page.evaluate(probe);
// Apply ONLY the proposed zero-specificity guard, exactly as the patch writes it.
await page.addStyleTag({ content: ":where(button, input, textarea, select){background-color:transparent;color:inherit;}" });
await page.waitForTimeout(300);
const after = await page.evaluate(probe);

const report = {
  head: "ef7ed599a0f21151723fba1766902ed2c8ad10c5", baseUrl: base, article,
  engine: "Chromium only — Firefox UA palette NOT RUN (no binary in sandbox)",
  patchBases: { "primitives.css": "b8da5ad2", "investigation.module.css": "81ac6e68" },
  thresholdUntouched: "max<=40 && max-min<=2 (reading-quality-audit.mjs:610)",
  before: { controlCount: before.controlCount, uaPaintedCount: before.uaPaintedCount, uaPainted: before.controls.filter(c => c.uaPainted) },
  after: { controlCount: after.controlCount, uaPaintedCount: after.uaPaintedCount, uaPainted: after.controls.filter(c => c.uaPainted) },
  allControls: before.controls,
};
console.log(`route=${before.route} controls=${before.controlCount}`);
console.log(`UA-painted BEFORE guard: ${before.uaPaintedCount} -> ${JSON.stringify(report.before.uaPainted)}`);
console.log(`UA-painted AFTER  guard: ${after.uaPaintedCount}`);
await browser.close();
writeFileSync(join(out, "sirius-ua-surface.json"), JSON.stringify(report, null, 2) + "\n");
console.log(`written: ${join(out, "sirius-ua-surface.json")}`);
