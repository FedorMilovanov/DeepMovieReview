// РЕД.105 — which rule paints the focus ring of an action link?
import { chromium } from "playwright-core";
const [port] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce" });
const cdp = await p.context().newCDPSession(p);
await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
await p.goto(`http://127.0.0.1:${port}/films/the-truman-show/making`, { waitUntil: "load" });
await p.waitForTimeout(1800);
await p.keyboard.press("Tab");
await p.evaluate(() => document.querySelector(".productionSourceEntry a").focus());
const cs = await p.evaluate(() => { const el = document.querySelector(".productionSourceEntry a"); const s = getComputedStyle(el);
  return { fv: el.matches(":focus-visible"), w: s.outlineWidth, st: s.outlineStyle, c: s.outlineColor, off: s.outlineOffset,
    varColor: s.getPropertyValue("--focus-color").trim(), varOff: s.getPropertyValue("--focus-offset").trim() }; });
console.log("COMPUTED:", JSON.stringify(cs));
const { root } = await cdp.send("DOM.getDocument");
const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: ".productionSourceEntry a" });
const m = await cdp.send("CSS.getMatchedStylesForNode", { nodeId });
console.log("ALL MATCHED:", (m.matchedCSSRules||[]).map(e=>e.rule.selectorList.text).join(" | "));
for (const entry of m.matchedCSSRules || []) {
  const text = entry.rule.style.cssText || "";
  if (!/outline/.test(text) && entry.rule.origin === "regular") continue;
  console.log("SELECTOR:", entry.rule.selectorList.text);
  console.log("  ORIGIN:", entry.rule.origin, "sheet:", entry.rule.styleSheetId || "-");
  console.log("  ", text.slice(0, 200));
}
console.log("--- inherited outline rules ---");
for (const inh of m.inherited || []) {
  for (const entry of inh.matchedCSSRules || []) {
    const text = entry.rule.style.cssText || "";
    if (/outline/.test(text)) console.log("  ", entry.rule.selectorList.text, "=>", text.slice(0, 140));
  }
}
await b.close();
