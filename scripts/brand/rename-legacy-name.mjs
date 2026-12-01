#!/usr/bin/env node
/**
 * One command that finishes the rename D1 (DECISIONS.md) on any branch.
 *
 * The name lives in string literals, bylines and one methodology slug. Six
 * branches carry it in slightly different shapes, so hand-editing each branch
 * produces six different answers. This script is the single answer: the same
 * replacements everywhere, idempotent, dry by default.
 *
 *   node scripts/brand/rename-legacy-name.mjs            # отчёт, ничего не пишет
 *   node scripts/brand/rename-legacy-name.mjs --write    # применить
 *   node scripts/brand/rename-legacy-name.mjs --write --include-comments
 *
 * Comments are left alone by default on purpose: history in a comment ("the
 * header said «Deep Waters»") explains a decision and costs a merge conflict if
 * rewritten. Test guards that also scan comments should pass --include-comments
 * or exclude comments the way this script does.
 *
 * Exit code 1 if any non-comment occurrence remains after a --write run, so it
 * can be used as a gate: a branch that still carries the old name fails loudly.
 * `--check` makes the dry run a gate too (exit 1 when something would change),
 * which is what CI runs on a branch whose name is already clean.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const write = args.includes("--write");
const check = args.includes("--check");
const includeComments = args.includes("--include-comments");
const roots = args.filter((arg) => !arg.startsWith("--"));
const paths = roots.length > 0 ? roots : ["src", "public"];

/** Ordered: the specific phrase first, the bare name last. */
const RULES = [
  { find: /"deepwaters-method-v1"/g, replace: '"editorial-method-v1"', why: "версия методологии не должна зваться старым именем" },
  { find: /Редакция\s+["«]Глубоких вод["»]/g, replace: "Редакция Caustics", why: "подпись автора" },
  { find: /Редакция\s+Глубоких вод/g, replace: "Редакция Caustics", why: "подпись автора без кавычек" },
  { find: /["«]Глубоких вод["»]/g, replace: "Caustics", why: "родительный падеж старого имени в прозе" },
  { find: /["«]Глубоким водам["»]/g, replace: "Caustics", why: "дательный падеж старого имени в прозе" },
  { find: /["«]Глубокие воды["»]/g, replace: "Caustics", why: "старое имя в прозе" },
  { find: /Глубоких вод/g, replace: "Caustics", why: "родительный падеж старого имени без кавычек" },
  { find: /Глубоким водам/g, replace: "Caustics", why: "дательный падеж старого имени без кавычек" },
  { find: /Глубокие воды/g, replace: "Caustics", why: "старое имя в прозе без кавычек" },
  { find: /\bDeep Waters\b/g, replace: "Caustics", why: "старое имя в строке" },
  { find: /deep[-_ ]waters/gi, replace: "caustics", why: "слаги и имена файлов-ссылок" },
];

const COMMENT_LINE = /^\s*(\/\/|\/\*|\*|#|--|<!--)/;

/**
 * Occurrences the replacement rules must not touch, because the same words can
 * be a legitimate lower-case phrase or an unusual case form. Replacing them
 * blindly produces nonsense ("По-русски тот же образ зовётся «Caustics»"), so
 * these are reported for a person instead — and they still fail the gate, since
 * a footer line quoting the old name in lower case reads as a second name.
 */
const MANUAL = /(^|[^А-Яа-яЁё])[Гг]лубок[А-Яа-яЁё]*\s+[Вв]од[А-Яа-яЁё]*/;

function isBinary(buffer) {
  return buffer.subarray(0, 4096).includes(0);
}

function files() {
  try {
    return execFileSync("git", ["ls-files", ...paths], { encoding: "utf8" })
      .split("\n")
      .filter((path) => path && /\.(ts|tsx|js|jsx|mjs|cjs|json|css|md)$/.test(path));
  } catch {
    const walk = (dir) =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) return walk(path);
        return /\.(ts|tsx|js|jsx|mjs|cjs|json|css|md)$/.test(entry.name) ? [path] : [];
      });
    return paths.flatMap((p) => existsSync(p) ? walk(p) : []);
  }
}

const changes = [];
const skippedInComments = [];

for (const file of files()) {
  let original;
  try {
    const buffer = readFileSync(file);
    if (isBinary(buffer)) continue;
    original = buffer.toString("utf8");
  } catch {
    continue;
  }

  const lines = original.split("\n");
  const touched = [];

  const next = lines.map((line, index) => {
    const isComment = COMMENT_LINE.test(line);
    let updated = line;

    for (const rule of RULES) {
      if (!rule.find.test(updated)) continue;
      rule.find.lastIndex = 0;

      if (isComment && !includeComments) {
        skippedInComments.push(`${file}:${index + 1} — комментарий, «${line.trim().slice(0, 60)}»`);
        continue;
      }

      updated = updated.replace(rule.find, rule.replace);
      rule.find.lastIndex = 0;
      touched.push(`${file}:${index + 1} — ${rule.why}`);
    }

    return updated;
  });

  const result = next.join("\n");
  if (result !== original) {
    changes.push({ file, count: touched.length, touched });
    if (write) writeFileSync(file, result);
  }
}

const uniqueComments = [...new Set(skippedInComments)];

for (const change of changes) {
  console.log(`${write ? "изменён" : "будет изменён"}: ${change.file} (${change.count})`);
  for (const line of change.touched) console.log(`  ${line}`);
}

if (uniqueComments.length > 0) {
  console.log(`\nКомментарии не тронуты (${uniqueComments.length}) — это история, а не имя:`);
  for (const line of uniqueComments.slice(0, 40)) console.log(`  ${line}`);
}

const manual = [];
for (const file of files()) {
  let text;
  try {
    const buffer = readFileSync(file);
    if (isBinary(buffer)) continue;
    text = buffer.toString("utf8");
  } catch {
    continue;
  }
  // D2: the old name lives exactly once — as etymology in the colophon or
  // biblical scripture quote. Those files are sanctioned exceptions, so the
  // manual pass skips them by name.
  if (
    file === "src/components/site-footer.tsx" ||
    file === "src/components/scripture-plate.tsx" ||
    file === "src/components/home/proverbs-plaque.tsx"
  ) continue;
  text.split("\n").forEach((line, index) => {
    if (COMMENT_LINE.test(line) && !includeComments) return;
    if (MANUAL.test(line)) manual.push(`${file}:${index + 1} — «${line.trim().slice(0, 80)}»`);
  });
}

if (manual.length > 0) {
  console.log(`\nРучная правка (${manual.length}): нижний регистр или редкий падеж, замену выбирает человек:`);
  for (const line of manual.slice(0, 40)) console.log(`  ${line}`);
}

if (changes.length === 0) {
  if (manual.length > 0) process.exit(1);
  console.log("Чисто: старого имени в коде нет.");
  process.exit(0);
}

if (!write) {
  console.log("\nЭто отчёт. Чтобы применить: --write");
  process.exit(check ? 1 : 0);
}

// After writing, prove the tree is clean outside comments: that is the gate.
const residual = [];
for (const file of files()) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    if (COMMENT_LINE.test(line)) return;
    for (const rule of RULES) {
      rule.find.lastIndex = 0;
      if (rule.find.test(line)) residual.push(`${file}:${index + 1} — ${line.trim().slice(0, 80)}`);
      rule.find.lastIndex = 0;
    }
  });
}

if (manual.length > 0) {
  console.log(`\nОсталось ${manual.length} вхождений, которые правило не переписывает — правка вручную.`);
  process.exit(1);
}

if (residual.length > 0) {
  console.log(`\nОсталось ${residual.length} вхождений вне комментариев — правило не покрыло:`);
  for (const line of residual) console.log(`  ${line}`);
  process.exit(1);
}

console.log("\nГотово: вне комментариев старого имени нет.");
