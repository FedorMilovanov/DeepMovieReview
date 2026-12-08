// A PDF must be the file its filename says it is, before any text assertion runs.
//
// SEXTANT reproduced these on the candidate inspector: duplicate NONE/JS instead
// of FULL/noJS, duplicate MINOR/JS instead of MINOR/noJS, swapped FULL/noJS and
// NONE/JS bodies with their manifest records, and swapped JS/noJS flags — all
// exiting 0. The cause is that every downstream assertion is keyed off the
// manifest entry, never off the filename, so a manifest and a directory can agree
// with each other while both are wrong. These cases run the real inspector.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const INSPECTOR = new URL("../scripts/inspect-reading-pdf.py", import.meta.url).pathname;
const MATRIX = [];
for (const theme of ["dark", "light"]) {
  for (const background of [false, true]) {
    for (const opened of [false, true]) {
      MATRIX.push({
        file: `${theme}-${background ? "backgrounds" : "no-backgrounds"}-${opened ? "open" : "closed"}.pdf`,
        level: "FULL", javascript: true, theme, background, opened,
      });
    }
  }
}
const LEVELS = [];
for (const level of ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"]) {
  for (const javascript of [true, false]) {
    // The generator skips FULL + JavaScript only ("covered by the matrix above");
    // FULL/no-JS is a real entry, which is exactly the slot SEXTANT showed could be
    // occupied by a duplicated NONE/JS record.
    if (level === "FULL" && javascript) continue;
    LEVELS.push({
      file: `level-${level.toLowerCase()}-${javascript ? "js" : "nojs"}.pdf`,
      level, javascript, theme: "dark", opened: false,
    });
  }
}
// Keep `base.file`: every case below depends on the filename surviving the spread.
const entryFor = (base) => {
  if (!base.file) throw new Error(`fixture entry has no file: ${JSON.stringify(base)}`);
  return { ...base, sections: [], supportItems: [], decisionItems: [], tableCells: [], skipLink: null, qualifications: [] };
};

/** Write a manifest-only fixture: the preflight runs before any PDF is opened. */
function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), "pdfbind-"));
  // fullSections must be non-empty or main() raises before the name binding; the
  // binding is what these cases test, so give it a manifest that reaches it.
  const fullSections = Array.from({ length: 10 }, (_, i) => ({ id: `s${i}`, title: `Раздел номер ${i} достаточно длинный` }));
  writeFileSync(join(dir, "pdf-manifest.json"), JSON.stringify({ browser: "chromium", fullSections, files }));
  return dir;
}
function run(dir) {
  try {
    const stdout = execFileSync("python3", [INSPECTOR, dir], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { code: 0, output: stdout };
  } catch (error) {
    return { code: error.status ?? 1, output: `${error.stdout ?? ""}${error.stderr ?? ""}` };
  }
}
const clean = (dir) => rmSync(dir, { recursive: true, force: true });

test("the exact 17-name matrix passes the name binding", () => {
  const dir = fixture([...MATRIX, ...LEVELS].map(entryFor));
  try {
    const { code, output } = run(dir);
    // It fails later (no PDFs to open), but it must NOT fail the binding check.
    assert.doesNotMatch(output, /not the exact 17-name matrix|Duplicate PDF filenames|filename says/,
      `the correct matrix must pass the binding; got: ${output.slice(0, 400)}`);
    assert.equal(code, 1, "still fails once it tries to open files that do not exist");
  } finally { clean(dir); }
});

test("a duplicated filename is rejected before any assertion", () => {
  const files = [...MATRIX, ...LEVELS].map(entryFor);
  // SEXTANT case 1: duplicate NONE/JS in place of FULL/noJS.
  const fullNoJs = files.findIndex((f) => f.file === "level-full-nojs.pdf");
  files[fullNoJs] = entryFor({ file: "level-none-js.pdf", level: "NONE", javascript: true, theme: "dark", opened: false });
  const dir = fixture(files);
  try {
    const { code, output } = run(dir);
    assert.equal(code, 1);
    assert.match(output, /Duplicate PDF filenames|not the exact 17-name matrix/i);
  } finally { clean(dir); }
});

test("swapped level bodies are rejected: filename and record must agree", () => {
  const files = [...MATRIX, ...LEVELS].map(entryFor);
  // SEXTANT case 3: FULL/noJS body replaced by NONE/JS, records swapped with it.
  const a = files.findIndex((f) => f.file === "level-full-nojs.pdf");
  const b = files.findIndex((f) => f.file === "level-none-js.pdf");
  const heldA = files[a], heldB = files[b];
  files[a] = entryFor({ ...heldB, file: heldA.file, theme: "dark", opened: false });
  files[b] = entryFor({ ...heldA, file: heldB.file, theme: "dark", opened: false });
  const dir = fixture(files);
  try {
    const { code, output } = run(dir);
    assert.equal(code, 1);
    assert.match(output, /filename says level/);
  } finally { clean(dir); }
});

test("a swapped javascript flag is rejected", () => {
  const files = [...MATRIX, ...LEVELS].map(entryFor);
  const index = files.findIndex((f) => f.file === "level-minor-js.pdf");
  files[index] = entryFor({ ...files[index], file: "level-minor-js.pdf", javascript: false });
  const dir = fixture(files);
  try {
    const { code, output } = run(dir);
    assert.equal(code, 1);
    assert.match(output, /filename says javascript/);
  } finally { clean(dir); }
});

test("a matrix file whose theme disagrees with its name is rejected", () => {
  const files = [...MATRIX, ...LEVELS].map(entryFor);
  const index = files.findIndex((f) => f.file === "light-backgrounds-open.pdf");
  files[index] = entryFor({ ...files[index], file: "light-backgrounds-open.pdf", theme: "dark" });
  const dir = fixture(files);
  try {
    const { code, output } = run(dir);
    assert.equal(code, 1);
    assert.match(output, /filename says theme/);
  } finally { clean(dir); }
});

test("a missing entry is rejected, so a 16-file tree cannot masquerade as 17", () => {
  const files = [...MATRIX, ...LEVELS].map(entryFor).filter((f) => f.file !== "level-ending-nojs.pdf");
  const dir = fixture(files);
  try {
    const { code, output } = run(dir);
    assert.equal(code, 1);
    assert.match(output, /not the exact 17-name matrix|Expected the completed Chromium/);
  } finally { clean(dir); }
});
