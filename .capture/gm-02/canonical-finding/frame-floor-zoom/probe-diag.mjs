import { chromium } from "playwright-core";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 768, height: 900 }, reducedMotion: "reduce" });
await page.goto("http://127.0.0.1:3230/films/the-truman-show", { waitUntil: "load" });
await page.waitForTimeout(1800);
await page.evaluate(() => {
  for (const d of document.querySelectorAll("details")) d.open = true;
  for (const el of document.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (cs.animationName !== "none") el.style.animation = "none";
    if (cs.transitionDuration !== "0s") el.style.transition = "none";
  }
});
await page.waitForTimeout(700);
const out = await page.evaluate(() => {
  const find = (needle, tag) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (n.parentElement?.tagName === tag && (n.textContent || "").includes(needle)) return n;
    }
    return null;
  };
  const dump = (n) => {
    if (!n) return null;
    const el = n.parentElement;
    const rng = document.createRange(); rng.selectNodeContents(n);
    const chain = [];
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const b = a.getBoundingClientRect();
      chain.push({ tag: a.tagName, cls: String(a.className || "").slice(0, 40),
                   pos: cs.position, disp: cs.display, cv: cs.contentVisibility,
                   transform: cs.transform === "none" ? "" : cs.transform.slice(0, 40),
                   rect: [Math.round(b.x), Math.round(b.y + scrollY), Math.round(b.width), Math.round(b.height)] });
    }
    return { text: n.textContent.trim().slice(0, 60),
             rects: [...rng.getClientRects()].map(b => [Math.round(b.x), Math.round(b.y + scrollY), Math.round(b.width), Math.round(b.height)]).slice(0, 6),
             chain: chain.slice(0, 9) };
  };
  return { a: dump(find("Манифест называет издание", "P")), b: dump(find("Визуальное качество", "LEGEND")) };
});
console.log(JSON.stringify(out, null, 1));
await br.close();
