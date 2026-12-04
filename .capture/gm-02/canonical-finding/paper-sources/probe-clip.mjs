// РЕД.104 probe: what the sheet cuts off.
// usage: node w32-clip.mjs PORT TAG
// At the real paper measure (680 CSS px = 180mm) it records every visible element
// whose content is wider than its own clipped box, every box that reaches past the
// sheet edge, and the full visible text — so the PDF can be asked which of those
// words actually reached the paper.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "/tmp/w32";
mkdirSync(`${OUT}/pdf`, { recursive: true });
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["pilot", "/films/pilot-film"],
  ["second", "/films/second-fixture"], ["methodology", "/methodology"], ["home", "/"],
  ["films", "/films"], ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const [port, tag] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
for (const [name, path] of ROUTES) {
  const view = Number(process.env.W32_VIEW || 680);
  const motion = process.env.W32_MOTION === "no-preference" ? "no-preference" : "reduce";
  const page = await browser.newPage({ viewport: { width: view, height: 900 }, reducedMotion: motion });
  await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(500);
  const pdf = await page.pdf({ format: "A4", printBackground: false });
  writeFileSync(`${OUT}/pdf/${tag}-${name}.pdf`, pdf);
  const dom = await page.evaluate(() => {
    const vis = (el) => el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true });
    const chain = (el) => {
      const out = [];
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        out.push(n.tagName.toLowerCase() + (n.className ? "." + String(n.className).trim().split(/\s+/).slice(0, 2).join(".") : ""));
        if (out.length >= 6) break;
      }
      return out.join(" < ");
    };
    const docW = document.documentElement.clientWidth;
    const clipped = [];
    const pastEdge = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!vis(el)) continue;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const ox = s.overflowX;
      const cuts = ox === "hidden" || ox === "clip" || ox === "auto" || ox === "scroll";
      const over = el.scrollWidth - el.clientWidth;
      if (cuts && over > 1 && el.clientWidth > 0) {
        clipped.push({ chain: chain(el), over, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
          overflowX: ox, left: Math.round(r.left), right: Math.round(r.right),
          text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120) });
      }
      if (r.right > docW + 1) {
        pastEdge.push({ chain: chain(el), right: Math.round(r.right), width: Math.round(r.width),
          overflowX: ox, text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120) });
      }
    }
    // Text the paper is meant to carry: a screen-reader-only string is clipped to
    // 1px by design and lives in the accessibility tree, not on the sheet.
    const clone = document.body.cloneNode(true);
    for (const el of clone.querySelectorAll(".visuallyHidden")) el.remove();
    const holder = document.createElement("div");
    holder.style.cssText = "position:absolute;left:-99999px;top:0;width:" + docW + "px";
    holder.appendChild(clone);
    document.body.appendChild(holder);
    const textPaper = clone.innerText;
    holder.remove();
    const scrollers = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!vis(el)) continue;
      const ox = getComputedStyle(el).overflowX;
      if (ox !== "auto" && ox !== "scroll") continue;
      scrollers.push({ chain: chain(el), overflowX: ox, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth });
    }
    return { docW, scrollWidth: document.documentElement.scrollWidth,
      clipped, pastEdge, scrollers, text: document.body.innerText, textPaper };
  });
  writeFileSync(`${OUT}/dom-${name}-${tag}.json`, JSON.stringify(dom, null, 1));
  console.log(`${name.padEnd(14)} docW ${dom.docW} scrollW ${dom.scrollWidth} clipped ${String(dom.clipped.length).padStart(3)} pastEdge ${String(dom.pastEdge.length).padStart(3)}`);
  await page.close();
}
await browser.close();
