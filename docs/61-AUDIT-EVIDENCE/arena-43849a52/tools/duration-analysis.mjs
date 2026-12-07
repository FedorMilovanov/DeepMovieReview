import { readFileSync } from "node:fs";
import { listStyles } from "/home/user/DeepMovieReview/.audit/candidate/scripts/lib/style-sources.mjs";
process.chdir("/home/user/DeepMovieReview/.audit/candidate");
const read = (p) => readFileSync(p, "utf8");
const results = [];
for (const path of listStyles()) {
  for (const line of read(path).split("\n")) {
    if (!/(transition|animation):/.test(line)) continue;
    if (/delay/.test(line) || /infinite/.test(line) || /var\(--duration/.test(line)) continue;
    const times = [...line.matchAll(/(?:^|[^\w.])(\d*\.\d+|\d+)(ms|s)(?![\w.])/g)].map((m) =>
      m[2] === "s" ? Number(m[1]) * 1000 : Number(m[1]),
    );
    const max = Math.max(...times, 0);
    if (max >= 300) results.push(path.split("/").pop() + " " + max + "ms | " + line.trim().slice(0, 110));
  }
}
console.log("TRUE bespoke >= 300ms lines:", results.length);
for (const r of results) console.log(r);
