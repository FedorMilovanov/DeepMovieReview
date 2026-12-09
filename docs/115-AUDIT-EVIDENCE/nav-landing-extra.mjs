// Two more entries: article -> dive (the "Начать погружение" button) and 404 -> /films.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(pathToFileURL("/tmp/wt-main/package.json").href);
const { chromium } = require("playwright-core");
const base = (process.argv[2] ?? "http://127.0.0.1:3215").replace(/\/$/, "");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const article = "/films/the-truman-show?spoilers=full";
const scenarios = [
  { id: "dive-entry-1280", source: article, sourceY: 600, selector: 'a.buttonPrimary[href*="/dive"]' },
  { id: "notfound-films-1280", source: "/films/the-truman-show/study/duel-kitchen?spoilers=full", sourceY: 0, selector: 'a[href="/films"]' },
];
for (const attribute of [false, true]) {
  for (const scenario of scenarios) {
    for (let index = 1; index <= 3; index += 1) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await context.addInitScript(attributeValue => {
        if (attributeValue) {
          const apply = () => { if (document.documentElement) document.documentElement.dataset.scrollBehavior = "smooth"; };
          apply(); document.addEventListener("DOMContentLoaded", apply);
        }
        const log = (window.__scrolls = []);
        const wrap = (owner, name, label) => {
          const original = owner[name];
          if (typeof original !== "function") return;
          owner[name] = function (...args) {
            const before = Math.round(window.scrollY);
            const result = original.apply(this, args);
            log.push(`${label}(${this === window ? "window" : (this.id || this.tagName || "?")}) ${before}->${Math.round(window.scrollY)}`);
            return result;
          };
        };
        wrap(Element.prototype, "scrollIntoView", "scrollIntoView");
        window.__docId = Math.random().toString(36).slice(2, 8);
      }, attribute);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const response = await page.goto(`${base}${scenario.source}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      if (scenario.sourceY) { await page.evaluate(y => window.scrollTo({ top: y, behavior: "instant" }), scenario.sourceY); await page.waitForTimeout(500); }
      const info = await page.locator(scenario.selector).first().evaluate(el => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, width: r.width, href: el.getAttribute("href"), text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) }; });
      const sourceY = await page.evaluate(() => Math.round(window.scrollY));
      const docId = await page.evaluate(() => window.__docId);
      const visible = Math.min(info.bottom, 800) - Math.max(info.top, 0);
      if (visible < 12) { console.log(`${scenario.id} [${attribute ? "attr" : "base"}] run ${index}: SKIPPED (visible ${Math.round(visible)} px at y ${sourceY}; link ${JSON.stringify(info)})`); await context.close(); break; }
      await page.mouse.click(Math.round(info.left + Math.min(info.width / 2, 200)), Math.round(Math.max(info.top + 6, 4)));
      await page.waitForTimeout(3800);
      const final = await page.evaluate(sourceDocId => ({
        url: location.pathname + location.search + location.hash, y: Math.round(window.scrollY), max: Math.round(document.documentElement.scrollHeight - innerHeight),
        clientSide: window.__docId === sourceDocId, calls: (window.__scrolls ?? []).filter(line => line.includes("scrollIntoView")).slice(-5),
      }), docId);
      const verdict = final.y >= final.max - 2 ? "BOTTOM" : final.y <= 2 ? "TOP" : "elsewhere";
      console.log(`${scenario.id} [${attribute ? "attr" : "base"}] run ${index}: source ${response.status()} y ${sourceY}, link "${info.text}" (${info.href}) -> ${final.url} y ${final.y}/${final.max} ${verdict} clientSide=${final.clientSide} errors=${errors.length} | calls: ${final.calls.join(" ; ")}`);
      await context.close();
    }
  }
}
await browser.close();
