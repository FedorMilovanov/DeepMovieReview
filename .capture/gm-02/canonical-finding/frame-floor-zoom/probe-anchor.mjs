// W41 — in-page anchor landing under the sticky header.
// The shell header is position:sticky (shell/header.css:24). Several owners set
// scroll-margin-top, but not necessarily all anchor targets. Click every in-page
// link and measure where the target actually lands relative to the header's
// bottom edge. A target that lands ABOVE that edge is hidden behind the header.
//
// This is distinct from the cold deep-link defect (#167): here the page is
// already loaded and settled, and the navigation is a real user click.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w41"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3230";
const TAG = process.argv[3] || "base";
const WIDTHS = [390, 1280];
const ROUTES = [
  ["truman", "/films/the-truman-show"], ["making", "/films/the-truman-show/making"],
  ["fast", "/films/the-fast-and-the-furious"], ["methodology", "/methodology"],
  ["home", "/"], ["films", "/films"],
  ["living-frame", "/labs/living-frame"], ["six-lenses", "/labs/six-lenses"],
  ["moral-lens", "/labs/moral-lens"], ["scene-autopsy", "/labs/scene-autopsy"],
  ["narrative", "/labs/narrative-permission"], ["observatory", "/labs/relationship-observatory"],
];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const [route, path] of ROUTES) {
  for (const width of WIDTHS) {
    const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(1800);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (cs.animationName !== "none") el.style.animation = "none";
        if (cs.transitionDuration !== "0s") el.style.transition = "none";
      }
      // deterministic instant scrolling so the measurement is not a moving target
      const s = document.createElement("style");
      s.textContent = "html{scroll-behavior:auto !important;}";
      document.head.appendChild(s);
    });
    await page.waitForTimeout(700);
    const links = await page.evaluate(() => {
      const out = [];
      for (const a of document.querySelectorAll('a[href^="#"]')) {
        const id = decodeURIComponent(a.getAttribute("href").slice(1));
        if (!id) continue;
        if (!a.checkVisibility({ checkVisibilityCSS: true })) continue;
        out.push({ id, text: (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) });
      }
      return out;
    });
    for (const l of links) {
      const r = await page.evaluate(async ({ route, width, id, text }) => {
        const target = document.getElementById(id);
        if (!target) return { route, width, id, text, missing: true };
        const header = document.querySelector('[class*="siteHeader"], header');
        const hb = header ? header.getBoundingClientRect() : null;
        const hcs = header ? getComputedStyle(header) : null;
        const sticky = hcs && hcs.position === "sticky";
        window.scrollTo(0, 0);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        // a real activation of the fragment link
        const a = [...document.querySelectorAll('a[href^="#"]')]
          .find((x) => decodeURIComponent(x.getAttribute("href").slice(1)) === id);
        if (a) a.click(); else location.hash = "#" + id;
        await new Promise((r) => setTimeout(r, 450));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const tb = target.getBoundingClientRect();
        const headerBottom = sticky && hb ? hb.bottom : 0;
        const tcs = getComputedStyle(target);
        return { route, width, id, text,
                 targetTop: +tb.top.toFixed(1), targetH: +tb.height.toFixed(1),
                 headerBottom: +headerBottom.toFixed(1), sticky,
                 scrollMarginTop: tcs.scrollMarginTop, scrollMarginBlockStart: tcs.scrollMarginBlockStart,
                 overlap: +(headerBottom - tb.top).toFixed(1),
                 hiddenBehindHeader: sticky && tb.top < headerBottom - 0.5,
                 scrollY: +window.scrollY.toFixed(1),
                 targetTag: target.tagName, targetCls: String(target.className || "").slice(0, 40) };
      }, { route, width, ...l });
      rows.push(r);
    }
    const mine = rows.filter((x) => x.route === route && x.width === width && !x.missing);
    const bad = mine.filter((x) => x.hiddenBehindHeader);
    console.log(`${route.padEnd(14)} ${String(width).padStart(4)} anchors=${String(mine.length).padStart(3)} hidden=${String(bad.length).padStart(3)}` +
      (bad.length ? `  worst=${Math.max(...bad.map(x=>x.overlap)).toFixed(1)}px  e.g. #${bad[0].id}` : ""));
    await page.close();
  }
}
writeFileSync(`${OUT}/anchor-${TAG}.json`, JSON.stringify({ tag: TAG, rows }, null, 1));
const bad = rows.filter((x) => x.hiddenBehindHeader);
console.log(`\nANCHORS: ${rows.length}; MISSING TARGETS: ${rows.filter(x=>x.missing).length}; HIDDEN BEHIND HEADER: ${bad.length}`);
for (const b of bad.slice(0, 25))
  console.log(`  ${b.route}@${b.width} #${b.id} top=${b.targetTop} headerBottom=${b.headerBottom} overlap=${b.overlap} scrollMarginTop=${b.scrollMarginTop} ${b.targetTag}.${b.targetCls}`);
await br.close();
