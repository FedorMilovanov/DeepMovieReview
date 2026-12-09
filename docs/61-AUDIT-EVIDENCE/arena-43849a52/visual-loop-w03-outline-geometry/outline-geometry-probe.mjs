// PRISM-43849a52 — VISUAL LOOP W03: reading-outline UI state/geometry at the failure point
// (SCANNER W01 item 2 capture-set: active IDs, target rect, scrollY/max, sticky offsets,
// disclosure state, events, elapsed; healthy vs fail-condition DOM). Read-only.
// Usage: CHROME_BIN=/tmp/chromium node outline-geometry-probe.mjs <baseUrl> <outDir>
import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.argv[2] || "http://127.0.0.1:3214";
const OUT = process.argv[3] || "/tmp/w03-out";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const report = { base: BASE, runs: [] };

for (const level of ["none", "full"]) {
  for (const w of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const t0 = Date.now();
    await page.goto(`${BASE}/films/the-truman-show/article?spoilers=${level}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2600);

    const run = { level, w, milestones: [] };

    // disclosure/door state + fullHref presence before opening the panel
    run.preState = await page.evaluate(() => {
      const de = document.scrollingElement;
      const header = document.querySelector("header");
      return {
        scrollY: window.scrollY, scrollMax: de.scrollHeight - de.clientHeight, scrollHeight: de.scrollHeight,
        scrollPaddingTop: getComputedStyle(document.documentElement).scrollPaddingTop,
        headerHeight: header ? Math.round(header.getBoundingClientRect().height) : null,
        docOverflowX: de.scrollWidth - de.clientWidth,
      };
    });

    // open the outline panel (trigger «Разделы»), record elapsed
    const trigger = await page.$('button:has-text("Разделы")');
    run.triggerFound = Boolean(trigger);
    if (trigger) {
      const te = Date.now();
      await trigger.click({ timeout: 5000 }).catch((e) => { run.triggerClickError = String(e).slice(0, 80); });
      await page.waitForTimeout(500);
      run.clickToCaptureMs = Date.now() - te;
      await page.screenshot({ path: `${OUT}/outline-${level}-${w}-panel.png` });

      run.panel = await page.evaluate(() => {
        const panels = Array.from(document.querySelectorAll('[class*="readingOutline"]')).map((n) => n.className);
        const links = Array.from(document.querySelectorAll("a")).filter((a) => {
          const r = a.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (a.closest('[class*="readingOutline"]') || a.className.includes("readingOutline"));
        }).map((a, i) => {
          const r = a.getBoundingClientRect();
          return {
            i, text: (a.textContent || "").trim().slice(0, 32), cls: a.className,
            ariaCurrent: a.getAttribute("aria-current"), href: (a.getAttribute("href") || "").slice(0, 40),
            rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
          };
        });
        const container = document.querySelector('[class*="readingOutlinePanel"], [class*="readingOutlineList"]') || document.querySelector('[class*="readingOutline"]');
        const allAnchorsInContainer = container ? Array.from(container.querySelectorAll("a")).map((a) => ({ text: (a.textContent || "").trim().slice(0, 28), cls: a.className, ariaCurrent: a.getAttribute("aria-current") })) : [];
        return { classNames: panels.slice(0, 6), visibleLinks: links, containerAnchorOrder: allAnchorsInContainer };
      });
      // close panel (Escape) so scrolling is not blocked
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
    }

    // scroll milestones: active id, target rect, aria-current owner
    for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
      await page.evaluate((f) => {
        const de = document.scrollingElement;
        window.scrollTo(0, Math.round((de.scrollHeight - de.clientHeight) * f));
      }, frac);
      await page.waitForTimeout(650);
      const m = await page.evaluate(() => {
        const de = document.scrollingElement;
        const cur = document.querySelector('a[aria-current="location"]');
        const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        let line = Math.min(window.innerHeight - 1, Math.max(window.innerHeight * 0.28, padding + 1));
        let current = null;
        const heads = Array.from(document.querySelectorAll("article h2[id], .articleShell h2[id], h2[id]"));
        for (const h of heads) {
          if (h.getBoundingClientRect().top <= line) current = h.id;
        }
        const target = current ? document.getElementById(current) : null;
        return {
          scrollY: window.scrollY, scrollMax: de.scrollHeight - de.clientHeight,
          ariaCurrentText: cur ? (cur.textContent || "").trim().slice(0, 28) : null,
          ariaCurrentHref: cur ? (cur.getAttribute("href") || "").slice(0, 40) : null,
          geometryActiveId: current,
          targetTop: target ? Math.round(target.getBoundingClientRect().top) : null,
          readingLine: Math.round(line),
          h2Count: heads.length,
        };
      });
      run.milestones.push({ frac, ...m });
    }
    run.elapsedMs = Date.now() - t0;
    report.runs.push(run);
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/outline-report.json`, JSON.stringify(report, null, 2));
for (const r of report.runs) {
  console.log(`RUN ${r.level}@${r.w}: trigger=${r.triggerFound} links=${r.panel ? r.panel.visibleLinks.length : 0} containerAnchors=${r.panel ? r.panel.containerAnchorOrder.length : 0}`);
  if (r.panel) for (const a of r.panel.containerAnchorOrder) console.log("   anchor:", JSON.stringify(a));
  for (const m of r.milestones) console.log(`   @${Math.round(m.frac * 100)}%: scrollY=${m.scrollY}/${m.scrollMax} ariaCurrent=«${m.ariaCurrentText}» geom=${m.geometryActiveId} top=${m.targetTop} line=${m.readingLine}`);
}
