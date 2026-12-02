// R62 — независимая проверка гейта I18 (сироты public/art) на голове 9bd677f.
// Продукт не меняется: только чтение и сравнение трёх вариантов обхода.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-probe-"));
mkdirSync(out, { recursive: true });
const root = process.cwd();
const walkFiles = (dir, out = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(path, out);
    else out.push(path);
  }
  return out;
};
const rel = (p) => p.slice(root.length + 1);
const srcFiles = walkFiles(join(root, "src")).map(rel);
const artFiles = readdirSync(join(root, "public/art")).sort();

const collect = (files, filter, pattern) => {
  const hits = new Map();
  for (const file of files.filter(filter)) {
    const text = readFileSync(join(root, file), "utf8");
    for (const match of text.matchAll(pattern)) {
      const name = match[1];
      if (!hits.has(name)) hits.set(name, []);
      hits.get(name).push(file);
    }
  }
  return hits;
};

const ART_PATH = /\/art\/([\w.-]+)/g;
const variants = {
  current: collect(srcFiles, (f) => f.startsWith("src/data/") && f.endsWith(".ts"), ART_PATH),
  proposed: collect(srcFiles, (f) => f.endsWith(".ts") || f.endsWith(".tsx"), ART_PATH),
  plusCss: collect(srcFiles, (f) => /\.(ts|tsx|css|mjs|js)$/.test(f), ART_PATH),
};

// Поиск базового имени где угодно в src и public — включая динамическую сборку.
const allText = [...srcFiles, ...walkFiles(join(root, "public")).map(rel).filter((f) => /\.(html|json|svg|webmanifest|txt|xml)$/.test(f))]
  .map((file) => ({ file, text: readFileSync(join(root, file), "utf8") }));

const basenameHits = {};
const prefixHits = {};
for (const name of artFiles) {
  basenameHits[name] = allText.filter((entry) => entry.text.includes(name)).map((entry) => entry.file);
  const prefix = name.replace(/[-.]?\d+(-\d+)?\.(webp|png|mp4|jpg|svg)$/, "");
  prefixHits[name] = allText.filter((entry) => entry.text.includes(prefix + "-") || entry.text.includes("${") && entry.text.includes(prefix)).map((entry) => entry.file);
}

const orphans = {};
for (const [key, hits] of Object.entries(variants)) {
  orphans[key] = artFiles.filter((f) => !hits.has(f));
}

const report = { head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", artFileCount: artFiles.length, srcFileCount: srcFiles.length, orphans, detail: {} };
for (const name of new Set([...orphans.current, ...orphans.proposed, ...orphans.plusCss])) {
  report.detail[name] = {
    sizeBytes: statSync(join(root, "public/art", name)).size,
    referencedByCurrent: variants.current.get(name) ?? [],
    referencedByProposed: variants.proposed.get(name) ?? [],
    referencedByPlusCss: variants.plusCss.get(name) ?? [],
    basenameAnywhere: basenameHits[name],
    prefixAnywhere: prefixHits[name].slice(0, 8),
  };
}
writeFileSync(join(out, "r62-orphans.json"), JSON.stringify(report, null, 2) + "\n");
console.log("art files:", artFiles.length, "src files:", srcFiles.length);
for (const [key, list] of Object.entries(orphans)) console.log(`${key}: ${list.length} — ${list.join(", ")}`);
console.log("--- detail ---");
for (const [name, d] of Object.entries(report.detail)) {
  console.log(`${name} (${d.sizeBytes} B) proposed=${JSON.stringify(d.referencedByProposed)} basename=${JSON.stringify(d.basenameAnywhere)} prefix=${JSON.stringify(d.prefixAnywhere)}`);
}
