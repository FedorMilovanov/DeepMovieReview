// LUMEN e47e0341 — what a reader sees at each spoiler level after a chapter is added in the middle
// (pilot head 4948c0b1, LOGOS W06): section table, gate, reading outline, the new chapter's reading map,
// chapter numbering (outline number vs visible eyebrow vs session labels), and two leak checks.
//
// Same prerequisites as lumen-entry-focus-order.mjs (Chromium from @sparticuz/chromium + puppeteer-core):
//   LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts BASE=http://127.0.0.1:3219 ROOT=/path/to/checkout node lumen-minor-chapter.mjs
// ROUTE overrides the page under test (default /films/the-truman-show/article; the unified reader page is /films/the-truman-show).
// BASE must point at a running `next start` of the checkout under test; ROOT is the same checkout on disk
// (the two session data files are read from it for the label comparison).
// Read-only: opens pages, opens the outline panel, reads the DOM, fetches the raw HTML.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3219";
const ROOT = process.env.ROOT ?? ".";
const ROUTE = process.env.ROUTE ?? "/films/the-truman-show/article";
const LEVELS = ["none", "minor", "major", "ending", "full"];
const wait = ms => new Promise(r => setTimeout(r, ms));
const short = (s, n = 60) => s.replace(/\s+/g, " ").trim().slice(0, n);

const browser = await puppeteer.launch({ args: [...chromium.args, "--hide-scrollbars"], executablePath: await chromium.executablePath(), headless: true });
console.log("browser:", await browser.version());

async function open(route, w, h) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e).slice(0, 200)));
  const res = await page.goto(BASE + route, { waitUntil: "networkidle2", timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await wait(1200);
  return { page, errors, status: res.status() };
}

const pageTable = () => {
  const SEL = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), iframe, video[controls], audio[controls]';
  const inClosedDetails = el => { for (let d = el.closest("details"); d; d = d.parentElement?.closest("details")) { if (!d.open && el !== d.querySelector(":scope > summary")) return true; } return false; };
  const visible = el => { const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility !== "visible") return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const stops = [...document.querySelectorAll(SEL)].filter(el => !el.disabled && !el.closest("[inert]") && !inClosedDetails(el) && !el.closest("dialog:not([open])") && visible(el));
  const sections = [...document.querySelectorAll("section.articleSection")].map(s => {
    const b = s.getBoundingClientRect();
    return { id: s.id, hidden: s.hasAttribute("hidden"), eyebrow: s.querySelector(".sectionIndex")?.textContent ?? "", heading: s.querySelector("h2")?.textContent ?? "", top: Math.round(b.top + scrollY), h: Math.round(b.height), visible: visible(s), text: s.innerText };
  });
  const gate = document.querySelector("section.articleReveal");
  const trigger = document.querySelector(".readingOutlineTrigger");
  return {
    pageHeight: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - innerWidth, tabStops: stops.length, sections,
    gate: gate ? { heading: gate.querySelector("h2")?.textContent ?? "", link: gate.querySelector("a")?.textContent ?? "", href: gate.querySelector("a")?.getAttribute("href") } : null,
    trigger: trigger ? (trigger.getAttribute("aria-label") || trigger.textContent) : null,
    duelLabels: [...document.querySelectorAll(".articleDuelLabel")].map(el => el.textContent.trim()),
    evidenceIds: [...document.querySelectorAll('[id^="evidence-"]')].map(el => el.id.slice("evidence-".length)),
  };
};
const openOutline = async page => {
  await page.click(".readingOutlineTrigger");
  await wait(400);
  return page.evaluate(() => {
    const panel = document.getElementById("reading-outline-panel");
    const items = [...panel.querySelectorAll("a")].map(a => ({ href: a.getAttribute("href"), number: a.querySelector("span")?.textContent ?? "", heading: a.querySelector("strong")?.textContent ?? a.textContent }));
    const staticNav = document.querySelector("nav.articleOutline:not(#reading-outline-panel)");
    const staticItems = staticNav ? [...staticNav.querySelectorAll("a")].map(a => ({ href: a.getAttribute("href"), number: a.querySelector("span")?.textContent ?? "", heading: a.querySelector("strong")?.textContent ?? a.textContent })) : [];
    return { hidden: panel.hasAttribute("hidden"), heading: panel.querySelector(".readingOutlineHeading")?.textContent ?? "", items, staticItems };
  });
};

// 1) one table per level, phone
const byLevel = {};
for (const level of LEVELS) {
  const { page, errors, status } = await open(level === "none" ? ROUTE : `${ROUTE}?spoilers=${level}`, 390, 844);
  const t = await page.evaluate(pageTable);
  const outline = await openOutline(page);
  byLevel[level] = { ...t, outline, errors, status };
  console.log(`\n[${level}] 390x844 status ${status}; sections ${t.sections.filter(s => s.visible).length}/${t.sections.length} visible; page ${t.pageHeight} px; overflowX ${t.overflowX}; tab stops ${t.tabStops}; page errors ${errors.length}`);
  for (const s of t.sections) console.log(`  ${s.visible ? "shown " : "hidden"} ${s.id.padEnd(26)} top ${String(s.top).padStart(6)} h ${String(s.h).padStart(6)}  «${s.eyebrow}»  «${short(s.heading, 52)}»`);
  console.log(`  gate: ${t.gate ? `«${t.gate.heading}» → «${t.gate.link}» ${t.gate.href}` : "none"}`);
  console.log(`  outline trigger: «${t.trigger}»; panel heading «${outline.heading}»; panel items: ${JSON.stringify(outline.items.map(i => `${i.number} ${short(i.heading, 34)} → ${i.href}`))}`);
  if (level === "full") for (const i of outline.items) console.log(`    outline item: ${i.number} «${short(i.heading, 60)}» → ${i.href}`);
  console.log(`  no-JS outline: ${JSON.stringify(outline.staticItems.map(i => `${i.number} ${short(i.heading, 34)}`))}`);
  console.log(`  duel labels: ${JSON.stringify(t.duelLabels)}`);
  await page.close();
}

// 2) chapter numbering at FULL: outline number vs the eyebrow the chapter header prints
{
  const full = byLevel.full;
  console.log("\n[numbering] FULL: outline number / visible eyebrow / heading");
  for (const s of full.sections) {
    const item = full.outline.items.find(i => i.href === `#${s.id}`);
    const num = item ? item.number : "?";
    const eye = (s.eyebrow.match(/^(\d+)/) || [])[1] ?? "?";
    console.log(`  ${s.id.padEnd(26)} outline ${num}  eyebrow ${eye}  ${eye === "?" ? "n/a (no number in the eyebrow)" : num === eye ? "ok" : "MISMATCH"}  «${short(s.heading, 44)}»`);
  }
}

// 3) session labels (data files) vs the chapter header the link lands on
for (const file of ["src/data/films/the-truman-show-session.ts", "src/data/films/the-truman-show-kitchen-session.ts"]) {
  const src = readFileSync(`${ROOT}/${file}`, "utf8");
  const re = /articleAnchor: "(truman-article-[a-z]+)",\s*\n\s*articleAnchorLabel: "Глава (\d+) · ([^"]+)"/g;
  console.log(`\n[session labels] ${file}`);
  for (const m of src.matchAll(re)) {
    const s = byLevel.full.sections.find(x => x.id === m[1]);
    const eye = s ? (s.eyebrow.match(/^(\d+)/) || [])[1] : "?";
    const item = byLevel.full.outline.items.find(i => i.href === `#${m[1]}`);
    console.log(`  label «Глава ${m[2]} · ${short(m[3], 40)}» → #${m[1]}: header «${s ? s.eyebrow : "?"}», outline ${item ? item.number : "?"}  ${eye === m[2] ? "ok" : "MISMATCH"}`);
  }
}

// 4) the new chapter's reading map at MINOR, phone
{
  const { page } = await open(`${ROUTE}?spoilers=minor`, 390, 844);
  const r = await page.evaluate(() => {
    const section = document.getElementById("truman-article-gesture");
    if (!section) return null;
    const sr = section.getBoundingClientRect();
    const kind = el => {
      const c = (el.className || "").toString();
      if (el.tagName === "H2") return "h2";
      if (el.tagName === "H3") return "h3";
      if (el.tagName === "H4") return "h4";
      if (c.includes("sectionIntro")) return "intro";
      if (c.includes("articleParagraph")) return "story";
      if (c.includes("claimLedger")) return "ledger";
      if (el.tagName === "DETAILS") return el.className.includes("articleSupport") ? "support" : "details";
      if (el.tagName === "FIGURE") return "figure";
      if (el.tagName === "ASIDE") return "dive";
      if (c.includes("articleDuelLabel")) return "duel-label";
      if (c.includes("articlePerspectiveHint")) return "duel-hint";
      if (c.includes("articleDuelQuestion")) return "duel-question";
      if (c.includes("articleDuelSide")) return "duel-side";
      if (c.includes("articleDuelOpen")) return "duel-open";
      return null;
    };
    const blocks = [...section.querySelectorAll("h2,h3,h4,p,details,figure,aside,section.articleDuelSide")].filter(el => kind(el)).map(el => { const b = el.getBoundingClientRect(); return { kind: kind(el), top: Math.round(b.top + scrollY), h: Math.round(b.height), text: el.innerText.replace(/\s+/g, " ").trim() }; });
    const sum = k => blocks.filter(b => b.kind === k).reduce((n, b) => n + b.h, 0);
    const ledger = [...section.querySelectorAll(".claimLedger")].map(el => ({ top: Math.round(el.getBoundingClientRect().top + scrollY), h: Math.round(el.getBoundingClientRect().height), text: el.innerText.replace(/\s+/g, " ").trim() }));
    const storyWords = [...section.querySelectorAll("p.articleParagraph")].reduce((n, p) => n + p.innerText.trim().split(/\s+/).length, 0);
    const duel = section.querySelector(".articleDuel");
    const sides = duel ? [...duel.querySelectorAll("section.articleDuelSide")].map(el => { const b = el.getBoundingClientRect(); return { display: getComputedStyle(el).display, h: Math.round(b.height), w: Math.round(b.width), top: Math.round(b.top + scrollY), heading: el.querySelector("h3,h4,h5")?.tagName.toLowerCase() ?? null, focusables: el.querySelectorAll('a[href],button,summary,[tabindex]:not([tabindex="-1"])').length }; }) : [];
    const prev = section.previousElementSibling;
    const dive = document.querySelector("aside.diveEntry");
    return { top: Math.round(sr.top + scrollY), total: Math.round(sr.height), storyWords, sums: { story: sum("story"), intro: sum("intro"), ledger: sum("ledger"), support: sum("support"), figure: sum("figure"), duel: sum("duel-label") + sum("duel-hint") + sum("duel-question") + sum("duel-side") + sum("duel-open") }, ledger, blocks, sides,
      prev: prev ? { id: prev.id, bottom: Math.round(prev.getBoundingClientRect().bottom + scrollY) } : null,
      diveBottom: dive ? Math.round(dive.getBoundingClientRect().bottom + scrollY) : null };
  });
  console.log(`\n[gesture] MINOR 390x844: ${r ? `top ${r.top}, height ${r.total} px, story words ${r.storyWords}; previous section ${r.prev?.id} ends at ${r.prev?.bottom}; DIVE entry ends at ${r.diveBottom}` : "section not found"}`);
  if (r) {
    console.log(`  height by kind (px): ${JSON.stringify(r.sums)} → story ${(100 * r.sums.story / r.total).toFixed(1)}% of the chapter`);
    for (const [i, l] of r.ledger.entries()) console.log(`  ledger ${i + 1}: y=${l.top} h=${l.h} «${l.text}»`);
    console.log(`  duel sides: ${JSON.stringify(r.sides)}`);
    for (const b of r.blocks) console.log(`    y=${String(b.top).padStart(5)} h=${String(b.h).padStart(4)} ${b.kind.padEnd(12)} «${short(b.text, 96)}»`);
  }
  await page.close();
}

// 5) leak check by the product's own vocabulary: a word that occurs only in chapters above a level
//    must not be rendered at that level. Rendered text is walked node by node (a detached clone would
//    fall back to textContent and count closed <details> and hidden nodes as visible).
{
  const levelOf = {};
  for (const level of LEVELS) for (const s of byLevel[level].sections) if (s.visible && !(s.id in levelOf)) levelOf[s.id] = level;
  const words = text => (text.toLowerCase().match(/[а-яёa-z]{4,}/g) ?? []);
  const full = byLevel.full.sections;
  const fmt = (o, cap = 24) => { const e = Object.entries(o).sort((a, b) => b[1] - a[1]); return `${JSON.stringify(Object.fromEntries(e.slice(0, cap)))}${e.length > cap ? ` …(+${e.length - cap} more)` : ""}`; };
  for (const [level, idx] of [["none", 0], ["minor", 1]]) {
    const allowed = new Set(); const forbidden = new Set();
    for (const s of full) { const w = new Set(words(s.text)); if (LEVELS.indexOf(levelOf[s.id]) <= idx) w.forEach(x => allowed.add(x)); else w.forEach(x => forbidden.add(x)); }
    for (const x of allowed) forbidden.delete(x);
    const { page } = await open(level === "none" ? ROUTE : `${ROUTE}?spoilers=minor`, 390, 844);
    await openOutline(page);
    const hits = await page.evaluate(forbiddenList => {
      const forbidden = new Set(forbiddenList);
      const count = (text, into) => { for (const w of text.toLowerCase().match(/[а-яёa-z]{4,}/g) ?? []) if (forbidden.has(w)) into[w] = (into[w] ?? 0) + 1; };
      const rendered = root => {
        const out = [];
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          const p = n.parentElement;
          if (!p || p.closest("script,style,noscript,template")) continue;
          let hidden = false;
          for (let el = p; el; el = el.parentElement) {
            if (el.hasAttribute("hidden")) { hidden = true; break; }
            const cs = getComputedStyle(el);
            if (cs.display === "none" || cs.visibility !== "visible") { hidden = true; break; }
            if (el.tagName === "DETAILS" && !el.open) { const sum = el.querySelector(":scope > summary"); if (!sum || !sum.contains(p)) { hidden = true; break; } }
            if (el === root) break;
          }
          if (!hidden) out.push(n.nodeValue);
        }
        return out.join(" ");
      };
      const main = document.querySelector("main");
      const gate = document.querySelector("section.articleReveal");
      const mainCount = {}; count(rendered(main), mainCount);
      const inSections = {}; for (const s of document.querySelectorAll("section.articleSection")) count(rendered(s), inSections);
      const inGate = {}; if (gate) count(rendered(gate), inGate);
      const other = { ...mainCount }; for (const o of [inSections, inGate]) for (const [k, v] of Object.entries(o)) { other[k] = (other[k] ?? 0) - v; if (other[k] <= 0) delete other[k]; }
      const closed = {}; for (const d of main.querySelectorAll("details:not([open])")) count(d.textContent, closed);
      const attrs = {}; for (const el of document.querySelectorAll("[alt],[aria-label],[title]")) for (const a of ["alt", "aria-label", "title"]) { const v = el.getAttribute(a); if (v) count(v, attrs); }
      const evidenceIds = [...document.querySelectorAll('[id^="evidence-"]')].map(el => el.id);
      return { inSections, inGate, other, closed, attrs, evidenceIds };
    }, [...forbidden]);
    console.log(`\n[leak] ${level}: ${forbidden.size} words occur only in chapters above ${level}; evidence cards in the DOM: ${hits.evidenceIds.length}`);
    console.log(`  inside the visible chapters: ${fmt(hits.inSections)}`);
    console.log(`  inside the gate: ${fmt(hits.inGate)}`);
    console.log(`  elsewhere in <main> (header, outline, open details): ${fmt(hits.other)}`);
    console.log(`  inside closed <details> (textContent): ${fmt(hits.closed)}`);
    console.log(`  in alt/aria-label/title: ${fmt(hits.attrs)}`);
    await page.close();
  }
}

// 7) evidence cards in the DOM at each level vs the level declared for the record in the data file
{
  const src = readFileSync(`${ROOT}/src/data/films/the-truman-show.ts`, "utf8");
  const declared = {};
  const re = /id: "(truman-ev-[a-z0-9-]+)",([\s\S]*?)spoilerLevel: "(NONE|MINOR|MAJOR|ENDING|FULL)"/g;
  for (const m of src.matchAll(re)) if (!/id: "truman-ev-/.test(m[2])) declared[m[1]] = m[3].toLowerCase();
  console.log(`\n[evidence] ${Object.keys(declared).length} records with a declared level in the data file: ${JSON.stringify(Object.fromEntries(LEVELS.map(l => [l, Object.values(declared).filter(v => v === l).length])))}`);
  for (const level of LEVELS) {
    const ids = byLevel[level].evidenceIds;
    const above = ids.filter(id => declared[id] && LEVELS.indexOf(declared[id]) > LEVELS.indexOf(level));
    const undeclared = ids.filter(id => !declared[id]);
    const expected = Object.keys(declared).filter(id => LEVELS.indexOf(declared[id]) <= LEVELS.indexOf(level));
    const missing = expected.filter(id => !ids.includes(id));
    console.log(`  ${level.padEnd(6)} cards in the DOM ${String(ids.length).padStart(3)}; declared above this level: ${JSON.stringify(above)}; undeclared: ${JSON.stringify(undeclared)}; declared at or below but absent: ${JSON.stringify(missing)}`);
  }
}

// 8) the appendix before and after it is opened, and the scene-index words in the served HTML
for (const level of ["none", "minor"]) {
  const url = level === "none" ? ROUTE : `${ROUTE}?spoilers=minor`;
  const html = await (await fetch(BASE + url, { headers: { "accept-encoding": "identity" } })).text();
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join("\n");
  const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  const count = (s, w) => s.split(w).length - 1;
  const words = ["дожд", "Марлон", "шторм", "лодк", "Харбор", "паром", "пиво", "Фиджи", "отц"];
  const { page } = await open(url, 390, 844);
  const r = await page.evaluate(async () => {
    const app = document.getElementById("film-evidence-appendix");
    if (!app) return { found: false };
    const summary = app.tagName === "DETAILS" ? app.querySelector(":scope > summary") : null;
    const table = document.querySelector("section.filmSceneTable");
    const openBefore = app.tagName === "DETAILS" ? app.open : null;
    const rowsBefore = [...document.querySelectorAll("tr[id^='scene-']")].map(tr => { const n = tr.querySelector("span.filmSceneName"); return `${n.textContent.trim()}${n.checkVisibility() ? "" : " (not visible)"}`; });
    const renderedBefore = ["паром", "пиво", "Фиджи", "отц"].map(w => `${w} ${document.querySelector("main").innerText.split(w).length - 1}`).join(", ");
    if (summary) summary.click();
    await new Promise(res => setTimeout(res, 500));
    const shown = el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    return {
      found: true, tag: app.tagName.toLowerCase(), openBefore, summary: summary ? summary.textContent.replace(/\s+/g, " ").trim() : null,
      tableInsideAppendix: !!(table && app.contains(table)), tableHeading: table?.querySelector("h2")?.textContent ?? null,
      rowsBefore, renderedBefore,
      sceneNames: [...app.querySelectorAll("span.filmSceneName")].filter(shown).map(el => el.textContent.trim()),
      cards: [...app.querySelectorAll('[id^="evidence-"]')].filter(shown).map(el => `${el.id.slice("evidence-".length)} «${(el.querySelector("h3,h4,strong")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 48)}»`),
    };
  });
  console.log(`\n[appendix] ${level}: ${html.length} characters; word counts body/RSC: ${words.map(w => `${w} ${count(body, w)}/${count(scripts, w)}`).join("; ")}`);
  console.log(`  ${r.found ? `${r.tag}, open before=${r.openBefore}, «${r.summary}»; scene table inside the appendix: ${r.tableInsideAppendix} («${r.tableHeading}»)` : "not found"}`);
  if (r.found) {
    console.log(`  before opening: rows ${JSON.stringify(r.rowsBefore)}; in the rendered text of <main>: ${r.renderedBefore}`);
    console.log(`  after opening: scene names shown: ${JSON.stringify(r.sceneNames)}; cards shown: ${JSON.stringify(r.cards)}`);
  }
  await page.close();
}

// 6) raw HTML: is a hidden chapter in the response body?
for (const [level, phrases] of [
  ["none", ["Мир, который поворачивается к камере", "Kaiser Chicken", "Вот это пиво", "Когда привычный мир начинает противоречить себе"]],
  ["minor", ["Мечта, страх и люди, которым веришь", "Дверь, море и поклон", "Кто виноват и в чём", "Вопрос остаётся"]],
]) {
  const html = await (await fetch(BASE + (level === "none" ? ROUTE : `${ROUTE}?spoilers=${level}`))).text();
  console.log(`\n[html] ${level}: ${html.length} characters (JavaScript string length; UTF-8 bytes are more, Cyrillic is two bytes per character); ` + phrases.map(p => `«${short(p, 34)}» ×${html.split(p).length - 1}`).join("; "));
}

await browser.close();
