// W37 — which orphans/widows rules exist in the shipped CSSOM, and do they match?
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const PORT = process.argv[2] || "3225";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 680, height: 900 }, reducedMotion: "reduce" });
await page.goto(`http://127.0.0.1:${PORT}/films/the-truman-show/making`, { waitUntil: "load" });
await page.waitForTimeout(2200);
await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
await page.emulateMedia({ media: "print" });
await page.waitForTimeout(400);
const info = await page.evaluate(() => {
  const rules = [];
  const walk = (list, cond) => {
    for (const r of list) {
      if (r.type === CSSRule.MEDIA_RULE) { walk(r.cssRules, r.conditionText); continue; }
      if (r.type !== CSSRule.STYLE_RULE) continue;
      if (!/orphans|widows/.test(r.style.cssText)) continue;
      rules.push({ cond, sel: r.selectorText, body: r.style.cssText });
    }
  };
  for (const s of document.styleSheets) {
    try { walk(s.cssRules, "(top)"); } catch (e) { rules.push({ err: String(e).slice(0, 70) }); }
  }
  const probes = [".articleStandfirst", ".sectionIntro", ".productionSpoilerNote"];
  const els = probes.map((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { sel, missing: true };
    const cs = getComputedStyle(el);
    const tests = rules.filter((r) => r.sel).map((r) => {
      let m;
      try { m = el.matches(r.sel); } catch { m = "invalid"; }
      return { sel: r.sel.slice(0, 80), matches: m };
    });
    return { sel, orphans: cs.orphans, widows: cs.widows,
             inShell: !!el.closest(".articleShell"), tests };
  });
  return { rules, els, bodyNotHas: document.body.matches(":not(:has(.articleShell))") };
});
writeFileSync("/tmp/w37/why.json", JSON.stringify(info, null, 1));
console.log("RULES:", JSON.stringify(info.rules, null, 1));
console.log("bodyNotHas:", info.bodyNotHas);
for (const e of info.els) console.log(JSON.stringify(e, null, 1));
await br.close();
