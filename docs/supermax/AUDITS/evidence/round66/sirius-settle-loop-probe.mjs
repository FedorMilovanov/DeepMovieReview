/**
 * R66 / W25 — что именно перестал видеть гейт палитры после перехода на «settle».
 *
 * Коммит `ee6015f` заменил однократное чтение окрашенных поверхностей циклом,
 * который ждёт совпадения двух соседних снимков (до 20 × 150 мс = 3 с) и судит
 * последний. Порог `max<=40 && max−min<=2` не изменён.
 *
 * Проверяется не порог, а область измерения: если не-нейтральная палитра видна
 * читателю заметное время, а затем сама исправляется, прежний гейт её ловил,
 * новый — нет. Задержка маршрутной таблицы воспроизводит ту самую гонку, ради
 * которой цикл вводился. Продукт не меняется.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r66-settle-"));
mkdirSync(out, { recursive: true });

// Both readers are copied verbatim from the two revisions of the audit.
const singleRead = `(() => {
  const main = document.querySelector("main"); const seen = [];
  for (const element of [main, ...main.querySelectorAll("*")]) {
    const css = getComputedStyle(element);
    if (css.backgroundColor === "rgba(0, 0, 0, 0)" || css.backgroundColor === "transparent") continue;
    const kind = element.tagName.toLowerCase() + (typeof element.className === "string" && element.className.trim() ? "." + element.className.trim().split(/\\s+/)[0] : "");
    const same = seen.find(i => i.background === css.backgroundColor && i.image === css.backgroundImage);
    if (same) { same.owners.add(kind); continue; }
    seen.push({ background: css.backgroundColor, image: css.backgroundImage, owners: new Set([kind]) });
  }
  return seen.map(i => ({ background: i.background, image: i.image, owners: [...i.owners] }));
})()`;

const settleRead = `(async () => {
  const snapshot = () => {
    const main = document.querySelector("main"); if (!main) return [];
    const seen = [];
    for (const element of [main, ...main.querySelectorAll("*")]) {
      const css = getComputedStyle(element);
      if (css.backgroundColor === "rgba(0, 0, 0, 0)" || css.backgroundColor === "transparent") continue;
      const kind = element.tagName.toLowerCase() + (typeof element.className === "string" && element.className.trim() ? "." + element.className.trim().split(/\\s+/)[0] : "");
      const same = seen.find(i => i.background === css.backgroundColor && i.image === css.backgroundImage);
      if (same) { same.owners.add(kind); continue; }
      seen.push({ background: css.backgroundColor, image: css.backgroundImage, owners: new Set([kind]) });
    }
    return seen;
  };
  const signature = list => list.map(i => i.background + "|" + i.image).sort().join(";");
  let settled = snapshot(); let iterations = 0; let agreed = false;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    iterations += 1;
    await new Promise(r => setTimeout(r, 150));
    const current = snapshot();
    if (signature(current) === signature(settled)) { settled = current; agreed = true; break; }
    settled = current;
  }
  return { surfaces: settled.map(i => ({ background: i.background, image: i.image, owners: [...i.owners] })), iterations, agreed };
})()`;

const judge = surfaces => {
  const bad = [];
  for (const s of surfaces) {
    const m = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(s.background);
    if (!m) { bad.push({ ...s, reason: "not opaque rgb" }); continue; }
    const ch = m.slice(1).map(Number);
    if (!(Math.max(...ch) <= 40 && Math.max(...ch) - Math.min(...ch) <= 2))
      bad.push({ background: s.background, owners: s.owners, max: Math.max(...ch), spread: Math.max(...ch) - Math.min(...ch) });
  }
  return bad;
};

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const rows = [];
// Model the race deterministically: the route-scoped module sheet is not applied
// for `delay` ms after the act is reachable, then arrives. Network interception
// cannot reproduce it here because the audit already waits for a styled heading.
for (const delay of [0, 600, 1500, 4000]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/films/the-truman-show`, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  await page.locator('.articleHeaderLinks a[href$="/dive"]').click();
  await page.waitForURL(u => u.pathname.endsWith("/dive"));
  await page.locator("#investigation-title").waitFor({ state: "visible" });
  await page.waitForTimeout(600);

  // Identify the sheet by href, not by index: the sheet list changes between
  // evaluations, so an index captured earlier can point at a different sheet.
  const sheetHref = await page.evaluate(() => {
    for (const s of [...document.styleSheets]) {
      try { if ([...s.cssRules].some(r => r.selectorText && /_engine/.test(r.selectorText))) {
        s.ownerNode.disabled = true; return s.href ?? "inline"; } } catch { /* cross-origin */ }
    }
    return null;
  });
  if (!sheetHref) { console.log("module sheet not found — scenario skipped"); await ctx.close(); continue; }
  const setDisabled = (href, flag) => page.evaluate(({ href, flag }) => {
    for (const s of [...document.styleSheets]) if ((s.href ?? "inline") === href) { s.ownerNode.disabled = flag; return true; }
    return false;
  }, { href, flag });

  const immediate = await page.evaluate(singleRead);
  const restore = delay === 0
    ? setDisabled(sheetHref, false)
    : new Promise(r => setTimeout(() => setDisabled(sheetHref, false).then(r), delay));
  const settled = await page.evaluate(settleRead);
  await restore;
  await page.waitForTimeout(200);
  const after = await page.evaluate(singleRead);

  rows.push({
    moduleSheetHiddenMs: delay,
    immediateGate: judge(immediate).length === 0 ? "PASS" : "FAIL",
    immediateOffenders: judge(immediate),
    settleGate: judge(settled.surfaces).length === 0 ? "PASS" : "FAIL",
    settleOffenders: judge(settled.surfaces),
    settleIterations: settled.iterations, settleAgreed: settled.agreed,
    settledWhileSheetStillHidden: delay > 0 && settled.iterations * 150 < delay,
    finalGate: judge(after).length === 0 ? "PASS" : "FAIL",
  });
  const r = rows.at(-1);
  console.log(`hidden ${String(delay).padStart(4)}ms: immediate=${r.immediateGate} settle=${r.settleGate} iterations=${r.settleIterations} agreed=${r.settleAgreed} settledWhileHidden=${r.settledWhileSheetStillHidden}`);
  if (r.immediateOffenders.length) console.log(`   unstyled offenders: ${JSON.stringify(r.immediateOffenders.map(o => o.background + " on " + (o.owners ?? []).slice(0,2).join(",")))}`);
  await ctx.close();
}
// Never-settling palette: the loop must not silently judge an arbitrary sample.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/films/the-truman-show`, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  await page.locator('.articleHeaderLinks a[href$="/dive"]').click();
  await page.waitForURL(u => u.pathname.endsWith("/dive"));
  await page.locator("#investigation-title").waitFor({ state: "visible" });
  await page.waitForTimeout(500);
  // A continuously interpolating background guarantees that no two adjacent
  // reads agree. A 90 ms timer aliased against the 150 ms beat and still settled,
  // so the never-settling path needs a genuinely continuous change.
  await page.addStyleTag({ content: `
    @keyframes r66drift { from { background-color: rgb(8, 8, 8); } to { background-color: rgb(38, 38, 38); } }
    main { animation: r66drift 1.2s linear infinite alternate !important; }
  ` });
  const settled = await page.evaluate(settleRead);
  const bad = judge(settled.surfaces);
  rows.push({
    scenario: "palette never settles (continuous 1.2 s background interpolation)",
    settleIterations: settled.iterations, settleAgreed: settled.agreed,
    settleGate: bad.length === 0 ? "PASS" : "FAIL", settleOffenders: bad,
    auditReportsStability: false,
    note: "the audit returns only the surface list; iterations/agreed are discarded, so a gave-up sample is indistinguishable from a settled one",
  });
  console.log(`never settles: iterations=${settled.iterations} agreed=${settled.agreed} gate=${bad.length === 0 ? "PASS" : "FAIL"} (audit discards both fields)`);
  await ctx.close();
}
await browser.close();
writeFileSync(join(out, "sirius-settle-loop.json"), JSON.stringify({
  candidateHead: "655645188132e3c8c976fdfac1c79faba3e5642c", commit: "ee6015f",
  threshold: "unchanged: max<=40 && max-min<=2", engine: "Chromium 153", baseUrl: base, rows,
}, null, 2) + "\n");
console.log(`written: ${join(out, "sirius-settle-loop.json")}`);
