// РЕД.105 — the focused contour, measured in the focused state.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync("/tmp/w33/focus", { recursive: true });
const [port, tag] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const out = [];
for (const [name, path, sel] of [
  ["making", "/films/the-truman-show/making", ".productionSourceEntry a"],
  ["lab", "/labs/living-frame", "a.microLabel"],
  ["truman", "/films/the-truman-show", ".articleHeaderLinks a.microLabel"],
]) {
  const p = await b.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce" });
  await p.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
  await p.waitForTimeout(1800);
  await p.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: "center", behavior: "instant" }), sel);
  await p.keyboard.press("Tab");
  const info = await p.evaluate((sel) => {
    const el = document.querySelector(sel);
    el.focus();
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { fv: el.matches(":focus-visible"), active: document.activeElement === el,
      outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`, offset: s.outlineOffset,
      pad: s.paddingBlock, box: [Math.round(r.width), Math.round(r.height)],
      top: Math.round(r.top + scrollY), text: (el.textContent || "").trim().slice(0, 30) };
  }, sel);
  await p.waitForTimeout(900);
  const settled = await p.evaluate((sel) => { const el = document.querySelector(sel); const s = getComputedStyle(el);
    return { outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`, offset: s.outlineOffset, transition: s.transitionProperty + " " + s.transitionDuration }; }, sel);
  info.settled = settled;
  writeFileSync(`/tmp/w33/focus/${name}-${tag}.png`, await p.screenshot());
  out.push({ name, ...info });
  console.log(tag.padEnd(7), name.padEnd(8), JSON.stringify(info));
  await p.close();
}
writeFileSync(`/tmp/w33/focus-${tag}.json`, JSON.stringify(out, null, 1));
await b.close();
