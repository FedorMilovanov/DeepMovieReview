/* РЕД.106 — forced colors: the address must not leak onto the screen, and in a
 * forced-colors print it must still be ink the system palette provides. */
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3250", TAG = process.argv[3] || "after";
const ROUTES = ["/films/the-truman-show", "/films/the-truman-show/making"];
const FAM = ["div.productionSourceEntry > a", "ol.filmSourceList a"];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const width of [390, 1440]) for (const route of ROUTES) {
  const ctx = await br.newContext({ viewport: { width, height: 900 }, forcedColors: "active", colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  await page.goto(`http://127.0.0.1:${PORT}${route}`, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  const measure = async (media) => {
    await page.emulateMedia({ media, forcedColors: "active", colorScheme: "dark" });
    await page.waitForTimeout(150);
    return page.evaluate((FAM) => {
      const out = [];
      for (const sel of FAM) {
        const els = [...document.querySelectorAll(sel)];
        let withAfter = 0, colours = new Set(), breaks = new Set();
        for (const el of els) {
          const a = getComputedStyle(el, "::after");
          if (a.content && a.content !== "none" && a.content !== "normal" && a.content !== '""') withAfter++;
          colours.add(a.color);
        }
        for (const el of document.querySelectorAll("div.productionSourceGroup > .microLabel")) {
          const s = getComputedStyle(el);
          breaks.add(s.breakInside);
        }
        out.push({ sel, n: els.length, withAfter, colours: [...colours], labelBreakInside: [...breaks] });
      }
      return out;
    }, FAM);
  };
  const screen = await measure("screen");
  const print = await measure("print");
  rows.push({ width, route, screen, print });
  console.log(`${width} ${route.padEnd(30)} screen after ${screen.map(r => r.withAfter + "/" + r.n).join(",")}  print after ${print.map(r => r.withAfter + "/" + r.n).join(",")}  label ${JSON.stringify(print[0].labelBreakInside)}  ink ${JSON.stringify(print.flatMap(r => r.colours))}`);
  await ctx.close();
}
writeFileSync(`/tmp/w34/fc-${TAG}.json`, JSON.stringify(rows, null, 1));
await br.close();
