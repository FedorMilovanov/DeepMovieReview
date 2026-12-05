// W41 — РЕД.113 loss sweep for the six-lenses diagram frame.
// The frame carries absolutely-positioned annotations whose type is in rem, but
// its height floor is in px. Text-only zoom (WCAG 1.4.4) grows the type and not
// the floor, so overflow:hidden cuts the tail of the annotation.
// Sweep width x zoom x lens tab and count characters painted below the frame's
// padding box. Also reports the frame's used height so the fix can be shown to
// be value-preserving at zoom 1.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const OUT = "/tmp/w41"; mkdirSync(OUT, { recursive: true });
const PORT = process.argv[2] || "3230";
const TAG = process.argv[3] || "base";
const CSS = process.argv[4] || "";
const WIDTHS = [320, 390, 680, 681, 768, 860, 1024, 1080, 1081, 1200, 1440];
const ZOOMS = [1, 1.5, 2, 2.5, 3];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const rows = [];
for (const width of WIDTHS) {
  const page = await br.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`http://127.0.0.1:${PORT}/labs/six-lenses`, { waitUntil: "load" });
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("details")) d.open = true;
    for (const el of document.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (cs.animationName !== "none") el.style.animation = "none";
      if (cs.transitionDuration !== "0s") el.style.transition = "none";
    }
    const s = document.createElement("style");
    s.textContent = "*{content-visibility:visible !important;}";
    document.head.appendChild(s);
  });
  if (CSS) await page.addStyleTag({ content: CSS });
  const tabs = await page.evaluate(() =>
    [...document.querySelectorAll('[role="tab"]')].map((t) => (t.textContent || "").replace(/\s+/g, " ").trim().slice(0, 24)));
  for (const zoom of ZOOMS) {
    await page.evaluate((z) => {
      document.documentElement.style.fontSize = (16 * z) + "px";
      void document.body.offsetHeight;
    }, zoom);
    for (let ti = 0; ti < tabs.length; ti++) {
      const r = await page.evaluate(async ({ width, zoom, ti, tab }) => {
        const t = [...document.querySelectorAll('[role="tab"]')][ti];
        if (t) t.click();
        await new Promise((r) => setTimeout(r, 260));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const fr = [...document.querySelectorAll("div")].find((d) => /_frame$/.test(String(d.className || "")));
        if (!fr) return null;
        const cs = getComputedStyle(fr);
        const b = fr.getBoundingClientRect();
        const bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
        const bottom = b.bottom - bb, top = b.top + bt;
        let lost = 0, kept = 0, lostText = "";
        const w = document.createTreeWalker(fr, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          const txt = n.textContent || "";
          if (!txt.trim()) continue;
          const el = n.parentElement;
          if (!el || !el.checkVisibility({ checkVisibilityCSS: true })) continue;
          let hid = false;
          for (let a = el; a && a !== fr.parentElement; a = a.parentElement) {
            const ac = getComputedStyle(a);
            if (/visuallyHidden|srOnly/.test(String(a.className || "")) ||
                ac.visibility === "hidden" || ac.display === "none" || ac.opacity === "0") { hid = true; break; }
          }
          if (hid) continue;
          const rng = document.createRange();
          for (let i = 0; i < txt.length; i++) {
            if (!txt[i].trim()) continue;
            rng.setStart(n, i); rng.setEnd(n, i + 1);
            const rb = rng.getBoundingClientRect();
            if (rb.width === 0 && rb.height === 0) continue;
            if (rb.bottom > bottom + 0.5 || rb.top < top - 0.5) { lost++; lostText += txt[i]; }
            else kept++;
          }
        }
        return { width, zoom, tab, lens: ti, minHeight: cs.minHeight,
                 usedH: +b.height.toFixed(2), scrollH: fr.scrollHeight, clientH: fr.clientHeight,
                 over: fr.scrollHeight - fr.clientHeight, lost, kept,
                 lostText: lostText.slice(0, 70) };
      }, { width, zoom, ti, tab: tabs[ti] });
      if (r) rows.push(r);
    }
  }
  const mine = rows.filter((x) => x.width === width);
  const bad = mine.filter((x) => x.lost > 0);
  console.log(`width=${String(width).padStart(5)} cases=${mine.length} losing=${String(bad.length).padStart(2)}` +
    (bad.length ? `  worst=${Math.max(...bad.map(x=>x.lost))} chars  e.g. z=${bad[0].zoom} ${bad[0].tab} "${bad[0].lostText.slice(0,30)}"` : ""));
  await page.close();
}
writeFileSync(`${OUT}/loss-${TAG}.json`, JSON.stringify({ tag: TAG, css: CSS, rows }, null, 1));
const bad = rows.filter((x) => x.lost > 0);
console.log(`\nCASES: ${rows.length}; LOSING: ${bad.length}; TOTAL CHARS LOST: ${bad.reduce((a,x)=>a+x.lost,0)}`);
const byZoom = {};
for (const b of bad) byZoom[b.zoom] = (byZoom[b.zoom] || 0) + 1;
console.log("by zoom:", JSON.stringify(byZoom));
await br.close();
