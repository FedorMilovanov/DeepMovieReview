// #165 evidence: when the opacity assertion fires on a background capture, is
// the frame that failed still on disk?
//
// The WebKit flake (`Background PNG must be opaque 254 !== 255`) is simulated
// at the only engine-specific boundary, the screenshot: the second frame of the
// tile — the first background capture — comes back with alpha 254 at one pixel
// inside the sampled text line. The gate must still fail with the same
// assertion, and both captures of the tile must exist and contain that pixel.
//
//   CHROME_BIN=/path/to/chromium \
//     node docs/115-AUDIT-EVIDENCE/rendered-contrast-evidence.mjs
//
// RC_MODULE may point at a copy of the pre-fix module (with contrast-pixels.mjs
// next to it) to show the loss. Exit 0 only if the corrupted pass fails with the
// opacity assertion AND keeps its evidence, and the clean pass succeeds.
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const modulePath = process.env.RC_MODULE ?? "scripts/lib/rendered-contrast.mjs";
const { renderedContrast } = await import(pathToFileURL(modulePath).href);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

async function pass(corrupt) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await page.setContent(`<body style="background:#fff;margin:40px"><p style="font:16px/1.5 sans-serif;color:#111">Contrast evidence must survive a failed assertion.</p></body>`);
  const pixel = await page.evaluate(() => {
    const rect = document.querySelector("p").getClientRects()[0];
    return { x: Math.floor(rect.left) + 2, y: Math.floor(rect.top) + 2 };
  });
  const screenshot = page.screenshot.bind(page);
  let calls = 0;
  page.screenshot = async (...args) => {
    const bytes = await screenshot(...args);
    calls += 1;
    if (!corrupt || calls !== 2) return bytes;
    const png = PNG.sync.read(Buffer.from(bytes));
    png.data[(pixel.y * png.width + pixel.x) * 4 + 3] = 254;
    return PNG.sync.write(png);
  };
  const directory = mkdtempSync(join(tmpdir(), "rc-evidence-"));
  let error = null;
  try {
    await renderedContrast(page, [{ target: ["p"] }], directory, "evidence");
  } catch (thrown) {
    error = thrown;
  }
  const files = readdirSync(directory).sort();
  const background = join(directory, "evidence-0-background.png");
  let alpha254 = 0;
  if (existsSync(background)) {
    const png = PNG.sync.read(readFileSync(background));
    for (let offset = 3; offset < png.data.length; offset += 4) if (png.data[offset] === 254) alpha254 += 1;
  }
  await page.close();
  return { corrupt, error: error ? String(error.message).split("\n")[0] : null, files, backgroundPixelsWithAlpha254: alpha254, screenshots: calls };
}

const corrupted = await pass(true);
const clean = await pass(false);
await browser.close();
console.log(JSON.stringify({ module: modulePath, corrupted, clean }, null, 1));
const kept = corrupted.files.includes("evidence-0-original.png") && corrupted.files.includes("evidence-0-background.png")
  && corrupted.backgroundPixelsWithAlpha254 > 0;
const ok = /Background PNG must be opaque/.test(corrupted.error ?? "") && kept
  && clean.error === null && clean.files.includes("evidence-0-background.png");
console.log(ok ? "PASS: the gate still fails on a non-opaque background, and the failing frame is on disk" : "FAIL: see above");
process.exit(ok ? 0 : 1);
