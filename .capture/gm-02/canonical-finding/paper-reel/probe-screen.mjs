// РЕД.104 — screen A/B plus the carousel's behaviour, which must survive.
// usage: node w32-screen.mjs PORT_A PORT_B
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "/tmp/w32/screen"; mkdirSync(OUT, { recursive: true });
const ROUTES = [["truman","/films/the-truman-show"],["fast","/films/the-fast-and-the-furious"],
 ["pilot","/films/pilot-film"],["second","/films/second-fixture"],["methodology","/methodology"],
 ["home","/"],["films","/films"],["observatory","/labs/relationship-observatory"],
 ["six-lenses","/labs/six-lenses"],["living-frame","/labs/living-frame"]];
const br = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox","--force-prefers-reduced-motion"] });
const behaviour = [];
for (const [port, side] of [[process.argv[2] || "3225", "a"], [process.argv[3] || "3248", "b"]]) {
  for (const [name, path] of ROUTES) for (const w of [390, 1440]) {
    const ctx = await br.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    const response = await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    await page.evaluate(`window.scrollTo({top:0,behavior:"instant"})`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/w32-${name}-${w}-${side}.png` });
    if (name === "home") {
      const before = await page.evaluate(() => {
        const t = document.querySelector(".coverReelTrack");
        const s = getComputedStyle(t);
        return { overflowX: s.overflowX, display: s.display, snap: s.scrollSnapType,
          cw: t.clientWidth, sw: t.scrollWidth, left: Math.round(t.scrollLeft) };
      });
      // the next-cover button must still move the track
      await page.evaluate(() => document.querySelector(".coverReelTrack").scrollIntoView({ block: "center", behavior: "instant" }));
      await page.waitForTimeout(400);
      const buttons = await page.$$(".coverReelNav button");
      if (buttons[1]) { await buttons[1].click(); await page.waitForTimeout(1200); }
      const after = await page.evaluate(() => {
        const t = document.querySelector(".coverReelTrack");
        return { left: Math.round(t.scrollLeft), disabledEnd: document.querySelectorAll(".coverReelNav button")[1]?.disabled };
      });
      behaviour.push({ side, width: w, status: response?.status(), ...before, afterLeft: after.left,
        moved: after.left - before.left, endDisabled: after.disabledEnd });
    }
    await ctx.close();
  }
}
writeFileSync("/tmp/w32/reel-behaviour.json", JSON.stringify(behaviour, null, 1));
for (const b of behaviour) console.log(`side ${b.side} ${String(b.width).padStart(4)} HTTP ${b.status} overflow ${b.overflowX} display ${b.display} snap ${b.snap} ${b.cw}/${b.sw} moved ${b.moved}px endDisabled ${b.endDisabled}`);
console.log("shots done");
await br.close();
