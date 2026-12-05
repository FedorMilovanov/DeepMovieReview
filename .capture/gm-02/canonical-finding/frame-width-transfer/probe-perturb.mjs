// W40 / РЕД.112 — perturbation. On the FIXED build, hand the ratio back its
// freedom (width:auto) and vary the height floor, so the probe must see the
// transfer reappear and must be able to predict its arithmetic. Also squeeze
// the container to prove the probe reads the real containing block, not a
// constant.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w40"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3230";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
// (width, css, expected transfer?) — expectation computed from min-height * ratio
const CASES = [];
for (const width of [320, 390, 768, 1440]) {
  CASES.push({ width, css: "", floor: null, label: "fixed as shipped" });
  CASES.push({ width, css: '[class$="_frame"]{width:auto !important;}', floor: null, label: "width:auto restored" });
  for (const floor of [200, 310, 390, 500]) {
    CASES.push({ width, css: `[class$="_frame"]{width:auto !important;min-height:${floor}px !important;}`, floor, label: `width:auto + floor ${floor}` });
  }
  CASES.push({ width, css: '[class$="_frame"]{width:100% !important;min-height:500px !important;}', floor: 500, label: "pinned + tall floor" });
}
for (const c of CASES) {
  const page = await br.newPage({ viewport: { width: c.width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/labs/living-frame`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== "none") el.style.animation = "none";
      if (cs.transitionDuration !== "0s") el.style.transition = "none";
    }
  });
  if (c.css) await page.addStyleTag({ content: c.css });
  await page.waitForTimeout(700);
  const r = await page.evaluate(() => {
    const f = [...document.querySelectorAll("*")].find((e) => /_frame$/.test(String(e.className || "")));
    const b = f.getBoundingClientRect(); const s = getComputedStyle(f);
    const par = f.parentElement; const pb = par.getBoundingClientRect(); const ps = getComputedStyle(par);
    const inner = pb.width - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
    const ratio = s.aspectRatio.split("/").map((v) => parseFloat(v.trim()));
    const r0 = ratio.length === 2 ? ratio[0] / ratio[1] : parseFloat(s.aspectRatio);
    return { w: +b.width.toFixed(1), h: +b.height.toFixed(1), inner: +inner.toFixed(1),
             ar: s.aspectRatio, ratio: r0, minH: parseFloat(s.minHeight), cssWidth: s.width,
             over: +(b.width - inner).toFixed(1) };
  });
  // Prediction: with width:auto the used width is max(inner, minH * ratio).
  // With a definite width it is exactly inner.
  // getComputedStyle resolves `width` to the USED px value, so it can never
  // tell us whether the author declared auto. Take the declaration from the
  // injected case instead: that is the independent variable.
  const pinned = !/width:\s*auto/.test(c.css);
  const predicted = pinned ? r.inner : Math.max(r.inner, r.minH * r.ratio);
  const predOver = +(predicted - r.inner).toFixed(1);
  const matches = Math.abs(predOver - r.over) <= 1.0;
  const transfers = r.over > 1;
  const expectTransfer = !pinned && (r.minH * r.ratio) > r.inner + 1;
  const pass = matches && transfers === expectTransfer;
  rows.push({ ...c, ...r, pinned, predictedWidth: +predicted.toFixed(1), predOver, transfers, expectTransfer, pass });
  console.log(`${String(c.width).padStart(4)} ${c.label.padEnd(26)} w=${String(r.w).padStart(6)} inner=${String(r.inner).padStart(6)} minH=${String(r.minH).padStart(5)} ratio=${r.ratio.toFixed(2)} over=${String(r.over).padStart(6)} predicted=${String(predOver).padStart(6)} ${pass ? "PASS" : "FAIL"}`);
  await page.close();
}
const passed = rows.filter((r) => r.pass).length;
writeFileSync(`${OUT}/perturb.json`, JSON.stringify({ rows, passed, total: rows.length }, null, 1));
console.log(`\nPERTURBATION: ${passed}/${rows.length} — measured width matches max(inner, min-height x ratio) and the verdict follows`);
await br.close();
