// LUMEN e47e0341 — browser measurement of the article entry (focus order, reading map).
//
// Reproduces §27 of docs/61-AUDIT-EVIDENCE/lumen-audit-pr178.md.
// Needs a Chromium binary; in the sandbox it was obtained without the Playwright CDN:
//   mkdir -p /tmp/pw && cd /tmp/pw && npm install @sparticuz/chromium puppeteer-core
//   node -e 'import("/tmp/pw/node_modules/@sparticuz/chromium/build/lambdafs.js").then(m => m.inflate("/tmp/pw/node_modules/@sparticuz/chromium/bin/al2023.tar.br"))'
//   LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts BASE=http://127.0.0.1:3215 node lumen-entry-focus-order.mjs
// BASE must point at a running `next start` of the checkout under test. Read-only: opens pages, presses Tab, reads the DOM.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE ?? "http://127.0.0.1:3215";
const ROUTE = process.argv[2] ?? "/films/the-truman-show/article";
const VIEWPORTS = [
  { name: "phone 390x844", width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  { name: "desktop 1440x900", width: 1440, height: 900, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
];

const browser = await puppeteer.launch({ args: [...chromium.args, "--hide-scrollbars"], executablePath: await chromium.executablePath(), headless: true });
console.log("browser:", await browser.version());

for (const vp of VIEWPORTS) {
  const page = await browser.newPage();
  await page.setViewport(vp);
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + String(e).slice(0, 200)));
  page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200)); });
  const res = await page.goto(BASE + ROUTE, { waitUntil: "networkidle2", timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await new Promise(r => setTimeout(r, 1500));

  const data = await page.evaluate(() => {
    const SEL = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), iframe, video[controls], audio[controls]';
    const firstP = document.querySelector("p.articleParagraph");
    const firstPTop = Math.round(firstP.getBoundingClientRect().top + scrollY);
    const section = firstP.closest("section.articleSection");
    const sectionTop = Math.round(section.getBoundingClientRect().top + scrollY);
    const sectionEnd = Math.round(section.getBoundingClientRect().bottom + scrollY);
    const inClosedDetails = el => { for (let d = el.closest("details"); d; d = d.parentElement?.closest("details")) { if (!d.open && el !== d.querySelector(":scope > summary")) return true; } return false; };
    const visible = el => { const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility !== "visible") return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const name = el => (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") && document.getElementById(el.getAttribute("aria-labelledby"))?.textContent || el.getAttribute("alt") || el.textContent || el.getAttribute("title") || "").replace(/\s+/g, " ").trim();
    const region = el => {
      const h = el.closest("header"); if (h) return h.classList.contains("siteHeader") || h.className.includes("site") ? "site-header" : "header:" + h.className.split(" ")[0];
      const nav = el.closest("nav"); if (nav) return "nav:" + (nav.getAttribute("aria-label") || nav.className);
      if (el.closest(".articleHeaderLinks")) return "article-header-links";
      if (el.closest(".entryCard, .articleEntry, [class*=entry]")) return "entry:" + el.closest("[class*=entry]").className.split(" ")[0];
      if (el.closest("aside.diveEntry")) return "dive-entry";
      if (el.closest(".articleDuel")) return "duel";
      if (el.closest("details.articleSupport")) return "support-details";
      if (el.closest(".readingOutline")) return "reading-outline";
      if (el.closest("dialog")) return "dialog:" + el.closest("dialog").id;
      if (el.closest("main")) return "main:" + (el.closest("main").className || el.closest("main").id);
      return el.parentElement?.tagName.toLowerCase() ?? "?";
    };
    const all = [...document.querySelectorAll(SEL)];
    const stops = [];
    let ariaHiddenFocusable = 0, positiveTabindex = 0, hiddenButTabbable = 0;
    all.forEach((el, i) => {
      if (el.tabIndex > 0) positiveTabindex++;
      const hiddenByAria = !!el.closest('[aria-hidden="true"]');
      const inert = !!el.closest("[inert]");
      const closed = inClosedDetails(el) || !!el.closest("dialog:not([open])");
      const vis = visible(el);
      const ok = !el.disabled && !inert && !closed && vis;
      if (hiddenByAria && ok) ariaHiddenFocusable++;
      if (ok) { el.setAttribute("data-lumen-stop", String(stops.length)); stops.push(el); }
    });
    const pos = el => (el.compareDocumentPosition(firstP) & Node.DOCUMENT_POSITION_FOLLOWING) ? "before" : "after";
    const rows = stops.map((el, i) => {
      const r = el.getBoundingClientRect();
      const top = Math.round(r.top + scrollY);
      const ch = section.contains(el);
      return { i, tag: el.tagName.toLowerCase(), cls: (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || "").toString().split(" ").filter(Boolean).slice(0, 2).join("."), name: name(el).slice(0, 64), href: el.getAttribute("href"), top, inFirstViewport: top < innerHeight, region: region(el), rel: pos(el), chapter: ch, focusableByAria: el.getAttribute("tabindex") !== null || el.tagName === "A" || el.tagName === "BUTTON" || el.tagName === "SUMMARY" };
    });
    const heads = [...section.querySelectorAll("h1,h2,h3,h4,h5,h6")].map(h => `${h.tagName.toLowerCase()} «${h.textContent.replace(/\s+/g, " ").trim().slice(0, 44)}»`);
    const duel = section.querySelector(".articleDuel");
    const duelSides = [...section.querySelectorAll(".articleDuelSide")].map(s => ({ tag: s.tagName.toLowerCase(), display: getComputedStyle(s).display, h: Math.round(s.getBoundingClientRect().height), w: Math.round(s.getBoundingClientRect().width), top: Math.round(s.getBoundingClientRect().top + scrollY), heading: s.querySelector("h1,h2,h3,h4,h5,h6")?.tagName.toLowerCase() ?? null, focusables: s.querySelectorAll(SEL).length }));
    const dive = section.querySelector("aside.diveEntry");
    const diveBtn = dive?.querySelector("button, a[href]");
    const still = section.querySelector("figure.articleSceneStill");
    const p5 = section.querySelector("#truman-article-method-5");
    const top = el => el ? Math.round(el.getBoundingClientRect().top + scrollY) : null;
    const visibleText = document.body.innerText;
    const terms = ["дожд", "Кристоф", "создатель", "купол", "лодка", "море", "паром", "банка", "пиво", "Форсаж", "В разработке"];
    const bodyHits = Object.fromEntries(terms.map(t => [t, visibleText.split(t).length - 1]).filter(([, n]) => n > 0));
    const attrHits = [];
    for (const el of document.querySelectorAll("[alt],[aria-label],[title]")) {
      for (const a of ["alt", "aria-label", "title"]) { const v = el.getAttribute(a); if (v && terms.some(t => v.includes(t))) attrHits.push(`${el.tagName.toLowerCase()}[${a}]=${v.slice(0, 70)}`); }
    }
    return {
      viewport: `${innerWidth}x${innerHeight}`, overflowX: document.documentElement.scrollWidth - innerWidth, scrollWidth: document.documentElement.scrollWidth,
      firstParagraph: { id: firstP.id, top: firstPTop, text: firstP.textContent.trim().slice(0, 56) },
      sectionTop, sectionEnd, sectionIntroTop: top(section.querySelector(".sectionIntro")),
      stopsTotal: stops.length, beforeFirstP: rows.filter(r => r.rel === "before").length, inChapter: rows.filter(r => r.chapter).length,
      beforeFirstPInViewport: rows.filter(r => r.rel === "before" && r.inFirstViewport).length,
      ariaHiddenFocusable, positiveTabindex, bodyHits, attrHits,
      rowsBefore: rows.filter(r => r.rel === "before"),
      rowsChapter: rows.filter(r => r.chapter),
      heads, duelSides,
      dive: dive ? { top: top(dive), btnTop: top(diveBtn), btnName: diveBtn ? name(diveBtn) : null, heading: dive.querySelector("h1,h2,h3,h4,h5,h6")?.tagName.toLowerCase() ?? null } : null,
      stillTop: top(still), p5Top: top(p5),
    };
  });

  // Real Tab presses from the top of the document
  const nBefore = data.rowsBefore.length;
  const seq = [];
  await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
  for (let i = 0; i < nBefore + 2; i++) {
    await page.keyboard.press("Tab");
    seq.push(await page.evaluate(() => { const a = document.activeElement; return a?.getAttribute?.("data-lumen-stop") ?? (a ? "other:" + a.tagName.toLowerCase() : "none"); }));
  }
  const expected = data.rowsBefore.map(r => String(r.i));
  const actual = seq.slice(0, nBefore);
  const tabMatches = JSON.stringify(expected) === JSON.stringify(actual);

  // Reading outline: open with the keyboard, read its text, close with Escape, check focus return
  const outline = await page.evaluate(() => {
    const trig = [...document.querySelectorAll(".readingOutlineTrigger")].find(e => e.offsetParent !== null);
    if (!trig) return { present: false };
    trig.setAttribute("data-lumen-outline", "1");
    return { present: true, name: trig.getAttribute("aria-label") || trig.textContent.trim(), expanded: trig.getAttribute("aria-expanded"), controls: trig.getAttribute("aria-controls"), top: Math.round(trig.getBoundingClientRect().top + scrollY) };
  });
  let outlinePanel = null;
  if (outline.present) {
    await page.focus('[data-lumen-outline="1"]');
    await page.keyboard.press("Enter");
    await new Promise(r => setTimeout(r, 700));
    outlinePanel = await page.evaluate(() => {
      const trig = document.querySelector('[data-lumen-outline="1"]');
      const panel = trig.getAttribute("aria-controls") ? document.getElementById(trig.getAttribute("aria-controls")) : document.querySelector(".readingOutlinePanel, .readingOutline nav, .readingOutline [role=dialog]");
      const terms = ["дожд", "Кристоф", "создатель", "купол", "лодка", "море", "паром", "банка"];
      const text = panel ? panel.innerText : "";
      const focused = document.activeElement;
      return { expanded: trig.getAttribute("aria-expanded"), panelFound: !!panel, panelTag: panel?.tagName.toLowerCase(), panelRole: panel?.getAttribute("role"), panelLabel: panel?.getAttribute("aria-label"), textLen: text.length, items: panel ? [...panel.querySelectorAll("a,button,li")].length : 0, text: text.replace(/\s+/g, " ").slice(0, 900), termHits: Object.fromEntries(terms.map(t => [t, text.split(t).length - 1]).filter(([, n]) => n > 0)), focusInsidePanel: !!panel && panel.contains(focused), focusTag: focused?.tagName.toLowerCase(), focusName: (focused?.getAttribute?.("aria-label") || focused?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50) };
    });
    await page.keyboard.press("Escape");
    await new Promise(r => setTimeout(r, 500));
    outlinePanel.afterEscape = await page.evaluate(() => { const a = document.activeElement; const trig = document.querySelector('[data-lumen-outline="1"]'); return { focusBackOnTrigger: a === trig, expanded: trig.getAttribute("aria-expanded"), focusTag: a?.tagName.toLowerCase(), focusName: (a?.getAttribute?.("aria-label") || a?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50) }; });
  }

  console.log(`\n################ ${vp.name} — ${ROUTE}`);
  console.log(`overflowX ${data.overflowX} px (scrollWidth ${data.scrollWidth}); first story paragraph ${data.firstParagraph.id} at y=${data.firstParagraph.top}; section top ${data.sectionTop}; sectionIntro y=${data.sectionIntroTop}; section bottom ${data.sectionEnd}`);
  console.log(`tab stops: total ${data.stopsTotal}; before first story paragraph ${data.beforeFirstP} (in first viewport: ${data.beforeFirstPInViewport}); inside chapter 1: ${data.inChapter}; focusable inside aria-hidden: ${data.ariaHiddenFocusable}; positive tabindex: ${data.positiveTabindex}`);
  console.log(`real Tab presses reproduce the computed order for the first ${nBefore} stops: ${tabMatches}${tabMatches ? "" : ` — expected ${expected.join(",")} got ${actual.join(",")}`}`);
  console.log(`visible-text term hits at NONE: ${JSON.stringify(data.bodyHits)}; attribute hits: ${JSON.stringify(data.attrHits)}`);
  console.log("--- stops before the first story paragraph (DOM/tab order)");
  for (const r of data.rowsBefore) console.log(`  ${String(r.i).padStart(2)} y=${String(r.top).padStart(5)}${r.inFirstViewport ? " [1st viewport]" : "               "} ${r.tag}${r.cls ? "." + r.cls : ""} [${r.region}] «${r.name}»${r.href ? " → " + r.href : ""}`);
  console.log("--- stops inside chapter 1");
  for (const r of data.rowsChapter) console.log(`  ${String(r.i).padStart(2)} y=${String(r.top).padStart(5)} ${r.tag}${r.cls ? "." + r.cls : ""} [${r.region}] «${r.name}»${r.href ? " → " + r.href : ""}`);
  console.log(`--- heading outline of chapter 1: ${data.heads.join(" → ")}`);
  console.log(`--- duel sides: ${JSON.stringify(data.duelSides)}`);
  console.log(`--- DIVE entry: ${JSON.stringify(data.dive)}; Sirius still y=${data.stillTop}; paragraph -5 y=${data.p5Top}`);
  console.log(`--- reading outline trigger: ${JSON.stringify(outline)}`);
  if (outlinePanel) { const { text, ...rest } = outlinePanel; console.log(`--- outline panel: ${JSON.stringify(rest)}`); console.log(`    text: ${text}`); }
  console.log(`--- page errors: ${errors.length} ${JSON.stringify(errors.slice(0, 3))}`);
  await page.close();
}
await browser.close();
