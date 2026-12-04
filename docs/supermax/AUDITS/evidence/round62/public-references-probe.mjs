// R62 — покрытие ссылками всего public/, не только public/art.
// Только чтение; продукт не меняется.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-probe-"));
mkdirSync(out, { recursive: true });

const root = process.cwd();
const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
};
const rel = (p) => p.slice(root.length + 1);
const productFiles = [...walk(join(root, "src")).map(rel), "next.config.ts"].filter((f) => /\.(ts|tsx|css|mjs|js)$/.test(f));
const texts = productFiles.map((file) => ({ file, text: readFileSync(join(root, file), "utf8") }));

const report = { head: "9bd677f524057f7c9a8a88f325ce4b49a1e846f5", productFileCount: productFiles.length, dirs: {} };
for (const dir of ["art", "covers", "og"]) {
  const files = walk(join(root, "public", dir)).map(rel).map((p) => p.slice("public/".length)).sort();
  const rows = files.map((name) => {
    const base = name.split("/").pop();
    const pathHits = texts.filter((e) => e.text.includes("/" + name)).map((e) => e.file);
    const baseHits = texts.filter((e) => e.text.includes(base)).map((e) => e.file);
    return {
      name, bytes: statSync(join(root, "public", name)).size,
      pathReferences: pathHits, basenameReferences: baseHits,
      referenced: pathHits.length > 0 || baseHits.length > 0,
    };
  });
  const dead = rows.filter((r) => !r.referenced);
  report.dirs[dir] = {
    files: rows.length,
    bytes: rows.reduce((sum, r) => sum + r.bytes, 0),
    unreferenced: dead.length,
    unreferencedBytes: dead.reduce((sum, r) => sum + r.bytes, 0),
    dead: dead.map((r) => ({ name: r.name, bytes: r.bytes })),
    rows,
  };
  console.log(`${dir}: ${rows.length} files, ${(rows.reduce((s, r) => s + r.bytes, 0) / 1048576).toFixed(2)} MiB; unreferenced ${dead.length} (${(dead.reduce((s, r) => s + r.bytes, 0) / 1048576).toFixed(2)} MiB)`);
  for (const d of dead) console.log(`   DEAD ${d.name} ${(d.bytes / 1024).toFixed(0)} KiB`);
}
writeFileSync(join(out, "r62-public-refs.json"), JSON.stringify(report, null, 2) + "\n");
