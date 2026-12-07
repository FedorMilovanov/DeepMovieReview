#!/usr/bin/env node
/**
 * Renders one page and measures the contrast a reader actually gets for the
 * given selectors: the text colour comes from computed style, the background
 * comes from the pixels behind the text (the element is hidden and the same
 * region is captured again), so gradients, scrims and photographs count.
 *
 *   CHROME_BIN=/path/chromium node scripts/supermax/contrast-probe.mjs \
 *     --base http://127.0.0.1:3240 --path /films/the-truman-show --width 390 \
 *     --selectors .filmEntryPlateQuestion,.filmEntryPlateKicker
 *
 * Reports per selector: font size/weight, text colour, average and worst
 * (lightest) background luminance, contrast against both, and the WCAG 4.5/3
 * verdict. Exit code 1 when any measured element misses its threshold, so it
 * can be a gate.
 */
import { chromiumExecutable } from "../lib/chromium-exe.mjs";
import { inflateSync } from "node:zlib";
import { chromium } from "playwright-core";

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const base = arg("base", "http://127.0.0.1:3240");
const path = arg("path", "/films/the-truman-show");
const width = Number(arg("width", "390"));
const height = Number(arg("height", "844"));
const waitFor = arg("wait", "networkidle");
const selectors = arg("selectors", ".filmEntryPlateQuestion").split(",").map((s) => s.trim());
const sweep = argv.includes("--sweep");
// The site ships prefers-contrast:more tokens, so the plate can be measured the
// way a reader who asks for more contrast gets it.
const contrastPref = arg("contrast", null);
const sweepLimit = Number(arg("limit", "400"));

/** Minimal PNG reader: 8-bit, non-interlaced, RGB or RGBA — what Chromium writes. */
function readPng(buffer) {
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 6;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const body = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      colorType = body[9];
      if (body[8] !== 8 || body[12] !== 0) throw new Error("unsupported PNG (need 8-bit, non-interlaced)");
    } else if (type === "IDAT") {
      idat.push(body);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + length;
  }
  const channels = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = Buffer.alloc(width * height * 4);
  const previous = Buffer.alloc(stride);
  const line = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    raw.copy(line, 0, y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? line[x - channels] : 0;
      const up = previous[x];
      const upLeft = x >= channels ? previous[x - channels] : 0;
      if (filter === 1) line[x] = (line[x] + left) & 0xff;
      else if (filter === 2) line[x] = (line[x] + up) & 0xff;
      else if (filter === 3) line[x] = (line[x] + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        line[x] = (line[x] + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft)) & 0xff;
      }
    }
    for (let x = 0; x < width; x++) {
      const from = x * channels;
      const to = (y * width + x) * 4;
      out[to] = line[from];
      out[to + 1] = line[from + 1];
      out[to + 2] = line[from + 2];
      out[to + 3] = channels === 4 ? line[from + 3] : 255;
    }
    line.copy(previous);
  }
  return { width, height, data: out };
}

const channel = (value) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (r, g, b) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const contrastOf = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const parseColor = (value) => {
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const [r, g, b] = match[1].split(",").map((part) => Number(part.trim()));
  return { r, g, b };
};

const browser = await chromium.launch({
  executablePath: chromiumExecutable({ preferred: "CHROME_BIN", fallback: "/tmp/chromium" }),
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
// The site honours prefers-reduced-motion: with it, two frames of the same
// region are byte-identical (checked on the home reel at 390px). Without it the
// grain and the hero animations move the pixels and the "worst" case measures
// the animation instead of the background.
const page = await browser.newPage({
  viewport: { width, height },
  deviceScaleFactor: 1,
  reducedMotion: "reduce",
  ...(contrastPref ? { contrast: contrastPref } : {}),
});
await page.goto(`${base}${path}`, { waitUntil: waitFor, timeout: 90000 });

// The measured background must hold still: the cover reel animates its posters,
// and two frames of the same region then differ on their own. Without this the
// difference is credited to the text being hidden and the worst case becomes
// fiction (measured on the reel at 390px: "1.35:1" from a still 17:1 caption).
await page.addStyleTag({
  content: `*,*::before,*::after{animation-play-state:paused!important;animation-delay:0s!important;` +
    `transition:none!important;caret-color:transparent!important}`,
});
await page.evaluate(() => document.querySelectorAll("video").forEach((video) => video.pause()));
await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
await page.waitForTimeout(300);

let failures = 0;

if (sweep) {
  const targets = await page.evaluate((limit) => {
    const found = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode() && found.length < limit) {
      const node = walker.currentNode;
      if (!node.nodeValue || !node.nodeValue.trim()) continue;
      const element = node.parentElement;
      if (!element || seen.has(element)) continue;
      const rect = element.getBoundingClientRect();
      const computed = getComputedStyle(element);
      if (rect.width < 4 || rect.height < 4) continue;
      if (computed.visibility === "hidden" || computed.opacity === "0") continue;
      if (typeof element.checkVisibility === "function" && !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      let faded = false;
      for (let cursor = element; cursor && cursor !== document.documentElement; cursor = cursor.parentElement) {
        if (Number(getComputedStyle(cursor).opacity) < 0.05) { faded = true; break; }
      }
      if (faded) continue;
      seen.add(element);
      element.id = element.id || `probe-${found.length}`;
      found.push({
        id: element.id,
        x: rect.x + window.scrollX,
        y: rect.y + window.scrollY,
        width: rect.width,
        height: rect.height,
        color: computed.color,
        fontSize: Number.parseFloat(computed.fontSize),
        fontWeight: computed.fontWeight,
        text: node.nodeValue.trim().slice(0, 40),
      });
    }
    return found;
  }, sweepLimit);

  const ids = targets.map((t) => t.id);
  const visibleShot = readPng(await page.screenshot({ fullPage: true }));
  await page.evaluate((list) => {
    for (const id of list) {
      const element = document.getElementById(id);
      element.dataset.probeColor = element.style.color;
      element.dataset.probeFill = element.style.webkitTextFillColor;
      element.style.color = "transparent";
      element.style.webkitTextFillColor = "transparent";
    }
  }, ids);
  await page.waitForTimeout(120);
  const emptyShot = readPng(await page.screenshot({ fullPage: true }));
  await page.evaluate((list) => {
    for (const id of list) {
      const element = document.getElementById(id);
      element.style.color = element.dataset.probeColor ?? "";
      element.style.webkitTextFillColor = element.dataset.probeFill ?? "";
      delete element.dataset.probeColor;
      delete element.dataset.probeFill;
    }
  }, ids);

  let measured = 0;
  const failed = [];
  for (const target of targets) {
    const text = parseColor(target.color);
    if (!text) continue;
    const textLuminance = luminance(text.r, text.g, text.b);
    const x0 = Math.max(0, Math.round(target.x));
    const y0 = Math.max(0, Math.round(target.y));
    const x1 = Math.min(visibleShot.width, Math.round(target.x + target.width));
    const y1 = Math.min(visibleShot.height, Math.round(target.y + target.height));
    if (x1 <= x0 || y1 <= y0) continue;
    const samples = [];
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * visibleShot.width + x) * 4;
        const p = (y * emptyShot.width + x) * 4;
        const delta =
          Math.abs(visibleShot.data[i] - emptyShot.data[i]) +
          Math.abs(visibleShot.data[i + 1] - emptyShot.data[i + 1]) +
          Math.abs(visibleShot.data[i + 2] - emptyShot.data[i + 2]);
        if (delta < 90) continue;
        samples.push(luminance(emptyShot.data[p], emptyShot.data[p + 1], emptyShot.data[p + 2]));
      }
    }
    if (samples.length < 12) continue;
    samples.sort((a, b) => a - b);
    const worst = contrastOf(textLuminance, samples[samples.length - 1]);
    const typical = contrastOf(textLuminance, samples[Math.floor(samples.length / 2)]);
    measured += 1;
    const large = target.fontSize >= 24 || (target.fontSize >= 18.66 && Number(target.fontWeight) >= 700);
    const threshold = large ? 3 : 4.5;
    if (worst < threshold) failed.push({ worst, typical, threshold, target, glyphs: samples.length });
  }
  failed.sort((a, b) => a.worst - b.worst);
  for (const item of failed) {
    console.log(
      `FAIL ${item.worst.toFixed(2)}:1 worst / ${item.typical.toFixed(2)} typical (need ${item.threshold}, ` +
        `${item.target.fontSize}px ${item.target.fontWeight}, ${item.glyphs} glyph px) «${item.target.text}»`,
    );
  }
  console.log(`sweep: ${measured} text elements measured, ${failed.length} below threshold`);
  failures += failed.length;
} else {
for (const selector of selectors) {
  const handle = page.locator(selector).first();
  if ((await handle.count()) === 0) {
    console.log(`${selector}: NOT FOUND`);
    failures += 1;
    continue;
  }
  // A horizontally scrolled strip never yields its far tiles to a plain
  // scrollIntoViewIfNeeded: the element already intersects the viewport, so the
  // strip is left where it is and the glyphs are simply absent from the frame.
  // Centring the element moves the strip too. Measured on the cover reel, 390px:
  // without this the last card reports "no glyph pixels" at contrast 17:1.
  await handle.evaluate((node) => node.scrollIntoView({ block: "center", inline: "center" }));
  await page.waitForTimeout(120);
  const box = await handle.boundingBox();
  const style = await handle.evaluate((node) => {
    const computed = getComputedStyle(node);
    return {
      color: computed.color,
      fontSize: Number.parseFloat(computed.fontSize),
      fontWeight: computed.fontWeight,
      text: (node.textContent ?? "").trim().slice(0, 40),
    };
  });
  // Control pair: the same region twice with nothing changed. If it already
  // differs, every later difference is untrustworthy and is not reported as a
  // contrast figure.
  const controlA = await page.screenshot({ clip: box });
  await page.waitForTimeout(120);
  const controlB = await page.screenshot({ clip: box });
  if (!controlA.equals(controlB)) {
    console.log(`${selector}: UNSTABLE FRAME (the region changes on its own; not measured)`);
    failures += 1;
    continue;
  }
  const visibleShot = readPng(controlA);
  await handle.evaluate((node) => {
    node.dataset.probeColor = node.style.color;
    node.dataset.probeFill = node.style.webkitTextFillColor;
    node.style.color = "transparent";
    node.style.webkitTextFillColor = "transparent";
  });
  await page.waitForTimeout(80);
  const emptyShot = readPng(await page.screenshot({ clip: box }));
  await handle.evaluate((node) => {
    node.style.color = node.dataset.probeColor ?? "";
    node.style.webkitTextFillColor = node.dataset.probeFill ?? "";
    delete node.dataset.probeColor;
    delete node.dataset.probeFill;
  });

  const text = parseColor(style.color);
  const textLuminance = luminance(text.r, text.g, text.b);
  const samples = [];
  for (let i = 0; i < visibleShot.data.length; i += 4) {
    const delta =
      Math.abs(visibleShot.data[i] - emptyShot.data[i]) +
      Math.abs(visibleShot.data[i + 1] - emptyShot.data[i + 1]) +
      Math.abs(visibleShot.data[i + 2] - emptyShot.data[i + 2]);
    if (delta < 90) continue;
    samples.push(luminance(emptyShot.data[i], emptyShot.data[i + 1], emptyShot.data[i + 2]));
  }
  samples.sort((a, b) => a - b);
  const large = style.fontSize >= 24 || (style.fontSize >= 18.66 && Number(style.fontWeight) >= 700);
  const threshold = large ? 3 : 4.5;
  if (samples.length === 0) {
    console.log(
      `${selector}: NO GLYPH PIXELS at ${Math.round(box.x)},${Math.round(box.y)} ` +
        `${Math.round(box.width)}x${Math.round(box.height)} (hidden, not painted, or outside the frame)`,
    );
    failures += 1;
    continue;
  }
  const worstContrast = contrastOf(textLuminance, samples[samples.length - 1]);
  const typicalContrast = contrastOf(textLuminance, samples[Math.floor(samples.length / 2)]);
  const verdict = worstContrast >= threshold ? "PASS" : "FAIL";
  if (verdict === "FAIL") failures += 1;
  console.log(
    `${selector}: ${verdict} worst ${worstContrast.toFixed(2)}:1 / typical ${typicalContrast.toFixed(2)}:1 ` +
      `(need ${threshold}, ${style.fontSize}px ${style.fontWeight}, ${samples.length} glyph px) «${style.text}»`,
  );
  }
}

await browser.close();
process.exit(failures === 0 ? 0 : 1);
