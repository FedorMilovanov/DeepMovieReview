import { readFileSync } from "node:fs";
import { listStyles } from "/home/user/DeepMovieReview/.audit/candidate/scripts/lib/style-sources.mjs";
process.chdir("/home/user/DeepMovieReview/.audit/candidate");
const read = (p) => readFileSync(p, "utf8");
const flagged = [];
for (const path of listStyles()) {
  for (const line of read(path).split("\n")) {
    if (!/(transition|animation):/.test(line)) continue;
    if (/delay/.test(line) || /infinite/.test(line) || /var\(--duration/.test(line)) continue;
    const times = [...line.matchAll(/(?:^|[^\w.])(\d*\.\d+|\d+)(ms|s)(?![\w.])/g)].map((m) => ({
      raw: m[1] + m[2],
      ms: m[2] === "s" ? Number(m[1]) * 1000 : Number(m[1]),
    }));
    const max = Math.max(...times.map((t) => t.ms), 0);
    if (max >= 300) flagged.push({ path, line, times });
  }
}
const scale = new Map();
for (const f of flagged) {
  for (const t of f.times) {
    if (!scale.has(t.ms)) scale.set(t.ms, []);
    scale.get(t.ms).push(f.path.split("/").pop() + ":" + t.raw);
  }
}
console.log("flagged lines:", flagged.length);
console.log("distinct duration values on flagged lines:");
for (const [ms, uses] of [...scale.entries()].sort((a, b) => a[0] - b[0])) {
  console.log(ms + "ms x" + uses.length + "  e.g. " + uses.slice(0, 3).join(" "));
}
