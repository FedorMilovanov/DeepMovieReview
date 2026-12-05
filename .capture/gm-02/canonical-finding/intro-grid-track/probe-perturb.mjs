// W42 — perturbation. Decompose the cure and prove each half is necessary.
// The independent variable is the INJECTED grid-template-columns value; the
// used track is only ever read back as a consequence.
//
//   step 0  shipped auto track          -> track == H1 min-content, loss
//   step 1  bare `1fr`                -> STILL the min-content floor, loss
//   step 2  minmax(0,1fr), no wrap    -> track pinned, but the word overflows
//                                        the item instead, loss
//   step 3  minmax(0,1fr) + break-word-> loss 0
//   step 4  minmax(0,1fr) + anywhere  -> loss 0 (alternative)
//
// Step 0 also checks the mechanism identity: the used auto track equals the
// longest word's width measured independently with a nowrap probe.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w42"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3239";
const CASES = [
  ["living-frame", "/labs/living-frame", 320, 3],
  ["six-lenses", "/labs/six-lenses", 320, 2],
  ["moral-lens", "/labs/moral-lens", 320, 2],
  ["scene-autopsy", "/labs/scene-autopsy", 320, 2],
  ["narrative", "/labs/narrative-permission", 320, 2],
  ["observatory", "/labs/relationship-observatory", 320, 1.5],
];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const [route, path, width, zoom] of CASES) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(1600);
  await page.evaluate((z) => {
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== "none") el.style.animation = "none";
      if (cs.transitionDuration !== "0s") el.style.transition = "none";
    }
    const s = document.createElement("style");
    s.textContent = "*{content-visibility:visible !important;}";
    document.head.appendChild(s);
    document.documentElement.style.fontSize = (16 * z) + "px";
  }, zoom);
  await page.waitForTimeout(400);

  const measure = (cols, wrap) => page.evaluate(async ({ cols, wrap }) => {
    let tag = document.getElementById("dmr-perturb");
    if (!tag) { tag = document.createElement("style"); tag.id = "dmr-perturb"; document.head.appendChild(tag); }
    tag.textContent = cols === null ? "" :
      `header[class$="_intro"]{grid-template-columns:${cols} !important;overflow-wrap:${wrap} !important;}`;
    void document.body.offsetHeight;
    await new Promise((r) => setTimeout(r, 160));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const intro = [...document.querySelectorAll("header")].find((h) => /_intro$/.test(String(h.className || "")));
    const cs = getComputedStyle(intro);
    const docW = document.documentElement.clientWidth;
    const track = parseFloat(cs.gridTemplateColumns);
    let lost = 0;
    const w = document.createTreeWalker(intro, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const t = n.textContent || ""; if (!t.trim()) continue;
      if (!n.parentElement?.checkVisibility({ checkVisibilityCSS: true })) continue;
      const r = document.createRange();
      for (let i = 0; i < t.length; i++) {
        if (!t[i].trim()) continue;
        r.setStart(n, i); r.setEnd(n, i + 1);
        const rb = r.getBoundingClientRect();
        if (rb.width === 0 && rb.height === 0) continue;
        if (rb.right > docW + 0.5 || rb.left < -0.5) lost++;
      }
    }
    return { track: +track.toFixed(2), introW: +intro.getBoundingClientRect().width.toFixed(2), lost };
  }, { cols, wrap });

  // independent min-content of the heading: widest unbreakable word, nowrap probe
  const word = await page.evaluate(() => {
    const intro = [...document.querySelectorAll("header")].find((h) => /_intro$/.test(String(h.className || "")));
    const h1 = intro.querySelector("h1");
    const kc = getComputedStyle(h1);
    let best = { w: 0, word: "" };
    // min-content is the widest UNBREAKABLE SEGMENT, not the widest word:
    // a hyphenated token like "good-to-bad" may break after each hyphen, so its
    // contribution is max("good-", "to-", "bad"). Measuring whole words made
    // the narrative lab look like a mechanism mismatch when it was not.
    const segments = [];
    for (const t of (h1.textContent || "").split(/\s+/).filter(Boolean)) {
      const parts = t.split(/(?<=-)/);
      for (const s of parts) if (s) segments.push(s);
    }
    for (const t of segments) {
      const p = document.createElement("span");
      p.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${kc.font};letter-spacing:${kc.letterSpacing};text-transform:${kc.textTransform};font-kerning:${kc.fontKerning};`;
      p.textContent = t;
      document.body.appendChild(p);
      const w = p.getBoundingClientRect().width;
      p.remove();
      if (w > best.w) best = { w: +w.toFixed(2), word: t };
    }
    return best;
  });

  const s0 = await measure(null, "normal");
  const s1 = await measure("1fr", "normal");
  const s2 = await measure("minmax(0, 1fr)", "normal");
  const s3 = await measure("minmax(0, 1fr)", "break-word");
  const s4 = await measure("minmax(0, 1fr)", "anywhere");
  const rec = { route, width, zoom, longestWord: word.word, longestWordPx: word.w,
                autoTrack: s0.track, introW: s0.introW,
                mechanismIdentity: Math.abs(s0.track - word.w) < 1.5,
                steps: { auto: s0, bare1fr: s1, pinnedNoWrap: s2, pinnedBreakWord: s3, pinnedAnywhere: s4 } };
  out.push(rec);
  console.log(`${route.padEnd(14)} ${width}/z${zoom} word="${word.word}" ${word.w}px  autoTrack=${s0.track} identity=${rec.mechanismIdentity}`);
  console.log(`     auto lost=${s0.lost} | 1fr track=${s1.track} lost=${s1.lost} | pinned nowrap track=${s2.track} lost=${s2.lost} | +break-word lost=${s3.lost} | +anywhere lost=${s4.lost}`);
  await page.close();
}
writeFileSync(`${OUT}/perturb.json`, JSON.stringify(out, null, 1));
console.log(`\nCASES: ${out.length}`);
console.log(`  mechanism identity (auto track == longest word): ${out.filter(x=>x.mechanismIdentity).length}/${out.length}`);
console.log(`  bare 1fr still loses:                            ${out.filter(x=>x.steps.bare1fr.lost>0).length}/${out.length}`);
console.log(`  pinned but nowrap still loses:                   ${out.filter(x=>x.steps.pinnedNoWrap.lost>0).length}/${out.length}`);
console.log(`  pinned + break-word cured:                       ${out.filter(x=>x.steps.pinnedBreakWord.lost===0).length}/${out.length}`);
console.log(`  pinned + anywhere cured:                         ${out.filter(x=>x.steps.pinnedAnywhere.lost===0).length}/${out.length}`);
await br.close();
