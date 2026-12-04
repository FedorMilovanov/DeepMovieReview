// R79. Гипотеза: лист стилей завершается в сети, но НЕ применяется (не тот
// MIME). Тогда declared == recorded, незавершённых запросов нет, а load может
// удерживаться. Проверяется ДО постановки любого притязания (правило R76).
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const base = "http://127.0.0.1:3919";
const route = "/films/the-truman-show/article?spoilers=major";
const browser = await chromium.launch({ executablePath: "/tmp/chromium" });
const rows = [];
async function run(name, mime, body) {
  const page = await browser.newPage();
  const seen = [];
  if (mime) await page.route("**/r79-sheet.css", r => {
    seen.push(r.request().url());
    return r.fulfill({ status: 200, contentType: mime, body });
  });
  await page.addInitScript(`(() => { const add = () => {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/r79-sheet.css";
    document.head.appendChild(l);
  }; if (document.head) add(); else document.addEventListener("DOMContentLoaded", add); })()`);
  let threw = false;
  try { await page.goto(base + route, { waitUntil: "load", timeout: 6000 }); } catch { threw = true; }
  await page.waitForTimeout(150);
  const m = await page.evaluate(() => {
    const links = [...document.querySelectorAll('link[rel~="stylesheet"]')];
    const styles = [...document.querySelectorAll("style")];
    const entries = performance.getEntriesByType("resource");
    return {
      readyState: document.readyState,
      loadEventStart: Math.round(performance.getEntriesByType("navigation")[0]?.loadEventStart ?? 0),
      links: links.length, styleElements: styles.length,
      applied: document.styleSheets.length,
      ours: entries.filter(e => e.name.includes("r79-sheet")).map(e => ({ responseEnd: Math.round(e.responseEnd), size: e.transferSize })),
      disabled: links.filter(l => l.disabled === true).length,
    };
  });
  rows.push({ name, mime, intercepted: seen.length, threw, ...m });
  console.log(`${name}: threw=${threw} readyState=${m.readyState} loadEventStart=${m.loadEventStart} links=${m.links} styles=${m.styleElements} applied=${m.applied} ours=${JSON.stringify(m.ours)}`);
  await page.close();
}
await run("no-injection-baseline", null, null);
await run("correct-css", "text/css", ".r79 { color: rgb(1, 2, 3); }");
await run("wrong-mime-text-plain", "text/plain", ".r79 { color: rgb(1, 2, 3); }");
await run("wrong-mime-html", "text/html", "<p>not css</p>");
await browser.close();
writeFileSync("docs/supermax/AUDITS/evidence/round79/sheet-mime-experiment.json", JSON.stringify({ base, route, engine: "chromium", rows }, null, 2) + "\n");
