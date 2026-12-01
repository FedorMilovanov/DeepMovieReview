#!/usr/bin/env node
// Convert acceptance screenshots (PNG) to compact JPEG for the evidence folder in the repo.
// Usage: node shots.mjs --in=/tmp/acc/main-4fc661b --out=docs/supermax/ACCEPTANCE/SEXTANT/baseline/main-4fc661b [--width=800] [--quality=65]
//        [--sharp=/home/user/DeepMovieReview/node_modules/sharp] [--only=screen,reduced,forced,nojs,print]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)=(.*)$/s); return m ? [m[1], m[2]] : [a.replace(/^--/, ''), '1']; }));
if (!argv.in || !argv.out) { console.error('need --in and --out'); process.exit(2); }
const sharp = (await import(pathToFileURL(argv.sharp || '/home/user/DeepMovieReview/node_modules/sharp/dist/index.mjs').href)).default; // sharp@0.35 ESM entry
const width = Number(argv.width || 800), quality = Number(argv.quality || 65);
const modes = new Set((argv.only || 'screen,reduced,forced,nojs,print').split(','));
fs.mkdirSync(argv.out, { recursive: true });
let total = 0, n = 0;
for (const f of fs.readdirSync(argv.in).filter((x) => x.endsWith('.png')).sort()) {
  // name: <surface>.<viewport>.<mode>[-full].png | <surface>.<viewport>.failNN.png
  const parts = f.split('.');
  const mode = (parts.length >= 3 ? parts[2] : '').replace('-full', '');
  if (!modes.has(mode) && !/^fail\d+$/.test(mode)) continue;
  const src = path.join(argv.in, f);
  const dst = path.join(argv.out, f.replace(/\.png$/, '.jpg'));
  const buf = await sharp(src).resize({ width, withoutEnlargement: true }).jpeg({ quality, mozjpeg: true }).toBuffer();
  fs.writeFileSync(dst, buf);
  total += buf.length; n++;
  console.log(`${path.basename(dst)}  ${(buf.length / 1024).toFixed(0)} KB`);
}
console.log(`${n} files, ${(total / 1024 / 1024).toFixed(2)} MB`);
