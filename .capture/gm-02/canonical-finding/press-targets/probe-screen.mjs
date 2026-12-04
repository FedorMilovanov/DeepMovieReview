// РЕД.105 — screen A/B: the press area may grow, the pixels may not move.
// usage: node w33-screen.mjs PORT_A PORT_B
// A single viewport photograph cannot prove this: a carrier that shifts every
// entry by one pixel leaves the first screen identical and the document 108 px
// shorter. So each pair is photographed at several scroll offsets, the document
// height is compared, and the focused state is photographed too.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w33/screen"; mkdirSync(OUT, { recursive: true });
const [pa, pb] = process.argv.slice(2);
const CASES = [
  ["making", "/films/the-truman-show/making", ".productionSourceRegister"],
  ["truman", "/films/the-truman-show", ".articleHeaderLinks"],
  ["fast", "/films/the-fast-and-the-furious", "main"],
  ["living-frame", "/labs/living-frame", "main"],
  ["home", "/", ".coverReel"],
];
const WIDTHS = [390, 768, 1440];
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const report = [];
for (const width of WIDTHS) {
  for (const [name, path, anchor] of CASES) {
    const shots = {};
    const meta = {};
    for (const [side, port] of [["a", pa], ["b", pb]]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      const page = await ctx.newPage();
      const res = await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
      await page.waitForTimeout(2200);
      meta[side] = await page.evaluate(() => ({
        doc: Math.round(document.documentElement.scrollHeight),
        body: Math.round(document.body.getBoundingClientRect().height),
      }));
      const positions = await page.evaluate((anchor) => {
        const el = document.querySelector(anchor);
        const y = el ? el.getBoundingClientRect().top + scrollY : 0;
        return [0, Math.max(0, Math.round(y) - 120), Math.max(0, Math.round(y) + 600), Math.max(0, Math.round(y) + 2400)];
      }, anchor);
      for (let i = 0; i < positions.length; i++) {
        await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), positions[i]);
        await page.waitForTimeout(300);
        writeFileSync(`${OUT}/${name}-${width}-${i}-${side}.png`, await page.screenshot());
      }
      // focused state: keyboard first, so :focus-visible applies, then the target
      await page.evaluate((anchor) => {
        const el = document.querySelector(anchor);
        if (el) el.scrollIntoView({ block: "center", behavior: "instant" });
      }, anchor);
      await page.keyboard.press("Tab");
      const focusInfo = await page.evaluate(() => {
        const el = document.querySelector(".productionSourceEntry a") || document.querySelector("a.microLabel") || document.querySelector("a[href]");
        el.scrollIntoView({ block: "center", behavior: "instant" });
        el.focus();
        const s = getComputedStyle(el);
        return { matches: el.matches(":focus-visible"), outline: s.outlineWidth + " " + s.outlineStyle,
                 offset: s.outlineOffset, padding: s.paddingBlock, text: (el.textContent || "").trim().slice(0, 30) };
      });
      await page.waitForTimeout(250);
      writeFileSync(`${OUT}/${name}-${width}-focus-${side}.png`, await page.screenshot());
      meta[side].focus = focusInfo;
      meta[side].status = res.status();
      shots[side] = true;
      await ctx.close();
    }
    report.push({ name, width, a: meta.a, b: meta.b });
    console.log(`${String(width).padStart(4)} ${name.padEnd(13)} doc ${meta.a.doc}/${meta.b.doc}  focusVisible ${meta.a.focus.matches}/${meta.b.focus.matches}  offset ${meta.a.focus.offset}/${meta.b.focus.offset}  pad ${meta.a.focus.padding}/${meta.b.focus.padding}`);
  }
}
writeFileSync("/tmp/w33/screen-meta.json", JSON.stringify(report, null, 1));
await browser.close();
