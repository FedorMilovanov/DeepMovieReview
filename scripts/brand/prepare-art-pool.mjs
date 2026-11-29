#!/usr/bin/env node
/**
 * Turns the art pool's PNG masters into what the site can actually ship.
 *
 * The pool arrived as two archives (81 files, 38 MB) whose masters are
 * 0.15–2.2 MB each. Masters stay out of git — the repository carries only the
 * derivatives this script writes, plus this file, so a rebuild is reproducible
 * from the same source folder.
 *
 *   node scripts/brand/prepare-art-pool.mjs /tmp/artpool/x/DMR-art-pool-v1
 *
 * Writes:
 *   public/art/sect-<name>.webp    1600×672 (2.39:1), q65 — section plates
 *   public/art/tex-<name>.webp     grain, emulsion, fog — overlay layers
 *
 * The pool was built before the rename, so nothing here is brand-coded: plates
 * and textures carry no letter and no name. The app icons from the pool are
 * deliberately NOT copied — they draw the old monogram; see DECISIONS.md, D1.
 */
import { mkdirSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, basename } from "node:path";
import sharp from "sharp";

const source = process.argv[2];
if (!source || !existsSync(source)) {
  console.error("usage: node scripts/brand/prepare-art-pool.mjs <path-to-DMR-art-pool-v1>");
  process.exit(2);
}

const outDir = "public/art";
mkdirSync(outDir, { recursive: true });

const PLATES = [
  ["bg-scripture-master.png", "sect-method"],
  ["bg-timeline-master.png", "sect-route"],
  ["bg-permission-master.png", "sect-permission"],
  ["bg-forensics-master.png", "sect-evidence"],
  ["bg-craft-master.png", "sect-craft"],
  ["bg-atlas-master.png", "sect-atlas"],
];

const TEXTURES = [
  ["tex-grain-halation.png", "tex-grain", 512],
  ["tex-emulsion-damage.png", "tex-emulsion", 768],
  ["tex-fog-smoke.png", "tex-fog", 768],
];

const report = [];

for (const [file, slug] of PLATES) {
  const from = join(sourceField(source, "backgrounds"), file);
  const to = join(outDir, `${slug}.webp`);
  await sharp(from).resize(1600, 672, { fit: "cover" }).webp({ quality: 65, effort: 6 }).toFile(to);
  report.push([to, statSync(from).size, statSync(to).size]);
}

for (const [file, slug, width] of TEXTURES) {
  const from = join(source, "assets/textures", file);
  const to = join(outDir, `${slug}.webp`);
  // Textures are repeated, so they are cut to a single tile and kept small.
  await sharp(from).resize({ width, withoutEnlargement: true }).webp({ quality: 62, effort: 6 }).toFile(to);
  report.push([to, statSync(from).size, statSync(to).size]);
}

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;
let totalFrom = 0;
let totalTo = 0;
for (const [path, from, to] of report) {
  totalFrom += from;
  totalTo += to;
  console.log(`${basename(path).padEnd(20)} ${kb(from).padStart(8)} → ${kb(to).padStart(7)}`);
}
console.log(`\n${report.length} файлов: ${(totalFrom / 1024 / 1024).toFixed(1)} МБ → ${kb(totalTo)}`);
console.log(`Выход: ${readdirSync(outDir).filter((name) => /^sect-|^tex-/.test(name)).length} файлов в ${outDir}`);

function sourceField(root, name) {
  const candidates = [join(root, "assets", name), join(root, name)];
  return candidates.find((path) => existsSync(path)) ?? candidates[0];
}
