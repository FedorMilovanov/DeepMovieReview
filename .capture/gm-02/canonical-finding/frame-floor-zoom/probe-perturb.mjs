// W41 — perturbation. The independent variable is the INJECTED rem floor, never
// getComputedStyle (which returns a used px value and would make the test
// circular). For a diseased case, binary-search the smallest floor that stops
// the loss and compare it with the content extent measured independently from
// the annotation's own geometry. If the two agree, the floor is the lever.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w41"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3235";
const CASES = [[768, 1.5], [768, 2], [768, 3], [1024, 2], [681, 2.5], [1080, 3]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const [width, zoom] of CASES) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/labs/six-lenses`, { waitUntil: "load" });
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== "none") el.style.animation = "none";
      if (cs.transitionDuration !== "0s") el.style.transition = "none";
    }
    const s = document.createElement("style");
    s.textContent = "*{content-visibility:visible !important;}";
    document.head.appendChild(s);
  });
  // worst lens for this width/zoom, found by scanning the tabs
  const worst = await page.evaluate(async (z) => {
    document.documentElement.style.fontSize = (16 * z) + "px";
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    let best = { i: 0, lost: -1 };
    for (let i = 0; i < tabs.length; i++) {
      tabs[i].click();
      await new Promise((r) => setTimeout(r, 240));
      const fr = [...document.querySelectorAll("div")].find((d) => /_frame$/.test(String(d.className || "")));
      const cs = getComputedStyle(fr); const b = fr.getBoundingClientRect();
      const bottom = b.bottom - (parseFloat(cs.borderBottomWidth) || 0);
      let lost = 0;
      const w = document.createTreeWalker(fr, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) {
        const t = n.textContent || ""; if (!t.trim()) continue;
        if (!n.parentElement?.checkVisibility({ checkVisibilityCSS: true })) continue;
        const r = document.createRange();
        for (let k = 0; k < t.length; k++) {
          if (!t[k].trim()) continue;
          r.setStart(n, k); r.setEnd(n, k + 1);
          const rb = r.getBoundingClientRect();
          if (rb.width === 0 && rb.height === 0) continue;
          if (rb.bottom > bottom + 0.5) lost++;
        }
      }
      if (lost > best.lost) best = { i, lost };
    }
    tabs[best.i].click();
    await new Promise((r) => setTimeout(r, 260));
    return best;
  }, zoom);

  const measure = async (remFloor) => page.evaluate(async (rem) => {
    let tag = document.getElementById("dmr-perturb");
    if (!tag) { tag = document.createElement("style"); tag.id = "dmr-perturb"; document.head.appendChild(tag); }
    tag.textContent = `div[class$="_frame"]{min-height:${rem}rem !important;}`;
    void document.body.offsetHeight;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const fr = [...document.querySelectorAll("div")].find((d) => /_frame$/.test(String(d.className || "")));
    const cs = getComputedStyle(fr); const b = fr.getBoundingClientRect();
    const bottom = b.bottom - (parseFloat(cs.borderBottomWidth) || 0);
    // independent content extent: lowest painted character, frame-relative
    let need = 0, lost = 0;
    const w = document.createTreeWalker(fr, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const t = n.textContent || ""; if (!t.trim()) continue;
      if (!n.parentElement?.checkVisibility({ checkVisibilityCSS: true })) continue;
      const r = document.createRange();
      for (let k = 0; k < t.length; k++) {
        if (!t[k].trim()) continue;
        r.setStart(n, k); r.setEnd(n, k + 1);
        const rb = r.getBoundingClientRect();
        if (rb.width === 0 && rb.height === 0) continue;
        need = Math.max(need, rb.bottom - b.top);
        if (rb.bottom > bottom + 0.5) lost++;
      }
    }
    return { rem, usedPx: b.height, lost, need: +need.toFixed(2) };
  }, remFloor);

  const root = 16 * zoom;
  const base = await measure(35);
  // binary search the threshold in rem, 0.05rem resolution
  let lo = 1, hi = 200;
  if ((await measure(hi)).lost > 0) { out.push({ width, zoom, error: "no floor cures it" }); await page.close(); continue; }
  while (hi - lo > 0.05) {
    const mid = (lo + hi) / 2;
    const m = await measure(mid);
    if (m.lost === 0) hi = mid; else lo = mid;
  }
  const at = await measure(hi);
  const below = await measure(hi - 0.1);
  // predicted threshold: the content extent scales with the frame because the
  // annotation top is a percentage, so need(f) = p*f + c. Solve from two probes.
  const m1 = await measure(40), m2 = await measure(80);
  const p = (m2.need - m1.need) / ((80 - 40) * root);
  const c = m1.need - p * 40 * root;
  const predictedRem = c / (root * (1 - p));
  out.push({ width, zoom, lens: worst.i, baseLost: base.lost, baseUsedPx: base.usedPx,
             thresholdRem: +hi.toFixed(3), thresholdPx: +(hi * root).toFixed(1),
             lostAtThreshold: at.lost, lostJustBelow: below.lost,
             pctTop: +p.toFixed(4), constPx: +c.toFixed(2),
             predictedRem: +predictedRem.toFixed(3),
             agrees: Math.abs(predictedRem - hi) < 0.6 });
  console.log(`${width}@z${zoom} lens=${worst.i} baseLost=${base.lost} threshold=${hi.toFixed(2)}rem (${(hi*root).toFixed(0)}px) predicted=${predictedRem.toFixed(2)}rem lostAt=${at.lost} lostBelow=${below.lost} agrees=${Math.abs(predictedRem-hi)<0.6}`);
  await page.close();
}
writeFileSync(`${OUT}/perturb.json`, JSON.stringify(out, null, 1));
console.log(`\nCASES: ${out.length}; THRESHOLD MATCHES CONTENT MODEL: ${out.filter(x=>x.agrees).length}; CURED AT THRESHOLD: ${out.filter(x=>x.lostAtThreshold===0).length}; STILL LOSING JUST BELOW: ${out.filter(x=>x.lostJustBelow>0).length}`);
await br.close();
