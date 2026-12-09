// Where does a client-side navigation land? Real mouse clicks; fresh context per run.
// usage: node nav-landing-matrix.mjs BASE_URL [runs] [only=id1,id2]
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = (process.argv[2] ?? "http://127.0.0.1:3215").replace(/\/$/, "");
const runs = Number(process.argv[3] ?? 5);
const only = process.argv[4] ? new Set(process.argv[4].split(",")) : null;
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const article = "/films/the-truman-show?spoilers=full";
const scenarios = [
  { id: "dive-return-1280", width: 1280, height: 800, source: "dive", selector: 'a[href^="/films/the-truman-show"]', expect: "top" },
  { id: "films-row-1920", width: 1920, height: 1080, source: "/films", selector: 'a[href="/films/the-truman-show"]', expect: "top" },
  { id: "brand-home-1280", width: 1280, height: 800, source: article, selector: "a.brand", expect: "top" },
  { id: "about-1280", width: 1280, height: 800, source: "/", selector: 'a[href="/methodology"]', expect: "top" },
  { id: "brand-home-from-300", width: 1280, height: 800, source: article, sourceY: 300, selector: "a.brand", expect: "top" },
  { id: "about-from-300", width: 1280, height: 800, source: "/", sourceY: 300, selector: 'a[href="/methodology"]', expect: "top" },
  { id: "films-row-from-700", width: 1280, height: 800, source: "/films", sourceY: 700, selector: 'a[href="/films/the-truman-show"]', expect: "top" },
  { id: "dive-entry-200", width: 1280, height: 800, source: article, sourceY: 200, selector: 'a[href*="/dive"]', expect: "top" },
];
const hashCheck = { id: "hash-in-article", width: 1280, height: 800, source: article, selector: "body", hash: "#truman-article-verdict" };

async function run(scenario, attribute) {
  const context = await browser.newContext({ viewport: { width: scenario.width, height: scenario.height } });
  await context.addInitScript(attributeValue => {
    if (attributeValue) {
      const apply = () => { if (document.documentElement) document.documentElement.dataset.scrollBehavior = "smooth"; };
      apply();
      document.addEventListener("DOMContentLoaded", apply);
    }
    const log = (window.__scrolls = []);
    const wrap = (owner, name, label) => {
      const original = owner[name];
      if (typeof original !== "function") return;
      owner[name] = function (...args) {
        const before = Math.round(window.scrollY);
        const result = original.apply(this, args);
        log.push(`${Math.round(performance.now())}ms ${label}(${this === window ? "window" : (this.id || this.tagName || "?")}) ${before}->${Math.round(window.scrollY)}`);
        return result;
      };
    };
    wrap(Element.prototype, "scrollIntoView", "scrollIntoView");
    wrap(window, "scrollTo", "window.scrollTo");
    window.__docId = Math.random().toString(36).slice(2, 8);
  }, attribute);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  if (scenario.source === "dive") {
    await page.goto(`${base}${article}`, { waitUntil: "networkidle" });
    await page.locator('a[href*="/dive"]').first().click();
    await page.waitForURL(url => url.pathname.includes("/dive"));
    await page.waitForTimeout(1800);
  } else {
    await page.goto(`${base}${scenario.source}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
  }
  if (scenario.sourceY) {
    await page.evaluate(y => window.scrollTo({ top: y, behavior: "instant" }), scenario.sourceY);
    await page.waitForTimeout(500);
  }
  const info = await page.locator(scenario.selector).first().evaluate(el => {
    const rect = el.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, left: rect.left, width: rect.width, href: el.getAttribute("href"), text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) };
  });
  const sourceY = await page.evaluate(() => Math.round(window.scrollY));
  const docId = await page.evaluate(() => window.__docId);
  const visible = Math.min(info.bottom, scenario.height) - Math.max(info.top, 0);
  if (visible < 12) { await context.close(); return { id: scenario.id, skipped: `link not on screen at y ${sourceY} (visible ${Math.round(visible)} px)` }; }
  const point = { x: Math.round(info.left + Math.min(info.width / 2, 200)), y: Math.round(Math.max(info.top + 6, 4)) };
  const hit = await page.evaluate(({ x, y, selector }) => {
    const el = document.elementFromPoint(x, y);
    return Boolean(el && el.closest(selector));
  }, { ...point, selector: scenario.selector });
  if (scenario.hash) {
    const result = await page.evaluate(async href => {
      const link = document.createElement("a");
      link.href = href; link.textContent = "probe"; link.style.cssText = "position:fixed;top:40px;left:40px;z-index:99999;background:#000;color:#fff;padding:6px";
      document.body.appendChild(link);
      link.click(); link.remove();
      const samples = [];
      for (let index = 0; index < 35; index += 1) { samples.push(Math.round(window.scrollY)); await new Promise(resolve => setTimeout(resolve, 100)); }
      return { samples, final: Math.round(window.scrollY), max: Math.round(document.documentElement.scrollHeight - innerHeight) };
    }, scenario.hash);
    await context.close();
    const moving = result.samples.filter(value => value > 0 && value < result.final).length;
    return { id: scenario.id, attribute, link: info, sourceY, final: result.final, max: result.max, smoothSamples: moving, samples: result.samples.filter((_, index) => index % 3 === 0).join(" ") };
  }
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(150);
  const samples = [];
  for (let index = 0; index < 36; index += 1) { samples.push(await page.evaluate(() => Math.round(window.scrollY))); await page.waitForTimeout(100); }
  const final = await page.evaluate(sourceDocId => {
    const center = document.elementFromPoint(Math.round(innerWidth / 2), Math.round(innerHeight / 2));
    const section = center?.closest("section, article, details");
    const heading = section?.querySelector("h1, h2, h3, summary");
    return {
      url: location.pathname + location.search + location.hash, y: Math.round(window.scrollY),
      max: Math.round(document.documentElement.scrollHeight - innerHeight), clientSide: window.__docId === sourceDocId,
      attribute: document.documentElement.dataset.scrollBehavior ?? null,
      at: heading ? (heading.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60) : null,
      calls: (window.__scrolls ?? []).filter(line => line.includes("scrollIntoView") || line.includes("scrollTo")).slice(-6),
    };
  }, docId);
  await context.close();
  const verdict = final.y >= final.max - 2 ? "BOTTOM" : final.y <= 2 ? "TOP" : "elsewhere";
  return { id: scenario.id, attribute, link: `${info.text} (${info.href})`, hit, sourceY, url: final.url, final: final.y, max: final.max, verdict, expected: scenario.expect, clientSide: final.clientSide, attributeOnPage: final.attribute, at: final.at, calls: final.calls.join(" ; "), samples: samples.filter((_, index) => index % 4 === 0).join(" "), errors: errors.length };
}

for (const attribute of [false, true]) {
  for (const scenario of scenarios) {
    if (only && !only.has(scenario.id)) continue;
    const count = attribute ? Math.min(3, runs) : runs;
    for (let index = 1; index <= count; index += 1) {
      const result = await run(scenario, attribute);
      if (result.skipped) { console.log(`${scenario.id} [${attribute ? "attr" : "base"}] run ${index}: SKIPPED ${result.skipped}`); break; }
      console.log(`${result.id} [${result.attribute ? "attr" : "base"}] run ${index}: ${result.sourceY} -> ${result.url} y ${result.final}/${result.max} ${result.verdict} (expected ${result.expected}) clientSide=${result.clientSide} hit=${result.hit} attrOnPage=${result.attributeOnPage} errors=${result.errors} | at: ${result.at} | calls: ${result.calls} | samples: ${result.samples}`);
    }
  }
}
if (!only || only.has(hashCheck.id)) {
  for (const attribute of [false, true]) {
    const result = await run(hashCheck, attribute);
    console.log(`${result.id} [${attribute ? "attr" : "base"}]: ${result.link} ${result.sourceY} -> y ${result.final}/${result.max}; samples with intermediate positions: ${result.smoothSamples}; samples: ${result.samples}`);
  }
}
await browser.close();
