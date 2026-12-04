// W37 — the selector matches, the media applies, yet orphans computes to 2.
// Ask the engine itself which declarations it considered, via CDP
// getMatchedStylesForNode, including inherited ones: orphans/widows are INHERITED
// properties, so an ancestor's value can be what the paragraph actually uses.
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
const cdp = await page.context().newCDPSession(page);
await cdp.send("DOM.enable");
await cdp.send("CSS.enable");
const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: ".sectionIntro" });
const m = await cdp.send("CSS.getMatchedStylesForNode", { nodeId });
const pick = (entry, label) => {
  const hits = (entry.matchedCSSRules || []).flatMap((r) =>
    (r.rule.style.cssProperties || [])
      .filter((p) => /orphans|widows/.test(p.name))
      .map((p) => ({ label, sel: r.rule.selectorList.text.slice(0, 80), name: p.name,
                     value: p.value, disabled: !!p.disabled, parsedOk: p.parsedOk,
                     origin: r.rule.origin })));
  return hits;
};
const own = pick(m, "own");
const inherited = (m.inherited || []).flatMap((e, i) => pick(e, `ancestor${i}`));
const computed = await page.evaluate(() => {
  const el = document.querySelector(".sectionIntro");
  const chain = [];
  let n = el;
  while (n && n !== document.documentElement) {
    const cs = getComputedStyle(n);
    chain.push({ tag: n.tagName, cls: String(n.className || "").slice(0, 40),
                 orphans: cs.orphans, widows: cs.widows });
    n = n.parentElement;
  }
  return chain;
});
writeFileSync("/tmp/w37/cascade.json", JSON.stringify({ own, inherited, computed }, null, 1));
console.log("OWN:", JSON.stringify(own, null, 1));
console.log("INHERITED:", JSON.stringify(inherited, null, 1));
console.log("COMPUTED CHAIN:", JSON.stringify(computed, null, 1));
await br.close();
