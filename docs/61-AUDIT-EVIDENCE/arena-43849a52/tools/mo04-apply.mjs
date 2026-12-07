import { readFileSync, writeFileSync } from "node:fs";
import { listStyles } from "/home/user/DeepMovieReview/.audit/candidate/scripts/lib/style-sources.mjs";
process.chdir("/home/user/DeepMovieReview/.audit/candidate");
// Map every duration literal to its value-identical token and rewrite ONLY the
// lines the fixed MO04 check flags (durations >= 300ms, no var(--duration yet).
const TOKENS = {
  300: "--duration-quick",
  350: "--duration-prompt",
  400: "--duration-measured",
  460: "--duration-settle",
  500: "--duration-poise",
  600: "--duration-unfold",
  650: "--duration-drift",
  700: "--duration-rise",
  800: "--duration-reveal",
};
const read = (p) => readFileSync(p, "utf8");
let editedLines = 0;
for (const path of listStyles()) {
  const lines = read(path).split("\n");
  let changed = false;
  const out = lines.map((line) => {
    if (!/(transition|animation):/.test(line)) return line;
    if (/delay/.test(line) || /infinite/.test(line) || /var\(--duration/.test(line)) return line;
    const times = [...line.matchAll(/(?:^|[^\w.])(\d*\.?\d+|\d+)(ms|s)(?![\w.])/g)].map((m) => ({
      full: m[0],
      raw: m[1] + m[2],
      ms: m[2] === "s" ? Number(m[1]) * 1000 : Number(m[1]),
    }));
    const longest = Math.max(...times.map((t) => t.ms), 0);
    if (longest < 300) return line;
    if (longest > 800) return line; // intentional long choreography stays bespoke
    let next = line;
    for (const t of times) {
      if (TOKENS[t.ms]) {
        // Replace the literal time (dot shorthand included) with the token.
        next = next.replace(new RegExp("(^|[^\\\\w.])" + t.raw.replace(".", "\\.") + "(?![\\w.])"), "$1var(" + TOKENS[t.ms] + ")");
      }
    }
    if (next !== line) {
      changed = true;
      editedLines++;
    }
    return next;
  });
  if (changed) writeFileSync(path, out.join("\n"));
}
console.log("lines edited:", editedLines);
