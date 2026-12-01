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
  executablePath: process.env.CHROME_BIN ?? "/tmp/chromium",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
await page.goto(`${base}${path}`, { waitUntil: waitFor, timeout: 90000 });

let failures = 0;
for (const selector of selectors) {
  const handle = page.locator(selector).first();
  if ((await handle.count()) === 0) {
    console.log(`${selector}: NOT FOUND`);
    failures += 1;
    continue;
  }
  await handle.scrollIntoViewIfNeeded();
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
  await handle.evaluate((node) => {
    node.dataset.probeVisibility = getComputedStyle(node).visibility;
    node.style.visibility = "hidden";
  });
  const background = readPng(await page.screenshot({ clip: box }));
  await handle.evaluate((node) => {
    node.style.visibility = node.dataset.probeVisibility ?? "visible";
    delete node.dataset.probeVisibility;
  });

  let sum = 0;
  let count = 0;
  let brightest = 0;
  for (let i = 0; i < background.data.length; i += 4) {
    const l = luminance(background.data[i], background.data[i + 1], background.data[i + 2]);
    sum += l;
    count += 1;
    if (l > brightest) brightest = l;
  }
  const text = parseColor(style.color);
  const textLuminance = luminance(text.r, text.g, text.b);
  const averageContrast = contrastOf(textLuminance, sum / count);
  const worstContrast = contrastOf(textLuminance, brightest);
  const large = style.fontSize >= 24 || (style.fontSize >= 18.66 && Number(style.fontWeight) >= 700);
  const threshold = large ? 3 : 4.5;
  const verdict = worstContrast >= threshold ? "PASS" : "FAIL";
  if (verdict === "FAIL") failures += 1;
  console.log(
    `${selector}: ${verdict} worst ${worstContrast.toFixed(2)}:1 / avg ${averageContrast.toFixed(2)}:1 ` +
      `(need ${threshold}, ${style.fontSize}px ${style.fontWeight}, text ${style.color}, box ${Math.round(box.width)}×${Math.round(box.height)}) «${style.text}»`,
  );
}

await browser.close();
process.exit(failures === 0 ? 0 : 1);
