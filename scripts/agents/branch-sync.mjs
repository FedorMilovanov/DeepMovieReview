#!/usr/bin/env node
/**
 * One command that answers "как мы расходимся" without reading nine reports.
 *
 * Two agents comparing screenshots of `git log` disagree; two agents running the
 * same script disagree only about what the numbers mean. This prints, for every
 * live branch:
 *
 *   - its head and how far it is ahead of main;
 *   - how many files conflict with the CURRENT branch (real merge-tree, not a
 *     guess from filenames);
 *   - how much of the legacy name it still carries (files/lines outside
 *     comments, same regexes as scripts/brand/rename-legacy-name.mjs);
 *   - how many documents it added, so docs collisions are visible before merge.
 *
 *   node scripts/agents/branch-sync.mjs            # текущая ветка как база
 *   node scripts/agents/branch-sync.mjs --fetch    # сначала git fetch --prune
 *   node scripts/agents/branch-sync.mjs --base origin/arena/b698036e
 *
 * Read-only: it never merges, never checks out, never writes to the tree.
 */
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const fetchFirst = args.includes("--fetch");
const baseIndex = args.indexOf("--base");
const base = baseIndex >= 0 ? args[baseIndex + 1] : "HEAD";

function git(...argv) {
  return execFileSync("git", argv, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

/**
 * merge-tree exits 1 when there ARE conflicts, which is the interesting case:
 * the paths are on stdout even then. Only a real failure (128) returns null.
 */
function gitOrNull(...argv) {
  try {
    return git(...argv);
  } catch (error) {
    if (error?.stdout) return String(error.stdout);
    return null;
  }
}

const LEGACY = [
  "Deep Waters",
  "[Dd]eep[-_ ]?[Ww]aters",
  "Глубокие воды",
  "Глубоких вод",
  "Глубоким водам",
  "Глубоки[ехм] вод",
].join("|");

const COMMENT = /^\s*(\/\/|\/\*|\*|#|--|<!--)/;

// Explicit refspec, not a bare `fetch`: a bare fetch obeys the configured
// refspec and quietly misses branches this clone has never seen, so a branch
// that was just pushed by another agent could be absent from a table that
// claims to describe all of them. Found exactly that with arena/e81caa50.
if (fetchFirst) git("fetch", "--prune", "--quiet", "origin", "+refs/heads/*:refs/remotes/origin/*");

const refs = git("for-each-ref", "--format=%(refname:short)", "refs/remotes/origin")
  .split("\n")
  .filter((ref) => /^origin\/(arena\/|max\/)/.test(ref))
  .filter((ref) => ref !== "origin/HEAD");

const rows = [];

for (const ref of refs) {
  const head = git("rev-parse", "--short", ref).trim();
  const ahead = gitOrNull("rev-list", "--count", `origin/main..${ref}`)?.trim() ?? "?";
  const behind = gitOrNull("rev-list", "--count", `${ref}..origin/main`)?.trim() ?? "?";

  // Real conflict count: merge-tree writes a tree and lists conflicted paths.
  let conflicts = "—";
  const hasAncestor = gitOrNull("merge-base", base, ref) !== null;
  if (hasAncestor) {
    const mergeTree = gitOrNull("merge-tree", "--write-tree", "--name-only", base, ref);
    if (mergeTree !== null) {
      // First line is the tree OID; the rest are the conflicted paths.
      const conflicted = mergeTree.split("\n").slice(1).filter((line) => line.trim().length > 0);
      conflicts = String(conflicted.length);
    }
  } else {
    conflicts = "нет предка";
  }

  // Legacy name, comments excluded — the same rule the rename script uses.
  let legacyFiles = 0;
  let legacyLines = 0;
  const grep = gitOrNull("grep", "-nI", "-E", LEGACY, ref, "--", "src", "public");
  if (grep) {
    const seen = new Set();
    for (const line of grep.split("\n")) {
      if (!line) continue;
      const [, path, , ...rest] = line.split(":");
      const text = rest.join(":");
      if (COMMENT.test(text)) continue;
      legacyLines += 1;
      seen.add(path);
    }
    legacyFiles = seen.size;
  }

  const docs = gitOrNull("ls-tree", "--name-only", ref, "docs/")
    ?.split("\n")
    .filter((line) => line.endsWith(".md")).length ?? 0;

  rows.push({ ref: ref.replace("origin/", ""), head, ahead, behind, conflicts, legacy: `${legacyFiles}/${legacyLines}`, docs });
}

const header = ["Ветка", "HEAD", "+main", "−main", "конфликтов с базой", "старое имя файлов/строк", "docs"];
const table = [
  `| ${header.join(" | ")} |`,
  `|${header.map(() => "---").join("|")}|`,
  ...rows.map((row) =>
    `| ${[row.ref, `\`${row.head}\``, row.ahead, row.behind, row.conflicts, row.legacy, row.docs].join(" | ")} |`,
  ),
];

console.log(`База для конфликтов: ${base === "HEAD" ? `HEAD (${git("rev-parse", "--short", "HEAD").trim()})` : base}`);
console.log(`Съём: ${new Date().toISOString()}\n`);
console.log(table.join("\n"));
console.log("\n«конфликтов» — файлы, которые merge-tree назовёт конфликтными при мерже этой ветки в базу.");
console.log("«старое имя» — вхождения DEEP WATERS / «Глубокие воды» вне комментариев (правило D1).");
