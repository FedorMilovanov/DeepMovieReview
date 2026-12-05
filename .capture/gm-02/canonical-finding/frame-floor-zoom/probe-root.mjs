import { chromium } from "playwright-core";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const width of [320, 390, 680, 681, 768, 1024, 1080, 1081, 1440]) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:3230/labs/six-lenses", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement).fontSize;
    const body = getComputedStyle(document.body).fontSize;
    const f = document.querySelector('[class*="_frame"]');
    const cands = [...document.querySelectorAll("div")].filter((d) => /_frame$/.test(String(d.className || "")));
    const fr = cands[0] || f;
    const cs = fr ? getComputedStyle(fr) : null;
    const ann = [...document.querySelectorAll('[class*="_annotation"]')].filter(a => /_annotation$/.test(String(a.className||"")));
    return { root, body, frameMinH: cs?.minHeight, frameH: cs ? fr.getBoundingClientRect().height : null,
             frameScrollH: fr?.scrollHeight, overflow: cs?.overflow,
             annotations: ann.length,
             annText: ann.map(a => { const d = a.querySelector("div"); return d ? getComputedStyle(d).display : "none"; }) };
  });
  console.log(`${String(width).padStart(5)} root=${r.root} body=${r.body} minH=${r.frameMinH} h=${r.frameH} scrollH=${r.frameScrollH} ann=${r.annotations} textDisplay=${JSON.stringify(r.annText)}`);
  await page.close();
}
await br.close();
