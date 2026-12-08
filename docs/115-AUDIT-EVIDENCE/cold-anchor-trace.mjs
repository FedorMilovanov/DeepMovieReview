// Cold landing under delayed fonts with a trace of what the page does: every
// scrollIntoView call, every fonts.ready resolution and font-loading event, every
// change of the root style (the hold sets scroll-behavior), and one sample per
// frame of the target's position, the scroll offset and the document height.
// Usage: node cold-anchor-trace.mjs BASE_URL [width] [height] [fontDelayMs] [rounds] [prelude]
//   prelude=1 first runs seven short history journeys in the same browser, as the
//   canonical audit does before its cold-anchor pass.
import { chromium } from "playwright-core";

const base = process.argv[2];
const width = Number(process.argv[3] ?? 768);
const height = Number(process.argv[4] ?? 1024);
const fontDelayMs = Number(process.argv[5] ?? 300);
const rounds = Number(process.argv[6] ?? 20);
const prelude = process.argv[7] === "1";
const targetId = "truman-article-camera-film";

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });

if (prelude) {
  for (const [w, h] of [[320, 568], [390, 844], [430, 932], [768, 1024], [1280, 800], [1440, 900], [1920, 1080]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto(base, { waitUntil: "load" });
    await page.waitForFunction(() => history.state?.__NA === true);
    await page.locator('#films a[href="/films/the-truman-show"]').click();
    await page.waitForURL(`${base}/films/the-truman-show`);
    await page.locator(".articleShell").waitFor();
    await page.goBack({ waitUntil: "load" });
    await page.goForward({ waitUntil: "load" });
    await page.locator(".articleShell").waitFor();
    await context.close();
  }
}

const failures = [];
for (let run = 0; run < rounds; run += 1) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
  let delayedFonts = 0;
  await context.route("**/*.woff2", async route => {
    delayedFonts += 1;
    await new Promise(resolve => setTimeout(resolve, fontDelayMs));
    await route.continue();
  });
  await context.addInitScript(() => {
    const log = { events: [], frames: [] };
    window.__trace = log;
    const now = () => Math.round(performance.now());
    const native = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoView(...args) {
      const before = Math.round(window.scrollY);
      const result = native.apply(this, args);
      log.events.push({ t: now(), type: "scrollIntoView", id: this.id || this.tagName, before, after: Math.round(window.scrollY) });
      return result;
    };
    const fonts = document.fonts;
    fonts.addEventListener("loadingstart", event => log.events.push({ t: now(), type: "loadingstart", faces: event.fontfaces.map(face => `${face.family}/${face.weight}/${face.status}`).join("|") }));
    fonts.addEventListener("loadingdone", event => log.events.push({ t: now(), type: "loadingdone", faces: event.fontfaces.map(face => `${face.family}/${face.weight}/${face.status}`).join("|") }));
    fonts.addEventListener("loadingerror", event => log.events.push({ t: now(), type: "loadingerror", faces: event.fontfaces.map(face => `${face.family}/${face.weight}/${face.status}`).join("|") }));
    document.addEventListener("DOMContentLoaded", () => {
      fonts.ready.then(() => log.events.push({ t: now(), type: "fonts.ready", status: fonts.status, size: fonts.size }));
    });
    new MutationObserver(records => {
      for (const record of records) {
        if (record.target === document.documentElement) log.events.push({ t: now(), type: "html-style", value: document.documentElement.getAttribute("style") });
      }
    }).observe(document, { attributes: true, attributeFilter: ["style"], subtree: true });
    const tick = () => {
      const element = document.getElementById("truman-article-camera-film");
      log.frames.push([now(), element ? Math.round(element.getBoundingClientRect().top * 10) / 10 : null, Math.round(window.scrollY), document.documentElement.scrollHeight, fonts.status]);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`${base}/films/the-truman-show?spoilers=full#${targetId}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(resolve => {
    const anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!anchor) return resolve();
    const deadline = performance.now() + 4000;
    let previous = "";
    let stable = 0;
    const sample = () => {
      const now = `${Math.round(anchor.getBoundingClientRect().top)}:${Math.round(window.scrollY)}`;
      stable = now === previous ? stable + 1 : 0;
      previous = now;
      if (stable >= 4 || performance.now() > deadline) return resolve();
      setTimeout(sample, 80);
    };
    sample();
  }));
  const geometry = await page.locator(`#${targetId}`).evaluate(element => ({
    top: element.getBoundingClientRect().top,
    expected: parseFloat(getComputedStyle(element).scrollMarginBlockStart) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
    now: Math.round(performance.now()),
    y: Math.round(window.scrollY),
  }));
  const drift = geometry.top - geometry.expected;
  const failed = Math.abs(drift) > 3;
  // What the document does after the audit's window: three more seconds, then the
  // same geometry and the whole trace.
  await page.waitForTimeout(3000);
  const later = await page.locator(`#${targetId}`).evaluate(element => ({
    top: element.getBoundingClientRect().top,
    expected: parseFloat(getComputedStyle(element).scrollMarginBlockStart) + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
    now: Math.round(performance.now()),
    y: Math.round(window.scrollY),
  }));
  const trace = await page.evaluate(() => window.__trace);
  const summary = {
    run, drift: +drift.toFixed(2), measuredAt: geometry.now, measuredY: geometry.y,
    driftLater: +(later.top - later.expected).toFixed(2), laterAt: later.now, laterY: later.y,
    firstAim: (trace.events.find(event => event.type === "scrollIntoView") ?? {}).t ?? null,
    delayedFonts, errors: errors.length,
    events: trace.events.map(event => `${event.t}:${event.type}${event.id ? `(${event.id} ${event.before}->${event.after})` : ""}${event.value !== undefined ? `(${event.value})` : ""}${event.faces ? `(${event.faces})` : ""}${event.status ? `(${event.status},${event.size})` : ""}`),
    frames: trace.frames.length,
    firstFrame: trace.frames[0], lastFrame: trace.frames.at(-1),
    heightChanges: [...new Set(trace.frames.map(frame => frame[3]))],
    lastTopChange: (() => {
      const frames = trace.frames;
      for (let index = frames.length - 1; index > 0; index -= 1) if (frames[index][1] !== frames[index - 1][1] || frames[index][2] !== frames[index - 1][2]) return { at: frames[index][0], top: frames[index][1], y: frames[index][2], previousTop: frames[index - 1][1], previousY: frames[index - 1][2] };
      return null;
    })(),
  };
  if (failed) failures.push(summary);
  console.log(JSON.stringify(summary));
  await context.close();
}
console.log(`runs ${rounds}, failed ${failures.length}, prelude ${prelude ? "yes" : "no"}, ${width}x${height}, delay ${fontDelayMs}ms`);
await browser.close();
