// РЕД.107 — the folio under forced colors, and its absence on screen.
// usage: node w35-fc.mjs PORT TAG
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w35"; mkdirSync(`${OUT}/pdf`, { recursive: true });
const PORT = process.argv[2] || "3251", TAG = process.argv[3] || "after";
const ROUTES = [["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"], ["home", "/"]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const width of [390, 1440]) for (const [route, path] of ROUTES) {
  const ctx = await br.newContext({ viewport: { width, height: 900 }, forcedColors: "active", colorScheme: "dark", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  // screen: a folio is a page-margin construct, it must not exist here
  const screen = await page.evaluate(() => {
    const hits = [...document.querySelectorAll("body *")].filter((el) => {
      const t = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join("").trim();
      return /^\d+\s*\/\s*\d+$/.test(t) && el.checkVisibility({ checkVisibilityCSS: true });
    });
    return { folioLikeText: hits.length, pageRulesWithFolio: [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => r.cssText.includes("@bottom-right")); } catch { return false; } }) };
  });
  await page.emulateMedia({ media: "print", forcedColors: "active", colorScheme: "dark" });
  await page.waitForTimeout(300);
  await page.pdf({ path: `${OUT}/pdf/fc-${TAG}-${route}-${width}.pdf`, format: "A4", printBackground: false });
  rows.push({ width, route, ...screen });
  console.log(`${width} ${route.padEnd(8)} screen folio-like text ${screen.folioLikeText}  sheet rule present ${screen.pageRulesWithFolio}`);
  await ctx.close();
}
writeFileSync(`${OUT}/fc-${TAG}.json`, JSON.stringify(rows, null, 1));
await br.close();
