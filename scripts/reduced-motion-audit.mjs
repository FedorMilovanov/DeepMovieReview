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
 *
 * R56 / D71 — three measured blind spots are closed here. The route family now
 * includes the discovered labs; every route is also measured WHILE its controls
 * are driven, because ambient sampling cannot see interaction-triggered motion;
 * and a geometry recorder measures cumulative travel, because a slow rAF loop
 * produces sub-threshold per-frame steps (measured: 40px of travel under reduce,
 * 42 registry entries, zero perceptible verdicts). Two more planted controls
 * guard the new phases: one that only moves when triggered, one that moves in
 * sub-threshold steps. A run that misses either is not evidence of stillness.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { perceptibleMotion, verifyMotionControl } from "./lib/motion-contract.mjs";
import { discoverLabs } from "./lib/lab-routes.mjs";
import { interactionsFor, geometryMotion, verifyGeometryControls, recordMotionGeometry,
  plantMotionControls, removeMotionControls } from "./lib/motion-interactions.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3212").replace(/\/$/, "");
const dir = resolve(process.env.MOTION_AUDIT_DIR ?? "browser-audit/reduced-motion");
mkdirSync(dir, { recursive: true });
const MAIN_ROUTES = "/,/films,/films/the-truman-show,/films/the-truman-show/article?spoilers=full,/films/the-truman-show/making";
// The labs are discovered, never remembered: a new lab is measured the day it lands.
const routes = (process.env.MOTION_ROUTES ?? [MAIN_ROUTES, discoverLabs().join(",")].join(",")).split(",");

const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const report = { base, routes: [], violations: [], controls: [], geometryViolations: [], geometryControls: [],
  interactions: [], unstable: [], completed: false };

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
    // ── R56 / D71: drive the route's own controls and watch geometry while they run.
    await page.evaluate(plantMotionControls, { travelPx: 40, slowDurationMs: 2000 });
    const observe = (samples, intervalMs) => page.evaluate(recordMotionGeometry,
      // Every element this audit plants is a control, including the registry
      // control above: it loops forever by design and must not be reported as a
      // product mover. Missing it produced two phantom "violations" on the first
      // run of the geometry phase.
      { samples, intervalMs, controlSelectors: ["[data-motion-control]", "[data-motion-trigger-control]", "[data-motion-slow-control]"] });
    const judge = (observation) => {
      const movers = [];
      for (const track of observation.tracks) {
        const verdict = geometryMotion(track.positions);
        if (verdict.moves) movers.push({ target: track.target, context: track.context, control: track.control, controlKind: track.controlKind, ...verdict });
      }
      return movers;
    };

    // Non-lab routes get a generic plan built from the product's own markers:
    // ARIA toggles, and the pointer-interactive tilt surfaces. Under `reduce` the
    // product marks every tilt surface `data-tilt-surface="off"`, so this finds
    // none today — the step exists so that a future change which leaves them on
    // is hovered and measured instead of assumed still.
    const steps = route.startsWith("/labs/") ? interactionsFor(route) : await page.evaluate(() => [
      ...[...document.querySelectorAll("[aria-pressed],[aria-expanded],[role=tab]")]
        .filter(el => el.getClientRects().length && !el.disabled)
        .slice(0, 3)
        .map((el, index) => ({ kind: "toggle", index, label: `${el.tagName.toLowerCase()}[${el.getAttribute("aria-pressed") ?? el.getAttribute("aria-expanded") ?? el.getAttribute("role")}]` })),
      ...[...document.querySelectorAll('[data-tilt-surface="on"]')].slice(0, 2)
        .map((el, index) => ({ kind: "hover", selector: '[data-tilt-surface="on"]', nth: index, label: "pointer-interactive tilt surface" })),
    ]);
    const interaction = { route, steps: [] };
    for (const step of steps) {
      if (step.kind !== "toggle") {
        const target = page.locator(step.selector).nth(step.nth ?? 0);
        if (await target.count() > 0) await target.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(150);
      }
      const observation = observe(10, 70);
      if (step.kind === "toggle") {
        await page.evaluate(index => [...document.querySelectorAll("[aria-pressed],[aria-expanded],[role=tab]")]
          .filter(el => el.getClientRects().length && !el.disabled)[index]?.click(), step.index);
      } else {
        const locator = page.locator(step.selector).nth(step.nth ?? 0);
        if (await locator.count() === 0) { interaction.steps.push({ ...step, missing: true }); await observation; continue; }
        if (step.kind === "click") await locator.click({ timeout: 5000 });
        else await locator.hover({ timeout: 5000 });
      }
      let observed = await observation;
      // A scroll during the window moves every in-flow box and no fixed box; no
      // single compensation is right for both. Re-measure on a settled viewport.
      if (observed.scrolled.some(delta => delta !== 0)) {
        const retry = observe(10, 70);
        await page.waitForTimeout(250);
        observed = await retry;
      }
      if (observed.scrolled.some(delta => delta !== 0)) {
        report.unstable.push({ route, step: step.label, scrolled: observed.scrolled });
        interaction.steps.push({ ...step, unstable: true, scrolled: observed.scrolled });
        continue;
      }
      const movers = judge(observed);
      const product = movers.filter(m => !m.control);
      for (const m of product) report.geometryViolations.push({ route, step: step.label, target: m.target, context: m.context,
        first: m.positions?.[0] ?? null, reasons: m.reasons });
      interaction.steps.push({ ...step, tracked: observed.tracks.length, samples: observed.samples,
        movers: product.length, travel: product.map(m => Number(m.travel.toFixed(3))) });
    }

    // Control C1 — motion that only exists once something is triggered.
    await page.evaluate(() => scrollTo({ top: scrollY, behavior: "instant" }));
    const c1Observation = observe(10, 70);
    await page.evaluate(() => window.__startTriggerControl());
    const c1 = judge(await c1Observation).filter(m => m.control);
    // Control C2 — 40px of travel in sub-threshold steps, invisible to a
    // per-animation keyframe rule and visible to cumulative geometry.
    const c2Observation = observe(34, 70);
    await page.evaluate(() => window.__startSlowControl());
    const c2 = judge(await c2Observation).filter(m => m.control);
    verifyGeometryControls(["trigger", "slow"], [c1.find(m => m.controlKind === "trigger"), c2.find(m => m.controlKind === "slow")]);
    report.geometryControls.push({ route, trigger: c1.length > 0, slow: c2.length > 0,
      triggerTravel: c1[0]?.travel ?? null, slowTravel: c2[0]?.travel ?? null });
    interaction.steps.push({ label: "planted controls", triggerDetected: c1.length > 0, slowDetected: c2.length > 0 });
    await page.evaluate(removeMotionControls);
    report.interactions.push(interaction);

    console.log(`PASS ${route}: ${moving.length} perceptible, ${report.routes.at(-1).settled} settled, control detected; ` +
      `${interaction.steps.length - 1} interaction step(s), ${interaction.steps.reduce((n, s) => n + (s.movers ?? 0), 0)} geometry movers, trigger+slow controls detected`);
    await context.close();
  }
  report.completed = true;
} finally {
  writeFileSync(`${dir}/results.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
if (report.violations.length > 0 || report.geometryViolations.length > 0 || report.unstable.length > 0) {
  console.error(`FAIL reduced motion: ${report.violations.length} perceptible animation(s), ` +
    `${report.geometryViolations.length} geometry mover(s), ${report.unstable.length} unstable window(s) under reduce`);
  process.exit(1);
}
console.log(`Reduced motion: ${report.routes.length} routes, 0 perceptible animations, 0 geometry movers, ` +
  `${report.controls.length} registry controls and ${report.geometryControls.length} geometry controls detected.`);
