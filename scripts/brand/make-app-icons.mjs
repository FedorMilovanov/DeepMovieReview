#!/usr/bin/env node
/**
 * Build every installable icon from one sign.
 *
 * The mark is a ring and one caustic wave (`src/app/icon.svg`). That sign stays
 * readable down to 16 px only if it is *redrawn* for the small size, not scaled
 * into it: at 16 px the ring's 26-unit stroke becomes 0.69 px and the wave
 * disappears. So the set has three optical sizes, not one file resized:
 *
 *   master (icon.svg, padded)  → 192, 512, apple 180
 *   masked master (×0.90)      → 512 maskable, inside Android's 80 % safe zone
 *   small drawing (below)      → 16, 32, 48 packed into favicon.ico
 *
 * Padding lives in the master, not in this script: a ring that touches the
 * canvas edge is cropped by iOS's squircle and by Android's circle. That was
 * visible on the first set, which is why `measure` asserts the ring's outer
 * edge instead of trusting the geometry.
 *
 *   node scripts/brand/make-app-icons.mjs          # write
 *   node scripts/brand/make-app-icons.mjs --check  # verify only
 *
 * Needs `sharp` (present as Next's own optional dependency; add it to
 * devDependencies if a clean install drops it). No other package is used.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const check = process.argv.includes("--check");
const SRC = "src/app/icon.svg";
const source = readFileSync(SRC, "utf8");

const GOLD = "#dcb262";
const INK = "#070707";

/** The master, drawn again for 16–48 px: heavier ring, no inner hairline. */
const SMALL = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
<rect width="600" height="600" fill="${INK}"/>
<circle cx="300" cy="300" r="252" fill="none" stroke="${GOLD}" stroke-width="52"/>
<path d="M150 300 C205 228 265 228 320 300 C375 372 430 372 480 300"
      fill="none" stroke="${GOLD}" stroke-width="58" stroke-linecap="round"/>
</svg>`;

/** Wrap a complete svg in an extra scale about its centre. */
function scaled(svg, factor) {
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
<rect width="600" height="600" fill="${INK}"/>
<g transform="translate(300 300) scale(${factor}) translate(-300 -300)">${inner}</g>
</svg>`;
}

async function render(svg, size) {
  return sharp(Buffer.from(svg), { density: 300 })
    .resize(size, size, { fit: "contain", background: INK })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/**
 * Ask the pixels where the gold is. Returns the outer ring diameter as a
 * fraction of the canvas — the number that decides whether a platform mask
 * clips the sign.
 */
async function ringFraction(buffer, size) {
  const { data } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let min = size;
  let max = -1;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      // Gold is warm and bright; the ink and the hairline are not.
      if (r > 110 && r > b + 40 && g > 70) {
        if (x < min) min = x;
        if (x > max) max = x;
      }
    }
  }
  return max < 0 ? 0 : (max - min + 1) / size;
}

function ico(images) {
  // ICONDIR + one ICONDIRENTRY per image, each payload a PNG. Vista and every
  // current browser read PNG-in-ICO; Pillow confirms the result on read-back.
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + images.length * 16;
  const entries = images.map(({ size, data }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map((image) => image.data)]);
}

const targets = [];
const master = source;
const masked = scaled(master, 0.9);

for (const [svg, size, path] of [
  [master, 192, "public/brand/app/icon-192.png"],
  [master, 512, "public/brand/app/icon-512.png"],
  [master, 256, "src/app/icon.png"],
  [master, 180, "src/app/apple-icon.png"],
  [masked, 512, "public/brand/app/icon-512-maskable.png"],
]) {
  targets.push({ svg, size, path, expect: svg === masked ? 0.72 : 0.8 });
}

const icoSizes = [16, 32, 48];
const icoImages = [];
for (const size of icoSizes) icoImages.push({ size, data: await render(SMALL, size) });
targets.push({ path: "src/app/favicon.ico", data: ico(icoImages), size: 48, expect: 0.9, measure: icoImages.at(-1).data });

const problems = [];
for (const target of targets) {
  const data = target.data ?? (await render(target.svg, target.size));
  const fraction = await ringFraction(target.measure ?? data, target.size);
  const ok = fraction >= target.expect - 0.02 && fraction <= 0.95;
  if (!ok) problems.push(`${target.path}: знак занимает ${(fraction * 100).toFixed(1)} % — ожидалось ≥ ${(target.expect * 100).toFixed(0)} %`);
  if (!check) {
    mkdirSync(target.path.split("/").slice(0, -1).join("/"), { recursive: true });
    writeFileSync(target.path, data);
  }
  console.log(`${check ? "измерен" : "записан"} ${target.path} — ${target.size}px, ${(data.length / 1024).toFixed(1)} КБ, знак ${(fraction * 100).toFixed(1)} %`);
}

if (problems.length > 0) {
  console.error("\nПровал:");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`\n${check ? "Проверено" : "Готово"}: ${targets.length} файлов, знак внутри безопасной зоны.`);
