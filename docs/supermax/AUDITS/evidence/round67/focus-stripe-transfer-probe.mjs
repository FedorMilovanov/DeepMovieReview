/**
 * R67 / W26 — два подхода к устранению каскада различаются риском для полосы фокуса.
 *
 * Патч OCTANT R64 скоупит селектор: класс `journalFilms` остаётся, поэтому
 * `.journalFilms:focus-visible h2::before` продолжает работать сам собой.
 * Подход GM-02 (РЕД.94) класс снимает — тогда полосу надо перенести, иначе
 * единственный видимый признак фокуса на лендмарке исчезает молча.
 * Здесь проверяются оба состояния и перенос, включая forced-colors.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r67-focus-"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const rows = [];
for (const forced of [false, true]) {
  for (const variant of ["head-as-is", "octant-scope", "gm02-class-removed", "gm02-class-removed+stripe"]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 800 }, deviceScaleFactor: 1, colorScheme: "dark", forcedColors: forced ? "active" : "none" });
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    if (variant === "octant-scope") await page.evaluate(() => {
      for (const s of [...document.styleSheets]) { let rs; try { rs = [...s.cssRules]; } catch { continue; }
        for (const q of rs) if (q.selectorText === ".journalFilms h2" && /font:/.test(q.style.cssText)) q.selectorText = ".journalFilms:not(.coverReelSection) h2"; }
    });
    if (variant.startsWith("gm02")) await page.evaluate(() => {
      document.querySelector("#films").classList.remove("journalFilms");
      for (const s of [...document.styleSheets]) { let rs; try { rs = [...s.cssRules]; } catch { continue; }
        for (let i = rs.length - 1; i >= 0; i--) if (rs[i].selectorText === ".journalFilms h2" && /font:/.test(rs[i].style.cssText)) s.deleteRule(i); }
    });
    if (variant === "gm02-class-removed+stripe") await page.addStyleTag({ content:
      ".coverReelSection:focus-visible .coverReelKicker::before{content:\"\";position:absolute;inset-block:.13em;inset-inline-start:-.6rem;border-inline-start:3px solid var(--focus-color);pointer-events:none;}"
      + "@media (forced-colors:active){.coverReelSection:focus-visible .coverReelKicker::before{border-color:Highlight;}}" });
    await page.addStyleTag({ content: ".coverReelKicker{max-width:none;white-space:nowrap;}" });
    await page.locator(".coverReelHead").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const films = document.querySelector("#films");
      films.focus();
      const k = document.querySelector(".coverReelKicker");
      const cs = getComputedStyle(k, "::before");
      return { hasJournalClass: films.classList.contains("journalFilms"), activeId: document.activeElement.id,
        matchesFocusVisible: films.matches(":focus-visible"),
        stripeContent: cs.content, stripeBorder: cs.borderInlineStartWidth + " " + cs.borderInlineStartStyle + " " + cs.borderInlineStartColor,
        stripePosition: cs.position, sectionOutline: getComputedStyle(films).outlineStyle };
    });
    const present = r.stripeContent !== "none" && r.stripeBorder.startsWith("3px solid");
    rows.push({ forcedColors: forced, variant, stripePresent: present, ...r });
    console.log(`forced=${String(forced).padEnd(5)} ${variant.padEnd(28)} stripe=${String(present).padEnd(5)} ${r.stripeBorder} focusVisible=${r.matchesFocusVisible} outline=${r.sectionOutline}`);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(out, "focus-stripe-transfer.json"), JSON.stringify({
  head: "655645188132e3c8c976fdfac1c79faba3e5642c", engine: "Chromium 153, DPR 1",
  note: "forced-colors is EMULATED, not a real OS setting; real proof stays with SEXTANT",
  finding: "scoping keeps the class and the stripe; removing the class silently drops the stripe unless it is transferred",
  rows }, null, 2) + "\n");
console.log(`written: ${join(out, "focus-stripe-transfer.json")}`);
