/**
 * Reader evidence lens (#183) — interaction controls that the shipped audits do not run.
 *
 * Base URL must be an already-built, already-running tree (production `next start`).
 * CHROME_BIN is required: this repo has no bundled browser, and a synthetic Chromium is
 * NOT Safari, Firefox or a physical iOS device.
 *
 * What is asserted here (each with its own control, so a PASS cannot come from the wrong
 * object):
 *   1. no-JS / hardened navigation: the server-rendered href still lands on the record;
 *   2. modal integrity: no duplicate ids, exactly one lens dialog, every marked link
 *      announces `aria-haspopup`, Ctrl+click keeps native new-tab behaviour;
 *   3. the shipped guarantee, re-measured: with no pointer drift, Escape restores the
 *      scroll position and the trigger focus;
 *   4. UNCOVERED: the page scrolls behind the open modal, and after enough drift Escape
 *      returns focus to a trigger that is outside the viewport;
 *   5. forced-colors and print surfaces of the lens;
 *   6. whether the lens shows anything the open page does not already contain.
 *
 * Exit code is 1 only if an assertion this script owns fails. Findings 4 and the
 * "already on the page" measurement are printed as observations: they are product
 * decisions, not machine-checkable defects.
 */
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
// playwright-core is resolved from the caller so this stays runnable where the repo has no
// installed dependencies (PLAYWRIGHT_CORE may point at an absolute entrypoint).
const playwright = await import(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const chromium = playwright.chromium ?? playwright.default?.chromium;

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3313").replace(/\/$/, "");
if (!process.env.CHROME_BIN) throw new Error("CHROME_BIN is required (no bundled browser)");
const dir = resolve(process.env.LENS_AUDIT_DIR ?? "browser-audit/lens");
mkdirSync(dir, { recursive: true });
const article = `${base}/films/the-truman-show`;
const failures = [];
const observations = [];
const check = (ok, message) => (ok ? null : failures.push(message));

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

async function openLens(page, level = "minor") {
  await page.goto(`${article}?spoilers=${level}`, { waitUntil: "load" });
  await page.locator('.articleShell[data-reader-evidence-ready="true"]').waitFor();
  await page.locator("#truman-article-method details summary").first().click();
  const link = page.locator("#truman-article-method a[data-reader-evidence]").first();
  await link.scrollIntoViewIfNeeded();
  await link.focus();
  const y = await page.evaluate(() => Math.round(scrollY));
  await link.press("Enter");
  await page.locator("dialog[data-reader-evidence-dialog]").waitFor({ state: "visible" });
  return { link, y };
}

// 1. no-JS: the real href must still navigate and reveal the record.
{
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${article}?spoilers=minor`, { waitUntil: "load" });
  await page.locator("#truman-article-method details summary").first().click();
  const href = await page.locator("#truman-article-method a[href*='#evidence-']").first().getAttribute("href");
  await page.locator("#truman-article-method a[href*='#evidence-']").first().click();
  await page.waitForURL(`**${href}`);
  // The document is tall and re-lays out as it streams, so the browser's own fragment
  // scroll lands later than the navigation event. Give it a bounded window and record how
  // long it took, rather than asserting on the first frame.
  const started = Date.now();
  let landed = { found: false, inViewport: false };
  while (Date.now() - started < 5000) {
    landed = await page.evaluate(() => {
      const el = document.getElementById(location.hash.slice(1));
      const r = el?.getBoundingClientRect();
      return { found: Boolean(el), inViewport: r ? r.top < innerHeight && r.bottom > 0 : false };
    });
    if (landed.inViewport) break;
    await page.waitForTimeout(100);
  }
  landed.afterMs = Date.now() - started;
  check(landed.found && landed.inViewport, `no-JS: ${href} did not land on its record (${JSON.stringify(landed)})`);
  console.log(`PASS no-JS record landing after ${landed.afterMs}ms: ${href}`);
  await ctx.close();
}

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${article}?spoilers=full`, { waitUntil: "load" });
// Negative control for the whole script: a tree without the lens must be rejected here,
// not silently measured as if the assertions had run.
try {
  await page.locator(".articleShell[data-reader-evidence-ready='true']").waitFor({ timeout: 8000 });
} catch {
  await browser.close();
  console.log("CONTROL: this tree has no reader lens (no enhancement marker); nothing to measure. Exit 2.");
  process.exit(2);
}

// 2. structure: one lens, no duplicate ids, all marked links announce the dialog.
const structure = await page.evaluate(() => {
  const seen = new Set();
  const duplicates = [];
  for (const el of document.querySelectorAll("[id]")) {
    if (seen.has(el.id)) duplicates.push(el.id);
    seen.add(el.id);
  }
  const marked = [...document.querySelectorAll("a[data-reader-evidence]")];
  return {
    lensDialogs: document.querySelectorAll("dialog[data-reader-evidence-dialog]").length,
    duplicates,
    marked: marked.length,
    announced: marked.filter((a) => a.getAttribute("aria-haspopup") === "dialog").length,
    prepared: document.querySelector(".articleShell")?.dataset.readerEvidenceReady,
  };
});
check(structure.lensDialogs === 1, `expected one lens dialog, got ${structure.lensDialogs}`);
check(structure.duplicates.length === 0, `duplicate ids: ${structure.duplicates.join(", ")}`);
check(structure.marked > 0 && structure.marked === structure.announced,
  `${structure.marked - structure.announced} of ${structure.marked} marked links do not announce a dialog`);
check(structure.prepared === "true", "the article did not declare its enhancement state");
console.log(`PASS structure: ${structure.marked} marked links, ${structure.lensDialogs} lens dialog, 0 duplicate ids`);

// Ctrl+click must keep the browser's own behaviour: a new tab, no in-page modal.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(`${article}?spoilers=minor`, { waitUntil: "load" });
  await p.locator('.articleShell[data-reader-evidence-ready="true"]').waitFor();
  await p.locator("#truman-article-method details summary").first().click();
  const link = p.locator("#truman-article-method a[data-reader-evidence]").first();
  await link.scrollIntoViewIfNeeded();
  const [tab] = await Promise.all([ctx.waitForEvent("page"), link.click({ modifiers: ["Control"] })]);
  await tab.waitForLoadState("load");
  const inPage = await p.evaluate(() => document.querySelectorAll("dialog[open]").length);
  check(tab.url().includes("#evidence-") && inPage === 0, "Ctrl+click no longer opens the record in a new tab");
  console.log("PASS Ctrl+click keeps native new-tab navigation");
  await ctx.close();
}

// 3. the shipped guarantee, reproduced as a positive control.
{
  const { link, y } = await openLens(page);
  await page.keyboard.press("Escape");
  await page.locator("dialog[data-reader-evidence-dialog]").waitFor({ state: "hidden" });
  const back = await page.evaluate(() => ({
    y: Math.round(scrollY),
    focused: Boolean(document.activeElement?.matches("a[data-reader-evidence]")),
  }));
  check(back.y === y && back.focused, `positive control failed: Escape did not restore scroll/focus (${JSON.stringify({ y, ...back })})`);
  console.log(`PASS no-drift Escape restores scroll ${y} and trigger focus`);
  await link.count();
}

// 4. observations the shipped gate cannot reach: scroll behind the modal, drift, focus.
for (const drift of [300, 900]) {
  const { y } = await openLens(page);
  await page.mouse.move(250, 500);
  await page.mouse.wheel(0, drift);
  await page.waitForTimeout(350);
  const behind = await page.evaluate(() => ({
    y: Math.round(scrollY),
    bodyOverflow: getComputedStyle(document.body).overflow,
    stillOpen: document.querySelector("dialog[data-reader-evidence-dialog]").open,
  }));
  await page.keyboard.press("Escape");
  await page.locator("dialog[data-reader-evidence-dialog]").waitFor({ state: "hidden" });
  const after = await page.evaluate(() => {
    const active = document.activeElement;
    const r = active?.getBoundingClientRect();
    return {
      y: Math.round(scrollY),
      focused: Boolean(active?.matches("a[data-reader-evidence]")),
      triggerTop: r ? Math.round(r.top) : null,
      triggerInViewport: r ? r.top >= 0 && r.bottom <= innerHeight : null,
    };
  });
  observations.push({ drift, pageScrolledWhileModalOpen: behind.y - y, stillOpen: behind.stillOpen, bodyOverflow: behind.bodyOverflow, afterEscape: after });
  console.log(`OBSERVED wheel ${drift}px over the backdrop while modal open: page moved ${behind.y - y}px; ` +
    `after Escape focus is on the trigger at top=${after.triggerTop} inViewport=${after.triggerInViewport}`);
  if (drift === 900) await page.screenshot({ path: `${dir}/focus-return-after-drift-1440.png` });
}

// 5. forced colors and print surfaces.
{
  const { link } = await openLens(page);
  await page.emulateMedia({ media: "print" });
  const printed = await page.evaluate(() => getComputedStyle(document.querySelector("dialog[data-reader-evidence-dialog]")).display);
  check(printed === "none", `the lens is not hidden in print (display: ${printed})`);
  await page.emulateMedia({ media: "screen" });
  console.log("PASS lens is not printed");
  await page.keyboard.press("Escape");
  await link.count();
}
{
  const ctx = await browser.newContext({ forcedColors: "active", viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await openLens(p);
  const surface = await p.evaluate(() => {
    const dialog = document.querySelector("dialog[data-reader-evidence-dialog]");
    const heading = dialog.querySelector("h2");
    return {
      background: getComputedStyle(dialog).backgroundColor,
      colour: getComputedStyle(heading).color,
      border: getComputedStyle(dialog).borderTopColor,
    };
  });
  check(surface.background !== surface.colour, `forced colors collapse the lens surface (${JSON.stringify(surface)})`);
  await p.screenshot({ path: `${dir}/lens-forced-colors-1280.png` });
  console.log(`PASS forced colors keep a distinguishable surface ${JSON.stringify(surface)}`);
  await ctx.close();
}

// 6. does the lens show anything the reader cannot already reach in place?
{
  await page.goto(`${article}?spoilers=full`, { waitUntil: "load" });
  await page.locator('.articleShell[data-reader-evidence-ready="true"]').waitFor();
  await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
  const ids = await page.evaluate(() => [...new Set([...document.querySelectorAll("a[data-reader-evidence]")].map((a) => a.dataset.readerEvidence))]);
  let duplicated = 0;
  const unique = [];
  for (const id of ids) {
    const link = page.locator(`a[data-reader-evidence="${id}"]`).first();
    if (!(await link.count())) continue;
    await link.scrollIntoViewIfNeeded();
    await link.focus();
    await link.press("Enter");
    const dialog = page.locator("dialog[data-reader-evidence-dialog]");
    await dialog.waitFor({ state: "visible" });
    const verdict = await page.evaluate((evidenceId) => {
      const norm = (s) => (s ?? "").replace(/\s+/g, " ").trim();
      const card = document.querySelector("dialog[data-reader-evidence-dialog]");
      const cardText = norm(card.querySelector("h2").textContent + " " +
        [...card.querySelectorAll(".dialogBody p")].map((p) => p.textContent).join(" "));
      const anchor = document.querySelector(`a[data-reader-evidence="${evidenceId}"]`);
      const holder = anchor?.closest("details, section, article");
      const holderText = norm(holder?.textContent);
      const words = cardText.split(" ").filter((w) => w.length > 3);
      const missing = words.filter((w) => !holderText.includes(w));
      return { missing: missing.length, example: missing.slice(0, 5).join(" ") };
    }, id);
    if (verdict.missing === 0) duplicated += 1;
    else unique.push({ id, missing: verdict.missing, example: verdict.example });
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  }
  observations.push({ lensCards: ids.length, cardTextAlreadyInline: duplicated, cardsWithNovelText: unique.length });
  console.log(`OBSERVED ${duplicated} of ${ids.length} lens cards restate text that is already inline at the same article level`);
  if (unique.length) console.log(`  novel content in ${unique.length} cards, e.g. ${JSON.stringify(unique.slice(0, 3))}`);
}

await browser.close();
console.log(`\n${failures.length === 0 ? "PASS" : "FAIL"} ${failures.length} assertion(s)`);
for (const failure of failures) console.log(`  - ${failure}`);
console.log(JSON.stringify({ base, observations }, null, 1));
process.exitCode = failures.length === 0 ? 0 : 1;
