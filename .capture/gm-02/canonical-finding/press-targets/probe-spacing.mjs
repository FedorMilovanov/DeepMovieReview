// РЕД.105 — the small targets that remain: do they pass by spacing?
// WCAG 2.5.8 allows a target under 24x24 when a 24 px circle around its centre
// touches no other target's circle. This measures the distance to the nearest
// other target centre, so "left alone" is a decision with a number behind it.
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const [port, tag, w] = process.argv.slice(2);
const width = Number(w || 390);
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"], ["home", "/"],
  ["films", "/films"], ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const all = [];
for (const [name, path] of ROUTES) {
  const p = await b.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await p.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
  await p.waitForTimeout(1800);
  const rows = await p.evaluate(() => {
    const SEL = 'a[href], button, summary, input, select, textarea, [role="button"]';
    const vis = (el) => el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true });
    const owns = (el, hit) => !!hit && (hit === el || el.contains(hit));
    const items = [];
    for (const el of document.querySelectorAll(SEL)) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const s = getComputedStyle(el);
      const parent = el.parentElement;
      const inSentence = s.display.startsWith("inline") &&
        [...(parent?.childNodes || [])].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
      items.push({ el, x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY,
        chain: el.tagName.toLowerCase() + (el.className ? "." + String(el.className).trim().split(/\s+/).slice(0, 2).join(".") : ""),
        parent: parent ? parent.tagName.toLowerCase() + (parent.className ? "." + String(parent.className).trim().split(/\s+/)[0] : "") : "",
        text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40), inSentence, display: s.display });
    }
    const out = [];
    for (const it of items) {
      const el = it.el;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) continue;
      const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
      const runY = (dy) => { let n = 0; for (let k = 1; k <= 40; k++) { const y = cy + dy * k;
        if (y < 0 || y > innerHeight || !owns(el, document.elementFromPoint(cx, y))) break; n = k; } return n; };
      const h = owns(el, document.elementFromPoint(cx, cy)) ? runY(-1) + runY(1) + 1 : 0;
      const runX = (dx) => { let n = 0; for (let k = 1; k <= 60; k++) { const x = cx + dx * k;
        if (x < 0 || x > innerWidth || !owns(el, document.elementFromPoint(x, cy))) break; n = k; } return n; };
      const wdt = owns(el, document.elementFromPoint(cx, cy)) ? runX(-1) + runX(1) + 1 : 0;
      let nearest = Infinity, who = null;
      for (const other of items) {
        if (other === it) continue;
        const d = Math.hypot(other.x - it.x, other.y - it.y);
        if (d < nearest) { nearest = d; who = other.chain + " " + other.text.slice(0, 20); }
      }
      out.push({ chain: it.chain, parent: it.parent, text: it.text, display: it.display,
        inSentence: it.inSentence, press: [wdt, h], nearest: Math.round(nearest * 10) / 10, nearestIs: who });
    }
    return out;
  });
  for (const r of rows) { r.route = name; r.width = width; }
  all.push(...rows);
  await p.close();
}
const small = all.filter((r) => r.press[1] < 24 || r.press[0] < 24);
const report = small.map((r) => ({ ...r,
  verdict: r.inSentence ? "inline exception" : (r.nearest >= 24 ? "spacing exception" : "FAILS 2.5.8") }));
writeFileSync(`/tmp/w33/spacing-${tag}.json`, JSON.stringify(report, null, 1));
const by = {};
for (const r of report) by[r.verdict] = (by[r.verdict] || 0) + 1;
console.log(`width ${width}: under-24 targets ${report.length}`, JSON.stringify(by));
for (const r of report.filter((x) => x.verdict === "FAILS 2.5.8").slice(0, 10))
  console.log("  FAILS", r.route, r.chain, r.press, "nearest", r.nearest, r.nearestIs);
await b.close();
