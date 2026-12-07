import { readFileSync, readdirSync } from "node:fs";
import { PNG } from "/home/user/DeepMovieReview/.audit/candidate/node_modules/pngjs/lib/png.js";

const [dirA, dirB] = process.argv.slice(2);
const keys = readdirSync(dirA).filter((f) => f.endsWith(".png")).map((f) => f.slice(0, -4));
let identical = 0;
for (const key of keys) {
  let a, b;
  try {
    a = PNG.sync.read(readFileSync(dirA + "/" + key + ".png"));
    b = PNG.sync.read(readFileSync(dirB + "/" + key + ".png"));
  } catch {
    console.log(key, "MISSING");
    continue;
  }
  if (a.width !== b.width || a.height !== b.height) {
    console.log(key, "SIZE DIFF", a.width + "x" + a.height, "vs", b.width + "x" + b.height);
    continue;
  }
  let count = 0, minX = a.width, maxX = 0, minY = a.height, maxY = 0;
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const i = (y * a.width + x) * 4;
      if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) {
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (count === 0) {
    identical++;
  } else {
    console.log(key, "PIXEL DIFF", count, "bbox x:" + minX + "-" + maxX + " y:" + minY + "-" + maxY);
  }
}
console.log("decoded-identical:", identical, "/", keys.length);
