/** Measure prefers-reduced-motion on real routes (R49 / D58).
 *
 * Counts nothing by itself: an animation only fails when its measured keyframes
 * move perceptibly, or when it repeats forever. The verdict-core optics settle
 * (opacity 0.680034 -> 0.68, rotate 0.000387deg -> 0deg over 12 s) is therefore
 * reported as stillness, while a real translate or an infinite loop is a defect.
 *
 * A positive control is injected on every route: a synthetic element with a
 * 40px translate and infinite repeat must be detected. An audit that cannot
 * find planted motion is not evidence of stillness.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { perceptibleMotion, verifyMotionControl } from "./lib/motion-contract.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3212").replace(/\/$/, "");
const dir = resolve(process.env.MOTION_AUDIT_DIR ?? "browser-audit/reduced-motion");
mkdirSync(dir, { recursive: true });
const routes = (process.env.MOTION_ROUTES ?? "/,/films,/films/the-truman-show,/films/the-truman-show/article?spoilers=full,/films/the-truman-show/making").split(",");

const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const report = { base, routes: [], violations: [], controls: [], completed: false };

const sample = () => document.getAnimations().map(a => ({
  name: a.animationName ?? a.constructor.name,
  state: a.playState,
  duration: a.effect?.getTiming?.().duration ?? 0,
  iterations: a.effect?.getTiming?.().iterations ?? 1,
  target: `${a.effect?.target?.tagName?.toLowerCase() ?? "?"}.${(typeof a.effect?.target?.className === "string" ? a.effect.target.className : "").slice(0, 60)}`,
  keyframes: (a.effect?.getKeyframes?.() ?? []).map(k => {
    const out = {};
    for (const [key, value] of Object.entries(k)) {
      if (!["offset", "computedOffset", "easing", "composite"].includes(key)) out[key] = value;
    }
    return out;
  }),
}));

try {
  for (const route of routes) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto(base + route, { waitUntil: "load", timeout: 60000 });
    await page.waitForTimeout(2200);
    const top = await page.evaluate(sample);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1200);
    const bottom = await page.evaluate(sample);
    const media = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
    assert.equal(media, true, `${route}: the reduced-motion context was not applied`);

    const seen = new Map();
    for (const a of [...top, ...bottom]) seen.set(`${a.target}|${a.name}|${JSON.stringify(a.keyframes)}`, a);
    const moving = [...seen.values()].filter(a => a.state === "running")
      .map(a => ({ ...a, verdict: perceptibleMotion(a) }))
      .filter(a => a.verdict.perceptible);
    for (const a of moving) report.violations.push({ route, target: a.target, name: a.name, reasons: a.verdict.reasons });

    // Positive control: plant real motion and require the detector to find it.
    const control = await page.evaluate(() => {
      const el = document.createElement("div");
      el.setAttribute("data-motion-control", "true");
      el.style.cssText = "position:fixed;left:0;top:0;width:8px;height:8px;opacity:0.5";
      document.body.append(el);
      el.animate([{ transform: "translateY(0px)" }, { transform: "translateY(40px)" }], { duration: 900, iterations: Infinity });
      const planted = document.getAnimations().filter(a => a.effect?.target?.dataset?.motionControl === "true");
      return planted.map(a => ({
        iterations: a.effect.getTiming().iterations,
        keyframes: a.effect.getKeyframes().map(k => ({ transform: k.transform })),
      }));
    });
    const detected = control.map(c => perceptibleMotion({ ...c, duration: 900 }));
    verifyMotionControl(control, detected);
    report.controls.push({ route, planted: control.length, detected: true, reasons: detected.flatMap(d => d.reasons) });

    report.routes.push({ route, animations: seen.size, running: [...seen.values()].filter(a => a.state === "running").length,
      perceptible: moving.length, settled: [...seen.values()].filter(a => a.state === "running").length - moving.length });
    console.log(`PASS ${route}: ${moving.length} perceptible, ${report.routes.at(-1).settled} settled, control detected`);
    await context.close();
  }
  report.completed = true;
} finally {
  writeFileSync(`${dir}/results.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
if (report.violations.length > 0) {
  console.error(`FAIL reduced motion: ${report.violations.length} perceptible animation(s) under reduce`);
  process.exit(1);
}
console.log(`Reduced motion: ${report.routes.length} routes, 0 perceptible animations, ${report.controls.length} controls detected.`);
