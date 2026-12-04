// РЕД.108 — the methodology lens LIST is a container, not a record.
// Its nine articles are the records. Dump their full text so the locator can
// check each one independently instead of blaming the list for spanning sheets.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 794, height: 1000 }, reducedMotion: "reduce" });
await page.goto("http://127.0.0.1:3225/methodology", { waitUntil: "load" });
await page.waitForTimeout(2200);
await page.emulateMedia({ media: "print" });
await page.waitForTimeout(400);
const rows = await page.evaluate(() => {
  const gen = (el) => {
    let s = "";
    for (const p of ["::before", "::after"]) {
      const c = getComputedStyle(el, p).content;
      if (c && c !== "none" && c !== "normal") s += c.replace(/^["']|["']$/g, "");
    }
    return s;
  };
  const walk = (el) => {
    let s = gen(el, "::before");
    for (const n of el.childNodes) {
      if (n.nodeType === 3) s += n.textContent;
      else if (n.nodeType === 1) s += walk(n);
    }
    return s + gen(el, "::after");
  };
  return [...document.querySelectorAll(".methodologyLensList > article")].map((a, i) => ({
    route: "methodology", idx: i + 1,
    h: Math.round(a.getBoundingClientRect().height),
    breakInside: getComputedStyle(a).breakInside,
    full: walk(a),
  }));
});
writeFileSync("/tmp/w36/method-records.json", JSON.stringify(rows, null, 1));
console.log("methodology articles:", rows.length);
await br.close();
