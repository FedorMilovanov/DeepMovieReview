import { chromium } from "playwright-core";
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const page = await br.newPage({ viewport: { width: 320, height: 900 }, reducedMotion: "reduce" });
await page.goto("http://127.0.0.1:3234/labs/six-lenses", { waitUntil: "load" });
await page.waitForTimeout(1700);
const r = await page.evaluate(async () => {
  for (const el of document.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (cs.animationName !== "none") el.style.animation = "none";
    if (cs.transitionDuration !== "0s") el.style.transition = "none";
  }
  document.documentElement.style.fontSize = "32px";
  void document.body.offsetHeight;
  await new Promise((r) => setTimeout(r, 350));
  const intro = [...document.querySelectorAll("header")].find((h) => /_intro$/.test(String(h.className || "")));
  const cs = getComputedStyle(intro);
  const b = intro.getBoundingClientRect();
  const items = [...intro.children].map((k) => {
    const kc = getComputedStyle(k);
    const kb = k.getBoundingClientRect();
    // longest unbreakable token
    const words = (k.textContent || "").split(/\s+/).filter(Boolean);
    const longest = words.sort((a, c) => c.length - a.length)[0] || "";
    const probe = document.createElement("span");
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${kc.font};letter-spacing:${kc.letterSpacing};text-transform:${kc.textTransform};`;
    probe.textContent = longest;
    document.body.appendChild(probe);
    const lw = probe.getBoundingClientRect().width;
    probe.remove();
    return { tag: k.tagName, cls: String(k.className || "").slice(0, 30),
             w: +kb.width.toFixed(2), minWidth: kc.minWidth, width: kc.width,
             fontSize: kc.fontSize, letterSpacing: kc.letterSpacing, textTransform: kc.textTransform,
             whiteSpace: kc.whiteSpace, overflowWrap: kc.overflowWrap, wordBreak: kc.wordBreak,
             longest, longestPx: +lw.toFixed(2),
             text: (k.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60) };
  });
  return { introW: +b.width.toFixed(2), gridTemplateColumns: cs.gridTemplateColumns,
           display: cs.display, width: cs.width, minWidth: cs.minWidth,
           gutter: getComputedStyle(document.documentElement).getPropertyValue("--gutter"),
           containerMax: getComputedStyle(document.documentElement).getPropertyValue("--container-max"),
           items };
});
console.log(JSON.stringify(r, null, 1));
await br.close();
