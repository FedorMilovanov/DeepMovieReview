/**
 * R66 / W25 — цена потерянного признака устойчивости.
 *
 * Цикл `ee6015f` делает до 20 попыток по 150 мс и возвращает только список
 * поверхностей: поля «сколько попыток» и «сошлось ли» отбрасываются. Если
 * палитра не успокаивается, вердикт выносится по произвольному последнему
 * отсчёту. Здесь палитра непрерывно проходит через нейтральную и не-нейтральную
 * зоны, поэтому исход зависит от фазы, а не от продукта.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.DMR_PROBE_DIR ?? ".";
mkdirSync(out, { recursive: true });
const settleRead = `(async () => {
  const snapshot = () => { const main=document.querySelector("main"); if(!main) return [];
    const seen=[]; for (const el of [main, ...main.querySelectorAll("*")]) { const css=getComputedStyle(el);
      if (css.backgroundColor==="rgba(0, 0, 0, 0)"||css.backgroundColor==="transparent") continue;
      const same=seen.find(i=>i.background===css.backgroundColor); if(same) continue;
      seen.push({background:css.backgroundColor}); } return seen; };
  const sig=l=>l.map(i=>i.background).sort().join(";");
  let settled=snapshot(), iterations=0, agreed=false;
  for (let a=0;a<20;a+=1){ iterations+=1; await new Promise(r=>setTimeout(r,150));
    const cur=snapshot(); if(sig(cur)===sig(settled)){settled=cur;agreed=true;break;} settled=cur; }
  return { surfaces:settled.map(i=>i.background), iterations, agreed };
})()`;
const judge = list => list.every(bg => { const m=/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(bg); if(!m) return false;
  const c=m.slice(1).map(Number); return Math.max(...c)<=40 && Math.max(...c)-Math.min(...c)<=2; });
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", headless: true, args: ["--no-sandbox"] });
const rows = [];
for (const phaseMs of [0, 200, 400, 600]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${base}/films/the-truman-show/dive?act=sirius`, { waitUntil: "load" });
  await page.locator("#investigation-title").waitFor({ state: "visible" });
  await page.waitForTimeout(700);
  await page.addStyleTag({ content: "@keyframes r66sweep{from{background-color:rgb(8,8,8)}to{background-color:rgb(90,90,90)}} main{animation:r66sweep 1.2s linear infinite alternate !important;}" });
  await page.waitForTimeout(phaseMs);
  const r = await page.evaluate(settleRead);
  const pass = judge(r.surfaces);
  rows.push({ phaseMs, iterations: r.iterations, agreed: r.agreed, gate: pass ? "PASS" : "FAIL", surfaces: r.surfaces });
  console.log(`phase ${String(phaseMs).padStart(3)}ms: iterations=${r.iterations} agreed=${r.agreed} gate=${pass ? "PASS" : "FAIL"} last=${r.surfaces.join(",")}`);
  await ctx.close();
}
await browser.close();
const verdicts = [...new Set(rows.map(r => r.gate))];
console.log(`same product, same invariant, different phase => verdicts: ${verdicts.join(" / ")}`);
writeFileSync(join(out, "settle-nondeterminism.json"), JSON.stringify({
  commit: "ee6015f", head: "655645188132e3c8c976fdfac1c79faba3e5642c", engine: "Chromium 153",
  construction: "main background sweeps rgb(8,8,8) <-> rgb(90,90,90) over 1.2 s, crossing the neutral boundary",
  finding: "the loop exhausts 20 attempts without agreeing; the audit discards iterations/agreed and judges the last arbitrary sample",
  distinctVerdicts: verdicts, rows,
}, null, 2) + "\n");
