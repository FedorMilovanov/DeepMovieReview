import { readFileSync } from "node:fs";
import { readStylesheet } from "/home/user/DeepMovieReview/.audit/candidate/scripts/lib/style-sources.mjs";
process.chdir("/home/user/DeepMovieReview/.audit/candidate");
// Rebuild the chain with file tracking via import order from film-article.css
const importChain = [];
const walk = (path) => {
  const text = readFileSync(path, "utf8");
  for (const m of text.matchAll(/@import\s+"(\.[^"]+)";/g)) {
    walk(require("node:path").resolve(require("node:path").dirname(path), m[1]));
  }
  importChain.push(path);
};
// simpler: use readStylesheet but also collect px lines per file
const files = [];
const collect = (path) => {
  const abs = path.startsWith("/") ? path : process.cwd() + "/" + path;
  const text = readFileSync(abs, "utf8");
  const imports = [...text.matchAll(/@import\s+"(\.[^"]+)";/g)].map((m) => m[1]);
  for (const rel of imports) {
    const target = rel.replace(/^\.\//, "src/styles/").replace(/^\.\.\//, "src/styles/");
    collect(target);
  }
  files.push(abs);
};
collect("src/styles/film-article.css");
const mediaValues = new Set();
const declLines = [];
for (const f of files) {
  const text = readFileSync(f, "utf8");
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/@media[^{]*?(\d+)px/g)) mediaValues.add(m[1]);
    for (const m of line.matchAll(/:\s*-?(\d+)px/g)) {
      if (/@media/.test(line)) continue;
      declLines.push(f.replace(/.*src\/styles\//, "") + ":" + (i + 1) + " [" + m[1] + "px] " + line.trim().slice(0, 120));
    }
  });
}
console.log("files in chain:", files.length);
console.log("media px values:", [...mediaValues].join(","));
console.log("declaration px lines:", declLines.length);
for (const l of declLines) console.log(l);
