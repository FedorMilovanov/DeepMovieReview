/**
 * Reader handover: the no-JS contents must not move the page under a reader.
 *
 * The article renders an open list of section links for readers whose scripts are
 * absent or blocked, then removes it once React hydrates and portals the compact
 * outline into the header. On a fast machine hydration wins the first paint and
 * the list is never seen, so the standard deep-link audit reports CLS 0.0008 and
 * only occasionally catches the handover — which is why it reads as a flake.
 *
 * Slowing the CPU makes the same defect deterministic. At 8x this reproduced in
 * 4 of 4 runs with CLS up to 0.2332, while the landing itself stayed correct:
 * the target settled 194px from the top every time. Landing and stability are
 * different contracts, and a mitigation that fixes the first does not fix the
 * second.
 *
 *   BASE_URL=http://127.0.0.1:3717 node scripts/reader-handover-audit.mjs
 *   RATES=1,4,8 RUNS=4 MAX_CLS=0.02 node scripts/reader-handover-audit.mjs
 *
 * Reports, per rate: the pre-hydration list height, whether it survived, the
 * landing offset, and CLS. Exits non-zero when any run exceeds the budget.
 *
 * Not covered here: Firefox/WebKit, real devices, field data. CPU throttling is a
 * reproducible stand-in for load, not a substitute for a slow phone.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const route = process.env.ROUTE ?? "/films/the-truman-show/article?spoilers=major#truman-article-bonds";
const target = process.env.TARGET ?? "truman-article-bonds";
const rates = (process.env.RATES ?? "1,4,8").split(",").map((value) => Number(value.trim()));
const runs = Number(process.env.RUNS ?? 4);
const maxCls = Number(process.env.MAX_CLS ?? 0.02);
const width = Number(process.env.WIDTH ?? 1440);
const out = "reader-handover-report";

const observe = () => {
  window.__cls = 0;
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue;
      window.__cls += entry.value;
      window.__shifts.push({
        value: Number(entry.value.toFixed(4)),
        startTime: Math.round(entry.startTime),
        sources: (entry.sources ?? []).map((source) =>
          source.node ? `${source.node.tagName ?? ""}.${String(source.node.className ?? "").slice(0, 48)}` : "?"),
      });
    }
  }).observe({ type: "layout-shift", buffered: true });
  window.__listHeight = null;
  const readList = () => {
    const list = document.querySelector('nav.articleOutline[aria-label="Разделы статьи без JavaScript"]');
    if (list) window.__listHeight = Math.round(list.getBoundingClientRect().height);
  };
  document.addEventListener("DOMContentLoaded", readList);
};

const measure = (targetId) => {
  const node = document.getElementById(targetId);
  const list = document.querySelector('nav.articleOutline[aria-label="Разделы статьи без JavaScript"]');
  return {
    cls: Number(window.__cls.toFixed(4)),
    shifts: window.__shifts,
    listHeightBeforeHydration: window.__listHeight,
    listStillPresent: Boolean(list),
    landingTop: node ? Math.round(node.getBoundingClientRect().top) : null,
  };
};

const rows = [];
let failures = 0;
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  for (const rate of rates) {
    for (let run = 1; run <= runs; run += 1) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      await session.send("Emulation.setCPUThrottlingRate", { rate });
      await page.addInitScript(observe);
      const row = { rate, run, width };
      try {
        await page.goto(base + route, { waitUntil: "load", timeout: 45000 });
        await page.waitForTimeout(3500);
        Object.assign(row, await page.evaluate(measure, target));
      } catch (error) {
        row.error = String(error).slice(0, 200);
      }
      const over = typeof row.cls === "number" && row.cls > maxCls;
      if (over || row.error) failures += 1;
      rows.push(row);
      console.log(
        `${rate}x run${run} cls=${row.cls ?? "n/a"} list=${row.listHeightBeforeHydration ?? "n/a"}px`
        + ` survived=${row.listStillPresent ?? "?"} landing=${row.landingTop ?? "n/a"}px${over ? "  OVER BUDGET" : ""}`,
      );
      if (over) console.log(`   sources: ${JSON.stringify(row.shifts)}`);
      await context.close();
    }
  }
} finally {
  await browser.close();
}

mkdirSync(out, { recursive: true });
writeFileSync(`${out}/summary.json`, JSON.stringify({ base, route, target, maxCls, width, rows, failures }, null, 2));
console.log(`\n${rows.length} runs, ${failures} over budget (max CLS ${maxCls}). Raw rows in ${out}/summary.json`);
process.exitCode = failures > 0 ? 1 : 0;
