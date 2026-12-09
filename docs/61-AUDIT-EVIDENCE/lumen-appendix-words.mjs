// LUMEN e47e0341 — where the late-chapter stems are printed at NONE and MINOR, by region of the page,
// in three states: appendix closed (what the reader sees on arrival), appendix opened, and every <details>
// inside the appendix opened as well. Stems are counted case-insensitively in the text nodes that are
// actually rendered (a text node inside a closed <details> or a display:none ancestor is not counted).
//
// Same prerequisites as lumen-entry-focus-order.mjs (Chromium from @sparticuz/chromium + puppeteer-core):
//   LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts BASE=http://127.0.0.1:3219 LABEL=W09 node lumen-appendix-words.mjs
// LEVELS=none,minor (default) · SNIPPETS=1 prints the sentence around every hit of the two MAJOR stems.
// Read-only: opens pages, opens the appendix and its details, reads the DOM.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE ?? "http://127.0.0.1:3219";
const LABEL = process.env.LABEL ?? "";
const LEVELS = (process.env.LEVELS ?? "none,minor").split(",");
const SNIPPETS = process.env.SNIPPETS === "1";
const STEMS = ["дожд", "марлон", "шторм", "лодк", "харбор", "паром", "пиво", "фиджи", "отц"];
const wait = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ args: [...chromium.args, "--hide-scrollbars"], executablePath: await chromium.executablePath(), headless: true });
console.log("browser:", await browser.version());

// Returns { stem: { region: count } } and, when asked, the text around each hit.
const scan = page => page.evaluate(({ STEMS, SNIPPETS }) => {
  const regionOf = el => {
    const id = e => (e && e.id) ? e.id : "?";
    const card = el.closest('[id^="evidence-"]'); if (card) return `card:${id(card)}`;
    const lenses = el.closest(".sceneLensDetails"); if (lenses) return el.closest("summary") ? `lenses-summary:${id(lenses)}` : `lenses-body:${id(lenses)}`;
    const row = el.closest('tr[id^="scene-"]'); if (row) {
      if (el.closest(".filmSceneName")) return `scene-name:${id(row)}`;
      if (el.closest(".filmSceneWithheldNote")) return `scene-note:${id(row)}`;
      if (el.closest(".filmSceneSupports")) return `scene-supports:${id(row)}`;
      return `scene-row:${id(row)}`;
    }
    if (el.closest("section.filmSceneTable")) return "scene-table";
    if (el.closest("#film-evidence-appendix")) return "appendix-other";
    const sec = el.closest("section.articleSection"); if (sec) return `article:${id(sec)}`;
    if (el.closest("aside.diveEntry")) return "dive";
    return "main-other";
  };
  const out = {}; const snippets = [];
  const walker = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (!p || p.closest("script,style,noscript,template")) continue;
    let hidden = false;
    for (let el = p; el; el = el.parentElement) {
      if (el.hasAttribute("hidden")) { hidden = true; break; }
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility !== "visible") { hidden = true; break; }
      if (el.tagName === "DETAILS" && !el.open) { const sum = el.querySelector(":scope > summary"); if (!sum || !sum.contains(p)) { hidden = true; break; } }
      if (el.tagName === "MAIN") break;
    }
    if (hidden) continue;
    const text = n.nodeValue;
    const lower = text.toLowerCase();
    for (const stem of STEMS) {
      let at = lower.indexOf(stem);
      while (at !== -1) {
        const region = regionOf(p);
        (out[stem] ??= {})[region] = (out[stem][region] ?? 0) + 1;
        if (SNIPPETS && (stem === "фиджи" || stem === "отц")) snippets.push(`${stem} · ${region} · «${text.replace(/\s+/g, " ").trim().slice(Math.max(0, at - 70), at + 110)}»`);
        at = lower.indexOf(stem, at + stem.length);
      }
    }
  }
  return { out, snippets };
}, { STEMS, SNIPPETS });

const fmt = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ") || "0";
const total = (o, stem) => Object.values(o[stem] ?? {}).reduce((a, b) => a + b, 0);

for (const level of LEVELS) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(BASE + `/films/the-truman-show${level === "none" ? "" : `?spoilers=${level}`}`, { waitUntil: "networkidle2", timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await wait(1200);

  const a = await scan(page);
  console.log(`\n[${LABEL}] ${level.toUpperCase()} · appendix closed: ${STEMS.map(s => `${s} ${total(a.out, s)}`).join(", ")}`);

  await page.evaluate(() => document.getElementById("film-evidence-appendix")?.querySelector(":scope > summary")?.click());
  await wait(600);
  const b = await scan(page);
  console.log(`[${LABEL}] ${level.toUpperCase()} · appendix open: ${STEMS.map(s => `${s} ${total(b.out, s)}`).join(", ")}`);
  for (const stem of STEMS) if (total(b.out, stem)) console.log(`    ${stem}: ${fmt(b.out[stem])}`);

  for (let pass = 0; pass < 6; pass++) {
    const opened = await page.evaluate(() => {
      const closed = [...document.querySelectorAll("#film-evidence-appendix details:not([open])")].filter(d => d.checkVisibility());
      for (const d of closed) d.querySelector(":scope > summary")?.click();
      return closed.length;
    });
    if (!opened) break;
    await wait(500);
  }
  const c = await scan(page);
  console.log(`[${LABEL}] ${level.toUpperCase()} · appendix and every details inside it open: ${STEMS.map(s => `${s} ${total(c.out, s)}`).join(", ")}`);
  for (const stem of STEMS) if (total(c.out, stem)) console.log(`    ${stem}: ${fmt(c.out[stem])}`);
  if (SNIPPETS) for (const s of c.snippets) console.log(`      ${s}`);
  await page.close();
}
await browser.close();
