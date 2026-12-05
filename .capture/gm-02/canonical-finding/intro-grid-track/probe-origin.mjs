// W42 — find the ORIGIN of the horizontal overflow, not its victims.
// If one box cannot shrink below the track, every sibling inherits the widened
// container and their text runs past the viewport too. The origin is an element
// whose own border box is wider than its parent's CONTENT box, and which has no
// such child of its own (i.e. the deepest such element).
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w42"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3234";
const TAG = process.argv[3] || "base";
const CASES = [["truman", "/films/the-truman-show", 320, 2],
               ["truman", "/films/the-truman-show", 320, 1.5],
               ["home", "/", 320, 2],
               ["observatory", "/labs/relationship-observatory", 320, 1.5],
               ["moral-lens", "/labs/moral-lens", 320, 2],
               ["six-lenses", "/labs/six-lenses", 320, 2],
               ["second", "/films/second-fixture", 320, 3]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const [route, path, width, zoom] of CASES) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(1600);
  const r = await page.evaluate(async ({ route, width, zoom }) => {
    for (const d of document.querySelectorAll("details")) d.open = true;
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== "none") el.style.animation = "none";
      if (cs.transitionDuration !== "0s") el.style.transition = "none";
    }
    const s = document.createElement("style");
    s.textContent = "*{content-visibility:visible !important;}";
    document.head.appendChild(s);
    document.documentElement.style.fontSize = (16 * zoom) + "px";
    void document.body.offsetHeight;
    await new Promise((r) => setTimeout(r, 300));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const docW = document.documentElement.clientWidth;
    const desc = (el) => el.tagName + (String(el.className || "") ? "." + String(el.className).slice(0, 46) : "");
    const contentBox = (el) => {
      const cs = getComputedStyle(el); const b = el.getBoundingClientRect();
      return { left: b.left + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.paddingLeft) || 0),
               right: b.right - (parseFloat(cs.borderRightWidth) || 0) - (parseFloat(cs.paddingRight) || 0),
               width: b.width - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.paddingLeft) || 0)
                            - (parseFloat(cs.borderRightWidth) || 0) - (parseFloat(cs.paddingRight) || 0) };
    };
    const wide = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!el.checkVisibility({ checkVisibilityCSS: true })) continue;
      const b = el.getBoundingClientRect();
      if (b.width <= 1) continue;
      const p = el.parentElement;
      if (!p) continue;
      const pb = contentBox(p);
      const cs = getComputedStyle(el);
      if (cs.position === "absolute" || cs.position === "fixed") continue;
      const over = b.width - pb.width;
      if (over > 1) {
        const kidsWider = [...el.children].some((k) => {
          if (!k.checkVisibility({ checkVisibilityCSS: true })) return false;
          const kc = getComputedStyle(k);
          if (kc.position === "absolute" || kc.position === "fixed") return false;
          return k.getBoundingClientRect().width > contentBox(el).width + 1;
        });
        wide.push({ el: desc(el), width: +b.width.toFixed(2), parentContent: +pb.width.toFixed(2),
                    over: +over.toFixed(2), parent: desc(p), deepest: !kidsWider,
                    minWidth: cs.minWidth, widthDecl: cs.width, whiteSpace: cs.whiteSpace,
                    display: cs.display, flex: cs.flex, gridCol: cs.gridColumn,
                    text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 44) });
      }
    }
    // ancestor chain of the first deepest origin
    const origins = wide.filter((x) => x.deepest);
    return { route, width, zoom, docW, docScrollW: document.documentElement.scrollWidth,
             wideCount: wide.length, originCount: origins.length,
             origins: origins.slice(0, 12), wide: wide.slice(0, 12) };
  }, { route, width, zoom });
  out.push(r);
  console.log(`\n=== ${route}@${width}/z${zoom} docW=${r.docW} scrollW=${r.docScrollW} wide=${r.wideCount} origins=${r.originCount} ===`);
  for (const o of r.origins.slice(0, 6))
    console.log(`  ${o.el}  w=${o.width} parentContent=${o.parentContent} over=${o.over} minW=${o.minWidth} width=${o.widthDecl} ws=${o.whiteSpace} disp=${o.display}\n     parent=${o.parent} text="${o.text}"`);
  await page.close();
}
writeFileSync(`${OUT}/origin-${TAG}.json`, JSON.stringify(out, null, 1));
await br.close();
