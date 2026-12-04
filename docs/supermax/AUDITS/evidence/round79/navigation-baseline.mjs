// R79. R78 объяснял фон в две навигации переадресацией маршрута. Это объяснение
// проверяется: на собственной сборке маршрут отвечает 200, а фон всё равно 2.
// Значит причина другая, и её надо замерить, а не предполагать.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({ executablePath: "/tmp/chromium" });
const rows = [];
for (const base of ["http://127.0.0.1:3920", "http://127.0.0.1:3919"]) {
  const page = await browser.newPage();
  const events = [];
  page.on("framenavigated", f => events.push({ main: f === page.mainFrame(), url: f.url() }));
  const response = await page.goto(`${base}/films/the-truman-show/article?spoilers=major`, { waitUntil: "load", timeout: 15000 }).catch(() => null);
  rows.push({
    base, status: response ? response.status() : null,
    finalUrl: page.url(), navigations: events.length, events,
  });
  console.log(`${base}: status=${response ? response.status() : "threw"} navigations=${events.length} urls=${JSON.stringify(events.map(e => e.url.slice(-46)))}`);
  await page.close();
}
await browser.close();
writeFileSync("docs/supermax/AUDITS/evidence/round79/navigation-baseline.json", JSON.stringify({ rows }, null, 2) + "\n");
